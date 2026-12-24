// Gold dust in the air: a cloud that travels with the camera, turning slowly, brightening and dimming by degrees; when the camera is fast each flake stretches into a line, never into dots
import { gl, prog } from './gl.js';
const p = prog(
  `uniform vec3 co,cx,cy,cz,co2,cx2,cy2,cz2,drift;uniform float fl,aper,foc,T,L,sz,amt;uniform vec2 res;out vec2 q;flat out vec3 e;out float I;
float h(float n){return fract(sin(n*91.345)*47453.55);}
void main(){ float i=float(gl_InstanceID);vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vec3 s=vec3(h(i+.1),h(i+.37),h(i+.71))*L; vec3 w=drift*T*(.5+h(i+.9))+.035*L*vec3(sin(T*.31+i),cos(T*.27+i*1.7),sin(T*.23+i*2.3)); vec3 r=mod(s+w-co,L)-L*.5,r2=r+co-co2; float z=dot(r,cz),z2=dot(r2,cz2); I=0.;q=vec2(0);e=vec3(0);gl_Position=vec4(2.,2.,2.,1.);
 if(min(z,z2)<L*.05)return; float a=sz*(.35+1.3*pow(h(i+.55),3.)); float coc=aper*abs(1./foc-1./z)*fl; float R=sqrt(pow(a/z*fl,2.)+coc*coc+pow(.9/res.y,2.)); vec2 x=vec2(dot(r,cx),dot(r,cy))/z*fl,y=vec2(dot(r2,cx2),dot(r2,cy2))/z2*fl; float l=length(y-x);vec2 u=l>1e-5?(y-x)/l:vec2(1.,0.),v=vec2(-u.y,u.x); vec2 k=u*(c.x*(R+l*.5))+v*(c.y*R)+.5*(x+y); q=vec2(c.x*(R+l*.5),c.y*R)/R;e=vec3(l*.5/R,0.,0.); gl_Position=vec4(k*2.*vec2(res.y/res.x,1.),0.,1.);
 vec3 ax=normalize(vec3(h(i+.2),h(i+.3),h(i+.4))-.5);float an=T*(.22+.50*h(i+.6))+i; vec3 n=normalize(cross(ax,vec3(.3,.5,.8)));n=n*cos(an)+cross(ax,n)*sin(an); float g=.55+2.3*pow(abs(dot(n,normalize(vec3(.3,-.4,.85)))),4.); vec3 b=abs(r)/L;float ed=smoothstep(.5,.30,max(b.x,max(b.y,b.z))); I=amt*g*ed*pow(a/z*fl/R,2.)*smoothstep(L*.05,L*.24,z)*1.5708/(1.5708+l/R); }`,
  `in vec2 q;flat in vec3 e;in float I;layout(location=0) out vec4 o;layout(location=1) out vec4 b;layout(location=2) out vec4 c;void main(){float d=length(vec2(max(abs(q.x)-e.x,0.),q.y));if(d>1.)discard;o=vec4(vec3(1.,.66,.27)*I*smoothstep(1.,.55,d),0.);b=c=vec4(0);}`,
  'dust',
);
export function flakes(u, n) {
  if (!(u.amt > 0.0005)) return;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  p.use(u);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  gl.disable(gl.BLEND);
}
