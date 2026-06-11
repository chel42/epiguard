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
import { useEpiGuard } from '../../context/EpiGuardContext'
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
      <p style={{ color: 'var(--color-error)' }}>Sans EpiGuard : {natural} cas</p>
      <p style={{ color: 'var(--color-success)' }}>Avec EpiGuard : {avec} cas</p>
      <p style={{ color: 'var(--color-primary)' }}>Écart : {natural - avec} cas évités</p>
    </div>
  )
}

export default function PredictionChart({ compact = false }) {
  const { activeOutbreak, outbreakId } = useOutbreak()
  const { dashboard } = useEpiGuard()
  const [projection, setProjection] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!outbreakId) {
        setProjection(computeLocalProjection(activeOutbreak, dashboard || {}))
        return
      }
      try {
        const data = await getOutbreakProjections(outbreakId)
        if (!cancelled) setProjection(data)
      } catch {
        if (!cancelled) setProjection(computeLocalProjection(activeOutbreak, dashboard || {}))
      }
    }
    load()
    return () => { cancelled = true }
  }, [outbreakId, activeOutbreak, dashboard])

  const chartData = projection?.series || computeLocalProjection(activeOutbreak, dashboard || {}).series
  const horizon = projection?.horizon_jours || activeOutbreak?.horizon_projection_jours || 21
  const r0 = projection?.r0 ?? activeOutbreak?.r0 ?? 2.1
  const casBase = projection?.cas_actuels_db ?? dashboard?.patients_actifs ?? 0
  const sansEpi = projection?.cas_fin_sans_intervention ?? chartData[chartData.length - 1]?.propagationNaturelle
  const avecEpi = projection?.cas_fin_avec_epiguard ?? chartData[chartData.length - 1]?.avecIntervention
  const impact = projection?.impact_estime ?? Math.max(0, sansEpi - avecEpi)
  const annotations = projection?.annotations || []
  const yMax = useMemo(
    () => Math.max(...chartData.map((d) => d.propagationNaturelle), casBase, 5) + 8,
    [chartData, casBase],
  )
  const pathogene = activeOutbreak?.pathogene || 'épidémie'
  const sourceLabel = projection?.source === 'database' ? 'données terrain' : 'estimation'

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
            Basé sur {casBase} cas actifs ({sourceLabel}) · R₀={r0}
          </p>
        )}
      </div>

      <div className={`flex gap-3 shrink-0 ${compact ? 'mb-2 flex-wrap' : 'flex-wrap mb-2 gap-4'}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3 shrink-0 border-t-2 border-dashed" style={{ borderColor: 'var(--color-error)' }} />
          <span className="data-mono text-[9px] sm:text-[10px] text-on-surface-variant truncate">
            Sans intervention
          </span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3 shrink-0 border-t-2" style={{ borderColor: 'var(--color-success)' }} />
          <span className="data-mono text-[9px] sm:text-[10px] text-on-surface-variant truncate">
            Avec EpiGuard (triage + contacts)
          </span>
        </div>
      </div>

      <div className={`${compact ? 'flex-1 min-h-[100px]' : 'h-[160px] lg:h-[150px]'} w-full min-h-0`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="day"
              type="number"
              domain={[0, horizon]}
              ticks={[0, Math.floor(horizon / 2), horizon]}
              tickFormatter={(d) => (d === 0 ? 'J0' : `J+${d}`)}
              tick={{ fontSize: 9, fill: 'var(--color-muted)', fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              domain={[0, yMax]}
              tick={{ fontSize: 9, fill: 'var(--color-muted)', fontFamily: 'JetBrains Mono' }}
              width={32}
            />
            <Tooltip content={<CustomTooltip />} labelFormatter={(d) => d} />
            <Area
              type="monotone"
              dataKey="ecart"
              stackId="band"
              stroke="none"
              fill="var(--color-success)"
              fillOpacity={0.12}
              isAnimationActive={false}
            />
            {annotations.map(({ day, label, color }) => (
              <ReferenceLine
                key={`${day}-${label}`}
                x={day}
                stroke={color}
                strokeDasharray="3 3"
                strokeWidth={1}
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
      </div>

      <div className="projection-impact-panel mt-2">
        <div>
          <p className="data-mono text-[9px] uppercase" style={{ color: 'var(--color-muted)' }}>
            Sans EpiGuard (J+{horizon})
          </p>
          <p className="font-mono text-sm font-bold" style={{ color: 'var(--color-error)' }}>
            {sansEpi} cas
          </p>
        </div>
        <div>
          <p className="data-mono text-[9px] uppercase" style={{ color: 'var(--color-muted)' }}>
            Avec EpiGuard
          </p>
          <p className="font-mono text-sm font-bold" style={{ color: 'var(--color-success)' }}>
            {avecEpi} cas
          </p>
        </div>
        <div>
          <p className="data-mono text-[9px] uppercase" style={{ color: 'var(--color-muted)' }}>
            Impact estimé
          </p>
          <p className="font-mono text-sm font-bold text-on-surface">
            {impact} cas évités
          </p>
        </div>
      </div>
    </div>
  )
}
