// Navigation: Adresse eintippen (mit Vorschlägen), Pfeil führt über die Straßen hin. Auch „Nach Hause“.
import { G, In } from './core.js';
import { W, curbNear, fuehrung } from './world.js';
import { placePlayer, populate, spawnVehicle, removeVehicle } from './actors.js';
import { Innen } from './innen.js';
import { Auftrag } from './auftrag.js';
import { S, say, addMarker, delMarker, addMoney } from './game.js';

export const Navi = { offen: false, m: null };
const $ = id => document.getElementById(id);
const norm = t => t.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/str\.|str(?=\s|\d|$)/g, 'strasse').replace(/[^a-z0-9]/g, '');
const tuer = o => ({ x: o.x + (o.Dc / 2 + 1.6) * o.sR, z: o.z + (o.Dc / 2 + 1.6) * o.cR });
let IDX = null, STR = null;

function bauen() {
  IDX = []; STR = new Map(); const D = W.data || {};
  for (const v of D.viertel || []) IDX.push({ t: v[0], u: 'Stadtteil', k: norm(v[0]), x: v[1], z: v[2], rang: 0 });
  // Straßen: Mitte der Straße = Kante, die dem Schwerpunkt am nächsten liegt
  const grp = new Map(); for (const k of D.kanten || []) { if (k[4] < 0) continue; const a = D.knoten[k[0]], b = D.knoten[k[1]]; let g = grp.get(k[4]); if (!g) grp.set(k[4], g = []); g.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  for (const [i, g] of grp) { const n = D.namen[i]; if (!n) continue; let sx = 0, sz = 0; for (const p of g) { sx += p[0]; sz += p[1]; } sx /= g.length; sz /= g.length; let b = g[0], bd = 1e18; for (const p of g) { const d = Math.hypot(p[0] - sx, p[1] - sz); if (d < bd) { bd = d; b = p; } } const e = { t: n, u: 'Straße', k: norm(n), x: b[0], z: b[1], rang: 1, str: n, nr: [] }; IDX.push(e); STR.set(e.k, e); }
  const gesehen = new Set();
  for (const o of W.buildings) {
    if (o.n && !gesehen.has(o.n)) { gesehen.add(o.n); const p = tuer(o); IDX.push({ t: o.n, u: o.a || 'Ort', k: norm(o.n), x: p.x, z: p.z, rang: 2 }); }
    if (o.a) { const m = /^(.*\D)\s+(\d+\s*[a-zA-Z]?)$/.exec(o.a); if (!m || m[2] === '0') continue; const sk = norm(m[1]); let s = STR.get(sk); if (!s) { const p = tuer(o); s = { t: m[1], u: 'Straße', k: sk, x: p.x, z: p.z, rang: 1, str: m[1], nr: [] }; IDX.push(s); STR.set(sk, s); } if (!s.nr.some(e => e.nr === m[2])) { const p = tuer(o); s.nr.push({ t: m[1] + ' ' + m[2], u: 'Adresse', k: sk + norm(m[2]), x: p.x, z: p.z, rang: 3, nr: m[2], zahl: parseInt(m[2]) }); } }
  }
  for (const s of STR.values()) s.nr.sort((a, b) => a.zahl - b.zahl || (a.nr < b.nr ? -1 : 1));
}

function suche(q) {
  const k = norm(q); if (!k) return [];
  // „Straße 12“: Hausnummern dieser Straße
  const m = /^(.*?)(\d+[a-z]?)?$/.exec(k), sk = m[1], nr = m[2] || '';
  let out = [];
  const voll = STR.get(sk);
  if (voll && voll.nr.length) { out.push(voll); out = out.concat(nr ? voll.nr.filter(e => norm(e.nr).startsWith(nr)) : voll.nr); if (nr || q.endsWith(' ')) return out.slice(0, 60); }
  const tr = IDX.filter(e => e.k.includes(sk || k)).sort((a, b) => (a.k.startsWith(sk || k) ? 0 : 1) - (b.k.startsWith(sk || k) ? 0 : 1) || a.rang - b.rang || a.t.localeCompare(b.t));
  for (const e of tr) if (!out.includes(e)) out.push(e);
  if (nr && tr.length === 1 && tr[0].nr) out = [tr[0], ...tr[0].nr.filter(e => norm(e.nr).startsWith(nr))];
  return out.slice(0, 40);
}

function liste() {
  const q = $('navin').value, L = $('navlist'); L.textContent = ''; const r = suche(q);
  if (!r.length) { const d = document.createElement('div'); d.className = 'navleer'; d.textContent = q.trim() ? 'Keine bekannte Straße oder Adresse gefunden. Die Karte reicht von Tiefenstein, Algenrodt, Göttschied und Regulshausen über Idar und Oberstein bis Hammerstein, Enzweiler, Nahbollenbach, Weierbach, Mittel- und Kirchenbollenbach.' : 'Tipp eine Straße ein, zum Beispiel „Haupt…“ – Vorschläge erscheinen beim Schreiben.'; L.appendChild(d); return; }
  for (const e of r) { const b = document.createElement('button'); b.type = 'button'; b.className = 'naveintrag'; const s = document.createElement('b'); s.textContent = e.t; const u = document.createElement('span'); u.textContent = e.nr && e.nr.length && e.rang === 1 ? `Straße · ${e.nr.length} Hausnummern` : e.u; b.append(s, u);
    b.addEventListener('click', () => { if (e.rang === 1 && e.nr.length && norm($('navin').value) !== e.k) { $('navin').value = e.t + ' '; liste(); $('navin').focus(); } else Navi.los(e); }); L.appendChild(b); }
}

Navi.los = function (e) { if (RUF.wahl) { fahrt(e); return; } Navi.aus(true); G.nav = { x: e.x, z: e.z, name: e.t }; Navi.m = addMarker(e.x, e.z, 0x4fc3ff, 2.2, { blip: 'Z', big: true }); Navi.zu(); say('Navigation: ' + e.t + ' – folge dem Pfeil.', 4); };
Navi.aus = function (still) { if (Navi.m) { delMarker(Navi.m); Navi.m = null; } if (G.nav && !still) say('Navigation beendet.', 2); G.nav = null; };
Navi.heim = function () { const o = S.haus != null ? W.buildings[S.haus] : null; if (!o) { say('Du hast noch kein Zuhause.', 3); Navi.zu(); return; } const p = tuer(o); Navi.los({ x: p.x, z: p.z, t: 'Zuhause' + (o.a ? ' (' + o.a + ')' : '') }); };
Navi.auf = function () { if (!IDX) bauen(); Navi.offen = G.navOffen = true; $('navov').classList.remove('hide'); $('navaus').classList.toggle('hide', !G.nav); taxiKnoepfe(); $('navin').value = ''; liste(); In.press = {}; for (const k in In.held) In.held[k] = false; setTimeout(() => $('navin').focus(), 50); };
Navi.zu = function () { Navi.offen = G.navOffen = false; $('navov').classList.add('hide'); $('navin').blur(); };
Navi.update = function () { const n = G.nav, p = G.player; if (p) rufSchritt(p); if (!n || !p) return; if (Math.hypot(n.x - p.x, n.z - p.z) < (p.inVeh ? 16 : 7)) { say('Ziel erreicht: ' + n.name, 4); Navi.aus(true); } };
/* ---- Taxi: Schnellreise zum Navi-Ziel, zum nächsten Auftraggeber oder nach Hause. 3 € Grundpreis + 1,50 € je km; wer blank ist, fährt auf Kulanz ---- */
const heimPunkt = () => { const o = S.haus != null ? W.buildings[S.haus] : null; return o ? Object.assign(tuer(o), { name: 'Zuhause' }) : null; };
const zielPunkt = () => { if (G.nav) return G.nav; const z = !Auftrag.akt && Auftrag.zielMarke(); return z ? { x: z.x, z: z.z, name: 'nächster Auftrag' } : null; };
const preis = z => { const p = G.player; return Math.round(3 + Math.hypot(z.x - p.x, z.z - p.z) / 1.8 / 1000 * 1.3 * 1.5); };
const taxiGrund = () => Auftrag.akt ? 'Während eines Auftrags fährt kein Taxi.' : G.wanted > 0 ? 'Solange die Polizei dich sucht, nimmt dich kein Taxi mit.' : G.player.dead ? ' ' : '';
function taxiKnoepfe() {
  if (RUF_NEU) { const p = G.player, g = taxiGrund(), b = $('navtaxi'); $('navtaxih').classList.add('hide'); b.classList.toggle('hide', RUF.wahl || !!p.inVeh || !!g || !!Innen.b); b.textContent = RUF.st ? 'Taxi abbestellen' : 'Taxi rufen'; $('navbox').querySelector('h2').textContent = RUF.wahl ? 'Taxi – wohin soll es gehen?' : 'Navigation'; $('navhinweis').textContent = RUF.wahl ? 'Tipp das Ziel ein oder wähle „Nach Hause“. Der Preis richtet sich nach der Strecke: 3 € Grundpreis plus etwa 2 € je Kilometer.' : g.trim(); $('navaus').classList.toggle('hide', RUF.wahl || !G.nav); return; } const z = zielPunkt(), h = heimPunkt(), g = taxiGrund(); for (const [id, q, t] of [['navtaxi', z, z ? 'Taxi: ' + z.name : ''], ['navtaxih', h, 'Taxi nach Hause']]) { const b = $(id), nah = q && Math.hypot(q.x - G.player.x, q.z - G.player.z) < 250; b.classList.toggle('hide', !q || nah || !!g); if (q) b.textContent = `${t} · ${preis(q)} €`; } $('navhinweis').textContent = g.trim(); }
Navi.taxi = function (z) {
  if (!z || taxiGrund()) return; const kosten = Math.min(preis(z), Math.floor(G.money / 1e4)), voll = preis(z), c = curbNear(z.x, z.z, -1.3, 6); Navi.zu(); $('fade').classList.add('on'); G.navOffen = true;      // Spiel steht, solange abgeblendet ist
  setTimeout(() => { placePlayer(c.x, c.z); G.player.h = Math.atan2(z.z - c.z, z.x - c.x); if (kosten) addMoney(-kosten * 1e4, true); populate(); G.navOffen = false; $('fade').classList.remove('on'); say(kosten < voll ? `Taxi Allmang: „${voll} € – hast du nicht? Na gut, gib, was du hast. Beim nächsten Mal zahlst du!“` : `Taxi Allmang: „Macht ${voll} €. Schönen Tag noch!“`, 4.5); }, 2600);
};
/* ---- Taxi rufen: der Wagen kommt über die Straßen angefahren, man steigt ein, nennt das Ziel und zahlt. Nicht während eines Auftrags und nicht auf der Flucht ---- */
const RUF_NEU = true, RUF = { v: null, P: null, st: '', t0: 0, wahl: false, tl: 0, m: null };
function rufEnde(msg) { if (RUF.m) { delMarker(RUF.m); RUF.m = null; } if (RUF.v && G.player.inVeh !== RUF.v) removeVehicle(RUF.v); RUF.v = null; RUF.P = null; RUF.st = ''; RUF.wahl = false; if (msg) say(msg, 3.5); }
function aussteigen(msg) { const p = G.player, v = RUF.v, h = p.health; if (v && p.inVeh === v) { placePlayer(v.x + Math.sin(v.h) * 2.4, v.z - Math.cos(v.h) * 2.4); p.health = h; v.driver = 'ruf'; } RUF.wahl = false; RUF.st = 'da'; RUF.t0 = G.t; if (msg) say(msg, 3.5); }
Navi.rufen = function () {
  const p = G.player; Navi.zu(); if (RUF.st) { rufEnde('Taxi abbestellt.'); return; }
  const g = taxiGrund() || (p.inVeh ? 'Du sitzt schon in einem Fahrzeug.' : Innen.b ? 'Geh erst vor die Tür.' : ''); if (g.trim()) { say(g, 3); return; }
  // Route vom Spieler zu einem weit entfernten Punkt; rückwärts gefahren kommt das Taxi über die Straßen an
  const fern = [W.poi.hospital, W.poi.start, { x: W.sx / 2, z: W.sz / 2 }].filter(q => q).sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z))[0];
  const f = fuehrung(p.x, p.z, fern.x, fern.z, 10, null, false);
  if (!f || !f.pfad || f.pfad.length < 2 || f.ab > 140) { say('Taxi Allmang: „Da kommen wir nicht hin – geh näher an eine Straße.“', 4); return; }
  const P = f.pfad.slice().reverse(); let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const v = spawnVehicle('taxi', P[0][0], P[0][1], Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]), { col: 0xf2c200 }); v.mission = true; v.geist = true; v.driver = 'ruf'; v.pristine = false;
  const z = P[P.length - 1]; Object.assign(RUF, { v, P, st: 'kommt', t0: G.t, tl: G.t, wahl: false, m: addMarker(z[0], z[1], 0xf2c200, 2.4, { blip: 'T' }) });
  say(`Taxi Allmang: „Wagen ist unterwegs – etwa ${Math.max(5, Math.round(len / 30 / 5) * 5)} Sekunden. Warten Sie an der gelben Markierung.“`, 5);
};
function rufSchritt(p) {
  if (In.press.taxi && !p.inVeh && !RUF.st) { In.press.taxi = false; Navi.rufen(); }
  const v = RUF.v; if (!v || !RUF.st) return;
  if (v.wreck || G.vehicles.indexOf(v) < 0) { RUF.v = null; rufEnde('Dein Taxi ist ausgefallen.'); return; }
  if (taxiGrund() && p.inVeh !== v) { rufEnde(Auftrag.akt ? 'Taxi abbestellt – während eines Auftrags fährt keins.' : 'Das Taxi dreht ab.'); return; }
  const P = RUF.P, z = P[P.length - 1];
  if (RUF.st === 'kommt') {
    if (p.inVeh === v) { RUF.st = 'da'; return; }
    if (Math.hypot(p.x - z[0], p.z - z[1]) > 320) { rufEnde('Taxi abbestellt – du bist zu weit weggegangen.'); return; }
    let bi = 0, bt = 0, bd = 1e18; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.z - az) * dz) / l2)), d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2; if (d < bd) { bd = d; bi = i; bt = t; } }
    let rest = 9, i = bi, t = bt, zx = z[0], zz = z[1]; for (; i < P.length - 1; i++, t = 0) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), frei = l * (1 - t); if (rest <= frei) { const u = t + rest / (l || 1); zx = P[i][0] + dx * u; zz = P[i][1] + dz * u; break; } rest -= frei; }
    const dz_ = Math.hypot(z[0] - v.x, z[1] - v.z);
    if (dz_ < 5 || G.t - RUF.t0 > 60) { v.vx = v.vz = 0; v.av = 0; RUF.st = 'da'; RUF.t0 = G.t; v.hornT = 0.4; say(G.isTouch ? 'Dein Taxi ist da – geh hin und tippe REIN.' : 'Dein Taxi ist da – geh hin und steig ein (E).', 4.5); return; }
    let da = Math.atan2(zz - v.z, zx - v.x) - v.h; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const dt = Math.min(0.25, Math.max(0, G.t - RUF.tl)); RUF.tl = G.t;
    v.h += da * Math.min(1, dt * 7); const S = Math.min(Math.abs(da) > 0.5 ? 16 : 30, 6 + dz_ * 1.2); v.x += Math.cos(v.h) * S * dt; v.z += Math.sin(v.h) * S * dt; v.vx = v.vz = 0; v.av = 0; v.geist = true;      // der Wagen wird geführt, nicht simuliert – so kommt er sicher an
  } else if (RUF.st === 'da') {
    if (p.inVeh === v) { v.vx = v.vz = 0; if (RUF.m) { delMarker(RUF.m); RUF.m = null; } RUF.st = 'wahl'; RUF.wahl = true; Navi.auf(); return; }
    v.vx = v.vz = 0; v.av = 0; if (G.t - RUF.t0 > 50) rufEnde('Das Taxi hat nicht länger gewartet.');
  } else if (RUF.st === 'wahl') { v.vx = v.vz = 0; if (!Navi.offen && RUF.wahl) aussteigen('Taxifahrer: „Kein Ziel? Dann steigen Sie bitte wieder aus.“'); }
}
function fahrt(e) {
  const p = G.player, v = RUF.v, z = { x: e.x, z: e.z }, voll = preis(z), name = e.t || e.name || 'Ziel';
  if (Math.hypot(z.x - p.x, z.z - p.z) < 150) { Navi.zu(); aussteigen('Taxifahrer: „Das ist gleich um die Ecke – das laufen Sie.“'); return; }
  if (Math.floor(G.money / 1e4) < voll) { Navi.zu(); aussteigen(`Taxifahrer: „Nach ${name} macht das ${voll} € – so viel haben Sie nicht dabei.“`); return; }
  RUF.wahl = false; RUF.st = 'fahrt'; Navi.zu(); const c = curbNear(z.x, z.z, -1.3, 6), h = p.health; $('fade').classList.add('on'); G.navOffen = true;      // Spiel steht, solange abgeblendet ist
  setTimeout(() => { placePlayer(c.x, c.z); p.health = h; p.h = Math.atan2(z.z - c.z, z.x - c.x); RUF.v = null; if (v) removeVehicle(v); rufEnde(''); addMoney(-voll * 1e4, true); populate(); G.navOffen = false; $('fade').classList.remove('on'); say(`Taxi Allmang: „${name} – macht ${voll} €. Schönen Tag noch!“`, 4.5); }, 2600);
}
Navi._ruf = RUF; Navi._schritt = rufSchritt;
Navi.init = function () {
  $('navtaxi').addEventListener('click', () => RUF_NEU ? Navi.rufen() : Navi.taxi(zielPunkt())); $('navtaxih').addEventListener('click', () => Navi.taxi(heimPunkt()));
  const i = $('navin'); for (const t of ['keydown', 'keyup', 'keypress']) i.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') Navi.zu(); if (t === 'keydown' && e.key === 'Enter') { const r = suche(i.value); if (r.length) { const e0 = r.find(x => x.rang === 3) || r[0]; if (e0.rang === 1 && e0.nr.length && r.length > 1 && norm(i.value) !== e0.k) { i.value = e0.t + ' '; liste(); } else Navi.los(e0); } } });
  i.addEventListener('input', liste); $('navheim').addEventListener('click', Navi.heim); $('navaus').addEventListener('click', () => { Navi.aus(); Navi.zu(); }); $('navzu').addEventListener('click', Navi.zu);
  $('navov').addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target.id === 'navov') Navi.zu(); });
};

G.navUpd = Navi.update;
