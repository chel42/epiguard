import { useEffect, useRef, useState } from 'react'
import { Send, MessageCircle } from 'lucide-react'
import { useChat } from '../hooks/useChat'
import { useVoice } from '../hooks/useVoice'
import ChatBubble, { TypingIndicator } from '../components/chat/ChatBubble'
import QuickChips from '../components/chat/QuickChips'
import VoiceButton from '../components/chat/VoiceButton'

export default function Chat() {
  const { messages, sendMessage, isLoading } = useChat()
  const [input, setInput] = useState('')
  const bottomRef = useRef(null)

  const { isListening, transcript, setTranscript, startListening, stopListening, speak, isSupported } =
    useVoice()

  useEffect(() => {
    if (transcript) setInput(transcript)
  }, [transcript])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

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
      /* handled in hook */
    }
  }

  return (
    <div className="chat-page h-full">
      <header className="chat-page-header" aria-label="Interface Chat EpiGuard">
        <div
          className="flex-shrink-0 w-11 h-11 rounded-panel flex items-center justify-center border"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'rgba(37,99,235,0.2)' }}
        >
          <MessageCircle size={24} className="text-[var(--color-primary)]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="label-caps text-primary text-[10px] mb-1">Vous êtes ici</p>
          <h1 className="font-display font-bold text-lg text-white">Interface Chat</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-muted)' }}>
            Dialoguez avec TriageBot, ContactTracer, StockAlert et ReportBot. Posez une question
            ou choisissez une suggestion ci-dessous.
          </p>
        </div>
      </header>

      <QuickChips onSelect={(msg) => handleSend(msg)} />

      <div className="chat-messages scrollbar-thin flex-1 rounded-panel border" style={{ borderColor: 'var(--color-border)' }}>
        {messages.map((m) => (
          <ChatBubble key={m.id} message={m} />
        ))}
        {isLoading && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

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
  )
}
