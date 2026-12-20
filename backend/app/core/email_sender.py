"""Transactional email sender powered by Resend."""

from __future__ import annotations

import httpx
import structlog

from app.core.config import Settings, get_settings

logger = structlog.get_logger(__name__)


async def send_email_via_resend(
    to_email: str,
    subject: str,
    html_body: str,
    settings: Settings | None = None,
) -> bool:
    """Send a transactional email via Resend REST API. Returns True if sent."""
    cfg = settings or get_settings()
    if not cfg.resend_api_key:
        logger.warning("resend_api_key_missing_skipping_email", to=to_email)
        return False

    headers = {
        "Authorization": f"Bearer {cfg.resend_api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "from": cfg.resend_from_email,
        "to": [to_email],
        "subject": subject,
        "html": html_body,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(
            "https://api.resend.com/emails",
            headers=headers,
            json=payload,
        )
        if response.is_error:
            logger.error(
                "resend_email_failed",
                status_code=response.status_code,
                detail=response.text,
                to=to_email,
            )
            return False
    return True
