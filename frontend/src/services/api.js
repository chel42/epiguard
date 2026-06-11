import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('[API Error]', error.message)
    throw error
  },
)

function outbreakParams(outbreakId) {
  return outbreakId ? { outbreak_id: outbreakId } : {}
}

export const getOutbreaks = () => api.get('/outbreaks')
export const getActiveOutbreak = () => api.get('/outbreaks/active')
export const activateOutbreak = (id) => api.post(`/outbreaks/${id}/activate`)
export const getOutbreakProjections = (id) => api.get(`/outbreaks/${id}/projections`)
export const getProtocoles = () => api.get('/protocoles')
export const getEvents = (outbreakId) => api.get('/events', { params: outbreakParams(outbreakId) })
export const getCases = (outbreakId) => api.get('/cases', { params: outbreakParams(outbreakId) })

export const getDashboard = (outbreakId) =>
  api.get('/dashboard', { params: outbreakParams(outbreakId) })
export const getPatients = (outbreakId) =>
  api.get('/patients', { params: outbreakParams(outbreakId) })
export const getStocks = () => api.get('/stocks')
export const getStocksCritiques = (outbreakId) =>
  api.get('/stocks/critiques', { params: outbreakParams(outbreakId) })
export const proposerCommandeStock = (idStock, typeCommande, quantite, extra = {}) =>
  api.post(`/stocks/${idStock}/proposer-commande`, {
    type_commande: typeCommande,
    quantite,
    ...extra,
  })

export const commanderStock = (idStock, typeCommande, quantite, extra = {}) =>
  proposerCommandeStock(idStock, typeCommande, quantite, extra)

export const getValidationsEnAttente = (outbreakId) =>
  api.get('/validations/en-attente', { params: outbreakParams(outbreakId) })

export const approuverCommande = (idCommande, approvedBy = 'Utilisateur') =>
  api.post(`/commandes/${idCommande}/approuver`, { approved_by: approvedBy })

export const refuserCommande = (idCommande, reason = '', refusedBy = 'Utilisateur') =>
  api.post(`/commandes/${idCommande}/refuser`, { approved_by: refusedBy, reason })

export const declarerOutbreak = (payload) => api.post('/outbreaks/declarer', payload)

export const verifierDeclaration = (idDeclaration) =>
  api.post(`/outbreaks/declarations/${idDeclaration}/verifier`)

export const activerDeclaration = (idDeclaration, approvedBy = 'Superviseur') =>
  api.post(`/outbreaks/declarations/${idDeclaration}/activer`, { approved_by: approvedBy })
export const getAlertes = (params = {}) => api.get('/alertes', { params })
export const sendChat = (message, sessionId, outbreakId) =>
  api.post('/chat', {
    message,
    session_id: sessionId,
    outbreak_id: outbreakId || undefined,
  })
export const triagePatient = (messages, sessionId, outbreakId) =>
  api.post('/triage', {
    messages,
    session_id: sessionId,
    outbreak_id: outbreakId || undefined,
  })
export const genererRapport = (outbreakId) =>
  api.post('/rapport/quotidien', null, { params: outbreakParams(outbreakId) })
export const tracer = (patientId, messages, sessionId, outbreakId) =>
  api.post(`/contacts/${patientId}`, {
    messages,
    session_id: sessionId,
    outbreak_id: outbreakId || undefined,
  })
export const marquerAlerteTraitee = (idAlerte) =>
  api.patch(`/alertes/${idAlerte}/traiter`)
export const healthCheck = () => api.get('/health')
export const getIntegrationsStatus = () => api.get('/integrations/status')
export const getAgentDecisions = (outbreakId, limit = 30) =>
  api.get('/agent-decisions', {
    params: { ...(outbreakId ? { outbreak_id: outbreakId } : {}), limit },
  })
export const getAgents = () => api.get('/agents')
export const toggleAgent = (agentId, enabled) =>
  api.post(`/agents/${agentId}/toggle`, { enabled })

export default api
