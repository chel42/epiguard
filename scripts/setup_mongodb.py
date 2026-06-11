from pymongo import MongoClient, GEOSPHERE, ASCENDING
from dotenv import load_dotenv
from datetime import datetime, timedelta
import os

load_dotenv()

client = MongoClient(os.getenv("MONGODB_URI"))
db = client[os.getenv("MONGODB_DB_NAME")]

print("🚀 Configuration MongoDB EpiGuard...\n")

OB_EBOLA = "OB-EBOLA-BZV"
OB_MPOX = "OB-MPOX-BZV"
OB_CHOLERA = "OB-CHOLERA-NORD"

# ================================
# 0. COLLECTION OUTBREAKS
# ================================
db.outbreaks.drop()
db.outbreaks.create_index([("id_outbreak", ASCENDING)], unique=True)
db.outbreaks.create_index([("est_active", ASCENDING)])

outbreaks = [
    {
        "id_outbreak": OB_EBOLA,
        "pathogene": "Ebola",
        "id_protocole": "PROT-EBOLA-001",
        "site_name": "Hôpital Central",
        "ville": "Brazzaville",
        "pays": "République du Congo",
        "region": "Pool",
        "latitude": -4.2634,
        "longitude": 15.2832,
        "zoom": 13,
        "statut": "epidemie_active",
        "est_active": True,
        "r0": 2.1,
        "r0_intervention": 0.8,
        "periode_incubation_jours": 21,
        "duree_surveillance_contacts_jours": 21,
        "cas_initiaux": 3,
        "horizon_projection_jours": 21,
        "date_debut": datetime.now() - timedelta(days=14),
    },
    {
        "id_outbreak": OB_MPOX,
        "pathogene": "Mpox",
        "id_protocole": "PROT-MPOX-001",
        "site_name": "Centre de traitement Mpox",
        "ville": "Pointe-Noire",
        "pays": "République du Congo",
        "region": "Kouilou",
        "latitude": -4.7692,
        "longitude": 11.8664,
        "zoom": 12,
        "statut": "alerte",
        "est_active": False,
        "r0": 1.4,
        "r0_intervention": 0.6,
        "periode_incubation_jours": 21,
        "duree_surveillance_contacts_jours": 21,
        "cas_initiaux": 2,
        "horizon_projection_jours": 21,
        "date_debut": datetime.now() - timedelta(days=7),
    },
    {
        "id_outbreak": OB_CHOLERA,
        "pathogene": "Choléra",
        "id_protocole": "PROT-CHOLERA-001",
        "site_name": "District Sanitaire Nord",
        "ville": "Ouesso",
        "pays": "République du Congo",
        "region": "Sangha",
        "latitude": 1.6136,
        "longitude": 16.0517,
        "zoom": 11,
        "statut": "surveillance",
        "est_active": False,
        "r0": 1.8,
        "r0_intervention": 0.5,
        "periode_incubation_jours": 5,
        "duree_surveillance_contacts_jours": 5,
        "cas_initiaux": 5,
        "horizon_projection_jours": 14,
        "date_debut": datetime.now() - timedelta(days=3),
    },
]

db.outbreaks.insert_many(outbreaks)
print(f"✅ Collection 'outbreaks' créée avec {len(outbreaks)} entrées")

# ================================
# 1. COLLECTION PATIENTS
# ================================
db.patients.drop()
db.patients.create_index([("id_patient", ASCENDING)], unique=True)
db.patients.create_index([("statut", ASCENDING)])

