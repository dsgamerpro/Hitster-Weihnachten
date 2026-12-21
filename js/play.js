// Eine laufende Partie auf dem Bildschirm: Handy weitergeben, Päckchen aussuchen, Song hören,
// einsortieren, auflösen. Die Regeln selbst stehen in game.js.
import * as G from './game.js?v=4';
import { $, h, animate, pause, calm, buzz, snowburst, fillDisc, plural, keepAwake, openSheet, closeSheet } from './ui.js?v=4';
import { Pile, giftCard } from './pile.js?v=4';
import { Timeline } from './timeline.js?v=4';
import { formatTime } from './common.js?v=4';
import * as lib from './library.js?v=4';

const SAVE_KEY = 'merryhits.partie';

const RIGHT = ['Volltreffer!', 'Sitzt wie die Mütze!', 'Der Weihnachtsmann nickt.', 'Genau da gehört er hin!', 'Glöckchen für dich!', 'Musikalisch: Note 1 mit Sternchen!'];
const WRONG = ['Oh Tannenbaum …', 'Daneben gerodelt!', 'Leider nur Kohle im Strumpf.', 'Knapp ist auch vorbei.', 'Das Rentier schüttelt den Kopf.', 'Der kam zu einer anderen Bescherung.'];
const PASSED = ['Ehrliche Antwort!', 'Kann man nicht wissen.', 'Beim nächsten Mal!'];

let g = null;          // laufende Partie
let player = null;     // Wiedergabe
let onEnd = null;      // Partie vorbei → Siegerehrung
let pile;
let timeline;
let busy = false;      // eine Animation läuft
let run = 0;           // zählt hoch, wenn die Partie verlassen wird: laufende Animationen brechen dann ab
let pileSince = 0;
let pileMs = 0;
let moved = 0;
let ticker = 0;
let lastTick = 0;
let passArmed = 0;

const el = {};
const phases = ['handoff', 'pile', 'listen', 'place'];

export function initPlay(opts) {
  player = opts.player;
  onEnd = opts.onEnd;
  for (const id of ['screen-game', 'turnName', 'turnInfo', 'timer', 'timerText', 'scores', 'handAvatar', 'handKicker', 'handName', 'board', 'readyText', 'pileCount', 'deck', 'vinyl', 'arm',
    'listenKicker', 'listenStatus', 'btnRestart', 'alert', 'alertText', 'alertDevices', 'alertSwap', 'btnPlace', 'btnPass', 'vinylMini', 'nowTitle', 'nowInfo', 'dock', 'btnConfirm', 'verdict',
    'verdictTitle', 'verdictText', 'btnNext', 'nextText', 'tl', 'tlScroll', 'dockCard', 'btnBack', 'btnReady', 'pile']) el[id] = document.getElementById(id);

  pile = new Pile(el.pile, {
    onPick: pickCard,
    onMove: (id, x, y) => { moved += 1; G.moveCard(g, id, x, y); save(); },
  });
  timeline = new Timeline({
    list: el.tl, scroller: el.tlScroll, dockCard: el.dockCard,
    info: (id) => g.songs[id],
    onSelect: (slot) => { g.current.slot = slot; save(); updatePlaceButtons(); },
  });

  el.btnReady.addEventListener('click', () => { player.unlock(); if (G.openPile(g)) { save(); showPile(true); } });
  el.vinyl.addEventListener('click', () => player.toggle());
  el.vinylMini.addEventListener('click', () => player.toggle());
  el.btnRestart.addEventListener('click', () => { player.unlock(); player.restart(); });
  el.btnPlace.addEventListener('click', () => { if (!busy) showPlace(true); });
  el.btnBack.addEventListener('click', () => { if (!busy) { timeline.close(); g.phase = 'listen'; save(); showListen(); } });
  el.btnPass.addEventListener('click', onPass);
  el.btnConfirm.addEventListener('click', () => { if (!busy && g.current && g.current.slot !== null) resolve('place'); });
  el.btnNext.addEventListener('click', goNext);
  $('#alertRetry').addEventListener('click', () => { player.unlock(); hideAlert(); player.play(currentSong()); });
  $('#alertOpen').addEventListener('click', openMusicSheet);
  $('#handMusic').addEventListener('click', openMusicSheet);
  $('#musicRetry').addEventListener('click', () => { player.unlock(); retryMusic(); });
  $('#musicBrowser').addEventListener('click', () => player.tryBrowser());
  $('#btnMusicToggle').addEventListener('click', () => { player.toggle(); drawMusicToggle(); });
  el.alertSwap.addEventListener('click', swapCard);

  // Neues aus der Jahresprüfung übernehmen, solange die Karte noch nicht aufgelöst ist
  lib.onLibraryChange((what, id) => {
    if (what !== 'year' || !g || !g.songs[id] || g.phase === 'end') return;
    if (g.log.some((l) => l.id === id) || g.players.some((p) => p.cards.some((c) => c.id === id))) return;
    const { y } = lib.yearInfo({ id, s: g.songs[id].y });
    if (y && y !== g.songs[id].y) { g.songs[id].y = y; save(); }
  });
  const pageLeft = () => { if (g && g.phase !== 'end') { tick(); save(); } };
  document.addEventListener('visibilitychange', () => { lastTick = 0; if (document.visibilityState !== 'visible') pageLeft(); });
  window.addEventListener('pagehide', pageLeft);
}

