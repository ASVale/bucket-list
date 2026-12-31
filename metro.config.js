const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * In a browser every page is a file of its own, and while one is fetched the
 * router draws nothing: it does not take a `SuspenseFallback` from a route when
 * pages are split (docs.expo.dev/router/web/async-routes). Its own empty one is
 * swapped here for the logo being written. If a new Expo moves the file, a page
 * that is slow to arrive goes back to being blank and nothing else changes.
 */
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  if (platform === 'web' && name === './views/SuspenseFallback' && /[\\/]expo-router[\\/]/.test(context.originModulePath)) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'src/ui/brand/RouteLoad.tsx') };
  }
  return (resolve ?? context.resolveRequest)(context, name, platform);
};

module.exports = config;
