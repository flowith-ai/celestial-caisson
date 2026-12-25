// The shared path tracing frame. A scene supplies map, surf, direct, env and air
import { RND, VEIL } from './gold.js';
export const LIB = `
#define PI 3.14159265
${RND}
in vec2 uv;layout(location=0) out vec4 o;layout(location=1) out vec4 oA;layout(location=2) out vec4 oN;uniform vec2 res,jit;uniform vec3 co,cx,cy,cz;uniform float fl,aper,foc,T,shx;uniform int dbg;uniform sampler2D MASK;uniform int masked;float hole=1.;vec3 oco,ocz;float tPre=0.;
struct Mat{vec3 F0;vec3 dif;vec3 em;float a;};
int gid,gB=0; /* gB: which bounce this is; after the first, detail is invisible and the steps can be coarse */
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float box2(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float rep(float x,float s){return x-s*round(x/s);}
void U(inout float d,float e,int i){if(e<d){d=e;gid=i;}}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float map(vec3 p);
#ifdef FOLD
void pre(inout vec3 ro,inout vec3 rd,inout vec3 th);
#endif
float orb(vec3 p,vec3 k,float r){ /* the guiding pearl: squashed in advance along the stretch of the wide lens, so it is always a circle on screen */ vec3 q=p-k;float w=length(q)-r;if(w>r*2.)return w-r*.2;vec3 d=normalize(k-oco);float c=clamp(dot(d,ocz),.35,1.);if(c>.9995)return w;vec3 e=normalize(ocz-d*c);q+=e*dot(q,e)*(1./c-1.);return (length(q)-r)*c;}
void surf(vec3 p,vec3 rd,float t,inout vec3 n,out Mat m);
vec3 direct(vec3 p,vec3 n,vec3 v,Mat m,float t);
vec3 env(vec3 ro,vec3 rd);float T0(vec3 ro,vec3 rd);bool gone(vec3 ro,vec3 rd);
vec3 air(vec3 ro,vec3 rd,float tF,vec3 c);
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float V1(float n,float a){float k=a*a;return 1./(n+sqrt(k+(1.-k)*n*n));}
vec3 brdf(vec3 n,vec3 v,vec3 l,Mat m){float a=m.a;vec3 h=normalize(v+l);float nl=max(dot(n,l),0.),nv=clamp(dot(n,v),.02,1.),nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.);vec3 F=m.F0+(1.-m.F0)*pow(1.-vh,5.);return (m.dif*(1.-F.g)/PI+F*D(nh,a)*V1(nl,a)*V1(nv,a))*nl;}
vec3 sph(vec2 u){float z=1.-2.*u.x,r=sqrt(max(0.,1.-z*z)),f=6.2831853*u.y;return vec3(r*cos(f),r*sin(f),z);}
bool march(vec3 ro,vec3 rd,float t0,float tmax,int n,out float t){t=t0;float tp=t0;for(int i=0;i<n;i++){float d=map(ro+rd*t);if(d<(gB>0?.003*t+.002:.00035*t+.0004)){if(d<0.&&t>tp){float a=tp,b=t;for(int k=0;k<11;k++){float h=.5*(a+b);if(map(ro+rd*h)<.0003*h)b=h;else a=h;}t=b;}return true;}tp=t;t+=d*.92;if(t>tmax)return false;}return map(ro+rd*t)<.008*t&&t<tmax*.4;}
float open(vec3 p,vec3 l,float tmax,int n){float t=gB>0?.05:.02,e=gB>0?.006:.0012,m=gB>0?.03:.006;if(gB>0)n=n*3/5;for(int i=0;i<n;i++){float d=map(p+l*t);if(d<e)return 0.;t+=max(d,m);if(t>tmax)return 1.;}return 1.;}
vec3 nor(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
${VEIL}`;
export const TRACE = (tmax, steps, bounces, far = 0.4, st2 = 0.45) => `
void main(){ if(masked==1&&texelFetch(MASK,ivec2(gl_FragCoord.xy),0).a>.5)discard;
 vec2 px=(gl_FragCoord.xy+jit-.5*res)/res.y;vec3 rd=normalize(cx*(px.x+shx)+cy*px.y+cz*fl);vec2 u=rnd();float rr=sqrt(u.x)*aper;vec3 fp=co+rd*(foc/dot(rd,cz));vec3 ro=co+(cx*cos(6.2831853*u.y)+cy*sin(6.2831853*u.y))*rr;rd=normalize(fp-ro);
 oA=vec4(1);oN=vec4(0);vec3 c=vec3(0),th=vec3(1);oco=co;ocz=cz;
#ifdef FOLD
 pre(ro,rd,th);
#endif
 vec3 ro0=ro,rd0=rd;float t,tF=${tmax.toFixed(1)};
 for(int b=0;b<${bounces};b++){ gB=b; if(b==2){if((S&1)==1)break;th*=2.;} /* the third bounce is computed every other pass at double weight */
  bool hit=march(ro,rd,b==0?T0(ro,rd):.01,b==0?${tmax.toFixed(1)}:${(tmax * far).toFixed(1)},b==0?${steps}:${Math.round(steps * st2)},t); if(dbg==3){o=vec4(vec3(hit?t:900.)*.05,1.);return;} if(dbg==6){o=vec4(vec3(hit?t:1200.)*.05,1.);return;}
  if(b==0&&hit)tF=t; if(!hit){if(b==0&&gone(ro,rd)){hole=0.;oA=oN=vec4(0);}else c+=th*env(ro,rd);break;}
  vec3 p=ro+rd*t;vec3 n=nor(p,max(.0006*t,b>0?.006:.0015));Mat m;map(p);if(b==0&&gid==20){hole=0.;oA=oN=vec4(0);break;}surf(p,rd,t,n,m);vec3 v=-rd;if(dot(n,v)<.02)n=normalize(n+v*(.03-dot(n,v)));
  if(dbg==1){o=vec4(n*.5+.5,1.);return;}if(dbg==2){o=vec4(m.F0+m.dif,1.);return;}
  if(b==0){oA=vec4(min(m.F0+m.dif+m.em,1.),1.);oN=vec4(n,1.);}
  c+=min(th*m.em,b==0?vec3(60.):vec3(3.)); c+=min(th*direct(p,n,v,m,t),b==0?vec3(60.):vec3(3.));
  vec2 x=rnd();float q=rnd().x;float nv=clamp(dot(n,v),.02,1.);vec3 F1=m.F0+(1.-m.F0)*pow(1.-nv,5.);float ps=clamp(dot(F1,vec3(.33))/(dot(F1,vec3(.33))+dot(m.dif,vec3(.33))+1e-4),.1,.95);
  vec3 tx=normalize(abs(n.z)<.99?cross(n,vec3(0,0,1)):cross(n,vec3(1,0,0))),ty=cross(n,tx);
  if(q<ps){float a=m.a;float ct=sqrt((1.-x.x)/(1.+(a*a-1.)*x.x)),st=sqrt(max(0.,1.-ct*ct)),f=6.2831853*x.y;vec3 h=normalize(tx*st*cos(f)+ty*st*sin(f)+n*ct);vec3 l=reflect(rd,h);float nl=dot(n,l);if(nl<=0.)break;float vh=clamp(dot(v,h),0.,1.);vec3 Fr=m.F0+(1.-m.F0)*pow(1.-vh,5.);th*=Fr*clamp(4.*V1(nl,a)*V1(nv,a)*nl*vh/max(ct,.02),0.,1.4)/ps;rd=l;}
  else{float r=sqrt(x.x),f=6.2831853*x.y;rd=normalize(tx*r*cos(f)+ty*r*sin(f)+n*sqrt(max(0.,1.-x.x)));th*=m.dif/(1.-ps);}
  ro=p+n*.004; if(max(th.x,max(th.y,th.z))<.004)break;
 } gB=0;
 c=veiled(air(ro0,rd0,tF,c),tF+tPre); if(any(isnan(c))||any(isinf(c)))c=vec3(0);o=vec4(min(c,vec3(60.)),hole);if(hole<.5){oA=oN=vec4(0);}
}`;
