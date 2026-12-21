// Bildschirm „Neues Spiel“: Musik, Mitspieler samt Reihenfolge, Ziel und Zeitlimit.
import * as G from './game.js?v=3';
import * as lib from './library.js?v=3';
import { $, h, icon, cover, toast, plural, buzz, animate } from './ui.js?v=3';

const KEY = 'merryhits.aufbau';
const GOALS = [5, 10, 15, 20, 30];
const TIMES = [0, 30, 60, 90, 120];

const state = { players: ['Mama', 'Papa'], goal: 10, time: 0 };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && Array.isArray(s.players) && s.players.length) Object.assign(state, s, { players: s.players.slice(0, G.LIMITS.playersMax).map(String) });
} catch { /* Standard */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* egal */ } };

let ol;
let onGo;

export function initSetup(opts) {
  onGo = opts.onGo;
  ol = $('#players');
  $('#setupMusic').addEventListener('click', opts.onMusic);
  $('#btnAddPlayer').addEventListener('click', addPlayer);
  $('#btnShuffle').addEventListener('click', shufflePlayers);
  $('#btnGo').addEventListener('click', go);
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
  lib.onLibraryChange(() => { if (!$('#screen-setup').hidden) drawMusic(); });
}

export function openSetup() {
  drawPlayers();
  drawNumbers();
  drawMusic();
}

// ---------------------------------------------------------------- Musik

function drawMusic() {
  const list = lib.selectedPlaylist();
  $('#setupCover').replaceWith(Object.assign(cover(list && list.img), { id: 'setupCover' }));
  $('#setupName').textContent = list ? list.name : 'Noch keine Playlist';
  const s = list && lib.listStats(list);
  $('#setupInfo').textContent = !list ? 'Tippen und eine Playlist hinzufügen' : s.open ? `${plural(s.on, 'Song', 'Songs')} · Jahre werden noch geprüft (${s.total - s.open} von ${s.total})` : plural(s.on, 'Song', 'Songs');
  drawNote();
}

function problem() {
  const list = lib.selectedPlaylist();
  if (!list) return 'Wähl zuerst oben die Musik aus.';
  const n = lib.listStats(list).on;
  const need = G.minSongs(state.players.length);
  if (n < need) return `Für ${plural(state.players.length, 'Person', 'Personen')} braucht es mindestens ${need} Songs. Angewählt ${n === 1 ? 'ist' : 'sind'} ${n}.`;
  return '';
}

function drawNote() {
  const el = $('#setupNote');
  const bad = problem();
  const list = lib.selectedPlaylist();
  const n = list ? lib.listStats(list).on : 0;
  const tight = !bad && n < G.comfortableSongs(state.players.length, state.goal);
  el.textContent = bad || (tight ? `${n} Songs könnten knapp werden. Ist der Haufen leer, gewinnt, wer die meisten Karten hat.` : '');
  el.hidden = !el.textContent;
  el.classList.toggle('bad', !!bad);
  $('#btnGo').disabled = !!bad;
}

// ---------------------------------------------------------------- Ziel und Zeit

function setGoal(n) { state.goal = G.clamp(n, G.LIMITS.goalMin, G.LIMITS.goalMax); save(); drawNumbers(); }
function setTime(n) { state.time = n ? G.clamp(n, G.LIMITS.timeMin, G.LIMITS.timeMax) : 0; save(); drawNumbers(); }

function drawNumbers() {
  const put = (id, big, small) => { $(`#${id} output b`).textContent = big; $(`#${id} output small`).textContent = small; };
  put('goalStepper', state.goal, 'Karten');
  put('timeStepper', state.time || 'Ohne', state.time ? 'Sekunden' : 'Zeitlimit');
  $('#goalStepper [data-step="-1"]').disabled = state.goal <= G.LIMITS.goalMin;
  $('#goalStepper [data-step="1"]').disabled = state.goal >= G.LIMITS.goalMax;
  $('#timeStepper [data-step="-5"]').disabled = !state.time;
  $('#timeStepper [data-step="5"]').disabled = state.time >= G.LIMITS.timeMax;
  for (const [id, v] of [['goalPresets', state.goal], ['timePresets', state.time]]) for (const b of $('#' + id).children) { b.classList.toggle('on', Number(b.dataset.v) === v); b.setAttribute('aria-pressed', Number(b.dataset.v) === v); }
  $('#goalHint').textContent = state.goal <= 5 ? 'Schnelle Runde für zwischendurch.' : state.goal <= 10 ? 'Der Klassiker.' : state.goal <= 20 ? 'Für einen gemütlichen Abend.' : 'Holt schon mal Plätzchen, das dauert.';
  $('#timeHint').textContent = state.time ? 'Die Zeit läuft, sobald Musik zu hören ist.' : 'Alle dürfen so lange überlegen, wie sie möchten.';
  drawNote();
}

