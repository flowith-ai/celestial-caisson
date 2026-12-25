// Lays out the whole ceiling: six bands of carved cloud, joinery, back boards, the star chart, and the small joinery that repeats around each ring.
// Metres, z up, the eye below looking up. Each vertex only knows which ring it belongs to; opening and lighting are worked out per ring on the GPU.
import * as T from 'three';
const TAU = Math.PI * 2,
  { sin, cos, abs, min, max, floor, hypot, SQRT2 } = Math;
export const RINGS = ['T0', 'D1', 'P1', 'C1', 'P2', 'M', 'C2', 'P3', 'C3', 'W', 'S'];
export const RI = { ...Object.fromEntries(RINGS.map((k, i) => [k, i])), P4: 10, SKY: 10 };
export const SKY_Z = 2.36,
  SKY_H = 0.55;

const rng = (s) => () => {
  s = (s + 1831565813) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const smo = (a, b, x) => {
  x = min(1, max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const lobe = (r, d, a, b) => (t) => r - d * (1 - smo(a, b, 2 * abs((((((8 * t) / TAU + 0.5) % 1) + 1) % 1) - 0.5))); // the eight-lobed edge
const E1 = lobe(1.365, 0.07, 0.22, 0.58),
  E2 = lobe(1.022, 0.062, 0.08, 0.52);

// ---- vertex collector
class Buf {
  constructor(rel) {
    this.p = [];
    this.n = [];
    this.u = [];
    this.d = [];
    this.i = [];
    this.r = rel ? [] : null;
  }
  get c() {
    return this.p.length / 3;
  }
  v(p, n, u, ring, seed, pig, ao = 1, r) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.u.push(u[0], u[1]);
    this.d.push(ring, seed, pig, ao);
    this.r && this.r.push(r[0], r[1]);
  }
  geo(normals) {
    const g = new T.BufferGeometry(),
      f = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n));
    f('position', this.p, 3);
    f('normal', this.n, 3);
    f('uv', this.u, 2);
    f('aD', this.d, 4);
    this.r && f('aRel', this.r, 2);
    g.setIndex(this.c > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1));
    normals && g.computeVertexNormals();
    return g;
  }
}

// ---- section of a cloud band: r and z at a few dozen heights in each of 256 directions
function profile(m) {
  if (m.at) return m.at;
  const un = (a) => {
      const s = atob(a.d),
        o = new Float32Array(s.length / 2);
      for (let i = 0; i < o.length; i++) o[i] = a.o + a.s * (s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8));
      return o;
    },
    R = un(m.r),
    Z = un(m.z),
    { n, m: k } = m;
  return (m.at = (t, v) => {
    const c = t * n,
      a = floor(c) % n,
      b = (a + 1) % n,
      u = c - floor(c),
      d = min(k - 1.001, max(0, (v / m.V) * (k - 1))),
      f = floor(d),
      p = d - f,
      q = (x) => (x[a * k + f] * (1 - p) + x[a * k + f + 1] * p) * (1 - u) + (x[b * k + f] * (1 - p) + x[b * k + f + 1] * p) * u;
    return [q(R), q(Z)];
  });
}
const wrap = (a, t) => {
  const u = t * a.length - 0.5 + a.length,
    i = floor(u),
    f = u - i;
  return a[i % a.length] * (1 - f) + a[(i + 1) % a.length] * f;
};

