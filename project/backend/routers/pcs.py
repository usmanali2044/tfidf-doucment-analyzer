"""PC CRUD endpoints (nested under a group)."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api", tags=["pcs"])


def _serialize_pc(pc: models.PC) -> schemas.PCOut:
    return schemas.PCOut(
        id=pc.id,
        group_id=pc.group_id,
        name=pc.name,
        ip_address=pc.ip_address,
        description=pc.description,
        created_at=pc.created_at,
        document_count=len(pc.documents),
    )


@router.post("/groups/{group_id}/pcs", response_model=schemas.PCOut)
def create_pc(
    group_id: int, payload: schemas.PCCreate, db: Session = Depends(get_db)
):
    group = db.get(models.Group, group_id)
    if not group:
        raise HTTPException(404, "Group not found")
    name = payload.name.strip()
    if not name:
        raise HTTPException(400, "PC name is required")
    pc = models.PC(
        group_id=group_id,
        name=name,
        ip_address=(payload.ip_address or "").strip() or None,
        description=(payload.description or "").strip() or None,
    )
    db.add(pc)
    db.commit()
    db.refresh(pc)
    return _serialize_pc(pc)


@router.get("/pcs/{pc_id}", response_model=schemas.PCOut)
def get_pc(pc_id: int, db: Session = Depends(get_db)):
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")
    return _serialize_pc(pc)


@router.delete("/pcs/{pc_id}")
def delete_pc(pc_id: int, db: Session = Depends(get_db)):
    pc = db.get(models.PC, pc_id)
    if not pc:
        raise HTTPException(404, "PC not found")
    db.delete(pc)
    db.commit()
    return {"ok": True}
