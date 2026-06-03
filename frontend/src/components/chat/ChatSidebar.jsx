import { MessageSquare, Plus, Trash2, X } from 'lucide-react'
import { useRelativeTime } from '../../hooks/useRelativeTime'

function HistoryMeta({ updatedAt, hasMessages }) {
  const label = useRelativeTime(updatedAt)
  if (!hasMessages) return <>Pas encore de messages</>
  return <>{label || 'Récent'}</>
}

export default function ChatSidebar({
  conversations,
  activeId,
  onNewChat,
  onSelect,
  onDelete,
  onClose,
  open = true,
}) {
  return (
    <>
      <aside
        className={`chat-sidebar ${open ? 'chat-sidebar--open' : ''}`}
        aria-label="Historique des conversations"
      >
        <div className="chat-sidebar-header">
          <button type="button" onClick={onNewChat} className="chat-new-btn">
            <Plus size={18} strokeWidth={2.5} />
            <span>Nouvelle conversation</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="chat-sidebar-close lg:hidden"
            aria-label="Fermer"
          >
            <X size={20} />
          </button>
        </div>

        <p className="chat-sidebar-label label-caps">Historique</p>

        <ul className="chat-sidebar-list scrollbar-thin">
          {conversations.length === 0 ? (
            <li className="chat-sidebar-empty">Aucune conversation</li>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeId
              const hasMessages = conv.messages.some((m) => m.role === 'user')
              return (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(conv.id)
                      onClose?.()
                    }}
                    className={`chat-history-item ${isActive ? 'chat-history-item--active' : ''}`}
                  >
                    <MessageSquare size={16} className="shrink-0 opacity-70" />
                    <span className="chat-history-item-text">
                      <span className="chat-history-title">{conv.title}</span>
                      <span className="chat-history-meta">
                        <HistoryMeta updatedAt={conv.updatedAt} hasMessages={hasMessages} />
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(conv.id)
                    }}
                    className="chat-history-delete"
                    aria-label={`Supprimer ${conv.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </aside>
    </>
  )
}
