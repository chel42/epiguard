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

        print("[Orchestrator] EpiGuard initialisé — 4 agents prêts")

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
        if intent == "triage":
            return await self._handle_triage(message, session_id)
        if intent == "contact_tracing":
            return await self._handle_contact_tracing(message, session_id)
        if intent == "stock":
            return await self._handle_stock(message, session_id)
        if intent == "rapport":
            return await self._handle_rapport(session_id)
        return await self._handle_general(message, session_id)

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
            results["stocks"] = await self.stock_alert.analyze_stocks()
            print(
                f"[Orchestrator] Stocks analysés — "
                f"{results['stocks']['stocks_critiques']} critiques, "
                f"{results['stocks']['alertes_creees']} alertes"
            )
        except Exception as e:
            print(f"[Orchestrator] Erreur analyse stocks: {e}")
            results["stocks"] = {"erreur": str(e)}

        try:
            print("[Orchestrator] 2/2 — Génération du rapport quotidien...")
            results["rapport"] = await self.report_bot.generate_daily_report()
            print(f"[Orchestrator] Rapport {results['rapport']['id_rapport']} généré")
        except Exception as e:
            print(f"[Orchestrator] Erreur rapport quotidien: {e}")
            results["rapport"] = {"erreur": str(e)}

        print("[Orchestrator] Tâches quotidiennes terminées")
        return results
