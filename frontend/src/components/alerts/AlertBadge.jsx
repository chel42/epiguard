const styles = {
  URGENTE: 'bg-secondary-container text-white border border-error',
  HAUTE: 'bg-error-container text-error border border-error/50',
  MOYENNE: 'bg-tertiary-container/40 text-tertiary border border-tertiary/50',
  BASSE: 'bg-surface-container-high text-on-surface-variant border border-outline-variant',
}

export default function AlertBadge({ priorite }) {
  const p = (priorite || 'MOYENNE').toUpperCase()
  return (
    <span
      className={`flex-shrink-0 px-2.5 py-1 rounded-tactical label-caps text-[10px] ${styles[p] || styles.MOYENNE}`}
    >
      {p}
    </span>
  )
}
