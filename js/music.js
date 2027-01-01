// Bildschirm „Musikauswahl“: Playlists hinzufügen, auswählen, aufklappen, Songs an- und abwählen.
import * as sp from './spotify.js?v=24';
import * as lib from './library.js?v=24';
import { extractSpotifyPlaylistId, extractSpotifyId, isSpotifyShortLink } from './common.js?v=24';
import { $, h, icon, cover, toast, ask, openSheet, closeSheet, plural } from './ui.js?v=24';
import { openYearSheet } from './year-sheet.js?v=24';
import { norm } from './years.js?v=24';

const FILTERS = [
  ['all', 'Alle'],
  ['unsure', 'Jahr unsicher'],
  ['fix', 'Jahr korrigiert'],
  ['off', 'Abgewählt'],
];

const cards = new Map();  // Playlist-ID → { root, refresh, refreshSongs }
let openId = null;        // aufgeklappte Playlist
let loading = false;

export function initMusic() {
  $('#addForm').addEventListener('submit', (e) => { e.preventDefault(); add($('#addInput').value); });
  // Link eingefügt: gleich laden, ohne dass man noch einen Knopf drücken muss
  $('#addInput').addEventListener('paste', () => setTimeout(() => { if (extractSpotifyPlaylistId($('#addInput').value)) add($('#addInput').value); }, 0));
  $('#btnMine').addEventListener('click', openMine);
  lib.onLibraryChange(onChange);
}

export function openMusic() {
  $('#musicLogin').hidden = sp.isLoggedIn();
  $('#addForm').hidden = !sp.isLoggedIn();
  note('');
  draw();
}

function note(text, bad = false) {
  const el = $('#addNote');
  el.textContent = text;
  el.hidden = !text;
  el.classList.toggle('bad', bad);
}

// ---------------------------------------------------------------- Hinzufügen

async function add(input) {
  const text = String(input || '').trim();
  if (loading) return;
  if (!text) { note('Füg zuerst den Link zu einer Playlist ein. In Spotify: Playlist öffnen, „Teilen“, „Link kopieren“.', true); return; }
  if (isSpotifyShortLink(text)) { note('Kurzlinks kann die App nicht lesen. Öffne den Link einmal im Browser und kopier dann die lange Adresse „open.spotify.com/playlist/…“.', true); return; }
  const id = extractSpotifyPlaylistId(text);
  if (!id) {
    note(extractSpotifyId(text) ? 'Das ist der Link zu einem einzelnen Song. Die App braucht den Link zu einer Playlist.' : 'Das ist kein Spotify-Playlist-Link. Er sieht so aus: open.spotify.com/playlist/…', true);
    return;
  }
  if (await load(id)) $('#addInput').value = '';
}

async function load(id) {
  if (loading) return false;
  loading = true;
  $('#btnAdd').disabled = true;
  note('Playlist wird geladen …');
  try {
    const r = await lib.loadPlaylist(id, (n, total) => note(`Songs werden geladen … ${Math.min(n, total)} von ${total}`));
    const extra = r.doubles ? ` ${plural(r.doubles, 'doppelter Song', 'doppelte Songs')} übersprungen.` : '';
    note(r.isNew ? `„${r.list.name}“ ist dabei: ${plural(r.list.songs.length, 'Song', 'Songs')}.${extra} Die Erscheinungsjahre werden jetzt geprüft.`
      : `„${r.list.name}“ ist aktuell: ${plural(r.list.songs.length, 'Song', 'Songs')}${r.added ? `, davon ${r.added} neu` : ''}.${extra}`);
    return true;
  } catch (e) {
    note(e instanceof lib.StorageFull || e.reason === 'EMPTY' ? e.message : sp.explainPlaylistError(e), true);
    return false;
  } finally {
    loading = false;
    $('#btnAdd').disabled = false;
  }
}

