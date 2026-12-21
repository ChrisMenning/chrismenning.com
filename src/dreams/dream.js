// Nabu's dreams, for a browser on a modern display. Ported from the face app's
// screensaver (nabu/tools/johnny-five/face/dream.js): a starling murmuration,
// diffusion-limited aggregation, reaction-diffusion (Turing fingerprints), Life
// and its relatives, Physarum, four strange attractors after the Pollinator
// kiosk's Tangle (Clifford, De Jong, Gumowski-Mira and a kaleidoscope), the Hopf
// fibration, the grid's patterns and a black hole. Two things differ from the face:
//  - The Lorenz butterfly is a dream here, ported from face.js's processing mode
//    (on the CRT it meant Working, so the dream left it out).
//  - The tour of Nabu's own attractor is left out: it needs his knowledge graph.
// Sizes follow the screen rather than the 720x480 CRT. createDream(opts) builds
// one for an area; app.js builds a new one when the window or the particle
// count changes. Coordinates are face units (360 across the short side, the
// middle at 180, 180), as on the face.
'use strict';
window.createDream = (opts) => {
const AR = opts.area;
const DN = opts.n | 0, X0 = AR.x0, X1 = AR.x1, Y0 = AR.y0, Y1 = AR.y1, W = X1 - X0, H = Y1 - Y0, CX = 180, CY = 180;
const RES = opts.res || 1;   // grid cell size, relative to the CRT's (smaller: finer)
const RMAX = Math.min(W, H) / 2 - 6;
const X = new Float32Array(DN), Y = new Float32Array(DN), VX = new Float32Array(DN), VY = new Float32Array(DN);
const A = new Float32Array(DN), OX = new Float32Array(DN), OY = new Float32Array(DN), K = new Float32Array(DN);
// where each particle was at the last step, so the renderer can draw between steps
const XP = new Float32Array(DN), YP = new Float32Array(DN);
// ?pattern=life (or life:brain) starts with that one; &rule=brain picks Life's rule.
const Q = new URLSearchParams(location.search), MORPH = 3000;
let DUR = (opts.dur || 70) * 1000;
let cur = null, t0 = 0, morph0 = -1e9, on = false;
const clock = () => Date.now();
let seed = 1;
function rand() {                      // mulberry32
  seed = seed + 0x6D2B79F5 | 0; let r = Math.imul(seed ^ seed >>> 15, 1 | seed);
  r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296;
}
const rnd = (a, b) => a + rand() * (b - a);
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
function scatter() { for (let i = 0; i < DN; i++) { X[i] = rnd(X0, X1); Y[i] = rnd(Y0, Y1); A[i] = .8 } }

// --- a flying camera, for the Hopf fibration and the black hole
// (Chris, 2026-11-29). A deck of
// shots, three of each kind, each round opening with `first` and the rest
// shuffled, so the same kind never comes twice running; each shot blends in
// from where the last one ended over FBLEND seconds. Dealt with the seeded
// rand() at the pattern's init, so every screen flies the same route. A shot
// is {len (s), make(p) (its random parameters into p; p.dir is set), at(s, p, o)}:
// at writes the camera at s (0..1 through the shot) into o: position, forward,
// up. Things to look at sit around the origin, about 1.5 across.
const FBLEND = 3;
let FPX = 0, FPY = 0, FPZ = 0, FVX = 0, FVY = 0;   // project()'s results: screen x, y and depth (view()'s: right, up)
function fnorm(o, k) { const l = Math.hypot(o[k], o[k + 1], o[k + 2]) || 1; o[k] /= l; o[k + 1] /= l; o[k + 2] /= l }
const fnear = z => cl((z - .08) / .7, 0, 1);     // what's right at the lens sweeps past too fast to read: it fades
function fset(o, cx, cy, cz, fx, fy, fz, ux, uy, uz) { o[0] = cx; o[1] = cy; o[2] = cz; o[3] = fx; o[4] = fy; o[5] = fz; o[6] = ux; o[7] = uy; o[8] = uz }
function flight(shots, first) {
  const C = new Float64Array(9), B = new Float64Array(9), RU = new Float64Array(6), foc = RMAX * 1.3;
  const rest = Object.keys(shots).filter(k => k !== first);
  let deck = [], cyc = 1, t0 = 0;
  const cam = (sh, s, o) => { shots[sh.k].at(s, sh.p, o); fnorm(o, 3) };
  return {
    init(start) {
      t0 = start; deck = []; let at = 0;
      for (let r = 0; r < 3; r++) {
        const d = rest.slice();
        for (let i = d.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]] }
        for (const k of [first, ...d]) {
          const p = {dir: rand() < .5 ? -1 : 1}; shots[k].make(p);
          deck.push({k, p, at, len: shots[k].len}); at += shots[k].len;
        }
      }
      cyc = at;
    },
    get shot() { const u = ((clock() - t0) / 1000) % cyc; return (deck.find(s => u >= s.at && u < s.at + s.len) || {}).k },
    // this shot, blended in from where the last one ended; then the view's right and up
    frame(t) {
      const c = ((t - t0) / 1000) % cyc;
      let n = 0; while (n < deck.length - 1 && c >= deck[n + 1].at) n++;
      const sh = deck[n], into = c - sh.at;
      cam(sh, Math.min(1, into / sh.len), C);
      if (into < FBLEND) {
        cam(deck[(n + deck.length - 1) % deck.length], 1, B);
        const e = ease(into / FBLEND);
        for (let j = 0; j < 9; j++) C[j] = B[j] + (C[j] - B[j]) * e;
        fnorm(C, 3);
      }
      const fx = C[3], fy = C[4], fz = C[5];
      let rx = fy * C[8] - fz * C[7], ry = fz * C[6] - fx * C[8], rz = fx * C[7] - fy * C[6];
      const rl = Math.hypot(rx, ry, rz);
      if (rl < 1e-4) { rx = 1; ry = rz = 0 } else { rx /= rl; ry /= rl; rz /= rl }   // mid-blend, up along forward
      RU[0] = rx; RU[1] = ry; RU[2] = rz; RU[3] = ry * fz - rz * fy; RU[4] = rz * fx - rx * fz; RU[5] = rx * fy - ry * fx;
    },
    // a point to the screen, into FPX, FPY (and its depth FPZ); false if it's behind the camera or off screen
    project(x, y, z) {
      x -= C[0]; y -= C[1]; z -= C[2];
      const d = x * C[3] + y * C[4] + z * C[5];
      if (d < .08) return false;
      FPX = CX + (x * RU[0] + y * RU[1] + z * RU[2]) / d * foc; FPY = CY - (x * RU[3] + y * RU[4] + z * RU[5]) / d * foc; FPZ = d;
      return FPX >= X0 && FPX <= X1 && FPY >= Y0 && FPY <= Y1;
    },
    // a point in the camera's own axes, into FVX (right), FVY (up) and FPZ (ahead), for the black hole's lensing
    view(x, y, z) {
      x -= C[0]; y -= C[1]; z -= C[2];
      FVX = x * RU[0] + y * RU[1] + z * RU[2]; FVY = x * RU[3] + y * RU[4] + z * RU[5]; FPZ = x * C[3] + y * C[4] + z * C[5];
    },
    foc,
    // the camera's position after frame()
    get pos() { return C },
  };
}
// Round a thing in space: an orbit that closes in mid-shot and pulls back, rising
// or sinking; a flyby on a straight line past it, eyes on the middle; a dive along
// an axis straight through the middle, slow in, fast through,
// rolling, then turning round to look back.
function shots3(axis) {
  return {
    orbit: {len: 18,
      make(p) { Object.assign(p, {a: rnd(0, 6.283), el: rnd(-.5, .5), del: rnd(-.5, .5), d: rnd(3.8, 4.8), dd: rnd(1.4, 2.4)}) },
      at(s, p, o) {
        const a = p.a + p.dir * 1.9 * s, el = p.el + p.del * Math.sin(Math.PI * s), d = p.d - p.dd * Math.sin(Math.PI * s);
        const x = d * Math.cos(el) * Math.sin(a), y = d * Math.sin(el), z = d * Math.cos(el) * Math.cos(a);
        fset(o, x, y, z, -x, -y, -z, 0, 1, 0);
      }},
    flyby: {len: 12,
      make(p) {
        const v = [rnd(-1, 1), rnd(-.4, .4), rnd(-1, 1)], n = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)];
        fnorm(v, 0); const dot = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
        for (let j = 0; j < 3; j++) n[j] -= dot * v[j];
        fnorm(n, 0); Object.assign(p, {v, n, m: rnd(.9, 1.6)});
      },
      at(s, p, o) {
        const w = -6 + 12 * (.15 + .7 * s);
        for (let j = 0; j < 3; j++) { o[j] = p.v[j] * w + p.n[j] * p.m; o[3 + j] = -o[j] + p.v[j] * .6 }
        o[6] = 0; o[7] = 1; o[8] = 0;
      }},
    dive: {len: 10,
      make(p) {
        const ax = axis.slice(); fnorm(ax, 0);
        const h = Math.abs(ax[0]) < .9 ? [1, 0, 0] : [0, 1, 0];
        const w1 = [ax[1] * h[2] - ax[2] * h[1], ax[2] * h[0] - ax[0] * h[2], ax[0] * h[1] - ax[1] * h[0]]; fnorm(w1, 0);
        const w2 = [ax[1] * w1[2] - ax[2] * w1[1], ax[2] * w1[0] - ax[0] * w1[2], ax[0] * w1[1] - ax[1] * w1[0]];
        Object.assign(p, {ax, w1, w2, L: rnd(4, 5), off: rnd(-.12, .12), roll: rnd(0, 6.283)});
      },
      at(s, p, o) {
        const z = p.L * Math.cos(Math.PI * .8 * s), r = p.roll + p.dir * 2.2 * ease(s), b = Math.PI * ease(cl((s - .5) / .5, 0, 1));
        const cr = Math.cos(r), sr = Math.sin(r), cb = Math.cos(b), sb = Math.sin(b);
        for (let j = 0; j < 3; j++) {
          const W1 = p.w1[j], W2 = p.w2[j];
          o[j] = p.ax[j] * p.dir * z + (W1 + .5 * W2) * p.off;
          o[3 + j] = -p.dir * p.ax[j] * cb + (-W1 * sr + W2 * cr) * sb;
          o[6 + j] = W1 * cr + W2 * sr;
        }
      }},
  };
}
// --- murmuration: starlings in 3D, seen from below as the view slowly turns.
// Each bird steers by its nearest seven or so neighbours (topological, as real
// starlings do): strong alignment, even spacing, and a weak pull toward the
// whole flock's middle that keeps it one body. Soft walls around a wide, flat
// airspace over a drifting roost turn it back, so it stretches, folds and
// sheets; a falcon makes a pass every 10-17 s and the panic ripples through.
// Dots are faint, so where the flock is dense or edge-on it's bright.
const P0 = new Float32Array(DN), P1 = new Float32Array(DN), P2 = new Float32Array(DN), VZ = new Float32Array(DN);
const C = new Int32Array(DN);
// Neighbours: the nearest seven among the 27 cells around a bird's. Until
// 2026-10-16 the search took the first seven birds it met in a fixed cell
// order (the -x, -y, -z side first) rather than the nearest seven, and cells
// were found by truncating toward zero, so the middle ones were twice as wide.
// Each bird leaned toward its cell's corner and the flock gathered on the
// grid's planes: rectangular bands. Cells of 12 keep the search to about 30
// birds, and each bird looks again every other frame (it moves about 1.5 a
// frame; they're about 10 apart). A bird on the grid's edge, outside the
// walls, takes the slow path.
const MC = 12, MGX = 52, MGY = 28, MGZ = 52, MH = new Int32Array(MGX * MGY * MGZ), MN = new Int32Array(DN);
const MSC = Math.min(W / 400, H / 260), MWX = 95, MWY = 50;
const MOFF = new Int32Array(27), MK = 7, MNB = new Int32Array(DN * MK), MNC = new Uint8Array(DN), MND = new Float32Array(MK);
for (let k = 0; k < 27; k++) MOFF[k] = ((k / 9 | 0) - 1) * MGX * MGY + ((k / 3 | 0) % 3 - 1) * MGX + k % 3 - 1;
let mr = [0, 0, 0], mf = [1e4, 0, 0], mfv = [0, 0, 0], mfNext = 0, mStep = 0;
const murmur = {
  fade: .42,
  init() {
    mfNext = 0; mf = [1e4, 0, 0]; mStep = 0; MNC.fill(0); const mh = rnd(0, 6.283);
    for (let i = 0; i < DN; i++) {
      const u = rnd(0, 6.283), v = Math.acos(rnd(-1, 1)), r = 90 * Math.cbrt(rand());
      P0[i] = 1.4 * r * Math.sin(v) * Math.cos(u); P1[i] = .4 * r * Math.cos(v); P2[i] = r * Math.sin(v) * Math.sin(u);
      const h = mh + rnd(-.25, .25); VX[i] = 1.4 * Math.cos(h); VY[i] = rnd(-.1, .1); VZ[i] = 1.4 * Math.sin(h);
    }
  },
  step(t) {
    mr[0] = 35 * Math.sin(t * .00009); mr[1] = 12 * Math.sin(t * .00014 + 1); mr[2] = 35 * Math.sin(t * .00011 + 2);
    // the falcon: a straight pass through the roost, then away again
    if (t > mfNext) {
      const a = rnd(0, 6.283), e = rnd(-.35, .35), dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
      mf = [mr[0] - dx * 200, mr[1] - dy * 200, mr[2] - dz * 200]; mfv = [dx * 3.2, dy * 3.2, dz * 3.2];
      mfNext = t + rnd(10000, 17000);
    }
    mf[0] += mfv[0]; mf[1] += mfv[1]; mf[2] += mfv[2];
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < DN; i++) { mx += P0[i]; my += P1[i]; mz += P2[i] }
    mx /= DN; my /= DN; mz /= DN;
    MH.fill(-1);
    for (let i = 0; i < DN; i++) {
      const gx = cl(Math.floor((P0[i] - mr[0]) / MC) + (MGX >> 1), 0, MGX - 1), gy = cl(Math.floor((P1[i] - mr[1]) / MC) + (MGY >> 1), 0, MGY - 1),
        gz = cl(Math.floor((P2[i] - mr[2]) / MC) + (MGZ >> 1), 0, MGZ - 1), c = (gz * MGY + gy) * MGX + gx;
      MN[i] = MH[c]; MH[c] = i; C[i] = c;
    }
    mStep++;
    for (let i = 0; i < DN; i++) {
      const c = C[i], gx = c % MGX, gy = (c / MGX | 0) % MGY, gz = c / (MGX * MGY) | 0, b = i * MK;
      let n = 0, ax = 0, ay = 0, az = 0, px = 0, py = 0, pz = 0, sx = 0, sy = 0, sz = 0;
      const edge = gx === 0 || gy === 0 || gz === 0 || gx === MGX - 1 || gy === MGY - 1 || gz === MGZ - 1;
      if ((i + mStep) & 1) n = MNC[i];
      else for (let k = 0; k < 27; k++) {
        if (edge) {
          const xx = gx + k % 3 - 1, yy = gy + (k / 3 | 0) % 3 - 1, zz = gz + (k / 9 | 0) - 1;
          if (xx < 0 || yy < 0 || zz < 0 || xx >= MGX || yy >= MGY || zz >= MGZ) continue;
        }
        for (let j = MH[c + MOFF[k]]; j !== -1; j = MN[j]) {
          if (j === i) continue;
          const dx = P0[i] - P0[j], dy = P1[i] - P1[j], dz = P2[i] - P2[j], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > 576 || (n === MK && d2 >= MND[MK - 1])) continue;
          let q = n < MK ? n++ : MK - 1;      // kept sorted, nearest first
          while (q > 0 && MND[q - 1] > d2) { MND[q] = MND[q - 1]; MNB[b + q] = MNB[b + q - 1]; q-- }
          MND[q] = d2; MNB[b + q] = j;
        }
        MNC[i] = n;
      }
      for (let q = 0; q < n; q++) {
        const j = MNB[b + q], dx = P0[i] - P0[j], dy = P1[i] - P1[j], dz = P2[i] - P2[j], d2 = dx * dx + dy * dy + dz * dz;
        ax += VX[j]; ay += VY[j]; az += VZ[j]; px += P0[j]; py += P1[j]; pz += P2[j];
        if (d2 < 144 && d2 > .01) { sx += dx / d2; sy += dy / d2; sz += dz / d2 }
      }
      if (n) {
        VX[i] += (ax / n - VX[i]) * .1 + (px / n - P0[i]) * .0006;
        VY[i] += (ay / n - VY[i]) * .1 + (py / n - P1[i]) * .0006;
        VZ[i] += (az / n - VZ[i]) * .1 + (pz / n - P2[i]) * .0006;
      }
      VX[i] += sx * 1.4 + (mx - P0[i]) * .00012; VY[i] += sy * 1.4 + (my - P1[i]) * .0003; VZ[i] += sz * 1.4 + (mz - P2[i]) * .00012;
      // soft walls around the roost's airspace: nothing inside, a push back outside
      const rx = P0[i] - mr[0], ry = P1[i] - mr[1], rz = P2[i] - mr[2], rh = Math.hypot(rx, rz);
      if (rh > MWX) { const k = (rh - MWX) * .002 / rh; VX[i] -= rx * k; VZ[i] -= rz * k }
      if (ry > MWY) VY[i] -= (ry - MWY) * .004; else if (ry < -MWY) VY[i] += (-MWY - ry) * .004;
      // the falcon: flee, harder the closer it is
      const fx = P0[i] - mf[0], fy = P1[i] - mf[1], fz = P2[i] - mf[2], f2 = fx * fx + fy * fy + fz * fz;
      if (f2 < 1600 && f2 > .01) { const fd = Math.sqrt(f2), k = .4 * (1 - fd / 40) / fd; VX[i] += fx * k; VY[i] += fy * k; VZ[i] += fz * k }
      const s = Math.hypot(VX[i], VY[i], VZ[i]) || 1, ks = cl(s, 1.1, 1.8) / s;
      VX[i] *= ks; VY[i] *= ks; VZ[i] *= ks;
      P0[i] += VX[i]; P1[i] += VY[i]; P2[i] += VZ[i];
    }
    // seen from the ground as the view turns: nearer birds bigger and brighter
    const yaw = t * .00004, cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let i = 0; i < DN; i++) {
      const xr = P0[i] * cy + P2[i] * sy, zr = -P0[i] * sy + P2[i] * cy, pz = 330 / (330 + zr);
      X[i] = CX + xr * pz * MSC; Y[i] = CY + P1[i] * pz * MSC; A[i] = cl(.16 + (pz - .72) * .9, .08, .55);
    }
  },
  alpha: i => A[i],
};

