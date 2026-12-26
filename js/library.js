// Musikauswahl: gespeicherte Playlists, an- und abgewählte Songs, geprüfte Erscheinungsjahre.
// Alles liegt nur auf diesem Gerät (localStorage).
import * as sp from './spotify.js?v=22';
import { YearChecker, useSpotify, useHints, baseTitle, norm } from './years.js?v=22';
import { loadBook, bookYearOf, hintYear, fullKey } from './yearbook.js?v=22';

const LS_LISTS = 'merryhits.playlists';
const LS_YEARS = 'merryhits.jahre';
const LS_FIXED = 'merryhits.korrekturen';
const LS_SURE = 'merryhits.nurGeprueft';

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };

/** { sel: ID der gewählten Playlist, lists: [{ id, name, img, at, songs, off }] } */
const state = read(LS_LISTS, { sel: '', lists: [] });
/** Song-ID → [Jahr, Status, Stand der Prüfung]; Status: ok, fix, unsure, manual */
const years = read(LS_YEARS, {});
/** Von euch berichtigte Jahre: Kennung des Songs → [Jahr, Titel, Interpret]. Gelten in jeder Playlist und wandern im Spiel auf die anderen Handys. */
const fixed = read(LS_FIXED, {});
// Ältere Versionen haben manche Kennung anders gebildet („Y.M.C.A.“): Was ihr eingetragen habt, gilt weiter
for (const [k, [, t, a] = []] of Object.entries(fixed)) if (t && a) { const now = fullKey({ t, a }); if (now !== k) { if (!fixed[now]) fixed[now] = fixed[k]; delete fixed[k]; } }
// Jahre aus einem älteren Stand der Prüfung werden im Hintergrund neu geprüft, bis dahin gelten sie weiter. Fehlte eine Quelle, steht hier 0.
const CHECK = 3;
useHints(hintYear);
useSpotify((q) => (sp.isLoggedIn() ? sp.searchTracks(q) : null));
const keys = new Map(); // Song-ID → Kennung, damit sie nicht bei jedem Zeichnen neu gebildet wird
const keyOf = (s) => { let k = keys.get(s.id); if (!k) keys.set(s.id, k = fullKey(s)); return k; };
const isOwn = (s) => !!fixed[keyOf(s)] || (!!years[s.id] && years[s.id][1] === 'manual');
const isDue = (s) => !isOwn(s) && !bookYearOf(s, keyOf(s)) && !(years[s.id] && years[s.id][2] === CHECK);

const listeners = new Set();
export function onLibraryChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = (what, id) => listeners.forEach((fn) => fn(what, id));

export class StorageFull extends Error {}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {
    throw new StorageFull('Der Speicher auf diesem Gerät ist voll. Entferne eine Playlist, die du nicht mehr brauchst.');
  }
}
const saveLists = () => write(LS_LISTS, state);

// ---------------------------------------------------------------- Lesen

export const playlists = () => state.lists;
export const getPlaylist = (id) => state.lists.find((l) => l.id === id) || null;
export const selectedPlaylist = () => getPlaylist(state.sel) || state.lists[0] || null;

/**
 * Welches Jahr gilt? Zuerst zählt, was ihr selbst eingetragen habt, dann die geprüfte Jahresliste, dann die Prüfung im Netz.
 * song: { id, t, a, s }. st: manual, ok, fix, unsure oder open (noch nicht geprüft). list: Das Jahr steht in der Jahresliste.
 * book: bei eigenen Jahren das aus der Jahresliste, falls sie den Song kennt.
 */
export function yearInfo(song) {
  const key = keyOf(song);
  const rec = years[song.id];
  const y = bookYearOf(song, key);
  if (fixed[key]) return { y: fixed[key][0], st: 'manual', book: y };
  if (rec && rec[1] === 'manual') return { y: rec[0], st: 'manual', book: y };
  if (y) return { y, st: !song.s || Math.abs(song.s - y) <= 1 ? 'ok' : 'fix', list: true };
  if (rec) return { y: rec[0], st: rec[1] };
  return { y: song.s || null, st: 'open' };
}

export const isOff = (list, id) => list.off.includes(id);

const doubtful = (st) => st === 'unsure' || st === 'open';

/** „Nur geprüfte Songs“: Unsichere und noch ungeprüfte Jahre kommen gar nicht ins Spiel. */
let sureOnly = read(LS_SURE, 'an') !== 'aus';
export const isSureOnly = () => sureOnly;
export function setSureOnly(on) { sureOnly = on; write(LS_SURE, on ? 'an' : 'aus'); emit('songs', state.sel); }

