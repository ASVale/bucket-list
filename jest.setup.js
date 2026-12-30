/* global jest */
/**
 * Stand-ins every test gets: the two native map views, which cannot draw under
 * Jest. A test that needs to see more of one mocks it again itself.
 */

jest.mock('react-native-webview', () => {
  const { createElement, useImperativeHandle } = require('react');
  const { View } = require('react-native');
  function WebView({ ref, ...props }) {
    useImperativeHandle(ref, () => ({ injectJavaScript() {}, postMessage() {}, reload() {}, stopLoading() {}, goBack() {} }), []);
    return createElement(View, props);
  }
  return { __esModule: true, default: WebView, WebView };
});

jest.mock('react-native-maps', () => {
  const { createElement, useImperativeHandle } = require('react');
  const { View } = require('react-native');
  function MapView({ ref, ...props }) {
    useImperativeHandle(ref, () => ({ animateToRegion() {}, animateCamera() {}, setCamera() {}, fitToCoordinates() {}, getCamera: async () => ({}) }), []);
    return createElement(View, props);
  }
  const part = (props) => createElement(View, props);
  return {
    __esModule: true, default: MapView, MapView, PROVIDER_GOOGLE: 'google', PROVIDER_DEFAULT: undefined,
    Marker: part, Callout: part, Polygon: part, Polyline: part, Circle: part, Overlay: part, UrlTile: part,
  };
});
