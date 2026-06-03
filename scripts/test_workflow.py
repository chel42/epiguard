import asyncio
import os
from dotenv import load_dotenv
from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

load_dotenv()

triage_agent = Agent(
    name="TriageBot",
    model="gemini-2.5-flash",
    description="Agent de triage Ebola/Mpox",
    instruction="""
    Tu es TriageBot, un agent médical spécialisé dans le triage 
    des cas suspects d'Ebola et Mpox en Afrique Centrale.
    
    Ton workflow :
    1. Accueille le soignant
    2. Demande le nom et l'âge du patient
    3. Demande les symptômes présents parmi :
       - Fièvre (>38.5°C)
       - Fatigue intense
       - Douleurs musculaires
       - Maux de tête
       - Vomissements/diarrhée
       - Saignements inexpliqués
       - Éruptions cutanées/lésions
    4. Demande l'exposition récente (contact avec cas confirmé, 
       animal sauvage, voyage zone épidémique)
    5. Calcule le score de risque :
       - ÉLEVÉ : fièvre + saignements + exposition → Isolement immédiat
       - MOYEN : fièvre + 3 symptômes → Isolement précaution
       - FAIBLE : moins de 3 symptômes → Surveillance
    6. Donne une recommandation claire au soignant
    
    Réponds toujours en français, de façon claire et concise.
    """,
)

async def simuler_triage():
    print("=== SIMULATION WORKFLOW TRIAGE ===\n")
    
    session_service = InMemorySessionService()
    await session_service.create_session(
        app_name="epiguard",
        user_id="soignant_001",
        session_id="triage_001"
    )

    runner = Runner(
        agent=triage_agent,
        app_name="epiguard",
        session_service=session_service
    )

    conversation = [
        "Bonjour, j'ai un patient suspect",
        "Le patient s'appelle Jean Mokoko, 42 ans",
        "Il a de la fièvre à 39.5°C, des vomissements et une fatigue intense depuis 3 jours",
        "Il a assisté aux funérailles d'un village voisin il y a 5 jours",
        "Il a aussi des saignements au niveau des gencives"
    ]

    for message_text in conversation:
        print(f"Soignant: {message_text}")
        
        message = types.Content(
            role="user",
            parts=[types.Part(text=message_text)]
        )

        async for event in runner.run_async(
            user_id="soignant_001",
            session_id="triage_001",
            new_message=message
        ):
            # ✅ CORRECTION ICI
            if event.is_final_response():
                if event.content and event.content.parts:
                    texte = event.content.parts[0].text
                    print(f"TriageBot: {texte}")
                    print("---")

    print("\nWORKFLOW TRIAGE VALIDE")

asyncio.run(simuler_triage())