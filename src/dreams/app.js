// The renderer: Nabu's dreams (dream.js) on a modern display.
//
// What changed from the face on the CRT (face.js, a 720x480 composite screen):
// - Full resolution: the canvas is drawn at devicePixelRatio, with square pixels
//   (the CRT squeezed 1.125:1) and no cap on the scale. Dots are a fixed size
//   in screen pixels instead of 1.2 face units, so they stay fine at any size,
//   and there are more of them (the CRT had 1,800 because its fine dots blurred).
// - Any refresh rate: the patterns still step at 30 Hz, as on the face, but each
//   frame is drawn between the last two steps, and the trails fade by time.
//   That way 60, 120 or 144 Hz all look smooth and alike.
// - A float16 trail buffer where the browser has one (Chrome 137+): 8-bit alpha
//   never fades the last bit, which the face works around by fading harder
//   every sixth frame. With floats the trails fade out cleanly.
// - Colour: the CRT was grayscale. Palettes run from a deep colour for faint dots
//   to white for bright ones, in Display P3 where the screen has it.
//   "Phosphor" is the face's own ink.
'use strict';
(() => {
const $ = s => document.querySelector(s);
const view = $('#c');
const P3 = matchMedia('(color-gamut: p3)').matches && CSS.supports('color', 'color(display-p3 1 0 0)');
const CS = P3 ? {colorSpace: 'display-p3'} : {};
const vctx = view.getContext('2d', {...CS, alpha: false});
const trail = document.createElement('canvas');
let ctx = null;
try { ctx = trail.getContext('2d', {...CS, colorType: 'float16'}) } catch (e) {}
if (!ctx) ctx = trail.getContext('2d', CS);
const FLOAT = !!(ctx.getContextAttributes && ctx.getContextAttributes().colorType === 'float16');
const g1 = document.createElement('canvas'), g1x = g1.getContext('2d', CS);
const g2 = document.createElement('canvas'), g2x = g2.getContext('2d', CS);

// --- settings, kept between visits; ?n= ?dur= ?embed= ?pattern= override
const Q = new URLSearchParams(location.search);
// ?embed=1 is the slim mode, for an iframe on another page: the label and the
// blurb go and the panel is just the row of look chips. Settings still load and
// save, and the keyboard still works; fullscreen has to be allowed by the host.
const EMBED = Q.get('embed') === '1';
const DEF = {n: 0, dot: 1.5, bloom: .5, boost: 1.4, trail: 1, palette: 'aurora', auto: true, dur: 70};
let ST = {...DEF};
try { Object.assign(ST, JSON.parse(localStorage.getItem('nabu-dream') || '{}')) } catch (e) {}
if (+Q.get('n')) ST.n = +Q.get('n');
if (+Q.get('dur')) ST.dur = +Q.get('dur');
const save = () => { try { localStorage.setItem('nabu-dream', JSON.stringify(ST)) } catch (e) {} };
// with no count chosen, about one particle per 220 px of screen (the CRT: 1,800 on 345,600)
const autoN = () => Math.round(Math.min(12000, Math.max(3000, innerWidth * innerHeight / 220)) / 100) * 100;
const count = () => ST.n || autoN();

// the butterfly's numbers, read live by the Lorenz dream (link.js sets these on the face)
const LZ = {rho: 28, sigma: 10, beta: 8 / 3, flow: 1, drift: false, kick: 0};

// --- palettes: dim (t 0) to bright (t 1), as display-p3 (or sRGB) channels 0..1
const PALETTES = {
  phosphor: {name: 'Phosphor', stops: [[0, [.91, .91, .91]], [1, [.91, .91, .91]]]},
  aurora: {name: 'Aurora', stops: [[0, [.22, .3, 1]], [.4, [.1, .78, .95]], [.75, [.6, 1, .82]], [1, [1, 1, 1]]]},
  ember: {name: 'Ember', stops: [[0, [.85, .08, .22]], [.45, [1, .42, .08]], [.8, [1, .82, .45]], [1, [1, 1, .94]]]},
  orchid: {name: 'Orchid', stops: [[0, [.42, .12, 1]], [.5, [.98, .28, .85]], [.85, [1, .78, .95]], [1, [1, 1, 1]]]},
  ice: {name: 'Ice', stops: [[0, [.25, .45, .85]], [.6, [.65, .85, 1]], [1, [.97, .99, 1]]]},
};
const NB = 14;
let COLORS = [], INK = '#e8e8e8';
function buildColors() {
  const st = (PALETTES[ST.palette] || PALETTES.aurora).stops, f = v => (v * 1000 | 0) / 1000;
  const css = c => P3 ? `color(display-p3 ${f(c[0])} ${f(c[1])} ${f(c[2])})` : `rgb(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0})`;
  const at = t => {
    let i = 0; while (i < st.length - 2 && t > st[i + 1][0]) i++;
    const [ta, a] = st[i], [tb, b] = st[i + 1], k = Math.min(1, Math.max(0, (t - ta) / (tb - ta || 1)));
    return a.map((v, j) => v + (b[j] - v) * k);
  };
  COLORS = []; for (let b = 0; b < NB; b++) COLORS.push(css(at((b + .5) / NB)));
  INK = css(at(.8));
  document.documentElement.style.setProperty('--accent', css(at(.55)));
}

// --- the screen in face units: 360 across the short side, the middle at 180, 180
let R = 1, DPR = 1, AREA = null, OXU = 0, OYU = 0;
function fit() {
  DPR = Math.min(devicePixelRatio || 1, 3);
  const w = innerWidth, h = innerHeight, side = Math.min(w, h);
  R = side / 360 * DPR;
  const lw = 360 * w / side, lh = 360 * h / side;
  OXU = (lw - 360) / 2; OYU = (lh - 360) / 2;
  view.width = trail.width = Math.round(w * DPR); view.height = trail.height = Math.round(h * DPR);
  view.style.width = w + 'px'; view.style.height = h + 'px';
  g1.width = Math.max(8, view.width >> 2); g1.height = Math.max(8, view.height >> 2);
  g2.width = Math.max(4, view.width >> 3); g2.height = Math.max(4, view.height >> 3);
  ctx.setTransform(R, 0, 0, R, OXU * R, OYU * R);
  AREA = {x0: -OXU + 6, x1: 360 + OXU - 6, y0: -OYU + 6, y1: 360 + OYU - 6};
  vctx.fillStyle = '#000'; vctx.fillRect(0, 0, view.width, view.height);
}

// --- the dream; built anew when the screen or the count changes, flocking out of the old one
let dream = null;
function build(k) {
  const old = dream, from = old ? old.shown() : null;
  k = k || (old && old.key);
  dream = createDream({area: AREA, n: count(), dur: ST.dur, auto: ST.auto, res: .85, lorenz: LZ, hair: () => DPR / R});
  dream.start(k, from);
  if (!from) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, trail.width, trail.height); ctx.restore() }
  ui.sync();
}

