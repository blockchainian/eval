if (globalThis.__NODE_FETCH__) {
  for (const [key, value] of Object.entries(globalThis.__NODE_FETCH__)) {
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  }
}

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
