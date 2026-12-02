// myhood – Innenräume: jedes Haus ist betretbar. Man läuft in die Tür, das Dach hebt ab, die Kamera bleibt oben.
// Der Grundriss ist die echte Grundfläche des Hauses, die Einrichtung richtet sich nach seinem Zweck.
// Rechnung im "Türsystem" des Hauses: x quer zur Türwand, z von der Rückwand (-) zur Tür (+), Tür mittig bei x = 0.
import { THREE, G, GeoB, C, clamp, rng, hash } from './core.js';
import { W, gebZeigen } from './world.js';
import { tafelZeigen } from './ort.js';

const POI_TYP = { place_of_worship: 'kirche', church: 'kirche', chapel: 'kirche', hospital: 'klinik', clinic: 'klinik', doctors: 'klinik', dentist: 'klinik', townhall: 'amt', courthouse: 'amt', public: 'amt', bank: 'amt', post_office: 'amt', community_centre: 'amt', social_facility: 'amt', police: 'polizei', school: 'schule', kindergarten: 'schule', childcare: 'schule', restaurant: 'lokal', cafe: 'lokal', pub: 'lokal', bar: 'lokal', fast_food: 'lokal', bakery: 'lokal', gambling: 'lokal', nightclub: 'lokal', fire_station: 'halle', stock_exchange: 'amt', taxi: 'amt', archive: 'amt', fuel: 'laden', hotel: 'hotel', hostel: 'hotel', museum: 'museum', attraction: 'museum', castle: 'museum', industrial: 'halle', theatre: 'theater', apartment: 'wohnung', hairdresser: 'friseur', tattoo: 'friseur' };
const F_TYP = { 3040: 'kirche', 3041: 'kirche', 3043: 'kirche', 3045: 'kirche', 3081: 'kirche', 3046: 'moschee', 3050: 'klinik', 3051: 'klinik', 3052: 'klinik', 3000: 'amt', 3010: 'amt', 3012: 'amt', 3014: 'amt', 3015: 'amt', 3017: 'amt', 3019: 'amt', 3060: 'amt', 3070: 'amt', 3071: 'polizei', 3072: 'halle', 3020: 'schule', 3021: 'schule', 3022: 'schule', 3065: 'schule', 3030: 'museum', 3031: 'museum', 3032: 'theater', 3034: 'museum', 3037: 'museum', 3211: 'sport', 3221: 'sport', 2513: 'halle', 2523: 'halle', 2611: 'halle', 2461: 'halle', 3090: 'halle', 2072: 'hotel', 2463: 'garage' };
export const TYP_NAME = { wohnung: 'Wohnhaus', kirche: 'Kirche', moschee: 'Moschee', klinik: 'Praxis', amt: 'Büro', polizei: 'Polizeiwache', schule: 'Schule', lokal: 'Gaststätte', hotel: 'Hotel', museum: 'Museum', halle: 'Halle', sport: 'Sporthalle', laden: 'Geschäft', theater: 'Theater', friseur: 'Friseur', garage: 'Garage', schuppen: 'Schuppen' };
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
export const hausName = b => b.n || (b.a ? b.a + ' · ' : '') + TYP_NAME[typVon(b)];

