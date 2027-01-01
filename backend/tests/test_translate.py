"""The server's messages in Swedish (app.core.translate), and that none is forgotten."""

import ast
import pathlib

from app.core import auth_service
from app.core.translate import SV, preferred_language, translate
from app.models import Role
from tests.factories import add_member, make_org, make_user

APP = pathlib.Path(__file__).resolve().parents[1] / "app"

# Files whose sentences never reach a screen as an error: configuration and operator tools, the database registry, and
# documents and mail that carry their own two languages (or go to the platform's own support).
NOT_SCREEN_FILES = {
    "core/config.py", "core/pgtools.py", "core/migration.py", "core/entity_registry.py", "core/support.py",
    "core/organization_export.py", "core/account_data.py", "core/translate.py", "modules/equine/journal_emailing.py",
    "modules/equine/journal_pdf.py", "modules/invoicing/emailing.py", "modules/invoicing/receipt_emailing.py",
}


def _text(node: ast.AST) -> str | None:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.JoinedStr):
        return "".join(part.value if isinstance(part, ast.Constant) else "{}" for part in node.values)
    return None


def _raised_messages() -> dict[str, str]:
    """Every literal sentence handed to an exception (or a `detail=`/`message=`), with where it is."""
    found: dict[str, str] = {}
    for path in sorted(APP.rglob("*.py")):
        name = path.relative_to(APP).as_posix()
        if name in NOT_SCREEN_FILES or name.startswith(("scripts/", "modules/invoicing/pdf/")):
            continue
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.Call):
                continue
            called = getattr(node.func, "id", getattr(node.func, "attr", ""))
            raising = called.endswith(("Error", "Exception", "Refused", "Conflict", "Problem", "conflict", "_invalid", "_error", "unprocessable", "NotAllowed"))
            values = [*node.args, *(k.value for k in node.keywords)] if raising else [k.value for k in node.keywords if k.arg in ("detail", "message")]
            for value in values:
                text = _text(value)
                if text and " " in text.strip():
                    found.setdefault(text.replace("{}{}", "{}"), f"{name}:{value.lineno}")
    return found


# Raised for programmers or operators, never answered to a screen.
NOT_SHOWN = {
    "subject_type and subject_id go together",  # only a hand-made request
    "unknown queue {}", "the limit cannot be negative", "could not find a free ticket reference",
    "organization_id is derived from the tenant context", "organization_id of a tenant-owned record cannot be changed",
    "unknown definition flag {}", "invoice filter {}: values without a label {}, labels without a value {}",
    "an invoice PDF is a frozen artifact and cannot be changed or deleted", "an invoice number is a positive integer",
    "invoice totals disagree with the Sales totals of the same lines",
    "bundled font {} does not match SHA256SUMS", "the font list and SHA256SUMS disagree",
    "cli {}>owner", "{} regenerated", "{} superseded", "{} {}",  # security log details
}


def test_every_message_has_swedish():
    missing = {text: where for text, where in _raised_messages().items() if text not in SV and text not in NOT_SHOWN}
    assert missing == {}


def test_each_swedish_sentence_takes_the_values_of_its_english_one():
    assert {english for english, swedish in SV.items() if english.count("{}") < swedish.count("{}")} == set()


def test_values_are_carried_over_and_translated_when_they_are_our_words():
    assert translate("The file is larger than 512 KB.", "sv") == "Filen är större än 512 kB."
    changed = "A completed order cannot be changed; reopen it first"
    assert translate(changed, "sv") == "En order med status klar kan inte ändras; öppna den igen först"
    deleted = "A completed order cannot be deleted; cancel it instead; reopen it first"
    assert translate(deleted, "sv") == "En order med status klar kan inte tas bort; annullera den i stället; öppna den igen först"
    assert translate("A cancelled order cannot be completed", "sv") == "En order med status annullerad kan inte klarmarkeras"
    returned = "A return that is goods received cannot be marked as received."
    assert translate(returned, "sv") == "En retur med status varorna mottagna kan inte markeras som mottagen."
    assert translate("Customer not found", "sv") == "Kunden hittades inte"
    assert translate("Something nobody wrote", "sv") == "Something nobody wrote"
    assert translate("Customer not found", "en") == "Customer not found"


def test_the_screens_that_read_a_message_still_recognise_it_in_swedish():
    # frontend/features/members/InvitationsAdmin.tsx and messages.ts match on these fragments.
    for english, fragment in [
        ("That person already belongs to this organization.", "tillhör redan"),
        ("There is already a pending invitation for that email. Regenerate it to replace it.", "väntande inbjudan"),
        ("This invitation was already accepted.", "redan accepterad"),
        ("Confirm with your password: it was missing or not correct.", "Bekräfta med ditt lösenord"),
    ]:
        assert fragment in translate(english, "sv")


def _member(db, language):
    org = make_org(db)
    org.default_language = language
    user = make_user(db)
    add_member(db, org, user, Role.OWNER)
    db.flush()
    return {"X-Dev-User-Email": user.email, "X-Organization-Id": str(org.id)}


def test_errors_answer_in_the_organizations_language(client, db_session):
    swedish, english = _member(db_session, "sv"), _member(db_session, "en")
    path = "/api/customers/00000000-0000-4000-8000-000000000000"
    assert client.get(path, headers=swedish).json()["detail"] == "Hittades inte"
    assert client.get(path, headers=english).json()["detail"] == "Not found"

    refused = client.post("/api/customers", headers=swedish, json={})
    assert refused.status_code == 422
    assert "Fältet är obligatoriskt" in [item["msg"] for item in refused.json()["detail"]]


def test_the_browsers_first_choice_decides_before_an_organization_is_known(client, db_session):
    assert [preferred_language(h) for h in (None, "", "sv-SE,sv;q=0.9", "en-US,en;q=0.9,sv;q=0.8")] == ["en", "en", "sv", "en"]
    refused = client.post("/api/customers", headers={"Accept-Language": "sv"}, json={})
    assert refused.json()["detail"] != client.post("/api/customers", json={}).json()["detail"]


def test_the_password_mails_are_written_in_the_language_asked_for(db_session, monkeypatch):
    sent = []
    monkeypatch.setattr(auth_service, "_deliver", sent.append)
    user = make_user(db_session)
    auth_service.send_password_reset(db_session, user.id, "sv")
    auth_service.send_password_changed(db_session, user.id, "sv")
    assert [mail.subject for mail in sent] == ["Återställ ditt lösenord", "Ditt lösenord har bytts"]
    assert "Välj ett nytt lösenord här:\nhttp" in sent[0].text
    assert sent[1].text.startswith("Lösenordet till ditt konto")