export function relief(key, m, height, { segs, phase = 0, nT, nS, gap = 0, dr = 0, thick = 0.045 }, rnd) {
  const b = new Buf(1),
    at = profile(m),
    ring = RI[key],
    fr = (t) => (((t / TAU) % 1) + 1) % 1;
  const col = (t, H = floor(t / Math.PI + 1e-9)) => {
    // one column in one direction: position, normal, texture coordinates
    const c = cos(t),
      s = sin(t),
      k = fr(t),
      y0 = wrap(m.y0, k),
      y1 = wrap(m.y1, k),
      q = Array.from({ length: nS + 1 }, (_, i) => at(k, y0 + ((y1 - y0) * i) / nS));
    return q.map((g, i) => {
      const A = q[min(nS, i + 1)],
        B = q[max(0, i - 1)];
      let nr = A[1] - B[1],
        nz = B[0] - A[0];
      const l = hypot(nr, nz);
      nr /= l;
      nz /= l;
      const v = y0 + ((y1 - y0) * i) / nS,
        h = (m.lo + (m.hi - m.lo) * height(k, 1 - v / m.V)) * min(1, (14 * i) / nS, 18 * (1 - i / nS) + 0.25),
        r = g[0] + dr;
      return {
        P: [(r + nr * h) * c, (r + nr * h) * s, g[1] + nz * h],
        N: [nr * c, nr * s, nz],
        U: [t * m.ref * 10, v * 10],
        R: [min(1, max(0, t / Math.PI - H)), ((H & 1 ? m.H / 2 : 0) + m.pad + (v / m.V) * m.rows) / m.H],
        B: [(r - nr * thick) * c, (r - nr * thick) * s, g[1] - nz * thick],
      };
    });
  };
  for (let j = 0; j < segs; j++) {
    const a = (j / segs) * TAU + phase,
      z = ((j + 1) / segs) * TAU + phase,
      mid = (a + z) / 2,
      g = gap / at(fr(mid), 0.1)[0],
      seed = rnd();
    const cuts = [a + g, ...Array.from({ length: 5 }, (_, i) => i * Math.PI).filter((x) => x > a + 1e-4 && x < z - 1e-4), z - g];
    for (let e = 0; e < cuts.length - 1; e++) {
      const s0 = cuts[e],
        s1 = cuts[e + 1],
        n = max(2, Math.round((nT * (s1 - s0)) / TAU)),
        H = floor((s0 + s1) / 2 / Math.PI),
        o = b.c;
      for (let i = 0; i <= n; i++)
        for (const q of col(s0 + ((s1 - s0) * i) / n, H)) {
          b.v(q.P, q.N, q.U, ring, seed, 0, 1, q.R);
        }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < nS; k++) {
          const x = o + i * (nS + 1) + k,
            y = x + nS + 1;
          b.i.push(x, y, x + 1, x + 1, y, y + 1);
        }
    }
    for (const [t, sg] of [
      [a + g, -1],
      [z - g, 1],
    ]) {
      // the sections at both ends
      const c = col(t),
        o = b.c,
        N = [-sin(t) * sg, cos(t) * sg, 0];
      for (const q of c) {
        b.v(q.P, N, [q.U[1], 0], ring, seed, 7, 0.5, q.R);
        b.v(q.B, N, [q.U[1], thick * 10], ring, seed, 7, 0.3, q.R);
      }
      for (let k = 0; k < nS; k++) {
        const x = o + k * 2;
        sg > 0 ? b.i.push(x, x + 1, x + 2, x + 2, x + 1, x + 3) : b.i.push(x, x + 2, x + 1, x + 2, x + 3, x + 1);
      }
    }
  }
  return b.geo();
}

