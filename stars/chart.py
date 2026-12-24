"""The star chart at the crown of the ceiling, as an 8192-pixel distance field (R stars, G lines and circles, B characters).

Laid out after the surviving piece: a regular octagonal board (75.5 cm sides, 87 cm outline radius), the inner, middle and
outer circles, a double rim, twenty-eight hour lines, no ecliptic; around the edge, the mansions, the twelve stations and
their provinces. Stars and lines come from stars.json (CC BY-SA 4.0). Four inscriptions are still legible on the original;
the remaining stations are filled in from the astronomical treatise of the Book of Jin.

  python3 chart.py [size=8192]        writes ../renderer/page/sky.png and a preview
"""

import json
import sys
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt

H = os.path.dirname(os.path.abspath(__file__))
N = int(sys.argv[1]) if len(sys.argv) > 1 else 8192
X = 1.74
W = 28 * N / 8192  # the picture spans +-X; distances are kept to +-W pixels
J = json.load(open(H + '/stars.json'))
S, A = J['stars'], J['asterisms']
px = lambda v: v / (2 * X) * N
P = lambda x, y: ((x + X) / (2 * X) * N, (X - y) / (2 * X) * N)
D = np.full((3, N, N), 1e3, np.float32)


def put(c, x0, y0, x1, y1, f):
    x0, y0, x1, y1 = max(0, int(x0 - W - 2)), max(0, int(y0 - W - 2)), min(N, int(x1 + W + 3)), min(N, int(y1 + W + 3))
    if x0 >= x1 or y0 >= y1:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32) + 0.5
    w = D[c, y0:y1, x0:x1]
    np.minimum(w, f(xx, yy), out=w)


def seg(p, q, r, wob=0):
    (ax, ay), (bx, by) = P(*p), P(*q)
    L2 = max((bx - ax) ** 2 + (by - ay) ** 2, 1e-6)

    def f(x, y):
        t = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2, 0, 1)
        return np.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - px(r)

    n = max(1, int(math.sqrt(L2) / 300))
    if n == 1:
        put(1, min(ax, bx), min(ay, by), max(ax, bx), max(ay, by), f)
    else:
        for i in range(n):
            a, b = i / n, (i + 1) / n
            put(
                1,
                min(ax + a * (bx - ax), ax + b * (bx - ax)),
                min(ay + a * (by - ay), ay + b * (by - ay)),
                max(ax + a * (bx - ax), ax + b * (bx - ax)),
                max(ay + a * (by - ay), ay + b * (by - ay)),
                f,
            )


R0, R1, R2, R3 = J['circles'][0]['r'], J['circles'][1]['r'], 1.35, 1.62
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) + 0.5
rr = np.hypot(xx - N / 2, yy - N / 2)
for r, w in [(R0, 0.0011), (R1, 0.0011), (R2, 0.0014), (R2 + 0.012, 0.0007), (R3 - 0.014, 0.0008), (R3, 0.0018), (1.462, 0.0008)]:
    np.minimum(D[1], np.abs(rr - px(r)) - px(w), out=D[1])
ap = R3 * 91 / 87
ang = np.arctan2(yy - N / 2, xx - N / 2)
s = math.pi / 4
oc = rr * np.cos(np.abs((ang + s / 2) % s - s / 2))
np.minimum(D[1], np.abs(oc - px(ap)) - px(0.0030), out=D[1])
del xx, yy, rr, ang, oc
for r in J['radials']:
    a = r['angle']
    seg((R0 * math.cos(a), R0 * math.sin(a)), (1.462 * math.cos(a), 1.462 * math.sin(a)), 0.0007)
for a, b in J['lines']:
    p, q = S[a], S[b]
    if min(math.hypot(p['x'], p['y']), math.hypot(q['x'], q['y'])) < R2:
        seg((p['x'], p['y']), (q['x'], q['y']), 0.0012)
rnd = np.random.default_rng(5)
for t in S:
    if math.hypot(t['x'], t['y']) > R2:
        continue
    r = px((t.get('r_mm') or max(2.0, 4.6 - 0.45 * (t['mag'] or 5))) / 550 * 1.22)
    cx, cy = P(t['x'], t['y'])
    u = rnd.random(6) * 6.28
    put(
        0,
        cx - r,
        cy - r,
        cx + r,
        cy + r,
        lambda x, y: np.hypot(x - cx, y - cy)
        - r
        * (
            1
            + 0.055 * np.cos(3 * np.arctan2(y - cy, x - cx) + u[0])
            + 0.06 * np.cos(5 * np.arctan2(y - cy, x - cx) + u[1])
            + 0.03 * np.cos(9 * np.arctan2(y - cy, x - cx) + u[2])
        ),
    )
