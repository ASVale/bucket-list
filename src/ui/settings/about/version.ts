import Constants from 'expo-constants';

/** From app.json. Missing only if the app was built without it. */
export const appVersion: string = Constants.expoConfig?.version ?? 'unknown';
