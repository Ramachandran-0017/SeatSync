"""Razorpay sandbox only. Keep checkout verification server-side."""

import hashlib
import hmac

import httpx
from fastapi import HTTPException

from app.config import settings


async def call(method, path, data=None):
    if not settings.razorpay_key_id:
        raise HTTPException(503, "Sandbox credentials unavailable.")
    try:
        async with httpx.AsyncClient(
            base_url="https://api.razorpay.com/v1/",
            auth=(settings.razorpay_key_id, settings.razorpay_key_secret),
            timeout=8,
        ) as client:
            response = await client.request(method, path, json=data)
            response.raise_for_status()
            return response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(
            502, "Payment service unavailable. Check payment status before retrying."
        )


async def verify_payment(booking, payment_id, signature):
    expected = hmac.new(
        settings.razorpay_key_secret.encode(),
        f"{booking.order_id}|{payment_id}".encode(),
        hashlib.sha256,
    ).hexdigest()
    if not booking.order_id or not hmac.compare_digest(expected, signature):
        raise HTTPException(400, "Invalid payment signature.")
    data = await call("GET", f"payments/{payment_id}")
    if (
        data.get("order_id"),
        data.get("amount"),
        data.get("currency"),
        data.get("status"),
    ) != (booking.order_id, booking.total, "INR", "captured"):
        raise HTTPException(409, "Payment has not been captured for this order.")
