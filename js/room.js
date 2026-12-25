// Raumcode zeigen: auf jedem Handy, nicht nur beim Gastgeber. So kommt jederzeit wieder rein, wer rausgeflogen ist.
import { APP_NAME } from './config.js?v=15';
import { qrSvg } from './qr.js?v=15';
import { redirectUri } from './spotify.js?v=15';
import { $, h, icon, toast, openSheet } from './ui.js?v=15';

/** Lesbar in zwei Gruppen: „ABC DEF“ */
export const nice = (code) => (code ? `${code.slice(0, 3)} ${code.slice(3)}` : '');
export const roomLink = (code) => `${redirectUri()}#spiel=${code}`;

export async function shareRoom(code) {
  const data = { title: APP_NAME, text: `Spiel mit! Code: ${nice(code)}`, url: roomLink(code) };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    await navigator.clipboard.writeText(data.url);
    toast('Link kopiert');
  } catch (e) { if (e.name !== 'AbortError') toast('Teilen klappt hier nicht. Nehmt den QR-Code.'); }
}

/** Kleine Karte mit dem Code. Ein Tipp zeigt ihn groß mit QR-Code. */
export function drawRoomCode(box, code) {
  if (box.dataset.code === code) return;
  box.dataset.code = code;
  box.replaceChildren(h('button', { class: 'code-row', type: 'button', 'aria-label': `Code ${nice(code)} groß zeigen`, onclick: () => showRoomCode(code) },
    icon('phones'), h('span', {}, h('small', { text: 'Code dieser Runde' }), h('b', { class: 'code', text: nice(code) })), h('em', { text: 'QR zeigen' })));
}

/** Fenster mit QR-Code, Code und „Link teilen“ */
export function showRoomCode(code) {
  $('#bigQr').innerHTML = qrSvg(roomLink(code));
  $('#bigCode').textContent = nice(code);
  $('#bigShare').onclick = () => shareRoom(code);
  openSheet('sheet-room');
}
