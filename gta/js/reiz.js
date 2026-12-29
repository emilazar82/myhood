// myhood – Spannung: Kontakte rufen an, auf der Straße passiert etwas (Überfall, Geldtransporter, Autodieb, Wettfahrt),
// Bandenkrieg um die Viertel mit Einnahmen und Rache, Werkstatt mit Tuning
import { G, In } from './core.js';
import { W, curbNear, districtAt, nearestNode, neighbors, nodeX, nodeZ, blockedPoint } from './world.js';
import { Innen, typVon } from './innen.js';
import { say, big, addMoney, addMarker, delMarker, objective, S, speichern } from './game.js';
import { Auftrag } from './auftrag.js';
import { spawnVehicle, removeVehicle, spawnPed, setWanted, trafficAI, recolor } from './actors.js';
import { FX, Sfx } from './fx.js';
import { Leben } from './leben.js';

export const Reiz = { t: 55, ev: null, dlg: null, kampf: null, rev: [], tagT: 0, tod0: null, racheT: 240 };
const EUR = n => Math.round(n) * 1e4, geld = () => Math.floor(G.money / 1e4), zuf = L => L[Math.floor(Math.random() * L.length)], ab = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const BANDE = 'Schleifer', KALLE = 'Kalle vom Schrottplatz', TRUDE = 'Oma Trude', DENNIS = 'Dennis', JASMIN = 'Jasmin vom Kiosk';
const st = () => { if (!S.reiz) S.reiz = {}; if (!S.reiz.rev) S.reiz.rev = {}; return S.reiz; };

