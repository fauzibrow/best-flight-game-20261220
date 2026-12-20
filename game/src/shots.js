// The screenshot scenes behind ?shot=cover|rings|lowpass|landing. Each one
// resets the sortie with the scene's seed, places the plane where a real
// sortie would be at that moment, then steps the real rules forward a few
// frames so the frame is what a short game really looks like — the same seed
// always gives the same frame. Nothing here edits pixels; the renderer
// draws the staged state like any other frame.

import { RING_POINTS, STEP } from './config.js';
import { resetWorld, showMessage, stepWorld } from './world.js';
import { SCREEN_PLAY } from './render.js';

/** The pilot's hands, still: the plane holds its trim while the scene settles. */
const NEUTRAL_CONTROLS = { throttle: 0, bank: 0, pitch: 0, flare: false };
const SETTLE_STEPS = 12;

/** Step the real rules forward a moment so motion and messages settle. */
function settle(world) {
  for (let index = 0; index < SETTLE_STEPS; index += 1) stepWorld(world, NEUTRAL_CONTROLS, STEP);
}

/** Put the plane somewhere the sortie could really be, with its real trim. */
function placePlane(world, values) {
  Object.assign(world.plane, values);
  world.plane.airborne = true;
  world.plane.onGround = false;
}

/** Chase view down the runway with the first two rings ahead, dusk all around. */
function stageCover(world) {
  placePlane(world, {
    x: 800, z: 150, alt: 1240, heading: 270, bank: -4, pitch: 2,
    speed: 144, throttle: 0.78, fuel: 78,
  });
  world.phase = 'course';
  world.time = 42;
  settle(world);
  showMessage(world, 'RING 1 AHEAD — FLY THROUGH THE GOLD', 'info', 3);
  return { screen: SCREEN_PLAY, best: world.best };
}

/** A heartbeat after threading the third ring: the plane is inside the ring it just lit green. */
function stageRings(world) {
  const rings = world.terrain.rings;
  rings[0].passed = true;
  rings[1].passed = true;
  rings[2].passed = true;
  world.ringsPassed = 3;
  world.score = RING_POINTS * 3;
  // 350 feet out from the third ring, on the course line from ring two,
  // so the ring frames the plane as it threads through.
  placePlane(world, {
    x: rings[2].x + 332, z: rings[2].z - 111, alt: 700, heading: 252,
    bank: 6, pitch: 1, speed: 150, throttle: 0.82, fuel: 61,
  });
  world.phase = 'course';
  world.time = 148;
  settle(world);
  showMessage(world, `+${RING_POINTS}  RING 3/5`, 'good', 3);
  return { screen: SCREEN_PLAY, best: world.best };
}

/** A low pass over the sea: fast, under 150 feet, a mountain off the right wing. */
function stageLowpass(world) {
  world.lowPassAwarded = true; // already banked, so the LOW ALT warning stays up
  world.score = 350;
  placePlane(world, {
    x: -1500, z: -3500, alt: 120, heading: 250, bank: 8, pitch: -1,
    speed: 165, throttle: 0.95, fuel: 64,
  });
  world.phase = 'course';
  world.time = 96;
  settle(world);
  return { screen: SCREEN_PLAY, best: world.best };
}

/** Final approach: the runway fills the frame, PAPI lit, time to flare. */
function stageLanding(world) {
  for (const ring of world.terrain.rings) ring.passed = true;
  world.ringsPassed = 5;
  world.score = RING_POINTS * 5;
  // Offset north of the centreline so the runway reads beside the plane
  // instead of hiding behind it on final approach.
  placePlane(world, {
    x: 1800, z: 220, alt: 260, heading: 270, bank: 0, pitch: -3,
    speed: 105, throttle: 0.35, fuel: 41,
  });
  world.phase = 'return';
  world.time = 312;
  settle(world);
  showMessage(world, 'FLARE! — EASE HER DOWN', 'info', 3);
  return { screen: SCREEN_PLAY, best: world.best };
}

/**
 * Set `world` to the named scene (cover, rings, lowpass or landing; any other
 * name is the cover) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'rings') return stageRings(world);
  if (name === 'lowpass') return stageLowpass(world);
  if (name === 'landing') return stageLanding(world);
  return stageCover(world);
}
