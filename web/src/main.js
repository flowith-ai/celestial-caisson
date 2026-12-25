import * as T from 'three';
import {
  hoops,
  RINGS,
  SKY_Z,
  SKY_H,
  skyUV,
  rng,
  relief,
  boards,
  frameList,
  spokeList,
  wood,
  drum,
  gods,
  sky,
  parts,
  matrices,
  ages,
} from './layout.js';
import { loadKit } from './kit.js';
import { VERT, FRAG, DEPTHV, DEPTHF, QUADV, DOWN, UP, AO, AOB, HALFD, DOF, FINAL, VOL, VOLB, RING } from './shaders.js';
import { Dome, BACK } from './dome.js';
import { Sound } from './sound.js';
import { film } from './film.js';
import { cinema } from './cinema.js';

const $ = (s) => document.querySelector(s),
  { sin, cos, exp, log, min, max, abs, hypot, PI } = Math,
  TAU = PI * 2,
  V3 = T.Vector3;
const cl = (x, a = 0, b = 1) => min(b, max(a, x)),
  sm = (x) => {
    x = cl(x);
    return x * x * (3 - 2 * x);
  },
  mix = (a, b, t) => a + (b - a) * t,
  ease = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
const Q = new URLSearchParams(location.search),
  coarse = matchMedia('(pointer:coarse)').matches,
  LOW = Q.has('low') || (coarse && min(screen.width, screen.height) < 900),
  CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas = $('#gl');
let R;
try {
  R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
} catch {
  document.body.classList.add('fail');
  throw new Error('no webgl2');
}
// Short of memory, a browser may take the canvas away. Open the page again when it does, and stop after losing it twice in a row
canvas.addEventListener('webglcontextlost', () => {
  const n = +sessionStorage.lost || 0;
  if (performance.now() > 6e4) sessionStorage.lost = 1;
  else sessionStorage.lost = n + 1;
  if (n < 2 || performance.now() > 6e4) {
    const go = () => {
      if (!document.hidden && !document.body.classList.contains('film')) location.reload();
      else setTimeout(go, 700);
    };
    setTimeout(go, 500);
  }
});
R.outputColorSpace = T.LinearSRGBColorSpace;
R.toneMapping = T.NoToneMapping;
R.setClearColor(0, 1);
R.autoClear = false;
const gl = R.getContext();
const HALF = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
gl.getExtension('OES_texture_float_linear');

// ============ fetching: retry on a dropped connection
async function get(u, as = 'arrayBuffer') {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error(r.status);
      return await r[as]();
    } catch (e) {
      if (i >= 5) throw e;
      await wait(400 * 2 ** i);
    }
  }
}
async function bitmap(u) {
  const b = await get(u, 'blob');
  try {
    return [await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), false];
  } catch {
    const i = new Image();
    i.src = URL.createObjectURL(b);
    await i.decode();
    return [i, true];
  }
}
let gate = Promise.resolve(); // send textures to the GPU one at a time, never all in one frame
async function tex(u, { srgb, clamp } = {}) {
  const [img, flip] = await bitmap(u);
  const t = new T.Texture(img);
  t.flipY = flip;
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.wrapS = t.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  t.anisotropy = min(LOW ? 4 : 12, R.capabilities.getMaxAnisotropy());
  t.minFilter = T.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  await (gate = gate.then(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => {
          R.initTexture(t);
          r();
        }),
      ),
  ));
  return t;
}
async function height(u) {
  const [img, flip] = await bitmap(u),
    c = document.createElement('canvas'),
    w = (c.width = img.width),
    h = (c.height = img.height),
    x = c.getContext('2d', { willReadFrequently: true });
  if (!flip) {
    x.translate(0, h);
    x.scale(1, -1);
  }
  x.drawImage(img, 0, 0);
  const s = x.getImageData(0, 0, w, h).data,
    d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = s[i * 4] / 255;
  return (a, b) => {
    const p = (a - Math.floor(a)) * w,
      q = (1 - (b - Math.floor(b))) * h,
      i = Math.floor(p),
      j = Math.floor(q),
      e = p - i,
      f = q - j,
      g = (X, Y) => d[(((Y % h) + h) % h) * w + (((X % w) + w) % w)];
    return (g(i, j) * (1 - e) + g(i + 1, j) * e) * (1 - f) + (g(i, j + 1) * (1 - e) + g(i + 1, j + 1) * e) * f;
  };
}
const flat = (r, g, b) => {
  const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

// ============ the scene
const scene = new T.Scene(),
  shScene = new T.Scene(),
  cam = new T.PerspectiveCamera(40, 1, 0.03, 60),
  lampCam = new T.PerspectiveCamera(136, 1, 0.05, 12);
scene.matrixAutoUpdate = shScene.matrixAutoUpdate = false;
const KEY = { T0: 0.5, D1: 0.95, P1: 1, C1: 0.52, P2: 1, M: 0.7, C2: 0.66, P3: 1, C3: 1.25, W: 0.74, S: 0.82 },
  SPIN = { T0: 0, D1: -1, P1: 1, C1: -1, P2: 1, M: 0, C2: -1, P3: 1, C3: -1, W: 1, S: 0 },
  GAP = 0.52,
  N = RINGS.length;
const ring = RINGS.map((k) => ({ k, on: 0, ready: false, lit: false, v: new T.Vector4(0, 0, 0, KEY[k]) })),
  HS = 64,
  heat = new Float32Array(HS * HS),
  heatT = new T.DataTexture(new Uint8Array(HS * HS * 4), HS, HS);
heatT.magFilter = heatT.minFilter = T.LinearFilter;
const white = flat(128, 128, 255),
  black = flat(0, 0, 0),
  SM = LOW ? 1024 : FILM ? 4096 : 2048,
  shRT = new T.WebGLRenderTarget(SM, SM, { depthTexture: new T.DepthTexture(SM, SM, T.UnsignedIntType) });
shRT.depthTexture.compareFunction = T.LessEqualCompare;
shRT.depthTexture.minFilter = shRT.depthTexture.magFilter = T.LinearFilter;
const U = {
  uRing: { value: ring.map((r) => r.v) },
  uKey: { value: new V3(0, 0, -1) },
  uCam: { value: new V3() },
  uFillD: { value: new V3(-0.22, -0.24, -0.945).normalize() },
  uKeyI: { value: 0 },
  uFall: { value: +Q.get('f') || 0.36 },
  uFillI: { value: 0 },
  uRide: { value: 0 },
  uWell: { value: 0 },
  uGlow: { value: 0 },
  uSh: { value: 1 },
  uTime: { value: 0 },
  uSoft: { value: 0.0026 },
  uBnc: { value: +Q.get('b') || 0.16 },
  uDif: { value: 3 },
  uEnv: { value: 0.72 },
  uShT: { value: 1 / SM },
  uOpen: { value: 0 },
  uLift: { value: 1 },
  uPool: { value: new T.Vector4(0, 0, 0, 1) },
  uVp: { value: new T.Vector2(1, 1) },
  uShM: { value: new T.Matrix4() },
  tSh: { value: shRT.depthTexture },
  tMisc: { value: black },
  tGrain: { value: flat(128, 128, 255) },
  tHeat: { value: heatT },
  uEx: { value: new Float32Array(11) },
  tGlow: { value: null },
  uSky: { value: 1 },
  uWall: { value: 1 },
  uNow: { value: 0 },
  tOw: { value: null },
  tNw: { value: null },
  tWr: { value: null },
  tOld: { value: null },
};
const GW = 64,
  glow = new Float32Array(GW * 4).fill(1),
  glowTo = new Float32Array(GW * 4).fill(1),
  glowT = new T.DataTexture(new Uint8Array(GW * 4 * 4).fill(128), GW, 4);
glowT.wrapS = T.RepeatWrapping;
glowT.magFilter = glowT.minFilter = T.LinearFilter;
glowT.needsUpdate = true;
U.tGlow.value = glowT;
// ============ today: a round map of where the lamp has been, carried by the wood. Paint peels under the light and grows back once it moves on
const NS = LOW ? 72 : 112,
  nowV = new Float32Array(NS * NS),
  nowP = [],
  nowT = new T.DataTexture(new Uint8Array(NS * NS * 4), NS, NS);
nowT.magFilter = nowT.minFilter = T.LinearFilter;
U.tOld.value = nowT;
{
  const E = [
    [1.87, -0.006, 0],
    [1.66, 0.2, 0],
    [1.52, 0.22, 1],
    [1.5, 0.32, 1],
    [1.5, 0.34, 2],
    [1.53, 0.9, 2],
    [1.49, 0.92, 3],
    [1.42, 1.04, 3],
    [1.38, 1.05, 4],
    [1.38, 1.41, 4],
    [1.34, 1.42, 5],
    [1.16, 1.56, 5],
    [1.15, 1.57, 6],
    [1.02, 1.66, 6],
    [1.0, 1.67, 7],
    [1.0, 1.83, 7],
    [0.98, 1.84, 8],
    [0.8, 1.92, 8],
    [0.79, 1.93, 9],
    [0.63, 2.2, 9],
    [0.6, 1.95, 10],
    [0.35, 1.95, 10],
    [0.3, 2.36, 10],
    [0, 2.36, 10],
  ].map(([r, z, i]) => [Math.atan2(r, z + 0.35) * 0.6741, r, z, i]);
  for (let j = 0; j < NS; j++)
    for (let i = 0; i < NS; i++) {
      const x = ((i + 0.5) / NS) * 2 - 1,
        y = ((j + 0.5) / NS) * 2 - 1,
        f = hypot(x, y);
      if (f > 1) continue;
      let e = 1;
      while (e < E.length - 1 && E[e][0] > f) e++;
      const A = E[e - 1],
        B = E[e],
        k = cl((A[0] - f) / (A[0] - B[0] || 1)),
        r = mix(A[1], B[1], k);
      nowP.push([j * NS + i, (x / f) * r, (y / f) * r, mix(A[2], B[2], k), k < 0.5 ? A[3] : B[3]]);
    }
}
const mat = (defs, un = {}) =>
  new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: T.DoubleSide,
    defines: { TAPS: LOW ? 3 : 5, TAPF: LOW ? 5 : 11, ...defs },
    uniforms: { ...U, ...un },
  });
const depthM = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader: DEPTHV,
    fragmentShader: DEPTHF,
    uniforms: { uRing: U.uRing, uEx: U.uEx },
    side: T.DoubleSide,
  }),
  depthK = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader: DEPTHV,
    fragmentShader: DEPTHF,
    uniforms: { uRing: U.uRing, uEx: U.uEx },
    side: T.DoubleSide,
    defines: { KIT: 1 },
  });
function put(g, m, shadow = true, sg) {
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.matrixAutoUpdate = false;
  scene.add(o);
  if (shadow) {
    const s = new T.Mesh(sg || g, depthM);
    s.frustumCulled = false;
    s.matrixAutoUpdate = false;
    shScene.add(s);
  }
  return o;
}
let prof = null;

const olden = [],
  hi = []; // finer textures, swapped in while they are being looked at
const swap = (u, name, url, o) =>
  hi.push(async () => {
    const old = u[name].value,
      t = await tex(url, o);
    u[name].value = t;
    old.dispose?.();
  });
async function strip(k, defs, o, extra = []) {
  // one band of carved cloud, starting with the half-size texture
  const m = prof[k],
    hd = k === 'S' || k === 'SP',
    [h, n, c, l] = await Promise.all([
      height(`tex/${k}_h.png`),
      tex(`tex/${k}_n_lo.webp`, { clamp: true }),
      extra.includes('c') ? tex(`tex/${k}_p_lo.webp`, { srgb: !!defs.COLOR, clamp: true }) : null,
      extra.includes('l') ? tex(`tex/${k}_l.webp`, { clamp: true }) : null,
    ]);
  const u = { tN: { value: n } };
  if (c) u.tC = { value: c };
  if (l) u.tL = { value: l };
  const M = mat({ RELIEF: 1, ...(hd ? { BOARD: 1 } : {}), ...defs }, u),
    q = LOW ? 0.55 : 1;
  await wait(0);
  put(
    hd
      ? boards(m, h, o.list, { ...o, nU: Math.round(o.nU * q), nV: Math.round(o.nV * q) }, own(k))
      : relief(k, m, h, { ...o, nT: Math.round(o.nT * q), nS: Math.round(o.nS * q) }, own(k)),
    M,
  );
  if (!LOW || k === 'S') swap(u, 'tN', `tex/${k}_n.webp`, { clamp: true });
  if (c && (!LOW || k === 'C3')) swap(u, 'tC', `tex/${k}_p.webp`, { srgb: !!defs.COLOR, clamp: true });
}
const own = (k) => rng([...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 1995)),
  mark = (...k) =>
    k.forEach((x) => {
      ring[RINGS.indexOf(x)].ready = true;
    });
let kitP,
  ready = false,
  saw,
  dome = null,
  drumP1 = null,
  skyO = null,
  hoopO = null;
