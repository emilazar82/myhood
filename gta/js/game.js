// TEHRAN 1405 – Spielsysteme: Missionen, €-Wirtschaft, Marker, HUD, Minimap, Speichern
import { THREE, G, clamp, fmtT, In } from './core.js';
import { Hoehe, hy, boden, hFlach, hNeig } from './hoehe.js';
import { Innen, hausName } from './innen.js';
import { W, randomCurb, districtAt, streetAt, nearestNode, neighbors, fuehrung } from './world.js';
import { SPECS, spawnVehicle, removeVehicle, recolor, clearAround, setWanted, placePlayer, trafficAI, populate, WAFFEN, waffeGeben, waffeHat } from './actors.js';
import { FX, Sfx } from './fx.js';
import { Reiz } from './reiz.js';
import { Auftrag } from './auftrag.js';
import { Leben } from './leben.js';

const $ = id => document.getElementById(id);
const FA = { 'Tajrish': 'تجریش', 'Niavaran': 'نیاوران', 'Saadat Abad': 'سعادت‌آباد', 'Ekbatan': 'اکباتان', 'Vanak': 'ونک', 'Tehranpars': 'تهرانپارس', 'Azadi': 'آزادی', 'Enghelab': 'انقلاب', 'Piroozi': 'پیروزی', 'Rah-Ahan': 'راه‌آهن', 'Bazaar': 'بازار', 'Shush': 'شوش' };
const SAVE = 'myhood_gta_v2';
export const S = { mission: 0, coins: [], best: 0, done: {}, bank: 0, steine: { roh: 0, schliff: 0 }, haus: null, garage: null };
export function speichern() { save(); }
export function auftragFertig(id) { S.done[id] = (S.done[id] || 0) + 1; save(); }
const M = { active: null, step: -1, timer: null, marker: null, veh: null, target: null, waitT: 0, def: null };
const TX = { on: false, stage: '', marker: null, fare: 0, timer: 0, streak: 0, dist: 0 };
const markers = []; let phoneM = null, hot = 'alborz', sellLock = false, sellT = 0, sprayCd = 0, ringT = 0, lastDist = '', distT = 0, bigT = 0, subT = 0, shownMoney = 0, gainT = 0, frozen = 0, frozenFn = null, mapOpen = false, vehT = 0;

/* ---------------- Speichern ---------------- */
export function loadSave() { try { const d = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (d) { S.mission = d.mission | 0; S.coins = d.coins || []; S.best = d.best | 0; S.done = d.done || {}; S.bank = d.bank | 0; S.steine = d.steine || { roh: 0, schliff: 0 }; S.haus = d.haus ?? null; S.hausA = d.hausA || ''; S.garage = d.garage || null; S.reiz = d.reiz || {}; S.proviant = d.proviant || []; if (d.ars) { Object.assign(G.ars.wf, d.ars.wf || {}); Object.assign(G.ars.mun, d.ars.mun || {}); G.ars.akt = d.ars.akt || 'faust'; } G.money = +d.money || 0; return true; } } catch (e) { } return false; }
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ money: G.money, mission: S.mission, coins: S.coins, best: S.best, done: S.done, bank: S.bank, steine: S.steine, haus: S.haus, hausA: S.hausA || '', garage: S.garage, reiz: S.reiz || {}, proviant: S.proviant || [], ars: G.ars })); } catch (e) { } }
export function resetSave() { S.mission = 0; S.coins = []; S.best = 0; S.done = {}; S.bank = 0; S.steine = { roh: 0, schliff: 0 }; S.haus = null; S.garage = null; S.reiz = {}; S.proviant = []; G.money = 0; try { localStorage.removeItem(SAVE); } catch (e) { } }

/* ---------------- Marker ---------------- */
export function addMarker(x, z, color, r = 4, o = {}) {
  const g = new THREE.Group(), mat = c => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: c, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 36).rotateX(-Math.PI / 2), mat(0.95)), disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 36).rotateX(-Math.PI / 2), mat(0.16)), beam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 9, 28, 1, true), mat(0.13));
  beam.position.y = 4.5; g.add(ring, disc, beam); g.position.set(x, 0.3 + boden(x, z), z); g.renderOrder = 4; G.scene.add(g);
  const m = { x, z, r, color, g, follow: o.follow || null, blip: o.blip || '●', big: !!o.big }; markers.push(m); return m;
}
export function delMarker(m) { if (!m) return; const i = markers.indexOf(m); if (i >= 0) markers.splice(i, 1); G.scene.remove(m.g); m.g.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); }
const inM = (m, extra = 0) => m && Math.hypot(G.player.x - m.x, G.player.z - m.z) < m.r + extra;

/* ---------------- HUD-Texte ---------------- */
export function say(t, secs = 3) { const e = $('sub'); if (!t || !String(t).trim()) { e.classList.remove('on'); subT = 0; return; } e.textContent = t; e.classList.add('on'); subT = secs; }
export function big(t, s = '', cls = '') { $('bigt').textContent = t; $('bigs').textContent = s; const e = $('big'); e.className = 'on ' + cls; bigT = 3.6; }
export function objective(t) { const e = $('objt'); document.body.classList.toggle('hatziel', !!t); if (e.textContent !== t) { e.textContent = t; $('obj').classList.toggle('on', !!t); if (t) { e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); } } }
export function addMoney(n, quiet) { G.money = Math.max(0, G.money + n); if (!quiet) { const e = $('gain'); e.textContent = (n >= 0 ? '+' : '−') + fmtT(Math.abs(n)) + ' €'; e.className = n >= 0 ? 'on' : 'on neg'; gainT = 2.4; if (n > 0) Sfx.play('cash'); } save(); }