// the gilt frame of the square well and the spokes at its corners: flat panels of carved cloud
export function boards(m, height, list, { width, thick, nU, nV }, rnd) {
  const b = new Buf(1),
    ring = RI.S,
    RIM = 0.0075;
  for (const { at, ext, off } of list) {
    const s0 = min(...[-1, 0, 1].map((g) => ext((g * width) / 2)[0])),
      up = (off + 0.01) / m.L >= 0.5,
      seed = rnd(),
      E = at((ext(0)[0] + ext(0)[1]) / 2, 0);
    const pt = (i, j) => {
      const w = (j / nV - 0.5) * width,
        [a, z] = ext(w),
        x = a + ((z - a) * i) / nU,
        t = (x - s0 + off) / m.L,
        v = w + width / 2,
        e = min(v, width - v),
        f = min(x - a, z - x),
        h = e < RIM ? 0.0046 : m.lo + (m.hi - m.lo) * height(t, 1 - v / m.V);
      return {
        p: [...at(x, w), m.z0 - h * min(1, 0.35 + e * 160) * min(1, 0.35 + f * 160)],
        r: [t * 2 - (up ? 1 : 0), ((up ? m.H / 2 : 0) + m.pad + (v / m.V) * m.rows) / m.H],
        u: [x * 10, w * 10],
      };
    };
    const o = b.c;
    for (let i = 0; i <= nU; i++)
      for (let j = 0; j <= nV; j++) {
        const q = pt(i, j);
        b.v(q.p, [0, 0, -1], q.u, ring, seed, 0, 1, q.r);
      }
    for (let i = 0; i < nU; i++)
      for (let j = 0; j < nV; j++) {
        const x = o + i * (nV + 1) + j,
          y = x + nV + 1;
        b.i.push(x, y, x + 1, x + 1, y, y + 1);
      }
    const U = Array.from({ length: nU + 1 }, (_, i) => i),
      V = Array.from({ length: nV + 1 }, (_, i) => i);
    for (const row of [U.map((i) => pt(i, 0)), U.map((i) => pt(i, nV)), V.map((j) => pt(0, j)), V.map((j) => pt(nU, j))]) {
      const c = b.c,
        A = row[0].p,
        B = row.at(-1).p,
        l = hypot(B[0] - A[0], B[1] - A[1]);
      let N = [(B[1] - A[1]) / l, -(B[0] - A[0]) / l, 0];
      if (N[0] * (A[0] - E[0]) + N[1] * (A[1] - E[1]) < 0) N = N.map((x) => -x);
      row.forEach((q, i) => {
        const x = (i / (row.length - 1)) * l * 10;
        b.v(q.p, N, [x, 0], ring, seed, 7, 0.8, [0, 0]);
        b.v([q.p[0], q.p[1], m.z0 + thick], N, [x, thick * 10], ring, seed, 7, 0.4, [0, 0]);
      });
      for (let i = 0; i < row.length - 1; i++) {
        const x = c + i * 2;
        b.i.push(x, x + 1, x + 2, x + 2, x + 1, x + 3);
      }
    }
  }
  return b.geo();
}
export const frameList = () =>
  Array.from({ length: 4 }, (_, F) => {
    const a = (F * TAU) / 4 + TAU / 8,
      X = cos(a),
      Y = sin(a),
      I = 0.351,
      L = 0.13;
    return {
      off: F,
      at: (x, w) => {
        const q = I + L / 2 + w;
        return [q * X - x * Y, q * Y + x * X];
      },
      ext: (w) => [-(I + L / 2 + w) + 0.001, I + L / 2 + w - 8e-4],
    };
  });
export const spokeList = () =>
  Array.from({ length: 4 }, (_, F) => {
    const a = (F * TAU) / 4,
      X = cos(a),
      Y = sin(a);
    return { off: F * 0.34, at: (x, w) => [x * X - w * Y, x * Y + w * X], ext: (w) => [0.481 * SQRT2 - abs(w) + 0.0015, 0.822] };
  });