// --- diffusion-limited aggregation: random walkers freeze onto a crystal.
// Rationed (2026-10-03): only about DN * .92 may stick over the pattern's
// whole slot, so it grows slowly from start to finish instead of finishing in
// seconds and holding. A walker that touches without a ration walks away.
const DC = 2 * RES, DW = W / DC | 0, DH = H / DC | 0, occ = new Uint8Array(DW * DH), DWALK = 200;
let dMax = 2, dNext = 0, dBudget = 0, dLast = 0;
function dSpawn(i) { const a = rnd(0, 6.283), r = Math.min(dMax + 8, RMAX); X[i] = CX + Math.cos(a) * r; Y[i] = CY + Math.sin(a) * r; K[i] = 1 }
const dla = {
  fade: .35,
  init() {
    occ.fill(0); dMax = 2; dBudget = 1; dLast = 0; occ[(DH >> 1) * DW + (DW >> 1)] = 1; K.fill(0);
    for (let i = 0; i < DN; i++) { X[i] = CX; Y[i] = CY }
    for (dNext = 0; dNext < DWALK; dNext++) dSpawn(dNext);
  },
  step(t) {
    if (dLast) dBudget = Math.min(dBudget + (t - dLast) * DN * .92 / DUR, 60);
    dLast = t;
    for (let i = 0; i < dNext; i++) {
      if (K[i] !== 1) continue;
      for (let s = 0; s < 14; s++) {
        const dx = CX - X[i], dy = CY - Y[i], d = Math.hypot(dx, dy) || 1;
        X[i] += rnd(-1.3, 1.3) + dx / d * .07; Y[i] += rnd(-1.3, 1.3) + dy / d * .07;
        if (d > dMax + 30) { dSpawn(i); break }
        const gx = (X[i] - X0) / DC | 0, gy = (Y[i] - Y0) / DC | 0;
        if (gx < 1 || gy < 1 || gx >= DW - 1 || gy >= DH - 1) { dSpawn(i); break }
        const c = gy * DW + gx;
        if (occ[c - 1] | occ[c + 1] | occ[c - DW] | occ[c + DW]) {
          if (dBudget < 1) { dSpawn(i); break }
          dBudget--;
          occ[c] = 1; K[i] = 2; dMax = Math.max(dMax, d); X[i] = X0 + gx * DC + 1; Y[i] = Y0 + gy * DC + 1;
          if (dNext < DN) dSpawn(dNext++);
          break
        }
      }
    }
  },
  alpha(i) { return K[i] === 2 ? .95 : K[i] === 1 ? .3 : 0 },
};

