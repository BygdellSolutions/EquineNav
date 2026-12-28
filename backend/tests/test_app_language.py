"""The organization's default language, and which language its documents are written in."""

import pytest

from app.core.language import document_language
from app.models import Organization, Role
from app.modules.invoicing.snapshots import issuer_snapshot
from tests.factories import add_member, make_org, make_user


def owner(db, org) -> dict[str, str]:
    user = make_user(db)
    add_member(db, org, user, Role.OWNER)
    return {"X-Dev-User-Email": user.email, "X-Organization-Id": str(org.id)}


@pytest.mark.parametrize(
    "chosen, default, expected",
    [("en", "sv", "en"), (None, "sv", "sv"), ("sv", None, "sv"), (None, None, "fallback")],
)
def test_a_document_uses_the_chosen_language_then_the_default(chosen, default, expected):
    organization = Organization(document_language=chosen, default_language=default)

    assert document_language(organization, "fallback") == expected


def test_an_invoice_keeps_the_language_that_was_decided(db_session):
    follows = make_org(db_session, default_language="sv")
    overrides = make_org(db_session, default_language="sv", document_language="en")

    assert issuer_snapshot(follows)["document_language"] == "sv"
    assert issuer_snapshot(overrides)["document_language"] == "en"
    assert issuer_snapshot(make_org(db_session))["document_language"] is None


def test_the_default_language_is_saved_and_listed_with_the_membership(client, db_session):
    org = make_org(db_session)
    headers = owner(db_session, org)

    saved = client.patch("/api/organization", json={"default_language": "sv"}, headers=headers)

    assert saved.status_code == 200 and saved.json()["default_language"] == "sv"
    listed = client.get("/api/me/organizations", headers=headers).json()
    assert [o["default_language"] for o in listed] == ["sv"]


def test_only_swedish_and_english_are_accepted(client, db_session):
    org = make_org(db_session)

    assert client.patch("/api/organization", json={"default_language": "de"}, headers=owner(db_session, org)).status_code == 422
