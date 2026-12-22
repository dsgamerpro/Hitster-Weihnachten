// Gast: schickt Wünsche an den Gastgeber und zeigt, was von dort kommt. Kennt keine Regeln.
import { Room } from './net.js?v=10';
import { PROTO } from './host.js?v=10';
import { faceKey } from './faces.js?v=10';

const HI = 4000;       // so oft ein Lebenszeichen
const LOST = 9500;     // so lange nichts vom Gastgeber gehört: Verbindung hakt
const AGAIN = 900;     // Wunsch nochmal schicken, bis er ankommt

let room = null;
let me = null;         // { id, name, face }
let state = null;
let liveN = 0;
let heard = 0;         // letzte Nachricht vom Gastgeber
let status = '';
let hooks = {};        // onState(state), onLive(live), onStatus(status), onOut(grund)
let timers = [];
let pending = [];
let lastN = 0;
let since = 0;
let again = true;
const blobs = new Map();

export const isJoined = () => !!room;
export const inRoom = () => !!state;
export const roomCode = () => (room ? room.code : '');
export const faceBlob = (key) => blobs.get(key) || '';
export const currentState = () => state;

/** Raum betreten. profile: { id, name, face } mit aufgelöstem Bild */
export function join(code, profile, opts) {
  leave(false);
  me = profile;
  hooks = opts;
  state = null;
  liveN = 0;
  heard = 0;
  pending = [];
  again = true;
  since = Date.now();
  room = new Room({ code, host: false, onMessage: receive, onLink: (on) => { if (on) hi(); check(); } });
  timers = [setInterval(hi, HI), setInterval(check, 1000), setInterval(resend, AGAIN)];
  check();
}

export function leave(tell = true) {
  timers.forEach(clearInterval);
  timers = [];
  if (room) {
    const r = room;
    if (tell) r.send({ t: 'out', id: me.id });
    setTimeout(() => r.close(), tell ? 300 : 0);
  }
  room = null;
  state = null;
  status = '';
}

export function setProfile(profile) { me = profile; hi(); introduce(true); }

function hi() {
  if (!room) return;
  const need = state ? [...new Set([...state.people.map((p) => p.f), ...(state.g ? state.g.players.map((p) => p.f) : [])])].filter((f) => f[0] === '#' && !blobs.has(f)) : [];
  room.send({ t: 'hi', p: PROTO, id: me.id, name: me.name, rev: state ? state.rev : 0, need, again });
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

function receive(m) {
  if (!room) return;
  heard = Date.now();
  if (m.t === 'state') {
    if (state && m.rev <= state.rev) { check(); return; } // schon da oder überholt
    state = m;
    again = false;
    blobs.set(faceKey(me.face), me.face);
    if (m.live) liveN = m.live.n;
    if (m.g) pending = pending.filter((x) => x.a.k === m.g.k); // zu einem früheren Schritt: hat sich erledigt
    else pending = [];
    hi();
    introduce();
    check();
    hooks.onState(m);
  } else if (m.t === 'live') takeLive(m);
  else if (m.t === 'beat') {
    if (!state || m.rev !== state.rev) hi(); else { introduce(); if (m.live) takeLive(m.live); }
  } else if (m.t === 'face') {
    if (typeof m.k !== 'string' || blobs.has(m.k)) return;
    blobs.set(m.k, m.v);
    if (state) hooks.onState(state);
  } else if (m.t === 'ack') {
    if (m.id === me.id) pending = pending.filter((x) => x.n !== m.n);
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

function out(why) { const f = hooks.onOut; leave(false); f(why); }

/** Wunsch schicken. replace: Ein älterer der gleichen Art ist damit überholt */
export function act(a) {
  if (!room || !state) return;
  if (a.do === 'slot') pending = pending.filter((x) => x.a.do !== 'slot');
  lastN = Math.max(lastN + 1, Date.now());
  const x = { t: 'do', id: me.id, n: lastN, a };
  pending.push(x);
  room.send(x);
}
function resend() { if (room && room.online) pending.forEach((x) => room.send(x)); }

function check() {
  if (!room) return;
  const now = Date.now();
  const next = !room.online && !state ? 'connecting' : !state ? (now - since > 9000 ? 'nobody' : 'waiting') : !room.online || now - heard > LOST ? 'lost' : 'in';
  if (next !== status) { status = next; hooks.onStatus(status); }
}
export const currentStatus = () => status;
