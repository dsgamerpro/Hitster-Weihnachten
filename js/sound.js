// Toneffekte: Rascheln, Nadelknistern, Trommelwirbel. Alles entsteht direkt im Browser (Web Audio),
// es gibt keine Tondateien. Hier stehen die Töne, die zu jedem Design passen. Eigene Klänge (Auspacken, Richtig,
// Weiter, Start, Siegerehrung) bringt das Design mit und darf auch alle anderen ersetzen.
//
// Die Musik läuft im Player von Spotify und bleibt davon unberührt: Dieses Modul fasst weder den Player
// noch die Audio-Einstellungen des Handys an. Klappt etwas nicht, bleibt es einfach still.

import { skinSound } from './skin.js?v=22';
import { animate, fx } from './ui.js?v=22';

let ctx = null;
let kit = null;
let on = true;

const LATE = 400; // ms: Kam der Ton so spät erst in Gang, passt er nicht mehr zum Bild

// ---------------------------------------------------------------- Bausteine

/** Werkzeuge zum Klangbauen. c: AudioContext (oder OfflineAudioContext), t: Startzeit in Sekunden */
export function makeKit(c) {
  // Fallen mehrere Töne zusammen, werden die Spitzen weich gekappt statt zu knacken.
  // (Ein Kompressor würde den ersten Ton verschlucken, weil er sich erst einschwingt.)
  const out = c.createWaveShaper();
  out.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = (i - 512) / 512; const a = Math.abs(x); return Math.sign(x) * (a < 0.5 ? a : 0.5 + 0.35 * Math.tanh((a - 0.5) / 0.35)); });
  out.connect(c.destination);

  const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** Lautstärke-Verlauf: schnell da, weich weg. hold: so lange bleibt der Ton voll stehen (0 bis 1, Anteil der Dauer) */
  const fade = (t, dur, gain, attack, hold = 0) => {
    const g = c.createGain();
    g.gain.value = 0.0001; // sonst ist der Regler bis zum ersten Punkt ganz offen, und es knackt am Anfang
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    if (hold) g.gain.setValueAtTime(gain, Math.max(t + attack, t + dur * hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    return g;
  };
  const run = (src, t, dur) => { src.start(t); src.stop(t + dur + 0.02); };

  /** Ton, auf Wunsch gleitend (to), gedämpft (cut, gleitend bis cutTo, q: wie spitz), gehalten (hold) und bebend (vib: Stärke in Hz, rate: Tempo) */
  const tone = (t, freq, dur, { type = 'sine', gain = 0.2, attack = 0.004, to = freq, cut = 0, cutTo = cut, q = 1, vib = 0, rate = 6, hold = 0 } = {}) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib) wave(t, dur, rate, vib, o.frequency);
    const g = fade(t, dur, gain, attack, hold);
    if (cut) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(cut, t);
      if (cutTo !== cut) f.frequency.exponentialRampToValueAtTime(cutTo, t + dur);
      o.connect(f).connect(g);
    } else o.connect(g);
    run(o, t, dur);
  };

  /** Schwingung, die einen anderen Regler bewegt */
  const wave = (t, dur, freq, depth, param) => {
    const o = c.createOscillator();
    o.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = depth;
    o.connect(g).connect(param);
    run(o, t, dur);
    return g.gain;
  };

  /** Gezupft oder angeschlagen: Glas, E-Piano, Marimba. ratio: Klangfarbe, index: wie hell der Anschlag ist */
  const pluck = (t, freq, dur, { ratio = 2, index = 2, gain = 0.16, attack = 0.003, soft = 0.25 } = {}) => {
    const o = c.createOscillator();
    o.frequency.value = freq;
    const depth = wave(t, dur, freq * ratio, freq * index, o.frequency);
    depth.setValueAtTime(freq * index, t);
    depth.exponentialRampToValueAtTime(freq * index * 0.02 + 0.01, t + dur * soft);
    o.connect(fade(t, dur, gain, attack));
    run(o, t, dur);
  };

  /** Ein kleiner Hund bellt. pitch: höher als 1 klingt jünger, dur: Länge */
  const bark = (t, { pitch = 1, gain = 0.5, dur = 0.15 } = {}) => {
    // Stimme: springt hoch und fällt gleich wieder. Zwei Filter formen daraus das „Wa“
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(330 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(690 * pitch, t + dur * 0.28);
    o.frequency.exponentialRampToValueAtTime(300 * pitch, t + dur);
    wave(t, dur, 74, 46 * pitch, o.frequency); // etwas rau
    const voice = fade(t, dur, gain * 1.9, dur * 0.12, 0.48); // die Filter schlucken viel
    for (const [from, peak, to, q, vol] of [[620, 1250, 560, 3, 1], [1700, 2700, 1500, 4, 0.55]]) {
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(from * pitch, t);
      f.frequency.exponentialRampToValueAtTime(peak * pitch, t + dur * 0.32);
      f.frequency.exponentialRampToValueAtTime(to * pitch, t + dur);
      const v = c.createGain();
      v.gain.value = vol;
      o.connect(f).connect(v).connect(voice);
    }
    run(o, t, dur);
    hiss(t, dur * 0.7, { freq: 1500 * pitch, q: 0.8, gain: gain * 0.4, attack: 0.006, hold: 0.4 });
  };

  /** Winseln: dünn, hoch, zittrig */
  const whine = (t, { pitch = 1, gain = 0.1, dur = 0.5 } = {}) => {
    tone(t, 760 * pitch, dur * 0.4, { type: 'triangle', gain, to: 1240 * pitch, attack: 0.05, vib: 14, rate: 9, hold: 0.8 });
    tone(t + dur * 0.36, 1220 * pitch, dur * 0.64, { type: 'triangle', gain, to: 640 * pitch, attack: 0.03, vib: 20, rate: 8, hold: 0.5 });
  };

  /** Schnuppern: n kurze Atemzüge */
  const sniff = (t, n = 3, gain = 0.3) => {
    for (let i = 0; i < n; i++) hiss(t + i * 0.11, 0.085, { freq: 1500, to: 3600, q: 1.6, gain: gain * (0.75 + 0.25 * (i % 2)), attack: 0.03, hold: 0.5 });
  };

  /** Rauschen durch einen Filter: Papier, Besen, Schellen */
  const hiss = (t, dur, { type = 'bandpass', freq = 2000, to = freq, q = 1, gain = 0.1, attack = 0.004, hold = 0 } = {}) => {
    const s = c.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(f).connect(fade(t, dur, gain, attack, hold));
    s.start(t, Math.random() * 0.9);
    s.stop(t + dur + 0.02);
  };

  /** Glockenspiel: Grundton und die schiefen Obertöne einer kleinen Glocke */
  const bell = (t, freq, gain = 0.16, dur = 1.1) => {
    for (const [mul, vol, len] of [[1, 1, 1], [2.76, 0.42, 0.5], [5.4, 0.18, 0.25]]) tone(t, freq * mul, dur * len, { gain: gain * vol, attack: 0.002 });
  };

  /** Ein Schlag mit dem Schellenkranz */
  const sleigh = (t, gain = 0.07) => {
    hiss(t, 0.16, { type: 'highpass', freq: 7200, gain });
    for (const f of [5120, 6350, 7480]) tone(t, f, 0.18, { gain: gain * 0.22, attack: 0.002 });
  };

  return { tone, hiss, bell, sleigh, pluck, bark, whine, sniff };
}

