// Stars: the blue-black sky at the crown. Azurite ground, grey-white wisps, stars cut from thick gold leaf; the camera flies low while the sky slowly turns
import { LIB, TRACE } from './lib.js';
export const STAR =
  LIB +
  `
uniform vec3 key;uniform float keyK,hazeK,turn,swirl,trail,pearl;
uniform sampler2D SKY;uniform float txt,orbR,wide;uniform vec2 wave;uniform vec4 kb;uniform float warmK,lit;const float KS=1.25,APO=2.119; /* 1 on the chart = 87 / 1.62 centimetres; apothem of the octagonal board */
float hf(vec2 p){ return .008*fbm(p*3.)+.004*fbm(p*19.)-.006*smoothstep(.007,.0,abs(fbm(p*1.9+fbm(p*.8)*2.)-.5)); }
vec2 turnp(vec2 p){float r=length(p);return rot(turn-swirl*log(max(r,.02)))*p;}
vec3 sk(vec2 s){ /* distance to the edge of a star, a line or a character (positive inside the gold), in scene units */ vec2 m=rot(-.454)*s/KS;vec2 u=m/3.48+.5;vec3 e=any(greaterThan(abs(m),vec2(1.735)))?vec3(0):textureLod(SKY,u,0.).rgb;return (e-.5)*.02975; }
float oct(vec2 s){vec2 a=abs(rot(-.454)*s);return max(max(a.x,a.y),(a.x+a.y)*.70710678)-APO;}
float hgt(vec2 s,out vec3 c){ c=sk(s);vec3 k=smoothstep(vec3(-.0012),vec3(.0016),c);return hf(s)+max(.0065*k.x,max(.0034*k.y,.0036*k.z*txt))-.22*smoothstep(.0,.03,oct(s)-wide); }
float map(vec3 p){ vec2 s=turnp(p.xy);float d=p.z; gid=0; if(d<.05){vec3 c;d=p.z-hgt(s,c);d*=.55/(1.+swirl*.3);}else d=(d-.02)/(1.+swirl*.15);if(pearl>0.){float e=orb(p,key,orbR);if(e<d){gid=2;return e;}}return d; }
void surf(vec3 p,vec3 rd,float t,inout vec3 n,out Mat m){ vec2 s=turnp(p.xy);m.em=vec3(0); if(gid==2){m.dif=vec3(.02);m.F0=vec3(.04);m.a=.2;m.em=vec3(1.,.74,.42)*(7.+16.*pow(clamp(dot(n,-rd),0.,1.),1.5))*pearl;return;}
 float a=fbm(s*1.1+vec2(0.,1.3)),b=fbm(rot(.7)*s*vec2(.7,3.2)+fbm(s*1.8)*1.4); vec3 c=mix(vec3(.0035,.010,.032),vec3(.009,.050,.190),smoothstep(.34,.68,a)); c=mix(c,vec3(.10,.20,.30),smoothstep(.60,.86,b)*.45);c*=.6+.8*fbm(s*28.);float wear=smoothstep(.62,.72,fbm(s*9.+2.));c=mix(c,vec3(.040,.034,.028),wear*.45);
 float crk=smoothstep(.0045,.0,abs(fbm(s*1.9+fbm(s*.8)*2.)-.5));c*=1.-.8*crk;m.dif=c;m.F0=vec3(.035);m.a=.42+.3*fbm(s*9.);
 float o=oct(s);if(o>wide){m.dif=vec3(.030,.009,.005)*(.5+fbm(s*7.));m.a=.35;return;}
 vec3 k=sk(s);float w=max(.0005,.0011*t);k=smoothstep(vec3(-w),vec3(w),k);k.z*=txt;
 if(wide>.01){ float far=smoothstep(-.25,1.6,o);vec2 u=s*6.5;vec2 id=floor(u);float h=h2(id);vec2 q0=(fract(u)-.5-.32*(vec2(h2(id+7.),h2(id+3.))*2.-1.))/6.5;float dd=length(q0)-mix(.004,.015,h*h);k.x=max(k.x,step(.35,h2(id+19.))*smoothstep(w,-w,dd)*smoothstep(-.35,.1,o)); m.dif=mix(m.dif,vec3(.075,.030,.008)*(.35+1.5*b*b)*(.6+.8*fbm(s*28.)),far*warmK);k.y*=1.-.75*warmK; }float g=max(k.x,max(k.y*.92,k.z));float wr=fbm(s*46.);g*=1.-.55*smoothstep(.60,.74,fbm(s*17.+4.))*(1.-k.z*.7);
 vec3 gold=vec3(1.,.66,.26)*(.78+.4*wr);m.F0=mix(m.F0,gold,g);m.dif=mix(m.dif,vec3(.10,.055,.014),g);m.a=mix(m.a,.24+.16*vn(s*60.),g);vec2 q=s*44.;n=normalize(n+vec3(fbm(q)-.5,fbm(q+9.)-.5,0.)*.5*g);
 float r=length(p.xy),e=(r-wave.x)/.34;m.em=lit*(vec3(1.,.66,.28)*(k.x*2.6+k.y*.8+k.z*.9)+vec3(.004,.022,.085)*(.35+a))+vec3(1.,.60,.22)*(k.x*1.3+k.y*.55+k.z*1.0)*(wave.y*(exp(-e*e)+.16*smoothstep(.2,-.3,r-wave.x))+warmK*k.x*vec3(.20,.12,.045)*(.3+1.4*vn(s*3.+T*.25))); }
float T0(vec3 ro,vec3 rd){return .02;}
bool gone(vec3 ro,vec3 rd){return false;}
vec3 dome(vec3 d){ /* the sky turning: every star drags a gold arc, all of them centred straight ahead */ vec3 a=normalize(vec3(.10,1.,.24)),x=normalize(cross(a,vec3(0,0,1))),y=cross(x,a);float th=acos(clamp(dot(d,a),-1.,1.)),ph=atan(dot(d,y),dot(d,x))/6.2831853;vec3 c=vec3(0); for(int k=0;k<2;k++){float N=k==0?58.:131.,i=floor(th*N),f=fract(th*N)-.5,h=h2(vec2(i,3.+float(k)*7.));float n=ceil(1.5+sin(th)*(k==0?13.:30.)*(.4+.9*h));float u=(ph+turn*.16+h)*n,j=mod(floor(u),n);u=fract(u);float r=h2(vec2(i*1.7+j,j+11.+float(k)));if(r<.25)continue;float len=mix(.010*n/(6.2831853*sin(th)+.1),.25+.7*h2(vec2(j,i)),trail);float s=smoothstep(0.,.02+.5*len*trail,u)*smoothstep(len+.012,len,u);float wd=.10+.34*r*r*r;c+=mix(vec3(1.,.62,.24),vec3(.55,.75,1.),step(.86,h2(vec2(i,j))))*exp(-f*f/(wd*wd*.18))*s*(.08+1.9*r*r*r*r*r)*(k==0?1.:.5);} return c*smoothstep(-.01,.10,d.z); }
vec3 env(vec3 ro,vec3 d){return dome(d)*.55*step(0.,trail)*smoothstep(2.6,1.2,ro.z)+vec3(.0012,.004,.011)+(1.-warmK)*vec3(.02,.07,.14)*.25*exp(-abs(d.z)*7.)/* looking straight up from a stop on the website, leave this warm patch out; reflections keep it */+(1.-warmK)*step(wide*step(.1,ro.z),.01)*vec3(.9,.6,.32)*.35*smoothstep(.55,.95,d.z)*smoothstep(.2,1.,cos(atan(d.y,d.x)-1.2));}
vec3 directK(vec3 p,vec3 n,vec3 v,Mat m,float t){ vec3 c=key+sph(rnd())*orbR;vec3 d=c-p;float r=length(d);vec3 l=d/r;if(dot(n,l)<=0.)return vec3(0);return vec3(1.,.78,.50)*keyK*brdf(n,v,l,m)/(r*r+.25)*open(p+n*.004,l,r-orbR*1.4,40);}
vec3 direct(vec3 p,vec3 n,vec3 v,Mat m,float t){vec3 s=directK(p,n,v,m,t);if(kb.w>0.){vec3 d=kb.xyz+sph(rnd())*.35-p;float r=length(d);vec3 l=d/r;if(dot(n,l)>0.)s+=vec3(1.,.86,.66)*kb.w*brdf(n,v,l,m)/(r*r)*open(p+n*.004,l,.6,16);}return s;}
vec3 air(vec3 ro,vec3 rd,float tF,vec3 c){float tm=min(tF,14.);float t=tm*rnd().x;vec3 d=key-(ro+rd*t);float r2=dot(d,d);return c*exp(-.03*tm)+vec3(1.,.74,.44)*keyK*hazeK*.0011*tm/(r2+.08);}
` +
  TRACE(16, 120, 3);
