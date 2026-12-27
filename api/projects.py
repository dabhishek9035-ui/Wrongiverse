"""Generate declarative projects. The normal notebook owns storage and retention."""

from fastapi import APIRouter, Depends, Request, HTTPException
from pydantic import BaseModel, Field
from . import agents, accounts, mechanics
from .impact import OBJECTS
import json, secrets

router = APIRouter(prefix="/v4/projects", dependencies=[Depends(accounts.guard)])
TITLES = {
    "gravity": "Free fall",
    "motion": "The coasting cart",
    "pendulum": "Pendulum timing",
    "orbit": "Satellite orbits",
}


def title(setup):
    if setup.room == "impact":
        return OBJECTS[setup.a] + " vs " + OBJECTS[setup.b]
    return TITLES[setup.room] + " · " + agents.LABELS[setup.room][setup.law]


class Input(BaseModel):
    text: str = Field(min_length=2, max_length=500)


@router.post("/generate")
def generate(c: Input):
    plan = agents.interpret(agents.Claim(text=c.text))
    if "setup" not in plan:
        return plan
    s = plan["setup"]
    # Validate both the derived experiment and its reference before saving.
    real = mechanics.REAL[s.room]
    for rule in (real, s.law):
        for i in (0, 1):
            value = mechanics.value(s, i, rule)
            if not 0 <= value < 1e9:
                raise HTTPException(
                    422, "These conditions exceed the simulator limits."
                )
    return dict(
        setup=s,
        seed=secrets.randbelow(999999) + 1,
        project=accounts.ProjectInfo(
            title=title(s),
            source=plan["source"],
            interpretation=plan["interpretation"],
            notice=plan.get("notice"),
        ),
    )


class Revision(BaseModel):
    setup: mechanics.Settings
    belief: str = Field(min_length=1, max_length=500)
    revision: int = Field(ge=1)


@router.put("/{key}")
def revise(key: str, c: Revision, request: Request):
    with accounts.connection() as db:
        name = accounts.user(db, request)["name"]
        row = db.execute(
            "SELECT data FROM records WHERE owner=? AND id=?", (name, key)
        ).fetchone()
        if not row or (item := json.loads(row["data"]))["kind"] != "project":
            raise HTTPException(404, "This project is no longer available.")
        if item["setup"]["room"] != c.setup.room:
            raise HTTPException(
                422, "Generate a separate project for a new simulation type."
            )
        info = item["project"]
        if info["revision"] != c.revision:
            raise HTTPException(
                409, "This project changed elsewhere. Reopen it before editing."
            )
        info.update(revision=c.revision + 1, title=title(c.setup))
        item.update(setup=c.setup.model_dump(mode="json"), belief=c.belief)
        db.execute(
            "UPDATE records SET data=? WHERE owner=? AND id=?",
            (json.dumps(item), name, key),
        )
        return item
