// Wiedergabe über Spotify: direkt hier in Safari oder Chrome (Web Playback SDK), auf Wunsch auf einem Lautsprecher.
//
// Grundsatz: Der Song läuft im Player dieser Seite, nie über die Spotify-App auf dem Handy. Die legt ein
// iPhone nach jeder Pause schlafen, dann müsste man sie bei jedem Song wecken.
//
// War die Seite im Hintergrund (App-Wechsel, Bildschirmsperre), kennt Spotify ihren Player oft nicht mehr.
// Sicher hilft nur eine frisch geladene Seite. Das erledigt onRenew: Seite neu laden, Partie geht dort weiter.
//
// Ansichten (view): idle, loading, tap (Handy verlangt einen Tipp), playing, paused, ended, error
import * as sp from './spotify.js?v=16';
import { sleep } from './common.js?v=16';

const AWAY = 2500; // ms im Hintergrund, ab denen der Player als verloren gilt

class PlaybackError extends Error {
  constructor(message, { devices = false } = {}) { super(message); this.devices = devices; }
}

export class Player {
  /**
   * settings: { device, startMode }, onView(view), onError(text, { devices, song }), onNotice(text)
   * onStale(): Player verloren, die Seite sollte bei Gelegenheit neu laden
   * onRenew(posMs, force): Seite sofort neu laden und bei posMs weitermachen. Liefert false, wenn das gerade nicht geht.
   */
  constructor({ settings, saveSettings, onView, onError, onNotice, onStale, onRenew }) {
    Object.assign(this, { settings, saveSettings, onView, onError, onNotice, onStale, onRenew });
    this.view = 'idle';
    this.target = null;       // { type: 'sdk' | 'remote', id, name }
    this.song = null;         // { id, d }
    this.stale = false;       // Player dieser Seite vermutlich verloren
    this.hasPlayed = false;
    this.playedAt = 0;
    this.activeTrackId = null;
    this.oldTrackId = null;
    this.lastState = null;
    this.ignoreUntil = 0;
    this.token = 0;
    this.pollTimer = 0;
    this.watchTimer = 0;
    this.hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') { this.hiddenAt = Date.now(); sp.note('Seite im Hintergrund'); return; }
      const away = this.hiddenAt ? Date.now() - this.hiddenAt : 0;
      this.hiddenAt = 0;
      this.comeBack(away);
    });
    window.addEventListener('pageshow', (e) => { if (e.persisted) this.comeBack(Infinity); });
  }

  setView(v) {
    if (this.view === v) return;
    this.view = v;
    sp.note(v === 'playing' && this.target ? `Ansicht: playing (${this.target.name})` : `Ansicht: ${v}`);
    this.onView(v);
  }

  get playsHere() { return !this.settings.device || this.settings.device === 'browser'; }

  /** Seite wieder im Vordergrund. Läuft der Song noch, ist alles gut, sonst ist der Player verloren. */
  async comeBack(away) {
    sp.note(`Seite wieder da nach ${Math.round(away / 1000)} s`);
    if (away >= AWAY && this.playsHere && sp.isLoggedIn()) {
      const s = this.song && this.target ? await sp.sdkState() : null;
      if (!s || s.paused) { this.stale = true; this.onStale(); return; }
    }
    if (this.song && this.target) this.poll();
  }

  /** Browser-Player starten, damit der erste Song ohne Wartezeit losgeht. */
  warmUp() {
    if (sp.isLoggedIn() && this.playsHere) this.startSdk().catch(() => {});
  }

  /** In jedem Tipp aufrufen: Handys erlauben Ton nur nach einer Berührung. */
  unlock() { if (this.playsHere) sp.activateSdkElement(); }

  startSdk() {
    return sp.initSdk({
      onState: (s) => { if (this.target && this.target.type === 'sdk' && this.song && s) this.applyState(normalizeSdk(s)); },
      onAutoplayFailed: () => { if (this.song && this.target && this.target.type === 'sdk') this.setView('tap'); },
    });
  }

  /** Andere Geräte als dieses hier. Handys fehlen absichtlich: Ihre Spotify-App schläft nach jeder Pause ein. */
  async getDevices(phones = false) {
    const r = await sp.api('/me/player/devices');
    return ((r && r.devices) || []).filter((d) => d.id && d.id !== sp.sdkId && d.name !== sp.PLAYER_NAME && (phones || d.type !== 'Smartphone'));
  }

  async resolveTarget() {
    if (this.playsHere) {
      try {
        return { type: 'sdk', id: await this.startSdk(), name: 'Dieses Handy' };
      } catch (e) {
        if (e.lost) throw e;
        // Dieser Browser kann es gar nicht: ein anderes Gerät nehmen, falls gerade eines läuft
        const list = await this.getDevices(true).catch(() => []);
        const d = list.find((x) => x.is_active) || list.find((x) => !x.is_restricted);
        if (!d) throw new PlaybackError(e.message, { devices: true });
        this.onNotice(`Spiele auf „${d.name}“`);
        return { type: 'remote', id: d.id, name: d.name };
      }
    }
    const pref = this.settings.device;
    const list = await this.getDevices();
    const d = list.find((x) => x.id === pref.id) || list.find((x) => x.name === pref.name);
    if (!d) throw new PlaybackError(`„${pref.name}“ ist gerade nicht erreichbar. Wähl „Dieses Handy“ oder ein anderes Gerät.`, { devices: true });
    if (d.id !== pref.id) { this.settings.device = { id: d.id, name: d.name }; this.saveSettings(); }
    return { type: 'remote', id: d.id, name: d.name };
  }

  async playTrack(target, trackId, posMs) {
    const token = this.token;
    for (let i = 0; ; i++) {
      try {
        await sp.api('/me/player/play', {
          method: 'PUT',
          query: { device_id: target.id },
          body: { uris: ['spotify:track:' + trackId], position_ms: Math.max(0, Math.floor(posMs)) },
        });
        return;
      } catch (e) {
        // Ein frisch gestarteter Player ist bei Spotify manchmal erst nach ein, zwei Sekunden bekannt.
        if (e.status !== 404 || i >= 3) throw e;
        await sleep(1000);
        if (token !== this.token) return;
        if (target.type === 'sdk') target.id = sp.sdkId || target.id;
      }
    }
  }

  /** Song von Anfang an (oder an einer zufälligen Stelle) abspielen. from: ab dieser Stelle weiterspielen (ms) */
  async play(song, from = 0) {
    const token = ++this.token;
    if (this.activeTrackId) this.oldTrackId = this.activeTrackId;
    this.song = song;
    this.startMs = this.settings.startMode === 'random' && song.d > 45000 ? Math.floor(song.d * (0.15 + Math.random() * 0.45)) : 0;
    this.hasPlayed = false;
    this.activeTrackId = null;
    this.lastState = null;
    this.stopPolling();
    clearTimeout(this.watchTimer);
    sp.note('Neuer Song');
    this.setView('loading');
    if (this.stale && this.playsHere) {
      if (await this.onRenew(from, true) || token !== this.token) return;
    }
    try {
      const target = await this.resolveTarget();
      if (token !== this.token) return;
      this.target = target;
      await this.playTrack(target, song.id, from || this.startMs);
      if (token !== this.token) return;
      this.poll();
      this.armWatch();
    } catch (e) {
      if (token === this.token) this.fail(e, from);
    }
  }

  async fail(e, from = 0) {
    const token = this.token;
    this.stopPolling();
    clearTimeout(this.watchTimer);
    sp.note(`Fehler: ${e.status || ''} ${e.message}`);
    // Spotify kennt den Player dieser Seite nicht: frisch laden, dann genau hier weiter
    if (this.playsHere && (e.status === 404 || e.lost)) {
      this.setView('loading');
      if (await this.onRenew(from)) return;
      if (token !== this.token) return;
    }
    const own = e instanceof PlaybackError;
    this.setView('error');
    this.onError(own ? e.message : sp.explainError(e), {
      devices: !this.playsHere || !!(own && e.devices),
      song: !own && e.status !== 401 && !e.lost, // liegt es vielleicht am Song? Dann darf man eine andere Karte nehmen
    });
  }

  /** „Nochmal versuchen“ nach einem Fehler. */
  async retry() {
    const { song } = this;
    if (!song) return;
    this.setView('loading');
    if (this.playsHere && (this.stale || sp.sdkProblem) && (await this.onRenew(0, true))) return;
    if (this.song === song) this.play(song);
  }

  /** Läuft nach ein paar Sekunden noch nichts, braucht das Handy einen Tipp (Autoplay-Sperre). */
  armWatch(ms = 6000) {
    clearTimeout(this.watchTimer);
    this.watchTimer = setTimeout(() => {
      if (!this.song || this.hasPlayed || this.view === 'error') return;
      if (this.target && this.target.type === 'sdk') this.setView('tap');
      else this.fail(new PlaybackError(`Spotify startet nicht auf „${this.target ? this.target.name : 'dem Gerät'}“. Wähl „Dieses Handy“ oder ein anderes Gerät.`, { devices: true }));
    }, ms);
  }

  async readState() {
    const stopped = (extra) => ({ playing: false, position: this.lastState ? this.lastState.position : 0, duration: 0, trackId: null, ...extra });
    if (this.target.type === 'sdk') {
      const s = await sp.sdkState();
      return s ? normalizeSdk(s) : stopped();
    }
    const s = await sp.api('/me/player');
    if (!s) return stopped();
    if (s.device && s.device.id && s.device.id !== this.target.id) return stopped({ position: s.progress_ms || 0 });
    return {
      playing: !!s.is_playing,
      position: s.progress_ms || 0,
      duration: (s.item && s.item.duration_ms) || 0,
      trackId: (s.item && s.item.id) || null,
    };
  }

  applyState(st) {
    st.at = performance.now();
    if (!this.song) return;
    // Spotify meldet nach dem Start manchmal noch kurz den vorherigen Song
    if (!this.hasPlayed && st.trackId && st.trackId === this.oldTrackId && st.trackId !== this.song.id) return;
    this.lastState = st;
    if (st.at < this.ignoreUntil) return;
    if (st.playing) {
      if (!this.hasPlayed) {
        this.hasPlayed = true;
        this.playedAt = st.at;
        this.activeTrackId = st.trackId;
        clearTimeout(this.watchTimer);
      } else if (this.activeTrackId && st.trackId && st.trackId !== this.activeTrackId) {
        if (st.trackId !== this.song.id && st.at - this.playedAt > 10000) {
          this.pause('ended'); // unser Song ist vorbei, Spotify spielt von selbst etwas anderes
          return;
        }
        this.activeTrackId = st.trackId; // eben war es noch ein fremder Song, jetzt ist unserer da
      }
      this.setView('playing');
    } else if (this.hasPlayed && this.view === 'playing') {
      const atEnd = st.position === 0 || (st.duration && st.position >= st.duration - 1500);
      // Gleich nach dem Start wieder still: Das Handy hat den Ton gesperrt, bis jemand tippt
      if (atEnd && st.at - this.playedAt < 4000) { this.hasPlayed = false; this.setView('tap'); } else this.setView(atEnd ? 'ended' : 'paused');
    }
  }

  stopPolling() { clearTimeout(this.pollTimer); }
  async poll() {
    clearTimeout(this.pollTimer);
    if (!this.song || !this.target) return;
    const token = this.token;
    try {
      const st = await this.readState();
      if (token !== this.token) return;
      if (st) this.applyState(st);
    } catch (e) {
      if (token !== this.token) return;
      if (e.status === 401 && !sp.isLoggedIn()) { this.fail(e); return; }
    }
    // Der Player auf diesem Handy meldet Änderungen selbst. Läuft der Song erst einmal, reicht seltenes Nachsehen.
    const steady = this.hasPlayed && performance.now() - this.playedAt > 8000;
    let interval = this.target && this.target.type === 'sdk' ? (steady ? 2500 : 1000) : steady ? 3000 : 2000;
    if (this.view !== 'playing' && this.view !== 'loading') interval = 4000;
    if (document.visibilityState !== 'visible') interval = 6000;
    clearTimeout(this.pollTimer);
    this.pollTimer = setTimeout(() => this.poll(), interval);
  }

  /** Aktuelle Stelle im Song in Sekunden. */
  position() {
    const s = this.lastState;
    if (!s) return 0;
    return (s.position + (this.view === 'playing' && s.playing ? performance.now() - s.at : 0)) / 1000;
  }

  async pause(nextView = 'paused') {
    if (!this.target) return;
    this.ignoreUntil = performance.now() + 1800;
    if (this.lastState) this.lastState = { ...this.lastState, position: this.position() * 1000, playing: false };
    this.setView(nextView);
    await this.sendPause();
  }

  async sendPause() {
    const target = this.target;
    try {
      if (target.type === 'sdk') await sp.sdkPlayer.pause();
      else await sp.api('/me/player/pause', { method: 'PUT', query: { device_id: target.id } });
    } catch (e) {
      if (e.status && e.status !== 403 && this.song) this.fail(e);
    }
  }

  async resume() {
    if (!this.song) return;
    const from = this.lastState ? this.lastState.position : this.resumeMs || 0;
    if (!this.target) { this.play(this.song, from); return; }
    const token = this.token;
    this.ignoreUntil = performance.now() + 1800;
    this.setView('playing');
    if (this.lastState) this.lastState = { ...this.lastState, playing: true, at: performance.now() };
    try {
      if (this.target.type === 'sdk') {
        if (await sp.sdkState()) {
          await sp.sdkPlayer.resume();
          await sleep(1500);
          if (token !== this.token || this.view !== 'playing') return;
          const now = await sp.sdkState();
          if (token !== this.token || this.view !== 'playing') return;
          if (!now || now.paused) await this.playTrack(this.target, this.song.id, from); // Player hat den Befehl verschluckt
        } else await this.playTrack(this.target, this.song.id, from);
      } else await sp.api('/me/player/play', { method: 'PUT', query: { device_id: this.target.id } });
      if (token !== this.token) return;
      if (!this.hasPlayed) this.armWatch();
      this.poll();
    } catch (e) {
      if (token === this.token && e.status !== 403) this.fail(e, from);
    }
  }

  /** Von vorn, ohne die Karte zu wechseln. */
  async restart() {
    if (!this.song) return;
    if (!this.target) { this.play(this.song); return; }
    const token = this.token;
    this.ignoreUntil = performance.now() + 1800;
    this.setView('playing');
    this.lastState = { playing: true, position: this.startMs, duration: 0, trackId: this.activeTrackId, at: performance.now() };
    try {
      await this.playTrack(this.target, this.song.id, this.startMs);
      if (token === this.token) this.poll();
    } catch (e) {
      if (token === this.token) this.fail(e);
    }
  }

  /** Tipp auf die Schallplatte. */
  toggle() {
    this.unlock();
    if (!this.song || this.view === 'loading') return;
    if (this.view === 'playing') this.pause();
    else if (this.view === 'error') this.retry();
    else if (this.view === 'ended') this.restart();
    else this.resume();
  }

  /** Song merken, ohne ihn zu starten (nach einem Neuladen der Seite). from: hier geht es weiter (ms) */
  cue(song, from = 0) {
    this.token += 1;
    this.stopPolling();
    this.song = song;
    this.startMs = 0;
    this.resumeMs = from;
    this.target = null;
    this.hasPlayed = false;
    this.lastState = null;
    this.setView('tap');
  }

  /** Musik aus, Karte weg. */
  stop() {
    this.token += 1;
    this.stopPolling();
    clearTimeout(this.watchTimer);
    const running = this.song && this.target && ['playing', 'loading', 'tap'].includes(this.view);
    if (this.activeTrackId) this.oldTrackId = this.activeTrackId;
    this.song = null;
    this.lastState = null;
    this.setView('idle');
    if (running) this.sendPause();
  }
}

function normalizeSdk(s) {
  const tr = s.track_window && s.track_window.current_track;
  return { playing: !s.paused, position: s.position || 0, duration: s.duration || 0, trackId: tr ? tr.id : null };
}
