module.exports = {
  preset: 'jest-expo',
  testEnvironment: '<rootDir>/jest.env.js',
  resolver: 'react-native-reanimated/jest/resolver',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  // expo-router's renderRouter forces fake timers, which would stall the live
  // requests that tests make to the mock API.
  fakeTimers: {
    doNotFake: [
      'Date',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  },
  testPathIgnorePatterns: ['/node_modules/', '/mock-api/'],
};
