import random
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.config import settings
from app.database import get_db
from app.services.jaas import generate_jaas_token

router = APIRouter(prefix="/api/meetings", tags=["meetings"])

ADJECTIVES = [
    "swift", "clever", "lucky", "sunny", "cosmic", "jolly", "brave", "quiet",
    "vivid", "golden", "silver", "mighty", "breezy", "amber", "velvet", "bold",
]
ANIMALS = [
    "otter", "falcon", "panda", "tiger", "dolphin", "fox", "koala", "lynx",
    "heron", "wolf", "orca", "sparrow", "gecko", "panther", "robin", "yak",
]


def _generate_code(db: Session) -> str:
    for _ in range(20):
        code = f"{random.choice(ADJECTIVES)}-{random.choice(ANIMALS)}-{random.randint(10, 99)}"
        if not db.query(models.Meeting).filter(models.Meeting.code == code).first():
            return code
    raise RuntimeError("Could not generate a unique meeting code")


def _expire_if_needed(meeting: models.Meeting, db: Session) -> models.Meeting:
    if meeting.status == "ended":
        return meeting
    if datetime.now(timezone.utc) >= meeting.ends_at:
        meeting.status = "ended"
        db.commit()
        db.refresh(meeting)
    return meeting


@router.post("", response_model=schemas.MeetingOut)
def create_meeting(payload: schemas.MeetingCreate, db: Session = Depends(get_db)):
    meeting = models.Meeting(
        code=_generate_code(db),
        title=payload.title,
        host_name=payload.host_name,
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return meeting


@router.get("", response_model=list[schemas.MeetingOut])
def list_meetings(db: Session = Depends(get_db)):
    meetings = db.query(models.Meeting).order_by(models.Meeting.created_at.desc()).all()
    return [_expire_if_needed(m, db) for m in meetings]


@router.get("/{code}", response_model=schemas.MeetingDetailOut)
def get_meeting(code: str, db: Session = Depends(get_db)):
    meeting = db.query(models.Meeting).filter(models.Meeting.code == code).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    meeting = _expire_if_needed(meeting, db)
    return schemas.MeetingDetailOut(
        **schemas.MeetingOut.model_validate(meeting).model_dump(),
        participants=[schemas.ParticipantOut.model_validate(p) for p in meeting.participants],
        has_summary=meeting.summary is not None,
    )


@router.post("/{code}/join", response_model=schemas.MeetingOut)
def join_meeting(code: str, payload: schemas.ParticipantJoin, db: Session = Depends(get_db)):
    meeting = db.query(models.Meeting).filter(models.Meeting.code == code).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    meeting = _expire_if_needed(meeting, db)
    if meeting.status == "ended":
        raise HTTPException(status_code=410, detail="This meeting has ended")

    participant = models.Participant(meeting_id=meeting.id, name=payload.participant_name)
    db.add(participant)

    if meeting.status == "created":
        meeting.status = "active"

    db.commit()
    db.refresh(meeting)
    return meeting


@router.get("/{code}/jitsi-config")
def jitsi_config(code: str, display_name: str = "Guest", db: Session = Depends(get_db)):
    meeting = db.query(models.Meeting).filter(models.Meeting.code == code).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    meeting = _expire_if_needed(meeting, db)
    if meeting.status == "ended":
        raise HTTPException(status_code=410, detail="This meeting has ended")

    room_name = f"meeting-platform-{meeting.code}"

    if settings.jaas_enabled:
        return {
            "domain": "8x8.vc",
            "room_name": f"{settings.jaas_app_id}/{room_name}",
            "jwt": generate_jaas_token(room_name, display_name),
        }

    return {
        "domain": settings.jitsi_domain,
        "room_name": room_name,
        "jwt": None,
    }
