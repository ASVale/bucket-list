__d(function(g,r,i,a,m,_e,d){"use strict";Object.defineProperty(_e,'__esModule',{value:!0}),Object.defineProperty(_e,"default",{enumerable:!0,get:function(){return b}});var e,t=r(d[0]),o=r(d[1]),n=(e=o)&&e.__esModule?e:{default:e},l=r(d[2]),c=r(d[3]),s=r(d[4]),u=r(d[5]);const p=()=>window;function h(){if(p().__tableMap)return;const e=document.createElement('script');e.textContent=l.PAGE_SCRIPT,document.head.appendChild(e),e.remove()}let _=null;function f(e){if(_)return _.key===e?_.promise:Promise.reject(new Error('Google\u2019s map was already loaded with another key. Reload the page to use the new one.'));const t=new Promise((t,o)=>{if('function'==typeof p().google?.maps?.importLibrary)return void t();const n=document.createElement('script');p().__tableMapLoaded=()=>{delete p().__tableMapLoaded,t()},n.src=(0,l.loaderUrl)(e),n.async=!0,n.onerror=()=>{_=null,delete p().__tableMapLoaded,n.remove(),o(new Error('Google\u2019s map could not be reached. Is there a connection?'))},document.head.appendChild(n)});return t.catch(()=>{}),_={key:e,promise:t},t}function b(e){const{apiKey:o,width:_,height:b,children:y,mapId:M}=e,w=(0,t.useRef)(null),P=(0,t.useCallback)(e=>{try{p().__tableMap?.handle((0,c.encode)(e))}catch{}},[]),{receive:E,fail:v}=(0,s.useGoogleMap)(e,P),G=(0,t.useRef)(e.home);return(0,t.useEffect)(()=>{let e=!0;const t=t=>{e&&E(t)};p().__tableMapPost=t;try{h()}catch{return void v('The map could not be started in this browser.')}return f(o).then(()=>{if(!e)return;const t=w.current,{lat:o,lng:n,zoom:c}=G.current;p().__tableMap?.start({mapId:M??l.DEFAULT_MAP_ID,lat:o,lng:n,zoom:c,element:t})},t=>{e&&v(t instanceof Error?t.message:'Google\u2019s map could not be loaded.')}),()=>{e=!1;try{p().__tableMap?.stop()}catch{}p().__tableMapPost===t&&delete p().__tableMapPost}},[o,M,E,v]),(0,u.jsxs)(n.default,{style:{width:_,height:b},children:[(0,u.jsx)(n.default,{ref:w,style:{width:_,height:b},accessibilityLabel:"Google\u2019s map"}),y]})}},2797,[2108,1957,2798,2799,2800,2109]);
__d(function(g,r,i,a,m,e,d){"use strict";Object.defineProperty(e,'__esModule',{value:!0}),Object.defineProperty(e,"DEFAULT_MAP_ID",{enumerable:!0,get:function(){return t}}),Object.defineProperty(e,"CONTAINER_ID",{enumerable:!0,get:function(){return n}}),Object.defineProperty(e,"PAGE_SCRIPT",{enumerable:!0,get:function(){return o}}),e.loaderUrl=s,e.pageHtml=function(t,u={}){const{apiKey:h,...f}=t,w={...f,containerId:n},v=(u.nonce??p()).replace(/[^A-Za-z0-9]/g,'')||'n',y=/^#[0-9A-Fa-f]{3,8}$/.test(u.background??'')?u.background:'#F4EAD3',b=[`window.__tableMapConfig = ${l(JSON.stringify(w))};`,'(function () {',"  var loader = document.createElement('script');",`  loader.src = ${l(JSON.stringify(s(h)))};`,'  loader.async = true;',"  loader.onerror = function () { window.__tableMap.fail('Google\\'s map could not be reached. Is there a connection?'); };",'  document.head.appendChild(loader);','})();'].join('\n');return['<!doctype html>','<html lang="en">','<head>','<meta charset="utf-8">','<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',u.noPolicy?'':`<meta http-equiv="Content-Security-Policy" content="${c(v)}">`,'<meta name="referrer" content="strict-origin-when-cross-origin">',`<style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:${y}}#${n}{position:absolute;top:0;right:0;bottom:0;left:0}</style>`,'</head>','<body>',`<div id="${n}"></div>`,`<script nonce="${v}">${o}<\/script>`,`<script nonce="${v}">${b}<\/script>`,'</body>','</html>'].filter(Boolean).join('\n')};const t='DEMO_MAP_ID',n='table-map',o=String.raw`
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
`;function s(t){return`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(t)}&v=weekly&loading=async&callback=__tableMapBoot`}const l=t=>t.replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');function c(t){return["default-src 'none'","base-uri 'none'","form-action 'none'",`script-src 'nonce-${t}' 'strict-dynamic' https: 'unsafe-eval' blob:`,'img-src data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com https://*.ggpht.com','connect-src https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:',"style-src 'unsafe-inline' https://fonts.googleapis.com",'font-src https://fonts.gstatic.com','frame-src https://*.google.com','worker-src blob:'].join('; ')}const p=()=>`${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.replace(/[^a-z0-9]/g,'')},2798,[]);
__d(function(g,r,i,a,_m,e,d){"use strict";Object.defineProperty(e,'__esModule',{value:!0}),Object.defineProperty(e,"LIMITS",{enumerable:!0,get:function(){return t}}),e.encode=function(t){return JSON.stringify(t)},e.decodeToPage=function(l){const h=p(l);if(!h)return null;switch(h.t){case'pins':{if(!Array.isArray(h.pins)||h.pins.length>t.pins)return null;const l=h.pins.map(f);return l.some(t=>null===t)||new Set(l.map(t=>t.id)).size!==l.length?null:{t:'pins',pins:l}}case'select':return null===h.id||o(h.id,t.id,1)?{t:'select',id:h.id}:null;case'fly':return s(h.lat)&&u(h.lng)&&n(h.zoom,0,t.zoom)?{t:'fly',lat:h.lat,lng:h.lng,zoom:h.zoom}:null;case'fit':return s(h.south)&&s(h.north)&&u(h.west)&&u(h.east)&&h.south<=h.north?{t:'fit',south:h.south,west:h.west,north:h.north,east:h.east}:null;case'pad':{const l=l=>n(l,0,t.pad);return l(h.top)&&l(h.bottom)&&l(h.left)&&l(h.right)?{t:'pad',top:h.top,bottom:h.bottom,left:h.left,right:h.right}:null}case'dropping':return'boolean'==typeof h.on?{t:'dropping',on:h.on}:null;case'suggest':return c(h.q)&&o(h.text,t.text,1)?{t:'suggest',q:h.q,text:h.text}:null;case'resolve':return c(h.q)&&o(h.placeId,t.placeId,1)?{t:'resolve',q:h.q,placeId:h.placeId}:null;case'locate':return c(h.q)&&o(h.placeId,t.placeId,1)?{t:'locate',q:h.q,placeId:h.placeId}:null;case'cancel':return{t:'cancel'};default:return null}},e.decodeFromPage=function(l){const f=p(l);if(!f)return null;switch(f.t){case'ready':return{t:'ready'};case'failed':return o(f.why,t.why)?{t:'failed',why:f.why}:null;case'camera':return s(f.lat)&&u(f.lng)&&n(f.zoom,0,t.zoom)?{t:'camera',lat:f.lat,lng:f.lng,zoom:f.zoom}:null;case'press':return o(f.id,t.id,1)?{t:'press',id:f.id}:null;case'map':return s(f.lat)&&u(f.lng)?{t:'map',lat:f.lat,lng:f.lng}:null;case'suggestions':{if(!c(f.q)||!Array.isArray(f.list)||f.list.length>t.suggestions)return null;const l=f.list.map(h);return l.some(t=>null===t)?null:{t:'suggestions',q:f.q,list:l}}case'resolved':return c(f.q)&&o(f.placeId,t.placeId,1)&&s(f.lat)&&u(f.lng)?{t:'resolved',q:f.q,placeId:f.placeId,lat:f.lat,lng:f.lng}:null;case'located':return c(f.q)&&s(f.lat)&&u(f.lng)?{t:'located',q:f.q,lat:f.lat,lng:f.lng}:null;case'error':return c(f.q)&&o(f.why,t.why)?{t:'error',q:f.q,why:f.why}:null;default:return null}};const t={message:4e6,pins:2e3,id:200,html:2e4,label:300,text:120,placeId:300,why:300,suggestions:10,line:200,zoom:22,pad:4e3,q:1e9};const l=t=>'object'==typeof t&&null!==t&&!Array.isArray(t),n=(t,l,n)=>'number'==typeof t&&Number.isFinite(t)&&t>=l&&t<=n,s=t=>n(t,-90,90),u=t=>n(t,-180,180),o=(t,l,n=0)=>'string'==typeof t&&t.length>=n&&t.length<=l,c=l=>n(l,0,t.q)&&Number.isInteger(l);function p(n){if('string'!=typeof n||0===n.length||n.length>t.message)return null;try{const t=JSON.parse(n);return l(t)&&'string'==typeof t.t?t:null}catch{return null}}function f(c){if(!l(c))return null;const{id:p,html:f,label:h,z:m}=c;return o(p,t.id,1)&&s(c.lat)&&u(c.lng)&&o(f,t.html,1)&&o(h,t.label)&&n(m,-1e6,1e6)?{id:p,lat:c.lat,lng:c.lng,html:f,label:h,z:m}:null}function h(n){if(!l(n))return null;const{placeId:s,main:u,secondary:c}=n;return o(s,t.placeId,1)&&o(u,t.line)&&o(c,t.line)?{placeId:s,main:u,secondary:c}:null}},2799,[]);
__d(function(g,r,i,a,m,e,d){"use strict";Object.defineProperty(e,'__esModule',{value:!0}),Object.defineProperty(e,"READY_WITHIN",{enumerable:!0,get:function(){return u}}),Object.defineProperty(e,"ANSWER_WITHIN",{enumerable:!0,get:function(){return f}}),e.pagePins=v,e.useGoogleMap=function(o,l){const{pins:h,selectedId:w,flight:b,covered:I,dropping:k,width:E,height:M,home:y,marks:R,words:P,searchRef:z}=o,[T,L]=(0,t.useState)(!1),[S,x]=(0,t.useState)(()=>(0,n.pileLevel)(y.zoom)),G=(0,t.useRef)(y.zoom),O=(0,t.useRef)(!1),_=(0,t.useRef)(!1),C=(0,t.useRef)(o);(0,t.useEffect)(()=>{C.current=o});const W=(0,t.useMemo)(()=>v(h,S,{selectedId:w,marks:R,words:P}),[h,S,w,R,P]),j=(0,t.useRef)(W.piles);(0,t.useEffect)(()=>{j.current=W.piles},[W]);const q=(0,t.useRef)(new Map),F=(0,t.useRef)(0),H=(0,t.useRef)(!1),N=(0,t.useCallback)((t,n)=>new Promise((o,s)=>{if(!H.current||O.current)return void s(new Error('Google\u2019s map is not ready yet.'));const c=++F.current,u=()=>{const t=q.current.get(c);t&&clearTimeout(t.timer),q.current.delete(c)};q.current.set(c,{settle:t=>{if(u(),'error'===t.t)return void s(new Error(t.why||'Google could not answer.'));const l=n(t);void 0===l?s(new Error('Google gave an answer that made no sense.')):o(l)},fail:t=>{u(),s(t)},timer:setTimeout(()=>q.current.get(c)?.fail(new Error('Google took too long to answer.')),f)}),l(t(c))}),[l]),$=(0,t.useMemo)(()=>({suggest:t=>{const n=t.replace(/\s+/g,' ').trim().slice(0,c.LIMITS.text);return n.length<2?Promise.resolve([]):N(t=>({t:'suggest',q:t,text:n}),t=>'suggestions'===t.t?t.list:void 0)},resolve:t=>N(n=>({t:'resolve',q:n,placeId:t}),t=>'resolved'===t.t?{placeId:t.placeId,lat:t.lat,lng:t.lng}:void 0),locate:t=>N(n=>({t:'locate',q:n,placeId:t}),t=>'located'===t.t?{lat:t.lat,lng:t.lng}:void 0),cancel:()=>{H.current&&!O.current&&l({t:'cancel'})}}),[N,l]);(0,t.useImperativeHandle)(z,()=>T?$:null,[T,$]);const A=(0,t.useCallback)(t=>{if(!O.current&&!_.current){_.current=!0,H.current=!1,L(!1);for(const n of[...q.current.values()])n.fail(new Error(t));C.current.onFailed?.(t)}},[]),D=(0,t.useCallback)(t=>{if(O.current)return;const o=(0,c.decodeFromPage)(t);if(!o)return;const u=C.current;switch(o.t){case'ready':H.current=!0,L(!0);break;case'failed':A(o.why||'Google\u2019s map could not be shown.');break;case'camera':G.current=o.zoom,x((0,n.pileLevel)(o.zoom)),u.onRest({lat:o.lat,lng:o.lng,zoom:o.zoom});break;case'press':{const t=j.current.get(o.id);if(!t){u.pins.some(t=>t.id===o.id)&&u.onPressPin(o.id);break}const c=u.pins.filter(n=>t.ids.includes(n.id)),f=(0,s.boxOf)(c);!f||(0,n.inseparable)(c)||G.current>=20?u.onPressPile(t.ids):l({t:'fit',...f});break}case'map':u.onPressMap({lat:o.lat,lng:o.lng});break;case'suggestions':case'resolved':case'located':case'error':q.current.get(o.q)?.settle(o)}},[A,l]);(0,t.useEffect)(()=>{if(T||_.current)return;const t=setTimeout(()=>A('Google\u2019s map did not answer. Is there a connection?'),u);return()=>clearTimeout(t)},[T,A]),(0,t.useEffect)(()=>{O.current=!1;const t=q.current;return()=>{O.current=!0;for(const n of[...t.values()])n.fail(new Error('The map was closed.'))}},[]);const{top:Y,bottom:B,left:J,right:K}=I;(0,t.useEffect)(()=>{T&&l({t:'pad',top:Y,bottom:B,left:J,right:K})},[T,l,Y,B,J,K]),(0,t.useEffect)(()=>{T&&l({t:'dropping',on:k})},[T,l,k]),(0,t.useEffect)(()=>{T&&l({t:'pins',pins:W.list})},[T,l,W]),(0,t.useEffect)(()=>{T&&l({t:'select',id:w})},[T,l,w]);const Q=(0,t.useRef)(null);return(0,t.useEffect)(()=>{if(!T||!b||Q.current===b.n||0===b.to.length)return;Q.current=b.n;const t={width:E,height:M},n={top:Y,bottom:B,left:J,right:K},o=1===b.to.length?(0,s.centredOn)(b.to[0],b.zoom??Math.max(G.current,p),t,n):(0,s.fit)(b.to,t,{covered:n,closest:17});o&&l({t:'fly',lat:o.lat,lng:o.lng,zoom:o.zoom})},[T,l,b,E,M,Y,B,J,K]),{ready:T,receive:D,fail:A}};var t=r(d[0]),n=r(d[1]),o=r(d[2]),s=r(d[3]),l=r(d[4]),c=r(d[5]);const u=2e4,f=1e4,p=14,h=t=>Math.round(1e3*(90-t));function v(t,s,u={}){const f=u.marks??(0,o.marksFor)(t.flatMap(t=>t.cuisine?[t.cuisine]:[])),p=new Map(t.map(t=>[t.id,t])),v=new Map,w=[];for(const b of(0,n.gather)(t,s)){const t=b.ids.flatMap(t=>p.get(t)??[]);if(0===t.length)continue;if(1===t.length){const n=t[0],s=(0,o.markOf)(f,n.cuisine);w.push({id:n.id,lat:n.lat,lng:n.lng,html:(0,l.pinSvg)({mark:s,done:n.done,next:n.next,selected:n.id===u.selectedId}),label:(0,l.pinLabel)(n.title,{cuisine:n.cuisine,done:n.done,doneWord:u.words?.done??'',todoWord:u.words?.todo??'',next:n.next}).slice(0,c.LIMITS.label),z:h(n.lat)});continue}v.set(b.key,b);const n=t[0].cuisine?.trim().toLowerCase(),s=n&&t.every(t=>t.cuisine?.trim().toLowerCase()===n);w.push({id:b.key.slice(0,c.LIMITS.id),lat:b.lat,lng:b.lng,html:(0,l.pileSvg)(t.length,{mark:s?(0,o.markOf)(f,t[0].cuisine):void 0,allDone:t.every(t=>t.done),selected:t.some(t=>t.id===u.selectedId)}),label:`${t.length} together: ${t.slice(0,3).map(t=>t.title).join(', ')}${t.length>3?' and more':''}`.slice(0,c.LIMITS.label),z:h(b.lat)+1})}return{list:w,piles:v}}},2800,[2108,2788,2789,2796,2810,2799]);
(function(){var s=typeof document!=="undefined"&&document.currentScript;if(s&&s.namespaceURI==="http://www.w3.org/1999/xhtml"&&s.tagName==="SCRIPT"&&typeof s.src==="string"&&s.src){var k="__expo_chunk_completion__";(globalThis[k]||(globalThis[k]=new Set())).add(s.src);}})();