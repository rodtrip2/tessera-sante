# Éléments pour le délégué à la protection des données — registre des traitements et analyse d'impact

*Proposition à adapter par le délégué à la protection des données (DPO, référent RGPD) de l'établissement. Ce document ne constitue pas un avis juridique ; les rubriques marquées « à valider » relèvent de la décision du responsable de traitement.*

Tessera Santé est une plateforme : un **socle commun** (comptes, droits, chiffrement, stockage, journal) et des **modules** ouverts service par service. Chaque module poursuit des finalités propres : **une fiche du registre des traitements est proposée par module** (section 1), le socle étant décrit avec chacune. Un module qui n'est ouvert dans aucun service n'est pas mis en œuvre et n'a pas à figurer au registre.

## 1. Fiches du registre des traitements (propositions)

### Rubriques communes aux traitements

| Rubrique | Contenu proposé |
| --- | --- |
| Responsable de traitement | L'établissement, représenté par son directeur |
| Données des professionnels | Nom, identifiant, rôles, services affectés ; horodatage et auteur de chaque saisie |
| Transferts hors UE | Aucune donnée saisie dans Tessera ne sort du réseau de l'établissement, sauf la synchronisation avec l'agenda de la messagerie si l'établissement l'active (rendez-vous copiés sur le serveur de messagerie et le téléphone de l'agent : hors de l'établissement si la messagerie y est hébergée). **Pendant le pilote sur GitHub Pages** (GitHub, société établie aux États-Unis), le code de l'application est fourni par ce service : GitHub voit l'adresse IP du poste, l'heure de connexion et le navigateur (données de connexion des agents, à apprécier comme un transfert hors de l'Union européenne), jamais les données saisies. Même trace lors des mises à jour téléchargées depuis GitHub par le script de mise à jour. **Hébergement sur l'intranet** : plus rien ne sort |
| Sous-traitants | Aucun pour les données (pas d'hébergeur externe ; stockage sur un partage réseau de l'établissement) |
| Mesures de sécurité | Chiffrement AES-256 sur le poste ; **une clé par module**, remise aux seuls agents qui y ont droit, renouvelée au retrait d'un droit ; coffre des clés signé par l'administrateur et vérifié par chaque agent ; comptes nominatifs, rôles, services affectés ; mots de passe conformes à la recommandation de la CNIL, clé de sécurité exigible en second facteur ; verrouillage après inactivité ; journal en ajout seul, chaîné, **chaque saisie signée par son auteur et ses droits contrôlés à la lecture** ; exports purgés après 31 jours par défaut ; droits NTFS sur le dossier ; sauvegardes ; aucun flux sortant (voir la fiche technique) |
| Droits des personnes | Accès : export des données d'un patient, tous modules confondus (onglet Patients, cadre ou administrateur, tracé au journal ; les noms des professionnels n'y figurent pas). Rectification : corrections tracées. Opposition et effacement : limités par les obligations légales propres à chaque traitement (à valider) |
| Durée de conservation (à valider) | À fixer par l'établissement pour chaque traitement. L'outil conserve tout l'historique (journal jamais modifié) et signale les patients dont les données dépassent la durée choisie, à traiter selon la procédure validée par le délégué à la protection des données ; aucune suppression automatique |

### Traitement 1 — Fiche patient commune (module Patients)

