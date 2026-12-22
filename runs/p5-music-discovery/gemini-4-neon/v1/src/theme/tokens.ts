export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  stickyHeader: '#211E21',
  searchField: '#373438',
  filterChip: '#403E41',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#8A868E',
  textOnLight: '#111111',
  accent: '#1ED860',
  accentPressed: '#17B951',
  border: '#343038',
  borderStrong: '#6A6570',
  clipBorder: '#7A767E',
  verifiedBlue: '#1978F4',
  tabBarBackground: '#121014',
  white: '#FFFFFF',
  black: '#000000',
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
  lg: 10,
  xl: 16,
  pill: 999,
} as const;

export const TAB_BAR_CONTENT_HEIGHT = 56;
export const TAB_BAR_GRADIENT_OVERHANG = 24;

export const typography = {
  heroTitle: {
    fontSize: 50,
    lineHeight: 56,
    fontWeight: '800' as const,
    letterSpacing: -1.2,
  },
  screenTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '600' as const,
  },
} as const;
