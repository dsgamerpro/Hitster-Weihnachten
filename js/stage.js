// Die Bühne: alles, was man während einer Partie sieht. Kopfzeile, Kartenhaufen, Auspacken, Plattenspieler,
// Zeitleiste, Auflösung. Sie kennt keine Regeln und keinen Ablauf, sie zeigt nur.
//
// Den Ablauf steuert, wer sich mit direct() anmeldet: play.js (ein Handy wandert) oder party.js (jeder am
// eigenen Handy). Tippt jemand auf einen Knopf, ruft die Bühne dort die passende Funktion auf.
import { $, h, animate, pause, calm, buzz, burst, fx, fillDisc, plural, setText, preloadCover, stir } from './ui.js?v=17';
import { Pile, giftCard } from './pile.js?v=17';
import { Timeline } from './timeline.js?v=17';
import { sound } from './sound.js?v=17';
import { faceEl, fillFace } from './faces.js?v=17';
import { t, showPic } from './skin.js?v=17';
import { offerLike } from './like.js?v=17';

export const el = {};
const phases = ['handoff', 'pile', 'listen', 'place'];
let ctrl = null;
export let pile;
export let timeline;

/** Steuerung anmelden. Fehlt ihr eine Funktion, passiert beim Tippen nichts. */
export function direct(c) { ctrl = c; }
const call = (name, ...args) => { if (ctrl && ctrl[name]) ctrl[name](...args); };

export function initStage() {
  for (const id of ['screen-game', 'turnName', 'turnInfo', 'timer', 'timerText', 'scores', 'handBox', 'handAvatar', 'handKicker', 'handName', 'handSub', 'handFoot', 'board', 'readyText', 'pileCount', 'deck', 'vinyl', 'arm',
    'listenKicker', 'listenStatus', 'btnRestart', 'alert', 'alertText', 'alertDevices', 'alertSwap', 'btnPlace', 'btnPass', 'listenFoot', 'vinylMini', 'nowTitle', 'nowInfo', 'dock', 'btnConfirm', 'verdict',
    'verdictTitle', 'verdictText', 'verdictAll', 'verdictWait', 'btnWrong', 'btnNext', 'nextText', 'tl', 'tlScroll', 'dockCard', 'btnBack', 'btnReady', 'pile', 'waitFoot', 'waitText', 'btnForce', 'forceText', 'netNote', 'netText', 'btnTake', 'alertLogin', 'handPic', 'deckPic', 'nowPic', 'verdictPic']) el[id] = document.getElementById(id);

  pile = new Pile(el.pile, { onPick: (id, card) => call('pick', id, card), onMove: (id, x, y) => call('move', id, x, y) });
  timeline = new Timeline({
    list: el.tl, scroller: el.tlScroll, dockCard: el.dockCard,
    info: (id) => ctrl.song(id),
    onSelect: (slot) => call('select', slot),
  });
  const on = (node, name) => node.addEventListener('click', () => call(name));
  on(el.btnReady, 'ready');
  on(el.vinyl, 'toggle');
  on(el.vinylMini, 'toggle');
  on(el.btnRestart, 'restart');
  on(el.btnPlace, 'toPlace');
  on(el.btnBack, 'toListen');
  on(el.btnConfirm, 'confirm');
  on(el.btnNext, 'next');
  on($('#alertRetry'), 'retry');
  on(el.alertSwap, 'swap');
  on(el.btnForce, 'force');
  on(el.btnTake, 'take');
  on(el.btnWrong, 'wrong');
  el.btnPass.addEventListener('click', onPass);
}

// Spielen mehrere Handys mit, bleiben die der Zuschauer still
let quiet = false;
export function setQuiet(v) { quiet = v; }
const play = (name, ...args) => { if (!quiet) sound(name, ...args); };
/** Geräusch zu einer Bewegung: Fällt die Bewegung weg („Bewegung reduzieren“), bleibt es still. */
const moving = (name) => { if (!calm()) play(name); };

// ---------------------------------------------------------------- Kopfzeile: wer ist dran, Punktestand, Zeit

