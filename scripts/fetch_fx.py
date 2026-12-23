"""Download daily ECB reference rates (units of currency per 1 EUR) to data/fx.csv.

Source: Frankfurter API, https://frankfurter.dev (free, no key).
If the download fails, the last saved file stays in place.
"""
import csv, datetime as dt, json, sys, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "fx.csv"
CUR = ["CHF", "GBP", "USD", "JPY"]
END = dt.date.today()
START = END - dt.timedelta(days=731)
URLS = [
    f"https://api.frankfurter.dev/v2/rates?from={START}&to={END}&base=eur&quotes={','.join(CUR).lower()}&providers=ecb",
    f"https://api.frankfurter.dev/v1/{START}..{END}?base=EUR&symbols={','.join(CUR)}",
]


def parse(data):
    """Accept both response shapes: one record per rate, or rates nested by date."""
    days = {}
    if isinstance(data, dict) and isinstance(data.get("rates"), dict):
        days = {d: v for d, v in data["rates"].items() if isinstance(v, dict)}
    else:
        rows = data if isinstance(data, list) else data.get("rates") or data.get("data") or []
        for r in rows:
            if "quote" in r:
                days.setdefault(r["date"], {})[r["quote"].upper()] = r["rate"]
            elif isinstance(r.get("rates"), dict):
                days[r["date"]] = {k.upper(): v for k, v in r["rates"].items()}
    return {d: v for d, v in days.items() if all(c in v for c in CUR)}


def main():
    for url in URLS:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "luxury-price-gap (student project)"})
            with urllib.request.urlopen(req, timeout=60) as res:
                raw = res.read()
            days = parse(json.loads(raw))
            if len(days) < 400:
                raise ValueError(f"only {len(days)} days, response starts {raw[:200]!r}")
        except Exception as err:
            print(f"warning: {url}: {err}", file=sys.stderr)
            continue
        with open(OUT, "w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["date", *CUR])
            w.writerows([d, *(days[d][c] for c in CUR)] for d in sorted(days))
        print(f"{len(days)} days saved, latest {max(days)}, from {url}")
        return
    if not OUT.exists():
        sys.exit("no exchange rates available")


main()