async function openMine() {
  const status = $('#mineNote');
  const list = $('#mineList');
  list.replaceChildren();
  status.textContent = 'Deine Playlists werden geladen …';
  openSheet('sheet-mine');
  try {
    const mine = await sp.getMyPlaylists();
    status.textContent = mine.length ? 'Hier stehen nur Playlists, die dir gehören. Andere gibt Spotify nicht heraus.' : 'In diesem Konto gibt es noch keine eigene Playlist.';
    list.replaceChildren(...mine.map((p) => {
      const have = !!lib.getPlaylist(p.id);
      return h('li', {}, h('button', { type: 'button', onclick: () => { closeSheet('sheet-mine'); load(p.id); } }, cover(p.img),
        h('span', {}, h('b', { text: p.name }), h('small', { text: [p.count === null ? '' : plural(p.count, 'Song', 'Songs'), have ? 'schon dabei' : ''].filter(Boolean).join(' · ') })), icon(have ? 'refresh' : 'plus')));
    }));
  } catch (e) {
    status.textContent = sp.explainError(e);
  }
}

// ---------------------------------------------------------------- Liste der Playlists

function draw() {
  const lists = lib.playlists();
  for (const id of [...cards.keys()]) if (!lists.some((l) => l.id === id)) cards.delete(id);
  for (const l of lists) if (!cards.has(l.id)) cards.set(l.id, buildCard(l.id));
  $('#lists').replaceChildren(...lists.map((l) => cards.get(l.id).root));
  cards.forEach((c) => c.refresh());
  $('#listsEmpty').hidden = lists.length > 0 || !sp.isLoggedIn();
}

let refreshTimer = 0;
function onChange(what, id) {
  if ($('#screen-music').hidden) return;
  if (what === 'lists') { cards.delete(id); draw(); return; }
  if (what === 'year') cards.forEach((c) => c.updateSong(id));
  if (what === 'songs') cards.get(id)?.refreshSongs();
  if (what === 'select' || what === 'songs') { cards.forEach((c) => c.refresh()); return; }
  // Viele kleine Meldungen während der Prüfung: höchstens alle 150 ms neu zeichnen
  if (!refreshTimer) refreshTimer = setTimeout(() => { refreshTimer = 0; cards.forEach((c) => c.refresh()); }, 150);
}

function buildCard(id) {
  const list = lib.getPlaylist(id);
  const count = h('small');
  const pick = h('button', { class: 'pl-pick', type: 'button', onclick: () => { lib.selectPlaylist(id); toast(`„${list.name}“ ist ausgewählt.`); } },
    cover(list.img), h('span', { class: 'pl-name' }, h('b', { text: list.name }), count), h('i', { class: 'radio' }, icon('check')));
  const toggle = h('button', { class: 'pl-toggle', type: 'button', 'aria-expanded': 'false', 'aria-label': `Songs von ${list.name} anzeigen`, onclick: () => setOpen(openId === id ? null : id) }, h('span', { text: 'Songs anzeigen' }), icon('chev'));
  const status = h('p', { class: 'pl-status' });
  const bar = h('div', { class: 'pl-bar', hidden: true }, h('i'));
  const body = h('div', { class: 'pl-body', hidden: true });
  const root = h('li', { class: 'pl card', 'data-id': id }, pick, bar, status, toggle, body);
  let songs = null;

  const refresh = () => {
    const l = lib.getPlaylist(id);
    if (!l) return;
    const s = lib.listStats(l);
    const sel = lib.selectedPlaylist() === l;
    root.classList.toggle('sel', sel);
    pick.setAttribute('aria-pressed', sel);
    count.textContent = s.on === s.total ? plural(s.total, 'Song', 'Songs') : `${s.on} von ${plural(s.total, 'Song', 'Songs')} an`;
    const running = s.open > 0;
    bar.hidden = !running;
    bar.firstChild.style.width = `${((s.total - s.open) / s.total) * 100}%`;
    status.classList.toggle('warn', running && lib.checker.offline);
    if (running) status.textContent = lib.checker.offline ? `Jahresprüfung angehalten, noch ${s.open} offen. Sie geht von selbst weiter, sobald eine Quelle antwortet.` : `Jahre werden geprüft: ${s.total - s.open} von ${s.total}`;
    else status.textContent = ['Jahre geprüft', s.fix ? `${s.fix} korrigiert` : '', s.unsure ? `${s.unsure} unsicher` : ''].filter(Boolean).join(' · ');
    songs?.refresh(s);
  };
  const setOpenState = (on) => {
    body.hidden = !on;
    toggle.setAttribute('aria-expanded', on);
    $('span', toggle).textContent = on ? 'Songs ausblenden' : 'Songs anzeigen';
    root.classList.toggle('open', on);
    if (on) { songs = buildSongs(id); body.replaceChildren(songs.root); refresh(); } else { songs = null; body.replaceChildren(); }
  };
  if (openId === id) setTimeout(() => { if (cards.get(id)?.root === root) setOpenState(true); }, 0);
  return { root, refresh, setOpenState, refreshSongs: () => songs?.updateAll(), updateSong: (sid) => songs?.updateSong(sid) };
}

