// myhood – Stadtleben: die Nahe als Hindernis, Einkaufen an der Theke, Bank, eigenes Zuhause, Edelsteine, Wetter, Zeugen, Sprachausgabe
import { THREE, G, clamp, hash, In } from './core.js';
import { Hoehe, hy, boden, hFlach, hNeig } from './hoehe.js';
import { W, curbNear, edgesNear, nodePos, districtAt } from './world.js';
import { Innen, typVon, istDoener, hausName } from './innen.js';
import { say, big, addMoney, addMarker, delMarker, objective, S, speichern } from './game.js';
import { Auftrag } from './auftrag.js';
import { hurt, hurtPlayer, setWanted, spawnVehicle, removeVehicle, placePlayer, addCrime, waffeGeben } from './actors.js';
import { FX, Sfx } from './fx.js';
import { stilAus } from './figur.js';

export const Leben = { trocken: null, angebot: null, hm: [], regen: false, wT: 60, rufT: 0, blasen: [] };
const EUR = n => Math.round(n) * 1e4, geld = () => Math.floor(G.money / 1e4), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------------- Wasser ---------------- */
const WZ = 40, wgrid = new Map();
function wasserBau() { const w = W.data.wasser; for (let i = 0; i < w.length; i += 6) { const t = [w[i], w[i + 1], w[i + 2], w[i + 3], w[i + 4], w[i + 5]], x0 = Math.min(t[0], t[2], t[4]), x1 = Math.max(t[0], t[2], t[4]), z0 = Math.min(t[1], t[3], t[5]), z1 = Math.max(t[1], t[3], t[5]); for (let cx = Math.floor(x0 / WZ); cx <= Math.floor(x1 / WZ); cx++) for (let cz = Math.floor(z0 / WZ); cz <= Math.floor(z1 / WZ); cz++) { const k = cx * 4096 + cz; let L = wgrid.get(k); if (!L) wgrid.set(k, L = []); L.push(t); } } }
export function imWasser(x, z) {
  const L = wgrid.get(Math.floor(x / WZ) * 4096 + Math.floor(z / WZ)); if (!L) return false;
  for (const t of L) { const d1 = (x - t[2]) * (t[1] - t[3]) - (t[0] - t[2]) * (z - t[3]), d2 = (x - t[4]) * (t[3] - t[5]) - (t[2] - t[4]) * (z - t[5]), d3 = (x - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (z - t[1]); if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) { for (const e of edgesNear(x, z, 4)) { const A = nodePos(e.a), u = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, 0, e.len); if ((x - A.x - e.dx * u) ** 2 + (z - A.z - e.dz * u) ** 2 < (e.w / 2 + 1.6) ** 2) return false; } return true; } }      // auf einer Brücke ist man nicht im Wasser
  return false;
}
function wasser(p) {
  if (Innen.b) return; if (!imWasser(p.x, p.z)) { if (!Leben.trocken) Leben.trocken = { x: p.x, z: p.z }; else if ((p.x - Leben.trocken.x) ** 2 + (p.z - Leben.trocken.z) ** 2 > 4) { Leben.trocken.x = p.x; Leben.trocken.z = p.z; } return; }
  const t = Leben.trocken; if (!t) return; const v = p.inVeh;
  if (v) { FX.glint(v.x, v.z, 2); Sfx.play('crash', 0.7); v.wreck = true; p.inVeh = null; p.onFoot = true; v.driver = null; removeVehicle(v); placePlayer(t.x, t.z); p.health = Math.max(15, p.health - 20); say('Platsch! Das Fahrzeug liegt in der Nahe – über den Fluss geht es nur auf Brücken.', 4.5); }
  else { p.x = t.x; p.z = t.z; p.vx = p.vz = 0; if (!Leben.nassT || G.t - Leben.nassT > 6) { Leben.nassT = G.t; say('Die Nahe ist hier zu tief – nimm eine Brücke.', 3); } }
}

