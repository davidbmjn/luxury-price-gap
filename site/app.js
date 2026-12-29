import { decompose } from "./model.js";

const $ = (s) => document.querySelector(s);
const NAMES = { DE: "Germany", FR: "France", UK: "the UK", CH: "Switzerland", US: "the US", JP: "Japan" };
const CUR = { USD: "US dollar", CHF: "Swiss franc", GBP: "Pound", JPY: "Yen" };
const pct = (x, d = 0) => { const v = (Math.abs(x) * 100).toFixed(d); return (+v === 0 ? "" : x > 0 ? "+" : "−") + v + "%"; };
const eur = (x) => (x < 0 ? "−" : "") + "€" + Math.round(Math.abs(x)).toLocaleString("en-US");
const money = (p) => new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency, maximumFractionDigits: 0 }).format(p.price);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const data = await (await fetch("data.json")).json();
const state = { id: "191.032", country: "US", basis: "gapBeforeTax", open: "A. Lange & Söhne", prices: false, share: data.meta.import_share, shifts: {} };
const product = (id) => data.products.find((p) => p.id === id);
const calc = (p, c) => decompose(data, p, c, state.share, state.shifts);
const net = () => state.basis === "gapBeforeTax";
const taxOf = (c) => 1 + data.vat[c] / 100;
const shown = (r, c) => (net() ? r.price / taxOf(c) : r.price);   // price in euros as displayed

// colour: blue = cheaper, burgundy = dearer, neutral in the middle
function colour(x) {
  const t = Math.min(1, Math.abs(x) / (x < 0 ? 0.3 : 0.6)), a = rgb(css("--mid")), b = rgb(css(x < 0 ? "--down" : "--up"));
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const lum = c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  return { bg: `rgb(${c})`, ink: lum > 0.18 ? "#14191f" : "#fff" };
}

const median = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const usGaps = (share, shifts) => data.products.map((p) => ({ p, r: decompose(data, p, "US", share, shifts) })).filter((x) => x.r);

function headline() {
  const g = usGaps(), gap = median(g.map((x) => x.r.gapBeforeTax)), rest = median(g.map((x) => x.r.fRest - 1));
  const noDuty = median(usGaps(0).map((x) => x.r.fRest - 1)), brands = new Set(data.products.map((p) => p.brand)).size;
  $("#headline").textContent = `A luxury watch typically costs ${Math.round(gap * 100)}% more in the US than in Germany before tax. ` +
    (Math.abs(rest) < gap / 2 ? "The dollar and import duty can explain most of that." : "The dollar and import duty explain only part of that.");
  $("#lead").textContent = `${data.products.length} watches from ${brands} brands, compared in six countries. About ${pct(rest, 1).replace("+", "")} stays unexplained if customs values are half the list price, ${pct(noDuty, 1).replace("+", "")} if duty played no role.`;
}

