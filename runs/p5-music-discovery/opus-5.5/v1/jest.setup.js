if (globalThis.__NODE_FETCH__) {
  for (const [key, value] of Object.entries(globalThis.__NODE_FETCH__)) {
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  }
}

// Reanimated and Worklets need native runtimes, so use the JS mocks they ship.
// Reanimated's native initializer registers a CSS event handler that the JS
// fallback rejects under Jest, which also breaks its own mock; stub it out.
jest.mock('react-native-reanimated/src/initializers', () => ({
  initializeReanimatedModule: () => undefined,
}));
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
