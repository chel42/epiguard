/** Priorités canoniques des alertes EpiGuard */
export const ALERT_FILTER_PRIORITIES = ['URGENTE', 'HAUTE', 'MOYENNE', 'BASSE']

const CANONICAL = new Set(ALERT_FILTER_PRIORITIES)

/**
 * Priorité unique pour filtre + badge.
 * Ordre : message Stock → type → priorite (sans regex « CRITIQUE » trop large).
 */
export function normalizeAlertPriority(alerte) {
  if (!alerte || typeof alerte !== 'object') return 'MOYENNE'

  const msg = String(alerte.message ?? '').trim()
  const msgUpper = msg.toUpperCase()
  const type = String(alerte.type ?? '')
    .trim()
    .toLowerCase()
  const raw = String(alerte.priorite ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  // 1) Messages StockAlertBot : "Stock CRITIQUE :" / "Stock FAIBLE :"
  const stockLevel = msg.match(/^Stock\s+(CRITIQUE|FAIBLE)\s*:/i)
  if (stockLevel) {
    return stockLevel[1].toUpperCase() === 'CRITIQUE' ? 'HAUTE' : 'MOYENNE'
  }

  // 2) Ancien format seed : "Stock ... critique : ..." (sans préfixe CRITIQUE|FAIBLE)
  if (/^Stock\s+/i.test(msg)) {
    if (/\bFAIBLE\s*:/i.test(msg)) return 'MOYENNE'
    if (/\bcritique\s*:/i.test(msg)) return 'HAUTE'
  }

  // 3) Type MongoDB
  if (type === 'stock_critique') return 'HAUTE'
  if (type === 'stock_faible') return 'MOYENNE'
  if (type.includes('cas_suspect') || type.includes('symptom') || type.includes('isolement')) {
    return 'URGENTE'
  }

  // 4) Triage / contact (hors stocks)
  if (msgUpper.includes('ISOLEMENT') || msgUpper.includes('SUSPECT') || msgUpper.includes('URGENT')) {
    return 'URGENTE'
  }

  // 5) Champ priorite (uniquement si rien ci-dessus)
  if (raw === 'CRITIQUE' || raw === 'CRITICAL' || raw === 'HIGH' || raw === 'ELEVE') return 'HAUTE'
  if (raw === 'FAIBLE' || raw === 'LOW' || raw === 'MEDIUM' || raw === 'MED') return 'MOYENNE'
  if (raw === 'URGENT' || raw === 'URGENCE') return 'URGENTE'
  if (CANONICAL.has(raw)) return raw

  return 'MOYENNE'
}

/** Applique la priorité canonique sur chaque alerte (filtrage strict). */
export function withNormalizedPriority(alertes) {
  return (alertes || []).map((a) => ({
    ...a,
    priorite: normalizeAlertPriority(a),
  }))
}

export function filterAlertesByPriority(alertes, filter) {
  const normalized = withNormalizedPriority(alertes)
  if (!filter || filter === 'Toutes') return normalized
  const target = String(filter).trim().toUpperCase()
  return normalized.filter((a) => normalizeAlertPriority(a) === target)
}
