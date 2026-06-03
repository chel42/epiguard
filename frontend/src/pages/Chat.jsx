import { useEffect, useRef, useState } from 'react'
import { Send, MessageCircle, PanelLeft, Plus } from 'lucide-react'
import { useAppLayout } from '../context/AppLayoutContext'
import { ChatSessionsProvider, useChatSessions } from '../context/ChatSessionsContext'
import { useVoice } from '../hooks/useVoice'
import ChatBubble, { TypingIndicator } from '../components/chat/ChatBubble'
import ChatSidebar from '../components/chat/ChatSidebar'
import { QuickChipsEmpty, QuickChipsDock } from '../components/chat/QuickChips'
import VoiceButton from '../components/chat/VoiceButton'

function ChatContent() {
  const {
    conversations,
    activeId,
    activeConversation,
    messages,
    sendMessage,
    isLoading,
    newChat,
    selectConversation,
    deleteConversation,
  } = useChatSessions()

  const [input, setInput] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const bottomRef = useRef(null)
  const { navDrawerOpen, closeNavDrawer } = useAppLayout()

  const hasConversation = messages.some((m) => m.role === 'user')

  const { isListening, transcript, setTranscript, startListening, stopListening, speak, isSupported } =
    useVoice()

  useEffect(() => {
    if (transcript) setInput(transcript)
  }, [transcript])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading, activeId])

  useEffect(() => {
    setSidebarOpen(false)
  }, [activeId])

  useEffect(() => {
    if (navDrawerOpen) setSidebarOpen(false)
  }, [navDrawerOpen])

  const openHistorySidebar = () => {
    closeNavDrawer()
    setSidebarOpen(true)
  }

  const handleSend = async (text) => {
    const msg = text || input
    if (!msg.trim()) return
    setInput('')
    setTranscript('')
    try {
      const result = await sendMessage(msg)
      const risque = result?.donnees?.niveau_risque
      if (risque === 'ÉLEVÉ' && result?.reponse) {
        speak(result.reponse.slice(0, 300))
      }
    } catch {
      /* handled in context */
    }
  }

  return (
    <div
      className={`chat-layout ${sidebarOpen ? 'chat-layout--history-open' : ''} ${
        navDrawerOpen ? 'chat-layout--nav-open' : ''
      }`}
    >
      <ChatSidebar
        conversations={conversations}
        activeId={activeId}
        onNewChat={newChat}
        onSelect={selectConversation}
        onDelete={deleteConversation}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="chat-main">
        <header
          className={`chat-page-header ${hasConversation ? 'chat-page-header--compact' : ''}`}
          aria-label="Interface Chat EpiGuard"
        >
          <button
            type="button"
            onClick={openHistorySidebar}
            className="chat-sidebar-toggle lg:hidden shrink-0"
            aria-label="Ouvrir l'historique"
          >
            <PanelLeft size={20} />
          </button>

          <div
            className="flex-shrink-0 w-10 h-10 rounded-panel flex items-center justify-center border"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'rgba(37,99,235,0.2)' }}
          >
            <MessageCircle size={20} className="text-[var(--color-primary)]" />
          </div>
          <div className="min-w-0 flex-1">
            {!hasConversation ? (
              <>
                <p className="label-caps text-primary text-[10px] mb-0.5">Vous êtes ici</p>
                <h1 className="font-display font-bold text-lg text-white leading-tight">Interface Chat</h1>
                <p className="text-sm mt-1 hidden sm:block" style={{ color: 'var(--color-muted)' }}>
                  Nouvelle conversation ou choisissez un fil dans l&apos;historique.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display font-bold text-base text-white leading-tight truncate">
                  {activeConversation?.title || 'Conversation'}
                </h1>
                <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--color-muted)' }}>
                  Agents EpiGuard ·{' '}
                  {conversations.length === 1
                    ? '1 conversation enregistrée'
                    : `${conversations.length} conversations enregistrées`}
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={newChat}
            className="chat-new-btn-inline hidden sm:flex shrink-0"
            title="Nouvelle conversation"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span className="hidden md:inline">Nouveau</span>
          </button>
        </header>

        <div className="chat-messages-panel">
          <div className="chat-messages-scroll scrollbar-thin">
            {messages.map((m) => (
              <ChatBubble key={m.id} message={m} />
            ))}
            {isLoading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {!hasConversation && <QuickChipsEmpty onSelect={(msg) => handleSend(msg)} />}
        </div>

        {hasConversation && <QuickChipsDock onSelect={(msg) => handleSend(msg)} />}

        <div className="chat-input-bar">
          <VoiceButton
            isListening={isListening}
            isSupported={isSupported}
            onStart={startListening}
            onStop={stopListening}
          />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder="Écrivez votre message aux agents..."
            className="flex-1 min-h-touch px-4 rounded-tactical bg-surface-container-lowest border border-outline-variant text-on-surface text-sm placeholder:text-outline focus:outline-none focus:border-primary min-w-0"
            disabled={isLoading}
            aria-label="Message"
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="w-[52px] h-[52px] flex-shrink-0 rounded-tactical bg-primary-container text-on-primary-container border border-primary/30 flex items-center justify-center disabled:opacity-40"
            aria-label="Envoyer"
          >
            <Send size={22} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Chat() {
  return (
    <ChatSessionsProvider>
      <ChatContent />
    </ChatSessionsProvider>
  )
}
