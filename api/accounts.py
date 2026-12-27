"""Local, same-origin accounts. Evidence is append-only except explicit deletion."""

from contextlib import contextmanager
from hashlib import sha256
import json, os, secrets, sqlite3, time
from typing import Literal
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from pydantic import BaseModel, Field
from .mechanics import Settings, Trial, evaluate

DB = Path(os.environ.get("WV_DB", "observatory.sqlite"))
hasher = PasswordHasher()
DAY = 86400
COOKIE = "wv_session"


def guard(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if (
        request.headers.get("X-WV") != "2"
        or request.headers.get("sec-fetch-site") == "cross-site"
    ):
        raise HTTPException(403, "Open the observatory directly.")


router = APIRouter(prefix="/v2", dependencies=[Depends(guard)])


@contextmanager
def connection():
    db = sqlite3.connect(DB, timeout=8)
    db.row_factory = sqlite3.Row
    try:
        with db:
            db.executescript("""
            PRAGMA foreign_keys=ON;
            CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, secret TEXT, days INTEGER, policy TEXT);
            CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner TEXT REFERENCES users(name) ON DELETE CASCADE, expires INTEGER);
            CREATE TABLE IF NOT EXISTS records(owner TEXT REFERENCES users(name) ON DELETE CASCADE, id TEXT, created INTEGER, data TEXT, PRIMARY KEY(owner,id));
            """)
            now = int(time.time())
            db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
            db.execute(
                "DELETE FROM records WHERE created<=? - 86400*(SELECT days FROM users WHERE name=owner)",
                (now,),
            )
            yield db
    finally:
        db.close()


def token(request):
    return sha256(request.cookies.get(COOKIE, "").encode()).hexdigest()


def user(db, request, required=True):
    row = db.execute(
        "SELECT name,days,policy FROM sessions JOIN users ON users.name=sessions.owner WHERE token=?",
        (token(request),),
    ).fetchone()
    if not row and required:
        raise HTTPException(401, "Sign in again to access this notebook.")
    return dict(row) if row else None


def profile(db, u):
    if not u:
        return None
    data = db.execute(
        "SELECT data FROM records WHERE owner=? ORDER BY created DESC,rowid DESC",
        (u["name"],),
    )
    return {**u, "entries": [json.loads(r[0]) for r in data]}


class Login(BaseModel):
    name: str = Field(pattern="^[a-zA-Z0-9_-]{3,32}$")
    password: str = Field(min_length=10, max_length=128)


@router.post("/auth/{mode}")
def auth(
    mode: Literal["register", "login"], c: Login, request: Request, response: Response
):
    name = c.name.lower()
    with connection() as db:
        if mode == "register":
            try:
                db.execute(
                    "INSERT INTO users VALUES (?,?,90,NULL)",
                    (name, hasher.hash(c.password)),
                )
            except sqlite3.IntegrityError:
                raise HTTPException(409, "This username is already taken.")
        else:
            row = db.execute(
                "SELECT secret FROM users WHERE name=?", (name,)
            ).fetchone()
            try:
                if not row or not hasher.verify(row[0], c.password):
                    raise VerifyMismatchError()
            except VerifyMismatchError:
                raise HTTPException(401, "Invalid username or password.")
        db.execute("DELETE FROM sessions WHERE token=?", (token(request),))
        raw = secrets.token_urlsafe(32)
        db.execute(
            "INSERT INTO sessions VALUES(?,?,?)",
            (sha256(raw.encode()).hexdigest(), name, int(time.time()) + 7 * DAY),
        )
        response.set_cookie(
            COOKIE,
            raw,
            httponly=True,
            samesite="strict",
            secure=os.getenv("WV_SECURE") == "1",
            max_age=7 * DAY,
        )
        return profile(
            db,
            dict(
                db.execute(
                    "SELECT name,days,policy FROM users WHERE name=?", (name,)
                ).fetchone()
            ),
        )


@router.get("/profile")
def read(request: Request):
    with connection() as db:
        return profile(db, user(db, request, False))


class Preferences(BaseModel):
    days: Literal[7, 30, 90, 365]
    consent: bool


@router.post("/preferences")
def prefs(c: Preferences, request: Request):
    with connection() as db:
        u = user(db, request)
        policy = (
            (u["policy"] or secrets.choice(["adaptive", "fixed"]))
            if c.consent
            else None
        )
        db.execute(
            "UPDATE users SET days=?,policy=? WHERE name=?", (c.days, policy, u["name"])
        )
        db.execute(
            "DELETE FROM records WHERE owner=? AND created<=?",
            (u["name"], int(time.time()) - DAY * c.days),
        )
        if not c.consent and u["policy"]:
            db.execute(
                "UPDATE records SET data=json_set(data,'$.pilot',NULL) WHERE owner=?",
                (u["name"],),
            )
        return profile(db, user(db, request))


@router.post("/leave/{mode}")
def leave(mode: Literal["logout", "delete"], request: Request, response: Response):
    with connection() as db:
        if mode == "delete":
            db.execute("DELETE FROM users WHERE name=?", (user(db, request)["name"],))
        else:
            db.execute("DELETE FROM sessions WHERE token=?", (token(request),))
        response.delete_cookie(COOKIE)


class ProjectInfo(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    source: str = Field(max_length=60)
    interpretation: str = Field(max_length=800)
    notice: str | None = Field(default=None, max_length=200)
    revision: int = Field(default=1, ge=1)


class Record(BaseModel):
    id: str = Field(pattern="^[0-9a-f-]{36}$")
    version: Literal[2]
    seed: int = Field(ge=0, le=999999)
    setup: Settings
    belief: str = Field(max_length=500)
    kind: Literal["save", "trial", "reflection", "project"]
    project: ProjectInfo | None = None
    reason: str = Field(default="", max_length=500)
    trial: Trial | None = None
    parent: str | None = Field(default=None, max_length=36)
    answer: int | None = Field(default=None, ge=0, le=2)
    delayed: bool = False


@router.post("/records")
def append(item: Record, request: Request):
    if (item.kind == "project") != bool(item.project) or (
        item.project and (item.trial or item.project.revision != 1)
    ):
        raise HTTPException(422, "Invalid project record.")
    with connection() as db:
        u = user(db, request)
        name = u["name"]
        old = db.execute(
            "SELECT data FROM records WHERE owner=? AND id=?", (name, item.id)
        ).fetchone()
        if old:
            saved = json.loads(old[0])
            if any(saved.get(k) != v for k, v in item.model_dump(mode="json").items()):
                raise HTTPException(409, "Use a new record ID.")
            return saved
        now = int(time.time())
        if item.parent:
            parent = db.execute(
                "SELECT created,data FROM records WHERE owner=? AND id=?",
                (name, item.parent),
            ).fetchone()
            if not parent:
                raise HTTPException(404, "Previous experiment no longer available.")
        if item.kind == "reflection":
            if not item.parent or item.answer is None:
                raise HTTPException(422, "Select an answer.")
            data = json.loads(parent["data"])
            if data["kind"] != "trial" or data["setup"] != item.setup.model_dump(
                mode="json"
            ):
                raise HTTPException(422, "Wrong experiment.")
            if item.delayed and now - parent["created"] < DAY:
                raise HTTPException(409, "Revisit this question after one day.")
        if item.kind == "trial":
            t = item.trial
            if (
                not t
                or t.setup != item.setup
                or t.policy != (u["policy"] or "adaptive")
            ):
                raise HTTPException(422, "Check current notebook settings.")
            try:
                result = evaluate(t)
            except ValueError as e:
                raise HTTPException(409, str(e))
        else:
            result = None
        payload = dict(
            **item.model_dump(mode="json"),
            result=result,
            pilot=u["policy"],
            created=now * 1000
        )
        db.execute(
            "INSERT INTO records VALUES(?,?,?,?)",
            (name, item.id, now, json.dumps(payload, default=lambda o: o.model_dump())),
        )
        return payload


@router.delete("/records/{key}")
def remove(key: str, request: Request):
    with connection() as db:
        name = user(db, request)["name"]
        db.execute(
            "DELETE FROM records WHERE owner=? AND (id=? OR (json_extract(data,'$.kind')='reflection' AND json_extract(data,'$.parent')=?))",
            (name, key, key),
        )
        return profile(db, user(db, request))
