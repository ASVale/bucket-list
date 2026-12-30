/**
 * The Natural Earth shapes are large JSON files. Declaring them here keeps
 * TypeScript from reading every coordinate to infer a type for them.
 */
declare module 'world-atlas/countries-110m.json' {
  import type { Topology } from 'topojson-specification';

  const topology: Topology;
  export default topology;
}

declare module 'world-atlas/countries-50m.json' {
  import type { Topology } from 'topojson-specification';

  const topology: Topology;
  export default topology;
}
