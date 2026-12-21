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
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      Text: ReactNative.Text,
      Image: ReactNative.Image,
      ScrollView: ReactNative.ScrollView,
      FlatList: ReactNative.FlatList,
      createAnimatedComponent: (Component) => Component,
    },
    useSharedValue: (initial) => {
      const ref = { value: initial };
      ref.get = () => ref.value;
      ref.set = (next) => {
        ref.value = typeof next === 'function' ? next(ref.value) : next;
      };
      return ref;
    },
    useAnimatedStyle: (updater) => updater(),
    useReducedMotion: () => false,
    withTiming: (value) => value,
    withSpring: (value) => value,
    withDelay: (_delay, value) => value,
    withSequence: (...values) => values[values.length - 1],
    withRepeat: (value) => value,
    runOnJS: (fn) => fn,
    runOnUI: (fn) => fn,
  };
});
