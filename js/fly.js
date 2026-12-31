// The flythrough: photographs projected onto real depth, so one camera can travel from the street to the laptop.
// js/shop.js drives it with a number from 0 to 1. Pictures, masks and depth live in fly/.
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const VS = `#version 300 es
in vec2 p; in float z; uniform vec3 cam, scn; uniform vec4 proj, shift; uniform vec2 pp; uniform vec4 uvr; uniform float F; out vec2 uv, px; out float dep, wz, mag;
void main(){ vec3 w = scn + vec3((p - pp) / F * z, z) - cam; dep = w.z; wz = w.z + cam.z; mag = z / max(w.z, .001); px = p; uv = (p - uvr.xy) / (uvr.zw - uvr.xy);
  /* x,y in picture pixels, then to clip space. w.z is the divide, so straight lines stay straight */
  gl_Position = vec4(w.x * proj.x + shift.x * w.z, -(w.y * proj.y + shift.y * w.z), w.z * .0 , w.z); if (w.z < .02) gl_Position.z = -2. * max(w.z, .0001) - .1; }`;
const FS = `#version 300 es
precision highp float; in vec2 uv, px; in float dep, wz, mag; uniform sampler2D img, msk; uniform vec4 use; uniform vec3 gain; uniform float op, clip, near, thin, down; out vec4 o;
void main(){ if (dep < .02 || wz < clip - 3.) discard; vec2 su = uv, gx = dFdx(uv) * .8, gy = dFdy(uv) * .8; if (uv.y > 1. && down < .5 && use.w < .5) { /* below the picture: carry the bare floor on, never the furniture */ float q = (uv.y - 1.) * 585.; su.y = 1. - (60. - abs(mod(q, 120.) - 60.)) / 585.; } vec3 c = textureGrad(img, su, gx, gy).rgb; vec2 e = abs(uv - .5) - .5; float far = max(max(e.x, e.y), 0.);
  float a = op * (wz < clip && thin > .5 ? near : 1.) * mix(1., (1. - smoothstep(3., 4.8, mag)) * smoothstep(.12, .4, dep), thin); vec2 q = px / vec2(1040., 585.); if (down > .5 && q.y > 1.) q.y = 2. - q.y; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec3 m = texture(msk, q).rgb; if (use.x > .5) a *= dot(m, vec3(use.x < 1.5, use.x > 1.5 && use.x < 2.5, use.x > 2.5)); if (use.y > .5) a *= mix(dot(m, vec3(use.y < 1.5, use.y > 1.5 && use.y < 2.5, use.y > 2.5)), 1., use.z); } else if (use.x > .5) a = 0.;
  c *= gain * mix(1., .16, smoothstep(.0, .55, far)); if (down > .5) a *= 1. - smoothstep(.95, 1.12, uv.y); o = vec4(c * a, a); }`;
const LVS = `#version 300 es
in vec2 p; uniform vec4 r; out vec2 uv; void main(){ uv = p; gl_Position = vec4(mix(r.xy, r.zw, p), 0., 1.); }`;
const LFS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D img; uniform float on, mir, t; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){ vec2 q = uv; float k = 1.;
  if (mir > .5) { q.y = 1. - q.y; float w = n(vec2(uv.x * 26., uv.y * 90. - t * .25)) - .5; q.x += w * .010 * (1. + uv.y); q.y += (n(vec2(uv.x * 9., uv.y * 40.)) - .5) * .05; k = .55 * smoothstep(1., .1, uv.y) * (.45 + .8 * n(vec2(uv.x * 7., uv.y * 5.) + 3.)); }
  vec4 c = mir > .5 ? (textureLod(img, q, 2.6) + textureLod(img, q + vec2(0, .05), 3.4) + textureLod(img, q - vec2(0, .06), 3.4)) / 3. : texture(img, q);
  /* gas: the tube breathes a little and never goes solid */
  float g = .93 + .07 * n(vec2(uv.x * 40. + t * 1.7, uv.y * 6.)); float edge = smoothstep(0., .02, q.x) * smoothstep(0., .02, 1. - q.x);
  if (mir < -.5) { o = vec4(c.rgb * c.a, c.a); return; }
  /* part see-through: glass first, then light on top of it */
  float al = c.a * edge; o = vec4(c.rgb * al * k * g * mix(.10, 1., on), mir > .5 ? 0. : al * mix(.28, .55, on)); }`;
const PFS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D img; uniform float blur, t, dark, ar; uniform vec2 c; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
void main(){ vec2 d = uv - c; vec3 s = vec3(0); float j = h(gl_FragCoord.xy); if (blur > .001) { for (int i = 0; i < 14; i++) { float k = (float(i) + j) / 14. - .5; s += texture(img, c + d * (1. + k * blur)).rgb; } s /= 14.; } else s = texture(img, uv).rgb;
  vec3 g = textureLod(img, uv, 3.5).rgb * .4 + textureLod(img, uv, 5.).rgb * .35 + textureLod(img, uv, 6.5).rgb * .25; s += max(g - .2, 0.) * .32;
  s = mix(s, s * s * (3. - 2. * s), .10); vec2 v = (uv - .5) * vec2(min(ar, 1.6), 1.); s *= 1. - .38 * smoothstep(.3, .95, length(v)); s += (h(gl_FragCoord.xy + 7.) - .5) * .028; o = vec4(s * dark, 1.); }`;
