// Every tuning number and colour for SENKU AIR RUN in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. World distances
// are feet, speeds are knots, altitudes are feet above sea level.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many gold rings a sortie must fly through before landing. */
export const RING_COUNT = 5;

/** Points for one ring, and the bonus for a soft touchdown. */
export const RING_POINTS = 250;
export const GREASED_LANDING_POINTS = 500;
export const LOW_PASS_POINTS = 100;

/** The flight model: speeds in knots, altitudes in feet. */
export const FLIGHT = {
  stallSpeed: 58,
  rotateSpeed: 72,
  maxSpeed: 210,
  minSpeed: 0,
  /** Knots per second the engine adds at full throttle. */
  thrust: 26,
  /** Drag, knots per second, grows with speed squared. */
  drag: 0.0016,
  /** Degrees of bank per second while holding A/D. */
  bankRate: 95,
  maxBank: 62,
  /** Degrees of heading change per second per degree of bank, scaled by speed. */
  turnFactor: 0.055,
  /** Degrees of pitch per second while holding up/down. */
  pitchRate: 42,
  maxPitchUp: 24,
  maxPitchDown: 18,
  /** Feet per minute of climb per knot of speed at full pitch up. */
  climbPerKnot: 34,
  /** Extra sink, feet per second, while stalled. */
  stallSink: 55,
  /** Fuel percent burned per second at full throttle. */
  fuelBurn: 0.55,
  /** Fuel percent burned per second at idle. */
  fuelIdle: 0.06,
};

/** Runway geometry, in feet, centred on the world origin, heading west (270). */
export const RUNWAY = {
  length: 2600,
  width: 130,
  heading: 270,
  /** Touchdown is gentle below this sink rate, feet per second. */
  softSink: 9,
  /** Touchdown is a bounce below this sink rate, feet per second. */
  hardSink: 22,
};

/** The sunset palette: one consistent dusk look for sky, sea and land. */
export const PALETTE = {
  skyTop: '#1c1440',
  skyMid: '#5b2a6e',
  skyLow: '#c65a3c',
  horizonGlow: '#ffb347',
  sunCore: '#fff3c4',
  sunRim: '#ff9a3c',
  seaFar: '#3a2b5c',
  seaNear: '#1d3a5e',
  seaGlint: '#ffcf7d',
  islandSand: '#d9a066',
  islandGrass: '#3f7a44',
  islandForest: '#2c5a34',
  mountainRock: '#6e4a5e',
  mountainSnow: '#f4e8ff',
  runway: '#2b2f38',
  runwayMark: '#f2ead8',
  ringGold: '#ffd34d',
  ringGlow: '#ff9d00',
  ringPassed: '#7ee787',
  planeBody: '#f4f1e8',
  planeAccent: '#e8492f',
  planeTrim: '#1d4e89',
  canopy: '#123a5e',
  panel: 'rgba(12, 10, 28, 0.72)',
  panelEdge: 'rgba(255, 211, 77, 0.55)',
  text: '#f7f2e7',
  muted: '#c9bfae',
  warn: '#ff5a3c',
  good: '#7ee787',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'senku-air-run.best';