// ---------------------------------------------------------------- Speichern

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(g)); } catch { /* Speicher voll: dann eben ohne Zwischenstand */ }
}
export function savedGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    // Ein beschädigter Zwischenstand darf die App nicht blockieren
    const whole = s && s.v === 1 && s.songs && Array.isArray(s.players) && s.players[s.turn] && s.players.every((p) => Array.isArray(p.cards))
      && Array.isArray(s.pile) && Array.isArray(s.deck) && Array.isArray(s.log)
      && (!['listen', 'place'].includes(s.phase) || (s.current && s.songs[s.current.id])) && (s.phase !== 'result' || s.last);
    return whole && s.phase !== 'end' ? s : null;
  } catch { return null; }
}
export const clearSaved = () => localStorage.removeItem(SAVE_KEY);
export const currentGame = () => g;

// ---------------------------------------------------------------- Partie öffnen und verlassen

/** Neue oder gespeicherte Partie zeigen. */
export function openGame(game) {
  leaveGame();
  g = game;
  run += 1;
  busy = false;
  keepAwake(true);
  save();
  drawHead();
  if (g.phase === 'handoff') showHandoff();
  else if (g.phase === 'pile') showPile(false);
  else if (g.phase === 'listen' || g.phase === 'place') {
    // Nach einem Neuladen ist die Musik aus: weiter geht es am Plattenspieler
    g.phase = 'listen';
    showListen();
    player.cue(currentSong());
    startTicker();
  } else if (g.phase === 'result') showResult(false);
  if (g.phase !== 'listen') player.ensureMusic(knownSong());
}

/** Ein Song, den schon alle kennen: der zuletzt aufgelöste oder die Startkarte. Verrät also nichts. */
export function knownSong() {
  const id = g.log.length ? g.log[g.log.length - 1].id : me().cards[0].id;
  return { id, d: g.songs[id].d };
}

export function leaveGame() {
  run += 1;
  stopTicker();
  timeline.close();
  document.querySelectorAll('.unwrap').forEach((x) => x.remove());
  closeSheet('sheet-music');
  player.release();
  hideAlert();
  disarmPass();
  keepAwake(false);
}

/** Partie vorzeitig auswerten. */
export function finishNow() {
  if (!g) return;
  g.phase = 'end';
  g.end = { reason: 'stopped' };
  g.current = null;
  end();
}

