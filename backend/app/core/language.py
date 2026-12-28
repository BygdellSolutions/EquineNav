"""Which language an organization's documents are written in."""

from app.models import Organization


def document_language(organization: Organization, fallback: str | None = None) -> str | None:
    """The document language the organization chose, else its default language, else `fallback`.

    `fallback` is what each kind of document did before an organization had a default language; it goes away
    once every organization has one (docs/superpowers/plans/2026-12-28-app-language.md, stage 5)."""
    return organization.document_language or organization.default_language or fallback
