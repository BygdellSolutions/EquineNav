"""Receipts of orders paid at the counter (2026-10-10): rendered with the invoice template ("Kvitto" / "Receipt").

The order itself is final (a paid order can never be reopened or cancelled), so its lines and amounts never change.
The receipt is rendered from it on each download, not stored: the seller's details, the service subjects' names and
the custom fields printed are as they are now. shortcut: not frozen like an invoice PDF; store the first rendering (as invoice_pdfs does) if a receipt
must be reproducible byte for byte or survive a change of the organization's profile.
"""

import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.entity_registry import registry
from app.core.org_time import today_in
from app.core.pdf.filename import safe_filename
from app.core.tenant import TenantContext
from app.core.tenant_scope import get_scoped, get_scoped_or_404, scoped_select
from app.models import AuditEvent, Customer, Organization, User
from app.models.customer import WALK_IN_NAMES
from app.modules.custom_fields import service as custom_fields
from app.modules.invoicing import snapshots
from app.modules.invoicing.pdf import render
from app.modules.invoicing.pdf.build import document_from_invoice
from app.modules.invoicing.pdf.document import PdfLater, PdfReceipt
from app.modules.invoicing.pdf.labels import labels
from app.modules.invoicing.service import INVOICE_FLAG, TRANSACTION, TRANSACTION_LINE, service_snapshots
from app.modules.sales.models import Transaction, TransactionLine
from app.modules.sales.pricing import calculate_totals


def receipt_pdf(db: Session, ctx: TenantContext, transaction_id: uuid.UUID) -> tuple[bytes, str]:
    """The receipt's PDF and its file name. Another organization's order, or a random id: 404."""
    order = get_scoped_or_404(db, ctx, Transaction, transaction_id)
    if order.paid_at is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail={"code": "not_paid_at_counter", "message": "Only an order paid at the counter has a receipt."}
        )
    lines = list(db.scalars(scoped_select(TransactionLine, ctx).where(TransactionLine.transaction_id == order.id).order_by(TransactionLine.position, TransactionLine.id)))
    customer = get_scoped(db, ctx, Customer, order.billing_customer_id)
    organization = db.scalar(select(Organization).where(Organization.id == ctx.organization_id))
    assert customer is not None and organization is not None  # the composite foreign keys guarantee both
    # "Our reference" is who took the payment: the history entry that set paid_at.
    seller = db.scalar(
        select(User.name)
        .join(AuditEvent, AuditEvent.actor_user_id == User.id)
        .where(
            AuditEvent.organization_id == ctx.organization_id,
            AuditEvent.entity_type == "transaction",
            AuditEvent.entity_id == order.id,
            AuditEvent.changes.has_key("paid_at"),
        )
    )
    issuer = snapshots.issuer_snapshot(organization, seller)
    buyer = snapshots.customer_snapshot(customer)
    if customer.walk_in and customer.name in WALK_IN_NAMES.values():
        buyer["name"] = WALK_IN_NAMES[issuer["document_language"]]  # the receipt's language, which may differ from the screen's
    services = service_snapshots(db, ctx, lines)
    order_fields = custom_fields.read_values(db, ctx, TRANSACTION, [order.id], flag=INVOICE_FLAG)
    line_fields = custom_fields.read_values(db, ctx, TRANSACTION_LINE, [line.id for line in lines], flag=INVOICE_FLAG)
    totals = calculate_totals(lines)
    paid_on = today_in(organization.timezone, order.paid_at).isoformat()
    # The invoice document's JSON form, so the one template prints it (see pdf/build.py).
    data = {
        "status": "issued",
        "number_text": order.receipt_number_text,
        "issuer_snapshot": issuer,
        "customer_snapshot": buyer,
        "invoice_date": paid_on,
        "due_date": None,
        "currency": order.currency,
        "description": None,
        "transactions": [{"transaction_date": order.transaction_date.isoformat(), "transaction_number": order.number, "fields": snapshots.custom_field_snapshot(order_fields.get(order.id, []))}],
        "lines": [
            {
                "position": line.position,
                "description": line.description,
                "unit": line.unit,
                "quantity": f"{line.quantity:.3f}",
                "unit_price_ex_vat": f"{line.unit_price_ex_vat:.2f}",
                "vat_rate": f"{line.vat_rate:.2f}",
                "net_amount": f"{line.net_amount:.2f}",
                "vat_amount": f"{line.vat_amount:.2f}",
                "gross_amount": f"{line.gross_amount:.2f}",
                "list_unit_price": f"{line.list_unit_price:.2f}" if line.list_unit_price is not None else None,
                "catalog_discount_percent": f"{line.catalog_discount_percent:.2f}" if line.catalog_discount_percent is not None else None,
                "customer_discount_percent": f"{line.customer_discount_percent:.2f}" if line.customer_discount_percent is not None else None,
                "line_discount_percent": f"{line.line_discount_percent:.2f}" if line.line_discount_percent is not None else None,
                "loyalty_discount_percent": f"{line.loyalty_discount_percent:.2f}" if line.loyalty_discount_percent is not None else None,
                "fields": snapshots.custom_field_snapshot(line_fields.get(line.id, [])),
                "service": services.get(line.id),
            }
            for line in lines
        ],
        "vat_breakdown": [{"vat_rate": f"{row.vat_rate:.2f}", "net_amount": f"{row.net_amount:.2f}", "vat_amount": f"{row.vat_amount:.2f}"} for row in totals.vat_breakdown],
        "net_amount": f"{totals.net_amount:.2f}",
        "vat_amount": f"{totals.vat_amount:.2f}",
        "gross_amount": f"{totals.gross_amount:.2f}",
    }
    document = document_from_invoice(data, snapshots.logo_bytes(db, ctx.organization_id, issuer))  # a receipt is built live, so the current logo
    words = labels(document.language)
    split: dict = {}
    for answer in registry.call_hooks("stock.split_at_completion", db, ctx.organization_id, [line.id for line in lines]):
        split.update(answer)
    later = tuple(
        PdfLater(description=line.description, unit=line.unit, ordered=f"{line.quantity:.3f}", handed_over=f"{split[line.id][0]:.3f}", later=f"{split[line.id][1]:.3f}")
        for line in lines
        if line.id in split and split[line.id][1] > 0
    )
    receipt = PdfReceipt(paid_on=paid_on, method=words[f"method_{order.payment_method}"], later=later)
    document = document.model_copy(update={"receipt": receipt, "payment": None})
    return render.render_pdf(document), safe_filename(order.receipt_number_text, words["file_receipt"])
