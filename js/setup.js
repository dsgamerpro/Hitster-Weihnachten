// Bildschirm „Neues Spiel“: ein Handy oder mehrere, Musik, Mitspieler samt Reihenfolge, Ziel und Zeitlimit.
import * as G from './game.js?v=16';
import * as lib from './library.js?v=16';
import * as host from './host.js?v=16';
import { qrSvg } from './qr.js?v=16';
import { nice, roomLink, shareRoom } from './room.js?v=16';
import { chooseFace, faceEl, resolveFace, spotifyFace, onAccount, me, saveMe } from './faces.js?v=16';
import { t } from './skin.js?v=16';
import { drawOffer } from './like.js?v=16';
import { $, h, icon, cover, toast, plural, buzz, animate, ask } from './ui.js?v=16';

const KEY = 'merryhits.aufbau';
const GOALS = [5, 10, 15, 20, 30];
const TIMES = [0, 30, 60, 90, 120];

// players: Mitspieler beim Spiel mit einem Handy, [{ name, face }]. Wer am eigenen Handy sitzt, steht in host.js.
const state = { players: [{ name: 'Mama', face: '' }, { name: 'Papa', face: '' }], goal: 10, time: 0, phones: 'one', mode: 'turns', gaveFace: false };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && Array.isArray(s.players) && s.players.length) {
    // Bis Version 6 waren Mitspieler nur Namen
    Object.assign(state, s, { players: s.players.slice(0, G.LIMITS.playersMax).map((p) => (p && typeof p === 'object' ? { name: String(p.name || ''), face: String(p.face || '') } : { name: String(p), face: '' })) });
  }
} catch { /* Standard */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Der Speicher ist voll, das Bild wird nicht behalten.'); } };

let ol;
let opts;
const many = () => state.phones === 'many';
export const wantsRoom = many;

export function initSetup(o) {
  opts = o;
  ol = $('#players');
  $('#setupMusic').addEventListener('click', o.onMusic);
  $('#sureOnly').addEventListener('change', (e) => { lib.setSureOnly(e.target.checked); drawMusic(); tellGuests(); });
  $('#btnAddPlayer').addEventListener('click', addPlayer);
  $('#btnShuffle').addEventListener('click', shufflePlayers);
  $('#btnGo').addEventListener('click', go);
  $('#phones').addEventListener('change', (e) => setPhones(e.target.value));
  $('#modes').addEventListener('change', (e) => { state.mode = e.target.value; save(); tellGuests(); drawPlayers(); drawNote(); });
  $('#goalStepper').addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) setGoal(state.goal + Number(b.dataset.step)); });
  $('#timeStepper').addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const step = Number(b.dataset.step);
    if (!state.time) setTime(step > 0 ? G.LIMITS.timeMin : 0);
    else setTime(state.time + step < G.LIMITS.timeMin ? 0 : state.time + step);
  });
  $('#goalPresets').replaceChildren(...GOALS.map((n) => h('button', { type: 'button', 'data-v': n, text: n, onclick: () => setGoal(n) })));
  $('#timePresets').replaceChildren(...TIMES.map((n) => h('button', { type: 'button', 'data-v': n, text: n ? (n < 120 ? `${n} s` : '2 min') : 'Ohne', onclick: () => setTime(n) })));
  $('#qr').addEventListener('click', () => $('#roomCard').classList.toggle('big'));
  $('#btnShare').addEventListener('click', () => shareRoom(host.roomCode()));
  $('#btnNewCode').addEventListener('click', async () => {
    if (!(await ask({ title: 'Neuen Code erzeugen?', text: 'Wer schon verbunden ist, fliegt raus und muss neu scannen.', yes: 'Neuer Code' }))) return;
    await host.freshRoom(profile());
    openSetup();
  });
  lib.onLibraryChange(() => { if (!$('#screen-setup').hidden) { drawMusic(); tellGuests(); } });
  onAccount(() => { giveFace(); if (!$('#screen-setup').hidden) drawPlayers(); });
}