const HOLZ = 0x8f6d49, HOLZD = 0x5b4430, WEISS = 0xf1efe8, GRAU = 0x8b9097, STAHL = 0x6e747b, WANDKRONE = 0x26282d;
const SOFA = [0x7d2f2f, 0x2f4f7d, 0x4d6b3a, 0x6a5a8a, 0x8a6f4a, 0x3d4047], DECKE = [0xc9d6e3, 0xe3c9c9, 0xd9e0c2, 0xe6dcc0, 0xb9c7d8, 0xd6c3dd], BUNT = [0xe2574c, 0x4c9be2, 0xf2b01e, 0x58b368, 0xb565c9, 0xff8c42], TEPP = [0x8a3a3a, 0x3a5a8a, 0x6a7a4a, 0x8a6a3a, 0x5a4a7a, 0x9a8a6a];
const WARE = [0xd9342b, 0xf2b01e, 0x2e8b57, 0x2f6fd0, 0xf4f1e6, 0xe07b2a, 0x8e44ad, 0x16a3a3, 0xd96a9a], BUCH = [0x7a2e2e, 0x2e4a7a, 0x3a6a3a, 0xb08a3a, 0x5a3a6a, 0xa0522d, 0x2f4f4f], STEIN = [[0x8e5bd0, 0xc9a6f2], [0xd9772b, 0xf2c08a], [0x2fa37a, 0x9be0c4], [0xd04a7a, 0xf2a6c0], [0x3f7fd0, 0xa6c8f2], [0xe6d9b8, 0xffffff], [0x9a3b2b, 0xd98a6a]];
const BODEN = { wohnung: 0xb89468, kirche: 0xb7b0a2, moschee: 0x7d2b2b, klinik: 0xdde5e7, amt: 0xa9a394, polizei: 0x9aa0a6, schule: 0xc4b48e, lokal: 0x7c5c3e, laden: 0xcfcabd, hotel: 0x8a3b3b, museum: 0x6f6a63, halle: 0x8f9092, garage: 0x9a9a98, schuppen: 0x9d8f7a, sport: 0xc99a55, theater: 0x4a2326, friseur: 0xd8d2c4 };
const dk = (c, k = 0.72) => (Math.min(255, (c >> 16 & 255) * k) << 16) | (Math.min(255, (c >> 8 & 255) * k) << 8) | Math.min(255, (c & 255) * k) | 0;

/* ---------------- Möbel: Teile [x0, z0, x1, z1, Höhe, Farbe, Deckfarbe, Unterkante, fest], Vorderseite zeigt nach +z ---------------- */
const sofa = c => [[-1.9, -0.8, 1.9, 0.8, 0.75, c], [-1.9, -0.8, 1.9, -0.38, 1.45, dk(c)], [-1.9, -0.8, -1.5, 0.8, 1.1, dk(c)], [1.5, -0.8, 1.9, 0.8, 1.1, dk(c)]];
const sessel = c => [[-0.8, -0.8, 0.8, 0.8, 0.75, c], [-0.8, -0.8, 0.8, -0.4, 1.4, dk(c)]];
const TV = [[-1.5, -0.45, 1.5, 0.45, 0.8, HOLZD], [-1.25, -0.1, 1.25, 0.08, 1.9, 0x0f1114, 0x2a4566]];
const bett = (c, dop) => { const w = dop ? 1.75 : 1.0; return [[-w, -1.9, w, 1.9, 0.7, c], [-w, -2.05, w, -1.9, 1.35, HOLZD], [-w + 0.2, -1.75, dop ? -0.15 : w - 0.2, -1.1, 0.14, WEISS, WEISS, 0.7, false], ...(dop ? [[0.15, -1.75, w - 0.2, -1.1, 0.14, WEISS, WEISS, 0.7, false]] : [])]; };
const stuhl = (c = HOLZD) => [[-0.42, -0.42, 0.42, 0.42, 0.72, c], [-0.42, -0.42, 0.42, -0.26, 1.45, dk(c)]];
const tisch = (w, d, c = HOLZ) => [[-w / 2, -d / 2, w / 2, d / 2, 1.2, dk(c), c]];
const schrank = (w, c = HOLZD) => [[-w / 2, -0.45, w / 2, 0.45, 3.1, c, dk(c, 1.25)]];
const PFLANZE = [[-0.38, -0.38, 0.38, 0.38, 0.6, 0xa5562f], [-0.6, -0.6, 0.6, 0.6, 1.1, 0x3f7a35, 0x57a049, 0.6, false]];
const TISCHPLATZ = [[-1.3, 0.0, 1.3, 1.1, 1.2, dk(HOLZ), HOLZ], [-0.5, 0.55, 0.5, 0.7, 0.65, 0x15171b, 0x2f4a6b, 1.2, false], [-0.42, -1.15, 0.42, -0.35, 0.72, 0x2d3138], [-0.42, -1.15, 0.42, -1.0, 1.45, 0x1f2227]];
const theke = (len, c = HOLZD, top = 0xc9b38a) => [[-len / 2, -0.55, len / 2, 0.55, 1.6, c, top]];
const bank = (L, c = HOLZ) => [[-L / 2, -0.4, L / 2, 0.4, 0.72, c], [-L / 2, -0.4, L / 2, -0.24, 1.3, dk(c)]];
const KBETT = [[-1.0, -1.9, 1.0, 1.9, 0.95, 0xcfe0ea], [-1.0, -2.02, 1.0, -1.9, 1.5, 0xb9c2c9], [-0.8, -1.75, 0.8, -1.1, 0.14, WEISS, WEISS, 0.95, false], [1.15, -1.9, 1.75, -1.3, 1.1, 0xe4e6e8], [1.3, -0.9, 1.44, -0.76, 2.6, 0xaab3ba]];
const vitrine = s => [[-0.9, -0.9, 0.9, 0.9, 1.35, 0x2a2f3a, 0x18203a], [-0.34, -0.34, 0.34, 0.34, 0.5, s[0], s[1], 1.35, false]];
const kiste = (s, h, c = 0xb08a55) => [[-s / 2, -s / 2, s / 2, s / 2, h, dk(c), c]];