/** Songs, mit denen gespielt wird: angewählt und mit Jahr. u: Das Jahr ist nicht sicher, der Song kommt möglichst nicht dran. */
export function playableSongs(list) {
  const off = new Set(list.off);
  const out = [];
  for (const s of list.songs) {
    if (off.has(s.id)) continue;
    const { y, st } = yearInfo(s);
    if (y && !(sureOnly && doubtful(st))) out.push({ id: s.id, t: s.t, a: s.a, y, c: s.c, d: s.d, ...(doubtful(st) ? { u: 1 } : {}) });
  }
  return out;
}

export function listStats(list) {
  const off = new Set(list.off);
  const r = { total: list.songs.length, on: 0, sure: 0, open: 0, fix: 0, unsure: 0 }; // on: angewählt und mit Jahr, sure: davon geprüft
  for (const s of list.songs) {
    const { y, st } = yearInfo(s);
    if (!off.has(s.id) && y) { r.on += 1; if (!doubtful(st)) r.sure += 1; }
    if (st in r) r[st] += 1;
  }
  return r;
}

// ---------------------------------------------------------------- Ändern

export function selectPlaylist(id) {
  if (!getPlaylist(id)) return;
  state.sel = id;
  saveLists();
  emit('select', id);
}

/** Doppelte Songs (gleiche ID oder gleicher Titel und Interpret) nur einmal behalten. */
export function dedupe(songs) {
  const seen = new Set();
  return songs.filter((s) => {
    const key = norm(baseTitle(s.t)) + '|' + norm(s.a.split(',')[0]);
    if (seen.has(s.id) || seen.has(key)) return false;
    seen.add(s.id);
    seen.add(key);
    return true;
  });
}

/** Playlist von Spotify holen und merken. Ist sie schon da, wird sie aktualisiert. */
export async function loadPlaylist(id, onProgress) {
  const meta = await sp.getPlaylistMeta(id);
  const tracks = await sp.getPlaylistTracks(id, onProgress);
  const all = tracks.map(sp.toSong);
  const songs = dedupe(all);
  if (!songs.length) throw new sp.SpotifyError('In dieser Playlist sind keine Songs, die sich abspielen lassen.', { status: 200, reason: 'EMPTY' });
  const old = getPlaylist(id);
  const ids = new Set(songs.map((s) => s.id));
  const entry = {
    id,
    name: (meta && meta.name) || (old && old.name) || 'Playlist',
    img: (meta && meta.images && meta.images[0] && meta.images[0].url) || songs[0].c || '',
    at: Date.now(),
    songs,
    v: DETAILS,
    off: old ? old.off.filter((x) => ids.has(x)) : [],
  };
  const before = { sel: state.sel, lists: state.lists.slice() };
  if (old) state.lists[state.lists.indexOf(old)] = entry;
  else { state.lists.unshift(entry); state.sel = id; }
  try { saveLists(); } catch (e) { Object.assign(state, before); throw e; }
  emit('lists', id);
  checkYears(entry);
  return { list: entry, isNew: !old, added: old ? songs.filter((s) => !old.songs.some((o) => o.id === s.id)).length : songs.length, doubles: all.length - songs.length };
}

export function removePlaylist(id) {
  const list = getPlaylist(id);
  if (!list) return;
  state.lists = state.lists.filter((l) => l !== list);
  if (state.sel === id) state.sel = state.lists[0] ? state.lists[0].id : '';
  saveLists();
  // Jahre von Songs vergessen, die in keiner Playlist mehr vorkommen
  const keep = new Set(state.lists.flatMap((l) => l.songs.map((s) => s.id)));
  const gone = list.songs.map((s) => s.id).filter((x) => !keep.has(x));
  gone.forEach((x) => delete years[x]);
  write(LS_YEARS, years);
  checker.remove(gone);
  emit('lists', id);
}

export function setSongs(listId, ids, on) {
  const list = getPlaylist(listId);
  if (!list) return;
  const off = new Set(list.off);
  ids.forEach((id) => (on ? off.delete(id) : off.add(id)));
  list.off = [...off];
  saveLists();
  emit('songs', listId);
}

const allSongs = () => state.lists.flatMap((l) => l.songs);

/** Jahr von Hand festlegen. Gilt für diesen Song in jeder Playlist. song: { t, a } */
export function setYear(song, year) {
  const key = fullKey(song);
  if (fixed[key] && fixed[key][0] === year) return;
  fixed[key] = [year, song.t, song.a];
  write(LS_FIXED, fixed);
  const ids = allSongs().filter((s) => keyOf(s) === key).map((s) => s.id);
  checker.remove(ids);
  ids.forEach((id) => emit('year', id));
}

