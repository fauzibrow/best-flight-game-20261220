// The heads-up display: altitude, airspeed, heading compass, throttle and
// fuel gauges, mission timer, ring counter and the messages the pilot reads.
// Everything is drawn on the canvas, so the instruments are in the
// screenshots exactly as the player sees them.

import { FIELD, PALETTE, RING_COUNT } from './config.js';
import { currentTarget, fuelSecondsLeft, targetBearing } from './world.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, size, color) {
  ctx.fillStyle = color ?? PALETTE.muted;
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size, color) {
  ctx.fillStyle = color ?? PALETTE.text;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** Format seconds as M:SS. */
function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** The heading tape across the top: N/E/S/W ticks with the current heading centred. */
export function drawCompass(ctx, heading, targetBearingDeg) {
  const cx = FIELD.width / 2;
  const y = 26;
  panel(ctx, cx - 210, 8, 420, 56);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 210, 8, 420, 56);
  ctx.clip();
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let offset = -180; offset <= 180; offset += 15) {
    const h = (Math.round(heading) + offset + 360) % 360;
    const x = cx + offset * 2.4;
    const isCardinal = h % 45 === 0;
    ctx.strokeStyle = isCardinal ? PALETTE.text : PALETTE.muted;
    ctx.lineWidth = isCardinal ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y + (isCardinal ? 18 : 13));
    ctx.stroke();
    if (isCardinal) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(points[Math.round(h / 45) % 8], x, y + 32);
    }
  }
  ctx.restore();
  // The target bearing diamond and the current heading readout.
  const targetX = cx + (((targetBearingDeg - heading + 540) % 360) - 180) * 2.4;
  if (Math.abs(targetX - cx) < 205) {
    ctx.fillStyle = PALETTE.ringGold;
    ctx.beginPath();
    ctx.moveTo(targetX, 10);
    ctx.lineTo(targetX + 6, 18);
    ctx.lineTo(targetX - 6, 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(heading)).padStart(3, '0')}°`, cx, 74);
}

/** The small artificial horizon: a lit instrument that really flies. */
export function drawArtificialHorizon(ctx, plane, x, y, radius) {
  ctx.save();
  panel(ctx, x - radius - 8, y - radius - 8, radius * 2 + 16, radius * 2 + 16);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate((-plane.bank * Math.PI) / 180);
  const pitchOffset = Math.max(-radius, Math.min(radius, plane.pitch * 1.2));
  ctx.translate(0, pitchOffset);
  ctx.fillStyle = '#2a4a7a';
  ctx.fillRect(-radius, -radius * 2, radius * 2, radius * 2);
  ctx.fillStyle = '#c65a3c';
  ctx.fillRect(-radius, 0, radius * 2, radius * 2);
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.lineTo(radius, 0);
  ctx.stroke();
  ctx.restore();
  // Fixed wings: the plane symbol stays level while the world rolls.
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PALETTE.ringGold;
  ctx.fillRect(-radius * 0.7, -2, radius * 0.45, 4);
  ctx.fillRect(radius * 0.25, -2, radius * 0.45, 4);
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The full HUD over a playing frame. */
export function drawHud(ctx, world, screen) {
  const plane = world.plane;
  const target = currentTarget(world);

  // Top-left: altitude and airspeed, the two numbers a pilot never stops reading.
  panel(ctx, 16, 8, 190, 124);
  label(ctx, 'ALTITUDE', 30, 30, 12);
  value(ctx, `${Math.round(plane.alt).toLocaleString('en-US')} ft`, 30, 56, 24, plane.alt < 220 && plane.airborne ? PALETTE.warn : PALETTE.text);
  label(ctx, 'AIRSPEED', 30, 78, 12);
  value(ctx, `${Math.round(plane.speed)} kt`, 30, 104, 24, plane.stalled ? PALETTE.warn : PALETTE.text);
  label(ctx, plane.stalled ? 'STALL!' : `V/S ${plane.vspeed >= 0 ? '+' : ''}${Math.round(plane.vspeed * 60)} fpm`, 30, 124, 11, plane.stalled ? PALETTE.warn : PALETTE.muted);

  drawCompass(ctx, plane.heading, targetBearing(world));

  // Top-right: throttle bar, fuel gauge, mission timer.
  const rx = FIELD.width - 266;
  panel(ctx, rx, 8, 250, 112);
  label(ctx, 'THROTTLE', rx + 14, 30, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(rx + 14, 38, 222, 10);
  ctx.fillStyle = plane.throttle > 0.85 ? PALETTE.warn : PALETTE.good;
  ctx.fillRect(rx + 14, 38, 222 * plane.throttle, 10);
  label(ctx, 'FUEL', rx + 14, 64, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(rx + 14, 72, 222, 10);
  ctx.fillStyle = plane.fuel < 20 ? PALETTE.warn : PALETTE.ringGold;
  ctx.fillRect(rx + 14, 72, 222 * (plane.fuel / 100), 10);
  label(ctx, `FUEL ${Math.round(plane.fuel)}%  ·  MISSION ${formatTime(world.time)}  ·  ~${formatTime(fuelSecondsLeft(world))} LEFT`, rx + 14, 102, 11, plane.fuel < 20 ? PALETTE.warn : PALETTE.muted);

  // Bottom-left: rings, score, and where to go next.
  panel(ctx, 16, FIELD.height - 96, 250, 80);
  label(ctx, `RINGS  ${world.ringsPassed}/${RING_COUNT}`, 30, FIELD.height - 66, 13, PALETTE.ringGold);
  value(ctx, `${world.score.toLocaleString('en-US')} pts`, 30, FIELD.height - 38, 22);
  label(ctx, `NEXT: ${target.label}`, 30, FIELD.height - 20, 12);

  // Bottom-right: the artificial horizon, always lit.
  drawArtificialHorizon(ctx, plane, FIELD.width - 76, FIELD.height - 64, 34);

  // The centre message, fading out over its timer.
  if (world.messageTimer > 0 && world.message) {
    const alpha = Math.min(1, world.messageTimer / 0.8);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = world.messageKind === 'bad' ? PALETTE.warn : world.messageKind === 'good' ? PALETTE.good : PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.fillText(world.message, FIELD.width / 2, 150);
    ctx.restore();
  }

  // Flashing warnings the pilot cannot miss.
  if (world.stallWarning && Math.floor(world.time * 4) % 2 === 0) {
    ctx.fillStyle = PALETTE.warn;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — NOSE DOWN, THROTTLE UP', FIELD.width / 2, 200);
  }
  if (world.phase === 'return' && plane.airborne) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('ALL RINGS DONE — LAND ON THE RUNWAY', FIELD.width / 2, 120);
  }
  if (!plane.airborne && world.phase === 'taxi' && screen === 'play') {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HOLD W FOR THROTTLE — ROTATE AT 72 KT, PULL UP WITH ↑', FIELD.width / 2, 190);
  }
}
