#!/usr/bin/env python3
"""Stops the film at one moment and captures the place it is in, so the website can look around there.

  python3 around.py hall                     writes ../web/dist/look/hall
  python3 around.py hall --size 128 --n 4    a quick look at the result

The camera stays where it is and looks at the six faces of a cube. The pearl then takes eleven positions around the
viewer, plus the one it has in the film, and what it adds to each face is stored on its own. The website blends those
layers, so the light can follow a hand. Raw captures go to seg/around/ and an interrupted run picks up from there.
"""
import argparse
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dn import Dn

# t: second of the film. up: which way is up, the sky or the top of the film frame. r, far: how far the pearl should and
# may be, in the units of the scene. el, els: preferred height of its orbit in degrees, and the range it may use.
# orb: its radius. kq, kn: its light. gain, dim: exposure of that light, and how dark the place gets without it.
# lim: how far down and up one can look. tilt: where the view settles; None keeps the angle of the film.
# scene: settings of the scene that differ from the film. trails: how bright the star trails are that the website draws
# live around the axis of the sky, so the faces leave the sky empty (trail=-1). stars: how wide the chart is spread over the
# empty dark behind the viewer, and how bright. vault: the whole chart overhead, with its lines: how wide, how bright the
# stars and the lines are, and the colour of the sky. word: the line of narration being spoken
# at that second, as start and end; its clip is look/<place>/word.m4a.
PLACES = {
    'gold': dict(t=3.4, up='sky', r=0.52, far=0.9, el=-16, els=(-34, 2), fill=0.7, orb=0.02, kq=1.15, kn=0, film=False, lim=(-62, 26), tilt=None, gain=2, dim=(0.22, 0.5), word=(2.15, 6.44)),
    'gate': dict(t=7.3, up='sky', r=0.4, far=0.62, el=-4, els=(-16, 10), fill=0.62, orb=0.012, kq=0.7, kn=0, film=False, lim=(-52, 72), tilt=-3, gain=1.05, dim=(0.24, 0.52), scene=dict(fk=0), vault=(1.5, 6, 1.5, (0.016, 0.042, 0.165))),
    'cloud': dict(t=45, up='sky', r=40, far=46, el=-16, els=(-26, -4), fill=0.8, orb=0.985, kq=0, kn=0, film=True, lim=(-66, 77), tilt=None, gain=1, dim=(0.3, 0.62), word=(42.95, 47.6)),
    'hall': dict(t=57, up='sky', r=5.2, far=7, el=-5, els=(-14, 6), fill=0.72, orb=0.2, kq=95, kn=8, film=True, lim=(-58, 72), tilt=3, gain=1.6, dim=(0.3, 0.62), word=(54.55, 57.7)),
    'wheel': dict(t=86.6, up='film', r=12, far=16, el=-7, els=(-24, 12), fill=0.66, orb=0.34, kq=900, kn=20, film=True, lim=(-75, 75), tilt=None, gain=1.3, dim=(0.3, 0.62), stars=(1.55, 2.4)),
    'real': dict(t=123.4, up='sky', r=0.6, far=0.8, el=14, els=(-6, 34), fill=0.7, orb=0.012, kq=1.5, kn=0, film=True, lim=(-24, 86), tilt=34, gain=3, dim=(0.26, 0.52), word=(121.35, 124.62)),
    'star': dict(t=113.5, up='sky', r=0.62, far=0.75, el=-27, els=(-40, -16), fill=0.6, orb=0.02, kq=4.6, kn=0, film=True, lim=(-80, 84), tilt=-16, gain=1.5, dim=(0.5, 0.95),
        scene=dict(wide=60, trail=-1, lit=0.12, pearl=0, fk=0), trails=0.55, word=(110.35, 116.6)),
}
STOPS = 11
LUMA = np.array([0.2126, 0.7152, 0.0722], 'f4')
CUBE = (1, 3, 4, 5, 0, 2)  # our faces go forward, right, back, left, up, down; a WebGL cube map wants +x -x +y -y +z -z
TYPES = {'html': 'text/html', 'js': 'text/javascript', 'json': 'application/json', 'png': 'image/png', 'jpg': 'image/jpeg'}


