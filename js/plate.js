// Home page weld plate. The heat, colours and bead come from wasm/plate.wasm
// (C++). This file moves the torch: first along the letters, then by hand.
const box = document.querySelector(".plate");
const canvas = box.querySelector("canvas");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Single-stroke letters on a 1 x 1 box, the way a welder would run them.
const arc = (cx, cy, rx, ry, a, b, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  });
const LETTERS = {
  H: [[[0, 0], [0, 1]], [[0, .5], [1, .5]], [[1, 0], [1, 1]]],
  A: [[[0, 1], [.5, 0], [1, 1]], [[.2, .66], [.8, .66]]],
  M: [[[0, 1], [0, 0], [.5, .62], [1, 0], [1, 1]]],
  Z: [[[0, 0], [1, 0], [0, 1], [1, 1]]],
  B: [[[0, 0], [0, 1]], [[0, 0], [.55, 0], ...arc(.55, .24, .37, .24, -90, 90), [0, .48]], [[.55, .48], ...arc(.6, .74, .4, .26, -90, 90), [0, 1]]],
  S: [[...arc(.5, .26, .47, .26, -28, -270), ...arc(.5, .75, .5, .25, -90, 152)]],
  R: [[[0, 1], [0, 0], [.55, 0], ...arc(.55, .27, .42, .27, -90, 90), [0, .54]], [[.5, .54], [1, 1]]],
  T: [[[0, 0], [1, 0]], [[.5, 0], [.5, 1]]],
};

const HEAT = 50;
let sim, mem, W, H, img, ctx, bead, queue = [], sparks = [], running = false, tip = null, visible = true;

function layout(lines) {
  const margin = W * .055, gap = .52;
  const units = Math.max(...lines.map(l => [...l].reduce((s, c) => s + (c === " " ? .55 : 1 + gap), -gap)));
  const lw = (W - margin * 2) / units;
  const lh = Math.min(lw * 1.75, (H * .72 - (lines.length - 1) * H * .14) / lines.length);
  const vgap = H * .15, top = (H - lh * lines.length - vgap * (lines.length - 1)) / 2;
  const strokes = [];
  lines.forEach((line, row) => {
    const len = [...line].reduce((s, c) => s + (c === " " ? .55 : 1 + gap), -gap) * lw;
    let x = (W - len) / 2;
    const y = top + row * (lh + vgap);
    for (const ch of line) {
      if (ch === " ") { x += .55 * lw; continue; }
      for (const s of LETTERS[ch]) strokes.push(s.map(([u, v]) => [x + u * lw, y + v * lh]));
      x += (1 + gap) * lw;
    }
  });
  return strokes;
}

// Break each stroke into evenly spaced torch stops.
function stops(strokes) {
  const gap = bead * .42, out = [];
  for (const s of strokes) {
    let left = 0;
    for (let i = 1; i < s.length; i++) {
      const [ax, ay] = s[i - 1], [bx, by] = s[i], d = Math.hypot(bx - ax, by - ay);
      for (; left <= d; left += gap) out.push([ax + ((bx - ax) * left) / d, ay + ((by - ay) * left) / d]);
      left -= d;
    }
  }
  return out;
}

function setup() {
  const css = box.clientWidth;
  const narrow = css < 700;
  W = Math.min(1200, Math.max(360, Math.round(css)));
  H = Math.round(W * (narrow ? .74 : css > 1500 ? .21 : .29));
  canvas.width = W; canvas.height = H;
  bead = narrow ? W / 84 : W / 190;
  ctx = canvas.getContext("2d");
  const ptr = sim.init(W, H);
  img = () => new ImageData(new Uint8ClampedArray(mem.buffer, ptr, W * H * 4), W, H);
  return narrow ? ["HAMZA", "BASHARAT"] : ["HAMZA BASHARAT"];
}

const weld = ([x, y]) => sim.torch(x, y, HEAT, bead);

function paint() {
  sim.render();
  ctx.putImageData(img(), 0, 0);
  if (tip) {
    const r = bead * (6 + Math.random() * 2), g = ctx.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(.16, "#eef6ff"); g.addColorStop(.4, "rgba(150,195,255,.5)"); g.addColorStop(1, "rgba(120,170,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(tip[0] - r, tip[1] - r, 2 * r, 2 * r);
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 7, v = bead * (.2 + Math.random() * .5);
      sparks.push([tip[0], tip[1], Math.cos(a) * v, Math.sin(a) * v - bead * .25, 1]);
    }
  }
  ctx.lineWidth = Math.max(1, bead / 6);
  for (const s of sparks) {
    ctx.strokeStyle = `rgba(255,${150 + 90 * s[4] | 0},70,${s[4]})`;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] - s[2] * 1.6, s[1] - s[3] * 1.6); ctx.stroke();
    s[0] += s[2]; s[1] += s[3]; s[3] += bead * .03; s[4] -= .045;
  }
  sparks = sparks.filter(s => s[4] > 0);
}

let last = 0, owed = 0;
function frame(now) {
  if (!visible) { running = false; return; }
  // Work in 60ths of a second so the weld runs at one speed on every screen.
  owed = Math.min(owed + (now - last) * .06, 4); last = now;
  let hot = 1900;
  const n = Math.floor(owed);
  owed -= n;
  for (let k = 0; k < n; k++) {
    if (queue.length) {
      const batch = queue.splice(0, 5);
      batch.forEach(weld);
      tip = batch.at(-1);
    } else tip = hand;
    if (hand && tip === hand) weld(hand);
    hot = sim.step(2);
  }
  if (n) paint();
  if (hot < 60 && !queue.length && !hand && !sparks.length) { running = false; return; }
  requestAnimationFrame(frame);
}
function start() {
  if (running) return;
  running = true; last = performance.now(); owed = 1;
  requestAnimationFrame(frame);
}

function name() {
  hand = null; sparks = []; tip = null;
  const all = stops(layout(setup()));
  if (calm.matches) {
    queue = [];
    all.forEach((p, i) => { weld(p); if (i % 3 === 0) sim.step(2); });
    for (let i = 0; i < 60 && sim.step(20) > 60; i++);
    paint();
  } else { queue = all; start(); }
}

let hand = null;
const at = e => {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
};
canvas.addEventListener("pointerdown", e => {
  if (e.button) return;
  queue = [];
  hand = at(e);
  canvas.setPointerCapture(e.pointerId);
  start();
});
canvas.addEventListener("pointermove", e => {
  if (!hand) return;
  const p = at(e), d = Math.hypot(p[0] - hand[0], p[1] - hand[1]), n = Math.min(60, Math.floor(d / (bead * .42)));
  for (let i = 1; i <= n; i++) weld([hand[0] + ((p[0] - hand[0]) * i) / n, hand[1] + ((p[1] - hand[1]) * i) / n]);
  hand = p;
});
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(t, () => { hand = null; });
document.getElementById("again").addEventListener("click", name);
document.getElementById("clean").addEventListener("click", () => { queue = []; sparks = []; hand = tip = null; setup(); paint(); });

let width = 0;
addEventListener("resize", () => {
  if (sim && (box.clientWidth < 700) !== (width < 700)) { width = box.clientWidth; name(); }
});
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && sim && (queue.length || tip)) start(); }).observe(box);

try {
  const bytes = await (await fetch("wasm/plate.wasm")).arrayBuffer();
  ({ instance: { exports: sim } } = await WebAssembly.instantiate(bytes));
  mem = sim.memory;
  box.classList.add("on");
  width = box.clientWidth;
  name();
} catch {
  // No WebAssembly: the name stays as plain text on the plate.
  document.querySelector(".platebar").hidden = true;
}
