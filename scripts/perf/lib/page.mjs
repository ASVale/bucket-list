// What runs inside the page being measured, and how the measuring script talks
// to it. Nothing here changes the app: it listens (long tasks, event timings,
// frames, the app's own `bl:` marks from src/forms/shared/moments.ts) and
// hands back numbers.

/** Put in every page before any of its own code. Written as text because it runs in the browser. */
export const IN_PAGE = String.raw`
(() => {
  if (window.__perf) return;
  const P = (window.__perf = { long: [], events: [], homeAt: null, coverGoneAt: null, lastChange: 0, w: null, F: null });
  try { performance.setResourceTimingBufferSize(5000); } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.long.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.events.push({ name: e.name, start: e.startTime, duration: e.duration, delay: e.processingStart - e.startTime });
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch (e) {}

  // When the home screen's lists are in the page, and when the opening card has gone from over them.
  const look = () => {
    if (P.homeAt === null && document.querySelector('[role="button"][aria-label$=", example"]')) P.homeAt = performance.now();
    if (P.coverGoneAt === null && document.getElementById('root')) {
      const cover = document.getElementById('first-paint');
      if (!cover || cover.style.opacity === '0') P.coverGoneAt = performance.now();
    }
    if (P.homeAt === null || P.coverGoneAt === null) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);

  // The last time anything was added to or taken off the page.
  const watchChanges = () => {
    if (!document.documentElement) return void setTimeout(watchChanges, 0);
    new MutationObserver(() => { P.lastChange = performance.now(); }).observe(document.documentElement, { childList: true, subtree: true });
  };
  watchChanges();

  addEventListener('pointerdown', (e) => { if (P.w && P.w.down === null) P.w.down = e.timeStamp; }, true);

  const latest = (name) => {
    const marks = performance.getEntriesByName('bl:' + name, 'mark');
    return marks.length ? marks[marks.length - 1].startTime : null;
  };
  P.latest = latest;

  /** Start watching for these marks. Call before the press; \`fromStart\` counts from when the page began to load. */
  P.begin = (need, fromStart) => {
    const w = (P.w = { since: fromStart ? 0 : performance.now(), need, down: null, mark: {}, shown: {}, next: [], paintedAt: null, paints: 0, idles: [], wasPainting: false, on: true });
    const frame = (t) => {
      if (!w.on) return;
      // A mark seen on one frame was on screen by the next.
      for (const name of w.next) w.shown[name] = t;
      w.next = [];
      for (const name of need) {
        if (name in w.mark) continue;
        const at = latest(name);
        if (at !== null && at >= w.since) { w.mark[name] = at; w.next.push(name); }
      }
      const busy = latest('paint-busy');
      const idle = latest('paint-idle');
      const painting = busy !== null && (idle === null || idle < busy);
      if (painting) w.wasPainting = true;
      if (!painting && busy !== null && busy >= w.since && idle !== w.paintedAt) { w.paintedAt = idle; w.paints++; if (w.idles.length < 64) w.idles.push(idle); }
      w.painting = painting;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return w.since;
  };

  /** Wait until the marks are in, nothing is being painted and the page has been quiet, then say what happened. */
  P.end = (quiet, limit) => new Promise((resolve) => {
    const w = P.w;
    const from = w.down === null ? w.since : Math.min(w.since, w.down);
    const report = (isQuiet) => {
      w.on = false;
      const resources = performance.getEntriesByType('resource').filter((r) => r.startTime >= from).map((r) => ({
        name: r.name.split('/').pop().split('?')[0], start: r.startTime, end: r.responseEnd, sent: r.transferSize, size: r.decodedBodySize,
      }));
      resolve({
        since: w.since, down: w.down, mark: w.mark, shown: w.shown, paintedAt: w.paintedAt, paints: w.paints, idles: w.idles, painting: !!w.painting,
        lastChange: P.lastChange >= from ? P.lastChange : null, now: performance.now(), quiet: isQuiet,
        missing: w.need.filter((name) => !(name in w.shown)),
        long: P.long.filter(([start, duration]) => start + duration > from),
        events: P.events.filter((e) => e.start >= from - 1),
        resources,
      });
    };
    const check = () => {
      const now = performance.now();
      const got = w.need.every((name) => name in w.shown);
      const lastLong = P.long.length ? P.long[P.long.length - 1][0] + P.long[P.long.length - 1][1] : 0;
      const resources = performance.getEntriesByType('resource');
      const lastFetch = resources.length ? resources[resources.length - 1].responseEnd : 0;
      const lastMark = Math.max(0, ...Object.values(w.shown));
      const still = now - Math.max(lastLong, lastFetch, lastMark, P.lastChange, w.paintedAt || 0, w.down || 0, w.since);
      if (got && !w.painting && still >= quiet) return report(true);
      if (now - w.since >= limit) return report(false);
      setTimeout(check, 50);
    };
    setTimeout(check, 50);
  });

  /** Frame times, from one animation frame to the next, while something scrolls. */
  P.framesStart = () => {
    const F = (P.F = { deltas: [], last: 0, on: true });
    const tick = (t) => {
      if (!F.on) return;
      if (F.last) F.deltas.push(t - F.last);
      F.last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  P.framesStop = () => { P.F.on = false; return P.F.deltas; };

  /** The middle of the first thing in view with this role whose label matches, or null. */
  P.find = (role, source, flags, nth) => {
    const pattern = new RegExp(source, flags);
    const found = [];
    for (const el of document.querySelectorAll(role ? '[role="' + role + '"]' : '[role="button"],[role="checkbox"],[role="tab"],[role="switch"],button')) {
      const label = el.getAttribute('aria-label') || el.textContent || '';
      if (!pattern.test(label)) continue;
      // A box to tick is one that has not been.
      if (role === 'checkbox' && el.getAttribute('aria-checked') === 'true') continue;
      const box = el.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (box.width < 8 || x < 0 || x > innerWidth || y < 0 || y > innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || !(el.contains(top) || top.contains(el))) continue;
      found.push({ x, y, label: label.slice(0, 80), checked: el.getAttribute('aria-checked'), selected: el.getAttribute('aria-selected') });
    }
    return found[nth || 0] || null;
  };

  /** The largest thing on show that scrolls a long way, marked so that it can be found again. */
  P.scroller = () => {
    let best = null;
    let most = 0;
    for (const el of document.querySelectorAll('*')) {
      const style = getComputedStyle(el);
      const down = /auto|scroll/.test(style.overflowY) ? el.scrollHeight - el.clientHeight : 0;
      const along = /auto|scroll/.test(style.overflowX) ? el.scrollWidth - el.clientWidth : 0;
      const run = Math.max(down, along);
      if (run < 400) continue;
      const box = el.getBoundingClientRect();
      const seen = Math.max(0, Math.min(box.right, innerWidth) - Math.max(box.left, 0)) * Math.max(0, Math.min(box.bottom, innerHeight) - Math.max(box.top, 0));
      const x = Math.max(box.left, 0) + Math.min(box.width, innerWidth) / 2;
      const y = Math.max(box.top, 0) + (Math.min(box.bottom, innerHeight) - Math.max(box.top, 0)) / 2;
      const top = document.elementFromPoint(x, y);
      if (!top || !el.contains(top)) continue;
      // Long runs matter more than a wide box: a strip of chips is not the list.
      const score = seen * Math.min(run, 20000);
      if (score > most) { most = score; best = { el, x, y, down, along }; }
    }
    document.querySelectorAll('[data-perf-scroller]').forEach((el) => el.removeAttribute('data-perf-scroller'));
    if (!best) return null;
    best.el.setAttribute('data-perf-scroller', '');
    const axis = best.down >= best.along ? 'y' : 'x';
    return { x: best.x, y: best.y, axis, run: axis === 'y' ? best.down : best.along };
  };
  P.scrollAt = () => {
    const el = document.querySelector('[data-perf-scroller]');
    return el ? { top: el.scrollTop, left: el.scrollLeft } : null;
  };
})();
`;

