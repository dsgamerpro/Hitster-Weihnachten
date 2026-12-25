// Erscheinungsjahre prüfen.
//
// Spotify nennt nur das Jahr des Albums. Bei Best-of-Alben und Remasters ist das oft Jahrzehnte zu
// spät. Deshalb wird jeder Song bei mehreren Quellen nachgeschlagen, die nichts voneinander wissen:
//   MusicBrainz (Musikdatenbank), Wikidata (Lexikon), Apple Music und Spotify selbst (gibt es den Song auch auf
//   einem älteren Album?).
// Ein Jahr gilt erst, wenn zwei Quellen es nennen. Bleibt es unklar, wird der Song als „unsicher“ markiert und nur
// ausgeteilt, wenn die sicheren Songs nicht reichen. Fällt eine Quelle aus, springen die anderen ein.
import { sleep } from './common.js?v=15';

const MB_URL = 'https://musicbrainz.org/ws/2/recording';
const IT_URL = 'https://itunes.apple.com/search';
const WD_URL = 'https://www.wikidata.org/w/api.php';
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

/** Passende MusicBrainz-Aufnahmen: [{ y: Jahr, n: Anzahl Veröffentlichungen }] */
export function hitsFromMusicBrainz(song, recordings) {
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
  return hits;
}

/**
 * Frühestes Jahr, das genügend Gewicht hat (Anteil an allen Veröffentlichungen). Einträge mit nur ein, zwei
 * Veröffentlichungen sind oft falsch datiert. Sie zählen nur, wenn es keine besser belegte Aufnahme gibt.
 */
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

