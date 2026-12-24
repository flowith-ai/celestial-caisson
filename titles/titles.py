#!/usr/bin/env python3
"""Sets subtitles, years, labels and sources on the film.

  python3 titles.py film.mp4 out.mp4 --size 3840x1608 [--crf 17] [--from s --to s] [--still s,s --out-dir dir]

--tall makes the portrait cut for phones: the middle of the frame, type reset to fit, only labels that carry a "tall" entry.
All sizes are in frame heights. The tracks the labels follow come from anchors.mjs.
"""
import subprocess
import json
import sys
import os
import argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

H0 = os.path.dirname(os.path.abspath(__file__))
A = argparse.ArgumentParser()
A.add_argument('src')
A.add_argument('out')
A.add_argument('--size', default='3840x1608')
A.add_argument('--fps', type=float, default=30)
A.add_argument('--crf', default='17')
A.add_argument('--max', default='45M')
A.add_argument('--preset', default='medium')
A.add_argument('--from', dest='a', type=float, default=0)
A.add_argument('--to', dest='b', type=float, default=160.0)
A.add_argument('--still', default='')
A.add_argument('--tall', action='store_true')
A.add_argument('--ratio', type=float, default=800 / 336)
A.add_argument('--audio', default='../sound/soundtrack.wav')
a = A.parse_args()
W, H = map(int, a.size.split('x'))
FD = H0 + '/../editions/fonts/'
ss = lambda x, y, t: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (t - x) / (y - x))))
_f = {}


def font(n, sz, wt):
    k = (n, round(sz * H), wt)
    if k not in _f:
        f = ImageFont.truetype(FD + n, k[1])
        f.set_variation_by_axes([wt])
        _f[k] = f
    return _f[k]


SONG, EN = 'NotoSerifSC.ttf', 'Cormorant.ttf'
INK = np.array([250, 240, 220], np.float32)
GOLD = np.array([232, 196, 128], np.float32)
_g = {}


def glyph(ch, n, sz, wt):  # one character and its halo: (alpha, halo, offset from the start of the baseline, advance)
    k = (ch, n, sz, wt)
    if k not in _g:
        f = font(n, sz, wt)
        p = int(sz * H * 0.55) + 4
        w = f.getlength(ch)
        im = Image.new('L', (int(w) + 2 * p, int(sz * H * 1.5) + 2 * p))
        ImageDraw.Draw(im).text((p, p + sz * H * 1.05), ch, font=f, fill=255, anchor='ls')
        sh = im.filter(ImageFilter.GaussianBlur(sz * H * 0.16))
        _g[k] = (np.asarray(im, np.float32) / 255, np.clip(np.asarray(sh, np.float32) / 255 * 1.5, 0, 1), -p, -(p + sz * H * 1.05), w / H)
    return _g[k]


def put(F, al, x, y, col, k):  # lay a block at pixel (x, y)
    x, y = int(round(x)), int(round(y))
    h, w = al.shape
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    m = (al[y0 - y : y1 - y, x0 - x : x1 - x] * k)[..., None]
    R = F[y0:y1, x0:x1]
    R[:] = R * (1 - m) + (0 if col is None else col) * m


def line(F, p, q, w, col, k):  # an antialiased hairline
    p, q = np.array(p) * H, np.array(q) * H
    w = max(1.0, w * H)
    x0, y0 = np.floor(np.minimum(p, q) - w * 2.2 - 2).astype(int)
    x1, y1 = np.ceil(np.maximum(p, q) + w * 2.2 + 2).astype(int)
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if x0 >= x1 or y0 >= y1:
        return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = q - p
    L2 = max(1e-6, d @ d)
    t = np.clip(((X - p[0]) * d[0] + (Y - p[1]) * d[1]) / L2, 0, 1)
    D = np.hypot(X - p[0] - t * d[0], Y - p[1] - t * d[1])
    R = F[y0:y1, x0:x1]
    m = (np.clip(w * 2.2 - D, 0, 1) * k * 0.28 * np.clip((235 - R.min(2)) / 60, 0, 1))[..., None]  # no shadow on the lamp
    R[:] = R * (1 - m)
    m = (np.clip(w / 2 + 0.5 - D, 0, 1) * k)[..., None]
    R[:] = R * (1 - m) + col * m


