#!/usr/bin/env python3
"""Build public/demo/freddy.json from the owner's real Google Health (Fitbit) takeout.

Reads:  <workspace>/takeout/Takeout/Google Health
Writes: <recovery-dashboard>/public/demo/freddy.json  (HealthDataset, source='demo')

Run:  python scripts/build_demo.py
"""
import csv
import json
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from zoneinfo import ZoneInfo

    TZ = ZoneInfo("Europe/Amsterdam")
except Exception:  # managed Windows Python ships no tzdata; Apr–Jul 2026 is CEST (UTC+2) throughout
    TZ = timezone(timedelta(hours=2), name="CEST")
SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_DIR = SCRIPT_DIR.parent                      # recovery-dashboard/
TAKEOUT = PROJECT_DIR.parent / "takeout" / "Takeout" / "Google Health"
OUT = PROJECT_DIR / "public" / "demo" / "freddy.json"

GLOBAL_EXPORT = TAKEOUT / "Global Export Data"
PHYSICAL = TAKEOUT / "Physical Activity_GoogleData"

TRACKER_PRIORITY = ["Charge 6", "Fitbit App"]  # preferred over phone/health-kit sources


def local_date(ts: str) -> str:
    """UTC 'Z' timestamp -> Europe/Amsterdam local YYYY-MM-DD."""
    ts = ts.strip()
    dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(TZ).date().isoformat()


def plain_date(ts: str) -> str:
    """Naive local timestamp -> YYYY-MM-DD (date part only)."""
    return ts.strip()[:10]


def read_csv(path: Path):
    with open(path, newline="", encoding="utf-8-sig") as fh:
        yield from csv.DictReader(fh)


def pick_tracker_sums(rows, value_key):
    """Aggregate a Health Connect CSV per local date, preferring tracker/Fitbit
    rows over phone rows when both exist for the same date (they double-count)."""
    per_date_source = defaultdict(float)  # (date, source) -> sum
    for r in rows:
        d = local_date(r["timestamp"])
        try:
            v = float(r[value_key])
        except (TypeError, ValueError):
            continue
        per_date_source[(d, r.get("data source", ""))] += v
    dates = defaultdict(dict)
    for (d, src), total in per_date_source.items():
        dates[d][src] = total
    out = {}
    for d, sources in dates.items():
        chosen = None
        for pref in TRACKER_PRIORITY:
            if sources.get(pref, 0) > 0:
                chosen = sources[pref]
                break
        if chosen is None:  # no tracker data that day -> sum whatever is there (phone)
            chosen = sum(sources.values())
        out[d] = chosen
    return out


