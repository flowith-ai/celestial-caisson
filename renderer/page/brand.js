// The lockup shared by the door plaque and the closing title: a signed distance field (brand.png, R strokes, G the dot in the mark) that the shader swells and gilds
import { gl } from './gl.js';
export const BW = 247.852,
  BH = 54,
  DOT = [52.7687, 38.9263, 5.9687]; // overall size, and where the dot sits and how big it is, in the units of the official lockup
export const BRAND = `
uniform sampler2D BR;uniform vec3 bC,bX,bY,bN,bH,bL,bE; /* centre, right, up, outward; half width, half height, half depth; the small lamp that lights it */
const vec2 BS=vec2(${BW}, ${BH.toFixed(1)});
int slab(vec3 ro,vec3 rd,float tm,out float t,out vec3 q){ t=tm;q=vec3(0);if(bH.x<=0.)return 0;vec3 o=ro-bC;o=vec3(dot(o,bX),dot(o,bY),dot(o,bN));vec3 d=vec3(dot(rd,bX),dot(rd,bY),dot(rd,bN));d+=vec3(equal(d,vec3(0)))*1e-7;vec3 m=1./d,k=abs(m)*bH,a=-m*o-k,b=-m*o+k;float n=max(max(a.x,a.y),a.z),f=min(min(b.x,b.y),b.z);if(n>f||n<.0004||n>tm)return 0;t=n;q=o+d*n;return a.z>=max(a.x,a.y)&&d.z<0.?1:a.x>a.y?2:3; }
vec2 bsd(vec2 u,float l){ return (textureLod(BR,u/BS,l).rg-.5)*12.; } /* distance to the edge of a stroke, positive inside */
`;
export async function loadBrand() {
  const b = await createImageBitmap(await (await fetch('brand.png')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
    t = gl.createTexture(),
    n = 6;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texStorage2D(gl.TEXTURE_2D, n, gl.RGBA8, b.width, b.height);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  b.close();
  return { t };
}
