import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MeetingCreate(BaseModel):
    title: str
    host_name: str


class ParticipantJoin(BaseModel):
    participant_name: str


class ParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    joined_at: datetime


class MeetingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    title: str
    host_name: str
    status: str
    created_at: datetime
    ends_at: datetime


class MeetingDetailOut(MeetingOut):
    participants: list[ParticipantOut] = []
    has_summary: bool = False


class GameSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    meeting_code: str
    meeting_title: str
    player_count: int
    status: str
    updated_at: datetime


class SummaryRequest(BaseModel):
    transcript: str


class SummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    meeting_id: uuid.UUID
    summary: str
    action_items: str
    minutes_of_meeting: str
    next_steps: str
    generated_at: datetime
