// Profilbilder: Spotify-Bild, eigenes Foto, Figur oder Anfangsbuchstabe.
//
// Ein Bild ist ein kurzer Text, der sich speichern und an andere Handys schicken lässt:
//   ''              noch nichts gewählt: Spotify-Bild, falls es eins gibt, sonst der Buchstabe
//   'spotify'       Bild des Spotify-Kontos auf diesem Handy
//   'https://…'     Spotify-Bild von einem anderen Handy
//   'data:image/…'  eigenes Foto, klein gerechnet
//   'fig:🦊'         Figur
//   'fig:luna'       gezeichnete Figur, Bild liegt bei der App (siehe DRAWN)
//   'abc'           Buchstabe
import * as sp from './spotify.js?v=23';
import { newId } from './net.js?v=23';
import { $, h, icon, toast, openSheet, closeSheet, onClosed } from './ui.js?v=23';
import { SKINS, isLocked } from './skin.js?v=23';

const KEY = 'merryhits.spotifybild'; // { url, name }
const SIZE = 160;                    // Kantenlänge eigener Fotos
const FIGURES = ['🦊', '🐻', '🐼', '🦁', '🐸', '🦉', '🐧', '🐙', '🦄', '🐝', '🦖', '🐳', '🎅', '🤶', '👑', '🎸', '🎧', '🕺', '💃', '🍪', '⭐', '🍀', '🔥', '🚀'];

const DRAWN = { // gezeichnete Figuren
  schneemann: ['skins/weihnachten/img/avatar.svg', 'Schneemann'],
  platte: ['skins/standard/img/avatar.svg', 'Singende Schallplatte'],
  luna: ['skins/lunastandard/img/avatar.webp', 'Luna'],
  lunaretro: ['skins/lunaretro/img/avatar.webp', 'Luna im Retro-Look'],
  fabio: ['skins/fabiostandard/img/avatar.webp', 'Fabio'],
  dario: ['skins/dariostandard/img/avatar.webp', 'Dario'],
  eva: ['skins/evastandard/img/avatar.webp', 'Eva'],
  david: ['skins/davidstandard/img/avatar.webp', 'David'],
  rena: ['skins/renastandard/img/avatar.webp', 'Rena'],
  // Diese gibt es erst mit dem Design zusammen
  lunalegende: ['skins/lunalegende/img/avatar.webp', 'Luna Legendär'],
  fabiomustang: ['skins/fabiomustang/img/avatar.webp', 'Fabio Mustang Holo'],
  darioglasfaser: ['skins/darioglasfaser/img/avatar.webp', 'Dario Ultra Glasfaser'],
  evataifun: ['skins/evataifun/img/avatar.webp', 'Eva & Taifun Holo'],
  renasuperwoman: ['skins/renasuperwoman/img/avatar.webp', 'Rena Superwoman Holo'],
  davideismeister: ['skins/davideismeister/img/avatar.webp', 'David Eismeister Holo'],
};
const lockedFigure = (k) => SKINS.some((s) => s.id === k && isLocked(s));
const drawn = (face) => (typeof face === 'string' && face.startsWith('fig:') && Object.hasOwn(DRAWN, face.slice(4)) ? DRAWN[face.slice(4)] : null);

const ME = 'merryhits.ich'; // wer an diesem Handy sitzt: { id, name, face }

let account = null;
try { account = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* keins */ }
let mine = null;
try { mine = JSON.parse(localStorage.getItem(ME) || 'null'); } catch { /* neu */ }
if (!mine || typeof mine.id !== 'string') mine = { id: newId(), name: '', face: '' };

/** Profil dieses Handys, für das Spiel mit mehreren Handys. face ist noch nicht aufgelöst. */
export const me = () => mine;
export function saveMe(patch) {
  mine = { ...mine, ...patch };
  try { localStorage.setItem(ME, JSON.stringify(mine)); } catch { /* egal */ }
}
saveMe({});

const listeners = [];
export const onAccount = (fn) => { listeners.push(fn); };

const SAFE = /^(https:\/\/[\w.-]+\.(scdn\.co|spotifycdn\.com|fbcdn\.net|fbsbx\.com)\/|data:image\/(jpeg|png|webp|svg\+xml)[;,])/;
/** Nur Bilder von Spotify und eigene Fotos. Was andere Handys schicken, wird nicht blind geladen. */
const safe = (url) => (typeof url === 'string' && url.length < 60_000 && SAFE.test(url) ? url : '');

/** { url, name } des verbundenen Spotify-Kontos oder null */
export const spotifyFace = () => (account && account.url ? account : null);

/** Name und Bild des Spotify-Kontos holen und merken. Liefert das ganze Profil. */
export async function loadAccount() {
  const me = await sp.api('/me');
  keepAccount(me);
  return me;
}
function keepAccount(me) {
  const images = (me && me.images) || [];
  const img = images.find((i) => i.width && i.width >= 120 && i.width <= 400) || images[0];
  account = { url: safe(img && img.url), name: (me && (me.display_name || me.id)) || '' };
  try { localStorage.setItem(KEY, JSON.stringify(account)); } catch { /* egal */ }
  listeners.forEach((fn) => fn());
}
export function forgetAccount() {
  account = null;
  localStorage.removeItem(KEY);
}