function setOpen(id) {
  if (openId && cards.has(openId)) cards.get(openId).setOpenState(false);
  openId = id;
  if (id && cards.has(id)) cards.get(id).setOpenState(true);
}

// ---------------------------------------------------------------- Aufgeklappt: Songs einer Playlist

function buildSongs(id) {
  let filter = 'all';
  let query = '';
  const rows = new Map();
  const list = () => lib.getPlaylist(id);

  const search = h('input', { type: 'search', placeholder: 'Song oder Interpret suchen', 'aria-label': 'Songs durchsuchen', autocapitalize: 'off', spellcheck: 'false', oninput: () => { query = norm(search.value); draw(); } });
  const chips = h('div', { class: 'filters' }, ...FILTERS.map(([key, label]) => h('button', { type: 'button', 'data-f': key, onclick: () => { filter = key; draw(); refresh(lib.listStats(list())); } }, label, h('em'))));
  const info = h('span', { class: 'muted small' });
  const allOn = h('button', { class: 'chip small-chip', type: 'button', onclick: () => setAll(true) }, 'Alle an');
  const allOff = h('button', { class: 'chip small-chip', type: 'button', onclick: () => setAll(false) }, 'Alle aus');
  const ul = h('ul', { class: 'songs' });
  const root = h('div', {},
    h('label', { class: 'search' }, icon('search'), search), chips,
    h('div', { class: 'bulk' }, info, allOn, allOff), ul,
    h('div', { class: 'pl-tools' },
      h('button', { class: 'chip small-chip', type: 'button', onclick: () => load(id).then((ok) => { if (ok) toast('Playlist ist aktuell.'); else $('#addNote').scrollIntoView({ block: 'center' }); }) }, icon('refresh'), 'Neu laden'),
      h('button', { class: 'chip small-chip', type: 'button', onclick: recheck }, icon('clock'), 'Jahre neu prüfen'),
      h('button', { class: 'chip small-chip', type: 'button', onclick: () => shareList(list()) }, icon('share'), 'Songliste teilen'),
      h('button', { class: 'chip small-chip danger-chip', type: 'button', onclick: remove }, icon('trash'), 'Entfernen')));

  const shown = () => list().songs.filter((s) => {
    if (query && !norm(`${s.t} ${s.a}`).includes(query) && String(lib.yearInfo(s).y) !== query) return false;
    if (filter === 'off') return lib.isOff(list(), s.id);
    return filter === 'all' || lib.yearInfo(s).st === filter;
  });

  function row(s) {
    const box = h('input', { type: 'checkbox', onchange: () => lib.setSongs(id, [s.id], box.checked) });
    const year = h('button', { class: 'yr', type: 'button', onclick: () => editYear(s) });
    const li = h('li', {}, h('label', {}, box, h('span', {}, h('b', { text: s.t }), h('small', { text: s.a }))), year);
    const update = () => {
      const on = !lib.isOff(list(), s.id);
      const { y, st } = lib.yearInfo(s);
      box.checked = on;
      li.classList.toggle('off', !on);
      year.dataset.st = st;
      year.textContent = y || '????';
      const why = { open: 'noch nicht geprüft', ok: 'geprüft', fix: `korrigiert, Spotify sagt ${s.s}`, unsure: 'unsicher', manual: 'von dir festgelegt' }[st];
      year.title = why;
      year.setAttribute('aria-label', `Jahr ${y || 'unbekannt'}, ${why}. Ändern`);
    };
    update();
    return { li, update };
  }

  function draw() {
    const songs = shown();
    rows.clear();
    songs.forEach((s) => rows.set(s.id, row(s)));
    ul.replaceChildren(...[...rows.values()].map((r) => r.li));
    if (!songs.length) ul.append(h('li', { class: 'none', text: query ? 'Kein Song gefunden.' : 'Hier ist gerade nichts.' }));
    info.textContent = songs.length === list().songs.length ? '' : plural(songs.length, 'Song', 'Songs');
    const partial = songs.length !== list().songs.length;
    allOn.textContent = partial ? 'Diese an' : 'Alle an';
    allOff.textContent = partial ? 'Diese aus' : 'Alle aus';
    allOn.disabled = allOff.disabled = !songs.length;
  }
  function refresh(s) {
    const n = { unsure: s.unsure, fix: s.fix, off: list().off.length };
    for (const b of chips.children) {
      const key = b.dataset.f;
      b.classList.toggle('on', key === filter);
      b.setAttribute('aria-pressed', key === filter);
      b.lastChild.textContent = key === 'all' ? '' : ` ${n[key]}`;
      b.hidden = key !== 'all' && key !== filter && !n[key];
    }
  }
  function setAll(on) { lib.setSongs(id, shown().map((s) => s.id), on); }
  async function recheck() {
    if (await ask({ title: 'Jahre neu prüfen?', text: 'Alle Jahre dieser Playlist werden noch einmal nachgeschlagen. Jahre, die du selbst festgelegt hast, bleiben.', yes: 'Neu prüfen' })) lib.checkYears(list(), true), draw();
  }
  async function remove() {
    const l = list();
    if (!(await ask({ title: `„${l.name}“ entfernen?`, text: 'Die Playlist verschwindet nur aus dieser App. In Spotify bleibt sie, wie sie ist.', yes: 'Entfernen' }))) return;
    openId = null;
    lib.removePlaylist(id);
    toast('Playlist entfernt.');
  }
  draw();
  return { root, refresh, updateSong: (sid) => rows.get(sid)?.update(), updateAll: () => rows.forEach((r) => r.update()) };
}