/* ---------------- Missionen ---------------- */
const pos = p => typeof p === 'string' ? W.poi[p] : p;
const MISSIONS = [
  { title: 'Chai für Tajrish', boss: 'Agha Reza', phone: 0, reward: 12e6, brief: 'Agha Reza: „Salam, Javoon! Meine Samoware müssen nach Tajrish, bevor der Tee kalt wird.“',
    steps: [{ t: 'veh', text: 'Besorg dir ein Fahrzeug – stell dich neben ein Auto und steig ein.' }, { t: 'goto', p: 'bazaarLoad', veh: 1, stop: 1, text: 'Fahr zur Laderampe am Großen Basar (Valiasr-Seite).' }, { t: 'goto', p: 'tajrishDrop', veh: 1, stop: 1, time: 165, text: 'Bring die Samoware nach Tajrish – immer die Valiasr hoch nach Norden!' }] },
  { title: 'Der blaue Vanet', boss: 'Dayi Jamshid', phone: 1, reward: 20e6, brief: 'Dayi Jamshid: „Am Bahnhof Rah-Ahan steht ein blauer Vanet voller Pistazien. Bring ihn heil in meine Garage.“',
    steps: [{ t: 'steal', type: 'vanet', p: 'stationLot', text: 'Schnapp dir den Abi-Vanet am Bahnhof Rah-Ahan.' }, { t: 'goto', p: 'garage', keep: 1, stop: 1, minHealth: 45, text: 'Bring den Vanet zur Garage in Shush – nicht zerbeulen, sonst sind die Pistazien hin!' }] },
  { title: 'Schichtwechsel', boss: 'Agha Reza', phone: 2, reward: 18e6, brief: 'Agha Reza: „Mein Cousin ist krank. Fahr seine Taxi-Stammgäste – pünktlich, bitte!“',
    steps: [{ t: 'veh', type: 'taxi', text: 'Besorg dir ein Taxi (gelb oder grün).' }, { t: 'goto', p: ['taxi', 0], veh: 1, stop: 1, text: 'Hol Khanom Mahin in Enghelab ab.' }, { t: 'goto', p: ['taxi', 1], veh: 1, stop: 1, time: 75, text: 'Sie muss zum Park in Tajrish – beeil dich!' }, { t: 'goto', p: ['taxi', 2], veh: 1, stop: 1, time: 80, text: 'Nächster Gast wartet in Ekbatan.' }, { t: 'goto', p: ['taxi', 3], veh: 1, stop: 1, time: 85, text: 'Zum Großen Basar!' }, { t: 'goto', p: ['taxi', 4], veh: 1, stop: 1, time: 80, text: 'Letzte Tour: Abholung in Tehranpars.' }, { t: 'goto', p: ['taxi', 5], veh: 1, stop: 1, time: 110, text: 'Einmal quer durch die Stadt nach Azadi.' }] },
  { title: 'Schulden sind Schulden', boss: 'Dayi Jamshid', phone: 3, reward: 30e6, brief: 'Dayi Jamshid: „Ein Kunde zahlt nicht. Er fährt einen Parsa 405 – erklär ihm das mit deiner Stoßstange.“',
    steps: [{ t: 'veh', text: 'Besorg dir etwas Stabiles.' }, { t: 'ram', type: 'parsa', p: 'debtStart', text: 'Ramme den Parsa des Schuldners, bis er aufgibt!' }] },
  { title: 'Valiasr Grand Prix', boss: 'Khanom Shirin', phone: 4, reward: 40e6, brief: 'Khanom Shirin: „Mein Shemroon GT braucht Auslauf. Zeig mir, dass du fahren kannst – Runde über Niavaran und Shariati.“',
    steps: [{ t: 'steal', type: 'gt', p: 'raceCar', col: 0xd4a017, text: 'Steig in den goldenen Shemroon GT.' }, ...[0, 1, 2, 3, 4, 5, 6].map(i => ({ t: 'goto', p: ['race', i], keep: 1, r: 11, cp: 1, time: i ? 0 : 48, addTime: i ? 27 : 0, text: `Checkpoint ${i + 1} von 7 – gib Gas!` }))] },
  { title: 'Die Juwelen von Tajrish', boss: 'Khanom Shirin', phone: 5, reward: 80e6, brief: 'Khanom Shirin: „Meine Leute räumen einen Juwelier aus. Du bist der Fahrer. Motor laufen lassen!“',
    steps: [{ t: 'veh', text: 'Besorg dir einen schnellen Wagen.' }, { t: 'wait', p: 'jeweler', secs: 9, wantedAfter: 3, text: 'Warte vor dem Juwelier, bis die Crew einlädt.' }, { t: 'lose', text: 'Alarm! Häng die Polizei ab – oder lass umlackieren (grüner Marker).' }, { t: 'goto', p: 'garage', veh: 1, stop: 1, text: 'Bring die Beute zur Garage in Shush.' }] },
  { title: 'Azadi bei Nacht', boss: 'Agha Reza', phone: 6, reward: 250e6, brief: 'Agha Reza: „Das große Ding. Ein Alborz X7 voller Goldmünzen muss zum Azadi-Turm. Die ganze Stadt wird dich jagen.“',
    steps: [{ t: 'steal', type: 'alborz', p: 'finalCar', col: 0x16171a, text: 'Steig in den schwarzen Alborz X7 in Niavaran.' }, ...[0, 1, 2, 3].map(i => ({ t: 'goto', p: ['final', i], keep: 1, r: 11, cp: 1, lock: 3, wanted: i ? null : 3, text: 'Halte dich an die Route – die Polizei ist dir auf den Fersen!' })), { t: 'goto', p: 'azadiEnd', keep: 1, stop: 1, lock: 4, wanted: 4, text: 'Letzter Abschnitt: zum Azadi-Turm!' }] },
];
const P2 = p => Array.isArray(p) ? W.poi[p[0]][p[1]] : pos(p);
function startMission(k) {
  const d = MISSIONS[k]; M.def = d; M.active = d; M.step = -1; M.timer = null; if (TX.on) endTaxi(''); delMarker(phoneM); phoneM = null;
  big(d.title, `Mission ${k + 1} · ${d.boss}`, 'gold'); say(d.brief, 6.5); nextStep();
}
function nextStep() {
  delMarker(M.marker); M.marker = null; M.step++; const d = M.def; if (M.step >= d.steps.length) return passMission();
  const s = d.steps[M.step], p = s.p ? P2(s.p) : null; M.waitT = 0;
  if (s.t === 'steal' || s.t === 'ram') {
    clearAround(p.x, p.z, 8); const v = spawnVehicle(s.type, p.x, p.z, p.h || 0, { col: s.col }); v.mission = true;
    if (s.t === 'ram') { const a = nearestNode(p.x, p.z), nb = neighbors(a[0], a[1]); v.driver = 'ai'; v.ai = trafficAI(a, nb[0], 0); v.ai.flee = 1e6; v.ai.fs = 22; v.target = true; v.health = 130; M.target = v; M.marker = addMarker(p.x, p.z, 0xff3040, 4, { follow: v }); }
    else { M.veh = v; M.marker = addMarker(p.x, p.z, 0x19f5d5, 4, { follow: v }); }
  } else if (p) M.marker = addMarker(p.x, p.z, s.cp ? 0xff9a1e : 0xffd21e, s.r || 5, { big: true });
  if (s.time) M.timer = s.time; else if (s.addTime) M.timer += s.addTime; else if (!s.cp) M.timer = null;
  if (s.wanted != null) setWanted(s.wanted); G.wantedLock = s.lock || 0; objective(s.text);
}
function endMission() { delMarker(M.marker); M.marker = null; if (M.veh) M.veh.mission = false; if (M.target && !M.target.gone) { M.target.mission = false; M.target.target = false; if (M.target.ai) { M.target.ai.flee = 0; } } M.veh = M.target = null; M.active = null; M.timer = null; G.wantedLock = 0; sellLock = true; objective(''); placePhone(); }
function passMission() {
  const d = M.def; endMission(); if (G.wanted) setWanted(0); S.mission++; addMoney(d.reward, true); Sfx.play('pass'); big('MISSION BESTANDEN', '+' + fmtT(d.reward) + ' €', 'gold'); placePhone();
  if (S.mission >= MISSIONS.length) setTimeout(() => { big('KÖNIG VON IDAR-OBERSTEIN', 'Alle Missionen geschafft – die Stadt gehört dir.', 'gold'); say('Taxi fahren, Autos verkaufen, Goldmünzen suchen: Tehran bleibt offen.', 8); }, 4500);
}
function failMission(why) { if (!M.active) return; endMission(); Sfx.play('fail'); big('MISSION GESCHEITERT', why, 'red'); }
function placePhone() { delMarker(phoneM); phoneM = null; if (!W.noMissions && S.mission < MISSIONS.length && !M.active) { const p = W.poi.phones[MISSIONS[S.mission].phone]; phoneM = addMarker(p.x, p.z, 0xffd21e, 2.4, { big: true, blip: 'T' }); } }
function updateMission(dt) {
  const p = G.player, v = p.inVeh;
  if (!M.active) {
    if (phoneM) { const d = Math.hypot(p.x - phoneM.x, p.z - phoneM.z); ringT -= dt; if (d < 45 && ringT <= 0) { ringT = 2.6; Sfx.play('ring', clamp(1.3 - d / 40, 0.15, 1)); } if (d < phoneM.r + (v ? 3 : 0.4) && Math.hypot(p.vx, p.vz) < 6.5 && G.wanted === 0) startMission(S.mission); else if (d < 9 && G.wanted > 0 && subT <= 0) say('Erst die Polizei loswerden, dann ans Telefon.', 2); }
    return;
  }
  const s = M.def.steps[M.step]; if (!s) return;
  if (M.timer != null) { M.timer -= dt; if (M.timer <= 0) return failMission('Zeit abgelaufen!'); }
  if (M.veh && M.veh.wreck) return failMission('Das Fahrzeug ist zerstört.');
  if (s.minHealth && M.veh && M.veh.health < s.minHealth) return failMission('Die Ware ist ruiniert.');
  if (G.wantedLock && G.wanted < G.wantedLock) setWanted(G.wantedLock);
  if (s.keep && M.veh && v !== M.veh) { objective('Steig wieder in den ' + M.veh.spec.name + '!'); if (M.marker) M.marker.g.visible = false; return; } else if (M.marker) { M.marker.g.visible = true; if (s.t !== 'wait' || M.waitT === 0) objective(s.text); }
  const sp = Math.hypot(p.vx, p.vz);
  if (s.t === 'veh') { if (v && (!s.type || v.type === s.type)) nextStep(); }
  else if (s.t === 'steal') { if (v === M.veh) nextStep(); }
  else if (s.t === 'goto') { if (inM(M.marker) && (!s.veh || v) && (!s.stop || sp < 3.5)) { FX.glint(M.marker.x, M.marker.z); Sfx.play('coin'); nextStep(); } }
  else if (s.t === 'wait') { if (inM(M.marker) && v && sp < 2) { M.waitT += dt; objective(s.text + ' ' + '▮'.repeat(Math.floor(M.waitT / s.secs * 10)) + '▯'.repeat(10 - Math.floor(M.waitT / s.secs * 10))); if (M.waitT >= s.secs) { if (s.wantedAfter) setWanted(s.wantedAfter); say('Crew: „Alles drin – FAHR!“', 3); nextStep(); } } }
  else if (s.t === 'lose') { if (G.wanted === 0) nextStep(); }
  else if (s.t === 'ram') { const t = M.target; if (t.gone) return failMission('Der Schuldner ist entkommen.'); if (Math.hypot(t.x - p.x, t.z - p.z) > 260) return failMission('Der Schuldner ist entkommen.'); if (t.health <= 55 || t.wreck) { if (!t.wreck) { t.driver = null; t.ai = null; } say('Schuldner: „Okay, okay! Ich zahle!“', 3.5); nextStep(); } }
}

