// Gastgeber: Dieses Handy spielt die Musik, hält die Karten und entscheidet alles. Die anderen Handys zeigen
// nur an, was hier passiert, und schicken Wünsche („Karte X nehmen“). Hier wird geprüft, ob sie erlaubt sind.
//
// Verschickt wird immer der ganze öffentliche Stand, nie nur eine Änderung. Geht eine Nachricht verloren oder
// lädt jemand neu, reicht der nächste Stand. Titel und Jahr des laufenden Songs verlassen dieses Handy erst
// bei der Auflösung.
//
// Nachrichten an die Gäste: state (ganzer Stand), live (Kleinkram, der sich oft ändert), beat (Lebenszeichen),
// face (Bild), ack (Wunsch angekommen), no (nicht dabei), bye (Raum zu).
import * as G from './game.js?v=9';
import { Room, newCode, newId } from './net.js?v=9';
import { faceKey, resolveFace } from './faces.js?v=9';
import { storeSaved, clearSaved, newYear } from './play.js?v=9';
import { calm, keepAwake } from './ui.js?v=9';
import { onLibraryChange, checker } from './library.js?v=9';
import { currentSkin, onSkin } from './skin.js?v=9';

export const PROTO = 1;      // ändert sich, wenn alte und neue Fassung nicht mehr zusammenpassen
const KEY = 'merryhits.raum';
const KEEP = 12 * 3600_000;  // so lange gilt ein Raumcode weiter
const BEAT = 3000;
const GONE = 14_000;         // so lange ohne Lebenszeichen, dann gilt ein Handy als weg
const UNWRAP = 2800;         // so lange packen alle aus, dann startet der Song

let room = null;
let code = '';
let people = [];             // { id, name, face, kind: 'host' | 'guest' | 'local', seen, off }
let banned = [];
let cfg = { mode: 'turns', goal: 10, time: 0, list: '', n: 0 };
let stage = 'lobby';         // lobby, game, pause, end
let game = null;
let fin = null;              // gekürzte Partie für die Siegerehrung der Gäste
let rev = 0;
let seq = 0;
let player = null;
let hooks = {};              // onState(state), onLive(live), onPeople(), onLink(an), onEnd(partie), onError(text, opts)
let myId = '';
let held = false;            // Spielmenü offen
let slots = {};              // gerade gewählte Lücke je Person (Partie-Nummer)
let lastDo = {};
let startTimer = 0;
let ticker = 0;
let beatTimer = 0;
let lastTick = 0;
let lastSave = 0;
let bootAt = 0;
const blobs = new Map();     // '#…' → eigenes Foto
const confirmed = new Set(); // wer den aktuellen Stand schon hat

export const isOpen = () => !!room;
export const isRunning = () => !!game && stage === 'game';
export const roomCode = () => code;
export const linked = () => !!room && room.online;
export const roster = () => people;
export const currentGame = () => game;
export const faceBlob = (key) => blobs.get(key) || '';

export function initHost(opts) {
  player = opts.player;
  hooks = opts;
  onLibraryChange((what, id) => { if (what === 'year' && game && newYear(game, id)) save(); });
  onSkin(() => { if (room && stage !== 'game') broadcast(); });
  const pageLeft = () => { if (isRunning()) save(); };
  document.addEventListener('visibilitychange', () => { lastTick = 0; if (document.visibilityState !== 'visible') pageLeft(); else if (room) beat(); });
  window.addEventListener('pagehide', pageLeft);
}

// ---------------------------------------------------------------- Raum

const readRoom = () => { try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); return r && Date.now() - r.at < KEEP ? r : null; } catch { return null; } };
function keepRoom() {
  try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now(), banned, people: people.map(({ id, name, face, kind }) => ({ id, name, face, kind })) })); } catch { /* egal */ }
}