const seen1 = new Promise((r) => {
  saw = r;
});
async function load() {
  const cv = curve();
  kitP = null;
  const pj = get('relief.json', 'json'),
    mi = tex('tex/misc.webp'),
    sc = tex('tex/sky_c.webp', { srgb: true, clamp: true }),
    sg = tex('tex/sky_g_lo.webp', { clamp: true });
  prof = await pj;
  const su = { tC: { value: null }, tG: { value: null } },
    fr = strip('S', { RELK: '1.15' }, { list: frameList(), width: 0.13, thick: 0.105, nU: 420, nV: 56 }),
    sp = strip('SP', { RELK: '1.15' }, { list: spokeList(), width: 0.115, thick: 0.1, nU: 84, nV: 50 });
  [U.tMisc.value, su.tC.value, su.tG.value] = await Promise.all([mi, sc, sg]);
  skyO = put(sky(), mat({ SKY: 1 }, su));
  put(wood(own('wood'), LOW ? 0.7 : 1), mat({ WOOD: 1 }));
  await Promise.all([fr, sp]);
  hi.unshift(async () => {
    const t = await tex('tex/sky_g.webp', { clamp: true });
    su.tG.value.dispose();
    su.tG.value = t;
  });
  await cv;
  R.compile(scene, cam);
  hoopO = put(hoops(own('hoops')), mat({ WOOD: 1 }), false);
  mark('S');
  ready = true;
  saw();
  document.body.classList.add('ready');
  get('data/stars.json', 'json').then((d) => {
    dome = new Dome(d, { uPj: PJ, uTime: U.uTime });
  });
  kitP = get(LOW ? 'parts/kit_lo.glb' : 'parts/kit.glb').then(loadKit);
  kitP.catch(() => {});
  const pan = async (k, geo, asp) => {
    const [c, g] = await Promise.all([tex(`tex/${k}_p_lo.webp`, { srgb: true, clamp: true }), tex(`tex/${k}_g.webp`, { clamp: true })]),
      u = { tC: { value: c }, tL: { value: g }, uGrid: { value: new T.Vector2(k === 'W' ? 4 : 8, 2) } };
    u.tQ = { value: null };
    const o = put(geo(), mat({ PANEL: 1, uAsp: asp }, u));
    swap(u, 'tC', `tex/${k}_p.webp`, { srgb: true, clamp: true });
    olden.push([u, k]);
    return o;
  };
  await Promise.all([
    strip('C3', { COLOR: 1, RELK: '1.3' }, { segs: 8, phase: TAU / 16 + 0.06, nT: 1200, nS: 44, gap: 0.0012 }, ['c', 'l']),
    pan('W', () => gods(own('gods')), '1.75'),
  ]);
  mark('C3', 'W');
  await strip('C2', { LEAF: 1, RELK: '1.2' }, { segs: 8, phase: TAU / 16, nT: 1440, nS: 46 }, ['l']);
  mark('C2', 'M');
  const p2 = pan('P2', () => drum('P2', { n: 16, r: 1.545, z0: 1, z1: 1.45, seg: 6, gap: 0.02 }, own('P2')), '1.37'),
    p1 = tex('tex/scroll.webp', { srgb: true }).then(
      (t) =>
        (drumP1 = put(
          drum('P1', { n: 32, r: 1.745, z0: 0.33, z1: 1.03, seg: 4, gap: 0.001 }, own('P1')),
          mat({ PANEL: 1, SCROLL: 1, uAsp: '.49' }, { tC: { value: t }, tL: { value: black }, uGrid: { value: new T.Vector2(1, 1) } }),
        )),
    );
  await strip('C1', { SDF: 1, CAPV: 1, RELK: '1.2' }, { segs: 8, phase: TAU / 16, nT: 1680, nS: 52, dr: -0.012 }, ['c']);
  mark('C1');
  await strip('T0', { SDF: 1, RELK: '1.2' }, { segs: 24, phase: -TAU / 48, nT: 1500, nS: 60 }, ['c']);
  mark('T0');
  await Promise.all([
    p1,
    p2,
    kitP.then(async (kit) => {
      const m = mat({ KIT: 1 }),
        rnd = own('kit'),
        rNow = own('now');
      for (const p of parts(kit)) {
        const M = matrices(p, rnd),
          r = RINGS.indexOf(p.ring === 'P4' ? 'S' : p.ring),
          ag = ages(p, rNow),
          sd = new Float32Array(M.length * 4);
        M.forEach((_, i) => sd.set([r, rnd(), ag[i], p.kind === 'HALL_S' ? 2.05 : 1], 4 * i));
        for (const { g, lo } of (p.ring === 'P4' && kit[p.kind + 'X']) || kit[p.kind])
          for (const [src, mt, sc] of [
            [g, m, scene],
            [lo || g, depthK, shScene],
          ]) {
            const geo = new T.BufferGeometry();
            for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]);
            geo.setIndex(src.index);
            geo.setAttribute('aI', new T.InstancedBufferAttribute(sd, 4));
            const o = new T.InstancedMesh(geo, mt, M.length);
            M.forEach((x, i) => o.setMatrixAt(i, x));
            o.frustumCulled = false;
            o.matrixAutoUpdate = false;
            sc.add(o);
          }
        await wait(0);
      }
      mark('D1', 'P1', 'P2', 'P3');
    }),
  ]);
  document.body.classList.add('all');
  hi.unshift(async () => {
    const o = U.tGrain.value;
    U.tGrain.value = await tex('tex/grain.webp');
    o.dispose();
  });
  hi.unshift(async () => {
    const c = { srgb: true, clamp: true },
      [a, b, w, ...q] = await Promise.all([
        tex('tex/n_old.webp', { srgb: true }),
        tex('tex/n_new.webp', { srgb: true }),
        tex('tex/n_wear.webp'),
        ...olden.map(([, k]) => tex(`tex/${k}_q_lo.webp`, c)),
      ]);
    U.tOw.value = a;
    U.tNw.value = b;
    U.tWr.value = w;
    olden.forEach(([u, k], i) => {
      u.tQ.value = q[i];
      if (!LOW) swap(u, 'tQ', `tex/${k}_q.webp`, c);
    });
    S.now = true;
  });
  for (const f of hi) {
    await f().catch((e) => {
      if (FILM) console.error('fine textures did not load', String(e));
    });
    await wait(LOW ? 120 : 30);
  }
  if (FILM) console.warn('loaded', hi.length, S.lite, pr, R.info.memory.textures, R.info.memory.geometries);
  document.body.classList.add('fine');
}

// ============ gold dust in the air
{
  const n = LOW ? 260 : 620,
    p = new Float32Array(n * 3),
    s = new Float32Array(n),
    r = rng(7);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU,
      q = Math.sqrt(r()) * 1.25;
    p.set([cos(a) * q, sin(a) * q, r()], i * 3);
    s[i] = r();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('s', new T.BufferAttribute(s, 1));
  const m = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    premultipliedAlpha: true,
    uniforms: { ...U, uPx: { value: 1 }, uZ: { value: new T.Vector2() } },
    vertexShader: `in float s; uniform vec3 uKey, uCam; uniform float uTime, uPx, uKeyI; uniform vec2 uZ; out float a; void main(){ float t = uTime*(.02 + .03*s); vec3 p = position; p.z = mix(uZ.x, uZ.y, fract(p.z + t*.12*(s - .35))); p.xy += .06*vec2(sin(t*5. + s*40.), cos(t*4. + s*70.)); vec4 q = viewMatrix*vec4(p,1.); float d = length(p - uKey), e = -q.z; a = uKeyI*(.10 + .9*exp(-d*d*2.2))*smoothstep(.06, .30, e)*(.35 + .65*s)*(.6 + .4*sin(uTime*(.6 + s) + s*90.)); gl_Position = projectionMatrix*q; gl_PointSize = clamp(uPx*(.0011 + .0016*s*s)/e, 1., 7.*max(1., uPx/900.)); a *= min(1., uPx*(.0011 + .0016*s*s)/e); }`,
    fragmentShader: `precision highp float; in float a; out vec4 o; void main(){ float d = length(gl_PointCoord - .5)*2.; o = vec4(vec3(1.,.74,.42)*a*.55*smoothstep(1., .2, d), 0.); }`,
  });
  const o = new T.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 9;
  scene.add(o);
  scene.userData.dust = m;
  scene.userData.dustO = o;
}

// ============ finishing: a high dynamic range canvas, a little glow, the film's own curve
const lut = new T.Data3DTexture(new Uint8Array(48 ** 3 * 4), 48, 48, 48);
lut.minFilter = lut.magFilter = T.LinearFilter;
lut.unpackAlignment = 1;
async function curve() {
  const [img, flip] = await bitmap('tex/lut.webp'),
    c = document.createElement('canvas'),
    x = c.getContext('2d', { willReadFrequently: true });
  c.width = 48;
  c.height = 48 * 48;
  if (!flip) {
    x.translate(0, c.height);
    x.scale(1, -1);
  }
  x.drawImage(img, 0, 0);
  lut.image.data.set(x.getImageData(0, 0, 48, 48 * 48).data);
  lut.needsUpdate = true;
}
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)),
  qs = new T.Scene(),
  qc = new T.Camera();
quad.frustumCulled = false;
qs.add(quad);
const pm = (f, u, add, defines = {}) =>
  new T.ShaderMaterial({
    defines,
    glslVersion: T.GLSL3,
    vertexShader: QUADV,
    fragmentShader: f,
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    blending: add ? T.AdditiveBlending : T.NoBlending,
  });
const mD = pm(DOWN, { tS: { value: null }, uT: { value: new T.Vector2() }, uFirst: { value: 0 } }),
  mU = pm(UP, { tS: { value: null }, uT: { value: new T.Vector2() }, uK: { value: 1 } }, true),
  PJ = { value: new T.Vector4() },
  ASP = { value: 1 },
  one = flat(255, 255, 255),
  mA = pm(
    AO,
    { tZ: { value: null }, uPj: PJ, uAsp: ASP, uT: { value: new T.Vector2() }, uAo: { value: new V3(0.1, 2.2, 0.06) }, uAoK: { value: 1 } },
    false,
    { NAO: LOW ? 7 : 12 },
  ),
  mV = pm(
    VOL,
    {
      tZ: { value: null },
      uPj: PJ,
      uShM: U.uShM,
      tSh: U.tSh,
      tMisc: U.tMisc,
      uCb: { value: new T.Matrix3() },
      uCam: U.uCam,
      uKey: U.uKey,
      uKeyI: U.uKeyI,
      uTime: U.uTime,
      uFog: { value: new T.Vector4(0.012, 0.1, 0, 14) },
      uMist: { value: new V3(0, 0, 6) },
    },
    false,
    { NV: LOW ? 7 : 14 },
  ),
  mVB = pm(VOLB, { tS: { value: null }, uT: { value: new T.Vector2() } }),
  mAB = pm(AOB, { tS: { value: null }, uT: { value: new T.Vector2() } }),
  mH = pm(HALFD, { tS: { value: null }, tA: { value: null }, uT: { value: new T.Vector2() } }),
  mO = pm(
    DOF,
    {
      tS: { value: null },
      tA: { value: null },
      tH: { value: null },
      tZ: { value: null },
      uPj: PJ,
      uAsp: ASP,
      uDof: { value: new V3() },
      uSt: { value: 0.001 },
    },
    false,
    { NDF: LOW ? 24 : 60 },
  ),
  mF = pm(FINAL, {
    tS: { value: null },
    tB: { value: null },
    tA: { value: one },
    tV: { value: black },
    tLut: { value: lut },
    uT: { value: new T.Vector2() },
    uExpo: { value: 1 },
    uTime: U.uTime,
    uBloom: { value: 0.5 },
    uVig: { value: 0.35 },
    uSharp: { value: LOW ? 0 : 0.1 },
  });
const type = HALF ? T.HalfFloatType : T.UnsignedByteType,
  hdr = new T.WebGLRenderTarget(4, 4, {
    type,
    samples: 4,
    depthBuffer: true,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType),
  }),
  ao = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false })),
  half = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false }),
  vol = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false })),
  dof = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false }),
  mips = Array.from({ length: LOW ? 4 : 6 }, () => new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false }));
const pass = (m, to) => {
  quad.material = m;
  R.setRenderTarget(to);
  R.render(qs, qc);
};
const DPR = devicePixelRatio || 1,
  PMAX = LOW ? min(DPR, 2) : min(max(DPR, 1.5), 2),
  PMIN = LOW ? min(DPR, 1.5) : 1;
let pr = +Q.get('pr') || (LOW ? min(DPR, 1.75) : 1.5),
  W = 1,
  H = 1;
function size() {
  const w = (FILM && +Q.get('w')) || innerWidth,
    h = (FILM && +Q.get('h')) || innerHeight;
  R.setPixelRatio(pr);
  R.setSize(w, h, false);
  W = canvas.width;
  H = canvas.height;
  hdr.setSize(W, H);
  dof.setSize(W, H);
  for (const t of [...ao, half]) t.setSize(W >> 1, H >> 1);
  for (const t of vol) t.setSize(W >> (LOW ? 2 : 1), H >> (LOW ? 2 : 1));
  ASP.value = W / H;
  mips.forEach((m, i) => m.setSize(max(2, W >> (i + 1)), max(2, H >> (i + 1))));
  cam.aspect = w / h;
}
addEventListener('resize', size);
size();

// ============ six views
const VN = 6,
  HINT = [
    '按住，把灯点上去',
    '拖动环顾，点亮一座殿；滚轮上楼',
    '抓住一圈，拨它',
    '横着拉，把它拉开；点一圈，木件散开',
    '拖动转天，手划过，星官亮起',
    '按住，往里走',
  ],
  TALL = { 1: '拖动环顾，点亮一座殿；两指张开上楼', 3: '上下拉，把它拉开；点一圈，木件散开' };