| Rubrique | Contenu proposé |
| --- | --- |
| Nom du traitement | Fiche administrative commune des patients des services utilisant Tessera Santé |
| Finalités | Identifier de façon fiable les patients suivis par les autres modules ; tenir à jour leur séjour (unité, chambre), les médecins et référents soignants ; éviter les doublons |
| Base légale (à valider) | Article 6.1.e du RGPD (mission d'intérêt public) ; données de santé : article 9.2.h (prise en charge sanitaire) |
| Personnes concernées | Patients hospitalisés dans les services concernés |
| Données | Identité (nom, prénom, nom de naissance, sexe, date de naissance, identifiant permanent du patient ou IPP), séjours (numéro de séjour ou IEP, dates d'entrée et de sortie, unité, chambre et lit), service, médecins de 1re et 2e ligne, référents soignants, mesure de protection juridique (oui ou type) ; en psychiatrie, mode d'hospitalisation et son historique, situation de détention. **Aucune donnée clinique** |
| Source | Saisie par les agents habilités ; import d'une liste exportée du dossier patient informatisé (DPI), lue sur le poste, jamais copiée sur le partage |
| Destinataires | Agents habilités des services concernés ; les autres modules lisent la fiche (lecture seule) pour leurs propres finalités |

### Traitement 2 — Suivi des mesures d'isolement et de contention (module Isocont)

| Rubrique | Contenu proposé |
| --- | --- |
| Nom du traitement | Suivi des mesures d'isolement et de contention en psychiatrie |
| Finalités | 1. Suivre la durée des mesures et leur cumul ; 2. Anticiper et tracer l'information et la saisine du juge (magistrat du siège du tribunal judiciaire, anciennement juge des libertés et de la détention, JLD) ; 3. Tracer l'information des tiers et les professionnels chargés de la surveillance ; 4. Tenir le registre prévu à l'article L. 3222-5-1 du code de la santé publique ; 5. Produire le rapport annuel et des statistiques anonymisées |
| Base légale (à valider) | Article 6.1.c du RGPD (obligation légale : registre et contrôle du juge, art. L. 3222-5-1 du code de la santé publique) et 6.1.e (mission d'intérêt public) ; données de santé : article 9.2.h et 9.2.i (intérêt public dans le domaine de la santé publique) |
| Personnes concernées | Patients faisant l'objet d'une mesure ; tiers informés (qualité seulement) ; professionnels (psychiatres décisionnaires, soignants chargés de la surveillance) |
| Données | Données de la fiche patient (lues, non recopiées) ; mesures (type, lieu, dates et heures, psychiatre, pauses), information des tiers (qualité du tiers, résultat), communications avec le juge, professionnels chargés de la surveillance par poste |
| Destinataires | Agents habilités ; registre (IPP, âge, psychiatre, soignants) : instances prévues par la loi (commission départementale des soins psychiatriques ou CDSP, Contrôleur général des lieux de privation de liberté ou CGLPL, parlementaires) ; demandeurs au titre du code des relations entre le public et l'administration (CRPA, avis de la Commission d'accès aux documents administratifs ou CADA) : version occultée seulement ; juge : décompte joint aux communications |

### Traitement 3 — Agenda du service (module Agenda)

| Rubrique | Contenu proposé |
| --- | --- |
| Nom du traitement | Organisation du service : agenda, tâches, absences, alertes |
| Finalités | Planifier les accompagnements de patients, activités thérapeutiques, réunions et sorties ; préparer les sorties (check-lists) ; organiser les tâches du service ; connaître les absences des professionnels ; signaler les patients à voir et les échéances à venir |
| Base légale (à valider) | Article 6.1.e du RGPD (mission d'intérêt public) ; données de santé : article 9.2.h ; pour les absences des agents : article 6.1.b ou 6.1.e (gestion du personnel, à valider) |
| Personnes concernées | Patients des services ; professionnels (prévus sur un élément, affectés à une tâche, absents) |
| Données | Patients : désignation selon le réglage de l'établissement (**initiales par défaut**, IPP, nom complet ou « patient »), participation à un accompagnement ou une activité (intitulé, date, lieu), check-lists d'organisation, alertes d'organisation (type, date limite). Professionnels : présence prévue, tâches faites (nom et heure), absences (dates ; **motif facultatif, jamais médical**). **Aucune donnée clinique** : le contenu des prises en charge reste dans le dossier du patient |
| Lecture d'autres modules | Échéances du juge calculées à la volée par le module Isocont, affichées aux seuls agents qui ont l'accès aux envois au juge ; aucune copie |
| Destinataires | Agents habilités des services concernés ; un élément d'un autre service qui concerne un patient hospitalisé dans le service y est visible, limité à ce patient. « Mon agenda » : vue personnelle dans l'outil, sans export ni synchronisation vers un autre agenda |

### Traitement 4 — Véhicules de l'établissement (module Véhicules)

| Rubrique | Contenu proposé |
| --- | --- |
| Nom du traitement | Gestion et réservation des véhicules de service |
| Finalités | Connaître le parc des véhicules et leur service d'affectation, organiser leur prêt entre services, les réserver (directement ou pour un événement de l'agenda), suivre les tâches qui les concernent (plein, nettoyage, voyant, entretien) |
| Base légale (à valider) | Article 6.1.e du RGPD (mission d'intérêt public) ou 6.1.b (gestion du personnel et des moyens), à valider |
| Personnes concernées | Professionnels (auteur d'une réservation ou d'un signalement). **Aucun patient** : une réservation faite depuis l'agenda porte la catégorie de l'événement (ex. « Activité »), jamais l'identité du patient |
| Données | Véhicules (caractéristiques, immatriculation, stationnement, informations ajoutées par l'administrateur) ; réservations et pré-réservations (véhicule, horaires, service, agent, motif court ; pré-réservation remplacée : par qui, quand) ; signalements (type, précision, auteur, date, « fait ») |
| Lecture d'autres modules | L'agenda lit à la volée la disponibilité des véhicules du service ; aucune copie |
| Destinataires | Agents habilités des services où le module est activé ; un service emprunteur voit le véhicule prêté ou mis à disposition |

### Traitement 5 — Suivi médical (module Suivi médical) et liste commune des médecins

| Rubrique | Contenu proposé |
| --- | --- |
| Nom du traitement | Organisation du suivi médical des patients hospitalisés et des présences médicales |
| Finalités | Connaître les présences, absences et gardes des médecins par service ; s'assurer que chaque patient a ses médecins de 1re et 2e ligne et qu'il est vu et que son contrat de soins est réévalué dans les délais ; imprimer les tableaux du service |
| Base légale (à valider) | Article 6.1.e du RGPD (mission d'intérêt public) ; données concernant la santé : article 9.2.h (organisation des soins), à valider |
| Personnes concernées | Patients hospitalisés ; médecins (y compris intérimaires, sans compte Tessera) ; professionnels auteurs des saisies |
| Données | Patients : identité affichée de la fiche commune, chambre, jour d'hospitalisation, médecins de 1re et 2e ligne, **dates** des entretiens médicaux et des réévaluations du contrat de soins (aucun contenu) ; médecins : nom, anciens noms, fonction, services, statut, période de présence des intérimaires, présences, absences (motif facultatif) et gardes |
| Lecture d'autres modules | Fiche patient (module Patients) lue à la volée ; la liste des patients et l'agenda lisent à la volée les dates et les alertes du Suivi médical ; aucune copie |
| Destinataires | Agents habilités des services où le module est activé ; liste des médecins visible de tous les modules qui la proposent |
| Impressions | Mise en page dédiée avec mention « Document confidentiel — données personnelles de santé » ; nom de l'auteur et date d'impression sur la feuille |

### Traitement 6 — Vue d'ensemble (module Vue d'ensemble) et données ajoutées

| Rubrique | Contenu proposé |
| --- | --- |
| Nom du traitement | Tableaux de suivi partagés du service (vue d'ensemble, feuille du staff) |
| Finalités | Donner à l'équipe une vue d'ensemble de l'organisation des soins (médecins et référents, entretiens et contrats de soins, sortie prévisionnelle, démarches, check-lists d'entrée…), préparer et garder la feuille du staff, connaître les places disponibles |
| Base légale (à valider) | Article 6.1.e du RGPD (mission d'intérêt public) ; données concernant la santé : article 9.2.h (organisation des soins), à valider |
| Personnes concernées | Patients hospitalisés ; médecins et psychologues ; professionnels (auteurs des saisies, agents des vues « équipe », agents dont la fiche porte des **données du personnel**) ; le cas échéant, **tiers** (ex. personne à prévenir) selon les données ajoutées par l'établissement |
| Données | Données de la fiche commune et des autres modules lues à la volée ; **données ajoutées** par l'établissement ou le cadre (chacune à décrire ici : nom, type, services, rôles qui la voient et la modifient, protection) ; **instantanés** (feuille close : valeurs affichées, auteur, date ; annotations) ; capacité d'accueil des services (sans donnée de patient) |
| Données du personnel | Données ajoutées à la fiche d'un agent (ex. formation aux gestes et soins d'urgence à jour, habilitations) : relèvent de la gestion du personnel (base légale 6.1.b ou 6.1.e, à valider), **clé propre obligatoire**, visibles et modifiées par le cadre seul par défaut ; chacune à décrire ici et à faire valider par le délégué à la protection des données ; les agents en sont informés par les voies habituelles |
| Données concernant des tiers | Donnée marquée « information concernant un tiers » : exclue de l'export remis au patient (droit d'accès), à faire confirmer par le délégué à la protection des données |
| Données cliniques | Désactivées par défaut (règle du 13 novembre 2026) ; option « donnée clinique » activée par l'administrateur seul, donnée par donnée, après avis du délégué à la protection des données (onglet « Validations »), avec clé propre et durée de conservation ; limites communes : patients présents, bris de glace (traitement 18) |
| Lecture d'autres modules | Fiche patient, Suivi médical, Isolement et contention, Agenda lus à la volée ; une case modifiée l'est dans le module propriétaire de la donnée ; aucune copie hors des instantanés |
| Destinataires | Rôles réglés pour chaque vue, chaque colonne et chaque donnée ajoutée ; une donnée à clé propre n'est déchiffrable que par les rôles cochés |
| Durée de conservation | Données ajoutées : comme la fiche patient ; instantanés : durée réglée par l'administrateur (*Instantanés*), à fixer avec le délégué à la protection des données |
| Impressions | En couleur ou en noir et blanc, avec la mention « Document confidentiel — données personnelles de santé » |

### Traitements 7 à 18 — modules ajoutés du 11 au 15 novembre 2026 (propositions)

*Mêmes rubriques communes que ci-dessus (responsable, sécurité, hébergement sur le réseau de l'établissement, aucune connexion sortante, journal en ajout seul). Base légale à valider par le délégué à la protection des données : article 6.1.e du RGPD (mission d'intérêt public) pour l'organisation du service ; 6.1.b ou 6.1.c et l'article 88 pour la gestion du personnel ; article 9.2.h (organisation et gestion des soins) pour les données de santé. Durées de conservation : à fixer par l'établissement. Détail des décisions : `docs/historique-decisions.md`.*

| N° | Traitement (module) | Personnes concernées | Données | Points d'attention |
| --- | --- | --- | --- | --- |
| 7 | Demandes de travaux | Professionnels (auteurs, suivi) | Type, gravité, urgence, lieu (chambre ou salle), texte libre, étapes, commentaires | **Aucun patient** ; rappel dans le formulaire et sur le bon imprimé |
| 8 | Messagerie | Professionnels (expéditeurs, destinataires, votants) ; tiers ou patients si un agent les cite malgré l'avertissement | Messages, réponses, accusés de lecture, sondages (votes nominatifs au journal même quand les noms sont masqués), éléments rattachés (liens), pièces jointes (option, désactivée par défaut) | Contenu libre : risque de données de santé ; chiffrement réservé aux destinataires (option) et **consultation tracée** par le cadre ou un auditeur (motif, journal) ; pièces jointes sans contrôle antivirus par l'application ; conservation proposée 12 mois |
| 9 | Salles et bureaux ; planning des psychologues | Professionnels ; patients des entretiens prévus des psychologues | Salles, réservations, demandes et arbitrages ; relevé « occupé » (salle, horaires, identifiant de l'auteur ; nom affiché seulement si l'établissement l'active) ; entretiens prévus (patient en initiales, date, heure) | Planning des psychologues : données de patients à inscrire au registre |
| 10 | Informations du service | Professionnels (contacts) | Rubriques du cadre, contacts professionnels, pièces jointes (option) | Aucun patient |
| 11 | Équipe (annuaire, fiches des agents, référents, prêts de droits, intervenants extérieurs) | Agents, médecins, intervenants extérieurs | Coordonnées professionnelles ; **coordonnées personnelles chiffrées, avec l'accord de l'agent** ; numéro personnel des médecins (accord à recueillir hors de Tessera) ; référents ; prêts de droits (« pour le compte de ») ; comptes datés et charte des intervenants | Données du personnel ; information des agents ; administrateur de garde : identité des patients réduite aux initiales |
| 12 | Entretiens des agents (Équipe) | Agents ; autres agents cités | Date, type, présents, compte rendu, suites, partage, signature et observations de l'agent | **Fonction soumise à avis, livrée désactivée** ; lus par le cadre seul sauf partage choisi ; chiffrés pour les seuls lecteurs (l'administrateur ne les lit pas) ; retrait possible de l'export du droit d'accès quand d'autres agents sont cités (motif) ; frontière avec le dossier administratif de l'agent à définir avec les ressources humaines |
| 13 | Documents | Professionnels ; patients si un document leur est rattaché | Documents texte et tableurs (une clé par document, partage choisi), versions, validations, modèles remplis automatiquement (identité, séjour, mesure en cours), images, masques de fond ; fichiers joints (PDF, images… ; fonction soumise à avis), rattachés à un agent, un patient ou une salle ; repères liant un passage à une tâche ou un événement (sans recopie du texte) | Rappel « aucune donnée clinique » ; conservation des fichiers joints ; documents concernant un agent (frontière avec le dossier administratif) ; effacement par destruction de la clé (les sauvegardes antérieures la gardent jusqu'à leur expiration) ; exports en clair dans le dossier des exports |
| 14 | Congés | Agents | Souhaits, demandes, décisions, quotités, droits et soldes indicatifs, tableaux | Collègues : noms et périodes visibles sans le type ; le logiciel de gestion du temps fait foi |
| 15 | Contrôles des chambres de soins intensifs ; contrôles périodiques | Professionnels (auteurs, second agent, agent qui signale une utilisation) | Contrôles des CSI libres, passages de surveillance, contrôles périodiques du matériel (relevés, températures, péremptions, numéros de scellé), utilisations signalées, écarts commentés, registre | **Aucun patient** (occupation lue sans identité) ; module désactivé par défaut ; conservation fixée par l'établissement |
| 16 | Retours sur Tessera ; mesure d'usage | Agents | Retours signés (texte, fenêtre, version, rôles) ; mesure d'usage : nombres de saisies par module et par semaine, sans identité, masqués sous 3 agents | Mesure d'usage soumise à avis (représentants du personnel), désactivée par défaut |
| 17 | Formations ; heures supplémentaires | Agents | Inscriptions, décisions, liste d'attente ; horaires prévus et effectués, écarts (h+, h−, h+ payées), motifs, récupérations, soldes annuels, corrections | **Fonctions soumises à avis, livrées désactivées** ; validateur selon le rôle ; Tessera ne calcule pas la paie : le logiciel de gestion du temps fait foi |
| 18 | Données cliniques du séjour ; accès aux données cliniques | Patients hospitalisés ; professionnels | Codes CIM (saisie libre), motif d'hospitalisation, projet thérapeutique, dépendance (6 variables AVQ), notes cliniques (retirées, jamais effacées) ; bris de glace (agent, patient, justification, durée, relecture) | **Données de santé, fonctions soumises à avis, livrées désactivées** ; le DPI reste la référence (risque de double saisie) ; rôles limités aux patients présents ; **bris de glace** tracé, cadre et administrateur de garde informés, relecture mensuelle, liste exportable pour le délégué ; accès garanti par l'application et la traçabilité ; reprises dans l'export du droit d'accès |
| 19 | Audits internes | Professionnels (auditeurs, cadre) ; patients pour l'audit de la tenue du dossier (référence du séjour, sans nom) | Grilles, réponses aux critères, commentaires, taux de conformité, annulations motivées | Module désactivé par défaut ; audit du dossier : fonction soumise à avis, désactivée par défaut ; consigne « aucun nom de patient » dans les commentaires ; conservation fixée par l'établissement |

### Traitements 20 à 24 — modules cliniques (décembre 2026, propositions)

*Cinq fonctions soumises à avis, **livrées désactivées**, qui peuvent n'être ouvertes que pendant une panne du dossier patient informatisé (DPI). Mêmes rubriques communes ; base proposée : article 6.1.e et article 9.2.h du RGPD. Une analyse d'impact est à prévoir avant toute donnée réelle. Durées de conservation à fixer par l'établissement : celles du dossier médical, si ces saisies n'ont pas été reprises dans le DPI, sont à examiner avec la direction juridique.*

| N° | Traitement (module) | Personnes concernées | Données | Points d'attention |
| --- | --- | --- | --- | --- |
| 20 | Prescriptions et surveillance | Patients hospitalisés ; médecins, IDE, aides-soignants | Traitements, soins, surveillances, examens prescrits ; administrations et motifs de non-administration ; mesures (pancarte) ; lecture des changements de traitement par agent ; trace des impressions, sans leur contenu | Données de santé ; double saisie avec le DPI ; lecture nominative par agent (information des agents) ; plan imprimé nominatif à détruire après usage |
| 21 | Transmissions | Patients ; professionnels ; tiers cités | Cible, données, actions, résultats ; transmission de groupe après une activité (une par patient présent, sans nommer les autres) | Texte libre ; « donnée de tiers » exclue de l'export du droit d'accès ; « réservée au pôle » masquée à l'écran, sans clé distincte ; transmission écartée pour erreur de patient absente de l'export |
| 22 | Observations médicales | Patients ; médecins, soignants ; tiers cités | Observations, antécédents et repères somatiques, demandes d'examen et conclusions | Mêmes marques que ci-dessus ; antécédents gardés d'un séjour à l'autre |
| 23 | Suivi social | Patients ; service social ; tiers cités | Logement, ressources, couverture sociale, démarches et échéances, notes | Données sociales sensibles ; secret professionnel ; texte « réservé au service social » masqué à tous les autres, administrateur compris, l'existence de la note restant visible ; place de ce texte dans l'export du droit d'accès à trancher |
| 24 | Secours du DPI | Patients ; professionnels | Début, motif et fin de l'incident, liste de ce qui a été ressaisi dans le DPI, par qui | Durée de conservation du suivi de reprise ; documents imprimés nominatifs |

### Traitements 25 à 27 — obligations de la psychiatrie et historique des connexions (décembre 2026, propositions)

| N° | Traitement | Personnes concernées | Données | Points d'attention |
| --- | --- | --- | --- | --- |
| 25 | Documents légaux de psychiatrie (`documents-legaux`, livrée désactivée) | Patients en soins sans consentement, en isolement ou en contention ; personne ayant demandé les soins ; médecins, secrétaires, directeur | Certificats, avis, décisions, saisines et leurs textes ; mode de soins ; signatures ; destinataires, dates et moyens d'envoi | Base proposée : obligation légale (article 6.1.c) et article 9.2.h du RGPD ; données de santé de personnes vulnérables ; contenu médical jamais envoyé au préfet en demande d'un tiers ou péril imminent ; accès après la sortie pour un programme de soins ; conservation à fixer |
| 26 | Information médicale (`information-medicale`, livrée désactivée) | Patients ; professionnels (métier seulement dans les fichiers) | Séquences, mode légal, dépendance, diagnostics, isolement et contention, venues, actes ; code postal de résidence ; trace de chaque fichier préparé | Base proposée : obligation légale (article 6.1.c) et article 9.2.h ; articles L. 6113-7 et L. 6113-8 du code de la santé publique ; fichiers en clair sur le poste ; double saisie avec le DPI ; à articuler avec le traitement existant du département d'information médicale |
| 27 | Historique des connexions (`historique-connexions`, livrée désactivée) | Agents | Agent, date et heure, repère et nom du poste, type de dossier, version ; heure de fin en option | Base proposée : intérêt légitime de sécurité ou mission d'intérêt public, à trancher ; information préalable des agents ; aucune évaluation du travail ; 6 mois par défaut ; connexions refusées non inscrites |

**Saisies vérifiées gardées sur le poste** (fonction `memoire-poste`, livrée désactivée) : copie chiffrée de données de santé dans le navigateur du poste, lisible par le seul agent ; à ajouter à l'analyse d'impact si elle est activée (chiffrement du disque du poste, profils Windows partagés).

**Traitement 24, compléments** (0.144.0 à 0.157.1) : postes du service et patients attribués à chacun ; comptes provisoires (nom, identifiant, fonction, chiffrés ; auteur et décision de l'administrateur) ; ouvertures de la copie de la sauvegarde du DPI (agent, date, copie, jamais le nom du document) ; bilan des exercices et des pannes (difficultés à cocher, suites, sans donnée clinique ni nom de patient).

**Copie chiffrée de la sauvegarde du DPI** (fonction `copie-sauvegarde-dpi`, livrée désactivée) : copie du dossier de **tous les patients** figurant dans cette sauvegarde, gardée 7 jours par défaut ; à inscrire au registre et à inclure dans l'analyse d'impact avant activation.

**Modules de l'établissement** (fonction `modules-etablissement`, livrée désactivée) : chaque module ajouté est un traitement à inscrire au registre, avec les permissions qui lui sont accordées.

**Compléments aux traitements existants** : Patients — mouvements du séjour (chambre, service, motif facultatif), permissions (départ, retour prévu), mode et destination de sortie, admission saisie dans Tessera (statut de l'identité seulement, matricule INS jamais conservé) ; motif d'hospitalisation affiché dans la liste seulement si les données cliniques sont activées, sans copie ; Agenda — inscriptions, refus motivés et listes d'attente des agents, étapes de validation des permissions, agenda personnel exporté en fichier .ics vers une messagerie (sans identité des patients ; messagerie éventuellement hébergée hors de l'établissement) ; rendez-vous personnels et partagés, tâches partagées (contenu chiffré pour l'agent ou les participants ; participants connus des agents de l'Agenda) ; synchronisation, au choix de l'agent et si l'établissement l'active, de ses tâches, rendez-vous et éléments de son agenda (sans identité des patients) avec l'agenda de la messagerie et son téléphone, dans les deux sens (identifiant et, s'il le choisit, mot de passe de la messagerie gardés chiffrés pour lui seul) ; Patients — professionnels et structures de la prise en charge (type et nom repris dans le droit d'accès), chambres, lits et plan du service, formalités d'admission et de sortie, données réservées au pôle du patient ; Vue d'ensemble — tableau de transmissions imprimé (document confidentiel, à détruire après usage).

**Droit d'accès du patient** : l'export liste chaque élément, retenu ou écarté (information d'un tiers, donnée clinique, échange interne de la messagerie), vérifié par l'agent avant le fichier ; il reprend les données de tous les modules, **y compris les modules arrêtés** ; vérification inscrite au journal. L'export du droit d'accès des agents reste à construire (évolutions futures).

## 2. Analyse d'impact (AIPD)

La liste de la CNIL des traitements pour lesquels une analyse d'impact est requise comprend les « traitements de données de santé mis en œuvre par les établissements de santé […] pour la prise en charge des personnes ». Le traitement 2 porte en outre sur des personnes vulnérables, souvent hospitalisées sans leur consentement. **Une analyse d'impact paraît donc requise**, au moins pour les traitements 1 et 2 ; elle peut couvrir la plateforme entière, avec une partie par module. Elle peut être conduite avec l'outil PIA de la CNIL ; les éléments ci-dessous en préparent la partie « risques ».

### Risques et mesures

| Événement redouté | Sources possibles | Mesures existantes | Gravité / vraisemblance (à évaluer) |
| --- | --- | --- | --- |
| **Accès illégitime** aux données | Copie du dossier, poste laissé ouvert, agent hors de son périmètre | Chiffrement ; **un droit = une clé** : un agent sans rôle dans un module n'en détient pas la clé et ne peut pas en lire les données, même avec une copie du dossier ; au retrait d'un droit, nouvelle clé pour les saisies suivantes ; mots de passe ou clés matérielles ; verrouillage automatique ; services affectés par compte (cloisonnement entre services d'un même module par l'interface) ; journal limité selon le rôle ; droits NTFS ; journal nominatif | |
| **Modification non désirée** | Erreur de saisie, saisies concurrentes, manipulation | Journal en ajout seul ; corrections et annulations tracées avec motif ; détection des conflits ; chiffrement authentifié (un fichier modifié est rejeté) ; coffre attesté (une modification des comptes ou des clés hors de l'outil est détectée par chaque agent) | |
| **Saisie falsifiée ou au nom d'un autre** | Agent qui écrit directement dans le dossier, réglage forgé, droits outrepassés | Signature de chaque saisie par la clé de son auteur ; saisie non signée, altérée, au nom d'un autre ou hors des droits de son auteur à sa date : écartée sur tous les postes, jamais supprimée, signalée à l'administrateur ; remise de clés confirmée par l'administrateur | |
| **Usurpation après compromission** | Mot de passe d'administrateur, code de secours ou copie du coffre tombés entre de mauvaises mains | « Tout renouveler » : nouvelles clés, nouveau code de secours, nouvelles clés personnelles, mots de passe provisoires (procédure du document 04) | |
| **Exports en clair** (PDF, CSV) | Décomptes et registres nominatifs copiés hors du réseau | Enregistrement dans le dossier des exports du partage (mêmes droits que les données), tracé au journal ; durée de conservation réglable (31 jours par défaut) et purge tracée | |
| **Disparition** des données | Suppression de fichiers, panne, rançongiciel, coffre abîmé, perte des moyens de déverrouillage | Sauvegardes du partage ; historique vérifié du coffre ; copie du coffre sous scellé avec le code de secours ; copie de sauvegarde complète ; contrôle d'intégrité de chaque journal à la connexion et toutes les 15 minutes, réparation, quarantaine et prise d'acte tracée ; deux clés d'administration ; procédure dégradée papier | |

### Points d'attention pour l'analyse

- Le contrôle des droits est fait par l'application sur le poste, sans serveur. Le chiffrement par module en donne la garantie entre modules (pas de clé, pas de lecture) ; à l'intérieur d'un module, le cloisonnement entre services repose sur l'interface : un agent du module disposant de compétences techniques pourrait lire les données d'un autre service du même module, sans pouvoir effacer la trace de ses saisies. Depuis la version 0.74.0, une saisie qui dépasse les droits de son auteur n'est appliquée sur aucun poste : la limite porte sur la **lecture**, plus sur l'écriture.
- La perte simultanée de tous les moyens de déverrouillage rend les données irrécupérables : c'est la contrepartie d'un chiffrement effectif.
- **Suivi médical** : seules les dates des entretiens et des contrats de soins sont gardées ; les absences des médecins peuvent porter un motif (à limiter à « congé », « formation »… : pas de motif médical) ; les tableaux imprimés portent la mention de confidentialité.
- **Vue d'ensemble et données ajoutées** : chaque donnée ajoutée est à inscrire au registre (traitement 6) avant usage ; rappel « aucune donnée clinique » à la création (mots évocateurs signalés) et sur la saisie des notes ; les **instantanés** sont des copies datées des valeurs affichées, chiffrées par la clé de chaque donnée (une part par journal), à conserver selon la durée réglée ; une donnée protégée « par l'écran » reste lisible par un agent du module techniquement compétent, la protection par **clé propre** l'en empêche (à privilégier pour une donnée sensible).
- **Véhicules** : la consigne « motif court, aucune donnée clinique » figure sur l'écran de réservation ; l'historique des réservations rattache un agent à un déplacement (à prendre en compte pour la durée de conservation).
- **Agenda** : le réglage de la désignation des patients (initiales par défaut) est un choix de minimisation à valider, en tenant compte des écrans visibles par l'équipe. Les alertes et commentaires sont des informations d'organisation ; la consigne de n'y écrire aucune donnée clinique figure sur chaque écran de saisie.
- **Registre légal** (traitement 2) : il désigne le patient par son IPP et son âge, comme l'exige l'article L. 3222-5-1, et n'est présenté qu'aux instances prévues par la loi. Pour une demande de communication (CADA), l'outil produit une version occultée, choix les plus protecteurs présélectionnés (Conseil d'État, 8 février 2023, n° 455887), édition tracée.
- **Import de la liste du DPI** : le fichier exporté est lu sur le poste ; il reste à la charge de l'agent de le supprimer de son poste après l'import (consigne à inscrire dans la procédure).
- **Copies des données hors du partage principal** (facultatives) : dossier de secours sur un second serveur, copie locale sur des postes désignés (document 10). Ces copies restent chiffrées ; une copie locale emporte toutefois les données chiffrées si le poste est volé : disque chiffré (BitLocker), liste nominative des postes, suppression de la copie à la réforme du poste. La copie d'un poste peut être limitée aux services utiles (document 09, § 3 ter).
- **Supports amovibles** (facultatifs) : la clé navette porte des saisies chiffrées des 62 derniers jours ; la clé de préparation d'un nouveau poste et les clés de copie complète (fonction soumise à avis, livrée désactivée) portent **toutes les données chiffrées et le coffre**. Prévoir : clés dédiées et nommées, garde sous clé, effacement après usage ou à la réforme, conduite en cas de perte ou de vol (évaluer avec le responsable de la sécurité informatique ; violation de données à examiner même si les fichiers sont chiffrés). Une donnée effacée à la fin de sa conservation reste sur ces clés jusqu'à leur remplacement.

## 3. Mode formation

Le jeu de formation ne contient que des données fictives générées par l'application (noms marqués « fictif »). Il est chiffré séparément. La consigne de ne jamais y saisir de donnée réelle figure dans le bandeau affiché en permanence ; l'administrateur peut régénérer le jeu à tout moment et retirer l'accès au mode formation compte par compte.

## 4. Information des personnes

Les patients sont informés par les moyens habituels de l'établissement (livret d'accueil, affichage, politique de confidentialité), en mentionnant chaque traitement mis en œuvre, ses finalités et les modalités d'exercice des droits. Les agents sont informés du traitement de leurs données (traçabilité des saisies, absences dans l'agenda) par les voies habituelles (note de service, instances du personnel).

---
*Sources : [CNIL, liste des types d'opérations de traitement pour lesquelles une AIPD est requise](https://www.cnil.fr/sites/default/files/atoms/files/liste-traitements-avec-aipd-requise-v2.pdf) ; [article L. 3222-5-1 du code de la santé publique](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000048447133).*

**Données complémentaires de la fiche patient** (version 0.13.0) : l'administrateur peut ajouter des données propres à l'établissement ou à un service (ex. sorties libres, éducateur référent). Chaque donnée ajoutée complète la fiche du registre des traitements « fiche patient » (finalité, catégorie de données, destinataires : rôles qui la voient) et est soumise à l'avis du délégué à la protection des données (DPO, référent RGPD) ; aucune donnée clinique.
