export const colors = {
  background: '#141115',
  backgroundTransparent: 'rgba(20, 17, 21, 0)',
  artistBackground: '#111111',
  surface: '#211E21',
  surfaceInput: '#373438',
  surfaceChip: '#423F42',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B0B3',
  accent: '#1ED860',
  borderStrong: '#7C797C',
  searchField: '#FFFFFF',
  onLight: '#000000',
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
    fontSize: 23,
    fontWeight: '700' as const,
    letterSpacing: -0.6,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700' as const,
    letterSpacing: -0.35,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    letterSpacing: -0.15,
  },
  captionStrong: {
    fontSize: 13,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
} as const;