// --- Gray-Scott reaction-diffusion; particles sit where V is high
const GS = 3.2 * RES, GNX = W / GS | 0, GNY = H / GS | 0, GX0 = X0, GY0 = Y0, GN2 = GNX * GNY;
let U = new Float32Array(GN2), V = new Float32Array(GN2), U2 = new Float32Array(GN2), V2 = new Float32Array(GN2);
function gsInit(seeds, size) {
  U.fill(1); V.fill(0);
  for (let s = 0; s < seeds; s++) {
    const cx = rnd(size + 2, GNX - size - 2) | 0, cy = rnd(size + 2, GNY - size - 2) | 0;
    for (let y = -size; y <= size; y++) for (let x = -size; x <= size; x++) { const c = (cy + y) * GNX + cx + x; U[c] = .5; V[c] = .25 + rnd(0, .05) }
  }
}
function gsStep(f, k, iters) {
  for (let it = 0; it < iters; it++) {
    for (let y = 0; y < GNY; y++) {
      const ym = (y ? y - 1 : GNY - 1) * GNX, y0 = y * GNX, yp = (y < GNY - 1 ? y + 1 : 0) * GNX;
      for (let x = 0; x < GNX; x++) {
        const xm = x ? x - 1 : GNX - 1, xp = x < GNX - 1 ? x + 1 : 0, c = y0 + x, u = U[c], v = V[c];
        const lu = .2 * (U[ym + x] + U[yp + x] + U[y0 + xm] + U[y0 + xp]) + .05 * (U[ym + xm] + U[ym + xp] + U[yp + xm] + U[yp + xp]) - u;
        const lv = .2 * (V[ym + x] + V[yp + x] + V[y0 + xm] + V[y0 + xp]) + .05 * (V[ym + xm] + V[ym + xp] + V[yp + xm] + V[yp + xp]) - v;
        const r = u * v * v;
        U2[c] = u + lu - r + f * (1 - u); V2[c] = v + .5 * lv + r - (f + k) * v;
      }
    }
    let t = U; U = U2; U2 = t; t = V; V = V2; V2 = t;
  }
}
const vAt = (x, y) => V[cl((y - GY0) / GS | 0, 0, GNY - 1) * GNX + cl((x - GX0) / GS | 0, 0, GNX - 1)];
function gsPlace(i) {
  for (let tr = 0; tr < 8; tr++) {
    const x = rnd(X0, X1), y = rnd(Y0, Y1);
    if (rand() < vAt(x, y) * 3) { X[i] = x; Y[i] = y; return }
  }
}
function gsParticles() {
  for (let i = 0; i < DN; i++) {
    const v = vAt(X[i], Y[i]);
    if (rand() < (v < .15 ? .3 : .04)) gsPlace(i);
    X[i] = cl(X[i] + rnd(-.4, .4), X0, X1 - 1); Y[i] = cl(Y[i] + rnd(-.4, .4), Y0, Y1 - 1);
    A[i] = cl(vAt(X[i], Y[i]) * 3, .1, 1);
  }
}
// (coral, Gray-Scott at f .0545 k .062 from ten seeds, was dropped 2026-11-30, Chris)
// seeds 5x5 cells here (3x3 on the face): on the finer grid 3x3 seeds all died out in about
// half the slots (on the face, about one in eight)
const turing = { fade: .3, init() { scatter(); gsInit(70, 2) }, step() { gsStep(.037, .06, 10); gsParticles() }, alpha: i => A[i] };