const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Die Effekte

export const EFFECTS = {
  /** Das Maskottchen wird gestreichelt (nur in Designs, die eins haben) */
  pet({ bark }, t) { bark(t); },
  /** Jemand ist dazugekommen: zwei Töne nach oben */
  join({ tone }, t) { tone(t, 587, 0.16, { type: 'triangle', gain: 0.2 }); tone(t + 0.11, 880, 0.3, { type: 'triangle', gain: 0.2 }); },
  /** Knopf */
  tap({ tone, hiss }, t) {
    tone(t, 640, 0.07, { type: 'triangle', gain: 0.15, to: 430 });
    hiss(t, 0.02, { freq: 3400, gain: 0.05 });
  },
  /** Der Haufen wird ausgeteilt */
  deal({ hiss, tone }, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      hiss(t + i * 0.042, 0.07, { freq: rnd(1300, 2500), q: 0.8, gain: 0.3 });
      tone(t + i * 0.042, rnd(240, 320), 0.05, { gain: 0.12, to: 150 });
    }
  },
  /** Karte vom Haufen angehoben und wieder abgelegt */
  lift({ hiss }, t) { hiss(t, 0.1, { freq: 1100, to: 2800, gain: 0.34, attack: 0.03 }); },
  drop({ hiss, tone }, t) {
    tone(t, 250, 0.12, { gain: 0.26, to: 110 });
    hiss(t, 0.08, { freq: 950, gain: 0.24 });
  },
  /** Karte ausgesucht */
  pick({ tone, hiss }, t) {
    tone(t, 360, 0.14, { type: 'triangle', gain: 0.18, to: 820 });
    hiss(t, 0.1, { freq: 1800, gain: 0.18 });
  },
  /** Schütteln: Was ist wohl drin? */
  rattle({ hiss, tone }, t) {
    for (let i = 0; i < 5; i++) {
      hiss(t + i * 0.07, 0.05, { freq: rnd(1500, 2400), q: 2, gain: 0.42 });
      tone(t + i * 0.07, rnd(280, 380), 0.05, { gain: 0.12, to: 190 });
    }
  },
  /** Platte gleitet aus der Hülle */
  slide({ hiss }, t) { hiss(t, 0.5, { freq: 420, to: 2200, q: 0.8, gain: 0.45, attack: 0.22 }); },
  /** Nadel setzt auf, es knistert kurz */
  needle({ tone, hiss }, t) {
    tone(t, 150, 0.16, { gain: 0.32, to: 70 });
    hiss(t, 0.5, { type: 'highpass', freq: 3000, gain: 0.014, attack: 0.05 });
    for (let i = 0; i < 11; i++) hiss(t + rnd(0.03, 0.5), 0.008, { freq: rnd(1800, 4200), gain: rnd(0.08, 0.26), attack: 0.001 });
  },
  /** Lücke gewählt: Holzklötzchen, weiter unten in der Zeitleiste etwas höher */
  slot({ tone, hiss }, t, i = 0) {
    tone(t, 560 + Math.min(i, 14) * 34, 0.08, { gain: 0.24, attack: 0.002 });
    hiss(t, 0.02, { freq: 2600, gain: 0.08 });
  },
  /** Trommelwirbel, eine knappe Sekunde lang */
  roll({ hiss, tone }, t) {
    for (let x = 0, i = 0; x < 1.02; x += 0.034, i++) {
      const loud = 0.14 + 0.4 * (x / 1.02) ** 2;
      hiss(t + x, 0.06, { freq: i % 2 ? 1500 : 1900, q: 0.5, gain: loud });
      tone(t + x, i % 2 ? 225 : 250, 0.05, { gain: loud * 0.4, to: 160 });
    }
  },
  /** Falsch: zwei müde Posaunentöne */
  wrong({ tone }, t) {
    tone(t, 311, 0.3, { type: 'sawtooth', gain: 0.24, to: 290, cut: 1300, attack: 0.03 });
    tone(t + 0.3, 262, 0.62, { type: 'sawtooth', gain: 0.24, to: 205, cut: 1100, attack: 0.03 });
  },
  /** Weiß ich nicht */
  pass({ bell }, t) {
    bell(t, 784, 0.13, 0.7);
    bell(t + 0.15, 587, 0.13, 1);
  },
  /** Zeit um: ein Wecker */
  timeup({ bell }, t) { for (let i = 0; i < 9; i++) bell(t + i * 0.065, i % 2 ? 1661 : 1397, 0.12, 0.28); },
  /** Neues Design freigespielt: Wirbel, dann Fanfare und Goldregen. Klingt in jedem Design gleich */
  unlock({ tone, hiss, pluck, bark }, t) {
    for (let x = 0, i = 0; x < 1.1; x += 0.05, i++) tone(t + x, i % 2 ? 104 : 98, 0.12, { gain: 0.08 + 0.28 * (x / 1.1) ** 2, to: 76, attack: 0.003 });
    hiss(t, 1.15, { type: 'highpass', freq: 4800, gain: 0.12, attack: 1.08 });
    const go = t + 1.15;
    const chord = (at, notes, dur) => notes.forEach((f) => { for (const d of [0.997, 1.004]) tone(at, f * d, dur, { type: 'sawtooth', gain: 0.045, cut: 3000, cutTo: 1300, attack: 0.02, hold: 0.55 }); });
    chord(go, [392, 587.3, 784], 0.16);
    chord(go + 0.18, [392, 587.3, 784], 0.16);
    chord(go + 0.36, [293.7, 440, 587.3, 740, 1174.7], 1.1);
    for (const at of [go, go + 0.36]) { tone(at, 110, 0.4, { gain: 0.36, to: 72, attack: 0.003 }); hiss(at, 0.9, { type: 'highpass', freq: 5600, gain: 0.07 }); }
    for (let i = 0; i < 18; i++) pluck(go + 0.4 + i * 0.055, 1174.7 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12) * (i > 9 ? 2 : 1), 0.4, { ratio: 2.76, index: 0.6, gain: 0.055 });
    bark(go + 1.35, { pitch: 1, gain: 0.42, dur: 0.16 });
    bark(go + 1.58, { pitch: 1.08, gain: 0.42, dur: 0.16 });
  },
  /** Die letzten Sekunden */
  clock({ tone, hiss }, t, left = 1) {
    tone(t, left % 2 ? 1050 : 840, 0.05, { gain: 0.22, attack: 0.002 });
    hiss(t, 0.015, { freq: 3600, gain: 0.09 });
  },
};

