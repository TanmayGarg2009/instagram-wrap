import React, { useEffect, useMemo, useRef, useState } from 'react';
import { domToJpeg, domToPng } from 'modern-screenshot';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Grid,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  COLOR_PRESETS,
  DEFAULT_CUSTOMIZATION,
  FONT_OPTIONS,
  SLIDE_META,
  TEMPLATES,
} from './data/templates';
import { SAMPLE_WRAP } from './data/sampleWrap';
import { EXPORT_STEPS } from './data/exportSteps';
import { computeStatsFromParsed, readInstagramZip } from './lib/parseInstagramZip';
import {
  clearPrefsLocal,
  deserializeParsedFromStorage,
  idbClearAll,
  idbDelete,
  idbGet,
  idbSet,
  loadPrefsLocal,
  savePrefsLocal,
  serializeParsedForStorage,
} from './lib/localStore';
import { StorySlide } from './components/StorySlide';

const SLIDE_W = 1080;
const SLIDE_H = 1920;

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

function triggerDownload(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function registerCustomFont(buffer, name) {
  const safeFamily = `UserFont_${name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20) || 'Custom'}`;
  const fontFace = new FontFace(safeFamily, buffer);
  await fontFace.load();
  document.fonts.add(fontFace);
  return safeFamily;
}

function StoryPreviewBox({
  templateId,
  activeSlide,
  setActiveSlide,
  stats,
  customization,
  customBgImage,
  customFontFamily,
  maxHeight = 560,
}) {
  const isLight = TEMPLATES.find((t) => t.id === templateId)?.isLight;
  const scale = Math.min(maxHeight / SLIDE_H, 0.34);
  const w = Math.round(SLIDE_W * scale);
  const h = Math.round(SLIDE_H * scale);

  const prev = () => setActiveSlide((s) => Math.max(0, s - 1));
  const next = () => setActiveSlide((s) => Math.min(SLIDE_META.length - 1, s + 1));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div className="preview-frame-outer" style={{ width: w, height: h }}>
        <div className="preview-scale-inner" style={{ transform: `scale(${scale})` }}>
          <div className={`progress-overlay ${isLight ? 'theme-light-overlay' : ''}`}>
            {SLIDE_META.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                className="progress-seg"
                aria-label={`Slide ${idx + 1}: ${s.title}`}
                onClick={() => setActiveSlide(idx)}
              >
                <div className={`progress-fill ${idx <= activeSlide ? 'filled' : ''}`} />
              </button>
            ))}
          </div>
          <button type="button" className="tap-zone left" aria-label="Previous slide" onClick={prev} />
          <button type="button" className="tap-zone right" aria-label="Next slide" onClick={next} />
          <StorySlide
            templateId={templateId}
            slideIndex={activeSlide}
            stats={stats}
            customization={customization}
            customBgImage={customBgImage}
            customFontFamily={customFontFamily}
            includeProgressBars={false}
          />
        </div>
      </div>

      <div className="mini-controls">
        <button type="button" className="icon-btn" onClick={prev} disabled={activeSlide === 0} aria-label="Previous slide">
          <ChevronLeft size={16} />
        </button>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--site-muted)' }}>
          {SLIDE_META[activeSlide].title} ({activeSlide + 1}/6)
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={next}
          disabled={activeSlide === SLIDE_META.length - 1}
          aria-label="Next slide"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function App() {
  // Hydrate instant UI prefs synchronously from localStorage
  const initialPrefs = useMemo(() => loadPrefsLocal(), []);

  const [templateId, setTemplateId] = useState(initialPrefs?.templateId || 'glass');
  const [activeSlide, setActiveSlide] = useState(initialPrefs?.activeSlide ?? 0);
  const [guideStep, setGuideStep] = useState(0);
  const [showAllSteps, setShowAllSteps] = useState(false);

  const [rawParsed, setRawParsed] = useState(null);
  const [timeframe, setTimeframe] = useState(initialPrefs?.timeframe || 'alltime');
  const [excludedFolders, setExcludedFolders] = useState(initialPrefs?.excludedFolders || []);
  const [chatSearch, setChatSearch] = useState('');

  const [studioTab, setStudioTab] = useState('themes'); // 'themes' | 'design' | 'chats' | 'text'
  const [custom, setCustom] = useState(() => ({
    ...DEFAULT_CUSTOMIZATION,
    ...(initialPrefs?.custom || {}),
  }));

  const [customBgImage, setCustomBgImage] = useState('');
  const [customFontFamily, setCustomFontFamily] = useState('');
  const [customFontName, setCustomFontName] = useState('');
  const [restoredNote, setRestoredNote] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [parseProgress, setParseProgress] = useState(0);
  const [parseLabel, setParseLabel] = useState('');
  const [parseError, setParseError] = useState('');

  const [exportSlideIndex, setExportSlideIndex] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);

  const fileInputRef = useRef(null);
  const fontInputRef = useRef(null);
  const bgInputRef = useRef(null);
  const exportStageRef = useRef(null);
  const studioRef = useRef(null);

  const updateCustom = (patch) => setCustom((prev) => ({ ...prev, ...patch }));

  // Persist instant UI settings to localStorage whenever they change
  useEffect(() => {
    savePrefsLocal({
      templateId,
      activeSlide,
      timeframe,
      excludedFolders,
      custom,
    });
  }, [templateId, activeSlide, timeframe, excludedFolders, custom]);

  // Restore heavy data (parsed Instagram export, custom font, background photo) from IndexedDB on load
  useEffect(() => {
    let active = true;
    (async () => {
      const [storedParsed, storedBg, storedFont] = await Promise.all([
        idbGet('parsed_instagram_data'),
        idbGet('custom_bg_image'),
        idbGet('custom_font_data'),
      ]);
      if (!active) return;

      const restoredPieces = [];
      if (storedParsed) {
        const hydrated = deserializeParsedFromStorage(storedParsed);
        if (hydrated) {
          setRawParsed(hydrated);
          restoredPieces.push('your export');
        }
      }
      if (storedBg) {
        setCustomBgImage(storedBg);
        restoredPieces.push('background');
      }
      if (storedFont?.buffer && storedFont?.name) {
        try {
          const fam = await registerCustomFont(storedFont.buffer.slice(0), storedFont.name);
          if (active) {
            setCustomFontFamily(fam);
            setCustomFontName(storedFont.name);
            restoredPieces.push('custom font');
          }
        } catch {
          // ignore broken saved font
        }
      }
      if (restoredPieces.length > 0 && active) {
        setRestoredNote(`Restored ${restoredPieces.join(', ')} from browser storage`);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeStats = useMemo(() => {
    if (!rawParsed) return SAMPLE_WRAP;
    return computeStatsFromParsed(rawParsed, { timeframe, excludedFolders });
  }, [rawParsed, timeframe, excludedFolders]);

  const filteredChatOptions = useMemo(() => {
    const opts = activeStats.allChatOptions || [];
    const q = chatSearch.trim().toLowerCase();
    if (!q) return opts;
    return opts.filter((c) => c.title.toLowerCase().includes(q));
  }, [activeStats.allChatOptions, chatSearch]);

  const excludedChatObjects = useMemo(() => {
    const map = new Map((activeStats.allChatOptions || []).map((c) => [c.folder, c]));
    return excludedFolders.map((folder) => map.get(folder) || { folder, title: folder, count: 0 });
  }, [activeStats.allChatOptions, excludedFolders]);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') setActiveSlide((s) => Math.max(0, s - 1));
      if (e.key === 'ArrowRight') setActiveSlide((s) => Math.min(SLIDE_META.length - 1, s + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleRandomize = () => {
    const randTpl = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
    const randPal = COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)];
    const nonCustomFonts = FONT_OPTIONS.filter((f) => f.id !== 'template');
    const randFont = nonCustomFonts[Math.floor(Math.random() * nonCustomFonts.length)];
    setTemplateId(randTpl.id);
    updateCustom({
      accentColor: randPal.accent,
      accent2Color: randPal.accent2,
      bgColor: '',
      bgMode: 'template',
      fontId: randFont.id,
      radius: [6, 16, 28, 36, 44][Math.floor(Math.random() * 5)],
      showGrain: Math.random() > 0.5,
      showVignette: Math.random() > 0.5,
    });
  };

  const handleCustomFontUpload = async (file) => {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const fam = await registerCustomFont(buf.slice(0), file.name);
      setCustomFontFamily(fam);
      setCustomFontName(file.name);
      updateCustom({ fontId: 'custom' });
      await idbSet('custom_font_data', { name: file.name, buffer: buf });
      setRestoredNote(`Saved custom font "${file.name}" locally`);
    } catch {
      setExportStatus('Could not load that font file. Try a valid .ttf, .otf, .woff, or .woff2.');
    }
  };

  const handleBgImageUpload = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setCustomBgImage(dataUrl);
      await idbSet('custom_bg_image', dataUrl);
      setRestoredNote('Saved custom background locally');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveBgImage = async () => {
    setCustomBgImage('');
    await idbDelete('custom_bg_image');
  };

  const handleRemoveCustomFont = async () => {
    setCustomFontFamily('');
    setCustomFontName('');
    if (custom.fontId === 'custom') updateCustom({ fontId: 'template' });
    if (custom.bodyFontId === 'custom') updateCustom({ bodyFontId: 'template' });
    await idbDelete('custom_font_data');
  };

  const handleClearAllSaved = async () => {
    await idbClearAll();
    clearPrefsLocal();
    setRawParsed(null);
    setTemplateId('glass');
    setCustom(DEFAULT_CUSTOMIZATION);
    setExcludedFolders([]);
    setTimeframe('alltime');
    setCustomBgImage('');
    setCustomFontFamily('');
    setCustomFontName('');
    setParseProgress(0);
    setParseLabel('');
    setRestoredNote('Cleared all locally saved data.');
  };

  const handleFiles = async (files) => {
    if (!files || files.length === 0) return;
    const zips = Array.from(files).filter((f) => f.name.toLowerCase().endsWith('.zip'));
    if (zips.length === 0) {
      setParseError('Please drop your Instagram export .zip file (Format: JSON).');
      return;
    }
    setParseError('');
    setParseProgress(4);
    setParseLabel('Opening ZIP archive...');
    try {
      const { rawParsed: parsed } = await readInstagramZip(zips, (pct, msg) => {
        setParseProgress(pct);
        setParseLabel(msg);
      });
      setRawParsed(parsed);
      setTimeframe('alltime');
      setExcludedFolders([]);
      setChatSearch('');
      setActiveSlide(0);
      setStudioTab('chats');
      const ok = await idbSet('parsed_instagram_data', serializeParsedForStorage(parsed));
      setRestoredNote(ok ? 'Saved locally in browser (survives reloads)' : 'Loaded in memory');
      setTimeout(() => {
        studioRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 250);
    } catch (err) {
      setParseProgress(0);
      setParseLabel('');
      setParseError(err.message || 'Could not parse this ZIP file.');
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const toggleExclude = (folder) => {
    setExcludedFolders((prev) =>
      prev.includes(folder) ? prev.filter((x) => x !== folder) : [...prev, folder]
    );
  };

  const renderSlideToImage = async (index) => {
    setExportSlideIndex(index);
    await document.fonts.ready;
    await nextFrame();
    const node = exportStageRef.current?.firstElementChild;
    if (!node) throw new Error('Export stage unavailable');
    const scale = custom.exportScale === 2 ? 2 : 1;
    const opts = {
      width: SLIDE_W,
      height: SLIDE_H,
      scale,
      style: { opacity: '1' },
    };
    if (custom.exportFormat === 'jpeg') {
      return domToJpeg(node, { ...opts, quality: 0.94 });
    }
    return domToPng(node, opts);
  };

  const handleDownloadCurrent = async () => {
    if (isExporting) return;
    const ext = custom.exportFormat === 'jpeg' ? 'jpg' : 'png';
    const resLabel = custom.exportScale === 2 ? '2160×3840' : '1080×1920';
    setIsExporting(true);
    setExportStatus(`Rendering Slide ${activeSlide + 1} at ${resLabel} ${ext.toUpperCase()}...`);
    try {
      const url = await renderSlideToImage(activeSlide);
      const handle = (custom.customHandle.trim() || activeStats.activity_stats.profile.handle || 'wrapped').replace(/^@/, '');
      triggerDownload(url, `${handle}_${templateId}_slide_${activeSlide + 1}.${ext}`);
      setExportStatus(`Saved Slide ${activeSlide + 1} (${templateId}) as ${resLabel} ${ext.toUpperCase()}.`);
    } catch (err) {
      setExportStatus(`Export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadAll = async () => {
    if (isExporting) return;
    const ext = custom.exportFormat === 'jpeg' ? 'jpg' : 'png';
    const resLabel = custom.exportScale === 2 ? '2160×3840' : '1080×1920';
    setIsExporting(true);
    const handle = (custom.customHandle.trim() || activeStats.activity_stats.profile.handle || 'wrapped').replace(/^@/, '');
    try {
      for (let i = 0; i < SLIDE_META.length; i += 1) {
        setExportStatus(`Exporting Slide ${i + 1} of 6 (${resLabel})...`);
        const url = await renderSlideToImage(i);
        triggerDownload(url, `${handle}_${templateId}_slide_${i + 1}_${SLIDE_META[i].id}.${ext}`);
        await new Promise((r) => setTimeout(r, 260));
      }
      setExportStatus(`Exported all 6 ${templateId} slides at ${resLabel} ${ext.toUpperCase()}.`);
    } catch (err) {
      setExportStatus(`Export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const baseUrl = import.meta.env.BASE_URL;
  const currentStep = EXPORT_STEPS[guideStep];
  const selectedTpl = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const effectiveHandle = (custom.customHandle.trim() || activeStats.activity_stats.profile.handle).replace(/^@/, '');
  const fontSelectOptions = customFontFamily
    ? [...FONT_OPTIONS, { id: 'custom', label: `Custom: ${customFontName || 'Uploaded'}`, css: '' }]
    : FONT_OPTIONS;

  return (
    <div className="app-root" data-template={templateId}>
      <header className="site-nav">
        <div className="container nav-inner">
          <a href="#top" className="brand-mark">
            <span className="brand-dot" />
            <span>Unwrapped</span>
          </a>
          <nav className="nav-links">
            <a href="#templates">Themes</a>
            <a href="#how-to-export">How to Export</a>
            <a href="#upload">Upload ZIP</a>
            <a href="#studio">Studio</a>
            <a href="#privacy">Privacy</a>
          </nav>
          <a href="#studio" className="nav-cta">Open Studio</a>
        </div>
      </header>

      <main id="top">
        {/* HERO */}
        <section className="hero-section">
          <div className="container hero-grid">
            <div>
              <div className="hero-pill">
                <Sparkles size={14} />
                <span>10 themes · 12+ fonts · custom upload · works offline</span>
              </div>
              <h1 className="hero-title">Your Instagram export, turned into 6 shareable stories.</h1>
              <p className="hero-copy">
                Choose from 10 themes, upload your own font or background photo, customize every
                color and slider, and auto-save everything locally so reloading never loses your work.
              </p>
              <div className="hero-btns">
                <a href="#upload" className="btn btn-primary">
                  <Upload size={17} />
                  <span>Upload your .zip</span>
                </a>
                <a href="#studio" className="btn btn-ghost">
                  <Palette size={17} />
                  <span>Customize in Studio</span>
                </a>
              </div>
              <div className="trust-row">
                <span className="trust-item">
                  <ShieldCheck size={16} />
                  <span>Auto-saved locally & offline</span>
                </span>
                <span className="trust-item">
                  <Lock size={16} />
                  <span>Never asks for your IG password</span>
                </span>
                {installPrompt && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '7px 14px', fontSize: 12 }}
                    onClick={handleInstallApp}
                  >
                    <Download size={14} />
                    <span>Install app</span>
                  </button>
                )}
                {isOffline && (
                  <span className="trust-item" style={{ color: '#67e8f9' }}>
                    <span>Offline mode active</span>
                  </span>
                )}
              </div>
            </div>

            <div className="hero-preview-col">
              <div className="preview-label-bar">
                <span>{rawParsed ? `Live wrap: @${effectiveHandle}` : `Sample preview · ${selectedTpl.name}`}</span>
              </div>
              <StoryPreviewBox
                templateId={templateId}
                activeSlide={activeSlide}
                setActiveSlide={setActiveSlide}
                stats={activeStats}
                customization={custom}
                customBgImage={customBgImage}
                customFontFamily={customFontFamily}
                maxHeight={560}
              />
            </div>
          </div>
        </section>

        {/* 10 THEMES GALLERY */}
        <section id="templates" className="section-block">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>10 pre-made themes</h2>
                <p>
                  Click any theme to preview it instantly with placeholder stats—or restyle your
                  uploaded Instagram wrap on the fly.
                </p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={handleRandomize}>
                <Shuffle size={16} />
                <span>Surprise me</span>
              </button>
            </div>

            <div className="templates-grid">
              {TEMPLATES.map((tpl) => {
                const selected = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`tpl-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setTemplateId(tpl.id);
                      updateCustom({ bgMode: 'template', bgColor: '' });
                    }}
                  >
                    <div className="tpl-swatch-box" style={{ background: tpl.previewBg }}>
                      <div className="tpl-swatch-dots">
                        {tpl.swatches.map((hex) => (
                          <span key={hex} style={{ background: hex }} />
                        ))}
                      </div>
                      <div className="tpl-mini-bars">
                        <i style={{ width: '78%', background: tpl.isLight ? 'rgba(17,17,17,0.45)' : 'rgba(255,255,255,0.55)' }} />
                        <i style={{ width: '52%', background: tpl.isLight ? 'rgba(17,17,17,0.22)' : 'rgba(255,255,255,0.28)' }} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="tpl-name">{tpl.name}</span>
                      {selected && <Check size={16} color="var(--site-accent)" />}
                    </div>
                    <span className="tpl-tag">{tpl.tagline}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 10-STEP VISUAL GUIDE */}
        <section id="how-to-export" className="section-block">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>How to download your Instagram data</h2>
                <p>
                  Follow these 10 annotated screenshots inside Instagram. Make sure you switch Format
                  from HTML to <strong>JSON</strong>.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowAllSteps((v) => !v)}
              >
                <Grid size={16} />
                <span>{showAllSteps ? 'Interactive phone view' : 'View all 10 steps'}</span>
              </button>
            </div>

            {showAllSteps ? (
              <div className="steps-all-grid">
                {EXPORT_STEPS.map((st) => (
                  <div key={st.step} className="step-thumb-card">
                    <img src={`${baseUrl}${st.image}`} alt={`Step ${st.step}: ${st.title}`} loading="lazy" />
                    <div>
                      <strong>{st.step}. {st.title}</strong>
                      <span style={{ fontSize: 12, color: 'var(--site-muted)', lineHeight: 1.4 }}>{st.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="guide-layout">
                <div className="phone-mockup">
                  <img
                    src={`${baseUrl}${currentStep.image}`}
                    alt={`Step ${currentStep.step}: ${currentStep.title}`}
                  />
                </div>

                <div>
                  <div className="step-detail-card">
                    <span className="step-badge-txt">Step {currentStep.step} of {EXPORT_STEPS.length}</span>
                    <h3>{currentStep.title}</h3>
                    <p>{currentStep.detail}</p>
                    <div className="step-tip">Tip: {currentStep.tip}</div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setGuideStep((s) => Math.max(0, s - 1))}
                        disabled={guideStep === 0}
                      >
                        <ChevronLeft size={16} />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setGuideStep((s) => Math.min(EXPORT_STEPS.length - 1, s + 1))}
                        disabled={guideStep === EXPORT_STEPS.length - 1}
                      >
                        <span>Next step</span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="steps-list-grid">
                    {EXPORT_STEPS.map((st, idx) => (
                      <button
                        key={st.step}
                        type="button"
                        className={`step-pill-btn ${idx === guideStep ? 'is-active' : ''}`}
                        onClick={() => setGuideStep(idx)}
                      >
                        <span className="step-num-dot">{st.step}</span>
                        <span>{st.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* UPLOAD DROPZONE */}
        <section id="upload" className="section-block">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Drop your export ZIP</h2>
                <p>
                  Streams only <code>.json</code> entries right in your browser (200 MB–2 GB phone
                  exports stay smooth) and auto-saves your parsed data in IndexedDB so reloads never lose it.
                </p>
              </div>
            </div>

            <div
              className={`dropzone-card ${isDragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
            >
              <div className="drop-icon-circle">
                <FileArchive size={30} />
              </div>
              <h3>Drop one or more Instagram .zip files here</h3>
              <p>
                Supports split Meta exports (Part 1, Part 2, etc.). Saved privately in your own
                browser storage until you click Clear saved data.
              </p>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={17} />
                  <span>Choose .zip file</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => studioRef.current?.scrollIntoView({ behavior: 'smooth' })}
                >
                  <span>Open Studio</span>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".zip,application/zip"
                multiple
                hidden
                onChange={(e) => handleFiles(e.target.files)}
              />

              {parseProgress > 0 && (
                <div className="parse-progress-wrap">
                  <div className="parse-bar-track">
                    <div className="parse-bar-fill" style={{ width: `${parseProgress}%` }} />
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--site-muted)' }}>{parseLabel}</div>
                </div>
              )}

              {parseError && <div className="error-banner">{parseError}</div>}
            </div>
          </div>
        </section>

        {/* FULL STUDIO EDITOR */}
        <section id="studio" className="section-block" ref={studioRef}>
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Studio editor</h2>
                <p>
                  {rawParsed
                    ? `Editing @${effectiveHandle}. Every change saves automatically in your browser.`
                    : 'Customizing the @alex.afterhours sample wrap—drop your .zip above to keep these exact styles on your real data.'}
                </p>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className="saved-badge">
                    <Save size={13} />
                    <span>{restoredNote || 'Auto-saving locally'}</span>
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-ghost" onClick={handleRandomize}>
                  <Shuffle size={15} />
                  <span>Surprise me</span>
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setCustom(DEFAULT_CUSTOMIZATION)}>
                  <RotateCcw size={15} />
                  <span>Reset style</span>
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleClearAllSaved}>
                  <Trash2 size={15} />
                  <span>Clear saved</span>
                </button>
              </div>
            </div>

            <div className="studio-panel">
              <div className="studio-controls-card">
                {/* 4-Tab Bar */}
                <div className="studio-tabs-4" role="tablist">
                  {[
                    { id: 'themes', label: 'Themes', icon: Palette },
                    { id: 'design', label: 'Design', icon: Sparkles },
                    { id: 'chats', label: excludedFolders.length ? `Chats (${excludedFolders.length})` : 'Chats', icon: SlidersHorizontal },
                    { id: 'text', label: 'Text', icon: Type },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        className={`studio-tab-btn ${studioTab === tab.id ? 'is-active' : ''}`}
                        onClick={() => setStudioTab(tab.id)}
                      >
                        <Icon size={13} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* THEMES TAB */}
                {studioTab === 'themes' && (
                  <div className="tab-pane">
                    <div>
                      <span className="control-group-label">10 themes</span>
                      <div className="template-chips-wrap">
                        {TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            className={`seg-btn ${tpl.id === templateId ? 'is-active' : ''}`}
                            onClick={() => {
                              setTemplateId(tpl.id);
                              updateCustom({ bgMode: 'template', bgColor: '' });
                            }}
                          >
                            {tpl.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="control-group-label">12 color palettes</span>
                      <div className="preset-swatches-row">
                        {COLOR_PRESETS.map((p) => (
                          <button
                            key={p.name}
                            type="button"
                            className="preset-swatch-btn"
                            onClick={() =>
                              updateCustom({
                                accentColor: p.accent,
                                accent2Color: p.accent2,
                                bgColor: p.bg,
                                bgMode: p.bg ? 'solid' : 'template',
                              })
                            }
                          >
                            <span
                              className="preset-dot"
                              style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})` }}
                            />
                            <span>{p.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="control-group-label">Background mode</span>
                      <div className="segmented-row-3">
                        {[
                          { id: 'template', label: 'Theme' },
                          { id: 'gradient', label: 'Gradient' },
                          { id: 'solid', label: 'Solid' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className={`seg-btn ${custom.bgMode === m.id ? 'is-active' : ''}`}
                            onClick={() => updateCustom({ bgMode: m.id })}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {custom.bgMode === 'gradient' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="color-pickers-grid">
                          <label className="color-field">
                            <span>Start</span>
                            <input
                              type="color"
                              value={custom.gradStart}
                              onChange={(e) => updateCustom({ gradStart: e.target.value })}
                            />
                          </label>
                          <label className="color-field">
                            <span>End</span>
                            <input
                              type="color"
                              value={custom.gradEnd}
                              onChange={(e) => updateCustom({ gradEnd: e.target.value })}
                            />
                          </label>
                          <label className="slider-row" style={{ justifyContent: 'center' }}>
                            <span><span>Angle</span><strong>{custom.gradAngle}°</strong></span>
                            <input
                              type="range"
                              min="0"
                              max="360"
                              value={custom.gradAngle}
                              onChange={(e) => updateCustom({ gradAngle: Number(e.target.value) })}
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {custom.bgMode === 'solid' && (
                      <label className="color-field">
                        <span>Solid background color</span>
                        <input
                          type="color"
                          value={custom.bgColor || (selectedTpl.isLight ? '#f5f0e6' : '#070914')}
                          onChange={(e) => updateCustom({ bgColor: e.target.value })}
                        />
                      </label>
                    )}

                    <div>
                      <span className="control-group-label">Custom background photo (saved locally)</span>
                      <div className="upload-mini-row">
                        <button
                          type="button"
                          className="upload-mini-btn"
                          onClick={() => bgInputRef.current?.click()}
                        >
                          <ImageIcon size={14} />
                          <span>{customBgImage ? 'Change photo' : 'Upload photo'}</span>
                        </button>
                        {customBgImage && (
                          <button type="button" className="inline-link-btn" onClick={handleRemoveBgImage}>
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        ref={bgInputRef}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleBgImageUpload(e.target.files?.[0])}
                      />
                      {customBgImage && (
                        <label className="slider-row" style={{ marginTop: 10 }}>
                          <span>
                            <span>Photo dim overlay</span>
                            <strong>{Math.round(custom.bgImageDim * 100)}%</strong>
                          </span>
                          <input
                            type="range"
                            min="0"
                            max="90"
                            value={Math.round(custom.bgImageDim * 100)}
                            onChange={(e) => updateCustom({ bgImageDim: Number(e.target.value) / 100 })}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )}

                {/* DESIGN TAB */}
                {studioTab === 'design' && (
                  <div className="tab-pane">
                    <div className="color-pickers-grid">
                      <label className="color-field">
                        <span>Accent</span>
                        <input
                          type="color"
                          value={custom.accentColor || selectedTpl.accent}
                          onChange={(e) => updateCustom({ accentColor: e.target.value })}
                        />
                      </label>
                      <label className="color-field">
                        <span>Secondary</span>
                        <input
                          type="color"
                          value={custom.accent2Color || selectedTpl.accent2 || '#06b6d4'}
                          onChange={(e) => updateCustom({ accent2Color: e.target.value })}
                        />
                      </label>
                      <label className="color-field">
                        <span>Text</span>
                        <input
                          type="color"
                          value={custom.textColor || (selectedTpl.isLight ? '#1c1714' : '#f8fafc')}
                          onChange={(e) => updateCustom({ textColor: e.target.value })}
                        />
                      </label>
                    </div>

                    <div>
                      <span className="control-group-label">Display font</span>
                      <select
                        className="custom-input"
                        value={custom.fontId}
                        onChange={(e) => updateCustom({ fontId: e.target.value })}
                      >
                        {fontSelectOptions.map((f) => (
                          <option key={f.id} value={f.id}>{f.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="control-group-label">Body font</span>
                      <select
                        className="custom-input"
                        value={custom.bodyFontId}
                        onChange={(e) => updateCustom({ bodyFontId: e.target.value })}
                      >
                        {fontSelectOptions.map((f) => (
                          <option key={f.id} value={f.id}>{f.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="control-group-label">Upload your own font (.ttf, .otf, .woff2)</span>
                      <div className="upload-mini-row">
                        <button
                          type="button"
                          className="upload-mini-btn"
                          onClick={() => fontInputRef.current?.click()}
                        >
                          <Type size={14} />
                          <span>{customFontName ? `Replace ${customFontName}` : 'Upload font file'}</span>
                        </button>
                        {customFontFamily && (
                          <button type="button" className="inline-link-btn" onClick={handleRemoveCustomFont}>
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        ref={fontInputRef}
                        type="file"
                        accept=".ttf,.otf,.woff,.woff2"
                        hidden
                        onChange={(e) => handleCustomFontUpload(e.target.files?.[0])}
                      />
                    </div>

                    <div>
                      <span className="control-group-label">Heading style</span>
                      <div className="segmented-row-3">
                        {[
                          { id: 'none', label: 'Default' },
                          { id: 'uppercase', label: 'UPPER' },
                          { id: 'lowercase', label: 'lower' },
                        ].map((tt) => (
                          <button
                            key={tt.id}
                            type="button"
                            className={`seg-btn ${custom.textTransform === tt.id ? 'is-active' : ''}`}
                            onClick={() => updateCustom({ textTransform: tt.id })}
                          >
                            {tt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sliders-stack">
                      <label className="slider-row">
                        <span><span>Heading size</span><strong>{Math.round(custom.headingScale * 100)}%</strong></span>
                        <input
                          type="range"
                          min="80"
                          max="120"
                          value={Math.round(custom.headingScale * 100)}
                          onChange={(e) => updateCustom({ headingScale: Number(e.target.value) / 100 })}
                        />
                      </label>
                      <label className="slider-row">
                        <span><span>Corner roundness</span><strong>{custom.radius === null ? 'Auto' : `${custom.radius}px`}</strong></span>
                        <input
                          type="range"
                          min="0"
                          max="52"
                          value={custom.radius ?? 32}
                          onChange={(e) => updateCustom({ radius: Number(e.target.value) })}
                        />
                      </label>
                      <label className="slider-row">
                        <span><span>Glass blur</span><strong>{custom.blur === null ? 'Auto' : `${custom.blur}px`}</strong></span>
                        <input
                          type="range"
                          min="0"
                          max="48"
                          value={custom.blur ?? 28}
                          onChange={(e) => updateCustom({ blur: Number(e.target.value) })}
                        />
                      </label>
                      <label className="slider-row">
                        <span><span>Card opacity</span><strong>{custom.cardOpacity === null ? 'Auto' : `${custom.cardOpacity}%`}</strong></span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={custom.cardOpacity ?? 40}
                          onChange={(e) => updateCustom({ cardOpacity: Number(e.target.value) })}
                        />
                      </label>
                      <label className="slider-row">
                        <span><span>Border width</span><strong>{custom.borderWidth === null ? 'Auto' : `${custom.borderWidth}px`}</strong></span>
                        <input
                          type="range"
                          min="0"
                          max="4"
                          step="0.5"
                          value={custom.borderWidth ?? 1.5}
                          onChange={(e) => updateCustom({ borderWidth: Number(e.target.value) })}
                        />
                      </label>
                      <label className="slider-row">
                        <span><span>Aurora glow</span><strong>{Math.round(custom.orbOpacity * 100)}%</strong></span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={Math.round(custom.orbOpacity * 100)}
                          onChange={(e) => updateCustom({ orbOpacity: Number(e.target.value) / 100 })}
                        />
                      </label>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showGrid} onChange={(e) => updateCustom({ showGrid: e.target.checked })} />
                        <span>Grid / frame</span>
                      </label>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showRings} onChange={(e) => updateCustom({ showRings: e.target.checked })} />
                        <span>Prism rings</span>
                      </label>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showGrain} onChange={(e) => updateCustom({ showGrain: e.target.checked })} />
                        <span>Film grain</span>
                      </label>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showVignette} onChange={(e) => updateCustom({ showVignette: e.target.checked })} />
                        <span>Vignette</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* CHATS TAB */}
                {studioTab === 'chats' && (
                  <div className="tab-pane">
                    {!rawParsed ? (
                      <div className="empty-data-box">
                        <p>Upload your Instagram .zip above to filter timeframes and exclude or re-include specific chats.</p>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload size={16} />
                          <span>Choose .zip file</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <span className="control-group-label">Timeframe</span>
                          <div className="segmented-row">
                            {[
                              { id: 'alltime', label: 'All Time' },
                              { id: '2026', label: '2026' },
                              { id: '2025', label: '2025' },
                              { id: 'last365', label: 'Last 12 mo' },
                            ].map((tf) => (
                              <button
                                key={tf.id}
                                type="button"
                                className={`seg-btn ${timeframe === tf.id ? 'is-active' : ''}`}
                                onClick={() => setTimeframe(tf.id)}
                              >
                                {tf.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {excludedFolders.length > 0 && (
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <span className="control-group-label" style={{ marginBottom: 0 }}>
                                Excluded ({excludedFolders.length}) — tap to re-include
                              </span>
                              <button type="button" className="inline-link-btn" onClick={() => setExcludedFolders([])}>
                                Restore all
                              </button>
                            </div>
                            <div className="excluded-chips-bar">
                              {excludedChatObjects.map((c) => (
                                <button
                                  key={c.folder}
                                  type="button"
                                  className="excluded-chip"
                                  onClick={() => toggleExclude(c.folder)}
                                >
                                  <span>{c.title}</span>
                                  <X size={13} />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <span className="control-group-label">
                            All chats ({filteredChatOptions.length}) — toggle to hide/show
                          </span>
                          <div className="search-input-wrap">
                            <Search size={14} />
                            <input
                              type="text"
                              className="custom-input search-pad"
                              placeholder="Search a chat or name..."
                              value={chatSearch}
                              onChange={(e) => setChatSearch(e.target.value)}
                            />
                            {chatSearch && (
                              <button type="button" className="search-clear-btn" onClick={() => setChatSearch('')} aria-label="Clear search">
                                <X size={13} />
                              </button>
                            )}
                          </div>

                          <div className="exclude-list">
                            {filteredChatOptions.map((chat) => {
                              const isExcluded = excludedFolders.includes(chat.folder);
                              return (
                                <label key={chat.folder} className={`exclude-item ${isExcluded ? 'is-excluded' : ''}`}>
                                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                    <input
                                      type="checkbox"
                                      checked={!isExcluded}
                                      onChange={() => toggleExclude(chat.folder)}
                                    />
                                    <span className="exclude-title">{chat.title}</span>
                                  </span>
                                  <span style={{ color: 'var(--site-muted)', fontSize: 12, flexShrink: 0 }}>
                                    {isExcluded ? 'Hidden' : chat.count.toLocaleString('en-US')}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* TEXT & EXPORT TAB */}
                {studioTab === 'text' && (
                  <div className="tab-pane">
                    <label className="text-field-row">
                      <span>Display name</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder={activeStats.activity_stats.profile.display_name}
                        value={custom.customName}
                        onChange={(e) => updateCustom({ customName: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>@Handle</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder={`@${activeStats.activity_stats.profile.handle}`}
                        value={custom.customHandle}
                        onChange={(e) => updateCustom({ customHandle: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>Top badge / timeframe</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder={activeStats.timeframe_label || 'All-Time'}
                        value={custom.customTimeframe}
                        onChange={(e) => updateCustom({ customTimeframe: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>Vibe badge</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder={activeStats.archetype.vibe_badge}
                        value={custom.customVibeBadge}
                        onChange={(e) => updateCustom({ customVibeBadge: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>Archetype title (Slide 6)</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder={activeStats.archetype.title}
                        value={custom.customArchetypeTitle}
                        onChange={(e) => updateCustom({ customArchetypeTitle: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>Roast line 1 (Slide 6)</span>
                      <textarea
                        className="studio-textarea"
                        placeholder={activeStats.archetype.summary_lines[0]}
                        value={custom.customRoast1}
                        onChange={(e) => updateCustom({ customRoast1: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>Roast line 2 (Slide 6)</span>
                      <textarea
                        className="studio-textarea"
                        placeholder={activeStats.archetype.summary_lines[1]}
                        value={custom.customRoast2}
                        onChange={(e) => updateCustom({ customRoast2: e.target.value })}
                      />
                    </label>
                    <label className="text-field-row">
                      <span>Footer text</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder="Auto (slide label)"
                        value={custom.customFooter}
                        onChange={(e) => updateCustom({ customFooter: e.target.value })}
                      />
                    </label>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showHandle} onChange={(e) => updateCustom({ showHandle: e.target.checked })} />
                        <span>Show @handle pill</span>
                      </label>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showTimeframe} onChange={(e) => updateCustom({ showTimeframe: e.target.checked })} />
                        <span>Show timeframe pill</span>
                      </label>
                      <label className="toggle-line">
                        <input type="checkbox" checked={custom.showProgressBarsInExport} onChange={(e) => updateCustom({ showProgressBarsInExport: e.target.checked })} />
                        <span>Include progress bars in export</span>
                      </label>
                    </div>

                    <div className="segmented-row">
                      <div>
                        <span className="control-group-label">Format</span>
                        <div className="segmented-row">
                          <button type="button" className={`seg-btn ${custom.exportFormat === 'png' ? 'is-active' : ''}`} onClick={() => updateCustom({ exportFormat: 'png' })}>PNG</button>
                          <button type="button" className={`seg-btn ${custom.exportFormat === 'jpeg' ? 'is-active' : ''}`} onClick={() => updateCustom({ exportFormat: 'jpeg' })}>JPG</button>
                        </div>
                      </div>
                      <div>
                        <span className="control-group-label">Quality</span>
                        <div className="segmented-row">
                          <button type="button" className={`seg-btn ${custom.exportScale === 1 ? 'is-active' : ''}`} onClick={() => updateCustom({ exportScale: 1 })}>1× HD</button>
                          <button type="button" className={`seg-btn ${custom.exportScale === 2 ? 'is-active' : ''}`} onClick={() => updateCustom({ exportScale: 2 })}>2× 4K</button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Always-visible Export Actions */}
                <div className="export-actions-divider">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleDownloadCurrent}
                    disabled={isExporting}
                  >
                    <Download size={17} />
                    <span>
                      Download Slide {activeSlide + 1} ({custom.exportFormat.toUpperCase()} {custom.exportScale === 2 ? '2×' : ''})
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleDownloadAll}
                    disabled={isExporting}
                  >
                    <Layers size={17} />
                    <span>Download All 6 Slides</span>
                  </button>
                </div>

                {exportStatus && <div className="status-note">{exportStatus}</div>}
              </div>

              <div className="studio-stage-col">
                <div className="slide-chips-row">
                  {SLIDE_META.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`seg-btn ${idx === activeSlide ? 'is-active' : ''}`}
                      onClick={() => setActiveSlide(idx)}
                    >
                      {idx + 1}. {s.title}
                    </button>
                  ))}
                </div>

                <StoryPreviewBox
                  templateId={templateId}
                  activeSlide={activeSlide}
                  setActiveSlide={setActiveSlide}
                  stats={activeStats}
                  customization={custom}
                  customBgImage={customBgImage}
                  customFontFamily={customFontFamily}
                  maxHeight={640}
                />
              </div>
            </div>
          </div>
        </section>
        {/* PRIVACY SECTION */}
        <section id="privacy" className="section-block">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Your privacy comes first</h2>
                <p>
                  No data ever leaves your computer or phone. Everything runs strictly inside your
                  own browser—zero servers, zero accounts, zero uploads.
                </p>
              </div>
            </div>

            <div className="privacy-grid">
              <div className="privacy-card">
                <ShieldCheck size={22} />
                <h3>100% on-device parsing</h3>
                <p>
                  When you drop your Meta <code>.zip</code> export, our streaming reader scans only
                  the <code>.json</code> files directly on your device. No file is ever sent to any
                  server or third party.
                </p>
              </div>
              <div className="privacy-card">
                <Lock size={22} />
                <h3>No login, no tracking</h3>
                <p>
                  We never ask for your Instagram password, email, or OAuth access. There are no
                  analytics trackers or ad scripts reading your messages or contacts.
                </p>
              </div>
              <div className="privacy-card">
                <Save size={22} />
                <h3>Stored locally only</h3>
                <p>
                  Parsed stats, custom fonts, background photos, and editor preferences are saved
                  privately inside your browser&apos;s IndexedDB &amp; localStorage so reloads keep
                  your progress. Use <strong>Clear saved</strong> in the Studio anytime to wipe it.
                </p>
              </div>
              <div className="privacy-card">
                <Sparkles size={22} />
                <h3>Works offline</h3>
                <p>
                  After your first visit, the app is cached locally as a Progressive Web App. You
                  can turn off Wi-Fi or mobile data and still parse your export and download slides.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer container">
        <span>Unwrapped · instawrap.axistiers.in — No data ever leaves your device.</span>
        <span>Built with React, Vite, zip.js &amp; PWA · Exports 1080×1920 &amp; 2160×3840 slides.</span>
      </footer>

      {/* Native 1080x1920 export mount */}
      <div className="native-export-stage" ref={exportStageRef} aria-hidden="true">
        <StorySlide
          templateId={templateId}
          slideIndex={exportSlideIndex}
          stats={activeStats}
          customization={custom}
          customBgImage={customBgImage}
          customFontFamily={customFontFamily}
          includeProgressBars={custom.showProgressBarsInExport}
        />
      </div>
    </div>
  );
}
