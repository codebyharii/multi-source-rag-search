"""Create ask_usage table, one row per question, for the per-account question limit.

Revision ID: 0006_create_ask_usage_table
Revises: 0005_create_eval_runs_table
Create Date: 2026-12-31
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "0006_create_ask_usage_table"
down_revision = "0005_create_eval_runs_table"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ask_usage",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ask_usage_user_created", "ask_usage", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_ask_usage_user_created", table_name="ask_usage")
    op.drop_table("ask_usage")