// --- the frame
const STEP = 1000 / 30;     // the face's dreamFps
let last = 0, acc = 0, steps = 0, frameMs = 1000 / 60, hard = 0;
const perf = {n: 0, t0: 0, fps: 0, ms: 0, msAcc: 0};
function frame(t) {
  requestAnimationFrame(frame);
  if (!last) last = t;
  const dt = Math.min(t - last, 250); last = t; acc += dt;
  frameMs += (dt - frameMs) * .05;
  const t0 = performance.now();
  let n = 0;
  while (acc >= STEP && n < 3) { dream.step(); acc -= STEP; n++; steps++ }
  if (n === 3) acc = 0;
  // fade by time: the face's per-step fade, spread over however many frames a step takes
  const fade = 1 - Math.pow(1 - dream.fade, dt / STEP / ST.trail);
  ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1;
  // 8-bit trails: every sixth step fades harder, as on the face, or the last bit never goes
  const strong = !FLOAT && n && Math.floor(steps / 6) !== hard; if (n) hard = Math.floor(steps / 6);
  ctx.fillStyle = `rgba(0,0,0,${strong ? Math.max(fade, .5) : fade})`;
  ctx.fillRect(AREA.x0 - 20, AREA.y0 - 20, AREA.x1 - AREA.x0 + 40, AREA.y1 - AREA.y0 + 40);
  ctx.globalCompositeOperation = 'source-over';
  // drawn every frame between steps (each frame's alpha cut so a step's worth adds up to
  // the face's), or once a step for the looks that can't be drawn between
  const ps = Math.max(1, ST.dot * DPR) / R;
  if (dream.smooth) {
    const m = Math.max(1, STEP / frameMs);
    dream.draw(ctx, {ps, k: Math.min(1, acc / STEP), colors: COLORS, ink: INK, boost: ST.boost, gain: a => 1 - Math.pow(1 - a, 1 / m)});
  } else if (n) dream.draw(ctx, {ps, k: 1, colors: COLORS, ink: INK, boost: ST.boost, gain: a => a});
  compose();
  perf.msAcc += performance.now() - t0; perf.n++;
  if (t - perf.t0 > 1000) { perf.fps = perf.n * 1000 / (t - perf.t0); perf.ms = perf.msAcc / perf.n; perf.n = 0; perf.msAcc = 0; perf.t0 = t; ui.perf() }
  ui.tick();
}
// the frame, then bloom: two downscaled copies added back on top (as on the face)
function compose() {
  vctx.globalCompositeOperation = 'source-over'; vctx.globalAlpha = 1;
  vctx.fillStyle = '#000'; vctx.fillRect(0, 0, view.width, view.height); vctx.drawImage(trail, 0, 0);
  if (ST.bloom > 0) {
    g1x.clearRect(0, 0, g1.width, g1.height); g1x.drawImage(trail, 0, 0, g1.width, g1.height);
    g2x.clearRect(0, 0, g2.width, g2.height); g2x.drawImage(g1, 0, 0, g2.width, g2.height);
    vctx.imageSmoothingEnabled = true; vctx.imageSmoothingQuality = 'high'; vctx.globalCompositeOperation = 'lighter';
    vctx.globalAlpha = Math.min(1, ST.bloom * .6); vctx.drawImage(g1, 0, 0, view.width, view.height);
    vctx.globalAlpha = Math.min(1, ST.bloom * .5); vctx.drawImage(g2, 0, 0, view.width, view.height);
  }
}

