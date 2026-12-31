"""Orders apply the loyalty card by themselves: after 6 massages for a horse the next one is 50 % off.

The massage costs 300.00 and the billing customer has 5 % discount, so a normal line is 285.00 and a reward line, which
replaces that discount, is 150.00.
"""

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuditEvent, Role
from tests.factories import add_member, make_customer, make_horse, make_item, make_org, make_user

NORMAL, REWARD = "285.00", "150.00"


@pytest.fixture
def w(client: TestClient, db_session: Session):
    org = make_org(db_session, "Solo")
    user = make_user(db_session)
    add_member(db_session, org, user, Role.OWNER)
    headers = {"X-Dev-User-Email": user.email}
    anna = make_customer(db_session, org, "Anna Andersson", default_discount_percent="5")
    world = SimpleNamespace(
        client=client, db=db_session, org=org, user=user, headers=headers, anna=anna,
        massage=make_item(db_session, org, "Massage", price_ex_vat="300.00"),
        bob=make_horse(db_session, org, "Bob", owner=anna),
        kalle=make_horse(db_session, org, "Kalle", owner=anna),
    )
    ok(client.post(f"/api/loyalty/rules/{world.massage.id}", json={"visits": 6, "percent": "50"}, headers=headers))
    switch(world, world.bob)
    return world


def ok(response):
    assert response.status_code in (200, 201, 204), response.text
    return response.json() if response.status_code != 204 else None


def switch(w, horse, enabled: bool = True):
    ok(w.client.post(f"/api/loyalty/subjects/horse/{horse.id}", json={"enabled": enabled}, headers=w.headers))


def start_at(w, horse, stamps: int):
    ok(w.client.post(f"/api/loyalty/subjects/horse/{horse.id}/items/{w.massage.id}", json={"starting": stamps}, headers=w.headers))


def massage(w, horse, day: int, **more) -> dict:
    return {"kind": "service", "item_id": str(w.massage.id), "quantity": "1", "subject_type": "horse", "subject_id": str(horse.id), "performed_at": f"2026-12-{day:02d}T12:00:00", **more}


def order(w, *days: int, horse=None, **more) -> dict:
    lines = [massage(w, horse or w.bob, day) for day in days]
    return ok(w.client.post("/api/transactions", json={"billing_customer_id": str(w.anna.id), "lines": lines, **more}, headers=w.headers))


def read(w, tx: dict) -> dict:
    return ok(w.client.get(f"/api/transactions/{tx['id']}", headers=w.headers))


def prices(w, tx: dict) -> list[str]:
    return [line["unit_price_ex_vat"] for line in read(w, tx)["lines"]]


def step(w, tx: dict, action: str) -> dict:
    return ok(w.client.post(f"/api/transactions/{tx['id']}/{action}", headers=w.headers))


def line_url(tx: dict, line: dict) -> str:
    return f"/api/transactions/{tx['id']}/lines/{line['id']}"


def test_three_lines_on_one_open_order_reward_the_third(w):
    start_at(w, w.bob, 4)
    tx = order(w, 14, 21, 25)
    assert prices(w, tx) == [NORMAL, NORMAL, REWARD]
    third = read(w, tx)["lines"][2]
    assert (third["loyalty_discount_percent"], third["customer_discount_percent"], third["net_amount"], third["version"]) == ("50.00", None, REWARD, 1)
    ok(w.client.delete(line_url(tx, read(w, tx)["lines"][1]), headers=w.headers))
    assert prices(w, tx) == [NORMAL, NORMAL]


def test_a_line_added_later_gets_the_reward_and_an_earlier_date_takes_it_over(w):
    start_at(w, w.bob, 6)
    tx = order(w)
    added = ok(w.client.post(f"/api/transactions/{tx['id']}/lines", json=massage(w, w.bob, 20), headers=w.headers))
    assert added["unit_price_ex_vat"] == REWARD
    ok(w.client.post(f"/api/transactions/{tx['id']}/lines", json=massage(w, w.bob, 10), headers=w.headers))
    assert sorted((l["performed_at"][:10], l["unit_price_ex_vat"]) for l in read(w, tx)["lines"]) == [("2026-12-10", REWARD), ("2026-12-20", NORMAL)]


