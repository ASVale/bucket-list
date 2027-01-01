// Database tests only (`npm run test:db`). They are named *.dbtest.ts so that
// the app's own `npm test` does not pick them up and slow down.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.dbtest.ts'],
  // The app's own code, where it is tested against the database. None of it may need React Native.
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/../src/$1' },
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
