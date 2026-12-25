// The camera line: one take, 160 seconds. Time is in seconds.
// gold 0 -> the vortex opens (the well shows from 5.4) -> down its throat into the well (mirror, city, door) 10 -> clouds and palace 40.8 -> hall 52.1 -> the well opens and closes 63.9 -> stars 104 -> the real ceiling 117.4. Each scene keeps its own clock; OA and OB convert.
// every scene supplies: eye, target, roll, focal length, and its light
import { G_, ZC, ZW, NR, cells } from './ring.js';
import { BW, BH, DOT } from './brand.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => a + (b - a) * k;
export function spline(K) {
  // K: [[t, v0, v1, ...], ...] natural cubic spline, continuous in velocity and acceleration
  const n = K.length,
    d = K[0].length - 1,
    t = K.map((k) => k[0]),
    M = [];
  for (let c = 1; c <= d; c++) {
    const y = K.map((k) => k[c]),
      m = Array(n).fill(0),
      u = Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      const s = (t[i] - t[i - 1]) / (t[i + 1] - t[i - 1]),
        p = s * m[i - 1] + 2;
      m[i] = (s - 1) / p;
      u[i] =
        ((6 * ((y[i + 1] - y[i]) / (t[i + 1] - t[i]) - (y[i] - y[i - 1]) / (t[i] - t[i - 1]))) / (t[i + 1] - t[i - 1]) - s * u[i - 1]) / p;
    }
    for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i];
    M.push([y, m]);
  }
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > t[i + 1]) i++;
    const h = t[i + 1] - t[i];
    const q = clamp(x, t[0], t[n - 1]),
      a = (t[i + 1] - q) / h,
      b = (q - t[i]) / h,
      over = x - q;
    return M.map(
      ([y, m]) =>
        a * y[i] +
        b * y[i + 1] +
        (((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h) / 6 +
        (over ? over * ((y[i + 1] - y[i]) / h) : 0),
    );
  };
}
const sun = (az, el) => [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
// ---- gold: the first frame is the vortex. It levels into a sea of cloud and a pavilion rises from its heart; the camera sinks to door height and flies level through the front door
export const TH = -1.215,
  KP = 1.15;
const TF = [Math.cos(TH), Math.sin(TH), 0]; // which way the pavilion faces, and its size
const gA = spline([
  [0, -1.341, 1.315, 1.05],
  [1.6, -1.338, 1.205, 0.86],
  [3.2, -1.315, 1.01, 0.6],
  [4.8, -1.278, 0.79, 0.372],
  [6.2, -1.245, 0.592, 0.24],
  [7.5, -1.224, 0.405, 0.168],
  [8.6, -1.2155, 0.252, 0.134],
  [9.5, TH, 0.14, 0.1225],
  [10.35, TH, 0.0537 * KP, 0.1215],
  [11.2, TH, -0.02, 0.1215],
]);
const gT = spline([
  [0, 0.02, 0.06, -0.1],
  [1.6, 0.015, 0.045, 0.02],
  [3.2, 0.008, 0.02, 0.125],
  [4.8, 0, 0, 0.165],
  [6.2, 0, 0, 0.15],
  [7.5, 0, 0, 0.13],
  [8.6, -0.1 * TF[0], -0.1 * TF[1], 0.1225],
  [9.5, -0.4 * TF[0], -0.4 * TF[1], 0.1215],
  [10.35, -0.5 * TF[0], -0.5 * TF[1], 0.1215],
  [11.2, -0.6 * TF[0], -0.6 * TF[1], 0.1215],
]);
export const pavZ = (t) => mix(-0.215, 0.045, ss(0.4, 6.0, t));
// the plaque over the door: leaning forward a little; a small lamp drifts from left to right and the letters light in turn

export function plaqueAt(t) {
  const q = PQ,
    c = Math.cos(q.tilt),
    s = Math.sin(q.tilt),
    n = [TF[0] * c, TF[1] * c, -s],
    y = [TF[0] * s, TF[1] * s, c],
    x = [-TF[1], TF[0], 0],
    C = [TF[0] * q.r * KP, TF[1] * q.r * KP, pavZ(t) + q.z * KP],
    hw = (q.h * BW) / BH,
    k = mix(-1.5, 1.5, ss(5.2, 9.4, t));
  return {
    bC: C,
    bX: x,
    bY: y,
    bN: n,
    bH: [hw * KP, q.h * KP, 0.0022 * KP],
    bL: C.map((v, i) => v + (n[i] * 0.055 + x[i] * hw * k + y[i] * -0.03) * KP),
    bE: [1, 0.8, 0.52].map((v) => v * q.e * ss(2.5, 6, t)),
    bP: 0.55,
  };
}
export const PQ = { r: 0.0705, z: 0.1318, h: 0.0094, tilt: 0.21, e: 0.0105 };
export function goldAt(t) {
  const [a, r, z] = gA(t),
    pz = pavZ(t),
    near = ss(4, 9.6, t);
  return {
    s: 'gold',
    ...plaqueAt(t),
    eye: [r * Math.cos(a), r * Math.sin(a), z],
    at: gT(t),
    roll: 0.1 * (1 - ss(0, 5.5, t)),
    fl: mix(mix(0.92, 0.86, ss(0, 5, t)), 0.74, ss(6.5, 10.35, t)),
    T: t,
    ap: mix(0.006, 0.0007, ss(1, 9.8, t)),
    foc: Math.max(0.1, Math.hypot(r + 0.02, z - pz - 0.1)),
    spin: 0.02 * t,
    fall: 0.018 * t,
    amp: 0.25,
    lev: ss(0.2, 6.2, t),
    rl: 0.75,
    pal: KP,
    pc: [0, 0, pz],
    th: TH,
    fog: 0.16 * (1 - 0.55 * near),
    e0: 1.3 * (1 - 0.8 * ss(2, 7, t)),
    e1: 14 * mix(1, 1.25, ss(1, 6, t)),
    hz: ss(2.5, 6.5, t),
    ee: 0.7,
    e2: 2.4 * mix(1, 0.16, ss(2, 8, t)),
    L2: [0, 0, pz + 0.085 * KP],
    R2: 0.022,
    L1: ((r) => [r * Math.cos(2.46 + t * 0.06), r * Math.sin(2.46 + t * 0.06), mix(0.85, 1.3, ss(1, 6, t))])(mix(1.95, 2.75, ss(1, 6, t))),
    R1: 0.12,
    ev: mix(1.15, 1, ss(3, 10, t)),
  };
}
// ---- clouds and palace (metres)
export function palaceAt(t) {
  const e = pE(t),
    l = pL(t),
    az = mix(0.05, 1.18, ss(27.4, 31.4, t)),
    el = mix(0.155, 0.44, ss(27, 31.4, t)),
    dusk = ss(35, 40.5, t);
  return {
    s: e[1] > 1.2 ? 'hall' : 'palace',
    eye: e,
    at: l,
    roll:
      0.03 * Math.sin((t - 18.6) * 0.42) * ss(18.6, 21, t) * (1 - ss(22, 28, t)) +
      0.016 * Math.sin((t - 30.2) * 0.75) * ss(30, 32, t) * (1 - ss(39.5, 41.4, t)),
    fl: mix(0.95, 0.72, ss(22, 30, t)),
    T: t,
    ap: mix(0.05, 0.02, ss(20, 30, t)),
    foc: mix(70, 13, ss(18, 30, t)),
    sun: sun(az, el),
    lamp: mix(0.5, 1, ss(17, 28, t)),
    mist: 0.42 + 0.3 * (1 - ss(18.5, 22, t)),
    veil: 0,
    fk: { L: 30, sz: 0.024, n: 420, d: [0.1, 0.05, -0.1], a: 0.9 * ss(28.5, 32.5, t) * (1 - ss(38, 41.4, t)) },
    key: sub(kW(t), DOOR),
    orbr: orbP(t),
    kk: mix(900, 170, ss(24, 30, t)) * (1 - 0.5 * ss(38, 41, t)),
    ks: mix(120, 30, ss(20, 28, t)),
    cz: -4,
    sunk: mix(1, 0.012, dusk) * mix(1.5, 1, ss(11, 16, t)),
    warm: 1,
    wv: [e[1] + (((t - 34.6) * 21) % 34) - 6, ss(34.6, 37.5, t)],
    dust: 0.016,
    ink: 3.5,
    amp: 0.24 * (1 - ss(29.6, 32.2, t)),
    ev: 1,
  };
}
export const OA = 22.3,
  OB = 43 + 1 / 3; // new time = old time + OA (clouds, palace, hall, well) or + OB (stars, return)
const add = (a, b) => a.map((v, i) => v + b[i]),
  sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
  mul = (a, k) => a.map((v) => v * k),
  nor = (a) => mul(a, 1 / Math.hypot(...a)),
  crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// key poses -> quaternion spline, so that turns speed up and slow down without a seam
function pose(K) {
  let last = null;
  const Q = K.map(([t, , f, u]) => {
      const z = nor(f),
        x = nor(crs(z, u)),
        y = crs(x, z),
        w = mul(z, -1); // right-handed: x right, y up, w backwards
      const m = [x[0], y[0], w[0], x[1], y[1], w[1], x[2], y[2], w[2]],
        tr = m[0] + m[4] + m[8];
      let q;
      if (tr > 0) {
        const s = Math.sqrt(tr + 1) * 2;
        q = [s / 4, (m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s];
      } else if (m[0] > m[4] && m[0] > m[8]) {
        const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2;
        q = [(m[7] - m[5]) / s, s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s];
      } else if (m[4] > m[8]) {
        const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2;
        q = [(m[2] - m[6]) / s, (m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s];
      } else {
        const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2;
        q = [(m[3] - m[1]) / s, (m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4];
      }
      if (last && dot(q, last) < 0) q = mul(q, -1);
      last = q;
      return [t, ...q];
    }),
    E = spline(K.map(([t, e]) => [t, ...e])),
    S = spline(Q);
  return (t) => {
    const e = E(t),
      [w, x, y, z] = nor(S(t));
    const f = [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))],
      u = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
    return { eye: e, f, up: u };
  };
}
// ---- the well, part one: out of the gold mist, straight above a well. The water is a mirror and the well is its reflection; the pearl drops first, the camera follows it through the surface and falls into the reflection.
// coordinates simply carry on down: below the water lies the mirrored world (true height = 2 ZW - z), so nothing has to turn around at the surface
const UP3 = [0, 0, 1];
const unz = (z) => 2 * ZW - z,
  cyl = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), unz(z)],
  er = (a) => [Math.cos(a), Math.sin(a), 0],
  ea = (a) => [-Math.sin(a), Math.cos(a), 0],
  UP = [0, 0, -1];
