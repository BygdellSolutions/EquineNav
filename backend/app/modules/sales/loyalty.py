"""The loyalty card: after N visits of a service for the same subject, the next one gets a discount.

The count is never stored. It is worked out from the service lines each time, so reopening, cancelling or crediting an
order corrects the card by itself. Nothing here knows what a subject is (a horse is one only to the Equine module).
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core import audit, discounts
from app.core.entity_registry import registry
from app.core.tenant import TenantContext
from app.core.tenant_scope import scoped_select
from app.modules.sales.models import LoyaltyRule, LoyaltyStart, LoyaltySubject, Transaction, TransactionLine, TransactionStatus
from app.modules.sales.pricing import discounted_unit_price
from app.modules.sales.service import calculate

CardKey = tuple[str, uuid.UUID, uuid.UUID]  # one card: (subject_type, subject_id, item_id)


@dataclass(frozen=True)
class Visit:
    line_id: uuid.UUID
    completed: bool
    rewarded: bool = False  # a completed line that carries the reward
    held: bool = False  # a person asked for the reward to wait (an overdue invoice)
    hand_priced: bool = False  # an old typed-price line: gives a stamp, never takes the reward
    reopened: bool = False  # completed once and now open again: keeps its place and reward, its stamp waits


@dataclass(frozen=True)
class Plan:
    rewards: frozenset[uuid.UUID]  # OPEN lines that get the reward
    stamps: int  # permanent stamps (completed visits only), 0..needed


def plan(needed: int, start: int, visits: Sequence[Visit]) -> Plan:
    """`visits` in counting order: the completed ones first, then the open ones."""
    stamps = permanent = min(start, needed)  # `permanent`: what completed orders alone give, as the card status shows
    rewards = set()
    for visit in visits:
        if visit.completed:
            reward = visit.rewarded
        else:
            reward = stamps >= needed and not visit.held and not visit.hand_priced
            if reward:
                rewards.add(visit.line_id)
        stamps = 0 if reward else min(stamps + 1, needed)
        if visit.completed and not visit.reopened:
            permanent = 0 if reward else min(permanent + 1, needed)
    return Plan(frozenset(rewards), permanent)


def card_since(subject: LoyaltySubject, rule: LoyaltyRule, start: LoyaltyStart | None) -> datetime:
    """From when completed visits count: the card must be switched on, have a rule, and follow any typed number."""
    return max(subject.enabled_at, rule.created_at, *([start.set_at] if start is not None else []))


def _visits_query(organization_id: uuid.UUID, key: CardKey):
    subject_type, subject_id, item_id = key
    return (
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


def open_lines(db: Session, organization_id: uuid.UUID, key: CardKey) -> list[tuple[TransactionLine, Transaction]]:
    """The visits not decided yet: on draft orders and never completed. Only these are repriced."""
    query = _visits_query(organization_id, key).where(Transaction.status == TransactionStatus.DRAFT, TransactionLine.completed_at.is_(None))
    return list(db.execute(query.order_by(TransactionLine.performed_at, TransactionLine.created_at, TransactionLine.position, TransactionLine.id)).all())


def card_lines(db: Session, organization_id: uuid.UUID, key: CardKey, since: datetime) -> list[tuple[TransactionLine, Transaction]]:
    """The visits of one card in counting order: those first completed since `since` (reopened ones keep their place),
    then every open one. Cancelled orders are left out, and a sale completed before `since` stays out when reopened."""
    query = _visits_query(organization_id, key)
    completed = db.execute(
        query.where(Transaction.status != TransactionStatus.CANCELLED, TransactionLine.completed_at >= since).order_by(
            TransactionLine.completed_at, TransactionLine.performed_at, TransactionLine.position, TransactionLine.id
        )
    ).all()
    credited: set[uuid.UUID] = set()  # fully credited sales did not happen (Invoicing answers)
    if completed:
        for answer in registry.call_hooks("order.credited_lines", db, organization_id, [line.id for line, _ in completed]):
            credited |= answer
    return [(line, tx) for line, tx in (*completed, *open_lines(db, organization_id, key)) if line.id not in credited]


def as_visit(line: TransactionLine, tx: Transaction) -> Visit:
    return Visit(
        line_id=line.id,
        completed=line.completed_at is not None,
        reopened=tx.status == TransactionStatus.DRAFT,
        rewarded=line.loyalty_discount_percent is not None,
        held=line.loyalty_held,
        hand_priced=line.priced_by_hand or line.list_unit_price is None,
    )


def card_plan(db: Session, organization_id: uuid.UUID, key: CardKey, subject: LoyaltySubject, rule: LoyaltyRule, start: LoyaltyStart | None) -> Plan:
    lines = card_lines(db, organization_id, key, card_since(subject, rule, start))
    return plan(rule.visits, start.stamps if start is not None else 0, [as_visit(line, tx) for line, tx in lines])


def lock(db: Session, ctx: TenantContext) -> None:
    """Order writes of one organization wait for each other, so two of them cannot both give the same reward. Take it
    BEFORE any row lock (the other order deadlocks); it is released at commit.

    shortcut: one lock per organization; narrow it to the card if order writes get slow."""
    db.execute(text("select pg_advisory_xact_lock(hashtextextended(:key, 0))"), {"key": f"loyalty:{ctx.organization_id}"})


def line_keys(lines) -> set[CardKey]:
    """The cards these lines count on."""
    return {
        (line.subject_type, line.subject_id, line.item_id)
        for line in lines
        if line.kind == "service" and line.subject_type is not None and line.item_id is not None
    }


def order_keys(db: Session, ctx: TenantContext, transaction_id: uuid.UUID) -> set[CardKey]:
    return line_keys(db.scalars(scoped_select(TransactionLine, ctx).where(TransactionLine.transaction_id == transaction_id)))


def draft_keys(db: Session, ctx: TenantContext, *conditions) -> set[CardKey]:
    """The cards on open orders' lines matching `conditions` (TransactionLine columns): what a changed rule or switch touches."""
    query = (
        scoped_select(TransactionLine, ctx)
        .join(Transaction, (Transaction.organization_id == TransactionLine.organization_id) & (Transaction.id == TransactionLine.transaction_id))
        .where(Transaction.status == TransactionStatus.DRAFT, *conditions)
    )
    return line_keys(db.scalars(query))