/** Wikidata: Einträge mit genau diesem Titel, deren Interpret passt. names: Wikidata-Nummer → Namen */
export function yearsFromWikidata(song, entities, names = {}) {
  const want = norm(baseTitle(song.t));
  const out = [];
  for (const e of Object.values(entities || {})) {
    const claims = e.claims || {};
    const values = (p) => (claims[p] || []).map((c) => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(Boolean);
    if (!Object.values(e.labels || {}).some((l) => norm(baseTitle(l.value)) === want)) continue;
    if (!sameArtist(song.a, values('P175').flatMap((v) => names[v.id] || []))) continue;
    const ys = values('P577').map((v) => yearFrom(String(v.time).replace(/^\+/, ''))).filter(Boolean);
    if (ys.length) out.push(Math.min(...ys));
  }
  return out.sort((x, y) => x - y);
}

/** ISRC, die Kennung einer Aufnahme: Stelle 6 und 7 sind das Jahr, in dem sie angemeldet wurde. */
export function yearFromIsrc(code) {
  const m = /^[A-Z]{2}[A-Z0-9]{3}(\d\d)\d{5}$/i.exec(String(code || '').replace(/-/g, ''));
  if (!m) return null;
  const now = new Date().getFullYear();
  const y = 2000 + Number(m[1]);
  return y > now ? y - 100 : y;
}

/** Spotify: derselbe Song auf älteren Alben. */
export function yearsFromSpotify(song, tracks) {
  const want = norm(baseTitle(song.t));
  const out = [];
  for (const t of tracks || []) {
    if (!t || isOtherVersion(t.name) || VERSION.test((t.album && t.album.name) || '')) continue;
    if (norm(baseTitle(t.name)) !== want || !sameArtist(song.a, (t.artists || []).map((x) => x.name))) continue;
    const y = yearFrom(t.album && t.album.release_date);
    if (y) out.push(y);
  }
  return out.sort((x, y) => x - y);
}

// So oft muss eine Quelle ein Jahr nennen, damit es für sich allein Gewicht hat
const STRONG = { mb: 3, wd: 1, it: 2, sp: 2 };

/**
 * Aus allen Quellen ein Jahr machen.
 * found: { mb: [{ y, n: Veröffentlichungen }], wd: [Jahre], it: [Jahre], sp: [Jahre] }, jede Quelle darf fehlen.
 * Ergebnis: { y, st } mit st = 'ok' (bestätigt), 'fix' (sicher korrigiert) oder 'unsure'.
 */
export function decide(song, found = {}) {
  const s = Number.isInteger(song.s) && song.s >= FIRST_YEAR ? song.s : null;
  const mbYear = found.mb && found.mb.length ? earliestTrusted(found.mb) : null;
  if (isOtherVersion(song.t)) return { y: s || mbYear, st: 'unsure' };

  // Jede Quelle: Jahr → wie oft genannt
  const src = {};
  const count = (key, y, n = 1) => { const m = src[key] || (src[key] = new Map()); m.set(y, (m.get(y) || 0) + n); };
  const weak = []; // Ausreißer bei MusicBrainz: für sich allein zählen sie nicht, bestätigen aber eine andere Quelle
  for (const h of found.mb || []) if (h.y >= mbYear) count('mb', h.y, h.n); else weak.push(h.y);
  for (const key of ['wd', 'it', 'sp']) for (const y of found[key] || []) count(key, y);
  const isrc = yearFromIsrc(song.i);
  if (isrc && s && isrc < s) count('sp', isrc);
  const outside = Object.keys(src).filter((k) => k !== 'sp');
  if (s) count('sp', s);
  const keys = Object.keys(src);
  const near = (key, y) => [y - 1, y, y + 1].some((v) => src[key].has(v) || (key === 'mb' && weak.includes(v)));
  const result = (y) => (s && Math.abs(y - s) <= 1 ? { y, st: 'ok' } : { y, st: 'fix' });

  const all = [...new Set(keys.flatMap((k) => [...src[k].keys()]))].sort((a, b) => a - b);
  // Stärkste Einzelmeinung je Quelle: das früheste Jahr, das sie oft genug nennt
  const strong = (key) => { const hit = src[key] && [...src[key]].filter(([, n]) => n >= STRONG[key]).map(([y]) => y); return hit && hit.length ? Math.min(...hit) : null; };
  const lead = [strong('mb'), strong('wd')].filter(Boolean); // die beiden Datenbanken führen Erstveröffentlichungen, die Läden nur ihr Angebot

  const first = all.find((y) => keys.filter((k) => near(k, y)).length >= 2);
  if (first !== undefined) {
    const exact = (y) => keys.filter((k) => src[k].has(y)).length;
    const y = exact(first + 1) > exact(first) ? first + 1 : first;
    const backers = outside.filter((k) => near(k, first));
    // Bestätigt nur ein Laden den anderen, genügt schon ein einziger älterer Eintrag für Zweifel
    const older = [...lead, ...(backers.length < 2 && !lead.length ? all : [])].filter((v) => v < y - 1);
    if (!older.length) return result(y);
    return { y: lead.length ? Math.min(...lead) : Math.min(...older), st: 'unsure' };
  }
  if (lead.length) return { y: Math.min(...lead), st: 'unsure' };
  const guesses = [strong('it'), strong('sp'), mbYear, s].filter(Boolean);
  if (!guesses.length) return { y: all.length ? all[0] : null, st: 'unsure' };
  return { y: Math.min(...guesses), st: 'unsure' };
}

// ---------------------------------------------------------------- Abfragen

const lucene = (s) => String(s).replace(/(["\\])/g, '\\$1');

/** Die Quelle weist uns ab. wait: So lange sollen wir warten (ms), falls sie es sagt. */
class Busy extends Error { constructor(wait = 0) { super('busy'); this.wait = wait; } }

/**
 * Eine Quelle: Anfragen nacheinander und mit Mindestabstand. Weist sie mehrmals hintereinander ab oder antwortet sie
 * nicht, hat sie erst einmal Ruhe, und die Prüfung läuft ohne sie weiter.
 */
export class Source {
  constructor(gap, { tries = 2, pause = 1500, rest = 60_000 } = {}) { Object.assign(this, { gap, tries, pause, rest }); this.tail = Promise.resolve(); this.last = 0; this.bad = 0; this.until = 0; }
  get asleep() { return Date.now() < this.until; }
  /** Ergebnis von fn oder null, wenn die Quelle nicht zu erreichen ist. */
  async ask(fn) {
    for (let i = 0; i < this.tries && !this.asleep; i++) {
      try {
        const r = await this.turn(fn);
        this.bad = 0;
        return r;
      } catch (e) {
        if (e.skip) return null;
        this.bad += 1;
        if (e.wait > 5000) { this.until = Date.now() + e.wait; return null; }
        if (this.bad >= 3) { this.until = Date.now() + this.rest * Math.min(8, this.bad - 2); return null; }
        await sleep(e instanceof Busy ? this.pause * (i + 1) : 600);
      }
    }
    return null;
  }
  turn(fn) {
    const run = this.tail.then(async () => {
      if (this.asleep) throw Object.assign(new Error('Pause'), { skip: true });
      const wait = this.last + this.gap - Date.now();
      if (wait > 0) await sleep(wait);
      try { return await fn(); } finally { this.last = Date.now(); }
    });
    this.tail = run.catch(() => {});
    return run;
  }
}
const lanes = {
  mb: new Source(1100, { tries: 3 }), // MusicBrainz erlaubt eine Anfrage pro Sekunde
  wd: new Source(1000, { tries: 1 }),
  it: new Source(3200, { pause: 8000 }), // Apple erlaubt rund 20 Anfragen pro Minute
  sp: new Source(400),
};

async function getJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' });
    if (res.status === 503 || res.status === 429 || res.status === 403) throw new Busy(1000 * (parseInt(res.headers.get('Retry-After'), 10) || 0));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

let searchSpotify = null;
/** fn(Suchtext) liefert Songs aus dem Spotify-Katalog. Gibt es nur auf dem Handy, das mit Spotify verbunden ist. */
export function useSpotify(fn) { searchSpotify = fn; }

const ask = {
  async mb(song) {
    // Nur nach Aufnahmen bis zum Spotify-Jahr fragen: Ältere sind das Einzige, was interessiert.
    const until = song.s >= FIRST_YEAR ? song.s : new Date().getFullYear();
    const q = `recording:"${lucene(baseTitle(song.t))}" AND artist:"${lucene(mainArtist(song.a))}" AND firstreleasedate:[${FIRST_YEAR} TO ${until}]`;
    const j = await lanes.mb.ask(() => getJson(`${MB_URL}?${new URLSearchParams({ query: q, fmt: 'json', limit: '100' })}`));
    return j && hitsFromMusicBrainz(song, j.recordings);
  },
  async it(song) {
    const term = `${mainArtist(song.a)} ${baseTitle(song.t)}`;
    const j = await lanes.it.ask(() => getJson(`${IT_URL}?${new URLSearchParams({ term, entity: 'song', limit: '50', country: 'DE' })}`));
    return j && yearsFromItunes(song, j.results);
  },
  async wd(song) {
    const call = (p) => lanes.wd.ask(() => getJson(`${WD_URL}?${new URLSearchParams({ ...p, format: 'json', origin: '*' })}`));
    const plain = (t) => String(t).replace(/["\\]/g, ' ').trim();
    const list = await call({ action: 'query', list: 'search', srsearch: `"${plain(baseTitle(song.t))}" ${plain(mainArtist(song.a))} haswbstatement:P175`, srnamespace: '0', srlimit: '8' });
    if (!list) return null;
    const ids = ((list.query && list.query.search) || []).map((x) => x.title);
    if (!ids.length) return [];
    const got = await call({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels|claims', languages: 'en|de|mul' });
    if (!got) return null;
    const who = Object.values(got.entities || {}).flatMap((e) => ((e.claims && e.claims.P175) || []).map((c) => c.mainsnak.datavalue && c.mainsnak.datavalue.value.id)).filter((id) => id && !artists[id]);
    if (who.length) {
      const names = await call({ action: 'wbgetentities', ids: [...new Set(who)].slice(0, 50).join('|'), props: 'labels|aliases', languages: 'en|de|mul' });
      if (!names) return null;
      for (const [id, e] of Object.entries(names.entities || {})) artists[id] = [...Object.values(e.labels || {}), ...Object.values(e.aliases || {}).flat()].map((l) => l.value);
    }
    return yearsFromWikidata(song, got.entities, artists);
  },
  async sp(song) {
    if (!searchSpotify) return null;
    const plain = (t) => String(t).replace(/["\\]/g, ' ').trim();
    const older = song.s >= FIRST_YEAR ? ` year:${FIRST_YEAR}-${song.s - 1}` : '';
    const list = await lanes.sp.ask(() => searchSpotify(`track:"${plain(baseTitle(song.t))}" artist:"${plain(mainArtist(song.a))}"${older}`));
    return list && yearsFromSpotify(song, list);
  },
};
const artists = {}; // Wikidata-Nummer → Namen, damit derselbe Interpret nur einmal nachgeschlagen wird

/**
 * Einen Song prüfen. Fragt nur so viele Quellen, wie es braucht, bis das Jahr feststeht.
 * part: true heißt, es fehlte eine Quelle und das Jahr ist noch unsicher. Dann lohnt ein zweiter Versuch.
 * Wirft nur, wenn gar keine Quelle erreichbar ist.
 */
export async function checkSong(song) {
  if (isOtherVersion(song.t)) return decide(song);
  const found = {};
  [found.sp, found.mb] = await Promise.all([ask.sp(song), ask.mb(song)]);
  let r = decide(song, found);
  // Wikidata kostet drei Anfragen und bremst schnell: nur für die Fälle, die sonst offen blieben
  for (const key of ['it', 'wd']) {
    if (r.st !== 'unsure') break;
    found[key] = await ask[key](song);
    r = decide(song, found);
  }
  const missing = ['mb', 'wd', 'it'].filter((k) => found[k] === null);
  if (missing.length === 3) throw new Error('Keine Quelle erreichbar');
  return missing.length && r.st === 'unsure' ? { ...r, part: true } : r;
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
    this.quiet = false;     // während einer Partie: nur, was gerade gebraucht wird
    this.wanted = new Set();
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
    if (i < 0) return;
    this.queue.unshift(...this.queue.splice(i, 1));
    this.wanted.add(id);
    this.pump();
  }

  /** Diese Songs werden bald gebraucht: vorziehen. */
  need(ids) { [...ids].reverse().forEach((id) => this.prefer(id)); }

  /** Im Spiel ruht die Prüfung bis auf die bevorzugten Songs. Das schont den Akku und das Internet für die Musik. */
  hush(on) {
    if (on === this.quiet) return;
    this.quiet = on;
    if (!on) { this.wanted.clear(); this.pump(); }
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
    while (this.running < 3 && this.queue.length && !this.offline && (!this.quiet || this.wanted.has(this.queue[0].id))) this.work(this.queue.shift());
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
