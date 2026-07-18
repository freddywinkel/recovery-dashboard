"""Generate a SYNTHETIC demo dataset for the public deployment of Recover.

The real owner's demo data (freddy.json) is personal health data and is NOT
published. This script fabricates a realistic 60-day dataset for a fictional
person so the public GitHub Pages demo boots with believable content.
Deterministic (seeded) so builds are reproducible.
"""
import json, random, datetime as dt
from pathlib import Path

random.seed(42)
OUT = Path(__file__).parent.parent / "public" / "demo" / "freddy.json"

start = dt.date(2026, 5, 19)
days = 60
daily, nights, workouts, markers = [], [], [], []

wt = 76.4
for i in range(days):
    d = start + dt.timedelta(days=i)
    ds = d.isoformat()
    wave = 1.0 + 0.12 * __import__("math").sin(i / 6.5)
    hrv = round(random.gauss(46 * wave, 4), 1)
    rhr = round(random.gauss(62 / wave, 2), 1)
    sleep_min = int(random.gauss(435, 45))
    steps = int(random.gauss(9800, 2600))
    steps = max(1200, steps)
    row = {
        "date": ds,
        "restingHR": rhr,
        "hrv": hrv,
        "hrvType": "rmssd",
        "sleepMinutes": sleep_min,
        "sleepScore": max(52, min(97, int(sleep_min / 480 * 100 + random.gauss(0, 6)))),
        "steps": steps,
        "activeCalories": int(steps * 0.042),
        "azm": max(0, int(random.gauss(38, 22))),
        "spo2": round(random.gauss(96.4, 0.7), 1),
        "respiratoryRate": round(random.gauss(12.2, 0.7), 1),
        "vo2max": round(48.2 + random.gauss(0, 0.4), 1),
    }
    if i % 9 == 4:
        wt = round(wt - random.uniform(0.05, 0.25), 2)
        row["weightKg"] = wt
        row["bodyFatPct"] = round(17.8 - (76.4 - wt) * 0.9, 1)
    daily.append(row)

    # night ending on ds
    bedtime = dt.datetime.combine(d - dt.timedelta(days=1), dt.time(23, random.randint(5, 55)))
    endt = bedtime + dt.timedelta(minutes=sleep_min + random.randint(15, 50))
    deep = int(sleep_min * random.uniform(0.16, 0.22))
    rem = int(sleep_min * random.uniform(0.20, 0.25))
    wake = int((endt - bedtime).total_seconds() / 60 - sleep_min)
    light = sleep_min - deep - rem
    nights.append({
        "date": ds,
        "start": bedtime.isoformat(),
        "end": endt.isoformat(),
        "minutesAsleep": sleep_min,
        "timeInBed": sleep_min + wake,
        "efficiency": max(80, min(97, int(sleep_min / (sleep_min + wake) * 100))),
        "stages": [
            {"level": "deep", "minutes": deep},
            {"level": "light", "minutes": light},
            {"level": "rem", "minutes": rem},
            {"level": "wake", "minutes": wake},
        ],
        "score": row["sleepScore"],
        "restingHR": rhr,
    })

    if i % 2 == 0:
        kind = random.choice(["Run", "Walk", "Ride", "Aerobic workout"])
        workouts.append({
            "date": ds,
            "type": kind,
            "minutes": random.randint(25, 75),
            "calories": random.randint(180, 620),
            "avgHR": random.randint(118, 152),
            "distanceKm": round(random.uniform(3, 12), 2) if kind in ("Run", "Ride") else None,
        })

markers = [
    {"date": (start + dt.timedelta(days=12)).isoformat(), "label": "Half-marathon — longest run of the block", "kind": "info"},
    {"date": (start + dt.timedelta(days=31)).isoformat(), "label": "Short night before early flight — recovery dipped", "kind": "warning"},
    {"date": (start + dt.timedelta(days=45)).isoformat(), "label": "Best HRV week of the block", "kind": "positive"},
]

dataset = {
    "source": "demo",
    "displayName": "Demo athlete (synthetic data)",
    "timezone": "Europe/Amsterdam",
    "dateRange": {"start": daily[0]["date"], "end": daily[-1]["date"]},
    "daily": daily,
    "nights": nights,
    "workouts": workouts,
    "markers": markers,
}
for w in workouts:
    if w["distanceKm"] is None:
        del w["distanceKm"]

OUT.write_text(json.dumps(dataset, indent=1), encoding="utf-8")
print(f"wrote {OUT} — {len(daily)} days, {len(nights)} nights, {len(workouts)} workouts (SYNTHETIC)")
