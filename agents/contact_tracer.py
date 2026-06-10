from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from config.database import (
    get_patient,
    create_contact,
    get_contacts_by_patient,
    create_alerte,
)
from datetime import datetime, timedelta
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
DEFAULT_INCUBATION = 21


class ContactTracerBot:

    def __init__(self, outbreak: dict | None = None):
        self.outbreak = outbreak or {}
        self.session_service = InMemorySessionService()
        self._contacts_enregistres: list[dict] = []
        self._id_patient_source: str = ""
        self._zones_affectees: set[str] = set()
        self._alerte_creee = False
        self._id_outbreak: str | None = None

    def configure_for_outbreak(self, outbreak: dict) -> None:
        self.outbreak = outbreak or {}

    def _incubation_days(self) -> int:
        return int(
            self.outbreak.get("periode_incubation_jours")
            or self.outbreak.get("duree_surveillance_contacts_jours")
            or DEFAULT_INCUBATION
        )

    def _pathogen_label(self, patient_info: dict) -> str:
        return (
            patient_info.get("pathogene")
            or self.outbreak.get("pathogene")
            or "pathogène en cours"
        )

    # ── Construction de l'agent avec contexte patient ──

    def _build_agent(self, patient_info: dict) -> Agent:
        patient_json = json.dumps(
            patient_info, default=str, ensure_ascii=False, indent=2,
        )
        instruction = f"""Tu es ContactTracerBot, agent IA du système EpiGuard
spécialisé dans le traçage des contacts épidémiologiques.

═══ PATIENT SOURCE ═══
{patient_json}

═══ TA MISSION ═══
Identifier et collecter les informations de TOUS les contacts
du patient source ci-dessus, pour briser la chaîne de transmission
de {self._pathogen_label(patient_info)}.

═══ INFORMATIONS À COLLECTER PAR CONTACT ═══
Pour chaque contact, tu dois obtenir :
1. Nom complet
2. Âge
3. Téléphone (format +242 XX XXX XXXX)
4. Localisation (quartier / ville)
5. Type de contact : famille, voisin, collègue, soignant, autre
6. Date d'exposition (date du dernier contact avec le patient)
7. Nature du contact : direct (physique), indirect (même lieu),
   funérailles (cérémonie funéraire)
8. Symptômes éventuels déjà développés (oui/non + lesquels)

═══ RÈGLES ═══
- Pose les questions clairement, une par une.
- La période de surveillance est de {self._incubation_days()} jours.
- Demande s'il y a d'autres contacts après chaque enregistrement.

═══ FORMAT DE SORTIE ═══
Quand tu as collecté TOUS les contacts, termine ta réponse
par un bloc JSON UNIQUE contenant la liste complète :

```json
{{
  "contacts": [
    {{
      "nom": "...",
      "age": 0,
      "telephone": "+242 ...",
      "localisation": "...",
      "type_contact": "famille|voisin|collègue|soignant|autre",
      "date_exposition": "YYYY-MM-DD",
      "nature_contact": "direct|indirect|funérailles",
      "symptomes_developpes": false,
      "symptomes_liste": []
    }}
  ]
}}
```

IMPORTANT :
- Ne produis le JSON que lorsque le soignant confirme qu'il n'y a
  plus d'autres contacts à déclarer.
- Réponds toujours en français."""

        return Agent(
            name="contact_tracer_bot",
            model=MODEL_ID,
            instruction=instruction,
        )

    # ── Génération d'identifiants ──────────────────────

    @staticmethod
    def _generate_contact_id() -> str:
        return f"CON-{int(datetime.now().timestamp())}"

    @staticmethod
    def _generate_alerte_id() -> str:
        return f"ALT-{int(datetime.now().timestamp())}"

    # ── Extraction JSON depuis la réponse LLM ─────────

    @staticmethod
    def _extract_json(text: str) -> dict | None:
        patterns = [
            r"```json\s*(\{.*?\})\s*```",
            r"```\s*(\{.*?\})\s*```",
            r"(\{[^{}]*\"contacts\"\s*:\s*\[.*?\]\s*\})",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(1))
                except json.JSONDecodeError:
                    continue
        return None

    # ── Calcul des jours de surveillance restants ──────

    def _calculer_jours_restants(self, date_exposition_str: str) -> int:
        try:
            date_expo = datetime.strptime(date_exposition_str, "%Y-%m-%d")
        except (ValueError, TypeError):
            date_expo = datetime.now()

        jours_ecoules = (datetime.now() - date_expo).days
        restants = self._incubation_days() - jours_ecoules
        return max(restants, 0)

    # ── Sauvegarde d'un contact dans MongoDB ───────────

    def _save_contact(self, contact_data: dict, id_patient_source: str) -> dict:
        contact_id = self._generate_contact_id()
        jours_restants = self._calculer_jours_restants(
            contact_data.get("date_exposition", ""),
        )

        localisation = contact_data.get("localisation", "")
        if localisation:
            self._zones_affectees.add(localisation)

        has_symptomes = contact_data.get("symptomes_developpes", False)
        statut = "symptomatique" if has_symptomes else "en_surveillance"

        try:
            date_expo_str = contact_data.get("date_exposition", "")
            date_expo = datetime.strptime(date_expo_str, "%Y-%m-%d")
        except (ValueError, TypeError):
            date_expo = datetime.now()

        contact = {
            "id_contact": contact_id,
            "id_outbreak": self._id_outbreak,
            "id_patient_source": id_patient_source,
            "nom": contact_data.get("nom", "Inconnu"),
            "age": contact_data.get("age", 0),
            "telephone": contact_data.get("telephone", ""),
            "localisation": localisation,
            "type_contact": contact_data.get("type_contact", "autre"),
            "date_exposition": date_expo,
            "statut_suivi": statut,
            "jours_restants": jours_restants,
            "symptomes_developpes": has_symptomes,
        }
        create_contact(contact)
        print(f"[ContactTracer] Contact enregistré : {contact_id} — {contact['nom']}")

        saved = {
            "id_contact": contact_id,
            "nom": contact["nom"],
            "telephone": contact["telephone"],
            "type_contact": contact["type_contact"],
            "jours_surveillance_restants": jours_restants,
            "statut": statut,
        }
        self._contacts_enregistres.append(saved)

        if has_symptomes:
            self._create_alerte_symptomes(contact_id, contact, id_patient_source)

        return saved

    # ── Alerte si un contact développe des symptômes ──

    def _create_alerte_symptomes(self, contact_id: str, contact: dict, id_patient_source: str):
        alerte = {
            "id_alerte": self._generate_alerte_id(),
            "id_outbreak": self._id_outbreak,
            "type": "contact_symptomatique",
            "priorite": "URGENTE",
            "message": (
                f"Contact {contact_id} ({contact['nom']}) du patient "
                f"{id_patient_source} présente des symptômes — "
                f"Triage immédiat requis"
            ),
            "destinataire": "Médecin chef",
            "agent_source": "ContactTracerBot",
        }
        create_alerte(alerte)
        self._alerte_creee = True
        print(f"[ContactTracer] ALERTE créée pour contact symptomatique {contact_id}")

    # ── Point d'entrée principal ───────────────────────

    async def run_tracing(
        self,
        id_patient: str,
        messages: list,
        id_outbreak: str | None = None,
    ) -> dict:
        """Lance le traçage des contacts pour un patient source.

        Args:
            id_patient: identifiant du patient source (ex: PAT-001).
            messages: liste de dicts {"role": "user", "content": "..."}.

        Returns:
            dict avec la liste des contacts enregistrés ou la réponse
            intermédiaire si la collecte n'est pas terminée.
        """
        self._id_patient_source = id_patient
        self._id_outbreak = id_outbreak
        self._contacts_enregistres = []
        self._zones_affectees = set()
        self._alerte_creee = False

        try:
            patient = get_patient(id_patient)
            if not patient:
                return {
                    "erreur": f"Patient {id_patient} introuvable dans la base",
                    "tracage_complet": False,
                }

            print(f"[ContactTracer] Début du traçage pour {id_patient} — {patient.get('nom')}")

            agent = self._build_agent(patient)
            runner = Runner(
                agent=agent,
                app_name=APP_NAME,
                session_service=self.session_service,
            )

            session = await self.session_service.create_session(
                app_name=APP_NAME,
                user_id="soignant",
            )

            response_text = ""

            for message in messages:
                if message.get("role") != "user":
                    continue

                content = types.Content(
                    role="user",
                    parts=[types.Part(text=message["content"])],
                )

                async for event in runner.run_async(
                    user_id="soignant",
                    session_id=session.id,
                    new_message=content,
                ):
                    if event.is_final_response():
                        if event.content and event.content.parts:
                            response_text = event.content.parts[0].text

            parsed = self._extract_json(response_text)

            if not parsed or "contacts" not in parsed:
                return {
                    "id_patient_source": id_patient,
                    "status": "conversation_en_cours",
                    "reponse_agent": response_text,
                    "tracage_complet": False,
                }

            for contact_data in parsed["contacts"]:
                self._save_contact(contact_data, id_patient)

            print(
                f"[ContactTracer] Traçage terminé : "
                f"{len(self._contacts_enregistres)} contacts enregistrés"
            )

            return self.get_contacts_summary()

        except Exception as e:
            raise RuntimeError(f"Erreur lors du traçage des contacts: {e}")

    # ── Résumé de la chaîne de transmission ────────────

    def get_contacts_summary(self) -> dict:
        """Retourne le résumé structuré de tous les contacts enregistrés."""
        return {
            "id_patient_source": self._id_patient_source,
            "nombre_contacts": len(self._contacts_enregistres),
            "contacts": self._contacts_enregistres,
            "zones_affectees": sorted(self._zones_affectees),
            "alerte_creee": self._alerte_creee,
            "tracage_complet": True,
        }