const profile = () => { if (!me().name) saveMe({ name: (spotifyFace() && spotifyFace().name.split(' ')[0].slice(0, 16)) || state.players[0].name }); return me(); };

/** Das Spotify-Bild bekommt, wer so heißt wie das Konto, sonst die erste Person. Einmal, danach entscheidet ihr. */
function giveFace() {
  const a = spotifyFace();
  if (!a || state.gaveFace || state.players.some((p) => p.face === 'spotify')) return;
  const plain = (s) => s.trim().toLowerCase();
  const p = state.players.find((x) => x.name.trim() && plain(a.name).split(/[\s._-]+/).includes(plain(x.name))) || state.players[0];
  if (p.face) return;
  p.face = 'spotify';
  state.gaveFace = true;
  save();
}

export function openSetup() {
  giveFace();
  if (many()) openRoom();
  document.querySelectorAll('input[name=phones]').forEach((x) => { x.checked = x.value === state.phones; });
  document.querySelectorAll('input[name=mode]').forEach((x) => { x.checked = x.value === state.mode; });
  $('#modeCard').hidden = !many();
  $('#roomCard').hidden = !many();
  $('#setupLike').hidden = drawOffer($('#setupLike'), opts.allowLike) || !many();
  drawPlayers();
  drawNumbers();
  drawMusic();
}

/** Dieses Handy hat eine Runde übernommen: Der Aufbau zeigt ab jetzt „Mehrere Handys“. */
export function hostMany() { state.phones = 'many'; save(); }

function setPhones(v) {
  state.phones = v;
  save();
  if (v === 'one' && host.isOpen()) host.closeRoom();
  openSetup();
}

// ---------------------------------------------------------------- Raum für mehrere Handys

let shownCode = '';
function openRoom() {
  host.openRoom(profile());
  tellGuests();
  drawRoom();
}

export function drawRoom() {
  if (!many() || !host.isOpen()) return;
  const code = host.roomCode();
  if (code !== shownCode) { shownCode = code; $('#qr').innerHTML = qrSvg(roomLink(code)); $('#roomCode').textContent = nice(code); }
  const here = host.roster().filter((p) => p.kind === 'guest' && !p.off).length;
  const box = $('#roomState');
  box.classList.toggle('on', host.linked());
  box.textContent = !host.linked() ? 'Verbindung wird aufgebaut …' : here ? `${plural(here, 'Handy ist', 'Handys sind')} verbunden` : 'Bereit. Noch ist niemand dazugekommen.';
}

function tellGuests() {
  if (!many() || !host.isOpen()) return;
  const list = lib.selectedPlaylist();
  host.configure({ mode: state.mode, goal: state.goal, time: state.time, list: list ? list.name : '', n: songCount(list) });
}

/** Jemand ist dazugekommen, gegangen oder hat sich umbenannt. */
export function peopleChanged() { if (!$('#screen-setup').hidden && many()) { drawPlayers(); drawRoom(); drawNote(); } }

// ---------------------------------------------------------------- Musik

/** So viele Songs kämen jetzt ins Spiel. */
const songCount = (list) => { if (!list) return 0; const s = lib.listStats(list); return lib.isSureOnly() ? s.sure : s.on; };

function drawMusic() {
  const list = lib.selectedPlaylist();
  $('#setupCover').replaceWith(Object.assign(cover(list && list.img), { id: 'setupCover' }));
  $('#setupName').textContent = list ? list.name : 'Noch keine Playlist';
  const s = list && lib.listStats(list);
  $('#setupInfo').textContent = !list ? 'Tippen und eine Playlist hinzufügen' : s.open ? `${plural(s.on, 'Song', 'Songs')} · Jahre werden noch geprüft (${s.total - s.open} von ${s.total})` : `${plural(s.on, 'Song', 'Songs')}${s.on && s.sure === s.on ? ' · Jahre geprüft' : ''}`;
  $('#sureRow').hidden = !s || s.sure === s.on; // ist alles geprüft, gibt es nichts zu entscheiden
  $('#sureOnly').checked = lib.isSureOnly();
  if (s) $('#sureInfo').textContent = lib.isSureOnly() ? `${s.on - s.sure} von ${s.on} Songs bleiben draußen, ihr Jahr ist nicht sicher` : `Bei ${plural(s.on - s.sure, 'Song', 'Songs')} ist das Jahr nicht sicher, sie kommen zuletzt dran`;
  drawNote();
}

