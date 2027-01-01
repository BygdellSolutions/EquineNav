"""A Swedish organization reads no English that the system itself wrote (owner, 2027-01-01): stock and return logs, history,
documents, download names and the support confirmation. A person's own words are never rewritten."""

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core import support
from app.core.org_time import today_in
from app.core.translate import translate_recorded
from app.models import ItemType
from tests.factories import make_item
from tests.invoicing_support import completed, draft_invoice, issue


def test_only_the_systems_own_sentences_are_translated():
    assert translate_recorded("Order cancelled", "sv") == "Ordern annullerades"
    assert translate_recorded("Credit note 12: Wrong size", "sv") == "Kreditfaktura 12: Wrong size"
    assert translate_recorded("Follow up on 2027-01-08 (was 2027-01-05)", "sv") == "Följ upp 2027-01-08 (tidigare 2027-01-05)"
    assert translate_recorded("Signature is required", "sv") == "Signature is required"
    assert translate_recorded("Order cancelled", "en") == "Order cancelled"


def test_stock_returns_history_and_download_names_are_swedish(client: TestClient, db_session: Session, sales):
    sales.org.default_language = "sv"
    db_session.flush()
    product = make_item(db_session, sales.org, name="Liniment", type=ItemType.PRODUCT, unit="st", price_ex_vat="120.00", track_stock=True)
    stock = f"/api/items/{product.id}/stock"
    assert client.post(stock, json={"kind": "count", "quantity": "5", "note": "Order cancelled"}, headers=sales.headers).status_code == 201  # typed by a person
    line = {"item": product, "description": "Liniment", "unit": "st", "quantity": "3", "unit_price_ex_vat": "120.00", "vat_rate": "25.00"}
    tx = completed(db_session, sales.org, sales.billing, lines=[line], status="draft")
    assert client.post(f"/api/transactions/{tx.id}/complete", headers=sales.headers).status_code == 200
    invoice = issue(client, sales.headers, draft_invoice(client, sales.headers, tx))
    url = f"/api/invoices/{invoice['id']}"
    follow_up = today_in(None) + timedelta(days=7)
    body = {"reason": "Fel storlek", "follow_up_on": str(follow_up), "lines": [{"invoice_line_id": invoice["lines"][0]["id"], "quantity": "1"}]}
    case = client.post(f"{url}/returns", json=body, headers=sales.headers).json()["returns"][0]
    received = client.post(f"{url}/returns/{case['id']}/goods-received", json={"to_stock": [invoice["lines"][0]["id"]]}, headers=sales.headers)
    assert received.status_code == 200, received.text

    movements = client.get(stock, headers=sales.headers).json()["movements"]
    assert [m["note"] for m in movements if m["note"]] == ["Retur: Fel storlek", "Order cancelled"]
    history = client.get("/api/history", params={"entity_type": "invoice", "entity_id": invoice["id"]}, headers=sales.headers).json()
    written = {event["changes"]["return"]["to"] for event in history["events"] if event["action"].startswith("return_")}
    assert written == {"Retur öppnad: Fel storlek", "Varorna mottagna och återlagda i lager"}
    disposition = client.get(f"{url}/pdf", headers=sales.headers).headers["content-disposition"]
    assert disposition == f'attachment; filename="faktura-{invoice["number_text"]}.pdf"'


def test_yes_no_and_a_deleted_reference_print_in_swedish():
    from app.modules.invoicing.pdf.build import field_text
    from app.modules.invoicing.pdf.labels import labels

    words = labels("sv")
    assert [field_text({"field_type": "boolean", "value": value}, words) for value in (True, False)] == ["Ja", "Nej"]
    assert field_text({"field_type": "reference", "missing": True}, words) == "(fanns inte längre)"


def test_the_support_confirmation_is_written_in_the_language_asked_for():
    ticket = type("Ticket", (), {"reference": "SUP-ABCD2345"})()
    message = support._confirmation(ticket, "a@example.test", "sv")
    assert message.subject == "Vi har fått ditt meddelande [SUP-ABCD2345]"
    assert "Ditt ärendenummer är SUP-ABCD2345." in message.text
