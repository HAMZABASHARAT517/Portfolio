// Sales cycle diagram. Drawn left to right on wide screens, top to bottom on phones.
const STAGES = [
  ["Find", "New business", "I look for new welding and cutting customers in the Western Region, starting with Jeddah, Yanbu and Rabigh, and track opportunities and tenders.",
    "M-9-3a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 4l8 8"],
  ["Assess", "Right product for the job", "I look at the customer's application and base material, then recommend the machine, process and filler that fit.",
    "M-14 10V2H-3L3 10M14 10V2H7L1 10M-3 2L2-6L7 2"],
  ["Quote", "Pricing and proposals", "I prepare RFQs, quotations and technical-commercial proposals, using an Excel database of ESAB ranges that I built and maintain.",
    "M-10-13H5L10-8V13H-10ZM-5-3H5M-5 2H5M-5 7H1"],
  ["Order", "Purchase orders and stock", "I source the products, manage purchase orders and stock transfers, and watch open orders and delivery dates.",
    "M-13-6L0-12L13-6V8L0 14L-13 8ZM-13-6L0 0L13-6M0 0V14"],
  ["Clear", "Trade compliance", "I coordinate SABER/SASO compliance, import and export documents, and material test certificates by lot number.",
    "M0-14L12-9V0C12 8 5 12 0 14C-5 12-12 8-12 0V-9ZM-5 0L-1 4L6-4"],
  ["Deliver", "On time, to site", "I work with supplier, logistics and warehouse teams so that customer orders arrive when they were promised.",
    "M-15-8H4V7H-15ZM4-3H10L15 2V7H4M-11 7a3 3 0 1 0 6 0M6 7a3 3 0 1 0 6 0"],
  ["Measure", "Sales analytics", "I build dashboards from company Zoho data with Python and SQL. What they show decides who I call next.",
    "M-13 13H14M-9 13V3M-1 13V-4M7 13V-12"],
];
const NS = "http://www.w3.org/2000/svg";
const host = document.getElementById("cycle"), detail = document.getElementById("stage");
let on = 0;

function el(name, attrs, parent, text) {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text) n.textContent = text;
  parent.append(n);
  return n;
}
// A row of overlapping arcs, like the ripples of a finished weld.
function bead(svg, x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
  let p = "";
  for (let s = 0; s <= d; s += 7) {
    const x = x1 + ux * s, y = y1 + uy * s;
    p += `M${x - uy * 6 - ux * 3} ${y + ux * 6 - uy * 3}Q${x + ux * 6} ${y + uy * 6} ${x + uy * 6 - ux * 3} ${y - ux * 6 - uy * 3}`;
  }
  el("path", { d: p, fill: "none", stroke: "#8d95a6", "stroke-width": 2.4, "stroke-linecap": "round" }, svg);
}
function pick(i, focus) {
  on = i;
  host.querySelectorAll(".stage").forEach((s, k) => s.setAttribute("aria-pressed", k === i));
  detail.replaceChildren(Object.assign(document.createElement("h3"), { textContent: STAGES[i][1] }),
    Object.assign(document.createElement("p"), { textContent: STAGES[i][2] }));
  if (focus) host.querySelectorAll(".stage")[i].focus();
}
function draw() {
  const tall = host.clientWidth < 720, n = STAGES.length;
  const vw = tall ? 340 : 1200, vh = tall ? 640 : 210;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "The sales cycle in seven stages, looping back to the start");
  const pos = i => tall ? [70, 46 + i * 91] : [60 + i * 180, 56];
  for (let i = 1; i < n; i++) {
    const [ax, ay] = pos(i - 1), [bx, by] = pos(i);
    tall ? bead(svg, ax, ay + 41, bx, by - 41) : bead(svg, ax + 50, ay, bx - 50, by);
  }
  const [fx, fy] = pos(0), [lx, ly] = pos(n - 1);
  el("path", { class: "back", d: tall
    ? `M${lx + 118} ${ly}H270Q300 ${ly} 300 ${ly - 30}V${fy + 30}Q300 ${fy} 270 ${fy}H${fx + 100}`
    : `M${lx} ${ly + 78}V148Q${lx} 178 ${lx - 30} 178H${fx + 30}Q${fx} 178 ${fx} 148V${fy + 80}` }, svg);
  if (tall) el("text", { class: "backlabel", transform: "translate(322 330) rotate(-90)", "text-anchor": "middle" }, svg, "What the data says shapes the next call");
  else {
    el("rect", { x: 420, y: 164, width: 360, height: 28, fill: "#fff" }, svg);
    el("text", { class: "backlabel", x: 600, y: 184, "text-anchor": "middle" }, svg, "What the data says shapes the next call");
  }
  STAGES.forEach(([label, , , icon], i) => {
    const [x, y] = pos(i);
    const g = el("g", { class: "stage", role: "button", tabindex: 0, "aria-pressed": i === on, "aria-label": label }, svg);
    el("circle", { cx: x, cy: y, r: tall ? 33 : 38 }, g);
    el("path", { class: "icon", d: icon, transform: `translate(${x} ${y})` }, g);
    el("text", tall ? { x: x + 50, y: y + 6 } : { x, y: y + 64, "text-anchor": "middle" }, g, label);
    g.addEventListener("click", () => pick(i));
    g.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(i); }
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); pick((i + step + n) % n, true); }
    });
  });
  host.replaceChildren(svg);
}
let was;
new ResizeObserver(() => { const t = host.clientWidth < 720; if (t !== was) { was = t; draw(); } }).observe(host);
pick(0);
