// Erscheinungsjahre prüfen.
//
// Spotify nennt nur das Jahr des Albums. Bei Best-of-Alben und Remasters ist das oft Jahrzehnte zu
// spät. Deshalb wird jeder Song bei MusicBrainz nachgeschlagen: Gibt es eine ältere Aufnahme
// desselben Songs vom selben Interpreten? Sind sich Spotify und MusicBrainz uneinig, entscheidet
// der Apple-Music-Katalog mit. Bleibt es unklar, wird der Song als „unsicher“ markiert.
import { sleep } from './common.js?v=10';

const MB_URL = 'https://musicbrainz.org/ws/2/recording';
const IT_URL = 'https://itunes.apple.com/search';
const MB_GAP = 1100;  // MusicBrainz erlaubt eine Anfrage pro Sekunde
const IT_GAP = 3200;  // Apple erlaubt rund 20 Anfragen pro Minute
const FIRST_YEAR = 1900;

// ---------------------------------------------------------------- Titel und Interpreten vergleichen

export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss').replace(/&/g, ' and ').replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** „Song - Remastered 2011“, „Song (feat. X)“ → „Song“ */
export function baseTitle(t) {
  const noDash = String(t || '').replace(/\s+[-–—]\s+.*$/, '');
  const noBrackets = noDash.replace(/\s*[([][^)\]]*[)\]]/g, '').trim();
  return noBrackets || noDash.trim() || String(t || '').trim();
}

