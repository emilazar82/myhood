// myhood – die 13 Aufträge. Jeder Auftraggeber steht an seinem echten Ort (türkiser Kreis, auf der Karte „A“); hineinlaufen startet den Auftrag.
import { THREE, G, In, clamp, angDiff } from './core.js';
import { Hoehe, hy, boden, hFlach, hNeig } from './hoehe.js';
import { W, curbNear, randomCurb, blockedPoint, collideCircle, nodePos, edgesNear } from './world.js';
import { Innen, hausName, typVon, istDoener } from './innen.js';
import { spawnVehicle, removeVehicle, clearAround, setWanted, spawnPed, knock, hurt } from './actors.js';
import { addMarker, delMarker, objective, say, big, addMoney, S, auftragFertig } from './game.js';
import { FX, Sfx } from './fx.js';
import { sprich } from './leben.js';

const A = { akt: null, i: -1, s: null, m: null, im: null, haus: null, timer: null, d: null, geber: [], frei: false, altV: null, altH: 0, aktAlt: false };
export const Auftrag = A;
const P = () => G.player, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), EUR = n => Math.round(n) * 1e4;
const welt = (x, z) => ({ x: (x - W.data.x0) * W.data.sc, z: (z - W.data.z0) * W.data.sc });
const gehweg = (x, z) => { const w = welt(x, z); return curbNear(w.x, w.z, -1.3, 6); }, fahrbahn = (x, z) => { const w = welt(x, z); return curbNear(w.x, w.z, 1.7, 9); };
const haus = re => W.buildings.find(o => re.test(o.n)) || (() => { const p = W.data.orte.find(p => re.test(p.n)); if (!p) return null; let b = null, bd = 1e18; for (const o of W.buildings) { const d = (o.x - p.x) ** 2 + (o.z - p.z) ** 2; if (d < bd) { bd = d; b = o; } } return b; })();
const tuer = o => ({ x: o.x + (o.Dc / 2 + 1.3) * o.sR, z: o.z + (o.Dc / 2 + 1.3) * o.cR, r: 2.2 });
const beiHaus = (o, off = 1.7) => curbNear(o.x, o.z, off, 8);
/** n Häuser in der Nähe, die zur Bedingung passen und nicht nebeneinander liegen */
function haeuser(mitte, n, min, max, ok, abstand = 110) {
  const L = W.buildings.filter(o => { const d = dist(o, mitte); return d > min && d < max && ok(o); }).sort((a, b) => (a.x * 7 + a.z * 13) % 97 - (b.x * 7 + b.z * 13) % 97), out = [];
  for (const o of L) { if (out.every(q => dist(q, o) > abstand)) out.push(o); if (out.length === n) break; }
  return out;
}
const fern = (von, min, max) => { for (let i = 0; i < 80; i++) { const c = randomCurb(Math.random, 1.7), d = dist(c, von); if (d > min && d < max) return c; } return randomCurb(Math.random, 1.7); };
const m_ = u => Math.round(u / W.data.sc);
const ort = n => { const v = (W.data.viertel || []).find(v => v[0] === n); return v ? { x: v[1], z: v[2] } : null; };

/* ---------------- Hühner (Auftrag 11) ---------------- */
function huhnNeu(x, z) {
  const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.9 }), r = new THREE.MeshStandardMaterial({ color: 0xc8261e }), ge = new THREE.MeshStandardMaterial({ color: 0xe8a21e });
  const add = (sx, sy, sz, px, py, pz, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(px, py, pz); b.castShadow = true; g.add(b); };
  add(0.95, 0.6, 0.62, 0, 0.55, 0, w); add(0.4, 0.42, 0.4, 0.5, 0.95, 0, w); add(0.22, 0.14, 0.12, 0.52, 1.22, 0, r); add(0.2, 0.1, 0.12, 0.78, 0.92, 0, ge); add(0.3, 0.4, 0.5, -0.55, 0.75, 0, w);
  g.position.set(x, 0.1 + boden(x, z), z); G.scene.add(g); return { x, z, h: Math.random() * 6.28, g, drin: false, t: Math.random() * 3 };
}
const _o = { x: 0, z: 0, nx: 0, nz: 0 };
function huhnTick(c, dt, garten) {
  const p = P(), d = Math.hypot(c.x - p.x, c.z - p.z); let sp = 0;
  if (c.drin) { c.t -= dt; if (c.t < 0) { c.t = 1 + Math.random() * 3; c.h = Math.random() * 6.28; } sp = dist(c, garten) > 3.2 ? 0 : 0.5; if (dist(c, garten) > 3.2) c.h = Math.atan2(garten.z - c.z, garten.x - c.x), sp = 1; }
  else if (d < 8) { const weg = Math.atan2(c.z - p.z, c.x - p.x); c.h += clamp(angDiff(c.h, weg + Math.sin(G.t * 3 + c.x) * 0.5), -6 * dt, 6 * dt); sp = d < 4 ? 5.6 : 3.6; }
  else { c.t -= dt; if (c.t < 0) { c.t = 1 + Math.random() * 3; c.h += (Math.random() - 0.5) * 2.5; } sp = c.t > 1.4 ? 0.7 : 0; }
  c.x += Math.cos(c.h) * sp * dt; c.z += Math.sin(c.h) * sp * dt; if (collideCircle(c.x, c.z, 0.4, _o)) { c.x = _o.x; c.z = _o.z; if (!c.drin) c.h += 2.2 * dt * 6; }
  if (!c.drin && dist(c, garten) < garten.r - 0.6) { c.drin = true; Sfx.play('coin'); FX.glint(c.x, c.z); }
  c.g.position.set(c.x, boden(c.x, c.z) + 0.1 + (sp > 1 ? Math.abs(Math.sin(G.t * 16 + c.x)) * 0.18 : 0), c.z); c.g.rotation.y = -c.h;
}

