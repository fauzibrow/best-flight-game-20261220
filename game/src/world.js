// The sortie itself: one plane, one archipelago, one mission — take off, fly
// five gold rings, land back on the runway before the fuel runs out. The
// world owns the score, the fuel clock, the messages and the crash reasons;
// flight.js owns how the plane moves, terrain.js owns where things are.

import { FLIGHT, GREASED_LANDING_POINTS, LOW_PASS_POINTS, RING_COUNT, RING_POINTS, RUNWAY, STEP } from './config.js';
import { checkLowAltitude, checkOnRunway, createPlane, distanceTo, stepFlight } from './flight.js';
import { bearingTo, createTerrain, nextRing, terrainHeightAt } from './terrain.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_LIFTOFF = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASH = 8;
export const EVENT_OVER = 16;
export const EVENT_LOW_PASS = 32;

export const PHASE_TAXI = 'taxi';
export const PHASE_COURSE = 'course';
export const PHASE_RETURN = 'return';
export const PHASE_LANDED = 'landed';
export const PHASE_CRASHED = 'crashed';

/** Fresh sortie state for a seed. */
export function createWorld(seed) {
  const world = {
    seed,
    terrain: createTerrain(seed),
    plane: createPlane(),
    phase: PHASE_TAXI,
    score: 0,
    ringsPassed: 0,
    time: 0,
    message: '',
    messageTimer: 0,
    messageKind: 'info',
    crashReason: '',
    lowPassAwarded: false,
    stallWarning: false,
    lowAltWarning: false,
    landedSoft: false,
    best: 0,
  };
  return world;
}

/** Start the sortie over with the same seed (same archipelago, same rings). */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
}

/** Put a banner message on screen for a few seconds. */
export function showMessage(world, text, kind, seconds) {
  world.message = text;
  world.messageKind = kind ?? 'info';
  world.messageTimer = seconds ?? 2.5;
}

/** True when the plane crossed the ring's disc this step. */
function flyThroughRing(plane, ring, previousDistance) {
  const now = distanceTo(plane, ring.x, ring.z);
  const verticalGap = Math.abs(plane.alt - ring.alt);
  // Crossing means the plane came close in plan view while near ring height.
  return now < ring.radius * 0.9 && verticalGap < ring.radius && previousDistance >= ring.radius * 0.9;
}

/** Judge a touchdown on the runway: soft, hard bounce, or a crash into the strip. */
function landOnRunway(world, plane, groundHeight) {
  const sink = -plane.vspeed;
  if (plane.speed <= 45) {
    crashWorld(world, plane, 'TOO SLOW — stalled onto the runway');
    return EVENT_CRASH | EVENT_OVER;
  }
  if (sink > RUNWAY.hardSink) {
    crashWorld(world, plane, 'HARD LANDING — too fast, too steep');
    return EVENT_CRASH | EVENT_OVER;
  }
  plane.airborne = false;
  plane.onGround = true;
  plane.pitch = 0;
  if (sink <= RUNWAY.softSink && plane.speed < 130) {
    world.landedSoft = true;
    world.score += GREASED_LANDING_POINTS;
    showMessage(world, `GREASED LANDING +${GREASED_LANDING_POINTS}`, 'good', 3.5);
  } else {
    world.score += 150;
    showMessage(world, 'LANDED +150 — a firm one', 'info', 3);
  }
  if (world.ringsPassed >= RING_COUNT) {
    world.phase = PHASE_LANDED;
    return EVENT_LANDED | EVENT_OVER;
  }
  world.phase = PHASE_TAXI;
  showMessage(world, 'BACK ON THE RUNWAY — throttle up and go again', 'info', 3);
  return EVENT_LANDED;
}

/** End the sortie with a plain-language reason. */
export function crashWorld(world, plane, reason) {
  world.phase = PHASE_CRASHED;
  world.crashReason = reason;
  plane.speed = 0;
  showMessage(world, reason, 'bad', 5);
}

