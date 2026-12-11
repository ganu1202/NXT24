"""game sessions table

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "game_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("meeting_code", sa.String(length=12), nullable=False),
        sa.Column("meeting_title", sa.String(length=255), nullable=False),
        sa.Column("player_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="waiting"),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_game_sessions_meeting_code", "game_sessions", ["meeting_code"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_game_sessions_meeting_code", table_name="game_sessions")
    op.drop_table("game_sessions")
