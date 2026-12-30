// Small WebGL2 toolkit for the TradeShadow world: maths, meshes, shaders, bloom.
// No outside libraries, so the page never waits on another server.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---- one smooth line through keys: never overshoots, two equal keys make a rest ---- */
export function curve(list) {
  const n = list.length, x = list.map(k => k[0]), y = list.map(k => k[1]), s = [], m = Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) s[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  for (let i = 1; i < n - 1; i++) if (s[i - 1] * s[i] > 0) {
    const a = x[i] - x[i - 1], b = x[i + 1] - x[i];
    m[i] = 3 * (a + b) / ((2 * b + a) / s[i - 1] + (b + 2 * a) / s[i]);
  }
  return p => {
    if (p <= x[0]) return y[0];
    if (p >= x[n - 1]) return y[n - 1];
    let i = 0; while (p > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (p - x[i]) / h, u = 1 - t;
    return y[i] * (1 + 2 * t) * u * u + y[i + 1] * t * t * (3 - 2 * t) + h * m[i] * t * u * u - h * m[i + 1] * t * t * u;
  };
}

/* ---- vectors and column-major matrices ---- */
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const T = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const RX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
export const RY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
export const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
export const SC = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
export const chain = (...m) => m.reduce(mul);
export const at = (m, p) => [0, 1, 2, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
export function look(eye, to) {
  const f = norm(sub(to, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  return { r, u, f, m: new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]) };
}
/* sx, sy slide the picture sideways without turning the camera, so an object can sit beside the text */
export function lens(fov, aspect, near, far, sx = 0, sy = 0) {
  const f = 1 / Math.tan(fov / 2), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[8] = -sx; o[9] = -sy; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far);
  return o;
}

/* ---- meshes: position 3, normal 3, extra 2 ---- */
export class Geo {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  p(x, y, z, a, b, c, u = 0, w = 0) { this.v.push(x, y, z, a, b, c, u, w); return this.n++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  box(cx, cy, cz, sx, sy, sz) {
    for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.p(cx + sx / 2 * (n[0] + u[0] * a + v[0] * b), cy + sy / 2 * (n[1] + u[1] * a + v[1] * b), cz + sz / 2 * (n[2] + u[2] * a + v[2] * b), ...n, a, b));
      this.quad(...q);
    } return this;
  }
  cyl(a, b, r0, r1 = r0, seg = 14, caps = true) {
    const d = norm(sub(b, a)), s = norm(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = cross(d, s), k = [];
    for (let i = 0; i <= seg; i++) { const g = i / seg * 6.28318, n = [0, 1, 2].map(j => s[j] * Math.cos(g) + t[j] * Math.sin(g));
      k.push(this.p(...[0, 1, 2].map(j => a[j] + n[j] * r0), ...n, 0, i / seg), this.p(...[0, 1, 2].map(j => b[j] + n[j] * r1), ...n, 1, i / seg)); }
    for (let i = 0; i < seg; i++) this.quad(k[i * 2], k[i * 2 + 2], k[i * 2 + 3], k[i * 2 + 1]);
    if (caps) for (const [c, r, m] of [[a, r0, -1], [b, r1, 1]]) { const n = d.map(x => x * m), o = this.p(...c, ...n); let q = [];
      for (let i = 0; i <= seg; i++) { const g = i / seg * 6.28318; q.push(this.p(...[0, 1, 2].map(j => c[j] + (s[j] * Math.cos(g) + t[j] * Math.sin(g)) * r), ...n)); }
      for (let i = 0; i < seg; i++) this.i.push(o, q[i], q[i + 1]); }
    return this;
  }
  /* bent tube along a flat path. rf(u) is the radius, ends are rounded like heat-sealed glass */
  tube(pts, z, rf, seg = 16, closed = false) {
    const n = pts.length, R = typeof rf === 'function' ? rf : () => rf, rings = [];
    const len = [0]; for (let i = 1; i < n; i++) len[i] = len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const L = len[n - 1], w = n > 60 ? 3 : 1, tan = i => { const a = closed ? pts[(i - w + n) % n] : pts[Math.max(0, i - w)], b = closed ? pts[(i + w) % n] : pts[Math.min(n - 1, i + w)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    const add = (x, y, tx, ty, r, u, k) => { const q = []; for (let j = 0; j <= seg; j++) { const g = j / seg * 6.28318, c = Math.cos(g), s = Math.sin(g), w = Math.sqrt(1 - k * k); q.push(this.p(x - ty * c * r, y + tx * c * r, z + s * r, -ty * c * w + tx * k, tx * c * w + ty * k, s * w, u, L)); } rings.push(q); };
    if (!closed) { const [tx, ty] = tan(0), r = R(0); for (let k = 0; k < 5; k++) { const a = k / 5 * 1.5708; add(pts[0][0] - tx * r * Math.cos(a), pts[0][1] - ty * r * Math.cos(a), tx, ty, r * Math.sin(a) + 1e-4, 0, -Math.cos(a) * .999); } }
    for (let i = 0; i < n; i++) { const [tx, ty] = tan(i), u = len[i] / L; add(pts[i][0], pts[i][1], tx, ty, R(u), u, 0); }
    if (closed) { const [tx, ty] = tan(0); add(pts[0][0], pts[0][1], tx, ty, R(1), 1, 0); }
    else { const [tx, ty] = tan(n - 1), r = R(1); for (let k = 4; k >= 0; k--) { const a = k / 5 * 1.5708; add(pts[n - 1][0] + tx * r * Math.cos(a), pts[n - 1][1] + ty * r * Math.cos(a), tx, ty, r * Math.sin(a) + 1e-4, 1, Math.cos(a) * .999); } }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]);
    return this;
  }
  /* sheet-metal sides of a closed outline (counter-clockwise). side -1 faces inwards */
  walls(loop, z0, z1, side = 1, flat = false) {
    const n = loop.length;
    for (let i = 0; i < n; i++) {
      const a = loop[i], b = loop[(i + 1) % n], e = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / d * side, -(q[0] - p[0]) / d * side]; };
      const f = e(a, b), na = flat ? f : e(loop[(i - 1 + n) % n], b), nb = flat ? f : e(a, loop[(i + 2) % n]);
      this.quad(this.p(a[0], a[1], z0, na[0], na[1], 0, i / n, 0), this.p(b[0], b[1], z0, nb[0], nb[1], 0, (i + 1) / n, 0), this.p(b[0], b[1], z1, nb[0], nb[1], 0, (i + 1) / n, 1), this.p(a[0], a[1], z1, na[0], na[1], 0, i / n, 1));
    } return this;
  }
  /* a bent edge: each step is [how far in from the outline, height, normal out, normal up] */
  lip(loop, steps) {
    const n = loop.length, nr = loop.map((p, i) => { const a = loop[(i - 2 + n) % n], b = loop[(i + 2) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d]; });
    const rows = steps.map(([d, z, no, nz]) => loop.map((p, i) => this.p(p[0] - nr[i][0] * d, p[1] - nr[i][1] * d, z, nr[i][0] * no, nr[i][1] * no, nz)));
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]); } return this;
  }
  /* cable through points in space, smoothed */
  wire(pts, r, seg = 8, sub_ = 7) {
    const n = pts.length, c = []; for (let i = 0; i < n - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(n - 1, i + 2)]; for (let k = 0; k < sub_; k++) { const t = k / sub_; c.push([0, 1, 2].map(j => .5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t))); } } c.push(pts[n - 1]);
    let u = null, prev = null; c.forEach((p, i) => { const t = norm(sub(c[Math.min(c.length - 1, i + 1)], c[Math.max(0, i - 1)])); if (!u) u = norm(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); const v = norm(cross(t, u)); u = norm(cross(v, t)); const row = []; for (let j = 0; j <= seg; j++) { const g = j / seg * 6.28318, q = [0, 1, 2].map(k => u[k] * Math.cos(g) + v[k] * Math.sin(g)); row.push(this.p(...[0, 1, 2].map(k => p[k] + q[k] * r), ...q)); } if (prev) for (let j = 0; j < seg; j++) this.quad(prev[j], row[j], row[j + 1], prev[j + 1]); prev = row; }); return this;
  }
  /* small dome, for screw heads and lenses */
  dome(c, n, r, h = r * .5, seg = 12) { const s = norm(cross(n, Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = cross(n, s); let prev = null; for (let k = 0; k <= 4; k++) { const a = k / 4 * 1.5708, row = []; for (let j = 0; j <= seg; j++) { const g = j / seg * 6.28318, q = [0, 1, 2].map(i => s[i] * Math.cos(g) + t[i] * Math.sin(g)); row.push(this.p(...[0, 1, 2].map(i => c[i] + q[i] * r * Math.cos(a) + n[i] * h * Math.sin(a)), ...norm([0, 1, 2].map(i => q[i] * Math.cos(a) + n[i] * Math.sin(a) * r / h)))); } if (prev) for (let j = 0; j < seg; j++) this.quad(prev[j], prev[j + 1], row[j + 1], row[j]); prev = row; } return this; }
  plate(verts, tris, z, nz = 1, ex) { const o = this.n; verts.forEach((q, i) => this.p(q[0], q[1], z, 0, 0, nz, ex ? ex[i] : 0)); for (const t of tris) this.i.push(o + t); return this; }
}
/* triangles for a small polygon */
export function ears(poly) {
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), id = poly.map((_, i) => i), out = [];
  if (area < 0) id.reverse();
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  for (let g = 0; id.length > 2 && g < 200; g++) for (let i = 0; i < id.length; i++) {
    const [a, b, c] = [id[(i + id.length - 1) % id.length], id[i], id[(i + 1) % id.length]], [A, B, C] = [poly[a], poly[b], poly[c]];
    if (cr(A, B, C) <= 0 || id.some(k => k !== a && k !== b && k !== c && cr(A, B, poly[k]) >= 0 && cr(B, C, poly[k]) >= 0 && cr(C, A, poly[k]) >= 0)) continue;
    out.push(a, b, c); id.splice(i, 1); break;
  }
  return out;
}

