// Gold: the carved scroll rolled into a great vortex, one light path at a time. Leaf, interreflection, soft shadow, depth of field, shafts in the mist.
import { MACRO } from './scroll.js';
import { BVH } from './bvh.js';
import { BRAND } from './brand.js';
export const RND = `
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
uniform int S;uniform int F;int dimn=0;
vec2 rnd(){ uvec3 h=pcg3(uvec3(uvec2(gl_FragCoord.xy),uint(F*64+dimn))); dimn++; vec2 o=vec2(h.xy)/4294967296.; return fract(o+vec2(.7548776662,.5698402910)*float(S)); }
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
`;
export const VEIL = `
uniform float veil;
vec3 veilc(vec2 q,float t){ /* through a cloud of lit gold mist: a few layers of wisps keep coming at the lens */ float s=0.,w=0.; for(int i=0;i<3;i++){float k=fract(t*.24+float(i)/3.),a=sin(k*3.14159);a*=a;vec2 u=q*exp2(1.6-2.6*k)+float(i)*7.3;s+=a*fbm(u+.9*vec2(fbm(u*1.3+t*.1),fbm(u*1.3+5.2)));w+=a;} s/=w; return vec3(1.,.64,.28)*(.10+1.15*exp(-dot(q,q)*3.2))*(.16+6.5*s*s*s*(.55+.9*vn(q/(length(q)+.02)*3.4+vec2(t*.35,9.)))); }
vec3 veiled(vec3 c,float d){ if(veil<=0.)return c; vec2 q=(gl_FragCoord.xy-.5*res)/res.y; float m=exp(-veil*d); return c*m+veilc(q,T)*(1.-m); }
`;
export const GOLD = `${MACRO}${RND}${BVH}${BRAND}
in vec2 uv;layout(location=0) out vec4 o;layout(location=1) out vec4 oA;layout(location=2) out vec4 oN;
uniform sampler2D HM;uniform vec2 res;uniform vec3 co,cx,cy,cz;uniform float fl,aper,foc,spin,fall,T,relief,fog;uniform vec3 L0,L1,L2,E0,E1,E2;uniform float R0,R1,R2,soft;uniform vec2 jit;uniform float glow;uniform int dbg;
const int N=110;
uniform float lev,pal,dusk; /* lev: the vortex flattening into a sea of cloud; pal: how large the pavilion is (units per metre); dusk: 1 while looking around */
float rs(float r){return r;}
float base(float r){float k=lev*(1.-.45*smoothstep(.9,2.6,r));return (.26*r+.07*r*r)*(1.-.86*k)-(.62*exp(-r*r/.045)+.10*exp(-r/.35))*(1.-lev*.97);}
vec2 toq(vec2 p){float r=rs(length(p));return vec2(atan(p.y,p.x)+spin,log(max(r,1e-4))+fall);}
float hq(vec2 q){return texture(HM,vec2(q.x/6.2831853,q.y/P)).x;}
float fade(float r){return smoothstep(mix(.05,.14,lev),mix(.30,.46,lev),r)*(1.-.40*lev);}
float dep(float r,float q){return q*fade(q);}
uniform vec3 pc,dC,dF,dM0,dM1;uniform vec2 dS;
float Hh(vec3 p){float r=length(p.xy);return p.z-base(r)-r*relief*hq(toq(p.xy))*fade(r);}
float tai(vec3 p){ /* three round terraces, each with upper and lower mouldings and a row of lotus petals in the waist */ vec3 q=(p-pc)/pal;float r=length(q.xy),d=1e3,an=atan(q.y,q.x);for(int i=0;i<3;i++){float R=.128+.021*float(i),z=-.0085-.020*float(i),h=q.z-z;float b=max(r-R,abs(h)-.0085)-.0008;float w=max(abs(r-R)-.0016,abs(h+.001)-.0040);b=max(b,-w);float n=48.+float(i)*8.,a=abs(fract(an*n/6.2831853)-.5);b=min(b,max(max(r-R+.0002,-(r-R+.004)),abs(h+.001)-.0036*(1.-3.2*a*a)));d=min(d,b);}return max(d,-1.)*pal;}
float H(vec3 p){float h=Hh(p);vec2 q=p.xy-pc.xy;float r=length(q)-.19*pal;if(max(r,abs(p.z-pc.z+.03*pal)-.05*pal)<.02*pal)h=min(h,tai(p)*.7);return h;}
vec4 bic(vec2 uvp){ vec2 sz=vec2(textureSize(HM,0));vec2 st=uvp*sz-.5,i=floor(st),f=st-i;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w2=(1.+3.*f+3.*f*f-3.*f*f*f)/6.,w3=f*f*f/6.;vec2 g0=w0+w1,g1=w2+w3;vec2 h0=(i-.5+w1/g0)/sz,h1=(i+1.5+w3/g1)/sz;
 return g0.y*(g0.x*texture(HM,h0)+g1.x*texture(HM,vec2(h1.x,h0.y)))+g1.y*(g0.x*texture(HM,vec2(h0.x,h1.y))+g1.x*texture(HM,h1));}
float wrink(vec2 q){ vec2 w=vec2(fbm(q*9.),fbm(q*9.+7.7))*1.6; float a=abs(fbm(q*22.+w*3.)-.5); float b=abs(fbm(q*61.+w*5.)-.5); return -.0022*exp(-a*26.)-.0009*exp(-b*22.)+.0010*fbm(q*140.); }
float Hs(vec2 p,out vec4 g){ vec2 q=toq(p);float r=rs(length(p)); g=bic(vec2(q.x/6.2831853,q.y/P)); return base(r)+relief*g.x*dep(length(p),r); }
vec3 nrm(vec3 p,float e,out vec4 g){ vec4 t;float r=length(p.xy);e=max(e,r*.0011); vec2 q=toq(p.xy);
 float hx=Hs(p.xy+vec2(e,0),t)-Hs(p.xy-vec2(e,0),t),hy=Hs(p.xy+vec2(0,e),t)-Hs(p.xy-vec2(0,e),t); Hs(p.xy,g);
 float sk=dusk*smoothstep(1.1,2.8,length(vec2(hx,hy))/(2.*e));q.y+=p.z*1.7*sk; /* fine lines on steep walls follow the height, so they do not stretch into stripes */ float d=max(e/r*.7,.0010); vec2 uq=vec2(-p.y,p.x)/r,ur=p.xy/r; float wa=wrink(q-vec2(d,0)),wb=wrink(q+vec2(d,0)),wc=wrink(q-vec2(0,d)),wd=wrink(q+vec2(0,d)); vec2 gw=(uq*(wb-wa)+ur*(wd-wc))/(2.*d)*1.1;
 return normalize(vec3(-vec2(hx,hy)/(2.*e)-gw,1.)); }
bool march(vec3 ro,vec3 rd,float tmax,int n,out float t,float t0){ t=t0;float pt=t0,ph=1.;for(int i=0;i<n;i++){vec3 p=ro+rd*t;if(p.z>1.9&&rd.z>0.)return false;float h=H(p);if(h<.0004*(1.+t)){ if(h<0.){float a=pt,b=t;for(int k=0;k<6;k++){float m=.5*(a+b);if(H(ro+rd*m)<0.)b=m;else a=m;}t=b;} return true;}pt=t;ph=h;t+=max(h*.46,.0011*(1.+t));if(t>tmax)return false;}return false;}
bool shade(vec3 ro,vec3 rd,float tmax,int n){ {float a;vec3 b;if(slab(ro,rd,tmax,a,b)>0)return true;} {vec3 c=pc+vec3(0,0,.17*pal)-ro;float b=clamp(dot(c,rd),0.,tmax);if(length(c-rd*b)<.23*pal){Hit h;if(trace(ro,rd,tmax,true,h))return true;}} float t=.004;for(int i=0;i<n;i++){vec3 p=ro+rd*t;float h=Hh(p);if(h<-.0004)return true;t+=max(h*.6,.006+t*.012);if(t>tmax)return false;}return false;}
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float V1(float n,float a){float k=a*a;return 1./(n+sqrt(k+(1.-k)*n*n));}
vec3 sphL(vec3 c,float R,vec2 u){float z=1.-2.*u.x,r=sqrt(max(0.,1.-z*z)),f=6.2831853*u.y;return c+R*vec3(r*cos(f),r*sin(f),z);}
vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 F0,float a,vec3 dif){vec3 h=normalize(v+l);float nl=max(dot(n,l),0.),nv=clamp(dot(n,v),.02,1.),nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);return (dif/PI+F*D(nh,a)*V1(nl,a)*V1(nv,a))*nl;}
uniform vec3 ev0;uniform float ea,hz;
vec3 env(vec3 d){ float u=max(d.z,0.);vec3 c=vec3(.016,.013,.012)*(.3+u); float az=atan(d.y,d.x)-ea; float bx=smoothstep(.42,.75,d.z)*(1.-smoothstep(.90,.985,d.z))*smoothstep(.45,.95,cos(az)); c+=ev0*bx; c+=ev0.bgr*vec3(.20,.16,.12)*smoothstep(.25,.7,d.z)*smoothstep(.3,1.,-cos(az-.5)); c+=hz*vec3(.115,.060,.022)*exp(-u*4.5); return c;}
struct Mat{vec3 F0;vec3 dif;float a;};
Mat mat(vec3 p,vec4 g,vec3 n){ vec2 q=toq(p.xy)+vec2(.35,1.)*p.z*1.7*dusk*smoothstep(.62,.34,n.z);Mat m; float id=g.y;
 float worn=fbm(q*7.+3.),fine=fbm(q*48.);float cav=1.-clamp(g.w,0.,1.);
 vec2 lf=q*vec2(9.5493,9.5493)*1.0;vec2 lw=lf+.12*vec2(vn(lf*3.),vn(lf*3.+9.));vec2 fc=abs(fract(lw)-.5);float seam=smoothstep(.485,.498,max(fc.x,fc.y));float leaf=h2(floor(lw));
 vec3 gold=mix(vec3(1.,.63,.215),vec3(.95,.67,.30),leaf*.6);gold*=.84+.22*fine;
 float dust=smoothstep(.45,1.,cav*.9+worn*.45);
 float bole=smoothstep(.70,.76,fbm(q*23.+1.7)*.75+worn*.28+.10*seam); float crack=smoothstep(.020,.004,abs(fbm(q*17.+fbm(q*6.)*2.)-.5))*smoothstep(.45,.62,fbm(q*3.+5.));bole=max(bole*.85,crack);
 m.F0=mix(gold,vec3(.05),bole);m.F0=mix(m.F0,gold*.45,dust*.65);m.dif=mix(vec3(0),vec3(.20,.040,.016),bole)+vec3(.060,.038,.022)*dust;m.a=mix(.16,.36,clamp(fine*.9+leaf*.2,0.,1.));m.a=mix(m.a,.65,max(bole,dust*.7));m.a*=1.; return m;}
vec3 direct(vec3 p,vec3 n,vec3 v,Mat m){ vec3 s=vec3(0);vec2 u=rnd();vec2 pk=rnd(); for(int i=0;i<3;i++){ vec3 c=i==0?L0:i==1?L1:L2;float R=i==0?R0:i==1?R1:R2;vec3 E=i==0?E0:i==1?E1:E2;if(dot(E,E)<=0.)continue;vec3 lp=sphL(c,R,fract(u+float(i)*.37));vec3 d=lp-p;float t=length(d);vec3 l=d/t;if(dot(n,l)<=0.)continue;if(shade(p+n*.0012,l,t-.004,46))continue;s+=E*brdf(n,v,l,m.F0,m.a,m.dif)/(t*t+(i==0?soft:i==2?.05:0.));} return s;}
/* the plaque over the door: azurite lacquer, gilt border with cut corners, raised gold letters, all of it aged; the dot is a pearl */
void plaque(int f,vec3 q,float t,vec3 rd,out vec3 n,out Mat m,out vec3 em){ em=vec3(0);n=f==1?bN:f==2?bX*sign(q.x):bY*sign(q.y);vec2 u=vec2(q.x/bH.x*.5+.5,.5-q.y/bH.y*.5)*BS;
 float k=fbm(u*1.9+q.z*90.),fi=fbm(u*.31+4.),lf=h2(floor(u*.42+.25*vn(u*.6)));vec3 gd=mix(vec3(1.,.60,.20),vec3(.97,.70,.33),lf*.5+k*.5)*(.70+.42*k);
 float worn=smoothstep(.56,.70,fbm(u*.55+11.)*.62+k*.42),crack=smoothstep(.030,.006,abs(fbm(u*.62+fbm(u*.25)*2.6)-.5));vec3 bole=vec3(.17,.034,.014);
 m.F0=mix(gd,vec3(.05),worn*.75);m.dif=mix(vec3(.02,.012,.006),bole,worn*.75);m.a=mix(.20+.18*k,.6,worn);if(f!=1)return;
 float pu=t/(res.y*fl)/(2.*bH.x)*BS.x,l=max(0.,log2(pu*12.)),w=max(pu,.12);vec2 e2=min(u,BS-u);float e=min(e2.x,e2.y);vec2 s=bsd(u,l),dx=vec2(.45,0.);vec2 co=vec2(u.x<BS.x*.5?0.:BS.x,u.y<BS.y*.5?0.:BS.y);float nk=max(5.0-e,8.6-length(u-co)); /* the fine gold line inside, its corners drawn in */
 if(e<3.4){float r=(e-1.7)/1.7;vec2 dir=e2.x<e2.y?vec2(sign(u.x-BS.x*.5),0.):vec2(0.,-sign(u.y-BS.y*.5));float z=-(abs(r)<.35?-sin(r*9.)*.35:clamp(r,-1.,1.)*.8);n=normalize(bN+(bX*dir.x+bY*dir.y)*z+.10*(k-.5)*bX);m.F0*=mix(.45,1.,smoothstep(.02,.35,1.-abs(r)));return;}
 vec3 lac=mix(vec3(.007,.020,.058),vec3(.012,.036,.086),fi)*(.65+.7*k);lac=mix(lac,vec3(.030,.022,.016),crack*.75);lac=mix(lac,vec3(.060,.046,.032),smoothstep(.50,.78,fi)*.30);
 float c=max(smoothstep(-w*.6,w*.6,s.x),smoothstep(w*.5,-w*.5,abs(nk)-.34)),d=smoothstep(-w*.6,w*.6,s.y),big=smoothstep(2.4,3.4,s.x);m.F0=mix(vec3(.045),m.F0,c);m.dif=mix(lac,m.dif,c);m.a=mix(.26+.30*k,m.a,c);
 n=normalize(bN+(bX*(vn(u*.33)-.5)+bY*(vn(u*.33+31.)-.5))*.10);
 if(s.x>-w){vec2 g=vec2(bsd(u+dx,l).x-bsd(u-dx,l).x,bsd(u+dx.yx,l).x-bsd(u-dx.yx,l).x)/.9;float b=1.-smoothstep(.0,3.4,s.x);n=normalize(n-(bX*g.x-bY*g.y)*b*.80*c);}
 if(d>.01){vec2 g=(u-vec2(52.7687,38.9263))/5.9687;float r2=min(dot(g,g),.96);n=normalize(bN*sqrt(1.-r2)+bX*g.x-bY*g.y);m.F0=mix(m.F0,vec3(.06),d);m.dif=mix(m.dif,vec3(.80,.74,.62),d);m.a=mix(m.a,.16,d);em=vec3(1.,.82,.56)*d*(.55+.45*sqrt(1.-r2));} }
uniform float bP;
${VEIL}
void main(){ if(dbg==5){vec4 g=texture(HM,uv*vec2(.5*res.x/res.y*.333,.5));vec2 e=vec2(1./8192.,0.);vec3 n=normalize(vec3(-(texture(HM,uv*vec2(.5*res.x/res.y*.333,.5)+e).x-g.x)*1304.,-(texture(HM,uv*vec2(.5*res.x/res.y*.333,.5)+e.yx*3.).x-g.x)*1304.,1.));o=vec4(vec3(max(dot(n,normalize(vec3(-.5,.6,.5))),0.)),1.);return;}
 vec2 px=(gl_FragCoord.xy+jit-.5*res)/res.y; vec3 rd=normalize(cx*px.x+cy*px.y+cz*fl); vec2 u=rnd();float rr=sqrt(u.x)*aper;vec3 fp=co+rd*(foc/dot(rd,cz));vec3 ro=co+(cx*cos(6.2831853*u.y)+cy*sin(6.2831853*u.y))*rr;rd=normalize(fp-ro);
 oA=vec4(1);oN=vec4(0);vec3 c=vec3(0),th=vec3(1);float t;float tF=0.;vec3 ro0=ro,rd0=rd;float hole=1.;
 for(int b=0;b<3;b++){
  bool hit=march(ro,rd,9.,b==0?N*2:60,t,b==0?.02:.004); Hit ht;bool mh=trace(ro,rd,hit?t:9.,false,ht);if(mh){hit=true;t=ht.t;} float bt;vec3 bq;int bf=slab(ro,rd,hit?t:9.,bt,bq);if(bf>0){hit=true;mh=false;t=bt;} if(b==0)tF=hit?t:6.;
  { float dn=dot(rd,dF);if(dn>1e-4){float tp=dot(dC-ro,dF)/dn;if(tp>0.&&(!hit||tp<t)){vec3 q=ro+rd*tp-dC;vec3 dR=cross(dF,vec3(0,0,1));if(abs(dot(q,dR))<dS.x&&abs(q.z)<dS.y){if(b==0){hole=0.;tF=tp;}else c+=th*vec3(.55,.26,.09);break;}}} }
  if(!hit){ if(b==0&&dusk>.5){/* looking up: the light box must not show, so there is a dim patch of gold dust instead */ float u=max(rd.z,0.),az=atan(rd.y,rd.x);float q=fbm(rd.xy*2.6/(.35+u)+3.)*.7+fbm(rd.xy*7./(.35+u))*.3;c+=th*(vec3(.0045,.0030,.0022)+vec3(.120,.062,.022)*exp(-u*5.2)*(.55+.9*q)+vec3(.030,.015,.006)*exp(-u*1.6)*q);}else c+=th*env(rd);if(dbg==6)o=vec4(8.);if(dbg==6)return;break;}
  vec3 p=ro+rd*t;vec4 g=vec4(0,0,0,1);vec3 n;vec3 v=-rd;Mat m;vec3 em=vec3(0);
  if(bf>0){plaque(bf,bq,t,rd,n,m,em);if(b==0&&dbg==4){o=vec4(m.F0+m.dif,1.);return;}c+=th*em*bP;vec3 l=bL-p;float r2=dot(l,l);l/=sqrt(r2);if(dot(n,l)>0.)c+=th*bE*brdf(n,v,l,m.F0,max(m.a,.26),m.dif)/(r2+.0004);}
  else if(mh){ int j=ht.tri*3;vec4 A=texelFetch(TR,tc(j),0),B=texelFetch(TR,tc(j+1),0),C=texelFetch(TR,tc(j+2),0);uvec4 a0=texelFetch(AT,tc(int(A.w)*2),0),b0=texelFetch(AT,tc(int(B.w)*2),0),c0=texelFetch(AT,tc(int(C.w)*2),0);uint fg=texelFetch(AT,tc(int(A.w)*2+1),0).x;vec3 q=A.xyz+B.xyz*ht.u+C.xyz*ht.v;
   mat3 M=mat3(dM0,dM1,vec3(0,0,1));vec3 ng=normalize(M*cross(B.xyz,C.xyz));if(dot(ng,rd)>0.)ng=-ng;n=normalize(M*(deoct(a0.x)*(1.-ht.u-ht.v)+deoct(b0.x)*ht.u+deoct(c0.x)*ht.v));if(dot(n,ng)<0.)n=-n;int pg=int(fg&7u);bool room=((fg>>3)&1u)>0u;float f=fbm(q.xy*160.+q.z*230.),k=fbm(q.yz*46.+q.x*31.);
   vec3 gd=mix(vec3(1.,.62,.21),vec3(.95,.68,.32),f)*(.78+.4*k);m.F0=gd;m.dif=vec3(.02,.012,.006);m.a=.20+.20*f;
   if(room){m.F0=vec3(.04);m.dif=vec3(.62,.40,.20)*(.7+.5*k);m.a=.6;}else if(pg==0){m.F0=vec3(.055);m.dif=vec3(.36,.030,.012)*(.75+.5*k);m.a=.28;}else if(pg==2||pg==1){m.F0=mix(vec3(.05),gd,.55*smoothstep(.42,.6,k));m.dif=pg==2?vec3(.016,.110,.095):vec3(.014,.050,.150);m.a=.34;}
   if(b==0&&dbg==4){o=vec4(m.F0+m.dif,1.);return;} }
  else if(tai(p)<Hh(p)){vec2 e=vec2(.0009,0.);n=normalize(vec3(tai(p+e.xyy)-tai(p-e.xyy),tai(p+e.yxy)-tai(p-e.yxy),tai(p+e.yyx)-tai(p-e.yyx)));float f=fbm(p.xy*190.+p.z*260.),k=fbm(p.xy*30.);m.F0=mix(vec3(1.,.62,.21),vec3(.95,.68,.32),f)*(.74+.4*k);m.dif=vec3(.02,.012,.006);m.a=.22+.22*f;}
  else{ n=nrm(p,t*.0007,g);if(dot(n,v)<.02)n=normalize(n+v*(.03-dot(n,v)));m=mat(p,g,n); }
  if(dot(n,v)<.02)n=normalize(n+v*(.03-dot(n,v)));
  if(dbg==1){o=vec4(n*.5+.5,1.);return;}if(dbg==2){o=vec4(vec3(g.x),1.);return;}if(dbg==3||dbg==6){o=vec4(vec3(t*.2),1.);return;}if(dbg==4){o=vec4(m.F0+m.dif,1.);return;}
  if(b==0){oA=vec4(min(m.F0+m.dif,1.),1.);oN=vec4(n,1.);}
  c+=th*min(direct(p,n,v,m),b==0?vec3(60.):vec3(6.));
  vec2 x=rnd();float a=m.a;float ct=sqrt((1.-x.x)/(1.+(a*a-1.)*x.x)),st=sqrt(max(0.,1.-ct*ct)),f=6.2831853*x.y;vec3 tx=normalize(abs(n.z)<.99?cross(n,vec3(0,0,1)):cross(n,vec3(1,0,0))),ty=cross(n,tx);vec3 h=normalize(tx*st*cos(f)+ty*st*sin(f)+n*ct);vec3 l=reflect(rd,h);
  float nl=dot(n,l);if(nl<=0.)break;float nv=clamp(dot(n,v),.02,1.),vh=clamp(dot(v,h),0.,1.);vec3 Fr=m.F0+(1.-m.F0)*pow(1.-vh,5.);th*=Fr*clamp(4.*V1(nl,a)*V1(nv,a)*nl*vh/max(ct,.02),0.,1.4); ro=p+n*(mh?.0006:.003);rd=l;
 }
 if(fog>0.){ /* shafts: one random point along the ray, asking whether the light at the heart of the vortex can reach it */
  vec2 z=rnd();vec3 Lf=S%2==0?L0:L2,Ef=S%2==0?E0:E2*1.6;vec3 d=Lf-ro0;float tc=dot(d,rd0),D0=max(length(d-rd0*tc),.02);float a0=atan(-tc/D0),a1=atan((tF-tc)/D0);float an=mix(a0,a1,z.x);float ts=tc+D0*tan(an);float w=(a1-a0)*(D0*D0+(ts-tc)*(ts-tc))/D0;vec3 p=ro0+rd0*ts;vec3 l=Lf-p;float dl=length(l);l/=dl;
  float rr2=length(p.xy);float dens=fog*(.35+.9*exp(-rr2*1.6))*(.55+.9*fbm(p.xy*2.2+vec2(p.z*2.,T*.05)));float hg=.55;float cs=dot(rd0,l);float phs=(1.-hg*hg)/(4.*PI*pow(1.+hg*hg-2.*hg*cs,1.5));
  float vis=shade(p,l,dl-.02,40)?0.:1.;c=c*exp(-fog*.25*tF)+Ef*vec3(1.,.74,.44)*dens*phs*vis*w/(dl*dl+soft); }
 c=veiled(c,tF); if(any(isnan(c))||any(isinf(c)))c=vec3(0); o=vec4(min(c,vec3(80.)),hole);if(hole<.5)oA=oN=vec4(0);
}`;
