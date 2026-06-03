import { motion, AnimatePresence } from 'framer-motion'
import { Stethoscope, Search, Package, FileText, Brain } from 'lucide-react'
import { useAgentFeed } from '../../hooks/useAgentFeed'
import { getAgentStyle } from '../../utils/agentColors'

const agentIcons = {
  TriageBot: Stethoscope,
  ContactTracerBot: Search,
  StockAlertBot: Package,
  ReportBot: FileText,
  Orchestrator: Brain,
}

const typeBorder = {
  alert: 'border-error/40',
  warning: 'border-tertiary/40',
  success: 'border-success/40',
  info: 'border-primary/40',
}

export default function AgentFeed({ className = '' }) {
  const { feedItems, isLive } = useAgentFeed()

  return (
    <div className={`flex flex-col h-full min-h-[280px] glass-panel ${className}`}>
      <div className="px-4 lg:px-6 py-4 border-b border-outline-variant flex items-center justify-between">
        <h3 className="label-caps text-primary tracking-widest">Agent Activity</h3>
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${isLive ? 'bg-success sonar-effect text-success' : 'bg-outline'}`}
          />
          <span className="data-mono text-xs text-success uppercase">
            {isLive ? 'Live feed' : 'Pause'}
          </span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 lg:p-6 space-y-3 max-h-[400px] lg:max-h-none">
        <AnimatePresence initial={false}>
          {feedItems.length === 0 ? (
            <p className="text-sm text-on-surface-variant text-center py-8 font-sans">
              Aucune activité récente
            </p>
          ) : (
            feedItems.map((item) => {
              const style = getAgentStyle(item.agent)
              const IconComp = agentIcons[item.agent] || Brain
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex gap-4 p-4 panel-card-low group hover:border-primary/50 transition-colors border ${typeBorder[item.type] || typeBorder.info}`}
                >
                  <div
                    className={`w-12 h-12 flex-shrink-0 flex items-center justify-center border ${style.bg} ${style.border}`}
                  >
                    <IconComp size={22} className={style.text} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-1 gap-2">
                      <span className={`label-caps text-[10px] ${style.text}`}>
                        {item.agent?.toUpperCase?.() || item.agent}
                      </span>
                      <span className="data-mono text-[10px] text-on-surface-variant flex-shrink-0">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-sm text-on-surface leading-snug">{item.action}</p>
                  </div>
                </motion.div>
              )
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
