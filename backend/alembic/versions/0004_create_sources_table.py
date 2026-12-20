"""Create sources table and link documents.source_id.

Revision ID: 0004_create_sources_table
Revises: 0003_create_conversations_messages
Create Date: 2026-12-20
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0004_create_sources_table"
down_revision = "0003_create_conversations_messages"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sources",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("type", sa.String(length=32), nullable=False, server_default="email"),
        sa.Column("label", sa.String(length=255), nullable=False),
        sa.Column("config_encrypted", sa.Text(), nullable=False),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_uid", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="connected"),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sources_user_id", "sources", ["user_id"])

    op.add_column(
        "documents",
        sa.Column(
            "source_id",
            sa.String(length=36),
            sa.ForeignKey("sources.id", ondelete="CASCADE"),
            nullable=True,
        ),
    )
    op.create_index("ix_documents_source_id", "documents", ["source_id"])


def downgrade() -> None:
    op.drop_index("ix_documents_source_id", table_name="documents")
    op.drop_column("documents", "source_id")
    op.drop_index("ix_sources_user_id", table_name="sources")
    op.drop_table("sources")
