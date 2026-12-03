/* Automodelle für die Ansicht von hinten/aus Augenhöhe. bauAuto(spec, farbe, stil) liefert eine Gruppe: Nase zeigt nach +x, Räder stehen auf y = 0.
   stil: 'kantig' (wenige Flächen, wie frühe 3D-Spiele), 'rund' (gerundete Karosserie mit Radhäusern, Säulen, Spiegeln), 'comic' (wie rund, aber überzeichnet mit Kontur) */
export function bauAuto(THREE, spec, farbe = 0x39424e, stil = 'rund') {
  const g = new THREE.Group(), comic = stil === 'comic', kantig = stil === 'kantig';
  const L = spec.L, W = spec.Wd, kind = spec.kind || 'hatch', rR = (comic ? 0.4 : 0.34) * (kind === 'suv' ? 1.15 : 1), hB = kind === 'suv' ? 1.05 : 0.86, hD = (kind === 'suv' ? 1.78 : kind === 'sport' ? 1.22 : 1.46) * (comic ? 1.08 : 1), sill = rR * 0.72;
  const xv = L / 2, xh = -L / 2, achsV = xv - L * 0.185, achsH = xh + L * 0.2;
  const M = (c, o = {}) => comic ? new THREE.MeshToonMaterial({ color: c, ...(o.emissive ? { emissive: o.emissive } : {}) }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.25, ...o });
  const lack = M(farbe, { roughness: 0.32, metalness: 0.45 }), glas = M(0x10161d, { roughness: 0.12, metalness: 0.6 }), schwarz = M(0x15171a, { roughness: 0.85, metalness: 0 }), chrom = M(0xc9ced4, { roughness: 0.25, metalness: 0.8 }), gummi = M(0x0f1012, { roughness: 0.95, metalness: 0 });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
  const quer = (sh, breite, m, bevel = 0) => { const geo = new THREE.ExtrudeGeometry(sh, { depth: breite - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 }); geo.translate(0, 0, -(breite - 2 * bevel) / 2); return add(geo, m); };

  // ---- Unterbau: Seitenlinie von Stoßstange zu Stoßstange, bei 'rund' mit Radhäusern ----
  const s = new THREE.Shape(), nase = kind === 'sport' ? 0.62 : 0.74;
  s.moveTo(xh + 0.05, sill);
  if (kantig) { s.lineTo(xv - 0.05, sill); }
  else { s.lineTo(achsH - rR * 1.18, sill); s.absarc(achsH, rR * 0.92, rR * 1.18, Math.PI, 0, true); s.lineTo(achsV - rR * 1.18, sill); s.absarc(achsV, rR * 0.92, rR * 1.18, Math.PI, 0, true); s.lineTo(xv - 0.12, sill); }
  if (kantig) { s.lineTo(xv, hB * nase); s.lineTo(xv - L * 0.2, hB); s.lineTo(xh, hB); s.lineTo(xh + 0.05, sill); }
  else { s.quadraticCurveTo(xv + 0.02, sill + 0.05, xv, hB * 0.55); s.quadraticCurveTo(xv - 0.02, hB * nase, xv - L * 0.1, hB * (nase + 0.1)); s.quadraticCurveTo(xv - L * 0.2, hB, xv - L * 0.27, hB); s.lineTo(xh + 0.2, hB); s.quadraticCurveTo(xh - 0.02, hB, xh, hB * 0.6); s.quadraticCurveTo(xh, sill, xh + 0.05, sill); }
  quer(s, W, lack, kantig ? 0 : 0.07);

  // ---- Fahrgastzelle: Glas als Körper, Dach und Säulen in Wagenfarbe ----
  const kombi = kind === 'hatch' || kind === 'suv', xa = xv - L * 0.3, xdV = xa - (hD - hB) * (kind === 'sport' ? 1.5 : 0.95), xdH = kombi ? xh + L * 0.06 : xh + L * 0.26, xe = kombi ? xh + L * 0.01 : xh + L * 0.12, Wk = W * (kantig ? 0.9 : 0.86);
  const k = new THREE.Shape(); k.moveTo(xa, hB - 0.02); k.lineTo(xdV, hD - 0.07); k.lineTo(xdH, hD - 0.07); k.lineTo(xe, hB - 0.02); k.lineTo(xa, hB - 0.02); quer(k, Wk, glas, kantig ? 0 : 0.05);
  const d = new THREE.Shape(); d.moveTo(xdV + 0.04, hD - 0.08); d.lineTo(xdV - 0.05, hD); d.lineTo(xdH + 0.05, hD); d.lineTo(xdH - 0.04, hD - 0.08); d.lineTo(xdV + 0.04, hD - 0.08); quer(d, Wk + 0.02, lack, kantig ? 0 : 0.03);
  if (!kantig) {
    const saeule = (x0, y0, x1, y1, dick) => { const p = new THREE.Shape(), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1, ox = nx / l * dick / 2, oy = ny / l * dick / 2; p.moveTo(x0 - ox, y0 - oy); p.lineTo(x0 + ox, y0 + oy); p.lineTo(x1 + ox, y1 + oy); p.lineTo(x1 - ox, y1 - oy); p.closePath();
      for (const sgn of [-1, 1]) { const geo = new THREE.ExtrudeGeometry(p, { depth: 0.06, bevelEnabled: false }); geo.translate(0, 0, sgn * (Wk / 2 + 0.0) - 0.03); add(geo, lack); } };
    saeule(xa, hB, xdV, hD - 0.05, 0.1); saeule(xe, hB, xdH, hD - 0.05, 0.13); const xm = (xa + xe) / 2 + L * 0.02; saeule(xm, hB, xm - 0.03, hD - 0.05, 0.1); if (kombi) { const xc = xe + (xm - xe) * 0.42; saeule(xc, hB, xc + 0.02, hD - 0.05, 0.09); }
    for (const sgn of [-1, 1]) { add(new THREE.BoxGeometry(0.18, 0.12, 0.2), lack, xa - 0.12, hB + 0.1, sgn * (W / 2 + 0.06)); add(new THREE.BoxGeometry(L * 0.5, 0.03, 0.02), schwarz, (xa + xe) / 2, hB * 0.62, sgn * (W / 2 + 0.005)); }      // Spiegel, Stoßleiste
  }

  // ---- Räder ----
  const seg = kantig ? 8 : 18, rad = new THREE.CylinderGeometry(rR, rR, 0.24, seg).rotateX(Math.PI / 2), felge = new THREE.CylinderGeometry(rR * 0.6, rR * 0.6, 0.25, kantig ? 6 : 12).rotateX(Math.PI / 2);
  g.userData.raeder = []; for (const x of [achsV, achsH]) for (const sgn of [-1, 1]) { const r = add(rad, gummi, x, rR, sgn * (W / 2 - 0.1)); add(felge, chrom, x, rR, sgn * (W / 2 - 0.09)); g.userData.raeder.push(r); }

  // ---- Stoßfänger, Leuchten, Kennzeichen, Kühlergrill ----
  const e = kantig ? 0 : 0.075, X = xv + e, Xh = xh - e;      // die Rundung trägt ringsum etwas auf
  add(new THREE.BoxGeometry(0.16, 0.2, W * 0.98), schwarz, X - 0.05, sill + 0.14, 0); add(new THREE.BoxGeometry(0.16, 0.2, W * 0.98), schwarz, Xh + 0.05, sill + 0.14, 0);
  const licht = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.9, roughness: 0.2 }), rueck = new THREE.MeshStandardMaterial({ color: 0xd01818, emissive: 0xb00a0a, emissiveIntensity: 0.9, roughness: 0.3 }), blink = new THREE.MeshStandardMaterial({ color: 0xf2a020, emissive: 0x7a4a00, roughness: 0.3 });
  for (const sgn of [-1, 1]) { add(new THREE.BoxGeometry(0.1, 0.15, W * 0.2), licht, X - 0.04, hB * 0.7, sgn * W * 0.33); add(new THREE.BoxGeometry(0.1, 0.22, W * 0.17), rueck, Xh + 0.04, hB * 0.74, sgn * W * 0.36); if (!kantig) { add(new THREE.BoxGeometry(0.1, 0.07, W * 0.07), blink, X - 0.045, hB * 0.7, sgn * W * 0.465); add(new THREE.BoxGeometry(0.1, 0.07, W * 0.17), blink, Xh + 0.04, hB * 0.58, sgn * W * 0.36); } }
  add(new THREE.BoxGeometry(0.08, 0.16, W * 0.4), schwarz, X - 0.035, hB * 0.7, 0); const schild = new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.5 }); add(new THREE.BoxGeometry(0.03, 0.11, 0.52), schild, X + 0.035, sill + 0.14, 0); add(new THREE.BoxGeometry(0.03, 0.11, 0.52), schild, Xh - 0.01, hB * 0.6, 0);
  if (!kantig) add(new THREE.BoxGeometry(0.04, 0.05, W * 0.5), chrom, Xh + 0.015, hB * 0.86, 0);
  if (kind === 'taxi') add(new THREE.BoxGeometry(0.3, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: 0xfff2a0, emissive: 0x8a7a20 }), (xdV + xdH) / 2, hD + 0.07, 0);

  // ---- Comic: schwarze Kontur ----
  if (comic) { const kontur = new THREE.MeshBasicMaterial({ color: 0x0c0c0e, side: THREE.BackSide }); for (const q of g.children.slice(0, 3)) { const o = new THREE.Mesh(q.geometry, kontur); o.scale.setScalar(1.035); o.position.y = -0.01; g.add(o); } }
  return g;
}
