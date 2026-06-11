from dotenv import load_dotenv

load_dotenv()

import config.observability  # noqa: F401, E402 — tracing ADK avant google.adk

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
    create_alerte,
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
from agents.outbreak_validator import OutbreakValidator
from config.email_service import get_email_status, smtp_configured
from config.workflows import (
    proposer_commande_stock,
    list_commandes_en_attente,
    get_commande,
    approuver_commande,
    refuser_commande,
    enregistrer_notification,
    traiter_alerte_avec_actions,
    creer_declaration_outbreak,
    get_declaration,
    list_declarations,
    mettre_a_jour_declaration,
    activer_declaration_outbreak,
)
from datetime import datetime
from config.mcp_mongodb import get_mongodb_mcp_status, is_mongodb_mcp_enabled
from config.observability import get_observability_status
import uvicorn
import os

_gemini_key = os.getenv("GEMINI_API_KEY", "")
if _gemini_key:
    os.environ["GOOGLE_API_KEY"] = _gemini_key
    os.environ.pop("GEMINI_API_KEY", None)

orchestrator: EpiGuardOrchestrator | None = None
outbreak_validator = OutbreakValidator()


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
    if is_mongodb_mcp_enabled():
        from config.mcp_mongodb import get_mongodb_mcp_toolset
        get_mongodb_mcp_toolset()

    orchestrator = EpiGuardOrchestrator()
    print("[EpiGuard] API prête sur le port 8000")
    print(f"[EpiGuard] MCP: {get_mongodb_mcp_status()}")
    print(f"[EpiGuard] Observability: {get_observability_status()}")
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


class StockOrderRequest(BaseModel):
    type_commande: str = Field(default="urgence")
    quantite: int | None = Field(default=None, ge=1)
    notes: str = Field(default="")
    email_destinataire: str | None = Field(default=None)
    id_alerte_source: str | None = Field(default=None)


class CommandeDecisionRequest(BaseModel):
    approved_by: str = Field(default="Utilisateur")
    reason: str = Field(default="")


class TraiterAlerteRequest(BaseModel):
    traite_par: str = Field(default="Utilisateur")
    agent: str | None = Field(default=None)
    commentaire: str = Field(default="")


class DeclareOutbreakRequest(BaseModel):
    pathogene: str = Field(..., min_length=2)
    pays: str = Field(..., min_length=2)
    region: str = Field(default="")
    ville: str = Field(..., min_length=2)
    site_name: str = Field(default="")
    latitude: float | None = Field(default=None)
    longitude: float | None = Field(default=None)
    notes: str = Field(default="")
    declared_by: str = Field(default="Utilisateur")


class ActivateDeclarationRequest(BaseModel):
    approved_by: str = Field(default="Superviseur")


class TestEmailRequest(BaseModel):
    to: str = Field(..., min_length=5)
    subject: str = Field(default="[EpiGuard] Test email")
    body: str = Field(default="Ceci est un email de test EpiGuard.")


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
        "email": get_email_status(),
        "mongodb_mcp": get_mongodb_mcp_status(),
        "observability": get_observability_status(),
    }


@app.get("/integrations/status")
async def integrations_status():
    """État MongoDB MCP + Arize (hackathon)."""
    return {
        "mongodb_mcp": get_mongodb_mcp_status(),
        "observability": get_observability_status(),
        "pitch": (
            "Agents Gemini lisent/écrivent via MongoDB MCP ; "
            "Arize trace chaque décision agent pour audit épidémie."
        ),
    }


