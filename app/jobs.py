"""Celery Beat drains the transactional mail outbox, one message per transaction."""

import asyncio
import smtplib
from email.message import EmailMessage

from celery import Celery
from sqlalchemy import select

from app.config import settings
from app.db import Notice, engine, write

celery = Celery("seatsync", broker=settings.redis_url or "memory://")
celery.conf.beat_schedule = {"mail": {"task": "mail", "schedule": 10.0}}


def send(item):
    msg = EmailMessage()
    msg["From"] = settings.mail_from
    msg["To"] = item.email
    msg["Subject"] = "SeatSync booking update"
    msg.set_content(item.body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=8) as smtp:
        import ssl

        smtp.starttls(context=ssl.create_default_context())
        if settings.smtp_user:
            smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(msg)


async def drain():
    try:
        for _ in range(25):
            async with write() as db:
                item = await db.scalar(
                    select(Notice)
                    .where(Notice.sent.is_(False))
                    .order_by(Notice.id)
                    .limit(1)
                    .with_for_update(skip_locked=True)
                )
                if not item:
                    return
                await asyncio.to_thread(send, item)
                item.sent = True
    finally:
        await engine.dispose()


@celery.task(name="mail")
def deliver():
    if settings.smtp_host:
        asyncio.run(drain())
