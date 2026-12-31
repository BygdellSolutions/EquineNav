"""loyalty card: rules, switches, starting numbers, and the reward on order and invoice lines

Additive: existing lines carry no reward and existing orders no completion time (so they are never counted). The
discount CHECK of both line tables gains the reward, which replaces the other discounts.

Revision ID: e6a8b0c2d4f5
Revises: d5f7a9c1e3b4
Create Date: 2026-12-31
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e6a8b0c2d4f5"
down_revision: Union[str, Sequence[str], None] = "d5f7a9c1e3b4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

LINE_TABLES = ("transaction_lines", "invoice_lines")
LAYERED = "unit_price_ex_vat = round(round(round(list_unit_price * (100 - coalesce(catalog_discount_percent, 0)) / 100, 2) * (100 - coalesce(customer_discount_percent, 0)) / 100, 2) * (100 - coalesce(line_discount_percent, 0)) / 100, 2)"
NO_LAYERS = "catalog_discount_percent IS NULL AND customer_discount_percent IS NULL AND line_discount_percent IS NULL"
OLD_LAYERS = f"(list_unit_price IS NULL AND {NO_LAYERS}) OR (list_unit_price IS NOT NULL AND {LAYERED})"
NEW_LAYERS = (
    f"(list_unit_price IS NULL AND {NO_LAYERS} AND loyalty_discount_percent IS NULL)"
    f" OR (list_unit_price IS NOT NULL AND loyalty_discount_percent IS NULL AND {LAYERED})"
    f" OR (list_unit_price IS NOT NULL AND loyalty_discount_percent IS NOT NULL AND {NO_LAYERS}"
    " AND unit_price_ex_vat = round(list_unit_price * (100 - loyalty_discount_percent) / 100, 2))"
)


def _owned_columns() -> list:
    return [
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("organization_id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column("updated_by", sa.UUID(), nullable=True),
    ]


def _owned_constraints(table: str) -> list:
    return [
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="RESTRICT", name=f"fk_{table}_organization"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="RESTRICT", name=f"fk_{table}_created_by"),
        sa.ForeignKeyConstraint(["updated_by"], ["users.id"], ondelete="RESTRICT", name=f"fk_{table}_updated_by"),
        sa.PrimaryKeyConstraint("id", name=f"pk_{table}"),
    ]


def _item(table: str):
    return sa.ForeignKeyConstraint(["organization_id", "item_id"], ["items.organization_id", "items.id"], ondelete="CASCADE", name=f"fk_{table}_item")


def upgrade() -> None:
    op.create_table(
        "loyalty_rules",
        sa.Column("item_id", sa.UUID(), nullable=False),
        sa.Column("visits", sa.Integer(), nullable=False),
        sa.Column("percent", sa.Numeric(5, 2), nullable=False),
        *_owned_columns(),
        sa.CheckConstraint("visits BETWEEN 1 AND 100", name="ck_loyalty_rules_visits_range"),
        sa.CheckConstraint("percent > 0 AND percent <= 100", name="ck_loyalty_rules_percent_range"),
        sa.UniqueConstraint("organization_id", "item_id", name="uq_loyalty_rules_item"),
        _item("loyalty_rules"),
        *_owned_constraints("loyalty_rules"),
    )
    op.create_table(
        "loyalty_subjects",
        sa.Column("subject_type", sa.String(length=64), nullable=False),
        sa.Column("subject_id", sa.UUID(), nullable=False),
        sa.Column("enabled_at", sa.DateTime(timezone=True), nullable=False),
        *_owned_columns(),
        sa.UniqueConstraint("organization_id", "subject_type", "subject_id", name="uq_loyalty_subjects_subject"),
        *_owned_constraints("loyalty_subjects"),
    )
    op.create_table(
        "loyalty_starts",
        sa.Column("subject_type", sa.String(length=64), nullable=False),
        sa.Column("subject_id", sa.UUID(), nullable=False),
        sa.Column("item_id", sa.UUID(), nullable=False),
        sa.Column("stamps", sa.Integer(), nullable=False),
        sa.Column("set_at", sa.DateTime(timezone=True), nullable=False),
        *_owned_columns(),
        sa.CheckConstraint("stamps >= 0", name="ck_loyalty_starts_stamps_nonnegative"),
        sa.UniqueConstraint("organization_id", "subject_type", "subject_id", "item_id", name="uq_loyalty_starts_card"),
        _item("loyalty_starts"),
        *_owned_constraints("loyalty_starts"),
    )
    for table in ("loyalty_rules", "loyalty_subjects", "loyalty_starts"):
        op.create_index(f"ix_{table}_organization_id", table, ["organization_id"])

    op.add_column("transaction_lines", sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True))
    # Sales completed before this release happened before any card: marked so that reopening one does not count it.
    op.execute(
        "UPDATE transaction_lines AS line SET completed_at = tx.updated_at FROM transactions AS tx"
        " WHERE tx.organization_id = line.organization_id AND tx.id = line.transaction_id AND tx.status = 'completed'"
    )
    op.add_column("transaction_lines", sa.Column("loyalty_held", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    # Issued invoice lines are protected by a trigger, but adding a column or replacing a CHECK touches no row.
    for table in LINE_TABLES:
        op.add_column(table, sa.Column("loyalty_discount_percent", sa.Numeric(5, 2), nullable=True))
        op.create_check_constraint(f"ck_{table}_loyalty_discount_range", table, "loyalty_discount_percent IS NULL OR (loyalty_discount_percent > 0 AND loyalty_discount_percent <= 100)")
        op.drop_constraint(f"ck_{table}_discount_layers", table, type_="check")
        op.create_check_constraint(f"ck_{table}_discount_layers", table, NEW_LAYERS)


def downgrade() -> None:
    # Fails while a line still carries a reward: its price would break the old rule, and dropping it would rewrite history.
    for table in LINE_TABLES:
        op.drop_constraint(f"ck_{table}_discount_layers", table, type_="check")
        op.create_check_constraint(f"ck_{table}_discount_layers", table, OLD_LAYERS)
        op.drop_constraint(f"ck_{table}_loyalty_discount_range", table, type_="check")
        op.drop_column(table, "loyalty_discount_percent")
    op.drop_column("transaction_lines", "loyalty_held")
    op.drop_column("transaction_lines", "completed_at")
    for table in ("loyalty_starts", "loyalty_subjects", "loyalty_rules"):
        op.drop_table(table)
