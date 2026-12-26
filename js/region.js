// Simplified map of the Red Sea coast, placed from real latitudes and longitudes.
const at = (lat, lon) => [((lon - 36.7) / 4.2) * 560, ((25.3 - lat) / 5) * 620];
const COAST = [[25.6, 36.7], [25.02, 37.27], [24.5, 37.6], [24.09, 38.05], [23.58, 38.55], [23.1, 38.78], [22.8, 39.0], [22.35, 39.08], [21.9, 38.96], [21.5, 39.14], [21.0, 39.2], [20.6, 39.6], [20.15, 40.25], [19.9, 40.55]];
const TOWNS = [
  { name: "Yanbu", lat: 24.09, lon: 38.06, title: "Refining and petrochemicals", text: "Yanbu Industrial City is built around refineries, petrochemical plants and the contractors who maintain them.", need: "Pipe and vessel fillers in carbon, chrome-moly and stainless steel, with 3.1 certificates, and dependable stock before shutdowns." },
  { name: "Rabigh", lat: 22.8, lon: 39.03, title: "Petrochemicals and power", text: "Rabigh has a large refining and petrochemical complex, with power and water plants nearby.", need: "Fillers for heat-resisting and corrosion-resisting alloys, site welding machines, and quick supply for maintenance teams." },
  { name: "Jeddah", lat: 21.5, lon: 39.17, title: "Fabrication, port and workshops", text: "Jeddah is my base. The city has steel fabricators, workshops and the Red Sea port that serves them.", need: "MIG/MAG and flux-cored setups for production, plasma cutting, and a steady supply of everyday electrodes and wire." },
];
const svg = document.getElementById("map"), out = document.getElementById("town");
const pts = COAST.map(p => at(...p));
let d = `M${pts[0]}`;
for (let i = 1; i < pts.length - 1; i++) d += `Q${pts[i]} ${(pts[i][0] + pts[i + 1][0]) / 2} ${(pts[i][1] + pts[i + 1][1]) / 2}`;
d += `L${pts.at(-1)}`;
svg.innerHTML = `<defs><clipPath id="frame"><path d="M0 0H560V620H0Z"/></clipPath></defs><g clip-path="url(#frame)"><path d="M0 0H560V620H0Z" fill="#2e68b2"/><path d="${d}V640H580V-20H0Z" fill="#edbf5d"/><path d="${d}" fill="none" stroke="#fff" stroke-width="5"/></g>
  <text class="sea" x="52" y="430">Red Sea</text>` + TOWNS.map((t, i) => {
    const [x, y] = at(t.lat, t.lon);
    return `<g class="town" role="button" tabindex="0" aria-label="${t.name}" data-i="${i}"><path d="M${x - 24} ${y - 26}H${x + 150}V${y + 26}H${x - 24}Z" fill="transparent"/><circle cx="${x}" cy="${y}" r="12"/><text x="${x + 26}" y="${y + 8}">${t.name}</text></g>`;
  }).join("");
const marks = [...svg.querySelectorAll(".town")];
function show(i) {
  const t = TOWNS[i];
  marks.forEach((m, k) => m.setAttribute("aria-pressed", k === i));
  out.innerHTML = `<h2>${t.name}</h2><h3 style="margin-top:10px">${t.title}</h3><p>${t.text}</p><p><b>What I would bring there:</b> ${t.need}</p>`;
}
marks.forEach((m, i) => {
  m.addEventListener("click", () => show(i));
  m.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(i); } });
});
show(2);
