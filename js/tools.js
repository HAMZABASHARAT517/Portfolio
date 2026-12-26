// Welding calculators. Filler quantity runs in Rust, carbon equivalent in Dart and
// process cost in C#. Heat input is a Svelte component in heat.js.
const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const val = id => {
  const e = $(id), n = parseFloat(e.value);
  return Math.min(+e.max, Math.max(+e.min, Number.isFinite(n) ? n : +e.defaultValue));
};
const load = async file => (await fetch(file)).arrayBuffer();

// ---- Filler estimator
const NAMES = { 65: "stick electrode", 85: "flux-cored wire", 95: "solid wire or TIG rod" };
function joint(butt) {
  const steel = 'fill="#d6d9dc" stroke="#1b2250" stroke-width="2" stroke-linejoin="round"', weld = 'fill="#edbf5d" stroke="#1b2250" stroke-width="2" stroke-linejoin="round"';
  if (!butt) {
    const z = 34 + val("leg") * 3.2, x = 210, y = 190;
    return `<path d="M20 ${y}H440V230H20Z" ${steel}/><path d="M170 14H${x}V${y}H170Z" ${steel}/>
      <path d="M${x} ${y - z}Q${x + z * .62} ${y - z * .62} ${x + z} ${y}H${x}Z" ${weld}/>
      <path d="M${x + z + 16} ${y - z}V${y}M${x + z + 10} ${y - z}h12M${x + z + 10} ${y}h12" stroke="#6d2f6b" stroke-width="2"/>
      <text x="${x + z + 30}" y="${y - z / 2 + 5}">${fmt(val("leg"), val("leg") % 1 ? 1 : 0)} mm leg</text>`;
  }
  const t = 50 + val("thick") * 2, g = 4 + val("gap") * 3, v = Math.min(150, t * Math.tan(val("angle") * Math.PI / 360)), c = 230, y = 210, top = y - t;
  return `<path d="M20 ${top}H${c - g / 2 - v}L${c - g / 2} ${y}H20Z" ${steel}/><path d="M440 ${top}H${c + g / 2 + v}L${c + g / 2} ${y}H440Z" ${steel}/>
    <path d="M${c - g / 2 - v} ${top}Q${c} ${top - 18} ${c + g / 2 + v} ${top}L${c + g / 2} ${y}H${c - g / 2}Z" ${weld}/>
    <text x="${c}" y="${top - 22}" text-anchor="middle">${val("angle")}°</text>
    <text x="34" y="${y - t / 2 + 5}">${val("thick")} mm</text><text x="${c}" y="${y + 20}" text-anchor="middle">${val("gap")} mm gap</text>`;
}
load("wasm/weld.wasm").then(b => WebAssembly.instantiate(b)).then(({ instance: { exports: w } }) => {
  const update = () => {
    const butt = $("type").value === "butt";
    document.querySelectorAll("[data-for]").forEach(e => { e.hidden = (e.dataset.for === "butt") !== butt; });
    const area = butt ? w.butt_area(val("thick"), val("gap"), val("angle")) : w.fillet_area(val("leg"));
    const metal = w.deposit_kg(area, val("length"), +$("metal").value, val("extra"));
    const eff = +$("process").value, buy = w.filler_kg(metal, eff);
    $("buy").textContent = `${fmt(buy, buy < 100 ? 1 : 0)} kg`;
    $("buywhat").textContent = `of ${NAMES[eff]} to buy`;
    $("inweld").textContent = `${fmt(metal, metal < 100 ? 1 : 0)} kg`;
    $("lost").textContent = `${fmt(buy - metal, buy - metal < 100 ? 1 : 0)} kg`;
    $("area").textContent = `${fmt(area, 1)} mm²`;
    $("joint").innerHTML = joint(butt);
  };
  $("estimate").addEventListener("input", update);
  update();
}).catch(() => { $("buywhat").textContent = "The estimator did not load. Reload the page to try again."; });

