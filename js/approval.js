// Approval page: the RFQ checker and the certificate checker.
const $ = id => document.getElementById(id);

// P-number, then the usual TIG rod and stick electrode for each steel.
const STEELS = [
  ["A106 Gr B or A516 Gr 70", "1", "ER70S-6", "E7018"],
  ["A333 Gr 6, for −46 °C", "1", "ER80S-Ni1", "E7018-1"],
  ["A335 P11 (1¼Cr-½Mo)", "4", "ER80S-B2", "E8018-B2"],
  ["A335 P22 (2¼Cr-1Mo)", "5A", "ER90S-B3", "E9018-B3"],
  ["A312 TP304L", "8", "ER308L", "E308L"],
  ["A312 TP316L", "8", "ER316L", "E316L"],
  ["Duplex 2205 (S31803)", "10H", "ER2209", "E2209"],
  ["304L to A106 Gr B", "8 to 1", "ER309L", "E309L"],
];
// SFA specification, F-number and weld metal for each filler.
const FILLERS = {
  "ER70S-6": ["5.18", 6, "Mild steel"], "ER80S-Ni1": ["5.28", 6, "1% nickel steel"], "ER80S-B2": ["5.28", 6, "1¼% chromium, ½% molybdenum"],
  "ER90S-B3": ["5.28", 6, "2¼% chromium, 1% molybdenum"], ER308L: ["5.9", 6, "304L type stainless"], ER316L: ["5.9", 6, "316L type stainless"],
  ER2209: ["5.9", 6, "Duplex stainless"], ER309L: ["5.9", 6, "High-alloy stainless for mixing"],
  E7018: ["5.1", 4, "Mild steel"], "E7018-1": ["5.1", 4, "Mild steel, impact tested at −45 °C"], "E8018-B2": ["5.5", 4, "1¼% chromium, ½% molybdenum"],
  "E9018-B3": ["5.5", 4, "2¼% chromium, 1% molybdenum"], E308L: ["5.4", 5, "304L type stainless"], E316L: ["5.4", 5, "316L type stainless"],
  E2209: ["5.4", 5, "Duplex stainless"], E309L: ["5.4", 5, "High-alloy stainless for mixing"],
};
const WHY = {
  "1|ER70S-6": "This pipe is chosen for low temperature. ER70S-6 is not normally classified for impact at −46 °C, so the root usually needs a 1% nickel rod.",
  "1|E7018": "E7018 is impact tested at −30 °C. For −46 °C service the WPS usually names E7018-1.",
  "2|E7018": "Both electrodes are F-No. 4, which hides the problem. P11 has chromium and molybdenum for heat, and a mild steel weld would be weak in hot service.",
  "2|ER70S-6": "P11 has chromium and molybdenum for heat. A mild steel root would be weak in hot service.",
  "3|E7018": "Both electrodes are F-No. 4, which hides the problem. P22 needs matching chromium and molybdenum for hot service.",
  "7|ER308L": "The carbon steel dilutes the weld, which leaves too little alloy. ER309L carries extra alloy to allow for the mixing.",
  "7|E308L": "The carbon steel dilutes the weld, which leaves too little alloy. E309L carries extra alloy to allow for the mixing.",
  "7|E7018": "A carbon steel electrode on stainless gives a hard weld that cracks easily.",
  "0|E7018-1": "E7018-1 also meets the E7018 requirements and adds a colder impact test. It is often accepted, but check that the WPS allows it.",
};
$("r-steel").innerHTML = STEELS.map((s, i) => `<option value="${i}">${s[0]}</option>`).join("");
$("r-filler").innerHTML = Object.keys(FILLERS).map(f => `<option>${f}</option>`).join("");
$("r-steel").value = 2;
$("r-filler").value = "E7018";
function check() {
  const i = +$("r-steel").value, [steel, p, tig, stick] = STEELS[i], asked = $("r-filler").value;
  const usual = asked.startsWith("ER") ? tig : stick, ok = asked === usual;
  const maybe = i === 0 && asked === "E7018-1";
  const service = i === 7 ? " For hot or cycling service, the engineer may choose a nickel alloy filler instead." : "";
  $("r-verdict").textContent = ok ? "Agrees with the usual choice" : maybe ? "Probably fine, but confirm" : "Query it before quoting";
  $("r-verdict").className = `verdict ${ok ? "ok" : "query"}`;
  $("r-why").textContent = (ok ? `${asked} is the usual ${asked.startsWith("ER") ? "TIG rod" : "stick electrode"} for this steel. Still confirm the size, certificate and any impact test.`
    : WHY[`${i}|${asked}`] || `${asked} is not the usual match for this steel. The usual ${asked.startsWith("ER") ? "TIG rod" : "stick electrode"} is ${usual}.`) + service;
  const cols = ok ? [asked] : [asked, usual], row = (name, f) => `<tr><td>${name}</td>${cols.map(c => `<td>${f(FILLERS[c])}</td>`).join("")}</tr>`;
  $("r-table").innerHTML = `<thead><tr><th>Steel is P-No. ${p}</th>${cols.map((c, k) => `<th>${c}${ok ? "" : k ? ", usual" : ", in RFQ"}</th>`).join("")}</tr></thead><tbody>` +
    row("Weld metal", f => f[2]) + row("Specification", f => `SFA-${f[0]}`) + row("F-number", f => f[1]) + "</tbody>";
  $("r-ask").hidden = ok;
  $("r-message").textContent = `Your RFQ lists ${asked} for ${steel}. For this steel we would normally expect ${usual}. Could you share the WPS filler page and confirm which class we should quote?`;
}
$("rfq").addEventListener("input", check);
$("r-copy").addEventListener("click", async e => {
  try { await navigator.clipboard.writeText($("r-message").textContent); e.target.textContent = "Copied"; }
  catch { e.target.textContent = "Select the text to copy it"; }
  setTimeout(() => { e.target.textContent = "Copy this message"; }, 2500);
});
check();

