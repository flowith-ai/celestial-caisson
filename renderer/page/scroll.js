// The carved scroll: a height map tiled in log-polar space, 2 pi across and one period P along. Zooming is only a shift, so one can fall into the vortex for ever.
import { gl, prog, tex, rng } from './gl.js';
export const PI2 = Math.PI * 2,
  P = PI2 / 3,
  ARMS = 3,
  BETA = +(new URLSearchParams(location.search).get('beta') || 4); // three arms; the larger BETA, the tighter the curl
export const MACRO = `
#define PI 3.14159265
const float P=${P.toFixed(8)},ARMS=${ARMS}.,BETA=${BETA}.;
float arm(vec2 q){return fract((q.x+BETA*q.y)*ARMS/6.2831853);}
float crest(float s){ s=fract(s); float a=smoothstep(0.,.42,s),b=1.-smoothstep(.40,1.,s); return a*(.35+.65*a)*b; }
float macro(vec2 q){ float w=.10*sin(q.x*6.+q.y*9.)+.07*sin(q.x*9.-q.y*12.+1.7); return crest(arm(q)+w*.35); }
`;
const VS = `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform float P2;out vec2 q;out vec2 w;flat out vec4 A;flat out vec4 B;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); int k=gl_InstanceID%9; vec2 o=vec2(k%3-1,k/3-1)*vec2(6.2831853,P2); A=a;B=b; float hd=sign(b.x);
 vec2 l=mix(vec2(-2.3,-3.7),vec2(1.2,1.2),c); q=l; l.y*=hd; float cs=cos(a.w),sn=sin(a.w); vec2 p=a.xy+vec2(cs*l.x-sn*l.y,sn*l.x+cs*l.y)*a.z; w=p; gl_Position=vec4((p+o)/vec2(6.2831853,P2)*2.-1.,0.,1.); }`;
const FS = `${MACRO}
in vec2 q;in vec2 w;flat in vec4 A;flat in vec4 B;uniform float T;uniform float amp;out vec4 o;
float shell(float f){ f=fract(f); return pow(f,.55)*(1.-smoothstep(.80,1.,f))*1.12; }                 /* each turn overlaps the next: steep on the outer edge, gentle on the inner */
void main(){
 float a=A.z,turns=abs(B.x),id=B.y,run=T*B.z; vec2 p=q; float r=length(p),ph=atan(p.y,p.x)/6.2831853+.5; const float E=.72;
 float lob=abs(sin(ph*6.2831853*2.5+id*5.)); float rr=r*(1.+.075*(1.-lob)*smoothstep(.45,1.,r));
 float k=pow(rr,E)*turns,t=k-ph; bool disc=t<=turns-1.; float rin=pow((turns-1.)/turns,1./E),xc=-(1.+rin)*.5,hw=(1.-rin)*.5;
 float hgt,cf,R,al;
 if(disc){ float f=fract(t+run); R=shell(t+run); float wid=(1.-rin); float dome=sqrt(max(0.,1.-rr*rr*.93)); float grow=mix(.55,1.,rr); hgt=a*(.34*dome+.36*wid*R*grow+.12*smoothstep(.17,.0,r)+.05); cf=f; al=t/(turns-1.); }
 else { float len=3.4,y=-p.y; if(y<0.||y>len)discard; float s=y/len; float cx=xc-.50*s*s*len*.55+.16*sin(s*5.+id); float ww=hw*(1.+.9*s*(1.-s)*2.)*pow(1.-s,.62); float x=(p.x-cx)/max(ww,1e-3); if(abs(x)>1.)discard;
  float lines=2.+floor(fract(id*3.7)*1.99); float f=fract((x*.5+.5)*lines); R=pow(sin(3.14159265*f),.6); float body=sqrt(1.-x*x); hgt=a*(.05+.26*body*(1.-.75*s)+.10*(1.-rin)*R*(1.-s)+.10*(1.-s)); cf=f; al=1.; /* the first stretch eases in from the outermost turn */ float j=smoothstep(0.,.55,s*len*.5),Rd=shell(t+run),wid=(1.-rin),dome=sqrt(max(0.,1.-rr*rr*.93)); hgt=mix(a*(.34*dome+.36*wid*Rd*mix(.55,1.,rr)+.05),hgt,j); R=mix(Rd,R,j); }
 float m=macro(w)*amp; hgt=m+hgt*(.55+.6*smoothstep(.0,.25,m))+B.w; o=vec4(hgt,id,al,R); gl_FragDepth=1.-clamp(hgt,0.,2.)*.5;
}`;
const BASE = `${MACRO}
in vec2 uv;uniform float T;uniform float amp;out vec4 o;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){ vec2 q=uv*vec2(6.2831853,P); float s=arm(q),m=macro(q); float al=(q.x*2.-q.y)*3.; 
 float w=.22*sin(al*2.+T*.5)+.12*sin(q.x*15.+q.y*18.); float k=s*11.+w; float f=fract(k); float R=sqrt(max(0.,1.-pow(abs(2.*f-1.),2.4)));
 float h=amp*m+.022*R*(.55+.45*sin(floor(k)*2.4)); o=vec4(h,0.,f,R); gl_FragDepth=1.-clamp(h,0.,2.)*.5; }`;
