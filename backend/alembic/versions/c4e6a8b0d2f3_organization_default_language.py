"""An organization's default language (the language of the app; documents follow it unless one is chosen).

Nullable and not backfilled: empty means what the platform did before. It becomes required when the app is translated.

Revision ID: c4e6a8b0d2f3
Revises: b2c4d6e8f0a1
"""

import sqlalchemy as sa
from alembic import op

revision = "c4e6a8b0d2f3"
down_revision = "b2c4d6e8f0a1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("organizations", sa.Column("default_language", sa.String(2), nullable=True))
    op.create_check_constraint("ck_organizations_default_language", "organizations", "default_language IS NULL OR default_language IN ('sv', 'en')")


def downgrade() -> None:
    op.drop_constraint("ck_organizations_default_language", "organizations", type_="check")
    op.drop_column("organizations", "default_language")
