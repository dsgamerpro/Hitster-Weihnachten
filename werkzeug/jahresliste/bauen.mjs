// Baut aus den abgeholten Daten die Jahresliste der App. Aufruf über ../pruefen.sh
//   jahre       data/jahre.txt: Songs, deren Jahr feststeht
//   hinweise    data/hinweise.txt: Songs, zu denen Wikidata ein Jahr nennt, das noch niemand bestätigt hat
//   automatisch dasselbe ohne die von Hand entschiedenen, zum Messen
//   pruefliste  Einträge, zu denen 5-frueher.py gezielt nach einer älteren Fassung sucht
import { fullKey, parseBook } from './js/yearbook.js';
import { norm, baseTitle, mainArtist, bareArtist, isOtherVersion } from './js/years.js';

const load = (f) => { try { return JSON.parse(read(`jahresliste/daten/${f}`)); } catch { return {}; } };
const songs = load('wd.json');        // Schritt 1: Songs aus Wikidata
const groups = load('rg.json');       // Schritt 2: dieselben Singles und Alben bei MusicBrainz
const recordings = load('rec2.json'); // Schritt 3: die Aufnahmen dazu
const artists = load('wer.json');     // Schritt 4: Geburts- und Gründungsjahre
const earlier = load('frueher.json'); // Schritt 5: Fassungen, die bis zu drei Jahre älter sind
const muchEarlier = load('frueher-weit.json'); // und solche, die noch älter sind

const mode = arguments[0];
const yearOf = (d) => { const y = Number(String(d || '').slice(0, 4)); return y > 1900 && y < 2027 ? y : null; };
const min = (list) => { const l = list.filter(Boolean); return l.length ? Math.min(...l) : null; };
const artistKey = (name) => bareArtist(mainArtist(name));
// Fassungen mit eigenem Jahr („Elke (live)“) nur unter ihrem ganzen Titel, sonst bekäme das Original ihr Jahr
const titleKeys = (list) => new Set(list.flatMap((t) => (isOtherVersion(t) ? [norm(t)] : [norm(baseTitle(t)), norm(t)])).filter(Boolean));
const lateGroup = (g) => (g.s || []).some((k) => /compilation|live|remix|mix/i.test(k));
const otherTake = (x) => x.v || /live|remix|demo|mix|instrumental|acoustic|re-?record|karaoke/i.test(x.x) || isOtherVersion(x.t);

// Ab wann kann es den Interpreten geben? Personen ab 6 Jahren (Kinderstars), Gruppen ab dem Jahr vor der Gründung
const from = new Map();
for (const w of Object.values(artists)) {
  const y = min([w.P569.length ? min(w.P569.map(yearOf)) + 6 : null, w.P571.length ? min(w.P571.map(yearOf)) - 1 : null]);
  for (const n of w.n) {
    const k = artistKey(n);
    if (k) from.set(k, y && (!from.has(k) || from.get(k)) ? Math.min(y, from.get(k) || 9999) : 0);
  }
}

const book = new Map();  // Schlüssel -> { y, clash }
const hints = new Map(); // Schlüssel -> Jahr
const checklist = [];

const put = (k, y) => {
  const old = book.get(k);
  if (!old) book.set(k, { y });
  else if (old.y !== y) old.clash = [...(old.clash || [old.y]), y];
};