/* ---------------- Auswahlfenster: Anruf oder Begegnung, bis zu vier Antworten (Tasten 1–4 oder antippen) ---------------- */
function dlgBau() {
  const s = document.createElement('style'); s.textContent = '#reiz{position:absolute;left:50%;top:20%;transform:translateX(-50%);width:min(450px,calc(100% - 36px));background:rgba(16,14,12,.92);border:2px solid #ffc93c;border-radius:14px;padding:10px 12px 12px;z-index:6;pointer-events:auto;text-shadow:none;font:600 14px/1.35 Rubik,sans-serif;color:#fff}#reiz.hide{display:none}#reiz.rot{border-color:#ff4a4a}#reiz b{display:block;color:#ffc93c;font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:3px}#reiz.rot b{color:#ff7a7a}#reiz p{margin:0 0 9px}#reiz button{display:block;width:100%;margin-top:6px;padding:8px 10px;border-radius:9px;border:0;background:#fffdf4;color:#1a1612;font:700 13.5px Rubik,sans-serif;text-align:left;cursor:pointer}#reiz button i{font-style:normal;display:inline-block;min-width:20px;height:20px;line-height:20px;margin-right:8px;border-radius:5px;background:#1a1612;color:#ffc93c;text-align:center;font-size:12px}body.touch #reiz{top:calc(var(--pad-t,10px) + 200px)}@media (orientation:landscape){body.touch #reiz{top:6px;left:58%;width:min(390px,calc(100% - 36px))}}';
  document.head.appendChild(s); const e = Reiz.e = document.createElement('div'); e.id = 'reiz'; e.className = 'hide'; e.setAttribute('role', 'dialog'); document.getElementById('hud').appendChild(e);
  e.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b) { ev.preventDefault(); ev.stopPropagation(); antwort(+b.dataset.a); } });
  addEventListener('keydown', ev => { const d = Reiz.dlg; if (!d || ev.repeat) return; const m = /^(?:Digit|Numpad)([1-5])$/.exec(ev.code); if (!m || +m[1] > d.n) return; ev.stopImmediatePropagation(); ev.preventDefault(); antwort(+m[1]); }, true);
}
function frage(kopf, text, opt, cb, o = {}) {
  if (!Reiz.e) dlgBau(); const e = Reiz.e; e.className = o.rot ? 'rot' : ''; e.setAttribute('aria-label', kopf);
  e.innerHTML = '<b></b><p></p>' + opt.map((t, i) => `<button data-a="${i + 1}"><i>${i + 1}</i></button>`).join(''); e.querySelector('b').textContent = kopf; e.querySelector('p').textContent = text; e.querySelectorAll('button').forEach((b, i) => b.appendChild(document.createTextNode(opt[i])));
  Reiz.dlg = { cb, n: opt.length, t: o.dauer || 15, aus: o.aus ?? opt.length, anruf: !!o.anruf }; Sfx.play(o.anruf ? 'ring' : 'ok');
}
function antwort(a) { const d = Reiz.dlg; if (!d) return; Reiz.dlg = null; Reiz.e.classList.add('hide'); d.cb(a); }
/* Begrüßung der Anrufer mit eigener Stimme (anrufe.json, ElevenLabs) */
const TON = { d: null, puf: {} }, TKEY = { [KALLE]: 'kalle', [DENNIS]: 'dennis', [JASMIN]: 'jasmin', [TRUDE]: 'trude' };
function gruss(wer, warte) { const k = TKEY[wer], c = Sfx.ctx; if (!k || !TON.d || !TON.d[k] || !c || !Sfx.on || S.stumm) return; const spiel = buf => { try { const n = c.createBufferSource(), g = c.createGain(); n.buffer = buf; g.gain.value = 1.5; n.connect(g); g.connect(Sfx.master || c.destination); n.start(c.currentTime + warte); } catch (e) { } };
  if (TON.puf[k]) { spiel(TON.puf[k]); return; } try { const b = atob(TON.d[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); c.decodeAudioData(u.buffer, buf => { TON.puf[k] = buf; spiel(buf); }, () => { }); } catch (e) { } }
const anruf = (wer, text, opt, cb, o = {}) => { const selbst = Reiz.selbst; Reiz.selbst = false; gruss(wer, selbst ? 0.25 : 0.9); frage('☎ ' + wer + (selbst ? '' : ' ruft an'), text, opt, cb, { ...o, anruf: !selbst }); };

const frei = () => { const p = G.player; return G.started && p && !p.dead && !Auftrag.akt && !G.auftragAn && !Innen.b && !Reiz.dlg && !Reiz.ev && !Reiz.kampf && Leben.AH.ph === 0 && !G.heli; };
const fertig = pause => { const E = Reiz.ev; if (E) { if (E.m) delMarker(E.m); if (G.nav && G.nav.reiz) G.nav = null; } Reiz.ev = null; objective(''); Reiz.t = pause || 75 + Math.random() * 80; };
const lohn = (n, text) => { if (n > 0) { addMoney(EUR(n)); Sfx.play('cash'); } say(text, 4); const r = st(); r.n = (r.n || 0) + 1; speichern(); };

/* ---------------- Ereignis 1: Überfall auf einen Laden – der Räuber rennt, wer ihn umhaut, entscheidet über die Beute ---------------- */
function ueberfall() {
  const p = G.player; let b = null, bd = 1e9; for (const o of W.buildings) { if (!o.n || o.eigen) continue; const d = ab(o, p); if (d < 45 || d > 230 || d > bd) continue; const t = typVon(o); if (t !== 'laden' && t !== 'lokal') continue; bd = d; b = o; } if (!b) return false;
  const x = b.x + (b.Dc / 2 + 1.6) * b.sR, z = b.z + (b.Dc / 2 + 1.6) * b.cR; if (blockedPoint(x, z)) return false;
  const q = spawnPed(x, z); q.state = 'flee'; q.t = 60; q.mis = true; q.lahm = true; q.h = Math.atan2(z - p.z, x - p.x) + (Math.random() - 0.5); q.c0 = 0x1b1b1f; q.c2 = 0x24242a;
  Reiz.ev = { typ: 'raub', q, haus: b, t: 55, beute: 180 + Math.floor(Math.random() * 14) * 10, m: addMarker(x, z, 0xff3040, 1.4, { follow: q, blip: '!' , big: true }) };
  anruf(JASMIN, `„Heer, grad hott ääner ${b.n} iwwerfall! Der rennt do draus rum – wenn de ne krichscht, hau ne um!“`, ['Ich guck emol.'], () => { }, { dauer: 6 }); FX.glint(x, z); return true;
}
function raub(dt, E) {
  const p = G.player, q = E.q; E.t -= dt; objective(`Überfall auf ${E.haus.n}: Räuber stellen (${Math.max(0, Math.ceil(E.t))} s)`);
  if (q.state === 'down') { delMarker(E.m); E.m = null; Reiz.ev = { typ: 'warte' }; q.mis = false;
    frage('Der Räuber liegt am Boden', `In seiner Tasche stecken ${E.beute} €.`, [`Beute zurück in den Laden bringen (Finderlohn ${Math.round(E.beute * 0.5)} €)`, `Ich hall die ${E.beute} € selwer (Zeugen!)`], a => { if (a === 1) lohn(Math.round(E.beute * 0.5), `${E.haus.n} bedankt sich: ${Math.round(E.beute * 0.5)} € Finderlohn.`); else { lohn(E.beute, `${E.beute} € eingesteckt – aber das hat jemand gesehen.`); setWanted(Math.max(G.wanted, 2)); } fertig(); }, { dauer: 12, aus: 1 }); return; }
  if (!G.peds.includes(q) || E.t <= 0 || ab(q, p) > 240) { q.mis = false; say('Der Räuber ist entkommen.', 3); Sfx.play('fail'); fertig(); } else if (q.state !== 'flee') { q.state = 'flee'; q.t = 30; }
}

/* ---------------- Ereignis 2: Geldtransporter – viel Geld, aber sofort drei Sterne ---------------- */
function transporter(still) {
  const p = G.player; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = G.viewR + 40 + Math.random() * 70, n = nearestNode(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d), nb = neighbors(n[0], n[1]), x = nodeX(n), z = nodeZ(n), pd = Math.hypot(x - p.x, z - p.z); if (!nb.length || pd < G.viewR + 15 || pd > 300) continue;
    const v = spawnVehicle('van', x, z, Math.atan2(nodeZ(nb[0]) - z, nodeX(nb[0]) - x), { col: 0x4a5058, driver: 'ai', ai: trafficAI(n, nb[0], 0) }); v.mission = true; v.spec = { ...v.spec, name: 'Geldtransporter', zaeh: 0.3 }; v.health = 100;
    Reiz.ev = { typ: 'geld', v, t: 110, summe: 700 + Math.floor(Math.random() * 8) * 100, m: addMarker(x, z, 0xffc93c, 3, { follow: v, blip: '€', big: true }) };
    if (!still) anruf(KALLE, `„Heer mol: In ${districtAt(x, z)} fährt grad e Geldtransporter rum, ganz allää. Wer den uffhält, hott ausgesorgt. Awwer vun mir hoschte dat nit!“`, ['Dat guck ich mir aan.', 'Loss mich in Ruh mit so ebbes.'], a => { if (a === 2) { v.mission = false; fertig(40); } }, { dauer: 10, aus: 1 }); return true; }
  return false;
}
function geldwagen(dt, E) {
  const p = G.player, v = E.v; E.t -= dt; objective(`Geldtransporter stoppen: rammen oder kapern (${Math.max(0, Math.ceil(E.t))} s)`);
  if (v.driver === 'player' || v.wreck || v.health < 42) { v.mission = false; lohn(E.summe, `Die Geldkassetten sind offen: ${E.summe} €! Die Polizei ist schon unterwegs.`); big(`+ ${E.summe} €`, 'Geldtransporter geknackt', 'gold'); FX.glint(v.x, v.z, 0.4, 1, 0.6); setWanted(Math.max(G.wanted, 3)); fertig(120); return; }
  if (!G.vehicles.includes(v) || E.t <= 0 || ab(v, p) > 430) { v.mission = false; say('Der Geldtransporter ist weg.', 3); fertig(); }
}

