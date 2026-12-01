// Tiny WebAudio sound effects, synthesised live: no audio files, no network. The context is
// created lazily on the first user gesture (browser autoplay rules), and every effect is a
// short oscillator blip whose pitch says what happened. Silent when WebAudio is unavailable.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
    return true;
  }

  function blip(freqFrom, freqTo, seconds, type, gain) {
    if (!context || !master) return;
    const t = context.currentTime;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(env);
    env.connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  return {
    /** Call from a keydown or pointerdown handler so the browser allows sound. */
    unlock() {
      ensure();
    },
    shoot() { blip(880, 420, 0.07, 'square', 0.25); },
    kill() { blip(300, 60, 0.18, 'sawtooth', 0.5); },
    core(combo) { blip(620 + combo * 60, 990 + combo * 60, 0.1, 'sine', 0.5); },
    hit() { blip(180, 50, 0.3, 'sawtooth', 0.7); },
    shield() { blip(440, 1320, 0.22, 'triangle', 0.5); },
    wave() { blip(392, 784, 0.28, 'triangle', 0.5); },
    over() { blip(392, 55, 0.8, 'sawtooth', 0.6); },
  };
}
