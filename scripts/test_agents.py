import asyncio
import os
from dotenv import load_dotenv
from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

load_dotenv()

# Vérifier la clé API
api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    raise ValueError("GEMINI_API_KEY manquante dans le fichier .env")

print(f"Clé API trouvée: {api_key[:10]}...")

# Créer un agent simple de test
agent_test = Agent(
    name="TestAgent",
    model="gemini-2.5-flash",
    description="Agent de test EpiGuard",
    instruction="""
    Tu es un assistant médical de test pour EpiGuard.
    Réponds en français.
    Quand on te dit bonjour, présente-toi comme l'agent EpiGuard.
    """,
)

async def test_agent():
    print("Test Agent ADK...")
    
    session_service = InMemorySessionService()
    await session_service.create_session(
        app_name="epiguard_test",
        user_id="test_user",
        session_id="session_001"
    )

    runner = Runner(
        agent=agent_test,
        app_name="epiguard_test",
        session_service=session_service
    )

    message = types.Content(
        role="user",
        parts=[types.Part(text="Bonjour, qui es-tu ?")]
    )

    print("Envoi du message à l'agent...")
    async for event in runner.run_async(
        user_id="test_user",
        session_id="session_001",
        new_message=message
    ):
        # Correction : utiliser content au lieu de response
        if event.is_final_response():
            if event.content and event.content.parts:
                texte = event.content.parts[0].text
                print(f"Reponse agent: {texte}")
                print("ADK FONCTIONNE")

asyncio.run(test_agent())