patients = [
    {
        "id_patient": "PAT-001",
        "id_outbreak": OB_EBOLA,
        "pathogene": "Ebola",
        "nom": "Jean Mokoko",
        "age": 42,
        "sexe": "M",
        "localisation": "Brazzaville - Quartier Bacongo",
        "symptomes": ["fièvre", "vomissements", "saignements", "fatigue"],
        "temperature": 39.5,
        "exposition": "funérailles village voisin",
        "date_admission": datetime.now() - timedelta(days=1),
        "statut": "suspect_ebola",
        "niveau_risque": "ÉLEVÉ",
        "isolement": True,
        "agent_triage": "TriageBot",
        "notes": "Contact funérailles il y a 5 jours"
    },
    {
        "id_patient": "PAT-002",
        "id_outbreak": OB_EBOLA,
        "pathogene": "Mpox",
        "nom": "Marie Bouanga",
        "age": 28,
        "sexe": "F",
        "localisation": "Brazzaville - Poto-Poto",
        "symptomes": ["fièvre", "éruptions_cutanées", "fatigue"],
        "temperature": 38.8,
        "exposition": "contact_cas_confirme_mpox",
        "date_admission": datetime.now(),
        "statut": "suspect_mpox",
        "niveau_risque": "MOYEN",
        "isolement": True,
        "agent_triage": "TriageBot",
        "notes": "Lésions cutanées sur bras et visage"
    },
    {
        "id_patient": "PAT-003",
        "id_outbreak": OB_MPOX,
        "pathogene": "Mpox",
        "nom": "Paul Elenga",
        "age": 55,
        "sexe": "M",
        "localisation": "Pointe-Noire",
        "symptomes": ["fièvre", "maux_de_tête"],
        "temperature": 38.2,
        "exposition": "aucune_connue",
        "date_admission": datetime.now(),
        "statut": "surveillance",
        "niveau_risque": "FAIBLE",
        "isolement": False,
        "agent_triage": "TriageBot",
        "notes": "Surveillance 48h recommandée"
    }
]

db.patients.insert_many(patients)
print(f"✅ Collection 'patients' créée avec {len(patients)} entrées")

# ================================
# 2. COLLECTION CONTACTS
# ================================
db.contacts.drop()
db.contacts.create_index([("id_patient_source", ASCENDING)])
db.contacts.create_index([("statut_suivi", ASCENDING)])

contacts = [
    {
        "id_contact": "CON-001",
        "id_outbreak": OB_EBOLA,
        "id_patient_source": "PAT-001",
        "nom": "Sylvie Moukala",
        "age": 38,
        "telephone": "+242 06 xxx xxxx",
        "localisation": "Brazzaville - Bacongo",
        "coordonnees": {"type": "Point", "coordinates": [15.2832, -4.2634]},
        "type_contact": "famille",
        "date_exposition": datetime.now() - timedelta(days=3),
        "statut_suivi": "en_surveillance",
        "jours_restants": 18,
        "symptomes_developpes": False,
        "alerte_envoyee": True
    },
    {
        "id_contact": "CON-002",
        "id_outbreak": OB_EBOLA,
        "id_patient_source": "PAT-001",
        "nom": "Roger Boundza",
        "age": 45,
        "telephone": "+242 05 xxx xxxx",
        "localisation": "Brazzaville - Moungali",
        "coordonnees": {"type": "Point", "coordinates": [15.2910, -4.2580]},
        "type_contact": "voisin",
        "date_exposition": datetime.now() - timedelta(days=5),
        "statut_suivi": "en_surveillance",
        "jours_restants": 16,
        "symptomes_developpes": False,
        "alerte_envoyee": True
    },
    {
        "id_contact": "CON-003",
        "id_outbreak": OB_EBOLA,
        "id_patient_source": "PAT-002",
        "nom": "Ange Matsiona",
        "age": 22,
        "telephone": "+242 06 xxx xxxx",
        "localisation": "Brazzaville - Poto-Poto",
        "coordonnees": {"type": "Point", "coordinates": [15.2756, -4.2701]},
        "type_contact": "collègue",
        "date_exposition": datetime.now() - timedelta(days=2),
        "statut_suivi": "en_surveillance",
        "jours_restants": 19,
        "symptomes_developpes": False,
        "alerte_envoyee": True
    }
]

db.contacts.insert_many(contacts)
print(f"✅ Collection 'contacts' créée avec {len(contacts)} entrées")

# ================================
# 3. COLLECTION STOCKS
# ================================
db.stocks.drop()
db.stocks.create_index([("categorie", ASCENDING)])
db.stocks.create_index([("niveau_alerte", ASCENDING)])

