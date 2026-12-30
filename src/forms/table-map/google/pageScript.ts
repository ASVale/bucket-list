/**
 * The one script that drives Google's map, as text. On the web it is put into
 * the app's own page; on a phone it is the script of the page a web view
 * shows (`pageHtml`). Either way it speaks `protocol.ts` and nothing else:
 *
 *   window.__tableMap.start(config)        build the map (Google's loader must have run)
 *   window.__tableMap.handle(messageText)  one message from the app
 *   window.__tableMap.stop()               take the map down
 *
 * and answers through `window.ReactNativeWebView.postMessage` where there is
 * one, otherwise `window.__tableMapPost`.
 *
 * It is plain ES2017 with no build step, refers to `window` and `document` by
 * name only (so a test can hand it fakes), and never sees the key: that is in
 * the address of Google's loader and nowhere else.
 *
 * What it asks Google for, and why, is in `README.md` beside this file.
 */

/** What `start` is given. The key is deliberately not part of it. */
export interface PageConfig {
  /** `DEMO_MAP_ID` while trying things out; a map id of the owner's own later. */
  mapId: string;
  lat: number;
  lng: number;
  zoom: number;
  /** The id of the element to draw in. On the web the element itself is given as `element` instead. */
  containerId?: string;
  /** Points across of one marker. */
  pinSize?: number;
}

export const DEFAULT_MAP_ID = 'DEMO_MAP_ID';
export const CONTAINER_ID = 'table-map';

