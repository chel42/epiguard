"""Normalisation des priorités d'alerte (filtrage API cohérent)."""

import re

CANONICAL = frozenset({"URGENTE", "HAUTE", "MOYENNE", "BASSE"})

_STOCK_LEVEL = re.compile(r"^Stock\s+(CRITIQUE|FAIBLE)\s*:", re.I)
_STOCK_PREFIX = re.compile(r"^Stock\s+", re.I)


def normalize_priorite_alerte(alerte: dict) -> str:
    """Retourne URGENTE | HAUTE | MOYENNE | BASSE."""
    msg = (alerte.get("message") or "").strip()
    typ = (alerte.get("type") or "").strip().lower()
    raw = (alerte.get("priorite") or "").strip().upper()

    m = _STOCK_LEVEL.match(msg)
    if m:
        return "HAUTE" if m.group(1).upper() == "CRITIQUE" else "MOYENNE"

    if _STOCK_PREFIX.match(msg):
        if re.search(r"\bFAIBLE\s*:", msg, re.I):
            return "MOYENNE"
        if re.search(r"\bcritique\s*:", msg, re.I):
            return "HAUTE"

    if typ == "stock_critique":
        return "HAUTE"
    if typ == "stock_faible":
        return "MOYENNE"
    if any(k in typ for k in ("cas_suspect", "symptom", "isolement")):
        return "URGENTE"

    msg_upper = msg.upper()
    if any(k in msg_upper for k in ("ISOLEMENT", "SUSPECT", "URGENT")):
        return "URGENTE"

    if raw in ("CRITIQUE", "CRITICAL", "HIGH", "ELEVE", "ÉLEVÉ"):
        return "HAUTE"
    if raw in ("FAIBLE", "LOW", "MEDIUM", "MED"):
        return "MOYENNE"
    if raw in ("URGENT", "URGENCE"):
        return "URGENTE"
    if raw in CANONICAL:
        return raw

    return "MOYENNE"
