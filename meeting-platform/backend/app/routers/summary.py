from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.services.bedrock import generate_meeting_summary

router = APIRouter(prefix="/api/meetings", tags=["summary"])


@router.post("/{code}/summary", response_model=schemas.SummaryOut)
def create_summary(code: str, payload: schemas.SummaryRequest, db: Session = Depends(get_db)):
    meeting = db.query(models.Meeting).filter(models.Meeting.code == code).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    if not payload.transcript.strip():
        raise HTTPException(status_code=400, detail="Transcript/notes cannot be empty")

    result = generate_meeting_summary(payload.transcript)

    summary = meeting.summary
    if summary is None:
        summary = models.MeetingSummary(meeting_id=meeting.id, transcript_input=payload.transcript)
        db.add(summary)
    else:
        summary.transcript_input = payload.transcript

    summary.summary = result["summary"]
    summary.action_items = result["action_items"]
    summary.minutes_of_meeting = result["minutes_of_meeting"]
    summary.next_steps = result["next_steps"]

    meeting.status = "ended"

    db.commit()
    db.refresh(summary)
    return summary


@router.get("/{code}/summary", response_model=schemas.SummaryOut)
def get_summary(code: str, db: Session = Depends(get_db)):
    meeting = db.query(models.Meeting).filter(models.Meeting.code == code).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if not meeting.summary:
        raise HTTPException(status_code=404, detail="No summary yet for this meeting")
    return meeting.summary