const S = {
  view: 0,
  w: 1,
  dur: 1,
  vt: 0,
  t: 0,
  idle: 0,
  lit: false,
  L: 0,
  hold: false,
  mid: 0,
  px: 0,
  py: 0,
  sx: 0,
  sy: 0,
  over: false,
  demo: false,
  demoT: 0,
  f: 0,
  fg: 0,
  foc: null,
  key: new V3(0, 0, -1),
  drag: null,
  still: Q.has('still'),
  zoom: [1, 1, 1, 1, 1, 1],
  yaw: -PI / 2,
  yawV: 0,
  pit: 0.17,
  pitV: 0,
  fl: 0,
  flT: 0,
  open: 0,
  openT: 0,
  th: 1.05,
  thT: 1.05,
  ph: 0.6,
  skyA: 0,
  skyV: 0,
  trail: 0,
  turn: 1,
  wt: -9,
  wd: 1,
  nk: 1,
  nr: false,
  nf: 0,
  na: 0,
  nv: 0,
  skyP: 0.56,
  skyPT: 0.56,
  T: 0,
  Tv: 0,
  fgL: 0,
};
const jobs = [],
  later = (sec, f) => jobs.push([S.t + sec, f]); // queued on the picture's own clock, so any playback speed lines up
const rot = new Float32Array(N),
  rv = new Float32Array(N),
  exT = new Float32Array(N),
  exNow = new Float32Array(N),
  asp = () => innerWidth / innerHeight,
  X3 = new V3(1, 0, 0),
  Z3 = new V3(0, 0, 1);
const NUM = {
  fov: 40,
  keyI: 2.7,
  dif: 4.3,
  env: 0.7,
  fill: 0.5,
  ride: 0,
  well: 1.15,
  glow: 1.5,
  pool: 1,
  fog: 0.012,
  mist: 0,
  mistZ: 0,
  bloom: 0.11,
  vig: 0.32,
  ao: 1,
  fgap: 0,
  dome: 0,
  deep: 0,
  tilt: 0,
  wall: 1,
  dof: 0,
  dofD: 1,
};
const mk = () => ({
    p: new V3(),
    q: new T.Quaternion(),
    key: new V3(0, 0, -1),
    kd: new V3(0, 0, 1),
    rz: new Float32Array(N),
    ex: new Float32Array(N),
    ...NUM,
  }),
  cur = mk(),
  from = mk(),
  to = mk(),
  tmp = new V3(),
  tm2 = new V3(),
  tm3 = new V3(),
  P = { u: new V3(), a: new V3() },
  qa = new T.Quaternion(),
  qb = new T.Quaternion(),
  m4 = new T.Matrix4(),
  O0 = new V3();
const look = (o, dir, up) => {
    m4.lookAt(O0, dir, up);
    o.q.setFromRotationMatrix(m4);
  },
  axes = (q) => ({ r: new V3(1, 0, 0).applyQuaternion(q), u: new V3(0, 1, 0).applyQuaternion(q), f: new V3(0, 0, -1).applyQuaternion(q) }),
  fovOf = (half, d) => {
    const t = half / d,
      a = asp();
    return min(108, ((2 * Math.atan(a < 1 ? t / a : t)) / PI) * 180);
  };
// endless: a ceiling scaled by .37 and turned 22.5 degrees fits exactly into the heart of the one before
const NQ = 0.37,
  NA = PI / 8,
  NG = 0.16,
  NZ0 = 2.35 + NG * 10,
  NZA = 0.3,
  NZS = NZ0 / (1 - NQ);
const POSE = [
  (o) => {
    // look up
    const c = sm(S.mid),
      a = asp(),
      az = PI / 2 + mix(0.75, 0.3, c) + 0.16 * sin(S.t * 0.07) - S.sx * 0.2,
      el = mix(0.74, 0.47, c) + 0.03 * sin(S.t * 0.09) - S.sy * 0.1,
      D = mix(5.2, 4.5, c) * S.zoom[0],
      ta = tm3.set(0, 0, mix(0.75, 0.55, c));
    o.p
      .set(sin(el) * cos(az), sin(el) * sin(az), -cos(el))
      .multiplyScalar(D)
      .add(ta);
    look(o, tmp.copy(ta).sub(o.p), tm2.set(0, 1, 0));
    o.fov = min(87, fovOf(a < 1 ? 2.02 : 1.98, 4.9));
    const { r, u } = axes(o.q),
      l = lamp2();
    o.key
      .copy(r)
      .multiplyScalar(l[0])
      .addScaledVector(u, l[1])
      .setZ(0)
      .multiplyScalar(1.18)
      .setZ(mix(-1.7, max(-1.15, o.p.z + 0.5), S.lit ? 1 : S.L));
    o.keyI = mix(0.35, 2.7, cl(S.L * 2.5));
    o.fill = mix(0.03, 0.24, S.L);
    o.dif = 3.9;
    o.pool = 1;
    o.vig = 0.42;
    o.well = mix(0.55, 1.15, S.L);
    o.glow = 1.5 * sm((S.L - 0.7) / 0.3);
    o.fog = 0.0045 * cl(S.L * 3);
  },
  (o) => {
    // enter: stand in the centre and look level
    const y = S.yaw - S.sx * 0.1,
      p = S.pit + S.sy * 0.05 - 0.09 * max(0, S.fl - 1),
      f = S.fl,
      seg = (A) => {
        const i = min(1, Math.floor(f));
        return mix(A[i], A[i + 1], sm(f - i));
      },
      a = asp(),
      z = seg([0.455, 1.15, 1.7]),
      R = seg([0.8, 0.7, 0.42]) * S.zoom[1];
    tmp.set(cos(y), sin(y), 0);
    o.p
      .copy(tmp)
      .multiplyScalar(R)
      .setZ(z + 0.012 * sin(S.t * 0.4));
    look(o, tm2.copy(tmp).multiplyScalar(cos(p)).setZ(sin(p)), Z3);
    o.fov = a < 1 ? 82 : 60;
    const { r, u, f: d } = axes(o.q);
    o.key
      .copy(o.p)
      .addScaledVector(d, seg([0.3, 0.26, 0.16]))
      .addScaledVector(r, S.sx * 0.48)
      .addScaledVector(Z3, seg([0.26, 0.22, 0.05]) + S.sy * seg([0.14, 0.12, 0.04]));
    o.kd.copy(d).addScaledVector(Z3, -0.35).normalize();
    o.keyI = 0.34;
    o.fill = 0.05;
    o.wall = 0.3;
    o.env = 0.5;
    o.well = 0.9;
    o.glow = 1.9;
    o.pool = 0.25;
    o.fog = 0.0009;
    o.mist = 52;
    o.dof = 0.02;
    o.dofD = seg([0.68, 0.64, 0.56]);
    o.mistZ = seg([0.285, 0.985, 1.6]);
    o.bloom = 0.16;
    o.vig = 0.45;
  },
  (o) => {
    // turn: from straight below, a kaleidoscope
    const z = -2.95 * S.zoom[2],
      a = asp();
    o.rz.forEach((_, i) => {
      o.rz[i] = 0.05 * i;
    });
    o.p.set(-S.sx * 0.16, S.sy * 0.16, z);
    look(o, tmp.set(0, 0, 1.2).sub(o.p), tm2.set(0, 1, 0));
    o.fov = fovOf(a < 1 ? 1.92 : 1.42, 3.05);
    const { r, u } = axes(o.q),
      l = lamp2();
    o.key
      .copy(r)
      .multiplyScalar(l[0])
      .addScaledVector(u, l[1])
      .setZ(0)
      .multiplyScalar(1.12)
      .setZ(max(-0.1, z + 0.3));
    o.fill = 0.13;
    o.dif = 4.2;
    o.keyI = 2.4;
    o.fog = 0.0016;
    o.vig = 0.42;
  },
  (o) => {
    // open: from the side, floating apart tier by tier
    const a = asp(),
      g = 0.4 * S.open,
      H = 2.3 + g * 10;
    o.rz.forEach((_, i) => {
      o.rz[i] = g * i;
      o.ex[i] = exNow[i];
    });
    const th = S.th - S.sx * 0.05,
      ph = S.ph;
    tmp.set(sin(th) * cos(ph), sin(th) * sin(ph), -cos(th));
    const c = tm3.set(0, 0, H * 0.46),
      t = Math.tan((17 * PI) / 180),
      len = H * 0.5 * sin(th) + 1.9 * abs(cos(th)) + 0.1,
      D =
        (a < 1 ? max(2.05 / (t * a), len / t) : max(2.25 / t, (len / (t * a)) * 1.02)) * 0.97 * S.zoom[3] + H * 0.5 * max(0, cos(th)) * 0.8;
    o.p.copy(tmp).multiplyScalar(D).add(c);
    const b = tmp,
      e1 = tm2.copy(Z3).addScaledVector(b, -b.z).normalize(),
      e2 = P.u.copy(b).cross(e1),
      be = a < 1 ? 1.32 : 0.16,
      R = P.a.copy(e1).multiplyScalar(cos(be)).addScaledVector(e2, -sin(be)),
      Up = new V3().copy(e1).multiplyScalar(sin(be)).addScaledVector(e2, cos(be));
    m4.makeBasis(R, Up, b.clone());
    o.q.setFromRotationMatrix(m4);
    o.fov = 34;
    const along = a < 1 ? S.sy : S.sx,
      off = a < 1 ? S.sx : S.sy;
    o.key.set(0, 0, mix(-1.5, H * 0.74, cl(along * 0.62 + 0.5))).addScaledVector(e2, off * 0.7 * (a < 1 ? -1 : 1));
    o.keyI = 2.3;
    o.dif = 4;
    o.fill = 0.42;
    o.ride = 0;
    o.pool = 0;
    o.fog = 0.013;
    o.glow = 1.6;
    o.bloom = 0.16;
    o.fgap = 1;
    if (S.nf > 0.0005) {
      // a ring has been tapped: walk up to it and watch the joinery come apart
      const k = sm(S.nf),
        i = S.nk,
        c = NEAR[i],
        x = exNow[i],
        al = S.na - S.sx * 0.05,
        ca = cos(al),
        sa = sin(al),
        z = o.rz[i] + c.z,
        wide = (a < 1 ? 1.45 : 1) * (1 + 0.3 * x);
      const tg = new V3(c.r * ca, c.r * sa, z),
        pp = new V3((c.r - c.d * wide) * ca, (c.r - c.d * wide) * sa, z - c.h * wide - S.sy * 0.04),
        dir = tg.clone().sub(pp);
      m4.lookAt(pp, tg, Z3);
      qb.setFromRotationMatrix(m4);
      const { r } = axes(qb);
      o.p.lerp(pp, k);
      o.q.slerp(qb, k);
      o.key.lerp(
        pp
          .clone()
          .addScaledVector(dir, 0.3)
          .addScaledVector(r, S.sx * 0.45)
          .addScaledVector(Z3, -0.05 + S.sy * 0.22),
        k,
      );
      o.kd.lerp(dir.normalize(), k).normalize();
      o.fov = mix(o.fov, 38, k);
      o.keyI = mix(o.keyI, 0.62, k);
      o.fill = mix(o.fill, 0.12, k);
      o.fog = mix(o.fog, 0.0012, k);
      o.pool = 0.5 * k;
      o.dof = 0.016 * sm((S.nf - 0.7) / 0.3);
      o.dofD = hypot(c.d, c.h) * wide;
      o.fgap = 1 - k * 0.999;
      o.vig = mix(o.vig, 0.45, k);
    }
  },
  (o) => {
    // stars: the dome over the palaces
    const k = S.still && Q.has('tk') ? +Q.get('tk') : sm((S.vt - 3.2) / 6),
      z = SKY_Z - 0.293;
    o.tilt = k;
    o.dome = 1;
    const p = mix(PI / 2, S.skyP + S.sy * 0.04, k),
      y = -PI / 2 - S.sx * 0.07 * k;
    o.p.set(0, 0, z);
    tmp.set(cos(y) * cos(p), sin(y) * cos(p), sin(p));
    look(o, tmp, tm2.set(-cos(y) * sin(p), -sin(y) * sin(p), cos(p)));
    o.fov = asp() < 1 ? 84 : 66;
    const { r, u, f } = axes(o.q);
    o.key
      .copy(o.p)
      .addScaledVector(tmp.set(cos(y), sin(y), 0), 0.5)
      .addScaledVector(r, S.sx * 0.8)
      .addScaledVector(Z3, 0.1 + S.sy * 0.25);
    o.kd.copy(tmp.set(cos(y), sin(y), -0.2).normalize());
    o.keyI = 0.4;
    o.fill = 0.05;
    o.glow = 2.6;
    o.well = 0;
    o.pool = 0.3;
    o.fog = 0.003;
    o.bloom = 0.2;
    o.vig = 0.42;
  },
  (o) => {
    // endless: always further in
    const f = S.T < 0 ? S.T : S.T - Math.floor(S.T),
      n = max(0, Math.floor(S.T));
    o.rz.forEach((_, i) => {
      o.rz[i] = NG * i;
    });
    const e = (NZS - NZA) * NQ ** f,
      z = NZS - e;
    const sw = e * 0.024;
    tmp.set(sw * (sin(S.t * 0.23) - S.sx * 0.9), sw * (cos(S.t * 0.19) + S.sy * 0.9), z);
    o.p.copy(tmp);
    tm3.set(0, 0, 1).addScaledVector(tmp.set(-S.sx * 0.05, S.sy * 0.05, 0), 1);
    look(o, tm3, tm2.set(0, 1, 0));
    qa.setFromAxisAngle(Z3, -NA * n + S.T * 0.1);
    o.q.premultiply(qa);
    o.p.applyQuaternion(qa);
    o.fov = asp() < 1 ? 78 : 62;
    const { r, u } = axes(o.q),
      l = lamp2(),
      s = e * 0.115;
    o.key
      .copy(o.p)
      .addScaledVector(r, l[0] * s)
      .addScaledVector(u, l[1] * s)
      .addScaledVector(Z3, e * 0.095);
    o.deep = 1;
    o.dome = S.dome0 && S.T < 0 ? 1 : 0;
    o.ao = 0;
    o.ride = 0.55;
    o.well = 1.1;
    o.glow = 2.2;
    o.fog = 0.0042 / e;
    o.keyI = 2.0;
    o.fill = 0.3;
    o.bloom = 0.15;
    o.vig = 0.4;
  },
];
const NEAR = {
    1: { r: 1.52, z: 0.245, d: 0.62, h: 0.34 },
    2: { r: 1.52, z: 0.5, d: 0.86, h: 0.12 },
    4: { r: 1.38, z: 1.2, d: 0.78, h: 0.12 },
    7: { r: 1.01, z: 1.76, d: 0.52, h: 0.09 },
  },
  toNear = (i) => [1, 2, 4, 7].reduce((a, b) => (abs(b - i) < abs(a - i) ? b : a));
