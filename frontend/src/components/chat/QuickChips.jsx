export const QUICK_CHIPS = [
  { label: 'Patient suspect', message: "J'ai un patient suspect à trier", icon: '🩺' },
  { label: 'Stocks EPI', message: "Quel est l'état des stocks EPI ?", icon: '📦' },
  { label: 'Rapport OMS', message: 'Génère le rapport épidémique du jour', icon: '📊' },
  { label: 'Contacts actifs', message: 'Liste tous les contacts en surveillance', icon: '🗺️' },
  { label: 'Cas confirmés', message: "Combien de cas confirmés aujourd'hui ?", icon: '📋' },
  { label: 'Alerte isolement', message: "Y a-t-il des alertes d'isolement actives ?", icon: '⚠️' },
]

export default function QuickChips({ onSelect }) {
  return (
    <div className="chat-suggestions">
      <p className="label-caps text-[10px] mb-1" style={{ color: 'var(--color-muted)' }}>
        Suggestions rapides
      </p>
      <p className="text-xs mb-3" style={{ color: 'var(--color-on-surface-variant)' }}>
        Touchez une proposition — tout est visible sans faire défiler
      </p>
      <div className="chat-suggestions-grid">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => onSelect(chip.message)}
            className="chat-suggestion-btn"
          >
            <span className="mr-1.5" aria-hidden>
              {chip.icon}
            </span>
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  )
}
