"""Promote an existing account via the trusted server console."""

import asyncio
import sys

from sqlalchemy import select

from app.db import User, engine, write


async def promote(email):
    async with write() as db:
        user = await db.scalar(select(User).where(User.email == email.lower()))
        if not user:
            raise SystemExit("Register the account first.")
        user.admin = True
    await engine.dispose()
    print("Organizer access enabled. Sign in again.")


if __name__ == "__main__":
    asyncio.run(promote(sys.argv[1]))
