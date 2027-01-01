"""Who must have a second factor: owners and admins (a role in ANY organization), when the policy is on.

The policy is on in production by default and off elsewhere (`MFA_REQUIRED_FOR_ADMINS` overrides either way), and it only applies
to real sign-ins (AUTH_MODE=session). It is enforced on the server: an owner or admin without a second factor is refused on every
tenant request (see `app.core.tenant`), whatever the browser shows.
"""

from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import clock, mfa_service
from app.core.config import settings
from app.models import OrganizationUser, Role, User
from app.models.auth import AuthSession

ADMIN_ROLES = (Role.OWNER, Role.ADMIN)
POSTPONE_DAYS = 14  # from the first "Remind me next time"; not moved by pressing it again


def policy_on() -> bool:
    if settings.auth_mode != "session":
        return False
    if settings.mfa_required_for_admins is not None:
        return settings.mfa_required_for_admins
    return settings.app_env == "production"


def required_for_user(db: Session, user: User) -> bool:
    """Must THIS person have a second factor (policy on and an owner or admin somewhere)."""
    if not policy_on():
        return False
    return db.scalar(select(OrganizationUser.id).where(OrganizationUser.user_id == user.id, OrganizationUser.role.in_(ADMIN_ROLES)).limit(1)) is not None


def postpone_until(user: User) -> datetime | None:
    """The last moment this person may still put it off, or None once that has passed. Not started yet: counted from now."""
    now = clock.utcnow()
    until = (user.mfa_reminder_started_at or now) + timedelta(days=POSTPONE_DAYS)
    return until if now < until else None


def postponed(user: User, session: AuthSession | None) -> bool:
    return session is not None and session.mfa_postponed and postpone_until(user) is not None


def satisfied(db: Session, user: User, session: AuthSession | None) -> bool:
    return not required_for_user(db, user) or mfa_service.is_enabled(db, user.id) or postponed(user, session)
