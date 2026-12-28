"""Every organization has an app language, Swedish unless it says otherwise.

The app is translated, so the default language becomes required. Organizations that have none become Swedish (decided with the
owner); they can switch back in the settings. Issued invoices keep the language they were issued in.

Revision ID: d5f7a9c1e3b4
Revises: c4e6a8b0d2f3
"""

import sqlalchemy as sa
from alembic import op

revision = "d5f7a9c1e3b4"
down_revision = "c4e6a8b0d2f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE organizations SET default_language = 'sv' WHERE default_language IS NULL")
    op.alter_column("organizations", "default_language", existing_type=sa.String(2), nullable=False, server_default="sv")


def downgrade() -> None:
    op.alter_column("organizations", "default_language", existing_type=sa.String(2), nullable=True, server_default=None)
