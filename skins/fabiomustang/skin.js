// Design „Fabio Mustang Holo“: Neonnacht, Holo-Folie und ein Mustang mit V8. Dazu Motor, Hupe, Blinker und Synthesizer.
// Gesperrt, bis an diesem Handy alle fünf Teile verdient sind: siehe lock und js/reward.js.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Werkstatt und Synthesizer

const A = 220;
const up = (steps) => A * 2 ** (steps / 12);          // Halbtöne über dem kleinen A
const SCALE = [0, 3, 5, 7, 10];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Acht Zylinder. from, to: Drehzahl als Tonhöhe (45 im Leerlauf, 170 am Anschlag) */
const v8 = ({ tone, hiss }, t, dur, from, to = from, { gain = 0.15, attack = 0.03, hold = 0.6 } = {}) => {
  const open = (f) => 500 + f * 9; // Vollgas klingt heller
  for (const [mul, type, vol] of [[1, 'sawtooth', 1], [1.5, 'sawtooth', 0.7], [2, 'square', 0.45], [3.01, 'sawtooth', 0.42], [4.5, 'sawtooth', 0.2]]) {
    tone(t, from * mul, dur, { type, gain: gain * vol, to: to * mul, cut: open(from), cutTo: open(to), q: 1.4, attack, hold, vib: from * mul * 0.07, rate: 9 + from / 7 });
  }
  hiss(t, dur, { freq: from * 7, to: to * 7, q: 0.8, gain: gain * 0.7, attack, hold });
};
/** Anlasser: vier Umdrehungen */
const starter = ({ tone, hiss }, t, n = 4, gain = 0.16) => { for (let i = 0; i < n; i++) { tone(t + i * 0.17, 210, 0.15, { type: 'sawtooth', gain, to: 150, cut: 1500, attack: 0.02, hold: 0.5, vib: 40, rate: 31 }); hiss(t + i * 0.17, 0.13, { freq: 1100, q: 1.2, gain: gain * 0.8, attack: 0.03 }); } };
/** Quietschende Reifen */
const squeal = ({ tone, hiss }, t, dur = 0.5, gain = 0.05) => { tone(t, 1500, dur, { type: 'triangle', gain, to: 1180, attack: 0.03, hold: 0.6, vib: 90, rate: 37 }); tone(t, 2240, dur, { type: 'triangle', gain: gain * 0.5, to: 1810, attack: 0.03, hold: 0.6, vib: 120, rate: 41 }); hiss(t, dur, { freq: 2700, to: 2000, q: 3, gain: gain * 2.2, attack: 0.03, hold: 0.6 }); };
const horn = ({ tone }, t, dur = 0.3, gain = 0.07) => [349, 440].forEach((f) => { for (const d of [0.996, 1.005]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: 2600, q: 0.8, attack: 0.012, hold: 0.88 }); });
/** Fehlzündung */
const bang = ({ tone, hiss }, t, gain = 0.4) => { tone(t, 150, 0.13, { gain, to: 48, attack: 0.001 }); hiss(t, 0.09, { freq: 900, q: 0.6, gain: gain * 0.9, attack: 0.001 }); hiss(t + 0.01, 0.2, { freq: 420, q: 0.7, gain: gain * 0.4, attack: 0.002 }); };
const clunk = ({ tone, hiss }, t, gain = 0.26) => { tone(t, 240, 0.06, { type: 'triangle', gain, to: 110, attack: 0.001 }); hiss(t, 0.03, { freq: 2100, gain: gain * 0.6, attack: 0.001 }); };
const key = ({ pluck }, t, gain = 0.09) => { for (let i = 0; i < 4; i++) pluck(t + i * 0.045 + rnd(0, 0.02), rnd(2300, 4200), 0.13, { ratio: 1.47, index: 1.1, gain: gain * rnd(0.6, 1) }); };
const synth = ({ tone }, t, f, dur = 0.16, gain = 0.07) => { for (const d of [0.996, 1.005]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: 3400, cutTo: 700, q: 4, attack: 0.004, hold: 0.2 }); };
const pad = ({ tone }, t, notes, dur, gain = 0.028) => notes.forEach((f) => { for (const d of [0.994, 1.007]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: 900, cutTo: 2600, attack: 0.05, hold: 0.55 }); });
const kick = ({ tone }, t, gain = 0.4) => tone(t, 150, 0.22, { gain, to: 45, attack: 0.002 });
const snare = ({ hiss, tone }, t, gain = 0.2) => { hiss(t, 0.19, { freq: 1900, q: 0.6, gain, attack: 0.001, hold: 0.3 }); tone(t, 210, 0.08, { gain: gain * 0.8, to: 150, attack: 0.001 }); };
/** Rauscht vorbei: erst heller, dann tiefer */
const passing = (kit, t, gain = 0.15) => {
  v8(kit, t, 0.46, 95, 168, { gain, attack: 0.16, hold: 0.95 });
  v8(kit, t + 0.42, 0.75, 142, 88, { gain: gain * 0.95, attack: 0.02, hold: 0.18 });
  kit.hiss(t + 0.1, 0.9, { freq: 700, to: 2600, q: 0.6, gain: gain * 1.1, attack: 0.36 });
};

