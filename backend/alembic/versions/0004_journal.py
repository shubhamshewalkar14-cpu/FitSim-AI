"""Add account-scoped nutrition journal without rewriting historical records."""
from alembic import context, op
import sqlalchemy as sa

revision = "0004_journal"
down_revision = "0003_timed_sets"
branch_labels = None
depends_on = None


def upgrade():
    if not context.is_offline_mode() and sa.inspect(op.get_bind()).has_table("journal_entries"):
        return  # Development create_all may already have created this table.
    op.create_table("journal_entries",
                    sa.Column("id", sa.Uuid(), primary_key=True),
                    sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
                    sa.Column("data", sa.JSON(), nullable=False),
                    sa.Column("deleted", sa.Boolean(), nullable=False))
    op.create_index("ix_journal_entries_user_id", "journal_entries", ["user_id"])


def downgrade():
    op.drop_table("journal_entries")
