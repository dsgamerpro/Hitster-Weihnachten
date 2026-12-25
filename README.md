# HitSalomon 🎵

Ein Musikspiel fürs Handy für die ganze Familie: Päckchen auspacken, Song hören, Erscheinungsjahr schätzen und in die eigene Zeitleiste einsortieren. Gespielt wird mit einem Handy, das im Kreis wandert, oder jeder spielt am eigenen. Gedruckte Karten braucht es nicht.

Voreingestellt ist das Weihnachts-Design. Nach dem Fest in den Einstellungen auf ein anderes umschalten, dann passt das Spiel das ganze Jahr.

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

**Toneffekte:** Papier raschelt, Glöckchen klingeln, vor der Auflösung gibt es einen Trommelwirbel. Jedes Design klingt anders: Luna Standard nach Glas und E-Piano, Luna Retro nach Orgel, Bongos und Wah-Wah, Luna Legendär nach Harfe, Fanfare und Applaus, alle drei mit Bellen, Schnuppern und Winseln. Fabio Standard klingt nach DJ-Pult, Fabio Mustang Holo nach V8 und Synthesizer. Dario Standard klingt nach Wähltönen, Piano und Fingerschnipsen, Dario Ultra Glasfaser nach Glas, Lichtimpulsen und einem alten Modem. An- und ausschalten lassen sie sich im Spielmenü und in den Einstellungen. Ist das iPhone stumm geschaltet, sind sie unter Umständen nur zu hören, solange Musik läuft.

Tipp: Auf dem Handy über „Zum Home-Bildschirm“ hinzufügen, dann startet die App wie eine normale App.

## Mit mehreren Handys

Ein Handy ist **Gastgeber**: Dort läuft die Musik, und nur dort braucht es Spotify. Bis zu zehn Personen spielen mit.

1. Gastgeber: *Spiel starten → Mehrere Handys*. Es erscheinen ein QR-Code und ein sechsstelliger Code.
2. Alle anderen scannen den QR-Code mit der Kamera oder tippen den Code im Hauptmenü unter *Mit Code mitspielen* ein, dann noch der Name, fertig. Installieren oder anmelden muss sich niemand.
3. Gastgeber: Spielart, Ziel und Zeitlimit wählen, *Los geht's*.

- **Reihum:** wie mit einem Handy. Die anderen sehen live zu, auch, wo gerade einsortiert wird.
- **Alle gleichzeitig:** Eine Person sucht aus, dann sortieren alle denselben Song in die eigene Zeitleiste ein. In einer Runde können mehrere eine Karte gewinnen.
- **Kein eigenes Handy?** *Mitspieler hinzufügen* beim Gastgeber. Diese Person spielt am Gastgeber-Handy mit (nur bei *Reihum*).
- **Nur Musikbox:** Der Gastgeber kann sich selbst aus der Liste nehmen und lässt sein Handy nur die Musik spielen.
- **Jemand ist kurz weg** (Anruf, Akku, neu geladen)? Der Platz bleibt frei, nach dem Öffnen der Seite geht es weiter. Der Gastgeber kann den Zug sonst überspringen. Wer mitten in der Partie dazukommt, sieht zu und spielt in der nächsten mit.
- **Startet ein Song nicht von selbst**, einmal auf dem Gastgeber-Handy auf die Schallplatte tippen. Das Gastgeber-Handy sollte während der Partie an bleiben und die Seite zeigen.

### Lieblingssongs

Gefällt jemandem ein Song, reicht nach der Auflösung ein Tipp auf *＋ Zu Lieblingssongs*. Der Song landet im eigenen Spotify-Konto dieser Person, nicht beim Gastgeber.

- Den Knopf gibt es nur mit mehreren Handys und nur auf Handys, die selbst mit Spotify verbunden sind. Verbinden geht im Warteraum oder in den *Einstellungen*. Premium braucht dafür niemand außer dem Gastgeber.
- Das Konto muss im Spotify-Dashboard eingetragen sein (siehe unten).
- Wer schon vor Version 11 verbunden war, erlaubt das Speichern einmal neu: im Spielaufbau, im Warteraum oder in den *Einstellungen* auf *Erlauben* tippen.
- Ein zweiter Tipp nimmt den Song wieder heraus. Songs, die vorher schon Lieblingssongs waren, rührt die App nicht an.

