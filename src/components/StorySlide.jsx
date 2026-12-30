import React from 'react';
import { DEFAULT_CUSTOMIZATION, FONT_OPTIONS, TEMPLATES } from '../data/templates';

const fmtNum = (n) => new Intl.NumberFormat('en-US').format(Number(n) || 0);

const fmtMonth = (ym) => {
  if (!ym || !ym.includes('-')) return ym || '—';
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'short', year: 'numeric' });
};

const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const fmtDateShort = (iso) => {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

function resolveFontCss(fontId, customFontFamily) {
  if (fontId === 'custom' && customFontFamily) {
    return `'${customFontFamily}', 'Noto Sans Devanagari', sans-serif`;
  }
  const f = FONT_OPTIONS.find((x) => x.id === fontId);
  return f?.css || '';
}

function buildCustomVars(c, templateId, customFontFamily) {
  const vars = {};
  const isLight = TEMPLATES.find((t) => t.id === templateId)?.isLight;

  if (c.accentColor) {
    vars['--s-accent'] = c.accentColor;
    vars['--s-bar-1'] = c.accent2Color
      ? `linear-gradient(90deg, ${c.accentColor}, ${c.accent2Color})`
      : c.accentColor;
    vars['--s-badge-bg'] = c.accent2Color
      ? `linear-gradient(135deg, ${c.accentColor}, ${c.accent2Color})`
      : c.accentColor;
    vars['--s-badge-border'] = `1.5px solid ${c.accentColor}`;
    vars['--s-bar-peak'] = c.accentColor;
  }
  if (c.accent2Color) {
    vars['--s-bar-2'] = c.accent2Color;
  }

  if (c.bgMode === 'gradient') {
    vars.background = `linear-gradient(${c.gradAngle ?? 145}deg, ${c.gradStart || '#141b41'}, ${c.gradEnd || '#46123a'})`;
  } else if (c.bgMode === 'solid' || c.bgColor) {
    vars.background = c.bgColor || (isLight ? '#f5f0e6' : '#070914');
  }

  if (c.textColor) {
    vars['--s-text'] = c.textColor;
  }

  const displayCss = resolveFontCss(c.fontId, customFontFamily);
  if (displayCss) vars['--s-display-font'] = displayCss;

  const bodyCss = resolveFontCss(c.bodyFontId, customFontFamily);
  if (bodyCss) vars.fontFamily = bodyCss;

  if (c.headingScale && c.headingScale !== 1) {
    vars['--s-heading-scale'] = String(c.headingScale);
  }
  if (c.letterSpacing) {
    vars['--s-heading-track'] = `${c.letterSpacing}em`;
  }
  if (c.textTransform && c.textTransform !== 'none') {
    vars['--s-heading-transform'] = c.textTransform;
  }

  if (c.radius !== null && c.radius !== undefined) {
    vars['--s-radius'] = `${c.radius}px`;
    vars['--s-radius-lg'] = `${Math.min(60, c.radius + 8)}px`;
    vars['--s-radius-sm'] = `${Math.max(0, Math.round(c.radius * 0.68))}px`;
  }
  if (c.blur !== null && c.blur !== undefined) {
    vars['--s-blur'] = c.blur > 0 ? `blur(${c.blur}px) saturate(160%)` : 'none';
  }
  if (c.cardOpacity !== null && c.cardOpacity !== undefined) {
    const a = (c.cardOpacity / 100).toFixed(2);
    const aStrong = Math.min(1, c.cardOpacity / 100 + 0.08).toFixed(2);
    vars['--s-card-bg'] = isLight
      ? `rgba(255, 255, 255, ${a})`
      : `rgba(255, 255, 255, ${(c.cardOpacity / 100 * 0.35).toFixed(2)})`;
    vars['--s-card-strong-bg'] = isLight
      ? `rgba(255, 255, 255, ${aStrong})`
      : `rgba(255, 255, 255, ${(Math.min(0.45, c.cardOpacity / 100 * 0.45)).toFixed(2)})`;
  }
  if (c.borderWidth !== null && c.borderWidth !== undefined) {
    const col = isLight ? 'rgba(17,19,23,0.22)' : 'rgba(255,255,255,0.26)';
    vars['--s-border'] = `${c.borderWidth}px solid ${col}`;
    vars['--s-border-strong'] = `${Math.min(6, c.borderWidth + 1)}px solid ${isLight ? '#111317' : 'rgba(255,255,255,0.36)'}`;
  }
  return vars;
}

const ORB_PALETTES = {
  glass: [
    ['#5b4bff', '#06b6d4', '#f43f5e'],
    ['#f43f5e', '#7c3aed', '#f59e0b'],
    ['#06b6d4', '#4f46e5', '#10b981'],
    ['#f59e0b', '#ec4899', '#6366f1'],
    ['#3b82f6', '#f43f5e', '#06b6d4'],
    ['#7c3aed', '#06b6d4', '#fb7185'],
  ],
  emerald: [['#10b981', '#0f766e', '#34d399']],
  sakura: [['#f472b6', '#c084fc', '#fb7185']],
  vaporwave: [['#ff2e97', '#00f5ff', '#7a04eb']],
  amber: [['#f59e0b', '#ea580c', '#fbbf24']],
  oceanic: [['#38bdf8', '#6366f1', '#0ea5e9']],
};

function SlideBackdrop({ templateId, slideIndex, custom, customBgImage }) {
  const orbOpacity = custom.orbOpacity ?? 0.78;
  const showGrid = custom.showGrid ?? true;
  const showRings = custom.showRings ?? true;

  const orbSet = ORB_PALETTES[templateId];
  const renderOrbs = () => {
    if (templateId === 'sunset') {
      const c1 = custom.accent2Color || '#ff9a5a';
      const c2 = custom.accentColor || '#e1306c';
      return (
        <>
          <div className="bg-orb" style={{ width: 820, height: 820, top: -200, right: -160, background: `radial-gradient(circle, ${c1}, transparent 68%)`, opacity: orbOpacity * 0.9 }} />
          <div className="bg-orb" style={{ width: 780, height: 780, top: 560, left: -200, background: `radial-gradient(circle, ${c2}, transparent 68%)`, opacity: orbOpacity }} />
          <div className="bg-orb" style={{ width: 760, height: 760, bottom: -190, right: 60, background: 'radial-gradient(circle, #833ab4, transparent 70%)', opacity: orbOpacity }} />
        </>
      );
    }
    if (orbSet) {
      const [b1, b2, b3] = orbSet[slideIndex % orbSet.length];
      const c1 = custom.accentColor || b1;
      const c2 = custom.accent2Color || b2;
      return (
        <>
          <div className="bg-orb" style={{ width: 760, height: 760, top: -180, left: -170, background: `radial-gradient(circle, ${c1}, transparent 70%)`, opacity: orbOpacity }} />
          <div className="bg-orb" style={{ width: 700, height: 700, top: 520, right: -190, background: `radial-gradient(circle, ${c2}, transparent 70%)`, opacity: orbOpacity }} />
          <div className="bg-orb" style={{ width: 720, height: 720, bottom: -180, left: 150, background: `radial-gradient(circle, ${b3}, transparent 70%)`, opacity: orbOpacity * 0.88 }} />
        </>
      );
    }
    return null;
  };

  return (
    <div className="slide-bg-layer">
      {customBgImage && (
        <>
          <img src={customBgImage} alt="" className="custom-bg-photo" />
          <div className="custom-bg-dim" style={{ opacity: custom.bgImageDim ?? 0.45 }} />
        </>
      )}

      {!customBgImage && renderOrbs()}

      {showGrid && templateId === 'editorial' && <div className="editorial-corner-rule" />}
      {templateId === 'editorial' && <div className="editorial-watermark">UNWRAPPED</div>}
      {showGrid && templateId === 'neon' && <div className="neon-grid-bg" />}
      {templateId === 'neon' && (
        <div
          className="neon-glow-strip"
          style={
            custom.accentColor
              ? { background: `linear-gradient(90deg, ${custom.accentColor}, ${custom.accent2Color || '#00e5ff'})` }
              : undefined
          }
        />
      )}
      {showGrid && templateId === 'mono' && <div className="mono-grid-bg" />}
      {showGrid && templateId === 'vaporwave' && <div className="vaporwave-horizon" />}
      {showGrid &&
        !['editorial', 'neon', 'mono', 'vaporwave'].includes(templateId) && (
          <div className="bg-grid-sheen" />
        )}

      {showRings &&
        !['editorial', 'neon', 'mono'].includes(templateId) && (
          <>
            <div className="bg-ring" style={{ width: 620, height: 620, top: 220, right: -220 }} />
            <div className="bg-ring" style={{ width: 440, height: 440, bottom: 180, left: -150 }} />
          </>
        )}

      {custom.showGrain && <div className="fx-grain" />}
      {custom.showVignette && <div className="fx-vignette" />}
    </div>
  );
}

function Frame({
  templateId,
  slideIndex,
  stats,
  footerRight,
  custom,
  customBgImage,
  customFontFamily,
  includeBars,
  children,
}) {
  const { profile } = stats.activity_stats;
  const displayName = custom.customName.trim() || profile.display_name;
  const displayHandle = (custom.customHandle.trim() || profile.handle).replace(/^@/, '');
  const tfLabel = custom.customTimeframe.trim() || stats.timeframe_label || 'All-Time';
  const footerText = custom.customFooter.trim() || footerRight;
  const customVars = buildCustomVars(custom, templateId, customFontFamily);
  const isLight = TEMPLATES.find((t) => t.id === templateId)?.isLight;

  return (
    <div className={`story-canvas theme-${templateId}`} style={customVars}>
      <SlideBackdrop
        templateId={templateId}
        slideIndex={slideIndex}
        custom={custom}
        customBgImage={customBgImage}
      />
      {includeBars && (
        <div
          style={{
            position: 'absolute',
            top: 26,
            left: 38,
            right: 38,
            zIndex: 30,
            display: 'grid',
            gridTemplateColumns: 'repeat(6, 1fr)',
            gap: 10,
          }}
        >
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              style={{
                height: 8,
                borderRadius: 999,
                background:
                  idx <= slideIndex
                    ? isLight ? '#111111' : '#ffffff'
                    : isLight ? 'rgba(17,17,17,0.18)' : 'rgba(255,255,255,0.28)',
              }}
            />
          ))}
        </div>
      )}
      <div className="slide-content">
        <header className="slide-topbar">
          {custom.showHandle ? (
            <div className="top-pill">
              <span className="pill-accent-dot" />
              <span>@{displayHandle}</span>
            </div>
          ) : (
            <div />
          )}
          {custom.showTimeframe ? (
            <div className="top-pill">
              <span>{tfLabel}</span>
            </div>
          ) : (
            <div />
          )}
        </header>

        {children}

        <footer className="slide-footer">
          <span>{displayName}</span>
          <span>{footerText}</span>
        </footer>
      </div>
    </div>
  );
}

