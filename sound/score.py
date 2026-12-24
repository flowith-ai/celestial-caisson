# The sound of one take. No beat: long tones on real instruments (VSCO 2 CE, CC0), with gongs, bronze bells and timber on the turns of the picture. 160 seconds with a beginning and an end. Sections keep their own clocks: new time = A + (t - B) * C, switched by at_().
import numpy as np
import os
import subprocess
import sys
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt, resample_poly

SR = 48000
DUR = 160.0
N = int(round(SR * DUR))
PAD = int(SR * 14)
H = os.path.dirname(os.path.abspath(__file__))
R = np.random.default_rng(20261223)
C = {}


def load(k):
    if k not in C:
        b = subprocess.run(
            ['ffmpeg', '-v', 'error', '-i', os.path.join(H, 'samples', k + '.wav'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
            capture_output=True,
            check=True,
        ).stdout
        C[k] = np.frombuffer(b, np.float32).reshape(-1, 2).astype(np.float64)
    return C[k]


INST = {
    'cb': {45: 'BKCtbss_SusNV_A1_v1_rr1', 38: 'BKCtbss_SusNV_D1_v1_rr1', 28: 'BKCtbss_SusNV_E0_v1_rr1', 31: 'BKCtbss_SusNV_G0_v1_rr1'},
    'vc': {
        36: 'susvib_C1_v1_1',
        40: 'susvib_E1_v1_1',
        43: 'susvib_G1_v1_1',
        47: 'susvib_B1_v1_1',
        50: 'susvib_D2_v1_1',
        57: 'susvib_A2_v1_1',
    },
    'vcf': {50: 'susvib_D2_v3_1', 57: 'susvib_A2_v3_1'},
    'va': {
        50: 'ViolaEns_susvib_D2_v1_1',
        55: 'ViolaEns_susvib_G2_v1_1',
        59: 'ViolaEns_susvib_B2_v1_1',
        62: 'ViolaEns_susvib_D3_v1_1',
        65: 'ViolaEns_susvib_F3_v1_1',
        69: 'ViolaEns_susvib_A3_v1_1',
    },
    'vn': {
        57: 'VlnEns_susVib_A2_v1',
        62: 'VlnEns_susVib_D3_v1',
        66: 'VlnEns_susVib_F#3_v1',
        69: 'VlnEns_susVib_A3_v1',
        72: 'VlnEns_susVib_C4_v1',
        76: 'VlnEns_susVib_E4_v1',
        79: 'VlnEns_susVib_G4_v1',
        83: 'VlnEns_susVib_B4_v1',
        86: 'VlnEns_susVib_D5_v1',
    },
    'fl': {69: 'LDFlute_susNV_A3_v1_1', 72: 'LDFlute_susNV_C4_v1_1', 76: 'LDFlute_susNV_E4_v1_1', 64: 'LDFlute_susNV_E3_v1_1'},
    'hn': {50: 'MOHorn_sus_D2_v1_1', 43: 'MOHorn_sus_G1_v1_1', 57: 'MOHorn_sus_A2_v1_1'},
    'og': {36: 'NT5_PedalQuiet_064_rr1', 42: 'NT5_PedalQuiet_070_rr1', 54: 'NT5_Man3Quiet_140_rr1'},
    'hp': {45: 'KSHarp_A2_mf', 38: 'KSHarp_D2_mf', 52: 'KSHarp_E3_mf', 62: 'KSHarp_D4_mf', 69: 'KSHarp_A4_mf'},
    'gl': {91: 'glock_medium_G5', 96: 'glock_medium_C6', 79: 'glock_medium_G4'},
}
BUS = {k: np.zeros((N + PAD, 2)) for k in ('dry', 'sky', 'hall', 'well', 'dome')}
ss = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
db = lambda v: 10 ** (v / 20)
CK = [0.0, 0.0, 1.0]


def at_(a=0.0, b=0.0, c=1.0):
    CK[:] = [a, b, c]


def put(x, t, sends):  # into the reverbs
    i = int(round((CK[0] + (t - CK[1]) * CK[2]) * SR))
    if i < 0:
        x = x[-i:]
        i = 0
    for k, g in sends.items():
        b = BUS[k]
        n = min(len(x), len(b) - i)
        b[i : i + n] += x[:n] * g


def rate(x, r):  # change pitch (filter first, then interpolate)
    n = int((len(x) - 2) / r)
    p = np.arange(n) * r
    i = p.astype(int)
    f = (p - i)[:, None]
    return x[i] * (1 - f) + x[i + 1] * f


def pan(x, p):
    a = (p + 1) * np.pi / 4
    m = x.mean(1)
    s = (x[:, 0] - x[:, 1]) * 0.5
    return np.stack([m * np.cos(a) * 1.414 + s, m * np.sin(a) * 1.414 - s], 1)


def near(inst, m):
    k = min(INST[inst], key=lambda q: abs(q - m))
    return load(INST[inst][k]), 2 ** ((m - k) / 12)


def pad(inst, m, t0, t1, g, at=2.5, rl=3.0, p=0.0, sends=None, glen=2.6, wob=5):
    # long tones: grains from the steady part of a sample, laid over each other, so it sounds like a section playing and never like a loop
    t1 = t0 + (t1 - t0) * CK[2]
    x, r = near(inst, m)
    a, b = int(0.9 * SR), len(x) - int(1.2 * SR)
    rms = np.sqrt((x[a:b] ** 2).mean())
    out = np.zeros((int((t1 - t0 + rl + 1) * SR), 2))
    gl = int(glen * SR)
    w = np.hanning(gl)[:, None]
    hop = gl // 4
    j = -hop * 3
    while j < len(out):
        rr = r * 2 ** (R.normal(0, wob) / 1200)
        need = int(gl * rr) + 4
        s = R.integers(a, max(a + 1, b - need))
        y = rate(x[s : s + need], rr)[:gl]
        k = min(len(y), len(out) - max(j, 0))
        lo = max(-j, 0)
        if k > 0:
            y = pan(y, np.clip(p + R.uniform(-0.3, 0.3), -1, 1)) * w[: len(y)]
            seg = y[lo : lo + len(out) - max(j, 0)]
            out[max(j, 0) : max(j, 0) + len(seg)] += seg
        j += hop
    t = np.arange(len(out)) / SR
    e = ss(0, at, t) * (1 - ss(t1 - t0, t1 - t0 + rl, t))
    put(out / rms * 0.1 * db(g - (3 if inst in ('cb', 'og') else 1.5)) * e[:, None] / 1.6, t0, sends or {'sky': 1.0, 'dry': 0.25})


def hit(name, t, g, r=1.0, p=0.0, sends=None, cut=0.0, lp=0, rev=False, fade=0.0):
    x = load(name).copy()
    m = np.abs(x).max()
    x = x / m
    on = np.argmax(np.abs(x).max(1) > 0.03)
    x = x[on:]
    if r != 1:
        x = rate(x, r)
    if lp:
        x = sosfilt(butter(2, lp, fs=SR, output='sos'), x, axis=0)
    if rev:
        x = x[::-1].copy()
    if cut:
        x = x[: int(cut * SR)]
    f = int((fade or 0.4) * SR)
    f = min(f, len(x) // 2)
    x[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    put(pan(x, p) * db(g), t, sends or {'sky': 0.7, 'dry': 0.5})


def note(inst, m, t, g, p=0.0, sends=None, at=0.0, cut=0.0):
    g += {'hp': 5, 'gl': 8}.get(inst, 0)
    x, r = near(inst, m)
    x = rate(x, r)
    x = x / np.abs(x).max()
    on = np.argmax(np.abs(x).max(1) > 0.03)
    x = x[on:]
    if cut:
        x = x[: int(cut * SR)]
        f = int(min(1.4, cut * 0.5) * SR)
        x[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
    if at:
        k = int(at * SR)
        x[:k] *= np.linspace(0, 1, k)[:, None] ** 1.5
    put(pan(x, p) * db(g), t, sends or {'sky': 0.8, 'dry': 0.3})


def top(name, r=1.0):  # where this sample is loudest, in seconds
    x = np.abs(load(name)).max(1)
    n = SR // 5
    e = np.convolve(x, np.ones(n) / n, 'same')
    return (np.argmax(e) - np.argmax(x > x.max() * 0.03)) / SR / r


def noise(t0, t1, lo, hi, env, g, sends, sweep=None, rot=None):  # wind, mist, turning
    n = int((t1 - t0) * CK[2] * SR)
    t = np.arange(n) / SR / CK[2] + t0
    x = R.normal(0, 1, (n, 2))
    if sweep is None:
        x = sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
    else:  # a moving centre frequency: a few fixed bands crossfaded over time
        cs = np.geomspace(lo, hi, 7)
        y = np.zeros_like(x)
        c = np.log(sweep(t))
        st = np.log(cs[1] / cs[0])
        for q in cs:
            y += (
                sosfilt(butter(2, [q / 1.25, q * 1.25], 'band', fs=SR, output='sos'), x, axis=0)
                * np.clip(1 - np.abs(c - np.log(q)) / st, 0, 1)[:, None]
            )
        x = y
    x /= x.std() + 1e-9
    x *= (env(t) * 0.1 * db(g))[:, None]
    if rot is not None:
        a = np.sin(rot(t))
        x = np.stack([x[:, 0] * np.sqrt((1 - 0.8 * a) / 2 + 0.1), x[:, 1] * np.sqrt((1 + 0.8 * a) / 2 + 0.1)], 1)
    put(x, t0, sends)


def slow(t, f, ph):
    return 0.5 + 0.5 * np.sin(2 * np.pi * f * t + ph + 1.7 * np.sin(2 * np.pi * f * 0.37 * t + ph))


S1 = {'sky': 1.0, 'dry': 0.22}
HL = {'hall': 1.0, 'dry': 0.30}
W = {'well': 1.0, 'dry': 0.25}
D = {'dome': 1.0, 'dry': 0.12}

at_(0, 0, 0.772)
# ---- gold 0-8: one gong opens the picture, the low notes sink towards the heart of the vortex
hit('gong_hit_f', 0, -5.5, 0.84, 0, {'sky': 0.55, 'dry': 0.75}, fade=8)
hit('bdrum_mp_1', 0, -7, 0.8, 0, {'sky': 0.5, 'dry': 0.8})
hit('fx_long2_main', 0.02, -15, 0.5, -0.2, {'sky': 0.9, 'dry': 0.35}, lp=5200, fade=9)
hit('fx_long_1_main', 0.35, -20, 0.749, 0.35, S1, lp=6000, fade=6)
pad('cb', 38, -4.5, 12, -2, 5, 3, 0, S1)
pad('og', 38, -3.5, 28, -9, 5, 5, 0, S1)
pad('vc', 45, -1.5, 12.5, -6, 3, 3, -0.2, S1)
pad('vc', 50, 0.2, 13, -5, 1.2, 3, 0.2, S1)
pad('va', 57, 1, 13, -8, 3, 2.5, 0.3, S1)
pad('vn', 69, 3, 13.2, -12, 4, 2, -0.4, S1)
pad('vn', 76, 5.5, 13.4, -14, 4, 2, 0.4, S1)
pad('hn', 50, 6, 13, -11, 3.5, 2, 0, S1)
for t, m, p in [(2.6, 62, -0.5), (4.9, 69, 0.4), (6.6, 74, -0.2), (8.3, 64, 0.5), (9.7, 69, -0.4)]:
    note('hp', m, t, -17, p, S1)
hit('fx3_short_r03_main', 5.8, -22, 0.667, 0.6, S1, lp=5000)
hit('fx2_short_r07_main', 8.9, -23, 0.5, -0.6, S1, lp=4500)
# gold mist 7-10: breath rising; when it clears we are right above the well
noise(
    9.6,
    15.5,
    180,
    5200,
    lambda t: ss(9.6, 12.7, t) ** 1.6 * (1 - ss(12.9, 15.2, t)),
    -3,
    {'sky': 0.7, 'dry': 0.5},
    sweep=lambda t: 260 * np.exp(2.7 * ss(9.8, 13, t)) * np.exp(-1.2 * ss(13, 15.4, t)),
    rot=lambda t: t * 1.7,
)
hit(
    'susp_hit_softmall_roll2_cresc',
    13.4 - top('susp_hit_softmall_roll2_cresc') / 0.772,
    -15,
    1,
    0,
    {'sky': 0.6, 'dry': 0.4},
    lp=7000,
    fade=2,
)
at_()
# ---- mirror 10-24: the well is quiet, only low notes and distant timber; at 13.6 the pearl touches the water, one drop; at 17.6 through the surface and down
hit('bdrum_p_1', 10.35, -9, 0.72, 0, {'well': 0.9, 'dry': 0.5})
hit('gong_hit_mp', 10.35, -13, 0.6, 0.1, W, fade=9)
for i, m, a, b, g, p in [
    ('cb', 38, 9.7, 18, -2, 0),
    ('vc', 45, 9.9, 17.8, -8, -0.3),
    ('vc', 50, 10.1, 17.8, -9, 0.3),
    ('vn', 76, 10.5, 17.6, -17, -0.5),
    ('vn', 81, 13.7, 18.2, -17, 0.5),
    ('va', 57, 13.8, 18, -12, 0.2),
]:
    pad(i, m, a, b, g, 1.6, 2.2, p, W)
for m, d, g in [(98, 0, -17), (93, 0.09, -21), (86, 0.21, -23), (105, 0.02, -27)]:
    note('gl', m, 13.6 + d, g, 0, {'well': 1.0, 'sky': 0.5, 'dry': 0.3})
note('hp', 50, 13.6, -9, 0, W)
note('hp', 62, 13.66, -13, 0.2, W)
hit('gong_hit_pp', 13.62, -16, 0.9, 0, W, fade=6)
for k in range(7):
    note(
        'gl',
        [93, 98, 90, 95, 86, 98, 93][k],
        14.15 + 0.43 * k + 0.05 * k * k,
        -29 - 1.5 * k,
        (-1) ** k * (0.2 + 0.1 * k),
        {'well': 1.0, 'dry': 0.12},
    )
noise(
    10,
    36,
    60,
    380,
    lambda t: ss(10, 13, t) * (1 - ss(33, 36, t)) * (0.5 + 0.5 * slow(t, 0.3, 0)) * (1 + 0.9 * ss(16.6, 18.2, t) * (1 - ss(20, 23, t))),
    -12,
    {'well': 0.5, 'dry': 0.5},
    sweep=lambda t: 100 + 50 * np.sin(t * 0.8) + 90 * ss(16, 18.5, t) * (1 - ss(20, 23, t)),
    rot=lambda t: t * 1.1,
)
hit('fx_long_1_main', 16.6, -21, 0.56, -0.3, W, lp=3600, fade=7)
hit('bdrum_p_1', 17.65, -7, 0.62, 0, {'well': 1.0, 'dry': 0.6})
for i, m, a, b, g, p in [
    ('cb', 31, 17.4, 24.6, -2, 0),
    ('vc', 43, 17.4, 24.4, -7, -0.3),
    ('vc', 50, 17.5, 24.4, -8, 0.3),
    ('va', 59, 18, 24.6, -9, 0.2),
    ('va', 62, 18.4, 24.6, -10, -0.4),
    ('vn', 74, 19, 24.4, -12, 0.4),
    ('vn', 78, 20, 24.6, -13, -0.3),
]:
    pad(i, m, a, b, g, 1.8, 2.4, p, W)
for t, m, p in [(18.3, 74, 0.4), (19.0, 71, -0.3), (19.8, 69, 0.3), (20.7, 66, -0.4), (21.7, 62, 0.3), (22.8, 59, -0.2)]:
    note('hp', m, t, -15, p, W)
# ---- city 24-36: past the lamps of the small palaces, close, warm, light
for i, m, a, b, g, p in [
    ('cb', 38, 24.2, 30.6, -5, 0),
    ('vc', 50, 24.2, 30.4, -8, -0.3),
    ('va', 57, 24.3, 30.4, -10, 0.3),
    ('va', 62, 24.4, 30.2, -11, -0.2),
    ('va', 66, 24.6, 30.2, -12, 0.4),
    ('vn', 69, 25, 30, -15, -0.4),
    ('cb', 35, 30.2, 36.6, -4, 0),
    ('vc', 47, 30.2, 36.4, -8, 0.3),
    ('va', 59, 30.3, 36.4, -10, -0.3),
    ('va', 62, 30.4, 36.4, -10, 0.3),
    ('va', 66, 30.6, 36.4, -11, 0),
    ('vn', 74, 31, 36.2, -14, 0.4),
]:
    pad(i, m, a, b, g, 1.8, 2, p, {'hall': 0.7, 'well': 0.4, 'dry': 0.3})
for t, m, g, c in [
    (25.2, 69, -15, 2.2),
    (27.1, 74, -14.5, 1.6),
    (28.3, 76, -15, 3.2),
    (31.2, 74, -14.5, 1.8),
    (32.7, 71, -15, 1.6),
    (34.1, 69, -15.5, 3.2),
]:
    note('fl', m, t, g, -0.1, {'well': 0.8, 'hall': 0.5, 'dry': 0.3}, 0.18, c)
for t, m in [
    (24.7, 62),
    (25.6, 66),
    (26.4, 69),
    (27.7, 74),
    (28.6, 69),
    (29.4, 66),
    (30.4, 59),
    (31.7, 62),
    (32.2, 66),
    (33.4, 71),
    (34.7, 66),
    (35.4, 62),
]:
    note('hp', m, t + R.uniform(-0.05, 0.05), -15, 0.5 * np.sin(t), {'hall': 0.7, 'well': 0.5, 'dry': 0.4})
for k in range(16):
    note(
        'gl',
        [86, 90, 93, 98, 95, 88][k % 6],
        24.9 + 0.68 * k + R.uniform(-0.16, 0.16),
        -33 + R.uniform(-3, 3),
        0.8 * np.sin(k * 1.3),
        {'hall': 0.7, 'well': 0.5},
        0.003,
    )
for k in range(24):
    hit(
        ['slitdrum0_mp_1', 'slitdrum1_mp_2', 'slitdrum2_mp_1', 'slitdrum3_p_1'][R.integers(4)],
        18.6 + 17 * k / 24 + R.uniform(-0.2, 0.2),
        -24 + R.uniform(-4, 2),
        R.uniform(0.5, 0.95),
        np.sin(k * 1.9),
        {'well': 0.7, 'hall': 0.3, 'dry': 0.2},
        fade=0.05,
    )
# ---- the door 36-40.8: wood opens, the wind outside comes in first
hit('slitdrum3_p_1', 36.55, -15, 0.30, -0.2, {'hall': 0.8, 'dry': 0.5}, fade=0.05)
hit('slitdrum0_mp_1', 36.62, -16, 0.27, 0.2, {'hall': 0.8, 'dry': 0.5}, fade=0.05)
noise(
    36.2,
    43.5,
    220,
    4200,
    lambda t: ss(36.4, 40.7, t) ** 2 * (1 - ss(41.2, 43.4, t)),
    -4,
    {'sky': 0.7, 'dry': 0.45},
    sweep=lambda t: 260 * np.exp(2.3 * ss(36.6, 40.9, t)) * np.exp(-1.0 * ss(41, 43.4, t)),
    rot=lambda t: t,
)
for i, m, a, b, g, p in [
    ('cb', 33, 36.3, 41, -2, 0),
    ('vc', 45, 36.3, 41, -6, 0.2),
    ('vc', 52, 36.4, 41, -7, -0.3),
    ('va', 62, 36.8, 41, -7, 0.4),
    ('va', 64, 37.4, 41, -7, -0.4),
    ('vn', 69, 37.8, 41, -7, 0.3),
    ('vn', 76, 38.6, 41, -8, -0.3),
    ('hn', 57, 38.6, 41, -9, 0),
]:
    pad(i, m, a, b, g, 3.4 if a < 37 else 2.6, 1.2, p, {'sky': 0.8, 'hall': 0.3, 'dry': 0.3})
hit('susp_hit_softmall_roll2_cresc', 40.9 - top('susp_hit_softmall_roll2_cresc'), -13, 1, 0, {'sky': 0.6, 'dry': 0.4}, lp=8000, fade=2)
at_(40.9, 13.3, 0.72)
# ---- sea of cloud 13.2-28: wide open
hit('bdrum_p_1', 13.3, -9, 0.85, 0, {'sky': 0.8, 'dry': 0.6})
hit('gong_hit_mp', 13.3, -13, 0.75, 0.1, S1, fade=7)
for i, m, a, b, g, p in [
    ('cb', 38, 12.8, 27.5, -2, 0),
    ('vc', 50, 13, 27, -5, -0.3),
    ('vc', 57, 13, 22, -6, 0.3),
    ('va', 62, 13.1, 21.5, -7, -0.2),
    ('va', 66, 13.1, 21, -8, 0.5),
    ('vn', 69, 13.2, 21, -9, -0.5),
    ('vn', 76, 13.4, 26, -11, 0.4),
    ('vn', 78, 14.4, 20.5, -13, -0.2),
    ('hn', 57, 13.3, 20.5, -9, 0),
    ('vc', 55, 20.8, 28.6, -6, 0.3),
    ('va', 59, 20.6, 28.8, -7, -0.2),
    ('va', 62, 20.6, 28.8, -8, 0.5),
    ('vn', 71, 20.6, 28.2, -10, -0.4),
    ('hn', 50, 21, 28, -9, 0.1),
]:
    pad(i, m, a, b, g, 2.2, 3, p, S1)
for t, m, g, c in [(15.2, 69, -15, 4.4), (19.3, 71, -15.5, 2.4), (21.3, 74, -14.5, 4.6), (25.7, 69, -17, 3.6)]:
    note('fl', m, t, g, -0.15, {'sky': 1.0, 'dry': 0.22}, 0.25, c)
for t, m, p in [(14.6, 50, 0.3), (17.6, 57, -0.3), (18.1, 64, -0.1), (22.9, 55, 0.3), (24.2, 62, -0.2), (24.6, 66, 0), (26.8, 45, 0.2)]:
    note('hp', m, t, -15, p, S1)
noise(
    12.5,
    31,
    300,
    900,
    lambda t: ss(12.5, 15, t) * (1 - ss(28.6, 30.4, t)) * (0.3 + 0.9 * slow(t, 0.11, 1.0) * slow(t, 0.23, 4.0)),
    -13,
    {'sky': 0.6, 'dry': 0.5},
    rot=lambda t: t * 0.5,
)
at_(22.3)
# ---- into the hall 29.6-41.5: the sound draws indoors and darkens; it brightens once as the gold light runs past
hit('bdrum_roll_quieter', 24.2, -17, 0.9, 0, S1, cut=6.2, fade=1.2)
hit('bdrum_p_1', 29.75, -10, 0.72, 0, {'hall': 0.8, 'dry': 0.7})
hit('gong_hit_pp', 29.8, -19, 0.7, 0, HL, fade=4)
for i, m, a, b, g, p in [
    ('cb', 35, 28.6, 42, -1, 0),
    ('vc', 42, 29.5, 41.6, -7, 0.25),
    ('vc', 47, 29.4, 41.8, -6, -0.25),
    ('va', 54, 33.8, 41.6, -9, 0.3),
    ('og', 47, 30, 42, -11, 0),
    ('va', 61, 37.6, 41.6, -11, -0.4),
    ('vn', 66, 38.6, 41.7, -12, 0.3),
]:
    pad(i, m, a, b, g, 2.2, 1.6, p, HL)
for k in range(5):
    t = 34.886 + 1.619 * k
    q = [71, 73, 78, 76, 83][k]
    noise(
        t - 0.9,
        t + 1.5,
        400,
        7000,
        lambda s, t=t: np.exp(-(((s - t) / np.where(s < t, 0.33, 0.5)) ** 2)),
        -14 + k,
        {'hall': 0.6, 'dry': 0.4},
        sweep=lambda s, t=t: 900 * np.exp(1.6 * np.exp(-(((s - t) / 0.5) ** 2))),
        rot=lambda s, t=t: (s - t) * 1.6,
    )
    note('gl', q + 12, t, -31 + k, (-0.5, 0.5)[k % 2], {'hall': 0.6, 'sky': 0.5}, 0.03)
    note('hp', q - 12, t, -19 + k, (0.4, -0.4)[k % 2], HL)
    pad('vn', q, t - 0.5, t + 0.5, -13 + k * 0.8, 0.5, 1.3, (-0.4, 0.4)[k % 2], {'hall': 0.8, 'sky': 0.5})
for t, n, p, r in [
    (30.9, 'slitdrum1_mp_2', -0.6, 0.5),
    (32.15, 'slitdrum0_mp_1', 0.5, 0.45),
    (33.7, 'slitdrum3_p_1', -0.3, 0.42),
    (36.0, 'slitdrum2_mp_1', 0.6, 0.4),
    (39.1, 'slitdrum0_mp_1', -0.5, 0.42),
]:
    hit(n, t, -20, r, p, {'hall': 0.9, 'dry': 0.3}, fade=0.05)
at_()
# ---- the well 63.9-103.7: open from the first step; at the centre the rings spread and tilt and the sound is at its fullest; they close, and one last rush upward
hit('bdrum_mp_1', 64, -5.5, 0.75, 0, {'well': 0.7, 'dry': 0.7})
hit('gong_hit_f', 64.05, -11, 0.7, 0, {'well': 0.7, 'dry': 0.4}, fade=8)
CH = [
    (63.8, 70.4, -7, [('cb', 31), ('vc', 43), ('vc', 50), ('va', 57), ('va', 59), ('vn', 66)]),
    (70.0, 75.9, -6, [('cb', 33), ('vc', 45), ('vc', 52), ('va', 59), ('va', 62), ('vn', 69), ('vn', 74)]),
    (75.5, 81.4, -4.4, [('cb', 35), ('vc', 47), ('vc', 54), ('va', 62), ('va', 66), ('vn', 71), ('vn', 78), ('hn', 47)]),
    (
        81.0,
        87.2,
        -1.8,
        [('cb', 38), ('vc', 50), ('vcf', 57), ('va', 62), ('va', 69), ('vn', 74), ('vn', 78), ('hn', 50), ('hn', 57), ('og', 38)],
    ),
    (
        86.8,
        92.2,
        -2.2,
        [('cb', 31), ('vc', 43), ('vcf', 50), ('va', 62), ('va', 66), ('vn', 74), ('vn', 81), ('hn', 55), ('hn', 50), ('og', 43)],
    ),
    (91.8, 97.0, -4.2, [('cb', 40), ('vc', 52), ('vc', 55), ('va', 59), ('va', 66), ('vn', 71), ('vn', 74), ('hn', 52)]),
    (96.6, 100.4, -3.4, [('cb', 35), ('vc', 47), ('vc', 54), ('va', 62), ('va', 66), ('vn', 71), ('vn', 78), ('hn', 47)]),
    (
        100.1,
        103.6,
        -1.4,
        [('cb', 31), ('vc', 43), ('vcf', 50), ('va', 62), ('va', 66), ('vn', 74), ('vn', 81), ('hn', 55), ('hn', 59), ('og', 43)],
    ),
]
for n, (a, b, G, L) in enumerate(CH):
    for j, (i, m) in enumerate(L):
        pad(
            i,
            m,
            a,
            b,
            G - (3 if i == 'vn' else 0) + (4 if i == 'cb' else 0),
            1.9,
            1.9 if n < 7 else 0.45,
            (-0.5, 0.5, -0.25, 0.3, -0.6, 0.6, 0, 0.2, -0.2, 0)[j],
            W,
        )
for k in range(78):  # tenons biting: uneven, denser as we rise, circling the head
    t = 64.7 + 38.4 * (k / 78) ** 0.9 + R.uniform(-0.16, 0.16)
    n = ['slitdrum0_mp_1', 'slitdrum1_mp_2', 'slitdrum2_mp_1', 'slitdrum3_p_1'][R.integers(4)]
    hit(n, t, -21 + 4.5 * ss(64, 82, t) + R.uniform(-4, 2), R.uniform(0.34, 0.62), np.sin(t * 1.9), {'well': 0.8, 'dry': 0.22}, fade=0.05)
for t, r, g in [
    (74.0, 0.62, -10),
    (76.4, 0.58, -9),
    (78.7, 0.55, -8),
    (81.1, 0.52, -5),
    (84.2, 0.56, -9),
    (87.0, 0.5, -7),
    (92.0, 0.58, -9),
    (96.8, 0.6, -8),
    (100.2, 0.56, -7),
]:
    hit('bdrum_p_1', t, g, r, 0, {'well': 0.9, 'dry': 0.5})
hit('gong_hit_mp', 81.1, -9, 0.62, 0, W, fade=8)
hit('gong_hit_pp', 86.9, -12, 0.72, 0.3, W, fade=7)
hit('gong_hit_pp', 92, -14, 0.8, -0.3, W, fade=6)
noise(
    63.7,
    104.5,
    60,
    420,
    lambda t: ss(63.7, 66.3, t) * (1 - ss(103.3, 104.2, t)) * (0.5 + 0.5 * slow(t, 0.42, 0)) * (1 + 1.1 * ss(74, 82, t)),
    -9.5,
    {'well': 0.5, 'dry': 0.6},
    sweep=lambda t: 110 + 60 * np.sin(t * 0.9) + 110 * ss(74, 84, t),
    rot=lambda t: t * 1.25,
)
for t, m, p in [
    (65.7, 62, 0.3),
    (67.5, 66, -0.3),
    (69.6, 69, 0.4),
    (71.6, 71, -0.4),
    (73.4, 74, 0.3),
    (76.2, 78, -0.3),
    (78.0, 74, 0.3),
    (79.8, 71, -0.2),
    (81.2, 81, 0.2),
    (82.7, 78, -0.3),
    (84.4, 74, 0.4),
    (87.2, 83, -0.2),
    (88.9, 78, 0.3),
    (90.4, 74, -0.4),
    (92.6, 71, 0.2),
    (95, 74, -0.3),
    (97.2, 78, 0.3),
    (99.0, 81, -0.2),
    (101, 83, 0.2),
]:
    note('hp', m, t, -13.5, p, W)
note('fl', 74, 70.4, -17, 0.1, W, 0.3, 4.2)
note('fl', 78, 76, -16, -0.1, W, 0.3, 4.4)
note('fl', 76, 92.6, -16.5, 0.1, W, 0.3, 4.0)
for k in range(26):
    t = 81.4 + 14 * k / 26 + R.uniform(-0.2, 0.2)
    note(
        'gl', [86, 90, 93, 95, 98, 88][R.integers(6)], t, -31 + R.uniform(-3, 3), 0.9 * np.sin(t * 1.6), {'well': 0.8, 'dome': 0.4}, 0.003
    )  # gold light running round the rings
k = top('susp_hit_softmall_roll2_cresc', 0.8)
hit('susp_hit_softmall_roll2_cresc', 81.0 - k, -14, 0.8, 0, {'well': 0.5, 'dry': 0.4}, lp=8000, cut=k + 2, fade=2)
hit('susp_hit_softmall_roll2_cresc', 103.5 - k, -11, 0.8, 0, {'well': 0.5, 'dry': 0.4}, lp=9000, cut=k + 0.5, fade=0.45)
k = min(top('gong_roll_long_f', 0.8), 9)
hit('gong_roll_long_f', 103.5 - k, -12, 0.8, 0, {'well': 0.5, 'dry': 0.4}, lp=2600, cut=k + 0.5, fade=0.5)
at_(43 + 1 / 3)
# ---- stars 60.4-79: suddenly quiet. One pearl is left
hit('gong_hit_pp', 60.5, -13, 0.6, 0, D, fade=5)
note('gl', 86, 60.75, -21, 0, D)
hit('fx_long2_main', 60.7, -23, 0.749, 0.1, D, lp=6500, fade=9)
for i, m, a, b, g, p in [
    ('vn', 86, 60.4, 70, -18, -0.4),
    ('vn', 81, 61.5, 73, -16, 0.4),
    ('va', 64, 63, 72.5, -14, -0.2),
    ('vc', 57, 63.5, 72, -13, 0.2),
    ('cb', 40, 64, 72.6, -8, 0),
    ('va', 71, 66, 73, -15, 0.4),
    ('cb', 38, 72, 78.6, -5, 0),
    ('vc', 50, 72.2, 78.4, -8, -0.2),
    ('vc', 57, 72.4, 78.4, -9, 0.3),
    ('va', 62, 73, 78.2, -9, -0.3),
    ('va', 66, 74, 78, -10, 0.3),
    ('vn', 74, 75, 78, -12, -0.4),
]:
    pad(i, m, a, b, g, 3, 3, p, D)
PT = [74, 76, 78, 81, 83, 86, 88, 90]
for k in range(44):  # small stars: denser as the sky turns, circling
    t = 62.4 + 14.6 * (k / 44) ** 0.62 + R.uniform(-0.12, 0.12)
    m = PT[R.integers(len(PT))]
    note(
        'gl',
        m + (12 if m < 80 else 0),
        t,
        -34 + R.uniform(-4, 4) + 3 * ss(70, 79, t),
        0.85 * np.sin(t * 1.1 + 0.05 * (t - 62) ** 2),
        D,
        0.004,
    )
    if k % 5 == 0:
        note('hp', PT[R.integers(5)], t + 0.3, -21, -0.6 * np.sin(t), D)
note('fl', 76, 65.4, -19, 0.1, D, 0.4, 4.6)
note('fl', 74, 70.2, -20, -0.1, D, 0.4, 3.8)
noise(
    68,
    85.5,
    200,
    3000,
    lambda t: ss(68, 80.4, t) ** 1.5 * (1 - ss(81, 85.2, t)) * (0.55 + 0.45 * np.sin(0.9 * t + 0.09 * (t - 68) ** 2)),
    -8,
    {'dome': 0.4, 'dry': 0.5},
    sweep=lambda t: 330 * np.exp(1.5 * ss(69, 80.6, t)) * np.exp(-1.3 * ss(81, 85, t)),
    rot=lambda t: 0.9 * t + 0.09 * (t - 68) ** 2,
)
at_()
# ---- the real ceiling 117.4-150: back out of the chart; timber, paint and pavilions give way ring by ring; warmer, nearer
X = {'hall': 0.8, 'sky': 0.5, 'dry': 0.3}
for i, m, a, b, g, p in [
    ('cb', 43, 119.6, 125.4, -2, 0),
    ('vc', 43, 119.8, 125.2, -6, -0.2),
    ('vc', 50, 120, 125.2, -6, 0.3),
    ('va', 59, 120.4, 125.2, -7, -0.3),
    ('va', 62, 121, 125.2, -8, 0.4),
    ('vn', 71, 121.6, 125, -11, -0.4),
    ('hn', 50, 121.6, 125, -11, 0.1),
    ('cb', 45, 124.8, 128.6, -2, 0),
    ('vc', 45, 124.8, 128.6, -5, -0.2),
    ('vc', 52, 124.8, 128.6, -5, 0.3),
    ('va', 61, 124.9, 128.6, -6, -0.3),
    ('va', 64, 124.9, 128.6, -6, 0.4),
    ('vn', 69, 125, 128.6, -8, 0.3),
    ('vn', 73, 125.4, 128.6, -9, -0.4),
    ('hn', 57, 125, 128.6, -9, 0),
    ('cb', 38, 128.2, 134.8, 0, 0),
    ('vc', 50, 128.2, 134.8, -4, -0.2),
    ('vcf', 57, 128.2, 132.4, -6, 0.3),
    ('va', 62, 128.2, 134.6, -5, -0.3),
    ('va', 66, 128.2, 134.6, -5, 0.5),
    ('vn', 74, 128.3, 134, -7, -0.4),
    ('vn', 81, 128.4, 132.6, -9, 0.4),
    ('hn', 50, 128.2, 133.6, -7, 0),
    ('og', 38, 128.2, 133.6, -9, 0),
]:
    pad(i, m, a, b, g, 1.8, 2.2, p, X)
hit('bdrum_p_1', 121.0, -10, 0.72, 0, X)
hit(
    'susp_hit_softmall_roll2_cresc',
    128.5 - top('susp_hit_softmall_roll2_cresc', 0.8),
    -14,
    0.8,
    0,
    {'sky': 0.6, 'dry': 0.35},
    lp=8000,
    fade=2.5,
)
hit('bdrum_mp_1', 128.5, -7, 0.72, 0, {'sky': 0.6, 'hall': 0.5, 'dry': 0.6})
hit('gong_hit_mp', 128.55, -10, 0.7, 0, {'sky': 0.7, 'dry': 0.4}, fade=9)
for t, m, p in [
    (120.4, 55, -0.3),
    (121.6, 62, 0.3),
    (122.8, 67, -0.2),
    (124, 71, 0.3),
    (125.2, 57, -0.3),
    (126.2, 64, 0.3),
    (127.2, 69, -0.2),
    (128.5, 50, 0),
    (128.56, 62, 0.3),
    (129.4, 66, -0.3),
    (130.3, 69, 0.3),
    (131.3, 74, -0.2),
    (132.4, 78, 0.3),
    (133.5, 74, -0.3),
    (134.6, 71, 0.2),
]:
    note('hp', m, t, -14, p, X)
note('fl', 78, 131.4, -16, -0.1, X, 0.3, 2.6)
note('fl', 76, 133.7, -16.5, 0.1, X, 0.25, 1.6)
note('fl', 74, 135.1, -16.5, 0, X, 0.25, 3.6)
for k in range(15):
    hit(
        ['slitdrum0_mp_1', 'slitdrum1_mp_2', 'slitdrum2_mp_1', 'slitdrum3_p_1'][R.integers(4)],
        130.6 + 0.36 * k + R.uniform(-0.12, 0.12),
        -25 + R.uniform(-3, 2),
        R.uniform(0.5, 0.9),
        np.sin(k * 1.7),
        {'hall': 0.9, 'dry': 0.25},
        fade=0.05,
    )
for i, m, a, b, g, p in [
    ('cb', 43, 134.4, 138.8, -3, 0),
    ('vc', 43, 134.4, 138.8, -7, -0.2),
    ('vc', 50, 134.4, 138.8, -7, 0.3),
    ('va', 59, 134.5, 138.8, -8, -0.3),
    ('va', 62, 134.5, 138.8, -8, 0.4),
    ('vn', 71, 135, 138.6, -11, 0.3),
    ('cb', 45, 138.4, 142.6, -3, 0),
    ('vc', 45, 138.4, 142.6, -7, -0.2),
    ('vc', 52, 138.4, 142.6, -7, 0.3),
    ('va', 61, 138.5, 142.6, -8, -0.3),
    ('va', 64, 138.5, 142.6, -8, 0.4),
    ('vn', 69, 138.8, 142.6, -11, 0.3),
    ('cb', 38, 142.2, 147.6, -2, 0),
    ('vc', 50, 142.2, 147.6, -7, -0.2),
    ('vc', 57, 142.2, 147.2, -8, 0.3),
    ('va', 62, 142.3, 147.2, -9, -0.3),
    ('va', 66, 142.4, 147, -9, 0.4),
    ('vn', 74, 142.8, 146.6, -13, -0.3),
    ('og', 38, 142.2, 147.4, -13, 0),
]:
    pad(i, m, a, b, g, 1.8, 2.4, p, X)
# six tiers light in turn: a knock of wood and a bell for each, high to low
for k, m in enumerate([86, 81, 78, 74, 69, 62]):
    t = 137.45 + 0.55 * k
    hit(
        'slitdrum%d_%s_1' % ((0, 'mp') if k % 2 else (2, 'mp')),
        t,
        -14,
        0.62 - 0.05 * k,
        0.3 - 0.12 * k,
        {'hall': 0.8, 'sky': 0.3, 'dry': 0.4},
        fade=0.05,
    )
    note('gl', m + (12 if m < 80 else 0), t, -23, 0.3 - 0.12 * k, {'sky': 0.9, 'dry': 0.2}, 0.003)
    note('hp', m, t + 0.02, -13, 0.3 - 0.12 * k, X)
for t, m, p in [(142.4, 50, 0), (142.46, 57, 0.2), (143.6, 66, -0.3), (144.8, 69, 0.3), (146.0, 74, 0)]:
    note('hp', m, t, -16, p, {'sky': 1.0, 'dry': 0.25})
note('fl', 69, 143.2, -18.5, 0.1, {'sky': 1.0, 'dry': 0.2}, 0.4, 4.0)
hit('slitdrum3_p_1', 147.9, -15, 0.32, 0, {'hall': 1.0, 'sky': 0.5, 'dry': 0.4}, fade=0.05)
hit('bdrum_p_1', 147.95, -12, 0.62, 0, {'sky': 0.8, 'dry': 0.4})
note('gl', 98, 148.0, -25, 0, {'sky': 1.0, 'dry': 0.15}, 0.003)  # the tiers close
# ---- the closing title 148-160: the lamps go down, the pearl falls from the pole, swings right and becomes the dot of flowith.io. Fourth, fifth, home
Y = {'hall': 0.5, 'sky': 0.8, 'dry': 0.25}
for i, m, a, b, g, p in [
    ('cb', 43, 147.3, 152.4, -5, 0),
    ('vc', 50, 147.3, 152.4, -9, -0.2),
    ('va', 59, 147.4, 152.4, -10, -0.3),
    ('va', 62, 147.4, 152.4, -10, 0.4),
    ('vn', 71, 148.2, 152.2, -14, 0.3),
    ('cb', 45, 152.0, 156.0, -5, 0),
    ('vc', 52, 152.0, 156.0, -9, 0.2),
    ('va', 61, 152.1, 156.0, -10, -0.3),
    ('va', 64, 152.1, 156.0, -10, 0.4),
    ('vn', 69, 152.4, 156.0, -13, -0.3),
    ('cb', 38, 155.5, 160.5, -3, 0),
    ('vc', 50, 155.5, 160.5, -7, -0.2),
    ('vc', 57, 155.5, 160.5, -9, 0.3),
    ('va', 62, 155.6, 160.5, -9, -0.3),
    ('va', 66, 155.6, 160.5, -9, 0.4),
    ('vn', 74, 155.8, 160.5, -13, 0.2),
]:
    pad(i, m, a, b, g, 1.9, 2.4, p, Y)
for k, m in enumerate([98, 93, 91, 86, 83, 79]):
    note('gl', m, 150.05 + 0.40 * k, -28 + 0.5 * k, 0.05 + 0.09 * k, {'sky': 1.0, 'dry': 0.15}, 0.003)  # one note per tier, following the pearl down
for k, m in enumerate([62, 66, 69, 74, 78, 81]):
    note('hp', m, 155.0 + 0.24 * k, -21 + (2 if k == 3 else 0), 0.1 + 0.12 * k, {'sky': 1.0, 'dry': 0.3})  # the gold letters light one by one
note('hp', 50, 155.72, -15, 0, {'sky': 1.0, 'dry': 0.35})
note('gl', 86, 155.74, -22, 0.25, {'sky': 1.0, 'dry': 0.2}, 0.003)
hit('bdrum_p_1', 155.7, -15, 0.62, 0, {'sky': 0.8, 'dry': 0.35})

PEAK = {}


def ir(sec, lo, hi, pre, seed):  # reverb: highs die first, lows linger
    r = np.random.default_rng(seed)
    n = int(sec * 1.5 * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    edges = [70, 180, 400, 900, 2000, 4500, 9000]
    for q in range(len(edges) - 1):
        k = q / (len(edges) - 2)
        T = sec * (lo * (1 - k) + hi * k)
        out += (
            sosfilt(butter(2, [edges[q], edges[q + 1]], 'band', fs=SR, output='sos'), r.normal(0, 1, (n, 2)), axis=0)
            * 10 ** (-3 * t / T)[:, None]
            * (1 - 0.55 * k)
        )
    out *= ss(0, 0.035, t)[:, None]
    out = np.concatenate([np.zeros((int(pre * SR), 2)), out])
    return out / np.sqrt((out**2).sum(0).mean())


mix = BUS['dry'].copy()
for k, a in {
    'sky': (4.2, 1.1, 0.45, 0.03, 1, 0.62),
    'hall': (1.9, 1.0, 0.6, 0.012, 2, 0.62),
    'well': (4.6, 1.15, 0.4, 0.025, 3, 0.60),
    'dome': (7.0, 1.1, 0.5, 0.05, 4, 0.62),
}.items():
    b = BUS[k]
    I = ir(*a[:5])
    w = np.stack([fftconvolve(b[:, c], I[:, c]) for c in (0, 1)], 1)[: len(mix) + 0]
    w = w[: len(mix)] if len(w) >= len(mix) else np.pad(w, ((0, len(mix) - len(w)), (0, 0)))
    mix += w * a[5]
out = mix[:N].copy()
wr = np.pad(out, ((SR * 2, SR * 2), (0, 0)))
wr = sosfiltfilt(butter(2, 24, 'high', fs=SR, output='sos'), wr, axis=0)
wr += 0.45 * sosfiltfilt(butter(1, 2600, 'high', fs=SR, output='sos'), wr, axis=0)
out = wr[SR * 2 : -SR * 2]


def lev(x, w=0.4):
    n = int(w * SR)
    return np.sqrt(np.convolve((x**2).mean(1), np.ones(n) / n, 'same')) + 1e-9


L = lev(out, 1.5)
th = db(-19)
g = np.where(L > th, (th / L) ** 0.35, 1.0)
out *= g[:, None]  # only the very loudest moments are held back, gently
pk = np.abs(out).max()
out = np.tanh(out / pk * 1.25) / np.tanh(1.25) * db(-4.8)
tm = np.arange(N) / SR
out *= (np.minimum(1, tm / 0.004) * (1 - ss(158.2, 159.92, tm)) ** 0.8)[:, None]
import wave

o = sys.argv[1]
d = (np.clip(out, -1, 1) * 8388607).astype(np.int32)
raw = np.frombuffer(d.tobytes(), np.uint8).reshape(-1, 4)[:, :3].tobytes()
w = wave.open(o, 'wb')
w.setnchannels(2)
w.setsampwidth(3)
w.setframerate(SR)
w.writeframes(raw)
w.close()
S = 20 * np.log10(lev(out, 1.0))
print(' '.join(f'{t}:{S[t * SR + SR // 2]:.0f}' for t in range(0, 160, 2)))
