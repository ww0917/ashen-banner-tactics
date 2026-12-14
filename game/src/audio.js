// Procedural WebAudio: soft UI ticks, steel, bowstrings, ember magic and a
// low war-drum for the phase banners. No audio files, no network — every
// sound is synthesised, and the whole module stays silent until the first
// click or keypress (browser autoplay rules).

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.08, delay = 0 }) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + dur);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise({ dur = 0.18, gain = 0.06, delay = 0, low = 400, high = 2400 }) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime((low + high) / 2, t);
  filter.frequency.exponentialRampToValueAtTime(low, t + dur);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  select() { tone({ freq: 660, end: 880, type: 'triangle', dur: 0.09, gain: 0.045 }); },
  move() { noise({ dur: 0.14, gain: 0.03, low: 300, high: 900 }); },
  step() { tone({ freq: 180, end: 120, type: 'sine', dur: 0.06, gain: 0.025 }); },
  sword() {
    noise({ dur: 0.16, gain: 0.09, low: 1400, high: 5200 });
    tone({ freq: 1240, end: 420, type: 'square', dur: 0.12, gain: 0.025 });
  },
  bow() {
    tone({ freq: 320, end: 90, type: 'triangle', dur: 0.14, gain: 0.06 });
    noise({ dur: 0.2, gain: 0.045, low: 900, high: 3600, delay: 0.03 });
  },
  magic() {
    tone({ freq: 520, end: 1560, type: 'sine', dur: 0.32, gain: 0.06 });
    tone({ freq: 780, end: 2080, type: 'triangle', dur: 0.3, gain: 0.035, delay: 0.05 });
    noise({ dur: 0.3, gain: 0.04, low: 600, high: 3000, delay: 0.08 });
  },
  heal() {
    [523, 659, 784].forEach((f, i) =>
      tone({ freq: f, type: 'sine', dur: 0.34, gain: 0.05, delay: i * 0.09 }));
  },
  hurt() { tone({ freq: 220, end: 110, type: 'sawtooth', dur: 0.16, gain: 0.05 }); },
  miss() { noise({ dur: 0.12, gain: 0.035, low: 1800, high: 4800 }); },
  fall() {
    tone({ freq: 392, end: 98, type: 'triangle', dur: 0.55, gain: 0.07 });
    noise({ dur: 0.4, gain: 0.05, low: 200, high: 800, delay: 0.05 });
  },
  drum(enemy = false) {
    tone({ freq: enemy ? 82 : 98, end: 49, type: 'sine', dur: 0.5, gain: 0.16 });
    tone({ freq: enemy ? 82 : 98, end: 49, type: 'sine', dur: 0.5, gain: 0.12, delay: 0.22 });
    tone({ freq: enemy ? 311 : 392, type: 'triangle', dur: 0.4, gain: 0.04, delay: 0.1 });
  },
  victory() {
    [392, 523, 659, 784, 1046].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.06, delay: i * 0.13 }));
  },
  defeat() {
    [392, 370, 349, 262].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.06, delay: i * 0.18 }));
  },
  error() { tone({ freq: 196, end: 147, type: 'square', dur: 0.12, gain: 0.035 }); },
};
