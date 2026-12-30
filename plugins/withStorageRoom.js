/**
 * How much AsyncStorage may keep on Android, where the lists are. Its own limit is
 * 6 MB for the whole app (`android/config.gradle` in the package); a Gradle
 * property raises it. The same number is `ANDROID_ROOM` in `src/state/saving/port.ts`.
 * Only a new build of the app picks it up, not an update over the air.
 */
const { withGradleProperties } = require('expo/config-plugins');

const NAME = 'AsyncStorage_db_size_in_MB';

module.exports = (config, { megabytes }) =>
  withGradleProperties(config, (properties) => {
    properties.modResults = [
      ...properties.modResults.filter((one) => one.type !== 'property' || one.key !== NAME),
      { type: 'property', key: NAME, value: String(megabytes) },
    ];
    return properties;
  });