// ---- turned joinery: mouldings, the coves below the railings, arched beams
function sweep(b, ring, { segs, phase = 0, arc, nT, nS, prof, pig, ao, flip, gap = 0.0012, len = 0.1 }, rnd) {
  const g = Math.round(nT / segs);
  for (let j = 0; j < segs; j++) {
    const a = arc?.[0] ?? (j / segs) * TAU + phase,
      z = arc?.[1] ?? ((j + 1) / segs) * TAU + phase,
      R = prof(0.5, (a + z) / 2)[0],
      e = gap / R,
      seed = rnd(),
      o = b.c;
    for (let i = 0; i <= g; i++) {
      const t = a + e + ((z - a - 2 * e) * i) / g,
        c = cos(t),
        s = sin(t);
      for (let k = 0; k <= nS; k++) {
        const v = k / nS,
          [r, y] = prof(v, t),
          [r1, y1] = prof(min(1, v + 0.001), t),
          [r0, y0] = prof(max(0, v - 0.001), t);
        let nr = y0 - y1,
          nz = r1 - r0;
        const l = hypot(nr, nz) || 1;
        nr /= l;
        nz /= l;
        if (flip) {
          nr = -nr;
          nz = -nz;
        }
        b.v([r * c, r * s, y], [nr * c, nr * s, nz], [t * R * 10, v * len * 10], ring, seed, pig(v), ao ? ao(v) : 1);
      }
    }
    for (let i = 0; i < g; i++)
      for (let k = 0; k < nS; k++) {
        const x = o + i * (nS + 1) + k,
          y = x + nS + 1;
        flip ? b.i.push(x, y, x + 1, x + 1, y, y + 1) : b.i.push(x, x + 1, y, x + 1, y + 1, y);
      }
  }
}
// a flat board: four corners and a thickness
function slab(b, ring, quad, thick, pig, seed, uv) {
  const g = quad.map((q) => new T.Vector3(...q)),
    n = g[1].clone().sub(g[0]).cross(g[3].clone().sub(g[0])).normalize(),
    W = g[0].distanceTo(g[1]),
    H = g[0].distanceTo(g[3]),
    f = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
  const face = (P, N, U) => {
      const o = b.c;
      P.forEach((p, i) => b.v(p.toArray(), N.toArray(), U[i], ring, seed, pig));
      b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    },
    k = g.map((p) => p.clone().addScaledVector(n, -thick));
  face(
    g,
    n,
    f.map(([x, y]) => (uv ? uv(x, y) : [x * W * 10, y * H * 10])),
  );
  face(
    [k[0], k[3], k[2], k[1]],
    n.clone().negate(),
    f.map(([x, y]) => [x * W * 10, y * H * 10]),
  );
  for (let i = 0; i < 4; i++) {
    const a = g[i],
      c = g[(i + 1) % 4],
      A = k[i],
      C = k[(i + 1) % 4],
      N = A.clone().sub(a).cross(c.clone().sub(a)).normalize(),
      l = a.distanceTo(c) * 10;
    face([a, A, C, c], N, [
      [0, 0],
      [0, thick * 10],
      [l, thick * 10],
      [l, 0],
    ]);
  }
}
const MOLD = [
  [1.16, 1.56],
  [1.16, 1.548],
  [1.166, 1.54],
  [1.176, 1.535],
  [1.178, 1.527],
  [1.185, 1.524],
  [1.187, 1.518],
  [1.194, 1.516],
  [1.196, 1.51],
  [1.203, 1.508],
  [1.207, 1.504],
  [1.214, 1.5],
  [1.226, 1.493],
  [1.242, 1.488],
  [1.262, 1.485],
  [1.28, 1.484],
  [1.282, 1.474],
  [1.29, 1.473],
  [1.292, 1.462],
  [1.303, 1.452],
  [1.306, 1.442],
  [1.318, 1.434],
  [1.336, 1.43],
  [1.34, 1.42],
];
const along = ((P) => {
  const d = [0];
  for (let i = 1; i < P.length; i++) d.push(d[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = d.at(-1);
  return (v) => {
    const x = min(L - 1e-6, max(0, v) * L);
    let i = 1;
    while (d[i] < x) i++;
    const f = (x - d[i - 1]) / (d[i] - d[i - 1]);
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f];
  };
})(MOLD);
const wallR = (z) => 0.785 - (z - 1.92) * 0.452,
  OCT = 1 / cos(TAU / 16);

export function wood(rnd, q = 1) {
  const b = new Buf(),
    n = (x) => Math.round(x * q);
  // mouldings: gold, malachite, gold, azurite, white
  const band = (v) => (v < 0.05 ? 3 : v < 0.15 ? 2 : v < 0.34 ? 3 : v < 0.64 ? 2 : v < 0.72 ? 3 : v < 0.82 ? 1 : 5);
  sweep(
    b,
    RI.M,
    { segs: 8, phase: TAU / 16, gap: 0, nT: n(640), nS: 96, len: 0.3, prof: (v) => along(1 - v), pig: (v) => band(1 - v) },
    rnd,
  );
  // the coves under the three rings of pavilions
  for (const [k, e, z, back] of [
    ['P1', () => 1.5, 0.34, 1.65],
    ['P2', (t) => E1(t) - 0.021, 1.045, 1.41],
    ['P3', (t) => E2(t) - 0.01, 1.665, 1.045],
  ])
    sweep(
      b,
      RI[k],
      {
        segs: 32,
        nT: 512,
        nS: 3,
        len: 0.15,
        prof: (v, t) => [(e(t) + 0.008) * (1 - v) + back * v, z - 0.004],
        pig: () => 8,
        ao: (v) => 0.75 - 0.45 * v,
        flip: true,
      },
      rnd,
    );
  // the vermilion screen behind the brackets, the wooden soffit outside the mouldings, the posts between the back boards of the second tier
  sweep(
    b,
    RI.D1,
    { segs: 84, nT: 336, nS: 1, len: 0.066, gap: 0.0008, prof: (v) => [1.652 - 0.066 * v, 0.2105], pig: () => 0, ao: () => 0.9 },
    rnd,
  );
  sweep(
    b,
    RI.D1,
    {
      segs: 84,
      nT: 336,
      nS: 1,
      len: 0.014,
      gap: 0.0008,
      prof: (v) => [1.586, 0.2105 + 0.0155 * v],
      pig: () => 0,
      ao: (v) => 0.9 - 0.3 * v,
    },
    rnd,
  );
  sweep(
    b,
    RI.M,
    { segs: 24, nT: 288, nS: 2, len: 0.168, prof: (v) => [1.5 - 0.168 * v, 1.4215], pig: () => 7, ao: (v) => 0.2 + 0.5 * v },
    rnd,
  );
  for (let j = 0; j < 24; j++) {
    const a = ((j + 0.5) / 24) * TAU,
      X = cos(a),
      Y = sin(a),
      at = (z, s) => [1.524 * X - s * Y, 1.524 * Y + s * X, z];
    slab(
      b,
      RI.P2,
      [at(1.018, 0.0245), at(1.018, -0.0245), at(1.42, -0.0245), at(1.42, 0.0245)],
      0.026,
      j % 3 === 1 ? 6 : 9,
      rnd(),
      (x, y) => [y * 4, x * 0.5 + j],
    );
  }
  // the eight posts between the panels of the gods, the arched beam above them and the cover strips
  for (let F = 0; F < 8; F++) {
    const a = ((F + 0.5) * TAU) / 8,
      X = cos(a),
      Y = sin(a),
      w = 0.025 + ((F * 5) % 4) * 0.001,
      at = (z, s) => {
        const r = wallR(z) * OCT - 0.03;
        return [r * X - s * Y, r * Y + s * X, z - 0.0145];
      };
    slab(b, RI.W, [at(1.921, w), at(1.921, -w), at(2.222, -w), at(2.222, w)], 0.043, 9, rnd(), (x, y) => [y * 3.4, x * 0.52 + F * 3.1]);
  }
  const E = (x) => Math.sign(x) * abs(x) ** 0.851;
  sweep(
    b,
    RI.W,
    {
      segs: 8,
      phase: TAU / 16,
      nT: 256,
      nS: 28,
      len: 0.235,
      prof: (v) => {
        const a = v * 4.05 - 0.4;
        return [0.6225 + 0.058 * E(cos(a)), 2.212 - 0.056 * E(sin(a))];
      },
      pig: () => 3,
    },
    rnd,
  );
  sweep(
    b,
    RI.W,
    {
      segs: 8,
      phase: TAU / 16,
      nT: 256,
      nS: 2,
      len: 0.05,
      prof: (v, t) => {
        const u = (((((t * 8) / TAU + 0.5) % 1) + 1) % 1) - 0.5,
          k = wallR(2.186) / cos((u * TAU) / 8) + 0.004;
        return [k + (0.64 - k) * v, 2.186];
      },
      pig: () => 3,
    },
    rnd,
  );
  // the cinnabar edge outside the gilt frame, and the border of the star chart
  const I = 0.351,
    L = 0.13;
  for (let F = 0; F < 4; F++) {
    const B = (F * TAU) / 4,
      rot = ([x, y]) => [x * cos(B) - y * sin(B), x * sin(B) + y * cos(B), 1.943],
      X = 0.0578,
      w = 0.0062,
      Q = (I + L) * SQRT2,
      A = [
        [0.8, X],
        [Q - X, X],
        [X, Q - X],
        [X, 0.8],
      ],
      C = [
        [0.8, X + w],
        [Q - X + w * 0.4142, X + w],
        [X + w, Q - X + w * 0.4142],
        [X + w, 0.8],
      ],
      sd = rnd();
    for (let i = 0; i < 3; i++) slab(b, RI.S, [A[i], A[i + 1], C[i + 1], C[i]].map(rot), 0.05, 0, sd);
    sweep(
      b,
      RI.S,
      {
        segs: 1,
        arc: [B + 0.078, B + TAU / 4 - 0.078],
        nT: 90,
        nS: 2,
        len: 0.02,
        prof: (v) => (v < 0.5 ? [0.8015, 1.916] : [0.7955, 1.912]),
        pig: () => 3,
      },
      rnd,
    );
    for (const [r0, r1, z, pg] of [
      [0.52, 0.549, 2.332, 3],
      [0.549, 0.592, 2.321, 0],
    ]) {
      const p = (r, a) => [r * SQRT2 * cos(a), r * SQRT2 * sin(a), z];
      slab(b, RI.S, [p(r0, B), p(r0, B + TAU / 4), p(r1, B + TAU / 4), p(r1, B)], 0.05, pg, sd);
    }
  }
  return b.geo();
}

// ---- outer walls of the bands: vermilion hoops with a gold edge above and below; only seen from the side when taken apart
export function hoops(rnd) {
  const b = new Buf();
  for (const [k, r0, r1, z0, z1] of [
    ['T0', 1.875, 1.872, -0.006, 0.215],
    ['C1', 1.556, 1.552, 0.815, 1.118],
    ['C2', 1.192, 1.186, 1.512, 1.728],
    ['C3', 1.036, 1.03, 1.838, 1.93],
  ])
    sweep(
      b,
      RI[k],
      {
        segs: 24,
        nT: 288,
        nS: 24,
        len: z1 - z0,
        gap: 0.001,
        prof: (v) => [r0 + (r1 - r0) * v + (v < 0.1 || v > 0.9 ? 0.01 : 0), z0 + (z1 - z0) * v],
        pig: (v) => (v < 0.1 || v > 0.9 ? 3 : v < 0.15 || v > 0.85 ? 4 : 0),
        flip: true,
      },
      rnd,
    );
  return b.geo();
}

// ---- back boards: scrolling grass on the first tier, the gods on the second
export function drum(ring, { n, r, z0, z1, seg, gap }, rnd) {
  const b = new Buf();
  for (let j = 0; j < n; j++) {
    const a = (j / n) * TAU + gap / r,
      z = ((j + 1) / n) * TAU - gap / r,
      sd = rnd(),
      o = b.c;
    for (let i = 0; i <= seg; i++)
      for (const k of [0, 1]) {
        const t = a + ((z - a) * i) / seg;
        b.v([r * cos(t), r * sin(t), k ? z1 : z0], [-cos(t), -sin(t), 0], [j + 0.002 + (i / seg) * 0.996, k], RI[ring], sd, 6);
      }
    for (let i = 0; i < seg; i++) {
      const x = o + i * 2;
      b.i.push(x, x + 1, x + 2, x + 2, x + 1, x + 3);
    }
  }
  return b.geo();
}
// the eight sloping panels of the gods
export function gods(rnd) {
  const b = new Buf(),
    cell = [6, 0, 1, 2, 3, 5, 7, 4],
    z0 = 1.918,
    z1 = 2.246,
    r0 = wallR(z0) * OCT,
    r1 = wallR(z1) * OCT,
    D = Math.PI / 8 - 0.01 / r0;
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU,
      X = cos(a),
      Y = sin(a),
      sd = rnd(),
      p = (x, y) => {
        const r = r0 + (r1 - r0) * y,
          u = r * cos(D),
          w = (x * 2 - 1) * r * sin(D);
        return [u * X - w * Y, u * Y + w * X, z0 + (z1 - z0) * y];
      },
      A = new T.Vector3(...p(0, 0)),
      N = new T.Vector3(...p(1, 0))
        .sub(A)
        .cross(new T.Vector3(...p(0, 1)).sub(A))
        .normalize();
    if (N.x * X + N.y * Y > 0) N.negate();
    const o = b.c,
      nx = 8,
      ny = 6;
    for (let i = 0; i <= nx; i++)
      for (let k = 0; k <= ny; k++) b.v(p(i / nx, k / ny), N.toArray(), [cell[j] + 0.002 + (i / nx) * 0.996, k / ny], RI.W, sd, 6);
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < ny; k++) {
        const x = o + i * (ny + 1) + k,
          y = x + ny + 1;
        b.i.push(x, y, x + 1, x + 1, y, y + 1);
      }
  }
  return b.geo();
}
export function sky() {
  const g = SKY_H * SQRT2,
    b = new Buf();
  [
    [0, -g],
    [-g, 0],
    [0, g],
    [g, 0],
  ].forEach((p, i) =>
    b.v(
      [...p, SKY_Z],
      [0, 0, -1],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ][i],
      RI.SKY,
      0.5,
      6,
    ),
  );
  b.i.push(0, 1, 2, 0, 2, 3);
  return b.geo();
}
// 0-1 coordinates on the chart <-> a place in the well
export const skyUV = (x, y) => {
  const n = SKY_H * SQRT2;
  return [(y / n - x / n + 1) / 2, (y / n + x / n + 1) / 2];
};