stocks = [
    {
        "id_stock": "STK-001",
        "id_outbreak": OB_EBOLA,
        "nom": "Combinaisons EPI niveau 4",
        "categorie": "EPI",
        "quantite_actuelle": 45,
        "quantite_minimum": 50,
        "quantite_maximale": 200,
        "unite": "pièces",
        "niveau_alerte": "CRITIQUE",
        "consommation_journaliere": 8,
        "jours_restants": 5,
        "fournisseur": "MSF Congo",
        "derniere_commande": datetime.now() - timedelta(days=10),
        "localisation_stock": "Hôpital Central Brazzaville"
    },
    {
        "id_stock": "STK-002",
        "id_outbreak": OB_EBOLA,
        "nom": "Gants nitrile stériles",
        "categorie": "EPI",
        "quantite_actuelle": 320,
        "quantite_minimum": 100,
        "quantite_maximale": 1000,
        "unite": "paires",
        "niveau_alerte": "OK",
        "consommation_journaliere": 25,
        "jours_restants": 12,
        "fournisseur": "OMS Congo",
        "derniere_commande": datetime.now() - timedelta(days=5),
        "localisation_stock": "Hôpital Central Brazzaville"
    },
    {
        "id_stock": "STK-003",
        "id_outbreak": OB_EBOLA,
        "nom": "Masques FFP3",
        "categorie": "EPI",
        "quantite_actuelle": 80,
        "quantite_minimum": 100,
        "quantite_maximale": 500,
        "unite": "pièces",
        "niveau_alerte": "FAIBLE",
        "consommation_journaliere": 15,
        "jours_restants": 5,
        "fournisseur": "UNICEF Congo",
        "derniere_commande": datetime.now() - timedelta(days=7),
        "localisation_stock": "Hôpital Central Brazzaville"
    },
    {
        "id_stock": "STK-004",
        "id_outbreak": OB_MPOX,
        "nom": "Vaccin Mpox (MVA-BN)",
        "categorie": "VACCIN",
        "quantite_actuelle": 120,
        "quantite_minimum": 50,
        "quantite_maximale": 500,
        "unite": "doses",
        "niveau_alerte": "OK",
        "consommation_journaliere": 10,
        "jours_restants": 12,
        "fournisseur": "Ministère Santé Congo",
        "derniere_commande": datetime.now() - timedelta(days=3),
        "localisation_stock": "Hôpital Central Brazzaville"
    },
    {
        "id_stock": "STK-005",
        "id_outbreak": OB_EBOLA,
        "nom": "Solution hydroalcoolique",
        "categorie": "HYGIENE",
        "quantite_actuelle": 30,
        "quantite_minimum": 50,
        "quantite_maximale": 200,
        "unite": "litres",
        "niveau_alerte": "CRITIQUE",
        "consommation_journaliere": 8,
        "jours_restants": 3,
        "fournisseur": "Local",
        "derniere_commande": datetime.now() - timedelta(days=15),
        "localisation_stock": "Hôpital Central Brazzaville"
    }
]

db.stocks.insert_many(stocks)
print(f"✅ Collection 'stocks' créée avec {len(stocks)} entrées")

# ================================
# 4. COLLECTION PROTOCOLES OMS
# ================================
db.protocoles_oms.drop()

protocoles = [
    {
        "id_protocole": "PROT-EBOLA-001",
        "maladie": "Ebola",
        "version": "2024",
        "source": "OMS",
        "symptomes_principaux": [
            "fièvre soudaine (>38.5°C)",
            "fatigue intense",
            "douleurs musculaires",
            "maux de tête",
            "vomissements",
            "diarrhée",
            "éruptions cutanées",
            "saignements internes/externes"
        ],
        "criteres_isolement": "Isolement immédiat si fièvre + saignements + exposition",
        "niveau_epi_requis": "Niveau 4 (combinaison complète)",
        "periode_incubation_jours": 21,
        "taux_letalite": "25-90%",
        "mesures_urgentes": [
            "Isolement strict immédiat",
            "Notification autorités sanitaires",
            "Traçage contacts 21 jours",
            "EPI niveau 4 obligatoire"
        ],
        "score_risque": {
            "ÉLEVÉ": "fièvre + saignements + exposition confirmée",
            "MOYEN": "fièvre + 3 symptômes sans exposition confirmée",
            "FAIBLE": "moins de 3 symptômes"
        }
    },
    {
        "id_protocole": "PROT-MPOX-001",
        "maladie": "Mpox",
        "version": "2024",
        "source": "OMS",
        "symptomes_principaux": [
            "fièvre",
            "ganglions lymphatiques enflés",
            "éruptions cutanées",
            "lésions vésiculaires",
            "fatigue",
            "douleurs musculaires"
        ],
        "criteres_isolement": "Isolement si éruptions + fièvre + contact confirmé",
        "niveau_epi_requis": "Niveau 2 (masque FFP2, gants, blouse)",
        "periode_incubation_jours": 21,
        "taux_letalite": "1-10%",
        "mesures_urgentes": [
            "Isolement précaution",
            "Vaccination contacts proches",
            "Traçage contacts 21 jours",
            "Éviter contact lésions"
        ],
        "score_risque": {
            "ÉLEVÉ": "éruptions + fièvre + contact confirmé",
            "MOYEN": "éruptions sans fièvre ou fièvre sans éruptions",
            "FAIBLE": "symptômes isolés sans exposition"
        }
    }
]