function plan(o) {
  const typ = typVon(o), hw = o.Wc / 2, hd = o.Dc / 2, T = 0.4, R = rng(o.i * 7919 + 13), pick = a => a[Math.floor(R() * a.length)];
  const K = [], npc = [], x0 = -hw + T, x1 = hw - T, z0 = -hd + T, z1 = hd - T, IW = x1 - x0, ID = z1 - z0, wandF = dk(o.col, 0.9);
  const roh = (a, b, c, d, h, col, top = col, y0 = 0, solid = true) => K.push({ x0: Math.min(a, c), z0: Math.min(b, d), x1: Math.max(a, c), z1: Math.max(b, d), h, col, top, y0, solid });
  const flach = (a, b, c, d, col, y = 0.03) => { if (c - a > 0.2 && d - b > 0.2) roh(a, b, c, d, 0.02, col, col, y, false); };
  const wand = (a, b, c, d) => { if (c - a > 0.05 && d - b > 0.05) roh(a, b, c, d, 3.0, wandF, WANDKRONE); };
  const mensch = (x, z, h, c0) => npc.push({ x, z, h, c0: c0 ?? pick([0x3b6ea5, 0x8a3b3b, 0x4a7a4a, 0x7a5a8a, 0xb5892e, 0x3d4047, 0xd9d2c4]) });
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
    K.push(...out); return true;
  }
  const waren = (w, farben, h = 2.2, korpus = 0x6b6f76) => { const t = [[-w / 2, -0.45, w / 2, 0.45, h, korpus]]; for (let u = -w / 2 + 0.08; u < w / 2 - 0.3; u += 0.62) t.push([u, -0.38, Math.min(u + 0.54, w / 2 - 0.08), 0.38, 0.32 + R() * 0.3, pick(farben), undefined, h, false]); return t; };
  const essgruppe = (x, z, c) => { if (!it(x, z, 0, tisch(2.4, 1.5))) return false; it(x - 0.6, z - 1.25, 0, stuhl(c)); it(x + 0.6, z - 1.25, 0, stuhl(c)); it(x - 0.6, z + 1.25, 2, stuhl(c)); it(x + 0.6, z + 1.25, 2, stuhl(c)); return true; };
  const rundtisch = (x, z, gast) => { if (!it(x, z, 0, tisch(1.7, 1.7, 0x9a7a55))) return; it(x, z - 1.35, 0, stuhl()); it(x, z + 1.35, 2, stuhl()); it(x - 1.35, z, 1, stuhl()); it(x + 1.35, z, 3, stuhl()); if (gast && R() < 0.45) mensch(x, z - 1.35, Math.PI / 2); if (gast && R() < 0.3) mensch(x + 1.35, z, Math.PI); };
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
    const [a, b, c, d] = cell.f, w = c - a, t = d - b, mx = (a + c) / 2; lim = [cell.x0, cell.z0, cell.x1, cell.z1];
    if (w < 1.6 || t < 1.6) return;
    if (rolle === 'wohn') {
      flach(a, b + 1.0, c, Math.min(d, b + 5.4), pick(TEPP)); it(mx, b + 0.5, 0, TV);
      if (it(mx, clamp(b + 4.0, b + 2.9, d - 0.85), 2, sofa(pick(SOFA))) && R() < 0.6) mensch(mx - 0.6, clamp(b + 4.0, b + 2.9, d - 0.85) - 0.2, -Math.PI / 2);
      it(c - 0.65, b + 0.65, 0, PFLANZE); if (w > 7.4) it(a + 0.85, b + 2.9, 1, sessel(pick(SOFA))); if (t > 8.6) essgruppe(mx, b + 7.0);
      if (w > 6) it(a + 0.5, b + 0.9, 1, waren(1.6, BUCH, 2.6, HOLZD));
    } else if (rolle === 'schlaf') {
      const dop = w >= 4.0; it(a + (dop ? 1.8 : 1.05), b + 2.1, 0, bett(pick(DECKE), dop)); flach(a + (dop ? 3.7 : 2.2), b + 1.0, Math.min(c, a + (dop ? 6.2 : 4.4)), Math.min(d, b + 3.6), pick(TEPP));
      if (!it(c - 0.5, b + Math.min(1.8, t / 2), 3, schrank(Math.min(3.2, t - 0.3)))) it(c - 0.5, b + 0.9, 3, schrank(1.6));
      it(a + (dop ? 4.0 : 2.5), b + 0.45, 0, kiste(0.8, 0.9, HOLZD));
    } else if (rolle === 'kueche') {
      const L = Math.min(w, 7); it(a + L / 2, b + 0.55, 0, [[-L / 2, -0.55, L / 2 - 1.25, 0.55, 1.5, 0xe6e2d6, 0x8d9299], [-L / 2 + 0.25, -0.4, -L / 2 + 1.25, 0.4, 0.04, 0x1a1a1c, 0x1a1a1c, 1.5, false], [-L / 2 + 1.9, -0.35, -L / 2 + 2.8, 0.35, 0.04, 0xcfd6da, 0xcfd6da, 1.5, false], [L / 2 - 1.15, -0.55, L / 2, 0.55, 3.0, 0xf4f4f2]]);
      flach(cell.x0, cell.z0, cell.x1, cell.z1, 0xd6d0c2, 0.02); if (t > 4.6) essgruppe(mx, b + 3.6, 0x7a6248); if (R() < 0.4) mensch(a + L / 2 - 0.4, b + 1.7, -Math.PI / 2);
    } else if (rolle === 'bad') {
      flach(cell.x0, cell.z0, cell.x1, cell.z1, 0xbcd7e0, 0.02); it(a + 1.6, b + 0.75, 0, [[-1.6, -0.75, 1.6, 0.75, 1.0, WEISS, 0x9fd3e6]]); it(c - 0.5, b + 0.6, 0, [[-0.45, -0.6, 0.45, 0.6, 0.85, WEISS]]); it(c - 0.5, b + 2.4, 3, [[-0.6, -0.45, 0.6, 0.45, 1.5, WEISS, 0xd3e2e7]]);
    } else if (rolle === 'kind') {
      flach(a + 1.0, b + 1.2, c - 0.2, Math.min(d, b + 4.6), pick(BUNT)); it(a + 1.05, b + 2.1, 0, bett(pick(BUNT), false)); it(c - 1.35, b + 1.15, 2, TISCHPLATZ);
      for (let k = 0; k < 3; k++) it(a + 2.8 + R() * Math.max(0.1, w - 4.5), b + 3.2 + R() * Math.max(0.1, t - 3.8), 0, kiste(0.6, 0.5, pick(BUNT)));
    } else if (rolle === 'arbeit') {
      it(mx, b + 1.15, 2, TISCHPLATZ); it(c - 0.5, b + Math.min(3.4, t - 1.4), 3, waren(Math.min(2.6, t - 0.4), BUCH, 2.6, HOLZD)); it(a + 0.65, b + 0.65, 0, PFLANZE); flach(a + 0.4, b + 2.4, c - 1.2, Math.min(d, b + 5), pick(TEPP));
    }
  }
  const buero = cell => { const [a, b, c, d] = cell.f, mx = (a + c) / 2; lim = [cell.x0, cell.z0, cell.x1, cell.z1]; if (c - a < 2.7 || d - b < 2.4) return; if (it(mx, b + 1.3, 0, TISCHPLATZ) && R() < 0.6) mensch(mx, b + 0.55, Math.PI / 2, 0x2f3b55); it(mx, Math.min(d - 0.5, b + 3.6), 2, stuhl(0x3a4a6a)); it(c - 0.5, b + Math.min(2.2, (d - b) / 2), 3, waren(Math.min(2.4, d - b - 0.3), [0x2f4f8f, 0x8a8f96, 0x3d4047, 0xb08a3a], 2.5, 0x8b9097)); it(a + 0.65, b + 0.65, 0, PFLANZE); };

  let boden = BODEN[typ] || 0xb89468;
  if (typ === 'wohnung') {
    dielen(); const Z = raster(x0, z0, x1, z1, 8, 8.4);
    if (Z.length === 1) {      // Einraumwohnung
      const [a, b, c, d] = [x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 2.7], w = c - a;
      it(a + 1.05, b + 2.1, 0, bett(pick(DECKE), false));
      if (w > 5.2) { const L = Math.min(4.2, w - 2.7); it(c - L / 2, b + 0.55, 0, [[-L / 2, -0.55, L / 2 - 1.2, 0.55, 1.5, 0xe6e2d6, 0x8d9299], [L / 2 - 1.1, -0.55, L / 2, 0.55, 3.0, 0xf4f4f2]]); }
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
      for (let z = chor + 1.8, r = 0; z < z1 - 3.2; z += 1.9, r++) for (const s of [-1, 1]) { const L = hw - T - 2.4; if (L < 1.6) continue; const x = s * (1.25 + L / 2); if (it(x, z, 2, bank(L, 0x7a5a3c)) && R() < 0.22) mensch(x + (R() - 0.5) * (L - 1), z, -Math.PI / 2); }
      mensch(0.9, z0 + Math.min(3.0, ID * 0.16) + 1.5, Math.PI / 2, 0x1c1c1f);
    } else {
      for (let z = z0 + 2.2, r = 0; z < z1 - 1; z += 2.2, r++) flach(x0, z, x1, Math.min(z1, z + 2.2), r % 2 ? 0x8a3030 : 0x6f2424); for (let z = z0 + 2.2; z < z1 - 1; z += 2.2) flach(x0, z - 0.08, x1, z + 0.08, 0xd9b84a, 0.035);
      it(0, z0 + 0.3, 0, [[-1.3, -0.3, 1.3, 0.3, 3.2, 0x1f8a8a, 0x2fb5a5]]); it(2.6, z0 + 1.1, 0, [[-0.6, -1.1, 0.6, -0.3, 2.2, HOLZD], [-0.6, -0.3, 0.6, 0.4, 1.5, HOLZD], [-0.6, 0.4, 0.6, 1.1, 0.8, HOLZD]]);
      it(Math.min(hw - 2, 4), z1 - 0.5, 2, waren(Math.min(3, IW / 3), [0x3d4047, 0x6b4a2e, 0xf1efe8], 1.4, HOLZ)); it(x0 + 0.5, z0 + ID * 0.5, 1, waren(Math.min(3, ID / 3), BUCH, 2.4, HOLZD));
      mensch(0, z0 + 2.6, -Math.PI / 2, 0xf1efe8); for (let k = 0; k < 4; k++) mensch(x0 + 1.5 + R() * (IW - 3), z0 + 4.4 + Math.floor(R() * Math.max(1, (ID - 8) / 2.2)) * 2.2 + 0.8, -Math.PI / 2);
    }
  } else if (typ === 'klinik' || typ === 'amt' || typ === 'polizei' || typ === 'hotel') {
    const foyer = Math.min(7, ID * 0.45), L = Math.min(6, IW - 3.4), tx = clamp(2.4 + L / 2, x0 + L / 2 + 0.3, x1 - L / 2 - 0.3), stoff = typ === 'klinik' ? 0xe9edf0 : typ === 'hotel' ? 0x5a2a2a : HOLZD;
    if (typ === 'hotel') flach(-1.2, z1 - foyer, 1.2, z1, 0xb08a3a, 0.035);
    if (L > 2 && it(tx, z1 - foyer + 1.7, 0, theke(L, stoff))) mensch(tx, z1 - foyer + 0.75, Math.PI / 2, typ === 'klinik' ? 0xf4f6f7 : typ === 'polizei' ? 0x1f3f7a : 0x2f3b55);
    for (let x = x0 + 0.6, k = 0; x < -2.2 && k < 5; x += 1.0, k++) { it(x, z1 - 0.6, 2, stuhl(typ === 'klinik' ? 0x4a8fb5 : 0x5a6a7a)); if (R() < 0.3) mensch(x, z1 - 0.6, -Math.PI / 2); }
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
  } else if (typ === 'lokal') {
    const bl = Math.min(8, ID - 4.6);
    if (bl > 2.4 && IW > 8) { it(x1 - 1.75, z0 + 0.9 + bl / 2, 3, theke(bl, HOLZD, 0x3a2a1e)); it(x1 - 0.42, z0 + 0.9 + bl / 2, 3, waren(bl, [0x2e8b57, 0xb5651d, 0xd9d2c4, 0x8a1f1f, 0xd9b84a], 2.3, HOLZD)); mensch(x1 - 1.0, z0 + 0.9 + bl / 2, Math.PI, 0xf1efe8); for (let z = z0 + 1.6; z < z0 + bl; z += 1.3) it(x1 - 2.9, z, 1, [[-0.32, -0.32, 0.32, 0.32, 1.05, 0x2d3138, 0x7d2f2f]]); }
    else { const L = Math.min(4, IW - 1); if (it(0, z0 + 1.6, 0, theke(L, HOLZD, 0x3a2a1e))) mensch(0, z0 + 0.7, Math.PI / 2, 0xf1efe8); }
    const rx = IW > 8 && bl > 2.4 ? x1 - 4.4 : x1 - 0.4, nx = Math.max(1, Math.floor((rx - x0 - 0.4) / 4.7)), sw = (rx - x0 - 0.4) / nx;
    for (let z = z0 + (IW > 8 && bl > 2.4 ? 2.3 : 5.0); z < z1 - 2.2; z += 4.7) for (let i = 0; i < nx; i++) rundtisch(x0 + 0.4 + sw * (i + 0.5), z, true);
    it(x0 + 0.65, z1 - 0.65, 0, PFLANZE);
  } else if (typ === 'laden' || typ === 'friseur') {
    const art = typ === 'friseur' ? 'friseur' : LADEN_ART[o.pk] || (IW * ID > 700 ? 'markt' : ['markt', 'kleider', 'vitrine', 'buch'][Math.floor(R() * 4)]);
    const kl = Math.min(3.6, IW / 2 - 2.2); if (kl > 1.6 && it(2.0 + kl / 2, z1 - 3.4, 0, theke(kl, art === 'apotheke' ? 0xf1efe8 : 0x3d4654, art === 'apotheke' ? 0x2e8b57 : 0xb9c0c8))) { mensch(2.0 + kl / 2, z1 - 4.4, Math.PI / 2, art === 'apotheke' ? 0xf4f6f7 : 0xb23a2e); it(2.0 + kl / 2 + 0.6, z1 - 3.4, 0, [[-0.3, -0.25, 0.3, 0.25, 0.4, 0x22262c, 0x2f4a6b, 1.6, false]]); }
    if (art === 'friseur') { for (let z = z0 + 1.6; z < z1 - 5; z += 2.6) { roh(x0, z - 0.9, x0 + 0.12, z + 0.9, 2.6, 0x9fd3e6, 0xcfeaf2); it(x0 + 0.55, z, 1, [[-0.9, -0.35, 0.9, 0.2, 1.3, WEISS, 0xd9d2c4]]); if (it(x0 + 1.9, z, 3, sessel(0x22262c)) && R() < 0.5) { mensch(x0 + 1.9, z, Math.PI); mensch(x0 + 3.0, z, Math.PI, 0x22262c); } } it(x1 - 0.5, z0 + ID * 0.35, 3, bank(Math.min(4, ID * 0.4), 0x5a6a7a)); it(x1 - 0.65, z1 - 0.65, 0, PFLANZE); }
    else if (art === 'vitrine') { for (let z = z0 + 1.6; z < z1 - 5.2; z += 3.6) for (let x = x0 + 1.5; x < x1 - 1.2; x += 3.6) it(x, z, 0, vitrine(pick(STEIN))); it(x0 + 0.5, z1 - 3.2, 1, waren(Math.min(3, ID / 3), STEIN.map(s => s[0]), 2.2, HOLZD)); }
    else {
      const farben = art === 'buch' ? BUCH : art === 'kleider' ? [0x2f3b55, 0x8a3b3b, 0xd9d2c4, 0x3d4047, 0x4a7a4a, 0xb5892e, 0xd96a9a] : art === 'apotheke' ? [0xf4f6f7, 0x2e8b57, 0xd9342b, 0xcfe0ea] : WARE, korpus = art === 'buch' ? HOLZD : art === 'apotheke' ? 0xe9edf0 : 0x6b6f76, zEnd = z1 - 5.4;
      it(0, z0 + 0.48, 0, waren(Math.max(1.5, IW - 0.4), farben, 2.6, korpus));
      for (let x = x0 + 0.48, k = 0; x < x1 - 0.3; x += 3.5, k++) { const rand = k === 0, za = z0 + (rand ? 1.1 : 2.9), L = zEnd - za; if (L < 1.6) break; if (L > 15) { it(x, za + L * 0.25 - 0.6, 1, waren(L / 2 - 1.2, farben, rand ? 2.6 : 2.0, korpus)); it(x, za + L * 0.75 + 0.6, 1, waren(L / 2 - 1.2, farben, rand ? 2.6 : 2.0, korpus)); } else it(x, za + L / 2, 1, waren(L, farben, rand ? 2.6 : 2.0, korpus)); }
      if (art === 'markt') for (let k = 0; k < 2; k++) mensch(x0 + 2.2 + Math.floor(R() * Math.max(1, (IW - 4) / 3.5)) * 3.5, z0 + 3 + R() * Math.max(1, ID - 10), R() < 0.5 ? 0 : Math.PI);
    }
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
  roh(-hw, -hd, hw, -hd + T, 3.0, wandF, WANDKRONE); roh(-hw, -hd, -hw + T, hd, 3.0, wandF, WANDKRONE); roh(hw - T, -hd, hw, hd, 3.0, wandF, WANDKRONE);
  roh(-hw, hd - T, -1.1, hd, 3.0, wandF, WANDKRONE); roh(1.1, hd - T, hw, hd, 3.0, wandF, WANDKRONE);
  return { K, npc, boden, typ };
}

