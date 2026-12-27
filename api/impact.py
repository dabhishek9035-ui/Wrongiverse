"""One-dimensional contact with a linear spring and two independently sensed forces."""

import math
from typing import Annotated, Literal
from pydantic import BaseModel, Field, ConfigDict

Mass = Annotated[float, Field(ge=0.1, le=50)]
LAWS = ["striker", "target", "massive", "reciprocal"]
OBJECTS = {
    "glove": "Hand",
    "hammer": "Hammer",
    "ball": "Ball",
    "cart": "Cart",
    "block": "Block",
    "car": "Car",
    "truck": "Truck",
    "wall": "Wall",
}
# Illustrative effective contact stiffnesses in N/m. These are apparatus
# presets, not measured properties of particular materials or people.
K = {"foam": 3200, "rubber": 15000, "brick": 65000, "steel": 140000}


class Impact(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    room: Literal["impact"] = "impact"
    law: Literal["striker", "target", "massive", "reciprocal"]
    a: Literal["glove", "hammer", "ball", "cart", "block", "car", "truck"] = "glove"
    b: Literal["wall", "block", "cart", "ball", "car", "truck"] = "wall"
    material: Literal["foam", "rubber", "brick", "steel"] = "brick"
    mass: tuple[Mass, Mass] = (1, 5)
    speed: float = Field(default=3, ge=0.5, le=10)
    ratio: float = Field(default=1.6, ge=1.1, le=3)


def forces(s: Impact, law: str):
    """Peak magnitudes in N. A travels right. A fixed wall has zero inverse mass."""
    # For the mass hypothesis the heavier body EXERTS the larger force.
    if law == "massive":
        law = (
            "striker"
            if s.b == "wall" or s.mass[1] > s.mass[0]
            else "target" if s.mass[0] > s.mass[1] else "reciprocal"
        )
    left = s.ratio if law == "striker" else 1
    right = s.ratio if law == "target" else 1
    inverse = left / s.mass[0] + (0 if s.b == "wall" else right / s.mass[1])
    peak = s.speed * math.sqrt(K[s.material] / inverse)
    return peak * left, peak * right


def experiments(s):
    def trial(**changes):
        return Impact.model_validate({**s.model_dump(), **changes})

    b = s.b if s.b != "wall" else "block"
    return [
        ("Match both masses", trial(b=b, mass=(2, 2))),
        ("Use a lighter target", trial(b=b, mass=(4, 1))),
        ("Use a heavier target", trial(b=b, mass=(1, 4))),
        ("Fix the target in place", trial(b="wall")),
    ]
