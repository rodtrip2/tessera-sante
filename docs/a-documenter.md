# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 25 décembre 2026 (version 0.157.1) : le contenu des versions 0.142.0 à 0.157.1 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.158.0 — Poste retiré et historique des connexions

Demande du porteur du 25 décembre 2026 (« Poste retiré et historique des connexions »), d'après la maquette du 23 décembre.

**Saisies d'un poste retiré** (`app/js/postes-service.js`, `session.js`, `ui-postes.js`) — `docs/architecture.md` (secours, plusieurs postes), `docs/fiche-technique.md`, `docs/modules.md` (contrat : `saisiesRetirees`), `kit/22`, guides IDE et cadre :

- toute saisie faite sur la copie locale d'un poste porte ce poste (champ signé `poste`) ; les saisies antérieures n'en ont pas et ne changent pas ;
- un poste est retiré quand plus aucun service ne le déclare ; ce qui y est saisi ensuite est exclu du calcul de tous les modules jusqu'à sa relecture (nouvelle saisie `SECOURS_RELECTURE` : accepter ou écarter) ; une saisie écartée reste au journal et peut être acceptée plus tard ; les traces de comptes et d'intégrité ne sont jamais mises à l'écart ;
- tant qu'une administration d'un patient est à relire, ses traitements ne se valident pas (risque de donner deux fois) ;
- un poste retiré ne se remet pas lui-même en service et ne relit pas ses saisies sans réseau : un autre poste, ou le dossier habituel ;
- droit « Relire les saisies d'un poste retiré » : IDE et cadre par défaut ; options par service `ecart` (activée) et `motifEcart` (motif obligatoire pour écarter, activé, désactivable) ; sans effet si « plusieurs postes » est désactivé ;
- limites : un agent sans accès au module Secours du DPI ne voit pas le retrait, donc ces saisies s'appliquent pour lui ; une copie de Tessera modifiée pourrait ne pas écrire le poste (la signature de l'agent reste exigée).

