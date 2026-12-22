// Designs: Welches ist gerade an, und was gehört dazu? Farben und Muster (skin.css), Texte, Bilder, Deko, Töne.
// Neues Design: Ordner unter skins/ anlegen und hier in die Liste eintragen, siehe README.
import weihnachten from '../skins/weihnachten/skin.js?v=9';
import standard from '../skins/standard/skin.js?v=9';
import lunastandard from '../skins/lunastandard/skin.js?v=9';
import lunaretro from '../skins/lunaretro/skin.js?v=9';
import lunalegende from '../skins/lunalegende/skin.js?v=9';

export const SKINS = [weihnachten, standard, lunastandard, lunaretro, lunalegende];
const VERSION = '?v=9';
const KEY = 'merryhits.design'; // liest auch der Kopf von index.html, damit gleich die richtigen Farben da sind

const byId = (id) => SKINS.find((s) => s.id === id);

// Manche Designs sind eine Belohnung (lock im Design). Gemerkt wird, wer sie freigespielt hat und ob die Feier dazu schon lief.
const FREE_KEY = 'merryhits.frei'; // { lunalegende: { who: 'Mama', seen: true } }
let free = {};
try { free = JSON.parse(localStorage.getItem(FREE_KEY)) || {}; } catch { /* noch nichts */ }
export const isLocked = (s) => !!s.lock && !free[s.id];
/** Belohnung merken: { who } beim Freispielen, { seen: true } nach der Feier. */
export function setFree(id, patch) {
  free = { ...free, [id]: { ...free[id], ...patch } };
  try { localStorage.setItem(FREE_KEY, JSON.stringify(free)); } catch { /* gilt dann bis zum Neuladen */ }
}
/** Freigespielt, aber noch nicht gefeiert: { skin, who } oder null */
export const unseen = () => { const s = SKINS.find((x) => x.lock && free[x.id] && !free[x.id].seen); return s ? { skin: s, who: free[s.id].who || '' } : null; };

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

/** Design wechseln. remember: auch beim nächsten Start. Gäste übernehmen das Design des Gastgebers nur für die Partie. */
export function useSkin(id, { remember = true } = {}) {
  const next = byId(id) || SKINS[0];
  if (remember) { try { localStorage.setItem(KEY, next.id); } catch { /* egal */ } }
  if (next === skin && document.documentElement.dataset.skin === next.id) return;
  skin = next;
  paint();
  listeners.forEach((fn) => fn(skin));
}

/** Design für später merken, ohne jetzt zu wechseln (Gäste sehen gerade das des Gastgebers). */
export function keepSkin(id) { try { localStorage.setItem(KEY, id); } catch { /* egal */ } }

/** Nach einer Partie als Gast: wieder das eigene Design. */
export const ownSkin = () => useSkin((chosen() || SKINS[0]).id, { remember: false });

// ---------------------------------------------------------------- Anwenden

const one = (s) => document.querySelector(s);

function paint() {
  const art = { ...standard.art, ...skin.art };
  document.documentElement.dataset.skin = skin.id;
  document.documentElement.toggleAttribute('data-mascot', !!skin.pics);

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

  const title = `${t('name')} – ${t('edition')}`;
  document.title = title;
  one('meta[name="theme-color"]').content = skin.color;
  one('meta[name="apple-mobile-web-app-status-bar-style"]').content = skin.dark ? 'black' : 'default';
  one('meta[name="apple-mobile-web-app-title"]').content = t('name');
  one('link[rel="manifest"]').setAttribute('href', skin.manifest + VERSION);
  one('link[rel="icon"]').setAttribute('href', `${skin.icons}/icon.svg${VERSION}`);
  one('link[rel="apple-touch-icon"]').setAttribute('href', `${skin.icons}/apple-touch-icon.png${VERSION}`);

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
