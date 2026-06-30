"""Group CRUD endpoints."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/groups", tags=["groups"])


def _serialize_group(group: models.Group) -> schemas.GroupOut:
    pcs = []
    for pc in group.pcs:
        pcs.append(
            schemas.PCOut(
                id=pc.id,
                group_id=pc.group_id,
                name=pc.name,
                ip_address=pc.ip_address,
                description=pc.description,
                created_at=pc.created_at,
                document_count=len(pc.documents),
            )
        )
    return schemas.GroupOut(
        id=group.id,
        name=group.name,
        created_at=group.created_at,
        pcs=pcs,
    )


@router.get("", response_model=list[schemas.GroupOut])
def list_groups(db: Session = Depends(get_db)):
    groups = db.query(models.Group).order_by(models.Group.created_at).all()
    return [_serialize_group(g) for g in groups]


@router.post("", response_model=schemas.GroupOut)
def create_group(payload: schemas.GroupCreate, db: Session = Depends(get_db)):
    name = payload.name.strip()
    if not name:
        raise HTTPException(400, "Group name is required")
    group = models.Group(name=name)
    db.add(group)
    db.commit()
    db.refresh(group)
    return _serialize_group(group)


@router.get("/{group_id}", response_model=schemas.GroupOut)
def get_group(group_id: int, db: Session = Depends(get_db)):
    group = db.get(models.Group, group_id)
    if not group:
        raise HTTPException(404, "Group not found")
    return _serialize_group(group)


@router.delete("/{group_id}")
def delete_group(group_id: int, db: Session = Depends(get_db)):
    group = db.get(models.Group, group_id)
    if not group:
        raise HTTPException(404, "Group not found")
    db.delete(group)
    db.commit()
    return {"ok": True}
