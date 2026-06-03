import { useEffect, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { motion } from 'framer-motion'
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col min-h-[calc(100dvh-8rem)] lg:min-h-[calc(100dvh-10rem)] bg-background"
    >
      <QuickChips onSelect={(msg) => handleSend(msg)} />

      <div className="flex-1 px-4 py-3 space-y-3 overflow-y-auto scrollbar-thin max-w-4xl lg:mx-auto w-full">
        {messages.map((m) => (
          <ChatBubble key={m.id} message={m} />
        ))}
        {isLoading && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      <div className="fixed lg:sticky bottom-16 lg:bottom-0 left-0 right-0 bg-surface-container border-t border-outline-variant px-3 py-3 z-40">
        <div className="max-w-4xl mx-auto flex items-center gap-2">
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
            placeholder="Votre message..."
            className="flex-1 min-h-touch px-4 rounded-tactical bg-surface-container-lowest border border-outline-variant text-on-surface text-sm placeholder:text-outline focus:outline-none focus:border-primary focus:shadow-[inset_0_0_8px_rgba(180,197,255,0.15)]"
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="w-[52px] h-[52px] rounded-tactical bg-primary-container text-on-primary-container border border-primary/30 flex items-center justify-center disabled:opacity-40 hover:brightness-110"
          >
            <Send size={22} />
          </button>
        </div>
      </div>
    </motion.div>
  )
}
