// The place: one wall at night, one lot, eleven poles, one storefront.
// The page hands over a single number v (0 to 8) and this file works out everything from it.
//   0 mark   1 neon letter   2 LED letter   3 halo letter   4 it falls   5 never shows   6 still hot   7 storefront
import S from './shapes.js';
import SH from './shaders.js';
import { clamp, mix, ss, curve, sub, norm, cross, mul, T, RX, RY, RZ, SC, chain, at, look, lens, Geo, ears, makeGPU, glowMap } from './engine.js';

const TEAL = [.08, .90, .82], TEALH = [.55, 1.5, 1.42], AMB = [1, .30, .022], AMBH = [1.9, .95, .24], WHT = [1, .95, .88], I = T(0, 0, 0);
export const MARK = [0, 1.86, 1.35], LETTER = [11, 2.5, 0], LED = [15.2, 2.5, 0], HALO = [19.4, 2.5, 0], BLANK = [26.5, 2.45, 0], STORE = [95, 4.5, 9.2], WALLX = 31, BAY = [17.4, 21.4];
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/* ---- camera keys: v, look-at, direction back to the eye, metres that must fit (wide, high), lens blur ---- */
const SHOTS = [
  /* v      target             direction          wide high  blur */
  [0,      0, 1.22, 1.3,     .17, .055, 1,       3.9, 5.5,  .7],
  [.55,    .1, 1.25, 1.3,    -.12, .035, 1,      3.7, 4.7,  .9],
  [.80,    1.2, 1.7, 1.1,    -.12, .0, 1,        4.4, 5.0,  1.3],
  [1.10,   11, 2.45, .3,     -.30, -.02, 1,      2.9, 3.5,  1.2],
  [1.24,   11.1, 2.4, 2.1,   -.86, .10, .62,     5.0, 4.2,  1.0],
  [1.32,   11.1, 2.4, 2.1,   -.86, .10, .62,     5.0, 4.2,  1.0],
  [1.42,   11, 2.5, 4.1,     -.66, .05, .86,     2.8, 2.9,  1.5],
  [1.52,   11, 2.5, 3.0,     -.60, .06, .82,     2.6, 2.7,  1.6],
  [1.62,   11, 2.5, 2.1,     -.62, .09, .76,     2.8, 2.9,  1.4],
  [1.72,   11, 2.28, .95,    -.56, .16, .86,     2.2, 2.2,  1.4],
  [1.81,   10.75, 2.45, .3,  -.92, .16, .55,     1.7, 1.7,  1.6],
  [1.89,   11.6, 2.42, .9,   .42, .14, 1,        1.6, 1.5,  1.5],
  [2.05,   15.2, 2.45, .3,   -.34, -.03, 1,      2.5, 3.1,  1.2],
  [2.14,   15.2, 2.45, .3,   -.34, -.03, 1,      2.5, 3.1,  1.2],
  [2.28,   15.3, 2.38, 1.7,  -.86, .10, .62,     4.5, 4.0,  1.0],
  [2.33,   15.3, 2.38, 1.7,  -.86, .10, .62,     4.5, 4.0,  1.0],
  [2.44,   15.2, 2.5, 3.2,   -.70, .05, .80,     2.7, 2.8,  1.5],
  [2.57,   15.2, 2.62, 2.3,  -.50, .10, .86,     1.7, 1.8,  2.0],
  [2.70,   15.2, 2.5, 1.4,   -.66, .10, .74,     2.8, 2.9,  1.4],
  [2.83,   15.2, 2.16, .72,  -.52, .20, .86,     1.5, 1.5,  1.7],
  [3.00,   19.4, 2.5, .1,      -.30, -.03, 1,      2.9, 3.25,  1.0],
  [3.14,   19.4, 2.5, .1,      -.20, -.03, 1,      2.8, 3.2,  1.0],
  [3.36,   19.35, 2.5, 1.7,  -.62, .06, .86,     3.0, 3.1,  1.4],
  [3.51,   19.4, 2.55, 1.7,    -.16, .05, 1,       2.1, 2.2,  1.7],
  [3.65,   19.15, 2.5, .1,   -.74, .14, .62,     1.35, 1.4,  1.5],
  [3.86,   15.0, 2.35, .4,    -.52, .015, .86,    11.6, 5.0,  .8],
  [3.96,   15.1, 2.35, .4,    -.40, .015, .90,    11.8, 5.0,  .8],
  [4.06,   11, 2.35, .3,     -.24, -.02, 1,      3.0, 3.9,  1.0],
  [4.26,   11, 2.25, .3,     -.18, -.02, 1,      3.0, 3.8,  1.0],
  [4.60,   11.1, 1.35, .5,   -.10, .05, 1,       3.1, 3.5,  1.2],
  [4.90,   11.3, 1.25, .5,   .04, .06, 1,        3.1, 3.3,  1.3],
  [5.16,   26.5, 2.3, 0,    -.18, -.03, 1,       4.9, 4.2,  1.0],
  [5.80,   26.6, 2.3, 0,    .16, -.02, 1,        4.8, 4.0,  1.0],
  [6.16,   60, 5.0, 8.0,     -1, -.105, 0,       9, 15,     .42],
  [6.86,   60, 4.8, 8.4,     -1, -.10, 0,        9, 14,     .42],
  [7.30,   95, 3.9, 9.2,     -1, -.09, 0,        9.5, 11.4, .5],
  [8.00,   95, 4.3, 9.2,     -1, -.075, 0,       8.4, 9.8,  .5],
];
const cam = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => curve(SHOTS.map(k => [k[0], k[c]])));
/* where the object sits: beside the words on wide screens, above them on phones */
const SX = curve([[0, .40], [.6, .36], [1.1, .32], [3.70, .32], [3.84, .06], [3.98, .06], [4.08, .34], [5.85, .34], [6.15, 0], [8, 0]]);
const SY = curve([[0, .05], [1, .03], [3.7, .03], [3.85, .16], [3.98, .16], [4.08, .03], [6.1, .06], [7, .10], [7.3, .06], [8, .06]]);
const PY = curve([[0, .32], [1, .30], [4.95, .30], [5.15, .50], [5.85, .50], [6.16, .24], [7, .24], [7.3, .22], [8, .22]]);

/* the parts in the order they are named: six for neon, four for LED, three for halo */
export const STOPS = [1.42, 1.52, 1.62, 1.72, 1.81, 1.89, 2.44, 2.57, 2.70, 2.83, 3.36, 3.51, 3.65];

const load = async u => { const m = new Image(); m.src = u; await m.decode(); return m; };

