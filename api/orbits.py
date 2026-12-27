"""Bound orbits around a spherical planet. Distances km, periods minutes."""

import math
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field

Axis = Annotated[float, Field(ge=9000, le=26000)]
Mass = Annotated[float, Field(ge=0.5, le=10)]
MU = 398600.4418
LAWS = ["synchronous", "uniform", "payload", "kepler"]


class Orbit(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    room: Literal["orbit"] = "orbit"
    law: Literal["synchronous", "uniform", "payload", "kepler"]
    mass: tuple[Mass, Mass] = (1, 4)
    axis: tuple[Axis, Axis] = (10000, 20000)
    eccentricity: float = Field(default=0.12, ge=0, le=0.25)
    planet: float = Field(default=1, ge=0.5, le=3)


def minutes(s, i, law):
    a = s.axis[i]
    period = math.tau * math.sqrt(a**3 / (MU * s.planet)) / 60
    factor = {
        "synchronous": (10000 / a) ** 1.5,
        "uniform": math.sqrt(10000 / a),
        "payload": s.mass[i] ** -0.5,
        "kepler": 1,
    }[law]
    return period * factor


def outcome(s, law):
    turns = minutes(s, 1, law) / minutes(s, 0, law)
    return 0 if turns < 1.25 else 1 if turns < 2.25 else 2


def experiments(s):
    return [
        (
            label,
            Orbit(
                law=s.law,
                planet=s.planet,
                eccentricity=s.eccentricity,
                axis=axes,
                mass=masses,
            ),
        )
        for label, axes, masses in [
            ("Double the orbit size", (10000, 20000), (1, 1)),
            ("Change payload alone", (12000, 12000), (4, 1)),
            ("Increase the outer payload", (10000, 20000), (1, 9)),
            ("Bring the orbits closer", (10000, 12000), (1, 1)),
            ("Match orbital geometry", (16000, 16000), (9, 1)),
        ]
    ]
