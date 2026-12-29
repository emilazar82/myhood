# myhood im GTA1-Stil – ganz Idar-Oberstein

Idar-Oberstein von oben im Stil der 90er: echte Straßen, Kreisverkehre und Gebäudemaße (flach, Maßstab 1,8), Verkehr, Passanten, Polizei.
Motor: aus dem Spiel TEHRAN 1405 übernommen. Daten: GeoBasis-DE / LVermGeo RP (dl-de/by-2-0), OpenStreetMap-Mitwirkende (ODbL).
Die Stadt wird mit `tools/gta_roh.py` und `tools/gta_stadt.py` aus den Geodaten erzeugt (`stadt.json`).

Stand 2: Orientierung (Straßennamen auf der Fahrbahn, Ortstafeln, Hausnummern, Namen der Geschäfte und Wahrzeichen, Hangschattierung und Fels aus dem Geländemodell)
und Innenräume (`js/innen.js`): jedes Haus hat eine Tür zur Straße; wer hineinläuft, sieht den Grundriss in echter Größe, eingerichtet nach Zweck.

Stand 6: echte Grundrisse (jedes Gebäude als Hauptrechteck plus Anbauten `p`), Dachform `df` und Firstrichtung `g` aus LoD2, Lagezone `u` (Hof, Gewerbe, Siedlung), Bodenarten `acker1/acker2/gewerbe/bruch/garten/hof` aus OpenStreetMap.

Stand 5: 14 × 8 km von Tiefenstein bis Weierbach, Mittel- und Kirchenbollenbach (`python3 tools/gta_roh.py`, dann `python3 tools/gta_stadt.py stadt.json -6500 7500 -5050 2950`, danach zweimal `python3 tools/gta_entzerren.py stadt.json`; relief.jpg auf 4096 px Breite verkleinern). Welt in Kacheln gezeichnet, 21 Aufträge in `js/auftrag.js`.

Stand 3: ganze Kernstadt (6 × 4 km, `python3 tools/gta_stadt.py stadt.json -4500 1500 -2050 1950`).

Stand 4: Stadtleben (`js/leben.js`): die Nahe ist nur über Brücken passierbar, Einkaufen an der Theke, Bank, eigenes Zuhause, Edelsteine (finden, schleifen, an der Börse verkaufen), Regen, Zeugen, Zug, Fußballspiel in Hammerstein; Fahndung in fünf Stufen bis zum Hubschrauber; Geschichte in sechs Kapiteln plus Nebenjobs.

## Fremdmaterial

- Automodelle: „Free Low Poly Vehicles Pack“ von Raphael Gonçalves (rgsdev), Lizenz CC0 – https://opengameart.org/content/free-low-poly-vehicles-pack (umgewandelt in `autos.json`)
- Zweiräder (alle CC-BY 4.0, vereinfacht und umgewandelt in `autos3.json`): „Rusty Bicycle“ von zachiar (sketchfab.com/zachiar), „Electric Scooter“ von gestLT (sketchfab.com/gestLT), „Vespa“ von victorberdugo1 (sketchfab.com/victorberdugo1), „Moped, motorcycle.“ von lexpartizan (sketchfab.com/lexpartizan)
- Geländehöhen: Digitales Geländemodell DGM1, © GeoBasis-DE / LVermGeoRP 2023, Datenlizenz Deutschland – Namensnennung – Version 2.0 (dl-de/by-2-0), https://www.lvermgeo.rlp.de – bearbeitet: auf ein 16-m-Raster verdichtet, Fahrbahnen eingeebnet (`tools/gta_hoehe.py` → `hoehe.json`)
- Detail-Automodelle: Low-Poly-Autos von Daniel Zhabotinsky, Lizenz CC-BY 4.0 – https://sketchfab.com/DanielZhabotinsky (vereinfacht, ohne Innenraum, Lack umfärbbar, umgewandelt in `autos3.json`): „Fairheaven LT '80 Cop Cruiser“, „Tozzo '98“, „Kiri '86“, „Fairheaven SW '80“, „Illinois '90 Taxi 2“, „Negotiator '80 Taxi“, „Maureen '67“, „Shvan '92 Traveller“, „Lightbody '90 MD Pickup“, „Lightbody '90 MD Flatbed“, „Canyon '75 Custom“, „Stinger '96“, „Phoenix 455 '71“, „Thunderbolt '96 Interceptor“, „Murphy '92“, „Roadster '00“
- Stimmen der Passanten: erzeugt mit ElevenLabs (`stimmen.json`)
- Weitere Automodelle: „PSX Style Cars“ von GGBot, Lizenz CC0 – https://ggbot.itch.io/psx-style-cars (umgewandelt in `autos2.json`)
- Menschen: „Universal Base Characters“ und „Universal Animation Library“ von Quaternius, Lizenz CC0 – https://quaternius.com (umgewandelt in `figuren.json` und `fig_*.jpg`; Kleidung wird im Spiel aufgefärbt)

- Begrüßungen der Anrufer (`anrufe.json`): mit ElevenLabs erzeugt (Stimmen Mint, Der sympathische Dennis, Carla Blum, Oma Elisabeth).

## Physik, Sprengungen, Gras, Spiegelungen
- `js/dinge.js`: lose Dinge (Kisten, Fässer, Tonnen, Tische …) mit Rapier (`vendor/rapier.js`, @dimforge/rapier3d-compat, Apache-2.0), nur in Spielernähe berechnet
- `js/fels.js`: sprengbarer Fels mit Edelsteinen an der Mine Steinkaulenberg; das vermessene Gelände bleibt unverändert
- `js/gras.js`: Halme im Wind, `js/kraft.js`: Schutzschild und Dynamit, `js/licht.js`: Spiegelungen auf nassen Straßen und Wasser
- `js/raum.js`: Räume von innen (Wände, Fenster, Licht, selbst modellierte Möbel); Wände zwischen Kamera und Figur werden durchsichtig
- `js/marken.js`: erfundene Ketten statt echter Marken (Namen, Leuchtschilder, Masten, Preistafeln); ersetzt die Namen beim Laden der Karte
- `js/drivein.js`: Drive-in der beiden Burgerläden (Spur, Bestellsäule, Ausgabefenster, Proviant im Handschuhfach)
- `js/schlange.js`: Kundenautos am Drive-in (Anfahrt, Schlange, Bestellen, Hupen, Weiterfahrt)

## Orientierung im Haus
`js/ausweg.js`: Wegfeld von jeder Stelle zur Tür, grüne Bodenpfeile, Ausgangsschild, Grundriss in der Minikarte. RAUS lässt die Figur von überall selbst hinausgehen; jede eigene Bewegung bricht ab.