def glow(F, x, y, r, col, k):  # a glow that brightens without covering
    r *= H
    X0, Y0 = x * H, y * H
    m = int(r * 3) + 1
    x0, x1, y0, y1 = max(0, int(X0) - m), min(W, int(X0) + m), max(0, int(Y0) - m), min(H, int(Y0) + m)
    if x0 >= x1 or y0 >= y1:
        return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    g = (np.exp(-((X - X0) ** 2 + (Y - Y0) ** 2) / (r * r)) * k)[..., None]
    R = F[y0:y1, x0:x1]
    R[:] = 255 - (255 - R) * (1 - g * col / 255)


def shadow(F, x, y, w, h, k):  # a patch of shade without an edge, to calm the stars behind type
    X0, X1, Y0, Y1 = int(max(0, (x - w) * H)), int(min(W, (x + w) * H)), int(max(0, (y - h) * H)), int(min(H, (y + h) * H))
    if X0 >= X1 or Y0 >= Y1:
        return
    Y, X = np.mgrid[Y0:Y1, X0:X1].astype(np.float32)
    u = np.clip(1 - np.hypot(np.abs((X / H - x) / w) ** 1.5, np.abs((Y / H - y) / h) ** 1.5), 0, 1)
    F[Y0:Y1, X0:X1] *= (1 - k * u * u * (3 - 2 * u))[..., None]


SHX = lambda t: 0.62 * ss(135.8, 141.4, t)
OFF = lambda t: (
    -SHX(t) * (1 - ss(141.7, 143.7, t)) - 0.30 * ss(148.4, 150.6, t) + 0.845 * ss(150.9, 155.4, t) if a.tall else 0.0
)  # portrait: at the end, follow the pearl to the title


def track(n, t):
    r = K[n]
    j = min(len(r['tr']) - 1, max(0, t * 30 - r['f0']))
    i = int(j)
    u = j - i
    p, q = r['tr'][i], r['tr'][min(i + 1, len(r['tr']) - 1)]
    return C + p[0] + (q[0] - p[0]) * u - OFF(t), 0.5 - p[1] - (q[1] - p[1]) * u


def width(s, n, sz, wt, tr):
    return sum(glyph(c, n, sz, wt)[4] + tr * sz for c in s) - tr * sz


def text(
    F, s, x, y, n, sz, wt, tr=0, col=INK, k=1, al='l', st=None, stag=0.045, dur=0.7, shade=0.75
):  # y is the baseline; st: seconds since the first character began to appear
    if al != 'l':
        w = width(s, n, sz, wt, tr)
        x -= w * (0.5 if al == 'c' else 1)
    for ps in (0, 1):
        X = x
        for i, c in enumerate(s):
            g = glyph(c, n, sz, wt)
            q = k * (1 if st is None else ss(0, dur, st - i * stag))
            if q > 0.004 and c != ' ':
                put(F, g[1 - ps] if ps == 0 else g[0], X * H + g[2], y * H + g[3], None if ps == 0 else col, q * (shade if ps == 0 else 1))
            X += g[4] + tr * sz


def vert(F, s, x, y, n, sz, wt, step, col=INK, k=1, st=None, stag=0.16, dur=1.1, shade=0.7):  # vertical setting; x is the centre of the character
    for ps in (0, 1):
        for i, c in enumerate(s):
            g = glyph(c, n, sz, wt)
            q = k * (1 if st is None else ss(0, dur, st - i * stag))
            if q > 0.004:
                put(
                    F,
                    g[1 - ps],
                    (x - g[4] / 2) * H + g[2],
                    (y + sz * 0.88 + i * step * sz) * H + g[3],
                    None if ps == 0 else col,
                    q * (shade if ps == 0 else 1),
                )


R = W / H
C = R / 2
S = json.load(open(H0 + '/sentences.json'))
T = json.load(open(H0 + '/titles.json'))
K = json.load(open(H0 + '/anchors.json'))
LK = json.load(open(H0 + '/links.json'))
_v = {}


