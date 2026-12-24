// Offline rendering of the six views: the same picture, with time in charge. Every frame is the sum of many small ones (half-open shutter, jittered pixels, lamps with a size). Only in FILM builds
export function film(I) {
  const {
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
      getDome,
      sm,
      cl,
      mix,
      axes,
      look,
      V3,
    } = I,
    { sin, cos, exp, PI, abs, min, max, hypot, floor } = Math,
    TAU = PI * 2;
  const FPS = 30,
    CUT = [0, 226, 377, 511, 807, 1168, 1698, 2136].map((f) => f / 30),
    END = 2136,
    st = (a, b, x) => sm((x - a) / (b - a)),
    s5 = (a, b, x) => {
      x = cl((x - a) / (b - a));
      return x * x * x * (x * (6 * x - 15) + 10);
    };
  const key = (k, x) => {
    let i = 0;
    while (i < k.length - 2 && x > k[i + 1][0]) i++;
    const [a, u] = k[i],
      [b, v] = k[i + 1];
    return mix(u, v, st(a, b, x));
  }; // a polyline, eased at both ends of every leg
  const curve = (k, x) => {
    x = cl(x, k[0][0], k.at(-1)[0]);
    let i = 0;
    while (i < k.length - 2 && x > k[i + 1][0]) i++;
    const P = (j) => k[cl(j, 0, k.length - 1)],
      [a, u] = P(i),
      [b, v] = P(i + 1),
      h = b - a,
      m = (j) => {
        const p = P(j - 1),
          n = P(j + 1),
          c = P(j);
        return p === c || n === c ? 0 : ((n[1] - c[1]) / (n[0] - c[0]) + (c[1] - p[1]) / (c[0] - p[0])) / 2;
      },
      t = (x - a) / h,
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * u + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * v + (t3 - t2) * h * m(i + 1);
  }; // through every point without a pause
  let seed = 7;
  const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    wrap = (a) => a - Math.round(a / TAU) * TAU;
  const lampOn = (k, i, v) => {
    const [row, n, o] = HALLS[k],
      c = (((i + o) * TAU) / n / TAU) * GW - 0.5,
      m = GW / n / 2 + 0.1;
    for (let j = -4; j <= 4; j++) {
      const x = Math.round(c) + j;
      if (abs(x - c) <= m) glow[row * GW + (((x % GW) + GW) % GW)] = v;
    }
  };
  const halls = (f) => {
      for (const k in HALLS) {
        const [row, n, o] = HALLS[k];
        for (let i = 0; i < n; i++) lampOn(k, i, f(((i + o) * TAU) / n, row));
      }
    },
    all = (v) => glow.fill(v);
  // sparks: scattered in advance, each knowing when it rises
  const embers = (L) => {
    spk.b.fill(-99);
    seed = 11;
    L.forEach(([k, a, t], n) => {
      const [r0, z0] = k ? [1.33, 1.12] : [1.49, 0.42];
      for (let j = 0; j < 7; j++) {
        const i = (n * 7 + j) % (spk.b.length / 2),
          r = r0 - 0.06 * rnd(),
          b = a + (rnd() - 0.5) * 0.13;
        spk.o.set([cos(b) * r, sin(b) * r, z0 + rnd() * 0.12], i * 3);
        spk.b.set([t + rnd() * 1.6, rnd()], i * 2);
      }
    });
    spk.g.attributes.position.needsUpdate = spk.g.attributes.b.needsUpdate = true;
  };
  // asterisms light one by one, spreading outward from the pole
  const stars = (f) => {
    const D = getDome(),
      d = D.tex.image.data;
    for (let i = 0; i < D.n; i++) {
      const [h, p] = f(D.cen[i], i);
      d[i * 4] = cl(h) * 255;
      d[i * 4 + 1] = cl(p) * 255;
    }
    D.tex.needsUpdate = true;
  };
  const YB = -PI / 2,
    order = (a, y) => wrap(a - y);

  const SHOT = [
    {
      v: 0,
      set(s) {
        // lamp: it enters from the left and the light climbs tier by tier to the centre
        S.lit = false;
        S.L = curve(
          [
            [0, 0.05],
            [1.2, 0.11],
            [2.5, 0.16],
            [3.05, 0.31],
            [4.95, 0.43],
            [5.5, 0.8],
            [6.7, 1],
            [7.55, 1],
          ],
          s,
        );
        for (let j = 0; j < N; j++) ring[j].on = cl(S.L * (N + 0.5) - j);
        S.mid = 0.1 + 0.75 * st(0, 7.6, s);
        S.zoom[0] = curve(
          [
            [0, 0.56],
            [3.7, 0.66],
            [7.7, 0.8],
          ],
          s,
        );
        S.sx = curve(
          [
            [0, -1.05],
            [2, -0.62],
            [4.5, 0.12],
            [7.7, 0.52],
          ],
          s,
        );
        S.sy = curve(
          [
            [0, -0.62],
            [2.4, -0.3],
            [4.9, 0.3],
            [7.7, 0.18],
          ],
          s,
        );
      },
      fix(o, s) {
        const k = st(0, 0.5, s);
        o.keyI = 2.7 * (0.18 + 0.82 * k) * (0.55 + 0.36 * S.L);
        o.fog = 0.0052;
        o.key.z = mix(-1.55, max(-1.15, o.p.z + 0.5), S.L);
      },
    },
    {
      v: 1,
      init(t) {
        embers(Array.from({ length: 32 }, (_, i) => [0, ((i + 0.5) * TAU) / 32, t + this.at(((i + 0.5) * TAU) / 32)]));
      },
      at(a) {
        const d = order(a, YB - 0.52);
        return d > -0.25 && d < 0.95 ? 0.35 + (d + 0.25) * 1.55 : 2.55 + abs(order(a, YB + 0.25)) * 0.42;
      }, // enter: the lamp follows the visitor and lights each hall it passes; at the tenth second the whole ring is lit
      set(s) {
        S.yaw = curve(
          [
            [-0.5, YB - 0.62],
            [2.4, YB - 0.08],
            [5.1, YB + 0.3],
          ],
          s,
        );
        S.pit = curve(
          [
            [0, 0.05],
            [2.6, 0.11],
            [5.1, 0.24],
          ],
          s,
        );
        S.fl = 0;
        S.zoom[1] = curve(
          [
            [0, 1.22],
            [2.6, 1.1],
            [5.1, 0.72],
          ],
          s,
        );
        S.sx = curve(
          [
            [0, 0.5],
            [5.1, -0.25],
          ],
          s,
        );
        S.sy = -0.1;
        halls((a) => 1.55 * st(0, 0.55, s - this.at(a)));
      },
      fix(o, s) {
        o.fov = curve(
          [
            [0, 38],
            [2.6, 44],
            [5.1, 56],
          ],
          s,
        );
        o.dofD = 1.52 - hypot(o.p.x, o.p.y);
        o.dof = 0.024 * (1 - 0.5 * st(2.5, 5, s));
      },
    },
    {
      v: 1,
      init(t) {
        embers(Array.from({ length: 24 }, (_, i) => [i & 1, YB + 0.35 + (i / 24 - 0.5) * 1.6, t - 1 + (i % 6) * 0.55]));
      },
      set(s) {
        // rise: from the first tier to the third in one breath
        S.yaw = curve(
          [
            [0, YB + 0.34],
            [4.5, YB + 0.98],
          ],
          s,
        );
        S.pit = curve(
          [
            [0, 0.2],
            [2.2, 0.1],
            [4.5, 0.2],
          ],
          s,
        );
        S.fl = curve(
          [
            [0, 0.04],
            [2.15, 1],
            [4.5, 1.96],
          ],
          s,
        );
        S.zoom[1] = 1;
        S.sx = curve(
          [
            [0, -0.3],
            [4.5, 0.35],
          ],
          s,
        );
        S.sy = 0.1;
        all(1.5);
      },
      fix(o, s) {
        o.fov = 52;
        o.dof = 0.014;
        o.keyI *= 1.15;
      },
    },
    {
      v: 2,
      set(s) {
        // turn: out of the star chart, eleven rings each at its own pace, all stopping together
        S.zoom[2] = curve(
          [
            [0, 0.16],
            [2.4, 0.42],
            [6.2, 0.66],
            [10.1, 0.7],
          ],
          s,
        );
        for (let i = 0; i < N; i++) {
          const n = [2, 5, 3, 4, 2, 6, 3, 4, 3, 5, 2][i];
          rot[i] = (((i % 2 ? 1 : -1) * n * TAU) / 16) * (1 - s5(-0.8, 7.0, s));
        }
        S.sx = 0.4 * cos(s * 0.62 + 2.6);
        S.sy = 0.45 * sin(s * 0.62 + 2.6);
        all(1.5);
        this.k = 1 - 0.93 * st(6.4, 8.9, s);
      },
      fix(o, s) {
        const { f } = axes(o.q),
          a = -0.42 * (1 - s5(-0.5, 7.2, s)),
          q = o.q.clone();
        o.q.setFromAxisAngle(f, a).multiply(q);
        const sp = 0.05 + 0.13 * (1 - st(3, 7.2, s));
        for (let i = 0; i < N; i++) o.rz[i] = sp * i;
        o.p.z += (sp - 0.05) * 9;
        o.key.z += (sp - 0.05) * 6;
        o.keyI *= this.k;
        o.fill *= 0.25 + 0.75 * this.k;
        o.glow *= mix(0.25, 1, this.k);
        o.well *= mix(0.5, 1, this.k);
      },
    },
    {
      v: 3,
      set(s) {
        // open: pulled apart tier by tier; close to the brackets they scatter into parts, then bite together again
        S.open = curve(
          [
            [0, 0],
            [0.8, 0.06],
            [4.2, 1],
            [12.1, 1],
          ],
          s,
        );
        S.th = curve(
          [
            [0, 0.52],
            [2, 0.72],
            [5.2, 1.34],
            [12.1, 1.4],
          ],
          s,
        );
        S.ph = curve(
          [
            [0, 0.1],
            [6, 0.62],
            [12.1, 0.86],
          ],
          s,
        );
        S.nk = 1;
        {
          const k = s5(2.7, 7.9, s) * 0.35 + st(3.0, 7.5, s) * 0.65;
          S.nf = k >= 1 ? 1 : 0.5 - sin(Math.asin(1 - 2 * k) / 3);
        }
        const w = TAU / 96;
        S.na =
          (Math.round((0.62 + PI) / w - 0.5) + 0.5) * w +
          curve(
            [
              [4, -0.16],
              [7.5, -0.02],
              [12.1, 0.1],
            ],
            s,
          );
        const b = 7.5;
        exNow[1] = s < b ? 0 : s < 9.7 ? 0.8 * (1 - exp(-(s - b) * 5.5)) + 0.1 * (s - b) : (0.8 + 0.1 * (9.7 - b)) * (1 - s5(9.7, 11.3, s));
        S.sx = curve(
          [
            [0, -0.5],
            [5, 0.3],
            [7.5, -0.45],
            [12.1, 0.5],
          ],
          s,
        );
        S.sy = curve(
          [
            [0, 0.1],
            [7.5, 0.3],
            [12.1, 0.1],
          ],
          s,
        );
        all(1.5);
      },
      fix(o, s) {
        o.keyI *= 0.35 + 0.65 * st(0, 1.3, s);
        o.dof *= 1.2;
      },
    },
    {
      v: 4,
      set(s) {
        // stars: the chart floats up into a dome, the sky tips over, palaces rise along the horizon; at the climax the sky is all trails
        S.vt = s + 0.55;
        S.dur = 4.6;
        S.skyP = curve(
          [
            [0, 0.36],
            [9, 0.36],
            [17.7, 0.46],
          ],
          s,
        );
        const v = (x) =>
          curve(
            [
              [0, 0.035],
              [6.4, 0.05],
              [8.2, 0.42],
              [11, 1.1],
              [14.6, 1.25],
              [16.4, 0.3],
              [17.7, 0.05],
            ],
            x,
          );
        let a = 0;
        const n = 60;
        for (let i = 0; i < n; i++) a += (v((s * (i + 0.5)) / n) * s) / n;
        S.skyA = a - 0.9;
        S.trail = min(1.25, v(s) * 0.92 - 0.035);
        S.turn = 1;
        S.sx = 0;
        S.sy = 0;
        all(1.3 * st(4.2, 7, s));
        const q = 1 - st(8.6, 10.6, s) + 0.8 * st(15.8, 17.2, s);
        stars((c, i) => {
          const t0 = 0.5 + Math.acos(cl(c.z, -1, 1)) * 2.9 + ((i * 0.618) % 1) * 0.5,
            u = s - t0;
          return [u < 0 ? 0 : (0.3 + 0.7 * exp(-u * 0.85)) * q, u / 0.8];
        });
      },
      fix(o, s) {
        o.fov = curve(
          [
            [0, 58],
            [7.5, 52],
            [17.7, 60],
          ],
          s,
        );
        o.bloom = 0.22 + 0.1 * st(8, 11, s);
      },
    },
    {
      v: 5,
      set(s) {
        // endless: in the stars there is another well, and another beyond it; at last the lamp goes out
        S.dome0 = true;
        S.T = curve(
          [
            [0, -1.62],
            [1.8, -1.02],
            [3.9, -0.14],
            [6.4, 0.72],
            [8.6, 1.22],
            [10.8, 1.37],
            [14.6, 1.45],
          ],
          s,
        );
        for (let j = 0; j < N; j++) ring[j].on = 1 - (j < N - 1 ? st(10.8, 12.9, s) : st(12.4, 13.8, s));
        S.sx = 0.5 * cos(s * 0.5 + 2.2);
        S.sy = 0.42 * sin(s * 0.5 + 2.2);
        S.skyA = 1.2 + s * 0.03;
        S.trail = 0;
        all(1.4);
        for (let i = 0; i < N; i++) rot[i] = 0;
        stars(() => [0.22, 1]);
        this.k = 1 - st(9.0, 11.6, s);
        this.g = 1 - st(9.8, 12.2, s);
        heat.fill(0.95 * st(8.6, 10.6, s) * (1 - st(12.0, 13.7, s)));
      },
      fix(o, s) {
        o.keyI *= 0.86 * this.k;
        o.fill *= this.k;
        o.env *= 0.12 + 0.88 * this.k;
        o.glow *= this.g;
        o.well *= this.g;
        o.fog *= this.k;
        const l = 1 - st(11.6, 13.0, s);
        o.env *= l;
        o.deep = max(0.002, 1 - st(7.9, 9.4, s));
      },
    },
  ];
  let shot = -1;
  function pose(t) {
    // the whole state at second t, independent of the previous frame
    let i = 0;
    while (i < SHOT.length - 1 && t >= CUT[i + 1] - 1e-6) i++;
    const h = SHOT[i],
      s = t - CUT[i];
    Object.assign(S, {
      t: t + 20,
      view: h.v,
      w: 1,
      lit: true,
      L: 1,
      mid: 1,
      f: 0,
      fg: 0,
      foc: null,
      dome0: false,
      T: 0,
      nf: 0,
      nr: false,
      sx: 0,
      sy: 0,
      vt: 20,
      trail: 0,
      still: true,
      demo: false,
      over: true,
    });
    S.zoom.fill(1);
    rot.fill(0);
    exNow.fill(0);
    for (const r of ring) r.on = 1;
    if (i !== shot) {
      shot = i;
      spk.b.fill(-99);
      spk.g.attributes.b.needsUpdate = true;
      h.init?.(CUT[i] + 20);
    }
    h.set(s);
    Object.assign(cur, NUM);
    cur.kd.set(0, 0, 1);
    cur.rz.fill(0);
    cur.ex.fill(0);
    POSE[h.v](cur);
    h.fix?.(cur, s);
    U.uTime.value = S.t;
    for (let j = 0; j < N; j++) {
      const r = ring[j];
      r.v.x = cur.rz[j];
      r.v.y = rot[j];
      r.v.z = r.on;
      U.uEx.value[j] = sm(cur.ex[j]);
    }
    {
      const b = glowT.image.data;
      for (let j = 0; j < glow.length; j++) b[j * 4] = cl(glow[j] * 0.5) * 255;
      glowT.needsUpdate = true;
    }
    S.F = 0;
    cam.position.copy(cur.p);
    cam.quaternion.copy(cur.q);
    cam.fov = cur.fov;
    cam.near = 0.02;
    S.key.copy(cur.key);
    return i;
  }
  // add up the small frames
  let W = 0,
    H = 0,
    fr,
    acc,
    out,
    buf;
  const mA = pm(
    `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform float uK; void main(){ o = vec4(pow(max(texture(tS, vUv).rgb, 0.), vec3(2.2))*uK, 1.); }`,
    { tS: { value: null }, uK: { value: 1 } },
    true,
  );
  const mO = pm(
    `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform float uF; float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); } void main(){ vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) + fract(uF*vec2(.754877, .569840))*613.; vec3 c = pow(texture(tS, vec2(vUv.x, 1. - vUv.y)).rgb, vec3(1./2.2)); float g = h(p) + h(p + 71.3) - 1.; float l = dot(c, vec3(.3,.6,.1)); c += g*(.0042 + .011*l*(1. - l)); o = vec4(clamp(c, 0., 1.), 1.); }`,
    { tS: { value: null }, uF: { value: 0 } },
  );
  const size = () => {
    const c = R.domElement;
    if (W === c.width && H === c.height) return;
    W = c.width;
    H = c.height;
    const o = { depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter };
    fr = new T.WebGLRenderTarget(W, H, { ...o, type: T.HalfFloatType });
    acc = new T.WebGLRenderTarget(W, H, { ...o, type: T.FloatType });
    out = new T.WebGLRenderTarget(W, H, o);
    buf = new Uint8Array(W * H * 4);
  };
  const r2 = (i) => [(0.5 + i * 0.754877666) % 1, (0.5 + i * 0.569840291) % 1, (0.5 + i * 0.6180339887) % 1];
  function frame(f, n = 24) {
    size();
    R.setRenderTarget(acc);
    R.setClearColor(0, 0);
    R.clear();
    mA.uniforms.uK.value = 1 / n;
    S.out = fr;
    for (let j = 0; j < n; j++) {
      const [a, b, c] = r2(j + 1),
        t = (f + (n > 1 ? ((j + c) / n) * 0.5 : 0)) / FPS,
        i = pose(min(t, CUT[iOf(f) + 1] - 1e-4));
      cam.setViewOffset(W, H, a - 0.5, b - 0.5, W, H);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      if (n > 1) {
        const e = i === 6 ? 0.02 * hypot(cur.p.z - 6.27) : i === 1 || i === 2 ? 0.01 : i === 4 && S.nf > 0.9 ? 0.012 : 0.028,
          { r, u } = axes(cam.quaternion),
          g = Math.sqrt((j + 0.5) / n) * e,
          h = j * 2.39996;
        S.key.addScaledVector(r, cos(h) * g).addScaledVector(u, sin(h) * g);
      }
      U.uTime.value = S.t;
      {
        const b = heatT.image.data;
        if (i !== 6) heat.fill(0);
        for (let k = 0; k < heat.length; k++) b[k * 4] = heat[k] * 255;
        heatT.needsUpdate = true;
      }
      I.dt0();
      draw();
      mA.uniforms.tS.value = fr.texture;
      const ac = R.autoClear;
      R.autoClear = false;
      pass(mA, acc);
      R.autoClear = ac;
    }
    S.out = null;
    mO.uniforms.tS.value = acc.texture;
    mO.uniforms.uF.value = f;
    pass(mO, out);
    return out;
  }
  const iOf = (f) => {
    let i = 0;
    while (i < SHOT.length - 1 && f / FPS >= CUT[i + 1] - 1e-6) i++;
    return i;
  };
  const read = () => {
    R.readRenderTargetPixels(out, 0, 0, W, H, buf);
    return buf;
  };
  return {
    frame,
    read,
    pose,
    CUT,
    END,
    get size() {
      return [W, H];
    },
    async run(url) {
      // take orders from the server: render the frame it asks for and send the pixels back
      const gl = R.getContext(),
        x = gl.getExtension('WEBGL_debug_renderer_info'),
        who = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      let r = await fetch(`${url}/hello?gpu=${encodeURIComponent(who)}`);
      let next = await r.json();
      let send = Promise.resolve();
      while (next.f >= 0) {
        const t0 = performance.now();
        frame(next.f, next.n);
        const px = read().slice(),
          ms = Math.round(performance.now() - t0);
        await send;
        const f = next.f;
        send = fetch(`${url}/f?i=${f}&ms=${ms}`, { method: 'POST', body: px });
        next = await (await fetch(`${url}/next`)).json();
      }
      await send;
      await fetch(`${url}/done`);
    },
  };
}
