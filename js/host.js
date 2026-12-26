// Gastgeber: Dieses Handy spielt die Musik, hält die Karten und entscheidet alles. Die anderen Handys zeigen
// nur an, was hier passiert, und schicken Wünsche („Karte X nehmen“). Hier wird geprüft, ob sie erlaubt sind.
//
// Verschickt wird immer der ganze öffentliche Stand, nie nur eine Änderung. Geht eine Nachricht verloren oder
// lädt jemand neu, reicht der nächste Stand. Titel und Jahr des laufenden Songs verlassen dieses Handy erst
// bei der Auflösung.
//
// Nachrichten an die Gäste: state (ganzer Stand), live (Kleinkram, der sich oft ändert), beat (Lebenszeichen),
// face (Bild), ack (Wunsch angekommen), no (nicht dabei), bye (Raum zu), away (gleich wieder da), songs und bak
// (Sicherung der Partie, siehe backup.js), heir (du übernimmst).
//
// Gastgeber kann jedes Handy werden. In jeder Nachricht steht deshalb, in welcher Amtszeit (e) und von wem (h) sie
// kommt. Taucht der frühere Gastgeber wieder auf, erkennt er an der höheren Amtszeit den Wechsel und spielt als Gast mit.
import * as G from './game.js?v=17';
import { Room, canZip, newCode, newId } from './net.js?v=17';
import { songPieces, gameRest, heirs } from './backup.js?v=17';
import { faceKey, resolveFace } from './faces.js?v=17';
import { storeSaved, savedGame, clearSaved, newYear } from './play.js?v=17';
import { calm, keepAwake } from './ui.js?v=17';
import { onLibraryChange, checker, setYear } from './library.js?v=17';

export const PROTO = 2;      // ändert sich, wenn alte und neue Fassung nicht mehr zusammenpassen
const KEY = 'merryhits.raum';
const KEEP = 12 * 3600_000;  // so lange gilt ein Raumcode weiter
const BEAT = 3000;
const GONE = 14_000;         // so lange ohne Lebenszeichen, dann gilt ein Handy als weg
const GRACE = 700;           // Zeit um: so lange noch auf Antworten warten, die gerade unterwegs sind
const UNWRAP = 2800;         // so lange packen alle aus, dann startet der Song

let room = null;
let code = '';
let term = 1;                // Amtszeit, siehe oben
let people = [];             // { id, name, face, kind: 'host' | 'guest' | 'local', seen, off, sp: hat Spotify, zip, bv: hat diese Sicherung }
let banned = [];
let cfg = { mode: 'turns', goal: 10, time: 0, list: '', n: 0 };
let stage = 'lobby';         // lobby, game, pause, end
let game = null;
let fin = null;              // gekürzte Partie für die Siegerehrung der Gäste
let rev = 0;
let seq = 0;
let player = null;
let hooks = {};              // onState(state), onLive(live), onPeople(), onLink(an), onEnd(partie), onError(text, opts), onReplaced(code, id)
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
/** Alles, was rausgeht, trägt Amtszeit und Kennung. */
const say = (msg) => (room ? room.send({ ...msg, e: term, h: myId }) : Promise.resolve(false));
export const roster = () => people;
export const currentGame = () => game;
export const faceBlob = (key) => blobs.get(key) || '';

export function initHost(opts) {
  player = opts.player;
  hooks = opts;
  onLibraryChange((what, id) => { if (what === 'year' && game && newYear(game, id)) { save(); backup(); } });
  const pageLeft = () => { if (isRunning()) save(); };
  document.addEventListener('visibilitychange', () => { lastTick = 0; if (document.visibilityState !== 'visible') { pageLeft(); say({ t: 'away' }); } else if (room) { announce(); beat(); } });
  window.addEventListener('pagehide', pageLeft);
}

// ---------------------------------------------------------------- Raum

const readRoom = () => { try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); return r && Date.now() - r.at < KEEP ? r : null; } catch { return null; } };
function keepRoom() {
  try { localStorage.setItem(KEY, JSON.stringify({ code, term, at: Date.now(), banned, people: people.map(({ id, name, face, kind, sp }) => ({ id, name, face, kind, sp })) })); } catch { /* egal */ }
}

