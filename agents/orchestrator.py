from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from agents.triage_bot import TriageBot
from agents.contact_tracer import ContactTracerBot
from agents.stock_alert import StockAlertBot
from agents.report_bot import ReportBot
from config.database import (
    get_active_outbreak,
    get_outbreak,
    get_session,
    upsert_session,
    create_case,
    get_case_by_session,
    update_case,
)
from config.event_bus import publish, subscribe
from config.mcp_mongodb import build_agent_tools, is_mongodb_mcp_enabled, get_mongodb_mcp_status
from config.observability import log_agent_decision, get_observability_status
from datetime import datetime
from dotenv import load_dotenv
import os

load_dotenv()

_gemini_key = os.getenv("GEMINI_API_KEY", "")
if _gemini_key:
    os.environ["GOOGLE_API_KEY"] = _gemini_key
    os.environ.pop("GEMINI_API_KEY", None)

APP_NAME = "epiguard"
MODEL_ID = "gemini-2.5-flash"

INTENT_KEYWORDS = {
    "triage": [
        "patient", "symptôme", "symptome", "triage", "fièvre", "fievre",
        "cas suspect", "malade", "température", "temperature", "saignement",
        "vomissement", "éruption", "eruption", "isolement", "diarrhée", "diarrhee",
    ],
    "contact_tracing": [
        "contact", "traçage", "tracage", "tracing", "famille", "voisin",
        "exposition", "exposé", "expose", "funérailles", "funerailles",
        "chaîne", "chaine", "transmission",
    ],
    "stock": [
        "stock", "epi", "masque", "gants", "gant", "vaccin", "commande",
        "combinaison", "ffp", "équipement", "equipement", "rupture",
        "approvisionnement", "logistique",
    ],
    "rapport": [
        "rapport", "statistique", "stats", "oms", "ministère", "ministere",
        "bilan", "résumé", "resume", "quotidien", "hebdomadaire",
    ],
}


