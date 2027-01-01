"""the walk-in customer of a Swedish organization is called "Kontantkund" (it was created as "Walk-in customer")

Data only. A walk-in customer someone renamed keeps its name.

Revision ID: a8b1d3f5c7e9
Revises: f7a9c2e4d6b8
Create Date: 2027-01-01
"""

from alembic import op

revision = "a8b1d3f5c7e9"
down_revision = "f7a9c2e4d6b8"
branch_labels = None
depends_on = None


def _rename(old: str, new: str) -> None:
    op.execute(
        f"UPDATE customers SET name = '{new}' FROM organizations o "
        f"WHERE o.id = customers.organization_id AND o.default_language = 'sv' AND customers.walk_in AND customers.name = '{old}'"
    )


def upgrade() -> None:
    _rename("Walk-in customer", "Kontantkund")


def downgrade() -> None:
    _rename("Kontantkund", "Walk-in customer")
