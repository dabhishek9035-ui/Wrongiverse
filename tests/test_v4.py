import uuid
import math
import pytest
from fastapi.testclient import TestClient
from api import accounts, agents, mechanics as m
from api.main import app
from api.impact import Impact, K, forces

BELIEF = "punching a wall asserts more force on our hand then the wall"


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setattr(accounts, "DB", tmp_path / "lab.sqlite")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    return TestClient(app, headers={"X-WV": "2"})


def generate(client, text=BELIEF):
    r = client.post("/v4/projects/generate", json={"text": text})
    assert r.status_code == 200
    return r.json()


def test_generated_cases(client):
    proposal = generate(client)
    assert proposal["project"]["title"] == "Hand vs Wall"
    assert proposal["setup"]["law"] == "striker"
    assert (
        generate(
            client, "Punching a wall puts more force on the wall than on my hand."
        )["setup"]["law"]
        == "target"
    )
    assert (
        generate(client, "The hand exerts more force when it hits a wall.")["setup"][
            "law"
        ]
        == "target"
    )
    assert generate(
        client, "A hammer hits a steel block at 5 m/s. Both feel equal forces."
    )["setup"] == Impact(
        law="reciprocal", a="hammer", b="block", material="steel", speed=5, mass=(2, 5)
    ).model_dump(
        mode="json"
    )
    data = generate(
        client, "When a truck hits a car, the heavier vehicle exerts more force."
    )
    assert data["setup"]["a"] == "truck" and data["setup"]["b"] == "car"
    assert data["setup"]["law"] == "massive"
    assert (
        generate(client, "Heavier satellites orbit faster")["setup"]["room"] == "orbit"
    )
    assert (
        generate(client, "Heavier balls fall faster from 10 m.")["setup"]["height"]
        == 10
    )
    for claim in [
        "How do colours work?",
        "punch a wall",
        BELIEF + " at 700 m/s",
        "The hand does not feel more force than the wall.",
    ]:
        assert "question" in generate(client, claim)


def test_verify_recipient_despite_conflicting_interpretation(client, monkeypatch):
    roles = []

    def respond(role, instructions, data, fields):
        roles.append(role)
        if role == "scene_designer":
            return {
                "moving": "glove",
                "struck": "wall",
                "material": "unspecified",
            }, None
        return {
            "law": "target",
            "medium": "unspecified",
            "interpretation": "Wall feels more",
        }, None

    monkeypatch.setattr(agents, "structured", respond)
    p = generate(client)
    assert p["setup"]["law"] == "striker"
    assert p["project"]["interpretation"] == agents.LABELS["impact"]["striker"]
    assert roles == ["belief_interpreter", "scene_designer"]


def test_force_validation(client):
    s = Impact(law="striker")
    peak = s.speed * math.sqrt(K[s.material] * s.mass[0])
    assert forces(s, "reciprocal") == pytest.approx([peak, peak])
    a, b = forces(s, s.law)
    assert a / b == pytest.approx(1.6)
    trial = dict(
        setup=s.model_dump(),
        observed=[peak, peak],
        alternative=[a, b],
        choice=0,
        prior=[0.2] * 5,
    )
    r = client.post("/v2/check", json=trial).json()
    assert r["correct"] == 2 and r["next"] and sum(r["posterior"]) == pytest.approx(1)
    assert len(set(zip(*(m.signature(cfg) for _, cfg in m.options(s))))) == 4
    feedback = client.post(
        "/v3/agents/coach",
        json={
            "trial": trial,
            "reason": "I thought the hand felt more force because the wall stays still.",
        },
    ).json()
    assert feedback["hypothesis"] == agents.LABELS["impact"]["striker"]
    assert feedback["probeTrial"][2]["b"] == "block"
    other = client.post(
        "/v3/agents/coach",
        json={"trial": trial, "reason": "The wall received more force."},
    ).json()
    assert other["hypothesis"] == agents.LABELS["impact"]["target"]
    assert (
        client.post("/v2/check", json={**trial, "observed": [1, 5]}).status_code == 409
    )
    for changes in [
        {"a": "arbitrary.js"},
        {"speed": -1},
        {"material": "code"},
        {"body": "unexpected"},
        {"ratio": 0},
    ]:
        assert (
            client.post(
                "/v2/check", json={**trial, "setup": {**trial["setup"], **changes}}
            ).status_code
            == 422
        )


def test_private_project_lifecycle(client):
    plan = generate(client)
    record = {
        **plan,
        "id": str(uuid.uuid4()),
        "kind": "project",
        "version": 2,
        "belief": BELIEF,
    }
    assert client.post("/v2/records", json=record).status_code == 401

    def register(c, name):
        r = c.post(
            "/v2/auth/register", json={"name": name, "password": "local-test-fixture"}
        )
        assert r.is_success

    register(client, "first")
    item = client.post("/v2/records", json=record).json()
    assert item["id"] == record["id"]
    assert client.post("/v2/records", json=record).json() == item
    edit = dict(setup={**plan["setup"], "material": "foam"}, revision=1, belief=BELIEF)
    url = "/v4/projects/" + record["id"]
    other = TestClient(app, headers={"X-WV": "2"})
    register(other, "second")
    assert other.put(url, json=edit).status_code == 404
    updated = client.put(url, json=edit).json()
    assert updated["project"]["revision"] == 2
    assert client.put(url, json=edit).status_code == 409
    assert client.get("/v2/profile").json()["entries"][0]["setup"]["material"] == "foam"
    assert client.delete("/v2/records/" + item["id"]).json()["entries"] == []
