// myhood – Kunden am Drive-in: fahren über die Zufahrten an, stellen sich an, bestellen, holen ihr Essen und fahren wieder in den Verkehr.
// Wer die Spur blockiert, wird angehupt und beschimpft; wer selbst hupt, macht den Vordermann schneller.
import { THREE, G, clamp, angDiff } from './core.js';
import { edgesNear, nodePos, neighbors } from './world.js';
import { Sfx } from './fx.js';
import { spawnVehicle, removeVehicle, trafficAI } from './actors.js';
import { quaek } from './drivein.js';

const zuf = L => L[Math.floor(Math.random() * L.length)], TYPEN = ['paykar', 'saba', 'soren', 'parsa', 'vanet', 'mini', 'kombi', 'cabrio', 'oldi', 'taxi'], SCHRITT = 1;
const T = {
  best: ['Eemol alles, awwer light!', 'Finf Burjer. Ich bin allään.', 'Hann ihr aach Fleischworscht?', 'E Limo unn dei Telefonnummer.', 'Wie immer, Heinz!', 'Ohne Zwiwwele. Nä, doch mit!'],
  dank: ['Merci, bis moje!', 'Dat is jo noch warm!', 'Wo is dann mei Sooß?', 'Scheene Owend noch!'],
  meck: ['Ei, wat is dann do vorne los?', 'Fahr doch, du Schnarchnas!', 'Ich hann Hunger!', 'Geht’s heit noch weider?', 'Dat is kää Parkplatz!', 'Mei Bauch hängt schun uff de Knie!', 'Schloofschte, orrer wat?'],
  jojo: ['Jo jo, ich fahr jo schun!', 'Heer uff ze hupe!', 'Nor kää Hektik!'],
};
export const Schlange = { an: true, max: G.isTouch ? 3 : 4 };

