from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from agents.triage_bot import TriageBot
from agents.contact_tracer import ContactTracerBot
from agents.stock_alert import StockAlertBot
from agents.report_bot import ReportBot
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
        "vomissement", "éruption", "eruption", "isolement",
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
        self.triage_bot = TriageBot()
        self.contact_tracer = ContactTracerBot()
        self.stock_alert = StockAlertBot()
        self.report_bot = ReportBot()

        self.session_service = InMemorySessionService()
        self._sessions: dict[str, list[dict]] = {}
        self._last_triage: dict[str, dict] = {}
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

        print("[Orchestrator] EpiGuard initialisé — 4 agents prêts")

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

    # ── Détection d'intention par mots-clés ────────────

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

    # ── Historique de session ──────────────────────────

    def _get_history(self, session_id: str) -> list[dict]:
        if session_id not in self._sessions:
            self._sessions[session_id] = []
        return self._sessions[session_id]

    def _add_to_history(self, session_id: str, role: str, content: str):
        history = self._get_history(session_id)
        history.append({"role": role, "content": content})

    # ── Routage vers le bon agent ─────────────────────

    async def _route_to_agent(self, intent: str, message: str, session_id: str) -> dict:
        disabled_msg = (
            "Cet agent est désactivé dans le panneau de contrôle. "
            "Réactivez-le pour reprendre les actions autonomes."
        )
        if intent == "triage":
            if not self._agent_enabled.get("triage", True):
                return self._disabled_agent_response(session_id, "TriageBot", disabled_msg)
            return await self._handle_triage(message, session_id)
        if intent == "contact_tracing":
            if not self._agent_enabled.get("contact", True):
                return self._disabled_agent_response(session_id, "ContactTracerBot", disabled_msg)
            return await self._handle_contact_tracing(message, session_id)
        if intent == "stock":
            if not self._agent_enabled.get("stock", True):
                return self._disabled_agent_response(session_id, "StockAlertBot", disabled_msg)
            return await self._handle_stock(message, session_id)
        if intent == "rapport":
            if not self._agent_enabled.get("report", True):
                return self._disabled_agent_response(session_id, "ReportBot", disabled_msg)
            return await self._handle_rapport(session_id)
        return await self._handle_general(message, session_id)

    def _disabled_agent_response(self, session_id: str, agent: str, reponse: str) -> dict:
        return {
            "session_id": session_id,
            "intent": "agent_desactive",
            "agent_utilise": agent,
            "reponse": reponse,
            "actions_declenchees": [],
            "donnees": {},
        }

    # ── Handler : Triage ──────────────────────────────

    async def _handle_triage(self, message: str, session_id: str) -> dict:
        history = self._get_history(session_id)
        result = await self.triage_bot.run_triage(history)

        actions = ["triage_patient"]

        if result.get("triage_complet"):
            patient_id = result.get("patient_id", "")
            self._last_triage[session_id] = result
            print(f"[Orchestrator] Triage terminé — {patient_id} — Risque {result.get('niveau_risque')}")

            if result.get("alerte_creee"):
                actions.append("alerte_creee")

            if result.get("niveau_risque") == "ÉLEVÉ":
                actions.append("contact_tracing_auto")
                print(f"[Orchestrator] Risque ÉLEVÉ → lancement automatique du traçage des contacts")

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
            "intent": "triage",
            "agent_utilise": "TriageBot",
            "reponse": reponse,
            "actions_declenchees": actions,
            "donnees": result,
        }

    # ── Handler : Contact Tracing ─────────────────────

    async def _handle_contact_tracing(self, message: str, session_id: str) -> dict:
        last = self._last_triage.get(session_id, {})
        patient_id = last.get("patient_id", "")

        if not patient_id:
            return {
                "session_id": session_id,
                "intent": "contact_tracing",
                "agent_utilise": "ContactTracerBot",
                "reponse": (
                    "Aucun patient source identifié pour cette session. "
                    "Veuillez d'abord effectuer un triage ou indiquer "
                    "l'identifiant du patient (ex: PAT-001)."
                ),
                "actions_declenchees": [],
                "donnees": {},
            }

        history = self._get_history(session_id)
        contact_messages = [m for m in history if "contact" in m.get("content", "").lower()]
        if not contact_messages:
            contact_messages = history[-3:]

        result = await self.contact_tracer.run_tracing(patient_id, contact_messages)

        actions = ["tracage_contacts"]
        if result.get("alerte_creee"):
            actions.append("alerte_contact_symptomatique")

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
            "intent": "contact_tracing",
            "agent_utilise": "ContactTracerBot",
            "reponse": reponse,
            "actions_declenchees": actions,
            "donnees": result,
        }

    # ── Handler : Stocks ──────────────────────────────

    async def _handle_stock(self, message: str, session_id: str) -> dict:
        message_lower = message.lower()
        actions = []

        if any(kw in message_lower for kw in ("analyse", "vérifier", "verifier", "état", "etat", "tous")):
            result = await self.stock_alert.analyze_stocks()
            actions.append("analyse_stocks")
            if result.get("alertes_creees", 0) > 0:
                actions.append("alertes_stocks_creees")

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
            "intent": "stock",
            "agent_utilise": "StockAlertBot",
            "reponse": reponse,
            "actions_declenchees": actions,
            "donnees": donnees,
        }

    # ── Handler : Rapport ─────────────────────────────

    async def _handle_rapport(self, session_id: str) -> dict:
        result = await self.report_bot.generate_daily_report()
        self._touch_agent("report", "Rapport quotidien généré")

        return {
            "session_id": session_id,
            "intent": "rapport",
            "agent_utilise": "ReportBot",
            "reponse": result.get("rapport_narratif", "Rapport généré."),
            "actions_declenchees": ["rapport_quotidien_genere"],
            "donnees": result,
        }

    # ── Handler : Réponse générale (fallback Gemini) ──

    async def _handle_general(self, message: str, session_id: str) -> dict:
        fallback = (
            "Je suis EpiGuard, système de gestion épidémique. "
            "Je peux vous aider avec :\n"
            "- Triage de patients suspects (Ebola/Mpox)\n"
            "- Traçage des contacts\n"
            "- Suivi des stocks médicaux\n"
            "- Génération de rapports\n\n"
            "Comment puis-je vous aider ?"
        )

        try:
            agent = Agent(
                name="general_assistant",
                model=MODEL_ID,
                instruction="""Tu es l'assistant général du système EpiGuard,
plateforme de gestion épidémique pour l'Ebola et le Mpox
en République du Congo.

Tu réponds aux questions générales sur le système.
Si la question concerne un domaine spécifique, oriente
le soignant vers la bonne fonctionnalité :
- Triage de patients
- Traçage des contacts
- Gestion des stocks
- Génération de rapports

Réponds toujours en français, de manière professionnelle.""",
            )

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
            "intent": "general",
            "agent_utilise": "GeneralAssistant",
            "reponse": reponse,
            "actions_declenchees": [],
            "donnees": {},
        }

    # ── Point d'entrée principal ──────────────────────

    async def process_message(self, message: str, session_id: str = "default") -> dict:
        """Traite un message du soignant et le route vers le bon agent.

        Args:
            message: texte libre du soignant.
            session_id: identifiant de session pour maintenir le contexte.

        Returns:
            dict avec session_id, intent, agent_utilise, reponse,
            actions_declenchees, donnees.
        """
        try:
            self._add_to_history(session_id, "user", message)

            intent = self._detect_intent(message)
            print(f"[Orchestrator] Message reçu — Intent: {intent} — Session: {session_id}")

            result = await self._route_to_agent(intent, message, session_id)

            self._add_to_history(session_id, "assistant", result.get("reponse", ""))

            if (
                intent == "triage"
                and result.get("donnees", {}).get("niveau_risque") == "ÉLEVÉ"
                and result.get("donnees", {}).get("triage_complet")
            ):
                print("[Orchestrator] Déclenchement automatique du traçage des contacts...")
                contact_result = await self._handle_contact_tracing(
                    "Identifier les contacts du patient", session_id,
                )
                result["actions_declenchees"].append("contact_tracing_lance")
                result["donnees"]["contact_tracing"] = contact_result.get("donnees", {})

            return result

        except Exception as e:
            print(f"[Orchestrator] Erreur: {e}")
            return {
                "session_id": session_id,
                "intent": "erreur",
                "agent_utilise": "Aucun",
                "reponse": f"Une erreur est survenue : {e}",
                "actions_declenchees": [],
                "donnees": {},
            }

    # ── Tâches automatiques quotidiennes ──────────────

    async def run_daily_tasks(self) -> dict:
        """Lance les tâches quotidiennes automatiques."""
        print("[Orchestrator] Lancement des tâches quotidiennes...")
        results = {}

        try:
            print("[Orchestrator] 1/2 — Analyse des stocks...")
            if self._agent_enabled.get("stock", True):
                results["stocks"] = await self.stock_alert.analyze_stocks()
                self._touch_agent("stock", "Analyse stocks complète")
            else:
                results["stocks"] = {"message": "StockAlert désactivé"}
            stocks = results.get("stocks", {})
            if stocks.get("stocks_critiques") is not None:
                print(
                    f"[Orchestrator] Stocks analysés — "
                    f"{stocks.get('stocks_critiques', 0)} critiques, "
                    f"{stocks.get('alertes_creees', 0)} alertes"
                )
            else:
                print(f"[Orchestrator] Stocks — {stocks.get('message', 'ok')}")
        except Exception as e:
            print(f"[Orchestrator] Erreur analyse stocks: {e}")
            results["stocks"] = {"erreur": str(e)}

        try:
            print("[Orchestrator] 2/2 — Génération du rapport quotidien...")
            if self._agent_enabled.get("report", True):
                results["rapport"] = await self.report_bot.generate_daily_report()
                self._touch_agent("report", "Rapport J généré")
            else:
                results["rapport"] = {"message": "ReportBot désactivé"}
            rapport = results.get("rapport", {})
            if rapport.get("id_rapport"):
                print(f"[Orchestrator] Rapport {rapport['id_rapport']} généré")
            else:
                print(f"[Orchestrator] Rapport — {rapport.get('message', 'ok')}")
        except Exception as e:
            print(f"[Orchestrator] Erreur rapport quotidien: {e}")
            results["rapport"] = {"erreur": str(e)}

        print("[Orchestrator] Tâches quotidiennes terminées")
        return results