/* ---------------- Taxi-Schicht ---------------- */
function taxiNext(stage) {
  const p = G.player; let c = null; for (let i = 0; i < 40; i++) { const q = randomCurb(), d = Math.hypot(q.x - p.x, q.z - p.z); if (stage === 'pick' ? (d > 110 && d < 420) : (d > 320 && d < 1100)) { c = q; c.dist = d; break; } } if (!c) c = Object.assign(randomCurb(), { dist: 400 });
  delMarker(TX.marker); TX.marker = addMarker(c.x, c.z, stage === 'pick' ? 0xffd21e : 0x30ff80, 5, { big: true }); TX.stage = stage; TX.dist = c.dist;
  if (stage === 'pick') { TX.timer = 0; objective('Taxi: Fahrgast wartet in ' + c.d + '.'); } else { TX.fare = Math.round((150000 + c.dist * 900) * (1 + TX.streak * 0.15) / 1000) * 1000; TX.timer = c.dist / 10 + 20; objective('Taxi: Fahrgast will nach ' + c.d + ' – Fahrpreis ' + fmtT(TX.fare) + ' T.'); }
}
function endTaxi(msg) { if (!TX.on) return; TX.on = false; delMarker(TX.marker); TX.marker = null; TX.timer = 0; if (TX.streak > S.best) { S.best = TX.streak; save(); } if (!M.active) objective(''); if (msg) say(msg, 3); TX.streak = 0; }
function updateTaxi(dt) {
  const p = G.player, v = p.inVeh;
  if (In.press.taxi && v && v.type === 'taxi' && !M.active) { if (TX.on) endTaxi('Taxi-Schicht beendet.'); else { TX.on = true; TX.streak = 0; say('Taxi-Schicht gestartet. Bring Fahrgäste ans Ziel!', 3); taxiNext('pick'); } }
  if (!TX.on) return; if (!v || v.type !== 'taxi' || v.wreck) return endTaxi('Taxi-Schicht beendet.');
  if (TX.stage === 'drop') { TX.timer -= dt; if (TX.timer <= 0) { TX.streak = 0; say('Fahrgast: „Zu langsam, Agha!“ – ausgestiegen ohne zu zahlen.', 3); return taxiNext('pick'); } }
  if (inM(TX.marker) && Math.hypot(p.vx, p.vz) < 2.5) {
    if (TX.stage === 'pick') { Sfx.play('door'); taxiNext('drop'); }
    else { const tip = Math.round(TX.timer * 9000 / 1000) * 1000; TX.streak++; addMoney(TX.fare + tip); say(`Fahrgast: „Merci!“ – ${fmtT(TX.fare)} T + ${fmtT(tip)} T Trinkgeld · Serie ×${TX.streak}`, 3.5); taxiNext('pick'); }
  }
}