def test_completed_orders_count_and_never_change(w):
    done = [order(w, day) for day in range(1, 7)]
    for tx in done:
        step(w, tx, "complete")
    seventh = order(w, 7)
    assert prices(w, seventh) == [REWARD]
    step(w, seventh, "complete")
    eighth = order(w, 8)
    assert prices(w, eighth) == [NORMAL]  # the count restarted
    assert [prices(w, tx) for tx in done] == [[NORMAL]] * 6 and prices(w, seventh) == [REWARD]


def test_orders_completed_before_the_switch_are_not_counted(w):
    switch(w, w.bob, False)
    for day in range(1, 7):
        step(w, order(w, day), "complete")
    switch(w, w.bob)
    assert prices(w, order(w, 7)) == [NORMAL]


def test_cancelling_an_earlier_visit_keeps_a_given_reward(w):
    start_at(w, w.bob, 5)
    sixth, seventh = order(w, 6), order(w, 7)
    assert prices(w, seventh) == [REWARD]
    step(w, sixth, "complete")
    step(w, seventh, "complete")
    step(w, sixth, "cancel")
    assert prices(w, seventh) == [REWARD]
    assert prices(w, order(w, 8)) == [NORMAL]


def test_cancelling_the_reward_order_frees_the_reward(w):
    start_at(w, w.bob, 6)
    seventh = order(w, 7)
    step(w, seventh, "complete")
    later = order(w, 8)
    assert prices(w, later) == [NORMAL]
    step(w, seventh, "cancel")
    assert prices(w, later) == [REWARD]


def test_a_second_open_order_does_not_get_the_same_reward(w):
    start_at(w, w.bob, 6)
    first, second = order(w, 14), order(w, 21)
    assert (prices(w, first), prices(w, second)) == ([REWARD], [NORMAL])
    ok(w.client.delete(f"/api/transactions/{first['id']}", headers=w.headers))
    assert prices(w, second) == [REWARD]


def test_reopening_the_reward_order_keeps_its_reward(w):
    start_at(w, w.bob, 6)
    tx = order(w, 7)
    step(w, tx, "complete")
    step(w, tx, "reopen")
    assert prices(w, tx) == [REWARD]


def test_changing_the_horse_on_a_line_recalculates_both_cards(w):
    start_at(w, w.bob, 6)
    first, second = order(w, 14), order(w, 21)
    line = read(w, first)["lines"][0]
    ok(w.client.patch(line_url(first, line), json={"subject_type": "horse", "subject_id": str(w.kalle.id)}, headers=w.headers))
    assert (prices(w, first), prices(w, second)) == ([NORMAL], [REWARD])


def test_changing_the_billing_customer_keeps_the_reward(w):
    start_at(w, w.bob, 6)
    tx = order(w, 7, 8)
    other = make_customer(w.db, w.org, "Stable", default_discount_percent="10")
    ok(w.client.patch(f"/api/transactions/{tx['id']}", json={"billing_customer_id": str(other.id)}, headers={**w.headers, "If-Match": f'"{tx["header_version"]}"'}))
    assert prices(w, tx) == [REWARD, "270.00"]


def test_holding_moves_the_reward_and_using_brings_it_back(w):
    start_at(w, w.bob, 6)
    tx = order(w, 14, 21)
    first = read(w, tx)["lines"][0]
    held = ok(w.client.post(f"{line_url(tx, first)}/loyalty", json={"held": True}, headers=w.headers))
    assert (held["loyalty_held"], held["unit_price_ex_vat"], held["customer_discount_percent"]) == (True, NORMAL, "5.00")
    assert prices(w, tx) == [NORMAL, REWARD]
    ok(w.client.post(f"{line_url(tx, first)}/loyalty", json={"held": False}, headers=w.headers))
    assert prices(w, tx) == [REWARD, NORMAL]
    second = read(w, tx)["lines"][1]
    assert w.client.post(f"{line_url(tx, second)}/loyalty", json={"held": True}, headers=w.headers).json()["detail"][0]["type"] == "line.not_reward"


def test_a_line_discount_on_a_reward_line_is_refused(w):
    start_at(w, w.bob, 6)
    tx = order(w)
    line = ok(w.client.post(f"/api/transactions/{tx['id']}/lines", json=massage(w, w.bob, 7, line_discount_percent="10"), headers=w.headers))
    assert (line["unit_price_ex_vat"], line["line_discount_percent"]) == (REWARD, None)  # typed before it became the reward: cleared
    refused = w.client.patch(line_url(tx, line), json={"line_discount_percent": "10"}, headers=w.headers)
    assert refused.status_code == 422 and refused.json()["detail"][0]["type"] == "line.loyalty_reward"
    ok(w.client.patch(line_url(tx, line), json={"line_discount_percent": None, "quantity": "2"}, headers=w.headers))
    assert read(w, tx)["lines"][0]["net_amount"] == "300.00"


