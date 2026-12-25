export const colors = {
  background: '#141115',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#8A868E',
  accent: '#1ED860',
  accentPressed: '#17B951',
  border: '#343038',
  borderStrong: '#6A6570',
  verifiedBlue: '#1978F4',
  tabBarBackground: '#121014',
  headerSurface: '#211E21',
  searchField: '#373438',
  filterChip: '#403E41',
  artistBackground: '#111111',
  searchBarBackground: '#FFFFFF',
  onLight: '#000000',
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
    fontSize: 40,
    fontWeight: '800' as const,
    letterSpacing: -0.8,
  },
  screenTitle: {
    fontSize: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 18,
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
