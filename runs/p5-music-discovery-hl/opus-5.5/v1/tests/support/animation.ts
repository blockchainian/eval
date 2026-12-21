// Expo Router falls back to an empty Reanimated module in Jest.
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: jest.requireActual('react-native').Animated,
  useReducedMotion: () => true,
  useAnimatedStyle: (create: () => object) => create(),
  withTiming: (value: number) => value,
}));
