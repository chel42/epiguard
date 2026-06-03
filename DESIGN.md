# EpiGuard — Frontend Design Specification
> Document de référence pour Cursor — Construction du frontend React professionnel

---

## 🎯 Contexte du projet

EpiGuard est une **plateforme SaaS de gestion épidémique multi-agent** conçue pour les équipes médicales en Afrique Centrale face aux épidémies d'Ebola et Mpox. Ce n'est pas une app de chat. C'est une **Salle de Crise Intelligente** — une war room épidémique où des agents IA travaillent en autonomie et affichent leur activité en temps réel.

**Utilisateurs cibles :** Médecins, infirmiers, responsables logistiques dans des hôpitaux de Brazzaville et Pointe-Noire.

**Contraintes terrain critiques :**
- Soignants portant des gants → boutons minimum 52px de hauteur
- Connexion internet instable → PWA offline-first obligatoire
- Smartphones Android basiques → performance optimisée
- Utilisation sous stress → clarté visuelle immédiate, zéro ambiguïté

---

## 🏗️ Stack technique obligatoire

```
Framework    : React 18 + Vite
Styling      : Tailwind CSS (classes utilitaires uniquement)
Routing      : React Router v6
HTTP         : Axios avec baseURL = http://localhost:8000
Icons        : Lucide React
Animation    : Framer Motion
Charts       : Recharts
Maps         : Google Maps JavaScript API (@react-google-maps/api)
Voice        : Web Speech API (natif navigateur)
State        : React Context + useState/useReducer
PWA          : vite-plugin-pwa
```

---

## 📁 Structure des dossiers

```
frontend/
├── public/
│   ├── icons/          (icônes PWA 192x192 et 512x512)
│   └── manifest.json
├── src/
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppShell.jsx      (conteneur principal)
│   │   │   ├── TopBar.jsx        (header avec logo + statut connexion)
│   │   │   └── BottomNav.jsx     (navigation mobile bottom)
│   │   ├── dashboard/
│   │   │   ├── StatCard.jsx      (carte métrique animée)
│   │   │   ├── EpiMap.jsx        (carte Google Maps heatmap)
│   │   │   ├── AgentFeed.jsx     (flux activité agents temps réel)
│   │   │   └── PredictionChart.jsx (courbe SIR prédictive)
│   │   ├── chat/
│   │   │   ├── ChatBubble.jsx    (bulle de message)
│   │   │   ├── AgentBadge.jsx    (badge coloré par agent)
│   │   │   ├── QuickChips.jsx    (suggestions rapides)
│   │   │   └── VoiceButton.jsx   (bouton triage vocal)
│   │   ├── stocks/
│   │   │   ├── StockCard.jsx     (carte stock avec barre progression)
│   │   │   └── StockFilter.jsx   (filtre catégorie)
│   │   ├── alerts/
│   │   │   ├── AlertCard.jsx     (carte alerte avec badge priorité)
│   │   │   └── AlertBadge.jsx    (badge URGENTE/HAUTE/MOYENNE)
│   │   └── shared/
│   │       ├── LoadingSpinner.jsx
│   │       ├── EmptyState.jsx
│   │       └── ErrorBoundary.jsx
│   ├── pages/
│   │   ├── Dashboard.jsx         (war room principale)
│   │   ├── Chat.jsx              (conversation multi-agents)
│   │   ├── Stocks.jsx            (gestion inventaire)
│   │   └── Alerts.jsx            (alertes actives)
│   ├── services/
│   │   ├── api.js                (tous les appels Axios)
│   │   └── websocket.js          (connexion temps réel)
│   ├── hooks/
│   │   ├── useDashboard.js       (données dashboard avec auto-refresh)
│   │   ├── useChat.js            (logique conversation + session)
│   │   ├── useVoice.js           (Web Speech API)
│   │   └── useAgentFeed.js       (simulation flux agents)
│   ├── context/
│   │   └── EpiGuardContext.jsx   (état global application)
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── vite.config.js
├── tailwind.config.js
└── package.json
```

