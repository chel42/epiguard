# EpiGuard

**AI epidemic crisis command center** — not a chatbot. Specialized Gemini agents (Google ADK) help frontline teams triage patients, trace contacts, monitor PPE stocks, and prioritize alerts on a live dashboard. Data persists in **MongoDB Atlas** via the **MongoDB MCP Server**; critical actions require **human validation**.

Built for the [Google Cloud Rapid Agent Hackathon](https://rapid-agent.devpost.com/) (MongoDB track).

## Features

- **Multi-agent orchestration** — TriageBot, ContactTracerBot, StockAlertBot, ReportBot
- **MongoDB MCP** — agents read/write live epidemic data through ADK `McpToolset`
- **Human-in-the-loop** — stock orders and outbreak activation require clinician approval
- **Crisis UI** — dashboard, map, alerts, validation inbox, agent control panel (React PWA)

## Stack

- Google ADK + Gemini 2.5 Flash
- MongoDB Atlas + MongoDB MCP Server
- FastAPI, Python 3.12
- React, Vite, Tailwind
- Docker Compose

## Quick start

1. Copy environment template and fill in your keys:

   ```bash
   cp .env.example .env
   ```

2. Seed MongoDB (Atlas URI required):

   ```bash
   python scripts/setup_mongodb.py
   ```

3. Run with Docker:

   ```bash
   docker compose up -d --build
   ```

- API: http://localhost:8000  
- Frontend: http://localhost:3000  
- API docs: http://localhost:8000/docs  

## License

MIT — see [LICENSE](LICENSE).
