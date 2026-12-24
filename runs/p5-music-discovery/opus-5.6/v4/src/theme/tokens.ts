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
  tabBarBackground: '#111111',
  tabBarBackgroundTransparent: 'rgba(17, 17, 17, 0)',
  searchBar: '#FFFFFF',
  searchBarText: '#141115',
  searchHeader: '#211E21',
  searchField: '#373438',
  filterPill: '#403E41',
  calendarTile: '#211E21',
  artistBackground: '#111111',
  artistBackgroundTransparent: 'rgba(17, 17, 17, 0)',
  onAccent: '#000000',
  scrimTransparent: 'rgba(0, 0, 0, 0)',
  scrimStrong: 'rgba(0, 0, 0, 0.78)',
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
