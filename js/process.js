// Cross-sections of the welding and cutting processes, drawn as SVG.
const S = 'stroke="#fff" stroke-width="2.5" stroke-linejoin="round"';
const PLATES = `<path d="M20 300H300V372H20Z" fill="#8d95b8" ${S}/><path d="M300 300H640V372H300Z" fill="#7c84aa" ${S}/>`;
const pool = `<path d="M150 300Q225 268 300 300Q285 344 262 342Q200 346 150 300Z" fill="#edbf5d" ${S}/><path d="M60 300Q112 274 176 300Q150 334 60 326Z" fill="#a9c8e4" ${S}/>`;
const arc = (x, y) => `<path d="M${x - 7} ${y}L${x - 24} 288H${x + 24}L${x + 7} ${y}Z" fill="#fff"/>`;
const gas = c => `<path d="M${c - 46} 206Q${c - 92} 262 ${c - 104} 296H${c + 104}Q${c + 92} 262 ${c + 46} 206Z" fill="#a9c8e4" opacity=".34"/>`;
const nozzle = (c, fill = "#d6d9dc") => `<path d="M${c - 34} 40H${c + 34}V120L${c + 48} 206H${c + 30}V120H${c - 30}V206H${c - 48}L${c - 34} 120Z" fill="${fill}" ${S}/>`;
// Labels sit in a column on the right; a line joins each one to its part.
const label = (n, text, x, y) => `<path d="M430 ${n}H416L${x} ${y}" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="4" fill="#fff"/><text x="438" y="${n + 6}">${text}</text>`;
const c = 262;
const PROCESSES = [
  { name: "Stick (MMA)", how: "The flux coating burns to make a gas shield and leaves slag over the weld.",
    good: "Site work, repairs, pipe and structures. No gas bottle needed, and it copes with wind.", watch: "Slower: electrodes must be changed and slag chipped. Low-hydrogen types must be kept dry.", ask: "Classification, diameter and kilograms",
    art: gas(c) + `<path d="M${c - 20} 30H${c + 20}V226H${c - 20}Z" fill="#6d2f6b" ${S}/><path d="M${c - 9} 14H${c + 9}V236H${c - 9}Z" fill="#d6d9dc" ${S}/>` + arc(c, 236) + PLATES + pool + `<path d="M56 296Q112 262 180 292Q118 278 60 304Z" fill="#6d2f6b" ${S}/>` +
      label(60, "Core wire", c + 2, 60) + label(120, "Flux coating", c + 15, 130) + label(190, "Gas from the flux", c + 52, 246) + label(250, "Slag", 128, 280) + label(334, "Weld metal", 110, 312) },
  { name: "TIG", how: "A tungsten electrode makes the arc without melting. The filler rod is added by hand, under argon.",
    good: "Pipe roots, thin sheet, stainless and nickel alloys, where the weld must be clean.", watch: "Slowest process and needs a skilled welder. Wind blows the gas away.", ask: "Rod classification, diameter, and tungsten type",
    art: gas(c) + nozzle(c) + `<path d="M${c - 8} 20H${c + 8}V214L${c} 240L${c - 8} 214Z" fill="#1b2250" ${S}/>` + arc(c, 240) + `<path d="M392 226L402 238L306 296L298 288Z" fill="#edbf5d" ${S}/>` + PLATES + pool +
      label(60, "Tungsten electrode", c + 3, 60) + label(120, "Gas nozzle", c + 38, 150) + label(180, "Argon shield", c + 58, 252) + label(236, "Filler rod", 372, 250) + label(334, "Weld pool", 236, 316) },
  { name: "MIG/MAG", how: "A solid wire feeds through the gun and melts into the joint under shielding gas.",
    good: "Workshop fabrication of carbon, stainless and aluminium. Fast, with no slag.", watch: "Needs still air and clean plate. Wrong settings can cause lack of fusion.", ask: "Wire classification, diameter, spool size and gas",
    art: gas(c) + nozzle(c) + `<path d="M${c - 17} 70H${c + 17}V178H${c - 17}Z" fill="#b9793f" ${S}/><path d="M${c - 6} 14H${c + 6}V238H${c - 6}Z" fill="#edbf5d" ${S}/>` + arc(c, 238) + PLATES + pool +
      label(44, "Solid wire", c + 1, 40) + label(104, "Contact tip", c + 12, 110) + label(160, "Gas nozzle", c + 40, 170) + label(220, "Shielding gas", c + 60, 254) + label(334, "Weld pool", 236, 316) },
  { name: "Flux-cored", how: "The wire is a tube filled with flux. It makes slag, and some types make their own gas too.",
    good: "Heavy fabrication and all-position work. High output, and self-shielded types work outdoors.", watch: "Makes slag and more fume than solid wire, so plan for ventilation.", ask: "Classification, diameter, and gas-shielded or self-shielded",
    art: gas(c) + nozzle(c) + `<path d="M${c - 10} 14H${c + 10}V238H${c - 10}Z" fill="#d6d9dc" ${S}/><path d="M${c - 4} 14H${c + 4}V238H${c - 4}Z" fill="#6d2f6b"/>` + arc(c, 238) + PLATES + pool + `<path d="M56 296Q112 262 180 292Q118 278 60 304Z" fill="#6d2f6b" ${S}/>` +
      label(44, "Tubular wire", c + 8, 34) + label(104, "Flux inside", c + 1, 90) + label(160, "Gas nozzle", c + 40, 170) + label(220, "Shielding gas", c + 60, 254) + label(280, "Slag", 128, 280) },
  { name: "Submerged arc", how: "The arc burns out of sight under a blanket of loose flux, fed ahead of the wire.",
    good: "Long straight seams in thick plate: tanks, vessels, beams and pipe mills.", watch: "Flat and horizontal positions only. Wire and flux must be chosen as a pair.", ask: "Wire and flux together, wire diameter, and plate thickness",
    art: `<path d="M44 300Q60 232 150 226H372Q440 236 470 300Z" fill="#b9793f" ${S}/><path d="M${c - 9} 14H${c + 9}V262H${c - 9}Z" fill="#edbf5d" ${S}/><path d="M${c - 24} 30H${c + 24}V136H${c - 24}Z" fill="#d6d9dc" ${S}/><path d="M${c - 9} 14H${c + 9}V30H${c - 9}Z" fill="#edbf5d" ${S}/><path d="M352 90H398L376 178V240H362V178Z" fill="#8d95b8" ${S}/>` + arc(c, 262) + PLATES + pool +
      label(44, "Wire", c + 3, 22) + label(104, "Flux feed", 386, 112) + label(180, "Contact tube", c + 20, 120) + label(240, "Flux blanket", 400, 262) + label(334, "Weld pool", 236, 316) },
  { name: "Plasma cutting", how: "Gas forced through a small nozzle becomes a plasma jet that melts the metal and blows it out.",
    good: "Fast cuts in any metal that conducts electricity, including stainless and aluminium.", watch: "Needs clean, dry air. Nozzles and electrodes wear, so keep spares.", ask: "Material, clean-cut thickness, and hand or machine torch",
    art: `<path d="M20 300H250V372H20Z" fill="#8d95b8" ${S}/><path d="M274 300H640V372H274Z" fill="#7c84aa" ${S}/><path d="M${c - 38} 30H${c + 38}V160L${c + 13} 226H${c - 13}L${c - 38} 160Z" fill="#d6d9dc" ${S}/><path d="M${c - 22} 30H${c + 22}V150L${c + 5} 214H${c - 5}L${c - 22} 150Z" fill="#a9c8e4"/><path d="M${c - 11} 20H${c + 11}V172H${c - 11}Z" fill="#b9793f" ${S}/><path d="M${c - 6} 214H${c + 6}L${c + 10} 404H${c - 10}Z" fill="#fff"/><path d="M${c - 8} 384L${c - 30} 420M${c} 392V426M${c + 8} 384L${c + 30} 420" stroke="#edbf5d" stroke-width="4" stroke-linecap="round"/>` +
      label(60, "Electrode", c + 6, 60) + label(120, "Compressed gas", c + 17, 130) + label(190, "Nozzle", c + 26, 188) + label(250, "Plasma jet", c + 3, 262) + label(408, "Molten metal", c + 24, 410) },
];
const tabs = document.getElementById("tabs"), panel = document.getElementById("process");
function show(i, focus) {
  const p = PROCESSES[i];
  [...tabs.children].forEach((b, k) => { b.setAttribute("aria-selected", k === i); b.tabIndex = k === i ? 0 : -1; });
  if (focus) tabs.children[i].focus();
  panel.setAttribute("aria-labelledby", `p-${i}`);
  panel.innerHTML = `<svg viewBox="0 0 660 430" role="img" aria-label="Cross-section: ${p.name}">${p.art}</svg>
    <dl style="margin:0"><dt>How it works</dt><dd>${p.how}</dd><dt>Good for</dt><dd>${p.good}</dd><dt>Watch for</dt><dd>${p.watch}</dd><dt>Tell me when you order</dt><dd>${p.ask}</dd></dl>`;
}
tabs.innerHTML = PROCESSES.map((p, i) => `<button role="tab" id="p-${i}">${p.name}</button>`).join("");
[...tabs.children].forEach((b, i) => b.addEventListener("click", () => show(i)));
tabs.addEventListener("keydown", e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); show(([...tabs.children].indexOf(document.activeElement) + d + PROCESSES.length) % PROCESSES.length, true); }
});
show(0);