// --- Life and its relatives (2026-10-03). Each particle lives in one cell and
// stays while the cell lives; when it dies, the particle moves to a live cell
// within two, at most LMAX to a cell. With none, it waits unseen, and waiting
// particles appear in empty newborn cells. (Before, particle i went to the
// i-th live cell, so every generation sent the whole swarm across the
// screen.) Each time Life comes up it picks a rule: ?rule=brain to choose.
// (Conway, HighLife and Day & Night were dropped 2026-11-30, Chris.)
// B and S are the neighbour counts for birth and survival; C > 2 adds dying
// states (Generations rules), shown dimmer as they fade.
const RULES = {
  anneal:   {B: [4, 6, 7, 8], S: [3, 5, 6, 7, 8], C: 2, p: .5, ms: 300},  // majority vote: coarsening blobs
  brain:    {B: [2], S: [], C: 3, p: .18, ms: 220},               // Brian's Brain: streaking sparks
  starwars: {B: [2], S: [3, 4, 5], C: 4, p: .3, ms: 220},         // Star Wars: ships and debris
};
const LC = 8 * Math.max(RES, .75), LW = W / LC | 0, LH = H / LC | 0, LN = LW * LH;
let L = new Uint8Array(LN), L2 = new Uint8Array(LN);
const LIVE = new Int32Array(LN), BORN = new Int32Array(LN), LOCC = new Uint16Array(LN), LB = new Uint8Array(9), LS = new Uint8Array(9);
const LMAX = 3, LWAIT = new Int32Array(DN);   // C[i] === -1: waiting
let rule = RULES.anneal, lifeRule = null, lNext = 0, lGen = 0, lPop = 0, lBorn = 0, lPrev = -1, lSame = 0;
const lx = c => X0 + (c % LW) * LC + LC / 2, ly = c => Y0 + (c / LW | 0) * LC + LC / 2;
function lSeed() {
  for (let c = 0; c < LN; c++) L[c] = rand() < rule.p ? 1 : 0;
  lGen = 0; lSame = 0; lPrev = -1; lPop = 0; lBorn = 0;
  for (let c = 0; c < LN; c++) if (L[c] === 1) LIVE[lPop++] = c;
  LOCC.fill(0); C.fill(-1);
}
// a live cell within two of a particle whose cell died, with room; -1 if none
function lHome(i) {
  const from = C[i], fx = from % LW, fy = from / LW | 0;
  let best = -1, bs = 1e9;
  for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
    const c = ((fy + oy + LH) % LH) * LW + (fx + ox + LW) % LW;
    if (L[c] !== 1 || LOCC[c] >= LMAX) continue;
    const score = ox * ox + oy * oy + 4 * LOCC[c];
    if (score < bs) { bs = score; best = c }
  }
  return best;
}
// waiting particles appear in empty live cells, newborns first
function lPlace() {
  let w = 0;
  for (let i = 0; i < DN; i++) if (C[i] === -1) LWAIT[w++] = i;
  const fill = (pool, n) => {
    for (let k = 0; k < n && w; k++) {
      const c = pool[k];
      if (LOCC[c]) continue;
      const i = LWAIT[--w]; C[i] = c; LOCC[c]++; X[i] = lx(c) + P0[i]; Y[i] = ly(c) + P1[i];
    }
  };
  fill(BORN, lBorn); fill(LIVE, lPop);
}
function lGenerate() {
  const B = LB, S = LS, CS = rule.C;
  lBorn = 0; lPop = 0;
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
    let n = 0;
    for (let oy = -1; oy <= 1; oy++) { const r = ((y + oy + LH) % LH) * LW;
      for (let ox = -1; ox <= 1; ox++) if ((ox || oy) && L[r + (x + ox + LW) % LW] === 1) n++ }
    const c = y * LW + x, s = L[c];
    const v = s === 0 ? B[n] : s === 1 ? (S[n] ? 1 : CS > 2 ? 2 : 0) : (s + 1 < CS ? s + 1 : 0);
    L2[c] = v;
    if (v === 1) { LIVE[lPop++] = c; if (s !== 1) BORN[lBorn++] = c }
  }
  const t = L; L = L2; L2 = t; lGen++;
}
const life = {
  fade: .3,
  init() {
    rule = RULES[Q.get('rule')] || RULES[lifeRule] || RULES[Object.keys(RULES)[rand() * Object.keys(RULES).length | 0]];
    LB.fill(0); LS.fill(0); for (const b of rule.B) LB[b] = 1; for (const s of rule.S) LS[s] = 1;
    lSeed(); lNext = 0; LOCC.fill(0);
    for (let i = 0; i < DN; i++) {
      P0[i] = rnd(-2.6, 2.6); P1[i] = rnd(-2.6, 2.6);
      const c = lPop ? LIVE[i % lPop] : -1;
      if (c >= 0 && LOCC[c] < LMAX) { C[i] = c; LOCC[c]++; X[i] = lx(c); Y[i] = ly(c) } else C[i] = -1;
    }
  },
  step(t) {
    if (t >= lNext) {
      lNext = t + rule.ms; lGenerate();
      lSame = Math.abs(lPop - lPrev) < 3 ? lSame + 1 : 0; lPrev = lPop;
      if (lPop < 20 || lSame > 40 || lGen > 600) lSeed();
      for (let i = 0; i < DN; i++) {
        if (C[i] === -1 || L[C[i]] !== 0) continue;      // waiting, or alive or dying: stay
        LOCC[C[i]]--; C[i] = lHome(i); if (C[i] >= 0) LOCC[C[i]]++;
      }
      lPlace();
    }
    for (let i = 0; i < DN; i++) {
      if (C[i] === -1) { A[i] = 0; continue }
      const s = L[C[i]], tx = lx(C[i]) + P0[i], ty = ly(C[i]) + P1[i];
      // the board wraps: a new home across an edge is a jump, not a glide across the
      // screen (until 2026-11-11 those glides left streaks the full width or height)
      if (Math.abs(tx - X[i]) > 4 * LC || Math.abs(ty - Y[i]) > 4 * LC) { X[i] = tx; Y[i] = ty }
      else { X[i] += (tx - X[i]) * .22; Y[i] += (ty - Y[i]) * .22 }
      A[i] = s === 1 ? .95 : s > 1 ? .12 + .5 * (1 - (s - 1) / (rule.C - 1)) : .12;
    }
  },
  alpha: i => A[i],
  get rule() { return Object.keys(RULES).find(k => RULES[k] === rule) },
};

// --- strange attractors (2026-10-03), after the Pollinator kiosk's Tangle
// screensaver: Clifford and De Jong maps whose coefficients drift on slow sine
// waves around shapes known to be good, with a slow turn and breathing zoom.
// Each frame every particle takes one step of the map, so the whole cloud is a
// fresh sample of the attractor and morphs as the coefficients drift.
// Kaleidoscope folds a Clifford into 5-8 mirrored wedges, like Tangle's fold
// button; Gumowski-Mira draws its bird and flower orbits.
const ATTR_SETS = {
  clifford: [[-1.4, 1.6, 1.0, .7], [1.7, 1.7, .6, 1.2], [-1.7, 1.3, -.1, -1.2], [-1.8, -2.0, -.5, -.9], [1.5, -1.8, 1.6, .9]],
  dejong: [[1.4, -2.3, 2.4, -2.1], [2.01, -2.53, 1.61, -.33], [-2.7, -.09, -.86, -2.2], [-2.24, .43, -.65, -2.43]],
  mira: [[-.496], [-.2], [.31], [-.72], [.08]],
};
function gm(x, mu) { return mu * x + 2 * (1 - mu) * x * x / (1 + x * x) }
function attractor(kind) {
  const set = kind === 'kaleido' ? 'clifford' : kind;
  let base = [], drift = [], tw0 = 0, ext = 2, fold = 1, chk = 0;
  const cells = new Set();
  return {
    fade: .32,
    init() {
      base = ATTR_SETS[set][rand() * ATTR_SETS[set].length | 0];
      drift = base.map(() => ({amp: kind === 'mira' ? .045 : .22, per: rnd(18000, 40000), ph: rnd(0, 6.283)}));
      tw0 = rnd(0, 6.283); ext = kind === 'mira' ? 12 : 2; fold = kind === 'kaleido' ? 5 + (rand() * 4 | 0) : 1;
      for (let i = 0; i < DN; i++) { VX[i] = rnd(-1, 1) * (kind === 'mira' ? 8 : .5); VY[i] = rnd(-1, 1) * (kind === 'mira' ? 8 : .5) }
      scatter();
    },
    step(t) {
      const p = base.map((b, k) => b + drift[k].amp * Math.sin(t / drift[k].per * 6.283 + drift[k].ph));
      let m = 0;
      for (let i = 0; i < DN; i++) {
        let x = VX[i], y = VY[i], nx, ny;
        if (set === 'clifford') { nx = Math.sin(p[0] * y) + p[2] * Math.cos(p[0] * x); ny = Math.sin(p[1] * x) + p[3] * Math.cos(p[1] * y) }
        else if (set === 'dejong') { nx = Math.sin(p[0] * y) - Math.cos(p[1] * x); ny = Math.sin(p[2] * x) - Math.cos(p[3] * y) }
        else { nx = y + .008 * (1 - .05 * y * y) * y + gm(x, p[0]); ny = -x + gm(nx, p[0]) }
        if (!(Math.abs(nx) < 1e3 && Math.abs(ny) < 1e3)) { nx = rnd(-.5, .5); ny = rnd(-.5, .5) }
        VX[i] = nx; VY[i] = ny;
        if ((i & 7) === 0) m = Math.max(m, Math.abs(nx), Math.abs(ny));
      }
      ext += (m - ext) * .03;
      // drifted into a short cycle (a few dots): a fresh shape
      if (++chk % 30 === 0) {
        cells.clear();
        for (let i = 0; i < DN; i += 7) cells.add(((VX[i] / ext * 24 + 32) | 0) * 64 + ((VY[i] / ext * 24 + 32) | 0));
        if (cells.size < 70) this.init();
      }
      const tw = tw0 + t * .00003, zoom = (1 + .07 * Math.sin(t / 23000 * 6.283)) * RMAX * .96 / Math.max(ext, .1);
      for (let i = 0; i < DN; i++) {
        let x = VX[i], y = VY[i];
        if (kind === 'dejong' && i & 1) x = -x;                       // mirrored, like Tangle's mirror button
        let a = tw;
        if (fold > 1) { a += (i % fold) * 6.283 / fold; if ((i / fold | 0) & 1) y = -y }
        const c = Math.cos(a), s = Math.sin(a);
        X[i] = CX + (x * c - y * s) * zoom; Y[i] = CY + (x * s + y * c) * zoom;
      }
    },
    alpha: () => .65,
  };
}

