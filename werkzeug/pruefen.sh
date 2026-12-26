#!/bin/bash
# Misst, wie genau die Jahre sind. Braucht nur einen Mac (JavaScriptCore ist eingebaut).
#   ./pruefen.sh        Trefferquote, ohne Internet
#   ./pruefen.sh alle   dazu jede Abweichung, auch um ein Jahr
#   ./pruefen.sh liste  Jahresliste neu bauen, etwa nach einer Änderung in jahresliste/entschieden.txt
#   ./pruefen.sh holen  vorher alle Daten neu abholen (mehrere Stunden, setzt nach einem Abbruch wieder auf)
cd "$(dirname "$0")" || exit 1
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir "$T/js"
for f in ../js/*.js; do sed -E "s/\?v=[0-9]+'/'/" "$f" > "$T/js/$(basename "$f")"; done # den Versions-Anhang kennt nur der Browser
cp pruefstand/messen.mjs jahresliste/bauen.mjs "$T/"
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
bauen() { "$J" -m "$T/bauen.mjs" -- "$1" | grep -v '^Could not open file' > "$T/$1"; [ -s "$T/$1" ] || { echo "Keine Daten für $1, erst ./pruefen.sh holen"; exit 1; }; mv "$T/$1" "$2"; }
liste() { bauen jahre ../data/jahre.txt; bauen hinweise ../data/hinweise.txt; wc -l ../data/*.txt; }
D=jahresliste
case "$1" in
  liste) liste ;;
  holen)
    python3 $D/1-wikidata.py && python3 $D/2-singles.py && python3 $D/4-interpreten.py && python3 $D/3-aufnahmen.py || exit 1
    bauen pruefliste $D/daten/pruefliste.txt; python3 $D/5-frueher.py; python3 $D/3-aufnahmen.py zwei
    bauen pruefliste $D/daten/pruefliste.txt; python3 $D/5-frueher.py; python3 $D/5-frueher.py weit; liste ;;
  *) "$J" -m "$T/messen.mjs" -- "$1" ;;
esac