const lamp2 = () => {
  const a = asp();
  return [S.sx * min(1.35, max(0.75, a * 0.85)), S.sy * min(1.3, 1 / a + 0.25)];
};
const copy = (a, b) => {
  a.p.copy(b.p);
  a.q.copy(b.q);
  a.key.copy(b.key);
  a.kd.copy(b.kd);
  a.rz.set(b.rz);
  a.ex.set(b.ex);
  for (const k in NUM) a[k] = b[k];
};
const inside = (p) => p.z > -0.2 && hypot(p.x, p.y) < 1.6,
  outside = (p) => hypot(p.x, p.y) > 2.1;
function blend(o, a, b, w) {
  // from where the last view stopped to the next; if there is a wall between, go round below the mouth of the well
  if (w >= 1) return copy(o, b);
  const k = sm(w),
    cut = a.dome > 0.99 || (b.dome > 0.99 && w > 0.62);
  if (a.dome > 0.99) o.p.copy(b.p);
  else {
    const via = (inside(a.p) && outside(b.p)) || (outside(a.p) && inside(b.p));
    if (via) {
      const c = tm3.set((a.p.x + b.p.x) * 0.22, (a.p.y + b.p.y) * 0.22, -5.5),
        j = 1 - k;
      o.p
        .copy(a.p)
        .multiplyScalar(j * j)
        .addScaledVector(c, 2 * j * k)
        .addScaledVector(b.p, k * k);
    } else o.p.lerpVectors(a.p, b.p, k);
  }
  if (a.dome < 0.5 && a.p.z < -0.2 && b.p.z > 0.2 && b.dome < 0.5 && !outside(b.p)) {
    P.u.set(0, 1, 0).applyQuaternion(a.q);
    m4.lookAt(o.p, P.a.set(0, 0, 2.2), P.u);
    qa.setFromRotationMatrix(m4);
    o.q.slerpQuaternions(a.q, qa, sm(w / 0.35)).slerp(b.q, sm((w - 0.4) / 0.6));
  } else o.q.slerpQuaternions(a.q, b.q, k);
  o.key.lerpVectors(a.key, b.key, k);
  if (cut) o.key.copy(b.key);
  o.kd.lerpVectors(a.kd, b.kd, k).normalize();
  for (let i = 0; i < N; i++) {
    o.rz[i] = mix(a.rz[i], b.rz[i], k);
    o.ex[i] = mix(a.ex[i], b.ex[i], k);
  }
  for (const x in NUM) o[x] = mix(a[x], b[x], k);
  o.dome = a.dome === b.dome ? b.dome : b.dome ? sm((w - 0.55) / 0.45) : 1 - sm((w - 0.28) / 0.5);
  o.deep = b.deep >= a.deep ? sm((w - 0.15) / 0.6) * b.deep : a.deep * (1 - sm(w / 0.6));
  if (b.dome && !a.dome) o.tilt = 0;
  if (a.dome && !b.dome) o.tilt = a.tilt * (1 - k);
}
function go(v, quiet) {
  if (!S.lit) return;
  v = (v + VN) % VN;
  if (v === S.view) return;
  S.fg = 0;
  document.body.classList.remove('near');
  copy(from, cur);
  const p = S.view;
  S.view = v;
  S.w = 0;
  S.vt = 0;
  S.dome0 = from.dome > 0.5;
  S.dur = S.dome0 ? 3.0 : v === 4 ? 4.6 : [3, 2].includes(v) && [3, 2].includes(p) ? 3.2 : 3.8;
  if (CALM) S.dur = 1.2;
  if (v === 1) {
    S.yaw = -PI / 2;
    S.yawV = 0;
    S.pit = 0.17;
    S.fl = S.flT = 0;
    if (!S.blaze) {
      glowTo.fill(0);
      lampsIn(-PI / 2);
    }
  } else {
    glowTo.fill(1);
    wave = null;
  }
  if (v === 2)
    RINGS.forEach((k, i) => {
      rv[i] += (i % 2 ? 1 : -1) * (0.1 + 0.012 * i);
    });
  S.nr = false;
  if (v === 3) {
    S.nf = 0;
    S.open = 0;
    S.openT = 0.62;
    S.th = S.thT = 1.02;
    S.ph = 0.6;
    exT.fill(0);
  }
  if (v === 4) {
    S.skyP = S.skyPT = asp() < 1 ? 0.5 : 0.52;
    S.skyV = 0;
  }
  if (v === 5) {
    S.T = S.dome0 ? -1.75 : -0.0001;
    S.Tv = 0.1;
  }
  if (p === 3) exT.fill(0);
  snd.whoosh();
  mark2();
  hint(quiet);
}
let hintT = 0;
const hintE = $('#hint');
function hint(quiet) {
  clearTimeout(hintT);
  hintE.classList.remove('in');
  hintT = setTimeout(
    () => {
      hintE.textContent = ((coarse || asp() < 1) && TALL[S.view]) || HINT[S.view];
      hintE.classList.add('in');
      hintT = setTimeout(() => hintE.classList.remove('in'), 9000);
    },
    S.view ? S.dur * 700 : 200,
  );
}
const done = () => {
  S.did ||= {};
  if (!S.did[S.view]) {
    S.did[S.view] = 1;
    clearTimeout(hintT);
    setTimeout(() => hintE.classList.remove('in'), 900);
    setTimeout(() => dial[(S.view + 1) % VN].classList.add('next'), 5000);
  }
};
const dial = [...document.querySelectorAll('#dial button')],
  mark2 = () =>
    dial.forEach((b, i) => {
      b.setAttribute('aria-current', i === S.view);
      b.classList.remove('next');
    });
dial.forEach((b, i) =>
  b.addEventListener('click', () => {
    S.demo = false;
    S.idle = 0;
    go(i);
  }),
);

// ============ enter: lighting lamps hall by hall
const HALLS = { P1: [0, 32, 0.5], P2: [1, 16, 0], P3: [2, 16, 0] },
  SCALE = [220, 261.63, 293.66, 329.63, 392],
  note = (i) => SCALE[((i % 5) + 5) % 5] * 2 ** Math.floor(i / 5);
let wave = null;
const litH = new Set();
function hallAt(k, a) {
  const h = HALLS[k];
  if (!h) return null;
  const w = TAU / h[1],
    i = ((Math.round(a / w - h[2]) % h[1]) + h[1]) % h[1];
  return { row: h[0], i, n: h[1], a: (i + h[2]) * w, id: h[0] * 100 + i, k };
}
function kindle(h, soft) {
  if (!h || litH.has(h.id)) return false;
  litH.add(h.id);
  const c = (h.a / TAU) * GW - 0.5,
    m = GW / h.n / 2 + 0.1;
  for (let j = -4; j <= 4; j++) {
    const x = Math.round(c) + j;
    if (abs(x - c) <= m) glowTo[h.row * GW + (((x % GW) + GW) % GW)] = 1.55;
  }
  snd.chime(note([0, 2, 4, 5, 7, 4, 2, 3][h.i % 8] + h.row * 3), soft ? 0.05 : 0.16, 0, 3.2);
  sparks(h, soft ? 4 : 12);
  return true;
}
function lampsIn(a) {
  litH.clear();
  [0, 1, -1].forEach((d, j) => later(2.6 + j * 0.42, () => S.view === 1 && kindle(hallAt('P1', a + ((d + 0.5) * TAU) / 32), true)));
}
function blaze(a, z) {
  if (wave || S.blaze) return;
  wave = { a, t: 0 };
}
// a few sparks fly from a lit hall and drift upward
const SPN = LOW ? 120 : 320,
  spk = { i: 0, o: new Float32Array(SPN * 3), b: new Float32Array(SPN * 2).fill(-99) };
{
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(spk.o, 3));
  g.setAttribute('b', new T.BufferAttribute(spk.b, 2));
  spk.m = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    premultipliedAlpha: true,
    uniforms: { uTime: U.uTime, uPx: dustU().uPx },
    vertexShader: `in vec2 b; uniform float uTime, uPx; out float a; void main(){ float t = (uTime - b.x)/(7. + 3.*b.y), s = b.y*40.; vec3 p = position; p.z += .02 + t*(.55 + .6*b.y) + t*t*.5; float c = 1. - .42*t; p.xy *= c; p.xy += .03*vec2(sin(t*9. + s), cos(t*7. + s*1.7))*min(1., t*4.); vec4 q = viewMatrix*vec4(p, 1.); gl_Position = t > 0. && t < 1. ? projectionMatrix*q : vec4(2.,2.,2.,1.); float z = uPx*(.0030 + .0035*b.y)/max(-q.z, .05); gl_PointSize = clamp(z, 2., 40.); a = smoothstep(0., .06, t)*smoothstep(1., .45, t)*(.7 + .3*sin(uTime*(5. + 4.*b.y) + s))*min(1., z/2.)*smoothstep(.08, .3, -q.z); }`,
    fragmentShader: `precision highp float; in float a; out vec4 o; void main(){ float d = length(gl_PointCoord - .5)*2.; o = vec4(vec3(1.,.55,.20)*a*(3.2*smoothstep(.42, .0, d) + .35*exp(-d*d*4.)*step(d, 1.)), 0.); }`,
  });
  spk.g = g;
  spk.p = new T.Points(g, spk.m);
  spk.p.frustumCulled = false;
  spk.p.renderOrder = 10;
  scene.add(spk.p);
}
// a small lamp at each hall's door, lit with the hall
{
  const p = [],
    h = [];
  for (const [r, row, n, o, rad, z, s] of [
    [2, 0, 32, 0.5, 1.468, 0.405, 1],
    [4, 1, 16, 0, 1.315, 1.105, 1],
    [7, 2, 16, 0, 0.965, 1.705, 0.7],
  ])
    for (let i = 0; i < n; i++) {
      const a = ((i + o) * TAU) / n;
      p.push(cos(a) * rad, sin(a) * rad, z);
      h.push(r, (((a / TAU) % 1) + 1) % 1, (row + 0.5) / 4, s);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('h', new T.BufferAttribute(new Float32Array(h), 4));
  const m = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    premultipliedAlpha: true,
    uniforms: { ...U, uPx: dustU().uPx },
    vertexShader: `${RING} in vec4 h; uniform sampler2D tGlow; uniform float uTime, uPx, uGlow, uEx[11], uLift; out float a, k; void main(){ int r = int(h.x + .5); vec4 g = uRing[r]; vec3 p = turn(position, g.y); p.z += g.x; vec4 q = viewMatrix*vec4(p, 1.); q.z += .02; float s = uPx*.11*h.w/max(-q.z, .05); gl_Position = g.z > .5 ? projectionMatrix*q : vec4(2.,2.,2.,1.); gl_PointSize = clamp(s, 3., 260.); k = clamp(s, 3., 260.); float w = textureLod(tGlow, h.yz, 0.).r*2.; a = w*g.z*(1. - uEx[r])*min(1., uGlow)*uLift*(.86 + .14*sin(uTime*(3.1 + fract(h.y*77.)*3.) + h.y*400.))*smoothstep(.10, .35, -q.z); }`,
    fragmentShader: `precision highp float; in float a, k; out vec4 o; void main(){ vec2 p = (gl_PointCoord - .5)*2.; float d = length(p), c = length(p*vec2(1.5, 1.)); o = vec4((vec3(1.,.62,.26)*2.6*smoothstep(.085 + 2./k, .02, c) + vec3(1.,.40,.11)*(.26*exp(-d*d*16.) + .07*exp(-d*d*4.))*smoothstep(1., .5, d))*a, 0.); }`,
  });
  const o = new T.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 11;
  scene.add(o);
}
function dustU() {
  return scene.userData.dust.uniforms;
}
function sparks(h, n) {
  const r0 = { P1: 1.49, P2: 1.33, P3: 0.98 }[h.k],
    z0 = { P1: 0.42, P2: 1.12, P3: 1.72 }[h.k] + ring[h.k === 'P1' ? 2 : h.k === 'P2' ? 4 : 7].v.x;
  for (let j = 0; j < n; j++) {
    const i = (spk.i = (spk.i + 1) % SPN),
      a = h.a + (Math.random() - 0.5) * 0.13,
      r = r0 - 0.06 * Math.random();
    spk.o.set([cos(a) * r, sin(a) * r, z0 + Math.random() * 0.12], i * 3);
    spk.b.set([S.t + Math.random() * 1.2, Math.random()], i * 2);
  }
  spk.g.attributes.position.needsUpdate = spk.g.attributes.b.needsUpdate = true;
}

