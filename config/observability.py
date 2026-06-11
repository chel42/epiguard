"""Observabilité Arize / OpenInference pour les agents ADK."""
from __future__ import annotations

import os
from datetime import datetime
from typing import Any

_initialized = False


def is_arize_enabled() -> bool:
    return bool(
        os.getenv("ARIZE_SPACE_ID", "").strip()
        and os.getenv("ARIZE_API_KEY", "").strip()
    )


def is_phoenix_enabled() -> bool:
    return bool(os.getenv("PHOENIX_COLLECTOR_ENDPOINT", "").strip())


def get_observability_status() -> dict:
    return {
        "arize": is_arize_enabled(),
        "phoenix": is_phoenix_enabled(),
        "project": os.getenv("ARIZE_PROJECT_NAME", "epiguard"),
        "initialized": _initialized,
    }


def setup_observability() -> bool:
    """Instrumente Google ADK — doit s'exécuter avant les imports google.adk."""
    global _initialized
    if _initialized:
        return True

    try:
        if is_arize_enabled():
            from arize.otel import register
            from openinference.instrumentation.google_adk import GoogleADKInstrumentor

            tracer_provider = register(
                space_id=os.environ["ARIZE_SPACE_ID"],
                api_key=os.environ["ARIZE_API_KEY"],
                project_name=os.getenv("ARIZE_PROJECT_NAME", "epiguard"),
            )
            GoogleADKInstrumentor().instrument(tracer_provider=tracer_provider)
            print("[Observability] Arize AX — tracing ADK activé")
            _initialized = True
            return True

        if is_phoenix_enabled():
            from openinference.instrumentation.google_adk import GoogleADKInstrumentor
            from phoenix.otel import register

            tracer_provider = register(
                project_name=os.getenv("ARIZE_PROJECT_NAME", "epiguard"),
                endpoint=os.environ["PHOENIX_COLLECTOR_ENDPOINT"],
            )
            GoogleADKInstrumentor().instrument(tracer_provider=tracer_provider)
            print("[Observability] Phoenix — tracing ADK activé")
            _initialized = True
            return True

    except Exception as e:
        print(f"[Observability] Init échouée (mode dégradé): {e}")

    return False


def log_agent_decision(
    agent: str,
    action: str,
    *,
    session_id: str | None = None,
    id_outbreak: str | None = None,
    intent: str | None = None,
    metadata: dict | None = None,
) -> None:
    """Journal d'audit local MongoDB (complète Arize pour la démo épidémie)."""
    try:
        from config.database import get_database

        entry = {
            "agent": agent,
            "action": action,
            "session_id": session_id,
            "id_outbreak": id_outbreak,
            "intent": intent,
            "metadata": metadata or {},
            "trace_backend": "arize" if is_arize_enabled() else (
                "phoenix" if is_phoenix_enabled() else "local"
            ),
            "date": datetime.now(),
        }
        get_database().agent_decisions.insert_one(entry)
    except Exception as e:
        print(f"[Observability] Audit local ignoré: {e}")


def trace_agent_span(
    agent: str,
    action: str,
    metadata: dict | None = None,
):
    """Context manager optionnel pour spans manuels."""
    if not _initialized:
        from contextlib import nullcontext
        return nullcontext()

    from opentelemetry import trace

    tracer = trace.get_tracer("epiguard.agents")
    return tracer.start_as_current_span(
        f"epiguard.{agent}",
        attributes={
            "agent.name": agent,
            "agent.action": action,
            **{f"epiguard.{k}": str(v) for k, v in (metadata or {}).items()},
        },
    )


setup_observability()
