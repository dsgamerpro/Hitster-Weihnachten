// Der Skins-Bereich im Hauptmenü: oben groß der Skin, den man gerade ansieht, darunter die ganze Sammlung.
// Antippen heißt ansehen, „Anziehen“ wechselt. Gesperrte Skins stehen als Schattenriss dabei und verraten, wie man sie bekommt.
import { $, h, icon, animate, burst, fx, toast, calm } from './ui.js?v=17';
import { SKINS, currentSkin, useSkin, isLocked } from './skin.js?v=17';
import { built, openShop, redeem } from './reward.js?v=17';
import { sound } from './sound.js?v=17';

/** Stufen, von „von Anfang an dabei“ bis „hart erarbeitet“ (rank in skin.js) */
const RANKS = { basis: 'Basis', figur: 'Charakter', legende: 'Legendär', holo: 'Holo' };
const SEEN = 'merryhits.spind'; // Skins, die dieses Handy hier schon gesehen hat. Neue tragen ein Schild
let picked = null;

const owned = () => SKINS.filter((s) => !isLocked(s));
const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN)); } catch { return null; } };
const setSeen = (list) => { try { localStorage.setItem(SEEN, JSON.stringify(list)); } catch { /* dann steht das Schild noch einmal da */ } };
/** Skins, die seit dem letzten Besuch dazugekommen sind */
export function newSkins() {
  const known = seen();
  if (!known) { setSeen(owned().map((s) => s.id)); return []; }
  return owned().filter((s) => !known.includes(s.id));
}

const face = (s) => (isLocked(s) ? s.lock.shadow : (s.pics && s.pics.idle) || `${s.icons}/icon.svg`);
const look = (s) => `rank-${s.rank} ${isLocked(s) ? 'locked' : ''} ${s.pics ? '' : 'plain'}`;

// ---------------------------------------------------------------- Vorschau