/** Raum öffnen. me: { id, name, face } dieses Handys. want: Diesen Code weiterverwenden (Partie fortsetzen) */
export function openRoom(me, want = '') {
  myId = me.id;
  if (room && (!want || want === code)) return;
  shut();
  const old = readRoom();
  const use = old && (!want || old.code === want) ? old : null;
  code = want || (use ? use.code : newCode());
  term = use ? use.term || 1 : 1;
  banned = use ? use.banned || [] : [];
  people = use ? use.people.map((p) => ({ ...p, seen: 0, off: p.kind === 'guest' })) : [];
  if (!people.length) people = [{ id: me.id, name: me.name, face: resolveFace(me.face, true), kind: 'host' }];
  people.forEach((p) => { if (p.kind === 'host') p.id = me.id; });
  rev = Date.now();
  start();
}

function start() {
  seq = 0;
  lastDo = {};
  bootAt = Date.now();
  stage = 'lobby';
  shape = '';
  room = new Room({ code, host: true, onMessage: receive, onLink: (on) => { if (on) { announce(); rev += 1; sendState(); } hooks.onLink(on); } });
  clearInterval(beatTimer);
  beatTimer = setInterval(beat, BEAT);
  keepRoom();
}

/** Der bisherige Gastgeber ist weg: Dieses Handy führt den Raum weiter. will: siehe heritage() in guest.js */
export function inherit(me, will) {
  shut();
  const { state: s, game: g } = will;
  myId = me.id;
  code = will.code;
  term = will.term + 1;
  banned = [];
  cfg = { ...cfg, ...s.cfg };
  people = s.people.map((p) => ({
    id: p.id, name: p.name, face: will.face(p.f), sp: p.sp, seen: p.id === s.host ? 0 : Date.now(),
    kind: p.id === me.id ? 'host' : p.kind === 'local' ? 'local' : 'guest', off: p.id === s.host || (p.id !== me.id && !!p.off),
  }));
  if (!people.some((p) => p.id === me.id)) people.unshift({ id: me.id, name: me.name, face: resolveFace(me.face, true), kind: 'host' });
  // Wer kein eigenes Handy hat, spielt immer am Handy des Gastgebers mit
  if (g) for (const p of g.players) if (p.dev === s.host && p.pid !== s.host) p.dev = me.id;
  rev = Math.max(Date.now(), (s.rev || 0) + 1);
  start();
}

/** Anderen Gastgebern im selben Raum Bescheid sagen: Es kann nur einen geben. */
function announce() { if (room) room.send({ t: 'boss', id: myId, e: term }); }

/** Ein anderes Handy ist inzwischen Gastgeber. Hier ist Schluss, ohne dass jemand rausfliegt. */
function stepDown(by) {
  if (!room) return;
  const was = code;
  clearTimeout(startTimer);
  stopTicker();
  if (game && stage === 'game') { player.stop(); keepAwake(false); }
  const saved = savedGame();
  if (saved && saved.room === was) clearSaved(); // die Partie läuft jetzt woanders weiter
  shut();
  game = null;
  fin = null;
  stage = 'lobby';
  people = [];
  localStorage.removeItem(KEY);
  hooks.onReplaced(was, by);
}

/** Wer könnte sofort übernehmen? Nur wer verbunden ist und beim Spielen die neueste Sicherung hat. */
export const nextHost = () => heirs(people).find((p) => !game || stage === 'end' || p.bv === bv) || null;
/** Selbst abgeben. Der andere meldet sich als neuer Gastgeber, erst dann ist hier Schluss. Liefert false, wenn das nicht klappt. */
export async function handOver() {
  const heir = nextHost();
  if (!room || !heir) return false;
  const mine = room;
  if (isRunning()) { save(); player.stop(); }
  for (let i = 0; i < 6 && room === mine; i++) { say({ t: 'heir', id: heir.id }); await new Promise((r) => { setTimeout(r, 900); }); }
  return room !== mine;
}

function shut() {
  clearInterval(beatTimer);
  clearTimeout(resend);
  clearTimeout(waiting);
  waiting = 0;
  if (room) room.close();
  room = null;
}

/** Raum schließen, alle Gäste landen wieder in ihrem Menü. */
export async function closeRoom() {
  if (!room) return;
  const r = room;
  await say({ t: 'bye' });
  setTimeout(() => r.close(), 300);
  clearInterval(beatTimer);
  room = null;
  people = [];
  localStorage.removeItem(KEY);
}

