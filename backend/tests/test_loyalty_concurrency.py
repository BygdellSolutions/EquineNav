"""Two orders for one card saved at once must not both get the reward: order writes wait for each other.

Real committed data and a real connection per actor, like the currency races; the organization is purged afterwards.
"""

import threading
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.core.db import SessionLocal
from app.core.organization_deletion import delete_organization
from app.main import app
from app.models import Role
from app.modules.sales import loyalty
from tests.factories import add_member, make_customer, make_item, make_org, make_user


def test_an_order_write_waits_for_another_one_of_the_organization(dev_auth):
    name = f"Loyalty race {uuid.uuid4().hex[:8]}"
    with SessionLocal() as db:
        org, user = make_org(db, name), make_user(db)
        add_member(db, org, user, Role.OWNER)
        customer, item = make_customer(db, org, "Billing"), make_item(db, org, "Massage")
        world = SimpleNamespace(organization_id=org.id, user_id=user.id, headers={"X-Dev-User-Email": user.email}, customer=customer.id, item=item.id)
        db.commit()
    try:
        client = TestClient(app)
        line = {"kind": "service", "item_id": str(world.item), "quantity": "1", "subject_type": "customer", "subject_id": str(world.customer)}
        answer = {}
        finished = threading.Event()

        def create():
            answer["response"] = client.post("/api/transactions", json={"billing_customer_id": str(world.customer), "lines": [line]}, headers=world.headers)
            finished.set()

        holder = SessionLocal()  # another order write that has not committed yet
        try:
            loyalty.lock(holder, world)
            threading.Thread(target=create, daemon=True).start()
            assert not finished.wait(0.7), "the second write must wait"
            holder.commit()
        finally:
            holder.close()
        assert finished.wait(10)
        assert answer["response"].status_code == 201, answer["response"].text
    finally:
        with SessionLocal() as db:
            delete_organization(db, organization_id=world.organization_id, actor_user_id=world.user_id, confirm_name=name, now=datetime.now(timezone.utc), source=None)
