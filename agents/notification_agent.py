"""NotificationAgent — envoi SMTP réel + persistance des notifications."""
from __future__ import annotations

from datetime import datetime

from config.database import get_database
from config.email_service import send_email, smtp_configured


def _notif_id() -> str:
    return f"NOTIF-{int(datetime.now().timestamp() * 1000)}"


class NotificationAgent:
    """Envoie les emails workflow et les enregistre en base."""

    async def envoyer_email_commande(self, commande: dict, preview: dict) -> dict:
        to = (preview.get("destinataire") or commande.get("email_destinataire") or "").strip()
        subject = preview.get("sujet", "[EpiGuard] Commande stock")
        body = preview.get("corps", "")

        statut = "simule"
        erreur = None

        if smtp_configured() and to:
            ok, err = await send_email(to, subject, body)
            statut = "envoye" if ok else "echec"
            erreur = err
        elif not to:
            erreur = "Destinataire email manquant"
        else:
            erreur = "SMTP non configuré — voir .env (SMTP_HOST, SMTP_USER, SMTP_PASSWORD)"

        notif = {
            "id_notification": _notif_id(),
            "id_commande": commande.get("id_commande"),
            "canal": "email",
            "destinataire": to,
            "sujet": subject,
            "corps": body,
            "statut": statut,
            "erreur_envoi": erreur,
            "date_envoi": datetime.now(),
        }
        get_database().notifications.insert_one(notif)

        if statut == "envoye":
            print(f"[NotificationAgent] Email livré → {to} ({notif['id_notification']})")
        elif statut == "echec":
            print(f"[NotificationAgent] Échec email → {to}: {erreur}")
        else:
            print(f"[NotificationAgent] Email simulé → {to} ({notif['id_notification']})")

        return {
            "id_notification": notif["id_notification"],
            "statut": statut,
            "erreur_envoi": erreur,
            "destinataire": to,
            "sujet": subject,
            "corps": body,
        }
