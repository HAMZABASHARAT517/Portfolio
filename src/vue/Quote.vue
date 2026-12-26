<script setup>
import { computed, reactive, ref, watch } from "vue";

const TO = "ch7777467@gmail.com", KEY = "enquiry-draft";
const TYPES = ["Stick electrode", "TIG rod", "Solid wire", "Flux-cored wire", "Welding machine", "Plasma cutting", "Spare part or other"];
const SERVICES = ["", "Normal", "Low temperature", "High temperature", "Sour service"];
const UNITS = ["kg", "pcs", "boxes", "sets"];
const HINTS = {
  "Stick electrode": "E7018, 3.2 mm", "TIG rod": "ER316L, 2.4 mm", "Solid wire": "ER70S-6, 1.2 mm",
  "Flux-cored wire": "E71T-1C, 1.2 mm", "Welding machine": "MIG, 400 A, 3-phase, with wire feeder",
  "Plasma cutting": "Clean cut on 25 mm carbon steel", "Spare part or other": "Part number or description",
};
let id = 0;
const line = (over = {}) => ({ id: ++id, type: "Stick electrode", spec: "", qty: 100, unit: "kg", mtc: false, ...over });
const form = reactive({ company: "", person: "", city: "Jeddah", needed: "", wps: "", steel: "", service: "", impact: "", notes: "", lines: [line()] });
const status = ref("");

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved?.lines?.length) Object.assign(form, saved, { lines: saved.lines.map(l => line({ ...l, id: ++id })) });
} catch { /* a private window has no storage */ }
watch(form, v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* same */ } }, { deep: true });

const job = computed(() => {
  const rows = [["WPS", form.wps], ["Steel and thickness", form.steel], ["Service", form.service], ["Impact test", form.impact]]
    .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  return rows.length ? ["", ...rows] : [];
});
const text = computed(() => [
  `Enquiry from ${form.company || "(company)"}${form.person ? `, ${form.person}` : ""}`,
  `Deliver to: ${form.city || "(city)"}${form.needed ? `, needed by ${form.needed}` : ""}`,
  "",
  ...form.lines.map((l, i) =>
    `${i + 1}. ${l.type}: ${l.spec || "(specification)"}, ${l.qty || "?"} ${l.unit}${l.mtc ? ", with EN 10204 3.1 certificate, chemistry and mechanical" : ""}`),
  ...job.value,
  ...(form.notes ? ["", form.notes] : []),
].join("\n"));

function changeType(l) {
  l.unit = /machine|Plasma|Spare/.test(l.type) ? "pcs" : "kg";
  if (l.unit === "pcs" && l.qty === 100) l.qty = 1;
}
function mail() {
  const missing = form.lines.findIndex(l => !l.spec.trim());
  if (missing >= 0) { status.value = `Item ${missing + 1} needs a specification.`; return; }
  const subject = `Welding enquiry${form.company ? ` from ${form.company}` : ""}`;
  location.href = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.value)}`;
  status.value = `Your email app should open with this enquiry. If it does not, copy it and send it to ${TO}.`;
}
async function copy() {
  try { await navigator.clipboard.writeText(text.value); status.value = "Copied. Paste it into an email or a chat."; }
  catch { status.value = "Copying is blocked here. Select the text of the enquiry instead."; }
}
function clear() {
  Object.assign(form, { company: "", person: "", city: "Jeddah", needed: "", wps: "", steel: "", service: "", impact: "", notes: "", lines: [line()] });
  status.value = "Cleared.";
}
</script>

<template>
  <div class="tool">
    <form @submit.prevent="mail">
      <div class="fields">
        <label>Company<input id="q-company" v-model="form.company" autocomplete="organization"></label>
        <label>Your name<input id="q-person" v-model="form.person" autocomplete="name"></label>
        <label>Deliver to<input id="q-city" v-model="form.city" list="cities"></label>
        <datalist id="cities"><option>Jeddah</option><option>Rabigh</option><option>Yanbu</option><option>Riyadh</option></datalist>
        <label>Needed by<input id="q-needed" v-model="form.needed" type="date"></label>
      </div>
      <fieldset v-for="(l, i) in form.lines" :key="l.id" class="item">
        <legend>Item {{ i + 1 }}</legend>
        <div class="fields">
          <label class="full">Product<select :id="`q-type-${l.id}`" v-model="l.type" @change="changeType(l)"><option v-for="t in TYPES" :key="t">{{ t }}</option></select></label>
          <label class="full">Specification and size<input :id="`q-spec-${l.id}`" v-model="l.spec" :placeholder="HINTS[l.type]"></label>
          <label>Quantity<input :id="`q-qty-${l.id}`" v-model.number="l.qty" type="number" min="1" inputmode="numeric"></label>
          <label>Unit<select :id="`q-unit-${l.id}`" v-model="l.unit"><option v-for="u in UNITS" :key="u">{{ u }}</option></select></label>
          <label class="full check"><input :id="`q-mtc-${l.id}`" v-model="l.mtc" type="checkbox"> I need a 3.1 certificate, chemistry and mechanical</label>
        </div>
        <button v-if="form.lines.length > 1" type="button" class="link" @click="form.lines.splice(i, 1)">Remove item {{ i + 1 }}</button>
      </fieldset>
      <button type="button" class="button quiet" @click="form.lines.push(line())">Add another item</button>
      <fieldset class="item">
        <legend>About the job, if you know it</legend>
        <div class="fields">
          <label>WPS number<input id="q-wps" v-model="form.wps"></label>
          <label>Steel and thickness<input id="q-steel" v-model="form.steel" placeholder="A333 Gr 6, 12.7 mm"></label>
          <label>Service<select id="q-service" v-model="form.service"><option v-for="s in SERVICES" :key="s" :value="s">{{ s || "Not sure" }}</option></select></label>
          <label>Impact test<input id="q-impact" v-model="form.impact" placeholder="27 J at −46 °C"></label>
        </div>
      </fieldset>
      <label style="margin-top:24px">Anything else<textarea id="q-notes" v-model="form.notes" rows="3" placeholder="Welding position, heat treatment, approved brands, project standard"></textarea></label>
    </form>
    <aside class="sheet">
      <h2>Your enquiry</h2>
      <pre>{{ text }}</pre>
      <div class="actions">
        <button type="button" class="button" @click="mail">Open in my email app</button>
        <button type="button" class="link" @click="copy">Copy it</button>
        <button type="button" class="link" @click="clear">Clear</button>
      </div>
      <p role="status">{{ status || "You press send in your own email app. This page sends nothing by itself." }}</p>
    </aside>
  </div>
</template>
