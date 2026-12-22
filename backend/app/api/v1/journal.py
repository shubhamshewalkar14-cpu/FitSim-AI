"""Account-scoped immutable food and water entries with permanent removal markers."""
from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import verify_supabase_jwt
from app.api.v1.dependencies import _ensure_profile
from app.db.models import JournalEntry
from app.db.session import get_db

router = APIRouter(prefix="/journal")


class Entry(BaseModel):
    id: UUID
    day: date
    kind: Literal["meal", "water"]
    name: str = Field(min_length=1, max_length=100)
    amount: int = Field(ge=1, le=5000)
    kcal: float = Field(ge=0, le=45000, allow_inf_nan=False)
    protein: float = Field(ge=0, le=5000, allow_inf_nan=False)

    @model_validator(mode="after")
    def check_values(self):
        if not self.name.strip() or self.protein > self.amount or self.kcal > 9 * self.amount:
            raise ValueError("Invalid serving.")
        if self.kind == "water" and (self.kcal or self.protein):
            raise ValueError("Water cannot contain nutrients.")
        return self


def serialize(row: JournalEntry):
    return {**row.data, "deleted": row.deleted}


@router.get("")
def list_entries(user: UUID = Depends(verify_supabase_jwt), db: Session = Depends(get_db),
                 offset: int = Query(0, ge=0)):
    rows = db.query(JournalEntry).filter_by(user_id=user).order_by(JournalEntry.id).offset(offset).limit(200)
    return [serialize(row) for row in rows]


@router.post("")
def log_entry(payload: Entry, user: UUID = Depends(verify_supabase_jwt), db: Session = Depends(get_db)):
    _ensure_profile(db, user)
    data = payload.model_dump(mode="json")
    row = db.get(JournalEntry, payload.id)
    if not row:
        row = JournalEntry(id=payload.id, user_id=user, data=data)
        db.add(row)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            row = db.get(JournalEntry, payload.id)
            if not row:
                raise
    if row.user_id != user or row.data != data:
        raise HTTPException(409, "Entry identifier conflict.")
    return serialize(row)


@router.delete("/{entry_id}")
def remove_entry(entry_id: UUID, user: UUID = Depends(verify_supabase_jwt), db: Session = Depends(get_db)):
    row = db.query(JournalEntry).filter_by(id=entry_id, user_id=user).first()
    if not row:
        raise HTTPException(404, "No entry found.")
    row.deleted = True
    db.commit()
    return serialize(row)
