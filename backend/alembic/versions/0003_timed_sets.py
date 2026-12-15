"""Track timed holds without treating seconds as repetitions; preserve old rows."""
from alembic import op
import sqlalchemy as sa

revision = '0003_timed_sets'
down_revision = '0002_model_indexes'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('workout_sets', sa.Column('duration_seconds', sa.Integer(), nullable=True))


def downgrade():
    op.drop_column('workout_sets', 'duration_seconds')
