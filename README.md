# Merry Hits – Mama & Papa Edition 🎄

Ein weihnachtliches Musikspiel für ein einziges Handy: Päckchen auspacken, Song hören, Erscheinungsjahr schätzen und in die eigene Zeitleiste einsortieren. Das Handy wandert im Kreis, gedruckte Karten braucht es nicht. Frohe Weihnachten!

Die Musik kommt von **Spotify (Premium)**, die Songs aus deinen eigenen Playlists.

**App:** https://dsgamerpro.github.io/Hitster-Weihnachten/

## So spielt ihr

1. **Musikauswahl:** Playlist-Link einfügen oder aus den eigenen Playlists wählen. Die App merkt sich alle Playlists, ein Tipp wechselt zwischen ihnen.
2. **Spiel starten:** Mitspieler eintragen (1 bis 10), Reihenfolge festlegen oder auslosen, Ziel (2 bis 50 Karten) und auf Wunsch ein Zeitlimit wählen.
3. **Päckchen aussuchen:** Ziehen legt ein Päckchen zur Seite, Antippen packt es aus. Die Platte landet auf dem Plattenspieler, der Song läuft.
4. **Einsortieren:** Den Song zwischen die eigenen Karten ziehen oder auf die Lücke tippen. Die Musik läuft dabei weiter. Ein Tipp auf die Schallplatte hält sie an.
5. **Auflösung:** Richtig einsortierte Karten bleiben liegen. Wer zuerst das Ziel erreicht, gewinnt.

Am Ende gibt es eine Siegerehrung mit Statistik. Danach: nochmal mit allen Karten, weiter ohne die schon gespielten Karten oder zurück ins Hauptmenü. Eine unterbrochene Partie lässt sich im Hauptmenü fortsetzen.

Kleine Regeln: Jeder startet mit einer Karte, die zum Ziel zählt. Bei gleichem Jahr sind beide Seiten richtig. Läuft die Zeit ab, zählt die gerade gewählte Lücke. Ist der Haufen leer, gewinnt, wer die meisten Karten hat.

**Toneffekte:** Papier raschelt, Glöckchen klingeln, vor der Auflösung gibt es einen Trommelwirbel. An- und ausschalten lassen sie sich im Spielmenü und in den Einstellungen. Ist das iPhone stumm geschaltet, sind sie unter Umständen nur zu hören, solange Musik läuft.

Tipp: Auf dem Handy über „Zum Home-Bildschirm“ hinzufügen, dann startet die App wie eine normale App.

## Erscheinungsjahre

Spotify kennt nur das Jahr des Albums. Bei Best-of- und Remaster-Alben ist das oft viel zu spät. Deshalb prüft die App nach dem Hinzufügen jeden Song automatisch bei [MusicBrainz](https://musicbrainz.org) und im Zweifel bei Apple. Übertragen werden dabei nur Titel und Interpret.

- Die Prüfung dauert ungefähr 1 bis 3 Sekunden pro Song und läuft im Hintergrund, solange die App offen ist. Ergebnisse werden gespeichert.
- Klappt man eine Playlist auf, stehen die Jahre neben den Songs: gelb ist korrigiert, rot mit Fragezeichen ist unsicher. Ein Tipp auf das Jahr ändert es von Hand.
- Dort lassen sich Songs auch suchen und an- oder abwählen.

## Spotify

Die App nutzt eine eigene Spotify-Developer-App. Die Client ID steht in [`js/config.js`](js/config.js), die Redirect URI ist `https://dsgamerpro.github.io/Hitster-Weihnachten/`.

- Die Redirect URI muss im [Spotify-Developer-Dashboard](https://developer.spotify.com/dashboard) bei der App unter **Settings → Redirect URIs** genau so eingetragen sein, sonst klappt die Anmeldung nicht („INVALID_CLIENT: Invalid redirect URI“).
- Zum Abspielen braucht das angemeldete Konto **Spotify Premium**.
- Nur Konten, die im Dashboard unter **User Management** eingetragen sind, können sich verbinden (höchstens 5).
- Spotify gibt der App nur Playlists heraus, die dem angemeldeten Konto gehören oder die es mitbearbeitet. Andere zuerst in eine eigene Playlist kopieren.
- Nach 6 Monaten will Spotify eine neue Anmeldung. Einfach nochmal verbinden.
- **Falsches Konto verbunden?** *Einstellungen → Spotify-Verbindung löschen*, danach neu anmelden.
- Unter *Einstellungen* lässt sich auch wählen, wo die Musik läuft (dieses Handy, Computer oder Lautsprecher) und ob Songs von vorn oder an einer zufälligen Stelle starten.
- **Musik auf dem iPhone:** Der Song läuft direkt in Safari, die Spotify-App wird nicht gebraucht. War das Handy zwischendurch in einer anderen App, kennt Spotify den Player der Seite oft nicht mehr. Dann lädt sich das Spiel an einer passenden Stelle selbst neu und macht genau dort weiter.
- **Hakt die Musik trotzdem?** *Einstellungen → Technik-Protokoll kopieren* zeigt, was zuletzt passiert ist.

## Technik

Reine statische Seite ohne Server und ohne Build, gehostet über GitHub Pages aus dem Branch `main`. Spotify-Login per Authorization Code mit PKCE, Wiedergabe über die Spotify Web API und das Web Playback SDK.

| Datei | Aufgabe |
|---|---|
| `js/app.js` | Start, Hauptmenü, Einstellungen |
| `js/music.js`, `js/library.js` | Musikauswahl und gespeicherte Playlists |
| `js/years.js` | Prüfung der Erscheinungsjahre |
| `js/setup.js` | Mitspieler, Ziel, Zeitlimit |
| `js/game.js` | Spielregeln, Rangliste, Preise (ohne Anzeige) |
| `js/play.js`, `js/pile.js`, `js/timeline.js` | Spielablauf, Päckchenhaufen, Zeitleiste |
| `js/finale.js` | Siegerehrung |
| `js/player.js`, `js/spotify.js` | Wiedergabe und Spotify-Zugriff |
| `js/sound.js` | Toneffekte, im Browser erzeugt, ohne Tondateien |

Playlists, Jahre, die laufende Partie und die Anmeldung liegen nur im `localStorage` des Handys unter dem Präfix `merryhits.`. Alle Seiten unter `dsgamerpro.github.io` teilen sich denselben Speicher, deshalb braucht jede App dort einen eigenen Präfix.

GitHub Pages lässt Browser Dateien 10 Minuten zwischenspeichern. Deshalb hängt an allen CSS-, JS- und Icon-Verweisen eine Versionsnummer (`?v=6`). Bei jeder Änderung überall um eins erhöhen, dann laden Handys sofort die neuen Dateien.

Die frühere Fassung mit gedruckten Karten steckt in der Git-Historie (Commit `02bc33f`).
