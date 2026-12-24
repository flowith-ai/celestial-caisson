// The dome: the 1,400-odd stars of the chart at the crown, spread overhead at their true degrees.
// Stars are small gilded domes that trail an arc along their circle of declination when the sky turns; asterisms are strokes of gold, redrawn from the start when a hand passes.
import * as T from 'three';
const { sin, cos, PI, hypot, atan2, max, min, exp } = Math,
  TAU = PI * 2;
const VS = `uniform mat3 uSkyM; uniform sampler2D tHeat2; uniform float uTrail, uPxA, uTurn; vec3 dirOf(float az, float co){ return vec3(sin(co)*cos(az), sin(co)*sin(az), cos(co)); }`;
export const BACK = `precision highp float; in vec2 vUv; out vec4 o; uniform vec4 uPj; uniform mat3 uCb, uSkyM; uniform vec3 uHand; uniform float uW, uTime, uNight; uniform sampler2D tMisc, tGrain;
float line(float x, float w){ float a = fwidth(x); return (1. - smoothstep(w, w + a*1.3, abs(x)))*min(1., w/a + .35); }
void main(){ vec3 d = normalize(uCb*vec3((vUv*2. - 1.)*uPj.xy, -1.)), s = transpose(uSkyM)*d; float co = acos(clamp(s.z, -1., 1.)), az = atan(s.y, s.x); vec2 q = vec2(cos(az), sin(az))*co;
  vec3 m = texture(tMisc, q*.42).rgb, b = texture(tMisc, q*.10 + .37).rgb; vec2 g = texture(tGrain, q*.55).rg*2. - 1.;
  float near = exp(-(1. - dot(d, uHand))*7.), up = smoothstep(-.30, .55, d.z); vec3 c = mix(vec3(.0022,.0066,.0230), vec3(.0042,.0165,.0400), b.b)*(.62 + .76*m.b)*(.70 + .60*b.g); // azurite, unevenly laid
  c *= (.30 + .9*up)*(.52 + 1.35*near)*(1. + (g.x*.7 + g.y*.5)*.28*near); c += vec3(.020,.010,.0035)*exp(-max(d.z + .05, 0.)*7.)*1.4;
  float ln = 0.; for (int i = 0; i < 3; i++) ln += line(co - (i == 0 ? .6109 : i == 1 ? 1.5708 : 2.5307), .0009)*(i == 1 ? 1. : .8); // inner circle, equator, outer circle
  c += vec3(1.,.62,.25)*ln*(.05 + .30*near)*(.5 + .8*m.r)*up*uNight; { vec2 g2 = q*46., id = floor(g2), f = fract(g2) - .5; vec3 h = fract(sin(vec3(dot(id, vec2(127.1,311.7)), dot(id, vec2(269.5,183.3)), dot(id, vec2(419.2,371.9))))*43758.5453); float r = length(f - (h.xy - .5)*.7)/(.035 + .05*h.z*h.z), px = fwidth(g2.x)*14.; c += vec3(1.,.62,.24)*step(.62, h.z)*smoothstep(1. + px, 1. - px*.5, r)*(.035 + .55*near*near)*(.4 + .6*sin(uTime*.7 + h.x*40.)*sin(uTime*.45 + h.y*30.))*up*uNight; } // scattered gold
  o = vec4(c*uW, uW); }`;
