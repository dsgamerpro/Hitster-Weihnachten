// Erscheinungsjahre prüfen.
//
// Spotify nennt nur das Jahr des Albums. Bei Best-of-Alben und Remasters ist das oft Jahrzehnte zu spät. Es zählt das
// Jahr, in dem genau diese Aufnahme zum ersten Mal erschienen ist, als Single oder auf einem Album.
//
// Steht der Song nicht schon in der geprüften Jahresliste (yearbook.js), wird er bei mehreren Quellen nachgeschlagen:
//   MusicBrainz (Musikdatenbank, über Titel und über die Kennung der Aufnahme), Wikidata (Lexikon, das meiste davon liegt
//   der App bei), Apple Music und Spotify selbst (gibt es den Song auch auf einem älteren Album?).
// Jede Quelle verteilt Vertrauen auf Jahre, so viel, wie sie im Test verdient hat. Reicht es zusammen nicht für ein
// eindeutiges Ergebnis, gilt der Song als „unsicher“. Fällt eine Quelle aus, springen die anderen ein.
import { sleep } from './common.js?v=24';

const MB_URL = 'https://musicbrainz.org/ws/2';
const IT_URL = 'https://itunes.apple.com/search';
const WD_URL = 'https://www.wikidata.org/w/api.php';
const FIRST_YEAR = 1900;

// ---------------------------------------------------------------- Titel und Interpreten vergleichen

export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(^|[^\p{L}\p{N}])((?:\p{L}[.*] ?){2,}(?:\p{L}(?![\p{L}\p{N}]))?)/gu, (all, before, dotted) => `${before}${dotted.replace(/[.* ]/g, '')} `) // „Y.M.C.A.“ ist „YMCA“, „B. B. King“ ist „B.B. King“
    .replace(/ß/g, 'ss').replace(/&/g, ' and ').replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** „Song - Remastered 2011“, „Song (feat. X)“ → „Song“ */
export function baseTitle(t) {
  const noDash = String(t || '').replace(/\s+[-–—]\s+.*$/, '');
  let noBrackets = noDash;
  for (let last = ''; last !== noBrackets;) { last = noBrackets; noBrackets = last.replace(/\s*(\([^()[\]]*\)|\[[^()[\]]*\])/g, ''); } // von innen nach außen: „[… (TM) Song]“
  noBrackets = noBrackets.replace(/\s*[([][^)\]]*[)\]]/g, '').trim();
  return noBrackets || noDash.trim() || String(t || '').trim();
}

