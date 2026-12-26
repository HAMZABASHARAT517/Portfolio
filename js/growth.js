// Growth page: the sales forecast. The simulation runs in Go (wasm/forecast.wasm).
const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const val = id => {
  const e = $(id), n = parseFloat(e.value);
  return Math.min(+e.max, Math.max(+e.min, Number.isFinite(n) ? n : +e.defaultValue));
};
const load = async file => (await fetch(file)).arrayBuffer();

const money = n => n >= 1e6 ? `SAR ${fmt(n / 1e6, 1)}M` : `SAR ${fmt(n / 1e3)}k`;
function histogram(r, target) {
  const svg = $("histogram"), w = Math.max(300, svg.clientWidth), h = 250, base = h - 34, n = r.counts.length;
  const lo = Math.min(r.min, target), hi = Math.max(r.max, target), pad = (hi - lo) * .03 || 1;
  const x = v => ((v - lo + pad) / (hi - lo + 2 * pad)) * w, top = Math.max(...r.counts), bw = (r.max - r.min) / n;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const tx = x(target), right = tx > w * .6;
  const ticks = [0, .5, 1].map(f => lo + (hi - lo) * f);
  svg.innerHTML = r.counts.map((c, i) => {
    const a = r.min + i * bw, bh = (c / top) * (base - 44);
    return `<rect class="${a + bw / 2 >= target ? "hit" : ""}" x="${x(a) + 1}" y="${base - bh}" width="${Math.max(1, x(a + bw) - x(a) - 2)}" height="${bh}"><title>${money(a)} to ${money(a + bw)}: ${fmt(c)} of 5,000 years</title></rect>`;
  }).join("") + `<path d="M0 ${base}H${w}" stroke="#7d83a5"/><path class="goal" d="M${tx} 22V${base}"/>
    <text x="${tx + (right ? -8 : 8)}" y="18" text-anchor="${right ? "end" : "start"}">Target ${money(target)}</text>` +
    ticks.map((v, i) => `<text x="${[2, w / 2, w - 2][i]}" y="${h - 10}" text-anchor="${["start", "middle", "end"][i]}">${money(v)}</text>`).join("");
}
let ready;
const boot = () => ready ??= (async () => {
  await new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "js/wasm_exec.js"; s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
  const go = new Go();
  const { instance } = await WebAssembly.instantiate(await load("wasm/forecast.wasm"), go.importObject);
  go.run(instance);
})();
let last;
async function forecast() {
  try {
    await boot();
    const target = val("target") * 1e6;
    last = [goForecast(target, 5000, Math.round(val("quotes")), val("win") / 100, val("avg") * 1e3, .8), target];
    const [r] = last, pct = r.chance * 100;
    $("chance").textContent = pct > 0 && pct < 1 ? "under 1%" : pct > 99 && pct < 100 ? "over 99%" : `${fmt(pct)}%`;
    $("chancewhat").textContent = "chance of reaching the target";
    $("low").textContent = money(r.low); $("mid").textContent = money(r.mid); $("high").textContent = money(r.high);
    histogram(...last);
  } catch { $("chancewhat").textContent = "The forecast did not load. Reload the page to try again."; }
}
let timer;
$("forecast").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(forecast, 200); });
// The Go module is the largest file here, so it waits until the section is near.
const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); forecast(); } }, { rootMargin: "500px" });
near.observe($("forecast"));
new ResizeObserver(() => last && histogram(...last)).observe($("histogram"));
for (const f of document.querySelectorAll("form")) f.addEventListener("submit", e => e.preventDefault());
