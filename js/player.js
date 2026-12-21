// Wiedergabe über Spotify: entweder direkt im Browser (Web Playback SDK) oder auf einem anderen Gerät.
//
// Wichtigste Regel: Während einer Partie hört die Musik nie auf. Ein iPhone legt die Spotify-App kurz nach
// einer Pause schlafen, danach ist sie für uns unerreichbar. Deshalb läuft zwischen zwei Songs der alte als
// Hintergrundmusik weiter (bed), bis der neue startet.
//
// Zustände (mode): idle, loading, tap (Handy verlangt einen Tipp), playing, paused, ended, error
// Das Spiel fragt view ab: Hintergrundmusik zählt dort als idle.
import * as sp from './spotify.js?v=4';
import { sleep } from './common.js?v=4';

const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

class PlaybackError extends Error {
  constructor(message, { devices = false, openApp = false, detail = '' } = {}) { super(message); Object.assign(this, { devices, openApp, detail }); }
}

export class Player {
  /**
   * settings: { device, startMode, way }; way 'app': auf diesem iPhone klappt es über die Spotify-App
   * onView(view), onError(text, { devices, song, openApp, detail, bed }), onNotice(text), onMusic(mode)
   */
  constructor({ settings, saveSettings, onView, onError, onNotice, onMusic }) {
    Object.assign(this, { settings, saveSettings, onView, onError, onNotice, onMusic });
    this.mode = 'idle';
    this.bed = false;         // die Musik läuft nur im Hintergrund, es wird gerade nicht geraten
    this.target = null;       // { type: 'sdk' | 'remote', id, name }
    this.standIn = null;      // { id, name }: spielt statt des Browser-Players, meist die Spotify-App auf diesem Handy
    this.askedForApp = false; // „Öffne Spotify“ steht da: beim nächsten Versuch auf die App warten
    this.browserOnly = false; // einmal ohne Spotify-App versuchen
    this.looping = '';        // Gerät, das wir auf „Song wiederholen“ gestellt haben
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
      sp.note(document.visibilityState === 'visible' ? 'Seite im Vordergrund' : 'Seite im Hintergrund');
      if (document.visibilityState !== 'visible') return;
      if (this.mode === 'error' && this.askedForApp && this.song) this.play(this.song, { bed: this.bed }); // zurück aus der Spotify-App
      else if (this.song && this.target) this.poll();
      else this.warmUp();
    });
  }

  get view() { return this.bed ? 'idle' : this.mode; }

  setView(v) {
    if (this.mode === v) return;
    this.mode = v;
    sp.note(`${this.bed ? 'Hintergrund' : 'Song'}: ${v}${v === 'playing' && this.target ? ` (${this.target.name})` : ''}`);
    this.onMusic(v);
    if (!this.bed) this.onView(v);
  }

  get playsHere() { return !this.settings.device || this.settings.device === 'browser'; }

  /**
   * Browser-Player bereithalten, damit der erste Song ohne Wartezeit losgeht.
   * Lag die Seite im Hintergrund, kennt Spotify den Player oft nicht mehr: dann gleich neu anmelden.
   */
  async warmUp() {
    if (!sp.isLoggedIn() || !this.playsHere || this.standIn || (IOS && this.settings.way === 'app')) return;
    const token = this.token;
    try {
      const known = sp.sdkId;
      const id = await this.startSdk();
      if (!known) return;
      const listed = (await this.getDevices()).some((d) => d.id === id);
      if (!listed && token === this.token && !this.song) await sp.reconnectSdk();
    } catch { /* wird beim Abspielen gemeldet */ }
  }

  /**
   * In jedem Tipp aufrufen: Handys erlauben Ton nur nach einer Berührung.
   * Nicht, wenn die Spotify-App spielt: Safari würde ihr sonst den Ton wegnehmen und sie damit anhalten.
   */
  unlock() {
    if (!this.playsHere || this.standIn) return;
    sp.activateSdkElement();
    if (this.bed && this.mode === 'tap') this.resume();
  }

  startSdk() {
    return sp.initSdk({
      onState: (s) => { if (this.target && this.target.type === 'sdk' && this.song && s) this.applyState(normalizeSdk(s)); },
      onAutoplayFailed: () => { if (this.song && this.target && this.target.type === 'sdk') this.setView('tap'); },
    });
  }

  async getDevices() {
    const r = await sp.api('/me/player/devices');
    return ((r && r.devices) || []).filter((d) => d.id);
  }

  /** Song starten, wo immer es geht. Setzt this.target. alive() sagt, ob er noch gewünscht ist. */
  async begin(trackId, posMs, alive) {
    if (!this.playsHere) { await this.playChosen(trackId, posMs, alive); return; }
    const asked = this.askedForApp;
    const appWay = IOS && this.settings.way === 'app';
    const skipApp = this.browserOnly;
    this.askedForApp = false;
    this.browserOnly = false;
    // Auf dem iPhone ist die Spotify-App der bessere Weg, sobald sie wach ist
    if (!skipApp && (this.standIn || asked || IOS)) {
      for (let i = asked ? 8 : 1; i > 0; i--) {
        if (await this.playElsewhere(trackId, posMs, alive, asked)) return;
        if (!alive()) { this.askedForApp = this.askedForApp || asked; return; }
        if (i > 1) await sleep(1000); // die App meldet sich nach dem Öffnen oft erst nach ein paar Sekunden
      }
      this.standIn = null;
      if (asked || appWay) await this.needApp(asked ? 'Die Spotify-App ist noch nicht zu finden.' : 'Die Spotify-App schläft gerade.');
    }
    try {
      await this.playHere(trackId, posMs, alive);
      if (this.settings.way) { delete this.settings.way; this.saveSettings(); }
    } catch (e) {
      // Nur wenn es am Browser-Player liegt, hilft ein anderes Gerät
      if (!(e instanceof sp.SpotifyError) || (e.status && e.status !== 404)) throw e;
      if (e.account) throw new PlaybackError(e.message, { devices: true });
      if (!alive() || (await this.playElsewhere(trackId, posMs, alive, true)) || !alive()) return;
      await this.needApp(e.status ? 'Auf diesem Gerät braucht die Musik die Spotify-App.' : e.message, e.status && `${e.status} ${e.message}`);
    }
  }

  /** In den Einstellungen gewähltes Gerät. */
  async playChosen(trackId, posMs, alive) {
    const pref = this.settings.device;
    const phone = pref.type ? pref.type === 'Smartphone' : /phone|handy|galaxy|pixel/i.test(pref.name);
    const asked = this.askedForApp;
    this.askedForApp = false;
    let d;
    for (let i = asked ? 8 : 1; i > 0 && !d; i--) {
      const list = await this.getDevices();
      if (!alive()) { this.askedForApp = this.askedForApp || asked; return; }
      d = list.find((x) => x.id === pref.id) || list.find((x) => x.name === pref.name);
      if (!d && i > 1) await sleep(1000);
    }
    if (d && d.id !== pref.id) { this.settings.device = { ...pref, id: d.id }; this.saveSettings(); }
    try {
      if (d) { await this.playOn(d, trackId, posMs); return; }
    } catch (e) { if (e.status !== 404) throw e; }
    if (!alive()) return;
    if (phone) await this.needApp(`Spotify auf „${pref.name}“ schläft gerade.`);
    throw new PlaybackError(`„${pref.name}“ ist gerade nicht erreichbar. Öffne Spotify auf dem Gerät oder wähl ein anderes.`, { devices: true });
  }

  /** Ohne die Spotify-App geht es nicht weiter: einmal öffnen lassen. */
  async needApp(why, tech = '') {
    const names = (await this.getDevices().catch(() => [])).map((d) => d.name).join(', ');
    this.askedForApp = true;
    throw new PlaybackError(why, { devices: true, openApp: true, detail: [tech, sp.sdkProblem, `Geräte: ${names || 'keine'}`].filter(Boolean).join(' · ') });
  }

  playOn(d, trackId, posMs) {
    this.target = { type: 'remote', id: d.id, name: d.name };
    return this.playTrack(this.target, trackId, posMs);
  }

  /** Über die Spotify-App spielen: bevorzugt ein Handy, mit any auch jedes andere aktive Gerät. */
  async playElsewhere(trackId, posMs, alive, any = false) {
    const list = (await this.getDevices().catch(() => [])).filter((d) => d.id !== sp.sdkId && d.name !== sp.PLAYER_NAME && !d.is_restricted);
    const phones = list.filter((d) => d.type === 'Smartphone');
    const d = (this.standIn && (list.find((x) => x.id === this.standIn.id) || this.standIn)) // die Liste hinkt manchmal hinterher
      || phones.find((x) => x.is_active) || phones[0] || (any && list.find((x) => x.is_active));
    if (!d || !alive()) return false;
    const before = this.target;
    try { await this.playOn(d, trackId, posMs); } catch (e) { this.target = before; if (e.status === 404) return false; throw e; }
    if (!this.standIn) {
      this.standIn = { id: d.id, name: d.name };
      sp.dropSdk();
      if (IOS && this.settings.way !== 'app' && d.type === 'Smartphone') { this.settings.way = 'app'; this.saveSettings(); }
    }
    return true;
  }

  /** Einmal ohne die Spotify-App probieren. Direkt im Tipp aufrufen. */
  tryBrowser() {
    this.standIn = null;
    this.askedForApp = false;
    this.browserOnly = true;
    this.unlock();
    if (this.song) this.play(this.song, { bed: this.bed });
  }

  forgetWay() {
    this.standIn = null;
    this.askedForApp = false;
    delete this.settings.way;
  }

  /**
   * Auf diesem Handy abspielen. „404 Device not found“ heißt: Spotify kennt den Browser-Player noch nicht
   * oder nicht mehr. Dann erst kurz warten, danach neu anmelden, zuletzt einen ganz neuen Player anlegen.
   */
  async playHere(trackId, posMs, alive) {
    const revive = async (opts) => {
      this.onNotice('Spotify wird neu verbunden …');
      const id = await sp.reconnectSdk(opts);
      await this.untilListed(3000);
      await sp.makeActive(id).catch(() => { /* der nächste Abspielversuch entscheidet */ });
      await sleep(600);
    };
    const steps = [null, () => this.untilListed(2000), () => revive(), () => revive({ fresh: true })];
    let unknown = null; // die 404-Antwort
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (step) {
        // Es dauert jetzt etwas: ehrlich „lädt“ zeigen und danach neu auf den Ton warten
        this.hasPlayed = false;
        this.setView('loading');
        try { await step(); } catch { continue; } // Neuverbinden misslungen: gleich zum nächsten Schritt
        if (!alive()) return;
      }
      let id;
      try { id = await this.startSdk(); } catch (e) {
        if (e.final || !(e instanceof sp.SpotifyError) || e.status) throw e;
        unknown = unknown || e;
        i = Math.max(i, steps.length - 2); // meldet sich gar nicht: gleich einen neuen Player anlegen
        continue;
      }
      if (!alive()) return;
      this.target = { type: 'sdk', id, name: 'Dieses Handy' };
      try {
        await this.sendPlay(id, trackId, posMs);
        return;
      } catch (e) {
        if (e.status !== 404) throw e;
        unknown = e;
      }
      if (!alive()) return;
    }
    throw unknown;
  }

  /** Warten, bis Spotify den Browser-Player in der Geräteliste führt (oder die Zeit um ist). */
  async untilListed(ms) {
    const end = performance.now() + ms;
    do {
      await sleep(600);
      const list = await this.getDevices().catch(() => []);
      if (list.some((d) => d.id === sp.sdkId)) return;
    } while (performance.now() < end);
  }

  sendPlay(deviceId, trackId, posMs) {
    return sp.api('/me/player/play', {
      method: 'PUT',
      query: { device_id: deviceId },
      body: { uris: ['spotify:track:' + trackId], position_ms: Math.max(0, Math.floor(posMs)) },
    });
  }

  async playTrack(target, trackId, posMs) {
    for (let i = 0; ; i++) {
      try {
        await this.sendPlay(target.id, trackId, posMs);
        return;
      } catch (e) {
        // Lautsprecher und Handys brauchen manchmal einen Moment zum Aufwachen.
        if (e.status === 404 && i < 2) { await sleep(1200); continue; }
        throw e;
      }
    }
  }

  /** Song von Anfang an (oder an einer zufälligen Stelle) abspielen. bed: nur als Hintergrundmusik */
  async play(song, { bed = false } = {}) {
    const token = ++this.token;
    this.previousTrackId = this.activeTrackId || (this.song && this.song.id) || this.previousTrackId;
    this.song = song;
    this.bed = bed;
    this.mode = 'idle'; // „lädt“ auch dann melden, wenn die Hintergrundmusik schon lädt
    sp.note(bed ? 'Hintergrundmusik starten' : 'Neuer Song');
    this.startMs = !bed && this.settings.startMode === 'random' && song.d > 45000 ? Math.floor(song.d * (0.15 + Math.random() * 0.45)) : 0;
    this.hasPlayed = false;
    this.activeTrackId = null;
    this.lastState = null;
    this.stopPolling();
    this.setView('loading');
    try {
      await this.begin(song.id, this.startMs, () => token === this.token);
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
    sp.note(`Fehler: ${e.status || ''} ${e.message}`);
    this.setView('error');
    this.onError(own ? e.message : sp.explainError(e), {
      devices: (own && e.devices) || e.status === 404,
      bed: this.bed,
      openApp: !!(own && e.openApp),
      detail: own ? e.detail : '',
      song: !own && e.status !== 401, // liegt es vielleicht am Song? Dann darf man eine andere Karte nehmen
    });
  }

  /** Läuft nach ein paar Sekunden noch nichts, braucht das Handy einen Tipp (Autoplay-Sperre). */
  armWatch(ms = 6000) {
    clearTimeout(this.watchTimer);
    this.watchTimer = setTimeout(() => {
      if (!this.song || this.hasPlayed || this.mode === 'error') return;
      if (this.target && this.target.type === 'sdk') this.setView('tap');
      else this.needApp(`Spotify startet nicht auf „${this.target ? this.target.name : 'dem Gerät'}“.`).catch((e) => { if (this.song && !this.hasPlayed) this.fail(e); });
    }, ms);
  }

  async readState() {
    const stopped = (extra) => ({ playing: false, position: this.lastState ? this.lastState.position : 0, duration: 0, trackId: null, ...extra });
    if (this.target.type === 'sdk' && sp.sdkPlayer) {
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
    // Nachzügler vom vorherigen Song
    if (!this.hasPlayed && st.trackId && st.trackId === this.previousTrackId && st.trackId !== this.song.id) return;
    this.lastState = st;
    if (performance.now() < this.ignoreUntil) return;
    if (st.playing) {
      if (!this.hasPlayed) {
        this.hasPlayed = true;
        this.activeTrackId = st.trackId;
        clearTimeout(this.watchTimer);
        this.loop();
      } else if (this.activeTrackId && st.trackId && st.trackId !== this.activeTrackId) {
        // Spotify ist von selbst zum nächsten Song gesprungen
        this.ended();
        return;
      }
      this.setView('playing');
    } else if (this.hasPlayed && this.mode === 'playing') {
      const atEnd = st.position === 0 || (st.duration && st.position >= st.duration - 1500);
      if (atEnd) this.ended(); else this.setView('paused');
    }
  }

  /** Spotify soll den Song wiederholen: So reißt die Musik auch bei langem Überlegen nie ab. */
  loop() {
    const { id } = this.target;
    if (this.looping === id) return;
    this.looping = id;
    sp.api('/me/player/repeat', { method: 'PUT', query: { state: 'track', device_id: id } }).catch(() => { this.looping = ''; });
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
    if (this.bed || (this.mode !== 'playing' && this.mode !== 'loading')) interval = 4000;
    if (document.visibilityState !== 'visible') interval = 6000;
    clearTimeout(this.pollTimer);
    this.pollTimer = setTimeout(() => this.poll(), interval);
  }

  /** Aktuelle Stelle im Song in Sekunden. */
  position() {
    const s = this.lastState;
    if (!s) return 0;
    return (s.position + (this.mode === 'playing' && s.playing ? performance.now() - s.at : 0)) / 1000;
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
      if (target.type === 'sdk') { if (sp.sdkId) await sp.sdkPlayer.pause(); }
      else await sp.api('/me/player/pause', { method: 'PUT', query: { device_id: target.id } });
    } catch (e) {
      if (e.status && e.status !== 403 && this.song) this.fail(e);
    }
  }

  async resume() {
    if (!this.song) return;
    if (!this.target) { this.play(this.song, { bed: this.bed }); return; }
    this.ignoreUntil = performance.now() + 1800;
    this.setView('playing');
    if (this.lastState) this.lastState = { ...this.lastState, playing: true, at: performance.now() };
    const token = this.token;
    const alive = () => token === this.token;
    const from = this.lastState ? this.lastState.position : this.startMs;
    try {
      if (this.target.type !== 'sdk') await sp.api('/me/player/play', { method: 'PUT', query: { device_id: this.target.id } });
      else if (sp.sdkId && (await sp.sdkState())) {
        await sp.sdkPlayer.resume();
        // Nach dem Aufwachen des Handys nimmt der Player den Befehl an, spielt aber nicht: dann neu starten
        await sleep(1500);
        if (!alive() || this.mode !== 'playing') return;
        const now = await sp.sdkState();
        if (alive() && this.mode === 'playing' && (!now || now.paused)) await this.playHere(this.song.id, from, alive);
      } else await this.playHere(this.song.id, from, alive);
      if (!alive()) return;
      if (!this.hasPlayed) this.armWatch();
      this.poll();
    } catch (e) {
      if (alive() && e.status !== 403) this.lost(e);
    }
  }

  /** Von vorn, ohne die Karte zu wechseln. */
  async restart() {
    if (!this.song) return;
    if (!this.target) { this.play(this.song, { bed: this.bed }); return; }
    const token = this.token;
    this.ignoreUntil = performance.now() + 1800;
    this.setView('playing');
    this.lastState = { playing: true, position: this.startMs, duration: 0, trackId: this.activeTrackId, at: performance.now() };
    try {
      if (this.target.type === 'sdk') await this.playHere(this.song.id, this.startMs, () => token === this.token);
      else await this.playTrack(this.target, this.song.id, this.startMs);
      if (token !== this.token) return;
      if (!this.hasPlayed) this.armWatch();
      this.poll();
    } catch (e) {
      if (token === this.token) this.lost(e);
    }
  }

  /** Gerät mitten im Song verschwunden: Song neu starten, dabei greifen alle Auswege. */
  lost(e) {
    if (e.status === 404 || (e instanceof sp.SpotifyError && !e.status)) this.play(this.song, { bed: this.bed });
    else this.fail(e);
  }

  /** Tipp auf die Schallplatte. */
  toggle() {
    this.unlock();
    if (!this.song || this.mode === 'loading') return;
    if (this.mode === 'playing') this.pause();
    else if (this.mode === 'error') this.play(this.song, { bed: this.bed });
    else this.resume();
  }

  /** Song merken, ohne ihn zu starten (nach einem Neuladen der Seite). */
  cue(song) {
    this.token += 1;
    this.bed = false;
    this.stopPolling();
    this.song = song;
    this.startMs = 0;
    this.target = null;
    this.hasPlayed = false;
    this.lastState = null;
    this.setView('tap');
  }

  /** Runde vorbei: Der Song läuft als Hintergrundmusik weiter, bis der nächste startet. */
  release() {
    if (!this.song || this.bed) return;
    const { mode } = this;
    this.bed = true;
    this.onView('idle');
    if (mode === 'paused') this.resume();
    else if (mode === 'error') this.song = null; // die Musik davor läuft gegebenenfalls einfach weiter
  }

  /** Hintergrundmusik für eine Partie, falls noch nichts läuft. song darf jeder kennen. */
  ensureMusic(song) {
    if (this.song && this.bed && ['loading', 'playing', 'ended', 'tap'].includes(this.mode)) return;
    this.play(song, { bed: true });
  }

  /** Musik aus: Die Partie wird verlassen. */
  stop() {
    this.token += 1;
    this.stopPolling();
    clearTimeout(this.watchTimer);
    const running = this.target && this.mode !== 'idle' && this.mode !== 'paused' && this.mode !== 'error';
    this.previousTrackId = this.activeTrackId || this.previousTrackId;
    this.song = null;
    this.bed = false;
    this.askedForApp = false;
    this.lastState = null;
    this.setView('idle');
    if (running) this.sendPause();
    this.target = null;
    if (this.looping) sp.api('/me/player/repeat', { method: 'PUT', query: { state: 'off', device_id: this.looping } }).catch(() => {});
    this.looping = '';
  }
}

function normalizeSdk(s) {
  const tr = s.track_window && s.track_window.current_track;
  return { playing: !s.paused, position: s.position || 0, duration: s.duration || 0, trackId: tr ? tr.id : null };
}
