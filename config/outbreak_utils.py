"""Utilitaires épidémie : projections SIR simplifiées."""
from __future__ import annotations

import math


def compute_sir_projection(
    cas_initiaux: int,
    r0: float,
    r0_intervention: float,
    horizon_jours: int = 21,
) -> dict:
    """Projection exponentielle simplifiée (naturelle vs avec intervention EpiGuard)."""
    cas_initiaux = max(1, int(cas_initiaux))
    horizon = max(1, int(horizon_jours))

    def _series(r_eff: float) -> list[dict]:
        out = []
        cas = float(cas_initiaux)
        for day in range(horizon + 1):
            out.append({"day": day, "cas": max(1, round(cas))})
            if day < horizon:
                growth = 1 + (r_eff - 1) * 0.35
                cas *= max(1.0, growth)
        return out

    naturelle = _series(r0)
    intervention = _series(r0_intervention)
    impact = naturelle[-1]["cas"] - intervention[-1]["cas"]

    merged = []
    for i in range(horizon + 1):
        merged.append({
            "day": i,
            "jour": "J-0" if i == 0 else (f"J+{horizon}" if i == horizon else f"J+{i}"),
            "propagationNaturelle": naturelle[i]["cas"],
            "avecIntervention": intervention[i]["cas"],
            "ecart": max(0, naturelle[i]["cas"] - intervention[i]["cas"]),
        })

    return {
        "r0": r0,
        "r0_intervention": r0_intervention,
        "horizon_jours": horizon,
        "cas_initiaux": cas_initiaux,
        "impact_estime": max(0, impact),
        "series": merged,
        "annotations": [
            {"day": 3, "label": "Triage actif", "color": "#f59e0b"},
            {"day": 7, "label": "Contacts tracés", "color": "#3b82f6"},
            {"day": min(14, horizon), "label": "Intervention EpiGuard", "color": "#10b981"},
        ],
    }