/* ---------------- An der Theke: kaufen, tanken, Bank, Edelsteine ---------------- */
const EDEL = o => /edelstein|mineral|schleif|juwel|schmuck|achat/i.test(o.n || '') || /jewel|gems/.test(o.pk || '');
function angebotFuer(o) {
  const t = typVon(o), n = o.n || '', st = S.steine;
  if (/b(ö|oe)rse/i.test(n)) return st.schliff + st.roh ? { text: `Verkaufen: ${st.schliff} geschliffene (je 180 €), ${st.roh} rohe (je 40 €)`, knopf: 'VERKAUFEN', tun() { const e = st.schliff * 180 + st.roh * 40; st.schliff = st.roh = 0; addMoney(EUR(e)); say(`Makler: „Schöne Ware.“ +${e} €`, 4); } } : { text: 'Börse: Bring Edelsteine mit – rohe findest du an den Felsen, schleifen lässt du sie im Edelsteinladen.', knopf: '' };
  if (HAENDLER.test(n)) { const A = G.ars, L = [
    ['Baseballschläger', 80, () => !A.wf.schlaeger, () => waffeGeben('schlaeger')],
    ['Pistole mit 24 Schuss', 300, () => !A.wf.pistole, () => waffeGeben('pistole', 24)],
    ['Schrotflinte mit 12 Patronen', 700, () => !A.wf.schrot, () => waffeGeben('schrot', 12)],
    ['Maschinenpistole mit 60 Schuss', 1400, () => !A.wf.mp, () => waffeGeben('mp', 60)],
    ['Munition für alles, was du hast', 120, () => A.wf.pistole || A.wf.schrot || A.wf.mp, () => { const k = A.akt; if (A.wf.pistole) waffeGeben('pistole', 24); if (A.wf.schrot) waffeGeben('schrot', 12); if (A.wf.mp) waffeGeben('mp', 60); A.akt = k; }]].filter(e => e[2]());
    if (!L.length) return { text: 'Händler: „Mehr hab ich nicht.“', knopf: '', haendler: true };
    const e = L[(Leben.hIdx || 0) % L.length]; return { text: `Unter der Theke: ${e[0]} – ${e[1]} €${L.length > 1 ? ' · anderes Angebot: Q bzw. WAFFE' : ''}`, knopf: 'KAUFEN', preis: e[1], haendler: true, tun() { e[3](); Leben.hIdx = 0; say('Händler: „Von mir hast du das nicht.“', 3); } }; }
  if (o.pk === 'bank') { const g = geld(); return g > 0 ? { text: `Einzahlen: ${g} € aufs Konto (Kontostand ${S.bank} €)`, knopf: 'EINZAHLEN', tun() { S.bank += g; addMoney(-EUR(g), true); say(`Eingezahlt. Auf dem Konto: ${S.bank} € – das nimmt dir keiner weg.`, 4); } } : S.bank > 0 ? { text: `Abheben: ${Math.min(500, S.bank)} € (Kontostand ${S.bank} €)`, knopf: 'ABHEBEN', tun() { const a = Math.min(500, S.bank); S.bank -= a; addMoney(EUR(a)); } } : { text: 'Bank: Hier ist dein Geld sicher vor Krankenhaus und Polizei.', knopf: '' }; }
  if (EDEL(o) && t !== 'museum') return st.roh ? { text: `Schleifen lassen: ${st.roh} Rohsteine für je 20 €`, knopf: 'SCHLEIFEN', preis: st.roh * 20, tun() { st.schliff += st.roh; say(`Schleifer: „${st.roh} Stück, sauber facettiert. An der Börse gibt es dafür gutes Geld.“`, 5); st.roh = 0; } } : { text: st.schliff ? `Du hast ${st.schliff} geschliffene Steine – verkauf sie an der Börse in Idar.` : 'Edelsteinschleifer: Bring Rohsteine – sie liegen an den Felsen der Stadt.', knopf: '' };
  if (o.pk === 'fuel') { const v = G.lastCar; return v && !v.wreck && v.health < 99 ? { text: `Reparatur für ${v.spec.name}: 40 €`, knopf: 'REPARIEREN', preis: 40, tun() { v.health = 100; say('Tankwart: „Läuft wieder wie neu.“', 3); } } : { text: 'Tankstelle: Hier wird dein letztes Fahrzeug repariert, wenn es Beulen hat.', knopf: '' }; }
  const heil = (was, preis, spruch) => ({ text: G.player.health < 99 ? `${was}: ${preis} € – Gesundheit wieder voll` : `${was}: ${preis} € (du bist gerade fit)`, knopf: G.player.health < 99 ? 'KAUFEN' : '', preis, tun() { G.player.health = 100; say(spruch, 3.5); } });
  if (t === 'lokal') return istDoener(o) ? heil('Döner mit allem', 7, '„Mit scharf? Lass es dir schmecken!“') : o.pk === 'bakery' ? heil('Belegtes Brötchen', 4, '„Frisch geschmiert, bitte sehr.“') : /pub|bar/.test(o.pk) ? heil('Ein Bier und eine Frikadelle', 6, '„Wohl bekomm’s!“') : heil('Tagesgericht', 11, '„Guten Appetit!“');
  if (t === 'laden' && (o.pk === 'supermarket' || o.pk === 'pharmacy' || o.pk === 'convenience' || o.pk === 'kiosk')) return heil(o.pk === 'pharmacy' ? 'Verbandszeug' : 'Proviant', o.pk === 'pharmacy' ? 10 : 6, '„Macht dann … stimmt so.“');
  return null;
}
const HAENDLER = /Secondhandshop Tolstefans|Casino Spielothek|Palacio Granada/;
function theke(p) {
  const o = Innen.b; let a = null;
  if (o && Innen.merk.theke && !(Auftrag.akt && Auftrag.haus === o)) { const q = Innen.punkt(o, 'theke'); if (Math.hypot(p.x - q.x, p.z - q.z) < 1.8) a = angebotFuer(o); }
  G.beimHaendler = !!(a && a.haendler); if (G.beimHaendler && In.press.waffe) { In.press.waffe = false; Leben.hIdx = (Leben.hIdx || 0) + 1; a = angebotFuer(o); }
  if (a) { Leben.angebot = a; if (!Auftrag.akt) objective(a.text); G.aktLabel = a.knopf; if (a.knopf && Auftrag.druck) { if (a.preis && geld() < a.preis) { say('Dafür reicht dein Geld nicht.', 2.5); Sfx.play('fail'); } else { if (a.preis) addMoney(-EUR(a.preis), true); a.tun(); Sfx.play('cash'); speichern(); } } }
  else if (Leben.angebot) { Leben.angebot = null; if (!Auftrag.akt) { objective(''); G.aktLabel = ''; } }
}

/* ---------------- Eigenes Zuhause ---------------- */
const ANGEBOTE = [['Hammerstein', /Kulturhaus Hammerstein/, 3500], ['Oberstein', /Deutsches Mineralienmuseum/, 6000], ['Idar', /Deutsches Edelsteinmuseum/, 5000], ['Enzweiler', /Kindertagesstätte Enzweiler/, 3000]];
const HEIM = 'Tiefensteiner Straße 248';
function hausInit() {
  Leben.zuKauf = [];
  for (const [ort, re, preis] of ANGEBOTE) { const m = W.buildings.find(o => re.test(o.n)); if (!m) continue; let b = null, bd = 1e18; for (const o of W.buildings) { if (o.n || !o.a || typVon(o) !== 'wohnung' || o.Wc * o.Dc < 200 || o.Wc * o.Dc > 560) continue; const d = dist(o, m); if (d > 45 && d < bd) { bd = d; b = o; } } if (b) Leben.zuKauf.push({ o: b, ort, preis }); }
  const heim = W.buildings.find(b => b.a === HEIM); if (heim) { heim.typ = 'wohnung'; S.haus = heim.i; S.hausA = HEIM; Leben.zuKauf = []; if (!S.garage) S.garage = ['kombi', 0x2f5fa8]; else if (!S.garage[1]) S.garage[1] = 0x2f5fa8; }      // der Charakter wohnt in Tiefenstein
  if (S.haus != null) { const o = W.buildings[S.haus]; if (!S.hausA || !o || o.a !== S.hausA) { const f = S.hausA ? W.buildings.find(b => b.a === S.hausA && typVon(b) === 'wohnung') : null; S.haus = f ? f.i : null; } }      // Zuhause über die Adresse wiederfinden (Hausnummern im Datensatz können sich verschieben)
  const neu = S.haus == null;
  if (neu) { const k = Leben.zuKauf.find(k => k.ort === 'Idar') || Leben.zuKauf[0]; if (k) { S.haus = k.o.i; S.hausA = k.o.a; } }      // vorläufiges Zuhause, bis Tiefenstein (Tiefensteiner Straße 248) auf der Karte ist
  hausMarken();
  if ((!neu || heim) && S.haus != null && W.buildings[S.haus]) { const o = W.buildings[S.haus], p = G.player; p.x = o.x + (o.Dc / 2 + 1.6) * o.sR; p.z = o.z + (o.Dc / 2 + 1.6) * o.cR; if (S.garage) { const c = curbNear(o.x, o.z, 1.7, 7); spawnVehicle(S.garage[0], c.x, c.z, c.h || 0, { col: S.garage[1] }); } }
}
function hausMarken() {
  for (const m of Leben.hm) delMarker(m); Leben.hm = [];
  const tuer = o => [o.x + (o.Dc / 2 + 1.4) * o.sR, o.z + (o.Dc / 2 + 1.4) * o.cR];
  if (S.haus != null && W.buildings[S.haus]) { const [x, z] = tuer(W.buildings[S.haus]); Leben.hm.push(addMarker(x, z, 0xffffff, 1.6, { blip: 'H', big: true })); }
  else for (const k of Leben.zuKauf) { const [x, z] = tuer(k.o); Leben.hm.push(addMarker(x, z, 0x35e06a, 1.6, { blip: 'H' })); }
}
function zuhause(p) {
  const o = Innen.b; if (!o || Auftrag.akt) return; const eigen = S.haus === o.i, k = Leben.zuKauf.find(k => k.o === o); if (!eigen && (!k || S.haus != null)) return;
  if (!Leben.bett || Leben.bettHaus !== o) { Leben.bett = Innen.punkt(o); Leben.bettHaus = o; delMarker(Leben.bm); Leben.bm = addMarker(Leben.bett.x, Leben.bett.z, eigen ? 0xffffff : 0x35e06a, 1.2, { blip: '' }); }
  const nah = Math.hypot(p.x - Leben.bett.x, p.z - Leben.bett.z) < 1.7;
  if (!eigen) { objective(`Zu verkaufen: ${o.a}, ${k.ort} – ${k.preis} €. ${nah ? '' : 'Geh zum grünen Punkt.'}`); G.aktLabel = nah ? 'KAUFEN' : ''; if (nah && Auftrag.druck) { if (geld() + S.bank < k.preis) { say(`Dir fehlen ${k.preis - geld() - S.bank} €.`, 3); Sfx.play('fail'); } else { let r = k.preis; const bar = Math.min(r, geld()); addMoney(-EUR(bar), true); r -= bar; S.bank -= r; S.haus = o.i; S.hausA = o.a; speichern(); hausMarken(); Sfx.play('pass'); big('DEIN ZUHAUSE', o.a + ', ' + k.ort, 'gold'); say('Hier kannst du schlafen, speichern und dein Fahrzeug vor der Tür abstellen.', 6); Leben.bettHaus = null; } } }
  else { objective(nah ? 'Zuhause: schlafen bis zum Morgen (heilt, speichert, die Polizei vergisst kleine Sachen)' : 'Dein Zuhause. Zum Schlafen geh zum weißen Punkt.'); G.aktLabel = nah ? 'SCHLAFEN' : ''; if (nah && Auftrag.druck) { p.health = 100; G.tod = 7; if (G.wanted <= 2) setWanted(0); const v = G.lastCar; S.garage = v && !v.wreck && !v.gone && dist(v, o) < 70 && v.spec.kind !== 'police' ? [v.type, v.col] : S.garage; speichern(); Sfx.play('pass'); say(S.garage ? `Guten Morgen! Gespeichert. Vor der Tür steht dein ${v && !v.gone ? v.spec.name : 'Fahrzeug'}.` : 'Guten Morgen! Gespeichert.', 4); } }
}
function hausAus() { if (Leben.bm && !Innen.b) { delMarker(Leben.bm); Leben.bm = null; Leben.bettHaus = null; if (!Auftrag.akt && !Leben.angebot) { objective(''); G.aktLabel = ''; } } }

