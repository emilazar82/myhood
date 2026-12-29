// myhood – Innenräume: jedes Haus ist betretbar. Man läuft in die Tür, das Dach hebt ab, die Kamera bleibt oben.
// Der Grundriss ist die echte Grundfläche des Hauses, die Einrichtung richtet sich nach seinem Zweck.
// Rechnung im "Türsystem" des Hauses: x quer zur Türwand, z von der Rückwand (-) zur Tür (+), Tür mittig bei x = 0.
import { THREE, G, GeoB, C, clamp, rng, hash, INNEN } from './core.js';
import { Hoehe, hy, boden, hFlach, hNeig } from './hoehe.js';
import { W, gebZeigen } from './world.js';
import { tafelZeigen } from './ort.js';
import { raumBauen } from './raum.js';
import { markenFarbe } from './marken.js';
import { Ausweg, feld, pfad } from './ausweg.js';

const POI_TYP = { place_of_worship: 'kirche', church: 'kirche', chapel: 'kirche', hospital: 'klinik', clinic: 'klinik', doctors: 'klinik', dentist: 'klinik', townhall: 'amt', courthouse: 'amt', public: 'amt', bank: 'amt', post_office: 'amt', community_centre: 'amt', social_facility: 'amt', police: 'polizei', school: 'schule', kindergarten: 'schule', childcare: 'schule', restaurant: 'lokal', cafe: 'lokal', pub: 'lokal', bar: 'lokal', fast_food: 'lokal', bakery: 'lokal', gambling: 'lokal', nightclub: 'lokal', fire_station: 'halle', stock_exchange: 'amt', taxi: 'amt', archive: 'amt', fuel: 'laden', hotel: 'hotel', hostel: 'hotel', museum: 'museum', attraction: 'museum', castle: 'museum', industrial: 'halle', theatre: 'theater', apartment: 'wohnung', hairdresser: 'friseur', tattoo: 'friseur' };
const F_TYP = { 3040: 'kirche', 3041: 'kirche', 3043: 'kirche', 3045: 'kirche', 3081: 'kirche', 3046: 'moschee', 3050: 'klinik', 3051: 'klinik', 3052: 'klinik', 3000: 'amt', 3010: 'amt', 3012: 'amt', 3014: 'amt', 3015: 'amt', 3017: 'amt', 3019: 'amt', 3060: 'amt', 3070: 'amt', 3071: 'polizei', 3072: 'halle', 3020: 'schule', 3021: 'schule', 3022: 'schule', 3065: 'schule', 3030: 'museum', 3031: 'museum', 3032: 'theater', 3034: 'museum', 3037: 'museum', 3211: 'sport', 3221: 'sport', 2513: 'halle', 2523: 'halle', 2611: 'halle', 2461: 'halle', 3090: 'halle', 2072: 'hotel', 2463: 'garage' };
export const TYP_NAME = { wohnung: 'Wohnhaus', kirche: 'Kirche', moschee: 'Moschee', klinik: 'Praxis', amt: 'Büro', polizei: 'Polizeiwache', schule: 'Schule', lokal: 'Gaststätte', hotel: 'Hotel', museum: 'Museum', halle: 'Halle', sport: 'Sporthalle', laden: 'Geschäft', theater: 'Theater', bahnhof: 'Bahnhof', friseur: 'Friseur', garage: 'Garage', schuppen: 'Schuppen' };
const LADEN_ART = { supermarket: 'markt', mall: 'markt', variety_store: 'markt', toys: 'markt', clothes: 'kleider', second_hand: 'kleider', wigs: 'kleider', books: 'buch', library: 'buch', pharmacy: 'apotheke', optician: 'vitrine', 'jewelry;gems': 'vitrine', jewelry: 'vitrine', gift: 'vitrine', telecommunication: 'vitrine' };

/** Zweck eines Gebäudes: amtliche Gebäudefunktion, ergänzt um den Ort aus OpenStreetMap, der darin liegt */
export function typVon(b) {
  if (b.typ) return b.typ;
  const pk = b.pk || '', f = b.f || '', A = b.w * b.d / 3.24, hs = hash(Math.round(b.x * 7), Math.round(b.z * 3));
  let t = pk === 'place_of_worship' && b.rel === 'muslim' ? 'moschee' : pk ? (POI_TYP[pk] || 'laden') : '';
  if (!t) t = F_TYP[f] || '';
  if (!t) t = A < 24 ? 'schuppen' : f === '2000' ? (A > 450 ? 'halle' : hs < 0.3 ? 'laden' : hs < 0.5 ? 'amt' : 'wohnung') : f[0] === '2' ? 'halle' : 'wohnung';
  if (t === 'garage' && A > 60) t = 'halle';
  return b.typ = t;
}
export const istDoener = b => /d[öo]ner|kebab|kebap|grill|sultan/i.test(b.n || '') && !/spie(ß|ss)braten/i.test(b.n || '');
export const hausName = b => b.n || (b.a ? b.a + ' · ' : '') + TYP_NAME[typVon(b)];

const HOLZ = 0x8f6d49, HOLZD = 0x5b4430, WEISS = 0xf1efe8, GRAU = 0x8b9097, STAHL = 0x6e747b, WANDKRONE = 0x26282d;
const SOFA = [0x7d2f2f, 0x2f4f7d, 0x4d6b3a, 0x6a5a8a, 0x8a6f4a, 0x3d4047], DECKE = [0xc9d6e3, 0xe3c9c9, 0xd9e0c2, 0xe6dcc0, 0xb9c7d8, 0xd6c3dd], BUNT = [0xe2574c, 0x4c9be2, 0xf2b01e, 0x58b368, 0xb565c9, 0xff8c42], TEPP = [0x8a3a3a, 0x3a5a8a, 0x6a7a4a, 0x8a6a3a, 0x5a4a7a, 0x9a8a6a];
const WARE = [0xd9342b, 0xf2b01e, 0x2e8b57, 0x2f6fd0, 0xf4f1e6, 0xe07b2a, 0x8e44ad, 0x16a3a3, 0xd96a9a], BUCH = [0x7a2e2e, 0x2e4a7a, 0x3a6a3a, 0xb08a3a, 0x5a3a6a, 0xa0522d, 0x2f4f4f], STEIN = [[0x8e5bd0, 0xc9a6f2], [0xd9772b, 0xf2c08a], [0x2fa37a, 0x9be0c4], [0xd04a7a, 0xf2a6c0], [0x3f7fd0, 0xa6c8f2], [0xe6d9b8, 0xffffff], [0x9a3b2b, 0xd98a6a]];
const BODEN = { wohnung: 0xb89468, kirche: 0xb7b0a2, moschee: 0x7d2b2b, klinik: 0xdde5e7, amt: 0xa9a394, polizei: 0x9aa0a6, schule: 0xc4b48e, lokal: 0x7c5c3e, laden: 0xcfcabd, hotel: 0x8a3b3b, museum: 0x6f6a63, halle: 0x8f9092, garage: 0x9a9a98, schuppen: 0x9d8f7a, sport: 0xc99a55, bahnhof: 0xb9b3a6, theater: 0x4a2326, friseur: 0xd8d2c4 };
const dk = (c, k = 0.72) => (Math.min(255, (c >> 16 & 255) * k) << 16) | (Math.min(255, (c >> 8 & 255) * k) << 8) | Math.min(255, (c & 255) * k) | 0;

const A_ = (t, a) => Object.assign(t, a);      // Form des Möbels für die Ansicht von hinten (raum.js); die Kästen bleiben für Kollision und Schrägblick
/* ---------------- Möbel: Teile [x0, z0, x1, z1, Höhe, Farbe, Deckfarbe, Unterkante, fest], Vorderseite zeigt nach +z ---------------- */
const sofa = c => A_([[-1.9, -0.8, 1.9, 0.8, 0.75, c], [-1.9, -0.8, 1.9, -0.38, 1.45, dk(c)], [-1.9, -0.8, -1.5, 0.8, 1.1, dk(c)], [1.5, -0.8, 1.9, 0.8, 1.1, dk(c)]], { art: 'sofa', c });
const sessel = c => A_([[-0.8, -0.8, 0.8, 0.8, 0.75, c], [-0.8, -0.8, 0.8, -0.4, 1.4, dk(c)]], { art: 'sessel', c });
const TV = A_([[-1.5, -0.45, 1.5, 0.45, 0.8, HOLZD], [-1.25, -0.1, 1.25, 0.08, 1.9, 0x0f1114, 0x2a4566]], { art: 'tv' });
const bett = (c, dop) => { const w = dop ? 1.75 : 1.0; return A_([[-w, -1.9, w, 1.9, 0.7, c], [-w, -2.05, w, -1.9, 1.35, HOLZD], [-w + 0.2, -1.75, dop ? -0.15 : w - 0.2, -1.1, 0.14, WEISS, WEISS, 0.7, false], ...(dop ? [[0.15, -1.75, w - 0.2, -1.1, 0.14, WEISS, WEISS, 0.7, false]] : [])], { art: 'bett', c, dop }); };
const stuhl = (c = HOLZD) => A_([[-0.42, -0.42, 0.42, 0.42, 0.72, c], [-0.42, -0.42, 0.42, -0.26, 1.45, dk(c)]], { art: 'stuhl', c });
const tisch = (w, d, c = HOLZ) => A_([[-w / 2, -d / 2, w / 2, d / 2, 1.2, dk(c), c]], { art: 'tisch', w, d, c });
const schrank = (w, c = HOLZD) => A_([[-w / 2, -0.45, w / 2, 0.45, 3.1, c, dk(c, 1.25)]], { art: 'schrank', w, c });
const PFLANZE = A_([[-0.38, -0.38, 0.38, 0.38, 0.6, 0xa5562f], [-0.6, -0.6, 0.6, 0.6, 1.1, 0x3f7a35, 0x57a049, 0.6, false]], { art: 'pflanze' });
const TISCHPLATZ = A_([[-1.3, 0.0, 1.3, 1.1, 1.2, dk(HOLZ), HOLZ], [-0.5, 0.55, 0.5, 0.7, 0.65, 0x15171b, 0x2f4a6b, 1.2, false], [-0.42, -1.15, 0.42, -0.35, 0.72, 0x2d3138], [-0.42, -1.15, 0.42, -1.0, 1.45, 0x1f2227]], { art: 'schreib' });
const theke = (len, c = HOLZD, top = 0xc9b38a) => A_([[-len / 2, -0.55, len / 2, 0.55, 1.6, c, top]], { art: 'theke', len, c, top });
const bank = (L, c = HOLZ) => A_([[-L / 2, -0.4, L / 2, 0.4, 0.72, c], [-L / 2, -0.4, L / 2, -0.24, 1.3, dk(c)]], { art: 'bank', L, c });
const KBETT = A_([[-1.0, -1.9, 1.0, 1.9, 0.95, 0xcfe0ea], [-1.0, -2.02, 1.0, -1.9, 1.5, 0xb9c2c9], [-0.8, -1.75, 0.8, -1.1, 0.14, WEISS, WEISS, 0.95, false], [1.15, -1.9, 1.75, -1.3, 1.1, 0xe4e6e8], [1.3, -0.9, 1.44, -0.76, 2.6, 0xaab3ba]], { art: 'kbett' });
const vitrine = s => A_([[-0.9, -0.9, 0.9, 0.9, 1.35, 0x2a2f3a, 0x18203a], [-0.34, -0.34, 0.34, 0.34, 0.5, s[0], s[1], 1.35, false]], { art: 'vitrine', s });
const kiste = (s, h, c = 0xb08a55) => A_([[-s / 2, -s / 2, s / 2, s / 2, h, dk(c), c]], { art: 'kiste', s, h, c });