---

## 🎨 Système de design

### Palette de couleurs (CSS variables dans index.css)

```css
:root {
  /* Primaire — Bleu médical authority */
  --color-primary: #1a56db;
  --color-primary-dark: #0c3a8a;
  --color-primary-light: #3b82f6;
  --color-primary-bg: #EBF2FF;

  /* Urgence — Rouge critique */
  --color-danger: #e02424;
  --color-danger-dark: #9b1c1c;
  --color-danger-bg: #FDF2F2;

  /* Alerte — Orange attention */
  --color-warning: #f59e0b;
  --color-warning-dark: #92400e;
  --color-warning-bg: #FFFBEB;

  /* Normal — Vert sécurité */
  --color-success: #059669;
  --color-success-dark: #065f46;
  --color-success-bg: #ECFDF5;

  /* Neutres */
  --color-bg: #F9FAFB;
  --color-surface: #FFFFFF;
  --color-border: #E5E7EB;
  --color-text: #111827;
  --color-text-muted: #6B7280;
}
```

### Couleurs par agent

```javascript
// Utiliser dans AgentBadge.jsx
export const AGENT_COLORS = {
  TriageBot: {
    bg: 'bg-red-100',
    text: 'text-red-800',
    border: 'border-red-200',
    dot: 'bg-red-500',
    icon: '🩺'
  },
  ContactTracerBot: {
    bg: 'bg-green-100',
    text: 'text-green-800',
    border: 'border-green-200',
    dot: 'bg-green-500',
    icon: '🗺️'
  },
  StockAlertBot: {
    bg: 'bg-orange-100',
    text: 'text-orange-800',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
    icon: '📦'
  },
  ReportBot: {
    bg: 'bg-blue-100',
    text: 'text-blue-800',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
    icon: '📊'
  },
  Orchestrateur: {
    bg: 'bg-purple-100',
    text: 'text-purple-800',
    border: 'border-purple-200',
    dot: 'bg-purple-500',
    icon: '🧠'
  }
}
```

### Typographie

```css
/* Importer dans index.css */
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

/* Utilisation */
font-family: 'Space Grotesk', sans-serif;  /* Titres et labels */
font-family: 'Inter', sans-serif;           /* Corps de texte */
font-family: 'JetBrains Mono', monospace;   /* Données, IDs, codes */
```

---

## 📱 PAGE 1 — War Room Dashboard

### Description visuelle
Le dashboard principal ressemble à une salle de crise NASA/militaire. Fond gris très léger (`#F9FAFB`). Layout asymétrique avec la carte Google Maps en position dominante.

### Layout (Desktop 1280px+)
```
┌─────────────────────────────────────────────────────┐
│  TopBar : Logo EpiGuard + Statut Live + Date/Heure  │
├──────────────────────┬──────────────────────────────┤
│                      │  Agent Activity Feed          │
│   CARTE GOOGLE MAPS  │  ─────────────────────────── │
│   HEATMAP ÉPIDÉMIQUE │  🩺 TriageBot — PAT-004...   │
│   (60% largeur)      │  📦 StockAlert — Commande... │
│                      │  🗺️ ContactTracer — CON-...  │
│                      │  📊 ReportBot — Rapport...   │
├──────────────────────┴──────────────────────────────┤
│  StatCards : Patients | Contacts | Stocks | Alertes  │
├─────────────────────────────────────────────────────┤
│  PredictionChart : Courbe SIR — 21 jours            │
└─────────────────────────────────────────────────────┘
```

### Layout Mobile (< 768px)
```
TopBar
StatCards (2x2 grid)
Carte Maps (hauteur 250px)
Agent Feed (3 dernières actions)
BottomNav
```

### Composant StatCard

