# luxury-price-gap

What does the same luxury product cost in six countries, and why? This project splits international price gaps into taxes, tariffs, exchange rates and a remainder that includes brand pricing.

Status: first data round done, 73 of 90 prices filled. Prices still need a manual check.

## Data

| File | Content |
| --- | --- |
| `data/prices.csv` | Current retail prices: 5 brands, 15 products, 6 countries. Gaps are marked `missing` |
| `data/price_history.csv` | Dated retail prices since 2025, uneven coverage |
| `data/us_tariffs.csv` | Additional US tariffs on Swiss and EU goods since April 2025 |
| `data/vat_rates.csv` | Standard VAT or consumption tax rates |

Only list prices for new goods are recorded, never resale, grey market or discounted prices.

The `confidence` column grades each price:

- **A**: page of the brand or an authorised retailer, opened directly
- **B**: such a page seen only in a search result, or a dated press report
- **C**: third-party price guide, or a multi-brand retailer that may set its own prices

## Known limits

- Gucci Jackie and Ophidia prices, and the Horsebit in DE, US and JP, come from Mytheresa, not from Gucci.
- US list prices exclude sales tax, the others include VAT.
- Tariffs apply to the import value, not the retail price. Louis Vuitton also makes some bags in the US, so tariffs may not apply to every bag.
- With one brand per group, the data cannot show a group effect.

## Website

`site/` is published to https://davidbmjn.github.io/luxury-price-gap/ on every push to `main`.

Built with the help of Claude, including AI-assisted price research. Not affiliated with any brand.