export const PAGE_SCRIPT = String.raw`
(function () {
  'use strict';
  if (window.__tableMap) return;

  var map = null;
  var Marker = null;
  var places = null;
  var events = null;
  var markers = {};
  var ready = false;
  var waiting = [];
  var generation = 0;
  var session = null;
  var predictions = {};
  var pad = { top: 0, bottom: 0, left: 0, right: 0 };
  var selected = null;
  var pinSize = 52;
  var MARGIN = 48;

  function post(message) {
    var text = JSON.stringify(message);
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(text);
      } else if (typeof window.__tableMapPost === 'function') {
        window.__tableMapPost(text);
      }
    } catch (error) {}
  }

  /* A short reason a person can read. Whatever Google says is cut down, and a key is never passed on. */
  function why(error, otherwise) {
    var text = '';
    try {
      text = error && (error.message || error.name) ? String(error.message || error.name) : '';
    } catch (unreadable) {}
    text = text
      .replace(/AIza[0-9A-Za-z_\-]{6,}/g, '[key]')
      .replace(/key=[^&\s"']+/gi, 'key=[key]')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) text = otherwise;
    return text.length > 200 ? text.slice(0, 199) + '…' : text;
  }

  var num = function (value, low, high) {
    return typeof value === 'number' && isFinite(value) && value >= low && value <= high;
  };
  var str = function (value, most) {
    return typeof value === 'string' && value.length > 0 && value.length <= most;
  };

  /* Our own drawing and nothing else: the few shapes pinArt uses, no scripts, links, styles or handlers. */
  var SHAPES = { svg: 1, g: 1, circle: 1, ellipse: 1, path: 1, text: 1, rect: 1, line: 1 };
  function isOurDrawing(html) {
    if (!str(html, 20000) || html.indexOf('<svg ') !== 0) return false;
    if (/<!|<\?/.test(html)) return false;
    if (/\son[a-z]+\s*=|href|style\s*=|url\s*\(|javascript:|&#/i.test(html)) return false;
    var tag = /<\/?\s*([A-Za-z][A-Za-z0-9:_-]*)/g;
    var found;
    while ((found = tag.exec(html))) {
      if (!Object.prototype.hasOwnProperty.call(SHAPES, found[1])) return false;
    }
    return true;
  }

  function draw(holder, html) {
    while (holder.firstChild) holder.removeChild(holder.firstChild);
    if (isOurDrawing(html)) {
      holder.innerHTML = html;
      return;
    }
    /* Anything else is shown as a picture, which cannot run or fetch anything. */
    var picture = document.createElement('img');
    picture.alt = '';
    picture.style.width = '100%';
    picture.style.height = '100%';
    picture.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(String(html).slice(0, 20000));
    holder.appendChild(picture);
  }

  function setPins(pins) {
    if (!map || !Marker || !Array.isArray(pins)) return;
    var keep = {};
    pins.forEach(function (pin) {
      if (!pin || !str(pin.id, 200) || !num(pin.lat, -90, 90) || !num(pin.lng, -180, 180)) return;
      keep[pin.id] = true;
      var z = (num(pin.z, -1000000, 1000000) ? pin.z : 0) + (pin.id === selected ? 1000000 : 0);
      var label = typeof pin.label === 'string' ? pin.label.slice(0, 300) : '';
      var have = markers[pin.id];
      if (!have) {
        var holder = document.createElement('div');
        holder.style.width = pinSize + 'px';
        holder.style.height = pinSize + 'px';
        /* A marker stands on its bottom edge; a plate's place is its middle. */
        holder.style.transform = 'translateY(50%)';
        holder.style.cursor = 'pointer';
        holder.setAttribute('role', 'button');
        holder.setAttribute('aria-label', label);
        draw(holder, pin.html);
        var marker = new Marker({
          map: map,
          position: { lat: pin.lat, lng: pin.lng },
          content: holder,
          title: label,
          zIndex: z,
          gmpClickable: true
        });
        var id = pin.id;
        var pressed = function () {
          post({ t: 'press', id: id });
        };
        if (typeof marker.addEventListener === 'function') marker.addEventListener('gmp-click', pressed);
        else if (typeof marker.addListener === 'function') marker.addListener('click', pressed);
        markers[pin.id] = { marker: marker, holder: holder, html: pin.html, lat: pin.lat, lng: pin.lng, z: num(pin.z, -1000000, 1000000) ? pin.z : 0 };
        return;
      }
      if (have.html !== pin.html) {
        draw(have.holder, pin.html);
        have.html = pin.html;
      }
      if (have.lat !== pin.lat || have.lng !== pin.lng) {
        have.marker.position = { lat: pin.lat, lng: pin.lng };
        have.lat = pin.lat;
        have.lng = pin.lng;
      }
      have.z = num(pin.z, -1000000, 1000000) ? pin.z : 0;
      have.marker.zIndex = z;
      have.marker.title = label;
      have.holder.setAttribute('aria-label', label);
    });
    Object.keys(markers).forEach(function (id) {
      if (keep[id]) return;
      markers[id].marker.map = null;
      delete markers[id];
    });
  }

  function select(id) {
    var before = selected;
    selected = typeof id === 'string' ? id : null;
    if (before && markers[before]) markers[before].marker.zIndex = markers[before].z;
    if (selected && markers[selected]) markers[selected].marker.zIndex = markers[selected].z + 1000000;
  }

  function fly(message) {
    if (!map || !num(message.lat, -90, 90) || !num(message.lng, -180, 180)) return;
    var centre = { lat: message.lat, lng: message.lng };
    var zoom = num(message.zoom, 0, 22) ? message.zoom : map.getZoom();
    if (Math.abs((map.getZoom() || 0) - zoom) < 0.01) map.panTo(centre);
    else map.moveCamera({ center: centre, zoom: zoom });
  }

  function fitTo(message) {
    if (!map) return;
    if (!num(message.south, -90, 90) || !num(message.north, -90, 90) || !num(message.west, -180, 180) || !num(message.east, -180, 180)) return;
    map.fitBounds(
      { south: message.south, west: message.west, north: message.north, east: message.east },
      { top: pad.top + MARGIN, bottom: pad.bottom + MARGIN, left: pad.left + MARGIN, right: pad.right + MARGIN }
    );
  }

  /* One token for one search: every keystroke and the choice that ends it are then a single charge. */
  function token() {
    if (!session) session = new places.AutocompleteSessionToken();
    return session;
  }
  function endSearch() {
    session = null;
    predictions = {};
  }
  var words = function (part) {
    var text = part && typeof part.text === 'string' ? part.text : typeof part === 'string' ? part : '';
    return text.slice(0, 200);
  };

  function suggest(q, text) {
    if (!places || !str(text, 120)) {
      post({ t: 'suggestions', q: q, list: [] });
      return;
    }
    var request = { input: text, sessionToken: token() };
    try {
      var bounds = map && map.getBounds && map.getBounds();
      if (bounds) request.locationBias = bounds;
    } catch (noBounds) {}
    Promise.resolve()
      .then(function () {
        return places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
      })
      .then(function (result) {
        var list = [];
        var found = {};
        ((result && result.suggestions) || []).forEach(function (one) {
          var prediction = one && one.placePrediction;
          if (!prediction || !str(prediction.placeId, 300) || list.length >= 8) return;
          found[prediction.placeId] = prediction;
          list.push({
            placeId: prediction.placeId,
            main: words(prediction.mainText) || words(prediction.text),
            secondary: words(prediction.secondaryText)
          });
        });
        predictions = found;
        post({ t: 'suggestions', q: q, list: list });
      })
      .catch(function (error) {
        post({ t: 'error', q: q, why: why(error, 'Google could not search just now.') });
      });
  }

  function position(place) {
    var at = place && place.location;
    if (!at) return null;
    var lat = typeof at.lat === 'function' ? at.lat() : at.lat;
    var lng = typeof at.lng === 'function' ? at.lng() : at.lng;
    return num(lat, -90, 90) && num(lng, -180, 180) ? { lat: lat, lng: lng } : null;
  }

  function resolve(q, placeId) {
    var prediction = predictions[placeId];
    if (!places || !prediction || !Object.prototype.hasOwnProperty.call(predictions, placeId)) {
      post({ t: 'error', q: q, why: 'That suggestion has gone. Search again.' });
      return;
    }
    var place;
    Promise.resolve()
      .then(function () {
        place = prediction.toPlace();
        /* Its id and where it is, and nothing more: not Google's name for it, not its address. */
        return place.fetchFields({ fields: ['id', 'location'] });
      })
      .then(function () {
        endSearch();
        var at = position(place);
        if (!at) throw new Error('Google did not say where that is.');
        post({ t: 'resolved', q: q, placeId: str(place.id, 300) ? place.id : placeId, lat: at.lat, lng: at.lng });
      })
      .catch(function (error) {
        endSearch();
        post({ t: 'error', q: q, why: why(error, 'Google could not find that place.') });
      });
  }

  function locate(q, placeId) {
    if (!places || !str(placeId, 300)) {
      post({ t: 'error', q: q, why: 'Google could not find that place.' });
      return;
    }
    var place;
    Promise.resolve()
      .then(function () {
        place = new places.Place({ id: placeId });
        return place.fetchFields({ fields: ['location'] });
      })
      .then(function () {
        var at = position(place);
        if (!at) throw new Error('Google did not say where that is.');
        post({ t: 'located', q: q, lat: at.lat, lng: at.lng });
      })
      .catch(function (error) {
        post({ t: 'error', q: q, why: why(error, 'Google could not find that place.') });
      });
  }

  function act(message) {
    switch (message.t) {
      case 'pins':
        setPins(message.pins);
        break;
      case 'select':
        select(message.id);
        break;
      case 'fly':
        fly(message);
        break;
      case 'fit':
        fitTo(message);
        break;
      case 'pad':
        ['top', 'bottom', 'left', 'right'].forEach(function (side) {
          if (num(message[side], 0, 4000)) pad[side] = message[side];
        });
        break;
      case 'dropping':
        if (map) map.setOptions({ draggableCursor: message.on === true ? 'crosshair' : '' });
        break;
      case 'suggest':
        if (num(message.q, 0, 1e9)) suggest(message.q, message.text);
        break;
      case 'resolve':
        if (num(message.q, 0, 1e9)) resolve(message.q, message.placeId);
        break;
      case 'locate':
        if (num(message.q, 0, 1e9)) locate(message.q, message.placeId);
        break;
      case 'cancel':
        endSearch();
        break;
    }
  }

  function handle(text) {
    var message;
    try {
      message = typeof text === 'string' ? JSON.parse(text) : null;
    } catch (notJson) {
      return;
    }
    if (!message || typeof message !== 'object' || typeof message.t !== 'string') return;
    if (!ready) {
      if (waiting.length < 200) waiting.push(message);
      return;
    }
    try {
      act(message);
    } catch (error) {
      if (num(message.q, 0, 1e9)) post({ t: 'error', q: message.q, why: why(error, 'Something went wrong on the map.') });
    }
  }

  function stop() {
    generation++;
    ready = false;
    waiting = [];
    endSearch();
    selected = null;
    Object.keys(markers).forEach(function (id) {
      try {
        markers[id].marker.map = null;
      } catch (gone) {}
    });
    markers = {};
    try {
      if (map && events && typeof events.clearInstanceListeners === 'function') events.clearInstanceListeners(map);
    } catch (gone) {}
    map = null;
  }

  function fail(reason) {
    post({ t: 'failed', why: why({ message: reason }, 'Google\'s map could not be shown.') });
  }

  function start(config) {
    /* What was asked for before the map existed is kept, and done once it does. */
    var asked = waiting;
    stop();
    waiting = asked;
    var run = generation;
    var maps = window.google && window.google.maps;
    if (!config || !maps || typeof maps.importLibrary !== 'function') {
      fail('Google\'s map did not load.');
      return Promise.resolve();
    }
    return Promise.all([maps.importLibrary('maps'), maps.importLibrary('marker'), maps.importLibrary('places')])
      .then(function (libraries) {
        if (run !== generation) return;
        var element = config.element || document.getElementById(config.containerId || 'table-map');
        if (!element) throw new Error('There is nowhere to draw the map.');
        Marker = libraries[1].AdvancedMarkerElement;
        places = libraries[2];
        events = maps.event || null;
        if (num(config.pinSize, 24, 120)) pinSize = config.pinSize;
        map = new libraries[0].Map(element, {
          center: { lat: config.lat, lng: config.lng },
          zoom: config.zoom,
          mapId: config.mapId || 'DEMO_MAP_ID',
          /* Our own controls are drawn by the app; Google's name and terms stay, as they must. */
          disableDefaultUI: true,
          gestureHandling: 'greedy',
          /* Google's own places are not ours to press: a press on the map is a press on the map. */
          clickableIcons: false
        });
        map.addListener('idle', function () {
          var centre = map.getCenter();
          var zoom = map.getZoom();
          if (!centre || !num(zoom, 0, 22)) return;
          post({ t: 'camera', lat: centre.lat(), lng: centre.lng(), zoom: zoom });
        });
        map.addListener('click', function (event) {
          if (!event || !event.latLng) return;
          post({ t: 'map', lat: event.latLng.lat(), lng: event.latLng.lng() });
        });
        ready = true;
        post({ t: 'ready' });
        var queued = waiting;
        waiting = [];
        queued.forEach(function (message) {
          try {
            act(message);
          } catch (error) {}
        });
      })
      .catch(function (error) {
        if (run !== generation) return;
        post({ t: 'failed', why: why(error, 'Google\'s map could not be shown.') });
      });
  }

  /* Google calls this when it will not accept the key. */
  window.gm_authFailure = function () {
    stop();
    post({ t: 'failed', why: 'Google would not accept the key. Check it, and that the Maps JavaScript API is switched on for it.' });
  };

  window.__tableMap = { start: start, handle: handle, stop: stop, fail: fail };

  /* Google's loader calls this when it has arrived. */
  window.__tableMapBoot = function () {
    if (window.__tableMapConfig) start(window.__tableMapConfig);
    if (typeof window.__tableMapLoaded === 'function') window.__tableMapLoaded();
  };
})();
`;