/* ---------------- Wetter: Regen macht die Straße rutschig; nachts ist weniger los ---------------- */
// Regen von oben gesehen: kurze, unregelmäßige Fäden und Tropfenringe auf dem Boden (kein Streifenmuster)
const RG = { a: 0, ringe: [], cv: null };
function regenBild(dt) {
  const cv = RG.cv || (RG.cv = document.getElementById('regen')); if (!cv || !cv.getContext) return;
  RG.a += ((Leben.regen && !Innen.b ? 1 : 0) - RG.a) * Math.min(1, dt * 0.8); cv.style.opacity = RG.a < 0.02 ? 0 : 1; if (RG.a < 0.02) return;
  const w = Math.ceil(innerWidth / 2), h = Math.ceil(innerHeight / 2); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d'); c.clearRect(0, 0, w, h); c.fillStyle = `rgba(30,40,62,${0.14 * RG.a})`; c.fillRect(0, 0, w, h);
  const n = Math.round(w * h / 1800 * RG.a); c.lineWidth = 1; c.strokeStyle = `rgba(205,222,245,${0.3 * RG.a})`; c.beginPath();
  for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, l = 3 + Math.random() * 6; c.moveTo(x, y); c.lineTo(x - l * 0.22, y + l); } c.stroke();
  for (let i = Math.round(n * dt * 3.5 + Math.random()); i > 0; i--) RG.ringe.push([Math.random() * w, Math.random() * h, 0, 0.25 + Math.random() * 0.2]);
  for (let i = RG.ringe.length - 1; i >= 0; i--) { const r = RG.ringe[i]; r[2] += dt; const k = r[2] / r[3]; if (k >= 1) { RG.ringe.splice(i, 1); continue; } c.strokeStyle = `rgba(215,230,250,${0.3 * (1 - k) * RG.a})`; c.beginPath(); c.ellipse(r[0], r[1], 0.6 + k * 2.6, 0.5 + k * 2, 0, 0, 6.3); c.stroke(); }
}
function wetter(dt) {
  Leben.wT -= dt; if (Leben.wT <= 0) { const war = Leben.regen; Leben.regen = !Leben.regen && Math.random() < 0.35; if (war && !Leben.regen) Leben.nachRegen = G.t + 90; Leben.wT = Leben.regen ? 50 + Math.random() * 70 : 90 + Math.random() * 150; const e = document.getElementById('regen'); if (e) e.classList.toggle('an', Leben.regen); if (G.started) say(Leben.regen ? 'Es fängt an zu regnen – die Straße wird rutschig.' : (G.nass < 1 ? 'Der Regen lässt nach.' : ''), 3); }
  regenBild(dt);
  G.nass = Leben.regen ? 0.68 : 1; G.dichte = G.night > 0.6 ? 0.4 : Leben.regen ? 0.7 : 1;
}

