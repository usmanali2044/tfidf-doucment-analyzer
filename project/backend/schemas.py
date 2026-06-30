"""Pydantic request/response schemas."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel


# ---------- Groups ----------
class GroupCreate(BaseModel):
    name: str


class PCOut(BaseModel):
    id: int
    group_id: int
    name: str
    ip_address: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime
    document_count: int = 0

    class Config:
        from_attributes = True


class GroupOut(BaseModel):
    id: int
    name: str
    created_at: datetime
    pcs: list[PCOut] = []

    class Config:
        from_attributes = True


# ---------- PCs ----------
class PCCreate(BaseModel):
    name: str
    ip_address: Optional[str] = None
    description: Optional[str] = None


# ---------- Documents ----------
class DocumentOut(BaseModel):
    id: int
    pc_id: int
    filename: str
    relpath: str = ""
    filetype: Optional[str] = None
    filesize: int = 0
    extract_error: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class BulkDeleteRequest(BaseModel):
    document_ids: list[int]


# ---------- Scan ----------
class ScanStart(BaseModel):
    keywords: list[str]
    # Optional subset of documents to scan. Empty/None = scan all on the PC.
    document_ids: Optional[list[int]] = None


class SessionOut(BaseModel):
    id: int
    pc_id: int
    status: str
    progress: str = ""
    doc_count: int = 0
    error: Optional[str] = None
    scanned_at: datetime

    class Config:
        from_attributes = True