/* ---------------- Ereignis 3: Jemand klaut deinen abgestellten Wagen ---------------- */
function autodieb() {
  const p = G.player, c = G.lastCar; if (!p.onFoot || !c || c.wreck || c.driver || c.spec.still || c.mission || !G.vehicles.includes(c)) return false; const d = ab(c, p); if (d < 12 || d > 75) return false;
  const a = Math.atan2(c.z - p.z, c.x - p.x), x = c.x + Math.cos(a) * 9, z = c.z + Math.sin(a) * 9; if (blockedPoint(x, z)) return false;
  const q = spawnPed(x, z); q.mis = true; q.geh = { x: c.x, z: c.z }; q.c0 = 0x2a2a30; c.wer = null; Reiz.ev = { typ: 'dieb', q, v: c, t: 0, ph: 0, m: addMarker(c.x, c.z, 0xff3040, 2.6, { follow: c, blip: '!', big: true }) };
  say(`Ei, do macht sich ääner an deim ${c.spec.name} ze schaffe!`, 4); Sfx.play('fail'); return true;
}
function dieb(dt, E) {
  const p = G.player, v = E.v, q = E.q; E.t += dt; if (!G.vehicles.includes(v) || v.wreck) { say('Dein Wagen ist hin.', 3); fertig(); return; }
  if (E.ph === 0) { objective('Halt den Dieb auf, bevor er einsteigt!'); q.geh = { x: v.x, z: v.z };
    if (q.state === 'down' || !G.peds.includes(q)) { q.mis = false; q.geh = null; lohn(0, 'Der Dieb hat genug – dein Wagen bleibt, wo er ist.'); fertig(); return; }
    if (v.driver === 'player') { q.mis = false; q.geh = null; q.state = 'flee'; q.t = 6; fertig(); return; }
    if (ab(q, v) < v.spec.Wd / 2 + 1.5) { const i = G.peds.indexOf(q); if (i >= 0) G.peds.splice(i, 1); v.wer = q; const n = nearestNode(v.x, v.z), nb = neighbors(n[0], n[1]); if (!nb.length) { fertig(); return; } v.driver = 'ai'; v.ai = trafficAI(n, nb[Math.floor(Math.random() * nb.length)], 0, 16); v.ai.flee = 40; v.mission = true; E.ph = 1; E.t = 0; Sfx.play('door'); say('Er ist drin und haut ab – hol dir deinen Wagen zurück!', 4); } return; }
  objective(`Dein ${v.spec.name} wird geklaut: einholen und den Dieb rauswerfen`); if (v.ai) v.ai.flee = 40;
  if (v.driver === 'player') { v.mission = false; lohn(0, 'Du hast deinen Wagen wieder.'); fertig(); return; }
  if (ab(v, p) > 340 || E.t > 150) { v.mission = false; removeVehicle(v); if (G.lastCar === v) G.lastCar = null; say('Dein Wagen ist weg. Den siehst du nie wieder.', 4); Sfx.play('fail'); fertig(); }
}

/* ---------------- Ereignis 4: Wettfahrt gegen die Uhr um Geld ---------------- */
function wette() {
  const p = G.player, v = p.inVeh; if (!v || v.spec.still || geld() < 50) return false; const L = (W.data.orte || []).filter(o => o.n && o.n.length > 3);
  for (let i = 0; i < 50 && L.length; i++) { const o = zuf(L), d = ab(o, p); if (d < 1300 || d > 3400) continue; const c = curbNear(o.x, o.z, 1.7); if (Math.hypot(c.x - o.x, c.z - o.z) > 120) continue;
    const m = Math.round(d / W.data.sc / 10) * 10, zeit = Math.round(m * 1.45 / 17 + 8);
    anruf(DENNIS, `„Alder, ich wette fuffzich Euro, dat de et nit in ${zeit} Sekunne bis ${o.n} schaffscht. ${m} Meter Luftlinie. Schaffschte et, kriehschte hunnertfuffzich.“`, ['Die Wett gilt! (Einsatz 50 €)', 'Nää, heit nit.'], a => { if (a !== 1) { Reiz.t = 60; return; } addMoney(-EUR(50), true);
      Reiz.ev = { typ: 'wette', x: c.x, z: c.z, n: o.n, t: zeit, v, raus: 0, m: addMarker(c.x, c.z, 0x37d6ff, 5, { blip: 'Z', big: true }) }; if (!G.nav) G.nav = { x: c.x, z: c.z, name: o.n, reiz: true }; Sfx.play('star'); }, { dauer: 12, aus: 2 }); return true; }
  return false;
}
function wettfahrt(dt, E) {
  const p = G.player; E.t -= dt; objective(`Wette: in ${Math.max(0, Math.ceil(E.t))} s nach „${E.n}“ (${Math.round(Math.hypot(E.x - p.x, E.z - p.z) / W.data.sc / 10) * 10} m)`);
  if (Math.hypot(E.x - p.x, E.z - p.z) < 26 && p.inVeh) { lohn(150, `Geschafft mit ${Math.ceil(E.t)} s Rest! ${DENNIS} zahlt 150 €.`); big('WETTE GEWONNEN', '+150 €', 'gold'); fertig(); return; }
  if (!p.inVeh) E.raus += dt; else E.raus = 0; if (E.t <= 0 || E.raus > 10) { say(`Zeit um – die 50 € gehören ${DENNIS}.`, 4); Sfx.play('fail'); fertig(); }
}