/** Raum öffnen. me: { id, name, face } dieses Handys. want: Diesen Code weiterverwenden (Partie fortsetzen) */
export function openRoom(me, want = '') {
  myId = me.id;
  if (room && (!want || want === code)) return;
  if (room) shut();
  const old = readRoom();
  const use = old && (!want || old.code === want) ? old : null;
  code = want || (use ? use.code : newCode());
  banned = use ? use.banned || [] : [];
  people = use ? use.people.map((p) => ({ ...p, seen: 0, off: p.kind === 'guest' })) : [];
  if (!people.length) people = [{ id: me.id, name: me.name, face: resolveFace(me.face, true), kind: 'host' }];
  people.forEach((p) => { if (p.kind === 'host') p.id = me.id; });
  rev = Date.now();
  seq = 0;
  lastDo = {};
  bootAt = Date.now();
  stage = 'lobby';
  room = new Room({ code, host: true, onMessage: receive, onLink: (on) => { if (on) { rev += 1; sendState(); } hooks.onLink(on); } });
  beatTimer = setInterval(beat, BEAT);
  keepRoom();
}

function shut() {
  clearInterval(beatTimer);
  if (room) room.close();
  room = null;
}

/** Raum schließen, alle Gäste landen wieder in ihrem Menü. */
export async function closeRoom() {
  if (!room) return;
  const r = room;
  await r.send({ t: 'bye' });
  setTimeout(() => r.close(), 300);
  clearInterval(beatTimer);
  room = null;
  people = [];
  localStorage.removeItem(KEY);
}

/** Neuer Code, alle Gäste müssen neu dazukommen. */
export async function freshRoom(me) { await closeRoom(); openRoom(me); }

function beat() {
  if (!room) return;
  let changed = false;
  for (const p of people) {
    if (p.kind !== 'guest') continue;
    const off = Date.now() - Math.max(p.seen, bootAt) > GONE || !p.seen;
    if (off !== p.off) { p.off = off; changed = true; }
  }
  if (changed) broadcast();
  else room.send({ t: 'beat', rev, live: isRunning() ? live() : null });
}

// ---------------------------------------------------------------- Mitspieler

export function setPeople(list) { people = list; peopleChanged(); }
export function addLocal() { const p = { id: 'l' + newId(), name: '', face: 'abc', kind: 'local' }; people.push(p); peopleChanged(); return p; }
export function removePerson(id) {
  const p = people.find((x) => x.id === id);
  if (!p) return;
  people = people.filter((x) => x !== p);
  if (p.kind === 'guest') { banned.push(id); room.send({ t: 'no', id, why: 'kick' }); }
  peopleChanged();
}
export function changePerson(id, what) {
  const p = people.find((x) => x.id === id);
  if (!p) return;
  Object.assign(p, what);
  peopleChanged();
}
/** Gastgeber wieder als Mitspieler dazunehmen */
export function addHost(me) { people.unshift({ id: me.id, name: me.name, face: resolveFace(me.face, true), kind: 'host' }); peopleChanged(); }
export function configure(c) { cfg = { ...cfg, ...c }; if (room) broadcast(); }

function peopleChanged() {
  // In der laufenden Partie Namen und Bilder mitziehen. Personen ohne Handy hängen alle am Gastgeber, die bleiben, wie sie sind.
  if (game) {
    for (const p of people) {
      const q = game.players.find((x) => x.pid === p.id);
      if (q) { q.face = p.face; q.name = p.name.trim() || q.name; }
    }
  }
  keepRoom();
  if (room) broadcast();
  hooks.onPeople();
}

/** Namen, mit denen die Partie beginnt. Leere bekommen eine Nummer. */
export const playersForGame = () => people.filter((p) => !p.off).map((p) => ({ name: p.name, face: p.face, pid: p.id, dev: p.kind === 'guest' ? p.id : myId }));

// ---------------------------------------------------------------- Post von den Gästen

function receive(m) {
  if (m.t === 'hi') hello(m);
  else if (m.t === 'me') {
    const p = people.find((x) => x.id === m.id && x.kind === 'guest');
    if (!p) return;
    p.name = String(m.name || '').slice(0, 16);
    p.face = resolveFace(m.face);
    peopleChanged();
  } else if (m.t === 'do') {
    room.send({ t: 'ack', id: m.id, n: m.n });
    const p = people.find((x) => x.id === m.id);
    if (!p || !(m.n > (lastDo[m.id] || 0))) return; // kennen wir schon
    lastDo[m.id] = m.n;
    p.seen = Date.now();
    act(m.id, m.a || {});
  } else if (m.t === 'out') {
    const p = people.find((x) => x.id === m.id && x.kind === 'guest');
    if (!p) return;
    if (game && game.players.some((q) => q.dev === m.id)) { p.seen = 0; bootAt = 0; beat(); } else { people = people.filter((x) => x !== p); peopleChanged(); }
  }
}

