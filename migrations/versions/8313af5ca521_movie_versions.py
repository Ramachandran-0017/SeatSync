"""Separate movie seat inventory by language and format."""

import sqlalchemy as sa
from alembic import op

revision = "8313af5ca521"
down_revision = "40aaec879c91"


def upgrade():
    op.add_column("events", sa.Column("language", sa.String(), nullable=True))
    op.add_column("events", sa.Column("format", sa.String(), nullable=True))


def downgrade():
    op.drop_column("events", "format")
    op.drop_column("events", "language")