/* ---------------- Zeugen: Passanten rufen etwas – und manchmal die Polizei ---------------- */
// Sprüche im Idar-Obersteiner Platt (aus Emils Sammlung „Sprüche und Redensarten im Idar-Obersteiner Platt“)
const RUFE = ['Mach kää Fisimatente!', 'Kumm, schwätz kää Blech!', 'Do kriehscht jo de Pimpernell!', 'Basch uff, wo de hinstolperscht!', 'Guck mol, wie der do runnerrennt, als wär de Deiwel hinner em her!', 'Dat isch e richtiger Sprischklobber!', 'Der lacht widder newer et Nist!'];
const GRUSS = ['Ei gude, wie geht’s dann so?', 'Moien! Alles im Lot bei eich?', 'Ei, wen sieh ich dann do!', 'Na, wohin des Wegs so eilig?', 'Ich muss widder weider, mir sehn uns!', 'Scheene Gruß deheim, gell?', 'Mach’s gut un loss dich nit ärjere!', 'Nit lang fackele, einfach mache!', 'Et kummt, wie’t kummt – un et isch noch immer gut gange.', 'Wat nix koscht, dat isch aa nix.', 'Loß dich nit verrückt mache, dat renkt sich widder ei.', 'Do haschte awwer schwer ze schleppe!', 'Die Kinner sin heit widder ganz wiwelich.', 'Heit gibt’s Räijwe on Dräähurjel!', 'Dat basst wie de Deckel uff de Dippche!'];
const NASS = ['Dat isch e Wedder heit, do kann mer jo käm Hund vor die Dür jage.', 'Zieh dich warm aa, et zieht wie Hechtsupp!', 'Heit pfeift de Wind awwer widder ordentlich durch’t Nahetal.'], SONNE = ['Endlich mol e bissi Sunn, do geht’s Herz widder uff.', 'Wat e Hitz! Do schmilzt mer jo uff de Gaß!'], MARKT = ['Wat e Betrieb heit in de Stadt, mer meint, et gäb wat ummesunscht!', 'Wat nix koscht, dat isch aa nix.'];
/** im Vorbeigehen sagt ab und zu jemand etwas – je nach Wetter und Ort */
function plausch(dt) {
  const p = G.player; Leben.plT = (Leben.plT ?? 12) - dt; if (Leben.plT > 0 || Innen.b || p.inVeh || G.wanted > 0) return; Leben.plT = 4;
  let b = null, bd = 49; for (const q of G.peds) { if (q.isPlayer || q.innen || q.mis || q.state !== 'walk') continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; b = q; } } if (!b) return;
  const L = Leben.regen ? NASS : W.markt && Math.hypot(p.x - W.markt.x, p.z - W.markt.z) < 70 && Math.random() < 0.6 ? MARKT : Leben.nachRegen > G.t ? SONNE : GRUSS; blase(b, L[Math.floor(Math.random() * L.length)]); b.wait = 2.2; Leben.plT = 16 + Math.random() * 14;
}
/* ---- Gesprochene Sprüche: fertige Aufnahmen (ElevenLabs) aus stimmen.json, drei Stimmen: a = älterer Mann, c = Frau, d = junger Mann ---- */
const ST = { d: null, nr: null, puf: new Map(), laed: false, letzte: 0 };
function stimmenLaden() { if (ST.laed) return; ST.laed = true; fetch('stimmen.json').then(r => r.json()).then(d => { ST.nr = new Map(d.t.map((x, i) => [x, i])); ST.d = d.v; }).catch(() => { }); }
function stimme(q, text) { if (!ST.d) { stimmenLaden(); return; } const c = Sfx.ctx; if (!c || !Sfx.on || S.stumm) return; const i = ST.nr.get(text); if (i === undefined || G.t - ST.letzte < 0.6) return;
  if (!q.stil) q.stil = stilAus(1 + Math.floor(Math.random() * 1e9), q.c0, q.c2); if (q.sv === undefined) q.sv = Math.random() < 0.45 ? 'a' : 'd'; let s = q.stil.w ? 'c' : q.sv; if (!ST.d[s][i]) s = s === 'a' ? 'd' : s; const roh = ST.d[s][i]; if (!roh) return; ST.letzte = G.t;
  const p = G.player, laut = clamp(1.15 - Math.hypot(q.x - p.x, q.z - p.z) / 30, 0.2, 1) * 1.6, spiel = buf => { try { const n = c.createBufferSource(), g = c.createGain(); n.buffer = buf; g.gain.value = laut; n.connect(g); g.connect(Sfx.master || c.destination); n.start(); } catch (e) { } }, key = s + i, da = ST.puf.get(key);
  if (da) { spiel(da); return; } try { const b = atob(roh), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k); c.decodeAudioData(u.buffer, buf => { ST.puf.set(key, buf); spiel(buf); }, () => { }); } catch (e) { } }
function blase(q, text, farbe) { stimme(q, text); const e = document.createElement('div'); e.className = 'ruf'; e.textContent = text; if (farbe) e.style.borderColor = farbe; document.getElementById('hud').appendChild(e); Leben.blasen.push({ e, q, t: 2.6 }); }
const _v = new THREE.Vector3();
function blasen(dt) { for (let i = Leben.blasen.length - 1; i >= 0; i--) { const b = Leben.blasen[i]; b.t -= dt; if (b.t <= 0) { b.e.remove(); Leben.blasen.splice(i, 1); continue; } _v.set(b.q.x, 2.4 + boden(b.q.x, b.q.z) + (b.q.fy || 0), b.q.z).project(G.camera); b.e.style.transform = `translate(-50%,-100%) translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight - 8}px)`; b.e.style.opacity = Math.min(1, b.t * 2); } }
function zeuge(x, z, r) {
  if (G.t < Leben.rufT || Innen.b) return; const p = G.player; let b = null, bd = 1e18; for (const q of G.peds) { if (q.isPlayer || q.innen || q.state === 'down') continue; const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < r * r && d < bd && Math.hypot(q.x - p.x, q.z - p.z) < G.viewR) { bd = d; b = q; } }
  if (!b) return; Leben.rufT = G.t + 5 + Math.random() * 5;
  if (Math.random() < 0.1 && G.wanted < 2) { blase(b, 'Mach kää Fisimatente – ich ruf die Polizei!', '#ff5a4a'); const q = b; setTimeout(() => { if (q.state !== 'down' && G.peds.includes(q) && !G.player.dead) { addCrime(6); if (G.wanted) say('Ein Zeuge hat dich gemeldet.', 2.5); } }, 2600); }
  else blase(b, RUFE[Math.floor(Math.random() * RUFE.length)]);
}

