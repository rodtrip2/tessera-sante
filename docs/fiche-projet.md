# Fiche projet — Tessera Santé

*Plateforme de suivi et d'organisation d'un service de soins : patients, mesures d'isolement et de contention, agenda du service. Logiciel libre (licence EUPL-1.2), gratuit. Document présenté au cadre supérieur de santé et au directeur des soins.*

*Porteur : Roddy Ricart, faisant fonction cadre de santé (pôle santé mentale, UHP). Version du 26 décembre 2026.*

| En bref | |
| --- | --- |
| **Objet** | Réunir dans un seul outil, avec **une seule connexion**, ce dont un service a besoin au quotidien et que le dossier patient informatisé (DPI) ne couvre pas : le suivi légal des mesures d'isolement et de contention et l'agenda du service. Ces modules s'appuient sur une **fiche patient commune** : la liste des patients du service est disponible dans le DPI, mais Tessera en a besoin pour relier ses modules entre eux. |
| **Modules** | **Patients** (fiche commune), **Isolement et contention** (Isocont), **Agenda du service**, **Véhicules**, **Suivi médical**, **Vue d'ensemble** ; pour l'organisation : **Demandes de travaux**, **Messagerie**, **Salles et bureaux**, **Informations du service**, **Équipe**, **Documents**, **Congés**, **Contrôles** des chambres de soins intensifs et contrôles périodiques, **Audits internes**, **Formations**, **Heures supplémentaires**, **Retours sur Tessera** ; **Données cliniques** du séjour (désactivées par défaut) ; pour prendre le relais pendant une panne du DPI, et désactivés eux aussi par défaut : **Prescriptions et surveillance**, **Transmissions**, **Observations médicales**, **Suivi social** et **Secours du DPI** ; pour les obligations de la psychiatrie, désactivés aussi : **Documents légaux** et **Information médicale**. L'établissement choisit ce qu'il ouvre, service par service. |
| **Pour qui** | Infirmiers, aides-soignants, secrétariat médical, cadres de santé ; direction des soins pour le pilotage et le rapport annuel. |
| **Coût** | Aucun coût de licence. Développement réalisé par le porteur sur son temps personnel. Mise en place : quelques heures du service informatique (DSI ou direction du numérique, selon l'établissement), une formation courte des équipes. |
| **Où sont les données** | Dans un dossier du réseau de l'établissement, chiffrées. Rien n'est envoyé à l'extérieur. |
| **Ce que l'outil ne fait pas** | Il ne remplace pas le DPI, qui reste la référence pour la prescription, la surveillance et les transmissions. Les modules cliniques (prescriptions, transmissions, observations, suivi social, feuille de staff) ne sont activés que si l'établissement le décide, fonction par fonction, après les avis prévus, au besoin **seulement pendant une panne du DPI**. Tessera ne contrôle ni les doses, ni les interactions. |

## 1. Contexte

**Une obligation légale exigeante.** L'article L. 3222-5-1 du code de la santé publique encadre strictement l'isolement et la contention en psychiatrie : décisions médicales pour des durées limitées, renouvellements, information du juge (magistrat du siège du tribunal judiciaire, anciennement juge des libertés et de la détention, JLD) puis saisine au-delà de seuils de durée cumulée, information des proches, et tenue d'un **registre** dans chaque établissement. Ce registre, sans données nominatives, est consultable par la commission départementale des soins psychiatriques (CDSP), le Contrôleur général des lieux de privation de liberté (CGLPL) et les parlementaires ; il alimente un **rapport annuel**. Les délais reposent sur des calculs délicats (cumul sur quinze jours glissants, mesures qui se succèdent, rythme particulier des mesures longues). Une erreur ou un retard peut conduire le juge à ordonner la mainlevée de la mesure.

**Une organisation du service mal outillée.** La liste des patients du service est disponible dans le DPI. En revanche, quel psychiatre suit tel patient en première ligne, quels soignants sont ses référents, quelles échéances tombent dans la semaine : ces informations sont dispersées entre des tableaux, des cahiers et la mémoire des équipes.

**Des outils bureautiques fragiles.** Les équipes compensent avec des tableaux et des classeurs Excel. À l'UHP, un classeur Excel avec macros suit les mesures d'isolement et de contention. Ces fichiers se verrouillent quand deux postes y saisissent en même temps, se corrompent, sont mal protégés, et chaque nouvel outil ajoute un fichier, un mot de passe, une procédure.

**Ce que fait le DPI, et ce qu'il ne fait pas.** Le DPI couvre de plus en plus la prescription et la surveillance infirmière des mesures. En revanche, le suivi des durées cumulées, le calendrier des communications au JLD, le registre et la vue d'organisation du service y sont souvent absents ou insuffisants.

## 2. Le projet

Tessera Santé est une plateforme composée d'un **socle commun** et de **modules**.

- **Le socle** gère ce qui est commun : connexion, comptes, services, droits, chiffrement, sauvegardes, traçabilité, impression, administration.
- **Chaque module** répond à un besoin précis et s'y branche.

| Principe | Ce que cela veut dire pour les équipes |
| --- | --- |
| Une seule connexion | Un identifiant et un mot de passe (ou une clé de sécurité) ouvrent tous les modules auxquels l'agent a droit. |
| Modules par service | L'établissement choisit quels modules sont ouverts dans quel service. |
| Droits par rôle | Dans chaque module, l'agent ne voit et ne fait que ce que son rôle permet. Un agent peut avoir un rôle différent selon le service (ex. aide-soignant dans une unité, IDE dans une autre). |
| Modules qui communiquent | Un module affiche une information calculée par un autre : par exemple, les échéances JLD dans l'agenda du service. |
| Administration unique | Un onglet général pour les éléments communs, un onglet par module. |
| Ouverture | La fiche patient et le socle ne supposent pas la psychiatrie : d'autres disciplines pourront utiliser la plateforme. |

Le nom vient de la *tessera hospitalis* romaine, le jeton d'hospitalité qui garantissait l'accueil chez un hôte. Une *tessera* est aussi une pièce de mosaïque, comme chaque module.

## 3. Module Patients

La fiche patient est commune à tous les modules : elle relie Isocont, l'Agenda et les modules à venir, qui s'appuient tous sur elle. Elle ne remplace pas la liste des patients du DPI : elle en reprend l'essentiel par import et y ajoute ce que le DPI ne porte pas. Elle concerne tous les patients du service, qu'ils fassent ou non l'objet d'une mesure.

| Information | Source |
| --- | --- |
| IPP (identifiant permanent du patient), nom, prénom, noms de naissance et d'usage, date de naissance, sexe | Liste des patients exportée du DPI, ou saisie |
| Séjour : entrée, sortie, unité ; chambre | Liste exportée du DPI, ou saisie |
| Médecin de 1re ligne, médecin de 2e ligne | Saisie dans Tessera |
| Référents soignants (un ou plusieurs) ; psychologue référent ; suivi par l'assistant(e) social(e) du service | Saisie dans Tessera, parmi les agents du service ou nom libre |
| Protection juridique, patient détenu, mode d'hospitalisation et son historique | Saisie dans Tessera |

- **Liste des patients réglable** : patients hospitalisés, avec les sorties récentes ou tous ; affichage par chambre ; tri, recherche, filtres ; colonnes choisies ; couleur de la ligne ou du texte selon le mode d'hospitalisation. Chaque agent garde ses propres affichages ; l'établissement règle des affichages par défaut par service et par métier (par exemple celui du suivi de l'isolement et de la contention).
- **Import de la liste des patients du DPI** : un agent exporte la liste en CSV depuis le DPI et l'importe dans Tessera. Les colonnes sont attribuées au moment de l'import, car l'export diffère d'un DPI à l'autre ; ce choix est mémorisé pour les imports suivants. Une colonne qui regroupe plusieurs informations (par exemple nom, prénom et nom de naissance) est découpée selon une règle réglable ; les lignes ambiguës sont signalées pour correction. Une information que l'export ne fournit pas se saisit dans Tessera. Un aperçu montre les patients nouveaux, les changements, les doublons possibles et les patients absents de la liste (la sortie est proposée, jamais appliquée d'office).
- **Médecins et référents saisis dans Tessera** : le médecin référent inscrit au DPI n'est pas toujours celui qui suit le patient au moment présent. Ils pourront être importés plus tard si le DPI les porte.
- **Historique** : un changement de médecin, de référent ou de mode d'hospitalisation est daté ; rien n'est écrasé.
- **Doublons et fusion** de fiches, avec aperçu de l'effet sur les autres modules.
- **Droit d'accès d'un patient** : un seul export réunit ses données de tous les modules.

## 4. Module Isolement et contention (Isocont)

| Fonction | Détail |
| --- | --- |
| Report des décisions médicales | L'IDE ou l'AS reporte le début et la fin de chaque mesure (psychiatre décisionnaire, date, heure, lieu), les levées temporaires et leur reprise. |
| Échéances JLD | Calcul automatique des dates limites d'information, de saisine et de décision, cycle par cycle, avec alertes visuelles. Calculs vérifiés par des tests automatiques. |
| Envois JLD | Secrétariat (et IDE le week-end) : enregistrement des informations, saisines et décisions reçues ; repérage des envois hors délai. |
| Décompte JLD | Document imprimable ou PDF détaillant la durée cumulée, à joindre à la saisine, à la présentation de l'établissement. |
| Information des proches | Traçabilité par cycle : qui a informé, quel proche, ou pourquoi personne n'a pu l'être. |
| Surveillance en chambre de soins intensifs (CSI) | Professionnels présents par poste, nécessaires au registre. |
| Registre | Conforme à l'article L. 3222-5-1 : IPP, âge, mode d'hospitalisation, début, durée, psychiatre, soignants ; catégories A à E ; numérotation annuelle ; impression et export. Version occultée pour les demandes de communication d'un tiers (commission d'accès aux documents administratifs, CADA). |
| Rapport annuel | Indicateurs « L'isolement et la contention en chiffres » (année N et N-1), suivi réglementaire, export pseudonymisé. |
| Vigilance | Tableau de bord : échéances proches ou dépassées, proches à informer, patients en soins libres, mineurs, cumuls élevés. |
| Alertes de l'établissement | Par exemple : informer sans délai le cadre de garde quand un patient en soins libres est mis en isolement, avec traçabilité de l'information. |
| Reprise de l'historique | Mise en production sans aucune donnée, puis import de l'historique : registre du service quel que soit l'outil d'origine, ou classeur Excel existant. L'import crée à la fois les fiches patient et les mesures, avec aperçu avant de confirmer ; il est annulable. |

## 5. Module Agenda du service

- **Agenda du service** : vue de la semaine en grille horaire (avec, au-dessus, ce qui n'a pas d'heure : alertes, tâches, absences) et vue du jour par type d'élément ; couleur par type, réglable. Accompagnements de patients avec les professionnels prévus et une plage horaire, **entretiens médicaux ou infirmiers** (individuels ou avec la famille), activités thérapeutiques et liste des patients prévus, réunions, sorties ; répétition (tous les N jours, certains jours de la semaine, le mercredi tous les 15 jours, le 1er dimanche du trimestre, le dernier vendredi du mois…) ; un élément d'un autre service qui concerne un patient hospitalisé dans le service s'y affiche aussi.
- **Examens et audiences JLD** : type d'examen, lieu, VSL à prévoir, accompagnement ; audience avec les patients convoqués, les VSL à réserver et les soignants à prévoir.
- **Pour tout événement** : patients, transports à réserver, accompagnateurs (désignés ou à trouver), permission ou validation médicale à obtenir, avec des rappels tant que ce n'est pas fait.
- **Accompagnateurs** : le nombre nécessaire est indiqué sans nommer personne, avec une consigne libre si besoin (« 1 IDE le matin ») ; les agents s'inscrivent ou se désinscrivent, ou inscrivent un collègue, qui en est informé dans sa session.
- **Agenda du patient** dans sa fiche : événements à venir, création d'un événement depuis la fiche.
- **Permissions de sortie** : la demande du patient se note dans l'agenda ; une alerte rappelle la validation médicale, plus ou moins tôt selon le mode d'hospitalisation (48 heures avant pour une admission sur décision du représentant de l'État, jusqu'au dernier moment en soins libres) ; la permission passe en « validée » une fois signée.
- **Check-lists** (ex. sortie d'un patient) : chaque point a son délai (infirmier libéral prévenu 2 jours avant, transport commandé la veille, ordonnance le jour même…) et apparaît « en retard » s'il n'est pas fait à temps.
- **Tâches** ponctuelles ou récurrentes, ajoutées directement dans l'agenda et cochées « faites » par les agents : celles du service, réglées par le cadre, peuvent être affectées à un agent mais ne sont supprimées que par lui ; celles de l'équipe sont gérées par toute l'équipe.
- **Absences** des professionnels (motif facultatif), signalées sur les éléments où ils étaient prévus.
- **Mes tâches et Mon agenda** : tâches personnelles et rendez-vous personnels, chiffrés pour l'agent seul ; tâches et rendez-vous partagés avec un ou plusieurs collègues ; sur avis, synchronisation dans les deux sens avec l'agenda de la messagerie de l'établissement et le téléphone de l'agent (sans identité de patient), à la fréquence qu'il choisit.
- **Alertes** : alertes saisies par l'équipe (patient à voir par le médecin…, types réglables par service) affichées jusqu'à « vu », prochaines **échéances JLD** calculées par le module Isocont (pour qui y a accès), points de check-list en retard, réunions à venir.
- **« Mon agenda »** : la semaine de chaque professionnel sur tous ses services (où il est prévu, ses tâches, ses absences, les alertes qui le visent), dans Tessera seulement.
- Selon le choix de l'établissement, l'agenda désigne le patient par ses initiales (par défaut), son IPP ou son nom. Aucune donnée clinique : le contenu des prises en charge reste dans le dossier du patient.


## 5 bis. Module Véhicules de l'établissement

- **Parc** : automobiles, minibus, véhicules adaptés… avec leur service d'affectation, leur immatriculation, leur nombre de places, leur lieu de stationnement et les informations propres à l'établissement (carte carburant, prochaine révision, équipement…), réglées par l'administrateur.
- **Prêt** à un autre service pendant une période (seul le service emprunteur le réserve) ou **mise à disposition** (réservable aussi par d'autres services).
- **Réservation** directe ou depuis un événement de l'agenda : la disponibilité est vérifiée et la réservation suit l'événement (modification, annulation). Planning des véhicules sur 7 jours.
- **Motif** obligatoire pour toute réservation.
- **Pré-réservation** : on sait qui a pré-réservé le véhicule et pourquoi ; une autre personne peut quand même réserver après avertissement, et l'auteur de la pré-réservation en est informé, ainsi que les personnes désignées par le cadre (par défaut le cadre et la secrétaire).
- **Signalements** : faire le plein, voyant allumé, à nettoyer, entretien à prévoir… marqués « faits » par l'équipe.

## 5 quater. Module Suivi médical

- **Présences médicales** par service ou par médecin : présences, absences et remplacements, gardes et astreintes (horaires réglés par l'établissement), lieux sans patient comme les urgences ; alerte quand aucun psychiatre n'est présent sur une demi-journée.
- **Entretiens médicaux et contrats de soins** : seules les dates sont gardées ; délais d'alerte qui dépendent de la durée d'hospitalisation ; saisie en une fois des patients vus par un médecin.
- **Patients suivis par médecin** : une ligne par médecin, une colonne par niveau de responsabilité, patients non attribués en tête, attribution directe depuis le tableau.
- **Liste commune des médecins** (fiche patient, Isolement et contention, Suivi médical), intérimaires compris ; un médecin non répertorié peut être ajouté par l'équipe et confirmé par le cadre ou la secrétaire ; un changement de nom ne coupe aucun lien.
- Tableaux imprimables avec une mise en page dédiée (mention de confidentialité).

## 5 quinquies. Vue d'ensemble

- **Tableaux partagés** du service, un onglet par vue : une ligne par patient, par médecin ou par agent ; colonnes choisies par le cadre (médecin référent, éventuellement en initiales, psychologue, suivi social, dernier entretien médical, contrat de soins, mode d'hospitalisation, date d'entrée et nombre de jours, sortie prévisionnelle…).
- **Modification sur place**, sans ouvrir la fiche ni changer de fenêtre ; chaque information reste enregistrée dans son module, avec son auteur et sa date.
- **Colonnes ajoutées par le cadre** : date, liste de choix, case à cocher, téléphone, période, notes datées (importance en couleur), check-list, calcul (formules prêtes ou libres, avec aide) ; chaque colonne a ses rôles qui la voient et qui la modifient, et peut être protégée par une clé propre.
- **Codes couleur** réglés une fois pour une donnée et repris partout (ex. vert, jaune, orange, rouge selon un délai ; une couleur par psychiatre) ; **groupes de lignes** (ex. entrés depuis telle date, présents depuis plus de 90 jours) ; **bandeau de synthèse** (places disponibles, sorties prévues, âge moyen…).
- **Feuille du staff** : préparée, complétée pendant le staff puis close ; l'**instantané** est conservé tel qu'il était, chacun n'en revoyant que ce qu'il pouvait voir.
- **Impression** en couleur ou en noir et blanc, partout dans Tessera.
- **Largeur des colonnes** réglable dans tous les tableaux : la liste des patients la garde avec l'affichage, Isolement et contention avec le réglage du cadre ou de l'administrateur, les autres tableaux pour chaque agent.
- **Données ajoutées depuis les fiches** du patient, du médecin et de l'agent ; données du personnel protégées par une clé propre et réservées au cadre par défaut ; **liste commune des psychologues** sur le modèle de celle des médecins.

## 5 sexies. Modules ajoutés du 11 au 15 novembre 2026

| Module | Pour les équipes |
| --- | --- |
| Demandes de travaux | Signaler un problème (type, gravité, urgence, lieu), suivre la demande jusqu'à la confirmation du cadre, imprimer le bon. |
| Messagerie | Messages au service, à un groupe, à un rôle ou à des agents ; accusés de lecture, réponses, sondages ; chiffrement réservé aux destinataires en option. |
| Salles et bureaux | Réserver une salle, voir les salles libres, arbitrer les conflits ; planning des psychologues. |
| Informations du service | Page tenue par le cadre : coordonnées, horaires, consignes, numéros utiles. |
| Équipe | Annuaire, fiches des agents, référents par domaine, prêts de droits pendant une absence ; entretiens des agents menés par le cadre (soumis à avis). |
| Documents | Documents texte et tableurs chiffrés, partagés avec qui l'on choisit, versions, validation, modèles remplis automatiquement, travail à plusieurs, imports et exports Office ; ajout de fichiers par lots (Word, Excel convertis ; PDF et autres fichiers joints tels quels, sur avis), étiquettes, rattachement à un agent ou à un patient, export par lots ; un passage, des cases ou une page reliés à une tâche ou à un événement de l'agenda. |
| Congés | Souhaits et demandes, validation, tableaux du service avec règles d'effectif, droits et soldes indicatifs. |
| Contrôles | Contrôle des chambres de soins intensifs (CSI) libres et passage de surveillance à chaque poste ; **contrôles périodiques** du matériel (chariot d'urgence, réfrigérateur à médicaments, sac d'urgence) à leur rythme et après chaque utilisation, températures et péremptions surveillées, rappels dans l'Agenda ; registre (désactivé par défaut). |
| Audits internes | Grilles d'audit de l'établissement et du service (circuit du médicament, isolement et contention ; tenue du dossier soumise à avis), réalisées par le cadre et les agents qu'il désigne ; taux de conformité par période et par critère ; **import des tableaux d'audit déjà tenus par le service** (classeur Excel, lu sur le poste, jamais copié) et **graphiques de l'évolution sur l'année** ; écarts suivis dans « Mes tâches » (désactivé par défaut). |
| Formations, heures supplémentaires | Inscriptions et décisions ; heures en plus ou en moins d'après l'horaire prévu, récupérations, heures payées à saisir en priorité dans le logiciel de gestion du temps (soumis à avis). |
| Données cliniques | Feuille de staff clinique (codes CIM, motif, projet thérapeutique, dépendance), notes du séjour, rappel du séjour précédent ; accès limité, bris de glace tracé (désactivé par défaut, soumis à avis). |

Pour tous : page « Aujourd'hui », recherche générale, Mes tâches, barre des modules avec favoris, bouton « Signaler » pour faire remonter un défaut ou une idée.

**Fonctions soumises à avis** : une fonction qui demande l'avis du délégué à la protection des données, du responsable de la sécurité informatique, des ressources humaines, de la direction des soins ou des représentants du personnel est développée mais livrée désactivée ; l'onglet « Validations » de l'administration les range par interlocuteur, avec trois états (désactivé, accord hiérarchique pour le pilote, après avis). Pendant le pilote, les données cliniques et du personnel demandent au moins d'avoir informé le délégué à la protection des données.

## 5 septies. Panne du DPI et modules cliniques (décembre 2026)

Quand le dossier patient informatisé est indisponible, les équipes travaillent sur papier, à partir d'une sauvegarde imprimée. Tessera peut prendre le relais, si l'établissement le décide : tous ces modules sont **livrés désactivés** et soumis à avis.

| Module | Pour les équipes |
| --- | --- |
| Secours du DPI | Un agent habilité active le mode secours ; les modules prévus s'ouvrent ; au retour du DPI, la liste de ce qui reste à ressaisir est suivie jusqu'à la validation du cadre ou de l'administrateur. **Plan de soins imprimé sur 24 heures**, avec des lignes vierges. |
| Prescriptions et surveillance | Ordonnance écrite par le médecin à partir des listes de l'établissement (livret de la pharmacie à importer), plan de soins heure par heure, pancarte des mesures avec les seuils d'appel écrits par le prescripteur. |
| Transmissions | Transmissions ciblées (données, actions, résultats), relève du service, transmission de groupe après une activité. |
| Observations médicales | Observations des médecins, demandes d'examen somatique et leur réponse. |
| Suivi social | Situation, démarches et échéances, écrites par le service social. |

**Si le réseau tombe aussi**, des postes désignés continuent avec leur propre copie, chiffrée ; plusieurs postes d'un service peuvent s'échanger leurs saisies, avec une règle simple : un patient n'est suivi que sur un poste pour ses traitements. Un programme facultatif, le **gardien des postes**, tient les copies à jour et prévient en cas d'anomalie. Des **exercices de panne** sont rappelés et suivis d'un court bilan.

Dans les services qui le souhaitent, la page des **chambres** permet de déplacer un patient, de noter une permission et d'enregistrer une admission ; la **barre par groupes** range les modules par usage (Unité, Patient, Équipe, Logistique, Qualité).

## 5 octies. Documents légaux et information médicale (décembre 2026)

Deux modules propres à la psychiatrie, **livrés désactivés** et soumis à avis. Tessera prépare et rappelle ; il n'envoie et ne transmet rien.

| Module | Pour les équipes |
| --- | --- |
| Documents légaux | Certificats, décisions et saisines des soins sans consentement, de l'isolement et de la contention. Échéances calculées, documents préparés d'après les modèles de l'établissement : la secrétaire prépare, le médecin complète et signe, puis le directeur. Destinataires et envois notés. |
| Information médicale | Prépare le recueil d'informations médicalisé en psychiatrie (RIM-P) pour le département d'information médicale : séquences calculées, dépendance, diagnostics, isolement et contention ; hôpital de jour et actes ambulatoires au choix de chaque service. Peut être limité à l'isolement et à la contention. |

## 5 ter. Groupes d'agents

En plus de leur affectation aux services, les agents peuvent être réunis par le cadre en groupes (équipe de jour, équipe de nuit, groupe de travail), y compris avec des agents d'autres services, dont le cadre est alors informé ; une tâche ou une alerte de l'agenda peut être adressée à un groupe.

## 6. Organisation et rôles

| Rôle | Dans l'outil |
| --- | --- |
| IDE et aide-soignant(e) (AS) | Fiches patient (selon le réglage), report des décisions de début, de fin et de pause, information des proches, surveillance en CSI, envois JLD le week-end. |
| Secrétaire | Fiches patient (selon le réglage), envois et suivi JLD, décomptes. |
| Cadre de santé | Organisation du service, corrections tracées, registre, statistiques. |
| Administrateur | Comptes, services, modules ouverts par service, rôles, paramétrage, imports, clés de secours. Rôle cumulable avec celui de cadre, mais séparable. |
| Cadre supérieur de santé | Tout ce que fait le cadre, pour les services de son pôle. |
| Médecin, médecins chefs | Salles, messages, alertes, leurs présences ; lecture des tableaux de bord de leur service ou pôle ; données cliniques du séjour si l'établissement les active. Décision et prescription restent dans le DPI. |
| Directeur des soins, administrateur de garde | Lecture de tous les services (identité des patients en initiales pour l'administrateur de garde). |
| Intervenant extérieur | Compte daté, limité aux activités de l'agenda où il est inscrit. |
| Service informatique | Dossier réseau, publication de l'application, sauvegardes, postes. |
| Délégué à la protection des données (DPO, référent RGPD) | Registre des traitements, analyse d'impact. |

Les rôles et leurs droits sont modifiables par l'établissement. Chaque agent ne voit que les services qui lui sont affectés. Les comptes temporaires (intérimaires, stagiaires) expirent automatiquement.

## 7. Sécurité et conformité

- **Les données restent dans l'établissement**, sur un dossier du réseau, chiffrées (AES-256) sur le poste avant d'y être écrites.
- **Aucun serveur à installer, aucune connexion sortante** : l'application est un ensemble de fichiers qui ne peuvent rien envoyer sur Internet. Elle fonctionne avec Edge ou Chrome. Seule exception possible, décidée par l'établissement : le serveur de messagerie interne, pour la synchronisation des agendas. Pendant le pilote sur GitHub Pages, GitHub voit l'adresse du poste et l'heure de connexion au chargement du code, jamais les données. Installée sur le partage, elle est mise à jour par le service informatique en un double-clic, chaque fichier étant contrôlé, et peut n'ouvrir que le dossier des données de l'établissement.
- **Un module, une clé de chiffrement** : un agent ne peut déchiffrer que les modules auxquels il a accès. Quand un droit est retiré, l'agent perd l'accès aux nouvelles saisies ; les autres agents gardent l'accès à tout l'historique.
- **Accès nominatifs**, mot de passe personnel robuste imposé à la première connexion (règle de la CNIL), verrouillage automatique, clés matérielles (YubiKey) et code de secours papier pour l'administration ; connexion par mot de passe **et** clé matérielle exigible pour les rôles choisis par l'établissement.
- **Traçabilité** : chaque saisie est nominative, horodatée, **signée par son auteur**, jamais modifiée ; les corrections et annulations sont elles-mêmes tracées. Une saisie falsifiée, écrite au nom d'un autre ou sans en avoir le droit est écartée et signalée. Plusieurs postes saisissent en même temps sans perte. Si l'établissement l'active, l'**ouverture de chaque dossier patient est aussi tracée** (qui, quand, depuis quel écran) : ce qu'un dossier partagé Word ou Excel ne permet pas.
- **Durées de conservation respectées** (si l'établissement l'active) : les données dont la durée est dépassée sont effacées par l'administrateur, après une archive chiffrée, chaque fichier effacé étant déclaré au journal ; sur un partage de fichiers, les documents s'accumulent sans contrôle.
- **Identité des patients** selon le référentiel national d'identitovigilance (nom et premier prénom de naissance, statut de l'identité), avec repérage des homonymes et des doublons.
- **Audit du 15 novembre 2026** : sécurité, droit, fonctionnalités, ergonomie ; les points bloquants avant toute donnée réelle ont été corrigés (versions 0.71 à 0.77), dont le calcul du délai de sept jours depuis la décision du juge.
- **Préparé pour l'avenir** (décembre 2026) : après l'avis de l'Agence nationale de la sécurité des systèmes d'information sur l'intelligence artificielle et la cryptographie, le code est analysé automatiquement à chaque modification, et un chiffrement « post-quantique » protège, une fois activé, les clés de Tessera contre les ordinateurs de demain (recommandation de l'ANSSI : d'ici fin 2030). Les clés peuvent aussi passer sur une courbe plus robuste (P-384), au choix de l'établissement. Il est livré désactivé, en attendant l'avis du responsable de la sécurité informatique.
- **Sauvegardes et secours** : copies complètes, dossier de secours vérifié et protégé contre une saisie abîmée (rançongiciel), travail hors réseau, procédure dégradée papier.
- **Hébergement de données de santé** : les données n'étant confiées à aucun prestataire, la certification d'hébergeur de données de santé (HDS) ne devrait pas s'appliquer ; la qualification revient au délégué à la protection des données et au service informatique.
- **RGPD** : un traitement par module, à inscrire au registre des traitements ; une analyse d'impact est probablement requise (données de santé de personnes vulnérables). **Aucune donnée réelle avant l'avis du service informatique et du délégué à la protection des données.**

## 8. Bénéfices attendus et indicateurs de suivi

| Bénéfice | Indicateur proposé |
| --- | --- |
| Moins de communications au JLD hors délai | Nombre de cycles avec au moins une communication hors délai |
| Registre complet et conforme | Part des entrées avec soignants renseignés ; délai de production du registre |
| Rapport annuel produit sans ressaisie | Temps consacré à sa préparation |
| Meilleure information des proches | Part des mesures avec information renseignée |
| Organisation du service lisible | Part des patients présents avec médecin de 1re ligne et référent renseignés |
| Un outil au lieu de plusieurs | Nombre de tableaux et fichiers de suivi abandonnés |
| Fiabilité | Nombre d'incidents (perte de saisie, fichier inaccessible) |

## 9. État d'avancement

- **Socle commun et vingt-six modules** : développés et vérifiés par environ 950 tests automatiques et un parcours complet des écrans (version 0.165.0 du 26 décembre 2026), démonstration sur données fictives. Audit complet le 15 novembre 2026, points bloquants corrigés. Aucune utilisation avec des données réelles à ce jour. L'installation sur les postes et le gardien restent à essayer sur de vrais postes.
- **Préparation du pilote** : une page de Tessera rassemble ce qui reste à faire avant les premiers vrais patients, avec un document pour la direction.
- **Documents pour chaque décideur** : délégué à la protection des données, responsable de la sécurité informatique, service informatique, ressources humaines, direction des soins et commission médicale, direction juridique, représentants du personnel (`kit/`).
- **Kit de déploiement** : guide d'installation, procédures de secours, éléments RGPD (un traitement par module), guides utilisateur et guide pratique illustré, imports (dossier `kit/` du dépôt).

## 10. Démarche

| Étape | Contenu |
| --- | --- |
| 1. Présentation | Cette fiche au cadre supérieur de santé et au directeur des soins. |
| 2. Construction | Socle commun, modules Patients et Agenda, intégration d'Isocont. Chaque étape aboutit à une version vérifiée. |
| 3. Validation | Fiche technique revue par le service informatique et le responsable de la sécurité informatique (RSSI) ; registre des traitements et analyse d'impact par le délégué à la protection des données. |
| 4. Installation et paramétrage | Dossier réseau, publication, services, comptes, clés de secours ; import de l'historique et de la liste des patients. Environ une demi-journée du service informatique et une demi-journée de paramétrage. |
| 5. Pilote à l'UHP | En parallèle des outils actuels, avec comparaison des échéances. 1 à 2 mois. L'outil peut être utilisé dans sa **version publiée sur GitHub** : le porteur garde la maîtrise des évolutions jusqu'à maturité des modules, sans solliciter le service informatique à chaque version. Seul le code y est hébergé ; les données restent sur le réseau de l'établissement. Double authentification activée sur le compte GitHub. |
| 6. Bilan et généralisation | Bilan présenté à la direction des soins ; installation sur l'intranet de l'établissement une fois les modules mûrs ; autres unités, abandon des outils antérieurs. |

Formation : 20 à 30 minutes par agent, avec un **mode formation** sur données fictives.

## 11. Risques et parades

| Risque | Parade |
| --- | --- |
| Maintenance dépendante d'une seule personne | Logiciel libre, documenté et testé, repris par toute équipe ou tout autre établissement ; guide des contributeurs ; tests rejoués chaque mois ; ce que l'établissement garde pour rester autonome est décrit dans le document 21 du kit. |
| Extension sans limite du périmètre | Chaque nouveau module validé avant développement ; fonctions sensibles livrées désactivées et soumises à avis (onglet « Validations »). |
| Confusion avec le DPI | Périmètre écrit et rappelé : le DPI reste la référence clinique. |
| Charge de saisie | Import de la liste des patients du DPI ; saisie limitée à ce que le DPI ne fournit pas. |
| Perte des moyens de déverrouillage | Clés matérielles d'administration dont une au coffre, code de secours papier scellé, procédure testée chaque année. |
| Indisponibilité du réseau | Travail hors réseau, à un ou plusieurs postes ; exercices de panne ; procédure dégradée papier, ressaisie avec les heures réelles. |
| Outil non reconnu comme support du registre | Décision institutionnelle avant la mise en production. |

## 12. Logiciel libre et gouvernance

Le code est publié sous **licence publique de l'Union européenne (EUPL-1.2)** : chaque établissement peut l'utiliser, l'étudier, l'adapter et le redistribuer. Il est fourni sans garantie et sans support commercial. Un établissement peut déployer une version qu'il a lui-même vérifiée et figée.

Le logiciel n'est pas un dispositif médical : il n'émet aucune recommandation clinique et n'intervient pas dans la décision. Le module Prescriptions et surveillance n'en est pas un non plus : il enregistre et affiche ce que le prescripteur a écrit, et rappelle ses propres consignes (horaires, intervalle, maximum, seuils) ; il ne contrôle ni dose, ni interaction, ni allergie, et ne propose aucun traitement.

## 13. Décisions attendues

- [ ] Accord de la direction des soins pour poursuivre le projet Tessera Santé.
- [ ] Validation du périmètre : modules Patients, Isolement et contention, Agenda du service.
- [ ] Accord pour présenter le projet au service informatique, au responsable de la sécurité informatique et au délégué à la protection des données.
- [ ] Reconnaissance de l'outil comme support du registre prévu à l'article L. 3222-5-1, ou articulation avec le registre existant.
- [ ] Accord pour un pilote à l'UHP, une fois ces validations obtenues.
- [ ] Désignation de l'administrateur fonctionnel et des détenteurs des clés de secours.

**Roddy Ricart — Faisant fonction cadre de santé** — **Date :** ........ / ........ / ................

---
*Sources : [article L. 3222-5-1 du code de la santé publique](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000048447133) ; [Agence du numérique en santé, champ d'application de l'hébergement de données de santé](https://esante.gouv.fr/faq/quel-est-le-champ-dapplication-de-la-legislation-relative-lhebergement-de-donnees-de-sante-caractere-personnel) ; [CNIL, liste des traitements pour lesquels une analyse d'impact est requise](https://www.cnil.fr/sites/default/files/atoms/files/liste-traitements-avec-aipd-requise-v2.pdf). Ce document ne constitue pas un avis juridique.*