// --- the Lorenz butterfly, from face.js (Reading, Thinking and Working on the
// face). Each particle integrates its own copy of the system, all started a
// few steps apart along one orbit, so the cloud traces the whole butterfly;
// the view turns slowly round the vertical. On the face, link.js sets rho,
// sigma and beta from what he's doing (opts.lorenz here, eased toward); a tool
// call kicks the cloud and turns the view a little more. The face steps it 2-4
// times a frame at 60 Hz; the dream runs at 30 Hz, so twice that.
const LZ = opts.lorenz || {rho: 28, sigma: 10, beta: 8 / 3, flow: 1, drift: false};
let lS = 10, lR = 28, lB = 8 / 3, lAz = 0, lAzT = 0, lKick = 0, lDrift0 = 0;
const lorenz = {
  fade: .29, smooth: 60,
  init(start) {
    lS = LZ.sigma; lR = LZ.rho; lB = LZ.beta; lAz = lAzT = 0; lKick = LZ.kick || 0; lDrift0 = start;
    let x = .1, y = 0, z = 0; const dt = .0045;
    const st = () => { const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - 8 / 3 * z; x += dx * dt; y += dy * dt; z += dz * dt };
    for (let i = 0; i < 3000; i++) st();
    for (let i = 0; i < DN; i++) { for (let j = 0; j < 8; j++) st(); P0[i] = x; P1[i] = y; P2[i] = z }
    scatter();
  },
  get shot() { return 'rho ' + lR.toFixed(1) + ', sigma ' + lS.toFixed(1) + ', beta ' + lB.toFixed(2) },
  step(t) {
    // a long turn (link.js): sigma and beta drift slowly, growing over the first minute
    let sig = LZ.sigma, bet = LZ.beta;
    if (LZ.drift) {
      const el = (t - lDrift0) / 1000, grow = Math.min(1, el / 60);
      sig += 2.5 * grow * Math.sin(el / 55 * 6.283); bet += .5 * grow * Math.sin(el / 41 * 6.283 + 1);
    }
    lS += (sig - lS) * .04; lR += (LZ.rho - lR) * .04; lB += (bet - lB) * .04;
    if ((LZ.kick || 0) !== lKick) {
      lKick = LZ.kick || 0; lAzT += 1.05;
      for (let i = 0; i < DN; i++) { P0[i] += g4() * 2.5; P1[i] += g4() * 2.5; P2[i] += g4() * 2.5 }
    }
    lAz += (lAzT - lAz) * .06;
    // the same size on screen whatever rho and beta: the wings go as sqrt(beta(rho-1)), the height as rho
    const u = RMAX / 174, kxy = 5.2 * u * Math.sqrt(72 / (lB * (lR - 1))), kz = 5.2 * u * 27 / (lR - 1), zc = lR - 3;
    const th = t * .00012 + lAz, c = Math.cos(th), s = Math.sin(th);
    const steps = Math.max(1, Math.round(2 * (2 + 2 * cl(((LZ.flow || 1) - .7) / .6, 0, 1)))), dt = .0045;
    for (let i = 0; i < DN; i++) {
      let x = P0[i], y = P1[i], z = P2[i];
      for (let j = 0; j < steps; j++) { const dx = lS * (y - x), dy = x * (lR - z) - y, dz = x * y - lB * z; x += dx * dt; y += dy * dt; z += dz * dt }
      if (!(Math.abs(x) < 1e3 && Math.abs(y) < 1e3 && Math.abs(z) < 1e3)) { x = rnd(-1, 1); y = rnd(-1, 1); z = 20 }
      P0[i] = x; P1[i] = y; P2[i] = z;
      X[i] = CX + (x * c + y * s) * kxy; Y[i] = CY + (zc - z) * kz;
      A[i] = .62 + .25 * (-x * s + y * c) / 30;   // the near wing a touch brighter
    }
  },
  alpha: i => A[i],
};

// --- Physarum: agents follow and lay down a trail; with food sources to
// connect, like the slime mold linking oat flakes, it builds a network
const food = [];
const PC = 2.5 * RES, PW = W / PC | 0, PH = H / PC | 0;
let T = new Float32Array(PW * PH), T2 = new Float32Array(PW * PH);
const tAt = (x, y) => T[cl((y - Y0) / PC | 0, 0, PH - 1) * PW + cl((x - X0) / PC | 0, 0, PW - 1)];
const physarum = {
  fade: .14,
  init() {
    food.length = 0; for (let f = 0; f < 7; f++) food.push([rnd(4, PW - 4) | 0, rnd(4, PH - 4) | 0]);
    T.fill(0); for (let i = 0; i < DN; i++) { const a = rnd(0, 6.283), r = rnd(0, 60); X[i] = CX + Math.cos(a) * r; Y[i] = CY + Math.sin(a) * r; K[i] = a + Math.PI } },
  step() {
    for (let s = 0; s < 2; s++) {
      for (const [fx, fy] of food) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) T[(fy + y) * PW + fx + x] = 6;
      for (let i = 0; i < DN; i++) {
        if (rand() < .002) { X[i] = rnd(X0, X1); Y[i] = rnd(Y0, Y1) }
        const h = K[i], sd = 9, sa = .4, ra = .6;
        const f = tAt(X[i] + Math.cos(h) * sd, Y[i] + Math.sin(h) * sd);
        const l = tAt(X[i] + Math.cos(h - sa) * sd, Y[i] + Math.sin(h - sa) * sd);
        const r = tAt(X[i] + Math.cos(h + sa) * sd, Y[i] + Math.sin(h + sa) * sd);
        if (f < l && f < r) K[i] += rand() < .5 ? ra : -ra;
        else if (l > r) K[i] -= ra; else if (r > l) K[i] += ra;
        K[i] += rnd(-.12, .12);
        X[i] += Math.cos(K[i]) * 1.1; Y[i] += Math.sin(K[i]) * 1.1;
        if (X[i] < X0) X[i] += W; else if (X[i] > X1) X[i] -= W;
        if (Y[i] < Y0) Y[i] += H; else if (Y[i] > Y1) Y[i] -= H;
        const c = cl((Y[i] - Y0) / PC | 0, 0, PH - 1) * PW + cl((X[i] - X0) / PC | 0, 0, PW - 1); T[c] = Math.min(T[c] + .5, 6);
      }
      for (let y = 0; y < PH; y++) {
        const ym = (y ? y - 1 : PH - 1) * PW, y0 = y * PW, yp = (y < PH - 1 ? y + 1 : 0) * PW;
        for (let x = 0; x < PW; x++) {
          const xm = x ? x - 1 : PW - 1, xp = x < PW - 1 ? x + 1 : 0;
          T2[y0 + x] = .9 * (T[ym + xm] + T[ym + x] + T[ym + xp] + T[y0 + xm] + T[y0 + x] + T[y0 + xp] + T[yp + xm] + T[yp + x] + T[yp + xp]) / 9;
        }
      }
      const t = T; T = T2; T2 = t;
    }
  },
  alpha: () => .6,
};

