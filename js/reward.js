// Belohnung: Manche Designs gibt es erst, wenn an diesem Handy jemand eine Partie gewonnen hat (lock im Design).
//
// Freigespielt wird sofort am Ende der Partie, gefeiert erst nach der Siegerehrung. Wer vorher weitertippt oder die App
// schließt, sieht die Feier beim nächsten Mal im Hauptmenü. Danach steht das Design in den Einstellungen zur Auswahl.
import * as G from './game.js?v=9';
import { $, buzz, burst, animate, pause, calm, toast } from './ui.js?v=9';
import { SKINS, isLocked, setFree, unseen, useSkin, keepSkin } from './skin.js?v=9';
import { sound } from './sound.js?v=9';

const GOLD = ['#ffd978', '#f2b93b', '#fff4cf', '#a35cff', '#d5b3ff', '#c98a1c'];

/**
 * Partie zu Ende: Hat jemand an diesem Handy gewonnen?
 * dev: Kennung dieses Handys beim Spiel mit mehreren Handys. Ohne sie wandert ein Handy im Kreis, dann zählt jeder Sieg.
 */
export function claim(g, dev = '') {
  const won = G.champions(g).filter((i) => !dev || g.players[i].dev === dev);
  if (!won.length) return;
  for (const s of SKINS.filter(isLocked)) {
    setFree(s.id, { who: won.map((i) => g.players[i].name).join(' und '), seen: false });
    if (!calm()) new Image().src = s.lock.moving; // bis zur Feier ist das große Bild da
  }
}

let party = null; // gerade gefeiertes Design

/** Feier zeigen, falls eine aussteht. isGuest(): Spielt dieses Handy gerade bei jemandem mit? Dann zeigt es solange dessen Design. */
export async function celebrate(isGuest = () => false) {
  const box = $('#reveal');
  const news = unseen();
  if (!news || document.querySelector('dialog[open]')) return;
  const { skin, who } = news;
  party = { id: skin.id, label: skin.label, isGuest };

  // Zwei Bilder übereinander: Das bewegte ist groß und kommt erst dazu, wenn es ganz da ist
  const pic = $('.reveal-luna', box);
  const [still, moving] = pic.children;
  still.src = skin.lock.still;
  still.hidden = false;
  moving.hidden = true;
  $('#revealTitle').textContent = skin.label;
  $('#revealText').textContent = `${who ? `${who} hat gewonnen!` : 'Gewonnen!'} Zur Belohnung gibt es ein neues Design mit eigenen Bildern und Klängen, dazu ein neues Profilbild.`;
  $('#revealGo').textContent = isGuest() ? 'Nach der Runde anziehen' : 'Gleich anziehen';
  box.classList.remove('open');
  box.showModal();
  sound('unlock');

  // Erst ein Schattenriss, der wackelt, dann geht das Licht an
  const shake = animate(pic, [0, -2, 2, -3, 3, -4, 4, 0].map((r, i) => ({ transform: `scale(${0.8 + i * 0.012}) rotate(${r}deg)` })), { duration: 1150, easing: 'ease-in', fill: 'none' });
  await Promise.race([shake, pause(1300)]);
  if (!box.open) return;
  box.classList.add('open');
  buzz([60, 40, 60, 40, 200]);
  if (!calm()) {
    moving.onload = () => { if (box.open) { moving.hidden = false; still.hidden = true; } };
    moving.src = skin.lock.moving;
  }
  animate(pic, [{ transform: 'scale(0.88)' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 620, fill: 'none' });
  burst(pic, 80, GOLD);
  await pause(420);
  if (box.open) burst(pic, 60, GOLD);
}

export function initReward() {
  const box = $('#reveal');
  let go = false;
  $('#revealGo').addEventListener('click', () => { go = true; box.close(); });
  $('#revealLater').addEventListener('click', () => box.close());
  box.addEventListener('close', () => {
    const { id, label, isGuest } = party;
    setFree(id, { seen: true }); // erst jetzt: Wer die App mitten in der Feier schließt, sieht sie noch einmal
    const wear = go;
    go = false;
    $('.reveal-luna', box).lastElementChild.removeAttribute('src'); // das bewegte Bild nicht weiterlaufen lassen
    if (!wear) { toast('Du findest das neue Design unter Einstellungen → Design.'); return; }
    if (isGuest()) { keepSkin(id); toast('Nach dieser Runde trägst du das neue Design.'); return; }
    useSkin(id);
    sound('start');
    toast(`${label} ist jetzt dein Design.`);
  });
}