// ---------------------------------------------------------------- Abspielen

/** Handys geben den Ton nur nach einem Tipp frei. Das erste Mal läuft deshalb immer in einem Tipp. */
function open() {
  if (ctx) return ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  ctx = new Ctx();
  kit = makeKit(ctx);
  return ctx;
}

/** Effekt abspielen, z. B. sound('right'). Hat das Design einen eigenen, dann den. Statt des Namens geht auch eine Funktion. Fehler bleiben still: Ein Geräusch darf das Spiel nie aufhalten. */
export function sound(name, ...args) {
  if (!on || document.visibilityState !== 'visible') return;
  try {
    const c = open();
    if (!c) return;
    const go = () => { if (c === ctx) (typeof name === 'function' ? name : skinSound(name) || EFFECTS[name])(kit, c.currentTime + 0.01, ...args); };
    if (c.state === 'running') { go(); return; }
    const asked = performance.now();
    c.resume().then(() => { if (performance.now() - asked < LATE) go(); }, () => {});
  } catch { /* dann eben ohne Ton */ }
}

/** Kann es sofort klingen? iPhones geben den Ton nach dem Start erst frei, wenn der Finger zum ersten Mal wieder oben ist. */
export const soundReady = () => !on || (!!ctx && ctx.state === 'running');

