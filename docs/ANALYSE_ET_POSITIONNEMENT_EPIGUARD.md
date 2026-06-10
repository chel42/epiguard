# EpiGuard — Importance, forces, limites et bénéficiaires

## Importance de l'application

EpiGuard répond à un besoin concret en contexte épidémique : centraliser, en un seul poste de commandement, le tri des patients suspects, le suivi des contacts, la surveillance des stocks critiques (EPI, matériel) et la priorisation des alertes, alors que ces tâches sont souvent dispersées entre cahiers, appels et tableurs sous forte pression. En automatisant une partie du travail via des agents spécialisés (triage, traçage, stocks, rapports) et en affichant une vue carte + indicateurs + fil d’activité, l’application vise à gagner du temps, réduire les oublis et rendre visibles les décisions urgentes — notamment pour des équipes à Brazzaville ou en zones à connectivité limitée, avec une interface pensée pour mobile, gants et stress opérationnel.

---

## Points forts

- **Vision « salle de crise » claire** : tableau de bord (carte, métriques, flux agents, projection) plutôt qu’un simple chat médical.
- **Multi-agents métier** : répartition Triage / Contacts / Stocks / Rapport, proche des rôles réels en épidémie.
- **Interface adaptée au terrain** : thème sombre lisible, boutons larges, PWA, navigation mobile, chat vocal possible.
- **Priorisation des alertes** : filtres URGENTE / HAUTE / MOYENNE alignés sur la gravité opérationnelle.
- **Stack moderne et déployable** : React, API FastAPI, MongoDB, Docker — évolutif pour un pilote hôpital ou district sanitaire.

---

## Points faibles

- **Dépendance à l’API et à des clés externes** (Google Maps, modèles IA) : en panne ou hors ligne, certaines fonctions restent limitées ou en mode démo.
- **Données et doublons** : risque d’alertes répétées en base si les agents relancent souvent les mêmes analyses ; la déduplication côté affichage masque le problème sans le supprimer à la source.
- **Maturité « produit »** : pas encore de gestion fine des rôles (médecin / logistique / admin), traçabilité réglementaire complète, ni intégration officielle aux systèmes nationaux (DHIS2, labo, etc.).
- **Validation clinique et épidémiologique** : les projections et recommandations IA doivent rester des **aides à la décision**, jamais des diagnostics ou ordres automatiques sans validation humaine.
- **Couverture géographique** : aujourd’hui centrée sur le scénario Congo (Brazzaville) ; généralisation à d’autres sites demande paramétrage et gouvernance des données.

---

## Suggestions d’amélioration

1. **Pilote structuré** : 1 hôpital pilote, 4–8 semaines, avec indicateurs (délai de tri, contacts recensés, ruptures EPI évitées).
2. **Nettoyage et gouvernance des données** : règles anti-doublon à l’insertion, archivage des alertes traitées, export CSV/PDF pour les réunions de crise.
3. **Mode hors-ligne renforcé** : file d’attente locale des actions (triage, contact) synchronisées au retour du réseau.
4. **Rôles et audit** : comptes par profil (soignant, chef de service, logistique, superviseur) + journal des actions pour le ministère.
5. **Interopérabilité** : connecteurs vers notification SMS/WhatsApp, laboratoires, et tableaux de bord nationaux si le ministère adopte l’outil.
6. **Renforcement éthique et légal** : consentement patients, stockage des données de santé conforme au cadre national (et RGPD si partenaires européens).

---

## Qui doit en être le bénéficiaire principal ?

| Acteur | Rôle par rapport à EpiGuard |
|--------|-----------------------------|
| **Collectif de soignants (recommandé en premier)** | **Bénéficiaire principal.** Ce sont eux qui trient, isolent, suivent les contacts et consomment les stocks au quotidien. L’app est conçue pour leur poste de travail (war room d’établissement ou centre de traitement). |
| **Ministère de la santé** | **Bénéficiaire stratégique, pas opérationnel quotidien.** Utile pour agréger les indicateurs, piloter une épidémie à l’échelle régionale/nationale, harmoniser les procédures — après déploiement et formation des sites. |
| **ONG santé** | **Bénéficiaire déployeur / financeur.** Idéal pour introduire l’outil en urgence (Ebola, Mpox), former les équipes, et soutenir la logistique ; l’usage durable reste entre les mains des structures de soins locales. |

**Position recommandée :** concevoir et évaluer EpiGuard d’abord pour un **collectif de soignants d’un hôpital ou d’un centre de gestion de crise sanitaire** (avec un référent médical et un référent logistique). Le **ministère** et les **ONG** y gagnent en visibilité, financement et déploiement, mais la valeur immédiate se mesure au lit du patient et dans la salle de crise — là où l’application est utilisée plusieurs fois par jour.

---

*Document de synthèse — projet EpiGuard, usage interne ou présentation partenaires.*
