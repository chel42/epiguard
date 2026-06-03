import { motion } from 'framer-motion'
import AgentBadge from './AgentBadge'
import { formatRelativeTime } from '../../utils/format'

function formatContent(text) {
  if (!text) return ''
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>')
}

export default function ChatBubble({ message }) {
  const isUser = message.role === 'user'

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="flex justify-end"
      >
        <div className="max-w-[88%] bg-primary-container text-on-primary-container rounded-panel rounded-br-sm px-4 py-3 text-sm leading-relaxed border border-primary/30">
          {message.content}
          <p className="data-mono text-[10px] text-on-primary-container/70 mt-1 text-right">
            {formatRelativeTime(message.timestamp)}
          </p>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex justify-start"
    >
      <div className="max-w-[88%] panel-card rounded-panel rounded-bl-sm px-4 py-3 text-sm">
        <AgentBadge agent={message.agent || 'EpiGuard'} />
        <div
          className="mt-2 text-on-surface leading-relaxed whitespace-pre-wrap"
          dangerouslySetInnerHTML={{ __html: formatContent(message.content) }}
        />
        <p className="data-mono text-[10px] text-on-surface-variant mt-2 text-right">
          {formatRelativeTime(message.timestamp)}
        </p>
      </div>
    </motion.div>
  )
}

export function TypingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="panel-card rounded-panel px-4 py-3 flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-2 h-2 bg-primary rounded-full"
            animate={{ y: [0, -4, 0] }}
            transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.15 }}
          />
        ))}
      </div>
    </div>
  )
}