### So sind die Handys verbunden

Eine Webseite darf andere Geräte im WLAN nicht direkt ansprechen. Deshalb laufen die Nachrichten über zwei öffentliche MQTT-Vermittler (EMQX und HiveMQ) gleichzeitig, fällt einer aus, reicht der andere. Alle Handys brauchen also Internet, müssen dafür aber nicht im selben WLAN sein. Namen, Bilder und Spielzüge sind Ende-zu-Ende verschlüsselt (AES-GCM), der Schlüssel entsteht aus dem Raumcode. Die Vermittler sehen nur Datensalat. Beide Dienste sind kostenlos und ohne Garantie. Stehen sie einmal nicht zur Verfügung, geht das Spiel mit einem Handy trotzdem.

## Profilbilder

Ein Tipp auf den runden Kopf neben dem Namen ändert das Bild: Spotify-Bild, eigenes Foto, eine Figur (auch Luna) oder der Anfangsbuchstabe.

- Standard ist das Bild des verbundenen Spotify-Kontos. Im Spiel mit einem Handy bekommt es die Person, deren Name zum Konto passt, sonst die erste in der Liste.
- Mit mehreren Handys kann jede Person ihr eigenes Spotify-Bild holen. Das geht nur mit Konten, die im Spotify-Dashboard eingetragen sind (siehe unten). Alle anderen nehmen ein Foto oder eine Figur.
- Eigene Fotos werden auf dem Handy klein gerechnet und nur an die Mitspieler im Raum geschickt.

## Designs

*Einstellungen → Design* wechselt Farben, Bilder, Texte und Töne auf einmal, auch mitten in einer Partie. Die Wahl gilt nur für das eigene Handy: Spielen mehrere Handys zusammen, behält jeder das Design, das er sich ausgesucht hat.

| Design | Ordner |
|---|---|
| Weihnachten (voreingestellt) | `skins/weihnachten/` |
| Standard, ein Plattenladen in den Siebzigern | `skins/standard/` |
| Luna Standard, hell und modern in Porzellanweiß und Flieder, mit Glasklängen | `skins/lunastandard/` |
| Luna Retro, Zeichentrick aus den Siebzigern, mit Orgel, Bongos und Wah-Wah | `skins/lunaretro/` |
| Fabio Standard, Comic am DJ-Pult in Kobaltblau, Weiß und Rot, mit Scratches, Beats und Lufthupe | `skins/fabiostandard/` |
| Dario Standard, Comic am DJ-Pult in Magenta, Weiß und Schwarz, mit Wähltönen, Piano und Fingerschnipsen | `skins/dariostandard/` |
| 👑 Luna Legendär, Weltstar in Schwarz und Gold, mit Harfe, Fanfare und Applaus (**erst nach einem Sieg**) | `skins/lunalegende/` |
| 🏁 Fabio Mustang Holo, Neonnacht mit Holo-Folie, V8, Hupe und Synthesizer (**erst mit allen fünf Teilen aus der Werkstatt**) | `skins/fabiomustang/` |
| 🌐 Dario Ultra Glasfaser, Lichtfasern in Magenta und Türkis mit Holo-Folie, Laser und Modem (**erst mit allen fünf Abschnitten der Leitung**) | `skins/darioglasfaser/` |

In den Luna-Designs spielt **Luna** mit, ein weißer Malteser mit Kopfhörern: Luna legt im Hauptmenü auf, grübelt beim Einsortieren, gibt bei richtigen Karten Pfote und schläft in der Pause. Wer Luna im Hauptmenü, in der Pause oder bei der Siegerehrung antippt, bekommt ein Wuff. Als Profilbild gibt es Luna in jedem Design.

