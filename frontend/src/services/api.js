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

export const getDashboard = () => api.get('/dashboard')
export const getPatients = () => api.get('/patients')
export const getStocks = () => api.get('/stocks')
export const getStocksCritiques = () => api.get('/stocks/critiques')
export const getAlertes = (params) => api.get('/alertes', { params })
export const sendChat = (message, sessionId) =>
  api.post('/chat', { message, session_id: sessionId })
export const triagePatient = (messages, sessionId) =>
  api.post('/triage', { messages, session_id: sessionId })
export const genererRapport = () => api.post('/rapport/quotidien')
export const tracer = (patientId, messages, sessionId) =>
  api.post(`/contacts/${patientId}`, { messages, session_id: sessionId })
export const marquerAlerteTraitee = (idAlerte) =>
  api.patch(`/alertes/${idAlerte}/traiter`)
export const healthCheck = () => api.get('/health')
export const getAgents = () => api.get('/agents')
export const toggleAgent = (agentId, enabled) =>
  api.post(`/agents/${agentId}/toggle`, { enabled })

export default api