// Andere Fassungen haben ein eigenes Jahr und taugen nicht zum Vergleich.
const VERSION = /\b(live|remix|rmx|karaoke|cover|tribute|instrumental|re-?record(ed|ing)?|acoustic|akustik|unplugged|demo|medley|mash-?up|taylor['’]?s version|(club|dance|extended|dj|party)[ -](mix|version|edit))\b/i;

/** Steht im Titelzusatz „Live“, „Remix“ usw.? Der Titel selbst („Live Is Life“) zählt nicht. */
export function isOtherVersion(title) {
  const base = baseTitle(title);
  return VERSION.test(String(title || '').slice(base.length)) && String(title || '').startsWith(base);
}

function mainArtist(a) {
  return String(a || '').split(/,| & | feat\.? | ft\.? /i)[0].trim();
}
const bareArtist = (a) => norm(a).replace(/^the /, '');

function sameArtist(a, names) {
  const want = bareArtist(mainArtist(a));
  if (!want) return false;
  return names.some((n) => {
    const have = bareArtist(n);
    return have && (have === want || ` ${have} `.includes(` ${want} `) || ` ${want} `.includes(` ${have} `));
  });
}

const yearFrom = (d) => {
  const y = parseInt(String(d || '').slice(0, 4), 10);
  return y >= FIRST_YEAR && y <= new Date().getFullYear() + 1 ? y : null;
};

// ---------------------------------------------------------------- Treffer auswerten

/**
 * Frühestes glaubwürdiges Jahr aus MusicBrainz-Aufnahmen.
 * Einträge mit nur ein, zwei Veröffentlichungen sind oft falsch datiert. Sie zählen nur, wenn es
 * keine besser belegte Aufnahme gibt.
 */
export function yearFromMusicBrainz(song, recordings) {
  const want = norm(baseTitle(song.t));
  const hits = [];
  for (const r of recordings || []) {
    const y = yearFrom(r['first-release-date']);
    if (!y) continue;
    if (VERSION.test(r.disambiguation || '') || isOtherVersion(r.title)) continue;
    if (norm(baseTitle(r.title)) !== want) continue;
    if (!sameArtist(song.a, (r['artist-credit'] || []).map((c) => c && c.name).filter(Boolean))) continue;
    hits.push({ y, n: (r.releases || []).length || 1 });
  }
  return earliestTrusted(hits);
}

/** Frühestes Jahr, das genügend Gewicht hat (Anteil an allen Veröffentlichungen). */
export function earliestTrusted(hits) {
  if (!hits.length) return null;
  const weight = new Map();
  for (const h of hits) weight.set(h.y, (weight.get(h.y) || 0) + h.n);
  const total = hits.reduce((s, h) => s + h.n, 0);
  const need = Math.min(3, total * 0.2);
  const byYear = [...weight].sort((a, b) => a[0] - b[0]);
  const hit = byYear.find(([, n]) => n >= need) || byYear[0];
  return hit[0];
}

/** Alle passenden Jahre aus dem Apple-Katalog, aufsteigend. */
export function yearsFromItunes(song, results) {
  const want = norm(baseTitle(song.t));
  const out = [];
  for (const r of results || []) {
    const y = yearFrom(r.releaseDate);
    if (!y || y <= FIRST_YEAR) continue; // Apple nutzt 1900 als Platzhalter
    if (isOtherVersion(r.trackName) || VERSION.test(r.collectionName || '')) continue;
    if (norm(baseTitle(r.trackName)) !== want || !sameArtist(song.a, [r.artistName])) continue;
    out.push(y);
  }
  return out.sort((a, b) => a - b);
}

/**
 * Aus allen Quellen ein Jahr machen.
 * Ergebnis: { y, st } mit st = 'ok' (bestätigt), 'fix' (sicher korrigiert) oder 'unsure'.
 */
export function decide(song, mb, itunes) {
  const s = Number.isInteger(song.s) && song.s >= FIRST_YEAR ? song.s : null;
  const it = itunes || [];
  const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 1;
  if (isOtherVersion(song.t)) return { y: s || mb, st: 'unsure' };

  if (s !== null && mb !== null && near(s, mb)) return { y: Math.min(s, mb), st: 'ok' };
  if (mb !== null) {
    // MusicBrainz ist deutlich früher (oder Spotify hat kein Jahr): Apple muss es bestätigen
    if (it.includes(mb)) return { y: mb, st: 'fix' };
    const close = it.filter((v) => near(v, mb));
    if (close.length) return { y: close[0], st: 'fix' };
  } else if (s !== null && it.length && near(it[0], s)) {
    return { y: Math.min(s, it[0]), st: 'ok' };
  }
  // Uneinig: bester Tipp, aber als unsicher markiert. Apple zählt nur mit mindestens zwei Einträgen.
  const twice = it.find((v, i) => it[i + 1] === v);
  const guesses = [mb, twice, s].filter((v) => Number.isInteger(v));
  if (!guesses.length) return { y: it.length ? it[0] : null, st: 'unsure' };
  return { y: Math.min(...guesses), st: 'unsure' };
}

// ---------------------------------------------------------------- Abfragen

const lucene = (s) => String(s).replace(/(["\\])/g, '\\$1');

class Busy extends Error {}

/** Anfragen an eine Quelle nacheinander und mit Mindestabstand schicken. */
function lane(gap) {
  let tail = Promise.resolve();
  let last = 0;
  return (fn) => {
    const run = tail.then(async () => {
      const wait = last + gap - Date.now();
      if (wait > 0) await sleep(wait);
      try { return await fn(); } finally { last = Date.now(); }
    });
    tail = run.catch(() => {});
    return run;
  };
}
const mbLane = lane(MB_GAP);
const itLane = lane(IT_GAP);

async function getJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' });
    if (res.status === 503 || res.status === 429 || res.status === 403) throw new Busy('busy');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function withRetry(fn, tries, pause) {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) {
      if (i + 1 >= tries) throw e;
      await sleep(e instanceof Busy ? pause * (i + 1) : 600);
    }
  }
}

function queryMusicBrainz(song) {
  // Nur nach Aufnahmen bis zum Spotify-Jahr fragen: Ältere sind das Einzige, was interessiert.
  const until = song.s >= FIRST_YEAR ? song.s : new Date().getFullYear();
  const q = `recording:"${lucene(baseTitle(song.t))}" AND artist:"${lucene(mainArtist(song.a))}" AND firstreleasedate:[${FIRST_YEAR} TO ${until}]`;
  const url = `${MB_URL}?${new URLSearchParams({ query: q, fmt: 'json', limit: '100' })}`;
  return withRetry(() => mbLane(() => getJson(url)), 6, 1500).then((j) => j.recordings || []);
}

function queryItunes(song) {
  const term = `${mainArtist(song.a)} ${baseTitle(song.t)}`;
  const url = `${IT_URL}?${new URLSearchParams({ term, entity: 'song', limit: '50', country: 'DE' })}`;
  return withRetry(() => itLane(() => getJson(url)), 2, 8000).then((j) => j.results || []);
}

/** Einen Song prüfen. Wirft nur, wenn keine Quelle erreichbar ist. */
export async function checkSong(song) {
  if (isOtherVersion(song.t)) return decide(song, null, null);
  const mb = yearFromMusicBrainz(song, await queryMusicBrainz(song));
  const sure = mb !== null && song.s >= FIRST_YEAR && Math.abs(mb - song.s) <= 1;
  if (sure) return decide(song, mb, null);
  let it = null;
  try { it = yearsFromItunes(song, await queryItunes(song)); } catch { /* dann bleibt es unsicher */ }
  return decide(song, mb, it);
}

// ---------------------------------------------------------------- Warteschlange

/**
 * Prüft Songs im Hintergrund, einen nach dem anderen.
 * onResult(song, { y, st }) kommt für jeden geprüften Song, onChange() bei jedem Fortschritt.
 */
export class YearChecker {
  constructor({ onResult, onChange, check = checkSong } = {}) {
    this.onResult = onResult || (() => {});
    this.onChange = onChange || (() => {});
    this.check = check;
    this.queue = [];
    this.known = new Set(); // in der Warteschlange oder gerade in Arbeit
    this.running = 0;
    this.offline = false;
    this.fails = 0;
  }

  get active() { return this.queue.length > 0 || this.running > 0; }

  add(songs) {
    for (const s of songs) {
      if (this.known.has(s.id)) continue;
      this.known.add(s.id);
      this.queue.push(s);
    }
    this.pump();
    this.onChange();
  }

  /** Diesen Song als Nächsten prüfen (er wird gerade gespielt). */
  prefer(id) {
    const i = this.queue.findIndex((s) => s.id === id);
    if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
  }

  remove(ids) {
    const drop = new Set(ids);
    this.queue = this.queue.filter((s) => {
      if (!drop.has(s.id)) return true;
      this.known.delete(s.id);
      return false;
    });
    this.onChange();
  }

  /** Nach einer Unterbrechung (kein Internet) weitermachen. */
  resume() {
    if (!this.offline) return;
    this.offline = false;
    this.fails = 0;
    this.pump();
    this.onChange();
  }

  pump() {
    // Drei gleichzeitig: Während Apple einen Zweifelsfall klärt, geht es bei MusicBrainz weiter.
    while (this.running < 3 && this.queue.length && !this.offline) this.work(this.queue.shift());
  }

  async work(song) {
    this.running += 1;
    try {
      const r = await this.check(song);
      this.fails = 0;
      this.known.delete(song.id);
      this.onResult(song, r);
    } catch {
      this.fails += 1;
      this.queue.push(song); // später nochmal
      if (this.fails >= 4) this.offline = true;
    } finally {
      this.running -= 1;
      this.pump();
      this.onChange();
    }
  }
}
