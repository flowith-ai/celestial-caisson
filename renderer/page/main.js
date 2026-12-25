import { gl, cv, prog, tex, tri, VS } from './gl.js';
import { Scrolls } from './scroll.js';
import { GOLD } from './gold.js';
import { PALACE } from './palace.js';
import { WHEEL } from './wheel.js';
import { STAR } from './star.js';
import { flakes } from './flake.js';
import * as LINE from './line.js';
import { REAL, RealSet } from './real.js';
import { loadReal, Place } from './bvh.js';
import { POST, Bloom } from './post.js';
import { loadBrand } from './brand.js';
const Q = new URLSearchParams(location.search),
  num = (k, d) => (Q.has(k) ? +Q.get(k) : d),
  vec = (k, d) => (Q.has(k) ? Q.get(k).split(',').map(Number) : d);
const W = (cv.width = num('w', 1280)),
  H = (cv.height = num('h', 536));
const E = gl.getExtension('WEBGL_debug_renderer_info'),
  GPU = E ? gl.getParameter(E.UNMASKED_RENDERER_WEBGL) : '?';
const acc = tex(W, H, { f: gl.RGBA32F, filter: gl.NEAREST, mrt: 3 }),
  avg = tex(W, H, { f: gl.RGBA16F, filter: gl.LINEAR, mrt: 3 }),
  AVG = prog(
    VS,
    'layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;uniform sampler2D A,B,C;uniform float k;void main(){ivec2 p=ivec2(gl_FragCoord.xy);a=vec4(min(texelFetch(A,p,0).rgb*k,vec3(60.)),1.);b=vec4(texelFetch(B,p,0).rgb*k,1.);c=vec4(texelFetch(C,p,0).rgb*k,1.);}',
    'average',
  ),
  out = tex(W, H, { f: gl.RGBA8, filter: gl.NEAREST });
const bloom = new Bloom(W, H),
  post = prog(VS, POST, 'finish');
const sc = new Scrolls(num('hm', 8192)),
  P_ = {},
  need = (k, src) =>
    (P_[k] ||= (() => {
      const t = performance.now(),
        p = prog(VS, src, k);
      console.info('compiled', k, Math.round(performance.now() - t));
      return p;
    })());
const sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
  nor = (a) => {
    const l = Math.hypot(...a);
    return a.map((v) => v / l);
  },
  crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function cam(eye, at, roll, fl, up = [0, 0, 1]) {
  const z = nor(sub(at, eye));
  let x = nor(crs(z, up)),
    y = crs(x, z);
  const c = Math.cos(roll),
    s = Math.sin(roll);
  [x, y] = [x.map((v, i) => v * c + y[i] * s), y.map((v, i) => v * c - x[i] * s)];
  return { co: eye, cx: x, cy: y, cz: z, fl };
}
// For looking around: move the pearl to pk (coordinates of the outer scene) and scale its light by kx. A scene seen through an opening gets the same pearl in its own coordinates.
const moveKey = (k, top) => {
  const K = vec('pk'),
    kx = num('kx', 1),
    kk = num('kq', 0),
    s = (top || k).s;
  if (!top)
    return k.s === 'real'
      ? { ...k, la: [...k.la.slice(0, 4), [...K, 0.012]], le: [...k.le.slice(0, 4), [1, 0.66, 0.34].map((v) => v * kk * kx)] }
      : k.s === 'gold'
        ? { ...k, L2: K, R2: 0.02, e0: 0, e1: 0, ee: 0, hz: 0, e2: kk * kx }
        : { ...k, key: K, kk: (kk || k.kk) * kx, ...(kk ? { ks: num('kn', 40) } : {}) };
  if (s === 'hall' && k.s === 'wheel') return { ...k, key: K.map((v, i) => v + k.eye[i] - top.eye[i]), kk: k.kk * kx };
  if (s === 'real') {
    const q = m2s([K[0], K[1], K[2] - top.dz[5]]);
    return { ...k, key: q, kk: kk * kx * 5.4, pearl: 0 };
  }
  return { ...k, kk: 0 };
};
const m2s = LINE.m2s,
  halton = (i, b) => {
    let f = 1,
      r = 0;
    while (i > 0) {
      f /= b;
      r += f * (i % b);
      i = Math.floor(i / b);
    }
    return r;
  };
