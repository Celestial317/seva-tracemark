# TraceMarkAI

## Submitted by Team Invictus:
- Palak Jain
- Suravi Jha
- Soumya Sourav Das
- Tushar Mathur
- Sudhanshu Shekhar
- Devyanshi Bansal

Leak-traceable exam papers. Every exam centre receives the same paper, but each centre's copy carries a different mix of semantically equivalent question versions (its hidden fingerprint). If a page leaks, a single phone photo of it is enough to name the centre it came from.

## How it works

1. **Create papers** – the authority generates 5 encrypted papers (one per centre) for the same 10 questions. Each paper gets 3 keys, shown once.
2. **Release** – the authority, superintendent and observer each submit their own key from their own login. When all three are in (within 10 minutes), the superintendent can open and print the PDF (AES-256-GCM, scrypt-derived key).
3. **Trace a leak** – an investigator uploads a photo of a printed page. The server reads it with OCR, matches each question to its version by meaning, and reports the centre with evidence and a confidence level. Weak matches return "inconclusive" and never name a centre.

## Roles

| Role | Can do |
| --- | --- |
| Authority | Create papers, submit the authority key, manage accounts, see activity, trace |
| Superintendent | Submit their key and open the paper, own centre only |
| Observer | Submit their key, own centre only |
| Investigator | Trace photos, see past cases |

The server checks the role on every request. The website works for all roles. Centre staff never see fingerprints.

No model training is needed. Two pretrained models are used:

| Model | Purpose |
| --- | --- |
| RapidOCR (PP-OCR, ONNX) | Read text from the photo |
| `sentence-transformers/all-MiniLM-L6-v2` | Match OCR text to question versions by meaning |

## Tech stack

- Backend: Python 3.12, FastAPI, SQLite, reportlab, cryptography, OpenCV
- Web: React, TypeScript, Vite, Tailwind CSS, served by nginx
- Server: Docker Compose, running in WSL on Windows

## Project layout

```
backend/   FastAPI app, tests, model setup, accuracy simulation, question bank
web/       React website
scripts/   Start the server in WSL, share it on Wi-Fi
```

## Run the server (Docker in WSL)

Install Docker in the WSL distro once (Debian, Ubuntu or Kali with systemd): `sudo apt install docker.io docker-compose docker-buildx`

Copy `.env.example` to `.env` and set the passwords. Then in PowerShell:

```powershell
.\scripts\server.ps1              # add -Distro <name> if yours is not kali-linux
```

Open http://localhost:8080. The accounts in `.env` are created on the first start only; after that, manage them under People. With `TRACEMARK_DEMO_PASSWORD` set, that password signs in `investigator`, `sup-c01` to `sup-c05` and `obs-c01` to `obs-c05`.

To open the website from phones on the same Wi-Fi, run this once per restart in an administrator PowerShell. It prints the address to use:

```powershell
.\scripts\share-on-wifi.ps1
```

## Develop

```bash
cd backend && python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt pytest httpx
python scripts/setup_models.py
python -m pytest tests
uvicorn app.main:app --reload --port 8000

cd web && npm install && npm run dev                                 # http://localhost:5173
```

Accuracy test:

```bash
cd backend && python scripts/simulate.py
```

## Known limits

- Five centres and 10 questions are a demo; real exams have 180+ questions, which makes the fingerprint far stronger.
- Question versions here are authored for the demo; a full product would generate them with a larger model and have subject experts approve them.
- 3-of-3 scrypt-derived keys are a simplification; production would use threshold key sharing on secure hardware with a time window.
- The server speaks plain HTTP, so passwords and keys cross the local network unencrypted. Put it behind HTTPS before real use.
- Submitted keys are held in the memory of one server process; a restart clears them and the holders submit again.