// ---- small joinery that repeats around each ring: railings, hanging posts, pavilions, brackets
function edge(e, n, z, per) {
  // set out evenly along the eight-lobed edge
  const N = 4096,
    L = [0];
  for (let i = 1; i <= N; i++) {
    const a = ((i - 1) / N) * TAU,
      b = (i / N) * TAU;
    L.push(L[i - 1] + hypot(e(b) * cos(b) - e(a) * cos(a), e(b) * sin(b) - e(a) * sin(a)));
  }
  const yaw = (t) => -Math.atan2((e(t + 0.001) - e(t - 0.001)) / 0.002, e(t)),
    o = [];
  let l = 0;
  for (let h = 0; h < n; h++) {
    const u = ((h + 0.5) / n) * L[N];
    while (L[l + 1] < u) l++;
    const t = ((l + (u - L[l]) / (L[l + 1] - L[l])) / N) * TAU;
    o.push({ th: t, r: e(t), z, yaw: yaw(t), s: L[N] / n / 0.05, g: floor(h / per) });
  }
  return o;
}
const ringOf = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
export function parts(kit) {
  const out = [],
    add = (kind, ring, items, o = {}) => out.push({ kind, ring, items, ...o });
  const bb = kit.DOUGONG[0].g;
  bb.computeBoundingBox();
  const y0 = bb.boundingBox.min.y,
    y1 = bb.boundingBox.max.y,
    d = (1.6 + 0.03 - 1.49) / (y1 - y0);
  add(
    'DOUGONG',
    'D1',
    ringOf(96, (th) => ({ th, r: 1.49 - y0 * d, d, z: 0.188 })),
  );
  add(
    'DOUGONG',
    'D1',
    ringOf(96, (th) => ({ th, r: 1.667 + y1 * 0.64, d: 0.64, z: 0.188, yaw: Math.PI })),
  ); // once round the outer ring, facing out
  for (const [k, e, z, c, p] of [
    ['P1', () => 1.5, 0.34, 32, 6],
    ['P2', (t) => E1(t) - 0.021, 1.045, 32, 5],
    ['P3', (t) => E2(t) - 0.01, 1.665, 32, 4],
  ]) {
    add(
      'RAIL',
      k,
      edge((t) => e(t) + 0.002, c * p, z, p),
      { wob: 0.5 },
    );
    add('FASCIA', k, edge(e, c * p, z - 0.042, p), { wob: 0.4 });
  }
  const seq = ['HALL_A', 'HALL_B', 'HALL_A', 'PAV_R'];
  for (const k of ['HALL_A', 'HALL_B', 'PAV_R'])
    add(
      k,
      'P1',
      ringOf(32, (t, i) => ({ i, th: t + TAU / 64, r: 1.514, z: 0.34 })).filter((b) => seq[b.i % 4] === k),
    );
  add(
    'GALLERY',
    'P1',
    ringOf(32, (th) => ({ th, r: 1.556, z: 0.34 })),
  );
  const g = (t) => E1(t) - 0.021;
  for (const [k, B] of [
    ['HALL_A', 0],
    ['PAV_R', 1],
  ])
    add(
      k,
      'P2',
      ringOf(8, (_, i) => {
        const t = ((i * 2 + B) / 16) * TAU;
        return { th: t, r: g(t) + 0.016, z: 1.045 };
      }),
    );
  add(
    'GALLERY',
    'P2',
    ringOf(48, (_, B) => ({
      th: ((floor(B / 3) + 0.5) / 16) * TAU + ((B % 3) - 1) * 0.0775,
      r: 1.392 - (B % 3 === 1 ? 0 : 0.006),
      z: 1.045,
      yaw: ((B % 3) - 1) * -0.1,
    })),
  );
  const w = (t) => E2(t) - 0.01;
  add(
    'HALL_S',
    'P3',
    ringOf(16, (t, i) => ({ th: t, r: w(t) + (i % 2 ? 0.012 : 0.01), z: 1.665, k: i % 2 ? 0.84 : 0.92 })),
  );
  add(
    'HALL_S',
    'P3',
    ringOf(16, (_, B) => {
      const n = B >> 1,
        s = B % 2 ? 1 : -1;
      return { th: (n / 8) * TAU + s * 0.098, r: w((n / 8) * TAU) + 0.046, z: 1.665, k: 0.66 };
    }),
  );
  const j = ringOf(4, (t) => t + TAU / 8),
    q = (F, z) =>
      j.flatMap((t) =>
        Array.from({ length: 14 }, (_, i) => {
          const h = (i - 6.5) * 0.05,
            Q = 0.351 + F,
            a = Math.atan2(-h, Q);
          return { th: t + a, r: hypot(h, Q), yaw: -a, z };
        }),
      );
  add('RAIL', 'P4', q(-0.004, 2.075), { wob: 0.4 });
  add('FASCIA', 'P4', q(-0.006, 2.033), { wob: 0.4 });
  add(
    'HALL_S',
    'P4',
    j.map((t) => ({ th: t, r: 0.361, z: 2.075 })),
  );
  return out;
}
export function matrices({ items, wob = 1 }, rnd) {
  const M = T.Matrix4,
    w = wob;
  return items.map((h) => {
    const m = new M()
      .makeRotationZ(h.th - Math.PI / 2 + (h.yaw || 0))
      .setPosition(h.r * cos(h.th), h.r * sin(h.th), h.z)
      .multiply(
        new M()
          .makeRotationFromEuler(new T.Euler((rnd() - 0.5) * 0.01 * w, (rnd() - 0.5) * 0.008 * w, (rnd() - 0.5) * 0.014 * w))
          .setPosition((rnd() - 0.5) * 0.0012 * w, (rnd() - 0.5) * 0.0016 * w, (rnd() - 0.5) * 0.001 * w),
      );
    h.s && m.scale(new T.Vector3(h.s, 1, 1));
    h.d && m.scale(new T.Vector3(1, h.d, 1));
    h.k && m.scale(new T.Vector3(h.k, h.k, h.k));
    return m;
  });
}
// Is a piece old or a later repair? 1 body, 2 lower eaves, 4 upper eaves, 8 = pale wood such as railings and brackets. Inferred from reports of the restoration and photographs of the ceiling today
// (railings and hanging trim almost all new, about three pavilions in four new throughout, one stretch of old brackets left), never checked piece by piece
const far = (a, b) => abs(((((a - b + Math.PI) % TAU) + TAU) % TAU) - Math.PI),
  seq = {};
export function ages(p, rnd) {
  return p.items.map((h) => {
    const r = rnd(),
      u = rnd(),
      th = h.th;
    if (p.kind === 'DOUGONG') return far(th, 3.35) + (r - 0.5) * 0.1 > 0.92 ? 15 : 8;
    if (p.kind === 'RAIL' || p.kind === 'FASCIA') return r > 0.05 ? 15 : 8;
    if (p.kind === 'GALLERY') return r < 0.8 ? 7 : 0;
    const n = { P1: 32, P2: 16, P3: 32, P4: 4 }[p.ring],
      c = Math.round(((((th % TAU) + TAU) % TAU) / TAU) * n);
    return (c * 7 + (c >> 2)) % 4 === 1 ? (u < 0.74 ? 0 : u < 0.87 ? 2 : 4) : u < 0.88 ? 7 : u < 0.94 ? 5 : 3;
  });
}
export { rng };
