// Project points of the scene to the screen, so that the fine lines of the labels can follow them. node anchors.mjs anchor_list.json anchors.json (frame height is 1, origin at the centre, y up; the third number is the distance from the lens)
import './headless.mjs';
import * as L from '../renderer/page/line.js';
import { G_, NR, ZW } from '../renderer/page/ring.js';
import { readFileSync, writeFileSync } from 'fs';
const sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
  nor = (a) => {
    const l = Math.hypot(...a);
    return a.map((v) => v / l);
  },
  crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function cam(s) {
  const z = nor(sub(s.at, s.eye));
  let x = nor(crs(z, s.up || [0, 0, 1])),
    y = crs(x, z);
  const c = Math.cos(s.roll || 0),
    k = Math.sin(s.roll || 0);
  [x, y] = [x.map((v, i) => v * c + y[i] * k), y.map((v, i) => v * c - x[i] * k)];
  return { o: s.eye, x, y, z, fl: s.fl, sh: s.shx || 0 };
}
export const see = (C, p) => {
  const d = sub(p, C.o),
    w = dot(d, C.z);
  return [(dot(d, C.x) / w) * C.fl - (C.sh || 0), (dot(d, C.y) / w) * C.fl, w];
};
const J = JSON.parse(readFileSync(new URL('../stars/stars.json', import.meta.url))),
  rot = (a, [x, y]) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [c * x + s * y, -s * x + c * y];
  }; // same as rot(a)*p in the shader (GLSL stores columns)
export function star(s, m) {
  const q = rot(0.454, m).map((v) => v * 1.25),
    r = Math.hypot(...q);
  return [...rot(-(s.turn - s.swirl * Math.log(Math.max(r, 0.02))), q), 0.006];
}
export function ring(s, t, i, a, r, z) {
  // ring i, bearing a (turning with the ring), r from its inner edge, z from the floor
  const b = a - (s.T * G_[i][2] + G_[i][3]),
    q = [(G_[i][0] + r) * Math.cos(b), (G_[i][0] + r) * Math.sin(b), G_[i][1] + z];
  if (t < L.TX) return [q[0], q[1], 2 * ZW - q[2]];
  const R = L.rings(t - L.OA),
    P = R.P.slice(i * 4, i * 4 + 4),
    M = R.M.slice(i * 9, i * 9 + 9),
    d = [q[0], q[1], q[2] - P[3]],
    o = [0, 1, 2].map((c) => (M[c * 3] * d[0] + M[c * 3 + 1] * d[1] + M[c * 3 + 2] * d[2]) * P[1]);
  o[2] += P[0];
  return o;
}
export const mean = (n, xiu) => {
  const A = J.asterisms.find((a) => a.name_trad === n && a.xiu === xiu),
    p = A.stars.map((i) => J.stars[i]);
  return [p.reduce((s, v) => s + v.x, 0) / p.length, p.reduce((s, v) => s + v.y, 0) / p.length];
};
export const starOf = (hip) => {
  const s = J.stars.find((v) => v.id === 'HIP' + hip);
  return s && [s.x, s.y];
};
if (process.argv[1].endsWith('anchors.mjs')) {
  const A = JSON.parse(readFileSync(process.argv[2])),
    out = {};
  for (const k of A) {
    const tr = [];
    for (let f = Math.round(k.t0 * 30); f <= Math.round(k.t1 * 30); f++) {
      const t = f / 30,
        s0 = L.at(t)[0][0],
        s = !k.real && !k.edge && s0.s === 'real' ? s0.next : s0,
        C = cam(s);
      const p = k.real
        ? [k.real[1] * Math.cos(k.real[2]), k.real[1] * Math.sin(k.real[2]), k.real[3] + s.dz[k.real[0]]]
        : k.edge
          ? ((R) => [k.edge[0] * R[0], k.edge[0] * R[1], k.edge[1] + s.dz[0]])(C.x)
          : k.ring
            ? ring(s, t, ...k.ring)
            : star(s, k.m || (k.hip ? starOf(k.hip) : mean(k.ast, !!k.xiu)));
      tr.push(see(C, p).map((v) => +v.toFixed(5)));
    }
    out[k.id] = { f0: Math.round(k.t0 * 30), tr };
  }
  writeFileSync(process.argv[3], JSON.stringify(out));
}
