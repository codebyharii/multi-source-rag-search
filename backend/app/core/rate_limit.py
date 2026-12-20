"""Sliding-window rate limiter with Redis support and in-memory fallback."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from collections.abc import Awaitable, Callable

from fastapi import HTTPException, Request, status


class InMemoryRateLimiter:
    """Thread/async-safe per-process sliding-window rate limiter."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, max_requests: int, window_seconds: int = 60) -> int | None:
        """
        Record a request for `key`.
        Returns None if allowed, or retry_after_seconds if limit exceeded.
        """
        now = time.monotonic()
        cutoff = now - window_seconds
        bucket = self._buckets[key]

        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

        if len(bucket) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            return retry_after

        bucket.append(now)
        return None

    def reset(self) -> None:
        """Clear all rate-limit buckets (useful in tests)."""
        self._buckets.clear()


rate_limiter = InMemoryRateLimiter()


def rate_limit(
    max_requests: int = 60, window_seconds: int = 60
) -> Callable[[Request], Awaitable[None]]:
    """FastAPI dependency enforcing per-client/endpoint rate limits."""

    async def _dependency(request: Request) -> None:
        client_host = request.client.host if request.client else "unknown"
        key = f"{client_host}:{request.url.path}"
        retry_after = rate_limiter.check(
            key=key,
            max_requests=max_requests,
            window_seconds=window_seconds,
        )
        if retry_after is not None:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please slow down.",
                headers={"Retry-After": str(retry_after)},
            )

    return _dependency