for (const [id, song] of Object.entries(songs)) {
  const single = min((song.P577 || []).map(yearOf)); // Jahr laut Wikidata
  if (!single || !song.t || !song.a) continue;
  const titles = titleKeys(song.t);
  const credited = new Set(song.a.map(artistKey).filter(Boolean));
  const names = new Set(); // nur wer auch bei MusicBrainz dabeisteht: Wikidata nennt manchmal Cover-Interpreten mit
  const allTitles = [...song.t];
  let mbSingle = null; let mbTake = null; let takeCount = 0; let known = false; let anyGroup = false;

  for (const g of song.P436 || []) {
    const r = groups[g];
    if (!r) continue;
    anyGroup = true;
    const who = [...new Set(r.a.map(artistKey))].filter((x) => credited.has(x));
    if (!who.length) continue;
    who.forEach((x) => names.add(x));
    const title = [r.t, ...r.t.split(/\s+\/\s+|\s*;\s*/)].find((p) => titles.has(norm(baseTitle(p))) || titles.has(norm(p)));
    if (!title || lateGroup(r)) continue;
    allTitles.push(title);
    mbSingle = min([mbSingle, yearOf(r.d)]);
    if (!recordings[g] || !recordings[g].length) continue;
    known = true;
    const years = new Map();
    for (const x of recordings[g]) {
      if (otherTake(x) || !(titles.has(norm(baseTitle(x.t))) || titles.has(norm(x.t)))) continue;
      for (const [y, [n, original]] of Object.entries(x.y)) if (original) years.set(Number(y), (years.get(Number(y)) || 0) + n);
    }
    const first = [...years].sort((a, b) => a[0] - b[0])[0];
    if (first && (!mbTake || first[0] < mbTake)) [mbTake, takeCount] = first;
  }

  // Alben, auf denen der Song ist: Kam das Album vor der Single, zählt das Album
  let album = null; let mbAlbum = null;
  for (const [, d, g] of song.alb || []) {
    const r = g && groups[g];
    if (r && (r.p !== 'Album' || lateGroup(r))) continue;
    const y = yearOf(d);
    if (!y || single - y > 3) continue;
    album = min([album, y]);
    if (!r || !yearOf(r.d) || !r.a.some((x) => credited.has(artistKey(x)))) continue;
    if (single - yearOf(r.d) <= 3) mbAlbum = min([mbAlbum, yearOf(r.d)]);
    r.a.map(artistKey).filter((x) => credited.has(x)).forEach((x) => names.add(x));
  }

  // Die Aufnahme selbst weiß es besser als die Zuordnung zum Album: Manche Songs kamen erst in einer Neuauflage dazu
  const older = earlier[id] || [];
  if (mbTake && single === mbSingle && mbTake === mbSingle && takeCount >= 2 && ((album && album < mbTake) || (mbAlbum && mbAlbum < mbTake)) && !older.some(([y, n]) => y < mbTake && n >= 2)) { album = null; mbAlbum = null; }
  // Gezielte Suche: Gibt es denselben Song schon ein, zwei Jahre früher? Dann war das Album vor der Single da
  for (const [y, n] of older) if (n >= 2 && single - y <= 3 && (!mbTake || y < mbTake)) { mbTake = y; takeCount = n; known = true; }

  // Aufnehmen, wenn beide Datenbanken dasselbe früheste Jahr nennen
  const wikidata = [single, album]; const musicbrainz = [mbSingle, mbTake, mbAlbum];
  const lowest = min([...wikidata, ...musicbrainz]);
  let y = null;
  if (wikidata.includes(lowest) && musicbrainz.includes(lowest)) y = lowest;
  else if (mbSingle === single && mbTake && single - mbTake <= 3 && takeCount >= 2) y = mbTake;

  // Dieselbe Band hatte denselben Song schon viel früher: Dann ist hier eine Live-Single oder Neuaufnahme gemeint. Nur als Hinweis
  const original = !song.t.some(isOtherVersion) && (muchEarlier[id] || []).find(([, n]) => n >= 3);
  if (original && mode !== 'pruefliste') y = null;

  if (y && names.size) {
    const credits = [...(song.P436 || []), ...(song.alb || []).map((x) => x[2])].flatMap((g) => (groups[g] ? groups[g].a : []));
    checklist.push([id, song.t[0], credits.find((x) => names.has(artistKey(x))) || song.a[0], y]);
    for (const a of names) if (!(from.get(a) && y < from.get(a))) for (const t of titleKeys(allTitles)) put(`${a}|${t}`, y);
  }
  const hint = original ? original[0] : y && names.size ? y : min([single, album === single - 1 ? album : null]);
  for (const a of anyGroup && names.size ? names : credited) {
    if (from.get(a) && hint < from.get(a) + 4) continue;
    for (const t of titleKeys(allTitles)) { const k = `${a}|${t}`; if (!hints.has(k) || hint < hints.get(k)) hints.set(k, hint); }
  }
}

// Zwei Songs mit gleichem Namen vom selben Interpreten: nur als Hinweis
for (const [k, v] of book) if (v.clash) { hints.set(k, Math.min(...v.clash)); book.delete(k); }

// Dazu kommen bestätigte Hinweise (nur wo die Datenbanken nichts Sicheres haben), Karneval und von Hand Entschiedenes. Die letzten beiden gehen vor
if (mode !== 'automatisch') {
  for (const [k, y] of parseBook(read('jahresliste/bestaetigt.txt'))) if (!book.has(k)) book.set(k, { y });
  for (const file of ['karneval.txt', 'entschieden.txt']) {
    for (const line of read(`jahresliste/${file}`).split('\n')) {
      if (!line || line[0] === '#') continue;
      const [y, titles, names] = line.split('|'); // „-“ statt Jahr streicht den Eintrag
      const all = file === 'karneval.txt' ? titles.split(' ~ ').filter((t) => !isOtherVersion(t)) : [titles];
      for (const t of all) {
        for (const a of names.split(' ~ ')) {
          const k = fullKey({ t, a });
          if (y === '-') { book.delete(k); hints.delete(k); } else book.set(k, { y: Number(y) });
        }
      }
    }
  }
}

// Kölner Lieder, die nur eine Quelle kennt: als Hinweis, wo es sonst noch gar nichts gibt
for (const line of read('jahresliste/karneval-hinweise.txt').split('\n')) {
  if (!line || line[0] === '#') continue;
  const [y, titles, names] = line.split('|');
  for (const t of titles.split(' ~ ').filter((x) => !isOtherVersion(x))) for (const a of names.split(' ~ ')) { const k = fullKey({ t, a }); if (!hints.has(k)) hints.set(k, Number(y)); }
}

const write = (map, extra = () => '') => {
  const by = new Map();
  for (const [k, y] of map) {
    const i = k.indexOf('|');
    const a = k.slice(0, i);
    if (!by.has(a)) by.set(a, []);
    by.get(a).push(`${k.slice(i + 1)}=${y}`);
  }
  for (const a of [...by.keys()].sort()) print(`${a}${extra(a)}\t${by.get(a).sort().join('\t')}`);
};
if (mode === 'pruefliste') checklist.forEach((x) => print(x.join('\t')));
else if (mode === 'jahre' || mode === 'automatisch') write([...book].map(([k, v]) => [k, v.y]));
else if (mode === 'hinweise') write([...hints].filter(([k]) => !book.has(k)), (a) => (from.get(a) ? `~${from.get(a)}` : ''));
