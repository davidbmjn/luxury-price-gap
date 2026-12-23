import { decompose } from "./model.js";

const $ = (s) => document.querySelector(s);
const NAMES = { DE: "Germany", FR: "France", UK: "the UK", CH: "Switzerland", US: "the US", JP: "Japan" };
const CUR = { USD: "US dollar", CHF: "Swiss franc", GBP: "Pound", JPY: "Yen" };
const BRAND = { "Louis Vuitton": "--s1", Cartier: "--s2", "Hermès": "--s3" };
const pct = (x, d = 0) => { const v = (Math.abs(x) * 100).toFixed(d); return (+v === 0 ? "" : x > 0 ? "+" : "−") + v + "%"; };
const eur = (x) => (x < 0 ? "−" : "") + "€" + Math.round(Math.abs(x)).toLocaleString("en-US");
const money = (p) => new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency, maximumFractionDigits: 0 }).format(p.price);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const data = await (await fetch("data.json")).json();
const state = { id: "M46975", country: "US", basis: "gapBeforeTax", group: "", share: data.meta.import_share, shifts: {} };
const product = (id) => data.products.find((p) => p.id === id);
const calc = (p, c) => decompose(data, p, c, state.share, state.shifts);

// colour: blue = cheaper, burgundy = dearer, neutral in the middle
function colour(x) {
  const t = Math.min(1, Math.abs(x) / (x < 0 ? 0.3 : 0.6)), a = rgb(css("--mid")), b = rgb(css(x < 0 ? "--down" : "--up"));
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const lum = c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  return { bg: `rgb(${c})`, ink: lum > 0.18 ? "#14191f" : "#fff" };
}

