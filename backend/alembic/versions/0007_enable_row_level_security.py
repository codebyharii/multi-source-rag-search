"""Turn on row level security for every table (PostgreSQL only).

Supabase can expose tables in the public schema through its Data API. With row level
security on and no policies, those outside roles can read nothing. The app is unaffected:
it connects as the table owner, which row level security does not restrict.

New tables need the same line in their own migration.

Revision ID: 0007_enable_row_level_security
Revises: 0006_create_ask_usage_table
Create Date: 2026-12-31
"""

from __future__ import annotations

from alembic import op

revision = "0007_enable_row_level_security"
down_revision = "0006_create_ask_usage_table"
branch_labels = None
depends_on = None

TABLES = (
    "users",
    "refresh_tokens",
    "sources",
    "documents",
    "chunks",
    "conversations",
    "messages",
    "eval_runs",
    "ask_usage",
    "alembic_version",
)


def _set(action: str) -> None:
    if op.get_context().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(f"ALTER TABLE {table} {action} ROW LEVEL SECURITY")


def upgrade() -> None:
    _set("ENABLE")


def downgrade() -> None:
    _set("DISABLE")
