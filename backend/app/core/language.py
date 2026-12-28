"""Which language an organization's documents are written in."""

from app.models import Organization


def document_language(organization: Organization) -> str:
    """The document language the organization chose, else its default language."""
    return organization.document_language or organization.default_language