def veil(F, k):  # a faint veil under the subtitles
    if 0 not in _v:
        y0 = int(0.80 * H)
        Y, X = np.mgrid[y0:H, 0:W].astype(np.float32)
        u = np.clip((Y / H - 0.80) / 0.10, 0, 1)
        _v[0] = (y0, (0.42 * u * u * (3 - 2 * u) * np.exp(-(((X / H - C) / 0.62) ** 4)))[..., None])
    y0, m = _v[0]
    F[y0:] *= 1 - m * k


def frame(F, t):
    for x in T['captions'] and S:  # subtitles: one line of Chinese, one smaller line of English
        if x['t'] < T['captions_from']:
            continue
        t0, t1 = x['t'] - 0.1, x['t'] + x['d'] + (0.45 if x.get('joined') else 0.8)
        k = 1 - ss(t1 - 0.45, t1, t)
        if t0 < t < t1:
            veil(F, ss(t0, t0 + 0.6, t) * k)
            text(F, x['zh'].replace('，', '　'), C, 0.888, SONG, 0.0345, 600, 0.16, INK, k, 'c', t - t0, 0.03, 0.6)
            text(F, x['en'], C, 0.934, EN, 0.0275, 600, 0.025, INK * 0.96, k * 0.92, 'c', t - t0 - 0.25, 0.008, 0.7, 0.95)
    for x in T['years']:  # years: large thin figures with a small line beside them
        t0, t1 = x['t'], x['t'] + x['d']
        k = 1 - ss(t1 - 1.1, t1, t)
        if t0 < t < t1:
            X, Y = x['x'] * R, x['y']
            shadow(F, X + 0.17, Y + 0.02, 0.34, 0.24, x.get('tall_shade' if a.tall else 'shade', 0.5) * k * ss(0, 1.2, t - t0))
            text(F, x['year'], X, Y, EN, 0.125, 400, 0.06, INK, k * 0.94, 'l', t - t0, 0.16, 1.2, 0.5)
            q = ss(0.5, 1.8, t - t0)
            w = width(x['year'], EN, 0.125, 400, 0.06)
            line(F, (X + 0.004, Y + 0.030), (X + 0.004 + w * q, Y + 0.030), 0.0009, GOLD, k * 0.8)
            text(F, x['title'], X + 0.004, Y + 0.074, SONG, 0.0265, 600, 0.22, INK, k * 0.95, 'l', t - t0 - 0.8, 0.05, 0.7)
            text(F, x['en'], X + 0.004, Y + 0.110, EN, 0.0245, 600, 0.03, INK * 0.92, k * 0.82, 'l', t - t0 - 1.1, 0.012, 0.7)
    for x in T['heading']:  # the film's title, set vertically
        t0, t1 = x['t'], x['t'] + x['d']
        k = 1 - ss(t1 - 1.2, t1, t)
        if t0 < t < t1:
            X, Y = x['x'] * R, x['y']
            vert(F, x['text'], X, Y, SONG, x.get('size', 0.088), 300, 1.22, INK, k, t - t0)
            h = len(x['text']) * 1.22 * x.get('size', 0.088)
            q = ss(0.6, 2.0, t - t0)
            line(F, (X - 0.078, Y + 0.006), (X - 0.078, Y + 0.006 + (h - 0.02) * q), 0.0009, GOLD, k * 0.8)
            vert(F, x['sub'], X - 0.104, Y + 0.008, SONG, 0.0215, 500, 1.30, INK, k * 0.94, t - t0 - 0.9, 0.05, 0.8)
    for x in T['labels']:  # labels: a point, a hairline, words
        t0, t1 = x['t'], x['t'] + x['d']
        k = 1 - ss(t1 - 0.7, t1, t)
        if not t0 < t < t1:
            continue
        ax, ay = track(x['id'], t)
        x = {**x, **x.get('tall', {})} if a.tall else x
        if a.tall and 'tall' not in x:
            continue
        dx, dy = x['pull']
        sg = 1 if dx > 0 else -1
        z = x.get('size', 1.0)
        s = t - t0
        q = ss(0.1, 0.9, s)
        ln = max(width(x['name'], SONG, 0.0285 * z, 600, 0.18), width(x['en'], EN, 0.0240 * z, 600, 0.03)) + 0.012
        ex, ey = ax + dx, ay + dy
        if x.get('steady'):
            bx0, by0 = track(x['id'], x['settle'])
            ex, ey = ex + (bx0 - ax) * x['steady'], ey + (by0 - ay) * x['steady']
            dx, dy = ex - ax, ey - ay  # the words drift only a little and the hairline chases the building, so they stay readable
        m = abs(dy)
        bx = ax + sg * min(abs(dx), m * 0.75) if dy else ax
        l1, l2 = np.hypot(bx - ax, dy), abs(ex + sg * ln - bx)
        go = q * (l1 + l2)
        if x.get('shade'):
            shadow(F, ex + sg * ln / 2, ey + 0.004, ln / 2 + 0.085, 0.095, x['shade'] * k * ss(0.2, 1.2, s))
        if x.get('lift'):  # lift the few characters that survive on the original
            Q = [track(f"{x['lift']}/{i}", t) for i in LK[x['lift']][0]]
            cx, cy = [sum(c[i] for c in Q) / len(Q) for i in (0, 1)]
            cx += 0.028
            x0, x1, y0, y1 = (
                int(max(0, (cx - 0.2) * H)),
                int(min(W, (cx + 0.2) * H)),
                int(max(0, (cy - 0.3) * H)),
                int(min(H, (cy + 0.3) * H)),
            )
            Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            if x1 > x0 and y1 > y0:
                ox, oy = Q[-1][0] - Q[0][0], Q[-1][1] - Q[0][1]
                l = np.hypot(ox, oy)
                ox, oy = ox / l, oy / l
                U, V = X / H - cx, Y / H - cy
                g = np.exp(-(((U * ox + V * oy) / (l * 0.62)) ** 4) - ((U * oy - V * ox) / 0.036) ** 2) * k * ss(0, 1.2, s)
                F[y0:y1, x0:x1] *= (1 + 2.1 * g)[..., None]
        if x.get('stars'):  # asterisms: light in order along their own lines
            n = 0
            N = sum(len(v) for v in LK[x['stars']])
            wd = x.get('weight', 1)
            for v in LK[x['stars']]:
                P = [track(f"{x['stars']}/{i}", t) for i in v]
                for i, c in enumerate(P):
                    h = ss(0, 0.5, s - 0.1 - n * 1.1 / N)
                    n += 1
                    glow(F, *c, 0.017 * wd, GOLD, 0.6 * h * k)
                    glow(F, *c, 0.0052 * wd, INK, h * k)
                    if i and h > 0:
                        o = P[i - 1]
                        e = (o[0] + (c[0] - o[0]) * h, o[1] + (c[1] - o[1]) * h)
                        line(F, o, e, 0.0022 * wd, INK, k * 0.9)
        rad = 0.0042 * ss(0, 0.4, s)
        line(F, (ax, ay), (ax + 1e-4, ay), rad * 2, GOLD, k)
        u1 = min(1, go / max(l1, 1e-6))
        line(F, (ax, ay), (ax + (bx - ax) * u1, ay + dy * u1), 0.0010, GOLD, k * 0.9)
        if go > l1:
            line(F, (bx, ey), (bx + sg * (go - l1), ey), 0.0010, GOLD, k * 0.9)
        tx = ex if sg > 0 else ex - ln
        tx += 0.006
        text(F, x['name'], tx, ey - 0.014, SONG, 0.0285 * z, 600, 0.18, INK, k, 'l', s - 0.55, 0.06, 0.6)
        text(F, x['en'], tx, ey + 0.027 * z, EN, 0.0240 * z, 600, 0.03, INK * 0.96, k * 0.94, 'l', s - 0.85, 0.012, 0.6)
    if 'title' in T:  # captions: a hairline and two lines
        for x in T['title']:
            t0, t1 = x['t'], x['t'] + x['d']
            k = 1 - ss(t1 - 1.0, t1, t)
            if t0 < t < t1:
                x = {**x, **x.get('tall', {})} if a.tall else x
                X, Y = x['x'] * R, x['y']
                s = t - t0
                w = max(width(x['name'], SONG, 0.0300, 600, 0.18), width(x['en'], EN, 0.0245, 600, 0.03))
                shadow(F, X + w / 2, Y + 0.01, w / 2 + 0.14, 0.13, x.get('shade', 0.6) * k * ss(0, 1.0, s))
                line(F, (X, Y - 0.052), (X + w * ss(0.1, 1.4, s), Y - 0.052), 0.0010, GOLD, k * 0.85)
                text(F, x['name'], X, Y, SONG, 0.0300, 600, 0.18, INK, k, 'l', s - 0.4, 0.05, 0.7)
                text(F, x['en'], X, Y + 0.042, EN, 0.0245, 600, 0.03, INK * 0.96, k * 0.92, 'l', s - 0.8, 0.010, 0.7)
    G = T.get('tier')  # six tiers: lit one by one and named one by one
    if G and G['t'] < t < G['until']:
        k = 1 - ss(G['until'] - 0.7, G['until'], t)
        ed = track('rim', t)[0]
        row = G['rows']
        for j, x in enumerate(G['items']):
            s = t - (G['t'] + G['gap'] * j)
            if s <= 0:
                continue
            ax, ay = track(f"tier{x['tier']}", t)
            q = ss(0, 0.9, s)
            line(F, (ax, ay), (ax + 1e-4, ay), 0.0084 * ss(0, 0.4, s), GOLD, k)
            if a.tall:
                w = width(x['name'], SONG, 0.0290, 600, 0.10)
                shadow(F, ax + 0.022 + w / 2, ay, w / 2 + 0.05, 0.045, 0.62 * k * q)
                text(F, x['name'], ax + 0.022, ay + 0.010, SONG, 0.0290, 600, 0.10, INK, k, 'l', s - 0.15, 0.04, 0.45, 0.95)
                continue
            tx = min(ed + 0.085, C + 0.80)
            ey = 0.5 - row[0] + j * row[1]
            bx = tx - 0.045
            l1, l2 = np.hypot(bx - ax, ey - ay), 0.035
            go = q * (l1 + l2)
            u = min(1, go / l1)
            line(F, (ax, ay), (ax + (bx - ax) * u, ay + (ey - ay) * u), 0.0010, GOLD, k * 0.9)
            if go > l1:
                line(F, (bx, ey), (bx + go - l1, ey), 0.0010, GOLD, k * 0.9)
            w = max(width(x['name'], SONG, 0.0285, 600, 0.18), width(x['en'], EN, 0.0240, 600, 0.03))
            shadow(F, tx + w / 2, ey + 0.008, w / 2 + 0.08, 0.075, 0.55 * k * q)
            text(F, x['name'], tx, ey + 0.006, SONG, 0.0285, 600, 0.18, INK, k, 'l', s - 0.35, 0.05, 0.5)
            text(F, x['en'], tx, ey + 0.042, EN, 0.0235, 600, 0.03, INK * 0.96, k * 0.92, 'l', s - 0.6, 0.010, 0.5)
    G = T.get('sources')  # sources: a column on the right
    if G and G['t'] < t < G['until']:
        k = 1 - ss(G['until'] - 1.2, G['until'], t)
        s = t - G['t']
        X = C + (0.03 if a.tall else G['x'])
        Y = 0.20 if a.tall else G['y']
        z = 1.12 if a.tall else 1.0
        text(F, G['name'], X, Y, SONG, 0.0380 * z, 500, 0.30, INK, k, 'l', s, 0.08, 0.8)
        w = width(G['name'], SONG, 0.0380 * z, 500, 0.30)
        text(F, G['en'], X + w + 0.030, Y, EN, 0.0300 * z, 500, 0.04, INK * 0.92, k * 0.85, 'l', s - 0.4, 0.02, 0.7)
        line(F, (X, Y + 0.030), (X + (0.54 if a.tall else G['width']) * ss(0.2, 1.8, s), Y + 0.030), 0.0009, GOLD, k * 0.8)
        y = Y + 0.092
        for j, x in enumerate(G['items']):
            q = s - 0.5 - 0.38 * j
            text(F, x['tall'] if a.tall else x['title'], X, y, SONG, 0.0268 * z, 600, 0.10, INK, k * 0.97, 'l', q, 0.014, 0.6)
            if not a.tall and x.get('quote'):
                text(F, x['quote'], X, y + 0.042, SONG, 0.0222, 400, 0.08, INK * 0.94, k * 0.84, 'l', q - 0.25, 0.010, 0.6)
            y += 0.105 if a.tall else (0.122 if x.get('quote') else 0.068)
    for x in T['small']:
        t0, t1 = x['t'], x['t'] + x['d']
        k = ss(t0, t0 + 0.9, t) * (1 - ss(t1 - 0.9, t1, t))
        x = {**x, **x.get('tall', {})} if a.tall else x
        if k > 0.004:
            if x.get('align', 'c') == 'c':
                shadow(F, x['x'] * R, x['y'] - 0.004, 0.92, 0.055, 0.62 * k)
            text(F, x['text'], x['x'] * R, x['y'], SONG, x.get('size', 0.0155), 400, 0.10, INK, k * 0.8, x.get('align', 'c'))


