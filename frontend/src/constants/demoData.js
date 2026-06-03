/** Marqueurs affichés sur la carte si l’API patients est indisponible */
export const DEMO_MAP_PATIENTS = [
  { id_patient: 'PAT-001', nom: 'Jean Mokoko', statut: 'cas suspect', localisation: 'bacongo' },
  { id_patient: 'PAT-002', nom: 'Marie Bouanga', statut: 'confirmé', localisation: 'poto-poto' },
  { id_patient: 'PAT-003', nom: 'Paul Elenga', statut: 'contact', localisation: 'moungali' },
]

export const DEMO_DATA = {
  patients_actifs: 3,
  contacts_surveillance: 3,
  stocks_critiques: 3,
  alertes_actives: 5,
  derniere_mise_a_jour: new Date().toISOString(),
}

export const DEMO_TRENDS = {
  patients_actifs: '+1 depuis hier',
  contacts_surveillance: '+0 aujourd\'hui',
  stocks_critiques: '⚠ 3 nécessitent commande urgente',
  alertes_actives: '5 non traitées',
}

export const INITIAL_FEED = [
  {
    id: 'demo-1',
    agent: 'TriageBot',
    message: 'PAT-001 Jean Mokoko — risque ÉLEVÉ — isolement déclenché',
    time: 'il y a 2h',
    type: 'alert',
  },
  {
    id: 'demo-2',
    agent: 'ContactTracerBot',
    message: '3 contacts enregistrés pour PAT-001 — surveillance J+21',
    time: 'il y a 1h 45min',
    type: 'info',
  },
  {
    id: 'demo-3',
    agent: 'StockAlertBot',
    message: 'CRITIQUE : Combinaisons EPI niv.4 — 5 jours restants',
    time: 'il y a 1h',
    type: 'warning',
  },
  {
    id: 'demo-4',
    agent: 'ReportBot',
    message: 'Rapport épidémique J envoyé — Ministère Santé Congo',
    time: 'il y a 30min',
    type: 'success',
  },
  {
    id: 'demo-5',
    agent: 'StockAlertBot',
    message: 'Bon de commande BC-001 généré — MSF Congo notifié',
    time: 'il y a 15min',
    type: 'info',
  },
]
