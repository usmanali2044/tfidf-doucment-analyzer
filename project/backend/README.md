# Backend — Document Intelligence System

FastAPI + **PostgreSQL** service that stores Groups → PCs → Documents, extracts
text from many file formats, and scans documents for keywords using frequency
counting + scikit-learn TF-IDF.

## Requirements

- Python 3.9+
- pip / venv
- A PostgreSQL database (local install, or a managed host like
  [Neon](https://neon.tech), [Supabase](https://supabase.com), or AWS RDS)

## Setup

```bash
cd backend

# 1. Create a virtual environment (first time only)
python3 -m venv venv

# 2. Install dependencies (first time only)
./venv/bin/pip install --upgrade pip
./venv/bin/pip install -r requirements.txt
```

> On Windows use `venv\Scripts\python` instead of `./venv/bin/python`.

## Configure the database

Set `DATABASE_URL` to your Postgres connection string. Most managed providers
expose URLs that start with `postgres://` — the app rewrites those to use the
`psycopg` driver automatically.

```bash
# local Postgres (after `brew install postgresql && createdb docintel`)
export DATABASE_URL="postgresql+psycopg://$USER@localhost:5432/docintel"

# managed (Neon / Supabase / RDS) — paste the URL from your provider
export DATABASE_URL="postgresql+psycopg://user:pw@host/db?sslmode=require"
```

You'll get a clear error on startup if the variable isn't set.

> Tip: drop these into a `backend/.env` file and `source .env` before running.
> `.env` is git-ignored.

## Run

```bash
./venv/bin/uvicorn main:app --reload --port 8000
```

- App: http://localhost:8000
- Interactive API docs (Swagger): http://localhost:8000/docs
- Health check: http://localhost:8000/api/health

The schema is created automatically on first start.

## Dependencies

| Package                        | Purpose                          |
| ------------------------------ | -------------------------------- |
| fastapi, uvicorn[standard]     | Web framework + ASGI server      |
| sqlalchemy                     | ORM over PostgreSQL              |
| psycopg[binary]                | PostgreSQL driver                |
| python-multipart               | File uploads                     |
| pdfplumber                     | PDF text extraction              |
| python-docx                    | Word (.docx) extraction          |
| python-pptx                    | PowerPoint (.pptx) extraction   |
| pandas, openpyxl               | CSV / Excel extraction           |
| scikit-learn                   | TF-IDF ranking                   |

## Project structure

```
backend/
├── main.py            # FastAPI app, CORS, router registration, startup
├── database.py        # PostgreSQL engine + session + init_db()
├── models.py          # ORM models (groups, pcs, documents, scan_sessions, scan_results)
├── schemas.py         # Pydantic request/response models
├── requirements.txt
├── routers/
│   ├── groups.py      # /api/groups            create/list/get/delete groups
│   ├── pcs.py         # /api/groups/{id}/pcs    create PCs; /api/pcs/{id} get/delete
│   ├── files.py       # /api/pcs/{id}/upload    upload files/zip; list/delete docs
│   └── scan.py        # /api/pcs/{id}/scan      start scan; poll session; get results
├── services/
│   ├── extractor.py   # multi-format text extraction + zip handling
│   └── scanner.py     # frequency counting + TF-IDF ranking
└── uploads/           # stored files, one subfolder per PC
```

## API overview

| Method | Path                              | Description                       |
| ------ | --------------------------------- | --------------------------------- |
| GET    | `/api/groups`                     | List groups (with their PCs)      |
| POST   | `/api/groups`                     | Create a group                    |
| DELETE | `/api/groups/{id}`                | Delete a group                    |
| POST   | `/api/groups/{id}/pcs`            | Add a PC to a group               |
| GET    | `/api/pcs/{id}`                   | Get a PC                          |
| DELETE | `/api/pcs/{id}`                   | Delete a PC                       |
| POST   | `/api/pcs/{id}/upload`            | Upload files or a ZIP             |
| GET    | `/api/pcs/{id}/documents`         | List a PC's documents             |
| DELETE | `/api/documents/{id}`             | Delete a document                 |
| DELETE | `/api/pcs/{id}/documents`         | Delete all documents on a PC      |
| POST   | `/api/pcs/{id}/scan`              | Start a scan (background task)    |
| GET    | `/api/sessions/{id}`              | Poll scan session status          |
| GET    | `/api/sessions/{id}/results`      | Get ranked scan results           |
| GET    | `/api/pcs/{id}/sessions`          | Per-PC scan history (enriched)    |
| GET    | `/api/history`                    | Global history with filters       |
| DELETE | `/api/sessions/{id}`              | Delete a scan from history        |

## How scanning works

1. `POST /api/pcs/{id}/scan` with `{"keywords": [...]}` creates a `ScanSession`
   (status `pending`) and immediately returns — the scan runs in a FastAPI
   **BackgroundTask**.
2. The worker counts each keyword's occurrences per document and computes a
   TF-IDF score, persisting one `ScanResult` row per (document, keyword).
3. The frontend polls `GET /api/sessions/{id}/results` every 2 seconds until
   `status == "done"`, then renders the overall summary + per-keyword breakdown.

## Supported file formats

PDF, DOCX, PPTX, TXT, MD, LOG, CSV, TSV, XLSX, XLS, HTML/HTM, JSON, and a
UTF-8 fallback for anything else. ZIP archives are expanded and each supported
file inside is stored as its own document. Extraction failures are recorded per
file (`extract_error`) without aborting the rest of the upload/scan.

## Reset the database

```bash
# Drop and recreate the database, then restart the backend
dropdb docintel && createdb docintel
rm -rf uploads/*
```

Tables are recreated automatically on the next startup.
