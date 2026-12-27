"""Offline V2 evaluation. No identifiers, free text or credentials in the report."""

from collections import Counter
import argparse, csv, json, time
from itertools import combinations
from pathlib import Path
from statistics import mean
from .accounts import connection
from .orbits import Orbit
from .impact import Impact
from .mechanics import (
    Gravity,
    Motion,
    Swing,
    MODELS,
    branch,
    entropy,
    expected,
    options,
    select,
    signature,
)

QUESTIONS = json.loads((Path(__file__).parents[1] / "app/questions.json").read_text())
STARTS = [
    Orbit(law="synchronous"),
    Gravity(law="mass", mass=(1, 5)),
    Motion(law="push", mass=(1, 2)),
    Swing(law="heavy", mass=(1, 4)),
]
POLICIES = ("fixed", "adaptive")


def synthetic():
    """Exhaustive noiseless responses for each implemented explanation."""
    report = {}
    for initial in STARTS:
        names = MODELS[initial.room]
        bank = [initial] + [s for _, s in options(initial)]
        indistinguishable = [
            (a, b)
            for a, b in combinations(names, 2)
            if all(expected(s, a) == expected(s, b) for s in bank)
        ]
        stats = {}
        for policy in POLICIES:
            counts = []
            errors = []
            uncertainty = []
            confident = 0
            for h in names:
                s = initial
                seen = []
                p = [0.2] * 5
                for count in range(1, 6):
                    p = branch(signature(s), p, expected(s, h))[1]
                    if max(p) >= 0.8:
                        break
                    seen.extend(
                        n for n, c in options(s) if signature(c) == signature(s)
                    )
                    best = select(s, p, seen, policy)
                    if not best:
                        break
                    _, name, s = best
                    seen.append(name)
                counts.append(count)
                uncertainty.append(entropy(p))
                if max(p) >= 0.8:
                    confident += 1
                if p[names.index(h)] < 0.8:
                    errors.append(h)
            stats[policy] = dict(
                mean_trials=mean(counts),
                mean_bits=mean(uncertainty),
                confident=confident,
                unresolved_or_wrong=errors,
            )
        report[initial.room] = dict(indistinguishable=indistinguishable, **stats)
    return report


def summarize(entries):
    """One first response per trial and assessment phase, measured per lab."""
    result = {}
    for policy in POLICIES:
        result[policy] = {}
        for room in MODELS:
            data = [
                r
                for r in entries
                if r.get("pilot") == policy and r["setup"]["room"] == room
            ]
            trials = {r["id"]: r for r in data if r["kind"] == "trial"}
            bits = [entropy(t["result"]["posterior"]) for t in trials.values()]
            summary = dict(
                trials=len(trials),
                mean_posterior_bits=mean(bits) if bits else None,
                unsure=sum(t["trial"]["choice"] == 3 for t in trials.values()),
            )
            for delayed in [False, True]:
                scores = {}
                wrong = Counter()
                q = QUESTIONS[room][int(delayed)]
                eligible = {
                    k
                    for k, v in trials.items()
                    if not delayed or v["created"] <= time.time() * 1000 - 86400000
                }
                for r in data:
                    if (
                        r["kind"] != "reflection"
                        or bool(r["delayed"]) != delayed
                        or r["parent"] not in eligible
                        or r["parent"] in scores
                    ):
                        continue
                    scores[r["parent"]] = r["answer"] == q["correct"]
                    if not scores[r["parent"]]:
                        wrong[q["options"][r["answer"]]] += 1
                summary["delayed" if delayed else "immediate"] = dict(
                    eligible=len(eligible),
                    completed=len(scores),
                    completion=len(scores) / len(eligible) if eligible else None,
                    accuracy=mean(scores.values()) if scores else None,
                    wrong_choices=dict(wrong),
                )
            result[policy][room] = summary
    return result


def calibration(rows):
    """Held-out, independently assigned explanations only. Exclude noisy/unsure labels."""
    groups = {k: [] for k in MODELS}
    for row in rows:
        if row["consent"] != "yes" or row["label"] not in MODELS.get(row["room"], []):
            continue
        if row["choice"] not in ("0", "1", "2"):
            continue
        model = {
            "gravity": Gravity,
            "motion": Motion,
            "pendulum": Swing,
            "orbit": Orbit,
            "impact": Impact,
        }[row["room"]]
        config = model.model_validate_json(row["settings"])
        groups[row["room"]].append(expected(config, row["label"]) == int(row["choice"]))
    return {
        room: dict(
            labels=len(v), smoothed_agreement=(sum(v) + 1) / (len(v) + 3) if v else None
        )
        for room, v in groups.items()
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--labels", type=Path)
    parser.add_argument("--consented", action="store_true")
    args = parser.parse_args()
    out = {"synthetic_only": synthetic()}
    if args.consented:
        with connection() as db:
            rows = db.execute(
                "SELECT data FROM records JOIN users ON owner=name WHERE policy IS NOT NULL ORDER BY created,records.rowid"
            )
            out["opt_in_only"] = summarize([json.loads(r[0]) for r in rows])
    if args.labels:
        with args.labels.open(newline="", encoding="utf8") as stream:
            out["calibration"] = calibration(csv.DictReader(stream))
    print(json.dumps(out, indent=2))
