import { Stethoscope, Search, Package, FileText, Brain } from 'lucide-react'
import { useEpiGuard } from '../../context/EpiGuardContext'
import { useRelativeTime } from '../../hooks/useRelativeTime'

const agentIcons = {
  TriageBot: Stethoscope,
  ContactTracerBot: Search,
  StockAlertBot: Package,
  ReportBot: FileText,
  Orchestrator: Brain,
}

function FeedItemTime({ item }) {
  const label = useRelativeTime(item.timestampAt)
  const display = label || item.timestamp || ''
  return (
    <span className="text-[11px] italic flex-shrink-0" style={{ color: 'var(--color-muted)' }}>
      {display}
    </span>
  )
}

export default function AgentFeed({ className = '' }) {
  const { feedItems, feedHasActivity } = useEpiGuard()
  const isLive = feedHasActivity && feedItems.length > 0

  return (
    <div className={`flex flex-col h-full min-h-0 ${className}`}>
      <div
        className="px-4 py-3 mx-2 mt-2 rounded-tactical border-b-0 border flex items-center justify-between flex-shrink-0"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'rgba(15,22,41,0.6)' }}
      >
        <h3 className="label-caps text-primary tracking-widest text-[11px]">Agent Activity</h3>
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              isLive ? 'bg-success sonar-effect text-success' : 'bg-outline'
            }`}
          />
          <span
            className="data-mono text-[10px] uppercase"
            style={{ color: isLive ? 'var(--color-success)' : 'var(--color-muted)' }}
          >
            {isLive ? 'En direct' : 'En attente'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin min-h-0 px-2 pb-2">
        {feedItems.map((item) => {
          const IconComp = agentIcons[item.agent] || Brain
          return (
            <div
              key={item.id}
              className={`flex items-start gap-2 px-3 py-2 border-b border-l-2 hover:bg-surface-container-high/50 transition-colors duration-200 ${item.borderClass || 'border-l-[var(--color-primary)]'}`}
              style={{ borderBottomColor: 'var(--color-border)' }}
            >
              <IconComp size={16} className="flex-shrink-0 mt-0.5 text-on-surface-variant" />
              <div className="flex-1 min-w-0">
                <p className="text-xs leading-snug">
                  <span className="font-semibold text-on-surface">{item.agent}</span>
                  <span className="text-on-surface-variant"> · </span>
                  <span className="text-on-surface-variant">{item.action}</span>
                </p>
              </div>
              <FeedItemTime item={item} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
