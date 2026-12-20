"""Create eval_runs table.

Revision ID: 0005_create_eval_runs_table
Revises: 0004_create_sources_table
Create Date: 2026-12-20
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "0005_create_eval_runs_table"
down_revision = "0004_create_sources_table"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "eval_runs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("config", sa.JSON(), nullable=False),
        sa.Column("hit_rate", sa.Float(), nullable=False),
        sa.Column("mrr", sa.Float(), nullable=False),
        sa.Column("faithfulness", sa.Float(), nullable=False),
        sa.Column("results", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_eval_runs_user_id", "eval_runs", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_eval_runs_user_id", table_name="eval_runs")
    op.drop_table("eval_runs")
