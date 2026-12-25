// The wheel: palaces seated on great wooden rings. Eleven tiers drawing in towards the top, each turning at its own pace.
// three uses: 1, the mirror and the city (water as a mirror, falling into the reflection, flying past the pavilions, the door); 2, the opening (each ring tilts into an armillary sphere); 0, at rest
import { LIB, TRACE } from './lib.js';
import { P } from './scroll.js';
import { G_, NR, ZC, cells } from './ring.js';
export const WHEEL = (v) =>
  `#define FOLD\n#define VAR ${v}\n` +
  LIB +
  `
uniform sampler2D HM;uniform vec3 key;uniform float keyK,keyS,lampOn,airK,orbR,ghost,wallK,runK,doorA,doorJ,fold,pd,calm;uniform vec4 rip;uniform float gate;
const int NR=11;const float ZC=${ZC.toFixed(1)};
const vec4 RG[NR]=vec4[NR](${G_.map((v) => `vec4(${v.map((x) => x.toFixed(7)).join()})`).join()}); /* per tier: radius, height, speed, starting angle */
const float NC[NR]=float[NR](${G_.map((_, i) => cells(i).toFixed(1)).join()});
const int LK[6]=int[6](0,1,3,5,7,9);
#if VAR==2
uniform mat3 RM[NR];uniform vec4 RP[NR]; /* per ring: its tilt; height of centre, scale, inverse scale, original height */
#endif
bool wo=true,nk=false; /* nk: while the pearl is above the water, do not mirror a second one */
float RR(float i){return RG[int(i)].x;} float ZZ(float i){return RG[int(i)].y;} float ringA(float i){vec4 g=RG[int(i)];return T*g.z+g.w;}
bool pavR(float i){return mod(i,2.)>.5||i<1.;}
float dg3(vec3 p){ float d=box(p-vec3(0,0,.14),vec3(.24,.24,.12))-.02; for(int k=0;k<3;k++){float f=float(k),z=.42+.40*f,h=.42+.36*f;vec3 q=p-vec3(0,0,z);float c=.13*smoothstep(h-.32,h,abs(q.y)),c2=.13*smoothstep(h-.32,h,abs(q.x));
 d=min(d,box(q-vec3(0,0,c*.5),vec3(.095,h,.13-c*.5))-.012);d=min(d,box(q-vec3(0,0,c2*.5),vec3(h*.9,.095,.13-c2*.5))-.012);d=min(d,box(vec3(q.x,abs(q.y)-h+.12,q.z-.21),vec3(.14,.14,.075))-.012);d=min(d,box(vec3(abs(q.x)-h*.9+.12,q.y,q.z-.21),vec3(.14,.14,.075))-.012);} return d*.88; }
/* ---- the palaces on the wheel, after the Longfu piece: double-eaved square halls and round pavilions in turn, galleries between, brackets packed under the eaves, a cloud-carved apron along the rim */
float hip(vec3 p,vec2 h,float z0,float rise,float run,float up,float tl){ vec2 e=h-abs(p.xy);float s=min(e.x,e.y),m=max(e.x,e.y),u=clamp(s/run,0.,1.),co=clamp(1.-m/(run*1.1),0.,1.);co*=co;float top=z0+rise*(.42*u+.58*u*u)+up*co*(1.-u);float c=e.x<e.y?p.y:p.x;float q=rep(c,tl)/(tl*.34);float rib=tl*.30*sqrt(max(0.,1.-q*q));rib=max(rib,.045*smoothstep(.045,.02,abs(e.x-e.y)));return max(max(p.z-top-rib,top-.07-p.z)*.62,-s-.06*co);}
float dou(float c,float o,float z){ float d=1e3;for(int k=0;k<3;k++){float f=float(k);d=min(d,box(vec3(c,o-.02-.055*f,z-.035-.075*f),vec3(.026+.036*f,.035+.045*f,.024)));}return d-.004;}
void V(inout float d,inout int id,float e,int i){if(e<d){d=e;id=i;}}
float arch(float u,float w,float z,float zt){ /* the hanging frieze, with brackets dropping at both ends */ float a=clamp(abs(u)/w,0.,1.);return max(z-zt,(zt-.05-.15*a*a*a*a-.02*abs(cos(a*9.4)))-z);}
float hallP(vec3 p,bool dr,out int id){ float d=1e3;id=14;vec3 q=p-vec3(0,.10,0);
 V(d,id,box(p-vec3(0,0,.08),vec3(1.30,.90,.08))-.008,14);
 float w=box(q-vec3(0,0,.68),vec3(.95,.52,.52)); 
#if VAR==1
 if(dr){w=max(w,-box(q-vec3(0,-.52,.56),vec3(.28,.16,.40)));V(d,id,box(q-vec3(0,-.40,.56),vec3(.30,.01,.42)),20);vec2 l=vec2(.28-abs(q.x),-(q.y+.53));float a=doorA*1.85;l=mat2(cos(a),-sin(a),sin(a),cos(a))*l;V(d,id,box(vec3(l.x-.137,l.y,q.z-.56),vec3(.135,.012,.39)),21);
  V(d,id,max(abs(max(abs(q.x)-.30,abs(q.z-.56)-.42))-.022,abs(q.y+.53)-.035),3);}
#endif
 V(d,id,w,12); vec2 a=abs(q.xy);
 float cx=min(abs(a.x-.38),abs(a.x-1.02)),cr=min(length(vec2(cx,a.y-.60)),length(vec2(a.x-1.02,a.y-.0)))-.045;V(d,id,max(cr,abs(q.z-.68)-.54),13);
 float rc=max(a.x-1.02,a.y-.60);V(d,id,max(abs(rc)-.040,abs(q.z-1.17)-.055),23); float uu=a.x<.38?a.x:abs(a.x-.70),ww=a.x<.38?.36:.30;V(d,id,max(max(arch(uu,ww,q.z,1.12),abs(a.y-.60)-.014),a.x-1.02)*.8,23);
 bool sx=a.x-1.02>a.y-.60;float c=rep(sx?q.y:q.x,.30);V(d,id,dou(c,rc,q.z-1.225),16);
 V(d,id,hip(q,vec2(1.44,1.02),1.46,.36,.52,.17,.088),11);
 V(d,id,box(q-vec3(0,0,2.02),vec3(.88,.46,.26)),12); float r2=max(a.x-.93,a.y-.51);V(d,id,max(abs(r2)-.018,abs(q.z-1.93)-.022),13);V(d,id,max(max(abs(r2)-.012,abs(q.z-1.86)-.08),abs(rep(sx?q.y:q.x,.12))-.016),13);
 V(d,id,max(abs(max(a.x-.88,a.y-.46))-.03,abs(q.z-2.24)-.04),23); V(d,id,dou(c,max(a.x-.88,a.y-.46),q.z-2.27),16);
 V(d,id,hip(q,vec2(1.28,.86),2.50,.56,.86,.17,.088),11);
 V(d,id,box(q-vec3(0,0,3.09),vec3(.46,.035,.055))-.012,11); vec3 o=vec3(a.x-.47,q.y,q.z-3.17);V(d,id,max(length(o.xz)-.10,abs(o.y)-.035),11); V(d,id,length(q-vec3(0,0,3.24))-.075,3); return d;}
float kiosk(vec3 p,out int id){ float d=1e3;id=14;vec3 q=p-vec3(0,.10,0);float r=length(q.xy),an=atan(q.y,q.x);
 V(d,id,max(r-1.02,abs(q.z-.08)-.08)-.008,14);V(d,id,max(r-.60,abs(q.z-.68)-.52),12); float s8=.7853982,b=rep(an+.3927,s8);V(d,id,max(length(vec2(r*cos(b)-.80,r*sin(b)))-.045,abs(q.z-.68)-.54),13);
 V(d,id,max(abs(r-.80)-.035,abs(q.z-1.17)-.055),23);float b2=rep(an,s8);V(d,id,max(arch(b2*.80,.28,q.z,1.12),abs(r-.80)-.014)*.8,23);
 float ta=6.2831853/18.;V(d,id,dou(rep(an,ta)*r,r-.80,q.z-1.225),16);
 float R=1.22,u=clamp((R-r)/.62,0.,1.),rb=.026*sqrt(max(0.,1.-pow(rep(an,6.2831853/64.)*r/.040,2.)))*smoothstep(.25,.6,r),top=1.46+.40*(.38*u+.62*u*u)+rb;V(d,id,max(max(q.z-top,top-rb-.07-q.z)*.62,r-R),11);
 V(d,id,max(r-.50,abs(q.z-1.98)-.24),12);V(d,id,max(abs(r-.50)-.03,abs(q.z-2.18)-.04),23);V(d,id,dou(rep(an,6.2831853/12.)*r,r-.50,q.z-2.21),16);
 R=.96;u=clamp((R-r)/R,0.,1.);top=2.44+.66*(.75*sqrt(u*(2.-u))*u+.25*u*u+.10*u)+rb*.9;V(d,id,max(max(q.z-top,top-rb-.08-q.z)*.55,r-R),11);
 V(d,id,min(length(q-vec3(0,0,3.20))-.10,max(r-.05,abs(q.z-3.06)-.10)),3); return d;}
float city(vec3 p,float j){ /* p.x along the ring, p.y outward, p.z up */ int id=13,k;float d=1e3,ax=abs(p.x);
 bool rd=mod(j,2.)>.5;float bn=box(p-vec3(0,.1,1.65),vec3(1.46,1.04,1.66));if(bn<.12){float e=rd?kiosk(p,k):hallP(p,VAR==1&&doorA>0.&&abs(j-doorJ)<.5,k);if(e<d){d=e;id=k;}}else d=bn;
 if(ax>.95){ /* gallery */ float y=p.y-.24,u=clamp((.46-abs(y))/.46,0.,1.);float q=rep(p.x,.088)/.030;float top=1.0+.30*(.5*u+.5*u*u)+.024*sqrt(max(0.,1.-q*q));V(d,id,max(max(p.z-top,top-.09-p.z)*.65,abs(y)-.46),11);V(d,id,box2(vec2(y,p.z-1.32),vec2(.03,.035))-.008,11);
  float c=rep(p.x-.17,.34);V(d,id,max(length(vec2(c,p.y+.10))-.026,abs(p.z-.55)-.42),13);V(d,id,max(arch(rep(p.x,.34),.16,p.z,.93),abs(p.y+.10)-.012)*.8,23);V(d,id,box2(vec2(p.y-.46,p.z-.55),vec2(.03,.45)),12);V(d,id,box2(vec2(p.y+.06,p.z-.06),vec2(.30,.06)),14);}
 /* railing and apron */ float f=p.y+1.13;if(abs(f)<.5&&p.z<.8){float c=rep(p.x-.26,.52);float g=rd?1.:step(.50,ax);if(g>.5||ax>.40){V(d,id,min(box(vec3(c,f,p.z-.19),vec3(.030,.030,.19)),length(vec3(c,f,p.z-.415))-.040),13);}if(g>.5){V(d,id,box2(vec2(f,p.z-.30),vec2(.022,.020)),13);V(d,id,max(box2(vec2(f,p.z-.14),vec2(.010,.10)),.02-abs(abs(rep(p.x,.52))-.12)),23);}}
 f=p.y+1.29;if(abs(f)<.4&&p.z<.5){float c=rep(p.x,.40);float lo=-.24-.075*sqrt(max(0.,1.-c*c/.036))+.03*smoothstep(.03,.0,abs(abs(c)-.185));V(d,id,max(max(lo-p.z,p.z-.03),abs(f)-.022)*.8,22);V(d,id,box2(vec2(p.y+1.27,p.z-.035),vec2(.055,.022))-.006,13);}
 gid=id;return d;}
float ring(vec3 p,float i,float r,float an){ float R=RR(i),z=p.z-ZZ(i);float a=an+ringA(i);float x=r-R; /* x < 0 faces the axis */
 float d=1e3;int id=0;
 vec2 q=vec2(a*round(R*.40),0.); float face=box2(vec2(x-1.4,z+1.0),vec2(1.35,.78))-.05; float hh=0.; if(face<.35){hh=texture(HM,vec2(q.x/6.2831853,(z*.40+x*.40+i*.31)/${P.toFixed(8)})).x;face-=2.2*hh-.05;face*=.58;} d=face;id=1;
 float m=box2(vec2(x-1.3,z+.02),vec2(1.55,.10))-.02;if(m<d){d=m;id=2;} m=box2(vec2(x-1.3,z+1.98),vec2(1.5,.11))-.02;if(m<d){d=m;id=2;} float n0=floor(R*6.2831853/.42);float ta=6.2831853/n0;float al=(a-ta*round(a/ta))*r;m=box(vec3(al,x+.28,z+.02),vec3(.12,.10,.09))-.01;if(m<d){d=m;id=3;}
 float n1=floor(R*6.2831853/2.3);ta=6.2831853/n1;al=(a-ta*round(a/ta))*r; vec3 g=vec3(al,x-1.0,z-.12);m=box(g-vec3(0,0,.75),vec3(1.16,1.28,.85));if(m<d){if(m<.25)m=dg3(g);if(m<d){d=m;id=4;}}
 m=box2(vec2(x-1.0,z-1.76),vec2(1.45,.12))-.02;if(m<d){d=m;id=2;}
 if(pavR(i)){float n2=NC[int(i)];ta=6.2831853/n2;float j=round(a/ta);al=(a-ta*j)*r;g=vec3(al,x-.8,z-1.9);m=box(g-vec3(0,-.12,1.5),vec3(2.7,1.30,1.86));if(m<d){int k=id;if(m<.25){m=city(g,mod(j+n2*4.,n2));k=gid;}if(m<d){d=m;id=k;}}}
 gid=id;return d; }
float gRing;vec3 gq;
float T0(vec3 ro,vec3 rd){return ro.y<-23.&&rd.y>0.?(-23.-ro.y)/rd.y+.05:fold>.5||doorA>0.?.004:.05;}
bool gone(vec3 ro,vec3 rd){return rd.z>0.&&doorA<=0.;}
vec3 loc(vec3 p,int k){
#if VAR==2
 vec3 q=RM[k]*(p-vec3(0,0,RP[k].x))*RP[k].z;q.z+=RP[k].w;return q;
#else
 return p;
#endif
}
float scl(int k){
#if VAR==2
 return RP[k].y;
#else
 return 1.;
#endif
}
float map(vec3 p){ float d=1e4;int id=0,near=0;float gi=0.;int nr[2]=int[2](-1,-1);vec3 nq[2];
 for(int k=0;k<NR;k++){vec3 q=loc(p,k);float bn=box2(vec2(length(q.xy)-RG[k].x-1.15,q.z-RG[k].y-1.65),vec2(1.85,3.85))*scl(k);if(bn>.6*scl(k)){if(bn<d){d=bn;id=1;gi=float(k);}}else if(near<2){nr[near]=k;nq[near++]=q;}}
 for(int j=0;j<near;j++){float i=float(nr[j]);vec3 q=nq[j];float e=ring(q,i,length(q.xy),atan(q.y,q.x))*scl(nr[j]);if(e<d){d=e;id=gid;gi=i;}}
 float w;if(wo){w=33.-length(p.xy);if(p.z>ZC-14.)w=abs(p.z-ZC)+8.;if(w-.5<d){if(w<1.1)w-=.5*smoothstep(.1,.0,abs(rep(atan(p.y,p.x),.1963))-.03);else w-=.5;}if(w<d){d=w;id=5;}w=p.z+.32;if(w<d){d=w;id=6;}} if(ghost<.5&&!(nk&&gB==0)){w=orb(p,key,orbR);if(w<d){d=w;id=7;}} gid=id;gRing=gi;return d; }
vec3 wn(vec2 p,float k){ /* water: a slight swell, and one spreading ring when the pearl touches it */ vec2 w=p*.9+T*.10;float r0=length(p);vec2 g=vec2((vn(w)-.5)*.016+(vn(w*3.1+4.)-.5)*.007+.004*sin(r0*3.-T*1.6)*p.x/(r0+1.),(vn(w+9.)-.5)*.016+(vn(w*3.1+7.)-.5)*.007+.004*sin(r0*3.-T*1.6)*p.y/(r0+1.))*k; if(rip.y>0.){float q=r0-rip.x;g+=p/max(r0,.05)*rip.y*exp(-q*q/(rip.z*rip.z))*sin(q*rip.w)/(1.+.12*r0)*smoothstep(0.,.4,r0);}return normalize(vec3(g,1.));}
vec3 WF(){return mix(vec3(.42,.36,.28),vec3(1.),calm);}
void pre(inout vec3 ro,inout vec3 rd,inout vec3 th){ oco=co;ocz=cz; wo=wallK>=1.||h2(gl_FragCoord.xy*.37+vec2(float(S)*3.7,float(F%211)*1.3))<wallK;
#if VAR==1
 if(gate>0.&&ro.z>gate&&rd.z<0.)ro+=rd*(gate-ro.z)/rd.z; /* looking down the throat of the gold vortex: rays start at the plane of the well mouth */
 if(fold<.5||rd.z>-.02)return;float t=(-.32-ro.z)/rd.z;vec3 p=ro+rd*t;if(length(p.xy)>23.2)return; if(pd>.5){float k=.05,e;for(int i=0;i<40;i++){e=orb(ro+rd*k,key,orbR);if(e<.002)return;k+=e;if(k>t)break;}nk=true;}
 rd=reflect(rd,wn(p.xy,1.-calm));rd.z=max(rd.z,.02);rd=normalize(rd);ro=p;th*=WF();tPre=t;oco=vec3(co.xy,-.64-co.z);ocz=vec3(cz.xy,-cz.z);
#endif
}
float cloudL(vec2 q){ /* the scroll lines on the apron */ vec4 h=texture(HM,vec2(q.x*2.2/6.2831853,q.y*2.2/${P.toFixed(8)}));return smoothstep(.45,.75,h.w);}
void surf(vec3 pw,vec3 rd,float t,inout vec3 n,out Mat m){ int id=gid;float i=gRing;m.em=vec3(0); if(id==7){ /* the guiding pearl */ m.dif=vec3(.02);m.F0=vec3(.04);m.a=.2;m.em=vec3(1.,.74,.42)*(7.+16.*pow(clamp(dot(n,-rd),0.,1.),1.5));return;} if(id==6){n=wn(pw.xy,1.-calm);m.dif=vec3(.004,.003,.002)*(1.-calm);m.F0=WF();m.a=mix(.035,.01,calm);return;}
 if(id==5){float a=atan(pw.y,pw.x);vec2 q=vec2(a*13.,pw.z*.42);vec4 h=texture(HM,vec2(q.x*.5/6.2831853,q.y*.5/${P.toFixed(8)}));float e=smoothstep(.30,.75,h.w);m.dif=mix(vec3(.006,.013,.034),vec3(.020,.060,.105),e)*(.5+.8*fbm(q*1.7));m.F0=vec3(.035);m.a=.5;return;}
 vec3 p=loc(pw,int(i));
#if VAR==2
 n=RM[int(i)]*n;
#endif
 float R=RR(i),an=atan(p.y,p.x)+ringA(i),r=length(p.xy),z=p.z-ZZ(i),a=an; vec3 q=vec3(a*R,r,p.z);
 /* timber: long grain following the ring, with an oily sheen */ float st=fbm(vec2(q.x*.55+i*7.,q.y*5.+q.z*5.));float gr=fbm(vec2(q.x*1.6,(q.z+q.y*.6)*26.+st*5.));float rg=abs(fract((q.z*1.5+q.y*1.1+st*1.3)*2.2)-.5)*2.; vec3 wood=mix(vec3(.10,.030,.010),vec3(.46,.190,.062),clamp(gr*.75+rg*.35-.1,0.,1.)); wood*=.7+.6*st;
 float dark=smoothstep(.35,.7,fbm(q.xz*.32+i*3.)); wood*=mix(1.,.42,dark); m.dif=wood;m.F0=vec3(.045);m.a=.20+.25*gr;
 vec2 gq=vec2(q.x*.9,q.z*22.);float g0=vn(gq),g1=vn(gq+vec2(0,.6));n=normalize(n+vec3(0,0,(g0-g1)*.10));
 float gold=0.; if(id==1){ /* ring beams: grey-olive ground, gold only along the ridges of the scrolls, silver-grey where it has rubbed away */ vec4 h=texture(HM,vec2(a*round(R*.40)/6.2831853,((z+r-R)*.40+i*.31)/${P.toFixed(8)}));float rd=smoothstep(.18,.58,h.w)*smoothstep(.012,.050,h.x),wr=fbm(q.xz*1.3+9.),w2=fbm(q.xz*5.+2.);m.dif=mix(vec3(.060,.056,.044),vec3(.20,.185,.145),w2)*(.35+.65*smoothstep(.0,.06,h.x));m.F0=vec3(.05);m.a=.42;float kp=smoothstep(.70,.54,wr);gold=rd*mix(.50,1.,kp);m.F0=mix(m.F0,vec3(.62,.58,.48),rd*(1.-kp)*.7);m.a=.36;} if(id==2&&n.z<-.6&&z<-1.){ /* the underside of a ring: black and red lacquer with one band of scrolling vine */ float x=r-R,u=a*round(R*.62);vec4 h=texture(HM,vec2(a*round(R*.44)/6.2831853,(x*.44+i*.43)/${P.toFixed(8)}));float ln=smoothstep(.50,.26,h.w)*smoothstep(.30,.42,x)*smoothstep(2.42,2.30,x);ln=max(ln,smoothstep(.030,.015,abs(x-.22))+smoothstep(.030,.015,abs(x-2.50))+smoothstep(.016,.006,abs(x-.32))+smoothstep(.016,.006,abs(x-2.40)));float wr=smoothstep(.70,.45,fbm(q.xy*.8+i*5.));m.dif=mix(m.dif,vec3(.060,.012,.007)*(.6+.8*st),.80);m.a=.24;ln=clamp(ln,0.,1.);gold=ln*(.45+.55*wr);if(runK>0.){float sp=0.;for(int k=0;k<2;k++){float w=fract(a/6.2831853*(mod(i,2.)>.5?1.:-1.)-T*(.040+.006*sin(i*2.3))+i*.37+float(k)*.5)*6.2831853;sp+=exp(-w*w*.9)+exp(-(6.2831853-w)*(6.2831853-w)*30.);}m.em+=vec3(1.,.50,.15)*3.4*ln*sp*runK*(.4+.6*wr);}}
 if(id==3)gold=.85;
 if(id>=11&&id!=20){float n2=NC[int(i)],ta=6.2831853/n2,j=round(a/ta);vec3 g=vec3((a-ta*j)*r,r-R-.8,z-1.9);vec2 er=normalize(p.xy);vec3 nl=vec3(dot(n.xy,vec2(-er.y,er.x)),dot(n.xy,er),n.z);bool rk=mod(j+n2*4.,2.)>.5;float gr2=fbm(vec2((g.x+g.y)*7.+j*3.,g.z*31.));float wr=fbm(vec2(g.x*2.3+j*5.,g.z*2.9+g.y*3.));float gm=smoothstep(.62,.30,fbm(vec2(g.x*1.1+j*7.,g.z*1.7+g.y)));vec3 red=mix(vec3(.12,.016,.006),vec3(.42,.075,.020),.45*gr2+.55*wr)*(1.-.45*gm);n=normalize(n+vec3(0,0,(gr2-.5)*.10));m.dif=red;m.F0=vec3(.045);m.a=.26+.2*gr2;gold=0.;
  if(id==11){float c=.5+.5*wr;m.dif=vec3(.052,.036,.028)*c;m.F0=vec3(.07,.055,.04);m.a=.24;float ed=smoothstep(-.2,-.6,nl.z);m.dif=mix(m.dif,red*.8,ed);}
  else if(id==14){m.dif=vec3(.30,.20,.12)*(.4+.7*wr);m.a=.35;}
  else if(id==16){float k=fract((g.z)*13.3);m.dif=mix(red*1.2,vec3(.50,.22,.07),step(.62,k));}
  else if(id==23){m.dif=red*.9;gold=.8*cloudL(vec2(g.x+g.y,g.z+j*.37)*1.25);}
  else if(id==22){float c=cloudL(vec2(g.x,g.z+.1));m.dif=red*1.15;gold=.75*c;}
  else if(id==12||id==21){ /* lattice doors: light comes through the lattice, not through the panel */ vec3 h=g-vec3(0,.10,0);bool ga=abs(g.x)>1.3||(abs(g.y-.46)<.05&&abs(g.x)>.95&&g.z<.98);float up=step(1.6,h.z);float w=rk&&!ga?rep(atan(h.y,h.x),.7853982/2.)*(up>.5?.50:.60):ga?rep(g.x-.0,.34):abs(nl.x)>.7?rep(h.y,.36):abs(h.x)<.37?abs(h.x)-.15:abs(h.x)-.70;if(!ga&&(!rk)&&abs(nl.x)<=.7&&abs(h.x)>=.37)w=rep(w,.27);
   float hw=rk&&!ga?.155:ga?.13:abs(nl.x)>.7?.15:abs(h.x)<.37?.115:.105,z0=up>.5?1.90:ga?.46:.58,z1=up>.5?2.16:ga?.84:.93;if(id==21){w=0.;hw=1.;z0=.50;z1=.90;vec2 l=vec2(.28-abs(h.x),-(h.y+.53));float an2=doorA*1.85;w=(cos(an2)*l.x+sin(an2)*l.y)-.137;hw=.105;}
   float fr=max(abs(w)-hw,max(z0-h.z,h.z-z1));float la=min(abs(rep(w+h.z,.058)),abs(rep(w-h.z,.058)))-.0075;float win=smoothstep(.002,-.002,fr)*smoothstep(.0,.004,la);float rim=smoothstep(.012,.006,abs(fr-.008));gold=.6*rim;float hz=(h.z-mix(.62,1.98,up))*4.,gl=.35+1.1*exp(-hz*hz-w*w*14.);m.em=vec3(1.,.40,.11)*2.6*win*lampOn*gl*(id==21?.6*(1.-.7*doorA):1.);m.dif*=1.-.6*win;
   if(fr>.02&&h.z<.5&&h.z>.2){float pn=smoothstep(.010,.004,abs(max(abs(w)-hw+.02,abs(h.z-.35)-.10)));gold=max(gold,.5*pn);}} }
 if(id==20){m.dif=vec3(0);m.F0=vec3(.02);m.em=vec3(.35,.62,.80)*1.2*min(doorA*2.,1.);}
 m.F0=mix(m.F0,vec3(1.,.64,.24)*.9,gold);m.dif=mix(m.dif,vec3(.01),gold);m.a=mix(m.a,.30,gold);
#if VAR==2
 n=n*RM[int(i)];
#endif
}
vec3 env(vec3 ro,vec3 d){return vec3(.006,.006,.008)+vec3(1.,.60,.28)*.16*smoothstep(.70,1.,d.z)*smoothstep(0.,300.,keyK)*wallK;}
vec3 lampW(int k,vec2 cs,float jr,vec3 lp){ /* the lamp before a pavilion door on ring k, in world space */ float R=RG[k].x,ph=cs.x-ringA(float(k));vec3 c=vec3(cos(ph),sin(ph),0.)*(R+.8+lp.y)+vec3(-sin(ph),cos(ph),0.)*lp.x+vec3(0,0,RG[k].y+1.9+lp.z);
#if VAR==2
 c.z-=RP[k].w;c=(c*RM[k])*RP[k].y+vec3(0,0,RP[k].x);
#endif
 return c;}
vec3 direct(vec3 p,vec3 n,vec3 v,Mat m,float t){ int gi=int(gRing),g0=gid;vec3 s=vec3(0);vec2 u=rnd(),u2=rnd(); vec3 c=key+sph(u)*orbR;vec3 d=c-p;float r=length(d);vec3 l=d/r;if(dot(n,l)>0.&&keyK>0.)s+=vec3(1.,.72,.44)*keyK*brdf(n,v,l,m)/(r*r+keyS)*open(p+n*.012,l,r-orbR*1.28,60);
 if(lampOn>0.){ int a=0;if(g0==5||g0==6){float b=1e3;for(int k=0;k<6;k++){float e=abs(RG[LK[k]].y+2.6-p.z);if(e<b){b=e;a=k;}}}else a=gi==0?0:(gi+1)/2; float w=1.7;if(u2.x>.6){w=5.;a+=u2.x>.8?1:-1;}if(a>=0&&a<6){int k=LK[a];vec3 q=loc(p,k);float ta=6.2831853/NC[k],an=atan(q.y,q.x)+ringA(float(k)),j=round(an/ta)+floor(u2.y*3.)-1.;vec2 e=rnd();c=lampW(k,vec2(j*ta,0.),0.,vec3((e.x-.5)*.8,-.72,.35+.55*e.y));float sc=scl(k);d=c-p;r=length(d);l=d/r;if(dot(n,l)>0.)s+=vec3(1.,.44,.15)*11.*lampOn*3.*w*sc*sc*brdf(n,v,l,m)/(r*r+.25*sc*sc)*open(p+n*.012,l,r-.10,40);}}
#if VAR==2
 if(runK>0.){l=normalize(vec3(-.55,.35,-.62));float k=dot(n,l);if(k>0.)s+=vec3(.20,.42,.62)*.85*runK*brdf(n,v,l,m)*open(p+n*.02,l,60.,26);}
#endif
#if VAR==1
 if(doorA>0.){float ta=6.2831853/NC[1];vec2 e=rnd();c=lampW(1,vec2(doorJ*ta,0.),0.,vec3((e.x-.5)*.5,-.46,.56+(e.y-.5)*.76));d=c-p;r=length(d);if(r<9.){l=d/r;if(dot(n,l)>0.)s+=vec3(.42,.74,.95)*2.8*smoothstep(0.,.5,doorA)*smoothstep(9.,5.,r)*brdf(n,v,l,m)/(r*r+.12)*open(p+n*.012,l,r-.04,34);}}
#endif
 return s; }
vec3 air(vec3 ro,vec3 rd,float tF,vec3 c){ float tm=min(tF,60.);vec3 acc=vec3(0);float tr=1.;for(int i=0;i<2;i++){float t=tm*(float(i)+rnd().x)/2.;vec3 p=ro+rd*t;float st=.0040*airK*tm/2.*(.5+vn(p.xy*.2+p.z*.25));float at=exp(-st);vec3 d=key-p;float r=length(d);acc+=tr*(1.-at)*vec3(1.,.70,.42)*keyK*.022/(r*r+min(keyS,12.))*open(p,d/r,r-orbR*1.28,34);tr*=at;}return c*tr+acc; }
` +
  TRACE(v === 2 ? 150 : 120, 170, 3, 0.7, 0.55);