const sounds = {
  /** Fabio angetippt: ein Gasstoß */
  pet(kit, t) { v8(kit, t, 0.24, 62, rnd(130, 165), { gain: 0.16, attack: 0.03, hold: 0.8 }); v8(kit, t + 0.22, 0.5, 140, 55, { gain: 0.15, attack: 0.01, hold: 0.15 }); if (Math.random() < 0.4) bang(kit, t + 0.6, 0.3); },
  /** Knopf: ein Kippschalter */
  tap({ tone, hiss }, t) { hiss(t, 0.012, { freq: 3300, gain: 0.16, attack: 0.001 }); tone(t, 900, 0.03, { type: 'triangle', gain: 0.13, to: 520, attack: 0.001 }); },
  /** Jemand kommt dazu: Das Auto wird aufgeschlossen */
  join(kit, t) { for (const d of [0, 0.15]) kit.tone(t + d, 1760, 0.08, { type: 'square', gain: 0.07, cut: 5200, attack: 0.002, hold: 0.8 }); clunk(kit, t + 0.3, 0.22); },
  /** Los geht’s: Zündung, Gas, Reifen */
  start(kit, t) {
    starter(kit, t, 2, 0.13);
    v8(kit, t + 0.34, 0.3, 60, 150, { gain: 0.15, hold: 0.85 });
    v8(kit, t + 0.62, 0.75, 150, 92, { gain: 0.14, attack: 0.01, hold: 0.25 });
    squeal(kit, t + 0.62, 0.42, 0.035);
    [0, 7, 12, 15].forEach((s, i) => synth(kit, t + 0.36 + i * 0.075, up(12 + s), 0.2, 0.045));
  },
  /** Weiter: nächster Gang */
  handoff(kit, t) { clunk(kit, t); v8(kit, t + 0.07, 0.42, 78, 118, { gain: 0.11, attack: 0.03, hold: 0.4 }); synth(kit, t + 0.07, up(19), 0.22, 0.05); },

  /** Platten verteilen: ein schneller Synthesizer-Lauf */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      synth(kit, t + i * 0.042, step(4 + (i % 5) + 2 * Math.floor(i / 5)), 0.09, 0.05);
      kit.hiss(t + i * 0.042, 0.04, { freq: rnd(2400, 4400), q: 1, gain: 0.14 });
    }
  },
  lift(kit, t) { kit.hiss(t, 0.12, { freq: 1300, to: 5200, gain: 0.22, attack: 0.04 }); },
  /** Eine satte Autotür */
  drop({ tone, hiss }, t) { tone(t, 135, 0.16, { gain: 0.4, to: 58, attack: 0.002 }); hiss(t, 0.05, { freq: 700, gain: 0.2, attack: 0.001 }); hiss(t + 0.045, 0.02, { freq: 2600, gain: 0.08, attack: 0.001 }); },
  pick(kit, t) { key(kit, t, 0.1); synth(kit, t + 0.05, up(12), 0.1, 0.06); synth(kit, t + 0.13, up(19), 0.2, 0.06); },
  /** Was ist wohl drin? Der Schlüsselbund klimpert */
  rattle(kit, t) { for (let i = 0; i < 9; i++) kit.pluck(t + i * 0.04 + rnd(0, 0.014), rnd(2200, 4600), 0.11, { ratio: 1.47, index: 1.2, gain: rnd(0.07, 0.13) }); },
  /** Folie reißt, die Neonröhren gehen an */
  unwrap(kit, t) {
    kit.hiss(t, 0.34, { freq: 1700, to: 8200, q: 0.6, gain: 0.24, attack: 0.04 });
    for (let i = 0; i < 18; i++) kit.hiss(t + rnd(0, 0.36), rnd(0.008, 0.02), { type: 'highpass', freq: rnd(3600, 8000), gain: rnd(0.07, 0.2), attack: 0.001 });
    [0, 3, 7, 10, 12, 15, 19].forEach((s, i) => synth(kit, t + 0.12 + i * 0.05, up(12 + s), 0.2, 0.045));
  },
  slide({ hiss, tone }, t) { hiss(t, 0.5, { freq: 380, to: 3400, q: 0.8, gain: 0.34, attack: 0.26 }); tone(t, 110, 0.5, { type: 'sawtooth', gain: 0.09, to: 330, cut: 900, attack: 0.2 }); },
  /** Nadel setzt auf, der Motor brummt kurz im Leerlauf */
  needle(kit, t) { kit.tone(t, 120, 0.2, { gain: 0.38, to: 46 }); for (let i = 0; i < 7; i++) kit.hiss(t + rnd(0.05, 0.45), 0.007, { freq: rnd(2200, 5000), gain: rnd(0.06, 0.18), attack: 0.001 }); v8(kit, t + 0.04, 0.5, 50, 46, { gain: 0.05, attack: 0.08 }); },
  /** Lücke gewählt: Gang für Gang, weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { clunk(kit, t, 0.14); synth(kit, t, step(4 + Math.min(i, 14)), 0.16, 0.08); },

  /** Spannung: Die Drehzahl steigt bis zum roten Bereich */
  roll(kit, t) {
    [[0, 0.36, 58, 104], [0.34, 0.34, 80, 132], [0.66, 0.42, 100, 172]].forEach(([d, len, from, to], i) => v8(kit, t + d, len, from, to, { gain: 0.09 + i * 0.03, attack: 0.02, hold: 0.9 }));
    kit.hiss(t, 1.05, { freq: 400, to: 5600, q: 0.8, gain: 0.16, attack: 0.95 });
  },
  /** Richtig: Der Mustang donnert vorbei, dazu ein Akkord in Neon */
  right(kit, t) {
    passing(kit, t, 0.12);
    kick(kit, t + 0.02, 0.36);
    pad(kit, t + 0.04, [up(0), up(4), up(7), up(12)], 1, 0.026);
    [12, 16, 19, 24, 28].forEach((s, i) => synth(kit, t + 0.1 + i * 0.075, up(s), 0.24, 0.05));
    horn(kit, t + 0.62, 0.09, 0.04); horn(kit, t + 0.76, 0.22, 0.04);
  },
  /** Falsch: abgewürgt, mit Fehlzündung */
  wrong(kit, t) {
    for (const [d, f] of [[0, 92], [0.16, 72], [0.31, 56], [0.45, 44]]) v8(kit, t + d, 0.15, f, f * 0.72, { gain: 0.15, attack: 0.008, hold: 0.4 });
    bang(kit, t + 0.68, 0.42);
    kit.tone(t + 0.8, up(-2), 0.5, { type: 'sawtooth', gain: 0.07, to: up(-9), cut: 900, cutTo: 260, attack: 0.02, hold: 0.3 });
    kit.hiss(t + 0.8, 0.6, { type: 'highpass', freq: 3800, gain: 0.045, attack: 0.05 });
  },
  /** Weiß ich nicht: Blinker gesetzt und rechts ran */
  pass(kit, t) { for (let i = 0; i < 3; i++) { clunk(kit, t + i * 0.2, 0.12 + 0.03 * (i % 2)); kit.tone(t + i * 0.2, i % 2 ? 620 : 820, 0.05, { type: 'triangle', gain: 0.1, attack: 0.002 }); } },
  /** Zeit um: Hupe */
  timeup(kit, t) { horn(kit, t, 0.2, 0.08); horn(kit, t + 0.28, 0.42, 0.08); },
  /** Die letzten Sekunden: der Blinker */
  clock({ tone, hiss }, t, left = 1) { tone(t, left % 2 ? 1250 : 930, 0.035, { type: 'triangle', gain: 0.24, attack: 0.001 }); hiss(t, 0.014, { freq: 2900, gain: 0.16, attack: 0.001 }); },

  /** Siegerehrung: acht Schläge Nachtfahrt, am Ende Gas und Hupe */
  finale(kit, t) {
    const beat = 0.45;
    v8(kit, t, 0.7, 150, 70, { gain: 0.08, attack: 0.02, hold: 0.2 });
    squeal(kit, t + 0.35, 0.4, 0.03);
    for (let i = 0; i < 8; i++) { kick(kit, t + i * beat, 0.36); if (i % 2) snare(kit, t + i * beat, 0.17); kit.hiss(t + (i + 0.5) * beat, 0.04, { type: 'highpass', freq: 8000, gain: 0.07, attack: 0.001 }); }
    [[0, 0, [0, 3, 7]], [2, -4, [-4, 0, 3]], [4, -9, [-9, -5, 0, 3]], [6, -2, [-2, 2, 5]]].forEach(([b, root, chord]) => {
      pad(kit, t + b * beat, chord.map((s) => up(s + 12)), beat * 1.95, 0.016);
      for (let i = 0; i < 8; i++) kit.tone(t + (b + i * 0.25) * beat, up(root - 12 + (i % 4 === 3 ? 12 : 0)), beat * 0.22, { type: 'sawtooth', gain: 0.1, cut: 900, cutTo: 300, q: 3, attack: 0.003, hold: 0.4 });
    });
    [[0, 24], [0.75, 22], [1.5, 19], [2, 20], [2.75, 19], [3.5, 15], [4, 15], [4.5, 19], [5, 22], [5.75, 24], [6.5, 26], [7, 29], [7.5, 26]].forEach(([b, s]) => synth(kit, t + b * beat, up(s), 0.3, 0.045));
    const end = t + 8 * beat;
    kick(kit, end); snare(kit, end, 0.2);
    pad(kit, end, [up(0), up(4), up(7), up(12), up(16)], 1, 0.024);
    passing(kit, end, 0.1);
    horn(kit, end + 0.3, 0.09, 0.035); horn(kit, end + 0.44, 0.3, 0.035);
  },
};

