// Die Feier für einen neuen Skin beginnt mit einer Berührung (js/reward.js, lock.gesture im Design):
//
//   hold   gedrückt halten: Man hält Taifun die Hand hin, bis er ganz nah ist
//   lift   nach oben wischen: Rena hebt ab
//   wipe   mit dem Finger wischen: Das Eis über dem Bild wird frei
//
// Alle drei füllen nach und nach --near am Fenster (0 bis 1), danach richtet sich das Aussehen (css/app.css). Es geht auch ohne
// Geschick: Mehrere kurze Tipps führen ans Ziel, und über Tastatur oder Vorlesefunktion reicht einer auf den Knopf.
// Ist der Ton noch gesperrt (App frisch gestartet), geht es erst beim Loslassen weiter, sonst wäre die Feier stumm.
import { $, h, buzz, calm } from './ui.js?v=24';
import { sound, soundReady } from './sound.js?v=24';

const LET_GO = 'jetzt loslassen';

/** Gedrückt halten, lock.hold Millisekunden lang. Wer loslässt, verliert langsam wieder Boden. */
function hold(box, start, lock, done) {
  let near = 0;
  let held = false;
  let down = 0; // seit wann gedrückt
  let last = 0;
  let beat = 0;
  let frame = 0;
  const go = (now) => {
    const ms = Math.min(now - last, 100);
    last = now;
    near = Math.max(0, near + (held ? ms : -ms * 0.4) / lock.hold);
    if (!box.open) { finished(false); return; }
    if (near >= 1 && (!held || soundReady())) { finished(true); return; }
    if (near >= 1) {
      frame = 0;
      box.style.setProperty('--near', 1);
      $('small', start).textContent = LET_GO;
      start.onpointerup = start.onpointercancel = () => finished(true);
      return;
    }
    box.style.setProperty('--near', near.toFixed(3));
    if (held && now > beat) { beat = now + 430 - near * 170; sound(lock.step, near); buzz(12); }
    frame = held || near ? requestAnimationFrame(go) : 0;
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(go); } };
  const finished = (ok) => {
    cancelAnimationFrame(frame);
    start.onpointerdown = start.onpointerup = start.onpointercancel = start.onclick = start.oncontextmenu = null;
    start.classList.remove('held');
    if (ok) { box.style.setProperty('--near', 1); done(true); }
  };
  const press = (on) => { held = on; if (on) down = performance.now(); start.classList.toggle('held', on); wake(); };
  start.onpointerdown = (e) => { start.setPointerCapture(e.pointerId); press(true); };
  start.onpointerup = start.onpointercancel = () => press(false);
  start.onclick = (e) => { if (e.detail === 0) finished(true); else if (performance.now() - down < 300) { near += 0.12; wake(); } };
  start.oncontextmenu = (e) => e.preventDefault(); // langes Drücken öffnet sonst auf manchen Handys ein Menü
}

/** Irgendwo im Fenster nach oben wischen. Die Figur folgt dem Finger. Auf halbem Weg losgelassen, sinkt sie wieder. */
function lift(box, start, lock, done) {
  const off = new AbortController();
  const on = (type, fn) => box.addEventListener(type, fn, { signal: off.signal });
  const way = Math.min(230, innerHeight * 0.32); // so weit geht es mit dem Finger nach oben
  let near = 0;
  let from = null; // wo der Finger aufgesetzt hat
  let first = 0;
  let speed = 0;
  let last = [0, 0];
  let steps = 0;
  let taps = 0;
  let frame = 0;
  const show = (v) => { near = Math.max(0, Math.min(1, v)); box.style.setProperty('--near', near.toFixed(3)); };
  const finished = (ok) => {
    off.abort();
    cancelAnimationFrame(frame);
    start.onclick = null;
    start.classList.remove('held');
    if (ok) { box.style.setProperty('--near', 1); done(true); }
  };
  /** Loslassen: weich an den Ruheplatz zurück. Jeder kurze Tipp legt ihn ein Stück höher */
  const settle = () => { const goal = taps * 0.34; const go = () => { if (!box.open) { finished(false); return; } show(Math.abs(near - goal) < 0.012 ? goal : near + (goal - near) * 0.16); frame = near === goal ? 0 : requestAnimationFrame(go); }; cancelAnimationFrame(frame); frame = requestAnimationFrame(go); };
  on('close', () => { if (!box.open) finished(false); }); // kann noch von der Feier davor stammen
  on('pointerdown', (e) => { if (from !== null) return; cancelAnimationFrame(frame); from = e.clientY + near * way; first = e.clientY; speed = 0; steps = Math.floor(near * 8); last = [e.clientY, performance.now()]; start.classList.add('held'); try { box.setPointerCapture(e.pointerId); } catch { /* dann eben ohne */ } });
  on('pointermove', (e) => {
    if (from === null) return;
    const now = performance.now();
    speed = (last[0] - e.clientY) / Math.max(1, now - last[1]);
    last = [e.clientY, now];
    show((from - e.clientY) / way);
    if (Math.floor(near * 8) > steps) { steps = Math.floor(near * 8); sound(lock.step, near); buzz(10); }
    if (near < 1) return;
    if (soundReady()) finished(true); else $('small', start).textContent = LET_GO;
  });
  on('pointerup', (e) => {
    if (from === null) return;
    from = null;
    start.classList.remove('held');
    if (Math.abs(e.clientY - first) < 9) { taps++; sound(lock.step, taps / 3); }
    if (taps > 2 || near > 0.7 || (near > 0.25 && speed > 0.45)) { finished(true); return; } // weit genug oder mit Schwung
    settle();
  });
  on('pointercancel', () => { from = null; start.classList.remove('held'); settle(); });
  start.onclick = (e) => { if (e.detail === 0) finished(true); };
}

