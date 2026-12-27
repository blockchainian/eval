const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Expo Router embeds the app root in transforms shared across linked workspaces.
config.cacheVersion = __dirname;

module.exports = config;
