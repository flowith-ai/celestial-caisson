// Look around: the film stops, the picture stays, and the view turns with your hand. The film's own renderer shot six faces from that spot; the pearl follows your eyes and lights whatever it passes.
// One folder per place: look.json has the camera, the stops of the pearl and the limits of the view; b/m are the faces, l/s the light from each stop, hue its colour, air the held note.
const { PI, sin, cos, min, max, abs, floor, hypot, exp, atan2 } = Math,
  TAU = 2 * PI,
  mix = (a, b, k) => a + (b - a) * k,
  cl = (x, a = 0, b = 1) => min(b, max(a, x)),
  sm = (x) => ((x = cl(x)), x * x * x * (x * (x * 6 - 15) + 10)),
  ease = (a, b, k, dt) => mix(b, a, exp(-k * dt));
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS = `#version 300 es
precision highp float;uniform samplerCube B,H,A0,A1,A2;uniform vec3 W,X,Y,Z,P;uniform vec2 C;uniform vec2 dim;uniform float F,K,bar,night,vig,ra,lamp;uniform int N;out vec4 o;
vec3 dec(vec3 e){e=pow(e,vec3(2.2));return e/max(1.-e,vec3(.004));}
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 film(vec3 x){x=max(x,0.);float l=dot(x,vec3(.2126,.7152,.0722));vec3 a=x*(2.35*x+.035)/(x*(2.20*x+.62)+.13);vec3 y=vec3(l*(2.35*l+.035)/(l*(2.20*l+.62)+.13));return mix(a,mix(y,a,.8),smoothstep(.6,3.,l));}
void main(){vec2 q=gl_FragCoord.xy-C;float m=smoothstep(bar+1.,bar-1.-.06*(bar-K*.5),abs(q.y));if(m<=0.){o=vec4(0,0,0,1);return;}
 vec3 d=normalize(X*q.x+Y*q.y+Z*F);vec3 c=dec(texture(B,d).rgb);float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(c,mix(c,l*vec3(.55,.84,1.20),.40*smoothstep(.55,.06,l))*mix(dim.x,dim.y,smoothstep(.15,1.4,l)),night);
 vec3 t=texture(H,d).rgb;float s=dot(W,vec3(dec(texture(A0,d).rrr).r,dec(texture(A1,d).rrr).r,dec(texture(A2,d).rrr).r));c+=t*t*4.*s*lamp;
 vec3 e=cross(d,P);float a=dot(d,P)>0.?length(e):9.,r=a/ra;c=mix(c,vec3(5.2,3.9,2.4),smoothstep(1.+1./(F*ra),1.-1./(F*ra),r));c+=vec3(1.,.70,.40)*(.055/(1.+r*r*.16)+.010/(1.+r*r*.012))*lamp;
 vec2 u=q/K;c*=1./pow(1.+dot(u,u)*vig,2.);c=pow(clamp(film(c),0.,1.),vec3(1./2.2));c+=(h(vec3(gl_FragCoord.xy,float(N)))+h(vec3(gl_FragCoord.xy+91.7,float(N)+3.))-1.)*.018*(1.-.6*dot(c,vec3(.3,.6,.1)));o=vec4(c*m,1.);}`;
const VM = `#version 300 es
precision highp float;uniform vec3 X,Y,Z,E,P;uniform vec2 C,S;uniform float F,T,D;out float a;
float h(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){float i=float(gl_VertexID);vec3 b=vec3(26.,15.,26.),p=vec3(h(i),h(i+.31),h(i+.67))*b+vec3(.33,.10+.06*h(i+.2),.21)*T*(.5+h(i+.5));p=mod(p-E,b)-.5*b;float z=dot(p,Z);if(z<1.2){gl_Position=vec4(2,2,2,1);return;}
 vec2 q=vec2(dot(p,X),dot(p,Y))*F/z+C;float s=.018*F/z*(.6+.8*h(i+.8));gl_Position=vec4(q/S*2.-1.,0.,1.);gl_PointSize=max(s,1.4*D);float w=pow(abs(sin(T*(.5+h(i+.9))+i)),6.);vec3 k=P-p;a=min(1.,s/(1.4*D))*(.10+.9*w)*smoothstep(1.2,3.,z)*smoothstep(13.,8.,length(p))*(.35+.65*smoothstep(-.2,.9,dot(normalize(p),normalize(P))));}`;
const FM = `#version 300 es
precision highp float;in float a;uniform float V;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vec3(1.,.72,.36)*(1.-r)*a*V,0.);}`;
export function looker(cv, root) {
  const small = min(screen.width, screen.height) < 700,
    st = { yaw: 0, pit: 0, vy: 0, vp: 0, zoom: 1, tz: 1, k: 0, to: 0, pa: 0, px: 0, py: 0, t: 0, tw: 0, touched: false };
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
  function load(name) {
    const old = got.get(name);
    if (old) return old.ready;
    if (performance.now() - (bad.get(name) ?? -1e9) < 8000) return Promise.reject(Error('too soon to try again'));
    for (const o of [...got.values()]) if (!(on && o === now)) free(o);
    const g = { name, tx: {}, ok: false, stop: new AbortController() },
      dir = root + name + '/',
      get = async (f) => {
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
    quiet = false;
  const hush = (v) => {
    quiet = v;
    if (av) av.gain.setTargetAtTime(on && st.to && !quiet ? 0.9 : 0, ac.currentTime, on && st.to ? 0.7 : 0.3);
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
    st.k = cl(st.k + (st.to ? dt / 2.4 : -dt / 1.5));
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
    if (st.to) {
      if (!drag) {
        st.yaw += st.vy * dt;
        st.pit += st.vp * dt;
        const f = exp(-2.6 * dt);
        st.vy *= f;
        st.vp *= f;
        if (!st.touched && st.t > 2.2) st.yaw += 0.055 * sm((st.t - 2.2) / 3) * dt;
      }
      st.pit = cl(st.pit, J.lim[0] - J.tilt, J.lim[1] - J.tilt);
    } else {
      const b = st.back,
        k = sm(1 - st.k / b.k);
      st.yaw = mix(b.yaw, b.home, k);
      st.pit = mix(b.pit, 0, k);
      st.tz = 1;
      if (st.k <= 0) return gone();
    }
    st.zoom = ease(st.zoom, st.tz, 8, dt);
    const roll = J.roll * (1 - open),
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
      F = K * J.fl * mix(1, st.zoom * (tall ? 1.18 : 1), open),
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
    setTimeout(() => on || ac?.suspend(), 1500);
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
    st.yaw -= dx * k;
    st.pit += dy * k;
    const f = cl(dt * 18);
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
    enter(name, r) {
      now = got.get(name);
      J = now.J;
      tx = now.tx;
      rect = r;
      Object.assign(st, { yaw: 0, pit: 0, vy: 0, vp: 0, zoom: 1, tz: 1, k: 0, to: 1, pa: 0.12, t: 0, touched: false });
      on = true;
      last = performance.now();
      cv.classList.add('in');
      air(now);
      raf = requestAnimationFrame(frame);
    },
    hush,
    leave(f) {
      if (!on) return;
      bye = f || bye;
      if (!st.to) return;
      st.to = 0;
      hush(quiet);
      drag = null;
      pts.clear();
      st.back = { yaw: st.yaw, home: Math.round(st.yaw / TAU) * TAU, pit: st.pit, k: max(st.k, 0.01) };
    },
    stop() {
      bye = null;
      if (on) gone();
    },
    turn(a, b) {
      first();
      st.vy = cl(st.vy + a, -2, 2);
      st.vp = cl(st.vp + b, -1.2, 1.2);
    },
  };
}