/** Zur Feier: Anlasser, der Motor springt an, zwei Gasstöße, dann die Fanfare. Das Licht geht nach 1,15 Sekunden an. */
function ignition(kit, t) {
  starter(kit, t, 5, 0.17);
  const go = t + 0.92;
  bang(kit, go, 0.3);
  v8(kit, go, 0.42, 60, 168, { gain: 0.16, attack: 0.02, hold: 0.85 });
  v8(kit, go + 0.4, 0.5, 160, 66, { gain: 0.14, attack: 0.01, hold: 0.2 });
  v8(kit, go + 0.86, 0.34, 66, 172, { gain: 0.15, attack: 0.03, hold: 0.85 });
  v8(kit, go + 1.18, 1, 165, 48, { gain: 0.13, attack: 0.01, hold: 0.15 });
  kick(kit, go + 0.24, 0.42);
  pad(kit, go + 0.24, [up(0), up(4), up(7), up(12)], 0.9, 0.024);
  pad(kit, go + 1.16, [up(5), up(9), up(12), up(17)], 0.45, 0.026);
  pad(kit, go + 1.62, [up(0), up(7), up(12), up(16), up(19)], 1.3, 0.028);
  kick(kit, go + 1.16); kick(kit, go + 1.62);
  for (let i = 0; i < 14; i++) synth(kit, go + 0.4 + i * 0.088, up([12, 16, 19, 24][i % 4] + (i > 7 ? 12 : 0)), 0.2, 0.034);
  horn(kit, go + 1.75, 0.1, 0.04); horn(kit, go + 1.92, 0.32, 0.04);
}