function plan(o) {
  const typ = typVon(o), hw = o.Wc / 2, hd = o.Dc / 2, T = 0.4, R = rng(o.i * 7919 + 13), pick = a => a[Math.floor(R() * a.length)];
  const raeume = [], RN = { wohn: 'Wohnen', schlaf: 'Schlafen', kueche: 'Küche', bad: 'Bad', kind: 'Kind', arbeit: 'Arbeit' }, K = [], F = [], npc = [], anim = [], merk = {}, x0 = -hw + T, x1 = hw - T, z0 = -hd + T, z1 = hd - T, IW = x1 - x0, ID = z1 - z0, wandF = dk(o.col, 0.9);
  const roh = (a, b, c, d, h, col, top = col, y0 = 0, solid = true) => K.push({ x0: Math.min(a, c), z0: Math.min(b, d), x1: Math.max(a, c), z1: Math.max(b, d), h, col, top, y0, solid });
  const flach = (a, b, c, d, col, y = 0.03) => { if (c - a > 0.2 && d - b > 0.2) roh(a, b, c, d, 0.02, col, col, y, false); };
  const wand = (a, b, c, d) => { if (c - a > 0.05 && d - b > 0.05) { roh(a, b, c, d, 3.0, wandF, WANDKRONE); K[K.length - 1].wand = true; } };
  const mensch = (x, z, h, c0, sitz) => npc.push({ x, z, h, sitz: !!sitz, c0: c0 ?? pick([0x3b6ea5, 0x8a3b3b, 0x4a7a4a, 0x7a5a8a, 0xb5892e, 0x3d4047, 0xd9d2c4]) });
  let lim = [x0, z0, x1, z1];
  const dreh = (lx, lz, q) => q === 0 ? [lx, lz] : q === 1 ? [lz, -lx] : q === 2 ? [-lx, -lz] : [-lz, lx];
  /** stellt ein Möbelstück nur dann auf, wenn es ganz in den Raum passt, die Tür frei lässt und nichts anderes schneidet */
  function it(x, z, q, teile) {
    const out = teile.map(t => { const [a, b] = dreh(t[0], t[1], q), [c, d] = dreh(t[2], t[3], q); return { x0: x + Math.min(a, c), z0: z + Math.min(b, d), x1: x + Math.max(a, c), z1: z + Math.max(b, d), h: t[4], col: t[5], top: t[6] ?? t[5], y0: t[7] || 0, solid: t[8] !== false }; });
    for (const k of out) {
      if (k.x0 < lim[0] - 0.01 || k.z0 < lim[1] - 0.01 || k.x1 > lim[2] + 0.01 || k.z1 > lim[3] + 0.01) return false;
      if (!k.solid || k.y0 > 0.4) continue;
      if (k.x1 > -1.5 && k.x0 < 1.5 && k.z1 > hd - 2.7) return false;
      for (const m of K) if (m.solid && m.y0 < 0.4 && k.x0 < m.x1 - 0.02 && k.x1 > m.x0 + 0.02 && k.z0 < m.z1 - 0.02 && k.z1 > m.z0 + 0.02) return false;
    }
    if (teile.art) { for (const k of out) k.weg = true; F.push({ a: teile, x, z, q }); } K.push(...out); return true;
  }
  const waren = (w, farben, h = 2.2, korpus = 0x6b6f76) => { const t = [[-w / 2, -0.45, w / 2, 0.45, h, korpus]]; for (let u = -w / 2 + 0.08; u < w / 2 - 0.3; u += 0.62) t.push([u, -0.38, Math.min(u + 0.54, w / 2 - 0.08), 0.38, 0.32 + R() * 0.3, pick(farben), undefined, h, false]); return A_(t, { art: 'regal', w, h, farben, korpus, buch: farben === BUCH }); };
  const essgruppe = (x, z, c) => { if (!it(x, z, 0, tisch(2.4, 1.5))) return false; it(x - 0.6, z - 1.25, 0, stuhl(c)); it(x + 0.6, z - 1.25, 0, stuhl(c)); it(x - 0.6, z + 1.25, 2, stuhl(c)); it(x + 0.6, z + 1.25, 2, stuhl(c)); return true; };
  const rundtisch = (x, z, gast) => { if (!it(x, z, 0, tisch(1.7, 1.7, 0x9a7a55))) return; it(x, z - 1.35, 0, stuhl()); it(x, z + 1.35, 2, stuhl()); it(x - 1.35, z, 1, stuhl()); it(x + 1.35, z, 3, stuhl()); if (gast && R() < 0.45) mensch(x, z - 1.35, Math.PI / 2, undefined, !!G.k3); if (gast && R() < 0.3) mensch(x + 1.35, z, Math.PI, undefined, !!G.k3); };
  /** teilt eine Fläche in Zimmer; die Durchgänge liegen immer am Süd- und Westende, dort bleibt ein Streifen frei */
  function raster(a, b, c, d, minW, minD, maxX = 4, maxZ = 3) {
    const nx = clamp(Math.floor((c - a) / minW), 1, maxX), nz = clamp(Math.floor((d - b) / minD), 1, maxZ), cw = (c - a) / nx, cd = (d - b) / nz, Z = [];
    for (let i = 1; i < nx; i++) for (let j = 0; j < nz; j++) wand(a + i * cw - 0.15, b + j * cd, a + i * cw + 0.15, b + (j + 1) * cd - 2.7);
    for (let j = 1; j < nz; j++) for (let i = 0; i < nx; i++) wand(a + i * cw + 2.7, b + j * cd - 0.15, a + (i + 1) * cw, b + j * cd + 0.15);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cx0 = a + i * cw + (i ? 0.15 : 0), cz0 = b + j * cd + (j ? 0.15 : 0), cx1 = a + (i + 1) * cw - (i < nx - 1 ? 0.15 : 0), cz1 = b + (j + 1) * cd - (j < nz - 1 ? 0.15 : 0);
      Z.push({ i, j, nx, nz, x0: cx0, z0: cz0, x1: cx1, z1: cz1, f: [cx0 + (nz > 1 ? 2.8 : 0.25), cz0 + 0.25, cx1 - 0.25, cz1 - (nx > 1 || j === nz - 1 ? 2.8 : 0.25)] });
    }
    return Z;
  }
  const dielen = () => { for (let z = z0 + 1.3; z < z1; z += 1.3) flach(x0, z - 0.03, x1, z + 0.03, dk(BODEN[typ] || 0xb89468, 0.86), 0.012); };
  function zimmer(cell, rolle) {
    const [a, b, c, d] = cell.f, w = c - a, t = d - b, mx = (a + c) / 2; lim = [cell.x0, cell.z0, cell.x1, cell.z1]; raeume.push({ n: RN[rolle], x: (cell.x0 + cell.x1) / 2, z: (cell.z0 + cell.z1) / 2, w: cell.x1 - cell.x0 });
    if (w < 1.6 || t < 1.6) return;
    if (rolle === 'wohn') {
      flach(a, b + 1.0, c, Math.min(d, b + 5.4), pick(TEPP)); if (it(mx, b + 0.5, 0, TV)) anim.push({ t: 'tv', x: mx, z: b + 0.5 });
      if (it(mx, clamp(b + 4.0, b + 2.9, d - 0.85), 2, sofa(pick(SOFA))) && R() < 0.6) mensch(mx - 0.6, clamp(b + 4.0, b + 2.9, d - 0.85) - 0.2, -Math.PI / 2, undefined, !!G.k3);
      it(c - 0.65, b + 0.65, 0, PFLANZE); if (w > 7.4) it(a + 0.85, b + 2.9, 1, sessel(pick(SOFA))); if (t > 8.6) essgruppe(mx, b + 7.0);
      if (w > 6) it(a + 0.5, b + 0.9, 1, waren(1.6, BUCH, 2.6, HOLZD));
    } else if (rolle === 'schlaf') {
      const dop = w >= 4.0; it(a + (dop ? 1.8 : 1.05), b + 2.1, 0, bett(pick(DECKE), dop)); flach(a + (dop ? 3.7 : 2.2), b + 1.0, Math.min(c, a + (dop ? 6.2 : 4.4)), Math.min(d, b + 3.6), pick(TEPP));
      if (!it(c - 0.5, b + Math.min(1.8, t / 2), 3, schrank(Math.min(3.2, t - 0.3)))) it(c - 0.5, b + 0.9, 3, schrank(1.6));
      it(a + (dop ? 4.0 : 2.5), b + 0.45, 0, kiste(0.8, 0.9, HOLZD));
    } else if (rolle === 'kueche') {
      const L = Math.min(w, 7); it(a + L / 2, b + 0.55, 0, A_([[-L / 2, -0.55, L / 2 - 1.25, 0.55, 1.5, 0xe6e2d6, 0x8d9299], [-L / 2 + 0.25, -0.4, -L / 2 + 1.25, 0.4, 0.04, 0x1a1a1c, 0x1a1a1c, 1.5, false], [-L / 2 + 1.9, -0.35, -L / 2 + 2.8, 0.35, 0.04, 0xcfd6da, 0xcfd6da, 1.5, false], [L / 2 - 1.15, -0.55, L / 2, 0.55, 3.0, 0xf4f4f2]], { art: 'kueche', L }));
      flach(cell.x0, cell.z0, cell.x1, cell.z1, 0xd6d0c2, 0.02); if (t > 4.6) essgruppe(mx, b + 3.6, 0x7a6248); if (R() < 0.4) mensch(a + L / 2 - 0.4, b + 1.7, -Math.PI / 2);
    } else if (rolle === 'bad') {
      flach(cell.x0, cell.z0, cell.x1, cell.z1, 0xbcd7e0, 0.02); it(a + 1.6, b + 0.75, 0, A_([[-1.6, -0.75, 1.6, 0.75, 1.0, WEISS, 0x9fd3e6]], { art: 'wanne' })); it(c - 0.5, b + 0.6, 0, A_([[-0.45, -0.6, 0.45, 0.6, 0.85, WEISS]], { art: 'wc' })); it(c - 0.5, b + 2.4, 3, A_([[-0.6, -0.45, 0.6, 0.45, 1.5, WEISS, 0xd3e2e7]], { art: 'wasch' }));
    } else if (rolle === 'kind') {
      flach(a + 1.0, b + 1.2, c - 0.2, Math.min(d, b + 4.6), pick(BUNT)); it(a + 1.05, b + 2.1, 0, bett(pick(BUNT), false)); it(c - 1.35, b + 1.15, 2, TISCHPLATZ);
      for (let k = 0; k < 3; k++) it(a + 2.8 + R() * Math.max(0.1, w - 4.5), b + 3.2 + R() * Math.max(0.1, t - 3.8), 0, kiste(0.6, 0.5, pick(BUNT)));
    } else if (rolle === 'arbeit') {
      it(mx, b + 1.15, 2, TISCHPLATZ); it(c - 0.5, b + Math.min(3.4, t - 1.4), 3, waren(Math.min(2.6, t - 0.4), BUCH, 2.6, HOLZD)); it(a + 0.65, b + 0.65, 0, PFLANZE); flach(a + 0.4, b + 2.4, c - 1.2, Math.min(d, b + 5), pick(TEPP));
    }
  }
  const buero = cell => { const [a, b, c, d] = cell.f, mx = (a + c) / 2; lim = [cell.x0, cell.z0, cell.x1, cell.z1]; if (c - a < 2.7 || d - b < 2.4) return; if (it(mx, b + 1.3, 0, TISCHPLATZ) && R() < 0.6) mensch(mx, b + 0.55, Math.PI / 2, 0x2f3b55, !!G.k3); it(mx, Math.min(d - 0.5, b + 3.6), 2, stuhl(0x3a4a6a)); it(c - 0.5, b + Math.min(2.2, (d - b) / 2), 3, waren(Math.min(2.4, d - b - 0.3), [0x2f4f8f, 0x8a8f96, 0x3d4047, 0xb08a3a], 2.5, 0x8b9097)); it(a + 0.65, b + 0.65, 0, PFLANZE); };

  let boden = BODEN[typ] || 0xb89468;
  if (typ === 'wohnung') {
    dielen(); const Z = raster(x0, z0, x1, z1, 8, 8.4);
    if (Z.length === 1) {      // Einraumwohnung
      const [a, b, c, d] = [x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 2.7], w = c - a;
      it(a + 1.05, b + 2.1, 0, bett(pick(DECKE), false));
      if (w > 5.2) { const L = Math.min(4.2, w - 2.7); it(c - L / 2, b + 0.55, 0, A_([[-L / 2, -0.55, L / 2 - 1.2, 0.55, 1.5, 0xe6e2d6, 0x8d9299], [L / 2 - 1.1, -0.55, L / 2, 0.55, 3.0, 0xf4f4f2]], { art: 'kueche', L })); }
      if (!it(c - 1.4, b + 3.4, 0, tisch(1.7, 1.4)) || !it(c - 1.4, b + 4.55, 2, stuhl())) it(c - 0.9, d - 0.9, 0, tisch(1.3, 1.3));
      it(a + 0.6, d - 0.6, 0, PFLANZE); if (R() < 0.5) mensch(a + 3, Math.min(d, b + 3.4), 0);
    } else {
      const tz = Z.find(c => c.j === c.nz - 1 && c.x0 <= 0.2 && c.x1 >= -0.2) || Z[Z.length - 1], rest = Z.filter(c => c !== tz).sort((p, q) => Math.hypot(p.i - tz.i, p.j - tz.j) - Math.hypot(q.i - tz.i, q.j - tz.j));
      zimmer(tz, 'wohn'); const ROLLEN = ['kueche', 'schlaf', 'bad', 'kind', 'arbeit', 'schlaf', 'wohn', 'kueche', 'schlaf', 'bad', 'kind'];
      rest.forEach((c, k) => zimmer(c, ROLLEN[k % ROLLEN.length]));
    }
  } else if (typ === 'kirche' || typ === 'moschee') {
    const chor = z0 + Math.min(6, ID * 0.3);
    if (typ === 'kirche') {
      flach(x0, z0, x1, chor, 0xd2ccbd); flach(-1.0, chor, 1.0, z1, 0x8a2a2a, 0.035);
      it(0, z0 + Math.min(3.0, ID * 0.16), 0, [[-1.7, -0.6, 1.7, 0.6, 1.4, WEISS, 0xf7f3e3], [-0.9, -0.2, -0.7, 0, 0.6, 0xd9b84a, 0xfff2a8, 1.4, false], [0.7, -0.2, 0.9, 0, 0.6, 0xd9b84a, 0xfff2a8, 1.4, false]]);
      it(0, z0 + 0.25, 0, [[-0.16, -0.14, 0.16, 0.14, 4.6, 0xc9a23a], [-1.0, -0.14, 1.0, 0.14, 0.34, 0xc9a23a, 0xe6c75a, 3.2, false]]);
      it(-Math.min(hw - 1.6, 4.2), chor - 0.4, 0, [[-0.7, -0.7, 0.7, 0.7, 2.0, HOLZD, HOLZ]]); it(Math.min(hw - 1.4, 3.6), z1 - 3.4, 0, [[-0.55, -0.55, 0.55, 0.55, 1.3, 0xb7b0a2, 0x9fd3e6]]);
      for (let z = chor + 1.8, r = 0; z < z1 - 3.2; z += 1.9, r++) for (const s of [-1, 1]) { const L = hw - T - 2.4; if (L < 1.6) continue; const x = s * (1.25 + L / 2); if (it(x, z, 2, bank(L, 0x7a5a3c)) && R() < 0.22) mensch(x + (R() - 0.5) * (L - 1), z, -Math.PI / 2, undefined, true); }
      mensch(0.9, z0 + Math.min(3.0, ID * 0.16) + 1.5, Math.PI / 2, 0x1c1c1f); anim.push({ t: 'kerzen', x: 0, z: z0 + Math.min(3.0, ID * 0.16) - 0.1 });
    } else {
      for (let z = z0 + 2.2, r = 0; z < z1 - 1; z += 2.2, r++) flach(x0, z, x1, Math.min(z1, z + 2.2), r % 2 ? 0x8a3030 : 0x6f2424); for (let z = z0 + 2.2; z < z1 - 1; z += 2.2) flach(x0, z - 0.08, x1, z + 0.08, 0xd9b84a, 0.035);
      it(0, z0 + 0.3, 0, [[-1.3, -0.3, 1.3, 0.3, 3.2, 0x1f8a8a, 0x2fb5a5]]); it(2.6, z0 + 1.1, 0, [[-0.6, -1.1, 0.6, -0.3, 2.2, HOLZD], [-0.6, -0.3, 0.6, 0.4, 1.5, HOLZD], [-0.6, 0.4, 0.6, 1.1, 0.8, HOLZD]]);
      it(Math.min(hw - 2, 4), z1 - 0.5, 2, waren(Math.min(3, IW / 3), [0x3d4047, 0x6b4a2e, 0xf1efe8], 1.4, HOLZ)); it(x0 + 0.5, z0 + ID * 0.5, 1, waren(Math.min(3, ID / 3), BUCH, 2.4, HOLZD));
      mensch(0, z0 + 2.6, -Math.PI / 2, 0xf1efe8); for (let k = 0; k < 4; k++) mensch(x0 + 1.5 + R() * (IW - 3), z0 + 4.4 + Math.floor(R() * Math.max(1, (ID - 8) / 2.2)) * 2.2 + 0.8, -Math.PI / 2);
    }
  } else if (typ === 'klinik' || typ === 'amt' || typ === 'polizei' || typ === 'hotel') {
    const foyer = Math.min(7, ID * 0.45), L = Math.min(6, IW - 3.4), tx = clamp(2.4 + L / 2, x0 + L / 2 + 0.3, x1 - L / 2 - 0.3), stoff = typ === 'klinik' ? 0xe9edf0 : typ === 'hotel' ? 0x5a2a2a : HOLZD;
    if (typ === 'hotel') flach(-1.2, z1 - foyer, 1.2, z1, 0xb08a3a, 0.035);
    if (L > 2 && it(tx, z1 - foyer + 1.7, 0, theke(L, stoff))) merk.theke = [tx, z1 - foyer + 2.9]; if (merk.theke) mensch(tx, z1 - foyer + 0.75, Math.PI / 2, typ === 'klinik' ? 0xf4f6f7 : typ === 'polizei' ? 0x1f3f7a : 0x2f3b55);
    for (let x = x0 + 0.6, k = 0; x < -2.2 && k < 5; x += 1.0, k++) { it(x, z1 - 0.6, 2, stuhl(typ === 'klinik' ? 0x4a8fb5 : 0x5a6a7a)); if (R() < 0.3) mensch(x, z1 - 0.6, -Math.PI / 2, undefined, !!G.k3); }
    it(x0 + 0.65, z1 - foyer + 0.9, 0, PFLANZE);
    if (typ === 'polizei' && IW > 12) { const cx = x1 - 3.4, cz = z1 - foyer + 0.4; for (let x = cx; x <= x1 + 0.01; x += 0.5) roh(x - 0.06, cz, x + 0.06, cz + 0.12, 3, STAHL); roh(cx - 0.06, cz, cx + 0.06, z1 - 3.2, 3, STAHL); lim = [cx, cz, x1, z1]; it(x1 - 1.05, cz + 2.2, 0, bett(0x8b9097, false)); lim = [x0, z0, x1, z1]; }
    if (ID - foyer > 5.5) {
      wand(x0, z1 - foyer - 0.3, -1.6, z1 - foyer); wand(1.6, z1 - foyer - 0.3, x1, z1 - foyer);
      const Z = raster(x0, z0, x1, z1 - foyer - 0.3, typ === 'amt' || typ === 'polizei' ? 7.5 : 8.2, 7.6, 5, 3);
      for (const c of Z) {
        if (typ === 'klinik') { const [a, b, cc, d] = c.f; lim = [c.x0, c.z0, c.x1, c.z1]; flach(c.x0, c.z0, c.x1, c.z1, 0xcfe0e6, 0.02); if (it(a + 1.05, b + 2.1, 0, KBETT) && R() < 0.5) mensch(a + 1.05, b + 2.3, Math.PI / 2, 0xbfd6e2); if (cc - a > 6.6) it(a + 4.6, b + 2.1, 0, KBETT); it(cc - 0.5, b + 0.9, 3, schrank(1.6, 0xd9dde0)); }
        else if (typ === 'hotel') { const [a, b, cc, d] = c.f; lim = [c.x0, c.z0, c.x1, c.z1]; flach(a, b + 0.6, cc, Math.min(d, b + 5), 0x6a2f3a); it(a + 1.8, b + 2.1, 0, bett(0xe9e2d0, cc - a >= 3.6)); it(cc - 0.5, b + 1.0, 3, schrank(1.8)); it(cc - 0.7, Math.min(d - 0.7, b + 3.6), 0, sessel(0x7d2f2f)); }
        else buero(c);
      }
    } else { lim = [x0, z0, x1, z1]; if (typ === 'klinik') { it(x0 + 1.3, z0 + 2.2, 0, KBETT); it(x1 - 1.6, z0 + 1.3, 0, TISCHPLATZ); } else buero({ x0, z0, x1, z1: z1 - foyer, f: [x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - foyer - 0.3] }); }
  } else if (typ === 'schule') {
    const Z = raster(x0, z0, x1, z1, 12, 11, 4, 3);
    for (const c of Z) { const [a, b, cc, d] = c.f, mx = (a + cc) / 2; lim = [c.x0, c.z0, c.x1, c.z1]; roh(Math.max(c.x0 + 0.3, mx - 3), c.z0, Math.min(c.x1 - 0.3, mx + 3), c.z0 + 0.14, 2.6, 0x21402f, 0x2f5a42); if (it(mx + 1.8, b + 1.5, 0, TISCHPLATZ) && R() < 0.6) mensch(mx + 1.8, b + 0.75, Math.PI / 2, 0x6a4a3a);
      for (let z = b + 4.4; z < d - 0.6; z += 2.3) for (let x = a + 0.9; x < cc - 0.8; x += 2.5) { if (it(x, z, 0, tisch(1.5, 0.8, 0xc9b38a)) && it(x, z + 0.95, 2, stuhl(0x3a6a8a)) && R() < 0.3) mensch(x, z + 0.95, -Math.PI / 2, pick(BUNT)); } }
  } else if (typ === 'lokal' && istDoener(o) && IW > 7.5 && ID > 9) {
    // Dönerladen: hinten der Grill mit dem Drehspieß, davor die Theke mit Auslage, vorn ein paar Tische
    boden = 0xd9d4c8; for (let x = x0, k = 0; x < x1; x += 1.6, k++) for (let z = z0 + (k % 2) * 1.6; z < z1; z += 3.2) flach(x, z, Math.min(x1, x + 1.6), Math.min(z1, z + 1.6), 0xc4beb0, 0.012);
    const L = Math.min(IW - 3.0, 9), cx = x0 + 0.5 + L / 2, cz = z0 + 4.3, gx = clamp(cx + 0.6, x0 + 3.4, x1 - 3.2), FARB = [0x6fbf3a, 0xd9342b, 0xe9e2f0, 0x7a2f8a, 0x9fd36a, 0xf2d21e, 0xf4f1e6, 0xc8442b, 0x9acd32, 0xe6a23a];
    const theke_ = [[-L / 2, -0.6, L / 2, 0.6, 1.5, 0x8a1f1f, 0xd8dde0], [-L / 2, 0.5, L / 2 - 1.5, 0.6, 0.75, 0x9fd3e6, 0xcfeaf2, 1.5, false], [L / 2 - 1.2, -0.3, L / 2 - 0.4, 0.3, 0.45, 0x22262c, 0x2f4a6b, 1.5, false]];
    for (let u = -L / 2 + 0.2, k = 0; u < L / 2 - 2.2; u += 0.66, k++) theke_.push([u, -0.42, u + 0.56, 0.38, 0.12, 0xb9c0c8, FARB[k % FARB.length], 1.5, false]);
    it(cx, cz, 0, theke_); merk.theke = [cx + L / 2 - 0.8, cz + 1.3];
    it(gx, z0 + 0.4, 0, [[-1.0, -0.4, 1.0, 0.4, 3.0, 0x8b9097, 0xa9b0b6]]); it(gx, z0 + 1.3, 0, [[-0.7, -0.5, 0.7, 0.5, 0.9, 0x9aa0a6, 0xc9ced2]]); anim.push({ t: 'doener', x: gx, z: z0 + 1.3 });
    mensch(gx - 1.35, z0 + 1.35, 0, 0xf4f1e6); mensch(cx + L / 2 - 0.8, cz - 1.2, Math.PI / 2, 0xf4f1e6); mensch(cx - L * 0.2, cz + 1.35, -Math.PI / 2);
    it(gx + 2.1, z0 + 0.55, 0, [[-0.65, -0.55, 0.65, 0.55, 1.5, 0x9aa0a6, 0x8b9097], [-0.5, -0.4, -0.05, 0.4, 0.06, 0xe0b23a, 0xf2c94c, 1.5, false], [0.05, -0.4, 0.5, 0.4, 0.06, 0xe0b23a, 0xd9a21e, 1.5, false]]);
    it(gx - 2.9, z0 + 0.55, 0, [[-0.7, -0.55, 0.7, 0.55, 1.4, 0xd8dde0], [-0.42, -0.42, 0.42, 0.42, 0.3, 0xe6cfa0, 0xf3e2b8, 1.4, false], [-0.38, -0.38, 0.38, 0.38, 0.08, 0xd9b98a, 0xe9cf9c, 1.7, false]]);
    if (it(x1 - 0.55, cz + 3.2, 3, [[-1.1, -0.55, 1.1, 0.55, 3.0, 0xe9edf0, 0xf4f6f7], ...[0, 1, 2, 3, 4, 5].map(k => [-0.95 + k * 0.33, 0.15, -0.68 + k * 0.33, 0.5, 0.3, [0xd9342b, 0x2e8b57, 0xf2b01e, 0x2f6fd0, 0xe07b2a, 0x3d2a1e][k], undefined, 3.0, false])])) anim.push({ t: 'kuehl', x: x1 - 1.7, z: cz + 3.2 });
    anim.push({ t: 'karte', x: gx - 0.2, z: z0 + 0.45, w: Math.min(6.4, IW - 2), name: o.n || 'Döner' });
    for (let z = cz + 4.0; z < z1 - 2.3; z += 4.4) for (const x of IW > 13 ? [x0 + 2.6, (x0 + x1) / 2 - 1.5] : [x0 + 2.6]) rundtisch(x, z, true);
    it(x0 + 0.65, z1 - 0.65, 0, PFLANZE);
  } else if (typ === 'lokal') {
    const bl = Math.min(8, ID - 4.6);
    if (bl > 2.4 && IW > 8) { it(x1 - 1.75, z0 + 0.9 + bl / 2, 3, theke(bl, HOLZD, 0x3a2a1e)); it(x1 - 0.42, z0 + 0.9 + bl / 2, 3, waren(bl, [0x2e8b57, 0xb5651d, 0xd9d2c4, 0x8a1f1f, 0xd9b84a], 2.3, HOLZD)); mensch(x1 - 1.0, z0 + 0.9 + bl / 2, Math.PI, 0xf1efe8); merk.theke = [x1 - 3.3, z0 + 0.9 + bl / 2]; if (/pub|bar/.test(o.pk)) anim.push({ t: 'zapf', x: x1 - 1.75, z: z0 + 1.5 }); if (o.pk === 'bakery' || o.pk === 'cafe') { if (it(x0 + 1.2, z0 + 0.6, 0, [[-1.1, -0.55, 1.1, 0.55, 2.6, 0x8b9097, 0x6e747b], [-0.8, 0.45, 0.8, 0.56, 0.9, 0x1a1a1c, 0x1a1a1c, 0.7, false]])) { anim.push({ t: 'ofen', x: x0 + 1.2, z: z0 + 1.2 }); mensch(x0 + 1.2, z0 + 2.0, -Math.PI / 2, 0xf4f1e6); anim.push({ t: 'gang', n: npc.length - 1, pfad: [[x0 + 1.2, z0 + 1.9], [x1 - 1.0, z0 + 1.4], [x1 - 1.0, z0 + 0.4 + bl], [x1 - 1.0, z0 + 1.4]], v: 1.2, start: 0, wagen: false, blech: true }); } for (let u = z0 + 1.3; u < z0 + bl; u += 0.8) roh(x1 - 2.1, u, x1 - 1.4, u + 0.55, 0.16, [0xc98a3a, 0xe0b060, 0xa86a2a, 0xd9a86a][Math.floor(u * 3) % 4], undefined, 1.6, false); } for (let z = z0 + 1.6; z < z0 + bl; z += 1.3) it(x1 - 2.9, z, 1, [[-0.32, -0.32, 0.32, 0.32, 1.05, 0x2d3138, 0x7d2f2f]]); }
    else { const L = Math.min(4, IW - 1); if (it(0, z0 + 1.6, 0, theke(L, HOLZD, 0x3a2a1e))) mensch(0, z0 + 0.7, Math.PI / 2, 0xf1efe8); }
    const rx = IW > 8 && bl > 2.4 ? x1 - 4.4 : x1 - 0.4, nx = Math.max(1, Math.floor((rx - x0 - 0.4) / 4.7)), sw = (rx - x0 - 0.4) / nx;
    for (let z = z0 + (IW > 8 && bl > 2.4 ? 2.3 : 5.0); z < z1 - 2.2; z += 4.7) for (let i = 0; i < nx; i++) rundtisch(x0 + 0.4 + sw * (i + 0.5), z, true);
    it(x0 + 0.65, z1 - 0.65, 0, PFLANZE);
  } else if (typ === 'laden' || typ === 'friseur') {
    const art = typ === 'friseur' ? 'friseur' : LADEN_ART[o.pk] || (IW * ID > 700 ? 'markt' : ['markt', 'kleider', 'vitrine', 'buch'][Math.floor(R() * 4)]);
    const kl = Math.min(3.6, IW / 2 - 2.2); if (kl > 1.6 && it(2.0 + kl / 2, z1 - 3.4, 0, theke(kl, art === 'apotheke' ? 0xf1efe8 : 0x3d4654, art === 'apotheke' ? 0x2e8b57 : 0xb9c0c8))) { merk.theke = [2.0 + kl / 2, z1 - 2.2]; if (art === 'markt') anim.push({ t: 'band', x: 2.0 + kl / 2 - 0.5, z: z1 - 3.4, len: kl - 1.2 }); mensch(2.0 + kl / 2, z1 - 4.4, Math.PI / 2, art === 'apotheke' ? 0xf4f6f7 : 0xb23a2e); it(2.0 + kl / 2 + 0.6, z1 - 3.4, 0, [[-0.3, -0.25, 0.3, 0.25, 0.4, 0x22262c, 0x2f4a6b, 1.6, false]]); }
    if (art === 'friseur') { for (let z = z0 + 1.6; z < z1 - 5; z += 2.6) { roh(x0, z - 0.9, x0 + 0.12, z + 0.9, 2.6, 0x9fd3e6, 0xcfeaf2); it(x0 + 0.55, z, 1, [[-0.9, -0.35, 0.9, 0.2, 1.3, WEISS, 0xd9d2c4]]); if (it(x0 + 1.9, z, 3, sessel(0x22262c)) && R() < 0.7) { mensch(x0 + 1.9, z, Math.PI); mensch(x0 + 3.0, z, Math.PI, 0x22262c); anim.push({ t: 'schere', x: x0 + 2.35, z }); } } it(x1 - 0.5, z0 + ID * 0.35, 3, bank(Math.min(4, ID * 0.4), 0x5a6a7a)); it(x1 - 0.65, z1 - 0.65, 0, PFLANZE); }
    else if (art === 'vitrine') { for (let z = z0 + 1.6; z < z1 - 5.2; z += 3.6) for (let x = x0 + 1.5; x < x1 - 1.2; x += 3.6) it(x, z, 0, vitrine(pick(STEIN))); it(x0 + 0.5, z1 - 3.2, 1, waren(Math.min(3, ID / 3), STEIN.map(s => s[0]), 2.2, HOLZD)); if (/edelstein|mineral|schleif|juwel|schmuck|achat/i.test(o.n || '') || /jewel|gems/.test(o.pk || '')) { if (it(x1 - 0.8, z0 + 2.2, 3, [[-1.2, -0.6, 1.2, 0.6, 1.3, 0x5b4430, 0x8f6d49]])) { anim.push({ t: 'schleif', x: x1 - 0.8, z: z0 + 2.2 }); mensch(x1 - 2.0, z0 + 2.2, 0, 0x3d4047); } } }
    else {
      const farben = art === 'buch' ? BUCH : art === 'kleider' ? [0x2f3b55, 0x8a3b3b, 0xd9d2c4, 0x3d4047, 0x4a7a4a, 0xb5892e, 0xd96a9a] : art === 'apotheke' ? [0xf4f6f7, 0x2e8b57, 0xd9342b, 0xcfe0ea] : WARE, korpus = art === 'buch' ? HOLZD : art === 'apotheke' ? 0xe9edf0 : 0x6b6f76, zEnd = z1 - 5.4;
      it(0, z0 + 0.48, 0, waren(Math.max(1.5, IW - 0.4), farben, 2.6, korpus));
      for (let x = x0 + 0.48, k = 0; x < x1 - 0.3; x += 3.5, k++) { const rand = k === 0, za = z0 + (rand ? 1.1 : 2.9), L = zEnd - za; if (L < 1.6) break; if (L > 15) { it(x, za + L * 0.25 - 0.6, 1, waren(L / 2 - 1.2, farben, rand ? 2.6 : 2.0, korpus)); it(x, za + L * 0.75 + 0.6, 1, waren(L / 2 - 1.2, farben, rand ? 2.6 : 2.0, korpus)); } else it(x, za + L / 2, 1, waren(L, farben, rand ? 2.6 : 2.0, korpus)); }
      if (art === 'markt') { const gaenge = []; for (let x = x0 + 0.48 + 1.75; x < x1 - 2.2; x += 3.5) gaenge.push(x); const zN = z0 + 1.9, zS = zEnd + 0.55;
        for (let k = 0; k < Math.min(4, gaenge.length - 1) && zS - zN > 5; k++) { const a = Math.floor(R() * (gaenge.length - 1)), xa = gaenge[a], xb = gaenge[a + 1], t0 = R(); mensch(xa, zS, 0); anim.push({ t: 'gang', n: npc.length - 1, pfad: R() < 0.5 ? [[xa, zS], [xa, zN], [xb, zN], [xb, zS]] : [[xb, zS], [xb, zN], [xa, zN], [xa, zS]], v: 1.1 + R() * 0.9, start: t0, wagen: R() < 0.75 }); } }
    }
  } else if (typ === 'bahnhof') {      // Empfangshalle: Schalter, Anzeigetafel, Wartebänke, Kiosk und Café
    flach(-1.4, z0 + 1, 1.4, z1, 0x8a8478, 0.03); const L = Math.min(7, IW / 3);
    if (it(0, z0 + 2.2, 0, theke(L, 0x2f4f8f, 0xc9ced2))) { mensch(-1, z0 + 1.2, Math.PI / 2, 0x1f3f7a); mensch(1.2, z0 + 1.2, Math.PI / 2, 0x1f3f7a); merk.theke = [0, z0 + 3.5]; }
    anim.push({ t: 'abfahrt', x: 0, z: z0 + 0.45, w: Math.min(9, IW - 2) });
    for (const s of [-1, 1]) for (let x = 5; x < Math.min(hw - 3, 26); x += 5.5) for (let z = z0 + 4.5; z < z1 - 3.4; z += 3.6) { if (it(s * x, z, s > 0 ? 3 : 1, bank(2.8, 0x5a6a7a)) && R() < 0.4) mensch(s * x, z + (R() - 0.5) * 1.6, s > 0 ? Math.PI : 0, undefined, true); if (R() < 0.3) it(s * x - s * 1.1, z + 1.7, 0, kiste(0.7, 0.9, pick([0x2f3b55, 0x8a3b3b, 0x3d4047]))); }
    if (hw > 16) { it(-hw + T + 0.5, z0 + ID * 0.5, 1, waren(Math.min(5, ID - 6), WARE, 2.4, 0x3d4654)); mensch(-hw + T + 1.9, z0 + ID * 0.5, 0, 0xb23a2e); const cx = Math.min(hw - 6, 34); rundtisch(cx, z0 + 4.5, true); rundtisch(cx + 0, z1 - 4.5, true); if (it(cx + 4.2, z0 + 1.6, 0, theke(4, HOLZD, 0x3a2a1e))) { mensch(cx + 4.2, z0 + 0.7, Math.PI / 2, 0xf1efe8); anim.push({ t: 'ofen', x: cx + 6.8, z: z0 + 1.2 }); } }
    it(x0 + 0.65, z1 - 0.65, 0, PFLANZE); it(x1 - 0.65, z1 - 0.65, 0, PFLANZE);
  } else if (typ === 'museum') {
    flach(-1.2, z0 + 1, 1.2, z1, 0x7a2a2a, 0.035); const L = Math.min(3.4, IW / 2 - 2.4); if (L > 1.6 && it(2.2 + L / 2, z1 - 3.2, 0, theke(L, 0x2a2f3a, 0xc9b38a))) mensch(2.2 + L / 2, z1 - 4.2, Math.PI / 2, 0x2f3b55);
    for (let z = z0 + 2.0, r = 0; z < z1 - 5.6; z += 4.6, r++) for (let x = x0 + 2.0 + (r % 2) * 1.2; x < x1 - 1.6; x += 4.6) { if (Math.abs(x) < 2.1) continue; it(x, z, 0, vitrine(pick(STEIN))); }
    for (let z = z0 + 4.3; z < z1 - 6; z += 9.2) it(0, z, 1, bank(2.4, 0x3d4047)); it(x0 + 0.5, z1 - 4, 1, waren(Math.min(4, ID / 4), STEIN.map(s => s[0]), 2.4, 0x2a2f3a));
    for (let k = 0; k < 2 + Math.floor(IW * ID / 500); k++) mensch(x0 + 2 + R() * (IW - 4), z0 + 3.4 + R() * Math.max(1, ID - 10), R() * 6.28);
  } else if (typ === 'theater') {
    const bz = z0 + Math.min(10, ID * 0.3); roh(x0, z0, x1, bz, 1.0, dk(HOLZ, 0.8), 0xa9825a); roh(x0, bz - 0.6, x0 + Math.min(3, IW * 0.15), bz, 3.6, 0x7a1f2a, 0x9a2a36, 1.0, false); roh(x1 - Math.min(3, IW * 0.15), bz - 0.6, x1, bz, 3.6, 0x7a1f2a, 0x9a2a36, 1.0, false);
    for (let z = bz + 2.6; z < z1 - 3.2; z += 1.7) for (const s of [-1, 1]) for (let x = 1.5; x < hw - T - 0.6; x += 1.05) { if (it(s * x, z, 2, stuhl(0x8a1f2a)) && R() < 0.12) mensch(s * x, z, -Math.PI / 2); }
    mensch(0, z0 + Math.min(10, ID * 0.3) * 0.5, Math.PI / 2, 0xf2b01e);
  } else if (typ === 'sport') {
    const a = x0 + 2, b = z0 + 2, c = x1 - 2, d = z1 - 3.2, li = 0xf4f1e6; for (const [p, q, r, s] of [[a, b, c, b + 0.14], [a, d - 0.14, c, d], [a, b, a + 0.14, d], [c - 0.14, b, c, d], [a, (b + d) / 2 - 0.07, c, (b + d) / 2 + 0.07]]) flach(p, q, r, s, li);
    it(0, b + 0.3, 0, [[-1.6, -0.2, 1.6, 0.2, 2.0, WEISS, 0xd9342b]]); it(0, d - 0.3, 0, [[-1.6, -0.2, 1.6, 0.2, 2.0, WEISS, 0xd9342b]]); for (let z = z0 + 3; z < z1 - 5; z += 4.5) it(x0 + 0.5, z, 1, bank(3.4, 0x7a5a3c)); for (let k = 0; k < 3; k++) mensch(a + 1 + R() * (c - a - 2), b + 1 + R() * (d - b - 2), R() * 6.28, pick(BUNT));
  } else if (typ === 'garage' || typ === 'schuppen') {
    if (typ === 'garage' && o.Dc >= 11.4 && IW >= 4.4) { const cf = pick([0xb23a2e, 0x2f4f8f, 0xd9d2c4, 0x3d4047, 0x2e7d4f, 0xb5892e]), cx = IW > 8 ? x1 - 2.2 : 0; it(cx, z0 + 4.5, 0, [[-1.75, -3.7, 1.75, 3.7, 1.1, cf], [-1.5, -2.3, 1.5, 1.9, 0.65, dk(cf, 0.5), 0x1c2530, 1.1, false]]); }
    it(x0 + 0.5, z0 + Math.min(2.2, ID / 2), 1, waren(Math.min(3.4, ID - 3.4), [0xb23a2e, 0x8b9097, 0x3d4047, 0xf2b01e, 0x2f4f8f], 2.2, STAHL)); it(x1 - 0.7, z1 - 0.7, 0, kiste(1.0, 1.0)); it(x1 - 0.6, z1 - 1.8, 0, kiste(0.8, 0.7)); it(x0 + 0.6, z1 - 0.6, 0, [[-0.45, -0.45, 0.45, 0.45, 0.5, 0x1a1a1c, 0x2a2a2e]]);
    if (typ === 'schuppen') it(0, z0 + 0.6, 0, tisch(Math.min(3, IW - 2.4), 1.0, 0x9a7a55));
  } else {      // Halle, Lager, Werkstatt
    it(0, z0 + 0.5, 0, waren(Math.max(1.5, IW - 0.6), [0xb08a55, 0x8b9097, 0x2f4f8f, 0xb23a2e], 3.0, STAHL));
    for (let x = x0 + 2.2; x < x1 - 2; x += 6.2) for (let z = z0 + 3.8; z < z1 - 6; z += 6.4) { if (Math.abs(x) < 2.6 && z > z1 - 12) continue; const n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) it(x + (k % 2) * 1.5, z + Math.floor(k / 2) * 1.5, 0, kiste(1.4, 1.2 + (R() < 0.4 ? 1.2 : 0), pick([0xb08a55, 0xa9825a, 0x9a7a4a, 0x2f6fd0]))); }
    it(x1 - 1.6, z1 - 4.6, 0, [[-0.9, -1.5, 0.9, 1.2, 1.6, 0xf2b01e, 0xd99a12], [-0.7, 1.2, -0.5, 2.6, 0.2, STAHL], [0.5, 1.2, 0.7, 2.6, 0.2, STAHL], [-0.8, -1.2, 0.8, -0.2, 0.9, 0x2a2a2e, 0x1a1a1c, 1.6, false]]);
    if (IW > 9) { it(x0 + 2.2, z1 - 4.2, 0, tisch(3.2, 1.2, 0x8b9097)); mensch(x0 + 2.2, z1 - 5.3, Math.PI / 2, 0x2f6fd0); }
  }
  // Außenwände mit Türöffnung
  const nI = K.length;
  roh(-hw, -hd, hw, -hd + T, 3.0, wandF, WANDKRONE); roh(-hw, -hd, -hw + T, hd, 3.0, wandF, WANDKRONE); roh(hw - T, -hd, hw, hd, 3.0, wandF, WANDKRONE);
  roh(-hw, hd - T, -1.1, hd, 3.0, wandF, WANDKRONE); roh(1.1, hd - T, hw, hd, 3.0, wandF, WANDKRONE);
  for (let i = nI; i < K.length; i++) K[i].aussen = true;
  { const mf = markenFarbe(o), t = merk.theke; if (mf && t) for (const n of npc) if (Math.hypot(n.x - t[0], n.z - t[1]) < 3) n.c0 = mf; }      // Personal trägt die Farbe der Kette
  return { K, F, npc, boden, typ, anim, merk, raeume };
}

