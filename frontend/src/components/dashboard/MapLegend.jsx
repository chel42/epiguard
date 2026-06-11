export default function MapLegend({ className = '' }) {
  return (
    <aside
      className={`epimap-legend flex flex-col justify-center gap-3 shrink-0 ${className}`}
      aria-label="Légende carte tactique"
    >
      <p className="label-caps text-on-surface-variant text-[10px] tracking-widest">
        Légende
      </p>
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: '#ffb4ab' }} />
          <span className="data-mono text-[11px] text-on-surface leading-tight">
            Cas confirmé / suspect
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: '#ffb95f' }} />
          <span className="data-mono text-[11px] text-on-surface leading-tight">
            Contact surveillé
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className="w-3 h-3 rounded-full shrink-0 border"
            style={{ borderColor: '#ffb4ab', backgroundColor: 'rgba(255,180,171,0.15)' }}
          />
          <span className="data-mono text-[11px] text-on-surface-variant leading-tight">
            Zone d&apos;exposition (500 m)
          </span>
        </div>
      </div>
    </aside>
  )
}
