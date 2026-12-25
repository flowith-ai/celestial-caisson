#!/usr/bin/env python3
"""Fetch the large files that do not live in the repository.

  python3 fetch.py film        the finished film, for editions/ and for watching
  python3 fetch.py web         the film streams and the places to look around on the website
  python3 fetch.py renderer    Open Image Denoise 2.5.1, needed to render frames
  python3 fetch.py samples     the orchestral samples behind the score (VSCO 2 CE, CC0, about 150 MB)
  python3 fetch.py font        LXGW WenKai TC, needed to redraw the star chart (OFL 1.1)
"""
from __future__ import annotations
import hashlib, json, platform, shutil, sys, tarfile, tempfile, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RELEASE = 'https://github.com/flowith-ai/celestial-caisson/releases/download/v1.0.0/'
OIDN = 'https://github.com/RenderKit/oidn/releases/download/v2.5.1/oidn-2.5.1.'
SUMS = json.loads((ROOT / 'checksums.json').read_text())


def get(url: str, to: Path) -> Path:
    want = SUMS.get(url.rsplit('/', 1)[-1])
    if to.is_file() and to.stat().st_size and (not want or hashlib.sha256(to.read_bytes()).hexdigest() == want):
        return to
    to.parent.mkdir(parents=True, exist_ok=True)
    part = to.with_name(to.name + '.part')
    for tries in range(3):
        try:
            with urllib.request.urlopen(url, timeout=60) as r, open(part, 'wb') as f:
                shutil.copyfileobj(r, f, 1 << 20)
            break
        except OSError as e:
            if tries == 2:
                raise SystemExit(f'Could not download {url}: {e}')
    if want and hashlib.sha256(part.read_bytes()).hexdigest() != want:
        part.unlink()
        raise SystemExit(f'{to.name} does not match its checksum. Nothing was kept.')
    part.replace(to)
    print(to.relative_to(ROOT), f'{to.stat().st_size / 1e6:.1f} MB', flush=True)
    return to


def unpack(pack: Path, to: Path):
    root = to.resolve()
    with tarfile.open(pack) as t:
        for m in t.getmembers():
            if not (root / m.name).resolve().is_relative_to(root):
                raise SystemExit('Unexpected path in the archive.')
        t.extractall(root)
    pack.unlink()


def film():
    get(RELEASE + 'celestial-caisson.mp4', ROOT / 'film.mp4')


def web():
    for name in ('hd.mp4', 'film.mp4', 'tall.mp4', 'first.jpg'):
        get(RELEASE + 'web-' + name, ROOT / 'web/dist/film' / name)
    look = ROOT / 'web/dist/look'
    if not (look / 'gate/look.json').is_file():
        unpack(get(RELEASE + 'web-look-3.tar', look / 'web-look-3.tar'), look)


def renderer():
    here = {'Darwin': 'arm64.macos' if platform.machine() == 'arm64' else 'x86_64.macos', 'Linux': 'x86_64.linux'}.get(platform.system())
    if not here:
        raise SystemExit('The renderer runs on macOS and Linux.')
    home = ROOT / 'renderer/oidn' / ('arm64.macos' if platform.system() == 'Darwin' else 'x86_64.linux')
    if (home / 'lib').is_dir():
        return
    with tempfile.TemporaryDirectory() as d:
        pack = get(f'{OIDN}{here}.tar.gz', ROOT / 'renderer/oidn' / f'{here}.tar.gz')
        unpack(pack, Path(d))
        home.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(next(Path(d).iterdir())), home)


def samples():
    j = json.loads((ROOT / 'sound/samples.json').read_text())
    raw = j['source'].replace('github.com', 'raw.githubusercontent.com') + '/' + j['commit'] + '/'
    with ThreadPoolExecutor(6) as p:
        list(p.map(lambda f: get(raw + urllib.parse.quote(f), ROOT / 'sound/samples' / f.rsplit('/', 1)[-1]), j['files']))


def font():
    get('https://raw.githubusercontent.com/google/fonts/main/ofl/lxgwwenkaitc/LXGWWenKaiTC-Bold.ttf', ROOT / 'stars/fonts/LXGWWenKaiTC-Bold.ttf')


if __name__ == '__main__':
    todo = {f.__name__: f for f in (film, web, renderer, samples, font)}
    if len(sys.argv) < 2 or any(a not in todo for a in sys.argv[1:]):
        raise SystemExit(__doc__.strip())
    for a in sys.argv[1:]:
        todo[a]()
