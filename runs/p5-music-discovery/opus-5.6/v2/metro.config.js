const { getDefaultConfig } = require('expo/metro-config');

const metroConfig = getDefaultConfig(__dirname);

// Expo Router's compiled context embeds this project's route directory, so
// checkouts that share node_modules must not share transform cache entries.
metroConfig.cacheVersion = `${metroConfig.cacheVersion ?? ''}:${__dirname}`;

module.exports = metroConfig;
