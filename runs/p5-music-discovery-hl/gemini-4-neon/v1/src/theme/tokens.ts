export const colors = {
  background: '#141115',
  artistBackground: '#111111',
  headerElevated: '#211E21',
  searchInputBg: '#373438',
  chipBackground: '#403E41',
  eventDateBox: '#201D20',
  surface: '#1F1B22',
  surfaceElevated: '#2A252E',
  surfacePressed: '#342E39',
  textPrimary: '#FFFFFF',
  textSecondary: '#BAB7BA',
  textArtistSecondary: '#BABABA',
  textMuted: '#8A868E',
  textDark: '#121212',
  accent: '#1ED860',
  accentUnderline: '#1ED861',
  accentPressed: '#17B951',
  border: '#343038',
  borderFollow: '#7E7B7F',
  borderFollowArtist: '#7B7B7B',
  borderClipFrame: '#A8A8A8',
  borderStrong: '#6A6570',
  verifiedBlue: '#1C7BE9',
  tabBarBackground: '#141115',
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
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 48,
    fontWeight: '800' as const,
    letterSpacing: -1.2,
  },
  screenTitle: {
    fontSize: 24,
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
  rowTitle: {
    fontSize: 16,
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
