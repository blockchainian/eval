export const colors = {
  background: '#141115',
  artistCanvas: '#111111',
  stickyHeader: '#211E21',
  searchInput: '#373438',
  filterPill: '#403E41',
  calendarTile: '#211E21',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#A7A7A7',
  textOnLight: '#141115',
  accent: '#1ED860',
  accentPressed: '#17B951',
  border: '#343038',
  borderStrong: '#727272',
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
  input: 8,
  md: 10,
  lg: 14,
  chip: 16,
  followPill: 18,
  pill: 999,
} as const;

export const layout = {
  tabBarContentHeight: 56,
  minTouchTarget: 44,
} as const;

export const typography = {
  artistHeroTitle: {
    fontSize: 50,
    lineHeight: 54,
    fontWeight: '800' as const,
    letterSpacing: -1.2,
  },
  heroTitle: {
    fontSize: 40,
    fontWeight: '800' as const,
    letterSpacing: -0.8,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
  },
  trackTitle: {
    fontSize: 15.5,
    fontWeight: '500' as const,
  },
  body: {
    fontSize: 15,
    fontWeight: '500' as const,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '500' as const,
  },
} as const;
