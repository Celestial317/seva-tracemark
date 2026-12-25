"""SQLite storage for users, sessions, the audit trail and trace cases."""
import sqlite3
import time
from contextlib import contextmanager

from .config import DB_PATH

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('authority','superintendent','observer','investigator')),
  centre_id TEXT,
  password TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  at REAL NOT NULL,
  username TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  centre_id TEXT,
  detail TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY,
  at REAL NOT NULL,
  username TEXT NOT NULL,
  image_sha256 TEXT NOT NULL,
  status TEXT NOT NULL,
  centre_id TEXT,
  confidence TEXT,
  result TEXT NOT NULL
);
"""


@contextmanager
def connect():
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        with con:  # commit on success, roll back on error
            yield con
    finally:
        con.close()


def init() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect() as con:
        con.executescript(SCHEMA)


def audit(user: dict, action: str, centre_id: str | None = None, detail: str = "") -> None:
    with connect() as con:
        con.execute("INSERT INTO audit (at, username, role, action, centre_id, detail) VALUES (?,?,?,?,?,?)",
                    (time.time(), user["username"], user["role"], action, centre_id, detail))
