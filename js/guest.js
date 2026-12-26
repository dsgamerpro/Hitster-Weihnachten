// Gast: schickt Wünsche an den Gastgeber und zeigt, was von dort kommt. Kennt keine Regeln.
//
// Nebenbei hält jeder Gast eine Sicherung der Partie (backup.js). Meldet sich der Gastgeber nicht mehr, übernimmt einer
// der Gäste. Wer, steht für alle gleich fest (heirs), und vorher wird gefragt, ob ihn wirklich niemand mehr hört.
import { Room, canZip } from './net.js?v=17';
import { PROTO } from './host.js?v=17';
import { rebuild, heirs } from './backup.js?v=17';
import { faceKey } from './faces.js?v=17';
import { isLoggedIn } from './spotify.js?v=17';

const HI = 4000;       // so oft ein Lebenszeichen
const LOST = 10_000;   // so lange nichts vom Gastgeber gehört: Verbindung hakt
const AGAIN = 900;     // Wunsch nochmal schicken, bis er ankommt
const SLOW = 2000;     // so lange ist ein Wunsch schon unterwegs: Bescheid sagen
const TAKE = 20_000;   // so lange ohne Gastgeber, dann übernimmt der erste Gast …
const NEXT = 7000;     // … und wenn der es nicht tut, nach dieser Zeit der nächste
const ASK = 7000;      // so lange vorher die anderen fragen, ob sie den Gastgeber noch hören
const KEEP = 12 * 3600_000;
const SONGS = 'merryhits.sicherung.songs';
const STAND = 'merryhits.sicherung.stand';

let room = null;
let me = null;         // { id, name, face }
let state = null;
let term = 0;          // Amtszeit des Gastgebers: Bei jedem Wechsel eins mehr. Es gilt immer die höchste
let boss = '';         // sein Handy
let liveN = 0;
let heard = 0;         // letzte Nachricht vom Gastgeber
let fresh = 0;         // seit wann diese Leitung steht und das Handy wach ist
let status = '';
let hooks = {};        // onState(state), onLive(live), onStatus(status), onOut(grund), onHeir(): Dieses Handy soll übernehmen
let timers = [];
let pending = [];      // Wünsche, die noch nicht angekommen sind
let resendTimer = 0;
let lastN = 0;
let since = 0;
let again = true;
let claim = null;      // Platz, den ich wiederhaben möchte
let pieces = null;     // { gid, n, list }: Songs der Partie, während sie ankommen
let songs = null;      // { gid, text }
let rest = null;       // { v, game }
let away = false;      // Der Gastgeber hat selbst gesagt, dass er die App gerade verlassen hat
let asked = 0;
let staleAt = 0;
const blobs = new Map();

export const isJoined = () => !!room;
export const inRoom = () => !!state;
export const roomCode = () => (room ? room.code : '');
export const faceBlob = (key) => blobs.get(key) || '';
export const currentState = () => state;

const read = (key) => { try { const x = JSON.parse(localStorage.getItem(key) || 'null'); return x && Date.now() - x.at < KEEP ? x : null; } catch { return null; } };
const write = (key, x) => { try { localStorage.setItem(key, JSON.stringify({ ...x, at: Date.now() })); } catch { /* dann gibt es die Sicherung nur, solange die Seite offen ist */ } };
export function dropBackup() { songs = null; rest = null; pieces = null; localStorage.removeItem(SONGS); localStorage.removeItem(STAND); }

/** Raum betreten. profile: { id, name, face } mit aufgelöstem Bild */
export function join(code, profile, opts) {
  leave(false);
  me = profile;
  hooks = opts;
  state = null;
  term = 0;
  boss = '';
  liveN = 0;
  heard = 0;
  pending = [];
  again = true;
  claim = null;
  away = false;
  pieces = null;
  songs = null;
  rest = null;
  since = fresh = Date.now();
  // Nach dem Neuladen liegt die Sicherung noch da
  const old = read(STAND);
  const box = read(SONGS);
  if (old && old.code === code) { rest = old.rest; if (box && rest && box.gid === rest.game.gid) songs = { gid: box.gid, text: box.text }; }
  room = new Room({ code, host: false, onMessage: receive, onLink: (on) => { if (on) { fresh = Date.now(); hi(); } check(); } });
  timers = [setInterval(hi, HI), setInterval(check, 1000)];
  document.addEventListener('visibilitychange', awake);
  check();
}

export function leave(tell = true) {
  timers.forEach(clearInterval);
  timers = [];
  clearInterval(resendTimer);
  resendTimer = 0;
  document.removeEventListener('visibilitychange', awake);
  if (room) {
    const r = room;
    if (tell) r.send({ t: 'out', id: me.id });
    setTimeout(() => r.close(), tell ? 300 : 0);
  }
  room = null;
  state = null;
  status = '';
}