/* ---------------- Bewegte Dinge im Haus ---------------- */
const BM = c => Innen.drei ? new THREE.MeshStandardMaterial({ color: c, roughness: .6 }) : new THREE.MeshBasicMaterial({ color: c }), Y0 = 0.1;
const kiste_ = (g, w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), BM(c)); m.position.set(x, y, z); g.add(m); return m; };
function tvBild() { const cv = document.createElement('canvas'); cv.width = 192; cv.height = 108; const c = cv.getContext('2d'); c.fillStyle = '#6fae5a'; c.fillRect(0, 0, 192, 108); for (let i = 0; i < 8; i += 2) { c.fillStyle = '#629f4e'; c.fillRect(i * 24, 0, 24, 108); } c.strokeStyle = '#eef6ea'; c.lineWidth = 2; c.strokeRect(8, 14, 176, 86); c.beginPath(); c.moveTo(96, 14); c.lineTo(96, 100); c.stroke(); c.beginPath(); c.arc(96, 57, 17, 0, 7); c.stroke(); c.strokeRect(8, 36, 24, 42); c.strokeRect(160, 36, 24, 42); for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#d8332a' : '#f4f4f4'; c.fillRect(20 + hash(i, 1) * 150, 20 + hash(i, 2) * 70, 4, 7); } c.fillStyle = '#10141c'; c.fillRect(6, 4, 58, 9); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }      // Fußball läuft immer
function baueAnim(a, grp, o, leute) {
  if (a.t === 'tv') {      // Fernseher: flackernder Schein auf dem Boden davor
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6fa8ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(a.x, Y0 + 0.06, a.z + 1.8); grp.add(m);
    const sch = Innen.drei ? new THREE.Mesh(new THREE.PlaneGeometry(2.32, 1.3), new THREE.MeshBasicMaterial({ color: 0x9fc4ff, map: tvBild() })) : kiste_(grp, 2.4, 0.06, 0.2, 0x9fc4ff, a.x, Y0 + 1.93, a.z - 0.01); if (Innen.drei) { sch.position.set(a.x, Y0 + 1.47, a.z + 0.03); grp.add(sch); m.material.opacity = 0; } let n = 0, c = new THREE.Color();
    return t => { const k = Math.floor(t * 2.6); if (k !== n) { n = k; if (Innen.drei) { sch.material.color.setScalar(0.95 + hash(k, 7) * 0.25); m.material.opacity = 0; return; } c.setHSL(hash(k, 3), 0.55, 0.45 + hash(k, 7) * 0.25); m.material.color.copy(c); sch.material.color.copy(c).multiplyScalar(1.4); } if (!Innen.drei) m.material.opacity = 0.2 + 0.1 * Math.sin(t * 23); };
  }
  if (a.t === 'kerzen') { const fl = [-0.8, 0.8].map(x => kiste_(grp, 0.14, 0.22, 0.14, 0xffd27a, a.x + x, Y0 + 2.15, a.z)); return t => fl.forEach((m, i) => { m.scale.y = 0.8 + 0.5 * Math.abs(Math.sin(t * 9 + i * 2)); m.material.color.setHex(Math.sin(t * 13 + i) > 0 ? 0xffe08a : 0xffb347); }); }
  if (a.t === 'kuehl') { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(a.x, Y0 + 0.05, a.z); grp.add(m); return t => { m.material.opacity = 0.2 + 0.03 * Math.sin(t * 2); }; }
  if (a.t === 'karte') {      // Speisekarte, schräg an der Rückwand
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 192; const c = cv.getContext('2d'); c.fillStyle = '#14110f'; c.fillRect(0, 0, 768, 192); c.strokeStyle = '#d9a21e'; c.lineWidth = 6; c.strokeRect(5, 5, 758, 182);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd98a'; c.font = '800 46px Rubik, sans-serif'; c.fillText(a.name.toUpperCase().slice(0, 26), 384, 44, 730);
    c.font = '700 30px Rubik, sans-serif'; [['DÖNER', '6,50'], ['DÜRÜM', '7,50'], ['LAHMACUN', '5,00'], ['POMMES', '3,50'], ['DÖNERTELLER', '11,00'], ['AYRAN', '2,00']].forEach(([n, p_], i) => { const x = 130 + (i % 3) * 255, y = 108 + Math.floor(i / 3) * 48; c.fillStyle = '#f4ead2'; c.fillText(n, x, y, 170); c.fillStyle = '#ff7b54'; c.fillText(p_, x + 108, y, 70); });
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.w / 4), new THREE.MeshBasicMaterial({ map: tx })); m.rotation.order = 'YXZ'; m.rotation.x = -1.05; if (Math.cos(o.R) < 0) { m.rotation.x = -Math.PI + 1.05; m.rotation.z = Math.PI; } m.position.set(a.x, Y0 + 3.5, a.z + 0.15); grp.add(m); return null;
  }
  if (a.t === 'abfahrt') {      // Anzeigetafel in der Bahnhofshalle
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 192; const c = cv.getContext('2d'); c.fillStyle = '#0b1a3a'; c.fillRect(0, 0, 768, 192); c.fillStyle = '#fff'; c.font = '800 30px Rubik, sans-serif'; c.textBaseline = 'middle'; c.fillText('ABFAHRT', 20, 28); c.fillStyle = '#ffd21e'; c.font = '700 26px Rubik, sans-serif';
    const h = Math.floor(G.tod), z = n => String((h + Math.floor(n / 60)) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); [[7, 'RE', 'Saarbrücken', 2], [22, 'RE', 'Mainz – Frankfurt', 1], [41, 'RB', 'Kirn – Bad Kreuznach', 1], [67, 'RE', 'Saarbrücken', 2]].forEach(([m, zug, ziel, gl], i) => { const y = 72 + i * 32; c.fillStyle = '#fff'; c.fillText(z(m), 20, y); c.fillStyle = '#ffd21e'; c.fillText(zug, 130, y); c.fillStyle = '#fff'; c.fillText(ziel, 200, y, 400); c.fillText('Gl. ' + gl, 650, y); });
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.w / 4), new THREE.MeshBasicMaterial({ map: tx })); m.rotation.order = 'YXZ'; m.rotation.x = -1.05; if (Math.cos(o.R) < 0) { m.rotation.x = -Math.PI + 1.05; m.rotation.z = Math.PI; } m.position.set(a.x, Y0 + 3.6, a.z + 0.15); grp.add(m); return null;
  }
  if (a.t === 'doener') {      // Drehspieß vor glühendem Grill, daneben schneidet jemand mit dem langen Messer
    const sp = new THREE.Group(); sp.position.set(a.x, Y0 + 0.9, a.z); grp.add(sp);
    const N = 14, geo = new THREE.CylinderGeometry(0.56, 0.36, 1.7, N, 6, false), col = [], pa = geo.attributes.position, braun = [0x8a4a22, 0x9c5a2c, 0x7a3d1c, 0xa9683a, 0x6f3418, 0xb5743f].map(h => new THREE.Color(h));
    for (let i = 0; i < pa.count; i++) { const ang = Math.atan2(pa.getZ(i), pa.getX(i)), k = Math.floor((ang + Math.PI) / (Math.PI * 2) * N + pa.getY(i) * 2.3) , c = braun[((k % 6) + 6) % 6], r = 1 + (hash(i, 11) - 0.5) * 0.12; pa.setX(i, pa.getX(i) * r); pa.setZ(i, pa.getZ(i) * r); col.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const fleisch = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); fleisch.position.y = 1.0; sp.add(fleisch);
    kiste_(sp, 0.09, 2.5, 0.09, 0xd8dde0, 0, 1.25, 0); kiste_(sp, 1.3, 0.06, 0.95, 0xb9c0c8, 0, 0.03, 0); const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 8), BM(0xd9342b)); tom.position.y = 1.97; fleisch.add(tom); tom.position.y = 0.95; const zw = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 8), BM(0xf1e9f5)); zw.position.y = 1.1; fleisch.add(zw);
    const glut = [0, 1, 2, 3].map(k => kiste_(grp, 1.5, 0.16, 0.06, 0xff5a1e, a.x, Y0 + 1.25 + k * 0.42, a.z - 0.48)), schein = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); schein.position.set(a.x, Y0 + 0.96, a.z + 0.1); grp.add(schein);
    const arm = new THREE.Group(); arm.position.set(a.x - 1.15, Y0 + 2.0, a.z + 0.1); grp.add(arm); kiste_(arm, 0.5, 0.2, 0.2, 0xf4f1e6, 0.2, 0, 0); kiste_(arm, 0.16, 0.16, 0.18, 0xd9a47a, 0.5, 0, 0); kiste_(arm, 0.95, 0.04, 0.13, 0xe6ebee, 1.02, 0, 0); kiste_(arm, 0.16, 0.08, 0.1, 0x2a2320, 0.52, 0, 0.0);
    const span = [0, 1, 2, 3, 4, 5].map(k => { const m = kiste_(grp, 0.2, 0.03, 0.09, [0xa9683a, 0x8a4a22, 0xc08a52][k % 3], a.x, Y0 + 1, a.z + 0.3); m.userData = { t0: k * 0.21, dx: -0.65 + hash(k, 2) * 0.2, dz: 0.25 + hash(k, 5) * 0.3 }; return m; });
    const berg = kiste_(grp, 0.5, 0.1, 0.4, 0x9c5a2c, a.x - 0.5, Y0 + 0.98, a.z + 0.25);
    return t => {
      fleisch.rotation.y = t * 0.7; glut.forEach((m, i) => m.material.color.setHSL(0.04 + 0.02 * Math.sin(t * 3 + i), 1, 0.5 + 0.08 * Math.sin(t * 7 + i * 1.7))); schein.material.opacity = 0.2 + 0.06 * Math.sin(t * 5);
      const ph = (t % 2.2) / 2.2, schnitt = ph < 0.72, u = schnitt ? ph / 0.72 : 1 - (ph - 0.72) / 0.28; arm.position.y = Y0 + 2.75 - u * 1.3; arm.position.x = a.x - 1.2 + (schnitt ? 0.1 + Math.sin(ph * 40) * 0.035 : -0.08); arm.rotation.z = schnitt ? -0.12 : 0.25; arm.rotation.y = schnitt ? Math.sin(ph * 40) * 0.05 : 0;
      for (const m of span) { const q = ((t + m.userData.t0 * 2.2) % 2.2) / 2.2, f = clamp((q - 0.1) / 0.6, 0, 1); m.visible = schnitt && q > 0.1 && q < 0.7; m.position.set(a.x + m.userData.dx * f * 0.8 - 0.25, Y0 + 2.6 - q * 1.2 - f * f * 1.0, a.z + m.userData.dz * f); m.rotation.y = t * 5 + m.userData.t0 * 9; }
      berg.scale.y = 1 + 0.6 * Math.abs(Math.sin(t * 0.13));
    };
  }
  if (a.t === 'ofen') { const m = kiste_(grp, 1.5, 0.5, 0.08, 0xff7a2a, a.x, Y0 + 1.0, a.z - 0.05), sch = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })); sch.position.set(a.x, Y0 + 0.06, a.z + 0.9); grp.add(sch); return t => { m.material.color.setHSL(0.06, 1, 0.5 + 0.1 * Math.sin(t * 6)); sch.material.opacity = 0.16 + 0.07 * Math.sin(t * 4.3); }; }
  if (a.t === 'zapf') { kiste_(grp, 0.14, 0.7, 0.14, 0xd9b84a, a.x, Y0 + 1.95, a.z); kiste_(grp, 0.4, 0.1, 0.14, 0xd9b84a, a.x - 0.2, Y0 + 2.25, a.z); const glas = kiste_(grp, 0.24, 0.4, 0.24, 0xe6a21e, a.x - 0.4, Y0 + 1.8, a.z), schaum = kiste_(grp, 0.26, 0.08, 0.26, 0xfff7e0, a.x - 0.4, Y0 + 2.0, a.z); return t => { const q = (t % 5) / 5, f = Math.min(1, q / 0.6); glas.scale.y = 0.15 + f * 0.85; glas.position.y = Y0 + 1.6 + glas.scale.y * 0.2; schaum.position.y = Y0 + 1.62 + glas.scale.y * 0.4; schaum.visible = q > 0.5; glas.visible = q < 0.92; }; }
  if (a.t === 'schere') { const s1 = kiste_(grp, 0.5, 0.04, 0.07, 0xdfe6ea, a.x, Y0 + 2.2, a.z), s2 = kiste_(grp, 0.5, 0.04, 0.07, 0xdfe6ea, a.x, Y0 + 2.22, a.z), haar = [0, 1, 2].map(k => kiste_(grp, 0.12, 0.03, 0.05, 0x3a2a1e, a.x, Y0 + 2, a.z)); return t => { const w = Math.abs(Math.sin(t * 9)) * 0.5; s1.rotation.y = w; s2.rotation.y = -w; s1.position.z = s2.position.z = a.z + Math.sin(t * 0.8) * 0.35; haar.forEach((h, k) => { const q = (t * 0.7 + k / 3) % 1; h.position.set(a.x - 0.3 + k * 0.1, Y0 + 2.0 - q * 1.9, a.z + Math.sin(t * 0.8) * 0.35 + (k - 1) * 0.2); h.visible = q < 0.9; }); }; }
  if (a.t === 'schleif') { const rad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 16).rotateX(Math.PI / 2), BM(0xc9b9a0)); rad.position.set(a.x, Y0 + 1.75, a.z); grp.add(rad); const mark = kiste_(rad, 0.5, 0.06, 0.24, 0x8a7a66, 0.25, 0, 0), stein = kiste_(grp, 0.2, 0.16, 0.2, 0x8e5bd0, a.x - 0.62, Y0 + 1.8, a.z), funken = [0, 1, 2, 3].map(k => kiste_(grp, 0.06, 0.06, 0.06, 0xffe08a, a.x, Y0 + 1.8, a.z)); return t => { rad.rotation.z = -t * 14; stein.material.color.setHSL(0.75 + 0.05 * Math.sin(t), 0.6, 0.55 + 0.1 * Math.sin(t * 5)); funken.forEach((f, k) => { const q = (t * 3 + k / 4) % 1; f.position.set(a.x - 0.55 - q * 0.5, Y0 + 1.75 - q * q * 0.9, a.z + (k - 1.5) * 0.12 * q); f.visible = q < 0.8; }); }; }
  if (a.t === 'band') {      // Kassenband mit Waren
    kiste_(grp, a.len, 0.05, 0.5, 0x1c1e22, a.x, Y0 + 1.63, a.z); const w = [0xd9342b, 0xf2b01e, 0x2e8b57, 0x2f6fd0, 0xf4f1e6].map((c, k) => kiste_(grp, 0.26, 0.2 + (k % 3) * 0.08, 0.24, c, a.x, Y0 + 1.76, a.z + (k % 2 ? 0.1 : -0.1)));
    return t => w.forEach((m, k) => { const q = (t * 0.22 + k / w.length) % 1; m.position.x = a.x - a.len / 2 + 0.15 + q * (a.len - 0.3); });
  }
  if (a.t === 'gang') {      // Kundschaft läuft mit dem Einkaufswagen durch die Gänge
    const q = leute[a.n], P = a.pfad, len = P.map((p, i) => Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1])), ges = len.reduce((x, y) => x + y, 0); let wagen0 = null;
    if (a.wagen) { const wagen = wagen0 = new THREE.Group(); kiste_(wagen, 0.9, 0.5, 0.6, 0xb9c0c8, 0, 0.75, 0); kiste_(wagen, 0.8, 0.12, 0.5, [0xd9342b, 0xf2b01e, 0x2e8b57, 0x8e44ad][a.n % 4], 0, 1.02, 0); kiste_(wagen, 0.06, 0.06, 0.6, 0xd9342b, -0.5, 1.05, 0); grp.add(wagen); }
    if (a.blech) { const wagen = wagen0 = new THREE.Group(); kiste_(wagen, 0.7, 0.05, 0.5, 0x8b9097, 0, 1.55, 0); for (let k = 0; k < 3; k++) kiste_(wagen, 0.18, 0.12, 0.34, 0xd9a86a, -0.22 + k * 0.22, 1.63, 0); grp.add(wagen); a.nah = 0.55; }
    return (t, dt) => { let s = (t * a.v + a.start * ges) % ges, i = 0; const wagen = wagen0; const halt = Math.sin(t * 0.37 + a.n * 2.1) > 0.86; while (s > len[i]) { s -= len[i]; i++; } const A = P[i], B = P[(i + 1) % P.length], f = s / len[i], x = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f, hc = Math.atan2(B[1] - A[1], B[0] - A[0]);
      const w = zuWelt(o, x, z); q.x = w[0]; q.z = w[1]; q.h = hc - o.R; q.sp = a.v; q.ph += a.v * dt * 5.2; if (wagen) { wagen.position.set(x + Math.cos(hc) * (a.nah || 0.95), Y0, z + Math.sin(hc) * (a.nah || 0.95)); wagen.rotation.y = -hc; } };
  }
  return null;
}

