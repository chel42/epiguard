import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function generateSIRData() {
  const days = []
  for (let d = 0; d <= 21; d++) {
    const sans = Math.min(100, Math.round(5 + d * d * 0.35 + (d > 10 ? (d - 10) * 3 : 0)))
    const avec = Math.min(100, Math.round(5 + d * 1.2 + d * 0.08))
    days.push({
      jour: d === 0 ? 'J-0' : d === 7 ? 'J+7' : d === 14 ? 'J+14' : d === 21 ? 'J+21' : `J+${d}`,
      sansEpiGuard: sans,
      avecEpiGuard: avec,
      viesSauvees: Math.max(0, sans - avec),
    })
  }
  return days
}

const data = generateSIRData()
const totalSaved = data.reduce((s, r) => s + r.viesSauvees, 0)

const chartTooltipStyle = {
  backgroundColor: '#1f2a3c',
  border: '1px solid #434655',
  borderRadius: '4px',
  fontSize: 12,
  color: '#d8e3fb',
}

export default function PredictionChart({ compact = false }) {
  return (
    <div className={`${compact ? 'h-full' : ''} bg-surface-container-low p-4 lg:p-6 flex flex-col`}>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
        <h4 className="label-caps text-on-surface tracking-widest">
          Projection épidémique — 21 jours
        </h4>
        <div className="flex gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-dashed border-error" />
            <span className="data-mono text-[10px] text-on-surface-variant">Sans EpiGuard</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-success" />
            <span className="data-mono text-[10px] text-on-surface-variant">Avec EpiGuard</span>
          </div>
        </div>
      </div>

      <div className={`${compact ? 'flex-1 min-h-[140px]' : 'h-[180px] lg:h-[160px]'} w-full relative`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="savedDark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#434655" vertical={false} />
            <XAxis
              dataKey="jour"
              tick={{ fontSize: 10, fill: '#8d90a0', fontFamily: 'JetBrains Mono' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#8d90a0', fontFamily: 'JetBrains Mono' }}
              width={32}
            />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Area
              type="monotone"
              dataKey="viesSauvees"
              stroke="none"
              fill="url(#savedDark)"
              name="Zone d'impact"
            />
            <Line
              type="monotone"
              dataKey="sansEpiGuard"
              stroke="#ffb4ab"
              strokeWidth={2}
              strokeDasharray="8 6"
              dot={false}
              name="Sans EpiGuard"
            />
            <Line
              type="monotone"
              dataKey="avecEpiGuard"
              stroke="#22c55e"
              strokeWidth={2}
              dot={false}
              name="Avec EpiGuard"
            />
          </AreaChart>
        </ResponsiveContainer>
        <div className="absolute top-1/2 right-2 lg:right-8 translate-y-2 hidden sm:block">
          <span className="panel-card px-3 py-1 data-mono text-[10px] text-on-surface-variant uppercase">
            Impact estimé : {(totalSaved * 42).toLocaleString('fr-FR')} vies
          </span>
        </div>
      </div>
    </div>
  )
}
