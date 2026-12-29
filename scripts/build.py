"""Load the CSV files into SQLite, run sql/decompose.sql and write site/data.json."""
import csv, json, sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMPORT_SHARE = 0.5
COUNTRIES = ["DE", "FR", "UK", "CH", "US", "JP"]


def read(name):
    with open(ROOT / "data" / f"{name}.csv", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


prices, products, vat = read("prices"), read("products"), read("vat_rates")
fx, tariffs, history, bases = read("fx"), read("us_tariffs"), read("price_history"), read("base_duties")

db = sqlite3.connect(":memory:")
db.row_factory = sqlite3.Row
db.executescript("""
CREATE TABLE prices   (reference TEXT, country TEXT, currency TEXT, price REAL);
CREATE TABLE products (reference TEXT, origin TEXT);
CREATE TABLE vat      (country TEXT, standard_rate_pct REAL);
CREATE TABLE fx       (date TEXT, currency TEXT, rate REAL);
CREATE TABLE tariffs  (origin TEXT, start_date TEXT, end_date TEXT, rate_pct REAL);
""")
db.executemany("INSERT INTO prices VALUES (?,?,?,?)",
               [(r["reference"], r["country"], r["currency"], float(r["price"]) if r["price"] else None) for r in prices])
db.executemany("INSERT INTO products VALUES (?,?)", [(r["reference"], r["origin"]) for r in products])
db.executemany("INSERT INTO vat VALUES (?,?)", [(r["country"], float(r["standard_rate_pct"])) for r in vat])
db.executemany("INSERT INTO fx VALUES (?,?,?)",
               [(r["date"], c, float(r[c])) for r in fx for c in ("CHF", "GBP", "USD", "JPY")] + [(fx[-1]["date"], "EUR", 1.0)])
db.executemany("INSERT INTO tariffs VALUES (?,?,?,?)",
               [(r["origin"], r["start"], r["end"] or None, float(r["rate_pct"])) for r in tariffs])

sql = (ROOT / "sql" / "decompose.sql").read_text(encoding="utf-8")
decomposition = [dict(r) for r in db.execute(sql, {"import_share": IMPORT_SHARE})]

rows = {(r["reference"], r["country"]): r for r in prices}
info = {r["reference"]: r for r in products}
assert set(info) == {r["reference"] for r in prices}, "products.csv and prices.csv do not match"
filled = [r for r in prices if r["price"]]

out_products = []
for ref in dict.fromkeys(r["reference"] for r in prices):
    first = rows[ref, "DE"]
    out_products.append({
        "id": ref, "brand": first["brand"], "group": first["group"], "name": info[ref]["short_name"],
        "category": info[ref]["category"], "origin": info[ref]["origin"], "link": info[ref]["brand_url"],
        "prices": {c: {"price": float(r["price"]), "currency": r["currency"], "confidence": r["confidence"],
                       "url": r["url"], "date": r["date"], "notes": r["notes"], "source": r["source_type"]}
                   for c in COUNTRIES if (r := rows[ref, c])["price"]},
    })

# Order: most expensive brand first (average German price, France as fallback), then most expensive watch
level = lambda p: (p["prices"].get("DE") or p["prices"]["FR"])["price"]
by_brand = {}
for p in out_products:
    by_brand.setdefault(p["brand"], []).append(level(p))
out_products.sort(key=lambda p: (-sum(by_brand[p["brand"]]) / len(by_brand[p["brand"]]), p["brand"], -level(p)))

# Documented US price changes: two dated prices of the same product in a row
changes = []
us = [r for r in history if r["country"] == "US"]
for ref in dict.fromkeys(r["reference"] for r in us):
    series = sorted((r for r in us if r["reference"] == ref), key=lambda r: r["date"])
    for old, new in zip(series, series[1:]):
        changes.append({"id": ref, "brand": new["brand"], "name": info[ref]["short_name"], "date": new["date"],
                        "from": float(old["price"]), "to": float(new["price"]), "url": new["url"]})

base = {r["origin"]: float(r["base_duty_pct"]) for r in bases}
duty_steps = [{"origin": o, "start": "2025-01-01", "end": "2025-04-04", "total": b} for o, b in base.items()]
for r in tariffs:
    rate, b = float(r["rate_pct"]), base[r["origin"]]
    duty_steps.append({"origin": r["origin"], "start": r["start"], "end": r["end"] or None,
                       "total": rate + b if r["applies"].startswith("on top") else max(rate, b)})

avg = dict(db.execute("SELECT currency, AVG(rate) FROM fx GROUP BY currency").fetchall())
now = {c: float(fx[-1][c]) for c in ("CHF", "GBP", "USD", "JPY")} | {"EUR": 1.0}
data = {
    "meta": {"fx_date": fx[-1]["date"], "filled": len(filled), "total": len(prices), "import_share": IMPORT_SHARE,
             "third_party": sum(r["confidence"] == "C" for r in filled)},
    "countries": COUNTRIES,
    "vat": {r["country"]: float(r["standard_rate_pct"]) for r in vat},
    "fx": {c: {"now": now[c], "avg": avg[c]} for c in now},
    "duty_now": {r["origin"]: float(r["rate_pct"]) for r in tariffs if not r["end"]},
    "products": out_products, "decomposition": decomposition, "us_changes": changes, "duty_steps": duty_steps,
}
(ROOT / "site" / "data.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
print(f"{len(filled)} prices, {len(decomposition)} gaps, {len(changes)} US price changes, rates of {fx[-1]['date']}")