const dirc = (a, o, tn, h) => add(add(mul(er(a), o), mul(ea(a), tn)), mul(UP, h)); // outward, along the ring, up
export const DJ = 20,
  TX = 40.8;
const R1 = G_[1],
  TA = 6.2831853 / cells(1),
  J0 = DJ - cells(1); // the pavilion we are going to enter
const phi = (t) => J0 * TA - (t * R1[2] + R1[3]),
  DZ = R1[1] + 1.9 + 0.56,
  DR = R1[0] + 0.8 + 0.1 - 0.53; // bearing of its door, height of the door's centre, radius of its front
const pit = (a, d) => [add(mul(er(a), Math.sin(d)), [0, 0, -Math.cos(d)]), add(mul(er(a), -Math.cos(d)), [0, 0, -Math.sin(d)])]; // swing outward by d from straight below
const PA = phi(TX),
  U0 = mul(er(PA + 0.64), -1); // which way is up on screen at the door: the same as later on, so the view never spins
// the pavilion's front door is the mouth of the well: the doorway is the plane z = GZ inside the well, and flying in is flying to the bottom. The two sides differ by one translation, one rotation and one scale (1 of gold = 28 of well); there is only one camera line
export const TS = 10.35;
const GS = 28,
  GZ = 16.4,
  CW = [4.9, -4.6],
  FG = [-TF[0], -TF[1], 0],
  UG = [0, 0, 1],
  RG = crs(FG, UG),
  FWv = [0, 0, -1],
  UWv = U0,
  RW = crs(FWv, UWv);
