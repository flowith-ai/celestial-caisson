// Models of the small joinery: at most six groups each; @0 desktop, @1 phone, @2 for shadows
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const flat = (a, n) => {
  const o = new Float32Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = a.getComponent(i, k);
  return o;
};
// a quad: the distance from each corner to its four sides in metres, so that the fragment shader can take the least and draw an outline; other faces get a large number
function edges(g) {
  const I = g.index.array,
    P = g.attributes.position.array,
    K = g.attributes.aK.array,
    n = P.length / 3,
    E = new Float32Array(n * 4).fill(9),
    par = Int32Array.from({ length: n }, (_, i) => i),
    fd = (i) => {
      while (par[i] !== i) i = par[i] = par[par[i]];
      return i;
    },
    tri = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const a = fd(I[i]);
    par[fd(I[i + 1])] = a;
    par[fd(I[i + 2])] = a;
  }
  for (let i = 0; i < I.length; i += 3) {
    const a = fd(I[i]),
      t = tri.get(a);
    t ? t.push(i) : tri.set(a, [i]);
  }
  for (const t of tri.values()) {
    if (t.length !== 2) continue;
    const A = [I[t[0]], I[t[0] + 1], I[t[0] + 2]],
      B = [I[t[1]], I[t[1] + 1], I[t[1] + 2]],
      pg = K[A[0] * 2];
    if (pg !== 1 && pg !== 2) continue;
    const k = A.findIndex((x) => !B.includes(x)),
      o = B.find((x) => !A.includes(x));
    if (k < 0 || o === undefined) continue;
    const Q = [A[k], A[(k + 1) % 3], o, A[(k + 2) % 3]],
      V = Q.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
    let ok = true;
    const D = Q.map(() => [0, 0, 0, 0]);
    for (let e = 0; e < 4; e++) {
      const a = V[e],
        b = V[(e + 1) % 4],
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = Math.hypot(...u);
      if (l < 1e-6) {
        ok = false;
        break;
      }
      for (let i = 0; i < 4; i++) {
        const w = [V[i][0] - a[0], V[i][1] - a[1], V[i][2] - a[2]],
          h = (w[0] * u[0] + w[1] * u[1] + w[2] * u[2]) / l;
        D[i][e] = Math.sqrt(Math.max(0, w[0] ** 2 + w[1] ** 2 + w[2] ** 2 - h * h));
      }
    }
    if (!ok || Math.min(Math.max(D[0][1], D[3][1]), Math.max(D[0][2], D[1][2])) < 0.0036) continue;
    Q.forEach((i, j) => E.set(D[j], i * 4)); // faces too narrow to outline (roof tiles and the like)
  }
  return E;
}
// which members a piece is made of: points in the same place belong together. Each member notes which way it moves when taken apart, and when, from the top down
const FAR = { DOUGONG: [1.5, 1.2, 2.3], GALLERY: [0.3, 1.6, 1.1], RAIL: [0.2, 0, 1.6], FASCIA: [0, 0, 0] };
function pieces(gs, kind) {
  const n = gs.reduce((s, g) => s + g.attributes.position.count, 0),
    P = new Float32Array(n * 3),
    par = Int32Array.from({ length: n }, (_, i) => i),
    fd = (i) => {
      while (par[i] !== i) i = par[i] = par[par[i]];
      return i;
    };
  let o = 0;
  for (const g of gs) {
    P.set(g.attributes.position.array, o * 3);
    const I = g.index.array;
    for (let i = 0; i < I.length; i += 3) {
      const a = fd(I[i] + o);
      par[fd(I[i + 1] + o)] = a;
      par[fd(I[i + 2] + o)] = a;
    }
    o += g.attributes.position.count;
  }
  const H = new Map(),
    q = (x) => Math.round(x * 2e4) + 16384,
    lo = [9, 9, 9],
    hi = [-9, -9, -9];
  for (let i = 0; i < n; i++) {
    const k = (q(P[3 * i]) * 32768 + q(P[3 * i + 1])) * 32768 + q(P[3 * i + 2]),
      h = H.get(k);
    h === undefined ? H.set(k, i) : (par[fd(i)] = fd(h));
    for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c], P[3 * i + c]);
      hi[c] = Math.max(hi[c], P[3 * i + c]);
    }
  }
  const B = new Map();
  for (let i = 0; i < n; i++) {
    const r = fd(i);
    let b = B.get(r);
    b || B.set(r, (b = [9, 9, 9, -9, -9, -9]));
    for (let c = 0; c < 3; c++) {
      b[c] = Math.min(b[c], P[3 * i + c]);
      b[c + 3] = Math.max(b[c + 3], P[3 * i + c]);
    }
  }
  const F = FAR[kind] || [0.55, 0.8, 0.75],
    X = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const b = B.get(fd(i)),
      h = ((b[2] + b[5]) / 2 - lo[2]) / (hi[2] - lo[2]);
    for (let c = 0; c < 2; c++) X[4 * i + c] = ((b[c] + b[c + 3]) / 2 - (lo[c] + hi[c]) / 2) * F[c];
    X[4 * i + 2] = (h - 0.5) * (hi[2] - lo[2]) * F[2];
    X[4 * i + 3] = 1 - h;
  }
  o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    g.setAttribute('aX', new T.BufferAttribute(X.slice(o * 4, (o + c) * 4), 4));
    o += c;
  }
}
export async function loadKit(buf) {
  const l = new GLTFLoader();
  l.setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await l.parseAsync(buf, '');
  scene.updateMatrixWorld(true);
  const out = {};
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let k, s, q;
    if (o.userData.name) [k, s, q] = o.userData.name.split(/[.@]/);
    else [, k, s, q] = /^(\w+?)_?(\d)@?(\d)$/.exec(o.name.replace(/\./g, '')) || [];
    if (!k) return;
    const a = o.geometry.attributes,
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(flat(a.position, 3), 3));
    g.applyMatrix4(o.matrixWorld);
    g.setIndex(o.geometry.index);
    if (q !== '2') {
      g.setAttribute('normal', new T.BufferAttribute(flat(a.normal, 3), 3));
      g.setAttribute('uv', new T.BufferAttribute(flat(a.uv, 2), 2));
      const c = a.color,
        d = new Float32Array(c.count * 2);
      for (let i = 0; i < c.count; i++) {
        d[2 * i] = Math.min(6, Math.floor(c.getX(i) * 8));
        d[2 * i + 1] = c.getY(i);
      }
      g.setAttribute('aK', new T.BufferAttribute(d, 2));
      g.setAttribute('aE', new T.BufferAttribute(edges(g), 4));
      g.computeBoundingSphere();
    }
    ((out[k] ||= [])[+s] ||= {})[q === '2' ? 'lo' : 'g'] = g;
  });
  for (const k in out) {
    out[k] = out[k].filter(Boolean);
    const kind = k.replace(/X$/, '');
    pieces(
      out[k].map((x) => x.g),
      kind,
    );
    const lo = out[k].map((x) => x.lo).filter(Boolean);
    lo.length && pieces(lo, kind);
  }
  return out;
}