// ---------------------------------------------------------------- Effekte: Der Mustang fährt durchs Bild

const IMG = 'skins/fabiomustang/img/';
const CAR = `<img src="${IMG}mustang.webp?v=15" alt="">`;
const LAMPS = [[5.9, 51, 11], [40.9, 52.6, 11], [18.2, 67.4, 9], [23.4, 67.4, 9]].map(([x, y, r]) => `<b class="lamp" style="left:${x}%;top:${y}%;--r:${r}%"></b>`).join('');
const PUFFS = [0, 1, 2, 3, 4].map((i) => `<b class="puff" style="--i:${i}"></b>`).join('');
/** Von rechts nach links quer durchs Bild. y: Mitte des Wagens, w: Breite in Punkten */
const drive = ({ layer }, y, w, ms) => layer('drive', `<div class="ride" style="--w:${Math.round(w)}px;--ms:${ms}ms;top:${Math.round(y - w * 0.223)}px"><i class="trail"></i><i class="trail"></i><i class="trail"></i>${PUFFS}${CAR}${LAMPS}</div>`, ms + 250);

const fx = {
  /** Die Drehzahl steigt: Neonstreifen rasen vorbei, wie bei einer Fahrt durch die Nacht */
  roll({ layer }) {
    const lines = Array.from({ length: 18 }, (_, i) => `<i style="--a:${Math.round(noise(i + 3) * 360)}deg;--d:${(noise(i + 40) * 0.5).toFixed(2)}s;--c:${['#40fcff', '#fe4fd2', '#8f7bff'][i % 3]}"></i>`).join('');
    layer('warp', lines, 1250);
  },
  /** Richtig: Er fährt unter der Zeitleiste vorbei. Ist dort kein Platz mehr, hinter den Karten */
  right(kit, row) {
    const w = Math.min(innerWidth * 0.56, 260);
    const below = kit.space(row)[1];
    drive(kit, below.h > w * 0.5 ? below.top + w * 0.25 : row.getBoundingClientRect().bottom + w * 0.3, w, 1080);
  },
  /** Falsch: Hinter der Karte steigt ein wenig Qualm auf */
  wrong({ layer }, row) {
    const r = row.getBoundingClientRect();
    layer('stall', `<div style="left:${r.left + r.width / 2}px;top:${r.top}px">${PUFFS}</div>`, 1700);
  },
  /** Siegerehrung: Er fährt vor, bremst, gibt Lichthupe und rauscht wieder ab */
  finale({ layer }) {
    const w = Math.min(innerWidth * 0.68, 340);
    layer('park', `<div class="ride" style="--w:${Math.round(w)}px"><i class="trail"></i><i class="trail"></i><i class="trail"></i>${PUFFS}<div class="body">${CAR}${LAMPS}</div></div>`, 5600);
  },
  /** Neue Partie: einmal quer durch die Mitte, hinter allem anderen */
  start(kit) { drive(kit, innerHeight * 0.6, Math.min(innerWidth * 0.98, 520), 1150); },
  /** Frisch angezogen */
  worn(kit) { fx.start(kit); askTilt(true); },
  /** Fabio angetippt: Lichthupe am Pult, sonst sprühen Funken */
  pet({ layer, burst }, img) {
    askTilt();
    if (img.dataset.pic !== 'dj') { burst(img, 16); return; }
    const r = img.getBoundingClientRect();
    const lamps = [[22, 93.5], [27, 93.5], [72.9, 93.5], [78, 93.5]].map(([x, y]) => `<b class="lamp" style="left:${x}%;top:${y}%;--r:20%"></b>`).join('');
    layer('flash', `<div style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px">${lamps}</div>`, 800);
  },
};