const playing = () => (many() ? host.playersForGame() : state.players);

function problem() {
  const list = lib.selectedPlaylist();
  if (!list) return 'Wähl zuerst oben die Musik aus.';
  const who = playing();
  if (!who.length) return 'Es spielt noch niemand mit.';
  if (many() && state.mode === 'together' && host.roster().filter((p) => p.kind !== 'guest').length > 1) return 'Für „Alle gleichzeitig“ braucht jede Person ein eigenes Handy. Nehmt „Reihum“ oder entfernt, wer keins hat.';
  const s = lib.listStats(list);
  const n = songCount(list);
  const need = G.minSongs(who.length);
  if (n < need && s.on >= need) return `Erst ${plural(n, 'Song hat', 'Songs haben')} ein geprüftes Jahr, ${need} braucht ihr. ${s.open ? 'Wartet einen Moment oder schaltet' : 'Schaltet'} oben „Nur geprüfte Songs“ aus.`;
  if (n < need) return `Für ${plural(who.length, 'Person', 'Personen')} braucht es mindestens ${need} Songs. Angewählt ${n === 1 ? 'ist' : 'sind'} ${n}.`;
  return '';
}

function drawNote() {
  const el = $('#setupNote');
  const bad = problem();
  const list = lib.selectedPlaylist();
  const n = songCount(list);
  const away = many() ? host.roster().filter((p) => p.off).map((p) => p.name || 'Jemand') : [];
  const tight = !bad && n < G.comfortableSongs(playing().length, state.goal, many() ? state.mode : 'turns');
  el.textContent = bad || (away.length ? `${away.join(', ')} ${away.length > 1 ? 'sind' : 'ist'} gerade nicht verbunden und ${away.length > 1 ? 'spielen' : 'spielt'} nicht mit.` : tight ? t('setup.tight', n) : '');
  el.hidden = !el.textContent;
  el.classList.toggle('bad', !!bad);
  $('#btnGo').disabled = !!bad;
}

// ---------------------------------------------------------------- Ziel und Zeit

function setGoal(n) { state.goal = G.clamp(n, G.LIMITS.goalMin, G.LIMITS.goalMax); save(); drawNumbers(); tellGuests(); }
function setTime(n) { state.time = n ? G.clamp(n, G.LIMITS.timeMin, G.LIMITS.timeMax) : 0; save(); drawNumbers(); tellGuests(); }

function drawNumbers() {
  const put = (id, big, small) => { $(`#${id} output b`).textContent = big; $(`#${id} output small`).textContent = small; };
  put('goalStepper', state.goal, 'Karten');
  put('timeStepper', state.time || 'Ohne', state.time ? 'Sekunden' : 'Zeitlimit');
  $('#goalStepper [data-step="-1"]').disabled = state.goal <= G.LIMITS.goalMin;
  $('#goalStepper [data-step="1"]').disabled = state.goal >= G.LIMITS.goalMax;
  $('#timeStepper [data-step="-5"]').disabled = !state.time;
  $('#timeStepper [data-step="5"]').disabled = state.time >= G.LIMITS.timeMax;
  for (const [id, v] of [['goalPresets', state.goal], ['timePresets', state.time]]) for (const b of $('#' + id).children) { b.classList.toggle('on', Number(b.dataset.v) === v); b.setAttribute('aria-pressed', Number(b.dataset.v) === v); }
  $('#goalHint').textContent = state.goal <= 5 ? 'Schnelle Runde für zwischendurch.' : state.goal <= 10 ? 'Der Klassiker.' : state.goal <= 20 ? 'Für einen gemütlichen Abend.' : t('setup.long');
  $('#timeHint').textContent = state.time ? 'Die Zeit läuft, sobald Musik zu hören ist.' : 'Alle dürfen so lange überlegen, wie sie möchten.';
  drawNote();
}