// --- the Hopf fibration (Chris, 2026-11-29): the 3-sphere as a family of great
// circles, one over each point of an ordinary sphere, every one linked with every
// other. HR rings of latitude on that sphere, HF points on each: a ring's circles
// lie on one torus, and the tori nest around the core circle. Stereographic
// projection brings them into 3D (the core circle lies flat, its axis is z); a
// slow rotation through the fourth dimension reshapes the tori. The particles run
// round their circles while a flying camera (above) orbits, flies by, dives along
// the axis straight through the hole in the middle and turns round to look back,
// and rides round among the tori.
const HR = 4, HF = 9, HN = HR * HF, HE = new Float32Array(HN), HS = new Float32Array(HN), HPH = new Float32Array(HN);
let hT0 = 0, hPh = [0, 0], hDir = 1;
const HCAM = flight(Object.assign(shots3([0, 0, 1]), {
  // round among the tori, beside the core circle, looking ahead and inward
  ride: {len: 14,
    make(p) { Object.assign(p, {a: rnd(0, 6.283), R: rnd(1.7, 2.1), h: rnd(-.5, .5)}) },
    at(s, p, o) {
      const q = p.a + p.dir * 1.7 * s, R = p.R + .35 * Math.sin(Math.PI * s), cq = Math.cos(q), sq = Math.sin(q);
      const tx = -sq * p.dir, ty = cq * p.dir;
      fset(o, R * cq, R * sq, p.h, tx * .62 - cq * .78, ty * .62 - sq * .78, -p.h * .25, 0, 0, 1);
    }},
}), 'orbit');
const hopf = {
  fade: .2,
  init(start) {
    hT0 = start; hPh = [rnd(0, 6.283), rnd(0, 6.283)]; hDir = rand() < .5 ? -1 : 1;
    const per = DN / HN | 0;     // evenly round each circle, so it reads as one
    for (let i = 0; i < DN; i++) { K[i] = i % HN; P0[i] = (i / HN | 0) / per * 6.283 }
    HCAM.init(start);
    scatter();
  },
  get shot() { return HCAM.shot },
  step(t) {
    const u = (t - hT0) / 1000;
    // the base sphere's points: latitudes breathe, and the rings turn against each other
    for (let f = 0; f < HN; f++) {
      const r = f / HF | 0, j = f % HF;
      const eta = .2 + (r + .5) / HR * 1.1 + .07 * Math.sin(u * .09 + r * 1.3 + hPh[0]);
      HE[f] = Math.cos(eta); HS[f] = Math.sin(eta);
      HPH[f] = j / HF * 6.283 + r * .63 + hDir * u * .04 * (r & 1 ? 1 : -1.3);
    }
    // the turn through the fourth dimension (x2 with x4), back and forth
    const a = .4 * Math.sin(u * .027 + hPh[1]), ca = Math.cos(a), sa = Math.sin(a);
    HCAM.frame(t);
    for (let i = 0; i < DN; i++) {
      const f = K[i], ce = HE[f], se = HS[f], psi = P0[i] + u * .22;
      const x1 = ce * Math.cos(psi), x2 = ce * Math.sin(psi), x3 = se * Math.cos(psi + HPH[f]), x4 = se * Math.sin(psi + HPH[f]);
      const y2 = x2 * ca - x4 * sa, y4 = x2 * sa + x4 * ca, d = 1 - y4;
      A[i] = 0;
      if (d < .04 || !HCAM.project(x1 / d, y2 / d, x3 / d)) continue;   // out at infinity, behind or off screen
      X[i] = FPX; Y[i] = FPY; A[i] = cl(.18 + .7 / FPZ, .12, .95) * fnear(FPZ);   // nearer is brighter
    }
  },
  alpha: i => A[i],
};

