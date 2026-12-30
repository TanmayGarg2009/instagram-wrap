import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';

const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
const REACTED_MSG_RE = /^Reacted\s+.+?\s+to your message\s*$/s;
const GENERIC_TAGS = new Set([
  'viral', 'reels', 'fyp', 'explore', 'trending', 'explorepage', 'foryou',
  'viralreels', 'trendingreels', 'reel', 'instagram', 'instagood', 'fypage',
  'foryoupage', 'reelsinstagram', 'viralvideos', 'exploremore', 'trend',
  'shorts', 'reelitfeelit', 'reelsvideo', 'relatable', 'viralpost', 'instareels',
  'video', 'post', 'daily',
]);

// Unicode emoji cluster regex (handles ZWJ, variation selectors, skin tones, flags)
const EMOJI_RE =
  /(?:[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u00A9\u00AE\u203C\u2049\u2122\u2139\u2194-\u2199\u21A9-\u21AA\u231A-\u231B\u2328\u23CF\u23E9-\u23F3\u23F8-\u23FA\u24C2\u25AA-\u25AB\u25B6\u25C0\u25FB-\u25FE\u2934-\u2935\u3030\u303D\u3297\u3299][\uFE00-\uFE0F\u{1F3FB}-\u{1F3FF}]*)(?:\u200D(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2640\u2642\u2695\u2696\u2708\u2764][\uFE00-\uFE0F\u{1F3FB}-\u{1F3FF}]*))*)/gu;

function fixMojibake(value) {
  if (typeof value === 'string') {
    let hasHighLatin = false;
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code > 255) return value;
      if (code >= 0x80) hasHighLatin = true;
    }
    if (!hasHighLatin) return value;
    try {
      const bytes = new Uint8Array(value.length);
      for (let i = 0; i < value.length; i += 1) {
        bytes[i] = value.charCodeAt(i);
      }
      return utf8Decoder.decode(bytes);
    } catch {
      return value;
    }
  }
  if (Array.isArray(value)) return value.map(fixMojibake);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[fixMojibake(k)] = fixMojibake(v);
    }
    return out;
  }
  return value;
}

function normalizeEmoji(em) {
  return em === '\u2764' ? '\u2764\uFE0F' : em;
}

function extractEmojis(text) {
  if (!text) return [];
  const matches = text.match(EMOJI_RE) || [];
  return matches
    .filter((e) => !(e.length === 1 && e.charCodeAt(0) < 0x2000))
    .map(normalizeEmoji);
}

function longestStreak(dateStringsSet) {
  if (!dateStringsSet || dateStringsSet.size === 0) {
    return { days: 0, start_date: null, end_date: null };
  }
  const sorted = Array.from(dateStringsSet).sort();
  let bestLen = 1;
  let bestStart = sorted[0];
  let bestEnd = sorted[0];
  let curLen = 1;
  let curStart = sorted[0];

  const toDayNum = (iso) => Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / 86400000);

  for (let i = 1; i < sorted.length; i += 1) {
    if (toDayNum(sorted[i]) - toDayNum(sorted[i - 1]) === 1) {
      curLen += 1;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = sorted[i];
      }
    } else {
      curLen = 1;
      curStart = sorted[i];
    }
  }
  return { days: bestLen, start_date: bestStart, end_date: bestEnd };
}

function formatDateKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMonthKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function topEntries(map, limit, keyName = 'key') {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k, v]) => ({ [keyName]: k, count: v }));
}

function inc(map, key, by = 1) {
  map.set(key, (map.get(key) || 0) + by);
}

function extractLabelValues(entry) {
  const out = {};
  for (const lv of entry?.label_values || []) {
    const label = lv.label || lv.title;
    if (!label) continue;
    if ('value' in lv) out[label] = lv.value;
    else if ('timestamp_value' in lv) out[label] = lv.timestamp_value;
    else if (Array.isArray(lv.vec)) {
      out[label] = lv.vec.filter((x) => x && 'value' in x).map((x) => x.value);
    } else if (Array.isArray(lv.dict)) {
      out[label] = lv.dict;
    }
  }
  return out;
}