class EpiGuardOrchestrator:

    def __init__(self):
        self.active_outbreak = get_active_outbreak() or {}
        self.triage_bot = TriageBot(self.active_outbreak)
        self.contact_tracer = ContactTracerBot(self.active_outbreak)
        self.stock_alert = StockAlertBot(self.active_outbreak)
        self.report_bot = ReportBot()

        self.session_service = InMemorySessionService()
        self._agent_enabled = {
            "triage": True,
            "contact": True,
            "stock": True,
            "report": True,
        }
        self._agent_activity: dict[str, dict] = {
            "triage": {"action": "En attente", "tasks_today": 0, "last_active": None},
            "contact": {"action": "Surveillance contacts", "tasks_today": 0, "last_active": None},
            "stock": {"action": "Prêt", "tasks_today": 0, "last_active": None},
            "report": {"action": "Rapport J disponible", "tasks_today": 0, "last_active": None},
        }

        self._register_event_handlers()
        pathogene = self.active_outbreak.get("pathogene", "non configuré")
        print(f"[Orchestrator] EpiGuard initialisé — 4 agents — épidémie: {pathogene}")

    def _register_event_handlers(self) -> None:
        subscribe("PatientSuspectEnregistre", self._on_patient_suspect)
        subscribe("StockCritique", self._on_stock_critique)

    async def _on_patient_suspect(self, event: dict) -> None:
        payload = event.get("payload", {})
        if payload.get("niveau_risque") == "ÉLEVÉ":
            self._touch_agent("contact", "Écoute événement — traçage requis")
            print(f"[EventBus] PatientSuspectEnregistre ÉLEVÉ — {payload.get('patient_id')}")

    async def _on_stock_critique(self, event: dict) -> None:
        self._touch_agent("stock", f"Stock critique — {event.get('payload', {}).get('id_stock', '')}")
        print("[EventBus] StockCritique reçu")

    def set_active_outbreak(self, outbreak: dict) -> None:
        self.active_outbreak = outbreak or {}
        self.triage_bot.configure_for_outbreak(self.active_outbreak)
        self.contact_tracer.configure_for_outbreak(self.active_outbreak)
        self.stock_alert.configure_for_outbreak(self.active_outbreak)

    def reload_outbreak(self, id_outbreak: str | None = None) -> dict:
        if id_outbreak:
            outbreak = get_outbreak(id_outbreak)
        else:
            outbreak = get_active_outbreak()
        if outbreak:
            self.set_active_outbreak(outbreak)
        return self.active_outbreak

    def _outbreak_id(self, id_outbreak: str | None = None) -> str | None:
        return id_outbreak or self.active_outbreak.get("id_outbreak")

    def _touch_agent(self, agent_id: str, action: str):
        now = datetime.now().isoformat()
        meta = self._agent_activity.get(agent_id, {})
        meta["action"] = action
        meta["tasks_today"] = meta.get("tasks_today", 0) + 1
        meta["last_active"] = now
        self._agent_activity[agent_id] = meta

    def _agent_status(self, agent_id: str) -> str:
        if not self._agent_enabled.get(agent_id, True):
            return "idle"
        last = self._agent_activity.get(agent_id, {}).get("last_active")
        if not last:
            return "idle"
        try:
            delta = (datetime.now() - datetime.fromisoformat(last)).total_seconds()
            if delta < 30:
                return "active"
        except Exception:
            pass
        return "idle"

    def get_agents_state(self) -> list[dict]:
        catalog = [
            ("triage", "TriageBot", "stethoscope"),
            ("contact", "ContactTracer", "map-pin"),
            ("stock", "StockAlert", "package"),
            ("report", "ReportBot", "file-text"),
        ]
        colors = {
            "triage": "#EF4444",
            "contact": "#10B981",
            "stock": "#F59E0B",
            "report": "#3B82F6",
        }
        out = []
        for aid, name, icon in catalog:
            meta = self._agent_activity.get(aid, {})
            out.append({
                "id": aid,
                "name": name,
                "icon": icon,
                "color": colors[aid],
                "enabled": self._agent_enabled.get(aid, True),
                "status": self._agent_status(aid),
                "action": meta.get("action", "En attente"),
                "tasksToday": meta.get("tasks_today", 0),
            })
        return out

    def toggle_agent(self, agent_id: str, enabled: bool) -> dict:
        if agent_id not in self._agent_enabled:
            raise ValueError(f"Agent inconnu: {agent_id}")
        self._agent_enabled[agent_id] = enabled
        if not enabled:
            self._agent_activity[agent_id]["action"] = "Désactivé"
        return {"id": agent_id, "enabled": enabled}

    @staticmethod
    def _detect_intent(message: str) -> str:
        message_lower = message.lower()
        scores = {}
        for intent, keywords in INTENT_KEYWORDS.items():
            scores[intent] = sum(1 for kw in keywords if kw in message_lower)
        best = max(scores, key=scores.get)
        if scores[best] > 0:
            return best
        return "general"

    def _plan_workflow(self, intent: str, message: str) -> list[str]:
        """Planificateur léger : étapes explicites selon l'intention."""
        pathogene = self.active_outbreak.get("pathogene", "pathogène")
        plans = {
            "triage": ["TriageBot.collect", "TriageBot.score", "TriageBot.save"],
            "contact_tracing": ["ContactTracer.collect", "ContactTracer.save"],
            "stock": ["StockAlert.query" if "analyse" not in message.lower() else "StockAlert.analyze"],
            "rapport": ["ReportBot.generate"],
            "general": ["Orchestrator.respond"],
        }
        plan = plans.get(intent, plans["general"])
        print(f"[Orchestrator] Plan {pathogene}: {' → '.join(plan)}")
        return plan

    def _load_session_state(self, session_id: str, id_outbreak: str | None) -> dict:
        oid = self._outbreak_id(id_outbreak)
        if not oid:
            return {"history": [], "last_triage": {}}
        stored = get_session(session_id, oid)
        if stored:
            return {
                "history": stored.get("history", []),
                "last_triage": stored.get("last_triage", {}),
                "active_case_id": stored.get("active_case_id"),
            }
        return {"history": [], "last_triage": {}}

    def _save_session_state(
        self,
        session_id: str,
        id_outbreak: str | None,
        history: list,
        last_triage: dict,
        active_case_id: str | None = None,
    ) -> None:
        oid = self._outbreak_id(id_outbreak)
        if not oid:
            return
        upsert_session(session_id, oid, {
            "history": history,
            "last_triage": last_triage,
            "active_case_id": active_case_id,
        })

    def _ensure_case(
        self,
        session_id: str,
        id_outbreak: str | None,
        patient_id: str | None = None,
    ) -> str | None:
        oid = self._outbreak_id(id_outbreak)
        if not oid:
            return None
        existing = get_case_by_session(session_id, oid)
        if existing:
            if patient_id and not existing.get("id_patient"):
                update_case(existing["id_case"], {"id_patient": patient_id})
            return existing["id_case"]
        case_id = f"CASE-{int(datetime.now().timestamp())}"
        create_case({
            "id_case": case_id,
            "id_outbreak": oid,
            "session_id": session_id,
            "id_patient": patient_id,
            "statut": "ouvert",
            "agents_impliques": [],
        })
        return case_id

    async def _route_to_agent(
        self,
        intent: str,
        message: str,
        session_id: str,
        id_outbreak: str | None,
        state: dict,
    ) -> dict:
        disabled_msg = (
            "Cet agent est désactivé dans le panneau de contrôle. "
            "Réactivez-le pour reprendre les actions autonomes."
        )
        if intent == "triage":
            if not self._agent_enabled.get("triage", True):
                return self._disabled_agent_response(session_id, "TriageBot", disabled_msg)
            return await self._handle_triage(message, session_id, id_outbreak, state)
        if intent == "contact_tracing":
            if not self._agent_enabled.get("contact", True):
                return self._disabled_agent_response(session_id, "ContactTracerBot", disabled_msg)
            return await self._handle_contact_tracing(message, session_id, id_outbreak, state)
        if intent == "stock":
            if not self._agent_enabled.get("stock", True):
                return self._disabled_agent_response(session_id, "StockAlertBot", disabled_msg)
            return await self._handle_stock(message, session_id, id_outbreak)
        if intent == "rapport":
            if not self._agent_enabled.get("report", True):
                return self._disabled_agent_response(session_id, "ReportBot", disabled_msg)
            return await self._handle_rapport(session_id, id_outbreak)
        return await self._handle_general(message, session_id)

    def _disabled_agent_response(self, session_id: str, agent: str, reponse: str) -> dict:
        return {
            "session_id": session_id,
            "intent": "agent_desactive",
            "agent_utilise": agent,
            "reponse": reponse,
            "actions_declenchees": [],
            "donnees": {},
            "workflow_plan": [],
        }

    async def _handle_triage(
        self,
        message: str,
        session_id: str,
        id_outbreak: str | None,
        state: dict,
    ) -> dict:
        history = state.get("history", [])
        oid = self._outbreak_id(id_outbreak)
        result = await self.triage_bot.run_triage(history, id_outbreak=oid)
        actions = ["triage_patient"]
        workflow = self._plan_workflow("triage", message)

        if result.get("triage_complet"):
            patient_id = result.get("patient_id", "")
            state["last_triage"] = result
            case_id = self._ensure_case(session_id, oid, patient_id)
            print(f"[Orchestrator] Triage terminé — {patient_id} — Risque {result.get('niveau_risque')}")

            if result.get("alerte_creee"):
                actions.append("alerte_creee")

            if result.get("niveau_risque") == "ÉLEVÉ":
                actions.append("contact_tracing_auto")

            if oid:
                await publish(
                    "PatientSuspectEnregistre",
                    result,
                    id_outbreak=oid,
                    agent_source="TriageBot",
                    id_case=case_id,
                )

            reponse = (
                f"Triage terminé pour {result.get('nom', 'le patient')}.\n"
                f"Risque : {result.get('niveau_risque')} — "
                f"Maladie suspectée : {result.get('maladie_suspectee')}\n"
                f"Recommandation : {result.get('recommandation')}"
            )
        else:
            reponse = result.get("reponse_agent", "Veuillez fournir plus d'informations.")

        self._touch_agent("triage", f"Triage {result.get('patient_id', 'en cours')}...")
        return {
            "session_id": session_id,
            "id_outbreak": oid,
            "intent": "triage",
            "agent_utilise": "TriageBot",
            "reponse": reponse,
            "actions_declenchees": actions,
            "workflow_plan": workflow,
            "donnees": result,
            "_state": state,
        }

    async def _handle_contact_tracing(
        self,
        message: str,
        session_id: str,
        id_outbreak: str | None,
        state: dict,
    ) -> dict:
        last = state.get("last_triage", {})
        patient_id = last.get("patient_id", "")
        oid = self._outbreak_id(id_outbreak)

        if not patient_id:
            return {
                "session_id": session_id,
                "id_outbreak": oid,
                "intent": "contact_tracing",
                "agent_utilise": "ContactTracerBot",
                "reponse": (
                    "Aucun patient source identifié pour cette session. "
                    "Veuillez d'abord effectuer un triage ou indiquer "
                    "l'identifiant du patient (ex: PAT-001)."
                ),
                "actions_declenchees": [],
                "workflow_plan": self._plan_workflow("contact_tracing", message),
                "donnees": {},
            }

        history = state.get("history", [])
        contact_messages = [m for m in history if "contact" in m.get("content", "").lower()]
        if not contact_messages:
            contact_messages = history[-3:]

        result = await self.contact_tracer.run_tracing(
            patient_id, contact_messages, id_outbreak=oid,
        )
        actions = ["tracage_contacts"]
        if result.get("alerte_creee"):
            actions.append("alerte_contact_symptomatique")

        if result.get("tracage_complet") and oid:
            await publish(
                "ContactsEnregistres",
                result,
                id_outbreak=oid,
                agent_source="ContactTracerBot",
            )

        if result.get("tracage_complet"):
            reponse = (
                f"Traçage terminé pour {patient_id} — "
                f"{result.get('nombre_contacts', 0)} contact(s) enregistré(s). "
                f"Zones : {', '.join(result.get('zones_affectees', []))}."
            )
        else:
            reponse = result.get("reponse_agent", "Veuillez fournir les informations des contacts.")

        self._touch_agent("contact", f"{result.get('nombre_contacts', 0)} contacts tracés")
        return {
            "session_id": session_id,
            "id_outbreak": oid,
            "intent": "contact_tracing",
            "agent_utilise": "ContactTracerBot",
            "reponse": reponse,
            "actions_declenchees": actions,
            "workflow_plan": self._plan_workflow("contact_tracing", message),
            "donnees": result,
        }

    async def _handle_stock(self, message: str, session_id: str, id_outbreak: str | None) -> dict:
        message_lower = message.lower()
        actions = []
        oid = self._outbreak_id(id_outbreak)

        if any(kw in message_lower for kw in ("analyse", "vérifier", "verifier", "état", "etat", "tous")):
            result = await self.stock_alert.analyze_stocks()
            actions.append("analyse_stocks")
            if result.get("alertes_creees", 0) > 0:
                actions.append("alertes_stocks_creees")
                if oid:
                    await publish(
                        "StockCritique",
                        {"alertes_creees": result.get("alertes_creees", 0)},
                        id_outbreak=oid,
                        agent_source="StockAlertBot",
                    )
            reponse = result.get("message_resume", "Analyse des stocks terminée.")
            donnees = result
        else:
            reponse = await self.stock_alert.run_stock_query(
                [{"role": "user", "content": message}],
            )
            actions.append("requete_stocks")
            donnees = {"reponse_query": reponse}

        self._touch_agent("stock", "Analyse stocks terminée")
        return {
            "session_id": session_id,
            "id_outbreak": oid,
            "intent": "stock",
            "agent_utilise": "StockAlertBot",
            "reponse": reponse,
            "actions_declenchees": actions,
            "workflow_plan": self._plan_workflow("stock", message),
            "donnees": donnees,
        }

    async def _handle_rapport(self, session_id: str, id_outbreak: str | None) -> dict:
        result = await self.report_bot.generate_daily_report()
        oid = self._outbreak_id(id_outbreak)
        if oid and result.get("id_rapport"):
            await publish(
                "RapportGenere",
                {"id_rapport": result.get("id_rapport")},
                id_outbreak=oid,
                agent_source="ReportBot",
            )
        self._touch_agent("report", "Rapport quotidien généré")
        return {
            "session_id": session_id,
            "id_outbreak": oid,
            "intent": "rapport",
            "agent_utilise": "ReportBot",
            "reponse": result.get("rapport_narratif", "Rapport généré."),
            "actions_declenchees": ["rapport_quotidien_genere"],
            "workflow_plan": self._plan_workflow("rapport", ""),
            "donnees": result,
        }

    async def _handle_general(self, message: str, session_id: str) -> dict:
        pathogene = self.active_outbreak.get("pathogene", "épidémies configurables")
        site = self.active_outbreak.get("site_name", "votre établissement")
        fallback = (
            f"Je suis EpiGuard, plateforme de gestion épidémique ({pathogene} — {site}).\n"
            "Je peux vous aider avec :\n"
            f"- Triage de patients suspects ({pathogene})\n"
            "- Traçage des contacts\n"
            "- Suivi des stocks médicaux\n"
            "- Génération de rapports\n\n"
            "Comment puis-je vous aider ?"
        )

        try:
            use_mcp = is_mongodb_mcp_enabled()
            oid = self.active_outbreak.get("id_outbreak")
            tools = build_agent_tools() if use_mcp else []

            if use_mcp:
                instruction = f"""Tu es l'assistant général EpiGuard (épidémie {pathogene} — {site}).
Utilise les outils MongoDB (MCP find/aggregate + outils natifs) pour répondre
avec des données réelles sur stocks, alertes et patients (id_outbreak={oid}).
Documente les décisions via mongodb_write_audit_entry.
Oriente vers triage, contacts, stocks, rapports si besoin. Réponds en français."""
            else:
                instruction = f"""Tu es l'assistant général du système EpiGuard,
plateforme multi-épidémies configurable.

Épidémie active : {pathogene} — Site : {site}

Tu réponds aux questions générales sur le système.
Oriente le soignant vers : triage, traçage contacts, stocks, rapports.
Réponds toujours en français, de manière professionnelle."""

            agent_kwargs = dict(
                name="general_assistant",
                model=MODEL_ID,
                instruction=instruction,
            )
            if tools:
                agent_kwargs["tools"] = tools

            agent = Agent(**agent_kwargs)
            runner = Runner(
                agent=agent,
                app_name=APP_NAME,
                session_service=self.session_service,
            )
            session = await self.session_service.create_session(
                app_name=APP_NAME,
                user_id="soignant",
            )
            content = types.Content(
                role="user",
                parts=[types.Part(text=message)],
            )
            response_text = ""
            async for event in runner.run_async(
                user_id="soignant",
                session_id=session.id,
                new_message=content,
            ):
                if event.is_final_response():
                    if event.content and event.content.parts:
                        response_text = event.content.parts[0].text
            reponse = response_text or fallback
        except Exception as e:
            print(f"[Orchestrator] LLM indisponible, fallback utilisé: {e}")
            reponse = fallback

        return {
            "session_id": session_id,
            "id_outbreak": self._outbreak_id(),
            "intent": "general",
            "agent_utilise": "GeneralAssistant",
            "reponse": reponse,
            "actions_declenchees": [],
            "workflow_plan": self._plan_workflow("general", message),
            "donnees": {},
        }

    async def process_message(
        self,
        message: str,
        session_id: str = "default",
        id_outbreak: str | None = None,
    ) -> dict:
        try:
            if id_outbreak:
                self.reload_outbreak(id_outbreak)

            oid = self._outbreak_id(id_outbreak)
            state = self._load_session_state(session_id, oid)
            history = state.get("history", [])
            history.append({"role": "user", "content": message})

            intent = self._detect_intent(message)
            workflow = self._plan_workflow(intent, message)
            print(f"[Orchestrator] Message — Intent: {intent} — Outbreak: {oid} — Session: {session_id}")

            result = await self._route_to_agent(intent, message, session_id, oid, state)

            log_agent_decision(
                result.get("agent_utilise", "Orchestrator"),
                result.get("intent", intent),
                session_id=session_id,
                id_outbreak=oid,
                intent=intent,
                metadata={
                    "actions": result.get("actions_declenchees", []),
                    "mcp": get_mongodb_mcp_status(),
                    "observability": get_observability_status(),
                },
            )

            if result.get("_state"):
                state = result.pop("_state")
            history.append({"role": "assistant", "content": result.get("reponse", "")})
            state["history"] = history
            self._save_session_state(
                session_id, oid, history,
                state.get("last_triage", {}),
                state.get("active_case_id"),
            )

            if (
                intent == "triage"
                and result.get("donnees", {}).get("niveau_risque") == "ÉLEVÉ"
                and result.get("donnees", {}).get("triage_complet")
            ):
                print("[Orchestrator] Workflow — traçage automatique post-triage ÉLEVÉ")
                contact_result = await self._handle_contact_tracing(
                    "Identifier les contacts du patient", session_id, oid, state,
                )
                result["actions_declenchees"].append("contact_tracing_lance")
                result["donnees"]["contact_tracing"] = contact_result.get("donnees", {})
                result["workflow_plan"].append("ContactTracer.auto")

            result["workflow_plan"] = workflow
            return result

        except Exception as e:
            print(f"[Orchestrator] Erreur: {e}")
            return {
                "session_id": session_id,
                "intent": "erreur",
                "agent_utilise": "Aucun",
                "reponse": f"Une erreur est survenue : {e}",
                "actions_declenchees": [],
                "workflow_plan": [],
                "donnees": {},
            }

    async def run_daily_tasks(self, id_outbreak: str | None = None) -> dict:
        if id_outbreak:
            self.reload_outbreak(id_outbreak)
        print("[Orchestrator] Lancement des tâches quotidiennes...")
        results = {}

        try:
            if self._agent_enabled.get("stock", True):
                results["stocks"] = await self.stock_alert.analyze_stocks()
                self._touch_agent("stock", "Analyse stocks complète")
            else:
                results["stocks"] = {"message": "StockAlert désactivé"}
        except Exception as e:
            results["stocks"] = {"erreur": str(e)}

        try:
            if self._agent_enabled.get("report", True):
                results["rapport"] = await self.report_bot.generate_daily_report()
                self._touch_agent("report", "Rapport J généré")
            else:
                results["rapport"] = {"message": "ReportBot désactivé"}
        except Exception as e:
            results["rapport"] = {"erreur": str(e)}

        return results