def chrome():
    names = ('google-chrome', 'chromium', 'chromium-browser', 'chrome')
    places = (
        '~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/Google Chrome for Testing',
        '~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    )
    found = [os.environ.get('CHROME')] + [shutil.which(n) for n in names] + [p for g in places for p in sorted(glob.glob(os.path.expanduser(g)))[::-1]]
    return next((p for p in found if p), None) or sys.exit('Chrome was not found. Point CHROME at the executable.')


def camera(t):
    """The camera of the film at second t, straight from line.js."""
    code = """
      const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : any), apply: () => any, construct: () => any });
      globalThis.document = { getElementById: () => ({ getContext: () => any }) };
      const { at } = await import(process.argv[1]);
      console.log(JSON.stringify(at(Number(process.argv[2]))[0][0]));
    """
    out = subprocess.check_output(['node', '--input-type=module', '-e', code, 'file://' + HERE + '/page/line.js', str(t)], text=True)
    return json.loads(out.splitlines()[0])


def unit(v):
    return v / np.linalg.norm(v)


def text(v):
    return ','.join(f'{c:.6f}' for c in v)


class Room:
    """A camera that stays put and photographs the six faces around it."""

    def __init__(s, t, up, size, n, pad=0.06):
        k = s.k = camera(t)
        s.t, s.n, s.size = t, n, size
        s.N = round(size * (1 + 2 * pad) / 8) * 8  # a margin, so the denoiser and the bloom see past each edge
        s.eye = np.array(k['eye'], float)
        z = unit(np.array(k['at'], float) - s.eye)
        x = unit(np.cross(z, k.get('up', [0, 0, 1])))
        y = np.cross(x, z)
        c, q = np.cos(k.get('roll', 0)), np.sin(k.get('roll', 0))
        s.film = np.array([x * c + y * q, y * c - x * q, z])  # right, up and forward of the film frame
        if up == 'film':
            r, u, f = s.film
        else:
            u = np.array([0, 0, 1.0])
            h = z if abs(z[2]) < 0.98 else -s.film[1] * np.sign(z[2])
            f = unit(np.array([h[0], h[1], 0]))
            r = np.cross(f, u)
        s.f, s.r, s.u = f, r, u
        s.faces = [(f, u), (r, u), (-f, u), (-r, u), (u, -f), (-u, f)]
        level = unit(np.cross(z, u)) if abs(z @ u) < 0.9999 else r
        s.pitch = float(np.arcsin(np.clip(z @ u, -1, 1)))
        s.roll = 0.0 if up == 'sky' and abs(z[2]) >= 0.98 else float(np.arctan2(s.film[0] @ np.cross(level, z), s.film[0] @ level))
        s.dn = Dn(s.N, s.N)
        s.raw, s.done, s.count, s.took, s.browser = {}, {}, 0, [], chrome()
        me = s

        class Desk(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(q, *_):
                pass

            def handle(q):
                try:
                    super().handle()
                except ConnectionError:
                    pass

            def say(q, body, kind='application/json', code=200):
                q.send_response(code)
                q.send_header('Content-Type', kind)
                q.send_header('Content-Length', str(len(body)))
                q.end_headers()
                q.wfile.write(body)

            def do_GET(q):
                path = q.path.split('?')[0]
                part = path.split('/')
                if len(part) > 3 and part[1] == 'j':
                    if part[3] == 'lost' and part[2] in me.done:
                        me.done[part[2]].set()
                    return q.say(json.dumps({'f': round(me.t * 30), 'n': me.n}).encode() if part[3] == 'hello' else b'{"f":-1}')
                file = os.path.normpath(HERE + '/page' + ('/index.html' if path == '/' else path))
                if not file.startswith(HERE + '/page/') or not os.path.isfile(file):
                    return q.say(b'', code=404)
                with open(file, 'rb') as f:
                    q.say(f.read(), TYPES.get(file.rsplit('.', 1)[-1], 'application/octet-stream'))

            def do_POST(q):
                body = bytearray(q.rfile.read(int(q.headers['Content-Length'])))
                part = q.path.split('?')[0].split('/')
                if part[3] != 'dn':
                    return q.say(b'1')
                me.raw[part[2]] = body
                q.say(bytes(me.N * me.N * 8), 'application/octet-stream')
                me.done[part[2]].set()

        s.desk = ThreadingHTTPServer(('127.0.0.1', 0), Desk)
        s.desk.daemon_threads = True
        threading.Thread(target=s.desk.serve_forever, daemon=True).start()
        s.url = f'http://127.0.0.1:{s.desk.server_address[1]}'

    def shoot(s, i, **extra):
        """Colour, albedo and normals of face i. Chrome sometimes fails to start, so a silent one is replaced."""
        for _ in range(5):
            t0 = time.time()
            raw = s.once(i, max(25, 5 * max(s.took[-24:])) if len(s.took) > 1 else 400, extra)
            if raw is not None:
                s.took.append(time.time() - t0)
                return raw
        raise SystemExit('Chrome did not return a picture.')

    def once(s, i, wait, extra):
        look, up = s.faces[i]
        s.count += 1
        job = str(s.count)
        s.done[job] = threading.Event()
        ask = {'film': f'{s.url}/j/{job}', 'w': s.N, 'h': s.N, 'real': int(s.k['s'] in ('real', 'gold')), 'tiles': 8, 'cf': text(s.film @ look), 'cu': text(s.film @ up)}
        ask |= {'fl': 0.5 * s.size / s.N, 'shx': 0, 'ap': 0, 'sh': 0, **extra}
        home = tempfile.mkdtemp()
        flags = ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--use-mock-keychain', '--password-store=basic']
        flags += ['--use-angle=' + os.environ.get('ANGLE', 'metal' if sys.platform == 'darwin' else 'vulkan'), '--user-data-dir=' + home]
        page = s.url + '/?' + '&'.join(f'{a}={quote(str(b), safe="")}' for a, b in ask.items())
        run = subprocess.Popen([s.browser, *flags, page], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        s.done[job].wait(wait)
        run.terminate()
        run.wait()
        shutil.rmtree(home, ignore_errors=True)
        return s.raw.pop(job, None)

    def clean(s, raw):
        return np.frombuffer(s.dn.run(raw), 'f2').reshape(s.N, s.N, 4)[::-1, :, :3]

    def plain(s, raw):
        return np.frombuffer(raw, 'f2', s.N * s.N * 4).reshape(s.N, s.N, 4)[::-1, :, :3]

    def crop(s, a):
        m = (s.N - s.size) // 2
        return a[m : m + s.size, m : m + s.size]


def orbit(c, room, depth):
    """Where the pearl stops: at each bearing, the height and distance with the clearest view and nothing in the way."""
    n, size = room.N, room.size
    a = (np.arange(n) + 0.5 - n / 2) / (size / 2)
    rays = [look + a[None, :, None] * np.cross(look, up) - a[:, None, None] * up for look, up in room.faces]
    v = np.concatenate([(q / np.linalg.norm(q, axis=-1, keepdims=True)).reshape(-1, 3) for q in rays])
    reach = np.concatenate([d.ravel() for d in depth])
    az, el = np.arctan2(v @ room.r, v @ room.f), np.degrees(np.arcsin(np.clip(v @ room.u, -1, 1)))
    here = lambda p: [float(p @ room.r), float(p @ room.f), float(p @ room.u)]
    stops = []
    for k in range(STOPS):
        turn = 2 * np.pi * k / STOPS
        off = np.degrees(np.abs((az - turn + np.pi) % (2 * np.pi) - np.pi))
        tries = []
        for e in range(c['els'][0], c['els'][1] + 1, 2):
            beside = reach[(off < 17) & (np.abs(el - e) < 7)].min()
            behind = reach[(off < 5) & (np.abs(el - e) < 5)].min()
            far = min(c['fill'] * behind, 0.86 * beside, c['far'])
            tries.append((3 * np.log(far / c['r']) ** 2 + ((e - c['el']) / 16) ** 2, far, np.radians(e)))
        _, far, e = min(tries)
        p = far * (np.cos(e) * (np.cos(turn) * room.f + np.sin(turn) * room.r) + np.sin(e) * room.u)
        stops.append({'d': here(p), 'key': (room.eye + p).tolist()})
    if c['film']:
        key = [0, 0, 2.345] if room.k['s'] == 'real' else room.k['key']
        stops.append({'d': here(np.array(key) - room.eye), 'key': key, 'film': True})
    else:  # no pearl in this shot, so it starts as a spark straight ahead
        stops.append({**stops[0], 'film': False})
    return stops


def capture(name, c, raw, size, n):
    os.makedirs(raw, exist_ok=True)
    keep = lambda f, make: np.load(f) if os.path.exists(f) else (np.save(f, make()), print(os.path.basename(f), flush=True), np.load(f))[2]
    scale = 0.2 if name in ('gold', 'gate', 'real') else 0.05  # the depth view stores distances scaled down, to fit half floats
    small = Room(c['t'], c['up'], 256, 1)
    depth = [keep(f'{raw}/depth{i}.npy', lambda: small.plain(small.shoot(i, dbg=6)))[..., 0].astype('f4') / scale for i in range(6)]
    stops = orbit(c, small, depth)
    big = Room(c['t'], c['up'], size * 2, n * 2)
    film = stops[-1]
    dark = {'pk': text(film['key']), 'kq': c['kq'], 'ghost': 1, 'kx': 1e-7} if c['film'] else {}
    scene = c.get('scene', {})
    base = [keep(f'{raw}/base{i}.npy', lambda: big.clean(big.shoot(i, **dark, **scene))) for i in range(6)]
    room = Room(c['t'], c['up'], size, n)

    def light(i):
        """The same random paths with the pearl lit and unlit; the difference is its light alone."""
        out = np.zeros((len(stops), room.N, room.N, 3), 'f2')
        unlit, count = None, room.N * room.N * 4
        for j, w in enumerate(stops):
            if w.get('film') is False:
                continue
            ask = {'pk': text(w['key']), 'ghost': 1, 'kq': c['kq'], **scene}
            ask |= {'kq': 0.06 if name == 'real' else 0} if w.get('film') else {'kn': c['kn'], 'orbr': c['orb']}
            unlit = unlit or room.shoot(i, **ask, kx=1e-6)
            lit = np.frombuffer(room.shoot(i, **ask, kx=1), 'f2').copy()
            lit[:count] = np.maximum(lit[:count].astype('f4') - np.frombuffer(unlit, 'f2', count), 0)
            out[j] = room.clean(bytearray(lit.tobytes()))
        return out

    return stops, depth, big, base, room, [keep(f'{raw}/light{i}.npy', lambda: light(i)) for i in range(6)]


def encode(x):
    x = np.maximum(x, 0)
    return np.clip((x / (1 + x)) ** (1 / 2.2) * 255 + 0.5, 0, 255).astype('u1')


def shrink(a, n):
    while a.shape[0] > n:
        a = (a[::2, ::2].astype('f4') + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    return a


def around_us(n):
    """Directions through every texel of six faces, in face order; axes are right, forward, up."""
    g = (np.arange(n) + 0.5) / n * 2 - 1
    x, y = np.meshgrid(g, -g)
    o = np.ones_like(x)
    v = np.stack([np.stack(f, -1) for f in ((x, o, y), (o, -x, y), (-x, -o, y), (-o, x, y), (x, -y, o), (x, y, -o))])
    return (v / np.linalg.norm(v, axis=-1, keepdims=True)).astype('f4')


def scatter(c, big, base, depth):
    """Fill the empty dark with the stars of the chart, fading out towards the film frame so the cut back never shows."""
    n, size = big.N, big.size
    with open(HERE + '/../web/dist/data/stars.json') as f:
        chart = json.load(f)['s']
    ease = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    f, r, u = np.eye(3)
    for i, (z, x, y) in enumerate(((f, r, u), (r, -f, u), (-f, -r, u), (-r, f, u), (u, r, -f), (-u, r, f))):
        void = np.asarray(Image.fromarray(((depth[i] > 1180) * 255).astype('u1')).resize((n, n), 1)) / 255.0
        for px, py, mag, *_ in chart:
            off, turn = np.hypot(px, py) * c['stars'][0], np.arctan2(py, px)
            v = np.array([-np.cos(off), np.sin(off) * np.cos(turn), np.sin(off) * np.sin(turn)])
            w = v @ z
            if w < 0.5:
                continue
            sx, sy = v @ x / w * size / 2 + n / 2, n / 2 - v @ y / w * size / 2
            glow = ease((np.degrees(np.arccos(v[0])) - 58) / 16) * c['stars'][1] * 2.512 ** (-(mag - 3) * 0.55)
            if glow < 1e-3 or not (4 < sx < n - 5 and 4 < sy < n - 5):
                continue
            wide = 1.15 + 0.25 * max(0, 3 - mag)
            x0, y0 = int(sx) - 4, int(sy) - 4
            yy, xx = np.mgrid[y0 : y0 + 9, x0 : x0 + 9]
            spot = np.exp(-((xx - sx) ** 2 + (yy - sy) ** 2) / (2 * wide * wide)) * void[y0 : y0 + 9, x0 : x0 + 9] * glow
            base[i][y0 : y0 + 9, x0 : x0 + 9] += spot[..., None] * np.array([1.0, 0.78, 0.46], 'f4')


def vault(c, big, base, depth):
    """Hang the chart of the caisson overhead: gold stars and lines on a sky that deepens to its blue. Kept out of the film frame."""
    n, size = big.N, big.size
    with open(HERE + '/../web/dist/data/stars.json') as f:
        chart = json.load(f)
    span, bright, line, blue = c['vault']
    ease = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))

    def overhead(x, y):
        off, turn = np.hypot(x, y) * span, np.arctan2(y, x)
        return np.array([np.sin(off) * np.cos(turn), np.sin(off) * np.sin(turn), np.cos(off)])

    stars = [(overhead(x, y), mag) for x, y, mag, *_ in chart['s']]
    f, r, u = np.eye(3)
    g = (np.arange(n) + 0.5 - n / 2) / (size / 2)
    gx, gy = np.meshgrid(g, -g)
    for i, (z, x, y) in enumerate(((f, r, u), (r, -f, u), (-f, -r, u), (-r, f, u), (u, r, -f), (-u, r, f))):
        void = np.asarray(Image.fromarray((((depth[i] > 37.5) & (depth[i] < 295)) * 255).astype('u1')).resize((n, n), 1)) / 255.0  # a ray that hits nothing reads 40 here
        look = z + gx[..., None] * x + gy[..., None] * y
        look /= np.linalg.norm(look, axis=-1, keepdims=True)
        aside, high = np.degrees(np.arccos(np.clip(look[..., 0], -1, 1))), np.degrees(np.arcsin(np.clip(look[..., 2], -1, 1)))
        show = (np.maximum(ease((aside - 50) / 16), ease((high - 25) / 14)) * void).astype('f4')
        base[i] += (show * ease((high - 14) / 42))[..., None] * (np.array(blue, 'f4') - base[i])
        sheet = Image.new('L', (n * 2, n * 2))
        pen = ImageDraw.Draw(sheet)
        spot = lambda v: (n + v @ x / (v @ z) * size, n - v @ y / (v @ z) * size)
        for _, path in chart['l']:
            for a, b in zip(path, path[1:]):
                a, b = stars[a][0], stars[b][0]
                far = np.linalg.norm(a - b)
                gap = min(0.3, 0.011 / max(far, 1e-6))  # stop a little short of the stars
                k = np.linspace(gap, 1 - gap, max(2, int(far * 24)) + 1)[:, None]
                way = a * (1 - k) + b * k
                way /= np.linalg.norm(way, axis=1, keepdims=True)
                for p, q in zip(way, way[1:]):
                    if p @ z > 0.45 and q @ z > 0.45:
                        pen.line([spot(p), spot(q)], fill=255, width=3)
        lines = np.asarray(sheet.resize((n, n), Image.BICUBIC)).astype('f4') / 255
        base[i] += (lines * show * line)[..., None] * np.array([1.0, 0.54, 0.13], 'f4')
        for v, mag in stars:
            if v @ z < 0.5:
                continue
            sx, sy = n / 2 + v @ x / (v @ z) * size / 2, n / 2 - v @ y / (v @ z) * size / 2
            if not (12 < sx < n - 13 and 12 < sy < n - 13):
                continue
            big_one = max(0, 4.2 - mag)
            wide, glow = 1.25 + 0.3 * big_one, bright * 2.512 ** (0.42 * min(big_one, 3.5)) * (1 if mag < 5.5 else 0.7)
            x0, y0 = int(sx) - 11, int(sy) - 11
            box = np.s_[y0 : y0 + 23, x0 : x0 + 23]
            yy, xx = np.mgrid[box]
            d2 = (xx - sx) ** 2 + (yy - sy) ** 2
            shape = np.exp(-d2 / (2 * wide * wide)) + 0.02 * np.exp(-d2 / (32 * wide))
            base[i][box] += (shape * show[box] * glow)[..., None] * np.array([1.0, 0.64, 0.24], 'f4')


def bloom(big, base):
    """The film's own glow in seven widths. The broad ones are summed over the sphere, so they carry across the edges."""
    keep, size, n = 0.62, big.size, 64
    share = [(1 - keep) * keep**i for i in range(6)] + [keep**6]
    width = [0.0015, 0.0033, 0.0065, 0.013, 0.027, 0.054, 0.108]  # radians
    v = around_us(n)
    flat = v.reshape(-1, 3)
    area = (np.abs(v).max(-1) ** 3).ravel()
    low = np.stack([shrink(big.crop(f), n) for f in base]) if size >= n else sys.exit('--size is too small.')
    low = low.reshape(-1, 3)
    broad = np.zeros_like(low)
    for k in (4, 5, 6):
        for a in range(0, len(flat), 4096):
            w = np.exp((flat[a : a + 4096] @ flat.T - 1) / width[k] ** 2) * area
            broad[a : a + 4096] += share[k] * (w @ low) / w.sum(1, keepdims=True)
    g = (np.arange(-1, n + 1) + 0.5) / n * 2 - 1  # one texel past each edge, taken from the neighbouring face
    x, y = np.meshgrid(g, -g)
    o = np.ones_like(x)
    rim = np.ones((n + 2, n + 2), bool)
    rim[1:-1, 1:-1] = False
    at = np.clip((np.arange(size) + 0.5) / size * n + 0.5, 0, n + 0.999)
    lo = np.minimum(at.astype(int), n)
    mix = (at - lo).astype('f4')
    out = []
    for i, f in enumerate(((x, o, y), (o, -x, y), (-x, -o, y), (-o, x, y), (x, -y, o), (x, y, -o))):
        d = np.stack(f, -1)
        d /= np.linalg.norm(d, axis=-1, keepdims=True)
        p = np.zeros((n + 2, n + 2, 3), 'f4')
        p[1:-1, 1:-1] = broad.reshape(6, n, n, 3)[i]
        p[rim] = broad[(d[rim].astype('f4') @ flat.T).argmax(1)]
        rows = p[lo] * (1 - mix[:, None, None]) + p[lo + 1] * mix[:, None, None]
        broadly = rows[:, lo] * (1 - mix[None, :, None]) + rows[:, lo + 1] * mix[None, :, None]
        near = sum(share[k] * gaussian_filter(np.minimum(base[i], 60), (width[k] * size / 2,) * 2 + (0,), truncate=3) for k in range(4))
        out.append(big.crop(base[i]) * 0.9 + (big.crop(near) + broadly) * 0.1 * np.array([1.05, 0.98, 0.88], 'f4'))
    return out


def pack(c, out, stops, depth, big, base, room, lights):
    os.makedirs(out, exist_ok=True)
    save = lambda a, name, q: Image.fromarray(a).save(f'{out}/{name}.webp', quality=q, method=6)
    fit = lambda a, w, h: np.asarray(Image.fromarray(a).resize((w, h), Image.BICUBIC))
    base = [f.astype('f4') * big.k.get('ev', 1) for f in base]
    if c.get('stars'):
        scatter(c, big, base, depth)
    if c.get('vault'):
        vault(c, big, base, depth)
    base = bloom(big, base)
    for j, i in enumerate(CUBE):
        save(encode(base[i]), f'b{j}', 90)
        save(fit(encode(base[i]), big.size * 3 // 4, big.size * 3 // 4), f'm{j}', 86)  # for phones
    size, gains = room.size, [1 if w.get('film') else c['gain'] for w in stops]
    for k, gain in enumerate(gains):  # brightness per position, six faces in a row; the colour is shared by all of them
        faces = [encode(room.crop(lights[i][k].astype('f4')) @ LUMA * gain) for i in CUBE]
        save(np.concatenate(faces, 1), f'l{k}', 82)
        save(np.concatenate([fit(f, size * 3 // 4, size * 3 // 4) for f in faces], 1), f's{k}', 80)
    hue = []
    for i in CUBE:
        a = sum(shrink(room.crop(lights[i][k].astype('f4')), size // 2) * gain for k, gain in enumerate(gains))
        a = np.stack([gaussian_filter(a[..., q], 1.0) for q in range(3)], -1) + np.array([1.25, 0.97, 0.55], 'f4') * 2e-3
        hue.append(a / (a @ LUMA)[..., None])
    save(np.clip(np.sqrt(np.concatenate(hue, 1) / 4) * 255 + 0.5, 0, 255).astype('u1'), 'hue', 86)
    away = float(np.mean([np.hypot(*w['d'][:2]) for w in stops if 'film' not in w]))
    rad = np.pi / 180
    look = {'t': big.t, 'fl': big.k['fl'], 'pitch': big.pitch, 'roll': big.roll, 'tilt': big.pitch if c['tilt'] is None else c['tilt'] * rad}
    look |= {'lim': [v * rad for v in c['lim']], 'u': away / 40, 'orb': big.k.get('orbr') or 0, 'orb2': c['orb'], 'dim': c['dim']}
    look['p'] = [[round(v, 4) for v in w['d']] for w in stops]
    if c.get('vault'):
        look['vault'] = 1
    if c.get('trails'):
        axis = unit(np.array([0.10, 1, 0.24]))  # the pole of dome() in page/star.js
        look['sky'] = [round(float(axis @ v), 5) for v in (big.r, big.u, big.f)] + [c['trails']]
    if c.get('word'):
        look['word'] = c['word']
    with open(out + '/look.json', 'w') as f:
        json.dump(look, f)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('place', choices=PLACES)
    p.add_argument('--size', type=int, default=1024, help='side of a light face; the base is twice as large')
    p.add_argument('--n', type=int, default=24, help='passes for the light; the base gets twice as many')
    p.add_argument('--out')
    a = p.parse_args()
    spot = PLACES[a.place]
    pack(spot, a.out or f'{HERE}/../web/dist/look/{a.place}', *capture(a.place, spot, f'{HERE}/seg/around/{a.place}-{a.size}-{a.n}', a.size, a.n))
