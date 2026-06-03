export const QUICK_CHIPS = [
  { label: 'Patient suspect', message: "J'ai un patient suspect à trier" },
  { label: 'Stocks EPI', message: "Quel est l'état des stocks EPI ?" },
  { label: 'Rapport OMS', message: 'Génère le rapport épidémique du jour' },
  { label: 'Contacts actifs', message: 'Liste tous les contacts en surveillance' },
  { label: 'Cas confirmés', message: "Combien de cas confirmés aujourd'hui ?" },
  { label: 'Alerte isolement', message: "Y a-t-il des alertes d'isolement actives ?" },
]

export default function QuickChips({ onSelect }) {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-thin pb-2 px-4 pt-3">
      {QUICK_CHIPS.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={() => onSelect(chip.message)}
          className="chip-filter chip-filter-inactive hover:text-primary"
        >
          {chip.label}
        </button>
      ))}
    </div>
  )
}
