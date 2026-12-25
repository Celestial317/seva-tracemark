"""Sign-in and role checks. Run from backend/: python -m pytest tests"""
import os
import tempfile

os.environ["TRACEMARK_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["TRACEMARK_ADMIN_PASSWORD"] = "authority-pass"
os.environ["TRACEMARK_DEMO_PASSWORD"] = "demo-password"

import pytest  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import auth, db  # noqa: E402
from app.main import app  # noqa: E402

db.init()
auth.bootstrap()
client = TestClient(app)  # not used as a context manager, so the models are not loaded


def sign_in(username, password="demo-password"):
    return client.post("/api/auth/login", json={"username": username, "password": password})


def test_session_ends_on_logout():
    r = sign_in("sup-c01")
    assert r.json()["user"]["role"] == "superintendent" and r.json()["user"]["centre_id"] == "C-01"
    session = {"Authorization": f"Bearer {r.json()['token']}"}
    assert client.get("/api/auth/me", headers=session).status_code == 200
    assert client.post("/api/auth/logout", headers=session).status_code == 204
    assert client.get("/api/auth/me", headers=session).status_code == 401
    assert client.get("/api/auth/me").status_code == 401


def test_require_checks_the_role():
    user = sign_in("investigator").json()["user"]
    assert auth.require("investigator")(user) == user
    with pytest.raises(HTTPException) as e:
        auth.require("authority")(user)
    assert e.value.status_code == 403


def test_lockout_after_five_wrong_passwords():
    assert [sign_in("obs-c05", "wrong").status_code for _ in range(5)] == [401] * 5
    assert sign_in("obs-c05").status_code == 429