function brands() {
  const by = {};
  for (const { p, r } of usGaps(state.share, state.shifts)) (by[p.brand] ??= { gap: [], rest: [], origin: p.origin }).gap.push(r.gapBeforeTax), by[p.brand].rest.push(r.fRest - 1);
  const rows = Object.entries(by).map(([brand, v]) => ({ brand, n: v.gap.length, origin: v.origin, gap: mean(v.gap), rest: mean(v.rest) })).sort((a, b) => b.rest - a.rest);
  const box = $("#brands"), W = Math.max(300, box.clientWidth), small = W < 620, L = small ? 118 : 190, R = 46, H = 34, top = 30;
  const lo = Math.min(-0.05, Math.floor(Math.min(...rows.map((r) => Math.min(r.rest, r.gap))) * 20) / 20), hi = Math.max(0.2, Math.ceil(Math.max(...rows.map((r) => Math.max(r.rest, r.gap))) * 20) / 20);
  const x = (v) => L + ((v - lo) / (hi - lo)) * (W - L - R), h = top + rows.length * H;
  let s = "";
  const step = [0.05, 0.1, 0.2, 0.5].find((q) => (hi - lo) / q <= (small ? 4 : 9)) ?? 1;
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) s += `<line x1="${x(v)}" x2="${x(v)}" y1="${top - 8}" y2="${h}" stroke="${Math.abs(v) < 1e-9 ? "var(--soft)" : "var(--line)"}"/><text class="soft" x="${x(v)}" y="12" text-anchor="middle" font-size="13">${Math.abs(v) < 1e-9 ? "0%" : pct(v)}</text>`;
  rows.forEach((r, i) => {
    const y = top + i * H + H / 2 - 4, a = x(r.gap), b = x(r.rest);
    s += `<g tabindex="0" role="img" data-text="${esc(`${r.brand}, average of ${r.n} ${r.n === 1 ? "watch" : "watches"}
Before tax ${pct(r.gap, 1)}
After exchange rate and duty ${pct(r.rest, 1)}
Made in ${r.origin === "CH" ? "Switzerland" : "Germany"}`)}" aria-label="${esc(`${r.brand}: ${pct(r.gap, 1)} before tax, ${pct(r.rest, 1)} after exchange rate and duty`)}"><rect x="0" y="${y - H / 2}" width="${W}" height="${H}" fill="transparent"/>` +
      `<text x="0" y="${y + 5}" font-size="${small ? 14 : 16}">${esc(small && r.brand === "Vacheron Constantin" ? "Vacheron" : r.brand)}</text><line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="var(--total)" stroke-width="2"/>` +
      `<circle cx="${a}" cy="${y}" r="6" fill="var(--bg)" stroke="var(--total)" stroke-width="2"/><circle cx="${b}" cy="${y}" r="6.5" fill="var(${r.rest < 0 ? "--down" : "--up"})"/></g>`;
  });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${h}" role="group" aria-label="US price gap by brand before and after exchange rate and duty">${s}</svg>`;
  $("#brands-note").textContent = `Averages of one to three watches per brand, assuming a customs value of ${Math.round(state.share * 100)}% of the list price${Object.values(state.shifts).some(Boolean) ? " and your exchange rate scenario" : ""}. Hover or tap a row for details.`;
}

const cell = (g, inner, attrs, third) => { const k = colour(g); return `<${attrs.tag} class="cell${third ? " c" : ""}" style="background:${k.bg};color:${k.ink}" ${attrs.rest}>${inner}</${attrs.tag}>`; };

