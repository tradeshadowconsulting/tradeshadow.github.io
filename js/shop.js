// Scroll to camera, and the hand-over from laptop screen to live site.
import { createFly } from './fly.js';
const $ = i => document.getElementById(i), fly = $('fly'), fs = $('fs'), cv = $('fl'), trip = $('trip'), stage = $('stage'), R = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let F = null, p = 0, tp = 0, raf = 0, last = 0, mx = 0, my = 0, tx = 0, ty = 0, t0 = performance.now(), blur = 0, lastZ = 0, vis = true, held = null, slow = 0, seen = 0, ready; self.flyHold = false; self.flyReady = new Promise(r => ready = r); setTimeout(() => ready(), 9000);
const ROOMS = [[.30, .45, 'Fab floor'], [.535, .665, 'Neon bench'], [.735, .86, 'Back office']];

/* square to four-corner matrix: puts the real page on the laptop glass */
const quad = (sx, sy, sw, sh, q) => { const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, d = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / d, h = (dx1 * dy3 - dx3 * dy1) / d;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, e = y1 - y0 + g * y1, f = y3 - y0 + h * y3, i = y0, u = 1 / sw, v = 1 / sh, m = (k, l, n) => [k * u, l * v, n - k * u * sx - l * v * sy], A = m(a, b, c), B = m(e, f, i), C = m(g, h, 1); return `matrix3d(${[A[0], B[0], 0, C[0], A[1], B[1], 0, C[1], 0, 0, 1, 0, A[2], B[2], 0, C[2]].join()})`; };
const wear = o => { /* o: what the last frame said about the glass, or null once you have arrived */
  const on = !!o; if (on !== held) { held = on; trip.classList.toggle('held', on); stage.inert = on; if (!on) { stage.style.cssText = ''; } }
  const hold = on && o.seen < .02; if (hold !== self.flyHold) { self.flyHold = hold; dispatchEvent(new Event('fly')); }
  if (!on) return; const W = fs.clientWidth, H = fs.clientHeight; if (hold) { stage.style.opacity = 0; return; }
  /* the glass leans back a little; square it up as it fills the window */
  let q = o.glass.map(a => a.slice()); const L = Math.min(q[0][0], q[3][0]), Rr = Math.max(q[1][0], q[2][0]), T = q[0][1], B = q[2][1], sq = ss(.35, .92, o.k), rect = [[L, T], [Rr, T], [Rr, B], [L, B]]; q = q.map((a, i) => [a[0] + (rect[i][0] - a[0]) * sq, a[1] + (rect[i][1] - a[1]) * sq]);
  const w = Rr - L, h = B - T, s = Math.min(1, Math.max(w / W, h / H)), sw = Math.min(W, w / s), sh = Math.min(H, h / s), fx = sw * s / w, fy = sh * s / h, sx = (W - sw) / 2, sy = (H - sh) * (H > W * 1.1 ? .16 : .5);
  const P = (u, v) => { u = .5 + (u - .5) * fx; v = .5 + (v - .5) * fy; const a = q[0], b = q[1], c = q[2], d = q[3]; return [(a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v, (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v]; };
  const e = ss(.86, 1, o.k), c = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], fin = [[sx, sy], [sx + sw, sy], [sx + sw, sy + sh], [sx, sy + sh]].map(([x, y]) => [x, y]); const c2 = c.map((a, i) => [a[0] + (fin[i][0] - a[0]) * e, a[1] + (fin[i][1] - a[1]) * e]);
  stage.style.opacity = o.seen; stage.style.transform = quad(sx, sy, sw, sh, c2); stage.style.clipPath = `inset(${sy}px ${W - sx - sw}px ${H - sy - sh}px ${sx}px round ${3 * (1 - e) / s}px)`; };

const strike = t => { if (calm) return 1; /* the sign catches, drops, catches */ if (t < .35) return 0; if (t < .42) return .8; if (t < .55) return .08; if (t < .60) return .9; if (t < .82) return .2; if (t < .88) return 1; if (t < .95) return .5; return 1 - .025 * Math.max(0, Math.sin(t * 31) * Math.sin(t * 7.3)); };
const read = () => { const r = fly.getBoundingClientRect(), h = r.height - fs.offsetHeight; tp = clamp(-r.top / h); vis = r.bottom > fs.offsetHeight * .02; };
function frame(now) {
  raf = 0; if (!F || document.hidden) { last = 0; return; } const ms = last ? now - last : 16, dt = Math.min(ms / 1000, .05); last = now;
  if (calm || Math.abs(tp - p) > .55) p = tp; else p += (tp - p) * (1 - Math.exp(-dt * 7)); if (Math.abs(tp - p) < .00004) p = tp;
  if (p >= .99995 && tp >= 1) { wear(null); R.classList.remove('street'); last = 0; return; }
  mx += (tx - mx) * Math.min(1, dt * 3); my += (ty - my) * Math.min(1, dt * 3);
  const t = (now - t0) / 1000, o = F.render(p, { on: strike(t), t, mx, my, blur, dark: 1 }), v = Math.abs(o.Z - lastZ) / Math.max(dt, .008); lastZ = o.Z; blur += ((calm ? 0 : clamp(v * .016, 0, .13)) - blur) * Math.min(1, dt * 9);
  wear(o); $('fh').style.opacity = $('fk').style.opacity = 1 - ss(.02, .07, p); $('fk').style.visibility = p > .07 ? 'hidden' : ''; R.classList.toggle('street', p < .2);
  let a = 0; for (const [s, e, n] of ROOMS) if (p > s && p < e) { a = Math.min(ss(s, s + .02, p), 1 - ss(e - .02, e, p)); if ($('fn').textContent !== n) $('fn').textContent = n; } $('fr').style.opacity = a; if (a) $('fd').textContent = Math.max(0, Math.round((o.Z - 8.7) * 5.6)) + ' ft inside';
  if (++seen > 45 && ms < 250) { slow = ms > 27 ? slow + 1 : Math.max(0, slow - .5); if (slow > 22 && F.ratio > .6) { F.fit(Math.max(.6, F.ratio * .82)); slow = 0; seen = 0; } }
  if (vis && (!calm || p !== tp || F.dirty)) { F.dirty = 0; wake(); }
}
const wake = () => { if (!raf && F) raf = requestAnimationFrame(frame); };
addEventListener('scroll', () => { read(); wake(); }, { passive: true }); addEventListener('resize', () => { read(); if (F) { const tall = innerWidth / innerHeight < .8; if (tall !== F.tall) location.reload(); F.fit(F.ratio); F.dirty = 1; } wake(); }); document.addEventListener('visibilitychange', () => { last = 0; wake(); });
addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && !calm) { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); off(); });
const off = self.flyOff = () => { if (fly.classList.contains('off')) return; const y = trip.getBoundingClientRect().top, past = y <= 1; F = null; fly.classList.remove('on'); fly.classList.add('off'); R.classList.remove('street'); self.flyHold = false; trip.classList.remove('held'); stage.inert = false; stage.style.cssText = ''; if (past) scrollBy({ top: trip.getBoundingClientRect().top - y, behavior: 'instant' }); dispatchEvent(new Event('fly')); dispatchEvent(new Event('resize')); ready(); };
read(); R.classList.toggle('street', tp < .2);
if (tp < 1) { trip.classList.add('held'); held = true; stage.inert = true; stage.style.opacity = 0; self.flyHold = true; }
(async () => { try {
  await Promise.race([document.fonts.load('900 40px "Tilt Neon"'), new Promise(r => setTimeout(r, 2500))]);
  const small = touch && Math.min(screen.width, screen.height) < 600, tall = innerWidth / innerHeight < .8, f = await createFly(cv, small ? 'fly/s/' : 'fly/l/', { tall, max: small ? 2048 : 4096, onLoad: () => wake() });
  f.tall = tall; f.fit(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5)); F = f; p = tp; t0 = performance.now(); read(); frame(performance.now()); fly.classList.add('on'); wake(); f.rest.then(() => { f.dirty = 1; wake(); ready(); }).catch(() => ready()); if (tp >= 1) ready();
} catch (e) { console.warn('Flythrough is off:', e.message); off(); } })();
