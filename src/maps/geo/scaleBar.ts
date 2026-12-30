export interface ScaleStep {
  /** Length on the ground, in metres. */
  metres: number;
  /** Length on screen, in points. */
  length: number;
  /** "500 m", "2 km", "1,000 km", "½ mile", "5 miles". */
  label: string;
}

const METRES_PER_MILE = 1609.344;

function group(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function metricLabel(metres: number): string {
  return metres >= 1000 ? `${group(metres / 1000)} km` : `${group(metres)} m`;
}

/** The largest of 1, 2 or 5 × 10ⁿ that is no more than `limit`. */
function niceBelow(limit: number): number {
  const power = 10 ** Math.floor(Math.log10(limit));
  const lead = limit / power;
  return (lead >= 5 ? 5 : lead >= 2 ? 2 : 1) * power;
}

const MILE_STEPS: [miles: number, label: string][] = [
  [0.125, '⅛ mile'],
  [0.25, '¼ mile'],
  [0.5, '½ mile'],
];

/**
 * A scale bar in the manner of a walking map: a round metric length and a
 * round length in miles, each as long as fits in `maxLength` points.
 */
export function scaleBar(
  metresPerPoint: number,
  maxLength: number,
): { metric: ScaleStep; imperial: ScaleStep } {
  const room = Math.max(metresPerPoint * maxLength, 1e-6);

  const metres = niceBelow(room);
  const metric: ScaleStep = { metres, length: metres / metresPerPoint, label: metricLabel(metres) };

  const milesRoom = room / METRES_PER_MILE;
  let miles: number;
  let label: string;
  if (milesRoom >= 1) {
    miles = niceBelow(milesRoom);
    label = `${group(miles)} ${miles === 1 ? 'mile' : 'miles'}`;
  } else {
    const step = [...MILE_STEPS].reverse().find(([value]) => value <= milesRoom) ?? MILE_STEPS[0];
    [miles, label] = step;
  }
  const imperial: ScaleStep = {
    metres: miles * METRES_PER_MILE,
    length: (miles * METRES_PER_MILE) / metresPerPoint,
    label,
  };
  return { metric, imperial };
}
