# Document Intelligence System

Organize PCs into **Groups**, upload documents (or ZIPs) to each PC, then scan
them for keywords/tags. Results are ranked by raw keyword frequency and by
scikit-learn **TF-IDF** — with an overall summary and a per-keyword breakdown.

## Features

- **Groups → PCs → Documents** hierarchy.
- Upload individual files **or a ZIP** containing many documents.
- Text extraction for **PDF, DOCX, PPTX, TXT/MD/LOG, CSV/TSV, XLSX/XLS, HTML, JSON** (with a UTF-8 fallback).
- Keyword/tag scanning with preset tags (`confidential`, `top secret`, …) plus custom tags.
- Scans run as a **FastAPI background task**; the UI **polls every 2 seconds** and shows progress.
- Ranked results: 🥇🥈🥉 overall summary + per-keyword breakdown.

## Tech Stack

| Layer            | Technology                                            |
| ---------------- | ----------------------------------------------------- |
| Frontend         | React 19 + Vite + Tailwind CSS v4                     |
| Backend          | FastAPI + Uvicorn                                     |
| Database         | PostgreSQL (SQLAlchemy + psycopg)                     |
| Text extraction  | pdfplumber, python-docx, python-pptx, pandas/openpyxl |
| Keyword engine   | Python regex counter + scikit-learn TF-IDF            |
| Background jobs  | FastAPI BackgroundTasks                               |

## Running

### 1. Backend (port 8000)

```bash
cd backend
python3 -m venv venv          # first time only
./venv/bin/pip install -r requirements.txt   # first time only

# Point at your PostgreSQL database (local or managed)
export DATABASE_URL="postgresql+psycopg://user:pw@host:5432/dbname"

./venv/bin/uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs · See [backend/README.md](backend/README.md)
for the full Postgres setup (local install, Neon, Supabase, RDS, …).

### 2. Frontend (port 5173)

```bash
cd frontend/vite-project
npm install                   # first time only
npm run dev
```

Open http://localhost:5173 — Vite proxies `/api` to the backend on port 8000.

## Project layout

```
backend/
  main.py            # FastAPI app + CORS + routers
  database.py        # PostgreSQL engine/session
  models.py          # groups, pcs, documents, scan_sessions, scan_results
  schemas.py         # Pydantic request/response models
  routers/           # groups.py, pcs.py, files.py, scan.py
  services/
    extractor.py     # multi-format text extraction + zip handling
    scanner.py       # frequency counting + TF-IDF ranking
  uploads/           # stored files (per PC)
frontend/vite-project/
  src/
    api.js
    App.jsx
    pages/           # Dashboard, PCDetail, Results
    components/      # GroupCard, PCCard, FileUpload, KeywordModal, ScanResults, Modal
```
