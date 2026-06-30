"""Scan endpoints: start (background), poll status, fetch results."""
import json
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

import models
import schemas
from database import SessionLocal, get_db
from services import scanner

router = APIRouter(prefix="/api", tags=["scan"])


def _run_scan(session_id: int, document_ids=None):
    """Background worker. Uses its own DB session (request session is gone).

    If document_ids is given, only those documents are scanned; otherwise all
    documents on the PC are scanned.
    """
    db = SessionLocal()
    try:
        session = db.get(models.ScanSession, session_id)
        if not session:
            return
        session.status = "running"
        session.progress = "Loading documents..."
        db.commit()

        keywords = json.loads(session.keywords_used or "[]")
        query = db.query(models.Document).filter(
            models.Document.pc_id == session.pc_id
        )
        if document_ids:
            query = query.filter(models.Document.id.in_(document_ids))
        docs = query.order_by(models.Document.created_at).all()

        documents = [
            {"id": d.id, "filename": d.filename, "text": d.extracted_text or ""}
            for d in docs
        ]
        formats = sorted({(d.filetype or "?") for d in docs})
        session.doc_count = len(documents)
        session.file_formats = json.dumps(formats)
        session.progress = f"Scanning {len(documents)} documents for {len(keywords)} keywords..."
        db.commit()

        result = scanner.scan(documents, keywords)

        # Snapshot filenames so history survives later document deletion.
        filename_by_id = {d["id"]: d["filename"] for d in documents}

        total_hits = 0
        for row in result["rows"]:
            total_hits += row["occurrences"]
            db.add(
                models.ScanResult(
                    session_id=session.id,
                    pc_id=session.pc_id,
                    document_id=row["document_id"],
                    filename=filename_by_id.get(row["document_id"], ""),
                    keyword=row["keyword"],
                    occurrences=row["occurrences"],
                    tfidf_score=row["tfidf_score"],
                    rank=row["rank"],
                )
            )

        session.total_hits = total_hits
        session.status = "done"
        session.progress = "Completed"
        db.commit()
    except Exception as exc:  # never let the worker die silently
        db.rollback()
        session = db.get(models.ScanSession, session_id)
        if session:
            session.status = "error"
            session.error = f"{type(exc).__name__}: {exc}"
            db.commit()
    finally:
        db.close()


