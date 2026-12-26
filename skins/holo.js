// Holo-Folie, für alle Designs mit foil: Sie schimmert beim Kippen des Handys und unter dem Finger (app.css, „.foil“).
const TILT_KEY = 'merryhits.kippen';

/** iPhones fragen vor dem ersten Mal nach. Wer ablehnt, wird erst wieder gefragt, wenn er das Design neu wählt. */
export function askTilt(again = false) {
  const D = window.DeviceOrientationEvent;
  if (!D || typeof D.requestPermission !== 'function' || (!again && localStorage.getItem(TILT_KEY) === 'nein')) return;
  D.requestPermission().then((answer) => localStorage.setItem(TILT_KEY, answer === 'granted' ? 'ja' : 'nein')).catch(() => { /* dann schimmert sie von selbst */ });
}

/** Gehört in wake des Designs: läuft, solange es an ist. Liefert die Funktion zum Aufräumen. */
export function shimmer() {
  const foils = document.querySelectorAll('.foil');
  let want = 0;
  let due = 0;
  const show = () => { due = 0; foils.forEach((f) => f.style.setProperty('--tilt', want.toFixed(2))); };
  const set = (v) => { want = Math.max(-1, Math.min(1, v)); if (!due) due = requestAnimationFrame(show); };
  const tilt = (e) => { if (e.gamma !== null) set(e.gamma / 32); };
  const move = (e) => set((e.clientX / innerWidth) * 2 - 1);
  // Der Sensor meldet sich 60-mal in der Sekunde. Er läuft nur, wo die Folie zu sehen ist (js/ui.js meldet „lebendig“)
  const listen = (on) => {
    window[on ? 'addEventListener' : 'removeEventListener']('deviceorientation', tilt);
    window[on ? 'addEventListener' : 'removeEventListener']('pointermove', move);
  };
  const mood = (e) => listen(e.detail);
  document.addEventListener('lebendig', mood);
  listen(['menu', 'end', 'skins'].includes(document.body.dataset.screen));
  return () => { document.removeEventListener('lebendig', mood); listen(false); cancelAnimationFrame(due); want = 0; show(); };
}

/** Handy gedreht: Hintergrund neu zeichnen, wenn er an der Bildschirmgröße hängt. Liefert die Funktion zum Aufräumen. */
export function redraw(back) {
  let wide = innerWidth;
  const turn = () => { if (Math.abs(innerWidth - wide) < 8) return; wide = innerWidth; back(document.querySelector('#dekoBack')); };
  window.addEventListener('resize', turn);
  return () => window.removeEventListener('resize', turn);
}
