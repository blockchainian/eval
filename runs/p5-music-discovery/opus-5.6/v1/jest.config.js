module.exports = {
  preset: 'jest-expo',
  // Loads the JavaScript builds of Reanimated and Worklets, which need no native runtime.
  resolver: 'react-native-reanimated/jest/resolver.js',
  testEnvironment: '<rootDir>/jest.env.js',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/mock-api/'],
};
