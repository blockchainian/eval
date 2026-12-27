export const colors = {
  background: '#141115',
  backgroundNeutral: '#111111',
  surface: '#211E21',
  field: '#373438',
  chip: '#403E41',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textOnLight: '#141115',
  accent: '#1ED860',
  borderStrong: '#7F7C80',
  thumbnailBorder: '#A7A7A7',
  overflowMuted: '#878787',
  verifiedBlue: '#1978F4',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  xs: 4,
  sm: 6,
  md: 8,
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 48,
    fontWeight: '900' as const,
    letterSpacing: -2,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  tileTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.1,
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  captionStrong: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700' as const,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '400' as const,
  },
} as const;