function drawHero(dir = 0) {
  const s = picked;
  const locked = isLocked(s);
  const on = s === currentSkin();
  const box = $('#skinHero');
  box.className = `skin-hero ${look(s)}`;
  box.style.setProperty('--scene', s.scene);
  const img = $('#heroPic');
  img.src = locked ? s.lock.shadow : (s.pics && s.pics.dj) || `${s.icons}/icon.svg`;
  $('#heroRank').textContent = RANKS[s.rank];
  $('#heroName').textContent = s.label;
  $('#heroAbout').textContent = locked ? `${s.lock.how}.` : s.about;
  const extras = [s.pics && 'Eigene Figur', s.sounds && 'Eigene Töne', s.fx && 'Effekte', s.foil && 'Holo-Folie'].filter(Boolean);
  $('#heroExtras').replaceChildren(...extras.map((x) => h('li', { text: x })));

  const { parts, words } = s.lock || {};
  const bar = $('#heroBar');
  bar.hidden = !(locked && parts);
  if (locked && parts) {
    const n = built(s).length;
    bar.style.setProperty('--part', n / parts.length);
    $('b', bar).textContent = `${n} von ${parts.length} ${words.many}`;
  }
  const btn = $('#btnWear');
  btn.disabled = on || (locked && !parts);
  btn.dataset.sound = locked ? 'tap' : 'none';
  btn.replaceChildren(icon(locked ? (parts ? 'play' : 'lock') : on ? 'check' : 'shirt'), h('span', { text: locked ? (parts ? words.open : 'Noch gesperrt') : on ? 'Angezogen' : 'Anziehen' }));
  if (dir !== null) animate(img, [{ transform: `translateX(${dir * 46}px) scale(0.86)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'none' });
}

// ---------------------------------------------------------------- Sammlung

function drawGrid() {
  const fresh = newSkins();
  const n = owned().length;
  $('#skinCount').textContent = `${n} von ${SKINS.length}`;
  $('#skinCount').setAttribute('aria-label', `${n} von ${SKINS.length} Skins gehören dir`);
  $('#skins').replaceChildren(...SKINS.map((s) => {
    const locked = isLocked(s);
    const on = s === currentSkin();
    const parts = locked && s.lock.parts;
    return h('button', {
      type: 'button', class: `skin-tile ${look(s)} ${on ? 'on' : ''}`, style: `--scene:${s.scene}`, 'data-id': s.id, 'aria-pressed': s === picked,
      'aria-label': `${s.label}, ${RANKS[s.rank]}${locked ? `, noch gesperrt. ${s.lock.how}` : on ? ', angezogen' : ''}`, onclick: () => pick(s),
    }, h('span', { class: 'pic' }, h('img', { src: face(s), alt: '', width: 96, height: 96, loading: 'lazy', draggable: 'false' }),
      parts && h('em', { style: `--part:${built(s).length / parts.length}` }),
      locked ? icon('lock') : on ? icon('check') : fresh.includes(s) ? h('i', { text: 'Neu' }) : null),
    h('b', { text: s.label }));
  }));
}
function mark() { for (const b of $('#skins').children) b.setAttribute('aria-pressed', b.dataset.id === picked.id); }

function pick(s, dir = 0) {
  if (s === picked) return;
  picked = s;
  drawHero(dir);
  mark();
  const b = $(`#skins [data-id="${s.id}"]`);
  if (b && dir) b.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  if (!dir) window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); // die Vorschau steht oben
}
/** Zum Nachbarn, am Ende geht es vorn weiter */
function turn(d) { pick(SKINS[(SKINS.indexOf(picked) + d + SKINS.length) % SKINS.length], d); sound('tap'); }

function wear() {
  const s = picked;
  if (isLocked(s)) { if (s.lock.parts) openShop(s); return; }
  if (s === currentSkin()) return;
  useSkin(s.id);
  sound('start'); // so klingt er
  fx('worn');
  drawHero(null);
  drawGrid();
  animate($('#heroPic'), [{ transform: 'scale(1)' }, { transform: 'scale(1.09) rotate(-2deg)' }, { transform: 'none' }], { duration: 420, fill: 'none' });
}

export function openSkins() {
  picked = currentSkin();
  $('#codeForm').hidden = true;
  drawHero(null);
  drawGrid();
  setSeen(owned().map((s) => s.id));
}

export function initSkins() {
  $('#btnWear').addEventListener('click', wear);
  $('#heroPrev').addEventListener('click', () => turn(-1));
  $('#heroNext').addEventListener('click', () => turn(1));
  // Wischen über die Vorschau blättert
  const stageBox = $('#heroStage');
  let from = null;
  stageBox.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  stageBox.addEventListener('pointerup', (e) => {
    if (!from) return;
    const dx = e.clientX - from[0];
    const dy = e.clientY - from[1];
    from = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) turn(dx < 0 ? 1 : -1);
  });
  stageBox.addEventListener('pointercancel', () => { from = null; });
  initCode();
}

// ---------------------------------------------------------------- Geheimer Code

/** Fünfmal schnell auf die Überschrift tippen, dann erscheint ein kleines Feld */
function initCode() {
  let taps = 0;
  let last = 0;
  $('#skinTitle').addEventListener('click', () => {
    taps = Date.now() - last < 900 ? taps + 1 : 1;
    last = Date.now();
    if (taps < 5) return;
    taps = 0;
    if (!SKINS.some(isLocked)) { toast('Hier ist schon alles freigeschaltet.'); return; }
    $('#codeText').value = '';
    $('#codeForm').hidden = false;
    $('#codeText').focus();
  });
  $('#codeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const field = $('#codeText');
    if (!field.value.trim()) return;
    const news = SKINS.filter(isLocked);
    if (!(await redeem(field.value))) {
      toast('Der Code stimmt nicht.');
      animate(field, [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, fill: 'none' });
      return;
    }
    field.blur();
    $('#codeForm').hidden = true;
    [picked] = news;
    drawHero(0);
    drawGrid();
    window.scrollTo(0, 0);
    sound('unlock');
    burst($('#heroPic'));
    toast(`Freigeschaltet: ${news.map((s) => s.label).join(', ').replace(/, ([^,]*)$/, ' und $1')}`);
    setSeen(owned().map((s) => s.id));
  });
}