// AWS A5.1 limits for E7018-1, with an example batch.
const TESTS = [
  ["Carbon, %", "max", .15, .06], ["Manganese, %", "max", 1.6, 1.4], ["Silicon, %", "max", .75, .4], ["Phosphorus, %", "max", .035, .015], ["Sulfur, %", "max", .035, .008],
  ["Tensile, MPa", "min", 490, 580], ["Yield, MPa", "min", 400, 490], ["Elongation, %", "min", 22, 28], ["Impact at −45 °C, J", "min", 27, 90], ["Hydrogen H4, ml/100 g", "max", 4, 2.8],
];
$("m-rows").innerHTML = TESTS.map(([n, kind, lim, v], i) => `<label>${n}<input id="m-${i}" type="number" min="0" step="any" inputmode="decimal" value="${v}"><span id="m-r${i}"></span></label>`).join("");
function cert() {
  let bad = 0, empty = 0;
  TESTS.forEach(([, kind, lim], i) => {
    const v = parseFloat($(`m-${i}`).value), none = !Number.isFinite(v), ok = !none && (kind === "max" ? v <= lim : v >= lim), out = $(`m-r${i}`);
    if (none) empty++; else if (!ok) bad++;
    out.textContent = `${none ? "Missing" : ok ? "Pass" : "Fail"}, ${kind} ${lim}`;
    out.className = none || !ok ? "fail" : "";
  });
  $("m-say").textContent = bad ? `${bad} ${bad === 1 ? "value is" : "values are"} outside the limits. Do not reserve this batch.`
    : empty ? `${empty} ${empty === 1 ? "value is" : "values are"} missing. Ask the manufacturer before you accept it.` : "Every line passes, so this batch can be reserved for the job.";
}
$("cert").addEventListener("input", cert);
cert();
for (const f of document.querySelectorAll("form")) f.addEventListener("submit", e => e.preventDefault());