/* ---------------- Sprachausgabe für Auftraggeber (wenn das Gerät Deutsch vorlesen kann) ---------------- */
export function sprich(t) { try { if (!Sfx.on || !('speechSynthesis' in window) || S.stumm) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/[„“"]/g, '')); u.lang = 'de-DE'; u.rate = 1.05; u.volume = 0.9; speechSynthesis.speak(u); } catch (e) { } }

Leben.init = function () { stimmenLaden(); wasserBau(); hausInit(); for (const o of W.buildings) if (HAENDLER.test(o.n || '')) addMarker(o.x + (o.Dc / 2 + 2) * o.sR, o.z + (o.Dc / 2 + 2) * o.cR, 0xff3040, 1.1, { blip: 'W' }); G.ev.zeuge = zeuge; G.ev.ruf = blase; G.nass = 1; G.dichte = 1; };
Leben.update = function (dt) { const p = G.player; if (!p || p.dead) return; wasser(p); theke(p); zuhause(p); hausAus(); wetter(dt); blasen(dt); };

/* ---------------- Fußballspiel auf dem Hammersteiner Platz ---------------- */
const FB = { an: false, sp: [], ball: null, tore: [0, 0], g: null };
function fbPlatz() { if (FB.pl !== undefined) return FB.pl; const kh = W.buildings.find(o => /Kulturhaus Hammerstein/.test(o.n)); let b = null, bd = 1e18; for (const q of W.data.platz || []) { if (Math.max(q[2], q[3]) < 120) continue; const d = kh ? (q[0] - kh.x) ** 2 + (q[1] - kh.z) ** 2 : 0; if (d < bd) { bd = d; b = q; } } if (!b) return FB.pl = null; const rr = b[4] + (b[3] > b[2] ? Math.PI / 2 : 0); return FB.pl = { x: b[0], z: b[1], L: Math.max(b[2], b[3]) - 4, B: Math.min(b[2], b[3]) - 4, c: Math.cos(rr), s: Math.sin(rr) }; }
const fbW = (P, u, v) => [P.x + u * P.c + v * P.s, P.z - u * P.s + v * P.c];
function fussball(dt) {
  const P = fbPlatz(); if (!P) return; const p = G.player, d = Math.hypot(p.x - P.x, p.z - P.z);
  if (!FB.an && d < 230) {
    FB.an = true; FB.g = new THREE.Group(); G.scene.add(FB.g); FB.sp = []; FB.tore = [0, 0];
    const fig = (c, kopf) => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.7), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })), b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), new THREE.MeshStandardMaterial({ color: kopf, roughness: 0.7 })); a.position.y = 1.0; b.position.y = 1.72; a.castShadow = true; g.add(a, b); FB.g.add(g); return g; };
    const FORM = [[-0.46, 0], [-0.3, -0.3], [-0.3, 0.3], [-0.32, 0], [-0.12, -0.36], [-0.12, 0.36], [-0.1, 0], [0.08, -0.22], [0.08, 0.22], [0.22, -0.1], [0.24, 0.12]];
    for (let t = 0; t < 2; t++) FORM.forEach(([u, v], i) => FB.sp.push({ t, i, hu: (t ? -u : u) * P.L, hv: v * P.B, u: (t ? -u : u) * P.L, v: v * P.B, g: fig(i === 0 ? 0x1c1c1f : t ? 0xd9342b : 0xf4f1e6, [0xd9a47a, 0x8a5a3a, 0xe6c29a][i % 3]) }));
    FB.sr = { u: 0, v: 4, g: fig(0xf2d21e, 0xd9a47a) }; FB.ball = { u: 0, v: 0, vu: 0, vv: 0, g: new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })) }; FB.ball.g.castShadow = true; FB.g.add(FB.ball.g);
    for (let k = 0; k < 14; k++) { const z = fig([0x2f3b55, 0x8a3b3b, 0x4a7a4a, 0xb5892e, 0x3d4047][k % 5], 0xd9a47a), [x, y] = fbW(P, (k - 6.5) * 2.2, P.B / 2 + 3.5); z.position.set(x, 0.1 + hy(x, y), y); }
  }
  if (FB.an && d > 330) { G.scene.remove(FB.g); FB.g.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); FB.an = false; return; }
  if (!FB.an) return; const b = FB.ball, hl = P.L / 2, hb = P.B / 2;
  b.u += b.vu * dt; b.v += b.vv * dt; const k = Math.exp(-0.9 * dt); b.vu *= k; b.vv *= k; if (Math.abs(b.v) > hb) { b.v = Math.sign(b.v) * hb; b.vv *= -0.6; }
  if (Math.abs(b.u) > hl) { if (Math.abs(b.v) < 6.6) { const t = b.u > 0 ? 0 : 1; FB.tore[t]++; if (d < 150) { say(`TOR für ${t ? 'Enzweiler' : 'Hammerstein'}! Es steht ${FB.tore[0]} : ${FB.tore[1]}`, 3.5); Sfx.tone(2900, 0.7, 'square', 0.03, 2500); Sfx.burst(1.6, 0.12, 'bandpass', 900); } b.u = b.v = b.vu = b.vv = 0; for (const s of FB.sp) { s.u = s.hu; s.v = s.hv; } } else { b.u = Math.sign(b.u) * hl; b.vu *= -0.6; } }
  // Spieler fährt oder läuft über den Platz: der Ball springt weg
  { const rx = p.x - P.x, rz = p.z - P.z, pu = rx * P.c - rz * P.s, pv = rx * P.s + rz * P.c; if (Math.hypot(pu - b.u, pv - b.v) < (p.inVeh ? 2.6 : 1.0)) { const sp = Math.hypot(p.vx, p.vz) + 6; b.vu = (b.u - pu) * sp * 0.6 + (p.vx * P.c - p.vz * P.s); b.vv = (b.v - pv) * sp * 0.6 + (p.vx * P.s + p.vz * P.c); } }
  for (const t of [0, 1]) { const mann = FB.sp.filter(s => s.t === t && s.i > 0).sort((x, y) => Math.hypot(x.u - b.u, x.v - b.v) - Math.hypot(y.u - b.u, y.v - b.v)), ri = t ? -1 : 1;
    FB.sp.filter(s => s.t === t).forEach(s => { let zu, zv, v = 4.2; const jagt = s === mann[0] || s === mann[1];
      if (s.i === 0) { zu = -ri * (hl - 1.5); zv = clamp(b.v, -3.2, 3.2); v = 3.4; } else if (jagt) { zu = b.u - ri * 0.4; zv = b.v; v = s === mann[0] ? 6.2 : 5.2; } else { zu = clamp(s.hu + b.u * 0.45, -hl + 2, hl - 2); zv = clamp(s.hv + b.v * 0.25, -hb + 1, hb - 1); }
      const du = zu - s.u, dv = zv - s.v, dd = Math.hypot(du, dv); if (dd > 0.2) { s.u += du / dd * Math.min(v * dt, dd); s.v += dv / dd * Math.min(v * dt, dd); s.h = Math.atan2(dv, du); s.lauf = true; } else s.lauf = false;
      if (Math.hypot(s.u - b.u, s.v - b.v) < 0.9 && Math.hypot(b.vu, b.vv) < 9) { const tu = ri * hl - b.u, tv = (Math.random() - 0.5) * 9 - b.v, tl = Math.hypot(tu, tv) || 1, kraft = s.i === 0 ? 20 : Math.abs(tu) < 22 ? 21 : 9 + Math.random() * 8, st = (Math.random() - 0.5) * 0.5; b.vu = (tu / tl * Math.cos(st) - tv / tl * Math.sin(st)) * kraft; b.vv = (tv / tl * Math.cos(st) + tu / tl * Math.sin(st)) * kraft; }
      const [x, z] = fbW(P, s.u, s.v); s.g.position.set(x, hy(x, z) + 0.1 + (s.lauf ? Math.abs(Math.sin(G.t * 11 + s.i)) * 0.15 : 0), z); s.g.rotation.y = -((s.h || 0) + Math.atan2(-P.s, P.c)); }); }
  FB.sr.u += (b.u * 0.7 - FB.sr.u) * dt; FB.sr.v += (b.v * 0.5 + 5 - FB.sr.v) * dt; { const [x, z] = fbW(P, FB.sr.u, FB.sr.v); FB.sr.g.position.set(x, 0.1 + hy(x, z), z); }
  const [bx, bz] = fbW(P, b.u, b.v); b.g.position.set(bx, hy(bx, bz) + 0.42 + Math.min(1.2, Math.hypot(b.vu, b.vv) * 0.04) * Math.abs(Math.sin(G.t * 6)), bz);
}

