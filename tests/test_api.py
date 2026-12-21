import asyncio
import hashlib
import hmac
import time
import uuid

import httpx
import pytest
from conftest import accounts

from app import booking, gateway, security
from app.config import settings
from app.db import Booking, Session
from app.main import app


def hold(c, auth, *labels, key=None, event=1):
    return c.post(
        f"/api/events/{event}/holds",
        json={"labels": labels},
        headers={**auth, "Idempotency-Key": key or str(uuid.uuid4())},
    )


def action(c, auth, b, name, **data):
    return c.post(f"/api/bookings/{b['id']}/{name}", json=data, headers=auth)


def test_movie_screenings(client, auth):
    from app.catalog import seed

    client.portal.call(seed)
    films = [e for e in client.get("/api/events").json() if e["category"] == "Movies"]
    assert len(films) == 171
    shows = [e for e in films if e["name"] == "Avengers: Doomsday" and e["city"] == "Chennai"]
    assert len(shows) == 18
    shows.sort(key=lambda e: (e["language"], e["format"], e["starts"]))
    assert len({show["starts"] for show in shows}) == 3
    ticket = hold(client, auth, "B5", "B6", event=shows[0]["id"]).json()
    assert ticket["total"] == 46964
    assert action(client, auth, ticket, "confirm").json()["state"] == "confirmed"
    for show, expected in zip(shows, ["sold"] + ["free"] * 17, strict=True):
        seats = client.get(f"/api/events/{show['id']}").json()["seats"]
        assert seats["B5"] == seats["B6"] == expected


def test_movie_tax():
    assert booking.checkout_total("Movies", 10000, 2) == 21000
    assert booking.checkout_total("Movies", 10001, 1) == 11801
    assert booking.checkout_total("Movies", 19900, 1) == 23482
    assert booking.checkout_total("Music", 19900, 2) == 39800


def test_account(client, auth):
    account = {"email": f"{uuid.uuid4()}@example.com", "password": "test-long-password"}
    assert client.get("/api/health").json()["status"] == "ok"
    assert client.post("/api/auth/register", json=account).status_code == 201
    assert client.post("/api/auth/register", json=account).status_code == 409
    assert client.post("/api/auth/login", json=account).json()["token"]
    assert (
        client.post("/api/auth/login", json={**account, "password": "wrong-password"}).status_code
        == 401
    )
    assert (
        client.get("/api/bookings", headers={"Authorization": "Bearer invalid"}).status_code == 401
    )
    assert client.get("/api/admin/stats", headers=auth).status_code == 403
    assert client.get("/api/bookings").status_code == 401
    for _ in range(12):
        res = client.post("/api/auth/register", json={})
    assert res.status_code == 429


def test_catalog(client, staff, monkeypatch):
    import fakeredis.aioredis

    monkeypatch.setattr(security, "cache", fakeredis.aioredis.FakeRedis(decode_responses=True))
    data = {
        "name": "Test show",
        "category": "Music",
        "price": 900,
        "venue": "The Hall",
        "city": "Chennai",
        "starts": int(time.time()) + 20000,
    }
    cached = client.get("/api/events").json()
    assert client.get("/api/events").json() == cached
    assert (
        client.post("/api/admin/events", headers=staff, json={**data, "starts": 1}).status_code
        == 422
    )
    out = client.post("/api/admin/events", headers=staff, json=data)
    assert out.status_code == 201
    assert len(client.get("/api/events").json()) == len(cached) + 1
    assert client.get("/api/events/9999999").status_code == 404


def test_group(client, auth, staff):
    key = str(uuid.uuid4())
    b = hold(client, auth, "A1", "A2", key=key).json()
    assert b["total"] == 2 * b["event"]["price"]
    assert hold(client, auth, "A2", "A1", key=key).json() == b
    assert hold(client, auth, "A3", key=key).status_code == 409
    assert hold(client, staff, "A2", "A3").status_code == 409
    assert client.get("/api/events/1").json()["seats"]["A3"] == "free"
    assert action(client, staff, b, "confirm").status_code == 404
    assert action(client, staff, b, "cancel").status_code == 404
    assert action(client, auth, b, "order").status_code == 409
    assert client.get(f"/api/bookings/{key}/qr", headers=auth).status_code == 409
    for _ in range(2):
        assert action(client, auth, b, "confirm").json()["state"] == "confirmed"
    assert client.get(f"/api/bookings/{key}/qr", headers=auth).content.startswith(b"\x89PNG")
    assert client.get(f"/api/bookings/{key}/qr", headers=staff).status_code == 404
    assert client.get("/api/admin/stats", headers=staff).json()["revenue"] >= b["total"]
    assert client.get("/api/bookings", headers=auth).json()[0]["state"] == "confirmed"
    assert hold(client, staff, "A1").status_code == 409
    for _ in range(2):
        assert action(client, auth, b, "cancel").json()["state"] == "refunded"
    assert action(client, auth, b, "confirm").status_code == 409
    assert hold(client, staff, "A1").json()["state"] == "held"


