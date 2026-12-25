"""Accounts, password hashing, sessions and the role check used by every route."""
import base64
import hashlib
import hmac
import logging
import os
import secrets
import sqlite3
import time

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import db
from .config import (ADMIN_PASSWORD, ADMIN_USERNAME, CENTRES, DEMO_PASSWORD, LOCKOUT_SECONDS, MAX_FAILS,
                     SCRYPT_N, SCRYPT_P, SCRYPT_R, SESSION_HOURS)

log = logging.getLogger("uvicorn.error")

ROLES = ("authority", "superintendent", "observer", "investigator")
CENTRE_ROLES = ("superintendent", "observer")
_fails: dict[str, tuple[int, float]] = {}  # username -> (fail_count, locked_until)
_bearer = HTTPBearer(auto_error=False)


# ---------- passwords ----------
def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P,
                          dklen=32, maxmem=128 * 1024 * 1024)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    return f"{base64.b64encode(salt).decode()}${base64.b64encode(_scrypt(password, salt)).decode()}"


def verify_password(password: str, stored: str) -> bool:
    salt, digest = (base64.b64decode(p) for p in stored.split("$"))
    return hmac.compare_digest(_scrypt(password, salt), digest)


_DUMMY = hash_password(secrets.token_hex(8))  # unknown usernames take as long as known ones


# ---------- users ----------
def public(u) -> dict:
    return {"id": u["id"], "username": u["username"], "name": u["name"], "role": u["role"],
            "centre_id": u["centre_id"], "active": bool(u["active"])}


def create_user(username: str, name: str, role: str, centre_id: str | None, password: str) -> dict:
    if role in CENTRE_ROLES:
        if centre_id not in {c for c, _ in CENTRES}:
            raise HTTPException(422, "Choose a centre for this role.")
    else:
        centre_id = None
    try:
        with db.connect() as con:
            cur = con.execute(
                "INSERT INTO users (username, name, role, centre_id, password, created_at) VALUES (?,?,?,?,?,?)",
                (username, name, role, centre_id, hash_password(password), time.time()))
            return public(con.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone())
    except sqlite3.IntegrityError:
        raise HTTPException(409, "That username is already taken.")


def list_users() -> list[dict]:
    with db.connect() as con:
        return [public(u) for u in con.execute("SELECT * FROM users ORDER BY role, username")]


def update_user(user_id: int, active: bool | None, password: str | None) -> dict:
    """Any change signs the account out everywhere."""
    with db.connect() as con:
        if active is not None:
            con.execute("UPDATE users SET active = ? WHERE id = ?", (int(active), user_id))
        if password is not None:
            con.execute("UPDATE users SET password = ? WHERE id = ?", (hash_password(password), user_id))
        con.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
        row = con.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "No such user.")
    _fails.pop(row["username"].lower(), None)
    return public(row)


def bootstrap() -> None:
    """First run only: make the authority account, plus demo accounts when a demo password is set."""
    if list_users():
        return
    password = ADMIN_PASSWORD or secrets.token_urlsafe(12)
    create_user(ADMIN_USERNAME, "Exam Authority", "authority", None, password)
    if not ADMIN_PASSWORD:
        log.warning("Created authority account '%s' with password: %s", ADMIN_USERNAME, password)
    if DEMO_PASSWORD:
        create_user("investigator", "Investigator", "investigator", None, DEMO_PASSWORD)
        for cid, city in CENTRES:
            short = cid.replace("-", "").lower()
            create_user(f"sup-{short}", f"Superintendent, {city}", "superintendent", cid, DEMO_PASSWORD)
            create_user(f"obs-{short}", f"Observer, {city}", "observer", cid, DEMO_PASSWORD)


# ---------- sessions ----------
def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def login(username: str, password: str) -> dict:
    key, now = username.lower(), time.time()
    count, until = _fails.get(key, (0, 0.0))
    if until > now:
        wait = int(until - now) + 1
        raise HTTPException(429, f"Too many attempts. Try again in {wait} seconds.", {"Retry-After": str(wait)})
    with db.connect() as con:
        row = con.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    ok = verify_password(password, row["password"] if row else _DUMMY)
    if not (row and ok and row["active"]):
        if row:  # only real accounts are tracked, so junk usernames cannot fill memory
            count += 1
            _fails[key] = (0, now + LOCKOUT_SECONDS) if count >= MAX_FAILS else (count, 0.0)
            db.audit(row, "sign-in failed", row["centre_id"])
        raise HTTPException(401, "Wrong username or password.")
    _fails.pop(key, None)
    token = secrets.token_urlsafe(32)
    with db.connect() as con:
        con.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
        con.execute("INSERT INTO sessions VALUES (?,?,?)", (_token_hash(token), row["id"], now + SESSION_HOURS * 3600))
    db.audit(row, "signed in", row["centre_id"])
    return {"token": token, "user": public(row)}


def logout(token: str) -> None:
    with db.connect() as con:
        con.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))


def change_password(user: dict, current: str, new: str) -> None:
    with db.connect() as con:
        stored = con.execute("SELECT password FROM users WHERE id = ?", (user["id"],)).fetchone()["password"]
    if not verify_password(current, stored):
        raise HTTPException(403, "The current password is wrong.")
    update_user(user["id"], None, new)


# ---------- dependencies ----------
def bearer_token(cred: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> str:
    if cred is None:
        raise HTTPException(401, "Sign in to continue.")
    return cred.credentials


def current_user(token: str = Depends(bearer_token)) -> dict:
    with db.connect() as con:
        row = con.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1", (_token_hash(token), time.time())).fetchone()
    if row is None:
        raise HTTPException(401, "Your session has ended. Sign in again.")
    return public(row)


def require(*roles: str):
    def check(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "Your role cannot do this.")
        return user
    return check
