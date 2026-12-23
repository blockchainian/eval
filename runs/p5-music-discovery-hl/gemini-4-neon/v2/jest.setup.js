if (globalThis.__NODE_FETCH__) {
  for (const [key, value] of Object.entries(globalThis.__NODE_FETCH__)) {
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  }
}

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: {
      createAnimatedComponent: (Component) =>
        React.forwardRef((props, ref) =>
          React.createElement(Component, { ...props, ref }),
        ),
    },
    useReducedMotion: () => false,
    useSharedValue: (initial) => ({
      value: initial,
      get() {
        return this.value;
      },
      set(next) {
        this.value = next;
      },
    }),
    useAnimatedStyle: (updater) => updater(),
    withTiming: (target) => target,
  };
});