```jsx
// Comportement attendu :
// - Animation chiffre compteur au chargement (0 → valeur)
// - Couleur dynamique selon valeur (rouge si critiques > 0)
// - Icône Lucide React pertinente
// - Micro-animation pulse si valeur critique
// - Clic → navigation vers la page correspondante

<StatCard
  icon={Users}
  label="Patients actifs"
  value={3}
  trend="+1 aujourd'hui"
  color="orange"      // orange | red | blue | green
  critical={false}
  onClick={() => navigate('/patients')}
/>
```

### Composant EpiMap (Google Maps)

```jsx
// Fonctionnalités requises :
// 1. Heatmap layer avec intensité par zone (patients confirmés)
// 2. Marqueurs rouges pour chaque patient (clustering automatique)
// 3. Marqueurs oranges pour les contacts en surveillance
// 4. Cercles de risque transparents (rayon 500m par patient)
// 5. Popup info au clic sur marqueur (nom, statut, date)
// 6. Centré par défaut sur Brazzaville (-4.2634, 15.2832)
// 7. Zoom initial : 12

// Données depuis : GET /patients et GET /contacts
// Refresh toutes les 60 secondes

const MAP_STYLES = [
  // Style sombre médical pour la nuit — optionnel
  // Style clair pour le jour
]
```

### Composant AgentFeed

```jsx
// Feed temps réel des actions autonomes des agents
// Simuler avec des données de MongoDB si pas de WebSocket
// Format de chaque entrée :
{
  agent: "TriageBot",
  action: "Patient PAT-004 isolé — risque ÉLEVÉ détecté",
  timestamp: "il y a 2 min",
  type: "alert"  // alert | info | success | warning
}

// Animations :
// - Nouvelles entrées glissent depuis le haut (Framer Motion)
// - Indicateur live pulsant (point vert animé)
// - Maximum 10 entrées visibles, scroll interne
```

### Composant PredictionChart (Recharts)

```jsx
// Courbe SIR sur 21 jours
// 2 lignes :
// - Ligne rouge "Sans EpiGuard" (progression rapide)
// - Ligne verte "Avec EpiGuard" (aplatissement de la courbe)
// - Zone grisée entre les deux = "Vies sauvées"
// - Tooltip custom au hover
// - Légende claire
// - Titre : "Projection épidémique — 21 jours"

// Données simulées si PredictBot non encore implémenté
```

---

## 💬 PAGE 2 — Chat Multi-Agents