/* ---- GPU ---- */
export function makeGPU(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw Error('no WebGL2');
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const F = hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  const G = { gl, hdr }, AN = gl.getExtension('EXT_texture_filter_anisotropic');
  G.program = (vs, fs) => {
    const pr = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(k); gl.shaderSource(x, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); }
    ['aP', 'aN', 'aU'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(pr));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i), k = a.name.replace('[0]', ''); u[k] = [gl.getUniformLocation(pr, a.name), a.type]; }
    const set = { [gl.FLOAT]: (l, v) => gl.uniform1f(l, v), [gl.INT]: (l, v) => gl.uniform1i(l, v), [gl.SAMPLER_2D]: (l, v) => gl.uniform1i(l, v), [gl.SAMPLER_2D_SHADOW]: (l, v) => gl.uniform1i(l, v), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v), [gl.FLOAT_MAT4]: (l, v) => gl.uniformMatrix4fv(l, false, v) };
    gl.useProgram(pr); if (u.uSh) gl.uniform1i(u.uSh[0], 9); if (u.uEnv) gl.uniform1i(u.uEnv[0], 8);
    return { use() { gl.useProgram(pr); }, set(o) { for (const k in o) if (u[k]) set[u[k][1]](u[k][0], o[k]); return this; } };
  };
  G.mesh = g => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    gl.bindVertexArray(null); const n = g.i.length;
    return { draw() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0); } };
  };
  G.stream = max => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(max * 8); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }); gl.bindVertexArray(null);
    return { data, fill(n) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8); }, draw(n) { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, n); } };
  };
  G.texture = (src, { w, h, srgb = false, mips = false, tile = false, aniso = 0 } = {}) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const f = srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !w);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, f, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, tile ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, tile ? gl.REPEAT : gl.CLAMP_TO_EDGE); if (aniso && AN) gl.texParameterf(gl.TEXTURE_2D, AN.TEXTURE_MAX_ANISOTROPY_EXT, aniso); return t;
  };
  G.bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
  G.target = (w, h, { depth = false, mips = false, msaa = 0, zTex = false } = {}) => {
    const o = { w, h, fb: gl.createFramebuffer(), tex: gl.createTexture(), kill: [] };
    gl.bindTexture(gl.TEXTURE_2D, o.tex); const lv = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, lv, F[0], w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
    const rb = (fmt, s, att) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, r); o.kill.push(() => gl.deleteRenderbuffer(r)); };
    if (zTex) { o.z = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.z, 0); o.kill.push(() => gl.deleteTexture(o.z)); }
    if (msaa) { o.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.ms); rb(F[0], msaa, gl.COLOR_ATTACHMENT0); rb(gl.DEPTH_COMPONENT24, msaa, gl.DEPTH_ATTACHMENT);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(o.ms); o.ms = null; gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); if (!zTex) rb(gl.DEPTH_COMPONENT24, 0, gl.DEPTH_ATTACHMENT); } }
    else if (depth) rb(gl.DEPTH_COMPONENT24, 0, gl.DEPTH_ATTACHMENT);
    o.begin = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, o.ms || o.fb); gl.viewport(0, 0, w, h); };
    o.end = () => { if (o.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | (zTex ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); } if (mips) { gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.generateMipmap(gl.TEXTURE_2D); } };
    o.free = () => { gl.deleteTexture(o.tex); gl.deleteFramebuffer(o.fb); if (o.ms) gl.deleteFramebuffer(o.ms); o.kill.forEach(f => f()); };
    return o;
  };
  /* depth picture from the work light */
  G.shadow = n => { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { tex: t, begin() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, n, n); gl.clear(gl.DEPTH_BUFFER_BIT); } }; };
  /* the lot at night as a mirror sees it: town lights low down, a tall cool sky glow, one warm strip */
  G.night = () => { const w = 256, h = 128; let d = new Float32Array(w * h * 4), sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, L = Array.from({ length: 110 }, () => { const k = rnd(); return [rnd() * 6.283 - 3.1416, rnd() * rnd() * .30 - .01, .008 + rnd() * .022, k < .45 ? [1, .42, .10] : k < .75 ? [.25, .95, .9] : [.95, .95, .85], 2 + rnd() * 14]; });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const az = ((i + .5) / w - .5) * 6.28318, el = ((j + .5) / h - .5) * 3.14159, c = [0, 0, 0], up = Math.max(0, Math.sin(el)), da = (x, y) => Math.abs(((x - y + 9.42478) % 6.28318) - 3.14159); c[0] += .006 + .010 * Math.exp(-up * 6); c[1] += .015 + .030 * Math.exp(-up * 6); c[2] += .017 + .031 * Math.exp(-up * 6); if (el < 0) for (let k = 0; k < 3; k++) c[k] *= .35;
      const b1 = ss(.62, .46, da(az, 2.45)) * ss(.30, .42, el) * ss(1.12, 1.0, el), b2 = ss(.09, .06, da(az, .62)) * ss(-.05, .02, el) * ss(.86, .78, el), b3 = ss(.05, .03, da(az, 1.35)) * ss(.0, .05, el) * ss(.62, .55, el); for (let k = 0; k < 3; k++) c[k] += b1 * [.62, 1.0, 1.02][k] * .62 + b2 * [1, .50, .16][k] * 1.5 + b3 * [.5, 1, 1][k] * 1.3;
      for (const [a, e, r, col, p] of L) { const q = (da(az, a) * Math.cos(el)) ** 2 + (el - e) ** 2; if (q < r * r * 9) { const g = Math.exp(-q / (r * r)) * p; for (let k = 0; k < 3; k++) c[k] += col[k] * g * .5; } } d.set([...c, 1], (j * w + i) * 4); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); let W = w, H = h; for (let l = 0; ; l++) { gl.texImage2D(gl.TEXTURE_2D, l, gl.RGBA16F, W, H, 0, gl.RGBA, gl.FLOAT, d); if (W === 1 && H === 1) break; const nW = Math.max(1, W >> 1), nH = Math.max(1, H >> 1), e = new Float32Array(nW * nH * 4); for (let j = 0; j < nH; j++) for (let i = 0; i < nW; i++) for (let k = 0; k < 4; k++) { let s = 0, m = 0; for (let y = -1; y < 3; y++) for (let x = -1; x < 3; x++) { const jj = Math.min(H - 1, Math.max(0, j * 2 + y)), ii = (i * 2 + x + W * 2) % W, q = (x === 0 || x === 1 ? 3 : 1) * (y === 0 || y === 1 ? 3 : 1); s += d[(jj * W + ii) * 4 + k] * q; m += q; } e[(j * nW + i) * 4 + k] = s / m; } d = e; W = nW; H = nH; }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  return G;
}

/* Light a flat wall receives from bent tube held `h` metres in front of it, worked out once.
   Red channel: first group of paths. Green channel: second group. */
export function glowMap(G, groups, ext, nx, ny, h) {
  const f = [0, 1].map(() => new Float32Array(nx * ny)); let top = 0;
  groups.forEach((g, c) => { for (const p of g) for (let k = 0; k < p.length - 1; k += 1) { const [ax, ay] = p[k], [bx, by] = p[k + 1], mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(bx - ax, by - ay);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const dx = ext[0] + (i + .5) / nx * (ext[2] - ext[0]) - mx, dy = ext[1] + (j + .5) / ny * (ext[3] - ext[1]) - my, d = dx * dx + dy * dy + h * h; f[c][j * nx + i] += l * h / (d * Math.sqrt(d)); } } });
  for (const v of f[0]) if (v > top) top = v;
  const d = new Uint8Array(nx * ny * 4); for (let i = 0; i < nx * ny; i++) { d[i * 4] = Math.sqrt(Math.min(1, f[0][i] / top)) * 255; d[i * 4 + 1] = Math.sqrt(Math.min(1, f[1][i] / top)) * 255; d[i * 4 + 3] = 255; }
  return G.texture(d, { w: nx, h: ny });
}
