"""Cross-PC analytics — the 'which PC is most important' view.

Aggregates the data we already have in scan_results / scan_sessions:

    GET /api/insights/pcs
        Returns one row per PC with totals per keyword across every
        completed scan that PC has ever run.

The frontend computes the weighted risk score client-side so users can
twiddle weights live without hitting the API.
"""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/api/insights", tags=["insights"])


@router.get("/pcs")
def pc_leaderboard(
    db: Session = Depends(get_db),
    group_id: Optional[int] = Query(None),
):
    """Return every PC in the system with per-keyword totals and metadata."""

    # ---- 1. Per (pc_id, keyword) aggregates over completed scans ----------
    results_query = (
        db.query(
            models.ScanResult.pc_id,
            models.ScanResult.keyword,
            func.sum(models.ScanResult.occurrences).label("hits"),
        )
        .join(
            models.ScanSession,
            models.ScanSession.id == models.ScanResult.session_id,
        )
        .filter(models.ScanSession.status == "done")
        .group_by(models.ScanResult.pc_id, models.ScanResult.keyword)
    )
    if group_id is not None:
        results_query = results_query.join(
            models.PC, models.PC.id == models.ScanResult.pc_id
        ).filter(models.PC.group_id == group_id)

    by_pc: dict[int, dict] = {}
    keywords_seen: set[str] = set()
    for row in results_query.all():
        if int(row.hits or 0) <= 0:
            continue
        keywords_seen.add(row.keyword)
        entry = by_pc.setdefault(row.pc_id, {"by_keyword": {}, "total_hits": 0})
        entry["by_keyword"][row.keyword] = int(row.hits)
        entry["total_hits"] += int(row.hits)

    # ---- 2. Scan counts + last-scanned timestamp per PC -------------------
    scan_query = (
        db.query(
            models.ScanSession.pc_id,
            func.count(models.ScanSession.id).label("scan_count"),
            func.max(models.ScanSession.scanned_at).label("last_scanned_at"),
        )
        .filter(models.ScanSession.status == "done")
        .group_by(models.ScanSession.pc_id)
    )
    scan_meta = {
        row.pc_id: {
            "scan_count": int(row.scan_count),
            "last_scanned_at": (
                row.last_scanned_at.isoformat() if row.last_scanned_at else None
            ),
        }
        for row in scan_query.all()
    }

    # ---- 3. PC metadata (name, group) -------------------------------------
    pcs_query = (
        db.query(models.PC, models.Group)
        .outerjoin(models.Group, models.Group.id == models.PC.group_id)
    )
    if group_id is not None:
        pcs_query = pcs_query.filter(models.PC.group_id == group_id)
    pcs_meta = {pc.id: (pc, group) for pc, group in pcs_query.all()}

    # ---- 4. Assemble the response -----------------------------------------
    rows = []
    # Include every PC that has any matching activity OR every PC in the
    # filtered group (so empty PCs still show up with 0 hits).
    pc_ids = set(by_pc.keys()) | set(pcs_meta.keys())
    for pc_id in pc_ids:
        meta = pcs_meta.get(pc_id)
        if not meta:
            continue  # PC was deleted
        pc, group = meta
        agg = by_pc.get(pc_id, {"by_keyword": {}, "total_hits": 0})
        sm = scan_meta.get(pc_id, {"scan_count": 0, "last_scanned_at": None})
        rows.append(
            {
                "pc_id": pc.id,
                "pc_name": pc.name,
                "ip_address": pc.ip_address,
                "group_id": group.id if group else None,
                "group_name": group.name if group else None,
                "scan_count": sm["scan_count"],
                "last_scanned_at": sm["last_scanned_at"],
                "total_hits": agg["total_hits"],
                "by_keyword": agg["by_keyword"],
            }
        )

    rows.sort(key=lambda r: r["total_hits"], reverse=True)

    return {
        "keywords": sorted(keywords_seen),
        "pcs": rows,
    }
