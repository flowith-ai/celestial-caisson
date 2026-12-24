# Cut the narration into sentences, place them on the picture's clock and mix them with the score. python3 mix.py -> narration.wav, soundtrack.wav, ../titles/sentences.json
import subprocess
import json
import numpy as np
import wave
import sys
import os

H = os.path.dirname(os.path.abspath(__file__))
os.chdir(H)
SR = 48000
DUR = 160.0
SRC = [
    (0.0, 3.95),
    (4.70, 11.60),
    (12.70, 15.75),
    (16.40, 23.30),
    (24.10, 28.70),
    (29.15, 35.80),
    (36.60, 42.30),
    (43.05, 48.40),
    (49.45, 53.90),
    (54.70, 57.15),
    (57.95, 64.10),
    (65.50, 68.70),
    (69.28, 72.31),
]  # where each sentence starts and ends in the recording
L = [l.rstrip('\n').split('|') for l in open('narration.txt')]
assert len(L) == len(SRC)
raw = subprocess.run(
    [
        'ffmpeg',
        '-v',
        'error',
        '-i',
        'narration.mp3',
        '-af',
        'highpass=f=70,equalizer=f=220:t=q:w=1:g=1.2,equalizer=f=3200:t=q:w=1.2:g=1.4,deesser=i=.25',
        '-ac',
        '1',
        '-ar',
        str(SR),
        '-f',
        'f32le',
        '-',
    ],
    capture_output=True,
).stdout
v = np.frombuffer(raw, np.float32)
o = np.zeros(int(DUR * SR), np.float32)
J, SUB = [], []
for (t, zh, en), (a, b) in zip(L, SRC):
    s = v[int(a * SR) : int(b * SR)].copy()
    e = np.abs(s) > 0.012
    i, j = np.argmax(e), len(s) - np.argmax(e[::-1])
    s = s[max(0, i - int(0.03 * SR)) : min(len(s), j + int(0.25 * SR))]
    n = int(0.02 * SR)
    s[:n] *= np.linspace(0, 1, n)
    m = int(0.2 * SR)
    s[-m:] *= np.linspace(1, 0, m) ** 1.5
    act = s[np.abs(s) > 0.02]
    s *= 0.105 / np.sqrt((act**2).mean())
    p = int(float(t) * SR)
    assert p + len(s) <= len(o)
    o[p : p + len(s)] += s
    J.append({'t': float(t), 'd': round(len(s) / SR, 2), 'zh': zh, 'en': en})
    z, n_ = [x for x in zh.split('。') if x], en.split(' / ')
    assert len(z) == len(n_), zh  # two sentences in one take: split at the longest pause
    if len(z) == 1:
        SUB.append({'t': float(t), 'd': J[-1]['d'], 'zh': z[0], 'en': n_[0]})
        continue
    b = int(0.02 * SR)
    q = np.array([np.abs(s[i : i + b]).max() for i in range(0, len(s) - b, b)]) < 0.012
    best, run = (0, 0), 0
    for i, v_ in enumerate(q[: int(len(q) * 0.85)]):
        run = run + 1 if v_ else 0
        best = max(best, (run, i)) if i > len(q) * 0.2 else best
    e1, s2 = (best[1] - best[0]) * 0.02, best[1] * 0.02
    SUB += [
        {'t': float(t), 'd': round(e1, 2), 'zh': z[0], 'en': n_[0], 'joined': 1},
        {'t': round(float(t) + s2, 2), 'd': round(J[-1]['d'] - s2, 2), 'zh': z[1], 'en': n_[1]},
    ]
rng = np.random.default_rng(3)
k = int(1.6 * SR)
ir = lambda: rng.standard_normal(k) * np.exp(-np.arange(k) / (0.30 * SR)) * np.minimum(1, np.arange(k) / (0.012 * SR))  # a little of the air of an exhibition hall
from scipy.signal import fftconvolve, butter, sosfilt

lp = butter(2, [250, 3600], 'band', fs=SR, output='sos')
W = []
for _ in range(2):
    r = sosfilt(lp, ir())
    r /= np.sqrt((r**2).sum())
    W.append(o + 0.13 * fftconvolve(o, r)[: len(o)])
W = np.stack(W, 1).astype(np.float32)
W = np.tanh(W * 1.15) / 1.15
q = subprocess.run(
    ['ffmpeg', '-v', 'error', '-i', 'score.wav', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True
).stdout
M = np.frombuffer(q, np.float32).reshape(-1, 2)[: len(o)].copy()
M = np.pad(M, ((0, len(o) - len(M)), (0, 0)))
g = np.zeros(len(o), np.float32)
for x in J:
    g[int(max(0, x['t'] - 0.25) * SR) : int((x['t'] + x['d'] + 0.1) * SR)] = 1
h = int(0.9 * SR)
w = np.hanning(h)
g = fftconvolve(g, w / w.sum(), 'same')
mx = M * (10 ** (-6.5 * g / 20))[:, None] + W


def out(n, a):
    a = np.clip(a, -1, 1)
    f = wave.open(n, 'wb')
    f.setnchannels(2)
    f.setsampwidth(3)
    f.setframerate(SR)
    i = (a * 8388607).astype('<i4').reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3]
    f.writeframes(i.tobytes())
    f.close()


out('narration.wav', W)
pk = np.abs(mx).max()
print('peak', pk)
out('mix.tmp.wav', mx * min(1, 0.97 / pk))
json.dump(SUB, open('../titles/sentences.json', 'w'), ensure_ascii=False, indent=0)
subprocess.run(
    [
        'ffmpeg',
        '-v',
        'error',
        '-y',
        '-i',
        'mix.tmp.wav',
        '-af',
        'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000',
        '-c:a',
        'pcm_s24le',
        'soundtrack.wav',
    ]
)
for a, b in zip(SUB, SUB[1:] + [{'t': DUR}]):
    print(a['t'], '->', round(a['t'] + a['d'], 1), 'gap', round(b['t'] - a['t'] - a['d'], 1), a['zh'])
os.remove('mix.tmp.wav')
