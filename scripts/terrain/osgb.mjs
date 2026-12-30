/**
 * WGS84 latitude and longitude to the Ordnance Survey National Grid, by a
 * Helmert shift and the transverse Mercator projection. Good to about 5 m,
 * which is a tenth of one cell of Terrain 50.
 */
const rad = Math.PI / 180;

export function toGrid(lat, lng) {
  // WGS84 to cartesian, shift to the Airy 1830 datum, and back to angles.
  const p = lat * rad;
  const l = lng * rad;
  const we2 = 0.00669438;
  const wnu = 6378137 / Math.sqrt(1 - we2 * Math.sin(p) ** 2);
  const x = wnu * Math.cos(p) * Math.cos(l);
  const y = wnu * Math.cos(p) * Math.sin(l);
  const z = wnu * (1 - we2) * Math.sin(p);
  const sec = rad / 3600;
  const [rx, ry, rz, k] = [-0.1502 * sec, -0.247 * sec, -0.8421 * sec, 1 + 20.4894e-6];
  const X = -446.448 + k * x - rz * y + ry * z;
  const Y = 125.157 + rz * x + k * y - rx * z;
  const Z = -542.06 - ry * x + rx * y + k * z;

  const a = 6377563.396;
  const b = 6356256.909;
  const e2 = 1 - (b * b) / (a * a);
  const r = Math.hypot(X, Y);
  let phi = Math.atan2(Z, r * (1 - e2));
  for (let i = 0; i < 6; i += 1) phi = Math.atan2(Z + (e2 * a * Math.sin(phi)) / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), r);
  const lambda = Math.atan2(Y, X);

  // Transverse Mercator, as set out by Ordnance Survey.
  const F = 0.9996012717;
  const p0 = 49 * rad;
  const l0 = -2 * rad;
  const n = (a - b) / (a + b);
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const t = Math.tan(phi);
  const nu = (a * F) / Math.sqrt(1 - e2 * s * s);
  const rho = (a * F * (1 - e2)) / (1 - e2 * s * s) ** 1.5;
  const eta = nu / rho - 1;
  const M =
    b * F *
    ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * (phi - p0) -
      (3 * n + 3 * n * n + 2.625 * n ** 3) * Math.sin(phi - p0) * Math.cos(phi + p0) +
      (1.875 * n * n + 1.875 * n ** 3) * Math.sin(2 * (phi - p0)) * Math.cos(2 * (phi + p0)) -
      (35 / 24) * n ** 3 * Math.sin(3 * (phi - p0)) * Math.cos(3 * (phi + p0)));
  const d = lambda - l0;
  return {
    e:
      400000 + nu * c * d + (nu / 6) * c ** 3 * (nu / rho - t * t) * d ** 3 +
      (nu / 120) * c ** 5 * (5 - 18 * t * t + t ** 4 + 14 * eta - 58 * t * t * eta) * d ** 5,
    n:
      M - 100000 + (nu / 2) * s * c * d ** 2 + (nu / 24) * s * c ** 3 * (5 - t * t + 9 * eta) * d ** 4 +
      (nu / 720) * s * c ** 5 * (61 - 58 * t * t + t ** 4) * d ** 6,
  };
}
