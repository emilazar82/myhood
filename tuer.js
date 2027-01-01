// Türen, die wirklich aufgehen: hintreten, Griff fassen, aufziehen, durchgehen. Das feste Türblatt der Fassade wird solange gegen ein bewegliches getauscht.
import * as THREE from 'three';
import { zellenTuer } from './zellen.js';
import { figurGriff, figurFinger, knochen } from './figur.js';
let W, EIGEN = [], LAUF = []; const Y = new THREE.Vector3(0, 1, 0), g1 = new THREE.Vector3(), g2 = new THREE.Vector3(), AUF = 1.72;
const weich = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, drehe = (h, z, k) => { const d = Math.atan2(Math.sin(z - h), Math.cos(z - h)); return h + d * k; };
export function tuerStart(w) { W = w; }
/** eine eigens gebaute Tür anmelden: { x, z, blatt: [{ x, z, y, d, n, g, go, gh, b, o: Object3D im Angelpunkt, h: Ruhewinkel }] } */
export const tuerEigen = t => { EIGEN.push(t); };
const eigen = t => { const e = EIGEN.find(q => Math.hypot(q.x - t.x, q.z - t.z) < 2.2); return e && { blatt: e.blatt, setze: w => e.blatt.forEach(b => { b.o.rotation.y = b.h + dreh(b) * w; }), weg: () => e.blatt.forEach(b => { b.o.rotation.y = b.h; }) }; };
/** Drehsinn nach außen */
export const dreh = b => Math.sign(b.d[1] * b.n[0] - b.d[0] * b.n[1]) || 1;
const finde = t => eigen(t) || zellenTuer(t.x, t.z, dreh);
/** je Zeitschritt: Türen, die von selbst zufallen */
export function tuerTakt(dt) { for (const f of LAUF) f.t += dt; LAUF = LAUF.filter(f => !f.f(f.t)); }
const geraeusch = zu => { const T = W.ton(); if (!T) return; if (zu) { W.tuer(); return; } W.rauT(2600, 900, .05, .5); setTimeout(() => W.rauT(700, 260, .5, .16, 'bandpass', 3), 130); };
/** Gehen von Hand: l auf das Ziel zu, liefert true bei Ankunft */
function zu(ich, x, z, v, dt, blick) { const dx = x - ich.x, dz = z - ich.z, d = Math.hypot(dx, dz); if (d < .05) { W.geheT(ich, 0, dt); return true; } ich.h = drehe(ich.h, blick !== undefined && d < .4 ? blick : Math.atan2(dx, dz), Math.min(1, dt * 9)); W.geheT(ich, Math.min(v, .5 + d * 3), dt); const s = Math.min(d, Math.max(.5, ich.v) * dt); ich.x += dx / d * s; ich.z += dz / d * s; return false; }
let hand = null;
/** nach der Körperhaltung: Hand an den Griff */
export function tuerHand(ich) { if (!hand || hand.w <= .01) return; const f = ich.f, h = knochen(f, 'hand_' + hand.s); h.getWorldPosition(g2); g2.lerp(hand.o, weich(hand.w)); figurGriff(f, hand.s === 'l' ? g2 : null, hand.s === 'r' ? g2 : null); figurFinger(f, hand.s, .25 + .6 * weich(hand.w)); }
function griff(b, w, o) { const q = dreh(b) * w, c = Math.cos(q), s = Math.sin(q), R = (x, z) => [x * c + z * s, -x * s + z * c], a = R(b.d[0] * b.g + b.n[0] * b.go, b.d[1] * b.g + b.n[1] * b.go); return o.set(b.x + a[0], b.y + b.gh, b.z + a[1]); }
/** hineingehen: endet, wenn die Figur in der Tür verschwindet; liefert eine Funktion zum Aufräumen */
export function tuerRein(t, eis) { const T = finde(t), ich = W.ich; if (!T) return Promise.resolve(() => {}); const b = T.blatt[0], dop = T.blatt.length > 1, r = [b.n[1], -b.n[0]], q = (b.d[0] * r[0] + b.d[1] * r[1]) > 0 ? 1 : -1, mx = dop ? t.x : b.x + b.d[0] * b.b / 2, mz = dop ? t.z : b.z + b.d[1] * b.b / 2, an = dop ? .78 : .64, P = [b.x + b.d[0] * (b.g + .2) + b.n[0] * an, b.z + b.d[1] * (b.g + .2) + b.n[1] * an], blick = Math.atan2(-b.n[0] - b.d[0] * .25, -b.n[1] - b.d[1] * .25), gz = Math.atan2(-b.n[0] - b.d[0] * .55, -b.n[1] - b.d[1] * .55);
  return new Promise(ok => { let ph = 0, z = 0, ges = 0; const s = eis ? 'l' : q > 0 ? 'l' : 'r'; hand = { s, w: 0, o: new THREE.Vector3() }; const fertig = () => { ich.skript = null; hand = null; ok(() => T.weg()); };
    ich.skript = dt => { z += dt; ges += dt; if (ich.ko || ges > 9) { T.weg(); ich.skript = null; hand = null; ok(null); return; } W.gier = drehe(W.gier, gz, Math.min(1, dt * 3.2));
      if (ph === 0) { const da = zu(ich, P[0], P[1], 1.9, dt, blick); if (da || z > 2.5) { ph = 1; z = 0; } }
      else if (ph === 1) { ich.h = drehe(ich.h, blick, Math.min(1, dt * 10)); W.geheT(ich, 0, dt); griff(b, 0, hand.o); hand.w = z / .38; if (z > .46) { ph = 2; z = 0; geraeusch(false); } }
      else if (ph === 2) { const w = AUF * weich(z / 1.05); W.geheT(ich, 0, dt); ich.h = drehe(ich.h, blick, Math.min(1, dt * 6)); T.setze(w); griff(b, w, hand.o); hand.w = w < .75 ? 1 : 1 - (w - .75) / .45; if (z > .86) { ph = 3; z = 0; } }
      else if (ph === 3) { T.setze(AUF * weich((z + .86) / 1.05)); hand.w = Math.max(0, hand.w - dt * 5); if (zu(ich, mx + b.n[0] * .42, mz + b.n[1] * .42, 1.9, dt) || z > 2) { ph = 4; z = 0; } }
      else if (zu(ich, mx - b.n[0] * .55, mz - b.n[1] * .55, 1.7, dt) || (ich.x - mx) * b.n[0] + (ich.z - mz) * b.n[1] < -.12 || z > 1.5) fertig(); }; }); }