/* ---------------- Betreten, Verlassen, Bewegen ---------------- */
const MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
export const Innen = { b: null, camH: 60, grp: null, K: null, leute: [], sperre: 0, A: [], merk: {}, t: 0 };
const zuHaus = (o, X, Z) => { const dx = X - o.x, dz = Z - o.z; return [dx * o.cR - dz * o.sR, dx * o.sR + dz * o.cR]; };
const zuWelt = (o, x, z) => [o.x + x * o.cR + z * o.sR, o.z - x * o.sR + z * o.cR];

/** schneiden sich die Grundrisse zweier Häuser? (Häuser stehen in engen Zeilen oft ineinander und würden sonst den Blick ins Haus verdecken) */
function ueberlappt(a, b, m = 0.3) {
  const ecken = o => { const c = Math.cos(o.r), s_ = Math.sin(o.r), hw = o.w / 2 + m, hd = o.d / 2 + m; return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [o.x + x * c + z * s_, o.z - x * s_ + z * c]); }, A = ecken(a), B = ecken(b);
  for (const o of [a, b]) for (const [ax, az] of [[Math.cos(o.r), -Math.sin(o.r)], [Math.sin(o.r), Math.cos(o.r)]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const v = p[0] * ax + p[1] * az; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const p of B) { const v = p[0] * ax + p[1] * az; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a1 < b0 || b1 < a0) return false; }
  return true;
}
Innen._plan = plan; Innen._weg = { feld, pfad, Ausweg }; Innen.festT = () => Ausweg.steckt || 0; Innen.geht = () => Ausweg.an;
Innen.betreten = function (o) {
  const P = plan(o), gb = new GeoB(), Y = 0.1, hw = o.Wc / 2, hd = o.Dc / 2;
  gb.flat(-hw, -hd, hw, hd, Y, C(P.boden));
  // Schrägblick: Außenwände, die der Kamera zugewandt sind (die Kamera steht im Süden), werden zur niedrigen Schwelle – sonst verdecken sie den Raum
  const [ax, az] = zuWelt(o, 0, 0), [bx, bz] = zuWelt(o, 1, 0), [dx, dz] = zuWelt(o, 0, 1), nX = bz - az, nZ = dz - az, e = 0.02;
  const niedrig = k => { if (!INNEN || k.h < 2.5 || k.y0 > 0.01) return false; const dick = Math.min(k.x1 - k.x0, k.z1 - k.z0); if (dick > 1.3) return false;
    if (k.x0 <= -hw + e && k.x1 < 0) return -nX > 0.3; if (k.x1 >= hw - e && k.x0 > 0) return nX > 0.3; if (k.z0 <= -hd + e && k.z1 < 0) return -nZ > 0.3; if (k.z1 >= hd - e && k.z0 > 0) return nZ > 0.3; return false; };
  for (const k of P.K) { const c = C(k.col), s = [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], h = niedrig(k) ? 0.3 : k.h; if (k.h <= 0.021) gb.flat(k.x0, k.z0, k.x1, k.z1, Y + k.y0, C(k.top)); else gb.box(k.x0, Y + k.y0, k.z0, k.x1, Y + k.y0 + h, k.z1, s, 1, C(k.top)); }
  const drei = Innen.drei = !!G.k3, grp = new THREE.Group(), m = drei ? new THREE.Group() : new THREE.Mesh(gb.build(), MAT); if (drei) raumBauen(o, P, m); let yI = o.y0 || 0; if (Hoehe.an) { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const [wx, wz] = zuWelt(o, i / 3 * (hw + 4), j / 3 * (hd + 4)); yI = Math.max(yI, hy(wx, wz) + 0.08); } }      // der Hausboden liegt über dem höchsten Geländepunkt unter dem Haus – sonst ragt am Hang der Boden von draußen ins Zimmer
  grp.add(m); grp.position.set(o.x, yI, o.z); grp.rotation.y = o.R; G.scene.add(grp); Hoehe.innen = Hoehe.an ? yI : null;
  if (INNEN && !drei) {      // Bühne: dunkler Boden rings ums Haus und dunkle Wände an den Seiten, die von der Kamera wegzeigen – die Umgebung lenkt nicht mehr ab
    const dunkel = new THREE.MeshBasicMaterial({ color: 0x0b0e14, side: THREE.DoubleSide, fog: false }), F = 1500, m = 1.0, a = hw + m, b = hd + m;
    const fl = (w, h, x, y, z, rx, ry) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dunkel); q.position.set(x, y, z); q.rotation.set(rx, ry, 0); grp.add(q); };
    const ring = (x0, z0, x1, z1) => fl(x1 - x0, z1 - z0, (x0 + x1) / 2, 0.3, (z0 + z1) / 2, -Math.PI / 2, 0);
    ring(-F, -F, F, -b); ring(-F, b, F, F); ring(-F, -b, -a, b); ring(a, -b, F, b);
    if (-nZ <= 0.3) fl(2 * F, 160, 0, 80, -b, 0, 0); if (nZ <= 0.3) fl(2 * F, 160, 0, 80, b, 0, 0); if (-nX <= 0.3) fl(2 * F, 160, -a, 80, 0, 0, Math.PI / 2); if (nX <= 0.3) fl(2 * F, 160, a, 80, 0, 0, Math.PI / 2);
  }
  Ausweg.bauen(o, P, grp, drei); Innen.b = o; Innen.grp = grp; Innen.K = P.K.filter(k => k.solid && k.y0 < 1.2); Innen.camH = clamp(30 + Math.hypot(o.Wc, o.Dc) * 0.42, 34, 74);
  Innen.leute = P.npc.map(n => { const [x, z] = zuWelt(o, n.x, n.z); const q = { x, z, h: n.h - o.R, vx: 0, vz: 0, sp: 0, ph: 0, state: 'walk', t: 0, dir: 1, ws: 0, c0: n.c0, c1: [0x15110e, 0x5a3a22, 0xc9a26a, 0x8b8b8b][Math.floor(hash(x * 9, z * 9) * 4)], c2: 0x2b3a4a, wait: 0, innen: true, sitz: n.sitz }; G.peds.push(q); return q; });
  Innen.A = P.anim.map(a => baueAnim(a, grp, o, Innen.leute)).filter(Boolean); Innen.merk = P.merk; Innen.t = 0;
  const rad = Math.hypot(o.w, o.d) / 2; Innen.nachbarn = W.buildings.filter(q => q !== o && ((Math.hypot(q.x - o.x, q.z - o.z) < rad + Math.hypot(q.w, q.d) / 2 && ueberlappt(o, q)) || (INNEN && !drei && q.z > o.z - rad && q.z - o.z < rad + 110 && Math.abs(q.x - o.x) < rad + 45 + Math.hypot(q.w, q.d) / 2)));      // beim Schrägblick auch alles, was zwischen Kamera (im Süden) und Raum steht
  for (const q of [o, ...Innen.nachbarn]) { gebZeigen(q, false); tafelZeigen(q, false); }
  const p = G.player, [wx, wz] = zuWelt(o, 0, hd - 1.15); p.x = wx; p.z = wz; p.h = G.k3yaw = Math.atan2(-o.cR, -o.sR); G.k3neu = true; { const n = Innen.tipp = (Innen.tipp || 0) + 1; G.ev.say(hausName(o) + (n <= 3 && Math.max(o.Wc, o.Dc) > 9 ? ' · Die grünen Pfeile führen zum Ausgang. ' + (G.isTouch ? 'RAUS' : 'Taste F') + ' bringt dich von allein hinaus.' : ''), n <= 3 ? 5 : 2.6); }
};
Innen.verlassen = function (hinaus = true) {
  const o = Innen.b; if (!o) return; Ausweg.weg(); G.scene.remove(Innen.grp); Innen.grp.traverse(m => { if (m.userData.dauer) { if (!m.isInstancedMesh) m.geometry.dispose(); return; } if (m.userData.bleibt) { m.geometry.dispose(); return; } if (m.geometry) m.geometry.dispose(); if (m.material && m.material !== MAT) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); Innen.A = [];
  for (const q of Innen.leute) { const i = G.peds.indexOf(q); if (i >= 0) G.peds.splice(i, 1); }
  for (const q of [o, ...(Innen.nachbarn || [])]) { gebZeigen(q, true); tafelZeigen(q, true); } Innen.nachbarn = []; Innen.b = null; Hoehe.innen = null; Innen.grp = null; Innen.K = null; Innen.leute = []; Innen.sperre = 0.5;
  if (hinaus) { const p = G.player, [wx, wz] = zuWelt(o, 0, o.Dc / 2 + 0.95); p.x = wx; p.z = wz; p.h = G.k3yaw = Math.atan2(o.cR, o.sR); G.k3neu = true; }
};
/** Spieler im Haus: Wände und Möbel halten ihn auf, durch die Türöffnung geht es hinaus */
Innen.schritt = function (p) {
  const o = Innen.b; let [x, z] = zuHaus(o, p.x, p.z); const hw = o.Wc / 2, hd = o.Dc / 2, r = 0.42; Innen.t += G.dt || 0.016; for (const f of Innen.A) f(Innen.t, G.dt || 0.016);
  if (Math.abs(x) > hw + 4 || Math.abs(z) > hd + 4) { Innen.verlassen(false); return; }      // Spieler wurde versetzt (Krankenhaus, Wache)
  for (let n = 0; n < 2; n++) for (const k of Innen.K) {
    const px = clamp(x, k.x0, k.x1), pz = clamp(z, k.z0, k.z1), dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); x = px + dx / d * r; z = pz + dz / d * r; }
    else { const a = x - k.x0, b = k.x1 - x, c = z - k.z0, e = k.z1 - z, m = Math.min(a, b, c, e); if (m === a) x = k.x0 - r; else if (m === b) x = k.x1 + r; else if (m === c) z = k.z0 - r; else z = k.z1 + r; }
  }
  if (z > hd - 0.3 && Math.abs(x) < 1.1) { Innen.verlassen(true); return; }
  x = clamp(x, -hw + 0.3, hw - 0.3); z = clamp(z, -hd + 0.3, hd + 0.2); const w = zuWelt(o, x, z); p.x = w[0]; p.z = w[1]; Ausweg.schritt(x, z, G.dt || 0.016);
};
/** RAUS aus der Ferne: die Figur geht den Weg selbst; jede eigene Bewegung übernimmt wieder. Liefert die Laufrichtung in der Welt */
Innen.geh = function (p, selbst, dt) {
  if (!Ausweg.an) return null; if (selbst || p.stun > 0 || p.dead) { Ausweg.an = false; return null; } const o = Innen.b, [x, z] = zuHaus(o, p.x, p.z), r = Ausweg.richtung(x, z); if (!r) { Innen.verlassen(true); return null; }
  const v = Innen.vor || [x, z]; Ausweg.steckt = Math.hypot(x - v[0], z - v[1]) < 1.2 * dt ? (Ausweg.steckt || 0) + dt : Math.max(0, (Ausweg.steckt || 0) - dt * .5); Innen.vor = [x, z]; if (Ausweg.steckt > 4) { Innen.verlassen(true); return null; }
  return Math.atan2(-r[0] * o.sR + r[1] * o.cR, r[0] * o.cR + r[1] * o.sR);
};
/** Pfeil und Entfernung zum Ausgang für die Anzeige, aus Sicht der Kamera */
Innen.hinweis = function (p) { const o = Innen.b, [x, z] = zuHaus(o, p.x, p.z), r = Ausweg.richtung(x, z); if (!r) return 'Ausgang: RAUS drücken'; const w = Math.atan2(-r[0] * o.sR + r[1] * o.cR, r[0] * o.cR + r[1] * o.sR) - (Innen.drei ? G.k3yaw || 0 : -Math.PI / 2); return 'Ausgang ' + ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(w / (Math.PI / 4)) % 8) + 8) % 8] + ' ' + Math.max(1, Math.round(Ausweg.l / 1.8)) + ' m'; };
Innen.karte = function (c, sz, p, marken) { const o = Innen.b, [x, z] = zuHaus(o, p.x, p.z); Ausweg.karte(c, sz, x, z, p.h + o.R, marken.map(m => { const q = zuHaus(o, m.x, m.z); return [q[0], q[1], '#' + m.color.toString(16).padStart(6, '0')]; }).filter(q => Math.abs(q[0]) < o.Wc / 2 && Math.abs(q[1]) < o.Dc / 2)); };
/** wie weit die Kamera hinter die Figur darf: Innenwände werden durchsichtig, nur Außenwände begrenzen */
Innen.platz = function (p, fx, fz, ab) { const o = Innen.b, [x, z] = zuHaus(o, p.x, p.z), dx = -(fx * o.cR - fz * o.sR), dz = -(fx * o.sR + fz * o.cR), hw = o.Wc / 2 - .7, hd = o.Dc / 2 - .7; let t = ab; if (dx > 1e-3) t = Math.min(t, (hw - x) / dx); else if (dx < -1e-3) t = Math.min(t, (-hw - x) / dx); if (dz > 1e-3) t = Math.min(t, (hd - z) / dz); else if (dz < -1e-3) t = Math.min(t, (-hd - z) / dz); return clamp(t, 0, ab); };
/** wie weit die Kamera seitlich über die Schulter darf, ohne in einer Wand oder einem hohen Möbel zu stecken */
Innen.seite = function (p, dx, dz, ab, hx, hz, tief) { const o = Innen.b; let t = Math.min(ab, Innen.platz(p, -dx, -dz, ab)); for (let q = 0; q <= 1; q += .25) { const [x, z] = zuHaus(o, p.x - hx * tief * q, p.z - hz * tief * q), ux = dx * o.cR - dz * o.sR, uz = dx * o.sR + dz * o.cR; for (const k of Innen.K) { if (k.h < 2.4) continue; for (let s = 0; s <= t + .35; s += .15) if (x + ux * s > k.x0 && x + ux * s < k.x1 && z + uz * s > k.z0 && z + uz * s < k.z1) { if (s > 0) t = Math.min(t, Math.max(0, s - .35)); break; } } } return t; };
/** ein sicher erreichbarer Punkt tief im Haus (für Aufträge: dort liegt der Gegenstand) */
Innen.punkt = function (o, was) {
  const P = plan(o); if (was && P.merk[was]) { const w = zuWelt(o, P.merk[was][0], P.merk[was][1]); return { x: w[0], z: w[1] }; }
  const S = P.K.filter(k => k.solid && k.y0 < 1.2), hw = o.Wc / 2, hd = o.Dc / 2, g = 0.5, nx = Math.ceil(o.Wc / g), nz = Math.ceil(o.Dc / g), frei = new Uint8Array(nx * nz), tief = new Int32Array(nx * nz).fill(-1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -hw + (i + 0.5) * g, z = -hd + (j + 0.5) * g; let ok = 1; for (const k of S) if (x > k.x0 - 0.55 && x < k.x1 + 0.55 && z > k.z0 - 0.55 && z < k.z1 + 0.55) { ok = 0; break; } frei[i * nz + j] = ok; }
  let si = Math.floor(hw / g), sj = Math.max(0, Math.floor((o.Dc - 1.4) / g)), best = [si, sj], qu = [[si, sj]]; tief[si * nz + sj] = 0;
  for (let h = 0; h < qu.length; h++) { const [i, j] = qu[h]; if (tief[i * nz + j] > tief[best[0] * nz + best[1]]) best = [i, j]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz || tief[u * nz + v] >= 0 || !frei[u * nz + v]) continue; tief[u * nz + v] = tief[i * nz + j] + 1; qu.push([u, v]); } }
  const w = zuWelt(o, -hw + (best[0] + 0.5) * g, -hd + (best[1] + 0.5) * g); return { x: w[0], z: w[1] };
};
/** Haus an der Tür: Öffnungszeiten prüfen und hinein */
function oeffnen(o) { if ((G.tod < 6 || G.tod >= 22) && !G.auftragAn && /^(laden|amt|klinik|museum|schule|friseur|theater)$/.test(typVon(o))) { Innen.sperre = 2; G.ev.say(hausName(o) + ': geschlossen – geöffnet von 6 bis 22 Uhr.', 2.5); return; } Innen.betreten(o); }
/** Taste REIN / RAUS: draußen vor einer Tür hinein, drinnen in Türnähe hinaus */
Innen.taste = function (p) {
  const o = Innen.b; if (o) { const [x, z] = zuHaus(o, p.x, p.z); if (Math.hypot(x, z - o.Dc / 2) < 4.2) Innen.verlassen(true); else if (Ausweg.an) Ausweg.an = false; else { Ausweg.an = true; Ausweg.steckt = 0; Innen.vor = null; Ausweg.neu(); Ausweg.schritt(x, z, .01); if (Ausweg.fehlt) Innen.verlassen(true); } return true; }
  const L = W.tuerenBei(p.x, p.z); let b = null, bd = 9; for (const q of L || []) { const [x, z] = zuHaus(q, p.x, p.z), d = Math.hypot(x, z - q.Dc / 2); if (z > q.Dc / 2 - .3 && d < 3 && d < bd) { bd = d; b = q; } } if (!b) return false; oeffnen(b); return true;
};
/** Spieler draußen: wer in eine Tür hineinläuft, steht im Haus */
Innen.tuer = function (p, dt) {
  if (Innen.sperre > 0) { Innen.sperre -= dt; return; }
  if (p.sp < 1) return; const L = W.tuerenBei(p.x, p.z); if (!L) return;
  for (const o of L) { const [x, z] = zuHaus(o, p.x, p.z), hd = o.Dc / 2; if (Math.abs(x) > 0.95 || z < hd || z > hd + 0.85) continue; const vz = p.vx * o.sR + p.vz * o.cR; if (vz < -2.2) { oeffnen(o); return; } }
};