db.protocoles_oms.insert_many(protocoles)
print(f"✅ Collection 'protocoles_oms' créée avec {len(protocoles)} entrées")

# ================================
# 5. COLLECTION RAPPORTS
# ================================
db.rapports.drop()
db.rapports.create_index([("date_rapport", ASCENDING)])
db.rapports.create_index([("type_rapport", ASCENDING)])

rapports = [
    {
        "id_rapport": "RAP-001",
        "type_rapport": "quotidien",
        "date_rapport": datetime.now(),
        "periode": "24h",
        "statistiques": {
            "nouveaux_cas": 2,
            "cas_confirmes": 1,
            "cas_suspects": 2,
            "cas_gueris": 0,
            "deces": 0,
            "contacts_suivis": 3,
            "stocks_critiques": 2
        },
        "zones_affectees": ["Brazzaville - Bacongo", "Brazzaville - Poto-Poto"],
        "statut": "soumis_ministere",
        "genere_par": "ReportBot",
        "destinataires": ["Ministère Santé Congo", "OMS Bureau Congo"]
    }
]

db.rapports.insert_many(rapports)
print(f"✅ Collection 'rapports' créée avec {len(rapports)} entrées")

# ================================
# 6. COLLECTION ALERTES
# ================================
db.alertes.drop()

alertes = [
    {
        "id_alerte": "ALT-001",
        "id_outbreak": OB_EBOLA,
        "type": "stock_critique",
        "priorite": "HAUTE",
        "message": "Stock CRITIQUE : Combinaisons EPI niveau 4 — 5 jours restants",
        "type": "stock_critique",
        "date_alerte": datetime.now(),
        "statut": "non_traitee",
        "destinataire": "Responsable logistique",
        "agent_source": "StockAlertBot"
    },
    {
        "id_alerte": "ALT-002",
        "id_outbreak": OB_EBOLA,
        "type": "nouveau_cas_suspect",
        "priorite": "URGENTE",
        "message": "Nouveau cas suspect Ebola - PAT-001 - Isolement immédiat requis",
        "date_alerte": datetime.now() - timedelta(hours=2),
        "statut": "traitee",
        "destinataire": "Médecin chef",
        "agent_source": "TriageBot"
    }
]

db.alertes.insert_many(alertes)
print(f"✅ Collection 'alertes' créée avec {len(alertes)} entrées")

# ================================
# 7. COLLECTIONS MULTI-AGENT
# ================================
for coll in ("cases", "events", "sessions"):
    db[coll].drop()
    print(f"✅ Collection '{coll}' initialisée")

# ================================
# 8. WORKFLOWS (commandes, déclarations, notifications)
# ================================
db.commandes_stock.drop()
db.commandes_stock.create_index([("id_commande", ASCENDING)], unique=True)
db.commandes_stock.create_index([("statut", ASCENDING), ("id_outbreak", ASCENDING)])
print("✅ Collection 'commandes_stock' initialisée avec index")

db.outbreak_declarations.drop()
db.outbreak_declarations.create_index([("id_declaration", ASCENDING)], unique=True)
db.outbreak_declarations.create_index([("statut_validation", ASCENDING)])
print("✅ Collection 'outbreak_declarations' initialisée avec index")

db.notifications.drop()
db.notifications.create_index([("id_notification", ASCENDING)], unique=True)
db.notifications.create_index([("id_commande", ASCENDING)])
print("✅ Collection 'notifications' initialisée avec index")

db.agent_decisions.drop()
db.agent_decisions.create_index([("date", ASCENDING)])
db.agent_decisions.create_index([("id_outbreak", ASCENDING), ("agent", ASCENDING)])
print("✅ Collection 'agent_decisions' initialisée (audit agents / Arize)")

# ================================
# RÉSUMÉ FINAL
# ================================
print("\n" + "="*50)
print("📊 RÉSUMÉ DE LA CONFIGURATION MONGODB")
print("="*50)
for collection in db.list_collection_names():
    count = db[collection].count_documents({})
    print(f"  📁 {collection}: {count} documents")

print("\n✅ MongoDB EpiGuard configuré et prêt !")
print("🚀 Vous pouvez maintenant lancer les agents !")