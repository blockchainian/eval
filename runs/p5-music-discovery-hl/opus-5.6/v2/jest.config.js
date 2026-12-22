module.exports = {
  preset: 'jest-expo',
  // Loads the JavaScript implementations of Reanimated and Worklets in Node.
  resolver: 'react-native-reanimated/jest/resolver.js',
  testEnvironment: '<rootDir>/jest.env.js',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/mock-api/'],
};