function end() {
  const done = g;
  leaveGame();
  clearSaved();
  onEnd(done);
}

const me = () => G.activePlayer(g);
const currentSong = () => ({ id: g.current.id, d: g.songs[g.current.id].d });

// ---------------------------------------------------------------- Kopfzeile: wer ist dran, Punktestand, Zeit

function drawHead(counts) {
  const p = me();
  el.turnName.textContent = g.players.length > 1 ? `${p.name} ist dran` : p.name;
  el.turnInfo.textContent = `Runde ${g.round} · Ziel: ${g.goal} Karten`;
  el.scores.replaceChildren(...g.players.map((q, i) => {
    const n = counts ? counts[i] : q.cards.length;
    const li = h('li', { class: i === g.turn ? 'on' : '', style: `--c:${q.color}`, 'aria-label': `${q.name}: ${plural(n, 'Karte', 'Karten')}` }, h('span', { text: q.name }), h('b', { text: n }));
    return li;
  }));
  el.scores.style.setProperty('--cols', Math.min(5, g.players.length)); // ab sechs Personen zwei Reihen
}
const initial = (name) => ([...name.trim()][0] || '?').toUpperCase();

function setPhase(name) {
  el['screen-game'].dataset.phase = name;
  phases.forEach((p) => { $('#phase-' + p).hidden = p !== name; });
}

function drawTimer() {
  const on = !!(g && g.timeLimit && g.current && (g.phase === 'listen' || g.phase === 'place'));
  el.timer.hidden = !on;
  if (!on) return;
  const left = Math.max(0, g.timeLimit - g.current.thinkMs / 1000);
  el.timerText.textContent = Math.ceil(left);
  $('.left', el.timer).style.strokeDashoffset = (100 - (left / g.timeLimit) * 100).toFixed(1);
  el.timer.classList.toggle('hurry', left <= 10);
}

// ---------------------------------------------------------------- 1. Handy weitergeben

