// Designs: Welches ist gerade an, und was gehört dazu? Farben und Muster (skin.css), Texte, Bilder, Deko, Töne.
// Neues Design: Ordner unter skins/ anlegen und hier in die Liste eintragen, siehe README.
import weihnachten from '../skins/weihnachten/skin.js?v=24';
import standard from '../skins/standard/skin.js?v=24';
import lunastandard from '../skins/lunastandard/skin.js?v=24';
import lunaretro from '../skins/lunaretro/skin.js?v=24';
import fabiostandard from '../skins/fabiostandard/skin.js?v=24';
import dariostandard from '../skins/dariostandard/skin.js?v=24';
import evastandard from '../skins/evastandard/skin.js?v=24';
import davidstandard from '../skins/davidstandard/skin.js?v=24';
import renastandard from '../skins/renastandard/skin.js?v=24';
import lunalegende from '../skins/lunalegende/skin.js?v=24';
import fabiomustang from '../skins/fabiomustang/skin.js?v=24';
import darioglasfaser from '../skins/darioglasfaser/skin.js?v=24';
import evataifun from '../skins/evataifun/skin.js?v=24';
import renasuperwoman from '../skins/renasuperwoman/skin.js?v=24';
import davideismeister from '../skins/davideismeister/skin.js?v=24';

export const SKINS = [weihnachten, standard, lunastandard, lunaretro, fabiostandard, dariostandard, evastandard, davidstandard, renastandard, lunalegende, fabiomustang, darioglasfaser, evataifun, renasuperwoman, davideismeister]; // Belohnungen ans Ende
const VERSION = '?v=24';
const KEY = 'merryhits.design'; // liest auch der Kopf von index.html, damit gleich die richtigen Farben da sind

const byId = (id) => SKINS.find((s) => s.id === id);

// Manche Designs sind eine Belohnung (lock im Design). Gemerkt wird, wer sie freigespielt hat und ob die Feier dazu schon lief.
const FREE_KEY = 'merryhits.frei'; // { lunalegende: { who: 'Mama', seen: true } }, mit dem geheimen Code dazu { alles: { seen: true } }
let free = {};
try { free = JSON.parse(localStorage.getItem(FREE_KEY)) || {}; } catch { /* noch nichts */ }
export const isLocked = (s) => !!s.lock && !free[s.id] && !free.alles;
/** Belohnung merken: { who } beim Freispielen, { seen: true } nach der Feier. */
export function setFree(id, patch) {
  free = { ...free, [id]: { ...free[id], ...patch } };
  try { localStorage.setItem(FREE_KEY, JSON.stringify(free)); } catch { /* gilt dann bis zum Neuladen */ }
}
/** Freigespielt, aber noch nicht gefeiert: { skin, who } oder null. id: nur dieses Design ansehen */
export const unseen = (id = '') => { const s = SKINS.find((x) => x.lock && (!id || x.id === id) && free[x.id] && !free[x.id].seen); return s ? { skin: s, who: free[s.id].who || '' } : null; };

const chosen = () => { try { const s = byId(localStorage.getItem(KEY)); return s && !isLocked(s) ? s : null; } catch { return null; } };

let skin = chosen() || SKINS[0];
const listeners = [];

export const currentSkin = () => skin;
export const onSkin = (fn) => { listeners.push(fn); };

const dig = (texts, key) => key.split('.').reduce((o, k) => (o === undefined ? o : o[k]), texts);

/** Text des Designs, z. B. t('pick.title') oder t('pick.left', 12). Fehlt er dort, gilt der aus dem Standard-Design. */
export function t(key, ...args) {
  const v = dig(skin.texts, key) ?? dig(standard.texts, key);
  return typeof v === 'function' ? v(...args) : v;
}

/**
 * Maskottchen: Bild des Designs zeigen, z. B. showPic(img, 'correct'). Hat das Design keins, bleibt der Platz leer.
 * Alle <img data-pic="…"> der Seite füllen sich beim Designwechsel von selbst.
 */
export function showPic(img, name = img.dataset.pic) {
  img.dataset.pic = name;
  const src = skin.pics && skin.pics[name] ? skin.pics[name] + VERSION : '';
  if (!src) { img.hidden = true; img.removeAttribute('src'); return; }
  if (img.getAttribute('src') !== src) img.src = src;
  img.hidden = false;
}

/** Bilder des Designs schon laden, bevor sie gebraucht werden. Mitten im Spiel soll nichts nachkommen. */
let loaded = [];
function preload() {
  const all = Object.values(skin.pics || {});
  loaded = all.map((src) => { const i = new Image(); i.src = src + VERSION; return i; });
}

/** Eigener Ton des Designs oder keiner. */
export const skinSound = (name) => (skin.sounds && skin.sounds[name]) || (standard.sounds && standard.sounds[name]);

/** Design wechseln, auch für den nächsten Start. Es gilt nur für dieses Handy: Spielen mehrere zusammen, behält jeder seins. */
export function useSkin(id) {
  const next = byId(id) || SKINS[0];
  try { localStorage.setItem(KEY, next.id); } catch { /* gilt dann bis zum Neuladen */ }
  if (next === skin && document.documentElement.dataset.skin === next.id) return;
  skin = next;
  paint();
  listeners.forEach((fn) => fn(skin));
}

// ---------------------------------------------------------------- Anwenden

const one = (s) => document.querySelector(s);
let asleep = () => {}; // was das letzte Design beim Ausziehen aufräumen möchte (wake in skin.js)

function paint() {
  const art = { ...standard.art, ...skin.art };
  document.documentElement.dataset.skin = skin.id;
  document.documentElement.toggleAttribute('data-mascot', !!skin.pics);
  document.documentElement.toggleAttribute('data-foil', !!skin.foil);

  const href = `skins/${skin.id}/skin.css${VERSION}`;
  const old = one('#skinCss');
  if (old.getAttribute('href') !== href) {
    // Erst laden, dann das alte wegnehmen: So steht die App nie ohne Farben da
    const css = old.cloneNode();
    css.setAttribute('href', href);
    old.id = '';
    css.addEventListener('load', () => old.remove());
    css.addEventListener('error', () => old.remove());
    old.after(css);
  }

  one('#i-hat').innerHTML = art.hat;
  one('#i-crown').innerHTML = art.crown;
  one('#tplBow').content.querySelector('svg').innerHTML = art.seal;
  one('#tplDisc').content.querySelector('.label-art').innerHTML = art.label;
  document.querySelectorAll('.label-art').forEach((x) => { x.innerHTML = art.label; });
  document.querySelectorAll('[data-pic]').forEach((x) => showPic(x));
  document.querySelectorAll('[data-t]').forEach((x) => { x.textContent = t(x.dataset.t); });

  one('meta[name="theme-color"]').content = skin.color;
  one('meta[name="apple-mobile-web-app-status-bar-style"]').content = skin.dark ? 'black' : 'default';
  one('link[rel="manifest"]').setAttribute('href', skin.manifest + VERSION);
  one('link[rel="icon"]').setAttribute('href', `${skin.icons}/icon.svg${VERSION}`);
  one('link[rel="apple-touch-icon"]').setAttribute('href', `${skin.icons}/apple-touch-icon.png${VERSION}`);

  asleep();
  asleep = (skin.wake && skin.wake()) || (() => {});
  skin.back(one('#dekoBack'));
  skin.top(one('#dekoTop'));
  preload();
}

/** Einmal beim Start. */
export function initSkin() {
  paint();
  let lastW = window.innerWidth;
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastW) < 8) return;
      lastW = window.innerWidth;
      skin.top(one('#dekoTop'));
    }, 150);
  });
}
