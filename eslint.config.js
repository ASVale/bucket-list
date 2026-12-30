// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// A layer over the screen must let touches through on the web as well as on a
// phone. In a style, react-native-web only understands `box-none` when the style
// reaches it straight from `StyleSheet.create`; written inline, or on anything
// from Reanimated, it is dropped and the layer swallows every press beneath it.
const message = 'Put pointerEvents on the element as a prop, not in its style: see "More web gotchas" in docs/building-a-form.md.';
const pointerEventsInStyle = [
  "Property[key.name='pointerEvents'][value.value=/^box-/]",
  "ObjectExpression:has(SpreadElement > MemberExpression[property.name='absoluteFill']) > Property[key.name='pointerEvents']",
  "ArrayExpression:has(> MemberExpression[property.name='absoluteFill']) > ObjectExpression > Property[key.name='pointerEvents']",
].map((selector) => ({ selector, message }));

module.exports = defineConfig([
  expoConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...pointerEventsInStyle] },
  },
  {
    ignores: ['dist/*'],
  },
]);
