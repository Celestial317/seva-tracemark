import hashlib
import json
import logging
import time
from contextlib import asynccontextmanager

import numpy as np
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.responses import Response

from . import auth, db, matcher, ocr, vault
from .config import CENTRES, MAX_UPLOAD_BYTES
from .schemas import CreateBody, KeyBody, LoginBody, PasswordBody, TraceTextBody, UserBody, UserPatch

log = logging.getLogger("tracemark")
READY = {"ocr": False, "semantic": False}


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    auth.bootstrap()
    try:
        matcher.index()  # loads MiniLM, builds/reads the embedding cache
        warm = "Q1. A car accelerates uniformly from rest to 20 m/s in 5 s. What distance does it cover?\n(1) 40 m\n(2) 50 m"
        matcher.trace_text(warm,
                           [{"id": "W-1", "city": "-", "code": "OOOOOOOOOO"}, {"id": "W-2", "city": "-", "code": "AAAAAAAAAA"}])
        READY["semantic"] = True
    except Exception:
        log.exception("MiniLM failed to load")
    try:
        ocr.read_array(np.full((120, 400), 255, dtype=np.uint8))
        READY["ocr"] = True
    except Exception:
        log.exception("RapidOCR failed to load")
    yield


app = FastAPI(title="TraceMark", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"ok": READY["ocr"] and READY["semantic"], "ocr": READY["ocr"], "semantic": READY["semantic"]}


# ---------- accounts ----------
@app.post("/api/auth/login")
def login(body: LoginBody):
    return auth.login(body.username.strip(), body.password)


@app.post("/api/auth/logout", status_code=204)
def logout(token: str = Depends(auth.bearer_token)):
    auth.logout(token)


@app.get("/api/auth/me")
def me(user: dict = Depends(auth.current_user)):
    return user


@app.post("/api/auth/password", status_code=204)
def password(body: PasswordBody, user: dict = Depends(auth.current_user)):
    auth.change_password(user, body.current, body.new)
    db.audit(user, "changed password", user["centre_id"])


@app.get("/api/users")
def users(_: dict = Depends(auth.require("authority"))):
    return {"users": auth.list_users(), "centres": [{"id": c, "city": city} for c, city in CENTRES]}


@app.post("/api/users", status_code=201)
def add_user(body: UserBody, user: dict = Depends(auth.require("authority"))):
    new = auth.create_user(body.username, body.name.strip(), body.role, body.centre_id, body.password)
    db.audit(user, "created account", new["centre_id"], f"{new['username']} ({new['role']})")
    return new


@app.patch("/api/users/{user_id}")
def edit_user(user_id: int, body: UserPatch, user: dict = Depends(auth.require("authority"))):
    if user_id == user["id"]:
        raise HTTPException(409, "You cannot change your own account here. Use Change password.")
    changed = auth.update_user(user_id, body.active, body.password)
    if body.active is not None:
        db.audit(user, "enabled account" if body.active else "disabled account", changed["centre_id"], changed["username"])
    if body.password is not None:
        db.audit(user, "reset password", changed["centre_id"], changed["username"])
    return changed


@app.get("/api/audit")
def audit_log(_: dict = Depends(auth.require("authority"))):
    with db.connect() as con:
        return {"events": [dict(r) for r in con.execute("SELECT * FROM audit ORDER BY id DESC LIMIT 200")]}


# ---------- papers ----------
@app.post("/api/papers/create")
def create(body: CreateBody | None = None, user: dict = Depends(auth.require("authority"))):
    out = vault.create_papers(body.centres if body else 5)
    db.audit(user, "created papers", detail=f"{len(out)} centres")
    return {"centres": out}


@app.get("/api/papers")
def papers(user: dict = Depends(auth.require("authority", *auth.CENTRE_ROLES))):
    """Centre staff see only their own centre, and never its fingerprint."""
    rows = []
    for c in (vault.load_state() or {}).get("centres", []):
        if user["role"] in auth.CENTRE_ROLES and c["id"] != user["centre_id"]:
            continue
        row = {"id": c["id"], "city": c["city"], **vault.release_status(c["id"])}
        if user["role"] == "authority":
            row["code"] = c["code"]
        rows.append(row)
    return {"created": bool(rows), "centres": rows}


