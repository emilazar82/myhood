# myhood im GTA1-Stil: macht aus den Rohdaten (gta_roh.py) eine flache, skalierte Stadt fuer den Draufsicht-Motor.
# Aufruf: python3 gta_stadt.py <ziel.json> [x0 x1 z0 z1]   (Ausschnitt in echten Metern, Standard = Oberstein um den Marktplatz)
import sys, json, math, pickle, random
import numpy as np
import mapbox_earcut as earcut
import shapely, shapely.geometry as sg, shapely.affinity as sa
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

OUT = sys.argv[1]; X0, X1, Z0, Z1 = [float(v) for v in sys.argv[2:6]] if len(sys.argv) > 5 else (-650, 550, -750, 250)
SC = 1.8      # Massstab: Strassen brauchen in der Draufsicht mehr Platz als in echt, also waechst die ganze Stadt mit
R = pickle.load(open('/home/claude/gta/daten/roh.pkl', 'rb')); rnd = random.Random(1405)
gx = lambda x: (x - X0) * SC; gz = lambda z: (z - Z0) * SC; SX, SZ = (X1 - X0) * SC, (Z1 - Z0) * SC
drin = lambda x, z, m=0: X0 - m <= x <= X1 + m and Z0 - m <= z <= Z1 + m
BOX = sg.box(0, 0, SX, SZ)
BREITE = {'primary': 15, 'primary_link': 9.5, 'secondary': 14, 'tertiary': 12, 'unclassified': 11, 'residential': 11, 'living_street': 8.5, 'service': 7, 'pedestrian': 9, 'track': 5, 'footway': 3.4, 'path': 3.2, 'steps': 3.2, 'cycleway': 3.4}
AUTO = {'primary', 'primary_link', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service'}

# ---- Strassennetz: OSM-Knoten -> Graph, Ketten vereinfachen -----------------------------------------------------
pos = {}; kanten = {}      # (a, b) -> Eigenschaften
for r in R['roads']:
    if r['k'] not in BREITE or len(r['ids']) != len(r['p']): continue
    for (a, pa), (b, pb) in zip(zip(r['ids'], r['p']), zip(r['ids'][1:], r['p'][1:])):
        if a == b or not (drin(*pa) and drin(*pb)): continue
        pos[a] = pa; pos[b] = pb; k = (a, b) if a < b else (b, a)
        if k in kanten: continue
        kanten[k] = {'k': r['k'], 'n': r['n'], 'ow': (1 if a < b else -1) if r.get('ow') else 0, 'st': r.get('st', ''), 'kv': r.get('kv', 0)}
nach = {}
for (a, b), e in kanten.items(): nach.setdefault(a, []).append(b); nach.setdefault(b, []).append(a)
sig = lambda a, b: (lambda e: (e['k'], e['n'], bool(e['ow']), e['st'], e['kv']))(kanten[(a, b) if a < b else (b, a)])
def fest(n): return len(nach[n]) != 2 or sig(n, nach[n][0]) != sig(n, nach[n][1])
def dp(pts, tol):
    if len(pts) < 3: return list(range(len(pts)))
    keep = [0, len(pts) - 1]; st = [(0, len(pts) - 1)]
    while st:
        i, j = st.pop(); ax, az = pts[i]; bx, bz = pts[j]; dx, dz = bx - ax, bz - az; l = math.hypot(dx, dz) or 1e-9; md, mk = 0, -1
        for k in range(i + 1, j):
            d = abs((pts[k][0] - ax) * dz - (pts[k][1] - az) * dx) / l
            if d > md: md, mk = d, k
        if md > tol: keep.append(mk); st += [(i, mk), (mk, j)]
    return sorted(keep)
N = []; nid = {}; E = []; done = set()
def knoten(o):
    if o not in nid: nid[o] = len(N); N.append([round(gx(pos[o][0]), 1), round(gz(pos[o][1]), 1)])
    return nid[o]
def kette(a, b):
    ch = [a, b]
    while not fest(ch[-1]) and ch[-1] != a:
        nx = [n for n in nach[ch[-1]] if n != ch[-2]]
        if not nx: break
        ch.append(nx[0])
    return ch
for a in list(nach):
    if not fest(a): continue
    for b in nach[a]:
        if (a, b) in done: continue
        ch = kette(a, b)
        for i in range(len(ch) - 1): done.add((ch[i], ch[i + 1])); done.add((ch[i + 1], ch[i]))
        e = kanten[(a, b) if a < b else (b, a)]; ow = 0 if not e['ow'] else (1 if (e['ow'] > 0) == (a < b) else -1)
        idx = dp([pos[c] for c in ch], 1.1 if not e['kv'] else 0.6)
        # lange Stuecke unterteilen, damit Ampeln/Parkplaetze/Passanten genug Knoten haben
        for i, j in zip(idx, idx[1:]):
            A, B = knoten(ch[i]), knoten(ch[j])
            if A != B: E.append([A, B, e['k'], BREITE[e['k']], e['n'], ow, e['st'], e['kv']])
for a in nach:      # reine Ringe ohne festen Knoten (z. B. Kreisverkehr-Inseln)
    if not fest(a) and not any((a, b) in done for b in nach[a]):
        ch = kette(a, nach[a][0]); e = kanten[(ch[0], ch[1]) if ch[0] < ch[1] else (ch[1], ch[0])]; ow = 0 if not e['ow'] else (1 if (e['ow'] > 0) == (ch[0] < ch[1]) else -1)
        for i in range(len(ch) - 1): done.add((ch[i], ch[i + 1])); done.add((ch[i + 1], ch[i]))
        idx = dp([pos[c] for c in ch], 0.6)
        for i, j in zip(idx, idx[1:]):
            A, B = knoten(ch[i]), knoten(ch[j])
            if A != B: E.append([A, B, e['k'], BREITE[e['k']], e['n'], ow, e['st'], e['kv']])
print('Knoten', len(N), 'Kanten', len(E), 'davon Autostrassen', sum(1 for e in E if e[2] in AUTO))
L = [sg.LineString([N[e[0]], N[e[1]]]) for e in E]
def puffer(arten, extra=0): return unary_union([l.buffer(e[3] / 2 + extra, quad_segs=5, cap_style='round') for l, e in zip(L, E) if e[2] in arten] or [sg.Polygon()]).intersection(BOX)
ASPH = puffer(AUTO); HAUPT = {'primary', 'primary_link', 'secondary', 'tertiary'}; GEH = puffer(AUTO & HAUPT, 2.0).union(puffer(AUTO - HAUPT, 0.8)).difference(ASPH); ZONE = puffer({'pedestrian'}).difference(ASPH); WEG = puffer({'footway', 'path', 'steps', 'cycleway', 'track'}).difference(ASPH.union(ZONE).union(GEH))
KORR = puffer(AUTO | {'pedestrian'}, 2.0); KP = prep(KORR); AP = prep(ASPH.union(ZONE))
autolinien = [l for l, e in zip(L, E) if e[2] in AUTO or e[2] == 'pedestrian']; baum = STRtree(autolinien)

def dreiecke(geom):
    out = []
    for p in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
        if p.geom_type != 'Polygon' or p.area < 0.5: continue
        p = p.simplify(0.25); ringe = [np.array(p.exterior.coords[:-1])] + [np.array(i.coords[:-1]) for i in p.interiors if len(i.coords) > 3]
        if len(ringe[0]) < 3: continue
        v = np.vstack(ringe).astype(np.float64); ix = earcut.triangulate_float64(v, np.cumsum([len(r) for r in ringe]).astype(np.uint32)).reshape(-1, 3)
        for a, b, c in ix:
            A, B, C = v[a], v[b], v[c]
            if (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) < 0: B, C = C, B
            out += [round(float(A[0]), 1), round(float(A[1]), 1), round(float(B[0]), 1), round(float(B[1]), 1), round(float(C[0]), 1), round(float(C[1]), 1)]
    return out

# ---- Flaechen -------------------------------------------------------------------------------------------------------
FL = {'forest': [], 'green': [], 'water': [], 'plaza': [], 'bach': [], 'acker': [], 'gewerbe': [], 'bruch': [], 'garten': [], 'hof': [], 'siedlung': []}; ACKER = [[], []]
for art, pts in R['areas']:
    p = [(gx(x), gz(z)) for x, z in pts]
    if art == 'river': g = sg.LineString(p).buffer(7 * SC, cap_style='flat'); art = 'water'
    elif art == 'bach': g = sg.LineString(p).buffer(1.3 * SC, cap_style='flat')
    else:
        if len(p) < 3: continue
        g = sg.Polygon(p).buffer(0)
    g = g.intersection(BOX)
    if not g.is_empty:
        FL[art].append(g)
        if art == 'acker': ACKER[len(FL[art]) % 2].append(g)
FL = {k: unary_union(v) if v else sg.Polygon() for k, v in FL.items()}
FL['forest'] = FL['forest'].difference(FL['water']); FL['green'] = FL['green'].difference(FL['water']).difference(FL['forest'])

# ---- Gebaeude: echte Masse als gedrehtes Rechteck, skaliert; wo die breiteren Strassen im Weg sind, ruecken und schrumpfen sie ----------
def rechteck(c, w, d, rot): return sa.translate(sa.rotate(sg.box(-w / 2, -d / 2, w / 2, d / 2), -math.degrees(rot), origin=(0, 0)), c[0], c[1])
from PIL import Image as _Im, ImageDraw as _ID
def _gr_rechteck(m):
    """groesstes achsparalleles Rechteck aus True-Zellen: (Flaeche, i0, j0, i1, j1) oder None"""
    ny, nx = m.shape; h = np.zeros(nx, int); best = None
    for j in range(ny):
        h = np.where(m[j], h + 1, 0); st = []; hl = h.tolist() + [0]
        for i, v in enumerate(hl):
            start = i
            while st and st[-1][1] >= v:
                si, sh = st.pop(); a = sh * (i - si)
                if a and (best is None or a > best[0]): best = (a, si, j - sh + 1, i, j + 1)
                start = si
            st.append((start, v))
    return best
def zerlege(u, rot, zelle=0.9, maxn=5):
    """echten Grundriss in bis zu maxn Rechtecke im Hauptachsenrahmen zerlegen (L-, U-, T-Formen, Anbauten)"""
    c = u.centroid; v = sa.rotate(u, math.degrees(rot), origin=(c.x, c.y)); x0, y0, x1, y1 = v.bounds
    nx, ny = max(2, int(round((x1 - x0) / zelle))), max(2, int(round((y1 - y0) / zelle)))
    if nx * ny > 250000: return None
    zx, zy = (x1 - x0) / nx, (y1 - y0) / ny; K = 4; img = _Im.new('L', (nx * K, ny * K), 0); dr = _ID.Draw(img)
    for p in (v.geoms if v.geom_type == 'MultiPolygon' else [v]):
        dr.polygon([((x - x0) / zx * K, (y - y0) / zy * K) for x, y in p.exterior.coords], fill=255)
        for r in p.interiors: dr.polygon([((x - x0) / zx * K, (y - y0) / zy * K) for x, y in r.coords], fill=0)
    m = np.asarray(img.resize((nx, ny), _Im.BOX)) > 140; tot = int(m.sum())
    if tot < 4: return None
    out = []; rest = m.copy()
    for _ in range(maxn):
        r = _gr_rechteck(rest)
        if r is None: break
        a, i0, j0, i1, j1 = r
        if out and (a < max(6, 0.045 * tot) or min((i1 - i0) * zx, (j1 - j0) * zy) < 2.6): break
        out.append((x0 + (i0 + i1) / 2 * zx - c.x, y0 + (j0 + j1) / 2 * zy - c.y, (i1 - i0) * zx, (j1 - j0) * zy)); rest[j0:j1, i0:i1] = False
        if rest.sum() < 0.06 * tot: break
    if not out or out[0][2] * out[0][3] < 0.3 * tot * zx * zy: return None
    return (c.x, c.y), out      # Rechtecke (lx, lz, w, d) im gedrehten Rahmen um den Schwerpunkt
def dachform(ctr, w, d, rot, rf):
    """Dachform eines Rechtecks aus den vermessenen Dachflaechen (LoD2), die ueber ihm liegen.
    Ergebnis [Art, Achse, Hoehe, Walm, Gauben]: Art 0 flach, 1 Sattel, 2 Walm, 3 Pult, 4 Zelt, 5 Krueppelwalm, 6 Mansard-Sattel, 7 Mansard-Walm;
    Achse = Firstrichtung (0 entlang w, 1 entlang d), beim Pultdach die Seite der Traufe (0 +w, 1 -w, 2 +d, 3 -d); Hoehe = Traufe bis First in Metern;
    Walm = Laenge eines Walms / Firstlaenge; Gauben = Orte der Gauben und Zwerchgiebel im Rahmen des Rechtecks"""
    rp = rechteck(ctr, w, d, rot); cr, sr = math.cos(rot), math.sin(rot); FL_ = []; F = 0.0; zs = []
    for P in rf:
        if len(P) < 3: continue
        X = [gx(float(v)) for v in P[:, 0]]; Zp = [gz(float(v)) for v in P[:, 1]]; Y = [float(v) * SC for v in P[:, 2]]; n = len(X)
        nx = ny = nz = 0.0
        for i in range(n):
            j = (i + 1) % n; nx += (Y[i] - Y[j]) * (Zp[i] + Zp[j]); ny += (Zp[i] - Zp[j]) * (X[i] + X[j]); nz += (X[i] - X[j]) * (Y[i] + Y[j])
        if ny < 0: nx, ny, nz = -nx, -ny, -nz
        ln = math.sqrt(nx * nx + ny * ny + nz * nz)
        if ln < 1e-6 or ny / ln < 0.2: continue          # senkrechte Flaechen (Gauben-Wangen) zaehlen nicht
        try: q = sg.Polygon(list(zip(X, Zp))).buffer(0).intersection(rp)
        except Exception: continue
        a = q.area
        if a < 0.4 * SC * SC: continue
        steil = math.hypot(nx, nz) / ny
        if steil < 0.13: F += a; continue
        cx_, cz_, cy_ = sum(X) / n, sum(Zp) / n, sum(Y) / n
        for g_ in ([q] if q.geom_type == 'Polygon' else [h_ for h_ in getattr(q, 'geoms', []) if h_.geom_type == 'Polygon']):
            for x_, z_ in g_.exterior.coords: zs.append((cy_ - (nx * (x_ - cx_) + nz * (z_ - cz_)) / ny, a))
        qc = q.centroid; ox, oz = qc.x - ctr[0], qc.y - ctr[1]
        FL_.append((a, nx * cr - nz * sr, nx * sr + nz * cr, ox * cr - oz * sr, ox * sr + oz * cr, steil))      # Flaeche, Neigungsrichtung und Ort im Rahmen des Rechtecks
    S = sum(f[0] for f in FL_)
    if S + F < 0.25 * rp.area: return None
    if S < 0.4 * (S + F) or not zs: return [0, 0, 0, 0]
    ys = sorted(v for v, _ in zs); hoch = (ys[int(len(ys) * 0.97)] - ys[int(len(ys) * 0.03)]) / SC
    if hoch < 0.7: return [0, 0, 0, 0]
    hoch = round(hoch, 1)
    Xs = sum(f[0] for f in FL_ if abs(f[1]) >= abs(f[2])); Zs = S - Xs; quer_x = Xs >= Zs          # Hauptflaechen neigen sich entlang x -> First entlang z
    haupt = [f for f in FL_ if (abs(f[1]) >= abs(f[2])) == quer_x]; neben = [f for f in FL_ if (abs(f[1]) >= abs(f[2])) != quer_x]
    plus = sum(f[0] for f in haupt if (f[1] if quer_x else f[2]) > 0); minus = sum(f[0] for f in haupt) - plus; bal = min(plus, minus) / max(plus, minus, 1e-9)
    lang = (d if quer_x else w); walm = 0.0; gauben = []
    for f in neben:          # Walmflaechen sitzen an den Enden und neigen sich nach aussen; alles andere sind Gauben und Zwerchgiebel
        nr = f[2] if quer_x else f[1]; u = (f[4] if quer_x else f[3]) / (lang / 2)
        if abs(u) > 0.42 and (u > 0) == (nr > 0): walm += f[0]
        elif f[0] > 1.2 * SC * SC: gauben.append((f[3], f[4], f[0]))
    m = walm / S; gs = []
    for x_, z_, a_ in sorted(gauben, key=lambda t: -t[2]):          # benachbarte Flaechen gehoeren zur selben Gaube
        if all(math.hypot(x_ - p[0], z_ - p[1]) > 2.2 * SC for p in gs): gs.append([round(x_, 1), round(z_, 1)])
    gs = gs[:5]
    steilA = sum(f[0] for f in haupt if f[5] > 1.35); mans = 0.1 < steilA / max(1e-9, sum(f[0] for f in haupt)) < 0.62 and any(f[5] < 1.0 and f[0] > 2 * SC * SC for f in haupt)
    if bal < 0.22 and m < 0.3 and len(neben) * 0 == 0 and sum(f[0] for f in neben) < 0.3 * S: return [3, (0 if plus > minus else 1) if quer_x else (2 if plus > minus else 3), hoch, 0]
    achse = 1 if quer_x else 0
    if m > 0.36 and max(w, d) / min(w, d) < 1.5: return [4, achse, hoch, 0.5]
    if m >= 0.1: return [7 if mans else 2, achse, hoch, round(min(0.45, m), 2)] + ([gs] if gs else [])
    if m >= 0.025: return [5, achse, hoch, round(m, 2)] + ([gs] if gs else [])
    return [6 if mans else 1, achse, hoch, 0] + ([gs] if gs else [])
def zone_von(p):
    for k, n in (('hof', 'h'), ('gewerbe', 'g'), ('siedlung', 's')):
        if ZONEN[k].contains(p): return n
    return ''
ZONEN = {k: prep(FL[k].buffer(12 if k == 'hof' else 0)) for k in ('hof', 'gewerbe', 'siedlung')}
G = []; weg = 0; kleiner = 0; mehrteilig = 0
for polys, b in R['geb']:
    if not drin(b['x'], b['z'], -2): continue
    ps = [sg.Polygon([(gx(x), gz(z)) for x, z in q]).buffer(0) for q in polys if len(q) >= 3 and abs(q[0][0] - b['x']) < 80 and abs(q[0][1] - b['z']) < 80]
    ps = [p for p in ps if not p.is_empty]
    if not ps: continue
    u = unary_union(ps); mr = u.minimum_rotated_rectangle
    if mr.geom_type != 'Polygon' or u.area < 12: continue
    c = list(mr.exterior.coords); e1 = (c[1][0] - c[0][0], c[1][1] - c[0][1]); e2 = (c[2][0] - c[1][0], c[2][1] - c[1][1]); w = math.hypot(*e1); d = math.hypot(*e2)
    rot = math.atan2(-e1[1], e1[0]); fuell = u.area / (w * d) if w * d > 0 else 1; teile = []
    z = zerlege(u, rot) if fuell < 0.9 else None
    if z:
        (ux, uz), rs = z; cr, sr = math.cos(rot), math.sin(rot); l0 = rs[0]
        ctr = [ux + l0[0] * cr + l0[1] * sr, uz - l0[0] * sr + l0[1] * cr]; w, d = l0[2], l0[3]
        teile = [[r[0] - l0[0], r[1] - l0[1], r[2], r[3]] for r in rs[1:]]
    else:
        k = math.sqrt(fuell); k = max(k, 0.72); w *= k; d *= k; ctr = [mr.centroid.x, mr.centroid.y]
    rf = b.get('rf') or []; cr0, sr0 = math.cos(rot), math.sin(rot)
    DX = [dachform(ctr, w, d, rot, rf)] + [dachform((ctr[0] + lx * cr0 + lz * sr0, ctr[1] - lx * sr0 + lz * cr0), tw, td, rot, rf) for lx, lz, tw, td in teile]
    if DX[0] is None: DX[0] = next((v for v in DX[1:] if v), None)
    DX = [v if v is not None else (DX[0][:4] if DX[0] else None) for v in DX]
    def form(ctr, s):
        cr, sr = math.cos(rot), math.sin(rot); L_ = [rechteck(ctr, w * s, d * s, rot)]
        for lx, lz, tw, td in teile: L_.append(rechteck((ctr[0] + (lx * cr + lz * sr) * s, ctr[1] + (-lx * sr + lz * cr) * s), tw * s, td * s, rot))
        return unary_union(L_) if len(L_) > 1 else L_[0]
    s = 1.0; rc = form(ctr, s)
    for _ in range(7):      # erst von der Strasse wegruecken
        if not KP.intersects(rc): break
        l = autolinien[int(baum.nearest(sg.Point(ctr)))]; q = l.interpolate(l.project(sg.Point(ctr))); dx, dz = ctr[0] - q.x, ctr[1] - q.y; dl = math.hypot(dx, dz) or 1
        ctr = [ctr[0] + dx / dl * 1.2, ctr[1] + dz / dl * 1.2]; rc = form(ctr, s)
    while KP.intersects(rc) and s > 0.5: s -= 0.07; rc = form(ctr, s)
    if AP.intersects(rc): weg += 1; continue
    if s < 1: kleiner += 1
    if min(w, d) * s < 3.2: continue
    flach = 1 if (b.get('df', 0) >= 0.6 or b.get('dh', 9) < 1.2) else 0
    g = {'x': round(ctr[0], 1), 'z': round(ctr[1], 1), 'w': round(w * s, 1), 'd': round(d * s, 1), 'r': round(rot, 3), 'h': round(max(4.2, b['h'] * 1.25), 1), 'f': b.get('f', ''), 'a': b.get('a', '')}
    for v in DX:
        if v and len(v) > 4: v[4] = [[round(p[0] * s, 1), round(p[1] * s, 1)] for p in v[4]]
    if DX[0] is not None:
        flach = 1 if DX[0][0] == 0 else 0; g['dx'] = DX[0]
    if b.get('dc') and not flach: g['dc'] = '%02x%02x%02x' % tuple(b['dc'])
    if teile: g['p'] = [[round(v * s, 1) for v in t_] + ([DX[i + 1]] if DX[i + 1] is not None else []) for i, t_ in enumerate(teile)]; mehrteilig += 1
    if flach: g['df'] = 1
    elif (DX[0][1] == 1 if DX[0] is not None and DX[0][0] in (1, 2, 4, 5, 6, 7) else abs(math.cos(b.get('dr', 0) + rot)) < 0.7071): g['g'] = 1      # First laeuft quer zur w-Achse
    zo = zone_von(sg.Point(ctr))
    if zo: g['u'] = zo
    g['_rc'] = rc; G.append(g)
print('mehrteilige Gebaeude', mehrteilig, 'Teile', sum(len(g.get('p', [])) for g in G), 'flach', sum(g.get('df', 0) for g in G))
from collections import Counter as _C
print('Dachformen Hauptteil', sorted(_C((g['dx'][0] if 'dx' in g else -1) for g in G).items()), 'Teile', sorted(_C((t[4][0] if len(t) > 4 else -1) for g in G for t in g.get('p', [])).items()))
print('Gebaeude', len(G), 'verkleinert', kleiner, 'weggelassen (auf der Fahrbahn)', weg)
GU = unary_union([rechteck((g['x'], g['z']), g['w'] + 1, g['d'] + 1, g['r']) for g in G]); GP = prep(GU)

# ---- Orte, Baeume, Zebrastreifen, Bahn ------------------------------------------------------------------------------
P = [{'n': p['n'], 'k': p['k'], 'x': round(gx(p['x']), 1), 'z': round(gz(p['z']), 1), 'big': p.get('big', 0), 'r': p.get('r', '')} for p in R['pois'] if drin(p['x'], p['z'], -3)]
GR0 = [rechteck((g['x'], g['z']), g['w'], g['d'], g['r']) for g in G]; gbaum0 = STRtree(GR0)
for g in G:      # Namen von Orten auf das Gebaeude uebertragen, in dem sie liegen
    rc = rechteck((g['x'], g['z']), g['w'] + 4, g['d'] + 4, g['r'])
    for p in P:
        if rc.contains(sg.Point(p['x'], p['z'])) and ('n' not in g or p['big']): g['n'] = p['n']; g['pk'] = p['k']
vergeben = set(g['n'] for g in G if 'n' in g)
for p in P:      # Orte, die knapp neben einem Haus liegen (Eingang, Gehweg), bekommen das naechste noch unbenannte Haus
    if p['n'] in vergeben or p['k'] in ('viewpoint', 'picnic_site', 'bbq', 'shelter', 'attraction', 'ruins'): continue
    q = sg.Point(p['x'], p['z']); best = None
    for j in gbaum0.query(q.buffer(28)):
        if 'n' in G[j]: continue
        dd = GR0[j].distance(q)
        if dd < 28 and (best is None or dd < best[0]): best = (dd, j)
    if best: G[best[1]]['n'] = p['n']; G[best[1]]['pk'] = p['k']; vergeben.add(p['n'])
T = []
def baum_ok(x, z): return 6 < x < SX - 6 and 6 < z < SZ - 6 and not KP.contains(sg.Point(x, z)) and not GP.contains(sg.Point(x, z))
for t in R['trees']:
    x, z = gx(t[0]), gz(t[1])
    if drin(t[0], t[1]) and baum_ok(x, z): T.append([round(x, 1), round(z, 1), 0])
def streuen(geom, dichte, art, mx):
    n = 0
    for p in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
        if p.geom_type != 'Polygon' or p.is_empty: continue
        x0, z0, x1, z1 = p.bounds; pp = prep(p)
        for _ in range(int(p.area * dichte)):
            x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
            if pp.contains(sg.Point(x, z)) and baum_ok(x, z) and not FL['water'].contains(sg.Point(x, z)): T.append([round(x, 1), round(z, 1), art if rnd.random() > 0.28 else 1 - art]); n += 1
            if n >= mx: return
streuen(FL['forest'], 1 / 48, 0, 9000); streuen(FL['green'], 1 / 300, 0, 1200)
Z = [[round(gx(x), 1), round(gz(z), 1)] for x, z in R['zebra'] if drin(x, z, -4)]
B = []
for pts in R['rails']:
    g = sg.LineString([(gx(x), gz(z)) for x, z in pts]).intersection(BOX)
    for l in (g.geoms if hasattr(g, 'geoms') else [g]):
        if l.geom_type == 'LineString' and l.length > 8: B.append([[round(x, 1), round(z, 1)] for x, z in l.simplify(0.6).coords])

# ---- Tueren: die Hausseite, die der naechsten Strasse/Gasse zugewandt und frei ist -------------------------------------
GR = [g.pop('_rc') for g in G]; gbaum = STRtree(GR); lbaum = STRtree(L)
def tuerpunkt(g, t, aus):
    c, s_ = math.cos(g['r']), math.sin(g['r']); lx, lz = [(0, g['d'] / 2 + aus), (g['w'] / 2 + aus, 0), (0, -g['d'] / 2 - aus), (-g['w'] / 2 - aus, 0)][t]
    return g['x'] + lx * c + lz * s_, g['z'] - lx * s_ + lz * c
for i, g in enumerate(G):
    best = None
    for t in range(4):
        breit = g['w'] if t % 2 == 0 else g['d']
        if breit < 3.0: continue
        p = sg.Point(tuerpunkt(g, t, 1.5)); zu = any(j != i and GR[j].distance(p) < 0.7 for j in gbaum.query(p.buffer(1.0))) or GR[i].distance(p) < 0.6
        j = int(lbaum.nearest(p)); d = L[j].distance(p) + (0 if E[j][2] in AUTO or E[j][2] == 'pedestrian' else 5) + (60 if zu else 0) + (500 if not BOX.contains(p) else 0)
        if best is None or d < best[0]: best = (d, t)
    g['t'] = best[1] if best else 0

# ---- Gelaende: das Spiel bleibt flach, aber Haenge werden als Schattierung sichtbar und Steilwaende als Fels -------------------------
import tifffile, cv2
CX, CN, DD = 379500, 5506950, '/home/claude/mh/daten'
e0, e1, n0, n1 = int(CX + X0), int(CX + X1), int(CN - Z1), int(CN - Z0); dgm = np.zeros((n1 - n0, e1 - e0), np.float32)
for te in range(e0 // 1000, (e1 - 1) // 1000 + 1):
    for tn in range(n0 // 1000, (n1 - 1) // 1000 + 1):
        a = tifffile.imread(f'{DD}/dgm1_{te}_{tn}.tif'); ca, cb = max(e0, te * 1000), min(e1, te * 1000 + 1000); ra, rb = max(n0, tn * 1000), min(n1, tn * 1000 + 1000)
        dgm[n1 - rb:n1 - ra, ca - e0:cb - e0] = a[(tn + 1) * 1000 - rb:(tn + 1) * 1000 - ra, ca - te * 1000:cb - te * 1000]
assert (dgm > 0).all()
gl = cv2.GaussianBlur(dgm, (0, 0), 1.5); gy_, gx_ = np.gradient(gl); neig = np.degrees(np.arctan(np.hypot(gx_, gy_)))
lx_, ly_, lz_ = -0.5, -0.5, 0.707; ueb = 1.6; nrm = np.sqrt((gx_ * ueb) ** 2 + (gy_ * ueb) ** 2 + 1); hs = (-gx_ * ueb * lx_ - gy_ * ueb * ly_ + lz_) / nrm      # Licht aus Nordwest
bild = np.clip(0.5 + (hs - lz_) * 0.62, 0.14, 0.95); bild = np.where(neig > 36, bild * 0.86, bild)
hoch = (gl - gl.min()) / (gl.max() - gl.min()); bild = np.clip(bild * (0.93 + 0.14 * hoch), 0, 1)
RELIEF = OUT.replace('stadt.json', 'relief.jpg'); rb = (bild * 255).astype(np.uint8)
if rb.shape[1] > 2600: rb = cv2.resize(rb, (rb.shape[1] // 2, rb.shape[0] // 2), interpolation=cv2.INTER_AREA)
cv2.imwrite(RELIEF, rb, [cv2.IMWRITE_JPEG_QUALITY, 78])
GP6 = prep(unary_union([rechteck((g['x'], g['z']), g['w'] + 9, g['d'] + 9, g['r']) for g in G])); ALLE = prep(unary_union([l.buffer(e[3] / 2 + 1.6) for l, e in zip(L, E)])); FELS = []; zelle = 4 if (X1 - X0) * (Z1 - Z0) < 3e6 else 6
rel = cv2.dilate(gl, np.ones((17, 17))) - cv2.erode(gl, np.ones((17, 17)))
for r in range(0, dgm.shape[0] - zelle, zelle):
    for c in range(0, dgm.shape[1] - zelle, zelle):
        if neig[r:r + zelle, c:c + zelle].mean() < 40: continue
        x = (c + zelle / 2 + rnd.uniform(-.8, .8)) * SC; z = (r + zelle / 2 + rnd.uniform(-.8, .8)) * SC; p = sg.Point(x, z); gr = zelle * SC * rnd.uniform(0.72, 0.98)
        if not (4 < x < SX - 4 and 4 < z < SZ - 4) or ALLE.intersects(p.buffer(gr * 0.6)) or GP6.intersects(p.buffer(gr * 0.5)): continue
        FELS.append([round(x, 1), round(z, 1), round(gr, 1), round(min(5.5, max(1.0, float(rel[r + 2, c + 2]) * 0.2)) * rnd.uniform(0.75, 1.15), 1), round(rnd.uniform(0, 1.57), 2)])
print('Tueren gesetzt, Relief', RELIEF, 'Felsbloecke', len(FELS), 'Hoehe', float(dgm.min()), float(dgm.max()))
# ---- Sportplaetze: Fussballfelder aus OpenStreetMap als gedrehte Rechtecke --------------------------------------------------------
def _utm(lon, lat):
    a_ = 6378137.0; f_ = 1 / 298.257222101; k0 = 0.9996; e2 = f_ * (2 - f_); la = math.radians(lat); lo = math.radians(lon) - math.radians(9)
    N_ = a_ / math.sqrt(1 - e2 * math.sin(la) ** 2); T_ = math.tan(la) ** 2; C_ = e2 / (1 - e2) * math.cos(la) ** 2; A_ = math.cos(la) * lo
    M_ = a_ * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * la - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * la) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * la) - (35 * e2 ** 3 / 3072) * math.sin(6 * la))
    return (k0 * N_ * (A_ + (1 - T_ + C_) * A_ ** 3 / 6) + 500000 - CX, CN - k0 * (M_ + N_ * math.tan(la) * (A_ * A_ / 2 + (5 - T_ + 9 * C_ + 4 * C_ * C_) * A_ ** 4 / 24)))
PLATZ = []
for e_ in json.load(open(DD + '/osm.json'))['elements']:
    t_ = e_.get('tags') or {}
    if e_['type'] != 'way' or t_.get('leisure') != 'pitch' or 'geometry' not in e_ or t_.get('sport', 'soccer') not in ('soccer', 'multi'): continue
    pts = [_utm(g_['lon'], g_['lat']) for g_ in e_['geometry']]
    if len(pts) < 4 or not all(drin(x, z, -5) for x, z in pts): continue
    pg_ = sg.Polygon([(gx(x), gz(z)) for x, z in pts]).buffer(0); mr = pg_.minimum_rotated_rectangle
    if mr.geom_type != 'Polygon': continue
    c = list(mr.exterior.coords); e1 = (c[1][0] - c[0][0], c[1][1] - c[0][1]); w = math.hypot(*e1); d = math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1])
    if min(w, d) < 30 or max(w, d) < 70: continue
    k_ = min(1, math.sqrt(pg_.area / (w * d))); w *= k_; d *= k_; rot_ = math.atan2(-e1[1], e1[0]); ctr = [mr.centroid.x, mr.centroid.y]; nass = FL['water'].buffer(5)
    for _ in range(40):      # kein Spielfeld im Fluss: erst vom Wasser wegruecken, dann verkleinern
        rc = rechteck(ctr, w, d, rot_)
        if not rc.intersects(nass): break
        q = rc.intersection(nass).centroid; dx, dz = ctr[0] - q.x, ctr[1] - q.y; dl = math.hypot(dx, dz) or 1
        if _ < 25: ctr = [ctr[0] + dx / dl * 1.5, ctr[1] + dz / dl * 1.5]
        else: w *= 0.96; d *= 0.96
    if KP.intersects(rechteck(ctr, w, d, rot_)) and _ >= 39: continue
    PLATZ.append([round(ctr[0], 1), round(ctr[1], 1), round(w, 1), round(d, 1), round(rot_, 3)])