/* ---------------- die Aufträge ---------------- */
const AUTO = { text: 'Besorg dir ein Auto – stell dich daneben und steig ein.', tick: () => P().inVeh ? 'ok' : 0 };
const DEF = [
  { id: 'hammerstein', titel: 'Heim nach Hammerstein', geber: 'Ein alter Hammersteiner am Marktplatz', at: [18, -206], brief: '„Fahr mich heim nach Hammerstein. Und wenn wir schon da sind: Bei drei Nachbarn steht was fürs Vereinsfest am Sportplatz bereit.“',
    vor: d => { d.kh = haus(/Kulturhaus Hammerstein/); if (!d.kh) return false; d.h = haeuser(d.kh, 3, 25, 520, o => o.a && typVon(o) === 'wohnung' && o.Wc * o.Dc > 90, 70); let b = null, bd = 1e18; for (const q of W.data.platz || []) { const e = (q[0] - d.kh.x) ** 2 + (q[1] - d.kh.z) ** 2; if (e < bd && Math.max(q[2], q[3]) > 120) { bd = e; b = q; } } d.platz = b; d.schaden = 0; return d.h.length === 3 && !!b; },
    schritte: [AUTO, { text: 'Hol den Hammersteiner am Marktplatz ab – halt neben ihm an.', auto: 1, halt: 1, ziel: d => curbNear(d.geber.x, d.geber.z, 1.7, 9), nimm: () => say('„Ei gude! Mach mol e bissi dapper, mir hann’s eilig – immer die Nahe entlang.“', 5) },
      { text: 'Fahr ihn heim nach Hammerstein, zum Kulturhaus.', auto: 1, halt: 1, ziel: d => beiHaus(d.kh), nimm: d => say(d.schaden > 6 ? '„Basch uff, wo de hinfährscht! Awwer deheim isch deheim.“' : '„Do simmer. Et kummt, wie’t kummt – un et isch noch immer gut gange.“', 5) },
      ...[['den Streuselkuchen', '„Ei, wen sieh ich dann do! Frisch aus em Owe – nit lang fackele.“'], ['die Kiste Sprudel', '„Do haschte awwer schwer ze schleppe! Mach kää Fisimatente mit dem Leergut.“'], ['die Spießbraten-Schwenker', '„Mach’s gut un loss dich nit ärjere!“']].map(([ware, spruch], k) => ({ text: d => `Abholen ${k + 1} von 3: ${ware} bei ${d.h[k].a}.`, haus: d => d.h[k], nimm: () => say(spruch, 4) })),
      { text: 'Bring alles zum Vereinsfest auf den Sportplatz.', ziel: d => ({ x: d.platz[0], z: d.platz[1], r: 9, farbe: 0x35e06a }) }],
    lohn: d => 400 - Math.min(120, d.schaden * 4), ende: () => '„Dat basst wie de Deckel uff de Dippche! Scheene Gruß deheim, gell?“' },
  { id: 'kasse', titel: 'Kassenrunde', geber: 'Getränkehändler in Oberstein', at: [-420, 60], brief: '„Drei Dönerläden schulden mir noch die Getränkerechnung. Hol die Umschläge an der Theke ab und zahl alles bei der Bank Pleite & Söhne ein.“',
    vor: d => { d.h = W.buildings.filter(o => istDoener(o) && typVon(o) === 'lokal').sort((a, b) => dist(a, d.geber) - dist(b, d.geber)).slice(0, 3); d.bank = haus(/^Pleite & Söhne, Hauptstelle$/) || haus(/^Pleite & Söhne/); return d.h.length >= 2 && !!d.bank; },
    schritte: [...[0, 1, 2].map(k => ({ text: d => d.h[k] ? `Umschlag ${k + 1} von ${d.h.length}: ${d.h[k].n} – geh an die Theke.` : '', haus: d => d.h[k], punkt: 'theke', tick: d => d.h[k] ? 0 : 'ok', nimm: () => say(['„Moment, Chef … hier, stimmt so. Willst du einen Döner mit allem?“', '„Sag deinem Boss, die Cola war warm. Aber hier ist das Geld.“', '„Abgezählt. Und nimm dir einen Ayran mit.“'][k], 5) })),
      { text: 'Zahl das Geld bei der Bank Pleite & Söhne am Schalter ein.', haus: d => d.bank, punkt: 'theke', nimm: () => say('Bankangestellte: „Eingezahlt. Die Quittung, bitte sehr.“', 4) }],
    lohn: () => 350, ende: () => 'Alles eingezahlt – der Händler ist zufrieden.' },
  { id: 'kurier', titel: 'Edelstein-Kurier', geber: 'Schleifer bei Jakob Bengel', at: [283.3, -74.1], brief: '„Bring die Rohsteine heil zum Edelsteinladen in Idar. Jeder Rempler kostet Wert.“',
    schritte: [AUTO, { text: 'Fahr die Rohsteine zum Edelsteinladen in Idar – vorsichtig!', auto: 1, halt: 1, start: d => { d.schaden = 0; }, ziel: () => beiHaus(haus(/Der Edelsteinladen/)) }],
    lohn: d => Math.max(100, 500 - d.schaden * 5), ende: d => d.schaden > 4 ? 'Ein paar Steine haben Macken abbekommen.' : 'Alle Steine heil!' },
  { id: 'raub', titel: 'Museumsraub', geber: 'Hehler an der Tankstelle', at: [-946.7, -758.5], brief: '„Hol mir einen Stein aus dem Mineralienmuseum. Sobald du ihn nimmst, geht der Alarm los.“',
    schritte: [{ text: 'Geh ins Deutsche Mineralienmuseum und nimm den Stein.', haus: () => haus(/Deutsches Mineralienmuseum/), nimm: () => { setWanted(2); say('ALARM! Die Polizei ist unterwegs – nichts wie weg!', 4); } },
      { text: 'Bring den Stein zum Hehler an der Tankstelle.', ziel: d => d.geber }], lohn: () => 800, ende: () => { setWanted(0); return 'Der Hehler lässt dich in der Werkstatt untertauchen.'; } },
  { id: 'achat', titel: 'Der gefälschte Achat', geber: 'Gutachterin am Edelsteinmuseum', at: [-1712.4, -1809.9], brief: '„Einer von drei Händlern verkauft gefärbtes Glas als Achat. Sieh dir die Steine an und finde ihn.“',
    vor: d => { d.h = haeuser(d.geber, 3, 40, 900, o => typVon(o) === 'laden' && o.Wc * o.Dc > 120, 90); d.falsch = Math.floor(Math.random() * 3); return d.h.length === 3; },
    schritte: [...[0, 1, 2].map(k => ({ text: d => `Händler ${k + 1} von 3: ${hausName(d.h[k])} – sieh dir den Achat an.`, haus: d => d.h[k], nimm: d => say(d.falsch === k ? 'Der Stein: sehr gleichmäßige Farbe, winzige Luftbläschen, fühlt sich warm an.' : ['Der Stein: feine unregelmäßige Bänder, kühl und schwer in der Hand.', 'Der Stein: matte Bänderung mit kleinen Einschlüssen, kalt wie Stein eben.'][k % 2], 7) })),
      { text: 'Wer verkauft Glas? Geh noch einmal in den Laden des Fälschers.', start: d => { d.mm = d.h.map(o => { const t = tuer(o); return addMarker(t.x, t.z, 0xffd21e, 2.2, { big: true }); }); }, tick: d => { if (!Innen.b) d.raus = true; if (!d.raus) return 0; const k = d.h.indexOf(Innen.b); return k < 0 ? 0 : k === d.falsch ? 'ok' : 'fail:Falscher Verdacht – dieser Händler war ehrlich.'; } }],
    lohn: () => 300, ende: () => 'Luftbläschen und warme Oberfläche: Glas. Gut erkannt!' },
  { id: 'taxi', titel: 'Taxi-Schicht', geber: 'Taxi Allmang', at: [-1095.3, -770.6], brief: '„Drei Fahrgäste warten. Fahr vorsichtig – für Beulen gibt es kein Trinkgeld.“',
    schritte: [{ text: 'Steig in das Taxi.', start: d => { const c = fahrbahn(-1095.3, -770.6); clearAround(c.x, c.z, 8); d.v = spawnVehicle('taxi', c.x, c.z, c.h || 0); d.v.mission = true; d.schaden = 0; d.geld = 0; d.von = c; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 4, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2].flatMap(k => [{ text: `Fahrgast ${k + 1} von 3: hol ihn am Straßenrand ab.`, behalte: 1, auto: 1, halt: 1, ziel: d => (d.a = fern(P(), 180, 520)) },
        { text: d => `Bring den Fahrgast ans Ziel (${m_(dist(d.a, d.b))} m).`, behalte: 1, auto: 1, halt: 1, start: d => { d.b = fern(d.a, 320, 900); d.s0 = d.schaden; }, ziel: d => d.b, zeit: d => dist(d.a, d.b) / 11 + 30, nimm: d => { const f = 12 + dist(d.a, d.b) / W.data.sc * 0.07, tip = d.schaden - d.s0 < 2 ? f * 0.3 : 0; d.geld += f + tip; say(tip ? `Fahrgast: „Angenehme Fahrt!“ +${Math.round(f + tip)} € mit Trinkgeld` : `Fahrgast: „Na ja …“ +${Math.round(f)} €, kein Trinkgeld`, 4); } }])],
    lohn: d => d.geld, ende: () => 'Schicht vorbei.' },
  { id: 'rennen', titel: 'Rennen über die Hochstraße', geber: 'Rennleiter an der B 41', at: [1240, -95], brief: '„Einmal quer durch die Stadt bis ans Ende der Hochstraße. Jede Sekunde unter der Zeit bringt Geld.“',
    vor: d => { const ks = new Map(); for (const e of edgesNear(W.sx / 2, W.sz / 2, 1e6)) if (e.name === 'Nahe-Hoch-Straße') for (const i of [e.a, e.b]) ks.set(i, nodePos(i)); const L = [...ks.values()].filter(n => n.x < d.geber.x - 60).sort((a, b) => b.x - a.x); if (L.length < 4) return false; d.cp = [1, 2, 3, 4, 5, 6].map(k => L[Math.min(L.length - 1, Math.round(k / 6 * (L.length - 1)))]); d.len = 0; let q = d.geber; for (const c of d.cp) { d.len += dist(q, c); q = c; } return true; },
    schritte: [AUTO, ...[0, 1, 2, 3, 4, 5].map(k => ({ text: `Kontrollpunkt ${k + 1} von 6 – gib Gas!`, auto: 1, cp: 1, ziel: d => ({ x: d.cp[k].x, z: d.cp[k].z, r: 11 }), zeit: k ? 0 : d => d.len / 19 + 12, behalteZeit: 1 }))],
    lohn: () => 300 + Math.min(400, Math.round((A.timer || 0) * 12)), ende: () => `${Math.round(A.timer || 0)} Sekunden unter der Zeit.` },
  { id: 'kranken', titel: 'Krankentransport', geber: 'Sanitäter am Stadttheater', at: [173.3, -109.8], brief: '„Ein Verletzter muss in die Klinik. Schnell, aber ohne Stöße!“',
    schritte: [AUTO, { text: 'Fahr den Verletzten zur Klinik – schnell, aber ohne Stöße!', auto: 1, halt: 1, start: d => { d.schaden = 0; d.z = beiHaus(haus(/Klinik für KJPP/)); }, ziel: d => d.z, zeit: d => dist(P(), d.z) / 12 + 40, tick: d => d.schaden > 22 ? 'fail:Der Verletzte hat die Fahrt nicht gut überstanden.' : 0 }],
    lohn: d => 400 - Math.min(150, d.schaden * 6), ende: () => 'Der Verletzte ist in guten Händen.' },
  { id: 'brand', titel: 'Feuer an der Tankstelle', geber: 'Feuerwehr, Wache 1', at: [-937.8, -571.3], brief: '„An der Leergut-Tankstelle brennt ein Auto. Fahr es weg, bevor es hochgeht – und dann nichts wie raus!“',
    schritte: [{ text: 'Das qualmende Auto an der Leergut-Tankstelle: steig ein!', start: d => { const t = haus(/^Leergut Express$/), c = beiHaus(t); d.ort = c; clearAround(c.x, c.z, 8); d.v = spawnVehicle('parsa', c.x, c.z, c.h || 0, { col: 0xb23a2e }); d.v.mission = true; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 4, follow: d.v }), zeit: 75, tick: d => { rauch(d.v); return P().inVeh === d.v ? 'ok' : 0; } },
      { text: d => `Weg von der Tankstelle! Noch ${Math.max(0, 150 - m_(dist(d.v, d.ort)))} m`, behalteZeit: 1, tick: d => { rauch(d.v); return dist(d.v, d.ort) > 150 * W.data.sc ? 'ok' : 0; } },
      { text: 'Raus aus dem Auto und Abstand halten!', behalteZeit: 1, tick: d => { rauch(d.v); return !P().inVeh && dist(P(), d.v) > 24 ? 'ok' : 0; } }],
    lohn: () => 450, ende: d => { hurt(d.v, 999); return 'Die Tankstelle steht noch.'; }, aus: d => { if (d.v && !d.v.wreck) hurt(d.v, 999); } },
  { id: 'amt', titel: 'Behördengang', geber: 'Bürgerbüro der Stadtverwaltung', at: [-697.4, -73.2], brief: '„Für Ihren Antrag fehlen drei Stempel: Stadtverwaltung, Amtsgericht, Polizei. Wir schließen in acht Minuten.“',
    schritte: [['Stadtverwaltung', /Stadtverwaltung/], ['Amtsgericht', /Amtsgericht/], ['Polizeiinspektion', /Polizeiinspektion/]].map(([n, re], k) => ({ text: `Stempel ${k + 1} von 3: geh in die ${n} und hol ihn dir.`, haus: () => haus(re), zeit: k ? 0 : 480, behalteZeit: 1, nimm: () => say(['Sachbearbeiter: „Zimmer 12 … Stempel. Der Nächste!“', 'Rechtspfleger: „Beglaubigt.“', 'Wachhabender: „Führungszeugnis sauber. Bitte sehr.“'][k], 4) })),
    lohn: () => 250, ende: () => 'Antrag vollständig – ein Wunder.' },
  { id: 'einbruch', titel: 'Einbruchserie', geber: 'Der Lange im Zapfhahn', at: [-517.8, 306.5], brief: '„In drei Häusern liegt je ein Umschlag für mich. Kein Aufsehen – wenn jemand die Polizei ruft, ist der Auftrag geplatzt.“',
    vor: d => { d.h = haeuser(d.geber, 3, 80, 800, o => typVon(o) === 'wohnung' && o.Wc * o.Dc > 180 && o.a, 130); d.blick = 0; return d.h.length === 3; },
    schritte: [...[0, 1, 2].map(k => ({ text: d => Innen.b === d.h[k] && Innen.leute.length ? `Jemand ist zu Hause – schnell! ${'▮'.repeat(Math.ceil(d.blick))}${'▯'.repeat(10 - Math.ceil(d.blick))}` : `Umschlag ${k + 1} von 3: ${d.h[k].a}`, haus: d => d.h[k], start: d => { d.blick = 0; }, tick: d => { if (G.wanted > 0) return 'fail:Die Polizei ist dir auf den Fersen.'; if (Innen.b === d.h[k] && Innen.leute.length) { d.blick += G.dt; if (d.blick >= 10) { setWanted(1); return 'fail:Ein Bewohner hat die Polizei gerufen.'; } } return 0; } })),
      { text: 'Bring die Umschläge zum Langen im Zapfhahn.', ziel: d => d.geber }], lohn: () => 350, ende: () => '„Sauber. Wir haben uns nie gesehen.“' },
  { id: 'schlaeger', titel: 'Schläger gesucht', geber: 'Wirt vom Ratsstübchen', at: [-69.4, -223.4], brief: '„Ein Kerl pöbelt seit Tagen die Gäste an. Stell ihn, bevor die Polizei ihn einsammelt.“',
    schritte: [{ text: 'Stell den Pöbler zu Fuß – er rennt weg!', zeit: 100, start: d => { const c = fern(d.geber, 45, 110); const q = spawnPed(c.x, c.z); q.mis = true; q.c0 = 0x8a1f1f; q.c2 = 0x16171a; d.q = q; }, ziel: d => ({ x: d.q.x, z: d.q.z, r: 2.2, follow: d.q, farbe: 0xff3040 }),
      tick: d => { const q = d.q, p = P(), dd = dist(q, p); if (G.peds.indexOf(q) < 0) return 'fail:Der Pöbler ist verschwunden.'; if (q.state !== 'down') { q.state = 'flee'; q.t = 2; if (dd < 30) q.h += clamp(angDiff(q.h, Math.atan2(q.z - p.z, q.x - p.x) + Math.sin(G.t * 1.7) * 0.6), -4 * G.dt, 4 * G.dt); } if (!p.inVeh && dd < 1.5) { knock(q, Math.cos(p.h) * 3, Math.sin(p.h) * 3, 12); return 'ok'; } return 0; } }],
    lohn: () => 300, ende: () => 'Der kommt so schnell nicht wieder.', aus: d => { if (d.q) d.q.mis = false; } },
  { id: 'huhn', titel: 'Hühner einfangen', geber: 'Bäuerin am Schlossberg', at: [-242, -454], brief: '„Meine Hühner sind ausgebüxt! Treib sie zurück in den Garten – geh einfach hinter ihnen her.“',
    schritte: [{ text: d => `Treib die Hühner in den grünen Kreis: ${d.c.filter(c => c.drin).length} von ${d.c.length}`, start: d => { d.garten = { x: d.geber.x, z: d.geber.z, r: 6.5 }; d.c = []; for (let i = 0; i < 200 && d.c.length < 5; i++) { const a = Math.random() * 6.28, r = 16 + Math.random() * 26, x = d.geber.x + Math.cos(a) * r, z = d.geber.z + Math.sin(a) * r; if (!blockedPoint(x, z) && !collideCircle(x, z, 0.8, _o)) d.c.push(huhnNeu(x, z)); } }, ziel: d => ({ ...d.garten, farbe: 0x35e06a }),
      tick: d => { for (const c of d.c) huhnTick(c, G.dt, d.garten); return d.c.length && d.c.every(c => c.drin) ? 'ok' : 0; } }],
    lohn: () => 200, ende: () => '„Alle wieder da! Hier, für die Mühe.“', aus: d => { for (const c of d.c || []) { G.scene.remove(c.g); c.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } } },
  { id: 'liefer', titel: 'Spießbraten-Lieferdienst', geber: 'Spießbratenhaus Kammerhof', at: [-1448.3, 28.2], brief: '„Drei Bestellungen, frisch vom Buchenholz. Kalt will das keiner – beeil dich.“',
    vor: d => { d.h = haeuser(d.geber, 3, 120, 1700, o => o.a && o.Wc * o.Dc > 60, 130); d.geld = 0; return d.h.length === 3; },
    schritte: [0, 1, 2].map(k => ({ text: d => `Bestellung ${k + 1} von 3: ${d.h[k].a} – lauf in die Haustür.`, haus: d => d.h[k], nurTuer: 1, zeit: k ? 0 : d => dist(d.geber, d.h[0]) / 9 + 45, plusZeit: k ? d => dist(d.h[k - 1], d.h[k]) / 9 + 25 : 0, nimm: d => { const g = 45 + Math.min(40, Math.round((A.timer || 0) * 0.8)); d.geld += g; say(`„Noch heiß – danke!“ +${g} €`, 3.5); } })),
    lohn: d => d.geld, ende: () => 'Alle satt.' },
  { id: 'foto', titel: 'Fotosafari', geber: 'Tourist-Information', at: [70, -190], brief: '„Fünf Motive für den neuen Prospekt. Geh nah heran, schau zum Motiv und drück die Aktionstaste.“',
    schritte: [['Christuskirche', /Christuskirche/], ['Stadttheater', /Stadttheater/], ['Industriedenkmal Jakob Bengel', /Jakob Bengel/], ['Felsenkirche', /Felsenkirche/], ['Schloss Oberstein', /Schloss Oberstein/]].map(([n, re], k) => ({ text: d => !P().inVeh && d.o && dist(P(), d.o) < d.nah ? `Motiv ${k + 1} von 5: ${n} – schau hin und drück ${G.isTouch ? 'FOTO' : 'die Aktionstaste (Leertaste)'}` : `Motiv ${k + 1} von 5: ${n} – geh zu Fuß nah heran.`, foto: 1, start: d => { d.o = haus(re); d.nah = Math.max(d.o.Wc, d.o.Dc) / 2 + 34; }, ziel: d => ({ ...tuer(d.o), r: 3.5 }),
      tick: d => { const p = P(); if (p.inVeh || !A.druck || dist(p, d.o) > d.nah) return 0; if (Math.abs(angDiff(p.h, Math.atan2(d.o.z - p.z, d.o.x - p.x))) > 0.75) { say('Du schaust am Motiv vorbei – dreh dich hin.', 2); return 0; } blitz(); say(`Klick! ${n} ist im Kasten.`, 3); return 'ok'; } })),
    lohn: () => 250, ende: () => 'Schöne Bilder – die kommen in den Prospekt.' },
  { id: 'boerse', titel: 'Das große Ding', geber: 'Der Hehler an der Börse', at: () => haus(/b(ö|oe)rse/i), brief: '„Im Schalterraum der Börse steht ein Koffer mit Diamanten. Du holst ihn, die ganze Stadt wird dich jagen – und in Hammerstein auf dem Sportplatz wartet der Alte auf dich.“',
    vor: d => { d.b = haus(/b(ö|oe)rse/i); const kh = haus(/Kulturhaus Hammerstein/); let b = null, bd = 1e18; for (const q of W.data.platz || []) { if (Math.max(q[2], q[3]) < 120 || !kh) continue; const e = (q[0] - kh.x) ** 2 + (q[1] - kh.z) ** 2; if (e < bd) { bd = e; b = q; } } d.platz = b; return !!d.b && !!b; },
    schritte: [{ text: 'Geh in die Börse und nimm den Koffer am Schalter.', haus: d => d.b, punkt: 'theke', nimm: () => { setWanted(4); G.wantedLock = 4; say('ALARM in der Börse! Raus hier – der Hubschrauber ist schon in der Luft.', 5); } },
      { text: 'Bring die Diamanten nach Hammerstein auf den Sportplatz!', start: () => { G.wantedLock = 4; }, ziel: d => ({ x: d.platz[0], z: d.platz[1], r: 9, farbe: 0x35e06a }) }],
    lohn: () => 5000, ende: () => { G.wantedLock = 0; setWanted(0); return 'Der Alte grinst: „Hab ich doch gesagt, Junge – daheim ist daheim.“'; }, aus: () => { G.wantedLock = 0; } },
  { id: 'bus', titel: 'Linienbus', geber: 'Fahrdienstleiter am Bahnhof', at: () => (W.marken || []).find(m => m.n === 'Bahnhof') || welt(-200, 380), brief: '„Der Fahrer ist krank. Sechs Haltestellen, die Leute warten – fahr vorsichtig und pünktlich.“',
    vor: d => { d.h = []; let c = d.geber; const H = (W.data.halt || []).map(h => ({ x: h[0], z: h[1], n: h[2] })); for (let k = 0; k < 6; k++) { let b = null, bd = 1e18; for (const h of H) { if (d.h.includes(h)) continue; const e = dist(h, c); if (e > 150 && e < 900 && e < bd) { bd = e; b = h; } } if (!b) break; d.h.push(b); c = b; } d.geld = 0; return d.h.length >= 4; },
    schritte: [{ text: 'Steig in den Linienbus.', start: d => { const c = curbNear(d.geber.x, d.geber.z, 1.9, 9); clearAround(c.x, c.z, 12); d.v = spawnVehicle('bus', c.x, c.z, c.h || 0); d.v.mission = true; d.schaden = 0; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 5, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2, 3, 4, 5].map(k => ({ text: d => d.h[k] ? `Haltestelle ${k + 1} von ${d.h.length}: ${d.h[k].n}` : '', behalte: 1, auto: 1, halt: 1, ziel: d => d.h[k] ? { ...curbNear(d.h[k].x, d.h[k].z, 1.9, 9), r: 6 } : null, tick: d => d.h[k] ? 0 : 'ok', zeit: k ? 0 : d => dist(d.geber, d.h[0]) / 8 + 45, plusZeit: k ? d => d.h[k] ? dist(d.h[k - 1], d.h[k]) / 8 + 22 : 0 : 0, nimm: d => { d.geld += 35; say('Fahrgäste steigen ein und aus. +35 €', 2.5); } }))],
    lohn: d => d.geld + Math.max(0, 80 - d.schaden * 4), ende: d => d.schaden < 3 ? 'Pünktlich und ohne Kratzer – 80 € Prämie.' : 'Linie geschafft.' },
  { id: 'muell', titel: 'Müllabfuhr', geber: 'Vorarbeiter vom Bauhof', at: [-640, -40], brief: '„Sechs Tonnen stehen noch draußen. Halt bei jeder Adresse an, den Rest machen die Jungs hinten drauf.“',
    vor: d => { d.h = haeuser(d.geber, 6, 60, 800, o => o.a && typVon(o) === 'wohnung', 80); d.geld = 0; return d.h.length === 6; },
    schritte: [{ text: 'Steig in den Müllwagen.', start: d => { const c = curbNear(d.geber.x, d.geber.z, 1.9, 9); clearAround(c.x, c.z, 10); d.v = spawnVehicle('khavar', c.x, c.z, c.h || 0, { col: 0xe07b2a }); d.v.mission = true; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 5, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2, 3, 4, 5].map(k => ({ text: d => `Tonne ${k + 1} von 6: ${d.h[k].a}`, behalte: 1, auto: 1, halt: 1, ziel: d => ({ ...beiHaus(d.h[k], 1.9), r: 6 }), nimm: d => { d.geld += 30; Sfx.play('crash', 0.25); say('Rumms – Tonne geleert. +30 €', 2); } }))],
    lohn: d => d.geld + 60, ende: () => 'Feierabend. Die Straße ist sauber.' },
  { id: 'fahrschule', titel: 'Fahrstunde', geber: 'Fahrlehrer am Stadttheater', at: [215, -150], brief: '„Prüfungsfahrt! Höchstens 50, kein Kratzer, und halt an jedem Punkt ordentlich an. Dreimal geblitzt und du bist durchgefallen.“',
    schritte: [{ text: 'Steig in den Fahrschulwagen.', start: d => { const c = curbNear(d.geber.x, d.geber.z, 1.8, 9); clearAround(c.x, c.z, 9); d.v = spawnVehicle('saba', c.x, c.z, c.h || 0, { col: 0xf4f4f0 }); d.v.mission = true; d.schaden = 0; d.blitz = 0; d.fehler = 0; d.c = [P()]; for (let k = 0; k < 5; k++) d.c.push(fern(d.c[k], 200, 420)); }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 4, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[1, 2, 3, 4, 5].map(k => ({ text: d => `Prüfungspunkt ${k} von 5 – höchstens 50 km/h! Fehler: ${d.fehler} von 3`, behalte: 1, auto: 1, halt: 1, ziel: d => d.c[k], tick: d => { const v = P().inVeh; if (d.schaden > 5) return 'fail:Kratzer am Fahrschulwagen – durchgefallen.'; if (v === d.v && Math.hypot(v.vx, v.vz) > 14.6) { d.blitz += G.dt; if (d.blitz > 1.6) { d.blitz = -2; d.fehler++; blitz(); say('Geblitzt! „Fuß vom Gas, das sind hier 50!“', 3); if (d.fehler >= 3) return 'fail:Dreimal zu schnell – durchgefallen.'; } } else if (d.blitz > 0) d.blitz = 0; return 0; } }))],
    lohn: d => 220 - d.fehler * 50, ende: d => d.fehler ? 'Bestanden, aber knapp.' : 'Fehlerfrei bestanden!' },
  { id: 'abschlepp', titel: 'Abschleppdienst', geber: 'Meister vom Autoservice', at: () => haus(/Autoservice/) || welt(-500, 200), brief: '„Drei Falschparker stehen in der Stadt rum. Fahr mit der Pritsche hin, häng sie an und bring sie auf den Hof. Aber heil!“',
    vor: d => { d.hof = curbNear(d.geber.x, d.geber.z, 1.9, 9); d.geld = 0; return true; },
    schritte: [{ text: 'Steig in den Abschleppwagen.', start: d => { clearAround(d.hof.x, d.hof.z, 10); d.v = spawnVehicle('vanet', d.hof.x, d.hof.z, d.hof.h || 0, { col: 0xf2b01e }); d.v.mission = true; d.schaden = 0; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 4, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2].flatMap(k => [
        { text: `Falschparker ${k + 1} von 3: fahr hin und halt direkt daneben an.`, behalte: 1, auto: 1, halt: 1, start: d => { const c = fern(d.hof, 260, 800); clearAround(c.x, c.z, 7); d.fp = spawnVehicle(['saba', 'paykar', 'mini', 'kombi', 'oldi'][Math.floor(Math.random() * 5)], c.x, c.z, c.h || 0); d.fp.mission = true; d.fp.pristine = false; }, ziel: d => ({ x: d.fp.x, z: d.fp.z, r: 7, follow: d.fp, farbe: 0xff9a1e }), nimm: d => { d.hk = d.fp; d.s0 = d.schaden; Sfx.play('door'); say('Klack – angehängt. Jetzt vorsichtig zum Hof.', 3); } },
        { text: 'Schlepp den Wagen auf den Hof vom Autoservice – nicht rempeln!', behalte: 1, auto: 1, halt: 1, ziel: d => ({ ...d.hof, r: 7 }), tick: d => { const t = d.v, c = d.hk; if (!c || c.gone) return 'fail:Der Falschparker ist weg.'; const ab = t.spec.L / 2 + c.spec.L / 2 + 0.7; c.x = t.x - Math.cos(t.h) * ab; c.z = t.z - Math.sin(t.h) * ab; c.h = t.h; c.vx = t.vx; c.vz = t.vz; c.av = 0; return 0; }, nimm: d => { const g = d.schaden - d.s0 < 3 ? 110 : 70; d.geld += g; removeVehicle(d.hk); d.hk = null; say(`Abgeliefert. +${g} €`, 3); } }])],
    lohn: d => d.geld, ende: () => 'Der Hof ist voll, der Meister zufrieden.', aus: d => { for (const c of [d.hk, d.fp]) if (c && !c.gone) c.mission = false; } },
  { id: 'pizza', titel: 'Pizzabote', geber: 'Pizzabäcker', at: () => haus(/Jalapeños Pizza/) || haus(/Pizz/) || welt(1100, -300), brief: '„Vier Pizzen, vier Adressen, und der Roller steht vor der Tür. Wer zu spät kommt, kriegt kein Trinkgeld!“',
    vor: d => { d.h = haeuser(d.geber, 4, 120, 1100, o => o.a && typVon(o) === 'wohnung', 120); d.geld = 0; return d.h.length === 4; },
    schritte: [{ text: 'Steig auf den Lieferroller.', start: d => { const c = curbNear(d.geber.x, d.geber.z, 1.6, 8); clearAround(c.x, c.z, 6); d.v = spawnVehicle('roller', c.x, c.z, c.h || 0, { col: 0xc21d2b }); d.v.mission = true; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 3, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2, 3].map(k => ({ text: d => `Pizza ${k + 1} von 4: ${d.h[k].a} – lauf in die Haustür.`, haus: d => d.h[k], nurTuer: 1, zeit: k ? 0 : d => dist(d.geber, d.h[0]) / 10 + 40, plusZeit: k ? d => dist(d.h[k - 1], d.h[k]) / 10 + 22 : 0, nimm: d => { const g = 12 + Math.min(18, Math.round((A.timer || 0) * 0.5)); d.geld += g; say(['„Endlich! Riecht gut.“', '„Mit extra Käse? Perfekt.“', '„Stimmt so, Junge.“', '„Noch heiß – danke!“'][k] + ` +${g} €`, 3.2); } }))],
    lohn: d => d.geld + 20, ende: () => 'Alle Pizzen ausgeliefert.' },
  /* ---------------- Aufträge in den äußeren Stadtteilen ---------------- */
  { id: 'kirmes', titel: 'Kirmes in Tiefenstein', geber: 'Kirmesvorstand in Tiefenstein', at: () => ort('Tiefenstein'), brief: '„Morgen ist Kirmes und nix ist da! Hol bei drei Nachbarn im Ort die Sachen ab und bring sie rüber zur Weiherschleife, da wird aufgebaut.“',
    vor: d => { d.o = ort('Tiefenstein'); d.w = haus(/^Weiherschleife$/) || haus(/Weiherschleife/); if (!d.o || !d.w) return false; d.h = haeuser(d.o, 3, 30, 700, o => o.a && typVon(o) === 'wohnung' && o.Wc * o.Dc > 90, 90); return d.h.length === 3; },
    schritte: [...[['die Lichterketten', '„Do, awwer pass uff, die sinn noch vum Oba.“'], ['zwei Kisten Bier', '„Nit unnerwegs schon uffmache, gell!“'], ['den Schwenkgrill', '„Der hot schon dreißig Kirmes iwwerlebt.“']].map(([ware, spruch], k) => ({ text: d => `Abholen ${k + 1} von 3: ${ware} bei ${d.h[k].a}.`, haus: d => d.h[k], nimm: () => say(spruch, 4) })),
      { text: 'Bring alles zur Weiherschleife.', ziel: d => Object.assign(tuer(d.w), { r: 5, farbe: 0x35e06a }) }],
    lohn: () => 350, ende: () => '„Jetzt kann die Kirmes kumme!“' },
  { id: 'mine', titel: 'Steine vom Steinkaulenberg', geber: 'Führer an der Edelsteinmine', at: () => haus(/Edelsteinmine Steinkaulenberg/), brief: '„Frisch aus dem Stollen: eine Kiste Achatmandeln für die Börse in Idar. Die Straße runter ist steil und eng – jeder Rempler kostet dich Geld.“',
    vor: d => { d.b = haus(/b(ö|oe)rse/i); return !!d.b && !!haus(/Edelsteinmine Steinkaulenberg/); },
    schritte: [AUTO, { text: 'Fahr die Kiste zur Diamant- und Edelsteinbörse in Idar – vorsichtig!', auto: 1, halt: 1, start: d => { d.schaden = 0; }, ziel: d => beiHaus(d.b) }],
    lohn: d => Math.max(150, 650 - d.schaden * 6), ende: d => d.schaden > 4 ? 'Ein paar Mandeln sind gesprungen.' : 'Alles heil an der Börse!' },
  { id: 'rallye', titel: 'Stadtteil-Rallye', geber: 'Rallye-Leiter in Algenrodt', at: () => ort('Algenrodt'), brief: '„Einmal quer durch alle Ortsteile: Tiefenstein, Idar, Göttschied, Regulshausen, Nahbollenbach und Ziel in Weierbach. Wer bummelt, verliert.“',
    vor: d => { d.cp = ['Tiefenstein', 'Idar', 'Göttschied', 'Regulshausen', 'Nahbollenbach', 'Weierbach'].map(n => { const o = ort(n); return o ? Object.assign(curbNear(o.x, o.z, 1.7, 9), { n }) : null; }); if (d.cp.some(c => !c)) return false; d.len = 0; let q = d.geber; for (const c of d.cp) { d.len += dist(q, c); q = c; } return true; },
    schritte: [AUTO, ...[0, 1, 2, 3, 4, 5].map(k => ({ text: d => `Kontrollpunkt ${k + 1} von 6: ${d.cp[k].n}.`, auto: 1, cp: 1, ziel: d => ({ x: d.cp[k].x, z: d.cp[k].z, r: 12 }), zeit: k ? 0 : d => d.len * 1.45 / 17 + 40, behalteZeit: 1 }))],
    lohn: () => 600 + Math.min(600, Math.round((A.timer || 0) * 8)), ende: () => `${Math.round(A.timer || 0)} Sekunden unter der Zeit.` },
  { id: 'zug', titel: 'Der Zug wartet nicht', geber: 'Eine Frau mit zwei Koffern in Weierbach', at: () => ort('Weierbach'), brief: '„Mein Zug geht gleich vom Bahnhof Oberstein, und der Bus ist weg! Fahren Sie mich hin – aber bitte heil.“',
    vor: d => { d.bf = (W.marken || []).find(m => m.n === 'Bahnhof') || haus(/^Oberstein Bahnhof$/); return !!d.bf; },
    schritte: [AUTO, { text: 'Hol die Frau ab – halt neben ihr an.', auto: 1, halt: 1, ziel: d => curbNear(d.geber.x, d.geber.z, 1.7, 9), nimm: d => { d.schaden = 0; say('„Schnell, schnell – immer die Nahe rauf!“', 4); } },
      { text: 'Bring sie zum Bahnhof Oberstein, bevor der Zug fährt.', auto: 1, halt: 1, ziel: d => curbNear(d.bf.x, d.bf.z, 1.7, 9), zeit: d => dist(d.geber, d.bf) * 1.4 / 15 + 45 }],
    lohn: d => Math.max(200, 420 + Math.round((A.timer || 0) * 4) - d.schaden * 5), ende: d => d.schaden > 6 ? '„Geschafft – aber mir ist ganz schlecht.“' : '„Sie sind ein Schatz! Gerade noch erwischt.“' },
  { id: 'milch', titel: 'Hofladen-Runde', geber: 'Bäuerin in Mittelbollenbach', at: () => ort('Mittelbollenbach'), brief: '„Fünf Kisten mit Eiern, Milch und Wurst müssen raus: nach Kirchenbollenbach, Nahbollenbach und hier im Ort. Der Transporter steht bereit.“',
    vor: d => { const z = ['Mittelbollenbach', 'Kirchenbollenbach', 'Nahbollenbach'].map(ort); if (z.some(o => !o)) return false; const ok = o => o.a && typVon(o) === 'wohnung'; d.h = [...haeuser(z[0], 2, 40, 500, ok, 120), ...haeuser(z[1], 2, 0, 500, ok, 120), ...haeuser(z[2], 1, 0, 500, ok, 120)]; d.geld = 0; return d.h.length === 5; },
    schritte: [{ text: 'Steig in den Transporter.', start: d => { const c = curbNear(d.geber.x, d.geber.z, 1.7, 8); clearAround(c.x, c.z, 8); d.v = spawnVehicle('van', c.x, c.z, c.h || 0); d.v.mission = true; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 4, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2, 3, 4].map(k => ({ text: d => `Kiste ${k + 1} von 5: ${d.h[k].a} – bring sie an die Haustür.`, haus: d => d.h[k], nurTuer: 1, zeit: k ? 0 : d => dist(d.geber, d.h[0]) / 9 + 50, plusZeit: k ? d => dist(d.h[k - 1], d.h[k]) * 1.4 / 11 + 30 : 0, nimm: d => { d.geld += 45; say(['„Die Eier sind ja noch warm!“', '„Stell’s in den Flur, danke.“', '„Endlich wieder richtige Milch.“', '„Sag der Chefin einen schönen Gruß.“', '„Die Wurst ist die beste weit und breit.“'][k] + ' +45 €', 3.2); } }))],
    lohn: d => d.geld + 60, ende: () => 'Alle Kisten ausgeliefert.' },
  { id: 'paket', titel: 'Paketdienst am Berg', geber: 'Paketzusteller in Göttschied', at: () => ort('Göttschied'), brief: '„Mein Rücken macht nicht mehr mit. Sechs Pakete: drei hier in Göttschied, drei in Regulshausen. Nimm den Wagen.“',
    vor: d => { const a = ort('Göttschied'), b = ort('Regulshausen'); if (!a || !b) return false; const ok = o => o.a && typVon(o) === 'wohnung'; d.h = [...haeuser(a, 3, 40, 600, ok, 110), ...haeuser(b, 3, 0, 600, ok, 110)]; d.geld = 0; return d.h.length === 6; },
    schritte: [{ text: 'Steig in den Paketwagen.', start: d => { const c = curbNear(d.geber.x, d.geber.z, 1.7, 8); clearAround(c.x, c.z, 8); d.v = spawnVehicle('van', c.x, c.z, c.h || 0); d.v.mission = true; }, ziel: d => ({ x: d.v.x, z: d.v.z, r: 4, follow: d.v }), tick: d => P().inVeh === d.v ? 'ok' : 0 },
      ...[0, 1, 2, 3, 4, 5].map(k => ({ text: d => `Paket ${k + 1} von 6: ${d.h[k].a} – lauf zur Haustür.`, haus: d => d.h[k], nurTuer: 1, zeit: k ? 0 : d => dist(d.geber, d.h[0]) / 9 + 50, plusZeit: k ? d => dist(d.h[k - 1], d.h[k]) * 1.4 / 11 + 28 : 0, nimm: d => { d.geld += 35; say('Zugestellt. +35 €', 2.5); } }))],
    lohn: d => d.geld + 50, ende: () => 'Alle Pakete zugestellt.' },
];
function rauch(v) { if (Math.random() < G.dt * 14) FX.fire(v.x + (Math.random() - 0.5) * 2, 1.4, v.z + (Math.random() - 0.5) * 2); }
function blitz() { Sfx.play('coin'); const e = document.getElementById('hurt'); if (e) { e.style.transition = 'none'; e.style.background = '#fff'; e.style.opacity = '0.85'; setTimeout(() => { e.style.transition = 'opacity .5s'; e.style.opacity = '0'; setTimeout(() => { e.style.background = ''; e.style.transition = ''; e.style.opacity = ''; }, 600); }, 60); } }

/* ---------------- Ablauf ---------------- */
const STORY = ['hammerstein', 'kasse', 'kurier', 'achat', 'raub', 'boerse'];      // die Geschichte: ein Kapitel öffnet das nächste; alles andere sind Nebenjobs
const gesperrt = g => { const k = STORY.indexOf(g.d.id), D = S.done || {}; return k > 0 ? !D[STORY[k - 1]] : k < 0 && !D.hammerstein; };
const naechstes = () => { const D = S.done || {}, id = STORY.find(i => !D[i]); return id ? A.geber.find(g => g.d.id === id) : null; };      // erst der Hammerstein-Auftrag, dann öffnet sich der Rest
function geberZeigen(an) { for (const g of A.geber) { const z = an && !gesperrt(g); g.m.g.visible = z; g.m.blip = z ? 'A' : ''; } }
A.init = function () {
  for (const d of DEF) { const q = typeof d.at === 'function' ? d.at() : null, c = q ? curbNear(q.x, q.z, -1.3, 6) : gehweg(d.at[0], d.at[1]), fertig = S.done && S.done[d.id]; const m = addMarker(c.x, c.z, fertig ? 0x6fae9e : 0x19f5d5, 2.6, { blip: 'A' }); A.geber.push({ d, m, x: c.x, z: c.z }); }
  geberZeigen(true);
};
A._start = id => start(A.geber.find(g => g.d.id === id));      // nur für Tests
function start(g) {
  const d = { geber: { x: g.x, z: g.z, r: 3 } }; if (g.d.vor && !g.d.vor(d)) { say('Dieser Auftrag ist gerade nicht möglich.', 3); A.frei = false; return; }
  A.akt = g.d; A.g = g; A.d = d; A.i = -1; A.timer = null; A.altV = null; geberZeigen(false); big(g.d.titel, g.d.geber, 'gold'); say(g.d.geber + ': ' + g.d.brief, 7); sprich(g.d.brief); Sfx.play('coin'); weiter();
}
function aufraeumen() { delMarker(A.m); delMarker(A.im); A.m = A.im = null; const d = A.d; if (d) { for (const m of d.mm || []) delMarker(m); if (d.v) d.v.mission = false; if (A.akt.aus) A.akt.aus(d); } A.akt = null; A.s = null; A.haus = null; A.timer = null; A.d = null; A.frei = false; G.keinSchuss = false; G.aktLabel = ''; objective(''); geberZeigen(true); }
function weiter() {
  delMarker(A.m); delMarker(A.im); A.m = A.im = null; A.haus = null; A.i++; const def = A.akt, d = A.d;
  if (A.i >= def.schritte.length) { const lohn = Math.max(0, Math.round(def.lohn(d))), txt = def.ende ? def.ende(d) : ''; auftragFertig(def.id); A.g.m.g.traverse(o => { if (o.material) o.material.color.set(0x6fae9e); }); A.g.m.color = 0x6fae9e; aufraeumen(); addMoney(EUR(lohn), true); Sfx.play('pass'); big('AUFTRAG ERLEDIGT', '+' + lohn + ' €', 'gold'); { const n = STORY.includes(def.id) ? naechstes() : null; A.weise = !!n; if (def.id === 'boerse') setTimeout(() => big('DIE STADT GEHÖRT DIR', 'Geschichte geschafft – Nebenjobs, Edelsteine und dein Zuhause bleiben.', 'gold'), 4200); say((txt || '') + (n ? ` Nächstes Kapitel: ${n.d.geber} – folge dem Pfeil.` : '') + (def.id === 'hammerstein' && S.done.hammerstein === 1 ? ' Nebenjobs findest du überall (Karte: „A“).' : ''), 8); } return; }
  const s = A.s = def.schritte[A.i]; if (s.start) s.start(d);
  if (s.haus) { A.haus = s.haus(d); if (!A.haus) { if (s.tick && s.tick(d) === 'ok') return weiter(); return A.abbruch('Das Ziel gibt es hier nicht.'); } const t = tuer(A.haus); A.m = addMarker(t.x, t.z, 0xffd21e, 2.2, { big: true }); }
  else if (s.ziel) { const z = s.ziel(d); if (z) A.m = addMarker(z.x, z.z, z.farbe || (s.cp ? 0xff9a1e : 0xffd21e), z.r || 5, { big: true, follow: z.follow }); }
  const zt = (typeof s.zeit === 'function' ? s.zeit(d) : s.zeit) * 1.25, pz = (typeof s.plusZeit === 'function' ? s.plusZeit(d) : s.plusZeit) * 1.25;
  if (zt) A.timer = zt; else if (pz) A.timer = (A.timer || 0) + pz; else if (!s.behalteZeit) A.timer = null;
  G.keinSchuss = !!s.foto; G.aktLabel = s.foto ? 'FOTO' : '';
}
A.abbruch = function (warum) { if (!A.akt) return; aufraeumen(); if (warum) { Sfx.play('fail'); big('AUFTRAG GESCHEITERT', warum, 'red'); } };
A.zielMarke = () => { if (A.akt) return A.im || A.m; const n = A.geber.length ? naechstes() : null; return n ? n.m : null; };      // solange die Geschichte läuft, führt die Linie zum nächsten Kapitel – auch nach einem Neustart
A.update = function (dt) {
  G.dt = dt; G.auftragAn = !!A.akt; G.zeitLaeuft = !!A.akt && A.timer != null; G.keinSchnell = !!A.akt && /^(fahrschule|rennen|rallye|bus|muell|abschlepp)$/.test(A.akt.id); const p = P(); if (!p || p.dead) return; const jetzt = !!(In.press.act || In.act || In.kAct); A.druck = jetzt && !A.aktAlt; A.aktAlt = jetzt;
  if (!A.akt) {
    let nah = null; for (const g of A.geber) if (!gesperrt(g) && Math.hypot(p.x - g.x, p.z - g.z) < 3.2) nah = g;
    if (!nah) A.frei = true; else if (A.frei && !Innen.b && Math.hypot(p.vx, p.vz) < 9) start(nah);
    return;
  }
  const s = A.s, d = A.d, v = p.inVeh;
  if (v) { if (v === A.altV && v.health < A.altH && d.schaden !== undefined) d.schaden += A.altH - v.health; A.altV = v; A.altH = v.health; } else A.altV = null;
  if (A.timer != null) { A.timer -= dt; if (A.timer <= 0) return A.abbruch('Zeit abgelaufen!'); }
  if (d.v && d.v.wreck && A.akt.id !== 'brand') return A.abbruch('Das Fahrzeug ist zerstört.');
  if (d.v && d.v.wreck && A.akt.id === 'brand' && A.i < 2) return A.abbruch('Das Auto ist an der Tankstelle hochgegangen.');
  if (s.tick) { const r = s.tick(d); if (r === 'ok') return weiter(); if (typeof r === 'string' && r.startsWith('fail:')) return A.abbruch(r.slice(5)); }
  let text = typeof s.text === 'function' ? s.text(d) : s.text;
  if (s.behalte && d.v && v !== d.v) { objective('Steig wieder ein: ' + d.v.spec.name + '!'); if (A.m) A.m.g.visible = false; return; } else if (A.m) A.m.g.visible = true;
  if (A.haus) {
    const drin = Innen.b === A.haus;
    if (drin && s.nurTuer) { if (s.nimm) s.nimm(d); return weiter(); }
    if (drin && !A.im) { const q = Innen.punkt(A.haus, s.punkt); A.im = addMarker(q.x, q.z, 0xffd21e, 1.3, { big: true }); } else if (!drin && A.im) { delMarker(A.im); A.im = null; }
    if (drin && A.im && Math.hypot(p.x - A.im.x, p.z - A.im.z) < 1.5) { FX.glint(p.x, p.z); Sfx.play('coin'); if (s.nimm) s.nimm(d); return weiter(); }
    if (drin && !(typeof s.text === 'function')) text = 'Geh zum leuchtenden Punkt im Haus.';
  } else if (s.ziel && (!s.tick || s.auto || s.halt || s.cp)) {
    const m = A.m; if (m && Math.hypot(p.x - m.x, p.z - m.z) < m.r + (s.auto ? 1.5 : 0) && (!s.auto || v) && (!s.halt || Math.hypot(p.vx, p.vz) < 3.5)) { FX.glint(m.x, m.z); Sfx.play('coin'); if (s.nimm) s.nimm(d); return weiter(); }
  }
  objective(text);
};