export class Dome {
  constructor(data, U, HM) {
    const { s, l, n, k, r } = data;
    this.names = n;
    this.n = n.length;
    this.scene = new T.Scene();
    this.M = new T.Matrix3();
    this.dir = s.map(([x, y]) => {
      const c = (hypot(x, y) / k / 180) * PI,
        a = atan2(y + x, y - x);
      return [a, c];
    }); // chart coordinates -> a direction in the well
    this.v = this.dir.map(([a, c]) => new T.Vector3(sin(c) * cos(a), sin(c) * sin(a), cos(c)));
    this.ast = s.map((q) => q[3]);
    this.heat = new Float32Array(this.n);
    this.prog = new Float32Array(this.n);
    this.tex = new T.DataTexture(new Uint8Array(512 * 4), 512, 1);
    this.tex.needsUpdate = true;
    this.cen = n.map(() => new T.Vector3());
    this.v.forEach((v, i) => this.cen[this.ast[i]]?.add(v));
    this.cen.forEach((v) => v.normalize());
    const u = (this.u = {
      ...U,
      uSkyM: { value: this.M },
      tHeat2: { value: this.tex },
      uTrail: { value: 0 },
      uTurn: { value: 1 },
      uPxA: { value: 0.001 },
      uW: { value: 1 },
      uHand: { value: new T.Vector3(0, 0, 1) },
      uNight: { value: 1 },
    });
    // a star: a strip of arc with round ends
    {
      const SEG = 14,
        p = [],
        a = [],
        I = [];
      s.forEach(([, , mag, as], i) => {
        const [az, co] = this.dir[i],
          o = p.length / 3,
          size = 0.0044 * Math.pow(0.76, mag) + 0.0011;
        for (let j = 0; j <= SEG; j++)
          for (const e of [-1, 1]) {
            p.push(j / SEG, e, size);
            a.push(az, co, as, mag);
          }
        for (let j = 0; j < SEG; j++) {
          const x = o + j * 2;
          I.push(x, x + 1, x + 2, x + 2, x + 1, x + 3);
        }
      });
      this.stars = this.mesh(
        p,
        a,
        I,
        `in vec4 aS; out vec3 vQ; out float vH, vM, vB; ${VS}
void main(){ float R = max(position.z, uPxA*1.15), sc = max(sin(aS.y), .02), tl = uTrail*sc, L = tl + 2.*R, x = position.x*L - R, az = aS.x + uTurn*x/sc; vec3 d = uSkyM*dirOf(az, aS.y), t = normalize(uSkyM*vec3(-sin(az), cos(az), 0.)), w = normalize(cross(d, t)); vQ = vec3(x < 0. ? x/R : x > tl ? (x - tl)/R : 0., position.y, tl > 0. ? clamp(x/tl, 0., 1.) : 0.); vM = aS.w; vB = position.z/R; vB *= vB*smoothstep(-.10, .06, d.z); vH = texelFetch(tHeat2, ivec2(int(aS.z + .5), 0), 0).r; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(d + w*R*position.y)*20., 1.); }`,
        `precision highp float; in vec3 vQ; in float vH, vM, vB; out vec4 o; uniform float uW, uTime, uTrail, uNight; void main(){ float r = length(vQ.xy); if (r > 1.) discard; vec3 N = vec3(vQ.xy, sqrt(max(0., 1. - r*r))); float tw = .86 + .14*sin(uTime*(1.1 + fract(vM*7.3)*2.) + vM*91.), g = .35 + .65*pow(max(dot(N, normalize(vec3(-.35,.45,.8))), 0.), 2.), a = smoothstep(1., .72, r)*min(1., vB*1.4), tail = mix(1., pow(clamp(1. - vQ.z, 0., 1.), 1.5), step(.002, uTrail)); vec3 c = mix(vec3(1.,.66,.27), vec3(1.,.86,.62), smoothstep(2.5, .0, vM)); o = vec4(c*g*tw*(2.6*exp2(-vM*.30) + 5.5*vH)*tail*uNight*uW*a, a*uW*tail); }`,
        u,
        'aS',
      );
    }
    // asterism lines: finely divided, each knowing how far it has been drawn
    {
      const p = [],
        a = [],
        b = [],
        I = [];
      for (const [as, ids] of l) {
        const seg = ids.slice(1).map((t, i) => [this.v[ids[i]], this.v[t], this.v[ids[i]].angleTo(this.v[t])]),
          tot = seg.reduce((x, g) => x + g[2], 0) || 1;
        let acc = 0;
        for (const [A, B, L] of seg) {
          const m = max(1, Math.ceil(L / 0.09)),
            o = p.length / 3,
            cut = min(0.012, L * 0.22) / (L || 1);
          for (let j = 0; j <= m; j++) {
            const t = cut + ((1 - 2 * cut) * j) / m,
              P = A.clone().lerp(B, t).normalize(),
              D = B.clone().sub(A).normalize();
            for (const e of [-1, 1]) {
              p.push(P.x, P.y, P.z);
              a.push(D.x, D.y, D.z, e);
              b.push(as, (acc + L * t) / tot);
            }
          }
          for (let j = 0; j < m; j++) {
            const x = o + j * 2;
            I.push(x, x + 1, x + 2, x + 2, x + 1, x + 3);
          }
          acc += L;
        }
      }
      this.lines = this.mesh(
        p,
        a,
        I,
        `in vec4 aL; in vec2 aT; out float vE, vH, vC; ${VS}
void main(){ vec4 h = texelFetch(tHeat2, ivec2(int(aT.x + .5), 0), 0); float on = h.r*smoothstep(0., .06, h.g*1.06 - aT.y); vec3 d = uSkyM*position, t = uSkyM*aL.xyz; float w = .00062 + .0009*on, W = max(w, uPxA*.9); vC = w/W*smoothstep(-.10, .06, d.z); vec3 s = normalize(cross(d, t))*aL.w*W; vE = aL.w; vH = on; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(d + s)*20., 1.); }`,
        `precision highp float; in float vE, vH, vC; out vec4 o; uniform float uW, uTrail, uNight; void main(){ float a = (1. - vE*vE)*vC*uNight; vec3 c = vec3(1.,.60,.22)*(.24*exp(-uTrail*14.) + 3.2*vH); o = vec4(c*a*uW, a*uW*(.3 + .7*vH)*exp(-uTrail*10.)); }`,
        u,
        'aL',
        b,
      );
    }
    this.lines.renderOrder = 1;
    this.stars.renderOrder = 2;
  }
  mesh(p, a, I, vs, fs, u, name, b) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
    g.setAttribute(name, new T.BufferAttribute(new Float32Array(a), 4));
    b && g.setAttribute('aT', new T.BufferAttribute(new Float32Array(b), 2));
    g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1));
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: vs,
        fragmentShader: fs,
        uniforms: u,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        premultipliedAlpha: true,
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }
  // d: the direction of the finger in the dome's own frame; returns the asterism it has just touched
  touch(d, reach = 0.075) {
    let b = -1,
      m = Math.cos(reach);
    this.v.forEach((v, i) => {
      const c = v.dot(d);
      if (c > m) {
        m = c;
        b = i;
      }
    });
    if (b < 0) return -1;
    const a = this.ast[b];
    if (a < 0) return -1;
    const fresh = this.heat[a] < 0.25;
    if (fresh) this.prog[a] = 0;
    this.heat[a] = 1;
    this.held = a;
    return fresh ? a : -1;
  }
  step(dt) {
    const D = this.tex.image.data;
    for (let i = 0; i < this.n; i++) {
      if (this.held !== i) this.heat[i] *= exp(-dt / 2.4);
      this.prog[i] = min(1, this.prog[i] + dt * 1.5);
      D[i * 4] = this.heat[i] * 255;
      D[i * 4 + 1] = this.prog[i] * 255;
    }
    this.held = -1;
    this.tex.needsUpdate = true;
  }
}
