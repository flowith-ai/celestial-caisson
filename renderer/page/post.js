// Finishing: glow, film curve, grain
import { gl, prog, tex, tri, VS } from './gl.js';
export const POST = `
in vec2 uv;out vec4 o;uniform sampler2D I,B;uniform float k,ev,bl;uniform vec2 res;uniform int F;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 film(vec3 x){ /* shadows hold, highlights roll off slowly and head for white */ x=max(x,0.);float l=dot(x,vec3(.2126,.7152,.0722));vec3 a=x*(2.35*x+.035)/(x*(2.20*x+.62)+.13);vec3 y=vec3(l*(2.35*l+.035)/(l*(2.20*l+.62)+.13));return mix(a,mix(y,a,.8),smoothstep(.6,3.,l)); }
void main(){ vec3 c=texture(I,uv).rgb*k; vec3 b=texture(B,uv).rgb; c=c*(1.-bl)+b*bl*vec3(1.05,.98,.88); vec2 q=(uv-.5)*vec2(res.x/res.y,1.); c*=1./pow(1.+dot(q,q)*.22,2.); c=film(c*ev);
 float g=(h(vec3(gl_FragCoord.xy,float(F%997)))+h(vec3(gl_FragCoord.xy+91.7,float(F%991)+3.))-1.); float L=dot(c,vec3(.3,.6,.1)); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=g*.018*(1.-.6*L); o=vec4(clamp(c,0.,1.),1.); }`;
const DN = `in vec2 uv;out vec4 o;uniform sampler2D I;uniform float k;uniform vec2 px;uniform float first;void main(){vec3 s=vec3(0);float w=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 d=vec2(x,y)-.5;vec3 c=texture(I,uv+d*px).rgb*k;float g=exp(-dot(d,d)*.45);if(first>.5)g/=1.+dot(c,vec3(.3,.6,.1))*.5;s+=c*g;w+=g;}o=vec4(s/w,1.);}`;
const UP = `in vec2 uv;out vec4 o;uniform sampler2D I,A;uniform vec2 px;uniform float m;void main(){vec3 s=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float g=float((2-abs(x))*(2-abs(y)));s+=texture(I,uv+vec2(x,y)*px).rgb*g;w+=g;}o=vec4(mix(texture(A,uv).rgb,s/w,m),1.);}`;
export class Bloom {
  constructor(W, H) {
    this.d = prog(VS, DN, 'down');
    this.u = prog(VS, UP, 'up');
    this.D = [];
    this.U = [];
    let w = W,
      h = H;
    for (let i = 0; i < 7 && Math.min(w, h) > 8; i++) {
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      this.D.push(tex(w, h, { f: gl.RGBA16F }));
      this.U.push(tex(w, h, { f: gl.RGBA16F }));
    }
    this.out = this.U[0];
  }
  run(src, k) {
    let s = src;
    this.D.forEach((d, i) => {
      d.bind();
      this.d.use({ I: s, k: i ? 1 : k, px: [1 / s.w, 1 / s.h], first: i ? 0 : 1 });
      tri();
      s = d;
    });
    let p = this.D.at(-1);
    for (let i = this.D.length - 2; i >= 0; i--) {
      this.U[i].bind();
      this.u.use({ I: p, A: this.D[i], px: [1 / p.w, 1 / p.h], m: 0.62 });
      tri();
      p = this.U[i];
    }
  }
}
