export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  surface: '#1F1B22',
  surfaceElevated: '#211E21',
  searchField: '#373438',
  filterChip: '#403E41',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textOnLight: '#000000',
  accent: '#1ED860',
  borderStrong: '#8A868E',
  verifiedBlue: '#1978F4',
} as const;

export const layout = {
  minimumTouchTarget: 44,
  screenGutter: 16,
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
    fontSize: 50,
    fontWeight: '900' as const,
    letterSpacing: -1.5,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 15,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
  },
} as const;
