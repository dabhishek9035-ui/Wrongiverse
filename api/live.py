"""Ephemeral shared playback for the local single-process lab service."""

import secrets, time
from threading import Lock
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from .accounts import guard
from .mechanics import Settings

router = APIRouter(prefix="/v3/live", dependencies=[Depends(guard)])
active = {}
lock = Lock()


class Snapshot(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    setup: Settings
    seed: int = Field(ge=0, le=999999)
    time: float = Field(ge=0, le=120)
    compare: bool
    running: bool
    speed: float = Field(ge=0.25, le=2)


class Key(BaseModel):
    view: str = Field(max_length=64)


class Command(Key):
    host: str = Field(max_length=64, pattern="^[a-zA-Z0-9_-]+$")
    state: Snapshot | None = None


def expire(now):
    for code in list(active):
        if now - active[code][1] > 45:
            del active[code]


@router.post("/start")
def start(s: Snapshot):
    with lock:
        now = time.monotonic()
        expire(now)
        if len(active) >= 32:
            raise HTTPException(429, "Too many active previews.")
        view, host = secrets.token_urlsafe(18), secrets.token_urlsafe(24)
        active[view] = (host, now, s)
        return {"view": view, "host": host}


@router.post("/update")
def update(c: Command):
    with lock:
        now = time.monotonic()
        expire(now)
        if c.view not in active or not secrets.compare_digest(
            active[c.view][0], c.host
        ):
            raise HTTPException(403, "Host session expired.")
        if c.state:
            active[c.view] = (c.host, now, c.state)
        else:
            del active[c.view]
        return {"active": bool(c.state)}


@router.post("/view")
def view(k: Key):
    with lock:
        now = time.monotonic()
        expire(now)
        if k.view not in active:
            raise HTTPException(
                404, "The host has ended this session or the link has expired."
            )
        _, sent, s = active[k.view]
        return {
            **s.model_dump(),
            "time": s.time + (min(now - sent, 1) * s.speed if s.running else 0),
        }
