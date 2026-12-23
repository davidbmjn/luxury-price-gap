# luxury-price-gap

What does the same luxury product cost in six countries, and why? This project splits international price gaps into taxes, tariffs, exchange rates and a remainder that includes brand pricing.

Status: work in progress, no data yet.

## Structure

| Path | Content |
| --- | --- |
| `data/prices.csv` | Retail prices, collected by hand from brand websites |
| `site/` | The website |
| `.github/workflows/deploy.yml` | Publishes `site/` on every push to `main` |

Built with the help of Claude. Not affiliated with any brand.
