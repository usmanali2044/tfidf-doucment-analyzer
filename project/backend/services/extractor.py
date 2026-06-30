"""Text extraction for many document formats.

Supported: pdf, docx, doc(best-effort), pptx, txt/md/log, csv, tsv,
xlsx/xls, html/htm, json, and a generic UTF-8 fallback for anything else.

Each extractor degrades gracefully: on failure it raises and the caller
records the error instead of crashing the whole scan.
"""
from __future__ import annotations

import csv
import io
import json
import os
import zipfile

# These imports are heavy; keep them lazy inside functions so a missing
# optional dependency only breaks that one format.

SUPPORTED_EXTENSIONS = {
    ".pdf", ".docx", ".doc", ".pptx", ".txt", ".md", ".log",
    ".csv", ".tsv", ".xlsx", ".xls", ".html", ".htm", ".json", ".rtf",
}

ARCHIVE_EXTENSIONS = {".zip"}


def ext_of(filename: str) -> str:
    return os.path.splitext(filename)[1].lower()


def extract_text(filepath: str, filename: str | None = None) -> str:
    """Return extracted plain text for a single file. Raises on failure."""
    filename = filename or os.path.basename(filepath)
    ext = ext_of(filename)

    if ext == ".pdf":
        return _extract_pdf(filepath)
    if ext == ".docx":
        return _extract_docx(filepath)
    if ext == ".pptx":
        return _extract_pptx(filepath)
    if ext in {".csv", ".tsv"}:
        return _extract_csv(filepath, ext)
    if ext in {".xlsx", ".xls"}:
        return _extract_excel(filepath)
    if ext in {".html", ".htm"}:
        return _extract_html(filepath)
    if ext == ".json":
        return _extract_json(filepath)
    if ext in {".txt", ".md", ".log", ".rtf", ".doc"}:
        return _extract_textlike(filepath)

    # Generic fallback: try to read as UTF-8 text.
    return _extract_textlike(filepath)


def _extract_pdf(filepath: str) -> str:
    import pdfplumber

    parts = []
    with pdfplumber.open(filepath) as pdf:
        for page in pdf.pages:
            parts.append(page.extract_text() or "")
    return "\n".join(parts)


def _extract_docx(filepath: str) -> str:
    import docx

    document = docx.Document(filepath)
    parts = [p.text for p in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            parts.append(" ".join(cell.text for cell in row.cells))
    return "\n".join(parts)


def _extract_pptx(filepath: str) -> str:
    from pptx import Presentation

    prs = Presentation(filepath)
    parts = []
    for slide in prs.slides:
        for shape in slide.shapes:
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    parts.append("".join(run.text for run in para.runs))
            if shape.has_table:
                for row in shape.table.rows:
                    parts.append(
                        " ".join(cell.text for cell in row.cells)
                    )
    return "\n".join(parts)


def _extract_csv(filepath: str, ext: str) -> str:
    delimiter = "\t" if ext == ".tsv" else ","
    rows = []
    with open(filepath, "r", encoding="utf-8", errors="ignore", newline="") as fh:
        reader = csv.reader(fh, delimiter=delimiter)
        for row in reader:
            rows.append(" ".join(row))
    return "\n".join(rows)


def _extract_excel(filepath: str) -> str:
    import pandas as pd

    sheets = pd.read_excel(filepath, sheet_name=None, dtype=str)
    parts = []
    for name, df in sheets.items():
        parts.append(name)
        parts.append(df.fillna("").astype(str).to_csv(index=False, sep=" "))
    return "\n".join(parts)


def _extract_html(filepath: str) -> str:
    import re

    with open(filepath, "r", encoding="utf-8", errors="ignore") as fh:
        html = fh.read()
    html = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    html = re.sub(r"<style[\s\S]*?</style>", " ", html, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", html)
    return re.sub(r"\s+", " ", text)


def _extract_json(filepath: str) -> str:
    with open(filepath, "r", encoding="utf-8", errors="ignore") as fh:
        data = json.load(fh)
    return _flatten_json(data)


def _flatten_json(data) -> str:
    out = io.StringIO()

    def walk(node):
        if isinstance(node, dict):
            for k, v in node.items():
                out.write(str(k) + " ")
                walk(v)
        elif isinstance(node, list):
            for item in node:
                walk(item)
        else:
            out.write(str(node) + " ")

    walk(data)
    return out.getvalue()


def _extract_textlike(filepath: str) -> str:
    with open(filepath, "r", encoding="utf-8", errors="ignore") as fh:
        return fh.read()


def extract_archive(zip_path: str, dest_dir: str) -> list[tuple[str, str]]:
    """Extract a zip into dest_dir.

    Returns a list of (extracted_filepath, original_relative_path) for every
    supported file inside, skipping directories and unsupported types.
    The relative path preserves the folder structure inside the zip so the
    UI can render it as a tree.
    """
    extracted = []
    os.makedirs(dest_dir, exist_ok=True)
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            name = info.filename
            # Normalize to forward slashes — easier for the FE tree builder.
            rel = name.replace("\\", "/").lstrip("/")
            base = os.path.basename(rel)
            if not base or base.startswith("."):
                continue
            if ext_of(base) not in SUPPORTED_EXTENSIONS:
                continue
            # Flatten on disk (still avoids per-folder file collisions),
            # but return the original rel path for the document record.
            safe = rel.replace("/", "_")
            target = os.path.join(dest_dir, safe)
            counter = 1
            stem, e = os.path.splitext(safe)
            while os.path.exists(target):
                target = os.path.join(dest_dir, f"{stem}_{counter}{e}")
                counter += 1
            with zf.open(info) as src, open(target, "wb") as dst:
                dst.write(src.read())
            extracted.append((target, rel))
    return extracted
