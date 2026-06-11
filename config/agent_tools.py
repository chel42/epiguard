"""Outils ADK natifs — façade PyMongo (complète le MCP, ne le remplace pas)."""
from __future__ import annotations

import json
import os
from typing import Optional

from config.database import (
    get_alertes_actives,
    get_dashboard_stats,
    get_database,
    get_stocks_critiques,
    get_active_outbreak,
)


def _db_name() -> str:
    return os.getenv("MONGODB_DB_NAME", "epiGuard")


def mongodb_find_stocks(id_outbreak: Optional[str] = None, niveau: Optional[str] = None) -> str:
    """Liste les stocks médicaux (EPI, vaccins, consommables) depuis MongoDB.

    Args:
        id_outbreak: Filtrer par épidémie active (optionnel).
        niveau: Filtrer par niveau CRITIQUE, FAIBLE ou OK (optionnel).
    """
    stocks = get_stocks_critiques()
    if id_outbreak:
        stocks = [s for s in stocks if s.get("id_outbreak") == id_outbreak]
    if niveau:
        stocks = [s for s in stocks if (s.get("niveau_alerte") or "").upper() == niveau.upper()]
    return json.dumps(stocks, default=str, ensure_ascii=False)


def mongodb_find_alertes(
    id_outbreak: Optional[str] = None,
    limit: int = 20,
) -> str:
    """Lit les alertes actives non traitées dans MongoDB.

    Args:
        id_outbreak: Identifiant épidémie (optionnel).
        limit: Nombre max d'alertes.
    """
    alertes = get_alertes_actives(id_outbreak)[:limit]
    return json.dumps(alertes, default=str, ensure_ascii=False)


def mongodb_aggregate_outbreak_stats(id_outbreak: Optional[str] = None) -> str:
    """Agrège les statistiques épidémie (patients, alertes, stocks critiques)."""
    stats = get_dashboard_stats(id_outbreak)
    return json.dumps(stats, default=str, ensure_ascii=False)


def mongodb_find_patients(
    id_outbreak: Optional[str] = None,
    statut: Optional[str] = None,
    limit: int = 25,
) -> str:
    """Recherche des patients dans la collection patients.

    Args:
        id_outbreak: Filtrer par épidémie.
        statut: Filtrer par statut (ex: suspect, confirmé).
        limit: Nombre max de résultats.
    """
    db = get_database()
    query: dict = {}
    if id_outbreak:
        query["id_outbreak"] = id_outbreak
    if statut:
        query["statut"] = statut
    patients = list(
        db.patients.find(query, {"_id": 0}).limit(limit),
    )
    return json.dumps(patients, default=str, ensure_ascii=False)


def mongodb_write_audit_entry(
    agent_name: str,
    action: str,
    details: str,
    id_outbreak: Optional[str] = None,
) -> str:
    """Enregistre une décision agent dans agent_decisions (audit épidémie).

    Args:
        agent_name: Nom de l'agent (ex: StockAlertBot).
        action: Action réalisée ou proposée.
        details: Contexte / justification.
        id_outbreak: Épidémie concernée (optionnel).
    """
    from config.observability import log_agent_decision

    oid = id_outbreak or (get_active_outbreak() or {}).get("id_outbreak")
    log_agent_decision(
        agent_name,
        action,
        id_outbreak=oid,
        metadata={"details": details, "source": "adk_tool"},
    )
    return json.dumps({"ok": True, "agent": agent_name, "action": action})


def get_native_mongodb_tools() -> list:
    """Outils fonction ADK exposés à Gemini."""
    return [
        mongodb_find_stocks,
        mongodb_find_alertes,
        mongodb_aggregate_outbreak_stats,
        mongodb_find_patients,
        mongodb_write_audit_entry,
    ]