/* ---------------- Bandenkrieg: die Schleifer halten die Viertel, an ihrem Treff kann man sie herausfordern ---------------- */
function mann(x, z, lp) { const q = spawnPed(x, z); q.c0 = 0x8a1c1c; q.c2 = 0x1c1c22; q.mut = true; q.mutAus = false; q.lp = lp; q.state = 'wut'; q.wut = true; q.t = 120; q.hauT = 0.5 + Math.random(); q.hauP = 0; q.bande = true; return q; }
function trupp(n, lp, abst) { const p = G.player, L = []; for (let i = 0, k = 0; L.length < n && k < 60; k++) { const a = Math.random() * 6.283, d = abst + Math.random() * 6, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!blockedPoint(x, z)) L.push(mann(x, z, lp)); } return L; }
function revInit() {
  const R = st().rev, V = (W.data.viertel || []).map(([n, x, z]) => ({ n, x, z })), mitte = V.find(v => v.n === 'Oberstein') || V[0]; if (!mitte) return;
  const nah = V.filter(v => v.n !== 'Tiefenstein').sort((a, b) => ab(a, mitte) - ab(b, mitte)).slice(0, 10);      // Tiefenstein ist dein Zuhause – dort hat niemand etwas zu melden
  nah.forEach((v, i) => { const c = curbNear(v.x, v.z, 2.2); if (Math.hypot(c.x - v.x, c.z - v.z) > 400) return; const r = { n: v.n, x: c.x, z: c.z, stufe: Math.min(3, Math.floor(i / 3)), m: null }; Reiz.rev.push(r); revMarke(r); });
}
const meins = r => !!st().rev[r.n];
function revMarke(r) { if (r.m) delMarker(r.m); r.m = addMarker(r.x, r.z, meins(r) ? 0x35e06a : 0xff3040, 1.8, { blip: meins(r) ? '★' : 'B', big: !meins(r) }); }
const ertrag = () => Reiz.rev.filter(meins).reduce((s, r) => s + 35 + r.stufe * 15, 0);
function reviere(dt) {
  const p = G.player, K = Reiz.kampf;
  if (K) { K.t -= dt; const steht = K.L.filter(q => { if (q.state === 'down') q.um = true; return !q.um && G.peds.includes(q); }); objective(`${K.falle ? 'Hinterhalt' : K.rache ? 'Rache der ' + BANDE : 'Kampf um ' + K.r.n}: noch ${steht.length} Mann (${Math.max(0, Math.ceil(K.t))} s)`);
    for (const q of steht) if (q.state !== 'wut' && p.onFoot) { q.state = 'wut'; q.wut = true; q.t = 60; q.mutAus = false; }
    const aus = t => { for (const q of K.L) { q.bande = false; if (q.state === 'wut') { q.state = 'flee'; q.t = 6; } } Reiz.kampf = null; objective(''); Reiz.t = Math.max(Reiz.t, 50); if (t) say(t, 4.5); };
    if (!steht.length) { if (K.falle) { lohn(250, `Die vier liegen flach – und einer hatte die 250 € dabei. ${DENNIS} sieht davon nix.`); aus(); } else if (K.rache) { lohn(80, `Die ${BANDE} ziehen ab. ${K.r.n} bleibt deins – und in ihren Taschen waren 80 €.`); aus(); } else { st().rev[K.r.n] = 1; revMarke(K.r); lohn(120 + K.r.stufe * 60, `${K.r.n} gehört jetzt dir! Das Viertel bringt ${35 + K.r.stufe * 15} € am Tag.`); big(K.r.n.toUpperCase(), 'gehört jetzt dir', 'gold'); Sfx.play('pass'); aus(); } return; }
    if (p.dead || p.inVeh || K.t <= 0 || Math.hypot(K.r0.x - p.x, K.r0.z - p.z) > 75) { if (K.falle) aus('Du bist der Falle entkommen – ohne Geld.'); else if (K.rache) { delete st().rev[K.r.n]; revMarke(K.r); speichern(); aus(`Du hast ${K.r.n} an die ${BANDE} verloren.`); Sfx.play('fail'); } else aus(p.inVeh ? 'Im Auto kämpft man nit – der Angriff ist abgeblasen.' : 'Angriff gescheitert. Die ' + BANDE + ' lachen dich aus.'); } return; }
  if (!p.onFoot || !frei()) return;
  for (const r of Reiz.rev) { if (meins(r) || Math.hypot(r.x - p.x, r.z - p.z) > 4.5) { if (r.gefragt && Math.hypot(r.x - p.x, r.z - p.z) > 12) r.gefragt = false; continue; } if (r.gefragt) continue; r.gefragt = true; const n = 3 + r.stufe - (r.schwach ? 1 : 0);
    frage(`Revier der ${BANDE} · ${r.n}`, `Hier ist ihr Treff. ${n} Mann stehen bereit, je weiter draußen, desto härter. Gewinnst du, gehört das Viertel dir und bringt Geld.`, ['Uff se! (Kampf beginnen)', 'Liewer nit.'], a => { if (a !== 1) return; Reiz.kampf = { r, r0: { x: p.x, z: p.z }, L: trupp(n, 3 + r.stufe * 2, 7), t: 60 + n * 15 }; say(`„Wat willscht dann du do?!“ – ${n} ${BANDE} gehen auf dich los.`, 4); Sfx.play('star'); }, { rot: true, dauer: 12, aus: 2 }); return; }
}
function rache() {
  const p = G.player, M = Reiz.rev.filter(meins); if (!M.length || !p.onFoot) return false; const r = M.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], L = trupp(3, 4 + r.stufe, 16); if (L.length < 2) return false;
  Reiz.kampf = { r, r0: { x: p.x, z: p.z }, L, t: 90, rache: true }; frage(`Die ${BANDE} sind da`, `„${r.n} holle mir uns jetz widder!“ Drei Mann gehen auf dich los. Läufst du weg oder gehst du zu Boden, ist das Viertel verloren.`, ['Kommt nur her!'], () => { }, { rot: true, dauer: 5 }); return true;
}
function einnahmen(dt) {
  const tod = G.tod; if (Reiz.tod0 !== null && Reiz.tod0 < 6 && tod >= 6 && tod < 7) Reiz.tagT = 1e9; Reiz.tod0 = tod; Reiz.tagT += dt;
  if (Reiz.tagT > 420) { Reiz.tagT = 0; const e = ertrag(); if (e > 0) { S.bank += e; speichern(); say(`Deine Viertel haben ${e} € gebracht – das Geld liegt auf der Bank.`, 4); Sfx.play('cash'); } }
}