/** One fixed step of the sortie. `controls` comes from input.js. */
export function stepWorld(world, controls, dt) {
  const plane = world.plane;
  const step = dt ?? STEP;
  world.time += step;
  if (world.messageTimer > 0) world.messageTimer -= step;

  const groundHeight = terrainHeightAt(world.terrain, plane.x, plane.z);
  const ring = nextRing(world.terrain);
  const ringDistanceBefore = ring ? distanceTo(plane, ring.x, ring.z) : Infinity;

  const report = stepFlight(plane, controls, groundHeight, step);
  let events = EVENT_NONE;

  if (report.liftedOff) {
    events |= EVENT_LIFTOFF;
    showMessage(world, 'AIRBORNE — fly the rings, then come home', 'info', 3);
    if (world.phase === PHASE_TAXI) world.phase = PHASE_COURSE;
  }

  // Warnings the pilot can still act on.
  world.stallWarning = plane.stalled;
  world.lowAltWarning = checkLowAltitude(plane, groundHeight);
  if (plane.stalled) showMessage(world, 'STALL — nose down, throttle up!', 'bad', 0.6);
  else if (world.lowAltWarning) showMessage(world, 'LOW ALT — pull up!', 'bad', 0.6);

  // A low pass over the sea, fast and under 150 feet, earns a bonus once.
  if (!world.lowPassAwarded && plane.airborne && plane.alt < 150 && groundHeight <= 0 && plane.speed > 120) {
    world.lowPassAwarded = true;
    world.score += LOW_PASS_POINTS;
    events |= EVENT_LOW_PASS;
    showMessage(world, `LOW PASS +${LOW_PASS_POINTS} — threading the waves`, 'good', 2.5);
  }

  // Rings: fly through the disc and the ring lights up green.
  if (ring && plane.airborne && flyThroughRing(plane, ring, ringDistanceBefore)) {
    ring.passed = true;
    world.ringsPassed += 1;
    world.score += RING_POINTS;
    events |= EVENT_RING;
    showMessage(world, `+${RING_POINTS}  RING ${world.ringsPassed}/${RING_COUNT}`, 'good', 2.5);
    if (world.ringsPassed >= RING_COUNT) {
      world.phase = PHASE_RETURN;
      showMessage(world, 'ALL RINGS — bring her home to the runway', 'good', 3.5);
    }
  }

  // Touchdown on the runway strip, or a strike on terrain elsewhere.
  if (report.touchedDown && plane.airborne) {
    if (checkOnRunway(plane)) {
      events |= landOnRunway(world, plane, groundHeight);
    } else {
      crashWorld(world, plane, groundHeight > 250 ? 'TERRAIN — a mountain was in the way' : 'TERRAIN — flew into the island');
      events |= EVENT_CRASH | EVENT_OVER;
    }
  }

  // Out of fuel over the sea means a ditching, not a mystery.
  if (plane.fuel <= 0 && plane.airborne && plane.alt <= 5 && groundHeight <= 0) {
    crashWorld(world, plane, 'DITCHED — fuel empty over the sea');
    events |= EVENT_CRASH | EVENT_OVER;
  }

  // The mission clock: a sortie that drags on burns its fuel anyway.
  return events;
}

/** Where the pilot should be heading now: next ring, or the runway home. */
export function currentTarget(world) {
  const ring = nextRing(world.terrain);
  if (ring) return { x: ring.x, z: ring.z, alt: ring.alt, label: `RING ${world.ringsPassed + 1}` };
  return { x: 0, z: 0, alt: 0, label: 'RUNWAY' };
}

/** Bearing from the plane to the current target, for the HUD compass. */
export function targetBearing(world) {
  const target = currentTarget(world);
  return bearingTo(world.plane.x, world.plane.z, target.x, target.z);
}

/** Seconds of fuel left at the current burn, for the gauge. */
export function fuelSecondsLeft(world) {
  const burn = FLIGHT.fuelIdle + world.plane.throttle * FLIGHT.fuelBurn;
  return (world.plane.fuel / Math.max(burn, 0.01));
}
