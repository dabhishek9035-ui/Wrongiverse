import json, math, sqlite3
from typing import Literal
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from . import accounts, mechanics, agents, discovery, live, projects

load_dotenv(".env.local")
app = FastAPI(title="Wrongiverse")
app.include_router(accounts.router)
app.include_router(agents.router)
app.include_router(discovery.router)
app.include_router(live.router)
app.include_router(projects.router)
DB = Path("trials.sqlite")
laws = ("mass", "size", "equal", "drag")
models = (*laws, "unsure")
Law = Literal["mass", "size", "equal", "drag"]


class Setup(BaseModel):
    law: Law = "mass"
    height: float = Field(default=20, ge=2, le=30)
    mass: tuple[float, float] = (1, 5)
    radius: tuple[float, float] = (0.1, 0.1)
    air: bool = False
    exponent: float = Field(default=0.5, ge=0.25, le=1)

    def checked(self):
        if not all(0.5 <= v <= 10 for v in self.mass) or not all(
            0.05 <= v <= 0.2 for v in self.radius
        ):
            raise HTTPException(422, "Outside chamber limits")
        return self


def impact(s, i, law):
    m, r = s.mass[i], s.radius[i]
    ratio = {"mass": m, "size": r / 0.1}.get(law, 1)
    a = 9.81 * ratio**s.exponent
    if s.air and law != "equal":
        k = 0.5 * 1.225 * 0.47 * math.pi * r * r / m
        return math.acosh(math.exp(k * s.height)) / math.sqrt(a * k)
    return math.sqrt(2 * s.height / a)


def times(s, law):
    return [impact(s, i, law) for i in range(2)]


class Belief(BaseModel):
    text: str = Field(min_length=2, max_length=500)


@app.post("/universes/generate")
def generate(b: Belief):
    proposal = agents.interpret(agents.Claim(text=b.text, room="gravity"))
    if "setup" in proposal:
        proposal["setup"] = Setup.model_validate(
            proposal["setup"].model_dump(exclude={"room"})
        )
    return proposal


def likelihood(s, h):
    if h == "unsure":
        return [1 / 3] * 3
    a, b = times(s, h)
    j = 2 if abs(a - b) < 0.005 else int(b < a)
    return [0.9 if i == j else 0.05 for i in range(3)]


def normalize(p):
    total = sum(p)
    return [x / total for x in p]


def entropy(p):
    return -sum(x * math.log2(x) for x in p if x)


def weights(s, p, choice):
    if choice == 3:
        return p
    return normalize([w * likelihood(s, h)[choice] for w, h in zip(p, models)])


def gain(s, p):
    return entropy(p) - sum(
        sum(w * likelihood(s, h)[j] for w, h in zip(p, models))
        * entropy(weights(s, p, j))
        for j in range(3)
    )


class Trial(BaseModel):
    id: str = Field(pattern=r"^[0-9a-f-]{36}$")
    setup: Setup
    prior: list[float] = Field(min_length=5, max_length=5)
    choice: int = Field(ge=0, le=3)
    reason: str = Field(max_length=500)
    observed: tuple[float, float]
    seen: list[str] = Field(default_factory=list, max_length=8)


@app.post("/predictions")
def predict(t: Trial):
    s = t.setup.checked()
    if not all(0 <= x <= 1 for x in t.prior) or abs(sum(t.prior) - 1) > 0.001:
        raise HTTPException(422, "Invalid hypothesis weights")
    ref = times(s, "drag")
    if any(not math.isclose(x, y, rel_tol=0.01) for x, y in zip(t.observed, ref)):
        raise HTTPException(409, "Reference check failed. Reset the lab.")
    with sqlite3.connect(DB) as db:
        db.execute(
            "create table if not exists trials(id text primary key, payload text, result text)"
        )
        saved = db.execute(
            "select payload,result from trials where id=?", (t.id,)
        ).fetchone()
        if saved:
            if saved[0] != t.model_dump_json():
                raise HTTPException(409, "Trial already recorded")
            return json.loads(saved[1])
        p = weights(s, t.prior, t.choice)
        options = {
            "Mass in vacuum": dict(mass=(1, 5)),
            "Size in vacuum": dict(mass=(1, 1), radius=(0.08, 0.16)),
            "Size in air": dict(mass=(0.5, 0.5), radius=(0.06, 0.2), air=True),
            "Mass in air": dict(mass=(0.5, 8), air=True, radius=(0.18, 0.18)),
        }
        candidates = []
        for name, values in options.items():
            candidate = Setup(law=s.law, exponent=s.exponent, **values)
            if name not in t.seen and any(
                likelihood(s, h) != likelihood(candidate, h) for h in laws
            ):
                candidates.append((gain(candidate, p), name, candidate.model_dump()))
        best = max(candidates, default=None)
        result = dict(
            posterior=p, reference=ref, alternative=times(s, s.law), next=best
        )
        db.execute(
            "insert into trials values(?,?,?)",
            (t.id, t.model_dump_json(), json.dumps(result)),
        )
        return result


@app.post("/tutor/respond")
def tutor(b: Belief):
    result, error = agents.structured(
        "transfer_coach",
        "Ask one short question about the learner’s explanation of lunar free fall. Do not give the answer.",
        {"reflection": b.text},
        {"question": agents.TEXT},
    )
    return {
        "question": (
            result["question"]
            if result
            else "How would adding an atmosphere change your prediction, and why?"
        ),
        "notice": error,
    }


@app.post("/v2/check")
def check(t: mechanics.Trial):
    try:
        return mechanics.evaluate(t)
    except ValueError as e:
        raise HTTPException(409, str(e))


@app.post("/v2/interpret")
def interpret(b: agents.Claim):
    return agents.interpret(b)