/* ---------------- Aufträge mit Wendung, per Anruf: Beschattung, empfindliche Ware, Übergabe mit Hinterhalt ---------------- */
function knotenVorn(min, max) { const p = G.player; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, d = min + Math.random() * (max - min), n = nearestNode(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d), nb = neighbors(n[0], n[1]), x = nodeX(n), z = nodeZ(n), pd = Math.hypot(x - p.x, z - p.z); if (nb.length && pd > min * 0.8 && pd < max * 1.3) return { n, nb, x, z }; } return null; }
function schatten() {
  const p = G.player; if (!p.inVeh || p.inVeh.spec.still) return false; const k = knotenVorn(G.viewR * 0.5, G.viewR + 60); if (!k) return false;
  anruf(TRUDE, `„Bub, die Lumbe vun de ${BANDE} hann meim Enkel et Moped geklaut. Do fährt grad ääner vun dene im rode Pritschewaan dorch ${districtAt(k.x, k.z)}. Fahr dem hinnerher un guck, wo die ihr Zeig bunkere – awwer loss dich nit siehn!“`, ['Mach ich, Oma Trude.', 'Dat isch mir ze heiß.'], a => { if (a !== 1) { Reiz.t = 60; return; }
    const v = spawnVehicle('vanet', k.x, k.z, Math.atan2(nodeZ(k.nb[0]) - k.z, nodeX(k.nb[0]) - k.x), { col: 0x8a1c1c, driver: 'ai', ai: trafficAI(k.n, k.nb[0], 0) }); v.mission = true;
    Reiz.ev = { typ: 'schatten', v, gut: 0, nah: 0, fern: 0, m: addMarker(k.x, k.z, 0xff3040, 2.6, { follow: v, blip: 'B', big: true }) }; say('Bleib dran, aber halt Abstand: nicht näher als eine Wagenlänge, nicht außer Sicht.', 5); }, { dauer: 12, aus: 2 }); return true;
}
function beschatten(dt, E) {
  const p = G.player, v = E.v, d = ab(v, p); if (!G.vehicles.includes(v) || v.wreck) { say('Der Wagen ist hin – so findest du das Lager nie.', 3.5); Sfx.play('fail'); fertig(); return; }
  if (d < 13) E.nah += dt; else E.nah = Math.max(0, E.nah - dt * 0.5); if (d > 105) E.fern += dt; else E.fern = 0; if (d >= 13 && d <= 105) E.gut += dt;
  objective(`Beschatten: ${d < 13 ? 'ZU NAH – zurückfallen!' : d > 105 ? 'ZU WEIT – aufschließen!' : 'Abstand passt'} · noch ${Math.max(0, Math.ceil(50 - E.gut))} s`);
  if (E.nah > 3 || v.driver === 'player') { v.mission = false; if (v.ai) v.ai.flee = 30; say('Er hat dich bemerkt und gibt Gas. Das war nix.', 4); Sfx.play('fail'); fertig(); return; }
  if (E.fern > 7) { v.mission = false; say('Du hast ihn verloren.', 3.5); Sfx.play('fail'); fertig(); return; }
  if (E.gut >= 50) { v.mission = false; v.driver = null; v.ai = null; const r = Reiz.rev.filter(r => !meins(r)).sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0]; if (r) r.schwach = true;
    lohn(180, `Da ist ihr Lager! ${TRUDE} steckt dir 180 € zu${r ? ` – und in ${r.n} weißt du jetzt, wann sie schwach besetzt sind (ein Mann weniger).` : '.'}`); fertig(); }
}
function ware() {
  const p = G.player, v = p.inVeh; if (!v || v.spec.still) return false; const L = (W.data.orte || []).filter(o => o.n && o.n.length > 3);
  for (let i = 0; i < 50 && L.length; i++) { const o = zuf(L), d = ab(o, p); if (d < 1500 || d > 3600) continue; const c = curbNear(o.x, o.z, 1.7); if (Math.hypot(c.x - o.x, c.z - o.z) > 120) continue; const m = Math.round(d / W.data.sc / 10) * 10;
    anruf(KALLE, `„Ich hann do e Kischt geschliffene Achate im Kofferraum vun dir verstaut – frooch nit. Die muss noh ${o.n}, ${m} Meter. 260 Euro, wenn se heil aankummt. Jeder Rempler koscht dich Geld!“`, ['Ich fahr wie uff Eier.', 'Hol dei Kischt widder raus.'], a => { if (a !== 1) { Reiz.t = 60; return; }
      Reiz.ev = { typ: 'ware', x: c.x, z: c.z, n: o.n, d0: d, v, h0: v.health, geld: 260, raus: 0, jaeger: null, m: addMarker(c.x, c.z, 0xb565ff, 5, { blip: 'A', big: true }) }; if (!G.nav) G.nav = { x: c.x, z: c.z, name: o.n, reiz: true }; }, { dauer: 12, aus: 2 }); return true; }
  return false;
}
function liefern(dt, E) {
  const p = G.player, v = E.v, d = Math.hypot(E.x - p.x, E.z - p.z); objective(`Achate nach „${E.n}“ (${Math.round(d / W.data.sc / 10) * 10} m) · Ware noch ${E.geld} € wert`);
  const ende = () => { const j = E.jaeger; if (j && G.vehicles.includes(j) && !j.wreck) { const n = nearestNode(j.x, j.z), nb = neighbors(n[0], n[1]); j.mission = false; if (nb.length) { j.driver = 'ai'; j.ai = trafficAI(n, nb[0], 0); } else j.driver = null; } };
  if (!G.vehicles.includes(v) || v.wreck) { ende(); say('Der Wagen ist hin und die Achate sind Schotter.', 4); Sfx.play('fail'); fertig(); return; }
  if (v.health < E.h0 - 3) { E.geld = Math.max(40, Math.round(E.geld * 0.88 / 5) * 5); say(`Rums! Die Steine klirren – noch ${E.geld} €.`, 2.5); } E.h0 = v.health;
  if (!E.jaeger && d < E.d0 * 0.55) { const k = knotenVorn(G.viewR * 0.45, G.viewR + 30); if (k) { const j = spawnVehicle('vanet', k.x, k.z, Math.atan2(p.z - k.z, p.x - k.x), { col: 0x8a1c1c, driver: 'cop', ai: { mode: 'cop', rt: 0, stuck: 0, rev: 0 } }); j.mission = true; E.jaeger = j; frage(`Die ${BANDE} haben Wind bekommen`, '„Die Stään sinn unser!“ Ein roter Pritschenwagen hängt sich an dich und will dich von der Straße drängen.', ['Dann mol los!'], () => { }, { rot: true, dauer: 4 }); } else E.jaeger = { weg: true }; }
  if (p.inVeh !== v) { E.raus += dt; if (E.raus > 12) { ende(); say('Du hast die Kiste stehen lassen. Kalle ist stinksauer.', 4); Sfx.play('fail'); fertig(); return; } } else E.raus = 0;
  if (d < 26 && p.inVeh === v && Math.hypot(v.vx, v.vz) < 4) { ende(); lohn(E.geld, E.geld >= 260 ? 'Kein Kratzer! Volle 260 € für die Achate.' : `Abgeliefert. Für die Ware gibt es noch ${E.geld} €.`); fertig(); }
}
function hinterhalt() {
  const p = G.player; for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, d = 160 + Math.random() * 260, c = curbNear(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 2.4), pd = Math.hypot(c.x - p.x, c.z - p.z); if (pd < 120 || pd > 520 || blockedPoint(c.x, c.z)) continue;
    anruf(DENNIS, `„Alder, ich hann e Kunde, der will mir 250 Euro fier e Stään gewwe. Ich kann awwer nit weg. Hol du dat Geld ab, in ${districtAt(c.x, c.z)}, ${Math.round(pd / W.data.sc / 10) * 10} Meter vun dir. Die Hälft isch deins.“`, ['Ich hol et.', 'Hol et selwer.'], a => { if (a !== 1) { Reiz.t = 60; return; }
      Reiz.ev = { typ: 'falle', x: c.x, z: c.z, t: 150, m: addMarker(c.x, c.z, 0xffc93c, 1.8, { blip: '€', big: true }) }; if (!G.nav) G.nav = { x: c.x, z: c.z, name: 'Übergabe', reiz: true }; }, { dauer: 12, aus: 2 }); return true; }
  return false;
}
function falle(dt, E) {
  const p = G.player; E.t -= dt; objective(`Geld abholen: zu Fuß zum gelben Punkt (${Math.max(0, Math.ceil(E.t))} s)`); if (E.t <= 0) { say(`Zu spät – der Kunde ist weg. ${DENNIS} ist bedient.`, 4); Sfx.play('fail'); fertig(); return; }
  if (p.onFoot && Math.hypot(E.x - p.x, E.z - p.z) < 3.2) { delMarker(E.m); if (G.nav && G.nav.reiz) G.nav = null; Reiz.ev = null; const L = trupp(4, 4, 9);
    Reiz.kampf = { r: { n: 'die Übergabe', stufe: 0 }, r0: { x: p.x, z: p.z }, L, t: 110, falle: true }; frage('Das ist eine Falle!', `Kein Kunde weit und breit – dafür vier ${BANDE}. „Dem Dennis sei Laafbursch! Den holle mir uns.“`, ['Dat wolle mer mol siehn!'], () => { }, { rot: true, dauer: 5 }); Sfx.play('star'); }
}

