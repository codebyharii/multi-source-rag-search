"""Tests for M8 rate limiting, security headers, and standardized error envelopes."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.rate_limit import InMemoryRateLimiter
from app.main import app

client = TestClient(app)


def test_security_headers_present_on_responses() -> None:
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"
    assert res.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"


def test_validation_error_uses_standard_envelope() -> None:
    res = client.post("/api/v1/auth/register", json={"email": "not-an-email", "password": "123"})
    assert res.status_code == 422
    body = res.json()
    assert body["error"]["code"] == "validation_error"
    assert "errors" in body["error"]["details"]


def test_sliding_window_rate_limiter_blocks_after_limit() -> None:
    limiter = InMemoryRateLimiter()
    for _ in range(3):
        assert limiter.check("127.0.0.1:/api/v1/ask", max_requests=3, window_seconds=60) is None

    retry_after = limiter.check("127.0.0.1:/api/v1/ask", max_requests=3, window_seconds=60)
    assert retry_after is not None and retry_after >= 1
