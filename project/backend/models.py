"""SQLAlchemy ORM models for the Document Intelligence System."""
from datetime import datetime

from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from database import Base


class Group(Base):
    __tablename__ = "groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    pcs = relationship(
        "PC", back_populates="group", cascade="all, delete-orphan"
    )


class PC(Base):
    __tablename__ = "pcs"

    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(
        Integer,
        ForeignKey("groups.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String, nullable=False)
    ip_address = Column(String, nullable=True)
    description = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    group = relationship("Group", back_populates="pcs")
    documents = relationship(
        "Document", back_populates="pc", cascade="all, delete-orphan"
    )
    sessions = relationship(
        "ScanSession", back_populates="pc", cascade="all, delete-orphan"
    )


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    pc_id = Column(
        Integer, ForeignKey("pcs.id", ondelete="CASCADE"), nullable=False
    )
    filename = Column(String, nullable=False)  # basename, e.g. "report.pdf"
    relpath = Column(String, default="")  # full relative path from upload, e.g. "Q3/reports/report.pdf"
    filepath = Column(String, nullable=False)  # on-disk storage key
    filetype = Column(String, nullable=True)
    filesize = Column(Integer, default=0)
    # SHA-256 of the file bytes — used to dedupe re-uploads to the same PC.
    content_hash = Column(String, index=True, nullable=True)
    extracted_text = Column(Text, default="")
    extract_error = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    pc = relationship("PC", back_populates="documents")


class ScanSession(Base):
    __tablename__ = "scan_sessions"

    id = Column(Integer, primary_key=True, index=True)
    pc_id = Column(
        Integer,
        ForeignKey("pcs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    keywords_used = Column(Text, default="")  # JSON-encoded list of keywords
    status = Column(String, default="pending", index=True)
    progress = Column(String, default="")  # human-readable progress note
    doc_count = Column(Integer, default=0)
    file_formats = Column(Text, default="")  # JSON list of formats scanned
    total_hits = Column(Integer, default=0)  # sum of all keyword occurrences
    error = Column(String, nullable=True)
    scanned_at = Column(DateTime, default=datetime.utcnow, index=True)

    pc = relationship("PC", back_populates="sessions")
    results = relationship(
        "ScanResult", back_populates="session", cascade="all, delete-orphan"
    )


class ScanResult(Base):
    __tablename__ = "scan_results"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(
        Integer,
        ForeignKey("scan_sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    pc_id = Column(
        Integer, ForeignKey("pcs.id", ondelete="CASCADE"), nullable=False
    )
    # document_id may become NULL if the source file is later removed from
    # the library; the filename snapshot below keeps the history meaningful.
    document_id = Column(
        Integer,
        ForeignKey("documents.id", ondelete="SET NULL"),
        nullable=True,
    )
    filename = Column(String, nullable=False, default="")
    keyword = Column(String, nullable=False)
    occurrences = Column(Integer, default=0)
    tfidf_score = Column(Float, default=0.0)
    rank = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("ScanSession", back_populates="results")