// ---------------------------------------------------------------- Mitspieler

function drawPlayers() {
  ol.replaceChildren(...state.players.map((name, i) => {
    const input = h('input', { type: 'text', maxlength: 16, 'aria-label': `Name von Person ${i + 1}`, placeholder: `Spieler ${i + 1}`, enterkeyhint: 'done', autocomplete: 'off', oninput: () => { state.players[i] = input.value; save(); }, onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } });
    input.value = name;
    const grip = h('button', { class: 'grip', type: 'button', 'aria-label': `${name || 'Person'} verschieben (Pfeiltasten)`, onkeydown: (e) => {
      const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
      if (to < 0 || to >= state.players.length) return;
      e.preventDefault();
      moveTo(i, to);
      ol.children[to].querySelector('.grip').focus();
    } }, icon('grip'));
    const li = h('li', {}, h('span', { class: 'nr', text: i + 1 }), input, h('button', { class: 'remove', type: 'button', 'aria-label': `${name || 'Person'} entfernen`, onclick: () => removePlayer(i) }, icon('close')), grip);
    grip.addEventListener('pointerdown', (e) => dragRow(e, li, i));
    return li;
  }));
  ol.classList.toggle('single', state.players.length <= G.LIMITS.playersMin);
  $('#btnAddPlayer').hidden = state.players.length >= G.LIMITS.playersMax;
  $('#btnShuffle').hidden = state.players.length < 2;
}

function moveTo(from, to) {
  state.players.splice(to, 0, ...state.players.splice(from, 1));
  save();
  drawPlayers();
}

function addPlayer() {
  state.players.push('');
  save();
  drawPlayers();
  drawNote();
  ol.lastElementChild.querySelector('input').focus();
}

function removePlayer(i) {
  if (state.players.length <= G.LIMITS.playersMin) return;
  state.players.splice(i, 1);
  save();
  drawPlayers();
  drawNote();
}

/** Zeile am Griff verschieben, die anderen rücken zur Seite. */
function dragRow(e, li, from) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  const grip = e.currentTarget;
  const rows = [...ol.children];
  const step = rows.length > 1 ? rows[1].offsetTop - rows[0].offsetTop : li.offsetHeight;
  const y0 = e.clientY;
  let to = from;
  grip.setPointerCapture(e.pointerId);
  li.classList.add('moving');
  const move = (ev) => {
    const dy = G.clamp(ev.clientY - y0, -from * step, (rows.length - 1 - from) * step);
    li.style.transform = `translateY(${dy}px) scale(1.02)`;
    const next = G.clamp(from + Math.round(dy / step), 0, rows.length - 1);
    if (next !== to) buzz(5);
    to = next;
    rows.forEach((r, i) => { if (r !== li) r.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
  };
  const up = (ev) => {
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', up);
    grip.removeEventListener('pointercancel', up);
    if (ev.type === 'pointerup' && to !== from) moveTo(from, to); else drawPlayers();
  };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
}

function shufflePlayers() {
  const named = state.players.map((name, i) => ({ name, i }));
  const next = G.shuffle(named);
  const step = ol.children[1].offsetTop - ol.children[0].offsetTop;
  state.players = next.map((p) => p.name);
  save();
  drawPlayers();
  buzz([10, 40, 10]);
  next.forEach((p, i) => animate(ol.children[i], [{ transform: `translateY(${(p.i - i) * step}px)` }, { transform: 'none' }], { duration: 420, fill: 'none' }));
  toast(`${state.players[0].trim() || 'Spieler 1'} fängt an!`);
}

// ---------------------------------------------------------------- Los

function go() {
  if (problem()) { drawNote(); return; }
  const list = lib.selectedPlaylist();
  const game = G.createGame({
    players: state.players.map((name) => ({ name })),
    songs: lib.playableSongs(list),
    goal: state.goal,
    timeLimit: state.time,
    playlist: { id: list.id, name: list.name },
  });
  onGo(game);
}
