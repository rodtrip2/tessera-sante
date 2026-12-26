# Guide utilisateur

*Tessera Santé — connexion, modules, fiche patient, agenda du service, journal. À lire en 15 minutes. Le module Isolement et contention a son propre guide (document 12) et un guide pratique illustré pour les IDE et AS (document 08).*

Tessera ne remplace pas le dossier patient informatisé (DPI) : le dossier clinique y reste. **N'écrivez aucune donnée clinique dans Tessera** (motif d'un accompagnement, symptôme, traitement), sauf dans les modules prévus pour cela si votre établissement les a activés (Données cliniques, Prescriptions et surveillance, Transmissions, Observations médicales, Suivi social) : seulement ce qui sert à organiser et à tracer.

## 1. Se connecter

1. Ouvrir le lien ou l'icône de Tessera Santé (Edge ou Chrome).
2. Cliquer *Reprendre* (ou, la première fois, *Ouvrir le dossier réseau du service* et choisir le dossier indiqué par votre cadre). Autoriser l'accès si le navigateur le demande.
3. Saisir votre identifiant et votre mot de passe, laisser **Données réelles** coché, puis *Se connecter*.
4. **Première connexion** (ou après une réinitialisation) : choisissez aussitôt votre mot de passe personnel. Règle par défaut (recommandation de la CNIL) : 12 caractères mêlant majuscules, minuscules, chiffres et caractères spéciaux, ou 14 caractères avec trois de ces familles, ou une **phrase d'au moins 7 mots** (la plus facile à retenir) ; les mots de passe courants et ceux qui reprennent votre nom sont refusés. Bouton *Mot de passe* pour le changer ensuite.
   - **Clé de sécurité exigée pour votre rôle** (si l'établissement l'a décidé) : à la connexion suivante, Tessera vous demande d'associer votre clé ; ensuite, il faut le mot de passe **et** la clé (et son code, si demandé). Vous pouvez associer jusqu'à 5 clés (une clé de rechange, gardée en lieu sûr) : *Mot de passe → Mes clés de sécurité*, présentez une clé déjà associée avec votre mot de passe, puis branchez la nouvelle. Clé perdue : retirez-la depuis le même écran avec une autre de vos clés ; sans autre clé, votre cadre ou l'administrateur réinitialise votre mot de passe. Au changement de mot de passe, présentez chacune de vos clés pour les garder.
   - **Trop d'essais incorrects sur ce poste** : après 5 mots de passe erronés, le poste fait attendre 30 secondes, puis un peu plus à chaque nouvel échec (15 minutes au plus). Une connexion réussie remet le compteur à zéro.
5. La session se verrouille seule après quelques minutes sans activité ; pensez à *Verrouiller* en quittant le poste. Un compte est personnel : ne le prêtez pas.

Un bandeau signale si l'horloge de votre poste est décalée de plus de 5 minutes : prévenez le service informatique (les échéances en dépendent).

À l'ouverture de votre session, l'outil vérifie que le coffre des clés est bien celui signé par l'administrateur. S'il affiche une alerte sur l'intégrité du coffre, ne saisissez rien et prévenez votre cadre ou l'administrateur.

## 2. L'écran