W0 = 2 * round(H * a.ratio / 2) if a.tall else W


def grab(b, t):
    F = np.frombuffer(b, np.uint8).reshape(H, W0, 3)
    x = int(round((W0 - W) / 2 + OFF(t) * H)) if a.tall else 0
    x = max(0, min(W0 - W, x))
    return F[:, x : x + W].astype(np.float32)


def read(t0, n):
    p = subprocess.Popen(
        [
            'ffmpeg',
            '-v',
            'error',
            '-ss',
            f'{t0:.4f}',
            '-i',
            a.src,
            '-frames:v',
            str(n),
            '-vf',
            f'scale={W0}:{H}:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709',
            '-f',
            'rawvideo',
            '-pix_fmt',
            'rgb24',
            '-',
        ],
        stdout=subprocess.PIPE,
    )
    return p


if a.still:
    os.makedirs(a.out, exist_ok=True)
    for t in map(float, a.still.split(',')):
        b = (
            np.asarray(Image.open(f'{a.src}/{round(t * 30):04d}.png').convert('RGB').resize((W0, H), 3)).tobytes()
            if os.path.isdir(a.src)
            else read(max(0, t - 1e-3), 1).stdout.read(W0 * H * 3)
        )
        F = grab(b, t)
        frame(F, t)
        Image.fromarray(np.clip(F + 0.5, 0, 255).astype(np.uint8)).save(f'{a.out}/{t:06.2f}.jpg', quality=92)
    sys.exit()