/* ---------------- Welt-Interaktionen ---------------- */
let werkLock = false, sprayM = [], garageM = null, gunM = [], coinM = [];
function setupWorldMarkers() {
  sprayM = W.poi.sprays.map(p => addMarker(p.x, p.z, 0x30ff80, 4, { blip: 'L' }));
  garageM = addMarker(W.poi.garage.x, W.poi.garage.z, 0xff4fb0, 4.5, { blip: 'G' });
  gunM = W.poi.guns.map(p => Object.assign(addMarker(p.x, p.z, 0xff3040, 1.3, { blip: '' }), { cd: 0 }));
  coinM = W.poi.coins.map((p, i) => S.coins.includes(i) ? null : Object.assign(addMarker(p.x, p.z, 0xb565ff, 1.0, { blip: '' }), { i }));
}
function updateWorld(dt) {
  const p = G.player, v = p.inVeh, sp = Math.hypot(p.vx, p.vz); sprayCd -= dt;
  { let drin = false; if (v) for (const m of sprayM) if (inM(m)) { drin = true; if (sp < 4 && !werkLock && sprayCd <= 0) { werkLock = true; sprayCd = 2; if (G.ev.werkstatt) G.ev.werkstatt(v); } } if (!drin) werkLock = false; }      // Werkstatt: Lack, Motor, Panzerung – siehe reiz.js; erst wieder nach dem Wegfahren
  if (!inM(garageM, 2)) sellLock = false;
  if (v && inM(garageM) && !M.active && !TX.on && !sellLock && sp < 1.5) {
    sellT += dt; if (sellT > 1.1) {
      sellT = 0; if (v.type === 'polis') { say('Dayi Jamshid: „Einen Streifenwagen kauf ich nicht!“', 2.5); sprayCd = 3; }
      else { const val = Math.round(v.spec.val * 1e6 * (0.35 + 0.65 * v.health / 100) * (v.type === hot ? 2 : 1) / 1e5) * 1e5, name = v.spec.name, x = garageM.x, z = garageM.z; removeVehicle(v); p.inVeh = null; placePlayer(x, z); p.health = Math.max(p.health, 1); addMoney(val); const ks = ['alborz', 'gt', 'parsa', 'soren', 'vanet', 'bus']; hot = ks[(ks.indexOf(hot) + 1) % ks.length]; say(`Dayi Jamshid: „${name}? Nehm ich.“ Heute doppelt gesucht: ${SPECS[hot].name}.`, 5); }
    }
  } else sellT = 0;
  for (const m of gunM) { if (m.cd > 0) { m.cd -= dt; m.g.visible = m.cd <= 0; continue; } if (p.onFoot && inM(m, 0.6)) { waffeGeben('pistole', 24); m.cd = 90; m.g.visible = false; Sfx.play('coin'); say('Pistole aufgehoben (+24 Schuss). Schießen: Leertaste bzw. FEUER. Waffe wechseln: Q bzw. WAFFE.', 4); } }
  for (let k = 0; k < coinM.length; k++) { const m = coinM[k]; if (m && p.onFoot && inM(m, 0.7)) { S.coins.push(m.i); delMarker(m); coinM[k] = null; FX.glint(m.x, m.z); Sfx.play('coin'); S.steine.roh++; save(); say(`Rohachat gefunden (${S.coins.length} von ${W.poi.coins.length})! Lass ihn im Edelsteinladen schleifen und verkauf ihn an der Börse.`, 4.5); if (S.coins.length === W.poi.coins.length) { addMoney(2000e4); big('ALLE ROHSTEINE GEFUNDEN', '+2.000 € Finderlohn', 'gold'); } } }
}

