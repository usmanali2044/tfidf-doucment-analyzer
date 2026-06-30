"""PostgreSQL database setup via SQLAlchemy.

DATABASE_URL is read from the environment. For local dev, drop it into
`backend/.env` and it is loaded automatically on startup (python-dotenv).

    DATABASE_URL=postgresql+psycopg://user:pw@host:5432/dbname

Managed providers (Neon, Supabase, RDS) usually expose URLs in the form
"postgres://...". We rewrite that to "postgresql+psycopg://..." so the
right driver is used.
"""
import os
import sys

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Load backend/.env into os.environ *before* we read DATABASE_URL.
# `override=False` means real environment variables still win, so production
# secrets injected by the host take precedence over the local .env file.
_ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
load_dotenv(_ENV_PATH, override=False)

DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    sys.exit(
        "DATABASE_URL is not set. Provide a PostgreSQL connection string, e.g.\n"
        '  export DATABASE_URL="postgresql+psycopg://user:pw@host:5432/dbname"'
    )

# Rewrite managed-provider URLs to use the psycopg driver explicitly.
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,   # drops dead connections silently
    pool_recycle=280,     # stays below typical 5-min idle timeouts
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency that yields a request-scoped session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables and any indexes declared on the models."""
    import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _migrate()


def _backfill_content_hashes(conn) -> None:
    """One-shot backfill of `documents.content_hash` for legacy rows.

    Reads each file from disk and SHA-256s it. Files that no longer exist
    (or aren't readable) are skipped silently — they'll just remain NULL
    and won't ever match the dedupe check, which is the correct behavior.
    """
    import hashlib
    import os
    from sqlalchemy import text

    rows = conn.execute(
        text(
            "SELECT id, filepath FROM documents "
            "WHERE content_hash IS NULL AND filepath IS NOT NULL"
        )
    ).fetchall()
    for row in rows:
        path = row.filepath
        if not path or not os.path.exists(path):
            continue
        h = hashlib.sha256()
        try:
            with open(path, "rb") as f:
                for chunk in iter(lambda: f.read(65536), b""):
                    h.update(chunk)
        except OSError:
            continue
        conn.execute(
            text("UPDATE documents SET content_hash = :h WHERE id = :id"),
            {"h": h.hexdigest(), "id": row.id},
        )


def _migrate():
    """Idempotent in-place schema upgrades on existing databases.

    Postgres-only. Each block is safe to re-run; we just inspect the live
    schema and apply only what's missing. Keeps deployments simple — no
    Alembic for now.
    """
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    if "scan_results" not in existing_tables:
        return  # fresh DB, nothing to migrate

    cols = {c["name"] for c in inspector.get_columns("scan_results")}
    doc_cols = {c["name"] for c in inspector.get_columns("documents")}
    with engine.begin() as conn:
        # 0. documents.relpath — for the folder-tree library view.
        if "relpath" not in doc_cols:
            conn.execute(
                text(
                    "ALTER TABLE documents "
                    "ADD COLUMN relpath VARCHAR DEFAULT ''"
                )
            )
            # Backfill: legacy rows live at the root, so relpath = filename.
            conn.execute(
                text(
                    "UPDATE documents "
                    "SET relpath = filename "
                    "WHERE relpath IS NULL OR relpath = ''"
                )
            )

        # 0b. documents.content_hash — used to dedupe re-uploads.
        if "content_hash" not in doc_cols:
            conn.execute(
                text(
                    "ALTER TABLE documents ADD COLUMN content_hash VARCHAR"
                )
            )
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_documents_content_hash "
                    "ON documents (content_hash)"
                )
            )
            _backfill_content_hashes(conn)
        # 1. Snapshot filename so history survives document deletion.
        if "filename" not in cols:
            conn.execute(
                text(
                    "ALTER TABLE scan_results "
                    "ADD COLUMN filename VARCHAR NOT NULL DEFAULT ''"
                )
            )
            # Backfill from documents where still present.
            conn.execute(
                text(
                    "UPDATE scan_results sr "
                    "SET filename = d.filename "
                    "FROM documents d "
                    "WHERE sr.document_id = d.id "
                    "  AND (sr.filename IS NULL OR sr.filename = '')"
                )
            )

        # 2. Switch scan_results.document_id from CASCADE/NOT NULL to
        #    SET NULL/NULL so deleting a document keeps the history rows.
        conn.execute(
            text(
                "ALTER TABLE scan_results "
                "DROP CONSTRAINT IF EXISTS scan_results_document_id_fkey"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE scan_results "
                "ADD CONSTRAINT scan_results_document_id_fkey "
                "FOREIGN KEY (document_id) REFERENCES documents(id) "
                "ON DELETE SET NULL"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE scan_results "
                "ALTER COLUMN document_id DROP NOT NULL"
            )
        )
