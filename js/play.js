// Eine Partie auf einem Handy, das im Kreis wandert: Handy weitergeben, Karte aussuchen, Song hören,
// einsortieren, auflösen. Die Regeln stehen in game.js, die Anzeige in stage.js.
import * as G from './game.js?v=16';
import * as stage from './stage.js?v=16';
import { buzz, keepAwake, toast } from './ui.js?v=16';
import { formatTime } from './common.js?v=16';
import { sound } from './sound.js?v=16';
import * as lib from './library.js?v=16';
import { t } from './skin.js?v=16';
import { openYearSheet } from './year-sheet.js?v=16';

const { el } = stage;
const SAVE_KEY = 'merryhits.partie';

let g = null;          // laufende Partie
let player = null;     // Wiedergabe
let onEnd = null;      // Partie vorbei → Siegerehrung
let busy = false;      // eine Animation läuft
let run = 0;           // zählt hoch, wenn die Partie verlassen wird: laufende Animationen brechen dann ab
let pileSince = 0;
let pileMs = 0;
let moved = 0;
let ticker = 0;
let lastTick = 0;

export function initPlay(opts) {
  player = opts.player;
  onEnd = opts.onEnd;
  // Neues aus der Jahresprüfung übernehmen, solange die Karte noch nicht aufgelöst ist
  lib.onLibraryChange((what, id) => { if (what === 'year' && g && newYear(g, id)) save(); });
  const pageLeft = () => { if (g && g.phase !== 'end') { tick(); save(); } };
  document.addEventListener('visibilitychange', () => { lastTick = 0; if (document.visibilityState !== 'visible') pageLeft(); });
  window.addEventListener('pagehide', pageLeft);
}

/** Geprüftes Jahr in eine laufende Partie übernehmen, solange die Karte noch nicht aufgelöst ist. */
export function newYear(game, id) {
  if (!game.songs[id] || game.phase === 'end') return false;
  if (game.log.some((l) => l.id === id) || game.players.some((p) => p.cards.some((c) => c.id === id))) return false;
  const { t: title, a, y: now } = game.songs[id];
  const { y } = lib.yearInfo({ id, t: title, a, s: now });
  if (!y || y === now) return false;
  game.songs[id].y = y;
  game.fix = { ...game.fix, [id]: y };
  return true;
}

// ---------------------------------------------------------------- Speichern