export const doorC = (t) => [TF[0] * 0.0537 * KP, TF[1] * 0.0537 * KP, pavZ(t) + 0.0665 * KP];
const swap = (d, a, b) => add(add(mul(b[0], dot(d, a[0])), mul(b[1], dot(d, a[1]))), mul(b[2], dot(d, a[2]))),
  g2d = (d) => swap(d, [FG, UG, RG], [FWv, UWv, RW]),
  w2d = (d) => swap(d, [FWv, UWv, RW], [FG, UG, RG]),
  g2w = (p, t) => add([...CW, GZ], mul(g2d(sub(p, doorC(t))), GS)),
  w2g = (p, t) => add(doorC(t), mul(w2d(sub(p, [...CW, GZ])), 1 / GS));
const GK = [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.5, 6.2, 6.9, 7.5, 8.1, 8.6, 9.1, 9.5, 9.9, 10.35].map((t) => {
  const g = goldAt(t),
    z = nor(sub(g.at, g.eye)),
    x = nor(crs(z, UP3)),
    y = crs(x, z),
    c = Math.cos(g.roll),
    k = Math.sin(g.roll);
  return [t, g2w(g.eye, t), g2d(z), g2d(y.map((v, i) => v * c - x[i] * k))];
});
const hop = (t, n) => phi(t) + n * TA;
const KA = [
  ...GK,
  [11.6, [4.1, -3.8, 13.4], nor([-0.1, 0.11, -1]), U0],
  [13.2, [2.4, -2.6, 10.6], nor([-0.08, 0.1, -1]), U0],
  [15.6, [0.5, -1.0, 6.0], [0, 0.02, -1], U0],
  [17.6, [0, -0.3, -0.2], ...pit(PA + 0.64, 0.07)],
  // 24 to 38 s: an even pace past the pavilions. hop(t, pavilions left before the door)
  [19.6, [0.4, 0.2, -5.2], ...pit(PA + 0.62, 0.23)],
  [21.8, cyl(3.6, PA + 0.66, 8.6), ...pit(PA + 0.5, 0.45)],
  [24.2, cyl(11.5, hop(24.2, 3.1), 10.6), ...pit(PA + 0.28, 0.72)],
  [26.8, cyl(18.0, hop(26.8, 2.5), 11.1), ...pit(PA + 0.06, 1.01)],
  [30.0, cyl(21.2, hop(30, 1.72), 11.0), ...pit(hop(30, 1.72) - 0.3, 1.3)],
  [33.4, cyl(21.7, hop(33.4, 0.84), 10.9), dirc(hop(33.4, 0.84), 0.955, -0.28, 0.04), UP],
  [36.0, cyl(21.75, hop(36, 0.22), 10.7), dirc(hop(36, 0.22), 0.985, -0.17, -0.01), UP],
  [38.2, cyl(22.35, phi(38.2), DZ + 0.14), dirc(phi(38.2), 1, 0, -0.02), UP],
  [39.6, cyl(23.3, phi(39.6), DZ + 0.06), dirc(phi(39.6), 1, 0, -0.005), UP],
  [40.8, cyl(DR, phi(40.8), DZ), dirc(phi(40.8), 1, 0, 0), UP],
  [41.6, cyl(DR + 0.86, phi(41.6), DZ), dirc(phi(41.6), 1, 0, 0), UP],
];
const wA = pose(KA);
const flA = (t) => mix(mix(0.74, 1.02, ss(20, 27, t)), 0.95, ss(35, 40, t));
// 18.8 to 36 s: the pearl leads and never leaves the frame. [second, right, up, distance from the lens]; however near, it never touches a building
const lead = ([t, x, y, d]) => {
  const { eye, f, up } = wA(t),
    z = nor(f),
    r = nor(crs(z, up)),
    u = crs(r, z),
    fl = flA(t),
    v = add(z, add(mul(r, x / fl), mul(u, y / fl)));
  let k = d;
  while (k > 0.8 && Math.hypot(eye[0] + v[0] * k, eye[1] + v[1] * k) > 22.75 && t > 22) k -= 0.02;
  return [t, ...add(eye, mul(v, k))];
};
const kA = spline([
  [-1, 3.6, -3.2, 9.9],
  [4, 3.7, -3.3, 9.9],
  [8, 3.5, -3.1, 9.8],
  [9.6, 2.6, -2.2, 8.9],
  [11.2, 0.5, -0.3, 6.8],
  [12.6, -0.1, 0.1, 4.4],
  [13.6, 0, 0, -0.32],
  [14.6, 0, 0.1, -5.0],
  [16.2, 0.1, 0.4, -9.6],
  ...[
    [18.2, 0.05, -0.07, 10.4],
    [19.8, 0.04, -0.16, 9.0],
    [21.4, 0.0, -0.22, 7.4],
    [23, -0.06, -0.22, 5.9],
    [24.6, -0.13, -0.17, 4.8],
    [26.4, -0.21, -0.1, 4.0],
    [28.2, -0.29, -0.03, 3.3],
    [30, -0.36, 0.04, 2.8],
    [31.8, -0.4, 0.07, 2.5],
    [33.4, -0.36, 0.06, 2.3],
    [34.8, -0.25, 0.05, 2.2],
    [36, -0.13, 0.04, 2.0],
  ].map(lead),
  [38.2, ...cyl(23.7, phi(38.2), DZ + 0.05)],
  [39.4, ...cyl(24.7, phi(39.4), DZ)],
  [40.8, ...cyl(26.3, phi(40.8), DZ)],
]);
export function outAt(t) {
  const g = goldAt(t),
    w = wellAt(t),
    c = wA(t),
    e = w2g(c.eye, t),
    fl = g.fl,
    ap = g.ap * GS,
    foc = mix(g.foc * GS, 14, ss(8, TS, t));
  Object.assign(w, { fl, ap, foc, gate: GZ, next: skyFrom({ ...w, fl, ap, foc }) });
  return {
    ...g,
    fk: { L: 1.1, sz: 0.003, n: 420, d: [0.045, -0.022, 0.018], a: 0.5 * (1 - ss(6.6, 9.8, t)) },
    eye: e,
    at: add(e, w2d(c.f)),
    up: w2d(c.up),
    roll: 0,
    foc: foc / GS,
    dC: doorC(t),
    dF: FG,
    dS: [0.0285 * KP, 0.052 * KP],
    next: w,
  };
}
export function wellAt(t) {
  const { eye, f, up } = wA(t),
    k = kA(t),
    near = ss(20.5, 26.5, t),
    mir = eye[2] < ZW,
    dq = t - 13.6,
    door = ss(36.4, 39.4, t),
    hit = ss(0, 0.25, dq);
  return {
    s: 'wheel',
    v: 1,
    amp: 0,
    eye,
    at: add(eye, mul(f, 10)),
    up,
    roll: 0,
    mir: mir ? 1 : 0,
    fold: mir ? 0 : 1,
    calm: ss(4.5, 12, t),
    key: [k[0], k[1], k[2] < ZW ? unz(k[2]) : k[2]],
    pd: k[2] > ZW ? 1 : 0,
    rip: [Math.max(0, 5.4 * dq), 0.024 * hit * Math.exp(-Math.max(0, dq) * 0.55), 2.0, 3.8],
    fl: flA(t),
    T: t,
    ap: mix(0.02, 0.012, near) * mix(1, 0.35, ss(36, 40, t)),
    foc: mix(mix(24, 13, ss(14, 21, t)), 2.9, near),
    kk: mix(1700, 62, near) * mix(1, 0.7, door),
    ks: mix(30, 1.6, near),
    orbr: mix(mix(0.5, 0.16, ss(15.5, 24, t)), 0.054, ss(23, 31, t)),
    lamp: 1,
    air: mix(0.45, 1, near),
    run: 0.8 * ss(6, 10, t) * (1 - ss(21, 25, t)),
    door,
    fk: [
      { L: 13, sz: 0.017, n: 420, d: [0.06, 0.03, -0.14], a: 1.0 * ss(TS + 0.3, 13.4, t) * (1 - ss(19.4, 23.4, t)) },
      { L: 5, sz: 0.0045, n: 420, d: [0.05, 0.03, 0.04], a: 0.8 * ss(23.6, 27.6, t) * (1 - ss(36, 39.6, t)) },
    ],
    ev: mix(1, 1.05, near),
  };
}
// inside and outside the door: the doorway maps to a place in the sea of cloud at S times the size; the two cameras differ by one translation, rotation and scale
const S_ = 26,
  C0 = [-3, -296, 27];
