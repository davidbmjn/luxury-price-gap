// The same calculation as sql/decompose.sql, so the sliders can rerun it in the browser.
// shifts: extra appreciation per currency, e.g. {CHF: 0.1} for a franc that is 10% stronger.
export function decompose(data, product, country, share = data.meta.import_share, shifts = {}) {
  const cell = product.prices[country];
  const refCountry = product.prices.DE ? "DE" : "FR";
  const ref = product.prices[refCountry];
  if (!cell || !ref) return null;
  const rate = (cur) => data.fx[cur].now / (1 + (shifts[cur] || 0));
  const tax = (c) => 1 + data.vat[c] / 100;
  const refPrice = ref.price / rate(ref.currency);
  const price = cell.price / rate(cell.currency);
  const fTax = tax(country) / tax(refCountry);
  const fFx = data.fx[cell.currency].avg / rate(cell.currency);
  const fDuty = country === "US" ? 1 + (data.duty_now[product.origin] / 100) * share : 1;
  const fRest = price / (refPrice * fTax * fFx * fDuty);
  return { refCountry, refPrice, price, fTax, fFx, fDuty, fRest,
           gapShelf: price / refPrice - 1, gapBeforeTax: price / (refPrice * fTax) - 1 };
}
