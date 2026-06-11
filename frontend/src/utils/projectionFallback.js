/** Projection locale (fallback) — alignée sur le modèle backend amorti. */
export function computeLocalProjection(outbreak = {}, stats = {}) {
  const base = Math.max(
    1,
    stats.patients_actifs ?? outbreak.cas_initiaux ?? 3,
  )
  const contacts = stats.contacts_surveillance ?? 0
  const r0 = outbreak.r0 || 2.1
  const r0i = outbreak.r0_intervention || 0.8
  const horizon = outbreak.horizon_projection_jours || 21
  const populationRisque = Math.max(base * 40, 80)

  function dailyFactor(rEff) {
    const spread = Math.max(0, rEff - 1)
    const containment = Math.min(0.35, contacts * 0.04)
    return 1 + spread * 0.09 - containment
  }

  function series(rEff) {
    const out = []
    let cas = base
    for (let day = 0; day <= horizon; day++) {
      out.push({ day, cas: Math.max(1, Math.round(cas)) })
      if (day < horizon) {
        cas *= dailyFactor(rEff)
        cas = Math.min(cas, populationRisque * (0.15 + (day / horizon) * 0.55))
      }
    }
    return out
  }

  const naturelle = series(r0)
  const intervention = series(r0i)
  const merged = naturelle.map((n, i) => ({
    day: n.day,
    jour: n.day === 0 ? 'J-0' : n.day === horizon ? `J+${horizon}` : `J+${n.day}`,
    propagationNaturelle: n.cas,
    avecIntervention: intervention[i].cas,
    ecart: Math.max(0, n.cas - intervention[i].cas),
  }))

  return {
    r0,
    r0_intervention: r0i,
    horizon_jours: horizon,
    cas_initiaux: base,
    cas_actuels_db: base,
    cas_fin_sans_intervention: naturelle[horizon].cas,
    cas_fin_avec_epiguard: intervention[horizon].cas,
    impact_estime: Math.max(0, naturelle[horizon].cas - intervention[horizon].cas),
    source: 'fallback',
    series: merged,
    annotations: [
      { day: 3, label: 'Triage', color: '#f59e0b' },
      { day: 7, label: 'Contacts', color: '#3b82f6' },
      { day: Math.min(14, horizon), label: 'EpiGuard', color: '#10b981' },
    ],
  }
}