/* ---------------- Ereignisse ---------------- */
function freeze(secs, fn) { frozen = secs; frozenFn = fn; $('fade').classList.add('on'); }
G.ev = {
  say, hud() { },
  enter(v) { G.lastCar = v; $('vname').textContent = v.spec.name; vehT = 3; { const sp = v.spec, pk = (n, m) => '●'.repeat(clamp(Math.round(n / m * 5), 1, 5)) + '○'.repeat(5 - clamp(Math.round(n / m * 5), 1, 5)); if (v.type !== 'taxi' || M.active || TX.on || Auftrag.akt) say(`${sp.name} · ${Math.round(sp.max * 3.6 / 10) * 10} km/h · Antritt ${pk(sp.acc, 17)} · Robust ${pk(1 / (sp.zaeh || 1), 2)}`, 3.2); } if (v.type === 'taxi' && !M.active && !TX.on) say(G.isTouch ? 'Taxi! Tippe TAXI für eine Schicht.' : 'Taxi! Drücke T für eine Taxi-Schicht.', 3.5); },
  exit() { },
  wasted() { const fee = Math.min(G.money, Math.max(2e6, Math.round(G.money * 0.1 / 1e5) * 1e5)); big('ERLEDIGT!', 'Krankenhausrechnung: ' + fmtT(fee) + ' €', 'red'); Sfx.play('fail'); const wasM = M.active; if (wasM) endMission(); Auftrag.abbruch('Du bist im Krankenhaus gelandet.'); endTaxi(''); freeze(2.8, () => { addMoney(-fee, true); setWanted(0); placePlayer(W.poi.hospital.x, W.poi.hospital.z); populate(); if (wasM) say('Mission gescheitert – das Telefon klingelt wieder.', 3); }); },
  busted() { const fee = Math.min(G.money, Math.max(1e6, Math.round(G.money * 0.15 / 1e5) * 1e5)); big('ERWISCHT!', 'Strafe: ' + fmtT(fee) + ' €', 'red'); Sfx.play('fail'); const wasM = M.active; if (wasM) endMission(); Auftrag.abbruch('Die Polizei hat dich erwischt.'); endTaxi(''); G.player.dead = true; freeze(2.8, () => { addMoney(-fee, true); { const A = G.ars, hatte = A.wf.pistole || A.wf.schrot || A.wf.mp; A.wf.pistole = A.wf.schrot = A.wf.mp = 0; A.mun.pistole = A.mun.schrot = A.mun.mp = 0; A.akt = A.wf.schlaeger ? 'schlaeger' : 'faust'; if (hatte) say('Die Polizei hat deine Schusswaffen einkassiert.', 4); save(); } setWanted(0); placePlayer(W.poi.police.x, W.poi.police.z); populate(); if (wasM) say('Mission gescheitert – das Telefon klingelt wieder.', 3); }); },
};
export const isFrozen = () => frozen > 0;