function heat() {
  const cs = data.countries.filter((c) => state.prices || c !== "DE"), table = $("#heat");
  table.classList.toggle("prices", state.prices);
  $("#heat colgroup").innerHTML = `<col class="n">${"<col>".repeat(cs.length)}`;
  $("#heat thead").innerHTML = `<tr><th scope="col"><span class="sr">Watch</span></th>${cs.map((c) => `<th scope="col"><abbr title="${NAMES[c]}">${c}</abbr></th>`).join("")}</tr>`;
  let html = "";
  for (const brand of new Set(data.products.map((p) => p.brand))) {
    const ps = data.products.filter((p) => p.brand === brand), open = state.open === brand;
    html += `<tr class="brand"><th scope="row"><button type="button" class="toggle" data-brand="${esc(brand)}" aria-expanded="${open}"><span>${esc(brand)}<small>${esc(ps[0].group)}</small></span></button></th>`;
    for (const c of cs) {
      const got = ps.map((p) => ({ p, r: calc(p, c) })).filter((x) => x.r && x.r.refCountry !== c);
      if (!got.length) { html += c === "DE" ? "<td></td>" : `<td class="none">no data</td>`; continue; }
      const g = mean(got.map((x) => x.r[state.basis])), third = got.some((x) => x.p.prices[c].confidence === "C");
      const text = `${brand}, ${NAMES[c]}\nAverage of ${got.length} ${got.length === 1 ? "watch" : "watches"}: ${pct(g, 1)}${third ? "\n● Includes prices from a third party" : ""}`;
      html += `<td>${cell(g, pct(g), { tag: "div", rest: `data-text="${esc(text)}"` }, third)}</td>`;
    }
    html += "</tr>";
    if (open) for (const p of ps) {
      html += `<tr class="watch"><th scope="row"><a href="${esc(p.link)}" target="_blank" rel="noopener" title="${esc(p.brand + " " + p.name)} on the brand's website">${esc(p.name)}</a></th>`;
      for (const c of cs) {
        const q = p.prices[c], r = calc(p, c);
        if (!q || !r) { html += `<td class="none">no data</td>`; continue; }
        if (r.refCountry === c) { html += `<td class="ref" data-tip="${esc(p.id)}|${c}"><span class="${q.confidence === "C" ? "c" : ""}">${eur(shown(r, c))}</span></td>`; continue; }
        const g = r[state.basis], on = p.id === state.id && c === state.country;
        html += `<td>${cell(g, `<b>${pct(g)}</b>${state.prices ? `<small>${eur(shown(r, c))}</small>` : ""}`, { tag: "button", rest: `type="button" data-id="${esc(p.id)}" data-c="${c}" data-tip="${esc(p.id)}|${c}" aria-pressed="${on}" aria-label="${esc(p.brand + " " + p.name)}, ${NAMES[c]}: ${pct(g)}, ${eur(shown(r, c))}"` }, q.confidence === "C")}</td>`;
      }
      html += "</tr>";
    }
  }
  $("#heat tbody").innerHTML = html;
  $("#ramp").style.background = `linear-gradient(90deg,${css("--down")},${css("--mid")} 33.3%,${css("--up")})`;
}

function ticket() {
  const p = product(state.id), c = state.country, cell = p.prices[c], r = calc(p, c), cur = cell.currency;
  $("#t-title").innerHTML = `<a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.brand + " " + p.name)}</a> in ${NAMES[c]}`;
  const rest = r.fRest - 1, g = r[state.basis], near = Math.abs(g) < 0.005;
  $("#t-sum").textContent = (near ? `${net() ? "Before tax" : "On the price tag"} it costs the same as in ${NAMES[r.refCountry]}. ` : `${net() ? "Before tax" : "On the price tag"} it costs ${Math.abs(g * 100).toFixed(0)}% ${g > 0 ? "more" : "less"} than in ${NAMES[r.refCountry]}. `) +
    (net() && cur === "EUR" ? "" : `Adjusted for ${[...(net() ? [] : ["tax"]), ...(cur === "EUR" ? [] : ["exchange rate"]), ...(c === "US" ? ["duty"] : [])].join(", ").replace(/, ([^,]*)$/, " and $1") || "tax"}, ${Math.abs(rest) < 0.005 ? "the difference disappears" : `it ${!near && rest * g > 0 ? "still " : ""}costs ${Math.abs(rest * 100).toFixed(0)}% ${rest > 0 ? "more" : "less"}`}.`);
  const start = net() ? r.refPrice / taxOf(r.refCountry) : r.refPrice;
  const steps = [["Price in " + NAMES[r.refCountry], start, "total"]];
  let run = start;
  for (const [label, f] of [...(net() ? [] : [["Tax", r.fTax]]), ...(cur === "EUR" ? [] : [["Exchange rate", r.fFx]]), ...(c === "US" ? [["US duty", r.fDuty]] : []), ["Unexplained", r.fRest]]) { steps.push([label, run * f - run, "step", run]); run *= f; }
  steps.push(["Price in " + NAMES[c], shown(r, c), "total"]);
  $("#t-basis").textContent = net() ? "All amounts in euros, without VAT or sales tax." : c === "US" ? "All amounts in euros. The German price includes VAT, the US price has no sales tax in it." : "All amounts in euros, including VAT or consumption tax.";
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
  $("#assume").hidden = cur === "EUR";
  $("#t-src").innerHTML = `List price ${money(cell)}. <a href="${esc(cell.url)}" rel="nofollow noopener" target="_blank">${{ brand: "Brand website", authorised_retailer: "Retailer", press: "Price guide or press" }[cell.source]}</a>${cell.date ? ", " + cell.date : ""}. ${cell.confidence === "C" ? "Third-party or uncertain price, treat with care." : ""}${p.prices[r.refCountry].confidence === "C" ? ` The reference price in ${NAMES[r.refCountry]} is third-party or uncertain.` : ""}`;
}

