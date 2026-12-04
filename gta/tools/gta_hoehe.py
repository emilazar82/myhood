# Hoehenraster fuers Spiel: Vermessungshoehen (DGM1, LVermGeo RLP) im 16-m-Raster, Fahrbahnen quer eingeebnet, Bruecken gerade.
# Aufruf: python3 gta_hoehe.py <stadt.json> <hoehe4.npy (4-m-Mosaik)> <ziel hoehe.json>
import sys, json, base64, numpy as np, cv2
d = json.load(open(sys.argv[1])); H = np.load(sys.argv[2]).astype(np.float32); SC = d['sc']; S = 4; ZELLE = 16; BASIS = 200.0
K = np.array(d['knoten'], np.float64) / SC / S; A = d['arten']; AUTO = {'primary', 'primary_link', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street'}
ny, nx = H.shape; g = cv2.GaussianBlur(H, (0, 0), 1.0)
def hb(p): x = min(max(p[0], 0), nx - 1.001); y = min(max(p[1], 0), ny - 1.001); x0 = int(x); y0 = int(y); fx = x - x0; fy = y - y0; return float(g[y0, x0] * (1 - fx) * (1 - fy) + g[y0, x0 + 1] * fx * (1 - fy) + g[y0 + 1, x0] * (1 - fx) * fy + g[y0 + 1, x0 + 1] * fx * fy)
E_ = [k for k in d['kanten'] if A[k[2]] in AUTO or A[k[2]] in ('service', 'pedestrian', 'track')]
kn = sorted({k[0] for k in E_} | {k[1] for k in E_}); hk = {i: hb(K[i]) for i in kn}; nb = {i: [] for i in kn}; fest = {i: False for i in kn}
for k in E_: nb[k[0]].append((k[1], k[6] == 1)); nb[k[1]].append((k[0], k[6] == 1))
for i in kn: fest[i] = not all(b for _, b in nb[i])      # nur Knoten, die ausschliesslich an Bruecken haengen, werden gespannt
frei = [i for i in kn if not fest[i]]
for _ in range(400):
    for i in frei: hk[i] = sum(hk[j] for j, _ in nb[i]) / len(nb[i])
for _ in range(3):      # leichtes Glaetten entlang der Strasse, Kreuzungen bleiben
    neu = {}
    for i in kn:
        if len(nb[i]) == 2: neu[i] = 0.5 * hk[i] + 0.25 * (hk[nb[i][0][0]] + hk[nb[i][1][0]])
    hk.update(neu)
# Steigungen begrenzen: keine Fahrbahn steiler als ihre Klasse erlaubt - das Gelaende wird dort eingeschnitten oder aufgeschuettet wie beim echten Strassenbau.
# Wo eine Bruecke eine andere Strasse kreuzt, treffen sich beide auf einer Hoehe (eine Flaeche kann nicht zwei Ebenen tragen) und laufen mit sanften Rampen dorthin.
GRENZE = {'primary': 0.09, 'primary_link': 0.10, 'secondary': 0.10, 'tertiary': 0.12, 'residential': 0.16, 'unclassified': 0.15, 'living_street': 0.16}
ZW = [(k[0], k[1], float(np.hypot(*(K[k[1]] - K[k[0]]))) * S, GRENZE.get(A[k[2]], 0.24)) for k in E_]
def schneiden(p1, p2, p3, p4):
    d1 = p2 - p1; d2 = p4 - p3; den = d1[0] * d2[1] - d1[1] * d2[0]
    if abs(den) < 1e-9: return False
    t = ((p3[0] - p1[0]) * d2[1] - (p3[1] - p1[1]) * d2[0]) / den; u = ((p3[0] - p1[0]) * d1[1] - (p3[1] - p1[1]) * d1[0]) / den; return 0 < t < 1 and 0 < u < 1
BR = [k for k in E_ if k[6] in (1, 2) and A[k[2]] in AUTO]; nkreuz = 0      # Bruecken und Tunnel: wo sie eine andere Strasse kreuzen, liegen beide auf einer Hoehe
for b in BR:
    pm = (K[b[0]] + K[b[1]]) / 2; lb = float(np.hypot(*(K[b[1]] - K[b[0]])))
    for k in E_:
        if k is b or (k[6] in (1, 2) and id(k) < id(b)) or len({k[0], k[1], b[0], b[1]}) < 4 or A[k[2]] not in AUTO: continue
        if abs(K[k[0]][0] - pm[0]) > lb + 60 or abs(K[k[0]][1] - pm[1]) > lb + 60: continue
        if schneiden(K[b[0]], K[b[1]], K[k[0]], K[k[1]]):
            nkreuz += 1
            for i in (b[0], b[1]):
                for j in (k[0], k[1]): ZW.append((i, j, float(np.hypot(*(K[i] - K[j]))) * S, 0.10))
print('Bruecken ueber Strassen:', nkreuz)
# Nachbarschaft: Wege, die dicht nebeneinander liegen (Fahrbahn und Fussgaengerzone, Parallelweg, Parkplatzzufahrt), duerfen nicht meterweit in der Hoehe auseinanderlaufen -
# sonst steht einer als Rampe ueber dem anderen. Knoten naeher als 24 m werden deshalb wie mit einer Boeschung von hoechstens 22 % verbunden (Bruecken und Tunnel ausgenommen).
from scipy.spatial import cKDTree
ids = [i for i in kn if fest[i]]; tun = set();
for k in E_:
    if k[6] == 2: tun.add(k[0]); tun.add(k[1])
ids = [i for i in ids if i not in tun]; P_ = np.array([K[i] for i in ids]) * S; direkt = set((min(k[0], k[1]), max(k[0], k[1])) for k in E_); nnah = 0
for i_, j_ in cKDTree(P_).query_pairs(24.0):
    a_, b_ = ids[i_], ids[j_]
    if (min(a_, b_), max(a_, b_)) in direkt: continue
    ZW.append((a_, b_, max(2.0, float(np.hypot(*(P_[i_] - P_[j_])))), 0.22)); nnah += 1
print('Nachbarschaftsbindungen:', nnah)
for it in range(600):
    mx = 0.0
    for a_, b_, L_, g_ in ZW:
        dh = hk[b_] - hk[a_]; m_ = g_ * max(L_, 1.0)
        if abs(dh) > m_: c = (abs(dh) - m_) * 0.5 * (1 if dh > 0 else -1); hk[a_] += c; hk[b_] -= c; mx = max(mx, abs(c))
    if mx < 0.01: break
print('Steigungsbegrenzung: Durchlaeufe', it + 1, 'Rest', round(mx, 3))
# Ausrundung: eine gebaute Strasse hat keine Knicke im Laengsprofil. Jeder Knoten wird zur Geraden zwischen seinen Nachbarn hingezogen (dichte Knoten stark,
# weite schwach), hoechstens 3 m weg von der Vermessungshoehe; danach gelten wieder die Steigungsgrenzen.
LN = {i: [] for i in kn}
for a_, b_, L_, g_ in ZW[:len(E_)]: LN[a_].append((b_, max(L_, 1.0))); LN[b_].append((a_, max(L_, 1.0)))
h0 = dict(hk); knick0 = []
def knicke():
    o = []
    for i in kn:
        if len(LN[i]) == 2: (a_, la), (b_, lb_) = LN[i]; o.append(abs((hk[i] - hk[a_]) / la - (hk[b_] - hk[i]) / lb_))
    return np.percentile(o, [50, 90, 99]).round(4) if o else None
print('Knick im Laengsprofil vorher (Steigungswechsel 50/90/99 %):', knicke())
for it in range(80):
    neu_ = {}
    for i in kn:
        if not LN[i]: continue
        w = sum(1 / l for _, l in LN[i]); z = sum(hk[j] / l for j, l in LN[i]) / w; lm = sum(l for _, l in LN[i]) / len(LN[i]); lam = min(0.6, 0.6 * (40.0 / lm) ** 2)
        neu_[i] = min(h0[i] + 3.0, max(h0[i] - 3.0, hk[i] + lam * (z - hk[i])))
    hk.update(neu_)
for it in range(200):
    mx = 0.0
    for a_, b_, L_, g_ in ZW:
        dh = hk[b_] - hk[a_]; m_ = g_ * max(L_, 1.0)
        if abs(dh) > m_: c = (abs(dh) - m_) * 0.5 * (1 if dh > 0 else -1); hk[a_] += c; hk[b_] -= c; mx = max(mx, abs(c))
    if mx < 0.01: break
print('Knick im Laengsprofil nachher:', knicke(), 'groesste Verschiebung', round(max(abs(hk[i] - h0[i]) for i in kn), 2), 'm')
# Fahrbahnhoehen ins Bild malen: erst breit (Bankett und Boeschungsfuss), dann jede Fahrbahn noch einmal schmal - so behaelt jede Strasse ihre eigene Hoehe, auch wenn eine andere dicht daneben liegt
rh = np.zeros_like(H); rm = np.zeros(H.shape, np.uint8)
def rang(k): return (2 if k[6] == 1 else 1 if A[k[2]] in AUTO else 0)
for breit in (1, 0):
    for k in sorted(E_, key=rang):
        if k[6] == 1: continue      # Bruecken bleiben frei: das Gelaende darunter behaelt seine Form, die Fahrbahn spannt sich darueber
        a, b = K[k[0]], K[k[1]]; L = float(np.hypot(*(b - a))); n = max(1, int(L / 1.5)); br = max(2, int(round((k[3] / SC + ((22 if A[k[2]] in AUTO else 8) if breit else 5)) / S)))
        for j in range(n):
            t0, t1 = j / n, (j + 1) / n; p0 = a + (b - a) * t0; p1 = a + (b - a) * t1; h = hk[k[0]] + (hk[k[1]] - hk[k[0]]) * (t0 + t1) / 2
            cv2.line(rh, (int(round(p0[0])), int(round(p0[1]))), (int(round(p1[0])), int(round(p1[1]))), float(h), br); cv2.line(rm, (int(round(p0[0])), int(round(p0[1]))), (int(round(p1[0])), int(round(p1[1]))), 255, br)
m = (rm > 0).astype(np.float32); sig = 5.0; ext = cv2.GaussianBlur(rh * m, (0, 0), sig) / np.maximum(cv2.GaussianBlur(m, (0, 0), sig), 1e-4); ext = np.where(m > 0, cv2.GaussianBlur(rh * m, (0, 0), 1.2) / np.maximum(cv2.GaussianBlur(m, (0, 0), 1.2), 1e-4), ext)
dist = cv2.distanceTransform((rm == 0).astype(np.uint8), cv2.DIST_L2, 5) * S; w = np.clip(1 - dist / 30.0, 0, 1); w = w * w * (3 - 2 * w)
TIEFER = 0.0 if __import__('os').environ.get('OHNE') == '1' else 0.42      # das Gelaendenetz liegt im Strassenbereich etwas unter der Fahrbahn: die Fahrbahn selbst folgt im Spiel glatt ihrem eigenen Laengsprofil und darf nirgends vom groben Netz durchstossen werden
gel = cv2.GaussianBlur(H, (0, 0), 1.6); fertig = gel * (1 - w) + (ext - TIEFER) * w; fertig = cv2.GaussianBlur(fertig, (0, 0), 1.0)
q = ZELLE // S; gx = np.minimum(np.arange(0, nx + 1, q), nx - 1); gy = np.minimum(np.arange(0, ny + 1, q), ny - 1); R = fertig[np.ix_(gy, gx)]
# Netz an die Fahrbahnen anpassen: an dichten Messpunkten laengs und quer zu jeder Strasse soll das Dreiecksnetz knapp unter dem wahren Fahrbahnprofil liegen -
# erst ausgleichen (heben und senken), dann alles absenken, was noch durchstoesst
R = R.astype(np.float64); SX_, SY_, ST_, SB_ = [], [], [], []
for k in E_:
    a, b = K[k[0]], K[k[1]]; L = float(np.hypot(*(b - a))) * S
    if L < 0.5: continue
    u = (b - a) / (L / S); n = max(1, int(L / 4)); hw = k[3] / SC / 2 + (3.4 if A[k[2]] in AUTO else 1.5)
    for j in range(n + 1):
        t = j / n; pm = a + (b - a) * t; h = hk[k[0]] + (hk[k[1]] - hk[k[0]]) * t
        for q_ in (-hw, -hw / 2, 0, hw / 2, hw): SX_.append((pm[0] - u[1] * q_ / S) / q); SY_.append((pm[1] + u[0] * q_ / S) / q); ST_.append(h); SB_.append(k[6] == 1)
SX_ = np.clip(np.array(SX_), 0, R.shape[1] - 1.001); SY_ = np.clip(np.array(SY_), 0, R.shape[0] - 1.001); ST_ = np.array(ST_); SB_ = np.array(SB_); ii = SX_.astype(int); jj = SY_.astype(int); fx = SX_ - ii; fy = SY_ - jj; ob = fx >= fy; NX_ = R.shape[1]
n0 = jj * NX_ + ii; n1 = np.where(ob, n0 + 1, n0 + NX_ + 1); n2 = np.where(ob, n0 + NX_ + 1, n0 + NX_); b0 = np.where(ob, 1 - fx, 1 - fy); b1 = np.where(ob, fx - fy, fx); b2 = np.where(ob, fy, fy - fx)
Rf = R.reshape(-1)
def interp(): return b0 * Rf[n0] + b1 * Rf[n1] + b2 * Rf[n2]
import os
OHNE = os.environ.get('OHNE', '1') == '1'      # ohne Anpassen und Absenken: das Spiel fuehrt das Gelaende selbst an die Fahrbahn heran
ab0 = (ST_ - interp()); print('vor dem Anpassen: Fahrbahn minus Netz (m) 1/10/50/90/99 %', np.percentile(ab0[~SB_], [1, 10, 50, 90, 99]).round(2), 'Betrag ueber 1.5 m: %.2f %%' % (100 * (np.abs(ab0[~SB_]) > 1.5).mean()))
for it in range(0 if OHNE else 120):
    err = np.where(SB_, 0, (ST_ - TIEFER) - interp()); num = np.zeros_like(Rf); den = np.zeros_like(Rf)
    d2 = np.zeros_like(Rf)
    for nn, bb in ((n0, b0), (n1, b1), (n2, b2)): np.add.at(num, nn, bb * err); np.add.at(den, nn, np.where(SB_, 0, bb)); np.add.at(d2, nn, np.where(SB_, 0, bb * bb))
    Rf += np.where(den > 1e-6, num / np.maximum(den, 1e-6) * np.minimum(1, 1.6 * d2 / np.maximum(den, 1e-6)), 0)      # schwach beteiligte Rasterpunkte bewegen sich kaum - sonst laufen sie davon
for it in range(0 if OHNE else 14):
    v = interp() - (ST_ - 0.2); v = np.maximum(v, 0); senk = np.zeros_like(Rf)
    for nn, bb in ((n0, b0), (n1, b1), (n2, b2)): np.maximum.at(senk, nn, np.where(bb > 0.12, v, 0))
    if senk.max() < 0.005: break
    Rf -= senk
ab_ = (ST_ - interp())[~SB_]; print('Messpunkte', len(ST_), 'davon Bruecke', int(SB_.sum()), 'Fahrbahn ueber dem Netz ohne Bruecken (m): 0/1/50/99/99.9/100 %', np.percentile(ab_, [0, 1, 50, 99, 99.9, 100]).round(2))
R = Rf.reshape(R.shape).astype(np.float32)
# Kontrolle je Kante: wie weit steht die Fahrbahn ueber dem Netz (Rampe) - die schlimmsten Autostrassen als Liste zum Nachsehen
try:
    SE_ = []
    for ki, k in enumerate(E_):
        a_, b_ = K[k[0]], K[k[1]]; L_ = float(np.hypot(*(b_ - a_))) * S
        if L_ < 0.5: continue
        SE_ += [ki] * ((max(1, int(L_ / 4)) + 1) * 5)
    SE_ = np.array(SE_); ue = ST_ - interp(); au = np.array([A[E_[ki][2]] in AUTO and E_[ki][6] == 0 for ki in SE_])
    print('nur Autostrassen ohne Bruecken, Fahrbahn ueber dem Netz (m) 50/90/99/99.9/100 %:', np.percentile(ue[au], [50, 90, 99, 99.9, 100]).round(2), 'Anteil ueber 1.5 m: %.2f %%' % (100 * (ue[au] > 1.5).mean()))
    mxk = {}
    for v_, ki, ok in zip(ue, SE_, au):
        if ok and v_ > mxk.get(ki, 0): mxk[ki] = float(v_)
    top = sorted(mxk.items(), key=lambda t: -t[1])[:40]; NM = d.get('namen', [])
    json.dump([[round(v_, 2), float((K[E_[ki][0]][0] + K[E_[ki][1]][0]) / 2 * S * SC), float((K[E_[ki][0]][1] + K[E_[ki][1]][1]) / 2 * S * SC), A[E_[ki][2]], NM[E_[ki][4]] if E_[ki][4] >= 0 else ''] for ki, v_ in top], open('/tmp/rampen.json', 'w'), ensure_ascii=False)
    print('Kanten mit Rampe ueber 1.5 m:', sum(1 for v_ in mxk.values() if v_ > 1.5), 'ueber 3 m:', sum(1 for v_ in mxk.values() if v_ > 3), 'von', int(len(set(SE_[au]))))
except Exception as e_: print('Kontrolle fehlgeschlagen', e_)

# Bodenart je Rasterpunkt: 1 Wald, 2/3 Acker, 4 Wiese, 5 Gewerbe
kl = np.zeros(H.shape, np.uint8)
for name, wert in (('wald', 1), ('acker1', 2), ('acker2', 3), ('gewerbe', 5), ('gruen', 4)):
    t = np.array(d.get(name) or [], np.float64).reshape(-1, 3, 2) / SC / S
    if len(t): cv2.fillPoly(kl, list(np.round(t).astype(np.int32)), wert)
KL = kl[np.ix_(gy, gx)]
v = np.clip(np.round((R - BASIS) * 100), 0, 65535).astype(np.uint16); bild = np.dstack([KL, (v & 255).astype(np.uint8), (v >> 8).astype(np.uint8)])      # BGR: R = oberes Byte, G = unteres, B = Bodenart
ok, png = cv2.imencode('.png', bild, [cv2.IMWRITE_PNG_COMPRESSION, 9]); assert ok
dz = np.clip(np.round((R + TIEFER * w[np.ix_(gy, gx)] - gel[np.ix_(gy, gx)]) * 10), 0, 255).astype(np.uint8); ok2, png2 = cv2.imencode('.png', dz, [cv2.IMWRITE_PNG_COMPRESSION, 9])      # Aufschuettung in dm: so hoch liegt die Fahrbahn ueber dem gewachsenen Boden - Wasser bleibt darunter
KH = [-1] * len(d['knoten'])
for i in kn: KH[i] = int(round((hk[i] - BASIS) * 100))
json.dump({'kh': KH, 'damm': 'data:image/png;base64,' + base64.b64encode(png2.tobytes()).decode(), 'nx': int(R.shape[1]), 'nz': int(R.shape[0]), 'g': ZELLE * SC, 'basis': BASIS, 'f': 0.01 * SC, 'quelle': 'DGM1 © GeoBasis-DE / LVermGeoRP 2023, dl-de/by-2-0 (bearbeitet)', 'bild': 'data:image/png;base64,' + base64.b64encode(png.tobytes()).decode()}, open(sys.argv[3], 'w'))
np.save(sys.argv[3].replace('.json', '_roh.npy'), R); print('Raster', R.shape, 'PNG', len(png) // 1024, 'KB', 'Hoehe', float(R.min()), float(R.max()))
# Kontrolle: Laengs- und Querneigung der Autostrassen im fertigen Raster
def rb(x, y): x = min(max(x / q, 0), R.shape[1] - 1.001); y = min(max(y / q, 0), R.shape[0] - 1.001); x0 = int(x); y0 = int(y); fx = x - x0; fy = y - y0; return R[y0, x0] * (1 - fx) * (1 - fy) + R[y0, x0 + 1] * fx * (1 - fy) + R[y0 + 1, x0] * (1 - fx) * fy + R[y0 + 1, x0 + 1] * fx * fy
la, qu = [], []
for k in d['kanten']:
    if A[k[2]] not in AUTO: continue
    a, b = K[k[0]], K[k[1]]; L = float(np.hypot(*(b - a))) * S
    if L < 12: continue
    u = (b - a) / (L / S); mid = (a + b) / 2; la.append(abs(rb(*b) - rb(*a)) / L * 100); qu.append(abs(rb(mid[0] - u[1] * 1.25, mid[1] + u[0] * 1.25) - rb(mid[0] + u[1] * 1.25, mid[1] - u[0] * 1.25)) / 10 * 100)
print('laengs % 50/90/99/max', np.percentile(la, [50, 90, 99, 100]).round(1), 'quer % 50/90/99/max', np.percentile(qu, [50, 90, 99, 100]).round(1))