/* ---------------- HUD ---------------- */
let mini, mctx, mapc;
export function initGame() {
  mini = $('mini'); mctx = mini.getContext('2d'); mapc = $('mapc'); setupWorldMarkers(); placePhone(); Auftrag.init(); Leben.init(); Reiz.init(); shownMoney = G.money; $('moneyv').textContent = fmtT(G.money);
  mini.addEventListener('pointerdown', e => { e.stopPropagation(); In.press.map = true; }); $('mapov').addEventListener('pointerdown', () => { In.press.map = true; });
}
let strT = 0, strN = '';
export function welcome() { big('MYHOOD', 'Idar-Oberstein · ' + districtAt(G.player.x, G.player.z), 'gold'); say('Folge der blauen Linie zum türkisen Kreis: dein erster Auftrag führt nach Hammerstein. Jedes Haus ist offen – lauf einfach in die Tür.', 9); lastDist = districtAt(G.player.x, G.player.z); }
function drawBlip(c, x, y, col, ch, r = 5) { c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, r + 1.5, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); if (ch) { c.fillStyle = '#000'; c.font = `700 ${r * 1.5}px Rubik,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y + 0.5); } }
const hex = n => '#' + n.toString(16).padStart(6, '0');
function drawMini() {
  if (Innen.b) { Innen.karte(mctx, mini.width, G.player, markers.filter(m => m.g.visible !== false)); return; }
  const p = G.player, c = mctx, sz = mini.width, R = 150, S_ = W.mapS, O = W.mapO, k = sz / (2 * R);
  c.fillStyle = '#12151b'; c.fillRect(0, 0, sz, sz); c.drawImage(W.map, (p.x - R + O) * S_, (p.z - R + O) * S_, 2 * R * S_, 2 * R * S_, 0, 0, sz, sz);
  const put = (x, z) => { let dx = (x - p.x) * k, dz = (z - p.z) * k; const m = sz / 2 - 9, l = Math.max(Math.abs(dx), Math.abs(dz)); if (l > m) { dx *= m / l; dz *= m / l; } return [sz / 2 + dx, sz / 2 + dz]; };
  if (routeP && routeM && routeM.visible) { c.strokeStyle = '#2f9bff'; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); routeP.forEach((q, i) => { const x = sz / 2 + (q[0] - p.x) * k, y = sz / 2 + (q[1] - p.z) * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
  for (const m of markers) { if (!m.blip || (!m.big && Math.hypot(m.x - p.x, m.z - p.z) > R * 1.4)) continue; const [x, y] = put(m.x, m.z); drawBlip(c, x, y, hex(m.color), m.blip === '●' ? '' : m.blip, m.big ? 7 : 6); }
  if (G.wanted) for (const v of G.vehicles) if (v.driver === 'cop') { const [x, y] = put(v.x, v.z); drawBlip(c, x, y, Math.floor(G.t * 6) % 2 ? '#ff3030' : '#3a7bff', '', 4.5); }
  c.font = '700 15px Rubik, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(10,12,18,.9)';
  for (const m of W.marken || []) { if (Math.abs(m.x - p.x) > R * 0.95 || Math.abs(m.z - p.z) > R * 0.95) continue; const x = sz / 2 + (m.x - p.x) * k, y = sz / 2 + (m.z - p.z) * k; c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y, 4, 0, 6.3); c.fill(); c.strokeText(m.n, clamp(x, 60, sz - 60), y - 12, 170); c.fillText(m.n, clamp(x, 60, sz - 60), y - 12, 170); }
  c.fillStyle = '#fff'; c.font = '800 17px Rubik, sans-serif'; c.strokeText('N', sz / 2, 13); c.fillText('N', sz / 2, 13); c.beginPath(); c.moveTo(sz / 2 - 6, 26); c.lineTo(sz / 2, 20); c.lineTo(sz / 2 + 6, 26); c.fill();
  c.save(); c.translate(sz / 2, sz / 2); c.rotate(p.h + Math.PI / 2); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.stroke(); c.fill(); c.restore();
}
function drawMap() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight; mapc.width = w * dpr; mapc.height = h * dpr; const c = mapc.getContext('2d'); c.scale(dpr, dpr);
  const k = Math.min((w - 20) / W.map.width, (h - 70) / W.map.height), ox = (w - W.map.width * k) / 2, oy = (h - 50 - W.map.height * k) / 2 + 8, T = (x, z) => [ox + (x + W.mapO) * W.mapS * k, oy + (z + W.mapO) * W.mapS * k];
  c.drawImage(W.map, ox, oy, W.map.width * k, W.map.height * k); c.textAlign = 'center'; c.textBaseline = 'middle';
  const seen = new Set(); for (const b of W.blocks) { const key = b.district; if (seen.has(key)) continue; const bs = W.blocks.filter(q => q.district === key), cx = bs.reduce((a, q) => a + q.x0 + q.x1, 0) / bs.length / 2, cz = bs.reduce((a, q) => a + q.z0 + q.z1, 0) / bs.length / 2, [x, y] = T(cx, cz); seen.add(key); c.font = `700 ${Math.max(11, 30 * k)}px Bungee, Rubik, sans-serif`; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.75)'; c.fillStyle = 'rgba(244,234,210,.92)'; c.strokeText(key.toUpperCase(), x, y); c.fillText(key.toUpperCase(), x, y); }
  c.font = `600 ${Math.max(9, 17 * k)}px Rubik, sans-serif`; c.fillStyle = '#f2b01e'; for (const [lab, lx, lz] of W.labels) { const [x, y] = T(lx, lz); c.strokeText(lab, x, y - 13); c.fillText(lab, x, y - 13); }
  for (const m of markers) if (m.blip) { const [x, y] = T(m.x, m.z); drawBlip(c, x, y, hex(m.color), m.blip === '●' ? '' : m.blip, 7); }
  if (G.ev.karte) G.ev.karte(c, T, W.mapS * k);      // Reviere einfärben
  const [px, py] = T(G.player.x, G.player.z); c.save(); c.translate(px, py); c.rotate(G.player.h + Math.PI / 2); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.stroke(); c.fill(); c.restore();
}
export function toggleMap(force) { mapOpen = force ?? !mapOpen; $('mapov').classList.toggle('hide', !mapOpen); if (mapOpen) drawMap(); return mapOpen; }
export const isMapOpen = () => mapOpen;

export function updateGame(dt) {
  if (frozen > 0) { frozen -= dt; if (frozen <= 0.6 && frozenFn) { frozenFn(); frozenFn = null; } if (frozen <= 0) $('fade').classList.remove('on'); }
  else { updateMission(dt); updateTaxi(dt); updateWorld(dt); Auftrag.update(dt); Leben.update(dt); Reiz.update(dt); }
  // Marker-Animation
  for (const m of markers) { if (m.follow) { if (m.follow.gone) continue; m.x = m.follow.x; m.z = m.follow.z; } m.g.position.set(m.x, 0.3 + boden(m.x, m.z), m.z); const s = 1 + 0.07 * Math.sin(G.t * 4 + m.x); m.g.scale.set(s, 1, s); m.g.children[2].material.opacity = 0.1 + 0.05 * Math.sin(G.t * 3); }
}
const PFEIL = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']; let ortN = '';
/** "wo bin ich": Stadtteil und das nächste Wahrzeichen mit Richtung (Norden ist oben) und Entfernung in echten Metern */
function ortsZeile(p, viertel) {
  let b = null, bd = 1e18; for (const m of W.marken || []) { const d = (m.x - p.x) ** 2 + (m.z - p.z) ** 2; if (d < bd) { bd = d; b = m; } }
  if (!b) return viertel; const d = Math.sqrt(bd), m = Math.round(d / (W.data.sc || 1) / 10) * 10;
  return viertel + ' · ' + (d < 45 ? 'an: ' + b.n : PFEIL[Math.round(Math.atan2(b.z - p.z, b.x - p.x) / (Math.PI / 4) + 8) % 8] + ' ' + b.n + ' ' + m + ' m');
}
let fu2T = 0, fuT = 0, fuZ = null, fuP = null, fuF = false, routeM = null, routeP = null;
// Routenlinie wie beim Navi: blaues Band auf dem Weg, den die Führung berechnet hat
function routeZeigen(pfad) {
  routeP = pfad; const NS = 700; if (!routeM) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 6 * 3), 3)); routeM = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x2f9bff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); routeM.frustumCulled = false; routeM.renderOrder = 3; G.scene.add(routeM); }
  if (!pfad || pfad.length < 2) { routeM.visible = false; return; }
  const A = routeM.geometry.attributes.position.array, b = 0.75, hh = W.h || (() => 0); let k = 0, n = 0;      // das Band liegt auf dem Gelände: lange Stücke werden geteilt, damit es Kuppen und Senken folgt
  for (let i = 1; i < pfad.length && i <= 159 && n < NS; i++) { const a = pfad[i - 1], c = pfad[i]; let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz); if (l < 0.3) continue; dx /= l; dz /= l; const nx = -dz * b, nz = dx * b, teile = Math.min(24, Math.max(1, Math.ceil(l / 7)));
    for (let t = 0; t < teile && n < NS; t++, n++) { const u0 = t ? l * t / teile : -b * 0.6, u1 = t === teile - 1 ? l + b * 0.6 : l * (t + 1) / teile, ax = a[0] + dx * u0, az = a[1] + dz * u0, cx = a[0] + dx * u1, cz = a[1] + dz * u1;
      for (const [x, z] of [[ax + nx, az + nz], [ax - nx, az - nz], [cx + nx, cz + nz], [ax - nx, az - nz], [cx - nx, cz - nz], [cx + nx, cz + nz]]) { A[k++] = x; A[k++] = hh(x, z) + 0.2; A[k++] = z; } } }
  routeM.geometry.attributes.position.needsUpdate = true; routeM.geometry.setDrawRange(0, k / 3); routeM.visible = k > 0;
}      // Zielpfeil folgt den Straßen (und damit den Brücken), nicht der Luftlinie
export function updateHud(dt) {
  const p = G.player, v = p.inVeh;
  // Geld
  if (shownMoney !== G.money) { const d = G.money - shownMoney; shownMoney = Math.abs(d) < 1000 ? G.money : shownMoney + d * Math.min(1, dt * 6); $('moneyv').textContent = fmtT(shownMoney); }
  if (gainT > 0) { gainT -= dt; if (gainT <= 0) $('gain').className = ''; }
  const st = $('stars'); if (st.dataset.n != G.wanted) { st.dataset.n = G.wanted; st.innerHTML = [0, 1, 2, 3, 4].map(i => `<b class="${i < G.wanted ? 'on' : ''}">★</b>`).join(''); } st.classList.toggle('blink', G.wanted > 0 && G.wantedT > 6);
  $('hpb').style.width = p.health + '%'; $('hp').classList.toggle('low', p.health < 35);
  const ve = $('veh'); ve.classList.toggle('on', !!v); if (v) $('vdb').style.width = clamp(v.health, 0, 100) + '%'; if (vehT > 0) { vehT -= dt; } $('vname').classList.toggle('show', vehT > 0 || !!v);
  { const A = G.ars, w = WAFFEN[A.akt]; $('ammo').textContent = p.onFoot ? w.name + (w.mun ? ' · ' + A.mun[A.akt] : '') : ''; }
  const tm = Auftrag.akt && Auftrag.timer != null ? Auftrag.timer : M.active && M.timer != null ? M.timer : TX.on && TX.stage === 'drop' ? TX.timer : null, te = $('timer'); te.textContent = tm == null ? '' : Math.floor(tm / 60) + ':' + String(Math.floor(tm % 60)).padStart(2, '0'); te.classList.toggle('low', tm != null && tm < 15);
  if (bigT > 0) { bigT -= dt; if (bigT <= 0) $('big').className = ''; } if (subT > 0) { subT -= dt; if (subT <= 0) $('sub').classList.remove('on'); }
  // Viertel & Straße
  const d = districtAt(clamp(p.x, 1, W.sx - 1), clamp(p.z, 1, W.sz - 1)); if (d && d !== lastDist) { lastDist = d; $('distn').textContent = d; $('distf').textContent = FA[d] || ''; $('dist').classList.add('on'); distT = 3.2; } if (distT > 0) { distT -= dt; if (distT <= 0) $('dist').classList.remove('on'); }
  strT -= dt; if (strT <= 0) { strT = 0.4; strN = Innen.b ? hausName(Innen.b) : streetAt(p.x, p.z); ortN = Innen.b ? '' : ortsZeile(p, d); } const sn = strN, se = $('street'); if (se.textContent !== sn) se.textContent = sn; const oe = $('wo'); if (oe && oe.textContent !== ortN) oe.textContent = ortN;
  const hh = Math.floor(G.tod), mm = Math.floor((G.tod % 1) * 60); $('clock').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  // Zielpfeil
  if (G.navUpd) G.navUpd();
  const tgtA = Auftrag.zielMarke() ? Auftrag.zielMarke() : (M.active && M.marker && M.marker.g.visible) ? M.marker : (M.active && M.veh) ? M.veh : TX.on ? TX.marker : phoneM, rz = G.ev.reizZiel ? G.ev.reizZiel() : null, tgt = rz || (G.nav ? G.nav : tgtA), ar = $('arrow');      // läuft ein Ereignis (Räuber, Geldtransporter …), zeigt der Pfeil dorthin
  // läuft eine eigene Navigation, steht die Entfernung zum Auftrag klein darunter – nach der Navigation führt der Pfeil wieder dorthin
  { const e2 = $('zielkm2'); if (G.nav && tgtA && !Innen.b) { fu2T -= dt; if (fu2T <= 0) { fu2T = 3; const luft2 = Math.hypot(tgtA.x - p.x, tgtA.z - p.z), f2 = luft2 > 26 ? fuehrung(p.x, p.z, tgtA.x, tgtA.z, 60, G.imWasser, !!p.onFoot) : null, m = (f2 ? Math.max(luft2, f2.ges) : luft2) / 1.8, t = (Auftrag.akt ? 'Auftrag: ' : 'Nächster Auftrag: ') + (m >= 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m'); if (e2.textContent !== t) e2.textContent = t; fuT = 0; } } else if (e2.textContent) { e2.textContent = ''; fu2T = 0; } document.body.classList.toggle('zwei', !!e2.textContent); }
  if (tgt && !Innen.b) { $('zielkm').classList.remove('raus');
    let dx = tgt.x - p.x, dz = tgt.z - p.z, dd = Math.hypot(dx, dz); const luft = dd, fuss = !!p.onFoot;
    fuT -= dt; if (fuT <= 0 || fuZ !== tgt || fuF !== fuss) { fuT = 0.3; fuZ = tgt; fuF = fuss; { const v = p.inVeh, kurs = v && Math.abs(v.vf || 0) > 4 ? { c: Math.cos(v.h) * Math.sign(v.vf), s: Math.sin(v.h) * Math.sign(v.vf) } : null; fuP = dd > 26 && !tgt.direkt ? fuehrung(p.x, p.z, tgt.x, tgt.z, fuss ? 34 : 60, G.imWasser, fuss, kurs) : null; } routeZeigen(fuP && fuP.ges >= 140 ? fuP.pfad : null); }
    G.fuP = fuP;
    const nahZ = !!tgt.direkt || luft < 75;      // bewegliche Ziele und die letzten Meter: der Pfeil zeigt geradewegs aufs Ziel statt auf den nächsten Wegpunkt
    if (fuP && !fuP.amZiel) { dd = Math.max(dd, fuP.ges); if (!nahZ) { dx = fuP.x - p.x; dz = fuP.z - p.z; } }
    { const m = (fuP ? Math.max(luft, fuP.ges) : luft) / 1.8, t = (rz ? 'Ziel' : G.nav ? 'Navi' : 'Ziel') + ': ' + (m >= 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m') + (G.nav && !rz ? ' · ' + G.nav.name : ''), e = $('zielkm'); if (e.textContent !== t) e.textContent = t; }
    // kurze Strecken: nur der Pfeil. Längere: die blaue Linie auf der Fahrbahn; der Pfeil hilft dann nur noch, wenn du abseits der Straße stehst
    if (nahZ ? luft > 6 : fuP && fuP.ges >= 140 ? fuP.ab > 14 : luft > G.viewR * 0.5 || (fuP && !fuP.amZiel)) { const a = Math.atan2(dz, dx) - ((G.camA ?? -Math.PI / 2) + Math.PI / 2), rr = Math.min(innerWidth, innerHeight) * 0.36; ar.style.transform = `translate(${Math.cos(a) * rr}px,${Math.sin(a) * rr}px) rotate(${a}rad)`; ar.classList.add('on'); ar.dataset.d = Math.round(dd / 1.8 / 10) * 10 + ' m'; } else ar.classList.remove('on');
  } else { G.fuP = null; ar.classList.remove('on'); if (fuZ) { fuZ = null; routeZeigen(null); } { const e = $('zielkm'), t = Innen.b ? Innen.hinweis(p) : tgt ? e.textContent : ''; if (e.textContent !== t) e.textContent = t; e.classList.toggle('raus', !!Innen.b); } }
  // Touch-Tasten
  if (G.isTouch) { $('bTaxi').classList.toggle('hide', !(v && v.type === 'taxi' && !M.active)); $('bHorn').classList.toggle('hide', !v); { const bt = $('bTempo'); bt.classList.toggle('hide', !v || !G.fuP || !!v.spec.still); bt.textContent = p.schnell ? 'STOPP' : 'SCHNELL'; bt.classList.toggle('an', !!p.schnell); } $('bAct').textContent = v ? 'BREMSE' : G.aktLabel || (Innen.b ? '·' : WAFFEN[G.ars.akt].mun ? 'FEUER' : 'SCHLAG'); $('bWaffe').classList.toggle('hide', !!v || !!Innen.b || !(waffeHat('schlaeger') || waffeHat('pistole') || waffeHat('schrot') || waffeHat('mp'))); $('bEnter').textContent = Innen.b && Innen.geht() ? 'STOPP' : v || Innen.b ? 'RAUS' : 'REIN'; document.body.classList.toggle('lenk', !!v && G.strg !== 'einfach'); document.body.classList.toggle('dreh', !!v && (G.strg === 'dreh' || G.strg === 'tasten')); document.body.classList.toggle('imauto', !!v); }
  if (G.hurtFlash > 0) { G.hurtFlash -= dt * 2; $('hurt').style.opacity = clamp(G.hurtFlash, 0, 1) * 0.5; }
  drawMini();
}
