"""File upload + document listing endpoints.

All file I/O goes through the Storage abstraction (services/storage.py) so
the backend can later be swapped from local disk to S3 / R2 / etc. without
touching the routers.
"""
import os
import uuid
from typing import Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from services import extractor
from services.storage import storage, hash_file

router = APIRouter(prefix="/api", tags=["files"])


def _ingest_file(
    db: Session,
    pc_id: int,
    stored_path: str,
    relpath: str,
    existing_hashes: set,
) -> Tuple[Optional[models.Document], str]:
    """Persist one already-saved file as a Document, deduplicated by hash.

    Returns (doc_or_None, status) where status is one of:
        "added"      → new document row persisted
        "duplicate"  → identical content already on this PC; stored file
                       was deleted from disk and no DB row created.
    """
    digest = hash_file(stored_path)
    if digest and digest in existing_hashes:
        storage.delete(stored_path)
        return None, "duplicate"

    rel = (relpath or "").replace("\\", "/").lstrip("/")
    basename = os.path.basename(rel) or rel or "unnamed"
    ext = extractor.ext_of(basename)
    error = None
    text = ""
    try:
        text = extractor.extract_text(stored_path, basename)
    except Exception as exc:  # extraction is best-effort
        error = f"{type(exc).__name__}: {exc}"

    doc = models.Document(
        pc_id=pc_id,
        filename=basename,
        relpath=rel or basename,
        filepath=stored_path,
        filetype=ext.lstrip("."),
        filesize=storage.size(stored_path),
        content_hash=digest or None,
        extracted_text=text,
        extract_error=error,
    )
    db.add(doc)
    if digest:
        existing_hashes.add(digest)
    return doc, "added"


@router.post("/pcs/{pc_id}/upload")
async def upload_files(
    pc_id: int,
    files: list[UploadFile],
    db: Session = Depends(get_db),
):
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")

    # Hashes of everything already on this PC — used to skip exact duplicates
    # (same bytes, same destination). Tracked locally too so duplicates within
    # the SAME upload batch are also collapsed.
    existing_hashes: set = {
        h
        for (h,) in db.query(models.Document.content_hash)
        .filter(
            models.Document.pc_id == pc_id,
            models.Document.content_hash.isnot(None),
        )
        .all()
    }

    created: list[models.Document] = []
    duplicate_names: list[str] = []

    def ingest(stored_path: str, relpath: str):
        doc, status = _ingest_file(db, pc_id, stored_path, relpath, existing_hashes)
        if status == "added" and doc is not None:
            created.append(doc)
        elif status == "duplicate":
            duplicate_names.append(
                os.path.basename((relpath or "").replace("\\", "/").rstrip("/"))
                or relpath
                or "(unknown)"
            )

    for upload in files:
        original = upload.filename or "unnamed"
        ext = extractor.ext_of(original)
        stored = storage.save(pc_id, upload.file, ext)

        if ext in extractor.ARCHIVE_EXTENSIONS:
            extract_to = os.path.join(
                storage.pc_dir(pc_id), f"zip_{uuid.uuid4().hex}"
            )
            members = extractor.extract_archive(stored, extract_to)
            storage.delete(stored)  # don't keep the raw zip as a document
            for member_path, member_name in members:
                ingest(member_path, member_name)
        else:
            ingest(stored, original)

    db.commit()
    return {
        "uploaded": len(created),
        "skipped": len(duplicate_names),
        "duplicates": duplicate_names[:20],  # cap response payload
        "documents": [
            schemas.DocumentOut.model_validate(d).model_dump() for d in created
        ],
    }


@router.get("/pcs/{pc_id}/documents", response_model=list[schemas.DocumentOut])
def list_documents(pc_id: int, db: Session = Depends(get_db)):
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")
    docs = (
        db.query(models.Document)
        .filter(models.Document.pc_id == pc_id)
        .order_by(models.Document.created_at)
        .all()
    )
    return docs


@router.delete("/documents/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(models.Document, document_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    storage.delete(doc.filepath)
    db.delete(doc)
    db.commit()
    return {"ok": True}


@router.post("/pcs/{pc_id}/documents/delete")
def delete_documents_bulk(
    pc_id: int,
    payload: schemas.BulkDeleteRequest,
    db: Session = Depends(get_db),
):
    """Delete a subset of documents on a PC in one call (used by 'Delete
    N selected' in the library UI). POST is used instead of DELETE because
    DELETE bodies aren't reliably supported by every client/proxy.
    """
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")
    if not payload.document_ids:
        return {"ok": True, "deleted": 0}

    docs = (
        db.query(models.Document)
        .filter(
            models.Document.pc_id == pc_id,
            models.Document.id.in_(payload.document_ids),
        )
        .all()
    )
    deleted = 0
    for doc in docs:
        storage.delete(doc.filepath)
        db.delete(doc)
        deleted += 1
    db.commit()
    return {"ok": True, "deleted": deleted}


@router.delete("/pcs/{pc_id}/documents")
def delete_all_documents(pc_id: int, db: Session = Depends(get_db)):
    """Remove every document (and its file) for a PC in one call."""
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")
    docs = (
        db.query(models.Document)
        .filter(models.Document.pc_id == pc_id)
        .all()
    )
    deleted = 0
    for doc in docs:
        storage.delete(doc.filepath)
        db.delete(doc)
        deleted += 1
    db.commit()
    return {"ok": True, "deleted": deleted}