/** players: [{ name, color, face, n: Karten, on: ist dran, off: nicht verbunden, done: hat abgegeben }] */
export function head({ title, info, players, goal }) {
  el.turnName.textContent = title;
  el.turnInfo.textContent = info;
  const roomy = players.length <= 3;
  el.scores.replaceChildren(...players.map((q) => h('li', {
    class: `${q.on ? 'on' : ''} ${q.off ? 'off' : ''} ${q.done ? 'done' : ''}`, style: `--c:${q.color}; --part:${Math.min(1, q.n / goal)}`, 'aria-label': `${q.name}: ${plural(q.n, 'Karte', 'Karten')}`,
  }, roomy && q.face && q.face !== 'abc' && faceEl(q.face, q.name), h('span', { text: q.name }), h('b', { text: q.n }))));
  const cols = players.length < 6 ? players.length : Math.ceil(players.length / 2); // ab sechs Personen zwei Reihen
  el.scores.style.setProperty('--cols', cols);
  el.scores.classList.toggle('tight', cols > 3);
}

export function bumpScore(i) {
  const b = el.scores.children[i] && $('b', el.scores.children[i]);
  if (b) animate(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 480, fill: 'none' });
}

export function setPhase(name) {
  stir();
  el['screen-game'].dataset.phase = name;
  document.body.dataset.phase = name;
  phases.forEach((p) => { $('#phase-' + p).hidden = p !== name; });
  el.waitFoot.hidden = true;
}
export const phaseNow = () => el['screen-game'].dataset.phase;

/** left: verbleibende Sekunden, limit: Zeitlimit oder 0 für „keine Uhr“ */
export function timer(left, limit) {
  el.timer.hidden = !limit;
  if (!limit) return;
  // Nur einmal je Sekunde anfassen: Alles andere kostet Akku und ist nicht zu sehen
  const s = Math.max(0, Math.ceil(left));
  if (!setText(el.timerText, s)) return;
  $('.left', el.timer).style.strokeDashoffset = (100 - (s / limit) * 100).toFixed(1);
  el.timer.classList.toggle('hurry', s <= 10);
}

let lastBeep = 0;
export function resetBeep() { lastBeep = 0; }
/** Die letzten fünf Sekunden ticken hörbar. */
export function countDown(left) {
  if (left < 1 || left > 5 || left === lastBeep) return;
  lastBeep = left;
  sound('clock', left);
}

// ---------------------------------------------------------------- Wer ist dran

