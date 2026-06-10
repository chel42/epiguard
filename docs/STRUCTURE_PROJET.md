# Structure complète du dépôt EpiGuard

> Backend (FastAPI + agents IA + MongoDB) et Frontend (React + Vite + PWA)  
> Racine du projet : `e:\epiguard`

---

## Vue d’ensemble

```
epiguard/
├── agents/              # Bots IA métier (ADK / Gemini)
├── config/              # Base de données MongoDB + utilitaires alertes
├── docs/                # Documentation projet
├── frontend/            # Application React (PWA)
├── scripts/             # Scripts MongoDB et tests agents
├── stitch_epiguard_crisis_command_center/  # Maquettes / référence design
├── main.py              # Point d’entrée API FastAPI
├── requirements.txt     # Dépendances Python
├── Dockerfile           # Image API
├── docker-compose.yml   # Orchestration API + frontend
├── DESIGN.md            # Spécification UI / UX frontend
└── .env                 # Variables d’environnement (non versionné)
```

---

## Backend — structure détaillée

### Arborescence

```
epiguard/
├── main.py                      # API REST FastAPI, CORS, routes, orchestrateur
├── requirements.txt
├── Dockerfile
│
├── config/
│   ├── database.py              # Connexion MongoDB, CRUD patients/stocks/alertes/rapports
│   └── alert_utils.py           # Normalisation priorités alertes (HAUTE, MOYENNE…)
│
├── agents/
│   ├── orchestrator.py          # Routeur central : intent → agent, sessions, historique
│   ├── triage_bot.py            # Triage patient, risque, alerte isolement
│   ├── contact_tracer.py        # Traçage contacts, alertes symptômes
│   ├── stock_alert.py           # Analyse stocks, alertes critiques/faibles, bons de commande
│   └── report_bot.py            # Rapports épidémiologiques quotidiens
│
└── scripts/
    ├── setup_mongodb.py         # Initialisation collections + données de démo
    ├── test_agents.py           # Tests unitaires / intégration agents
    └── test_workflow.py         # Test workflow triage
```

### Rôle des modules backend

| Fichier | Rôle |
|---------|------|
| `main.py` | Serveur HTTP, lifespan (init orchestrateur), endpoints REST, montage static `/app` |
| `config/database.py` | `get_database()`, patients, stocks, alertes (`get_alertes_actives`, `count_alertes_actives`, déduplication), rapports |
| `config/alert_utils.py` | `normalize_priorite_alerte()` — alignement filtre UI / badge |
| `agents/orchestrator.py` | `EpiGuardOrchestrator` : classification intent, dispatch vers bots, toggle agents ON/OFF |
| `agents/triage_bot.py` | Conversation + évaluation risque + persistance patient |
| `agents/contact_tracer.py` | Enregistrement contacts liés à un patient source |
| `agents/stock_alert.py` | Scan stocks CRITIQUE/FAIBLE, création alertes |
| `agents/report_bot.py` | Synthèse épidémique / rapport OMS-style |

