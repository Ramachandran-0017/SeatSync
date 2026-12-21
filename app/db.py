from contextlib import asynccontextmanager

from sqlalchemy import (
    JSON,
    BigInteger,
    CheckConstraint,
    ForeignKey,
    UniqueConstraint,
    event,
    text,
)
from sqlalchemy.ext.asyncio import AsyncAttrs, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.config import settings

sqlite = settings.database_url.startswith("sqlite")
engine = create_async_engine(
    settings.database_url,
    hide_parameters=True,
    pool_pre_ping=True,
    **({"connect_args": {"timeout": 15}} if sqlite else {"pool_size": 12, "max_overflow": 8}),
)
Session = async_sessionmaker(engine, expire_on_commit=False)

if sqlite:

    @event.listens_for(engine.sync_engine, "connect")
    def configure(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


@asynccontextmanager
async def write():
    async with Session.begin() as session:
        if sqlite:
            # SQLite ignores FOR UPDATE. Take its writer lock before reading inventory.
            await session.execute(text("BEGIN IMMEDIATE"))
        yield session


class Base(AsyncAttrs, DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    password: Mapped[str]
    admin: Mapped[bool] = mapped_column(default=False)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    category: Mapped[str]
    venue: Mapped[str]
    language: Mapped[str | None]
    format: Mapped[str | None]
    city: Mapped[str]
    starts: Mapped[int] = mapped_column(BigInteger, index=True)
    price: Mapped[int]
    rows: Mapped[int]
    columns: Mapped[int]
    __table_args__ = (CheckConstraint("price > 0"),)


class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"), index=True)
    labels: Mapped[list[str]] = mapped_column(JSON)
    total: Mapped[int]
    expires: Mapped[int] = mapped_column(BigInteger, index=True)
    state: Mapped[str] = mapped_column(default="held")
    provider: Mapped[str]
    order_id: Mapped[str | None] = mapped_column(unique=True)
    payment_id: Mapped[str | None] = mapped_column(unique=True)
    refund_id: Mapped[str | None] = mapped_column(unique=True)
    ticket: Mapped[str | None] = mapped_column(unique=True)
    __table_args__ = (
        CheckConstraint("state IN ('held','confirmed','cancelled','refunded','used')"),
        CheckConstraint("total > 0"),
    )


class Seat(Base):
    __tablename__ = "seats"
    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"))
    label: Mapped[str]
    booking_id: Mapped[str | None] = mapped_column(ForeignKey("bookings.id"), index=True)
    __table_args__ = (UniqueConstraint("event_id", "label"),)


class Notice(Base):
    __tablename__ = "notices"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str]
    body: Mapped[str]
    sent: Mapped[bool] = mapped_column(default=False)