const toC = (p, t, v) => {
  const a = phi(t),
    D = cyl(DR, a, DZ),
    q = v ? p : sub(p, D),
    f = er(a),
    r = crs(f, UP),
    k = v ? 1 : S_;
  return add([dot(q, r) * k, dot(q, f) * k, dot(q, UP) * k], v ? [0, 0, 0] : C0);
};
const DK = [-4, -3, -2.2, -1.6, -1, -0.5, 0, 0.25].map((d) => {
  const t = TX + d,
    p = wA(t),
    e = toC(p.eye, t),
    l = add(e, mul(toC(p.f, t, 1), 118));
  return [
    [t - OA, ...e],
    [t - OA, ...l],
  ];
});
const pE = spline([
  ...DK.map((k) => k[0]),
  [22.6, -9, -168, 19],
  [25.5, 3, -88, 13],
  [28, 2.2, -34, 5.2],
  [30, 0.3, -5, 2.6],
  [32.2, -2.5, 17.5, 1.45],
  [34.1, 0, 36, 2.3],
  [36, 2.3, 54, 4.2],
  [37.9, 0, 72, 3.0],
  [39.8, -2.3, 90, 1.5],
  [41.6, 0, 106.4, 2.9],
  [43, 0.3, 115, 3.3],
  [45, 1.0, 120, 3.9],
]);
const pL = spline([
  ...DK.map((k) => k[1]),
  [22.6, 2, -40, 17],
  [25.5, 0, 0, 13],
  [28, 0, 4, 8.2],
  [30, -0.4, 22, 4.6],
  [32.2, 0.6, 42, 4.2],
  [34.1, 1.6, 62, 4.3],
  [36, 0, 80, 2.7],
  [37.9, -1.2, 98, 3.2],
  [39.8, 0, 118, 5.0],
  [41.6, 0, 134, 9.6],
  [43, 0, 139, 13.6],
  [45, 0, 139, 17.6],
]);
// ---- the well, part two: the hall door (y = 108) opens straight into the wheel (y = -23). Look up, rise to the centre, eleven rings tilt apart into an armillary sphere, close again, and out through the crown
const DOOR = [0, -131, 0];
const hE = (t) => add(pE(t), DOOR),
  hL = (t) => add(pL(t), DOOR);
const wE_ = spline([
  [42, ...hE(42)],
  [43, ...hE(43)],
  [44, ...hE(44)],
  [45, ...hE(45)],
  [48, 4.2, -9.6, 7.8],
  [52.5, 5.4, -6.4, 15.5],
  [57, 3.0, -4.6, 23.5],
  [61, -1.6, -3.6, 28],
  [65, -3.4, 0.6, 29.3],
  [69, -0.2, 3.0, 29.6],
  [72.6, 2.6, 1.0, 31.5],
  [75.6, 2.8, 4.0, 38.5],
  [78.5, 3.0, 7.6, 49.5],
  [81, -1.6, 3.8, 61.5],
  [82, -2.0, 2.5, 65],
  [84.5, -1.0, -2.5, 74.4],
]);
const wL_ = spline([
  [42, ...hL(42)],
  [43, ...hL(43)],
  [44, ...hL(44)],
  [45, ...hL(45)],
  [48, 1.6, 6.4, 27],
  [52.5, 3.2, 3.6, 46],
  [57, 1.4, 1.4, 60],
  [61, 0, 0.2, 58],
  [65, 0, 0, 56],
  [69, 0, 0, 58],
  [72.6, 0, 1, 66],
  [75.6, 0.4, 4.6, 69],
  [78.5, 0.1, 6.6, 70],
  [81, -2, -0.5, 81],
  [82, -1.5, -1.5, 82],
  [84.5, 0, -13, 82.2],
]);
const join = (a, b) => (t) => {
    const k = ss(42, 43, t);
    if (k <= 0) return a(t);
    if (k >= 1) return b(t);
    const p = a(t),
      q = b(t);
    return p.map((v, i) => mix(v, q[i], k));
  },
  wE = join(hE, wE_),
  wL = join(hL, wL_);