// Andere Fassungen haben ein eigenes Jahr und taugen nicht zum Vergleich.
const VERSION = /\b(live|remix|rmx|karaoke|cover|tribute|instrumental|re-?record(ed|ing)?|acoustic|akustik|unplugged|demo|medley|mash-?up|taylor['’]?s version|(club|dance|extended|dj|party)[ -](mix|version|edit))\b/i;

const NEW_TAKE = /\b(neuaufnahme|neu aufgenommen|new recording|neue version|new version)\b/i;
// „1987 Version“, „Neuaufnahme 2019“: neu eingespielt, das Jahr steht gleich dabei
const DATED = /\b(?:version|fassung|neuaufnahme|(?:re-?)?record(?:ed|ing))[ ,]+((?:19|20)\d\d)\b|\b((?:19|20)\d\d)[ -](?:version|fassung|neuaufnahme|(?:re-?)?record(?:ed|ing))\b/i;
const REMASTERED = /\b((19|20)\d\d\s+)?(digital(ly)?\s+)?remaster(ed)?(\s+version)?(\s+(19|20)\d\d)?\b/gi; // dieselbe Aufnahme, nur aufgefrischt

/** Titelzusatz ohne Hinweise aufs Remastern: „Song - 1987 Version“ → „ - 1987 Version“ */
function extra(title) {
  const t = String(title || '');
  const base = baseTitle(t);
  return t.startsWith(base) ? t.slice(base.length).replace(REMASTERED, ' ') : '';
}
/** Steht im Titelzusatz „Live“, „Remix“, „Neuaufnahme“ usw.? Der Titel selbst („Live Is Life“) zählt nicht. */
export function isOtherVersion(title) {
  const x = extra(title);
  return VERSION.test(x) || NEW_TAKE.test(x) || DATED.test(x);
}
/** Das Jahr, das im Titelzusatz einer Neuaufnahme steht, sonst null */
export function yearInTitle(title) {
  const m = DATED.exec(extra(title));
  return m ? yearFrom(m[1] || m[2]) : null;
}

export function mainArtist(a) {
  return String(a || '').split(/,| & | feat\.? | ft\.? /i)[0].trim();
}
export const bareArtist = (a) => norm(a).replace(/^the /, '');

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

/** Titel zum Vergleichen: ohne Zusätze und vollständig, denn „Seemann (Deine Heimat …)“ heißt anderswo „Seemann, deine Heimat …“ */
const REMASTER = /\b(\d{4}\s+)?(digital(ly)?\s+)?remaster(ed)?(\s+(version|\d{4}))*\b|\b(single|album|radio|original|mono|stereo)[ -]?(version|edit|mix)?\b/gi;
const titles = (t) => new Set([norm(baseTitle(t)), norm(String(t || '').replace(REMASTER, ' ')), norm(t)].filter(Boolean));
function sameTitle(want, have) {
  for (const x of want.exact ? [norm(have)] : titles(have)) if (want.has(x)) return true;
  return false;
}
/** Wonach suchen wir? Live-Fassungen, Remixe usw. haben ein eigenes Jahr, bei ihnen zählt nur genau dieselbe Fassung. */
function wanted(song) {
  if (!isOtherVersion(song.t)) return titles(song.t);
  return Object.assign(new Set([norm(song.t)]), { exact: true });
}

const isSampler = (r) => ((r['release-group'] && r['release-group']['secondary-types']) || []).some((k) => /compilation|live|remix|dj-mix|mixtape/i.test(k));

/**
 * Passende MusicBrainz-Aufnahmen: [{ y: Jahr, n: Anzahl Veröffentlichungen, o: eine davon war Single oder Studioalbum aus diesem Jahr }]
 * Aufnahmen mit derselben Kennung (ISRC) zählen auch, wenn sie dort anders heißen.
 */
export function hitsFromMusicBrainz(song, recordings) {
  const want = wanted(song);
  const code = String(song.i || '').toUpperCase().replace(/-/g, '');
  const hits = [];
  for (const r of recordings || []) {
    const y = yearFrom(r['first-release-date']);
    if (!y) continue;
    const same = !!code && (r.isrcs || []).includes(code);
    if (!want.exact && (VERSION.test(r.disambiguation || '') || NEW_TAKE.test(r.disambiguation || '') || isOtherVersion(r.title))) continue;
    if (!same && !(sameTitle(want, r.title) && sameArtist(song.a, (r['artist-credit'] || []).map((c) => c && c.name).filter(Boolean)))) continue;
    const rel = r.releases || [];
    hits.push({ y, n: rel.length || 1, ...(rel.some((x) => yearFrom(x && x.date) === y && !isSampler(x)) ? { o: 1 } : {}) });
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
  const want = wanted(song);
  const out = [];
  for (const r of results || []) {
    const y = yearFrom(r.releaseDate);
    if (!y || y <= FIRST_YEAR) continue; // Apple nutzt 1900 als Platzhalter
    if (!want.exact && (isOtherVersion(r.trackName) || VERSION.test(r.collectionName || ''))) continue;
    if (!sameTitle(want, r.trackName) || !sameArtist(song.a, [r.artistName])) continue;
    out.push(y);
  }
  return out.sort((a, b) => a - b);
}

/** Wikidata: Einträge mit genau diesem Titel, deren Interpret passt. names: Wikidata-Nummer → Namen */
export function yearsFromWikidata(song, entities, names = {}) {
  const want = wanted(song);
  const out = [];
  for (const e of Object.values(entities || {})) {
    const claims = e.claims || {};
    const values = (p) => (claims[p] || []).map((c) => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(Boolean);
    if (!Object.values(e.labels || {}).some((l) => sameTitle(want, l.value))) continue;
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

/** Sampler, Best-of und Konzertalben: Ihr Erscheinungsjahr sagt nichts über die Songs darauf. album: { name, album_type } von Spotify */
const BEST_OF = /\b(best of|(the )?very best|greatest( hits)?|hits|hit ?collection|collection|collected|anthology|essentials?|ultimate|definitive|platinum|singles|gold|classics|retrospective|das beste|die besten|beste|grö(ß|ss)ten?|gro(ß|ss)e erfolge|erfolge|schlagerjuwelen|kult|jahre|years|jubiläum|anniversary|deluxe|expanded|remaster(ed)?|collector|edition|party|mix|nonstop|top \d+|now that'?s)\b/i;
// Sampler zu Karneval, Hütte und Mallorca heißen selten „Best of“, sind aber welche. Alben und Singles einzelner Songs bleiben außen vor
const PARTY = /\b(karneval(s\S*)?|fas(t|ch)nacht\S*|fasching(s\S*)?|fastelovends?\S*|(mega)?jeck \d+|megajeck|alaaf|helau|loss mer singe|närrische\S*|büttenmarsch|kölsche? (evergreens?|leeder|lieder|klassiker|krätzche[nr]?|tön|musik|weihnacht)|apr(e|è)s[ -]?ski|ballermann|oktoberfest|wiesn|hütten\S*|stimmungs\S*|mallorca (\d|opening|style|closing|charts)\S*|session \d+|schlager\S*)/i;
export const isLateAlbum = (album) => !!album && (album.album_type === 'compilation' || BEST_OF.test(album.name || '') || (album.album_type !== 'single' && PARTY.test(album.name || '')) || VERSION.test(album.name || ''));

/**
 * Auf Konzertalben steht am einzelnen Song oft nicht, dass er live ist. Dann verrät es der Albumname.
 * Ergebnis: „Live“, „Unplugged“ oder leer
 */
export function liveAlbum(album, artist = '') {
  const name = String((album && album.name) || '');
  if (/\bunplugged\b/i.test(name)) return 'Unplugged';
  if (/\b(in concert|live[ -]album|live (at|in|from|aus|im|auf|vom|on tour)|live (19|20)\d\d)\b|[-–:([]\s*live\b\s*[)\]]?$|^live$/i.test(name)) return 'Live';
  return artist && norm(name) === `${norm(artist)} live` ? 'Live' : '';
}

/** Spotify: derselbe Song auf älteren Alben. */
export function yearsFromSpotify(song, tracks) {
  const want = wanted(song);
  const out = [];
  for (const t of tracks || []) {
    if (!t || (!want.exact && (isOtherVersion(t.name) || VERSION.test((t.album && t.album.name) || '')))) continue;
    if (!sameTitle(want, t.name) || !sameArtist(song.a, (t.artists || []).map((x) => x.name))) continue;
    const y = yearFrom(t.album && t.album.release_date);
    if (y) out.push(y);
  }
  return out.sort((x, y) => x - y);
}

// ---------------------------------------------------------------- Abstimmung

// Jede Quelle verteilt ihr Vertrauen auf Jahre. Die Zahlen sind an rund 800 Songs mit bekanntem Jahr geprüft
// (werkzeug/pruefstand), nicht geschätzt. Für Jahre, die eine Quelle nicht nennt, bleibt ein kleiner Rest. Er ist für
// frühere und spätere Jahre verschieden: Steht ein Song in einem Laden mit 2020, kann er gut von 1976 sein, umgekehrt kaum.
const SURE = 0.93; // so sicher muss das Ergebnis sein, höchstens ein Jahr daneben

/**
 * Eine Stimme. lead: Jahr, das die Quelle meint, p: wie sehr, before und after: Rest für jedes frühere und spätere Jahr.
 * near: für das Jahr direkt davor und danach (Single im Dezember, Album im Januar). Läden liegen oft ein Jahr zu spät, kaum je eins zu früh.
 */
class Vote {
  constructor(lead, p, before, after, near) { Object.assign(this, { lead, before, after }); this.years = new Map(); this.put(lead, p); this.put(lead - 1, near[0]); this.put(lead + 1, near[1]); }
  put(y, p) { this.years.set(y, Math.max(this.years.get(y) || 0, p)); return this; }
  of(y) { return this.years.get(y) || (y < this.lead ? this.before : this.after); }
}

/** MusicBrainz: Je mehr Veröffentlichungen am frühesten belegten Jahr hängen, desto sicherer. */
function voteMb(hits) {
  if (!hits || !hits.length) return null;
  const y = earliestTrusted(hits);
  const n = hits.filter((h) => h.y === y).reduce((s, h) => s + h.n, 0);
  const orig = hits.some((h) => h.y === y && h.o); // eine davon ist Single oder Studioalbum aus genau diesem Jahr
  const v = orig || n >= 10 ? new Vote(y, n >= 10 ? 0.88 : n >= 3 ? 0.8 : 0.6, 0.0012, 0.0006, [0.05, 0.04]) : new Vote(y, n >= 3 ? 0.55 : 0.35, 0.008, 0.002, [0.1, 0.05]);
  for (const h of hits) if (h.y < y - 1) v.put(h.y, h.o ? 0.08 : 0.03); else if (h.y > y + 1) v.put(h.y, 0.004);
  return v;
}
/** Wikidata: ein Eintrag je Song, meist die Single. */
const voteWd = (ys) => (ys && ys.length ? new Vote(Math.min(...ys), 0.8, 0.0012, 0.0012, [0.08, 0.04]) : null);
/** Apple nennt oft das Jahr eines Samplers, seltener eins, das viel zu früh ist. */
function voteIt(ys) {
  if (!ys || !ys.length) return null;
  const count = new Map();
  ys.forEach((y) => count.set(y, (count.get(y) || 0) + 1));
  const often = [...count].filter(([, n]) => n >= 2).map(([y]) => y);
  const lead = often.length ? Math.min(...often) : ys[0];
  const v = new Vote(lead, often.length ? 0.55 : 0.4, 0.007, 0.0015, [0.15, 0.03]);
  for (const [y] of count) v.put(y, y < lead ? 0.15 : 0.01);
  return v;
}
/** Spotify: Album, ältere Alben und ISRC. Später als das früheste davon kann der Song nicht sein, früher sehr wohl. */
function voteSp(song, older) {
  const s = Number.isInteger(song.s) && song.s >= FIRST_YEAR ? song.s : null;
  const latest = Math.min(...[s, older && older[0]].filter(Boolean));
  const isrc = yearFromIsrc(song.i);
  if (!Number.isFinite(latest)) return isrc ? new Vote(isrc, 0.2, 0.013, 0.0005, [0.05, 0.02]) : null;
  const weak = song.k && latest === s; // das Jahr eines Samplers sagt nichts
  const v = new Vote(latest, weak ? 0.04 : isOtherVersion(song.t) ? 0.7 : 0.3, 0.013, 0.0003, [weak ? 0.04 : 0.15, 0.01]);
  if (isrc && isrc < latest) v.put(isrc, 0.2).put(isrc - 1, 0.03);
  return v;
}

/**
 * Aus allen Quellen ein Jahr machen.
 * song: { t, a, s: Albumjahr bei Spotify, i: ISRC, k: Album ist ein Sampler }
 * found: { mb: [{ y, n, o }], wd: [Jahre], it: [Jahre], sp: [Jahre], from: ab wann es den Interpreten gibt }, alles darf fehlen.
 * Ergebnis: { y, st, p } mit st = 'ok' (bestätigt), 'fix' (sicher korrigiert) oder 'unsure', p: wie sicher (0 bis 1)
 */
export function decide(song, found = {}) {
  const s = Number.isInteger(song.s) && song.s >= FIRST_YEAR ? song.s : null;
  const named = yearInTitle(song.t);
  if (named && !(s && named > s + 1)) return { y: named, st: s && Math.abs(named - s) <= 1 ? 'ok' : 'fix', p: 1 };
  // Kein Song ist älter als sein Interpret: Solche Angaben gehören zu einem anderen Song oder sind falsch
  const from = found.from || FIRST_YEAR;
  const mb = (found.mb || []).filter((h) => h.y >= from);
  const [wd, it, sp] = [found.wd, found.it, found.sp].map((ys) => (ys || []).filter((y) => y >= from));
  const votes = [voteMb(mb), voteWd(wd), voteIt(it), voteSp(s && s < from ? { ...song, s: 0 } : song, sp)].filter(Boolean);
  if (!votes.length) return { y: s, st: 'unsure', p: 0 };
  const years = [...new Set(votes.flatMap((v) => [...v.years.keys()]))].filter((y) => y >= from);
  if (!years.length) return { y: s, st: 'unsure', p: 0 };
  const score = years.map((y) => votes.reduce((product, v) => product * v.of(y), 1));
  // Vielleicht stimmt keins der genannten Jahre: Dafür zählt, was alle Quellen zusammen für ein ungenanntes früheres Jahr übrig lassen
  const other = 40 * votes.reduce((product, v) => product * v.before, 1);
  const total = score.reduce((a, b) => a + b, other);
  const best = score.indexOf(Math.max(...score));
  const y = years[best];
  const p = years.reduce((sum, x, i) => sum + (Math.abs(x - y) <= 1 ? score[i] : 0), 0) / total;
  // Kennen alle Quellen nur dasselbe Best-of, bestätigen sie sich gegenseitig. Darum muss eine von ihnen ein Original aus diesem
  // Jahr belegen: Single, Studioalbum oder Lexikon-Eintrag. Die Läden allein reichen nur bei Songs, die es dort von Anfang an gab
  const proof = mb.some((h) => h.o && Math.abs(h.y - y) <= 1) || wd.some((x) => Math.abs(x - y) <= 1) || (y >= 2008 && !song.k);
  return { y, st: p < SURE || !proof ? 'unsure' : s && Math.abs(y - s) <= 1 ? 'ok' : 'fix', p: Math.round(p * 100) / 100 };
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
  /** limit: so viele Absagen hintereinander, bis die Quelle Ruhe hat. Keine Antwort zählt strenger, dann fehlt meist das Netz. */
  constructor(gap, { tries = 2, pause = 1500, rest = 60_000, limit = 3 } = {}) { Object.assign(this, { gap, tries, pause, rest, limit }); this.tail = Promise.resolve(); this.last = 0; this.bad = 0; this.until = 0; }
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
        this.cut = !(e instanceof Busy); // keine Antwort, also wohl kein Netz
        const limit = this.cut ? 3 : this.limit;
        if (this.bad >= limit) { this.until = Date.now() + this.rest * Math.min(8, this.bad - limit + 1); return null; }
        await sleep(this.cut ? 600 : this.pause * Math.min(i + 1, 3));
      }
    }
    return null;
  }
  /** Das Netz ist wieder da: gleich weitermachen. Wer uns abgewiesen hat, behält seine Pause. */
  wake() { if (this.cut) { this.cut = false; this.until = 0; this.bad = 0; } }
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
  // MusicBrainz erlaubt eine Anfrage pro Sekunde. Ist dort viel los, lehnt es jede zweite ab („gleich noch einmal“): Dranbleiben lohnt sich
  mb: new Source(1100, { tries: 7, pause: 1100, rest: 30_000, limit: 9 }),
  isrc: new Source(1100, { tries: 3, pause: 1200, rest: 30_000 }), // kommt nur dran, wenn die Suche nicht antwortet
  wd: new Source(1000, { tries: 1 }),
  it: new Source(3200, { pause: 8000 }), // Apple erlaubt rund 20 Anfragen pro Minute
  sp: new Source(400),
};

export const wakeSources = () => Object.values(lanes).forEach((l) => l.wake());

/** missing: „Gibt es nicht“ (404) ist auch eine Antwort */
async function getJson(url, missing = false) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' });
    if (res.status === 503 || res.status === 429 || res.status === 403) throw new Busy(1000 * (parseInt(res.headers.get('Retry-After'), 10) || 0));
    if (missing && res.status === 404) return {};
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

let searchSpotify = null;
/** fn(Suchtext) liefert Songs aus dem Spotify-Katalog. Gibt es nur auf dem Handy, das mit Spotify verbunden ist. */
export function useSpotify(fn) { searchSpotify = fn; }
let hint = null;
/** fn(Song) liefert aus den mitgelieferten Hinweisen (Wikidata) { y: Jahr, from: ab wann es den Interpreten gibt }, beides kann fehlen. */
export function useHints(fn) { hint = fn; }

const ask = {
  async mb(song) {
    // Nur nach Aufnahmen bis zum Spotify-Jahr fragen: Ältere sind das Einzige, was interessiert. Dazu genau diese Aufnahme, egal wie sie dort heißt.
    const until = song.s >= FIRST_YEAR ? song.s : new Date().getFullYear();
    const code = String(song.i || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const q = `(recording:"${lucene(baseTitle(song.t))}" AND artist:"${lucene(mainArtist(song.a))}" AND firstreleasedate:[${FIRST_YEAR} TO ${until}])${code ? ` OR isrc:${code}` : ''}`;
    const j = await lanes.mb.ask(() => getJson(`${MB_URL}/recording?${new URLSearchParams({ query: q, fmt: 'json', limit: '100' })}`));
    if (j) return hitsFromMusicBrainz(song, j.recordings);
    // Die Suche ist oft überlastet, das Nachschlagen einer Kennung geht dann meist noch
    if (!code) return null;
    const one = await lanes.isrc.ask(() => getJson(`${MB_URL}/isrc/${code}?${new URLSearchParams({ fmt: 'json', inc: 'artist-credits' })}`, true));
    if (!one) return null;
    // Hier gibt es nur das Datum, nicht das Album dazu. Das zählt als Stimme, aber nicht als Beleg: Später lohnt eine richtige Suche
    const hits = hitsFromMusicBrainz(song, (one.recordings || []).map((r) => ({ ...r, isrcs: [code], releases: [null, null, null] })));
    return Object.assign(hits, { part: true });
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
  const found = {};
  if (decide(song).p === 1) return decide(song); // das Jahr steht im Titel
  const { y: known, from } = (hint && (await hint(song))) || {};
  if (known) found.wd = [known];
  if (from) found.from = from;
  [found.sp, found.mb] = await Promise.all([ask.sp(song), ask.mb(song)]);
  let r = decide(song, found);
  // Wikidata selbst kostet drei Anfragen und bremst schnell: nur für die Fälle, die sonst offen blieben
  for (const key of known ? ['it'] : ['it', 'wd']) {
    if (r.st !== 'unsure') break;
    found[key] = await ask[key](song);
    r = decide(song, found);
  }
  const missing = ['mb', 'wd', 'it'].filter((k) => found[k] === null);
  if (missing.length === (known ? 2 : 3)) throw new Error('Keine Quelle erreichbar');
  return r.st === 'unsure' && (missing.length || (found.mb && found.mb.part)) ? { ...r, part: true } : r;
}

// ---------------------------------------------------------------- Warteschlange

/**
 * Prüft Songs im Hintergrund, einen nach dem anderen.
 * onResult(song, { y, st }) kommt für jeden geprüften Song, onChange() bei jedem Fortschritt.
 */
export class YearChecker {
  constructor({ onResult, onChange, check = checkSong, later = 45_000 } = {}) {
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
    this.later = later;     // so lange warten, bis Songs noch einmal drankommen, bei denen eine Quelle fehlte (ms)
    this.late = [];
    this.tries = new Map(); // Song-ID → wie oft schon nachgeholt
    this.timer = 0;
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
    this.late = this.late.filter((s) => !drop.has(s.id));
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

  /** Eine Quelle war nicht zu erreichen und das Jahr ist deshalb unsicher: später noch einmal, höchstens dreimal. */
  postpone(song) {
    const n = (this.tries.get(song.id) || 0) + 1;
    if (n > 3) return;
    this.tries.set(song.id, n);
    this.late.push(song);
    if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.add(this.late.splice(0)); }, this.later);
  }

  async work(song) {
    this.running += 1;
    try {
      const r = await this.check(song);
      this.fails = 0;
      this.known.delete(song.id);
      this.onResult(song, r);
      if (r.part) this.postpone(song);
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