// ============ turn: one note per ring, sounding once per tooth
const TEETH = [16, 32, 32, 16, 16, 8, 16, 16, 8, 8, 4],
  TONE = [-5, -3, -1, 0, 2, 4, 5, 7, 8, 9, 10],
  tick0 = new Float32Array(N),
  tlast = new Float32Array(N);
function spin(dt) {
  const on = S.view === 2;
  for (let i = 0; i < N; i++) {
    if (S.grab?.i !== i) {
      rot[i] += rv[i] * dt;
      rv[i] *= exp(-dt * (on ? 0.42 : 1.6));
      if (!on) {
        const w = TAU / 8,
          g = Math.round(rot[i] / w) * w;
        rot[i] = ease(rot[i], g, 1.4, dt);
      }
    }
    const k = Math.floor((rot[i] / TAU) * TEETH[i]);
    if (k !== tick0[i]) {
      tick0[i] = k;
      const v = abs(rv[i]);
      if (on && S.w > 0.5 && v > 0.02 && S.t - tlast[i] > 0.09) {
        tlast[i] = S.t;
        snd.chime(note(TONE[i]), min(0.11, 0.02 + v * 0.06), i % 2 ? 0.4 : -0.4, 1.6 + (N - i) * 0.12);
      }
    }
  }
}
// ============ where was that tap: intersect the slope inside each ring, with no read-back from the GPU
const SEG = () => {
  const e = (k, dr = 0) => {
    const m = prof[k],
      b = (a) => {
        const c = atob(m[a].d);
        return (i) => m[a].o + m[a].s * (c.charCodeAt(2 * i) | (c.charCodeAt(2 * i + 1) << 8));
      },
      r = b('r'),
      z = b('z'),
      n = m.m;
    return [r(2) + dr, z(2), r(n - 3) + dr, z(n - 3)];
  };
  return [
    ['T0', ...e('T0')],
    ['D1', 1.49, 0.1, 1.52, 0.33],
    ['P1', 1.5, 0.3, 1.53, 0.92],
    ['C1', ...e('C1', -0.012)],
    ['P2', 1.36, 1.0, 1.4, 1.4],
    ['M', 1.34, 1.42, 1.16, 1.56],
    ['C2', ...e('C2')],
    ['P3', 0.99, 1.62, 1.02, 1.88],
    ['C3', ...e('C3')],
    ['W', 0.8, 1.918, 0.64, 2.246],
    ['S', 0.352, 1.945, 0.8, 1.946],
    ['S', 0, SKY_Z, 0.77, SKY_Z + 0.0001],
  ];
};
let segs = null;
const ray = new T.Raycaster(),
  nd = new T.Vector2();
function pick(x, y) {
  if (!prof) return null;
  segs ||= SEG();
  nd.set(x, y);
  ray.setFromCamera(nd, cam);
  const { origin: O, direction: d } = ray.ray;
  let best = null;
  segs.forEach(([k, r0, z0, r1, z1], j) => {
    const i = RINGS.indexOf(k);
    if (ring[i].on < 0.5) return;
    const dz = ring[i].v.x,
      flatS = abs(z1 - z0) < 0.01,
      Z0 = z0 + dz,
      hits = [];
    if (flatS) {
      const t = (Z0 - O.z) / d.z;
      if (t > 0.02) {
        const p = O.clone().addScaledVector(d, t),
          an = ring[i].v.y,
          r = hypot(p.x, p.y),
          a = Math.atan2(p.y, p.x) - an,
          sq = r * max(abs(cos(a - PI / 4)), abs(sin(a - PI / 4)));
        if (j === 11 ? sq < SKY_H : r < 0.82 && sq > 0.351) hits.push([t, p, 0.5]);
      }
    } else {
      const q = (r1 - r0) / (z1 - z0),
        c = r0 + q * (O.z - Z0),
        A = d.x * d.x + d.y * d.y - q * q * d.z * d.z,
        B = 2 * (O.x * d.x + O.y * d.y - c * q * d.z),
        C = O.x * O.x + O.y * O.y - c * c,
        D = B * B - 4 * A * C;
      if (D >= 0)
        for (const g of [-1, 1]) {
          const t = (-B + g * Math.sqrt(D)) / (2 * A);
          if (t > 0.02) {
            const p = O.clone().addScaledVector(d, t),
              v = (p.z - Z0) / (z1 - z0);
            if (v >= 0 && v <= 1) hits.push([t, p, v]);
          }
        }
    }
    for (const [t, p, v] of hits)
      if (!best || t < best.t) {
        const a = Math.atan2(p.y, p.x),
          l = hypot(r1 - r0, z1 - z0) || 1,
          n = flatS ? new V3(0, 0, -1) : new V3((-cos(a) * abs(z1 - z0)) / l, (-sin(a) * abs(z1 - z0)) / l, -abs(r1 - r0) / l);
        best = { t, p, i, k, a, n, v, j, sky: j === 11 };
      }
  });
  return best;
}
function focus(h) {
  if (!h) return;
  if (h.sky) return go(4); // a distant tap on the star chart: walk straight in
  const st = { P1: [32, 0.5], P2: [16, 0], P3: [16, 0] }[h.k];
  if (st) {
    const w = (PI * 2) / st[0],
      a = h.a - ring[h.i].v.y,
      da = (Math.round(a / w - st[1]) + st[1]) * w - a;
    h = { ...h, a: h.a + da, p: h.p.clone().applyAxisAngle(tmp.set(0, 0, 1), da), n: h.n.clone().applyAxisAngle(tmp, da) };
  } // aim at the nearest hall, not at a gap
  const pal = /^P|D1/.test(h.k),
    port = innerWidth < innerHeight,
    wide = port ? 1.5 : 1,
    d = h.sky ? 0.32 : { S: 0.36, W: 0.44, C3: 0.38, C2: 0.42, M: 0.4, C1: 0.42, T0: 0.52, D1: 0.46, P1: 0.5, P2: 0.46, P3: 0.4 }[h.k],
    ca = cos(h.a),
    sa = sin(h.a),
    p = h.p.clone(),
    n = h.n.clone(),
    g = segs[h.j];
  if (pal) {
    p.z = ring[h.i].v.x + { P1: 0.545, P2: 1.17, P3: 1.755, D1: 0.22 }[h.k];
    n.setZ(h.k === 'D1' ? -0.7 : -0.16).normalize();
  } else if (h.k !== 'S') {
    const v = 0.5 + (h.v - 0.5) * 0.45,
      r = g[1] + (g[3] - g[1]) * v;
    p.set(r * ca, r * sa, g[2] + (g[4] - g[2]) * v + ring[h.i].v.x);
  } // lean towards the middle of the band, so that a tap on its edge does not cut half of it off
  const q = p.clone().addScaledVector(n, d * wide),
    up = new V3();
  if (/^P/.test(h.k)) {
    const t = (S.sx < 0 ? 1 : -1) * d * (port ? 0.5 : 0.72);
    q.x += -sa * t;
    q.y += ca * t;
    up.set(0, 0, 1);
  } // pavilions seen at a slant, one overlapping the next
  else {
    const w = tmp.copy(p).sub(q).normalize(),
      vr = w.x * ca + w.y * sa;
    up.set(-ca * w.z, -sa * w.z, vr);
    if (vr < 0.75 && up.dot(cam.up) < 0) up.negate();
  }
  if (h.sky) {
    const r = hypot(q.x, q.y),
      k = min(1, 0.24 / r);
    q.x *= k;
    q.y *= k;
  }
  S.foc = { pal, a: p, p: q, n, up, fov: pal ? 38 : 34, i: h.i, t: S.t, dof: h.sky ? 0.01 : pal ? 0.03 : 0.02 };
  S.fg = 1;
  done();
  snd.play('joint', 0.2, cl(h.p.x, -1, 1));
  document.body.classList.add('near');
}
function leave() {
  if (!S.fg) return;
  S.fg = 0;
  snd.play('joint', 0.12, 0);
  document.body.classList.remove('near');
}

// ============ the hand
const pole = () => {
  if (!dome) return [0, 0];
  tm2.set(0, 0, 1).applyMatrix3(dome.M).multiplyScalar(5).add(cam.position).project(cam);
  return [tm2.x, tm2.y];
};
const wake = () => {
    S.idle = 0;
    S.demo = false;
  },
  ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2],
  pts = new Map();
let pinch = 0;
const ang = (x, y) => Math.atan2(y, x * asp()),
  wheelTo = (d) => {
    const v = S.view;
    wake();
    if (!S.lit) return;
    if (S.fg) return leave();
    if (v === 1) {
      S.flT = cl(S.flT + d * 0.8, 0, 2);
      S.wt = S.t;
      S.wd = d;
      done();
    } else if (v === 3) {
      if (S.nr) exT[S.nk] = cl(exT[S.nk] + d * 0.7);
      else S.openT = cl(S.openT + d * 0.5);
      done();
    } else if (v === 5) {
      S.Tv = cl(S.Tv + d * 0.9, -1.1, 1.3);
      done();
    } else if (v === 4) S.skyPT = cl(S.skyPT + d * 0.3, 0.3, 1.35);
    else S.zoomT = cl((S.zoomT ?? S.zoom[v]) * exp(-d * 0.45), v ? 0.34 : 0.42, 1.12);
  };
addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    wheelTo(cl(e.deltaY * (e.ctrlKey ? -8 : e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1), -160, 160) * 0.0022);
  },
  { passive: false },
);
canvas.addEventListener('pointerdown', (e) => {
  [S.px, S.py] = ndc(e);
  S.over = true;
  canvas.setPointerCapture?.(e.pointerId);
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (e.pointerType !== 'mouse' && S.view !== 2) {
    S.sx = S.px;
    S.sy = S.py;
  }
  wake();
  snd.start(seen1);
  if (pts.size === 2) {
    const [a, b] = [...pts.values()];
    pinch = hypot(a[0] - b[0], a[1] - b[1]);
    S.hold = false;
    S.grab = null;
    return;
  }
  S.drag = { x: e.clientX, y: e.clientY, lx: S.px, ly: S.py, lt: performance.now(), t: performance.now(), far: 0 };
  S.hold = true;
  if (S.lit && S.view === 2 && S.w > 0.4) {
    const h = pick(S.px, S.py),
      r = hypot(S.px * asp(), S.py);
    const i = h ? h.i : r < 0.25 ? 10 : 0;
    S.grab = { i, a: ang(S.px, S.py), v: 0 };
    rv[i] = 0;
  }
});
addEventListener('pointermove', (e) => {
  const [x, y] = ndc(e),
    mv = hypot((x - S.px) * innerWidth, (y - S.py) * innerHeight) / 2;
  S.px = x;
  S.py = y;
  S.over = true;
  if (mv > 2) {
    S.idle = 0;
    if (S.lit) S.demo = false;
  }
  const g = S.drag;
  if (!g || !pts.has(e.pointerId)) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) {
    const [a, b] = [...pts.values()],
      d = hypot(a[0] - b[0], a[1] - b[1]);
    wheelTo(((d - pinch) / innerHeight) * 2.2);
    pinch = d;
    g.far = 99;
    return;
  }
  g.far = max(g.far, hypot(e.clientX - g.x, e.clientY - g.y));
  const now = performance.now(),
    dt = max(0.004, (now - g.lt) / 1000),
    dx = x - g.lx,
    dy = y - g.ly;
  g.lx = x;
  g.ly = y;
  g.lt = now;
  if (!S.lit || g.far < 5) return;
  const a = asp(),
    v = S.view;
  if (v === 1) {
    const k = a < 1 ? 0.75 : 1.0;
    S.yaw += dx * k;
    S.yawV = mix(S.yawV, (dx * k) / dt, 0.4);
    S.pit = cl(S.pit - dy * 0.5, -0.42, 1.05);
  } else if (v === 2 && S.grab) {
    const b = ang(x, y);
    let d = b - S.grab.a;
    d -= Math.round(d / TAU) * TAU;
    S.grab.a = b;
    rot[S.grab.i] -= d;
    rv[S.grab.i] = mix(rv[S.grab.i], -d / dt, 0.35);
    for (const [j, q] of [
      [1, -0.3],
      [-1, -0.3],
    ]) {
      const i = S.grab.i + j;
      if (i >= 0 && i < N) rv[i] = mix(rv[i], (-d / dt) * q, 0.2);
    }
    done();
  } else if (v === 3 && S.nr) {
    S.na += dx * 0.5;
    exT[S.nk] = cl(exT[S.nk] + dy * 1.2);
    exNow[S.nk] = exT[S.nk];
  } else if (v === 3) {
    const l = a < 1 ? dy : dx,
      c = a < 1 ? dx : dy;
    S.openT = cl(S.openT + l * 0.75);
    S.thT = cl(S.thT + c * 0.7, 0.22, 2.0);
    done();
  } else if (v === 4) {
    const c = pole(),
      a0 = ang(x - dx - c[0], y - dy - c[1]);
    let d = ang(x - c[0], y - c[1]) - a0;
    d = cl(d - Math.round(d / TAU) * TAU, -0.2, 0.2);
    S.skyA += d;
    S.skyV = mix(S.skyV, d / dt, 0.4);
    S.skyPT = cl(S.skyPT - dy * 0.45, 0.24, 1.35);
    done();
  }
});
const end = (e) => {
  const g = S.drag;
  pts.delete(e.pointerId);
  snd.resume();
  if (!g || pts.size) return;
  S.drag = null;
  S.hold = false;
  S.grab = null;
  if (e.type !== 'pointerup' || g.far > 8 || performance.now() - g.t > 500) return;
  tap();
};
function tap() {
  if (!S.lit) {
    S.taps = (S.taps || 0) + 1;
    if (S.taps > 2) S.self = true;
    return;
  }
  if (S.view === 0) {
    if (S.fg) return leave();
    return focus(pick(S.px, S.py));
  }
  if (S.w < 0.6) return;
  const h = pick(S.px, S.py);
  if (S.view === 1) {
    if (!h) return;
    const c = hallAt(h.k, h.a - ring[h.i].v.y);
    if (kindle(c)) {
      done();
      if (litH.size > 11) blaze(c.a);
    }
  } else if (S.view === 2 && h) {
    rv[h.i] += (h.i % 2 ? 1 : -1) * 0.5;
    snd.chime(note(TONE[h.i]), 0.16, 0, 2.6);
    done();
  } else if (S.view === 3) {
    if (S.nr) return unpull();
    const i = h ? toNear(h.i) : woodAt(S.px, S.py);
    if (i) {
      nearTo(i);
      done();
    }
  }
}
function woodAt(x, y) {
  // a tap in a gap: find the nearest ring of joinery
  const at = (i) => {
      tmp.set(0, 0, ring[i].v.x + NEAR[i].z).project(cam);
      return [tmp.x * asp(), tmp.y];
    },
    a = at(1),
    b = at(7),
    l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
    ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l,
    s = x * asp() * ux + y * uy;
  if (abs(y * ux - x * asp() * uy - (a[1] * ux - a[0] * uy)) > 0.85) return 0;
  return [1, 2, 4, 7].reduce(
    (p, i) => {
      const q = at(i),
        d = abs(q[0] * ux + q[1] * uy - s);
      return d < p[1] ? [i, d] : p;
    },
    [0, 9],
  )[0];
}
function nearTo(i) {
  S.nk = i;
  S.nr = true;
  S.na = S.ph + PI;
  const w = i === 1 ? TAU / 96 : i === 2 ? TAU / 32 : TAU / 16,
    o = i === 2 ? 0.5 : 0;
  S.na = (Math.round((S.na - rot[i]) / w - o) + o) * w + rot[i];
  exT.fill(0);
  later(1.9, () => {
    if (S.nr && S.nk === i) {
      exT[i] = 1;
      clack(1);
    }
  });
}
function unpull() {
  S.nr = false;
  exT.fill(0);
  clack(0);
}
const clack = (v) => {
  for (let i = 0; i < 7; i++)
    later(i * 0.13, () => snd.play(v ? 'creak' : 'joint', 0.1 + 0.05 * Math.random(), Math.random() - 0.5, 0.85 + i * 0.06));
};
addEventListener('pointerup', end);
addEventListener('pointercancel', end);
addEventListener('blur', () => {
  S.hold = false;
  S.drag = S.grab = null;
  pts.clear();
});
document.addEventListener('mouseleave', () => {
  S.over = false;
});
addEventListener('keydown', (e) => {
  const k = e.key,
    b = e.target.closest?.('button,a');
  if (!S.lit) {
    if (b && b.id !== 'light') return;
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      snd.start(seen1);
      S.hold = true;
      wake();
    }
    return;
  }
  if (k === 'Escape') return !$('#about').hidden ? about(false) : S.nr ? unpull() : leave();
  if (b && (k === 'Enter' || k === ' ')) return;
  const n = { ArrowRight: 1, ArrowLeft: -1 }[k];
  if (n) {
    wake();
    return go(S.view + n);
  }
  if (/^[1-6]$/.test(k)) {
    wake();
    return go(+k - 1);
  }
  const d = { ArrowUp: 0.2, ArrowDown: -0.2 }[k];
  if (d) wheelTo(d);
  if (k === ' ') {
    e.preventDefault();
    S.hold = true;
    wake();
  }
});
addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') S.hold = false;
});

// ============ sound and buttons
const snd = new Sound(get);
{
  const b = $('#light'),
    dn = (e) => {
      e.preventDefault();
      snd.start(seen1);
      S.hold = true;
      S.drag = { t: performance.now(), far: 0, x: e.clientX, y: e.clientY };
      wake();
    };
  b.addEventListener('pointerdown', dn);
  b.addEventListener('click', (e) => {
    if (e.detail === 0) S.self = true;
  });
}
$('#snd').addEventListener('click', (e) => {
  const on = snd.toggle();
  e.currentTarget.setAttribute('aria-pressed', on);
});
{
  const f = $('#full'),
    d = document;
  if (!d.documentElement.requestFullscreen) f.remove();
  else
    f.addEventListener('click', () => (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen().catch(() => {})));
}
function about(v) {
  $('#about').hidden = !v;
  $('#aboutBtn').setAttribute('aria-expanded', v);
}
$('#aboutBtn').addEventListener('click', () => about($('#about').hidden));
// stepping in from the film: if the lamps are still out let them light first, then go to that view
function enter(v, fl) {
  const g = () => {
    S.demo = false;
    S.idle = 0;
    if (S.view !== v) go(v);
    if (v === 1 && fl)
      later(S.dur * 0.8, () => {
        if (S.view === 1) S.flT = fl;
      });
  };
  if (S.lit) return g();
  S.self = true;
  const w = setInterval(() => {
    if (S.lit) {
      clearInterval(w);
      later(1.2, g);
    }
  }, 100);
}
function lightUp() {
  if (S.lit) return;
  S.lit = true;
  S.L = 1;
  S.hold = false;
  S.t0 = S.t;
  S.vt = 0;
  S.idle = 0;
  document.body.classList.add('lit');
  $('#light').blur();
  mark2();
  HINT[0] = '灯照到的地方，是今天的样子；点一处，凑近看';
  hintE.classList.remove('in');
  later(4, () => S.view === 0 && !S.demo && hint());
  [0, 2, 4, 7, 9].forEach((n, i) => later(i * 0.11, () => snd.chime(note(n), 0.1, i % 2 ? 0.3 : -0.3, 4)));
  setTimeout(() => dial[1].classList.add('next'), 3500);
}

// ============ untouched for a while, it walks through the six views by itself
const vp = { x: 0, y: 0 };
const SHOW = [13, 19, 15, 19, 21, 24];
function demo(dt) {
  S.demoT += dt;
  const t = S.vt,
    v = S.view;
  vp.x = 0.55 * cos(S.t * 0.23 + 2.4);
  vp.y = 0.42 * sin(S.t * 0.31 + 1.2);
  if (v === 1) {
    S.yawV = ease(S.yawV, -0.15, 1, dt);
    S.pit = ease(S.pit, 0.1 + 0.1 * sin(t * 0.3), 0.5, dt);
    if (t > 4.5 && t - (S.d1 || 0) > 0.8) {
      S.d1 = t;
      const k = ['P1', 'P2', 'P3'][Math.round(S.fl)];
      kindle(hallAt(k, S.yaw - 0.25 + Math.random() * 0.3), true);
    }
    if (t < 1) S.d1 = 0;
    S.flT = t > 13.5 ? 2 : t > 8.5 ? 1 : 0;
    if (t > 15) blaze(S.yaw);
  } else if (v === 2)
    for (let i = 0; i < N; i++) rv[i] = ease(rv[i], (i % 2 ? 1 : -1) * (0.16 + 0.035 * i) * sin(cl((t - 2) / 11) * PI), 1.2, dt);
  else if (v === 3) {
    S.openT = t < 15 ? 0.62 + 0.38 * sm((t - 3) / 4) : 0.3 * (1 - sm((t - 15) / 4));
    S.thT = 1.02 + 0.4 * sin(t * 0.22);
    if (t > 7 && t < 14.5 && !S.nr) nearTo(1);
    if (t > 14.5 && S.nr) unpull();
  } else if (v === 4) {
    S.skyV = ease(S.skyV, t > 11 && t < 17.5 ? 0.85 : 0.06, 0.9, dt);
  } else if (v === 5) S.Tv = ease(S.Tv, S.T < 0 ? 0.42 : 0.24, 0.8, dt);
  if (t > SHOW[v]) go(v + 1, true);
}

// ============ every frame
const dust = scene.userData.dust,
  names = [...document.querySelectorAll('.xing')].map((e) => ({ e, a: -1, t: 0 }));
let last = 0,
  FT = [],
  ft = [],
  calmT = 0,
  fps = 0;
const KE = [
    // landscape, then portrait: closer to the pole so both stay on a phone screen
    [
      [0.4, 2.72],
      [0.47, -0.42],
    ],
    [
      [0.256, 2.72],
      [0.3, -0.05],
    ],
  ].map((p) => p.map(([c, a]) => new V3(sin(c) * cos(a), sin(c) * sin(a), cos(c)))),
  ke = [...document.querySelectorAll('.ke')];
const skyQ = new T.Matrix3(),
  m3 = new T.Matrix3(),
  sm4 = new T.Matrix4(),
  sn4 = new T.Matrix4(),
  hd = new V3();
