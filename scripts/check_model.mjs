// Checks that the browser calculation gives the same result as the SQL query.
import { readFileSync } from "node:fs";
import { decompose } from "../site/model.js";
const data = JSON.parse(readFileSync(new URL("../site/data.json", import.meta.url)));
let n = 0;
for (const row of data.decomposition) {
  const r = decompose(data, data.products.find((p) => p.id === row.reference), row.country);
  for (const [a, b] of [[r.fTax, row.f_tax], [r.fFx, row.f_fx], [r.fDuty, row.f_duty], [r.fRest, row.f_rest], [r.gapBeforeTax, row.gap_before_tax], [r.gapShelf, row.gap_shelf]]) {
    if (Math.abs(a - b) > 1e-9) throw new Error(`${row.reference} ${row.country}: ${a} is not ${b}`);
    n++;
  }
}
console.log(`${n} values match`);
