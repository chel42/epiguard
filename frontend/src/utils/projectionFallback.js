/** Projection locale (fallback hors-ligne) — miroir simplifié du backend. */
export function computeLocalProjection(outbreak = {}) {
  const casInitiaux = outbreak.cas_initiaux || 3
  const r0 = outbreak.r0 || 2.1
  const r0i = outbreak.r0_intervention || 0.8
  const horizon = outbreak.horizon_projection_jours || 21

  function series(rEff) {
    const out = []
    let cas = casInitiaux
    for (let day = 0; day <= horizon; day++) {
      out.push({ day, cas: Math.max(1, Math.round(cas)) })
      if (day < horizon) {
        cas *= Math.max(1, 1 + (rEff - 1) * 0.35)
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

  const impact = naturelle[horizon].cas - intervention[horizon].cas

  return {
    r0,
    r0_intervention: r0i,
    horizon_jours: horizon,
    impact_estime: Math.max(0, impact),
    series: merged,
    annotations: [
      { day: 3, label: 'Triage actif', color: '#f59e0b' },
      { day: 7, label: 'Contacts tracés', color: '#3b82f6' },
      { day: Math.min(14, horizon), label: 'Intervention', color: '#22c55e' },
    ],
  }
}
