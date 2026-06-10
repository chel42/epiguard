# EpiGuard v2 — Plan d'amélioration (implémenté)

## Phase A — Paramétrage multi-épidémies

- Collection MongoDB `outbreaks` avec pathogène, site, R₀, coordonnées carte
- Registre pathogènes JSON (`config/pathogens/`) : Ebola, Mpox, Choléra, Dengue
- API : `GET /outbreaks`, `GET /outbreaks/active`, `POST /outbreaks/{id}/activate`, `GET /outbreaks/{id}/projections`
- Endpoints scopés par `outbreak_id` : dashboard, patients, alertes, chat
- UI dynamique : TopBar, carte, graphique SIR, sélecteur d'épidémie (sidebar / drawer)

## Phase B — Workflows et dossiers

- Collection `cases` : dossier partagé par session / patient
- Plans de workflow explicites dans les réponses API (`workflow_plan`)
- Sessions chat persistées en MongoDB (`sessions`)

## Phase C — Bus d'événements multi-agent

- Collection `events` + module `config/event_bus.py`
- Événements : `PatientSuspectEnregistre`, `ContactsEnregistres`, `StockCritique`, `RapportGenere`
- Handlers orchestrateur pour chaînage inter-agents
- API `GET /events` pour alimenter le feed agents

## Phase D — À poursuivre

- Rôles utilisateurs et audit trail
- Workers async (Celery/ARQ) + WebSocket temps réel
- Mode hors-ligne avec file de sync
- Interop DHIS2 / SMS / multi-tenant national

## Migration base de données

```bash
python scripts/setup_mongodb.py
```

Puis redémarrer l'API Docker ou `uvicorn main:app`.