/* ---------------- Zug auf der Nahetalbahn: fährt hin und her, hält am Bahnhof ---------------- */
const ZG = { s: 0, ri: 1, halt: 0, g: null };
function zugInit() {
  let best = null, bl = 0; for (const l of W.data.bahn || []) { let len = 0; for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (len > bl) { bl = len; best = l; } } if (!best || bl < 200) return;
  ZG.l = best; ZG.cum = [0]; for (let i = 1; i < best.length; i++) ZG.cum.push(ZG.cum[i - 1] + Math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1])); ZG.len = bl; ZG.s = bl * 0.3;
  const bf = (W.marken || []).find(m => m.n === 'Bahnhof'); ZG.bf = -1; if (bf) { let bd = 90 * 90; for (let i = 0; i < best.length; i++) { const d = (best[i][0] - bf.x) ** 2 + (best[i][1] - bf.z) ** 2; if (d < bd) { bd = d; ZG.bf = ZG.cum[i]; } } }
  ZG.g = new THREE.Group(); ZG.w = []; const rot = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.5, metalness: 0.2 }), grau = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.6 }), glas = new THREE.MeshStandardMaterial({ color: 0x0d1620, roughness: 0.2 });
  for (let k = 0; k < 3; k++) { const w = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(15, 3.2, 3.3), rot), d = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.3, 2.9), grau), f = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.9, 3.34), glas); a.position.y = 2.0; d.position.y = 3.75; f.position.y = 2.6; a.castShadow = true; w.add(a, d, f); ZG.g.add(w); ZG.w.push(w); }
  G.scene.add(ZG.g);
}
function zugPunkt(s) { s = clamp(s, 0, ZG.len); let i = 1; while (i < ZG.cum.length - 1 && ZG.cum[i] < s) i++; const a = ZG.l[i - 1], b = ZG.l[i], f = (s - ZG.cum[i - 1]) / ((ZG.cum[i] - ZG.cum[i - 1]) || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])]; }
function zug(dt) {
  if (!ZG.g) return; if (ZG.halt > 0) ZG.halt -= dt; else { const alt = ZG.s; ZG.s += ZG.ri * 24 * dt; if (ZG.bf >= 0 && (alt - ZG.bf) * (ZG.s - ZG.bf) < 0) ZG.halt = 9; if (ZG.s > ZG.len - 25) { ZG.ri = -1; ZG.halt = 4; } else if (ZG.s < 25) { ZG.ri = 1; ZG.halt = 4; } }
  const p = G.player; ZG.w.forEach((w, k) => { const [x, z, h] = zugPunkt(ZG.s - (k - 1) * 15.6); w.position.set(x, hy(x, z), z); w.rotation.y = -h;
    if (ZG.halt <= 0 && !Innen.b) { const rx = p.x - x, rz = p.z - z, c = Math.cos(h), s_ = Math.sin(h), lu = rx * c + rz * s_, lv = -rx * s_ + rz * c; if (Math.abs(lu) < 7.8 && Math.abs(lv) < 2.3) { if (p.inVeh) { hurt(p.inVeh, 70); p.inVeh.vx += -s_ * Math.sign(lv || 1) * 14; p.inVeh.vz += c * Math.sign(lv || 1) * 14; } else hurtPlayer(60); p.x += -s_ * Math.sign(lv || 1) * 2.6; p.z += c * Math.sign(lv || 1) * 2.6; Sfx.play('crash', 1); say('Der Zug hat Vorfahrt!', 2.5); } } });
  const d = Math.hypot(ZG.w[1].position.x - p.x, ZG.w[1].position.z - p.z); if (ZG.halt <= 0 && d < 140) { ZG.ton = (ZG.ton || 0) - dt; if (ZG.ton <= 0) { ZG.ton = 0.33; Sfx.tone(46, 0.12, 'square', clamp(0.06 - d / 3000, 0.005, 0.06), 38); } }
}
const init0 = Leben.init, upd0 = Leben.update;
Leben.init = function () { init0(); zugInit(); };
Leben.update = function (dt) { upd0(dt); const p = G.player; if (!p) return; fussball(dt); zug(dt); plausch(dt); };

/* ---------------- Geräusche der Orte: Wasser an der Nahe, Regen, Stimmen, Grill, Kasse, Orgel, Bahnhofsgong ---------------- */
const KL = { ok: false, t: 0, wasser: 0, ev: 0 };
function klangBau() {
  const c = Sfx.ctx; if (!c || !Sfx.noise || !Sfx.master) return false; const src = c.createBufferSource(); src.buffer = Sfx.noise; src.loop = true; src.start();
  const kanal = (typ, f, q) => { const fl = c.createBiquadFilter(); fl.type = typ; fl.frequency.value = f; if (q) fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(Sfx.master); return g; };
  KL.w = kanal('lowpass', 620); KL.r = kanal('highpass', 2600); KL.z = kanal('bandpass', 6200, 0.9); KL.m = kanal('bandpass', 380, 0.7); KL.m2 = kanal('bandpass', 950, 1.4);
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 98; o.start(); KL.b = c.createGain(); KL.b.gain.value = 0; o.connect(KL.b); KL.b.connect(Sfx.master); return KL.ok = true;
}
function klang(dt) {
  if (!KL.ok && !klangBau()) return; const c = Sfx.ctx, p = G.player, o = Innen.b, t = c.currentTime, an = Sfx.on && !G.paused ? 1 : 0, setz = (g, v) => g.gain.setTargetAtTime(v * an, t, 0.35);
  KL.t -= dt; if (KL.t <= 0) { KL.t = 0.4; let n = 0; if (!o) for (let k = 0; k < 8; k++) { const a = k * 0.785; if (imWasser(p.x + Math.cos(a) * 14, p.z + Math.sin(a) * 14)) n += 1.5; if (imWasser(p.x + Math.cos(a) * 34, p.z + Math.sin(a) * 34)) n += 0.6; } KL.wasser = Math.min(1, n / 7); }
  const typ = o ? typVon(o) : '', leute = o ? Math.min(1, Innen.leute.length / 4) : 0, doener = o && istDoener(o) && typ === 'lokal', pk = o ? o.pk : '';
  const markt = !o && W.markt && Math.hypot(p.x - W.markt.x, p.z - W.markt.z) < 45, bstg = !o && W.bahnsteig && Math.hypot(p.x - W.bahnsteig.x, p.z - W.bahnsteig.z) < 75, fb = !o && FB.an && FB.pl && Math.hypot(p.x - FB.pl.x, p.z - FB.pl.z) < 110;
  setz(KL.w, KL.wasser * (0.11 + 0.03 * Math.sin(G.t * 0.9))); setz(KL.r, Leben.regen ? (o ? 0.012 : 0.05) : 0); setz(KL.z, doener ? 0.022 + 0.006 * Math.sin(G.t * 7) : 0);
  const stimmen = o ? (/lokal|laden|bahnhof|friseur|theater|schule|sport/.test(typ) ? leute : /amt|klinik|museum|hotel/.test(typ) ? leute * 0.35 : 0) : markt ? 0.9 : fb ? 0.8 : bstg ? 0.5 : 0;
  setz(KL.m, stimmen * (0.035 + 0.012 * Math.sin(G.t * 2.3) + 0.008 * Math.sin(G.t * 5.1))); setz(KL.m2, stimmen * (0.01 + 0.006 * Math.sin(G.t * 3.7)));
  setz(KL.b, o && (pk === 'supermarket' || pk === 'bakery' || pk === 'cafe' || doener || pk === 'fuel') ? 0.014 : 0);
  KL.ev -= dt; if (KL.ev > 0) return; const z = Math.random();
  if (o) {
    if (pk === 'supermarket' || pk === 'mall' || pk === 'variety_store') { KL.ev = 1.2 + z * 2.6; Sfx.tone(1040, 0.07, 'square', 0.035); }
    else if (typ === 'kirche') { KL.ev = 3.6; const A = [[196, 247, 294], [174.6, 220, 261.6], [220, 277, 330], [196, 247, 294]][Math.floor(G.t / 3.6) % 4]; for (const f of A) { Sfx.tone(f, 3.4, 'sine', 0.028); Sfx.tone(f * 2, 3.2, 'triangle', 0.008); } }
    else if (typ === 'moschee') { KL.ev = 9; }
    else if (doener) { KL.ev = 2.2; Sfx.burst(0.09, 0.05, 'highpass', 5200); Sfx.burst(0.06, 0.04, 'highpass', 6800, 0.22); }
    else if (typ === 'friseur') { KL.ev = 0.35 + z * 0.5; Sfx.burst(0.03, 0.035, 'highpass', 4800); }
    else if (/pub|bar/.test(pk || '') || (typ === 'lokal' && z < 0.5)) { KL.ev = 2 + z * 5; Sfx.tone(2300 + z * 900, 0.09, 'sine', 0.03); }
    else if (typ === 'bahnhof') { KL.ev = 22; for (const [f, w] of [[659, 0], [523, 0.5], [587, 1.0], [440, 1.5]]) Sfx.tone(f, 0.9, 'sine', 0.06, 0, w); }
    else if (typ === 'wohnung') { KL.ev = 0.5 + z * 1.6; if (Innen.A.length) Sfx.tone(260 + z * 380, 0.12, 'triangle', 0.012); }
    else if (pk === 'bank' || typ === 'amt') { KL.ev = 2.5 + z * 4; Sfx.burst(0.04, 0.02, 'bandpass', 2600); }
    else if (EDEL(o)) { KL.ev = 0.12; Sfx.burst(0.1, 0.012, 'highpass', 7000); }
    else KL.ev = 2;
  } else if (bstg) { KL.ev = 26; for (const [f, w] of [[659, 0], [523, 0.5], [587, 1.0], [440, 1.5]]) Sfx.tone(f, 0.9, 'sine', 0.05, 0, w); }
  else if (fb && z < 0.25) { KL.ev = 6 + z * 20; Sfx.tone(2900, 0.5, 'square', 0.02, 2700); }
  else if (KL.wasser > 0.5 && z < 0.3) { KL.ev = 3 + z * 9; Sfx.tone(1900 + z * 1200, 0.1, 'sine', 0.012, 2600); }
  else KL.ev = 1.5;
}
const upd1 = Leben.update;
Leben.update = function (dt) { upd1(dt); klang(dt); };
if (typeof window !== 'undefined') window.__Leben = Leben;
G.imWasser = imWasser;


