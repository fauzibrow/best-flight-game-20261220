// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the archipelago. ?shot=cover|rings|lowpass|landing (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CRASH, EVENT_LANDED, EVENT_LIFTOFF, EVENT_OVER, EVENT_RING, resetWorld, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each ring.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Flying. Take off, thread five rings, land on the runway.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    announce(world.phase === 'landed'
      ? `Mission complete. Score ${world.score}.`
      : `Sortie over: ${world.crashReason} Score ${world.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (input.clickedButton(screen === SCREEN_OVER ? 'restart' : 'start')
      && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (input.clickedAnywhere() && screen === SCREEN_TITLE) {
      audio.unlock();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title idles over the runway, engine off, dusk doing the work.
      return;
    }
    const events = stepWorld(world, input.controls(), STEP);
    if (events & EVENT_RING) {
      audio.ringChime();
      announce(`Ring ${world.ringsPassed} of 5. Score ${world.score}.`);
    }
    if (events & EVENT_LIFTOFF) audio.liftoff();
    if (events & EVENT_LANDED) audio.landingThud(!world.landedSoft);
    if (events & EVENT_CRASH) audio.landingThud(true);
    if (events & EVENT_OVER) endGame();
    if (world.stallWarning) audio.stallWarning(world.time);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.engine(world.plane.throttle, world.plane.speed);
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Senku Air Run. Press Space or click Start Flying.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