function hello(m) {
  if (typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || m.id === myId) return;
  if (m.p !== PROTO) { room.send({ t: 'no', id: m.id, why: 'version' }); return; }
  let p = people.find((x) => x.id === m.id);
  if (!p) {
    if (banned.includes(m.id) && !m.again) { room.send({ t: 'no', id: m.id, why: 'kick' }); return; }
    if (people.length >= G.LIMITS.playersMax) { room.send({ t: 'no', id: m.id, why: 'full' }); return; }
    banned = banned.filter((x) => x !== m.id);
    p = { id: m.id, name: String(m.name || '').slice(0, 16), face: 'abc', kind: 'guest', seen: Date.now(), off: false };
    people.push(p);
    peopleChanged();
    hooks.onJoin(p);
  }
  p.seen = Date.now();
  if (p.off) { p.off = false; broadcast(); hooks.onPeople(); }
  if (m.rev === rev) confirmed.add(m.id); else later();
  for (const key of Array.isArray(m.need) ? m.need.slice(0, 12) : []) if (blobs.has(key)) room.send({ t: 'face', k: key, v: blobs.get(key) });
}

// ---------------------------------------------------------------- Öffentlicher Stand

const pub = (face) => { const key = faceKey(face); if (key !== face) blobs.set(key, face); return key; };

export function publicState() {
  const s = {
    t: 'state', p: PROTO, rev, stage, skin: currentSkin().id, host: myId, cfg,
    people: people.map((p) => ({ id: p.id, name: p.name, f: pub(p.face), kind: p.kind, off: !!p.off })),
  };
  if (stage === 'end') s.fin = fin;
  if (!game || stage !== 'game') return s;
  const g = game;
  const songs = {};
  const tell = (id) => { const x = g.songs[id]; songs[id] = { t: x.t, a: x.a, c: x.c }; };
  g.players.forEach((p) => p.cards.forEach((c) => tell(c.id)));
  if (g.phase === 'result') tell(g.last.id);
  s.g = {
    k: g.k, phase: g.phase, mode: g.mode, turn: g.turn, round: g.round, goal: g.goal, timeLimit: g.timeLimit, left: G.cardsLeft(g), n: g.log.length,
    players: g.players.map((p) => ({ name: p.name, color: p.color, f: pub(p.face), dev: p.dev, off: people.some((x) => x.id === p.pid && x.off), cards: p.cards })),
    pile: g.phase === 'pile' ? g.pile : null,
    d: g.current ? g.current.d : 0,
    last: g.phase === 'result' ? g.last : null,
    songs,
  };
  s.live = live();
  return s;
}

function live() {
  const g = game;
  const c = g.current;
  return {
    t: 'live', k: g.k, n: ++seq, v: player.view, pos: Math.round(player.position() * 10) / 10, len: c ? g.songs[c.id].d / 1000 : 0,
    ms: c ? Math.round(c.thinkMs) : 0, run: counting(), held,
    place: !!(c && c.place), slot: c && g.mode === 'turns' ? c.slot : null,
    done: c && c.answers ? Object.keys(c.answers).map(Number) : [],
  };
}

function broadcast() {
  rev += 1;
  confirmed.clear();
  if (isRunning()) hooks.onState(publicState());
  sendState();
  clearTimeout(resend);
  resend = setTimeout(recheck, 900, 0);
}
let resend = 0;
/** Wer den neuen Stand nicht bestätigt hat, bekommt ihn nochmal. */
function recheck(tries) {
  if (!room || !people.some((p) => p.kind === 'guest' && !p.off && !confirmed.has(p.id))) return;
  sendState();
  if (tries < 2) resend = setTimeout(recheck, 1300, tries + 1);
}
let sentAt = 0;
let waiting = 0;
function sendState() { clearTimeout(waiting); waiting = 0; sentAt = Date.now(); if (room) room.send(publicState()); }
/** Mehrere Nachfragen auf einmal beantworten */
function later() { if (!waiting) waiting = setTimeout(sendState, Math.max(20, 400 - (Date.now() - sentAt))); }

let liveTimer = 0;
function pushLive(wait = 0) {
  if (!isRunning()) return;
  hooks.onLive(live());
  if (liveTimer) return;
  liveTimer = setTimeout(() => { liveTimer = 0; if (isRunning() && room) room.send(live()); }, wait);
}