// ---------------------------------------------------------------- Folie schimmert beim Kippen und unter dem Finger

const TILT_KEY = 'merryhits.kippen';
/** iPhones fragen vor dem ersten Mal nach. Wer ablehnt, wird erst wieder gefragt, wenn er das Design neu wählt. */
function askTilt(again = false) {
  const D = window.DeviceOrientationEvent;
  if (!D || typeof D.requestPermission !== 'function' || (!again && localStorage.getItem(TILT_KEY) === 'nein')) return;
  D.requestPermission().then((answer) => localStorage.setItem(TILT_KEY, answer === 'granted' ? 'ja' : 'nein')).catch(() => { /* dann schimmert sie von selbst */ });
}
/** Läuft, solange das Design an ist. Liefert die Funktion zum Aufräumen. */
function wake() {
  const foils = document.querySelectorAll('.foil');
  let want = 0;
  let due = 0;
  const show = () => { due = 0; foils.forEach((f) => f.style.setProperty('--tilt', want.toFixed(2))); };
  const set = (v) => { want = Math.max(-1, Math.min(1, v)); if (!due) due = requestAnimationFrame(show); };
  const tilt = (e) => { if (e.gamma !== null) set(e.gamma / 32); };
  const move = (e) => set((e.clientX / innerWidth) * 2 - 1);
  // Der Sensor meldet sich 60-mal in der Sekunde. Er läuft nur, wo die Folie zu sehen ist (js/ui.js meldet „lebendig“)
  const listen = (on) => {
    window[on ? 'addEventListener' : 'removeEventListener']('deviceorientation', tilt);
    window[on ? 'addEventListener' : 'removeEventListener']('pointermove', move);
  };
  const mood = (e) => listen(e.detail);
  document.addEventListener('lebendig', mood);
  listen(['menu', 'end', 'skins'].includes(document.body.dataset.screen));
  return () => { document.removeEventListener('lebendig', mood); listen(false); cancelAnimationFrame(due); want = 0; show(); };
}

