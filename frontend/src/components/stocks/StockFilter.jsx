const CATEGORIES = ['Tous', 'EPI', 'VACCIN', 'HYGIENE']

export default function StockFilter({ active, onChange }) {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-thin px-4 pb-2">
      {CATEGORIES.map((cat) => {
        const isActive = active === cat || (!active && cat === 'Tous')
        return (
          <button
            key={cat}
            type="button"
            onClick={() => onChange(cat === 'Tous' ? null : cat)}
            className={`chip-filter ${isActive ? 'chip-filter-active' : 'chip-filter-inactive'}`}
          >
            {cat}
          </button>
        )
      })}
    </div>
  )
}
