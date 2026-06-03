import { getAgentStyle } from '../../utils/agentColors'

export default function AgentBadge({ agent, compact = false }) {
  const style = getAgentStyle(agent)
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-tactical label-caps border ${style.bg} ${style.text} ${style.border} ${
        compact ? 'px-1 py-0 text-[8px] gap-0.5 leading-none' : 'px-2 py-0.5 text-[10px] gap-1'
      }`}
    >
      <span>{style.icon}</span>
      {agent}
    </span>
  )
}
