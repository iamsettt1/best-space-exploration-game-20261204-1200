// audio.js — WebAudio synth only: a low engine hum while thrusting, a scan ping,
// a discovery chime. Everything is guarded so the game never breaks when audio is
// unavailable (headless browsers, muted tabs, no AudioContext).

export function createAudio() {
  return { ctx: null, humOsc: null, humGain: null, muted: false, ready: false };
}

export function ensureAudio(audio) {
  if (audio.ready || audio.muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.ready = true;
  } catch {
    audio.ctx = null;
  }
}

function tone(audio, freq, duration, type, volume, when = 0) {
  if (!audio.ready || audio.muted || !audio.ctx) return;
  try {
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  } catch {
    // Sound is garnish; a failure here must never touch the game.
  }
}

export function playScanPing(audio) {
  tone(audio, 880, 0.5, 'sine', 0.12);
  tone(audio, 1320, 0.4, 'sine', 0.07, 0.08);
}

export function playDiscoveryChime(audio) {
  tone(audio, 523.25, 0.6, 'triangle', 0.14);
  tone(audio, 659.25, 0.6, 'triangle', 0.14, 0.12);
  tone(audio, 783.99, 0.9, 'triangle', 0.14, 0.24);
}

export function playThud(audio) {
  tone(audio, 90, 0.25, 'square', 0.1);
}

export function setEngineHum(audio, on) {
  if (!audio.ready || audio.muted || !audio.ctx) return;
  try {
    if (on && !audio.humOsc) {
      audio.humOsc = audio.ctx.createOscillator();
      audio.humGain = audio.ctx.createGain();
      audio.humOsc.type = 'sawtooth';
      audio.humOsc.frequency.setValueAtTime(55, audio.ctx.currentTime);
      audio.humGain.gain.setValueAtTime(0.03, audio.ctx.currentTime);
      audio.humOsc.connect(audio.humGain);
      audio.humGain.connect(audio.ctx.destination);
      audio.humOsc.start();
    } else if (!on && audio.humOsc) {
      audio.humOsc.stop();
      audio.humOsc.disconnect();
      audio.humGain.disconnect();
      audio.humOsc = null;
      audio.humGain = null;
    }
  } catch {
    audio.humOsc = null;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted) setEngineHum(audio, false);
  return audio.muted;
}