In den Fabio-Designs steht **Fabio** am Pult und macht dasselbe: auflegen, grübeln, Daumen hoch, Nickerchen in der Pause. Antippen lohnt sich auch hier. Fabio gibt es ebenfalls in jedem Design als Profilbild.

In den Dario-Designs legt **Dario** auf, mal im Sakko, mal in der leuchtenden Jacke. Auch Dario lässt sich antippen und ist in jedem Design als Profilbild dabei.

### Luna Legendär freispielen

In den Einstellungen ist das Design zuerst nur ein Schattenriss mit Schloss. Wer eine Partie gewinnt, bekommt es nach der Siegerehrung mit einer kleinen Feier überreicht und kann es gleich anziehen. Das Profilbild von Luna mit Krone gibt es dazu.

- Es zählt der Sieg in einer ganzen Partie: Ziel erreicht oder die meisten Karten, wenn der Haufen leer ist. Bei Gleichstand gewinnen alle, die vorn liegen.
- Vorzeitig beendete Partien zählen erst, wenn der Sieger mindestens drei Songs richtig einsortiert hat. Wer allein spielt, muss das Ziel schaffen.
- Mit einem Handy schaltet jeder Sieg das Design auf diesem Handy frei. Mit mehreren Handys bekommt es nur das Handy, an dem gewonnen wurde.
- Freigeschaltet bleibt es, solange die Browserdaten der Seite nicht gelöscht werden.

### Fabio Mustang Holo freispielen

Der Mustang steht zerlegt in der Werkstatt (**Einstellungen → Design**, auf die gesperrte Kachel tippen). Fünf Teile fehlen, über beliebig viele Partien verteilt:

| Teil | Aufgabe |
| --- | --- |
| Reifen | Drei richtige Songs in Folge |
| Turbo | Richtiger Song in unter 10 Sekunden |
| Holo-Lack | Richtiger Song aus den Sechzigern (1960 bis 1969) |
| Motor | Eine Partie gewinnen |
| Schlüssel | Fünf richtige Songs in einer Partie (Ziel also mindestens 6 Karten, denn alle starten mit einer) |

- Jede Aufgabe muss eine Person allein schaffen, innerhalb einer Partie. Für den Sieg gelten dieselben Regeln wie bei Luna Legendär.
- Während des Spiels ist davon nichts zu sehen. Abgerechnet wird nach der Partie, höchstens zwei Teile auf einmal. Kam eins dazu, steht unter den Ergebnissen eine Zeile, die in die Werkstatt führt.
- Wandert ein Handy im Kreis, schrauben alle zusammen am selben Wagen. Mit mehreren Handys zählt für jedes nur, was die eigene Person schafft.
- Für den Holo-Lack braucht die Playlist mindestens einen Song aus den Sechzigern.
- Sind alle Teile da, steht der Mustang nach der Siegerehrung in der dunklen Garage. Ein Druck auf **Start** lässt den Motor an. Das Profilbild mit Mustang-Jacke gibt es dazu.

Im Design selbst fährt der Mustang bei richtigen Songs unter der Zeitleiste vorbei, bei falschen steigt etwas Qualm auf, und zur Siegerehrung fährt er vor und gibt Lichthupe. Die Straße im Hintergrund rollt im Spiel nur, solange Musik läuft. Die Holo-Folie schimmert unter dem Finger und beim Kippen des Handys. iPhones fragen dafür einmal nach der Erlaubnis für Bewegungsdaten; wer ablehnt, sieht die Folie von selbst schimmern. Mit der Systemeinstellung „Bewegung reduzieren“ bleiben die Effekte aus.

### Dario Ultra Glasfaser freispielen

Dario hängt noch an einem alten Modem mit 56 kbit/s. Unter **Einstellungen → Design** führt die gesperrte Kachel zum Glasfaser-Ausbau: eine Straße bei Nacht, in der fünf Abschnitte vom Verteilerkasten bis zu Darios Fenster fehlen. Jeder geschaffte Abschnitt leuchtet, und bei Dario wird es heller.