/** Bild so auflösen, dass es auch ein anderes Handy zeigen kann. owner: Gehört das Spotify-Konto zu dieser Person? */
export function resolveFace(face, owner = false) {
  if (face === 'spotify' || (!face && owner)) return (account && account.url) || 'abc';
  if (!face) return 'abc';
  if (face === 'abc' || /^fig:.{1,16}$/u.test(face)) return face;
  return safe(face) || 'abc';
}

const initial = (name) => ([...String(name || '').trim()][0] || '?').toUpperCase();

/** Runder Kopf mit Bild, Figur oder Buchstabe. face: schon aufgelöst */
export function faceEl(face, name, cls = 'face') {
  const box = h('i', { class: cls, 'aria-hidden': 'true' });
  if (face && face.startsWith('fig:') && !drawn(face)) { box.textContent = face.slice(4); box.classList.add('fig'); return box; }
  box.textContent = initial(name);
  const url = drawn(face) ? `${drawn(face)[0]}?v=23` : safe(face);
  if (url) {
    const img = h('img', { src: url, alt: '', draggable: 'false', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.remove()); // dann bleibt der Buchstabe
    box.append(img);
  }
  return box;
}

/** Vorhandenen Kopf neu füllen (großes Bild beim Weitergeben). */
export function fillFace(el, face, name) {
  const next = faceEl(face, name);
  el.replaceChildren(...next.childNodes);
  el.classList.toggle('fig', next.classList.contains('fig'));
}

/** Kurzer Schlüssel für ein eigenes Foto, damit es nicht mit jeder Nachricht mitgeschickt wird. Andere Bilder sind selbst kurz genug. */
export function faceKey(face) {
  if (!face || !face.startsWith('data:')) return face || 'abc';
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < face.length; i++) { const c = face.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return `#${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** Foto quadratisch zuschneiden und klein rechnen. */
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error('leer');
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, SIZE, SIZE);
    // Bei Hochformat sitzt der Kopf meist im oberen Drittel
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * 0.35, side, side, 0, 0, SIZE, SIZE);
    for (const q of [0.82, 0.65, 0.45]) {
      const out = c.toDataURL('image/jpeg', q);
      if (out.length < 24_000 || q === 0.45) return out;
    }
  } finally { URL.revokeObjectURL(url); }
  return '';
}

// ---------------------------------------------------------------- Fenster „Profilbild“

let done = null;

/**
 * Profilbild wählen. name: für den Buchstaben, face: aktuelles Bild, color: Farbe der Person
 * login: Funktion, die zur Spotify-Anmeldung führt (falls hier noch kein Konto verbunden ist)
 * Ergebnis: neues Bild oder null, wenn nichts gewählt wurde.
 */
export function chooseFace({ name, face, color, login }) {
  const box = $('#faceChoices');
  const pick = (v) => { const f = done; done = null; closeSheet('sheet-face'); if (f) f(v); };
  const choice = (value, shown, label) => {
    const b = h('button', { type: 'button', class: 'face-choice', 'aria-label': label, onclick: () => pick(value) }, faceEl(shown, name, 'face big'));
    if (face === value) b.classList.add('on');
    return b;
  };
  const sf = spotifyFace();
  $('#faceSpotify').hidden = !sf && !login;
  $('#faceSpotify').replaceChildren(sf ? faceEl(sf.url, sf.name, 'face') : icon('music'), h('span', {}, h('b', { text: sf ? 'Spotify-Bild' : 'Mein Spotify-Bild holen' }), h('small', { text: sf ? `von ${sf.name}` : 'Kurz bei Spotify anmelden' })));
  $('#faceSpotify').onclick = () => { if (sf) pick('spotify'); else { pick(null); login(); } };
  box.style.setProperty('--c', color || 'var(--main)');
  box.replaceChildren(choice('abc', 'abc', 'Buchstabe'), ...Object.entries(DRAWN).filter(([k]) => !lockedFigure(k)).map(([k, [, label]]) => choice(`fig:${k}`, `fig:${k}`, `Figur ${label}`)), ...FIGURES.map((f) => choice(`fig:${f}`, `fig:${f}`, `Figur ${f}`)));
  openSheet('sheet-face');
  return new Promise((resolve) => { done = resolve; });
}

export function initFaces() {
  onClosed($('#sheet-face'), () => { const f = done; done = null; if (f) f(null); });
  $('#facePhoto').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const small = await shrinkPhoto(file);
      const f = done;
      done = null;
      closeSheet('sheet-face');
      if (f) f(small);
    } catch { toast('Dieses Bild lässt sich nicht öffnen. Nimm ein anderes.'); }
  });
}