function showHandoff() {
  setPhase('handoff');
  stopTicker();
  drawHead();
  drawTimer();
  const p = me();
  const solo = g.players.length === 1;
  el.handAvatar.textContent = initial(p.name);
  el.handAvatar.style.setProperty('--c', p.color);
  el.handKicker.textContent = solo ? `Runde ${g.round}` : g.log.length ? 'Handy weitergeben an' : 'Den Anfang macht';
  el.handName.textContent = p.name;
  el.readyText.textContent = solo ? 'Nächstes Päckchen' : 'Ich bin dran';
  const best = Math.max(...g.players.map((q) => q.cards.length));
  el.board.replaceChildren(...g.players.map((q, i) => h('li', { class: i === g.turn ? 'on' : '', style: `--c:${q.color}; --part:${Math.min(1, q.cards.length / g.goal)}` },
    h('i', { text: initial(q.name) }), h('span', { class: 'bn' }, h('b', { text: q.name }), h('em')),
    h('span', { class: 'bc' }, q.cards.length === best && best > 1 && !solo ? h('span', { class: 'lead', text: '★', 'aria-label': 'führt' }) : null, h('b', { text: q.cards.length }), h('small', { text: ` / ${g.goal}` })))));
  animate(el.handAvatar, [{ transform: 'scale(.4) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.5,.4,1)' });
}

// ---------------------------------------------------------------- 2. Haufen

function showPile(deal) {
  setPhase('pile');
  drawHead();
  drawTimer();
  busy = false;
  moved = 0;
  pileMs = 0;
  pileSince = performance.now();
  el.pileCount.textContent = `Noch ${plural(G.cardsLeft(g), 'Päckchen', 'Päckchen')} im Haufen`;
  pile.render(g.pile, { deal });
}

async function pickCard(id, cardEl) {
  if (busy) return;
  busy = true;
  player.unlock(); // direkt im Tipp, sonst bleibt es auf Handys stumm
  buzz(20);
  const my = run;
  const pickMs = pileMs + performance.now() - pileSince;
  const from = cardEl.getBoundingClientRect();
  const design = g.pile.find((c) => c.id === id).d;
  if (!G.pickCard(g, id, { pickMs, moved })) { busy = false; pile.locked = false; return; }
  lib.checker.prefer(id);
  save();
  await unwrap(from, cardEl.offsetWidth, design, my);
  if (my !== run) return;
  busy = false;
  player.play(currentSong());
  startTicker();
}

/** Päckchen auspacken, Platte herausziehen und auf den Teller legen. */
async function unwrap(from, size, design, my) {
  const gone = () => my !== run;
  const stage = h('div', { class: 'unwrap', 'aria-hidden': 'true' });
  const W = window.innerWidth;
  const H = window.innerHeight;
  const big = Math.min(W * 0.62, H * 0.36, 260);
  const cx = W / 2;
  const cy = H * 0.46;

  // Hülle mit Platte liegt schon unter dem Geschenkpapier
  const sleeve = h('div', { class: 'sleeve' }, h('span', { text: '?' }));
  const disc = h('div', { class: 'vinyl flying' });
  fillDisc(disc, '?');
  const gift = giftCard(design);
  const half = (side) => { const x = giftCard(design); x.classList.add('half', side); return x; };
  for (const x of [disc, sleeve, gift]) x.style.cssText = `left:${cx}px;top:${cy}px;width:${big}px;height:${big}px`;
  gift.style.setProperty('--card', big + 'px');
  disc.style.setProperty('--disc', big * 0.94 + 'px');
  disc.style.width = disc.style.height = big * 0.94 + 'px';
  stage.append(gift);
  document.body.append(stage);
  setPhase('listen');
  drawListen();
  el.deck.classList.add('empty');

  const fx = from.left + from.width / 2 - cx;
  const fy = from.top + from.height / 2 - cy;
  await animate(gift, [{ transform: `translate(-50%,-50%) translate(${fx}px,${fy}px) scale(${size / big})` }, { transform: 'translate(-50%,-50%)' }], 380);
  if (gone()) return;
  // Schütteln: Was ist wohl drin?
  await animate(gift, [0, -5, 5, -4, 4, 0].map((r) => ({ transform: `translate(-50%,-50%) rotate(${r}deg)` })), { duration: 360, easing: 'ease-in-out' });
  if (gone()) return;
  // Schleife auf, Papier links und rechts weg
  const l = half('l');
  const r = half('r');
  for (const x of [l, r]) { x.style.cssText = gift.style.cssText; }
  const bow = $('.bow', gift).cloneNode(true);
  const bowBox = h('div', { class: 'bow-box' }, bow);
  bowBox.style.cssText = gift.style.cssText;
  stage.prepend(disc, sleeve);
  gift.replaceWith(l, r, bowBox);
  buzz([10, 40, 20]);
  snowburst(sleeve, 26);
  const T = 'translate(-50%,-50%)';
  await Promise.all([
    animate(bowBox, [{ transform: T, opacity: 1 }, { transform: `${T} translateY(-${big * 0.75}px) rotate(50deg) scale(1.3)`, opacity: 0 }], 520),
    animate(l, [{ transform: T, opacity: 1 }, { transform: `${T} translate(-${W * 0.75}px, 60px) rotate(-38deg)`, opacity: 0.2 }], { duration: 560, delay: 90 }),
    animate(r, [{ transform: T, opacity: 1 }, { transform: `${T} translate(${W * 0.75}px, 60px) rotate(38deg)`, opacity: 0.2 }], { duration: 560, delay: 90 }),
    animate(sleeve, [{ transform: `${T} scale(.94)` }, { transform: `${T} scale(1)` }], { duration: 420, delay: 90 }),
  ]);
  if (gone()) return;
  // Platte aus der Hülle ziehen …
  await animate(disc, [{ transform: T }, { transform: `${T} translateY(-${big * 0.62}px) rotate(40deg)` }], 420);
  if (gone()) return;
  // … und auf den Plattenteller legen
  stage.append(disc);
  const to = el.vinyl.getBoundingClientRect();
  const tx = to.left + to.width / 2 - cx;
  const ty = to.top + to.height / 2 - cy;
  await Promise.all([
    animate(sleeve, [{ transform: T, opacity: 1 }, { transform: `${T} translateY(${H * 0.6}px) rotate(12deg)`, opacity: 0 }], 480),
    animate(disc, [{ transform: `${T} translateY(-${big * 0.62}px) rotate(40deg)` }, { transform: `${T} translate(${tx}px,${ty}px) rotate(180deg) scale(${to.width / (big * 0.94)})` }], { duration: 560, easing: 'cubic-bezier(.4,.1,.3,1)' }),
  ]);
  if (gone()) return;
  el.deck.classList.remove('empty');
  stage.remove();
  el.deck.classList.add('armed'); // Tonarm schwenkt ein
  buzz(15);
  await pause(420);
}

/** Song lässt sich nicht abspielen: anderes Päckchen, der Zug ist nicht verloren. */
function swapCard() {
  if (!g || !G.discardBroken(g)) return;
  hideAlert();
  player.release();
  stopTicker();
  if (g.phase === 'end') { end(); return; }
  save();
  showPile(false);
}

// ---------------------------------------------------------------- 3. Plattenspieler

const VIEW_TEXT = {
  loading: ['Momentchen', 'Der Song wird geladen …', '· · ·'],
  tap: ['Fast geschafft', 'Tipp auf die Schallplatte', 'Start'],
  playing: ['Welches Jahr?', 'Der Song läuft', '♪'],
  paused: ['Pause', 'Tipp auf die Platte zum Weiterhören', 'Pause'],
  ended: ['Nochmal von vorn', 'Der Song läuft', '♪'],
  error: ['Oh je', 'Das hat nicht geklappt', '!'],
  idle: ['', '', ''],
};

function drawListen() {
  if (!el.vinyl.firstChild) { fillDisc(el.vinyl); fillDisc(el.vinylMini); }
  el.deck.classList.remove('armed', 'empty');
  drawPlayer(player.view);
  hideAlert();
  disarmPass();
  updateListenButtons();
}

function showListen() {
  setPhase('listen');
  drawHead();
  drawListen();
  el.deck.classList.add('armed');
  if (player.view === 'error') showAlertAgain();
  drawTimer();
}

function updateListenButtons() {
  const ready = !['loading', 'error', 'idle'].includes(player.view) && !busy;
  el.btnPlace.disabled = !ready;
  el.btnPass.disabled = !ready;
  el.btnRestart.disabled = !['playing', 'paused', 'ended'].includes(player.view);
}

/** Wird bei jeder Änderung der Wiedergabe aufgerufen. */
export function drawPlayer(view) {
  if (!g || !el.deck) return;
  const [kicker, status, label] = VIEW_TEXT[view] || VIEW_TEXT.idle;
  const spin = view === 'playing' || view === 'ended';
  const remote = view === 'playing' && player.target && player.target.type === 'remote';
  el.deck.dataset.state = view;
  el.listenKicker.textContent = kicker;
  el.listenStatus.textContent = remote ? `Läuft auf „${player.target.name}“` : status;
  for (const v of [el.vinyl, el.vinylMini]) {
    const lab = $('.label-text', v);
    if (lab) lab.textContent = label;
    v.dataset.state = view;
    v.setAttribute('aria-label', spin ? 'Pause' : 'Abspielen');
  }
  if (view === 'playing') { hideAlert(); if (g.current && !g.current.started) { g.current.started = true; save(); } }
  updateListenButtons();
  drawNow();
}

// ---------------------------------------------------------------- Musik einrichten

const retryMusic = () => { if (g) player.play(g.current && g.phase !== 'result' ? currentSong() : knownSong(), { bed: !(g.current && g.phase !== 'result') }); };

function openMusicSheet() {
  if (!g || !lastError) return;
  $('#musicWhy').textContent = lastError.text;
  $('#musicDetail').textContent = lastError.opts.detail ? `Technisch: ${lastError.opts.detail}` : '';
  $('#musicOpen').href = `spotify:track:${knownSong().id}`; // ein Song, den schon alle kennen
  drawMusic(player.mode);
  openSheet('sheet-music');
}

/** Wie steht es um die Musik? Kommt bei jeder Änderung, auch bei der Hintergrundmusik. */
export function drawMusic(mode) {
  if (!el.deck) return;
  if (mode === 'playing') closeSheet('sheet-music');
  $('#handMusic').textContent = mode === 'loading' ? 'Musik wird verbunden …' : mode === 'error' ? 'Keine Musik. Tipp hier.' : '';
  $('#handMusic').disabled = mode !== 'error';
  $('#musicState').textContent = mode === 'loading' ? 'Einen Moment, ich suche die Musik …' : '';
  $('#musicRetry').disabled = mode === 'loading';
  drawMusicToggle();
}
function drawMusicToggle() {
  const on = ['playing', 'ended'].includes(player.mode);
  $('#btnMusicToggle').hidden = !on && player.mode !== 'paused';
  $('#btnMusicToggle b').textContent = on ? 'Musik anhalten' : 'Musik weiterspielen';
  $('#btnMusicToggle use').setAttribute('href', on ? '#i-pause' : '#i-play');
}

let lastError = null;
export function showPlayError(text, opts) {
  lastError = { text, opts };
  if (opts.openApp) openMusicSheet();
  if (opts.bed) return; // ein anderes Problem zeigt sich beim nächsten Päckchen
  if (g && (g.phase === 'place')) { timeline.close(); g.phase = 'listen'; showListen(); } else showAlertAgain();
}
function showAlertAgain() {
  if (!lastError || !g || g.phase !== 'listen') return;
  el.alertText.textContent = lastError.opts.openApp ? `${lastError.text} Einmal öffnen genügt.` : lastError.text;
  el.alertDevices.hidden = !lastError.opts.devices;
  el.alertSwap.hidden = !lastError.opts.song;
  $('#alertOpen').hidden = !lastError.opts.openApp;
  el.alert.hidden = false;
  el.alert.scrollIntoView({ block: 'nearest' });
}
function hideAlert() { if (el.alert) el.alert.hidden = true; }

function onPass() {
  if (busy) return;
  if (!passArmed) {
    // Ein versehentlicher Tipp soll den Zug nicht kosten
    el.btnPass.classList.add('armed');
    $('span', el.btnPass).textContent = 'Sicher? Nochmal tippen';
    passArmed = setTimeout(disarmPass, 3500);
    return;
  }
  disarmPass();
  resolve('pass');
}
function disarmPass() {
  clearTimeout(passArmed);
  passArmed = 0;
  if (!el.btnPass) return;
  el.btnPass.classList.remove('armed');
  $('span', el.btnPass).textContent = 'Weiß ich nicht';
}

// ---------------------------------------------------------------- Uhr

function startTicker() {
  clearInterval(ticker);
  lastTick = 0;
  ticker = setInterval(tick, 200);
  tick();
}
function stopTicker() { clearInterval(ticker); ticker = 0; }

let lastSave = 0;
function tick() {
  if (!ticker || !g || !g.current) return;
  const now = performance.now();
  // Die Bedenkzeit läuft erst, wenn wirklich Musik zu hören ist, und steht im Spielmenü still.
  const counts = g.current.started && ['playing', 'paused', 'ended'].includes(player.view) && document.visibilityState === 'visible' && !document.querySelector('dialog[open]');
  if (counts && lastTick) g.current.thinkMs += Math.min(1500, now - lastTick);
  lastTick = counts ? now : 0;
  if (g.phase === 'listen' || g.phase === 'place') {
    drawTimer();
    drawNow();
    const d = g.songs[g.current.id].d / 1000;
    const part = d ? Math.min(1, player.position() / d) : 0;
    el.arm.style.setProperty('--arm', `${(21 + part * 11).toFixed(2)}deg`);
    if (now - lastSave > 4000) { lastSave = now; save(); }
    if (g.timeLimit && g.current.thinkMs >= g.timeLimit * 1000 && !busy) resolve('timeout');
  }
}

function drawNow() {
  if (!g || !g.current) return;
  const v = player.view;
  if (g.phase === 'result') return;
  el.nowTitle.textContent = 'Wo gehört der Song hin?';
  el.nowInfo.textContent = v === 'paused' ? 'Angehalten. Tipp auf die Platte.' : v === 'loading' ? 'Wird geladen …' : v === 'tap' ? 'Tipp auf die Platte.' : `Der Song läuft weiter · ${formatTime(player.position())}`;
}

// ---------------------------------------------------------------- 4. Einsortieren

function showPlace(fly) {
  const from = el.vinyl.getBoundingClientRect();
  g.phase = 'place';
  save();
  disarmPass();
  setPhase('place');
  el.verdict.hidden = true;
  el.dock.hidden = false;
  drawNow();
  drawTimer();
  timeline.open(me().cards, g.current.slot);
  updatePlaceButtons();
  if (fly) {
    const to = el.vinylMini.getBoundingClientRect();
    animate(el.vinylMini, [{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 420, fill: 'none' });
  }
}

function updatePlaceButtons() {
  el.btnConfirm.disabled = g.current.slot === null;
}

// ---------------------------------------------------------------- 5. Auflösung

function resolve(kind) {
  if (busy || !g || !g.current || (g.phase !== 'listen' && g.phase !== 'place')) return;
  busy = true;
  tick();
  stopTicker();
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const slot = g.phase === 'place' ? g.current.slot : null;
  const before = g.players.map((p) => p.cards.length);
  const cards = me().cards.slice(); // Stand vor dem Einsortieren, für die Animation
  timeline.close();
  if (!G.resolveTurn(g, kind, { slot, thinkMs: g.current.thinkMs })) { busy = false; return; }
  save();
  drawTimer();
  showResult(true, cards, before);
}

async function showResult(animated, cardsBefore, countsBefore) {
  const res = g.last;
  const my = run;
  const gone = () => my !== run;
  const p = g.players[res.p];
  const song = g.songs[res.id];
  busy = animated;
  setPhase('place');
  hideAlert();
  el.dock.hidden = true;
  el.verdict.hidden = true;
  el.alert.hidden = true;
  drawHead(countsBefore);
  el.nowTitle.textContent = res.kind === 'timeout' ? 'Zeit um!' : res.late ? 'Zeit um! Es zählt, was liegt' : 'Und die Lösung ist …';
  el.nowInfo.textContent = '';

  // Reihe mit der neuen Karte aufbauen: dort, wo sie gelegt wurde, sonst gleich an der richtigen Stelle
  const cards = cardsBefore || (res.ok ? p.cards.filter((c) => c.id !== res.id) : p.cards);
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
    // Trommelwirbel: Die Jahreszahl läuft durch
    const t0 = performance.now();
    while (!calm() && performance.now() - t0 < 950) {
      year.textContent = 1950 + Math.floor(Math.random() * 76);
      await pause(70);
      if (gone()) return;
    }
    year.textContent = res.y;
    row.classList.remove('secret');
    await animate(row, [{ transform: 'rotateX(90deg)' }, { transform: 'none' }], 260);
    if (gone()) return;
  }

  drawHead();
  if (res.ok) {
    row.classList.add('ok');
    if (animated) { snowburst(row, 46); buzz([20, 60, 40]); bumpScore(res.p); }
  } else if (res.kind === 'place') {
    row.classList.add('bad');
    if (animated) {
      buzz([80, 50, 80]);
      await animate(row, [0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: 'ease-in-out' });
      await pause(500);
      if (gone()) return;
      // Karte fliegt raus und taucht dort auf, wo sie richtig gewesen wäre
      await animate(row, [{ transform: 'none', opacity: 1, height: row.offsetHeight + 'px' }, { transform: 'translateX(70%) rotate(8deg)', opacity: 0, height: row.offsetHeight + 'px', offset: 0.7 }, { transform: 'translateX(70%)', opacity: 0, height: '0px', margin: '0', padding: '0' }], 420);
      if (gone()) return;
    }
    row.remove();
    const ghost = timeline.cardRow(answer, 'missed');
    el.tl.insertBefore(ghost, el.tl.children[res.right] || null);
    if (animated) animate(ghost, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], 260);
    timeline.scrollTo(ghost, animated);
  } else {
    row.classList.add('missed');
    if (animated) buzz([60, 40, 60]);
  }
  if (!animated) timeline.scrollTo($('.new, .missed', el.tl) || el.tl, false);

  drawVerdict(res, song);
  // Der Kasten unten nimmt der Zeitleiste Platz weg: Die neue Karte soll trotzdem ganz zu sehen sein
  const shown = $('.new, .missed', el.tl);
  if (shown) timeline.reveal(shown);
  busy = false;
}