function Slide1Cover(props) {
  const { stats, custom } = props;
  const { totals, timing, shares } = stats.dm_stats;
  const { profile, engagement } = stats.activity_stats;
  const { archetype } = stats;
  const displayName = custom.customName.trim() || profile.display_name;
  const badgeText = custom.customVibeBadge.trim() || archetype.vibe_badge;

  return (
    <Frame {...props} slideIndex={0} footerRight="Slide 1 of 6">
      <div className="slide-stack-lg">
        <section className="s-card-strong cover-card">
          <div className="vibe-badge">{badgeText}</div>
          <h1 className="cover-title s-dynamic-head">
            {displayName}
            <br />
            Wrapped
          </h1>
          <p className="cover-sub">
            {stats.isSample
              ? 'Preview wrap showing how your DMs, Reels, likes, and habits look in this template.'
              : `Every DM, Reel, reaction, and double-tap from ${fmtDate(
                  profile.account_created_ist || stats.dm_stats.date_range.first_message_ist?.slice(0, 10)
                )}.`}
          </p>
        </section>

        <section className="grid-2">
          <div className="s-card stat-tile">
            <div className="stat-val num-tabular">{fmtNum(totals.total_messages)}</div>
            <div className="stat-lbl">Social DMs Exchanged</div>
            <div className="stat-sub">
              {totals.total_conversations} chats across {totals.active_chat_days} days
            </div>
          </div>
          <div className="s-card stat-tile">
            <div className="stat-val num-tabular">{fmtNum(engagement.posts_liked)}</div>
            <div className="stat-lbl">Posts & Reels Liked</div>
            <div className="stat-sub">{fmtNum(engagement.comments_posted)} comments posted</div>
          </div>
          <div className="s-card stat-tile">
            <div className="stat-val num-tabular">{fmtNum(shares.reels_total)}</div>
            <div className="stat-lbl">Reels Shared in DMs</div>
            <div className="stat-sub">
              {fmtNum(shares.reels_sent)} sent / {fmtNum(shares.reels_received)} received
            </div>
          </div>
          <div className="s-card stat-tile">
            <div className="stat-val num-tabular">{timing.longest_dm_streak.days}d</div>
            <div className="stat-lbl">Longest DM Streak</div>
            <div className="stat-sub">
              {fmtDateShort(timing.longest_dm_streak.start_date)} to{' '}
              {fmtDateShort(timing.longest_dm_streak.end_date)}
            </div>
          </div>
        </section>
      </div>
    </Frame>
  );
}