/* ---------- Weg: von einer weiter entfernten Kreuzung zur Spur, hindurch und wieder hinaus ---------- */
function strecke(q, ziel, rein) {
  const ok = e => e && e.w >= 5 && !e.st && !/foot|path|step|cycle|ped|track/.test(e.art), nah = edgesNear(q[0], q[1], 25).filter(ok).map(e => { const A = nodePos(e.a), t = clamp((q[0] - A.x) * e.dx + (q[1] - A.z) * e.dz, 0, e.len), x = A.x + e.dx * t, z = A.z + e.dz * t; return { e, t, x, z, d: Math.hypot(q[0] - x, q[1] - z) }; }).sort((a, b) => a.d - b.d)[0]; if (!nah) return null;
  for (const regel of [true, false]) {      // erst mit Einbahnregel, notfalls ohne
    const darf = (i, j) => { const e = nodePos(i).em.get(j); if (!ok(e)) return false; if (!regel || !e.ow) return true; return (e.ow > 0) === (e.a === i); }, { e, t } = nah, D = new Map(), V = new Map(), Q = [];
    const start = (n, l, von, nach) => { if (rein ? darf(n, von) : darf(von, n)) { D.set(n, l); V.set(n, -1); Q.push(n); } }; start(e.a, t, e.b); start(e.b, e.len - t, e.a);
    while (Q.length) { Q.sort((a, b) => D.get(a) - D.get(b)); const i = Q.shift(), N = nodePos(i); if (D.get(i) > 380) break; if (N.car.length && D.get(i) > 60) continue; for (const j of N.all) { if (!(rein ? darf(j, i) : darf(i, j))) continue; if (i === e.a && j === e.b || i === e.b && j === e.a) continue; const d = D.get(i) + N.em.get(j).len; if (d < (D.get(j) ?? 1e9)) { D.set(j, d); V.set(j, i); if (!Q.includes(j)) Q.push(j); } } }
    let b = -1, bw = 25; for (const [i, l] of D) { const N = nodePos(i), f = Math.hypot(N.x - q[0], N.z - q[1]), w = Math.min(f, 150) - l * .12 + (N.car.length ? 45 : 0); if (w > bw) { bw = w; b = i; } } if (b < 0) continue;
    const L = []; for (let i = b; i >= 0; i = V.get(i)) L.push([nodePos(i).x, nodePos(i).z]); return { L, J: [nah.x, nah.z], k: b };      // Reihenfolge: vom fernen Knoten zur Spur
  }
  return null;
}
const rund = (L, n = 2) => { for (; n > 0; n--) { const o = [L[0]]; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(.25, 5 / l); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k]); } o.push(L[L.length - 1]); L = o; } return L; };
/** Einbiegen: von der Straße mit weichem Bogen in die Spur */
function bogen(L, J, S) { const a = L[L.length - 1], l = Math.hypot(J[0] - a[0], J[1] - a[1]), k = Math.min(9, l) / (l || 1), s = [J[0] + (a[0] - J[0]) * k, J[1] + (a[1] - J[1]) * k], o = []; for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; o.push([u * u * s[0] + 2 * u * t * J[0] + t * t * S[0], u * u * s[1] + 2 * u * t * J[1] + t * t * S[1]]); } return o; }
Schlange.weg = function (P, welt) {
  const ort = v => welt(P.o, P.U, v), A = strecke(ort(P.v0), null, true), B = strecke(ort(P.v1), null, false); if (!A || !B) { console.warn('Schlange: keine Zufahrt bei', P.o.n); return null; }
  const ein = Math.max(P.hd + 1.5, P.v0 - 6), aus = P.v1 + 6, R = [...rund([...A.L, ...bogen(A.L, A.J, ort(ein)).slice(0, 1)]), ...bogen(A.L, A.J, ort(ein)), ort(P.vB), ort(P.vF), ...bogen(B.L, B.J, ort(aus)).reverse(), ...rund([...B.L, bogen(B.L, B.J, ort(aus))[0]]).reverse()];
  // gleichmäßig abtasten: Stützpunkt alle Meter, so ist die Stelle auf dem Weg zugleich die Strecke
  const pt = [R[0].slice()]; let rest = SCHRITT; for (let i = 1; i < R.length; i++) { let a = R[i - 1], b = R[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = rest; while (t <= l) { pt.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); t += SCHRITT; } rest = t - l; }
  const stelle = q => { let b = 0, bd = 1e18; pt.forEach((s, i) => { const d = (s[0] - q[0]) ** 2 + (s[1] - q[1]) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
  return { pt, sB: stelle(ort(P.vB)), sF: stelle(ort(P.vF)), s0: stelle(ort(P.v0)), s1: stelle(ort(P.v1)), ende: B.k, K: [], t: 1.5 };
};
const _p = new THREE.Vector3(); function sichtbar(x, y, z) { const c = G.camera; _p.set(x, y, z).project(c); return _p.z < 1 && Math.abs(_p.x) < 1.15 && Math.abs(_p.y) < 1.3; }
function weg(S, k, loeschen) { const i = S.K.indexOf(k); if (i >= 0) S.K.splice(i, 1); k.v.mission = false; k.v.geist = false; if (loeschen && !k.v.gone && k.v !== G.player.inVeh) removeVehicle(k.v); }
Schlange.leer = P => { const S = P.S; if (S) while (S.K.length) weg(S, S.K[0], S.K[0].v.driver === 'kunde'); P.kd = null; };
const sagt = (k, L, farbe) => { if (Math.hypot(k.v.x - G.player.x, k.v.z - G.player.z) < 45 && G.ev.ruf) G.ev.ruf(k.v, zuf(L), farbe); };
function hupen(k) { const d = Math.hypot(k.v.x - G.player.x, k.v.z - G.player.z), l = .09 * clamp(1.4 - d / 45, 0, 1); if (l <= 0) return; const f = k.ton, mal = k.hup > 2 ? 2 : 1; for (let i = 0; i < mal; i++) { Sfx.tone(f, k.hup > 4 ? .5 : .2, 'square', l, 0, i * .28); Sfx.tone(f * 1.26, k.hup > 4 ? .5 : .2, 'square', l * .7, 0, i * .28); } }
function neu(P, S, dSp) {
  const p = G.player; let s = -1; for (let i = 0; i < S.s0 - 12; i += 6) { const q = S.pt[i], d = Math.hypot(q[0] - p.x, q[1] - p.z); if ((d > 112 || (d > 38 && !sichtbar(q[0], P.o.y0 + 1, q[1]))) && !G.vehicles.some(v => Math.hypot(v.x - q[0], v.z - q[1]) < 9)) { s = i; if (S.s0 - i < 60) break; } } if (s < 0) return false;      // möglichst nah, aber nie vor den Augen des Spielers
  const a = S.pt[s], b = S.pt[s + 2], v = spawnVehicle(zuf(TYPEN.filter(t => !(p.inVeh && p.inVeh.type === t) && !S.K.some(k => k.v.type === t))), a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), { driver: 'kunde' }); v.mission = true; S.K.push({ v, s, ph: 0, t: 0, h0: v.health, wart: 0, hup: 0, hupT: 0, fest: 0, ton: 330 + Math.random() * 170, brauch: 3 + Math.random() * 4 }); return true;
}
/** freie Strecke voraus auf dem Weg; merkt sich, wer im Weg steht */
function vorn(S, k, weit) {
  const v = k.v, nah = G.vehicles.filter(o => o !== v && Math.abs(o.x - v.x) < 24 && Math.abs(o.z - v.z) < 24), leute = G.peds.filter(q => !q.inVeh && Math.abs(q.x - v.x) < 13 && Math.abs(q.z - v.z) < 13); k.wer = null;
  for (let i = 1; i <= weit; i++) { const q = S.pt[k.s + i]; if (!q) break; if (i <= v.spec.L / 2 - .5) continue;
    for (const o of nah) { const dx = q[0] - o.x, dz = q[1] - o.z, c = Math.cos(o.h), s = Math.sin(o.h); if (Math.abs(dx * c + dz * s) < o.spec.L / 2 + .2 && Math.abs(dz * c - dx * s) < o.spec.Wd / 2 + v.spec.Wd / 2 + .15) { k.wer = o; return i - v.spec.L / 2; } }
    for (const o of leute) if ((q[0] - o.x) ** 2 + (q[1] - o.z) ** 2 < 1.7) { k.wer = o; return i - v.spec.L / 2; } }
  return weit;
}
function fahre(S, k, dt) {
  const v = k.v, n = S.pt.length; for (let i = 0; i < 6 && k.s < n - 2; i++) { const a = S.pt[k.s], b = S.pt[k.s + 1]; if ((v.x - b[0]) ** 2 + (v.z - b[1]) ** 2 < (v.x - a[0]) ** 2 + (v.z - a[1]) ** 2) k.s++; else break; }
  const vf = v.vf || 0, spur = k.s > S.s0 - 8 && k.s < S.s1 + 6, vor = S.pt[Math.min(n - 1, k.s + Math.round(spur ? 3.2 : 4 + vf * .35))], kurve = S.pt[Math.min(n - 1, k.s + 9)], q = S.pt[Math.min(n - 1, k.s + 2)], bieg = Math.abs(angDiff(v.h, Math.atan2(kurve[1] - q[1], kurve[0] - q[0])));
  let soll = spur ? 3.6 : k.panik ? 13 : 8.5; if (bieg > .3) soll = Math.min(soll, 3.4); const frei = vorn(S, k, 16) - 1.3; soll = Math.min(soll, Math.sqrt(Math.max(0, frei) * 5)); if (frei < .35) soll = 0;
  const halt = k.ph === 0 ? S.sB : k.ph === 2 ? S.sF : -1; if (halt >= 0 && !k.panik) { const r = halt - k.s; soll = Math.min(soll, Math.sqrt(Math.max(0, r - .4) * 4)); if (r <= 1) soll = 0; } if (k.ph === 1 || k.ph === 3) soll = 0;
  const d = angDiff(v.h, Math.atan2(vor[1] - v.z, vor[0] - v.x)), e = soll - vf; v.steerIn = clamp(d * 2.6, -1, 1) * (vf < -.3 ? -1 : 1); if (soll <= .05) { v.throttle = 0; v.brake = 1; } else if (e > .3) { v.throttle = clamp(e * .4, .2, .9); v.brake = 0; } else if (e < -.8) { v.throttle = 0; v.brake = clamp(-e * .25, 0, 1); } else { v.throttle = .1; v.brake = 0; }
  if (soll > 1 && Math.abs(vf) < .3) { k.fest += dt; v.geist = k.fest > 6; if (k.fest > 9) k.fest = 0; } else if (Math.abs(vf) > 1) { k.fest = 0; v.geist = false; }      // verkeilt: kurz durchlässig, dann geht es weiter
}
Schlange.schritt = function (P, dt, d, pu, pv) {
  const S = P.S, p = G.player; if (!S || !Schlange.an) return; const c = p.inVeh, inSpur = Math.abs(pu - P.U) < 2.6 && pv < P.v0 && pv > P.v1, eng = d < 55; S.t -= dt;
  if (S.t <= 0) { S.t = eng ? 5 + Math.random() * 6 : 14 + Math.random() * 14; if (S.K.length < Schlange.max && !p.dead && !neu(P, S)) S.t = 2; }
  P.kd = null;
  for (const k of S.K.slice()) {
    const v = k.v; if (v.gone || v.driver !== 'kunde' || v.wreck || v.burn > 0) { weg(S, k, false); if (v.driver === 'kunde') v.driver = null; continue; }
    if (v.health < k.h0 - 9 && !k.panik) { k.panik = true; k.ph = 4; sagt(k, ['Seid ihr noch ganz dicht? Ich bin fort!'], '#ff4a4a'); }
    fahre(S, k, dt); const steht = Math.abs(v.vf || 0) < .4;
    if (k.ph === 0 && steht && k.s >= S.sB - 2) { k.ph = 1; k.t = 0; k.brauch = 3 + Math.random() * 4; P.rede = G.t + k.brauch; const l = clamp(1 - d / 60, 0, 1); if (l > 0 && P.st !== 1) quaek(6, P.id === 'schorsch' ? .8 : 1.25, l * .6); }
    else if (k.ph === 1) { k.t += dt; if (k.t > 1.4 && !k.ges) { k.ges = true; sagt(k, T.best); } if (k.t > k.brauch) k.ph = 2; }
    else if (k.ph === 2 && steht && k.s >= S.sF - 2 && P.st !== 3) { k.ph = 3; k.t = -1 - Math.random() * 2; }
    else if (k.ph === 3) { k.t += dt; P.kd = k; if (k.t > 2) { k.ph = 4; P.kd = null; if (Math.random() < .7) sagt(k, T.dank); } }
    // selbst gehupt: der Vordermann beeilt sich
    if (c && c.horn && !k.jo && (k.ph === 1 || k.ph === 3) && Math.hypot(v.x - p.x, v.z - p.z) < 16) { k.jo = true; sagt(k, T.jojo); if (k.ph === 1) k.brauch = Math.min(k.brauch, k.t + .6); else k.t = Math.max(k.t, 0); }
    // der Spieler steht im Weg
    const ich = k.wer && (k.wer === c || k.wer === p || (!c && k.wer === G.lastCar && !k.wer.driver)), vorne = inSpur && S.K.some(o => o !== k && o.s > S.s0 && o.s < S.s1 && (() => { const q = pv - ((o.v.x - P.o.x) * P.vx + (o.v.z - P.o.z) * P.vz); return q > 0 && q < 9.5; })()), troedelt = ich && steht && Math.hypot(p.vx, p.vz) < 1 && P.st !== 3 && !vorne;
    if (troedelt) { k.wart += dt; k.hupT -= dt; if (k.wart > (P.st === 1 ? 7 : 3.5) && k.hupT <= 0) { k.hup++; hupen(k); if (k.hup % 2) sagt(k, T.meck, '#ff4a4a'); k.hupT = k.hup % 7 ? 1.8 + Math.random() * 1.6 : 9; } } else if (!ich) { k.wart = 0; k.hup = 0; k.hupT = 0; } else if (P.st === 3 || vorne) k.wart = Math.min(k.wart, 2);
    const dp = Math.hypot(v.x - p.x, v.z - p.z);
    if (k.s >= S.pt.length - 4) { const N = nodePos(S.ende); weg(S, k, false); if (N.car.length) { const nb = neighbors(S.ende); v.driver = 'ai'; v.ai = trafficAI([S.ende, 0], nb[0], 0); } else if (dp > 40 && !sichtbar(v.x, P.o.y0 + 1, v.z)) removeVehicle(v); else { v.driver = null; v.throttle = 0; v.steerIn = 0; } }
    else if (k.ph === 4 && k.s > S.s1 + 25 && (dp > 112 || (dp > 60 && !sichtbar(v.x, P.o.y0 + 1, v.z)))) weg(S, k, true);
  }
};
