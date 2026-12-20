import time
from collections import defaultdict

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.config import settings
from app.db import Session, User

cache = (
    Redis.from_url(
        settings.redis_url,
        decode_responses=True,
        socket_connect_timeout=1,
        socket_timeout=2,
    )
    if settings.redis_url
    else None
)
bearer = HTTPBearer(auto_error=False)
hasher = PasswordHasher()
dummy = hasher.hash("placeholder")
buckets = defaultdict(int)


def verify(encoded, password):
    try:
        return hasher.verify(encoded, password)
    except VerificationError:
        return False


def credentials(user):
    return {
        "email": user.email,
        "admin": user.admin,
        "token": jwt.encode(
            {"sub": str(user.id), "exp": int(time.time()) + 3600},
            settings.jwt_secret,
            algorithm="HS256",
        ),
    }


async def current(auth: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if auth:
        try:
            uid = int(
                jwt.decode(
                    auth.credentials,
                    settings.jwt_secret,
                    algorithms=["HS256"],
                    options={"require": ["sub", "exp"]},
                )["sub"]
            )
            async with Session() as db:
                user = await db.get(User, uid)
                if user:
                    return user
        except (jwt.InvalidTokenError, ValueError):
            pass
    raise HTTPException(401, "Please sign in again.")


async def admin(user: User = Depends(current)):
    if not user.admin:
        raise HTTPException(403, "Organizer access required.")
    return user


async def throttle(request: Request):
    if request.method != "POST":
        return
    login = request.url.path.startswith("/api/auth/")
    key = f"ss:rate:{request.client.host if request.client else 'unknown'}:{login}:{int(time.time()) // 60}"
    if cache:
        try:
            async with cache.pipeline() as pipe:
                count, _ = await pipe.incr(key).expire(key, 65).execute()
        except RedisError:
            raise HTTPException(503, "Rate limiter temporarily unavailable.")
    else:
        if len(buckets) > 10000:
            for old in list(buckets):
                if old.split(":")[-1] != key.split(":")[-1]:
                    del buckets[old]
        buckets[key] += 1
        count = buckets[key]
    if count > (12 if login else 180):
        raise HTTPException(429, "Too many attempts. Try again next minute.")