export class Scrolls {
  constructor(W = 8192, seed = 7) {
    this.W = W;
    this.H = Math.round(W / 3);
    this.t = tex(W, this.H, { f: gl.RGBA32F, wrap: gl.REPEAT, depth: true });
    this.p = prog(VS, FS, 'scroll');
    this.b = prog(
      'out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}',
      BASE,
      'ripples',
    );
    const R = rng(seed),
      L = [];
    const arm = (x, y) => {
      const v = ((x + BETA * y) * ARMS) / PI2;
      return v - Math.floor(v);
    };
    const crest = (s) => {
      const ss = (a, b, x) => {
        x = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return x * x * (3 - 2 * x);
      };
      const a = ss(0, 0.42, s),
        b = 1 - ss(0.4, 1, s);
      return a * (0.35 + 0.65 * a) * b;
    };
    const macro = (x, y) => {
      const w = 0.1 * Math.sin(x * 6 + y * 9) + 0.07 * Math.sin(x * 9 - y * 12 + 1.7);
      return crest((((arm(x, y) + w * 0.35) % 1) + 1) % 1);
    };
    const far = (x, y, r, k) => {
      for (const c of L) {
        let dx = Math.abs(x - c[0]),
          dy = Math.abs(y - c[1]);
        dx = Math.min(dx, PI2 - dx);
        dy = Math.min(dy, P - dy);
        const d = Math.hypot(dx, dy);
        if (d < (r + c[2]) * k) return false;
      }
      return true;
    };
    const add = (n, r0, r1, k, keep) => {
      for (let i = 0; i < n; i++) {
        const x = R() * PI2,
          y = R() * P,
          m = macro(x, y);
        if (R() > keep(m, arm(x, y))) continue;
        const r = r0 + (r1 - r0) * R() * (0.5 + 0.5 * m);
        if (!far(x, y, r, k)) continue;
        const hd = R() < 0.62 ? 1 : -1,
          an = Math.atan2(1, -BETA) + (R() - 0.5) * 0.9;
        L.push([
          x,
          y,
          r,
          Math.atan2(hd * Math.cos(an), -hd * Math.sin(an)),
          hd * (2.15 + 0.8 * R() + (r > 0.1 ? 0.75 : 0)),
          L.length + 1 + R() * 0.5,
          0.05 + 0.07 * R(),
          r * 0.16 * R(),
        ]);
      }
    };
    const z = Math.min(1, (1.45 * 3) / Math.hypot(1, BETA) / 1.2);
    add(7000, 0.13 * z, 0.21 * z, 0.66, (m) => (m > 0.5 ? 1 : 0));
    add(12000, 0.075 * z, 0.125 * z, 0.66, (m) => (m > 0.22 ? 1 : 0.15));
    add(20000, 0.04, 0.075, 0.7, (m) => (m > 0.1 ? 1 : 0.35));
    add(30000, 0.018, 0.036, 0.86, (m) => (m > 0.06 ? 0.5 : 0.12));
    this.n = L.length;
    const d = new Float32Array(L.flat());
    this.va = gl.createVertexArray();
    gl.bindVertexArray(this.va);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 9);
    }
    gl.bindVertexArray(null);
    console.info('scroll', this.n);
  }
  bake(T, amp = 0.42) {
    this.t.bind();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.b.use({ T, amp });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.p.use({ T, P2: P, amp });
    gl.bindVertexArray(this.va);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n * 9);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  }
}
