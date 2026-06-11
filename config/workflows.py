"""Workflows métier : commandes stock, traitement alertes, déclarations épidémie."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from config.database import (
    get_database,
    create_alerte,
    get_active_outbreak,
    create_outbreak,
    set_active_outbreak,
)
from config.event_bus import publish


def _now_id(prefix: str) -> str:
    return f"{prefix}-{int(datetime.now().timestamp() * 1000)}"


# ── COMMANDES STOCK ───────────────────────────────────

def proposer_commande_stock(
    id_stock: str,
    type_commande: str,
    quantite: int,
    *,
    proposed_by: str = "StockAlertBot",
    id_alerte_source: str | None = None,
    notes: str = "",
    email_destinataire: str | None = None,
) -> dict:
    db = get_database()
    stock = db.stocks.find_one({"id_stock": id_stock}, {"_id": 0})
    if not stock:
        raise ValueError(f"Stock {id_stock} introuvable")

    id_commande = _now_id("CMD")
    is_urgent = type_commande == "urgence"
    commande = {
        "id_commande": id_commande,
        "id_stock": id_stock,
        "id_outbreak": stock.get("id_outbreak"),
        "id_alerte_source": id_alerte_source,
        "type_commande": type_commande,
        "quantite": quantite,
        "statut": "en_attente",
        "proposed_by": proposed_by,
        "approved_by": None,
        "approved_at": None,
        "refused_reason": None,
        "stock_nom": stock.get("nom"),
        "stock_categorie": stock.get("categorie"),
        "fournisseur": stock.get("fournisseur"),
        "unite": stock.get("unite", "unités"),
        "email_destinataire": email_destinataire or "logistique@hopital.local",
        "notes": notes,
        "date_proposition": datetime.now(),
        "actions_log": [
            {
                "agent": proposed_by,
                "action": f"Proposition {'urgente' if is_urgent else 'planifiée'} — {quantite} {stock.get('unite', 'unités')}",
                "at": datetime.now().isoformat(),
            },
        ],
    }
    db.commandes_stock.insert_one(commande)

    alerte_id = create_alerte({
        "id_alerte": _now_id("ALT"),
        "id_outbreak": stock.get("id_outbreak"),
        "type": "validation_commande",
        "priorite": "URGENTE" if is_urgent else "MOYENNE",
        "message": (
            f"Validation requise — {'URGENT' if is_urgent else 'Planifié'} : "
            f"{stock.get('nom')} — {quantite} {stock.get('unite', 'unités')}"
        ),
        "destinataire": "Responsable logistique",
        "agent_source": proposed_by,
        "statut": "non_traitee",
        "statut_traitement": "en_attente_validation",
        "id_commande_liee": id_commande,
        "meta": {"id_stock": id_stock, "type_commande": type_commande},
    })

    if id_alerte_source:
        db.alertes.update_one(
            {"id_alerte": id_alerte_source},
            {"$set": {
                "statut_traitement": "en_cours",
                "id_commande_liee": id_commande,
            }},
        )

    commande.pop("_id", None)
    return {
        "commande": commande,
        "id_alerte_validation": alerte_id,
        "notification": _build_notification_preview(commande),
    }


def _build_notification_preview(commande: dict) -> dict:
    type_label = "URGENTE" if commande["type_commande"] == "urgence" else "planifiée"
    body = (
        f"Bonjour,\n\n"
        f"StockAlertBot propose une commande {type_label} :\n"
        f"• Article : {commande['stock_nom']}\n"
        f"• Quantité : {commande['quantite']} {commande['unite']}\n"
        f"• Fournisseur : {commande['fournisseur']}\n\n"
        f"Connectez-vous à EpiGuard → Validations pour approuver ou refuser.\n"
        f"Référence : {commande['id_commande']}\n"
    )
    return {
        "canal": "email",
        "destinataire": commande["email_destinataire"],
        "sujet": f"[EpiGuard] Commande {type_label} — {commande['stock_nom']}",
        "corps": body,
    }


async def enregistrer_notification(commande: dict, notification: dict) -> dict:
    from agents.notification_agent import NotificationAgent

    agent = NotificationAgent()
    return await agent.envoyer_email_commande(commande, notification)


def get_notification_for_commande(id_commande: str) -> dict | None:
    db = get_database()
    return db.notifications.find_one(
        {"id_commande": id_commande},
        {"_id": 0},
        sort=[("date_envoi", -1)],
    )


def has_commande_en_attente(id_stock: str) -> bool:
    """True si une commande en attente existe déjà pour ce stock."""
    db = get_database()
    return db.commandes_stock.count_documents(
        {"id_stock": id_stock, "statut": "en_attente"},
        limit=1,
    ) > 0


def list_commandes_en_attente(id_outbreak: str | None = None) -> list[dict]:
    db = get_database()
    query = {"statut": "en_attente"}
    if id_outbreak:
        query["id_outbreak"] = id_outbreak
    commandes = list(
        db.commandes_stock.find(query, {"_id": 0}).sort("date_proposition", -1),
    )
    for cmd in commandes:
        notif = get_notification_for_commande(cmd["id_commande"])
        if notif:
            cmd["notification"] = notif
    return commandes


def get_commande(id_commande: str) -> dict | None:
    db = get_database()
    return db.commandes_stock.find_one({"id_commande": id_commande}, {"_id": 0})


async def approuver_commande(
    id_commande: str,
    approved_by: str = "Utilisateur",
) -> dict:
    db = get_database()
    commande = get_commande(id_commande)
    if not commande:
        raise ValueError("Commande introuvable")
    if commande["statut"] != "en_attente":
        raise ValueError(f"Commande déjà {commande['statut']}")

    now = datetime.now()
    action_log = {
        "agent": "StockAlertBot",
        "action": (
            f"Commande approuvée par {approved_by} — "
            f"{commande['quantite']} {commande['unite']} {commande['stock_nom']}"
        ),
        "at": now.isoformat(),
    }
    logs = commande.get("actions_log", []) + [action_log]

    db.commandes_stock.update_one(
        {"id_commande": id_commande},
        {"$set": {
            "statut": "approuvee",
            "approved_by": approved_by,
            "approved_at": now,
            "actions_log": logs,
        }},
    )

    rapport_actions = [
        action_log,
        {
            "agent": "StockAlertBot",
            "action": f"Bon de commande {id_commande} transmis au fournisseur {commande.get('fournisseur')}",
            "at": now.isoformat(),
        },
    ]

    _cloturer_alertes_commande(commande, rapport_actions, approved_by)

    create_alerte({
        "id_alerte": _now_id("ALT"),
        "id_outbreak": commande.get("id_outbreak"),
        "type": "commande_confirmee",
        "priorite": "MOYENNE",
        "message": (
            f"Commande {commande['type_commande']} confirmée — "
            f"{commande['stock_nom']} — {commande['quantite']} {commande['unite']}"
        ),
        "destinataire": approved_by,
        "agent_source": "StockAlertBot",
        "statut": "traitee",
        "statut_traitement": "traitee",
        "traite_par": "StockAlertBot",
        "actions_realisees": rapport_actions,
        "id_commande_liee": id_commande,
    })

    oid = commande.get("id_outbreak") or (get_active_outbreak() or {}).get("id_outbreak")
    if oid:
        await publish(
            "CommandeApprouvee",
            {"id_commande": id_commande, "stock_nom": commande["stock_nom"]},
            id_outbreak=oid,
            agent_source="StockAlertBot",
        )

    commande["statut"] = "approuvee"
    commande["approved_by"] = approved_by
    commande["actions_log"] = logs
    return {
        "commande": commande,
        "message": action_log["action"],
        "actions_realisees": rapport_actions,
    }


async def refuser_commande(
    id_commande: str,
    refused_by: str = "Utilisateur",
    reason: str = "",
) -> dict:
    db = get_database()
    commande = get_commande(id_commande)
    if not commande:
        raise ValueError("Commande introuvable")
    if commande["statut"] != "en_attente":
        raise ValueError(f"Commande déjà {commande['statut']}")

    now = datetime.now()
    action_log = {
        "agent": "StockAlertBot",
        "action": f"Commande refusée par {refused_by}" + (f" — {reason}" if reason else ""),
        "at": now.isoformat(),
    }
    logs = commande.get("actions_log", []) + [action_log]

    db.commandes_stock.update_one(
        {"id_commande": id_commande},
        {"$set": {
            "statut": "refusee",
            "refused_by": refused_by,
            "refused_reason": reason,
            "actions_log": logs,
        }},
    )

    _cloturer_alertes_commande(commande, [action_log], refused_by, refuse=True)

    commande["statut"] = "refusee"
    return {"commande": commande, "message": action_log["action"]}


def _cloturer_alertes_commande(
    commande: dict,
    actions: list,
    traite_par: str,
    refuse: bool = False,
) -> None:
    db = get_database()
    ids = {commande.get("id_alerte_source"), commande.get("id_commande")}
    query_or = [
        {"id_commande_liee": commande["id_commande"]},
        {"type": "validation_commande", "meta.id_stock": commande["id_stock"]},
    ]
    if commande.get("id_alerte_source"):
        query_or.append({"id_alerte": commande["id_alerte_source"]})

    for clause in query_or:
        db.alertes.update_many(
            {**clause, "statut": "non_traitee"},
            {"$set": {
                "statut": "traitee",
                "statut_traitement": "refusee" if refuse else "traitee",
                "traite_par": "StockAlertBot",
                "traite_par_humain": traite_par,
                "date_traitement": datetime.now(),
                "actions_realisees": actions,
            }},
        )


def traiter_alerte_avec_actions(
    id_alerte: str,
    *,
    traite_par: str = "Utilisateur",
    agent: str | None = None,
    actions: list | None = None,
) -> bool:
    db = get_database()
    payload = {
        "statut": "traitee",
        "statut_traitement": "traitee",
        "traite_par": agent or traite_par,
        "traite_par_humain": traite_par,
        "date_traitement": datetime.now(),
    }
    if actions:
        payload["actions_realisees"] = actions
    result = db.alertes.update_one(
        {"id_alerte": id_alerte},
        {"$set": payload},
    )
    return result.modified_count > 0


# ── DÉCLARATIONS ÉPIDÉMIE ─────────────────────────────

def creer_declaration_outbreak(data: dict) -> dict:
    db = get_database()
    decl_id = _now_id("DECL")
    declaration = {
        "id_declaration": decl_id,
        "pathogene": data.get("pathogene", ""),
        "pays": data.get("pays", ""),
        "region": data.get("region", ""),
        "ville": data.get("ville", ""),
        "site_name": data.get("site_name", ""),
        "latitude": data.get("latitude"),
        "longitude": data.get("longitude"),
        "notes": data.get("notes", ""),
        "declared_by": data.get("declared_by", "Utilisateur"),
        "statut_validation": "brouillon",
        "sources_web": [],
        "verdict": None,
        "verdict_message": None,
        "score_confiance": 0,
        "id_outbreak": None,
        "date_declaration": datetime.now(),
    }
    db.outbreak_declarations.insert_one(declaration)
    declaration.pop("_id", None)
    return declaration


def get_declaration(id_declaration: str) -> dict | None:
    db = get_database()
    return db.outbreak_declarations.find_one(
        {"id_declaration": id_declaration}, {"_id": 0},
    )


def list_declarations(limit: int = 20) -> list[dict]:
    db = get_database()
    return list(
        db.outbreak_declarations.find({}, {"_id": 0})
        .sort("date_declaration", -1)
        .limit(limit)
    )


def mettre_a_jour_declaration(id_declaration: str, fields: dict) -> bool:
    db = get_database()
    result = db.outbreak_declarations.update_one(
        {"id_declaration": id_declaration},
        {"$set": fields},
    )
    return result.modified_count > 0


def activer_declaration_outbreak(id_declaration: str, approved_by: str) -> dict:
    decl = get_declaration(id_declaration)
    if not decl:
        raise ValueError("Déclaration introuvable")
    if decl.get("statut_validation") not in ("confirmee", "incertaine"):
        raise ValueError(
            "La déclaration doit être vérifiée (confirmée ou incertaine) avant activation"
        )

    id_outbreak = _now_id("OB")
    outbreak = {
        "id_outbreak": id_outbreak,
        "pathogene": decl["pathogene"],
        "site_name": decl.get("site_name") or f"Site {decl['ville']}",
        "ville": decl["ville"],
        "pays": decl["pays"],
        "region": decl.get("region", ""),
        "latitude": decl.get("latitude", 0),
        "longitude": decl.get("longitude", 0),
        "zoom": 12,
        "statut": "surveillance",
        "est_active": False,
        "r0": 1.8,
        "r0_intervention": 0.7,
        "periode_incubation_jours": 14,
        "duree_surveillance_contacts_jours": 14,
        "cas_initiaux": 1,
        "horizon_projection_jours": 21,
        "source_declaration": id_declaration,
        "valide_par": approved_by,
    }
    create_outbreak(outbreak)
    set_active_outbreak(id_outbreak)
    mettre_a_jour_declaration(id_declaration, {
        "statut_validation": "activee",
        "id_outbreak": id_outbreak,
        "valide_par": approved_by,
        "date_activation": datetime.now(),
    })
    return outbreak