@router.post("/pcs/{pc_id}/scan", response_model=schemas.SessionOut)
def start_scan(
    pc_id: int,
    payload: schemas.ScanStart,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
):
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")

    keywords = [k.strip() for k in payload.keywords if k.strip()]
    if not keywords:
        raise HTTPException(400, "At least one keyword is required")

    base = db.query(models.Document).filter(models.Document.pc_id == pc_id)
    document_ids = payload.document_ids or None
    if document_ids:
        # Keep only ids that actually belong to this PC.
        valid = {
            d.id
            for d in base.filter(models.Document.id.in_(document_ids)).all()
        }
        document_ids = [i for i in document_ids if i in valid]
        if not document_ids:
            raise HTTPException(400, "None of the selected documents were found")
        doc_count = len(document_ids)
    else:
        doc_count = base.count()

    if doc_count == 0:
        raise HTTPException(400, "No documents to scan for this PC")

    session = models.ScanSession(
        pc_id=pc_id,
        keywords_used=json.dumps(keywords),
        status="pending",
        progress="Queued",
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    background.add_task(_run_scan, session.id, document_ids)
    return session


@router.get("/sessions/{session_id}", response_model=schemas.SessionOut)
def get_session(session_id: int, db: Session = Depends(get_db)):
    session = db.get(models.ScanSession, session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    return session


def _top_document(db: Session, session_id: int):
    """Return the {filename, hits} with the most total occurrences, or None.

    Reads the snapshotted filename on scan_results so it works even after
    the original document has been deleted from the library.
    """
    total = func.sum(models.ScanResult.occurrences).label("hits")
    rows = (
        db.query(models.ScanResult.filename, total)
        .filter(models.ScanResult.session_id == session_id)
        .group_by(models.ScanResult.filename)
        .order_by(total.desc())
        .first()
    )
    if not rows or not rows.hits:
        return None
    return {"filename": rows.filename, "hits": int(rows.hits)}


def _history_item(db: Session, session: models.ScanSession, pc=None, group=None):
    """Rich serialization of one scan session for the history views."""
    return {
        "id": session.id,
        "pc_id": session.pc_id,
        "pc_name": (pc or session.pc).name if (pc or session.pc) else None,
        "group_name": (group.name if group else None),
        "status": session.status,
        "scanned_at": session.scanned_at.isoformat() if session.scanned_at else None,
        "doc_count": session.doc_count,
        "total_hits": session.total_hits or 0,
        "keywords": json.loads(session.keywords_used or "[]"),
        "file_formats": json.loads(session.file_formats or "[]"),
        "error": session.error,
        "top_document": _top_document(db, session.id)
        if session.status == "done"
        else None,
    }


@router.get("/pcs/{pc_id}/sessions")
def list_sessions(pc_id: int, db: Session = Depends(get_db)):
    sessions = (
        db.query(models.ScanSession)
        .options(joinedload(models.ScanSession.pc))
        .filter(models.ScanSession.pc_id == pc_id)
        .order_by(models.ScanSession.scanned_at.desc())
        .all()
    )
    return [_history_item(db, s, pc=s.pc) for s in sessions]


@router.get("/history")
def global_history(
    db: Session = Depends(get_db),
    group_id: Optional[int] = Query(None),
    pc_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None, description="pending|running|done|error"),
    q: Optional[str] = Query(None, description="Substring match in keywords"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    """Every scan across all PCs/groups, newest first, with filters.

    Filters are applied in SQL so the wire payload stays small. PCs/Groups
    are eager-loaded via joinedload to avoid the N+1 query problem when
    serializing history rows.
    """
    query = (
        db.query(models.ScanSession)
        .options(
            joinedload(models.ScanSession.pc).joinedload(models.PC.group)
        )
    )

    if pc_id is not None:
        query = query.filter(models.ScanSession.pc_id == pc_id)
    elif group_id is not None:
        # Filter by group via the PC join.
        query = query.join(models.PC, models.ScanSession.pc_id == models.PC.id)
        query = query.filter(models.PC.group_id == group_id)

    if status:
        query = query.filter(models.ScanSession.status == status)

    if q:
        # keywords_used is a JSON-encoded list, so a LIKE on the raw column
        # is a cheap and effective substring search.
        like = f"%{q.lower()}%"
        query = query.filter(func.lower(models.ScanSession.keywords_used).like(like))

    total = query.with_entities(func.count(models.ScanSession.id)).scalar() or 0

    sessions = (
        query.order_by(models.ScanSession.scanned_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    items = [
        _history_item(db, s, pc=s.pc, group=(s.pc.group if s.pc else None))
        for s in sessions
    ]
    return {"total": total, "items": items}


@router.delete("/sessions/{session_id}")
def delete_session(session_id: int, db: Session = Depends(get_db)):
    session = db.get(models.ScanSession, session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    db.delete(session)
    db.commit()
    return {"ok": True}


@router.get("/sessions/{session_id}/results")
def get_results(session_id: int, db: Session = Depends(get_db)):
    session = db.get(models.ScanSession, session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    if session.status != "done":
        return {
            "status": session.status,
            "progress": session.progress,
            "error": session.error,
        }

    keywords = json.loads(session.keywords_used or "[]")
    rows = (
        db.query(models.ScanResult)
        .filter(models.ScanResult.session_id == session_id)
        .all()
    )

    # Key everything by the snapshotted filename so results display even
    # when the source documents have been deleted from the library.
    per_keyword = {kw: [] for kw in keywords}
    totals = {}  # filename -> {"total": int, "matched": set, "document_id": int|None}
    for r in rows:
        fname = r.filename or (f"doc {r.document_id}" if r.document_id else "(deleted)")
        per_keyword.setdefault(r.keyword, []).append(
            {
                "document_id": r.document_id,
                "filename": fname,
                "occurrences": r.occurrences,
                "tfidf_score": r.tfidf_score,
                "rank": r.rank,
            }
        )
        t = totals.setdefault(
            fname, {"total": 0, "matched": set(), "document_id": r.document_id}
        )
        t["total"] += r.occurrences
        if r.occurrences > 0:
            t["matched"].add(r.keyword)

    for kw in per_keyword:
        per_keyword[kw].sort(key=lambda e: e["rank"])

    overall = [
        {
            "document_id": data["document_id"],
            "filename": fname,
            "total_hits": data["total"],
            "keywords_matched": sorted(data["matched"]),
        }
        for fname, data in totals.items()
    ]
    overall.sort(key=lambda e: e["total_hits"], reverse=True)
    for rank, e in enumerate(overall, start=1):
        e["rank"] = rank

    return {
        "status": "done",
        "pc_id": session.pc_id,
        "keywords": keywords,
        "doc_count": session.doc_count,
        "scanned_at": session.scanned_at.isoformat(),
        "overall": overall,
        "per_keyword": per_keyword,
    }