/* ---------------- Betreten, Verlassen, Bewegen ---------------- */
const MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
export const Innen = { b: null, camH: 60, grp: null, K: null, leute: [], sperre: 0 };
const zuHaus = (o, X, Z) => { const dx = X - o.x, dz = Z - o.z; return [dx * o.cR - dz * o.sR, dx * o.sR + dz * o.cR]; };
const zuWelt = (o, x, z) => [o.x + x * o.cR + z * o.sR, o.z - x * o.sR + z * o.cR];

Innen._plan = plan;
Innen.betreten = function (o) {
  const P = plan(o), gb = new GeoB(), Y = 0.1, hw = o.Wc / 2, hd = o.Dc / 2;
  gb.flat(-hw, -hd, hw, hd, Y, C(P.boden));
  for (const k of P.K) { const c = C(k.col), s = [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6]; if (k.h <= 0.021) gb.flat(k.x0, k.z0, k.x1, k.z1, Y + k.y0, C(k.top)); else gb.box(k.x0, Y + k.y0, k.z0, k.x1, Y + k.y0 + k.h, k.z1, s, 1, C(k.top)); }
  const grp = new THREE.Group(), m = new THREE.Mesh(gb.build(), MAT); grp.add(m); grp.position.set(o.x, 0, o.z); grp.rotation.y = o.R; G.scene.add(grp);
  Innen.b = o; Innen.grp = grp; Innen.K = P.K.filter(k => k.solid && k.y0 < 1.2); Innen.camH = clamp((Math.hypot(o.Wc, o.Dc) * 0.92 + 7) / 0.536, 38, 96);
  Innen.leute = P.npc.map(n => { const [x, z] = zuWelt(o, n.x, n.z); const q = { x, z, h: n.h - o.R, vx: 0, vz: 0, sp: 0, ph: 0, state: 'walk', t: 0, dir: 1, ws: 0, c0: n.c0, c1: [0x15110e, 0x5a3a22, 0xc9a26a, 0x8b8b8b][Math.floor(hash(x * 9, z * 9) * 4)], c2: 0x2b3a4a, wait: 0, innen: true }; G.peds.push(q); return q; });
  gebZeigen(o, false); tafelZeigen(o, false);
  const p = G.player, [wx, wz] = zuWelt(o, 0, hd - 1.15); p.x = wx; p.z = wz; G.ev.say(hausName(o), 2.6);
};
Innen.verlassen = function (hinaus = true) {
  const o = Innen.b; if (!o) return; G.scene.remove(Innen.grp); Innen.grp.children[0].geometry.dispose();
  for (const q of Innen.leute) { const i = G.peds.indexOf(q); if (i >= 0) G.peds.splice(i, 1); }
  gebZeigen(o, true); tafelZeigen(o, true); Innen.b = null; Innen.grp = null; Innen.K = null; Innen.leute = []; Innen.sperre = 0.5;
  if (hinaus) { const p = G.player, [wx, wz] = zuWelt(o, 0, o.Dc / 2 + 0.95); p.x = wx; p.z = wz; }
};
/** Spieler im Haus: Wände und Möbel halten ihn auf, durch die Türöffnung geht es hinaus */
Innen.schritt = function (p) {
  const o = Innen.b; let [x, z] = zuHaus(o, p.x, p.z); const hw = o.Wc / 2, hd = o.Dc / 2, r = 0.42;
  if (Math.abs(x) > hw + 4 || Math.abs(z) > hd + 4) { Innen.verlassen(false); return; }      // Spieler wurde versetzt (Krankenhaus, Wache)
  for (let n = 0; n < 2; n++) for (const k of Innen.K) {
    const px = clamp(x, k.x0, k.x1), pz = clamp(z, k.z0, k.z1), dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); x = px + dx / d * r; z = pz + dz / d * r; }
    else { const a = x - k.x0, b = k.x1 - x, c = z - k.z0, e = k.z1 - z, m = Math.min(a, b, c, e); if (m === a) x = k.x0 - r; else if (m === b) x = k.x1 + r; else if (m === c) z = k.z0 - r; else z = k.z1 + r; }
  }
  if (z > hd - 0.3 && Math.abs(x) < 1.1) { Innen.verlassen(true); return; }
  x = clamp(x, -hw + 0.3, hw - 0.3); z = clamp(z, -hd + 0.3, hd + 0.2); const w = zuWelt(o, x, z); p.x = w[0]; p.z = w[1];
};
/** ein sicher erreichbarer Punkt tief im Haus (für Aufträge: dort liegt der Gegenstand) */
Innen.punkt = function (o) {
  const P = plan(o), S = P.K.filter(k => k.solid && k.y0 < 1.2), hw = o.Wc / 2, hd = o.Dc / 2, g = 0.5, nx = Math.ceil(o.Wc / g), nz = Math.ceil(o.Dc / g), frei = new Uint8Array(nx * nz), tief = new Int32Array(nx * nz).fill(-1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -hw + (i + 0.5) * g, z = -hd + (j + 0.5) * g; let ok = 1; for (const k of S) if (x > k.x0 - 0.55 && x < k.x1 + 0.55 && z > k.z0 - 0.55 && z < k.z1 + 0.55) { ok = 0; break; } frei[i * nz + j] = ok; }
  let si = Math.floor(hw / g), sj = Math.max(0, Math.floor((o.Dc - 1.4) / g)), best = [si, sj], qu = [[si, sj]]; tief[si * nz + sj] = 0;
  for (let h = 0; h < qu.length; h++) { const [i, j] = qu[h]; if (tief[i * nz + j] > tief[best[0] * nz + best[1]]) best = [i, j]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz || tief[u * nz + v] >= 0 || !frei[u * nz + v]) continue; tief[u * nz + v] = tief[i * nz + j] + 1; qu.push([u, v]); } }
  const w = zuWelt(o, -hw + (best[0] + 0.5) * g, -hd + (best[1] + 0.5) * g); return { x: w[0], z: w[1] };
};
/** Spieler draußen: wer in eine Tür hineinläuft, steht im Haus */
Innen.tuer = function (p, dt) {
  if (Innen.sperre > 0) { Innen.sperre -= dt; return; }
  if (p.sp < 1) return; const L = W.tuerenBei(p.x, p.z); if (!L) return;
  for (const o of L) { const [x, z] = zuHaus(o, p.x, p.z), hd = o.Dc / 2; if (Math.abs(x) > 0.95 || z < hd || z > hd + 0.85) continue; const vz = p.vx * o.sR + p.vz * o.cR; if (vz < -2.2) { Innen.betreten(o); return; } }
};