function headline() {
  const bag = decompose(data, product("M46975"), "US").gapBeforeTax, watch = decompose(data, product("310.30.42.50.01.001"), "US").gapBeforeTax;
  $("#headline").textContent = `The same bag costs ${Math.round(bag * 100)}% more in the US than in Germany. The same watch, ${Math.round(watch * 100)}%.`;
  const m = data.meta, d = new Date(m.fx_date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  $("#status").textContent = `First draft: ${m.filled} of ${m.total} prices found, ${m.third_party} of them from third-party sources. Bag: Louis Vuitton Neverfull MM. Watch: Omega Speedmaster. Exchange rates of ${d}.`;
}

function heat() {
  const cs = data.countries;
  $("#heat thead").innerHTML = `<tr><th scope="col"><span class="sr">Product</span></th>${cs.map((c) => `<th scope="col"><abbr title="${NAMES[c]}" style="text-decoration:none">${c}</abbr></th>`).join("")}</tr>`;
  let brand = "", html = "";
  for (const p of data.products.filter((p) => !state.group || p.group === state.group)) {
    if (p.brand !== brand) html += `<tr class="brand"><th colspan="7" scope="colgroup">${(brand = p.brand)}</th></tr>`;
    html += `<tr><th scope="row">${esc(p.name)}</th>`;
    for (const c of cs) {
      const cell = p.prices[c], r = calc(p, c);
      if (!cell) { html += `<td class="none">no data</td>`; continue; }
      if (!r) { html += `<td class="none" title="No German or French price to compare with">no ref.</td>`; continue; }
      if (r.refCountry === c) { html += `<td class="ref" data-tip="${p.id}|${c}">${eur(cell.price)}</td>`; continue; }
      const g = r[state.basis], k = colour(g), on = p.id === state.id && c === state.country;
      html += `<td><button type="button" class="${cell.confidence === "C" ? "c" : ""}" style="background:${k.bg};color:${k.ink}" data-id="${esc(p.id)}" data-c="${c}" data-tip="${esc(p.id)}|${c}" aria-pressed="${on}" aria-label="${esc(p.brand + " " + p.name)}, ${NAMES[c]}: ${pct(g)}">${pct(g)}</button></td>`;
    }
    html += "</tr>";
  }
  $("#heat tbody").innerHTML = html;
  $("#ramp").style.background = `linear-gradient(90deg,${css("--down")},${css("--mid")} 33.3%,${css("--up")})`;
}

function ticket() {
  const p = product(state.id), c = state.country, cell = p.prices[c], r = calc(p, c), cur = cell.currency;
  $("#t-title").textContent = `${p.brand} ${p.name} in ${NAMES[c]}`;
  const rest = r.fRest - 1, g = r.gapBeforeTax, near = Math.abs(g) < 0.005;
  $("#t-sum").textContent = (near ? `Before tax it costs the same as in ${NAMES[r.refCountry]}. ` : `Before tax it costs ${Math.abs(g * 100).toFixed(0)}% ${g > 0 ? "more" : "less"} than in ${NAMES[r.refCountry]}. `) +
    `Adjusted for ${c === "US" ? "tax, exchange rate and duty" : cur === "EUR" ? "tax" : "tax and exchange rate"}, ${Math.abs(rest) < 0.005 ? "the difference disappears" : `it ${!near && rest * g > 0 ? "still " : ""}costs ${Math.abs(rest * 100).toFixed(0)}% ${rest > 0 ? "more" : "less"}`}.`;
  const steps = [["Price in " + NAMES[r.refCountry], r.refPrice, "total"]];
  let run = r.refPrice;
  for (const [label, f] of [["Tax", r.fTax], ["Exchange rate", r.fFx], ...(c === "US" ? [["US duty", r.fDuty]] : []), ["Unexplained", r.fRest]]) { steps.push([label, run * f - run, "step", run]); run *= f; }
  steps.push(["Price in " + NAMES[c], r.price, "total"]);
  let lo = Infinity, hi = 0;
  for (const [, v, t, s] of steps) { const e = t === "total" ? v : s + v; hi = Math.max(hi, e); lo = Math.min(lo, e); }
  const W = Math.max(280, $("#fall").clientWidth), L = 124, R = 62, H = 38, x = (v) => L + (v / hi) * (W - L - R);
  let y = 4, out = "";
  steps.forEach(([label, v, t, s], i) => {
    const a = t === "total" ? 0 : Math.min(s, s + v), b = t === "total" ? v : Math.max(s, s + v), w = Math.max(1.5, x(b) - x(a));
    const fill = t === "total" ? "--total" : v < 0 ? "--down" : "--up", end = t === "total" ? v : s + v;
    out += `<text x="0" y="${y + 18}" font-size="15">${label}</text><rect x="${x(a)}" y="${y + 3}" width="${w}" height="22" fill="var(${fill})"/>` +
      `<text x="${x(b) + 6}" y="${y + 19}" font-size="15" font-weight="${t === "total" ? 600 : 400}">${t === "total" ? eur(v) : (Math.round(v) > 0 ? "+" : "") + eur(v)}</text>`;
    if (i < steps.length - 1) out += `<line x1="${x(end)}" x2="${x(end)}" y1="${y + 25}" y2="${y + H + 3}" stroke="var(--soft)"/>`;
    y += H;
  });
  $("#fall").innerHTML = `<svg viewBox="0 0 ${W} ${y - 6}" role="img" aria-label="${esc(steps.map((s) => s[0] + " " + eur(s[1])).join(", "))}">${out}</svg>`;
  $("#l-share").hidden = c !== "US"; $("#l-shift").hidden = cur === "EUR";
  $("#share").value = state.share * 100; $("#o-share").textContent = Math.round(state.share * 100) + "%";
  const sh = state.shifts[cur] || 0;
  $("#cur-name").textContent = CUR[cur] || ""; $("#shift").value = Math.round(sh * 100); $("#o-shift").textContent = sh ? pct(sh) : "today's rate";
  $("#reset").hidden = state.share === data.meta.import_share && !Object.values(state.shifts).some(Boolean);
  document.querySelector(".sliders").hidden = cur === "EUR";
  $("#t-src").innerHTML = `List price ${money(cell)}. <a href="${esc(cell.url)}" rel="nofollow noopener" target="_blank">${{ brand: "Brand website", authorised_retailer: "Retailer", press: "Price guide or press" }[cell.source]}</a>${cell.date ? ", " + cell.date : ""}. ${cell.confidence === "C" ? "Third-party price, treat with care." : ""}`;
}

function time() {
  const box = $("#time"), W = Math.max(320, box.clientWidth), small = W < 620, L = 40, R = small ? 12 : 150, H1 = 190, G = 54, H2 = 150;
  const t0 = Date.parse("2025-01-01"), t1 = Date.parse(data.meta.fx_date) + 864e5 * 10, day = (s) => Date.parse(s.length === 7 ? s + "-01" : s);
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), y1 = (v) => 30 + H1 - (v / 45) * H1, top2 = 30 + H1 + G, y2 = (v) => top2 + H2 - (v / 10) * H2;
  let s = `<text x="0" y="12" font-size="15" font-weight="600">Total US duty, % of customs value</text>`;
  for (const v of [0, 20, 40]) s += `<line x1="${L}" x2="${W - R}" y1="${y1(v)}" y2="${y1(v)}" stroke="var(--line)"/><text class="soft" x="${L - 8}" y="${y1(v) + 5}" text-anchor="end" font-size="13">${v}</text>`;
  const ends = { CH: ["Swiss watches", "--ink", ""], EU: ["EU handbags", "--soft", "5 4"] };
  for (const o of ["CH", "EU"]) {
    const st = data.duty_steps.filter((d) => d.origin === o).sort((a, b) => a.start.localeCompare(b.start));
    let d = "", last; st.forEach((q, i) => { const a = x(day(q.start)), b = x(q.end ? day(st[i + 1].start) : t1 - 864e5 * 10); d += `${i ? "L" : "M"}${a} ${y1(q.total)}L${b} ${y1(q.total)}`; last = [b, y1(q.total)]; });
    s += `<path d="${d}" fill="none" stroke="var(${ends[o][1]})" stroke-width="2" stroke-dasharray="${ends[o][2]}"/>`;
    if (!small) s += `<text x="${last[0] + 8}" y="${last[1] + (o === "CH" ? 0 : 13)}" font-size="14">${ends[o][0]}</text>`;
  }
  if (small) s += `<g font-size="13"><line x1="${L}" x2="${L + 22}" y1="26" y2="26" stroke="var(--ink)" stroke-width="2"/><text x="${L + 28}" y="30">Swiss watches</text><line x1="${L + 130}" x2="${L + 152}" y1="26" y2="26" stroke="var(--soft)" stroke-width="2" stroke-dasharray="5 4"/><text x="${L + 158}" y="30">EU handbags</text></g>`;
  s += `<text x="0" y="${top2 - 20}" font-size="15" font-weight="600">Documented US price increases, %</text>`;
  for (const v of [0, 5, 10]) s += `<line x1="${L}" x2="${W - R}" y1="${y2(v)}" y2="${y2(v)}" stroke="var(--line)"/><text class="soft" x="${L - 8}" y="${y2(v) + 5}" text-anchor="end" font-size="13">${v}</text>`;
  const seen = {};
  data.us_changes.forEach((c) => {
    const v = (c.to / c.from - 1) * 100, off = c.brand === "Cartier" ? -4 : c.date.startsWith("2026-05") ? 5 : 0, px = x(day(c.date)) + off, k = c.brand + c.date.slice(0, 7);
    s += `<line x1="${px}" x2="${px}" y1="${y2(0)}" y2="${y2(v)}" stroke="var(${BRAND[c.brand]})" stroke-width="2"/>`;
    seen[k] = seen[k] || { px, v: 0, brand: c.brand }; seen[k].v = Math.max(seen[k].v, v);
  });
  data.us_changes.forEach((c) => {
    const v = (c.to / c.from - 1) * 100, off = c.brand === "Cartier" ? -4 : c.date.startsWith("2026-05") ? 5 : 0;
    s += `<circle cx="${x(day(c.date)) + off}" cy="${y2(v)}" r="5" fill="var(${BRAND[c.brand]})" stroke="var(--bg)" stroke-width="1.5" tabindex="0" role="img" data-text="${esc(`${c.brand} ${c.name}\n$${c.from.toLocaleString("en-US")} to $${c.to.toLocaleString("en-US")} (${pct(v / 100, 1)})\n${c.date}`)}" aria-label="${esc(`${c.brand} ${c.name}, ${c.date}, ${pct(v / 100, 1)}`)}"/>`;
  });
  for (const q of Object.values(seen)) { const left = q.brand === "Cartier" || (small && q.px < W * 0.6); s += `<text x="${q.px + (left ? -10 : 10)}" y="${y2(q.v) + (left ? 5 : -4)}" text-anchor="${left ? "end" : "start"}" font-size="14">${q.brand}</text>`; }
  for (const d of small ? ["2025-01", "2025-10", "2026-07"] : ["2025-01", "2025-04", "2025-07", "2025-10", "2026-01", "2026-04", "2026-07", "2026-10"]) s += `<text class="soft" x="${x(day(d))}" y="${top2 + H2 + 22}" font-size="13" text-anchor="${d === "2025-01" ? "start" : "middle"}">${new Date(day(d)).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}</text>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${top2 + H2 + 28}" role="group" aria-label="US duties and documented US price increases since January 2025">${s}</svg>`;
}

