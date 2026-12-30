// `babel-preset-expo` does everything; the one thing changed is for the web.
//
// The Worklets plugin writes the source of every worklet into the bundle a
// second time, as text, for the native UI thread to read. A browser has no such
// thread and never reads it, so on web those copies are left out
// (`omitNativeOnlyData`). Native builds are exactly as the preset makes them.
module.exports = function (api) {
  const isWeb = api.caller((caller) => caller?.platform === 'web');
  // Jest cannot run `import()`, so under test it is made a `require`.
  if (process.env.NODE_ENV === 'test') return { presets: ['babel-preset-expo'], plugins: [importAsRequire] };
  return {
    presets: [['babel-preset-expo', isWeb ? { worklets: false, reanimated: false } : {}]],
    plugins: isWeb ? [['react-native-worklets/plugin', { omitNativeOnlyData: true }]] : [],
  };
};

/** `import(x)` as a promise of `require(x)`, with a `default` for what has none (JSON). */
function importAsRequire({ template }) {
  const required = template.expression(
    'Promise.resolve().then(() => { const found = require(FROM); return found.__esModule ? found : { ...found, default: found }; })',
  );
  return {
    visitor: {
      CallExpression(path) {
        if (path.node.callee.type === 'Import') path.replaceWith(required({ FROM: path.node.arguments[0] }));
      },
    },
  };
}