// --- the cube lattice, for the grid patterns below: GN points on a side,
// wrapped round the camera so it never ends, fading into fog before the wrap
// could show, and drawn as a wireframe. (An endless grid flown through, points
// alone or wired, was tried and dropped the same day, Chris 2026-11-29.)
const GN = cl(Math.cbrt(DN) | 0, 8, 16), GN3 = GN * GN * GN;   // 12 on the CRT
// each lattice point this frame: where it is from the camera, on screen, and how strongly it shows (0: not)
const GRX = new Float32Array(GN3), GRY = new Float32Array(GN3), GRZ = new Float32Array(GN3);
const GSX = new Float32Array(GN3), GSY = new Float32Array(GN3), GW = new Float32Array(GN3);
const gridLines = {
  // each point joined to its neighbours, as faint as the fainter end, in four strengths (one path each)
  overlay(ctx, e) {
    ctx.save(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = opts.hair ? opts.hair() : .5;
    const S = [1, GN, GN * GN], R = [GRX, GRY, GRZ];
    for (let b = 1; b <= 4; b++) {
      ctx.globalAlpha = (this.lineAlpha || .45) * b / 4 * e; ctx.beginPath();
      for (let i = 0; i < GN3; i++) {
        if (!GW[i]) continue;
        for (let a = 0; a < 3; a++) {
          const c = (i / S[a] | 0) % GN, n = i + (c === GN - 1 ? -(GN - 1) * S[a] : S[a]);
          if (!GW[n] || Math.abs(R[a][n] - R[a][i] - 1) > .01) continue;    // not next to it this side of the wrap
          if (Math.ceil(Math.min(GW[i], GW[n]) * 4) !== b) continue;
          ctx.moveTo(GSX[i], GSY[i]); ctx.lineTo(GSX[n], GSY[n]);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  },
  alpha: i => A[i],
};

// --- a black hole (Chris, 2026-11-29): a Schwarzschild hole (radius 1) with an
// accretion disk from 3 to 10 out, the inner edge where orbits stop being
// stable. The gas orbits at Kepler's rate, drifts inward, and plunges from the
// inner edge into the hole. Seen through its lensing, by the thin-lens formula
// for a point mass: whatever is behind the hole is seen twice, pushed out (so
// the far side of the disk arches over the top and under the bottom) and, fainter,
// on the opposite side just inside the Einstein ring. Nothing inside the
// shadow, 2.6 across, but what's in front of it (a dotted photon ring round it
// went, Chris 2026-11-29); the
// side of the disk coming toward you brighter (Doppler beaming); a lensed
// starfield behind. The camera orbits, tilts from above to edge-on, falls
// toward the hole and flies past.
// Particles: BD disk, then their second images, BST stars and theirs; the rest unused.
const BD = DN * .4 | 0, BST = DN * .089 | 0, BSH = 2.6;   // the CRT had 720 and 160 of 1800
let bLast = 0, bSpin = 1;
const BCAM = flight({
  orbit: {len: 20,
    make(p) { Object.assign(p, {a: rnd(0, 6.283), el: rnd(.04, .35), d: rnd(17, 20), dd: rnd(3, 6)}) },
    at(s, p, o) {
      const a = p.a + p.dir * 1.2 * s, d = p.d - p.dd * Math.sin(Math.PI * s);
      const x = d * Math.cos(p.el) * Math.sin(a), y = d * Math.sin(p.el), z = d * Math.cos(p.el) * Math.cos(a);
      fset(o, x, y, z, -x, -y, -z, 0, 1, 0);
    }},
  tilt: {len: 16,
    make(p) { Object.assign(p, {a: rnd(0, 6.283), hi: rnd(1, 1.25), lo: rnd(.02, .12)}) },
    at(s, p, o) {
      const e = ease(s), el = p.dir > 0 ? p.hi + (p.lo - p.hi) * e : p.lo + (p.hi - p.lo) * e, a = p.a + .5 * s, d = 18;
      const x = d * Math.cos(el) * Math.sin(a), y = d * Math.sin(el), z = d * Math.cos(el) * Math.cos(a);
      fset(o, x, y, z, -x, -y, -z, 0, 1, 0);
    }},
  fall: {len: 14,
    make(p) { Object.assign(p, {a: rnd(0, 6.283), el: rnd(.08, .3)}) },
    at(s, p, o) {
      const d = 7 + 13 * (1 - ease(s)), a = p.a + p.dir * 1.6 * s * s;
      const x = d * Math.cos(p.el) * Math.sin(a), y = d * Math.sin(p.el), z = d * Math.cos(p.el) * Math.cos(a);
      fset(o, x, y, z, -x, -y, -z, 0, 1, 0);
    }},
  flyby: {len: 12,
    make(p) {
      const v = [rnd(-1, 1), rnd(-.25, .25), rnd(-1, 1)]; fnorm(v, 0);
      const n = [-v[2], rnd(.1, .5), v[0]]; fnorm(n, 0); Object.assign(p, {v, n, m: rnd(9, 13)});
    },
    at(s, p, o) {
      const w = -40 + 80 * (.15 + .7 * s);
      for (let j = 0; j < 3; j++) { o[j] = p.v[j] * w + p.n[j] * p.m; o[3 + j] = -o[j] + p.v[j] * 4 }
      o[6] = 0; o[7] = 1; o[8] = 0;
    }},
}, 'orbit');
function bSpawn(i, r) { P0[i] = r; P1[i] = rnd(0, 6.283); P2[i] = g4() * .05 * r }
const g4 = () => rand() + rand() + rand() + rand() - 2;
const blackhole = {
  fade: .3,
  init(start) {
    BCAM.init(start); bLast = 0; bSpin = rand() < .5 ? -1 : 1;
    for (let i = 0; i < BD; i++) bSpawn(i, 3 + 7 * Math.pow(rand(), .8));
    for (let i = 0; i < BST; i++) {            // stars, far off in every direction
      const u = rnd(0, 6.283), v = Math.acos(rnd(-1, 1)), k = 2 * BD + i;
      P0[k] = 400 * Math.sin(v) * Math.cos(u); P1[k] = 400 * Math.cos(v); P2[k] = 400 * Math.sin(v) * Math.sin(u); VX[k] = rnd(.15, .5);
    }
    scatter();
  },
  get shot() { return BCAM.shot },
  step(t) {
    const dt = bLast ? cl((t - bLast) / 1000, 0, .1) : 0; bLast = t;
    BCAM.frame(t);
    const cp = BCAM.pos, cx = cp[0], cy = cp[1], cz = cp[2], foc = BCAM.foc;
    BCAM.view(0, 0, 0);
    const Dl = FPZ, hx = FVX / FPZ, hy = FVY / FPZ, sh = BSH / Math.max(Dl, 3);
    for (let i = 0; i < DN; i++) A[i] = 0;
    if (Dl < 2) return;                       // looking away from it
    // an image at angle (ax, ay) from straight ahead, onto the screen as particle k
    const put = (k, ax, ay, a) => {
      const x = CX + ax * foc, y = CY - ay * foc;
      if (x < X0 || x > X1 || y < Y0 || y > Y1) return;
      X[k] = x; Y[k] = y; A[k] = a;
    };
    // a point seen through the hole: its image, and behind the hole its second image too
    const lens = (k, k2, x, y, z, a) => {
      BCAM.view(x, y, z);
      const d = FPZ; if (d < .1) return;
      const ax = FVX / d, ay = FVY / d;
      if (d <= Dl) { put(k, ax, ay, a * fnear(d)); return }          // in front: as it is, over the shadow
      const bx = ax - hx, by = ay - hy, b = Math.hypot(bx, by) || 1e-6, ux = bx / b, uy = by / b;
      const te2 = 2 * (d - Dl) / (d * Dl), q = Math.sqrt(b * b + 4 * te2), tp = (b + q) / 2, tm = (b - q) / 2;
      if (tp > sh) put(k, hx + ux * tp, hy + uy * tp, a);
      if (-tm > sh * 1.02) put(k2, hx + ux * tm, hy + uy * tm, a * cl(5 * (tm / tp) * (tm / tp), .15, 1));
    };
    for (let i = 0; i < BD; i++) {
      let r = P0[i];
      // inward: slow across the disk, then a plunge from the inner edge
      r -= dt * (r > 3 ? .1 * Math.sqrt(10 / r) : 2.2 * (3.2 - r));
      if (r < 1.1) { bSpawn(i, 9.6 + rnd(0, .4)); r = P0[i] }
      P0[i] = r; P1[i] += dt * bSpin * 8.2 * Math.pow(Math.max(r, 2), -1.5);
      const c = Math.cos(P1[i]), s = Math.sin(P1[i]), x = r * c, y = P2[i] * cl((r - 1) / 2, 0, 1), z = r * s;
      // brighter inward, dimming into the plunge; the side coming toward you brighter still
      let a = cl(2.6 / r, .12, 1) * cl((r - 1.1) / 1.9, 0, 1);
      const tx = -s * bSpin, tz = c * bSpin, nx = cx - x, ny = cy - y, nz = cz - z, nl = Math.hypot(nx, ny, nz) || 1;
      const beam = 1 + Math.sqrt(.5 / Math.max(r, 2)) * (tx * nx + tz * nz) / nl;
      a = Math.min(1, a * beam * beam * beam);
      lens(i, BD + i, x, y, z, a);
    }
    for (let i = 0; i < BST; i++) { const k = 2 * BD + i; lens(k, k + BST, P0[k], P1[k], P2[k], VX[k]) }
  },
  alpha: i => A[i],
};

// (The harmonograph was removed 2026-11-11, at Chris's request.)
// --- the grid, lingering on patterns (Chris, 2026-11-29): seen along
// some directions the cube lattice lines up into a tiling: down the long
// diagonal (1,1,1) the cube corners make hexagons, down an edge squares, across
// a face rectangles, and (2,1,0) and (2,1,1) stripes and rhombi. The camera turns
// from one such direction to the next without stopping, but slows almost to a
// halt as it comes into line (its speed goes as the square of the time from the
// apex), so each pattern forms in perspective and lingers at its sharpest, then
// drifts apart. Near the apex the view flattens gradually (never fully), so the
// tiling reads. Until the same day it snapped to an orthographic lock and faded
// out edges for a clean honeycomb; Chris found that too jarring.
// The wireframe is gridLines' overlay; it drifts slowly.
const LDIRS = [[1, 1, 1, 'hexagons'], [1, 0, 0, 'squares'], [1, 1, 0, 'rectangles'], [2, 1, 0, 'stripes'], [2, 1, 1, 'rhombi']];
const LSEG = 18, LZ0 = 5, LFLAT = .85;
const LREF = [.267, .802, .535];        // the up is taken from this (no lattice direction lies along it)
let lT0 = 0, lDeck = [], lQ0 = 0, lRate = 0;
const LP0 = [0, 0, 0], LV = [0, 0, 0], LF = [0, 0, 0], LU = [0, 0, 0], LR = [0, 0, 0];
const lattice = {
  __proto__: gridLines,
  lineAlpha: .3, fade: .3,
  init(start) {
    lT0 = start; lDeck = [];
    // the hexagons twice in each round of the deck; signs and order random, each turned toward the last (dot >= 0)
    let prev = null;
    for (let r = 0; r < 2; r++) {
      const d = [0, 0, 1, 2, 3, 4];
      for (let i = d.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]] }
      for (const k of d) {
        const D = LDIRS[k], f = [D[0], D[1], D[2]];
        for (let i = 2; i > 0; i--) { const j = rand() * (i + 1) | 0; [f[i], f[j]] = [f[j], f[i]] }
        for (let j = 0; j < 3; j++) if (rand() < .5) f[j] = -f[j];
        fnorm(f, 0);
        if (prev && f[0] * prev[0] + f[1] * prev[1] + f[2] * prev[2] < 0) for (let j = 0; j < 3; j++) f[j] = -f[j];
        lDeck.push({f, name: D[3]}); prev = f;
      }
    }
    lQ0 = rnd(0, 6.283); lRate = (rand() < .5 ? -1 : 1) * rnd(.04, .08);
    for (let j = 0; j < 3; j++) { LP0[j] = rnd(.3, .7); LV[j] = rnd(-1, 1) }
    fnorm(LV, 0); for (let j = 0; j < 3; j++) LV[j] *= .15;
    scatter();
  },
  get shot() {
    const u = (clock() - lT0) / 1000, s = (u % LSEG) / LSEG, n = Math.floor(u / LSEG) % lDeck.length;
    const prev = lDeck[(n + lDeck.length - 1) % lDeck.length].name, cur = lDeck[n].name;
    return s < .15 ? 'at ' + prev : s > .85 ? 'at ' + cur : s < .5 ? 'leaving ' + prev : 'toward ' + cur;
  },
  step(t) {
    const u = (t - lT0) / 1000, s = (u % LSEG) / LSEG, n = Math.floor(u / LSEG) % lDeck.length;
    const cur = lDeck[n], prev = lDeck[(n + lDeck.length - 1) % lDeck.length];
    // from the last apex to this one; slow at both ends, so it lingers in line
    const e = s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);
    for (let j = 0; j < 3; j++) LF[j] = prev.f[j] + (cur.f[j] - prev.f[j]) * e;
    fnorm(LF, 0);
    // up: square to the view, from a fixed reference, rolling slowly all the while
    let d = LREF[0] * LF[0] + LREF[1] * LF[1] + LREF[2] * LF[2];
    const ux = LREF[0] - d * LF[0], uy = LREF[1] - d * LF[1], uz = LREF[2] - d * LF[2], ul = Math.hypot(ux, uy, uz);
    const bx = ux / ul, by = uy / ul, bz = uz / ul;
    const wx = LF[1] * bz - LF[2] * by, wy = LF[2] * bx - LF[0] * bz, wz = LF[0] * by - LF[1] * bx;
    const q = lQ0 + lRate * u, cq = Math.cos(q), sq = Math.sin(q);
    LU[0] = bx * cq + wx * sq; LU[1] = by * cq + wy * sq; LU[2] = bz * cq + wz * sq;
    LR[0] = LF[1] * LU[2] - LF[2] * LU[1]; LR[1] = LF[2] * LU[0] - LF[0] * LU[2]; LR[2] = LF[0] * LU[1] - LF[1] * LU[0];
    // a little flatter near each apex, smoothly (o: 0 perspective .. 1 orthographic)
    const c = .5 + .5 * Math.cos(2 * Math.PI * s), o = LFLAT * c * c;
    const px = LP0[0] + LV[0] * u, py = LP0[1] + LV[1] * u, pz = LP0[2] + LV[2] * u, half = GN / 2, foc = RMAX * 1.3;
    for (let i = 0; i < DN; i++) {
      A[i] = 0;
      if (i >= GN3) continue;
      let x = i % GN - px, y = (i / GN | 0) % GN - py, z = (i / (GN * GN) | 0) - pz;
      x -= GN * Math.round(x / GN); y -= GN * Math.round(y / GN); z -= GN * Math.round(z / GN);
      GRX[i] = x; GRY[i] = y; GRZ[i] = z; GW[i] = 0;
      const fog = cl(1 - Math.hypot(x, y, z) / half, 0, 1);
      if (fog <= 0) continue;
      const vx = x * LR[0] + y * LR[1] + z * LR[2], vy = x * LU[0] + y * LU[1] + z * LU[2], vz = x * LF[0] + y * LF[1] + z * LF[2];
      const den = (1 - o) * vz + o * LZ0;
      if (den < .15 || vz < .08) continue;
      const sx = CX + vx / den * foc, sy = CY - vy / den * foc, w = Math.min(1, 1.3 * fog) * fnear(vz);
      GSX[i] = sx; GSY[i] = sy; GW[i] = w;
      if (sx >= X0 && sx <= X1 && sy >= Y0 && sy <= Y1) { X[i] = sx; Y[i] = sy; A[i] = .6 * w }
    }
  },
};

const PATTERNS = {murmur, dla, turing, life, physarum, hopf, lattice, blackhole,
  clifford: attractor('clifford'), dejong: attractor('dejong'), mira: attractor('mira'), kaleido: attractor('kaleido'), lorenz};
// The attractor maps put every particle on a fresh point of the attractor each step:
// drawn between steps they'd smear, so they're drawn where they are.
for (const k of ['clifford', 'dejong', 'mira', 'kaleido']) PATTERNS[k].smooth = false;
// Every look, Life once per rule. The face deals them from a deck that follows the
// wall clock, so every screen in the house dreams alike; one screen needs no
// clock, so here the deck is shuffled afresh each round, and no look comes
// twice running.
const LOOKS = ['murmur', 'dla', 'turing', ...Object.keys(RULES).map(r => 'life:' + r), 'physarum',
  'clifford', 'dejong', 'mira', 'kaleido', 'hopf', 'lattice', 'blackhole', 'lorenz'];
let deck = [], curKey = null, auto = opts.auto !== false, slotEnd = Infinity;
function deal() {
  const d = LOOKS.slice();
  for (let i = d.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]] }
  if (d[0] === curKey) d.push(d.shift());
  return d;
}
const known = k => LOOKS.includes(k) || (!!PATTERNS[k] && k !== 'life');
function next(now, k, fromX, fromY) {
  for (let i = 0; i < DN; i++) { OX[i] = fromX ? fromX[i] : X[i]; OY[i] = fromY ? fromY[i] : Y[i] }
  const saved = [Float32Array.from(OX), Float32Array.from(OY)];
  if (!k) { if (!deck.length) deck = deal(); k = deck.shift() }
  curKey = k;
  lifeRule = k.startsWith('life:') ? k.slice(5) : null;
  if (lifeRule) k = 'life';
  seed = Math.random() * 2147483647 | 0;
  cur = PATTERNS[k]; cur.init(now);
  OX.set(saved[0]); OY.set(saved[1]); XP.set(X); YP.set(Y);
  t0 = now; slotEnd = auto ? now + DUR : Infinity; morph0 = now;
}
// what's on screen now, morph included, so the next look flocks out of it
function shown() {
  const px = new Float32Array(DN), py = new Float32Array(DN), e = ease(cl((clock() - morph0) / MORPH, 0, 1));
  for (let i = 0; i < DN; i++) { px[i] = OX[i] + (X[i] - OX[i]) * e; py[i] = OY[i] + (Y[i] - OY[i]) * e }
  return [px, py];
}
const BK = new Uint8Array(DN);
return {
  get on() { return on },
  get key() { return curKey },
  get name() { if (!on || !cur) return null; const k = Object.keys(PATTERNS).find(k => PATTERNS[k] === cur); const shot = cur.shot; return (k === 'life' ? 'life (' + life.rule + ')' : k) + (shot ? ' \u00b7 ' + shot : '') },
  get fade() { return cur ? cur.fade : .2 },
  get smooth() { return !!cur && cur.smooth !== false },
  get auto() { return auto },
  set auto(v) { auto = !!v; slotEnd = auto ? clock() + Math.max(DUR - (clock() - t0), 5000) : Infinity },
  set dur(s) { DUR = s * 1000; if (auto) slotEnd = t0 + DUR },
  get remaining() { return slotEnd === Infinity ? null : Math.max(0, slotEnd - clock()) },
  looks: LOOKS,
  n: DN,
  // flock into look k now (or the deck's next, without one)
  play(k) { if (on) { const [px, py] = shown(); next(clock(), known(k) ? k : null, px, py) } },
  // start: with look k (or the deck's), out of `from` ({x, y} from an older dream's shown()), or out of a dot in the middle
  start(k, from) {
    on = true; const p = Q.get('pattern');
    if (!known(k) && known(p)) k = p;
    const px = new Float32Array(DN).fill(CX), py = new Float32Array(DN).fill(CY);
    if (from && from.x.length) for (let i = 0; i < DN; i++) { const j = i % from.x.length; px[i] = from.x[j]; py[i] = from.y[j] }
    next(clock(), known(k) ? k : null, px, py);
  },
  shown() { const [x, y] = shown(); return {x, y} },
  stop() { on = false },
  step() {
    const now = clock();
    if (now >= slotEnd) { const [px, py] = shown(); next(now, null, px, py) }
    XP.set(X); YP.set(Y);
    cur.step(now);
  },
  // o: ps (dot size), k (0..1 of the way from the last step to this one), colors (one per
  // brightness band, dim to bright), gain(a) (the alpha to draw a band of alpha a), ink (overlays)
  draw(ctx, o) {
    const e = ease(cl((clock() - morph0) / MORPH, 0, 1)), ps = o.ps, h = ps / 2, NB = o.colors.length;
    const alpha = cur.alpha, thr = cur.smooth === false ? 0 : (cur.smooth || 16), k = thr ? o.k : 1, thr2 = thr * thr, me = (.4 + .6 * e) * (o.boost || 1);
    for (let i = 0; i < DN; i++) { const a = (alpha ? alpha(i) : .8) * me; BK[i] = a < .004 ? 255 : Math.min(NB - 1, a * NB | 0) }
    for (let b = 0; b < NB; b++) {
      ctx.globalAlpha = o.gain((b + .5) / NB); ctx.fillStyle = o.colors[b]; ctx.beginPath();
      for (let i = 0; i < DN; i++) {
        if (BK[i] !== b) continue;
        let x = X[i], y = Y[i];
        if (k < 1) { const dx = x - XP[i], dy = y - YP[i]; if (dx * dx + dy * dy < thr2) { x = XP[i] + dx * k; y = YP[i] + dy * k } }
        x = OX[i] + (x - OX[i]) * e; y = OY[i] + (y - OY[i]) * e;
        ctx.rect(x - h, y - h, ps, ps);
      }
      ctx.fill();
    }
    if (cur.overlay) { ctx.globalAlpha = 1; ctx.fillStyle = o.ink; cur.overlay(ctx, e) }
  },
};
};