function bumpScore(i) {
  const b = $('b', el.scores.children[i]);
  if (b) animate(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 480, fill: 'none' });
}

function drawVerdict(res, song) {
  const p = g.players[res.p];
  const pick = (list) => list[(g.log.length * 7 + res.y) % list.length];
  const won = p.cards.length >= g.goal;
  el.nowTitle.textContent = song.t;
  el.nowInfo.textContent = song.a;
  el.verdict.dataset.ok = res.ok ? '1' : '0';
  el.verdictTitle.textContent = won ? 'Das war die letzte Karte!' : res.ok ? pick(RIGHT) : res.kind === 'pass' ? pick(PASSED) : res.kind === 'timeout' ? 'Zeit um!' : pick(WRONG);
  let text;
  if (res.ok) text = won ? `${p.name} hat ${g.goal} Karten und gewinnt.` : `${res.y} stimmt. ${p.name} hat jetzt ${plural(p.cards.length, 'Karte', 'Karten')}.`;
  else if (res.kind === 'place') text = `Richtig wäre ${res.y} gewesen, ${plural(res.miss, 'Jahr', 'Jahre')} daneben.`;
  else text = `Der Song ist von ${res.y}.`;
  el.verdictText.textContent = text;
  const last = won || !G.cardsLeft(g);
  const next = g.players[(g.turn + 1) % g.players.length];
  el.nextText.textContent = last ? 'Zur Siegerehrung' : g.players.length > 1 ? `Weiter an ${next.name}` : 'Nächste Karte';
  el.verdict.hidden = false;
  animate(el.verdict, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
}

function goNext() {
  if (busy || !g || g.phase !== 'result') return;
  player.unlock();
  player.release(); // die Musik läuft weiter, bis das nächste Päckchen ausgepackt ist
  G.nextTurn(g);
  if (g.phase === 'end') { end(); return; }
  save();
  el.verdict.hidden = true;
  showHandoff();
}

/** Spielmenü offen oder zu: Die Uhr steht so lange, die Musik läuft weiter. */
export function pauseForMenu() {
  if (g && g.phase === 'pile') pileMs += performance.now() - pileSince;
  drawMusicToggle();
}
export function resumeFromMenu() {
  pileSince = performance.now();
  lastTick = 0;
}