### Design
Interface de messagerie professionnelle. Fond blanc (#FFFFFF) pour le chat. Chips de suggestions en haut.

### Layout
```
┌──────────────────────────────────────────┐
│  TopBar : Chat EpiGuard + Statut agents  │
├──────────────────────────────────────────┤
│  QuickChips :                            │
│  [Patient suspect] [Stocks EPI]          │
│  [Rapport OMS] [Contacts actifs]         │
├──────────────────────────────────────────┤
│                                          │
│  Historique conversation                 │
│  (scroll vertical)                       │
│                                          │
│  ┌─────────────────────────────────┐    │
│  │ 🩺 TriageBot         il y a 5s │    │
│  │ Bonjour ! Pour commencer...     │    │
│  └─────────────────────────────────┘    │
│                                          │
│              ┌──────────────────────┐   │
│              │ Patient Jean Mokoko  │   │
│              └──────────────────────┘   │
│                                          │
├──────────────────────────────────────────┤
│  [🎤 Vocal] [Input message...] [➤ Send] │
└──────────────────────────────────────────┘
```

### Composant ChatBubble

```jsx
// Messages utilisateur : droite, fond bleu primary, texte blanc
// Messages agent : gauche, fond blanc, border gris clair
// AgentBadge visible en haut à gauche de chaque message agent
// Timestamp en bas à droite (taille 11px, gris clair)
// Animation entrée : slide up + fade in (Framer Motion)
// Support markdown basique (gras, italique, listes)
// Indicateur "En train de répondre..." avec 3 points animés
```

### Composant VoiceButton

```jsx
// Bouton microphone rond (64px) affiché à gauche du champ input
// État inactif : fond gris, icône Mic grise
// État actif : fond rouge pulsant, icône MicOff blanche, animation onde
// Utilise Web Speech API (lang: 'fr-FR')
// Transcription en temps réel affichée dans le champ input
// Au stop : envoi automatique du message transcrit
// Retour vocal (TTS) pour les réponses critiques (speechSynthesis)

// Exemple réponse vocale :
// Si niveau_risque === "ÉLEVÉ" → lecture audio de la recommandation
```

### Composant QuickChips

```jsx
// Chips horizontaux scrollables (overflow-x: auto)
// Style pill avec border bleu primary
// Au clic : remplit le champ input et envoie directement
// Chips disponibles :
const QUICK_CHIPS = [
  { label: "Patient suspect", message: "J'ai un patient suspect à trier" },
  { label: "Stocks EPI", message: "Quel est l'état des stocks EPI ?" },
  { label: "Rapport OMS", message: "Génère le rapport épidémique du jour" },
  { label: "Contacts actifs", message: "Liste tous les contacts en surveillance" },
  { label: "Cas confirmés", message: "Combien de cas confirmés aujourd'hui ?" },
  { label: "Alerte isolement", message: "Y a-t-il des alertes d'isolement actives ?" }
]
```

---

## 📦 PAGE 3 — Gestion des Stocks

### Design
Fond gris léger. Cards blanches avec border. Filtre catégorie en haut.

### Layout
```
TopBar : Stocks médicaux + bouton Analyser
FilterBar : [Tous] [EPI] [Vaccins] [Hygiène]
Grid 1 colonne (mobile) / 2 colonnes (desktop)
  → StockCard × N
BottomNav
```

### Composant StockCard

```jsx
// Carte stock avec toutes les infos visuelles

// Composants visuels :
// 1. Header : Nom article + Badge niveau (CRITIQUE/FAIBLE/OK)
// 2. Catégorie + Fournisseur (taille réduite, gris)
// 3. Barre de progression animée :
//    - Rouge si CRITIQUE (< 25% du max)
//    - Orange si FAIBLE (25-50%)
//    - Vert si OK (> 50%)
// 4. Texte : "X / Y unités" + icône horloge + "N jours restants"
// 5. Si CRITIQUE : bouton "Commander d'urgence" (rouge, pleine largeur)
// 6. Si FAIBLE : bouton "Planifier commande" (orange, outline)

// Animation : barre de progression se remplit au montage
// Hover : légère élévation shadow
```

### Badge niveaux d'alerte (couleurs)

```jsx
// CRITIQUE → bg-red-100 text-red-800 border border-red-200
//            + pulsation CSS animation si < 3 jours restants
// FAIBLE   → bg-orange-100 text-orange-800 border border-orange-200
// OK       → bg-green-100 text-green-800 border border-green-200
```

---

## 🔔 PAGE 4 — Alertes

### Design
Liste verticale avec séparation claire entre priorités. Fond blanc.

### Layout
```
TopBar : Alertes actives + compteur badge rouge
FilterBar : [Toutes] [URGENTE] [HAUTE] [MOYENNE]
Liste alertes (triées par date décroissante)
  → AlertCard × N
BottomNav
```

### Composant AlertCard

```jsx
// Carte alerte complète :
// - Badge priorité à gauche (couleur selon niveau)
// - Message principal (font-medium, taille 14px)
// - Ligne secondaire : Agent source • Destinataire
// - Timestamp formaté en français (il y a 5 min / hier à 18:30)
// - Bouton "Marquer comme traitée" (outline, petit, gris)
// - Animation : slide in depuis le haut pour nouvelles alertes

// Couleurs badges priorité :
// URGENTE  → bg-red-700 text-white
// HAUTE    → bg-red-500 text-white
// MOYENNE  → bg-orange-400 text-white
// BASSE    → bg-yellow-300 text-gray-800
```

---

## 🧭 Navigation

### TopBar

```jsx
// Header fixe en haut (hauteur 56px)
// Fond bleu primary (#1a56db)
// Gauche : Logo shield + "EpiGuard" en blanc (Space Grotesk bold)
// Centre : Titre de la page courante (optionnel sur mobile)
// Droite : Indicateur connexion live (point vert animé) + heure locale

// Indicateur connexion :
// - Point vert pulsant : API connectée
// - Point rouge : hors ligne (mode offline PWA)
```

### BottomNav

```jsx
// Navigation bottom fixe (hauteur 64px)
// Fond blanc, border-top gris clair
// 4 onglets : Dashboard | Chat | Stocks | Alertes
// Icônes Lucide : LayoutDashboard | MessageCircle | Package | Bell
// Onglet actif : icône + label bleu primary
// Onglets inactifs : icône + label gris
// Badge rouge sur Alertes si alertes_actives > 0
// Animation : icône scale up au clic (Framer Motion)
```

---

## 🔌 Services API

### Fichier src/services/api.js

```javascript
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
})

// Intercepteur pour gestion globale des erreurs
api.interceptors.response.use(
  response => response.data,
  error => {
    console.error('[API Error]', error.message)
    throw error
  }
)

// Toutes les fonctions API :
export const getDashboard = () => api.get('/dashboard')
export const getPatients = () => api.get('/patients')
export const getStocks = () => api.get('/stocks')
export const getStocksCritiques = () => api.get('/stocks/critiques')
export const getAlertes = () => api.get('/alertes')
export const sendChat = (message, sessionId) => api.post('/chat', { message, session_id: sessionId })
export const triagePatient = (messages, sessionId) => api.post('/triage', { messages, session_id: sessionId })
export const genererRapport = () => api.post('/rapport/quotidien')
export const tracer = (patientId, messages, sessionId) => api.post(`/contacts/${patientId}`, { messages, session_id: sessionId })
```

---

## 🪝 Custom Hooks

### useDashboard.js

```javascript
// Récupère les données dashboard avec auto-refresh
// - Appel initial au montage
// - Refresh toutes les 30 secondes
// - Retourne : { data, loading, error, refresh }
// - Gestion état offline (retourne dernières données en cache)
```

### useChat.js

```javascript
// Gère la conversation avec l'orchestrateur
// - sessionId généré avec crypto.randomUUID()
// - Historique messages en state
// - sendMessage(text) → appelle POST /chat → ajoute réponse
// - isLoading pendant l'appel API
// - clearHistory() pour nouvelle session
// - Retourne : { messages, sendMessage, isLoading, clearHistory, sessionId }
```

### useVoice.js

```javascript
// Web Speech API wrapper
// - isListening : boolean
// - transcript : string (transcription temps réel)
// - startListening() / stopListening()
// - speak(text) : lecture vocale TTS (fr-FR)
// - isSupported : boolean (détection support navigateur)
// - Retourne : { isListening, transcript, startListening, stopListening, speak, isSupported }
```

### useAgentFeed.js

```javascript
// Simule le flux d'activité des agents en temps réel
// - Récupère les alertes récentes depuis MongoDB (GET /alertes)
// - Formate en entrées de feed lisibles
// - Simule de nouvelles actions toutes les 15-30 secondes
// - Retourne : { feedItems, isLive }
```

---

## ✨ Animations et interactions

### Règles d'animation

```javascript
// Utiliser Framer Motion pour :
// 1. Entrée des pages : fade + slide up (duration: 0.3s)
// 2. Entrée des cards : stagger children (delay: 0.05s par card)
// 3. Nouvelles entrées feed : slide depuis le haut
// 4. Nouvelles bulles chat : slide depuis le bas
// 5. StatCards : compteur animé au chargement

// Éviter :
// - Animations sur les données critiques (trop lent en urgence)
// - Transitions > 0.5s (frustrant sur mobile)
// - Animations en boucle sauf le pulse d'alerte critique
```

### Micro-interactions essentielles

```css
/* Boutons : scale légère au clic */
button:active { transform: scale(0.97); }

/* Cards : élévation au hover */
.card:hover { box-shadow: 0 4px 20px rgba(0,0,0,0.1); }

/* Indicateur live : pulse continu */
@keyframes pulse-live {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.3); }
}
.live-dot { animation: pulse-live 2s infinite; }

/* Alerte critique : pulse rouge */
@keyframes pulse-critical {
  0%, 100% { box-shadow: 0 0 0 0 rgba(224,36,36,0.4); }
  50% { box-shadow: 0 0 0 8px rgba(224,36,36,0); }
}
.critical-pulse { animation: pulse-critical 2s infinite; }
```

---

## 📲 Configuration PWA

### vite.config.js

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'EpiGuard',
        short_name: 'EpiGuard',
        description: 'Système multi-agent de gestion épidémique',
        theme_color: '#1a56db',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^http:\/\/localhost:8000\/dashboard/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'api-dashboard' }
          }
        ]
      }
    })
  ],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api/, '')
      }
    }
  }
})
```

---

## 🐳 Dockerfile frontend

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
RUN npm install -g serve
COPY --from=builder /app/dist ./dist
EXPOSE 3000
CMD ["serve", "-s", "dist", "-l", "3000"]
```

