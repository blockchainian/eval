export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  searchHeader: '#211E21',
  searchInput: '#373438',
  chipSurface: '#2A272B',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  calendarBadge: '#242126',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#8A868E',
  textDark: '#121212',
  accent: '#1ED860',
  accentPressed: '#17B951',
  border: '#343038',
  borderStrong: '#7A767E',
  verifiedBlue: '#1978F4',
  tabBarBackground: '#141115',
  white: '#FFFFFF',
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
  lg: 14,
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 44,
    fontWeight: '800' as const,
    letterSpacing: -1.0,
    lineHeight: 48,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 15,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
  },
} as const;
