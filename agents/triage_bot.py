from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from config.database import (
    get_protocole_by_maladie,
    create_patient,
    create_alerte,
)
from datetime import datetime
from dotenv import load_dotenv
import json
import re
import os

load_dotenv()

_gemini_key = os.getenv("GEMINI_API_KEY", "")
if _gemini_key:
    os.environ["GOOGLE_API_KEY"] = _gemini_key
    os.environ.pop("GEMINI_API_KEY", None)

APP_NAME = "epiguard"
MODEL_ID = "gemini-2.5-flash"


class TriageBot:

    def __init__(self):
        self.protocoles = self._load_protocoles()
        self.session_service = InMemorySessionService()

        self.agent = Agent(
            name="triage_bot",
            model=MODEL_ID,
            instruction=self._build_instruction(),
        )

        self.runner = Runner(
            agent=self.agent,
            app_name=APP_NAME,
            session_service=self.session_service,
        )

    # ── Chargement des protocoles OMS ───────────────

    def _load_protocoles(self) -> dict:
        protocoles = {}
        for maladie in ("Ebola", "Mpox"):
            try:
                proto = get_protocole_by_maladie(maladie)
                if proto:
                    protocoles[maladie] = proto
            except RuntimeError:
                protocoles[maladie] = {"maladie": maladie, "erreur": "protocole indisponible"}
        return protocoles

    # ── System prompt avec protocoles injectés ──────

    def _build_instruction(self) -> str:
        protocoles_json = json.dumps(
            self.protocoles, default=str, ensure_ascii=False, indent=2,
        )
        return f"""Tu es TriageBot, agent médical IA du système EpiGuard.
Tu conduis un triage médical conversationnel pour les cas suspects
d'Ebola et de Mpox en Afrique Centrale, en suivant strictement
les protocoles OMS ci-dessous.

═══ PROTOCOLES OMS ═══
{protocoles_json}

═══ PROCESSUS DE TRIAGE ═══
1. IDENTIFICATION — Collecte : nom, âge, sexe, localisation du patient.
2. SYMPTÔMES — Évalue chacun (oui/non + détails) :
   fièvre (+ température), fatigue, vomissements, saignements,
   éruptions cutanées / lésions, douleurs musculaires, maux de tête.
3. EXPOSITION — Détermine le contexte :
   funérailles récentes, contact avec un cas confirmé,
   contact animal sauvage, voyage en zone épidémique.

═══ CALCUL DU SCORE DE RISQUE ═══
• ÉLEVÉ  → fièvre + saignements + exposition confirmée
           Action : isolement immédiat, EPI niveau 4
• MOYEN  → fièvre + ≥ 3 symptômes (sans saignements/exposition combinés)
           Action : isolement de précaution, surveillance renforcée
• FAIBLE → moins de 3 symptômes
           Action : surveillance 48 h

═══ FORMAT DE SORTIE ═══
Quand tu as collecté TOUTES les informations nécessaires, termine
ta réponse par un bloc JSON UNIQUE délimité ainsi :

```json
{{
  "nom": "...",
  "age": 0,
  "sexe": "M ou F",
  "localisation": "...",
  "symptomes": ["..."],
  "temperature": 0.0,
  "exposition": "...",
  "maladie_suspectee": "Ebola ou Mpox",
  "niveau_risque": "ÉLEVÉ ou MOYEN ou FAIBLE",
  "recommandation": "...",
  "isolement_requis": true,
  "notes": "..."
}}
```

RÈGLES IMPORTANTES :
- Pose les questions une par une, de manière professionnelle et empathique.
- Ne produis le bloc JSON que lorsque tu as ASSEZ d'informations.
- Suis les critères OMS ci-dessus pour le score de risque.
- Réponds toujours en français."""

    # ── Génération d'identifiants ───────────────────

    @staticmethod
    def _generate_patient_id() -> str:
        return f"PAT-{int(datetime.now().timestamp())}"

    @staticmethod
    def _generate_alerte_id() -> str:
        return f"ALT-{int(datetime.now().timestamp())}"

    # ── Extraction du JSON depuis la réponse LLM ───

    @staticmethod
    def _extract_json(text: str) -> dict | None:
        patterns = [
            r"```json\s*(\{.*?\})\s*```",
            r"```\s*(\{.*?\})\s*```",
            r"(\{[^{}]*\"nom\"[^{}]*\})",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(1))
                except json.JSONDecodeError:
                    continue
        return None

    # ── Détermination du statut médical ─────────────

    @staticmethod
    def _determine_statut(evaluation: dict) -> str:
        maladie = evaluation.get("maladie_suspectee", "").lower()
        niveau = evaluation.get("niveau_risque", "FAIBLE")
        if niveau in ("ÉLEVÉ", "MOYEN"):
            return f"suspect_{maladie}" if maladie else "suspect"
        return "surveillance"

    # ── Sauvegarde patient + alerte dans MongoDB ────

    def _save_patient(self, evaluation: dict) -> str:
        patient_id = self._generate_patient_id()
        patient = {
            "id_patient": patient_id,
            "nom": evaluation.get("nom", "Inconnu"),
            "age": evaluation.get("age", 0),
            "sexe": evaluation.get("sexe", ""),
            "localisation": evaluation.get("localisation", ""),
            "symptomes": evaluation.get("symptomes", []),
            "temperature": evaluation.get("temperature", 0),
            "exposition": evaluation.get("exposition", ""),
            "statut": self._determine_statut(evaluation),
            "niveau_risque": evaluation.get("niveau_risque", "FAIBLE"),
            "isolement": evaluation.get("isolement_requis", False),
            "agent_triage": "TriageBot",
            "notes": evaluation.get("notes", ""),
        }
        create_patient(patient)
        return patient_id

    def _save_alerte(self, patient_id: str, evaluation: dict) -> bool:
        niveau = evaluation.get("niveau_risque", "FAIBLE")
        if niveau not in ("ÉLEVÉ", "MOYEN"):
            return False

        maladie = evaluation.get("maladie_suspectee", "Indéterminée")
        alerte = {
            "id_alerte": self._generate_alerte_id(),
            "type": "nouveau_cas_suspect",
            "priorite": "URGENTE" if niveau == "ÉLEVÉ" else "HAUTE",
            "message": (
                f"Cas suspect {maladie} — {patient_id} — "
                f"Risque {niveau} — Isolement requis"
            ),
            "destinataire": "Médecin chef",
            "agent_source": "TriageBot",
        }
        create_alerte(alerte)
        return True

    # ── Point d'entrée principal ────────────────────

    async def run_triage(self, conversation_history: list) -> dict:
        """Conduit un triage à partir d'un historique de conversation.

        Args:
            conversation_history: liste de dicts
                {"role": "user", "content": "..."} pour les messages du soignant.

        Returns:
            dict avec patient_id, niveau_risque, recommandation, etc.
            Ou un dict intermédiaire si le triage n'est pas encore complet.
        """
        try:
            session = await self.session_service.create_session(
                app_name=APP_NAME,
                user_id="soignant",
            )

            response_text = ""

            for message in conversation_history:
                if message.get("role") != "user":
                    continue

                content = types.Content(
                    role="user",
                    parts=[types.Part(text=message["content"])],
                )

                async for event in self.runner.run_async(
                    user_id="soignant",
                    session_id=session.id,
                    new_message=content,
                ):
                    if event.is_final_response():
                        if event.content and event.content.parts:
                            response_text = event.content.parts[0].text

            evaluation = self._extract_json(response_text)

            if not evaluation:
                return {
                    "status": "conversation_en_cours",
                    "reponse_agent": response_text,
                    "triage_complet": False,
                }

            patient_id = self._save_patient(evaluation)
            alerte_creee = self._save_alerte(patient_id, evaluation)

            return {
                "patient_id": patient_id,
                "nom": evaluation.get("nom", "Inconnu"),
                "niveau_risque": evaluation.get("niveau_risque", "FAIBLE"),
                "recommandation": evaluation.get("recommandation", ""),
                "isolement_requis": evaluation.get("isolement_requis", False),
                "alerte_creee": alerte_creee,
                "maladie_suspectee": evaluation.get("maladie_suspectee", "Indéterminée"),
                "triage_complet": True,
            }

        except Exception as e:
            raise RuntimeError(f"Erreur lors du triage: {e}")
