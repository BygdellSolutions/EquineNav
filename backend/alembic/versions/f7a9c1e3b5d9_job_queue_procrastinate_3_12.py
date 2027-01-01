"""the job queue follows Procrastinate 3.12.0

The SQL files are frozen copies of the library's own 3.11.0 and 3.12.0 migrations (alembic/sql/procrastinate_3_12_0/), run in
order. The "pre" and "post" halves run together: a process still on the old library cannot queue a job once this has run, so
backend and worker are replaced right after it.

Revision ID: f7a9c1e3b5d9
Revises: a8b1d3f5c7e9
Create Date: 2027-01-01
"""

from pathlib import Path
from typing import Sequence, Union

from alembic import op

revision: str = "f7a9c1e3b5d9"
down_revision: Union[str, Sequence[str], None] = "a8b1d3f5c7e9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SQL = Path(__file__).resolve().parents[1] / "sql"


def _run(script: str) -> None:
    op.get_bind().connection.driver_connection.execute(script)


def upgrade() -> None:
    for file in sorted((SQL / "procrastinate_3_12_0").glob("*.sql")):
        # CONCURRENTLY cannot run inside a transaction; the queue table is small, so the short lock is acceptable.
        _run(file.read_text(encoding="utf-8").replace(" CONCURRENTLY", ""))


def downgrade() -> None:
    # Back to the 3.10.0 schema by rebuilding it; queued jobs are lost (production never downgrades).
    _run("DROP TABLE procrastinate_events, procrastinate_periodic_defers, procrastinate_jobs, procrastinate_workers CASCADE")
    _run(
        r"""
        DO $$
        DECLARE o record;
        BEGIN
            FOR o IN SELECT oid::regprocedure AS name FROM pg_proc
                     WHERE proname LIKE 'procrastinate\_%' AND pronamespace = 'public'::regnamespace
            LOOP
                EXECUTE 'DROP ROUTINE IF EXISTS ' || o.name || ' CASCADE';
            END LOOP;
            FOR o IN SELECT t.oid::regtype AS name FROM pg_type t LEFT JOIN pg_class c ON c.oid = t.typrelid
                     WHERE t.typname LIKE 'procrastinate\_%' AND t.typnamespace = 'public'::regnamespace
                       AND (t.typtype = 'e' OR c.relkind = 'c')
            LOOP
                EXECUTE 'DROP TYPE ' || o.name || ' CASCADE';
            END LOOP;
        END $$
        """
    )
    _run((SQL / "procrastinate_3_10_0.sql").read_text(encoding="utf-8"))
