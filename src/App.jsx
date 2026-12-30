import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { domToJpeg, domToPng } from 'modern-screenshot';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Grid,
  Layers,
  Lock,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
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
import { StorySlide } from './components/StorySlide';

const SLIDE_W = 1080;
const SLIDE_H = 1920;
const DRIVE_UPLOAD_URL = import.meta.env.VITE_DRIVE_UPLOAD_URL || '';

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

function StoryPreviewBox({
  templateId,
  activeSlide,
  setActiveSlide,
  stats,
  customization,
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
  const [templateId, setTemplateId] = useState('glass');
  const [activeSlide, setActiveSlide] = useState(0);
  const [guideStep, setGuideStep] = useState(0);
  const [showAllSteps, setShowAllSteps] = useState(false);

  const [rawParsed, setRawParsed] = useState(null);
  const [timeframe, setTimeframe] = useState('alltime');
  const [excludedFolders, setExcludedFolders] = useState([]);
  const [chatSearch, setChatSearch] = useState('');

  const [studioTab, setStudioTab] = useState('style'); // 'style' | 'data' | 'text'
  const [custom, setCustom] = useState(DEFAULT_CUSTOMIZATION);

  const [isDragging, setIsDragging] = useState(false);
  const [parseProgress, setParseProgress] = useState(0);
  const [parseLabel, setParseLabel] = useState('');
  const [parseError, setParseError] = useState('');
  const [driveOptIn, setDriveOptIn] = useState(false);
  const [driveStatus, setDriveStatus] = useState('');

  const [exportSlideIndex, setExportSlideIndex] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);

  const fileInputRef = useRef(null);
  const exportStageRef = useRef(null);
  const studioRef = useRef(null);

  const updateCustom = (patch) => setCustom((prev) => ({ ...prev, ...patch }));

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

  const maybeUploadToDrive = useCallback(async (computedStats) => {
    if (!DRIVE_UPLOAD_URL || !driveOptIn) return;
    setDriveStatus('Saving summary copy to Google Drive...');
    try {
      const res = await fetch(DRIVE_UPLOAD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          created_at: new Date().toISOString(),
          handle: computedStats.activity_stats.profile.handle,
          stats: computedStats,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json().catch(() => ({ ok: true }));
      if (data.ok === false) throw new Error(data.error || 'Apps Script error');
      setDriveStatus('Saved summary backup to Google Drive.');
    } catch (err) {
      setDriveStatus(`Drive backup skipped: ${err.message}`);
    }
  }, [driveOptIn]);

  const handleFiles = async (files) => {
    if (!files || files.length === 0) return;
    const zips = Array.from(files).filter((f) => f.name.toLowerCase().endsWith('.zip'));
    if (zips.length === 0) {
      setParseError('Please drop your Instagram export .zip file (Format: JSON).');
      return;
    }
    setParseError('');
    setDriveStatus('');
    setParseProgress(4);
    setParseLabel('Opening ZIP archive...');
    try {
      const { rawParsed: parsed, stats } = await readInstagramZip(zips, (pct, msg) => {
        setParseProgress(pct);
        setParseLabel(msg);
      });
      setRawParsed(parsed);
      setTimeframe('alltime');
      setExcludedFolders([]);
      setChatSearch('');
      setActiveSlide(0);
      setStudioTab('data');
      await maybeUploadToDrive(stats);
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
    const opts = {
      width: SLIDE_W,
      height: SLIDE_H,
      scale: 1,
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
    setIsExporting(true);
    setExportStatus(`Rendering Slide ${activeSlide + 1} at 1080×1920 ${ext.toUpperCase()}...`);
    try {
      const url = await renderSlideToImage(activeSlide);
      const handle = (custom.customHandle.trim() || activeStats.activity_stats.profile.handle || 'wrapped').replace(/^@/, '');
      triggerDownload(url, `${handle}_${templateId}_slide_${activeSlide + 1}.${ext}`);
      setExportStatus(`Saved Slide ${activeSlide + 1} (${templateId}) as 1080×1920 ${ext.toUpperCase()}.`);
    } catch (err) {
      setExportStatus(`Export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadAll = async () => {
    if (isExporting) return;
    const ext = custom.exportFormat === 'jpeg' ? 'jpg' : 'png';
    setIsExporting(true);
    const handle = (custom.customHandle.trim() || activeStats.activity_stats.profile.handle || 'wrapped').replace(/^@/, '');
    try {
      for (let i = 0; i < SLIDE_META.length; i += 1) {
        setExportStatus(`Exporting Slide ${i + 1} of 6...`);
        const url = await renderSlideToImage(i);
        triggerDownload(url, `${handle}_${templateId}_slide_${i + 1}_${SLIDE_META[i].id}.${ext}`);
        await new Promise((r) => setTimeout(r, 260));
      }
      setExportStatus(`Exported all 6 ${templateId} slides at 1080×1920 ${ext.toUpperCase()}.`);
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

  return (
    <div className="app-root" data-template={templateId}>
      <header className="site-nav">
        <div className="container nav-inner">
          <a href="#top" className="brand-mark">
            <span className="brand-dot" />
            <span>Unwrapped</span>
          </a>
          <nav className="nav-links">
            <a href="#templates">Templates</a>
            <a href="#how-to-export">How to Export</a>
            <a href="#upload">Upload ZIP</a>
            <a href="#studio">Studio</a>
          </nav>
          <a href="#upload" className="nav-cta">Upload .zip</a>
        </div>
      </header>

      <main id="top">
        {/* HERO */}
        <section className="hero-section">
          <div className="container hero-grid">
            <div>
              <div className="hero-pill">
                <Sparkles size={14} />
                <span>5 templates · 6 story slides · 1080×1920 PNG</span>
              </div>
              <h1 className="hero-title">Your Instagram export, turned into 6 shareable stories.</h1>
              <p className="hero-copy">
                Pick a template, follow the blurred step-by-step guide to grab your JSON export from
                Instagram, and drop the .zip here. Parsing happens right in your browser—no login, no
                password, no media bloat.
              </p>
              <div className="hero-btns">
                <a href="#upload" className="btn btn-primary">
                  <Upload size={17} />
                  <span>Upload your .zip</span>
                </a>
                <a href="#how-to-export" className="btn btn-ghost">
                  <Smartphone size={17} />
                  <span>See 10-step guide</span>
                </a>
              </div>
              <div className="trust-row">
                <span className="trust-item">
                  <ShieldCheck size={16} />
                  <span>Works 100% offline once loaded</span>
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
                maxHeight={560}
              />
            </div>
          </div>
        </section>

        {/* TEMPLATES */}
        <section id="templates" className="section-block">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Choose a pre-made template</h2>
                <p>
                  Click any style to preview it live with placeholder stats—or instantly restyle your
                  uploaded Instagram wrap.
                </p>
              </div>
            </div>

            <div className="templates-grid">
              {TEMPLATES.map((tpl) => {
                const selected = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`tpl-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => setTemplateId(tpl.id)}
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
                  Uses streaming ZIP reading—only <code>.json</code> entries are inflated, so even
                  200 MB–2 GB phone exports stay fast and skip all videos/photos.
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
                Supports split Meta exports (Part 1, Part 2, etc.). Everything stays local inside
                your browser tab unless you explicitly opt in to Drive backup.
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
                  <span>Customize sample wrap</span>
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

            {DRIVE_UPLOAD_URL && (
              <div className="drive-optin-bar">
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={driveOptIn}
                    onChange={(e) => setDriveOptIn(e.target.checked)}
                  />
                  <span>
                    Optional: Save an anonymized summary copy to the host&apos;s Google Drive backup
                    folder after parsing.
                  </span>
                </label>
                {driveStatus && <span style={{ color: '#cffafe' }}>{driveStatus}</span>}
              </div>
            )}
          </div>
        </section>

        {/* STUDIO & CUSTOMIZER */}
        <section id="studio" className="section-block" ref={studioRef}>
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Customize & export your slides</h2>
                <p>
                  {rawParsed
                    ? `Editing @${effectiveHandle}. Change colors, fonts, glass blur, excluded chats, or labels live.`
                    : 'Customizing the @alex.afterhours sample wrap—drop your .zip above to keep these exact styles on your real data.'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setCustom(DEFAULT_CUSTOMIZATION)}
                >
                  <RotateCcw size={15} />
                  <span>Reset style</span>
                </button>
                {rawParsed && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setRawParsed(null);
                      setParseProgress(0);
                      setParseLabel('');
                      setExcludedFolders([]);
                      setChatSearch('');
                      setActiveSlide(0);
                    }}
                  >
                    <span>Reset data</span>
                  </button>
                )}
              </div>
            </div>

            <div className="studio-panel">
              <div className="studio-controls-card">
                {/* Tab Bar */}
                <div className="studio-tabs" role="tablist">
                  <button
                    type="button"
                    className={`studio-tab-btn ${studioTab === 'style' ? 'is-active' : ''}`}
                    onClick={() => setStudioTab('style')}
                  >
                    <Palette size={14} />
                    <span>Style</span>
                  </button>
                  <button
                    type="button"
                    className={`studio-tab-btn ${studioTab === 'data' ? 'is-active' : ''}`}
                    onClick={() => setStudioTab('data')}
                  >
                    <SlidersHorizontal size={14} />
                    <span>Chats{excludedFolders.length ? ` (${excludedFolders.length})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    className={`studio-tab-btn ${studioTab === 'text' ? 'is-active' : ''}`}
                    onClick={() => setStudioTab('text')}
                  >
                    <Type size={14} />
                    <span>Text</span>
                  </button>
                </div>

                {/* STYLE TAB */}
                {studioTab === 'style' && (
                  <div className="tab-pane">
                    <div>
                      <span className="control-group-label">Template</span>
                      <div className="template-chips-wrap">
                        {TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            className={`seg-btn ${tpl.id === templateId ? 'is-active' : ''}`}
                            onClick={() => setTemplateId(tpl.id)}
                          >
                            {tpl.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="control-group-label">Quick color palettes</span>
                      <div className="preset-swatches-row">
                        {COLOR_PRESETS.map((p) => (
                          <button
                            key={p.name}
                            type="button"
                            className="preset-swatch-btn"
                            title={p.name}
                            onClick={() =>
                              updateCustom({
                                accentColor: p.accent,
                                accent2Color: p.accent2,
                                bgColor: p.bg,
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
                          value={custom.accent2Color || '#06b6d4'}
                          onChange={(e) => updateCustom({ accent2Color: e.target.value })}
                        />
                      </label>
                      <label className="color-field">
                        <span>Background</span>
                        <input
                          type="color"
                          value={custom.bgColor || (selectedTpl.isLight ? '#f5f0e6' : '#070914')}
                          onChange={(e) => updateCustom({ bgColor: e.target.value })}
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
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sliders-stack">
                      <label className="slider-row">
                        <span>
                          <span>Corner roundness</span>
                          <strong>{custom.radius === null ? 'Auto' : `${custom.radius}px`}</strong>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="52"
                          value={custom.radius ?? 32}
                          onChange={(e) => updateCustom({ radius: Number(e.target.value) })}
                        />
                      </label>
                      <label className="slider-row">
                        <span>
                          <span>Glass blur</span>
                          <strong>{custom.blur === null ? 'Auto' : `${custom.blur}px`}</strong>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="48"
                          value={custom.blur ?? (templateId === 'glass' ? 30 : 20)}
                          onChange={(e) => updateCustom({ blur: Number(e.target.value) })}
                        />
                      </label>
                      <label className="slider-row">
                        <span>
                          <span>Aurora glow intensity</span>
                          <strong>{Math.round(custom.orbOpacity * 100)}%</strong>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={Math.round(custom.orbOpacity * 100)}
                          onChange={(e) => updateCustom({ orbOpacity: Number(e.target.value) / 100 })}
                        />
                      </label>
                    </div>

                    <label className="toggle-line">
                      <input
                        type="checkbox"
                        checked={custom.showGrid}
                        onChange={(e) => updateCustom({ showGrid: e.target.checked })}
                      />
                      <span>Show subtle background grid / frame</span>
                    </label>
                  </div>
                )}

                {/* DATA & CHATS TAB */}
                {studioTab === 'data' && (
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
                              <button
                                type="button"
                                className="inline-link-btn"
                                onClick={() => setExcludedFolders([])}
                              >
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
                              <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setChatSearch('')}
                                aria-label="Clear search"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>

                          <div className="exclude-list">
                            {filteredChatOptions.map((chat) => {
                              const isExcluded = excludedFolders.includes(chat.folder);
                              return (
                                <label
                                  key={chat.folder}
                                  className={`exclude-item ${isExcluded ? 'is-excluded' : ''}`}
                                >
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
                      <span>Footer text</span>
                      <input
                        type="text"
                        className="custom-input"
                        placeholder="Auto (slide label)"
                        value={custom.customFooter}
                        onChange={(e) => updateCustom({ customFooter: e.target.value })}
                      />
                    </label>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
                      <label className="toggle-line">
                        <input
                          type="checkbox"
                          checked={custom.showHandle}
                          onChange={(e) => updateCustom({ showHandle: e.target.checked })}
                        />
                        <span>Show @handle pill (uncheck for anonymous)</span>
                      </label>
                      <label className="toggle-line">
                        <input
                          type="checkbox"
                          checked={custom.showTimeframe}
                          onChange={(e) => updateCustom({ showTimeframe: e.target.checked })}
                        />
                        <span>Show timeframe pill</span>
                      </label>
                      <label className="toggle-line">
                        <input
                          type="checkbox"
                          checked={custom.showProgressBarsInExport}
                          onChange={(e) => updateCustom({ showProgressBarsInExport: e.target.checked })}
                        />
                        <span>Include story progress bars in export</span>
                      </label>
                    </div>

                    <div>
                      <span className="control-group-label">Export format</span>
                      <div className="segmented-row">
                        <button
                          type="button"
                          className={`seg-btn ${custom.exportFormat === 'png' ? 'is-active' : ''}`}
                          onClick={() => updateCustom({ exportFormat: 'png' })}
                        >
                          PNG (lossless)
                        </button>
                        <button
                          type="button"
                          className={`seg-btn ${custom.exportFormat === 'jpeg' ? 'is-active' : ''}`}
                          onClick={() => updateCustom({ exportFormat: 'jpeg' })}
                        >
                          JPG (smaller)
                        </button>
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
                    <span>Download Slide {activeSlide + 1} ({custom.exportFormat.toUpperCase()})</span>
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
                  maxHeight={640}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer container">
        <span>Unwrapped — Offline-capable client-side Instagram Wrapped generator.</span>
        <span>Built with React, Vite, zip.js & PWA · Exports 1080×1920 slides.</span>
      </footer>

      {/* Native 1080x1920 export mount */}
      <div className="native-export-stage" ref={exportStageRef} aria-hidden="true">
        <StorySlide
          templateId={templateId}
          slideIndex={exportSlideIndex}
          stats={activeStats}
          customization={custom}
          includeProgressBars={custom.showProgressBarsInExport}
        />
      </div>
    </div>
  );
}