// ---------------------------------------------------------------- Partie

const save = () => storeSaved(game);
/** Es ist etwas Wesentliches passiert: merken und allen sagen. */
function step() {
  game.k += 1;
  slots = {};
  save();
  broadcast();
}

/** Partie beginnen oder fortsetzen. from: Stelle im Song (ms), an der es nach dem Neuladen weitergeht */
export function openGame(g, from = 0) {
  game = g;
  g.room = code;
  if (!g.k) g.k = (Date.now() % 1e9) * 10; // Partien sollen sich nicht verwechseln lassen
  fin = null;
  stage = 'game';
  held = false;
  slots = {};
  keepAwake(true);
  player.warmUp();
  startTicker();
  if (g.phase === 'handoff' && autoOpen()) g.k += 1;
  if (g.phase === 'place') g.phase = 'listen';
  if (g.phase === 'listen') player.cue(song(), from);
  save();
  broadcast();
}

/** Partie anhalten: Der Gastgeber geht ins Menü, der Stand bleibt gespeichert. */
export function suspend() {
  if (!game) return;
  if (stage === 'game') { save(); player.stop(); keepAwake(false); }
  clearTimeout(startTimer);
  stopTicker();
  game = null;
  stage = stage === 'end' ? 'lobby' : 'pause';
  if (room) broadcast();
}
export function toLobby() { fin = null; game = null; stage = 'lobby'; if (room) broadcast(); }

export function finishNow() {
  if (!isRunning()) return;
  game.phase = 'end';
  game.end = { reason: 'stopped' };
  game.current = null;
  end();
}

function end() {
  const done = game;
  clearTimeout(startTimer);
  stopTicker();
  player.stop();
  keepAwake(false);
  clearSaved();
  const songs = Object.fromEntries(done.log.map((l) => [l.id, { t: done.songs[l.id].t }]));
  fin = {
    songs, goal: done.goal, round: done.round, end: done.end, log: done.log, used: [], drawn: [], mode: done.mode,
    players: done.players.map((p) => ({ name: p.name, color: p.color, face: pub(p.face), dev: p.dev, cards: p.cards.map((c) => ({ y: c.y })) })),
  };
  stage = 'end';
  hooks.onEnd(done);
  broadcast();
}

const song = () => ({ id: game.current.id, d: game.songs[game.current.id].d });
/** Wer am eigenen Handy sitzt, bekommt den Haufen sofort. Nur wo sich mehrere ein Handy teilen, wird erst weitergegeben. */
function autoOpen() {
  const dev = G.activePlayer(game).dev;
  return game.players.filter((p) => p.dev === dev).length < 2 && G.openPile(game);
}

// ---------------------------------------------------------------- Wünsche ausführen

const active = () => G.activePlayer(game).dev;
const seat = (dev) => (game.mode === 'together' ? game.players.findIndex((p) => p.dev === dev) : active() === dev ? game.turn : -1);

/** Wunsch von einem Handy (dev), auch vom eigenen. a.k: Spielschritt, zu dem er gehört. Veraltete Wünsche verfallen. */
export function act(dev, a) {
  if (!isRunning() || a.k !== game.k) return;
  const g = game;
  const boss = dev === myId;
  const mine = active() === dev;
  const at = seat(dev);
  if (a.do === 'open' && mine) { if (G.openPile(g)) step(); }
  else if (a.do === 'pick' && mine) pick(a);
  else if (a.do === 'slot' && at >= 0 && g.phase === 'listen') {
    slots[at] = Number.isInteger(a.slot) ? a.slot : null;
    if (g.mode === 'turns') { g.current.place = !!a.place; g.current.slot = slots[at]; pushLive(60); }
  } else if ((a.do === 'lock' || a.do === 'pass') && at >= 0 && g.phase === 'listen') answer(at, a.do === 'lock' ? 'place' : 'pass', a.slot);
  else if (a.do === 'toggle' && (mine || boss) && g.phase === 'listen') player.toggle();
  else if (a.do === 'restart' && (mine || boss) && g.phase === 'listen') player.restart();
  else if (a.do === 'next' && (mine || boss)) next();
  else if (a.do === 'force' && boss) force();
  else if (a.do === 'retry' && boss) player.retry();
  else if (a.do === 'swap' && boss) swap();
}