function extractOwnerAndTags(entry) {
  let ownerUsername = null;
  const hashtags = [];
  const walk = (node) => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
    } else if (node && typeof node === 'object') {
      if (node.title === 'Hashtags' && Array.isArray(node.dict)) {
        for (const hw of node.dict) {
          for (const sub of hw.dict || []) {
            if (sub.label === 'Name' && sub.value) hashtags.push(String(sub.value).toLowerCase());
          }
        }
      } else if (node.title === 'Owner' && Array.isArray(node.dict)) {
        for (const ow of node.dict) {
          for (const sub of ow.dict || []) {
            if (sub.label === 'Username' && sub.value) ownerUsername = String(sub.value);
          }
        }
      } else {
        for (const v of Object.values(node)) {
          if (v && typeof v === 'object') walk(v);
        }
      }
    }
  };
  walk(entry?.label_values || []);
  return { ownerUsername, hashtags };
}

function inTimeframe(ms, timeframe) {
  if (!ms || timeframe === 'alltime') return true;
  const d = new Date(ms);
  if (timeframe === '2026') return d.getFullYear() === 2026;
  if (timeframe === '2025') return d.getFullYear() === 2025;
  if (timeframe === 'last365') return Date.now() - ms <= 366 * 86400000;
  return true;
}

