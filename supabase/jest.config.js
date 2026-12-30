// Database tests only (`npm run test:db`). They are named *.dbtest.ts so that
// the app's own `npm test` does not pick them up and slow down.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.dbtest.ts'],
  transform: {
    '\\.ts$': [
      'babel-jest',
      {
        babelrc: false,
        configFile: false,
        presets: ['@babel/preset-typescript'],
        plugins: ['@babel/plugin-transform-modules-commonjs'],
      },
    ],
  },
  // Each file starts its own Postgres, which takes a few hundred megabytes.
  maxWorkers: 2,
  testTimeout: 30000,
};
