"""Setting up the loyalty card: a rule on a service, the switch on a horse, and stamps from a paper card."""

import uuid
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuditEvent, ItemType, Role
from tests.factories import add_member, make_horse, make_item, make_org, make_user


def world(db: Session, role: Role = Role.OWNER, name: str = "Solo"):
    org = make_org(db, name)
    user = make_user(db)
    add_member(db, org, user, role)
    return SimpleNamespace(
        org=org,
        headers={"X-Dev-User-Email": user.email},
        massage=make_item(db, org, "Massage", price_ex_vat="300.00"),
        horse=make_horse(db, org, "Bob"),
    )


def rule_url(item) -> str:
    return f"/api/loyalty/rules/{item.id}"


def card_url(horse) -> str:
    return f"/api/loyalty/subjects/horse/{horse.id}"


def ok(response):
    assert response.status_code in (200, 204), response.text
    return response.json() if response.status_code == 200 else None


def test_a_rule_is_set_changed_listed_and_removed(client: TestClient, db_session: Session):
    w = world(db_session)
    saved = ok(client.post(rule_url(w.massage), json={"visits": 6, "percent": "50"}, headers=w.headers))
    assert saved == {"item_id": str(w.massage.id), "visits": 6, "percent": "50.00"}
    ok(client.post(rule_url(w.massage), json={"visits": 5, "percent": "100"}, headers=w.headers))
    assert [(r["visits"], r["percent"]) for r in ok(client.get("/api/loyalty/rules", headers=w.headers))] == [(5, "100.00")]
    ok(client.delete(rule_url(w.massage), headers=w.headers))
    assert ok(client.get("/api/loyalty/rules", headers=w.headers)) == []
    assert client.delete(rule_url(w.massage), headers=w.headers).status_code == 404
    events = db_session.scalars(
        select(AuditEvent).where(AuditEvent.organization_id == w.org.id, AuditEvent.context_type == "item", AuditEvent.context_id == w.massage.id).order_by(AuditEvent.id)
    ).all()
    assert [(e.entity_type, e.action) for e in events] == [("loyalty_rule", "created"), ("loyalty_rule", "updated"), ("loyalty_rule", "deleted")]


@pytest.mark.parametrize("body", [{"visits": 0, "percent": "50"}, {"visits": 101, "percent": "50"}, {"visits": 6, "percent": "0.5"}, {"visits": 6, "percent": "101"}])
def test_a_rule_out_of_range_is_refused(client: TestClient, db_session: Session, body):
    w = world(db_session)
    assert client.post(rule_url(w.massage), json=body, headers=w.headers).status_code == 422


def test_only_a_service_can_have_a_card(client: TestClient, db_session: Session):
    w = world(db_session)
    pad = make_item(db_session, w.org, "Saddle pad", type=ItemType.PRODUCT, unit="pcs")
    response = client.post(rule_url(pad), json={"visits": 6, "percent": "50"}, headers=w.headers)
    assert response.status_code == 422 and response.json()["detail"][0]["type"] == "service.not_a_service"


@pytest.mark.parametrize("role", [Role.EMPLOYEE, Role.ACCOUNTANT, Role.VIEWER])
def test_only_owners_and_admins_change_anything(client: TestClient, db_session: Session, role):
    w = world(db_session, role)
    for method, url, body in (
        ("post", rule_url(w.massage), {"visits": 6, "percent": "50"}),
        ("delete", rule_url(w.massage), None),
        ("post", card_url(w.horse), {"enabled": True}),
        ("post", f"{card_url(w.horse)}/items/{w.massage.id}", {"starting": 1}),
    ):
        response = client.request(method, url, json=body, headers=w.headers)
        assert response.status_code == 403, (method, url, response.text)
    assert client.get("/api/loyalty/rules", headers=w.headers).status_code == 200
    assert client.get(card_url(w.horse), headers=w.headers).status_code == 200


def test_switching_a_horse_on_shows_one_card_per_rule(client: TestClient, db_session: Session):
    w = world(db_session)
    ok(client.post(rule_url(w.massage), json={"visits": 6, "percent": "50"}, headers=w.headers))
    off = ok(client.get(card_url(w.horse), headers=w.headers))
    assert off["enabled"] is False and [c["item_name"] for c in off["cards"]] == ["Massage"]
    on = ok(client.post(card_url(w.horse), json={"enabled": True}, headers=w.headers))
    assert on["enabled"] is True
    assert on["cards"] == [{"item_id": str(w.massage.id), "item_name": "Massage", "visits": 6, "percent": "50.00", "starting": 0, "starting_saved": False, "stamps": 0, "reward_waiting": False}]
    trim = make_item(db_session, w.org, "Trim")  # a card added later is on for the horse too
    ok(client.post(rule_url(trim), json={"visits": 3, "percent": "100"}, headers=w.headers))
    assert [c["item_name"] for c in ok(client.get(card_url(w.horse), headers=w.headers))["cards"]] == ["Massage", "Trim"]


