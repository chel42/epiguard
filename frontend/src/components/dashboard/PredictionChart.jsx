import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getOutbreakProjections } from '../../services/api'
import { useOutbreak } from '../../context/OutbreakContext'
import { computeLocalProjection } from '../../utils/projectionFallback'

const chartTooltipStyle = {
  backgroundColor: '#1f2a3c',
  border: '1px solid var(--color-border)',
  borderRadius: '4px',
  fontSize: 12,
  color: 'var(--color-on-surface)',
  fontFamily: 'JetBrains Mono, monospace',
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  const natural = row.propagationNaturelle
  const avec = row.avecIntervention

  return (
    <div style={chartTooltipStyle} className="p-3 space-y-1">
      <p className="font-bold">Jour {label}</p>
      <p style={{ color: 'var(--color-error)' }}>Propagation naturelle : {natural} cas estimés</p>
      <p style={{ color: 'var(--color-success)' }}>Avec EpiGuard : {avec} cas estimés</p>
      <p style={{ color: 'var(--color-primary)' }}>Vies préservées : {natural - avec}</p>
    </div>
  )
}

export default function PredictionChart({ compact = false }) {
  const { activeOutbreak, outbreakId } = useOutbreak()
  const [projection, setProjection] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!outbreakId) {
        setProjection(computeLocalProjection(activeOutbreak))
        return
      }
      try {
        const data = await getOutbreakProjections(outbreakId)
        if (!cancelled) setProjection(data)
      } catch {
        if (!cancelled) setProjection(computeLocalProjection(activeOutbreak))
      }
    }
    load()
    return () => { cancelled = true }
  }, [outbreakId, activeOutbreak])

  const chartData = projection?.series || computeLocalProjection(activeOutbreak).series
  const horizon = projection?.horizon_jours || activeOutbreak?.horizon_projection_jours || 21
  const r0 = projection?.r0 ?? activeOutbreak?.r0 ?? 2.1
  const impact = projection?.impact_estime ?? 0
  const annotations = projection?.annotations || []
  const yMax = useMemo(
    () => Math.max(...chartData.map((d) => d.propagationNaturelle), 10) + 20,
    [chartData],
  )
  const pathogene = activeOutbreak?.pathogene || 'épidémie'

  return (
    <div
      className={`bg-surface-container-low flex flex-col min-h-0 overflow-hidden ${
        compact ? 'h-full p-3' : 'p-4 lg:p-6'
      }`}
    >
      <div className={compact ? 'mb-2 shrink-0' : 'mb-3'}>
        <h4 className={`label-caps text-on-surface tracking-widest ${compact ? 'text-[10px]' : ''}`}>
          Projection {pathogene} — {horizon} jours
        </h4>
        {!compact && (
          <p className="text-xs mt-1" style={{ color: 'var(--color-muted)' }}>
            Modèle SIR — paramètres de l&apos;épidémie active
          </p>
        )}
      </div>

      <div className={`flex gap-3 shrink-0 ${compact ? 'mb-2 flex-wrap' : 'flex-wrap mb-3 gap-4'}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3 shrink-0 border-t-2 border-dashed" style={{ borderColor: 'var(--color-error)' }} />
          <span className="data-mono text-[9px] sm:text-[10px] text-on-surface-variant truncate">
            Propagation naturelle (R0={r0})
          </span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3 shrink-0 border-t-2" style={{ borderColor: 'var(--color-success)' }} />
          <span className="data-mono text-[9px] sm:text-[10px] text-on-surface-variant truncate">
            Avec intervention EpiGuard
          </span>
        </div>
      </div>

      <div className={`${compact ? 'flex-1 min-h-[120px]' : 'h-[200px] lg:h-[180px]'} w-full relative min-h-0`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 16, right: 12, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="day"
              type="number"
              domain={[0, horizon]}
              ticks={[0, Math.floor(horizon / 3), Math.floor((2 * horizon) / 3), horizon]}
              tickFormatter={(d) => (d === 0 ? 'J-0' : d === horizon ? `J+${horizon}` : `J+${d}`)}
              tick={{ fontSize: 10, fill: 'var(--color-muted)', fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              domain={[0, yMax]}
              tick={{ fontSize: 10, fill: 'var(--color-muted)', fontFamily: 'JetBrains Mono' }}
              width={36}
            />
            <Tooltip content={<CustomTooltip />} labelFormatter={(d) => d} />
            <Area
              type="monotone"
              dataKey="avecIntervention"
              stackId="band"
              stroke="none"
              fill="transparent"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="ecart"
              stackId="band"
              stroke="none"
              fill="var(--color-success)"
              fillOpacity={0.08}
              isAnimationActive={false}
            />
            {annotations.map(({ day, label, color }) => (
              <ReferenceLine
                key={`${day}-${label}`}
                x={day}
                stroke={color}
                strokeDasharray="4 4"
                strokeWidth={1}
                label={{
                  value: label,
                  position: 'top',
                  fill: color,
                  fontSize: 9,
                  fontFamily: 'JetBrains Mono',
                }}
              />
            ))}
            <Line
              type="monotone"
              dataKey="propagationNaturelle"
              stroke="var(--color-error)"
              strokeWidth={2}
              strokeDasharray="5 3"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="avecIntervention"
              stroke="var(--color-success)"
              strokeWidth={2}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>

        <p
          className="absolute pointer-events-none font-mono text-[11px] uppercase tracking-[0.15em] select-none"
          style={{
            left: '52%',
            top: '42%',
            transform: 'translate(-50%, -50%)',
            color: 'rgba(255,255,255,0.35)',
          }}
        >
          VIES PRÉSERVÉES
        </p>

        <span className="absolute top-2 right-2 panel-card px-2 py-1 data-mono text-[10px] text-on-surface-variant">
          IMPACT ESTIMÉ : {impact} CAS ÉVITÉS
        </span>
      </div>
    </div>
  )
}
