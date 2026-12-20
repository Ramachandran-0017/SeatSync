"""SeatSync booking service."""

import asyncio
import sys

if sys.platform == "win32":
    # psycopg async connections require a selector on Windows.
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
