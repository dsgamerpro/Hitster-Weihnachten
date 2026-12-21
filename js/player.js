// Wiedergabe über Spotify: entweder direkt im Browser (Web Playback SDK) oder auf einem anderen Gerät.
//
// Ansichten (view): idle, loading, tap (Handy verlangt einen Tipp), playing, paused, ended, error
import * as sp from './spotify.js?v=2';
import { sleep } from './common.js?v=2';

class PlaybackError extends Error {
  constructor(message, { devices = false } = {}) { super(message); this.devices = devices; }
}

export class Player {
  /** settings: { device, startMode }, onView(view), onError(text, { devices, song }), onNotice(text) */
  constructor({ settings, saveSettings, onView, onError, onNotice }) {
    Object.assign(this, { settings, saveSettings, onView, onError, onNotice });
    this.view = 'idle';
    this.target = null;       // { type: 'sdk' | 'remote', id, name }
    this.sdkDeviceId = null;
    this.song = null;         // { id, d }
    this.hasPlayed = false;
    this.activeTrackId = null;
    this.previousTrackId = null;
    this.lastState = null;
    this.ignoreUntil = 0;
    this.token = 0;
    this.pollTimer = 0;
    this.watchTimer = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.song && this.target) this.poll();
    });
  }

  setView(v) {
    if (this.view === v) return;
    this.view = v;
    this.onView(v);
  }

  /** Browser-Player starten, damit der erste Song ohne Wartezeit losgeht. */
  warmUp() {
    if (!sp.isLoggedIn() || (this.settings.device && this.settings.device !== 'browser')) return;
    this.startSdk().catch(() => {});
  }

  /** In jedem Tipp aufrufen: Handys erlauben Ton nur nach einer Berührung. */
  unlock() { sp.activateSdkElement(); }

  startSdk() {
    return sp.initSdk({
      name: 'Merry Hits',
      onState: (s) => { if (this.target && this.target.type === 'sdk' && this.song && s) this.applyState(normalizeSdk(s)); },
      onAutoplayFailed: () => { if (this.song && this.target && this.target.type === 'sdk') this.setView('tap'); },
    }).then((id) => { this.sdkDeviceId = id; return id; });
  }

  async getDevices() {
    const r = await sp.api('/me/player/devices');
    return ((r && r.devices) || []).filter((d) => d.id);
  }

  async resolveTarget() {
    const pref = this.settings.device;
    if (!pref || pref === 'browser') {
      try {
        const id = await this.startSdk();
        return { type: 'sdk', id, name: 'Dieses Handy' };
      } catch (e) {
        const list = await this.getDevices().catch(() => []);
        const d = list.find((x) => x.is_active && x.id !== this.sdkDeviceId) || list.find((x) => !x.is_restricted && x.id !== this.sdkDeviceId);
        if (d) {
          this.onNotice(`Spiele auf „${d.name}“`);
          return { type: 'remote', id: d.id, name: d.name };
        }
        throw new PlaybackError(`${e.message} Öffne die Spotify-App und wähl sie unter „Gerät wählen“ aus.`, { devices: true });
      }
    }
    const list = await this.getDevices();
    const d = list.find((x) => x.id === pref.id) || list.find((x) => x.name === pref.name);
    if (!d) throw new PlaybackError(`„${pref.name}“ ist gerade nicht erreichbar. Öffne Spotify auf dem Gerät oder wähl ein anderes.`, { devices: true });
    if (d.id !== pref.id) { this.settings.device = { id: d.id, name: d.name }; this.saveSettings(); }
    return { type: 'remote', id: d.id, name: d.name };
  }

  async playTrack(target, trackId, posMs) {
    for (let i = 0; ; i++) {
      try {
        await sp.api('/me/player/play', {
          method: 'PUT',
          query: { device_id: target.id },
          body: { uris: ['spotify:track:' + trackId], position_ms: Math.max(0, Math.floor(posMs)) },
        });
        return;
      } catch (e) {
        // Ein frisch gestarteter Browser-Player ist bei Spotify manchmal erst nach einer Sekunde bekannt.
        if (e.status === 404 && i < 2) { await sleep(1200); continue; }
        throw e;
      }
    }
  }

  /** Song von Anfang an (oder an einer zufälligen Stelle) abspielen. */
  async play(song) {
    const token = ++this.token;
    this.previousTrackId = this.activeTrackId;
    this.song = song;
    this.startMs = this.settings.startMode === 'random' && song.d > 45000 ? Math.floor(song.d * (0.15 + Math.random() * 0.45)) : 0;
    this.hasPlayed = false;
    this.activeTrackId = null;
    this.lastState = null;
    this.stopPolling();
    this.setView('loading');
    try {
      const target = await this.resolveTarget();
      if (token !== this.token) return;
      this.target = target;
      await this.playTrack(target, song.id, this.startMs);
      if (token !== this.token) return;
      this.poll();
      this.armWatch();
    } catch (e) {
      if (token === this.token) this.fail(e);
    }
  }

  fail(e) {
    this.stopPolling();
    clearTimeout(this.watchTimer);
    const own = e instanceof PlaybackError;
    this.setView('error');
    this.onError(own ? e.message : sp.explainError(e), {
      devices: (own && e.devices) || e.status === 404,
      song: !own && e.status !== 401, // liegt es vielleicht am Song? Dann darf man eine andere Karte nehmen
    });
  }

  /** Läuft nach ein paar Sekunden noch nichts, braucht das Handy einen Tipp (Autoplay-Sperre). */
  armWatch(ms = 6000) {
    clearTimeout(this.watchTimer);
    this.watchTimer = setTimeout(() => {
      if (!this.song || this.hasPlayed || this.view === 'error') return;
      if (this.target && this.target.type === 'sdk') this.setView('tap');
      else this.fail(new PlaybackError(`Spotify startet nicht auf „${this.target ? this.target.name : 'dem Gerät'}“. Ist Spotify dort geöffnet?`, { devices: true }));
    }, ms);
  }

  async readState() {
    const stopped = (extra) => ({ playing: false, position: this.lastState ? this.lastState.position : 0, duration: 0, trackId: null, ...extra });
    if (this.target.type === 'sdk' && sp.sdkPlayer) {
      const s = await sp.sdkPlayer.getCurrentState();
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
    // Nachzügler vom vorherigen Song
    if (!this.hasPlayed && st.trackId && st.trackId === this.previousTrackId && st.trackId !== this.song.id) return;
    this.lastState = st;
    if (performance.now() < this.ignoreUntil) return;
    if (st.playing) {
      if (!this.hasPlayed) {
        this.hasPlayed = true;
        this.activeTrackId = st.trackId;
        clearTimeout(this.watchTimer);
      } else if (this.activeTrackId && st.trackId && st.trackId !== this.activeTrackId) {
        // Spotify ist von selbst zum nächsten Song gesprungen
        this.ended();
        return;
      }
      this.setView('playing');
    } else if (this.hasPlayed && this.view === 'playing') {
      const atEnd = st.position === 0 || (st.duration && st.position >= st.duration - 1500);
      if (atEnd) this.ended(); else this.setView('paused');
    }
  }

  /** Song zu Ende: einfach nochmal von vorn, die Runde läuft ja noch. */
  ended() {
    this.setView('ended');
    this.restart();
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
    let interval = this.target && this.target.type === 'sdk' ? 1000 : 2000;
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

  async pause() {
    if (!this.target) return;
    this.ignoreUntil = performance.now() + 1800;
    if (this.lastState) this.lastState = { ...this.lastState, position: this.position() * 1000, playing: false };
    this.setView('paused');
    await this.sendPause();
  }

  async sendPause() {
    const target = this.target;
    try {
      if (target.type === 'sdk' && sp.sdkPlayer) await sp.sdkPlayer.pause();
      else await sp.api('/me/player/pause', { method: 'PUT', query: { device_id: target.id } });
    } catch (e) {
      if (e.status && e.status !== 403 && this.song) this.fail(e);
    }
  }

  async resume() {
    if (!this.song) return;
    if (!this.target) { this.play(this.song); return; }
    this.ignoreUntil = performance.now() + 1800;
    this.setView('playing');
    if (this.lastState) this.lastState = { ...this.lastState, playing: true, at: performance.now() };
    try {
      if (this.target.type === 'sdk' && sp.sdkPlayer && (await sp.sdkPlayer.getCurrentState())) await sp.sdkPlayer.resume();
      else if (this.target.type === 'sdk') await this.playTrack(this.target, this.song.id, this.lastState ? this.lastState.position : this.startMs);
      else await sp.api('/me/player/play', { method: 'PUT', query: { device_id: this.target.id } });
      if (!this.hasPlayed) this.armWatch();
      this.poll();
    } catch (e) {
      if (e.status !== 403) this.fail(e);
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
    else if (this.view === 'error') this.play(this.song);
    else this.resume();
  }

  /** Song merken, ohne ihn zu starten (nach einem Neuladen der Seite). */
  cue(song) {
    this.token += 1;
    this.stopPolling();
    this.song = song;
    this.startMs = 0;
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
    if (this.activeTrackId) this.previousTrackId = this.activeTrackId;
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
