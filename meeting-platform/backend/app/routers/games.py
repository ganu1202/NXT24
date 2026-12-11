from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/api/games", tags=["games"])


@router.get("/ongoing", response_model=list[schemas.GameSessionOut])
def list_ongoing_games(db: Session = Depends(get_db)):
    return (
        db.query(models.GameSession)
        .filter(models.GameSession.status != "ended")
        .order_by(models.GameSession.updated_at.desc())
        .all()
    )