/* ---------------- Anhalter: ab und zu fragt jemand am Straßenrand auf Platt, ob du ihn mitnimmst ---------------- */
const AH = { t: 28, ph: 0, q: null, e: null };
const AH_FRAGE = ['Ei gude! Haschte noch e Plätzje frei? Ich muss noh {z}.', 'Heer mol, kannschte mich mitholle? Ich muss noh {z}, un de Bus isch fott.', 'Meeschter, nemmschte mich e Stick mit? Bis {z} – mei Fieß dun mer so weh.', 'Ei, fahrschte zufällig Richtung {z}? Nemm mich mit, ich gewwe dir aach wat.', 'Halt emol! Ich muss dringend noh {z}. Holschte mich mit?'];
const AH_JA = ['Dat isch awwer lieb vun dir! Ich kumme.', 'Ei subber, do hann ich awwer Glick!', 'Merci! Ich mach mich aach ganz dinn.'], AH_NEE = ['Dann halt nit. Mach’s gut un loss dich nit ärjere!', 'Wat nix koscht, dat isch aa nix.', 'Ich muss widder weider, mir sehn uns!'];
const AH_DANK = ['Scheene Gruß deheim, gell?', 'Ich muss widder weider, mir sehn uns!', 'Mach’s gut un loss dich nit ärjere!'], AH_ANGST = ['Basch uff, wo de hinstolperscht!', 'Mach kää Fisimatente!', 'Do kriehscht jo de Pimpernell!'];
const zufall = L => L[Math.floor(Math.random() * L.length)];
function ahBau() {
  const st = document.createElement('style'); st.textContent = '#anh{position:absolute;left:50%;top:22%;transform:translateX(-50%);width:min(430px,calc(100% - 36px));background:rgba(16,14,12,.9);border:2px solid #ffc93c;border-radius:14px;padding:10px 12px 12px;z-index:6;pointer-events:auto;text-shadow:none;font:600 14px/1.35 Rubik,sans-serif;color:#fff}#anh.hide{display:none}#anh b{display:block;color:#ffc93c;font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:3px}#anh p{margin:0 0 9px}#anh button{display:block;width:100%;margin-top:6px;padding:8px 10px;border-radius:9px;border:0;background:#fffdf4;color:#1a1612;font:700 13.5px Rubik,sans-serif;text-align:left;cursor:pointer}#anh button i{font-style:normal;display:inline-block;min-width:20px;height:20px;line-height:20px;margin-right:8px;border-radius:5px;background:#1a1612;color:#ffc93c;text-align:center;font-size:12px}#anh button:hover{background:#ffe9a8}body.touch #anh{top:calc(var(--pad-t,10px) + 200px)}@media (orientation:landscape){body.touch #anh{top:6px;left:58%;width:min(390px,calc(100% - 36px))}}';
  document.head.appendChild(st); const e = AH.e = document.createElement('div'); e.id = 'anh'; e.className = 'hide'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Jemand möchte mitgenommen werden'); document.getElementById('hud').appendChild(e);
  e.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b) { ev.preventDefault(); ev.stopPropagation(); ahAntwort(+b.dataset.a); } });
  addEventListener('keydown', ev => { if (AH.ph !== 1 || ev.repeat) return; const a = { Digit1: 1, Numpad1: 1, KeyJ: 1, Digit2: 2, Numpad2: 2, Digit3: 3, Numpad3: 3, KeyN: 3 }[ev.code]; if (!a || (a === 2 && AH.gehandelt)) return; ev.stopImmediatePropagation(); ev.preventDefault(); ahAntwort(a); }, true);
}
function ahZeig(text) { const e = AH.e; e.innerHTML = `<b>${AH.q.stil && AH.q.stil.w ? 'Passantin' : 'Passant'} am Straßenrand · ${AH.m} m · ${AH.lohn} €</b><p></p><button data-a="1"><i>1</i>Ei jo, hupp enin!</button>${AH.gehandelt ? '' : '<button data-a="2"><i>2</i>Wat springt dann debei raus?</button>'}<button data-a="3"><i>3</i>Nää, ich hann kää Zeit.</button>`; e.querySelector('p').textContent = '„' + text + '“'; e.classList.remove('hide'); }
function ahEnde(still) { const q = AH.q; if (AH.e) AH.e.classList.add('hide'); if (AH.m_) { delMarker(AH.m_); AH.m_ = null; } if (G.nav && G.nav.anh) G.nav = null; if (AH.ph >= 2 && !Auftrag.akt) objective(''); if (q) { q.mis = false; q.geh = null; if (q.wait > 3) q.wait = 0.5; } AH.ph = 0; AH.q = null; AH.gehandelt = false; AH.t = still ? 25 : 80 + Math.random() * 90; }
function ahAntwort(a) {
  const q = AH.q; if (AH.ph !== 1 || !q) return;
  if (a === 1) { say('Du: „Ei jo, hupp enin!“ – Halt an und lass ' + (q.stil.w ? 'sie' : 'ihn') + ' einsteigen.', 4); blase(q, zufall(AH_JA)); AH.e.classList.add('hide'); AH.ph = 2; q.wait = 0; Sfx.play('ok'); }
  else if (a === 2) { AH.gehandelt = true; if (Math.random() < 0.3) { say('Du: „Wat springt dann debei raus?“', 3); blase(q, 'Geizkrage! Dann laaf ich liewer.'); ahEnde(); } else { AH.lohn = Math.round(AH.lohn * 1.35) + 2; say('Du: „Wat springt dann debei raus?“', 3); const t = `Na gut, ${AH.lohn} Euro – awwer dann fahr aach orndlich!`; blase(q, t); ahZeig(t); AH.fT = 12; } }
  else { say('Du: „Nää, ich hann kää Zeit.“', 3); blase(q, zufall(AH_NEE)); ahEnde(); }
}
function ahZiel(p) { const L = (W.data.orte || []).filter(o => o.n && o.n.length > 3 && /[a-zäöü]/.test(o.n)); for (let i = 0; i < 60 && L.length; i++) { const o = L[Math.floor(Math.random() * L.length)], d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 650 || d > 2700) continue; const c = curbNear(o.x, o.z, 1.7); if (Math.hypot(c.x - o.x, c.z - o.z) > 120) continue; return { x: c.x, z: c.z, n: o.n, d }; } return null; }
function anhalter(dt) {
  const p = G.player, v = p.inVeh; if (!AH.e) ahBau();
  if (AH.ph === 0) {
    if (!v || v.spec.still || v.fq || v.rider || Auftrag.akt || G.wanted > 0 || Innen.b || G.taxi || v.mission) return; AH.t -= dt; if (AH.t > 0) return; AH.t = 1.2; const sp = Math.hypot(v.vx, v.vz); if (sp > 26) return;
    let b = null, bd = 20 * 20; for (const q of G.peds) { if (q.isPlayer || q.innen || q.mis || q.state !== 'walk' || q.geh) continue; const dx = q.x - p.x, dz = q.z - p.z, d = dx * dx + dz * dz; if (d < bd && d > 9 && (sp < 3 || dx * v.vx + dz * v.vz > 0)) { bd = d; b = q; } } if (!b) return;
    const z = ahZiel(p); if (!z) { AH.t = 20; return; } if (!b.stil) b.stil = stilAus(1 + Math.floor(Math.random() * 1e9), b.c0, b.c2);
    AH.q = b; AH.ph = 1; AH.ziel = z; AH.m = Math.round(z.d / W.data.sc / 10) * 10; AH.lohn = Math.round(6 + z.d / W.data.sc / 45); AH.gehandelt = false; AH.fT = 14; b.mis = true; b.wait = 99; b.h = Math.atan2(p.z - b.z, p.x - b.x);
    const t = zufall(AH_FRAGE).replace('{z}', z.n); blase(b, t); ahZeig(t); Sfx.play('ok'); return;
  }
  const q = AH.q, z = AH.ziel;
  if (AH.ph === 1) { AH.fT -= dt; q.h = Math.atan2(p.z - q.z, p.x - q.x); if (q.state !== 'walk' || !v || Math.hypot(q.x - p.x, q.z - p.z) > 75 || AH.fT <= 0) { if (q.state === 'walk' && v) blase(q, 'Dann halt nit!'); ahEnde(true); } return; }
  if (AH.ph === 2) {      // er kommt zum Wagen und steigt ein, sobald du stehst
    if (!v || q.state !== 'walk' || v.wreck || Math.hypot(q.x - p.x, q.z - p.z) > 80) { if (q.state === 'walk') blase(q, 'Dann halt nit!'); ahEnde(true); return; }
    const sx = -Math.sin(v.h), sz = Math.cos(v.h), seite = (q.x - v.x) * sx + (q.z - v.z) * sz > 0 ? 1 : -1, ab = v.spec.Wd / 2 + 0.9; q.geh = { x: v.x + sx * seite * ab, z: v.z + sz * seite * ab }; q.wait = 0; objective('Halt an – dein Fahrgast steigt ein.');
    if (Math.hypot(q.x - q.geh.x, q.z - q.geh.z) < 1.3 && Math.hypot(v.vx, v.vz) < 2) { const i = G.peds.indexOf(q); if (i >= 0) G.peds.splice(i, 1); q.geh = null; AH.ph = 3; AH.v = v; AH.h0 = v.health; AH.schreck = 0; AH.raus = 0; AH.sitz = { x: v.x, z: v.z, stil: q.stil, sv: q.sv, c0: q.c0, c2: q.c2 }; Sfx.play('door'); AH.m_ = addMarker(z.x, z.z, 0xffc93c, 2.4, { blip: 'A', big: true }); if (!G.nav) G.nav = { x: z.x, z: z.z, name: z.n, anh: true }; say(`Bring ${q.stil.w ? 'sie' : 'ihn'} zu „${z.n}“ in ${districtAt(z.x, z.z)} – ${AH.m} m, ${AH.lohn} € Spritgeld.`, 5); }
    return;
  }
  // Fahrt
  const w = AH.v, s = AH.sitz; s.x = w.x; s.z = w.z; if (!Auftrag.akt) objective(`Fahrgast nach „${z.n}“ (${Math.round(Math.hypot(z.x - w.x, z.z - w.z) / W.data.sc / 10) * 10} m)`);
  const raus = (text, zahlt) => { const sx = -Math.sin(w.h), sz = Math.cos(w.h), c = curbNear(w.x, w.z, 1.7), seite = (c.x - w.x) * sx + (c.z - w.z) * sz > 0 ? 1 : -1, ab = w.spec.Wd / 2 + 1; q.x = w.x + sx * seite * ab; q.z = w.z + sz * seite * ab; q.h = Math.atan2(-sz * seite, -sx * seite); q.state = 'walk'; q.nb = undefined; q.sp = 0; q.vx = q.vz = 0; q.wait = 2.5; G.peds.push(q); Sfx.play('door'); blase(q, text); if (zahlt > 0) { addMoney(EUR(zahlt)); Sfx.play('cash'); S.done.anhalter = (S.done.anhalter || 0) + 1; speichern(); } ahEnde(); };
  if (w.wreck || !G.vehicles.includes(w)) { raus('Do laaf ich liewer!', 0); say('Dein Fahrgast ist ausgestiegen – kein Geld.', 3); return; }
  if (p.inVeh !== w) { AH.raus += dt; if (AH.raus > 7 || Math.hypot(p.x - w.x, p.z - w.z) > 30) { raus('Ei, wo willschte dann hin? Do laaf ich liewer!', 0); say('Du hast deinen Fahrgast stehen lassen – kein Geld.', 3); } return; } AH.raus = 0;
  if (w.health < AH.h0 - 4) { AH.schreck++; AH.lohn = Math.max(3, Math.round(AH.lohn * 0.8)); blase(s, zufall(AH_ANGST)); } AH.h0 = w.health;
  if (Math.hypot(z.x - w.x, z.z - w.z) < 24 && Math.hypot(w.vx, w.vz) < 2.5) { const n = AH.lohn; raus(zufall(AH_DANK), n); say(AH.schreck ? `Angekommen. ${n} € – für die Beulen gab es Abzug.` : `Angekommen: „${z.n}“. ${n} € Spritgeld – merci!`, 4); }
}
const upd2 = Leben.update;
Leben.update = function (dt) { upd2(dt); const p = G.player; if (p && !p.dead) anhalter(dt); else if (AH.ph) ahEnde(true); };
Leben.AH = AH;