function save() { if (g.current && ['playing', 'paused', 'ended'].includes(player.view)) g.current.pos = Math.round(player.position() * 1000); storeSaved(g); }
/** Zwischenstand auf diesem Handy ablegen (auch für host.js). */
export function storeSaved(game) {
  game.at = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { /* Speicher voll: dann eben ohne Zwischenstand */ }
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

/** Partie speichern, ohne sie zu zeigen: Gleich lädt die Seite neu. */
export function storeGame(game) { g = null; localStorage.setItem(SAVE_KEY, JSON.stringify(game)); }

/** Darf die Seite jetzt neu laden, ohne dass jemand etwas davon hat oder verliert? */
export const canRenew = () => !!g && g.phase !== 'end' && !busy;

/** Neue oder gespeicherte Partie zeigen. from: Stelle im Song (ms), an der es nach dem Neuladen weitergeht */
export function openGame(game, from = 0) {
  leaveGame();
  g = game;
  run += 1;
  busy = false;
  stage.direct(ctrl);
  stage.setQuiet(false);
  keepAwake(true);
  player.warmUp();
  save();
  drawHead();
  if (g.phase === 'handoff') showHandoff();
  else if (g.phase === 'pile') showPile(false);
  else if (g.phase === 'listen' || g.phase === 'place') {
    // Nach einem Neuladen ist die Musik aus: weiter geht es am Plattenspieler
    g.phase = 'listen';
    showListen();
    player.cue(currentSong(), from || g.current.pos || 0);
    startTicker();
  } else if (g.phase === 'result') showResult(false);
}

export function leaveGame() {
  run += 1;
  stopTicker();
  stage.clear();
  if (g) { player.stop(); keepAwake(false); }
  g = null;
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

// ---------------------------------------------------------------- Kopfzeile

const people = (counts) => g.players.map((p, i) => ({ name: p.name, color: p.color, face: p.face, n: counts ? counts[i] : p.cards.length, on: i === g.turn }));

function drawHead(counts) {
  const p = me();
  stage.head({ title: g.players.length > 1 ? `${p.name} ist dran` : p.name, info: `Runde ${g.round} · Ziel: ${g.goal} Karten`, players: people(counts), goal: g.goal });
}

function drawTimer() {
  const on = !!(g && g.timeLimit && g.current && (g.phase === 'listen' || g.phase === 'place'));
  stage.timer(on ? g.timeLimit - g.current.thinkMs / 1000 : 0, on ? g.timeLimit : 0);
}

// ---------------------------------------------------------------- 1. Handy weitergeben

function showHandoff() {
  stopTicker();
  drawHead();
  drawTimer();
  const solo = g.players.length === 1;
  stage.handoff({
    kicker: solo ? `Runde ${g.round}` : g.log.length ? 'Handy weitergeben an' : 'Den Anfang macht',
    player: me(), button: solo ? t('pick.next') : 'Ich bin dran', players: people(), goal: g.goal, solo,
  });
}

// ---------------------------------------------------------------- 2. Haufen

function showPile(deal) {
  drawHead();
  drawTimer();
  busy = false;
  moved = 0;
  pileMs = 0;
  pileSince = performance.now();
  lib.checker.need(g.pile.map((c) => c.id)); // bis jemand auspackt, stehen die Jahre fest
  stage.showPile(g.pile, G.cardsLeft(g), deal);
}

async function pickCard(id, cardEl) {
  if (busy) return;
  busy = true;
  player.unlock(); // direkt im Tipp, sonst bleibt es auf Handys stumm
  buzz(20);
  sound('pick');
  const my = run;
  const pickMs = pileMs + performance.now() - pileSince;
  const from = cardEl.getBoundingClientRect();
  const design = g.pile.find((c) => c.id === id).d;
  if (!G.pickCard(g, id, { pickMs, moved })) { busy = false; stage.pile.locked = false; return; }
  lib.checker.prefer(id);
  save();
  const size = cardEl.offsetWidth;
  stage.setPhase('listen');
  drawListen();
  await stage.unwrap(from, size, design, () => my !== run);
  if (my !== run) return;
  busy = false;
  player.play(currentSong());
  startTicker();
}

/** Song lässt sich nicht abspielen: andere Karte, der Zug ist nicht verloren. */
function swapCard() {
  if (!g || !G.discardBroken(g)) return;
  stage.hideAlert();
  player.stop();
  stopTicker();
  if (g.phase === 'end') { end(); return; }
  save();
  showPile(false);
}

// ---------------------------------------------------------------- 3. Plattenspieler

function drawListen() {
  stage.readyDeck();
  drawPlayer(player.view);
  stage.hideAlert();
  stage.disarmPass();
  updateListenButtons();
}

function showListen() {
  stage.setPhase('listen');
  drawHead();
  drawListen();
  el.deck.classList.add('armed');
  if (player.view === 'error') showAlertAgain();
  drawTimer();
}

function updateListenButtons() {
  const ready = !['loading', 'error', 'idle'].includes(player.view) && !busy;
  stage.listenButtons({ mine: true, ready, restart: true, canRestart: ['playing', 'paused', 'ended'].includes(player.view) });
}

/** Wird bei jeder Änderung der Wiedergabe aufgerufen. */
export function drawPlayer(view) {
  if (!g || !el.deck) return;
  const remote = view === 'playing' && player.target && player.target.type === 'remote';
  stage.deckView(view, remote ? `Läuft auf „${player.target.name}“` : '');
  if (view === 'playing') { stage.hideAlert(); if (g.current && !g.current.started) { g.current.started = true; save(); } }
  updateListenButtons();
  drawNow();
}

let lastError = null;
export function showPlayError(text, opts) {
  lastError = { text, opts };
  if (g && (g.phase === 'place')) { stage.timeline.close(); g.phase = 'listen'; showListen(); } else showAlertAgain();
}
function showAlertAgain() {
  if (!lastError || !g || g.phase !== 'listen') return;
  stage.showAlert(lastError.text, lastError.opts);
}

// ---------------------------------------------------------------- Uhr

function startTicker() {
  clearInterval(ticker);
  lastTick = 0;
  stage.resetBeep();
  ticker = setInterval(tick, 250);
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
    stage.armAt(d ? Math.min(1, player.position() / d) : 0);
    if (now - lastSave > 4000) { lastSave = now; save(); }
    if (counts && g.timeLimit) stage.countDown(Math.ceil(g.timeLimit - g.current.thinkMs / 1000));
    if (g.timeLimit && g.current.thinkMs >= g.timeLimit * 1000 && !busy) resolve('timeout');
  }
}

function drawNow() {
  if (!g || !g.current || g.phase === 'result') return;
  const v = player.view;
  stage.now('Wo gehört der Song hin?', v === 'paused' ? 'Angehalten. Tipp auf die Platte.' : v === 'ended' ? 'Song zu Ende. Tipp auf die Platte.' : v === 'loading' ? 'Wird geladen …' : v === 'tap' ? 'Tipp auf die Platte.' : `Der Song läuft weiter · ${formatTime(player.position())}`);
}

// ---------------------------------------------------------------- 4. Einsortieren

function showPlace() {
  const from = el.vinyl.getBoundingClientRect();
  g.phase = 'place';
  save();
  drawNow();
  drawTimer();
  stage.showPlace({ cards: me().cards, slot: g.current.slot, from });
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
  stage.timeline.close();
  if (!G.resolveTurn(g, kind, { slot, thinkMs: g.current.thinkMs })) { busy = false; return; }
  save();
  drawTimer();
  showResult(true, cards, before);
}

async function showResult(animated, cardsBefore, countsBefore) {
  const res = g.last;
  const my = run;
  const p = g.players[res.p];
  busy = animated;
  drawHead(countsBefore);
  const cards = cardsBefore || (res.ok ? p.cards.filter((c) => c.id !== res.id) : p.cards);
  if (!(await stage.reveal({ res, cards, animated, song: g.songs[res.id], gone: () => my !== run, onScore: () => drawHead() }))) return;
  const won = p.cards.length >= g.goal;
  const next = g.players[(g.turn + 1) % g.players.length];
  stage.verdict({
    ok: res.ok, kind: res.kind,
    title: stage.verdictTitle(res, g.log.length, won),
    text: stage.verdictText(res, { who: p.name, cards: p.cards.length, goal: g.goal, won }),
    next: won || !G.cardsLeft(g) ? 'Zur Siegerehrung' : g.players.length > 1 ? `Weiter an ${next.name}` : 'Nächste Karte',
  });
  busy = false;
}

/** „Jahr falsch?“: Der Zug wird mit dem richtigen Jahr neu gewertet, und das Handy merkt es sich für später. */
function fixYear() {
  if (busy || !g || g.phase !== 'result') return;
  const { id } = g.last;
  const song = g.songs[id];
  openYearSheet({ song, y: song.y, note: stage.FIX_NOTE, button: 'Berichtigen', save: (y) => {
    lib.setYear(song, y);
    if (!g || g.phase !== 'result' || g.last.id !== id || !G.correctYear(g, y)) return;
    save();
    showResult(false);
    toast(`Berichtigt: „${song.t}“ ist von ${y}.`);
  } });
}

function goNext() {
  if (busy || !g || g.phase !== 'result') return;
  player.unlock();
  player.stop();
  G.nextTurn(g);
  if (g.phase === 'end') { end(); return; }
  save();
  el.verdict.hidden = true;
  showHandoff();
  sound(g.players.length > 1 ? 'handoff' : 'tap');
}

// ---------------------------------------------------------------- Knöpfe

const ctrl = {
  song: (id) => g.songs[id],
  ready() { player.unlock(); if (G.openPile(g)) { save(); showPile(true); } },
  pick: pickCard,
  move(id, x, y) { moved += 1; G.moveCard(g, id, x, y); save(); },
  toggle: () => player.toggle(),
  restart() { player.unlock(); player.restart(); },
  toPlace() { if (!busy) showPlace(); },
  toListen() { if (!busy) { stage.timeline.close(); g.phase = 'listen'; save(); showListen(); } },
  select(slot) { g.current.slot = slot; save(); el.btnConfirm.disabled = false; },
  confirm() { if (!busy && g.current && g.current.slot !== null) resolve('place'); },
  canPass: () => !busy,
  pass: () => resolve('pass'),
  next: goNext,
  wrong: fixYear,
  retry() { player.unlock(); stage.hideAlert(); player.retry(); },
  swap: swapCard,
};

/** Spielmenü offen oder zu: Musik und Uhr halten so lange an. */
let pausedByMenu = false;
export function pauseForMenu() {
  if (g && g.phase === 'pile') pileMs += performance.now() - pileSince;
  pausedByMenu = !!g && player.view === 'playing';
  if (pausedByMenu) player.pause();
}
export function resumeFromMenu() {
  pileSince = performance.now();
  lastTick = 0;
  if (pausedByMenu && g && player.song && player.view === 'paused') { player.unlock(); player.resume(); }
  pausedByMenu = false;
}
