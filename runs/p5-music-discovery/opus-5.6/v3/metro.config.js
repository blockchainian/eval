const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Expo Router inlines the app root into files under node_modules. Worktrees that
// share one node_modules would otherwise reuse each other's cached app root.
config.cacheVersion = __dirname;

module.exports = config;
