"""Test d'envoi SMTP — usage: python scripts/test_email.py destinataire@email.com"""
import asyncio
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT))

from config.email_service import get_email_status, send_email, smtp_configured  # noqa: E402


async def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python scripts/test_email.py <destinataire@email.com>")
        sys.exit(1)

    to = sys.argv[1]
    status = get_email_status()
    print("Config email:", status)

    if not smtp_configured():
        print("\n❌ SMTP non configuré.")
        print("Ajoutez dans .env : SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD")
        print("Gmail : https://myaccount.google.com/apppasswords")
        sys.exit(1)

    ok, err = await send_email(
        to,
        "[EpiGuard] Test SMTP",
        "Si vous lisez ceci, l'envoi d'emails EpiGuard fonctionne.",
    )
    if ok:
        print(f"\n✅ Email envoyé à {to}")
    else:
        print(f"\n❌ Échec : {err}")
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