/** Turn what the page said into the figures that are kept, all in milliseconds from the press. */
export function digest(result, need = []) {
  const from = result.down ?? result.since;
  const presses = result.events.filter((event) => /^(pointerdown|pointerup|mousedown|mouseup|click|touchstart|touchend)$/.test(event.name));
  // A task that was already running at the press counts for what was left of it.
  const tasks = result.long
    .filter(([start, duration]) => start + duration > from)
    .map(([start, duration]) => [Math.max(start, from), start + duration - Math.max(start, from)]);
  const sent = (pattern) => result.resources.filter((one) => pattern.test(one.name)).reduce((sum, one) => sum + one.sent, 0);
  const out = {
    // The frame after the press was handled. Chrome only reports these from 16 ms, so 16 means "16 or less".
    answered: presses.length ? Math.max(...presses.map((event) => event.start + event.duration)) - from : 16,
    longest: tasks.reduce((most, [, duration]) => Math.max(most, duration), 0),
    blocked: tasks.reduce((sum, [, duration]) => sum + Math.max(0, duration - 50), 0),
    settled: result.lastChange === null ? null : Math.max(0, result.lastChange - from),
    requests: result.resources.length,
    bytes: result.resources.reduce((sum, one) => sum + one.sent, 0),
    bytesJs: sent(/\.js$/),
    bytesFonts: sent(/\.(ttf|otf|woff2?)$/),
    bytesWasm: sent(/\.wasm$/),
  };
  for (const name of need) {
    out[name] = name in result.mark ? result.mark[name] - from : null;
    out[`${name}Shown`] = name in result.shown ? result.shown[name] - from : null;
  }
  out.painted = result.paintedAt !== null && result.paintedAt >= from ? result.paintedAt - from : null;
  out.paints = result.paints;
  // The first time nothing was left to paint once the form was in: what was asked for with the first screen.
  // `painted` is the last time, which also takes in whatever a form paints ahead while the list lies still.
  const formIn = result.shown['form-in'] ?? result.mark['form-in'] ?? from;
  const firstIdle = (result.idles ?? []).find((at) => at >= formIn);
  out.paintedFirst = firstIdle === undefined ? null : firstIdle - from;
  return out;
}

