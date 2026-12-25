"""Encryption, 3-key release and lockout.

Each key holder submits their own key from their own login. Submitted keys live only in memory, for a short
window; keys and the derived paper key are never written to disk. Needs a single server process."""
import base64
import hashlib
import json
import os
import re
import secrets
import threading
import time

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from . import codebook, pdfgen
from .config import (CENTRES, KEY_ALPHABET, KEY_HOLDERS, KEY_LEN, KEY_WINDOW_SECONDS, LOCKOUT_SECONDS, MAX_FAILS,
                     PAPERS_DIR, SCRYPT_N, SCRYPT_P, SCRYPT_R, STATE_PATH)

_lock = threading.RLock()
_fails: dict[str, tuple[int, float]] = {}  # centre -> (fail_count, locked_until)
_slots: dict[str, dict[str, dict]] = {}  # centre -> role -> {key, by, at}


def normalise_key(k: str) -> str:
    return re.sub(r"[\s-]", "", k).upper()


def fmt_key(k: str) -> str:
    return f"{k[:4]}-{k[4:]}"


def new_key() -> str:
    return "".join(secrets.choice(KEY_ALPHABET) for _ in range(KEY_LEN))


def derive(keys: list[str], salt: bytes) -> bytes:
    joined = "".join(sorted(normalise_key(k) for k in keys))
    return hashlib.scrypt(joined.encode(), salt=salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P,
                          dklen=32, maxmem=128 * 1024 * 1024)


def load_state() -> dict | None:
    return json.loads(STATE_PATH.read_text(encoding="utf-8")) if STATE_PATH.exists() else None


def create_papers(n: int = 5) -> list[dict]:
    """Make n encrypted papers. Returns centres with their 3 keys (the only time keys are visible)."""
    PAPERS_DIR.mkdir(parents=True, exist_ok=True)
    codes = codebook.make_codes(n)
    centres, out, blobs = [], [], {}
    for (cid, city), code in zip(CENTRES[:n], codes):
        keys = [new_key() for _ in KEY_HOLDERS]
        salt, nonce = os.urandom(16), os.urandom(12)
        # plain PDF only ever lives in memory
        blobs[cid] = nonce + AESGCM(derive(keys, salt)).encrypt(nonce, pdfgen.render_pdf(code), None)
        centres.append({"id": cid, "city": city, "code": code, "salt": base64.b64encode(salt).decode()})
        out.append({"id": cid, "city": city, "code": code,
                    "keys": [{"role": r, "key": fmt_key(k)} for r, k in zip(KEY_HOLDERS, keys)]})
    with _lock:
        for cid, blob in blobs.items():
            (PAPERS_DIR / f"{cid}.pdf.enc").write_bytes(blob)
        STATE_PATH.write_text(json.dumps({"centres": centres}, indent=2), encoding="utf-8")
        _fails.clear()
        _slots.clear()
    return out


class Locked(Exception):
    def __init__(self, seconds: int):
        self.seconds = seconds


class BadKeys(Exception):
    pass


class MissingKeys(Exception):
    pass


def _centre(centre_id: str) -> dict:
    centre = next((c for c in (load_state() or {}).get("centres", []) if c["id"] == centre_id), None)
    if centre is None:
        raise KeyError(centre_id)
    return centre


def _live_slots(centre_id: str) -> dict[str, dict]:
    cutoff = time.time() - KEY_WINDOW_SECONDS
    slots = {r: s for r, s in _slots.get(centre_id, {}).items() if s["at"] > cutoff}
    _slots[centre_id] = slots
    return slots


def _locked_for(centre_id: str) -> int:
    left = _fails.get(centre_id, (0, 0.0))[1] - time.time()
    return int(left) + 1 if left > 0 else 0


def release_status(centre_id: str) -> dict:
    """Who has submitted a key, never the keys themselves."""
    with _lock:
        slots, now = _live_slots(centre_id), time.time()
        return {
            "slots": [{"role": r, "submitted": r in slots, "by": slots[r]["by"] if r in slots else None,
                       "expires_in": int(slots[r]["at"] + KEY_WINDOW_SECONDS - now) if r in slots else None}
                      for r in KEY_HOLDERS],
            "ready": len(slots) == len(KEY_HOLDERS),
            "locked_for": _locked_for(centre_id),
        }


def submit_key(centre_id: str, role: str, key: str, by: str) -> None:
    _centre(centre_id)
    with _lock:
        if wait := _locked_for(centre_id):
            raise Locked(wait)
        _live_slots(centre_id)[role] = {"key": normalise_key(key), "by": by, "at": time.time()}


def open_paper(centre_id: str) -> bytes:
    """Decrypt with the three submitted keys. A wrong set clears all of them."""
    with _lock:
        centre = _centre(centre_id)
        if wait := _locked_for(centre_id):
            raise Locked(wait)
        slots = _live_slots(centre_id)
        if len(slots) < len(KEY_HOLDERS):
            raise MissingKeys()
        blob = (PAPERS_DIR / f"{centre_id}.pdf.enc").read_bytes()
        try:
            key = derive([s["key"] for s in slots.values()], base64.b64decode(centre["salt"]))
            pdf = AESGCM(key).decrypt(blob[:12], blob[12:], None)
        except InvalidTag:
            _slots.pop(centre_id, None)
            count = _fails.get(centre_id, (0, 0.0))[0] + 1
            _fails[centre_id] = (0, time.time() + LOCKOUT_SECONDS) if count >= MAX_FAILS else (count, 0.0)
            raise BadKeys()
        _fails.pop(centre_id, None)
        return pdf
