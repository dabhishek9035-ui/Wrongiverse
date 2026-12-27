"""Reference measurements and diagnostic policy shared across V2 rooms."""

import math
from typing import Annotated, Literal
from pydantic import BaseModel, Field, ConfigDict
from scipy.special import ellipk
from . import orbits, impact

Mass = Annotated[float, Field(ge=0.5, le=10)]
Length = Annotated[float, Field(ge=0.5, le=3)]
Radius = Annotated[float, Field(ge=0.05, le=0.2)]


class Experiment(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    mass: tuple[Mass, Mass]


class Gravity(Experiment):
    room: Literal["gravity"] = "gravity"
    law: Literal["mass", "size", "equal", "drag"]
    height: float = Field(default=20, ge=2, le=30)
    radius: tuple[Radius, Radius] = (0.1, 0.1)
    exponent: float = Field(default=0.5, ge=0.25, le=1)
    air: bool = False


class Motion(Experiment):
    room: Literal["motion"] = "motion"
    law: Literal["push", "inertia", "frictionless", "instant"]
    force: float = Field(default=4, ge=1, le=12)
    pushTime: float = Field(default=1, ge=0.5, le=2)
    friction: float = Field(default=0, ge=0, le=0.3)
    loss: float = Field(default=1.2, ge=0.1, le=2)


class Swing(Experiment):
    room: Literal["pendulum"] = "pendulum"
    law: Literal["heavy", "long", "ideal", "same"]
    length: tuple[Length, Length] = (1.5, 1.5)
    angle: float = Field(default=25, ge=5, le=60)
    gravity: float = Field(default=9.81, ge=1, le=25)
    exponent: float = Field(default=0.5, ge=0.25, le=1)


Settings = Annotated[
    Gravity | Motion | Swing | orbits.Orbit | impact.Impact, Field(discriminator="room")
]
MODELS = {
    "impact": impact.LAWS,
    "orbit": orbits.LAWS,
    "gravity": ["mass", "size", "equal", "drag"],
    "motion": ["push", "inertia", "frictionless", "instant"],
    "pendulum": ["heavy", "long", "ideal", "same"],
}
REAL = {
    "gravity": "drag",
    "motion": "inertia",
    "pendulum": "ideal",
    "orbit": "kepler",
    "impact": "reciprocal",
}


def coast(s, i, law):
    drag = 0 if law == "frictionless" else s.friction * 9.81
    release = max(0, s.force / s.mass[i] - drag) * s.pushTime
    decel = drag + (s.loss if law == "push" else 0)
    final = 0 if law == "instant" else max(0, release - 3 * decel)
    moving = 0 if law == "instant" else min(3, release / decel) if decel else 3
    distance = (s.pushTime * release + (release + final) * moving) / 2
    return release, final, distance


def value(s, i, law):
    if isinstance(s, impact.Impact):
        return impact.forces(s, law)[i]
    if isinstance(s, orbits.Orbit):
        return orbits.minutes(s, i, law)
    if isinstance(s, Motion):
        return coast(s, i, law)[2]
    if isinstance(s, Swing):
        length = s.length[i]
        if law == "long":
            length = 1 / length
        if law == "same":
            length = 1
        if law == "heavy":
            length /= s.mass[i] ** s.exponent
        return (
            4
            * math.sqrt(length / s.gravity)
            * float(ellipk(math.sin(math.radians(s.angle / 2)) ** 2))
        )
    a = 9.81 * {"mass": s.mass[i], "size": s.radius[i] / 0.1}.get(law, 1) ** s.exponent
    if not s.air or law == "equal":
        return math.sqrt(2 * s.height / a)
    k = 0.5 * 1.225 * 0.47 * math.pi * s.radius[i] ** 2 / s.mass[i]
    return math.acosh(math.exp(k * s.height)) / math.sqrt(a * k)


def expected(s, law):
    if isinstance(s, impact.Impact):
        a, b = impact.forces(s, law)
        return 2 if a == b else int(b > a)
    if isinstance(s, orbits.Orbit):
        return orbits.outcome(s, law)
    if isinstance(s, Motion):
        v, w, _ = coast(s, 0, law)
        return 2 if w < 1e-8 else 0 if math.isclose(w, v) else 1
    a, b = [value(s, i, law) for i in range(2)]
    return 2 if math.isclose(a, b, abs_tol=0.0005) else int(b < a)


def options(s):
    if isinstance(s, impact.Impact):
        return impact.experiments(s)
    if isinstance(s, orbits.Orbit):
        return orbits.experiments(s)
    if isinstance(s, Motion):
        return [
            (
                "Frictionless coast",
                Motion(law=s.law, mass=(1, 2), loss=s.loss, force=8),
            ),
            (
                "Gentle braking",
                Motion(law=s.law, mass=(1, 2), loss=s.loss, force=5, friction=0.05),
            ),
            (
                "High friction",
                Motion(law=s.law, mass=(1, 1), loss=s.loss, force=4, friction=0.2),
            ),
            (
                "A short push",
                Motion(law=s.law, mass=(1, 1), loss=s.loss, force=1, pushTime=0.5),
            ),
        ]
    if isinstance(s, Swing):
        return [
            (
                name,
                Swing(
                    law=s.law,
                    mass=m,
                    length=l,
                    exponent=s.exponent,
                    gravity=s.gravity,
                    angle=s.angle,
                ),
            )
            for name, m, l in [
                ("Change mass only", (1, 4), (1, 1)),
                ("Change length only", (1, 1), (1, 2)),
                ("Short, heavy bob", (4, 1), (1, 2)),
                ("Long, heavy bob", (9, 1), (2, 1)),
            ]
        ]
    return [
        (name, Gravity(law=s.law, mass=m, radius=r, air=air, exponent=s.exponent))
        for name, m, r, air in [
            ("Mass in vacuum", (1, 5), (0.1, 0.1), False),
            ("Size in vacuum", (1, 1), (0.08, 0.16), False),
            ("Size in air", (0.5, 0.5), (0.06, 0.2), True),
            ("Mass in air", (0.5, 8), (0.18, 0.18), True),
        ]
    ]


class Trial(BaseModel):
    setup: Settings
    choice: int = Field(ge=0, le=3)
    prior: list[float] = Field(min_length=5, max_length=5)
    observed: tuple[float, float]
    alternative: tuple[float, float]
    seen: list[str] = Field(default_factory=list, max_length=8)
    policy: Literal["adaptive", "fixed"] = "adaptive"


def entropy(p):
    return -sum(v * math.log2(v) for v in p if v > 0)


def signature(s):
    return [expected(s, h) for h in MODELS[s.room]]


def branch(pred, p, j, accuracy=0.9):
    products = [
        weight * (accuracy if prediction == j else (1 - accuracy) / 2)
        for prediction, weight in zip(pred, p)
    ] + [p[-1] / 3]
    return sum(products), [n / sum(products) for n in products]


def bits(pred, p, accuracy=0.9):
    return entropy(p) - sum(
        prob * entropy(post)
        for prob, post in (branch(pred, p, j, accuracy) for j in range(3))
    )


def select(s, p, seen, policy, accuracy=0.9):
    candidates = []
    for name, config in options(s):
        pred = signature(config)
        if name in seen or pred == signature(s) or len(set(pred)) == 1:
            continue
        candidates.append((bits(pred, p, accuracy), name, config))
    if not candidates:
        return None
    return candidates[0] if policy == "fixed" else max(candidates, key=lambda t: t[0])


def evaluate(t):
    s = t.setup
    if not all(0 <= x <= 1 for x in t.prior) or abs(sum(t.prior) - 1) > 0.00001:
        raise ValueError("Invalid starting weights")
    ref = [value(s, i, REAL[s.room]) for i in range(2)]
    alt = [value(s, i, s.law) for i in range(2)]
    if any(
        not math.isclose(x, y, rel_tol=1e-5, abs_tol=1e-7)
        for x, y in zip(ref + alt, [*t.observed, *t.alternative])
    ):
        raise ValueError("Measurements disagree. Reset the experiment.")
    p = t.prior if t.choice == 3 else branch(signature(s), t.prior, t.choice)[1]
    seen = list(
        dict.fromkeys(
            [
                *t.seen,
                *[
                    name
                    for name, config in options(s)
                    if signature(config) == signature(s)
                ],
            ]
        )
    )
    return dict(
        posterior=p,
        reference=ref,
        alternative=alt,
        correct=expected(s, REAL[s.room]),
        seen=seen,
        next=select(s, p, seen, t.policy),
    )
