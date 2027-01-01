"""Setting up loyalty cards: the rule of a catalog service, and for whom the cards are switched on.

The subject is any registered service subject (registry key and id, as on a service line); Sales does not know what
it is. Reading is for every member; changing gives money away, so it is for owners and admins.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import audit, clock
from app.core.authz import roles_required
from app.core.db import get_db
from app.core.entity_registry import registry
from app.core.tenant import TenantContext, get_tenant_context
from app.core.tenant_scope import create_scoped, get_scoped_or_404, reference_error, scoped_select
from app.models import Item, Role
from app.modules.sales import loyalty
from app.modules.sales.loyalty_schemas import CardRead, ListedCards, RuleRead, RuleWrite, StartWrite, SubjectCards, SubjectWrite
from app.modules.sales.models import LoyaltyRule, LoyaltyStart, LoyaltySubject, TransactionLine

router = APIRouter(prefix="/api/loyalty", tags=["loyalty"])
card_admin = roles_required(Role.OWNER, Role.ADMIN)

RULE = "loyalty_rule"
CARD = "loyalty_card"


def _not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")


def _rule(db: Session, ctx: TenantContext, item_id: uuid.UUID) -> LoyaltyRule | None:
    return db.scalar(scoped_select(LoyaltyRule, ctx).where(LoyaltyRule.item_id == item_id))


@router.get("/rules", response_model=list[RuleRead])
def list_rules(ctx: TenantContext = Depends(get_tenant_context), db: Session = Depends(get_db)) -> list[LoyaltyRule]:
    return list(db.scalars(scoped_select(LoyaltyRule, ctx).order_by(LoyaltyRule.item_id)))


@router.post("/rules/{item_id}", response_model=RuleRead)
def set_rule(item_id: uuid.UUID, payload: RuleWrite, ctx: TenantContext = Depends(card_admin), db: Session = Depends(get_db)) -> LoyaltyRule:
    loyalty.lock(db, ctx)
    item = get_scoped_or_404(db, ctx, Item, item_id, for_update=True)  # the item's row lock serializes its rule
    if item.type != "service":
        reference_error(("item_id",), "Only a service can have a loyalty card", "service.not_a_service")
    rule = _rule(db, ctx, item_id)
    if rule is None:
        # The application's clock, like the switch and completion times it is compared with.
        rule = create_scoped(db, ctx, LoyaltyRule, item_id=item_id, visits=payload.visits, percent=payload.percent, created_at=clock.utcnow())
        audit.created(db, ctx, rule, RULE, context=("item", item_id))
    else:
        audit.set_audited(db, ctx, rule, RULE, payload.model_dump(), context=("item", item_id))
    loyalty.refresh(db, ctx, loyalty.draft_keys(db, ctx, TransactionLine.item_id == item_id))
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/rules/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rule(item_id: uuid.UUID, ctx: TenantContext = Depends(card_admin), db: Session = Depends(get_db)) -> Response:
    loyalty.lock(db, ctx)
    get_scoped_or_404(db, ctx, Item, item_id, for_update=True)
    rule = _rule(db, ctx, item_id)
    if rule is None:
        raise _not_found()
    audit.deleted(db, ctx, rule, RULE, context=("item", item_id))
    db.delete(rule)
    # Typed numbers go with the card (as when a horse is switched off), or adding the card again would hand them out again.
    for start in db.scalars(scoped_select(LoyaltyStart, ctx).where(LoyaltyStart.item_id == item_id)):
        audit.deleted(db, ctx, start, CARD, context=(start.subject_type, start.subject_id))
        db.delete(start)
    loyalty.refresh(db, ctx, loyalty.draft_keys(db, ctx, TransactionLine.item_id == item_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _require_subject(db: Session, ctx: TenantContext, subject_type: str, subject_id: uuid.UUID, *, for_update: bool = False) -> None:
    """A record of this organization that a service can be performed for; anything else does not exist."""
    entity = registry.get(subject_type)
    if entity is None or not entity.service_subject:
        raise _not_found()
    query = select(entity.model.id).where(entity.model.organization_id == ctx.organization_id, entity.model.id == subject_id)
    if db.scalar(query.with_for_update() if for_update else query) is None:
        raise _not_found()


def _switch(db: Session, ctx: TenantContext, subject_type: str, subject_id: uuid.UUID) -> LoyaltySubject | None:
    return db.scalar(scoped_select(LoyaltySubject, ctx).where(LoyaltySubject.subject_type == subject_type, LoyaltySubject.subject_id == subject_id))


def _starts(db: Session, ctx: TenantContext, subject_type: str, subject_id: uuid.UUID) -> dict[uuid.UUID, LoyaltyStart]:
    query = scoped_select(LoyaltyStart, ctx).where(LoyaltyStart.subject_type == subject_type, LoyaltyStart.subject_id == subject_id)
    return {start.item_id: start for start in db.scalars(query)}


def _cards(db: Session, ctx: TenantContext, subject_type: str, subject_id: uuid.UUID) -> SubjectCards:
    switch = _switch(db, ctx, subject_type, subject_id)
    starts = _starts(db, ctx, subject_type, subject_id)
    rows = db.execute(
        select(LoyaltyRule, Item.name)
        .join(Item, (Item.organization_id == LoyaltyRule.organization_id) & (Item.id == LoyaltyRule.item_id))
        .where(LoyaltyRule.organization_id == ctx.organization_id)
        .order_by(Item.name, Item.id)
    ).all()
    cards = []
    for rule, name in rows:
        start = starts.get(rule.item_id)
        stamps = 0
        if switch is not None:
            stamps = loyalty.card_plan(db, ctx.organization_id, (subject_type, subject_id, rule.item_id), switch, rule, start).stamps
        cards.append(CardRead(
            item_id=rule.item_id, item_name=name, visits=rule.visits, percent=rule.percent, starting=start.stamps if start else 0, starting_saved=start is not None,
            stamps=stamps, reward_waiting=switch is not None and stamps >= rule.visits,
        ))
    return SubjectCards(enabled=switch is not None, cards=cards)


@router.get("/subjects/{subject_type}", response_model=list[ListedCards])
def list_cards(
    subject_type: str, ids: list[uuid.UUID] = Query(default=[], alias="id", max_length=100),
    ctx: TenantContext = Depends(get_tenant_context), db: Session = Depends(get_db),
) -> list[ListedCards]:
    """The cards of those among `id` that are switched on, for a list of subjects. The rest, and unknown ids, are left out."""
    on = db.scalars(scoped_select(LoyaltySubject, ctx).where(LoyaltySubject.subject_type == subject_type, LoyaltySubject.subject_id.in_(ids)))
    # shortcut: counts one subject and service at a time, batch the visit query if a page of horses gets slow
    return [ListedCards(subject_id=row.subject_id, cards=_cards(db, ctx, subject_type, row.subject_id).cards) for row in on]


@router.get("/subjects/{subject_type}/{subject_id}", response_model=SubjectCards)
def read_cards(subject_type: str, subject_id: uuid.UUID, ctx: TenantContext = Depends(get_tenant_context), db: Session = Depends(get_db)) -> SubjectCards:
    _require_subject(db, ctx, subject_type, subject_id)
    return _cards(db, ctx, subject_type, subject_id)


@router.post("/subjects/{subject_type}/{subject_id}", response_model=SubjectCards)
def switch_cards(
    subject_type: str, subject_id: uuid.UUID, payload: SubjectWrite, ctx: TenantContext = Depends(card_admin), db: Session = Depends(get_db)
) -> SubjectCards:
    loyalty.lock(db, ctx)
    _require_subject(db, ctx, subject_type, subject_id, for_update=True)  # one change of a subject's cards at a time
    switch = _switch(db, ctx, subject_type, subject_id)
    context = (subject_type, subject_id)
    if payload.enabled and switch is None:
        switch = create_scoped(db, ctx, LoyaltySubject, subject_type=subject_type, subject_id=subject_id, enabled_at=clock.utcnow())
        audit.created(db, ctx, switch, CARD, context=context)
    elif not payload.enabled and switch is not None:
        for start in _starts(db, ctx, subject_type, subject_id).values():  # switching on again starts from what is typed then
            audit.deleted(db, ctx, start, CARD, context=context)
            db.delete(start)
        audit.deleted(db, ctx, switch, CARD, context=context)
        db.delete(switch)
    on_subject = (TransactionLine.subject_type == subject_type, TransactionLine.subject_id == subject_id)
    loyalty.refresh(db, ctx, loyalty.draft_keys(db, ctx, *on_subject))
    db.commit()
    return _cards(db, ctx, subject_type, subject_id)


@router.post("/subjects/{subject_type}/{subject_id}/items/{item_id}", response_model=SubjectCards)
def set_starting_number(
    subject_type: str, subject_id: uuid.UUID, item_id: uuid.UUID, payload: StartWrite,
    ctx: TenantContext = Depends(card_admin), db: Session = Depends(get_db),
) -> SubjectCards:
    loyalty.lock(db, ctx)
    _require_subject(db, ctx, subject_type, subject_id, for_update=True)
    rule = _rule(db, ctx, item_id)
    if rule is None:
        raise _not_found()
    switch = _switch(db, ctx, subject_type, subject_id)
    if switch is None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Switch the loyalty card on first")
    if payload.starting > rule.visits:
        reference_error(("starting",), f"At most {rule.visits}, the number of services needed on the card", "loyalty.starting_too_high")
    start = _starts(db, ctx, subject_type, subject_id).get(item_id)
    if start is not None:
        if payload.starting == start.stamps:
            return _cards(db, ctx, subject_type, subject_id)  # a repeated click must not restart the count
        # Typing again would overwrite what the system has counted since.
        raise HTTPException(status.HTTP_409_CONFLICT, detail="The number from the paper card has already been saved")
    # Zero carries nothing over, so counting goes on from the switch instead of restarting here.
    set_at = clock.utcnow() if payload.starting else switch.enabled_at
    start = create_scoped(db, ctx, LoyaltyStart, subject_type=subject_type, subject_id=subject_id, item_id=item_id, stamps=payload.starting, set_at=set_at)
    audit.created(db, ctx, start, CARD, context=(subject_type, subject_id))
    loyalty.refresh(db, ctx, {(subject_type, subject_id, item_id)})
    db.commit()
    return _cards(db, ctx, subject_type, subject_id)