function Slide2InnerCircle(props) {
  const { stats } = props;
  const { top_chats, totals, timing } = stats.dm_stats;
  const top1 = top_chats[0];
  const nextFive = top_chats.slice(1, 6);
  const restFour = top_chats.slice(6, 10);
  const top1Share =
    top1 && totals.total_messages
      ? ((top1.total_messages / totals.total_messages) * 100).toFixed(1)
      : '0';

  return (
    <Frame {...props} slideIndex={1} footerRight={`Peak Hour: ${timing.peak_hour_label}`}>
      <div className="slide-stack-md">
        <div>
          <h2 className="s-heading s-dynamic-head">Your Inner Circle</h2>
          <p className="s-subheading">Top chats across {fmtNum(totals.total_messages)} messages</p>
        </div>

        {top1 ? (
          <section className="s-card-strong spotlight-card">
            <div className="row-between">
              <span className="crown-badge">#1 Most Active</span>
              <span className="mini-chip num-tabular">{top1Share}% of inbox</span>
            </div>
            <div className="row-between-baseline">
              <span className="spotlight-name">{top1.title}</span>
              <span className="spotlight-count num-tabular">{fmtNum(top1.total_messages)}</span>
            </div>
            <div className="split-track lg">
              <div className="split-sent" style={{ width: `${(top1.sent / Math.max(top1.total_messages, 1)) * 100}%` }} />
              <div className="split-recv" style={{ width: `${(top1.received / Math.max(top1.total_messages, 1)) * 100}%` }} />
            </div>
            <div className="row-meta">
              <span>{fmtNum(top1.sent)} sent / {fmtNum(top1.received)} received</span>
              <span>{fmtNum(top1.reels_shared)} Reels / {top1.longest_streak.days}d streak</span>
            </div>
          </section>
        ) : (
          <section className="s-card-strong spotlight-card">
            <p className="roast-line">No chats match your current filter or timeframe.</p>
          </section>
        )}

        <section className="slide-stack-sm">
          {nextFive.map((chat, idx) => (
            <div key={chat.folder} className="s-card chat-row">
              <div className="row-between-baseline">
                <span className="chat-name">#{idx + 2} {chat.title}</span>
                <span className="chat-count num-tabular">{fmtNum(chat.total_messages)}</span>
              </div>
              <div className="split-track">
                <div className="split-sent" style={{ width: `${(chat.sent / Math.max(chat.total_messages, 1)) * 100}%` }} />
                <div className="split-recv" style={{ width: `${(chat.received / Math.max(chat.total_messages, 1)) * 100}%` }} />
              </div>
              <div className="row-meta sm">
                <span>{fmtNum(chat.sent)} sent / {fmtNum(chat.received)} recv</span>
                <span>{fmtNum(chat.reels_shared)} Reels / {chat.longest_streak.days}d</span>
              </div>
            </div>
          ))}
        </section>

        {restFour.length > 0 && (
          <div className="chip-cloud">
            {restFour.map((c, i) => (
              <span key={c.folder} className="mini-chip">
                #{i + 7} {c.title}: <strong className="num-tabular">{fmtNum(c.total_messages)}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
    </Frame>
  );
}

function Slide3ReelsActivity(props) {
  const { stats } = props;
  const { shares, top_reels_chats } = stats.dm_stats;
  const { engagement } = stats.activity_stats;
  const sentRatio = shares.reels_total
    ? ((shares.reels_sent / shares.reels_total) * 100).toFixed(1)
    : '0';

  const tiles = [
    { label: 'Likes Given', val: fmtNum(engagement.posts_liked) },
    { label: 'Story Likes', val: fmtNum(engagement.story_likes_given) },
    { label: 'Comments Liked', val: fmtNum(engagement.comments_liked) },
    { label: 'Reposts', val: fmtNum(engagement.reposts) },
    { label: 'Comments Posted', val: fmtNum(engagement.comments_posted) },
    { label: 'Stories Posted', val: fmtNum(engagement.stories_posted) },
    { label: 'Story Polls', val: fmtNum(engagement.story_polls_created_or_interacted) },
    { label: 'Saved Posts', val: fmtNum(engagement.saved_posts) },
  ];

  return (
    <Frame
      {...props}
      slideIndex={2}
      footerRight={
        engagement.busiest_like_month?.month
          ? `Peak Like Month: ${fmtMonth(engagement.busiest_like_month.month)}`
          : 'Reels & Activity'
      }
    >
      <div className="slide-stack-md">
        <div>
          <h2 className="s-heading s-dynamic-head">Reels & Activity</h2>
          <p className="s-subheading">You sent {sentRatio}% of all Reels shared in your DMs</p>
        </div>

        <section className="s-card-strong reels-hero">
          <div className="row-between-end">
            <div>
              <div className="row-meta">Total Reels Shared in DMs</div>
              <div className="hero-big-num num-tabular">{fmtNum(shares.reels_total)}</div>
            </div>
            <div className="row-meta" style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <span>{fmtNum(shares.posts_total)} posts shared</span>
              <span>{fmtNum(shares.stories_total)} stories shared</span>
            </div>
          </div>

          <div className="split-track lg">
            <div className="split-sent" style={{ width: `${(shares.reels_sent / Math.max(shares.reels_total, 1)) * 100}%` }} />
            <div className="split-recv" style={{ width: `${(shares.reels_received / Math.max(shares.reels_total, 1)) * 100}%` }} />
          </div>

          <div className="slide-stack-xs">
            {top_reels_chats.slice(0, 5).map((c) => (
              <div key={c.folder} className="reel-partner-row">
                <span className="reel-partner-name">{c.title}</span>
                <span className="num-tabular reel-partner-val">
                  <strong>{fmtNum(c.reels_shared)}</strong> ({c.reels_sent} sent / {c.reels_received} recv)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="grid-2 compact-gap">
          {tiles.map((t) => (
            <div key={t.label} className="s-card mini-stat-row">
              <span className="mini-stat-lbl">{t.label}</span>
              <span className="mini-stat-val num-tabular">{t.val}</span>
            </div>
          ))}
        </section>
      </div>
    </Frame>
  );
}

function Slide4Topics(props) {
  const { stats } = props;
  const { engagement, topics_and_interests } = stats.activity_stats;
  const { shares } = stats.dm_stats;
  const tags = engagement.top_niche_hashtags.slice(0, 10);
  const likedCreators = engagement.top_liked_creators.slice(0, 5);
  const sharedCreators = shares.top_shared_reel_creators.slice(0, 5);
  const cats = (topics_and_interests.ad_targeting_categories || []).slice(0, 8);

  return (
    <Frame {...props} slideIndex={3} footerRight="Likes, Shares & Ad Signals">
      <div className="slide-stack-md">
        <div>
          <h2 className="s-heading s-dynamic-head">What Kept You Scrolling</h2>
          <p className="s-subheading">Top liked themes, creators, and ad profile categories</p>
        </div>

        <section className="s-card panel-pad">
          <div className="panel-title">Top Themes in Your Likes</div>
          <div className="chip-cloud">
            {tags.length > 0 ? (
              tags.map((t) => (
                <span key={t.hashtag} className="topic-chip">
                  <span>{t.hashtag}</span>
                  <span className="topic-chip-count">{fmtNum(t.count)}</span>
                </span>
              ))
            ) : (
              <span className="row-meta">No hashtags recorded in this timeframe.</span>
            )}
          </div>
        </section>

        <section className="grid-2 compact-gap">
          <div className="s-card panel-pad-sm">
            <div className="panel-title sm">Most-Liked Creators</div>
            <div className="slide-stack-xs">
              {likedCreators.length > 0 ? (
                likedCreators.map((c) => (
                  <div key={c.username} className="creator-line">
                    <span>@{c.username}</span>
                    <span className="num-tabular muted-txt">{c.count}</span>
                  </div>
                ))
              ) : (
                <span className="row-meta">—</span>
              )}
            </div>
          </div>

          <div className="s-card panel-pad-sm">
            <div className="panel-title sm">Most-Shared in DMs</div>
            <div className="slide-stack-xs">
              {sharedCreators.length > 0 ? (
                sharedCreators.map((c) => (
                  <div key={c.username} className="creator-line">
                    <span>@{c.username}</span>
                    <span className="num-tabular muted-txt">{c.count}</span>
                  </div>
                ))
              ) : (
                <span className="row-meta">—</span>
              )}
            </div>
          </div>
        </section>

        <section className="s-card panel-pad">
          <div className="panel-title sm">Topics Meta Associates With You</div>
          <div className="chip-cloud">
            {cats.length > 0 ? (
              cats.map((cat) => (
                <span key={cat} className="mini-chip">{cat}</span>
              ))
            ) : (
              <span className="row-meta">Ad category list was not included in this export.</span>
            )}
          </div>
        </section>
      </div>
    </Frame>
  );
}

function Slide5Habits(props) {
  const { stats } = props;
  const { timing, totals, emojis } = stats.dm_stats;
  const maxHr = Math.max(...timing.hourly_distribution, 1);
  const topReactions = emojis.top_reaction_emojis_all.slice(0, 6);
  const topTexts = emojis.top_text_emojis_by_self.slice(0, 6);

  return (
    <Frame {...props} slideIndex={4} footerRight={`Peak Day: ${timing.peak_day_of_week}`}>
      <div className="slide-stack-md">
        <div>
          <h2 className="s-heading s-dynamic-head">Late Nights & Emojis</h2>
          <p className="s-subheading">
            {timing.time_of_day_buckets.night_owl_21_04_pct}% of DMs happened between 9 PM and 5 AM
          </p>
        </div>

        <section className="s-card-strong panel-pad">
          <div className="row-between">
            <span className="panel-title" style={{ marginBottom: 0 }}>24-Hour Messaging Rhythm</span>
            <span className="mini-chip">Peak {timing.peak_hour_label}</span>
          </div>
          <div className="hourly-bars">
            {timing.hourly_distribution.map((cnt, hr) => {
              const pct = Math.max(5, Math.round((cnt / maxHr) * 100));
              const isPeak = hr === timing.peak_hour;
              const isNight = hr >= 21 || hr < 5;
              return (
                <div key={hr} className="hour-col">
                  <div
                    className={`hour-fill ${isPeak ? 'peak' : isNight ? 'night' : ''}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="hour-axis">
            <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
          </div>
        </section>

        <section className="grid-2 compact-gap">
          <div className="s-card panel-pad-sm">
            <div className="row-meta sm">Busiest Single Day</div>
            <div className="mid-stat-val num-tabular">{fmtNum(timing.busiest_day.count)} msgs</div>
            <div className="row-meta sm">
              {fmtDate(timing.busiest_day.date)}
              {timing.busiest_day.top_chat ? ` (${timing.busiest_day.top_chat})` : ''}
            </div>
          </div>

          <div className="s-card panel-pad-sm">
            <div className="row-meta sm">Sent / Received Split</div>
            <div className="mid-stat-val num-tabular">{totals.sent_pct}% / {totals.received_pct}%</div>
            <div className="row-meta sm">
              Peak month: {fmtMonth(timing.peak_month)} ({fmtNum(timing.peak_month_count)})
            </div>
          </div>
        </section>

        <section className="s-card panel-pad slide-stack-sm">
          <div>
            <div className="panel-title sm">Top Reaction Emojis</div>
            <div className="emoji-row">
              {topReactions.map((e) => (
                <div key={e.emoji} className="emoji-cell">
                  <span className="emoji-glyph">{e.emoji}</span>
                  <span className="emoji-cnt">{fmtNum(e.count)}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="panel-title sm">Most-Sent Message Emojis</div>
            <div className="emoji-row">
              {topTexts.map((e) => (
                <div key={e.emoji} className="emoji-cell">
                  <span className="emoji-glyph">{e.emoji}</span>
                  <span className="emoji-cnt">{fmtNum(e.count)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </Frame>
  );
}

function Slide6Archetype(props) {
  const { stats, custom } = props;
  const { archetype, dm_stats, activity_stats } = stats;
  const { totals, shares, timing } = dm_stats;
  const { engagement } = activity_stats;
  const maxDayLabel = fmtDateShort(timing.busiest_day.date) || 'Max';
  const badgeText = custom.customVibeBadge.trim() || archetype.vibe_badge;
  const titleText = custom.customArchetypeTitle.trim() || archetype.title;
  const line1 = custom.customRoast1.trim() || archetype.summary_lines[0];
  const line2 = custom.customRoast2.trim() || archetype.summary_lines[1];

  const recap = [
    { val: fmtNum(totals.total_messages), lbl: 'Social DMs' },
    { val: fmtNum(engagement.posts_liked), lbl: 'Posts Liked' },
    { val: fmtNum(shares.reels_total), lbl: 'Reels Shared' },
    { val: `${timing.longest_dm_streak.days}d`, lbl: 'Best Streak' },
    { val: `${String(timing.peak_hour).padStart(2, '0')}:00`, lbl: 'Peak Hour' },
    { val: fmtNum(timing.busiest_day.count), lbl: `Max (${maxDayLabel})` },
  ];

  return (
    <Frame {...props} slideIndex={5} footerRight="At a Glance">
      <div className="slide-stack-lg">
        <section className="s-card-strong archetype-card">
          <div className="vibe-badge">{badgeText}</div>
          <h2 className="archetype-heading s-dynamic-head">{titleText}</h2>
          <div className="slide-stack-sm">
            {line1 && <p className="roast-line">{line1}</p>}
            {line2 && <p className="roast-line">{line2}</p>}
          </div>
        </section>

        <section className="grid-3">
          {recap.map((item) => (
            <div key={item.lbl} className="s-card recap-box">
              <div className="recap-val num-tabular">{item.val}</div>
              <div className="recap-lbl">{item.lbl}</div>
            </div>
          ))}
        </section>

        <div className="s-card panel-pad-sm row-between" style={{ fontSize: 23 }}>
          <span>
            Top Reaction: {dm_stats.emojis.top_reaction_emojis_all[0]?.emoji || '—'} (
            {fmtNum(dm_stats.emojis.top_reaction_emojis_all[0]?.count || 0)})
          </span>
          <span>
            Top Text Emoji: {dm_stats.emojis.top_text_emojis_by_self[0]?.emoji || '—'} (
            {fmtNum(dm_stats.emojis.top_text_emojis_by_self[0]?.count || 0)})
          </span>
        </div>

        {/* Non-removable subtle brand watermark on the final shareable slide */}
        <div
          style={{
            textAlign: 'center',
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.01em',
            opacity: 0.72,
            color: 'var(--s-text)',
            marginTop: -8,
          }}
        >
          Get yours at instawrap.axistiers.in
        </div>
      </div>
    </Frame>
  );
}

export function StorySlide({
  templateId = 'glass',
  slideIndex = 0,
  stats,
  customization,
  includeProgressBars = false,
  customBgImage = '',
  customFontFamily = '',
}) {
  const custom = { ...DEFAULT_CUSTOMIZATION, ...(customization || {}) };
  const shared = {
    templateId,
    stats,
    custom,
    includeBars: includeProgressBars,
    customBgImage,
    customFontFamily,
  };
  switch (slideIndex) {
    case 0:
      return <Slide1Cover {...shared} />;
    case 1:
      return <Slide2InnerCircle {...shared} />;
    case 2:
      return <Slide3ReelsActivity {...shared} />;
    case 3:
      return <Slide4Topics {...shared} />;
    case 4:
      return <Slide5Habits {...shared} />;
    case 5:
      return <Slide6Archetype {...shared} />;
    default:
      return <Slide1Cover {...shared} />;
  }
}
