from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, PyMongoError
from dotenv import load_dotenv
from datetime import datetime, timedelta
from typing import Optional
import os

load_dotenv()

_client: Optional[MongoClient] = None


def get_database():
    """Retourne la base de données MongoDB EpiGuard."""
    global _client
    try:
        if _client is None:
            _client = MongoClient(os.getenv("MONGODB_URI"))
            _client.admin.command("ping")
        return _client[os.getenv("MONGODB_DB_NAME", "epiGuard")]
    except ConnectionFailure as e:
        raise ConnectionError(f"Impossible de se connecter à MongoDB: {e}")


# ──────────────────────────────────────
#  PATIENTS
# ──────────────────────────────────────

def create_patient(patient: dict) -> str:
    """Insère un nouveau patient et retourne son id_patient."""
    try:
        db = get_database()
        patient.setdefault("date_admission", datetime.now())
        db.patients.insert_one(patient)
        return patient["id_patient"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création patient: {e}")


def get_patient(id_patient: str) -> Optional[dict]:
    """Récupère un patient par son identifiant."""
    try:
        db = get_database()
        patient = db.patients.find_one({"id_patient": id_patient}, {"_id": 0})
        return patient
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération patient {id_patient}: {e}")


def update_patient_status(id_patient: str, statut: str, niveau_risque: str = None, isolement: bool = None) -> bool:
    """Met à jour le statut, le niveau de risque et/ou l'isolement d'un patient."""
    try:
        db = get_database()
        update_fields = {"statut": statut}
        if niveau_risque is not None:
            update_fields["niveau_risque"] = niveau_risque
        if isolement is not None:
            update_fields["isolement"] = isolement
        result = db.patients.update_one(
            {"id_patient": id_patient},
            {"$set": update_fields},
        )
        return result.modified_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur mise à jour patient {id_patient}: {e}")


# ──────────────────────────────────────
#  CONTACTS
# ──────────────────────────────────────

def create_contact(contact: dict) -> str:
    """Insère un nouveau contact et retourne son id_contact."""
    try:
        db = get_database()
        contact.setdefault("date_exposition", datetime.now())
        contact.setdefault("statut_suivi", "en_surveillance")
        db.contacts.insert_one(contact)
        return contact["id_contact"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création contact: {e}")


def get_contacts_by_patient(id_patient_source: str) -> list[dict]:
    """Retourne tous les contacts liés à un patient source."""
    try:
        db = get_database()
        contacts = list(db.contacts.find(
            {"id_patient_source": id_patient_source},
            {"_id": 0},
        ))
        return contacts
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération contacts pour {id_patient_source}: {e}")


# ──────────────────────────────────────
#  STOCKS
# ──────────────────────────────────────

def get_stocks_critiques(id_outbreak: str | None = None) -> list[dict]:
    """Retourne les stocks dont le niveau d'alerte est CRITIQUE ou FAIBLE."""
    try:
        db = get_database()
        query: dict = {"niveau_alerte": {"$in": ["CRITIQUE", "FAIBLE"]}}
        if id_outbreak:
            query["id_outbreak"] = id_outbreak
        stocks = list(db.stocks.find(query, {"_id": 0}))
        return stocks
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération stocks critiques: {e}")


def set_stock_niveau_alerte(id_stock: str, niveau: str) -> bool:
    """Persiste le niveau d'alerte calculé par StockAlertBot."""
    try:
        db = get_database()
        result = db.stocks.update_one(
            {"id_stock": id_stock},
            {"$set": {"niveau_alerte": niveau}},
        )
        return result.modified_count > 0 or result.matched_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur mise à jour niveau stock {id_stock}: {e}")


def update_stock(id_stock: str, quantite_actuelle: int) -> bool:
    """Met à jour la quantité d'un stock et recalcule le niveau d'alerte."""
    try:
        db = get_database()
        stock = db.stocks.find_one({"id_stock": id_stock})
        if not stock:
            return False

        conso = stock.get("consommation_journaliere", 1)
        jours = quantite_actuelle // conso if conso > 0 else 0
        qte_min = stock.get("quantite_minimum", 0)

        if quantite_actuelle <= qte_min * 0.5:
            niveau = "CRITIQUE"
        elif quantite_actuelle <= qte_min:
            niveau = "FAIBLE"
        else:
            niveau = "OK"

        result = db.stocks.update_one(
            {"id_stock": id_stock},
            {"$set": {
                "quantite_actuelle": quantite_actuelle,
                "jours_restants": jours,
                "niveau_alerte": niveau,
            }},
        )
        return result.modified_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur mise à jour stock {id_stock}: {e}")


# ──────────────────────────────────────
#  PROTOCOLES OMS
# ──────────────────────────────────────

def get_protocole_by_maladie(maladie: str) -> Optional[dict]:
    """Retourne le protocole OMS correspondant à une maladie (Ebola, Mpox, …)."""
    try:
        db = get_database()
        protocole = db.protocoles_oms.find_one(
            {"maladie": {"$regex": f"^{maladie}$", "$options": "i"}},
            {"_id": 0},
        )
        return protocole
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération protocole {maladie}: {e}")


# ──────────────────────────────────────
#  ALERTES
# ──────────────────────────────────────

def create_alerte(alerte: dict) -> str | None:
    """Insère une nouvelle alerte si aucun doublon n'existe dans les dernières 24 h."""
    try:
        db = get_database()
        alerte.setdefault("date_alerte", datetime.now())
        alerte.setdefault("statut", "non_traitee")

        vingt_quatre_heures = datetime.now() - timedelta(hours=24)
        doublon = db.alertes.find_one({
            "type": alerte.get("type"),
            "message": alerte.get("message"),
            "date_alerte": {"$gte": vingt_quatre_heures},
        })

        if doublon:
            print(f"[DB] Alerte doublon ignorée: {alerte.get('type')}")
            return None

        db.alertes.insert_one(alerte)
        return alerte["id_alerte"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création alerte: {e}")


def traiter_alerte(id_alerte: str) -> bool:
    """Marque une alerte comme traitée."""
    try:
        db = get_database()
        result = db.alertes.update_one(
            {"id_alerte": id_alerte},
            {"$set": {"statut": "traitee"}},
        )
        return result.modified_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur mise à jour alerte {id_alerte}: {e}")


# ──────────────────────────────────────
#  RAPPORTS
# ──────────────────────────────────────

def create_rapport(rapport: dict) -> str:
    """Insère un nouveau rapport et retourne son id_rapport."""
    try:
        db = get_database()
        rapport.setdefault("date_rapport", datetime.now())
        rapport.setdefault("statut", "brouillon")
        db.rapports.insert_one(rapport)
        return rapport["id_rapport"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création rapport: {e}")


# ──────────────────────────────────────
#  OUTBREAKS (épidémies)
# ──────────────────────────────────────

def _outbreak_filter(id_outbreak: Optional[str]) -> dict:
    if id_outbreak:
        return {"id_outbreak": id_outbreak}
    return {}


def get_outbreak(id_outbreak: str) -> Optional[dict]:
    try:
        db = get_database()
        return db.outbreaks.find_one({"id_outbreak": id_outbreak}, {"_id": 0})
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération outbreak {id_outbreak}: {e}")


def get_active_outbreak() -> Optional[dict]:
    try:
        db = get_database()
        active = db.outbreaks.find_one({"est_active": True}, {"_id": 0})
        if active:
            return active
        return db.outbreaks.find_one({}, {"_id": 0})
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération outbreak actif: {e}")


def list_outbreaks(statut: Optional[str] = None) -> list[dict]:
    try:
        db = get_database()
        query = {}
        if statut:
            query["statut"] = statut
        return list(db.outbreaks.find(query, {"_id": 0}).sort("date_debut", -1))
    except PyMongoError as e:
        raise RuntimeError(f"Erreur liste outbreaks: {e}")


def create_outbreak(outbreak: dict) -> str:
    try:
        db = get_database()
        outbreak.setdefault("date_debut", datetime.now())
        outbreak.setdefault("est_active", False)
        outbreak.setdefault("statut", "surveillance")
        db.outbreaks.insert_one(outbreak)
        return outbreak["id_outbreak"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création outbreak: {e}")


def set_active_outbreak(id_outbreak: str) -> bool:
    try:
        db = get_database()
        db.outbreaks.update_many({}, {"$set": {"est_active": False}})
        result = db.outbreaks.update_one(
            {"id_outbreak": id_outbreak},
            {"$set": {"est_active": True}},
        )
        return result.modified_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur activation outbreak {id_outbreak}: {e}")


def upsert_protocole(protocole: dict) -> str:
    try:
        db = get_database()
        maladie = protocole.get("maladie")
        db.protocoles_oms.update_one(
            {"maladie": maladie},
            {"$set": protocole},
            upsert=True,
        )
        return protocole.get("id_protocole", maladie)
    except PyMongoError as e:
        raise RuntimeError(f"Erreur upsert protocole {protocole.get('maladie')}: {e}")


def list_protocoles() -> list[dict]:
    try:
        db = get_database()
        return list(db.protocoles_oms.find({}, {"_id": 0}))
    except PyMongoError as e:
        raise RuntimeError(f"Erreur liste protocoles: {e}")


# ──────────────────────────────────────
#  CASES (dossiers partagés)
# ──────────────────────────────────────

def create_case(case: dict) -> str:
    try:
        db = get_database()
        case.setdefault("date_creation", datetime.now())
        case.setdefault("statut", "ouvert")
        case.setdefault("agents_impliques", [])
        db.cases.insert_one(case)
        return case["id_case"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création case: {e}")


def get_case(id_case: str) -> Optional[dict]:
    try:
        db = get_database()
        return db.cases.find_one({"id_case": id_case}, {"_id": 0})
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération case {id_case}: {e}")


def get_case_by_session(session_id: str, id_outbreak: Optional[str] = None) -> Optional[dict]:
    try:
        db = get_database()
        query = {"session_id": session_id, "statut": "ouvert"}
        if id_outbreak:
            query["id_outbreak"] = id_outbreak
        return db.cases.find_one(query, {"_id": 0})
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération case session {session_id}: {e}")


def update_case(id_case: str, fields: dict) -> bool:
    try:
        db = get_database()
        result = db.cases.update_one({"id_case": id_case}, {"$set": fields})
        return result.modified_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur mise à jour case {id_case}: {e}")


def list_cases(id_outbreak: Optional[str] = None, limit: int = 50) -> list[dict]:
    try:
        db = get_database()
        query = _outbreak_filter(id_outbreak)
        return list(
            db.cases.find(query, {"_id": 0})
            .sort("date_creation", -1)
            .limit(limit)
        )
    except PyMongoError as e:
        raise RuntimeError(f"Erreur liste cases: {e}")


# ──────────────────────────────────────
#  EVENTS (bus multi-agent)
# ──────────────────────────────────────

def create_event(event: dict) -> str:
    try:
        db = get_database()
        event.setdefault("date_event", datetime.now())
        event.setdefault("traite", False)
        db.events.insert_one(event)
        return event["id_event"]
    except PyMongoError as e:
        raise RuntimeError(f"Erreur création event: {e}")


def get_unprocessed_events(
    id_outbreak: Optional[str] = None,
    limit: int = 50,
) -> list[dict]:
    try:
        db = get_database()
        query = {"traite": False}
        if id_outbreak:
            query["id_outbreak"] = id_outbreak
        return list(
            db.events.find(query, {"_id": 0})
            .sort("date_event", 1)
            .limit(limit)
        )
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération events: {e}")


def mark_event_processed(id_event: str) -> bool:
    try:
        db = get_database()
        result = db.events.update_one(
            {"id_event": id_event},
            {"$set": {"traite": True}},
        )
        return result.modified_count > 0
    except PyMongoError as e:
        raise RuntimeError(f"Erreur traitement event {id_event}: {e}")


def list_events(
    id_outbreak: Optional[str] = None,
    limit: int = 30,
) -> list[dict]:
    try:
        db = get_database()
        query = _outbreak_filter(id_outbreak)
        return list(
            db.events.find(query, {"_id": 0})
            .sort("date_event", -1)
            .limit(limit)
        )
    except PyMongoError as e:
        raise RuntimeError(f"Erreur liste events: {e}")


# ──────────────────────────────────────
#  SESSIONS (mémoire persistante chat)
# ──────────────────────────────────────

def get_session(session_id: str, id_outbreak: Optional[str] = None) -> Optional[dict]:
    try:
        db = get_database()
        query = {"session_id": session_id}
        if id_outbreak:
            query["id_outbreak"] = id_outbreak
        return db.sessions.find_one(query, {"_id": 0})
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération session {session_id}: {e}")


def upsert_session(session_id: str, id_outbreak: str, data: dict) -> None:
    try:
        db = get_database()
        payload = {
            "session_id": session_id,
            "id_outbreak": id_outbreak,
            "updated_at": datetime.now(),
            **data,
        }
        db.sessions.update_one(
            {"session_id": session_id, "id_outbreak": id_outbreak},
            {"$set": payload},
            upsert=True,
        )
    except PyMongoError as e:
        raise RuntimeError(f"Erreur upsert session {session_id}: {e}")


# ──────────────────────────────────────
#  REQUÊTES SCOPÉES PAR OUTBREAK
# ──────────────────────────────────────

def get_patients_by_outbreak(id_outbreak: Optional[str] = None) -> list[dict]:
    try:
        db = get_database()
        query = _outbreak_filter(id_outbreak)
        return list(db.patients.find(query, {"_id": 0}))
    except PyMongoError as e:
        raise RuntimeError(f"Erreur patients outbreak: {e}")


def get_alertes_actives(id_outbreak: Optional[str] = None) -> list[dict]:
    """Alertes non traitées, optionnellement filtrées par épidémie."""
    try:
        from config.alert_utils import normalize_priorite_alerte

        db = get_database()
        priorite_ordre = {"URGENTE": 0, "HAUTE": 1, "MOYENNE": 2, "BASSE": 3}
        query = {"statut": "non_traitee"}
        if id_outbreak:
            query["id_outbreak"] = id_outbreak
        alertes = list(db.alertes.find(query, {"_id": 0}))
        seen = set()
        deduped = []
        for a in alertes:
            a["priorite"] = normalize_priorite_alerte(a)
            key = (a.get("type"), a.get("message"), a.get("priorite"))
            if key in seen:
                continue
            seen.add(key)
            deduped.append(a)
        deduped.sort(key=lambda a: priorite_ordre.get(a.get("priorite", ""), 99))
        return deduped
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération alertes actives: {e}")


def count_alertes_actives(id_outbreak: Optional[str] = None) -> int:
    return len(get_alertes_actives(id_outbreak=id_outbreak))


def get_dashboard_stats(id_outbreak: Optional[str] = None) -> dict:
    try:
        db = get_database()
        pf = _outbreak_filter(id_outbreak)
        patients = db.patients.count_documents(pf)
        contacts = db.contacts.count_documents({**pf, "statut_suivi": "en_surveillance"})
        stocks = db.stocks.count_documents(
            {**pf, "niveau_alerte": {"$in": ["CRITIQUE", "FAIBLE"]}},
        )
        return {
            "patients_actifs": patients,
            "contacts_surveillance": contacts,
            "stocks_critiques": stocks,
            "alertes_actives": count_alertes_actives(id_outbreak),
        }
    except PyMongoError as e:
        raise RuntimeError(f"Erreur stats dashboard: {e}")
