// Siegerehrung: goldene Schallplatte, Treppchen, lustige Preise, Tabelle.
import * as G from './game.js?v=17';
import { $, h, icon, animate, fillDisc, burst, fx, buzz, pause, plural } from './ui.js?v=17';
import { sound } from './sound.js?v=17';
import { t, onSkin } from './skin.js?v=17';
import { faceEl } from './faces.js?v=17';

const joinNames = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' und ' + names[names.length - 1]);
const seconds = (ms) => (ms ? `${(ms / 1000).toFixed(ms < 9950 ? 1 : 0).replace('.', ',')} s` : '–');

let show = 0;
export function stopFinale() { show += 1; shown = null; }

let shown = null; // [Partie, …], damit die Texte beim Designwechsel mitgehen
onSkin(() => { if (shown) draw(...shown); });

/**
 * Siegerehrung zeigen. Ergebnis: true, wenn sie bis zum Schluss gelaufen ist.
 * freshCount: so viele ungespielte Karten sind in der Playlist noch übrig. host: Name des Gastgebers, wenn dieses Handy nur Gast ist
 */
export function openFinale(g, freshCount, { host = '' } = {}) {
  shown = [g, freshCount, host];
  draw(...shown);
  $('#screen-end').scrollTop = 0;
  return enter(++show);
}

function draw(g, freshCount, host) {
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
    goal: t('end.goal', cards, plural(g.round, 'Runde', 'Runden')),
    empty: `${t('end.empty')} ${winners.length > 1 ? 'Alle vorn haben' : 'Die meisten Karten:'} ${cards}.`,
    stopped: `Partie vorzeitig beendet, Stand: ${cards}.`,
  }[g.end.reason];

  // Treppchen: 2. links, 1. in der Mitte, 3. rechts
  const top = rows.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const podium = $('#podium');
  podium.hidden = solo;
  podium.replaceChildren(...order.map((r) => h('li', { class: `p${r.rank}`, style: `--c:${r.color}`, 'aria-label': `Platz ${r.rank}: ${r.name}, ${plural(r.cards, 'Karte', 'Karten')}` },
    h('span', { class: 'pod-face' }, faceEl(r.face, r.name), r.rank === 1 && icon('crown', 'hat')), h('b', { text: r.name }), h('small', { text: plural(r.cards, 'Karte', 'Karten') }), h('span', { class: 'step', text: `${r.rank}.` }))));

  const prizes = G.awards(g);
  $('#awards').replaceChildren(...prizes.map((a) => {
    const say = t(`awards.${a.key}`);
    return h('li', {}, h('span', { class: 'aw-icon', 'aria-hidden': 'true', text: say.icon }),
      h('div', {}, h('b', { text: say.title }), h('span', { class: 'aw-name', style: `--c:${g.players[a.p].color}`, text: g.players[a.p].name }), h('p', { text: say.text(a.d) })));
  }));
  document.querySelectorAll('.end-h')[0].hidden = !prizes.length;

  $('#endRows').replaceChildren(...rows.map((r) => h('tr', {}, h('td', { text: `${r.rank}.` }), h('td', { text: r.name }), h('td', { text: r.cards }), h('td', { text: r.turns ? `${r.hits}/${r.turns}` : '–' }), h('td', { text: seconds(r.avgMs) }))));

  $('#btnAgain').hidden = $('#btnFresh').hidden = !!host;
  $('#endWait').hidden = !host;
  $('#endWait').textContent = host ? `Bleib dabei: Startet ${host} die nächste Runde, geht es hier von selbst weiter.` : '';
  $('#homeText').textContent = host ? 'Zurück in den Raum' : 'Zum Hauptmenü';
  const need = G.minSongs(g.players.length);
  const spent = G.spentIds(g).length;
  const can = freshCount >= need;
  $('#btnFresh').disabled = !can;
  $('#freshInfo').textContent = can ? `Ohne die ${spent} gespielten, noch ${freshCount} übrig` : `Nur noch ${freshCount} ungespielte Karten übrig, das reicht nicht`;
}

/** Auftritt: Platte fliegt herein, dann das Treppchen von hinten nach vorn */
async function enter(my) {
  const gold = $('.gold-disc');
  const podium = $('#podium');
  const steps = [...podium.children];
  steps.forEach((s) => { s.style.opacity = 0; });
  buzz([40, 60, 40, 60, 120]);
  sound('finale');
  fx('finale', gold);
  animate(gold, [{ transform: 'translateY(-120vh) rotate(-540deg) scale(1.4)' }, { transform: 'translateY(0) rotate(0deg) scale(1)' }], { duration: 900, easing: 'cubic-bezier(.2,1.1,.4,1)', fill: 'none' });
  await pause(750);
  if (my !== show) return false;
  burst(gold, 90);
  // Erst Platz 3, dann 2, dann 1
  for (const s of steps.slice().sort((a, b) => Number(b.className.slice(1)) - Number(a.className.slice(1)))) {
    animate(s, [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    await pause(260);
    if (my !== show) return false;
  }
  for (let i = 0; i < 3; i++) {
    await pause(700);
    if (my !== show) return false;
    burst(i % 2 ? $('#endName') : podium, 50);
  }
  await pause(900);
  return my === show;
}