function changes() {
  $("#changes").innerHTML = `<thead><tr><th>Date</th><th>Product</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>` +
    [...data.us_changes].sort((a, b) => a.date.localeCompare(b.date)).map((c) => `<tr><td>${c.date}</td><td>${esc(c.brand + " " + c.name)}</td><td>$${c.from.toLocaleString("en-US")}</td><td>$${c.to.toLocaleString("en-US")}</td><td><a href="${esc(c.url)}" rel="nofollow noopener" target="_blank">${pct(c.to / c.from - 1, 1)}</a></td></tr>`).join("") + "</tbody>";
}

const tip = $("#tip");
function showTip(el) {
  let text = el.dataset.text;
  if (el.dataset.tip) {
    const [id, c] = el.dataset.tip.split("|"), p = product(id), q = p.prices[c], r = calc(p, c);
    text = `${p.brand} ${p.name}, ${NAMES[c]}\nList price ${money(q)}${q.currency === "EUR" ? "" : ` = ${eur(r.price)}`}` + (r.refCountry === c ? "\nReference price" : `\nBefore tax ${pct(r.gapBeforeTax)}, shelf price ${pct(r.gapShelf)}`);
  }
  tip.textContent = text; tip.hidden = false;
  const b = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, b.left + b.width / 2 - t.width / 2)) + "px";
  tip.style.top = (b.top > t.height + 12 ? b.top - t.height - 8 : b.bottom + 8) + "px";
}
const target = (e) => e.target.closest?.("[data-tip],[data-text]");
addEventListener("pointerover", (e) => { const el = target(e); el && e.pointerType !== "touch" ? showTip(el) : (tip.hidden = true); });
addEventListener("focusin", (e) => { const el = target(e); el?.matches(":focus-visible") ? showTip(el) : (tip.hidden = true); });
addEventListener("focusout", () => (tip.hidden = true));
addEventListener("scroll", () => (tip.hidden = true), { passive: true });
addEventListener("keydown", (e) => e.key === "Escape" && (tip.hidden = true));

