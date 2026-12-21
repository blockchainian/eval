export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  headerSurface: '#211E21',
  surface: '#1F1C1F',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  input: '#373438',
  searchField: '#FFFFFF',
  searchFieldText: '#121212',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#8A868E',
  textOnAccent: '#000000',
  accent: '#1ED760',
  accentPressed: '#17B951',
  nowPlaying: '#1ED860',
  border: '#343038',
  borderStrong: '#7C7C7C',
  verifiedBlue: '#1978F4',
  tabBarBackground: '#121014',
  scrim: 'rgba(0, 0, 0, 0.55)',
  transparent: 'transparent',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 14,
  pill: 999,
} as const;

export const layout = {
  screenPadding: 16,
  minTouchTarget: 44,
  tabBarHeight: 49,
  rowArtworkSize: 48,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 45,
    fontWeight: '900' as const,
    letterSpacing: -1.4,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    letterSpacing: -0.1,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
  },
  label: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
} as const;