# ---- characters
FN = H + '/fonts/LXGWWenKaiTC-Bold.ttf'
fonts = {}


def glyph(ch, size, rot=0):
    f = fonts.setdefault(round(size), ImageFont.truetype(FN, round(size)))
    m = int(size * 1.9 + 2 * W)
    im = Image.new('L', (m, m))
    ImageDraw.Draw(im).text((m / 2, m / 2), ch, font=f, fill=255, anchor='mm')
    if rot:
        im = im.rotate(rot, Image.BICUBIC)
    a = np.asarray(im) > 127
    return edt(~a) - edt(a)


def char(ch, x, y, size, rot=0):
    g = glyph(ch, px(size), rot)
    m = g.shape[0]
    cx, cy = P(x, y)
    x0, y0 = round(cx - m / 2), round(cy - m / 2)
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(N, x0 + m), min(N, y0 + m)
    if xa < xb and ya < yb:
        w = D[2, ya:yb, xa:xb]
        np.minimum(w, g[ya - y0 : yb - y0, xa - x0 : xb - x0], out=w)


# the outer band: heads inward, read along right ascension (clockwise, seen from below)
OR = J['radials']
NM = {r['xiu']: i for i, r in enumerate(OR)}
an = [r['angle'] for r in OR]
TR = dict(zip('虚娄毕参张轸', '虛婁畢參張軫'))
span = lambda i: (an[(i + 1) % 28] - an[i] - math.pi) % (2 * math.pi) - math.pi


def arc(txt, a, r, size, step):
    for k, ch in enumerate(txt):
        if ch == ' ':
            continue
        t = a - (k - (len(txt) - 1) / 2) * step / r
        char(ch, r * math.cos(t), r * math.sin(t), size, math.degrees(t) + 90)


for i, r in enumerate(OR):
    a = an[i] + span(i) / 2
    if r['xiu'] == '觜':
        a = an[i] + 0.045
    if r['xiu'] == '参':
        a -= 0.02
    arc(TR.get(r['xiu'], r['xiu']), a, 1.411, 0.062, 0)
# where the twelve stations begin and end, after Chen Zhuo in the Book of Jin (old degrees, 365.25 to the circle)
CI = [
    ('壽星', '辰', '鄭分兗州', '轸', 12),
    ('大火', '卯', '宋分豫州', '氐', 5),
    ('析木', '寅', '燕分幽州', '尾', 10),
    ('星紀', '丑', '吳越分揚州', '斗', 12),
    ('玄枵', '子', '齊分青州', '女', 8),
    ('娵訾', '亥', '衛分并州', '危', 16),
    ('降婁', '戌', '魯分徐州', '奎', 5),
    ('大梁', '酉', '趙分冀州', '胃', 7),
    ('實沈', '申', '魏分益州', '毕', 12),
    ('鶉首', '未', '秦分京兆', '井', 16),
    ('鶉火', '午', '周分三河', '柳', 9),
    ('鶉尾', '巳', '楚分荊州', '张', 17),
]
st = [an[NM[x]] - math.radians((d - 1) * 360 / 365.25) for *_, x, d in CI]
for k, (ci, zh, fy, *_) in enumerate(CI):
    L = (st[k] - st[(k + 1) % 12]) % (2 * math.pi)
    a = st[k] - L / 2
    t = f'{ci}之次{zh} {fy}'
    arc(t, a, 1.534, 0.058, min(0.066, L * 1.53 / (len(t) + 0.6)))
    seg((1.462 * math.cos(st[k]), 1.462 * math.sin(st[k])), ((R3 - 0.014) * math.cos(st[k]), (R3 - 0.014) * math.sin(st[k])), 0.0007)
