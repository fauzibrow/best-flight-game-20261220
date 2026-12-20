// Keyboard and mouse input for SENKU AIR RUN.
// W/S throttle, A/D or arrows bank and turn, up/down pitch, Space flare and
// brake, P pause, M mute. Mouse clicks the menu buttons. The game reads a
// fresh control snapshot every fixed step; actions (confirm, pause, mute)
// are consumed once, so holding a key never double-fires them.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** The rectangle of the on-screen button the mouse can click, in logical pixels. */
const BUTTONS = {
  start: { x: 490, y: 520, w: 300, h: 64 },
  restart: { x: 490, y: 520, w: 300, h: 64 },
};

function keyAction(code) {
  if (code === 'Space' || code === 'Enter') return ACTION_CONFIRM;
  if (code === 'KeyP') return ACTION_PAUSE;
  if (code === 'KeyM') return ACTION_MUTE;
  return 0;
}

export function createInput(canvas) {
  const held = new Set();
  let queuedActions = 0;
  let mouse = { x: -1, y: -1, clicked: false };

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    queuedActions |= keyAction(event.code);
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
      clicked: true,
    };
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);

  function buttonAt(x, y, button) {
    return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
  }

  return {
    /** Throttle, bank and pitch the pilot is asking for this step, each -1..1. */
    controls() {
      // W/S nudge the throttle lever up and down; it stays where it is left.
      const throttle = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
      const bank = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0)
        - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
      const pitch = (held.has('ArrowUp') ? 1 : 0) - (held.has('ArrowDown') ? 1 : 0);
      const flare = held.has('Space');
      return { throttle, bank, pitch, flare };
    },

    /** One-shot actions since the last call (confirm, pause, mute). */
    takeActions() {
      const actions = queuedActions;
      queuedActions = 0;
      return actions;
    },

    /** True once when the mouse clicked inside the named menu button. */
    clickedButton(name) {
      if (!mouse.clicked) return false;
      const hit = buttonAt(mouse.x, mouse.y, BUTTONS[name]);
      mouse.clicked = false;
      return hit;
    },

    /** True once when the mouse clicked anywhere on the canvas. */
    clickedAnywhere() {
      const hit = mouse.clicked;
      mouse.clicked = false;
      return hit;
    },

    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('blur', onBlur);
    },
  };
}
