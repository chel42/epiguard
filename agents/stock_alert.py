from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from config.database import (
    get_database,
    get_stocks_critiques,
    update_stock,
    create_alerte,
    set_stock_niveau_alerte,
)
from config.workflows import (
    proposer_commande_stock,
    enregistrer_notification,
    has_commande_en_attente,
)
from config.mcp_mongodb import build_agent_tools, is_mongodb_mcp_enabled
from config.observability import log_agent_decision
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

SEUIL_JOURS_CRITIQUE = 7
SEUIL_JOURS_FAIBLE = 14


class StockAlertBot:

    def __init__(self, outbreak: dict | None = None):
        self.outbreak = outbreak or {}
        self.session_service = InMemorySessionService()

    def configure_for_outbreak(self, outbreak: dict) -> None:
        self.outbreak = outbreak or {}

    def _pathogen_label(self) -> str:
        return self.outbreak.get("pathogene", "épidémie en cours")

    @staticmethod
    def _db_label() -> str:
        import os
        return os.getenv("MONGODB_DB_NAME", "epiGuard")

    # ── Récupération de tous les stocks ────────────────

    def _get_all_stocks(self) -> list[dict]:
        try:
            db = get_database()
            query = {}
            oid = self.outbreak.get("id_outbreak")
            if oid:
                query["id_outbreak"] = oid
            return list(db.stocks.find(query, {"_id": 0}))
        except Exception as e:
            raise RuntimeError(f"Erreur récupération stocks: {e}")

    # ── Classification d'un stock ──────────────────────

    @staticmethod
    def _classifier_stock(stock: dict) -> str:
        jours = stock.get("jours_restants", 999)
        qte = stock.get("quantite_actuelle", 0)
        qte_min = stock.get("quantite_minimum", 0)

        if jours <= SEUIL_JOURS_CRITIQUE or qte < qte_min:
            return "CRITIQUE"
        if jours <= SEUIL_JOURS_FAIBLE or qte < qte_min * 1.5:
            return "FAIBLE"
        return "OK"

    # ── Génération d'identifiant alerte ────────────────

    @staticmethod
    def _generate_alerte_id() -> str:
        return f"ALT-{int(datetime.now().timestamp())}"

    # ── Création d'alerte pour un stock ────────────────

    def _creer_alerte_stock(self, stock: dict, niveau: str) -> str | None:
        alerte = {
            "id_alerte": self._generate_alerte_id(),
            "id_outbreak": stock.get("id_outbreak"),
            "type": "stock_critique" if niveau == "CRITIQUE" else "stock_faible",
            "priorite": "HAUTE" if niveau == "CRITIQUE" else "MOYENNE",
            "message": (
                f"Stock {niveau} : {stock['nom']} — "
                f"{stock.get('quantite_actuelle', 0)} {stock.get('unite', 'unités')} "
                f"restants ({stock.get('jours_restants', '?')} jours)"
            ),
            "destinataire": "Responsable logistique",
            "agent_source": "StockAlertBot",
            "statut_traitement": "en_attente",
        }
        alerte_id = create_alerte(alerte)
        print(f"[StockAlert] Alerte {niveau} créée pour {stock['nom']}")
        return alerte_id or alerte["id_alerte"]

    # ── Bon de commande pour un stock ──────────────────

    @staticmethod
    def _build_bon_commande_item(stock: dict, niveau: str) -> dict:
        qte_max = stock.get("quantite_maximale", stock.get("quantite_minimum", 0) * 3)
        qte_actuelle = stock.get("quantite_actuelle", 0)
        return {
            "id_stock": stock.get("id_stock", ""),
            "nom": stock.get("nom", ""),
            "categorie": stock.get("categorie", ""),
            "quantite_actuelle": qte_actuelle,
            "quantite_a_commander": max(qte_max - qte_actuelle, 0),
            "unite": stock.get("unite", "unités"),
            "fournisseur": stock.get("fournisseur", "Non spécifié"),
            "urgence": niveau,
            "jours_restants": stock.get("jours_restants", 0),
        }

    # ── Analyse automatique (sans conversation) ───────

    async def analyze_stocks(self) -> dict:
        """Analyse tous les stocks, crée les alertes et génère les bons de commande."""
        try:
            all_stocks = self._get_all_stocks()
            print(f"[StockAlert] Analyse de {len(all_stocks)} stocks...")

            critiques, faibles, ok = [], [], []
            bons_commande = []
            alertes_creees = 0

            propositions = 0
            for stock in all_stocks:
                niveau = self._classifier_stock(stock)
                set_stock_niveau_alerte(stock["id_stock"], niveau)
                stock["niveau_alerte"] = niveau

                if niveau == "CRITIQUE":
                    critiques.append(stock)
                    alerte_id = self._creer_alerte_stock(stock, niveau)
                    alertes_creees += 1
                    item = self._build_bon_commande_item(stock, niveau)
                    bons_commande.append(item)
                    if has_commande_en_attente(stock["id_stock"]):
                        print(
                            f"[StockAlert] Commande en attente existante — "
                            f"skip {stock['id_stock']}"
                        )
                    else:
                        try:
                            qte = max(
                                item["quantite_a_commander"],
                                stock.get("quantite_minimum", 10),
                                10,
                            )
                            result = proposer_commande_stock(
                                stock["id_stock"],
                                "urgence",
                                qte,
                                proposed_by="StockAlertBot",
                                id_alerte_source=alerte_id,
                                notes="Proposition automatique après analyse stocks",
                            )
                            await enregistrer_notification(
                                result["commande"], result["notification"],
                            )
                            propositions += 1
                        except Exception as e:
                            print(f"[StockAlert] Proposition commande échouée: {e}")
                elif niveau == "FAIBLE":
                    faibles.append(stock)
                    self._creer_alerte_stock(stock, niveau)
                    alertes_creees += 1
                    bons_commande.append(self._build_bon_commande_item(stock, niveau))
                else:
                    ok.append(stock)

            resume = await self._generer_resume(critiques, faibles, ok, bons_commande)

            rapport = {
                "stocks_critiques": len(critiques),
                "stocks_faibles": len(faibles),
                "stocks_ok": len(ok),
                "alertes_creees": alertes_creees,
                "propositions_commande": propositions,
                "bons_commande": bons_commande,
                "message_resume": resume,
            }

            print(
                f"[StockAlert] Analyse terminée — "
                f"{len(critiques)} critiques, {len(faibles)} faibles, {len(ok)} OK"
            )
            return rapport

        except Exception as e:
            raise RuntimeError(f"Erreur analyse des stocks: {e}")

    # ── Résumé généré par le LLM ──────────────────────

    async def _generer_resume(
        self,
        critiques: list,
        faibles: list,
        ok: list,
        bons_commande: list,
    ) -> str:
        fallback = (
            f"{len(critiques)} stock(s) critique(s) détecté(s), "
            f"{len(faibles)} stock(s) faible(s). "
            f"{len(bons_commande)} bon(s) de commande urgente(s) généré(s)."
        )

        try:
            agent = Agent(
                name="stock_resume_bot",
                model=MODEL_ID,
                instruction=(
                    "Tu es un assistant logistique médical. "
                    "On te fournit un état des stocks. "
                    "Rédige un résumé concis en français (2-3 phrases max) "
                    "mentionnant les stocks critiques, les actions urgentes et "
                    "les commandes à passer. Sois direct et factuel."
                ),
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
                f"Stocks CRITIQUES ({len(critiques)}) : "
                f"{json.dumps([s.get('nom') for s in critiques], ensure_ascii=False)}\n"
                f"Stocks FAIBLES ({len(faibles)}) : "
                f"{json.dumps([s.get('nom') for s in faibles], ensure_ascii=False)}\n"
                f"Stocks OK ({len(ok)}) : "
                f"{json.dumps([s.get('nom') for s in ok], ensure_ascii=False)}\n"
                f"Bons de commande générés : {len(bons_commande)}"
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
            print(f"[StockAlert] LLM indisponible pour le résumé, fallback utilisé: {e}")
            return fallback

    # ── Réponses conversationnelles sur les stocks ────

    async def run_stock_query(self, messages: list) -> str:
        """Répond aux questions du soignant sur les stocks.

        Args:
            messages: liste de dicts {"role": "user", "content": "..."}.

        Returns:
            La réponse textuelle de l'agent.
        """
        try:
            use_mcp = is_mongodb_mcp_enabled()
            oid = self.outbreak.get("id_outbreak")
            tools = build_agent_tools() if use_mcp else []

            if use_mcp:
                instruction = f"""Tu es StockAlertBot, agent logistique IA du système EpiGuard.
Épidémie : {self._pathogen_label()} (id_outbreak={oid or 'actif'}).

Tu DOIS interroger MongoDB via tes outils (MCP find/aggregate ou outils natifs)
avant de répondre — ne devine jamais les quantités.

Collections utiles : stocks, alertes, patients (base {self._db_label()}).

═══ SEUILS D'ALERTE ═══
• CRITIQUE : jours ≤ {SEUIL_JOURS_CRITIQUE} OU quantité < minimum
• FAIBLE   : jours ≤ {SEUIL_JOURS_FAIBLE} OU quantité < minimum × 1.5

Après chaque décision logistique importante, appelle mongodb_write_audit_entry.
Réponds en français, de façon concise et professionnelle."""
            else:
                all_stocks = self._get_all_stocks()
                stocks_json = json.dumps(
                    all_stocks, default=str, ensure_ascii=False, indent=2,
                )
                instruction = f"""Tu es StockAlertBot, agent logistique IA du système EpiGuard.
Tu réponds aux questions sur les stocks médicaux d'urgence
(EPI, vaccins, consommables) pour la gestion épidémique {self._pathogen_label()}.

═══ STOCKS ACTUELS ═══
{stocks_json}

═══ SEUILS D'ALERTE ═══
• CRITIQUE : jours restants ≤ {SEUIL_JOURS_CRITIQUE} OU quantité < minimum
• FAIBLE   : jours restants ≤ {SEUIL_JOURS_FAIBLE} OU quantité < minimum × 1.5
• OK       : au-dessus des seuils

═══ RÈGLES ═══
- Réponds de façon claire, concise et professionnelle.
- Indique toujours le niveau d'alerte et les jours restants.
- Si un stock est critique, recommande une commande d'urgence.
- Réponds toujours en français."""

            agent_kwargs = dict(
                name="stock_query_bot",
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

            log_agent_decision(
                "StockAlertBot",
                "requete_stocks",
                id_outbreak=self.outbreak.get("id_outbreak"),
                metadata={"mcp": use_mcp, "preview": response_text[:200]},
            )
            return response_text

        except Exception as e:
            raise RuntimeError(f"Erreur requête stocks: {e}")

    # ── Bon de commande global ─────────────────────────

    def generate_bon_commande(self, stocks_critiques: list) -> dict:
        """Génère un bon de commande structuré pour une liste de stocks.

        Args:
            stocks_critiques: liste de dicts stock (depuis MongoDB).

        Returns:
            dict avec les détails du bon de commande.
        """
        items = []
        total_items = 0

        for stock in stocks_critiques:
            niveau = self._classifier_stock(stock)
            item = self._build_bon_commande_item(stock, niveau)
            items.append(item)
            total_items += item["quantite_a_commander"]

        fournisseurs = sorted({s.get("fournisseur", "") for s in stocks_critiques})

        return {
            "id_bon": f"BC-{int(datetime.now().timestamp())}",
            "date_emission": datetime.now().isoformat(),
            "emis_par": "StockAlertBot",
            "nombre_articles": len(items),
            "total_unites_commandees": total_items,
            "fournisseurs_concernes": fournisseurs,
            "articles": items,
            "statut": "en_attente_validation",
        }
