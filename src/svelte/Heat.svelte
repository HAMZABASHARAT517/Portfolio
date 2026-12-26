<script>
  // Thermal efficiency factors from EN 1011-1.
  const PROCESSES = [
    { name: "Stick (MMA)", k: 0.8, v: 24, i: 130, s: 180 },
    { name: "TIG", k: 0.6, v: 13, i: 140, s: 90 },
    { name: "MIG/MAG", k: 0.8, v: 26, i: 220, s: 320 },
    { name: "Flux-cored", k: 0.8, v: 27, i: 220, s: 300 },
    { name: "Submerged arc", k: 1.0, v: 31, i: 550, s: 480 },
  ];
  let pick = $state(0);
  let volts = $state(24), amps = $state(130), speed = $state(180), limit = $state(2);
  let p = $derived(PROCESSES[pick]);
  let ok = $derived(volts > 0 && amps > 0 && speed > 0);
  let energy = $derived(ok ? (volts * amps * 60) / (speed * 1000) : 0);
  let heat = $derived(energy * p.k);
  let scale = $derived(Math.max(limit || 0, heat, 1) * 1.15);
  let over = $derived(limit > 0 && heat > limit);
  let slowest = $derived(limit > 0 && ok ? Math.ceil((p.k * volts * amps * 60) / (limit * 1000)) : 0);

  function choose() { volts = p.v; amps = p.i; speed = p.s; }
</script>

<div class="tool">
  <div class="fields">
    <label class="full">Process
      <select id="h-process" bind:value={pick} onchange={choose}>
        {#each PROCESSES as q, n}<option value={n}>{q.name}, efficiency {q.k.toFixed(1)}</option>{/each}
      </select>
    </label>
    <label>Arc voltage, V<input id="h-volts" type="number" min="1" max="60" step="0.5" inputmode="decimal" bind:value={volts}></label>
    <label>Current, A<input id="h-amps" type="number" min="1" max="1500" inputmode="decimal" bind:value={amps}></label>
    <label>Travel speed, mm/min<input id="h-speed" type="number" min="1" max="3000" inputmode="decimal" bind:value={speed}></label>
    <label>Limit in your WPS, kJ/mm<input id="h-limit" type="number" min="0" max="10" step="0.1" inputmode="decimal" bind:value={limit}></label>
  </div>
  <div aria-live="polite">
    <p class="figure">{heat.toFixed(2)} kJ/mm</p>
    <p style="margin-top:4px">heat input, from {energy.toFixed(2)} kJ/mm of arc energy</p>
    <svg class="gauge" viewBox="0 0 600 84" role="img" aria-label="Heat input {heat.toFixed(2)} against a limit of {limit || 0} kilojoules per millimetre">
      <rect class="track" x="0" y="34" width="600" height="30" />
      <rect class={over ? "fill over" : "fill"} x="0" y="34" width={(heat / scale) * 600} height="30" />
      {#if limit > 0}
        <path d="M{(limit / scale) * 600} 24V74" />
        <text x={(limit / scale) * 600} y="16" text-anchor={limit / scale > 0.8 ? "end" : "middle"}>WPS limit {limit}</text>
      {/if}
    </svg>
    {#if !ok}<p>Enter a voltage, current and travel speed above zero.</p>
    {:else if over}<p><b>Over the limit.</b> At this voltage and current, travel at {slowest} mm/min or faster.</p>
    {:else if limit > 0}<p><b>Within the limit.</b> It is reached if travel slows to {slowest} mm/min.</p>{/if}
  </div>
</div>
