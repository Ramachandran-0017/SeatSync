import os
import secrets
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url

tmp = tempfile.TemporaryDirectory()
url = os.getenv("TEST_DATABASE_URL", f"sqlite+aiosqlite:///{Path(tmp.name).as_posix()}/test.db")
if not url.startswith("sqlite") and make_url(url).database != "seatsync_test":
    raise RuntimeError("Use a dedicated seatsync_test database")
os.environ.update(
    DATABASE_URL=url,
    JWT_SECRET=secrets.token_hex(32),
    REDIS_URL="",
    RAZORPAY_KEY_ID="",
    RAZORPAY_KEY_SECRET="",
    SMTP_HOST="",
    SEED_DEMO="true",
)

from app import security
from app.db import Base, User, engine, write
from app.main import app


async def initialize(schema):
    from sqlalchemy.schema import CreateSchema

    async with engine.begin() as connection:
        if schema:
            await connection.execute(CreateSchema(schema))
        await connection.run_sync(Base.metadata.create_all)
    await engine.dispose()


@pytest.fixture(scope="session")
def client():
    import asyncio

    schema = None
    if url.startswith("postgresql"):
        schema = "ss_" + secrets.token_hex(10)
        os.environ["PGOPTIONS"] = "-c search_path=" + schema
    asyncio.run(initialize(schema))
    try:
        with TestClient(app) as c:
            yield c
    finally:
        if schema:
            from sqlalchemy.schema import DropSchema

            async def cleanup():
                async with engine.begin() as conn:
                    await conn.execute(DropSchema(schema, cascade=True))
                await engine.dispose()

            asyncio.run(cleanup())
            os.environ.pop("PGOPTIONS")


@pytest.fixture(autouse=True)
def reset_limits():
    security.buckets.clear()


async def accounts(count=1, admin=False):
    async with write() as db:
        users = [
            User(email=secrets.token_hex(12) + "@example.org", password=security.dummy, admin=admin)
            for _ in range(count)
        ]
        db.add_all(users)
    return [{"Authorization": "Bearer " + security.credentials(u)["token"]} for u in users]


@pytest.fixture
def auth(client):
    return client.portal.call(accounts)[0]


@pytest.fixture
def staff(client):
    return client.portal.call(accounts, 1, True)[0]
