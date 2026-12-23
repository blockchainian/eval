export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  surface: '#211E21',
  field: '#373438',
  chip: '#403E41',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textOnLight: '#141115',
  accent: '#1ED760',
  activeTrack: '#1ED860',
  outline: '#7F7C80',
  clipOutline: '#A8A8A8',
  verifiedBlue: '#1978F4',
  searchBar: '#FFFFFF',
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

export const layout = {
  screenPadding: 16,
  minTouchTarget: 44,
  mediaSize: 48,
  tabBarHeight: 49,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 47,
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
    lineHeight: 23,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    letterSpacing: -0.2,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    letterSpacing: -0.2,
  },
  label: {
    fontSize: 13,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
} as const;