// looking up past the zenith: up starts as skyward, lies flat at the crown and carries on to the far side, so the picture never snaps round
const upW = (t) => {
  const a = ss(41.55, 62, t),
    b = ss(77.0, 89.1, t),
    q = mix(0.17, 0.4488, ss(55, 78, t)),
    h = [Math.sin(q), -Math.cos(q), 0];
  const v = [h[0] * a * (1 - b), h[1] * a * (1 - b), 1 - a - b];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
};
const KK = [-3.4, -2.8, -2.2, -1.6, -1, -0.5, 0, 0.2].map((d) => [TX - OA + d, ...add(toC(kA(TX + d), TX + d), DOOR)]);
const orbP = (o) => mix(S_ * 0.054, 0.5, ss(18.8, 27, o));
const kW = spline([
  ...KK,
  [20.4, 5.5, -186 - 131, 19.5],
  [22.6, 11.5, -112 - 131, 11.5],
  [25.5, 7.5, -48 - 131, 6.8],
  [28, 1.6, -6 - 131, 4.2],
  [30, 0.4, 17 - 131, 4.2],
  [32.2, 0.7, 40 - 131, 3.9],
  [34.1, 0.2, 59 - 131, 3.5],
  [36, -0.4, 78 - 131, 3.3],
  [37.9, 0, 95.5 - 131, 3.5],
  [39.8, 0.2, 111 - 131, 4.0],
  [41.4, 0.1, 120 - 131, 5.0],
  [43.4, 0.1, -4.6, 8.0],
  [46, 0.3, -1.6, 13.6],
  [49, 0.8, 1.0, 21],
  [53, 1.2, 1.4, 30],
  [57.5, 0.3, 0.4, 41],
  [61, 0, 0, 47],
  [70, 0, 0, 47],
  [73, 0, 0.4, 50.5],
  [76, -0.6, 3.4, 57.5],
  [78.5, -2, 4, 63],
  [81, -1, 0.8, 72],
  [83, -0.6, 0.2, 75],
]); // the guiding pearl; at the very centre it is the sun
// opening: each ring first grows to clear its neighbours, then moves to the common centre, then tilts about its own axis. No shell touches another (the scale follows the inner and outer radius of each ring, buildings and brackets included)
export const ZM = 47,
  SC = (() => {
    const s = Array(NR),
      out = (i) => Math.hypot(G_[i][0] + 2.85, i % 2 || !i ? 4.9 : 2.1);
    s[5] = 1.34;
    s[10] = 0.43;
    for (const i of [5, 4, 3, 2, 1]) s[i - 1] = (s[i] * out(i) * 1.015) / (G_[i - 1][0] - 0.45);
    for (const i of [10, 9, 8, 7]) s[i - 1] = (s[i] * out(i) * 1.015) / (G_[i - 1][0] - 0.45);
    return s;
  })(),
  TL = [0.62, -0.95, 1.15, -0.8, 1.05, -1.2, 0.85, -1.1, 1.25, -0.9, 1.05].map((v) => v * 0.66);
export function rings(w) {
  const M = [],
    Pn = [];
  for (let i = 0; i < NR; i++) {
    const d = i < 6 ? (5 - i) * 0.22 : (i - 6) * 0.2,
      o = ss(51.6 + d, 57.6 + d, w) * (1 - ss(71.0 + d * 0.8, 76.2 + d * 0.8, w)),
      z = ss(53.2 + d, 59.4 + d, w) * (1 - ss(70.2 + d * 0.8, 75.4 + d * 0.8, w)),
      k = ss(55.4 + d, 64.2 + d, w) * (1 - ss(64.8 + d * 0.8, 74.4 + d * 0.8, w));
    const s = Math.exp(mix(0, Math.log(SC[i]), o)),
      c = mix(G_[i][1], ZM, z),
      th = TL[i] * k * (1 + 0.06 * Math.sin(w * 0.35 + i)),
      ph = i * 2.0 + (i % 2 ? -1 : 1) * 0.04 * (w - 64);
    const x = [Math.cos(ph), Math.sin(ph), 0],
      C = Math.cos(th),
      S = Math.sin(th),
      v = 1 - C;
    const R = [
      [C + x[0] * x[0] * v, x[0] * x[1] * v, x[1] * S],
      [x[0] * x[1] * v, C + x[1] * x[1] * v, -x[0] * S],
      [-x[1] * S, x[0] * S, C],
    ];
    for (let c_ = 0; c_ < 3; c_++) for (let r = 0; r < 3; r++) M.push(R[r][c_]);
    Pn.push(c, s, 1 / s, G_[i][1]);
  }
  return { M, P: Pn };
}
export function wheelAt(t) {
  const off = ss(77.5, 82, t),
    op = t > 51.6 && t < 78.2,
    mid = ss(52.6, 57, t) * (1 - ss(71, 75, t)),
    wall = 1 - ss(52.6, 57, t) * (1 - ss(73.5, 77.5, t));
  return {
    s: 'wheel',
    v: op ? 2 : 1,
    op,
    amp: 0,
    eye: wE(t),
    at: wL(t),
    up: upW(t),
    roll: -0.035 * Math.sin((t - 44) * 0.26) * ss(43, 47, t) * (1 - ss(78, 81, t)),
    fl: 0.72,
    T: t + OA,
    ap: 0.02,
    foc: mix(13, 17, ss(46, 56, t)),
    key: kW(t),
    kk: 1500 * (1 - 0.33 * off),
    ks: 30,
    orbr: 0.5,
    lamp: 1 - 0.97 * off,
    air: (1 - ss(78.2, 81.5, t)) * (1 - 0.8 * mid) * 0.8,
    mid,
    run: ss(52, 58, t) * (1 - ss(75, 79, t)),
    wall,
    calm: 0,
    fold: 0,
    door: 0,
    rip: [0, 0, 1, 1],
    fk: { L: 13, sz: 0.017, n: 420, d: [0.06, 0.03, -0.14], a: 1.0 * ss(48, 54.5, t) * (1 - ss(76.5, 81.4, t)) },
    ev: 1,
  };
}
// ---- stars: the sky 82 metres above the wheel, turned over to be the ground, ten metres to a unit. Fly low, then rise while the sky wheels
const flip = (p) => [p[0] / 10, -p[1] / 10, (ZC - p[2]) / 10]; // the pole of the sky sits over the north celestial pole
const pre = (f) => [57.5, 58, 59, 59.6, 60.2, 60.7, 61].map((t) => [t, ...flip(f(t + OB - OA))]),
  SA = (64 * Math.PI) / 180,
  SF = [Math.cos(SA), Math.sin(SA)],
  onF = (u, z, r = 0) => [u * SF[0] + r * SF[1], u * SF[1] - r * SF[0], z]; // up on screen; how far to go along it, and how far to the right
