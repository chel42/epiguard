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

def get_stocks_critiques() -> list[dict]:
    """Retourne les stocks dont le niveau d'alerte est CRITIQUE ou FAIBLE."""
    try:
        db = get_database()
        stocks = list(db.stocks.find(
            {"niveau_alerte": {"$in": ["CRITIQUE", "FAIBLE"]}},
            {"_id": 0},
        ))
        return stocks
    except PyMongoError as e:
        raise RuntimeError(f"Erreur récupération stocks critiques: {e}")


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


def get_alertes_actives() -> list[dict]:
    """Retourne toutes les alertes non traitées, triées par priorité."""
    try:
        from config.alert_utils import normalize_priorite_alerte

        db = get_database()
        priorite_ordre = {"URGENTE": 0, "HAUTE": 1, "MOYENNE": 2, "BASSE": 3}
        alertes = list(db.alertes.find(
            {"statut": "non_traitee"},
            {"_id": 0},
        ))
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


def count_alertes_actives() -> int:
    """Nombre d'alertes actives uniques (aligné sur GET /alertes et l'UI)."""
    return len(get_alertes_actives())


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