/** Großes Bild, Name und Punktestand. button: Aufschrift, ohne sie gibt es keinen Knopf. */
export function handoff({ kicker, player, sub = '', button, players, goal, solo = false, fresh = true }) {
  setPhase('handoff');
  fillFace(el.handAvatar, player.face, player.name);
  el.handAvatar.style.setProperty('--c', player.color);
  el.handKicker.textContent = kicker;
  el.handName.textContent = player.name;
  el.handSub.textContent = sub;
  el.handSub.hidden = !sub;
  el.handFoot.hidden = !button;
  el.readyText.textContent = button || '';
  showPic(el.handPic, players.length > 5 ? '' : button ? 'idle' : 'waiting'); // bei vielen Namen wäre es zu eng
  const best = Math.max(...players.map((q) => q.n));
  el.board.replaceChildren(...players.map((q) => h('li', { class: `${q.on ? 'on' : ''} ${q.off ? 'off' : ''}`, style: `--c:${q.color}; --part:${Math.min(1, q.n / goal)}` },
    faceEl(q.face, q.name), h('span', { class: 'bn' }, h('b', { text: q.name }), h('em')),
    h('span', { class: 'bc' }, q.n === best && best > 1 && !solo ? h('span', { class: 'lead', text: '★', 'aria-label': 'führt' }) : null, h('b', { text: q.n }), h('small', { text: ` / ${goal}` })))));
  if (fresh) animate(el.handBox, [{ transform: 'scale(.4) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.5,.4,1)' });
}

// ---------------------------------------------------------------- Haufen und Auspacken

export function showPile(cards, left, deal) {
  setPhase('pile');
  el.pileCount.textContent = t('pick.left', left);
  pile.render(cards, { deal });
  if (deal) play('deal', cards.length);
}

/**
 * Verpackte Platte öffnen, Schallplatte herausziehen und auf den Teller legen.
 * from: wo die Karte lag, size: wie groß sie war, gone(): Partie wurde inzwischen verlassen
 */
export async function unwrap(from, size, design, gone) {
  const box = h('div', { class: 'unwrap', 'aria-hidden': 'true' });
  const W = window.innerWidth;
  const H = window.innerHeight;
  const big = Math.min(W * 0.62, H * 0.36, 260);
  const cx = W / 2;
  const cy = H * 0.46;

  // Hülle mit Platte liegt schon unter der Verpackung
  const sleeve = h('div', { class: `sleeve g${design}` }, h('span', { text: '?' }));
  const disc = h('div', { class: 'vinyl flying' });
  fillDisc(disc, '?');
  const gift = giftCard(design);
  const half = (side) => { const x = giftCard(design); x.classList.add('half', side); return x; };
  for (const x of [disc, sleeve, gift]) x.style.cssText = `left:${cx}px;top:${cy}px;width:${big}px;height:${big}px`;
  gift.style.setProperty('--card', big + 'px');
  disc.style.setProperty('--disc', big * 0.94 + 'px');
  disc.style.width = disc.style.height = big * 0.94 + 'px';
  box.append(gift);
  document.body.append(box);
  el.deck.classList.add('empty');

  const fx = from.left + from.width / 2 - cx;
  const fy = from.top + from.height / 2 - cy;
  await animate(gift, [{ transform: `translate(-50%,-50%) translate(${fx}px,${fy}px) scale(${size / big})` }, { transform: 'translate(-50%,-50%)' }], 380);
  if (gone()) return;
  // Schütteln: Was ist wohl drin?
  moving('rattle');
  await animate(gift, [0, -5, 5, -4, 4, 0].map((r) => ({ transform: `translate(-50%,-50%) rotate(${r}deg)` })), { duration: 360, easing: 'ease-in-out' });
  if (gone()) return;
  // Schleife oder Aufkleber ab, Verpackung links und rechts weg
  const l = half('l');
  const r = half('r');
  for (const x of [l, r]) { x.style.cssText = gift.style.cssText; }
  const bow = $('.bow', gift).cloneNode(true);
  const bowBox = h('div', { class: 'bow-box' }, bow);
  bowBox.style.cssText = gift.style.cssText;
  box.prepend(disc, sleeve);
  gift.replaceWith(l, r, bowBox);
  buzz([10, 40, 20]);
  play('unwrap');
  burst(sleeve, 26);
  const T = 'translate(-50%,-50%)';
  await Promise.all([
    animate(bowBox, [{ transform: T, opacity: 1 }, { transform: `${T} translateY(-${big * 0.75}px) rotate(50deg) scale(1.3)`, opacity: 0 }], 520),
    animate(l, [{ transform: T, opacity: 1 }, { transform: `${T} translate(-${W * 0.75}px, 60px) rotate(-38deg)`, opacity: 0.2 }], { duration: 560, delay: 90 }),
    animate(r, [{ transform: T, opacity: 1 }, { transform: `${T} translate(${W * 0.75}px, 60px) rotate(38deg)`, opacity: 0.2 }], { duration: 560, delay: 90 }),
    animate(sleeve, [{ transform: `${T} scale(.94)` }, { transform: `${T} scale(1)` }], { duration: 420, delay: 90 }),
  ]);
  if (gone()) return;
  // Platte aus der Hülle ziehen …
  moving('slide');
  await animate(disc, [{ transform: T }, { transform: `${T} translateY(-${big * 0.62}px) rotate(40deg)` }], 420);
  if (gone()) return;
  // … und auf den Plattenteller legen
  box.append(disc);
  const to = el.vinyl.getBoundingClientRect();
  const tx = to.left + to.width / 2 - cx;
  const ty = to.top + to.height / 2 - cy;
  await Promise.all([
    animate(sleeve, [{ transform: T, opacity: 1 }, { transform: `${T} translateY(${H * 0.6}px) rotate(12deg)`, opacity: 0 }], 480),
    animate(disc, [{ transform: `${T} translateY(-${big * 0.62}px) rotate(40deg)` }, { transform: `${T} translate(${tx}px,${ty}px) rotate(180deg) scale(${to.width / (big * 0.94)})` }], { duration: 560, easing: 'cubic-bezier(.4,.1,.3,1)' }),
  ]);
  if (gone()) return;
  el.deck.classList.remove('empty');
  box.remove();
  el.deck.classList.add('armed'); // Tonarm schwenkt ein
  buzz(15);
  play('needle');
  await pause(420);
}

/** Alles wegräumen, was beim Verlassen noch durchs Bild fliegt. */
export function clear() {
  timeline.close();
  document.querySelectorAll('.unwrap').forEach((x) => x.remove());
  el.waitFoot.hidden = true;
  hideAlert();
  disarmPass();
}

// ---------------------------------------------------------------- Plattenspieler

// Was das Maskottchen dabei macht (falls das Design eins hat)
const VIEW_PIC = { loading: 'thinking', tap: 'idle', playing: 'playing', paused: 'waiting', ended: 'waiting', error: 'incorrect', idle: 'idle' };

const VIEW_TEXT = {
  loading: ['Momentchen', 'Der Song wird geladen …', '· · ·'],
  tap: ['Fast geschafft', 'Tipp auf die Schallplatte', 'Start'],
  playing: ['Welches Jahr?', 'Der Song läuft', '♪'],
  paused: ['Pause', 'Tipp auf die Platte zum Weiterhören', 'Pause'],
  ended: ['Song zu Ende', 'Tipp auf die Platte: nochmal von vorn', 'Ende'],
  error: ['Oh je', 'Das hat nicht geklappt', '!'],
  idle: ['', '', ''],
};

/** view: Ansicht aus player.js. status: anderer Text, z. B. auf welchem Lautsprecher der Song läuft */
export function deckView(view, status) {
  const [kicker, normal, label] = VIEW_TEXT[view] || VIEW_TEXT.idle;
  el.deck.dataset.state = view;
  showPic(el.deckPic, VIEW_PIC[view]);
  el.listenKicker.textContent = kicker;
  el.listenStatus.textContent = status || normal;
  for (const v of [el.vinyl, el.vinylMini]) {
    const lab = $('.label-text', v);
    if (lab) lab.textContent = label;
    v.dataset.state = view;
    v.setAttribute('aria-label', view === 'playing' ? 'Pause' : 'Abspielen');
  }
}

export function readyDeck() {
  if (!el.vinyl.firstChild) { fillDisc(el.vinyl); fillDisc(el.vinylMini); }
  el.deck.classList.remove('armed', 'empty');
}

/** Knöpfe unter dem Plattenspieler. mine: Hier darf geantwortet werden. Wer nur zusieht, hat keine. */
export function listenButtons({ mine, ready, restart, canRestart = false }) {
  el.listenFoot.hidden = !mine;
  el.btnPlace.disabled = !ready;
  el.btnPass.disabled = !ready;
  el.btnRestart.hidden = !restart;
  el.btnRestart.disabled = !canRestart;
}

/** part: so weit ist der Song, 0 bis 1. In halben Grad: Jede Bewegung des Tonarms wird neu gezeichnet. */
let armDeg = '';
export function armAt(part) { const deg = `${(21 + Math.round(part * 22) / 2).toFixed(1)}deg`; if (deg !== armDeg) { armDeg = deg; el.arm.style.setProperty('--arm', deg); } }

export function showAlert(text, { devices = false, song = false, login = false } = {}) {
  el.alertText.textContent = text;
  el.alertDevices.hidden = !devices;
  el.alertSwap.hidden = !song;
  el.alertLogin.hidden = !login;
  $('#alertRetry').hidden = login;
  el.alert.hidden = false;
  el.alert.scrollIntoView({ block: 'nearest' });
}
export function hideAlert() { if (el.alert) el.alert.hidden = true; }

// „Weiß ich nicht“ braucht zwei Tipps: Ein versehentlicher soll den Zug nicht kosten
let passArmed = 0;
function onPass() {
  if (ctrl && ctrl.canPass && !ctrl.canPass()) return;
  if (!passArmed) {
    sound('tap');
    el.btnPass.classList.add('armed');
    $('span', el.btnPass).textContent = 'Sicher? Nochmal tippen';
    passArmed = setTimeout(disarmPass, 3500);
    return;
  }
  disarmPass();
  call('pass');
}
export function disarmPass() {
  clearTimeout(passArmed);
  passArmed = 0;
  if (!el.btnPass) return;
  el.btnPass.classList.remove('armed');
  $('span', el.btnPass).textContent = 'Weiß ich nicht';
}

// ---------------------------------------------------------------- Zeitleiste

export function now(title, info) { setText(el.nowTitle, title); setText(el.nowInfo, info); }

/** Zeitleiste zeigen. mine: Hier darf einsortiert werden, sonst schaut man nur zu. from: Lage der großen Platte (für den Flug) */
export function showPlace({ cards, slot, mine = true, from = null, label }) {
  disarmPass();
  pictureDisc(null);
  setPhase('place');
  showPic(el.nowPic, 'thinking');
  el.verdict.hidden = true;
  el.dock.hidden = !mine;
  if (mine) timeline.open(cards, slot); else timeline.watch(cards, slot, label);
  el.btnConfirm.disabled = slot === null;
  if (from) {
    const to = el.vinylMini.getBoundingClientRect();
    animate(el.vinylMini, [{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 420, fill: 'none' });
  }
}

/** Nach der Auflösung trägt die kleine Platte das Cover. Vorher nie, es würde den Song verraten. */
let discRun = 0;
export function pictureDisc(url) {
  const my = ++discRun;
  if (!url) { el.vinylMini.classList.remove('pic'); el.vinylMini.style.removeProperty('--art'); return; }
  const load = (tries) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => { if (my !== discRun) return; el.vinylMini.style.setProperty('--art', `url(${JSON.stringify(url)})`); el.vinylMini.classList.add('pic'); };
    img.onerror = () => { if (my === discRun && tries < 3) setTimeout(load, 900 * (tries + 1), tries + 1); }; // bis dahin bleibt es eine normale Platte
    img.src = url;
  };
  load(0);
}

// ---------------------------------------------------------------- Auflösung

/** Das war der Song: Titel, Interpret und Cover oben zeigen. Wartet auf keine Animation, damit es nie ausbleibt. */
function tellSong(song) {
  if (!song) return;
  now(song.t, song.a);
  pictureDisc(song.c);
  showPic(el.nowPic, ''); // das Maskottchen sitzt jetzt unten im Kasten
}

/**
 * Karte aufdecken. res: Ergebnis aus game.js, song: { t, a, c }, cards: Zeitleiste vor dem Zug
 * onScore(): Jetzt ist es raus, der Punktestand darf springen. gone(): Partie wurde inzwischen verlassen
 * Liefert false, wenn vorher abgebrochen wurde.
 */
export async function reveal({ res, song, cards, animated, gone, onScore }) {
  pictureDisc(null);
  preloadCover(song && song.c);
  setPhase('place');
  showPic(el.nowPic, 'thinking');
  hideAlert();
  el.dock.hidden = true;
  el.verdict.hidden = true;
  el.waitFoot.hidden = true;
  now(res.kind === 'timeout' ? 'Zeit um!' : res.late ? 'Zeit um! Es zählt, was liegt' : 'Und die Lösung ist …', '');

  // Reihe mit der neuen Karte aufbauen: dort, wo sie gelegt wurde, sonst gleich an der richtigen Stelle
  const answer = { id: res.id, y: res.y };
  const at = res.kind === 'place' ? res.slot : res.right;
  const row = timeline.cardRow(answer, 'new');
  const rows = cards.map((c) => timeline.cardRow(c));
  rows.splice(at, 0, row);
  el.tl.replaceChildren(...rows);
  const year = $('.ty', row);

  if (animated) {
    row.classList.add('secret');
    year.textContent = '????';
    timeline.scrollTo(row, false);
    buzz(15);
    if (res.kind === 'timeout' || res.late) play('timeup'); else moving('roll');
    fx('roll', row);
    // Trommelwirbel: Die Jahreszahl läuft durch
    const t0 = performance.now();
    while (!calm() && performance.now() - t0 < 950) {
      year.textContent = 1950 + Math.floor(Math.random() * 76);
      await pause(70);
      if (gone()) return false;
    }
    year.textContent = res.y;
    row.classList.remove('secret');
    tellSong(song);
    await animate(row, [{ transform: 'rotateX(90deg)' }, { transform: 'none' }], 260);
    if (gone()) return false;
  }

  tellSong(song);
  stir();
  onScore();
  if (res.ok) {
    row.classList.add('ok');
    if (animated) { play('right'); fx('right', row); burst(row, 46); buzz([20, 60, 40]); bumpScore(res.p); }
  } else if (res.kind === 'place') {
    row.classList.add('bad');
    if (animated) {
      play('wrong');
      fx('wrong', row);
      buzz([80, 50, 80]);
      await animate(row, [0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: 'ease-in-out' });
      await pause(500);
      if (gone()) return false;
      // Karte fliegt raus und taucht dort auf, wo sie richtig gewesen wäre
      await animate(row, [{ transform: 'none', opacity: 1, height: row.offsetHeight + 'px' }, { transform: 'translateX(70%) rotate(8deg)', opacity: 0, height: row.offsetHeight + 'px', offset: 0.7 }, { transform: 'translateX(70%)', opacity: 0, height: '0px', margin: '0', padding: '0' }], 420);
      if (gone()) return false;
    }
    row.remove();
    const ghost = timeline.cardRow(answer, 'missed');
    el.tl.insertBefore(ghost, el.tl.children[res.right] || null);
    if (animated) animate(ghost, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], 260);
    timeline.scrollTo(ghost, animated);
  } else {
    row.classList.add('missed');
    if (animated) { play('pass'); buzz([60, 40, 60]); }
  }
  if (!animated) timeline.scrollTo($('.new, .missed', el.tl) || el.tl, false);
  return true;
}