| Abschnitt | Aufgabe |
| --- | --- |
| Verteiler | Vier richtige Songs in einer Partie (Ziel also mindestens 5 Karten) |
| Fernstrecke | Zwei richtige Songs, zwischen denen mindestens 30 Jahre liegen |
| Nadelöhr | Song richtig zwischen zwei eigene Karten legen, die höchstens 10 Jahre auseinanderliegen |
| Modemkeller | Richtiger Song aus den Neunzigern (1990 bis 1999) |
| Speedtest | Zwei richtige Songs in je unter 15 Sekunden |

- Es gelten dieselben Regeln wie in der Werkstatt: eine Person, eine Partie, Abrechnung danach, höchstens zwei Abschnitte auf einmal. Ein Sieg ist nicht nötig.
- Werkstatt und Leitung laufen nebeneinander. Eine Partie kann für beide etwas bringen.
- Liegt die ganze Leitung, sitzt Dario nach der Siegerehrung noch im Dunkeln. Ein Druck auf **Licht an** startet die Einwahl, die Geschwindigkeit klettert bis 10 Gbit/s, dann geht das Licht an. Das Profilbild mit der leuchtenden Jacke gibt es dazu.

Im Design selbst schießen bei richtigen Songs Lichtimpulse unter der Zeitleiste durch, bei falschen reißt die Leitung, und zur Siegerehrung wächst ein Strauß aus Glasfasern. Die Lichter im Hintergrund laufen im Spiel nur, solange Musik läuft. Für Folie und „Bewegung reduzieren“ gilt dasselbe wie beim Mustang.

### Alles auf einmal freischalten

Für einzelne Personen gibt es einen geheimen Code. In **Einstellungen → Design** fünfmal schnell auf das Wort „Design“ tippen, dann erscheint ein kleines Feld. Stimmt der Code, sind auf diesem Handy alle Belohnungen frei, auch spätere. Im Projekt steht nur sein Fingerabdruck (`CODE` in `js/reward.js`), nicht der Code selbst.

Neuer Code (nur Kleinbuchstaben ohne Umlaute und Ziffern, ohne Leerzeichen): `printf 'merryhits-code-1:neuercode' | shasum -a 256` ausführen und das Ergebnis dort eintragen. Handys, die schon alles frei haben, behalten es.

### Eigenes Design bauen

Ein neues Design, zum Beispiel für Ostern:

1. Ordner `skins/standard/` kopieren, etwa nach `skins/ostern/`. Der Name darf nur aus Kleinbuchstaben bestehen.
2. `skin.css`: Farben und Muster oben in `:root` ändern. Weiße Schrift muss auf `--main` und `--second` lesbar sein. Sind diese Farben hell, legen `--on-main`, `--on-second` und `--on-mark` eine dunkle Schrift fest, Vorlage dafür: `skins/lunalegende/`.
3. `skin.js`: `id` (wie der Ordner), Name und Beschreibung, Texte, Bilder (SVG), Deko und Töne. Was fehlt, kommt automatisch aus dem Standard-Design.
4. Wer ein Maskottchen möchte: Bilder als WebP in `img/` legen und in `skin.js` unter `pics` eintragen (`dj`, `idle`, `playing`, `choose`, `thinking`, `correct`, `incorrect`, `winner`, `waiting`). Die App zeigt sie von selbst an der passenden Stelle. Ohne `pics` bleibt alles wie im Standard-Design. Vorlage: `skins/lunastandard/`.
5. Symbole in `icons/` und die Angaben in `manifest.webmanifest` anpassen.
6. In `js/skin.js` importieren und in die Liste `SKINS` eintragen. Mehr ist nicht nötig, die Auswahl erscheint von selbst.
7. Soll das Design eine Belohnung sein: in `skin.js` den Eintrag `lock` ergänzen, wie bei `skins/lunalegende/` (nach einem Sieg) oder mit einer Baustelle wie bei `skins/fabiomustang/` und `skins/darioglasfaser/`: `lock.parts` sind die Aufgaben (`got` bekommt, was eine Person geschafft hat, siehe `feats` in `js/game.js`), `lock.picture` zeichnet den Stand, `lock.words` sind die Texte dazu. Belohnungen stehen in `SKINS` am Ende.
8. Soll etwas durchs Bild fliegen: in `skin.js` unter `fx` Funktionen für `right`, `wrong`, `roll`, `finale`, `start`, `worn` oder `pet` eintragen. Während einer Partie (`start`, `roll`, `right`, `wrong`) liegen sie immer hinter Karten, Texten und Knöpfen. Vorlage: `skins/fabiomustang/`.

