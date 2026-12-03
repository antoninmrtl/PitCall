// Sons synthétisés (WebAudio), aucun fichier.
import { loadMuted, saveMuted } from './storage.js';

let ctx = null, master = null, engine = null, muted = loadMuted();
const VOL = 0.45;

/** À appeler dans un geste du joueur (iOS n'autorise le son qu'après un toucher). */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : VOL; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}
export const isMuted = () => muted;
export function setMuted(on) { muted = on; saveMuted(on); if (master) master.gain.value = on ? 0 : VOL; }

function blip(freq, { type = 'sine', dur = 0.16, vol = 0.3, bend = 1, delay = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * bend), t + dur * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

/** Bruit filtré (souffle) : pour l'attaque. */
function whoosh(dur = 0.45, from = 400, to = 2400, vol = 0.25) {
  if (!ctx) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(t);
}

export const lightBeep = () => blip(440, { type: 'square', vol: 0.12, dur: 0.18 });
export const goBeep = () => blip(880, { type: 'square', vol: 0.15, dur: 0.45 });
export const attackSound = () => { whoosh(0.5, 300, 2600, 0.3); blip(180, { type: 'sawtooth', vol: 0.06, dur: 0.4, bend: 2.2 }); };
export const defendSound = () => { blip(330, { type: 'triangle', vol: 0.16, dur: 0.25, bend: 0.8 }); blip(495, { type: 'triangle', vol: 0.1, dur: 0.3, delay: 0.05 }); };
export const passSound = () => { [0, 4, 7].forEach((s, i) => blip(660 * 2 ** (s / 12), { type: 'triangle', vol: 0.14, dur: 0.18, delay: i * 0.06 })); };
export const lostSound = () => blip(260, { type: 'sawtooth', vol: 0.08, dur: 0.35, bend: 0.6 });
export const denySound = () => blip(140, { type: 'square', vol: 0.06, dur: 0.12 });
export const coinSound = () => { blip(988, { vol: 0.12, dur: 0.1 }); blip(1319, { vol: 0.12, dur: 0.25, delay: 0.08 }); };
export function fanfare(win) {
  const notes = win ? [0, 4, 7, 12, 7, 12] : [0, 4, 7];
  notes.forEach((s, i) => blip(523 * 2 ** (s / 12), { type: 'triangle', vol: 0.16, dur: 0.3, delay: i * 0.13 }));
}

/** Moteur : un ronron dont la hauteur suit la vitesse (0 = coupé). */
export function setEngine(level) {
  if (!ctx) return;
  if (!engine) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = 12; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start();
    engine = { o, o2, g };
  }
  const t = ctx.currentTime;
  engine.g.gain.setTargetAtTime(level > 0 ? 0.035 : 0, t, 0.15);
  engine.o.frequency.setTargetAtTime(60 + 70 * level, t, 0.1);
  engine.o2.frequency.setTargetAtTime(60 + 70 * level, t, 0.1);
}