@app.get("/agent-decisions")
async def agent_decisions(
    outbreak_id: str | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
):
    """Journal d'audit local des décisions agents (complète Arize)."""
    try:
        db = get_database()
        query = {}
        if outbreak_id:
            query["id_outbreak"] = outbreak_id
        items = list(
            db.agent_decisions.find(query, {"_id": 0})
            .sort("date", -1)
            .limit(limit),
        )
        return {"decisions": items, "total": len(items)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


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
        stats = get_dashboard_stats(id_outbreak)
        cas_db = max(
            stats.get("patients_actifs", 0),
            ob.get("cas_initiaux", 1),
        )
        projection = compute_sir_projection(
            cas_initiaux=ob.get("cas_initiaux", 3),
            r0=float(ob.get("r0", 2.1)),
            r0_intervention=float(ob.get("r0_intervention", 0.8)),
            horizon_jours=int(ob.get("horizon_projection_jours", 21)),
            cas_actuels_db=cas_db,
            contacts_suivis=stats.get("contacts_surveillance", 0),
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


@app.post("/stocks/{id_stock}/proposer-commande")
async def proposer_commande(id_stock: str, body: StockOrderRequest):
    """StockAlertBot propose une commande — validation humaine requise."""
    try:
        db = get_database()
        stock = db.stocks.find_one({"id_stock": id_stock}, {"_id": 0})
        if not stock:
            raise HTTPException(status_code=404, detail="Stock introuvable")
        if body.type_commande not in ("urgence", "planifiee"):
            raise HTTPException(status_code=400, detail="type_commande invalide")
        qte = body.quantite or max(
            (stock.get("quantite_maximale", 0) - stock.get("quantite_actuelle", 0)),
            stock.get("quantite_minimum", 10),
            10,
        )
        result = proposer_commande_stock(
            id_stock,
            body.type_commande,
            qte,
            proposed_by="StockAlertBot",
            id_alerte_source=body.id_alerte_source,
            notes=body.notes,
            email_destinataire=body.email_destinataire,
        )
        notif = await enregistrer_notification(
            result["commande"], result["notification"],
        )
        result["id_notification"] = notif["id_notification"]
        result["notification"] = {
            **result["notification"],
            "statut": notif["statut"],
            "erreur_envoi": notif.get("erreur_envoi"),
        }
        return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/stocks/{id_stock}/commander")
async def commander_stock(id_stock: str, body: StockOrderRequest):
    """Alias — redirige vers proposer-commande (workflow avec validation)."""
    return await proposer_commande(id_stock, body)


@app.post("/notifications/test-email")
async def test_email(body: TestEmailRequest):
    """Envoie un email de test (vérifie la config SMTP)."""
    from config.email_service import send_email

    if not smtp_configured():
        raise HTTPException(
            status_code=503,
            detail="SMTP non configuré. Renseignez SMTP_HOST, SMTP_USER, SMTP_PASSWORD dans .env",
        )
    ok, err = await send_email(body.to, body.subject, body.body)
    if not ok:
        raise HTTPException(status_code=502, detail=err or "Échec envoi email")
    return {"ok": True, "to": body.to, "message": "Email envoyé"}


@app.get("/validations/en-attente")
async def validations_en_attente(outbreak_id: str | None = Query(default=None)):
    try:
        oid = _resolve_outbreak_id(outbreak_id)
        commandes = list_commandes_en_attente(oid)
        declarations = [
            d for d in list_declarations(20)
            if d.get("statut_validation") in ("incertaine", "confirmee")
            and not d.get("id_outbreak")
        ]
        return {
            "commandes": commandes,
            "declarations": declarations,
            "total": len(commandes) + len(declarations),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/commandes/{id_commande}")
async def commande_detail(id_commande: str):
    cmd = get_commande(id_commande)
    if not cmd:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    return cmd


@app.post("/commandes/{id_commande}/approuver")
async def approuver_commande_endpoint(id_commande: str, body: CommandeDecisionRequest):
    try:
        result = await approuver_commande(id_commande, approved_by=body.approved_by)
        if orchestrator:
            orchestrator._touch_agent("stock", f"Commande {id_commande} approuvée")
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/commandes/{id_commande}/refuser")
async def refuser_commande_endpoint(id_commande: str, body: CommandeDecisionRequest):
    try:
        result = await refuser_commande(
            id_commande, refused_by=body.approved_by, reason=body.reason,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/outbreaks/declarer")
async def declarer_outbreak(body: DeclareOutbreakRequest):
    try:
        declaration = creer_declaration_outbreak(body.model_dump())
        return {"declaration": declaration}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/outbreaks/declarations/{id_declaration}/verifier")
async def verifier_declaration(id_declaration: str):
    try:
        decl = get_declaration(id_declaration)
        if not decl:
            raise HTTPException(status_code=404, detail="Déclaration introuvable")
        result = await outbreak_validator.verifier_declaration(decl)
        statut = result.get("statut_validation") or (
            "confirmee" if result.get("verdict") == "confirmee"
            else "rejetee" if result.get("verdict") == "non_confirmee"
            else "incertaine"
        )
        mettre_a_jour_declaration(id_declaration, {
            "statut_validation": statut,
            "sources_web": result.get("sources_web", []),
            "verdict": result.get("verdict"),
            "verdict_message": result.get("verdict_message"),
            "score_confiance": result.get("score_confiance", 0),
            "elements_trouves": result.get("elements_trouves", []),
            "recommandation": result.get("recommandation"),
            "date_verification": datetime.now(),
        })
        updated = get_declaration(id_declaration)
        return {"declaration": updated, "analyse": result}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/outbreaks/declarations/{id_declaration}/activer")
async def activer_declaration(id_declaration: str, body: ActivateDeclarationRequest):
    try:
        outbreak = activer_declaration_outbreak(id_declaration, body.approved_by)
        if orchestrator:
            orchestrator.reload_outbreak(outbreak["id_outbreak"])
        return {"outbreak": outbreak, "active": outbreak}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/outbreaks/declarations")
async def list_outbreak_declarations():
    try:
        return {"declarations": list_declarations()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/stocks/critiques")
async def stocks_critiques(outbreak_id: str | None = Query(default=None)):
    try:
        critiques = get_stocks_critiques(outbreak_id)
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
async def traiter_alerte_endpoint(id_alerte: str, body: TraiterAlerteRequest | None = None):
    try:
        actions = None
        if body and body.commentaire:
            actions = [{
                "agent": body.agent or body.traite_par,
                "action": body.commentaire,
                "at": datetime.now().isoformat(),
            }]
        if body:
            ok = traiter_alerte_avec_actions(
                id_alerte,
                traite_par=body.traite_par,
                agent=body.agent,
                actions=actions,
            )
        else:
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
