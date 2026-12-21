"""Inventory rules. All amounts are integer paise and timestamps UTC epoch seconds."""

import secrets
import time
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select, update

from app import gateway
from app.catalog import describe
from app.config import settings
from app.db import Booking, Event, Notice, Seat, Session, User, write


def checkout_total(category: str, price: int, count: int) -> int:
    subtotal = price * count
    if category != "Movies":
        return subtotal
    # In-state admission. Round each GST component to the nearest paisa.
    rate_bps = 250 if price <= 10000 else 900
    component = (subtotal * rate_bps + 5000) // 10000
    return subtotal + 2 * component


def now():
    return int(time.time())


def status(b):
    return "expired" if b.state == "held" and b.expires <= now() else b.state


def view(b, event):
    return dict(
        id=b.id,
        event=describe(event),
        labels=b.labels,
        total=b.total,
        expires=b.expires,
        state=status(b),
        provider=b.provider,
        refund_id=b.refund_id,
    )


async def inventory(event_id):
    async with Session() as db:
        event = await db.get(Event, event_id)
        if not event:
            raise HTTPException(404, "Event not found.")
        rows = await db.execute(
            select(Seat.label, Booking.state, Booking.expires)
            .outerjoin(Booking)
            .where(Seat.event_id == event_id)
            .order_by(Seat.id)
        )
        stamp = now()
        return {
            "event": describe(event),
            "seats": {
                label: (
                    "held"
                    if state == "held" and until > stamp
                    else "sold"
                    if state in ("confirmed", "used")
                    else "free"
                )
                for label, state, until in rows
            },
        }


async def reserve(user, event_id, labels, key: UUID):
    labels = sorted(labels)
    if len(set(labels)) != len(labels):
        raise HTTPException(422, "Duplicate seat.")
    async with write() as db:
        # Serialize retries by this account, then acquire seat locks in a stable order.
        await db.get(User, user.id, with_for_update=True)
        existing = await db.get(Booking, str(key))
        event = await db.get(Event, event_id)
        if existing:
            if (existing.user_id, existing.event_id, existing.labels) != (
                user.id,
                event_id,
                labels,
            ):
                raise HTTPException(409, "Use a new idempotency key.")
            return view(existing, event)
        if not event:
            raise HTTPException(404, "Event not found.")
        seats = (
            await db.scalars(
                select(Seat)
                .where(Seat.event_id == event_id, Seat.label.in_(labels))
                .order_by(Seat.id)
                .with_for_update()
            )
        ).all()
        if len(seats) != len(labels):
            raise HTTPException(422, "Unknown seat.")
        stamp = now()
        if event.starts <= stamp:
            raise HTTPException(409, "Sales have closed.")
        for seat in seats:
            if seat.booking_id:
                previous = await db.get(Booking, seat.booking_id)
                if previous.state != "held" or previous.expires > stamp:
                    raise HTTPException(409, "A selected seat is no longer available.")
        b = Booking(
            id=str(key),
            user_id=user.id,
            event_id=event.id,
            labels=labels,
            total=checkout_total(event.category, event.price, len(labels)),
            expires=min(stamp + 300, event.starts),
            provider="razorpay" if settings.razorpay_key_id else "demo",
        )
        db.add(b)
        await db.flush()
        for seat in seats:
            seat.booking_id = b.id
        return view(b, event)


async def owned(db, user, key, lock=True):
    b = await db.get(Booking, str(key), with_for_update=lock)
    if not b or b.user_id != user.id:
        raise HTTPException(404, "Booking not found.")
    return b


def inform(db, user, event, b):
    db.add(
        Notice(
            email=user.email,
            body=f"{event.name} — {b.state}. Seats {', '.join(b.labels)}. Reference {b.id}. See My tickets for details.",
        )
    )


async def order(user, key):
    async with write() as db:
        b = await owned(db, user, key)
        if status(b) != "held" or b.provider != "razorpay":
            raise HTTPException(409, "No active sandbox checkout.")
        if not b.order_id:
            result = await gateway.call(
                "POST",
                "orders",
                {"amount": b.total, "currency": "INR", "receipt": b.id},
            )
            b.order_id = result["id"]
        return {
            "order_id": b.order_id,
            "key": settings.razorpay_key_id,
            "amount": b.total,
        }


async def confirm(user, key, proof):
    async with write() as db:
        b = await owned(db, user, key)
        event = await db.get(Event, b.event_id)
        if b.state in ("confirmed", "used"):
            return view(b, event)
        if status(b) != "held":
            raise HTTPException(
                409,
                "Hold closed. Contact the organizer if a sandbox payment went through.",
            )
        if b.provider == "razorpay":
            if not proof.payment_id or not proof.signature:
                raise HTTPException(400, "Payment verification required.")
            await gateway.verify_payment(b, proof.payment_id, proof.signature)
            b.payment_id = proof.payment_id
        else:
            b.payment_id = "demo_" + b.id
        # Recheck the deadline after any provider I/O, holding all inventory locks.
        seats = (
            await db.scalars(
                select(Seat).where(Seat.booking_id == b.id).order_by(Seat.id).with_for_update()
            )
        ).all()
        if status(b) != "held" or len(seats) != len(b.labels):
            raise HTTPException(
                409,
                "Hold expired during verification. Check payment with the organizer.",
            )
        b.state = "confirmed"
        b.ticket = secrets.token_urlsafe(32)
        inform(db, user, event, b)
        return view(b, event)


async def cancel(user, key):
    async with write() as db:
        b = await owned(db, user, key)
        event = await db.get(Event, b.event_id)
        if b.state in ("cancelled", "refunded"):
            return view(b, event)
        if event.starts <= now() or b.state == "used":
            raise HTTPException(409, "This ticket cannot be cancelled.")
        if b.state == "confirmed":
            if b.provider == "razorpay":
                refund = await gateway.call(
                    "POST", f"payments/{b.payment_id}/refund", {"amount": b.total}
                )
                if refund.get("status") != "processed":
                    raise HTTPException(
                        409,
                        "Refund pending. Check the sandbox dashboard before retrying.",
                    )
                b.refund_id = refund["id"]
            else:
                b.refund_id = "demo_refund_" + b.id
            b.state = "refunded"
            b.ticket = None
            inform(db, user, event, b)
        else:
            b.state = "cancelled"
        await db.execute(update(Seat).where(Seat.booking_id == b.id).values(booking_id=None))
        return view(b, event)