/** Neuer Code, alle Gäste müssen neu dazukommen. */
export async function freshRoom(me) { await closeRoom(); openRoom(me); }

/** Sieht der Stand noch so aus, wie er zuletzt verschickt wurde? Sonst haben die Gäste etwas verpasst. */
let shape = '';
const shapeNow = () => JSON.stringify({ ...publicState(false), rev: 0 });

function beat() {
  if (!room) return;
  let changed = shape !== '' && shapeNow() !== shape;
  for (const p of people) {
    if (p.kind !== 'guest') continue;
    const off = Date.now() - Math.max(p.seen, bootAt) > GONE || !p.seen;
    if (off !== p.off) { p.off = off; changed = true; }
  }
  const away = people.filter((p) => p.kind === 'guest' && p.off).length;
  if (away) room.reinforce(); // vielleicht erreicht das fehlende Handy nur den Ersatz-Vermittler
  if (away && !people.some((p) => p.kind === 'guest' && !p.off)) room.poke(); // niemand mehr zu hören: Liegt es an mir?
  if (changed) broadcast();
  else say({ t: 'beat', rev, live: isRunning() ? live() : null });
}

// ---------------------------------------------------------------- Mitspieler

export function setPeople(list) { people = list; peopleChanged(); }
export function addLocal() { const p = { id: 'l' + newId(), name: '', face: 'abc', kind: 'local' }; people.push(p); peopleChanged(); return p; }
export function removePerson(id) {
  const p = people.find((x) => x.id === id);
  if (!p) return;
  people = people.filter((x) => x !== p);
  if (p.kind === 'guest') { banned.push(id); say({ t: 'no', id, why: 'kick' }); }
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

const above = (e, id) => e > term || (e === term && !!id && id < myId);
function receive(m) {
  if (m.t === 'boss') { if (m.id === myId) return; if (above(m.e, m.id)) stepDown(m.id); else announce(); return; }
  if (m.t === 'hi' && m.h && m.h !== myId && above(m.e, m.h)) { stepDown(m.h); return; } // die Gäste hören längst auf jemand anderen
  if (m.t === 'hi') hello(m);
  else if (m.t === 'seat') seatFor(m);
  else if (m.t === 'me') {
    const p = people.find((x) => x.id === m.id && x.kind === 'guest');
    if (!p) return;
    p.name = String(m.name || '').slice(0, 16);
    p.face = resolveFace(m.face);
    peopleChanged();
  } else if (m.t === 'do') {
    say({ t: 'ack', id: m.id, n: m.n });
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
  if (m.p !== PROTO) { say({ t: 'no', id: m.id, why: 'version' }); return; }
  let p = people.find((x) => x.id === m.id);
  if (!p) {
    if (banned.includes(m.id) && !m.again) { say({ t: 'no', id: m.id, why: 'kick' }); return; }
    const name = String(m.name || '').slice(0, 16);
    // Gleicher Name und das andere Handy ist weg: Das ist dieselbe Person mit einem neuen Handy oder Browser
    const twin = people.find((x) => x.kind === 'guest' && x.off && name && plain(x.name) === plain(name));
    if (!twin && people.length >= G.LIMITS.playersMax) { say({ t: 'no', id: m.id, why: 'full' }); return; }
    banned = banned.filter((x) => x !== m.id);
    p = { id: m.id, name, face: 'abc', kind: 'guest', seen: Date.now(), off: false };
    people.push(p);
    if (twin) { swapSeat(twin, p); if (game) save(); }
    peopleChanged();
    hooks.onJoin(p);
  }
  p.seen = Date.now();
  p.zip = !!m.z;
  room.zip = canZip && people.every((x) => x.kind !== 'guest' || x.off || x.zip);
  if (p.sp !== !!m.sp) { p.sp = !!m.sp; keepRoom(); } // die anderen erfahren es mit dem nächsten Lebenszeichen
  p.bv = m.sg && game && m.sg === game.gid ? m.bv : 0;
  if (p.off) { p.off = false; broadcast(); hooks.onPeople(); }
  if (m.rev === rev) confirmed.add(m.id); else later();
  for (const key of Array.isArray(m.need) ? m.need.slice(0, 12) : []) if (blobs.has(key)) say({ t: 'face', k: key, v: blobs.get(key) });
  if (game && stage !== 'end') { if (m.sg !== game.gid) sendSongs(Array.isArray(m.miss) ? m.miss : null); if (m.bv !== bv) sendRest(); }
}
const plain = (s) => String(s || '').trim().toLowerCase();

/** Person neu mit dem Platz von old weiterspielen lassen. */
function swapSeat(old, p) {
  if (game) for (const q of game.players) if (q.pid === old.id) { q.pid = p.id; q.dev = p.id; }
  const i = people.indexOf(old);
  people = people.filter((x) => x !== p);
  people[i] = p; // die Reihenfolge bleibt
  if (p.face === 'abc') p.face = old.face;
  if (!p.name) p.name = old.name;
}
/** Jemand ist mit einem anderen Handy zurück und tippt an, wer er war. Geht nur, solange das alte Handy weg ist. */
function seatFor(m) {
  const p = people.find((x) => x.id === m.id && x.kind === 'guest');
  const old = people.find((x) => x.id === m.pid && x.kind === 'guest' && x.off);
  if (!p || !old || !game || game.players.some((q) => q.dev === p.id)) return;
  p.name = old.name;
  p.face = old.face;
  swapSeat(old, p);
  save();
  peopleChanged();
}

// ---------------------------------------------------------------- Sicherung für die Gäste

let bv = 0;                  // laufende Nummer der Sicherung
let songsAt = 0;
let restAt = 0;
let restTimer = 0;
let pieces = { gid: '', list: [] };

function sendSongs(missing) {
  if (Date.now() - songsAt < 2500) return;
  songsAt = Date.now();
  if (pieces.gid !== game.gid) pieces = { gid: game.gid, list: songPieces(game) };
  const { gid, list } = pieces;
  // In Ruhe hintereinander, damit die Leitung für das Spiel frei bleibt
  (missing || list.map((_, i) => i)).forEach((i, k) => setTimeout(() => { if (list[i] !== undefined && game && game.gid === gid) say({ t: 'songs', gid, i, n: list.length, s: list[i] }); }, k * 90));
}
function sendRest(now = false) {
  if (!room || !game || !people.some((p) => p.kind === 'guest' && !p.off)) return;
  clearTimeout(restTimer);
  if (!now && Date.now() - restAt < 1200) { restTimer = setTimeout(sendRest, 1300, true); return; }
  restAt = Date.now();
  say({ t: 'bak', v: bv, g: gameRest(game, pub) });
}
/** Etwas hat sich getan: neue Sicherung verteilen. */
function backup() { bv += 1; sendRest(true); }

// ---------------------------------------------------------------- Öffentlicher Stand

const pub = (face) => { const key = faceKey(face); if (key !== face) blobs.set(key, face); return key; };

export function publicState(withLive = true) {
  const s = {
    t: 'state', p: PROTO, rev, stage, host: myId, cfg,
    people: people.map((p) => ({ id: p.id, name: p.name, f: pub(p.face), kind: p.kind, off: !!p.off, sp: !!p.sp })),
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
    players: g.players.map((p) => ({ name: p.name, color: p.color, f: pub(p.face), dev: p.dev, pid: p.pid, off: people.some((x) => x.id === p.pid && x.off), cards: p.cards })),
    pile: g.phase === 'pile' ? g.pile : null,
    d: g.current ? g.current.d : 0,
    last: g.phase === 'result' ? g.last : null,
    songs,
    art: g.phase === 'listen' ? g.songs[g.current.id].c : '', // Cover schon laden, gezeigt wird es erst bei der Auflösung
  };
  if (withLive) s.live = live();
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
  shape = shapeNow();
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
  resend = setTimeout(recheck, Math.min(4000, 1300 * (tries + 1)), tries + 1); // bis es alle bestätigt haben oder als weg gelten
}
let sentAt = 0;
let waiting = 0;
function sendState() { clearTimeout(waiting); waiting = 0; sentAt = Date.now(); if (room) { if (!shape) shape = shapeNow(); say(publicState()); } }
/** Mehrere Nachfragen auf einmal beantworten */
function later() { if (!waiting) waiting = setTimeout(sendState, Math.max(20, 400 - (Date.now() - sentAt))); }

let liveTimer = 0;
function pushLive(wait = 0) {
  if (!isRunning()) return;
  hooks.onLive(live());
  if (liveTimer) return;
  liveTimer = setTimeout(() => { liveTimer = 0; if (isRunning() && room) say(live()); }, wait);
}

// ---------------------------------------------------------------- Partie

/** Auf diesem Handy merken, samt der Stelle im Song. */
const save = () => { if (game.current && ['playing', 'paused', 'ended'].includes(player.view)) game.current.pos = Math.round(player.position() * 1000); storeSaved(game); };
/** Es ist etwas Wesentliches passiert: merken und allen sagen. */
function step() {
  game.k += 1;
  slots = {};
  if (game.phase === 'pile') checker.need(game.pile.map((c) => c.id)); // bis jemand auspackt, stehen die Jahre fest
  save();
  broadcast();
  backup();
}

/** Partie beginnen oder fortsetzen. from: Stelle im Song (ms), an der es nach dem Neuladen weitergeht */
export function openGame(g, from = 0) {
  game = g;
  g.room = code;
  if (!g.gid) g.gid = newId();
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
  if (g.phase === 'listen') player.cue(song(), from || g.current.pos || 0);
  save();
  keepRoom();
  broadcast();
  bv = Date.now(); // höher als alles, was die Gäste von früher haben
  backup();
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
  } else if ((a.do === 'lock' || a.do === 'pass') && at >= 0 && g.phase === 'listen') answer(at, a.do === 'lock' ? 'place' : 'pass', a.slot, a.ms);
  else if (a.do === 'toggle' && (mine || boss) && g.phase === 'listen') player.toggle();
  else if (a.do === 'restart' && (mine || boss) && g.phase === 'listen') player.restart();
  else if (a.do === 'next' && (mine || boss)) next();
  else if (a.do === 'year') wrongYear(dev, a);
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

function answer(i, kind, slot, ms) {
  const g = game;
  // Es zählt der Moment des Tipps, nicht der, in dem die Nachricht hier ankommt
  const thinkMs = Math.round(Number.isFinite(ms) ? G.clamp(ms, Math.max(0, g.current.thinkMs - 4000), g.current.thinkMs) : g.current.thinkMs);
  const where = Number.isInteger(slot) ? slot : null;
  if (kind === 'place' && where === null) return;
  if (g.mode === 'turns') { if (G.resolveTurn(g, kind, { slot: where, thinkMs })) step(); return; }
  if (!G.lockAnswer(g, i, kind, { slot: where, thinkMs })) return;
  save();
  if (!G.waitingFor(g).length) { G.resolveRound(g); step(); } else { pushLive(); backup(); }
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

/** Jemand sagt, das Jahr des aufgelösten Songs stimmt nicht. Vorschläge von anderen Handys bestätigt erst der Gastgeber. */
let proposal = false;
async function wrongYear(dev, { id, y }) {
  const g = game;
  if (g.phase !== 'result' || g.last.id !== id || !Number.isInteger(y) || y < 1900 || y > new Date().getFullYear() || y === g.songs[id].y) return;
  const song = g.songs[id];
  if (dev !== myId) {
    if (proposal) return; // eine Frage nach der anderen
    proposal = true;
    const who = people.find((p) => p.id === dev);
    const yes = await hooks.onYear({ who: (who && who.name) || 'Jemand', song, y }).finally(() => { proposal = false; });
    if (!yes) return;
  }
  setYear(song, y);
  // Inzwischen kann es weitergegangen sein: Dann gilt das Jahr erst ab der nächsten Runde
  if (game !== g || g.phase !== 'result' || g.last.id !== id || !G.correctYear(g, y)) return;
  save();
  broadcast();
  backup();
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

function startTicker() { clearInterval(ticker); lastTick = 0; ticker = setInterval(tick, 250); }
function stopTicker() { clearInterval(ticker); ticker = 0; }
function tick() {
  if (!isRunning()) return;
  const now = performance.now();
  const on = counting();
  if (on && lastTick) game.current.thinkMs += Math.min(1500, now - lastTick);
  lastTick = on ? now : 0;
  if (!on) return;
  if (now - lastSave > 4000) { lastSave = now; save(); }
  if (!game.timeLimit) return;
  const over = game.current.thinkMs - game.timeLimit * 1000;
  const others = game.mode === 'turns' ? active() !== myId : G.waitingFor(game).some((i) => game.players[i].dev !== myId);
  if (over >= (others ? GRACE : 0)) closeRound(true);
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
