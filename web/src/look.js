// Look around: the film stops, the picture stays, and the view turns with your hand. The film's own renderer shot six faces from that spot; the pearl follows your eyes and lights whatever it passes.
// One folder per place: look.json has the camera, the stops of the pearl and the limits of the view; b/m are the faces, l/s the light from each stop, hue its colour, air the held note.
const { PI, sin, cos, min, max, abs, floor, hypot, exp, atan2 } = Math,
  TAU = 2 * PI,
  mix = (a, b, k) => a + (b - a) * k,
  cl = (x, a = 0, b = 1) => min(b, max(a, x)),
  sm = (x) => ((x = cl(x)), x * x * x * (x * (x * 6 - 15) + 10)),
  ease = (a, b, k, dt) => mix(b, a, exp(-k * dt));
// from (a, speed u) to (b, speed v) in T seconds, smooth at both ends
const glide = (a, u, b, v, T, t) => {
  const x = cl(t / T),
    d = b - a,
    p = u * T,
    q = v * T;
  return a + p * x + x * x * x * (10 * d - 6 * p - 4 * q + x * (-15 * d + 8 * p + 7 * q + x * (6 * d - 3 * p - 3 * q)));
};
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS = `#version 300 es
precision highp float;uniform samplerCube B,H,A0,A1,A2;uniform vec3 W,X,Y,Z,P;uniform vec2 C;uniform vec2 dim;uniform float F,K,bar,night,vig,ra,lamp,va;uniform int N;uniform vec4 sky;uniform vec2 sp;out vec4 o;
vec3 dec(vec3 e){e=pow(e,vec3(2.2));return e/max(1.-e,vec3(.004));}
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 film(vec3 x){x=max(x,0.);float l=dot(x,vec3(.2126,.7152,.0722));vec3 a=x*(2.35*x+.035)/(x*(2.20*x+.62)+.13);vec3 y=vec3(l*(2.35*l+.035)/(l*(2.20*l+.62)+.13));return mix(a,mix(y,a,.8),smoothstep(.6,3.,l));}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// The stars overhead: once you stop, each one slowly draws out from a point into a ring around the pole. sp is how far they have turned and how long the trails are
vec3 dome(vec3 d){vec3 a=sky.xyz,x=normalize(cross(a,vec3(0,1,0))),y=cross(x,a),c=vec3(0);float th=acos(clamp(dot(d,a),-1.,1.)),ph=atan(dot(d,y),dot(d,x))/6.2831853;
 for(int k=0;k<2;k++){float g=k==0?58.:131.,i=floor(th*g),f=fract(th*g)-.5,e=h2(vec2(i,3.+float(k)*7.)),n=ceil(1.5+sin(th)*(k==0?13.:30.)*(.4+.9*e)),u=(ph-sp.x+e)*n,j=mod(floor(u),n);u=fract(u);float r=h2(vec2(i*1.7+j,j+11.+float(k)));if(r<.25)continue;
  float w=(.10+.34*r*r*r)*(.5+.5*sp.y),v=w*w*.18,b=max(v,.5*g*g/(F*F)),q=n/(6.2831853*sin(th)+.1),L=mix(.003*q,.25+.7*h2(vec2(j,i)),sp.y),s=smoothstep(0.,.002*q+.5*L*sp.y,u)*smoothstep(L+.002*q,L,u);
  c+=mix(vec3(1.,.62,.24),vec3(.55,.75,1.),step(.86,h2(vec2(i,j))))*exp(-f*f/b)*sqrt(v/b)*s*(.08+1.9*r*r*r*r*r)*(k==0?1.:.5)*(1.+2.5*(1.-sp.y));}
 return c;}
void main(){vec2 q=gl_FragCoord.xy-C;float m=smoothstep(bar+1.,bar-1.-.06*(bar-K*.5),abs(q.y));if(m<=0.){o=vec4(0,0,0,1);return;}
 vec3 d=normalize(X*q.x+Y*q.y+Z*F);vec3 c=dec(texture(B,d).rgb);float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(c,mix(c,l*vec3(.55,.84,1.20),.40*smoothstep(.55,.06,l))*mix(dim.x,dim.y,smoothstep(.15,1.4,l)),max(night,va*smoothstep(.40,.62,d.y)));
 vec3 t=texture(H,d).rgb;float s=dot(W,vec3(dec(texture(A0,d).rrr).r,dec(texture(A1,d).rrr).r,dec(texture(A2,d).rrr).r));c+=t*t*4.*s*lamp;
 // The horizon: night deepens upwards, and the trails are mirrored in the lacquer as if in still water
 if(sky.w>0.&&d.y>-.5){float e=smoothstep(-.34,-.02,d.y),n=smoothstep(-.5,-.04,d.y),z=abs(d.y),b=dot(c,vec3(.3,.6,.1));vec3 v=mix(vec3(.0085,.0185,.050),vec3(.0016,.0036,.0125),smoothstep(0.,.6,z))*(1.-.35*smoothstep(.0,-.12,d.y));c=mix(c,v,d.y>0.?1.:e*smoothstep(.16,.05,b));c+=vec3(.022,.0135,.006)*exp(-z*z*90.)*(.35+.65*smoothstep(-.6,1.,dot(normalize(d.xz),normalize(P.xz))));
  c+=dome(vec3(d.x,z,d.z))*sky.w*(d.y>0.?smoothstep(0.,.05,z):n*n*.5*smoothstep(0.,.05,z)*smoothstep(.5,.12,b));}
 vec3 e=cross(d,P);float a=dot(d,P)>0.?length(e):9.,r=a/ra;c=mix(c,vec3(5.2,3.9,2.4),smoothstep(1.+1./(F*ra),1.-1./(F*ra),r));c+=vec3(1.,.70,.40)*(.055/(1.+r*r*.16)+.010/(1.+r*r*.012))*lamp;
 vec2 u=q/K;c*=1./pow(1.+dot(u,u)*vig,2.);c=pow(clamp(film(c),0.,1.),vec3(1./2.2));c+=(h(vec3(gl_FragCoord.xy,float(N)))+h(vec3(gl_FragCoord.xy+91.7,float(N)+3.))-1.)*.018*(1.-.6*dot(c,vec3(.3,.6,.1)));o=vec4(c*m,1.);}`;
