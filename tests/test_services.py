from unittest.mock import MagicMock

import httpx
import pytest
from fastapi import HTTPException

from app import gateway, jobs
from app.config import settings
from app.db import Notice, write


def test_outbox(client, monkeypatch):
    async def queue():
        async with write() as db:
            db.add(Notice(email="test@example.com", body="check"))

    client.portal.call(queue)
    fake = MagicMock()
    monkeypatch.setattr(jobs.smtplib, "SMTP", fake)
    monkeypatch.setattr(settings, "smtp_host", "localhost")
    monkeypatch.setattr(settings, "smtp_user", "test")
    client.portal.call(jobs.drain)
    calls = fake.return_value.__enter__.return_value.send_message.call_count
    assert calls > 0
    client.portal.call(jobs.drain)
    assert fake.return_value.__enter__.return_value.send_message.call_count == calls


def test_provider_errors(client, monkeypatch):
    with pytest.raises(HTTPException) as exc:
        client.portal.call(gateway.call, "POST", "orders")
    assert exc.value.status_code == 503
    monkeypatch.setattr(settings, "razorpay_key_id", "rzp_test_fake")

    async def send(self, request, **kwargs):
        return httpx.Response(400, request=request)

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    with pytest.raises(HTTPException) as exc:
        client.portal.call(gateway.call, "POST", "orders")
    assert exc.value.status_code == 502
