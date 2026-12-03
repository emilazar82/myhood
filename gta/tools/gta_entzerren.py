#!/usr/bin/env python3
"""Nachbearbeitung von stadt.json: Gebäude, die ineinander stehen, entzerren.
Die Häuser sind gedrehte Rechtecke um die echten Grundrisse – bei L-Formen und Anbauten überlappen sie.
Regel: stark verschluckte Nebengebäude entfallen, sonst wird das kleinere Haus geschrumpft, bis es frei steht."""
import json, math, sys
import shapely.geometry as sg, shapely.affinity as sa
from shapely.strtree import STRtree
pfad = sys.argv[1]; d = json.load(open(pfad)); G = d['geb']
from shapely.ops import unary_union
def _r(x, z, w, d, r): return sa.translate(sa.rotate(sg.box(-w / 2, -d / 2, w / 2, d / 2), -math.degrees(r), origin=(0, 0)), x, z)
def rect(b, k=1.0):      # Umriss aus Hauptrechteck und Anbauten, um den Faktor k verkleinert
    c, s_ = math.cos(b['r']), math.sin(b['r']); L = [_r(b['x'], b['z'], b['w'] * k, b['d'] * k, b['r'])]
    for lx, lz, w, d in (t[:4] for t in b.get('p', [])): L.append(_r(b['x'] + (lx * c + lz * s_) * k, b['z'] + (-lx * s_ + lz * c) * k, w * k, d * k, b['r']))
    return unary_union(L) if len(L) > 1 else L[0]
wichtig = lambda b: bool(b.get('n') or b.get('pk'))
P = [rect(b) for b in G]; weg = set(); geschrumpft = 0
tree = STRtree(P); paare = []
for i, p in enumerate(P):
    for j in tree.query(p):
        j = int(j)
        if j <= i: continue
        a = p.intersection(P[j]).area
        if a > 1.5: paare.append((a, i, j))
paare.sort(reverse=True); vorher = len(paare)
for _, i, j in paare:
    if i in weg or j in weg: continue
    a = P[i].intersection(P[j]).area
    if a <= 1.5: continue
    kl, gr = (i, j) if P[i].area <= P[j].area else (j, i)
    if wichtig(G[kl]) and not wichtig(G[gr]): kl, gr = gr, kl          # das benannte Haus bleibt unangetastet
    ant = a / P[kl].area
    if ant > 0.5 and not wichtig(G[kl]): weg.add(kl); continue
    k = 1.0
    while k > 0.5:
        k -= 0.04; q = rect(G[kl], k)
        if q.intersection(P[gr]).area <= 1.0: break
    q = rect(G[kl], k)
    if q.intersection(P[gr]).area > 1.0:
        # Schrumpfen reicht nicht: vom Nachbarn wegschieben
        dx, dz = G[kl]['x'] - G[gr]['x'], G[kl]['z'] - G[gr]['z']; l = math.hypot(dx, dz) or 1
        for s in range(1, 16):
            q2 = sa.translate(q, dx / l * s, dz / l * s)
            if q2.intersection(P[gr]).area <= 1.0: G[kl]['x'] = round(G[kl]['x'] + dx / l * s, 1); G[kl]['z'] = round(G[kl]['z'] + dz / l * s, 1); break
        else:
            if not wichtig(G[kl]): weg.add(kl); continue
    G[kl]['w'] = round(G[kl]['w'] * k, 1); G[kl]['d'] = round(G[kl]['d'] * k, 1)
    if G[kl].get('p'): G[kl]['p'] = [[round(v * k, 1) for v in t[:4]] + t[4:] for t in G[kl]['p']]
    P[kl] = rect(G[kl]); geschrumpft += 1
d['geb'] = [b for i, b in enumerate(G) if i not in weg]
P2 = [rect(b) for b in d['geb']]; t2 = STRtree(P2); rest = sum(1 for i, p in enumerate(P2) for j in t2.query(p) if int(j) > i and p.intersection(P2[int(j)]).area > 1.5)
json.dump(d, open(pfad, 'w'), ensure_ascii=False, separators=(',', ':'))
print(f'Überlappende Paare vorher {vorher}, entfernt {len(weg)}, geschrumpft {geschrumpft}, Rest {rest}, Gebäude {len(d["geb"])}')