async function frame(f, n) {
  acc.bind();
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const TY = num('tiles', 4);
  let evs = 0;
  const last = new Map();
  const LM = LINE.at(f / 30 + num('t', 0)),
    X = LM.length > 1 && n > 1 ? LM[1][1] / (LM[0][1] + LM[1][1]) : 0,
    nb = X ? Math.min(n - 1, Math.max(1, Math.round(X * n))) : 0,
    pick = new Set([...Array(nb).keys()].map((i) => Math.floor(((i + 0.5) * n) / Math.max(nb, 1))));
  for (let s = 0; s < n; s++) {
    const t = (f + ((s + 0.5) / n - 0.5) * num('sh', 0.55)) / 30 + num('t', 0);
    const L = LINE.at(t);
    let k = L[0][0],
      w = 1;
    /* two scenes overlapping: whole numbers of passes for each, reweighted to the true ratio, so brightness never moves in steps */ if (
      X
    ) {
      const b = pick.has(s);
      w = b ? (X * n) / nb : ((1 - X) * n) / (n - nb);
      if (L.length > 1) k = L[b ? 1 : 0][0];
      else if (b !== X > 0.5) k = LM[b ? 1 : 0][0];
    }
    const draw = (k, mask, into, up_) => {
      const masked = !!mask;
      if (Q.has('pk')) k = moveKey(k, up_);
      const g = (q, d) =>
        Q.has(q)
          ? Q.get(q).includes(',')
            ? Q.get(q).split(',').map(Number)
            : isNaN(+Q.get(q))
              ? Q.get(q)
              : +Q.get(q)
          : k[q] !== undefined
            ? k[q]
            : d;
      const T = g('T', t),
        sn = g('s'),
        col = (q, c, m) => c.map((v) => v * g(q, m));
      if (!masked) evs += (w * g('ev', 1)) / n;
      const am = g('amp', 0.24);
      const bk = masked && sn !== 'star' && sn !== 'real' ? (sc2 ||= new Scrolls(num('hm', 8192))) : sc;
      if (sn !== 'star' && sn !== 'real' && (s % 4 === 0 || am !== last.get(bk))) {
        bk.bake(T, am);
        last.set(bk, am);
      } /* the scene inside the opening bakes its own relief, because the two run on different clocks */
      const C = cam(g('eye'), g('at'), g('roll', 0), g('fl', 1), g('up', [0, 0, 1]));
      if (Q.has('cf')) {
        // Turn on the spot. cf is where to look and cu which way is up, both as right, up and forward of the film camera; the scene in the opening turns with it.
        const m = (v) => [0, 1, 2].map((i) => C.cx[i] * v[0] + C.cy[i] * v[1] + C.cz[i] * v[2]),
          D = cam(
            C.co,
            sub(
              C.co,
              m(vec('cf')).map((v) => -v),
            ),
            0,
            C.fl,
            m(vec('cu')),
          );
        C.cx = D.cx;
        C.cy = D.cy;
        C.cz = D.cz;
      }
      const CF = { ...C };
      if (g('mir', 0)) {
        C.co = [C.co[0], C.co[1], -0.64 - C.co[2]];
        for (const a of ['cx', 'cy', 'cz']) C[a] = [C[a][0], C[a][1], -C[a][2]];
      }
      if (Q.has('probe')) console.info('eye', JSON.stringify([t, ...g('eye')]));
      if (into) {
        into.bind();
        gl.disable(gl.BLEND);
        if (masked) {
          gl.clearColor(0, 0, 0, 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
      } else {
        acc.bind();
        gl.enable(gl.BLEND);
        gl.blendColor(w, w, w, w);
        gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
      }
      gl.enable(gl.SCISSOR_TEST);
      const base = {
        ...C,
        shx: g('shx', 0),
        MASK: mask || avg,
        masked: masked ? 1 : 0,
        HM: bk.t,
        res: [W, H],
        S: s,
        F: f,
        T,
        dbg: g('dbg', 0),
        jit: [halton(s + 1, 2) - 0.5, halton(s + 1, 3) - 0.5],
        aper: g('ap', 0.006),
        foc: g('foc', 1.45),
      };
      if (sn === 'palace' || sn === 'hall')
        need(sn, PALACE(sn === 'hall')).use({
          ...base,
          sun: nor(g('sun', [-0.28, 0.9, 0.17])),
          camY: C.co[1],
          dustK: g('dust', 0.016),
          inK: g('ink', 3.5),
          lampOn: g('lamp', 1),
          mist: g('mist', 1),
          cloudZ: g('cz', -4),
          sunK: g('sunk', 1),
          warm: g('warm', 1),
          veil: g('veil', 0),
          wv: g('wv', [0, 0]),
          key: g('key', [0, 0, -99]),
          orbR: g('orbr', 0),
          keyK: g('kk', 0),
          keyS: g('ks', 30),
          ghost: g('ghost', 0),
        });
      else if (sn === 'wheel') {
        const R = k.v === 2 ? LINE.rings(T - LINE.OA) : { M: [], P: [] };
        need('wheel' + g('v', 1), WHEEL(g('v', 1))).use({
          ...base,
          key: g('key', [6, 4, 40]),
          keyK: g('kk', 700),
          keyS: g('ks', 30),
          orbR: g('orbr', 0.55),
          ghost: g('ghost', 0),
          lampOn: g('lamp', 1),
          airK: g('air', 1),
          wallK: g('wall', 1),
          runK: g('run', 0),
          doorA: g('door', 0),
          doorJ: LINE.DJ,
          fold: g('fold', 0),
          pd: g('pd', 0),
          calm: g('calm', 0),
          rip: g('rip', [0, 0, 1, 1]),
          veil: g('veil', 0),
          gate: g('gate', 0),
          RM: R.M,
          RP: R.P,
        });
      } else if (sn === 'star')
        need(sn, STAR).use({
          ...base,
          key: g('key', [1.2, 2.5, 0.8]),
          keyK: g('kk', 3),
          hazeK: g('haze', 1),
          turn: g('turn', 0),
          swirl: g('swirl', 0),
          trail: g('trail', 0),
          pearl: g('pearl', 0),
          orbR: g('orbr', 0.055),
          txt: g('txt', 1),
          wave: g('wave', [0, 0]),
          wide: g('wide', 0),
          warmK: g('warmK', 0),
          lit: g('lit', 0),
          kb: g('kb', [0, 0, 1, 0]),
          SKY: sky,
          veil: 0,
        });
      else if (sn === 'real') {
        const D = g('dz', [0, 0, 0, 0, 0, 0]);
        RS.at(D);
        need(sn, REAL(RL.X)).use({
          ...base,
          BR: brand,
          bC: g('bC', [0, 0, 0]),
          bX: g('bX', [1, 0, 0]),
          bY: g('bY', [0, 0, 1]),
          bN: g('bN', [0, 1, 0]),
          bH: g('bH', [0, 0, 0]),
          oS: g('oS', [0, 0, 0, 0]),
          oE: g('oE', [0, 0, 0]),
          oG: g('oG', [1, 0, 0, 0]),
          ND: RL.ND,
          TR: RL.TR,
          AT: RL.AT,
          IN: RS.IN,
          TL: RS.TL,
          tN: RL.tN,
          tC: RL.tC,
          tO: RL.tO,
          tW: RL.tW,
          tK: RL.tK,
          tP: RL.tP,
          LA: g('la', LA0).flat(),
          LE: g('le', LE0).flat(),
          skyZ: 2.355 + D[5],
          amb: g('amb', 0.004),
          gildK: g('gk', 1),
          TG: g('tg', [1, 1, 1, 1, 1, 1]),
          skyC: g('skc', [0.02, 0.03, 0.05]),
        });
      } else {
        const p = g('pc', [0, 0, 0]),
          K = g('pal', 1),
          h = g('th', 0),
          c = Math.cos(h) * K,
          z = Math.sin(h) * K,
          q = 0.0747;
        PV.set([{ mesh: RL.J.pav, m: [-z, -c, 0, p[0] + c * q, c, -z, 0, p[1] + z * q, 0, 0, K, p[2]], x: [0] }]);
        need('gold', GOLD).use({
          ...base,
          BR: brand,
          bC: g('bC', [0, 0, 0]),
          bX: g('bX', [1, 0, 0]),
          bY: g('bY', [0, 0, 1]),
          bN: g('bN', [0, 1, 0]),
          bH: g('bH', [0, 0, 0]),
          bL: g('bL', [0, 0, 1]),
          bE: g('bE', [0, 0, 0]),
          bP: g('bP', 1),
          ND: RL.ND,
          TR: RL.TR,
          AT: RL.AT,
          IN: PV.IN,
          TL: PV.TL,
          lev: g('lev', 0),
          hz: g('hz', 0),
          pal: K,
          pc: p,
          dC: g('dC', [0, 0, 0]),
          dF: g('dF', [0, 1, 0]),
          dS: g('dS', [0, 0]),
          dM0: [-z / K, c / K, 0],
          dM1: [-c / K, -z / K, 0],
          soft: g('soft', 0.3),
          ev0: col('ee', [1, 0.74, 0.46], 0.7),
          ea: g('ea', 2.2),
          dusk: Q.has('cf') ? 1 : 0,
          spin: g('spin', 0),
          fall: g('fall', 0),
          relief: g('rl', 0.75),
          fog: g('fog', 0.16),
          veil: g('veil', 0),
          L0: g('L0', [0, 0, 0.34]),
          R0: g('R0', 0.05),
          E0: col('e0', [1, 0.66, 0.3], 1.3),
          L2: g('L2', [0, 0, -0.5]),
          R2: g('R2', 0.05),
          E2: col('e2', [1, 0.6, 0.24], 2.4),
          L1: g('L1', [-1.6, 1.3, 0.85]),
          R1: g('R1', 0.12),
          E1: col('e1', [1, 0.84, 0.62], 14),
        });
      }
      for (let y = 0; y < TY; y++) {
        gl.scissor(0, Math.floor((H * y) / TY), W, Math.ceil(H / TY) + 1);
        if (Math.floor((H * y) / TY) + Math.ceil(H / TY) + 1 > Math.floor((H * (y + 1)) / TY))
          gl.scissor(0, Math.floor((H * y) / TY), W, Math.floor((H * (y + 1)) / TY) - Math.floor((H * y) / TY));
        tri();
        gl.flush();
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      const k_ = g('fk', null);
      if (k_ && !masked) {
        acc.bind();
        /* the dust does not mirror with the water, or it would be swapped at the surface */ const nx = LINE.at(
            t + num('sh', 0.55) / n / 30,
          )[0][0],
          N = nx.s === k.s && Math.hypot(...sub(nx.eye, k.eye)) < 8 ? cam(nx.eye, nx.at, nx.roll || 0, nx.fl, nx.up || [0, 0, 1]) : CF;
        for (const y of [k_].flat())
          flakes(
            {
              ...CF,
              co2: N.co,
              cx2: N.cx,
              cy2: N.cy,
              cz2: N.cz,
              drift: y.d,
              aper: base.aper,
              foc: base.foc,
              T,
              L: y.L,
              sz: y.sz,
              amt: y.a * w,
              res: [W, H],
            },
            y.n,
          );
      }
    };
    let m = null;
    for (let c = k, i = 0; c; c = c.next, i++) {
      const into = c.next ? (i ? (two ||= tex(W, H, { f: gl.RGBA16F, filter: gl.NEAREST, mrt: 3 })) : one) : null;
      draw(c, m, into, i ? k : null);
      if (into) {
        acc.bind();
        gl.enable(gl.BLEND);
        gl.blendColor(w, w, w, w);
        gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
        ADD.use({ A: into, B: into.more[0], C: into.more[1] });
        tri();
        gl.disable(gl.BLEND);
      }
      m = into;
    } /* scenes nest: through the opening is the next one, and through its opening the one after */
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    if (s % 2) gl.finish();
  }
  avg.bind();
  AVG.use({ A: acc, B: acc.more[0], C: acc.more[1], k: 1 / n });
  tri();
  let src = avg;
  if (Q.get('film') && num('dn', 1)) {
    /* off to the denoiser and back */
    const N = W * H * 4,
      h = new Uint16Array(N * 3);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, avg.b);
    for (let i = 0; i < 3; i++) {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.HALF_FLOAT, h, i * N);
    }
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    const r = new Uint16Array(await (await fetch(Q.get('film') + '/dn', { method: 'POST', body: h })).arrayBuffer());
    gl.bindTexture(gl.TEXTURE_2D, clean.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.HALF_FLOAT, r);
    src = clean;
  }
  bloom.run(src, 1);
  out.bind();
  post.use({ I: src, B: bloom.out, k: 1, res: [W, H], ev: evs, F: f, bl: num('bl', 0.1) });
  tri();
}
let RL = null,
  RS = null,
  PV = null;
const LA0 = [
    [1.22, 1.02, 0.05, 0],
    [1.6, 0.42, 0.04, 0],
    [1.2, -1.2, 0.05, 0],
    [0, -0.6, -4, 1.2],
    [0, 0, 0, 0],
  ],
  LE0 = [
    [9, 5.2, 1.9],
    [2.2, 1.25, 0.55],
    [0, 0, 0],
    [3.0, 3.6, 4.6],
    [0, 0, 0],
  ];
let brand = null,
  sky = null,
  two = null,
  sc2 = null;
const one = tex(W, H, { f: gl.RGBA16F, filter: gl.NEAREST, mrt: 3 }),
  ADD = prog(
    VS,
    'layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;uniform sampler2D A,B,C;void main(){ivec2 p=ivec2(gl_FragCoord.xy);a=texelFetch(A,p,0);b=texelFetch(B,p,0);c=texelFetch(C,p,0);}',
    'add',
  );
const clean = tex(W, H, { f: gl.RGBA16F });
const buf = new Uint8Array(W * H * 4),
  flip = new Uint8Array(W * H * 4);
function read() {
  buf.fill(0);
  /* a lost GPU reads back nothing: clear first, so the previous frame is never handed in twice */ gl.bindFramebuffer(
    gl.FRAMEBUFFER,
    out.b,
  );
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  for (let y = 0; y < H; y++) flip.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  return flip;
}
async function loadSky() {
  const b = await createImageBitmap(await (await fetch('sky.png')).blob(), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
      imageOrientation: 'flipY',
    }),
    t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, b.width, b.height);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  b.close();
  return { t };
} // the star chart at the crown
(async () => {
  [sky, brand] = await Promise.all([loadSky(), loadBrand()]);
  if (num('real', 1)) {
    RL = await loadReal();
    RS = RealSet(RL);
    PV = Place(RL, 1);
  }
  const u = Q.get('film');
  if (!u) {
    await frame(num('f', 0), num('n', 8));
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.b);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    return;
  }
  const id = num('id', 0),
    again = num('re', 0),
    lost = async (i) => {
      console.error('context lost', i);
      await fetch(`${u}/lost?id=${id}&i=${i}`);
      await new Promise(() => {});
    };
  cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost(-1);
  });
  let j = await (await fetch(`${u}/hello?id=${id}&gpu=${encodeURIComponent(GPU)}`)).json(),
    send = Promise.resolve();
  while (j.f >= 0) {
    const t0 = performance.now();
    if (j.f === num('lose', -1) && !again) gl.getExtension('WEBGL_lose_context').loseContext();
    /* only for rehearsing a lost context */ await frame(j.f, j.n);
    const px = read().slice();
    if (gl.isContextLost()) await lost(j.f);
    const ms = Math.round(performance.now() - t0);
    await send;
    send = fetch(`${u}/f?i=${j.f}&ms=${ms}&id=${id}`, { method: 'POST', body: px });
    j = await (await fetch(`${u}/next?id=${id}`)).json();
  }
  await send;
  await fetch(`${u}/done`);
})();