def test_a_starting_number_is_the_stamps_already_collected(client: TestClient, db_session: Session):
    w = world(db_session)
    ok(client.post(rule_url(w.massage), json={"visits": 6, "percent": "50"}, headers=w.headers))
    start_url = f"{card_url(w.horse)}/items/{w.massage.id}"
    assert client.post(start_url, json={"starting": 4}, headers=w.headers).status_code == 409  # not switched on yet
    ok(client.post(card_url(w.horse), json={"enabled": True}, headers=w.headers))
    card = ok(client.post(start_url, json={"starting": 4}, headers=w.headers))["cards"][0]
    assert (card["starting"], card["stamps"], card["reward_waiting"]) == (4, 4, False)
    assert card["starting_saved"] is True
    # Once only: the paper card is carried over, and the count is the system's from then on.
    refused = client.post(start_url, json={"starting": 6}, headers=w.headers)
    assert refused.status_code == 409 and refused.json()["detail"] == "The number from the paper card has already been saved"
    assert ok(client.post(start_url, json={"starting": 4}, headers=w.headers))["cards"][0]["stamps"] == 4  # a repeated click is harmless
    # Switched off and on again: the number is typed afresh.
    ok(client.post(card_url(w.horse), json={"enabled": False}, headers=w.headers))
    card = ok(client.post(card_url(w.horse), json={"enabled": True}, headers=w.headers))["cards"][0]
    assert (card["starting"], card["stamps"], card["starting_saved"]) == (0, 0, False)
    assert client.post(start_url, json={"starting": 7}, headers=w.headers).status_code == 422


def test_another_organizations_item_and_horse_do_not_exist(client: TestClient, db_session: Session):
    mine, theirs = world(db_session), world(db_session, name="Other")
    ok(client.post(rule_url(theirs.massage), json={"visits": 6, "percent": "50"}, headers=theirs.headers))
    assert ok(client.get("/api/loyalty/rules", headers=mine.headers)) == []
    for method, url, body in (
        ("post", rule_url(theirs.massage), {"visits": 2, "percent": "50"}),
        ("delete", rule_url(theirs.massage), None),
        ("get", card_url(theirs.horse), None),
        ("post", card_url(theirs.horse), {"enabled": True}),
        ("post", f"{card_url(theirs.horse)}/items/{theirs.massage.id}", {"starting": 1}),
        ("get", f"/api/loyalty/subjects/horse/{uuid.uuid4()}", None),
        ("get", f"/api/loyalty/subjects/transaction/{uuid.uuid4()}", None),  # not something a service is performed for
    ):
        response = client.request(method, url, json=body, headers=mine.headers)
        assert response.status_code == 404, (method, url, response.text)


def test_a_list_gets_the_cards_of_the_switched_on_horses_only(client: TestClient, db_session: Session):
    w, theirs = world(db_session), world(db_session, name="Other")
    off = make_horse(db_session, w.org, "Kalle")
    for side in (w, theirs):
        ok(client.post(rule_url(side.massage), json={"visits": 6, "percent": "50"}, headers=side.headers))
        ok(client.post(card_url(side.horse), json={"enabled": True}, headers=side.headers))
        ok(client.post(f"{card_url(side.horse)}/items/{side.massage.id}", json={"starting": 4}, headers=side.headers))

    found = ok(client.get("/api/loyalty/subjects/horse", params={"id": [str(w.horse.id), str(off.id), str(theirs.horse.id)]}, headers=w.headers))

    assert [(row["subject_id"], [(card["stamps"], card["visits"]) for card in row["cards"]]) for row in found] == [(str(w.horse.id), [(4, 6)])]
    assert ok(client.get("/api/loyalty/subjects/horse", headers=w.headers)) == []


def test_zero_is_a_number_to_save_for_a_horse_starting_from_scratch(client: TestClient, db_session: Session):
    w = world(db_session)
    ok(client.post(rule_url(w.massage), json={"visits": 6, "percent": "50"}, headers=w.headers))
    ok(client.post(card_url(w.horse), json={"enabled": True}, headers=w.headers))
    start_url = f"{card_url(w.horse)}/items/{w.massage.id}"

    card = ok(client.post(start_url, json={"starting": 0}, headers=w.headers))["cards"][0]

    assert (card["starting"], card["starting_saved"], card["stamps"]) == (0, True, 0)
    assert client.post(start_url, json={"starting": 4}, headers=w.headers).status_code == 409  # saved once, zero too
