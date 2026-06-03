from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from pydantic import BaseModel, Field
from config.database import (
    get_database,
    get_stocks_critiques,
    get_alertes_actives,
    count_alertes_actives,
    traiter_alerte,
)
from agents.orchestrator import EpiGuardOrchestrator
from datetime import datetime
from dotenv import load_dotenv
import uvicorn
import os

load_dotenv()

_gemini_key = os.getenv("GEMINI_API_KEY", "")
if _gemini_key:
    os.environ["GOOGLE_API_KEY"] = _gemini_key
    os.environ.pop("GEMINI_API_KEY", None)

orchestrator: EpiGuardOrchestrator | None = None


# ── Lifespan ──────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    global orchestrator
    print("[EpiGuard] Démarrage de l'API...")
    orchestrator = EpiGuardOrchestrator()
    print("[EpiGuard] API prête sur le port 8000")
    yield
    print("[EpiGuard] Arrêt de l'API")


# ── App FastAPI ───────────────────────────────────────

app = FastAPI(
    title="EpiGuard API",
    description="Système multi-agent de gestion épidémique (Ebola / Mpox)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Modèles Pydantic ─────────────────────────────────

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    session_id: str = Field(default="default")


class TriageRequest(BaseModel):
    messages: list[dict] = Field(..., min_items=1)
    session_id: str = Field(default="default")


class ContactRequest(BaseModel):
    messages: list[dict] = Field(..., min_items=1)
    session_id: str = Field(default="default")


class AgentToggleRequest(BaseModel):
    enabled: bool = True


# ── 1. GET / ──────────────────────────────────────────

@app.get("/")
async def root():
    return {"message": "EpiGuard API is running", "version": "1.0.0"}


# ── 2. GET /health ────────────────────────────────────

@app.get("/health")
async def health():
    try:
        db = get_database()
        db.list_collection_names()
        mongo_status = "connecté"
    except Exception:
        mongo_status = "déconnecté"

    return {
        "status": "OK" if mongo_status == "connecté" else "DEGRADED",
        "mongodb": mongo_status,
        "agents": 4,
    }


# ── 3. POST /chat ────────────────────────────────────

@app.post("/chat")
async def chat(req: ChatRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")

    try:
        result = await orchestrator.process_message(req.message, req.session_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 4. POST /triage ──────────────────────────────────

@app.post("/triage")
async def triage(req: TriageRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")

    try:
        result = await orchestrator.triage_bot.run_triage(req.messages)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 5. POST /contacts/{patient_id} ───────────────────

@app.post("/contacts/{patient_id}")
async def contact_tracing(patient_id: str, req: ContactRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")

    try:
        result = await orchestrator.contact_tracer.run_tracing(patient_id, req.messages)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 6. GET /stocks ───────────────────────────────────

@app.get("/stocks")
async def stocks():
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")

    try:
        result = await orchestrator.stock_alert.analyze_stocks()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 7. GET /stocks/critiques ─────────────────────────

@app.get("/stocks/critiques")
async def stocks_critiques():
    try:
        critiques = get_stocks_critiques()
        return {"stocks_critiques": critiques, "total": len(critiques)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 8. POST /rapport/quotidien ───────────────────────

@app.post("/rapport/quotidien")
async def rapport_quotidien():
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")

    try:
        result = await orchestrator.report_bot.generate_daily_report()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 9. GET /patients ─────────────────────────────────

@app.get("/patients")
async def patients():
    try:
        db = get_database()
        all_patients = list(db.patients.find({}, {"_id": 0}))
        return {"patients": all_patients, "total": len(all_patients)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 10. GET /alertes ─────────────────────────────────

@app.get("/alertes")
async def alertes(priorite: str | None = None):
    try:
        actives = get_alertes_actives()
        if priorite and priorite.strip().upper() not in ("", "TOUTES", "ALL"):
            p = priorite.strip().upper()
            actives = [a for a in actives if a.get("priorite") == p]
        return {"alertes": actives, "total": len(actives)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.patch("/alertes/{id_alerte}/traiter")
async def traiter_alerte_endpoint(id_alerte: str):
    try:
        ok = traiter_alerte(id_alerte)
        if not ok:
            raise HTTPException(status_code=404, detail="Alerte introuvable")
        return {"id_alerte": id_alerte, "statut": "traitee"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Agents multi-agent ─────────────────────────────

@app.get("/agents")
async def list_agents():
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    return {"agents": orchestrator.get_agents_state()}


@app.post("/agents/{agent_id}/toggle")
async def toggle_agent(agent_id: str, body: AgentToggleRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        result = orchestrator.toggle_agent(agent_id, body.enabled)
        return {"agents": orchestrator.get_agents_state(), **result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# ── 11. GET /dashboard ───────────────────────────────

@app.get("/dashboard")
async def dashboard():
    try:
        db = get_database()

        patients = db.patients.count_documents({})
        contacts = db.contacts.count_documents({"statut_suivi": "en_surveillance"})
        stocks = db.stocks.count_documents(
            {"niveau_alerte": {"$in": ["CRITIQUE", "FAIBLE"]}},
        )
        return {
            "patients_actifs": patients,
            "contacts_surveillance": contacts,
            "stocks_critiques": stocks,
            "alertes_actives": count_alertes_actives(),
            "derniere_mise_a_jour": datetime.now().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Frontend ──────────────────────────────────────────

app.mount("/app", StaticFiles(directory="frontend", html=True), name="frontend")


# ── Uvicorn ───────────────────────────────────────────

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
