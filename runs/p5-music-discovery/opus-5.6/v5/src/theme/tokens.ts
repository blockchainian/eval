export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  surface: '#1F1B22',
  headerSurface: '#211E21',
  inputSurface: '#373438',
  chipSurface: '#403E41',
  searchBarSurface: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textOnLight: '#000000',
  accent: '#1ED760',
  activeTrack: '#1ED860',
  borderStrong: '#7E7B7F',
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
  md: 10,
  pill: 999,
} as const;

export const layout = {
  minTouchTarget: 44,
  rowArtworkSize: 48,
  tabBarHeight: 49,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 48,
    fontWeight: '800' as const,
    letterSpacing: -2,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    letterSpacing: -0.25,
  },
  captionStrong: {
    fontSize: 13,
    fontWeight: '700' as const,
    letterSpacing: -0.25,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '400' as const,
  },
} as const;