def refresh(db: Session, ctx: TenantContext, keys: set[CardKey]) -> None:
    """Make the open, never-completed lines of these cards carry exactly the rewards the count gives. Completed orders are never
    touched. A changed line is recorded and moves its ORDER's version, not its own: a booking treats a line with a moved
    version as edited by a person. Flushes, never commits."""
    db.flush()
    changed: dict[uuid.UUID, Transaction] = {}
    for key in sorted(keys, key=str):
        subject_type, subject_id, item_id = key
        switch = db.scalar(scoped_select(LoyaltySubject, ctx).where(LoyaltySubject.subject_type == subject_type, LoyaltySubject.subject_id == subject_id))
        rule = db.scalar(scoped_select(LoyaltyRule, ctx).where(LoyaltyRule.item_id == item_id))
        rewards: frozenset[uuid.UUID] = frozenset()
        if switch is not None and rule is not None:
            start = db.scalar(
                scoped_select(LoyaltyStart, ctx).where(
                    LoyaltyStart.subject_type == subject_type, LoyaltyStart.subject_id == subject_id, LoyaltyStart.item_id == item_id
                )
            )
            rewards = card_plan(db, ctx.organization_id, key, switch, rule, start).rewards
        for line, tx in open_lines(db, ctx.organization_id, key):
            percent = rule.percent if line.id in rewards else None
            if percent is None and line.loyalty_discount_percent is None:
                continue
            if percent is not None:  # the reward replaces every other discount
                catalog = customer = None
                price = discounted_unit_price(line.list_unit_price, percent, None)
            else:  # the usual discounts again, on the price the line already has
                catalog = discounts.catalog_percent(db, ctx.organization_id, line.item_id, tx.transaction_date)
                customer = discounts.customer_percent(db, ctx.organization_id, tx.billing_customer_id)
                price = discounted_unit_price(line.list_unit_price, catalog, customer)
            if (percent, price) == (line.loyalty_discount_percent, line.unit_price_ex_vat):
                continue
            amounts = calculate(line.quantity, price, line.vat_rate)
            audit.set_audited(
                db, ctx, line, "transaction_line",
                dict(
                    loyalty_discount_percent=percent, catalog_discount_percent=catalog, customer_discount_percent=customer,
                    line_discount_percent=None, unit_price_ex_vat=price,
                    net_amount=amounts.net, vat_amount=amounts.vat, gross_amount=amounts.gross,
                ),
                context=("transaction", tx.id),
            )
            changed[tx.id] = tx
    for tx in changed.values():
        tx.version += 1
        audit.stamp(tx, ctx)
    db.flush()
