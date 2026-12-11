"""widen meeting/game code columns for fancy room names

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("meetings", "code", type_=sa.String(length=32))
    op.alter_column("game_sessions", "meeting_code", type_=sa.String(length=32))


def downgrade() -> None:
    op.alter_column("meetings", "code", type_=sa.String(length=12))
    op.alter_column("game_sessions", "meeting_code", type_=sa.String(length=12))
