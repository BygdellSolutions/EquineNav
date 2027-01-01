"""\"Remind me next time\" for the required authenticator app

Revision ID: f7a9c2e4d6b8
Revises: e6a8b0c2d4f5
Create Date: 2027-01-01
"""

import sqlalchemy as sa

from alembic import op

revision = "f7a9c2e4d6b8"
down_revision = "e6a8b0c2d4f5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("mfa_reminder_started_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("auth_sessions", sa.Column("mfa_postponed", sa.Boolean(), server_default=sa.text("false"), nullable=False))


def downgrade() -> None:
    op.drop_column("auth_sessions", "mfa_postponed")
    op.drop_column("users", "mfa_reminder_started_at")
