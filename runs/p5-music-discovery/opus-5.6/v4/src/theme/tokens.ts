export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  headerBackground: '#211E21',
  surface: '#211E21',
  inputBackground: '#373438',
  chipBackground: '#423F42',
  searchBarBackground: '#FEFEFE',
  searchBarText: '#141115',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  iconMuted: '#7A7A7A',
  accent: '#1ED860',
  onAccent: '#000000',
  outline: '#7E7B7F',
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
  sm: 4,
  md: 8,
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 49,
    fontWeight: '900' as const,
    letterSpacing: -2,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.6,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.6,
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    letterSpacing: -0.1,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    letterSpacing: -0.2,
  },
  captionStrong: {
    fontSize: 13,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
} as const;
