import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = BASE_DIR / "data"
STORAGE_DIR = Path(os.getenv("TRACEMARK_STORAGE", DATA_DIR))  # runtime files; a volume in Docker
PAPERS_DIR = STORAGE_DIR / "papers"
DB_PATH = STORAGE_DIR / "tracemark.db"
MODELS_DIR = BASE_DIR / "models"
QUESTIONS_PATH = DATA_DIR / "questions.json"
STATE_PATH = STORAGE_DIR / "state.json"
EMBEDDINGS_PATH = STORAGE_DIR / "embeddings.npz"

# Fixed fingerprints for repeatable demos. Unset: every creation gets new, unpredictable ones.
SEED = int(os.environ["TRACEMARK_SEED"]) if os.getenv("TRACEMARK_SEED") else None

CENTRES = [
    ("C-01", "Panipat"),
    ("C-02", "Ludhiana"),
    ("C-03", "Dehradun"),
    ("C-04", "Rohini, Delhi"),
    ("C-05", "Chandigarh"),
]
VERSIONS = ["O", "A", "B", "C"]
N_QUESTIONS = 10
MIN_DIFF_TOTAL = 6
MIN_DIFF_HALF = 3

# accounts
ADMIN_USERNAME = os.getenv("TRACEMARK_ADMIN_USERNAME") or "authority"
ADMIN_PASSWORD = os.getenv("TRACEMARK_ADMIN_PASSWORD", "")  # empty: one is generated and logged on first run
DEMO_PASSWORD = os.getenv("TRACEMARK_DEMO_PASSWORD", "")  # set to also create one account per role and centre
SESSION_HOURS = 12
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

# keys / vault
KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
KEY_LEN = 8
KEY_HOLDERS = ["authority", "superintendent", "observer"]  # user roles, in key order
KEY_WINDOW_SECONDS = 600  # submitted keys are forgotten after this
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**15, 8, 1
MAX_FAILS = 5
LOCKOUT_SECONDS = 60

# OCR
OCR_MIN_CONF = 0.6
OCR_MIN_LINES = 4
OCR_LONG_SIDE = 1400
TRACE_WORKERS = int(os.getenv("TRACEMARK_TRACE_WORKERS") or 2)  # photos read at the same time

# semantic / matcher
MINILM_NAME = "sentence-transformers/all-MiniLM-L6-v2"
MINILM_PATH = MODELS_DIR / "all-MiniLM-L6-v2"
ALIGN_MIN_SIM = 0.45
NUMBER_BONUS = 0.05
DETECT_P = 0.6
TEMPERATURE = 0.25
W_UNIQUE, W_ORDER, W_MEANING, W_FUZZY = 3.0, 2.0, 4.0, 1.0
HIGH_MARGIN, HIGH_MIN_Q = 4.0, 3
MED_MARGIN, MED_MIN_Q = 2.0, 2
