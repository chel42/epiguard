from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from pydantic import BaseModel, Field
from config.database import (
    get_database,
    get_stocks_critiques,
    get_alertes_actives,
    traiter_alerte,
    get_active_outbreak,
    get_outbreak,
    list_outbreaks,
    set_active_outbreak,
    list_protocoles,
    list_events,
    list_cases,
    get_patients_by_outbreak,
    get_dashboard_stats,
)
from config.outbreak_utils import compute_sir_projection
from config.pathogen_registry import load_all_pathogens
from config.database import upsert_protocole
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


def _resolve_outbreak_id(outbreak_id: str | None) -> str | None:
    if outbreak_id:
        return outbreak_id
    active = get_active_outbreak()
    return active.get("id_outbreak") if active else None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global orchestrator
    print("[EpiGuard] Démarrage de l'API...")
    for proto in load_all_pathogens():
        try:
            upsert_protocole(proto)
        except Exception as e:
            print(f"[EpiGuard] Protocole {proto.get('maladie')} non chargé: {e}")
    orchestrator = EpiGuardOrchestrator()
    print("[EpiGuard] API prête sur le port 8000")
    yield
    print("[EpiGuard] Arrêt de l'API")


app = FastAPI(
    title="EpiGuard API",
    description="Plateforme multi-agent de gestion épidémique configurable",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    session_id: str = Field(default="default")
    outbreak_id: str | None = Field(default=None)


class TriageRequest(BaseModel):
    messages: list[dict] = Field(..., min_length=1)
    session_id: str = Field(default="default")
    outbreak_id: str | None = Field(default=None)


class ContactRequest(BaseModel):
    messages: list[dict] = Field(..., min_length=1)
    session_id: str = Field(default="default")
    outbreak_id: str | None = Field(default=None)


class AgentToggleRequest(BaseModel):
    enabled: bool = True


class ActivateOutbreakRequest(BaseModel):
    id_outbreak: str


@app.get("/")
async def root():
    active = get_active_outbreak()
    return {
        "message": "EpiGuard API is running",
        "version": "2.0.0",
        "outbreak_active": active.get("pathogene") if active else None,
    }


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
        "outbreak_active": get_active_outbreak(),
    }


# ── Outbreaks ─────────────────────────────────────────

@app.get("/outbreaks")
async def outbreaks_list():
    try:
        items = list_outbreaks()
        active = get_active_outbreak()
        return {
            "outbreaks": items,
            "active": active,
            "total": len(items),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/outbreaks/active")
async def outbreak_active():
    try:
        active = get_active_outbreak()
        if not active:
            raise HTTPException(status_code=404, detail="Aucune épidémie active")
        return active
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/outbreaks/{id_outbreak}")
async def outbreak_detail(id_outbreak: str):
    try:
        ob = get_outbreak(id_outbreak)
        if not ob:
            raise HTTPException(status_code=404, detail="Épidémie introuvable")
        return ob
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/outbreaks/{id_outbreak}/activate")
async def outbreak_activate(id_outbreak: str):
    try:
        if not get_outbreak(id_outbreak):
            raise HTTPException(status_code=404, detail="Épidémie introuvable")
        set_active_outbreak(id_outbreak)
        active = get_outbreak(id_outbreak)
        if orchestrator:
            orchestrator.reload_outbreak(id_outbreak)
        return {"active": active}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/outbreaks/{id_outbreak}/projections")
async def outbreak_projections(id_outbreak: str):
    try:
        ob = get_outbreak(id_outbreak)
        if not ob:
            raise HTTPException(status_code=404, detail="Épidémie introuvable")
        projection = compute_sir_projection(
            cas_initiaux=ob.get("cas_initiaux", 3),
            r0=float(ob.get("r0", 2.1)),
            r0_intervention=float(ob.get("r0_intervention", 0.8)),
            horizon_jours=int(ob.get("horizon_projection_jours", 21)),
        )
        return {
            "id_outbreak": id_outbreak,
            "pathogene": ob.get("pathogene"),
            **projection,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/protocoles")
async def protocoles_list():
    try:
        return {"protocoles": list_protocoles()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/events")
async def events_list(outbreak_id: str | None = Query(default=None)):
    try:
        oid = _resolve_outbreak_id(outbreak_id)
        return {"events": list_events(id_outbreak=oid)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/cases")
async def cases_list(outbreak_id: str | None = Query(default=None)):
    try:
        oid = _resolve_outbreak_id(outbreak_id)
        return {"cases": list_cases(id_outbreak=oid)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Chat & agents ─────────────────────────────────────

@app.post("/chat")
async def chat(req: ChatRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        result = await orchestrator.process_message(
            req.message, req.session_id, req.outbreak_id,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/triage")
async def triage(req: TriageRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        if req.outbreak_id:
            orchestrator.reload_outbreak(req.outbreak_id)
        oid = _resolve_outbreak_id(req.outbreak_id)
        result = await orchestrator.triage_bot.run_triage(req.messages, id_outbreak=oid)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/contacts/{patient_id}")
async def contact_tracing(patient_id: str, req: ContactRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        if req.outbreak_id:
            orchestrator.reload_outbreak(req.outbreak_id)
        oid = _resolve_outbreak_id(req.outbreak_id)
        result = await orchestrator.contact_tracer.run_tracing(
            patient_id, req.messages, id_outbreak=oid,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/stocks")
async def stocks():
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        result = await orchestrator.stock_alert.analyze_stocks()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/stocks/critiques")
async def stocks_critiques(outbreak_id: str | None = Query(default=None)):
    try:
        critiques = get_stocks_critiques()
        if outbreak_id:
            critiques = [s for s in critiques if s.get("id_outbreak") == outbreak_id]
        return {"stocks_critiques": critiques, "total": len(critiques)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/rapport/quotidien")
async def rapport_quotidien(outbreak_id: str | None = Query(default=None)):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        result = await orchestrator.run_daily_tasks(id_outbreak=outbreak_id)
        return result.get("rapport", result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/patients")
async def patients(outbreak_id: str | None = Query(default=None)):
    try:
        oid = _resolve_outbreak_id(outbreak_id)
        all_patients = get_patients_by_outbreak(oid) if oid else list(
            get_database().patients.find({}, {"_id": 0}),
        )
        return {"patients": all_patients, "total": len(all_patients)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/alertes")
async def alertes(
    priorite: str | None = None,
    outbreak_id: str | None = Query(default=None),
):
    try:
        oid = _resolve_outbreak_id(outbreak_id)
        actives = get_alertes_actives(id_outbreak=oid)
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


@app.get("/agents")
async def list_agents():
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    return {
        "agents": orchestrator.get_agents_state(),
        "outbreak_active": orchestrator.active_outbreak,
    }


@app.post("/agents/{agent_id}/toggle")
async def toggle_agent(agent_id: str, body: AgentToggleRequest):
    if not orchestrator:
        raise HTTPException(status_code=503, detail="Orchestrateur non initialisé")
    try:
        result = orchestrator.toggle_agent(agent_id, body.enabled)
        return {"agents": orchestrator.get_agents_state(), **result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/dashboard")
async def dashboard(outbreak_id: str | None = Query(default=None)):
    try:
        oid = _resolve_outbreak_id(outbreak_id)
        stats = get_dashboard_stats(id_outbreak=oid)
        active = get_outbreak(oid) if oid else get_active_outbreak()
        return {
            **stats,
            "outbreak": active,
            "derniere_mise_a_jour": datetime.now().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


app.mount("/app", StaticFiles(directory="frontend", html=True), name="frontend")


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