HALT = []
for e_ in json.load(open(DD + '/osm.json'))['elements']:
    t_ = e_.get('tags') or {}
    if e_['type'] != 'node' or 'lat' not in e_: continue
    x_, z_ = _utm(e_['lon'], e_['lat'])
    if not drin(x_, z_, -8): continue
    if t_.get('railway') in ('station', 'halt') and not any(p['n'] == 'Bahnhof' for p in P): P.append({'n': 'Bahnhof', 'k': 'station', 'x': round(gx(x_), 1), 'z': round(gz(z_), 1), 'big': 1, 'r': ''})
    if t_.get('highway') == 'bus_stop' and t_.get('name') and all(math.hypot(h[0] - gx(x_), h[1] - gz(z_)) > 40 for h in HALT): HALT.append([round(gx(x_), 1), round(gz(z_), 1), t_['name']])
for p in P:
    if 'rse' in p['n'] and 'Edelstein' in p['n']: p['big'] = 1
VIERTEL = []
for e_ in json.load(open(DD + '/osm.json'))['elements']:
    t_ = e_.get('tags') or {}
    if e_['type'] == 'node' and t_.get('place') in ('suburb', 'village', 'hamlet') and t_.get('name'):
        x_, z_ = _utm(e_['lon'], e_['lat'])
        if drin(x_, z_, -60): VIERTEL.append([t_['name'], round(gx(x_), 1), round(gz(z_), 1)])