/** Eigenes Jahr verwerfen, ab dann zählt wieder die Prüfung. */
export function resetYear(song) {
  const key = fullKey(song);
  delete fixed[key];
  const same = allSongs().filter((s) => keyOf(s) === key);
  for (const s of same) if (years[s.id] && years[s.id][1] === 'manual') delete years[s.id];
  write(LS_FIXED, fixed);
  write(LS_YEARS, years);
  checker.add(same.filter(isDue));
  same.forEach((s) => emit('year', s.id));
}

/** Alle Songs einer Playlist mit Jahr als Text, zum Prüfen oder Aufheben: Titel, Interpret, Jahr, Stand, Jahr bei Spotify, ISRC */
export function yearReport(list) {
  const word = { ok: 'geprüft', fix: 'korrigiert', unsure: 'unsicher', open: 'offen', manual: 'von uns' };
  const rows = list.songs.map((s) => { const { y, st, list: listed, book } = yearInfo(s); return [s.t, s.a, y || '', listed ? `${word[st]} (Liste)` : book && book !== y ? `${word[st]} (Liste sagt ${book})` : word[st], s.s || '', s.i || ''].map((x) => String(x).replace(/[\t\n]/g, ' ')).join('\t'); });
  return [`# ${list.name}, ${list.songs.length} Songs`, ['# Titel', 'Interpret', 'Jahr', 'Stand', 'Spotify', 'ISRC'].join('\t'), ...rows].join('\n');
}

// ---------------------------------------------------------------- Jahre prüfen

export const checker = new YearChecker({
  onResult: (song, r) => {
    // Von Hand gesetzte Jahre und inzwischen entfernte Songs nicht anfassen
    if (isOwn(song)) return;
    if (!state.lists.some((l) => l.songs.some((s) => s.id === song.id))) return;
    // Fehlte eine Quelle, ersetzt ein unsicheres Ergebnis kein früheres sicheres. Beim nächsten Mal wird es wieder versucht
    const old = years[song.id];
    if (r.part && old && (old[1] === 'ok' || old[1] === 'fix')) return;
    years[song.id] = [r.y, r.st, r.part ? 0 : CHECK];
    try { write(LS_YEARS, years); } catch { /* dann beim nächsten Mal wieder prüfen */ }
    emit('year', song.id);
  },
  onChange: () => emit('check'),
});

/** Alle noch ungeprüften Songs einer Playlist prüfen. again: auch schon geprüfte (außer von Hand gesetzte). */
export async function checkYears(list, again = false) {
  if (again) {
    for (const s of list.songs) if (years[s.id] && years[s.id][1] !== 'manual') delete years[s.id];
    write(LS_YEARS, years);
  }
  if (await loadBook()) emit('check'); // was in der Jahresliste steht, muss niemand mehr nachschlagen
  checker.add(list.songs.filter(isDue));
}

/** Beim Start der App und später im Hauptmenü: Unterbrochene und unsichere Prüfungen fortsetzen, die gewählte Playlist zuerst. */
let resumed = 0;
const DETAILS = 3; // Stand der Angaben je Song. Ab 2 steht dabei, ob das Album ein Sampler ist (k), ab 3 auch bei Karneval, Hütte und Mallorca
/** Playlist aus einer älteren Version: Angaben zu den Songs nachtragen. Welche Songs dabei sind, ändert sich nicht. */
async function addDetails(list) {
  if (list.v === DETAILS || !sp.isLoggedIn()) return;
  try {
    const fresh = new Map((await sp.getPlaylistTracks(list.id)).map((tr) => [tr.id, sp.toSong(tr)]));
    const again = new Set(); // bei ihnen wusste die Prüfung etwas noch nicht: das Album ist ein Sampler (k), oder es ist eine Live-Aufnahme (t)
    list.songs = list.songs.map((s) => {
      const f = fresh.get(s.id);
      if (!f) return s;
      if (f.k || f.t !== s.t) again.add(s.id);
      if (f.t !== s.t) keys.delete(s.id);
      return { ...s, t: f.t, s: f.s, ...(f.i ? { i: f.i } : {}), ...(f.k ? { k: 1 } : {}) };
    });
    list.v = DETAILS;
    saveLists();
    for (const id of again) if (years[id] && years[id][1] !== 'manual') years[id][2] = 0;
  } catch { /* beim nächsten Mal wieder */ }
}

export async function resumeChecks() {
  if (Date.now() - resumed < 300_000) return;
  resumed = Date.now();
  const sel = selectedPlaylist();
  if (!state.lists.length) return;
  if (await loadBook()) emit('check'); // zuerst, damit nach einem Update die neue Jahresliste sofort gilt
  for (const l of [sel, ...state.lists.filter((x) => x !== sel)]) { await addDetails(l); if (state.lists.includes(l)) await checkYears(l); }
}