def _own_centre(centre_id: str, user: dict) -> None:
    if user["role"] in auth.CENTRE_ROLES and centre_id != user["centre_id"]:
        raise HTTPException(403, "This is not your centre.")


def _locked(e: vault.Locked) -> HTTPException:
    return HTTPException(429, f"Too many wrong key sets. Try again in {e.seconds} seconds.", {"Retry-After": str(e.seconds)})


@app.post("/api/papers/{centre_id}/key")
def submit_key(centre_id: str, body: KeyBody, user: dict = Depends(auth.require("authority", *auth.CENTRE_ROLES))):
    _own_centre(centre_id, user)
    try:
        vault.submit_key(centre_id, user["role"], body.key, user["name"])
    except KeyError:
        raise HTTPException(404, "No paper has been created for this centre.")
    except vault.Locked as e:
        raise _locked(e)
    db.audit(user, "submitted key", centre_id)
    return vault.release_status(centre_id)


@app.post("/api/papers/{centre_id}/open")
def open_paper(centre_id: str, user: dict = Depends(auth.require("superintendent"))):
    _own_centre(centre_id, user)
    try:
        pdf = vault.open_paper(centre_id)
    except KeyError:
        raise HTTPException(404, "No paper has been created for this centre.")
    except vault.Locked as e:
        raise _locked(e)
    except vault.MissingKeys:
        raise HTTPException(409, "All three keys are needed before the paper opens.")
    except vault.BadKeys:
        db.audit(user, "wrong key set", centre_id)
        raise HTTPException(403, "These keys do not open this paper. All three holders must submit again.")
    db.audit(user, "opened paper", centre_id)
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="{centre_id}.pdf"', "Cache-Control": "no-store"})


# ---------- tracing ----------
tracer = auth.require("authority", "investigator")


def _centres() -> list[dict]:
    state = vault.load_state()
    if not state:
        raise HTTPException(409, "No papers have been created yet.")
    return [{"id": c["id"], "city": c["city"], "code": c["code"]} for c in state["centres"]]


def _save_case(user: dict, digest: str, result: dict) -> dict:
    top = result["top"] or {}
    with db.connect() as con:
        result["case_id"] = con.execute(
            "INSERT INTO cases (at, username, image_sha256, status, centre_id, confidence, result) VALUES (?,?,?,?,?,?,?)",
            (time.time(), user["username"], digest, result["status"], top.get("centre"), result.get("confidence"),
             json.dumps(result))).lastrowid
    db.audit(user, "traced a photo", top.get("centre"), f"case {result['case_id']}: {result['status']}")
    return result


@app.post("/api/trace")
def trace(image: UploadFile = File(...), user: dict = Depends(tracer)):
    centres = _centres()
    data = image.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "That photo is larger than 15 MB.")
    try:
        read = ocr.read_photo(data)
    except Exception:
        log.exception("photo could not be read")
        raise HTTPException(400, "That file could not be read as an image.")
    steps = {"page_found": read["page_found"], "text_read": round(read["mean_confidence"], 3)}
    if read["retake"]:
        result = {"status": "retake", "message": ocr.RETAKE_MESSAGE, "top": None, "ranking": [], "questions": [],
                  "steps": steps}
    else:
        result = matcher.trace_text(read["text"], centres)
        result["steps"] = {**steps, **result["steps"]}
    result["ocr"] = {"text": read["text"], "confidence": round(read["mean_confidence"], 3), "lines": read["line_count"]}
    if result["status"] == "retake":
        return result
    return _save_case(user, hashlib.sha256(data).hexdigest(), result)


@app.post("/api/trace/text")
def trace_text(body: TraceTextBody, _: dict = Depends(tracer)):
    result = matcher.trace_text(body.text, _centres())
    result["steps"] = {"page_found": True, "text_read": 1.0, **result["steps"]}
    return result


@app.get("/api/cases")
def cases(_: dict = Depends(tracer)):
    with db.connect() as con:
        return {"cases": [dict(r) for r in con.execute(
            "SELECT id, at, username, status, centre_id, confidence FROM cases ORDER BY id DESC LIMIT 100")]}


@app.get("/api/cases/{case_id}")
def case(case_id: int, _: dict = Depends(tracer)):
    with db.connect() as con:
        row = con.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "No such case.")
    return {**dict(row), "result": {**json.loads(row["result"]), "case_id": row["id"]}}