// ---------------------------------------------------------------- Das Design

/** Die Teile für die Werkstatt. got: verdient? (f: feats in js/game.js), area: so viel vom Wagen wird damit farbig */
const PARTS = [
  { id: 'reifen', name: 'Reifen', how: 'Drei richtige Songs in Folge', got: (f) => f.streak >= 3,
    area: 'M800 742L804 640C830 590 850 530 880 482C900 440 930 425 965 425C1060 420 1075 520 1062 610C1050 700 990 750 930 752C860 756 800 750 800 742ZM1470 640C1500 540 1520 420 1600 402C1670 400 1672 520 1660 590C1645 660 1600 695 1560 694C1500 696 1450 680 1470 640ZM118 640L250 642L380 655C370 700 290 722 210 716C150 712 122 680 118 640Z' },
  { id: 'turbo', name: 'Turbo', how: 'Richtiger Song in unter 10 Sekunden', got: (f) => f.fastest < 10000,
    area: 'M30 374L162 368L590 372L640 340L790 362L806 420L800 470L880 482C850 530 830 590 800 640L640 666L490 657L250 642L88 634L30 500Z' },
  { id: 'lack', name: 'Holo-Lack', how: 'Richtiger Song aus den Sechzigern', got: (f) => f.years.some((y) => y >= 1960 && y <= 1969),
    area: 'M560 234L540 200L640 80L800 20H1792V790H800V640C830 590 850 530 880 482L800 470L806 420L790 345C810 320 880 300 960 292L1000 272L640 230ZM560 234L650 120L700 98C850 82 1050 88 1168 102L1150 180L1100 275L1000 272L640 230ZM1132 284L1190 118C1260 110 1370 118 1392 150L1402 276L1240 284ZM800 742L804 640C830 590 850 530 880 482C900 440 930 425 965 425C1060 420 1075 520 1062 610C1050 700 990 750 930 752C860 756 800 750 800 742ZM1470 640C1500 540 1520 420 1600 402C1670 400 1672 520 1660 590C1645 660 1600 695 1560 694C1500 696 1450 680 1470 640Z' },
  { id: 'motor', name: 'Motor', how: 'Eine Partie gewinnen', got: (f) => f.won,
    area: 'M30 376L85 340C130 305 200 282 262 275L355 265L400 237L560 230L640 230L1000 272L960 292C880 300 810 320 790 345L792 362L640 340L590 372L162 368Z' },
  { id: 'schluessel', name: 'Schlüssel', how: 'Fünf richtige Songs in einer Partie', got: (f) => f.hits >= 5,
    area: 'M560 234L650 120L700 98C850 82 1050 88 1168 102L1150 180L1100 275L1000 272L640 230ZM1132 284L1190 118C1260 110 1370 118 1392 150L1402 276L1240 284Z' },
].map((p) => ({ ...p, pic: `${IMG}teil-${p.id}.svg?v=15` }));