/** herauskommen: Tür steht offen, Figur tritt heraus, Tür fällt zu */
export function tuerRaus(t) { const T = finde(t), ich = W.ich; if (!T) return; const b = T.blatt[0], dop = T.blatt.length > 1, mx = dop ? t.x : b.x + b.d[0] * b.b / 2, mz = dop ? t.z : b.z + b.d[1] * b.b / 2, raus = Math.atan2(b.n[0], b.n[1]); T.setze(AUF); ich.x = mx - b.n[0] * .05; ich.z = mz - b.n[1] * .05; ich.h = raus; W.gier = raus + (b.d[0] * b.n[1] - b.d[1] * b.n[0] > 0 ? -1 : 1) * (dop ? 2.75 : 2.1); let z = 0, los = false;
  const schliessen = () => { if (los) return; los = true; LAUF.push({ t: 0, f: t => { const u = t / .95, w = AUF * (1 - Math.min(1, u * u)); T.setze(w); if (u < 1) return false; T.weg(); geraeusch(true); return true; } }); };
  ich.skript = dt => { z += dt; const n = (ich.x - mx) * b.n[0] + (ich.z - mz) * b.n[1]; if (n > 1.05) W.gier = drehe(W.gier, raus + .15, Math.min(1, dt * 3.4)); if (n > .95) schliessen(); if (zu(ich, mx + b.n[0] * 1.75, mz + b.n[1] * 1.75, 1.8, dt) || z > 2.6 || ich.ko) { schliessen(); ich.skript = null; } }; }