export function setSound(v) {
  on = !!v;
  if (!on) close();
}

/** Der offene Tonausgang kostet Strom, auch wenn nichts zu hören ist. Beim nächsten Effekt geht er von selbst wieder an. */
export function restSound() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }

function close() {
  if (!ctx) return;
  ctx.close().catch(() => {});
  ctx = null;
  kit = null;
}

// Nach einem App-Wechsel ist der alte Ausgang auf iPhones oft stumm: beim nächsten Tipp neu anlegen
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') close(); });

/** Knöpfe klicken von selbst. data-sound am Knopf wählt einen anderen Effekt, „none“ heißt: Der Knopf meldet sich selbst. */
export function initSound() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, label.opt, .switch');
    if (!b || b.disabled || (b.tagName === 'LABEL' && e.target.tagName !== 'INPUT')) return; // ein Tipp auf die Beschriftung klickt zweimal
    const name = b.dataset.sound || 'tap';
    if (name !== 'none') sound(name);
  });
  // Maskottchen streicheln
  document.addEventListener('click', (e) => {
    if (!e.target.matches('.buddy.pet')) return;
    sound('pet');
    fx('pet', e.target);
    const foil = e.target.nextElementSibling; // die Holo-Folie muss genau mitgehen
    for (const x of [e.target, foil && foil.matches('.foil') && foil]) if (x) animate(x, [0, -7, 6, -4, 2, 0].map((r, i) => ({ transform: `rotate(${r}deg) scale(${i && i < 5 ? 1.05 : 1})` })), { duration: 520, easing: 'ease-in-out', fill: 'none' });
  });
}