const VM = `#version 300 es
precision highp float;uniform vec3 X,Y,Z,E,P;uniform vec2 C,S;uniform float F,T,D;out float a;
float h(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){float i=float(gl_VertexID);vec3 b=vec3(26.,15.,26.),p=vec3(h(i),h(i+.31),h(i+.67))*b+vec3(.33,.10+.06*h(i+.2),.21)*T*(.5+h(i+.5));p=mod(p-E,b)-.5*b;float z=dot(p,Z);if(z<1.2){gl_Position=vec4(2,2,2,1);return;}
 vec2 q=vec2(dot(p,X),dot(p,Y))*F/z+C;float s=.018*F/z*(.6+.8*h(i+.8));gl_Position=vec4(q/S*2.-1.,0.,1.);gl_PointSize=max(s,1.4*D);float w=pow(abs(sin(T*(.5+h(i+.9))+i)),6.);vec3 k=P-p;a=min(1.,s/(1.4*D))*(.10+.9*w)*smoothstep(1.2,3.,z)*smoothstep(13.,8.,length(p))*(.35+.65*smoothstep(-.2,.9,dot(normalize(p),normalize(P))));}`;
const FM = `#version 300 es
precision highp float;in float a;uniform float V;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vec3(1.,.72,.36)*(1.-r)*a*V,0.);}`;
export const LAP = 0.4; // how long the film and the still view move together while one dissolves into the other
export function looker(cv, root) {
  const small = min(screen.width, screen.height) < 700,
    st = {
      yaw: 0,
      pit: 0,
      vy: 0,
      vp: 0,
      zoom: 1,
      tz: 1,
      k: 0,
      to: 0,
      pa: 0,
      px: 0,
      py: 0,
      t: 0,
      tw: 0,
      touched: false,
      ty: 0,
      tp: 0,
      wy: 0,
      wp: 0,
      wz: 0,
      V: [0, 0, 0, 0],
      ro: 0,
      lz: 0,
    };
  let gl = null,
    J = null,
    prog,
    pm,
    tx = {},
    now = null,
    on = false,
    raf = 0,
    last = 0,
    rect = null,
    bye = null,
    drag = null,
    n = 0;
  const pts = new Map();
  let pinch = 0;
  const comp = (a, b) => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, a],
      [gl.FRAGMENT_SHADER, b],
    ]) {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      gl.attachShader(p, x);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const U = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
      const u = gl.getActiveUniform(p, i).name;
      U[u] = gl.getUniformLocation(p, u);
    }
    return { p, U };
  };
  const rest = () => new Promise((r) => setTimeout(r, 30)),
    raw = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  function cube(size, one) {
    const t = gl.createTexture(),
      m = one ? gl.R8 : gl.RGB8;
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, one === 0 ? 1 : floor(Math.log2(size)) + 1, m, size, size);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, one === 0 ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return {
      t,
      one,
      put(i, b) {
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
        gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, 0, 0, one ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, b);
        b.close();
      },
      done() {
        if (one === 0) return;
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
        gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
      },
    };
  }
  // one place in video memory at a time: heading for the next lets go of the last
  const got = new Map(),
    bad = new Map(),
    free = (g) => {
      g.stop.abort();
      got.delete(g.name);
      for (const t of [g.tx.b, g.tx.h, ...(g.tx.l || [])]) if (t) gl.deleteTexture(t.t);
      g.tx = {};
    };
  // when the next place is close by, its files are fetched ahead of time, so only decoding is left on arrival
  let hot = null;
  const warm = async (name) => {
    if (hot?.name === name || got.has(name)) return;
    const m = (hot = { name, f: new Map() }),
      dir = root + name + '/',
      get = (f) => {
        const p = fetch(dir + f).then((r) => {
          if (!r.ok) throw Error(f);
          return r.arrayBuffer();
        });
        p.catch(() => m.f.delete(f));
        m.f.set(f, p);
        return p;
      };
    try {
      const J = JSON.parse(new TextDecoder().decode(await get('look.json'))),
        q = [
          'hue.webp',
          'air.m4a',
          ...(J.word ? ['word.m4a'] : []),
          ...[0, 1, 2, 3, 4, 5].map((i) => (small ? 'm' : 'b') + i + '.webp'),
          ...J.p.map((_, i) => (small ? 's' : 'l') + i + '.webp'),
        ],
        one = async () => {
          while (q.length && hot === m) await get(q.shift());
        };
      await Promise.all([one(), one(), one()]);
    } catch {}
  };
  function load(name) {
    const old = got.get(name);
    if (old) return old.ready;
    if (performance.now() - (bad.get(name) ?? -1e9) < 8000) return Promise.reject(Error('too soon to try again'));
    for (const o of [...got.values()]) if (!(on && o === now)) free(o);
    const g = { name, tx: {}, ok: false, stop: new AbortController() },
      dir = root + name + '/',
      get = async (f) => {
        const h = hot?.name === name && hot.f.get(f);
        if (h) {
          const b = await h.catch(() => null);
          if (b) return new Response(b);
        }
        const r = await fetch(dir + f, { signal: g.stop.signal });
        if (!r.ok) throw Error(f + ' ' + r.status);
        return r;
      },
      live = () => {
        if (g.stop.signal.aborted) throw Error('no longer needed');
      };
    g.get = get;
    got.set(name, g);
    const strip = async (f, size, one) => {
      const im = await (await get(f)).blob();
      live();
      const c = cube(size, one);
      try {
        for (let i = 0; i < 6; i++) {
          const b = await createImageBitmap(im, i * size, 0, size, size, raw);
          live();
          c.put(i, b);
        }
        c.done();
      } catch (e) {
        gl.deleteTexture(c.t);
        throw e;
      }
      await rest();
      return c;
    };
    g.ready = (async () => {
      if (!gl) {
        gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
        if (!gl) throw Error('gl');
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        prog = comp(VS, FS);
        pm = comp(VM, FM);
      }
      g.J = await (await get('look.json')).json();
      live();
      if (g.J.word) {
        g.word = get('word.m4a').then((r) => r.arrayBuffer());
        g.word.catch(() => {});
      }
      const s = small ? 1536 : 2048,
        b = (g.tx.b = cube(s));
      await Promise.all(
        [0, 1, 2, 3, 4, 5].map(async (i) => {
          const m = await createImageBitmap(await (await get((small ? 'm' : 'b') + i + '.webp')).blob(), raw);
          live();
          b.put(i, m);
        }),
      );
      b.done();
      await rest();
      g.tx.h = await strip('hue.webp', 512);
      const l = (g.tx.l = []),
        q = g.J.p.map((_, i) => i),
        z = small ? 768 : 1024,
        one = async () => {
          while (q.length) {
            live();
            const i = q.pop();
            l[i] = await strip((small ? 's' : 'l') + i + '.webp', z, 1);
          }
        };
      await Promise.all([one(), one(), one()]);
      live();
      g.ok = true;
    })();
    g.ready.catch((e) => {
      if (!g.stop.signal.aborted) {
        console.warn('look around', name, e);
        bad.set(name, performance.now());
      }
      if (got.get(name) === g) free(g);
    });
    return g.ready;
  }
  // the score of this passage stretched into one held note, underneath while the film is stopped
  let ac = null,
    av = null,
    src = null,
    quiet = false,
    wv = null,
    said = null,
    ling = 0;
  const hush = (v) => {
    quiet = v;
    if (!av) return;
    const t = ac.currentTime,
      up = on && st.to && !quiet;
    av.gain.cancelScheduledValues(t);
    av.gain.setTargetAtTime(up ? 0.9 : 0, up || quiet ? t : max(t, ling), up ? 0.7 : ling > t ? 0.8 : 0.3);
    wv.gain.setTargetAtTime(quiet ? 0 : 1, t, 0.05);
  };
  // Stopped halfway through a line of narration: the film pauses, the line is spoken to its end
  const speak = async (name, at) => {
      const g = got.get(name);
      if (!g || !ac) return;
      try {
        const b = await ac.decodeAudioData(await (await g.word).slice(0));
        const s = ac.createBufferSource();
        s.buffer = b;
        s.connect(wv);
        hushWord();
        said = s;
        wv.gain.setValueAtTime(quiet ? 0 : 1, ac.currentTime);
        if (at < b.duration) s.start(0, max(0, at));
      } catch {}
    },
    hushWord = () => {
      try {
        said?.stop();
      } catch {}
      said = null;
    };
  const air = async (g) => {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    if (ac) ac.resume();
    else {
      ac = new A();
      av = ac.createGain();
      av.gain.value = 0;
      av.connect(ac.destination);
      wv = ac.createGain();
      wv.connect(ac.destination);
    }
    hush(quiet);
    if (src?.g === g) return;
    try {
      src?.s?.stop();
    } catch {}
    const me = (src = { g });
    try {
      const b = await ac.decodeAudioData(await (await g.get('air.m4a')).arrayBuffer());
      if (src !== me) return;
      const s = (me.s = ac.createBufferSource());
      s.buffer = b;
      s.loop = true;
      s.loopStart = 0.25;
      s.loopEnd = b.duration - 0.25;
      s.connect(av);
      s.start(0, 0.25);
      hush(quiet);
    } catch {
      if (src === me) src = null;
    }
  };
  // the pearl: glides between its stops in a ring around you, coming in from where it was in the film
  const N = () => J.p.length - 1,
    ring = (a) => {
      const n = N(),
        u = ((((a / TAU) * n) % n) + n) % n,
        i = floor(u) % n,
        j = (i + 1) % n,
        f = u - floor(u),
        A = J.p[i],
        B = J.p[j],
        r = mix(hypot(A[0], A[1]), hypot(B[0], B[1]), f),
        z = mix(A[2], B[2], f * f * (3 - 2 * f));
      return { p: [r * sin(a), z, r * cos(a)], i, j, f };
    };
  function frame(ms) {
    if (!on) return;
    raf = requestAnimationFrame(frame);
    const dt = min(0.05, (ms - last) / 1000 || 0.016);
    last = ms;
    st.t += dt;
    st.k = cl(st.k + (st.to ? dt / 3.2 : (-dt / st.back.T) * st.back.k));
    const D = min(devicePixelRatio || 1, small ? 2 : 1.75),
      w = innerWidth,
      h = innerHeight,
      wd = Math.round(w * D),
      hd = Math.round(h * D);
    if (cv.width !== wd || cv.height !== hd) {
      cv.width = wd;
      cv.height = hd;
    }
    const R = rect(),
      open = sm(st.k * 1.15),
      night = sm(st.k * 1.1 - 0.1),
      fly = sm(st.k),
      tall = w < h;
    // The film never brakes: the camera comes in at the film's own speed and drifts to rest; going back it sets off first, and is up to speed on the frame they share
    const V = st.V,
      y0 = st.yaw,
      p0 = st.pit,
      z0 = st.lz;
    if (st.to) {
      const D = 2.2,
        f = (t) => (D / 3) * (1 - (1 - min(t, D) / D) ** 3),
        d = f(st.t) - f(st.t - dt);
      st.ty += V[0] * d;
      st.yaw += V[0] * d;
      st.tp += V[1] * d;
      st.pit += V[1] * d;
      st.lz += V[3] * d;
      st.ro = glide(0, V[2], 0, 0, 3, st.t);
      if (!drag) {
        st.ty += st.vy * dt;
        st.tp += st.vp * dt;
        const f = exp(-1.5 * dt);
        st.vy *= f;
        st.vp *= f;
        if (!st.touched && st.t > 3) st.ty += 0.055 * sm((st.t - 3) / 3) * dt;
      }
      st.tp = cl(st.tp, J.lim[0] - J.tilt, J.lim[1] - J.tilt);
      const c = 9 * sm(st.t / 1.1);
      /* the hand takes over gradually in the first half second, so the dissolve shows no double image */ st.yaw = ease(st.yaw, st.ty, c, dt);
      st.pit = ease(st.pit, st.tp, c, dt);
      st.zoom = ease(st.zoom, st.tz, 4, dt);
      st.wy = (st.yaw - y0) / dt;
      st.wp = (st.pit - p0) / dt;
      st.wz = (st.lz - z0) / dt;
    } else {
      const b = st.back;
      b.t += dt;
      const q = (a, u, e, v) => glide(a, u, e, v, b.T, b.t);
      st.yaw = q(b.yaw, b.wy, b.home, V[0]);
      st.pit = q(b.pit, b.wp, 0, V[1]);
      st.ro = q(b.ro, 0, 0, V[2]);
      st.lz = q(b.lz, b.wz, 0, V[3]);
      if (bye && b.T - b.t <= LAP) {
        const f = bye;
        bye = null;
        cv.classList.remove('in');
        f();
      }
      if (b.t >= b.T) return gone();
    }
    const roll = J.roll * (1 - open) + st.ro,
      y = st.yaw,
      p = mix(J.pitch, J.tilt, open) + st.pit,
      cy = cos(y),
      sy = sin(y),
      cp = cos(p),
      sp = sin(p),
      Z = [sy * cp, sp, cy * cp],
      X0 = [cy, 0, -sy],
      Y0 = [-sy * sp, cp, -cy * sp],
      cr = cos(roll),
      sr = sin(roll),
      X = X0.map((v, i) => v * cr + Y0[i] * sr),
      Y = Y0.map((v, i) => v * cr - X0[i] * sr);
    const K = R.k * D,
      F = K * J.fl * mix(1, st.zoom * (tall ? 1.18 : 1), open) * exp(st.lz),
      C = [R.x * D, (h - mix(R.y, h / 2, open)) * D];
    const aim = y + (drag || small ? 0 : st.px * 0.42);
    st.pa = ease(st.pa, aim, 1.7, dt);
    const g = ring(st.pa),
      H = J.p[N()],
      hp = [H[0], H[2], H[1]],
      u = J.u,
      bob = [0.5 * u * sin(st.t * 0.5), 0.55 * u * sin(st.t * 0.83), 0.5 * u * cos(st.t * 0.41)],
      P = hp.map((v, i) => mix(v, g.p[i], fly) + bob[i] * fly),
      L = hypot(...P),
      Pn = P.map((v) => v / L);
    st.P = P;
    const { U } = prog;
    gl.viewport(0, 0, wd, hd);
    gl.disable(gl.BLEND);
    gl.useProgram(prog.p);
    const bind = (k, t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t.t);
      gl.uniform1i(U[k], i);
    };
    bind('B', tx.b, 0);
    bind('H', tx.h, 1);
    bind('A0', tx.l[g.i], 2);
    bind('A1', tx.l[g.j], 3);
    bind('A2', tx.l[N()], 4);
    gl.uniform3f(U.W, (1 - g.f) * fly, g.f * fly, 1 - fly);
    gl.uniform3fv(U.X, X);
    gl.uniform3fv(U.Y, Y);
    gl.uniform3fv(U.Z, Z);
    gl.uniform3fv(U.P, Pn);
    gl.uniform2f(U.C, ...C);
    gl.uniform1f(U.F, F);
    gl.uniform1f(U.K, K);
    gl.uniform1f(U.bar, mix((R.h * D) / 2, max(C[1], hd - C[1]) * 1.12 + 4, open));
    gl.uniform1f(U.night, night);
    gl.uniform1f(U.vig, mix(0.22, 0.16, open));
    gl.uniform2fv(U.dim, J.dim);
    gl.uniform4fv(U.sky, J.sky || [0, 1, 0, 0]);
    gl.uniform1f(U.va, J.vault || 0); // where the chart hangs overhead, the sky stays as dark as at night
    gl.uniform2f(U.sp, 0.0022 * st.t, 0.9 * sm((st.t - 0.8) / 11));
    gl.uniform1f(U.ra, max(1e-6, mix(J.orb, J.orb2, fly) / L));
    gl.uniform1f(U.lamp, mix(1, 1.25, night) * (1 + 0.03 * sin(st.t * 2.1) + 0.02 * sin(st.t * 5.3)));
    gl.uniform1i(U.N, (n++ >> 1) & 1023);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (fly > 0.01) {
      const U = pm.U;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(pm.p);
      gl.uniform3fv(U.X, X);
      gl.uniform3fv(U.Y, Y);
      gl.uniform3fv(U.Z, Z);
      gl.uniform3f(U.E, 0.25 * sin(st.t * 0.3), 0.2 * sin(st.t * 0.37), 0);
      gl.uniform3fv(
        U.P,
        P.map((v) => v / u),
      );
      gl.uniform2f(U.C, ...C);
      gl.uniform2f(U.S, wd, hd);
      gl.uniform1f(U.F, F);
      gl.uniform1f(U.T, st.t);
      gl.uniform1f(U.D, D);
      gl.uniform1f(U.V, 0.75 * fly);
      gl.drawArrays(gl.POINTS, 0, 150);
    }
  }
  const gone = () => {
    on = false;
    cancelAnimationFrame(raf);
    cv.classList.remove('in');
    hush(quiet);
    setTimeout(() => on || ac?.suspend(), 1500 + max(0, ling - (ac?.currentTime || 0)) * 1000 + (ling ? 2500 : 0));
    const f = bye;
    bye = null;
    f?.();
  };
  const sp = () => 1 / (rect().k * J.fl * st.zoom),
    first = () => {
      if (!st.touched) {
        st.touched = true;
        cv.dispatchEvent(new Event('touched'));
      }
    };
  function down(e) {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
    drag = { x: e.clientX, y: e.clientY, t: performance.now() };
    st.vy = st.vp = 0;
    if (pts.size > 1) {
      const [a, b] = [...pts.values()];
      pinch = hypot(a[0] - b[0], a[1] - b[1]) / st.tz;
    }
  }
  function move(e) {
    st.px = (e.clientX / innerWidth) * 2 - 1;
    st.py = 1 - (e.clientY / innerHeight) * 2;
    if (!drag || !pts.has(e.pointerId) || !st.to) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1) {
      const [a, b] = [...pts.values()];
      st.tz = cl(hypot(a[0] - b[0], a[1] - b[1]) / pinch, 0.75, 2);
      return first();
    }
    const now = performance.now(),
      dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      dt = max(0.008, (now - drag.t) / 1000),
      k = sp();
    if (dx || dy) first();
    st.ty -= dx * k;
    st.tp += dy * k;
    const f = cl(dt * 12);
    st.vy = mix(st.vy, (-dx * k) / dt, f);
    st.vp = mix(st.vp, (dy * k) / dt, f);
    drag = { x: e.clientX, y: e.clientY, t: now };
  }
  function up(e) {
    pts.delete(e.pointerId);
    if (!pts.size && drag) {
      if (performance.now() - drag.t > 90) st.vy = st.vp = 0;
      st.vy = cl(st.vy, -2.5, 2.5);
      st.vp = cl(st.vp, -1.5, 1.5);
      drag = null;
    }
  }
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      st.tz = cl(st.tz * exp(-e.deltaY * 0.0012), 0.75, 2);
    },
    { passive: false },
  );
  return {
    load,
    st,
    ok: (n) => !!got.get(n)?.ok,
    get on() {
      return on;
    },
    get out() {
      return on && !st.to;
    },
    down,
    move,
    speak,
    word: (n) => got.get(n)?.J?.word,
    enter(name, r, V = [0, 0, 0, 0], late) {
      ling = 0;
      now = got.get(name);
      J = now.J;
      tx = now.tx;
      rect = r;
      Object.assign(st, {
        yaw: 0,
        pit: 0,
        vy: 0,
        vp: 0,
        zoom: 1,
        tz: 1,
        k: 0,
        to: 1,
        pa: 0.12,
        t: 0,
        touched: false,
        ty: 0,
        tp: 0,
        wy: 0,
        wp: 0,
        wz: 0,
        V,
        ro: 0,
        lz: 0,
      });
      cv.classList.toggle('late', !!late);
      on = true;
      last = performance.now();
      cv.classList.add('in');
      air(now);
      raf = requestAnimationFrame(frame);
    },
    hush,
    leave(f, tail = 0) {
      if (!on) return;
      bye = f || bye;
      if (!st.to) return;
      st.to = 0;
      drag = null;
      pts.clear();
      const home = Math.round((st.yaw + cl(st.yaw, -0.5, 0.5)) / TAU) * TAU;
      /* past the halfway point, finish the turn */ st.back = {
        t: 0,
        T: cl(2.5 + 0.45 * hypot(st.yaw - home, st.pit), 2.6, 3.8),
        yaw: st.yaw,
        home,
        pit: st.pit,
        wy: st.wy,
        wp: st.wp,
        wz: st.wz,
        ro: st.ro,
        lz: st.lz,
        k: max(st.k, 0.01),
      };
      ling = tail ? (ac?.currentTime || 0) + st.back.T - LAP + tail : 0;
      /* the line was spoken already and the film comes back silent, so the held note carries on a little */ hush(quiet);
    },
    stop() {
      bye = null;
      ling = 0;
      hushWord();
      if (on) gone();
    },
    turn(a, b) {
      first();
      st.vy = cl(st.vy + a, -2, 2);
      st.vp = cl(st.vp + b, -1.2, 1.2);
    },
  };
}
