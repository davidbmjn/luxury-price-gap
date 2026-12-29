# luxury-price-gap

What does the same luxury watch cost in six countries, and why? This project splits international price gaps into taxes, tariffs, exchange rates and a remainder that includes brand pricing.

Status: 109 of 120 prices filled, 81 of them from the brands' own websites. 15 come from third-party or uncertain sources.

## Data

| File | Content |
| --- | --- |
| `data/prices.csv` | Current retail prices: 9 brands, 20 watches, 6 countries. Gaps are marked `missing` |
| `data/price_history.csv` | Dated retail prices since 2025, uneven coverage |
| `data/us_tariffs.csv` | Additional US tariffs on Swiss and EU goods since April 2025 |
| `data/vat_rates.csv` | Standard VAT or consumption tax rates |
| `data/base_duties.csv` | Approximate US base duties before 2025 |
| `data/products.csv` | Short names, origin and link to the watch on the brand's website |
| `data/fx.csv` | Daily ECB reference rates, updated on weekdays by GitHub Actions |

Only list prices for new goods are recorded, never resale, grey market or discounted prices.

The `confidence` column grades each price:

- **A**: page of the brand or an authorised retailer, opened directly
- **B**: such a page seen only in a search result, or a dated press report
- **C**: third-party price guide, or a multi-brand retailer that may set its own prices

## Method

`sql/decompose.sql` splits each gap to Germany (France where no German price exists) into factors that multiply to the full gap:

1. **Tax**: difference in VAT or consumption tax
2. **Exchange rate**: 24-month average rate divided by today's rate
3. **US duty**: duty rate times customs value, assumed to be 50% of the list price
4. **Unexplained**: whatever is left, including brand pricing, rent, wages and distribution

```
python3 scripts/fetch_fx.py        # exchange rates from api.frankfurter.dev
python3 scripts/build.py           # runs the SQL in SQLite, writes site/data.json
node scripts/check_model.mjs       # checks the browser model against the SQL
python3 -m http.server -d site     # open http://localhost:8000
```

## Known limits

- The 24-month average and the 50% customs value are assumptions. The website has a slider for the second one.
- Patek Philippe shows prices only for the visitor's own country, so only the German prices come from its website. The others come from price guides.
- Prices are a snapshot from December 2026 and are not updated automatically.
- US list prices exclude sales tax, the others include VAT.
- Tariffs apply to the import value, not the retail price. Brands do not publish that value.
- With one to three watches per brand, the data shows patterns and proves no pricing strategy.
- The project covered bags as well until 25 December 2026. That data is still in the git history.

## Website

`site/` is published to https://davidbmjn.github.io/luxury-price-gap/ on every push to `main`.

Built with the help of Claude, including AI-assisted price research. Not affiliated with any brand.

The fonts Libre Caslon Display and Familjen Grotesk are included under the SIL Open Font License (`site/fonts/OFL-*.txt`).