export const FIX_NOTE = 'Stimmt das Jahr nicht? Trag das richtige ein. Der Zug wird neu gewertet, und ab jetzt gilt es auch in späteren Runden.';

/** Spruch zum Ergebnis. n: laufende Nummer, damit auf allen Handys derselbe steht */
export function verdictTitle(res, n, won) {
  const pick = (list) => list[(n * 7 + res.y) % list.length];
  if (won) return 'Das war die letzte Karte!';
  if (res.ok) return pick(t('right'));
  return res.kind === 'pass' ? pick(t('passed')) : res.kind === 'timeout' ? 'Zeit um!' : pick(t('wrong'));
}

/** Satz zum Ergebnis. who: Name oder null für „du“ */
export function verdictText(res, { who, cards, goal, won }) {
  if (res.ok) {
    if (won) return who ? `${who} hat ${goal} Karten und gewinnt.` : `Du hast ${goal} Karten!`;
    return `${res.y} stimmt. ${who ? `${who} hat` : 'Du hast'} jetzt ${plural(cards, 'Karte', 'Karten')}.`;
  }
  if (res.kind === 'place') return `Richtig wäre ${res.y} gewesen, ${plural(res.miss, 'Jahr', 'Jahre')} daneben.`;
  return `Der Song ist von ${res.y}.`;
}

