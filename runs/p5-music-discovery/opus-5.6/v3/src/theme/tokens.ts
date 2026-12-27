export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  surface: '#211E21',
  searchField: '#373438',
  chip: '#403E41',
  searchBar: '#FFFFFF',
  onLight: '#111111',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  iconMuted: '#878787',
  accent: '#1ED860',
  borderStrong: '#868487',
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
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 48,
    fontWeight: '900' as const,
    letterSpacing: -2.5,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.6,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '400' as const,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 13,
    fontWeight: '400' as const,
    letterSpacing: -0.25,
  },
  bodyStrong: {
    fontSize: 13,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
} as const;
