"""Utilitaires épidémie : projections basées sur données réelles."""
from __future__ import annotations


def compute_sir_projection(
    cas_initiaux: int,
    r0: float,
    r0_intervention: float,
    horizon_jours: int = 21,
    *,
    cas_actuels_db: int | None = None,
    contacts_suivis: int = 0,
) -> dict:
    """Projection épidémique amortie — ancrée sur les cas réels en base."""
    base = max(1, int(cas_actuels_db if cas_actuels_db is not None else cas_initiaux))
    horizon = max(1, int(horizon_jours))

    # Capacité locale (population à risque estimée autour du foyer)
    population_risque = max(base * 40, 80)

    def _daily_factor(r_eff: float) -> float:
        spread = max(0.0, r_eff - 1.0)
        containment = min(0.35, contacts_suivis * 0.04)
        return 1.0 + (spread * 0.09) - containment

    def _series(r_eff: float) -> list[dict]:
        out = []
        cas = float(base)
        for day in range(horizon + 1):
            out.append({"day": day, "cas": max(1, round(cas))})
            if day < horizon:
                factor = _daily_factor(r_eff)
                cas = cas * factor
                # Frein logistique : saturation progressive
                cas = min(cas, population_risque * (0.15 + day / horizon * 0.55))
        return out

    naturelle = _series(r0)
    intervention = _series(r0_intervention)
    impact = naturelle[-1]["cas"] - intervention[-1]["cas"]

    merged = []
    for i in range(horizon + 1):
        nat = naturelle[i]["cas"]
        inter = intervention[i]["cas"]
        merged.append({
            "day": i,
            "jour": "J-0" if i == 0 else (f"J+{horizon}" if i == horizon else f"J+{i}"),
            "propagationNaturelle": nat,
            "avecIntervention": inter,
            "ecart": max(0, nat - inter),
        })

    return {
        "r0": r0,
        "r0_intervention": r0_intervention,
        "horizon_jours": horizon,
        "cas_initiaux": base,
        "cas_actuels_db": base,
        "contacts_suivis": contacts_suivis,
        "source": "database" if cas_actuels_db is not None else "config",
        "impact_estime": max(0, impact),
        "cas_fin_sans_intervention": naturelle[-1]["cas"],
        "cas_fin_avec_epiguard": intervention[-1]["cas"],
        "series": merged,
        "annotations": [
            {"day": 3, "label": "Triage", "color": "#f59e0b"},
            {"day": 7, "label": "Contacts", "color": "#3b82f6"},
            {"day": min(14, horizon), "label": "EpiGuard", "color": "#10b981"},
        ],
    }
