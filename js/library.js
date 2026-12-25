// Musikauswahl: gespeicherte Playlists, an- und abgewählte Songs, geprüfte Erscheinungsjahre.
// Alles liegt nur auf diesem Gerät (localStorage).
import * as sp from './spotify.js?v=15';
import { YearChecker, useSpotify, baseTitle, norm } from './years.js?v=15';

const LS_LISTS = 'merryhits.playlists';
const LS_YEARS = 'merryhits.jahre';

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };

/** { sel: ID der gewählten Playlist, lists: [{ id, name, img, at, songs, off }] } */
const state = read(LS_LISTS, { sel: '', lists: [] });
/** Song-ID → [Jahr, Status, Stand der Prüfung]; Status: ok, fix, unsure, manual */
const years = read(LS_YEARS, {});
// Unsichere Jahre aus einem älteren Stand werden im Hintergrund neu geprüft. Fehlte eine Quelle, steht hier 0.
const CHECK = 2;
useSpotify((q) => (sp.isLoggedIn() ? sp.searchTracks(q) : null));
const isDue = (id) => !years[id] || (years[id][1] === 'unsure' && years[id][2] !== CHECK);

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

export function yearInfo(song) {
  const rec = years[song.id];
  if (rec) return { y: rec[0], st: rec[1] };
  return { y: song.s || null, st: 'open' };
}

export const isOff = (list, id) => list.off.includes(id);

/** Songs, mit denen gespielt wird: angewählt und mit Jahr. u: Das Jahr ist nicht sicher, der Song kommt möglichst nicht dran. */
export function playableSongs(list) {
  const off = new Set(list.off);
  const out = [];
  for (const s of list.songs) {
    if (off.has(s.id)) continue;
    const { y, st } = yearInfo(s);
    if (y) out.push({ id: s.id, t: s.t, a: s.a, y, c: s.c, d: s.d, ...(st === 'unsure' || st === 'open' ? { u: 1 } : {}) });
  }
  return out;
}

export function listStats(list) {
  const off = new Set(list.off);
  const r = { total: list.songs.length, on: 0, open: 0, fix: 0, unsure: 0 };
  for (const s of list.songs) {
    const { y, st } = yearInfo(s);
    if (!off.has(s.id) && y) r.on += 1;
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

/** Jahr von Hand festlegen. */
export function setYear(songId, year) {
  years[songId] = [year, 'manual'];
  checker.remove([songId]);
  write(LS_YEARS, years);
  emit('year', songId);
}

// ---------------------------------------------------------------- Jahre prüfen

export const checker = new YearChecker({
  onResult: (song, r) => {
    // Von Hand gesetzte Jahre und inzwischen entfernte Songs nicht anfassen
    if (years[song.id] && years[song.id][1] === 'manual') return;
    if (!state.lists.some((l) => l.songs.some((s) => s.id === song.id))) return;
    years[song.id] = [r.y, r.st, r.part ? 0 : CHECK];
    try { write(LS_YEARS, years); } catch { /* dann beim nächsten Mal wieder prüfen */ }
    emit('year', song.id);
  },
  onChange: () => emit('check'),
});

/** Alle noch ungeprüften Songs einer Playlist prüfen. again: auch schon geprüfte (außer von Hand gesetzte). */
export function checkYears(list, again = false) {
  if (again) {
    for (const s of list.songs) if (years[s.id] && years[s.id][1] !== 'manual') delete years[s.id];
    write(LS_YEARS, years);
  }
  checker.add(list.songs.filter((s) => isDue(s.id)));
}

/** Beim Start der App und später im Hauptmenü: Unterbrochene und unsichere Prüfungen fortsetzen, die gewählte Playlist zuerst. */
let resumed = 0;
export function resumeChecks() {
  if (Date.now() - resumed < 300_000) return;
  resumed = Date.now();
  const sel = selectedPlaylist();
  if (sel) checkYears(sel);
  for (const l of state.lists) if (l !== sel) checkYears(l);
}