/**
 * Kasten unter der Zeitleiste. next: Aufschrift des Knopfs, ohne ihn steht dort wait
 * kind: 'place', 'pass' oder 'timeout', danach richtet sich das Maskottchen
 * all: Ergebnisse aller beim gleichzeitigen Spiel [{ name, face, color, ok, n: Karten }]
 * like: Spotify-ID des Songs, wenn ihn jeder am eigenen Handy zu den Lieblingssongs hinzufügen darf
 */
export function verdict({ ok, kind = 'place', title, text, next, wait = '', all = null, like = '' }) {
  el.verdict.dataset.ok = ok ? '1' : '0';
  showPic(el.verdictPic, ok ? 'correct' : kind === 'pass' ? 'thinking' : kind === 'timeout' ? 'waiting' : 'incorrect');
  el.verdictTitle.textContent = title;
  el.verdictText.textContent = text;
  el.verdictAll.hidden = !all;
  el.verdict.classList.toggle('many', !!all && all.length > 6);
  if (all) {
    el.verdictAll.replaceChildren(...all.map((a) => h('li', { class: a.ok ? 'ok' : 'bad', style: `--c:${a.color}`, 'aria-label': `${a.name}: ${a.ok ? 'richtig' : 'falsch'}` },
      faceEl(a.face, a.name), h('span', { text: a.name }), h('b', { text: a.n }))));
  }
  offerLike(like ? { id: like, t: ctrl.song(like).t } : null);
  el.nextText.textContent = next || '';
  el.btnNext.hidden = !next;
  el.verdictWait.textContent = wait;
  el.verdictWait.hidden = !!next || !wait;
  const wasHidden = el.verdict.hidden;
  el.verdict.hidden = false;
  if (wasHidden) animate(el.verdict, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
  // Der Kasten nimmt der Zeitleiste Platz weg: Die neue Karte soll trotzdem ganz zu sehen sein
  const shown = $('.new, .missed', el.tl);
  if (shown) timeline.reveal(shown);
}

/** Unten warten: Text und auf Wunsch ein Knopf für den Gastgeber */
export function waiting(text, button = '') {
  el.waitText.textContent = text;
  el.forceText.textContent = button;
  el.btnForce.hidden = !button;
  el.waitFoot.hidden = !text && !button;
}
