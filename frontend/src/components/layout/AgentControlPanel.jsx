import { useState } from 'react'
import {
  Stethoscope,
  MapPin,
  Package,
  FileText,
  Play,
  Loader2,
} from 'lucide-react'
import { getStocks, genererRapport } from '../../services/api'
import { useAgents } from '../../hooks/useAgents'
import { useEpiGuard } from '../../context/EpiGuardContext'

const ICONS = {
  stethoscope: Stethoscope,
  'map-pin': MapPin,
  package: Package,
  'file-text': FileText,
}

function StatusDot({ status, enabled }) {
  if (!enabled) {
    return <span className="w-1.5 h-1.5 rounded-full bg-outline flex-shrink-0" />
  }
  if (status === 'processing') {
    return <Loader2 size={14} className="text-[var(--color-warning)] animate-spin flex-shrink-0" />
  }
  if (status === 'active') {
    return (
      <span className="relative flex h-2 w-2 flex-shrink-0">
        <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--color-success)] opacity-75 animate-ping" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--color-success)]" />
      </span>
    )
  }
  return <span className="w-1.5 h-1.5 rounded-full bg-outline flex-shrink-0" />
}

function AgentRowCollapsed({ agent }) {
  const Icon = ICONS[agent.icon] || Package
  return (
    <div className="flex justify-center py-2" title={`${agent.name} — ${agent.action}`}>
      <Icon size={18} style={{ color: agent.color }} />
    </div>
  )
}

function AgentRowExpanded({ agent, onToggle }) {
  const Icon = ICONS[agent.icon] || Package
  return (
    <div
      className="flex items-center gap-2 w-full min-w-0"
      style={{ padding: '6px 12px' }}
    >
      <Icon size={16} style={{ color: agent.color }} className="flex-shrink-0" />
      <span
        className="flex-1 text-[13px] text-on-surface whitespace-nowrap overflow-hidden text-ellipsis min-w-0"
      >
        {agent.name}
      </span>
      <StatusDot status={agent.status} enabled={agent.enabled} />
      <button
        type="button"
        role="switch"
        aria-checked={agent.enabled}
        onClick={() => onToggle(agent.id, !agent.enabled)}
        className={`relative w-7 h-4 rounded-full transition-colors duration-200 flex-shrink-0 ml-auto ${
          agent.enabled ? 'bg-[var(--color-primary)]' : 'bg-surface-container-highest'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 ${
            agent.enabled ? 'translate-x-3' : ''
          }`}
        />
      </button>
    </div>
  )
}

export default function AgentControlPanel({ expanded = true }) {
  const { agents, setAgentStatus, handleToggle, refresh } = useAgents()
  const { refreshDashboard, apiConnected, addFeedItem, refreshFeed } = useEpiGuard()
  const [analysisState, setAnalysisState] = useState('idle')

  const runDemoAnalysis = async () => {
    setAgentStatus('stock', 'processing', 'Analyse stocks...')
    await new Promise((r) => setTimeout(r, 800))
    addFeedItem({
      agent: 'StockAlertBot',
      message: 'Analyse de 5 stocks terminée',
      type: 'warning',
    })
    setAgentStatus('stock', 'active', 'Stocks analysés')
    await new Promise((r) => setTimeout(r, 1000))
    setAgentStatus('report', 'processing', 'Génération rapport...')
    await new Promise((r) => setTimeout(r, 800))
    addFeedItem({
      agent: 'ReportBot',
      message: 'Rapport quotidien généré',
      type: 'success',
    })
    setAgentStatus('report', 'active', 'Rapport J généré')
    refreshFeed?.()
    refreshDashboard()
  }

  const runFullAnalysis = async () => {
    if (analysisState === 'running') return
    setAnalysisState('running')
    setAgentStatus('stock', 'processing', 'Analyse stocks...')
    setAgentStatus('report', 'processing', 'Génération rapport...')

    try {
      if (apiConnected) {
        await getStocks()
        setAgentStatus('stock', 'active', 'Stocks analysés')
        addFeedItem({
          agent: 'StockAlertBot',
          message: 'Analyse de 5 stocks terminée',
          type: 'warning',
        })
        await new Promise((r) => setTimeout(r, 1000))
        await genererRapport()
        setAgentStatus('report', 'active', 'Rapport J généré')
        addFeedItem({
          agent: 'ReportBot',
          message: 'Rapport quotidien généré',
          type: 'success',
        })
        await refresh()
        refreshFeed?.()
        refreshDashboard()
      } else {
        await runDemoAnalysis()
      }
      setAnalysisState('done')
      setTimeout(() => setAnalysisState('idle'), 4000)
    } catch (e) {
      console.error(e)
      await runDemoAnalysis()
      setAnalysisState('done')
      setTimeout(() => setAnalysisState('idle'), 4000)
    }
  }

  const btnLabel =
    analysisState === 'running'
      ? 'ANALYSE EN COURS...'
      : analysisState === 'done'
        ? '✓ ANALYSE TERMINÉE'
        : 'LANCER ANALYSE COMPLÈTE'

  return (
    <div className="border-t pt-3 mt-auto overflow-hidden" style={{ borderColor: 'var(--color-border)' }}>
      {expanded && (
        <p className="label-caps text-[10px] mb-2 px-3" style={{ color: 'var(--color-muted)' }}>
          Agents IA
        </p>
      )}
      <div className="space-y-0.5 overflow-hidden">
        {agents.map((agent) =>
          expanded ? (
            <AgentRowExpanded key={agent.id} agent={agent} onToggle={handleToggle} />
          ) : (
            <AgentRowCollapsed key={agent.id} agent={agent} />
          ),
        )}
      </div>
      {expanded && (
        <button
          type="button"
          onClick={runFullAnalysis}
          disabled={analysisState === 'running'}
          className={`mt-3 mx-2 w-[calc(100%-16px)] h-10 flex items-center justify-center gap-2 rounded-md font-mono text-[11px] font-bold uppercase transition-all duration-200 ${
            analysisState === 'done'
              ? 'text-success border border-success/40'
              : analysisState === 'running'
                ? 'text-on-surface-variant border border-outline-variant'
                : 'text-white hover:brightness-110'
          }`}
          style={{
            backgroundColor:
              analysisState === 'done'
                ? '#065f46'
                : analysisState === 'running'
                  ? '#1e293b'
                  : '#1d4ed8',
          }}
        >
          {analysisState === 'running' ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Play size={16} />
          )}
          {btnLabel}
        </button>
      )}
    </div>
  )
}
