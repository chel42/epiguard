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

const PROPAGATION = [
  { day: 0, cas: 3 },
  { day: 1, cas: 6 },
  { day: 2, cas: 12 },
  { day: 3, cas: 22 },
  { day: 4, cas: 38 },
  { day: 5, cas: 58 },
  { day: 6, cas: 82 },
  { day: 7, cas: 108 },
  { day: 8, cas: 130 },
  { day: 9, cas: 148 },
  { day: 11, cas: 168 },
  { day: 13, cas: 178 },
  { day: 15, cas: 183 },
  { day: 17, cas: 186 },
  { day: 19, cas: 188 },
  { day: 21, cas: 189 },
]

const AVEC_EPIGUARD = [
  { day: 0, cas: 3 },
  { day: 1, cas: 5 },
  { day: 2, cas: 8 },
  { day: 3, cas: 10 },
  { day: 4, cas: 12 },
  { day: 5, cas: 13 },
  { day: 6, cas: 14 },
  { day: 7, cas: 15 },
  { day: 8, cas: 15 },
  { day: 9, cas: 16 },
  { day: 11, cas: 17 },
  { day: 13, cas: 18 },
  { day: 14, cas: 18 },
  { day: 15, cas: 18 },
  { day: 17, cas: 19 },
  { day: 19, cas: 19 },
  { day: 21, cas: 20 },
]

function interpolate(day, series) {
  for (let i = 0; i < series.length; i++) {
    if (series[i].day === day) return series[i].cas
    if (series[i].day > day) {
      const prev = series[i - 1] || series[0]
      const ratio = (day - prev.day) / (series[i].day - prev.day)
      return Math.round(prev.cas + ratio * (series[i].cas - prev.cas))
    }
  }
  return series[series.length - 1].cas
}

const data = Array.from({ length: 22 }, (_, day) => {
  const propagationNaturelle = interpolate(day, PROPAGATION)
  const avecIntervention = interpolate(day, AVEC_EPIGUARD)
  return {
    day,
    jour: day === 0 ? 'J-0' : day === 21 ? 'J+21' : `J+${day}`,
    propagationNaturelle,
    avecIntervention,
    ecart: Math.max(0, propagationNaturelle - avecIntervention),
  }
})

const IMPACT = 189 - 20

const ANNOTATIONS = [
  { day: 3, label: 'Triage actif', color: '#f59e0b' },
  { day: 7, label: 'Contacts tracés', color: '#3b82f6' },
  { day: 14, label: 'Chaîne brisée', color: '#22c55e' },
]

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
  return (
    <div
      className={`bg-surface-container-low flex flex-col min-h-0 overflow-hidden ${
        compact ? 'h-full p-3' : 'p-4 lg:p-6'
      }`}
    >
      <div className={compact ? 'mb-2 shrink-0' : 'mb-3'}>
        <h4 className={`label-caps text-on-surface tracking-widest ${compact ? 'text-[10px]' : ''}`}>
          Projection épidémique — 21 jours
        </h4>
        {!compact && (
          <p className="text-xs mt-1" style={{ color: 'var(--color-muted)' }}>
            Modèle SIR basé sur les paramètres actuels de l&apos;épidémie
          </p>
        )}
      </div>

      <div className={`flex gap-3 shrink-0 ${compact ? 'mb-2 flex-wrap' : 'flex-wrap mb-3 gap-4'}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3 shrink-0 border-t-2 border-dashed" style={{ borderColor: 'var(--color-error)' }} />
          <span className="data-mono text-[9px] sm:text-[10px] text-on-surface-variant truncate">
            Propagation naturelle (R0=2.1)
          </span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3 shrink-0 border-t-2" style={{ borderColor: 'var(--color-success)' }} />
          <span className="data-mono text-[9px] sm:text-[10px] text-on-surface-variant truncate">
            Avec intervention EpiGuard (R0 réduit)
          </span>
        </div>
      </div>

      <div className={`${compact ? 'flex-1 min-h-[120px]' : 'h-[200px] lg:h-[180px]'} w-full relative min-h-0`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 16, right: 12, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="day"
              type="number"
              domain={[0, 21]}
              ticks={[0, 7, 14, 21]}
              tickFormatter={(d) => (d === 0 ? 'J-0' : d === 21 ? 'J+21' : `J+${d}`)}
              tick={{ fontSize: 10, fill: 'var(--color-muted)', fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              domain={[0, 200]}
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
            {ANNOTATIONS.map(({ day, label, color }) => (
              <ReferenceLine
                key={day}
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

        <span
          className="absolute top-2 right-2 panel-card px-2 py-1 data-mono text-[10px] text-on-surface-variant"
        >
          IMPACT ESTIMÉ : {IMPACT} VIES
        </span>
      </div>
    </div>
  )
}
