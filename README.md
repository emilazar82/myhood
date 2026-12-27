# myhood

Idar-Oberstein als offene Spielwelt im Browser: 6 × 4 km zum Laufen und Fahren, von Idar im Westen bis hinter den Bahnhof Oberstein. Gelände, Gebäudegrundrisse, Dachformen, Straßen und Ladennamen stammen aus offenen Geodaten; die Oberflächen sind gestaltet.

**Spielen:** https://emilazar82.github.io/myhood/

## Steuerung

| Taste | Funktion |
|---|---|
| W A S D, Maus | laufen, umsehen |
| Shift / Leertaste | rennen / springen |
| E | ins Auto ein- und aussteigen; an einer Hauswand: Haus betreten |
| V | Cockpit / Außenansicht |
| R / T | Radio an/aus, Sender wechseln |
| M | Karte mit Sehenswürdigkeiten und Navigation |
| F | Flugmodus |
| Q / C, Maustasten | Faustschlag / Tritt |
| B | Blaulicht im Polizeiauto an/aus |
| P | Bildeffekte an/aus |

## Technik

Three.js, eine einzige `index.html`. Die Welt liegt in 24 Kacheln zu je 1 km unter `k/` und wird um den Spieler herum nachgeladen.

## Quellen und Lizenzen

- Geobasisdaten (Gelände DGM1, Gebäude LoD2, Luftbild DOP20): © GeoBasis-DE / LVermGeo RP (2026), [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), www.lvermgeo.rlp.de – Daten bearbeitet
- Straßen, Wege, Orte: © OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright)
- Auto: „Ford Mustang GT3 2024" von vecarz (Sketchfab), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) – komprimiert
- Polizeiauto: eigene Bearbeitung desselben Modells (neue Lackierung, Blaulichtbalken), ebenfalls CC BY 4.0
- Figur: „Man" von Quaternius, CC0
- Möbel: „KayKit Furniture Bits" von Kay Lousberg, CC0
- Texturen: ambientCG, CC0 · Himmel: Poly Haven, CC0
- three.js: MIT

Marken- und Modellnamen gehören den jeweiligen Inhabern; das Projekt ist privat und nicht kommerziell.

## Licht und Oberflächen
`gta/js/licht.js` enthält Himmel, Nebel nach Entfernung und Höhe, Oberflächen aus mehrlagigem Rauschen (Farbe, Rauheit, Normalen), Umgebungsverdeckung, Bloom nur auf Lampen und ACES-Tonwerte. Das vermessene Gelände wird davon nicht verändert.