// ---------------------------------------------------------------- Mitspieler

const list = () => (many() ? host.roster() : state.players);
/** Liste nach einer Änderung merken. */
function keep(next) { if (many()) host.setPeople(next); else { state.players = next; save(); } drawPlayers(); drawNote(); }
const showFace = (p) => (many() ? p.face : resolveFace(p.face));

// Eine Zeile gehört fest zu einer Person. So bleibt die Tastatur offen, wenn beim Tippen jemand dazukommt.
const rows = new WeakMap();
let typing = 0;

function rowFor(p) {
  if (rows.has(p)) return rows.get(p);
  const nr = h('span', { class: 'nr' });
  const face = h('button', { class: 'face-btn', type: 'button', onclick: () => pickFace(p) });
  const own = p.kind !== 'guest';
  const input = h('input', { type: 'text', maxlength: 16, enterkeyhint: 'done', autocomplete: 'off', readonly: !own, onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } });
  input.addEventListener('input', () => {
    if (p.kind === 'host') saveMe({ name: input.value });
    if (!many()) { p.name = input.value; save(); return; }
    p.name = input.value;
    clearTimeout(typing);
    typing = setTimeout(() => host.changePerson(p.id, { name: p.name }), 350); // nicht jeden Buchstaben verschicken
  });
  const badge = h('span', { class: 'badge' });
  const remove = h('button', { class: 'remove', type: 'button', onclick: () => removePlayer(p) }, icon('close'));
  const grip = h('button', { class: 'grip', type: 'button', onkeydown: (e) => {
    const i = list().indexOf(p);
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
    if (to < 0 || to >= list().length) return;
    e.preventDefault();
    moveTo(i, to);
    grip.focus();
  } }, icon('grip'));
  const li = h('li', {}, nr, face, input, badge, remove, grip);
  grip.addEventListener('pointerdown', (e) => dragRow(e, li, list().indexOf(p)));
  const row = {
    li,
    draw(i) {
      const name = p.name || 'Person';
      nr.textContent = i + 1;
      li.style.setProperty('--c', G.playerColor(i));
      li.style.transform = '';
      li.classList.remove('moving');
      li.classList.toggle('off', !!p.off);
      face.replaceChildren(faceEl(showFace(p), p.name || `${i + 1}`));
      face.disabled = !own;
      face.setAttribute('aria-label', own ? `Bild von ${name} ändern` : `Bild von ${name}`);
      if (document.activeElement !== input && input.value !== p.name) input.value = p.name;
      input.placeholder = `Spieler ${i + 1}`;
      input.setAttribute('aria-label', `Name von Person ${i + 1}`);
      badge.replaceChildren(...(p.kind === 'guest' ? [icon('phone')] : []), p.kind === 'host' ? 'Gastgeber' : p.kind === 'local' ? 'an deinem Handy' : p.off ? 'weg' : '');
      badge.hidden = !p.kind;
      remove.setAttribute('aria-label', `${name} entfernen`);
      grip.setAttribute('aria-label', `${name} verschieben (Pfeiltasten)`);
    },
  };
  rows.set(p, row);
  return row;
}

function drawPlayers() {
  if (ol.querySelector('.moving')) return; // gerade zieht jemand eine Zeile
  const people = list();
  const want = people.map((p) => rowFor(p).li);
  want.forEach((li, i) => { if (ol.children[i] !== li) ol.insertBefore(li, ol.children[i] || null); });
  while (ol.children.length > want.length) ol.lastElementChild.remove();
  people.forEach((p, i) => rowFor(p).draw(i));
  ol.classList.toggle('single', people.length <= G.LIMITS.playersMin);
  const full = people.length >= G.LIMITS.playersMax;
  const noLocals = many() && state.mode === 'together';
  const hostOut = many() && !people.some((p) => p.kind === 'host');
  $('#btnAddPlayer').hidden = full || (noLocals && !hostOut);
  $('#addPlayerText').textContent = !many() ? 'Mitspieler hinzufügen' : hostOut ? 'Ich spiele auch mit' : 'Jemand ohne eigenes Handy';
  $('#playersHint').textContent = `${many() ? 'Neue Handys erscheinen hier von selbst.' : 'Oben fängt an.'} Zum Umsortieren am Griff rechts ziehen. Tipp auf ein Bild, um es zu ändern.`;
  $('#btnShuffle').hidden = people.length < 2;
}

