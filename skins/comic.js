// Sprechblase wie im Comic, für alle Designs mit css/comic.css: „Bäm!“ bei richtig, „Ups!“ bei falsch.
// Sie erscheint nur dort, wo neben der Zeitleiste Platz ist, und verdeckt nie eine Karte.
function shout({ layer, space }, row, words, cls) {
  const gap = space(row).find((g) => g.h > 104);
  if (!gap) return; // viele Karten, kein Platz: dann lieber gar nicht
  const points = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; const d = i % 2 ? 37 : 47 + (i % 4 ? 0 : 3); return `${(50 + Math.cos(a) * d).toFixed(1)},${(50 + Math.sin(a) * d * 0.82).toFixed(1)}`; }).join(' ');
  layer(`shout ${cls}`, `<b style="left:${innerWidth - 86}px;top:${Math.round(gap.top + Math.min(gap.h / 2, 70))}px"><svg viewBox="0 0 100 100"><polygon points="${points}"/></svg><span>${words[Math.floor(Math.random() * words.length)]}</span></b>`, 1300);
}
export const shouts = (good, oops) => ({
  right(kit, row) { shout(kit, row, good, 'good'); },
  wrong(kit, row) { shout(kit, row, oops, 'oops'); },
});
