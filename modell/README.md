# 3D-Modell für die Website

Alle Bilder der Startseite kommen aus diesen Blender-Skripten. Der Ordner wird nicht ausgeliefert, Rechenergebnisse landen in `modell/aus/` (nicht im Repo).

| Datei | Inhalt |
|---|---|
| `bl.py` | Hilfsfunktionen (Materialien, Grundkörper, Licht, Kamera), Pfade |
| `laden.py` | der Laden mit Figuren, Zustände „vorher“ und „nachher“ |
| `relief.py`, `packen.py` | Startbild: rechnet Farbe, Normale, Tiefe, Bereiche und Grundlicht, packt sie für `website/laden.js` |
| `overlay.py` | Kamerafahrt um die aufgemalte Rampe, 54 Bilder (0 bis 29 Rundgang, 30 bis 39 echte Rampe, 40 bis 53 Fahrt zur Tür) |
| `haus.py` | vier Etagen (je dunkel und hell, `breit` und `hoch`) und die Aufzugkabine |
| `teile.py` | Messingplatte, Klingelknöpfe, Schubladenfront, Knauf |
| `schrift.py`, `umwandeln.sh` | Schriften für Blender und den Bericht, Umwandlung in WebP |
| `standbild.mjs` | Laden aus `website/laden.js` als Einzelbild: Standbilder der Website, Deckblätter des Berichts (`src/bericht/laden-*.jpg`: rot = `0`, gelb = `14`, gruen = `1234`, je `hoch`, Feinheit 1.6, unten auf A4 zugeschnitten) |

## Neu rechnen

Umgebung: Python 3.13 mit `pip install bpy==5.3.1 openexr numpy pillow fonttools brotli`, dazu `cwebp` und ImageMagick. Zeiten auf 4 Kernen.

```bash
python schrift.py
python relief.py breit 0,1,2,12 1            # Startbild, je Bild etwa 85 s; ebenso: hoch
python packen.py breit 12 ../website/bild/laden   # je Zustand einmal; ebenso: hoch
python overlay.py f .875 14 alle o           # Rampenfahrt, je Bild etwa 30 s
python overlay.py x 1.5 36 0,29,53 s         # drei Standbilder in voller Größe
python haus.py 1 breit 1,0 1 40              # Etage 1 bis 4, breit und hoch
python haus.py kabine
python teile.py platte                       # ebenso: klingel0, klingel1, lade, knauf
./umwandeln.sh
```

Zustände des Ladens: 1 Tür und Rampe, 2 Schaufenster, 3 Schild, 4 Klingeln. Ziffer vorhanden heißt repariert; 3 und 4 ändern nur die Farbe und brauchen kein eigenes Bild. Die Kamerawerte aus `relief.py` stehen als `TAN` auch in `website/laden.js`.