**Historique des connexions** (fonction « historique-connexions », livrée désactivée ; `app/js/connexions.js`, `ui-connexions.js`) — `docs/architecture.md`, `docs/fiche-technique.md`, `docs/cryptographie.md` (clés `h-e` et `h-c.<service>`), `docs/evolutions-futures.md` (piste à retirer), `kit/13`, `kit/14`, `kit/19` (la phrase « Tessera ne tient pas d'historique des connexions » devient fausse), registre des traitements, information des agents, `CLAUDE.md` § 7 :

- inscrits : agent, date et heure, repère et nom du poste, dossier habituel, de secours ou copie du poste, version ; jamais de durée ; heure de fin seulement si l'établissement le choisit (désactivée par défaut) ; échecs de connexion non inscrits (aucune clé n'est alors ouverte pour écrire) ; rien en mode formation ;
- repère du poste tiré au hasard et gardé par le navigateur : une session Windows compte pour un poste ; l'administrateur réunit les repères d'un même ordinateur en leur donnant le même nom ;
- dossier `connexions\AAAA\MM\`, mêmes protections que le registre des consultations (chiffré, signé, numéroté, fichier manquant signalé), hors du journal pour être purgé ;
- réglage `connexions` : conservation de 6 mois (1 à 12), heure de fin, rôles lecteurs (cadre, cadre supérieur, directeur des soins : agents de leurs services ; administrateur : tous), noms des postes ; purge à la connexion d'un administrateur ; un mois échu est retiré des copies (secours, poste) par la synchronisation de Tessera et n'en revient plus, registre des consultations compris (il en revenait jusqu'ici) ; les copies faites par robocopy ou par le gardien gardent le mois jusqu'à la synchronisation suivante par Tessera ;
- écran « Postes et connexions » : Réglages généraux pour l'administrateur, onglet des Paramètres pour les rôles lecteurs quand la fonction est activée.

**À valider** : relecture par l'IDE ou le cadre seulement (direction des soins) ; durée de 6 mois, rôles lecteurs, heure de fin, information des agents (délégué à la protection des données, responsable de la sécurité informatique, représentants du personnel).

## 0.159.0 — Analyse de la sauvegarde du DPI (25 décembre 2026)

- **Décision du porteur** (25 décembre 2026) : un outil analyse sur place la sauvegarde du DPI, telle quelle, sans la transmettre ; rangé dans ce dépôt sous forme de page autonome, pas dans un dépôt séparé.
- **Fichiers** : `app/analyse-dpi.html` (règles de sécurité sans aucune connexion), `app/js/analyse-dpi/` : `masque.js` (liste fermée de mots lisibles), `pdf-lecture.js` (lecteur PDF minimal), `analyse.js` (formats, relevé, rapport), `exemples.js` (sauvegarde fictive), `ecran.js` ; tests `tests/analyse-dpi.test.js` ; lien dans Paramètres, Options pour les développeurs.
- **Formats lus** : PDF, Word, Excel, LibreOffice, RTF, HTML, XML, JSON, HL7 version 2, tableaux en texte, texte, archives ZIP. Seulement reconnus : images, anciens `.doc` et `.xls`, bases, impressions. PDF protégés ou numérisés : signalés, non lus.
- **Règles** : lettres « A », chiffres « 9 » ; un intitulé inconnu n'est lisible que s'il est coché un par un ; ses chiffres restent masqués. Limite : un nom de famille identique à un mot du vocabulaire du soin (« Médecin ») resterait lisible. Dates d'écriture des fichiers et mots connus du soin présents dans l'exemple de mise en page : lisibles.
- **À reprendre dans** : `docs/fiche-technique.md`, `docs/architecture.md` (§ 7 septdecies, préparation de l'import), `kit/22` (essai d'un poste), `kit/13` et `kit/14` (information préalable), `docs/evolutions-futures.md` (import de la sauvegarde).
- **À valider** : usage sur une vraie sauvegarde (service informatique, délégué à la protection des données).

## 0.160.0 — Information médicale (module « recueil »)

Demande du porteur du 25 décembre 2026 (« Développe le module atih »), d'après ses décisions du 20 décembre. Tessera **prépare** le recueil d'informations médicalisé en psychiatrie (RIM-P) pour le département d'information médicale ; il ne transmet rien. Fonction « information-medicale » de l'onglet Validations, livrée désactivée (délégué à la protection des données, responsable de la sécurité informatique, direction des soins et commission médicale).

- **Fichiers** : `app/js/module-recueil.js` (contrat, règles), `ui-recueil.js` (écrans), `demo-recueil.js`, tests `tests/recueil.test.js`, écrans dans la partie 8. Nouvelle fourniture `isocont.periodes` (périodes d'isolement et de contention, sans les pauses, avec le lieu dédié ou non).
- **Saisies** : `RECUEIL_AVQ`, `RECUEIL_SEQUENCE`, `RECUEIL_SEJOUR`, `RECUEIL_MESURE`, `RECUEIL_RELECTURE`, `RECUEIL_FICHIER` (trace de chaque fichier préparé, écrite avant lui). Réglage `recueil` (établissement, puis service ; le cadre règle ses services).
- **Champ de cette version** : psychiatrie à temps complet. Séquences calculées, jamais saisies : coupure à la fin du mois (le dernier jour du mois), au changement d'unité, de forme d'activité ou de mode légal ; le dernier jour d'une séquence est le premier de la suivante.
- **Dépendance** : six activités, quatre niveaux, tuiles de couleur ; évaluation précédente reprise ; redemandée à chaque séquence et après 30 jours (réglable, 0 pour désactiver).
- **Présence** : nuits passées dans l'unité, sans les permissions, plus la journée du décès. **Isolement** : jours calendaires touchés par au moins deux heures continues, calculés depuis Isocont ; le jour commun à deux séquences n'est compté que dans la seconde.
- **Fichiers** : deux tableaux (séquences ; isolement et contention), sans nom ni prénom mais avec l'IPP, le numéro de séjour, la date de naissance et les diagnostics en clair ; enregistrés sur le poste de l'agent, jamais dans le dossier partagé des exports.
- **Format officiel** (fichier « Formats PSY 2027 » de l'ATIH, lu le 25 décembre 2026 ; pas d'évolution au 1er janvier 2027) : séquences au format RPS P12 (154 caractères, 8 par diagnostic associé), isolement et contention au format FICHCOMP 19 (113 caractères). Produits dès que l'établissement règle son numéro FINESS d'inscription ; FINESS géographique et secteur par service ; code postal de résidence alors demandé avec l'entrée et la sortie. Séquences incomplètes et mesures en cours écartées. Numéros de séquence et de mesure tirés de l'heure de début, stables d'un fichier à l'autre.
- **Droits par défaut** : infirmiers, dépendance ; médecins, dépendance et codage ; cadre, tout, dont le fichier. Un service garde la lecture de ses propres séquences après la mutation du patient.
- **Sources** : guide méthodologique du RIM-P 2026 et notice « Nouveautés PMSI 2027 » de l'ATIH (formats de psychiatrie inchangés en 2027) ; instruction de 2022 sur l'isolement et la contention.
- **Limites** : fichiers officiels jamais essayés avec les logiciels de contrôle de l'ATIH ; ni ambulatoire, ni temps partiel, ni médecine, chirurgie, obstétrique ; actes et transports non recueillis ; formes d'activité et numéros d'unité non datés (un changement s'applique aussi au passé).
- **À reprendre dans** : `docs/architecture.md` (nouvelle section, liste des modules de `CLAUDE.md`), `docs/fiche-technique.md`, `docs/fiche-projet.md`, `docs/evolutions-futures.md`, `kit/13`, `kit/14`, `kit/17`, guides IDE et cadre, `CHANGELOG.md`.
- **À valider** : accord et consignes du médecin de l'information médicale (correspondances des modes légaux, de sortie, comptage de l'isolement aux jours limites, règle des 48 heures entre deux mesures, type de chaque contention, forme et voie de remise du tableau) ; qui code les diagnostics ; patient détenu en soins sans consentement codé « personne détenue » ; « sortie contre avis médical » laissée à coder par l'agent ; essai des fichiers officiels avec les logiciels de l'ATIH ; double saisie avec le DPI ; durée de conservation (délégué à la protection des données).

## 0.161.0 — Information médicale : actes ambulatoires

Suite demandée par le porteur le 25 décembre 2026 (« Oui, continue »). Même fonction « information-medicale », livrée désactivée ; les actes s'activent en plus **service par service**.

- **Fichiers** : `app/js/recueil-actes.js` (règles), `ui-recueil-actes.js` (écrans), onglet « Actes ambulatoires » visible seulement si un service en relève.
- **Saisies** : `RECUEIL_ACTE` (un acte par patient ; corriger remplace, l'ancien reste au journal), `RECUEIL_ACTE_RETRAIT` (acte retiré, ou événement de l'agenda écarté, motif obligatoire), `RECUEIL_SUIVI` (diagnostics, mode légal, code postal, valables pour tous les actes du patient dans le service à partir d'une date). `RECUEIL_FICHIER` porte `genre: 'actes'`.
- **Réglages par service** : `ambulatoire`, `formeAmbu` (codes 30 à 33), `umAmbu` (numéro à part : une unité médicale n'a qu'une forme d'activité).
- **Règles** (guide du RIM-P 2026, appendice 2, grille EDGARX) : nature, lieu, modalité, métier, nombre d'intervenants ; démarche, réunion et téléexpertise sans lieu ; plusieurs patients seulement pour un groupe ; jamais d'acte pendant une hospitalisation à temps plein, en soins post-aigus ou en centre de crise (jours d'entrée et de sortie permis) ; activité réalisée seulement.
- **Agenda** : entretiens, activités et accompagnements terminés des 14 derniers jours proposés, à relever ou à écarter.
- **Patient d'un autre service** : trouvé par son numéro exact ou sa date de naissance ; seuls son nom et son service s'affichent.
- **Fichier** : tableau, et format officiel RAA P14 (96 caractères, 8 par diagnostic associé) si le FINESS est réglé ; actes incomplets écartés.
- **Droits par défaut** : actes pour les infirmiers, cadres, médecins et secrétaires (0.161.1) ; suivi codé par les cadres, médecins et secrétaires (0.161.1) ; à ouvrir par l'établissement aux aides-soignants, psychologues et assistants sociaux.
- **Correction de la 0.160.0** : « sortie contre avis médical » codée 4 par défaut (guide, § 2.1.1) ; le point correspondant de « À valider » tombe.
- **Limites** : établissements anciennement financés par dotation (pas les cliniques) ; un patient en hôpital de jour la même demi-journée n'est pas détecté ; un acte incomplet n'empêche pas les autres.
- **À reprendre dans** : mêmes documents que la 0.160.0.
- **À valider** : forme d'activité et numéro d'unité de chaque service, délai de 14 jours, métiers qui relèvent, codage du suivi par patient plutôt que par acte (médecin de l'information médicale) ; recherche d'un patient d'un autre service (délégué à la protection des données).
- **Essai d'un poste** (`kit/outils/tester-poste.ps1`) : le ménage final arrête les programmes restés ouverts sur le dossier d'essai (navigateur sans fenêtre) et insiste une dizaine de secondes ; un dossier restait parfois en place.

## 0.161.1 — Les secrétaires codent les actes ambulatoires

Demande du porteur du 25 décembre 2026 : « Les secrétaires doivent aussi pouvoir coder les actes. »

- Les secrétaires relèvent, corrigent et retirent les actes, et codent le suivi (diagnostics, mode légal, code postal). Elles ne codent pas les séquences d'hospitalisation. Le métier de l'intervenant n'est pas prérempli : elles saisissent pour un collègue.
- Accès `recueil.suivi`, séparé de `recueil.coder`, réglable par rôle.
- **À valider** : le droit de lecture du module est unique, les secrétaires lisent donc aussi les séquences et la dépendance des patients de leurs services (délégué à la protection des données, médecin de l'information médicale).

## 0.162.0 — Information médicale : hospitalisation à temps partiel

Demande du porteur du 25 décembre 2026 (« Tu peux continuer sur l'hospitalisation à temps partiel »). Même fonction « information-medicale », livrée désactivée ; s'active en plus **service par service**.

- **Fichiers** : `app/js/recueil-venues.js` (règles), `ui-recueil-venues.js` (écrans), onglet « Temps partiel » visible seulement si un service en relève.
- **Saisies** : `RECUEIL_PRISE` (prise en charge : première et dernière venue, numéro de séjour, modes d'entrée et de sortie, jours prévus, milieu scolaire), `RECUEIL_PRISE_RETRAIT` (seulement sans venue), `RECUEIL_VENUE` (une par jour ; corriger remplace), `RECUEIL_VENUE_RETRAIT` (erreur, ou patient non venu). Diagnostics, mode légal et code postal : `RECUEIL_SUIVI`, commun aux actes et aux venues du service. `RECUEIL_FICHIER` porte `genre: 'venues'`.
- **Réglages par service** : `partiel`, `formePartiel` (20, 20P, 20S, 21), `umPartiel`.
- **Règles** (guide du RIM-P 2026) : séjour distinct du temps complet ; séquence par mois et par mode légal ; journée de 6 heures ou plus, demi-journée de 3 à moins de 6 heures ; nuitées comptées en journées ; dépendance et isolement non demandés ; pas de venue pendant une hospitalisation à temps plein (jours d'entrée et de sortie permis).
- **Écrans** : « Venues du jour » (tous les patients sur une page, attendus en premier, agenda rappelé, dernière modalité reprise), jours de l'agenda sans venue sur 14 jours, liste des venues d'une séquence, fichiers. Les événements d'un patient accueilli à temps partiel dans le service ne sont plus proposés comme actes ambulatoires.
- **Fichiers préparés** : tableaux des séquences et des venues ; si le FINESS est réglé, RPS P12 et FICHCOMP 18 (47 caractères par venue). Le RPS du temps partiel est un fichier à part de celui du temps complet.
- **Droits par défaut** : accès `recueil.venues` pour les infirmiers, secrétaires, cadres et médecins.
- **Limites** : ateliers thérapeutiques (code 23) absents des formats 2027, non proposés ; pas de séances des établissements privés ; un passage entre deux unités à temps partiel ouvre deux prises en charge, alors que le guide y voit un seul séjour ; une venue de moins de 3 heures ne se relève pas ; fichiers jamais essayés avec les logiciels de contrôle de l'ATIH.
- **À reprendre dans** : mêmes documents que la 0.160.0.
- **À valider** (médecin de l'information médicale) : venue du dernier jour du mois comptée dans le mois qui se termine ; séquence d'un mois sans venue transmise à zéro ; type de venue d'une nuitée codé 1 ; modalité sur deux caractères cadrée à gauche ; réunion ou non des deux fichiers RPS.

## 0.163.0 — Information médicale : isolement et contention seulement

Le porteur a indiqué le 25 décembre 2026 que ces mesures « seront probablement les seules à être fournies dans un premier temps ». Réglage ajouté par Claude dans ce sens, désactivé par défaut, à confirmer par le porteur.

- **Réglage** `recueil.mesuresSeules` (établissement, puis service ; le cadre règle ses services) : « Fournir seulement l’isolement et la contention ».
- **Effet** : seules les séquences avec une mesure sont montrées ; à compléter : numéro de séjour, mode légal, type de chaque contention, motifs (si demandés). Ni dépendance, ni diagnostics, ni entrée et sortie, ni temps partiel, ni actes ambulatoires, ni leurs rappels. Rien n’est effacé : tout revient si la case est décochée.
- **Fichiers** : tableau de l’isolement et de la contention et, si le FINESS est réglé, FICHCOMP 19 ; aucun RPS.
- **Relecture** : l’empreinte ne porte que sur les mesures, le séjour et le mode légal ; changer le réglage fait apparaître les séquences déjà relues ou transmises comme modifiées.
- **À reprendre dans** : mêmes documents que la 0.160.0 ; guide du cadre (réglage).
- **À valider** (médecin de l’information médicale) : le numéro de séjour de Tessera doit être celui des résumés de séquence produits par le dossier patient informatisé.

## 0.164.0 — Documents légaux de psychiatrie (module « legaux »)

Demande du porteur du 25 décembre 2026, d'après une maquette relue et corrigée avec lui (« Ok pour coder », 25 décembre). Remplace la décision du 7 novembre 2026 qui écartait les échéances des certificats (`docs/evolutions-futures.md`, « Agenda : échéances des certificats légaux » et liste des pistes écartées : à corriger). Fonction « documents-legaux » de l'onglet Validations, livrée désactivée : le module est masqué tant qu'elle l'est.

- **Fichiers** : `app/js/module-legaux.js` (contrat, calculs), `legaux-textes.js` (documents, modèles, destinataires proposés), `ui-legaux.js`, `ui-legaux-document.js`, `ui-legaux-reglages.js`, `demo-legaux.js`, tests `tests/legaux.test.js`, écrans dans la partie 8. Isocont : fourniture `isocont.suiviJuge`, formulaires `isocont.tiers` et `isocont.jld` (préremplis), décompte des heures ajouté à la suite d'un autre PDF.
- **Saisies** : `LEGAUX_DOC`, `LEGAUX_SIGNATURE`, `LEGAUX_DECISION`, `LEGAUX_PAPIER`, `LEGAUX_ENVOI`, `LEGAUX_FAIT`, `LEGAUX_SUIVI`, `LEGAUX_ANNULATION`. Réglage `legaux` (établissement, puis service ; un service ne garde que ses différences ; le cadre règle ses services).
- **Décisions du porteur (25 décembre 2026)** : la secrétaire complète la partie administrative, et la partie médicale sous dictée, avant la signature ; destinataires et modèles réglables (publipostage, reprise d'un modèle Word) ; signataire réglable pour chaque document (psychiatre, tout médecin, contreseing) ; signature sur papier ou dans Tessera ; information nouvelle du préfet (loi du 27 juillet 2026) désactivée par défaut ; module limitable à l'isolement et à la contention ; courrier au juge et décompte des heures produits ensemble ; information des proches par appel, notée une seule fois dans Isocont ; PLEX comme moyen d'envoi, réglable ; le psychiatre signe avant le directeur ; un certificat accompagne la saisine en isolement et en contention (réglable).
- **Choix de Claude, à confirmer** : passage entre demande d'un tiers, urgence et péril imminent = même mesure, passage vers ou depuis une décision du préfet = nouvelle mesure ; mesure d'hospitalisation close avec le séjour, programme de soins suivi après la sortie ; arrêtés du préfet attendus à 1 mois, 4 mois, puis tous les 6 mois ; plus aucune échéance du juge après une mainlevée ; « sans délai » = 4 heures proposées ; signature du directeur attribuée à personne par défaut ; aucune échéance réclamée pour le passé d'une mesure reprise.
- **Limites** : Tessera n'envoie rien, l'envoi est noté ; la signature dans Tessera n'est pas une signature électronique qualifiée ; d'un modèle Word, seul le texte est repris (la mise en page vient du papier à en-tête) ; pièces signées sur papier à joindre à la main ; sortie non accompagnée créée à la main (pas lue dans l'Agenda) ; décisions et réévaluations médicales de l'isolement à prendre dans le dossier informatisé, faute d'exister dans Isocont ; les médecins n'ont pas, par défaut, le droit d'inscrire dans Isocont l'information des proches (IDE, aides-soignants et cadres l'ont).
- **À reprendre dans** : `docs/architecture.md` (nouvelle section), liste des modules et § 7 de `CLAUDE.md`, `docs/fiche-technique.md`, `docs/fiche-projet.md`, `docs/evolutions-futures.md`, `docs/consignes-isocont.md` (fourniture et formulaires), `docs/modules.md`, `kit/13`, `kit/14`, `kit/17`, `kit/18`, guides IDE et cadre, nouveau guide secrétaire, `CHANGELOG.md`.
- **À vérifier** : circuit des permissions « contrainte » de l'Agenda au regard de la loi du 27 juillet 2026 (information du préfet 48 heures avant).
- **À valider, direction juridique** : point de départ du mois en demande d'un tiers et péril imminent (Cass. 1re civ., 20 mars 2024, n° 22-21.919, lu seulement dans une chronique : un jour de plus que le calcul de Tessera) ; compte du huitième jour ; valeur d'un certificat signé par un interne ; valeur de la signature dans Tessera ; délai de remise des pièces au greffe ; textes des modèles fournis ; convention d'usage de PLEX.
- **À valider, autres** : accès aux documents d'un patient en programme de soins qui n'est plus présent, conservation, texte médical tapé par la secrétaire (délégué à la protection des données) ; circuit des signatures et des envois (direction des soins, commission médicale, bureau des soins sans consentement) ; droits de signature et fichiers PDF enregistrés sur le poste (responsable de la sécurité informatique).
