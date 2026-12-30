export const TEMPLATES = [
  {
    id: 'glass',
    name: 'Glassmorphism',
    tagline: 'Frosted aurora layers over deep obsidian',
    accent: '#5B4BFF',
    previewBg: 'linear-gradient(135deg, #0b1026 0%, #3a2b9a 48%, #0e7490 100%)',
    swatches: ['#5B4BFF', '#06B6D4', '#F43F5E'],
    isLight: false,
  },
  {
    id: 'sunset',
    name: 'Sunset Gradient',
    tagline: 'Warm coral, magenta, and golden-hour glow',
    accent: '#FF5E7E',
    previewBg: 'linear-gradient(135deg, #3b0a45 0%, #c81d77 45%, #ff7b54 100%)',
    swatches: ['#FF7B54', '#E1306C', '#833AB4'],
    isLight: false,
  },
  {
    id: 'editorial',
    name: 'Editorial Cream',
    tagline: 'Print-magazine warmth with crisp serif display',
    accent: '#C4573A',
    previewBg: 'linear-gradient(135deg, #f7f2e8 0%, #ebe1d0 100%)',
    swatches: ['#F5F0E6', '#1F1A17', '#C4573A'],
    isLight: true,
  },
  {
    id: 'neon',
    name: 'Neon Brutalist',
    tagline: 'Sharp frames, pitch black, electric acid lime',
    accent: '#C8FF2E',
    previewBg: 'linear-gradient(135deg, #070707 0%, #111811 65%, #1f2e08 100%)',
    swatches: ['#050505', '#C8FF2E', '#00E5FF'],
    isLight: false,
  },
  {
    id: 'mono',
    name: 'Minimal Mono',
    tagline: 'Swiss gallery white with vermilion accent dot',
    accent: '#E63946',
    previewBg: 'linear-gradient(135deg, #fcfcfc 0%, #ededed 100%)',
    swatches: ['#FAFAFA', '#111111', '#E63946'],
    isLight: true,
  },
];

export const SLIDE_META = [
  { id: 'cover', title: 'Overview' },
  { id: 'circle', title: 'Inner Circle' },
  { id: 'reels', title: 'Reels & Activity' },
  { id: 'topics', title: 'Topics & Creators' },
  { id: 'habits', title: 'Habits & Emojis' },
  { id: 'archetype', title: 'Archetype Card' },
];

export const FONT_OPTIONS = [
  { id: 'template', label: 'Template Default', css: '' },
  { id: 'bricolage', label: 'Bricolage Grotesque', css: "'Bricolage Grotesque', 'Noto Sans Devanagari', sans-serif" },
  { id: 'serif', label: 'Instrument Serif', css: "'Instrument Serif', 'Noto Sans Devanagari', Georgia, serif" },
  { id: 'syne', label: 'Syne Bold', css: "'Syne', 'Noto Sans Devanagari', sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta Sans', css: "'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif" },
];

export const COLOR_PRESETS = [
  { name: 'Aurora', accent: '#5B4BFF', accent2: '#06B6D4', bg: '' },
  { name: 'Sunset', accent: '#FF5E7E', accent2: '#FFB703', bg: '' },
  { name: 'Emerald', accent: '#10B981', accent2: '#38BDF8', bg: '' },
  { name: 'Rose Gold', accent: '#FB7185', accent2: '#F59E0B', bg: '' },
  { name: 'Cyber Lime', accent: '#C8FF2E', accent2: '#00E5FF', bg: '#050608' },
  { name: 'Crimson', accent: '#E63946', accent2: '#F4A261', bg: '' },
];

export const DEFAULT_CUSTOMIZATION = {
  accentColor: '',
  accent2Color: '',
  bgColor: '',
  textColor: '',
  fontId: 'template',
  radius: null,       // null = template default, otherwise px (0..52)
  blur: null,         // null = template default, otherwise px (0..48)
  orbOpacity: 0.78,   // 0..1
  showGrid: true,
  showHandle: true,
  showTimeframe: true,
  showProgressBarsInExport: false,
  customName: '',
  customHandle: '',
  customTimeframe: '',
  customArchetypeTitle: '',
  customVibeBadge: '',
  customFooter: '',
  exportFormat: 'png', // 'png' | 'jpeg'
};