- **En-tête** (une seule rangée) : liste des services (seulement ceux qui vous sont affectés), votre nom et vos rôles, *Rechercher*, *Signaler*, *Verrouiller*, et le menu **Plus ▾** : *Mot de passe*, *Exports*, *Affichage* (taille du texte, hauteur des lignes), *☾ Sombre* / *☀ Clair* (mémorisé pour votre compte), *À propos*, *Ce qui a changé*.
- **Après une mise à jour** : un bandeau propose *Voir ce qui a changé* pour votre rôle, une seule fois. Vous le retrouvez dans le menu **Plus ▾**.
- **Messages pour vous** (remplacement en cours, retour d'absence, fiches à confirmer) : en entier dans *Aujourd'hui* ; dans les autres fenêtres, repliés sur une ligne (« 3 messages pour vous ») que vous dépliez d'un clic.
- **Confirmations et messages** : Tessera demande confirmation dans sa propre fenêtre (*Annuler* / *Confirmer*, bouton rouge pour une suppression ou un refus ; Échap = Annuler) ; ses messages d'information ou d'erreur s'affichent en bas à droite et se ferment d'un clic ou d'eux-mêmes.
- **Barre des modules**, en bas de l'écran (comme la barre des tâches de Windows) ou à gauche, à votre choix : un bouton par module ouvert à vos rôles, avec son icône — *Patients*, *Isolement et contention*, *Agenda du service*, *Administration* (administrateur). Un clic ouvre la fenêtre du module ; l'onglet que vous y aviez laissé est retrouvé. Le menu **Modules** permet de chercher un module, de l'ouvrir et de l'**épingler** dans la barre ; un clic droit sur un module de la barre le désépingle. Dans ce menu (rubrique *Disposition de la barre*) ou dans *Plus › Affichage*, choisissez la barre **en bas** ou **à gauche**, et si elle se **rétracte** d'elle-même (languette en bas, colonne d'icônes à gauche, dépliées au survol) ; ce choix vous suit sur tous les postes.
- **Barre par groupes** (sauf si votre établissement l'a désactivée) : la barre montre des groupes — *Aujourd'hui*, *Agenda*, *Mes documents*, *Unité*, *Patient*, *Isolement et contention*, *Équipe*, *Logistique*, *Qualité*, *Paramètres* — et les modules sont les onglets du groupe, en haut de la fenêtre. La *Messagerie* est en haut de l'écran. Vos droits ne changent pas. *Plus ▾ → Disposer la barre…* : revenir à un bouton par module, changer l'ordre, masquer un groupe. L'Administration s'appelle alors **Paramètres** ; vous y trouvez *Mes réglages*.
- **Fenêtre du module** : son nom et son icône, puis **ses propres onglets** — par exemple *Liste des patients* pour Patients ; *Agenda*, *Alertes*, *Mon agenda*, *Tâches récurrentes* pour l'Agenda ; *Patients* (statistiques par patient), *Tableau de bord*, *Mesures*, *Juge*… pour l'isolement et la contention. Le *Journal* est le dernier onglet de chaque fenêtre.
- **Onglet Journal** : les saisies que votre rôle vous permet de voir (section 6).
- **Largeur des colonnes** : dans un tableau, glissez le bord droit du titre d'une colonne pour l'élargir ou la rétrécir ; double-clic sur ce bord : largeur automatique. Dans la liste des patients, la largeur fait partie de l'affichage (*Enregistrer cet affichage…* pour la garder) ; dans *Isolement et contention*, elle est réglée par le cadre (pour ses services) ou l'administrateur (pour l'établissement) ; ailleurs, elle est gardée pour votre compte sur tous les postes. Les grilles (agenda, planning des véhicules, présences médicales) gardent leur largeur.

Vous voyez un module dans un service si le module y est **activé**, si vous êtes **affecté** au service et si votre **rôle** y donne accès. S'il vous manque un module ou un service, demandez à l'administrateur.

## 3. Patients : la fiche commune

La fiche patient est partagée par tous les modules : une correction faite ici vaut partout.

- **Liste des patients** (fenêtre *Patients*), réglable par chacun :
  - *Patients* : hospitalisés, hospitalisés et sorties récentes (7 derniers jours par défaut), ou tous ;
  - *Présentation* : en liste, ou **par chambre** ;
  - *Tri* (ou clic sur l'en-tête d'une colonne), *recherche* (nom, IPP, chambre), *Filtres* (mode d'hospitalisation, médecin, référent) ;
  - *Couleur selon le mode* : couleur de la ligne ou du texte selon le mode d'hospitalisation (couleurs réglées par l'établissement) ;
  - *Colonnes…* : colonnes affichées et leur ordre (IPP, âge, unité, chambre et lit, entrée, sortie, mode, médecins, référents, psychologue, suivi social, protection… et, si vous avez accès à l'isolement et la contention, mesures en cours, cumuls sur 15 jours et vigilance) ;
  - *Affichage* : affichages proposés par l'établissement pour votre service et votre métier (par exemple « Par chambre », « Isolement et contention ») et **vos affichages** (*Enregistrer cet affichage…*, gardés pour votre compte sur tous les postes).
- **Liste du service** : affichage proposé par votre cadre (chambre, nom, entrée, jours d'hospitalisation, motif si les données cliniques sont activées, médecins, référents). La chambre gardée pendant une mesure d'isolement est en violet. *Patients sortis…* ouvre à part les patients sortis, sur la période de votre choix ; une date passée montre la liste telle qu'elle était, sur un fond différent.
- **Chambres** (IDE, secrétaire, cadre pour les changements) : cliquez sur un patient puis *Placer ici*, ou faites-le glisser vers un lit. Lit occupé : annulez, inversez les deux patients ou mettez l'occupant en attente. Vers une chambre d'isolement, Tessera propose de créer la mesure. Un patient admis sans chambre apparaît « à installer ». Permission : départ et retour prévu ; le retour se valide toujours à la main (*Valider le retour…*). *+ Admission* : nouvelle fiche et entrée dans le service, statut de l'identité seulement (le matricule INS n'est pas conservé). Onglet *Mouvements* : ce qui a changé sur une période.
- **Mesures d'isolement et de contention du patient** : onglet de sa fiche (mesures, bilan, graphique de l'heure à l'année), si vous avez accès à ce module.
- **Statistiques d'isolement et de contention par patient** et *Fiches peut-être en double* : onglet *Patients* de la fenêtre *Isolement et contention* (inchangé) ; la fusion est réservée au cadre de santé (*Fusionner…*).
- **Identité** (référentiel national d'identitovigilance, RNIV) : le champ *Prénom* est le **premier prénom de naissance**, tel qu'il figure sur la pièce d'identité ; le *Prénom utilisé* (celui par lequel le patient se fait appeler) se saisit à part. Le **statut de l'identité** (provisoire, récupérée, validée, qualifiée) est tenu par le bureau des entrées et repris du DPI : ne le changez pas sans pièce d'identité. Selon le réglage de l'établissement, le patient est affiché « NOM DE NAISSANCE Prénom, né(e) le…, sexe », puis son nom et prénom utilisés. Repères dans la liste : *identité douteuse*, *identité fictive*, *identité provisoire*, **homonyme** (un autre patient hospitalisé porte le même nom ou presque : vérifiez deux fois avant tout soin ou toute saisie). Le panneau *Doublons possibles (identité)* liste les fiches aux mêmes traits ; la fusion est réservée au cadre.
- **+ Nouvelle fiche** (IDE, secrétaire, cadre par défaut ; l'AS consulte ; selon le réglage de l'établissement, l'IPP peut être exigé, ou la création réservée à l'import du DPI) : nom, premier prénom de naissance, prénom utilisé, nom de naissance, lieu de naissance (facultatif), statut de l'identité, sexe, date de naissance, identifiant permanent du patient (IPP), service ; selon le service, médecins de 1re et 2e ligne, référents soignants, **psychologue** (choisi dans la liste commune des psychologues), **suivi par l'assistant(e) social(e) du service** (oui ou non, nom facultatif), **données ajoutées** réglées par l'établissement ou le cadre pour le service (chacun saisit celles que son rôle permet ; notes et check-lists s'enregistrent aussitôt), protection juridique, et en psychiatrie le **mode d'hospitalisation** (avec sa date de début). Le mode fait partie de la fiche : il est lu par tous les modules.
- **Fiche** : *Modifier* les champs ; mode d'hospitalisation actuel et *Historique et changement…* (changement daté, rétroactif possible) ; **séjours** (*+ Nouveau séjour* : numéro de séjour ou IEP, entrée, sortie, unité, chambre et lit ; le séjour en cours est affiché en tête ; la **sortie prévisionnelle** se saisit dans la Vue d'ensemble : date, période ou précision, chaque changement gardé) ; **historique** de chaque champ (qui, quand, ancienne → nouvelle valeur).
- **Agenda du patient** (dans la fiche) : les éléments des 60 prochains jours qui le concernent ; *+ Événement pour ce patient* ouvre l'ajout à l'agenda avec le patient déjà choisi.
- **Importer la liste du DPI…** : reprise de la liste des patients présents exportée du dossier patient informatisé (document 11).
- **Gérer les données ajoutées…** (cadre pour ses services, administrateur) : depuis la fiche, créer ou régler une donnée ajoutée des patients sans passer par l'administration.
- **Exporter ses données (droit d'accès)** (cadre, administrateur) : toutes les données du patient, tous modules confondus, sans le nom des professionnels et sans les informations marquées « concernant un tiers » ; l'export est tracé au journal.
- **Consultations** (si l'établissement a activé la traçabilité des consultations) : l'ouverture de la fiche d'un patient, de ses mesures d'isolement et de contention, de ses données cliniques et les exports à son nom sont tracés à votre nom. Le cadre, le cadre supérieur et le directeur des soins (par défaut) lisent ce registre dans l'onglet *Consultations* de la fenêtre Patients.

## 4. Agenda du service

### Consulter

- Onglet *Agenda* : vue **Semaine** ou **Jour**, flèches ◀ ▶ et *Aujourd'hui*, filtre par type (accompagnement, entretien, activité thérapeutique, réunion, permission de sortie, sortie du patient, autre événement, tâches).
- **Semaine** : en haut de chaque jour, une ligne **« Sans heure »** (alertes, échéances du juge, permissions à faire valider, tâches sans heure, absences, éléments sur plusieurs jours comme une permission de week-end) ; dessous, une **grille horaire** où chaque élément est placé à son heure, ceux qui se chevauchent côte à côte ; une ligne rouge marque l'heure actuelle. Un clic sur le nom d'un jour ouvre la journée.
- **Jour** : une **colonne par type** (accompagnements, entretiens, activités, réunions, sorties et permissions, tâches), chacune avec sa ligne « sans heure » ; absents et alertes du jour en tête.
- Chaque élément a la **couleur de son type** (légende sous la grille ; couleurs réglables par l'établissement) et montre la plage horaire, les patients désignés selon le réglage — initiales par défaut —, les professionnels prévus, les accompagnateurs, la check-list, la répétition (↻). Survolez un élément pour le lire en entier.
- Un élément marqué du nom d'un **autre service** concerne un patient hospitalisé chez vous (par exemple un accompagnement par l'équipe d'une autre unité) : il se consulte ici et se modifie dans l'agenda de son service. Vous pouvez toujours y **ajouter un commentaire**.
- En tête, un **résumé** signale les alertes de l'équipe, les échéances du juge (magistrat du siège du tribunal judiciaire, anciennement juge des libertés et de la détention, JLD) sous 72 h et les points de check-list en retard : *Voir les alertes*.

### Planifier (accès « Planifier » : IDE, secrétaire, cadre par défaut)

*+ Nouveau* : choisissez ce que vous ajoutez — un événement (catégories du service : accompagnement, entretien, examen, activité, réunion, audience juge, permission de sortie, sortie du patient, autre, et celles ajoutées par l'établissement ; les préréglages de la catégorie remplissent durée, lieu, transports…) ou une **tâche** (tâche de l'équipe ; tâche du service pour les rôles qui règlent les tâches). Pour un événement : intitulé, **jour et heure de début, jour et heure de fin** (un élément peut durer plusieurs jours, par exemple une permission de 48 h ; une alerte prévient au-delà de la durée maximale de la catégorie), lieu, service, patients du service (recherche), professionnels prévus (comptes du service, ou nom libre pour un intervenant extérieur). Un professionnel prévu qui a saisi une absence ce jour-là est signalé sur l'élément.

- **Entretien** : médical ou infirmier, individuel ou avec la famille ; un ou plusieurs professionnels prévus. L'intitulé est facultatif.
- **Accompagnateurs nécessaires** : indiquez combien d'accompagnateurs il faut, sans les nommer. Les agents **s'inscrivent** eux-mêmes (bouton *S'inscrire* sur l'élément, date par date) et peuvent *Me désinscrire* ; l'élément affiche « Accompagnateurs 1/2 » (en orange tant qu'il en manque). Les professionnels prévus comptent. Dans l'élément ouvert, *Inscrire un collègue…* (IDE, AS, secrétaire, cadre par défaut) inscrit ou désinscrit un collègue : **il en est informé dans sa session** (bandeau en tête de l'agenda et de *Mon agenda*, pastille rouge sur le bouton *Agenda du service* de la barre des modules) jusqu'à ce qu'il clique *Vu*.
- **Consigne pour les accompagnateurs** (facultatif, texte libre) : ex. « 1 IDE le matin, 1 AS l'après-midi », « un éducateur de préférence ». Elle s'affiche dans l'élément et au survol du badge « Accompagnateurs » ; elle n'empêche personne de s'inscrire. Pour un élément répété, elle se règle pour une date ou pour toutes.
- **Permission de sortie** : notez la **demande** du patient (statut « Permission de sortie (demande) »). Une alerte « Faire valider la permission » s'affiche dans l'agenda et dans l'onglet *Alertes* jusqu'à la validation médicale, attendue avant le début selon le mode d'hospitalisation (par défaut 48 h avant pour un patient en SDRE, 24 h pour SDT, SDTU et SPI, jusqu'au dernier moment en soins libres ; réglable) ; elle passe en rouge une fois l'échéance dépassée. Une fois la permission signée, ouvrez-la, choisissez « Permission validée » et le médecin signataire.
- **Examen** : type d'examen (liste proposée ou texte libre), lieu ; cochez *VSL à prévoir* et *Patient accompagné* si besoin.
- **Audience juge** (services de psychiatrie) : patients convoqués, VSL à réserver (un ou plusieurs), soignants à prévoir.
- **Ajouter** (barre sous la répétition, pour tout événement) : *+ Patients*, *+ Transport* (VSL, taxi, ambulance, véhicule du service ; nombre, précision), *+ Accompagnateur* (nombre à trouver ; un accompagnateur désigné se coche dans *Professionnels prévus*), *+ Permission à faire valider*, *+ Validation (médicale ou autre)* avec son intitulé et son délai. Une fois l'élément enregistré, ouvrez-le à la bonne date pour *Marquer réservé* un transport ou enregistrer une validation (*Validée (signée)…*, *Refusée…*, avec le nom du signataire). Tant que ce n'est pas fait, l'agenda affiche « Réserver : … » ou « Faire valider … ».
- **Élément répété ouvert à une date** : choisissez en haut de la fenêtre **cette date seulement** (par défaut) ou **toutes les dates**. Pour une date, vous réglez ses patients, professionnels prévus, accompagnateurs, transports, validations, check-list, horaires (vous pouvez la décaler, même à un autre jour) et lieu ; « Date modifiée » s'affiche sur l'élément. *Annuler cette date…* la garde barrée dans l'agenda (ex. « aucun patient convoqué ») ; *Rétablir cette date* ; *Reprendre les réglages communs*. Le type, le service et la répétition se changent pour toutes les dates. Exemple : l'audience juge chaque mercredi de 9 h 30 à midi, créée sans patient (elle s'affiche alors en transparence ; l'établissement choisit les catégories concernées dans *Administration → Agenda du service → Catégories d'événements*, audience juge par défaut), puis complétée chaque semaine avec les patients convoqués, les VSL et les soignants.
- **Répétition** : tous les jours ou tous les N jours ; chaque semaine ou toutes les N semaines, jours cochés (ex. **le mercredi tous les 15 jours**, mardi et vendredi) ; chaque mois ou tous les N mois à la même date ; ou **un jour repéré** : *Le* [1er, 2e… dernier, avant-dernier] [lundi… dimanche, week-end, jour ouvré, jour] [du mois, du trimestre, du semestre, de l'année] (ex. **1er dimanche du trimestre**, **dernier vendredi du mois**, dernier week-end du mois). La répétition choisie s'affiche en toutes lettres sous les champs. Jusqu'à une date ou sans fin. Une modification s'applique à toutes les dates. *Retirer cette date* supprime une seule date ; *Retirer cette date et les suivantes* arrête la répétition à partir de la date ouverte.
- **Check-list** (ex. sortie d'un patient) : *Ajouter un modèle…* reprend une liste réglée par l'établissement ; on peut ajouter des points libres. Chaque point a un **délai** (le jour même, la veille, 2 jours avant…) : non coché à temps, il passe « en retard » (rouge). Les points se cochent après l'enregistrement, date par date (qui et quand sont gardés).

### Tâches

- Les tâches s'ajoutent **dans l'agenda** (*+ Nouveau*). Elles apparaissent chaque jour dû : à leur heure dans la grille, ou dans la ligne « sans heure ». Cochez-les quand elles sont faites (nom et heure gardés) ; un clic sur leur nom les modifie si votre rôle le permet. Une tâche affectée à un agent porte son nom (« → nom »).
- Onglet *Tâches récurrentes* (rôles qui règlent ou ajustent les tâches) : la liste des tâches du service et des tâches récurrentes :
  - **tâche du service** (créée par le cadre ou un rôle qui règle les tâches) : vous la cochez ; avec l'accès « Ajuster les tâches du service » (IDE par défaut), vous pouvez **affecter un agent** pour une date ou certains jours de la répétition (bouton *Affecter* dans l'agenda, ou *Ajuster*), et selon le réglage changer l'heure ou la précision. Vous ne pouvez pas la supprimer ;
  - **tâche de l'équipe** (*+ Nouveau → Tâche de l'équipe* dans l'agenda) : toute l'équipe peut la modifier ou la supprimer ; ponctuelle seulement, sauf si l'établissement permet les tâches récurrentes.

### Absences

*+ Absence* (agenda ou *Mon agenda*) : chacun saisit les siennes ; le cadre saisit celles de l'équipe. Premier et dernier jour ; **motif facultatif** (congé, formation, réunion extérieure, autre), jamais de motif médical.

### Alertes

Onglet *Alertes* :

- **Alertes de l'équipe** (*+ Nouvelle alerte*) : type (liste du service : à voir par le médecin, par le psychologue… ou « Autre » avec un intitulé), patient du service facultatif, « à faire avant le » (date, heure), pour toute l'équipe, un rôle ou une personne, précision sans donnée clinique. L'alerte reste affichée jusqu'à **Vu** (qui, quand) ; *Remettre à voir* si besoin. Elle passe en rouge une fois la date dépassée.
- **Échéances du juge** (si votre rôle a l'accès aux envois au juge) : prochaine démarche de chaque mesure d'isolement ou de contention en cours, dépassée ou dans les 72 heures, calculée par le module Isolement et contention. L'envoi se trace dans ce module (onglet *Juge*).
- **Permissions et validations à obtenir** : échéance de chaque validation (selon le mode d'hospitalisation pour une permission) ; un clic ouvre l'élément.
- **Transports à réserver** (15 jours) et **accompagnateurs à trouver** (7 jours, avec *S'inscrire*).
- **Points de check-list en retard** et **réunions des 7 prochains jours** : un clic ouvre l'élément.

### Mon agenda

Votre semaine, tous vos services réunis : vos rendez-vous personnels et partagés, les éléments où vous êtes prévu(e) ou inscrit(e) comme accompagnateur, les tâches qui vous sont affectées ou qui reviennent à votre rôle, vos absences, et les alertes qui vous sont adressées.

- **+ Rendez-vous** : votre agenda personnel (titre, journée entière ou horaire, lieu, note ; jamais de donnée clinique). Il est chiffré pour vous seul ; partagé avec un ou plusieurs collègues, il est chiffré pour les participants seuls, que chacun peut modifier ou quitter.
- **Synchroniser avec la messagerie…** (si l'établissement l'a activé) : vos tâches et votre agenda Tessera sont copiés dans l'agenda de votre messagerie (« Tessera — tâches », « Tessera — agenda »), puis sur votre téléphone avec l'application DAVx5, **dans les deux sens** :
  - une tâche ou un rendez-vous créé, modifié, coché ou supprimé sur le téléphone l'est aussi dans Tessera (pour tous les participants s'il est partagé) ; un événement créé sur le téléphone dans « Tessera — agenda » devient un rendez-vous personnel ;
  - pour un élément du service (sans identité de patient : type, lieu, horaire), seul un changement d'horaire revient, et seulement si vous pouvez le modifier dans Tessera ; le reste est remis comme dans Tessera ;
  - réglages : identifiant et mot de passe de votre messagerie (gardé pendant la session ou, si vous le choisissez, mémorisé chiffré pour vous seul ; redemandé quand il change), fréquence (de toutes les minutes à toutes les heures, ou à la demande), agenda de la messagerie à afficher dans Mon agenda (en pointillés, pour vous seul) ;
  - sur le téléphone : ajouter le compte de la messagerie dans DAVx5 et cocher les listes « Tessera » ; les tâches s'affichent dans une application de tâches compatible (jtx Board, Tasks.org, OpenTasks). Votre téléphone doit être verrouillé par un code.

## 5. Véhicules de l'établissement

Fenêtre *Véhicules* (icône de voiture ; la pastille compte les signalements en cours).

- **Véhicules** : une carte par véhicule du service (et des véhicules prêtés ou mis à disposition par un autre service) : immatriculation, places, parking, informations ajoutées par l'établissement, signalements en cours, prêts, prochaines réservations.
- **Réserver** : choisissez le service, le véhicule, le départ et le retour ; l'écran indique aussitôt si le véhicule est **disponible** (ou pourquoi il ne l'est pas : déjà réservé, prêté, hors service). Motif court, sans donnée clinique. Vous pouvez annuler votre propre réservation.
- Le **motif** est obligatoire pour une réservation comme pour une pré-réservation (court, sans donnée clinique).
- **Pré-réserver** (Nature : « Pré-réservation ») : le véhicule reste réservable. Qui réserve sur ce créneau voit votre nom et votre motif et peut forcer la réservation ; vous en êtes alors informé(e), ainsi que les personnes désignées pour le service (bandeau dans la fenêtre Véhicules, à marquer « Vu »). Par défaut : le cadre et la secrétaire ; le cadre les modifie avec *Information des pré-réservations…* (rôles, groupes d'agents, agents nommés ; l'auteur est toujours informé). *Confirmer la réservation* transforme une pré-réservation en réservation.
- **Depuis l'agenda** : dans un événement, *+ Transport* puis « Véhicule du service » et choix du véhicule (disponibilité affichée selon les horaires). À l'enregistrement, le véhicule est réservé et le transport passe « réservé » ; si le véhicule est déjà pris, vous êtes averti(e) avant d'enregistrer. La réservation suit l'événement : horaires ou véhicule changés, date annulée, événement supprimé. Pour un événement répété, les dates des 4 prochaines semaines sont réservées d'office, les suivantes avec *Réserver le véhicule* à la date.
- **Réservations** : planning sur 7 jours, une ligne par véhicule ; réservation en pointillé = faite depuis l'agenda ; « + » réserve le véhicule ce jour-là.
- **Signalements** : *Signaler…* (faire le plein, voyant allumé, à nettoyer, entretien à prévoir, dégât, information) ; *Fait* quand c'est réglé.
- **Cadre** : *+ Nouveau véhicule*, *Modifier* (décochez « En service » pendant une immobilisation), *Prêter ou mettre à disposition…* (prêt : seul le service emprunteur réserve pendant la période ; mise à disposition : d'autres services peuvent aussi réserver). *Administration → Véhicules* : types de véhicules, informations ajoutées (oui ou non, texte, liste, date, nombre), types de signalements.

## 5 bis. Suivi médical

Fenêtre *Suivi médical* (la pastille compte les patients en retard d'entretien ou de contrat et les patients sans médecin). Les patients y sont toujours écrits « NOM Prénom (ch. 12, J24) » : chambre et jour d'hospitalisation.

- **Présences médicales** : *Par service* (une ligne par médecin, matin et après-midi ; lignes des gardes et astreintes, des psychiatres présents et du somaticien ; bandeau quand aucun psychiatre n'est présent sur une demi-journée) ou *Par médecin* (sa semaine dans tous ses services). *+ Présence, absence, garde* : nature, médecin, service ou lieu (les urgences, par exemple), jours, matin et après-midi, répétition (chaque semaine, toutes les deux semaines, une date), remplaçant en cas d'absence. Cliquez une case pour voir ce qui est prévu. Pour une présence répétée : *Modifier ce jour seulement* ou *Retirer ce jour seulement* (les autres semaines ne changent pas), *Modifier toute la série*, *Arrêter la série à partir de ce jour* ; pour une saisie d'un jour : *Modifier*, *Retirer* ; *Ajouter autre chose ce jour*. Un jour modifié dans une série est marqué d'un astérisque (*), avec le détail au survol ; *Rétablir ce jour* le remet comme dans la série.
- **Entretiens et contrats de soins** : dernier entretien médical et dernière réévaluation du contrat de chaque patient, en rouge quand le délai est dépassé (le délai dépend du nombre de jours depuis l'entrée). *Cocher les patients vus…* : date, médecin et ce qui a été fait ; **rien n'est coché d'office** : les patients du médecin sont en bleu (1re ligne) ou en orangé (2e ligne) ; *Cocher ses patients* les coche en un clic. *Historique* permet d'annuler une saisie erronée. Seules les dates sont gardées.
- **Patients par médecin** : une ligne par médecin, une colonne pour la 1re ligne et une pour la 2e, avec les dates du dernier entretien et du dernier contrat ; la ligne *Non attribués* en tête. *+ Ajouter un patient* dans une case attribue ce médecin au patient (une confirmation est demandée s'il en avait déjà un à ce niveau).
- **Médecins** : la liste commune (fiche patient, Isolement et contention, Suivi médical). Le cadre et la secrétaire ajoutent les médecins, dont les **intérimaires** (avec leur période). Changer le nom d'un médecin ou le rattacher à un compte ne coupe aucun lien : les saisies le suivent. *Noms à rattacher* : noms écrits dans les saisies et absents de la liste (créer la fiche, rattacher à un médecin, ou laisser tels quels).
- **Médecin non répertorié** : dans toute liste de médecins, *+ Médecin non répertorié…* l'ajoute aussitôt, « à confirmer » ; le cadre et la secrétaire voient un bandeau et le **confirment** (en corrigeant le nom au besoin), le **réunissent** avec un médecin déjà connu, ou le **refusent**.
- **Psychologues** : liste commune des psychologues (psychologue clinicien, neuropsychologue, psychologue du travail), gérée comme celle des médecins par le cadre et la secrétaire ; *+ Psychologue non répertorié…*, *Noms à rattacher* pour les noms déjà saisis dans les fiches.
- **Imprimer** : chaque tableau s'imprime sur une page dédiée (A4 paysage, mention « Document confidentiel », noms en gras, dates dépassées soulignées avec ⚠).

## 5 ter. Vue d'ensemble

Fenêtre *Vue d'ensemble* : un onglet par vue ouverte à votre rôle et à vos services, puis *Instantanés*.

- **Lire** : une ligne par patient (ou par médecin, ou par agent), rangée en groupes (ex. « Entrés depuis le… », « Présents depuis plus de 90 jours ») ; en tête, le bandeau de synthèse (patients, places disponibles, sorties prévues, âge moyen…) ; sous le tableau, la **légende des couleurs**.
- **Modifier sur place** : cliquez une case modifiable (cadre au survol), saisissez, **Entrée** pour enregistrer, **Échap** pour annuler. Pour une note, une check-list, une période, une sortie prévisionnelle ou un entretien, une petite fenêtre s'ouvre (un entretien demande la date et le médecin). L'enregistrement se fait dans le module de la donnée, avec votre nom et l'heure ; vos droits y sont les mêmes que dans la fiche patient ou le Suivi médical.
- **Notes** : courtes et organisationnelles, avec une importance (information, important, urgent) ; une note se retire par son auteur ou le cadre, elle reste dans l'historique. **Aucune donnée clinique.**
- **Feuille du staff** (rôles réglés pour la vue, le cadre par défaut) : *Préparer la feuille*, complétez les cases pendant le staff, puis *Clore (instantané)* : la feuille est gardée telle quelle, dans l'onglet *Instantanés* (ouvrir, imprimer, annoter).
- **Imprimer** (en couleur ou en noir et blanc : en noir et blanc, chaque couleur a son symbole repris dans la légende) et **Exporter** (tableur).

## 5 quater. Outils communs (versions 0.21 à 0.70)

- **Aujourd'hui** : fenêtre ouverte à la connexion — mon agenda du jour, mes tâches, ce qui m'attend dans les modules, mes salles. *Disposer la page…* : changez l'ordre des blocs ou masquez-en, pour vous seul ; l'ordre de départ est réglé par votre cadre.
- **Rechercher** (bouton de l'en-tête ou Ctrl + K) : patients, événements, salles, documents, messages, agents… seulement ce que vous pouvez déjà consulter.
- **Mes tâches** (fenêtre Agenda) : votre liste personnelle, lue par vous seul ; « + Ma liste » depuis un message, un document, un événement, une demande de travaux, une fiche patient. Une tâche peut porter plusieurs éléments liés et être **partagée** avec un ou plusieurs collègues (chiffrée pour les participants seuls ; faite pour tous, avec le nom de qui l'a cochée ; *Quitter* pour en sortir). Synchronisation avec la messagerie et le téléphone : voir *Mon agenda*.
- **Annuler** : juste après une saisie, le message de confirmation propose « Annuler » ; vous pouvez annuler votre propre saisie dans les deux minutes.
- **Tableaux** : clic sur un titre de colonne pour trier ; filtre rapide au-dessus des longs tableaux ; *Plus ▾ → Affichage* : taille d'affichage et hauteur des lignes ; « ? » : raccourcis clavier.
- **Barre des modules** : épinglez vos modules favoris par le menu « Modules » ; tant que vous n'avez rien choisi, la barre montre tous vos modules (ou, si l'établissement l'a activé, des favoris proposés selon votre rôle).
- **Contact d'un clic** : un nom d'agent ouvre sa fiche de contact (numéro à copier, « Écrire »).
- **Classer** messages et documents : étoile, étiquettes en couleur, dossiers ; votre classement n'est vu que par vous.
- **Signaler** (en-tête) : un défaut ou une idée d'amélioration, sans donnée de patient ; votre cadre ou l'administrateur vous répond.
- **Écrire à…** : ouvre la messagerie du poste avec le destinataire et l'objet préremplis ; Tessera n'envoie ni ne lit aucun courriel.
- **Mon agenda vers Outlook ou Zimbra** : « Exporter vers mon agenda (.ics) » (sans identité des patients), « Importer mon agenda (.ics) » (affiché en pointillés, pour vous seul) ; ou, si l'établissement l'a activée, la synchronisation automatique (voir *Mon agenda*).

## 5 quinquies. Modules ajoutés

| Module | L'essentiel |
| --- | --- |
| **Demandes de travaux** | « + Demande » : type, gravité, urgence (immédiate : appelez aussi les services techniques au numéro affiché), lieu, description sans donnée de patient ; suivez l'état jusqu'à la confirmation du cadre ; bon imprimable. |
| **Messagerie** | Écrivez à votre service, à un groupe, à un rôle ou à des agents ; « J'ai lu » quand c'est demandé ; réponses, sondages ; l'onglet *Informations* rappelle ce que les autres modules attendent de vous. Pas de donnée clinique. |
| **Salles et bureaux** | Planning des salles du service, salles libres pour un créneau, réservation ou demande en cas de conflit (arbitrée par le cadre) ; « Occupé » : réservation d'un planning que vous ne lisez pas. |
| **Informations du service** | Coordonnées, horaires, consignes et numéros utiles du service et de l'établissement, tenus par le cadre. |
| **Équipe** | Annuaire, *Ma fiche* (vos coordonnées ; personnelles seulement avec votre accord), référents, messageries du service, prêts de droits pendant une absence ; *Entretiens* : ceux que votre cadre a partagés avec vous, à lire et signer si demandé (la signature ne vaut pas accord). |
| **Documents** | Documents texte et tableurs (graphiques du tableur exportables en PDF : bouton *Exporter en PDF* sous chaque graphique), privés à leur création puis partagés avec qui vous choisissez ; enregistrés automatiquement, versions, validation par le cadre, modèles (champs remplis d'après le patient rattaché), suivi des modifications, exports et imports Word, Excel, PDF. **Importer des fichiers…** : plusieurs à la fois ; Word, Excel et CSV convertis en documents modifiables, PDF, images et autres fichiers gardés tels quels si l'établissement l'a activé ; étiquettes, dossier, rattachement à un agent, un patient ou une salle (sans partage). Cases de sélection : *Exporter…* (ZIP, format modifiable ou PDF), *Étiqueter…*, *Rattacher…*. **Lier à…** : sélectionnez un passage, des cases ou une page, puis créez une tâche (titre repris du texte) ou un événement (date, heure et titre lus dans le texte), ou ajoutez-les à une tâche ou un événement existant ; *Liens* et Alt + clic sur un passage repéré montrent où il est lié. |
| **Congés** | *Mes congés* : souhaits et demandes (demi-journées), soldes indicatifs ; le validateur décide ; tableaux du service. Le logiciel de gestion du temps de l'établissement fait foi. |
| **Contrôles** | À chaque poste : passage de surveillance des CSI occupées, contrôle des CSI libres (check-list, second agent qui confirme avec son propre compte), contrôle à la libération ; **contrôles périodiques** (onglet du même nom : chariot d'urgence, réfrigérateur, sac d'urgence…) à faire le jour venu ou après une utilisation signalée (bouton *Signaler une utilisation*), valeurs relevées et dates de péremption saisies ; un écart (point non conforme, valeur hors des seuils, date dépassée) demande un commentaire et peut ouvrir une demande de travaux. |
| **Audits internes** | Pour le cadre et les agents qu'il désigne auditeurs : *Réaliser un audit* sur une grille (conforme, non conforme ou non concerné pour chaque critère, commentaire), taux de conformité aussitôt calculé, écarts ajoutés à *Mes tâches* si vous le souhaitez ; onglets *Résultats* (*Évolution sur l'année* : graphique de la conformité mois par mois et un graphique par critère, impression et export en PDF ; *Tableaux par période*) et *Registre*. Le cadre peut **importer un tableau d'audit** déjà tenu par le service (*Importer un tableau d'audit…* : classeur Excel avec les mois en première colonne et un critère par colonne ; choisir pour chaque colonne ce qu'elle contient, *Vérifier avant d'importer*) : un audit par mois, daté du 1er ; le fichier est lu sur le poste et n'est pas copié. Aucun nom de patient. |
| **Formations** | S'inscrire, suivre sa demande (validée, liste d'attente, refusée), se désister. |
| **Heures supplémentaires** | Déclarer l'horaire prévu (boutons des postes, ou « Repos » pour un rappel) puis l'horaire effectué : Tessera calcule les heures en plus ou en moins ; motif de la liste ou écrit ; récupérations ; soldes h+, h−, différence sur le temps de travail annuel (remise à zéro en fin d'année), h+ payées à part. |
| **Données cliniques** (si l'établissement les active) | *Feuille de staff clinique* : codes CIM (un par ligne ; si l'établissement a importé la liste des codes, Tessera propose codes et libellés au fil de la saisie — tapez « F20 » ou des mots du libellé —, remplit le libellé et signale un code absent de la liste ; ou *Saisir plusieurs codes à la fois* : « F20.0 Schizophrénie ; F10.2 ; Z59.0 », séparés en lignes par *Séparer en codes*, à vérifier avant d'enregistrer), motif, projet thérapeutique, dépendance (6 variables AVQ, de 1 à 4) ; fenêtre du séjour avec le rappel du séjour précédent et les notes cliniques. Sans accès (rôle ou patient non présent) : « accès restreint » et, si votre rôle le permet, **bris de glace** : motif choisi dans une liste (précisions obligatoires pour « Autre »), tracé et relu par le cadre. Le DPI reste la référence. |

Certaines fonctions (formations, heures supplémentaires, entretiens, données cliniques, modules du § 5 sexies, bris de glace, fichiers joints, synchronisation avec la messagerie) n'apparaissent que si l'établissement les a activées après les avis prévus.

## 5 sexies. Prescriptions, transmissions, observations, suivi social, panne du DPI

*Ces modules sont livrés désactivés. Votre établissement peut les ouvrir en permanence, ou seulement pendant une panne du dossier patient informatisé (DPI), qui reste la référence.*

### Prescriptions et surveillance

- **Prescriptions** : l'ordonnance du patient. Le médecin choisit dans les listes de l'établissement ; l'IDE ajoute un soin de son rôle propre, un produit de la liste IDE ou l'application d'un protocole (référence demandée). Une prescription se modifie, se suspend ou s'arrête, sans jamais disparaître. **Tessera ne vérifie ni les doses, ni les interactions, ni les allergies.**
- **Plan de soins** : une ligne par prescription, une case par heure prévue. Cliquez sur la case pour valider ; plusieurs prises de la même heure se valident ensemble (tout est coché : décochez ce qui n'a pas été donné et choisissez le motif). Pas de validation en avance (1 heure au plus, réglable). Une prise peut être déplacée, avec un motif. *Donner si besoin* : à l'heure réelle, dans les limites écrites par le prescripteur.
- **Se corriger** : seul l'agent qui a validé peut corriger ; la première saisie reste visible. *Signaler un problème* (vomissement, prise recrachée ou partielle) : tout agent qui administre.
- **« Fait maintenant »** : en ajoutant un soin, cochez la case pour l'enregistrer tout de suite comme fait, avec ses mesures.
- **Pancarte** : en tête du plan ; *+ Mesure* ou clic sur une case vide. Une valeur hors des seuils écrits par le prescripteur est signalée : prévenez le médecin. Clic sur le nom d'une mesure : historique.
- **Changements de traitement à lire** : chaque IDE clique sur *J'ai lu*.
- **Tour du service** : ce qui est à faire ou en retard, patient par patient.

### Transmissions

- *Nouvelle transmission* : choisissez la **cible**, écrivez les **données**, ajoutez les **actions** avec *+ Ajouter une action* (un soin, à cocher « au plan » s'il doit être prescrit ; ou une autre action de la liste), puis les **résultats**, tout de suite ou plus tard.
- **Transmission de groupe** : ouvrez l'activité dans l'Agenda, *Transmission de groupe…*. Cible et données sont communes ; cochez les présents et écrivez le résultat de chacun. Chaque patient présent a sa propre transmission, qui ne nomme pas les autres. Pour un patient d'un autre service, vous ne voyez que son nom et son service.
- **Relève** (groupe Unité) : transmissions non lues du service, *Depuis la dernière relève*, *Tout marquer comme lu*, *Synthèse de relève* à imprimer. Votre lecture n'est visible que de vous.
- Une transmission ne se modifie pas : complétez le résultat, ou rectifiez avec un motif. Cochez « donnée de tiers » si l'information vient d'une autre personne : elle ne sera pas communiquée au patient.

### Observations médicales et bons somatiques

- Les médecins écrivent leurs observations ; l'équipe les lit selon ses droits.
- *Demander un examen somatique* (IDE, médecin, cadre) : motif et délai ; le bon peut partir d'une transmission. Le médecin le prend en charge puis le conclut ; la réponse se lit depuis le bon. **Urgence : appelez le médecin, le bon ne remplace pas l'appel.**

### Suivi social

- Situation, démarches (échéance signalée 7 jours avant par défaut) et notes écrites par le service social. Le cadre suit les démarches ; IDE et médecins lisent. Un texte « réservé au service social » n'est lu que par lui.

### Panne du DPI : mode secours

1. *Plus ▾ → Mode secours…* (IDE, cadre, administrateur par défaut) : lisez la page, puis *Activer le mode secours*. Le bouton rouge *Secours du DPI* apparaît.
2. Imprimez le plan de soins sur 24 heures par précaution ; recopiez les allergies du dossier.
3. Au retour du DPI : *Arrêter le mode secours…*, puis, dans *Reprise dans le DPI*, marquez chaque ligne *Ressaisi* ou *Rien à ressaisir…*. Le cadre ou l'administrateur valide la fin.

**Pendant l'incident, si votre établissement les a activés** :

- **Sauvegarde du DPI** (onglet de *Secours du DPI*) : la dernière copie se lit dans Tessera. Chaque ouverture est inscrite au journal. Si un document est téléchargé, supprimez-le du poste après lecture.
- **Plusieurs postes sans réseau** (*Postes du service*) : un patient n'est suivi que sur **un poste** pour ses traitements. Avant de reprendre un patient suivi ailleurs, vérifiez ce qui a déjà été donné, avec l'équipe ou sur la feuille papier. Clé navette : échangez ici, puis sur l'autre poste, puis revenez.
- **Compte provisoire** : le cadre peut créer le compte d'un médecin ou d'un agent qui n'en a pas (*Incident → Créer un compte provisoire…*).

Conduite détaillée : document 10.

## 5 septies. Documents légaux et information médicale (psychiatrie)

*Modules livrés désactivés ; ils n'apparaissent que si l'établissement les a activés.*

- **Documents légaux** : certificats, décisions et saisines, avec leurs échéances. La secrétaire prépare, le médecin complète et signe. Tessera n'envoie rien : notez chaque envoi. Guide : document 23.
- **Information médicale** : dépendance, diagnostics, séquences, venues et actes, pour le département d'information médicale. Guide : document 24.

## 6. Isolement et contention

Voir le guide du module (document 12) et le guide pratique des IDE et AS (document 08).

## 7. Journal, corrections et annulations

- Onglet *Journal* : chaque saisie, avec son auteur, son heure, le patient et l'élément concernés, l'ancienne et la nouvelle valeur. Selon votre rôle : journal complet, saisies de vos services, ou vos propres saisies seulement.
- Rien n'est jamais effacé : une correction ou une annulation est elle-même une saisie. *Annuler* sur une ligne (rôles autorisés : cadre pour les saisies de soin et d'organisation, administrateur pour les réglages et les imports) demande un motif ; *Rétablir* défait une annulation faite par erreur.
- *Saisies en conflit à arbitrer* : deux agents ont modifié la même donnée au même moment ; un cadre choisit celle à garder.

## 8. Mode formation

Sur l'écran de connexion, choisissez **Mode formation** au lieu de *Données réelles* : vous retrouvez votre compte, vos rôles et vos services avec un jeu de données **entièrement fictif**, pour vous entraîner. Un **bandeau violet** reste affiché : n'y saisissez jamais de donnée réelle. Pour revenir : *Passer aux données réelles*.

## 9. Cadre de santé et administrateur

- **Suivi médical** (*Administration → Suivi médical*) : délais d'alerte par tranche de durée d'hospitalisation, premier entretien attendu, délai avant l'alerte « non attribué », types de garde (horaires et lieu), lieux de présence sans patient, alerte de couverture, rôles qui gèrent la liste des médecins.
- **Groupes d'agents** (fenêtre *Administration*, onglet *Groupes d'agents*, ouvert au cadre) : réunissez des agents en équipe de jour, équipe de nuit, groupe de travail… en plus de leur affectation aux services. Le cadre crée et modifie les groupes de ses services et peut y ajouter des agents d'autres services (liste « Agents d'autres services ») : leur cadre en est informé (bandeau de l'onglet *Groupes d'agents* et pastille sur l'icône Administration, à marquer « Vu »). Un groupe de tout l'établissement est créé par l'administrateur. Une tâche (*Pour* : groupe) ou une alerte (*Pour qui* : groupe) peut être adressée à un groupe ; ses membres la voient dans *Mon agenda*. Un agent ajouté à un groupe en est informé par un bandeau, dans toutes ses fenêtres, jusqu'à ce qu'il le marque « Vu ». Un groupe ne donne aucun droit.

- **Organisation de l'administration** (fenêtre *Administration*) : onglet *Réglages généraux* (comptes et sécurité, établissement et services, sauvegardes et exports, à propos), puis **un onglet par module** (*Isolement et contention*, *Patients*, *Agenda du service*…), chacun avec ses rubriques.
- **Impression** : partout, Tessera demande *Couleur* ou *Noir et blanc* ; le choix est retenu pour vos impressions et vos PDF.
- **Rôles et accès** (*Administration → Réglages généraux → Comptes et sécurité*) : les accès sont groupés par module, en langage courant. Droits proposés par défaut :

  | Rôle | Patients | Agenda | Isolement et contention |
  | --- | --- | --- | --- |
  | IDE | Créer et corriger les fiches, mode d'hospitalisation | Planifier ; ajuster les tâches du service ; tâches de l'équipe ; cocher tâches et check-lists ; alertes | Mesures, pauses, tiers, envois au juge, surveillance |
  | AS | Consulter (le mode d'hospitalisation se saisit avec la mesure) | Tâches de l'équipe ; cocher tâches et check-lists ; alertes | Comme l'IDE, sauf les fiches patient |
  | Secrétaire | Créer et corriger les fiches, mode d'hospitalisation | Planifier ; tâches de l'équipe ; cocher tâches et check-lists | Envois au juge, recours |
  | Cadre de santé | Tout, dont fusion | Tout, dont régler les tâches du service et les absences de l'équipe | Tout, dont corrections, annulations, statistiques |

  Tout se modifie : rôles fournis, rôles créés par l'établissement (ex. « Direction des soins », « Consultation »), onglets masqués, niveau du journal. Un rôle sans aucun accès dans un module n'y entre pas et n'en reçoit pas la clé. *Affichage* (en-tête, administrateur) montre l'outil tel qu'un rôle le voit, sans rien enregistrer.
- **Modules activés par service** (*Administration → Réglages généraux → Établissement et services*) : désactiver un module dans un service conserve ses données en consultation.
- **Données ajoutées** (*Administration → Patients → Données ajoutées* ; le cadre, pour ses services, depuis *Régler la vue → Données ajoutées…* de la Vue d'ensemble) : données propres à l'établissement ou à un service, pour les patients ou les médecins : nom, **type de valeur** (case à cocher, texte court, liste de choix, choix multiple, date, date ou période, nombre, numéro de téléphone, professionnel, liste de notes, check-list avec modèle et éléments propres à chaque patient si autorisé, calcul), **module de rattachement** (ses valeurs y sont rangées, chiffrées par sa clé), services, rôles qui la voient et qui la modifient, **protection** (par l'écran, ou clé propre remise aux seuls rôles cochés : créée à la connexion suivante d'un administrateur), case **information concernant un tiers** (exclue de l'export du droit d'accès) ; option **donnée clinique** réservée à l'administrateur, après avertissement. Chaque changement est enregistré aussitôt. Elles apparaissent dans la fiche, comme colonnes de la liste des patients et de la Vue d'ensemble, et dans l'export du droit d'accès. **Aucune donnée clinique par défaut** ; une donnée qui n'est plus utilisée se masque (ses valeurs restent au journal). Chaque donnée ajoutée est à inscrire au registre des traitements. Elles se créent aussi depuis la fiche d'un patient, d'un médecin ou d'un agent (*Gérer les données ajoutées…*). **Données du personnel** (fiche d'un agent : *Administration → Comptes → Fiche*, ou membre d'un groupe sans compte) : un avertissement rappelle qu'il s'agit de données de gestion du personnel ; elles sont toujours sous clé propre et réservées au cadre par défaut (ex. formation aux gestes et soins d'urgence à jour, habilitations) ; elles peuvent former des colonnes des vues « Agents ».
- **Psychologues** (*Administration → Suivi médical*, et onglet *Psychologues* du Suivi médical) : liste commune, réglée comme celle des médecins.
- **Vues de la Vue d'ensemble** (cadre pour ses services, administrateur pour l'établissement) : *+ Vue* ou *Régler la vue* : nom, une ligne par patient, médecin ou agent, services, rôles qui la voient, rôles qui closent les instantanés, tri, **colonnes** (titre, rôles qui la voient, nom ou initiales d'un médecin, **largeur**, règles de couleur propres à la vue ; la largeur se règle aussi en glissant le bord de l'en-tête), **groupes de lignes** (conditions combinées, dont « date à partir du… » à l'heure près), bandeau de synthèse, *+ Colonne calculée…* (formule prête : choisissez les champs ; ou formule libre avec l'aide : colonnes et fonctions à insérer, aperçu du résultat). Le ⚙ d'un en-tête ouvre les **réglages de la donnée** : couleurs (la première règle vraie l'emporte ; fond, texte ou pastille) et délai (fixe ou selon la durée d'hospitalisation), pour l'établissement ou un service, appliqués partout où la donnée apparaît. *Instantanés* (administrateur) : durée de conservation.
- **Capacité d'accueil** (*Administration → Patients → Capacité d'accueil* ; le cadre pour ses services) : lits, chambres seules et doubles, fermetures temporaires et lits réservés datés ; donne les places disponibles de la Vue d'ensemble.
- **Initiales des médecins** : dans la fiche du médecin (proposées d'après le nom, modifiables).
- **Affichages par défaut de la liste des patients** (*Administration → Patients → Liste des patients*) : pour chaque affichage, nom, services et métiers concernés, périmètre, présentation, tri, couleur selon le mode et **colonnes affichées** (à cocher et à ordonner), ou *Reprendre l'affichage en cours* ; durée des sorties récentes ; couleur de chaque mode.
- **Catégories d'événements** (*Administration → Agenda du service → Catégories d'événements*) : pour l'établissement, puis si besoin pour un service (qui hérite de l'établissement) : nom, couleur, catégorie proposée ou masquée, et **préréglages** appliqués à la création (durée, heure de début, durée maximale avec alerte au-delà, lieu, intitulé, section Patients, accompagnateurs à trouver, transports, permission et validations, check-list, transparence sans patient prévu, services de psychiatrie seulement). *Ajouter une catégorie* (ex. « Consultation dentaire », comme un examen) ; un service peut avoir ses propres catégories.
- **Réglages de l'Agenda** (*Administration → Agenda du service → Réglages de l'agenda*) : désignation des patients, modification des éléments d'un autre service, ajustement des tâches du service, tâches récurrentes de l'équipe, modèles de check-lists et délais, types d'alertes (de l'établissement, ou propres à un service).
- **Intégrité du coffre** (*Administration → Comptes et sécurité*, administrateur) : « Coffre attesté » en temps normal ; conduite à tenir en cas d'alerte ou de compromission : procédures de secours (document 04).
- **Sauvegardes et exports**, dossier de secours, travail hors réseau, exports, export et import des réglages : guide d'installation (03), procédures de secours (04), documents 09 et 10.

- **Validations** (*Administration → Validations*, administrateur ; le cadre et la direction consultent) : fonctions soumises à avis rangées par interlocuteur, trois états (désactivé, accord hiérarchique pour le pilote, après avis) avec date, auteur et référence ; données cliniques et du personnel : informer d'abord le délégué à la protection des données.
- **Clés à remettre** (*Réglages généraux → Comptes*, administrateur) : une clé qui ne découle pas d'un acte de l'administrateur (prêt de droits ou rôle par service réglés par le cadre, compte d'intervenant demandé) attend sa confirmation : *Remettre*, ou *Refuser* avec un motif que le cadre voit ; *Lever le refus* pour revenir en arrière. Le cadre voit les clés en attente et les refus dans les prêts de droits et les rôles par service.
- **Signature des saisies** (même onglet) : chaque saisie est signée par son auteur ; une saisie falsifiée, écrite au nom d'un autre ou sans en avoir le droit est écartée (jamais supprimée) et listée ici. Sur un dossier créé avant la version 0.72.0, l'administrateur exige la signature quand tous les comptes actifs ont une clé.
- **Règles de connexion** (même onglet) : règle des mots de passe (renforcée par défaut, simple au choix), rôles pour lesquels la clé de sécurité est exigée en plus du mot de passe, code de la clé exigé ou non.
- **Chiffrement : courbe des nouvelles clés** (même onglet, administrateur) : P-256 (par défaut) ou P-384. Les clés existantes ne changent qu'à leur recréation (mot de passe changé ou réinitialisé, nouveau compte, nouveau code de secours) ; *Tout renouveler* passe tout d'un coup, mais donne un mot de passe provisoire à chaque agent. À décider avec le responsable de la sécurité informatique.
- **Identité des patients** (*Administration → Patients → Identité des patients*, administrateur) : affichage selon le RNIV (désactivé par défaut, **recommandé** : à décider avec la cellule d'identitovigilance), mode de création des fiches (libre, IPP obligatoire, import du DPI seulement).
- **Traçabilité des consultations** (*Administration → Patients → Traçabilité des consultations* ; fonction soumise à avis, à activer dans *Validations*) : écrans tracés, rôles lecteurs, durée de conservation (5 ans par défaut) ; *Rechercher les traces échues* puis *Purger* (mois entiers, purge tracée).
- **Conservation des données** (*Administration → Patients → Conservation des données*, administrateur ; fonction soumise à avis `effacement-donnees`, à activer dans *Validations*) : une durée par type de donnée (patients, registre d'isolement et de contention, organisation du service, audits, documents, et données du personnel : congés et absences, heures, formations, entretiens), « non fixée » par défaut ; rappel des durées réglées dans les modules (messagerie : 12 mois par défaut, **qui deviennent effaçants** dès l'activation ; contrôles ; instantanés). *Rechercher les données échues* liste les patients et éléments concernés ; *Effacer* écrit d'abord une **archive chiffrée** et affiche son **code d'ouverture, une seule fois** : notez-le et rangez-le sous scellé, avec le code de secours. L'archive se relit par *Ouvrir une archive*. Un séjour ou une mesure en cours n'est jamais effacé ; les données du personnel le sont par année civile close.
- **Exports** : purgés après 31 jours par défaut (*Sauvegardes et exports*) ; les fichiers exportés ne sont pas chiffrés, à ranger dans un dossier réservé.
- **Liste des codes CIM** (*Administration → Données cliniques*, administrateur) : Tessera ne fournit pas la liste ; l'établissement télécharge le fichier officiel (nomenclature de l'ATIH, Agence technique de l'information sur l'hospitalisation, ou terminologie CIM-10 du serveur multi-terminologies de l'Agence du numérique en santé, au format RDF ou JSON), sous les conditions de licence de son éditeur, puis l'importe : aperçu, version, mise en service ; remplacement chaque année ; *Retirer la liste* rend la saisie libre.
- **Onglets de l'administration** rangés par thème : Général, Patients et soins, Organisation, Équipe.
- **Mise en marche et arrêt des modules** (accueil de l'administration, bouton ⏻) : rien n'est effacé ; Patients et Équipe ne s'arrêtent pas.
- **Barre par groupes** (*Réglages généraux → Disposition et affichage*) : activée par défaut, désactivable par l'administrateur, qui règle aussi l'ordre et le contenu des groupes ; le cadre dispose la barre et la page « Aujourd'hui » de ses services (onglet *Page « Aujourd'hui » et barre*). Chaque agent garde ses propres choix.
- **Listes de prescription** (*Prescriptions et surveillance → Listes*) : l'administrateur importe les listes de l'établissement (Excel ou CSV), traitements et dispositifs médicaux dans deux fichiers distincts ; le cadre les complète pour son service. Vérifiez ce que les listes de départ ouvrent aux aides-soignants.
- **Réglages des modules cliniques** : champs obligatoires (désactivables), délais, motifs, cibles et actions des transmissions, unité de la glycémie, lecture des changements de traitement ; pour chaque module, ouvert « toujours » ou « seulement pendant un incident » (administrateur).
- **Suivi social** : créez d'abord le rôle « Assistant(e) de service social » et donnez-lui les accès du module ; aucun rôle fourni n'écrit les notes. Un rôle créé par l'établissement voit aussi *Isolement et contention* en lecture : à régler dans *Rôles et accès* si vous ne le souhaitez pas.
- **Affichages de la liste des patients** : le cadre enregistre ceux de son service, avec les titres de colonnes de son choix.
- **Modules installés** (administrateur) : modules livrés, et modules ajoutés par l'établissement si la fonction est activée : permissions à accorder, essai dans un cadre isolé, *Comparer au catalogue…*, module suspendu après un incident.
- **Vitesse d'ouverture** : *À propos* affiche les durées mesurées sur le poste (*Copier les mesures*).
- **Rôles par service** : depuis la fiche du compte (administrateur) ou l'annuaire de l'Équipe (cadre, pour ses agents : IDE, aide-soignant, secrétaire, intervenant) ; chaque saisie suit les droits du service concerné.
- **Données cliniques** (*Administration → Patients → Données cliniques*) : rôles limités aux patients présents, rôles et durée du bris de glace ; relecture mensuelle des bris de glace dans la fenêtre Patients, onglet *Bris de glace* (export pour le délégué à la protection des données).
- **Réglages par service ouverts au cadre** : organisation de l'agenda, demandes de travaux, messagerie, salles, chambres et plan du service, tableau de transmissions, formalités, contrôles (dont les contrôles périodiques : modèles, rythme, contrôle après utilisation, seuils, alerte avant péremption), grilles d'audit et auditeurs désignés, délais du Suivi médical (aussi pour les médecins chefs).

- **Postes et connexions** (*Réglages généraux* pour l'administrateur ; onglet des Paramètres pour les rôles lecteurs ; fonction soumise à avis, livrée désactivée) : qui s'est connecté, quand, sur quel poste. Donnez le même nom aux repères d'un même ordinateur.
- **Analyse de la sauvegarde du DPI** (*Options pour les développeurs*, administrateur) : page à part qui décrit la structure des fichiers, noms, dates et numéros masqués. Relisez le rapport avant de le transmettre.
- **Saisies d'un poste retiré** (Secours du DPI, IDE et cadre) : à accepter ou à écarter avec un motif ; elles ne comptent pas avant.
- **Exercices de panne** (*Administration → Secours du DPI* ; cadre : menu des Paramètres) : rappel réglable (180 jours par défaut), bilan proposé à la fin de l'exercice.
- **Copie complète** (*Sauvegardes et exports*, administrateur) : elle ne contient pas les fichiers joints, les préférences et « Mes tâches », ni les historiques des connexions et des consultations ; ils sont dans la copie de secours du dossier. Si le réseau se coupe pendant la copie, Tessera l'arrête : recommencez.
- **Copie de secours** (*Sauvegardes et exports*, administrateur) : *Vérifier la copie de secours…*, *Restaurer depuis un dossier de secours…*, *Services…* pour limiter la copie d'un poste (documents 04 et 09).
- **Gardien des postes** (même page, administrateur) : copies et alertes sur les postes Windows (document 22).
- **Prêt pour le pilote** (*Réglages généraux*, administrateur) : liste de ce qui reste à faire avant les premiers vrais patients, avec un document pour la direction.
- **Options pour les développeurs** (*Réglages généraux*, administrateur) : *Essais de Tessera*, à lancer en cas de difficulté ; rapport sans aucun nom, à relire puis à transmettre soi-même.

## 10. En cas de problème

- *Dossier patient informatisé en panne*, Tessera disponible : mode secours, si l'établissement l'a activé (§ 5 sexies).
- *Dossier inaccessible* ou application indisponible : procédure dégradée papier (document 04), puis ressaisie avec les heures réelles.
- *Mot de passe oublié* : demandez une réinitialisation à l'administrateur ; il vous remettra un mot de passe provisoire.
- *Erreur de saisie* : prévenez votre cadre, qui corrige avec un motif tracé.
- *Module ou service absent* : demandez à l'administrateur de vérifier vos services et les accès de votre rôle.
