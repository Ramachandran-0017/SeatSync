import json
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from sqlalchemy import select

from app.db import Event, Seat, write

SHOWS = [
    ("Afterglow", "Music", "The Music Academy", "Chennai", 799),
    ("Off Script", "Comedy", "Medai", "Chennai", 499),
    ("The Last Act", "Theatre", "Ranga Shankara", "Bengaluru", 650),
    ("Blue Hour", "Music", "Museum Theatre", "Chennai", 999),
    ("City Derby", "Sports", "Indoor Arena", "Bengaluru", 450),
    ("Half Serious", "Comedy", "The Comedy Club", "Hyderabad", 549),
]

MOVIES = json.loads(
    (Path(__file__).resolve().parents[1] / "web/src/films.json").read_text(encoding="utf8")
)


def describe(e):
    return {
        field: getattr(e, field)
        for field in (
            "id",
            "name",
            "venue",
            "language",
            "format",
            "city",
            "starts",
            "price",
            "category",
            "rows",
            "columns",
        )
    }


async def create_event(db, **data):
    event = Event(**data)
    db.add(event)
    await db.flush()
    db.add_all(
        [
            Seat(event_id=event.id, label=f"{chr(65 + r)}{n + 1}")
            for r in range(event.rows)
            for n in range(event.columns)
        ]
    )
    return describe(event)


async def seed():
    async with write() as db:
        today = datetime.fromtimestamp(time.time(), ZoneInfo("Asia/Kolkata"))
        upcoming = select(Event.id).where(Event.starts > int(today.timestamp()))
        existing = await db.scalar(upcoming.where(Event.category != "Movies").limit(1))
        for i, (name, category, venue, city, price) in enumerate([] if existing else SHOWS):
            start = (today + timedelta(days=5 + 3 * i)).replace(
                hour=19 + i % 2, minute=30, second=0
            )
            await create_event(
                db,
                name=name,
                category=category,
                venue=venue,
                city=city,
                price=price * 100,
                starts=int(start.timestamp()),
                rows=8,
                columns=12,
            )
        # Each screening owns separate inventory. Upgrade existing demo databases too.
        for film in MOVIES:
            name, venue, city, price, day = (
                film[k] for k in ("name", "venue", "city", "price", "day")
            )
            current = (
                await db.scalars(
                    select(Event).where(
                        Event.name == name,
                        Event.category == "Movies",
                        Event.city == city,
                        Event.venue == venue,
                        Event.starts > int(today.timestamp()),
                    )
                )
            ).all()
            # Retain existing screening IDs and seat holds when upgrading demo data.
            for event in current:
                if not event.language:
                    event.language = film["versions"][0]["language"]
                    event.format = film["versions"][0]["format"]
            for version in film["versions"]:
                if any(
                    e.language == version["language"] and e.format == version["format"]
                    for e in current
                ):
                    continue
                for hour, minute in [(12, 30), (16, 0), (19, 30)]:
                    start = (today + timedelta(days=day)).replace(
                        hour=hour, minute=minute, second=0
                    )
                    await create_event(
                        db,
                        name=name,
                        category="Movies",
                        venue=venue,
                        city=city,
                        price=price * 100,
                        starts=int(start.timestamp()),
                        rows=8,
                        columns=12,
                        **version,
                    )