function update(dt) {
  S.t += dt;
  S.idle += dt;
  S.vt += dt;
  U.uTime.value = S.t;
  for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i][0] <= S.t) jobs.splice(i, 1)[0][1]();
  // lighting: hold to climb, let go and it slowly falls; wait at any ring that has not loaded
  if (!S.lit) {
    if (ready) ring[N - 1].on = 1;
    const want = S.hold || S.self,
      i = min(N - 1, Math.floor(S.L * (N + 0.5))),
      can = ring[i].ready && dome;
    if (want && ready) {
      if (can) {
        const b = Math.floor(S.L * (N + 0.5));
        S.L = min(1, S.L + dt / (S.self ? 3.2 : 4.0));
        if (Math.floor(S.L * (N + 0.5)) > b) snd.chime(note(b - 3), 0.11, b % 2 ? 0.3 : -0.3, 2.6);
      }
    } else S.L = max(0, S.L - dt / 5);
    for (let j = 0; j < N - 1; j++) ring[j].on = ring[j].ready ? cl(S.L * (N + 0.5) - j) : 0;
    document.body.classList.toggle('hold', !!want);
    document.documentElement.style.setProperty('--l', S.L.toFixed(3));
    if (S.L >= 1) lightUp();
  } else {
    for (const r of ring) if (r.ready) r.on = min(1, r.on + dt / 1.5);
    S.mid = min(1, S.mid + dt / 7);
  }
  if (S.lit && !S.still && !S.demo && !S.hold && !S.fg && !CALM && S.idle > (S.seen ? 26 : 9)) {
    S.demo = true;
    S.seen = true;
    if (S.vt > SHOW[S.view] - 4) S.vt = SHOW[S.view] - 4;
  }
  if (S.demo) demo(dt);
  const wander = !S.over || S.demo || S.idle > 7,
    wx = S.demo ? vp.x : wander ? 0.55 * cos(S.t * 0.23 + 2.4) : S.px,
    wy = S.demo ? vp.y : wander ? 0.45 * sin(S.t * 0.31 + 1.2) : S.py;
  if (!S.pin) {
    S.sx = ease(S.sx, wx, wander ? 0.8 : 5, dt);
    S.sy = ease(S.sy, wy, wander ? 0.8 : 5, dt);
  }
  if (S.w < 1) S.w = min(1, S.w + dt / S.dur);
  if (S.zoomT !== undefined) {
    S.zoom[S.view] = ease(S.zoom[S.view], S.zoomT, 4, dt);
    if (abs(S.zoom[S.view] - S.zoomT) < 0.001) S.zoomT = undefined;
  }
  if (!S.drag || S.view !== 1) ((S.yaw += S.yawV * dt), (S.yawV *= S.demo ? 1 : exp(-dt * 2.2)));
  if (S.view === 1 && !S.demo && S.t - S.wt > 0.28) S.flT = S.wd > 0 ? Math.ceil(S.flT - 0.1) : Math.floor(S.flT + 0.1);
  S.fl = ease(S.fl, S.flT, 1.9, dt);
  S.open = ease(S.open, S.openT, S.vt < 5 ? 1.1 : 3.2, dt);
  S.th = ease(S.th, S.thT, 3, dt);
  S.nf = cl(S.nf + (S.nr ? dt : -dt) / 2.6);
  if (S.view === 3) {
    if (!S.nr) S.ph += dt * 0.05;
    else S.na += dt * 0.012;
  }
  for (let i = 0; i < N; i++) {
    exNow[i] = exT[i] > exNow[i] ? min(exT[i], exNow[i] + dt / 2.2) : max(exT[i], exNow[i] - dt / 1.6);
  }
  if (!S.drag || S.view !== 4) {
    S.skyA += S.skyV * dt;
    S.skyV = ease(S.skyV, S.view === 4 ? 0.01 : 0, 0.9, dt);
  }
  S.skyP = ease(S.skyP, S.skyPT, 4, dt);
  {
    const dir = S.skyV < -0.004 ? -1 : 1;
    if (dir !== S.turn && S.trail < 0.03) S.turn = dir;
    const tr = S.trailT ?? (S.view === 4 && S.vt > 4 && dir === S.turn ? min(1.1, abs(S.skyV) * 0.75) : 0);
    S.trail = ease(S.trail, tr < 0.012 ? 0 : tr, tr > S.trail ? 1.6 : 0.9, dt);
  }
  if (S.view === 5) {
    const h = S.hold ? 0.85 : S.demo ? S.Tv : 0.1;
    S.Tv = ease(S.Tv, S.hold ? h : S.T < 0 ? 0.34 : 0.1, S.hold ? 1.6 : 0.7, dt);
    S.T += S.Tv * dt;
    if (S.hold && S.vt > 1) done();
    if (S.T < (S.dome0 ? -1.75 : 0) && !S.dome0) {
      S.T += 1;
    }
    S.T = max(S.T, -1.75);
  }
  spin(dt);
  if (wave) {
    wave.t += dt;
    const r = wave.t * 2.0;
    for (const k in HALLS) {
      const [row, n, o] = HALLS[k];
      for (let i = 0; i < n; i++) {
        let d = ((i + o) * TAU) / n - wave.a;
        d = abs(d - Math.round(d / TAU) * TAU);
        if (d + row * 0.6 < r) kindle(hallAt(k, ((i + o) * TAU) / n), true);
      }
    }
    if (r > 5) {
      wave = null;
      S.blaze = true;
      for (let i = 0; i < GW * 4; i++) glowTo[i] = max(glowTo[i], 1.3);
    }
  }
  {
    const b = glowT.image.data;
    for (let i = 0; i < glow.length; i++) {
      glow[i] = ease(glow[i], glowTo[i], 2.2, dt);
      b[i * 4] = cl(glow[i] * 0.5) * 255;
    }
    glowT.needsUpdate = true;
  }
  S.f = ease(S.f, S.fg, S.fg ? 2.6 : 3.2, dt);
  if (S.f < 0.001 && !S.fg) S.f = 0;
  // the lens
  const o = to;
  Object.assign(o, NUM);
  o.kd.set(0, 0, 1);
  o.rz.fill(0);
  o.ex.fill(0);
  POSE[S.view](o);
  blend(cur, from, o, S.w);
  for (let i = 0; i < N; i++) {
    const r = ring[i];
    r.v.x = cur.rz[i];
    r.v.y = rot[i];
    r.v.z = r.on;
    U.uEx.value[i] = sm(cur.ex[i]);
  }
  const F = S.view === 0 ? sm(S.f) : 0;
  cam.position.copy(cur.p);
  cam.quaternion.copy(cur.q);
  cam.fov = cur.fov;
  S.F = F;
  if (F > 0 && S.foc) {
    const c = S.foc;
    tmp.copy(c.a).sub(c.p).normalize();
    tm2.copy(c.p).addScaledVector(tmp, 0.012 * sin((S.t - c.t) * 0.35));
    const side = P.u.copy(c.up).cross(tmp).normalize();
    tm2.addScaledVector(side, -S.sx * 0.05).addScaledVector(c.up, S.sy * 0.02);
    m4.lookAt(tm2, c.a, c.up);
    qb.setFromRotationMatrix(m4);
    cam.position.lerp(tm2, F);
    cam.quaternion.slerp(qb, F);
    cam.fov = mix(cur.fov, (asp() < 1 ? 1.25 : 1) * c.fov, F);
    tm2
      .copy(c.a)
      .addScaledVector(c.n, 0.24)
      .addScaledVector(side, -S.sx * 0.42)
      .addScaledVector(P.a.copy(c.n).cross(side).normalize(), -S.sy * 0.3);
    cur.key.lerp(tm2, F);
    cur.kd.copy(c.a).sub(cur.key).normalize();
  }
  cam.near = 0.02;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  if (S.snap || S.w < 1 || S.view === 5) S.key.copy(cur.key);
  else S.key.lerp(cur.key, 1 - exp(-9 * dt));
}
const nm = new T.Matrix4(),
  TIER = [0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 5];
function nowUp(dt) {
  // lit is today; left alone, and in the sky and the endless view, it stays 1452
  const a = S.now && S.lit && S.L >= 1 && S.over && !S.demo && S.idle < 5 && S.w > 0.5 && S.view < 4 && cur.dome < 0.4 && cur.deep < 0.4;
  S.nowA = ease(S.nowA || 0, a ? 1 : 0, a ? 1.6 : 1.1, dt);
  if (S.nowA < 0.004 && !S.old) {
    U.uNow.value = 0;
    return;
  }
  const as = asp(),
    e = nm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements,
    un = as < 1 ? as : 1,
    side = S.view === 3 ? cur.fgap : 0,
    ck = max(S.F || 0, S.view === 1 ? 1 : 0, S.view === 3 ? 1 - side : 0),
    R0 = mix(0.16, 0.24, ck) * un,
    R1 = mix(0.8, 1.1, ck) * un,
    up = 1 - exp(-dt * 5.5),
    dn = 1 - exp(-dt * 0.62),
    hit = side > 0.01 && pick(S.sx, S.sy),
    tier = hit ? (S.tier = TIER[hit.i]) : side > 0.01 ? S.tier : -1,
    b = nowT.image.data,
    C = ring.map((r) => [cos(r.v.y), sin(r.v.y), r.v.x]);
  let any = 0;
  for (const [k, x, y, z, i] of nowP) {
    const [c, s, dz] = C[i],
      X = x * c - y * s,
      Y = x * s + y * c,
      Zz = z + dz,
      w = e[3] * X + e[7] * Y + e[11] * Zz + e[15];
    let t = 0;
    if (w > 0.02) {
      const u = ((e[0] * X + e[4] * Y + e[8] * Zz + e[12]) / w - S.sx) * as,
        v = (e[1] * X + e[5] * Y + e[9] * Zz + e[13]) / w - S.sy;
      t = S.nowA * mix(1 - sm((hypot(u, v) - R0) / (R1 - R0)), TIER[i] === tier ? 1 : 0, side);
    }
    const o = nowV[k],
      n = o + (t - o) * (t > o ? up : dn);
    nowV[k] = n < 0.003 ? 0 : n;
    any = max(any, n);
    b[k * 4] = n * 255;
  }
  S.old = any > 0.004;
  U.uNow.value = 1;
  nowT.needsUpdate = true;
}
// the key for the opened view: fades in with the old wood and gives way to the hint
const ageE = $('#age');
let ageOn = false;
function ageUp() {
  const a = !!S.old && S.lit && S.nowA > 0.5 && S.view === 3 && S.w >= 1 && cur.fgap > 0.4 && S.tier >= 0 && !S.off && !hintE.classList.contains('in');
  if (a !== ageOn) ageE.classList.toggle('in', (ageOn = a));
}
function heatUp(dt) {
  // warmth left on the star chart (look up, turn)
  let h = null;
  if (S.lit && cur.deep === 0 && cur.dome === 0 && ((S.view === 0 && !S.fg) || S.view === 2 || (S.foc?.i === 10 && S.fg))) {
    const p = pick(S.sx, S.sy);
    if (p?.sky) {
      const a = -ring[10].v.y;
      h = skyUV(p.p.x * cos(a) - p.p.y * sin(a), p.p.x * sin(a) + p.p.y * cos(a));
    }
  }
  if (!h && !S.warm) return;
  const D = exp(-dt / 2.6),
    b = heatT.image.data,
    rr = 5.2;
  let any = 0;
  for (let j = 0; j < HS; j++)
    for (let i = 0; i < HS; i++) {
      const k = j * HS + i;
      let v = heat[k] * D;
      if (h) {
        const e = hypot(i + 0.5 - h[0] * HS, j + 0.5 - h[1] * HS) / rr;
        if (e < 1) v = max(v, min(1, heat[k] + dt * 5 * sm(1 - e)));
      }
      heat[k] = v < 0.004 ? 0 : v;
      any = max(any, v);
      b[k * 4] = v * 255;
    }
  S.warm = any > 0.004;
  heatT.needsUpdate = true;
}
const low = (v) => tm2.copy(v).applyMatrix3(dome.M).z; // height above the horizon; names too low would sit on the roofs
function skyPose() {
  const D = dome,
    ti = cur.tilt * (PI / 2 - 0.7);
  m4.makeRotationX(ti).multiply(sm4.makeRotationZ(-S.skyA));
  D.M.setFromMatrix4(m4);
  const U2 = D.u,
    th = Math.tan((cam.fov * PI) / 360);
  U2.uTrail.value = S.trail;
  U2.uTurn.value = S.turn;
  U2.uPxA.value = (2 * th) / H;
  hd.set(S.sx * th * cam.aspect, S.sy * th, -1)
    .normalize()
    .applyQuaternion(cam.quaternion);
  U2.uHand.value.copy(hd);
}
function skies(dt) {
  // the dome: turning, asterisms under the hand, their names beside them
  if (!dome) return;
  const w = cur.dome,
    D = dome;
  D.step(dt);
  if (w <= 0) {
    names.forEach((n) => n.e.classList.remove('in'));
    ke.forEach((e) => {
      e.classList.remove('in');
      e.tabIndex = -1;
    });
    return;
  }
  skyPose();
  if (S.view === 4 && S.w > 0.8) {
    tmp.copy(hd).applyMatrix3(skyQ.copy(D.M).transpose());
    const a = D.touch(tmp, S.demo ? 0.1 : 0.06);
    if (a >= 0) {
      snd.chime(note(8 + (Math.round((1 - D.cen[a].z) * 6) % 9)), 0.06, cl(S.sx), 3);
      if (S.vt > 4 && low(D.cen[a]) > 0.36) {
        const at = (v) => tm2.copy(v).applyMatrix3(D.M).multiplyScalar(5).add(cam.position).project(cam),
          w0 = at(D.cen[a]),
          ax = w0.x,
          ay = w0.y,
          n =
            names.find((x) => {
              if (x.a < 0 || S.t - x.t > 4.6) return false;
              const q = at(D.cen[x.a]);
              return abs(q.x - ax) * innerWidth < 110 && abs(q.y - ay) * innerHeight < 230;
            }) || names.reduce((x, y) => (x.t < y.t ? x : y));
        n.a = a;
        n.t = S.t;
        n.e.textContent = D.names[a];
      }
      if (S.vt > 8 && !S.demo) done();
    }
  }
  snd.sky(S.view === 4 ? 1 : 0, 0.7);
  // two guest stars near the pole that never set and turn with the sky; they brighten when pointed at and open the template and the source
  ke.forEach((e, i) => {
    tmp
      .copy(KE[+(innerWidth < innerHeight)][i])
      .applyMatrix3(D.M)
      .multiplyScalar(5)
      .add(cam.position)
      .project(cam);
    const on = S.view === 4 && S.w > 0.9 && S.vt > 5 && tmp.z < 1 && abs(tmp.x) < 0.95 && abs(tmp.y) < 0.9;
    e.style.transform = `translate(${(((tmp.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - tmp.y) / 2) * innerHeight).toFixed(1)}px)`;
    if (on !== e.classList.contains('in')) {
      e.classList.toggle('in', on);
      e.tabIndex = on ? 0 : -1;
    }
  });
  for (const n of names) {
    const on = n.a >= 0 && S.t - n.t < 3.6 && S.view === 4 && low(D.cen[n.a]) > 0.34;
    if (on) {
      tmp.copy(D.cen[n.a]).applyMatrix3(D.M).multiplyScalar(5).add(cam.position).project(cam);
      if (tmp.z < 1 && abs(tmp.x) < 0.96 && abs(tmp.y) < 0.92)
        n.e.style.transform = `translate(${(((tmp.x + 1) / 2) * innerWidth + 16).toFixed(1)}px,${(((1 - tmp.y) / 2) * innerHeight - 10).toFixed(1)}px)`;
      else n.t = -9;
    }
    n.e.classList.toggle('in', on);
  }
}
const mBk = pm(BACK, null);
mBk.transparent = true;
mBk.blending = T.CustomBlending;
mBk.blendSrc = T.OneFactor;
mBk.blendDst = T.OneMinusSrcAlphaFactor;
const cap = new V3(),
  caq = new T.Quaternion(),
  key0 = new V3();