def main() -> int:
    if not TAKEOUT.is_dir():
        print(f"ERROR: takeout not found at {TAKEOUT}", file=sys.stderr)
        return 1

    daily = defaultdict(dict)  # date -> DailyMetrics fields

    # ---------------- Sleep nights (main log per dateOfSleep) ----------------
    sleep_logs = json.load(open(GLOBAL_EXPORT / "sleep-2026-06-30.json", encoding="utf-8"))

    # Sleep scores: match primarily by logId (exact), fall back to wake date.
    score_by_logid, score_by_date, score_rhr = {}, {}, {}
    for r in read_csv(TAKEOUT / "Sleep Score" / "sleep_score.csv"):
        try:
            score = int(float(r["overall_score"]))
        except (TypeError, ValueError):
            continue
        score_by_logid[int(r["sleep_log_entry_id"])] = score
        score_by_date[plain_date(r["timestamp"])] = score
        try:
            score_rhr[int(r["sleep_log_entry_id"])] = int(float(r["resting_heart_rate"]))
        except (TypeError, ValueError, KeyError):
            pass

    STAGE_LEVELS = ("deep", "light", "rem", "wake")
    CLASSIC_MAP = {"asleep": "light", "restless": "wake", "awake": "wake"}

    by_date = defaultdict(list)
    for log in sleep_logs:
        by_date[log["dateOfSleep"]].append(log)

    nights = []
    for date, logs in sorted(by_date.items()):
        staged = [l for l in logs if l.get("type") == "stages"]
        if staged:
            log = max(staged, key=lambda l: l.get("minutesAsleep", 0))
            summary = log.get("levels", {}).get("summary", {})
            stages = [
                {"level": lvl, "minutes": int(summary[lvl]["minutes"])}
                for lvl in STAGE_LEVELS
                if lvl in summary and summary[lvl].get("minutes")
            ]
        else:  # only 'classic' log(s): no stage detection that night
            log = max(logs, key=lambda l: l.get("minutesAsleep", 0))
            summary = log.get("levels", {}).get("summary", {})
            merged = defaultdict(int)
            for lvl, info in summary.items():
                if lvl in CLASSIC_MAP and info.get("minutes"):
                    merged[CLASSIC_MAP[lvl]] += int(info["minutes"])
            stages = [
                {"level": lvl, "minutes": merged[lvl]} for lvl in STAGE_LEVELS if merged.get(lvl)
            ]
        night = {
            "date": date,
            "start": log["startTime"],
            "end": log["endTime"],
            "minutesAsleep": int(log.get("minutesAsleep", 0)),
            "timeInBed": int(log.get("timeInBed", 0)),
        }
        if log.get("efficiency") is not None:
            night["efficiency"] = int(log["efficiency"])
        if stages:
            night["stages"] = stages
        else:
            night["stages"] = []
        score = score_by_logid.get(log.get("logId")) or score_by_date.get(date)
        if score is not None:
            night["score"] = score
            daily[date]["sleepScore"] = score
        if log.get("logId") in score_rhr:
            night["restingHR"] = score_rhr[log["logId"]]
        nights.append(night)
        daily[date]["sleepMinutes"] = night["minutesAsleep"]

    # ---------------- Resting heart rate ----------------
    for e in json.load(open(GLOBAL_EXPORT / "resting_heart_rate-2026-06-30.json", encoding="utf-8")):
        v = (e.get("value") or {}).get("value", 0)
        if not v:  # skip 0 / missing days
            continue
        d = datetime.strptime(e["dateTime"], "%m/%d/%y %H:%M:%S").date().isoformat()
        daily[d]["restingHR"] = round(float(v), 1)

    # ---------------- HRV (rmssd) & respiratory rate ----------------
    for f in sorted((TAKEOUT / "Heart Rate Variability").glob("Daily Heart Rate Variability Summary - *.csv")):
        for r in read_csv(f):
            if r.get("rmssd"):
                daily[plain_date(r["timestamp"])]["hrv"] = round(float(r["rmssd"]), 1)
    for d in daily:
        if "hrv" in daily[d]:
            daily[d]["hrvType"] = "rmssd"
    for f in sorted((TAKEOUT / "Heart Rate Variability").glob("Daily Respiratory Rate Summary - *.csv")):
        for r in read_csv(f):
            if r.get("daily_respiratory_rate"):
                daily[plain_date(r["timestamp"])]["respiratoryRate"] = round(float(r["daily_respiratory_rate"]), 1)

    # ---------------- SpO2 ----------------
    for r in read_csv(TAKEOUT / "Oxygen Saturation (SpO2)" / "Daily SpO2 - 2026-07-01-2026-07-17.csv"):
        if r.get("average_value"):
            daily[plain_date(r["timestamp"])]["spo2"] = round(float(r["average_value"]), 1)

    # ---------------- Steps (tracker beats phone) ----------------
    steps = {}
    for f in sorted(PHYSICAL.glob("steps_2026-*.csv")):
        for d, v in pick_tracker_sums(read_csv(f), "steps").items():
            steps[d] = steps.get(d, 0) + v
    for d, v in steps.items():
        daily[d]["steps"] = int(round(v))

    # ---------------- Active calories (Fitbit beats health-kit) ----------------
    active_cal = {}
    for f in sorted(PHYSICAL.glob("active_energy_burned_2026-*.csv")):
        for d, v in pick_tracker_sums(read_csv(f), "Kilocalories").items():
            active_cal[d] = active_cal.get(d, 0) + v
    for d, v in active_cal.items():
        daily[d]["activeCalories"] = int(round(v))

    # ---------------- Active Zone Minutes ----------------
    azm = defaultdict(float)
    for r in read_csv(TAKEOUT / "Active Zone Minutes (AZM)" / "Active Zone Minutes - 2026-07-01.csv"):
        try:
            azm[plain_date(r["date_time"])] += float(r["total_minutes"])
        except (TypeError, ValueError):
            continue
    for d, v in azm.items():
        daily[d]["azm"] = int(round(v))

    # ---------------- Weight (grams -> kg, dedupe identical within 120 s) ----------------
    readings = []
    for r in read_csv(PHYSICAL / "weight.csv"):
        try:
            ts = datetime.fromisoformat(r["timestamp"].replace("Z", "+00:00"))
            grams = float(r["weight grams"])
        except (TypeError, ValueError):
            continue
        readings.append((ts, grams))
    readings.sort()
    deduped = []
    for ts, g in readings:
        if deduped and g == deduped[-1][1] and abs((ts - deduped[-1][0]).total_seconds()) <= 120:
            continue  # same scale re-sync within 2 minutes
        deduped.append((ts, g))
    for ts, g in deduped:  # latest reading of the day wins
        daily[ts.astimezone(TZ).date().isoformat()]["weightKg"] = round(g / 1000.0, 2)

    # ---------------- Body fat ----------------
    for f in sorted(PHYSICAL.glob("body_fat_2026-*.csv")):
        for r in read_csv(f):
            try:
                daily[local_date(r["timestamp"])]["bodyFatPct"] = round(float(r["body fat percentage"]), 1)
            except (TypeError, ValueError):
                continue

    # ---------------- VO2 max ----------------
    for r in read_csv(PHYSICAL / "vo2_max.csv"):
        try:
            daily[local_date(r["timestamp"])]["vo2max"] = round(float(r["vo2 max value"]), 1)
        except (TypeError, ValueError):
            continue

    # ---------------- Workouts ----------------
    TYPE_PRETTY = {
        "Sport": "Sport",
        "Aerobic Workout": "Aerobic workout",
        "Walk": "Walk",
        "Run": "Run",
    }
    workouts = []
    for e in json.load(open(GLOBAL_EXPORT / "exercise-0.json", encoding="utf-8")):
        start = datetime.strptime(e["startTime"], "%m/%d/%y %H:%M:%S")
        dur_ms = e.get("activeDuration") or e.get("duration") or 0
        w = {
            "date": start.date().isoformat(),
            "type": TYPE_PRETTY.get(e.get("activityName"), str(e.get("activityName", "Workout")).title()),
            "minutes": int(round(dur_ms / 60000.0)),
        }
        if e.get("calories") is not None:
            w["calories"] = int(round(e["calories"]))
        if e.get("averageHeartRate") is not None:
            w["avgHR"] = int(round(e["averageHeartRate"]))
        if e.get("distance"):
            w["distanceKm"] = round(float(e["distance"]), 2)
        workouts.append(w)
    workouts.sort(key=lambda w: w["date"])

    # ---------------- Markers (owner's real story) ----------------
    markers = [
        {"date": "2026-07-06", "kind": "info", "label": "50,036 steps — biggest day"},
        {"date": "2026-07-11", "kind": "danger", "label": "Shin/knee/ankle pain forces stop — smoking relapse"},
        {"date": "2026-07-12", "kind": "warning", "label": "Resting HR peaks at 77 bpm"},
        {"date": "2026-07-16", "kind": "warning", "label": "HRV lowest reading: 20.8 ms"},
        {"date": "2026-07-17", "kind": "positive", "label": "Best night: 7 h 08 min, score 81"},
    ]

    # ---------------- Assemble dataset ----------------
    daily_rows = [{"date": d, **daily[d]} for d in sorted(daily)]
    all_dates = [r["date"] for r in daily_rows] + [n["date"] for n in nights] + [w["date"] for w in workouts]
    dataset = {
        "source": "demo",
        "displayName": "Freddy · Fitbit Charge 6",
        "timezone": "Europe/Amsterdam",
        "dateRange": {"start": min(all_dates), "end": max(all_dates)},
        "daily": daily_rows,
        "nights": nights,
        "workouts": workouts,
        "markers": markers,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(dataset, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    # ---------------- Verification summary ----------------
    def rng(key, rows=daily_rows):
        vals = [r[key] for r in rows if key in r]
        return (min(vals), max(vals)) if vals else None

    print(f"Wrote {OUT} ({OUT.stat().st_size:,} bytes)")
    print(f"daily rows : {len(daily_rows)}  ({daily_rows[0]['date']} .. {daily_rows[-1]['date']})")
    print(f"nights     : {len(nights)}  ({nights[0]['date']} .. {nights[-1]['date']})")
    print(f"workouts   : {len(workouts)}  ({workouts[0]['date']} .. {workouts[-1]['date']})")
    print(f"markers    : {len(markers)}")
    print(f"dateRange  : {dataset['dateRange']['start']} .. {dataset['dateRange']['end']}")
    print(f"hrv range  : {rng('hrv')}")
    print(f"rhr range  : {rng('restingHR')}")
    print(f"steps range: {rng('steps')}")
    print(f"spo2 range : {rng('spo2')}")
    print(f"nights w/o stages: {sum(1 for n in nights if not n['stages'])}")
    print(f"nights w/o score : {sum(1 for n in nights if 'score' not in n)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