---

## 🌍 Variables d'environnement

### .env (à créer à la racine de frontend/)

```env
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API_KEY=AIzaSyA5hd4eA9NJH...
VITE_APP_NAME=EpiGuard
VITE_APP_VERSION=1.0.0
```

---

## ✅ Checklist qualité

Avant de considérer le frontend terminé, vérifier :

- [ ] Toutes les pages chargent sans erreur console
- [ ] Dashboard affiche les vraies données de l'API (`/dashboard`)
- [ ] Chat envoie et reçoit des messages via `/chat`
- [ ] Stocks affichent les niveaux avec barres de progression
- [ ] Alertes affichent les vraies alertes MongoDB
- [ ] Navigation entre pages fonctionne (React Router)
- [ ] PWA installable sur Android (bouton "Ajouter à l'écran d'accueil")
- [ ] Mode offline affiche les dernières données en cache
- [ ] Bouton microphone vocal fonctionne (Chrome, Firefox)
- [ ] Responsive mobile (375px) et desktop (1280px)
- [ ] Boutons minimum 52px de hauteur (contrainte gants médicaux)
- [ ] Auto-refresh dashboard toutes les 30 secondes
- [ ] Badge rouge sur onglet Alertes si alertes_actives > 0
- [ ] Aucune animation > 0.5s (performance mobile)
- [ ] Police Space Grotesk chargée correctement
- [ ] Google Maps affiche bien Brazzaville au démarrage