// ---------------------------------------------------------------- Jahr von Hand ändern

function editYear(s) {
  const { y, st, list, book } = lib.yearInfo(s);
  const spotify = s.s ? ` Bei Spotify steht ${s.s}.` : '';
  openYearSheet({
    song: s, y,
    note: {
      open: 'Dieses Jahr stammt von Spotify und wird noch geprüft.',
      ok: list ? 'Geprüft: Das Jahr steht in der Jahresliste der App.' : 'Geprüft: Mehrere Angaben stimmen überein.',
      fix: `${list ? 'Aus der geprüften Jahresliste der App.' : 'Korrigiert.'} Bei Spotify steht ${s.s}, das ist aber nur das Jahr des Albums.`,
      unsure: y ? `Unsicher: Die Quellen sind sich nicht einig.${s.s !== y ? spotify : ''} Weißt du es genau, trag es hier ein.` : 'Zu diesem Song war kein Jahr zu finden. Er kommt erst dran, wenn du eins einträgst.',
      manual: `Von euch festgelegt.${book && book !== y ? ` In der geprüften Jahresliste der App steht ${book}.` : spotify}`,
    }[st],
    save: (year) => { lib.setYear(s, year); toast(`Gemerkt: „${s.t}“ ist von ${year}.`); },
    reset: st === 'manual' ? () => { lib.resetYear(s); toast('Die App prüft das Jahr wieder selbst.'); } : null,
  });
}

// ---------------------------------------------------------------- Songliste weitergeben

/** Alle Songs mit Jahr als Textdatei teilen, sonst in die Zwischenablage kopieren. */
async function shareList(list) {
  const text = lib.yearReport(list);
  const file = new File([text], `${list.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.txt`, { type: 'text/plain' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Songliste kopiert. Du kannst sie jetzt einfügen.'); } catch { toast('Teilen klappt auf diesem Gerät nicht.'); }
}
