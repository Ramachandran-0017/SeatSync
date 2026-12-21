# SeatSync

**[Open the interactive SeatSync demo](https://ramachandran-0017.github.io/SeatSync/)** · Choose seats, save a digital ticket, add the show to your calendar and cancel a booking. No sign-in required. This version stores demo tickets in the current browser. Use the FastAPI deployment below for accounts and shared inventory.

A FastAPI ticketing app for live events. Pick adjacent seats, hold them for five minutes, confirm the booking and save a personalized digital ticket. The server enforces inventory and pricing even when multiple buyers request the same seat.

![SeatSync event discovery on desktop](docs/discover.png)

## GitHub Pages

GitHub Pages serves the React guest build from the root of main. To update it, run `npm ci` and `npm run build:pages` inside web. Run `npx playwright test -c pages.config.ts` with Playwright Chromium installed. Commit the updated root index.html, ticket.svg and site directory with the source changes. The standard `npm run build` stays connected to FastAPI.

## Host the full FastAPI app

[Deploy SeatSync on Render](https://render.com/deploy?repo=https://github.com/Ramachandran-0017/SeatSync)

Review the web service and PostgreSQL database in Render before creating them. The [blueprint](render.yaml) selects the free plans, generates the signing secret and connects FastAPI to the private database. Open the web service URL after the health check passes. Visitors can register, compete for the same seats and retrieve tickets across devices. Checkout is simulated. Redis and email delivery are optional and excluded from this setup.

Render's [free database expires after 30 days](https://render.com/docs/free). Free services can sleep between visits. Plan for persistent hosting before relying on this setup long term.

## Try it locally

On Windows with **Python 3.11 and Node.js 24**, double-click **start.cmd**. The first start installs dependencies, creates private settings, migrates SQLite and builds the React client. Keep the window open and visit [SeatSync](http://127.0.0.1:8090) or [Swagger UI](http://127.0.0.1:8090/docs). Press Ctrl+C to stop. Run the same launcher after restarting your computer.

1. Select **Movies**, open **Avengers: Doomsday**, pick a showtime and choose two seats.
2. Select **Pay ₹398**. On the FastAPI version, sign in or create an account if prompted. The demo simulates payment without collecting financial details.
3. Save the ticket or add the screening to your calendar. The same seat labels are available independently at each showtime.
4. Open **My tickets** to retrieve or cancel the booking. Cancellation releases both seats.

The demo includes six fictional live events and 27 films from the [21 December 2026 listings](docs/posters.md) across three cities. Screening times, venues and prices are simulated. Times display in India Standard Time. The local demo requires no external payment or email accounts.

![Interactive seat selection with automatic totals](docs/seats.png)

[Mobile screenshot](docs/mobile.png) · [API walkthrough and design decisions](docs/architecture.md) · [Test results and reproduction](docs/testing.md)

## Run with PostgreSQL and Redis

Install Docker with Compose and Python 3.11. Run these commands in the repository root, using `py -3.11` instead of `python` if needed.

```sh
python scripts/setup.py
docker compose up --build --wait
```

Open [localhost on port 8090](http://127.0.0.1:8090). Stop the local launcher first if it is using that port. Compose creates a separate PostgreSQL database, Redis, a FastAPI server and one Celery worker with an embedded scheduler. Run `docker compose down` to stop the stack. The database volume remains.

For native development on Linux or macOS with Python 3.11 and Node 24, run

```sh
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r dev.txt
python scripts/setup.py
python -m alembic upgrade head
cd web && npm ci && npm run build && cd ..
python -m app.serve
```

Run `npm run dev` inside web for Vite hot reload alongside the backend. Rebuild with `npm run build` after changing client files. Rerun `pip install -r requirements.txt` when updating backend dependencies.

## What runs where

| Layer | Implementation |
| --- | --- |
| HTTP and live inventory | FastAPI, async SQLAlchemy, WebSockets, Pydantic, OpenAPI |
| Data | PostgreSQL row locks, Alembic migrations, optional SQLite demo |
| Accounts | Argon2 password hashes, one-hour JWTs, organizer authorization |
| Processing | Redis rate limits and catalog cache, Celery mail outbox |
| Checkout | Simulated payments by default, optional Razorpay test orders and refunds |
| Client | React, TypeScript, Tailwind CSS and Vite |
| Verification | Pytest, Playwright, Locust and GitHub Actions |

## Organizer tools

Register an account and promote it from a trusted server console. Replace the example address with your registered email.

```sh
python -m app.promote organizer@example.com
# Or inside Compose
docker compose exec api python -m app.promote organizer@example.com
```

Use the project's virtual environment for native commands. On Windows, call `.venv\Scripts\python.exe` directly. Sign in again and open **Admin** to publish a show and view net sales. The optional organizer API supports single-use check-in separately from the digital tickets shown in the app.

## Configuration and limits

- Generate settings with `python scripts/setup.py`. It leaves an existing .env intact. See [.env.example](.env.example) for optional values. Never commit private settings.
- To use Razorpay test checkout, add the sandbox key ID and secret to .env and restart. Only IDs starting with `rzp_test_` are allowed. Use a sandbox with automatic capture. [Checkout integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
- SMTP delivery requires the worker, Redis and a STARTTLS mail provider. Configure SMTP and MAIL_FROM before testing with an inbox you control. With SMTP disabled, status changes stay in the database outbox.
- This is a portfolio application. Use synthetic data. Before taking payments, add webhook reconciliation for lost callbacks, late captures and pending refunds, plus operational monitoring and server-side session revocation. Use TLS and connection limits for public hosting. A running Python service is required for the full application.