function awake() { if (document.visibilityState === 'visible') { fresh = Date.now(); hi(); check(); } }

export function setProfile(profile) { me = profile; hi(); introduce(true); }

function hi() {
  if (!room) return;
  const need = state ? [...new Set([...state.people.map((p) => p.f), ...(state.g ? state.g.players.map((p) => p.f) : [])])].filter((f) => f[0] === '#' && !blobs.has(f)) : [];
  const got = pieces ? pieces.list.map((x, i) => (x === undefined ? i : -1)).filter((i) => i >= 0) : null; // welche Stücke der Songs fehlen noch
  room.send({ t: 'hi', p: PROTO, id: me.id, name: me.name, rev: state ? state.rev : 0, e: term, h: boss, need, again, z: canZip, sp: isLoggedIn(), sg: songs ? songs.gid : '', miss: got, bv: rest ? rest.v : 0 });
}

let introducedAt = 0;
/** Name und Bild schicken, bis der Gastgeber sie richtig zurückmeldet. */
function introduce(now = false) {
  const p = state && state.people.find((x) => x.id === me.id);
  if (!p || (p.name === me.name.slice(0, 16) && p.f === faceKey(me.face))) return;
  if (!now && Date.now() - introducedAt < 1500) return;
  introducedAt = Date.now();
  room.send({ t: 'me', id: me.id, name: me.name, face: me.face });
}

/** Kommt das vom richtigen Gastgeber? Es gilt die höchste Amtszeit, bei Gleichstand die kleinere Kennung. */
function rightful(m) {
  if (m.e === term && m.h === boss) return true;
  if (m.e > term || (m.e === term && m.h < boss)) {
    if (boss) { liveN = 0; away = false; if (state) state.rev = 0; }
    term = m.e;
    boss = m.h;
    return true;
  }
  // Der frühere Gastgeber ist wieder da und weiß noch nichts vom Wechsel: Das Lebenszeichen verrät es ihm
  if (Date.now() - staleAt > 800) { staleAt = Date.now(); hi(); }
  return false;
}

function receive(m) {
  if (!room) return;
  if (m.t === 'poll') { if (m.id !== me.id && m.e === term && Date.now() - heard < 6000) room.send({ t: 'alive', e: term }, true); return; }
  if (m.t === 'alive') { if (m.e === term) fresh = Date.now(); return; } // Andere hören ihn noch, es liegt an meiner Leitung
  if (m.t === 'no' && m.id === me.id && m.e === undefined) { out(m.why); return; } // Gastgeber mit alter Fassung
  if (m.e === undefined || m.h === undefined || !rightful(m)) return;
  heard = Date.now();
  if (m.t === 'away') { away = true; check(); return; }
  away = false;
  if (m.t === 'state') {
    if (state && m.rev <= state.rev) { check(); return; } // schon da oder überholt
    state = m;
    again = false;
    blobs.set(faceKey(me.face), me.face);
    if (m.live) liveN = m.live.n;
    if (m.g) pending = pending.filter((x) => x.a.k === m.g.k); // zu einem früheren Schritt: hat sich erledigt
    else pending = [];
    if (claim && m.g && m.g.players.some((p) => p.dev === me.id)) claim = null;
    if (m.stage === 'end') dropBackup(); else if (rest) keepStand();
    hi();
    introduce();
    check();
    hooks.onState(m);
  } else if (m.t === 'live') takeLive(m);
  else if (m.t === 'beat') {
    if (!state || m.rev !== state.rev) hi(); else { introduce(); if (m.live) takeLive(m.live); }
  } else if (m.t === 'songs') takeSongs(m);
  else if (m.t === 'bak') {
    if (rest && rest.game.gid === m.g.gid && m.v <= rest.v && m.e === rest.e) return;
    rest = { v: m.v, e: m.e, game: m.g };
    keepStand();
    hi(); // gleich bestätigen
  } else if (m.t === 'face') {
    if (typeof m.k !== 'string' || blobs.has(m.k)) return;
    blobs.set(m.k, m.v);
    if (state) hooks.onState(state);
  } else if (m.t === 'ack') {
    if (m.id === me.id) { pending = pending.filter((x) => x.n !== m.n); check(); }
  } else if (m.t === 'heir') {
    if (m.id === me.id && heritage()) hooks.onHeir('asked');
  } else if (m.t === 'no') {
    if (m.id === me.id) out(m.why);
  } else if (m.t === 'bye') out('bye');
  check();
}

function takeLive(l) {
  // Nach einem Neustart zählt der Gastgeber wieder von vorn, dann kommt aber erst ein neuer Stand
  if (!state || !state.g || l.k !== state.g.k || l.n <= liveN) return;
  liveN = l.n;
  state.live = l;
  hooks.onLive(l);
}

// ---------------------------------------------------------------- Sicherung

