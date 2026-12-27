"""Research-only symbolic search on dimensionless drop-time ratios.
Equations are generated from local operators. No client expression is parsed.
"""

from math import sqrt
from typing import Annotated
import numpy as np
import sympy as sp
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from .accounts import guard
from .mechanics import Gravity

router = APIRouter(prefix="/v3/discovery", dependencies=[Depends(guard)])
MASSES = np.array([0.5, 1, 2, 4, 8, 6.0])
BASE = sqrt(40 / 9.81)
X = sp.Symbol("x", positive=True)
Seconds = Annotated[float, Field(ge=0.1, le=15, allow_inf_nan=False)]


class Series(BaseModel):
    times: list[Seconds] = Field(min_length=6, max_length=6)


def assess(expr, name, y, setup=None):
    # Generated candidates use powers of a strictly positive, dimensionless x.
    # Restrict the optional PySR output to polynomials of degree <= 4.
    if expr.free_symbols - {X} or expr.has(sp.zoo, sp.nan, sp.oo):
        return None
    denominator = sp.denom(expr)
    if denominator.is_positive is not True:
        return None
    grid = np.linspace(0.5, 10, 192)
    fn = sp.lambdify(X, expr, "numpy")
    values = np.broadcast_to(fn(grid), grid.shape)
    if not np.all(np.isfinite(values) & (values >= 0.05) & (values <= 7.5)):
        return None
    predicted = BASE * np.broadcast_to(fn(MASSES), MASSES.shape)
    train = float(np.sqrt(np.mean((predicted[:-1] - y[:-1]) ** 2)))
    error = abs(float(predicted[-1] - y[-1]))
    return dict(
        name=name,
        formula="t = t₀ × (" + str(expr.evalf(5)).replace("**", "^") + ")",
        train=train,
        check=error,
        estimate=float(predicted[-1]),
        setup=setup,
        valid=train <= 0.05 and error <= 0.08,
    )


def known(y):
    logx = np.log(MASSES[:-1])
    k = float(-2 * np.dot(logx, np.log(y[:-1] / BASE)) / np.dot(logx, logx))
    k = round(min(1, max(0.25, k)), 2)
    return [
        assess(sp.Integer(1), "Mass independent", y, Gravity(law="drag", mass=(1, 4))),
        assess(
            X ** (-sp.Rational(str(k)) / 2),
            "Mass power law",
            y,
            Gravity(law="mass", mass=(1, 4), exponent=k),
        ),
    ]


def symbolic(y):
    # Bounded alternative when the optional Julia worker is absent. Fit using
    # only the five training values. Each expression passes through (1,1).
    x = MASSES[:-1]
    for term in [X - 1, sp.sqrt(X) - 1, 1 / X - 1, X**2 - 1]:
        vec = sp.lambdify(X, term, "numpy")(x)
        weight = float(np.dot(vec, y[:-1] / BASE - 1) / np.dot(vec, vec))
        if abs(weight) > 4:
            continue
        yield assess(1 + round(weight, 6) * term, "Symbolic candidate", y)


def pysr_candidate(y):
    from pysr import PySRRegressor
    from tempfile import TemporaryDirectory

    with TemporaryDirectory() as root:
        model = PySRRegressor(
            niterations=25,
            binary_operators=["+", "-", "*"],
            unary_operators=[],
            maxsize=9,
            random_state=310,
            deterministic=True,
            parallelism="serial",
            output_directory=root,
            verbosity=0,
            progress=False,
            timeout_in_seconds=60,
        )
        model.fit(MASSES[:-1, None], y[:-1] / BASE, variable_names=["x"])
        expr = model.sympy()
        if not isinstance(expr, sp.Expr):
            return None
        expr = expr.xreplace({symbol: X for symbol in expr.free_symbols})
        if not expr.is_polynomial(X) or sp.degree(expr, X) > 4:
            return None
        return assess(expr, "PySR candidate", y)


def search(data, with_pysr=False):
    y = np.asarray(data.times)
    candidates = known(y)
    # Holdout never determines the search family, ordering or fitted parameters.
    extended = min(c["train"] for c in candidates) > 0.05
    if extended:
        candidates.extend(symbolic(y))
        if with_pysr:
            candidates.append(pysr_candidate(y))
    ranked = sorted((c for c in candidates if c), key=lambda c: c["train"])
    kept = [c for c in ranked if c["train"] <= ranked[0]["train"] + 0.035]
    if len(kept) > 1:
        for c in kept:
            c["setup"] = None
    for c in kept:
        if not c["valid"]:
            c["setup"] = None
    return {
        "candidates": kept,
        "ambiguous": len(kept) > 1,
        "extended": extended,
        "version": "vacuum-fit-1",
    }


@router.post("/fit")
def fit(data: Series):
    return search(data)


if __name__ == "__main__":
    import argparse, json

    parser = argparse.ArgumentParser()
    parser.add_argument("--times", type=float, nargs=6, required=True)
    parser.add_argument("--pysr", action="store_true")
    args = parser.parse_args()
    print(
        json.dumps(
            search(Series(times=args.times), args.pysr),
            default=lambda model: model.model_dump(),
            indent=2,
        )
    )