// --- the controls
const NAMES = {murmur: 'Murmuration', dla: 'Crystal', turing: 'Turing', 'life:anneal': 'Life · Anneal', 'life:brain': "Life · Brian's Brain",
  'life:starwars': 'Life · Star Wars', physarum: 'Physarum', clifford: 'Clifford', dejong: 'De Jong', mira: 'Gumowski–Mira',
  kaleido: 'Kaleidoscope', hopf: 'Hopf fibration', lattice: 'Lattice', blackhole: 'Black hole', lorenz: 'Lorenz'};
const BLURB = {murmur: 'Starlings in 3D, each steering by its seven nearest neighbours; a falcon makes a pass every 10–17 s.',
  dla: 'Diffusion-limited aggregation: random walkers freeze onto a growing crystal, rationed across the slot.',
  turing: 'Gray-Scott reaction-diffusion (f .037, k .06): particles sit where V is high, the fingerprint of a Turing pattern.',
  'life:anneal': 'Majority vote: blobs that coarsen. Each particle lives in a cell and moves to a live neighbour when it dies.',
  'life:brain': "Brian's Brain: streaking sparks, with dying cells shown dimmer as they fade.",
  'life:starwars': 'Star Wars: ships and debris, a Generations rule with four states.',
  physarum: 'Slime-mould agents follow and lay down a trail, linking seven food sources into a network.',
  clifford: 'A Clifford map whose coefficients drift on slow sine waves around shapes known to be good.',
  dejong: 'A Peter de Jong map, mirrored, drifting like the Pollinator kiosk\u2019s Tangle.',
  mira: 'Gumowski–Mira orbits: birds and flowers from a single drifting coefficient.',
  kaleido: 'A Clifford attractor folded into 5–8 mirrored wedges.',
  hopf: 'The 3-sphere as linked great circles, stereographically projected, turning through the fourth dimension; a flying camera orbits, flies by and dives through.',
  lattice: 'A cube lattice turning between directions where it lines up into tilings: hexagons, squares, rectangles, stripes, rhombi.',
  blackhole: 'A Schwarzschild hole with an accretion disk, Doppler-beamed and lensed (the far side arches over the top), against a lensed starfield.',
  lorenz: 'The Lorenz butterfly from the face, where it means Reading, Thinking or Working. Rho, sigma and beta follow what Nabu is doing.'};
