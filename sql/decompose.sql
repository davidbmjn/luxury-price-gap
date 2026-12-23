-- Splits every price gap into tax, exchange rate, US duty and a remainder.
-- Each step is a factor. Multiplied together they turn the reference price
-- (Germany, or France where no German price exists) into the local price in euros.
-- :import_share is an assumption: customs value as a share of the list price.

WITH fx_rates AS (
    -- units of local currency per euro: latest rate and 24-month average
    SELECT currency,
           AVG(rate) AS avg_rate,
           (SELECT rate FROM fx AS latest
             WHERE latest.currency = fx.currency
             ORDER BY date DESC LIMIT 1) AS now_rate
    FROM fx
    GROUP BY currency
),
priced AS (
    -- every price in euros, with the local tax rate
    SELECT p.reference, p.country,
           p.price / r.now_rate            AS price_eur,
           r.avg_rate / r.now_rate         AS fx_factor,
           1 + v.standard_rate_pct / 100.0 AS tax_factor
    FROM prices   AS p
    JOIN fx_rates AS r ON r.currency = p.currency
    JOIN vat      AS v ON v.country  = p.country
    WHERE p.price IS NOT NULL
),
ref AS (
    -- one reference price per product: Germany first, France as fallback
    SELECT * FROM priced WHERE country = 'DE'
    UNION ALL
    SELECT * FROM priced
    WHERE country = 'FR'
      AND reference NOT IN (SELECT reference FROM priced WHERE country = 'DE')
),
duty AS (
    -- US duty in force today, by origin of the goods
    SELECT origin, rate_pct / 100.0 AS rate
    FROM tariffs
    WHERE end_date IS NULL
),
factors AS (
    SELECT p.reference, p.country, ref.country AS ref_country,
           ref.price_eur                   AS ref_price,
           p.price_eur,
           p.tax_factor / ref.tax_factor   AS f_tax,
           p.fx_factor                     AS f_fx,
           CASE WHEN p.country = 'US' THEN 1 + d.rate * :import_share ELSE 1 END AS f_duty
    FROM priced   AS p
    JOIN ref           ON ref.reference = p.reference
    JOIN products AS g ON g.reference   = p.reference
    JOIN duty     AS d ON d.origin      = g.origin
)
SELECT reference, country, ref_country, ref_price, price_eur,
       f_tax, f_fx, f_duty,
       price_eur / (ref_price * f_tax * f_fx * f_duty) AS f_rest,
       price_eur / ref_price - 1                       AS gap_shelf,
       price_eur / (ref_price * f_tax) - 1             AS gap_before_tax
FROM factors
WHERE country <> ref_country
ORDER BY reference, country;