function time() {
  const box = $("#time"), W = Math.max(300, box.clientWidth), small = W < 620, L = small ? 92 : 150, R = small ? 14 : 130, H1 = 170, rowH = 34;
  const t0 = Date.parse("2024-12-01"), t1 = Date.parse(data.meta.fx_date) + 864e5 * 10, day = (s) => Date.parse(s.length === 7 ? s + "-01" : s);
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), y1 = (v) => 34 + H1 - (v / 45) * H1, top2 = 34 + H1 + 58;
  let s = `<text x="0" y="12" font-size="15" font-weight="600">Total US duty, % of customs value</text>`;
  for (const v of [0, 20, 40]) s += `<line x1="${L}" x2="${W - R}" y1="${y1(v)}" y2="${y1(v)}" stroke="var(--line)"/><text class="soft" x="${L - 8}" y="${y1(v) + 5}" text-anchor="end" font-size="13">${v}</text>`;
  const ends = { CH: ["Made in Switzerland", "--ink", ""], EU: ["Made in Germany", "--soft", "5 4"] };
  for (const o of ["CH", "EU"]) {
    const st = data.duty_steps.filter((d) => d.origin === o).sort((a, b) => a.start.localeCompare(b.start));
    let d = "", last; st.forEach((q, i) => { const a = i ? x(day(q.start)) : x(t0), b = x(q.end ? day(st[i + 1].start) : t1 - 864e5 * 10); d += `${i ? "L" : "M"}${a} ${y1(q.total)}L${b} ${y1(q.total)}`; last = [b, y1(q.total)]; });
    s += `<path d="${d}" fill="none" stroke="var(${ends[o][1]})" stroke-width="2" stroke-dasharray="${ends[o][2]}"/>`;
    if (!small) s += `<text x="${last[0] + 8}" y="${last[1] + (o === "CH" ? 0 : 13)}" font-size="14">${ends[o][0]}</text>`;
  }
  if (small) s += `<g font-size="13"><line x1="0" x2="22" y1="26" y2="26" stroke="var(--ink)" stroke-width="2"/><text x="27" y="30">Made in Switzerland</text><line x1="158" x2="180" y1="26" y2="26" stroke="var(--soft)" stroke-width="2" stroke-dasharray="5 4"/><text x="185" y="30">Made in Germany</text></g>`;
  s += `<text x="0" y="${top2 - 22}" font-size="15" font-weight="600">Documented US price changes</text>`;
  const ev = {};
  for (const c of data.us_changes) if (day(c.date) >= t0) { const k = c.brand + "|" + c.date.slice(0, 7); (ev[k] ??= { brand: c.brand, date: c.date, items: [] }).items.push(c); }
  const rows = [...new Set(data.products.map((p) => p.brand))].filter((b) => Object.values(ev).some((e) => e.brand === b));
  rows.forEach((b, i) => { const y = top2 + i * rowH + rowH / 2; s += `<text x="0" y="${y + 5}" font-size="${small ? 13 : 15}">${esc(small ? ({ "A. Lange & Söhne": "A. Lange", "Patek Philippe": "Patek", "Vacheron Constantin": "Vacheron" }[b] ?? b) : b)}</text><line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="var(--line)"/>`; });
  const y2 = top2 + rows.length * rowH;
  for (const e of Object.values(ev)) {
    const y = top2 + rows.indexOf(e.brand) * rowH + rowH / 2, px = x(day(e.date)), v = e.items.map((c) => c.to / c.from - 1).sort((a, b) => a - b), a = pct(v[0]), b = pct(v.at(-1));
    const label = a === b ? a : `${a} to ${b.slice(1)}`, right = px > W - R - 70;
    const txt = `${e.brand}, ${e.date}\n` + e.items.map((c) => `${c.name}: $${c.from.toLocaleString("en-US")} to $${c.to.toLocaleString("en-US")} (${pct(c.to / c.from - 1, 1)})`).join("\n");
    s += `<g tabindex="0" role="img" data-text="${esc(txt)}" aria-label="${esc(txt)}"><circle cx="${px}" cy="${y}" r="12" fill="transparent"/><circle cx="${px}" cy="${y}" r="6" fill="var(${v[0] < 0 ? "--down" : "--up"})" stroke="var(--bg)" stroke-width="2"/><text x="${px + (right ? -9 : 9)}" y="${y - 5}" text-anchor="${right ? "end" : "start"}" font-size="${small ? 12 : 13}">${label}</text></g>`;
  }
  for (const d of small ? ["2025-01", "2025-10", "2026-07"] : ["2025-01", "2025-04", "2025-07", "2025-10", "2026-01", "2026-04", "2026-07", "2026-10"]) s += `<text class="soft" x="${x(day(d))}" y="${y2 + 18}" font-size="13" text-anchor="${d === "2025-01" ? "start" : "middle"}">${new Date(day(d)).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}</text>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${y2 + 26}" role="group" aria-label="US duties and documented US price changes since January 2025">${s}</svg>`;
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
    text = `${p.brand} ${p.name}, ${NAMES[c]}\nList price ${money(q)}${q.currency === "EUR" ? "" : ` = ${eur(r.price)}`}` + `\n${c === "US" ? "No sales tax included" : `Without tax ${eur(r.price / taxOf(c))}`}` + (r.refCountry === c ? "\nReference price" : `\nBefore tax ${pct(r.gapBeforeTax)}, shelf price ${pct(r.gapShelf)}`);
    if (q.confidence === "C") text += "\n● Price from a third party, not confirmed by the brand";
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
  const b = e.target.closest("button[data-id]"), row = e.target.closest("tr.brand");
  if (b) {
    state.id = b.dataset.id; state.country = b.dataset.c; draw();
    $('#heat [aria-pressed="true"]')?.focus({ preventScroll: true });
    if (matchMedia("(max-width:60rem)").matches) $("#ticket").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  } else if (row) {
    const brand = row.querySelector(".toggle").dataset.brand;
    state.open = state.open === brand ? "" : brand;
    if (state.open && product(state.id).brand !== brand) { state.id = data.products.find((p) => p.brand === brand && p.prices.US).id; state.country = "US"; }
    draw();
    const t = [...document.querySelectorAll("#heat .toggle")].find((x) => x.dataset.brand === brand);
    t.focus({ preventScroll: true });
    if (t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: "start" });
  }
});
document.querySelectorAll("[name=basis]").forEach((i) => i.addEventListener("change", () => { state.basis = i.value; heat(); ticket(); }));
$("#prices").addEventListener("change", (e) => { state.prices = e.target.checked; heat(); });
$("#share").addEventListener("input", (e) => { state.share = e.target.value / 100; draw(); });
$("#shift").addEventListener("input", (e) => { state.shifts[product(state.id).prices[state.country].currency] = e.target.value / 100; draw(); });
$("#reset").addEventListener("click", () => { state.share = data.meta.import_share; state.shifts = {}; draw(); });

const draw = () => { heat(); ticket(); brands(); };
headline(); draw(); time(); changes();
let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; time(); ticket(); brands(); } });
