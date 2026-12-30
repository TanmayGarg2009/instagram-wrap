export const TEMPLATES = [
  {
    id: 'glass',
    name: 'Glassmorphism',
    tagline: 'Frosted aurora layers over deep obsidian',
    accent: '#5B4BFF',
    accent2: '#06B6D4',
    previewBg: 'linear-gradient(135deg, #0b1026 0%, #3a2b9a 48%, #0e7490 100%)',
    swatches: ['#5B4BFF', '#06B6D4', '#F43F5E'],
    isLight: false,
  },
  {
    id: 'sunset',
    name: 'Sunset Gradient',
    tagline: 'Warm coral, magenta, and golden-hour glow',
    accent: '#FF5E7E',
    accent2: '#FF9A5A',
    previewBg: 'linear-gradient(135deg, #3b0a45 0%, #c81d77 45%, #ff7b54 100%)',
    swatches: ['#FF7B54', '#E1306C', '#833AB4'],
    isLight: false,
  },
  {
    id: 'editorial',
    name: 'Editorial Cream',
    tagline: 'Print-magazine warmth with crisp serif display',
    accent: '#C4573A',
    accent2: '#1C1714',
    previewBg: 'linear-gradient(135deg, #f7f2e8 0%, #ebe1d0 100%)',
    swatches: ['#F5F0E6', '#1F1A17', '#C4573A'],
    isLight: true,
  },
  {
    id: 'neon',
    name: 'Neon Brutalist',
    tagline: 'Sharp frames, pitch black, electric acid lime',
    accent: '#C8FF2E',
    accent2: '#00E5FF',
    previewBg: 'linear-gradient(135deg, #070707 0%, #111811 65%, #1f2e08 100%)',
    swatches: ['#050505', '#C8FF2E', '#00E5FF'],
    isLight: false,
  },
  {
    id: 'mono',
    name: 'Minimal Mono',
    tagline: 'Swiss gallery white with vermilion accent dot',
    accent: '#E63946',
    accent2: '#111317',
    previewBg: 'linear-gradient(135deg, #fcfcfc 0%, #ededed 100%)',
    swatches: ['#FAFAFA', '#111111', '#E63946'],
    isLight: true,
  },
  {
    id: 'emerald',
    name: 'Midnight Emerald',
    tagline: 'Bioluminescent jade and mint over deep forest',
    accent: '#10B981',
    accent2: '#34D399',
    previewBg: 'linear-gradient(135deg, #031510 0%, #064e3b 52%, #0f766e 100%)',
    swatches: ['#10B981', '#2DD4BF', '#042F2E'],
    isLight: false,
  },
  {
    id: 'sakura',
    name: 'Sakura Dream',
    tagline: 'Cherry-blossom rose, soft lilac, twilight mist',
    accent: '#F472B6',
    accent2: '#C084FC',
    previewBg: 'linear-gradient(135deg, #2b132e 0%, #831843 45%, #f472b6 100%)',
    swatches: ['#F472B6', '#C084FC', '#FCE7F3'],
    isLight: false,
  },
  {
    id: 'vaporwave',
    name: 'Retro Vaporwave',
    tagline: 'Synthwave horizon with hot pink and laser cyan',
    accent: '#FF2E97',
    accent2: '#00F5FF',
    previewBg: 'linear-gradient(135deg, #120458 0%, #7a04eb 48%, #ff2e97 100%)',
    swatches: ['#FF2E97', '#00F5FF', '#7A04EB'],
    isLight: false,
  },
  {
    id: 'amber',
    name: 'Solar Amber',
    tagline: 'Molten gold and honey glass on warm espresso',
    accent: '#F59E0B',
    accent2: '#F97316',
    previewBg: 'linear-gradient(135deg, #140c04 0%, #451a03 52%, #b45309 100%)',
    swatches: ['#F59E0B', '#FBBF24', '#451A03'],
    isLight: false,
  },
  {
    id: 'oceanic',
    name: 'Oceanic Frost',
    tagline: 'Glacial ice-blue frosted panes over Arctic navy',
    accent: '#38BDF8',
    accent2: '#818CF8',
    previewBg: 'linear-gradient(135deg, #020c1b 0%, #0c4a6e 50%, #38bdf8 100%)',
    swatches: ['#38BDF8', '#7DD3FC', '#0C4A6E'],
    isLight: false,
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
  { id: 'poppins', label: 'Poppins', css: "'Poppins', 'Noto Sans Devanagari', sans-serif" },
  { id: 'space', label: 'Space Grotesk', css: "'Space Grotesk', 'Noto Sans Devanagari', sans-serif" },
  { id: 'outfit', label: 'Outfit', css: "'Outfit', 'Noto Sans Devanagari', sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta Sans', css: "'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif" },
  { id: 'syne', label: 'Syne Bold', css: "'Syne', 'Noto Sans Devanagari', sans-serif" },
  { id: 'serif', label: 'Instrument Serif', css: "'Instrument Serif', 'Noto Sans Devanagari', Georgia, serif" },
  { id: 'playfair', label: 'Playfair Display', css: "'Playfair Display', 'Noto Sans Devanagari', Georgia, serif" },
  { id: 'dmserif', label: 'DM Serif Display', css: "'DM Serif Display', 'Noto Sans Devanagari', Georgia, serif" },
  { id: 'bebas', label: 'Bebas Neue (Tall)', css: "'Bebas Neue', 'Noto Sans Devanagari', sans-serif" },
  { id: 'caveat', label: 'Caveat (Handwritten)', css: "'Caveat', 'Noto Sans Devanagari', cursive" },
  { id: 'mono', label: 'JetBrains Mono', css: "'JetBrains Mono', 'Noto Sans Devanagari', monospace" },
];

export const COLOR_PRESETS = [
  { name: 'Aurora', accent: '#5B4BFF', accent2: '#06B6D4', bg: '' },
  { name: 'Sunset', accent: '#FF5E7E', accent2: '#FFB703', bg: '' },
  { name: 'Emerald', accent: '#10B981', accent2: '#2DD4BF', bg: '#041410' },
  { name: 'Rose Gold', accent: '#FB7185', accent2: '#F59E0B', bg: '' },
  { name: 'Cyber Lime', accent: '#C8FF2E', accent2: '#00E5FF', bg: '#050608' },
  { name: 'Crimson', accent: '#E63946', accent2: '#F4A261', bg: '' },
  { name: 'Lavender', accent: '#A78BFA', accent2: '#F472B6', bg: '#110b22' },
  { name: 'Arctic Ice', accent: '#38BDF8', accent2: '#818CF8', bg: '#031020' },
  { name: '24K Gold', accent: '#FBBF24', accent2: '#F97316', bg: '#120b05' },
  { name: 'Hot Berry', accent: '#FF2E97', accent2: '#00F5FF', bg: '#0e0428' },
  { name: 'Matcha', accent: '#84CC16', accent2: '#22C55E', bg: '#0b1409' },
  { name: 'Peach Soda', accent: '#FB923C', accent2: '#F43F5E', bg: '#1f0e14' },
];

export const DEFAULT_CUSTOMIZATION = {
  // Colors & Background
  accentColor: '',
  accent2Color: '',
  bgColor: '',
  bgMode: 'template', // 'template' | 'gradient' | 'solid'
  gradStart: '#141b41',
  gradEnd: '#46123a',
  gradAngle: 145,
  textColor: '',
  bgImageDim: 0.45, // 0..0.9
  // Typography
  fontId: 'template',
  bodyFontId: 'template',
  headingScale: 1, // 0.8..1.25
  letterSpacing: 0, // -0.06..0.06 em
  textTransform: 'none', // 'none' | 'uppercase' | 'lowercase'
  // Surfaces & Effects
  radius: null, // null = template default
  blur: null,   // null = template default
  cardOpacity: null, // null = template default, 0..100
  borderWidth: null, // null = template default, 0..4
  orbOpacity: 0.78,
  showGrid: true,
  showGrain: false,
  showVignette: false,
  showRings: true,
  // Visibility toggles
  showHandle: true,
  showTimeframe: true,
  showProgressBarsInExport: false,
  // Custom Copy
  customName: '',
  customHandle: '',
  customTimeframe: '',
  customVibeBadge: '',
  customArchetypeTitle: '',
  customRoast1: '',
  customRoast2: '',
  customFooter: '',
  // Export settings
  exportFormat: 'png', // 'png' | 'jpeg'
  exportScale: 1, // 1 (1080x1920) | 2 (2160x3840)
};
