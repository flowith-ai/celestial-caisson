#!/usr/bin/env python3
"""Light someone's lunar mansion on the ceiling of the Longfu Temple caisson.

  python3 edition.py                                       the original film, untouched
  python3 edition.py "Mia 1998-11-02"                      one short film and one card
  python3 edition.py "Mia 1998-11-02, 小满 1995-04-12 21:40"   one of each per person, and a chart of them together
  python3 edition.py people.csv --ratio 9:16               name,birthday[,time] per row; .txt and .json work too

Everything lands in out/ (change it with --out). Needs Python 3.9+, numpy, Pillow and ffmpeg.
"""
from __future__ import annotations
import argparse, csv, io, json, math, os, re, shutil, subprocess, sys, unicodedata
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import camera as cam
from mansion import MANSIONS, mansion_of

HERE = Path(__file__).resolve().parent
ART = HERE / 'assets'
Image.MAX_IMAGE_PIXELS = None
FPS = 30
IN, OUT = 109.9, 131.3          # the stretch of the film an edition is built on, in film seconds
LENGTH = 24.6                   # seconds, end card included
PLATE_FROM = 118.0              # where assets/plate.mp4 begins
INK, GOLD = np.array([250, 240, 220.]), np.array([236, 196, 122.])
WARM = np.array([255, 206, 128.])
RATIOS = {'3:4': (1080, 1440), '9:16': (1080, 1920), '1:1': (1080, 1080), '4:5': (1080, 1350), '16:9': (1920, 1080), '2.39:1': (1920, 804)}
# what the narrator says inside the stretch, in film seconds
LINES = [(110.4, 5.9, '一千四百二十余颗星　以北极为心　沥粉　贴金', 'More than 1,420 stars around the celestial pole, drawn in raised gold'),
         (121.4, 2.92, '五百多年　星移斗转', 'Five centuries, and the stars have turned'),
         (127.2, 2.82, '抬头　仍是这片天', 'Look up. It is still this sky')]