/** Where Google's loader is fetched from: the only place the key is ever written. */
export function loaderUrl(apiKey: string): string {
  return `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async&callback=__tableMapBoot`;
}

/** Text that is safe between `<script>` and `</script>`. */
const inScript = (text: string) => text.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/**
 * What the page may fetch and run: itself, and Google's map. Taken from the
 * shape of Google's own guidance for a strict policy; it has not been tried
 * against the real map (there was no key), so it is the first thing to turn
 * off if the map stays blank: see README.md.
 */
function policy(nonce: string): string {
  return [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-eval' blob:`,
    'img-src data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com https://*.ggpht.com',
    'connect-src https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:',
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    'frame-src https://*.google.com',
    'worker-src blob:',
  ].join('; ');
}

const makeNonce = () => `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.replace(/[^a-z0-9]/g, '');

export interface PageHtmlOptions {
  /** Leave the policy out: for finding out whether it is what is stopping the map. */
  noPolicy?: boolean;
  /** The colour shown until the map arrives. */
  background?: string;
  nonce?: string;
}

/**
 * The whole page a web view shows. The key is written once, in the address of
 * Google's loader; it is not in the settings the script reads, and the script
 * never posts or logs it.
 */
export function pageHtml(config: PageConfig & { apiKey: string }, options: PageHtmlOptions = {}): string {
  const { apiKey, ...rest } = config;
  const settings: PageConfig = { ...rest, containerId: CONTAINER_ID };
  const nonce = (options.nonce ?? makeNonce()).replace(/[^A-Za-z0-9]/g, '') || 'n';
  const background = /^#[0-9A-Fa-f]{3,8}$/.test(options.background ?? '') ? options.background : '#F4EAD3';
  const boot = [
    `window.__tableMapConfig = ${inScript(JSON.stringify(settings))};`,
    '(function () {',
    "  var loader = document.createElement('script');",
    `  loader.src = ${inScript(JSON.stringify(loaderUrl(apiKey)))};`,
    '  loader.async = true;',
    "  loader.onerror = function () { window.__tableMap.fail('Google\\'s map could not be reached. Is there a connection?'); };",
    '  document.head.appendChild(loader);',
    '})();',
  ].join('\n');
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',
    options.noPolicy ? '' : `<meta http-equiv="Content-Security-Policy" content="${policy(nonce)}">`,
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    `<style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:${background}}#${CONTAINER_ID}{position:absolute;top:0;right:0;bottom:0;left:0}</style>`,
    '</head>',
    '<body>',
    `<div id="${CONTAINER_ID}"></div>`,
    // The script is code, so it cannot be escaped: a test holds it to never containing "</script" or "<!--".
    `<script nonce="${nonce}">${PAGE_SCRIPT}</script>`,
    `<script nonce="${nonce}">${boot}</script>`,
    '</body>',
    '</html>',
  ]
    .filter(Boolean)
    .join('\n');
}
