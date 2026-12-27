import json, math
import pytest
import httpx
from fastapi.testclient import TestClient
from api import agents, live, mechanics as m
from api.discovery import Series, search
from api.main import app
from api.orbits import Orbit, minutes
from api.policies import benchmark


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    live.active.clear()
    return TestClient(app, headers={"X-WV": "2"})


def test_angular_period(client):
    s = Orbit(law="synchronous")
    assert minutes(s, 0, "kepler") == pytest.approx(165.86690084, rel=1e-5)
    assert m.expected(s, "synchronous") == 0
    assert m.expected(s, "uniform") == 1
    assert m.expected(s, "kepler") == 2
    t = m.Trial(
        setup=s,
        prior=[0.2] * 5,
        choice=0,
        observed=tuple(minutes(s, i, "kepler") for i in (0, 1)),
        alternative=tuple(minutes(s, i, s.law) for i in (0, 1)),
    )
    res = m.evaluate(t)
    assert res["next"] and res["correct"] == 2
    t.observed = (1, 2)
    assert (
        client.post(
            "/v3/agents/coach",
            json={"trial": t.model_dump(), "belief": "test", "reason": "test"},
        ).status_code
        == 409
    )
    with pytest.raises(ValueError):
        Orbit(law="kepler", axis=[0, 1])


def test_discovery(client):
    values = [2.4, 2.02, 1.70, 1.43, 1.20, 1.29]
    fit = search(Series(times=values))["candidates"][0]
    assert fit["setup"].exponent == 0.5
    held = search(Series(times=values[:-1] + [2.4]))["candidates"][0]
    assert held["train"] == fit["train"] and held["formula"] == fit["formula"]
    assert held["setup"] is None
    novel = search(Series(times=[1.97, 2.02, 2.12, 2.32, 2.73, 2.52]))
    assert novel["extended"] and novel["candidates"][0]["valid"]
    assert novel["candidates"][0]["setup"] is None
    assert client.post("/v3/discovery/fit", json={"times": [0] * 6}).status_code == 422


def test_agent_failure_modes(client, monkeypatch):
    def call():
        return client.post(
            "/v3/agents/interpret", json={"text": "Heavier satellites orbit faster"}
        ).json()

    assert call()["law"] == "payload"
    monkeypatch.setenv("OPENAI_API_KEY", "test-private")

    def mock(code, body):
        monkeypatch.setattr(
            agents.httpx, "post", lambda *a, **kw: httpx.Response(code, json=body)
        )

    mock(401, {"error": "test-private"})
    res = call()
    assert "401" in res["notice"] and "test-private" not in str(res)
    mock(
        200,
        {
            "status": "completed",
            "output": [
                {
                    "type": "message",
                    "content": [{"type": "output_text", "text": '{"law":"bad"}'}],
                }
            ],
        },
    )
    assert call()["source"] == "Local rules"
    mock(200, {"status": "incomplete"})
    assert "Incomplete" in call()["notice"]
    assert "test-private" not in str(client.get("/v3/agents/status").json())


def test_live_roles_and_data(client, monkeypatch):
    state = dict(
        setup=Orbit(law="payload").model_dump(),
        seed=3,
        time=2,
        compare=False,
        running=True,
        speed=1,
    )
    assert (
        client.post("/v3/live/start", json={**state, "reason": "private"}).status_code
        == 422
    )
    keys = client.post("/v3/live/start", json=state).json()
    assert "host" in keys
    read = lambda: client.post("/v3/live/view", json={"view": keys["view"]})
    write = lambda **kw: client.post("/v3/live/update", json={**keys, **kw})
    assert "host" not in read().json()
    assert write(host="wrong").status_code == 403
    assert write(state={**state, "time": 3, "running": False}).is_success
    assert read().json()["time"] == 3
    assert write().is_success and read().status_code == 404
    keys = client.post("/v3/live/start", json=state).json()
    code = keys["view"]
    live.active[code] = (keys["host"], -100, state)
    assert read().status_code == 404


def test_research_is_offline():
    args = dict(episodes=32, tests=20, seed=77)
    result = benchmark(Orbit(law="payload"), **args)
    assert result == benchmark(Orbit(law="payload"), **args)
    assert set(result) == {"fixed", "gain", "learned"}
    assert all(0 <= r["transfer"] <= 1 for r in result.values())
    assert "learned" not in str(m.Trial.model_json_schema()["properties"]["policy"])


def test_grounded_plans_and_probe(client, monkeypatch):
    res = agents.interpret(
        agents.Claim(
            text="Heavier objects fall faster. Drop 2 kg and 8 kg from 12 m in vacuum."
        )
    )
    assert res["setup"].height == 12 and res["setup"].mass == (2, 8)
    pair = agents.with_measurements(
        Orbit(law="synchronous"), "2 and 7 kg at 10,000 vs 20,000 km"
    )
    assert pair.axis == (10000, 20000) and pair.mass == (2, 7)
    assert "question" in agents.interpret(
        agents.Claim(text="Heavier objects fall faster from 300 m")
    )
    monkeypatch.setattr(
        agents,
        "structured",
        lambda *args: (
            {
                "hypothesis": "mass",
                "answer": "Test this.",
                "probe": "What about vacuum?",
            },
            None,
        ),
    )
    s = m.Gravity(law="drag", mass=(1, 5), air=True)
    ref = [m.value(s, i, "drag") for i in range(2)]
    alt = [m.value(s, i, s.law) for i in range(2)]
    t = m.Trial(setup=s, choice=1, prior=[0.2] * 5, observed=ref, alternative=alt)
    reply = agents.coach(
        agents.Conversation(trial=t, reason="Heavy wins", belief="Gravity with drag")
    )
    assert m.expected(s, "drag") == 1
    probe = reply["probeTrial"][2]
    assert probe.law == "mass" and s.law == "drag"
    assert m.expected(probe, "mass") != m.expected(probe, "drag")
    blank = agents.coach(agents.Conversation(trial=t, reason="", belief="Heavy wins"))
    assert blank["probeTrial"] is None
    assert blank["hypothesis"] == "Insufficient evidence"


def test_correct_prediction_for_different_reason(client, monkeypatch):
    s = Orbit(law="payload", mass=(4, 1), axis=(14000, 14000))
    t = m.Trial(
        setup=s,
        choice=0,
        prior=[0.2] * 5,
        observed=[minutes(s, i, "kepler") for i in (0, 1)],
        alternative=[minutes(s, i, "payload") for i in (0, 1)],
    )

    def classify(role, instructions, data, fields):
        assert data["reference_AB"][0] == data["reference_AB"][1]
        assert "claim" not in data and "student_universe_AB" not in data
        assert '"law"' not in json.dumps(data)
        assert data["learner_reason"] == "Same time regardless of distance."
        return {
            "hypothesis": "synchronous",
            "answer": "Test it.",
            "probe": "Why?",
        }, None

    monkeypatch.setattr(agents, "structured", classify)
    reply = client.post(
        "/v3/agents/coach",
        json={
            "trial": t.model_dump(),
            "reason": "Same time regardless of distance.",
        },
    ).json()
    assert "cannot distinguish" in reply["evidence"]
    new = Orbit.model_validate(reply["probeTrial"][2])
    assert new.law == "synchronous" and new.axis[0] != new.axis[1]
    assert m.expected(new, new.law) != m.expected(new, "kepler")