function pick(a) {
  const g = game;
  if (!G.pickCard(g, a.id, { pickMs: Math.min(3600_000, Math.max(0, Number(a.ms) || 0)), moved: Math.max(0, Math.floor(Number(a.moved) || 0)) })) return;
  checker.prefer(a.id);
  player.stop();
  step();
  lastTick = 0;
  clearTimeout(startTimer);
  startTimer = setTimeout(() => { if (isRunning() && game === g && g.phase === 'listen') player.play(song()); }, calm() ? 60 : UNWRAP);
}

function answer(i, kind, slot) {
  const g = game;
  tick();
  if (g.phase !== 'listen') return; // gerade ist die Zeit abgelaufen
  const where = Number.isInteger(slot) ? slot : null;
  if (kind === 'place' && where === null) return;
  if (g.mode === 'turns') { if (G.resolveTurn(g, kind, { slot: where, thinkMs: g.current.thinkMs })) step(); return; }
  if (!G.lockAnswer(g, i, kind, { slot: where, thinkMs: g.current.thinkMs })) return;
  save();
  if (!G.waitingFor(g).length) { G.resolveRound(g); step(); } else pushLive();
}

/** Zeit um, oder der Gastgeber will nicht länger warten. In beiden Fällen zählt die Karte dort, wo sie schon liegt. */
function closeRound(late) {
  const g = game;
  if (g.phase !== 'listen') return;
  const { thinkMs } = g.current;
  if (g.mode === 'turns') {
    const slot = g.current.slot;
    G.resolveTurn(g, late ? 'timeout' : slot === null ? 'pass' : 'place', { slot, thinkMs });
  } else {
    if (!late) for (const i of G.waitingFor(g)) if (Number.isInteger(slots[i])) G.lockAnswer(g, i, 'place', { slot: slots[i], thinkMs });
    G.resolveRound(g, { rest: late ? 'timeout' : 'pass', slots, thinkMs });
  }
  step();
}

function force() {
  if (game.phase === 'listen') closeRound(false);
  else if (game.phase === 'pile' || game.phase === 'handoff') { G.skipPick(game); autoOpen(); step(); }
}

function swap() {
  if (!G.discardBroken(game)) return;
  clearTimeout(startTimer);
  player.stop();
  if (game.phase === 'end') end(); else step();
}

function next() {
  if (game.phase !== 'result') return;
  player.stop();
  G.nextTurn(game);
  if (game.phase === 'end') { end(); return; }
  autoOpen();
  step();
}

// ---------------------------------------------------------------- Musik und Uhr

/** Wird bei jeder Änderung der Wiedergabe aufgerufen. */
export function onView(view) {
  if (!isRunning()) return;
  if (view === 'playing' && game.current && !game.current.started) { game.current.started = true; save(); }
  tick();
  pushLive();
}

const counting = () => !!(game && game.phase === 'listen' && game.current && game.current.started && !held && ['playing', 'paused', 'ended'].includes(player.view) && document.visibilityState === 'visible');

function startTicker() { clearInterval(ticker); lastTick = 0; ticker = setInterval(tick, 200); }
function stopTicker() { clearInterval(ticker); ticker = 0; }
function tick() {
  if (!isRunning()) return;
  const now = performance.now();
  const on = counting();
  if (on && lastTick) game.current.thinkMs += Math.min(1500, now - lastTick);
  lastTick = on ? now : 0;
  if (!on) return;
  if (now - lastSave > 4000) { lastSave = now; save(); }
  if (game.timeLimit && game.current.thinkMs >= game.timeLimit * 1000) closeRound(true);
}

let pausedByMenu = false;
export function pauseForMenu() {
  if (!isRunning()) return;
  held = true;
  pausedByMenu = player.view === 'playing';
  if (pausedByMenu) player.pause();
  pushLive();
}
export function resumeFromMenu() {
  held = false;
  if (pausedByMenu && isRunning() && player.song && player.view === 'paused') { player.unlock(); player.resume(); }
  pausedByMenu = false;
  pushLive();
}

/** Darf die Seite jetzt neu laden? Nicht mitten im Auspacken. */
export const canRenew = () => isRunning() && !(game.phase === 'listen' && !player.song);
