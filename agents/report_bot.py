from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from config.database import (
    get_database,
    get_stocks_critiques,
    get_alertes_actives,
    create_rapport,
)
from datetime import datetime
from dotenv import load_dotenv
import json
import os

load_dotenv()

_gemini_key = os.getenv("GEMINI_API_KEY", "")
if _gemini_key:
    os.environ["GOOGLE_API_KEY"] = _gemini_key
    os.environ.pop("GEMINI_API_KEY", None)

APP_NAME = "epiguard"
MODEL_ID = "gemini-2.5-flash"

DESTINATAIRES = ["Ministère Santé Congo", "OMS Bureau Congo"]


class ReportBot:

    def __init__(self):
        self.session_service = InMemorySessionService()

    # ── Collecte des statistiques depuis MongoDB ──────

    @staticmethod
    def _collect_statistics() -> dict:
        """Agrège toutes les données épidémiologiques depuis MongoDB."""
        try:
            db = get_database()

            patients = list(db.patients.find({}, {"_id": 0}))
            cas_suspects = [p for p in patients if p.get("statut", "").startswith("suspect")]
            cas_confirmes = [p for p in patients if p.get("statut") == "confirme"]
            cas_gueris = [p for p in patients if p.get("statut") == "gueri"]
            deces = [p for p in patients if p.get("statut") == "deces"]

            zones = sorted({
                p.get("localisation", "")
                for p in patients
                if p.get("localisation")
            })

            contacts = list(db.contacts.find(
                {"statut_suivi": "en_surveillance"}, {"_id": 0},
            ))

            stocks_crit = get_stocks_critiques()
            alertes = get_alertes_actives()

            return {
                "statistiques": {
                    "nouveaux_cas": len(patients),
                    "cas_confirmes": len(cas_confirmes),
                    "cas_suspects": len(cas_suspects),
                    "cas_gueris": len(cas_gueris),
                    "deces": len(deces),
                    "contacts_suivis": len(contacts),
                    "stocks_critiques": len(stocks_crit),
                    "alertes_actives": len(alertes),
                },
                "zones_affectees": zones,
                "patients": patients,
                "contacts": contacts,
                "stocks_critiques": stocks_crit,
                "alertes": alertes,
            }

        except Exception as e:
            raise RuntimeError(f"Erreur collecte statistiques: {e}")

    # ── Génération du rapport narratif via Gemini ─────

    async def _generer_narratif(self, stats: dict, periode: str) -> str:
        """Demande à Gemini de rédiger le rapport épidémiologique."""
        stats_json = json.dumps(
            stats["statistiques"], ensure_ascii=False, indent=2,
        )
        zones_str = ", ".join(stats["zones_affectees"]) or "Aucune zone identifiée"

        fallback = (
            f"Rapport {periode} — "
            f"{stats['statistiques']['cas_suspects']} cas suspects, "
            f"{stats['statistiques']['cas_confirmes']} confirmés, "
            f"{stats['statistiques']['contacts_suivis']} contacts suivis, "
            f"{stats['statistiques']['stocks_critiques']} stocks critiques. "
            f"Zones : {zones_str}."
        )

        try:
            agent = Agent(
                name="report_writer",
                model=MODEL_ID,
                instruction="""Tu es ReportBot, rédacteur IA de rapports épidémiologiques
pour le système EpiGuard en République du Congo.

Tu rédiges des rapports professionnels destinés au Ministère
de la Santé du Congo et à l'OMS.

RÈGLES :
- Rédige en français, ton formel et factuel.
- Structure le rapport en sections : Situation générale,
  Cas et évolution, Traçage des contacts, Stocks et logistique,
  Recommandations.
- Cite les chiffres exacts fournis.
- Termine par 2-3 recommandations prioritaires.
- Ne dépasse pas 500 mots.""",
            )

            runner = Runner(
                agent=agent,
                app_name=APP_NAME,
                session_service=self.session_service,
            )
            session = await self.session_service.create_session(
                app_name=APP_NAME,
                user_id="systeme",
            )

            prompt = (
                f"Génère un rapport épidémiologique {periode}.\n\n"
                f"STATISTIQUES :\n{stats_json}\n\n"
                f"ZONES AFFECTÉES : {zones_str}\n\n"
                f"STOCKS CRITIQUES : {len(stats['stocks_critiques'])} articles en alerte\n"
                f"ALERTES ACTIVES : {stats['statistiques']['alertes_actives']}"
            )

            content = types.Content(
                role="user",
                parts=[types.Part(text=prompt)],
            )

            response_text = ""
            async for event in runner.run_async(
                user_id="systeme",
                session_id=session.id,
                new_message=content,
            ):
                if event.is_final_response():
                    if event.content and event.content.parts:
                        response_text = event.content.parts[0].text

            return response_text or fallback

        except Exception as e:
            print(f"[ReportBot] LLM indisponible, fallback utilisé: {e}")
            return fallback

    # ── Construction et sauvegarde du rapport ─────────

    def _save_rapport(self, stats: dict, narratif: str, type_rapport: str) -> dict:
        rapport_id = f"RAP-{int(datetime.now().timestamp())}"

        rapport = {
            "id_rapport": rapport_id,
            "type_rapport": type_rapport,
            "date_rapport": datetime.now(),
            "statistiques": stats["statistiques"],
            "zones_affectees": stats["zones_affectees"],
            "rapport_narratif": narratif,
            "statut": "genere",
            "genere_par": "ReportBot",
            "destinataires": DESTINATAIRES,
        }

        create_rapport(rapport)
        print(f"[ReportBot] Rapport {rapport_id} sauvegardé dans MongoDB")
        return rapport

    # ── Rapport quotidien automatique ─────────────────

    async def generate_daily_report(self) -> dict:
        """Génère un rapport quotidien complet."""
        try:
            print("[ReportBot] Collecte des statistiques...")
            stats = self._collect_statistics()

            print(
                f"[ReportBot] Données collectées — "
                f"{stats['statistiques']['cas_suspects']} suspects, "
                f"{stats['statistiques']['contacts_suivis']} contacts, "
                f"{stats['statistiques']['stocks_critiques']} stocks critiques"
            )

            print("[ReportBot] Génération du rapport narratif...")
            narratif = await self._generer_narratif(stats, "quotidien")

            rapport = self._save_rapport(stats, narratif, "quotidien")

            rapport_output = {
                "id_rapport": rapport["id_rapport"],
                "type_rapport": rapport["type_rapport"],
                "date_rapport": rapport["date_rapport"].isoformat(),
                "statistiques": rapport["statistiques"],
                "zones_affectees": rapport["zones_affectees"],
                "rapport_narratif": rapport["rapport_narratif"],
                "statut": rapport["statut"],
                "genere_par": rapport["genere_par"],
                "destinataires": rapport["destinataires"],
            }

            print(f"[ReportBot] Rapport quotidien {rapport['id_rapport']} généré avec succès")
            return rapport_output

        except Exception as e:
            raise RuntimeError(f"Erreur génération rapport quotidien: {e}")

    # ── Rapport personnalisé ──────────────────────────

    async def generate_custom_report(self, periode: str) -> dict:
        """Génère un rapport pour une période personnalisée.

        Args:
            periode: description de la période (ex: "hebdomadaire",
                     "mensuel", "bilan de la semaine 22").
        """
        try:
            print(f"[ReportBot] Génération rapport personnalisé : {periode}")
            stats = self._collect_statistics()

            narratif = await self._generer_narratif(stats, periode)

            rapport = self._save_rapport(stats, narratif, periode)

            rapport_output = {
                "id_rapport": rapport["id_rapport"],
                "type_rapport": rapport["type_rapport"],
                "date_rapport": rapport["date_rapport"].isoformat(),
                "statistiques": rapport["statistiques"],
                "zones_affectees": rapport["zones_affectees"],
                "rapport_narratif": rapport["rapport_narratif"],
                "statut": rapport["statut"],
                "genere_par": rapport["genere_par"],
                "destinataires": rapport["destinataires"],
            }

            print(f"[ReportBot] Rapport '{periode}' {rapport['id_rapport']} généré")
            return rapport_output

        except Exception as e:
            raise RuntimeError(f"Erreur génération rapport {periode}: {e}")