// the ending: close to the pole, then straight back, out of the square well, past ring after ring of gods, pavilions and brackets, until the real ceiling is all in view; then round to one side as the six tiers slide apart and close again.
// the real ceiling is in metres: X = x KM, Y = -y KM, Z = 2.36 - z KM (one chart unit is KM metres)
const KM = 0.4295,
  ZK = 2.36;
export const m2s = (p) => [p[0] / KM, -p[1] / KM, (ZK - p[2]) / KM];
const d2s = (d) => [d[0], -d[1], -d[2]],
  s2m = (p) => [p[0] * KM, -p[1] * KM, ZK - p[2] * KM];
export const TM = 117.4,
  END = 160; // from TM on, the real ceiling is wrapped around the sky
const rP = spline([
  [116.6, 0, 2.17],
  [117.4, 0, 2.166],
  [118.6, 0, 2.135],
  [120, 0, 2.02],
  [121.6, 0, 1.7],
  [123.2, 0, 1.12],
  [124.8, -0.02, 0.28],
  [126.4, -0.05, -0.72],
  [127.8, -0.08, -1.5],
  [129, -0.06, -1.88],
  [130.4, 0.02, -1.76],
  [132.2, 0.22, -1.14],
  [133.8, 0.42, -0.5],
  [135.1, 0.4, -0.36],
  [136.5, -0.06, -0.86],
  [138, -0.98, -2.02],
  [139.6, -1.94, -2.92],
  [141.4, -2.52, -3.28],
  [145, -2.86, -3.36],
  [150, -2.98, -3.33],
]); // distance from the axis, and height. Leaning towards -U keeps us on the side that up is turning to, so the two never coincide (the frame where they do flips the picture), and the buildings stay upright
const rL = spline([
    [116.6, 0, 2.6],
    [122, 0, 2.6],
    [126, 0, 2.1],
    [127.6, -0.03, 1.8],
    [129.2, -0.159, 1.46],
    [130.4, -0.325, 1.24],
    [131.6, -0.544, 1.04],
    [132.8, -0.746, 0.87],
    [134, -0.862, 0.74],
    [135.2, -0.86, 0.64],
    [136.4, -0.745, 0.58],
    [137.6, -0.565, 0.565],
    [139.2, -0.29, 0.62],
    [141, -0.15, 0.73],
    [145, -0.09, 0.8],
    [150, -0.08, 0.81],
  ]),
  rX = (t) => 0,
  shX = (t) => 0.62 * ss(135.8, 141.4, t); // look up at all of it, glide close along pavilions and brackets, back away to see it whole; finally let the well move left and leave the right for the sources
export const rA = (t) => -SA - 0.01 * Math.max(0, t - 128) * ss(128, 131, t) - 0.24 * ss(130, 142, t);
export const sepAt = (t) => 0.17 * ss(134.8, 138.6, t) * (1 - ss(144.6, 148.6, t));
// the six tiers light in turn, from the top (5) down (0)
export const tierT = (i) => 137.5 + (5 - i) * 0.55;
export const tierLit = (i, t) => {
  const q = ss(135.8, 137.4, t) * (1 - ss(141.6, 143.4, t)),
    a = tierT(i);
  return 1 - q * (0.48 - 0.95 * ss(a - 0.55, a + 0.1, t) * (1 - 0.55 * ss(a + 0.5, a + 1.6, t)));
};
const ext = (f, T, tau) => {
    const e = f(T),
      v = f(T - 1e-3).map((q, i) => (e[i] - q) / 1e-3);
    return (t) => (t <= T ? f(t) : e.map((q, i) => q + v[i] * tau * (1 - Math.exp((T - t) / tau))));
  },
  rPx = ext(rP, 150, 7),
  rLx = ext(rL, 150, 7); // after 150 s the camera never stops, it only slows
// the closing title: with the sources read, the ring lamps go down; the pearl at the pole descends, lighting tier after tier, swings out of the well to the right and settles as the dot of the mark; its light brings up the gold letters one by one
export const FIN = {
  dim: [148.6, 152],
  go: 149.5,
  land: 155.7,
  hold: 157.4,
  fx: 0.735,
  fy: 0.5,
  w: 0.335,
  out: [158.6, 159.9],
  r0: 0.0056,
};
const cmul = (a, k) => a.map((v) => v * k),
  nrm = (a) => cmul(a, 1 / Math.hypot(...a));
