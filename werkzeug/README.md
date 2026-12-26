# Werkzeuge für die Erscheinungsjahre

Diese Dateien gehören nicht zur App. Mit ihnen entsteht die Jahresliste, und sie messen, wie oft die App das richtige Jahr trifft. Nötig ist nur ein Mac.

| Befehl | Was passiert |
| --- | --- |
| `./pruefen.sh` | Trefferquote messen, ohne Internet |
| `./pruefen.sh alle` | dasselbe, dazu jede Abweichung |
| `./pruefen.sh liste` | `data/jahre.txt` und `data/hinweise.txt` neu bauen |
| `./pruefen.sh holen` | vorher alle Daten neu abholen, dauert mehrere Stunden |

## Ein Jahr fest eintragen

Zeile in `jahresliste/entschieden.txt` ergänzen (`1983|99 Luftballons|Nena`), dann `./pruefen.sh liste`. Das braucht die abgeholten Daten in `jahresliste/daten/`. Sie sind zu groß fürs Repository und liegen nur auf dem Rechner, auf dem `holen` gelaufen ist.

## Wie die Liste entsteht

1. Bekannte Songs mit Jahr, Interpret und Album aus Wikidata.
2. Dieselben Singles und Alben bei MusicBrainz.
3. Die Aufnahmen dazu: Wann ist jede zum ersten Mal erschienen?
4. Geburts- und Gründungsjahre der Interpreten. Ein Song kann nicht älter sein als sein Interpret.
5. Gegenprobe: Gibt es denselben Song schon früher?

Wikidata und die Kerndaten von MusicBrainz sind frei nutzbar (CC0). In die Liste kommt nur, was beide Datenbanken aufs Jahr genau gleich angeben, dazu die von Hand entschiedenen Songs. Alles andere aus Wikidata liegt als Hinweis bei und zählt in der App als eine Stimme von mehreren.

Danach kommen zwei Dateien dazu, die nicht neu gebaut, sondern im Repository gepflegt werden:

- `jahresliste/bestaetigt.txt`: Hinweise aus Wikidata, die mindestens eine weitere, unabhängige Quelle bestätigt oder berichtigt hat (Dezember 2026, Abgleich mit dem frei nutzbaren Datenabzug von Discogs, Apple und dem Wissen eines Sprachmodells). In einer Stichprobe stimmten davon rund 97 von 100 aufs Jahr. Was sich nicht bestätigen ließ, blieb Hinweis.
- `jahresliste/karneval.txt`: Karnevals- und Partysongs je Interpret, abgeglichen mit MusicBrainz, Discogs, Apple, Deutscher Nationalbibliothek, Wikipedia und der Liedersammlung der Akademie för uns kölsche Sproch. Die Liedersammlung nennt oft das Jahr des Liedes, nicht der Aufnahme. Bei Schellackplatten zählt deshalb die Aufnahmesitzung, erkennbar an benachbarten Matrizennummern. Aufgenommen ist das früheste Jahr, das mehrere Quellen nennen. Hinter ` ~ ` stehen andere Schreibweisen von Titel und Interpret. Live-Fassungen und Remixe lässt `bauen.mjs` weg, sie stehen mit eigenem Jahr in `entschieden.txt`.
- `jahresliste/karneval-hinweise.txt`: Kölner Lieder, deren Jahr bisher nur die Liedersammlung nennt. Das allein ist kein Beleg, deshalb kommen sie nicht in die Jahresliste, sondern als Hinweis in `data/hinweise.txt`. Dort zählen sie als eine Stimme von mehreren.

Widersprechen sich die Dateien, gilt `entschieden.txt`, dann `karneval.txt`, dann die beiden Datenbanken, zuletzt `bestaetigt.txt`.

## Prüfstand

`pruefstand/songs.txt` enthält Songs, deren Jahr feststeht, `pruefstand/messwerte.json` die Antworten der Quellen dazu. Weil fast alle diese Songs von Hand entschieden sind, rechnet die Messung so, als kenne die App sie nicht. Sonst wäre das Ergebnis geschönt. So lässt sich jede Änderung an `js/years.js` sofort messen. Wichtigste Regel: Ein falsches Jahr darf nie als sicher gelten, lieber bleibt der Song unsicher.