def test_changing_the_service_of_a_reward_line_prices_it_as_that_service(w):
    start_at(w, w.bob, 6)
    tx = order(w, 7)
    trim = make_item(w.db, w.org, "Trim", price_ex_vat="100.00")
    ok(w.client.patch(line_url(tx, read(w, tx)["lines"][0]), json={"item_id": str(trim.id)}, headers=w.headers))
    assert prices(w, tx) == ["95.00"]


def test_changing_the_rule_or_switching_off_updates_open_orders(w):
    start_at(w, w.bob, 5)
    tx = order(w, 7)
    assert prices(w, tx) == [NORMAL]
    ok(w.client.post(f"/api/loyalty/rules/{w.massage.id}", json={"visits": 5, "percent": "100"}, headers=w.headers))
    assert prices(w, tx) == ["0.00"]
    switch(w, w.bob, False)
    assert prices(w, tx) == [NORMAL]
    switch(w, w.bob)
    start_at(w, w.bob, 5)
    assert prices(w, tx) == ["0.00"]
    ok(w.client.delete(f"/api/loyalty/rules/{w.massage.id}", headers=w.headers))
    assert prices(w, tx) == [NORMAL]


def test_the_changed_line_and_order_are_recorded_and_the_order_moves_on(w):
    start_at(w, w.bob, 6)
    later = order(w, 20)
    before = read(w, later)["version"]
    order(w, 10)  # an earlier visit takes the reward over
    assert read(w, later)["version"] > before
    line = read(w, later)["lines"][0]
    changes = [e.changes for e in w.db.scalars(select(AuditEvent).where(AuditEvent.organization_id == w.org.id, AuditEvent.entity_type == "transaction_line", AuditEvent.action == "updated")) if str(e.entity_id) == line["id"]]
    assert changes and changes[-1]["loyalty_discount_percent"] == {"from": "50.00", "to": None}


def test_a_horse_without_the_switch_gets_nothing(w):
    assert prices(w, order(w, *range(1, 9), horse=w.kalle)) == [NORMAL] * 8


def test_a_booking_update_still_removes_a_repriced_line(w):
    start_at(w, w.bob, 6)
    body = {"title": "Stable day", "starts_at": "2026-12-07T09:00:00+01:00", "ends_at": "2026-12-07T10:00:00+01:00", "practitioner_user_id": str(w.user.id), "customer_id": str(w.anna.id),
            "subjects": [{"subject_type": "horse", "subject_id": str(w.bob.id)}], "items": [str(w.massage.id)]}
    booking = ok(w.client.post("/api/appointments", json=body, headers=w.headers))
    etag = lambda a: {**w.headers, "If-Match": f'"{a["version"]}"'}
    made = ok(w.client.post(f"/api/appointments/{booking['id']}/order", headers=etag(booking)))
    booking = ok(w.client.get(f"/api/appointments/{booking['id']}", headers=w.headers))
    assert prices(w, {"id": booking["order_id"]}) == [REWARD], made
    booking = ok(w.client.patch(f"/api/appointments/{booking['id']}", json={"subjects": [{"subject_type": "horse", "subject_id": str(w.kalle.id)}]}, headers=etag(booking)))
    ok(w.client.post(f"/api/appointments/{booking['id']}/order/update", headers=etag(booking)))
    lines = read(w, {"id": booking["order_id"]})["lines"]
    assert [(l["subject_id"], l["unit_price_ex_vat"]) for l in lines] == [(str(w.kalle.id), NORMAL)]


def test_another_organizations_line_cannot_be_held(w):
    start_at(w, w.bob, 6)
    tx = order(w, 7)
    line = read(w, tx)["lines"][0]
    other, stranger = make_org(w.db, "Other"), make_user(w.db)
    add_member(w.db, other, stranger, Role.OWNER)
    response = w.client.post(f"{line_url(tx, line)}/loyalty", json={"held": True}, headers={"X-Dev-User-Email": stranger.email})
    assert response.status_code == 404
