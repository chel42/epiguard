import { motion } from 'framer-motion'
import AgentBadge from './AgentBadge'
import { useRelativeTime } from '../../hooks/useRelativeTime'

function formatContent(text) {
  if (!text) return ''
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>')
}

export default function ChatBubble({ message }) {
  const isUser = message.role === 'user'
  const timeLabel = useRelativeTime(message.timestamp)

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="chat-message chat-message--user"
      >
        <div className="chat-bubble chat-bubble--user">
          <span className="chat-bubble-text">{message.content}</span>
        </div>
        {timeLabel && (
          <time className="chat-message-time" dateTime={message.timestamp}>
            {timeLabel}
          </time>
        )}
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="chat-message chat-message--agent"
    >
      <div className="chat-bubble chat-bubble--agent">
        <AgentBadge agent={message.agent || 'EpiGuard'} compact />
        <div
          className="chat-bubble-text whitespace-pre-wrap"
          dangerouslySetInnerHTML={{ __html: formatContent(message.content) }}
        />
      </div>
      {timeLabel && (
        <time className="chat-message-time" dateTime={message.timestamp}>
          {timeLabel}
        </time>
      )}
    </motion.div>
  )
}

export function TypingIndicator() {
  return (
    <div className="chat-message chat-message--agent">
      <div className="chat-bubble chat-bubble--typing flex gap-1 w-fit">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-1.5 h-1.5 bg-primary rounded-full"
            animate={{ y: [0, -3, 0] }}
            transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.15 }}
          />
        ))}
      </div>
    </div>
  )
}