$("#heat").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  state.id = b.dataset.id; state.country = b.dataset.c; draw();
  document.querySelector('#heat [aria-pressed="true"]')?.focus({ preventScroll: true });
  if (matchMedia("(max-width:60rem)").matches) $("#ticket").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
});
document.querySelectorAll("[name=basis]").forEach((i) => i.addEventListener("change", () => { state.basis = i.value; heat(); }));
$("#group").innerHTML += [...new Set(data.products.map((p) => p.group))].map((g) => `<option>${esc(g)}</option>`).join("");
$("#group").addEventListener("change", (e) => {
  state.group = e.target.value;
  if (state.group && product(state.id).group !== state.group) { const p = data.products.find((p) => p.group === state.group && p.prices.US); state.id = p.id; state.country = "US"; }
  draw();
});
$("#share").addEventListener("input", (e) => { state.share = e.target.value / 100; draw(); });
$("#shift").addEventListener("input", (e) => { state.shifts[product(state.id).prices[state.country].currency] = e.target.value / 100; draw(); });
$("#reset").addEventListener("click", () => { state.share = data.meta.import_share; state.shifts = {}; draw(); });

$("#heat").insertAdjacentHTML("afterbegin", `<caption class="sr">Price gap by product and country</caption><colgroup><col class="n">${"<col>".repeat(6)}</colgroup>`);
const draw = () => { heat(); ticket(); };
headline(); draw(); time(); changes();
let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; time(); ticket(); } });
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", draw);
