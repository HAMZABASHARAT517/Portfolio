// Product list: search, filter by size, and add items to the enquiry form.
const box = document.getElementById("list"), $ = s => box.querySelector(s);
const fixed = box.dataset.group, names = JSON.parse(box.dataset.names), slugs = fixed ? [fixed] : Object.keys(names);
const KEY = "enquiry-draft", PAGE = 10;
let items = [], shown = PAGE, group = fixed || "", ready = 0;

const clean = s => s.toLowerCase().replace(/,(?=\d)/g, ".").replace(/\s+/g, " ");
const sizeOf = d => { const m = clean(d).match(/(?:^|[ x])(\d{1,2}\.\d{1,2})(?= ?(?:mm|x))/); return m && +m[1] >= .6 && +m[1] <= 8 ? (+m[1]).toFixed(1) : ""; };
const sized = /electrodes|wires/.test(fixed || "");

box.innerHTML = `<div class="filters"><label class="grow">Search by name, size or item number<input id="q" type="search" placeholder="${box.dataset.hint}" autocomplete="off"></label>
  ${fixed ? "" : `<label>Product type<select id="g"><option value="">All types</option>${slugs.map(s => `<option value="${s}">${names[s]}</option>`).join("")}</select></label>`}
  ${sized ? `<label>Diameter<select id="d"><option value="">Any size</option></select></label>` : ""}</div>
  <p class="note" id="count" role="status">Loading the list</p>
  <div class="scroll"><table class="lined items"><thead><tr><th>Product</th><th>Item number</th><th>${fixed ? "Sold by" : "Type"}</th><th><span class="vh">Add</span></th></tr></thead><tbody></tbody></table></div>
  <button type="button" class="button quiet" id="more" hidden>Show more</button>
  <div class="basket" id="basket" hidden><span></span><a class="button" href="quote.html">Open my enquiry</a></div>`;

function draft() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
const full = d => (d.lines || []).filter(l => l.spec?.trim());
function basket() {
  const n = full(draft()).length;
  $("#basket").hidden = !n;
  $("#basket span").textContent = `${n} ${n === 1 ? "item" : "items"} in your enquiry`;
}
const KIND = { electrodes: "Stick electrode", "cored-wires": "Flux-cored wire", "welding-machines": "Welding machine", "plasma-cutting": "Plasma cutting" };
function add([code, name, unit, slug], button) {
  const d = draft(), lines = full(d), spec = `ESAB ${name}, item ${code}`;
  if (!lines.some(l => l.spec === spec)) {
    const type = slug === "wires-and-rods" ? (/tigrod|x ?1000|x914/i.test(name) ? "TIG rod" : "Solid wire") : KIND[slug] || "Spare part or other";
    lines.push({ type, spec, qty: unit === "kg" ? 100 : 1, unit: unit === "kg" ? "kg" : "pcs", mtc: false });
  }
  try { localStorage.setItem(KEY, JSON.stringify({ ...d, lines })); button.textContent = "Added"; }
  catch { button.textContent = "Blocked by browser"; }
  basket();
}

function find() {
  const text = clean($("#q").value), words = text.trim().split(" ").filter(Boolean), size = sized ? $("#d").value : "";
  // A space after the last word means that whole word: "laf " finds LAF, not "laflamme".
  if (words.length && text.endsWith(" ")) words.push(`${words.pop()} `);
  const hits = items.filter(i => (!group || i[3] === group) && (!size || i[5] === size) && words.every(w => i[4].includes(w)));
  // Products named after the search come before parts that only mention it.
  const first = i => i[4].startsWith(words[0]);
  return words.length ? [...hits.filter(first), ...hits.filter(i => !first(i))] : hits;
}
function draw() {
  // The page lists ten items. The rest are found by searching.
  const searching = $("#q").value.trim() || (sized && $("#d").value) || (!fixed && group);
  const hits = find(), body = $("tbody");
  body.replaceChildren(...hits.slice(0, shown).map(i => {
    const tr = document.createElement("tr");
    for (const [k, text] of [i[1], i[0], fixed ? i[2] : names[i[3]]].entries()) {
      const td = document.createElement("td");
      td.textContent = text;
      if (k === 1) td.className = "code";
      tr.append(td);
    }
    const td = document.createElement("td"), b = document.createElement("button");
    b.type = "button"; b.className = "link"; b.textContent = "Add"; b.setAttribute("aria-label", `Add ${i[1]} to my enquiry`);
    b.addEventListener("click", () => add(i, b));
    td.append(b); tr.append(td);
    return tr;
  }));
  $("#count").textContent = ready < slugs.length ? "Loading the list" : hits.length
    ? searching ? `${hits.length.toLocaleString("en-US")} ${hits.length === 1 ? "item" : "items"} found${hits.length > shown ? `, showing the first ${shown}` : ""}`
      : `Showing ${Math.min(shown, hits.length)} of ${hits.length.toLocaleString("en-US")} items. Search to find any of the others.`
    : "Nothing matches. Try fewer words, or the item number on the old part.";
  $("#more").hidden = !searching || hits.length <= shown;
}
const reset = () => { shown = PAGE; draw(); };
let timer;
$("#q").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(reset, 120); });
$("#g")?.addEventListener("change", e => { group = e.target.value; reset(); });
$("#d")?.addEventListener("change", reset);
$("#more").addEventListener("click", () => { shown += 10; draw(); });
document.querySelectorAll("[data-find]").forEach(b => b.addEventListener("click", () => {
  $("#q").value = b.dataset.find;
  if ($("#d")) $("#d").value = "";
  reset();
  document.getElementById("items").scrollIntoView();
}));
basket();
Promise.all(slugs.map(async s => {
  const rows = await (await fetch(`data/catalogue/${s}.json?v=${box.dataset.v}`)).json();
  // Keep a space at the end, so a search such as "laf " can match a whole word.
  items.push(...rows.map(r => [...r.slice(0, 3), s, `${clean(r[1])} ${r[0].toLowerCase()} `, sizeOf(r[1])]));
  ready++;
})).then(() => {
  // Show the main ranges first, in the order they appear on the page.
  const ranges = [...document.querySelectorAll("[data-find]")].map(b => b.dataset.find.trim().split(" "));
  const rank = i => { const n = ranges.findIndex(r => r.every(w => i[4].includes(w))); return n < 0 ? 200 : i[4].startsWith(ranges[n][0]) ? n : 100 + n; };
  if (fixed) items = items.map(i => [rank(i), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  else items.sort((a, b) => slugs.indexOf(a[3]) - slugs.indexOf(b[3]));
  if (sized) $("#d").append(...[...new Set(items.map(i => i[5]))].filter(Boolean).sort((a, b) => a - b).map(s => new Option(`${s} mm`, s)));
  draw();
}).catch(() => { $("#count").textContent = "The list did not load. Reload the page to try again."; });
