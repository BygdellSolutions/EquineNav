"""What the database itself guarantees about the loyalty card."""

import uuid
from datetime import datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.sales.models import LoyaltyRule, LoyaltyStart, LoyaltySubject
from tests.factories import make_item, make_line, make_org, make_transaction

D = Decimal


def _draft(db: Session):
    org = make_org(db, "Solo")
    item = make_item(db, org, "Massage", price_ex_vat="300.00")
    return org, item, make_transaction(db, org, lines=[])


def test_a_reward_line_carries_no_other_discount(db_session: Session):
    org, item, tx = _draft(db_session)
    with pytest.raises(IntegrityError, match="ck_transaction_lines_discount_layers"), db_session.begin_nested():
        make_line(
            db_session, org, tx, item=item, unit_price_ex_vat="150.00", list_unit_price=D("300.00"),
            catalog_discount_percent=D("10"), loyalty_discount_percent=D("50"),
        )


def test_a_free_reward_line_is_allowed(db_session: Session):
    org, item, tx = _draft(db_session)
    line = make_line(db_session, org, tx, item=item, unit_price_ex_vat="0.00", list_unit_price=D("300.00"), loyalty_discount_percent=D("100"))
    assert line.net_amount == D("0.00") and line.loyalty_held is False


@pytest.mark.parametrize("percent", ["0", "100.01"])
def test_a_reward_is_between_above_0_and_100(db_session: Session, percent):
    org, item, _ = _draft(db_session)
    with pytest.raises(IntegrityError, match="ck_loyalty_rules_percent_range"), db_session.begin_nested():
        db_session.add(LoyaltyRule(organization_id=org.id, item_id=item.id, visits=6, percent=D(percent)))


def test_deleting_an_item_deletes_its_rule_and_starting_numbers(db_session: Session):
    org, item, _ = _draft(db_session)
    horse_id = uuid.uuid4()
    db_session.add_all([
        LoyaltyRule(organization_id=org.id, item_id=item.id, visits=6, percent=D("50")),
        LoyaltySubject(organization_id=org.id, subject_type="horse", subject_id=horse_id, enabled_at=datetime.now(timezone.utc)),
        LoyaltyStart(organization_id=org.id, subject_type="horse", subject_id=horse_id, item_id=item.id, stamps=4, set_at=datetime.now(timezone.utc)),
    ])
    db_session.flush()
    db_session.delete(item)
    db_session.flush()
    for model in (LoyaltyRule, LoyaltyStart):
        assert db_session.scalar(select(func.count()).select_from(model).where(model.organization_id == org.id)) == 0