function keepStand() { write(STAND, { code: room.code, e: term, h: boss, rest, people: state ? state.people : [], cfg: state ? state.cfg : null }); }

function takeSongs(m) {
  if (songs && songs.gid === m.gid) return;
  if (!pieces || pieces.gid !== m.gid) pieces = { gid: m.gid, list: Array.from({ length: m.n }) };
  pieces.list[m.i] = m.s;
  if (pieces.list.some((x) => x === undefined)) return;
  songs = { gid: m.gid, text: pieces.list.join('') };
  pieces = null;
  write(SONGS, songs);
  hi();
}

/** Alles, was ein neuer Gastgeber braucht, oder null, wenn die Sicherung nicht vollständig ist. */
export function heritage() {
  if (!room) return null;
  const old = state ? null : read(STAND);
  const s = state || (old && old.code === room.code && old.cfg ? { people: old.people, cfg: old.cfg, stage: 'game', host: old.h, rev: 0 } : null);
  if (!s) return null;
  const running = s.stage === 'game' || s.stage === 'pause';
  const game = running && songs && rest ? rebuild(songs.text, rest.game) : null;
  if (running && !game) return null;
  const live = s.live && game && s.live.k === game.k ? s.live : null;
  if (live && game.current) game.current.thinkMs = Math.max(game.current.thinkMs, live.ms);
  if (game) game.players.forEach((p) => { p.face = p.face[0] === '#' ? blobs.get(p.face) || 'abc' : p.face; });
  return { code: room.code, term: Math.max(term, old ? old.e : 0), state: s, game, from: live ? live.pos * 1000 : 0, face: (f) => (f[0] === '#' ? blobs.get(f) || 'abc' : f) };
}

/** Der Gastgeber fehlt: Wer übernimmt und wann? { name, mine, left: Sekunden, ready: könnte ich sofort?, away } */
export function outlook() {
  if (!state) return null;
  const line = heirs(state.people, state.host);
  const at = line.findIndex((p) => p.id === me.id);
  const auto = state.stage === 'game' && line.length > 0;
  const left = Math.ceil((TAKE - (Date.now() - Math.max(heard, fresh))) / 1000);
  return { name: auto ? line[0].name : '', mine: at === 0, at, left: auto ? left : null, ready: state.stage !== 'end' && !!heritage(), away };
}

function thinkOfHeir() {
  const { stage } = state;
  if (stage !== 'game' || !room.online || document.visibilityState !== 'visible') return;
  const quiet = Date.now() - Math.max(heard, fresh);
  if (quiet > TAKE - ASK && Date.now() - asked > 1500) { asked = Date.now(); room.send({ t: 'poll', id: me.id, e: term }, true); hi(); }
  const at = heirs(state.people, state.host).findIndex((p) => p.id === me.id);
  if (at >= 0 && quiet > TAKE + at * NEXT && heritage()) hooks.onHeir('gone');
}

// ---------------------------------------------------------------- Wünsche

function out(why) { const f = hooks.onOut; dropBackup(); leave(false); f(why); }

/** Wunsch schicken, bis er bestätigt ist. */
export function act(a) {
  if (!room || !state) return;
  if (a.do === 'slot') pending = pending.filter((x) => x.a.do !== 'slot');
  lastN = Math.max(lastN + 1, Date.now());
  const x = { t: 'do', id: me.id, n: lastN, a };
  pending.push(x);
  room.send(x);
  if (!resendTimer) resendTimer = setInterval(resend, AGAIN);
}
function resend() {
  if (!pending.length && !claim) { clearInterval(resendTimer); resendTimer = 0; return; }
  if (!room || !room.online) return;
  pending.forEach((x) => room.send(x));
  if (claim) room.send({ t: 'seat', id: me.id, pid: claim });
}

/** Mit einem anderen Handy wieder da: den alten Platz zurückholen. pid: Person aus der laufenden Partie */
export function takeSeat(pid) {
  claim = pid;
  room.send({ t: 'seat', id: me.id, pid });
  if (!resendTimer) resendTimer = setInterval(resend, AGAIN);
}

function check() {
  if (!room) return;
  const now = Date.now();
  const quiet = now - heard;
  // Es müsste längst etwas gekommen sein: Leitungen prüfen und bald den Ersatz dazunehmen, statt nur zu warten
  if (document.visibilityState === 'visible' && now - Math.max(heard, fresh) > 7500) room.poke();
  if (now - Math.max(heard, since) > 9000) room.reinforce();
  const slow = pending.length && now - pending[0].n > SLOW;
  const next = !room.online && !state ? 'connecting' : !state ? (now - since > 9000 ? 'nobody' : 'waiting') : !room.online || away || quiet > LOST ? 'lost' : slow ? 'slow' : 'in';
  if (next !== status || next === 'lost') { status = next; hooks.onStatus(status); }
  if (state && next === 'lost') thinkOfHeir();
}
export const currentStatus = () => status;
