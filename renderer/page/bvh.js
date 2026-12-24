// Triangle intersection: one bounding volume tree per part, one more over the whole building; stored in textures, walked in the shader. Reading, building and uploading all live here.
import { gl } from './gl.js';
const W = 4096,
  f3 = Math.fround;
function build(B, n, leaf, out, put) {
  // B: six numbers per box; out: nodes of sixteen numbers; put(order) stores a leaf and returns where it starts
  const C = new Float32Array(n * 3),
    id = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    id[i] = i;
    for (let a = 0; a < 3; a++) C[i * 3 + a] = (B[i * 6 + a] + B[i * 6 + 3 + a]) * 0.5;
  }
  const NB = 14,
    bn = new Int32Array(NB),
    bb = new Float32Array(NB * 6),
    R = new Float32Array(NB),
    root = out.n++,
    bounds = (a, b, o) => {
      let x0 = 1e30,
        y0 = 1e30,
        z0 = 1e30,
        x1 = -1e30,
        y1 = -1e30,
        z1 = -1e30;
      for (let i = a; i < b; i++) {
        const j = id[i] * 6;
        if (B[j] < x0) x0 = B[j];
        if (B[j + 1] < y0) y0 = B[j + 1];
        if (B[j + 2] < z0) z0 = B[j + 2];
        if (B[j + 3] > x1) x1 = B[j + 3];
        if (B[j + 4] > y1) y1 = B[j + 4];
        if (B[j + 5] > z1) z1 = B[j + 5];
      }
      o[0] = x0;
      o[1] = y0;
      o[2] = z0;
      o[3] = x1;
      o[4] = y1;
      o[5] = z1;
      return o;
    };
  const area = (o, k) => {
      const x = o[k + 3] - o[k],
        y = o[k + 4] - o[k + 1],
        z = o[k + 5] - o[k + 2];
      return x < 0 ? 0 : x * y + y * z + z * x;
    },
    g = new Float32Array(6),
    acc = new Float32Array(6);
  const split = (a, b) => {
    const cnt = b - a;
    let best = 1e30,
      ax = -1,
      at = 0,
      lo0 = 0,
      k0 = 0;
    for (let x = 0; x < 3; x++) {
      let lo = 1e30,
        hi = -1e30;
      for (let i = a; i < b; i++) {
        const c = C[id[i] * 3 + x];
        if (c < lo) lo = c;
        if (c > hi) hi = c;
      }
      if (!(hi - lo > 1e-9)) continue;
      const k = (NB * 0.9999) / (hi - lo);
      bn.fill(0);
      for (let q = 0; q < NB * 6; q += 6) {
        bb[q] = bb[q + 1] = bb[q + 2] = 1e30;
        bb[q + 3] = bb[q + 4] = bb[q + 5] = -1e30;
      }
      for (let i = a; i < b; i++) {
        const t = id[i],
          q = ((C[t * 3 + x] - lo) * k) | 0,
          o = q * 6,
          j = t * 6;
        bn[q]++;
        if (B[j] < bb[o]) bb[o] = B[j];
        if (B[j + 1] < bb[o + 1]) bb[o + 1] = B[j + 1];
        if (B[j + 2] < bb[o + 2]) bb[o + 2] = B[j + 2];
        if (B[j + 3] > bb[o + 3]) bb[o + 3] = B[j + 3];
        if (B[j + 4] > bb[o + 4]) bb[o + 4] = B[j + 4];
        if (B[j + 5] > bb[o + 5]) bb[o + 5] = B[j + 5];
      }
      const grow = (o) => {
          for (let c = 0; c < 3; c++) {
            if (bb[o + c] < acc[c]) acc[c] = bb[o + c];
            if (bb[o + 3 + c] > acc[3 + c]) acc[3 + c] = bb[o + 3 + c];
          }
        },
        rs = () => {
          acc[0] = acc[1] = acc[2] = 1e30;
          acc[3] = acc[4] = acc[5] = -1e30;
        };
      rs();
      let c = 0;
      for (let q = NB - 1; q > 0; q--) {
        grow(q * 6);
        c += bn[q];
        R[q] = c * area(acc, 0);
      }
      rs();
      c = 0;
      for (let q = 0; q < NB - 1; q++) {
        grow(q * 6);
        c += bn[q];
        if (!c || c === cnt) continue;
        const s = c * area(acc, 0) + R[q + 1];
        if (s < best) {
          best = s;
          ax = x;
          at = q;
          lo0 = lo;
          k0 = k;
        }
      }
    }
    if (ax < 0) return a + (cnt >> 1);
    let i = a,
      j = b - 1;
    while (i <= j) {
      if ((((C[id[i] * 3 + ax] - lo0) * k0) | 0) <= at) i++;
      else {
        const t = id[i];
        id[i] = id[j];
        id[j--] = t;
      }
    }
    return i > a && i < b ? i : a + (cnt >> 1);
  };
  const set = (nd, side, a, b, stack) => {
    bounds(a, b, g);
    const o = nd * 16 + side * 8,
      d = out.d;
    d[o] = g[0];
    d[o + 1] = g[1];
    d[o + 2] = g[2];
    d[o + 4] = g[3];
    d[o + 5] = g[4];
    d[o + 6] = g[5];
    if (b - a <= leaf) {
      d[o + 3] = put(id, a, b);
      d[o + 7] = b - a;
    } else {
      d[o + 3] = out.n++;
      d[o + 7] = 0;
      stack.push([d[o + 3], a, b]);
    }
  };
  if (n <= leaf) {
    set(root, 0, 0, n, []);
    const o = root * 16 + 8;
    out.d.set([1e30, 1e30, 1e30, 0, 1e30, 1e30, 1e30, 1], o);
    return root;
  }
  const st = [[root, 0, n]];
  while (st.length) {
    const [nd, a, b] = st.pop(),
      m = split(a, b);
    set(nd, 0, a, m, st);
    set(nd, 1, m, b, st);
  }
  return root;
}
const T = (fmt, type, int, data, per, wd = W) => {
  const h = Math.max(1, Math.ceil(data.length / per / wd)),
    t = gl.createTexture(),
    a = new data.constructor(wd * h * per);
  a.set(data);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texStorage2D(gl.TEXTURE_2D, 1, int, wd, h);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wd, h, fmt, type, a);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  return { t, h, wd };
};
const img = async (u, srgb, rep = true) => {
  const b = await createImageBitmap(await (await fetch(u)).blob(), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
      imageOrientation: 'flipY',
    }),
    t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texStorage2D(
    gl.TEXTURE_2D,
    Math.floor(Math.log2(Math.max(b.width, b.height))) + 1,
    srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8,
    b.width,
    b.height,
  );
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.REPEAT],
    [gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  b.close();
  return { t };
};
export async function loadReal() {
  const t0 = performance.now(),
    J = await (await fetch('real.json')).json(),
    bin = await new Response((await fetch('real.bin.gz')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    X = await (await fetch('r_tex.json')).json();
  const u16 = new Uint16Array(bin, 0, J.iof >> 1),
    u32 = new Uint32Array(bin, 0, J.iof >> 2),
    IX = new Uint32Array(bin, J.iof, J.nt * 3),
    tri = new Float32Array(J.nt * 12),
    at = new Uint32Array(J.nv * 8),
    out = { n: 0, d: new Float32Array(J.nt * 9) };
  let nt = 0;
  for (let i = 0; i < J.nv; i++) {
    const s = i * 6,
      d = i * 8;
    at[d] = u32[s + 2];
    at[d + 1] = u32[s + 3];
    at[d + 2] = u32[s + 4];
    at[d + 3] = u32[s + 5];
    at[d + 4] = u16[i * 12 + 3];
  }
  for (const m of J.mesh) {
    const P = new Float32Array(m.nv * 3),
      B = new Float32Array(m.nt * 6);
    for (let i = 0; i < m.nv; i++) for (let a = 0; a < 3; a++) P[i * 3 + a] = m.lo[a] + (u16[(m.v0 + i) * 12 + a] / 65535) * m.ex[a];
    for (let i = 0; i < m.nt; i++) {
      const a = IX[(m.t0 + i) * 3] * 3,
        b = IX[(m.t0 + i) * 3 + 1] * 3,
        c = IX[(m.t0 + i) * 3 + 2] * 3;
      for (let x = 0; x < 3; x++) {
        B[i * 6 + x] = Math.min(P[a + x], P[b + x], P[c + x]) - 1e-6;
        B[i * 6 + 3 + x] = Math.max(P[a + x], P[b + x], P[c + x]) + 1e-6;
      }
    }
    m.root = build(B, m.nt, 4, out, (id, a, b) => {
      const s = nt;
      for (let i = a; i < b; i++) {
        const k = m.t0 + id[i],
          v = [IX[k * 3], IX[k * 3 + 1], IX[k * 3 + 2]],
          o = nt++ * 12;
        for (let x = 0; x < 3; x++) {
          const p = P[v[0] * 3 + x];
          tri[o + x] = p;
          tri[o + 4 + x] = P[v[1] * 3 + x] - p;
          tri[o + 8 + x] = P[v[2] * 3 + x] - p;
        }
        tri[o + 3] = m.v0 + v[0];
        tri[o + 7] = m.v0 + v[1];
        tri[o + 11] = m.v0 + v[2];
      }
      return s;
    });
  }
  const R = {
    J,
    X,
    ND: T(gl.RGBA, gl.FLOAT, gl.RGBA32F, out.d.subarray(0, out.n * 16), 4),
    TR: T(gl.RGBA, gl.FLOAT, gl.RGBA32F, tri, 4),
    AT: T(gl.RGBA_INTEGER, gl.UNSIGNED_INT, gl.RGBA32UI, at, 4),
  };
  [R.tN, R.tC, R.tO, R.tW, R.tK, R.tP] = await Promise.all([
    img('r_nrm.jpg', 0),
    img('r_col.jpg', 1),
    img('r_old.jpg', 1),
    img('r_new.jpg', 1),
    img('r_dark.jpg', 1),
    img('r_pl.jpg', 1),
  ]);
  console.info('ceiling', J.nt, 'faces', out.n, 'nodes', Math.round(performance.now() - t0), 'ms');
  return R;
}
// Place a set of parts: list = [{ mesh, m: 3x4, x: twelve more numbers }]. Returns two small textures; call again to update them in place
export function Place(R, count) {
  const n = count,
    tl = { n: 0, d: new Float32Array(n * 2 * 16) },
    IN = new Float32Array(n * 24),
    hs = Math.ceil((n * 6) / 512),
    ht = Math.ceil((n * 8) / 512),
    IT = T(gl.RGBA, gl.FLOAT, gl.RGBA32F, new Float32Array(512 * hs * 4), 4, 512),
    TL = T(gl.RGBA, gl.FLOAT, gl.RGBA32F, new Float32Array(512 * ht * 4), 4, 512),
    a1 = new Float32Array(512 * hs * 4),
    a2 = new Float32Array(512 * ht * 4),
    B = new Float32Array(n * 6);
  return {
    IN: IT,
    TL,
    set(list) {
      list.forEach((o, i) => {
        const m = o.m,
          q = R.J.mesh[o.mesh],
          [a, b, c, x, d, e, f, y, g, h, k, z] = m,
          A = e * k - f * h,
          D = f * g - d * k,
          G = d * h - e * g,
          det = a * A + b * D + c * G,
          r = [A, c * h - b * k, b * f - c * e, D, a * k - c * g, c * d - a * f, G, b * g - a * h, a * e - b * d].map((v) => v / det),
          p = i * 24;
        for (let j = 0; j < 3; j++) {
          IN[p + j * 4] = r[j * 3];
          IN[p + j * 4 + 1] = r[j * 3 + 1];
          IN[p + j * 4 + 2] = r[j * 3 + 2];
          IN[p + j * 4 + 3] = -(r[j * 3] * x + r[j * 3 + 1] * y + r[j * 3 + 2] * z);
        }
        IN[p + 12] = q.root;
        for (let j = 0; j < o.x.length; j++) IN[p + 13 + j] = o.x[j];
        for (let j = 0; j < 3; j++) {
          let lo = m[j * 4 + 3],
            hi = lo;
          for (let t = 0; t < 3; t++) {
            const u = m[j * 4 + t] * q.lo[t],
              v = m[j * 4 + t] * (q.lo[t] + q.ex[t]);
            lo += Math.min(u, v);
            hi += Math.max(u, v);
          }
          B[i * 6 + j] = lo - 1e-5;
          B[i * 6 + 3 + j] = hi + 1e-5;
        }
      });
      tl.n = 0;
      build(B, list.length, 1, tl, (id, s) => id[s]);
      a1.set(IN);
      a2.set(tl.d.subarray(0, tl.n * 16));
      for (const [t, a, h] of [
        [IT, a1, hs],
        [TL, a2, ht],
      ]) {
        gl.bindTexture(gl.TEXTURE_2D, t.t);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, h, gl.RGBA, gl.FLOAT, a);
      }
      return this;
    },
  };
}
export const BVH = `precision highp usampler2D;
uniform sampler2D ND,TR,IN,TL;uniform usampler2D AT;
ivec2 tc(int i){return ivec2(i&4095,i>>12);} ivec2 ts(int i){return ivec2(i&511,i>>9);}
struct Hit{float t,u,v;int tri,ins;};
bool trace(vec3 ro,vec3 rd,float tmax,bool any,out Hit h){ int st[44];int sp=0,cur=0,ins=-1,base=0; vec3 o=ro,d=rd,q=1./rd; h.t=tmax;h.tri=-1;h.ins=-1;
 for(int g=0;g<1600;g++){
  if(cur>=0){ vec4 a,b,c,e; int k=cur*4; if(ins<0){a=texelFetch(TL,ts(k),0);b=texelFetch(TL,ts(k+1),0);c=texelFetch(TL,ts(k+2),0);e=texelFetch(TL,ts(k+3),0);}else{a=texelFetch(ND,tc(k),0);b=texelFetch(ND,tc(k+1),0);c=texelFetch(ND,tc(k+2),0);e=texelFetch(ND,tc(k+3),0);}
   vec3 l0=(a.xyz-o)*q,l1=(b.xyz-o)*q,r0=(c.xyz-o)*q,r1=(e.xyz-o)*q; vec3 ln=min(l0,l1),lx=max(l0,l1),rn=min(r0,r1),rx=max(r0,r1); float a0=max(max(ln.x,ln.y),max(ln.z,0.)),a1=min(min(lx.x,lx.y),min(lx.z,h.t)),b0=max(max(rn.x,rn.y),max(rn.z,0.)),b1=min(min(rx.x,rx.y),min(rx.z,h.t));
   bool L=a0<=a1,R=b0<=b1; int lr=b.w>0.?-(int(a.w)*8+int(b.w))-1:int(a.w),rr=e.w>0.?-(int(c.w)*8+int(e.w))-1:int(c.w);
   if(L&&R){ if(b0<a0){int x=lr;lr=rr;rr=x;} if(sp<43)st[sp++]=rr; cur=lr; continue; } if(L){cur=lr;continue;} if(R){cur=rr;continue;}
  } else { int k=-cur-1,f=k>>3,c=k&7;
   if(ins<0){ ins=f; vec4 a=texelFetch(IN,ts(f*6),0),b=texelFetch(IN,ts(f*6+1),0),e=texelFetch(IN,ts(f*6+2),0); o=vec3(dot(a,vec4(ro,1.)),dot(b,vec4(ro,1.)),dot(e,vec4(ro,1.)));d=vec3(dot(a.xyz,rd),dot(b.xyz,rd),dot(e.xyz,rd));q=1./d;base=sp;cur=int(texelFetch(IN,ts(f*6+3),0).x);continue; }
   for(int i=0;i<c;i++){ int j=(f+i)*3; vec3 a=texelFetch(TR,tc(j),0).xyz,b=texelFetch(TR,tc(j+1),0).xyz,e=texelFetch(TR,tc(j+2),0).xyz; vec3 p=cross(d,e);float D=dot(b,p);if(D==0.)continue;float iD=1./D;vec3 s=o-a;float u=dot(s,p)*iD;if(u<0.||u>1.)continue;vec3 w=cross(s,b);float v=dot(d,w)*iD;if(v<0.||u+v>1.)continue;float t=dot(e,w)*iD;if(t>0.&&t<h.t){h.t=t;h.u=u;h.v=v;h.tri=f+i;h.ins=ins;if(any)return true;} }
  }
  if(ins>=0&&sp==base){ins=-1;o=ro;d=rd;q=1./rd;} if(sp==0)break; cur=st[--sp];
 } return h.tri>=0; }
vec3 deoct(uint e){vec2 v=vec2(float(int(e<<16)>>16),float(int(e)>>16))/32767.;vec3 n=vec3(v,1.-abs(v.x)-abs(v.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
`;
