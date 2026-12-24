export const cv = document.getElementById('c');
export const gl = cv.getContext('webgl2', {
  antialias: false,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
for (const e of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_float_blend'])
  if (!gl.getExtension(e)) console.error('missing extension', e);
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\n';
export const VS = 'out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
export function prog(vs, fs, name = '') {
  const p = gl.createProgram(),
    L = [];
  for (const [t, s] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const o = gl.createShader(t);
    gl.shaderSource(o, HEAD + s);
    gl.compileShader(o);
    gl.attachShader(p, o);
    L.push(o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const o of L) {
      const g = gl.getShaderInfoLog(o);
      if (g) console.error(name, g.slice(0, 1500));
    }
    console.error(name, gl.getProgramInfoLog(p));
    throw new Error('shader failed: ' + name);
  }
  const U = {},
    n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i);
    U[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type, a.size];
  }
  return {
    p,
    U,
    use(v = {}) {
      gl.useProgram(p);
      let unit = 0;
      for (const k in v) {
        const u = U[k];
        if (!u) continue;
        const [l, t, z] = u,
          x = v[k];
        if (t === gl.FLOAT) z > 1 ? gl.uniform1fv(l, x) : gl.uniform1f(l, x);
        else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, x);
        else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, x);
        else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, x);
        else if (t === gl.INT || t === gl.BOOL) gl.uniform1i(l, x);
        else if (t === gl.UNSIGNED_INT) gl.uniform1ui(l, x);
        else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, x);
        else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, x);
        else {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(x.target || gl.TEXTURE_2D, x.t);
          gl.uniform1i(l, unit++);
        }
      }
      return this;
    },
  };
}
export function tex(w, h, { f = gl.RGBA32F, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, depth = false, levels = 1, mrt = 1 } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, levels, f, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  const b = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, b);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const more = [];
  for (let i = 1; i < mrt; i++) {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
    more.push({ t: x, w, h });
  }
  if (mrt > 1) gl.drawBuffers([...Array(mrt).keys()].map((i) => gl.COLOR_ATTACHMENT0 + i));
  if (depth) {
    const r = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
  }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) console.error('incomplete framebuffer', w, h);
  return {
    t,
    b,
    w,
    h,
    more,
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      gl.viewport(0, 0, w, h);
      return this;
    },
  };
}
export const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
