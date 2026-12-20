"""Tests for health and readiness endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "multi-source-rag-search"
    assert "X-Request-ID" in response.headers


def test_ready_endpoint_returns_ready() -> None:
    response = client.get("/api/v1/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ready"
    assert data["checks"]["config"] == "ok"
    assert data["checks"]["vector_store"] == "chroma"