// ---- Carbon equivalent
const ELEMENTS = ["c", "mn", "cr", "mo", "v", "ni", "cu"];
const SAYS = [
  "<b>Usually weldable without preheat</b> in ordinary thicknesses. Keep the joint dry and the electrodes stored correctly.",
  "<b>Plan for preheat and low-hydrogen filler,</b> such as E7018 from a sealed pack or a holding oven.",
  "<b>Needs strict control.</b> Expect preheat, low-hydrogen filler and slow cooling, and possibly heat treatment after welding.",
];
const dart = document.createElement("script");
dart.src = "js/carbon.js";
dart.onload = () => {
  const update = () => {
    const ce = carbonEquivalent(...ELEMENTS.map(e => val(`c-${e}`))), g = steelGroup(Math.round(ce * 100) / 100), x = v => Math.min(v / .8, 1) * 600;
    $("ceq").textContent = ce.toFixed(2);
    $("cesay").innerHTML = SAYS[g];
    $("cescale").innerHTML = `<rect x="0" y="34" width="${x(.4) - 2}" height="30" fill="#a9c8e4"/><rect x="${x(.4)}" y="34" width="${x(.2) - 2}" height="30" fill="#edbf5d"/><rect x="${x(.6)}" y="34" width="${600 - x(.6)}" height="30" fill="#6d2f6b"/>
      <path d="M${Math.min(596, x(ce))} 22V76" stroke-width="5"/><text x="${x(.4)}" y="82" text-anchor="middle">0.40</text><text x="${x(.6)}" y="82" text-anchor="middle">0.60</text>`;
  };
  $("carbon").addEventListener("input", update);
  update();
};
dart.onerror = () => { $("cesay").textContent = "The calculator did not load. Reload the page to try again."; };
document.head.append(dart);

// ---- Process cost
const ROWS = [
  { name: "Stick (MMA)", price: 12, rate: 1.4, on: 25, eff: 65 },
  { name: "TIG", price: 18, rate: .7, on: 30, eff: 95 },
  { name: "MIG/MAG", price: 9, rate: 3, on: 35, eff: 95 },
  { name: "Flux-cored", price: 14, rate: 3.5, on: 40, eff: 85 },
];
$("costrows").innerHTML = ROWS.map((r, i) => `<tr id="k-${i}"><td>${r.name}</td><td class="num"></td>
  <td><input id="k-price-${i}" aria-label="${r.name} filler price" type="number" min="0" max="5000" step="any" inputmode="decimal" value="${r.price}"></td>
  <td><input id="k-dep-${i}" aria-label="${r.name} deposition rate" type="number" min="0.1" max="50" step="any" inputmode="decimal" value="${r.rate}"></td>
  <td><input id="k-on-${i}" aria-label="${r.name} arc-on time" type="number" min="1" max="100" step="any" inputmode="decimal" value="${r.on}"></td>
  <td class="num"></td><td class="num"></td><td class="num"></td></tr>`).join("");
async function costs() {
  const { dotnet } = await import("../wasm/cost/dotnet.js");
  const { getAssemblyExports, getConfig } = await dotnet.create();
  const { Job } = (await getAssemblyExports(getConfig().mainAssemblyName)).WeldCost.Cost;
  const update = () => {
    const out = ROWS.map((r, i) => {
      const [kg, hours, filler, labour] = Job(val("k-metal"), val("k-rate"), val(`k-price-${i}`), r.eff, val(`k-dep-${i}`), val(`k-on-${i}`));
      return { name: r.name, kg, hours, filler, labour, total: filler + labour };
    });
    const best = out.reduce((a, b) => (b.total < a.total ? b : a)), worst = out.reduce((a, b) => (b.total > a.total ? b : a));
    out.forEach((o, i) => {
      const tr = $(`k-${i}`), td = tr.querySelectorAll("td.num");
      tr.className = o === best ? "best" : "";
      [o.total, o.hours, o.filler, o.labour].forEach((v, k) => { td[k].textContent = fmt(v); });
    });
    const b = document.createElement("b");
    b.textContent = best.name;
    $("costsay").replaceChildren(b, ` costs least here: SAR ${fmt(best.total)} and ${fmt(best.hours)} welder hours, against SAR ${fmt(worst.total)} for ${worst.name}.`);
  };
  $("costs").addEventListener("input", update);
  update();
}
// The .NET runtime is the largest download here, so it waits until the section is near.
const near = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return;
  near.disconnect();
  costs().catch(() => { $("costsay").textContent = "The comparison did not load. Reload the page to try again."; });
}, { rootMargin: "500px" });
near.observe($("cost"));
for (const f of document.querySelectorAll("form")) f.addEventListener("submit", e => e.preventDefault());
