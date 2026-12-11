from app import models
from app.database import SessionLocal

SAMPLE_MEETINGS = [
    {"code": "standup1", "title": "Daily Standup", "host_name": "Alex Chen", "status": "ended"},
    {"code": "roadmap2", "title": "Q1 Roadmap Planning", "host_name": "Priya Nair", "status": "ended"},
    {"code": "retro0003", "title": "Sprint Retro", "host_name": "Jordan Lee", "status": "created"},
]

SAMPLE_TRANSCRIPT = """Alex: Let's go over last week's progress. Backend API is 80% done.
Priya: Frontend dashboard is blocked on the API contract for meeting history.
Jordan: I'll finalize the schema today so Priya can unblock.
Alex: Let's aim to demo end-to-end by Friday.
Priya: Sounds good, I'll also add the Jitsi embed this week.
Jordan: I'll write the AI summary integration once backend endpoints are ready."""


def run():
    db = SessionLocal()
    try:
        for data in SAMPLE_MEETINGS:
            existing = db.query(models.Meeting).filter(models.Meeting.code == data["code"]).first()
            if existing:
                continue
            meeting = models.Meeting(**data)
            db.add(meeting)
            db.flush()

            db.add(models.Participant(meeting_id=meeting.id, name=data["host_name"]))

            if data["status"] == "ended":
                db.add(
                    models.MeetingSummary(
                        meeting_id=meeting.id,
                        transcript_input=SAMPLE_TRANSCRIPT,
                        summary="Team reviewed progress on the meeting platform build; backend is nearly done, frontend is blocked on the API schema.",
                        action_items="Finalize DB schema (Jordan)\nUnblock frontend history page (Priya)\nAdd Jitsi embed (Priya)\nWire AI summary endpoint (Jordan)",
                        minutes_of_meeting="Attendees: Alex, Priya, Jordan.\nDiscussed backend progress (80% complete), frontend blockers, and target demo date of Friday.",
                        next_steps="Demo end-to-end flow by Friday.\nDaily check-ins until then.",
                    )
                )
        db.commit()
        print("Seed data inserted.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
