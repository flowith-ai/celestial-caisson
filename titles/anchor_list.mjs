// What each label is pinned to: ring = [ring, bearing, from the inner edge, from the floor], m = a place on the star chart. node anchor_list.mjs && node anchors.mjs anchor_list.json anchors.json
import './headless.mjs';
import { writeFileSync, readFileSync } from 'fs';
import { cells } from '../renderer/page/ring.js';
const w = (2 * Math.PI) / 28,
  q = Math.PI / 4;
const J = JSON.parse(readFileSync(new URL('../stars/stars.json', import.meta.url))),
  O = [
    { id: 'pavilion', t0: 28, t1: 33.5, ring: [1, 21 * w + 0.022, 0.8, 4.2] },
    { id: 'hall', t0: 32.5, t1: 38, ring: [1, 20 * w + 0.042, 0.5, 3.4] },
    { id: 'brackets', t0: 84, t1: 89, ring: [5, (11.2 * q) / 2, 1.2, 2.4] },
    { id: 'palace', t0: 88, t1: 94, ring: [5, (12 * 2 * Math.PI) / cells(5), 0.8, 4.4] },
  ];
// asterisms light star by star along the lines of the chart; links.json keeps the order
const link = {},
  ast = (zh, n, t0, t1) => {
    const A = J.asterisms.find((a) => a.name === zh);
    link[n] = A.polylines;
    for (const i of new Set(A.polylines.flat())) O.push({ id: `${n}/${i}`, t0, t1, m: [J.stars[i].x, J.stars[i].y] });
  };
ast('北斗', 'dipper', 103, 125);
ast('心宿', 'heart', 103, 125);
ast('参宿', 'orion', 103, 125);
// the six tiers of the real ceiling: [tier, radius, bearing, height], on the lower right of the frame; edge is the right rim of the whole well on screen
const aR = (-64 * Math.PI) / 180 - 0.36,
  RT = aR + Math.PI / 2;
for (const [i, r, d, z] of [
  [5, 0.6, 0, 2.02],
  [4, 0.9, 0.15, 1.86],
  [3, 1.06, 0.25, 1.62],
  [2, 1.24, 0.35, 1.42],
  [1, 1.4, 0.45, 0.9],
  [0, 1.52, 0.55, 0.48],
])
  O.push({ id: 'tier' + i, t0: 136.5, t1: 144.5, real: [i, r, RT + d, z] });
O.push({ id: 'rim', t0: 136.5, t1: 150, edge: [1.92, 0.1] });
// the four characters that are still legible on the original, placed by the same rule as the outer band in stars/chart.py
const an = Object.fromEntries(J.radials.map((r) => [r.xiu, r.angle])),
  st = (x, d) => an[x] - ((d - 1) * 2 * Math.PI) / 365.25,
  a0 = st('井', 16),
  L = (((a0 - st('柳', 9)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
  a = a0 - L / 2,
  t = '鶉首之次未 秦分京兆',
  step = Math.min(0.066, (L * 1.53) / (t.length + 0.6)),
  at = (k, r) => {
    const b = a - ((k - (t.length - 1) / 2) * step) / r;
    return [r * Math.cos(b), r * Math.sin(b)];
  };
for (const [n, k, r] of [
  ['jingzhao', 7.5, 1.488],
  ['jingzhao/0', 5.6, 1.489],
  ['jingzhao/1', 7.5, 1.488],
  ['jingzhao/2', 9.4, 1.489],
])
  O.push({ id: n, t0: 103, t1: 125, m: at(k, 1.534).map((v) => (v * r) / 1.534) });
link['jingzhao'] = [[0, 1, 2]];
writeFileSync('anchor_list.json', JSON.stringify(O));
writeFileSync('links.json', JSON.stringify(link));
