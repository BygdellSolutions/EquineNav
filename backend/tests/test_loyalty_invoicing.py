"""The loyalty reward on invoices, receipts and credit notes, and the warning for a customer who is behind on paying.

The world is the orders one: a massage at 300.00, 5 % customer discount, after 6 the next one 50 % off.
"""

import io
from datetime import timedelta
from types import SimpleNamespace

from pypdf import PdfReader

from app.core.entity_registry import registry
from app.core.org_time import today_in
from app.modules.invoicing.pdf.build import _notes
from app.modules.invoicing.pdf.labels import labels
from tests.factories import make_org
from tests.invoicing_support import draft_invoice, issue
from tests.test_loyalty_orders import NORMAL, REWARD, ok, order, prices, read, start_at, step, w  # noqa: F401 (w is the fixture)


def invoiced(w, tx: dict, **dates) -> dict:
    step(w, tx, "complete")
    return issue(w.client, w.headers, draft_invoice(w.client, w.headers, SimpleNamespace(id=tx["id"]), **dates))


def credit(w, invoice: dict, quantity: str):
    body = {"reason": "Cancelled visit", "lines": [{"invoice_line_id": invoice["lines"][0]["id"], "quantity": quantity}]}
    ok(w.client.post(f"/api/invoices/{invoice['id']}/credit-notes", json=body, headers=w.headers))


def pay_now(w, tx: dict) -> dict:
    headers = {**w.headers, "If-Match": f'"{read(w, tx)["version"]}"'}
    return ok(w.client.post(f"/api/transactions/{tx['id']}/pay-now", json={"method": "cash"}, headers=headers))


def pdf_text(response) -> str:
    assert response.status_code == 200, response.text
    return "".join(page.extract_text() for page in PdfReader(io.BytesIO(response.content)).pages)


def test_the_invoice_and_its_pdf_show_the_reward(w):
    start_at(w, w.bob, 6)
    invoice = invoiced(w, order(w, 7))
    line = invoice["lines"][0]
    assert (line["unit_price_ex_vat"], line["loyalty_discount_percent"], line["customer_discount_percent"]) == (REWARD, "50.00", None)
    assert "loyalty card" in pdf_text(w.client.get(f"/api/invoices/{invoice['id']}/pdf", headers=w.headers))
    assert any("−50 % stämpelkort" in note for note in _notes(line, labels("sv"), ","))


def test_the_receipt_shows_the_reward(w):
    start_at(w, w.bob, 6)
    tx = order(w, 7)
    pay_now(w, tx)
    assert "loyalty card" in pdf_text(w.client.get(f"/api/invoices/receipts/{tx['id']}/pdf", headers=w.headers))


def test_a_fully_credited_reward_is_free_again_and_a_partly_credited_one_is_not(w):
    start_at(w, w.bob, 6)
    invoice = invoiced(w, order(w, 7))
    later = order(w, 8)
    credit(w, invoice, "0.5")
    assert prices(w, later) == [NORMAL]
    credit(w, invoice, "0.5")
    assert prices(w, later) == [REWARD]


def test_a_fully_credited_visit_takes_its_stamp_back(w):
    start_at(w, w.bob, 5)
    invoice = invoiced(w, order(w, 6))
    later = order(w, 8)
    assert prices(w, later) == [REWARD]
    credit(w, invoice, "1")
    assert prices(w, later) == [NORMAL]


def test_a_reward_line_says_when_the_customer_is_behind_on_paying(w):
    today = today_in(None)
    start_at(w, w.bob, 6)
    owing = order(w, 1, horse=w.kalle)
    step(w, owing, "complete")
    draft = draft_invoice(w.client, w.headers, SimpleNamespace(id=owing["id"]), invoice_date=str(today - timedelta(days=40)), due_date=str(today - timedelta(days=10)))
    tx = order(w, 7)
    overdue = lambda: read(w, tx)["lines"][0]["loyalty_overdue"]
    assert overdue() is False  # a draft invoice is not owed yet
    invoice = issue(w.client, w.headers, draft)
    assert (overdue(), prices(w, tx)) == (True, [REWARD])  # a warning, never a price change
    body = {"amount": invoice["gross_amount"], "paid_on": str(today), "method": "bankgiro"}
    ok(w.client.post(f"/api/invoices/{invoice['id']}/payments", json=body, headers=w.headers))
    assert overdue() is False


def test_an_invoice_not_yet_due_and_another_organizations_invoice_do_not_count(w):
    today = today_in(None)
    start_at(w, w.bob, 6)
    step(w, owing := order(w, 1, horse=w.kalle), "complete")
    issue(w.client, w.headers, draft_invoice(w.client, w.headers, SimpleNamespace(id=owing["id"]), due_date=str(today + timedelta(days=30))))
    assert read(w, order(w, 7))["lines"][0]["loyalty_overdue"] is False
    other = make_org(w.db, "Other")
    assert registry.call_hooks("customer.overdue", w.db, other.id, [w.anna.id]) == [set()]


def test_a_free_reward_is_completed_invoiced_and_paid_at_the_counter(w):
    ok(w.client.post(f"/api/loyalty/rules/{w.massage.id}", json={"visits": 6, "percent": "100"}, headers=w.headers))
    start_at(w, w.bob, 6)
    invoice = invoiced(w, order(w, 7))
    assert (invoice["gross_amount"], invoice["lines"][0]["loyalty_discount_percent"]) == ("0.00", "100.00")
    start_at(w, w.bob, 6)
    assert pay_now(w, order(w, 8))["paid_at"]
