# myhood im GTA1-Stil – Testausschnitt Oberstein

Idar-Oberstein von oben im Stil der 90er: echte Straßen, Kreisverkehre und Gebäudemaße (flach, Maßstab 1,8), Verkehr, Passanten, Polizei.
Motor: aus dem Spiel TEHRAN 1405 übernommen. Daten: GeoBasis-DE / LVermGeo RP (dl-de/by-2-0), OpenStreetMap-Mitwirkende (ODbL).
Die Stadt wird mit `tools/gta_roh.py` und `tools/gta_stadt.py` aus den Geodaten erzeugt (`stadt.json`).

Stand 2: Orientierung (Straßennamen auf der Fahrbahn, Straßenschilder, Ortstafeln, Hausnummern, Namen der Geschäfte und Wahrzeichen, Hangschattierung und Fels aus dem Geländemodell)
und Innenräume (`js/innen.js`): jedes Haus hat eine Tür zur Straße; wer hineinläuft, sieht den Grundriss in echter Größe, eingerichtet nach Zweck.
