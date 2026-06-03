export const AGENT_COLORS = {
  TriageBot: {
    bg: 'bg-error-container/20',
    text: 'text-error',
    border: 'border-error/30',
    dot: 'bg-error',
    icon: '🩺',
  },
  ContactTracerBot: {
    bg: 'bg-primary-container/20',
    text: 'text-success',
    border: 'border-success/30',
    dot: 'bg-success',
    icon: '🗺️',
  },
  StockAlertBot: {
    bg: 'bg-tertiary-container/20',
    text: 'text-tertiary',
    border: 'border-tertiary/30',
    dot: 'bg-tertiary',
    icon: '📦',
  },
  ReportBot: {
    bg: 'bg-primary-container/20',
    text: 'text-primary',
    border: 'border-primary/30',
    dot: 'bg-primary',
    icon: '📊',
  },
  Orchestrateur: {
    bg: 'bg-surface-container-high',
    text: 'text-primary',
    border: 'border-primary/20',
    dot: 'bg-primary',
    icon: '🧠',
  },
  Orchestrator: {
    bg: 'bg-surface-container-high',
    text: 'text-primary',
    border: 'border-primary/20',
    dot: 'bg-primary',
    icon: '🧠',
  },
  GeneralAssistant: {
    bg: 'bg-surface-container-high',
    text: 'text-primary',
    border: 'border-primary/20',
    dot: 'bg-primary',
    icon: '🧠',
  },
  EpiGuard: {
    bg: 'bg-primary-container/20',
    text: 'text-primary',
    border: 'border-primary/30',
    dot: 'bg-primary',
    icon: '🛡️',
  },
}

export function getAgentStyle(agentName) {
  if (!agentName) return AGENT_COLORS.EpiGuard
  const key = Object.keys(AGENT_COLORS).find(
    (k) => agentName.includes(k) || k.includes(agentName),
  )
  return AGENT_COLORS[key] || AGENT_COLORS.EpiGuard
}
