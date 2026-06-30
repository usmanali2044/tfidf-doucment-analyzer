"""File storage abstraction.

The app today stores uploaded files on the local disk under
backend/uploads/pc_<id>/. To migrate to S3 (or any object store) later, only
this module changes — routers and the scanner read/write files through the
small Storage interface defined here.

Swap backends with the STORAGE_BACKEND env var:

    STORAGE_BACKEND=local   # default — files written to backend/uploads/
    STORAGE_BACKEND=s3      # future: an S3Storage implementation goes here

The interface is intentionally tiny (save/read/delete) so swapping is cheap.
"""
import hashlib
import os
import shutil
import uuid
from abc import ABC, abstractmethod
from typing import BinaryIO


def hash_file(path: str) -> str:
    """SHA-256 of the bytes at `path`. Returns empty string if unreadable."""
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
    except OSError:
        return ""
    return h.hexdigest()


class Storage(ABC):
    """Minimal interface every storage backend must satisfy."""

    @abstractmethod
    def save(self, pc_id: int, src: BinaryIO, ext: str) -> str:
        """Persist bytes under the given PC. Returns an opaque key/path
        the caller stores on the Document row (Document.filepath).
        """

    @abstractmethod
    def delete(self, key: str) -> None:
        """Remove the file. Idempotent — no error if it doesn't exist."""

    @abstractmethod
    def open(self, key: str) -> BinaryIO:
        """Open the file for reading (binary mode)."""

    @abstractmethod
    def size(self, key: str) -> int:
        """File size in bytes, or 0 if missing."""

    @abstractmethod
    def pc_dir(self, pc_id: int) -> str:
        """Return a stable on-disk directory for the PC (used by zip
        extraction, which writes many files at once). S3 implementations
        can return a tmp path and upload on close.
        """


# ---------- Local-disk implementation ---------------------------------------

class LocalStorage(Storage):
    def __init__(self, root: str):
        self.root = root
        os.makedirs(self.root, exist_ok=True)

    def pc_dir(self, pc_id: int) -> str:
        d = os.path.join(self.root, f"pc_{pc_id}")
        os.makedirs(d, exist_ok=True)
        return d

    def save(self, pc_id: int, src: BinaryIO, ext: str) -> str:
        dest_dir = self.pc_dir(pc_id)
        path = os.path.join(dest_dir, f"{uuid.uuid4().hex}{ext}")
        with open(path, "wb") as out:
            shutil.copyfileobj(src, out)
        return path

    def delete(self, key: str) -> None:
        if not key:
            return
        try:
            if os.path.exists(key):
                os.remove(key)
        except OSError:
            pass

    def open(self, key: str) -> BinaryIO:
        return open(key, "rb")

    def size(self, key: str) -> int:
        try:
            return os.path.getsize(key)
        except OSError:
            return 0


# ---------- Picker ----------------------------------------------------------

def _build() -> Storage:
    backend = os.environ.get("STORAGE_BACKEND", "local").lower()
    if backend == "local":
        base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        return LocalStorage(os.path.join(base, "uploads"))
    raise RuntimeError(
        f"Unknown STORAGE_BACKEND={backend!r}. Supported: local."
    )


# A singleton used by the routers / scan worker.
storage: Storage = _build()
