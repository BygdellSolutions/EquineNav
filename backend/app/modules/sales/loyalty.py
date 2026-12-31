"""The loyalty card: after N visits of a service for the same subject, the next one gets a discount.

The count is never stored. It is worked out from the service lines each time, so reopening, cancelling or crediting an
order corrects the card by itself. Nothing here knows what a subject is (a horse is one only to the Equine module).
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.sales.models import LoyaltyRule, LoyaltyStart, LoyaltySubject, Transaction, TransactionLine, TransactionStatus

CardKey = tuple[str, uuid.UUID, uuid.UUID]  # one card: (subject_type, subject_id, item_id)


@dataclass(frozen=True)
class Visit:
    line_id: uuid.UUID
    completed: bool
    rewarded: bool = False  # a completed line that carries the reward
    held: bool = False  # a person asked for the reward to wait (an overdue invoice)
    hand_priced: bool = False  # an old typed-price line: gives a stamp, never takes the reward


@dataclass(frozen=True)
class Plan:
    rewards: frozenset[uuid.UUID]  # OPEN lines that get the reward
    stamps: int  # permanent stamps (completed visits only), 0..needed


def plan(needed: int, start: int, visits: Sequence[Visit]) -> Plan:
    """`visits` in counting order: the completed ones first, then the open ones."""
    stamps = permanent = min(start, needed)
    rewards = set()
    for visit in visits:
        if visit.completed:
            reward = visit.rewarded
        else:
            reward = stamps >= needed and not visit.held and not visit.hand_priced
            if reward:
                rewards.add(visit.line_id)
        stamps = 0 if reward else min(stamps + 1, needed)
        if visit.completed:
            permanent = stamps
    return Plan(frozenset(rewards), permanent)


def card_since(subject: LoyaltySubject, rule: LoyaltyRule, start: LoyaltyStart | None) -> datetime:
    """From when completed visits count: the card must be switched on, have a rule, and follow any typed number."""
    return max(subject.enabled_at, rule.created_at, *([start.set_at] if start is not None else []))


def card_lines(db: Session, organization_id: uuid.UUID, key: CardKey, since: datetime) -> list[tuple[TransactionLine, Transaction]]:
    """The visits of one card in counting order: orders completed since `since`, then every draft. Cancelled orders are
    left out."""
    subject_type, subject_id, item_id = key
    query = (
        select(TransactionLine, Transaction)
        .join(Transaction, (Transaction.organization_id == TransactionLine.organization_id) & (Transaction.id == TransactionLine.transaction_id))
        .where(
            TransactionLine.organization_id == organization_id,
            TransactionLine.kind == "service",
            TransactionLine.subject_type == subject_type,
            TransactionLine.subject_id == subject_id,
            TransactionLine.item_id == item_id,
        )
    )
    completed = db.execute(
        query.where(Transaction.status == TransactionStatus.COMPLETED, Transaction.completed_at >= since).order_by(
            Transaction.completed_at, TransactionLine.performed_at, TransactionLine.position, TransactionLine.id
        )
    ).all()
    drafts = db.execute(
        query.where(Transaction.status == TransactionStatus.DRAFT).order_by(
            TransactionLine.performed_at, TransactionLine.created_at, TransactionLine.position, TransactionLine.id
        )
    ).all()
    return [(line, tx) for line, tx in (*completed, *drafts)]


def as_visit(line: TransactionLine, tx: Transaction) -> Visit:
    return Visit(
        line_id=line.id,
        completed=tx.status == TransactionStatus.COMPLETED,
        rewarded=line.loyalty_discount_percent is not None,
        held=line.loyalty_held,
        hand_priced=line.priced_by_hand or line.list_unit_price is None,
    )


def card_plan(db: Session, organization_id: uuid.UUID, key: CardKey, subject: LoyaltySubject, rule: LoyaltyRule, start: LoyaltyStart | None) -> Plan:
    lines = card_lines(db, organization_id, key, card_since(subject, rule, start))
    return plan(rule.visits, start.stamps if start is not None else 0, [as_visit(line, tx) for line, tx in lines])
