import { useState } from 'react'
import { Lightbulb, ChevronDown, ChevronUp } from 'lucide-react'

export const QUICK_CHIPS = [
  { label: 'Patient suspect', message: "J'ai un patient suspect à trier", icon: '🩺' },
  { label: 'Stocks EPI', message: "Quel est l'état des stocks EPI ?", icon: '📦' },
  { label: 'Rapport OMS', message: 'Génère le rapport épidémique du jour', icon: '📊' },
  { label: 'Contacts actifs', message: 'Liste tous les contacts en surveillance', icon: '🗺️' },
  { label: 'Cas confirmés', message: "Combien de cas confirmés aujourd'hui ?", icon: '📋' },
  { label: 'Alerte isolement', message: "Y a-t-il des alertes d'isolement actives ?", icon: '⚠️' },
]

function ChipButton({ chip, onSelect, className = '' }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(chip.message)}
      className={`chat-suggestion-btn ${className}`}
    >
      <span className="mr-1" aria-hidden>
        {chip.icon}
      </span>
      {chip.label}
    </button>
  )
}

/** Grille affichée uniquement avant le premier message utilisateur */
export function QuickChipsEmpty({ onSelect }) {
  return (
    <div className="chat-suggestions-empty">
      <p className="label-caps text-[10px] mb-2" style={{ color: 'var(--color-muted)' }}>
        Suggestions pour démarrer
      </p>
      <div className="chat-suggestions-grid">
        {QUICK_CHIPS.map((chip) => (
          <ChipButton key={chip.label} chip={chip} onSelect={onSelect} />
        ))}
      </div>
    </div>
  )
}

/** Panneau repliable au-dessus de la zone de saisie (conversation en cours) */
export function QuickChipsDock({ onSelect, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="chat-suggestions-dock">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="chat-suggestions-dock-toggle"
        aria-expanded={open}
      >
        <Lightbulb size={14} className="text-[var(--color-primary)]" />
        <span>Suggestions rapides</span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && (
        <div className="chat-suggestions-pills">
          {QUICK_CHIPS.map((chip) => (
            <ChipButton
              key={chip.label}
              chip={chip}
              onSelect={(msg) => {
                onSelect(msg)
                setOpen(false)
              }}
              className="chat-suggestion-pill"
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function QuickChips({ onSelect }) {
  return <QuickChipsEmpty onSelect={onSelect} />
}
