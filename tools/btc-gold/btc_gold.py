#!/usr/bin/env python3
"""BTC priced in gold: the BTC/XAU ratio, its moving averages and a simple tilt rule.

Ratio = USD price of 1 BTC / USD price of 1 troy ounce of gold
      = how many ounces of gold one bitcoin buys.

Data: Yahoo Finance daily closes (BTC-USD and COMEX gold futures GC=F), ~10 years.
Gold doesn't trade on weekends, so the last gold close is carried forward.
Today's value uses CoinGecko's live BTC/XAU quote when available.

No dependencies beyond the Python 3 standard library.

Usage:
    python3 btc_gold.py                 # report
    python3 btc_gold.py --band 0.15     # neutral zone of +/-15% around the 200-day MA
    python3 btc_gold.py --no-log        # don't append to history.csv
"""

import argparse
import csv
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

UA = {"User-Agent": "Mozilla/5.0 (btc-gold-ratio script)"}
HERE = os.path.dirname(os.path.abspath(__file__))
LOG_PATH = os.path.join(HERE, "history.csv")

# (label, window in days). BTC trades every day, so 200 weeks = 1400 days.
MAS = [("50-day", 50), ("200-day", 200), ("200-week", 1400)]
SIGNAL_MA = 200


def get_json(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def yahoo_daily(symbol, years=10):
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
           f"?range={years}y&interval=1d")
    res = get_json(url)["chart"]["result"][0]
    closes = res["indicators"]["quote"][0]["close"]
    out = {}
    for ts, c in zip(res["timestamp"], closes):
        if c is None:
            continue
        day = datetime.fromtimestamp(ts, tz=timezone.utc).date()
        out[day] = c  # last value wins if a day repeats
    return out


def coingecko_spot():
    try:
        d = get_json("https://api.coingecko.com/api/v3/simple/price"
                     "?ids=bitcoin&vs_currencies=xau,usd")["bitcoin"]
        return d["xau"], d["usd"]
    except Exception:
        return None


def build_ratio_series():
    btc = yahoo_daily("BTC-USD")
    gold = yahoo_daily("GC=F")
    gold_days = sorted(gold)
    series, gi, last_gold = [], 0, None
    for day in sorted(btc):
        while gi < len(gold_days) and gold_days[gi] <= day:
            last_gold = gold[gold_days[gi]]
            gi += 1
        if last_gold:
            series.append((day, btc[day] / last_gold, btc[day], last_gold))
    return series


def sma(values, n):
    return sum(values[-n:]) / n if len(values) >= n else None


def sparkline(values, width=60):
    ticks = "▁▂▃▄▅▆▇█"
    step = max(1, len(values) // width)
    pts = values[::step][-width:]
    lo, hi = min(pts), max(pts)
    span = (hi - lo) or 1
    return "".join(ticks[int((v - lo) / span * (len(ticks) - 1))] for v in pts)


def pct(a, b):
    return (a / b - 1) * 100


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--band", type=float, default=0.10,
                    help="neutral zone around the 200-day MA (0.10 = ±10%%)")
    ap.add_argument("--no-log", action="store_true", help="don't write history.csv")
    ap.add_argument("--notify", action="store_true",
                    help="also show a macOS notification with the summary")
    args = ap.parse_args()

    try:
        series = build_ratio_series()
    except Exception as e:
        sys.exit(f"Could not fetch price history: {e}")

    ratios = [r for _, r, _, _ in series]
    day, ratio, btc_usd, gold_usd = series[-1]
    source = "Yahoo close"

    live = coingecko_spot()
    if live:
        live_xau, live_usd = live
        ratio, btc_usd, gold_usd = live_xau, live_usd, live_usd / live_xau
        day = datetime.now(timezone.utc).date()
        source = "CoinGecko live"
        if series[-1][0] == day:
            ratios[-1] = ratio
        else:
            ratios.append(ratio)

    mas = {label: sma(ratios, n) for label, n in MAS}

    # Where today's ratio sits within the last 4 years of readings.
    window = ratios[-1460:]
    percentile = sum(1 for r in window if r <= ratio) / len(window) * 100
    ath = max(ratios)

    print(f"\nBTC priced in gold — {day.isoformat()}  ({source})")
    print("─" * 60)
    print(f"  1 BTC = {ratio:8.2f} oz of gold")
    print(f"  BTC   = ${btc_usd:,.0f}    Gold = ${gold_usd:,.0f}/oz")
    print(f"  {pct(ratio, ath):+.1f}% from the all-time high in gold terms "
          f"({ath:.2f} oz)")
    print(f"  {percentile:.0f}th percentile of the last 4 years")
    print()
    for label, n in MAS:
        m = mas[label]
        if m is None:
            print(f"  {label:>8} MA:   (not enough history)")
            continue
        side = "above" if ratio >= m else "below"
        print(f"  {label:>8} MA: {m:8.2f} oz   ratio is {abs(pct(ratio, m)):5.1f}% {side}")

    print("\n  Last 365 days:")
    print("  " + sparkline(ratios[-365:]))

    # Mechanical trend rule (a heuristic, not advice):
    ref = mas[f"{SIGNAL_MA}-day"]
    dev = ratio / ref - 1
    if dev < -args.band:
        tilt = "BTC-CHEAP: BTC is cheap vs its gold trend → tilt toward BTC"
    elif dev > args.band:
        tilt = "BTC-RICH: BTC is expensive vs its gold trend → tilt toward gold"
    else:
        tilt = "NEUTRAL: within the band → split or hold the usual mix"
    print(f"\n  Rule (200-day MA, ±{args.band:.0%} band): {tilt}")
    print("  A mean-reversion heuristic, not financial advice.\n")

    if not args.no_log:
        write_log(day, ratio, btc_usd, gold_usd, mas, dev)

    if args.notify:
        notify(f"1 BTC = {ratio:.2f} oz gold",
               f"{dev * 100:+.1f}% vs 200-day MA ({ref:.2f} oz) · "
               + tilt.split(":")[0])


def notify(title, body):
    import subprocess
    script = ['-e', 'on run argv',
              '-e', 'display notification (item 1 of argv) with title "BTC in gold" '
                    'subtitle (item 2 of argv) sound name "Glass"',
              '-e', 'end run']
    subprocess.run(["osascript", *script, body, title], check=False)


def write_log(day, ratio, btc_usd, gold_usd, mas, dev):
    fields = ["date", "btc_in_gold_oz", "btc_usd", "gold_usd",
              "ma50", "ma200", "ma200w", "dev_vs_ma200_pct"]
    row = [day.isoformat(), f"{ratio:.4f}", f"{btc_usd:.2f}", f"{gold_usd:.2f}",
           *(f"{mas[k]:.4f}" if mas[k] else "" for k, _ in MAS),
           f"{dev * 100:.2f}"]
    rows = []
    if os.path.exists(LOG_PATH):
        with open(LOG_PATH, newline="") as f:
            rows = [r for r in csv.reader(f)][1:]
    rows = [r for r in rows if r and r[0] != row[0]] + [row]  # one row per day
    with open(LOG_PATH, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(fields)
        w.writerows(rows)


if __name__ == "__main__":
    main()
