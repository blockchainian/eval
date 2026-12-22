export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  headerElevated: '#211E21',
  searchField: '#373438',
  chip: '#403E41',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#A7A5A8',
  textInverse: '#000000',
  accent: '#1ED860',
  accentPressed: '#17B951',
  border: '#343038',
  borderStrong: '#7C7880',
  verifiedBlue: '#1978F4',
  searchBar: '#FFFFFF',
  tabBarBackground: '#000000',
  scrim: 'rgba(0,0,0,0.55)',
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
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 52,
    fontWeight: '800' as const,
    letterSpacing: -1.2,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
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
    fontSize: 14,
    fontWeight: '700' as const,
  },
} as const;

/** Minimum interactive size in points (Apple HIG). */
export const MIN_TOUCH_TARGET = 44;