/** One press (or anything else that sets things going), watched until the page is quiet again. */
export async function watched(page, act, { need = [], quiet = 500, limit = 20000, fromStart = false } = {}) {
  await page.evaluate(([names, zero]) => window.__perf.begin(names, zero), [need, fromStart]);
  await act();
  const result = await Promise.race([
    page.evaluate(([q, l]) => window.__perf.end(q, l), [quiet, limit]),
    new Promise((_, reject) => setTimeout(() => reject(new Error(`no answer from the page after ${limit + 20000} ms`)), limit + 20000)),
  ]);
  return { ...digest(result, need), quiet: result.quiet, missing: result.missing, tasks: result.long, resources: result.resources, from: result.down ?? result.since };
}

/** Wait for a page that has just been loaded to finish what it is doing. */
export async function settled(page, { need = [], quiet = 800, limit = 45000 } = {}) {
  await page.waitForFunction(() => window.__perf, null, { timeout: 30000 });
  return watched(page, async () => {}, { need, quiet, limit, fromStart: true });
}

/** Where to press for the first control in view whose label matches. */
export const find = (page, pattern, { role = null, nth = 0 } = {}) =>
  page.evaluate(([r, source, flags, n]) => window.__perf.find(r, source, flags, n), [role, pattern.source, pattern.flags, nth]);

export async function press(page, pattern, options) {
  const at = await find(page, pattern, options);
  if (!at) throw new Error(`nothing to press that matches ${pattern}`);
  await page.mouse.click(at.x, at.y);
  return at;
}