---

## 📋 Instructions pour Cursor

### Comment utiliser ce document

1. **Lire intégralement ce fichier avant d'écrire la moindre ligne de code**
2. **Commencer par créer la structure des dossiers** exactement comme spécifiée
3. **Installer toutes les dépendances** listées dans le stack technique
4. **Construire dans cet ordre** :
   - index.css (variables CSS + imports fonts)
   - services/api.js (tous les appels API)
   - hooks/ (useDashboard, useChat, useVoice, useAgentFeed)
   - components/layout/ (AppShell, TopBar, BottomNav)
   - components/shared/ (LoadingSpinner, EmptyState)
   - pages/Dashboard.jsx (priorité 1 — la plus importante)
   - pages/Chat.jsx (priorité 2)
   - pages/Stocks.jsx (priorité 3)
   - pages/Alerts.jsx (priorité 4)
   - App.jsx + main.jsx + vite.config.js
5. **Tester chaque page** avant de passer à la suivante
6. **Ne jamais utiliser de données hardcodées** — toujours appeler l'API réelle
7. **Respecter le système de couleurs** défini dans la palette (ne pas inventer d'autres couleurs)
8. **Prioriser la performance mobile** sur l'esthétique desktop

### Commande de démarrage

```bash
# Depuis E:/epiguard/frontend/
npm install
npm run dev
# → http://localhost:3000
```

---

*Document généré le 27 mai 2026 — EpiGuard v1.0 — Hackathon Google Cloud*
