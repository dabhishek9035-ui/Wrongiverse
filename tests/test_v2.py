import json, math, time, uuid
from fastapi.testclient import TestClient
import pytest
from api import accounts as store, mechanics as m
from api.main import app
from api.pilot import synthetic, calibration, summarize, QUESTIONS


@pytest.fixture()
def client(monkeypatch, tmp_path):
    monkeypatch.setattr(store, "DB", tmp_path / "private.sqlite")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    return TestClient(app, headers={"X-WV": "2"})


def signup(client, name="learner"):
    c = dict(name=name, password="private-demo-secret")
    result = client.post("/v2/auth/register", json=c)
    assert result.status_code == 200, result.text
    assert result.json() == dict(name=name, entries=[], policy=None, days=90)
    return c


def make(s=None, policy="adaptive"):
    s = s or m.Motion(law="push", mass=[1, 2])
    config = s.model_dump(mode="json")
    trial = dict(
        setup=config,
        prior=[0.2] * 5,
        choice=0,
        policy=policy,
        observed=[m.value(s, i, m.REAL[s.room]) for i in range(2)],
        alternative=[m.value(s, i, s.law) for i in range(2)],
    )
    return dict(
        version=2,
        id=str(uuid.uuid4()),
        seed=12,
        setup=config,
        kind="trial",
        trial=trial,
        belief="More force",
        reason="A coasts.",
    )


def test_verification(client):
    for s in [
        m.Gravity(law="size", mass=[0.5, 10], radius=[0.05, 0.2], air=True, height=30),
        m.Motion(law="instant", mass=[1, 3]),
        m.Swing(law="heavy", mass=[1, 4], angle=60),
    ]:
        data = make(s)["trial"]
        response = client.post("/v2/check", json=data)
        assert response.status_code == 200
        assert sum(response.json()["posterior"]) == pytest.approx(1)
        data["alternative"][0] += 1
        assert client.post("/v2/check", json=data).status_code == 409
        data["setup"]["law"] = "unsupported"
        assert client.post("/v2/check", json=data).status_code == 422


def test_mechanics():
    s = m.Motion(law="push", mass=[1, 2])
    assert m.coast(s, 0, "inertia") == (4, 4, 14)
    assert m.coast(s, 0, "instant") == (4, 0, 2)
    assert m.coast(s, 0, "push") == pytest.approx([4, 0.4, 8.6])
    p = m.Swing(law="heavy", mass=[1, 4], angle=5)
    assert m.value(p, 0, "ideal") == pytest.approx(
        2 * math.pi * math.sqrt(1.5 / 9.81), rel=0.001
    )
    assert m.value(p, 0, "ideal") == m.value(p, 1, "ideal")
    assert m.value(p, 1, "heavy") < m.value(p, 0, "heavy")


def test_accounts_and_access(client):
    data = make()
    assert client.post("/v2/records", json=data).status_code == 401
    assert TestClient(app).post("/v2/records", json=data).status_code == 403
    c = signup(client)
    a = client.post("/v2/records", json=data)
    assert a.status_code == 200, a.text
    assert client.post("/v2/records", json=data).json() == a.json()
    assert (
        client.post("/v2/records", json={**data, "reason": "overwrite"}).status_code
        == 409
    )
    second = TestClient(app, headers={"X-WV": "2"})
    signup(second, "someone")
    assert second.delete("/v2/records/" + data["id"]).json()["entries"] == []
    assert client.get("/v2/profile").json()["entries"] == [a.json()]
    client.post("/v2/leave/logout")
    assert not client.get("/v2/profile").json()
    assert client.post("/v2/auth/login", json=c).json()["entries"] == [a.json()]
    assert client.post("/v2/leave/delete").status_code == 200
    assert client.post("/v2/auth/login", json=c).status_code == 401
    with store.connection() as db:
        assert db.execute("select count(*) from records").fetchone()[0] == 0


def test_retention_and_consent(client):
    signup(client)

    def prefs(days=90, consent=True):
        return client.post(
            "/v2/preferences", json=dict(days=days, consent=consent)
        ).json()

    policy = prefs()["policy"]
    data = make(policy=policy)
    item = client.post("/v2/records", json=data).json()
    assert item["pilot"] == policy
    later = {
        **data,
        "kind": "reflection",
        "parent": data["id"],
        "id": str(uuid.uuid4()),
        "answer": 2,
        "delayed": True,
        "trial": None,
    }
    assert client.post("/v2/records", json=later).status_code == 409
    with store.connection() as db:
        db.execute("update records set created=created-10*86400")
    assert client.post("/v2/records", json=later).status_code == 200
    assert all(e["pilot"] is None for e in prefs(consent=False)["entries"])
    assert not any(e["kind"] == "trial" for e in prefs(7, False)["entries"])


def test_transfer_summary():
    results = synthetic()
    assert all(not r["indistinguishable"] for r in results.values())
    for room, pair in QUESTIONS.items():
        assert len(pair) == 2 and pair[0]["text"] != pair[1]["text"]
        assert all(0 <= q["correct"] < len(q["options"]) for q in pair)
    trial = make()
    trial.update(
        pilot="fixed", created=time.time() * 1000, result={"posterior": [0.2] * 5}
    )
    answer = {
        **trial,
        "kind": "reflection",
        "answer": 1,
        "parent": trial["id"],
        "delayed": False,
    }
    stats = summarize([trial, answer, {**answer, "answer": 0}])
    assert stats["fixed"]["motion"]["immediate"]["accuracy"] == 1
    assert stats["adaptive"]["motion"]["trials"] == 0
    assert calibration([])["gravity"]["smoothed_agreement"] is None


def test_interpret(client):
    for room, text, expected in [
        ("motion", "Motion needs a push", "push"),
        ("pendulum", "Heavier bobs swing faster", "heavy"),
        ("gravity", "Larger things fall faster", "size"),
    ]:
        response = client.post("/v2/interpret", json={"room": room, "text": text})
        assert response.json()["law"] == expected
