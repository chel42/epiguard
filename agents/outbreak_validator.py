"""OutbreakValidator — vérifie si une région est affectée par une épidémie."""
from __future__ import annotations

import json
import re
from urllib.parse import quote_plus

import httpx
from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from dotenv import load_dotenv
import os

load_dotenv()

_gemini_key = os.getenv("GEMINI_API_KEY", "")
if _gemini_key:
    os.environ["GOOGLE_API_KEY"] = _gemini_key
    os.environ.pop("GEMINI_API_KEY", None)

APP_NAME = "epiguard"
MODEL_ID = "gemini-2.5-flash"


class OutbreakValidator:

    async def _search_web_snippets(self, query: str) -> list[dict]:
        """Recherche légère via DuckDuckGo Instant Answer (sans clé API)."""
        sources = []
        try:
            url = f"https://api.duckduckgo.com/?q={quote_plus(query)}&format=json&no_html=1"
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(url)
                if resp.status_code != 200:
                    return sources
                data = resp.json()
                if data.get("AbstractText"):
                    sources.append({
                        "source": data.get("AbstractSource", "DuckDuckGo"),
                        "url": data.get("AbstractURL", ""),
                        "extrait": data.get("AbstractText", "")[:500],
                    })
                for topic in (data.get("RelatedTopics") or [])[:5]:
                    if isinstance(topic, dict) and topic.get("Text"):
                        sources.append({
                            "source": "DuckDuckGo",
                            "url": topic.get("FirstURL", ""),
                            "extrait": topic.get("Text", "")[:300],
                        })
        except Exception as e:
            print(f"[OutbreakValidator] Recherche web: {e}")
        return sources

    async def _fetch_wikipedia_summary(self, query: str) -> dict | None:
        try:
            url = (
                "https://en.wikipedia.org/api/rest_v1/page/summary/"
                + quote_plus(query.replace(" ", "_"))
            )
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    return {
                        "source": "Wikipedia",
                        "url": data.get("content_urls", {}).get("desktop", {}).get("page", ""),
                        "extrait": (data.get("extract") or "")[:600],
                    }
        except Exception:
            pass
        return None

    async def collect_sources(
        self,
        pathogene: str,
        pays: str,
        region: str,
        ville: str,
    ) -> list[dict]:
        queries = [
            f"{pathogene} outbreak {ville} {pays}",
            f"{pathogene} epidemic {region} {pays}",
            f"{pathogene} {pays} 2025 2026",
        ]
        seen = set()
        sources = []
        for q in queries:
            for s in await self._search_web_snippets(q):
                key = s.get("extrait", "")[:80]
                if key and key not in seen:
                    seen.add(key)
                    sources.append(s)
        wiki = await self._fetch_wikipedia_summary(f"{pathogene} virus")
        if wiki:
            sources.append(wiki)
        return sources[:8]

    async def verifier_declaration(self, declaration: dict) -> dict:
        pathogene = declaration.get("pathogene", "")
        pays = declaration.get("pays", "")
        region = declaration.get("region", "")
        ville = declaration.get("ville", "")

        sources = await self.collect_sources(pathogene, pays, region, ville)
        sources_json = json.dumps(sources, ensure_ascii=False, indent=2)

        instruction = f"""Tu es OutbreakValidator, agent de vérification épidémiologique EpiGuard.
Tu analyses si la région décrite est PLAUSIBLEMENT affectée par le pathogène indiqué,
en t'appuyant UNIQUEMENT sur les sources fournies et tes connaissances générales.

DÉCLARATION UTILISATEUR :
- Pathogène : {pathogene}
- Pays : {pays}
- Région : {region}
- Ville : {ville}
- Notes : {declaration.get('notes', '')}

SOURCES WEB COLLECTÉES :
{sources_json}

Réponds en JSON strict :
{{
  "verdict": "confirmee" | "incertaine" | "non_confirmee",
  "score_confiance": 0-100,
  "message": "explication claire en français pour le superviseur",
  "elements_trouves": ["..."],
  "recommandation": "activer surveillance" | "investigation locale" | "rejeter"
}}

Règles :
- confirmee : sources concordantes ou forte probabilité épidémique dans la zone
- incertaine : signaux faibles ou données insuffisantes — ne pas bloquer, recommander investigation
- non_confirmee : aucun signal crédible — informer l'utilisateur poliment
- Ne jamais affirmer un diagnostic clinique."""

        try:
            agent = Agent(name="outbreak_validator", model=MODEL_ID, instruction=instruction)
            runner = Runner(
                agent=agent,
                app_name=APP_NAME,
                session_service=InMemorySessionService(),
            )
            session = await runner.session_service.create_session(
                app_name=APP_NAME, user_id="superviseur",
            )
            content = types.Content(
                role="user",
                parts=[types.Part(text="Analyse cette déclaration d'épidémie.")],
            )
            response_text = ""
            async for event in runner.run_async(
                user_id="superviseur",
                session_id=session.id,
                new_message=content,
            ):
                if event.is_final_response() and event.content and event.content.parts:
                    response_text = event.content.parts[0].text

            parsed = self._extract_json(response_text)
            if not parsed:
                parsed = self._fallback_verdict(sources, pathogene, ville)

            return {
                "sources_web": sources,
                "verdict": parsed.get("verdict", "incertaine"),
                "score_confiance": parsed.get("score_confiance", 50),
                "verdict_message": parsed.get("message", "Vérification terminée."),
                "elements_trouves": parsed.get("elements_trouves", []),
                "recommandation": parsed.get("recommandation", "investigation locale"),
                "statut_validation": (
                    "confirmee" if parsed.get("verdict") == "confirmee"
                    else "rejetee" if parsed.get("verdict") == "non_confirmee"
                    else "incertaine"
                ),
            }
        except Exception as e:
            print(f"[OutbreakValidator] LLM indisponible: {e}")
            fb = self._fallback_verdict(sources, pathogene, ville)
            verdict = fb.get("verdict", "incertaine")
            return {
                "sources_web": sources,
                **fb,
                "statut_validation": (
                    "confirmee" if verdict == "confirmee"
                    else "rejetee" if verdict == "non_confirmee"
                    else "incertaine"
                ),
            }

    @staticmethod
    def _extract_json(text: str) -> dict | None:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError:
                pass
        return None

    @staticmethod
    def _fallback_verdict(sources: list, pathogene: str, ville: str) -> dict:
        text = " ".join(s.get("extrait", "").lower() for s in sources)
        keywords = [pathogene.lower(), "outbreak", "epidemic", "épidémie", ville.lower()]
        hits = sum(1 for k in keywords if k and k in text)
        if hits >= 2:
            return {
                "verdict": "incertaine",
                "score_confiance": 55,
                "message": (
                    f"Signaux partiels trouvés pour {pathogene} près de {ville}. "
                    "Validation superviseur recommandée."
                ),
                "elements_trouves": [s.get("extrait", "")[:100] for s in sources[:3]],
                "recommandation": "investigation locale",
            }
        return {
            "verdict": "non_confirmee",
            "score_confiance": 25,
            "message": (
                f"Aucune source web crédible ne confirme une épidémie de {pathogene} "
                f"dans la zone {ville}. Vous pouvez tout de même activer une surveillance locale."
            ),
            "elements_trouves": [],
            "recommandation": "rejeter",
        }
