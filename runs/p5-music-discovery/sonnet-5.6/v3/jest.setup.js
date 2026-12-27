if (globalThis.__NODE_FETCH__) {
  for (const [key, value] of Object.entries(globalThis.__NODE_FETCH__)) {
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  }
}

// Reanimated needs its native runtime, so Jest gets plain React Native views.
function mockReanimatedModule() {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component) => component },
    useReducedMotion: () => false,
  };
}

jest.mock('react-native-reanimated', () => mockReanimatedModule());
jest.mock('react-native-reanimated/mock', () => mockReanimatedModule());
