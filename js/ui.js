// Kleine Bausteine für die Oberfläche: Elemente bauen, Hinweise, Fenster, Konfetti.
import { currentSkin } from './skin.js?v=24';

export const $ = (s, root = document) => root.querySelector(s);

/** Element bauen: h('button', { class: 'chip', text: 'OK', onclick: fn }, kind1, kind2) */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

export function icon(name, cls = '') {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  if (cls) svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

/** Text nur ändern, wenn er wirklich anders ist. Liefert true, wenn er es war. */
export function setText(el, text) {
  const t = String(text);
  if (el.textContent === t) return false;
  el.textContent = t;
  return true;
}

/** Cover schon holen, bevor es gebraucht wird: Bei der Auflösung soll es sofort da sein. */
let ahead = null;
export function preloadCover(url) {
  if (!url || (ahead && ahead.dataset.url === url)) return;
  ahead = new Image();
  ahead.dataset.url = url;
  ahead.referrerPolicy = 'no-referrer';
  ahead.src = url;
}

/**
 * Cover-Bild mit Ersatz, falls keins da ist oder es nicht lädt.
 * lazy: Erst laden, wenn es ins Bild kommt. Gut für lange Listen, aber nichts für das Spiel, dort muss es gleich da sein.
 */
export function cover(url, cls = 'cover', lazy = true) {
  const box = h('span', { class: cls, 'aria-hidden': 'true' }, icon('music'));
  if (url) {
    const img = h('img', { alt: '', loading: lazy ? 'lazy' : 'eager', decoding: 'async', draggable: 'false', referrerpolicy: 'no-referrer' });
    let tries = 0;
    // Wackliges Netz: zweimal nachfassen, dann bleibt die Note stehen
    img.addEventListener('error', () => { tries += 1; if (tries > 2) img.remove(); else setTimeout(() => { if (img.isConnected) img.src = url; }, 900 * tries); });
    img.src = url;
    box.append(img);
  }
  return box;
}

/** Schallplatte in ein Element legen. */
export function fillDisc(el, label = '') {
  el.replaceChildren($('#tplDisc').content.cloneNode(true));
  $('.label-text', el).textContent = label;
}

/** Hat das Handy „Bewegung reduzieren“ oder die App „Akku sparen“ eingeschaltet, laufen Animationen im Zeitraffer. */
export const calm = () => root.hasAttribute('data-saver') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- Akku schonen
// Alles, was sich endlos bewegt, hält Prozessor und Bildschirm wach und macht das Handy warm. Deshalb steht die Deko
// während einer Partie immer still, und nach ein paar Sekunden ohne Berührung ruht auch der Rest (app.css, „Akku
// schonen“). Nur die Schallplatte dreht sich weiter, solange ein Song läuft.
// Hauptmenü, Skins und Siegerehrung ruhen nie: Dort sind die Bewegungen zum Anschauen da.

const root = document.documentElement;
const REST = 10_000;
const SHOW = ['menu', 'skins', 'end'];
const onShow = () => SHOW.includes(document.body.dataset.screen);
let resting = false;
let restTimer = 0;
const restHooks = [];
/** fn(ruht) wird gerufen, wenn das Handy zur Ruhe kommt oder wieder aufwacht. */
export const onRest = (fn) => { restHooks.push(fn); };
/** Es tut sich etwas: Berührung, neuer Bildschirm, neuer Spielschritt. */
export function stir() {
  clearTimeout(restTimer);
  restTimer = setTimeout(rest, REST, true);
  if (resting) rest(false);
}
function rest(on) { resting = on; root.toggleAttribute('data-rest', on && !onShow()); mood(); restHooks.forEach((fn) => fn(on)); }
/** Neigungssensor und Glanz der Holo-Designs laufen nur, wo man sie sieht. Die Designs hören auf dieses Ereignis. */
let lively = null;
export function mood() {
  const now = !root.hasAttribute('data-rest') && !root.hasAttribute('data-saver') && document.visibilityState === 'visible' && onShow();
  if (now !== lively) { lively = now; document.dispatchEvent(new CustomEvent('lebendig', { detail: now })); }
}
export const isLively = () => !!lively;
export function setSaver(on) { root.toggleAttribute('data-saver', on); mood(); }
for (const type of ['pointerdown', 'keydown', 'visibilitychange']) document.addEventListener(type, stir, { passive: true, capture: true });

/** Animation abspielen und warten, bis sie fertig ist. */
export function animate(el, frames, opts) {
  const o = typeof opts === 'number' ? { duration: opts } : { ...opts };
  if (calm()) { o.duration = 1; o.delay = 0; }
  const a = el.animate(frames, { easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both', ...o });
  // Im Stromsparmodus, im Hintergrund oder bei viel Betrieb meldet Safari das Ende manchmal gar nicht. Das Spiel darf
  // daran nie hängen bleiben (sonst fehlen Titel und Cover), deshalb geht es spätestens kurz nach der Laufzeit weiter.
  return Promise.race([a.finished.catch(() => {}), new Promise((r) => { setTimeout(r, (o.delay || 0) + (o.duration || 0) + 160); })]);
}
export const pause = (ms) => new Promise((r) => setTimeout(r, calm() ? Math.min(ms, 20) : ms));

export const buzz = (pattern) => { try { navigator.vibrate && navigator.vibrate(pattern); } catch { /* egal */ } };

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- Kurzer Hinweis unten

let toastTimer = 0;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  // Ein offenes Fenster liegt über allem: Der Hinweis muss mit hinein, sonst sieht man ihn nicht.
  const top = [...document.querySelectorAll('dialog[open]')].pop();
  (top || document.body).append(el);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------------------------------------------------------------- Fenster (von unten)

/** Ist gerade irgendein Fenster offen? */
export const sheetOpen = () => !!document.querySelector('dialog[open]');

export function openSheet(id) {
  stir();
  const d = document.getElementById(id);
  if (!d.open) d.showModal();
  const body = $('.sheet-body', d);
  if (body) body.scrollTop = 0;
}
export function closeSheet(id) {
  const d = document.getElementById(id);
  if (d.open) d.close();
}
/** Fenster ist zugegangen. Der Browser meldet das manchmal spät, dann kann es schon wieder offen sein: Das zählt nicht. */
export function onClosed(d, fn) { d.addEventListener('close', () => { if (!d.open) fn(); }); }
/** Fenster am Kopf nach unten wischen: Es folgt dem Finger und geht zu. */
function swipeAway(d) {
  const head = $('.sheet-head', d);
  if (!head) return;
  head.addEventListener('pointerdown', (e) => {
    if (d.hasAttribute('data-hold') || e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const y0 = e.clientY;
    const t0 = performance.now();
    let dy = 0;
    head.setPointerCapture(e.pointerId);
    const move = (ev) => { dy = Math.max(0, ev.clientY - y0); d.style.transform = `translateY(${dy}px)`; };
    const up = async (ev) => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
      const fast = dy > 30 && dy / (performance.now() - t0) > 0.6;
      const away = ev.type === 'pointerup' && (dy > 110 || fast);
      const slide = d.animate([{ transform: `translateY(${dy}px)` }, { transform: away ? 'translateY(100%)' : 'none' }], { duration: calm() ? 1 : 200, easing: 'ease-out', fill: 'forwards' });
      await slide.finished.catch(() => {});
      if (away && d.open) d.close();
      d.style.transform = '';
      slide.cancel();
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
  });
}

export function initSheets() {
  document.querySelectorAll('dialog.sheet').forEach(swipeAway);
  document.addEventListener('touchstart', () => {}, { passive: true }); // erst damit zeigt Safari gedrückte Knöpfe an
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-sheet]');
    if (open) { openSheet(open.dataset.sheet); return; }
    if (e.target.closest('[data-close]')) { e.target.closest('dialog').close(); return; }
    if (e.target.matches('dialog.sheet:not([data-hold])')) e.target.close(); // Tipp neben das Fenster. data-hold: erst bestätigen (js/news.js)
  });
}

/** Rückfrage. Ergebnis: true bei Ja, sonst false. */
export function ask({ title, text = '', yes = 'Ja', no = 'Abbrechen' }) {
  const d = $('#sheet-ask');
  $('#askTitle').textContent = title;
  $('#askText').textContent = text;
  $('#askYes').textContent = yes;
  $('#askNo').textContent = no;
  return new Promise((resolve) => {
    const reply = (answer) => { d.onclose = null; if (d.open) d.close(); resolve(answer); };
    $('#askYes').onclick = () => reply(true);
    $('#askNo').onclick = () => reply(false);
    d.onclose = () => { if (!d.open) reply(false); }; // Esc-Taste, Wischen oder daneben tippen
    d.showModal();
  });
}

// ---------------------------------------------------------------- Konfetti

/** Konfetti aus der Mitte eines Elements. Formen und Farben kommen aus dem Design, colors ersetzt die Farben. */
export function burst(anchor, count = 60, colors = currentSkin().burst.colors) {
  if (calm()) return;
  const { shapes } = currentSkin().burst;
  const home = (anchor && anchor.closest('dialog')) || document.body; // ein offenes Fenster liegt über allem
  const r = (anchor || document.body).getBoundingClientRect();
  const x0 = r.left + r.width / 2;
  const y0 = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const p = h('i', { class: `flake ${shapes[i % shapes.length]}` });
    p.style.cssText = `background:${colors[i % colors.length]};left:${x0}px;top:${y0}px`;
    home.append(p);
    const angle = Math.random() * Math.PI * 2;
    const dist = 80 + Math.random() * 160;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 80;
    p.animate([
      { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy + 260}px)) rotate(${Math.random() * 900}deg)`, opacity: 0 },
    ], { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    setTimeout(() => p.remove(), 2200); // nicht auf das Ende der Animation warten: Im Hintergrund meldet Safari es nicht
  }
}

// ---------------------------------------------------------------- Effekte des Designs

/** Während einer Partie hat das Spiel Vorrang: Diese Effekte liegen immer hinter Karten, Texten und Knöpfen. */
const BEHIND = ['start', 'roll', 'right', 'wrong'];
/** Durchsichtige Ebene für Dinge, die durchs Bild fliegen. Sie fängt keine Tipps ab und räumt sich selbst weg. */
function layer(behind, cls, html, ms) {
  document.querySelectorAll(`.fx.${cls}`).forEach((x) => x.remove());
  const box = h('div', { class: `fx ${cls} ${behind ? 'behind' : ''}`, 'aria-hidden': 'true' });
  box.innerHTML = html;
  ((!behind && [...document.querySelectorAll('dialog[open]')].pop()) || document.body).append(box);
  setTimeout(() => box.remove(), ms);
  return box;
}

/** Freie Flächen über und unter der Zeitleiste: [oben, unten], jeweils { top, h } */
function space(row) {
  const box = row.closest('.tl-scroll').getBoundingClientRect();
  const tl = row.parentElement.getBoundingClientRect();
  return [{ top: box.top, h: tl.top - box.top }, { top: tl.bottom, h: box.bottom - tl.bottom }];
}

/** Effekt des Designs zeigen, z. B. fx('right', karte). Nicht jedes Design hat welche. Ein Fehler darf das Spiel nie aufhalten. */
export function fx(name, ...args) {
  const list = currentSkin().fx;
  if (!list || !list[name] || calm() || document.visibilityState !== 'visible') return;
  try { list[name]({ layer: layer.bind(null, BEHIND.includes(name)), burst, space }, ...args); } catch { /* dann eben ohne */ }
}

// ---------------------------------------------------------------- Bildschirm anlassen

let wakeLock = null;
let wantLock = false;
export async function keepAwake(on) {
  wantLock = on;
  if (!on) { if (wakeLock) wakeLock.release().catch(() => {}); wakeLock = null; return; }
  try {
    if ('wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* nicht unterstützt */ }
}
document.addEventListener('visibilitychange', () => { if (wantLock && document.visibilityState === 'visible') keepAwake(true); });
