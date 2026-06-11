"""Envoi d'emails via SMTP (stdlib)."""
from __future__ import annotations

import asyncio
import os
import smtplib
from email.mime.text import MIMEText
from email.utils import formataddr


def smtp_configured() -> bool:
    return bool(
        os.getenv("SMTP_HOST", "").strip()
        and os.getenv("SMTP_USER", "").strip()
        and os.getenv("SMTP_PASSWORD", "").strip()
    )


def get_email_status() -> dict:
    configured = smtp_configured()
    return {
        "configured": configured,
        "host": os.getenv("SMTP_HOST", "") if configured else "",
        "from": (os.getenv("SMTP_FROM") or os.getenv("SMTP_USER", "")) if configured else "",
    }


def _send_smtp_sync(to: str, subject: str, body: str) -> tuple[bool, str | None]:
    host = os.getenv("SMTP_HOST", "").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    from_addr = (os.getenv("SMTP_FROM") or user).strip()
    from_name = os.getenv("SMTP_FROM_NAME", "EpiGuard").strip()
    use_tls = os.getenv("SMTP_USE_TLS", "true").lower() in ("1", "true", "yes")

    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = subject
    msg["From"] = formataddr((from_name, from_addr))
    msg["To"] = to

    try:
        with smtplib.SMTP(host, port, timeout=30) as server:
            server.ehlo()
            if use_tls:
                server.starttls()
                server.ehlo()
            server.login(user, password)
            server.sendmail(from_addr, [to], msg.as_string())
        print(f"[Email] Envoyé → {to} | {subject}")
        return True, None
    except Exception as e:
        print(f"[Email] Échec → {to}: {e}")
        return False, str(e)


async def send_email(to: str, subject: str, body: str) -> tuple[bool, str | None]:
    if not smtp_configured():
        return False, "SMTP non configuré (SMTP_HOST, SMTP_USER, SMTP_PASSWORD dans .env)"
    return await asyncio.to_thread(_send_smtp_sync, to, subject, body)
