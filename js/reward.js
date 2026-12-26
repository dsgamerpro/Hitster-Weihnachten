// Belohnungen: Manche Designs muss man sich verdienen (lock im Design). Es gibt zwei Wege:
//
//   Sieg       An diesem Handy hat jemand eine Partie gewonnen.
//   Baustelle  Mit lock.parts: Für jedes Teil gibt es eine kleine Aufgabe. Sind alle beisammen, darf man selbst starten.
//              So entstehen der Mustang in der Werkstatt und Darios Glasfaser-Leitung. Bild und Worte dazu bringt das Design mit.
//
// Abgerechnet wird erst, wenn eine Partie zu Ende ist. Während des Spiels ist davon nichts zu sehen. Gefeiert wird nach
// der Siegerehrung. Wer vorher weitertippt oder die App schließt, sieht die Feier beim nächsten Mal im Hauptmenü.
// Danach steht das Design im Hauptmenü unter „Skins“ zur Auswahl (js/skins.js).
// Wer den geheimen Code kennt, bekommt alles sofort, ohne Feier.
import * as G from './game.js?v=16';
import { $, h, icon, onClosed, openSheet, buzz, burst, fx, animate, pause, calm, toast } from './ui.js?v=16';
import { SKINS, isLocked, setFree, unseen, useSkin } from './skin.js?v=16';
import { sound } from './sound.js?v=16';

const GOLD = ['#ffd978', '#f2b93b', '#fff4cf', '#a35cff', '#d5b3ff', '#c98a1c'];

/**
 * Partie zu Ende: Hat jemand an diesem Handy gewonnen?
 * dev: Kennung dieses Handys beim Spiel mit mehreren Handys. Ohne sie wandert ein Handy im Kreis, dann zählt jeder Sieg.
 */
export function claim(g, dev = '') {
  const mine = g.players.map((_, i) => i).filter((i) => !dev || g.players[i].dev === dev);
  const won = G.champions(g).filter((i) => mine.includes(i));
  for (const s of SKINS.filter((x) => isLocked(x) && !x.lock.parts)) {
    if (!won.length) break;
    setFree(s.id, { who: won.map((i) => g.players[i].name).join(' und '), seen: false });
    if (s.lock.moving && !calm()) new Image().src = s.lock.moving; // bis zur Feier ist das große Bild da
  }
  collect(g, mine);
}

// ---------------------------------------------------------------- Baustellen

const PER_GAME = 2; // mehr Teile je Design gibt es auf einmal nicht, sonst wäre oft schon nach einer Partie alles fertig
const SHOP_KEY = 'merryhits.werkstatt'; // { fabiomustang: ['reifen', 'lack'], darioglasfaser: ['verteiler'], last: zuletzt abgerechnete Partie }
let shop = {};
try { shop = JSON.parse(localStorage.getItem(SHOP_KEY)) || {}; } catch { /* noch keine Teile */ }

/** Teile, die an diesem Handy schon verdient sind */
export const built = (s) => s.lock.parts.filter((p) => Array.isArray(shop[s.id]) && shop[s.id].includes(p.id));

/** Partie zu Ende: neue Teile einbauen. Zu sehen ist davon nur eine Zeile je Design unter den Ergebnissen, und die nur, wenn etwas dazukam. */
function collect(g, mine) {
  const box = $('#endParts');
  box.replaceChildren();
  const last = g.log.map((l) => `${l.p}${l.id}`).join();
  if (shop.last === last) return; // Seite bei der Siegerehrung neu geladen
  const did = mine.map((i) => G.feats(g, i));
  for (const skin of SKINS.filter((s) => s.lock && s.lock.parts && isLocked(s))) {
    const { parts, words } = skin.lock;
    const had = built(skin);
    const fresh = parts.filter((p) => !had.includes(p) && did.some(p.got)).slice(0, PER_GAME);
    if (!fresh.length) continue;
    shop = { ...shop, [skin.id]: [...had, ...fresh].map((p) => p.id), last };
    const n = had.length + fresh.length;
    if (n === parts.length) { setFree(skin.id, { who: '', seen: false }); continue; } // gleich wird gefeiert
    box.append(h('button', { class: 'end-parts', type: 'button', onclick: () => openShop(skin) },
      h('img', { src: fresh[0].pic, alt: '', width: 44, height: 44 }),
      h('span', {}, h('b', { text: `${words.fresh}: ${fresh.map((p) => p.name).join(' und ')}` }), h('small', { text: `${n} von ${parts.length} ${words.many} für ${skin.label}` }))));
  }
  if (shop.last !== last) return;
  try { localStorage.setItem(SHOP_KEY, JSON.stringify(shop)); } catch { /* gilt dann bis zum Neuladen */ }
}

/** Baustelle zeigen: Was ist schon da, was fehlt noch? */
export function openShop(skin) {
  const { parts, words, picture, look } = skin.lock;
  const done = built(skin);
  $('#sheet-shop-t').textContent = words.place;
  $('#shopPic').className = `shop-pic ${look}`;
  $('#shopPic').innerHTML = picture(done.map((p) => p.id));
  $('#shopInfo').textContent = words.status(done.length);
  $('#shopRule').textContent = words.rule;
  $('#shopParts').replaceChildren(...parts.map((p) => {
    const ok = done.includes(p);
    return h('li', { class: ok ? 'done' : '' }, h('img', { src: p.pic, alt: '', width: 44, height: 44 }), h('div', {}, h('b', { text: p.name }), h('small', { text: p.how })), ok ? icon('check') : null, h('span', { class: 'sr', text: ok ? ' geschafft' : ' fehlt noch' }));
  }));
  openSheet('sheet-shop');
}

// ---------------------------------------------------------------- Geheimer Code

