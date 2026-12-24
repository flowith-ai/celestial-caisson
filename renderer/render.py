#!/usr/bin/env python3
"""Opens page/ in headless Chrome, renders frame by frame and pipes the pixels to ffmpeg.

  python3 render.py --size 3840x1608 --n 24 --procs 2 --out seg/        the whole film in segments; run it again to resume
  python3 render.py --size 1280x536 --n 6 --frames 0:2136:3 --fps 10 --out draft.mp4
  python3 render.py --size 1920x804 --n 24 --frames 100,400,900 --out stills/ --png
"""
import signal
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
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, quote

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dn import Dn

A = argparse.ArgumentParser()
A.add_argument('--size', default='1920x804')
A.add_argument('--n', type=int, default=16)
A.add_argument('--procs', type=int, default=1)
A.add_argument('--frames', default='0:4800')
A.add_argument('--fps', type=int, default=30)
A.add_argument('--out', required=True)
A.add_argument('--png', action='store_true')
A.add_argument('--crf', default='12')
A.add_argument('--preset', default='medium')
A.add_argument('--seg', type=int, default=89)
A.add_argument('--angle', default=os.environ.get('ANGLE', 'metal' if sys.platform == 'darwin' else 'vulkan'))
A.add_argument('--limit', type=float, default=1e9)
A.add_argument('--q', default='')
A.add_argument('--hard', type=float, default=1e9)
A.add_argument('--soft', action='store_true')
A.add_argument('--maxrate', default='')
A.add_argument('--wait', type=float, default=150)
A.add_argument('--pick', default='')
a = A.parse_args()
W, H = map(int, a.size.split('x'))
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, 'page')
T0 = time.time()
CH = (
    os.environ.get('CHROME')
    or next((shutil.which(n) for n in ('google-chrome', 'chromium', 'chromium-browser', 'chrome') if shutil.which(n)), None)
    or next(
        iter(
            sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/Google Chrome for Testing')))[::-1]
            + sorted(glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome')))[::-1]
            + glob.glob('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
        ),
        None,
    )
    or sys.exit('Chrome was not found. Point CHROME at the executable.')
)
fr = [int(x) for x in a.frames.split(',')] if ',' in a.frames or ':' not in a.frames else list(range(*map(int, a.frames.split(':'))))
segs = os.path.isdir(a.out) or a.out.endswith('/')
if segs:
    os.makedirs(a.out, exist_ok=True)
ENC = lambda p: [
    'ffmpeg',
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    f'{W}x{H}',
    '-r',
    str(a.fps),
    '-i',
    '-',
    '-vf',
    'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    a.preset,
    '-crf',
    a.crf,
    *(['-maxrate', a.maxrate, '-bufsize', f"{int(a.maxrate.rstrip('M')) * 2}M"] if a.maxrate else []),
    '-x264-params',
    'aq-mode=3:deblock=-1,-1',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-color_range',
    'tv',
    '-movflags',
    '+faststart',
    p,
]
group = {}  # frame -> the file it belongs to
if a.png:
    todo = [f for f in fr if not os.path.exists(os.path.join(a.out, f'{f:04d}.png'))]
elif segs:
    todo = []
    for i in [int(k) * a.seg for k in a.pick.split(',')] if a.pick else range(0, len(fr), a.seg):  # --pick 56,55,54: only these segments, in this order
        p = os.path.join(a.out, f'{i // a.seg:03d}.mp4')
        g = fr[i : i + a.seg]
        if os.path.exists(p):
            continue
        for f in g:
            group[f] = (p, g)
        todo += g
else:
    todo = list(fr)
    for f in fr:
        group[f] = (a.out, fr)
dn = Dn(W, H)
print('[denoise]', dn.type, flush=True)
lock = threading.Condition()
queue = list(todo)
out = {}
got = {}
wr = {}
left = set(todo)
ms = []
gpu = []
saved = []
when = []
fin = threading.Event()
ending = []
own = {}
bad = {}
tries = {}


def write(f, px):  # feed each segment's ffmpeg in order; the file gets its real name only when complete
    if a.png:
        p = os.path.join(a.out, f'{f:04d}.png')
        subprocess.run(
            [
                'ffmpeg',
                '-v',
                'error',
                '-y',
                '-f',
                'rawvideo',
                '-pix_fmt',
                'rgba',
                '-s',
                f'{W}x{H}',
                '-i',
                '-',
                '-frames:v',
                '1',
                '-pix_fmt',
                'rgb24',
                p,
            ],
            input=px,
            check=True,
        )
        return
    p, g = group[f]
    w = wr.setdefault(p, {'n': 0, 'hold': {}, 'pr': None, 'lk': threading.Lock()})
    with w['lk']:
        w['hold'][f] = px
        while w['n'] < len(g) and g[w['n']] in w['hold']:
            if not w['pr']:
                w['tmp'] = p + '.part.mp4'
                w['pr'] = subprocess.Popen(ENC(w['tmp']), stdin=subprocess.PIPE)
            w['pr'].stdin.write(w['hold'].pop(g[w['n']]))
            w['n'] += 1
        if w['n'] == len(g) and w['pr']:
            w['pr'].stdin.close()
            assert w['pr'].wait() == 0
            w['pr'] = None
            os.replace(w['tmp'], p)


class S(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *x):
        pass

    def say(self, b, t='application/json', c=200):
        self.send_response(c)
        self.send_header('Content-Type', t)
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def job(self, who=0):
        with lock:
            if time.time() - T0 > a.limit and not ending:  # out of time: finish the segments already begun, leave the rest for next time
                ending.append(1)
                half = {group[f][0] for f in todo if f not in queue} & {group[f][0] for f in queue} if segs and not a.png else set()
                queue[:] = [f for f in queue if group[f][0] in half] if half else []
                print(f'[time] {len(queue)} more frames to close the open segments', flush=True)
            if queue:
                f = queue.pop(0)
            else:
                old = [k for k, t in out.items() if k in left and time.time() - t > 90]
                f = old[0] if old else -1
            if f >= 0:
                out[f] = time.time()
                own[f] = who
        return {'f': f, 'n': a.n}

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        who = int(q.get('id', ['0'])[0])
        if u.path == '/lost':
            bad[who] = 'context lost'
            return self.say(b'1')
        if u.path == '/hello':
            gpu.append(q['gpu'][0])
            print('[gpu]', q['gpu'][0], f'{time.time() - T0:.0f} s', flush=True)
            return self.say(json.dumps(self.job(who)).encode())
        if u.path == '/next':
            return self.say(json.dumps(self.job(who)).encode())
        if u.path == '/done':
            return self.say(b'1')
        p = os.path.normpath(PAGE + ('/index.html' if u.path == '/' else u.path))
        if not p.startswith(PAGE) or not os.path.isfile(p):
            return self.say(b'', c=404)
        self.say(
            open(p, 'rb').read(),
            {
                'html': 'text/html',
                'js': 'text/javascript',
                'css': 'text/css',
                'json': 'application/json',
                'webp': 'image/webp',
                'png': 'image/png',
            }.get(p.rsplit('.', 1)[-1], 'application/octet-stream'),
        )

    def do_POST(self):
        q = parse_qs(urlparse(self.path).query)
        n = int(self.headers['Content-Length'])
        b = bytearray(n)
        v = memoryview(b)
        i = 0
        while i < n:
            k = self.rfile.readinto(v[i:])
            if not k:
                return
            i += k
        if self.path.startswith('/dn'):
            v.release()
            return self.say(dn.run(b), 'application/octet-stream')
        assert n == W * H * 4
        f = int(q['i'][0])
        who = int(q.get('id', ['0'])[0])
        k = b[1 :: 4 * 1013]
        if len(set(k)) < 2 and tries.get(f, 0) < 3:
            tries[f] = tries.get(f, 0) + 1
            bad[who] = f'frame {f} came back flat'
            return self.say(b'1')  # there is film grain, so even a black frame is never perfectly flat
        with lock:
            new = f in left
            left.discard(f)
            ms.append(int(q['ms'][0]))
        if new:
            write(f, b)
            with lock:
                saved.append(f)
                when.append(time.time())
        if len(ms) % 100 == 0:
            print(f'[render] {len(ms)}/{len(todo)} · {sum(ms[-100:]) / 100:.0f} ms a frame · {time.time() - T0:.0f} s', flush=True)
        self.say(b'1')
        if len(saved) == len(todo) or ending and not queue and all(f not in left for f in out):
            fin.set()  # done means written, not merely received


signal.signal(signal.SIGTERM, lambda *x: sys.exit(1))
signal.signal(signal.SIGHUP, lambda *x: sys.exit(1))
if not todo:
    print('nothing left to render')
    sys.exit()
ThreadingHTTPServer.request_queue_size = 128  # the default of 5 drops connections when several browsers fetch files at once, and the page waits for ever
sv = ThreadingHTTPServer(('127.0.0.1', 0), S)
port = sv.server_address[1]
sv.daemon_threads = True
threading.Thread(target=sv.serve_forever, daemon=True).start()
me = f'http://127.0.0.1:{port}'
dirs = []
ps = []
born = []
again = 0
NP = min(a.procs, len(todo))


def launch(i, re=0):
    d = tempfile.mkdtemp(prefix='chr')
    dirs.append(d)
    g = (
        ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        if a.soft
        else [f'--use-angle={a.angle}']
        + (['--enable-features=Vulkan', '--disable-vulkan-surface'] if a.angle == 'vulkan' else [])
        + (['--use-gl=angle', '--disable-software-rasterizer'] if sys.platform != 'darwin' and not a.soft else [])
    )
    return subprocess.Popen(
        [
            CH,
            '--headless=new',
            '--no-sandbox',
            '--disable-gpu-sandbox',
            '--enable-gpu',
            '--ignore-gpu-blocklist',
            '--disable-gpu-process-crash-limit',
            '--disable-dev-shm-usage',
            '--mute-audio',
            '--no-first-run',
            '--use-mock-keychain',
            '--password-store=basic',
            '--no-default-browser-check',
            '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding',
            '--disable-gpu-watchdog',
            '--hide-scrollbars',
            '--enable-logging=stderr',
            '--window-size=800,600',
            f'--user-data-dir={d}',
            *g,
            f'{me}/?film={quote(me)}&id={i}&re={re}&w={W}&h={H}&' + a.q,
        ],
        stdout=subprocess.DEVNULL,
        stderr=open(os.path.join(d, 'log'), 'w'),
    )


for i in range(NP):
    ps.append(launch(i))
    born.append(time.time())


def tail(cmd):
    try:
        return subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=10).stdout[-1500:]
    except Exception as e:
        return str(e)


def revive():  # a browser that lost its GPU, died or hung is replaced, and its frames go back in the queue
    global again
    now = time.time()
    for i in range(NP):
        with lock:
            mine = [f for f, w in own.items() if w == i and f in left and f not in queue]
            stuck = [f for f in mine if now - out.get(f, now) > 240]
        why = bad.get(i) or ('browser exited' if ps[i].poll() is not None else '') or (f'frame {stuck[0]} is stuck' if stuck else '')
        if not why or fin.is_set():
            continue
        again += 1
        print(f'[restart] browser {i}: {why}, {len(mine)} frames back in the queue, {now - T0:.0f} s', flush=True)
        d = [x for x in dirs if f'--user-data-dir={x}' in ps[i].args][0]
        with open('lost.log', 'a') as o:
            o.write(
                f'==== {time.strftime("%H:%M:%S")} browser {i}: {why}\n'
                + ''.join(open(os.path.join(d, 'log'), errors='replace').readlines()[-30:])
                + (
                    tail('nvidia-smi; dmesg 2>/dev/null | grep -iE "nvrm|xid|oom|killed" | tail -12; free -m | head -2')
                    if sys.platform != 'darwin'
                    else ''
                )
            )
        ps[i].kill()
        ps[i].wait()
        bad.pop(i, None)
        with lock:
            queue[:0] = sorted(mine)
            for f in mine:
                out.pop(f, None)
                own.pop(f, None)
        ps[i] = launch(i, 1)
        born[i] = time.time()


try:
    while not fin.wait(2):
        if time.time() - T0 > min(a.limit + 150, a.hard):
            print('[stop] out of time')
            break
        if not saved and any('Uncaught' in l for d in dirs for l in open(os.path.join(d, 'log'), errors='replace')):
            print('[stop] the page raised an error')
            break
        if gpu and again < 12:
            revive()
        if not saved and (not gpu) and time.time() - T0 > a.wait or all(p.poll() is not None for p in ps):
            for d in dirs:
                print(''.join(l for l in open(os.path.join(d, 'log'), errors='replace') if 'CONSOLE' in l or 'ERROR' in l)[-3000:])
            print('[stop] the browser never started')
            break
finally:
    for p in ps:
        p.kill()
    for p in ps:
        p.wait()
    for d in dirs:
        L = [l for l in open(os.path.join(d, 'log'), errors='replace') if 'CONSOLE' in l]
        L and print('[page]', *L[:6])
        shutil.rmtree(d, ignore_errors=True)
print('[ms per frame]', ms[:24])
again and print(f'[restart] {again} browser restarts, see lost.log')
print(
    f'[done] {len(saved)}/{len(todo)} frames in {time.time() - T0:.0f} s, median {sorted(ms)[len(ms) // 2] if ms else 0} ms, {(len(when) - 1) / max(.01, max(when) - min(when)) if len(when) > 1 else 0:.2f} frames a second'
)
sys.exit(0 if len(saved) == len(todo) else 1)