function isRelevantJson(relPath) {
  const p = relPath.toLowerCase();
  return (
    (p.includes('messages/inbox/') && /\/message_\d+\.json$/.test(p)) ||
    p.endsWith('personal_information/personal_information.json') ||
    p.endsWith('signup_details.json') ||
    p.endsWith('likes/liked_posts.json') ||
    p.endsWith('likes/liked_comments.json') ||
    p.endsWith('comments/post_comments_1.json') ||
    p.endsWith('media/stories.json') ||
    p.endsWith('media/reels.json') ||
    p.endsWith('media/reposts.json') ||
    p.endsWith('saved/saved_posts.json') ||
    p.endsWith('story_interactions/story_likes.json') ||
    p.endsWith('story_interactions/polls.json') ||
    p.endsWith('followers_and_following/followers_1.json') ||
    p.endsWith('followers_and_following/following.json') ||
    p.endsWith('followers_and_following/close_friends.json') ||
    p.endsWith('other_categories_used_to_reach_you.json')
  );
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Memory-safe streaming ZIP reader using @zip.js/zip.js BlobReader.
 * Reads ONLY the ZIP central directory and inflates ONLY the matching .json files,
 * so even 200 MB–2 GB Instagram export ZIPs work smoothly on phones without loading media into RAM.
 */
export async function readInstagramZip(files, onProgress = () => {}) {
  const fileList = Array.isArray(files) ? files : [files];
  const parsed = {
    threads: new Map(), // folder -> { folder, title, participants, messages[] (slimmed) }
    profile: null,
    signupTs: null,
    likedPostsSlim: [], // [{ ms, owner, tags }] — 10x smaller in mobile RAM
    likedCommentsCount: 0,
    commentsTs: [],
    storiesTs: [],
    reelsCount: 0,
    repostsTs: [],
    savedTs: [],
    storyLikesTs: [],
    pollsTs: [],
    followersCount: 0,
    followingCount: 0,
    closeFriendsCount: 0,
    adCategories: [],
  };

  let totalJsonFound = 0;
  let totalProcessed = 0;

  onProgress(5, 'Reading ZIP directory (skipping media files)...');
  const readers = [];
  const relevantEntries = [];

  try {
    for (const file of fileList) {
      const reader = new ZipReader(new BlobReader(file), { useWebWorkers: false });
      readers.push(reader);
      const entries = await reader.getEntries();
      for (const entry of entries) {
        if (entry.directory) continue;
        const relPath = entry.filename.replace(/\\/g, '/');
        if (relPath.toLowerCase().endsWith('.json')) {
          totalJsonFound += 1;
          if (isRelevantJson(relPath)) {
            relevantEntries.push({ relPath, entry });
          }
        }
      }
    }

    if (totalJsonFound === 0) {
      throw new Error(
        'No .json files found inside this ZIP. Make sure you chose Format: JSON (not HTML) when exporting from Instagram.'
      );
    }

    if (relevantEntries.length === 0) {
      throw new Error(
        'Found JSON files, but none matched an Instagram export structure. Please select the original Meta Instagram ZIP.'
      );
    }

    for (let i = 0; i < relevantEntries.length; i += 1) {
      const { relPath, entry } = relevantEntries[i];
      const p = relPath.toLowerCase();
      if (i % 2 === 0 || i === relevantEntries.length - 1) {
        const pct = Math.round(12 + (i / relevantEntries.length) * 80);
        onProgress(pct, `Streaming ${relPath.split('/').pop()} (${i + 1}/${relevantEntries.length})...`);
      }

      let raw;
      try {
        const text = await entry.getData(new TextWriter('utf-8'));
        raw = fixMojibake(JSON.parse(text));
      } catch {
        continue;
      }
      totalProcessed += 1;

      if (p.includes('messages/inbox/') && /\/message_\d+\.json$/.test(p)) {
        const parts = relPath.split('/');
        const inboxIdx = parts.findIndex((s) => s.toLowerCase() === 'inbox');
        const folder = inboxIdx >= 0 ? parts[inboxIdx + 1] : parts[parts.length - 2];
        if (!parsed.threads.has(folder)) {
          parsed.threads.set(folder, {
            folder,
            title: raw.title || folder,
            participants: (raw.participants || []).map((x) => x.name || ''),
            messages: [],
          });
        }
        const bucket = parsed.threads.get(folder);
        // Slim each message right away to minimize phone RAM usage
        for (const m of raw.messages || []) {
          const content = m.content || '';
          if (REACTED_MSG_RE.test(content)) {
            bucket.reactionStubs = (bucket.reactionStubs || 0) + 1;
            continue;
          }
          bucket.messages.push({
            s: m.sender_name || '',
            t: m.timestamp_ms || 0,
            c: content && !content.endsWith('sent an attachment.') ? content : '',
            sh: m.share
              ? {
                  link: m.share.link || '',
                  owner: m.share.original_content_owner || '',
                  prof: Boolean(m.share.profile_share_username),
                }
              : null,
            rx: Array.isArray(m.reactions) ? m.reactions.map((r) => r.reaction || '') : null,
          });
        }
      } else if (p.endsWith('personal_information/personal_information.json')) {
        const u = raw?.profile_user?.[0]?.string_map_data || {};
        parsed.profile = {
          display_name: u.Name?.value || u.Username?.value || 'Instagram User',
          handle: u.Username?.value || 'instagram',
        };
      } else if (p.endsWith('signup_details.json')) {
        parsed.signupTs =
          raw?.account_history_registration_info?.[0]?.string_map_data?.Time?.timestamp || null;
      } else if (p.endsWith('likes/liked_posts.json')) {
        const items = Array.isArray(raw) ? raw : raw?.likes_media_likes || [];
        for (const item of items) {
          const ts = item.timestamp || item.string_list_data?.[0]?.timestamp || 0;
          const { ownerUsername, hashtags } = extractOwnerAndTags(item);
          parsed.likedPostsSlim.push({
            ms: ts ? ts * 1000 : 0,
            owner: ownerUsername,
            tags: hashtags,
          });
        }
      } else if (p.endsWith('likes/liked_comments.json')) {
        parsed.likedCommentsCount = (raw?.likes_comment_likes || []).length;
      } else if (p.endsWith('comments/post_comments_1.json')) {
        for (const c of Array.isArray(raw) ? raw : []) {
          parsed.commentsTs.push((c?.string_map_data?.Time?.timestamp || 0) * 1000);
        }
      } else if (p.endsWith('media/stories.json')) {
        for (const s of raw?.ig_stories || []) {
          parsed.storiesTs.push((s?.creation_timestamp || 0) * 1000);
        }
      } else if (p.endsWith('media/reels.json')) {
        parsed.reelsCount = (raw?.ig_reels_media || []).length;
      } else if (p.endsWith('media/reposts.json')) {
        for (const r of Array.isArray(raw) ? raw : []) {
          parsed.repostsTs.push((r?.timestamp || 0) * 1000);
        }
      } else if (p.endsWith('saved/saved_posts.json')) {
        const items = Array.isArray(raw) ? raw : raw?.saved_saved_media || [];
        for (const s of items) parsed.savedTs.push((s?.timestamp || 0) * 1000);
      } else if (p.endsWith('story_interactions/story_likes.json')) {
        for (const s of Array.isArray(raw) ? raw : []) parsed.storyLikesTs.push((s?.timestamp || 0) * 1000);
      } else if (p.endsWith('story_interactions/polls.json')) {
        for (const pl of Array.isArray(raw) ? raw : []) parsed.pollsTs.push((pl?.timestamp || 0) * 1000);
      } else if (p.endsWith('followers_and_following/followers_1.json')) {
        if (Array.isArray(raw)) parsed.followersCount = raw.length;
      } else if (p.endsWith('followers_and_following/following.json')) {
        parsed.followingCount = (raw?.relationships_following || []).length;
      } else if (p.endsWith('followers_and_following/close_friends.json')) {
        parsed.closeFriendsCount = Array.isArray(raw) ? raw.length : 0;
      } else if (p.endsWith('other_categories_used_to_reach_you.json')) {
        parsed.adCategories = extractLabelValues(raw).Name || [];
      }
    }
  } finally {
    await Promise.all(readers.map((r) => r.close().catch(() => {})));
  }

  if (totalProcessed === 0) {
    throw new Error('Could not read any valid JSON entries from this archive.');
  }

  if (!parsed.profile) {
    const senderCounts = new Map();
    for (const thread of parsed.threads.values()) {
      for (const m of thread.messages) {
        if (m.s) inc(senderCounts, m.s);
      }
    }
    const topSender = topEntries(senderCounts, 1)[0]?.key || 'Instagram User';
    parsed.profile = {
      display_name: topSender,
      handle: topSender.toLowerCase().replace(/\s+/g, '_'),
    };
  }

  onProgress(97, 'Crunching your Wrapped stats...');
  const stats = computeStatsFromParsed(parsed, { timeframe: 'alltime', excludedFolders: [] });
  onProgress(100, 'Ready!');
  return { rawParsed: parsed, stats };
}

export function computeStatsFromParsed(parsed, { timeframe = 'alltime', excludedFolders = [] } = {}) {
  const excludedSet = new Set(excludedFolders);
  const selfName = parsed.profile?.display_name || '';

  const hourCounts = new Array(24).fill(0);
  const dowCounts = new Map();
  const monthCounts = new Map();
  const dayCounts = new Map();
  const dayChatCounts = new Map();
  const allDmDates = new Set();

  const reactionAll = new Map();
  const textSelf = new Map();
  const sharedReelCreators = new Map();

  let totalSent = 0;
  let totalReceived = 0;
  let reactionStubsExcluded = 0;
  let selfNotesMessages = 0;
  let reelsTotal = 0;
  let reelsSent = 0;
  let reelsReceived = 0;
  let postsTotal = 0;
  let storiesTotal = 0;
  let profilesTotal = 0;
  let minMs = null;
  let maxMs = null;

  const threadsSummary = [];
  const allChatOptions = [];

  for (const thread of parsed.threads.values()) {
    const isSelfChat =
      thread.participants.length <= 1 &&
      (!thread.participants[0] || thread.participants[0] === selfName);

    let displayTitle = thread.title || thread.folder;
    if (displayTitle === 'Instagram user') {
      displayTitle = `Instagram user (${thread.folder.split('_').pop().slice(-4)})`;
    }

    const isExcluded = excludedSet.has(thread.folder);
    if (isExcluded) {
      if (!isSelfChat) {
        let rawCount = 0;
        for (const msg of thread.messages) {
          if (inTimeframe(msg.t || 0, timeframe)) rawCount += 1;
        }
        if (rawCount > 0) {
          allChatOptions.push({ folder: thread.folder, title: displayTitle, count: rawCount, excluded: true });
        }
      }
      continue;
    }
    reactionStubsExcluded += thread.reactionStubs || 0;

    let sent = 0;
    let received = 0;
    let tReels = 0;
    let tReelsSent = 0;
    let tReelsRecv = 0;
    const tDates = new Set();

    for (const msg of thread.messages) {
      const ms = msg.t || 0;
      if (!inTimeframe(ms, timeframe)) continue;

      if (isSelfChat) {
        selfNotesMessages += 1;
        continue;
      }

      if (ms) {
        minMs = minMs === null ? ms : Math.min(minMs, ms);
        maxMs = maxMs === null ? ms : Math.max(maxMs, ms);
      }

      const isSelf = msg.s === selfName;
      if (isSelf) {
        sent += 1;
        totalSent += 1;
      } else {
        received += 1;
        totalReceived += 1;
      }

      if (ms) {
        const d = new Date(ms);
        const dayKey = formatDateKey(ms);
        const monthKey = formatMonthKey(ms);
        hourCounts[d.getHours()] += 1;
        inc(dowCounts, WEEKDAYS[d.getDay()]);
        inc(monthCounts, monthKey);
        inc(dayCounts, dayKey);
        allDmDates.add(dayKey);
        tDates.add(dayKey);

        if (!dayChatCounts.has(dayKey)) dayChatCounts.set(dayKey, new Map());
        inc(dayChatCounts.get(dayKey), displayTitle);
      }

      if (msg.sh) {
        const link = msg.sh.link;
        if (link.includes('/reel/')) {
          tReels += 1;
          reelsTotal += 1;
          if (isSelf) {
            tReelsSent += 1;
            reelsSent += 1;
          } else {
            tReelsRecv += 1;
            reelsReceived += 1;
          }
          if (msg.sh.owner) inc(sharedReelCreators, msg.sh.owner);
        } else if (link.includes('/p/')) {
          postsTotal += 1;
        } else if (link.includes('/stories/')) {
          storiesTotal += 1;
        } else if (msg.sh.prof) {
          profilesTotal += 1;
        }
      }

      if (msg.rx) {
        for (const rawRx of msg.rx) {
          const em = normalizeEmoji(rawRx);
          if (em) inc(reactionAll, em);
        }
      }

      if (isSelf && msg.c) {
        for (const em of extractEmojis(msg.c)) inc(textSelf, em);
      }
    }

    if (!isSelfChat && sent + received > 0) {
      allChatOptions.push({
        folder: thread.folder,
        title: displayTitle,
        count: sent + received,
        excluded: false,
      });
      threadsSummary.push({
        folder: thread.folder,
        title: displayTitle,
        total_messages: sent + received,
        sent,
        received,
        reels_shared: tReels,
        reels_sent: tReelsSent,
        reels_received: tReelsRecv,
        longest_streak: longestStreak(tDates),
      });
    }
  }

  threadsSummary.sort((a, b) => b.total_messages - a.total_messages);
  allChatOptions.sort((a, b) => b.count - a.count);
  const topReelsChats = [...threadsSummary]
    .filter((t) => t.reels_shared > 0)
    .sort((a, b) => b.reels_shared - a.reels_shared)
    .slice(0, 5);

  const totalMessages = totalSent + totalReceived;
  let peakHour = 0;
  for (let h = 1; h < 24; h += 1) {
    if (hourCounts[h] > hourCounts[peakHour]) peakHour = h;
  }
  const lateNight = hourCounts.slice(0, 5).reduce((a, b) => a + b, 0);
  const night = hourCounts.slice(21, 24).reduce((a, b) => a + b, 0);
  const nightOwlPct = totalMessages ? Number((((night + lateNight) / totalMessages) * 100).toFixed(1)) : 0;

  const peakDow = topEntries(dowCounts, 1)[0] || { key: 'Friday', count: 0 };
  const peakMonth = topEntries(monthCounts, 1)[0] || { key: '', count: 0 };
  const busiestDay = topEntries(dayCounts, 1)[0] || { key: '', count: 0 };
  const busiestTopChat = busiestDay.key
    ? topEntries(dayChatCounts.get(busiestDay.key) || new Map(), 1)[0] || { key: '', count: 0 }
    : { key: '', count: 0 };

  const likedOwners = new Map();
  const nicheTags = new Map();
  const likeMonths = new Map();
  let postsLiked = 0;

  for (const item of parsed.likedPostsSlim) {
    if (item.ms && !inTimeframe(item.ms, timeframe)) continue;
    postsLiked += 1;
    if (item.ms) inc(likeMonths, formatMonthKey(item.ms));
    if (item.owner) inc(likedOwners, item.owner);
    for (const tag of item.tags) {
      if (
        !GENERIC_TAGS.has(tag) &&
        !tag.startsWith('fyp') &&
        !tag.startsWith('explore') &&
        !tag.startsWith('viral') &&
        !tag.startsWith('trending') &&
        !tag.includes('reel')
      ) {
        inc(nicheTags, `#${tag}`);
      }
    }
  }

  const countInTf = (arr) => arr.filter((ms) => !ms || inTimeframe(ms, timeframe)).length;
  const busiestLikeMonth = topEntries(likeMonths, 1)[0] || { key: '', count: 0 };
  const top1 = threadsSummary[0];
  const top1Pct = top1 && totalMessages ? ((top1.total_messages / totalMessages) * 100).toFixed(1) : '0';
  const peakLabel = `${String(peakHour).padStart(2, '0')}:00–${String((peakHour + 1) % 24).padStart(2, '0')}:00`;
  const streak = longestStreak(allDmDates);

  let archetypeTitle = 'The Inner-Circle Chronicler';
  let vibeBadge = 'Always-On Connector';
  if (nightOwlPct >= 38) {
    archetypeTitle = 'The Midnight Reel Sommelier';
    vibeBadge = 'Certified Night Owl';
  } else if (reelsTotal >= 1500) {
    archetypeTitle = 'The Curator of Chaos';
    vibeBadge = 'Reel Dealer';
  } else if (postsLiked >= 10000) {
    archetypeTitle = 'The Double-Tap Patron';
    vibeBadge = 'Algorithm Royalty';
  }

  const line1 = `You dropped ${postsLiked.toLocaleString('en-US')} likes and exchanged ${totalMessages.toLocaleString('en-US')} DMs (plus ${reelsTotal.toLocaleString('en-US')} Reels), with ${nightOwlPct}% of texting between 9 PM and 5 AM.`;
  const line2 = top1
    ? `${top1.title} alone owns ${top1Pct}% of your inbox (${top1.total_messages.toLocaleString('en-US')} messages), peaking around ${peakLabel}.`
    : `Your peak chatting hour hit ${peakLabel}, keeping a ${streak.days}-day streak alive.`;

  const tfLabels = {
    alltime: 'All-Time',
    '2026': '2026 Wrapped',
    '2025': '2025 Wrapped',
    last365: 'Last 12 Months',
  };

  return {
    isSample: false,
    timeframe,
    timeframe_label: tfLabels[timeframe] || 'All-Time',
    allChatOptions,
    dm_stats: {
      timezone: 'Browser Local Time',
      date_range: {
        first_message_ist: minMs ? new Date(minMs).toISOString() : null,
        last_message_ist: maxMs ? new Date(maxMs).toISOString() : null,
      },
      totals: {
        total_messages: totalMessages,
        sent: totalSent,
        received: totalReceived,
        sent_pct: totalMessages ? Number(((totalSent / totalMessages) * 100).toFixed(1)) : 0,
        received_pct: totalMessages ? Number(((totalReceived / totalMessages) * 100).toFixed(1)) : 0,
        total_conversations: threadsSummary.length,
        active_chat_days: allDmDates.size,
        reaction_notifications_excluded: reactionStubsExcluded,
        self_notes_messages: selfNotesMessages,
      },
      top_chats: threadsSummary.slice(0, 10),
      top_reels_chats: topReelsChats,
      shares: {
        reels_total: reelsTotal,
        reels_sent: reelsSent,
        reels_received: reelsReceived,
        posts_total: postsTotal,
        stories_total: storiesTotal,
        profiles_total: profilesTotal,
        top_shared_reel_creators: topEntries(sharedReelCreators, 6, 'username'),
      },
      timing: {
        peak_hour: peakHour,
        peak_hour_label: peakLabel,
        peak_hour_count: hourCounts[peakHour],
        peak_day_of_week: peakDow.key,
        peak_day_of_week_count: peakDow.count,
        peak_month: peakMonth.key,
        peak_month_count: peakMonth.count,
        busiest_day: {
          date: busiestDay.key,
          count: busiestDay.count,
          top_chat: busiestTopChat.key,
          top_chat_count: busiestTopChat.count,
        },
        longest_dm_streak: streak,
        time_of_day_buckets: {
          night_owl_21_04_pct: nightOwlPct,
        },
        hourly_distribution: hourCounts,
      },
      emojis: {
        top_reaction_emojis_all: topEntries(reactionAll, 8, 'emoji'),
        top_text_emojis_by_self: topEntries(textSelf, 8, 'emoji'),
      },
    },
    activity_stats: {
      profile: {
        display_name: parsed.profile.display_name,
        handle: parsed.profile.handle,
        account_created_ist: parsed.signupTs ? formatDateKey(parsed.signupTs * 1000) : null,
        followers_count: parsed.followersCount,
        following_count: parsed.followingCount,
        close_friends_count: parsed.closeFriendsCount,
      },
      engagement: {
        posts_liked: postsLiked,
        comments_liked: parsed.likedCommentsCount,
        comments_posted: countInTf(parsed.commentsTs),
        stories_posted: countInTf(parsed.storiesTs),
        reels_posted: parsed.reelsCount,
        reposts: countInTf(parsed.repostsTs),
        saved_posts: countInTf(parsed.savedTs),
        story_likes_given: countInTf(parsed.storyLikesTs),
        story_polls_created_or_interacted: countInTf(parsed.pollsTs),
        busiest_like_month: { month: busiestLikeMonth.key, count: busiestLikeMonth.count },
        top_liked_creators: topEntries(likedOwners, 6, 'username'),
        top_niche_hashtags: topEntries(nicheTags, 10, 'hashtag'),
      },
      topics_and_interests: {
        ad_targeting_categories: parsed.adCategories.slice(0, 10),
      },
    },
    archetype: {
      title: archetypeTitle,
      vibe_badge: vibeBadge,
      summary_lines: [line1, line2],
    },
  };
}