/** Mit dem Finger freiwischen, was lock.ice auf die Fläche gemalt hat. Der Knopf erledigt es von selbst, Bahn für Bahn. */
function wipe(box, start, lock, done) {
  const off = new AbortController();
  const pic = $('.reveal-pic', box);
  const ice = h('canvas', { class: 'reveal-ice' });
  pic.append(ice);
  const r = ice.getBoundingClientRect();
  const scale = Math.min(2, devicePixelRatio || 1);
  ice.width = Math.round(r.width * scale);
  ice.height = Math.round(r.height * scale);
  const c = ice.getContext('2d');
  c.scale(scale, scale);
  lock.ice(c, r.width, r.height);
  const brush = r.width * 0.2;
  const N = 12; // In ein Raster geteilt: So viele Felder sind schon frei
  const free = new Set();
  let at = null;
  let way = 0;
  let frame = 0;
  let full = false;
  const finished = (ok) => {
    if (off.signal.aborted) return;
    off.abort();
    cancelAnimationFrame(frame);
    start.onclick = null;
    ice.classList.add('gone'); // der Rest schmilzt
    setTimeout(() => ice.remove(), ok ? 420 : 0);
    if (ok) { box.style.setProperty('--near', 1); done(true); }
  };
  /** Ein Strich von a nach b. Am Rand bleibt etwas Schnee liegen */
  const stroke = (a, b) => {
    c.lineCap = c.lineJoin = 'round';
    for (const [mode, color, wide] of [['source-atop', 'rgb(255 255 255 / 0.75)', brush * 1.16], ['destination-out', '#000', brush]]) {
      c.globalCompositeOperation = mode; c.strokeStyle = color; c.lineWidth = wide;
      c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d <= len; d += brush / 4 || 1) {
      const x = a[0] + ((b[0] - a[0]) * d) / (len || 1);
      const y = a[1] + ((b[1] - a[1]) * d) / (len || 1);
      for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) if (Math.hypot(((i + 0.5) * r.width) / N - x, ((k + 0.5) * r.height) / N - y) < brush * 0.5) free.add(i * N + k);
    }
    way += len;
    const near = Math.min(1, free.size / (N * N * 0.62)); // das letzte Drittel geht von selbst
    box.style.setProperty('--near', near.toFixed(3));
    if (way > 46) { way = 0; sound(lock.step, near); buzz(8); }
    full = near >= 1;
  };
  const spot = (e) => { const b = ice.getBoundingClientRect(); return [((e.clientX - b.left) * r.width) / b.width, ((e.clientY - b.top) * r.height) / b.height]; };
  const on = (type, fn) => box.addEventListener(type, fn, { signal: off.signal });
  on('close', () => { if (!box.open) finished(false); }); // kann noch von der Feier davor stammen
  on('pointerdown', (e) => { if (e.target === start || start.contains(e.target) || frame) return; at = spot(e); try { box.setPointerCapture(e.pointerId); } catch { /* dann eben ohne */ } stroke(at, [at[0] + 0.1, at[1]]); });
  on('pointermove', (e) => { if (!at || full) return; const b = spot(e); stroke(at, b); at = b; if (!full) return; if (soundReady()) finished(true); else $('#revealNote').textContent = 'Jetzt loslassen'; });
  on('pointerup', () => { at = null; if (full) finished(true); });
  on('pointercancel', () => { at = null; if (full) finished(true); });
  start.onclick = () => {
    if (frame) return;
    if (calm()) { finished(true); return; }
    start.classList.add('held');
    const lanes = 5;
    const X = (k, t) => (k % 2 ? 1 - t : t) * r.width;
    const begin = performance.now();
    let prev = [0, r.height / lanes / 2];
    const go = (now) => {
      if (!box.open) { finished(false); return; }
      const t = Math.min(0.9999, (now - begin) / 1500) * lanes;
      const k = Math.floor(t);
      const next = [X(k, t - k), ((k + 0.5) * r.height) / lanes];
      stroke(prev, next);
      prev = next;
      if (now - begin >= 1500) { finished(true); return; }
      frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
  };
}

/** Gesten, die ein Design mit lock.gesture wählen kann. Ohne reicht ein Tipp auf den Knopf */
export const GESTURES = { hold, lift, wipe };