// Hier steht nur der Fingerabdruck (SHA-256). Der Code selbst gehört nicht ins Projekt, das kann jeder lesen.
const CODE = 'f6428d421171e2e0bfecfd11e57b91aa11606f7c1c4c5877eb1c2b2fcc640adb';

/** Stimmt der Code, ist auf diesem Handy alles frei, auch spätere Belohnungen. Großschreibung, Leerzeichen und Striche sind egal. */
export async function redeem(text) {
  const plain = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`merryhits-code-1:${plain}`));
  if ([...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') !== CODE) return false;
  setFree('alles', { seen: true });
  return true;
}

// ---------------------------------------------------------------- Feier

let party = null; // gerade gefeiertes Design

/** Feier zeigen, falls eine aussteht. */
export async function celebrate() {
  const box = $('#reveal');
  const news = unseen();
  if (!news || document.querySelector('dialog[open]')) return;
  const { skin, who } = news;
  const { lock } = skin;
  party = skin;

  // Zwei Bilder übereinander: Das bewegte ist groß und kommt erst dazu, wenn es ganz da ist
  const pic = $('.reveal-luna', box);
  const [still, moving, foil] = pic.children;
  still.src = lock.still;
  still.hidden = false;
  moving.hidden = true;
  foil.hidden = !lock.foil;
  if (lock.foil) foil.style.setProperty('--mask', `url("${new URL(lock.foil, document.baseURI)}")`);
  $('#revealLights').replaceChildren(...(lock.lights || []).map(([x, y, r]) => h('i', { style: `left:${x}%;top:${y}%;--r:${r}%` })));
  $('#revealTitle').textContent = skin.label;
  $('#revealText').textContent = lock.text ? lock.text : `${who ? `${who} hat gewonnen!` : 'Gewonnen!'} Zur Belohnung gibt es einen neuen Skin mit eigenen Bildern und Klängen, dazu ein neues Profilbild.`;
  box.className = `reveal ${lock.look || ''} ${lock.parts ? 'garage' : ''}`;
  const start = $('#revealStart');
  start.hidden = !lock.parts;
  $('#revealSpeed').textContent = lock.ticker ? lock.ticker[0] : '';
  if (lock.parts) {
    const [big, small, aria] = lock.words.start;
    $('#revealNote').textContent = lock.words.ready;
    start.replaceChildren(h('b', { text: big }), h('small', { text: small }));
    start.setAttribute('aria-label', aria);
  }
  box.showModal();

  // Fertig gebaut: Den Motor oder das Licht macht man selbst an
  if (lock.parts) {
    if (!(await started(box))) return;
    box.classList.add('cranking');
  }
  sound(lock.sound || 'unlock');

  // Erst ein Schattenriss, der wackelt, dann geht das Licht an
  const { dark = 1150, tremble = 0.7 } = lock;
  animate(pic, [0, -2, 2, -3, 3, -4, 4, 0].map((r, i) => ({ transform: lock.parts ? `scale(${0.94 + i * 0.004}) translate(${r * tremble}px, ${(i % 2 ? 2 : -1) * tremble}px)` : `scale(${0.8 + i * 0.012}) rotate(${r}deg)` })), { duration: dark, easing: 'ease-in', fill: 'none' });
  const ticks = (lock.ticker || []).slice(1).map((v, i, all) => setTimeout(() => { $('#revealSpeed').textContent = v; }, dark * (0.5 + (0.45 * i) / (all.length - 1))));
  await new Promise((done) => { setTimeout(done, dark); });
  ticks.forEach(clearTimeout);
  if (!box.open) return;
  box.classList.remove('garage', 'cranking');
  box.classList.add('open');
  buzz([60, 40, 60, 40, 200]);
  if (lock.moving && !calm()) {
    moving.onload = () => { if (box.open) { moving.hidden = false; still.hidden = true; } };
    moving.src = lock.moving;
  }
  const colors = lock.colors || GOLD;
  animate(pic, [{ transform: 'scale(0.88)' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 620, fill: 'none' });
  burst(pic, 80, colors);
  await pause(420);
  if (box.open) burst(pic, 60, colors);
}

/** Wartet auf den Startknopf. Ergebnis: false, wenn das Fenster vorher zugeht */
function started(box) {
  return new Promise((resolve) => {
    $('#revealStart').onclick = () => { $('#revealStart').onclick = null; resolve(true); };
    // Die Meldung kann noch von der Feier davor stammen und verspätet kommen. Dann ist das Fenster schon wieder offen
    const shut = () => { if (box.open) return; box.removeEventListener('close', shut); resolve(false); };
    box.addEventListener('close', shut);
  });
}

/** Feier beenden. wear: das neue Design gleich anziehen */
function finish(wear) {
  if (!party) return;
  const { id, label } = party;
  party = null;
  setFree(id, { seen: true }); // erst jetzt: Wer die App mitten in der Feier schließt, sieht sie noch einmal
  const box = $('#reveal');
  if (box.open) box.close();
  $('.reveal-luna', box).children[1].removeAttribute('src'); // das bewegte Bild nicht weiterlaufen lassen
  // Vielleicht wurden gleich zwei freigespielt
  setTimeout(() => { if (['menu', 'end'].includes(document.body.dataset.screen)) celebrate(); }, 900);
  if (!wear) { toast('Dein neuer Skin wartet im Hauptmenü unter „Skins“.'); return; }
  useSkin(id);
  sound('start');
  fx('worn');
  toast(`${label} ist jetzt dein Skin.`);
}

export function initReward() {
  $('#revealGo').addEventListener('click', () => finish(true));
  $('#revealLater').addEventListener('click', () => finish(false));
  onClosed($('#reveal'), () => finish(false)); // Esc-Taste oder Zurück-Geste
}