/* ---------------- Stellplätze: bis zu vier Wagen vor dem eigenen Haus bleiben erhalten ---------------- */
const SP = { t: 0, gefragt: false, drin: false };
const heim = () => (S.haus != null ? W.buildings[S.haus] : null);
function stellInit() { const o = heim(), r = st(); if (!o || !r.stell) return; const c = curbNear(o.x, o.z, 1.7, 7), h = c.h || 0; r.stell.forEach(([typ, col, tune], i) => { const k = (i + 1) * 8.5 * (i % 2 ? -1 : 1) * (i > 1 ? 0.5 : 1) + (i > 1 ? (i % 2 ? -8.5 : 8.5) : 0), x = c.x + Math.cos(h) * k, z = c.z + Math.sin(h) * k; if (blockedPoint(x, z)) return; const v = spawnVehicle(typ, x, z, h, { col }); if (tune) tunen(v, tune); }); }
function stellplatz(dt) {
  const o = heim(), r = st(), drin = !!o && Innen.b === o; if (!drin) { if (Reiz.dlg && Reiz.dlg.stell) antwort(2); SP.drin = false; SP.gefragt = false; return; } SP.t -= dt; if (SP.t > 0) return; SP.t = 1.2; r.slots = r.slots || 1;
  const L = G.vehicles.filter(v => !v.driver && !v.wreck && !v.mission && v.spec.kind !== 'police' && v !== G.lastCar && Math.hypot(v.x - o.x, v.z - o.z) < 55).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z));
  r.stell = L.slice(0, r.slots - 1).map(v => [v.type, v.col, v.tune || 0]);
  if (L.length > r.slots - 1 && r.slots < 4 && !SP.gefragt && !Reiz.dlg && !Auftrag.akt) { SP.gefragt = true; const preis = 800 * r.slots; if (geld() < preis) { say(`Nur ${r.slots} ${r.slots > 1 ? 'Stellplätze' : 'Stellplatz'} am Haus: Weitere Wagen vor der Tür sind morgen weg. Ein neuer kostet ${preis} €.`, 5); return; }
    frage('Stellplatz', `Vor deinem Haus ${L.length > 1 ? 'stehen noch ' + L.length + ' Wagen' : 'steht noch ein Wagen'}, aber du hast nur ${r.slots} ${r.slots > 1 ? 'Stellplätze' : 'Stellplatz'}. Was über Nacht nicht auf einem Stellplatz steht, ist morgen weg.`, [`Weiteren Stellplatz mieten – ${preis} €`, 'Brauch ich nit.'], a => { if (a !== 1) return; if (geld() < preis) { say(`Dafür fehlen dir ${preis - geld()} €.`, 3); Sfx.play('fail'); return; } addMoney(-EUR(preis)); r.slots++; SP.t = 0; say(`Du hast jetzt ${r.slots} Stellplätze. Schlaf, damit gespeichert wird.`, 4); speichern(); }, { dauer: 15, aus: 2 }); Reiz.dlg.stell = true; }
}
function karte(c, T, f) { for (const r of Reiz.rev) { const [x, y] = T(r.x, r.z), m = meins(r); c.beginPath(); c.arc(x, y, Math.max(14, 420 * f), 0, 6.283); c.fillStyle = m ? 'rgba(53,224,106,.2)' : 'rgba(255,48,64,.17)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = m ? 'rgba(53,224,106,.7)' : 'rgba(255,48,64,.6)'; c.stroke(); }
  const n = Reiz.rev.filter(meins).length; c.font = '700 13px Rubik, sans-serif'; c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = '#000'; const t = `Reviere: ${n} von ${Reiz.rev.length} gehören dir · ${ertrag()} € am Tag`; c.strokeText(t, 14, innerHeight - 64); c.fillStyle = '#fff'; c.fillText(t, 14, innerHeight - 64); c.textAlign = 'center'; }

/* ---------------- Telefon: Kontakte selbst anrufen (Taste K oder ☎) – jeder hat etwas anderes für dich ---------------- */
const TEL = { cd: {} };
function plausch(wer, text) { gruss(wer, 0.25); frage('☎ ' + wer, text, ['Alles klar, bis dann.'], () => { }, { dauer: 7 }); }
function waehle(k) {
  const p = G.player, wer = [KALLE, DENNIS, TRUDE, JASMIN][k]; if (!wer) return; if ((TEL.cd[k] || 0) > G.t) { say(`${wer} geht gerade nicht ran. Versuch es gleich noch mal.`, 3); return; }
  if (Reiz.ev || Reiz.kampf || Auftrag.akt || G.auftragAn || G.wanted > 0 || Leben.AH.ph) { plausch(wer, G.wanted > 0 ? '„Dich sucht die Bolizei – ruf mich aan, wenn Ruh isch!“' : '„Du hoscht doch grad ebbes ze dun. Mach dat erscht fertisch, dann schwätze mir.“'); return; }
  TEL.cd[k] = G.t + 40; Reiz.selbst = true; let ok = false;
  if (k === 0) ok = p.inVeh ? (Math.random() < 0.5 ? ware() || transporter() : transporter() || ware()) : transporter();
  else if (k === 1) ok = p.inVeh ? wette() : hinterhalt();
  else if (k === 2) { ok = !!p.inVeh && schatten(); if (!ok) { const r = Reiz.rev.filter(r => !meins(r)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (r) { Reiz.selbst = false; if (!G.nav) G.nav = { x: r.x, z: r.z, name: 'Treff der ' + BANDE }; plausch(wer, `„Die ${BANDE} hänge in ${r.n} rum, ${Math.round(Math.hypot(r.x - p.x, r.z - p.z) / W.data.sc / 10) * 10} Meter vun dir. Ich hann dir de Wääch uffgeschribb. Awwer basch uff dich uff, Bub!“`); return; } } }
  else { const C = (W.poi && W.poi.coins) || []; let b = null, bd = 1e18; C.forEach((c, i) => { if (S.coins.includes(i)) return; const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < bd) { bd = d; b = c; } }); Reiz.selbst = false;
    if (!b) { plausch(wer, '„Du hoscht jo schun all die Stään gefunn. Reschpekt!“'); return; }
    gruss(wer, 0.25); frage('☎ ' + wer, `„Ich hann geheert, wo noch e Rohachat leie soll, ${Math.round(Math.sqrt(bd) / W.data.sc / 10) * 10} Meter vun dir. Fier zwanzich Euro saan ich dir, wo.“`, ['Do hoschte zwanzich. (20 €)', 'Nää, ze deier.'], a => { if (a !== 1) return; if (geld() < 20) { say('Du hast keine 20 €.', 3); Sfx.play('fail'); return; } addMoney(-EUR(20)); G.nav = { x: b.x, z: b.z, name: 'Rohachat' }; say('Jasmin hat dir die Stelle aufs Navi geschickt.', 3.5); }, { dauer: 12, aus: 2 }); return; }
  if (!ok) { Reiz.selbst = false; plausch(wer, zuf(['„Grad hann ich nix fier dich. Ruf späder noch emol aan.“', '„Heit isch nix los. Mach’s gut, gell?“', p.inVeh ? '„Im Moment isch Ruh. Fahr vorsichtisch!“' : '„Ohne Auto kann ich dich grad nit brauche. Besorg dir ääns.“'])); }
}
function telefon() {
  if (Reiz.dlg) { if (Reiz.dlg.tel) antwort(5); return; } const p = G.player; if (!p || p.dead || !G.started) return;
  frage('☎ Telefon', 'Wen rufst du an?', [`${KALLE} – Geschäfte`, `${DENNIS} – Wetten und Botengänge`, `${TRUDE} – weiß, wo die ${BANDE} stecken`, `${JASMIN} – hört alles`, 'Auflegen'], a => { if (a >= 1 && a <= 4) waehle(a - 1); }, { dauer: 20 }); Reiz.dlg.tel = true;
}

/* ---------------- Werkstatt beim Lackierer: Lack, Motor, Panzerung ---------------- */
function tunen(v, t) { v.tune = (v.tune || 0) | t; const b = v.spec0 || (v.spec0 = v.spec); v.spec = { ...b, max: b.max * (v.tune & 1 ? 1.18 : 1), acc: b.acc * (v.tune & 1 ? 1.22 : 1), zaeh: (b.zaeh || 1) * (v.tune & 2 ? 0.55 : 1), name: b.name + (v.tune ? ' ✦' : '') }; }
function werkstatt(v) {
  if (Reiz.dlg || Reiz.kampf) return false; if (v.type === 'polis' || v.type === 'polis2') { say('Lackierer: „Einen Streifenwagen? Vergiss es!“', 2.5); return true; } if (G.wantedLock) { say('Lackierer: „Du bist zu heiß – verschwinde!“', 2.5); return true; }
  const kauf = (preis, tun, text) => { if (geld() < preis) { say(`Dafür fehlen dir ${preis - geld()} €.`, 3); Sfx.play('fail'); return; } addMoney(-EUR(preis)); tun(); FX.glint(v.x, v.z, 0.3, 1, 0.5); say(text, 3.5); speichern(); };
  const o = ['Lackieren und reparieren – 300 € (Fahndung weg)', v.tune & 1 ? 'Motor ist schon frisiert' : 'Motor frisieren – 450 € (schneller, mehr Antritt)', v.tune & 2 ? 'Panzerung ist schon drin' : 'Panzerung – 600 € (hält fast doppelt so viel aus)', 'Nix, danke.'];
  frage('Werkstatt', `Was soll’s sein für deinen ${v.spec.name}?`, o, a => { if (a === 1) kauf(300, () => { recolor(v); v.health = 100; if (G.wanted) setWanted(0); }, 'Frisch lackiert und repariert – Fahndung gelöscht.'); else if (a === 2 && !(v.tune & 1)) kauf(450, () => tunen(v, 1), 'Der Motor ist frisiert: mehr Tempo, mehr Antritt.'); else if (a === 3 && !(v.tune & 2)) kauf(600, () => tunen(v, 2), 'Panzerung eingebaut – der hält jetzt was aus.'); }, { dauer: 20 }); return true;
}

Reiz.init = function () {
  G.ev.reizZiel = () => { const E = Reiz.ev; if (!E) return null; const bew = E.typ === 'raub' ? E.q : E.typ === 'dieb' ? (E.ph === 0 ? E.q : E.v) : E.typ === 'geld' || E.typ === 'schatten' ? E.v : null; if (bew) { bew.direkt = true; return bew; } return E.x !== undefined ? E : null; };      // wohin der Pfeil während eines Ereignisses zeigt
  G.ev.werkstatt = werkstatt; G.ev.karte = karte; revInit(); stellInit(); fetch('anrufe.json').then(r => r.json()).then(d => { TON.d = d; }).catch(() => { });
  { const s = document.createElement('style'); s.textContent = '#telpc{position:absolute;left:156px;top:14px;z-index:5;pointer-events:auto;cursor:pointer;background:rgba(16,14,12,.78);border:2px solid #ffc93c;border-radius:11px;padding:5px 9px 4px;font:700 12px Rubik,sans-serif;color:#fff;text-shadow:none;line-height:1}#telpc span{font-size:20px;display:block;text-align:center;color:#ffc93c}#telpc.klingelt{background:#ffc93c;color:#1a1612;animation:telk .5s infinite alternate}#telpc.klingelt span{color:#1a1612}body.touch #telpc{display:none}'; document.head.appendChild(s);
    const e = Reiz.pc = document.createElement('div'); e.id = 'telpc'; e.setAttribute('role', 'button'); e.setAttribute('aria-label', 'Telefon öffnen (Taste K)'); e.innerHTML = '<span>☎</span>Taste K'; e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); telefon(); }); document.getElementById('hud').appendChild(e); }      // am PC: sichtbares Telefon neben der Karte
  const r = st(); if (S.garage && r.gt) for (const v of G.vehicles) if (v.type === S.garage[0] && !v.driver && !v.tune) { tunen(v, r.gt); break; }      // das Tuning des eigenen Wagens bleibt erhalten
};
Reiz.update = function (dt) {
  const p = G.player; if (!p || !G.started) return; const D = Reiz.dlg;
  if (In.press.tel) telefon(); const bt = Reiz.bt || (Reiz.bt = document.getElementById('bTel')); if (bt) bt.classList.toggle('klingelt', !!(Reiz.dlg && Reiz.dlg.anruf)); if (Reiz.pc) Reiz.pc.classList.toggle('klingelt', !!(Reiz.dlg && Reiz.dlg.anruf));
  if (D) { D.t -= dt; if (D.t <= 0 || p.dead) antwort(D.aus); }
  const c = G.lastCar; if (c && S.garage && c.type === S.garage[0] && c.col === S.garage[1] && (st().gt || 0) !== (c.tune || 0)) { st().gt = c.tune || 0; }
  reviere(dt); einnahmen(dt); stellplatz(dt); if (p.dead) { if (Reiz.ev && Reiz.ev.typ !== 'warte') { if (Reiz.ev.v) Reiz.ev.v.mission = false; if (Reiz.ev.q) Reiz.ev.q.mis = false; fertig(60); } return; }
  const E = Reiz.ev; if (E) { if (Auftrag.akt) { if (E.v) E.v.mission = false; if (E.q) { E.q.mis = false; E.q.geh = null; } fertig(90); return; } if (E.typ === 'raub') raub(dt, E); else if (E.typ === 'geld') geldwagen(dt, E); else if (E.typ === 'dieb') dieb(dt, E); else if (E.typ === 'wette') wettfahrt(dt, E); else if (E.typ === 'schatten') beschatten(dt, E); else if (E.typ === 'ware') liefern(dt, E); else if (E.typ === 'falle') falle(dt, E); return; }
  if (!frei()) return; Reiz.racheT -= dt; if (Reiz.racheT <= 0) { Reiz.racheT = 200 + Math.random() * 200; if (G.wanted === 0 && rache()) return; }
  Reiz.t -= dt; if (Reiz.t > 0 || G.wanted > 0) return; Reiz.t = 12;
  const L = p.inVeh ? [transporter, wette, schatten, ware, ueberfall, ueberfall] : [ueberfall, ueberfall, autodieb, autodieb, hinterhalt, hinterhalt, transporter], f = zuf(L); if (!f()) zuf(L)();
};
Reiz.test = { telefon, waehle, ueberfall, transporter, autodieb, wette, rache, frage, schatten, ware, hinterhalt, karte };
