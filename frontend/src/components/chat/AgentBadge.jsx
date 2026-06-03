import { getAgentStyle } from '../../utils/agentColors'

export default function AgentBadge({ agent }) {
  const style = getAgentStyle(agent)
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-tactical label-caps text-[10px] border ${style.bg} ${style.text} ${style.border}`}
    >
      <span>{style.icon}</span>
      {agent}
    </span>
  )
}
