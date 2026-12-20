# Booking design

```mermaid
flowchart LR
    UI[React browser] -->|HTTP and WebSocket| API[FastAPI]
    API -->|inventory and outbox| DB[(PostgreSQL)]
    API -->|catalog and request limits| R[(Redis)]
    API -->|optional| P[Razorpay sandbox]
    W[Celery worker and Beat] --> R
    W -->|unsent notices| DB
    W --> SMTP
```

## Why two buyers can't own the same seat

Each event has one inventory row per label, enforced by a unique database constraint. That row references at most one booking. A booking stores the original labels for history even if a later customer acquires the seats.

1. A hold includes a UUID in the Idempotency-Key header. Locking the buyer row serializes concurrent retries by that account. Replaying a key with different seats or another account returns HTTP 409.
2. Lock requested inventory in ascending row ID order with SELECT FOR UPDATE. All buyers acquire overlapping groups in the same order. Reject the entire group if any seat is sold or held. The server calculates the price in integer paise.
3. A hold expires at the earlier of five minutes and showtime. Every read and allocation evaluates the deadline. Expired rows need no background cleanup to become reusable. SQLite takes an immediate write transaction for the demo.
4. Confirmation locks the booking, verifies the provider response when enabled, then locks and checks all seat references and the deadline again. A successful retry returns the existing ticket. A cancellation clears only seats that still reference this booking.
5. Check-in locks the booking by event and opaque random token. Only a confirmed booking may transition to used. A used ticket cannot be refunded or scanned again.

The WebSocket polls the database once per second per connected seat map and sends changed snapshots. Redis never decides availability. The browser falls back to HTTP refresh if disconnected. At larger scale, fan out committed changes through a shared channel and keep the HTTP snapshot for recovery.

## Tour the API

Open [Swagger](http://127.0.0.1:8090/docs). Register via POST /api/auth/register with an email and password, copy the returned token into Authorize and try these operations. The client keeps the token in session storage. Signing out removes the browser copy.

| Method and path | Input or result |
| --- | --- |
| GET /api/events | Upcoming events by start time |
| GET /api/events/1 | Event and free, held or sold seats |
| WS /ws/events/1 | Initial inventory and updated seat maps |
| POST /api/events/1/holds | New UUID header Idempotency-Key and body `{"labels":["B5","B6"]}` |
| GET /api/bookings | Signed-in buyer's history |
| POST /api/bookings/{id}/order | Create or retrieve a Razorpay sandbox order |
| POST /api/bookings/{id}/confirm | Demo accepts `{}`. Sandbox requires payment_id and signature |
| GET /api/bookings/{id}/qr | Owner-only PNG for a confirmed booking |
| POST /api/bookings/{id}/cancel | Release hold or request refund before showtime |
| POST /api/admin/events | Publish a future event with price in paise and Unix start time |
| GET /api/admin/stats | Show count, paid bookings and net revenue in paise |
| POST /api/admin/events/1/check-in | Organizer sends `{"ticket":"<scanned QR value>"}` |

## Operational tradeoffs

- The sandbox verifies the signature against the stored order ID and checks captured status, currency and amount with the provider. External requests happen while the booking is locked. Remote and SQL operations do not share a transaction. Inspect the test dashboard if a payment succeeds after the hold expires or a refund is pending.
- SQL outbox rows commit with the booking. Celery Beat checks every ten seconds. Delivery may repeat after a crash between SMTP acceptance and SQL commit. Add retry limits and a failed-message queue before real use.
- A fixed one-minute window permits 12 authentication attempts and 180 other POST requests per client IP. Redis shares counters between instances. Without Redis, counters apply to one process. The catalog cache lasts 20 seconds and is cleared on publication.
- After setting up a new environment, use only synthetic demo contacts. Enable SMTP deliberately because queued messages can be delivered on worker startup.
