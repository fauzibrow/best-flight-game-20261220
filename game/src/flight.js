// The flight model: throttle, lift versus speed, bank into turn rate, pitch
// into climb, and the stall that waits below minimum speed. It knows nothing
// about rings or missions; world.js decides what the numbers mean.
//
// State (all owned here, created by createPlane):
//   x, z      position in feet, x east, z south; heading 0 = north, 90 = east
//   alt       feet above sea level; ground is 0 over the sea
//   heading   degrees, 0..360; bank degrees, + is right wing down
//   pitch     degrees, + is nose up; speed knots; vspeed feet per second
//   throttle  0..1; fuel 0..100; airborne true once the wheels leave the ground

import { FLIGHT, RUNWAY } from './config.js';

const DEG = Math.PI / 180;

/** A plane sitting at the runway threshold, engine off, ready to roll. */
export function createPlane() {
  return {
    x: 0,
    z: 0,
    alt: 0,
    heading: RUNWAY.heading,
    bank: 0,
    pitch: 0,
    speed: 0,
    vspeed: 0,
    throttle: 0,
    fuel: 100,
    airborne: false,
    stalled: false,
    onGround: true,
    roll: 0,
  };
}

/** Forward vector for a heading, in world (x, z). */
export function headingVector(heading) {
  const rad = heading * DEG;
  return { x: Math.sin(rad), z: -Math.cos(rad) };
}

/**
 * Move the throttle lever, bank and pitch toward what the pilot asks, then
 * integrate speed, heading and altitude for one fixed step. Returns a small
 * report the world uses for warnings and crashes.
 */
export function stepFlight(plane, controls, groundHeight, dt) {
  const report = { liftedOff: false, stalled: false, touchedDown: false };

  // The throttle lever moves at its own pace and stays where it is left.
  plane.throttle = Math.min(1, Math.max(0, plane.throttle + controls.throttle * 0.55 * dt));
  if (plane.fuel <= 0) plane.throttle = 0;

  // Bank toward the pilot's input, easing back to level when released.
  const bankTarget = controls.bank * FLIGHT.maxBank;
  const bankRate = controls.bank !== 0 ? FLIGHT.bankRate : FLIGHT.bankRate * 1.6;
  plane.bank += Math.min(Math.abs(bankTarget - plane.bank), bankRate * dt)
    * Math.sign(bankTarget - plane.bank);

  // Pitch toward the pilot's input. On the ground the nose stays level until
  // the plane is fast enough to rotate — then the pilot can pull up.
  const canRotate = !plane.onGround || plane.speed >= FLIGHT.rotateSpeed - 15;
  const pitchTarget = canRotate
    ? controls.pitch * (controls.pitch > 0 ? FLIGHT.maxPitchUp : FLIGHT.maxPitchDown)
    : 0;
  plane.pitch += Math.min(Math.abs(pitchTarget - plane.pitch), FLIGHT.pitchRate * dt)
    * Math.sign(pitchTarget - plane.pitch);

  // Speed: thrust against drag; a steep bank bleeds speed, a flare brakes.
  const drag = FLIGHT.drag * plane.speed * plane.speed;
  let accel = plane.throttle * FLIGHT.thrust - drag;
  accel -= Math.abs(plane.bank) * 0.06;
  if (controls.flare && plane.airborne) accel -= 14;
  if (controls.flare && plane.onGround) accel -= 60;
  plane.speed = Math.max(FLIGHT.minSpeed, Math.min(FLIGHT.maxSpeed, plane.speed + accel * dt));

  // The stall: below minimum speed the wing stops flying and the nose drops.
  plane.stalled = plane.airborne && plane.speed < FLIGHT.stallSpeed;
  if (plane.stalled) {
    plane.pitch = Math.max(-14, plane.pitch - 26 * dt);
    report.stalled = true;
  }

  // Turn rate comes from the bank, and only bites once the plane is moving.
  const turnRate = plane.bank * FLIGHT.turnFactor * Math.min(1, plane.speed / 80);
  plane.heading = (plane.heading + turnRate * dt + 360) % 360;

  // Climb from pitch and speed; a stall sinks on top of whatever pitch says.
  let climb = 0;
  if (plane.airborne) {
    climb = (plane.speed * Math.sin(plane.pitch * DEG) * FLIGHT.climbPerKnot) / 60;
    if (plane.stalled) climb -= FLIGHT.stallSink;
  }
  plane.vspeed = climb;

  // Move forward along the heading.
  const forward = headingVector(plane.heading);
  const feetPerSecond = plane.speed * 1.68781;
  plane.x += forward.x * feetPerSecond * dt;
  plane.z += forward.z * feetPerSecond * dt;

  // Lift-off needs rotation speed and the nose up; otherwise the plane rolls.
  if (!plane.airborne) {
    plane.alt = groundHeight;
    if (plane.speed >= FLIGHT.rotateSpeed && plane.pitch > 4) {
      plane.airborne = true;
      plane.onGround = false;
      report.liftedOff = true;
    }
  } else {
    plane.alt += plane.vspeed * dt;
    // Touchdown: the world reads vspeed and speed to judge the landing.
    if (plane.alt <= groundHeight) {
      plane.alt = groundHeight;
      report.touchedDown = true;
    }
  }

  // Fuel burns with the throttle; empty tanks mean a glide, not a flame-out crash.
  plane.fuel = Math.max(0, plane.fuel - (FLIGHT.fuelIdle + plane.throttle * FLIGHT.fuelBurn) * dt);
  plane.roll += dt;
  return report;
}

/** True when the plane is low, slow and close to the ground: warn the pilot. */
export function checkLowAltitude(plane, groundHeight) {
  return plane.airborne && plane.alt - groundHeight < 220;
}

/** True when the plane is on the runway strip, within its length and width. */
export function checkOnRunway(plane) {
  const along = -plane.x; // runway runs west from the origin
  const across = Math.abs(plane.z);
  return along >= -RUNWAY.length * 0.08 && along <= RUNWAY.length && across <= RUNWAY.width / 2;
}

/** Distance in feet from the plane to a point, horizontally. */
export function distanceTo(plane, x, z) {
  return Math.hypot(plane.x - x, plane.z - z);
}