n = round((a.b - a.a) * a.fps)
p = read(max(0, a.a - 0.01), n)
whole = a.a == 0 and n == round(160 * a.fps)
E = [
    'ffmpeg',
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    f'{W}x{H}',
    '-r',
    str(a.fps),
    '-i',
    '-',
    '-ss',
    str(a.a),
    '-t',
    f'{n / a.fps:.4f}',
    '-i',
    a.audio,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-vf',
    'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1',
    '-c:v',
    'libx264',
    '-preset',
    a.preset,
    '-crf',
    a.crf,
    '-maxrate',
    a.max,
    '-bufsize',
    '90M',
    '-x264-params',
    'aq-mode=3:deblock=-1,-1',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-colorspace',
    'bt709',
    '-color_range',
    'tv',
    '-movflags',
    '+faststart',
    '-c:a',
    'aac',
    '-b:a',
    '320k',
    a.out,
]
o = subprocess.Popen(E, stdin=subprocess.PIPE)
for i in range(n):
    b = p.stdout.read(W0 * H * 3)
    if len(b) < W0 * H * 3:
        sys.exit(f'the source ended at frame {i}')
    F = grab(b, a.a + i / a.fps)
    frame(F, a.a + i / a.fps)
    o.stdin.write(np.clip(F + 0.5, 0, 255).astype(np.uint8).tobytes())
    if i % 500 == 499:
        print(i + 1, '/', n, flush=True)
o.stdin.close()
print('done' if o.wait() == 0 else 'ffmpeg failed')
