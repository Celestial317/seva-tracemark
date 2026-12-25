"""Role and key-release rules. Run: python -m pytest tests"""
import os
import queue
import re
import tempfile
import threading

os.environ["TRACEMARK_STORAGE"] = tempfile.mkdtemp()
os.environ["TRACEMARK_ADMIN_PASSWORD"] = "authority-pass"
os.environ["TRACEMARK_DEMO_PASSWORD"] = "demo-password"

import numpy as np  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import auth, db, ocr, vault  # noqa: E402
from app.main import app  # noqa: E402

db.init()
auth.bootstrap()
client = TestClient(app)  # not used as a context manager, so the models are not loaded


def sign_in(username, password="demo-password"):
    r = client.post("/api/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def who():
    return {"authority": sign_in("authority", "authority-pass"), "superintendent": sign_in("sup-c01"),
            "observer": sign_in("obs-c01"), "investigator": sign_in("investigator"), "other": sign_in("sup-c02")}


@pytest.fixture
def keys(who):
    r = client.post("/api/papers/create", headers=who["authority"], json={"centres": 5})
    return {k["role"]: k["key"] for k in r.json()["centres"][0]["keys"]}


def submit(who, role, key, centre="C-01"):
    return client.post(f"/api/papers/{centre}/key", headers=who[role], json={"key": key})


def open_paper(who, role="superintendent", centre="C-01"):
    return client.post(f"/api/papers/{centre}/open", headers=who[role])


@pytest.mark.parametrize("method,path,allowed", [
    ("get", "/api/users", {"authority"}),
    ("get", "/api/audit", {"authority"}),
    ("get", "/api/papers", {"authority", "superintendent", "observer"}),
    ("get", "/api/cases", {"authority", "investigator"}),
    ("post", "/api/papers/C-01/open", {"superintendent"}),
    ("post", "/api/trace", {"authority", "investigator"}),
    ("post", "/api/trace/text", {"authority", "investigator"}),
    ("post", "/api/papers/create", {"authority"}),
    ("post", "/api/users", {"authority"}),
])
def test_role_matrix(who, method, path, allowed):
    assert getattr(client, method)(path).status_code == 401
    for role in ("authority", "superintendent", "observer", "investigator"):
        status = getattr(client, method)(path, headers=who[role]).status_code
        assert (status != 403) == (role in allowed), (role, path, status)


def test_every_api_route_needs_a_token():
    samples = {"centre_id": "C-01", "user_id": "1", "case_id": "1"}
    public = {"/api/health", "/api/auth/login"}
    checked = 0
    for route in app.routes:
        if not route.path.startswith("/api") or route.path in public:
            continue
        path = re.sub(r"{(\w+)}", lambda m: samples[m[1]], route.path)
        for method in route.methods:
            assert client.request(method, path).status_code == 401, (method, route.path)
            checked += 1
    assert checked


def fake_pool(monkeypatch, size, create):
    pool = queue.LifoQueue()
    for _ in range(size):
        pool.put(None)
    monkeypatch.setattr(ocr, "_pool", pool)
    monkeypatch.setattr(ocr, "_create", create)
    return pool


def test_ocr_runs_concurrently_without_sharing_an_engine(monkeypatch):
    both_inside = threading.Barrier(2, timeout=5)  # breaks if the two reads do not overlap
    used = []

    class Fake:
        def __call__(self, gray, use_cls):
            used.append(self)
            both_inside.wait()
            return [], None

    pool = fake_pool(monkeypatch, 2, Fake)
    errors = []

    def read():
        try:
            ocr.read_array(np.zeros((2, 2), dtype=np.uint8))
        except Exception as e:
            errors.append(e)

    threads = [threading.Thread(target=read) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(10)
    assert not errors and len(used) == 2 and used[0] is not used[1]
    assert pool.qsize() == 2


def test_ocr_engine_returns_to_the_pool_after_an_error(monkeypatch):
    made = []

    def broken(gray, use_cls):
        raise RuntimeError("read failed")

    def create():
        if not made:
            made.append(None)
            raise RuntimeError("load failed")
        made.append(broken)
        return broken

    pool = fake_pool(monkeypatch, 1, create)
    for message in ("load failed", "read failed", "read failed"):
        with pytest.raises(RuntimeError, match=message):
            ocr.read_array(np.zeros((2, 2), dtype=np.uint8))
        assert pool.qsize() == 1
    assert made == [None, broken]  # the engine that loaded is reused


def test_paper_opens_only_with_all_three_keys(who, keys):
    submit(who, "authority", keys["authority"])
    submit(who, "superintendent", keys["superintendent"])
    assert open_paper(who).status_code == 409
    assert submit(who, "observer", keys["observer"].lower()).json()["ready"]
    r = open_paper(who)
    assert r.status_code == 200 and r.content.startswith(b"%PDF")


def test_wrong_key_clears_the_set_then_locks(who, keys):
    for _ in range(5):
        for role in ("authority", "superintendent"):
            submit(who, role, keys[role])
        submit(who, "observer", "AAAA-AAAA")
        assert open_paper(who).status_code == 403
        assert open_paper(who).status_code in (409, 429)
    assert submit(who, "observer", keys["observer"]).status_code == 429


def test_keys_expire(who, keys, monkeypatch):
    for role, key in keys.items():
        submit(who, role, key)
    monkeypatch.setattr(vault, "KEY_WINDOW_SECONDS", 0)
    assert open_paper(who).status_code == 409


def test_centre_staff_are_confined_to_their_centre(who, keys):
    assert submit(who, "other", keys["superintendent"]).status_code == 403
    assert open_paper(who, "other").status_code == 403
    rows = client.get("/api/papers", headers=who["superintendent"]).json()["centres"]
    assert [r["id"] for r in rows] == ["C-01"] and "code" not in rows[0]


def test_keys_never_reach_disk_or_status(who, keys):
    for role, key in keys.items():
        submit(who, role, key)
    status = client.get("/api/papers", headers=who["authority"]).text
    disk = b"".join(p.read_bytes() for p in vault.STATE_PATH.parent.rglob("*") if p.is_file())
    for key in keys.values():
        for form in (key, key.replace("-", "")):
            assert form not in status and form.encode() not in disk


def test_disabling_an_account_ends_its_session(who):
    new = client.post("/api/users", headers=who["authority"], json={
        "username": "temp.user", "name": "Temp", "role": "observer", "centre_id": "C-03", "password": "temp-password"})
    assert new.status_code == 201
    session = sign_in("temp.user", "temp-password")
    client.patch(f"/api/users/{new.json()['id']}", headers=who["authority"], json={"active": False})
    assert client.get("/api/auth/me", headers=session).status_code == 401
    r = client.post("/api/auth/login", json={"username": "temp.user", "password": "temp-password"})
    assert r.status_code == 401


def test_centre_role_needs_a_centre(who):
    r = client.post("/api/users", headers=who["authority"], json={
        "username": "nocentre", "name": "X", "role": "observer", "password": "temp-password"})
    assert r.status_code == 422


def test_sign_in_lockout():
    for _ in range(5):
        client.post("/api/auth/login", json={"username": "obs-c05", "password": "wrong"})
    r = client.post("/api/auth/login", json={"username": "obs-c05", "password": "demo-password"})
    assert r.status_code == 429