function shade(lift = 1) {
  // lamps, shadows, then the whole well
  const F = S.F,
    c = cur;
  U.uKey.value.copy(S.key);
  U.uCam.value.copy(cam.position);
  U.uKeyI.value = c.keyI * mix(1, 0.62, F);
  U.uDif.value = mix(+Q.get('d') || c.dif, S.foc?.pal ? 0.95 : 1.45, F);
  U.uEnv.value = mix(c.env, 1.15, F);
  U.uFillI.value = c.fill * mix(1, S.foc?.pal ? 0.42 : 0.62, F);
  U.uRide.value = c.ride;
  U.uWell.value = c.well;
  U.uGlow.value = c.glow;
  U.uOpen.value = c.fgap * 0.5;
  U.uLift.value = lift;
  U.uWall.value = c.wall;
  if (hoopO) hoopO.visible = c.fgap > 0.01;
  U.uSky.value = c.deep > 0 ? cl(1 - c.deep * 3) : 1;
  const { r, u, f } = axes(cam.quaternion);
  U.uFillD.value
    .copy(f)
    .multiplyScalar(-0.945)
    .addScaledVector(r, 0.22)
    .addScaledVector(u, S.view === 1 || S.view === 4 ? 0.3 : -0.24)
    .normalize();
  lampCam.position.copy(S.key);
  lampCam.up.copy(abs(c.kd.z) > 0.9 ? tmp.set(0, 1, 0) : Z3);
  lampCam.lookAt(tmp.copy(S.key).add(c.kd));
  lampCam.updateMatrixWorld();
  U.uShM.value
    .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(lampCam.projectionMatrix)
    .multiply(lampCam.matrixWorldInverse);
}
const shadows = () => {
  R.setRenderTarget(shRT);
  R.clear();
  R.render(shScene, lampCam);
};
function draw() {
  const ar = asp(),
    c = cur,
    F = S.F,
    w1 = min(1, ar),
    hx = S.sx * ar,
    hy = S.sy,
    cc = min(1, (0.92 * w1) / (hypot(hx, hy) || 1)),
    th = Math.tan((cam.fov * PI) / 360);
  U.uPool.value.set(hx * cc, hy * cc, c.pool * (1 - F), 1.7 / (w1 * w1));
  U.uVp.value.set(2 / H, W / H);
  PJ.value.set(th * cam.aspect, th, cam.near, cam.far);
  m3.setFromMatrix4(cam.matrixWorld);
  dust.uniforms.uPx.value = H / th / 2;
  dust.uniforms.uZ.value.set(
    max(-1.2, cam.position.z - (S.view === 1 ? 0.8 : 0)),
    max(-1.2, cam.position.z - (S.view === 1 ? 0.8 : 0)) + 3.2,
  );
  const dustO = scene.userData.dustO,
    wall = drumP1,
    sky = skyO,
    back = () => {
      const u = (mBk.uniforms = dome.u);
      u.uCb = { value: m3 };
      u.tMisc = U.tMisc;
      u.tGrain = U.tGrain;
      u.uW.value = c.dome;
      u.uTime = U.uTime;
      quad.material = mBk;
      R.render(qs, qc);
      R.render(dome.scene, cam);
    };
  const under = S.view === 5,
    D = dome && c.dome > 0,
    city = S.view === 4 && c.dome >= 1 && S.vt > 3;
  S.fgL = city ? sm((S.vt - S.dur * 0.9) / 2.5) : S.view !== 4 && S.dome0 && S.w < 0.28 ? 1 - S.w / 0.28 : 0;
  R.setRenderTarget(hdr);
  R.clear();
  if (D && under) back();
  dustO.visible = S.lit && c.deep === 0 && c.dome === 0;
  spk.p.visible = c.deep === 0 && c.dome === 0;
  if (c.dome < 1 || under) {
    const deep = c.deep > 0.001,
      n = deep ? (LOW || S.lite ? 1 : 2) : 0;
    key0.copy(S.key);
    cap.copy(cam.position);
    caq.copy(cam.quaternion);
    const ph = S.view === 5 ? S.T - Math.floor(S.T) : 0,
      near = S.view === 5 && S.T < 0 ? S.T : ph;
    if (sky) sky.visible = !deep || c.deep < 0.34;
    for (let k = n; k >= 0; k--) {
      // drawn from the innermost well outward, each lit in its own coordinates
      if (n) {
        const s = NQ ** k;
        qa.setFromAxisAngle(Z3, -NA * k);
        cam.position
          .copy(cap)
          .setZ(cap.z - (NZ0 * (1 - s)) / (1 - NQ))
          .divideScalar(s)
          .applyQuaternion(qa);
        cam.quaternion.copy(caq).premultiply(qa);
        S.key
          .copy(key0)
          .setZ(key0.z - (NZ0 * (1 - s)) / (1 - NQ))
          .divideScalar(s)
          .applyQuaternion(qa);
        cam.far = 60 / s;
        cam.near = k ? 0.4 : 0.02;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        if (S.view === 5)
          ring.forEach((r, i) => {
            r.v.y = rot[i] + (i % 2 ? 1 : -1) * 0.42 * (near - k);
          });
      }
      const far = k === 0 ? 1 : k === 1 ? sm((c.deep - 0.3) / 0.5) : sm(ph * 1.6) * c.deep;
      if (far <= 0) continue;
      const kI = c.keyI,
        kG = c.glow;
      if (S.view === 5) {
        const g = sm((NZS - cam.position.z - 2.1) / 2.4);
        c.keyI *= mix(0.36, 1, g);
        c.glow *= mix(0.4, 1, g);
      }
      shade(far);
      c.keyI = kI;
      c.glow = kG;
      if (n) {
        cam.near = 0.02;
      }
      const shd = k === 0 || (k === 1 && ph > 0.35);
      U.uSh.value = k === 0 ? 1 : k === 1 ? sm((ph - 0.35) / 0.6) : 0;
      if (shd) shadows();
      R.setRenderTarget(hdr);
      if (k < n) R.clearDepth();
      R.render(scene, cam);
    }
    if (n) {
      S.key.copy(key0);
      cam.position.copy(cap);
      cam.quaternion.copy(caq);
      cam.far = 60;
      cam.near = 0.02;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      U.uSh.value = 1;
    }
  }
  if (D && !under) back();
  if (S.fgL > 0) {
    const v = ring.map((r) => r.v.z),
      i = 2,
      x = ring[i].v.x;
    ring.forEach((r, j) => {
      r.v.z = j === i ? 1 : 0;
    });
    ring[i].v.x = cam.position.z - 0.43 - (1 - sm(S.fgL)) * 0.25;
    if (wall) wall.visible = false;
    const s = S.key.z;
    shade(S.fgL);
    shadows();
    R.setRenderTarget(hdr);
    R.clearDepth();
    R.render(scene, cam);
    if (wall) wall.visible = true;
    ring.forEach((r, j) => {
      r.v.z = v[j];
    });
    ring[i].v.x = x;
  }
  const da = F > 0.004 && S.foc ? S.foc.dof * F : c.dof,
    F1 = da > 0.001 && !S.lite && !(LOW && F < 0.004);
  let src = hdr,
    img = hdr;
  if (!S.lite) {
    mA.uniforms.tZ.value = hdr.depthTexture;
    mA.uniforms.uT.value.set(1 / ao[0].width, 1 / ao[0].height);
    mA.uniforms.uAo.value.set(mix(0.13, 0.05, F), 2.3, 0.09);
    mA.uniforms.uAoK.value = c.ao;
    pass(mA, ao[0]);
    mAB.uniforms.tS.value = ao[0].texture;
    mAB.uniforms.uT.value.copy(mA.uniforms.uT.value);
    pass(mAB, ao[1]);
  }
  const aT = S.lite ? one : ao[1].texture;
  const fog = c.fog * (1 - F * 0.8) * (under ? (S.dome0 ? sm((S.T + 0.7) / 0.7) : 1) : 1 - c.dome);
  if (!S.lite && fog > 1e-4) {
    const u = mV.uniforms;
    u.tZ.value = hdr.depthTexture;
    u.uCb.value.copy(m3);
    u.uFog.value.set(fog, 0.1, 0, S.view === 3 || S.w < 1 ? 16 : 9);
    u.uMist.value.set(c.mist, c.mistZ, 16);
    pass(mV, vol[0]);
    mVB.uniforms.tS.value = vol[0].texture;
    mVB.uniforms.uT.value.set(1 / vol[0].width, 1 / vol[0].height);
    pass(mVB, vol[1]);
    mF.uniforms.tV.value = vol[1].texture;
  } else mF.uniforms.tV.value = black;
  if (F1) {
    mH.uniforms.tS.value = hdr.texture;
    mH.uniforms.tA.value = aT;
    mH.uniforms.uT.value.set(0.5 / W, 0.5 / H);
    pass(mH, half);
    const u = mO.uniforms;
    u.tS.value = hdr.texture;
    u.tA.value = aT;
    u.tH.value = half.texture;
    u.tZ.value = hdr.depthTexture;
    u.uSt.value = 3.2 / H;
    u.uDof.value.set(F > 0.004 && S.foc ? tmp.copy(S.foc.a).sub(cam.position).length() : c.dofD, da, F > 0.004 ? 0.0135 : 0.011);
    pass(mO, dof);
    src = img = dof;
  }
  mips.forEach((m, i) => {
    mD.uniforms.tS.value = src.texture;
    mD.uniforms.uT.value.set(0.5 / src.width, 0.5 / src.height);
    mD.uniforms.uFirst.value = i ? 0 : 1;
    pass(mD, m);
    src = m;
  });
  for (let i = mips.length - 1; i > 0; i--) {
    mU.uniforms.tS.value = mips[i].texture;
    mU.uniforms.uT.value.set(1 / mips[i].width, 1 / mips[i].height);
    mU.uniforms.uK.value = 0.85;
    pass(mU, mips[i - 1]);
  }
  mF.uniforms.tS.value = img.texture;
  mF.uniforms.tA.value = aT;
  mF.uniforms.tB.value = mips[0].texture;
  mF.uniforms.uT.value.set(1 / W, 1 / H);
  mF.uniforms.uBloom.value = c.bloom;
  mF.uniforms.uVig.value = c.vig;
  mF.uniforms.uSharp.value = LOW ? 0 : 0.1 * (1 - F);
  mF.uniforms.uExpo.value = +Q.get('ex') || 1;
  pass(mF, S.out || null);
}
function step(dt) {
  update(dt);
  nowUp(dt);
  ageUp();
  heatUp(dt);
  skies(dt);
  draw();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (S.off) return;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) {
    ft.length = 0;
    dt = 1 / 60;
  }
  if (Q.has('fix')) dt = 1 / 60;
  const real = dt;
  dt = min(dt, 0.05);
  // sharpness only drops when the picture cannot keep up: never below 1x on a desktop or 1.5x on a phone, and it climbs back
  if (S.lit && !Q.has('pr') && document.visibilityState === 'visible') {
    ft.push(real);
    if (ft.length >= 50) {
      const q = [...ft].sort((a, b) => a - b)[25];
      ft.length = 0;
      if (q > 0.0235 && pr > PMIN) {
        pr = max(PMIN, pr * 0.86);
        size();
        calmT = S.t + 20;
      } else if (q > 0.0235) S.lite = true;
      else if (q < 0.0175 && pr < PMAX && S.t > calmT && document.body.classList.contains('fine')) {
        pr = min(PMAX, pr * 1.12);
        size();
        calmT = S.t + 6;
      }
      fps = 1 / q;
    }
  }
  if (S.lit) {
    FT.push(real * 1000);
    if (FT.length > 600) FT.shift();
  }
  step(dt);
}
window.__lf = {
  nearTo,
  unpull,
  snd,
  S,
  ring,
  U,
  cam,
  cur,
  pick,
  focus,
  go,
  kindle,
  hallAt,
  blaze,
  exT,
  rot,
  rv,
  step,
  lightUp,
  T,
  get dome() {
    return dome;
  },
  get lit() {
    return litH.size;
  },
  get info() {
    const q = [...FT].sort((a, b) => a - b);
    return {
      pr,
      W,
      H,
      med: q[q.length >> 1],
      p95: q[(q.length * 0.95) | 0],
      n: q.length,
      tris: R.info.render.triangles,
      calls: R.info.render.calls,
    };
  },
  look() {
    const f = {};
    for (let y = 0.02; y < 1; y += 0.02)
      for (let x = -0.6; x < 0.7; x += 0.04) {
        const h = pick(x, y);
        if (h) f[h.sky ? 'SKY' : h.k] ||= h;
      }
    return f;
  },
};
if (FILM)
  window.__film = film({
    T,
    R,
    Q,
    S,
    N,
    NUM,
    POSE,
    ring,
    rot,
    exNow,
    glow,
    glowT,
    GW,
    U,
    cam,
    cur,
    HALLS,
    spk,
    pm,
    pass,
    draw,
    skies,
    heat,
    heatT,
    HS,
    getDome: () => dome,
    sm,
    cl,
    mix,
    axes,
    look,
    V3,
    dt0: () => {
      if (cur.dome > 0) skyPose();
    },
  });
if (FILM && Q.has('film')) {
  const go = async () => {
    while (!document.body.classList.contains('fine') || !dome) await wait(100);
    await wait(500);
    S.off = true;
    await window.__film.run(Q.get('film') || '');
  };
  go();
}
load().catch((e) => {
  console.error(e);
  document.body.classList.add('net');
});
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});
hint();
$('#again').addEventListener('click', () => location.reload());
window.__lf.cine = cinema({ S, snd, enter, wake });
