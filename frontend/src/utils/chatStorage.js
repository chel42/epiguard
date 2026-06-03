const STORAGE_KEY = 'epiguard_conversations_v1'
export const MAX_CONVERSATIONS = 50

export function createWelcomeMessages() {
  return [
    {
      id: 'welcome',
      role: 'agent',
      agent: 'EpiGuard',
      content:
        "Bonjour, je suis EpiGuard. Comment puis-je vous aider ?\nTriage, contacts, stocks ou rapport — posez votre question.",
      timestamp: new Date().toISOString(),
    },
  ]
}

export function createSessionId() {
  return crypto.randomUUID?.() || `session_${Date.now()}`
}

export function createConversation() {
  const now = new Date().toISOString()
  return {
    id: createSessionId(),
    sessionId: createSessionId(),
    title: 'Nouvelle conversation',
    messages: createWelcomeMessages(),
    createdAt: now,
    updatedAt: now,
  }
}

export function deriveTitle(messages) {
  const first = messages.find((m) => m.role === 'user')
  if (!first?.content) return 'Nouvelle conversation'
  const t = first.content.trim().replace(/\s+/g, ' ')
  return t.length > 44 ? `${t.slice(0, 44)}…` : t
}

export function loadConversationsState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.conversations?.length) return null
    return {
      conversations: parsed.conversations.slice(0, MAX_CONVERSATIONS),
      activeId: parsed.activeId,
    }
  } catch {
    return null
  }
}

export function saveConversationsState(conversations, activeId) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations: conversations.slice(0, MAX_CONVERSATIONS),
        activeId,
        savedAt: new Date().toISOString(),
      }),
    )
  } catch (e) {
    console.warn('[chatStorage] Sauvegarde impossible', e)
  }
}

export function getInitialState() {
  const stored = loadConversationsState()
  if (stored) {
    const activeExists = stored.conversations.some((c) => c.id === stored.activeId)
    return {
      conversations: stored.conversations,
      activeId: activeExists ? stored.activeId : stored.conversations[0].id,
    }
  }
  const first = createConversation()
  return { conversations: [first], activeId: first.id }
}
