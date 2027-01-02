# Der Rote Achat (myhood)

Open-World-Spiel im vermessenen Oberstein: vierzehn Kapitel, goldener Abend und Regennacht, Autos, Polizei und betretbare Häuser.

**Spielen:** https://emilazar82.github.io/myhood/

Die frühere Fassung mit Draufsicht liegt im Zweig `claude/sicherung-draufsicht`.

## Technik

Three.js, kein Build-Schritt. `index.html` lädt `spiel.js`. Gelände, Häuser und Wege liegen in `d/`, Figuren in `p/`, Oberflächen in `t/`. Die Innenräume in `innen/` sind in Blender gebaut und dort vorab ausgeleuchtet.

Lokal starten: `python3 -m http.server` im Projektordner.

## Quellen und Lizenzen

- Gelände, Gebäude: © GeoBasis-DE / LVermGeo RP (2026), [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), bearbeitet
- Straßen, Wege, Namen: © OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright)
- Figuren und Bewegungen: Microsoft Rocketbox, MIT; Bewegungen zum Teil von Quaternius, CC0
- Bäume: ez-tree von Daniel Greenheck, MIT
- Autos: „Generic passenger car pack“ von [Comrade1280](https://sketchfab.com/comrade1280), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), bearbeitet
- Kühlschrank: „Commercial Refrigerator“ von Sean Thomas und Darmstadt Graphics Group, CC BY 4.0, bearbeitet
- Stimmen: ElevenLabs
- three.js: MIT

Lizenztexte: `vendor/LIZENZEN.txt` und `vendor/three-LICENSE.txt`
