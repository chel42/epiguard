import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { sendChat } from '../services/api'
import { useOutbreak } from './OutbreakContext'
import {
  createConversation,
  createWelcomeMessages,
  deriveTitle,
  getInitialState,
  saveConversationsState,
} from '../utils/chatStorage'

const ChatSessionsContext = createContext(null)

function sortByRecent(conversations) {
  return [...conversations].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
}

export function ChatSessionsProvider({ children }) {
  const { outbreakId } = useOutbreak()
  const [state, setState] = useState(getInitialState)
  const [isLoading, setIsLoading] = useState(false)

  const { conversations, activeId } = state

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId],
  )

  const messages = activeConversation?.messages ?? createWelcomeMessages()
  const sessionId = activeConversation?.sessionId ?? 'default'

  useEffect(() => {
    saveConversationsState(conversations, activeId)
  }, [conversations, activeId])

  const patchActiveConversation = useCallback((updater) => {
    setState((prev) => {
      const list = prev.conversations.map((c) => {
        if (c.id !== prev.activeId) return c
        const next = typeof updater === 'function' ? updater(c) : { ...c, ...updater }
        return {
          ...next,
          updatedAt: new Date().toISOString(),
          title: deriveTitle(next.messages),
        }
      })
      return { ...prev, conversations: sortByRecent(list) }
    })
  }, [])

  const newChat = useCallback(() => {
    const current = conversations.find((c) => c.id === activeId)
    const isEmpty = !current?.messages.some((m) => m.role === 'user')
    if (isEmpty) return

    const conv = createConversation()
    setState((prev) => ({
      conversations: sortByRecent([conv, ...prev.conversations]),
      activeId: conv.id,
    }))
  }, [conversations, activeId])

  const selectConversation = useCallback(
    (id) => {
      if (id === activeId || isLoading) return
      setState((prev) => ({ ...prev, activeId: id }))
    },
    [activeId, isLoading],
  )

  const deleteConversation = useCallback(
    (id) => {
      setState((prev) => {
        const filtered = prev.conversations.filter((c) => c.id !== id)
        if (filtered.length === 0) {
          const conv = createConversation()
          return { conversations: [conv], activeId: conv.id }
        }
        const nextActive =
          prev.activeId === id ? filtered[0].id : prev.activeId
        return {
          conversations: sortByRecent(filtered),
          activeId: nextActive,
        }
      })
    },
    [],
  )

  const sendMessage = useCallback(
    async (text) => {
      const trimmed = text?.trim()
      if (!trimmed || isLoading || !activeId) return

      const userMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      }

      patchActiveConversation((c) => ({
        ...c,
        messages: [...c.messages, userMsg],
      }))
      setIsLoading(true)

      const sid = conversations.find((c) => c.id === activeId)?.sessionId ?? sessionId

      try {
        const result = await sendChat(trimmed, sid, outbreakId)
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
        patchActiveConversation((c) => ({
          ...c,
          messages: [...c.messages, agentMsg],
        }))
        return result
      } catch (e) {
        patchActiveConversation((c) => ({
          ...c,
          messages: [
            ...c.messages,
            {
              id: `err-${Date.now()}`,
              role: 'agent',
              agent: 'EpiGuard',
              content: "Connexion impossible au serveur. Vérifiez que l'API est démarrée.",
              timestamp: new Date().toISOString(),
            },
          ],
        }))
        throw e
      } finally {
        setIsLoading(false)
      }
    },
    [isLoading, activeId, conversations, sessionId, patchActiveConversation, outbreakId],
  )

  const value = useMemo(
    () => ({
      conversations: sortByRecent(conversations),
      activeId,
      activeConversation,
      messages,
      sessionId,
      isLoading,
      sendMessage,
      newChat,
      selectConversation,
      deleteConversation,
    }),
    [
      conversations,
      activeId,
      activeConversation,
      messages,
      sessionId,
      isLoading,
      sendMessage,
      newChat,
      selectConversation,
      deleteConversation,
    ],
  )

  return <ChatSessionsContext.Provider value={value}>{children}</ChatSessionsContext.Provider>
}

export function useChatSessions() {
  const ctx = useContext(ChatSessionsContext)
  if (!ctx) {
    throw new Error('useChatSessions doit être utilisé dans ChatSessionsProvider')
  }
  return ctx
}

/** Compatibilité avec l’ancien hook */
export function useChat() {
  return useChatSessions()
}
