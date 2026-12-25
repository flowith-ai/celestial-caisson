// The real ceiling: the whole structure, modelled from photographs of the surviving piece (68 pavilions, brackets, six bands of carved cloud, painted panels), path traced. As it looks today: grey-brown old timber, the remains of paint and gold, and the pale new wood of the restoration.
import { RND } from './gold.js';
import { BRAND, DOT } from './brand.js';
import { BVH, Place } from './bvh.js';
const LK = {
  0: [0.1, 0.06, 0.9],
  3: [0.2, 0.12, 0.7],
  5: [0.66, 0.42, 0.42],
  6: [0.2, 0.84, 0.45],
  60: [0.14, 0.24, 0.88],
  8: [0.97, 0.22, 0.2],
  10: [0.2, 0.36, 0.62],
  1: [0.22, 0.1, 0.66],
  9: [0.5, 0.2, 0.2],
};
export const TIER = [0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 5]; // which of the six tiers each ring belongs to, from the bottom
export function RealSet(R) {
  const I = R.J.inst,
    P = Place(R, I.length),
    base = I.map((q) => {
      const k = R.J.mesh[q[0]].k,
        rg = q[1],
        cloud = k >= 1 && k <= 8,
        lk = cloud || rg === 1 ? LK[rg === 6 && !(q[2] & 8) ? 60 : rg] || [0.4, 0.18, 0.1] : [0.4, 0.18, 0.1],
        tn = rg === 6 && cloud && !(q[2] & 8) ? [0.64, 0.64, 0.615] : [q[4], q[5], q[6]];
      return { mesh: q[0], m: q.slice(7), rg, x: [k, q[2], q[3], ...tn, rg, ...lk] };
    });
  let last = null;
  return {
    IN: P.IN,
    TL: P.TL,
    at(dz) {
      const key = dz.map((v) => v.toFixed(5)).join();
      if (key === last) return this;
      last = key;
      P.set(
        base.map((o) => {
          const m = o.m.slice();
          m[11] += dz[TIER[o.rg]];
          return { mesh: o.mesh, m, x: o.x };
        }),
      );
      return this;
    },
  };
}
export const REAL = (X) => `
#define PI 3.14159265
${RND}${BVH}${BRAND}
in vec2 uv;layout(location=0) out vec4 o;layout(location=1) out vec4 oA;layout(location=2) out vec4 oN;
uniform vec2 res,jit;uniform vec3 co,cx,cy,cz;uniform float fl,aper,foc,T;uniform int dbg;uniform sampler2D MASK;uniform int masked;
uniform sampler2D tN,tC,tO,tW,tK,tP;uniform vec4 LA[5];uniform vec3 LE[5];uniform vec4 oS,oG;uniform vec3 oE; /* the pearl: position, radius; the gold title: reach of the light, its strength, its gloss, how much shines through the strokes; the pearl's own light */uniform float skyZ,amb,gildK,shx;uniform float TG[6];uniform vec3 skyC; /* LA: radius, height, tube and direction of the ring lamps; LE: their colour */
const vec4 NA[7]=vec4[7](${['T0', 'C1', 'C2', 'C3', 'M', 'S', 'SP'].map((k) => `vec4(${X.n[k].slice(3).map((v) => v.toFixed(8))})`)});const vec3 NB[7]=vec3[7](${['T0', 'C1', 'C2', 'C3', 'M', 'S', 'SP'].map((k) => `vec3(${X.n[k].slice(0, 3).map((v) => v.toFixed(8))})`)});const vec4 CA=vec4(${X.c.slice(0, 4).map((v) => v.toFixed(8))});
vec4 u8(uint x){return vec4(float(x&255u),float((x>>8)&255u),float((x>>16)&255u),float(x>>24))/255.;}
struct Mat{vec3 F0;vec3 dif;float a;float coat;};
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float V1(float n,float a){float k=a*a;return 1./(n+sqrt(k+(1.-k)*n*n));}
vec3 brdf(vec3 n,vec3 v,vec3 l,Mat m){vec3 h=normalize(v+l);float nl=max(dot(n,l),0.),nv=clamp(dot(n,v),.02,1.),nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.);vec3 F=m.F0+(1.-m.F0)*pow(1.-vh,5.);float fc=(.04+.96*pow(1.-vh,5.))*m.coat;return ((m.dif*(1.-F.g)/PI+F*D(nh,m.a)*V1(nl,m.a)*V1(nv,m.a))*(1.-fc)+fc*D(nh,.13)*V1(nl,.13)*V1(nv,.13))*nl;}
float lu(vec3 c){return dot(c,vec3(.30,.59,.11));} float ss(float x,float a,float b){return smoothstep(a,b,x);} float rm(float x,float a,float b,float c,float d){return c+(d-c)*clamp((x-a)/(b-a),0.,1.);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);return mix(mix(mix(h2(a),h2(a+vec2(1,0)),f.x),mix(h2(a+vec2(0,1)),h2(a+vec2(1,1)),f.x),f.y),mix(mix(h2(b),h2(b+vec2(1,0)),f.x),mix(h2(b+vec2(0,1)),h2(b+vec2(1,1)),f.x),f.y),f.z);}
float pfb(vec3 p){float s=0.,a=.5,m=0.;for(int i=0;i<6;i++){s+=a*n3(p);m+=a;a*=.67;p=p*2.03+7.1;}return .5+(s/m-.5)*.92;}
const vec3 PO[7]=vec3[7](vec3(.150,.034,.026),vec3(.040,.056,.074),vec3(.030,.046,.036),vec3(.150,.105,.045),vec3(.018,.017,.016),vec3(.27,.245,.20),vec3(.12,.092,.068));
float tk(float pt,float k,float w){float a=mix(.69,.33,k);return smoothstep(a,a+w,pt);}
void shadeP(Hit h,vec3 rd,float px,out vec3 n,out vec3 ng,out Mat m){
 int j=h.tri*3;vec4 A=texelFetch(TR,tc(j),0),B=texelFetch(TR,tc(j+1),0),C=texelFetch(TR,tc(j+2),0);ivec3 id=ivec3(int(A.w),int(B.w),int(C.w))*2;uvec4 a0=texelFetch(AT,tc(id.x),0),b0=texelFetch(AT,tc(id.y),0),c0=texelFetch(AT,tc(id.z),0);uint fg=texelFetch(AT,tc(id.x+1),0).x,fb=texelFetch(AT,tc(id.y+1),0).x,fc=texelFetch(AT,tc(id.z+1),0).x;
 float w=1.-h.u-h.v;vec2 ua=uintBitsToFloat(a0.yz),ub=uintBitsToFloat(b0.yz),uc=uintBitsToFloat(c0.yz);vec2 U=ua*w+ub*h.u+uc*h.v;vec3 nl=deoct(a0.x)*w+deoct(b0.x)*h.u+deoct(c0.x)*h.v;vec3 obj=A.xyz+B.xyz*h.u+C.xyz*h.v;
 vec4 ma=u8(a0.w)*w+u8(b0.w)*h.u+u8(c0.w)*h.v;float hh=ma.x,rim=ma.y,pn=.4+.3*ma.z,front=float((fg>>6)&1u)*w+float((fb>>6)&1u)*h.u+float((fc>>6)&1u)*h.v;int pig=int(fg&7u),grp=int((fg>>4)&3u);float dk=float(fg>>8)/255.;
 int q=h.ins*6;vec3 i0=texelFetch(IN,ts(q),0).xyz,i1=texelFetch(IN,ts(q+1),0).xyz,i2=texelFetch(IN,ts(q+2),0).xyz;vec4 e0=texelFetch(IN,ts(q+3),0),e1=texelFetch(IN,ts(q+4),0),e2=texelFetch(IN,ts(q+5),0);mat3 Mi=transpose(mat3(i0,i1,i2)),Mf=inverse(Mi);
 int kind=int(e0.y),fl_=int(e0.z);float rnd=fract(e0.w+floor(u8(a0.w).w*255.)*.37);vec3 tone=e1.xyz;float ring=e1.w;vec3 lk=e2.xyz;
 ng=normalize(cross(Mf*B.xyz,Mf*C.xyz));if(dot(ng,rd)>0.)ng=-ng;n=normalize(transpose(Mi)*nl);if(dot(n,ng)<0.)n=-n;
 vec2 d1=ub-ua,d2=uc-ua;float det=d1.x*d2.y-d2.x*d1.y;vec3 tu=vec3(0),tv=vec3(0);if(abs(det)>1e-12){tu=Mf*(B.xyz*d2.y-C.xyz*d1.y)/det;tv=Mf*(C.xyz*d1.x-B.xyz*d2.x)/det;}
 bool cloud=kind>=1&&kind<=8;float lw=log2(max(px/.0001,1e-3)); /* the mip level where a texel is a tenth of a millimetre */
 vec2 u0=U*.34+rnd*vec2(37.1,91.7),un=U*.52+rnd*vec2(23.3,57.9),up=U*.30+rnd*vec2(7.7,3.1);float l0=max(0.,lw-.52),l1=max(0.,lw+.09);
 vec3 oc=textureLod(tO,u0,l0).rgb;float ol=lu(oc);float pt=pfb((obj+rnd*vec3(9,5,7))*21.);
 float edge=ss(pn,.508,.585),cav=ss(pn,.492,.43),ck=1.-ss(ol,.012,.055);vec3 bmp=vec3(0);
 if(cloud){int k=kind==1?0:kind==2?1:kind==3?2:kind==5?3:kind==8?4:kind==6?5:6;vec4 na=NA[k];vec3 nb=NB[k];vec2 s=U*na.xy+na.zw;s.x=nb.x<.9?clamp(fract(s.x),.001,.999)*nb.x:s.x;s.y=1.-(nb.y+nb.z*(1.-clamp(s.y,.004,.996)));vec3 t=textureLod(tN,s,clamp(log2(max(px/.0011,1e-3)),0.,5.)).rgb*2.-1.;vec3 T1=normalize(tu-n*dot(tu,n)),B1=normalize(tv-n*dot(tv,n));if(dot(tu,tu)>0.)n=normalize(mix(n,normalize(T1*t.x+B1*t.y+n*max(t.z,.2)),clamp(front,0.,1.)));}
 float age=float((fl_>>(grp>2?0:grp))&1);if(kind==12)age=0.;
 { /* relief of the wood grain */ float e=max(px,.00012)*10.;vec2 s=vec2(.34);float k=age>.5?.00016:.00050;float f=1./(1.+px*px/(.0006*.0006));if(f>.05&&dot(tu,tu)>0.){float hx=lu(textureLod(tO,u0+vec2(e,0)*s,l0).rgb)-ol,hy=lu(textureLod(tO,u0+vec2(0,e)*s,l0).rgb)-ol;float g=k*1.9*f/(e*.1);n=normalize(n-(normalize(tu)*hx+normalize(tv)*hy)*clamp(g,0.,3.));} }
 vec3 ow=oc*vec3(1.05,1.,.95)*(cloud?mix(tone,vec3(1),.35):tone);ow=mix(ow,vec3(.135,.095,.062)*tone,(1.-ss(ol,.012,.10))*.16);if(cloud)ow=mix(ow,vec3(rm(ol,.02,.34,.16,.46))*tone,.62);ow=mix(ow,ow*vec3(1.7,1.62,1.5),edge*.30);
 vec3 pl=textureLod(tP,up,max(0.,lw-.7)).rgb*tone*rm(ol,.04,.28,.80,1.10);float ch=tk(pt,lk.z,.07)*(1.-ck*.85)*(1.-edge*ss(pt,.47,.56)*.6);vec3 old=mix(ow,pl,ch*.92);
 vec3 rem=PO[pig]*rm(ol,.04,.30,.62,1.30);bool isg=pig==3;if(kind==5){vec2 s=U*CA.xy+CA.zw;vec3 cc=textureLod(tC,vec2(s.x,1.-388./2048.*(1.-clamp(s.y,.004,.996))),clamp(log2(max(px/.0011,1e-3)),0.,4.)).rgb;if(!isg)rem=mix(rem,mix(cc,vec3(lu(cc)),.10)*rm(ol,.04,.30,.55,1.10),front);}
 float kg=isg?tk(pt,lk.y,.045)*(1.-ck):0.,kp=isg?0.:tk(pt,lk.x,.045)*(1.-ck)*(1.-edge*.7),cover=max(kg,kp);old=mix(old,rem,cover*.88);
 if(cloud){old*=mix(vec3(1),vec3(.23,.205,.175),1.-ss(hh,.02,.55));old=mix(old,mix(tone,vec3(1),.4)*vec3(.74,.73,.69),max(edge,rim*.7)*ss(hh,.3,.8)*.42);}
 if(kind==9){int pi=fl_>>4;vec2 s=clamp(U,.002,.998);vec2 b=pi<24?vec2(float(pi%16)*512.+s.x*512.,392.+float(pi/16)*544.+(1.-s.y)*540.):vec2(float(pi-24)*1024.+s.x*1024.,1484.+(1.-s.y)*546.);old=textureLod(tC,vec2(b.x/8192.,1.-b.y/2048.),clamp(log2(max(px/(pi<24?.0008:.0009),1e-3)),0.,4.)).rgb*rm(ol,.05,.30,.82,1.08);}
 if(kind==10)old=vec3(.020,.075,.150)*rm(ol,.04,.30,.6,1.2)*(.8+.4*pt); /* the boards behind the pavilions: blue, today */ if(kind==12)old=vec3(.50,.385,.225)*rm(ol,.04,.30,.70,1.12)*.7; if(kind==13)old*=.55;
 old*=mix(vec3(1),vec3(.26,.225,.19),cav);old=mix(old,vec3(.215,.185,.150),ss(n.z,.20,.88)*ss(pt,.35,.62)*.60);
 vec3 nc=mix(textureLod(tW,un,l1).rgb,textureLod(tK,un,l1).rgb*1.44,dk);float nlu=lu(nc);vec3 rp=rnd<.22?mix(vec3(.92,1.66,1.10),vec3(.46,.66,.42),rnd/.22):rnd<.42?mix(vec3(.46,.66,.42),vec3(.74,1.22,.78),(rnd-.22)/.2):rnd<.62?mix(vec3(.74,1.22,.78),vec3(.27,.34,.25),(rnd-.42)/.2):rnd<.8?mix(vec3(.27,.34,.25),vec3(.56,.86,.56),(rnd-.62)/.18):mix(vec3(.56,.86,.56),vec3(1.,1.98,1.42),(rnd-.8)/.2);
 vec3 nw=nc*mix(rp,vec3(.62,.86,.58),.35);float s1=vn(vec2(U.x*1.8+rnd*131.,U.y*24.+rnd*73.)),s2=vn(vec2(U.x*3.6+rnd*129.,U.y*130.+rnd*51.));nw*=mix(.70,1.24,s1)*mix(.88,1.10,s2);nw=mix(nw,vec3(lu(nw)*1.35),.07)*rm(pt,.35,.65,.88,1.08);if(kind==11)nw=mix(nw,vec3(.285,.128,.044)*mix(.6,.88,rnd),.5);
 nw*=mix(vec3(1),vec3(.40,.29,.24),cav);nw=mix(nw,nw*vec3(1.5,1.4,1.3),edge*.20);if(cloud){nw*=mix(vec3(.84,.84,.86),vec3(.34,.25,.22),1.-ss(hh,.02,.55));nw=mix(nw,vec3(.300,.165,.090),ss(pt,.50,.62)*.30);}
 float oldm=kg*rm(ol,.04,.20,.30,.97)*(1.-cav*.8)*(cloud?ss(hh,.34,.78):1.);oldm=clamp(oldm*gildK,0.,1.);vec3 gold=mix(vec3(.72,.385,.105),vec3(1.,.660,.255),ss(pt,.4,.6));old=mix(old,gold*vec3(.58,.56,.50),oldm*.88);
 vec3 base=mix(old,nw,age);float me=(1.-age)*ss(oldm,.05,.5)*.95;m.dif=base*(1.-me);m.F0=mix(vec3(.026),base*1.6,me);m.a=mix(.80-oldm*.5,.42-.10*nlu,age);m.a*=m.a;m.a=max(m.a,.07);m.coat=age*.22;
 if(kind==9){m.dif=old;m.F0=vec3(.02);m.a=.6;m.coat=0.;}
}
vec3 direct(vec3 p,vec3 n,vec3 ng,vec3 v,Mat m){ vec3 s=vec3(0);vec2 x=rnd();float k0=rnd().x;for(int i=0;i<5;i++){ if(LE[i].r<=0.)continue;float f=6.2831853*fract(x.x+float(i)*.37),g=6.2831853*fract(x.y+float(i)*.61);vec3 c;if(i<3){float R=LA[i].x+LA[i].z*cos(g);c=vec3(R*cos(f),R*sin(f),LA[i].y+LA[i].z*sin(g));}else if(i==3){float r=LA[i].w*sqrt(fract(x.y+.3));c=LA[i].xyz+vec3(r*cos(f),r*sin(f),0.);}else{float z=fract(x.y+.7)*2.-1.,r=sqrt(1.-z*z);c=LA[4].xyz+LA[4].w*vec3(r*cos(f),r*sin(f),z);}
  vec3 d=c-p;float r2=dot(d,d),r=sqrt(r2);vec3 l=d/r;if(dot(n,l)<=0.||dot(ng,l)<=0.)continue;float w=i>=3?1.:mix(1.,smoothstep(-.55,.35,-l.z),LA[i].w);if(w<=0.)continue;vec3 e=LE[i]*w*brdf(n,v,l,m)/(r2+.012);if(max(e.r,max(e.g,e.b))<.0004)continue;Hit h;if(trace(p+ng*.00025,l,r-.001,true,h))continue;s+=e;} return s; }
/* the closing title: a line of gold hanging in the dark, strokes raised, lit by the pearl alone; the letters are as bright as the light that reaches them */
float sign_(vec3 ro,vec3 rd,float tm,out vec3 col,out vec3 n){ float dn=dot(rd,bN);if(bH.x<=0.||dn>-.01)return 0.;float t=dot(bC-ro,bN)/dn;if(t<=0.||t>tm)return 0.;vec3 p=ro+rd*t,q=p-bC;vec2 u=vec2(dot(q,bX)/bH.x*.5+.5,.5-dot(q,bY)/bH.y*.5)*BS;if(u.x<0.||u.y<0.||u.x>BS.x||u.y>BS.y)return 0.;
 float pu=t/(res.y*fl)/(2.*bH.x)*BS.x,l=max(0.,log2(pu*12.)),w=max(pu*.7,.10);float s=bsd(u,l).x,cv=smoothstep(-w,w,s);if(cv<.004)return 0.;vec2 dx=vec2(.45,0.);vec2 g=vec2(bsd(u+dx,l).x-bsd(u-dx,l).x,bsd(u+dx.yx,l).x-bsd(u-dx.yx,l).x)/.9;float b=1.-smoothstep(.0,2.6,s);
 float k=pfb(vec3(u*.42,3.)),lf=vn(u*.55+7.);n=normalize(bN-(bX*g.x-bY*g.y)*b*.95+(bX*(vn(u*.9)-.5)+bY*(vn(u*.9+31.)-.5))*.16);vec3 gd=mix(vec3(1.,.55,.17),vec3(1.,.66,.28),lf)*(.70+.60*k)*mix(1.,.72,smoothstep(3.2,5.,s));
 vec3 d=oS.xyz-p;float r=length(d),f=1./(1.+r*r/(oG.x*oG.x));f*=sqrt(f);vec3 L=normalize(d+bN*.45),v=-rd,h=normalize(L+v);float nl=max(dot(n,L),0.);col=gd*f*(oG.y*(oG.w+(1.-oG.w)*nl)+oG.z*pow(max(dot(n,h),0.),26.));return cv; }
void main(){ if(masked==1&&texelFetch(MASK,ivec2(gl_FragCoord.xy),0).a>.5)discard;
 vec2 px=(gl_FragCoord.xy+jit-.5*res)/res.y;vec3 rd=normalize(cx*(px.x+shx)+cy*px.y+cz*fl);vec2 u=rnd();float rr=sqrt(u.x)*aper;vec3 fp=co+rd*(foc/dot(rd,cz));vec3 ro=co+(cx*cos(6.2831853*u.y)+cy*sin(6.2831853*u.y))*rr;rd=normalize(fp-ro);
 oA=vec4(1);oN=vec4(0);vec3 c=vec3(0),th=vec3(1);float hole=1.,cone=1./(res.y*fl),dist=0.;
 for(int b=0;b<4;b++){ if(b==2){if((S&1)==1)break;th*=2.;} Hit h;bool hit=trace(ro,rd,b==0?40.:6.,false,h);
  if(b==0&&oS.w>0.){/* the pearl is drawn as a disc facing the lens, so it stays round at the edge of the frame */ float t=dot(oS.xyz-ro,cz)/dot(rd,cz);if(t>0.&&(!hit||t<h.t)){vec3 d=(ro+rd*t-oS.xyz)/oS.w;float q=1.-dot(d,d);if(q>0.){vec3 n=d-cz*sqrt(q);c+=th*oE*(.015+.985*smoothstep(.0,.55,q)*sqrt(q));oA=vec4(1);oN=vec4(n,1.);break;}}vec3 sc,sn;float cv=sign_(ro,rd,hit?h.t:1e9,sc,sn);if(cv>0.){c+=th*sc*cv;if(hit)th*=1.-cv;oA=vec4(mix(vec3(1.),vec3(.95,.62,.26),cv),1.);oN=vec4(sn*cv,1.);if(cv>.99&&hit)break;}}
  if(dbg==6){o=vec4(vec3((hit?h.t:40.)*.2),1.);return;}
  if(!hit){ float t=(skyZ-ro.z)/rd.z;vec2 q=ro.xy+rd.xy*t;vec2 a=abs(mat2(.89869,-.43857,.43857,.89869)*(q*vec2(1.,-1.)));bool sk=t>0.&&max(max(a.x,a.y),(a.x+a.y)*.70710678)<.905;if(b==0&&sk){hole=0.;oA=oN=vec4(0);}else if(sk)c+=th*skyC;else c+=th*amb*mix(vec3(.55,.75,1.),vec3(1.,.8,.6),.5+.5*rd.z);break; }
  dist+=h.t;vec3 p=ro+rd*h.t,n,ng;Mat m;shadeP(h,rd,dist*cone*(b==0?.7:4.),n,ng,m);vec3 v=-rd;if(dot(n,v)<.02)n=normalize(n+v*(.03-dot(n,v)));
  if(dbg==1){o=vec4(n*.5+.5,1.);return;}if(dbg==2){o=vec4(m.F0+m.dif,1.);return;}if(dbg==3){o=vec4(vec3(fract(float(h.ins)*.618),fract(float(h.tri)*.618),.3),1.);return;}
  if(b==0){oA=vec4(min(m.F0+m.dif,1.),1.);oN=vec4(n,1.);}
  int rg=int(texelFetch(IN,ts(h.ins*6+4),0).w);float tg=TG[rg<3?0:rg<5?1:rg==5?2:rg<8?3:rg==8?4:5];
  c+=min(th*tg*direct(p,n,ng,v,m),b==0?vec3(60.):vec3(2.));
  vec2 x=rnd();float q=rnd().x,nv=clamp(dot(n,v),.02,1.);vec3 F1=m.F0+(1.-m.F0)*pow(1.-nv,5.);float ps=clamp(dot(F1,vec3(.33))/(dot(F1,vec3(.33))+dot(m.dif,vec3(.33))+1e-4),.08,.95);vec3 tx=normalize(abs(n.z)<.99?cross(n,vec3(0,0,1)):cross(n,vec3(1,0,0))),ty=cross(n,tx);
  if(q<ps){float a=m.a,ct=sqrt((1.-x.x)/(1.+(a*a-1.)*x.x)),st=sqrt(max(0.,1.-ct*ct)),f=6.2831853*x.y;vec3 hh=normalize(tx*st*cos(f)+ty*st*sin(f)+n*ct),l=reflect(rd,hh);float nl=dot(n,l);if(nl<=0.||dot(l,ng)<=0.)break;float vh=clamp(dot(v,hh),0.,1.);vec3 Fr=m.F0+(1.-m.F0)*pow(1.-vh,5.);th*=Fr*clamp(4.*V1(nl,a)*V1(nv,a)*nl*vh/max(ct,.02),0.,1.4)/ps;rd=l;}
  else{float r=sqrt(x.x),f=6.2831853*x.y;rd=normalize(tx*r*cos(f)+ty*r*sin(f)+n*sqrt(max(0.,1.-x.x)));if(dot(rd,ng)<=0.)break;th*=m.dif/(1.-ps);}
  ro=p+ng*.00025;if(max(th.x,max(th.y,th.z))<.006)break; }
 if(any(isnan(c))||any(isinf(c)))c=vec3(0);o=vec4(min(c,vec3(60.)),hole);if(hole<.5)oA=oN=vec4(0);
}`;