const LZ_PRESETS = [
  {name: 'Working', rho: 28, sigma: 10, beta: 8 / 3, drift: false, flow: 1},
  {name: 'Reading', rho: 23, sigma: 10, beta: 8 / 3, drift: false, flow: .8},
  {name: 'Thinking hard', rho: 36, sigma: 10, beta: 8 / 3, drift: false, flow: 1.3},
  {name: 'Long turn', rho: 28, sigma: 10, beta: 8 / 3, drift: true, flow: 1},
  {name: 'Torus knot', rho: 99.96, sigma: 10, beta: 8 / 3, drift: false, flow: .9},
];
const ui = (() => {
  const panel = $('#panel'), chips = $('#looks'), title = $('#title'), sub = $('#sub'), blurb = $('#blurb'), bar = $('#bar i');
  let lastKey = null, idle = 0, hidden = false, labelT = 0;
  for (const k of ['murmur', 'dla', 'turing', 'life:anneal', 'life:brain', 'life:starwars', 'physarum', 'clifford', 'dejong', 'mira', 'kaleido', 'hopf', 'lattice', 'blackhole', 'lorenz']) {
    const b = document.createElement('button'); b.textContent = NAMES[k]; b.dataset.k = k;
    b.onclick = () => dream.play(k); chips.appendChild(b);
  }
  const pal = $('#palette');
  for (const k in PALETTES) { const o = document.createElement('option'); o.value = k; o.textContent = PALETTES[k].name; pal.appendChild(o) }
  const lp = $('#lzpresets');
  for (const p of LZ_PRESETS) {
    const b = document.createElement('button'); b.textContent = p.name;
    b.onclick = () => { Object.assign(LZ, p); delete LZ.name; syncLz() }; lp.appendChild(b);
  }
  const bind = (id, key, fmt, apply) => {
    const el = $('#' + id), out = $('#' + id + 'v');
    const show = () => { if (out) out.textContent = fmt(+el.value) };
    el.addEventListener('input', () => { apply(+el.value); show(); save() });
    return {set(v) { el.value = v; show() }};
  };
  const ctl = {
    n: bind('n', 'n', v => v ? v.toLocaleString() : 'auto (' + autoN().toLocaleString() + ')', v => { ST.n = v; clearTimeout(ctl.nT); ctl.nT = setTimeout(() => build(), 250) }),
    dot: bind('dot', 'dot', v => v.toFixed(1) + ' px', v => ST.dot = v),
    bloom: bind('bloom', 'bloom', v => v.toFixed(2), v => ST.bloom = v),
    boost: bind('boost', 'boost', v => v.toFixed(2) + '\u00d7', v => ST.boost = v),
    trail: bind('trail', 'trail', v => v.toFixed(1) + '\u00d7', v => ST.trail = v),
    dur: bind('dur', 'dur', v => v + ' s', v => { ST.dur = v; dream.dur = v }),
    rho: bind('rho', null, v => v.toFixed(1), v => LZ.rho = v),
    sigma: bind('sigma', null, v => v.toFixed(1), v => LZ.sigma = v),
    beta: bind('beta', null, v => v.toFixed(2), v => LZ.beta = v),
    flow: bind('flow', null, v => v.toFixed(2), v => LZ.flow = v),
  };
  function syncLz() { ctl.rho.set(LZ.rho); ctl.sigma.set(LZ.sigma); ctl.beta.set(LZ.beta); ctl.flow.set(LZ.flow); $('#drift').checked = LZ.drift }
  pal.onchange = () => { ST.palette = pal.value; buildColors(); save() };
  $('#auto').onchange = e => { ST.auto = e.target.checked; dream.auto = ST.auto; save() };
  $('#drift').onchange = e => { LZ.drift = e.target.checked };
  $('#kick').onclick = () => LZ.kick++;
  $('#nextb').onclick = () => dream.play(null);
  $('#fs').onclick = toggleFs;
  $('#reset').onclick = () => { ST = {...DEF}; save(); buildColors(); ui.sync(); build() };
  $('#hide').onclick = () => setHidden(true);
  function toggleFs() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}) }
  function setHidden(h) { hidden = h; document.body.classList.toggle('bare', h) }
  const wake = () => { idle = performance.now(); document.body.classList.remove('idle') };
  addEventListener('pointermove', wake); addEventListener('pointerdown', wake);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' && e.target.type === 'range' && e.key.startsWith('Arrow')) return;
    wake();
    if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'n') { e.preventDefault(); dream.play(null) }
    else if (e.key === 'f') toggleFs();
    else if (e.key === 'h') setHidden(!hidden);
    else if (e.key === 'k') LZ.kick++;
    else if (e.key === 'a') { $('#auto').click() }
  });
  wake();
  return {
    sync() {
      ctl.n.set(ST.n); ctl.dot.set(ST.dot); ctl.bloom.set(ST.bloom); ctl.boost.set(ST.boost); ctl.trail.set(ST.trail); ctl.dur.set(ST.dur);
      pal.value = ST.palette; $('#auto').checked = ST.auto; syncLz();
      $('#gfx').textContent = [FLOAT ? 'float16 trails' : '8-bit trails', P3 ? 'Display P3' : 'sRGB', DPR.toFixed(2).replace(/\.?0+$/, '') + '\u00d7 DPR'].join(' · ');
    },
    perf() { $('#perf').textContent = `${perf.fps.toFixed(0)} fps · ${perf.ms.toFixed(1)} ms · ${dream.n.toLocaleString()} particles` },
    tick() {
      const now = performance.now(), k = dream.key, name = dream.name || '';
      if (k !== lastKey) {
        lastKey = k; labelT = now;
        for (const b of chips.children) b.classList.toggle('on', b.dataset.k === k);
        title.textContent = NAMES[k] || k; blurb.textContent = BLURB[k] || '';
        document.body.classList.toggle('lz', k === 'lorenz');
      }
      const i = name.indexOf(' \u00b7 '), s = i >= 0 ? name.slice(i + 3) : '';
      if (sub.textContent !== s) sub.textContent = s;
      document.body.classList.toggle('fresh', now - labelT < 6000);
      if (now - idle > 3500) document.body.classList.add('idle');
      const rem = dream.remaining;
      bar.style.transform = `scaleX(${rem === null ? 0 : 1 - rem / (ST.dur * 1000)})`;
    },
  };
})();

if (EMBED) document.body.classList.add('embed');
buildColors(); fit(); build();
// refit when the window changes size, or moves to a screen with another pixel ratio
let rT = 0, seen = innerWidth + 'x' + innerHeight + '@' + devicePixelRatio;
function refit() {
  clearTimeout(rT);
  rT = setTimeout(() => {
    const now = innerWidth + 'x' + innerHeight + '@' + devicePixelRatio;
    if (now !== seen) { seen = now; fit(); build() }
  }, 200);
}
new ResizeObserver(refit).observe(document.documentElement);
addEventListener('resize', refit);
(function watchDpr() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { refit(); watchDpr() }, {once: true}) })();
requestAnimationFrame(frame);
window.NabuDream = {get dream() { return dream }, get steps() { return steps }, get fps() { return perf.fps }, LZ, ST};
})();
