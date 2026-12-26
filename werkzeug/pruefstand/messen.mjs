// Prüfstand: Wie oft trifft die Prüfung (decide in js/years.js) das richtige Jahr? Aufruf über ../pruefen.sh
//
// songs.txt: Songs, deren Jahr feststeht (jahr|titel|interpret). messwerte.json: was die Quellen dazu geantwortet haben,
// als s das Jahr, das ein Streamingdienst nennt, als list das Jahr, das ohne Entscheidung von Hand in der Jahresliste stünde. So lässt sich jede Änderung an den Regeln ohne Internet messen.
import { decide } from './js/years.js';

const found = JSON.parse(read('pruefstand/messwerte.json'));
const songs = read('pruefstand/songs.txt').split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [y, t, a] = l.split('|'); return { y: Number(y), t, a }; });
const verbose = typeof arguments !== 'undefined' && arguments[0] === 'alle';
const pc = (n, of) => `${n} (${Math.round((n / of) * 1000) / 10} %)`;

function run(name, answer, quiet = false) {
  const c = { n: 0, exact: 0, near: 0, wrong: 0, open: 0 };
  const bad = [];
  for (const o of songs) {
    const r = answer(o);
    if (!r) continue;
    c.n += 1;
    const off = Math.abs((r.y || 0) - o.y);
    if (r.st === 'unsure') c.open += 1;
    else if (!off) c.exact += 1;
    else if (off === 1) c.near += 1;
    else c.wrong += 1;
    if (!quiet && r.st !== 'unsure' && (off > 1 || (verbose && off))) bad.push(`   ${o.t} / ${o.a}: soll ${o.y}, ist ${r.y}`);
  }
  print(`${name}: ${c.n} Songs, sicher und genau ${pc(c.exact, c.n)}, ein Jahr daneben ${pc(c.near, c.n)}, sicher aber falsch ${pc(c.wrong, c.n)}, unsicher ${pc(c.open, c.n)}`);
  bad.forEach((l) => print(l));
  return c;
}

const song = (o) => { const m = found[`${o.t}|${o.a}`]; return m && { t: o.t, a: o.a, ...m.song }; };
const check = (keys) => (o) => { const m = found[`${o.t}|${o.a}`]; return m && decide(song(o), Object.fromEntries(keys.concat('from').map((k) => [k, m[k]]))); };
const listed = (o) => { const m = found[`${o.t}|${o.a}`]; return m && m.list && { y: m.list, st: 'ok' }; };

run('Nur Spotify-Jahr, ohne Prüfung', (o) => { const s = song(o); return s && s.s && { y: s.s, st: 'ok' }; }, true);
run('Jahresliste', listed);
const all = run('Prüfung im Netz', check(['mb', 'wd', 'it']));
run('  ohne MusicBrainz', check(['wd', 'it']));
run('  ohne Wikidata', check(['mb', 'it']));
run('  ohne Apple', check(['mb', 'wd']));
// Alle Songs hier sind von Hand entschieden, die App kennt sie also sicher. Gemessen wird, wie es ohne diese Hilfe ausginge
const app = run('Unbekannte Songs in der App (Liste, sonst Prüfung)', (o) => found[`${o.t}|${o.a}`] && (listed(o) || check(['mb', 'wd', 'it'])(o)));
print(all.wrong > all.n * 0.01 || app.wrong > app.n * 0.01 ? 'NICHT BESTANDEN: zu viele Jahre sind sicher, aber falsch' : 'BESTANDEN');
