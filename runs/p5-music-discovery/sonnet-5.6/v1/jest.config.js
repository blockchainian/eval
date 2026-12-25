module.exports = {
  preset: 'jest-expo',
  // Lets Reanimated and Worklets load their non-native files under Jest.
  resolver: 'react-native-reanimated/jest/resolver',
  testEnvironment: '<rootDir>/jest.env.js',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/mock-api/'],
};