@pytest.mark.parametrize("labels", [[], ["A4", "A4"], ["P99"], ["A1"] * 7])
def test_invalid(client, auth, labels):
    assert hold(client, auth, *labels).status_code == 422


def test_expiry(client, auth, staff, monkeypatch):
    b = hold(client, auth, "B1").json()
    monkeypatch.setattr(booking, "now", lambda: b["expires"])
    assert client.get("/api/events/1").json()["seats"]["B1"] == "free"
    assert action(client, auth, b, "confirm").status_code == 409
    new = hold(client, staff, "B1").json()
    action(client, auth, b, "cancel")
    assert action(client, staff, new, "confirm").json()["state"] == "confirmed"


def test_checkin(client, auth, staff):
    b = hold(client, auth, "B2").json()
    action(client, auth, b, "confirm")

    async def ticket():
        async with Session() as db:
            return (await db.get(Booking, b["id"])).ticket

    data = {"ticket": client.portal.call(ticket)}
    for expected in [200, 409]:
        assert (
            client.post("/api/admin/events/1/check-in", json=data, headers=staff).status_code
            == expected
        )
    assert action(client, auth, b, "cancel").status_code == 409


def test_socket(client, auth):
    with client.websocket_connect("/ws/events/1") as ws:
        assert ws.receive_json()["seats"]["C1"] == "free"
        hold(client, auth, "C1")
        msg = ws.receive_json()
        if msg.get("ping"):
            msg = ws.receive_json()
        assert msg["seats"]["C1"] == "held"


def test_sandbox(client, auth, monkeypatch):
    monkeypatch.setattr(settings, "razorpay_key_id", "rzp_test_fake")
    monkeypatch.setattr(settings, "razorpay_key_secret", "fake")
    b = hold(client, auth, "C2").json()
    orders = []

    async def provider(method, path, data=None):
        if path == "orders":
            orders.append(path)
            return {"id": "order_1"}
        if path.endswith("/refund"):
            return {"status": "processed", "id": "rf_1"}
        return {
            "currency": "INR",
            "amount": b["total"],
            "order_id": "order_1",
            "status": "captured",
        }

    monkeypatch.setattr(gateway, "call", provider)
    assert action(client, auth, b, "confirm").status_code == 400
    for _ in range(2):
        assert action(client, auth, b, "order").json()["order_id"] == "order_1"
    assert len(orders) == 1
    assert (
        action(client, auth, b, "confirm", payment_id="pay_1", signature="0" * 64).status_code
        == 400
    )
    signature = hmac.new(b"fake", b"order_1|pay_1", hashlib.sha256).hexdigest()
    assert (
        action(client, auth, b, "confirm", payment_id="pay_1", signature=signature).json()["state"]
        == "confirmed"
    )
    assert action(client, auth, b, "cancel").json()["refund_id"] == "rf_1"


@pytest.mark.skipif(
    not settings.database_url.startswith("postgresql"), reason="PostgreSQL locking test"
)
def test_100_distinct_buyers(client, staff):
    show = client.post(
        "/api/admin/events",
        headers=staff,
        json={
            "name": "Race test",
            "category": "Music",
            "price": 5000,
            "venue": "Demo hall",
            "city": "Chennai",
            "starts": int(time.time()) + 90000,
        },
    ).json()

    async def race():
        headers = await accounts(100)
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as c:
            return await asyncio.gather(
                *(
                    c.post(
                        f"/api/events/{show['id']}/holds",
                        json={"labels": ["A1"]},
                        headers={**h, "Idempotency-Key": str(uuid.uuid4())},
                    )
                    for h in headers
                )
            )

    codes = [res.status_code for res in client.portal.call(race)]
    assert codes.count(200) == 1 and codes.count(409) == 99