print('Sportplaetze', len(PLATZ), 'Haltestellen', len(HALT), 'Ortsteile', [v[0] for v in VIERTEL])
_frei = lambda g: g.difference(FL['water']).difference(FL['forest']).difference(ASPH).simplify(0.6)
namen = sorted(set(e[4] for e in E if e[4])); arten = sorted(set(e[2] for e in E))
json.dump({'sx': SX, 'sz': SZ, 'sc': SC, 'x0': X0, 'z0': Z0, 'knoten': N, 'namen': namen, 'arten': arten,
           'kanten': [[e[0], e[1], arten.index(e[2]), e[3], namen.index(e[4]) if e[4] else -1, e[5], 1 if e[6] == 'B' else 2 if e[6] == 'T' else 0, e[7]] for e in E],
           'asph': dreiecke(ASPH), 'geh': dreiecke(GEH), 'zone': dreiecke(ZONE.union(FL['plaza'].difference(ASPH))), 'weg': dreiecke(WEG),
           'wald': dreiecke(FL['forest'].difference(ASPH)), 'gruen': dreiecke(FL['green'].difference(ASPH)), 'wasser': dreiecke(FL['water']), 'acker1': dreiecke(_frei(unary_union(ACKER[0]) if ACKER[0] else sg.Polygon())), 'acker2': dreiecke(_frei((unary_union(ACKER[1]) if ACKER[1] else sg.Polygon()).difference(unary_union(ACKER[0]) if ACKER[0] else sg.Polygon()))), 'gewerbe': dreiecke(_frei(FL['gewerbe'])), 'bruch': dreiecke(_frei(FL['bruch'])), 'garten': dreiecke(_frei(FL['garten'])), 'hof': dreiecke(_frei(FL['hof'])), 'bach': dreiecke(FL['bach'].difference(FL['water']).difference(ASPH).difference(GEH)),
           'viertel': VIERTEL, 'geb': G, 'platz': PLATZ, 'halt': HALT, 'fels': FELS, 'orte': P, 'baeume': T, 'zebra': Z, 'bahn': B, 'start': [round(gx(3.6), 1), round(gz(-206.1), 1)]}, open(OUT, 'w'), separators=(',', ':'))
import os; print('fertig', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB', 'Baeume', len(T), 'Orte', len(P), 'Groesse', SX, SZ)