/** Der Wagen ist nur dort in Farbe, wo das Teil schon eingebaut ist. */
function garage(done) {
  const src = `${IMG}mustang.webp?v=15`; // 1792 × 800
  const clip = PARTS.filter((p) => done.includes(p.id)).map((p) => `<path clip-rule="evenodd" d="${p.area}"/>`).join('');
  return `<div class="car"><img src="${src}" alt=""><svg viewBox="0 0 1792 800"><clipPath id="shopClip">${clip}</clipPath><image href="${src}" width="1792" height="800" clip-path="url(#shopClip)"/></svg></div>`;
}

export default {
  id: 'fabiomustang',
  label: 'Fabio Mustang Holo',
  about: 'Neonnacht, Holo-Folie und ein V8',
  color: '#090929',
  rank: 'holo',
  scene: 'radial-gradient(circle at 50% 34%, #5a35e0, transparent 60%), linear-gradient(#14114a, #06051a)', // Hintergrund im Skins-Bereich
  dark: true,
  foil: true,
  icons: 'skins/fabiomustang/icons',
  manifest: 'skins/fabiomustang/manifest.webmanifest',

  /** Belohnung: Teile verdienen, dann den Motor starten (js/reward.js) */
  lock: {
    parts: PARTS,
    picture: garage,
    words: {
      place: 'Werkstatt',
      many: 'Teilen',
      fresh: 'Neu in der Werkstatt',
      open: 'Werkstatt öffnen',
      status: (n) => (n ? `${n} von ${PARTS.length} Teilen sind eingebaut.` : 'Noch fehlt alles. Hol dir das erste Teil!'),
      rule: 'Nach jeder Partie kommen höchstens zwei verdiente Teile dazu.',
      ready: 'Alle Teile sind eingebaut',
      start: ['Start', 'Motor', 'Motor starten'],
    },
    look: 'holo',
    how: 'Bau den Wagen in der Werkstatt zusammen',
    shadow: `${IMG}locked.webp`,
    still: `${IMG}unlock.webp`,
    foil: `${IMG}unlock-folie.webp?v=15`,
    lights: [[6.1, 77.4, 15], [41, 78.2, 15], [18.6, 84.4, 13], [23.9, 84.4, 13]], // Scheinwerfer im Bild: links, oben, Größe in Prozent
    colors: ['#40fcff', '#fe4fd2', '#8f7bff', '#ffffff', '#ffd9a8', '#4221cd'],
    sound: ignition,
    text: 'Der Mustang gehört dir! Neue Bilder, V8-Klang, Holo-Folie und ein neues Profilbild. Kipp dein Handy im Hauptmenü, dann schimmert es.',
  },

  /** Fabio in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`, car: `${IMG}mustang.webp`,
  },

  /** Neonnacht: Himmel, Sonne, eine Straße, die rollt, solange Musik läuft, und ab und zu ein Mustang am Horizont */
  back(box) {
    const stars = Array.from({ length: 18 }, (_, i) => `<b style="left:${Math.round(3 + noise(i + 17) * 92)}%;top:${Math.round(2 + noise(i + 37) * 50)}%;--z:${Math.round(6 + noise(i + 67) * 13)}px;animation-delay:${(-noise(i + 77) * 6).toFixed(1)}s"></b>`).join('');
    box.innerHTML = `<div class="sky"></div><div class="sun"></div><div class="stars">${stars}</div><div class="road"><i></i></div><div class="cruise"><i class="trail"></i><i class="trail"></i>${CAR}</div>`;
  },
  top(box) { box.className = 'neon'; box.replaceChildren(); },
  wake,

  /** Konfetti: Splitter aus Folie, Funke, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#40fcff', '#fe4fd2', '#8f7bff', '#ffffff', '#ffd9a8', '#4f7bff'] },
  fx,

  art: {
    /** Schwarzer Kopfhörer mit Holo-Muscheln für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#c9c4f2" stroke-width="11" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#0b0923" stroke-width="7.5" stroke-linecap="round"/><rect x="17" y="45" width="9" height="30" rx="4.5" fill="#0b0923" stroke="#40fcff" stroke-width="1.5"/><rect x="74" y="45" width="9" height="30" rx="4.5" fill="#0b0923" stroke="#fe4fd2" stroke-width="1.5"/><rect x="3" y="43" width="18" height="34" rx="9" fill="#d9f8ff" stroke="#0b0923" stroke-width="2"/><rect x="79" y="43" width="18" height="34" rx="9" fill="#ffe0f7" stroke="#0b0923" stroke-width="2"/><path d="M12 45l7 13-7 7-7-9z" fill="#40fcff"/><path d="M5 57l7 8 6-6-3 14-6 1z" fill="#8f7bff"/><path d="M88 45l-7 13 7 7 7-9z" fill="#fe4fd2"/><path d="M95 57l-7 8-6-6 3 14 6 1z" fill="#8f7bff"/>',
    /** Platinkrone in Regenbogenfarben für den ersten Platz */
    crown: '<path d="M12 66L5 25L31 43L50 13L69 43L95 25L88 66Z" fill="#e6e2ff" stroke="#0b0923" stroke-width="3.5" stroke-linejoin="round"/><path d="M5 25L31 43L20 66H12Z" fill="#40fcff"/><path d="M50 13L69 43L50 66L31 43Z" fill="#fe4fd2" opacity=".85"/><path d="M95 25L69 43L80 66H88Z" fill="#8f7bff"/><path d="M12 65H88V75H12Z" fill="#0b0923" stroke="#0b0923" stroke-width="3" stroke-linejoin="round"/><path d="M17 70H83" stroke="#40fcff" stroke-width="3" stroke-dasharray="8 5"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Zündung an! Spotify ist verbunden.',
    sfx: 'V8, Hupe, Blinker und Synthesizer',

    pick: {
      title: 'Welche Platte kommt ins Autoradio?',
    },
    setup: {
      long: 'Das wird eine Langstrecke. Vorher volltanken!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Zieleinlauf mit quietschenden Reifen!`,
    },

    right: ['Vollgas!', 'Pole-Position!', 'Perfekt geschaltet!', 'Auf der Überholspur!', 'Läuft wie ein V8!', 'Holo-Treffer!'],
    wrong: ['Motor abgewürgt.', 'Falsch abgebogen.', 'Ab in die Box!', 'Fehlzündung!', 'Ausfahrt verpasst.', 'Da half auch kein Turbo.'],
    passed: ['Kurzer Boxenstopp.', 'Leerlauf ist auch ein Gang.', 'Gleich wieder Vollgas!'],

    awards: {
      fastPick: { icon: '🚦', title: 'Blitzstart an der Ampel', text: (d) => `Schnellste Auswahl: ${d.time}. Die anderen suchten noch den ersten Gang.` },
      slowPick: { icon: '🅿️', title: 'Lange Parkplatzsuche', text: (d) => `Langsamste Auswahl: ${d.time}. Dreimal um den Block, dann war etwas frei.` },
      fast: { icon: '🏁', title: 'Schnellste Runde', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🐌', title: 'Tempo-30-Zone', text: (d) => `${d.time} überlegt bei ${d.song}. Hinten wurde schon gehupt.` },
      ear: { icon: '🏆', title: 'Pole-Position der Ohren', text: (d) => `${d.hits} von ${d.turns} richtig. Hört am Motor, welches Baujahr es ist.` },
      streak: { icon: '🚀', title: 'Turbolader', text: (d) => `${d.n} richtige Karten in Folge. Da qualmten die Reifen.` },
      far: { icon: '🗺️', title: 'Navi verkehrt herum', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} lag in der anderen Richtung.` },
      digger: { icon: '🔧', title: 'Der Schrauber-Preis', text: (d) => `${d.n} Karten ausgebaut, bis die richtige dabei war.` },
    },
  },
};
