/**
 * Stub WebSocket — prêt pour extension temps réel.
 * Actuellement le feed agents utilise le polling via useAgentFeed.
 */
export function createEpiGuardSocket(url) {
  const wsUrl = url || `${import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws'}`
  try {
    return new WebSocket(wsUrl)
  } catch {
    return null
  }
}