export async function createWorld(canvas, { calm = false, lite = false } = {}) {
  const pics = Object.fromEntries(await Promise.all(['steel.webp', 'steel_n.jpg', 'conc.webp', 'conc_n.jpg', 'asph.webp', 'asph_n.jpg', 'can.png', 'ret.png', 'halo.png'].map(async n => [n.split('.')[0], await load('tex/' + n)])));
  const G = makeGPU(canvas), gl = G.gl, P = {}; for (const k in SH) P[k] = G.program(...SH[k]);
  const X = {}; for (const k in pics) X[k] = G.texture(pics[k], /can|ret/.test(k) ? {} : k === 'halo' ? { mips: true } : { srgb: !/_n/.test(k), mips: true, tile: true, aniso: 8 });
  const envT = G.night(), sh = G.shadow(lite ? 1024 : 2048); G.bind(8, envT); G.bind(9, sh.tex);
  /* fixed picture slots */
  const slot = { uMap: 0, uMapA: 1, uRet: 2, uTex: 3, uOff: 4, uOn: 5, uRef: 6, uGr: 7, uHalo: 10, uSc: 11, uSn: 12, uCc: 7, uCn: 13, uAc: 14, uAn: 15 };
  const hold = () => { G.bind(8, envT); G.bind(9, sh.tex); G.bind(7, X.conc); G.bind(10, X.halo); G.bind(11, X.steel); G.bind(12, X.steel_n); G.bind(13, X.conc_n); G.bind(14, X.asph); G.bind(15, X.asph_n); G.bind(0, X.can); G.bind(2, X.ret); G.bind(1, mapA); };

  /* ---- build ---- */
  const full = G.mesh((g => { g.p(-1, -1, 0, 0, 0, 1); g.p(3, -1, 0, 0, 0, 1); g.p(-1, 3, 0, 0, 0, 1); g.i.push(0, 1, 2); return g; })(new Geo()));
  const M = {}, B = (n, f) => { const g = new Geo(); f(g); M[n] = G.mesh(g); };
  const L = S.letter, O = L.outline, nO = O.length, nor = O.map((p, i) => { const a = O[(i - 2 + nO) % nO], b = O[(i + 2) % nO], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d]; }), off = d => O.map((p, i) => [p[0] - nor[i][0] * d, p[1] - nor[i][1] * d]);
  B('stroke', g => g.tube(S.stroke, 0, S.r, 26)); B('stem', g => g.tube(S.stem, 0, S.r, 26));
  B('bolt', g => { const t = ears(S.bolt), ccw = S.bolt.slice(); let a = 0; ccw.forEach((p, i) => { const q = ccw[(i + 1) % ccw.length]; a += p[0] * q[1] - q[0] * p[1]; }); const o = a < 0 ? ccw.reverse() : ccw; g.plate(S.bolt, t, .06, 1); g.plate(S.bolt, t, -.06, -1); g.walls(o, -.06, .06, 1, true); });
  B('swoosh', g => g.tube(S.swoosh, .02, u => .0035 + .0165 * Math.pow(u < .9 ? u / .9 : 1, .8) * (u > .9 ? 1 - (u - .9) / .1 * .75 : 1), 12));
  B('hang', g => { for (const x of [-1.15, .75]) { g.cyl([x, 1.36, 0], [x, 9, 0], .005, .005, 6, false); g.cyl([x - .028, 1.262, 0], [x + .028, 1.262, 0], .096, .096, 28); g.box(x, 1.375, 0, .05, .05, .03); g.cyl([x, 1.375, -.03], [x, 1.375, .03], .012, .012, 8); } });

  /* ---- neon letter: open-face can, bent glass, high-voltage gear ---- */
  const rivet = (g, z, step, r = .0075) => { for (let i = 4; i < nO; i += step) g.dome([O[i][0], O[i][1], z], [nor[i][0], nor[i][1], 0], r, .004, 10); };
  B('can', g => { g.walls(O, -.14, .14, 1); g.plate(L.v, L.t, -.14, -1); g.lip(O, [[-.004, -.141, 1, 0], [-.004, -.128, 1, 0], [0, -.126, .5, .8]]); rivet(g, -.112, 13); rivet(g, .112, 21); });
  B('canIn', g => { g.walls(off(.01), -.125, .14, -1); g.plate(L.v, L.t, -.125, 1, L.v.map(() => -1)); g.lip(off(.0), [[0, .14, 0, 1], [.01, .14, 0, 1]]); });
  B('trim', g => g.lip(O, [[-.007, .108, 1, 0], [-.007, .156, 1, 0], [-.004, .1645, .7, .7], [.002, .168, 0, 1], [.018, .168, 0, 1], [.0235, .1645, -.7, .7], [.024, .157, -1, 0]]));
  B('screw', g => rivet(g, .132, 26, .008)); B('face', g => { g.plate(L.v, L.t, .158, 1, L.d); });
  B('tube', g => g.tube(L.tube, 0, .024, 18));
  const tn = L.tube.length, ends = [[L.tube[0], L.tube[4]], [L.tube[tn - 1], L.tube[tn - 5]]];
  B('posts', g => { for (const k of [14, 40, 66, 92, 118, 144, 170, 196, 218]) { const p = L.tube[Math.min(k, tn - 1)]; g.cyl([p[0], p[1], -.125], [p[0], p[1], -.118], .024, .024, 14); g.cyl([p[0], p[1], -.118], [p[0], p[1], -.026], .009, .009, 10); g.cyl([p[0], p[1], -.034], [p[0], p[1], -.022], .017, .020, 12); } });
  B('boots', g => { for (const [p] of ends) { g.cyl([p[0], p[1], -.125], [p[0], p[1], -.04], .034, .030, 18); g.cyl([p[0], p[1], -.125], [p[0], p[1], -.112], .045, .045, 18); g.cyl([p[0], p[1], -.04], [p[0], p[1], -.028], .030, .026, 18); } });
  B('elec', g => { for (const [p] of ends) g.cyl([p[0], p[1], -.03], [p[0], p[1], .006], .0235, .0235, 18); });
  B('race', g => { g.box(0, 0, 0, 1.62, .19, .15); }); B('raceB', g => { for (const x of [-1, 1]) { g.box(x * .8125, 0, 0, .006, .202, .162); g.box(x * .795, 0, .079, .03, .20, .004); } for (const x of [-.72, -.3, .15, .56]) for (const y of [-.07, .07]) g.dome([x, y, .075], [0, 0, 1], .0085, .004, 10); g.cyl([-.4, 0, .075], [-.4, 0, .079], .026, .026, 18); g.cyl([.28, 0, .075], [.28, 0, .079], .026, .026, 18); g.box(0, -.0955, 0, 1.6, .002, .01); });
  B('conduit', g => { const p = []; for (let i = 0; i < 9; i++) p.push([-.82 - i * .045, -.0 - .012 * i * i * .55, -.0 - .01 * i]); g.wire(p, .021, 12, 5); g.cyl([-.80, 0, 0], [-.845, 0, 0], .032, .032, 6); g.cyl([-.845, 0, 0], [-.875, 0, 0], .027, .025, 14); });
  B('trans', g => { g.box(0, 0, 0, .54, .19, .165); for (const x of [-1, 1]) g.box(x * .30, -.075, 0, .06, .012, .13); }); B('transP', g => { g.box(0, .0, .0835, .40, .125, .002); });
  B('cer', g => { for (const x of [-.2, .2]) for (let k = 0; k < 5; k++) g.cyl([x, .095 + k * .022, 0], [x, .113 + k * .022, 0], k % 2 ? .020 : .034, k % 2 ? .020 : .031, 18); });
  B('gto', g => { g.wire([[-.2, .21, 0], [-.2, .27, .0], [-.23, .33, .03], [-.33, .34, .06], [-.42, .27, .05], [-.46, .16, .02], [-.45, .06, .0]], .0085, 10); g.wire([[.2, .21, 0], [.2, .28, .01], [.25, .35, .04], [.36, .36, .05], [.44, .28, .02], [.46, .18, -.01]], .0085, 10); g.wire([[-.28, 0, .02], [-.36, -.02, .03], [-.44, -.09, .02], [-.47, -.2, .0]], .007, 8); });
  B('stud', g => { for (const x of [-.62, .62]) for (const y of [-.055, .055]) { for (let k = 0; k < 24; k++) g.cyl([x, y, -.02 + k * .0125], [x, y, -.0135 + k * .0125], .0118, .0098, 10, false), g.cyl([x, y, -.0135 + k * .0125], [x, y, -.0075 + k * .0125], .0098, .0118, 10, false); g.cyl([x, y, .28], [x, y, .284], .0118, .009, 10); g.cyl([x, y, .012], [x, y, .034], .026, .026, 6); g.cyl([x, y, .003], [x, y, .012], .038, .038, 22); } });
  B('sw', g => { g.box(0, 0, 0, .15, .25, .12); g.box(0, 0, .063, .162, .262, .008); for (const y of [-.115, .115]) g.dome([0, y, .067], [0, 0, 1], .008, .004, 10); }); B('swP', g => g.box(0, 0, .068, .10, .16, .002)); B('lever', g => { g.cyl([0, 0, -.01], [0, 0, .055], .010, .012, 14); g.dome([0, 0, .055], [0, 0, 1], .012, .010, 14); });

  /* ---- LED letter: modules on a white back, acrylic face, low-voltage supply ---- */
  const mods = (gB, gL, gW, list, z, f) => { for (const [x, y, a] of list) { const c = Math.cos(a), s = Math.sin(a), q = (u, v, w) => [x + u * c - v * s, y + u * s + v * c, z + w * f]; const bx = (u, w, h, d0, d1) => { const k = [[-u, -w], [u, -w], [u, w], [-u, w]].map(([i, j]) => [q(i, j, d0), q(i * .94, j * .9, d1)]); const m = k.map(e => [e[0], e[1]]); gB.quad(...m.map(e => gB.p(...e[1], 0, 0, f))); for (let i = 0; i < 4; i++) { const A = m[i], C = m[(i + 1) % 4], nx = A[0][1] - C[0][1], ny = C[0][0] - A[0][0], l = Math.hypot(nx, ny) || 1; gB.quad(gB.p(...A[0], -nx / l, -ny / l, .2), gB.p(...C[0], -nx / l, -ny / l, .2), gB.p(...C[1], -nx / l, -ny / l, .2), gB.p(...A[1], -nx / l, -ny / l, .2)); } }; bx(.034, .0135, 0, 0, .0085); for (const u of [-.021, 0, .021]) gL.dome(q(u, 0, .0085), [0, 0, f], .0072, .0055, 12); }
    const n = list.length; for (let i = 0; i < n - 1; i++) { const A = list[i], C = list[i + 1]; if (Math.hypot(A[0] - C[0], A[1] - C[1]) > .3) continue; const e = (m, u, v) => [m[0] + u * Math.cos(m[2]) - v * Math.sin(m[2]), m[1] + u * Math.sin(m[2]) + v * Math.cos(m[2])]; for (const [v, k] of [[.006, 0], [-.006, 1]]) { const a = e(A, .033, v), b = e(C, -.033, v), md = [(a[0] + b[0]) / 2 + (k ? .003 : -.002), (a[1] + b[1]) / 2 - .004 - ((i * 7 + k * 3) % 5) * .0012]; gW[k].wire([[...a, z + .004 * f], [...md, z + .008 * f], [...b, z + .004 * f]], .0023, 6, 4); } } };
  const mk = (n, list, z, f) => { const b = new Geo(), l = new Geo(), w = [new Geo(), new Geo()]; mods(b, l, w, list, z, f); M[n + 'B'] = G.mesh(b); M[n + 'L'] = G.mesh(l); M[n + 'R'] = G.mesh(w[0]); M[n + 'K'] = G.mesh(w[1]); };
  mk('led', L.led, -.123, 1);
  B('psu', g => { g.box(0, 0, 0, .40, .105, .055); for (let i = 0; i < 9; i++) g.box(-.16 + i * .04, 0, .029, .008, .100, .006); for (const x of [-1, 1]) { g.box(x * .222, 0, -.022, .05, .07, .006); g.dome([x * .228, 0, -.019], [0, 0, 1], .010, .005, 10); } }); B('psuP', g => g.box(0, 0, .033, .27, .085, .002));
  B('psuR', g => { g.wire([[.2, .015, .0], [.27, .02, .01], [.34, .09, .03], [.35, .24, .05], [.27, .36, .06], [.16, .44, .06]], .0055, 8); }); B('psuK', g => { g.wire([[.2, -.012, .0], [.29, -.01, .015], [.375, .07, .04], [.385, .23, .06], [.30, .37, .07], [.18, .45, .07]], .0055, 8); g.wire([[-.2, .0, 0], [-.28, .0, .0], [-.36, -.05, .0], [-.42, -.16, -.01], [-.44, -.3, -.03]], .009, 8); });

  /* ---- halo letter: solid metal face, open back, light thrown at the wall ---- */
  const Z0 = .065, Z1 = .19;
  B('shell', g => { g.walls(O, Z0, Z1 - .006, 1); g.lip(O, [[0, Z1 - .006, 1, 0], [.0018, Z1 - .0018, .7, .7], [.006, Z1, 0, 1]]); g.plate(L.v.map((p, i) => i < nO ? off(.006)[i] : p), L.t, Z1, 1); });
  B('shellIn', g => { g.walls(off(.007), Z0, Z1 - .008, -1); g.plate(L.v, L.t, Z1 - .008, -1); g.lip(O, [[0, Z0, 0, -1], [.007, Z0, 0, -1]]); });
  mk('hal', L.led2, Z0 + .035, -1); B('lexan', g => g.plate(L.v, L.t, Z0 + .037, -1, L.d));
  const SO = [2, 9, 17, 24, 31, 38, 46, 54].map(i => L.led[Math.min(i, L.led.length - 1)]);
  const SF = SO.slice().sort((a, b) => a[0] - b[0] + (Math.abs(a[1]) - Math.abs(b[1])) * .6)[0];
  B('spacer', g => { for (const [x, y] of SO) g.cyl([x, y, 0], [x, y, Z0], .017, .017, 20); }); B('rod', g => { for (const [x, y] of SO) { for (let k = 0; k < 12; k++) { g.cyl([x, y, Z0 - .004 + k * .0095], [x, y, Z0 + .001 + k * .0095], .0072, .0058, 9, false); g.cyl([x, y, Z0 + .001 + k * .0095], [x, y, Z0 + .0055 + k * .0095], .0058, .0072, 9, false); } g.cyl([x, y, Z0 + .11], [x, y, Z0 + .1115], .0072, .005, 9); g.cyl([x, y, Z0], [x, y, Z0 + .004], .020, .020, 18); } });

  /* ---- the lot ---- */
  B('pole', g => { g.cyl([0, .75, 0], [0, 8.1, 0], .115, .07, 20); g.cyl([0, 8, 0], [-1.5, 8.25, 0], .045, .04, 12); g.box(-1.75, 8.24, 0, .85, .11, .34); g.box(-1.75, 8.30, 0, .5, .05, .24); g.box(0, .765, 0, .34, .03, .34); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.cyl([a * .13, .78, b * .13], [a * .13, .84, b * .13], .014, .014, 8); g.cyl([a * .13, .785, b * .13], [a * .13, .81, b * .13], .026, .026, 6); } g.box(-.112, 1.35, 0, .016, .30, .115); });
  B('base', g => g.cyl([0, 0, 0], [0, .75, 0], .30, .30, 30)); B('lampg', g => g.box(-1.78, 8.175, 0, .66, .03, .26)); B('beam', g => g.cyl([0, 0, 0], [0, -8.1, 0], .3, 3.6, 40, false));
  B('wall', g => { g.quad(g.p(-40, 0, 0, 0, 0, 1), g.p(WALLX, 0, 0, 0, 0, 1), g.p(WALLX, 7, 0, 0, 0, 1), g.p(-40, 7, 0, 0, 0, 1)); g.quad(g.p(WALLX, 0, 0, 1, 0, 0), g.p(WALLX, 0, -30, 1, 0, 0), g.p(WALLX, 7, -30, 1, 0, 0), g.p(WALLX, 7, 0, 1, 0, 0)); });
  B('cap', g => { g.box((WALLX - 40) / 2, 7.06, 0, WALLX + 40.2, .16, .22); g.box(WALLX, 7.06, -15, .22, .16, 30); for (const x of BAY) g.box(x, 3.76, .012, .07, 6.48, .034); g.box((WALLX - 40) / 2, .53, .012, WALLX + 40, .035, .05); });
  B('floor', g => g.quad(g.p(-60, 0, 60, 0, 1, 0), g.p(160, 0, 60, 0, 1, 0), g.p(160, 0, -60, 0, 1, 0), g.p(-60, 0, -60, 0, 1, 0)));
  B('paper', g => { const nx = 44, ny = 22; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g.p((i / nx - .5) * 3.8, (j / ny - .5) * 1.62, .03, 0, 0, 1, i / nx, j / ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; g.quad(a, a + 1, a + nx + 2, a + nx + 1); } });
  B('photo', g => g.quad(g.p(0, -4.5, -8, -1, 0, 0, 0, 0), g.p(0, -4.5, 8, -1, 0, 0, 1, 0), g.p(0, 4.5, 8, -1, 0, 0, 1, 1), g.p(0, 4.5, -8, -1, 0, 0, 0, 1)));

  const extA = [-5.2, -4, 5.2, 4], extC = [-1.05, -1.15, 1.05, 1.15], extH = [-2, -2, 2, 2];
  const mapA = glowMap(G, [[S.stroke, S.stem, [S.bolt[1], S.bolt[2], S.bolt[3], S.bolt[4]]], [S.swoosh]], extA, 104, 80, 1.3);
  const w3 = (e, o) => [e[0] + o[0], e[1] + o[1], e[2] + o[0], e[3] + o[1]], poly = new Float32Array(S.bolt.flat());

  /* full-size install pattern, the way it goes up on a real wall */
  const paper = (() => { const c = document.createElement('canvas'); c.width = 1536; c.height = 655; const x = c.getContext('2d');
    x.fillStyle = '#cbb893'; x.fillRect(0, 0, 1536, 655); x.strokeStyle = 'rgba(20,40,70,.30)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 335); x.lineTo(1536, 335); x.moveTo(768, 0); x.lineTo(768, 655); x.stroke();
    x.font = '900 400px "Tilt Neon",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = '#16335c'; x.lineWidth = 7; x.strokeText('OPEN', 768, 350, 1300);
    x.lineWidth = 3; for (const [a, b] of [[215, 170], [215, 520], [560, 170], [560, 520], [930, 170], [930, 520], [1320, 170], [1320, 520]]) { x.strokeStyle = '#7a1f12'; x.beginPath(); x.arc(a, b, 15, 0, 7); x.moveTo(a - 27, b); x.lineTo(a + 27, b); x.moveTo(a, b - 27); x.lineTo(a, b + 27); x.stroke(); }
    x.fillStyle = '#16335c'; x.font = '600 30px Barlow,sans-serif'; x.textAlign = 'left'; x.fillText('INSTALL PATTERN, FULL SIZE', 44, 48); x.textAlign = 'right'; x.fillText('DRILL AT MARKS', 1490, 48); x.textAlign = 'center'; x.fillText('CL', 768, 620);
    x.fillStyle = '#2b6fae'; for (const [a, b, r] of [[60, 14, -.5], [1476, 14, .5], [60, 641, .5], [1476, 641, -.5], [768, 6, 0]]) { x.save(); x.translate(a, b); x.rotate(r); x.fillRect(-75, -20, 150, 40); x.restore(); } return G.texture(c, { srgb: true, mips: true }); })();
  /* data plates, printed like the real ones but with no maker's name */
  const plate = (w, h, bg, ink, rows, box) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = ink; x.lineWidth = 5; x.strokeRect(10, 10, w - 20, h - 20); if (box) { x.fillStyle = box[0]; x.fillRect(...box.slice(1)); } for (const [t, X_, Y_, s, col, al] of rows) { x.fillStyle = col || ink; x.textAlign = al || 'left'; x.font = `600 ${s}px Barlow,sans-serif`; x.fillText(t, X_, Y_); } x.globalAlpha = .10; for (let i = 0; i < 260; i++) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect((i * 97.3) % w, (i * 53.7) % h, 2 + i % 23, 1 + i % 2); } return G.texture(c, { srgb: true, mips: true, aniso: 8 }); };
  const lab = {
    trans: plate(800, 250, '#c9c6ba', '#151515', [['NEON SIGN TRANSFORMER', 32, 62, 46], ['PRIMARY 120 V   60 HZ', 32, 112, 32], ['SECONDARY 9000 V   30 MA', 32, 154, 32], ['OUTDOOR TYPE   GROUND CASE', 32, 196, 28], ['HIGH', 662, 128, 50, '#fff', 'center'], ['VOLTAGE', 662, 178, 40, '#fff', 'center']], ['#b3261a', 548, 66, 228, 136]),
    psu: plate(810, 255, '#d9dcdc', '#101414', [['LED POWER SUPPLY', 32, 66, 54], ['INPUT 100-277 V AC', 32, 122, 34], ['OUTPUT 12 V DC   5 A   60 W', 32, 166, 34], ['CLASS 2   DAMP LOCATION', 32, 210, 30], ['12V', 690, 156, 88, '#101414', 'center']]),
    sw: plate(400, 640, '#c43a1c', '#fff4e6', [['SIGN', 200, 96, 74, '', 'center'], ['DISCONNECT', 200, 160, 56, '', 'center'], ['ON', 200, 262, 66, '', 'center'], ['OFF', 200, 470, 66, '', 'center'], ['LOCK OUT', 200, 556, 44, '', 'center'], ['TAG OUT', 200, 604, 44, '', 'center']]),
  };
  const blank = G.texture(new Uint8Array([0, 0, 0, 255]), { w: 1, h: 1 }); let offT = blank, onT = blank;

  /* ---- live state ---- */
  const st = { t: 0, v: 0, time: 0, strike: -1, mark: 0, front: 0, yaw: 0, vy: 0, px: 0, py: 0, tx: 0, ty: 0, power: 1, store: 0, storeT: -1, poles: Array(11).fill(0), beam: [.5, .62], beamT: [.5, .62], photo: 0, shake: 0, lite };
  const spk = [], sBuf = G.stream(6 * 420);
  const burst = (p, n, f, up = 1, col = AMBH) => { if (calm) return; for (let i = 0; i < n && spk.length < 420; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - .6 * up, v = f * (.25 + Math.random()); spk.push({ p: p.slice(), v: [Math.cos(a) * v * .8, (e + up) * v * .6, Math.sin(a) * v * .8], l: .5 + Math.random() * .9, c: col, w: .004 + Math.random() * .006 }); } };
  let W = 0, H = 0, ratio = 1, wasLite = lite, view = {}, tgt = null, ref = null, aoT = null, aoB = null, dofT = null, dofB = null, chainT = [], landed = false, swung = false;

  function fit(r) {
    ratio = r; const w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r)); if (w === W && h === H && wasLite === st.lite) return; wasLite = st.lite;
    W = canvas.width = w; H = canvas.height = h; for (const o of [tgt, ref, aoT, aoB, dofT, dofB, ...chainT]) o?.free();
    gl.activeTexture(gl.TEXTURE0); tgt = G.target(W, H, { msaa: 4, zTex: true }); ref = G.target(Math.max(2, W >> (st.lite ? 2 : 1)), Math.max(2, H >> (st.lite ? 2 : 1)), { depth: true, mips: true });
    const a2 = Math.max(2, W >> 1), b2 = Math.max(2, H >> 1); aoT = G.target(a2, b2); aoB = G.target(a2, b2); dofT = G.target(a2, b2); dofB = G.target(a2, b2);
    chainT = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 6 && a > 6 && b > 6; i++) { chainT.push(G.target(a, b)); a >>= 1; b >>= 1; }
  }
  /* eleven poles across the lot. They part as you drive through to the storefront */
  const tall = () => W / H < .8, PX = [-1, 2, -2, 3, -1, 3, -3, 2, -2, 2, -1];
  const poleZ = i => { const sp = tall() ? clamp(W / H * 1.62, .62, 1.2) : clamp(W / H * 1.24, 1.0, 2.3); return 8 + (i - 5) * sp + (i < 6 ? -1 : 1) * 9 * ss(4.92, 5.2, st.t); };
  const poleX = i => 60 + PX[i] * (tall() ? .6 : 1);

  /* where the letter is while it hangs, swings, drops and lands */
  function letterPose(t) {
    const p = t - 2, piv = [-.56, .02]; let ang = 0, pit = 0, x = LETTER[0], y = LETTER[1], z = .34;
    if (p <= .24) return { m: T(x, y, z), on: 1 };
    const sw = clamp((p - .24) / .22), a1 = -.62 * (1 - Math.exp(-3.4 * sw) * Math.cos(8 * sw)); ang = a1;
    const pv = (a) => { const c = Math.cos(a), s = Math.sin(a); return [x + piv[0] - (c * piv[0] - s * piv[1]), y + piv[1] - (s * piv[0] + c * piv[1])]; };
    let [ax, ay] = pv(ang); const low = (a, q) => { let m = 9; for (const o of L.outline) { const yy = (Math.sin(a) * o[0] + Math.cos(a) * o[1]) * Math.cos(q); m = Math.min(m, yy - .16 * Math.abs(Math.sin(q))); } return -m; };
    const d = clamp((p - .46) / .13);
    if (d > 0) { const eA = -1.02, eP = -.24, b = clamp((p - .59) / .12); ang = mix(ang, eA, d) + (b > 0 && b < 1 ? .10 * Math.sin(b * 6.28) * (1 - b) : 0); pit = eP * d; const gy = low(ang, pit) + .015; ax = mix(ax, 11.25, d); ay = mix(ay, gy, d * d) + (b > 0 && b < 1 ? .30 * Math.sin(b * 3.1416) * (1 - b * .4) : 0); z = mix(.34, .82, d); }
    return { m: chain(T(ax, ay, z), RX(pit), RZ(ang)), on: d > 0 ? 0 : 1, land: p >= .59, swing: p > .26 };
  }

  function aim(v) {
    const asp = W / H, port = ss(1.12, .82, asp), k = cam.map(f => f(v)), fov = .54, pole = ss(6.0, 6.16, v) * (1 - ss(6.86, 7.2, v));
    /* on wide screens the object only gets its own side of the picture */
    const room = mix(asp * (1 - Math.abs(SX(v)) * .62), asp * .94, port), fitH = mix(k[7], k[7] * 1.32, port * (1 - pole));
    const dist = Math.max(fitH, k[6] / room) / (2 * Math.tan(fov / 2)), d = norm([k[3], k[4], k[5]]);
    const eye = [k[0] + d[0] * dist, Math.max(.32, k[1] + d[1] * dist), k[2] + d[2] * dist], to = [k[0], k[1], k[2]];
    const c = look(eye, to), amp = dist * .035; if (!calm) { const q = st.time, hx = (Math.sin(q * .53) + .6 * Math.sin(q * 1.13 + 1)) * .0016 * dist, hy = (Math.sin(q * .71 + 2) + .5 * Math.sin(q * 1.37)) * .0012 * dist; for (let i = 0; i < 3; i++) eye[i] += c.r[i] * (st.px * amp + hx) + c.u[i] * (hy - st.py * amp * .5); }
    if (st.shake > .001) { eye[0] += Math.sin(st.time * 71) * .05 * st.shake; eye[1] += Math.sin(st.time * 57) * .06 * st.shake; } eye[1] = Math.max(.3, eye[1]);
    const sx = SX(v) * (1 - port), sy = mix(SY(v), PY(v), port), m = look(eye, to), pr = lens(fov, asp, .1, 260, sx, sy);
    view = { eye, vp: mul(pr, m.m), r: m.r, u: m.u, f: m.f, k: [Math.tan(fov / 2) * asp, Math.tan(fov / 2)], s: [sx, sy], port, dist, to, blur: k[8] };
  }

  function frameState(dt) {
    st.time += dt; const t = st.t, e = 1 - Math.exp(-dt * 5); st.px += (st.tx - st.px) * e; st.py += (st.ty - st.py) * e; st.shake *= Math.exp(-dt * 7);
    if (!st.held) { st.yaw = clamp(st.yaw + st.vy * dt, -1.05, 1.05); st.vy *= Math.exp(-dt * 2.2); st.yaw *= Math.exp(-dt * 1.1); }
    /* strike: two stutters, then the arc runs down the glass. Under three flashes a second. */
    const s = calm ? 9 : st.strike < 0 ? -1 : st.time - st.strike;
    if (s < 0) { st.mark = 0; st.front = 1.2; } else if (s < .14) { st.mark = .55; st.front = .3; } else if (s < .62) { st.mark = .03; st.front = .3; } else if (s < .76) { st.mark = .75; st.front = .55; } else if (s < 1.15) { st.mark = .05; st.front = .55; }
    else { st.mark = 1; st.front = Math.min(1.2, .1 + (s - 1.15) * 1.1); }
    st.mark *= st.power; if (s > 3 && !calm) st.mark *= .975 + .025 * Math.sin(st.time * 9) * Math.sin(st.time * 2.3);
    const q = calm ? 9 : st.storeT < 0 ? 9 : st.time - st.storeT, on = st.storeOn; st.store = !on ? 0 : q < .1 ? .7 : q < .5 ? .06 : q < .64 ? .8 : q < .95 ? .1 : 1;
    st.beam[0] += (st.beamT[0] - st.beam[0]) * e; st.beam[1] += (st.beamT[1] - st.beam[1]) * e;
    for (const p of spk) { p.l -= dt; p.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) p.p[i] += p.v[i] * dt; if (p.p[1] < .02) { p.p[1] = .02; p.v[1] *= -.38; p.v[0] *= .6; p.v[2] *= .6; } } for (let i = spk.length; i--;) if (spk[i].l <= 0) spk.splice(i, 1);
  }

  /* everything the shaders need this frame */
  function lights(t, v, p) {
    const l = [], add = (q, c, w = 0) => { if (l.length < 16 && c[0] + c[1] + c[2] > .001) l.push([q, c, w]); };
    const nearM = 1 - ss(1.0, 1.2, t);
    if (nearM > 0 && st.mark > .01) { const R = p.mark, lv = st.mark * nearM, f = u => st.front >= u ? lv : 0; for (const u of [.06, .24, .42, .56, .70, .86]) { const q = S.stroke[Math.round(u * (S.stroke.length - 1))]; add(at(R, [q[0], q[1], 0]).slice(0, 3), scale(TEAL, 2.6 * f(u)), u === .24 || u === .70 ? 1.5 : 0); } for (const u of [.35, .85]) { const q = S.stem[Math.round(u * 23)]; add(at(R, [q[0], q[1], 0]).slice(0, 3), scale(TEAL, 2.1 * f(u)), 0); } add(at(R, [.62, -.3, .1]).slice(0, 3), scale(TEAL, 1.8 * lv), 0); const w = S.swoosh[62]; add(at(R, [w[0], w[1], .1]).slice(0, 3), scale(AMB, 1.0 * lv), .7); }
    const b = p.lvl * ss(.9, 1.05, t) * (1 - ss(3.0, 3.2, t)); if (b > .01) for (const q of [[-.35, .55], [.35, -.15], [-.1, -.7]]) add(at(p.tubeM, [q[0], q[1], .50]).slice(0, 3), scale(AMB, 2.6 * b), q[0] > 0 ? 1.4 : 0);
    if (p.led > .01) for (const q of [[-.3, .5], [.3, -.45]]) add(at(p.ledM, [q[0], q[1], .95]).slice(0, 3), scale(WHT, 2.6 * p.led), q[0] > 0 ? 1.1 : 0);
    if (p.halo > .01) { if (p.turn > .3) for (const q of [[-.35, .6], [.35, -.55]]) add(at(p.shell, [q[0], q[1], -.55]).slice(0, 3), scale(TEAL, 1.5 * p.halo), q[0] > 0 ? 1 : 0); else for (const q of [[-.9, .75], [.95, -.75], [.1, .05]]) add([HALO[0] + q[0], HALO[1] + q[1], .16], scale(TEAL, .16 * p.halo), .9); }
    const nv = ss(3.02, 3.2, t) * (1 - ss(3.95, 4.1, t)); if (nv > 0) { const a = (t - 3) * 3.2 * 6.283, x = Math.cos(a); add([BLANK[0] - 7 * Math.sin(a * .5 + .6), 5.4, 3.6], scale([1, .80, .52], nv * (62 + 32 * x)), .05); }
    const fill = ss(.85, 1.15, t) * (1 - ss(4.0, 4.14, t)); if (fill > 0) add([clamp(view.to[0], 11, 26.5) + 5.5, 3.0, 5.5], scale([1, .52, .18], 4 * fill), 0);
    const lot = ss(3.95, 4.1, t); if (lot > 0) { for (let i = 0; i < 11; i++) if (st.poles[i] > 0) add([poleX(i) - 1.78, 7.9, poleZ(i)], scale([1, .46, .10], 110 * st.poles[i] * (1 - ss(5.0, 5.3, t))), .13); add([88, 11, 2], scale(TEAL, 60 * (1 - st.store)), .10); }
    if (st.store > 0 && t > 4.6) { add([93.2, 6.6, 9.2], scale(AMB, 120 * st.store), .10); add([93.6, 4.2, 9.2], scale([1, .5, .1], 60 * st.store), 0); }
    const n = l.length, uL = new Float32Array(64), uC = new Float32Array(48); l.forEach(([q, c, w], i) => { uL.set([...q, w], i * 4); uC.set(c, i * 3); });
    /* one hard-ish work light on a stand, the only thing that throws shadows */
    const kx = clamp(view.to[0], 11, 26.5), c = [kx, 2.2, .5], key = [kx - 3.9, 6.3, 6.6], ki = ss(.85, 1.15, t) * (1 - ss(4.0, 4.14, t)) * (nv > 0 ? 1 - .75 * nv : 1) * (1 + .9 * p.away + .25 * ss(2.4, 2.6, t) + .35 * p.ex2), d = norm(sub(c, key)), m = mul(lens(1.42, 1, 2.5, 18), look(key, c).m);
    return { uL, uC, uN: n, uShM: m, uKey: key, uKeyC: scale([.72, .95, 1], 27 * ki), uKeyD: d, uShR: .0042, kOn: ki > .01 };
  }

  /* every solid thing, once for the shadow and once for the picture */
  function solids(t, v, p, put) {
    const steel = [.52, .53, .54], alu = [.36, .365, .37], blk = [.022, .024, .026], wht = [.74, .74, .72], rub = [.016, .016, .017];
    if (t < 1.4) put('hang', p.mark, steel, 1, .30, { uKind: 2 });
    if (t > .5 && t < 3.6) {
      put('stud', p.stud, steel, 1, .26); put('race', p.race, alu, 1, .36, { uKind: 2 }); put('raceB', p.race, alu, 1, .30, { uKind: 2 }); put('conduit', p.race, [.30, .31, .32], .6, .45);
      put('sw', p.sw, [.36, .37, .38], .0, .42, { uKind: 1 }); put('swP', p.sw, blk, 0, .4, { uKind: 3, tex: lab.sw }); put('lever', p.lever, [.03, .03, .032], 0, .30);
      if (p.ex > .01) { put('trans', p.trans, [.055, .058, .062], .0, .38, { uKind: 1 }); put('transP', p.trans, blk, 0, .4, { uKind: 3, tex: lab.trans }); put('cer', p.trans, [.80, .76, .68], 0, .14); put('gto', p.trans, rub, 0, .42); }
      const inn = clamp(1 - p.gap * 1.0); put('can', p.can, blk, 0, .34, { uKind: 1 }); put('canIn', p.can, wht, 0, .55, { uKind: 5, uCh: 0, uGlow: p.lvl * inn * 1.35, uGlowC: AMB });
      put('trim', p.face, [.020, .021, .022], 0, .26); put('screw', p.face, steel, 1, .3); put('posts', p.tubeM, [.55, .58, .58], 0, .10); put('boots', p.tubeM, rub, 0, .38); put('elec', p.tubeM, [.05, .05, .052], .5, .3);
    }
    if (v > 1.86 && t < 3.4) {
      put('can', p.ledC, blk, 0, .34, { uKind: 1 }); const inn = clamp(1 - p.gapL * 1.0); put('canIn', p.ledC, wht, 0, .55, { uKind: 5, uCh: 1, uGlow: p.led * inn * 1.5, uGlowC: WHT }); put('trim', p.ledF, [.020, .021, .022], 0, .26); put('screw', p.ledF, steel, 1, .3);
      if (p.exL > .01) { put('ledB', p.ledM, [.78, .78, .76], 0, .35); put('ledR', p.ledM, [.42, .018, .012], 0, .35); put('ledK', p.ledM, rub, 0, .35); put('ledL', p.ledM, [1, .93, .80], 0, .10, { uEmit: p.led * 26 }); put('psu', p.psu, [.60, .61, .62], 1, .34, { uKind: 2 }); put('psuP', p.psu, blk, 0, .4, { uKind: 3, tex: lab.psu }); put('psuR', p.psu, [.42, .018, .012], 0, .35); put('psuK', p.psu, rub, 0, .38); }
      put('spacer', p.haW, alu, 1, .28, { uKind: 2 }); put('rod', p.haW, steel, 1, .24);
      put('shell', p.shell, [.055, .058, .062], .75, .30, { uKind: 2 }); put('shellIn', p.shell, wht, 0, .55, { uGlow: 0 }); put('halB', p.shell, [.78, .78, .76], 0, .35); put('halR', p.shell, [.42, .018, .012], 0, .35); put('halK', p.shell, rub, 0, .35); put('halL', p.shell, [.45, 1, .95], 0, .10, { uEmit: p.halo * 24 });
    }
  }

  function drawWorld(vp, eye, mirror, p, lt, fog, t, v, res) {
    const base = { uVP: vp, uEye: eye, uFog: fog, uTime: st.time % 600, ...lt }; hold();
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false); P.sky.use(); const mu = mirror ? [view.u[0], -view.u[1], view.u[2]] : view.u, mr = mirror ? [view.r[0], -view.r[1], view.r[2]] : view.r, mf = mirror ? [view.f[0], -view.f[1], view.f[2]] : view.f;
    P.sky.set({ uR: mr, uU: mu, uF: mf, uK: view.k, uS: [-view.s[0], -view.s[1]], uFog: fog, uTown: (st.lite ? .4 : 1) * ss(3.8, 4.1, t) * (1 - ss(4.95, 5.35, t)), uSky: scale([.010, .036, .037], (1 + .5 * ss(4, 4.2, t)) * (1 - .92 * ss(4.88, 5.35, t))) }); full.draw(); gl.depthMask(true);
    const so = P.solid; so.use(); so.set({ ...base, uMap: 0, uRet: 2, uGr: 7, uTex: 3, uExt: extC });
    const put = (m, mat, col, metal, rough, o = {}) => { if (mirror && /screw|led[RK]|hal[RK]|raceB|elec|boots|posts/.test(m)) return; if (o.tex) G.bind(3, o.tex); so.set({ uM: mat, uCol: col, uMetal: metal, uRough: rough, uGlow: 0, uEmit: 0, uGlowC: AMB, uKind: 0, uCh: 0, ...o }); M[m].draw(); };
    solids(t, v, p, put);
    if (t < 4.4 || t > 6.5) { put('cap', I, [.10, .105, .108], 0, .42, { uKind: 1 }); P.wall.use(); P.wall.set({ ...base, uM: I, uMapA: 1, uHalo: 10, uSc: 11, uSn: 12, uCc: 7, uCn: 13, uExtA: w3(extA, MARK), uExtH: w3(extH, HALO), uGA: scale(TEAL, 1.45 * p.markWall), uGA2: scale(AMB, 6 * p.markWall), uGH: scale(TEAL, 5.2 * p.haloW), uBay: BAY, uHB: p.haloB }); M.wall.draw(); }
    if (t > 2.6 && t < 4.4) { P.paper.use(); G.bind(3, paper); const age = clamp((t - 3.1) / .75); P.paper.set({ ...base, uM: T(...BLANK), uTex: 3, uGr: 7, uCurl: .25 + age * .85, uAge: age }); M.paper.draw(); }
    if (t > 3.5 && t < 5.4) { so.use(); for (let i = 0; i < 11; i++) { const m = T(poleX(i), 0, poleZ(i)); put('pole', m, [.24, .25, .255], .85, .46); put('base', m, [1, 1, 1], 0, .8, { uKind: 4 }); put('lampg', m, st.poles[i] > 0 ? [1, .52, .14] : [.3, .33, .33], 0, .2, { uEmit: st.poles[i] * 16 }); } }
    if (!mirror) { P.floor.use(); G.bind(6, ref.tex); P.floor.set({ ...base, uM: I, uRef: 6, uAc: 14, uAn: 15, uRes: res, uWet: mix(.66, .70, ss(.8, 1.1, t)) + .06 * ss(4, 4.2, t), uLines: ss(3.6, 4.1, t) }); M.floor.draw(); }
    /* see-through things, furthest first */
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (t > 4.2 && t < 6.5) { P.photo.use(); G.bind(4, offT); G.bind(5, onT); P.photo.set({ ...base, uFog: [fog[0], fog[1], fog[2], .006], uM: T(...STORE), uOff: 4, uOn: 5, uLvl: st.store, uVis: ss(4.75, 5.25, t) * st.photo, uBeam: st.beam, uBeamOn: 1 - st.store }); M.photo.draw(); }
    if (v > 1.86 && t < 3.4) { P.acry.use(); P.acry.set({ ...base, uM: p.ledF, uMap: 0, uGr: 7, uExt: extC, uGl: scale(WHT, 1.9), uLvl: p.led * (1 - .93 * ss(0, .5, p.gapF2)) }); M.face.draw(); P.face.use(); P.face.set({ ...base, uM: p.shell, uGl: [0, 0, 0], uGold: 0, uFade: 1, uGr: 7 }); M.lexan.draw(); }
    P.tube.use(); P.tube.set({ ...base, uPoly: poly });
    const tube = (m, mat, c, h, l, fr, flat = 0) => { P.tube.set({ uM: mat, uCol: c, uHot: h, uLvl: l, uFront: fr, uFlat: flat }); M[m].draw(); };
    if (t < 1.5) { const k = st.mark; tube('swoosh', p.mark, AMB, AMBH, k, st.front); tube('stem', p.mark, TEAL, TEALH, k, Math.max(0, st.front - .05) * 1.4); tube('stroke', p.mark, TEAL, TEALH, k, st.front); tube('bolt', p.mark, TEAL, TEALH, st.front > 1 ? k * (1 + 1.2 * Math.exp(-(st.front - 1) * 12)) : 0, 2, 1); }
    if (t > .5 && t < 3.6) { tube('tube', p.tubeM, AMB, AMBH, p.lvl, 2); P.face.use(); P.face.set({ ...base, uM: p.face, uGl: scale(AMB, p.lvl * clamp(1 - (p.gapF || 0))), uGold: 1, uFade: 1, uGr: 7 }); M.face.draw(); }
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
    if (t > 3.8 && t < 6) { P.cone.use(); P.cone.set(base); for (let i = 0; i < 11; i++) if (st.poles[i] > 0) { P.cone.set({ uM: T(poleX(i) - 1.78, 8.1, poleZ(i)), uCol: scale([1, .42, .08], .42 * st.poles[i]) }); M.beam.draw(); } }
    if (spk.length) { P.spark.use(); P.spark.set({ uVP: vp }); if (!mirror) { let n = 0; const D = sBuf.data; for (const q0 of spk) { const q = sub(q0.p, q0.v.map(z => z * .028)), dir = sub(q0.p, eye), s = norm(cross(q0.v, dir)), w = q0.w * Math.max(1, Math.hypot(...dir) * .09), a = Math.min(1, q0.l * 2.2), c = scale(q0.c, 10 * a * a); for (const [o, k, e] of [[q0.p, -1, 1], [q0.p, 1, 1], [q, 1, 0], [q0.p, -1, 1], [q, 1, 0], [q, -1, 0]]) { D.set([o[0] + s[0] * w * k, o[1] + s[1] * w * k, o[2] + s[2] * w * k, ...c, k, e], n * 8); n++; } } sBuf.n = n; sBuf.fill(n); } if (sBuf.n) sBuf.draw(Math.min(sBuf.n, spk.length * 6)); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  function pose(t, v) {
    const p = {}, ex = ss(1.13, 1.27, t) * (1 - ss(1.93, 2.0, t)), e = (x, k) => clamp(x * 1.3 - k * .1); p.ex = ex;
    p.mark = chain(T(...MARK), RY(st.yaw + (calm ? 0 : st.px * .16 + Math.sin(st.time * .5) * .025)), RX(calm ? 0 : st.py * .05)); p.markWall = st.mark * clamp(st.front);
    /* neon: finished parts fly past the camera, then slam back */
    const lp = letterPose(t), back = 1 - ss(1.92, 2.0, t), fly = a => ss(a, a + .075, t) * back * 7; p.away = ss(1.62, 1.70, t) * back;
    const zR = .10 + e(ex, 0) * .85, zC = e(ex, 1) * 1.72, zT = e(ex, 2) * 2.62, zF = e(ex, 3) * 3.55; p.gap = zT - zC + fly(1.55); p.gapF = zF - zT;
    p.can = mul(lp.m, T(0, 0, zC + fly(1.645))); p.tubeM = mul(lp.m, T(0, 0, zT + fly(1.55))); p.face = mul(lp.m, T(0, 0, zF + fly(1.445)));
    const drop = ss(.35, 1, ex); p.stud = T(LETTER[0], LETTER[1], 0); p.race = T(LETTER[0], LETTER[1], zR); p.trans = T(LETTER[0], LETTER[1] - .50 * drop, zR + .12 * drop); p.sw = T(LETTER[0] + .70, LETTER[1], zR + .14 * ex);
    const flip = ss(1.86, 1.885, t) * (1 - ss(1.915, 1.935, t)); p.lever = chain(p.sw, T(0, -.004, .07), RX(mix(-.5, .5, flip)));
    let l = ss(1.0, 1.06, t); if (t > 2.27) { const k = (t - 2.27) * 40; l = t > 2.45 ? 0 : (Math.floor(k) % 3 === 1 ? .15 : .85) * (1 - ss(2.38, 2.45, t)); } p.lvl = l * (1 - flip) * .95;
    /* LED */
    const xL = ss(2.14, 2.27, v) * (1 - ss(2.92, 3.0, v)), bL = 1 - ss(2.91, 2.99, v), fL = a => ss(a, a + .08, v) * bL * 7, on = ss(1.94, 2.0, v) * (1 - ss(5.3, 5.4, v)); p.exL = xL; p.led = on;
    const cL = .185 + e(xL, 1) * 1.25, mL = e(xL, 2) * 2.15 + .185, tL = e(xL, 3) * 3.05 + .185; p.gapL = mL - cL + fL(2.62); p.gapF2 = tL - mL; const Q = (z, o = LED) => T(o[0], o[1], z);
    p.ledC = Q(cL + fL(2.75)); p.ledM = Q(mL + fL(2.62)); p.ledF = Q(tL + fL(2.48)); p.psu = T(LED[0], LED[1] - .36 * ss(.3, 1, xL), mix(-.12, .72, e(xL, 0))); p.away = Math.max(p.away, ss(2.62, 2.75, v) * bL);
    /* halo: the shell comes off the wall and turns to show where the light is */
    const xH = ss(3.16, 3.31, v) * (1 - ss(3.72, 3.81, v)), bH = 1 - ss(3.72, 3.80, v), tr = ss(3.38, 3.49, v) * (1 - ss(3.72, 3.80, v)); p.turn = tr; p.halo = ss(1.96, 2.02, v) * (1 - ss(5.3, 5.4, v)); p.haW = Q(0, HALO); p.exH = xH; p.ex2 = Math.max(xL, xH);
    const zH = xH * 1.62 + ss(3.56, 3.63, v) * bH * 7; p.shell = chain(T(HALO[0], HALO[1], zH + .12), RY(-tr * 2.72), T(0, 0, -.12)); p.haloW = p.halo * (1 - .86 * ss(0, .6, zH)); p.haloB = 6.2 * ss(0, .5, zH);
    if (lp.swing && !swung) { swung = true; burst([LETTER[0] + .6, LETTER[1], .2], 60, 3, 1); } if (!lp.swing) swung = false;
    if (lp.land && !landed) { landed = true; burst([11.2, .15, .95], 190, 5.2, 1.3); if (!calm) st.shake = 1; api.onLand?.(); } if (!lp.land) landed = false;
    return p;
  }

  function render() {
    const { t, v } = st; aim(v); const p = pose(t, v), lt = lights(t, v, p), out = ss(3.95, 4.15, t) * (1 - .88 * ss(4.88, 5.35, t)), fog = [mix(.0010, .0036, out), mix(.0026, .013, out), mix(.0029, .0138, out), mix(.016, .017, ss(3.95, 4.15, t))];
    gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0);
    if (lt.kOn) { G.bind(9, null); sh.begin(); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2.5); P.shadow.use(); P.shadow.set({ uVP: lt.uShM }); solids(t, v, p, (m, mat) => { if (/screw|led[LRK]|hal[LRK]|raceB|transP|psuP|swP|canIn|shellIn/.test(m)) return; P.shadow.set({ uM: mat }); M[m].draw(); }); for (const [m, mat] of [['tube', p.tubeM], ...(v > 1.86 ? [['face', p.ledF]] : [])]) { P.shadow.set({ uM: mat }); M[m].draw(); } gl.disable(gl.POLYGON_OFFSET_FILL); }
    const mir = mul(view.vp, SC(1, -1, 1)), me = [view.eye[0], -view.eye[1], view.eye[2]];
    gl.clearColor(0, 0, 0, 1); G.bind(6, null); ref.begin(); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawWorld(mir, me, true, p, lt, fog, t, v, [ref.w, ref.h]); gl.activeTexture(gl.TEXTURE0); ref.end();
    tgt.begin(); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawWorld(view.vp, view.eye, false, p, lt, fog, t, v, [W, H]); gl.activeTexture(gl.TEXTURE0); tgt.end();
    gl.disable(gl.DEPTH_TEST); const pr = [view.k[0], view.k[1], .1, 260], fx = st.lite ? 0 : 1;
    if (fx) { aoT.begin(); P.ao.use(); G.bind(0, tgt.z); P.ao.set({ uD: 0, uP: [1 / W, 1 / H], uPr: pr }); full.draw(); aoB.begin(); P.aob.use(); G.bind(0, aoT.tex); P.aob.set({ uT: 0, uP: [1 / aoT.w, 1 / aoT.h] }); full.draw(); }
    let src = tgt; P.down.use(); chainT.forEach((c, i) => { c.begin(); G.bind(0, src.tex); P.down.set({ uT: 0, uP: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); full.draw(); src = c; });
    if (fx) { dofT.begin(); P.dof.use(); G.bind(0, chainT[0].tex); G.bind(1, tgt.z); P.dof.set({ uT: 0, uD: 1, uP: [H / 900 / dofT.w, H / 900 / dofT.h], uPr: pr, uFoc: view.dist, uAp: view.blur }); full.draw(); dofB.begin(); P.dofb.use(); G.bind(0, dofT.tex); P.dofb.set({ uT: 0, uP: [1 / dofT.w, 1 / dofT.h] }); full.draw(); }
    P.up.use(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chainT.length - 1; i > 0; i--) { const c = chainT[i - 1]; c.begin(); G.bind(0, chainT[i].tex); P.up.set({ uT: 0, uP: [1 / chainT[i].w, 1 / chainT[i].h], uA: .92 }); full.draw(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); P.final.use(); G.bind(0, tgt.tex); G.bind(1, chainT[0].tex); G.bind(2, fx ? aoB.tex : blank); G.bind(3, fx ? dofB.tex : blank); P.final.set({ uT: 0, uB: 1, uA: 2, uDf: 3, uBloom: .034, uExp: 1.3, uFx: fx }); full.draw();
  }

  const screen = q0 => { const q = at(view.vp, q0); return { x: (q[0] / q[3] * .5 + .5) * canvas.clientWidth, y: (.5 - q[1] / q[3] * .5) * canvas.clientHeight, front: q[3] > 0 }; };
  const tOf = v => v < 2 ? v : v < 4 ? 2 : v - 2;
  const api = {
    st, fit, screen, burst, poleX, poleZ,
    step(v, dt) { st.v = v; st.t = tOf(v); frameState(dt); render(); },
    strike() { st.strike = st.time; },
    /* the point on each part that its name is tied to */
    anchor(i) { const p = pose(st.t, st.v), q = L.tube[60], m = L.led[8], h = L.led2[20]; return screen(at([p.face, p.tubeM, p.can, p.trans, p.stud, p.sw, p.ledF, p.ledM, p.ledC, p.psu, p.shell, p.shell, p.haW][i], [[.5, .84, .16], [q[0], q[1], 0], [-.72, .5, .14], [.2, .1, .09], [.62, .055, .22], [0, .02, .08], [-.3, .72, .16], [m[0], m[1], -.11], [-.72, .5, .14], [-.1, .05, .03], [-.3, .72, .19], [h[0], h[1], .09], [SF[0], SF[1], .1]][i]).slice(0, 3)); },
    pole(i, hot) { const z = poleZ(i), x = poleX(i); if (hot) { st.poles[i] = 1; burst([x - .2, 1.35, z], 120, 7, 1); } },
    storeOn(on) { st.storeOn = on; st.storeT = st.time; if (on) burst([94, 7.2, 9.2], 60, 5, .4); },
    /* where a finger or mouse lands on the storefront, for the flashlight */
    flash(nx, ny) { const c = view, d = [0, 1, 2].map(i => c.f[i] + c.r[i] * (nx - c.s[0]) * c.k[0] + c.u[i] * (ny - c.s[1]) * c.k[1]), k = (STORE[0] - c.eye[0]) / d[0]; if (k > 0) st.beamT = [clamp((c.eye[2] + d[2] * k - STORE[2]) / 16 + .5), clamp((c.eye[1] + d[1] * k - STORE[1]) / 9 + .5)]; },
    async photos(a, b) { const [x, y] = await Promise.all([load(a), load(b)]); gl.activeTexture(gl.TEXTURE4); offT = G.texture(x, { srgb: true, mips: true }); onT = G.texture(y, { srgb: true, mips: true }); st.photo = 1; },
    get ratio() { return ratio; }, get view() { return view; }, gl,
  };
  return api;
}
