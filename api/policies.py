"""Offline tabular Q-learning experiment. Never imported by the web service.
Simulated learning is a stated assumption, not an estimate from students.
"""

import argparse, json, math, random
from collections import defaultdict
from statistics import mean
from .pilot import STARTS
from .mechanics import (
    Gravity,
    Motion,
    Swing,
    MODELS,
    REAL,
    options,
    signature,
    branch,
    bits,
)
from .orbits import Orbit


# Transfer setups are distinct from all of the training trials. Two splits
# keep the evaluation responses out of the learning reward.
def transfer(split):
    if split == "train":
        return {
            "gravity": [
                Gravity(law="drag", mass=(1, 3)),
                Gravity(law="drag", mass=(2, 2), radius=(0.12, 0.18), air=True),
            ],
            "motion": [
                Motion(law="inertia", mass=(1.5, 3), force=3, friction=f)
                for f in (0, 0.03)
            ],
            "pendulum": [
                Swing(law="ideal", mass=(1, 2), length=l) for l in [(2, 2), (1.3, 2.8)]
            ],
            "orbit": [
                Orbit(law="kepler", axis=a, mass=(9, 1))
                for a in [(9000, 18000), (11000, 12000)]
            ],
        }
    return {
        "gravity": [
            Gravity(law="drag", mass=(2, 8), height=12),
            Gravity(law="drag", mass=(1, 1), radius=(0.06, 0.19), air=True, height=25),
        ],
        "motion": [
            Motion(law="inertia", mass=(2, 4), force=5, pushTime=0.75, friction=f)
            for f in (0, 0.04)
        ],
        "pendulum": [
            Swing(law="ideal", mass=(2, 7), length=l, gravity=1.62)
            for l in [(1, 1), (0.6, 2.4)]
        ],
        "orbit": [
            Orbit(law="kepler", axis=a, mass=(6, 1))
            for a in [(12000, 24000), (15000, 16000)]
        ],
    }


def benchmark(start, episodes=1800, tests=400, seed=403, learn=0.45):
    room = start.room
    bank = [signature(conf) for _, conf in options(start)]
    real = MODELS[room].index(REAL[room])
    probes = {k: [signature(s) for s in transfer(k)[room]] for k in ("train", "test")}
    q = defaultdict(float)

    def run(policy, rng, training=False):
        hidden = rng.randrange(4)
        state = ()
        prior = [0.2] * 5
        remaining = list(range(len(bank)))
        # Common random numbers for the three policies in the evaluation.
        draws = [(rng.random(), rng.randint(1, 2), rng.random()) for _ in range(3)]
        turns = []
        for noise, offset, change in draws:
            if policy == "fixed":
                a = remaining[0]
            elif policy == "gain":
                a = max(remaining, key=lambda j: bits(bank[j], prior))
            else:
                allowed = remaining + ([-1] if state else [])
                a = (
                    rng.choice(allowed)
                    if training and rng.random() < 0.28
                    else max(allowed, key=lambda j: q[state, j])
                )
                if a == -1:
                    turns.append((state, a))
                    break
            remaining.remove(a)
            predicted = bank[a][hidden]
            response = (predicted + offset) % 3 if noise < 0.1 else predicted
            prior = branch(bank[a], prior, response)[1]
            if change < (learn if predicted != bank[a][real] else 0.02):
                hidden = real
            turns.append((state, a))
            state = (*state, (a, response))
        # Accuracy is the mean over two previously unpresented scenarios.
        accuracy = mean(
            float(p[hidden] == p[real]) for p in probes["train" if training else "test"]
        )
        if training:
            reward = accuracy
            for obs, action in reversed(turns):
                if action != -1:
                    reward -= 0.05
                q[obs, action] += 0.1 * (reward - q[obs, action])
                reward = max(
                    q[obs, j]
                    for j in range(-1, len(bank))
                    if j not in [i for i, _ in obs]
                )
        return accuracy, len(state)

    rng = random.Random(seed)
    for _ in range(episodes):
        run("learned", rng, True)
    output = {}
    for policy in ("fixed", "gain", "learned"):
        rng = random.Random(seed + 1)
        runs = [run(policy, rng) for _ in range(tests)]
        scores, counts = zip(*runs)
        avg = mean(scores)
        # Standard error uses the simulated learner as the sampling unit.
        err = 1.96 * math.sqrt(
            sum((v - avg) ** 2 for v in scores) / tests / (tests - 1)
        )
        output[policy] = {
            "mean_trials": mean(counts),
            "transfer": avg,
            "approx_95_interval": [max(0, avg - err), min(1, avg + err)],
            "reward": avg - 0.05 * mean(counts),
        }
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=403)
    args = parser.parse_args()
    print(
        json.dumps(
            {
                "population": "synthetic only",
                "deployed": False,
                "training_episodes": 1800,
                "tests_per_policy": 400,
                "assumed_learning_rate": {
                    str(rate): {
                        s.room: benchmark(s, seed=args.seed, learn=rate) for s in STARTS
                    }
                    for rate in (0.2, 0.45)
                },
            },
            indent=2,
        )
    )
