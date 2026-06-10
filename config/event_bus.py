"""Bus d'événements EpiGuard — publication et handlers inter-agents."""
from __future__ import annotations

from datetime import datetime
from typing import Awaitable, Callable, Optional

from config.database import create_event, get_unprocessed_events, mark_event_processed

EventHandler = Callable[[dict], Awaitable[None]]

_HANDLERS: dict[str, list[EventHandler]] = {}


def subscribe(event_type: str, handler: EventHandler) -> None:
    _HANDLERS.setdefault(event_type, []).append(handler)


async def publish(
    event_type: str,
    payload: dict,
    *,
    id_outbreak: str,
    agent_source: str,
    id_case: Optional[str] = None,
) -> str:
    event = {
        "id_event": f"EVT-{int(datetime.now().timestamp() * 1000)}",
        "type": event_type,
        "id_outbreak": id_outbreak,
        "id_case": id_case,
        "agent_source": agent_source,
        "payload": payload,
        "date_event": datetime.now(),
        "traite": False,
    }
    event_id = create_event(event)
    await dispatch_event(event)
    return event_id


async def dispatch_event(event: dict) -> None:
    handlers = _HANDLERS.get(event.get("type"), [])
    for handler in handlers:
        try:
            await handler(event)
        except Exception as e:
            print(f"[EventBus] Erreur handler {event.get('type')}: {e}")
    if event.get("id_event"):
        mark_event_processed(event["id_event"])


async def process_pending_events(id_outbreak: Optional[str] = None, limit: int = 50) -> int:
    events = get_unprocessed_events(id_outbreak=id_outbreak, limit=limit)
    for event in events:
        await dispatch_event(event)
    return len(events)
