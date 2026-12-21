export const colors = {
  background: '#141115',
  profileBackground: '#111111',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  headerSurface: '#211E21',
  inputSurface: '#373438',
  chipSurface: '#403D40',
  dateSurface: '#1F1C1F',
  searchBar: '#FFFFFF',
  searchBarText: '#000000',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#8A868E',
  textOnAccent: '#000000',
  accent: '#1ED760',
  accentActive: '#1ED860',
  accentPressed: '#17B951',
  border: '#343038',
  borderStrong: '#6A6570',
  outline: '#8A8A8A',
  verifiedBlue: '#1978F4',
  tabBarBackground: '#121014',
  scrim: 'rgba(0, 0, 0, 0.55)',
  transparent: 'rgba(0, 0, 0, 0)',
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
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const sizes = {
  touchTarget: 44,
  artwork: 48,
  avatarSmall: 32,
  chipHeight: 32,
  pillHeight: 32,
  searchInputHeight: 36,
  searchBarHeight: 48,
  playButton: 48,
  icon: 24,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 40,
    fontWeight: '800' as const,
    letterSpacing: -0.8,
  },
  artistHero: {
    fontSize: 54,
    fontWeight: '800' as const,
    letterSpacing: -3,
  },
  screenTitle: {
    fontSize: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 21,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  browseTitle: {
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
    fontSize: 15,
    fontWeight: '500' as const,
  },
  bodyRegular: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  button: {
    fontSize: 14,
    fontWeight: '700' as const,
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
