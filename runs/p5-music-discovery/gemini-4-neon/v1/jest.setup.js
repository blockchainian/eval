if (globalThis.__NODE_FETCH__) {
  for (const [key, value] of Object.entries(globalThis.__NODE_FETCH__)) {
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  }
}

jest.mock('react-native-worklets', () =>
  require('react-native-worklets/lib/module/mock'),
);
jest.mock('react-native-reanimated', () => {
  const { View, Text, ScrollView, FlatList, Image } = require('react-native');
  return {
    __esModule: true,
    default: {
      View,
      Text,
      ScrollView,
      FlatList,
      Image,
      createAnimatedComponent: (component) => component,
    },
    useSharedValue: (initial) => ({
      value: initial,
      get: () => initial,
      set: () => {},
    }),
    useAnimatedStyle: (updater) => updater(),
    useReducedMotion: () => false,
    withTiming: (value) => value,
    withSpring: (value) => value,
  };
});