# names of the asterisms: vertical, upright; first find where there are no stars or lines
G = 4
occ = (np.minimum(D[0], D[1]) < px(0.004))[:: G * 2, :: G * 2].astype(np.float32)
M = occ.shape[0]
oc = lambda v: (v + X) / (2 * X) * M
BIG = {'紫微垣': (0.0, 0.05), '太微垣': (0.17, -0.66), '天市垣': (-0.62, -0.32)}
SEL = '北極 四輔 勾陳 天皇大帝 華蓋 五帝內座 天柱 傳舍 內階 天廚 八谷 天棓 天槍 文昌 天牢 北斗 三台 五諸侯 五帝座 內屏 常陳 郎位 少微 帝座 候 宗人 貫索 七公 天紀 女床 織女 漸臺 輦道 河鼓 左旗 右旗 瓠瓜 天津 奚仲 天弁 建 螣蛇 造父 天鉤 車府 王良 閣道 離宮 雷電 霹靂 雲雨 壘壁陣 羽林軍 北落師門 天壘城 墳墓 天廄 天大將軍 大陵 天船 卷舌 天倉 天囷 天苑 天廩 五車 諸王 參旗 天關 玉井 九斿 座旗 北河 南河 水位 軍市 狼 弧矢 老人 天狗 軒轅 外廚 天稷 長垣 明堂 靈臺 大角 左攝提 右攝提 招搖 梗河 平道 庫樓 南門 騎官 折威 亢池 東咸 西咸 天江 天門'.split()
out = []


def place(name, cx, cy, size, reach, near):
    h, w = size * 1.02 * len(name), size * 1.05
    best = None
    for dy in np.arange(-reach, reach + 0.001, 0.008):
        for dx in np.arange(-reach, reach + 0.001, 0.008):
            x, y = cx + dx, cy + dy
            if math.hypot(x, y) > R2 - 0.03:
                continue
            x0, x1, y0, y1 = int(oc(x - w / 2)), int(oc(x + w / 2)) + 1, int(M - oc(y + h / 2)), int(M - oc(y - h / 2)) + 1
            if x0 < 0 or y0 < 0 or x1 > M or y1 > M:
                continue
            v = occ[y0:y1, x0:x1].sum()
            d = min(math.hypot(max(abs(x - a) - w / 2, 0), max(abs(y - b) - h / 2, 0)) for a, b in near)
            sc = v * 3 + abs(d - 0.014) * 260 + math.hypot(dx, dy) * 40
            if best is None or sc < best[0]:
                best = (sc, x, y, x0, x1, y0, y1, v)
    _, x, y, x0, x1, y0, y1, v = best
    occ[max(0, y0 - 2) : y1 + 2, max(0, x0 - 2) : x1 + 2] += 6
    out.append((name, round(x, 3), round(y, 3), round(float(v), 1)))
    for k, ch in enumerate(name):
        char(ch, x, y + h / 2 - size * 1.02 * (k + 0.5), size)


for n, (x, y) in BIG.items():
    place(n, x, y, 0.062, 0.12, [(x, y)])


def near(a):
    return [(S[i]['x'], S[i]['y']) for i in a['stars'] if math.hypot(S[i]['x'], S[i]['y']) < R2]


for a in A:
    if a['xiu'] and near(a):
        p = near(a)
        place(a['name_trad'], sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p), 0.043, 0.16, p)
seen = set()
for n in SEL:
    for a in A:
        if a['name_trad'] == n and near(a) and (n not in seen or n == '五諸侯'):
            seen.add(n)
            p = near(a)
            place(n, sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p), 0.033, 0.13, p)
print('not found', [n for n in SEL if n not in seen])
print('overlapping a line', [o for o in out if o[3] > 3])
print(len(out), 'names')
E = np.clip(0.5 - D / (2 * W), 0, 1)
im = (E * 255 + 0.5).astype(np.uint8)
Image.fromarray(np.moveaxis(im, 0, 2)).save(H + '/../renderer/page/sky.png', compress_level=9)
c = np.clip(-D + 0.5, 0, 1).max(0)
g = np.asarray(Image.fromarray((c * 255).astype(np.uint8)).resize((2000, 2000), Image.LANCZOS)) / 255.0
Image.fromarray((np.stack([12 + g * 230, 26 + g * 160, 60 + g * 20], 2)).astype(np.uint8)).save(H + '/preview.jpg', quality=92)
print(os.path.getsize(H + '/../renderer/page/sky.png') / 1e6, 'MB')