### Endpoints API (`main.py`)

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/` | Racine API |
| `GET` | `/health` | Santé + état orchestrateur |
| `POST` | `/chat` | Message utilisateur → orchestrateur multi-agents |
| `POST` | `/triage` | Triage dédié (messages + session) |
| `POST` | `/contacts/{patient_id}` | Traçage contacts pour un patient |
| `GET` | `/stocks` | Liste stocks |
| `GET` | `/stocks/critiques` | Stocks CRITIQUE / FAIBLE |
| `POST` | `/rapport/quotidien` | Génération rapport du jour |
| `GET` | `/patients` | Liste patients |
| `GET` | `/alertes` | Alertes actives (`?priorite=` optionnel) |
| `PATCH` | `/alertes/{id_alerte}/traiter` | Marquer alerte traitée |
| `GET` | `/agents` | État ON/OFF des agents |
| `POST` | `/agents/{agent_id}/toggle` | Activer / désactiver un agent |
| `GET` | `/dashboard` | KPI : patients, contacts, stocks critiques, alertes actives |

### Collections MongoDB (via `scripts/setup_mongodb.py`)

- `patients` — cas suspects / confirmés, localisation, statut  
- `contacts` — chaîne de transmission, surveillance J+21  
- `stocks` — EPI, quantités, `niveau_alerte`, jours restants  
- `alertes` — priorité, type, message, statut `non_traitee` / `traitee`  
- `rapports` — rapports générés par ReportBot  

### Stack backend

- **Python 3.12**, **FastAPI**, **Uvicorn**  
- **MongoDB** (PyMongo)  
- **Google ADK / Gemini** (`gemini-2.5-flash`) pour les agents  
- Variables : `GEMINI_API_KEY`, URI MongoDB, etc. (`.env`)

---

## Frontend — structure détaillée

### Arborescence

```
frontend/
├── index.html
├── package.json
├── vite.config.js               # Vite + PWA (workbox)
├── tailwind.config.js
├── postcss.config.js
├── Dockerfile                   # Build + serve sur :3000
├── .dockerignore
│
├── public/
│   ├── manifest.json            # PWA manifest
│   └── icons/
│       └── icon.svg
│
└── src/
    ├── main.jsx                 # Point d’entrée React
    ├── App.jsx                  # Router + providers
    ├── index.css                # Variables CSS, layout war-room, chat, alertes
    │
    ├── pages/
    │   ├── Dashboard.jsx        # Command Center (carte, stats, feed, graphique)
    │   ├── Chat.jsx             # Interface conversationnelle multi-agents
    │   ├── Stocks.jsx           # Inventaire EPI / médical
    │   └── Alerts.jsx           # File d’alertes + filtres priorité
    │
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.jsx     # Sidebar + TopBar + Outlet + NavDrawer
    │   │   ├── Sidebar.jsx        # Navigation desktop (icônes, hover expand)
    │   │   ├── TopBar.jsx         # Header EPIGUARD, horloge, statut Ebola
    │   │   ├── BottomNav.jsx      # Navigation mobile bas d’écran
    │   │   ├── NavDrawer.jsx      # Menu hamburger mobile / tablette
    │   │   └── AgentControlPanel.jsx  # Toggles agents IA (drawer / sidebar)
    │   │
    │   ├── dashboard/
    │   │   ├── StatCard.jsx       # Cartes KPI animées
    │   │   ├── EpiMap.jsx         # Google Maps + marqueurs patients
    │   │   ├── AgentFeed.jsx      # Fil d’activité agents temps réel
    │   │   └── PredictionChart.jsx # Courbe projection épidémique (Recharts)
    │   │
    │   ├── chat/
    │   │   ├── ChatBubble.jsx     # Bulles user / agent + horodatage live
    │   │   ├── ChatSidebar.jsx    # Historique conversations + New chat
    │   │   ├── QuickChips.jsx     # Suggestions rapides (grille / dock)
    │   │   ├── VoiceButton.jsx    # Entrée vocale (Web Speech API)
    │   │   └── AgentBadge.jsx     # Badge agent dans bulle
    │   │
    │   ├── stocks/
    │   │   ├── StockCard.jsx
    │   │   └── StockFilter.jsx
    │   │
    │   ├── alerts/
    │   │   ├── AlertCard.jsx
    │   │   └── AlertBadge.jsx
    │   │
    │   └── shared/
    │       ├── LoadingSpinner.jsx
    │       ├── EmptyState.jsx
    │       ├── ErrorBoundary.jsx
    │       └── Toast.jsx
    │
    ├── context/
    │   ├── EpiGuardContext.jsx    # Dashboard, feed, toast, apiConnected, alertesCount
    │   ├── ChatSessionsContext.jsx # Multi-conversations, localStorage, sendMessage
    │   └── AppLayoutContext.jsx   # Nav drawer ouvert / push layout mobile
    │
    ├── hooks/
    │   ├── useDashboard.js      # GET /dashboard, retry, mode démo
    │   ├── useChat.js             # Re-export useChatSessions (compat)
    │   ├── useAgentFeed.js      # Feed depuis GET /alertes
    │   ├── useAgents.js           # GET/POST agents toggle
    │   ├── useVoice.js            # Speech recognition + TTS
    │   └── useRelativeTime.js     # « à l'instant » → « il y a X min » (tick 15s)
    │
    ├── services/
    │   ├── api.js                 # Client Axios → :8000
    │   └── websocket.js           # Prévu temps réel (si activé)
    │
    ├── utils/
    │   ├── format.js              # formatRelativeTime, stockLevelColor
    │   ├── alertPriority.js       # normalizeAlertPriority, filterAlertesByPriority
    │   ├── chatStorage.js         # Persistance conversations localStorage
    │   └── agentColors.js         # Couleurs / icônes par agent
    │
    └── constants/
        └── demoData.js            # Données démo si API down (dashboard, feed, carte)
