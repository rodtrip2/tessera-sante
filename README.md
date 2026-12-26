# Tessera Santé

Plateforme de suivi et d'organisation d'un service de soins : un socle commun (connexion unique, comptes, services, droits, chiffrement, sauvegardes, traçabilité) et des modules activés par service.

| Module | Rôle |
| --- | --- |
| Patients | Fiche commune qui relie les modules entre eux (la liste des patients reste disponible dans le DPI) : identité selon le référentiel national d'identitovigilance (RNIV), séjour, chambre, médecins de 1re et 2e ligne, référents soignants. Import de la liste des patients exportée du DPI. |
| Isolement et contention (Isocont) | Suivi légal des mesures (article L. 3222-5-1 du code de la santé publique) : échéances et envois au juge des libertés et de la détention, registre, rapport annuel. |
| Agenda du service | Accompagnements, activités, réunions et sorties (répétition, check-lists), tâches du service, absences, alertes (dont les échéances des mesures en cours), « Mon agenda ». |
| Véhicules de l'établissement | Réservations, événements répétés réservés d'office, signalements. |
| Suivi médical | Présences et entretiens médicaux, délais d'alerte, liste commune des médecins. |
| Vue d'ensemble | Vues partagées modifiables sur place, instantanés, tableau de transmissions. |
| Demandes de travaux | Demandes aux services techniques et leur suivi. |
| Messagerie | Messages internes au service, chiffrés pour leurs seuls destinataires si besoin. |
| Salles et bureaux | Réservation des salles et bureaux. |
| Informations du service | Informations et consignes à lire par l'équipe. |
| Équipe | Fiches des agents, référents, entretiens des agents. |
| Documents | Documents texte et tableurs du service, modèles. |
| Congés | Suivi des congés des agents et de leurs droits. |
| Contrôles | Contrôles du service, dont les contrôles périodiques. |
| Audits internes | Grilles d'audit, résultats et graphiques. |
| Formations | Demandes et suivi des formations des agents. |
| Heures supplémentaires | Suivi et validation des heures. |
| Données cliniques | Feuille de staff et notes du séjour ; **désactivées par défaut**, activées par l'établissement selon ses choix et ses avis. |
| Prescriptions et surveillance | Listes de l'établissement, ordonnance, plan de soins, pancarte ; **désactivé par défaut**. Aucun contrôle de dose ni d'interaction. |
| Transmissions | Transmissions ciblées (données, actions, résultats), relève, transmission de groupe ; **désactivé par défaut**. |
| Observations médicales | Observations des médecins, demandes d'examen somatique ; **désactivé par défaut**. |
| Suivi social | Situation, démarches et notes du service social ; **désactivé par défaut**. |
| Secours du DPI | Mode secours pendant une panne du dossier patient informatisé (DPI), reprise des saisies, plan de soins imprimé ; **désactivé par défaut**. |
| Documents légaux | Certificats, décisions et saisines des soins sans consentement, de l'isolement et de la contention : échéances, modèles, signatures, envois notés ; **désactivé par défaut**. Tessera n'envoie rien. |
| Information médicale | Préparation du recueil d'informations médicalisé en psychiatrie (RIM-P) pour le département d'information médicale ; **désactivé par défaut**. Tessera ne transmet rien. |
| Retours sur Tessera | Remarques et suggestions des agents sur l'outil. |

Pour les pannes : copie de Tessera et des données sur des postes désignés, travail à plusieurs postes sans réseau et [gardien des postes](kit/22-gardien-des-postes.md) (facultatifs, désactivés par défaut).

Au socle : administration unique, rôles selon le service, champs ajoutés, réglages des données, onglet « Validations » (fonctions soumises à l'avis du délégué à la protection des données, du responsable de la sécurité informatique ou d'autres interlocuteurs, livrées désactivées), traçabilité des consultations, conservation et effacement des données échues.

Projet en cours de présentation :

- [Fiche projet](docs/fiche-projet.md) ([PDF](docs/fiche-projet.pdf)), pour la direction des soins ;
- [Fiche technique](docs/fiche-technique.md) ([PDF](docs/fiche-technique.pdf)), pour le service informatique et le responsable de la sécurité informatique.

Pour déployer : [kit de déploiement](kit/README.md) (guide d'installation, procédures de secours, éléments RGPD, guides utilisateur, imports ; PDF dans `kit/pdf/`). Démonstration (données fictives) : https://tessera-sante.github.io/tessera-sante/.

Pour le développement : [architecture](docs/architecture.md) ([PDF](docs/architecture.pdf)) et consignes du projet (`CLAUDE.md`). Pour écrire un module : [guide du développeur](docs/modules.md) et [catalogue des modules gratuits](https://tessera-sante.github.io/tessera-sante/catalogue/).

Pour contribuer ou reprendre le projet : [guide des contributeurs](CONTRIBUTING.md). Continuité du projet et reprise des données par un établissement : [document 21 du kit](kit/21-continuite-reversibilite.md).

Pistes gardées pour plus tard, hors du périmètre soumis à validation : [évolutions futures](docs/evolutions-futures.md).

Le module Isocont reprend l'application [Suivi-mesures-isocont](https://github.com/rodtrip2/Suivi-mesures-isocont).

**Aucune donnée réelle** dans ce dépôt. Aucune donnée saisie dans Tessera ne sort du réseau de l'établissement, sauf la synchronisation avec l'agenda de la messagerie si l'établissement l'active. Pendant le pilote, le code est fourni par GitHub Pages (États-Unis) : GitHub voit l'adresse du poste et l'heure de connexion, jamais les données ; hébergé sur l'intranet, plus rien ne sort.

© 2026 Roddy Ricart et les contributeurs du projet — droits d'auteur. Logiciel libre sous licence publique de l'Union européenne (EUPL-1.2), voir `LICENSE`. Il n'est pas un dispositif médical.
