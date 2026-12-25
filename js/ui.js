// Kleine Bausteine für die Oberfläche: Elemente bauen, Hinweise, Fenster, Konfetti.
import { currentSkin } from './skin.js?v=14';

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

/** Cover-Bild mit Ersatz, falls keins da ist oder es nicht lädt. */
export function cover(url, cls = 'cover') {
  const box = h('span', { class: cls, 'aria-hidden': 'true' }, icon('music'));
  if (url) {
    const img = h('img', { src: url, alt: '', loading: 'lazy', draggable: 'false', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.remove());
    box.append(img);
  }
  return box;
}

/** Schallplatte in ein Element legen. */
export function fillDisc(el, label = '') {
  el.replaceChildren($('#tplDisc').content.cloneNode(true));
  $('.label-text', el).textContent = label;
}

/** Hat das Handy „Bewegung reduzieren“ eingeschaltet, laufen Animationen im Zeitraffer. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animation abspielen und warten, bis sie fertig ist. */
export function animate(el, frames, opts) {
  const o = typeof opts === 'number' ? { duration: opts } : { ...opts };
  if (calm()) { o.duration = 1; o.delay = 0; }
  const a = el.animate(frames, { easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both', ...o });
  return a.finished.catch(() => {});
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

export function openSheet(id) {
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
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
    if (e.target.matches('dialog.sheet')) e.target.close(); // Tipp neben das Fenster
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