```

### Routes React (`App.jsx`)

| Chemin | Page | Composant |
|--------|------|-----------|
| `/` | Command Center | `Dashboard.jsx` |
| `/chat` | Interface Chat | `Chat.jsx` |
| `/stocks` | Stocks médicaux | `Stocks.jsx` |
| `/alertes` | Alertes actives | `Alerts.jsx` |

Toutes les routes sont imbriquées dans `AppShell` (layout commun).

### Client API (`services/api.js`)

| Fonction | Endpoint |
|----------|----------|
| `getDashboard()` | `GET /dashboard` |
| `getPatients()` | `GET /patients` |
| `getStocks()` | `GET /stocks` |
| `getStocksCritiques()` | `GET /stocks/critiques` |
| `getAlertes(params)` | `GET /alertes` |
| `sendChat(message, sessionId)` | `POST /chat` |
| `triagePatient(...)` | `POST /triage` |
| `tracer(patientId, ...)` | `POST /contacts/{id}` |
| `genererRapport()` | `POST /rapport/quotidien` |
| `marquerAlerteTraitee(id)` | `PATCH /alertes/{id}/traiter` |
| `getAgents()` | `GET /agents` |
| `toggleAgent(id, enabled)` | `POST /agents/{id}/toggle` |
| `healthCheck()` | `GET /health` |

### Variables d’environnement frontend (build Vite)

- `VITE_API_URL` — URL API (ex. `http://localhost:8000`)  
- `VITE_GOOGLE_MAPS_API_KEY` — Carte tactique  
- `VITE_APP_NAME`, `VITE_APP_VERSION`  

### Stack frontend

- **React 18**, **Vite 5**, **React Router 6**  
- **Tailwind CSS**, **Framer Motion**, **Recharts**, **Lucide**  
- **@react-google-maps/api**  
- **Axios**, **vite-plugin-pwa** (service worker)  

---

## Documentation et design

```
docs/
├── ANALYSE_ET_POSITIONNEMENT_EPIGUARD.md   # Importance, forces/faibles, bénéficiaires
└── STRUCTURE_PROJET.md                     # Ce fichier

DESIGN.md                                    # Spec UI complète (racine)
stitch_epiguard_crisis_command_center/
├── DESIGN.md
└── code.html                                # Maquette HTML de référence
```

---

## Déploiement (Docker)

```
docker-compose.yml
├── epiguard-api     → port 8000  (FastAPI, volume code + gcloud optionnel)
└── epiguard-frontend → port 3000  (build Vite + serve)
```

**Commandes typiques :**

```bash
docker compose up -d --build
# Frontend : http://127.0.0.1:3000
# API       : http://127.0.0.1:8000
```

---

## Flux de données simplifié

```
[Utilisateur]
     │
     ▼
[Frontend React] ──Axios──► [main.py / FastAPI]
                                │
                    ┌───────────┼───────────┐
                    ▼           ▼           ▼
            [Orchestrator]  [MongoDB]   [Agents IA]
                    │
        ┌───────────┼───────────┬───────────┐
        ▼           ▼           ▼           ▼
   TriageBot  ContactTracer  StockAlert  ReportBot
```

---

## Fichiers hors code applicatif (à connaître)

| Fichier | Note |
|---------|------|
| `.env` | Secrets (API keys, MongoDB) — ne pas committer |
| `.gitignore` | Exclusions Git racine + `frontend/.gitignore` |
| `=2.0.0` | Artefact local (à ignorer ou supprimer) |

---

*Dernière mise à jour : structure alignée sur le dépôt EpiGuard (backend agents + frontend PWA Command Center).*
