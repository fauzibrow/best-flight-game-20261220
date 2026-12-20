// The picture: a dusk sky, a sea, an archipelago and one trainer jet seen
// from a chase camera, all drawn on a 2D canvas with a hand-rolled
// perspective projection — no library, no images, no network. The camera
// sits just behind the plane and looks along its heading; the world rolls
// gently with the bank, the way a chase camera does.
//
// Projection: for a world point, forward is the distance along the heading,
// right is the distance across it. Screen x spreads with right/forward,
// screen y drops with (camera altitude - point altitude)/forward.

import { FIELD, PALETTE, RUNWAY } from './config.js';
import { drawHud } from './hud.js';
import { headingVector } from './flight.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FOCAL = 640;
const CX = FIELD.width / 2;
const SUN_BEARING = 252;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** A deterministic wobble from an index, for clouds and speed lines. */
function hash01(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitCanvas();

  /** Project a world point to screen space, or null when behind the camera. */
  function project(camera, px, pz, py) {
    const dx = px - camera.x;
    const dz = pz - camera.z;
    const forward = dx * camera.fx + dz * camera.fz;
    if (forward < 40) return null;
    const right = dx * camera.rx + dz * camera.rz;
    const scale = FOCAL / forward;
    return {
      x: CX + right * scale,
      y: camera.horizonY + (camera.alt - py) * scale,
      scale,
      forward,
    };
  }

  function drawSky(camera, plane) {
    const horizonY = camera.horizonY;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, horizonY + 40);

    // The low sun, west-south-west, with a halo the whole sky leans toward.
    let bearingDiff = ((SUN_BEARING - plane.heading + 540) % 360) - 180;
    if (Math.abs(bearingDiff) < 75) {
      const sunX = CX + bearingDiff * 9;
      const sunY = horizonY - 46;
      const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
      halo.addColorStop(0, 'rgba(255, 220, 140, 0.9)');
      halo.addColorStop(0.35, 'rgba(255, 154, 60, 0.45)');
      halo.addColorStop(1, 'rgba(255, 154, 60, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
      ctx.fillStyle = PALETTE.sunCore;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.sunRim;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
      ctx.globalAlpha = 0.35;
      ctx.fill();
      ctx.globalAlpha = 1;
      // Glitter on the sea under the sun.
      ctx.fillStyle = PALETTE.seaGlint;
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 7; i += 1) {
        const w = 60 + hash01(i) * 160;
        ctx.fillRect(sunX - w / 2, horizonY + 18 + i * 26, w, 3);
      }
      ctx.globalAlpha = 1;
    }

    // Parallax clouds: fixed world positions, drawn high and soft.
    for (let i = 0; i < 14; i += 1) {
      const angle = hash01(i) * Math.PI * 2;
      const dist = 9000 + hash01(i + 40) * 9000;
      const cloudX = plane.x + Math.cos(angle) * dist;
      const cloudZ = plane.z + Math.sin(angle) * dist;
      const p = project(camera, cloudX, cloudZ, 2600 + hash01(i + 80) * 500);
      if (!p || p.y < -40 || p.y > horizonY + 10) continue;
      const size = 90 * p.scale * 2.2;
      ctx.fillStyle = 'rgba(255, 214, 178, 0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, size, size * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x + size * 0.7, p.y + 4, size * 0.6, size * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSea(camera) {
    const sea = ctx.createLinearGradient(0, camera.horizonY, 0, FIELD.height);
    sea.addColorStop(0, PALETTE.seaFar);
    sea.addColorStop(1, PALETTE.seaNear);
    ctx.fillStyle = sea;
    ctx.fillRect(0, camera.horizonY, FIELD.width, FIELD.height - camera.horizonY);
    // Slow swell lines, drifting with the mission clock.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i += 1) {
      const y = camera.horizonY + 30 + i * 48;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(320, y + Math.sin(i * 3) * 6, 900, y - Math.sin(i * 2) * 6, FIELD.width, y);
      ctx.stroke();
    }
  }

  function drawIsland(camera, island) {
    const sand = [];
    const grass = [];
    for (const point of island.outline) {
      const p = project(camera, point.x, point.z, 2);
      if (!p) return;
      sand.push(p);
      const gx = island.x + (point.x - island.x) * 0.78;
      const gz = island.z + (point.z - island.z) * 0.78;
      const g = project(camera, gx, gz, island.height * 0.55);
      if (g) grass.push(g);
    }
    ctx.fillStyle = PALETTE.islandSand;
    ctx.beginPath();
    sand.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    if (grass.length > 2) {
      ctx.fillStyle = PALETTE.islandGrass;
      ctx.beginPath();
      grass.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
    }
    // A darker forest heart on the bigger islands.
    const centre = project(camera, island.x, island.z, island.height * 0.7);
    if (centre && island.radius > 2000) {
      ctx.fillStyle = PALETTE.islandForest;
      ctx.beginPath();
      ctx.ellipse(centre.x, centre.y, island.radius * centre.scale * 0.3, island.radius * centre.scale * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPeak(camera, peak) {
    const base = project(camera, peak.x, peak.z, 2);
    const apex = project(camera, peak.x, peak.z, peak.height);
    if (!base || !apex) return;
    const halfWidth = peak.radius * base.scale;
    ctx.fillStyle = PALETTE.mountainRock;
    ctx.beginPath();
    ctx.moveTo(base.x - halfWidth, base.y);
    ctx.lineTo(apex.x, apex.y);
    ctx.lineTo(base.x + halfWidth, base.y);
    ctx.closePath();
    ctx.fill();
    // Sunlit face and a snow cap.
    ctx.fillStyle = 'rgba(255, 180, 120, 0.25)';
    ctx.beginPath();
    ctx.moveTo(apex.x, apex.y);
    ctx.lineTo(base.x + halfWidth, base.y);
    ctx.lineTo(base.x + halfWidth * 0.25, base.y);
    ctx.closePath();
    ctx.fill();
    const snowY = apex.y + (base.y - apex.y) * 0.22;
    ctx.fillStyle = PALETTE.mountainSnow;
    ctx.beginPath();
    ctx.moveTo(apex.x, apex.y);
    ctx.lineTo(apex.x - halfWidth * 0.22, snowY);
    ctx.lineTo(apex.x + halfWidth * 0.22, snowY);
    ctx.closePath();
    ctx.fill();
  }

  function drawRunway(camera) {
    const half = RUNWAY.width / 2;
    const corners = [
      project(camera, 0, -half, 2),
      project(camera, -RUNWAY.length, -half, 2),
      project(camera, -RUNWAY.length, half, 2),
      project(camera, 0, half, 2),
    ];
    if (corners.some((c) => c === null)) return;
    ctx.fillStyle = PALETTE.runway;
    ctx.beginPath();
    corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    // Centreline dashes, one every 200 feet.
    ctx.fillStyle = PALETTE.runwayMark;
    for (let along = -200; along > -RUNWAY.length; along -= 400) {
      const a = project(camera, along, -4, 3);
      const b = project(camera, along - 120, 4, 3);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = Math.max(1, 3 * a.scale);
      ctx.strokeStyle = PALETTE.runwayMark;
      ctx.stroke();
    }
    // Threshold bars at the western end.
    const t1 = project(camera, -RUNWAY.length + 60, -half + 12, 3);
    const t2 = project(camera, -RUNWAY.length + 60, half - 12, 3);
    if (t1 && t2) {
      ctx.strokeStyle = PALETTE.runwayMark;
      ctx.lineWidth = Math.max(2, 6 * t1.scale);
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();
    }
    // PAPI lights beside the threshold: two red, two white, always lit.
    for (let i = 0; i < 4; i += 1) {
      const p = project(camera, -320, 110 + i * 26, 6);
      if (!p) continue;
      ctx.fillStyle = i < 2 ? '#ff3b30' : '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2.5, 5 * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRing(camera, ring, now) {
    const centre = project(camera, ring.x, ring.z, ring.alt);
    if (!centre) return;
    const rx = ring.radius * centre.scale;
    const ry = rx * 0.92;
    if (rx < 2) return;
    // Its shadow on the ground below, so the ring has a place in the world.
    const shadow = project(camera, ring.x, ring.z, 0);
    if (shadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(shadow.x, shadow.y, rx * 0.9, rx * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const pulse = 1 + Math.sin(now * 3 + ring.index) * 0.06;
    ctx.save();
    ctx.translate(centre.x, centre.y);
    ctx.scale(pulse, pulse);
    ctx.lineWidth = ring.passed ? 4 : 9;
    ctx.strokeStyle = ring.passed ? PALETTE.ringPassed : PALETTE.ringGlow;
    ctx.globalAlpha = ring.passed ? 0.22 : 0.35;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 6, ry + 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = ring.passed ? 0.45 : 1;
    ctx.lineWidth = ring.passed ? 3 : 6;
    ctx.strokeStyle = ring.passed ? PALETTE.ringPassed : PALETTE.ringGold;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // A small beacon on top of the ring.
    ctx.fillStyle = ring.passed ? PALETTE.ringPassed : '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -ry, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The trainer jet from behind and slightly above: built from vectors, not a triangle. */
  function drawPlane(plane, now) {
    const x = CX;
    const y = 478;
    const bankRad = (plane.bank * 0.85 * Math.PI) / 180;
    const flicker = 0.75 + Math.sin(now * 31) * 0.25;
    ctx.save();
    ctx.translate(x, y - plane.pitch * 0.7);
    ctx.rotate(bankRad);
    // Exhaust glow, brighter with throttle.
    if (plane.throttle > 0.05) {
      const glow = ctx.createRadialGradient(0, 62, 2, 0, 62, 26 * plane.throttle * flicker + 8);
      glow.addColorStop(0, 'rgba(255, 190, 80, 0.9)');
      glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 62, 20, 30 * plane.throttle * flicker + 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Main wings, swept back, red tips.
    ctx.fillStyle = PALETTE.planeBody;
    ctx.strokeStyle = PALETTE.planeTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-168, 26);
    ctx.lineTo(-168, 40);
    ctx.lineTo(-10, 22);
    ctx.lineTo(10, 22);
    ctx.lineTo(168, 40);
    ctx.lineTo(168, 26);
    ctx.lineTo(14, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.planeAccent;
    ctx.beginPath();
    ctx.moveTo(-168, 26);
    ctx.lineTo(-138, 22);
    ctx.lineTo(-138, 38);
    ctx.lineTo(-168, 40);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(168, 26);
    ctx.lineTo(138, 22);
    ctx.lineTo(138, 38);
    ctx.lineTo(168, 40);
    ctx.closePath();
    ctx.fill();
    // Fuselage, wider at the tail (near the camera).
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(-13, -58);
    ctx.quadraticCurveTo(-20, 10, -24, 56);
    ctx.lineTo(24, 56);
    ctx.quadraticCurveTo(20, 10, 13, -58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red cheatline down the fuselage.
    ctx.fillStyle = PALETTE.planeAccent;
    ctx.fillRect(-16, -8, 32, 7);
    // Canopy, dark glass with a sky highlight.
    ctx.fillStyle = PALETTE.canopy;
    ctx.beginPath();
    ctx.ellipse(0, -34, 11, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(-3, -42, 3.5, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Tail fin with the Senku mark.
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.moveTo(-12, -52);
    ctx.lineTo(0, -92);
    ctx.lineTo(12, -52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.planeAccent;
    ctx.beginPath();
    ctx.moveTo(-7, -66);
    ctx.lineTo(0, -88);
    ctx.lineTo(7, -66);
    ctx.closePath();
    ctx.fill();
    // Horizontal stabilizers.
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(-10, 40);
    ctx.lineTo(-62, 58);
    ctx.lineTo(-62, 66);
    ctx.lineTo(-8, 52);
    ctx.lineTo(8, 52);
    ctx.lineTo(62, 66);
    ctx.lineTo(62, 58);
    ctx.lineTo(10, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wingtip navigation lights.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(-168, 33, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#37e05a';
    ctx.beginPath();
    ctx.arc(168, 33, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The plane's shadow on the ground or sea below it. */
  function drawPlaneShadow(plane) {
    const heightAbove = Math.max(0, plane.alt);
    const size = Math.max(18, 150 - heightAbove * 0.06);
    const alpha = Math.max(0.05, 0.3 - heightAbove * 0.00012);
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(CX, 612, size, size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Speed streaks at the edges when the plane is really moving. */
  function drawSpeedLines(plane, now) {
    if (plane.speed < 120) return;
    const count = Math.floor((plane.speed - 120) / 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = CX + side * (300 + hash01(i + Math.floor(now * 6)) * 300);
      const y = 120 + hash01(i * 7 + Math.floor(now * 6)) * 480;
      const len = 30 + plane.speed * 0.25;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
      ctx.stroke();
    }
  }

  /** The thin glareshield along the bottom edge: a cockpit hint, not a wall. */
  function drawCockpitEdge() {
    const strip = ctx.createLinearGradient(0, FIELD.height - 52, 0, FIELD.height);
    strip.addColorStop(0, 'rgba(10, 8, 24, 0)');
    strip.addColorStop(1, 'rgba(10, 8, 24, 0.85)');
    ctx.fillStyle = strip;
    ctx.fillRect(0, FIELD.height - 52, FIELD.width, 52);
    ctx.fillStyle = 'rgba(10, 8, 24, 0.9)';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    ctx.lineTo(0, FIELD.height - 26);
    ctx.quadraticCurveTo(CX, FIELD.height - 46, FIELD.width, FIELD.height - 26);
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawTitle(world, best) {
    ctx.fillStyle = 'rgba(8, 6, 22, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ringGold;
    ctx.font = '800 64px ' + FONT;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 18;
    ctx.fillText('SENKU AIR RUN', CX, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 30px ' + FONT;
    ctx.fillText('— RING RUNNER —', CX, 236);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 19px ' + FONT;
    ctx.fillText('Take off at dusk. Thread five gold rings over the islands.', CX, 290);
    ctx.fillText('Bring her home to the runway before the fuel runs out.', CX, 318);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 17px ' + FONT;
    ctx.fillText('W / S throttle      A / D bank & turn      ↑ / ↓ pitch      SPACE flare & brake', CX, 380);
    ctx.fillText('P pause      M mute      Click the button or press SPACE to fly', CX, 408);
    // The start button (its rectangle matches input.js BUTTONS.start).
    ctx.fillStyle = PALETTE.ringGold;
    ctx.beginPath();
    ctx.roundRect(490, 520, 300, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#1c1440';
    ctx.font = '800 26px ' + FONT;
    ctx.fillText('START FLYING', CX, 561);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '600 17px ' + FONT;
      ctx.fillText(`Best score: ${best.toLocaleString('en-US')} pts`, CX, 620);
    }
  }

  function drawOver(world, best) {
    ctx.fillStyle = 'rgba(8, 6, 22, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    const landed = world.phase === 'landed';
    ctx.fillStyle = landed ? PALETTE.good : PALETTE.warn;
    ctx.font = '800 52px ' + FONT;
    ctx.fillText(landed ? 'MISSION COMPLETE' : 'SORTIE OVER', CX, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '400 22px ' + FONT;
    ctx.fillText(landed ? 'All five rings, and a landing to be proud of.' : world.crashReason, CX, 260);
    ctx.font = '700 30px ' + FONT;
    ctx.fillText(`Score ${world.score.toLocaleString('en-US')} pts   ·   Rings ${world.ringsPassed}/5   ·   Time ${Math.floor(world.time)}s`, CX, 320);
    if (world.score > best) {
      ctx.fillStyle = PALETTE.ringGold;
      ctx.font = '700 22px ' + FONT;
      ctx.fillText('NEW BEST!', CX, 360);
    }
    ctx.fillStyle = PALETTE.ringGold;
    ctx.beginPath();
    ctx.roundRect(490, 520, 300, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#1c1440';
    ctx.font = '800 26px ' + FONT;
    ctx.fillText('FLY AGAIN', CX, 561);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 6, 22, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 48px ' + FONT;
    ctx.fillText('PAUSED', CX, 330);
    ctx.font = '400 20px ' + FONT;
    ctx.fillText('Press P or SPACE to keep flying', CX, 372);
  }

  return {
    draw(world, screen, best) {
      const plane = world.plane;
      const now = world.time;
      const forward = headingVector(plane.heading);
      const camera = {
        x: plane.x,
        z: plane.z,
        alt: plane.alt,
        fx: forward.x,
        fz: forward.z,
        rx: Math.cos((plane.heading * Math.PI) / 180),
        rz: Math.sin((plane.heading * Math.PI) / 180),
        horizonY: 348 + plane.pitch * 2.4,
      };
      ctx.save();
      // The world rolls gently against the bank; the plane stays put.
      ctx.translate(CX, 360);
      ctx.rotate((-plane.bank * 0.22 * Math.PI) / 180);
      ctx.translate(-CX, -360);
      drawSky(camera, plane);
      drawSea(camera);
      // Far to near, so nearer land paints over farther land.
      const drawables = [];
      for (const island of world.terrain.islands) {
        drawables.push({ dist: Math.hypot(island.x - plane.x, island.z - plane.z), draw: () => drawIsland(camera, island) });
      }
      for (const peak of world.terrain.peaks) {
        drawables.push({ dist: Math.hypot(peak.x - plane.x, peak.z - plane.z), draw: () => drawPeak(camera, peak) });
      }
      drawables.push({ dist: Math.hypot(-1300 - plane.x, plane.z), draw: () => drawRunway(camera) });
      for (const ring of world.terrain.rings) {
        drawables.push({ dist: Math.hypot(ring.x - plane.x, ring.z - plane.z), draw: () => drawRing(camera, ring, now) });
      }
      drawables.sort((a, b) => b.dist - a.dist);
      for (const item of drawables) item.draw();
      // Haze hugging the horizon, so distant land melts into the dusk.
      const haze = ctx.createLinearGradient(0, camera.horizonY - 60, 0, camera.horizonY + 30);
      haze.addColorStop(0, 'rgba(255, 170, 90, 0)');
      haze.addColorStop(1, 'rgba(255, 170, 90, 0.16)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, camera.horizonY - 60, FIELD.width, 90);
      ctx.restore();

      if (plane.airborne) drawPlaneShadow(plane);
      drawSpeedLines(plane, now);
      drawPlane(plane, now);
      drawCockpitEdge();

      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, world, screen);
      if (screen === SCREEN_TITLE) drawTitle(world, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(world, best);
    },
  };
}