async function pickFace(p) {
  const i = list().indexOf(p);
  const raw = p.kind === 'host' ? me().face || (spotifyFace() ? 'spotify' : 'abc') : p.face || 'abc';
  const next = await chooseFace({ name: p.name || `${i + 1}`, face: raw, color: G.playerColor(i), login: opts.login });
  if (next === null) return;
  if (p.kind === 'host') saveMe({ face: next });
  if (many()) host.changePerson(p.id, { face: resolveFace(next) });
  else { p.face = next; state.gaveFace = true; save(); }
  drawPlayers();
}

function moveTo(from, to) {
  const next = list().slice();
  next.splice(to, 0, ...next.splice(from, 1));
  keep(next);
}

function addPlayer() {
  if (many()) {
    if (!host.roster().some((p) => p.kind === 'host')) { host.addHost(profile()); peopleChanged(); return; }
    host.addLocal();
  } else state.players.push({ name: '', face: '' });
  save();
  drawPlayers();
  drawNote();
  ol.lastElementChild.querySelector('input').focus();
  $('#btnAddPlayer').scrollIntoView({ block: 'nearest' }); // bleibt über der festen Startleiste, für die nächste Person
}

function removePlayer(p) {
  if (list().length <= G.LIMITS.playersMin) return;
  if (many()) { host.removePerson(p.id); peopleChanged(); return; }
  keep(state.players.filter((x) => x !== p));
}

/** Zeile am Griff verschieben, die anderen rücken zur Seite. */
function dragRow(e, li, from) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  const grip = e.currentTarget;
  const lis = [...ol.children];
  const step = lis.length > 1 ? lis[1].offsetTop - lis[0].offsetTop : li.offsetHeight;
  const y0 = e.clientY;
  let to = from;
  grip.setPointerCapture(e.pointerId);
  li.classList.add('moving');
  const move = (ev) => {
    const dy = G.clamp(ev.clientY - y0, -from * step, (lis.length - 1 - from) * step);
    li.style.transform = `translateY(${dy}px) scale(1.02)`;
    const next = G.clamp(from + Math.round(dy / step), 0, lis.length - 1);
    if (next !== to) buzz(5);
    to = next;
    lis.forEach((r, i) => { if (r !== li) r.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
  };
  const up = (ev) => {
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', up);
    grip.removeEventListener('pointercancel', up);
    li.classList.remove('moving');
    if (ev.type === 'pointerup' && to !== from) moveTo(from, to); else drawPlayers();
  };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
}

function shufflePlayers() {
  const before = list().slice();
  const next = G.shuffle(before);
  const step = ol.children[1].offsetTop - ol.children[0].offsetTop;
  keep(next);
  buzz([10, 40, 10]);
  next.forEach((p, i) => animate(ol.children[i], [{ transform: `translateY(${(before.indexOf(p) - i) * step}px)` }, { transform: 'none' }], { duration: 420, fill: 'none' }));
  toast(`${next[0].name.trim() || 'Spieler 1'} fängt an!`);
}

// ---------------------------------------------------------------- Los

function go() {
  if (problem()) { drawNote(); return; }
  const songs = lib.selectedPlaylist();
  const game = G.createGame({
    players: many() ? host.playersForGame() : state.players.map((p) => ({ name: p.name, face: resolveFace(p.face) })),
    songs: lib.playableSongs(songs),
    goal: state.goal,
    timeLimit: state.time,
    playlist: { id: songs.id, name: songs.name },
    mode: many() ? state.mode : 'turns',
  });
  if (many()) game.room = host.roomCode();
  opts.onGo(game);
}
