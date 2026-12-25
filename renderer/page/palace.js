// Clouds and palace: carved clouds in azurite and malachite make a sea with the palaces standing on it; out of the cloud, up under the eaves, into the hall and down its aisle. Metres, +y is ahead
import { LIB, TRACE } from './lib.js';
import { P } from './scroll.js';
export const PALACE = (inn) =>
  (inn ? '#define IN\n' : '') +
  LIB +
  `
#ifndef STK
#define STK .45
#define STA .15
#define AMPK .42
#endif
uniform sampler2D HM;uniform vec3 sun;uniform vec2 wv;uniform vec3 key;uniform float orbR,keyK,keyS,ghost;uniform float dustK,inK,camY,lampOn,mist,cloudZ,sunK,warm;
const float L=120.,LEN=108.;
vec4 hm(vec2 p){return texture(HM,vec2(p.x/(6.2831853*L),p.y/(${P.toFixed(8)}*L)));}
float billow(vec2 p){ float v=smoothstep(14.,95.,abs(p.x+10.*sin(p.y*.017)))*26.; float a=vn(p*.021+3.)*vn(p*.013+9.)*2.; float nearp=smoothstep(-75.,-16.,p.y); float h0=cloudZ-15.+v*(.42+a)*mix(1.,.55,nearp)+13.*vn(p*.030)*vn(p*.017+5.)*1.8*smoothstep(-24.,-110.,p.y)+11.*nearp+5.*smoothstep(12.,34.,abs(p.x))*smoothstep(-60.,-14.,p.y); /* cloud heads stacked layer on layer, like the graded bands of painted beams */ float k=h0/10.+.7*vn(p*.016+21.),f=fract(k),tk=smoothstep(-40.,-90.,p.y),u=clamp((f-STA)/(1.-STA),0.,1.); return h0+10.*(u*u*(3.-2.*u)-f)*STK*tk; }
vec4 hmS(vec2 p){ /* smooth interpolation close up, or steep edges show the pixels as stairs */ vec2 N=vec2(textureSize(HM,0)),u=vec2(p.x/(6.2831853*L),p.y/(${P.toFixed(8)}*L))*N-.5,i=floor(u),f=u-i;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/N,b=(i+1.5+w3/g1)/N;return g0.y*(g0.x*texture(HM,a)+g1.x*texture(HM,vec2(b.x,a.y)))+g1.y*(g0.x*texture(HM,vec2(a.x,b.y))+g1.x*texture(HM,b)); }
float cloud(vec3 p){ float h=billow(p.xy); if(p.z>h+22.)return (p.z-h-16.)*.8; vec3 e=p-co;return (p.z-h-L*.24*(gB==0&&dot(e,e)<6400.?hmS(p.xy).x:hm(p.xy).x))*AMPK; }
float dg(vec3 p){ /* one bracket set: three steps out, undersides rounded */
 float d=box(p-vec3(0,0,.12),vec3(.20,.20,.12)-.02)-.02; for(int k=0;k<3;k++){ float f=float(k),z=.36+.36*f,h=.36+.30*f; vec3 q=p-vec3(0,0,z); float cut=.10*smoothstep(h-.26,h,abs(q.x)),cu2=.10*smoothstep(h-.26,h,abs(q.y));
  d=min(d,box(q-vec3(0,0,cut*.5),vec3(h,.075,.11-cut*.5)));d=min(d,box(q-vec3(0,0,cu2*.5),vec3(.075,h,.11-cu2*.5))); vec3 e=vec3(abs(q.x)-h+.10,q.y,q.z-.18);d=min(d,box(e,vec3(.12,.12,.07)));e=vec3(q.x,abs(q.y)-h+.10,q.z-.18);d=min(d,box(e,vec3(.12,.12,.07))); } return d*.9; }
float lattice(vec2 p){ p*=1.; float s=.36; float a=abs(rep(p.x,s)),b=abs(rep(dot(p,vec2(.5,.8660254)),s)),c=abs(rep(dot(p,vec2(-.5,.8660254)),s)); return min(a,min(b,c))-.026; }
float screen(vec3 p){ /* p.x thickness, p.y width, p.z height; lattice doors, leaf by leaf */
 float w=rep(p.y,1.4),d; float fr=max(abs(p.x)-.07,.62-abs(w)); fr=max(fr,abs(p.z-3.5)-3.5); d=fr; float rl=min(abs(p.z-.12)-.12,min(abs(p.z-2.0)-.09,min(abs(p.z-2.55)-.07,abs(p.z-6.8)-.16)));d=min(d,max(rl,abs(p.x)-.07));
 d=min(d,max(abs(p.x)-.035,abs(p.z-1.3)-1.25)); float la=max(lattice(vec2(w,p.z)),abs(p.x)-.03);la=max(la,abs(p.z-4.7)-2.2);d=min(d,la);return max(d,p.z-7.);}
float lantern(vec3 p,out float em){ float r=length(p.xy);float an=atan(p.y,p.x);float rr=r*mix(1.,cos(mod(an+.5236,1.0472)-.5236),.8); float prof=.36+.07*cos(p.z*2.6); float bd=max(rr-prof,abs(p.z)-.50); em=bd; float d=bd; d=min(d,max(rr-.44,abs(abs(p.z)-.54)-.045)); d=min(d,max(rr-.20,abs(p.z-.68)-.09)); d=min(d,max(r-.012,abs(p.z-2.2)-1.5)); d=min(d,max(r-.06-.03*sin(p.z*60.),abs(p.z+.85)-.25)); return d*.85; }
float roof(vec3 p,float ye,float zeave,float run,float rise,float hx){ /* the pitched roof: eaves at ye, a concave curve, both ends turned up */
 float x=abs(p.x);float up=1.9*pow(clamp((x-hx*.62)/(hx*.38),0.,1.2),2.6);float s=clamp((p.y-ye)/run,-.02,1.);float back=clamp((2.*run+ye-p.y-ye+0.)/run,0.,1.);
 float z=zeave+up*(1.-s)+rise*(s*.52+.48*s*s); float tile=.075*sqrt(max(0.,1.-pow(rep(p.x,.52)/.17,2.))); float row=.03*fract((p.y-ye)*2.2); float top=z+tile+row*.6; float d=max((p.z-top)*.62,(z-.34-p.z)*.62); d=max(d,ye-p.y+0.);d=max(d,p.y-ye-run-.4);d=max(d,x-hx-up*.35);
 float cap=length(vec3(rep(p.x,.52),p.y-ye,p.z-zeave-up))-.15;cap=max(cap,x-hx); d=min(d,cap); float rd2=max(box2(vec2(p.y-ye-run,p.z-zeave-rise-.35),vec2(.38,.62))-.1,x-hx*.93);d=min(d,rd2); return d; }
vec4 collar(float a,float z){ /* lotus bands at the head and foot of a column. x gold, y petal, z height, w which petal */ float up=step(z,3.),y=up>.5?(z-.42)/.78:(6.95-z)/.95;if(y<-.16||y>1.06)return vec4(0); if(y<0.){float b=smoothstep(.035,.02,abs(y+.075)-.045);return vec4(b,0.,b,0.);} vec4 o=vec4(0);for(int j=0;j<2;j++){float u=a*12./6.2831853+.5*float(j),k=floor(u);u=fract(u)-.5;float h=j==0?y*1.02:(y-.0)*1.02;if(j==1)h=y; float top=j==0?.80:1.;float v=h/top;if(v>1.)continue;float w=.49*pow(1.-pow(v,2.6),.62)*(.86+.14*smoothstep(0.,.45,v));float d=w-abs(u);if(d<0.)continue;float rim=smoothstep(.0,.018,d)*smoothstep(.095,.075,d);float vein=smoothstep(.030,.012,abs(abs(u)-w*.42))*smoothstep(.72,.60,v);float bud=smoothstep(1.,.75,length(vec2(u/.085,(v-.30)/.24)));return vec4(max(rim,max(vein*.9,bud)),1.,max(rim,max(vein*.6,bud))*.8+.35,mod(k+float(j),2.));} return o; }
float hall(vec3 p){
 float d=1e4; float ax=abs(p.x); 
 float yq=p.y-6.*clamp(round(p.y/6.),0.,LEN/6.); float cxq=abs(ax-8.)-3.;            /* columns at 5 and 11 to either side */
 vec2 cq=vec2(cxq,yq); float cr=length(cq); float col=cr-.44+.02*p.z/8.; col=max(col,abs(p.z-4.1)-4.1); if(col<.12){ float a=atan(cq.y,cxq*sign(p.x)); col-=.022*collar(a,p.z).z;col*=.7; }
 U(d,col,1); U(d,max(cr-.74+.35*smoothstep(.0,.42,p.z),abs(p.z-.2)-.22)*.8,2);
 if(p.y>-.8&&p.y<LEN+1.){
  float bz=box2(vec2(abs(ax-8.)-3.,p.z-8.35),vec2(.24,.36));U(d,bz,3); float bx=max(box2(vec2(yq,p.z-8.55),vec2(.27,.44)),ax-14.);U(d,bx,3);
  vec3 g=vec3(abs(ax-8.)-3.,rep(p.y,2.),p.z-8.75);float bn=box(g-vec3(0,0,.75),vec3(1.,1.,.80));if(bn<d){if(bn>.25)U(d,bn,4);else U(d,dg(g),4);}
  if(p.z>8.8){float cz1=10.35; vec2 c2=vec2(rep(p.x,1.5),rep(p.y,1.5)); float gr=max(.75-.11-min(.75-abs(c2.x),.75-abs(c2.y))-.64+.0,0.); float cof=max(cz1-.0-p.z,-1.); float ribs=max(min(abs(abs(c2.x)-.75),abs(abs(c2.y)-.75))-.10,abs(p.z-cz1+.12)-.16); U(d,min(ribs,abs(p.z-cz1-.1)-.05),5);}else U(d,10.0-p.z,5);
  bn=abs(ax-11.)-.10;if(bn<d){if(bn>.3)U(d,bn,6);else U(d,screen(vec3(ax-11.,p.y,p.z)),6);} U(d,max(abs(ax-11.)-.10,abs(p.z-7.55)-.55),3);
  vec3 q=vec3(ax-3.3,rep(p.y-3.,6.),p.z-5.6);bn=box(q-vec3(0,0,1.3),vec3(.47,.47,2.45));if(bn<d){if(bn>.3)U(d,bn,8);else{float em;float ln=lantern(q,em);U(d,ln,em<ln+.004?7:8);}}
 }
 float yw=p.y-36.*clamp(round(p.y/36.),0.,3.); float wall=max(abs(yw)-.22,max(-(box2(vec2(p.x,p.z-3.4),vec2(3.15,3.8))),p.z-8.4)); wall=max(wall,ax-11.); if(p.y<20.)wall=max(wall,-(box2(vec2(abs(p.x)-8.,p.z-3.6),vec2(2.4,3.2)))); U(d,wall,9);
 float tr=max(abs(abs(box2(vec2(p.x,p.z-3.4),vec2(3.25,3.9)))-.0)-.14,abs(yw)-.34);tr=max(tr,-p.z);U(d,tr,10);
 if(p.y<20.){ vec3 s=vec3(abs(ax-8.)-1.2,p.y,p.z);s=vec3(p.y,ax-8.,p.z);U(d,max(screen(s),abs(ax-8.)-2.4),6); }
 return d; }
float front(vec3 p){ float d=1e4; U(d,box(p-vec3(0,LEN*.5-6.,-8.),vec3(24.,LEN*.5+6.5,8.)),13); float fb=box(p-vec3(0,3.,10.),vec3(24.5,16.,14.));if(fb>4.){U(d,fb,13);return d;} if(p.z<6.8&&p.y>2.)return d;
 float bn;
 bn=box(p-vec3(0,0,11.7),vec3(21.8,5.7,3.5));if(bn<d){if(bn>1.)U(d,bn,11);else U(d,roof(p,-5.2,8.9,10.,5.2,21.),11);} bn=box(p-vec3(0,3.,19.4),vec3(17.8,4.7,4.3));if(bn<d){if(bn>1.)U(d,bn,11);else U(d,roof(p,-1.2,15.6,8.,6.6,17.),11);}
 U(d,max(box2(vec2(p.y-1.2,p.z-14.2),vec2(.3,1.9)),abs(p.x)-14.),12);
 vec3 g=vec3(rep(p.x,1.45),p.y+3.4,p.z-7.7);if(p.z>6.5&&p.z<10.)U(d,max(dg(g),abs(p.x)-16.),4); g=vec3(rep(p.x,1.45),p.y-.3,p.z-14.3);if(p.z>13.&&p.z<17.)U(d,max(dg(g),abs(p.x)-14.),4);
 U(d,max(box2(vec2(p.y+3.4,p.z-7.25),vec2(.22,.42)),abs(p.x)-16.),3);
 float cx1=abs(abs(abs(p.x)-8.)-3.);float c=length(vec2(cx1,p.y+3.4))-.42;c=min(c,length(vec2(abs(p.x)-16.,p.y+3.4))-.42);U(d,max(c,abs(p.z-3.6)-3.6),1);
 vec3 q=vec3(abs(p.x)-8.,p.y+3.4,p.z-5.6);bn=box(q-vec3(0,0,1.3),vec3(.6,.6,3.));if(bn<d){if(bn>.4)U(d,bn,8);else{float em;float ln=lantern(q*.8,em)/.8;U(d,ln,em/.8<ln+.004?7:8);}}
 float ry=box2(vec2(p.y+11.8,p.z-.62),vec2(.07,.40));ry=min(ry,box2(vec2(p.y+11.8,p.z-1.12),vec2(.12,.07)));float po=box(vec3(rep(p.x,2.2),p.y+11.8,p.z-.75),vec3(.14,.14,.75));po=min(po,length(vec3(rep(p.x,2.2),p.y+11.8,p.z-1.62))-.17);ry=min(ry,po);ry=max(ry,3.6-abs(p.x));ry=max(ry,abs(p.x)-23.8);U(d,ry,14);
 return d; }
float upper(vec3 p){ /* the tall pavilion stacked behind the hall */ float b=box(p-vec3(0,34.,40.),vec3(33.,24.,25.));if(b>2.)return b;float d=1e4;gid=11; for(int i=0;i<3;i++){float f=float(i);vec3 q=p-vec3(0,14.+6.*f,24.+12.5*f);float hx=30.-6.*f; U(d,roof(q,-3.,0.,9.,6.2,hx),11); U(d,max(box2(vec2(q.y-1.4,q.z+3.2),vec2(.4,5.6)),abs(p.x)-hx+5.),17); vec3 g=vec3(rep(p.x,1.9),q.y-.35,q.z+.45);float bn=max(abs(q.z-.75)-1.6,abs(q.y-.35)-1.6);if(bn<d&&abs(p.x)<hx-4.)U(d,max(dg(g*.7)/.7,bn-.4),4); float cx=length(vec2(rep(p.x,5.),q.y-.7))-.42;U(d,max(max(cx,abs(q.z+4.)-4.),abs(p.x)-hx+5.),1); } return d; }
float tower(vec3 p){ vec2 c=floor(p.xy/90.);vec2 q=mod(p.xy,90.)-45.; float r1=h2(c+3.1),r2=h2(c+17.7); if(abs((c.x+.5)*90.)<60.||r1<.22||p.y>150.)return max(46.-max(abs(q.x),abs(q.y)),6.); q-=(vec2(r1,r2)-.5)*24.; float s=15.+20.*r2*r1; vec3 w=vec3(q,p.z-cloudZ+4.-10.*r2-.02*abs((c.x+.5)*90.))/s; float bd=length(vec3(w.xy,w.z-1.2))-2.3; if(bd>.4)return min(bd*s,46.-max(abs(q.x),abs(q.y))+14.);
 float an=atan(w.y,w.x),r0=length(w.xy),sec=PI/4.,af=abs(mod(an+sec*.5,sec)-sec*.5),r=r0*mix(1.,cos(af)/cos(sec*.5),.8),d=1e3;float cor=pow(af/(sec*.5),4.);int id=11;
 for(int i=0;i<3;i++){float f=float(i),R=1.-.22*f,z0=.55+f*.62;float x=clamp(r/R,0.,1.2);float top=z0+.40*pow(max(0.,1.-x),1.7)*(i==2?2.2:1.)+.10*cor*smoothstep(.5,1.,x);float e=max(abs(w.z-top+.03)-.035-.012*pow(abs(sin(an*28.)),.5),r-R)*.5;if(e<d){d=e;id=11;}e=max(r0-R*.62,abs(w.z-z0+.30)-.34);if(e<d){d=e;id=15;}}
 float fin=max(r0-.028,abs(w.z-2.75)-.22);fin=min(fin,length(w-vec3(0,0,2.72))-.075);if(fin<d){d=fin;id=18;}float bs=max(r0-1.2,abs(w.z+.4)-.35);if(bs<d){d=bs;id=13;}gid=id;return d*s; }
float map0(vec3 p){ float d=1e4;gid=0; int g;float e;
#ifdef IN
 d=60.; e=max(p.z,p.y-LEN-.4);U(d,e,13); if(p.y<LEN+3.&&abs(p.x)<16.){g=gid;e=hall(p);if(e<d)d=e;else gid=g;} return d;
#else
 if(p.y<LEN-2.&&(p.y<2.||abs(p.x)>13.))d=cloud(p);
 float b=box(p-vec3(0,LEN*.5,5.),vec3(26.,LEN*.5+13.5,21.)); if(b>3.){U(d,b,13);} else {g=gid;e=front(p);if(e<d)d=e;else gid=g; if(p.z<11.5&&p.y>-2.&&abs(p.x)<15.){g=gid;e=hall(p);if(e<d)d=e;else gid=g;} else if(p.y>2.&&abs(p.x)<15.)U(d,p.z-10.9,5);else if(abs(p.x)<15.&&p.z<11.5){U(d,max(-p.y-.9,.05),9);} }
 if(p.z>10.&&p.y>-60.){g=gid;e=upper(p);if(e<d)d=e;else gid=g;} else if(p.z>-40.){e=length(vec2(max(12.-p.z,0.),max(-(p.y-10.),0.)))+.6;if(p.z<=10.&&e<d&&p.y>6.){U(d,e,11);} else if(e<d)U(d,e,11);}
 if(p.y<-13.||abs(p.x)>26.){g=gid;e=tower(p);if(e<d)d=e;else gid=g;} return d;
#endif
}
float map(vec3 p){ float d=map0(p);if(orbR>0.&&ghost<.5){float e=max(orb(p,key,orbR),p.y-LEN-.3);if(e<d){d=e;gid=19;}}return d; } /* the guiding pearl; past the hall door the next scene takes over drawing it */
float lampK(float y){float e=max(camY+34.,70.);return lampOn*smoothstep(e,e-18.,y);} /* the lamps in the front half are always lit, so there is depth to see from outside */
vec3 bump(vec3 n,vec3 g,float k){return normalize(n-k*(g-n*dot(g,n)));}
float runw(float y){float a=0.;for(int i=0;i<2;i++){float q=y-wv.x-34.*float(i)+34.;a+=exp(-q*q*(q>0.?.35:.030));}return a*wv.y;}
void surf(vec3 p,vec3 rd,float t,inout vec3 n,out Mat m){ int id=gid; m.F0=vec3(.04);m.dif=vec3(.2);m.em=vec3(0);m.a=.4; if(id==19){m.dif=vec3(.02);m.F0=vec3(.04);m.a=.2;m.em=vec3(1.,.74,.42)*(7.+16.*pow(clamp(dot(n,-rd),0.,1.),1.5));return;} float fine=fbm(p.xy*3.+p.z*2.7);
 if(id==0){ vec4 h=hm(p.xy);float R=h.w;float k=fract(h.y*.618),e=fbm(p.xy*.35); vec3 A=k<.50?vec3(.010,.060,.26):k<.88?vec3(.008,.150,.115):vec3(.26,.030,.016); vec3 B=k<.50?vec3(.07,.30,.68):k<.88?vec3(.08,.50,.36):vec3(.66,.20,.11); float g=clamp(R*1.05+.10*(fine-.5),0.,1.);
  vec3 c=mix(A,B,smoothstep(.15,.62,g));c=mix(c,vec3(.72,.70,.62),smoothstep(.62,.82,g)); c*=.75+.5*fbm(p.xy*1.7); float line=smoothstep(.86,.95,g); float worn=smoothstep(.56,.66,fbm(p.xy*.9+4.)); c=mix(c,c*.6+vec3(.02,.024,.022),worn*.5); line*=1.-worn*.8; m.dif=mix(c,vec3(.20,.098,.020),line);m.F0=mix(vec3(.035),vec3(1.,.62,.22),line);m.a=mix(.62,.26,line); vec2 q=p.xy*2.3;float w0=fbm(q),wx=fbm(q+vec2(.05,0)),wy=fbm(q+vec2(0,.05));n=normalize(n-vec3(wx-w0,wy-w0,0)*2.2); }
 else if(id==1){ float gz=1.; vec2 cq=vec2(abs(abs(p.x)-8.)-3.,p.y-6.*round(p.y/6.)); float a=atan(cq.y,cq.x*sign(p.x)); vec4 cl=collar(a,p.z);float g=cl.x,rg=.55+.45*cl.z; vec3 lac=vec3(.36,.022,.010)*(.65+.6*fbm(vec2(a*4.,p.z*.8))); m.dif=mix(lac,vec3(.05,.022,.006),g);m.F0=mix(vec3(.05),vec3(1.,.64,.24)*(.28+.72*rg),g);m.a=mix(.16+.18*fine,.28,g); if(cl.y>.5)m.dif=mix(mix(vec3(.010,.060,.17),vec3(.012,.13,.075),cl.w),m.dif,g); }
 else if(id==2||id==13||id==14){ float v=fbm(p.xy*.8+p.z);m.dif=vec3(.50,.47,.42)*(.55+.5*v);m.a=.45; if(id==13&&n.z<.4&&p.z<0.){ /* the plinth, in panels of white marble */ vec2 q=vec2(abs(n.y)>.5?p.x:p.y,-mod(-p.z,2.9));float u=abs(rep(q.x,2.6)),z=q.y;float ln=smoothstep(.06,.02,abs(u-1.3))+smoothstep(.05,.015,abs(abs(z+1.15)-.62))*step(u,1.12)+smoothstep(.05,.015,abs(u-1.10))*step(abs(z+1.15),.62)+smoothstep(.05,.02,abs(z+.28))+smoothstep(.05,.02,abs(z+2.1)); vec4 h=texture(HM,vec2(q.x*.42/6.2831853,z*.42/${P.toFixed(6)})); m.dif=vec3(.62,.58,.50)*(.62+.5*v)*(1.-.62*clamp(ln,0.,1.))*(step(u,1.08)*step(abs(z+1.15),.60)>.5?.55+.6*h.w:1.);} if(id==13&&n.z>.7){ vec2 q=p.xy/1.1;vec2 f=abs(fract(q)-.5);float s=smoothstep(.47,.495,max(f.x,f.y));float k=h2(floor(q)); m.dif=vec3(.030,.026,.024)*(.7+.6*k)*(1.-.6*s);m.F0=vec3(.055);m.a=.045+.10*fbm(p.xy*1.4)*fbm(p.xy*.31)+.4*s; vec2 w=p.xy*.55;n=normalize(n+vec3(vn(w+k*9.)-.5,vn(w+7.+k*5.)-.5,0)*.010); } }
 else if(id==3||id==9){ vec2 q=abs(n.x)>.6?p.yz:p.xz; if(abs(n.z)>.7)q=vec2(abs(p.x)>9.?p.y:p.x,p.z); if(id==9){ m.dif=vec3(.30,.020,.010)*(.65+.6*fbm(q*vec2(.8,.8)));m.a=.20+.12*fine; float st=smoothstep(.016,.0,abs(abs(q.y-6.)-1.9)-.006);m.F0=mix(vec3(.045),vec3(1.,.64,.24),st); }
  else { float zc=q.y<7.95?(p.y<-2.?7.25:7.55):8.45,hh=q.y<7.95?(p.y<-2.?.42:.55):.46; float w=(q.y-zc)/hh,u=q.x/hh; float bay=floor(u/9.);float ub=abs(rep(u-4.5,9.)); vec3 A=mod(bay,2.)<.5?vec3(.010,.050,.17):vec3(.010,.105,.075),B=mod(bay,2.)<.5?vec3(.010,.105,.075):vec3(.010,.050,.17); float ln=0.;vec3 c=A; float hx=ub-2.6-.45*(1.-abs(w)); if(hx>0.){ c=B; float r=length(vec2(rep(ub-3.4,1.7),w)); float an=atan(w,rep(ub-3.4,1.7)); float pet=r-.62-.07*abs(cos(an*5.)); c=mix(c,A*1.6,smoothstep(.02,.0,pet)); ln+=smoothstep(.05,.02,abs(pet))+smoothstep(.22,.18,r); c=mix(c,vec3(.55,.56,.50),smoothstep(.05,.02,abs(r-.40))*.8);} else { vec4 h=texture(HM,vec2(q.x*.5/6.2831853,q.y*.5/${P.toFixed(6)})); ln+=smoothstep(.45,.62,h.w)*smoothstep(.3,.7,h.y)*step(abs(w),.62); } ln+=smoothstep(.07,.03,abs(hx))+smoothstep(.07,.03,abs(abs(w)-.84)); c=mix(c,vec3(.55,.56,.50),smoothstep(.10,.06,abs(hx-.16))*.7);
   ln=clamp(ln,0.,1.)*smoothstep(.72,.50,fine); m.dif=mix(c*(.65+.7*fine),vec3(.01),ln);m.F0=mix(vec3(.04),vec3(1.,.66,.26),ln);m.a=mix(.40,.26,ln); } }
 else if(id==12||id==17){ vec2 q=vec2(rep(p.x,1.45),p.z-14.0); if(id==17)q.y=mod(p.z-24.+8.65,12.5)-6.25; float la=lattice(q*1.6)/1.6; float fr=max(abs(q.x)-.58,abs(q.y)-1.25); float win=step(fr,0.)*step(0.,la-.004); m.dif=mix(vec3(.26,.024,.011),vec3(.10,.05,.02),win);m.em=vec3(1.,.46,.15)*.75*lampOn*win*(.6+.5*exp(-q.y*q.y));m.a=.3; if(fr>0.&&fr<.05)m.F0=vec3(1.,.64,.24); }
 else if(id==4){ float k=fract(p.z*1.385+.1);vec3 A=mix(vec3(.010,.060,.19),vec3(.012,.12,.085),step(.5,fract((abs(n.y)>.5?p.x:p.y)/2.9+floor(p.z*2.77)*.5))); m.dif=A*(.6+.8*fine); float e=smoothstep(.10,.03,min(k,1.-k)); m.dif=mix(m.dif,vec3(.50,.50,.44),e*.55); if(n.z<-.6){m.dif=vec3(.24,.03,.014);} m.a=.42; }
 else if(id==5){ vec2 q=vec2(rep(p.x,1.5),rep(p.y,1.5));float r=length(q);float a=atan(q.y,q.x);float ln=smoothstep(.03,.0,abs(r-.50)-.012)+smoothstep(.03,0.,abs(r-.22-.06*cos(a*8.))-.010);ln=clamp(ln,0.,1.);m.dif=mix(r<.5?vec3(.012,.06,.18):vec3(.012,.10,.07),vec3(.01),ln);m.F0=mix(vec3(.04),vec3(1.,.66,.26),max(ln,step(p.z,10.22)*.5));m.a=.35; }
 else if(id==6||id==10){ float g=0.; if(id==6&&p.z<2.4){vec4 h=texture(HM,vec2(p.y*.46/6.2831853+p.x*.03,p.z*.46/${P.toFixed(6)}));g=smoothstep(.40,.85,h.w)*smoothstep(.028,.050,h.x)*step(.35,p.z)*step(p.z,1.85);} float w=fbm(vec2(p.y*9.,p.z*.9)+p.x*9.);m.dif=mix(vec3(.24,.028,.012)*(.6+.8*w),vec3(.02),g);m.F0=mix(vec3(.05),vec3(1.,.64,.24),max(g,id==10?.85:0.));m.a=id==10?.30:.24; if(id==10){vec4 h=texture(HM,vec2(p.z*.62/6.2831853,((abs(n.y)>.5?p.x:p.y)+.3)*.62/${P.toFixed(6)}));float k=smoothstep(.25,.72,h.w);m.F0*=mix(.22,1.,k);m.dif=mix(vec3(.10,.014,.006),m.dif,k);m.a=mix(.5,.26,k);} }
 else if(id==7){ float y=p.y;float k=p.y<-1.?lampOn:lampK(floor(y/6.)*6.+3.); vec3 q=vec3(abs(p.x)-3.3,rep(p.y-3.,6.),p.z-5.6);if(p.y<-1.)q=vec3(abs(p.x)-8.,p.y+3.4,p.z-5.6)*.8; float an=atan(q.y,q.x);float rib=smoothstep(.04,.10,abs(fract(an/1.0472+.5)-.5)*1.)*0.+1.; float fr=smoothstep(.46,.49,abs(fract(an/1.0472)-.5)); float tone=.55+.6*exp(-q.z*q.z*5.)+.25*(fbm(vec2(an*3.,q.z*6.))-.5); m.em=vec3(1.,.44,.13)*2.1*k*tone*(1.-fr*.95);m.dif=vec3(.25,.12,.05); }
 else if(id==8||id==18){m.F0=vec3(1.,.64,.24)*.8;m.dif=vec3(.02);m.a=.3;}
 else if(id==11){ float g=fbm(p.xy*.7);m.dif=vec3(.016,.085,.055)*(.55+.9*g);m.F0=vec3(.06);m.a=.16+.2*fine; if(p.z>21.||n.z<-.2){m.dif=vec3(.22,.03,.015);} }
 else if(id==15){ float an=atan(p.y,p.x);m.dif=vec3(.25,.03,.012);m.em=vec3(1.,.48,.16)*2.2*lampOn*step(.35,fract(p.x*.9))*step(.35,fract(p.y*.9))*step(.25,fract(p.z*.45)); }
 if(wv.y>0.&&p.y>0.&&(id==1||id==3||id==5||id==6||id==10||id==8)){float g=smoothstep(.45,.95,m.F0.x);m.em+=vec3(1.,.50,.15)*(id==10?.17:.42)*g*(.35+.65*smoothstep(.35,.75,fine+.15))*runw(p.y+(id==1?sin(atan(p.y-6.*round(p.y/6.),abs(abs(p.x)-8.)-3.)+p.z*1.4)*.8:0.))*2.6;}
}
vec3 skyc(vec3 d){ float u=clamp(d.z,-.1,1.);float s=max(dot(d,sun),0.);vec3 c=mix(vec3(.085,.085,.055)*warm+vec3(.020,.130,.145),vec3(.003,.034,.056),smoothstep(-.04,.30,u)); c+=vec3(1.,.54,.20)*(1.7*pow(s,60.)+.55*pow(s,10.)+.06*pow(s,2.))*warm; return c*sunK*.46; }
float sund(vec3 d){float a=dot(d,cz),b=dot(sun,cz);if(a<.2||b<.2)return dot(d,sun);vec3 q=d/a-sun/b;return 1.-.5*dot(q,q);}
vec3 env(vec3 ro,vec3 d){ if(ro.y>-14.&&d.y>0.){vec3 q=ro+d*((LEN-1.-ro.y)/d.y);if(abs(q.x)<11.&&q.z<10.&&q.z>-1.&&ro.y<LEN-1.&&abs(ro.x)<12.&&ro.z<10.)return vec3(.010,.006,.003);} return skyc(d)+vec3(1.,.70,.34)*2.3*smoothstep(.9950,.9958,sund(d))*(.55+.45*smoothstep(-.02,.2,d.z))*warm*sunK; }
float T0(vec3 ro,vec3 rd){return .05;}
bool gone(vec3 ro,vec3 rd){
#ifdef IN
 if(rd.y<=0.)return false;vec3 q=ro+rd*((LEN+.3-ro.y)/rd.y);return abs(q.x)<4.&&q.z>-1.&&q.z<8.;
#else
 return false;
#endif
}
vec3 sunE(){return vec3(1.,.66,.36)*5.2*sunK;}
bool inside(vec3 p){return p.y>-1.&&p.y<LEN&&abs(p.x)<11.&&p.z<10.5;}
vec3 lampP(vec3 p,vec2 u,out float w,out float k){ if(p.y<-1.){ w=2.;k=lampOn*1.6;return vec3(u.x<.5?-8.:8.,-3.4,5.6);} float c=clamp(floor(p.y/6.),0.,LEN/6.-1.); float j=clamp(c+floor(u.y*3.)-1.,0.,LEN/6.-1.); w=6.;float y=j*6.+3.;k=lampK(y);return vec3(u.x<.5?-3.3:3.3,y,5.6); }
vec3 direct(vec3 p,vec3 n,vec3 v,Mat m,float t){ vec3 s=vec3(0);if(max(m.dif.x+m.dif.y+m.dif.z,m.F0.x)<.005)return s; vec2 u=rnd(),u2=rnd(); vec3 l=normalize(sun+sph(u)*.012); if(dot(n,l)>0.&&sunK>0.)s+=sunE()*(inside(p)?inK:1.)*brdf(n,v,l,m)*open(p+n*.012,l,inside(p)?60.:260.,72);
 if(!inside(p)&&sunK>.05){l=normalize(vec3(-.50,-.52,.62));if(dot(n,l)>0.)s+=vec3(.50,.80,.86)*1.15*sunK*brdf(n,v,l,m)*open(p+n*.02,l,40.,18);}
 if(orbR>0.&&keyK>0.){vec3 d=key+sph(rnd())*orbR-p;float r=length(d);l=d/r;if(dot(n,l)>0.&&r<90.)s+=vec3(1.,.72,.44)*keyK*brdf(n,v,l,m)/(r*r+keyS)*open(p+n*.012,l,r-orbR*1.28,40);}
 if(p.y>-40.&&lampOn>0.){float w,k;vec3 c=lampP(p,rnd(),w,k);if(k>0.){vec3 d=c+sph(u2)*vec3(.36,.36,.46)-p;float r=length(d);l=d/r;if(dot(n,l)>0.)s+=vec3(1.,.46,.15)*7.5*k*w*brdf(n,v,l,m)/(r*r+.1)*open(p+n*.012,l,r-.72,44);}}
 return s; }
float dens(vec3 p){ if(inside(p))return dustK*(.6+.8*vn(p.xy*.4+p.z*.3+T*.1)); float h=p.z-cloudZ; float f=fbm(p.xy*.028+vec2(T*.02,0.)+p.z*.02); return mist*(.0011+.040*exp(-max(h-2.,0.)*.17)*smoothstep(.32,.72,f+.12*exp(-max(h,0.)*.1))); }
vec3 air(vec3 ro,vec3 rd,float tF,vec3 c){ /* mist: a few random steps along the ray, each asking whether sun and lamps reach it */
 float tm=min(tF,420.);vec3 acc=vec3(0);float tr=1.;const int K=5;float j=rnd().x;float pt=0.;bool ins=inside(ro);if(ins)tm=min(tm,70.); 
 for(int i=0;i<K;i++){float a=(float(i)+j)/float(K);float t=tm*(ins?a:a*a);float e=tm*(ins?1.:2.*a)/float(K);vec3 p=ro+rd*t;float d=dens(p);float st=d*e;float at=exp(-st);vec3 L=vec3(0);
  float cs=dot(rd,sun);float g=.62;float ph=mix((1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*cs,1.5)),.08,.45);bool q=inside(p);if((i+S)%2==0||q)L+=sunE()*(q?inK:.30)*ph*open(p,sun,q?50.:160.,q?54:26)*(q?1.:2.); if(!q)L+=skyc(vec3(rd.xy,.10))*.50+vec3(.006,.050,.054)*sunK;
  if(p.y>-40.&&lampOn>0.){float w,k;vec3 cc=lampP(p,rnd(),w,k);float r=length(cc-p);L+=vec3(1.,.46,.15)*7.5*k*w*.08/(r*r+.35);}
  acc+=tr*(1.-at)*L;tr*=at;} if(orbR>0.&&ghost<.5){ /* the warm glow around the pearl */ float tm2=min(tF,220.);vec3 q=key-ro;float a=dot(q,rd),b2=max(dot(q,q)-a*a,0.)+orbR*orbR*1.6,b=sqrt(b2);acc+=vec3(1.,.70,.40)*orbR*.020*(atan((tm2-a)/b)+atan(a/b))/b*orbR;} return c*tr+acc; }
` +
  TRACE(700, 150, 3);