let SG = null;
function signGeo() {
  if (SG) return SG;
  const w = realAt(FIN.hold, 1),
    Z = nrm(sub(w.at, w.eye)),
    X = nrm(crs(Z, w.up)),
    Y = crs(X, Z),
    D = w.foc,
    A = 1280 / 536,
    hw = (((FIN.w * A * D) / w.fl / 2) * BW) / (BW - 18),
    pt = (fx, fy) => add(w.eye, add(cmul(Z, D), add(cmul(X, (((fx - 0.5) * A + w.shx) * D) / w.fl), cmul(Y, ((0.5 - fy) * D) / w.fl)))),
    C = pt(FIN.fx, FIN.fy),
    u = (2 * hw) / BW,
    dot = add(C, add(cmul(X, (DOT[0] - BW / 2) * u), cmul(Y, (BH / 2 - DOT[1]) * u)));
  return (SG = { C, X, Y, N: cmul(Z, -1), hw, hh: (hw * BH) / BW, dot, rd: DOT[2] * u, D });
}
export function finAt(t, dz5) {
  const g = signGeo(),
    F = FIN,
    q = clamp((t - F.go) / (F.land - F.go)),
    s = mix(ss(0, 1, q), q * q * q * (q * (6 * q - 15) + 10), 0.55),
    P0 = [0, 0, 2.345 + dz5],
    P3 = g.dot,
    P1 = [0, 0, -1.9],
    P2 = add(P3, add(cmul(g.Y, -1.75), add(cmul(g.N, 0.75), cmul(g.X, -0.55)))),
    b = [(1 - s) ** 3, 3 * s * (1 - s) ** 2, 3 * s * s * (1 - s), s ** 3],
    P = [0, 1, 2].map((i) => P0[i] * b[0] + P1[i] * b[1] + P2[i] * b[2] + P3[i] * b[3]),
    on = ss(F.go - 0.9, F.go + 0.5, t),
    end = 1 - ss(...F.out, t),
    sp = ss(F.land - 1.1, F.land + 1.5, t);
  return {
    oS: [...P, on > 0 ? mix(F.r0, g.rd, ss(0.05, 1, s)) : 0],
    oE: [1, 0.8, 0.52].map((v) => v * mix(30, 5, ss(0.45, 1, q)) * on),
    orb: [1, 0.66, 0.34].map((v) => v * on * mix(0.5, 5.2, ss(0.0, 0.3, s)) * mix(1, 0.55, ss(0.7, 1, s))),
    bC: g.C,
    bX: g.X,
    bY: g.Y,
    bN: g.N,
    bH: t > F.land - 2.5 ? [g.hw, g.hh, 0] : [0, 0, 0],
    oG: [mix(0.12, 5.2, sp), 0.4 * ss(F.land - 1.9, F.land + 0.5, t), 0.55, 0.26],
    end,
  };
}
export function realAt(t, geo) {
  const [rho, z] = rPx(t),
    [lr, lz] = rLx(t),
    a = rA(t),
    U = [Math.cos(a), Math.sin(a), 0],
    R = [Math.sin(a), -Math.cos(a), 0],
    x = rX(t),
    eye = add(mul(U, -rho), [0, 0, z]),
    at = add(add(mul(U, lr), mul(R, x)), [0, 0, lz]),
    g = sepAt(t),
    dz = [5, 4, 3, 2, 1, 0].map((i) => -g * i + g * 2.1),
    fl = mix(mix(0.8, 0.86, ss(118, 129, t)), 1.18, ss(134.8, 141.2, t)),
    d = Math.hypot(...sub(eye, [0, 0, 0.9])),
    dim = ss(117.4, 121.5, t);
  const w = {
    s: 'real',
    eye,
    at,
    up: add(mul(U, 1 - ss(129, 137, t)), [0, 0, ss(129, 137, t)]),
    roll: 0,
    fl,
    T: t,
    ap: mix(mix(0.0016, 0.004, ss(122, 130, t)), 0.006, ss(131, 134, t) * (1 - ss(135, 138.4, t))),
    foc: mix(
      Math.max(0.18, ZK - z),
      mix(d, Math.hypot(...sub(eye, add(mul(U, -1.12), [0, 0, 0.62]))), ss(129, 133, t) * (1 - ss(135.4, 139, t))),
      ss(121, 129, t),
    ),
    dz,
    ev: mix(1, 1.45, ss(121, 128, t)) * (1 - ss(...FIN.out, t)),
    sepk: g / 0.17,
    shx: shX(t),
    tg: [0, 1, 2, 3, 4, 5].map((i) => tierLit(i, t)),
    la: [
      [1.22, 1.02 + dz[2], 0.05, 0],
      [1.2, 0.2 + dz[0], 0.05, 0],
      [0.62, 1.62 + dz[4], 0.04, 0],
      [-3.1 * Math.cos(a - 0.9), -3.1 * Math.sin(a - 0.9), -1.9, 0.8],
    ],
    le: [[7.6, 5.5, 3.1], [4.6, 3.1, 1.75], [1.3, 1.0, 0.62], [4.4, 4.9, 6.0].map((v) => v * mix(0.6, 3.0, ss(124, 130, t)))],
  };
  if (geo) return w;
  const dm = 1 - ss(...FIN.dim, t);
  w.le = w.le.map((e, i) => e.map((v) => v * mix([0.085, 0.065, 0.1, 0.16][i], 1, dm)));
  w.la.push([0, 0, 0, 0]);
  w.le.push([0, 0, 0]);
  if (t > FIN.go - 1) {
    const f = finAt(t, dz[5]);
    Object.assign(w, { oS: f.oS, oE: f.oE, oG: f.oG, bC: f.bC, bX: f.bX, bY: f.bY, bN: f.bN, bH: f.bH });
    w.la[4] = f.oS;
    w.le[4] = f.orb;
  }
  w.next = {
    ...starAt(t - OB),
    eye: m2s([eye[0], eye[1], eye[2] - dz[5]]),
    at: m2s([at[0], at[1], at[2] - dz[5]]),
    up: d2s(w.up),
    roll: 0,
    shx: w.shx,
    fl,
    ap: w.ap / KM,
    foc: w.foc / KM,
    fk: null,
  };
  if (dm < 1) {
    const n = w.next;
    n.pearl *= 1 - ss(FIN.go - 0.6, FIN.go + 0.6, t);
    n.kk *= mix(0.12, 1, dm);
    n.kb = [...n.kb.slice(0, 3), n.kb[3] * mix(0.16, 1, dm)];
  }
  return w;
}
const sE = spline([
  ...pre(wE),
  [63.6, ...onF(-0.36, 1.34)],
  [66.6, ...onF(-0.47, 1.06)],
  [69.4, ...onF(-0.4, 0.8)],
  [72, ...onF(-0.15, 0.54)],
  [74.0667, 0, 0, 0.4517],
  [75, 0, 0, 0.46],
]);
const sL = spline([
  ...pre(wL),
  [63.6, ...onF(-0.1, 0)],
  [66.6, ...onF(-0.22, 0)],
  [69.4, ...onF(-0.2, 0)],
  [72, ...onF(-0.07, 0)],
  [74.0667, 0, 0, -0.5],
  [75, 0, 0, -0.5],
]);
const kS = spline([
  ...pre(kW),
  [62.6, ...onF(0.04, 0.5)],
  [65, ...onF(0.16, 0.36, 0.46)],
  [67.4, ...onF(-0.3, 0.3, 0.4)],
  [69.8, ...onF(-0.36, 0.24, -0.14)],
  [72, ...onF(-0.07, 0.17, -0.24)],
  [74, ...onF(0.06, 0.085, -0.04)],
  [75.6, 0, 0, 0.03],
  [77, 0, 0, 0.02],
  [80, 0, 0, 0.02],
]); // the pearl goes once around the pole; where it passes, stars and names light up; at last it settles at the pole and becomes that star
const flipU = (p) => [p[0] / 10, p[1] / 10, (p[2] - 2 * ZW + ZC) / 10];
export function skyFrom(w) {
  return {
    s: 'star',
    eye: flipU(w.eye),
    at: flipU(w.at),
    up: w.up,
    roll: 0,
    fl: w.fl,
    T: w.T,
    ap: w.ap / 10,
    foc: w.foc / 10,
    key: flip(w.key),
    pearl: 0,
    haze: 0.08,
    lit: 1,
    kk: w.kk / 100,
    turn: 0,
    swirl: 0,
    trail: 0,
    ev: 1,
  };
} // the sky seen through the mouth of the well, in the reflection
export function starAt(t, w) {
  const e = w ? flip(w.eye) : sE(t),
    l = w ? flip(w.at) : sL(t),
    T = t + OB,
    far = ss(74, 82, t),
    k = ss(61, 63.4, t),
    u0 = ((u) => [u[0], -u[1], -u[2]])(upW(t + OB - OA));
  return {
    s: 'star',
    eye: e,
    at: l,
    up: w ? u0 : add(mul(u0, 1 - k), [SF[0] * k, SF[1] * k, 0]),
    roll: w ? w.roll : 0,
    fl: w ? w.fl : mix(0.72, 0.8, ss(63, 74, t)),
    T: t,
    ap: w ? w.ap / 10 : mix(0.002, 0.0016 / KM, ss(60.7, 74, t)),
    foc: w ? w.foc / 10 : mix(1.7, Math.max(0.4, Math.hypot(...sub(e, l))), ss(60.7, 63, t)),
    key: w ? flip(w.key) : kS(t),
    pearl: w ? 0 : 1 - 0.86 * ss(74, 78, t),
    orbr: mix(mix(0.05, 0.034, ss(60.7, 65, t)), 0.013, ss(71, 76, t)),
    lit: w ? 1 - ss(55, 60.4, t) : 0,
    haze: (w ? mix(0.08, 0.45, ss(55, 60.4, t)) : 0.45) * (1 - 0.9 * ss(70, 76, t)),
    wide: 0,
    warmK: 0,
    kk: (w ? (w.kk / 100) * (1 + 0.8 * (w.mid || 0)) : mix(10.5, 4.6, ss(60.7, 64.8, t))) * (1 - 0.93 * ss(71.5, 76.5, t)),
    kb: [-1.6, -2.6, 3.2, 30 * ss(68, 76, t)],
    turn: 0.0055 * (Math.min(t, 73) - 59 - Math.max(0, Math.min(t, 73) - 67) ** 2 / 12),
    swirl: 0,
    txt: 1,
    fk: w ? null : { L: 1.3, sz: 0.003, n: 260, d: [0.01, -0.005, 0.012], a: 0.2 * ss(61, 64.5, t) * (1 - ss(69.5, 73.5, t)) },
    wave: [2.5 * ss(59, 71, t), 0.55 * ss(58, 62, t) * (1 - ss(72, 78, t))],
    trail: 0,
    ev: 1,
  };
}
export function at(t) {
  // returns [[scene, share], ...]
  t = clamp(t, 0, END);
  const L = [],
    o = t - OA,
    s = t - OB;
  if (t < TS) L.push([outAt(t), 1]);
  else if (t < TX) {
    const w = wellAt(t);
    if (w.door > 0) {
      w.next = palaceAt(o);
      w.next.s = 'palace';
    } else w.next = skyFrom(w);
    L.push([w, 1]);
  } else if (o < 41.6) {
    const h = palaceAt(o);
    if (o > 29.8) {
      h.next = wheelAt(o);
      h.next.lamp *= ss(30, 35, o);
      h.next.kk *= ss(31, 38, o);
      h.next.eye = add(h.eye, DOOR);
      h.next.at = add(h.at, DOOR);
      for (const k of ['roll', 'fl', 'ap', 'foc']) h.next[k] = h[k];
    }
    L.push([h, 1]);
  } else if (s < 60.7) {
    const w = wheelAt(o);
    w.next = starAt(s, w);
    L.push([w, 1]);
  } else if (t < TM) L.push([starAt(s), 1]);
  else L.push([realAt(t), 1]);
  return L.filter((x) => x[1] > 0.002);
}
