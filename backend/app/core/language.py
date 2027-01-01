"""Which language an organization's documents are written in."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Organization


def document_language(organization: Organization) -> str:
    """The document language the organization chose, else its default language."""
    return organization.document_language or organization.default_language


def screen_language(db: Session, organization_id: uuid.UUID) -> str:
    """The language the organization's screens are shown in."""
    return db.scalar(select(Organization.default_language).where(Organization.id == organization_id))
