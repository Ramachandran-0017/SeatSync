import asyncio
import io
import json
import logging
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

import qrcode
from fastapi import (
    APIRouter,
    Depends,
    FastAPI,
    Header,
    HTTPException,
    Response,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool

from app import booking, security
from app.catalog import create_event, describe, seed
from app.config import settings
from app.db import Booking, Event, Session, User, engine, write
from app.security import admin, current

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("seatsync")


@asynccontextmanager
async def lifespan(app):
    if settings.seed_demo:
        await seed()
    yield
    await engine.dispose()
    if security.cache:
        await security.cache.aclose()


app = FastAPI(title="SeatSync", version="1.0.0", lifespan=lifespan)
api = APIRouter(prefix="/api", dependencies=[Depends(security.throttle)])


@app.middleware("http")
async def audit(request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    route = getattr(request.scope.get("route"), "path", "static")
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        log.info(
            "%s %s %s %.1fms",
            request.method,
            route,
            response.status_code,
            (time.perf_counter() - start) * 1000,
        )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return JSONResponse(
        {"detail": "That account or booking reference already exists."}, status_code=409
    )


@app.exception_handler(Exception)
async def error(request, exc):
    log.error("Request failed (%s)", type(exc).__name__)
    return JSONResponse({"detail": "Unexpected server error."}, status_code=500)


class Login(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class Hold(BaseModel):
    labels: list[Annotated[str, Field(pattern=r"^[A-P][1-9][0-9]?$")]] = Field(
        min_length=1, max_length=6
    )


class Proof(BaseModel):
    payment_id: str | None = Field(default=None, pattern=r"^pay_[a-zA-Z0-9]{1,64}$")
    signature: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=90)]


class NewEvent(BaseModel):
    name: Label
    category: Literal["Music", "Comedy", "Sports", "Theatre", "Movies"]
    venue: Label
    city: Label
    price: int = Field(ge=100, le=1000000, description="Paise per seat")
    starts: int = Field(description="Unix timestamp, seconds", lt=4102444800)
    rows: int = Field(ge=1, le=16, default=8)
    columns: int = Field(ge=1, le=12, default=12)


class Scan(BaseModel):
    ticket: str = Field(min_length=20, max_length=80)


@api.get("/health")
async def health():
    async with Session() as db:
        await db.execute(text("SELECT 1"))
    if security.cache:
        await security.cache.ping()
    return {"status": "ok"}


@api.post("/auth/register", status_code=201, tags=["Accounts"])
async def register(data: Login):
    user = User(
        email=data.email.lower(),
        password=await run_in_threadpool(security.hasher.hash, data.password),
    )
    async with write() as db:
        db.add(user)
    return security.credentials(user)


@api.post("/auth/login", tags=["Accounts"])
async def login(data: Login):
    async with Session() as db:
        user = await db.scalar(select(User).where(User.email == data.email.lower()))
    ok = await run_in_threadpool(
        security.verify, user.password if user else security.dummy, data.password
    )
    if not ok or not user:
        raise HTTPException(401, "Incorrect email or password.")
    return security.credentials(user)


@api.get("/events", tags=["Events"])
async def events():
    cache = security.cache
    if cache and (raw := await cache.get("ss:events")):
        return json.loads(raw)
    async with Session() as db:
        result = [
            describe(e)
            for e in await db.scalars(
                select(Event).where(Event.starts > booking.now()).order_by(Event.starts)
            )
        ]
    if cache:
        await cache.setex("ss:events", 20, json.dumps(result))
    return result


@api.get("/events/{event_id}", tags=["Events"])
async def seats(event_id: int):
    return await booking.inventory(event_id)


@app.websocket("/ws/events/{event_id}")
async def stream(ws: WebSocket, event_id: int):
    await ws.accept()
    previous = None
    try:
        while True:
            snapshot = await booking.inventory(event_id)
            if previous != snapshot:
                await ws.send_json(snapshot)
                previous = snapshot
            # The channel is read-only. A disconnect stops polling immediately.
            try:
                message = await asyncio.wait_for(ws.receive(), timeout=1)
            except TimeoutError:
                continue
            if message["type"] != "websocket.disconnect":
                await ws.close(code=1008)
            return
    except WebSocketDisconnect:
        return
    except HTTPException:
        await ws.close(code=1008)


@api.post("/events/{event_id}/holds", tags=["Bookings"])
async def hold(
    event_id: int,
    data: Hold,
    idempotency_key: Annotated[UUID, Header()],
    user: User = Depends(current),
):
    return await booking.reserve(user, event_id, data.labels, idempotency_key)


@api.get("/bookings", tags=["Bookings"])
async def history(user: User = Depends(current)):
    async with Session() as db:
        rows = await db.execute(
            select(Booking, Event)
            .join(Event)
            .where(Booking.user_id == user.id)
            .order_by(Booking.expires.desc())
        )
        return [booking.view(b, e) for b, e in rows]


@api.post("/bookings/{key}/order", tags=["Bookings"])
async def order(key: UUID, user: User = Depends(current)):
    return await booking.order(user, key)


@api.post("/bookings/{key}/confirm", tags=["Bookings"])
async def confirm(key: UUID, data: Proof, user: User = Depends(current)):
    return await booking.confirm(user, key, data)


@api.post("/bookings/{key}/cancel", tags=["Bookings"])
async def cancel(key: UUID, user: User = Depends(current)):
    return await booking.cancel(user, key)


@api.get("/bookings/{key}/qr", tags=["Bookings"], response_class=Response)
async def ticket(key: UUID, user: User = Depends(current)):
    async with Session() as db:
        b = await booking.owned(db, user, key, False)
        if b.state != "confirmed":
            raise HTTPException(409, "No valid ticket.")
        token = b.ticket

    def png():
        buffer = io.BytesIO()
        qrcode.make(token).save(buffer, format="PNG")
        return buffer.getvalue()

    return Response(await run_in_threadpool(png), media_type="image/png")


ops = APIRouter(prefix="/admin", dependencies=[Depends(admin)], tags=["Organizers"])


@ops.post("/events", status_code=201)
async def publish(data: NewEvent):
    if data.starts <= booking.now():
        raise HTTPException(422, "Select a future date.")
    async with write() as db:
        e = await create_event(db, **data.model_dump())
    if security.cache:
        await security.cache.delete("ss:events")
    return e


@ops.get("/stats")
async def stats():
    async with Session() as db:
        count, total = (
            await db.execute(
                select(func.count(Booking.id), func.sum(Booking.total)).where(
                    Booking.state.in_(["confirmed", "used"])
                )
            )
        ).one()
        return {
            "bookings": count,
            "revenue": total or 0,
            "events": await db.scalar(select(func.count(Event.id))),
        }


@ops.post("/events/{event_id}/check-in")
async def check_in(event_id: int, data: Scan):
    async with write() as db:
        b = await db.scalar(
            select(Booking)
            .where(Booking.event_id == event_id, Booking.ticket == data.ticket)
            .with_for_update()
        )
        if not b or b.state != "confirmed":
            raise HTTPException(409, "Invalid or already scanned ticket.")
        b.state = "used"
        return {"admit": b.labels}


api.include_router(ops)
app.include_router(api)
static = Path("web/dist")
if static.is_dir():
    app.mount("/", StaticFiles(directory=static, html=True), name="web")