export const ORDER = ['front', 'fab', 'neon', 'office', 'desk'];
/* laptop glass in the last picture, in picture pixels */
const GLASS = [[378, 207], [654, 207], [660.5, 367], [372, 367]], GZ = .553;

export async function createFly(cv, dir, o = {}) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2');
  const [meta, buf] = await Promise.all([fetch(dir + 'scene.json').then(r => r.json()), fetch(dir + '../mesh.json').then(r => r.json()).then(b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; })]), { F, W, H } = meta;
  const prog = (v, f, at) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } at.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const M = prog(VS, FS, ['p', 'z']), L = prog(LVS, LFS, ['p']), Q = prog(LVS, PFS, ['p']);
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = (src, wrap = gl.MIRRORED_REPEAT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  const max = Math.min(o.max || 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const pic = async n => { const b = await (await fetch(dir + n + '.webp')).blob(); let i = await createImageBitmap(b); if (i.width > max || i.height > max * 2) { const k = Math.min(max / i.width, max * 2 / i.height); i = await createImageBitmap(i, { resizeWidth: Math.round(i.width * k), resizeHeight: Math.round(i.height * k), resizeQuality: 'high' }); } const t = tex(i); i.close?.(); return t; };
  /* depth meshes */
  const LZ = Math.log(90 / .05), T = {}, white = tex(new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1));
  const mesh = l => { const { nx, ny, box: [x0, y0, x1, y1] } = l, q = new Uint16Array(buf, l.off, nx * ny), v = new Float32Array(nx * ny * 3), ix = new Uint32Array((nx - 1) * (ny - 1) * 6); let k = 0;
    for (let j = 0, i = 0; j < ny; j++) for (let a = 0; a < nx; a++, i++) { v[i * 3] = x0 + (x1 - x0) * a / (nx - 1); v[i * 3 + 1] = y0 + (y1 - y0) * j / (ny - 1); v[i * 3 + 2] = .05 * Math.exp(q[i] / 65535 * LZ); if (a && j) { ix[k++] = i - nx - 1; ix[k++] = i - nx; ix[k++] = i; ix[k++] = i - nx - 1; ix[k++] = i; ix[k++] = i - 1; } }
    const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); return { va, n: k }; };
  /* on phones the street is a tall picture, so its two layers get extra picture above and below */
  const tall = !!o.tall, [tu0, tv0, tu1, tv1] = meta.tall;
  for (const n of ORDER) for (const l of meta.scenes[n].layers) { if (n === 'front' && tall) l.flat = 1; else l.m = mesh(l); }
  if (tall) for (const l of meta.scenes.front.layers) { const nx = 61, ny = 121, x0 = tu0, x1 = tu1, y0 = tv0, y1 = tv1, v = new Float32Array(nx * ny * 3), ix = []; for (let j = 0, i = 0; j < ny; j++) for (let a = 0; a < nx; a++, i++) { const y = y0 + (y1 - y0) * j / (ny - 1), dy = (y - 359) / F; v[i * 3] = x0 + (x1 - x0) * a / (nx - 1); v[i * 3 + 1] = y; const fl = dy > 1e-4 ? 1 / dy : 1e9; v[i * 3 + 2] = Math.min(l.n === 'shop' ? 10.2 : 46, fl); if (a && j) ix.push(i - nx - 1, i - nx, i, i - nx - 1, i, i - 1); }
    const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); l.m = { va, n: ix.length }; }
  const need = n => [...new Set(meta.scenes[n].layers.map(l => l.img))].map(i => n === 'front' && tall ? i + '_t' : i).concat(meta.scenes[n].masks.map(m => m.replace('.webp', '')));
  const loadScene = n => Promise.all(need(n).map(async i => { T[i] ||= await pic(i); })).then(() => { meta.scenes[n].ok = 1; });
  /* the letters, drawn from the real font as four passes of glow around a pale core */
  const sign = lines => { const c = document.createElement('canvas'), g = c.getContext('2d'), px = Math.min(430, max / 9.4), F2 = `900 ${px}px "Tilt Neon"`; g.font = F2; const w = Math.max(...lines.map(s => g.measureText(s).width)), pad = px * .42, lh = px * .84, cap = px * .72; c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(lh * (lines.length - 1) + cap + pad * 2);
    /* the rooftop steel the letters are bolted to */
    const x0 = pad * .8, x1 = c.width - pad * .8, yb = c.height, n = lines.length > 1 ? 5 : 11, b = (x1 - x0) / n; g.lineCap = 'butt'; const bar = (a, b, c2, d, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); };
    lines.forEach((_, i) => { const t = pad + i * lh; for (const y of [t + cap * .2, t + cap * .84]) { bar(x0, y, x1, y, px * .022, '#070b0d'); bar(x0, y - px * .009, x1, y - px * .009, px * .004, 'rgba(150,175,180,.35)'); } });
    for (let i = 0; i <= n; i++) { const x = x0 + b * i; bar(x, pad + cap * .1, x, yb, px * .02, '#070b0d'); if (i < n) { bar(x, yb, x + b, pad + lh * (lines.length - 1) + cap * .84, px * .009, '#0a1013'); bar(x + b, yb, x, pad + lh * (lines.length - 1) + cap * .84, px * .009, '#0a1013'); } }
    const steel = document.createElement('canvas'); steel.width = c.width; steel.height = c.height; steel.getContext('2d').drawImage(c, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.font = F2; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const wide = lines.map(s => Math.min(1.3, w / g.measureText(s).width));
    const put = fn => lines.forEach((s, i) => { g.save(); g.translate(c.width / 2, pad + cap + i * lh); g.scale(wide[i], 1); fn(s); g.restore(); });
    const glow = (fill, sh, bl, a) => { g.globalAlpha = a; g.shadowColor = sh; g.shadowBlur = bl; g.fillStyle = fill; put(s => g.fillText(s, 0, 0)); g.shadowBlur = 0; };
    glow('#ff8a1a', '#ff6a00', px * .30, .20); glow('#ff951f', '#ff7a00', px * .10, .45); glow('#ff9a26', '#ff8210', px * .035, .9);
    /* pale core inside an amber tube: keep the edges orange, warm the middle */
    const core = document.createElement('canvas'); core.width = c.width; core.height = c.height; const k = core.getContext('2d'); k.font = F2; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.lineJoin = 'round'; const kp = fn => lines.forEach((s, i) => { k.save(); k.translate(c.width / 2, pad + cap + i * lh); k.scale(wide[i], 1); fn(s); k.restore(); });
    k.fillStyle = '#ffe0ae'; kp(s => k.fillText(s, 0, 0)); k.globalCompositeOperation = 'destination-out'; k.shadowColor = '#000'; k.shadowBlur = px * .03; k.lineWidth = px * .035; kp(s => k.strokeText(s, 0, 0)); g.globalAlpha = .95; g.drawImage(core, 0, 0);
    const t = tex(c, gl.CLAMP_TO_EDGE), st = tex(steel, gl.CLAMP_TO_EDGE); return { t, st, ar: c.width / c.height, pad: pad / c.height, cap: cap / c.height, n: lines.length }; };
  let S = sign(tall ? ['TRADE', 'SHADOW'] : ['TRADESHADOW']);
  await loadScene('front');
  const rest = (async () => { for (const n of ORDER.slice(1)) { await loadScene(n); api.dirty = 1; o.onLoad?.(); } })();
  /* render target with mips, for blur and bloom */
  let fb, ft, w = 0, h = 0; const target = () => { if (ft) { gl.deleteTexture(ft); gl.deleteFramebuffer(fb); } ft = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ft); gl.texStorage2D(gl.TEXTURE_2D, Math.max(1, Math.min(8, Math.floor(Math.log2(Math.max(w, h))))), gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ft, 0); };
  const fit = r => { api.ratio = r; const W2 = Math.max(2, Math.round(cv.clientWidth * r)), H2 = Math.max(2, Math.round(cv.clientHeight * r)); if (W2 !== w || H2 !== h) { cv.width = w = W2; cv.height = h = H2; target(); } };
  /* camera stops: [progress, x, y, z, lens x, lens y, look x]. The z of each stop is where that picture was taken */
  const C = n => meta.scenes[n].cam, pp = n => meta.scenes[n].pp, dg = C('desk')[2] + GZ, ZD = 10.2, ZN = C('fab')[2] + 9.6, ZO = C('neon')[2] + 4.56;
  const KEY = [[0, 0, 0, 0, ...pp('front'), 548], [.06, 0, 0, .3, ...pp('front'), 548], [.29, C('fab')[0], 0, ZD - 1.1, ...pp('fab'), 519], [.44, C('fab')[0], 0, ZD + .8, ...pp('fab'), 519], [.565, C('neon')[0], 0, ZN - 1.35, ...pp('neon'), 512], [.67, C('neon')[0], .05, ZN + .2, ...pp('neon'), 512], [.78, C('office')[0], .25, C('office')[2] + .05, ...pp('office'), 515], [.90, C('desk')[0], .36, C('desk')[2], ...pp('desk'), 516.5], [1, C('desk')[0], .36, dg, ...pp('desk'), 516.5]];
  /* smooth path through the stops: monotone cubic, so the camera never backs up */
  const N = KEY.length, slope = []; for (let k = 1; k < 7; k++) { const d = [], m = []; for (let i = 0; i < N - 1; i++) d.push((KEY[i + 1][k] - KEY[i][k]) / (KEY[i + 1][0] - KEY[i][0])); m.push(0); for (let i = 1; i < N - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[N - 2]); slope.push(m); }
  const at = p => { let i = 0; while (i < N - 2 && p > KEY[i + 1][0]) i++; const a = KEY[i], b = KEY[i + 1], hh = b[0] - a[0], t = Math.min(1, Math.max(0, (p - a[0]) / hh)), r = []; for (let k = 1; k < 7; k++) { const m = slope[k - 1]; r.push((2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * hh * m[i] + (-2 * t ** 3 + 3 * t * t) * b[k] + (t ** 3 - t * t) * hh * m[i + 1]); } return r; };
  const api = { gl, meta, fit, ratio: 1, dirty: 1, rest, at,
    /* p: 0 to 1. st: { on, sink, t, mx, my, blur, dark } */
    render(p, st) {
      const vw = w, vh = h, ar = vw / vh; let [X, Y, Z, lx, ly, fx] = at(Math.min(p, .9));
      /* scale: fill the window. In a tall window the street shows the whole shop, then the lens closes in as you enter */
      const cover = Math.max(vw / W, vh / H); let s = cover; if (tall || ar < 1) { const wide = vw / 700, inn = Math.max(cover * .72, vw / 620); s = mix(tall ? wide : cover, inn, ss(.04, .27, p)); s = mix(s, cover, ss(.78, .9, p)); }
      if (!tall) s *= mix(1.045, 1, ss(.1, .3, p));   /* a little spare picture at the edges for the mouse sway */
      /* last stretch: fly at the glass until it is bigger than the window */
      const gx = 516.3, gy = 287, gw = 277, gh = 160, end = Math.max(vw / gw, vh / gh) / s * 1.03; let k = 0;
      if (p > .9) { const q = (p - .9) / .1, e = q * q * (1.6 - .6 * q), zoom = Math.pow(end, e); Z = dg - GZ / zoom; k = q; }
      const drift = 1 - ss(.0, .3, p) * .4 - ss(.8, .9, p) * .6; X += (st.mx || 0) * .034 * drift; Y += (st.my || 0) * .022 * drift;
      /* keep the subject centred when the window is narrower than the picture */
      const half = vw / s / 2, slackX = Math.max(0, W / 2 - half), focus = mix(fx, gx, k), midX = 520 + Math.max(-slackX, Math.min(slackX, (tall || ar < 1 ? focus : mix(fx, gx, ss(.72, .9, p))) - 520));
      const half2 = vh / s / 2, slackY = Math.max(0, H / 2 - half2); let midY = 292.5; if (tall) midY = mix(mix(236, 292, ss(.06, .3, p)), 292.5, 0); else midY += Math.max(-slackY, Math.min(slackY, mix(-22, 0, ss(.05, .3, p)))); midY = mix(midY, gy, ss(.9, .97, p)); const mX = mix(midX, gx, ss(.9, .97, p));
      const f = 2 * F * s, proj = [f / vw, f / vh], shx = (lx - mX) * 2 * s / vw, shy = (ly - midY) * 2 * s / vh;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(.01, .016, .018, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      const CL = { front: -9, fab: ZD - .04, neon: ZN - .08, office: -9, desk: -9 }, draw = (n, l, op = 1, fade = 0, gain = [1, 1, 1]) => { const sc = meta.scenes[n]; if (!sc.ok || op < .004 || (st.skip && st.skip.includes(n + ':' + l.n))) return; gl.useProgram(M.p); const u = M.u, tl = n === 'front' && tall; gl.uniform3f(u.cam, X, Y, Z); gl.uniform3fv(u.scn, sc.cam); gl.uniform2fv(u.pp, sc.pp); gl.uniform1f(u.F, F); gl.uniform4f(u.proj, proj[0], proj[1], 0, 0); gl.uniform4f(u.shift, shx, shy, 0, 0); gl.uniform4f(u.uvr, ...(tl ? [tu0, tv0, tu1, tv1] : [0, 0, W, H])); gl.uniform1f(u.op, op); gl.uniform1f(u.clip, CL[n]); gl.uniform1f(u.near, 1); gl.uniform1f(u.down, l.down || 0); gl.uniform1f(u.thin, l.mask != null && (n === 'fab' || n === 'neon') && !l.fade ? 1 : 0); gl.uniform3fv(u.gain, gain);
        const a = l.mask ?? -1, b = l.hole ?? -1, fi = a >= 0 ? Math.floor(a / 3) : b >= 0 ? Math.floor(b / 3) : -1; gl.uniform4f(u.use, a < 0 ? 0 : a % 3 + 1, b < 0 ? 0 : b % 3 + 1, fade, tl ? 1 : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fi < 0 ? white : T[sc.masks[fi].replace('.webp', '')]); gl.uniform1i(u.msk, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T[tl ? l.img + '_t' : l.img]); gl.uniform1i(u.img, 0); gl.bindVertexArray(l.m.va); gl.drawElements(gl.TRIANGLES, l.m.n, gl.UNSIGNED_INT, 0); };
      const scene = (n, op, fade, gain) => { for (const l of meta.scenes[n].layers) draw(n, l, l.fade ? op * fade : op, 0, gain); };
      /* far to near. Each doorway is a real hole, so the next room is always standing behind it */
      const inOff = ss(C('office')[2] - 1.1, C('office')[2] - .7, Z), inDesk = ss(C('desk')[2] - .42, C('desk')[2] - .06, Z);
      if (Z < ZD) { const [city, shop] = meta.scenes.front.layers; draw('front', city);
        const SZ = 16, dz = SZ - Z;
        if (Z < 9) { /* the sign stands on the roof line, behind the shop */
          const cap = tall ? 112 : 92, wmax = tall ? 560 : Math.min(880, vw / (cover * 1.045) * .87),   /* always fits the window, whatever its shape */
            hh0 = cap / S.cap, kk = Math.min(1, wmax / (hh0 * S.ar * (1 - 2 * S.pad / S.ar))), hh = hh0 * kk, ww = hh * S.ar, base = tall ? 124 : 120 + 14 * kk, y1 = base + S.pad * hh, y0 = y1 - hh, cx = tall ? 560 : 556;
          const toX = x => ((x - 520) / F * SZ - X) / dz * proj[0] + shx, toY = y => -(((y - 359) / F * SZ - Y) / dz * proj[1] + shy); S.r = [toX(cx - ww / 2), toY(y0), toX(cx + ww / 2), toY(y1)];
          gl.useProgram(L.p); gl.bindVertexArray(quad); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(L.u.img, 0); gl.uniform1f(L.u.t, st.t); gl.uniform1f(L.u.on, st.on); gl.uniform4f(L.u.r, ...S.r); gl.bindTexture(gl.TEXTURE_2D, S.st); gl.uniform1f(L.u.mir, -1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindTexture(gl.TEXTURE_2D, S.t); gl.uniform1f(L.u.mir, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        /* through the open doors: the real shop, warmed while you are still on the street */
        const warm = 1 - ss(6, 9.6, Z), open = meta.scenes.fab.ok ? ss(1.0, 4.2, Z) : 0; if (open > 0) { if (meta.scenes.neon.ok) scene('neon', 1, 1); scene('fab', 1, 0, [mix(1, 1.6, warm), mix(1, 1.18, warm), mix(1, .8, warm)]); }
        draw('front', shop, 1, 1 - open);
        if (Z < 5) { gl.useProgram(L.p); gl.bindVertexArray(quad); gl.blendFunc(gl.ONE, gl.ONE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.t); const g = y => -(((y - 359) / F * 10.2 - Y) / (10.2 - Z) * proj[1] + shy), hhp = tall ? 360 : 125, yy = tall ? 600 : 458; gl.uniform1f(L.u.mir, 1); gl.uniform1f(L.u.on, st.on * (1 - ss(1.5, 4.5, Z)) * (tall ? .5 : .55)); gl.uniform4f(L.u.r, S.r[0], g(yy), S.r[2], g(yy + hhp)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      } else { if (Z > ZN - 2.2 && meta.scenes.office.ok) scene('office', 1, 0); if (Z < ZO) scene('neon', 1, 1 - (meta.scenes.office.ok ? inOff : 0)); if (Z < ZN) scene('fab', 1, 0); }
      if (inDesk > 0) scene('desk', inDesk, 0);
      gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, ft); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(Q.p); gl.bindVertexArray(quad); gl.uniform4f(Q.u.r, -1, -1, 1, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ft); gl.uniform1i(Q.u.img, 0); gl.uniform1f(Q.u.blur, (st.blur || 0) + .055 * ss(ZD + 1.6, ZD + 3.2, Z) * (1 - ss(ZN - 3, ZN - 1.7, Z)));   /* lens blur at the edges while benches rush past */ gl.uniform1f(Q.u.t, (st.t * 7) % 1); gl.uniform1f(Q.u.dark, st.dark ?? 1); gl.uniform1f(Q.u.ar, ar); gl.uniform2f(Q.u.c, .5 + shx / 2, .5 - shy / 2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      /* where the laptop glass is, in CSS pixels, plus how much of it you can see */
      const dc = C('desk'), dp = pp('desk'), g = GLASS.map(([x, y]) => { const wx = dc[0] + (x - dp[0]) / F * GZ - X, wy = dc[1] + (y - dp[1]) / F * GZ - Y, wz = dg - Z; return [((wx / wz * proj[0] + shx) / 2 + .5) * cv.clientWidth, ((wy / wz * proj[1] + shy) / 2 + .5) * cv.clientHeight]; }); return { Z, glass: g, seen: Math.max(inDesk, ss(C('desk')[2] - .9, C('desk')[2] - .3, Z)), k };
    } };
  return api;
}
