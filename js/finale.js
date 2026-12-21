// Siegerehrung: goldene Schallplatte, Treppchen, lustige Preise, Tabelle.
import * as G from './game.js?v=6';
import { $, h, icon, animate, fillDisc, snowburst, buzz, pause, plural } from './ui.js?v=6';
import { sound } from './sound.js?v=6';

const joinNames = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' und ' + names[names.length - 1]);
const seconds = (ms) => (ms ? `${(ms / 1000).toFixed(ms < 9950 ? 1 : 0).replace('.', ',')} s` : '–');

let show = 0;
export function stopFinale() { show += 1; }

/** freshCount: so viele ungespielte Karten sind in der Playlist noch übrig. */
export async function openFinale(g, freshCount) {
  const my = ++show;
  const rows = G.ranking(g);
  const winners = rows.filter((r) => r.rank === 1);
  const names = joinNames(winners.map((r) => r.name));
  const solo = g.players.length === 1;

  const gold = $('.gold-disc');
  fillDisc(gold, 'Nr. 1');
  $('#endKicker').textContent = winners.length > 1 ? 'Gleichstand' : solo ? 'Geschafft' : 'Die goldene Schallplatte geht an';
  $('#endName').textContent = names;
  const cards = plural(winners[0].cards, 'Karte', 'Karten');
  $('#endInfo').textContent = {
    goal: `${cards} in ${plural(g.round, 'Runde', 'Runden')}. Ho ho ho!`,
    empty: `Der Haufen ist leer. ${winners.length > 1 ? 'Alle vorn haben' : 'Die meisten Karten:'} ${cards}.`,
    stopped: `Partie vorzeitig beendet, Stand: ${cards}.`,
  }[g.end.reason];

  // Treppchen: 2. links, 1. in der Mitte, 3. rechts
  const top = rows.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const podium = $('#podium');
  podium.hidden = solo;
  podium.replaceChildren(...order.map((r) => h('li', { class: `p${r.rank}`, style: `--c:${r.color}`, 'aria-label': `Platz ${r.rank}: ${r.name}, ${plural(r.cards, 'Karte', 'Karten')}` },
    h('i', { text: ([...r.name][0] || '?').toUpperCase() }, r.rank === 1 && icon('hat', 'hat')), h('b', { text: r.name }), h('small', { text: plural(r.cards, 'Karte', 'Karten') }), h('span', { class: 'step', text: `${r.rank}.` }))));

  const prizes = G.awards(g);
  $('#awards').replaceChildren(...prizes.map((a) => h('li', {}, h('span', { class: 'aw-icon', 'aria-hidden': 'true', text: a.icon }),
    h('div', {}, h('b', { text: a.title }), h('span', { class: 'aw-name', style: `--c:${g.players[a.p].color}`, text: g.players[a.p].name }), h('p', { text: a.text })))));
  document.querySelectorAll('.end-h')[0].hidden = !prizes.length;

  $('#endRows').replaceChildren(...rows.map((r) => h('tr', {}, h('td', { text: `${r.rank}.` }), h('td', { text: r.name }), h('td', { text: r.cards }), h('td', { text: r.turns ? `${r.hits}/${r.turns}` : '–' }), h('td', { text: seconds(r.avgMs) }))));

  const need = G.minSongs(g.players.length);
  const spent = G.spentIds(g).length;
  const can = freshCount >= need;
  $('#btnFresh').disabled = !can;
  $('#freshInfo').textContent = can ? `Ohne die ${spent} gespielten, noch ${freshCount} übrig` : `Nur noch ${freshCount} ungespielte Karten übrig, das reicht nicht`;
  $('#screen-end').scrollTop = 0;

  // Auftritt
  const steps = [...podium.children];
  steps.forEach((s) => { s.style.opacity = 0; });
  buzz([40, 60, 40, 60, 120]);
  sound('finale');
  animate(gold, [{ transform: 'translateY(-120vh) rotate(-540deg) scale(1.4)' }, { transform: 'translateY(0) rotate(0deg) scale(1)' }], { duration: 900, easing: 'cubic-bezier(.2,1.1,.4,1)', fill: 'none' });
  await pause(750);
  if (my !== show) return;
  snowburst(gold, 90);
  // Erst Platz 3, dann 2, dann 1
  for (const s of steps.slice().sort((a, b) => Number(b.className.slice(1)) - Number(a.className.slice(1)))) {
    animate(s, [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    await pause(260);
    if (my !== show) return;
  }
  for (let i = 0; i < 3; i++) {
    await pause(700);
    if (my !== show) return;
    snowburst(i % 2 ? $('#endName') : podium, 50);
  }
}