def ease(a, b, t):
    k = min(1., max(0., (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


# ---- who ----------------------------------------------------------------------------------------
_DATE = re.compile(r'(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?')
_TIME = re.compile(r'(?<!\d)(\d{1,2})[:：](\d{2})(?!\d)')
_ZONE = re.compile(r'(?:UTC|GMT)?\s*([+-])(\d{1,2})(?::?(\d{2}))?\s*$', re.I)


def person(name: str, day: str, clock: str = '', zone: str = '') -> dict:
    m = _DATE.search(day)
    if not m:
        raise SystemExit(f'No birthday found for "{name}". Write it as 1998-11-02.')
    h, mi = (int(x) for x in _TIME.search(clock).groups()) if _TIME.search(clock or '') else (12, 0)
    z = _ZONE.search(zone or '')
    offset = timedelta(hours=8) if not z else (1 if z[1] == '+' else -1) * timedelta(hours=int(z[2]), minutes=int(z[3] or 0))
    try:
        when = datetime(*(int(x) for x in m.groups()), h, mi, tzinfo=timezone(offset))
    except ValueError as e:
        raise SystemExit(f'"{day}" is not a real date ({e}).')
    if not 1600 <= when.year <= 2200:
        raise SystemExit('Birthdays from 1600 to 2200 work here.')
    name = unicodedata.normalize('NFC', re.sub(r'\s+', ' ', name).strip(' ,，:：;；')) or '你 · You'
    s = mansion_of(when)
    return {'name': name, 'when': when, 'timed': bool(clock and _TIME.search(clock)), 'mansion': s}


def people(source: str) -> list[dict]:
    path = Path(source)
    if len(source) < 512 and path.is_file():
        text = path.read_text(encoding='utf-8-sig')
        if path.suffix == '.json':
            return [person(str(p.get('name', '')), str(p.get('birthday', '')), str(p.get('time', '')), str(p.get('zone', ''))) for p in json.loads(text)]
        rows = list(csv.reader(io.StringIO(text)))
        if path.suffix == '.csv' and rows and len(rows[0]) > 1:
            rows = [r for r in rows if any(c.strip() for c in r) and (_DATE.search(' '.join(r)))]
            return [person(r[0], r[1], r[2] if len(r) > 2 else '', r[3] if len(r) > 3 else '') for r in rows]
        source = text
    found = []
    for part in re.split(r'[\n;；、]|[,，](?=\s*[^\d\s])', source):
        m = _DATE.search(part)
        if not m:
            if part.strip():
                raise SystemExit(f'No birthday found in "{part.strip()}". Write it as: Mia 1998-11-02')
            continue
        tail = part[m.end():]
        found.append(person(part[:m.start()] or re.sub(r'[\d:：+-]', '', tail), m[0], tail, tail))
    return found


# ---- type ---------------------------------------------------------------------------------------
SERIF, LATIN = HERE / 'fonts/NotoSerifSC.ttf', HERE / 'fonts/Cormorant.ttf'


@lru_cache(None)
def font(path, px, weight):
    f = ImageFont.truetype(str(path), max(4, round(px)))
    f.set_variation_by_axes([weight])
    return f


@lru_cache(256)
def _known(path):
    f = font(path, 40, 400)
    return bytes(f.getmask('\uffff'))


def printable(name: str) -> str:
    def has(c):
        return c == ' ' or bytes(font(SERIF, 40, 400).getmask(c)) != _known(SERIF)

    # An accented letter the typeface lacks falls back to its plain form: ά becomes α.
    plain = (c if has(c) else unicodedata.normalize('NFD', c)[0] for c in name)
    return ''.join(c for c in plain if has(c)).strip()


def is_latin(s):
    return all(ord(c) < 0x250 or not c.isalpha() for c in s)


@lru_cache(512)
def words(s: str, px: float, weight: int, track: float = 0., path=SERIF):
    """One line of type: (ink, halo, baseline offset). Halo is the soft dark that keeps it legible."""
    f = font(path, px, weight)
    pad = int(px * .9) + 4
    w = sum(f.getlength(c) + track * px for c in s)
    im = Image.new('L', (int(w) + 2 * pad, int(px * 1.6) + 2 * pad))
    d, x = ImageDraw.Draw(im), float(pad)
    if track == 0:
        d.text((x, pad + px * 1.15), s, font=f, fill=255, anchor='ls')
    else:
        for c in s:
            d.text((x, pad + px * 1.15), c, font=f, fill=255, anchor='ls')
            x += f.getlength(c) + track * px
    halo = np.asarray(im.filter(ImageFilter.GaussianBlur(px * .28)), np.float32) / 255
    return np.asarray(im, np.float32) / 255, np.clip(halo * 1.5, 0, 1), pad, pad + px * 1.15, w - track * px


def fit(s, px, weight, track, path, room):
    w = words(s, px, weight, track, path)[4]
    return px * min(1, room / w)


def lay(F, s, x, y, px, weight=500, track=0., path=SERIF, col=INK, k=1., align='l', wipe=1., shade=.75):
    """Set a line with its baseline at y. wipe 0..1 uncovers it from the left with a soft edge."""
    if k <= .003 or wipe <= 0:
        return
    ink, halo, ox, oy, w = words(s, px, weight, track, path)
    x0, y0 = int(round(x - ox - {'l': 0, 'c': w / 2, 'r': w}[align])), int(round(y - oy))
    h, W_ = ink.shape
    H, W = F.shape[:2]
    a, b, c, d = max(0, x0), max(0, y0), min(W, x0 + W_), min(H, y0 + h)
    if a >= c or b >= d:
        return
    cut = (slice(b - y0, d - y0), slice(a - x0, c - x0))
    m = np.float32(k)
    if wipe < 1:
        soft = max(px * 2.2, w * .35)
        edge = wipe * (W_ + soft)
        m = (np.clip((edge - np.arange(W_)) / soft, 0, 1)[None, cut[1]] * k).astype(np.float32)
    R = F[b:d, a:c]
    R *= 1 - (halo[cut] * m * shade)[..., None]
    q = (ink[cut] * m)[..., None]
    R += (col.astype(np.float32) - R) * q


def dim(F, x, y, w, h, k):
    """A patch of shade without an edge."""
    H, W = F.shape[:2]
    a, b, c, d = int(max(0, x - w)), int(max(0, y - h)), int(min(W, x + w)), int(min(H, y + h))
    if a < c and b < d:
        Y, X = np.ogrid[b:d, a:c]
        u = np.clip(1 - np.hypot(np.abs((X - x) / w) ** 1.5, np.abs((Y - y) / h) ** 1.5), 0, 1)
        F[b:d, a:c] *= (1 - k * u * u * (3 - 2 * u))[..., None].astype(np.float32)


@lru_cache(None)
def lockup(width: int):
    im = Image.open(ART / 'flowith.png').convert('L')
    return np.asarray(im.resize((width, round(width * im.height / im.width)), Image.LANCZOS), np.float32) / 255


def brand(F, x, y, width, k, shade=0.):
    """The flowith.io lockup centred on (x, y), laid in gold leaf like the stars."""
    a = lockup(int(width))
    h, w = a.shape
    x0, y0 = int(x - w / 2), int(y - h / 2)
    grain = np.linspace(1.08, .86, h)[:, None, None]
    R = F[y0:y0 + h, x0:x0 + w]
    R += (np.clip(GOLD * grain, 0, 255).astype(np.float32) - R) * (a * k)[..., None]


# ---- the ceiling --------------------------------------------------------------------------------
class Ceiling:
    """The board at several sizes, so that a wide view does not sparkle."""
    def __init__(self):
        im = Image.open(ART / 'ceiling.jpg').convert('RGB')
        self.size, self.levels = im.width, [im]
        while self.levels[-1].width > 500:
            p = self.levels[-1]
            self.levels.append(p.resize((p.width // 2, p.height // 2), Image.BOX))

    def view(self, v, w, h, levels=None) -> np.ndarray:
        levels = levels or self.levels
        _, zoom = cam.warp(v, w, h, self.size)
        lod = min(max(math.log2(max(zoom, 1e-6)) + .25, 0), len(levels) - 1)
        i, u = int(lod), lod - int(lod)
        def one(j):
            im = levels[j]
            k, _ = cam.warp(v, w, h, im.width)
            return np.asarray(im.transform((w, h), Image.PERSPECTIVE, k, Image.BICUBIC), np.float32)
        a = one(i)
        return a if u < .02 or i + 1 >= len(levels) else a * (1 - u) + one(i + 1) * u


class Light:
    """One mansion's stars and lines as light on the board, each star with its own switch."""
    def __init__(self, sky: Ceiling, zh: str):
        m = cam.SKY[zh]
        self.pts = np.array([p[:2] for p in m['stars']])
        q = cam.to_scene(self.pts)
        g = sky.size / (2 * cam.HALF)
        px = np.stack([(q[:, 0] + cam.HALF) * g, (cam.HALF - q[:, 1]) * g], 1)
        self.centre = (q.max(0) + q.min(0)) / 2
        self.px, self.full = px, sky.size
        pad = 150
        self.x0, self.y0 = (np.floor(px.min(0)) - pad).astype(int)
        x1, y1 = (np.ceil(px.max(0)) + pad).astype(int)
        self.w, self.h = x1 - self.x0, y1 - self.y0
        gold = np.asarray(sky.levels[0].crop((self.x0, self.y0, x1, y1)), np.float32)
        lum = np.clip((gold[..., 0] - gold[..., 2]) / 90, 0, 1)[..., None]      # leaf, not lapis
        Y, X = np.mgrid[0:self.h, 0:self.w].astype(np.float32)
        order, seen = [], set()
        for line in m['lines']:
            for a, b in zip([None] + line, line):
                if a is not None:
                    order.append(('line', a, b))
                if b not in seen:
                    seen.add(b)
                    order.append(('star', b, b))
        self.parts = []
        for kind, a, b in order:
            p, q2 = px[a] - (self.x0, self.y0), px[b] - (self.x0, self.y0)
            d = q2 - p
            L = float(d @ d)
            s = np.clip(((X - p[0]) * d[0] + (Y - p[1]) * d[1]) / L, 0, 1) if L else 0.
            D = np.hypot(X - p[0] - s * d[0], Y - p[1] - s * d[1])
            if kind == 'star':
                core, halo = np.exp(-(D / 22) ** 4), .62 * np.exp(-(D / 30) ** 2) + .30 * np.exp(-(D / 78) ** 2)
            else:
                core, halo = np.exp(-(D / 7) ** 4) * .9, .26 * np.exp(-(D / 15) ** 2)
            light = lum * gold * core[..., None] * 1.25 + (WARM * halo[..., None]).astype(np.float32)
            self.parts.append((kind, light.astype(np.float32)))
        self.steps = len(self.parts)
        self._last = (None, None)

    def layer(self, lit: float) -> Image.Image:
        """lit 0..1 walks along the figure, star, line, star. Returned as a small picture of light."""
        lit = round(lit, 4)
        if self._last[0] != lit:
            total = np.zeros((self.h, self.w, 3), np.float32)
            for i, (_, light) in enumerate(self.parts):
                k = ease(i, i + 2.2, lit * (self.steps + 1.2))
                if k > 0:
                    np.maximum(total, light * k, out=total)
            self._last = (lit, Image.fromarray(np.clip(total, 0, 255).astype(np.uint8)))
        return self._last[1]

    def view(self, v, w, h, lit) -> np.ndarray:
        k, zoom = cam.warp(v, w, h, self.full)
        im, s = self.layer(lit), 1.
        shrink = 2 ** max(0, int(math.log2(max(zoom, 1)) + .3))
        if shrink > 1:
            im = im.resize((max(1, self.w // shrink), max(1, self.h // shrink)), Image.BOX)
        sx, sy = im.width / self.w, im.height / self.h
        a, b, c, d, e, f, g, i = k
        k = [(a - self.x0 * g) * sx, (b - self.x0 * i) * sx, (c - self.x0) * sx, (d - self.y0 * g) * sy, (e - self.y0 * i) * sy, (f - self.y0) * sy, g, i]
        return np.asarray(im.transform((w, h), Image.PERSPECTIVE, k, Image.BICUBIC), np.float32)


def add_light(F, L, k=1.):
    """Light adds, but never past white."""
    if k > 0:
        F += L * k * (1 - F / 300)


def close_up(light: Light, w, h, share_x=.56, share_y=.34, drop=.035, least=.66, lean=.10) -> np.ndarray:
    """A camera hanging in front of the mansion, its writing the right way up."""
    ref = cam.film_on_board(118.5)
    up, right = ref[6:9] * (1, 1, 0), ref[3:6] * (1, 1, 0)
    up, right = up / np.linalg.norm(up), right / np.linalg.norm(right)
    q = np.c_[cam.to_scene(light.pts), np.zeros(len(light.pts))]
    x, y = q @ right, q @ up
    tall = max(np.ptp(y) / share_y, np.ptp(x) / share_x * h / w, least)
    c = right * (x.max() + x.min()) / 2 + up * ((y.max() + y.min()) / 2 + drop * tall)
    fl = .82
    return cam.look(c + (0, 0, tall * fl) - up * tall * lean, c, up, fl)


# ---- the short film -----------------------------------------------------------------------------
def readable(when: datetime, timed: bool) -> str:
    return f'{when.year}.{when.month}.{when.day}' + (f' {when:%H:%M}' if timed else '')


def title_block(F, p, t0, t, k):
    H, W = F.shape[:2]
    u, x, m = min(W * 1.05, H) / 1.0, W * .085, p['mansion']
    u = min(W * 1.28, H)
    top = H * .115
    s = t - t0
    dim(F, x + W * .30, top + u * .045, W * .62, u * .19, .62 * k * ease(0, 1, s))
    latin = is_latin(p['name'])
    face, wt = (LATIN, 600) if latin else (SERIF, 600)
    px = fit(p['name'], u * (.078 if latin else .060), wt, .02 if latin else .10, face, W * .80)
    lay(F, p['name'], x, top, px, wt, .02 if latin else .10, face, INK, k, wipe=ease(0, 1.5, s))
    lay(F, f'{readable(p["when"], p["timed"])}　月在{m.zh}宿', x, top + u * .056, u * .0300, 600, .12, SERIF, GOLD, k, wipe=ease(.7, 2.1, s))
    lay(F, f'The Moon was in {the(m.en)}', x, top + u * .096, u * .0320, 600, .02, LATIN, INK * .96, k * .94, wipe=ease(1.1, 2.6, s))


def the(en):
    return {'Extended Net': 'the Extended Net', 'Emptiness': 'Emptiness'}.get(en, f'the {en}')


def subtitle(F, t):
    H, W = F.shape[:2]
    u = min(W * 1.30, H)
    for t0, d, zh, en in LINES:
        s, k = t - t0 + .1, 1 - ease(t0 + d + .35, t0 + d + .8, t)
        if s <= 0 or k <= 0:
            continue
        y0 = int(H * .80)
        g = np.clip((np.arange(y0, H) / H - .80) / .10, 0, 1)
        F[y0:] *= (1 - .5 * g * g * (3 - 2 * g) * k * ease(0, .6, s))[:, None, None].astype(np.float32)
        room = W * .90
        a = fit(zh, u * .0345, 600, .10, SERIF, room)
        b = fit(en, u * .0300, 600, .01, LATIN, room)
        lay(F, zh, W / 2, H * .895, a, 600, .10, SERIF, INK, k, 'c', ease(0, 1.0, s))
        lay(F, en, W / 2, H * .895 + u * .046, b, 600, .01, LATIN, INK * .96, k * .92, 'c', ease(.25, 1.4, s))


def end_card(W, H, p) -> np.ndarray:
    """Type only, on black; faded in over the last frames."""
    F = np.zeros((H, W, 3), np.float32)
    u, m = min(W * 1.28, H), p['mansion']
    latin = is_latin(p['name'])
    face, wt, tr = (LATIN, 600, .02) if latin else (SERIF, 500, .14)
    px = fit(p['name'], u * (.074 if latin else .058), wt, tr, face, W * .82)
    lay(F, p['name'], W / 2, H * .40, px, wt, tr, face, INK, 1, 'c', shade=0)
    lay(F, f'月在{m.zh}宿', W / 2, H * .40 + u * .060, u * .0300, 500, .22, SERIF, GOLD, 1, 'c', shade=0)
    lay(F, m.en, W / 2, H * .40 + u * .100, u * .0320, 500, .04, LATIN, INK * .92, .9, 'c', shade=0)
    brand(F, W / 2, H * .64, min(W * .46, H * .52), 1)
    return F


def pipe_in(path, start, frames, vf, w, h):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{start:.4f}', '-i', str(path), '-frames:v', str(frames), '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)


def short_film(p: dict, out: Path, ratio='3:4', crf=19, still: float | None = None):
    W, H = RATIOS[ratio]
    sky = Ceiling()
    light = Light(sky, p['mansion'].zh)
    near, card = close_up(light, W, H), end_card(W, H, p)
    wide = W / H > 1.05
    go, land = 115.0, (119.2 if wide else 120.4)              # when the camera lets go, and when it meets the film's own
    swap = (land - .15, land + .75)                           # ceiling picture to film: once the two agree, before any eave shows
    gone = cam.SKY[p['mansion'].zh].get('hidden', 999.)       # the well's rim comes between
    total = round(LENGTH * FPS)
    first_plate = round((swap[0] - PLATE_FROM) * FPS)
    n_plate = round((OUT - swap[0]) * FPS) + 1
    crop = f'scale=-2:{H}:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,crop={W}:{H}'
    times = range(total) if still is None else [round((still - IN) * FPS)]
    plate = None
    enc = None if still is not None else subprocess.Popen([
        'ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', str(ART / 'edition.m4a'),
        '-map', '0:v', '-map', '1:a', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1', '-c:v', 'libx264', '-preset', 'medium', '-crf', str(crf),
        '-maxrate', '9M', '-bufsize', '18M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart',
        '-metadata', f'title={p["name"]} · 月在{p["mansion"].zh}宿', '-metadata', 'comment=flowith.io · Star data CC BY-SA 4.0, Stellarium (Sun Shuwei) and HYG v4.1', '-c:a', 'copy', '-t', f'{total / FPS:.4f}', str(out)], stdin=subprocess.PIPE)
    for i in times:
        t = IN + i / FPS
        F = None
        if t < OUT:
            film = cam.film_on_board(t)
            q = min(1, max(0, (t - go) / (land - go)))
            q = q * q * q * (q * (6 * q - 15) + 10)
            drift = near.copy()
            drift[:3] = drift[:3] + drift[9:12] * .030 * (t - IN) / (go - IN) * (1 - q)
            v = cam.blend(drift, film, q, .50) if q < 1 else film
            mix = ease(*swap, t)
            if mix < 1:
                F = sky.view(v, W, H)
                F *= .62 + .24 * math.sin(math.pi * q) ** 2     # the sky waits in the dark for its one lit house
            if mix > 0:
                if plate is None:
                    j = round((t - PLATE_FROM) * FPS)
                    plate = pipe_in(ART / 'plate.mp4', j / FPS, 9999, crop, W, H)
                raw = plate.stdout.read(W * H * 3)
                if len(raw) < W * H * 3:
                    raise SystemExit('assets/plate.mp4 ended early; fetch the assets again.')
                P = np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(np.float32)
                F = P if F is None else F * (1 - mix) + P * mix
            F = np.array(F)
            lit = ease(IN + .5, IN + .6, t) * min(1, max(0, (t - IN - .7) / 2.9))
            if lit > 0:
                breathe = 1 + .06 * math.sin((t - IN) * 2.1)
                add_light(F, light.view(v, W, H, lit), breathe * (1 - .25 * ease(go, land, t)) * (1 - ease(gone - .5, gone, t)))
            k = 1 - ease(115.6, 116.6, t)
            title_block(F, p, 112.3, t, k) if t > 112.3 and k > 0 else None
            subtitle(F, t)
            F *= ease(IN, IN + 1.0, t) * (1 - ease(OUT - 1.3, OUT - .1, t))
        else:
            F = np.zeros((H, W, 3), np.float32)
        k = ease(OUT - .7, OUT + .7, t) * (1 - ease(IN + LENGTH - .7, IN + LENGTH - .05, t))
        if k > 0:
            F += card * k
        F = np.clip(F + .5, 0, 255).astype(np.uint8)
        if still is not None:
            Image.fromarray(F).save(out, quality=92)
        else:
            enc.stdin.write(F.tobytes())
    if plate:
        plate.stdout.close()
        plate.terminate()
    if enc:
        enc.stdin.close()
        if enc.wait():
            raise SystemExit('ffmpeg could not write the film.')


# ---- cards --------------------------------------------------------------------------------------
def odds(share):
    n = 1 / share
    return int(round(n, -2)) if n > 200 else round(n)


def card(p: dict, out: Path, size=(1620, 2160)):
    W, H = size
    sky, m = Ceiling(), p['mansion']
    light = Light(sky, m.zh)
    v = close_up(light, W, H, .60, .40, -.115, .80, .05)
    F = sky.view(v, W, H)
    F *= .74
    add_light(F, light.view(v, W, H, 1.))
    y = np.clip((np.arange(H) / H - .56) / .22, 0, 1)
    F *= (1 - .97 * y * y * (3 - 2 * y))[:, None, None].astype(np.float32)
    x = W * .085
    lay(F, m.zh, x - W * .012, H * .845, H * .150, 300, 0, SERIF, INK)
    x2 = x + H * .150 + W * .055
    latin = is_latin(p['name'])
    face, wt, tr = (LATIN, 600, .01) if latin else (SERIF, 600, .08)
    room = W * .925 - x2
    lay(F, p['name'], x2, H * .766, fit(p['name'], H * (.046 if latin else .037), wt, tr, face, room), wt, tr, face, INK)
    s = f'{readable(p["when"], p["timed"])}　月在{m.zh}宿'
    lay(F, s, x2, H * .803, fit(s, H * .0205, 600, .10, SERIF, room), 600, .10, SERIF, GOLD)
    s = f'The Moon was in {the(m.en)}'
    lay(F, s, x2, H * .832, fit(s, H * .0225, 600, .01, LATIN, room), 600, .01, LATIN, INK * .94)
    n = odds(m.share)
    F[int(H * .8995):int(H * .8995) + 2, int(x):int(W - x)] += (GOLD * .32).astype(np.float32)
    lay(F, f'约 {n:,} 人里有一位', x, H * .932, H * .0165, 500, .10, SERIF, INK * .92)
    lay(F, f'about one person in {n:,}', x, H * .955, H * .0185, 500, .01, LATIN, INK * .80)
    brand(F, W - x - W * .125, H * .938, W * .25, .95)
    Image.fromarray(np.clip(F + .5, 0, 255).astype(np.uint8)).save(out, quality=93, subsampling=0, dpi=(300, 300))


def together(folk: list[dict], out: Path, size=(2160, 2700)):
    """Everyone on one sky."""
    W, H = size
    sky = Ceiling()
    ref = cam.film_on_board(118.5)
    up = ref[6:9] * (1, 1, 0)
    up /= np.linalg.norm(up)
    right = np.cross((0, 0, -1), up)
    tall = 2 * 1.74 * H / W * 1.02
    c = -up * tall * .055
    fl = 2.4
    v = cam.look(c + np.array((0, 0, tall * fl)), c, up, fl)
    F = sky.view(v, W, H)
    F *= .60
    groups: dict[str, list[dict]] = {}
    for p in folk:
        groups.setdefault(p['mansion'].zh, []).append(p)
    lights = {zh: Light(sky, zh) for zh in groups}
    px, boxes, figures = H * .0165, [], []
    for L in lights.values():
        q = np.c_[cam.to_scene(L.pts), np.zeros(len(L.pts))] - c
        x, y = W / 2 + q @ right / tall * H, H / 2 - q @ up / tall * H
        figures.append((x, y))
        boxes += [(a - px, b - px, a + px, b + px, 1) for a, b in zip(x, y)]
    labels = []
    for (zh, ps), (x, y) in sorted(zip(groups.items(), figures), key=lambda g: g[1][1].min()):
        names = [p['name'] for p in ps][:4] + ([f'+{len(ps) - 4}'] if len(ps) > 4 else [])
        s, s2 = '　'.join(names), f'{zh}宿 · {ps[0]["mansion"].en}'
        w = max(words(s, px, 700, .06)[4], words(s2, px * .84, 600, .02)[4])
        # around the figure, wherever the fewest stars and names are in the way, and never nearer to someone else's stars
        spots, mx, my = [], (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
        for far in (0, .7, 1.4, 2.4, 3.6):
            g = px * far
            left, right_, up_, down = x.min() - w / 2 - px * 1.8 - g, x.max() + w / 2 + px * 1.8 + g, y.min() - px * 3.0 - g, y.max() + px * 2.6 + g
            for tx, ty in [(mx, down), (mx, up_), (right_, my), (left, my), (right_, down - px), (left, down - px), (right_, up_ + px), (left, up_ + px)]:
                tx, ty = min(max(tx, W * .05 + w / 2), W * .95 - w / 2), min(max(ty, H * .04), H * .87)
                box = (tx - w / 2 - px * .8, ty - px * 1.4, tx + w / 2 + px * .8, ty + px * 2.1, 8)
                hit = sum(max(0, min(box[2], b[2]) - max(box[0], b[0])) * max(0, min(box[3], b[3]) - max(box[1], b[1])) * b[4] for b in boxes)
                gap = lambda a, b: np.hypot(np.maximum(np.abs(a - tx) - w / 2, 0), np.maximum(np.abs(b - ty - px * .3) - px, 0)).min()
                mine = gap(x, y)
                near = max(0, mine * 1.35 + px * .3 - min((gap(a, b) for a, b in figures if a is not x), default=1e9))
                spots.append((hit + (g * .4 + near * 6) * px, len(spots), tx, ty, box))
        _, _, tx, ty, box = min(spots)
        boxes.append(box)
        labels.append((s, s2, tx, ty))
        dim(F, tx, ty, w * .8 + px * 2, px * 4.2, .72)
    for L in lights.values():
        add_light(F, L.view(v, W, H, 1.), 1.25)
    y = np.clip((np.arange(H) / H - .84) / .10, 0, 1)
    F *= (1 - .85 * y * y * (3 - 2 * y))[:, None, None].astype(np.float32)
    for s, s2, tx, ty in labels:
        lay(F, s, tx, ty, px, 700, .06, SERIF, INK, 1, 'c')
        lay(F, s2, tx, ty + px * 1.45, px * .84, 600, .02, SERIF, GOLD, 1, 'c')
    lay(F, '同一片天', W * .07, H * .925, H * .030, 500, .20, SERIF, INK)
    lay(F, 'One sky, ' + (f'{len(folk)} of us' if len(folk) > 2 else 'both of us'), W * .07, H * .955, H * .021, 600, .02, LATIN, INK * .9)
    brand(F, W * .93 - W * .125, H * .936, W * .25, .95)
    Image.fromarray(np.clip(F + .5, 0, 255).astype(np.uint8)).save(out, quality=93, subsampling=0, dpi=(300, 300))


# ---- everything ---------------------------------------------------------------------------------
def slug(name, used):
    s = re.sub(r'[^\w\-]+', '-', name, flags=re.U).strip('-_') or 'someone'
    n, k = s, 2
    while n.lower() in used:
        n, k = f'{s}-{k}', k + 1
    used.add(n.lower())
    return n


def make(job):
    kind, p, path, ratio = job
    {'film': lambda: short_film(p, path, ratio), 'card': lambda: card(p, path), 'sky': lambda: together(p, path)}[kind]()
    return str(path)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('people', nargs='*', help='"Name 1998-11-02 [21:40] [+08:00]", several separated by commas, or a .csv / .txt / .json file')
    a.add_argument('--out', default='out')
    a.add_argument('--ratio', default='3:4', choices=RATIOS)
    a.add_argument('--cards-only', action='store_true', help='skip the films')
    a.add_argument('--jobs', type=int, default=max(1, min(3, (os.cpu_count() or 2) // 3)))
    a.add_argument('--still', type=float, help=argparse.SUPPRESS)
    o = a.parse_args()
    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    asked = ', '.join(o.people).strip()
    if not asked:
        film = next((f for f in (HERE / 'film.mp4', HERE.parent / 'film.mp4', ART / 'film.mp4') if f.is_file()), None)
        if not film:
            raise SystemExit('The original film is a release download: python3 fetch.py film')
        shutil.copyfile(film, out / 'film.mp4')
        print(out / 'film.mp4')
        return
    folk = people(o.people[0] if len(o.people) == 1 else asked)
    if not folk:
        raise SystemExit('Nobody to light a mansion for. Write: Mia 1998-11-02')
    if len(folk) > 60:
        raise SystemExit('Sixty people at a time, please.')
    for p in folk:
        name, p['name'] = p['name'], printable(p['name']) or f'{p["mansion"].zh}宿'
        if sum(c.isalpha() for c in name) > sum(c.isalpha() for c in p['name']):
            print(f'"{name}" has letters these typefaces do not carry, so it is set as "{p["name"]}". Try it in Latin letters or Chinese characters.')
    if o.still is not None:
        short_film(folk[0], out / 'still.jpg', o.ratio, still=o.still)
        return
    used, jobs, notes = set(), [], []
    for p in folk:
        s, m = slug(p['name'], used), p['mansion']
        jobs.append(('card', p, out / f'{s}.jpg', o.ratio))
        if not o.cards_only:
            jobs.append(('film', p, out / f'{s}.mp4', o.ratio))
        notes.append({'name': p['name'], 'born': p['when'].isoformat(timespec='minutes'), 'mansion': f'{m.zh}宿', 'english': m.en, 'one_in': odds(m.share),
                      'files': [f'{s}.jpg'] + ([] if o.cards_only else [f'{s}.mp4']), 'close_call': (not p['timed']) and (m.depth < .25 or m.depth > .75)})
    if len(folk) > 1:
        jobs.append(('sky', folk, out / 'together.jpg', o.ratio))
    with ProcessPoolExecutor(min(o.jobs, len(jobs))) as pool:
        for path in pool.map(make, jobs):
            print(path, flush=True)
    (out / 'result.json').write_text(json.dumps(notes, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    for n in notes:
        print(f"{n['name']}: the Moon was in {n['mansion']} ({n['english']}), about one person in {n['one_in']:,}" + (' · near a border, add the birth time to be sure' if n['close_call'] else ''))


if __name__ == '__main__':
    main()
