import { useState, useCallback } from 'react'
import { sendChat } from '../services/api'

function createSessionId() {
  return crypto.randomUUID?.() || `session_${Date.now()}`
}

export function useChat() {
  const [sessionId] = useState(createSessionId)
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'agent',
      agent: 'EpiGuard',
      content:
        "Bonjour, je suis EpiGuard. Comment puis-je vous aider ?\nTriage, contacts, stocks ou rapport — posez votre question.",
      timestamp: new Date().toISOString(),
    },
  ])
  const [isLoading, setIsLoading] = useState(false)

  const sendMessage = useCallback(
    async (text) => {
      const trimmed = text?.trim()
      if (!trimmed || isLoading) return

      const userMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, userMsg])
      setIsLoading(true)

      try {
        const result = await sendChat(trimmed, sessionId)
        const agentMsg = {
          id: `a-${Date.now()}`,
          role: 'agent',
          agent: result.agent_utilise || 'EpiGuard',
          content: result.reponse || 'Pas de réponse.',
          intent: result.intent,
          actions: result.actions_declenchees,
          donnees: result.donnees,
          timestamp: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, agentMsg])
        return result
      } catch (e) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'agent',
            agent: 'EpiGuard',
            content: 'Connexion impossible au serveur. Vérifiez que l\'API est démarrée.',
            timestamp: new Date().toISOString(),
          },
        ])
        throw e
      } finally {
        setIsLoading(false)
      }
    },
    [sessionId, isLoading],
  )

  const clearHistory = useCallback(() => {
    setMessages([
      {
        id: 'welcome',
        role: 'agent',
        agent: 'EpiGuard',
        content: 'Nouvelle session démarrée. Comment puis-je vous aider ?',
        timestamp: new Date().toISOString(),
      },
    ])
  }, [])

  return { messages, sendMessage, isLoading, clearHistory, sessionId }
}
