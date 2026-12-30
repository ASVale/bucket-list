import { Platform } from 'react-native';

/**
 * `keyboardDismissMode` for a page with a field on it: dragging the page puts
 * the keyboard away. Not on the web, where React Native Web takes the focus
 * from the field at any scroll at all, the page's own included, so that nothing
 * can be typed after scrolling.
 */
export const DISMISS_ON_DRAG = Platform.OS === 'web' ? 'none' : 'on-drag';
