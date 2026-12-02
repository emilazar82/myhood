// Navigation: Adresse eintippen (mit Vorschlägen), Pfeil führt über die Straßen hin. Auch „Nach Hause“.
import { G, In } from './core.js';
import { W, curbNear } from './world.js';
import { placePlayer, populate } from './actors.js';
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

Navi.los = function (e) { Navi.aus(true); G.nav = { x: e.x, z: e.z, name: e.t }; Navi.m = addMarker(e.x, e.z, 0x4fc3ff, 2.2, { blip: 'Z', big: true }); Navi.zu(); say('Navigation: ' + e.t + ' – folge dem Pfeil.', 4); };
Navi.aus = function (still) { if (Navi.m) { delMarker(Navi.m); Navi.m = null; } if (G.nav && !still) say('Navigation beendet.', 2); G.nav = null; };
Navi.heim = function () { const o = S.haus != null ? W.buildings[S.haus] : null; if (!o) { say('Du hast noch kein Zuhause.', 3); Navi.zu(); return; } const p = tuer(o); Navi.los({ x: p.x, z: p.z, t: 'Zuhause' + (o.a ? ' (' + o.a + ')' : '') }); };
Navi.auf = function () { if (!IDX) bauen(); Navi.offen = G.navOffen = true; $('navov').classList.remove('hide'); $('navaus').classList.toggle('hide', !G.nav); taxiKnoepfe(); $('navin').value = ''; liste(); In.press = {}; for (const k in In.held) In.held[k] = false; setTimeout(() => $('navin').focus(), 50); };
Navi.zu = function () { Navi.offen = G.navOffen = false; $('navov').classList.add('hide'); $('navin').blur(); };
Navi.update = function () { const n = G.nav, p = G.player; if (!n || !p) return; if (Math.hypot(n.x - p.x, n.z - p.z) < (p.inVeh ? 16 : 7)) { say('Ziel erreicht: ' + n.name, 4); Navi.aus(true); } };
/* ---- Taxi: Schnellreise zum Navi-Ziel, zum nächsten Auftraggeber oder nach Hause. 3 € Grundpreis + 1,50 € je km; wer blank ist, fährt auf Kulanz ---- */
const heimPunkt = () => { const o = S.haus != null ? W.buildings[S.haus] : null; return o ? Object.assign(tuer(o), { name: 'Zuhause' }) : null; };
const zielPunkt = () => { if (G.nav) return G.nav; const z = !Auftrag.akt && Auftrag.zielMarke(); return z ? { x: z.x, z: z.z, name: 'nächster Auftrag' } : null; };
const preis = z => { const p = G.player; return Math.round(3 + Math.hypot(z.x - p.x, z.z - p.z) / 1.8 / 1000 * 1.3 * 1.5); };
const taxiGrund = () => Auftrag.akt ? 'Während eines Auftrags fährt kein Taxi.' : G.wanted > 0 ? 'Solange die Polizei dich sucht, nimmt dich kein Taxi mit.' : G.player.dead ? ' ' : '';
function taxiKnoepfe() { const z = zielPunkt(), h = heimPunkt(), g = taxiGrund(); for (const [id, q, t] of [['navtaxi', z, z ? 'Taxi: ' + z.name : ''], ['navtaxih', h, 'Taxi nach Hause']]) { const b = $(id), nah = q && Math.hypot(q.x - G.player.x, q.z - G.player.z) < 250; b.classList.toggle('hide', !q || nah || !!g); if (q) b.textContent = `${t} · ${preis(q)} €`; } $('navhinweis').textContent = g.trim(); }
Navi.taxi = function (z) {
  if (!z || taxiGrund()) return; const kosten = Math.min(preis(z), Math.floor(G.money / 1e4)), voll = preis(z), c = curbNear(z.x, z.z, -1.3, 6); Navi.zu(); $('fade').classList.add('on'); G.navOffen = true;      // Spiel steht, solange abgeblendet ist
  setTimeout(() => { placePlayer(c.x, c.z); G.player.h = Math.atan2(z.z - c.z, z.x - c.x); if (kosten) addMoney(-kosten * 1e4, true); populate(); G.navOffen = false; $('fade').classList.remove('on'); say(kosten < voll ? `Taxi Allmang: „${voll} € – hast du nicht? Na gut, gib, was du hast. Beim nächsten Mal zahlst du!“` : `Taxi Allmang: „Macht ${voll} €. Schönen Tag noch!“`, 4.5); }, 2600);
};
Navi.init = function () {
  $('navtaxi').addEventListener('click', () => Navi.taxi(zielPunkt())); $('navtaxih').addEventListener('click', () => Navi.taxi(heimPunkt()));
  const i = $('navin'); for (const t of ['keydown', 'keyup', 'keypress']) i.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') Navi.zu(); if (t === 'keydown' && e.key === 'Enter') { const r = suche(i.value); if (r.length) { const e0 = r.find(x => x.rang === 3) || r[0]; if (e0.rang === 1 && e0.nr.length && r.length > 1 && norm(i.value) !== e0.k) { i.value = e0.t + ' '; liste(); } else Navi.los(e0); } } });
  i.addEventListener('input', liste); $('navheim').addEventListener('click', Navi.heim); $('navaus').addEventListener('click', () => { Navi.aus(); Navi.zu(); }); $('navzu').addEventListener('click', Navi.zu);
  $('navov').addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target.id === 'navov') Navi.zu(); });
};

G.navUpd = Navi.update;
