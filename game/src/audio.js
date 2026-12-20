// Sound, synthesized live with WebAudio: no audio files, no network, just
// oscillators. The engine hum follows the throttle, a chime rings for each
// gold ring, a beeper warns of a stall, and a low thud marks a touchdown.
// Audio only starts after the player's first gesture, as browsers require.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let stallBeepTimer = 0;

  /** Build the graph on the first user gesture; safe to call any time. */
  function ensureContext() {
    if (context) return true;
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, seconds, type, gainValue, when) {
    if (!context || muted) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type ?? 'sine';
      osc.frequency.value = frequency;
      const start = context.currentTime + (when ?? 0);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(gainValue ?? 0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.05);
    } catch {
      // Audio is decoration: a failure here never stops the game.
    }
  }

  return {
    /** Call from any key or click handler: unlocks audio for the session. */
    unlock() {
      if (ensureContext() && context.state === 'suspended') context.resume().catch(() => {});
    },

    /** Every frame: engine pitch and loudness follow throttle and speed. */
    engine(throttle, speed) {
      if (!context || muted || !engineGain) return;
      try {
        engineOsc.frequency.value = 48 + throttle * 70 + speed * 0.25;
        engineGain.gain.value = 0.015 + throttle * 0.05 + (speed > 1 ? 0.01 : 0);
      } catch {
        // Ignore audio glitches.
      }
    },

    /** Two bright notes when the plane threads a ring. */
    ringChime() {
      tone(880, 0.35, 'sine', 0.14);
      tone(1318, 0.5, 'sine', 0.12, 0.09);
    },

    /** A short beep while stalled, at most twice a second. */
    stallWarning(now) {
      if (!context || muted) return;
      if (now - stallBeepTimer < 0.5) return;
      stallBeepTimer = now;
      tone(220, 0.18, 'square', 0.05);
    },

    /** A low thud for a touchdown, soft or hard. */
    landingThud(hard) {
      tone(hard ? 70 : 95, 0.3, 'sine', hard ? 0.3 : 0.18);
    },

    /** A rising whoosh when the wheels leave the ground. */
    liftoff() {
      tone(330, 0.4, 'triangle', 0.1);
      tone(495, 0.5, 'triangle', 0.08, 0.1);
    },

    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
    },

    isMuted() {
      return muted;
    },
  };
}
