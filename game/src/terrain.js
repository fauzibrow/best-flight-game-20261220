// The world itself: a dusk archipelago built from one seed, so the same seed
// always grows the same islands, mountains, runway and ring course. Nothing
// here draws; it only answers questions: how high is the ground here, where
// is the next ring, is this point on the runway.
//
// Layout: the runway sits at the origin pointing west (heading 270). Five
// gold rings hang over the sea and islands to the west and south-west, and
// the course loops back to the runway for the landing.

import { RING_COUNT, RUNWAY } from './config.js';

/** A tiny deterministic generator: the same seed, the same archipelago. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** One island: a low green disc rising out of the sea, sand at the waterline. */
function makeIsland(random, centreX, centreZ, radius, height) {
  const outline = [];
  const points = 18;
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const wobble = 0.82 + random() * 0.36;
    outline.push({
      x: centreX + Math.cos(angle) * radius * wobble,
      z: centreZ + Math.sin(angle) * radius * wobble,
    });
  }
  return { x: centreX, z: centreZ, radius, height, outline };
}

/** One mountain: a rocky peak standing on an island, snow on top. */
function makePeak(random, island, height) {
  const angle = random() * Math.PI * 2;
  const dist = random() * island.radius * 0.35;
  return {
    x: island.x + Math.cos(angle) * dist,
    z: island.z + Math.sin(angle) * dist,
    radius: 320 + random() * 260,
    height,
  };
}

/**
 * Build the whole archipelago from a seed. Ring altitudes sit between 500
 * and 1500 feet so the course climbs, dips low over the sea, then comes home.
 */
export function createTerrain(seed) {
  const random = createSeededRandom(seed);
  const islands = [];
  const peaks = [];
  const spots = [
    [-5200, -2600, 2600, 150],
    [-7800, 2400, 3200, 190],
    [-10800, -3400, 2400, 130],
    [-4200, 4200, 2000, 110],
    [-13800, 800, 3600, 220],
    [-16500, -4200, 2800, 170],
    [-9500, 5600, 1800, 100],
  ];
  for (const [x, z, radius, height] of spots) {
    const island = makeIsland(random, x + (random() - 0.5) * 600, z + (random() - 0.5) * 600, radius, height);
    islands.push(island);
    if (random() < 0.8) peaks.push(makePeak(random, island, 320 + random() * 560));
  }

  // The ring course: west, then a gentle southern sweep, then back east.
  const course = [
    [-3800, -900, 900],
    [-7200, -1800, 1200],
    [-10800, -600, 700],
    [-14200, 1400, 1500],
    [-11800, 3400, 800],
  ];
  const rings = course.slice(0, RING_COUNT).map(([x, z, alt], index) => ({
    index,
    x: x + (random() - 0.5) * 300,
    z: z + (random() - 0.5) * 300,
    alt,
    radius: 150,
    passed: false,
  }));

  return { seed, islands, peaks, rings, runway: { ...RUNWAY, x: 0, z: 0 } };
}

/** Height of the ground in feet at a point: 0 is the sea. */
export function terrainHeightAt(terrain, x, z) {
  let height = 0;
  for (const island of terrain.islands) {
    const dist = Math.hypot(x - island.x, z - island.z);
    if (dist < island.radius) {
      const falloff = 1 - dist / island.radius;
      height = Math.max(height, island.height * (0.35 + 0.65 * falloff * falloff));
    }
  }
  for (const peak of terrain.peaks) {
    const dist = Math.hypot(x - peak.x, z - peak.z);
    if (dist < peak.radius) {
      const falloff = 1 - dist / peak.radius;
      height = Math.max(height, peak.height * falloff);
    }
  }
  return height;
}

/** The next ring the pilot still has to fly through, or null when done. */
export function nextRing(terrain) {
  return terrain.rings.find((ring) => !ring.passed) ?? null;
}

/** Bearing in degrees from the plane to a point (0 = north, 90 = east). */
export function bearingTo(x, z, targetX, targetZ) {
  const dx = targetX - x;
  const dz = targetZ - z;
  return (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
}