Welches Design neue Besucher sehen, bestimmt der erste Eintrag in `SKINS` und die gleiche Angabe im Kopf von `index.html`.

## Erscheinungsjahre

Spotify kennt nur das Jahr des Albums. Bei Best-of- und Remaster-Alben ist das oft viel zu spät. Deshalb prüft die App nach dem Hinzufügen jeden Song automatisch bei [MusicBrainz](https://musicbrainz.org) und im Zweifel bei Apple. Übertragen werden dabei nur Titel und Interpret.

- Die Prüfung dauert ungefähr 1 bis 3 Sekunden pro Song und läuft im Hintergrund, solange die App offen ist. Ergebnisse werden gespeichert.
- Klappt man eine Playlist auf, stehen die Jahre neben den Songs: gelb ist korrigiert, rot mit Fragezeichen ist unsicher. Ein Tipp auf das Jahr ändert es von Hand.
- Dort lassen sich Songs auch suchen und an- oder abwählen.

## Spotify

Die App nutzt eine eigene Spotify-Developer-App. Die Client ID steht in [`js/config.js`](js/config.js), die Redirect URI ist `https://dsgamerpro.github.io/Hitster-Weihnachten/`.

- Die Redirect URI muss im [Spotify-Developer-Dashboard](https://developer.spotify.com/dashboard) bei der App unter **Settings → Redirect URIs** genau so eingetragen sein, sonst klappt die Anmeldung nicht („INVALID_CLIENT: Invalid redirect URI“).
- Zum Abspielen braucht das angemeldete Konto **Spotify Premium**.
- Nur Konten, die im Dashboard unter **User Management** eingetragen sind, können sich verbinden (dein eigenes und bis zu fünf weitere).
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
| `js/stage.js`, `js/pile.js`, `js/timeline.js` | Spielbildschirm, Päckchenhaufen, Zeitleiste |
| `js/play.js` | Ablauf mit einem Handy |
| `js/host.js`, `js/guest.js`, `js/party.js` | Mehrere Handys: Gastgeber (führt Regie), Gast, gemeinsame Ansicht |
| `js/join.js` | Beitreten mit Code und Warteraum |
| `js/net.js`, `js/qr.js` | Verschlüsselte Verbindung, QR-Code |
| `js/faces.js` | Profilbilder |
| `js/like.js` | Gehörten Song zu den eigenen Lieblingssongs hinzufügen |
| `js/skin.js`, `skins/` | Designs |
| `js/finale.js` | Siegerehrung |
| `js/reward.js` | Belohnungen: Designs mit Sieg, Baustelle (Werkstatt, Leitung) oder Code freischalten, Feier |
| `js/player.js`, `js/spotify.js` | Wiedergabe und Spotify-Zugriff |
| `js/sound.js` | Toneffekte, im Browser erzeugt, ohne Tondateien |

Playlists, Jahre, Profilbilder, freigespielte Designs, die laufende Partie und die Anmeldung liegen nur im `localStorage` des Handys unter dem Präfix `merryhits.`. Alle Seiten unter `dsgamerpro.github.io` teilen sich denselben Speicher, deshalb braucht jede App dort einen eigenen Präfix.

GitHub Pages lässt Browser Dateien 10 Minuten zwischenspeichern. Deshalb hängt an allen CSS-, JS- und Icon-Verweisen eine Versionsnummer (`?v=14`). Bei jeder Änderung überall um eins erhöhen, dann laden Handys sofort die neuen Dateien.

Die frühere Fassung mit gedruckten Karten steckt in der Git-Historie (Commit `02bc33f`).
