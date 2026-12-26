# Historique détaillé des décisions — versions 0.21 à 0.165 (11 novembre au 26 décembre 2026)

*Décisions du porteur et réalisations, version par version, telles que notées pendant le développement (fichier de travail `docs/a-documenter.md`, vidé le 15 novembre 2026 lors de la mise à jour de la documentation et de la version stable 0.70.0). Les documents de référence (`docs/architecture.md`, fiches projet et technique, kit) en reprennent la synthèse ; ce fichier garde le détail (saisies, réglages, fichiers, points à valider). Sections dans l'ordre où elles ont été écrites.*

## Version 0.21.0 (branche `agenda-participants`, fusionnée le 11 novembre 2026 sans documentation)

| Sujet | Décisions du porteur (11 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Interface de l'Agenda découpée | Sans changement visible | `ui-agenda.js`, `ui-agenda-taches.js`, `ui-agenda-admin.js` ; aides partagées `SIC.ui.agendaInt` |
| « Quel(s) professionnel(s) ? » | Remplace « professionnels prévus » et « accompagnateurs à trouver ». Désignés (sans confirmation) ; nombre demandé : exactement ou au moins, maximum facultatif ; inscription libre, à confirmer, invitations (agents, groupes, rôles), qui se combinent ; un type d'événement peut fixer la façon de s'inscrire. Collègue proposé : confirme ou refuse avec motif. Demande d'un agent : confirmée par l'auteur, un organisateur, le cadre ou un rôle réglé. Au-delà des places : liste d'attente, le premier prend la place ; le cadre fait passer en tête | `agenda-participants.js` ; `participation` de l'événement ; `INSCRIPTION` avec `etat` (inscrit, propose, demande, refuse), `motif`, `prioritaire` ; avis (`genre`) ; bandeau « Votre réponse est attendue » ; réglage `rolesConfirmation` ; préréglages de catégorie `participation`, `inscriptionFixe` |
| « Quel(s) patient(s) ? » | Minimum et maximum de places ; au-delà : liste d'attente ; sous le minimum : alerte (« Patients à inscrire ») | `participation.patientsMin`, `patientsMax` ; `A.placesPatients`, `A.patientsManquants` |
| Événements de plusieurs services | Services co-organisateurs (modifient) ou invités (inscrivent leurs patients et leurs agents, sans modifier) ; l'invité ne voit nommément que ses patients ; choix proposé réglé par service | `services`, `partage` de l'événement ; saisie `PATIENT_INSCRIT` ; contrôles dans `controler` ; réglage `partageDefaut` |
| Permissions : étapes de validation | Processus par mode d'hospitalisation, réglable : étapes (nom, couleur, délai, tâche, rôles qui l'enregistrent, IDE, secrétaire et cadre par défaut). Fournis : soins libres (demandée, validation orale, bon signé) ; SDT, SDTU, SPI (certificat signé par le médecin puis par le directeur, qui fait office de bon) ; SDRE (certificat à signer, envoyé à l'ARS 48 h avant, retour de l'ARS). Retour de l'ARS : accord ; refus ; demande d'éléments complémentaires ou de 2e avis, avec retour à « certificat à signer » et mention. Tâches suggérées (ou ajoutées d'office, réglage). Ancien délai par mode (`delaisPermission`) repris tant que le processus fourni n'est pas remplacé | `agenda-permissions.js` ; `VALIDATION` avec `statut: 'etape'`, `etape`, `processus`, `retourARS`, `mention`, `finale` ; `suivis` de l'événement ; réglages `processPermissions`, `tachesPermission` |
| Professionnels ou structures de la prise en charge | Rubrique de la fiche patient : type (IDEL, foyer, HDJ, CMP…), nom, contact, commentaire, champs ajoutés ; répertoire commun ; saisie par IDE, secrétaire, cadre (accès « Fiches patient ») ; types et champs réglés par l'administrateur ou le cadre | `intervenants.js`, `ui-intervenants.js` ; saisies `INTERVENANT`, `PRISE_EN_CHARGE` (module Patients) ; réglage commun `intervenants` ; onglet *Administration → Patients → Prise en charge* |
| Tâches suggérées | Règle « type → tâche, délai d'anticipation, sortie et / ou permission » par service ; proposée, jamais ajoutée d'office ; tâche obligatoire ajoutée d'office, retirée par le cadre seul, alerte ; blocage de la dernière étape d'une permission en option (désactivé par défaut) | `A.suggestions`, `A.tachesSuggerees` ; réglages `suggestions`, `tachesObligatoiresBloquent` ; `obligatoire` sur un point de check-list |
| Sorties envisagées ou actées | Une seule donnée du séjour : envisagée (jour, fourchette ou approximation) ou actée (date arrêtée par le médecin avec le patient, heure facultative) ; sorties déjà saisies : envisagées ; couleurs par état réglées à part (envisagée, actée, date passée), reprises dans la Vue d'ensemble et l'agenda ; sortie actée : événement de sortie et check-list proposés, ou créés d'office (réglage) | `sorties.js`, `ui-sorties.js` ; `sortiePrevue.etat`, `heure` ; colonne « Sortie envisagée ou actée » (ancien nom gardé pour les formules) ; réglage `sortieEvenement` ; couleurs dans `reglagesDonnees['patients.sortiePrevue']` |
| Réglages par service ouverts au cadre | Principe permanent du porteur : modifiables par le cadre dans l'administration quand c'est possible | Réglage commun `agendaReglages` { '*', <service> } contrôlé par `controlerCadreReglages` ; onglet *Organisation par service* ; le cadre trouve *Patients* et *Agenda du service* dans sa fenêtre Administration (`interface.admin.cadre`) |
| Export du droit d'accès | Décision du porteur : la prise en charge y figure par le type et le nom de chaque professionnel ou structure, sans les coordonnées ni les commentaires internes du service | `intervenants.pourExport`, `ui-qualite.js` (`exporterPatient`) |
| Parcours des écrans versionné | Suggestion de la relecture, acceptée | `tests/ecrans/parcours.py`, `npm run ecrans` (serveur local sur le port 8765) |

## Version 0.21.1 (test de charge, 11 novembre 2026)

Test de charge sur données fictives (`node scripts/charge.cjs [services] [jours]`) : environ 56 saisies par service et par jour (hypothèses en tête du script), soit ~20 000 par service et par an. Mesures sous Node (poste de développement ; un poste hospitalier peut être 2 à 3 fois plus lent) :

| Volume | Recalcul après une saisie, avant → après | Résumé des alertes de l'Agenda, avant → après |
| --- | --- | --- |
| 1 service, 1 an (20 500 saisies) | — → 88 ms | 18 ms |
| 3 services, 1 an (61 500) | 700 ms → 230 ms | 88 ms |
| 6 services, 1 an (123 000) | — → 820 ms | 258 ms |
| 3 services, 3 ans (185 000) | — → 1 100 ms | 400 ms → 111 ms |

Déchiffrement : 0,06 ms par saisie ; instantané d'un mois clos : 6 ms. Non mesuré : l'accès au partage réseau (à mesurer sur place).

Améliorations faites (sans changement de résultat, tests d'équivalence) :
- **Tri mémorisé** (`noyau-journal.js`, `trierMemorise`) : le tri des saisies, qui coûtait l'essentiel du recalcul, est fait une fois pour tous les modules ; les saisies ajoutées à la fin ne trient qu'elles-mêmes.
- **Lecture rapide** (`store.js` `lireNouveaux` option `recents`, `session.js` `LECTURE_COMPLETE`) : toutes les 5 s, seuls le mois en cours et le précédent sont listés sur le partage ; lecture complète à la connexion puis toutes les 10 minutes (rattrape une saisie arrivée tard dans un mois clos : poste hors réseau, dossier de secours).
- **Absences lues une fois par période affichée** dans l'Agenda (`prevusAbsents`).

## Version 0.21.2 (recalcul incrémental, décision du porteur du 11 novembre 2026)

- **Recalcul incrémental** (`noyau-journal.js` : `suivre`, `oublierEtats`, `def.cle`, `def.rafraichir`, `def.complet`) : l'état de chaque module est gardé ; les saisies nouvelles, ajoutées à la fin du journal de la session et postérieures aux autres, sont appliquées à l'état précédent. Recalcul complet : saisie arrivée en retard, annulation, prise d'acte d'intégrité, saisie de la fiche patient pour Isolement et contention (mode rétroactif, fusion), tout autre tableau de saisies (simulation, import, test), et à chaque lecture complète des journaux (toutes les 10 minutes). Un état rendu a toujours une nouvelle identité.
- Mesures (cas réel, après l'arrivée d'une saisie) : 3 services, 1 an : 230 → 12 ms ; 6 services, 1 an : 820 → 31 ms ; 3 services, 3 ans : 1 100 → 47 ms. Une saisie de fiche patient recalcule entièrement Isolement et contention (quelques centaines de millisecondes à plusieurs années d'historique).
- Tests : `tests/recalcul-incremental.test.js` (12 suites aléatoires de 220 saisies, arrivées par paquets ou une à une, en retard, annulations, lots, chaînage : état identique au recalcul complet après chaque arrivée, pour chaque module ; plusieurs milliers de recalculs incrémentaux comparés).
- Rangement des saisies par jour sur le partage : versé dans `docs/evolutions-futures.md` (décision du porteur), à décider après un essai sur place.

À documenter : fiche technique (performances : lecture rapide, tri mémorisé, recalcul incrémental ; test de charge), architecture (§ journal du socle).

## Version 0.22.0 (module Demandes de travaux, décisions du porteur du 11 novembre 2026)

Demande du porteur du 8 novembre 2026 (`docs/evolutions-futures.md`), précisée le 11 novembre. Questions 1 à 6 tranchées par le porteur ; propositions des questions 7 à 11 confirmées par le porteur (11 novembre 2026). Bon de travaux : **les commentaires y restent** (décision du porteur) ; pied de page « Document sans donnée concernant un patient : ne rien y ajouter à la main » (0.22.1).

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Listes | Types (plomberie, électricité, serrurerie, menuiserie, chauffage et ventilation, informatique et téléphonie, mobilier, nettoyage particulier, autre), gravité (gêne, dégradation, danger pour la sécurité), **urgence : immédiate (appel aux services techniques, numéro réglé pour l'établissement) ou non urgente** ; listes modifiables par le cadre pour ses services | `module-travaux.js` `options` ; réglage commun `travaux` { '*', <service> } contrôlé par `controlerCadre` (numéro : établissement, administrateur seul) |
| Étapes | À transmettre → transmise (référence du bon **facultative**) → programmée (date) → réalisée → confirmée par le cadre ; refusée par les services techniques, doublon, annulée (motif), rouverte (motif) | saisies `TRAVAUX`, `TRAVAUX_ETAPE`, `TRAVAUX_CONFIRMATION`, `TRAVAUX_COMMENTAIRE` ; `controler` (étape permise depuis l'état, motifs, date, doublon) |
| Droits | Créer et commenter : IDE, AS, secrétaire, cadre ; suivre : secrétaire et cadre ; confirmer ou rouvrir : cadre ; l'auteur annule sa demande | accès `travaux.consulter`, `travaux.signaler`, `travaux.suivre`, `travaux.confirmer` ; `permisPourSoi` |
| Lieux | Liste du service réglable (salle de soins, office, salon, bureau médical, bureau infirmier, couloir, sanitaires communs, extérieur), « Chambre n° » (chambres connues des séjours proposées), « Autre lieu », précision | `LIEUX_DEFAUT`, `libLieu` |
| Information de l'auteur | Demande réalisée, confirmée ou rouverte par un autre agent : bandeau dans sa session, pastille | `avisPour`, préférence `avisTravauxVus` |
| Chambre indisponible | Case proposée sur option (**désactivée par défaut**, réglage par service) ; lits retirés des places disponibles (bandeau de la Vue d'ensemble : « dont n pour travaux ») ; chambre signalée dans la liste des patients par chambre, même vide | fourniture `travaux.chambres` ; `capacites.situation(…, travaux)` ; `U.chambresTravaux` |
| Agenda (proposition, question 7) | Intervention programmée affichée à sa date | fourniture `travaux.interventions`, puce dans `reperesParJour` |
| Plusieurs services (proposition, question 8) | Une demande appartient à un seul service | — |
| Export (proposition, question 9) | Bon de travaux imprimable (PDF par l'impression), liste imprimée et tableur ; nom de l'auteur sur le bon : option désactivée par défaut | `imprimerBon`, `imprimerListe`, `exporterListe` (catégorie d'export `travaux`) |
| Photos (proposition, question 10) | Pas maintenant : notées dans les évolutions futures | — |
| Délai d'affichage (proposition, question 11) | Demandes traitées en grisé 30 jours, réglable par le cadre ; puis onglet *Historique* | `options.delaiAffichage`, `demandes(…, { historique })` |

Écrans : fenêtre *Demandes de travaux* (onglets *Demandes*, *Historique*), bandeau des urgences et des informations, filtres (type, lieu, état), fenêtre d'une demande (saisie, suivi, commentaires, bon) ; *Administration → Demandes de travaux* (établissement et services ; le cadre : ses services). Démonstration : urgence immédiate, chambre indisponible programmée, réalisée à confirmer (auteur : l'agent connecté), confirmée, rouverte, doublon, refusée, ancienne, Unité 2. Tests : `tests/travaux.test.js` ; parcours des écrans complété.

À documenter : architecture (nouveau module, § 7 sexies), fiche projet, fiche technique (module, saisies, fournitures), kit RGPD (nouveau traitement : demandes de travaux ; aucune donnée de patient ; auteurs des demandes), guide utilisateur, `CLAUDE.md` § 1 (liste des modules).

## Version 0.23.0 (module Messagerie, décisions du porteur du 11 novembre 2026)

Maquette validée par le porteur le 11 novembre 2026 (vue principale, nouveau message, onglet Informations, consultation tracée), complétée le même jour par les éléments rattachés et les pièces jointes. Détail des décisions : document de projet claude.ai `claude/module-messagerie.md`. Le chiffrement réservé aux destinataires (réglage à 4 positions, désactivé par défaut), la consultation tracée par le cadre, le rôle « auditeur », les clés de groupe et la récupération sont **pour la 0.24.0** : en 0.23.0, les messages sont chiffrés par la clé du module, comme dans les autres modules.

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Destinataires | Ses services, ses groupes (dont il est membre ou de ses services), un rôle de ses services, des agents nommés ; un seul service à la fois pour un agent ; plusieurs services ou tout l'établissement : cadre et administrateur. Appartenance calculée à la lecture (un nouvel agent du groupe reçoit les messages encore affichés). Agent sans service d'affectation (administrateur) : les services qu'il voit | `module-messagerie.js` `estDestinataire`, `controlerDestinataires`, `normaliser`, `servicesDe` ; saisie `MESSAGE` (`destinataires` : `genre` agent, groupe, role, service, etablissement) |
| Lecture | Accusé automatique à l'ouverture ou à confirmer (« J'ai lu ») ; message important en tête jusqu'à la lecture (ou la confirmation) ; suivi des lectures (auteur et cadre d'un service concerné) : confirmé, ouvert, pas ouvert, membres de groupe sans compte ; relance des agents qui n'ont pas lu (message relancé en tête) | saisies `MESSAGE_LU` (`confirme`), `MESSAGE_RELANCE` ; `situation`, `suiviLectures` |
| Réponses | À l'auteur seulement (chaque agent voit les siennes et celles de l'auteur), à tous, aucune ; nouvelles réponses signalées | saisie `MESSAGE_REPONSE` ; `reponsesVisibles` |
| Affichage, archives, retrait | Affiché jusqu'à une date (30 jours par défaut, réglable par le cadre pour ses services) puis dans les archives (sauf message important pas encore lu) ; archivage par l'agent ; pas de modification : l'auteur (ou l'administrateur) retire le message ; conservation 12 mois (réglable par l'administrateur : 6, 12, 24, 36), puis plus affiché | saisies `MESSAGE_ARCHIVE`, `MESSAGE_RETRAIT` ; `liste(…, onglet)` ; réglage `messagerie` { '*', <service>: { affichageJours } } contrôlé par `controlerCadre` |
| Recherche | Seulement dans les messages et réponses lisibles par l'agent | `liste(…, { recherche })` |
| Onglet Informations | Rappels des modules Agenda (réponses attendues, inscriptions à confirmer, informations reçues), Véhicules (pré-réservations remplacées), Demandes de travaux (urgences, suivi de ses demandes), Suivi médical (alertes) ; activés module par module par l'établissement (**désactivés par défaut**) ; « Voir dans le module », « Vu » (vaut aussi dans le module quand il le permet) ; disparition quand la situation est réglée | contrat des modules : `interface.informations()` (`ui-agenda.js`, `ui-vehicules.js`, `ui-travaux.js`, `ui-suivi.js`) ; préférence `informationsVues` ; réglage `messagerie['*'].informations` |
| Éléments rattachés | Événement de l'agenda, tâche, réservation de véhicule, demande de travaux, entretien ou contrat du Suivi médical, fiche patient (liste à compléter plus tard) ; seul un lien est enregistré ; détail lu à la volée ; agent sans accès au module ou au service : « Élément de … (accès réservé) », sans détail ; bouton « Envoyer par message » dans l'élément (agenda, véhicules, travaux, fiche patient) | `rattaches` [{ module, genre, id, service }] ; `ui-messagerie.js` (adaptateurs par module, `U.messagerie.boutonModale`) ; `messagesDe` (prévu pour une rubrique « Messages » dans les éléments) |
| Pièces jointes | Réglage de l'établissement, **désactivé par défaut** ; avertissement à l'envoi (aucune donnée clinique ni nominative) ; types : PDF, images, bureautique, texte (liste réglable) ; 5 Mo par fichier par défaut (1 à 20) ; 10 fichiers au plus ; chiffrées par la clé de la messagerie, rangées à part ; images affichées dans une fenêtre de l'application, PDF dans un onglet du navigateur (sans enregistrement sur le poste) ; autres fichiers téléchargés après avertissement | `store.js` `ecrirePiece`, `lirePiece` (`modules\messagerie\pieces\<id>.enc`, jamais modifié) ; `session.js` `enregistrerPiece`, `lirePiece` (le module ne voit ni la clé ni le dossier) ; `pieces` [{ id, nom, taille }] dans `MESSAGE` |
| Droits | Tous les rôles lisent et écrivent ; accès `messagerie.lire`, `messagerie.ecrire` | `ACCES`, `DROITS` |
| Journal | Le résumé d'une saisie ne montre l'objet qu'aux agents concernés ; jamais le texte | `ui-messagerie.js` `resume` |

Écrans : fenêtre *Messagerie* (onglets *Reçus*, *Envoyés*, *Informations*, *Archives*, *Journal*), liste et message ouvert côte à côte, bandeau des messages à lire en priorité, filtres (tous, non lus, importants), recherche ; fenêtre *Nouveau message* ; choix d'un élément à rattacher ; *Administration → Messagerie* (établissement et services ; le cadre : durée d'affichage de ses services). Démonstration : message important à confirmer avec deux éléments rattachés, message au groupe qualité avec réponses à tous, message envoyé par l'agent connecté (suivi des lectures, réponse reçue), message relancé, message à tout l'établissement (réservation rattachée), message à des rôles (fiche patient rattachée), message ancien (archives), message retiré, message avec deux pièces jointes (image, texte) ; onglet Informations activé pour les quatre modules. Tests : `tests/messagerie.test.js` ; parcours des écrans complété (dont réception par l'IDE de l'Unité 2 et « accès réservé »).

À documenter : architecture (nouveau module, § 7 septies ; contrat : `interface.informations` ; pièces jointes rangées à part des saisies : exception à « un fichier par saisie » à décrire), fiche projet, fiche technique (module, saisies, pièces jointes chiffrées, absence d'antivirus côté application), kit RGPD (nouveau traitement : messagerie ; contenu libre, risque de données de santé malgré l'avertissement ; pièces jointes ; durée de conservation), guide utilisateur, `CLAUDE.md` § 1 (liste des modules) et § 2 (fichiers joints : exception à « fichiers importés jamais copiés sur le partage », décidée par le porteur). Points restants pour plus tard : suppression physique des pièces jointes après la durée de conservation (aujourd'hui elles ne sont plus affichées), rubrique « Messages » dans un élément rattaché, nombre de non-lus sur l'onglet *Reçus*.

## Version 0.23.1 (messagerie : réponses de l'auteur, sondages ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Réponses de l'auteur | L'auteur répond au groupe (tous les destinataires) ou à un seul agent (visible par lui seul) ; bouton « Répondre à … seulement » sous chaque réponse reçue | `MESSAGE_REPONSE.a`, `nomA` ; `reponsesVisibles` ; seul l'auteur peut viser un agent (`controler`) |
| Sondages | Un sondage par message : choix unique, choix multiples (réponse « Autre » libre en option) ou dates (avec heure et précision facultatives) ; 2 à 10 réponses ; résultats **publics** (les destinataires voient les chiffres, pas les noms, après leur vote ou à la clôture ; l'auteur voit les noms) ou **privés** (l'auteur seul) ; noms masqués en option, même pour l'auteur (limite affichée : le vote reste au journal au nom de son auteur) ; vote modifiable jusqu'à la clôture (dernier vote retenu) ; clôture à une date (au soir) ou par l'auteur ; participation (qui a voté) pour l'auteur et le cadre ; la relance vise aussi ceux qui n'ont pas voté ; filtre « Sondages » | `MESSAGE.sondage` { question, genre, options [{ id, libelle, jour, heure }], autre, resultats, anonyme, cloture } ; saisies `VOTE`, `SONDAGE_CLOTURE` ; `resultats`, `participation`, `sondageOuvert` ; situation `aVoter` |
| Droit de créer un sondage | Réglable dans *Rôles et accès* ; cadre et administrateur par défaut | accès `messagerie.sondage` (type `SONDAGE_CLOTURE`, exigé aussi pour un message avec sondage) ; voter : accès `messagerie.lire` (tous) |

Démonstration : sondage de dates à remplir (groupe qualité), choix unique public déjà voté, choix multiples privé à noms masqués avec « Autre » (envoyé par l'agent connecté), sondage clos. Tests : `tests/messagerie.test.js` ; parcours des écrans complété (vote, sondage clos, création refusée à l'IDE). À documenter dans les mêmes documents que la 0.23.0 ; kit RGPD : votes nominatifs au journal même quand les noms sont masqués.

## Version 0.24.0 (messagerie : chiffrement réservé aux destinataires, consultation tracée ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Réglage | 4 positions : désactivé (**défaut**), au choix de l'auteur (décoché), au choix de l'auteur (coché), imposé | `options.chiffrement` (`config.messagerie['*'].chiffrement`) ; *Administration → Messagerie* ; message en clair refusé si imposé (`controler`) |
| Clés | Une clé de droit par service (`m-s.<service>`), par rôle dans un service (`m-r.<rôle>.<service>`), par groupe (`m-g.<groupe>`), par agent (`m-a.<agent>`), et de consultation par service (`m-c.<service>`) : services et rôles traités comme des groupes ; créées et remises par la session de l'administrateur (connexion, création de comptes, changement des groupes, des services, des rôles ou du réglage) ; générations au retrait d'un membre, comme toute clé de droit | `module-messagerie.js` `clesNecessaires`, `aDroitCle`, `clesPourMessage` ; `session.js` `clesDeclarees`, `aDroitPour`, `clesMessagerieAJour` |
| Écrire à un groupe dont on n'est pas membre | Partie publique ECDH de chaque génération, tirée des octets de la génération (seuls les détenteurs recalculent la partie privée) et **signée avec l'état attesté du coffre** par l'administrateur | `crypto.js` `paireDepuisOctets` ; `attestation.js` (`etat.publiques`, absent sans clé de messagerie : état inchangé pour les coffres existants) |
| Message chiffré | Clé propre à chaque message, aléatoire, emballée pour chaque clé de destinataire, pour l'auteur et pour la consultation des services concernés (destinataires, auteur, agents nommés) ; chiffrés par elle : objet, texte, éléments rattachés, pièces jointes (fichiers et noms), libellés du sondage, réponses ; en clair (sous la clé du module) : destinataires, dates, réglages de lecture et de réponse, identifiants des réponses du sondage | `session.js` `chiffrerMessage`, `contenuMessage`, `ouvrirMessage`, `chiffrerPourMessage`, `dechiffrerPourMessage`, `clesMessagerieManquantes` ; `MESSAGE.chiffre` { cles: { nom: { g, env } }, ct } ; `MESSAGE_REPONSE.chiffre` |
| Administrateur | Il détient techniquement toutes les clés (comme pour chaque module) ; l'application ne lui ouvre que ce qui lui est adressé ou une consultation tracée | `ouvrirMessage` : seules les clés tenues des droits propres de l'agent, rôle d'administrateur retiré |
| Récupération | Réinitialisation du mot de passe : l'administrateur remet les clés de l'agent ; « Tout renouveler » : générations attestées gardées ; aucune perte (tests) | mécanismes du trousseau, inchangés |
| Consultation | Cadre du service (accès « Consulter un message chiffré », cadre par défaut) ou **auditeur** (rôle à créer dans *Rôles et accès* avec cet accès) ; motif obligatoire (liste et précision), toujours inscrite au journal ; information de l'auteur et des destinataires facultative (décochée), affichée dans le message ; activée par défaut, désactivable par l'établissement | saisie `CONSULTATION` ; accès `messagerie.consulter` ; onglet *Consultation* (droit `CONSULTATION`) ; la clé `m-c` n'ouvre un message qu'après la saisie de la consultation par l'agent (`ouvrirMessage(…, { consultation: true })`) ; contenu consulté affiché dans une fenêtre, oublié à sa fermeture |
| Limite assumée | La trace de la consultation est garantie par l'application, pas par la cryptographie | à écrire dans la fiche technique et le kit RGPD |

Démonstration : chiffrement « au choix, coché au départ » ; message chiffré au service avec une réponse chiffrée ; message chiffré à l'équipe de nuit, dont l'agent connecté n'est pas membre (onglet *Consultation*). Tests : `tests/messagerie-chiffrement.test.js` (désactivé par défaut, remise des clés, écriture par un non-membre, lecture par les seuls destinataires, refus pour un autre service et pour l'administrateur, consultation après saisie seulement, chiffrement imposé, réinitialisation du mot de passe, « Tout renouveler ») ; parcours des écrans complété. Points restants : relecture de sécurité par un tiers (responsable de la sécurité informatique) ; nouveaux membres de groupe : clés remises à la prochaine connexion d'un administrateur ; « Transférer » un message chiffré crée un nouveau message (chiffré si la case est cochée).

## Version 0.44.0 (branche `conges-module`, 12 novembre 2026) : module Congés

Maquette validée par le porteur le 12 novembre 2026 (artefact « Tessera — maquette du module Congés »).

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Demandes | Chaque agent planifie ses congés : **souhait** (brouillon visible de lui et du validateur, désactivable par l'administrateur), **demande** envoyée au validateur, modification tant qu'elle n'est pas décidée, annulation ; demi-journées (après-midi du premier jour, matin du dernier) ; commentaire sans motif médical ; le validateur saisit aussi pour un agent | Module `conges` (`module-conges.js`, `ui-conges.js`), journal `modules\conges\`, clé propre ; saisies `CONGE` { id, agent, nom, roles, service, type, debut, fin, demiDebut, demiFin, commentaire, statut }, `CONGE_ANNULATION` { conge, motif } |
| Validation | **Une étape, validateur selon le rôle de l'agent** (proposition réglable : cadre de santé pour IDE, AS, secrétaire ; cadre supérieur pour le cadre ; directeur des soins pour le cadre supérieur ; médecin chef de service pour le médecin ; médecin chef de pôle pour le médecin chef de service) ; service commun avec l'agent (le directeur des soins pour tous) ; jamais ses propres congés ; refus motivé ; un congé validé s'annule par le validateur, avec motif ; l'agent est informé (pastille, Aujourd'hui) | `CONGE_DECISION` { conge, decision, motif, nom } ; réglage `conges.validateurs` |
| Tableaux | Créés par le cadre ou le validateur pour un service : période (jusqu'à un peu plus d'un an), résolution jour et/ou semaine, agents (rôles choisis ou tous), visible des agents (**noms et périodes, sans le type**), souhaits montrés, totaux ; **règles « au plus N agents en congé en même temps »** par rôle ou pour tous, **non bloquantes par défaut** (jours encadrés en rouge, signalés à la demande ; bloquante : demande refusée ces jours-là, le validateur peut saisir) ; **totaux en bas** (par rôle des règles, tous, souhaits à part) ; à la semaine : jours de congé par agent et plus grand nombre d'agents en congé le même jour ; dupliquer pour l'année suivante ; impression | `TABLEAU_CONGES` { id, service, nom, debut, fin, resolution, roles, agents, visible, souhaits, totaux, regles: [{ pour, max, bloquante }], supprime } |
| Périodes | Périodes colorées de l'établissement (administrateur, ex. vacances scolaires) ou d'un service (cadre, validateur) : information (couleur), **à éviter** (signalé), **bloquée par le validateur** (aucune demande ni souhait ; congés déjà validés gardés, confirmation) ; rôles concernés ; **hors délai de demande** (délai préalable réglable, 1 mois par défaut, signalé, non bloquant) | `PERIODE_CONGES` { id, service ('*' : établissement), libelle, debut, fin, effet, couleur, roles, supprime } ; `conges.delaiMois` |
| Types et droits | **Types de congés ajoutables** (libellé, abréviation, unité : jours ouvrés, ouvrables ou calendaires, droit à temps plein, actif) ; fournis : congés annuels 25 j, RTT 15 j, jours fériés ; **décompte simple** : droit de l'année = droit à temps plein × quotité moyenne de l'année, arrondi au demi-jour supérieur (réglable : au jour) ; le cadre corrige un droit à la main (vide : retour au calcul) ; soldes : validés, demandés, souhaits, restants ; un congé compte dans l'année de sa date de début | `conges.types`, `conges.arrondi` ; `DROITS_CONGES` { agent, annee, droits: { type: n \| null } } |
| Quotité de travail | Dans la **fiche de l'agent** (Équipe), avec un onglet « Congés et droits » (quotité, historique, droits et soldes de l'année, congés à venir) pour l'agent, son cadre et son validateur ; **la quotité peut changer en cours d'année** (historique des changements, prorata des jours) ; jours non travaillés de la semaine jamais décomptés ni comptés absents | `QUOTITE` { agent, depuis, quotite, nonTravailles, supprime } ; `ui-equipe.js` (fiche de contact et « Ma fiche » en onglets) |
| Jours fériés | **Comptés dans les droits** ; règle selon le **service et le rôle** : posé d'office (service fermé ou rôle qui ne travaille pas : ex. hôpital de jour, CMP, médecins en hospitalisation complète), travaillé → à récupérer (ex. IDE et AS en hospitalisation complète : chaque férié sur un jour de travail ouvre un jour à poser), selon le planning (droits saisis) ; le cadre règle ses services, l'administrateur l'établissement ; **fériés locaux ajoutables** (MM-JJ chaque année, ou une date) ; **fériés affichés dans les tableaux** (réglable) ; un férié dans une demande n'est pas décompté des congés annuels | `conges.regleFeries` { '*' \| service: { rôle: office \| recuperer \| planning } }, `conges.feries` { afficher, locaux } ; calcul des 11 fériés nationaux (Pâques par l'algorithme de Meeus) |
| Couleurs | Couleur de chaque statut réglable (souhait, demandé, validé, refusé, annulé, férié posé d'office) ; motifs (hachures, barré) pour le noir et blanc | `conges.couleurs` |
| Avertissement | **Message activable par l'administrateur, éditable** : « Les droits et les soldes calculés dans Tessera ne sont qu’une indication : seul le logiciel de gestion du temps de travail de l’établissement fait foi. » ; affiché dans Mes congés, les tableaux, les demandes et la fiche de l'agent | `conges.alerte` { active, texte } |
| Agenda | Un congé validé apparaît dans l'Agenda comme une absence de l'agent (lecture à la volée, sans écrire dans le journal de l'Agenda) ; un clic ouvre le congé | Fourniture `conges.absences` ; `ui-agenda.js`, `ui-vue.js` (`U.conges.agendaAvecConges`) |
| Accès | Planifier ses congés (IDE, AS, secrétaire, médecin, cadres) ; valider et régler tableaux, périodes et blocages (cadre, cadre supérieur, médecins chefs, directeur des soins) ; régler droits et quotités (cadre, cadre supérieur) ; réglages de l'établissement : administrateur ; le cadre règle les fériés de ses services | Accès `conges.demander`, `conges.valider`, `conges.droits` (Rôles et accès) ; `reglages.cadre.conges` ; contexte des contrôles : comptes (`session.js`) |
| Démonstration | Types (dont « Fractionnement » ajouté), fériés à récupérer (IDE, AS des unités), avertissement activé ; tableaux de l'année et de la suivante (règles, dont une non respectée) ; vacances scolaires, période bloquée, période à éviter ; souhaits, demandes à valider, validées, refusée, annulée, férié récupéré ; temps partiel 80 % (mercredi) et changement de quotité en cours d'année ; droit corrigé par le cadre | `demo.js` |
| Tests | Fériés (Pâques, locaux), décompte (fériés, demi-journées, temps partiel), droits proratisés (quotité qui change), fériés selon le service et le rôle, soldes, grille et règles, vérification d'une demande, validateurs, contrôles, réglages du cadre ; parcours des écrans | `tests/conges.test.js` ; `tests/ecrans/parcours.py` |
| Points à valider | Base légale et durée de conservation des congés (registre des traitements, données du personnel) ; information des agents (visibilité des noms et périodes des collègues) ; cloisonnement du type de congé par l'interface (la clé du module est remise à tous ses utilisateurs) ; validateurs proposés ; règles de calcul des droits propres à l'établissement (fractionnement, jours d'ancienneté…) à saisir à la main | — |

## Version 0.43.1 (branche `design-2`, 12 novembre 2026) : réponses du porteur sur la 0.43.0

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers |
| --- | --- | --- |
| Modules indispensables | Patients et Équipe : validé | — |
| Clé d'un module arrêté | **Gardée par les agents** : pas de nouvelle génération de clé à chaque arrêt ; la règle de remise suit le choix des services, comme si le module était en marche ; l'écran ne montre rien du module arrêté | `session.js` (`aDroitPour`) ; message de confirmation de l'arrêt |
| Rubriques repliables partout | Même logique dans toutes les pages des modules et dans les fenêtres (fiches) : à partir de trois panneaux titrés, panneaux repliables, le premier ouvert, « Tout déplier » / « Tout replier », état retenu sur le poste (l'administration garde son seuil de deux panneaux) | `ui.js` (`replierVue`, appliqué après chaque vue et dans `modale`) |

## Version 0.43.0 (branche `design`, 12 novembre 2026) : design général, première étape

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Pages trop longues | Rubriques repliables (titre cliquable, ▾ / ▸) et onglets ; état ouvert ou replié retenu sur le poste, par agent. Administration : à partir de deux panneaux dans une rubrique, chaque panneau se replie, le premier ouvert, boutons « Tout déplier » et « Tout replier ». « Comptes et sécurité » découpé en trois rubriques : **Comptes**, **Rôles et accès**, **Sécurité et clés** (intégrité du coffre, trousseau, déblocage, verrouillage, formation) | `ui.js` (`rendreRepliable`, `deplier`, `replierPanneaux`, `ongletsLocaux`) ; préférence locale `sic-replis:<agent>` (pas de saisie) |
| Rôles et accès | Chaque rôle replié par défaut, avec un résumé (comptes, nombre d'accès, autres modules) ; un rôle ajouté s'ouvre ; accès rangés **par module en onglets** (nombre d'accès cochés dans l'onglet) au lieu des grilles les unes sous les autres ; « Nouveau rôle » en tête de la liste | `ui-roles.js` |
| Fiche patient | Fiche en onglets : Identité, Prise en charge (médecins, référents, psychologue, assistant(e) social(e), professionnels extérieurs), Données ajoutées, Séjours et sorties, Agenda et documents ; tous les champs restent enregistrés ensemble | `ui-patients.js` |
| Consignes en un clic | Dans le tableau de transmissions et la Vue d'ensemble, une donnée à choix multiple (consignes…) s'édite dans la case : chaque choix est une pastille, **un clic l'ajoute ou la retire et l'enregistre aussitôt** ; le cadre (données de ses services) et l'administrateur ajoutent une nouvelle consigne à la liste depuis la case (« Autre… », Entrée), aussitôt cochée pour le patient ; « ✓ Terminé » ou Échap pour fermer | `ui-vue.js` (`choixRapides`) ; saisies `COMPLEMENT` (valeur) et `CONFIG` `champsAjoutes` (nouveau choix, contrôle du cadre existant) |
| Mise en marche et arrêt des modules | Accueil de l'administration : bouton « alimentation » (⏻) sur chaque carte ; **arrêt** : fenêtre masquée pour tous (administrateur compris), informations du module retirées des autres écrans (agenda, Aujourd'hui, Vue d'ensemble, liste des patients, plan…), saisies refusées ; **rien n'est effacé** : saisies, réglages, sauvegardes, export du droit d'accès ; clé retirée aux agents à la prochaine connexion d'un administrateur (règle d'activation par service existante) ; le choix des services est gardé pendant l'arrêt et rétabli à la remise en marche. **Modules indispensables**, jamais arrêtés ni désactivés pour tous les services : Patients (module de référence) et Équipe (annuaire, prêts de droits). Isocont reste arrêtable | Réglage `modulesServices[module].arret` (avec `tous`, `services`) ; `droits.js` (`arrete`, `serviceChoisi`) ; `modules.js` (`indispensable`, `enService`, `ecrireActivation`, `ecrireArret`, propriété de contrat `indispensable`) ; `session.js` (`ouvert(id)` : clé détenue et module en service, utilisé par tous les écrans à la place de `detientCle`) ; `ui-accueil-admin.js` |
| Tests | Arrêt et remise en marche (masquage, saisies refusées, réglage par service gardé), modules indispensables ; parcours des écrans : chaque module arrêté à tour de rôle, toutes les fenêtres et tous les onglets ouverts sans erreur ; boutons d'alimentation, rubriques, rôles, fiche en onglets, consignes en un clic | `tests/agenda.test.js` ; `tests/ecrans/parcours.py` |
| Points à valider | Réglés le 12 novembre 2026 (0.43.1) ; reste : l'export du droit d'accès inclut les données des modules arrêtés (proposé : oui, obligation légale), à confirmer avec le délégué à la protection des données | — |

## Version 0.42.0 (branche `images-masques`, 12 novembre 2026) : images et masques de fond des documents

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Images | Bouton « Insérer une image » de la barre d'outils, ou collage d'une image ; image **réduite à 1 600 pixels de large** (PNG gardé s'il reste léger, sinon JPEG), **chiffrée par la clé du document** et inscrite une fois au journal ; le texte la cite par son identifiant (versions plus légères) ; clic sur l'image : largeur (5 à 100 % de la ligne), alignement, légende, suppression (marquée si le suivi des modifications est activé) ; images de Word reprises à l'import (PNG, JPEG, GIF ; dessins Word, EMF, WMF : alerte) | Saisie `DOC_IMAGE` { doc, id, g, ct } (droit « modifier », 3 Mo au plus) ; bloc `{ t: 'img', id, l, al, leg }` ; chiffrement `chiffrerImageDocument` / `dechiffrerImageDocument` (données associées `doci:<document>:<image>:<génération>`) ; effacement définitif : images effacées avec le document |
| Masque de fond | « Mise en page » d'un document texte, rubrique « Masque de fond » : aucun, **masques de l'établissement et du service** de l'agent, masque actuel, ou une image de son ordinateur ; toutes les pages ou la première seulement ; opacité ; marges conseillées du masque reprises (case à cocher) ; orientation du masque proposée ; l'image est **copiée dans le document** (il garde son masque si la bibliothèque change) ; affiché à l'écran derrière le texte | `page.masque` { image, pages, opacite, source, nom } |
| Bibliothèque des masques | Onglet « Masques » du module Documents (rôles avec l'accès « Valider les documents », cadre par défaut) : **l'administrateur gère les masques de l'établissement et de tous les services, le cadre ceux de ses services** (réglage ouvert au cadre) ; nom, portée (établissement ou un service), image (A4 conseillé : 1 654 × 2 339 pixels), orientation, pages, opacité, marges conseillées avec aperçu de la zone du texte | Réglage `masquesDocuments` (groupe « Documents : corbeille, masques de fond » de l'export des réglages ; libellé du journal « Documents : masques de fond ») ; contrôle `controlerMasques` (cadre : seulement ses services) ; `masques`, `masquesPour` |
| Impression et exports | Impression du navigateur : page sans marge, masque sur chaque page (ou la première), marges reportées dans l'en-tête, le pied et le texte ; **numéros de page non imprimés avec un masque** (message : exporter en PDF) ; PDF : images et masque (avec son opacité) ; Word : images en ligne, masque ancré derrière le texte dans l'en-tête (en-tête de première page pour « première page seulement »), opacité ; RTF : images, masque non repris (signalé dans la fenêtre d'export) | `pdf.js` (`ajouterImage`, `dessinerImage`, `fondOpacite`, fond en octets) ; `documents-export.js` (`o.images`) ; `documents-import.js` (images renvoyées pour être chiffrées) |
| Démonstration | Papier à en-tête de l'établissement (première page, marges conseillées) et filigrane « Document interne » du service, dessinés dans le navigateur ; note aux familles (fictif) avec un plan d'accès et le papier à en-tête | `demo.js` |
| Tests | Bloc image, masque de page, bibliothèque et contrôle du cadre, saisie `DOC_IMAGE`, chiffrement des images ; exports Word (relu par python-docx et LibreOffice), RTF, PDF avec images et masque ; import Word avec image | `tests/documents.test.js`, `tests/documents-export.test.js` ; parcours des écrans : image affichée et réglée, insertion, masque du service appliqué, exports, impression, onglet Masques |
| Plus tard | Suivi des modifications du style de paragraphe, de l'alignement, du retrait et des listes (décision du porteur du 12 novembre 2026) | `docs/evolutions-futures.md` |
| Points à valider | Masques : uniquement des éléments graphiques d'organisation (logo, coordonnées de l'établissement), aucune donnée de patient ; fichier exporté en clair dans le dossier des exports, purgé automatiquement (confirmé par le porteur le 12 novembre 2026) | — |

## Version 0.41.0 (branche `import-office`, 12 novembre 2026) : Documents, étape 4 (import Word, Excel, CSV)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Import | Bouton « Importer un fichier… » (liste des documents) : **Word (.docx)** → document texte, **Excel (.xlsx, .xlsm)** → tableur, **CSV** → tableur ; fichier lu sur le poste, **jamais copié sur le partage** : seul le document Tessera créé est gardé (chiffré, privé jusqu'au partage) ; résumé et alertes avant la création ; titre repris des propriétés du fichier ou de son nom ; anciens formats (.doc, .xls) : à réenregistrer depuis Word ou Excel | `documents-import.js` (`importer`, `docx`, `xlsx`, `csv`, lecteur XML minimal) ; lecture des archives par `xlsx.js` (`lireZip`) |
| Word | Titres (styles de titre ou niveau de plan), paragraphes, mises en forme (couleurs et polices ramenées aux plus proches de Tessera), alignement, retrait, listes à puces et numérotées (d'après la numérotation du fichier), tableaux (ligne de titre, cases fusionnées en largeur dépliées), sauts de page, format et marges de la page, police et taille par défaut ; **révisions Word reprises en modifications suivies** (ajouts, suppressions, mises en forme, avec l'auteur et la date de Word). Non repris (alerte) : images, dessins, en-tête et pied de page | — |
| Excel | Feuilles (20 au plus), valeurs, **formules traduites en français** (y compris les formules partagées) ; fonction non reconnue : résultat gardé sans la formule (alerte avec les noms) ; mises en forme, formats (dates, heures, pourcentages, euros, nombres), largeurs, hauteurs, fusions, volets figés, filtre, listes de choix et validations, mise en forme conditionnelle simple ; limites du tableur appliquées (alerte) ; non repris : graphiques, images | — |
| CSV | Séparateur reconnu (« ; », « , », tabulation), guillemets, marque d'octets ; nombres, dates, heures, pourcentages reconnus | — |
| Tests | Aller-retour Word et Excel (export puis import), CSV, format refusé ; fichiers produits par LibreOffice et openpyxl essayés pendant le développement | `tests/documents-export.test.js` ; parcours des écrans : import d'un fichier Word (avec une révision) et d'un CSV |

## Version 0.40.0 (branche `exports`, 12 novembre 2026) : Documents, étape 4 (exports PDF, Word, RTF, Excel, CSV)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Formats | Texte : **PDF**, **Word (.docx)**, **RTF** ; tableur : **Excel (.xlsx)**, **CSV** (feuille affichée), **PDF** ; écrits dans le navigateur sans bibliothèque (archives ZIP écrites à la main), rangés dans le dossier des exports (sous-dossier « documents »), nom du fichier tiré du titre | `documents-export.js` (`docx`, `rtf`, `pdfTexte`, `xlsx`, `csv`, `pdfTableur`, `zip`, `exporter`) ; `pdf.js` : format paysage, en-tête et pied de page dessinés à la fin (`finPage`, `opTexte`) |
| Word | Titres (styles Titre 1 à 3), mises en forme (police, taille, gras, italique, souligné, barré, couleur, surlignage), alignement, retrait, listes à puces et numérotées (7 niveaux), tableaux (ligne de titre répétée), sauts de page, onglets (un titre et une nouvelle page par onglet), page (format, orientation, marges, police, interligne), en-tête et pied de page avec le numéro de page (champ PAGE) ; modifications suivies : version finale ou **révisions Word** (ajouts, suppressions, mise en forme, paragraphes, avec auteur et date) | — |
| RTF et PDF | Modifications suivies acceptées ; PDF : polices remplacées par Helvetica (police standard des PDF), justification non reprise | — |
| Excel | Valeurs, dates (numéros de série et format), **formules traduites en anglais** (SOMME → SUM, « ; » → « , ») avec leurs résultats ; mises en forme, formats (nombre, pourcentage, euros, date, heure), largeurs, hauteurs, fusions, volets figés, filtre (lignes masquées), listes de choix et validations, mise en forme conditionnelle, mise en page (ajustée à la largeur, quadrillage, 1re ligne répétée) ; formule non traduisible : écrite en texte. Non repris : modifications suivies | `T.versAnglais`, `T.depuisAnglais` (pour l'import) |
| CSV | Pour un tableur en français : séparateur « ; », virgule décimale, dates JJ/MM/AAAA, valeurs calculées, marque d'octets (BOM) pour les accents ; lignes masquées par le filtre écartées | — |
| Droit d'exporter | **Réglable par document** par celui qui le gère (fenêtre « Partager ») : toute personne qui peut le lire, qui peut le modifier (**par défaut**), qui le gère seulement ; chaque export est inscrit au journal du module (format, version exportée) et au journal des exports ; avertissement : le fichier exporté n'est plus chiffré par Tessera | `DOC_OPTIONS.export`, saisie `DOC_EXPORT` ; `DM.peutExporter` ; bouton « Exporter… » |
| Tests | Word, RTF, PDF, Excel (relu par le lecteur de Tessera), CSV, traduction des formules, droit d'exporter ; fichiers vérifiés aussi avec LibreOffice, openpyxl et python-docx pendant le développement | `tests/documents-export.test.js` ; parcours des écrans complété |

**Pour la fiche technique et le kit RGPD** : un export fait sortir le contenu du chiffrement (dossier des exports, en clair) ; la règle de l'établissement sur la conservation des exports (purge automatique) s'applique ; limite : une personne qui peut lire un document peut toujours en recopier le texte à l'écran.

**Reste de l'étape 4** : import des fichiers Word et Excel (version suivante).

## Version 0.39.0 (branche `onglets`, 12 novembre 2026) : onglets dans les documents texte

| Sujet | Décision du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Onglets | Un document texte peut être découpé en onglets (au plus 30) : « + Onglet » au-dessus de la page, renommer (double clic ou menu), déplacer, supprimer (le contenu reste dans l'historique) ; un seul onglet restant : document sans onglets ; mise en page commune à tous les onglets | Contenu `{ onglets: [{ id, titre, blocs }], page }` (sans onglets : `blocs`) ; `DM.ongletsDe`, `avecOnglets`, `MAX_ONGLETS` ; `ui-documents.js` (`dessinerOnglets`, `montrerOnglet`) |
| Versions et travail à plusieurs | Comparaison onglet par onglet (onglet ajouté, retiré, renommé) ; fusion des enregistrements simultanés onglet par onglet (repérés par leur identifiant ; ajouté d'un côté : gardé) ; suivi des modifications dans chaque onglet, « Tout accepter » et « Tout refuser » pour tous les onglets | `DM.comparer`, `fusionnerVersions`, `modificationsSuivies` (`onglet`), `resoudreSuivi` |
| Lecture et impression | Tous les onglets, chacun précédé de son titre et commençant sur une nouvelle page | `rendreContenuTexte` |
| Non suivis | Ajout, suppression, renommage et déplacement d'un onglet (visibles dans la comparaison des versions) | — |
| Démonstration | Livret d'accueil du service (fictif) en trois onglets | `demo.js` |
| Tests | Modèle, texte, comparaison, fusion, suivi par onglet | `tests/documents.test.js` ; parcours des écrans complété |

## Version 0.38.0 (branche `suivi-etendu`, 12 novembre 2026) : suivi des modifications étendu

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Tableur : structure | Avec le suivi : lignes et colonnes insérées marquées (en-tête vert) ; supprimées marquées (en-tête rouge, cases barrées), supprimées vraiment quand la suppression est acceptée ; ses propres insertions supprimées disparaissent tout de suite ; tri gardé avec les cases d'avant (refus : plage remise comme avant le tri) ; feuille ajoutée ou supprimée marquée sur son onglet. Marques déplacées avec les insertions et suppressions ; « Afficher les marques » décoché : lignes supprimées masquées | `feuille.lignesSuivies`, `colonnesSuivies`, `tris`, `suivi` ; `T.insererSuivi`, `supprimerSuivi`, `trierSuivi`, `supprimerFeuilleSuivi` ; `modificationsSuivies` (`genre`, `cle`, `libelle`), `resoudreSuivi(classeur, accepter, { fi, cle })` |
| Mise en forme | Tableur : mise en forme d'une case suivie (état d'avant gardé : contenu et mise en forme). Texte : gras, italique, souligné, barré, police, taille, couleur, surlignage, « effacer la mise en forme » : le texte garde sa mise en forme d'avant (trait violet), refus = mise en forme d'avant rétablie. Non suivis : style de paragraphe (titre, texte), alignement, retrait, listes | `T.suivre`, `etatCase` ; morceau `fmt` (`id`, `avant`) ; `span.suivi-fmt` |
| Paragraphes | Entrée : nouveau paragraphe marqué (refus : rejoint le précédent) ; retour arrière au début d'un paragraphe (ou Suppr à la fin) : fusion marquée (acceptée : paragraphes joints) ; tableau ou saut de page ajouté marqué (refus : retiré) ; saut de page ou tableau supprimé au clavier marqué (accepté : retiré) ; paragraphe dont tout le texte est supprimé : retiré quand tout est accepté | bloc `suivi` (`ins`, `ajout`, `del`, `fusion`, `id`) ; `DM.OPS_BLOC`, `modificationsSuivies`, `resoudreSuivi(contenu, accepter, id)` |
| Liste des modifications | Chaque modification (texte, mise en forme, paragraphe, case, ligne, colonne, tri, feuille) : auteur, date, accepter, refuser ; tout accepter, tout refuser | `ui-documents.js` (`modaleSuivi`) |
| Tests | Suivi de la structure du tableur ; suivi étendu du texte | `tests/tableur.test.js`, `tests/documents.test.js` ; parcours des écrans complété |

## Version 0.37.0 (branche `coedition`, 12 novembre 2026) : Documents, étape 3 (édition simultanée, suivi des modifications)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Présence | Dans un document ouvert : « Aussi ouvert par : X (modifie) », mis à jour toutes les 10 secondes ; fichier `documents-presence/<document>.<agent>.json` réécrit par le poste, chiffré par la clé du document (seuls ceux qui ont la clé voient la présence), retiré à la fermeture, ignoré après 45 secondes ; ni copié par le miroir ni gardé dans les sauvegardes | `store.js` : `ecrirePresence`, `lirePresences`, `retirerPresence` (dossier réservé, exclu du miroir) ; session : `signalerPresence`, `presencesDocument`, `retirerPresence` |
| Fusion des enregistrements | Toujours : si un autre agent a enregistré pendant le travail, sa version et la sienne sont fusionnées avant l'enregistrement (fusion à trois depuis la version de départ commune) : texte paragraphe par paragraphe, tableur case par case (et largeurs, hauteurs ; feuilles ajoutées gardées) ; même passage changé des deux côtés : les deux gardés, avertissement « à relire ». Chaque version retient la version dont elle part, pour retrouver l'ancêtre commun de deux enregistrements simultanés ; une frappe pendant un enregistrement n'est jamais perdue | `DOC_VERSION.base` ; `DM.fusion3`, `fusionnerVersions` ; `T.fusionner` ; `ui-documents.js` (`integrerAutres`) |
| Édition simultanée en direct | Option par document, **désactivée par défaut** : enregistrement 3 secondes après la dernière frappe (15 sinon) et versions des autres reprises toutes les 4 secondes, curseur gardé ; désactivée : fusion à l'enregistrement seulement, avec un rappel quand un autre agent modifie le document. Délai réel : quelques secondes (lecture du partage réseau) | `DOC_OPTIONS` (`simultane`) ; bouton « ⇄ Édition simultanée » |
| Suivi des modifications | Option par document, **désactivée par défaut**, réglée par un agent qui peut modifier : texte ajouté souligné en vert, texte supprimé barré en rouge, avec l'auteur et la date ; son propre ajout effacé disparaît vraiment ; collage marqué comme ajout ; tableur : case modifiée repérée, valeur d'avant gardée (la première), retour à la valeur d'avant = plus de marque ; liste des modifications, accepter ou refuser chacune ou toutes ; « Afficher les marques » (masquées : texte final à l'écran et à l'impression) ; avertissement à la validation s'il reste des modifications non traitées. Non suivis : mise en forme, sauts de paragraphe, insertion de lignes et de colonnes, tri | `DOC_OPTIONS` (`suivi`) ; morceaux `ins`, `del` (`DM.run`, `modificationsSuivies`, `resoudreSuivi`) ; cases `suivi` (`T.suivre`, `modificationsSuivies`, `resoudreSuivi`) ; bouton « ✎ Suivi des modifications » |
| Démonstration | Procédure d'accueil : suivi activé, ajouts et suppression de l'agent A à accepter ou refuser ; planning des formations : édition simultanée activée. La présence ne se démontre qu'avec deux postes (ou deux fenêtres) | `demo.js` |
| Tests | Fusion à trois (texte, tableur, paragraphes différents, conflit), suivi (texte, cases), options, présence (clé du document) | `tests/documents.test.js`, `tests/tableur.test.js` ; parcours des écrans : deux fenêtres, deux agents, présence, fusion, suivi |

**Pour la fiche technique** : nouveau dossier `documents-presence` (fichiers modifiables de l'instant, chiffrés) ; la présence révèle aux agents qui ont la clé du document qui l'a ouvert.

## Version 0.36.0 (branche `tableur-2`, 12 novembre 2026) : tableur, mise en forme conditionnelle, validation des saisies, filtres

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Mise en forme conditionnelle | Règles par feuille : cases concernées, condition (supérieure, inférieure, égale, différente, comprise entre, contient le texte, vide, non vide, date passée, date dans les N prochains jours, erreur), fond, couleur, gras ; la première qui s'applique l'emporte (ordre réglable) ; appliquée à l'écran et à l'impression | `feuille.conditions` ; `T.condition`, `styleConditionnel`, `regleVraie` ; bouton « ◐ » |
| Validation des saisies | Par plage : liste de choix (valeurs proposées pendant la saisie), nombre, date, longueur du texte, minimum et maximum, message ; refus (par défaut) ou simple avertissement ; un collage n'est pas refusé, les cases non conformes portent un repère rouge (et la barre d'état l'explique) | `feuille.validations` ; `T.validation`, `validationDe`, `controlerSaisie`, `conforme` ; bouton « ☑ » |
| Filtres | Filtre posé sur une ligne de titres (sélection, ou toute la largeur utilisée) : bouton ▾ par colonne, valeurs cochées ou décochées, tri croissant ou décroissant des lignes sous les titres ; lignes masquées à l'écran et à l'impression, jamais supprimées ; un lecteur peut filtrer pour sa lecture | `feuille.filtre` (`l`, `c1`, `c2`, `masques`) ; `T.lignesMasquees`, `valeursColonne` ; bouton « ▽ » |
| Insertion, suppression | Règles, validations et filtre suivent les lignes et colonnes insérées ou supprimées (retirés si toutes leurs cases le sont) | `T.inserer` |
| Échap | Pendant la saisie d'une case, Échap annule la saisie sans fermer le document | `ui-documents.js` (`cancel`), surface `occupe`, `annulerEdition` |
| Graphiques | Mis de côté, à développer plus tard | `docs/evolutions-futures.md` |
| Démonstration | Suivi des formations obligatoires (fictif) : échéances passées en rouge, proches (60 jours) en orange, statut « À jour » en vert, liste de choix du statut, date obligatoire, filtre sur la ligne de titres | `demo.js` |
| Tests | Conditions, validations, filtre et déplacement des plages | `tests/tableur.test.js` ; parcours des écrans complété |

## Version 0.35.0 (branche `tableur`, 12 novembre 2026) : Documents, étape 2 (tableur)

| Sujet | Décisions et demandes du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Genre de document | « Document texte » ou « Tableur », choisi à la création (« + Nouveau tableur ») ou fixé par le modèle ; mêmes clés par document, partage, versions, validation, modèles, rattachements, corbeille, transfert que le texte | `DOC.genre` ; `DM.GENRES`, `DM.contenu` (contenu `{ genre: 'tableur', feuilles, page }`) ; badge « Tableur » dans les listes |
| Classeur | Jusqu'à 20 feuilles (ajouter, renommer, dupliquer, déplacer, supprimer), 2 000 lignes, 100 colonnes ; cases : valeur ou formule, mise en forme (gras, italique, souligné, barré, police, taille, couleur, fond, alignement, renvoi à la ligne, bordures), formats (standard, nombre, pourcentage, euros, date, heure, texte ; décimales, séparateur des milliers) ; largeurs et hauteurs à la souris ; fusion ; 1re ligne ou 1re colonne figée | `tableur.js` (logique, testable sous Node) : `contenu`, `feuille`, `style`, `saisir`, `afficher` ; `ui-tableur.js` (surface reçue par l'éditeur de `ui-documents.js`) |
| Formules | En français, arguments séparés par « ; », virgule décimale : opérations, comparaisons, « & », pourcentages ; références relatives et absolues (`$A$1`), plages, colonnes et lignes entières, autres feuilles (`Réglages!B1`, `'Nom avec espace'!A1`) ; fonctions : SOMME, MOYENNE, MIN, MAX, NB, NBVAL, NB.VIDE, NB.SI, SOMME.SI, MOYENNE.SI, SI, SIERREUR, ET, OU, NON, ARRONDI (et .SUP, .INF), ENT, ABS, MOD, RACINE, PUISSANCE, CONCATENER, GAUCHE, DROITE, STXT, NBCAR, MAJUSCULE, MINUSCULE, SUPPRESPACE, ESTVIDE, ESTNUM, ESTERREUR, AUJOURDHUI, DATE, ANNEE, MOIS, JOUR, JOURSEM, JOURS, HEURE, MINUTE, RECHERCHEV ; erreurs expliquées au survol et dans la barre d'état (#DIV/0!, #REF!, #NOM?, #VALEUR!, #CYCLE! pour une référence circulaire, #N/A) ; formule mal écrite refusée à la saisie. Interprète écrit à la main (aucune évaluation de code) ; dates en numéros de série comme les tableurs courants (en vue de l'import et de l'export Office) | `T.analyser`, `calculer`, `verifier` |
| Saisie | Saisie directe ou dans la barre de formule (F2, double clic) ; clic sur une case pendant une formule : sa référence (glisser : une plage) ; Entrée, Tab, flèches, Maj + flèches, Page suivante ; Suppr ; Ctrl+Z / Ctrl+Y (100 pas), Ctrl+B / I / U, Ctrl+D (recopier vers le bas), Ctrl+A ; nombres, dates (JJ/MM/AAAA), heures (8h30), pourcentages et euros reconnus ; « ' » force un texte ; totaux de la sélection (cases non vides, somme, moyenne) ; somme automatique Σ ; liste des fonctions avec leur syntaxe | `ui-tableur.js` |
| Copier-coller | Avec un tableur courant (texte à tabulations) ; dans le classeur, formules recopiées (références relatives décalées) avec leur mise en forme | `T.lireTSV`, `ecrireTSV`, `decaler` |
| Lignes, colonnes, tri | Insertion et suppression de lignes et de colonnes : cases, tailles, fusions déplacées, références de toutes les feuilles mises à jour (#REF! pour une case supprimée) ; tri croissant ou décroissant selon la colonne de la case active (sélection ou toute la feuille, 1re ligne de titres gardée en haut sur demande), vides à la fin | `T.inserer`, `trier`, `renommerFeuille`, `supprimerFeuille` |
| Versions | Comparaison case par case (« Feuille!B3 : 12 → 15 », feuilles ajoutées ou retirées) ; aperçu d'une version en lecture | `T.comparer`, `textesCases` ; `U.tableur.apercu` |
| Impression | Feuille affichée ou toutes les feuilles ; page paysage par défaut, marges, ajustée à la largeur de la page, quadrillage, 1re ligne répétée sur chaque page (options de la mise en page) ; en-tête et pied de page avec le champ « Nom de la feuille » en plus | `T.page` (`ajuster`, `quadrillage`, `repeter`) ; `@page doc-tableur` ; `U.tableur.imprimer` |
| Taille d'une version | Portée à environ 1,8 Mo chiffrés (grands classeurs) | `MAX_VERSION` (`module-documents.js`) |
| Démonstration | Budget des activités (fictif) : deux feuilles, formules (somme, part du budget, référence à la feuille « Réglages », NB.SI), formats, titre fusionné, partagé en modification avec les IDE ; modèle « Inventaire du matériel » | `demo.js` |
| Tests | Adresses, saisie, formules et fonctions, références circulaires et autres feuilles, formats, insertion et suppression, recopie, renommage, tri, modèle validé, collage, comparaison | `tests/tableur.test.js` ; parcours des écrans complété |

**Reste pour les étapes suivantes** : édition simultanée et suivi des modifications (étape 3) ; import et export Office, `.docx` et `.xlsx` (étape 4) ; mise en forme conditionnelle, filtres, validation des saisies : faits en 0.36.0 ; graphiques : plus tard (`docs/evolutions-futures.md`).

## Version 0.34.2 (12 novembre 2026) : transfert des documents privés en option

| Sujet | Décision du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Documents privés d'un compte retiré | Transfert au cadre **désactivé par défaut**, activable par l'administrateur ; sans l'option, seuls les documents partagés (avec au moins une personne) sont transférés, les documents privés restent illisibles | `documents.transfertPrives` (réglage commun) ; `DM.options`, `aTransferer` ; case dans *Administration → Documents* |

## Version 0.34.1 (branche `documents-2`, 12 novembre 2026) : Documents, réponses du porteur

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Validation | Le cadre seul par défaut (accès « Valider les documents ») ; il peut **demander une validation supplémentaire** à un agent nommé (cadre supérieur, directeur des soins, médecin chef…), qui reçoit le document en lecture (clé de son agent ajoutée) et le valide à son tour, sans avoir le rôle de valideur ; il peut lui aussi en demander une autre ou renvoyer en brouillon. Le document reste « à valider » jusqu'à la dernière validation ; les étapes sont gardées et affichées (« Validé par A, puis par B ») ; la date de révision choisie à la 1re étape est reprise. Alerte « Validation qui vous est demandée » dans l'onglet Documents | `DOC_VALIDATION` avec `supplementaire` ; statut `attendu`, `etapes` ; `DM.peutValider`, `validationsDemandees`, `aValider` (seule la personne attendue) ; `permisPourSoi` |
| Durée de la corbeille | Réglable par l'administrateur, de 7 à 365 jours (30 par défaut) | Réglage commun `documents.corbeilleJours` (journal du socle, groupe d'export « Documents », libellé du journal) ; `DM.options`, `joursCorbeille` ; onglet *Administration → Documents* |
| Compte de l'auteur retiré | Oui : la gestion de ses documents passe au cadre (rôle « Cadre » actif) d'un de ses services, automatiquement à la connexion de l'administrateur (sa session ouvre la clé du document sans la garder et l'emballe pour la clé d'agent du cadre) ; un document sans cadre trouvé attend | `DOC_TRANSFERT` (`vers`, saisie de l'administrateur) ; `DM.aTransferer` ; session `transfererCleDocument` ; `U.documents.transfertsAutomatiques` (`ui.js`, `demarrerMinuteurs`) |
| Registre des traitements | À voir plus tard | — |
| Journal | Libellés et résumés des saisies du module (titre déchiffré quand l'agent le peut) | `ui-documents.js` (`journal`) ; nom affiché de l'agent gardé dans les saisies (`nom`) |
| Démonstration | Charte du téléphone validée par un cadre, validation supplémentaire demandée à l'agent connecté ; fiches réflexes d'un ancien agent, gestion transférée | `demo.js` |
| Tests | Validation supplémentaire, durée de la corbeille, transfert (logique et session de l'administrateur) | `tests/documents.test.js` ; parcours des écrans complété |

## Version 0.34.0 (branche `documents`, 12 novembre 2026) : module Documents, étape 1 (documents texte)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Besoin | Remplacer les documents bureautiques non chiffrés et sans gestion des droits : documents texte mis en forme, modèles, partage, rattachement (patient, agent, salle…), versions ; plan en quatre étapes : 1. texte (cette version), 2. tableur, 3. édition simultanée et suivi des modifications façon traitement de texte, 4. import et export Office (pas prioritaire, à faire) | `module-documents.js` (logique, testable sous Node), `ui-documents.js` (interface) ; journal `modules\documents\` ; fenêtre « Documents » (icône `documents`), onglets Documents, Modèles, À valider (droit `DOC_VALIDATION`), Corbeille |
| Contenu | Blocs (texte, titres 1 à 3, listes à puces ou numérotées sur 7 niveaux, tableaux avec ligne de titre, sauts de page) et morceaux de texte mis en forme (gras, italique, souligné, barré, police, taille, couleur, surlignage), alignement, retrait ; mise en page : orientation, marges, police et taille par défaut, interligne, en-tête et pied de page en trois zones avec champs (titre, date, numéro de page, service, auteur, version en vigueur). Jamais de HTML enregistré : la page est relue en blocs, le collage aussi (seules les mises en forme connues sont gardées) ; mises en forme par classes CSS, aucun attribut `style` (politique de sécurité) | `DM.contenu`, `bloc`, `run`, `page`, `meta` ; `lireBlocs`, `rendreBlocs` (`ui-documents.js`) |
| Chiffrement : une clé par document | À la création, le document n'est visible que de son auteur. Chaque document a sa propre clé, emballée pour les clés de partage choisies : agent (`k-a.<compte>`), service (`k-s.<service>`), rôle d'un service (`k-r.<rôle>.<service>`), groupe (`k-g.<groupe>`) ; ces clés de partage sont créées par l'administrateur (prochaine connexion) et remises aux membres du module selon leur affectation. L'administrateur ne lit que ce qui lui est partagé. Le titre et le contenu sont chiffrés ; restent lisibles par les agents du module l'existence du document, son auteur, ses dates, son partage et son statut | Fichiers `documents-cles/<id>.json` (hors journal, seuls fichiers modifiables du module), session : `creerCleDocument`, `cleDocument`, `chiffrerDocument`, `dechiffrerDocument`, `partagerCleDocument`, `effacerCleDocument` ; parties publiques attestées des clés `k-` (`attestation.js`) ; `DM.clesNecessaires`, `aDroitCle` |
| Partage | Droits : lire, modifier, gérer (partage, corbeille ; agent nommé seulement). Ajout d'un destinataire : il lit tout l'historique. Retrait : nouvelle génération de la clé pour la suite et accès retiré aux versions précédentes | `DOC_PARTAGE` ; `DM.partage`, `droitDe`, `retraitDe` |
| Versions | Enregistrement automatique (15 s après la dernière frappe, à la fermeture, Ctrl+S) ; chaque enregistrement est une version chiffrée ; historique, comparaison avec la version précédente (paragraphes ajoutés, retirés), retour à une version (nouvelle version) ; avertissement si un autre agent a enregistré pendant le travail (la sienne reste dans l'historique) | `DOC_VERSION` (`restauree`, `nom`) ; `DM.comparer` |
| Validation | Brouillon → à valider (demande avec message) → validé (par qui, quand, version en vigueur, date de révision, un an par défaut) ; modifié depuis la validation : la version validée reste en vigueur jusqu'à une nouvelle validation ; à réviser à la date prévue (alerte dans la liste) ; renvoi en brouillon avec message. Valideur : rôle avec l'accès « documents.valider » (cadre par défaut), le document doit lui être partagé | `DOC_STATUT`, `DOC_VALIDATION` ; accès `documents.utiliser`, `documents.valider` |
| Modèles | Par le cadre pour ses services, par l'administrateur pour l'établissement ; partagés en lecture ; « + Nouveau document » à partir d'un modèle (copie du contenu) | `DOC` avec `modele`, `services`, `depuis` |
| Rattachement | Patient, agent, salle ou bureau (ex. règlement d'utilisation d'une salle) ; section « Documents » dans la fiche patient, la fiche d'une salle et la fiche Équipe d'un agent, avec « + Document rattaché ». Rappel : aucune donnée clinique, même rattaché à un patient. Le rattachement est chiffré avec le document | `meta.rattaches` ; `U.documents.section` (`ui-patients.js`, `ui-salles.js`, `ui-equipe.js`) |
| Corbeille et effacement | Corbeille de 30 jours (restaurer, effacer définitivement), puis effacement automatique à la connexion d'un agent du module : la clé du document est détruite, ses versions restent dans le journal mais deviennent illisibles. Le fichier de clés détruit laisse une marque `.efface` : le miroir le supprime des deux côtés et ne le recopie jamais | `DOC_CORBEILLE`, `DOC_EFFACE` ; `store.js` : `ecrireClesDocument` (refus après effacement), `lireClesDocument`, `effacerClesDocument`, miroir, copie complète et restauration (`documents`) ; `ui.js` (`demarrerMinuteurs`) |
| Impression | Page du document (format, marges), en-tête et pied de page répétés, « Page n sur N » dans la marge du bas à la place de la zone qui porte `{page}` | `@page doc-texte` (règle CSSOM), `U.imprimer` |
| Démonstration | Règlement de la salle de réunion validé (date de révision, rattaché à la salle, avec tableau), procédure d'accueil à valider (modifiée par un IDE), modèle de compte rendu, document rattaché à un patient (privé), protocole à réviser, document d'un autre agent partagé avec l'agent connecté, ancienne note dans la corbeille | `demo.js` |
| Tests | Contenu, comparaison, droits et partage, circuit de validation, contrôles, clés par document (lecture par les seuls destinataires, ni le cadre ni l'administrateur sans partage, retrait = nouvelle génération, effacement), saisies du module | `tests/documents.test.js` ; parcours des écrans complété |

**Pour la fiche technique et le kit RGPD (responsable de la sécurité informatique, délégué à la protection des données)** : une clé par document (familles `k-`), fichiers de clés modifiables hors du journal en ajout seul ; effacement par destruction de la clé ; **limite** : les sauvegardes et copies faites avant l'effacement gardent la clé jusqu'à leur propre expiration (durée de conservation des sauvegardes à indiquer) ; base légale et durée de conservation des documents d'organisation (nouveau traitement à inscrire au registre) ; rappel « aucune donnée clinique ».

**Points à valider par le porteur** : tranchés le 12 novembre 2026 (version 0.34.1), sauf l'inscription au registre des traitements (plus tard).

## Version 0.33.0 (branche `rangement-jour`, 12 novembre 2026) : rangement des saisies par jour

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Rangement par jour | Fait avant le module Documents (beaucoup de saisies) ; bascule automatique dès cette version (tous les postes sont mis à jour en même temps : un poste resté sur une version antérieure ne lirait plus les nouvelles saisies) | `evenements/AAAA/MM/JJ/<saisie>.enc` (jour UTC de l'horodatage) ; les saisies déjà écrites restent dans `evenements/AAAA/MM/` (jamais déplacées) ; lecture des deux rangements (`store.js` : `ecrireEvenement`, `lireNouveaux`, `nomsEvenements`, `cheminSur`, quarantaine `quarantaine/AAAA/MM/JJ/`, réparation, restauration) ; `cheminEvenement(nom, ancien)` |
| Lecture rapide | Toutes les 5 secondes : dossiers du jour d'avant-hier à aujourd'hui (et fichiers du mois de l'ancien rangement) ; le reste à la lecture complète (connexion, puis toutes les 10 minutes) | `lireNouveaux({ recents })` ; instantanés mensuels inchangés (mois clos, tous rangements) |
| Sauvegarde, secours | Copie complète, dossier de secours, déplacement et script robocopy (`/E`) : parcours récursif, sans changement | — |
| Correction | La ligne de l'heure actuelle de l'agenda ne bloque plus le clic sur un événement | `.ag-maintenant` (`app.css`) |
| Notice de mise à jour | **À écrire dans le kit** : mettre à jour tous les postes en même temps (fermer Tessera partout, déposer la nouvelle version, rouvrir) | `kit/` |

## Version 0.32.0 (branche `droit-acces`, 12 novembre 2026) : lot E, droit d'accès des patients ; données réservées au pôle

| Sujet | Décisions et demandes du porteur (11 et 12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| « Information d'un tiers » | Case cochée par l'auteur : message de la messagerie, note d'une donnée ajoutée (à l'ajout ou après coup, par son auteur ou le cadre), professionnel ou structure de la prise en charge (bouton « Tiers »), donnée ajoutée entière (réglage existant) ; badge « tiers » ; exclue par défaut du droit d'accès | `tiers` des saisies `MESSAGE`, `PRISE_EN_CHARGE`, opérations `ajout` et `tiers` des notes (`champs.js`, `VALEUR` et `COMPLEMENT`) ; `SIC.intervenants.pourExport` (3e colonne) |
| Vérification avant l'export | L'export du droit d'accès liste d'abord chaque élément, retenu ou écarté (information d'un tiers, donnée clinique, échange interne de la messagerie), que l'agent vérifie, coche ou décoche avant de produire le fichier ; vérification inscrite au journal (nombres, libellés et motifs des éléments écartés, choix modifiés, jamais le contenu) ; export aussi depuis la fiche du patient ; mention dans le fichier quand des éléments sont écartés | `U.qualite.elementsPatient`, `exporterPatient` (`ui-qualite.js`) ; trace `EXPORT_PATIENT` avec `verification` ; messages rattachés à la fiche (`MS.messagesDe`), écartés par défaut |
| Données réservées au pôle du patient | Demande du porteur du 12 novembre 2026 (informations très sensibles) : option d'une donnée ajoutée du patient ; une clé par pôle (un service sans pôle forme son propre périmètre), remise aux seuls agents affectés à un service du pôle avec les rôles cochés (jamais par un rôle « tous services ») ; valeur rangée dans le journal du pôle du séjour en cours ; ne change plus une fois la donnée enregistrée | `perimetre: 'pole'` (`champs.js` : `perimetreDe`, `perimetres`, `servicesDuPerimetre`, `clesDe`, `lireCle`) ; clés `d-<donnée>.<pôle>` ou `d-<donnée>.sv-<service>` (session : `aDroitPour`, `journalPour`) ; Vue d'ensemble et instantanés : une part par pôle (`journalLigne`) |
| Démonstration | Note et prise en charge « tiers » d'un patient, message « tiers » ; donnée « Information très sensible (pôle) » avec une note fictive | `demo.js` |

## Version 0.31.0 (branche `acces-particuliers`, 12 novembre 2026) : lot D, accès particuliers

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Rôle « Intervenant extérieur » | Bénévole ou associatif, enseignant, libéral, étudiant ou stagiaire, autre ; aucun module par défaut sauf l'agenda en consultation, limité par l'écran aux activités où il est désigné, inscrit, invité ou auteur (ni tâches, ni absences, ni alertes, ni page « Aujourd'hui », ni fenêtre Patients) ; patients en initiales (décision : initiales) ; sans journal ; n'entre dans un module que par un accès coché ; accès réglables dans « Rôles et accès » | `INTERVENANT` (model.js : rôles fournis, rôles de service) ; `ACCES_SEULS` (droits.js : accès par défaut, appartenance) ; `DROITS.INTERVENANT = []` (Agenda) ; `A.limiteAuxSiens` ; filtre dans `ui-agenda.js`, `ui.js` (fenêtres, onglets, module affiché) |
| Comptes des intervenants | Décision : créés par le cadre pour ses services (l'administrateur pour tous) ; compte daté, un an au plus, prolongeable ; prolongation et fin demandées par le cadre. La paire de clés et l'emballage par le mot de passe provisoire sont préparés sur le poste du cadre (jamais le mot de passe) ; le compte est créé par la session d'un administrateur (seule à signer le coffre), aussitôt s'il est connecté, sinon à sa prochaine connexion | Réglage commun `comptesDemandes` { demandes [{ id, action (creer, modifier), etat (attente, faite, annulee, refusee), login, nom, type, services, finValidite, actif, publique, emb, par, le, traiteLe, message }] } ; `session.demanderCompteIntervenant`, `demanderModificationIntervenant`, `traiterDemandesComptes` (connexion de l'administrateur) ; `compte.intervenant.type` ; *Administration → Équipe* (cadre) et *Équipe → Intervenants extérieurs* (administrateur) ; exclu de l'export des réglages |
| Charte de confidentialité | Décision : texte réglable par l'administrateur, présenté à la première connexion (et à chaque nouvelle version), acceptation datée inscrite au journal | Réglage commun `charteIntervenants` { texte, version } ; préférence de l'agent `charte` ; trace `COMPTE` action `CHARTE` |
| Prêt de droits pendant une absence | Décision : prêté par l'agent lui-même (ses rôles, ses services), par le cadre ou le cadre supérieur (agents de ses services), par l'administrateur (tout rôle, y compris un rôle créé pour un seul accès) ; jamais l'administration, jamais à un intervenant ; six mois au plus ; fin automatique ; mettre fin plus tôt ; bandeau « Vous remplacez… » ; à son retour, l'absent voit « Pendant votre absence… » avec le nombre de saisies faites pour son compte ; messages personnels non prêtés | Réglage commun `delegations` { prets [{ id, de, a, debut, fin, roles, services, motif, par, le, annule }] } contrôlé par `DL.controler` ; `delegations.js` ; `ui-delegations.js` (*Équipe → Prêts de droits*, *Administration → Équipe*) ; exclu de l'export des réglages |
| Clés et journal du prêt | Un droit = une clé : les rôles prêtés comptent pour la remise des clés (`comptesPourClesAvec`), remises par la session de l'administrateur (à sa connexion ou après un réglage) et retirées à la fin (nouvelle génération). Saisie permise grâce au prêt : « pour le compte de » | `evt.pour` (identifiant de l'absent), affiché dans le journal ; `session.compteEffectif` avec les prêts en cours ; la connexion de l'administrateur applique désormais les droits (prêts commencés ou finis) |
| Limite connue | Un rôle vaut pour tous les services du compte : un rôle prêté pour un service vaut aussi dans les autres services du délégataire (avertissement à la saisie du prêt) | Rôles par service : prévus dans le modèle, écran plus tard |
| Démonstration | Prêt reçu en cours, prêt donné à venir, prêt terminé pendant l'absence ; charte fictive | `demo.js` |

## Version 0.30.2 (branche `transmissions-3`, 12 novembre 2026) : tableau de transmissions, psychiatre, suivi social, protection

| Sujet | Demandes du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| « Psychiatre » ou « Médecin » selon le service | Le libellé des médecins de 1re et 2e ligne suit le réglage de la fiche patient de chaque service (service de psychiatrie : « Psychiatre de 1re ligne », sinon « Médecin… », libellés propres possibles) : dans le tableau de transmissions ligne par ligne, et dans les titres des autres vues quand tous les services affichés ont le même libellé | Réglage existant `fichePatient.services` (*Administration → Établissement et services*) ; `optionsFiche` lu par `module-vue.js` et `ui-transmissions.js` ; modèle proposé sans libellé fixe pour les médecins |
| Suivi par l'assistant(e) social(e) | Oui ou non seulement, sans le nom (non renseigné : « Non ») | Donnée `suiviASOuiNon` du catalogue, modifiable sur place (même saisie que le suivi social) |
| Mesure de protection | Oui (avec sa nature) ou non | Donnée `protectionOuiNon`, modifiable sur place (saisie `PATIENT`, champ `protection`) ; démonstration : curatelle renforcée d'un patient de l'Unité 1 |

## Version 0.30.1 (branche `transmissions-2`, 12 novembre 2026) : tableau de transmissions, suite

| Sujet | Demandes du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Modification sur place | Les consignes (et toute donnée que l'agent a le droit de modifier : mode, médecins, entretien, contrat…) se modifient d'un clic dans le tableau, avec les règles de la Vue d'ensemble ; une donnée vide modifiable reste visible, estompée, à l'écran seulement | `U.vueEnsemble.editer`, `modifiable` repris de la Vue d'ensemble ; saisies habituelles du module de la donnée |
| Fiche du patient | Le nom du patient ouvre sa fiche par-dessus le tableau, sans quitter la Vue d'ensemble | `U.fichePatient.modale` |
| Format des dates | Choisi pour chaque date du tableau : celui de la donnée, 03/10/2026, 03/10/26, 03/10, jours écoulés (« 40 j », « J60 » pour l'entrée), 03/10 (40 j), 3 oct. 2026 ; modèle proposé : entrée en « 13/09 (J60) » | `format` de chaque donnée ; `T.FORMATS_DATE`, `T.formaterDate` |

## Version 0.30.0 (branche `transmissions`, 12 novembre 2026) : tableau de transmissions

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Tableau de transmissions | Tableau à imprimer pour les transmissions orales : un nouveau type de vue de la Vue d'ensemble, un onglet par tableau ; tableau proposé « Transmissions » (établissement) ; « + Tableau » pour le cadre | `transmissions.js` (`SIC.transmissions`), `ui-transmissions.js` ; vue `type: 'transmissions'` avec `transmissions` (mise en page) dans le réglage `vuesEnsemble` ; colonnes de la vue déduites des données citées (droits de lecture inchangés) |
| Cases et données | Une case réunit une ou plusieurs données, chacune avec sa taille, gras, italique, souligné, majuscules, à la ligne, libellé (court, modifiable) ; titres modifiables ; case vide pour les notes ; cases ajoutées ; largeur à la souris. Modèle proposé : chambre, patient, entrée, mode, médecins de 1re et 2e ligne, psychologue, référents, contrat et entretien (couleurs des dates trop anciennes : réglages des données) ; consignes ; prochains événements ; notes | `cases` [{ id, titre, largeur, notes, elements [{ code, taille, gras, italique, souligne, majuscules, ligne, etiquette, libelle }] }] |
| Consignes | Données ajoutées par le cadre (ex. choix multiple « Repas en chambre, Temps en chambre de 17 h à 18 h… », précisions en texte), cochées par les IDE dans la fiche | Mécanisme des données ajoutées, sans nouvelle saisie ; démonstration : `consignes`, `consignes-precisions` |
| Prochains événements | Événements de l'Agenda du patient, sur un horizon réglable (3 jours par défaut) ; nouvelle donnée « Prochains événements » disponible aussi dans les autres vues | `SIC.agenda.evenementsPatients` ; colonne `evenements` du catalogue (lue par qui détient la clé de l'Agenda) ; `evenementsJours` |
| Lignes | Hauteur commune (mm) ou selon le contenu ; ligne de titre réglée à part ; texte réduit pour tenir dans la case | `police`, `hauteurLigne`, `hauteurTitre`, `ajuster` |
| Impression | Décisions du porteur : 4 faces par défaut (deux feuilles recto verso), portrait par défaut ; marges étroites (6 mm) ; tableau réduit pour tenir sur le nombre de faces ; ligne de titre, en-tête et pied de page répétés sur chaque page ; numéro de page « page X sur Y » ; poste et jour choisis à l'impression | `impression` { faces, orientation, numero, taches, entete, pied } ; `T.echelle`, `T.paginer` ; pages nommées `tr-portrait`, `tr-paysage` (avec ou sans numéro) dans `app.css` |
| En-tête et pied de page | Modifiables, trois zones chacun, champs à insérer : date, heure, service, poste, imprimé par, établissement, titre | `T.remplir` |
| Tâches du poste | Décision du porteur : tâches de l'Agenda du service sur le poste choisi (matin, après-midi, nuit jusqu'au lendemain ; tâches sans heure le jour), avec cases à cocher, à la suite du tableau ou sur une page à part | `T.tachesDuPoste`, `T.posteDe` ; postes : périodes du service (`periodes`, `periodesService`) |
| Modèle et copie | Décision du porteur : le cadre règle le modèle du service ; chaque agent peut en faire une copie personnelle (« Faire ma copie », « Reprendre le modèle ») ; un agent qui ne règle pas le modèle et modifie la mise en page crée sa copie | Préférence de l'agent `transmissionsPerso` { <vue> : mise en page } |
| Démonstration | « Transmissions Unité 1 » (modèle du cadre), consignes de trois patients, événements de l'Agenda | `demo.js` |

## Version 0.29.1 (branche `plan-chambres`, 12 novembre 2026) : plan du service

| Sujet | Décisions du porteur (11 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Plan du service | Représentation graphique des chambres, lits, CSI et autres pièces, avec le nom des patients (identité selon le rôle : initiales pour l'administrateur de garde) ; clic sur un patient : sa fiche. Onglet « Plan du service » des fenêtres Patients, Vue d'ensemble et Isolement et contention | `SIC.chambres.plan`, `disposer` ; `U.chambres.vuePlan` ; onglets `plan` (module Patients, Isocont ; Vue d'ensemble dans `ui-vue.js`) |
| Disposition réglée par le cadre | Glisser-déposer, ou flèches pour se passer de la souris ; largeur, hauteur, couleur, nombre de colonnes ; pièces non placées rangées à la suite | « Modifier le plan » (cadre de ses services, administrateur) ; `x`, `y`, `w`, `h`, `couleur` des pièces et `colonnes` dans le réglage commun `chambres` (même contrôle que la liste) |
| Isolement et contention sur le plan | Patient en mesure : dans la CSI, et toujours visible, estompé, dans sa chambre hôtelière gardée. Mesures lues dans Isocont seulement par qui en détient la clé (sinon le plan le signale) | Fourniture `isocont.enCours` (lecture à la volée) ; mesure en soins somatiques non comptée |
| CSI en chambre ouverte, pièces utilisées | CSI hôtelière (surcapacité) : séjour sur le lit de la CSI. Placement temporaire, chambre gardée : CSI en chambre ouverte (en fin de mesure, en attendant de regagner sa chambre), pièce utilisée par les patients (espace d'apaisement…) ; bouton « + » de la pièce, retour par « ↩ » | Champ `placement` { piece } de la saisie `SEJOUR` (null : retour), gardé dans l'historique des lits (`mouvements` avec `piece`, `retour`) ; droit de la saisie `SEJOUR` |
| Points à régler | Deux patients sur un lit ; mesure dans une CSI occupée en chambre ouverte ; plusieurs mesures dans une même CSI ; mesure dans un lieu absent de la liste (« Hors du plan »). À la saisie d'une mesure : avertissement si la CSI est occupée en chambre ouverte ou par une autre mesure | `plan().alertes`, `horsPlan` ; `SIC.chambres.csiOccupee` ; contrôle du lieu dans la saisie d'une mesure (`ui-isocont.js`) |
| Démonstration | Patients en mesure dans les CSI de l'Unité 1, chambres gardées ; patient dans l'espace d'apaisement ; CSI de l'Unité 2 en chambre ouverte alors qu'une mesure y est en cours (point à régler) | `demo.js` |

## Version 0.29.0 (branche `chambres`, 12 novembre 2026) : chambres et lits

| Sujet | Décisions du porteur (11 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Liste des chambres par service | Chambres (simples, doubles…) et lits distincts (ex. chambre 417, lits 417 P et 417 F) ; CSI identifiées dans la liste (remplacent les lieux d'isolement réglés jusqu'ici, repris sans perte tant que la liste n'existe pas) ; autres pièces (bureau, espace d'apaisement…), certaines utilisées par les patients ; réglée par le cadre pour ses services, par l'administrateur pour tous | `chambres.js` (`SIC.chambres`), `ui-chambres.js` ; réglage commun `chambres` { <service> : { pieces } } contrôlé par `reglages.cadre.chambres` du module Patients ; onglet *Administration → Patients → Chambres et lits* ; groupe `chambres` de l'export des réglages ; `SIC.chambres.lieuxCSI` remplace la lecture directe de `lieuxCSI` (Isocont, parcours) |
| Un patient par lit | Choix du lit dans une liste (occupation affichée) ; lit occupé : avertissement et proposition de déplacer l'autre patient, en cascade, ou de le laisser (deux patients : à régler) ; « Annuler tout » n'enregistre rien | `U.chambres.selecteurLit`, `cascade`, `enregistrerSejour` ; saisies `SEJOUR` des patients déplacés écrites avant celle du patient ; contrôle dans l'interface seulement (échanges et cascades possibles) |
| Historique des lits | Gardé : lits successifs dans la fiche du séjour | `sejour.mouvements` [{ du, chambre, lit, par }] tenu par le réducteur de `SEJOUR` |
| Import de la liste des patients présents | Rattacher les lits de l'export aux lits existants : reconnaissance automatique (« 417P », « 417-F », chambre seule), sinon correspondance choisie à l'import, mémorisée dans le modèle | `import-patients.js` (`options.config`, `modele.lits`, `litInconnu`) ; section « Lits de l'export à rattacher aux lits du service » de `ui-import-patients.js` |
| Démonstration | Unité 1 : chambres doubles et simples, deux CSI, poste de soins, espace d'apaisement et salle à manger (utilisés par les patients), bureau médical ; Unité 2 : chambres, CSI, office ; changement de lit d'un patient (historique) | `demo.js` ; permissions de démonstration gardées dans la semaine affichée |
| Prévu (étape 4, 0.29.1) | Plan graphique du service, noms des patients, pièces utilisées, CSI (patient en mesure, chambre ouverte, surcapacité) | Coordonnées x, y, w, h, couleur déjà portées par chaque pièce |

## Version 0.28.1 (rôle et fiche « Médecin » ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Rôle | Vrai rôle pour les médecins, par service | Rôle fourni `MEDECIN` (rôle de service), journal fermé par défaut ; cumulable avec les rôles de médecin chef |
| Droits par défaut (réglables) | Réserver des salles, échanger des messages, recevoir des alertes ; lecture des modules ; ses propres présences | Salles et bureaux : réserver, demander, relevé ; Messagerie : comme les IDE (sans sondage) ; Agenda : s'inscrire, valider les permissions, envoyer et recevoir les alertes ; lecture (accès « consulter ») des autres modules ; Suivi médical : le médecin relié à son compte saisit **ses propres** présences, absences et gardes (`permisPourSoi` : jamais celles d'un autre médecin) ; bouton « + Ma présence, absence, garde », médecin imposé dans le formulaire |
| Fiche | La fiche de la liste commune devient la fiche Équipe du compte relié | Lien existant (liste des médecins : « Compte ») ; fiche de contact : fonction du médecin, numéro personnel pour ses lecteurs (cadre, médecin chef de service) |

Retour sur sa dernière position : désormais retenu **par agent** (deux agents du même poste ne retrouvent pas la position de l'autre). Tests : `tests/suivi.test.js`, `tests/roles.test.js` ; parcours (compte de médecin relié : salles, messages, alertes, ses présences). À documenter : guide d'administration (rôle Médecin, relier un médecin à un compte), architecture, `CLAUDE.md` (rôles, § 7 : droits par défaut du médecin à valider).

## Version 0.28.0 (Vue d'ensemble : fiche du patient ; données ajoutées dans l'Équipe ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Vue d'ensemble | Un clic sur un patient ouvre sa fiche | Colonne « Patient » (non modifiable sur place) : bouton qui ouvre la fiche Patients avec ses séjours, sans quitter la vue |
| Données ajoutées des agents | Ajouter des champs et préciser leur accès dans les fiches agents | Mécanisme existant (accès par rôle en lecture et en écriture, clé propre `d-<donnée>`) affiché dans la fenêtre Équipe : fiche de contact (lecture), « Modifier » du cadre (écriture), bouton « Gérer les données ajoutées… » de l'annuaire |
| L'agent lui-même | Nouvel accès : lecture, ou lecture et écriture de sa propre valeur | Réglage `soi` de la donnée (`''`, `lecture`, `ecriture` ; agents seulement) ; saisie `VALEUR_SOI` du module Équipe : enveloppe pour la clé propre de la donnée et la clé de liste de l'agent (l'agent écrit sans détenir la clé propre ; ses lecteurs la relisent) ; « Ma fiche » : rubrique « Autres informations » ; contrôle : l'agent n'écrit que si la donnée est ouverte en écriture, les autres seulement avec un rôle qui la modifie ; parties publiques attestées aussi pour les clés `d-` |

Limite : une valeur saisie par l'agent lui-même est lue dans la fenêtre Équipe ; les colonnes de la Vue d'ensemble montrent la dernière valeur saisie par un rôle qui détient la clé de la donnée. Démonstration : taille de tenue (ouverte en écriture), AFGSU (ouverte en lecture). Tests : `tests/equipe.test.js` ; parcours complété. À documenter : guide du cadre (données ajoutées des agents), fiche technique (`VALEUR_SOI`), kit RGPD (données du personnel saisies par l'agent).

## Version 0.27.3 (lot C, étape 4 : médecins chefs, administrateur de garde, directeur des soins ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Médecin chef de service, médecin chef de pôle | Lecture des tableaux de bord, registres, statistiques, Vue d'ensemble et Suivi médical de leur service ou pôle ; numéro personnel des médecins | Rôles fournis `MEDECIN_CHEF_SERVICE`, `MEDECIN_CHEF_POLE` (rôles de service : services du pôle cochés d'un clic) ; aucune saisie par défaut dans les modules (accès « consulter » seulement), journal fermé ; Équipe : numéro personnel des médecins (lecture par les clés `e-m.<service>`, saisie). **Reste** : réglages du Suivi médical, aujourd'hui réservés à l'administrateur (le cadre ne les a pas non plus) : à ouvrir au cadre et aux médecins chefs dans une prochaine version |
| Administrateur de garde | Rôle de l'établissement, sans droit technique ; lecture ; identité des patients en initiales | Rôle fourni `ADMIN_GARDE` : tous les services, aucune saisie, journal fermé, **identité réduite** (initiales, sans IPP ni date de naissance, année seulement) appliquée aux états d'affichage de la session (`patientReduit`, `identiteReduite`) : le journal n'est pas touché ; réglage « Identité des patients » par rôle dans *Rôles et accès* ; un compte qui a aussi un rôle à identité complète voit l'identité complète. Destinataire des informations « sans délai » : à désigner dans les alertes de l'établissement (Isocont) |
| Directeur des soins | Lecture de tous les services, sans saisie, identité complète | Rôle fourni `DIRECTEUR_SOINS` : tous les services, aucune saisie, journal fermé |
| Réglages | Accès par défaut, réglables dans « Rôles et accès » | « Rétablir les droits par défaut » rétablit aussi les services et l'identité du rôle fourni |

Tests : `tests/roles.test.js` ; parcours (compte d'administrateur de garde : initiales ; directeur des soins : identité complète, tous les services). À documenter : guide d'administration, architecture (rôles fournis, identité réduite), kit RGPD (minimisation pour l'administrateur de garde), `CLAUDE.md` § 7 (nouveaux rôles à valider).

Points à valider : accès par défaut de chaque rôle ; identité en initiales pour l'administrateur de garde (suffisante pour joindre le service ?) ; limitation aux périodes de garde (planning des gardes, plus tard).

## Version 0.27.2 (lot C, étape 3 : pôles et cadre supérieur de santé ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Pôles | Notion de pôle (regroupement de services) dans les Réglages généraux | Réglage `poles` ([{ code, libelle, services }], journal du socle), saisi dans *Établissement et services* (code ; libellé ; services) ; un service dans un seul pôle, service inconnu refusé (`M.poles`, `M.poleDe`) ; sélecteur de service de l'en-tête rangé par pôle ; groupe d'export des réglages |
| Cadre supérieur de santé | Tout ce que fait le cadre, pour tous les services de son pôle ; comptes, coffre, activation des modules et sauvegardes restent à l'administrateur | Rôle fourni `CADRE_SUP` (rôle de service) ; un compte qui le porte porte aussi le rôle Cadre, ajouté d'office (`M.rolesComplets`, création et modification des comptes) : il a donc tous les droits du cadre sur ses services (réglages des modules, groupes, journaux, validations) ; accès par défaut = ceux du cadre dans chaque module (`droits.js`), réglables dans *Rôles et accès* ; fiche de compte : « Cocher les services d'un pôle… » |

Démonstration : pôle « santé mentale » (Unités 1 et 2). Tests : `tests/roles.test.js` ; parcours (sélecteur par pôle, rôle fourni, rôle Cadre ajouté d'office). À documenter : guide d'administration (pôles, cadre supérieur), architecture (rôle fourni, rôles complétés), `CLAUDE.md` (rôles).

Point à valider : un compte de cadre supérieur suit ses services tels que cochés (cocher le pôle d'un clic) ; s'il faut qu'il suive automatiquement les changements de son pôle, prévoir l'affectation du compte à un pôle.

## Version 0.27.1 (lot C, étape 2 : référents ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Domaines | Proposés par défaut, complétés ou masqués par le cadre (et l'administrateur pour l'établissement) | 12 domaines proposés (plaies et escarres, pharmacie, restriction des libertés, hygiène, douleur, identitovigilance, matériovigilance, hémovigilance, sécurité incendie, urgences vitales, éducation thérapeutique, droits des patients) ; saisie `DOMAINE_REFERENT` (domaine ajouté, masqué ou affiché), par service ou établissement (« * ») |
| Référents | Un ou plusieurs, avec ou sans compte, suppléant éventuel | Saisie `REFERENTS` (titulaires, suppléants, précision) ; choisis parmi les comptes et les membres des groupes d'agents ; accès « Tenir la liste des référents » (cadre de ses services ; établissement : administrateur) |
| Consultation | Onglet « Référents » de la fenêtre Équipe, repris dans les Informations du service ; numéro et « Écrire » | Onglet *Référents* (établissement puis service ; l'agent voit les domaines dont il est référent) ; rubrique « Référents » ajoutée d'office aux pages des Informations du service ; fiche de contact d'un clic, numéro professionnel à copier, « Écrire » ; fourniture `equipe.referents` |
| Droits | Aucun droit particulier pour l'instant | Mention seulement ; droits par domaine dans les évolutions futures |

Démonstration : référents de l'Unité 1 (dont un suppléant, un domaine ajouté, un domaine masqué) et de l'établissement. Tests : `tests/equipe.test.js` ; parcours complété. À documenter : guide utilisateur, guide du cadre, fiche technique.

## Version 0.27.0 (lot C, étape 1 : fiches des agents et contact d'un clic ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Module | Fenêtre « Équipe » : fiches des agents, référents (étape 2), annuaire ; reprend la fiche agent et ses données ajoutées | Nouveau module `equipe` (`module-equipe.js`, `ui-equipe.js`), journal `modules\equipe\`, clé remise à tous les rôles ; onglets *Annuaire*, *Ma fiche*, *Médecins* (droit) ; bouton « Données ajoutées » vers la fiche agent de 0.20.0 (cadre, administrateur) |
| Coordonnées | Téléphone et courriel professionnels et personnels ; l'agent remplit sa fiche, le cadre complète celles de ses services | Saisie `COORDONNEES` (agent lui-même : `permisPourSoi` ; cadre : accès « Compléter les fiches » ; administrateur) ; fonction facultative |
| Coordonnées personnelles | Visibles de l'agent, du cadre de ses services et de l'administrateur, clé propre ; accord de l'agent | Enveloppe chiffrée (`session.chiffrerEnveloppe` / `ouvrirEnveloppe`) pour les clés `e-p.<service>` des services de l'agent (remises au cadre du service) et sa clé de liste `t-a.<agent>` (relecture après un mot de passe oublié) ; l'administrateur l'ouvre par l'application ; accord donné ou retiré par l'agent seul (sans accord : plus lues) |
| Numéro personnel des médecins | Accessible au cadre et au chef de service (demande du porteur) | Saisie `COORDONNEES_MEDECIN`, enveloppe pour les clés `e-m.<service>` des services du médecin (cadre ; médecin chef de service quand le rôle existera, étape 4) ; l'administrateur ne l'ouvre pas par l'application (sauf s'il est aussi cadre) |
| Contact d'un clic | Clic sur un nom : petite fiche (numéro à copier, « Écrire ») | `U.equipe.contact`, `U.equipe.lien` ; branchés : annuaire, Informations du service (contact relié à un compte), recherche générale (agents : « Coordonnées ») ; à brancher au fil des modifications (agenda, salles, messagerie, Vue d'ensemble) |
| Parties publiques attestées | — | `attestation.js` : parties publiques signées aussi pour les clés `e-` et `t-a.` (écrire pour ces clés sans les détenir) |

Démonstration : coordonnées professionnelles d'agents fictifs, coordonnées personnelles de l'agent B (accord) et de l'agent connecté, numéro personnel d'un médecin. Tests : `tests/equipe.test.js`. Parcours complété. À documenter : architecture (module, familles de clés `e-p.`, `e-m.`), fiche technique, kit RGPD (**données du personnel** : coordonnées personnelles avec accord ; numéro personnel des médecins : base légale et information des médecins, avis du délégué à la protection des données), guide utilisateur.

Points à valider : information des agents et des médecins ; accord des médecins pour leur numéro personnel (aujourd'hui saisi par le cadre sans accord recueilli dans Tessera).

## Version 0.26.5 (Mes tâches : clé de liste tenue par le trousseau ; décision du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Perte de la liste après un mot de passe oublié | Inacceptable ; **option 1** retenue : clé de liste tenue par le trousseau | Une clé par agent, `t-a.<compte>`, créée avec les clés des modules (connexion d'un administrateur, création de comptes) et remise à l'agent seul (l'administrateur détient les clés maîtresses, comme pour toutes les clés). Elle survit à la réinitialisation du mot de passe et à « Tout renouveler » (générations du trousseau). Format « t2: » ; l'application n'ouvre la liste que pour son agent (même garantie que les messages chiffrés, 0.24.0) |
| Reprise des tâches existantes | Sans perte | L'ancien format (0.26.3, clé dérivée de la clé personnelle) reste lu ; à la première ouverture, chaque tâche est réenregistrée au nouveau format |

Tests : `tests/mes-taches.test.js` (remise à l'agent seul, réinitialisation du mot de passe, « Tout renouveler », ancien format). À documenter : fiche technique (famille de clés `t-a.`, garantie applicative vis-à-vis de l'administrateur), kit RGPD (même mention que la messagerie chiffrée), guide utilisateur. La ligne « une clé personnelle renouvelée rend les anciennes tâches illisibles » de la version 0.26.3 est caduque.

## Version 0.26.4 (lot A, étape 5 : ergonomie ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Page « Aujourd'hui » | Écran à la connexion : Mon agenda du jour, Mes tâches, informations non traitées, salles réservées | `app/js/ui-aujourdhui.js` : fenêtre en tête de la barre des modules, ouverte à chaque connexion ; blocs « Mon agenda » (cartes et tâches du jour, absence, alertes), « Mes tâches » (aujourd'hui et en retard), « Ce qui vous attend » (informations des modules, messages), « Mes salles aujourd'hui » ; chaque bloc mène à son module (`U.monJour`, `U.mesTaches.demandes`) |
| Recherche générale | Champ pour trouver un patient, un événement, une salle, un message, un agent, limitée aux modules accessibles | Bouton « Rechercher » de l'en-tête et Ctrl + K : éléments des modules (ceux qu'on peut rattacher à un message : clé du module et services de l'agent), messages reçus et envoyés, agents (« Écrire »), contacts des Informations du service ; tous les mots, sans accents ; 40 résultats affichés (`U.messagerie.elements`, `U.messagerie.chercher`) |
| Retour sur sa dernière position | Chaque fenêtre rouvre l'onglet, le service et la date | Onglet et service de chaque fenêtre retenus sur le poste (`sic-positions`) ; la date affichée reste celle laissée pendant la session (au rechargement, les plannings repartent d'aujourd'hui) |
| « Annuler » | Quelques secondes dans le message de confirmation ; saisie d'annulation, comme aujourd'hui | Bouton « Annuler » 8 secondes après **une seule** saisie de l'agent ; nouvelle règle du socle : l'auteur annule sa propre saisie dans les **deux minutes** (`immediate: true`, motif « Annulée par son auteur juste après la saisie ») ; jamais pour un réglage, un lot, un compte, une annulation (`session.annulableParAuteur`) |
| Raccourcis clavier | (0.26.0) | Ajout de Ctrl + K |
| Formulaires plus courts | Champs rares sous « Plus d'options » ; derniers choix retenus | Aides `U.plusOptions` et `U.dernierChoix` (retenu sur le poste, par agent) ; appliquées : réservation d'une salle (répétition repliée, salle habituelle par service), Mes tâches (note et élément repliés, dernier rappel), demande de travaux (dernier service) ; à étendre aux autres formulaires au fil des modifications |

Tests : `tests/mes-taches.test.js` (annulation immédiate) ; parcours des écrans complété. À documenter : guide utilisateur (Aujourd'hui, recherche, Annuler, Plus d'options), guide IDE / AS (captures : barre des modules avec « Aujourd'hui »), fiche technique (règle d'annulation par l'auteur), `docs/architecture.md` (règle du socle).

Point à valider : délai de deux minutes de l'annulation par l'auteur.

## Version 0.26.3 (lot A, étape 4 : Mes tâches ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Place | Onglet « Mes tâches » à côté de Mon agenda | Onglet `mes-taches` de la fenêtre Agenda du service (`ui-mes-taches.js`) |
| Rubriques | Mes tâches (titre, échéance, rappel, note, élément rattaché) ; ce que les modules me demandent (à cocher dans leur module) ; faites, gardées un mois à l'écran | Tâches à faire triées par échéance (retard signalé) ; informations de tous les modules dont l'agent a la clé, avec « Ouvrir », et messages qui attendent ; faites des 30 derniers jours (bouton « Toutes ») |
| Confidentialité | Chiffrée par la clé personnelle : personne d'autre ne la lit, administrateur compris | Saisie `TACHE_PERSO` du module Agenda (permise à chacun pour lui-même, `permisPourSoi` ; contrôle : une tâche n'appartient qu'à son agent) ; contenu chiffré par une clé dérivée de la partie privée de la clé personnelle (`C.cleUsagePersonnel`, HKDF-SHA-256 ; `session.chiffrerPersonnel` / `dechiffrerPersonnel`) ; le journal ne garde qu'une saisie opaque. (remplacé en 0.26.5 par la clé de liste du trousseau : plus aucune perte après un mot de passe oublié) |
| « + Ma liste » | Depuis n'importe quel élément des autres modules, à côté de « Envoyer par message » | Événement de l'agenda, demande de travaux, fiche patient, réservation de véhicule (`U.mesTaches.boutonModale`) ; rattachement aussi depuis le formulaire (choix d'un élément, comme la messagerie) |
| Confier une tâche | Par la messagerie, sans liste partagée | Rappelé dans le formulaire |
| Rappels | Onglet Informations et pastille | Rappel le jour de l'échéance, la veille, 2 jours ou une semaine avant : pastille de l'Agenda ; onglet Informations de la messagerie si les informations de l'Agenda y sont activées (réglage existant) |

Rôle sans accès à l'Agenda (ex. rôle créé sans accès) : pas de Mes tâches. Démonstration : quatre tâches de l'agent connecté (échéance proche avec rappel, tâche en retard rattachée à une demande de travaux, tâche sans date, tâche faite). Tests : `tests/mes-taches.test.js` ; parcours complété. À documenter : guide utilisateur, fiche technique (dérivation de la clé personnelle d'usage, saisie opaque), kit RGPD (liste personnelle de l'agent, contenu lisible par lui seul), architecture.

## Version 0.26.2 (lot A, étape 3 : Informations du service ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Module | Fenêtre « Informations du service », ouverte à tous les agents du service, tenue par le cadre | Nouveau module `infos` (`module-infos.js`, `ui-infos.js`) : journal `modules\infos\`, clé propre remise à tous les rôles (appartenance par rôle) ; saisie `INFO_RUBRIQUE` (création, modification, ordre, masquage, retrait) ; accès « Tenir la page de ses services » (cadre par défaut) ; icône |
| Rubriques | Ajoutées, masquées, rangées par le cadre ; par défaut : coordonnées, horaires, organisation, consignes, numéros utiles | Rubriques proposées à l'ajout (liste « + Rubrique proposée… »), rubrique libre, monter / descendre, masquer (visible du seul gestionnaire), retirer (reste au journal) |
| Contenu | Texte, contacts (nom, numéro, « écrire un message »), pièces jointes (PDF) si activées ; clic sur un numéro : copie | Texte (retours à la ligne gardés, 6 000 caractères) ; contacts (nom, fonction, numéro, courriel, compte de l'agent relié : bouton « Écrire ») ; pièces jointes chiffrées par la clé du module (réglage `config.infos.piecesJointes`, **désactivé par défaut**, taille maximale 5 Mo par défaut, réglables par l'administrateur) ; onglet *Contacts* (annuaire de l'établissement et du service, triable et filtrable) ; fourniture `infos.contacts` |
| Page de l'établissement | Tenue par l'administrateur, au-dessus de celle du service | Service « * » ; affichée aux agents seulement si elle a des rubriques |
| Livret d'accueil | Simple rubrique, plus tard | Rubrique « Livret d'accueil des nouveaux agents » masquée dans la démonstration |

Démonstration : numéros utiles de l'établissement, page de l'Unité 1 (coordonnées avec contact relié au compte connecté, horaires, consignes, livret masqué), Unité 2 vide. Tests : `tests/infos.test.js` ; parcours des écrans complété. À documenter : architecture (nouveau module, contrat), fiche technique (journal, clé, pièces jointes), kit RGPD (coordonnées professionnelles d'agents dans les contacts ; aucune donnée de patient), guide utilisateur, `CLAUDE.md` § 1 (liste des modules).

## Version 0.26.1 (lot A, étape 2 : page d'accueil de l'administration ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Page d'accueil | Premier onglet de la fenêtre Administration : carte par module (icône, nom, état, services, saisies, alertes) | `app/js/ui-accueil-admin.js` (onglet `admin-accueil`, administrateur) ; Patients présenté comme module de référence (sans activation propre) ; nombre de saisies lu dans le journal du module (annulées exclues), informations en attente = pastille du module |
| Activation | Par service depuis la carte ; confirmation avant de désactiver un module qui a des données (« rien n'est effacé, le module est masqué ») ; un clic ouvre les réglages du module | « Services… » / « Activer… » : même réglage `modulesServices` que *Réglages généraux → Établissement et services* ; clés remises à l'activation comme avant ; « Réglages » et « Ouvrir » |
| État de la plateforme | Dernière sauvegarde, renouvellement des clés, comptes provisoires non activés | Copie de sauvegarde complète, copie du coffre sous scellé, intégrité du coffre (anomalies attestées), intégrité des données, comptes au mot de passe provisoire, comptes à échéance dans moins de 15 jours ; bouton « Voir » vers la rubrique |

Parcours des écrans complété. À documenter : guide d'administration (kit), fiche technique (nouveau fichier), guide utilisateur (fenêtre Administration).

## Version 0.26.0 (lot A, étape 1 : tableaux et affichage ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Tri des colonnes | Tous les tableaux sauf ceux qui ont un ordre voulu ; croissant, décroissant, ordre d'origine ; flèche, clavier ; tri retenu, écran par écran ; dans la Vue d'ensemble et la liste des patients, le tri de l'agent ne change pas le réglage commun | `app/js/tri.js` (`SIC.tri` : valeurs date, heure, nombre, texte ; vides à la fin ; préférence `tris` de l'agent, qui le suit d'un poste à l'autre) ; `ui.js` `activerTris` (après chaque affichage et pour les tableaux affichés après coup) ; écartés : grilles, documents officiels (registre, décomptes), tableaux qui ont leur propre tri (liste des patients), dialogues, classe `sans-tri` ; lignes de groupe gardées, tri à l'intérieur de chaque groupe |
| Export et impression | **Choix au moment de l'export ou de l'impression** (ordre affiché ou ordre d'origine) | Question posée seulement si un tableau de l'écran est trié : exports CSV qui contiennent la colonne triée (réordonnés, à l'intérieur des groupes de la Vue d'ensemble), impressions (`U.imprimer`, `U.imprimerPage`) |
| Filtre rapide | Au-dessus des longs tableaux | À partir de 12 lignes, sauf si l'écran a déjà sa recherche ; tous les mots, sans accents ni casse ; lignes de groupe masquées si vides ; nombre de lignes affichées |
| Taille d'affichage | Réglable par l'agent | Bouton « Aa » de l'en-tête : normale, grande, très grande (préférence `affichage`, gardée aussi sur le poste) ; impression à la taille habituelle |
| Hauteur des lignes des tableaux | Demande du porteur | Même fenêtre « Aa » : compactes, normales, aérées, très aérées |
| Raccourcis clavier | Accepté | Ctrl + Entrée : bouton principal du dialogue ; ← → : jour ou semaine précédente ou suivante des plannings (hors champ) ; Alt + 1 à 9 : fenêtres de la barre des modules ; Échap : fermer le dialogue ; « ? » : aide |

Tests : `tests/tri.test.js` ; parcours des écrans (tri, filtre, hauteur des lignes, aide des raccourcis). À documenter : guide utilisateur (tri, filtre, Aa, raccourcis), guide IDE / AS (captures inchangées sauf le bouton « Aa »), fiche technique (`tri.js`, préférences `tris` et `affichage`), `docs/evolutions-futures.md` (tri des colonnes réalisé).

## Version 0.25.2 (Salles et bureaux : occupations « occupé », réouverture après travaux ; décisions du porteur du 11 novembre 2026)

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Salle fermée pendant des travaux | Fermée **jusqu'à ce que le problème soit réglé, par défaut**, si la fermeture a été cochée | Inchangé : fermée jusqu'à la confirmation (ou la clôture) de la demande, rouverte si la demande est rouverte ; ajout d'une date « jusqu'au » facultative (`TRAVAUX.salleJusquau`, contrôlée ; badge « Salle indisponible jusqu'au … » ; champ `jusquau` de la fourniture `travaux.salles`) |
| Occupation d'un planning non accessible | Marquée « occupé » ; option de la console d'administration pour afficher le nom de la personne qui a réservé (**désactivée par défaut**) | Saisie `SALLE_REFLET` du module Salles (`{ module: agenda \| suivi \| travaux, du, au, occupations: [{ ref, salle, debut, fin, service, par, genre? }] }`) : relevé des occupations, **sans l'objet** (titre, patients, médecin jamais recopiés), d'hier à + 8 semaines, enregistré par un agent qui détient les deux clés et le droit, seulement s'il a changé (après une saisie dans l'Agenda, le Suivi médical, le planning des psychologues ou les Demandes de travaux, et à l'ouverture des plannings des salles, une fois par minute au plus) ; le relevé suivant remplace le précédent. Un agent sans la clé du module voit « Occupé » (pointillés gris), les conflits et les arbitrages s'appliquent. Réglage `config.salles[service].nomOccupe` (établissement ou service, réglable par le cadre). Droit : accès « Réserver » (`SALLE_REFLET` ajouté pour IDE, AS, secrétaires ; cadre) |

Le module Salles n'écrit que dans son propre journal (règle du socle respectée) : le relevé est une saisie du module Salles. Démonstration : relevés créés à l'ouverture des plannings. Tests : `tests/salles.test.js`, `tests/travaux.test.js` ; parcours des écrans (agent sans la clé du Suivi médical simulé). À documenter : architecture (§ 7 octies : relevé, réglage), fiche technique (nouvelle saisie, données recopiées : salle, horaires, auteur), kit RGPD (le relevé contient l'identifiant de l'auteur d'une réservation, lisible par les agents des salles ; nom affiché seulement si le réglage est activé), guide utilisateur (« Occupé », date de réouverture).

Point à valider : affichage du nom de l'auteur dans « Occupé » (désactivé par défaut) avec le délégué à la protection des données.

## Version 0.25.1 (Salles et bureaux : suite ; demandes du porteur du 11 novembre 2026)

| Sujet | Réalisation |
| --- | --- |
| Salle indisponible pendant des travaux | Demandes de travaux : lieu « Salle ou bureau… » (salles du service), case « Salle indisponible pendant les travaux » proposée par le réglage du service (**non proposée par défaut**) ; la salle est fermée dans Salles et bureaux, journée par journée, jusqu'à la fin des travaux (`TRAVAUX.salle`, `salleNom`, `salleIndisponible` ; `sallesIndisponibles` ; fourniture `travaux.salles`) |
| Mon agenda | Rubrique « Mes salles cette semaine » (réservations simples et demandes de l'agent, avec leur état) ; salle de chaque événement affichée sur sa carte et dans la grille, après arbitrage (`U.salles.miennes`, `U.salles.libelle`) |
| Événement déplacé après un arbitrage | Une demande acceptée n'occupe la salle par ses propres horaires que pour une réservation simple ; pour un événement ou une présence, l'occupation suit l'élément d'origine (l'ancien créneau n'est plus bloqué) |

Démonstration : demande de travaux sur le salon des patients (salle fermée), réservation de l'agent connecté. Tests : `tests/travaux.test.js` ; parcours des écrans complété. Reste : occupations d'un module dont l'agent n'a pas la clé, absentes de ses conflits.

## Version 0.25.0 (module Salles et bureaux, planning des psychologues ; décisions du porteur du 11 novembre 2026)

Maquette validée le 11 novembre 2026 (« Tessera Santé — maquette des salles et bureaux »). Détail des décisions : document de projet claude.ai `claude/module-salles-et-bureaux.md`.

| Sujet | Décision | Réalisation |
| --- | --- | --- |
| Module | Distinct (« Salles et bureaux »), sur le modèle des Véhicules, sans toucher au module Véhicules | `module-salles.js`, `ui-salles.js` ; journal `modules\salles\` ; saisies `SALLE`, `SALLE_PRET`, `SALLE_FERMETURE`, `SALLE_RESERVATION`, `SALLE_DEMANDE`, `SALLE_DECISION` |
| Salles | Salle d'un service (gérée par son cadre) ou commune (plusieurs services ou établissement, gérée par l'administrateur) : nom, type, places, équipement, accessibilité, en service, réservation soumise à validation (**désactivée par défaut**) | `sallesDuService`, `commune`, `gere` ; onglet *Salles du service* |
| Prêt et fermetures | Prêt à un autre service, ponctuel (période) ou répété (jours de la semaine) : seul l'emprunteur occupe la salle ; fermetures ponctuelles ou répétées (repas), journée entière ou heures | `acces`, `pretDuJour`, `couvre`, `repetition` |
| Lien avec les autres plannings | Lecture à la volée, sans écriture dans leur journal : événements de l'Agenda qui ont une salle (champ `salle` de `RDV` et des réglages d'une date), présences médicales (`PRESENCE.salle`, horaires des demi-journées réglés dans Salles), présences des psychologues et entretiens prévus ; chaque occupation a une référence « module|identifiant|jour » | fournitures `agenda.occupations`, `suivi.occupations`, `salles.salles`, `salles.attribution` ; `S.occupations` |
| Réserver | Depuis le planning : événement de l'agenda (formulaire de l'agenda, salle remplie, professionnels et patients comme dans l'agenda) ou réservation simple (répétable, dates d'une série vérifiées une à une) ; par quart d'heure ; depuis l'agenda, le Suivi médical et le planning des psychologues : liste « Salle » avec la disponibilité | `U.salles.selecteur`, `U.salles.verifier`, `U.salles.envoyer` ; `ui-agenda.js`, `ui-suivi.js`, `ui-psychologues.js` |
| Conflit et arbitrage | Salle libre : réservée tout de suite ; salle prise : demande en conflit avec motif ; arbitrage par le gestionnaire, **sans priorité automatique** ; décision : salle attribuée à la demande, occupations en conflit retirées ou déplacées dans une salle libre proposée ; refus : la demande reste sans salle ; auteurs informés (bandeau, onglet Informations de la messagerie) ; l'auteur peut retirer sa demande ; une occupation en attente ou refusée n'occupe pas la salle | `SALLE_DEMANDE` (conflits), `SALLE_DECISION` → `attributions` (rangées dans le module Salles, jamais dans le journal de l'autre module) ; `aArbitrer`, `avisPour`, `salleDe`, `demandeDe` ; onglet *À arbitrer* (droit `SALLE_DECISION`) |
| Droits | Réservent : IDE, AS, secrétaires, cadres ; le cadre gère et arbitre | accès `salles.consulter`, `salles.reserver`, `salles.gerer` |
| Affichage | Grille des salles d'un service pour une journée, semaine d'une salle, « Salles libres » pour un créneau, *Mes réservations* ; occupations qui se chevauchent côte à côte ; plage affichée 7 h – 21 h réglable par le cadre | réglage commun `salles` { '*', <service> } contrôlé par `controlerCadre` ; *Administration → Salles et bureaux* |
| Planning des psychologues | Repris des présences médicales : présences habituelles ou ponctuelles avec heures, absences avec remplaçant, jours modifiés ou retirés dans une série, salle occupée ; entretiens prévus seuls ou dans une présence (patient en initiales, dates et heures seulement) ; saisie par les psychologues eux-mêmes (rôle « Psychologue » à créer dans *Rôles et accès* avec l'accès du planning), la secrétaire et le cadre | `module-suivi.js` : `PRESENCE_PSY`, `ENTRETIEN_PREVU`, `semainePsy`, `occupationsSalles`, accès `suivi.psychologues` ; `ui-psychologues.js` ; onglet *Planning des psychologues* |
| Messagerie | Réservations de salle rattachables à un message ; décisions et arbitrages dans l'onglet Informations (module activable par l'établissement) | `RATTACHABLES.salles`, `INFORMATIONS.salles` |

Démonstration : sept salles (une soumise à validation, une commune fermée pendant les repas, une prêtée à l'Unité 2 le mardi, un bureau du psychologue en Unité 2), réservation simple répétée, staff hebdomadaire, atelier et entretien de l'agenda dans une salle, présences du Dr Arnaud au bureau médical, conflit à arbitrer (réunion de service contre atelier mémoire), réservation à valider ; psychologues : présences avec entretiens prévus, absence remplacée, jour retiré, entretien seul ; rôle « Psychologue » d'exemple. Tests : `tests/salles.test.js`, `tests/suivi.test.js` ; parcours des écrans complété.

Restes connus : une occupation d'un module que l'agent ne lit pas (pas de clé) n'apparaît pas dans ses conflits (le gestionnaire voit tout ce que ses clés ouvrent) ; une demande acceptée garde ses horaires si l'événement est déplacé ensuite ; « Mon agenda » ne montre pas encore les salles des présences ; Vue d'ensemble : pas encore de colonne « salle ». À documenter : architecture (§ 7 octies, fournitures), fiche projet, fiche technique, kit RGPD (traitement des réservations ; planning des psychologues : entretiens prévus avec patient), guide utilisateur, `CLAUDE.md` § 1.

## Par document

- **`docs/architecture.md`** : § 7 bis (Agenda) : remplacer les lignes « Accompagnateurs » et « Consigne des accompagnateurs » par les deux rubriques ; ajouter événements de plusieurs services, étapes des permissions, tâches suggérées, sorties dans l'agenda, organisation par service. § 7 (Patients) : prise en charge et répertoire ; sortie envisagée ou actée. § 7 quinquies : colonne renommée, couleurs par état. Tableau des décisions (11 novembre 2026) ; état du plan (ligne 0.21.0).
- **`docs/fiche-projet.md`** : Agenda (inscriptions, invitations, liste d'attente, plusieurs services, étapes des permissions avec leurs couleurs, tâches suggérées) ; fiche patient (prise en charge) ; sorties envisagées ou actées ; version.
- **`docs/fiche-technique.md`** : nouveaux fichiers et saisies, réglage `agendaReglages` et son contrôle, passage à « existant » ; parcours des écrans dans la procédure de vérification.
- **`kit/05-elements-rgpd-aipd.md`** : traitement de l'Agenda : inscriptions, refus motivés (motif court, sans donnée de santé), listes d'attente des agents ; traitement des patients : répertoire des professionnels et structures extérieurs (personnes concernées : ces professionnels, coordonnées professionnelles), rattachement aux patients ; délai et étapes des permissions (dont mention d'une demande de l'ARS, sans donnée clinique).
- **`kit/06-guide-utilisateur.md`** : Agenda (les deux rubriques, réponse attendue, liste d'attente, plusieurs services, étapes des permissions, tâches suggérées), fiche patient (prise en charge, sortie), administration (organisation par service, prise en charge).
- **`kit/08-guide-ide-as.md`** : écran de l'événement changé ; captures à régénérer (`python3 scripts/captures-guide-ide-as.py`).
- **`docs/evolutions-futures.md`** : rien de réalisé à retirer ; ajouter si besoin les restes ci-dessous.
- **`CLAUDE.md`** § 7 : nouveaux points à valider (ci-dessous). Le § 6 est déjà à jour (parcours des écrans, documentation reportable).
- **`kit/05-elements-rgpd-aipd.md`** et guide utilisateur : l'export du droit d'accès contient la prise en charge (type et nom).
- **`CHANGELOG.md`** : entrée 0.21.0 (version et empreintes déjà faites à la fusion) ; PDF (`python3 scripts/docs-pdf.py`) ; empreintes (`node scripts/empreintes.mjs`).

## Points à faire valider (pour CLAUDE.md § 7 et le kit)

- **Export du droit d'accès** : la prise en charge y figure par le type et le nom (décision du porteur du 11 novembre 2026), sans coordonnées ni commentaires internes ; à faire confirmer par le délégué à la protection des données.
- Répertoire des professionnels et structures extérieurs : inscription au registre des traitements, durée de conservation.
- Inscriptions, refus motivés et listes d'attente des agents : information des agents.
- Processus des permissions : relecture par les médecins et le secrétariat, surtout en SDRE et selon l'évolution annoncée par l'ARS.
- **Salles et bureaux** : durée de conservation des réservations et des demandes ; entretiens prévus des psychologues (patient, date, heure) à inscrire au registre des traitements ; rôle « Psychologue » (comptes des psychologues) à valider avec la direction des soins et le service informatique.
- **Messagerie, chiffrement** : relecture par le responsable de la sécurité informatique (RSSI) du chiffrement réservé aux destinataires (parties publiques attestées, clés par groupe, consultation tracée garantie par l'application seulement) ; motifs de consultation et information des agents à valider avec le délégué à la protection des données et la direction des ressources humaines.
- **Messagerie** : avis du délégué à la protection des données (DPO, référent RGPD) et du responsable de la sécurité informatique (RSSI) sur les pièces jointes (désactivées par défaut ; aucun contrôle antivirus par l'application), sur la durée de conservation (12 mois proposés) et sur l'inscription au registre des traitements.

- **Chambres et lits** : la liste des chambres et l'historique des lits rejoignent la fiche commune ; pas de nouvelle donnée personnelle hors séjour (à confirmer au registre des traitements). Plan du service : présence d'un patient dans une pièce (placements temporaires) gardée dans l'historique du séjour, à mentionner au registre ; affichage des mesures en cours sur le plan, réservé aux agents qui ont accès à Isocont.

- **Tableau de transmissions** : consignes (temps en chambre, sorties…) traitées comme des données organisationnelles, comme les sorties libres : à faire confirmer par le délégué à la protection des données (DPO, référent RGPD) ; document imprimé confidentiel (mention dans le pied de page proposé), à détruire après usage.

- **Accès particuliers (lot D)**, avis du responsable de la sécurité informatique (RSSI) : l'intervenant reçoit la clé de l'Agenda et, comme tout module qui en dépend, celle du module Patients (identité réduite à l'écran seulement) ; la limite à « ses activités » est faite par l'écran ; la demande de compte du cadre porte la partie privée emballée par le mot de passe provisoire (dans le journal, comme les emballages du coffre) ; les clés d'un prêt fini restent lisibles jusqu'à la connexion suivante d'un administrateur (nouvelle génération). Délégué à la protection des données : information des agents sur les prêts et la mention « pour le compte de » ; charte à rédiger par l'établissement ; registre des traitements (comptes d'intervenants).

- **Droit d'accès (lot E)**, délégué à la protection des données : règle d'exclusion des informations d'un tiers, des données cliniques et des échanges internes ; contenu du journal de la vérification. Responsable de la sécurité informatique : données réservées au pôle (une clé par pôle ; un patient qui change de pôle : les valeurs déjà saisies restent dans le journal du premier pôle).

## Restes connus

- Ancien format des permissions et ancien nombre d'accompagnateurs : lus pour les saisies existantes (journal en ajout seul), plus proposés à la saisie.
- Identifiants stables des largeurs de colonnes (hors liste des patients) : non faits.

## Version 0.44.1 (branche `conges-2`, 12 novembre 2026)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Temps partiel masqué par défaut | Ni la quotité ni les jours non travaillés du temps partiel ne s'affichent par défaut dans les tableaux, la liste « À valider » et « Mes congés » ; ils restent dans la fiche de l'agent (onglet « Congés et droits ») et dans « Droits et quotités ». Option pour les afficher (désactivée par défaut) | Réglage `conges.afficherTempsPartiel` (Administration → Congés → Options et couleurs) ; `ui-conges.js` (`caseConge`, `grilleJours`, `legende`, `vueAValider`, `vueMesConges`) |
| Lisibilité (thème sombre, totaux) | Totaux et cases du tableau lisibles en thème sombre ; périodes colorées en voiles translucides | `app.css` (`.cg-case` en `var(--ink)`, `.cg-p-*` en rgba) ; `couleurPeriode` en `color-mix` |
| Date limite de dépôt | Nouvel effet de période « Dépôt avant une date limite » (ex. congés d'été à poser avant le 31 mars, date incluse). Après la date, la demande reste possible mais elle est **non prioritaire** : avertissement à la demande, visible de l'agent et du validateur seulement jusqu'à sa validation, non comptée dans les totaux et les règles (ligne « Non prioritaires » pour le validateur), présentée en dernier dans « À valider » ; une fois validée, elle apparaît normalement. Rappel de la date limite tant qu'elle n'est pas passée | `PERIODE_CONGES` : `effet: 'limite'`, `limite` (date avant le début, contrôlée) ; `CONGE.tardive` { periode, libelle, limite } fixé au dépôt de la demande ; `limiteDepassee`, `verifier` (`tardive`, `limites`), `grille` (`comptes.tardives`), `aValider` |
| Jeu de démonstration | Période « Congés d'été (année suivante) (fictif) » à poser avant une date passée depuis un mois ; demande de l'agent E déposée après | `demo.js` (`PC-ETE`) |
| À valider | Documents : guide du module Congés (périodes, date limite, option temps partiel), `docs/architecture.md` (réglage, saisies), `CHANGELOG.md` | — |

## Version 0.44.2 (branche `conges-3`, 12 novembre 2026)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| Demandes non prioritaires dans les totaux | Comptées à part sur chaque ligne de total, entre parenthèses « (+n) », visibles du validateur seulement ; toujours hors des règles du tableau (remplace la ligne « Non prioritaires ») | `grille` : `comptes.nonPrioritaires` { '*', <rôle> } ; `ui-conges.js` (`caseTotal`), tableaux à la journée et à la semaine |
| RTP (récupérations de temps partiel) | Annualisées, pas forcément un jour fixe. Pendant un congé, aucune RTP n'est posée, même un jour de RTP habituel : tous les jours ouvrés du congé sont décomptés, et l'agent est compté en congé ce jour-là. Les droits restent proratisés selon la quotité. Le « jour de RTP habituel » de la quotité devient facultatif et sert seulement à l'affichage (option `afficherTempsPartiel`) | `jourCompte` n'exclut plus aucun jour de la quotité ; `rtpHabituel` ; `QUOTITE.nonTravailles` gardé (nom de champ inchangé), libellé « RTP habituel » |
| À valider | Documents : guide du module Congés (RTP, totaux), `CHANGELOG.md` | — |

## Version 0.45.0 (branche `conges-rtp`, 12 novembre 2026)

| Sujet | Décisions du porteur (12 novembre 2026) | Fichiers, saisies, réglages |
| --- | --- | --- |
| RTP dans les droits à congés | Nouveau type « Récupérations de temps partiel » (RTP), toujours présent comme les jours fériés, droit calculé selon la quotité. Calcul proposé : (100 − quotité) % × base, base par défaut 228 jours travaillés par an à temps plein (253 jours ouvrés − 25 jours de congés annuels) ; l'établissement change la base et peut fixer une valeur par quotité (table) qui remplace le calcul. Quotité changée en cours d'année : chaque jour compte pour la quotité de ce jour-là. Le cadre corrige agent par agent (Droits et quotités), le calcul proposé reste affiché pour référence. Carte RTP masquée dans « Mes congés » pour un agent à temps plein | `TYPES_DEFAUT` (`rtp: true`), `RTP_DEFAUT`, réglage `conges.rtp` { base, table } (Administration → Congés → Récupérations de temps partiel) ; `rtpPourQuotite`, `rtpAnnee`, `droitsAnnee` ; `DROITS_CONGES` (correction, `calcule` gardé) |
| Jeu de démonstration | RTP de l'agent B (80 %) calculées, celles de l'agent D (quotité changée au 1er juillet) corrigées par le cadre ; une RTP posée et validée | `demo.js` |
| À valider | **Base de calcul par défaut (228 jours) et formule à valider par le porteur** ; documents : guide du module Congés, `CHANGELOG.md` | — |

## Version 0.45.1 (branche `comptes-cles`, 12 novembre 2026)

| Sujet | Constat du porteur (12 novembre 2026) | Fichiers |
| --- | --- | --- |
| Comptes : trousseau lisible | La rubrique Comptes affichait toutes les clés internes (destinataires de la Messagerie, partages des Documents…) par leur code technique, illisible surtout sur téléphone. Désormais : résumé (clés de plateforme et de modules, clés de cloisonnement par famille), détail des clés dans une rubrique repliée ; colonne « Clés » : modules seulement, « + N clés de cloisonnement » (détail au survol) | `ui.js` (onglet Comptes : `FAMILLES`, `celluleCles`, « Détail des clés ») |
| Parcours des écrans indépendant du jour | Le parcours se déroule un mardi à 10 h de la semaine en cours (horloge du navigateur) ; sortie actée de la démonstration placée dans la semaine affichée | `tests/ecrans/parcours.py`, `demo.js` |

## Évolutions futures réorganisées (13 novembre 2026)

`docs/evolutions-futures.md` : réalisations retirées (demande du porteur du 13 novembre 2026), reste rassemblé en lots A à H. À reporter dans `docs/architecture.md` et `docs/fiche-projet.md` s'ils citent les anciens lots du 11 novembre (A à H n'ont plus le même contenu).

## Nouvelles pistes inscrites (13 novembre 2026)

`docs/evolutions-futures.md` : lots J (planning du personnel et remplacements), K (contrôles périodiques à check-list, effets personnels des patients) et L (étudiants et nouveaux arrivants, réunions, tableau de bord du cadre), proposés lors d'un tour d'horizon et inscrits à la demande du porteur, qui choisira plus tard. Lot A complété le même jour : échanges d'agenda avec Outlook et les autres messageries par fichier .ics (export sans identité des patients, import en lecture seule ; synchronisation directe reportée à l'hébergement interne). PDF de `evolutions-futures` à régénérer avec la documentation.

## Seconde série de pistes inscrites (13 novembre 2026)

`docs/evolutions-futures.md` : lot K complété (tabac et argent de poche gérés par le service), lot L complété (questionnaire de sortie anonyme), nouveaux lots M (formulaires et demandes sur mesure, renforts entre services, indicateur d'activité du poste) et N (recherche partout, écran du poste de soins, accessibilité, modèles partagés entre établissements), inscrits à la demande du porteur, qui fera le tri plus tard.

## Troisième série de pistes inscrites (13 novembre 2026)

`docs/evolutions-futures.md` : nouveaux lots O (réussir le pilote : retours des agents, mesure d'usage anonyme, import automatique de la liste des patients depuis un dossier de dépôt), P (plans d'action et audits, formalités d'admission et de sortie) et Q (commandes et stocks, matériel remis par poste, budget des activités), inscrits à la demande du porteur. Point de principe à trancher pour l'import automatique : fichier en clair déposé sur le partage par le service informatique (règle actuelle : fichiers importés jamais copiés sur le partage). Le porteur priorise l'ensemble des lots A à Q à part (liste à cocher et à noter).

## Décisions du porteur sur le tri et les avis (13 novembre 2026)

| Document | À écrire |
| --- | --- |
| `docs/architecture.md` | Remplacer la règle « aucune donnée clinique » par l'activation par établissement (fonction par fonction, service par service, désactivée par défaut) ; principe des fonctions soumises à avis (développées, livrées désactivées, désactivables) ; onglet « Validations » de l'administration (par interlocuteur, trois états, journal, rappel visible du cadre et de la direction seulement) ; données masquées et conservées après désactivation ; ordre des phases 1 à 5 |
| `docs/fiche-projet.md`, `docs/fiche-technique.md` | Même remplacement de la règle ; mécanisme « Validations » (« à construire ») ; pilote sur accord hiérarchique, information du délégué à la protection des données au minimum pour les données cliniques et du personnel |
| Kit | Un document par interlocuteur (délégué à la protection des données, responsable de la sécurité informatique, service informatique, ressources humaines, direction des soins et commission médicale, direction juridique, représentants du personnel), argumenté de son point de vue, avec PDF ; explication à l'établissement du choix d'activer ou non les données cliniques |
| Interface | Rappels « aucune donnée clinique » à revoir quand le lot G sera développé (`ui-champs.js` option « donnée clinique », `champs.js`) ; les modules d'organisation gardent le leur |

## Version 0.46.0 (branche `validations`, 14 novembre 2026) : onglet « Validations » (phase 1 du plan d'action)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Socle des fonctions soumises à avis | Catalogue des fonctions et de leurs interlocuteurs (délégué à la protection des données, responsable de la sécurité informatique, service informatique, ressources humaines, direction des soins et CME, direction juridique, représentants du personnel) ; trois états (désactivé, accord hiérarchique pour le pilote, après avis) avec date, auteur, référence ; information du délégué exigée pour les données cliniques et du personnel activées sur accord hiérarchique | `app/js/validations.js` (nouveau), `tests/validations.test.js` |
| Réglage `validations` | Saisie CONFIG du journal du socle, libellé et résumé du journal ; jamais exporté vers un autre établissement (`REGLAGES_EXCLUS`) ; repris dans le jeu de formation | `model.js`, `ui-isocont.js` (libellés), `demo.js` |
| Effets d'une désactivation | Module masqué pour tous (`SIC.modules.enService`), données conservées ; données ajoutées « donnée clinique » ou du personnel masquées (`champs.definitions`), toujours listées dans l'administration | `modules.js`, `champs.js` |
| Fonctions du catalogue (existantes, activées par défaut) | Module Congés ; données du personnel des fiches des agents ; module Véhicules ; option « donnée clinique » des données ajoutées. État par défaut : « accord hiérarchique » sans date, pour ne rien changer à l'existant ; Isocont hors du mécanisme | `validations.js` |
| Onglet « Validations » | Fenêtre Administration, après « Réglages généraux » : une rubrique par interlocuteur ; l'administrateur modifie (fenêtre de changement d'état, confirmation avant de désactiver), le cadre et la direction consultent | `ui-validations.js` (nouveau), `ui.js` |
| Rappel | Fonctions activées sans avis : bloc de la page « Aujourd'hui » et ligne de l'état de la plateforme (accueil de l'administration), pour l'administrateur, le cadre, le cadre supérieur et le directeur des soins seulement | `ui-validations.js`, `ui-aujourdhui.js`, `ui-accueil-admin.js` |
| Démonstration | Véhicules après avis, Congés sur accord hiérarchique (délégué informé), option « donnée clinique » désactivée, données du personnel par défaut | `demo.js` |
| Parcours des écrans | Onglet, trois états, refus sans information du délégué, désactivation d'un module, rappel au cadre, absence pour une IDE, consultation par le cadre et le directeur des soins | `tests/ecrans/parcours.py` |
| Point à valider (porteur) | État par défaut des fonctions existantes : « accord hiérarchique » sans date (donc rappel au cadre et à la direction tant qu'aucun avis n'est enregistré) | — |
| Documentation | Architecture (socle : fonctions soumises à avis), fiche technique (mécanisme « Validations » : existant), kit (procédure d'activation, dossiers par interlocuteur), guide de l'administrateur | — |

## Version 0.47.0 (branche `versions`, 14 novembre 2026) : versions stable, bêta et développement (phase 1 du plan d'action)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Trois versions sur GitHub Pages | Racine : dernière étiquette `vX.Y.Z` ; `/beta/` : dernière étiquette `vX.Y.Z-beta.N` plus récente que la stable (sinon la stable) ; `/dev/` : état de `main`, republié à chaque envoi ; aucune étape de construction (copie de chaque état du dépôt) ; fichier `versions-publiees.txt` à la racine du site | `.github/workflows/pages.yml` (nouveau) |
| Mise en service (porteur, une fois) | Settings → Pages → Source « GitHub Actions » ; variable d'Actions `PAGES_TROIS_VERSIONS = oui`. Sans la variable, le flux ne fait rien et la publication actuelle continue. Première étiquette stable : `v0.47.0` | — |
| Version déduite de l'adresse | `SIC.CANAL` (stable, beta, dev), `SIC.suffixeCanal`, `SIC.libelleCanal` ; chargé avant le stockage et dans le service worker | `app/js/canal.js` (nouveau), `index.html`, `sw.js` |
| Réglages du navigateur séparés | Base `sic-reglages-beta` / `-dev`, stockage de démonstration `SuiviIsoCont-demo-beta` / `-dev`, cache hors réseau `sic-outil-beta` / `-dev`, identifiant du sélecteur de dossier ; les préférences d'affichage (`localStorage`) restent communes aux trois versions | `store.js`, `sw.js` |
| Protection des données du service | Bêta et développement n'ouvrent qu'un dossier d'essai (`ESSAI-LISEZMOI.txt`) ; un dossier vide est marqué à son premier choix ; un dossier qui contient des données sans marque est refusé | `store.js` (`Dossier.verifierEssai`), `tests/canal.test.js` |
| Bandeau | « Version bêta / Version de développement X.Y.Z — essais seulement » en haut de chaque écran | `ui.js`, `app.css` |
| Procédure | Étiquettes signées pour la bêta et la stable : `CLAUDE.md` § 6, point 4 | `CLAUDE.md` |
| Reliquat | Avertissement à l'ouverture d'un dossier déjà écrit par une version plus récente (dossiers d'essai) : non fait, l'interdiction des données réelles aux versions d'essai couvre le risque principal | — |
| Documentation | Fiche technique (adresses des trois versions, dossier d'essai), kit (procédure de mise en service et de publication), guide de l'administrateur | — |

## Version 0.48.0 (branche `retours-usage`, 14 novembre 2026) : retours des agents et mesure d'usage (phase 1 du plan d'action)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Module « Retours sur Tessera » | Bouton « Signaler » de l'en-tête (toutes les fenêtres) : défaut ou amélioration, texte libre avec rappel « aucune donnée sur un patient » ; fenêtre, onglet, version (et version bêta ou de développement), navigateur, rôles et nom de l'agent joints d'office. Suivi par le cadre (ses services) et l'administrateur (tous) : nouveau, retenu, écarté (explication obligatoire), fait, réponse lue par l'auteur (information dans sa session, pastille). Export CSV pour le porteur. Retours signés (le journal garde toujours l'auteur : pas d'anonymat possible). Journal `modules\retours\`, clé propre | `module-retours.js`, `ui-retours.js` (nouveaux), `ui.js` (icône, bouton), `tests/retours.test.js` |
| Droits par défaut | Tous les rôles signalent ; cadre, cadre supérieur et administrateur suivent | `module-retours.js` |
| Mesure d'usage anonyme | Saisies par module et par semaine (12 semaines) calculées à partir du journal, aucune donnée nouvelle ; nombre d'agents ayant saisi, masqué sous 3 ; jamais d'identité ; cadre limité à ses services ; export CSV. Onglet « Mesure d'usage » de l'administration (administrateur toujours, cadre quand la fonction est activée) | `usage.js`, `ui-usage.js` (nouveaux), `ui.js`, `app.css`, `tests/usage.test.js` |
| Validations | Nouvelle fonction du catalogue « Mesure d'usage anonyme » (représentants du personnel, délégué à la protection des données), livrée désactivée | `validations.js` |
| Réglage `validations` dans le journal du socle | Correction : le réglage est rangé avec les réglages communs (`REGLAGES_SOCLE`), lisible par tous les modules, y compris par un agent sans la clé d'Isocont | `session.js` |
| Démonstration | Cinq retours (nouveau, retenu, fait, écarté, retour de l'agent connecté avec réponse) ; mesure d'usage activée sur accord hiérarchique | `demo.js` |
| Parcours des écrans | Signaler, retours vus par l'administrateur et par une IDE, écarter avec explication, mesure d'usage | `tests/ecrans/parcours.py` |
| Restes | Compteurs d'ouverture des fenêtres (non faits : les saisies suffisent pour l'instant) ; courbes (barres dans le tableau) | — |
| Documentation | Architecture (nouveau module, socle « usage »), fiche technique, kit RGPD (traitement « retours » et mesure d'usage, information des agents), guide de l'agent (bouton Signaler) | — |

## Version 0.49.0 (branche `contact-partout`, 14 novembre 2026) : contact d'un clic partout (phase 2, lot A)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Agenda | Accompagnateurs inscrits, en attente, proposés : le nom ouvre la fiche de contact ; professionnels d'un événement en lecture | `ui-agenda.js` |
| Messagerie | Expéditeur (« De ») d'un message, en clair ou chiffré | `ui-messagerie.js` |
| Salles et bureaux | « Réservée par » / « Demandée par » dans le détail d'une occupation, quand le réglage montre le nom | `ui-salles.js` |
| Vue d'ensemble | Lignes « Agents » : le nom ouvre la fiche de contact de l'Équipe (qui garde le bouton « Données ajoutées » pour le cadre) ; sans le module Équipe, fiche des données ajoutées comme avant | `ui-vue.js` |
| Sans module Équipe | Nom en texte simple (comportement de `U.equipe.lien`) | — |
| Parcours | Messagerie et Vue d'ensemble | `tests/ecrans/parcours.py` |

## Version 0.50.0 (branche `salles-presences`, 14 novembre 2026) : salles des présences (phase 2, lot A)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Compte relié sur les occupations du Suivi médical | Présences médicales, présences des psychologues et entretiens prévus portent le compte relié au médecin ou au psychologue dans la liste commune (par identifiant, sinon par nom) ; gardé dans le relevé des salles pour les agents sans la clé du Suivi médical | `module-suivi.js` (`occupationsSalles`), `module-salles.js` (`contenuReflet`), `tests/suivi.test.js` |
| « Mon agenda » | « Mes salles cette semaine » reprend les présences et entretiens prévus du médecin ou du psychologue relié au compte de l'agent (avec la salle) ; idem sur la page « Aujourd'hui » (« Mes salles aujourd'hui ») | `ui-salles.js` (`miennes`) |
| Vue d'ensemble | Colonne native « Salle aujourd'hui » des lignes Médecins (salles notées sur les présences du jour), ajoutée à la vue proposée « Médecins » et à celle de la démonstration | `module-vue.js`, `ui-vue.js`, `demo.js` |
| Parcours | Mon agenda du médecin relié, colonne de la vue Médecins | `tests/ecrans/parcours.py` |

## Version 0.51.0 (branche `recherche-partout`, 14 novembre 2026) : recherche partout (phase 2, lot N)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Recherche générale étendue | En plus des patients, événements, salles, véhicules, travaux, suivi médical, messages, agents et contacts : documents et modèles lisibles par l'agent (titres déchiffrés à la volée, une relance au plus), médecins et psychologues de la liste commune (coordonnées si le compte est relié, sinon le Suivi médical), retours sur Tessera visibles, tâches de « Mes tâches » | `ui-aujourdhui.js`, `ui-documents.js` (`U.documents.rechercher`) |
| Droits | Chaque source ne rend que ce que l'agent peut déjà consulter (module ouvert, documents partagés avec lui, retours qu'il voit) ; rien n'est indexé ni copié | — |
| Accès | Bouton « Rechercher » de l'en-tête et Ctrl + K, dans toutes les fenêtres (existant) | — |
| Restes | Recherche dans le contenu des documents et des messages chiffrés pour un destinataire (non : titres et objets seulement) | — |
| Parcours | Document par son titre, médecin, retour | `tests/ecrans/parcours.py` |

## Version 0.52.0 (branche `classement`, 14 novembre 2026) : classement personnel des messages et des documents (phase 2, lot I)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Classement personnel | Favoris (étoile), étiquettes en couleur (six couleurs lisibles en thème clair et sombre), dossiers et sous-dossiers (un niveau), pour la Messagerie et les Documents ; gardé dans les préférences de l'agent, chiffrées avec sa clé personnelle, invisible des autres | `classement.js` (nouveau), `ui-classement.js` (nouveau), `tests/classement.test.js` |
| Messagerie | Marques sur chaque ligne (étoile, étiquettes) ; barre de filtre (favoris, étiquette, dossier) ; boîte de réception = messages hors dossier (un message rangé la quitte sans être supprimé) ; « ☆ Favori » et « Classer… » dans le message ouvert ; le bandeau « à lire en priorité » garde les messages rangés | `ui-messagerie.js` |
| Documents | Étoile et étiquettes dans la liste, colonne « Classer… », même barre de filtre ; ranger un document ne change pas qui peut le lire | `ui-documents.js` |
| Gestion | Fenêtre « Étiquettes et dossiers… » : renommer, supprimer (une étiquette est retirée des éléments ; un dossier supprimé rend son contenu et ses sous-dossiers à la racine, rien n'est supprimé), sous-dossiers | `ui-classement.js` |
| Étiquettes communes | Réglage `etiquettesCommunes` ({ '*': établissement, <service> }), réglé par l'administrateur et par le cadre pour ses services (Administration → Messagerie) ; chaque agent les pose pour lui seul ; journal du socle, libellé du journal, groupe d'export « Messagerie », jeu de formation | `model.js`, `session.js`, `module-messagerie.js` (`controlerEtiquettes`), `ui-isocont.js`, `demo.js` |
| Démonstration | Étiquettes communes « Qualité » et « Pharmacie » ; étiquette personnelle, favori, dossier « Formations » et sous-dossier « Incendie », dossier de documents | `demo.js` |
| Restes | Dossiers partagés d'un espace de documents et étiquettes communes posées pour tous (saisies partagées) : non faits, à décider par le porteur | — |
| Parcours | Marques, réception hors dossiers, filtre par dossier et favoris, documents (filtre, création d'une étiquette depuis « Classer ») ; sélecteurs des lignes de documents adaptés (bouton du titre) | `tests/ecrans/parcours.py` |

## Version 0.53.0 (branche `liens-taches`, 14 novembre 2026) : liens entre messages, documents et tâches (phase 2, lot I)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Créer une tâche | « + Ma liste » dans un message ouvert et sur chaque ligne de document : tâche personnelle rattachée à l'élément | `ui-messagerie.js`, `ui-documents.js` |
| Rattacher à une tâche existante | Le bouton « Rattacher un élément d'un module » d'une tâche propose aussi les documents lisibles et les messages de l'agent | `ui-messagerie.js` (`ADAPT.documents`, `ADAPT.messagerie`), `module-messagerie.js` (`RATTACHABLES`) |
| L'élément affiche ses tâches | Sous l'objet d'un message et sous le titre d'un document : « ☐ Tâche : … (échéance) » ou « ✓ Tâche faite : … » (rappel discret), un clic ouvre la tâche | `ui-mes-taches.js` (`liees`, `rappelElement`), `app.css` |
| Messages | Un document peut désormais être rattaché à un message ; un message ne se rattache pas à un message | `ui-messagerie.js` |
| Démonstration | Tâche rattachée à un message (à faire), tâche faite rattachée à un document | `demo.js` |
| Parcours | Tâche affichée sur le message, « + Ma liste », rappel sur le document | `tests/ecrans/parcours.py` |

## Version 0.54.0 (branche `barre-modules`, 14 novembre 2026) : barre des modules, favoris et menu (phase 2, lot A)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Option de l'établissement | Réglage `barreModules` ({ active, defauts }) : **désactivé par défaut** (la barre montre tous les modules, comme avant) ; Administration → Réglages généraux → Établissement et services → « Barre des modules » ; journal du socle, libellé du journal, groupe d'export « Points de vigilance, écran de connexion, barre des modules », jeu de formation | `barre-modules.js` (nouveau), `ui.js` (`panneauBarre`), `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Favoris | Barre activée : chaque agent épingle ses modules (préférence personnelle chiffrée, le suit sur tous les postes) ; favoris proposés par rôle tant qu'il n'a pas choisi (exemples : IDE et AS → Aujourd'hui, Patients, Agenda, Isocont, Messagerie ; secrétaire → Aujourd'hui, Agenda, Suivi médical, Messagerie) ; un module ouvert hors favoris s'affiche temporairement (bordure en pointillés) | `barre-modules.js`, `ui.js` |
| Menu « Modules » | Bouton en tête de barre : recherche, ouvrir, épingler / désépingler, ordre (◀ ▶), « Revenir aux favoris proposés » ; pastille = informations des modules non épinglés ; clic droit sur un module de la barre : le retire | `ui.js`, `app.css` |
| Démonstration | Barre des favoris activée, favoris proposés pour IDE, AS et secrétaire | `demo.js` |
| Parcours | Ouverture d'un module par le menu quand il n'est pas épinglé (aide `ouvrir_module`) ; désépingler, ouverture temporaire, épingler | `tests/ecrans/parcours.py` |
| Tests | `tests/barre-modules.test.js` | — |
| À documenter | Guide pratique IDE / AS (barre des modules, captures à régénérer si la démonstration sert aux captures), fiche technique (préférence personnelle) | — |

## Version 0.55.0 (branche `zimbra-ics`, 14 novembre 2026) : messageries du service sans connexion et échanges d'agenda par fichier .ics (phase 2, lot A ; Zimbra option 1)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Export vers la messagerie | « Mon agenda » → « Exporter vers mon agenda (.ics) » : période choisie, types retenus pour l'agent (événements où il est prévu, absences, salles réservées et présences) ; **aucune identité de patient** (l'intitulé libre d'un événement avec patients est écarté au profit de sa nature ; ni initiales, ni chambre, ni commentaire) ; UID stable par événement (`tessera-agenda-<id>-<date>@tessera-sante`), `SEQUENCE` croissante : un nouvel export met à jour Outlook ; événements retirés depuis le dernier export marqués annulés (mémoire `icsExportes` dans les préférences chiffrées de l'agent) ; fichier rangé dans le dossier des exports (catégorie « Agendas exportés (.ics) », sous-dossier du service de l'agent s'il n'en a qu'un) | `ics.js` (nouveau), `ui-agenda-taches.js` (`modaleExportIcs`, `evenementsExport`), `ui.js` |
| Import depuis la messagerie | « Importer mon agenda (.ics) » : fichier lu dans le navigateur, jamais copié sur le partage ; horaire, objet et lieu seulement ; répétitions simples (quotidienne, hebdomadaire avec jours, mensuelle, annuelle ; INTERVAL, COUNT, UNTIL, EXDATE, occurrence modifiée) ; couche à part, en pointillés, lecture seule, masquable ; rien au journal, invisible des autres ; même mécanisme pour Outlook et Zimbra | `ics.js`, `ui-agenda-taches.js` (`modaleImportIcs`, `carteExterne`), `app.css` |
| Garder la couche | Option (désactivée par défaut) : la couche importée est gardée d'une connexion à l'autre, chiffrée avec la clé personnelle de l'agent (préférence `icsCouche`) | `ui-agenda-taches.js` |
| Réglages | Administration → Agenda → Organisation par service → « Échanges avec Outlook, Zimbra… (fichier .ics) » : export (oui par défaut), import (oui par défaut), couche gardée (non par défaut), par l'établissement puis par service (cadre) ; `agendaReglages.icsExport`, `icsImport`, `icsGarder` | `module-agenda.js` (`echangesIcs`), `ui-agenda-admin.js` |
| Boîtes aux lettres du service | Réglage `boitesMail` ({ '*': établissement, <service>: [...] } ; libellé, adresse, rôles, lien du webmail en http(s) seulement), Administration → Équipe, ouvert au cadre pour ses services (`controlerBoites`) ; journal du socle, libellé du journal, groupe d'export « Messageries du service », jeu de formation | `messageries.js` (nouveau), `ui-messageries.js` (nouveau), `module-equipe.js`, `ui-equipe.js`, `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Annuaire | Équipe → Annuaire : « Messageries du service » (boîte, adresse, pour qui, « Ma boîte », Écrire, Webmail dans un nouvel onglet) ; fiche de contact : « Écrire un courriel » vers le courriel professionnel | `ui-messageries.js`, `ui-equipe.js` |
| « Écrire à… » | Ouvre la messagerie du poste (lien `mailto:`) avec destinataire et objet préremplis, sans identité de patient : demande de travaux, événement de l'agenda (dont permission), congé (aussi à l'agent concerné), réservation de véhicule ; Tessera n'envoie ni ne lit aucun courriel, aucune connexion | `ui-messageries.js`, `ui-travaux.js`, `ui-agenda.js`, `ui-conges.js`, `ui-vehicules.js` |
| Défaut corrigé | Fenêtre « Prêt ou mise à disposition » d'un véhicule : boutons « Envoyer par message » et « + Ma liste » placés par erreur dans cette fenêtre (variable inexistante) ; replacés dans la fenêtre de réservation | `ui-vehicules.js` |
| Démonstration | Boîtes fictives (services techniques, paramédicaux, secrétariat, cadre de l'Unité 1) avec webmail fictif | `demo.js` |
| Tests et parcours | `tests/ics-messageries.test.js` ; parcours : écrire à… depuis une demande de travaux, export sans identité, import et masquage, messageries de l'Équipe | `tests/`, `tests/ecrans/parcours.py` |
| Points à valider | Lieu libre d'un événement repris dans l'export (à ne pas utiliser pour une chambre ou un nom) ; intitulés libres des réunions repris ; dossier des exports pour l'agenda personnel ; congés validés, astreintes et réservations de véhicules pas encore exportés | — |
| À documenter | Guide pratique IDE / AS (export et import d'agenda), fiche technique (aucune connexion : `mailto:` et liens du webmail sont des ouvertures de page, la politique de sécurité du contenu reste `connect-src 'none'`), kit RGPD (agenda exporté vers une messagerie éventuellement hébergée hors de l'établissement) | — |

## Version 0.56.0 (branche `reglages-suivi`, 14 novembre 2026) : délais du Suivi médical par service, cadre supérieur qui suit un pôle (phase 3, lot E)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Délais par service | Délais d'alerte (tranches, premier entretien, patient non attribué) et alerte de couverture remplaçables par service (`suiviMedical.services[<service>]`) ; gardes, lieux et liste des médecins restent à l'établissement ; les alertes, le tableau par médecin et la couverture appliquent les délais du service du patient ou du lieu | `module-suivi.js` (`options(config, service)`, `delais`, `reglagesService`, `regleLeService`, `controlerReglages`) |
| Qui règle | Cadre, médecin chef de service et médecin chef de pôle pour leurs services, administrateur partout : Suivi médical → Entretiens → « Délais du service… » ; l'administration de l'établissement garde les délais des services en enregistrant les siens et les signale | `ui-suivi.js` |
| Socle | Nouveau mécanisme du contrat : `reglages.encadrement[cle]`, réglage ouvert à l'encadrement d'un service au-delà du seul cadre (le contrôle vérifie lui-même les rôles) | `session.js` (`permisPourSoi`) |
| Pôle suivi | Un compte (cadre supérieur, médecin chef de pôle) peut **suivre un pôle** (fiche du compte : « Pôle suivi ») : ses services sont ceux du pôle ; quand l'administrateur change les pôles, il lui est proposé de mettre à jour ces comptes, et Administration → Comptes signale les comptes à mettre à jour (« Mettre à jour ») ; mise à jour par la voie habituelle (clés des services remises ou retirées, générations de clés, journal) : aucune règle de remise des clés n'est changée | `model.js` (`poleSuivi`, `ecartsPoles`), `ui.js` (`casesServices`, `enregistrerPoleSuivi`, `appliquerPoles`) |
| Réglage | `comptesPoles` ({ compte: pôle }) : socle, libellé du journal, exclu de l'export des réglages (propre aux comptes), jeu de formation | `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Tests et parcours | `tests/suivi.test.js` (délais par service, contrôle, écarts de pôle) ; parcours : cadre supérieur qui suit le pôle, mise à jour, délais propres d'un service | — |
| Points à valider | Responsable de la sécurité informatique : la mise à jour automatique proposée des services d'un compte qui suit un pôle (remise de clés au compte quand un service rejoint le pôle) ; référents par domaine (droits à décider domaine par domaine, non faits) | — |

## Version 0.57.0 (branche `controles`, 14 novembre 2026) : module Contrôles, CSI libres et surveillance des CSI (phase 3, lot B)

Décisions du porteur du 14 novembre 2026 : **nouveau module Contrôles** (mécanisme commun, prêt pour les contrôles périodiques du lot K) ; surveillance **par CSI, une fois par poste** ; contrôle non fait : **rappel à l'équipe pendant le poste, puis alerte au cadre** ; check-list : **le porteur fournira la sienne** (liste provisoire en attendant).

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Module | `controles` (journal `modules\controles\`, clé propre), saisies `CONTROLE`, `CONTROLE_CONFIRME`, `CONTROLE_ANNULE` ; droits : IDE, AS, cadre font, confirment et annulent les leurs ; cadre (et cadre supérieur) annule tout contrôle, voit les retards et les écarts, exporte (`CONTROLE_ANNULE_TOUS`) | `module-controles.js` (nouveau), `ui-controles.js` (nouveau), `index.html`, `ui.js` (icône) |
| Désactivé par défaut | Nouveau mécanisme du socle : `Droits.creer({ inactifParDefaut: true })` : sans réglage, le module n'est activé dans aucun service ; « tous les services » écrit `{ tous: true }` | `droits.js`, `modules.js` (`ecrireActivation`, `ecrireArret`) |
| Échéances | À chaque poste (postes de surveillance d'Isocont, `periodesDe`) et pour chaque CSI du service (`lieuxCSI`) : CSI occupée à un moment du poste → passage de surveillance (un agent, heure) ; sinon → contrôle de la CSI libre (check-list, à deux agents) ; états à faire, à confirmer, fait, non fait | `module-controles.js` (`echeances`, `aFaire`, `retards`) |
| Occupation | Lue à la volée dans Isocont : nouvelle fourniture `isocont.occupationsCSI` (lieu, service, début, fin ; segments de transfert compris ; sans patient) ; si Isocont n'est pas ouvert pour l'agent, chaque CSI est présentée comme libre (message) | `module-isocont.js` |
| Contrôle de la CSI libre | Chaque point conforme ou non conforme (« Tout conforme ») ; un point non conforme exige un commentaire (écart signalé au cadre) ; second agent qui confirme avec son propre compte (refusé à l'auteur) ; annulation motivée (le contrôle reste au registre, barré, et redevient à faire) | `ui-controles.js` |
| Rappels et alertes | « Aujourd'hui » et pastille : contrôles du poste en cours à faire ou à confirmer (agents) ; contrôles non faits des postes terminés (deux derniers jours) et écarts des deux derniers jours (encadrement seulement) | `ui-controles.js` (`informations`) |
| Registre | Onglet « Registre » : filtres (contrôle, période), écarts en rouge, annulés barrés ; export CSV (catégorie « Registres ») pour l'encadrement | `ui-controles.js` |
| Réglages | `controles` = { '*': établissement, <service>: ... } : contrôle des CSI libres (oui par défaut), second agent (oui par défaut), check-list (liste provisoire), passage de surveillance (oui par défaut) ; Administration → Contrôles, ouvert au cadre pour ses services ; socle, libellé du journal, groupe d'export, jeu de formation | `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Démonstration | Module activé pour l'Unité 1 ; deux jours de contrôles générés d'après l'occupation fictive des CSI : contrôles confirmés (dont un écart), passages notés, un passage oublié, un passage à noter au poste en cours | `demo.js` |
| Défaut corrigé | Variable CSS `--muted` inexistante (agenda importé de la 0.55.0) : remplacée par `--ink-2` | `app.css` |
| Tests et parcours | `tests/controles.test.js` ; parcours : passage noté, CSI libre ajoutée, contrôle avec écart refusé sans commentaire puis enregistré, en attente du second agent, registre, alertes du cadre, réglages | — |
| Points à valider | Check-list du porteur ; contrôle à la libération d'une CSI (non fait) ; lien avec une demande de travaux en cas d'écart (non fait) ; durée de conservation du registre ; contrôles du lot K à ajouter comme nouveaux modèles | — |
| À documenter | Guide pratique IDE / AS (contrôles du poste), fiche technique (nouveau module, fourniture d'Isocont, module désactivé par défaut), kit (registre des contrôles comme preuve pour la certification et le CGLPL) | — |

## Version 0.58.0 (branche `controles-suite`, 14 novembre 2026) : contrôle à la libération, demande de travaux, durée de conservation (lot B, suite)

Décisions du porteur du 14 novembre 2026 : check-list fournie plus tard par le porteur ; **contrôle à la libération** et **lien avec une demande de travaux** retenus ; **durée de conservation du registre fixée par l'établissement** ; **référents par domaine : droits à voir selon l'établissement** (rien de développé ; à concevoir quand un établissement le demandera).

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Libération | Nouveau modèle « Contrôle de la CSI à sa libération » (même check-list, même réglage du second agent) : quand une mesure se termine dans la CSI pendant le poste et qu'aucune autre ne continue, contrôle attendu jusqu'à la fin du poste, et au moins deux heures après la libération ; réglage « Contrôle de la CSI à sa libération » (oui par défaut) | `module-controles.js` (`MODELES.liberation`, `echeances`), `ui-controles.js` |
| Demande de travaux | Après un contrôle avec un écart, proposition « Faire une demande de travaux » ; bouton « Demande de travaux… » sur la carte d'un contrôle avec écart ; demande préremplie (service, chambre, points non conformes, commentaire) ; seulement si le module Demandes de travaux est ouvert pour l'agent | `ui-controles.js` |
| Conservation | `controles['*'].conservationMois`, fixée par l'établissement (vide : non fixée) ; le registre signale à l'encadrement les contrôles plus anciens, rien n'est supprimé automatiquement | `module-controles.js` (`horsConservation`), `ui-controles.js`, `ui-isocont.js`, `app.css` |
| Tests et parcours | Libération (attendue, non attendue si une mesure continue, délai de deux heures), conservation ; parcours : demande de travaux préremplie après un écart | `tests/controles.test.js`, `tests/ecrans/parcours.py` |
| Démonstration | Pas de libération récente dans les mesures fictives : cas montré par les tests ; à ajouter si le porteur le souhaite (nouvelle mesure fictive dans Isocont) | — |

## Version 0.59.0 (branche `controles-suite`, 14 novembre 2026) : modèles remplis automatiquement (phase 3, lot D)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Champs | Un modèle du module Documents peut contenir des champs entre doubles accolades : patient (Nom, Prénom, Nom de naissance, Sexe, Date de naissance, Âge, IPP, IEP, Mesure de protection), séjour (Chambre, Date d'entrée, Mode d'hospitalisation, Médecin de 1re ligne, Médecin de 2e ligne, Référents), isolement et contention (Mesure en cours, Début de la mesure, Lieu de la mesure), général (Service, Établissement, Date du jour, Heure, Agent) ; noms reconnus sans tenir compte des majuscules, des accents ni de la forme de l'apostrophe | `remplissage.js` (nouveau) |
| Remplissage | À la création d'un document d'après un modèle qui contient des champs : valeurs du patient rattaché (fiche commune, séjour en cours, dernier mode, médecin de la liste commune), de la mesure en cours si Isocont est lisible, du service, de l'établissement, de l'agent, du jour ; paragraphes, tableaux, onglets et cases texte d'un tableur (jamais les formules) ; un champ sans valeur reste écrit et est signalé (« Champs à compléter à la main ») ; aucune donnée clinique | `remplissage.js`, `ui-documents.js` (`valeursChamps`, `modaleNouveau`) |
| Éditeur | Menu « Champ » de la barre d'outils d'un modèle (document texte) : insère le champ choisi | `ui-documents.js` |
| Démonstration | Modèle « Courrier d'information du tiers (modèle fictif) » avec des champs | `demo.js` |
| Tests et parcours | `tests/remplissage.test.js` ; parcours : courrier créé depuis la fiche d'un patient fictif, champs remplacés | — |
| Points à valider | Liste des champs proposés ; modèles fournis par défaut (courrier d'information du tiers, fiche de liaison, bordereau d'envoi au juge des libertés et de la détention) à rédiger avec le porteur | — |
| À documenter | Guide du module Documents (champs des modèles) | — |

## Version 0.60.0 (branche `suivi-paragraphes`, 14 novembre 2026) : suivi des modifications étendu à la mise en forme des paragraphes (phase 3, lot D)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Marque | Sous suivi des modifications, changer le style d'un paragraphe (texte, titres), son alignement, son retrait, ou le passer en liste à puces ou numérotée (et en sortir) pose une marque « mise en forme du paragraphe » (auteur, date, état d'avant : style, alignement, retrait, type et niveau de liste) ; revenir à l'état d'avant retire la marque ; un paragraphe ajouté par soi sous suivi n'est pas marqué | `ui-documents.js` (`avecSuiviParagraphe`, `etatDe`, `attrsSuivi`, `pfmtDe`), `module-documents.js` (`etatParagraphe`, `libEtatParagraphe`, bloc `pfmt`) |
| Revue | « Modifications suivies » : ligne « Mise en forme du paragraphe (avant : …) », Voir, Accepter (marque retirée), Refuser (état d'avant rétabli) ; Tout accepter, Tout refuser ; trait violet à gauche du paragraphe (masqué avec les marques) | `ui-documents.js`, `module-documents.js` (`modificationsSuivies`, `resoudreSuivi`), `app.css` |
| Word | Export avec les modifications suivies : révision `w:pPrChange` (propriétés d'avant) ; import : `w:pPrChange` repris comme marque | `documents-export.js` (`proprietes`), `documents-import.js` (`etatPPr`) |
| Tests et parcours | `tests/documents-export.test.js` (marques, refus, acceptation, Word aller-retour) ; parcours : centrer puis revenir (marque retirée), liste numérotée marquée, refus | — |
| Limite | Marques posées par les boutons de la barre d'outils (style, alignement, retrait, listes) ; un changement fait par un raccourci du navigateur n'est pas marqué | — |

## Version 0.61.0 (branche `graphiques`, 14 novembre 2026) : graphiques du tableur (phase 3, lot D)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Graphiques | Histogramme (barres), courbes, secteurs, tirés d'une plage de la feuille (première ligne : noms des séries ; première colonne : catégories ; une série par colonne, huit au plus ; secteurs : première série), titre, largeur et hauteur ; mis à jour avec les valeurs calculées (formules comprises) ; cases non numériques comptées comme vides | `tableur.js` (`graphique`, `donneesGraphique`, `dessinGraphique`, feuille `graphiques`) |
| Interface | Bouton « Graphique à partir de la sélection… » de la barre d'outils ; graphiques sous la feuille, avec leur plage, Modifier et Supprimer ; dessin en SVG construit dans le navigateur, sans bibliothèque | `ui-tableur.js` (`svgGraphique`, `figureGraphique`, `modaleGraphique`), `app.css` |
| Impression et aperçu | Graphiques imprimés sous la feuille (et dans l'aperçu) | `ui-tableur.js` (`tableFeuille`) |
| Structure | Plage déplacée quand des lignes ou colonnes sont insérées ou supprimées (graphique retiré si toute sa plage disparaît) ; fusion des versions en édition simultanée | `tableur.js` (`inserer`, `fusionner`) |
| Démonstration | Feuille « Synthèse » du budget fictif : histogramme des participants, secteurs | `demo.js` |
| Limites | Pas encore repris dans l'export PDF du tableur ni dans l'export et l'import Excel (graphiques des fichiers `.xlsx`) ; pas de marque du suivi des modifications sur l'ajout d'un graphique | — |
| Tests et parcours | `tests/documents-export.test.js` ; parcours : graphiques de la feuille, nouveau graphique d'après la sélection, suppression | — |

## Version 0.62.0 (branche `droit-acces-arretes`, 14 novembre 2026) : droit d'accès, données des autres modules et des modules arrêtés (phase 4, lot F)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Mécanisme | Un module déclare `interface.droitAcces(etat, patient)` (lignes : section, libellé, cellules, en-tête, motif d'exclusion) ; l'export du droit d'accès les lit tous, **y compris les modules arrêtés** depuis l'accueil de l'administration (données conservées, obligation légale) : section suivie de « (module arrêté) » ; module dont l'agent n'a pas la clé : ligne « Données non lues » écartée par défaut, pour que l'agent sache qu'il faut un autre exportateur | `ui-qualite.js` (`elementsPatient`) |
| Agenda | Événements où le patient est inscrit (ou inscrit à une date d'un événement répété) : date, nature, intitulé (seulement s'il est le seul patient de l'événement), lieu, validations demandées, événement supprimé signalé ; ni commentaires, ni accompagnateurs | `module-agenda.js` (`droitAcces`), `ui-agenda.js` |
| Suivi médical | Entretiens médicaux et réévaluations du contrat de soins : date, nature, médecin | `ui-suivi.js` |
| Messagerie | Section signalée « (module arrêté) » si la messagerie est arrêtée | `ui-qualite.js` |
| Tests et parcours | `tests/droit-acces.test.js` ; parcours : sections de l'agenda et du Suivi médical, agenda arrêté puis remis en marche | — |
| Points à valider | Délégué à la protection des données : données des modules arrêtés remises au patient ; documents rattachés au patient (module Documents, chiffrés un par un) pas encore repris : titre seul, ou contenu ? ; réservations de véhicule et Vue d'ensemble ne citent pas de patient nommément (rien à reprendre) | — |

## Version 0.63.0 (branche `formalites`, 14 novembre 2026) : formalités d'admission et de sortie (phase 4, lot P)

Décisions du porteur du 14 novembre 2026 : **dans la fiche patient, par séjour** ; liste par défaut proposée retenue, **modifiable** (cadre, mode d'hospitalisation) ; **alerte 48 heures** après l'entrée ou la sortie, réglable par formalité.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Formalités | À l'admission : livret d'accueil remis, information sur les droits et les voies de recours donnée, personne à prévenir renseignée, personne de confiance proposée, inventaire des effets fait ; à la sortie : effets restitués, documents de sortie remis ; chaque formalité : faite ou sans objet (datée et signée), remise à faire ; formalité limitée à certains modes d'hospitalisation (mode à l'entrée ou à la sortie) ; formalités de sortie attendues une fois la sortie enregistrée | `formalites.js` (nouveau), `ui-formalites.js` (nouveau) |
| Fiche patient | Onglet « Formalités » (séjour en cours, sinon le dernier séjour), quand l'option est active pour le service | `ui-patients.js` |
| Saisie | `FORMALITE` (journal du module Patients) : permise à tout agent qui saisit le mode d'hospitalisation ou les séjours (IDE, AS, secrétaire, cadre par défaut), sans nouvel accès à cocher ; fiche recalculée (types de la fiche) | `module-patients.js` (`permisPourSoi`, `appliquer`), `model.js` (`TYPES_FICHE`) |
| Alertes | « Aujourd'hui » (Ce qui vous attend) : formalités en retard par patient, séjours en cours et sorties des 30 derniers jours, pour les agents qui les saisissent et l'encadrement | `ui-formalites.js` (`informations`) |
| Réglages | `formalites` = { '*': { active, liste }, <service>: ... } : **désactivées par défaut** ; Administration → Patients → Formalités, ouvert au cadre pour ses services ; une formalité par ligne « admission ou sortie \| libellé \| délai en heures \| modes » ; socle, libellé du journal, groupe d'export, jeu de formation | `model.js`, `session.js`, `ui-isocont.js`, `ui-liste-patients.js`, `demo.js` |
| Démonstration | Activées pour l'Unité 1 (données fictives seulement, pas en formation) ; P01 : trois faites, une sans objet, l'inventaire en retard | `demo.js` |
| Tests et parcours | `tests/formalites.test.js` ; parcours : onglet de la fiche, inventaire coché, alerte retirée | — |
| Reste | Colonne de la Vue d'ensemble (`resume` prêt) ; lien avec l'inventaire des effets personnels (lot K) ; formalités dans le droit d'accès du patient (à valider avec le délégué à la protection des données) | — |

## Version 0.64.0 (branche `formations`, 14 novembre 2026) : module Formations (phase 4, lot C)

Décisions du porteur du 14 novembre 2026 : **module propre** pour les formations ; heures supplémentaires dans un **module propre, en heures et minutes** (version suivante) ; confirmation de l'enregistrement dans le logiciel de gestion du temps **par les rôles réglés par l'établissement**.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Module | `formations` (journal `modules\formations\`, clé propre) ; saisies `FORMATION_SESSION`, `FORMATION_INSCRIPTION`, `FORMATION_DECISION`, `FORMATION_DESISTEMENT`, `FORMATION_ENREGISTREE` ; onglets Formations ouvertes, Mes inscriptions, Inscriptions à décider (validateurs et rôles qui enregistrent), Tableau annuel | `module-formations.js`, `ui-formations.js` (nouveaux), `index.html`, `ui.js` (icône) |
| Soumis à avis | Données du personnel : fonction « formations » de l'onglet Validations (délégué à la protection des données, ressources humaines), **livrée désactivée** ; activation sur accord hiérarchique après information du délégué à la protection des données | `validations.js` |
| Catalogue | Le cadre (ses services) ou l'administrateur (établissement) ouvre une formation : intitulé, dates, lieu, places (0 : sans limite), public visé, date limite d'inscription, précisions ; modification, annulation | `module-formations.js`, `ui-formations.js` |
| Inscriptions | L'agent s'inscrit (commentaire), suit l'état (demandée, validée, liste d'attente avec son rang, refusée avec le motif, désistement) et peut se désister ; information dans « Aujourd'hui » à chaque décision | — |
| Décision | Validateur selon le rôle de l'agent (règle des Congés, réglage des validateurs des Congés repris) : valider (dans la limite des places), liste d'attente, refuser (motif obligatoire) ; place libérée (désistement) proposée au premier de la liste d'attente | — |
| Logiciel de gestion du temps | Étape « Enregistrée dans le logiciel » après la validation (désactivable), confirmée par les rôles choisis par l'établissement (cadre et secrétaire par défaut) ; liste « À enregistrer » | — |
| Tableau annuel et Agenda | Départs validés par agent et par mois ; départs lus par l'Agenda comme des absences « Formation » (fourniture `formations.departs`, sans écrire dans le journal de l'Agenda) | `ui-agenda.js` |
| Réglages | `formations` = { etapeGtt, rolesGtt, validateurs } ; Administration → Formations ; socle, libellé du journal, groupe d'export, jeu de formation | `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Socle | Le contrôle « permis pour soi » d'un module reçoit aussi la liste des comptes | `session.js` |
| Démonstration | Fonction activée sur accord hiérarchique ; trois formations (dont une complète avec liste d'attente et une place libérée), inscriptions à décider, refus, enregistrement fait | `demo.js` |
| Tests et parcours | `tests/formations.test.js` ; parcours : inscription, place libérée attribuée, enregistrement dans le logiciel, tableau, Agenda | — |
| Reste | Formations obligatoires (AFGSU, incendie) et échéances par agent ; export pour le logiciel de gestion du temps ; règles « absents en même temps » des Congés appliquées aux départs | — |

## Version 0.65.0 (branche `heures`, 14 novembre 2026) : module Heures supplémentaires (phase 4, lot C)

Décisions du porteur du 14 novembre 2026 : **module propre**, durées **en heures et minutes** ; confirmation de l'enregistrement dans le logiciel de gestion du temps **réglable par l'établissement**.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Module | `heures` (journal `modules\heures\`, clé propre) ; saisies `HEURES_DECLARATION`, `HEURES_DECISION`, `HEURES_RECUP`, `HEURES_RECUP_DECISION`, `HEURES_ENREGISTREE`, `HEURES_ANNULATION`, `HEURES_CORRECTION` ; onglets Mes heures, À valider, Totaux ; icône horloge | `module-heures.js`, `ui-heures.js`, `index.html`, `ui.js` (`ICONES.heures`), `app.css` (`.hs-solde`) |
| Soumis à avis | Données du personnel : fonction « heures » de l'onglet Validations (délégué à la protection des données, ressources humaines), **livrée désactivée** ; activation sur accord hiérarchique après information du délégué | `validations.js` |
| Déclaration | Date, horaires facultatifs (passage de minuit compris) ou durée (« 1:30 », « 1h30 », « 90 »), motif d'une liste réglable (dépassement d'horaire, rappel sur un repos, réunion, formation, remplacement, autre), commentaire court sans donnée clinique ; annulation par l'agent tant que la demande n'est pas décidée | — |
| Décision | Validateur selon le rôle de l'agent (règle et réglage des validateurs des Congés repris, jamais soi-même) : acceptée en récupération, en heures payées (si l'établissement l'autorise, **non par défaut**, plafond mensuel facultatif), en partie (durée retenue), ou refusée (motif obligatoire) ; information de l'agent dans « Aujourd'hui » | — |
| Récupérations et solde | L'agent demande une récupération dans la limite de son disponible ; solde par agent et par année = acceptées en récupération − récupérations validées + corrections ; correction du solde par le validateur (motif obligatoire, ex. reprise du logiciel), le calcul restant affiché | — |
| Logiciel de gestion du temps | Étape « Enregistrée » après la décision (désactivable), confirmée par les rôles choisis (cadre et secrétaire par défaut) ; Tessera ne calcule pas la paie et le logiciel reste la référence | — |
| Totaux et export | Par agent (récupération, payées), par mois, par motif ; export CSV (`U.exporter('registres', …)`) | — |
| Réglages | `heures` = { motifs, paiement, plafondMensuel, etapeGtt, rolesGtt, validateurs } ; Administration → Heures supplémentaires ; socle, libellé du journal, groupe d'export, jeu de formation | `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Démonstration | Fonction activée sur accord hiérarchique ; heures acceptées (dont en partie), à valider, refusées, annulées, enregistrées ; récupérations validée et demandée ; correction de solde ; heures du cadre à valider par le cadre supérieur | `demo.js` |
| Tests et parcours | `tests/heures.test.js` ; parcours : déclaration, acceptation en partie, enregistrement, soldes, totaux, réglages | `tests/ecrans/parcours.py` |
| À valider | Ressources humaines : paiement des heures dans Tessera ou non, plafond, motifs ; délégué : durée de conservation des déclarations ; lien avec le logiciel de gestion du temps (export à son format, plus tard) |

## Version 0.65.1 (branche `heures-prevu`, 15 novembre 2026) : heures en plus ou en moins d'après l'horaire prévu

Correction du porteur du 15 novembre 2026 : l'agent déclare l'**horaire prévu** (raccourcis : postes du service) puis l'**horaire réellement effectué** ; l'écart donne les **h+ ou les h−**. Motifs proposés dans une liste, avec possibilité d'**écrire un autre motif**. Les **h+ payées** impactent la paie : le supérieur qui les valide les saisit **en priorité** dans le logiciel de gestion du temps.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Déclaration | Date, horaire prévu (boutons des postes, ou « Repos (rappel) » : prévu compté zéro), horaire effectué ; écart affiché en direct (« Heures en plus : +1 h 15 », « Heures en moins : −1 h 30 ») et contrôlé ; saisie `HEURES_DECLARATION` enrichie (`prevuDebut`, `prevuFin`, `repos`, `poste`, `motifLibre`, `minutes` signé) | `module-heures.js`, `ui-heures.js`, `app.css` |
| Postes | Réglage `heures.postes` { '*', <service> } (« libellé;début;fin ») ; sans réglage : postes de l'établissement, sinon postes de surveillance du service (`periodesDe`) | `module-heures.js` (`postesDe`), Administration → Heures supplémentaires |
| Motifs | Liste par défaut revue (dont départ anticipé ou arrivée tardive, à la demande de l'agent ou du service ; accompagnement d'un patient) ; « Autre motif (à écrire)… » remplace « Autre » | — |
| Heures en moins | Validées (« déduites » du solde, en partie possible) ou refusées ; jamais en récupération ni payées ; colonne « Heures en moins » du solde, « En moins » des totaux, « Heures en moins » de l'export | statut `deduit` |
| Heures payées prioritaires | En tête de la liste « À enregistrer » du validateur qui les a acceptées, badge « Prioritaire : paie », information rouge dans « Aujourd'hui », message à la décision ; le validateur peut les confirmer même si l'étape est désactivée ou si son rôle n'est pas parmi ceux qui confirment (les médecins chefs et le directeur des soins reçoivent ce droit) | `aEnregistrer(…, moi)`, `controler` |
| Démonstration, tests, parcours | Jeu revu (prévu / effectué, repos, motif libre, h− à valider et déduites, h+ payées à saisir en priorité) ; tests ; parcours : raccourci de poste, écart, motif libre, h− validées, priorité des heures payées | `demo.js`, `tests/heures.test.js`, `tests/ecrans/parcours.py` |
| À valider | Ressources humaines : traitement des heures en moins (déduction du solde, ou autre règle) ; postes et horaires de référence du service |

## Version 0.65.2 (branche `heures-soldes`, 15 novembre 2026) : soldes h+, h− et h+P

Précision du porteur du 15 novembre 2026 : les **h− ne sont pas déduites de la paie**, ce sont des récupérations de temps de travail. On tient le **solde des h−** et le **solde des h+** ; leur **différence s'ajoute au temps de travail annuel ou s'en soustrait**. Les **h+ payées (« h+P »)** sont comptées à part et n'entrent pas dans le temps de travail annuel. (Remplace la formulation « déduites du solde » de la 0.65.1.)

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Soldes de l'agent | Solde des h+, solde des h− (dont récupérations validées), corrections du cadre, **différence sur le temps de travail annuel** (+ en vert, − en rouge), récupérations demandées, **h+P comptées à part** ; `solde()` renvoie { plus, moins, moinsDeclarees, recuperees, demandees, payees, corrections, calcule, solde, disponible } | `module-heures.js`, `ui-heures.js`, `app.css` |
| Décisions | h+ « Valider en h+ » (temps de travail annuel) ou « Valider en h+ payées » (h+P, hors temps de travail annuel) ; h− « Valider en h− » (statut `moins`, ex-`deduit`) | — |
| Récupérations | Comptent en h− ; plus de blocage sur le solde (la différence peut devenir négative, imputée sur le temps de travail annuel) ; la différence actuelle est affichée à la demande | `controler` |
| Totaux | Par agent : h+, h− (dont récupérations), différence, h+P ; par mois : lignes h+, h−, h+P ; par motif, récupérations comprises | `totaux()` |
| Export | Nature : « Heures en plus (h+) », « Heures en plus payées (h+P) », « Heures en moins (h−) », « Récupération (h−) » | `lignesExport()` |
| À valider | Ressources humaines : faut-il limiter les récupérations au solde (aujourd'hui non bloquant) ; remise à zéro ou report de la différence en fin d'année |

## Version 0.65.3 (branche `heures-annee`, 15 novembre 2026)

Décisions du porteur du 15 novembre 2026 : les récupérations **ne sont pas bloquées** par le solde ; la différence h+ − h− est **remise à zéro en fin d'année** (année civile, sans report). Soldes calculés par année (corrections comprises), mention à l'écran « Mes heures » ; test ajouté. Points « À valider » de la 0.65.2 tranchés.

## Version 0.66.0 (branche `entretiens`, 15 novembre 2026) : entretiens des agents (phase 4, lot F)

Décisions du porteur du 15 novembre 2026 : entretiens lus par **le cadre de l'agent seul**, qui **choisit de les partager** avec un ou plusieurs supérieurs ; partage avec **l'agent au choix du cadre** (entretiens de suivi ou de recadrage), **signature de l'agent** possible ; **retrait du droit d'accès** possible quand des éléments concernent d'autres agents ; types par défaut : recadrage, retour d'absence ou reprise, intégration ou fin de période (plus « Entretien de suivi »), **autres types écrits par le cadre**.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Où | Module Équipe, onglet « Entretiens » (masqué tant que la fonction est désactivée : onglet `visible(config)`, nouveau mécanisme du socle) | `module-equipe.js`, `ui-entretiens.js`, `ui.js`, `index.html`, `app.css` |
| Saisies | `ENTRETIEN_AGENT` { id, env, signataire }, `ENTRETIEN_AGENT_MAJ` (auteur seul : contenu ou partage), `ENTRETIEN_AGENT_SIGNATURE` { id, env des observations } (l'agent à qui la signature est demandée, une fois par version) | `module-equipe.js` |
| Chiffrement | Tout le contenu (agent, date, type, présents, compte rendu, suites, partage, retrait du droit d'accès) dans une enveloppe pour les clés de liste `t-a.<compte>` de l'auteur, des supérieurs choisis et de l'agent s'il est partagé ; l'administrateur n'ouvre pas ; un autre cadre du service non plus. Métadonnées en clair : identifiant, auteur, dates, signataire, et les noms des clés lectrices (donc l'agent si l'entretien est partagé avec lui) : **à présenter au responsable de la sécurité informatique** | `session.chiffrerEnveloppe` |
| Qui écrit | Le validateur de l'agent (règle et réglage des validateurs des Congés) : cadre pour les IDE, AS, secrétaires ; cadre supérieur pour les cadres… Droits : cadre, cadre supérieur, directeur des soins, médecins chefs | `menePour` |
| Agent | Onglet « Entretiens » : « À signer » (lecture, observations, case « J'ai pris connaissance », la signature ne vaut pas accord) et « Mes entretiens partagés avec moi » ; information dans « Aujourd'hui » et pastille | — |
| Droit d'accès | Case « Retirer de l'export du droit d'accès » avec motif ; **l'export du droit d'accès des agents reste à construire** (le retrait y sera appliqué) | — |
| Soumis à avis | Fonction « entretiens » de l'onglet Validations (délégué à la protection des données, ressources humaines, représentants du personnel), **livrée désactivée** | `validations.js` |
| Démonstration, tests, parcours | Entretien d'intégration, recadrage retiré du droit d'accès, entretien du cadre connecté mené par le cadre supérieur (fictif) à signer ; `tests/entretiens.test.js` (chiffrement de bout en bout : auteur, supérieur, agent, autre cadre, administrateur) ; parcours | `demo.js` |
| À valider | Ressources humaines et délégué : frontière avec le dossier administratif de l'agent, durée de conservation, inscription au registre ; responsable de la sécurité informatique : métadonnées en clair ; export du droit d'accès des agents |

## Évolutions futures mises à jour (15 novembre 2026, sans changement de version)

Décisions du porteur du 15 novembre 2026 : fichiers joints et photos des demandes de travaux (D) **retirés de la phase 4**, remis à « Plus tard » ; **export du droit d'accès des agents** ajouté aux évolutions futures (lot F). Fichier : `docs/evolutions-futures.md`.

## Version 0.67.0 (branche `roles-services`, 15 novembre 2026) : rôles selon le service (phase 5, lot E)

Décisions du porteur du 15 novembre 2026 : avec « Tous les services », **les droits de chaque saisie sont ceux du service qu'elle concerne** (l'affichage cumule) ; réglage par **l'administrateur et le cadre du service** (le cadre ne donne pas un rôle supérieur au sien). Met à jour `CLAUDE.md` § 3 (« Rôle selon le service : prévu dans le modèle de données, écran plus tard ») et `docs/architecture.md` § 5, et retire ce point des évolutions futures (lot E).

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Réglage | `rolesServices` = { <compte>: { <service>: [rôles de service] } } (journal du socle, exclu de l'export des réglages, libellé du journal, jeu de formation) ; remplace les rôles de service du compte dans ce service seulement ; les rôles d'établissement (administrateur, directeur des soins, administrateur de garde) restent valables partout ; cadre supérieur : rôle Cadre ajouté | `roles-services.js`, `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Droits | Rôles du service affiché (`session.serviceCourant`, tenu par l'interface) ; « Tous les services » : ensemble des rôles pour l'affichage ; à chaque saisie, contrôle avec les rôles du compte dans chacun des services visés (`saisies.cibles` du module) : « Votre rôle dans le service … ne permet pas cette action » ; contrôles des modules (`controler`) faits avec le compte, et les autres comptes, vus dans ce service | `session.js` (`controlerRolesService`, `controlerModule`, `compteEffectif`) |
| Clés | Remises selon l'ensemble des rôles du compte (cloisonnement entre services par l'interface, décision antérieure) ; fenêtres des modules selon l'ensemble des rôles ; remise à la prochaine connexion d'un administrateur | `comptesPourClesAvec`, `modulesAccessibles` |
| Qui règle | Administrateur : tous les rôles de service ; cadre : agents de ses services, rôles IDE, aide-soignant, secrétaire, intervenant, jamais les siens ni un réglage qui contient un rôle qu'il n'attribue pas | `RS.controler`, `permisPourSoi` (CONFIG `rolesServices`) |
| Écrans | Fenêtre « Rôles par service » : depuis la fiche du compte (administrateur, compte de plusieurs services) et l'annuaire de l'Équipe (bouton, rôles propres rappelés au survol) | `ui-roles-services.js`, `ui.js`, `ui-equipe.js` |
| Tests, parcours | `tests/roles-services.test.js` (logique ; saisie refusée dans l'Unité 1, permise dans l'Unité 2) ; parcours : réglage par l'annuaire | — |
| Limites, à valider | Les boutons affichés avec « Tous les services » suivent l'ensemble des rôles (la saisie est refusée au besoin, avec un message clair) ; un prêt de droits vaut encore pour tous les services du délégataire ; avis du responsable de la sécurité informatique (le cadre change désormais, indirectement, la remise des clés de ses agents) |

## Version 0.68.0 (branche `acces-clinique`, 15 novembre 2026) : accès réglable aux données cliniques et bris de glace (phase 5, lot G)

Décisions du porteur du 15 novembre 2026 : durée du bris de glace **jusqu'à la fin du poste** (réglable) ; information du **cadre du service du patient**, de **l'administrateur de garde** et du **délégué à la protection des données** (liste exportable, sans compte) ; **accès garanti par l'application et la traçabilité** (pas de clé par patient) ; **relecture mensuelle par le cadre**.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Réglage | `accesClinique` = { '*', <service> : { presents: [rôles limités aux patients présents], bris: { roles (IDE et AS par défaut), duree ('poste' ou minutes) } } } ; Administration → Patients → « Données cliniques » (établissement, ou service affiché) ; libellé du journal, groupe d'export, jeu de formation | `acces-clinique.js`, `ui-acces-clinique.js`, `model.js`, `session.js`, `ui-isocont.js`, `demo.js` |
| Accès | Données ajoutées « donnée clinique » : rôle lecteur réglé donnée par donnée ; rôle « limité aux patients présents » : valeur masquée pour un patient sans séjour en cours dans un de ses services (fiche, Vue d'ensemble, liste des patients) ; l'export du droit d'accès du patient les reprend toutes (`valeurDe(…, { sansAcces })`) | `ui-champs.js`, `ui-patients.js`, `ui-qualite.js` |
| Bris de glace | Fonction « bris-de-glace » de l'onglet Validations (délégué, responsable de la sécurité informatique, direction des soins), **livrée désactivée** ; fiche patient → onglet « Données ajoutées » : « Données cliniques : accès restreint » et bouton « Bris de glace… » (justification d'au moins 10 caractères), données lisibles en lecture seule jusqu'à la fin du poste (postes du service ; 8 h sans poste ; 24 h au plus), « Terminer maintenant » | saisies `BRIS_GLACE`, `BRIS_GLACE_FIN`, `BRIS_GLACE_RELU` du module Patients (contrôle `controler`, permis par le réglage) |
| Clés | La clé propre des données cliniques est aussi remise aux rôles qui peuvent recourir au bris de glace (fonction activée) | `session.js` (`aDroitPour`) |
| Information, relecture | Cadre du service du patient : « Bris de glace à relire » ; administrateur de garde : bris des dernières 24 heures ; fenêtre Patients, onglet « Bris de glace » (visible si la fonction est activée ou s'il y en a) : relecture du mois (relu, commentaire), export CSV pour le délégué, « Mes bris de glace » pour chaque agent | `ui-acces-clinique.js` ; mécanisme d'onglet `visible(config)` étendu à la fenêtre Patients (`ui.js`) |
| Tests, parcours | `tests/acces-clinique.test.js` ; parcours : patient sorti, valeur masquée, bris de glace, relecture | — |
| À valider | Responsable de la sécurité informatique : accès garanti par l'application (la clé est remise aux rôles du bris de glace), justification lisible par les détenteurs de la clé du module Patients ; délégué : relecture, conservation des traces de bris de glace |

## Version 0.69.0 (branche `clinique`, 15 novembre 2026) : données cliniques du séjour (phase 5, lot G)

Décisions du porteur du 15 novembre 2026 : codes CIM en **saisie libre** (liste intégrée : évolutions futures) ; dépendance : **6 variables AVQ** ; notes cliniques écrites et lues par **IDE, cadre, médecin selon les réglages de l'établissement**, **rattachées au séjour** ; pour un patient **déjà hospitalisé, rappel des codes CIM et de la cotation de dépendance précédents** pour référence.

| Élément | Détail | Fichiers |
| --- | --- | --- |
| Module | `clinique` « Données cliniques » (journal `modules\clinique\`, clé propre, remise aussi aux rôles du bris de glace : contrat `clesBrisDeGlace`) ; saisies `CLINIQUE_STAFF` { patientId, sejour, service, cim, motif, projet, avq } (versions gardées), `CLINIQUE_NOTE`, `CLINIQUE_NOTE_RETRAIT` (masquée, motif, auteur ou cadre) ; fourniture `clinique.staff` | `module-clinique.js`, `ui-clinique.js`, `index.html`, `ui.js` (icône), `app.css`, `session.js` |
| Dépendance | Habillage, déplacements et locomotion, alimentation, continence, comportement, relation et communication ; cotées de 1 (autonomie complète) à 4 (assistance totale) ; score de 6 à 24 | — |
| Droits | Accès « Consulter », « Feuille de staff », « Notes » dans Rôles et accès (repère de lecture `CLINIQUE_LECTURE`) ; par défaut IDE, cadre, médecins ; limites communes : patients présents, bris de glace (lecture seule) | — |
| Écrans | Fenêtre « Données cliniques », onglet « Feuille de staff clinique » (patients hospitalisés du service) ; fenêtre du séjour (choix du séjour, rappel du séjour précédent, feuille de staff, notes) ; fiche patient, onglet « Données ajoutées » : bouton « Données cliniques du séjour… » ou « accès restreint » avec bris de glace | `ui-patients.js` |
| Droit d'accès du patient | Feuilles de staff et notes (retirées comprises) reprises dans l'export | `interface.droitAcces` |
| Soumis à avis | Fonction « dossier-clinique » de l'onglet Validations (délégué, responsable de la sécurité informatique, direction des soins et commission médicale), **livrée désactivée** (fenêtre masquée) | `validations.js` |
| Démonstration, tests, parcours | Séjour ancien de P02 renseigné (rappel), feuilles de staff, notes, note retirée ; `tests/clinique.test.js` ; parcours | `demo.js` |
| Évolutions futures | Liste de référence des codes CIM intégrée à l'application (sans connexion sortante) ; colonnes cliniques dans la Vue d'ensemble (fourniture `clinique.staff` prête) |
| À valider | Direction des soins et commission médicale : double saisie avec le DPI ; délégué : analyse d'impact, conservation |

## Corrections à la suite de l'audit du 15 novembre 2026 (versions 0.71.0 à 0.77.0)

*Notes de travail reprises de `docs/a-documenter.md` le 16 novembre 2026, à la mise à jour de la documentation (version 0.77.1).*

### 0.71.0 — Remises de clés confirmées par l'administrateur (15 novembre 2026)

Décision : accord du porteur du 15 novembre 2026, à la suite de l'audit du même jour (constat S1 ; liste des constats : document de projet `claude/audit-2026-11-15-constats.md`).

- **`docs/architecture.md` § 4** : corriger la phrase « au plus la clé d'un module où il a déjà un rôle » (fausse depuis les prêts de droits, 0.31.0, et les rôles par service, 0.67.0). Décrire la règle nouvelle : une clé qu'un compte ne détient pas encore n'est remise d'office que si elle découle d'un acte de l'administrateur dans sa session (`acte`, `approbation`, `nonTenues` dans `session.js` ; option `approuve` de `T.appliquerDroits`, résultat `enAttente`) ; sinon elle attend sa confirmation (`remisesAConfirmer`, `confirmerRemises`). Droits amenés par une lecture du dossier pendant un acte : en attente. Comptes d'intervenants demandés : `demandesComptesAConfirmer`, `confirmerDemandesComptes` (plus de traitement à la connexion). Le rôle d'administrateur ne vient jamais d'un réglage (`comptesPourClesAvec`). « Tout renouveler » : clés détenues rendues, clés en attente toujours en attente. Réinitialisation du mot de passe : clés détenues ou approuvées seulement ; changement par l'agent : clés qu'il tient.
- **`docs/architecture.md` (état du plan)** : signature des saisies par une clé personnelle attestée (correction de fond du constat S1), à inscrire comme étape à venir.
- **`docs/fiche-technique.md`** : § sur la remise des clés et § des limites connues : la remise n'est plus « protégée par l'attestation » seule ; ajouter la confirmation ; limite qui demeure (auteur d'une saisie non prouvé, affichage des rôles modifiable par un réglage forgé dans les modules dont l'agent détient déjà la clé).
- **Saisie nouvelle au journal** : trace `COMPTE` d'action `REMISES_CLES` ({ remises: [{ login, cle, motif }], libelle }) ; libellé ajouté à `LIB_COMPTE` (`ui-isocont.js`).
- **Écrans** : panneau « Clés à remettre » (remplace « Clés à réémettre ») dans *Administration → Réglages généraux → Comptes* ; bandeau de rappel pour l'administrateur ; textes des prêts de droits, des demandes de comptes d'intervenants et des rôles par service. Guides et kit à reprendre : guide de l'administrateur (connexion : vérifier « Clés à remettre »), fiche du responsable de la sécurité informatique (rôles par service réglés par le cadre : remise désormais confirmée).
- **Jeu de démonstration** : remises confirmées d'emblée après la création des clés (`demo.js`).
- **Points à valider par le porteur** : libellés du panneau. *Refus et information du cadre : décidés le 15 novembre 2026, faits en 0.72.0.*


### 0.72.0 — Refus des remises, information du cadre, signature des saisies (15 novembre 2026)

Décisions du porteur du 15 novembre 2026 : « il faut un bouton refus », « il faut prévenir le cadre », « enchaîne sur la signature des saisies » (correction de fond du constat S1 de l'audit).

**Refus et information du cadre**
- **`docs/architecture.md` § 4** (suite du 0.71.0) : refus d'une remise par l'administrateur (`refuserRemises`, `remisesRefusees`, `leverRefusRemises` dans `session.js`) ; un prêt de droits en cause est annulé et marqué refusé (champs `refuse`, `refuseLe`, `refusMotif` de `DL.pret`) ; les autres remises refusées sont inscrites au réglage `remisesRefusees` ({ liste: [{ id, cle, motif, le, par, raison }] }, exclu de l'export des réglages) et ne sont plus proposées jusqu'à la levée du refus. Refus d'une demande de compte d'intervenant : `refuserDemandesComptes` (état « refusée », motif montré au cadre). Remises en attente vues par toute session : `remisesEnAttenteDe(compteId)` (motif, prêts en cause, refus).
- **Saisies nouvelles au journal** : traces `COMPTE` d'action `REMISES_REFUSEES` ({ remises, prets, libelle }) et `REFUS_LEVE` ; réglage `remisesRefusees` (libellé dans `LIB_CONFIG`).
- **Écrans** : boutons « Refuser » (motif facultatif, montré au cadre) dans « Clés à remettre », pour les remises et les demandes de comptes ; tableau « Remises refusées » avec « Lever le refus ». Prêts de droits : état « refusé » avec date et motif, clés « en attente de la confirmation de l'administrateur » ; bandeau « Prêt refusé » (agent absent, remplaçant, auteur du prêt ; huit jours, bouton « Vu ») ; remplaçant prévenu que les données lui seront ouvertes après confirmation ; message après « Prêter » pour un agent qui n'est pas administrateur. Rôles par service : clés en attente ou refusées affichées au cadre dans la fenêtre du compte. Guides et kit à reprendre (guide de l'administrateur, guide du cadre : prêts et rôles par service).

**Signature des saisies**
- **`docs/architecture.md` § 4 et état du plan** ; **`docs/fiche-technique.md`** (mécanisme « existant », limites connues : la limite « auteur non prouvé » du 0.71.0 est levée) : chaque saisie est signée (`sig`, et `sg` quand le signataire diffère de l'auteur) par une clé ECDSA P-256 tirée de la clé personnelle de l'agent (`C.paireSignatureDepuisOctets`, rien n'est stocké en plus) ; clés publiques dans `coffre.agents[id].sig` ; attestées par l'administrateur dans l'état signé (`signatures`, `admins`, `saisiesSignees`) ; changement de mot de passe par l'agent : nouvelle clé reliée à la précédente par un lien signé, vérifiable par tous ; création de compte, réinitialisation, « Tout renouveler », compte d'intervenant préparé par le cadre : clé posée et attestée par l'administrateur ; compte d'avant 0.72.0 : clé inscrite à sa connexion avec une preuve tirée du témoin, attestée à la connexion d'un administrateur. Nouveau fichier `app/js/signatures.js` (module du socle, testable sous Node).
- **Vérification à la lecture** (toute session, données réelles) : saisie non signée sous exigence, altérée, signée par une clé inconnue, ou écrite au nom d'un autre par un agent qui n'est pas administrateur : **écartée** (masquée, jamais supprimée), revérifiée quand le coffre change ; seuls les administrateurs écrivent au nom d'un autre (données fictives, imports). Les instantanés mensuels gardent les signatures (une saisie forgée dans un instantané est écartée de même).
- **Exigence** : coffre créé à partir de 0.72.0 : signature exigée dès la création. Coffre plus ancien : saisies non signées acceptées, jusqu'à ce que l'administrateur exige la signature (`exigerSignatures`, possible quand chaque compte actif a une clé attestée ; inscrite dans l'état attesté, jamais retirée ; trace `SIGNATURES_EXIGEES`). Option désactivée par défaut pour l'existant (règle du `CLAUDE.md`), active d'emblée pour un dossier neuf.
- **Écrans** : panneau « Signature des saisies » dans *Administration → Réglages généraux → Sécurité et clés* (exigence, comptes sans clé attestée, clés ajoutées hors de l'outil, saisies écartées avec auteur indiqué, signataire, nature, journal, motif ; bouton « Exiger la signature des saisies ») ; rappel en haut de l'écran pour l'administrateur quand des saisies sont écartées.
- **Tests** : `tests/signatures-saisies.test.js` (réglage écrit au nom d'un autre, saisie non signée, altérée, clé glissée dans le coffre, changement et réinitialisation du mot de passe, coffre d'avant 0.72.0 et exigence, module de vérification) ; `tests/remises-cles.test.js` adapté (les réglages forgés étant désormais écartés, la confirmation des remises est éprouvée avec des réglages réels du cadre) et complété (refus, levée du refus, information du cadre, refus d'une demande de compte).
- **Points à valider** : responsable de la sécurité informatique : clé de signature tirée de la clé personnelle (dérivation HKDF, une clé par usage), attestation par l'administrateur, durée de la fenêtre « clé pas encore attestée » pour les comptes d'avant 0.72.0 ; porteur : exigence à décider pour les dossiers de test existants ; test de charge : vérification d'environ 0,15 ms par saisie (100 000 saisies : une quinzaine de secondes à la première lecture d'un poste).
- **Reste à faire (constat S1)** : contrôle des droits de l'auteur à la lecture — *fait en 0.73.0 pour les réglages*.

### 0.73.0 — Contrôle des droits de l'auteur à la lecture (15 novembre 2026)

Décision : accord du porteur du 15 novembre 2026 (« Ok » à la proposition d'enchaîner), suite de la signature des saisies (constat S1).

- **`docs/architecture.md` § 4** et **`docs/fiche-technique.md`** (limites connues) : un réglage (`CONFIG`, y compris dans un lot) signé par un agent n'est appliqué que si cet agent pouvait l'écrire, d'après les réglages d'avant le changement : administrateur attesté (`admins` de l'état attesté), droit d'écrire les réglages selon ses rôles (prêts en cours et rôles par service compris), ou règle propre au réglage (groupes, rôles par service, prêts, demandes de comptes, médecins, psychologues, réglages ouverts au cadre ou à l'encadrement par un module). Les mêmes règles servent à l'écriture et à la lecture (`permisConfig` dans `session.js`). Les rôles pris en compte sont ceux du compte **à la date du réglage**, d'après les traces signées de l'administrateur (`CREATION`, `CREATION_LOT`, `ROLES`) : un réglage permis le reste après une fin de faisant fonction ou un départ ; un réglage hors droit ne devient pas permis si l'auteur reçoit ensuite le rôle. Les autres comptes cités sont aussi pris tels qu'ils étaient à cette date (`comptesA` : un agent changé de service depuis, un compte d'intervenant créé depuis ne rendent pas le réglage hors droit) ; les délais sont comptés à la date du réglage (`DL.controlerDemandes` reçoit `maintenant` et `lecture`). Saisie non signée (dossier ancien sans exigence) : appliquée comme avant ; mode formation : sans contrôle.
- **Mécanisme** : contrôle posé par la session pendant le recalcul (`SIC.model.definirControleConfig`, `autoriseConfigLue`, `compteA`) ; réglages refusés gardés à part dans l'état (`horsDroit`), jamais supprimés du journal ; `Session.prototype.reglagesHorsDroit()`.
- **Écrans** : panneau « Signature des saisies » complété (réglages écrits sans en avoir le droit : date, auteur, réglage) ; rappel de l'administrateur compté avec les saisies écartées.
- **Tests** : `tests/droits-lecture.test.js` (agent sans droit, même sur son poste ; cadre qui dépasse ses droits — rôle réservé à l'administrateur, prêt des droits d'un autre service ; réglages gardés après un changement de rôles ou un départ ; rôle reçu après coup ; compte d'intervenant créé depuis, agent changé de service) ; parcours des écrans complété.
- **Reste à faire** : même contrôle pour les autres saisies (annulations, saisies des modules, lots) — *fait en 0.74.0*.
- **Point à valider** (responsable de la sécurité informatique) : historique des rôles tiré des traces de l'administrateur ; comptes créés avant ces traces : rôles actuels.

### 0.74.0 — Droits contrôlés à la lecture pour toutes les saisies ; publication sécurisée (15 novembre 2026)

Décision du porteur du 15 novembre 2026 : « Étend le contrôle d'abord, et passe ensuite à la sécurisation de la publication » (constats S1 et S2 de l'audit).

**Contrôle des droits à la lecture : annulations, lots, saisies des modules**
- **`docs/architecture.md` § 3 (contrat des modules)** : nouveau champ `saisies.pourSoiSelonEtat` — types dont la permission « pour soi » (`permisPourSoi`) dépend de l'état du module au moment de la saisie (ex. annuler *sa* demande de congé encore en attente). Tout module qui déclare `permisPourSoi` déclare cette liste (vide si aucune) ; un test le vérifie. Ces types ne peuvent pas être rejoués à la lecture : ils restent contrôlés à l'écriture seulement.
- **`docs/architecture.md` § 4**, **`docs/fiche-technique.md`** : une saisie signée (hors réglages, traités en 0.73.0) n'est appliquée que si son signataire pouvait l'écrire : administrateur attesté ; rôles du compte à la date de la saisie (prêts en cours, rôles par service) selon les droits du module et **les réglages en vigueur à cette date** (`histoConfig` de l'état, `configA`) ; annulation immédiate de sa propre saisie ; fiche qui suit le patient transféré ; saisie « pour soi » rejouable. Tolérance d'un quart d'heure avant et après la date indiquée (écart d'horloge entre postes). Un lot est contrôlé en entier (droit d'importer). Les saisies hors droit sont retirées avant le calcul des états (une annulation hors droit n'annule rien), jamais supprimées ; `Session.prototype.saisiesHorsDroit()`.
- **Acceptées sans contrôle à la lecture (prudence, pour ne jamais masquer une saisie légitime)** : types de `pourSoiSelonEtat`, données ajoutées (`VALEUR`), traces des comptes (`COMPTE`), saisies non signées d'un dossier ancien sans exigence, contrôle en erreur. Les contrôles fins de l'écriture (service de la saisie, activation du module pour le service, règles métier du module) ne sont pas rejoués : le contrôle de lecture porte sur le rôle.
- **Écrans** : panneau « Signature des saisies » (liste « saisie ou réglage écrit sans en avoir le droit » : date, auteur, nature, module).
- **Tests** : `tests/droits-lecture.test.js` complété (saisie d'un module sans le rôle, annulations hors droit, annulation immédiate, transfert, rôle retiré ou reçu ensuite, absence d'un autre agent, lot, contrat des modules).
- **Points à valider** : responsable de la sécurité informatique : liste de ce qui est accepté sans contrôle à la lecture ; porteur : tolérance d'horloge (15 minutes).

**Publication (constat S2)**
- **`CLAUDE.md` § 6.4**, **`docs/fiche-technique.md`** (chaîne de publication), guide de publication : flux `pages.yml` — tâche `tests` bloquante (tests unitaires, empreintes à jour) ; version stable ou bêta retenue seulement si son commit porte une signature vérifiée par GitHub ; quand la version stable ou bêta change, tâche `approbation` dans l'environnement `publication-stable` (relecteur obligatoire à régler par le porteur) ; actions désignées par l'empreinte de leur commit ; droits du jeton donnés tâche par tâche ; `persist-credentials: false`. Nouveau flux `tests.yml` (toute branche hors `main`, `stable`, `beta`, et demandes de fusion).
- **À faire par le porteur sur GitHub (une fois)** : *Settings → Environments → New environment* `publication-stable` → *Required reviewers* : lui-même ; *Settings → Rules → Rulesets* (ou *Branches*) : branches `main`, `stable`, `beta` — interdire l'envoi forcé et la suppression, exiger des commits signés ; étiquettes `v*` : création réservée au porteur.
- **Non fait, à décider par le porteur** : délai minimal en version bêta avant la version stable ; tests du parcours des écrans dans le flux (Playwright, une vingtaine de minutes).

### 0.75.0 — Mots de passe renforcés, second facteur, code de la clé (15 novembre 2026)

Décisions du porteur du 15 novembre 2026 (constat S3 de l'audit) : règle renforcée des mots de passe **appliquée d'office** ; second facteur et code de la clé développés maintenant, **livrés désactivés**.

- **`docs/architecture.md` § 4**, **`docs/fiche-technique.md`** (authentification : passer « à construire » à « existant » ; limites connues), kit (guide de l'administrateur, guide utilisateur : choisir son mot de passe, associer sa clé ; fiche du responsable de la sécurité informatique ; éléments RGPD : mesures de sécurité) :
  - **Règle des mots de passe** (`app/js/mots-de-passe.js`, sans dépendance) : règle renforcée d'après la recommandation de la CNIL pour un mot de passe seul (délibération n° 2022-100 du 21 juillet 2022) — 12 caractères avec les quatre familles, ou 14 avec trois, ou phrase d'au moins 7 mots ; refus des mots de passe courants ou devinables (liste embarquée, identifiant, nom, établissement, suites du clavier, répétitions). Règle simple au choix de l'administrateur (12 caractères, mêmes refus). S'applique aux nouveaux mots de passe (initialisation, changement, mot de passe provisoire saisi à la main) ; les mots de passe en place restent valables jusqu'à leur changement. Contrôle fait par l'écran.
  - **Règles de connexion** : `coffre.connexion` = { regleMdp, secondFacteur: [rôles ou '*'], codeCle }, inscrites dans l'état attesté (`connexion`) ; à chaque signature l'administrateur reprend les règles attestées, jamais celles lues dans le fichier (un coffre modifié hors de l'outil ne lève pas l'exigence). `Session.prototype.reglerConnexion`, `politiqueConnexion`, `etatSecondFacteur` ; trace `CONNEXION_REGLES`.
  - **Second facteur** (mot de passe **et** clé de sécurité) : l'emballage par mot de passe reçoit une seconde enveloppe fermée par le secret PRF de la clé (`cle2`, `C.surEmballer`, `C.deballerDouble`) : il faut la clé pour atteindre l'enveloppe du mot de passe — sans la clé, aucun essai de mot de passe n'est possible, même sur une copie du coffre. À l'association, la clé personnelle est renouvelée (l'ancien emballage de l'historique n'ouvre plus rien) et les clés qui ouvraient seules la session sont retirées. Changement de mot de passe : la clé est redemandée et gardée. Clé perdue : réinitialisation par l'administrateur (mot de passe provisoire), nouvelle association à la connexion suivante. Rôles concernés : écran « Associez une clé de sécurité » avant tout accès (`secondFacteurAEnregistrer`, `activerSecondFacteur`) ; trace `SECOND_FACTEUR`. Un compte tenu aux deux facteurs ne peut pas enregistrer de clé qui ouvrirait seule la session. Le compte de secours garde son code.
  - **Code de la clé exigé** (`codeCle`) : `userVerification: 'required'` à l'enregistrement et à l'usage ; le mode est gardé avec chaque clé (`uv`), le secret PRF d'une clé n'étant pas le même avec et sans vérification de l'utilisateur.
- **Écrans** : panneau « Connexion : mots de passe et second facteur » (*Administration → Réglages généraux → Sécurité et clés*) ; consigne sous les champs de mot de passe ; fenêtre « Changer mon mot de passe » (bouton « Changer et associer une clé de sécurité ») ; fiche de remise du mot de passe provisoire.
- **Tests** : `tests/mots-de-passe.test.js`, `tests/second-facteur.test.js` (clé simulée) ; parcours des écrans avec un authentificateur virtuel du navigateur (extension PRF, code exigé).
- **Fonctions soumises à avis ?** Second facteur et code de la clé : réglages de sécurité, livrés désactivés ; à présenter au responsable de la sécurité informatique (choix des rôles, fourniture des clés, HTTPS). Non rangés dans l'onglet « Validations » (pas de donnée nouvelle) — **à confirmer par le porteur**.
- **Points à valider** : liste des mots de passe courants (courte, embarquée) ; phrase de 7 mots comptée en mots distincts ; sort des mots de passe actuels (pas de changement forcé) ; essai avec une vraie YubiKey (seul l'authentificateur virtuel de Chrome a été essayé) ; plusieurs clés par agent (aujourd'hui une seule clé associée au mot de passe).
- **Script des captures du guide IDE / AS** : mot de passe de démonstration changé (`scripts/captures-guide-ide-as.py`) ; captures non régénérées.

### 0.76.0 — Délai de sept jours compté depuis la décision du juge (16 novembre 2026)

Décisions du porteur du 16 novembre 2026 (constat J2 de l'audit) : la règle « échéances toujours depuis le début de la mesure » venait du classeur V1.3 ; le service calcule lui-même les échéances ; l'ordonnance porte une heure, sinon l'heure de réception par courriel fait foi ; **réglage par établissement, avec note explicative, réglage recommandé par défaut** ; en cas de doute, **l'échéance la plus prudente** ; la contention n'est pas concernée (voulu) ; validation à demander au **greffe du tribunal**, par un **message type inclus dans Tessera**.

- **`docs/consignes-isocont.md` § 3 (règle des échéances JLD)** : remplacer « toujours calculées depuis le début de la mesure, jamais depuis la date des décisions du juge » par : depuis le début de la mesure pour les deux premiers cycles ; pour l'isolement, après deux décisions de maintien (rythme des mesures longues), délai de sept jours compté **aussi** depuis la précédente décision du juge (168 h, saisine 24 h avant), l'échéance la plus proche étant retenue — réglage `casParticuliers.septJours` ('decision' par défaut, 'debut' = méthode du classeur V1.3). Références : art. L. 3222-5-1, II, CSP ; Cass., avis, 6 mars 2024, n° 23-70.017. Décision non saisie : calcul depuis le début de la mesure et avertissement « décision du cycle n à saisir ». Aucune pause retranchée du délai compté depuis la décision.
- **`docs/architecture.md`**, **guide du cadre et guide IDE / AS** (onglet JLD) : mention « 7 j depuis la décision » dans le tableau JLD ; détail de la mesure (échéance depuis la décision, ou avertissement) ; consigne d'heure dans la saisie d'une décision ; *Administration → Cas particuliers* : rubrique « Délai de sept jours » et bouton « Message type au greffe du tribunal… » (texte à copier, aucune donnée de patient, aucun envoi par Tessera).
- **Code** : `rules.echeances(…, options)` et `rules.septJours` ; `M.optionsCas().septJours` ; `M.suiviJLD` (`depuisDecision`, `decisionManquante`) ; `diffMethode` (changement inscrit au journal des méthodes) ; `U.cas.modaleGreffe`, `U.cas.texteGreffe`. Démonstration : isolement long de DELTA (Unité 2) porté à 300 h avec deux maintiens, le second avant la 192e heure.
- **Tests** : `tests/sept-jours.test.js` ; parcours des écrans complété.
- **Points à valider** : réponse du greffe (heure retenue : ordonnance, notification ou réception), à consigner dans « Organisation des envois au JLD » ; ce constat J2 est levé côté code, la validation écrite reste à obtenir.

### 0.77.0 — Points à régler avant les données réelles : S4, S6, S7, S8, S10, J1 (16 novembre 2026)

Décision du porteur du 16 novembre 2026 : corriger S4, S7, S8 et J1, ainsi que S6 et S10, avant les documents des décideurs et la version stable.

- **S4 — Exports en clair** (`docs/fiche-technique.md`, guide de l'administrateur, kit RGPD : mesures de sécurité, fiche du service informatique) : durée de conservation **31 jours par défaut** (`config.exports.conservationJours`, auparavant aucune purge) ; « aucune purge » reste au choix de l'administrateur ; avertissement dans *Sauvegardes et exports* : fichiers en clair, droits du dossier à réserver par le service informatique. Point pour le service informatique : restreindre les droits du sous-dossier des exports (ou le placer sur un partage aux droits plus étroits).
- **S6 — Horloge du poste** (`docs/architecture.md` § 4, fiche technique) : à chaque écriture, la date donnée au fichier par le système de fichiers est comparée à l'horloge du poste (`Dossier.ecrireFichier` → `ecartHorloge`) ; au-delà de 5 minutes, deux fois de suite : bandeau pour l'agent, trace `HORLOGE` une fois par session. Limite : si le partage reprend la date du poste, aucun écart n'est mesurable (rien n'est signalé).
- **S7 — Injection de formule dans les CSV** : nouveau module `app/js/csv.js` (apostrophe devant toute cellule de texte commençant par = + - @ ; nombres et tirets intacts), appliqué à tout CSV exporté (`U.exporter`, `U.telechargerOctets`, `Session.exporter`).
- **S8 — Mots de passe provisoires en CSV** : l'export de la fenêtre des mots de passe provisoires ne contient plus les mots de passe (liste des comptes créés, rangée dans le dossier des exports, catégorie « Comptes créés ») ; les mots de passe ne figurent que sur les fiches imprimées.
- **S10 — Robustesse** : `noyau-journal.saisieSure` écarte toute saisie dont un identifiant vaut « __proto__ », « constructor » ou « prototype » (pollution du prototype des index) ; lecteur de classeurs `xlsx.js` : décompression plafonnée (256 Mo par partie, 512 Mo au total, rapport de 1 000), table de l'archive sans prototype, lignes et colonnes hors des limites d'Excel ignorées.
- **J1 — Désignation du juge** (`docs/consignes-isocont.md` § 10, guides, kit) : réglage `libelleJuge` { court, long } (par défaut « juge » / « magistrat du siège du tribunal judiciaire »), panneau *Isolement et contention → Organisation du module → Désignation du juge* ; « JLD » et « juge des libertés et de la détention » remplacés à l'affichage (`U.affiche` dans `h()`), dans les CSV et dans les PDF (`SIC.pdf.definirTransformation`) ; journal et saisies inchangés ; sigle conservé si l'administrateur écrit « JLD ». Libellés : `M.libelleJuge`, `M.texteJuge` ; groupe d'export « saisie » ; jeu de formation. Les guides et le kit emploient encore « JLD » : à reprendre (captures du guide IDE / AS comprises, script mis à jour).
- **Tests** : `tests/avant-donnees-reelles.test.js`, `tests/horloge.test.js` ; test de la purge des exports adapté.
- **Points à valider** : durée de 31 jours ; désignation courte « juge » (ou « magistrat ») ; seuil d'horloge de 5 minutes.

## Codes CIM groupés, graphiques en PDF et ergonomie (versions 0.78.0 à 0.81.0)

*Notes de travail reprises de `docs/a-documenter.md` le 16 novembre 2026, à la mise à jour de la documentation (version stable 0.81.1).*

### 0.78.0 — 16 novembre 2026 (demandes du porteur du jour)

- **Plusieurs codes CIM dans un seul champ** : `SIC.clinique.separerCim(texte)` (`app/js/module-clinique.js`) → [{ code, libelle }] (50 codes au plus, doublons ignorés, code précédé d'un mot sans séparateur laissé dans le libellé) ; feuille de staff (`app/js/ui-clinique.js`) : zone repliable « Saisir plusieurs codes à la fois », bouton « Séparer en codes », lignes vides remplacées, codes présents non dupliqués. Aucune saisie ni réglage nouveaux. Tests : `tests/cim-graphiques.test.js`. À documenter : `docs/architecture.md` (Données cliniques), guide du module si un guide est écrit.
- **Graphiques en PDF** : `SIC.pdf.Document.prototype.dessin(dessin, options)` (`app/js/pdf.js` : rectangles, traits, lignes brisées, cercles, tracés SVG avec arcs convertis en courbes de Bézier, textes ; cadre élargi pour les textes qui débordent), `segmentsTrace`, `couleurDessin` ; `U.graphiquePdf` (`app/js/ui-graphiques.js` : `svgEnDessin` lit le SVG affiché et ses styles calculés en thème clair, `legendeDe`, `ajouterAuPdf`, `exporter`, `bouton`). Boutons : statistiques d'Isocont (catégorie d'export `statistiques`), fiche patient « Mesures » (heures par mois, frise ; document confidentiel ; catégorie `graphiques`), tableur (chaque graphique, aussi en lecture seule). PDF des statistiques : graphique mensuel ajouté. Nouvelle catégorie d'export « Graphiques » (`LIB_CATEGORIES_EXPORT`). Tests : `tests/cim-graphiques.test.js` ; parcours des écrans : étapes CIM et graphique. À documenter : `docs/fiche-technique.md` (exports : graphiques en PDF, vectoriels, sans image ni bibliothèque), guide utilisateur et guide Isolement et contention (statistiques, fiche patient), guide des documents (tableur).
- Point de vigilance : le PDF d'un graphique de patient est un export nominatif (bandeau « document confidentiel ») ; même régime que les autres exports (purge, droits du sous-dossier).

### 0.79.0 — 16 novembre 2026 (ergonomie, constat E1)

- En-tête sur une rangée : menu « Plus ▾ » (`menuEntete`, `app/js/ui.js`) avec Mot de passe, Exports, Affichage (ancien « Aa »), thème, installation hors réseau, À propos ; Rechercher, Signaler, Verrouiller visibles. Titre de fenêtre et onglets dans `.fenetre-tete`. Messages pour l'agent (`messagesPerso`) : complets dans « Aujourd'hui », repliés ailleurs (`App.messagesOuverts` pour la session). Aucune saisie ni réglage. Parcours et script de captures adaptés (menu).
- À documenter : guides utilisateur (06 : « bouton *Mot de passe* » → menu « Plus » ; Exports ; Affichage), IDE / AS (08 : captures régénérées), installation (03 si un écran y est cité) ; fiche pour les représentants du personnel (19, § 4 ergonomie : E1 fait).

### 0.80.0 — 16 novembre 2026 (ergonomie, constat E3)

- `SIC.ui.confirmer(message, { ok, danger })` (promesse d'un booléen), `SIC.ui.demander(message, valeur)` (promesse du texte ou null), `SIC.ui.alerte(message)` (bandeau non bloquant, dans la fenêtre ouverte s'il y en a une) remplacent `confirm`, `prompt` et `alert` partout (`app/js/ui.js`, styles `.petite-fenetre`, `.zone-alertes`). Fonctions englobantes rendues asynchrones ; boucle des véhicules de l'agenda réécrite ; `verifier` des Salles attendu. `SIC.ui.reponsesAutomatiques(f)` : réponses d'office pour le parcours automatisé des écrans (et le script des captures), sans effet tant qu'il n'est pas appelé. Parcours : étapes de vérification des trois fenêtres.
- Convention de code à ajouter (CLAUDE.md § 5 et `docs/architecture.md`) : ne plus utiliser `alert`, `confirm` ni `prompt` ; passer par `SIC.ui.alerte`, `SIC.ui.confirmer`, `SIC.ui.demander`.

### 0.81.0 — 16 novembre 2026 (ergonomie, constats E2, E4, E5)

- Administration : onglets groupés par thème (`groupesAdmin`, `THEMES_ADMIN`, `app/js/ui.js` ; module inconnu → « Organisation »). Contrastes : `--warn` #875c00 et `--ok` #276b43 en thème clair, `--bad-ink` (pastilles), `--accent-ink` pour l'onglet actif des rubriques, `.ct-*` mêlés à l'encre, opacités d'estompage retirées ; `SIC.ui.encreSur(couleur)` et `SIC.ui.encreSurTeinte(couleur, part)` (encre noire ou blanche sur une couleur choisie). Tailles : plancher de 12 px (`font-size` < .8rem relevées, `small`). Agenda : `aria-label` des éléments commençant par l'heure et le titre.
- Mesure faite par un relevé automatique des écrans (contraste calculé, tailles, noms accessibles) ; reste : mise en page imprimable des transmissions (taille réglée par l'établissement) ; audit d'accessibilité (RGAA) toujours à faire (constat J6).
- À documenter : guide d'installation ou administrateur (onglets d'administration par thème), fiche pour les représentants du personnel (19, § 4 : E2 à E5 faits), fiche projet si l'accessibilité y est citée.

## Versions 0.86.0 et 0.87.0 (17 novembre 2026) — reprises de `docs/a-documenter.md`

### 0.86.0 — Contrôles périodiques (17 novembre 2026)

Décisions du porteur du 17 novembre 2026 : modèles par défaut chariot d'urgence, réfrigérateur à médicaments, sac ou trousse d'urgence (pas de modèle défibrillateur) ; affichage dans l'Agenda et Aujourd'hui ; valeur hors des seuils : écart seulement (pas de second relevé imposé) ; péremptions : alerte avant (30 jours, réglable), écart si dépassée.

- `docs/architecture.md` : module Contrôles (§ 7 sexies) — contrôles périodiques, saisie `CONTROLE_UTILISATION`, fourniture `controles.periodiques` (lue par l'Agenda), réglage `controles[service].periodiques` (cadre pour ses services) ; état du plan (lot K en partie fait).
- `docs/fiche-projet.md` : fonction ajoutée aux contrôles (matériel d'urgence, chaîne du froid).
- Kit : guide du cadre (régler un contrôle périodique), guide IDE / AS (faire un contrôle, signaler une utilisation) ; captures `controles-periodiques`, `controles-periodiques-reglages`.
- Points à valider : modèles et listes à remplacer par la procédure de l'établissement (pharmacie, référent du matériel d'urgence) ; seuils de température ; conservation du registre (celle des contrôles des CSI).

### 0.87.0 — Audits internes (17 novembre 2026)

Décisions du porteur du 17 novembre 2026 : audits seuls (plans d'action plus tard ; écarts vers « Mes tâches ») ; grilles par défaut : circuit du médicament, tenue du dossier, isolement et contention ; une grille remplie une fois par audit ; auditeurs : le cadre et les agents qu'il désigne.

- `docs/architecture.md` : nouveau module `audits` (§ 7 sexies) — journal `modules\audits\`, clé propre, désactivé par défaut ; saisies `AUDIT`, `AUDIT_ANNULE` ; réglage `audits` (`'*'` : grilles de l'établissement ; service : grilles et auditeurs, réglé par le cadre) ; fonction soumise à avis `audit-dossier` ; élément rattachable `audits/audit` (Mes tâches, messagerie) ; état du plan (lot P en partie fait).
- `docs/fiche-projet.md` : module Audits internes.
- `docs/fiche-technique.md` : module (clé propre, référence du séjour sans nom).
- Kit : document du délégué à la protection des données et de la direction des soins (`kit/13`, `kit/17`) — audit de la tenue du dossier : finalité, référence pseudonyme, conservation ; guide du cadre (grilles, auditeurs, résultats) ; captures `audits`, `audits-resultats`.
- Points à valider : grilles à remplacer par celles de l'établissement (pharmacie, qualité, référent isolement et contention) ; audit du dossier (avis) ; durée de conservation des audits.
- `CLAUDE.md` : § 1 (liste des modules : Audits internes) et § 7 (fonction soumise à avis « audit-dossier » : délégué à la protection des données, direction des soins et commission médicale).

## Versions 0.88.0 et 0.88.1 (17 et 23 novembre 2026) — reprises de `docs/a-documenter.md`

### 0.88.0 — Audits : import d'un tableau mensuel, évolution sur l'année (17 novembre 2026)

Demande du porteur du 17 novembre 2026 : importer le tableau d'audit mensuel tenu par le service (classeur de synthèse) sans reprendre le fichier ni ses données, et rendre les résultats sur l'année en graphiques.

- `docs/architecture.md` § 7 nonies : modes des critères (`reponse`, `ratio`, `indicateur`), taux d'un audit = moyenne des critères évalués ; import (`lireSynthese`, `preparerImport`, `grilleDepuisSynthese`, `correspondance` dans `module-audits.js` ; fichier lu dans le navigateur, jamais copié ; `origine`, `fichier`) ; résultats sur l'année (`resultats(st, { annee })`, `parPeriode`, `indicateurs`) ; graphiques par `SIC.tableur.dessinGraphique` (options `yMax`, `etiquettes`) et `U.tableur.svgGraphique`.
- `docs/fiche-projet.md` : import des tableaux d'audit existants, graphiques de l'année.
- Kit : guide de l'utilisateur (importer un tableau d'audit, évolution sur l'année) ; capture `audits-annee` (parcours des écrans).
- Points à valider : date retenue pour un mois importé (le 1er) ; seuils des couleurs (90 % et 70 %).

### 0.88.1 — Application sur le partage : code protégé, mises à jour contrôlées (23 novembre 2026)

Demande du porteur du 23 novembre 2026, dans la réflexion sur une version limitée au service ou au pôle, hébergée sur le partage réseau sans serveur web ni installation : protéger le code contre toute modification par les agents, et fournir un script de mise à jour.

- Scripts `kit/outils/mettre-a-jour-outil.ps1` (site publié, archive ou dossier ; contrôle SHA-256 de chaque fichier, fichier en trop refusé, empreinte attendue de la liste facultative, version plus ancienne refusée sauf `-Forcer`, copie contrôlée puis échange des dossiers, droits NTFS repris, `app.ancien` et `-Revenir`, `-Simulation`, copie de référence `reference-empreintes\`, `journal-mises-a-jour.log`) et `kit/outils/verifier-outil.ps1` (contrôle quotidien par rapport à la référence, `journal-controles.log`, journal *Application* de Windows : 1000, 1001, 1002). Compatibles Windows PowerShell 5.1 et PowerShell 7 ; essayés sous PowerShell 7 seulement.
- Guide d'installation § 3 bis ; fiches `kit/14` et `kit/15` ; fiche technique (modes d'hébergement) ; `tests/outils-partage.test.js`.
- Points à valider : essai sur un poste Windows et un vrai partage (Windows PowerShell 5.1, droits NTFS, journal Windows) ; groupe et compte de mise à jour ; tâche planifiée du contrôle ; audit des écritures.

### 0.88.2 — Mise à jour en un double-clic (23 novembre 2026)

Demande du porteur du 23 novembre 2026 : exécuter directement le script depuis le dossier de Tessera sur le partage. Lanceur `kit/outils/mettre-a-jour-tessera.cmd` (vérification `-Simulation`, confirmation `choice`, installation) ; dossier `app` situé à côté du script par défaut (`$PSScriptRoot`), première installation confirmée ; `.gitattributes` (CRLF des `.cmd`). Point à valider : essai du lanceur sur un poste Windows, depuis le partage, avec *Exécuter en tant qu'autre utilisateur*.

### 0.88.3 — Actions GitHub pour Node.js 24 (23 novembre 2026)

Avertissement « Node.js 20 is deprecated » relevé par le porteur lors de la publication de la 0.88.2. Actions du flux passées à leurs versions pour Node.js 24, toujours épinglées par empreinte de commit (`checkout` 7.0.1, `setup-node` 7.1.0, `configure-pages` 6.0.0, `upload-pages-artifact` 5.0.0 avec `include-hidden-files`, `deploy-pages` 5.0.1) ; tests du flux sous Node.js 22 ; cache de `setup-node` désactivé.

### 0.88.4 — Évolutions futures nettoyées (23 novembre 2026)

Demande du porteur du 23 novembre 2026 : retirer de `docs/evolutions-futures.md` ce qui est déjà fait. Document ramené de 592 à environ 380 lignes ; restent les reliquats (graphiques dans l'export et l'import Excel, référents par domaine, administrateur de garde limité à ses gardes, notes libres du cadre, plans d'action reliés aux écarts d'audit), les pistes « plus tard » et les lots écartés.

## Versions 0.89.0 à 0.95.0 (23 au 26 novembre 2026) — reprises de `docs/a-documenter.md`

Reprises dans les documents de référence le 26 novembre 2026 (`docs/architecture.md` § 7 decies, § 10 à 12 ; fiche technique ; fiche projet ; kit : guides 03, 06, 10, fiches 13 à 15, éléments RGPD) ; détail ci-dessous, tel que noté au fil des versions.

### 0.89.0 — Documents : fichiers joints, import, étiquetage, rattachement et export en lots (23 novembre 2026)

Demande du porteur du 23 novembre 2026 : ajouter des documents par lots (Word, Excel, PDF…), les étiqueter, les associer à un agent sans les lui partager, les exporter par lots. Choix du porteur : Word, Excel et CSV convertis en documents modifiables, les autres fichiers gardés tels quels ; export au format choisi à chaque export ; documents associés à un agent visibles des seules personnes avec qui ils sont partagés (comme aujourd'hui).

- **`docs/architecture.md`** (module Documents) : genre `fichier` (`GENRES`), contenu `{ genre: 'fichier', nom, type, taille, empreinte (SHA-256), piece, g }` (`contenuFichier`) ; octets chiffrés par la clé du document (`Session.chiffrerFichierDocument`, données additionnelles `docf:<doc>:<g>`), puis rangés avec les pièces du module (`enregistrerPiece('documents')`, `modules\documents\pieces\`) : double chiffrement, aucune nouvelle saisie (DOC + DOC_VERSION) ; empreinte vérifiée à la lecture ; `sortImport`, `affichable`, `nomFichierSur`, `nomsUniques` ; réglages `documents.fichierMaxMo` (1 à 50, 20 par défaut) et `documents.typesFichiers` (liste par défaut `TYPES_FICHIERS`) ; classement en lots (`U.classement.selecteur`, `classerLot`).
- **Fonction soumise à avis** `documents-fichiers` (onglet « Validations » ; délégué à la protection des données, responsable de la sécurité informatique), **livrée désactivée** : désactivée, l'import en lots convertit seulement Word, Excel et CSV ; fichiers déjà déposés conservés et lisibles.
- **Interface** : « Importer des fichiers… » (liste et fiche d'un agent, d'un patient, d'une salle) — un seul fichier Word, Excel ou CSV garde l'import détaillé ; plusieurs fichiers : tableau du sort de chaque fichier, conversion (case à cocher), rattachement commun (agent, patient, salle ; aucun partage), étiquettes et dossier personnels, documents privés. Fenêtre du fichier joint : titre, rattachements, Afficher (images, PDF), Télécharger (droit d'export, DOC_EXPORT), Partager, Classer, Corbeille. Cases de sélection dans les listes, barre « N document(s) sélectionné(s) » : Exporter… (ZIP, format modifiable ou PDF, fichiers joints tels quels, un DOC_EXPORT par document, dossier des exports), Étiqueter…, Rattacher… (nouvelle version de chaque document modifiable). Administration → Documents : taille et types des fichiers joints.
- **`docs/fiche-technique.md`** : fichiers joints du module Documents (chiffrement par la clé du document puis du module, pièces hors saisies, aucune connexion, PDF affiché dans un nouvel onglet par adresse locale `blob:` comme la messagerie, images en `data:`), place occupée sur le partage.
- **Kit** : guide de l'utilisateur (import en lots, fichiers joints, sélection et export en lots) ; fiches du délégué à la protection des données et du responsable de la sécurité informatique (`kit/13`, `kit/14`) : nouvelle fonction soumise à avis ; kit RGPD (traitement du module Documents : fichiers joints).
- **Points à valider** (`CLAUDE.md` § 7) : activation des fichiers joints (délégué, responsable de la sécurité informatique) ; taille maximale et types par défaut ; durée de conservation des fichiers joints ; documents concernant des agents (frontière avec le dossier administratif, ressources humaines).
- Démonstration : attestation PDF rattachée à un agent (privée), plan en image partagé avec le service ; fonction activée sur accord hiérarchique. Tests : `tests/documents.test.js` (2 tests) ; parcours des écrans complété (`documents-export-lot`, `documents-fichier-joint`).

### 0.90.0 — Passages, cases et pages d'un document liés aux tâches et à l'agenda ; tâches partagées (23 novembre 2026)

Demande du porteur du 23 novembre 2026 : sélectionner des éléments d'un fichier et les lier à une tâche existante ou à créer, et faire de même avec les événements de l'agenda. Choix du porteur : les trois sortes d'éléments (passage d'un texte, cases d'un tableur, page d'un fichier joint) ; tâches personnelles, tâches du service (et de l'équipe), et tâches partagées avec une ou plusieurs personnes.

- **`docs/architecture.md`** :
  - Documents : **repères** (`an`, identifiant `an…`) portés par les morceaux de texte (`run.an`) et par les cases du tableur (`case.an`, 5 au plus, suivent les lignes et colonnes insérées) ; `ancres`, `retirerAncre`, `ancrerCases` ; aucun repère dans les fichiers joints (lien par numéro de page) ; repères non exportés (Word, PDF), non imprimés.
  - Élément lié commun (`SIC.agenda.lien`, `liens`, 20 au plus) : `{ module, genre, id, service, ancre, page, libelle }` ; genre `extrait` pour un passage, des cases ou une page ; **jamais le texte du passage** ; adaptateur `documents` de la messagerie (`resoudre`, `ouvrir` avec repère ou page).
  - Agenda : champ `liens` des événements (`RDV`, communs à toutes les dates) et des tâches du service et de l'équipe (`TACHE`, `TACHE_EQUIPE`) ; nouvelle saisie **`TACHE_PARTAGEE`** `{ id (TS…), participants (en clair, 2 à 20), env (enveloppe chiffrée pour la clé de liste de chaque participant), supprime }`, modifiée par ses seuls participants (contrôle à l'écriture, saisie d'un non-participant ignorée à la lecture) ; `tachesPartagees`.
  - Mes tâches : plusieurs éléments liés (`elements`, ancien `element` repris), partage (la tâche devient `TACHE_PARTAGEE`, chiffrée pour les participants ; faite pour tous, avec le nom de qui l'a cochée ; quitter ; seul participant restant : tâche redevenue personnelle).
  - Interface `ui-liens.js` : `U.liens.modaleLier` (« Lier à… » : nouvelle tâche personnelle ou partagée, tâche existante, nouvelle tâche de l'équipe ou du service, tâche existante de l'équipe ou du service, nouvel événement, événement existant), `zone` (éléments liés d'une tâche ou d'un événement), `liesA`, `modaleLiensAncre`, `modaleLiensDocument`.
- **`docs/fiche-technique.md`** : tâches partagées (enveloppe chiffrée pour les clés de liste des participants ; métadonnée en clair : qui partage une tâche) ; liens sans contenu.
- **Kit** : guide de l'utilisateur (Documents : « Lier à… », « Liens », passages surlignés, Alt + clic sur un passage ; Mes tâches : éléments liés, partage ; Agenda : éléments liés des événements et des tâches) ; fiche du responsable de la sécurité informatique et du délégué à la protection des données (participants d'une tâche partagée visibles des agents de l'Agenda).
- **Points à valider** (`CLAUDE.md` § 7) : participants d'une tâche partagée connus des autres agents de l'Agenda (métadonnée) ; repère restant dans un document après la suppression d'une tâche (retrait possible par qui peut modifier le document).
- Démonstration : compte rendu de réunion avec deux passages repérés, liés à une tâche personnelle, une tâche de l'équipe et un événement. Tests : `tests/documents.test.js` (repères), `tests/mes-taches.test.js` (tâches partagées, liens) ; parcours des écrans complété (`documents-liens`, `documents-lier`).

### 0.91.0 — « Lier à… » : créer ou ajouter à ; titre, date et heure repris du texte (24 novembre 2026)

Demande du porteur du 24 novembre 2026 : pour les tâches et pour l'agenda, un bouton « Créer » et un bouton « Ajouter à » ; à la création, le titre d'une tâche reprend le texte sélectionné ; pour un événement, la date (et l'heure) trouvées dans le texte sélectionné sont reprises, et le reste du texte devient le titre.

- **`docs/architecture.md`** : `app/js/dates-texte.js` (`SIC.datesTexte.extraire(texte, maintenant)` → `{ debut, fin, heure, titre }`) : dates numériques (JJ/MM/AAAA, JJ/MM/AA, JJ/MM, JJ.MM.AAAA, AAAA-MM-JJ), en lettres (« 3 décembre 2026 », « 1er déc. », jour de la semaine facultatif), « aujourd'hui », « demain », « après-demain » ; heures « 14h », « 14 h 30 », « 14:30 » ; plages « de 14h à 15h30 », « 14h-15h » ; sans année : la prochaine date à venir ; date impossible ignorée ; titre = le reste, sans les mots qui introduisaient la date (« le », « à », « avant »…), ni la numérotation de liste. Sans heure : 10 h, heure du préréglage du type d'événement possible.
- **Interface** (`ui-liens.js`) : rubrique **Tâches** (« Créer une tâche » avec le choix du type : la mienne, personnelle ou partagée / de l'équipe / du service ; « Ajouter à la tâche » parmi mes tâches, les tâches partagées, les tâches de l'équipe et du service) et rubrique **Agenda** (« Créer un événement », avec la date et le titre lus dans le texte annoncés ; « Ajouter à l'événement ») ; création : fenêtre de la tâche ou choix du type d'événement, titre et date modifiables avant d'enregistrer. Tableur : le texte des cases sélectionnées (valeurs affichées) sert de texte sélectionné.
- **Correction** : le choix du type d'un nouvel élément de l'agenda fermait la première fenêtre ouverte (par exemple le document) au lieu de la sienne.
- **Rédaction** : le titre repris du texte va dans la tâche ou l'événement (chiffré par la clé de liste pour une tâche personnelle ou partagée, par la clé de l'Agenda pour une tâche de l'équipe, du service ou un événement) : rappel « pas de donnée clinique » dans la fenêtre.
- Démonstration : le compte rendu de réunion contient une date de prochaine réunion. Tests : `tests/dates-texte.test.js` ; parcours des écrans mis à jour.

### 0.92.0 — Synchronisation de Mes tâches et de Mon agenda avec l'agenda de la messagerie (Zimbra, CalDAV) et le téléphone (DAVx5) (24 novembre 2026)

Demande du porteur du 24 novembre 2026 : synchroniser les tâches personnelles avec DAVx5, sans hébergement interne ni export manuel ; l'établissement utilise Zimbra, déjà synchronisable par CalDAV. Choix du porteur : **tâches personnelles et partagées, Mon agenda et les événements partagés** ; **mot de passe mémorisable, redemandé dès qu'il est refusé** (il change régulièrement) ; **adresse du serveur autorisée par le script de mise à jour**.

- **`docs/architecture.md`** :
  - `app/js/caldav.js` (`SIC.caldav`, sans dépendance au navigateur) : lecture des réponses « multistatus » ; client (`Client` : `maison`, `agendas`, `creerAgenda` par MKCALENDAR, `lister` par REPORT calendar-query, `ecrire` par PUT avec If-Match / If-None-Match, `supprimer`), authentification « Basic » sur https, sans cookie ; tâches ↔ VTODO (`ecrireTache`, `lireTache` : titre, échéance avec ou sans heure, rappel par VALARM relatif à l'échéance — jour même, veille, 2 jours, une semaine —, note, faite et date ; éléments liés et partage jamais envoyés) ; `planTaches` (dans les deux sens ; modifiée d'un seul côté : passe de l'autre ; des deux côtés : la plus récente l'emporte ; supprimée d'un côté et inchangée de l'autre : supprimée des deux ; créée sur le téléphone : ajoutée à Mes tâches ; repère des changements par ETag, à défaut par empreinte du contenu) ; `planEvenements` (Mon agenda copié en lecture seule, Tessera fait foi, événements passés laissés en place, ce que l'agent a créé lui-même dans l'agenda « Tessera — agenda » jamais touché) ; `synchroniser` (agendas « Tessera — tâches » et « Tessera — agenda » créés ou retrouvés, recréés s'ils ont été supprimés dans la messagerie, sans rien retirer de Tessera) ; `origines` (adresses autorisées lues dans la règle connect-src de la page) ; `serveurSimule` (tests, démonstration).
  - `app/js/ui-synchro-caldav.js` (`U.synchroCaldav`) : réglages de l'agent dans ses **préférences** (clé `caldav` : adresse, identifiant, choix, agendas, mémoires de synchronisation ; mot de passe facultatif `mdpChiffre`, chiffré par `chiffrerPersonnel('caldav', …)`, clé de liste de l'agent) ; **rien au journal** ; synchronisation 8 s après la connexion puis toutes les 3 minutes (page visible), et « Synchroniser maintenant » ; mot de passe refusé (401, 403) : effacé de la mémoire de la session, fenêtre de saisie ouverte une fois par session (sinon bandeau « Saisir le mot de passe »). Tâches faites depuis plus de 30 jours retirées du téléphone. Événements envoyés : ceux de l'export .ics (`evenementsExport` : agenda, absences, salles), sans identité de patient, des services dont l'export est permis, de J−7 à J+60. Agenda de la messagerie affiché dans Mon agenda (J−14 à J+120), en mémoire seulement, masquable.
  - `ui-mes-taches.js` : `U.mesTaches.pourSynchro` (`lister` → toutes les tâches déchiffrées, `enregistrer`, `creer`, `retirer` : quitter pour une tâche partagée).
  - Fonction soumise à avis **`synchro-caldav`** (délégué à la protection des données, responsable de la sécurité informatique, service informatique), livrée désactivée.
- **`docs/fiche-technique.md`** : connexion sortante possible vers **un seul** serveur de l'établissement, ajoutée sur place à la règle `connect-src` par le script de mise à jour (le dépôt public garde `connect-src 'none'`) ; échanges entre origines à régler sur le serveur de messagerie (en-têtes CORS, origine `null` pour une copie ouverte depuis le partage) ; mot de passe de la messagerie chiffré par la clé de liste s'il est mémorisé ; copie des tâches sur le serveur de messagerie et le téléphone.
- **Outils** (`kit/outils/mettre-a-jour-outil.ps1`, `verifier-outil.ps1`) : paramètres `-Zimbra` (trois adresses https au plus, réduites à leur origine) et `-SansZimbra` ; adaptation appliquée à la copie `app.nouveau` après le contrôle de la version publiée, puis contrôlée ; `reference-empreintes\ADAPTATION-LOCALE.txt` (lignes `connexion https://…`), reprise aux mises à jour suivantes ; `index.html` contrôlé une fois la règle remise à `'none'`, et adresses autorisées comparées à celles notées (écart signalé par le contrôle quotidien) ; `-Revenir` reprend les adresses de la version précédente. Guide d'installation **§ 3 ter** écrit (24 novembre 2026).
- **Kit** : guide de l'utilisateur (Mes tâches et Mon agenda : synchronisation, DAVx5, applications de tâches compatibles) ; fiches du délégué à la protection des données, du responsable de la sécurité informatique et du service informatique (`kit/13`, `kit/14`, `kit/15`) : nouvelle fonction soumise à avis ; kit RGPD (traitement de l'Agenda : copie vers la messagerie).
- **Points à valider** (`CLAUDE.md` § 7) : activation (délégué, responsable de la sécurité informatique, service informatique) ; mémorisation du mot de passe de la messagerie (chiffré par la clé de liste, dans les préférences de l'agent, hors journal) ; copie des tâches et de Mon agenda sur le serveur de messagerie (hébergé dans l'établissement ou non) et sur le téléphone de l'agent (professionnel ou personnel, verrouillage) ; ouverture de la règle de connexion vers ce seul serveur ; réglage CORS du serveur de messagerie (origine `null` à éviter : copie servie par l'intranet conseillée) ; création des agendas par MKCALENDAR et prise en charge des tâches (VTODO) à vérifier sur la version de Zimbra de l'établissement.
- **Non testé** : un vrai serveur Zimbra et DAVx5 (seul le serveur simulé l'a été), les scripts sous Windows (essayés sous PowerShell 7 Linux).
- Démonstration : fonction activée sur accord hiérarchique ; serveur simulé dans le navigateur (identifiant `agent.demo@chu.fictif`, mot de passe « demo »), agenda déjà rempli de deux rendez-vous fictifs. Tests : `tests/caldav.test.js` (7 tests), `tests/outils-partage.test.js` (adaptation locale) ; parcours des écrans complété (`synchro-messagerie`).

### 0.93.0 — Synchronisation dans les deux sens de l'agenda ; agenda personnel et rendez-vous partagés ; fréquence réglable (24 novembre 2026)

Demande du porteur du 24 novembre 2026 : « la synchronisation doit pouvoir se faire dans les deux sens, et l'intervalle de synchronisation être réglable » (en 0.92.0, Mon agenda partait en lecture seule).

- **`docs/architecture.md`** :
  - Agenda : nouvelles saisies **`RDV_PERSO`** `{ id (RP…), agent, chiffre (clé de liste, usage « rdv ») | supprime }` et **`RDV_PARTAGE`** `{ id (RS…), participants (en clair, 2 à 20), env (enveloppe « rdv:<id> » pour la clé de liste de chaque participant) | supprime }`, sur le modèle des tâches personnelles et partagées (permises pour soi, contrôle à l'écriture, saisie d'un non-participant ignorée à la lecture) ; contenu `{ titre, debut, fin, journee, lieu, note }` ; `rdvPerso`, `rdvPartages` ; libellés du journal (tâches et rendez-vous personnels et partagés, « chiffré »).
  - `app/js/ui-mes-rdv.js` (`U.mesRdv`) : agenda personnel dans **Mon agenda** (bouton « + Rendez-vous », cartes, fenêtre : titre, journée entière, début, fin, lieu, note, partage ; quitter un rendez-vous partagé ; dernier participant : redevient personnel).
  - `caldav.js` : `ecrireEvenement` (UID gardé : celui du téléphone pour un rendez-vous créé sur le téléphone ; idem pour les tâches), `lireEvenement` (journée entière, durée, première date d'un événement répété), `planEvenements` dans les deux sens (modifié d'un seul côté : passe de l'autre ; des deux côtés : le plus récent ; rendez-vous personnel supprimé sur le téléphone : retiré de Tessera ; élément du service supprimé sur le téléphone : remis ; événement créé sur le téléphone dans « Tessera — agenda » : nouveau rendez-vous personnel ; retiré de Tessera : retiré du téléphone ; passé : laissé en place) ; éléments du service : **seul l'horaire revient**, si l'agent peut le modifier (`RDV` pour un élément simple, `OCCURRENCE` pour une date d'un élément répété ; contrôles habituels de l'Agenda) ; titre, lieu, note et éléments non modifiables (absences, salles) remis comme dans Tessera ; résumé : envoyés, reçus, créés, retirés, remis, reportés.
  - `ui-synchro-caldav.js` : **fréquence** choisie par l'agent (`intervalle` : 1, 2, 3, 5, 10, 15, 30 ou 60 minutes, 0 = à la demande seulement ; 3 par défaut ; contrôle toutes les 20 secondes du temps écoulé depuis le dernier essai, page visible), affichée sous Mes tâches et Mon agenda.
- **`docs/fiche-technique.md`**, **kit** (guide de l'utilisateur, fiches `kit/13`, `kit/14`, `kit/15`, kit RGPD) : agenda personnel chiffré ; synchronisation dans les deux sens ; horaire d'un élément du service modifiable depuis le téléphone (mêmes droits que dans Tessera, saisie inscrite au journal au nom de l'agent) ; métadonnée : participants d'un rendez-vous partagé connus des agents de l'Agenda. Guide d'installation § 3 ter mis à jour.
- **Points à valider** (`CLAUDE.md` § 7, complété) : modification de l'horaire d'un élément du service depuis le téléphone ; participants d'un rendez-vous partagé visibles (métadonnée) ; fréquence minimale acceptable pour le serveur de messagerie (aucune limite fixée par l'établissement pour l'instant).
- Démonstration : deux rendez-vous personnels (dont une journée entière) et un rendez-vous partagé. Tests : `tests/caldav.test.js` (VEVENT, agenda dans les deux sens), `tests/mes-taches.test.js` (rendez-vous personnels et partagés) ; parcours des écrans complété (`mon-agenda-rendez-vous`).

### 0.93.1 — Import de la liste des codes CIM : terminologie RDF de l'Agence du numérique en santé (24 novembre 2026)

Signalement du porteur du 24 novembre 2026 : « les CIM-10 ne s'importent pas correctement, la nomenclature ne s'affiche pas quand on entre un code », avec le fichier officiel `terminologie-cim-10-2026-10.rdf` (non ajouté au dépôt ; seule sa structure est décrite).

- Causes : format **RDF / XML (SKOS, OWL)** non lu (seuls la nomenclature de l'ATIH, le JSON « CodeSystem » et les tableaux l'étaient) ; fichier de **44 Mo**, au-delà de la limite de 40 Mo ; et **247 codes perdus** comme faux doublons : la clé de comparaison retirait tous les « + », or `X47.2+0` et `X47.20` sont deux codes distincts.
- **`docs/architecture.md`** (Données cliniques, liste des codes CIM) : `cim.js` lit la terminologie RDF (une `rdf:Description` par code : `skos:notation`, `rdfs:label` en français de préférence, `dc:type` « category » ; chapitres et blocs écartés ; version tirée de `owl:versionInfo`, éditeur de `terms:publisher`) ; taille maximale 120 Mo ; clé de comparaison : point et signe final (dague, astérisque) retirés, « + » au milieu gardé ; saisie de plusieurs codes à la fois : codes avec « + » au milieu reconnus ; libellé d'un code saisi : 300 caractères (120 auparavant ; libellés officiels plus longs). Fichier choisi : `.rdf`, `.xml`, `.owl` acceptés en plus.
- Fichier officiel essayé (sur le poste de travail seulement, jamais dans le dépôt) : 42 496 codes, version 2025, lus en moins d'une seconde ; suggestions et libellé rempli dans la feuille de staff vérifiés dans le navigateur.
- **Kit / guides** : guide de l'utilisateur (`kit/06`, liste des codes CIM) mis à jour le 24 novembre 2026 (format RDF) ; PDF à régénérer.
- Tests : `tests/cim-referentiel.test.js` (extrait RDF fictif ; codes avec « + » ; plusieurs codes à la fois).

### 0.94.0 — Dossier des données fixé par le script de mise à jour ; copie de l'outil sur le poste et cache du navigateur avec une page adaptée (26 novembre 2026)

Demande du porteur du 26 novembre 2026 : fixer, par le script d'installation et de mise à jour, le dossier des données et retirer la possibilité d'en changer. Choix du porteur : **pas de mode démonstration** sur cette copie (le mode formation reste) ; **pas de déblocage par un administrateur** dans Tessera ; le travail hors ligne complet (outil et données) doit rester possible.

- **`docs/architecture.md`** :
  - `app/js/donnees-fixees.js` (`SIC.donneesFixees`) : balise `<meta name="tessera-donnees" content="<creeLe>|<chemin>">` de `index.html` (vide dans la version publiée), lue au chargement ; `lire`, `conforme` (même `creeLe` du coffre), `refus`.
  - `store.js` : `Dossier.donneesFixees()`, `Dossier.prototype.verifierDonneesFixees()` (mêmes données seulement ; dossier vide ou autres données refusés ; coffre abîmé ou absent d'un dossier de données — `coffre-illisible`, `sans-coffre` — laissé à l'écran de restauration) appelée par `choisirReseau` (avant de retenir le dossier sur le poste), `rouvrir`, `ouvrirLocal` et à toute ouverture depuis l'accueil ; `Dossier.demo` refusé.
  - `ui.js` (accueil) : chemin affiché, « Ouvrir le dossier des données… », « Ouvrir une autre copie de ces données… » ; ni autre dossier, ni démonstration, ni déblocage ; `ui-verrou.js` : verrou du poste sans objet (panneau d'information).
  - `sw.js` : `index.html` contrôlé une fois l'adaptation retirée (connect-src, balise des données) — corrige aussi la mise en cache d'une page adaptée par `-Zimbra` (0.92.0).
- **Outils** (`kit/outils`) : `mettre-a-jour-outil.ps1 -Donnees <dossier>` (lit `creeLe` dans `coffre.json`, format `SIC-coffre` exigé ; chemin échappé pour la page) et `-SansDonnees` ; ligne `donnees <creeLe>|<chemin>` dans `ADAPTATION-LOCALE.txt`, reprise ; contrôle de `index.html` (normalisation de la balise) ; version de Tessera trop ancienne (sans la balise) refusée. `verifier-outil.ps1` : dossier fixé comparé à celui noté. **`copie-locale-outil.ps1`** : `index.html` adapté accepté (normalisé) seulement si l'adaptation est celle de `reference-empreintes\ADAPTATION-LOCALE.txt` (paramètre `-Reference`) ; « déjà à jour » compare aussi `index.html` — **corrige un défaut de 0.92.0** : une page adaptée par `-Zimbra` faisait refuser la copie de l'outil sur le poste.
- **Kit** : guide d'installation **§ 3 quater** écrit ; document 10 (travail hors réseau) complété ; à reporter dans les fiches du service informatique et du responsable de la sécurité informatique (`kit/14`, `kit/15`) : dossier des données fixé, limites (désignation une fois par poste ; autre copie de Tessera non concernée ; droits Windows).
- Tests : `tests/donnees-fixees.test.js`, `tests/outils-partage.test.js` ; scripts essayés sous PowerShell 7 (Linux) avec un dossier de données fictif, y compris la copie sur le poste (robocopy simulé) ; accueil vérifié dans le navigateur sur une copie adaptée.

### 0.95.0 — Installation en un seul fichier ; outils mis à jour avec Tessera (26 novembre 2026)

Demande du porteur du 26 novembre 2026 : que le script de mise à jour serve aussi à l'installation et se suffise pour télécharger l'ensemble des fichiers. Choix du porteur : le script **ne pose pas** les droits Windows ; les **outils se mettent à jour** avec Tessera ; le fichier **`.cmd` lance l'installation et télécharge le script**.

- `kit/outils/mettre-a-jour-tessera.cmd` : amorce (adresse `ADRESSE` en tête, stable par défaut) : télécharge `EMPREINTES-OUTILS.txt` et `mettre-a-jour-outil.ps1`, contrôle l'empreinte du script, le range à côté (script déjà présent utilisé si le téléchargement échoue), puis vérification (`-Simulation`), confirmation, installation (`-SansConfirmation`) ; se remplace lui-même en dernier par `mettre-a-jour-tessera.cmd.nouveau` déposé par le script.
- `mettre-a-jour-outil.ps1` : `Mettre-A-Jour-Outils` après l'application (déjà à jour, simulation : compte rendu seulement, installation faite) : outils de la même source (site publié : `<adresse>[beta/]kit/outils/` ; dossier `-Source` ou archive contenant `kit/outils` ou `EMPREINTES-OUTILS.txt`), tous contrôlés, copiés à côté du dossier `app` s'ils ont changé ; jamais bloquant pour l'application ; `-SansOutils`, `-SansConfirmation`.
- `scripts/empreintes.mjs` écrit aussi `kit/outils/EMPREINTES-OUTILS.txt` (« empreinte  nom ») ; flux `tests.yml` et `pages.yml` : liste contrôlée (bloquant) ; `pages.yml` : `kit/outils` publié aussi dans `beta/` et `dev/`.
- **Kit** : guide d'installation § 3 bis réécrit (« un seul fichier, en un double-clic ») ; à reporter dans la fiche du service informatique (`kit/15`) et le README du kit.
- Tests : `tests/outils-partage.test.js` (amorce, liste des outils à jour) ; essai sous PowerShell 7 (Linux) avec un site publié simulé : amorce, première installation, outils remplacés, outil altéré refusé, fichier `.cmd` déposé en `.nouveau`. Non essayé : le fichier `.cmd` lui-même sous Windows.
- Remarque : l'installation en un fichier fonctionne depuis le site publié **une fois cette version publiée** sur le canal visé (les versions antérieures n'ont pas de liste des outils).

## Versions 0.96.0 à 0.100.0 (12 et 13 décembre 2026) — reprises de `docs/a-documenter.md`

Repris dans les documents de référence le 13 décembre 2026 (version 0.100.1) : `docs/architecture.md` (§ 4, § 7 undecies, § 10, § 12), `docs/fiche-technique.md`, `docs/fiche-projet.md`, `docs/cryptographie.md`, kit (`06`, `08` et captures, `14`), `CHANGELOG.md`.

### Version 0.96.0 — présentation de l'interface, barre des modules (12 décembre 2026)

Demande du porteur du 12 décembre 2026 : interface plus soignée et plus professionnelle ; choix de la disposition de la barre des modules (en bas ou à gauche, avec ou sans rétractation automatique) ; menu listant les modules, avec épinglage.

**Fichiers** : `app/css/app.css` (jetons du thème clair et sombre revus, section « Présentation 0.96.0 » en fin de fichier : en-tête, fenêtres, onglets, boutons, champs, tableaux, fenêtres de dialogue, barre des modules), `app/js/barre-modules.js` (`presentation()`, favoris par rôle seulement si l'option est activée), `app/js/ui.js` (barre, menu « Modules », fenêtre « Affichage », pastille de l'agent), `tests/barre-modules.test.js`, `tests/ecrans/parcours.py`.

**Décisions et comportements**
- Barre des modules en dock flottant en bas de l'écran (par défaut, comme avant) ou en colonne à gauche (libellés à côté des icônes). Rétractation automatique (désactivée par défaut) : en bas, la barre se replie en une languette (rouge s'il y a des informations pour l'agent) et se déplie au survol ou au clavier ; à gauche, elle se réduit à une colonne d'icônes et se déplie au survol ou au clavier, au-dessus de la page. Sur un petit écran, la colonne de gauche est toujours une colonne d'icônes.
- Réglage personnel, dans la préférence d'affichage de l'agent (`affichage.barre` : `bas` ou `gauche` ; `affichage.retractable`), qui le suit sur tous les postes ; modifiable dans le menu « Modules » (rubrique « Disposition de la barre ») et dans « Plus › Affichage ». Rien n'est écrit au journal.
- Menu « Modules » désormais toujours présent (il dépendait de l'option de l'établissement « barre des favoris ») : recherche, modules épinglés (ordre modifiable) puis autres modules, bouton « Épingler » / « Désépingler », ouverture d'un module ; Entrée dans la recherche ouvre le premier module trouvé. Le clic droit sur un module de la barre le désépingle, pour tous.
- Option de l'établissement `barreModules.active` : ne décide plus que des **favoris proposés selon le rôle**. Désactivée (par défaut) : tant que l'agent n'a pas fait son choix, sa barre montre tous ses modules, comme avant. Libellé du réglage : « Proposer des favoris selon le rôle de l'agent ».
- En-tête : pastille aux initiales de l'agent, état de la synchronisation en pastille, boutons plus discrets ; une seule rangée sur un écran assez large.

**À mettre à jour**
- `docs/architecture.md` (décision du 7 novembre 2026 : « barre des modules en bas de l'écran ») : barre en bas ou à gauche au choix de l'agent (`CLAUDE.md` § 3 déjà mis à jour).
- `docs/architecture.md` (lot A, barre des favoris) et formation : menu et épinglage ouverts à tous, option de l'établissement limitée aux favoris par rôle ; nouvelles préférences d'affichage (export des réglages non concerné : préférence personnelle).
- Kit : guide pratique IDE / AS et guides qui montrent l'écran (barre des modules, menu « Modules », « Plus › Affichage ») ; **régénérer les captures** (`python3 scripts/captures-guide-ide-as.py`) et les PDF.
- `CHANGELOG.md` : entrée 0.96.0.

### Version 0.96.1 — publication par demande de fusion, tests sur GitHub (12 décembre 2026)

Décisions du porteur du 12 décembre 2026 : tests faits au maximum sur GitHub pour économiser les crédits ; « pour le moment », publication directe depuis `main`, chaque modification arrivant par une demande de fusion validée par le porteur en « Squash and merge » ; commits des branches toujours signés au nom du porteur ; la 0.96.0 publiée en production par la première demande de fusion.

**Fichiers** : `.github/workflows/ecrans.yml` (tâche « ecrans » exigée pour fusionner : parcours des écrans sur chaque demande de fusion, captures en artefact « captures-ecrans » gardées 14 jours), `.github/workflows/pages.yml` (production = `main` tant que la variable `PRODUCTION_DEPUIS_MAIN` ne vaut pas `non` ; pas d'approbation de l'environnement « publication-stable » dans ce mode), `CLAUDE.md` § 6 (procédure), réglages du dépôt (fusion par « Squash and merge » seulement, branche supprimée après la fusion, titre et description de la PR repris dans le commit).

**À mettre à jour**
- `docs/fiche-technique.md` (publication et garde-fous : constat S2 de l'audit, environnement « publication-stable ») : la validation de la demande de fusion par le porteur remplace l'approbation de l'environnement ; les branches `stable` et `beta` sont en sommeil ; la règle « signature vérifiée » de `main` est satisfaite par le commit de fusion signé par GitHub.
- `docs/architecture.md` (publication, trois versions) et kit (guide de mise à jour, adresses des versions) : une seule version publiée pour le moment.
- Règle « Branches publiées » complétée par le porteur le 12 décembre 2026 : demande de fusion obligatoire (fusion par « squash » seulement, sans approbation exigée) et réussite des tâches « tests » et « ecrans » pour `main` (ainsi que `stable` et `beta`) ; parcours des écrans déplacé dans le flux `ecrans.yml` pour qu'une tâche sautée ne compte pas comme réussie.
- `CHANGELOG.md` : entrée 0.96.1.

### Version 0.97.0 — préparation au post-quantique (12 décembre 2026)

Demande du porteur du 12 décembre 2026 : lots PQ-1, PQ-2 et PQ-7 de la fiche d'audit (section « Cryptographie, IA et menace quantique »), après l'avis de l'ANSSI du 4 décembre 2026.

**Fichiers** : `app/js/crypto.js` (registre `ALGOS`, `algorithme`, `exiger`, `decouper` ; champ `alg` des enveloppes, `kdf` des emballages ; préfixe facultatif des parties publiques et signatures ; `ancreDe` tient compte d'un algorithme déclaré), `tests/crypto-agilite.test.js`, `docs/cryptographie.md` (nouveau), `SECURITY.md` (nouveau), `.github/workflows/codeql.yml` (nouveau), `CLAUDE.md` (tableau des documents de référence).

**Décisions et comportements**
- Algorithmes par défaut écrits sans préfixe : état attesté, ancres et signatures existantes inchangés ; les enveloppes et emballages créés à partir de 0.97.0 portent `alg` / `kdf` (ignorés par une version plus ancienne, qui les lit normalement).
- Règle pour tout algorithme futur : identifiant lié aux données authentifiées et à la dérivation HKDF (pas de retour silencieux à un algorithme plus faible).
- CodeQL : JavaScript et flux GitHub, requêtes « security-extended », actions épinglées.

**À mettre à jour**
- `docs/architecture.md` § 4 (trousseau) : identifiants d'algorithme, renvoi à `docs/cryptographie.md`.
- `docs/fiche-technique.md` : inventaire cryptographique et CodeQL comme mécanismes « existants » ; plan post-quantique « à construire » ; renvoi vers `docs/cryptographie.md`.
- Kit, fiche du responsable de la sécurité informatique (`kit/`) : solidité face à l'IA et au quantique, décision à prendre sur une bibliothèque post-quantique externe (conditions : `docs/cryptographie.md` § 5).
- `docs/fiche-projet.md` : une phrase sur la préparation post-quantique (échéance ANSSI fin 2030).

**Points à valider** : responsable de la sécurité informatique — plan de migration post-quantique et éventuelle exception au principe « aucune bibliothèque externe ».

### Version 0.98.0 — enveloppes hybrides, étape 1 (12 décembre 2026)

Décisions du porteur du 12 décembre 2026 : PQ-4 retenu avec une bibliothèque externe ; PQ-5 (signatures hybrides) et ANS-1 (second facteur obligatoire) mis de côté.

**Fichiers** : `app/vendor/noble-ml-kem-1024.js` et `app/vendor/LICENSE-noble-post-quantum.txt` (nouveaux), `scripts/bibliotheque-pq.sh` (nouveau), `app/index.html` (chargement avant `crypto.js`), `app/js/crypto.js` (`envelopperHybride`, `ouvrirEnveloppe` avec paire ML-KEM, `paireKEM`, `nouvelleGraineKEM`, `graineKEMDepuisOctets`, paquet `ANC2`), `tests/enveloppes-hybrides.test.js`, `docs/cryptographie.md` (à jour).

**À mettre à jour**
- `docs/fiche-technique.md` : exception au principe « aucune bibliothèque externe » (conditions, empreinte, script), enveloppes hybrides « en cours » ; phrase « aucun script externe » à préciser (fichier tiers copié dans l'application, aucun chargement extérieur).
- `docs/architecture.md` § 4 : enveloppes hybrides, paquet `ANC2`.
- Page « À propos » éventuelle : mention du composant tiers sous licence MIT (déjà dans `NOTICE`).
- Kit, fiche du responsable de la sécurité informatique : avis sur l'exception (bibliothèque non auditée de façon indépendante, emploi hybride).

**Points à valider** : responsable de la sécurité informatique — fichier tiers ML-KEM et ses conditions (avant l'activation de l'étape 2).

### Version 0.99.0 — chiffrement post-quantique des clés des modules (13 décembre 2026)

Décision du porteur du 12 décembre 2026 (PQ-4 avec bibliothèque externe), suite de 0.98.0.

**Fichiers** : `app/js/validations.js` (fonction `chiffrement-post-quantique`, interlocuteur : responsable de la sécurité informatique, livrée désactivée), `app/js/trousseau.js` (`nouvelleCle`, `fiche`, `destinataire`, `aMettreAJour` ; `creerCoffre`, `nouvelAgent`, `nouveauSecours`, `migrerCoffre` avec option `pq` ; `ouvrir` avec la paire ML-KEM ; `appliquerDroits` refait en hybride les enveloppes d'un détenteur équipé, `res.hybrides`), `app/js/attestation.js` (état `kem` : empreintes des parties publiques ML-KEM, clé de secours comprise ; preuves de continuité couvrant la nouvelle partie ML-KEM ; contrôles de l'administrateur), `app/js/session.js` (`pq`, graine de la session gardée à chaque nouvel emballage — ancre, clé de sécurité —, installée avec la partie privée, effacée au verrouillage ; création des comptes, comptes d'intervenants, réinitialisation et changement de mot de passe, « Tout renouveler », code de secours, remise de la dernière version attestée), `tests/post-quantique-trousseau.test.js`.

**À mettre à jour**
- `docs/architecture.md` § 4 : partie publique ML-KEM, état attesté `kem`, preuve de continuité étendue, enveloppes hybrides refaites par l'administrateur.
- `docs/fiche-technique.md` : mécanisme « existant » (désactivé par défaut) ; procédure conseillée : activer, laisser les agents s'équiper (changement de mot de passe) ou « Tout renouveler » directement.
- Kit, fiche du responsable de la sécurité informatique et onglet Validations : avis demandé (composant tiers, taille du coffre, limites : messages et documents pas encore concernés, signatures toujours classiques — PQ-5 mis de côté).
- Guide de l'administrateur : « Tout renouveler » après activation pour la meilleure protection.
- Jeu de démonstration : sans objet (le mode démonstration n'emploie pas le coffre réel) ; à confirmer par le porteur.

**Points à valider** : responsable de la sécurité informatique — activation de la fonction.

### Version 0.100.0 — chiffrement post-quantique des contenus réservés à leurs destinataires (13 décembre 2026)

Suite de 0.99.0 (même fonction `chiffrement-post-quantique`, livrée désactivée).

**Fichiers** : `app/js/crypto.js` (`paireKEMDepuisOctets`), `app/js/attestation.js` (`info.pq` ; `coffre.kemGroupes` et état `kemGroupes` pour la génération courante des clés de destinataires, gardés si la fonction est désactivée après usage), `app/js/session.js` (`envelopperGroupe`, `ouvrirGroupe` pour la messagerie, les enveloppes de plusieurs clés et les documents ; `kemGroupesAJour` à la connexion de l'administrateur), `app/js/validations.js` (description), `tests/post-quantique-messages.test.js`.

**À mettre à jour**
- `docs/architecture.md` § 4 et sections Messagerie et Documents : clés de destinataires hybrides.
- `docs/fiche-technique.md`, kit (responsable de la sécurité informatique) : périmètre complet de la fonction (clés des modules et contenus réservés à leurs destinataires) ; taille du coffre (environ 2,1 ko par clé de destinataire).

## Versions 0.101.0 à 0.108.0 (13 décembre 2026) — reprises de `docs/a-documenter.md`

Repris dans les documents de référence le 14 décembre 2026 (version 0.108.1) : `docs/architecture.md` (§ 3, § 4, § 7, § 7 duodecies, § 8, § 12), `docs/fiche-technique.md`, `docs/fiche-projet.md`, `docs/cryptographie.md`, kit (`03`, `06`, `08`, `13`, `14`, `16` à `19`), `CLAUDE.md` § 7, `CHANGELOG.md`.

### Version 0.101.0 — Traçabilité des consultations des dossiers patients (lot ANS-3, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** : seules les fiches sont tracées (pas les listes) ; traces rangées hors du journal pour pouvoir être purgées ; fonction soumise à avis livrée désactivée ; conservation par défaut de **5 ans**, réglable.

- **`docs/architecture.md`** : décision au tableau du § 12 ; socle : nouveau fichier `consultations.js` (règles), écriture et lecture dans `session.js` (`tracerConsultation`, `ecrireConsultations`, `lireConsultations`, `consultationsAPurger`, `purgerConsultations`, `ecrireConsultationsFictives`), stockage dans `store.js` ; interface `ui-consultations.js` (onglet « Consultations » de la fenêtre Patients, rubrique « Traçabilité des consultations » de l'onglet Patients de l'administration).
- **Écrans tracés** (réglables) : fiche du patient (`ui-patients.js`, `modaleFiche` d'une fiche existante), mesures d'isolement et de contention du patient (`modaleMesures`), données cliniques du séjour (`ui-clinique.js`, `modaleSejour`, avec mention du bris de glace), exports au nom du patient (décompte JLD `ui-decompte.js`, export du droit d'accès `ui-qualite.js`). Toujours tracés : ouverture du registre et purge.
- **Contenu d'une trace** : date et heure, agent (auteur du lot), patient, service du patient, écran, mention « hors de ses services », précision courte.
- **Stockage** : dossier `consultations\AAAA\MM\<agent>-<n°>-<aléa>.json` (dossier réservé de l'outil, ajouté à la liste des dossiers que l'export ne peut pas viser) ; un fichier par lot (25 traces au plus, écrit 20 secondes après la première trace, à la déconnexion, au changement de dossier, quand la page est masquée) ; `consultations\reperes\<agent>.enc` : dernier numéro de lot de l'agent (clé de plateforme).
- **Sécurité** (`docs/fiche-technique.md` et `docs/cryptographie.md`) : chaque lot a sa clé, emballée (enveloppes ECDH, hybrides ML-KEM si la fonction post-quantique est activée) pour les nouvelles clés de lecture `r-e` (établissement) et `r-c.<service>` ; famille `r-` ajoutée aux clés dont la partie publique est attestée (`attestation.js`) ; lot signé comme une saisie (signature vérifiée à la lecture, « signature à confirmer » sinon) ; numérotation par agent : un lot supprimé hors de l'outil est signalé (« Lots de traces manquants ») ; un lecteur ne voit que les traces des services dont il détient la clé, même dans un lot qui en concerne plusieurs. Clés remises après confirmation de l'administrateur (« Clés à remettre », libellé « Registre des consultations des dossiers »). Limite à écrire : seule l'application trace ; une lecture directe des fichiers par un détenteur de clé ne laisse pas de trace ; traces en attente perdues si le navigateur est fermé brutalement avant leur écriture (20 secondes au plus).
- **Réglage** `consultations` (journal du socle, groupe d'export « consultations », libellés du journal, jeu de formation) : `conservationAns` (1 à 30, défaut 5), `ecrans`, `lecteurs` (défaut : cadre, cadre supérieur, directeur des soins ; l'administrateur lit toujours ; rôle à créer pour le délégué à la protection des données).
- **Purge** : bouton de l'administrateur (« Rechercher les traces échues », « Purger ») ; mois entiers supprimés ; la purge est tracée.
- **Validations** : fonction `tracabilite-consultations` (catégorie « données du personnel » : délégué informé avant l'accord hiérarchique), interlocuteurs délégué à la protection des données, responsable de la sécurité informatique, représentants du personnel.
- **Kit** : `kit/13` (délégué : durée de conservation, registre des traitements, droit du patient à connaître les accès à son dossier), `kit/14` (responsable de la sécurité informatique : chiffrement, signature, limites), fiche des représentants du personnel (information des agents ; l'outil ne sert pas à évaluer leur travail) ; `CLAUDE.md` § 7 (points à valider).
- **Points à valider** : durée de conservation (5 ans proposés par le porteur ; la CNIL recommande en général de 6 mois à 1 an pour les journaux techniques, à arbitrer avec le délégué) ; rôles lecteurs ; inscription au registre des traitements ; information des agents.
- **À faire plus tard** : traces non reprises dans la sauvegarde chiffrée de l'outil (le miroir robocopy du partage les copie) ; information automatique de l'administrateur quand des traces sont échues ; export du registre pour un patient dans l'export du droit d'accès.
- **Démonstration** (`demo.js`) : fonction activée sur accord hiérarchique, sept traces fictives (dont une hors des services de l'agent et une le mois précédent).
- **Tests** : `tests/consultations.test.js` ; parcours des écrans : registre des consultations (capture `consultations-registre`).
- **`CHANGELOG.md`** : entrée 0.101.0 à écrire.

### Version 0.101.1 — Documentation générée sur GitHub (13 décembre 2026)

- Demande du porteur : tout ce qui peut tourner sur GitHub y tourne (crédits de la session). Nouveau flux `.github/workflows/documentation.yml` (« Documentation (PDF et captures) », lancé à la main sur une branche de travail, refusé sur main, stable et beta) : PDF des documents et du kit, script robocopy intégré, captures du guide pratique IDE / AS (au choix), empreintes, commit des fichiers régénérés par le robot de GitHub sur la branche. `CLAUDE.md` § 6 (points 2 et 5) et `docs/reprise.md` mis à jour.
- Constat S11 (en partie) : fichier `.pyc` retiré du dépôt, `__pycache__/` et `*.pyc` ignorés.
- **`CHANGELOG.md`** : entrée 0.101.1 à écrire.

### Version 0.102.0 — Identité des patients selon le RNIV (lot ANS-4, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** : le « prénom » de la fiche devient le **premier prénom de naissance**, et un « prénom utilisé » s'y ajoute. Le **matricule INS n'est pas stocké** et le téléservice INSi n'est pas appelé : seul le **statut de l'identité** est gardé (provisoire, récupérée, validée, qualifiée), avec les attributs « douteuse » et « fictive ». L'**affichage selon le référentiel national d'identitovigilance (RNIV)** est un réglage **désactivé par défaut**, recommandé par le kit ; l'Agenda garde ses initiales. La **création des fiches** reste libre par défaut, avec les options « IPP obligatoire » et « import du DPI seulement », qui valent aussi pour Isocont. Ce sont de **simples réglages**, pas l'onglet « Validations ».

- **`docs/architecture.md`** (§ 7, fiche commune) : nouveaux champs `prenomUtilise`, `lieuNaissance` (facultatif), `statutIdentite`, `identiteDouteuse`, `identiteFictive` (saisie `PATIENT`, fourniture `patients.fiches`, complétés à la fusion ; changements du statut et des attributs datés dans l'historique de la fiche). Nouveau fichier `identite.js` (règles : statuts, libellé RNIV, contrôle de la création, doublons par traits stricts, homonymes) ; interface `ui-identite.js` (`U.libPatient`, `U.badgesIdentite`, `U.panneauDoublonsIdentite`, champs de la fiche, rubrique d'administration). Contrôle de la création à l'écriture dans `module-patients.js` (`controler`, saisie `PATIENT` d'une fiche nouvelle ; l'import passe par un lot).
- **Affichage RNIV** : « NOM DE NAISSANCE Prénom, né(e) le JJ/MM/AAAA, sexe », puis « utilisé : NOM Prénom » s'ils diffèrent ; forme courte (sans date ni sexe) dans les tableaux qui ont déjà ces colonnes et dans les écrans d'Isocont (`nomPatient`). Écrans concernés : liste des patients, onglet Patients d'Isocont, titre de la fiche.
- **Repères** dans la liste des patients et l'onglet Patients d'Isocont : « identité douteuse », « identité fictive », « identité provisoire », « homonyme » (patients hospitalisés affichés : même nom d'usage ou de naissance, ou une lettre d'écart pour les noms de 5 lettres et plus).
- **Doublons possibles** : panneau « Doublons possibles (identité) » dans la liste des patients (mêmes nom de naissance, premier prénom de naissance et date de naissance ; sexe et lieu de naissance départagent s'ils sont connus des deux côtés ; IPP différents ou manquant), avec « Fusionner… » pour le cadre ; confirmation demandée à la création d'une fiche aux mêmes traits qu'une autre.
- **Import du DPI** (`docs/architecture.md` § 8) : colonnes proposées « Premier prénom de naissance », « Prénom utilisé », « Lieu de naissance », « Statut de l'identité » (valeurs reconnues : provisoire, récupérée, validée, qualifiée et leurs abréviations PROV, RECUP, VALI, QUAL ; valeur non reconnue signalée).
- **Réglage** `identitePatients` (journal du socle, groupe d'export « identitePatients », libellés du journal, jeu de formation) : `affichageRniv` (défaut non), `creation` (`libre` par défaut, `ipp`, `import`). Rubrique « Identité des patients » de l'onglet Patients de l'administration (administrateur).
- **Kit** : guide de l'administrateur (rubrique « Identité des patients », activation recommandée de l'affichage RNIV) ; guides IDE / AS et secrétaire (premier prénom de naissance, prénom utilisé, statut tenu par le bureau des entrées, repères « homonyme » et « identité douteuse ») ; fiche de la direction des soins et de la commission médicale : avis de la **cellule d'identitovigilance** de l'établissement ; `CLAUDE.md` § 7 (points à valider).
- **Points à valider** (cellule d'identitovigilance) : affichage RNIV par défaut ; mode de création des fiches ; règle des homonymes (une lettre d'écart, 5 lettres et plus) ; reprise du statut de l'identité depuis l'export du DPI.
- **Démonstration** (`demo.js`) : statuts variés, prénom utilisé, lieux de naissance, deux homonymes en Unité 1 (BRAVO), une identité douteuse, une fiche sans IPP aux mêmes traits qu'une autre en Unité 2 (doublon possible).
- **Tests** : `tests/identite.test.js` ; parcours des écrans : homonymes, doublon, fiche selon le RNIV (captures `identite-liste`, `identite-fiche`).
- **`CHANGELOG.md`** : entrée 0.102.0 à écrire.

### Version 0.103.0 — Conservation et effacement des données échues (lot ANS-5, phase 1 : patients, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** :
- Effacement par **suppression des fichiers des saisies**, déclarée au journal. La destruction de clés par patient est écartée.
- Durées **« non fixée » par défaut**.
- **Archive chiffrée**, relisible par Tessera, écrite avant l'effacement.
- **Registre d'isolement et de contention inclus**, avec sa propre durée.
- Effacement **livré désactivé** (onglet Validations) et déclenché à la main par l'administrateur.

**Fichiers et code** (`docs/architecture.md`, socle)
- Nouveau fichier `conservation.js` (règles) :
  - durées ;
  - patients de chaque saisie (directs, fusion, mesure, bris de glace, annulation, lot) ;
  - dernière activité, patients échus ;
  - plan d'effacement (saisies supprimées, lots réécrits, saisies gardées) ;
  - contenu de l'archive.
- `session.js` : `donneesEchues`, `effacerEchues`, `Session.ouvrirArchiveEffacement`. Sur les autres postes, les saisies effacées et les lots remplacés sortent de la mémoire à la synchronisation.
- `store.js` : `octetsEvenement`, `supprimerEvenement`, `supprimerInstantane`, marques `effacements/<id>.json` (`ecrireEffacement`, `nomsEffaces`). Ces marques sont respectées par :
  - le dossier de secours (fichiers effacés supprimés des deux côtés, jamais recopiés) ;
  - la réparation depuis une copie ;
  - la copie de sauvegarde et sa restauration.
- Interface `ui-conservation.js` : rubrique « Conservation des données » de l'onglet Patients de l'administration (durées, données échues, effacement, ouverture d'une archive).

**Règles de l'effacement**
- Un patient est échu quand sa dernière activité dépasse la durée fixée. La dernière activité est la plus récente de ces dates : sortie, fin de mesure, dernière saisie qui le concerne.
- Un séjour ou une mesure en cours le retient toujours.
- Un patient qui a eu une mesure attend les deux durées. Sans durée pour le registre, il n'est jamais échu.
- Une saisie qui concerne aussi un patient non échu est gardée.
- Un lot d'import qui mêle des patients est réécrit sans les patients échus (auteur et date de chaque saisie gardés, `reecritDe`). Un lot annulé est supprimé.

**Étapes de l'effacement**
1. Le contrôle d'intégrité doit être sans anomalie.
2. Une archive chiffrée est écrite. Son code d'ouverture est affiché une fois, au format du code de secours. L'archive va dans le dossier des exports, `archives-effacement`, jamais purgé.
3. La marque d'effacement est écrite.
4. Les lots mêlés sont réécrits.
5. Les fichiers sont supprimés, avec leur empreinte SHA-256, ainsi que les instantanés des mois concernés.
6. Une prise d'acte d'intégrité (saisie `INTEGRITE` avec `effacement`) déclare les repères des agents et les maillons du chaînage : aucune fausse alerte.

**Sécurité et intégrité** (`docs/fiche-technique.md`)
- Les mécanismes ci-dessus (prise d'acte, marques, empreintes) sont à décrire comme « existant ».
- Limites :
  - les sauvegardes du service informatique, le miroir robocopy et l'historique du coffre gardent leurs copies jusqu'à leur propre rotation ;
  - un poste resté ouvert garde les données en mémoire jusqu'à sa synchronisation suivante ;
  - les traces de consultation (ANS-3) suivent leur propre purge.

**Réglages et Validations**
- Réglage `conservation` (journal du socle, groupe d'export « conservation », libellés du journal, jeu de formation) : `patientsAns`, `registreAns` (1 à 100 ans ; vide = non fixée).
- Fonction `effacement-donnees` dans l'onglet Validations. Interlocuteurs : délégué à la protection des données, responsable de la sécurité informatique, direction juridique.

**Kit**
- `kit/13` (délégué) : durées, registre des traitements, procédure d'archivage, code d'ouverture sous scellé.
- `kit/14` (responsable de la sécurité informatique) : suppression déclarée et empreintes, limites des sauvegardes.
- Fiche de la direction juridique : durée du registre légal.
- Guide de l'administrateur : rubrique « Conservation des données ».

**Points à valider**
- Durées de conservation par type de donnée.
- Durée du registre d'isolement et de contention.
- Procédure d'archivage et garde du code d'ouverture.
- Rotation des sauvegardes après un effacement.

**Phase 2, à faire**
- Autres types de données datés : agenda, messagerie, réservations, équipe, congés, heures, formations, contrôles, audits.
- Instantanés de la Vue d'ensemble : ils gardent l'identité des patients figée.
- Documents rattachés à un patient.
- Effacement des saisies partagées (élément d'agenda commun à plusieurs patients).
- Contrat de module (`saisies.patients`) pour désigner précisément les patients d'une saisie.

**Démonstration** (`demo.js`)
- Durées : 1 an pour les données des patients, 2 ans pour le registre.
- Fonction activée sur accord hiérarchique.
- Patient fictif P10 (INDIA), sorti il y a plus de deux ans : il est échu.

**Tests**
- `tests/conservation.test.js` : règles, effacement complet, dossier de secours, restauration.
- Parcours des écrans : effacement réel dans le navigateur, sans alerte d'intégrité.

**`CHANGELOG.md`** : entrée 0.103.0 à écrire.

### Version 0.104.0 — Petits points du pilote (constats S5 / J8, S9, S11, F5 / Q5 de l'audit, 13 décembre 2026)

**Décision du porteur (13 décembre 2026)** : formulation validée sur ce qui sort du réseau — « Aucune donnée saisie dans Tessera ne sort du réseau de l'établissement, sauf la synchronisation avec l'agenda de la messagerie si l'établissement l'active. Pendant le pilote, le code de l'application est fourni par GitHub Pages (États-Unis) : GitHub voit l'adresse du poste et l'heure de connexion, jamais les données. Hébergé sur l'intranet, plus rien ne sort. »

- **Déjà écrit dans cette version** : `kit/05-elements-rgpd-aipd.md` (transferts hors de l'Union européenne), `docs/fiche-technique.md` (flux réseau, ce que GitHub héberge), `kit/13` (point à valider GitHub Pages), `kit/14` (exceptions), `docs/fiche-projet.md`, `README.md` (formulation et tableau des 19 modules), description de l'application (`app/manifest.webmanifest`).
- **S5 / J8, Trusted Types** : règle de sécurité de la page complétée par `require-trusted-types-for 'script'; trusted-types tessera` ; nouveau fichier `app/js/confiance.js`, chargé juste après `theme.js`, seule règle « tessera » : adresses des scripts de l'application seulement (`sw.js`, relecture de `js/version.js`), HTML seulement pour l'analyse du contenu collé dans un document (DOMParser, jamais inséré). Points concernés : `ui-version.js`, `ui-hors-reseau.js`, `ui-documents.js`. À reporter : `docs/fiche-technique.md` § en-têtes recommandés (ajouter les deux directives à l'en-tête `Content-Security-Policy` servi par l'intranet), `docs/architecture.md` (socle), `docs/cryptographie.md` non concerné.
- **S9, identifiants masqués** : à chaque écriture du coffre, l'identifiant des emballages par mot de passe est remplacé par `ident` = `sha256:` + SHA-256 (« Tessera-identifiant », sel propre au coffre `selIdentifiants`, identifiant) (`C.identifiantMasque`, `store.js` `masquerIdentifiants`) ; un ancien coffre est converti à sa prochaine écriture, la connexion accepte les deux formes ; l'historique du coffre garde les anciennes versions (30 au plus). Limite à écrire : un identifiant se devine souvent d'après le nom ; le masquage évite la lecture directe, la protection reste le mot de passe. Administration : l'emballage est présenté avec le nom de l'agent. À reporter : `docs/architecture.md` § 4 (forme du coffre), `docs/fiche-technique.md` (« existant »), `docs/cryptographie.md` (empreinte SHA-256 nouvelle), `kit/14`.
- **S9, essais limités** : sur chaque poste (stockage du navigateur, clé `sic-essais-connexion`), 5 essais libres, puis attente de 30 secondes doublée à chaque échec, 15 minutes au plus ; remise à zéro après une connexion réussie (`Session.essais`). Limite : frein aux essais à la main, contournable en changeant de poste ou en vidant le navigateur ; la protection contre une copie du coffre reste PBKDF2. À reporter : fiche technique, kit 14, guide utilisateur (message « Trop d'essais incorrects sur ce poste »). Point à valider (responsable de la sécurité informatique) : seuils (5 essais, 30 s, 15 min).
- **S11** : en-têtes de licence ajoutés (`ics.js`, `messageries.js`, `ui-messageries.js`, `app.css`) ; plus aucun `.pyc` versionné (déjà exclu par `.gitignore`).
- **Tests** : `tests/confiance.test.js`, `tests/identifiants.test.js` ; parcours des écrans : HTML refusé hors de la règle, coffre sans identifiant en clair.
- **`CHANGELOG.md`** : entrée 0.104.0.

### Version 0.105.0 — Conservation : éléments des modules (lot ANS-5, deuxième étape, première partie, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** : chaque module déclare ses saisies datées dans son contrat ; les durées déjà présentes dans les modules (messagerie, registre des contrôles, instantanés de la Vue d'ensemble) deviennent effaçantes ; nouvelles durées par catégorie (organisation du service, audits, documents), « non fixée » par défaut ; un document rattaché à un patient suit le patient ; données du personnel comptées depuis la date de chaque donnée (deuxième partie, à venir) ; élément partagé par plusieurs patients gardé jusqu'au dernier patient échu (règle de la première étape) ; une seule fonction « effacement-donnees », ressources humaines ajoutées à ses interlocuteurs.

- **Contrat de module** (`docs/architecture.md` § 3) : nouvelle rubrique `conservation: { categorie, libelle, objets: { TYPE: champ }, exige, mois(config) }` ; un objet (rendez-vous, réservation, demande, message, contrôle, audit, instantané, document) regroupe les saisies qui portent le même identifiant ; dernière activité = la plus récente de ses saisies et de ses dates (`fin`, `debut`, `date`, `jour`, `jusquau`) ; répétition sans fin (`regularite.jusquAu`, `repetition.jusqua` vides) : jamais échu.
- **Modules déclarés** : agenda (rendez-vous et leurs occurrences, tâches du service et de l'équipe, alertes ; pas les éléments personnels chiffrés ni les absences, qui relèvent du personnel), salles (réservations, demandes, prêts, fermetures), véhicules (réservations, prêts, signalements), travaux, retours, audits, documents (seulement ceux effacés, `exige: 'DOC_EFFACE'` : rattachement chiffré illisible par le socle, un document en usage n'est jamais effacé), messagerie (durée du module, 12 mois par défaut), contrôles (durée du registre), instantanés (durée de la Vue d'ensemble, parts rangées dans d'autres journaux comprises).
- **Réglage `conservation`** : `organisationMois`, `auditsMois`, `documentsMois` (1 à 1 200 mois, vide = non fixée). Rubrique « Conservation des données » : trois durées, rappel des durées réglées dans les modules, tableau des éléments échus par module.
- **Session** : `declarationsConservation()`, `donneesEchues()` rend aussi `objets` ; `effacerEchues()` efface patients et éléments ensemble ; prise d'acte `effacement.objets` (nombre par module) ; archive avec la liste des éléments.
- **Point d'attention à écrire** (kit 13, guide de l'administrateur) : la messagerie a une durée par défaut (12 mois) : une fois l'effacement activé, les messages de plus de 12 mois sont proposés à l'effacement.
- **Démonstration** : `organisationMois: 12`, demande de travaux fictive `TR-ANC` réalisée il y a plus d'un an (échue).
- **Tests** : `tests/conservation.test.js` (éléments, répétition, objet exigé, plan) ; parcours : élément échu repéré et effacé avec le patient.
- **À valider** : durées par catégorie (délégué à la protection des données) ; messagerie 12 mois effaçants.

### Version 0.106.0 — Conservation : données du personnel (lot ANS-5, deuxième étape, fin, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** : une durée par type (congés et absences, heures, formations, entretiens), « non fixée » par défaut ; effacement par année civile close, une fois la durée passée depuis la fin de l'année ; soldes inchangés ; fiches des agents (coordonnées, référents) non concernées (agents partis : plus tard, si le porteur le souhaite).

- **Soldes** : les soldes de congés (`soldes`) et d'heures (`solde`) sont calculés année par année, sans report d'une année sur l'autre : effacer une année close ne change pas ceux des années gardées. Le report de solde envisagé n'est donc pas nécessaire. Les quotités (`QUOTITE`, valables jusqu'au changement suivant) ne sont jamais effacées.
- **Moteur** (`conservation.js`) : clé d'objet calculée (fonction), champ `annee` (fin de l'année), option `parAnnee` (dernière activité ramenée à la fin de son année) ; un module peut déclarer plusieurs catégories (tableau).
- **Modules** : congés (congés et décisions, tableaux, périodes, droits de l'année), heures (déclarations, récupérations, décisions, enregistrements, corrections de l'année), formations (sessions, inscriptions et leurs suites), équipe (entretiens des agents), agenda (absences de l'équipe, avec les congés).
- **Réglage `conservation`** : `congesMois`, `heuresMois`, `formationsMois`, `entretiensMois`. Rubrique « Conservation des données » : section « Données du personnel ».
- **Kit** : fiche des ressources humaines (`kit/16`) : durées à fixer ; guide de l'administrateur.
- **Tests** : `tests/conservation.test.js` (année close, clé calculée) ; parcours : section du personnel affichée.
- **À valider** (ressources humaines, délégué à la protection des données) : durées par type ; place de ces données par rapport au dossier administratif de l'agent.

### Version 0.107.0 — Courbe P-384 et signatures SHA-384, première partie : briques du chiffrement (lot PQ-3, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026, plan validé)** : réglage de l'administrateur « Courbe des nouvelles clés », P-256 par défaut ; une clé ne passe en P-384 qu'à sa recréation (mot de passe, nouveau compte, « Tout renouveler ») ; attestation migrée par « Tout renouveler » ; HKDF et HMAC restent en SHA-256, seules les signatures passent en SHA-384 ; rien d'existant n'est rechiffré. Le lot est livré en deux demandes de fusion : la clé témoin de l'attestation étant en P-256, une clé d'agent P-384 ne pourrait pas calculer avec elle les secrets des preuves de continuité et de la signature des saisies ; la seconde partie ajoutera un témoin par courbe, le réglage et la migration.

- **`docs/cryptographie.md`** : nouveaux identifiants `p384` (parties publiques écrites « p384:<base64> », 97 octets), `ecdsa-p384-sha384` (signatures « ecdsa-p384-sha384:<base64> », 96 octets), `ecdh-p384` et `ecdh-p384+ml-kem-1024` (enveloppes) ; pour P-384, l'algorithme entre dans la dérivation (`Tessera enveloppe|ecdh-p384|<contexte>`) et dans les données authentifiées (`enveloppe:ecdh-p384:<contexte>`) ; secret ECDH de 48 octets ; paires tirées d'un secret (groupes de la messagerie, signature des saisies) : scalaire de 48 octets, usage HKDF distinct (« Tessera paire p384 … », « Tessera signature p384 … ») ; la courbe d'une clé se lit sur la clé (préfixe, identifiant de courbe PKCS #8) ; deux clés de courbes différentes : refus explicite. Tout ce qui est en P-256 reste écrit et calculé exactement comme avant (valeur de référence vérifiée par un test). Aucune clé P-384 n'est encore créée par l'application.
- **Code** : `crypto.js` (table `COURBES`, `courbePrivee`, `courbePublique`, `estHybride`, paramètre `courbe` de `nouvellePaire`, `nouvellePaireSignature`, `paireDepuisOctets`, `paireSignatureDepuisOctets`) ; `trousseau.js` et `session.js` reconnaissent une enveloppe hybride quelle que soit sa courbe.
- **Tests** : `tests/courbes-p384.test.js`.
- **`CHANGELOG.md`** : entrée 0.107.0 à écrire.

### Version 0.108.0 — Courbe P-384, seconde partie : réglage, témoin P-384 et « Tout renouveler » (lot PQ-3, 13 décembre 2026)

Suite de la 0.107.0, mêmes décisions du porteur (13 décembre 2026).

- **Réglage de l'administrateur** « Chiffrement : courbe des nouvelles clés » (rubrique « Sécurité et clés » des réglages généraux, `ui.js` `panneauCourbe`) : P-256 (par défaut) ou P-384 ; affiche la répartition des clés personnelles et la courbe de la clé de signature du coffre. Inscrit dans l'**état attesté** (`etat.courbe`, présent seulement en P-384 : état inchangé par défaut), jamais lu dans le coffre seul ; `Session.reglerCourbe`, `Session.courbeNouvellesCles` ; trace `COURBE_CLES` au journal du socle (libellé « courbe des nouvelles clés modifiée »). Pas de paramètre CONFIG : comme les règles de connexion, le réglage vit dans le coffre attesté (pas de groupe d'export des réglages).
- **Clés concernées** : une clé ne change de courbe qu'à sa recréation : changement de mot de passe par l'agent, nouveau compte, demande de compte d'intervenant, mot de passe réinitialisé, nouveau code de secours ; « Tout renouveler » fait le passage complet, **clé de signature du coffre comprise** (ECDSA P-384 SHA-384 ; nouvelle ancre). Données déjà chiffrées jamais rechiffrées. Paires de groupe de la messagerie (tirées des générations) : restent en P-256.
- **Témoin P-384** (`attestation.js`) : créé dès que le réglage passe en P-384 (`ajouterTemoin`), puis toujours gardé (même après retour en P-256) ; partie publique dans l'état attesté (`temoin384`) et `coffre.attestation.temoin384`, partie privée avec les autres (`privees`). Preuves de continuité et preuves des clés de signature calculées avec le témoin de la courbe de l'ancienne clé (`temoinPour`, `temoinPrive`). Une clé d'agent n'est créée en P-384 que si l'état attesté a ce témoin.
- **Signature des saisies** (`signatures.js`) : clé de signature de l'agent sur la courbe de sa clé personnelle (P-384 : signatures `ecdsa-p384-sha384:`).
- **`docs/fiche-technique.md`**, **`docs/cryptographie.md`** : PQ-3 passe à « existant » ; préciser que le gain est classique seulement (le quantique relève de PQ-4) et que P-384 est « recommandé » par l'ANSSI au-delà de 2030 pour les durées de protection longues (à vérifier au moment d'écrire). **Kit** : `kit/14` (responsable de la sécurité informatique) : réglage, migration par « Tout renouveler », coût (calculs un peu plus longs).
- **Tests** : `tests/courbe-p384-session.test.js` ; parcours des écrans : panneau et passage en P-384.
- **`CHANGELOG.md`** : entrée 0.108.0 à écrire.

## Versions 0.109.0 à 0.112.0 (14 décembre 2026) — reprises de `docs/a-documenter.md`

### Version 0.109.0 — Tests d'attaque : marques d'effacement glissées sur le partage (constats Q2 / Q4, 14 décembre 2026)

Demande du porteur (13 décembre 2026) : compléter la suite de tests d'attaque. Défaut trouvé et corrigé.

- **Défaut** : les marques d'effacement (`effacements/EF….json`, en clair, 0.103.0) et les marques « document effacé » (`documents-cles/DC….efface`, 0.34.0) étaient suivies sans contrôle. Un agent qui peut écrire sur le partage pouvait en glisser une désignant des saisies (ou la clé d'un document) : le dossier de secours les supprimait alors **des deux côtés**, et la réparation depuis une copie refusait de les remettre. Le contrôle d'intégrité signalait bien des saisies manquantes, mais le dossier de secours ne permettait plus de les retrouver.
- **Correctif** (`store.js`, `session.js`) : une marque d'effacement n'est suivie que si une prise d'acte de l'effacement (`INTEGRITE` avec `effacement.id`) figure au journal, écrite par un administrateur, ou si la marque est **signée par un administrateur attesté** (les nouvelles marques sont signées comme une saisie : `type: 'EFFACEMENT'`, `by`, `sig`). Une marque « document effacé » n'est suivie que si l'effacement du document (`DOC_EFFACE`) figure au journal du module Documents (un poste sans la clé de Documents ne supprime rien). Les marques refusées sont comptées et tracées au journal (« marque(s) d'effacement non authentique(s) ignorée(s) »). Les marques des versions 0.103.0 à 0.108.0 restent valables par leur prise d'acte.
- **Limites à écrire** (`docs/fiche-technique.md` § 13, `kit/14`) : la restauration d'une copie complète dans un dossier vide (avant connexion) suit encore toutes les marques de la copie : une saisie écartée à tort se retrouve par « Réparer depuis une copie », qui, elle, contrôle les marques ; une marque « document effacé » glissée bloque l'écriture d'une nouvelle version du document (la clé reste lisible) ; un agent qui peut écrire sur le partage peut toujours supprimer des fichiers (détecté par le contrôle d'intégrité, réparé depuis le dossier de secours ou une copie).
- **Tests** : `tests/attaques-effacement.test.js` (marque glissée ou signée par un agent ignorée ; marque de l'administrateur suivie ; marque « document effacé » glissée).
- **`CHANGELOG.md`** : entrée 0.109.0 à écrire.

### Version 0.110.0 — Plusieurs clés de sécurité par agent (14 décembre 2026)

Demande du porteur (« Fais les points 2 et 3 », 14 décembre 2026) : une clé de rechange pour la connexion « mot de passe et clé de sécurité ».

- **Fonctionnement** : jusqu'à 5 clés de sécurité associées au mot de passe d'un agent (`Session.MAX_CLES_FACTEUR`). Chacune ferme sa propre copie de l'enveloppe du mot de passe (`crypto.copierDouble` : l'enveloppe intérieure est reprise telle quelle, même mot de passe, aucun calcul PBKDF2) ; la connexion propose toutes les clés du compte. Ajout : une clé déjà associée et le mot de passe actuel sont présentés, puis la nouvelle clé est enregistrée (`ajouterCleSecondFacteur`, trace `CLE_AJOUT`).
- **Changement de mot de passe** : l'agent présente l'une de ses clés, puis chacune des autres pour la garder ; une clé non présentée est retirée (à réenregistrer), le message le dit (`changerMonMotDePasse(mdp, { presenter })`).
- **Clé perdue** : « Mes clés de sécurité » (depuis « Changer mon mot de passe ») → retirer la clé ; la clé personnelle est renouvelée (comme pour une clé seule), pour que la clé retirée n'ouvre plus rien même avec l'historique du coffre ; l'agent présente une clé gardée avec son mot de passe, puis les autres (`retirerCleSecondFacteur`, trace `CLE_RETRAIT`). La dernière clé se retire comme avant (refusé si le rôle exige le second facteur).
- **« Changer, avec une nouvelle clé »** : remplace toutes les clés par la nouvelle (inchangé).
- **Administration** : la liste des moyens de déblocage nomme la clé de chaque emballage « mot de passe et clé ».
- **À documenter** : `kit/06` (guide utilisateur : clé de rechange, clé perdue), `kit/14` (responsable de la sécurité informatique : une copie de l'enveloppe par clé, ajout soumis à une clé déjà associée), `docs/fiche-technique.md` § 6 (second facteur), `docs/architecture.md` § 4 ; `CHANGELOG.md` : entrée 0.110.0.
- **Tests** : `tests/second-facteur.test.js` (deux tests). Écran non couvert par le parcours (clés de sécurité indisponibles en mode démonstration).

### Version 0.111.0 — Test de charge : clés P-384 et traces des consultations (14 décembre 2026)

- **Mesures** (flux GitHub « Test de charge », `.github/workflows/charge.yml`, nouvelles options `--p384` et `--consultations` de `scripts/charge.cjs`) : rapport à jour, `docs/test-de-charge.md` § 1 et § 3 ter.
- **Constat** : vérifier une signature P-384 coûte 6 à 7 fois plus qu'en P-256 ; connexion d'un poste à 10 services sur 2 ans : environ 1 minute de calcul en P-256, 5 minutes si toutes les saisies sont en P-384. Traces des consultations : + 43 Mo et + 11 000 fichiers par service et par an, sans effet sur les temps de réponse.
- **Interface** : le panneau « Courbe des nouvelles clés » chiffre ce coût (« environ 6 fois plus de calcul »).
- **À documenter** : `kit/14` et `docs/cryptographie.md` (coût mesuré de P-384 à la connexion, à la place de « calculs un peu plus longs ») ; `docs/fiche-technique.md` (dimensionnement : traces des consultations) ; `CHANGELOG.md` : entrée 0.111.0.

### Version 0.112.0 — Accessibilité : relevé automatique de tous les écrans et projet de déclaration (constat J6, 14 décembre 2026)

Demande du porteur (« Fais les points 2 et 3 », 14 décembre 2026).

- **Relevé** : flux GitHub « Accessibilité » (`.github/workflows/accessibilite.yml`, `tests/ecrans/accessibilite.py`), axe-core 4 téléchargé pour le seul relevé (jamais dans l'application), critères WCAG 2.1 A et AA, 242 écrans (thèmes clair et sombre). Premier relevé : 5 règles en défaut ; après corrections : aucune.
- **Corrections** : noms des champs de l'administration du Suivi médical ; tableau des Congés et éléments de la grille de l'Agenda déclarés comme groupes nommés ; nom lu = texte affiché pour les éléments de l'Agenda et les demandes de travaux ; contrastes (demandes traitées sans transparence, bord en pointillé ; cases vides des transmissions ; badges du mode d'hospitalisation en thème sombre ; légendes des graphiques des audits).
- **Nouveau document** `docs/accessibilite.md` : obligation, méthode, résultats, audit manuel à faire, modèle de déclaration d'accessibilité à compléter par l'établissement.
- **À documenter** : `docs/evolutions-futures.md` lot N (relevé fait, reste l'audit manuel et la déclaration) ; `docs/reprise.md` (J6 en partie fait) ; `kit/19` (représentants du personnel : relevé fait) ; `kit/06` si le guide décrit les demandes traitées « en grisé » ; PDF de `docs/accessibilite.md` à ajouter à `scripts/docs-pdf.py` ; `CHANGELOG.md` : entrée 0.112.0.
- **À valider** : niveau visé (RGAA 4.1, niveau AA) et publication de la déclaration par l'établissement ; agent volontaire pour l'essai avec un lecteur d'écran.

## Versions 0.112.2 à 0.141.0 (15 au 23 décembre 2026) — reprises de `docs/a-documenter.md`

*Les « choix de Claude, à confirmer » restent des propositions tant que le porteur ne les a pas confirmés ; ils sont rappelés dans `docs/reprise.md` § 3.*

### Version 0.112.2 (15 décembre 2026, signalements du porteur)

- **Journal, consultation tracée d'un message** : la saisie `CONSULTATION` (motif, dont « Enquête interne ou administrative ») et son éventuelle annulation ne sont plus lues au journal que par leur auteur, l'administrateur et les rôles qui ont le droit « Consulter un message chiffré » (cadre, auditeur), **quel que soit le niveau de journal du rôle** (même « complet »). Contrat d'un module : `saisies.journalRestreint` (type → droit exigé) ; registre : `SIC.modules.droitLectureJournal(etat, e)` ; `droits.journalVisible(..., options)` (`droitLecture`, `peut`, `apercu`). À écrire : `docs/architecture.md` (contrat des modules, § 3 ; messagerie), guide de la messagerie, kit (délégué à la protection des données, représentants du personnel : confidentialité des consultations tracées).
- **Aperçu de l'affichage d'un rôle** : les saisies propres de l'administrateur ne sont plus montrées comme « vos propres saisies » dans le journal de l'aperçu (un agent de ce rôle ne les verrait pas).
- **Véhicules, cartes repliables** : les boutons « Tout déplier / Tout replier » occupent toute une ligne d'une grille de cartes (`.replis-commandes { grid-column: 1 / -1 }`) au lieu de prendre la place d'une carte (colonne vide à gauche).
- `CHANGELOG.md` : entrée 0.112.2 à écrire.

### Version 0.113.0 — Modules d'autres développeurs, étape 1 : un module s'ajoute par sa seule déclaration (15 décembre 2026)

Demande du porteur (15 décembre 2026) : permettre à d'autres développeurs d'ajouter facilement des modules, avec des règles établies, intégrés à tout Tessera (réglages, utilisations croisées), chaque module déclarant ce qu'il fournit et ce dont il dépend. Proposition en quatre étapes présentée au porteur ; **choix du porteur** : viser la contribution au dépôt **et** les modules ajoutés par l'établissement (dossier à part, empreinte approuvée par l'administrateur, livrés désactivés).

- **Contrat de module enrichi** (`modules.js`, contrôlé à la déclaration) : `dessin` (icône, tracés SVG 24 × 24), `theme` (« soins », « organisation », « equipe » : groupe de l'onglet d'administration), `rangAdmin` (Isocont 1, Patients 2, Agenda 3), `epingle` (`{ rang, roles }` : favoris proposés par rôle), `cles` (`{ prefixes, noms(config, comptes, avecEtat), remise(nom, compte, config, membre) }` : clés propres créées par l'administrateur et règle de remise ; sans règle, remise aux seuls agents qui ont droit au module), `avis` (fonctions soumises à avis : code, libellé, interlocuteurs, catégorie, `masquerModule`), `conservation.duree` (catégorie de durée propre au module). Refus : thème inconnu, tracé d'icône hors lettres et nombres, préfixe de clé réservé au socle (`d-`, `r-`) ou en conflit avec un autre module, fonction soumise à avis sans interlocuteur ou déjà déclarée.
- **Socle rendu générique** : icônes (`ui.js`, seules restent Aujourd'hui, Administration et l'icône par défaut), ordre et thèmes des onglets d'administration (`ui.js`), clés propres et leur remise (`session.js` : Messagerie `m-`, Documents `k-`, Mes tâches `t-a.`, Équipe `e-p.` / `e-m.` déplacées dans les contrats, comportement inchangé), favoris proposés de la barre (`barre-modules.js`, `DEFAUTS` remplacé par `defautsProposes()`, mêmes listes), onglet Validations (`validations.js`, `catalogue()` = catalogue du socle + fonctions déclarées par les modules, livrées désactivées), catégories de conservation (`conservation.js`, `categories()` = catégories du socle + catégories déclarées).
- **Restent au socle** (à migrer aux étapes suivantes) : les fonctions soumises à avis et les catégories de conservation des modules livrés (listes ordonnées de l'onglet Validations et des réglages de conservation), la liste des fichiers chargés (`app/index.html`), le jeu de démonstration central (`demo.js`), quelques comportements propres à un module dans `ui.js` et `session.js`.
- **Tests** : `tests/modules-tiers.test.js` (module fictif « Commandes de pharmacie » : déclaration contrôlée, fonction soumise à avis livrée désactivée et fenêtre masquée, catégorie de conservation, favoris, clés propres créées et remises aux seuls agents qui ont droit au module) ; `tests/barre-modules.test.js` charge les modules qui déclarent leurs favoris.
- **Documents à mettre à jour** : `docs/architecture.md` § 3 (tableau du contrat) et § 6 ; `docs/fiche-technique.md` (mécanisme « modules d'autres développeurs » : à construire, étape 1 existante) ; `CHANGELOG.md` (entrée 0.113.0).

### Version 0.114.0 — Modules d'autres développeurs, étape 2 : règles, guide, module d'exemple et contrôle automatique (15 décembre 2026)

- **Format du contrat** (`modules.js`) : `contrat` (1 : modules livrés ; 2 : modules d'autres développeurs), `socle` (version de Tessera exigée, refus si plus ancienne), `auteur`, `licence` (EUPL-1.2 ou licence compatible listée par l'EUPL), `depot`. Au format 2 : auteur, licence, socle, icône et jeu de démonstration obligatoires ; types de saisie préfixés par l'identifiant (`PHARMACIE_…`).
- **Guide du développeur** : `docs/modules.md` (voies de distribution, charte, contrat, interface, utilisations croisées, démarche, relecture). À citer dans `CLAUDE.md` (tableau des documents de référence), `docs/reprise.md`, `README.md`, `docs/architecture.md` § 3 et § 6, `docs/fiche-technique.md` (relecture des modules, menace d'un module malveillant dans la même page).
- **Module d'exemple fictif** : `exemples/module-pharmacie/` (commandes de produits par service ; fonction soumise à avis « commandes au nom d'un patient », livrée désactivée ; fourniture `pharmacie.enAttente` v1 ; besoin facultatif `equipe.referents` ; durée de conservation propre). Non chargé par Tessera.
- **Contrôle automatique** : `node scripts/verifier-module.mjs <logique.js> [interface.js…]` : règles de forme (licence, HTML interprété, attribut style, alert, eval, connexions sortantes, adresses web, accès aux clés et au coffre, require, stockage du navigateur), déclaration du contrat parmi les modules livrés, jeu de démonstration (types du module, « (fictif) », reconstitution). Un module conforme reste à relire.
- **Tests** : `tests/module-exemple.test.js`.
- **Point à valider** (porteur) : liste des licences acceptées ; règles du contrôle automatique.

### Version 0.114.1 (15 décembre 2026, décision du porteur)

- **Journal, consultation tracée d'un message** : le **directeur des soins** lit toujours la trace d'une consultation (et son annulation), comme l'administrateur, même si son rôle n'a pas le droit « Consulter un message chiffré » (réponse « oui » du porteur le 15 décembre 2026). Fichier : `app/js/droits.js` (`journalVisible`) ; test : `tests/messagerie.test.js`. À écrire avec l'entrée 0.112.2 (architecture, guide de la messagerie, kit, `CHANGELOG.md`).

### Version 0.115.0 — Modules d'autres développeurs, étape 3 : modules ajoutés par l'établissement (15 décembre 2026)

Choix du porteur (15 décembre 2026) : ouvrir aussi l'ajout de modules par l'établissement, hors du dépôt du projet.

- **Fonctionnement** (`app/js/modules-etablissement.js`, `app/js/ui-modules-installes.js`, `docs/modules.md` § 8) : fichiers posés par le service informatique dans `modules-etablissement\<id>\` à côté de `app`, recopiés dans `app\etablissement\<id>\` par le script de mise à jour ; approbation par l'administrateur (Administration → Modules installés : fichiers choisis sur son poste, lus sans être exécutés, règles de forme appliquées, empreintes SHA-256 calculées) inscrite au journal (réglage `modulesEtablissement` du socle, exclu de l'export des réglages, libellé du journal) ; après la connexion, chargement des seuls fichiers approuvés avec contrôle d'intégrité des scripts par le navigateur (`integrity`) ; module écarté s'il n'est pas au format 2 ou s'il déclare d'autres modules ; relecture des journaux (`Session.modulesAjoutes`), clés créées à la connexion de l'administrateur.
- **Fonction soumise à avis** `modules-etablissement` (responsable de la sécurité informatique, service informatique), livrée désactivée : désactivée, aucun module de l'établissement n'est chargé.
- **Socle** : règles de forme partagées (`app/js/charte-modules.js`, utilisées par `scripts/verifier-module.mjs` et par l'écran) ; Trusted Types : adresses `etablissement/<id>/<fichier>.js` permises (`confiance.js`) ; registre : `retirer(id)` (jamais un module livré).
- **Écran « Modules installés »** (Administration, administrateur seulement, groupe « Général ») : modules livrés (version, auteur, fournitures, besoins) et modules de l'établissement (état, empreintes, approbation, retrait). Ajouté au parcours des écrans.
- **Scripts du kit** : `mettre-a-jour-outil.ps1` (`Copier-Modules-Etablissement`, appelé à l'installation et quand la version est déjà à jour ; fichiers `etablissement/` hors du contrôle « fichier en trop ») ; `verifier-outil.ps1` (idem).
- **Tests** : `tests/modules-etablissement.test.js`.
- **Points à valider** : responsable de la sécurité informatique (le module chargé s'exécute dans la même page : l'approbation fixe le code, elle ne remplace pas la relecture ; fiche `kit/14` à compléter) ; service informatique (dossier `modules-etablissement`, `kit/15` et guide d'installation `kit/03` à compléter) ; Tessera servi en HTTP(S) pour le contrôle d'intégrité des scripts ; modules de l'établissement absents de la copie hors réseau.
- **Documents à mettre à jour** : `docs/fiche-technique.md` (mécanisme existant), `kit/03`, `kit/14`, `kit/15`, `CLAUDE.md` § 7 (points à valider), `CHANGELOG.md`.

### Version 0.116.0 — Ouverture plus rapide, lot 1 : chronomètre, outil en cache d'abord, journaux lus en même temps (15 décembre 2026)

Question du porteur (15 décembre 2026) : comment accélérer l'ouverture de Tessera. Pistes proposées, classées par gain et effort (A à G) ; **choix du porteur** : chronomètre + A + C pour commencer, puis **tout le reste** (B chargement des scripts à la demande en priorité, car la lenteur est surtout ressentie **avant l'écran de connexion** ; puis D instantanés par jour ou semaine close, E saisies déjà vérifiées gardées sur le poste — avis du responsable de la sécurité informatique, livré désactivé —, F chargement de l'année en cours et de la précédente, G premier écran affiché avant la lecture des autres modules).

- **Chronomètre de l'ouverture** (Administration → À propos et fenêtre « À propos » de l'en-tête, section « Vitesse d'ouverture sur ce poste ») : avant l'écran de connexion (page reçue, chargement des scripts avec le nombre de fichiers et la part servie par le cache du poste, lecture du dossier et du coffre, total) ; dernière connexion (déverrouillage, lecture du partage avec le nombre de saisies, vérification des signatures, calcul des modules, premier écran, total) ; cinq journaux les plus longs à lire ; bouton « Copier les mesures ». Mesures gardées en mémoire du navigateur seulement (ni partage, ni journal, ni transmission). Code : `session.js` (`chronometre()`, `chronoFin()`, `Session.lignesChrono`), `ui.js` (`debutDemarrage`, `finDemarrage`), `ui-apropos.js` (`sectionChrono`), `app.css` (`table.tableau-chrono`).
- **A. Outil gardé hors réseau : cache d'abord** (`sw.js`) : les fichiers de la version installée (contrôlés par leurs empreintes à l'installation) sont servis sans interroger le réseau ; seule la page est demandée au réseau (1,5 s au plus), servie si son empreinte (adaptation du script de mise à jour retirée) est celle de la version en cache, sinon la page en cache, pour que page et scripts restent de la même version. Nouvelle version : installée en arrière-plan, utilisée à l'ouverture suivante. Plus aucune réponse du réseau n'est mise en cache sans contrôle d'empreinte (auparavant : réseau d'abord, jusqu'à 4 s d'attente par fichier, et cache rafraîchi par les réponses du réseau). Ne concerne que les postes où l'option « Garder l'outil disponible hors réseau sur ce poste » est activée ; à proposer pour les postes lents.
- **C. Journaux lus en même temps** (`session.js`, `lireJournal`, `JOURNAUX_EN_PARALLELE = 4`) : les journaux du socle et des modules sont lus par groupes de quatre au lieu de l'un après l'autre ; résultat identique (ordre des journaux conservé, journal illisible signalé sans empêcher les autres). Au démarrage, la lecture du déplacement du dossier et de l'état du dossier de secours se font aussi en même temps (`ui.js`).
- **Tests** : `tests/ouverture-rapide.test.js` ; parcours des écrans : « À propos : vitesse d'ouverture » (capture `apropos-chronometre`).
- **Points à valider** : responsable de la sécurité informatique et service informatique : cache d'abord sur les postes hors réseau (mise à jour prise à l'ouverture suivante) ; mesures sur un vrai partage réseau avec le chronomètre (`docs/test-de-charge.md` § 7).
- **Documents à mettre à jour** : `docs/fiche-technique.md` (performances, mise en cache), `docs/test-de-charge.md` (lecture en parallèle des journaux, chronomètre pour les mesures sur place), `kit/` (guide d'installation : cache recommandé pour les postes lents), `CHANGELOG.md` (entrée 0.116.0).

### Version 0.117.0 — Ouverture plus rapide, lot 2 (B) : écran de connexion affiché avant le reste de l'outil (15 décembre 2026)

Suite du choix du porteur (15 décembre 2026 : lenteur surtout ressentie **avant l'écran de connexion**).

- **Chargement en deux temps** (`app/js/chargement.js`, nouveau) : la page ne charge plus que 89 fichiers au lieu de 159 avant le premier écran (socle, logique des modules, `ui.js` et les écrans d'avant la connexion : `ui-sauvegarde`, `ui-formation`, `ui-version`, `ui-miroir`, `ui-hors-reseau`, `ui-verrou`). Les 71 autres (écrans des modules et jeu de démonstration, environ la moitié du code, liste `SUITE`) sont chargés juste après l'affichage du premier écran, dans le même ordre, pendant que l'agent tape son mot de passe. La connexion (mot de passe, clé de sécurité, code de secours) et l'initialisation d'un dossier attendent leur fin (`SIC.chargement.pret()`, bouton « Chargement de l'outil… » si l'agent est plus rapide). Échec de chargement d'un fichier : message clair sur l'écran (recharger, faire vérifier l'installation).
- **Sécurité** : fichiers du même dossier que la page (`script-src 'self'`), contrôlés par les empreintes de l'application et par la règle Trusted Types (`confiance.js` : seuls les fichiers de la liste `SUITE` sont acceptés en plus des adresses déjà admises).
- **Règle pour les développeurs** : un nouvel écran de module s'ajoute à la liste `SUITE` de `chargement.js`, et non plus à `index.html` (`docs/modules.md` mis à jour) ; à reporter dans `CLAUDE.md` § 3 (interface en fenêtres) et `docs/architecture.md` § 3.
- **Chronomètre** : ligne « Reste de l'outil, chargé ensuite » (durée, nombre de fichiers, échec éventuel).
- **Tests** : `tests/ouverture-rapide.test.js` (chaque fichier chargé une fois, écrans d'avant la connexion, Trusted Types, attente avant connexion et initialisation) ; parcours des écrans (ligne du chronomètre).
- **Documents à mettre à jour** : `docs/fiche-technique.md` (chargement de l'outil), `docs/architecture.md`, `CLAUDE.md`, `CHANGELOG.md` (entrée 0.117.0).

### Version 0.118.0 — Ouverture plus rapide, lot 3 (D) : instantanés des jours clos (15 décembre 2026)

- **Instantanés des jours clos** (`store.js`, `lireNouveaux`) : seuls les mois clos (avant le mois précédent) avaient une copie groupée ; le mois en cours et le précédent étaient relus fichier par fichier à chaque connexion (jusqu'à 8 000 fichiers par service). Un jour d'avant-hier ou plus ancien de ces deux mois a désormais sa copie groupée chiffrée, `instantanes/AAAA-MM-JJ.enc` (même clé que le journal, données associées `snap:AAAA-MM-JJ`), écrite seulement quand tous les fichiers du jour sont lisibles, réécrite si une saisie arrive en retard. Comme pour les mois : la liste des fichiers du jour reste lue (une saisie effacée ou absente n'est jamais rendue), seul le contenu vient de la copie ; signatures toujours vérifiées.
- **Nettoyage** : les instantanés des jours d'un mois sont supprimés quand le mois devient clos (instantané du mois écrit) et lors d'un effacement (`supprimerInstantane` → `supprimerInstantanesJours`).
- **Sauvegarde, dossier de secours, robocopy** : inchangés (le dossier `instantanes` est déjà exclu, reconstruit automatiquement).
- **Tests** : `tests/ouverture-rapide.test.js` (instantané écrit pour le jour clos seulement, relu d'un seul fichier, saisie en retard, effacement, fichier illisible).
- **Documents à mettre à jour** : `docs/architecture.md` (journal du socle, instantanés), `docs/fiche-technique.md` (performances), `docs/test-de-charge.md` (§ 4 : place des instantanés, nombre de fichiers lus à la connexion), `CHANGELOG.md`.

### Version 0.119.0 — Ouverture plus rapide, lot 4 (E) : saisies déjà vérifiées gardées sur le poste (15 décembre 2026)

Choix du porteur (15 décembre 2026, « E puis F » ; G abandonné : la page Aujourd'hui rassemble presque tous les modules).

- **Fonction soumise à avis « memoire-poste »** (« Connexion plus rapide : saisies déjà vérifiées gardées sur le poste »), interlocuteurs : responsable de la sécurité informatique, délégué à la protection des données ; **livrée désactivée** (onglet Validations).
- **Fonctionnement** (`app/js/memoire-poste.js`, nouveau ; `session.js` : `chargerMemoire`, `majMemoire`, `optionsMemoire`) : activée, le navigateur garde une copie des saisies déjà lues **et dont la signature a été vérifiée**, par dossier (date de création du coffre), par agent, par journal et par mois (base IndexedDB `tessera-memoire`, suffixe du canal), chiffrée AES-GCM par une clé tirée de la clé personnelle de l'agent (`perso:memoire-poste:<agent>`, comme ses préférences) : seul cet agent, connecté, peut la relire ou la fabriquer. À la connexion suivante, ces saisies ne sont ni relues sur le partage ni revérifiées ; seules les nouvelles le sont. Une saisie n'est reprise que si la clé qui avait vérifié sa signature est toujours une clé valide de son auteur (`reprise`), sinon elle est relue et vérifiée. Copie tenue à jour en arrière-plan après chaque lecture complète (mois changés seulement ; mois vidé par un effacement retiré).
- **Effacement** : les saisies effacées ne reviennent jamais de la copie (prise d'acte de l'effacement lue avec le reste, copie réécrite sans elles).
- **Désactivation** : la copie de chaque agent est effacée du poste à sa connexion suivante. Le partage reste la seule référence (la copie n'est pas une sauvegarde).
- `signatures.js` : `verifierSaisie(evt, ctx, sortie)` rend la clé qui a vérifié.
- **Chronomètre** : « dont N reprises de la copie du poste ».
- **Tests** : `tests/memoire-poste.test.js`, `tests/memoire-poste-effacement.test.js`.
- **Points à valider** : responsable de la sécurité informatique et délégué à la protection des données (copie chiffrée de données de santé sur le disque du poste, clé personnelle de l'agent, profils Windows partagés, chiffrement du disque du poste, effacement à la désactivation) ; à ajouter à `kit/13`, `kit/14` et `CLAUDE.md` § 7.
- **Documents à mettre à jour** : `docs/fiche-technique.md` (mécanisme existant, désactivé), `docs/cryptographie.md` (nouvel usage de clé dérivée `perso:memoire-poste`), `docs/test-de-charge.md`, `CHANGELOG.md`.

### Version 0.120.0 — Modules : permissions et dépendances déclarées, fiche de déclaration (16 décembre 2026)

Demande du porteur (15 décembre 2026) : « un système de permission clair, qu'on pourrait accorder ou non, un peu comme sur Android », « une déclaration claire des dépendances », compatible avec une future place de marché. **Choix du porteur** (15 décembre 2026) : les modules officiels du dépôt ne sont pas isolés par défaut (considérés comme sûrs), l'administrateur peut les isoler ; les modules ajoutés hors des modules officiels sont isolés par défaut (cadre isolé : étape suivante). Feu vert du porteur le 16 décembre 2026 (« tu peux démarrer »).

- **Catalogue des permissions** (`app/js/permissions.js`, nouveau) : `exporter`, `importer`, `notifier` (ordinaires), `agents`, `cles-propres` (sensibles), `donnees-cliniques` (clinique), et `lire:<fourniture>` (niveau déclaré par la fourniture, sensible par défaut). Ce qu'aucune permission ne permet : réseau, clés, coffre, comptes, mots de passe, journal d'un autre module, dossier des données, stockage du poste.
- **Contrat au format 3** (`modules.js`) : `identifiant` unique (`<éditeur>/<id>`), `permissions` (`[{ id, raison, obligatoire }]`), `dependances` (`{ socle, modules: [{ id, version, obligatoire, raison }], donnees: [{ fourniture, version, obligatoire, raison }] }`, qui remplace `socle` et `besoins`). Module déclarant `cles` : permission `cles-propres` obligatoire. Fournitures : `libelle` et `niveau` (les 22 fournitures des modules livrés en ont reçu ; niveaux proposés, à valider : clinique pour la feuille de staff, Isocont en cours et échéances, suivi médical ; sensible pour les fiches des patients, absences, départs en formation, coordonnées des agents ; ordinaire pour le reste).
- **Registre** : `suspendu(id, config)` (permission obligatoire non accordée ou module requis absent : module hors service, données conservées), `permis(id, permission, config)`, `lirePour(id, fourniture, etat, options, config)` (lecture refusée si non déclarée ou non accordée), `modulesManquants()`. Pastilles et informations d'« Aujourd'hui » affichées seulement si `notifier` est accordée (`ui.js`, `ui-accueil-admin.js`, `ui-mes-taches.js`). Formats 1 et 2 : aucune permission déclarée, tout reste permis (aucun changement pour les modules livrés).
- **Accords de l'administrateur** : réglage du socle `permissionsModules` (`{ id: { accordees, refusees, le, par } }`), inscrit au journal (libellé « Permissions accordées aux modules »), exclu de l'export des réglages. Modules officiels : tout accordé tant que l'administrateur n'a rien décidé ; modules de l'établissement : rien d'accordé d'office. Permission nouvelle après une mise à jour : « à décider » (obligatoire : module suspendu jusqu'à la décision). **Un dossier par version** (demande du porteur du 19 décembre 2026 de lever la limite « version précédente non gardée ») : `modules-etablissement\<id>\<version>\`, recopié tel quel par le script de mise à jour (copie récursive déjà en place) ; Tessera charge `etablissement/<id>/<version approuvée>/<fichier>.js` (version tirée de la fiche approuvée ; `confiance.js` n'accepte plus que ces adresses) ; une version déposée ne change rien tant qu'elle n'est pas approuvée ; « Approuver une nouvelle version » dans la carte du module ; dossier de l'ancienne version supprimé ou gardé pour y revenir. Tessera ne peut pas détecter seul une version déposée (aucune lecture de dossier ni de fichier non approuvé) : le service informatique prévient l'administrateur. À écrire aussi dans le kit du service informatique.
- **Fiche de déclaration** `module.json` (`fiche: 1`, identifiant, identité, permissions, dépendances, `fournit`, `signature` réservée à une place de marché, non vérifiée) : lue sans exécuter le code à l'approbation, gardée avec l'approbation (`modulesEtablissement.modules.<id>.fiche`) ; au chargement, le contrat doit annoncer la même chose (`permissions.comparer`), sinon le module est écarté. Les modules de l'établissement doivent être au format 3 (les approbations au format 2 de 0.115.0 ne sont plus lues : fonction livrée désactivée, aucune en service).
- **Écran « Modules installés »** : approbation avec les permissions rangées par niveau, leur raison, cases à cocher (obligatoires accordées avec l'approbation), badge « Nouvelle », dépendances en clair (version du socle, modules requis présents ou non), ce qu'aucune permission ne permet ; carte de chaque module avec l'état de ses permissions et « Modifier les permissions » ; état « Suspendu ». Modules livrés : fournitures affichées par leur libellé.
- **Contrôle automatique** (`scripts/verifier-module.mjs`) : fiche obligatoire (cherchée à côté du fichier de logique), format 3, fiche et contrat identiques.
- **Module d'exemple** : `exemples/module-pharmacie/` passe au format 3 (version 1.1.0), avec `module.json`.
- **Tests** : `tests/permissions.test.js` (nouveau), `tests/module-exemple.test.js`, `tests/modules-etablissement.test.js` ; parcours des écrans : fiche du module d'exemple choisie dans la fenêtre d'approbation.
- **Documents à mettre à jour** : `docs/modules.md` (fait : § 3 et § 3 bis, § 8) ; `docs/architecture.md` § 3 ; `docs/fiche-technique.md` (permissions des modules, limite tant que le cadre isolé n'existe pas) ; kit responsable de la sécurité informatique (`kit/14`) ; `CHANGELOG.md` (entrée 0.120.0).
- **Étape suivante** (accord du porteur sur le principe) : cadre isolé pour les modules hors modules officiels, permissions imposées par le navigateur, détection des tentatives de dépassement (dont le réseau) inscrites au journal, avec suspension.

### Version 0.121.0 — Modules : cadre isolé (19 décembre 2026)

Feu vert du porteur le 19 décembre 2026 (« Go »), sur la conception présentée le 15 décembre : modules hors modules officiels isolés par défaut, modules officiels dans la page, détection des tentatives de dépassement (dont le réseau), incident au journal, suspension.

- **Page du cadre** `app/cadre-module.html` : règle de sécurité sans aucune connexion ni chargement extérieur (`connect-src`, `frame-src`, `worker-src`, `form-action` à `'none'`), Trusted Types (`tessera-cadre`), `blob:` seulement pour le code approuvé. Chargée par Tessera dans un `iframe` `sandbox="allow-scripts"` (sans `allow-same-origin` : origine distincte). Tessera accepte désormais les cadres de son propre site (`frame-src 'self' file:` dans `index.html`).
- **Surveillance** `app/js/cadre/sentinelle.js` (premier script du cadre) : violations de la règle de sécurité, `window.open`, erreurs non rattrapées ; **hôte** `app/js/cadre/hote.js` : reçoit le code approuvé, l'exécute (adresses `blob:` créées par lui seul), ouvre au module un `SIC.ui` et une session réduits ; tout passe par messages.
- **Logique** `app/js/cadres-isoles.js` (testée sous Node) : messages acceptés, opérations et permission exigée (`exporter`), types de saisie du module seulement, données JSON bornées (1 Mo), classement des incidents (réseau, sortie, fenêtre = graves ; règle, erreur, permission = signalés), descripteur du module réduit à des données, **contrat mandataire** tenu par le socle (droits par rôle relevés dans le cadre, services visés lus dans `data.service`, état = liste des saisies), suspension par incident grave depuis l'approbation ou la réactivation.
- **Côté Tessera** `app/js/ui-cadres-isoles.js` (chargé après le premier écran) : lancement après la connexion, code approuvé revérifié par son empreinte, saisies et contexte (réglages filtrés : ceux du module, ses avis, les services) transmis et tenus à jour, cadre posé par-dessus l'emplacement réservé dans la fenêtre du module (jamais déplacé : il serait rechargé), pastille, informations d'« Aujourd'hui » et résumés du journal reçus du cadre, essai avant approbation.
- **Incidents** : nouvelle saisie du socle `INCIDENT_MODULE` (`{ module, version, nature, grave, detail }`), écrite par la session de l'agent qui l'a constatée (sans contrôle de rôle), libellée au journal ; 20 au plus par module et par connexion. Module suspendu pour tous après un incident grave ; « Réactiver le module » (administrateur) écrit `reactiveLe` dans l'approbation.
- **Approbation** : case « Exécuter dans un cadre isolé (recommandé) », cochée par défaut ; module isolé : code gardé avec l'approbation (`modulesEtablissement.modules.<id>.code`, 1 Mo par fichier), **plus aucun fichier à déposer sur le serveur** ; sans isolement : comme 0.120.0 (dossier de la version). Bouton « Essayer dans un cadre isolé » (service et agent fictifs, rien n'est enregistré, incidents affichés). Carte du module : mode (isolé ou dans la page), incidents (5 derniers), réactivation.
- **Limites de cette étape** (à présenter au responsable de la sécurité informatique et au porteur) : module isolé sans clés propres, sans données fournies aux autres modules, sans onglet d'administration propre, sans export du droit d'accès propre, sans jeu de démonstration en mode formation ; un module officiel ne peut pas encore être isolé (ses contrats appellent des fonctions de la page : il faudrait les réécrire au format isolable) ; Tessera ne peut pas savoir si le navigateur place le cadre dans un processus séparé.
- **Tests** : `tests/cadres-isoles.test.js` (nouveau), `tests/modules-etablissement.test.js` ; parcours des écrans : essai du module d'exemple dans le cadre (commande enregistrée et réaffichée) et d'un module espion fictif (`tests/ecrans/modules/espion/`, tentative d'envoi bloquée, signalée, module arrêté).
- **Documents à mettre à jour** : `docs/modules.md` (fait : § 1, § 3 bis, § 9) ; `docs/architecture.md` § 3 ; `docs/fiche-technique.md` (cadre isolé : existant ; menace d'un module malveillant) ; kit responsable de la sécurité informatique (`kit/14`) et service informatique (plus de dépôt de fichiers pour un module isolé) ; `CHANGELOG.md` (entrée 0.121.0).

### Version 0.122.0 — Modules isolés complétés (19 décembre 2026, « 1 » du porteur)

Demande du porteur (19 décembre 2026) : donner aux modules isolés ce qui leur manquait par rapport aux modules dans la page.

- **Données fournies aux autres modules** : le cadre calcule chaque donnée déclarée (`fournitures`, nom préfixé par l'identifiant du module) après chaque changement, pour chaque service de l'agent et pour tous ensemble (« * ») ; le socle sert cette copie (`cadresIsoles.valeurFournie`) aux modules qui ont la permission `lire:` ; la donnée garde son libellé et son niveau. Limite : les options de lecture autres que le service ne sont pas transmises au cadre. Taille totale bornée à 4 Mo (au-delà : incident « règle »).
- **Droit d'accès** : `interface.droitAcces(etat, patient)` du module est appelée dans le cadre, qui ne reçoit que l'identifiant du patient ; l'export du droit d'accès (`ui-qualite.js`, `exporterPatient` devenu asynchrone, `elementsIsoles`) attend 5 secondes au plus, sinon la ligne « données non lues » le signale. Lignes réduites à du texte (`lignesDroitAcces`).
- **Onglet d'administration** : `interface.admin.onglets()` du module est affiché dans le cadre (vue « admin:<code> »), sous l'onglet du module dans l'Administration. Le module n'y change que ses propres réglages : opération `reglage`, administrateur seulement, clé déclarée dans `reglages.defaut` et commençant par l'identifiant du module en un mot (`prefixeReglages` : « pharmacie », « bloc-op » → « blocOp ») ; sinon incident « permission ». Les rubriques ouvertes au cadre (`admin.cadre`) restent réservées aux modules dans la page.
- **Jeu de formation** : `formation.generer(config)` est calculé dans le cadre à son lancement ; le jeu de formation reprend désormais les saisies fictives de **tous les modules de l'établissement chargés** (dans la page ou isolés, `demo.js`), et les approbations (`modulesEtablissement`, `permissionsModules`) ; les modules de l'établissement sont aussi chargés en mode formation. Un module approuvé après la création du jeu y entre quand l'administrateur régénère le jeu.
- **Essai avant approbation** : boutons pour parcourir chaque écran et chaque onglet d'administration du module, bilan (données fournies, jeu de formation, droit d'accès) ; un réglage changé pendant l'essai ne vaut que pour l'essai.
- **Module d'exemple** : 1.2.0, onglet d'administration « Réglages » (délai avant alerte) et droit d'accès (commandes au nom du patient).
- **Fichiers** : `app/js/cadres-isoles.js`, `app/js/ui-cadres-isoles.js`, `app/js/cadre/hote.js`, `app/js/ui-qualite.js`, `app/js/ui-modules-installes.js`, `app/js/demo.js`, `app/css/app.css`, `exemples/module-pharmacie/`, `tests/cadres-isoles.test.js`, `tests/ecrans/parcours.py`.
- **Documents** : `docs/modules.md` § 9 (règles propres à un module isolé : retirer les limites levées) ; `docs/fiche-technique.md` ; `CHANGELOG.md` (entrée 0.122.0).
- **Point à valider** (responsable de la sécurité informatique, délégué à la protection des données) : modules de l'établissement chargés aussi en mode formation ; copie des données fournies tenue en mémoire du poste.

### Version 0.123.0 — Clés propres d'un module isolé : une clé par service, déclarée sans code (19 décembre 2026)

Choix du porteur (19 décembre 2026, carte « Une clé par service, sans code ») : le cadre isolé ne voit jamais une clé ni ne décide à qui la remettre ; une règle déclarée, appliquée par le socle.

- **Contrat** (`modules.js`, `clesParService`) : `cles: { par: 'service', prefixe: 'ph-' }` est développé par le registre : une clé `<prefixe>s.<service>` par service de l'établissement (même là où le module est arrêté, pour garder les données lisibles ; codes de service sûrs seulement), remise aux agents affectés au service qui ont droit au module (`remise`), et `journal(type, data)` qui range la saisie d'un service sous sa clé. Forme ouverte aussi aux modules dans la page.
- **Session** (`session.js`) : `journalPour` range une saisie du module dans le journal de la clé de son service (message si la clé n'est pas encore créée ou pas détenue) ; `clesPropresDetenues` ouvre un journal pour ces clés comme pour les clés des données ajoutées ; la clé est créée à la connexion suivante d'un administrateur.
- **Cadre isolé** (`cadres-isoles.js`) : seule cette forme est acceptée, avec la permission `cles-propres` ; le descripteur renvoie la déclaration d'origine.
- **Tests** : `tests/cles-service-isoles.test.js` (saisie de U1 lue par le seul agent de U1, saisie dans un autre service refusée), `tests/cadres-isoles.test.js`.
- **Documents** : `docs/modules.md` § 3 (élément `cles`) et § 9 ; `docs/architecture.md` § 4 (clés propres) ; `docs/cryptographie.md` (inventaire des clés) ; `CHANGELOG.md`.
- **Rôles qui voient tous les services** (directeur des soins, administrateur de garde, rôles réglés « tous services ») : ils reçoivent les clés de tous les services, comme la clé du module (question du porteur du 19 décembre 2026).
- **Point à valider** (responsable de la sécurité informatique) : remise des clés par service aux agents affectés au service et aux rôles « tous services » ; agent de plusieurs services.

### Version 0.123.1 — Clés par service et données des patients (19 décembre 2026, question du porteur)

- **Constat** : avec « une clé par service », une donnée saisie pour un patient reste sous la clé du service où elle a été saisie ; après un changement de service, les agents du nouveau service ne la lisent pas (le directeur des soins, l'administrateur et les rôles « tous services » la lisent toujours).
- **Règle** (`docs/modules.md` § 3, élément `cles`) : clés par service réservées aux données du service ; les données qui doivent suivre le patient restent sous la clé du module, cloisonnées par l'écran.
- **Avertissement à l'approbation** (`permissions.avertissements`, écran « Modules installés ») : module qui demande `cles-propres` et lit une donnée `patients.…`.
- Tests : `tests/permissions.test.js`.

### Version 0.124.0 — Actions croisées : formulaire prérempli proposé à un autre module (20 décembre 2026, point 4 du porteur)

Choix du porteur (20 décembre 2026) : point 2 (isoler les modules officiels) reporté, point 4 lancé.

- **Contrat** (`modules.js`) : `formulaires` (formulaires qu'un module accepte qu'on lui propose : nom préfixé par l'identifiant, version, libellé, niveau, champs), `dependances.actions` (formulaires proposés, format 3) ; registre : `formulaire(nom)`, `peutProposer(source, nom, config, ouvert)`, `proposer(source, nom, valeurs, config, ouvert)` (champs déclarés seulement, valeurs bornées ; module visé non suspendu, ouvert à l'agent, formulaire présent dans son interface).
- **Permissions** (`permissions.js`) : « proposer:<formulaire> », niveau du formulaire (ordinaire par défaut), libellé « Proposer un formulaire prérempli … validé par l'agent » ; rubrique `actions` des dépendances vérifiée ; fiche : `formulaires` ; comparaison fiche / contrat étendue.
- **Premier formulaire** : « Demande de travaux » (`travaux.demande` : service, lieu, chambre, précision du lieu, description) ; Contrôles passe par lui pour l'écart constaté (au lieu d'appeler l'écran des Travaux directement).
- **Modules isolés** : opération `proposer` (le formulaire s'ouvre dans la page, rien n'est ouvert pendant l'essai) ; un module isolé ne peut pas encore accepter de formulaire (refusé au chargement).
- **Module d'exemple** 1.3.0 : bouton « Signaler une panne du réfrigérateur » (demande de travaux préremplie).
- **Écran Modules installés** : ligne des formulaires proposés dans les dépendances.
- **Tests** : `tests/actions-croisees.test.js`, `tests/permissions.test.js`, parcours des écrans (essai du module d'exemple).
- **Documents** : `docs/modules.md` § 3 (éléments `formulaires`, `dependances.actions`) et § 5 ; `docs/architecture.md` § 6 (échanges entre modules : la proposition de formulaire s'ajoute à la lecture à la volée) ; `CHANGELOG.md`.
- **Suite possible** : convertir les autres appels directs entre modules officiels (Travaux → Mes tâches et Messagerie, Salles → Agenda et Documents, Véhicules, Audits…) en formulaires proposés ; formulaires acceptés par un module isolé.

### Version 0.125.0 — Emplacements : encarts des modules dans « Aujourd'hui » et la fiche patient (20 décembre 2026, point 3 du porteur)

- **Interface d'un module** : `interface.encarts = { aujourdhui(), patient({ id }) }`, chaque fonction renvoie `{ titre, lignes: [{ texte, detail, niveau }], vide }` (ou une promesse) ; contenu réduit par le socle (`SIC.modules.normaliserEncart` : titre 80 caractères, 20 lignes de 300 caractères, niveaux « alerte » et « info ») ; affiché sans HTML. Registre : `encartsPour(lieu, config, ouvert)` (fonction présente, permission accordée, module non suspendu, ouvert à l'agent).
- **Permissions** (`permissions.js`) : « encart-aujourdhui » (ordinaire) et « encart-patient » (sensible) ; accordées d'office aux modules livrés.
- **Écrans** : bloc par module dans « Aujourd'hui » (avant les salles réservées) ; onglet « Autres modules » dans la fiche d'un patient (le module ne reçoit que l'identifiant du patient) ; « Lecture… » puis « Encart non lu : … » en cas d'erreur.
- **Modules isolés** : l'encart d'« Aujourd'hui » est calculé dans le cadre à chaque mise à jour (message `encarts`, 64 Ko au plus) ; celui du patient est demandé au cadre avec l'identifiant seul (5 s au plus) ; essai : ligne « Encarts » dans le bilan.
- **Module d'exemple** 1.4.0 : commandes en attente (Aujourd'hui) et commandes au nom du patient (fiche), permissions facultatives.
- **Tests** : `tests/emplacements.test.js`, `tests/permissions.test.js`, `tests/modules-etablissement.test.js`, parcours des écrans (bilan de l'essai).
- **Documents** : `docs/modules.md` § 4 (fait) ; `docs/architecture.md` § 6 (emplacements) ; guide des agents (onglet « Autres modules » de la fiche patient) ; `CHANGELOG.md`.
- **Suite possible** : encarts des modules livrés (Travaux, Contrôles…) au lieu de leurs blocs codés dans « Aujourd'hui ».

### Version 0.126.0 — Place des encarts réglable, un onglet par module dans la fiche patient (20 décembre 2026, demande du porteur)

Demande du porteur (20 décembre 2026) : « La place des encarts doit pouvoir être modifiée. Un onglet par module, avec une plus grande liberté de mise en page. » **Choix du porteur** (carte) : l'agent dispose sa page, l'ordre par défaut est réglé par le cadre.

- **Disposition de « Aujourd'hui »** (`app/js/disposition.js`, nouveau) : réglage commun `aujourdhui` (journal du socle) `{ '*' | service: { ordre, masques } }` ; codes des blocs `agenda`, `taches`, `attente`, `salles`, `module:<id>` ; le rappel des fonctions activées sans avis reste en tête (ni déplaçable ni masquable). L'administrateur règle l'établissement et chaque service (Réglages généraux → Établissement et services), le cadre ses services (onglet « Page « Aujourd'hui » » de sa fenêtre Administration ; contrôle `disposition.controler` dans `session.js`). Chaque agent : bouton « Disposer la page… » (monter, descendre, afficher, masquer ; préférence `aujourdhui`, pour lui seul ; « Revenir à la disposition du service »). Ordre retenu : agent, sinon service, sinon établissement, sinon Tessera ; un bloc absent du réglage garde sa place d'origine. Libellé du journal, groupe d'export « affichage », jeu de démonstration (Unité 2 : « Ce qui vous attend » en tête).
- **Fiche patient** : un onglet par module (nom du module) au lieu de « Autres modules », construit à son ouverture ; `encarts.patient` peut renvoyer un élément (mise en page libre) ou un encart en données ; nouvel élément d'interface `ongletPatient` (utilisé pour les modules isolés).
- **Modules isolés** : la fiche du patient étant une fenêtre de premier plan, l'onglet ouvre un **second cadre isolé** (même code approuvé, mêmes contrôles, non inscrit une seconde fois au registre, supprimé avec la fenêtre ; incident grave : module suspendu) qui affiche l'écran « patient:<identifiant> » ; emplacements multiples d'un même module : le cadre principal se pose sur celui qui est visible. Essai : bouton « Fiche d'un patient (fictif) ».
- **Module d'exemple** 1.5.0 : tableau des commandes au nom du patient.
- **Tests** : `tests/disposition.test.js` (nouveau), `tests/modules-etablissement.test.js`, parcours des écrans (disposition par l'agent, onglet patient dans l'essai).
- **Documents** : `docs/modules.md` § 4 (fait) ; guide des agents et guide du cadre (« Disposer la page… », réglage par service) ; `docs/architecture.md` (socle : disposition d'« Aujourd'hui ») ; kit (cadre) ; `CHANGELOG.md`.

### Version 0.127.0 — Ménage interne, étape 1 : jeu de démonstration chargé à la demande (20 décembre 2026, point 5 du porteur)

- `app/js/demo.js` (175 Ko) n'est plus chargé à chaque ouverture (liste `SUITE` de `chargement.js`) mais seulement quand il sert : création d'un dossier de démonstration (`ui.js`) et création du jeu de formation (`ui-formation.js`, générateur devenu asynchrone, attendu par `Session.ouvrirFormation`). `SIC.chargement.demo()` (après le reste de l'outil, une seule fois), liste `A_LA_DEMANDE` acceptée par la règle Trusted Types (`confiance.js`).
- Tests : `tests/ouverture-rapide.test.js`.
- Documents : `docs/architecture.md` (chargement en deux temps : troisième temps à la demande), `docs/fiche-technique.md` (vitesse d'ouverture), `CHANGELOG.md`.

### Version 0.128.0 — Ménage interne, étape 2 : un fichier de démonstration par module (20 décembre 2026, point 5 du porteur)

- `app/js/demo.js` ne garde que la base commune (réglages, services, patients et séjours, chambres, médecins et psychologues, champs ajoutés, intervenants, formalités, données cliniques du séjour, aides de dates, `ajouter`, `cfg`), le rôle « Psychologue », les données sous clé propre et le classement personnel ; les données de chaque module sont dans `app/js/demo-<module>.js` : isocont, agenda (dont tâches et rendez-vous personnels), travaux, vehicules, suivi, salles, infos, equipe (référents, coordonnées), messagerie (dont pièces jointes et message chiffré), controles, audits, conges, clinique (liste fictive des codes CIM), documents.
- Mécanisme : `SIC.demoParties` (`{ id, module, rang, generer(c) }`, rang ≥ 1000 après le tri chronologique) et `SIC.demoSession` (`{ id, module, rang, moment: 'pieces' | 'cles', generer(session, c) }`, après la création du dossier) ; `SIC.demo.FICHIERS` (même liste que `A_LA_DEMANDE` de `chargement.js`, vérifiée par un test) ; sous Node, `demo.js` charge lui-même les parties.
- Résultat de `SIC.donneesFictives` identique, saisie par saisie, à celui de la version précédente (contrôlé avec une horloge fixe, avec et sans agent, jeu de formation).
- Tests : `tests/ouverture-rapide.test.js`.
- Documents : `docs/modules.md` § 6 (fait) ; `CLAUDE.md` § 3 (jeu de démonstration : `demo-<module>.js` au lieu de `app/js/demo.js`) ; `docs/architecture.md` ; `CHANGELOG.md`.

### Version 0.129.0 — Catalogue des modules gratuits (20 décembre 2026, point 6 du porteur : « uniquement pour des modules gratuits »)

- **Catalogue publié par le projet** : dossier `catalogue/` du dépôt (publié par le site : `…/catalogue/`) ; liste `catalogue/catalogue.json` (format 1 : modules avec `id`, `identifiant`, `gratuit: true` obligatoire, licence, dépôt ; versions avec `version`, `socle`, `ajouteLe`, fichiers `{ nom, chemin, integrite }`, `etat` « publie » ou « retire » avec `motif`) ; page statique `catalogue/index.html` sans script (règle de sécurité stricte), générée, et `catalogue/catalogue.css`. Premier module : l'exemple « Commandes de pharmacie » 1.5.0 (fichiers dans `exemples/module-pharmacie/`).
- **Script** `scripts/catalogue.mjs` : `--ecrire` recalcule les empreintes et la page ; sans argument, vérifie gratuité, licence de la liste, fichiers présents, empreintes, fiche cohérente (identifiant, version, licence, version de Tessera exigée), conformité au contrôle automatique, page à jour.
- **Tessera** (`app/js/catalogue.js`, nouveau, chargé avec les écrans de la `SUITE`) : `lire` (liste contrôlée, entrées non gratuites ou mal formées écartées et comptées), `situation` (référencé, version retirée, fichiers différents, absent). Administration → Modules installés : `catalogue.json` accepté avec les fichiers dans « Approuver un module », bouton « Comparer au catalogue… », situation affichée sur chaque module approuvé (« Non comparé au catalogue » sans liste). Liste gardée le temps de la session, jamais enregistrée ; Tessera ne se connecte jamais au catalogue.
- **Non fait** : signature des éditeurs (champ réservé), modules payants (exclus par décision du porteur).
- **Tests** : `tests/catalogue.test.js` (nouveau, dont la conformité du catalogue du dépôt) ; parcours des écrans (exemple référencé au catalogue).
- **Documents** : `docs/modules.md` § 9 bis (fait) ; `docs/architecture.md` (catalogue) ; `docs/fiche-technique.md` (catalogue publié sur le site du projet, aucune connexion) ; kit (administrateur, responsable de la sécurité informatique : comparaison au catalogue) ; `README.md` (lien vers le catalogue) ; `CHANGELOG.md`.

### Version 0.129.1 — Continuité du projet sans le porteur (21 décembre 2026, accord du porteur)

Demande du porteur (19 décembre 2026) : faciliter la continuité du déploiement, du développement et de la maintenance en son absence, l'unicité du porteur pouvant freiner l'adoption. Note d'analyse remise au porteur ; trois points retenus le 21 décembre 2026 : fiche du kit, guide des contributeurs, tests planifiés.

- **Kit, document 21** `kit/21-continuite-reversibilite.md` (nouveau, ligne ajoutée à `kit/README.md`) : ce qui continue et ce qui s'arrête sans le porteur, ce que l'établissement garde (copie de chaque version avec `-Archive`, miroir interne, code de secours, administrateur fonctionnel et suppléant), reprise des données (exports existants ; limite : pas d'export complet de tous les modules en un fichier ouvert), niveau de service (sans garantie, EUPL-1.2 art. 7 et 8), pistes (plusieurs mainteneurs, référents fonctionnels, mutualisation, clause de continuité), avis attendus. PDF à générer par le flux « Documentation ».
- **`CONTRIBUTING.md`** (nouveau) : guide des contributeurs humains (lecture, lancement, visite du code, conventions, proposition d'une modification, décisions fonctionnelles, flux GitHub, reprise du projet). Lien ajouté au `README.md`.
- **Flux « Veille mensuelle »** `.github/workflows/veille.yml` (nouveau) : le 1er de chaque mois, tests unitaires (dernière version de Node) et parcours des écrans (dernière version de Playwright et de Chromium) sur `main` ; en cas d'échec, ticket étiqueté « veille » ouvert ou complété. Tâches `veille-tests` et `veille-ecrans`, distinctes des tâches exigées par la règle « Branches publiées ».
- **À écrire** : `CLAUDE.md` (tableau des documents de référence : `CONTRIBUTING.md` ; § 6 : flux « Veille mensuelle ») ; `docs/reprise.md` (où trouver quoi : `CONTRIBUTING.md`, kit 21 ; flux de veille) ; `docs/fiche-projet.md` (une phrase sur la continuité, renvoi au kit 21) ; `docs/fiche-technique.md` (veille mensuelle : existant ; continuité et réversibilité) ; `kit/15` (archivage de chaque version par le service informatique), `kit/18` (§ 5 : clause de continuité, niveau de service) ; `SECURITY.md` (contrôles automatiques : veille mensuelle) ; `CLAUDE.md` § 7 : points à valider du kit 21 § 8 ; `CHANGELOG.md` (entrée 0.129.1).
- **Jeu de démonstration, congés en fin d'année** (défaut révélé par le parcours des écrans le 21 décembre 2026) : en décembre, les congés fictifs (deux à six semaines à venir) tombaient en janvier, hors du tableau de l'année en cours, et l'écran du jour du tableau du service (limité à la fin du tableau) n'en montrait aucun. `demo-conges.js` prolonge le tableau fictif de l'année jusqu'à douze semaines après la date du jour (« Année N et début N+1 »). À noter pour le porteur : un cadre réel voit le même effet en fin d'année (35 jours affichés, coupés au 31 décembre) ; afficher la suite dans le tableau de l'année suivante serait une évolution de l'interface, non faite.
- **Pistes laissées au porteur** (non développées) : successeur du compte GitHub, organisation GitHub (l'adresse du site changerait, avec la ligne `ADRESSE` du script et le kit), co-mainteneur, signalement des failles à deux personnes, clause de continuité dans l'annexe sur la propriété, description du format des fichiers de données.

### Version 0.130.0 — Barre par groupes (22 décembre 2026, première étape du report de la maquette dans Tessera)

Décisions du porteur : disposition par groupes (20 décembre 2026, retenue sur maquette) ; report de la maquette dans Tessera en commençant par « La nouvelle disposition d'abord » (22 décembre 2026). Première partie : la barre ; seconde partie, à suivre : les Paramètres par groupes.

- **Principe** : la barre montre des groupes, les modules sont les onglets du groupe (rangée en tête de la fenêtre), les onglets du module viennent dessous. Groupes : Aujourd'hui, Agenda, Mes documents, Unité, Isolement et contention (bouton propre, aussi en partie dans Unité), Équipe, Logistique, Qualité, « Autres modules » (modules sans place ni thème), Administration en dernier. Messagerie : icône fixe en haut de l'écran avec son compteur ; Retours sur Tessera : menu « Plus ». Un groupe sans rien d'ouvert à l'agent est absent ; un seul module : ouvert directement, sans rangée de plus. **Droits inchangés.**
- **Désactivée par défaut** (« un bouton par module », comportement précédent inchangé) ; activée dans la démonstration.
- **Contrat d'un module** : `groupes: [{ groupe, rang, libelle, onglets }]` ; places « seul », « entete », « menu » ; sans déclaration, groupe du thème. Contrôlé par `modules.js`, transmis aussi par les modules isolés.
- **Réglage commun** `groupesBarre` : `{ active, dispositions: { '*' | service: { ordre, masques, modules: { <module>: [places] } } } }`. Administrateur : activation, établissement, services (Administration → Réglages généraux → Disposition et affichage → « Barre par groupes », depuis la 0.131.0) ; cadre : ses services (onglet « Page « Aujourd'hui » et barre »), une fois la barre par groupes activée. Contrôlé à l'écriture et à la lecture (`session.js`). Ajouté au jeu de formation, à l'export des réglages (groupe « affichage »), aux libellés du journal.
- **Préférence de l'agent** `groupesBarre` : `{ mode, ordre, masques }` ; « Disposer la barre… » (menu « Plus ») ou « Barre par groupes… » (menu « Modules ») : présentation (comme l'établissement, par groupes, un bouton par module), ordre, groupes masqués, position.
- **Compteurs** : somme des informations des modules du groupe ; un module présent dans deux groupes n'est compté qu'une fois (son bouton propre d'abord).
- **Fichiers** : `app/js/groupes-barre.js` (logique), `app/js/ui-groupes-barre.js` (réglages, dans `SUITE`), `app/js/ui.js` (barre, en-tête, fenêtre ; règle des onglets ouverts réunie dans `ongletPermis`), `app/css/app.css`.
- **Tests** : `tests/groupes-barre.test.js` ; parcours des écrans et relevé d'accessibilité (un écran par groupe).
- **Écarts avec la maquette, à reprendre avec les modules concernés** : groupe « Patient » (vient avec le plan de soins, les prescriptions et les transmissions), documents filtrés dans chaque groupe, « Mes documents » rangé par origine, bouton rouge « Secours du DPI », pharmacie, mouvements, recueil ATIH ; menu de l'agent (Mon compte) et nom « Paramètres » : avec la seconde partie.
- **Documents** : `docs/architecture.md` (interface en fenêtres, contrat, socle), `docs/modules.md` § 3 (élément `groupes`), `CLAUDE.md` § 3 (interface en fenêtres), guides des agents et du cadre, kit (administrateur), captures du guide IDE / AS si l'établissement active les groupes, `CHANGELOG.md`.
- **À valider par le porteur** : l'activation par défaut un jour pour tous ; les libellés des groupes ; ce que l'unité montre d'Isolement et contention (tableau de bord et surveillance des CSI).

### Version 0.131.0 — Paramètres par groupes (22 décembre 2026, deuxième partie de « La nouvelle disposition »)

- **Présentation** : avec la barre par groupes, la fenêtre « Administration » devient **« Paramètres »** (dernier bouton de la barre) : groupes à gauche (liste déroulante sur petit écran), recherche dans les titres des rubriques et de leurs panneaux, cartes, page de détail avec le chemin suivi. Sans la barre par groupes : Administration inchangée, à une rubrique près (ci-dessous).
- **Groupes** : Accueil, Mes réglages, Établissement et services, Agents et accès, Sécurité, Données et conservation, Disposition et affichage, Validations, Modules installés, À propos ; puis les réglages des modules, dans les groupes de la barre. **Mêmes rubriques, mêmes droits** : administrateur, tout ; cadre, ses rubriques ; autres agents, « Mes réglages » et « À propos » seulement.
- **Nouvelle rubrique « Disposition et affichage »** dans les réglages généraux (barre par groupes, barre des modules, page « Aujourd'hui »), retirée de « Établissement et services », dans les deux présentations.
- **Mes réglages** : mot de passe, affichage, thème, barre, page « Aujourd'hui » (fenêtres existantes ; toujours aussi dans le menu « Plus »).
- **Fichiers** : `app/js/parametres.js` (rangement, recherche), `app/js/ui-parametres.js` (`SUITE`), `app/js/ui.js` (`rubriquesAdmin` séparé de `vueAdmin`), `app/css/app.css`. Un onglet du socle non rangé rejoint « Établissement et services » (jamais perdu).
- **Tests** : `tests/parametres.test.js`, parcours des écrans (chaque groupe ouvert).
- **Congés, thème sombre** : jours d'une période d'information (vacances scolaires) illisibles dans le tableau du service (défaut relevé par le contrôle d'accessibilité) ; teinte allégée.
- **Écarts avec la maquette** : mode secours, listes et nomenclatures, protocoles, champs obligatoires, options pour les développeurs, notifications et « mes vues » : avec les modules concernés.
- **Textes à revoir** : les renvois « Administration → … » de l'interface et des guides restent justes sans la barre par groupes ; préciser « ou Paramètres ».
- **Documents** : `docs/architecture.md` (administration unique), `CLAUDE.md` § 3, guides, kit (administrateur), `CHANGELOG.md`.

### Version 0.132.0 — Prescriptions et surveillance, premier lot : listes et ordonnance (22 décembre 2026)

Décisions du porteur : premier lot clinique du report de la maquette, « Listes et prescriptions » ; **listes des traitements et des dispositifs médicaux bien séparées** (22 décembre 2026).

- **Module `prescriptions`** (« Prescriptions et surveillance »), nouveau groupe **« Patient »** de la barre. Fonction soumise à avis `prescriptions` (délégué à la protection des données, responsable de la sécurité informatique, direction des soins et commission médicale), **livrée désactivée**, activée dans la démonstration. Le DPI reste la référence ; **aucun contrôle de dose, d'interaction ni d'allergie**.
- **Six listes** : traitements, dispositifs médicaux, soins, surveillances, examens, protocoles ; chacune a ses colonnes. Liste de l'établissement (administrateur), complétée ou adaptée par service (cadre). Recherche, ajout, modification, retrait, import (Excel, CSV) avec compte rendu des lignes écartées, export. Un fichier de dispositifs médicaux est refusé dans la liste des traitements et inversement ; un même code ne peut pas figurer dans les deux. Listes de départ pour les soins, surveillances et examens ; traitements, dispositifs et protocoles vides, à importer par l'établissement.
- **Ordonnance** par patient et par séjour : traitements, soins et surveillances, examens ; rythmes (heures fixes, toutes les X heures, tous les X jours, une fois, si besoin, en continu) ; perfusions avec conversion affichée et sa formule (ml/h, gouttes/min, volume sur 24 h, durée de la poche) ; dispositifs médicaux d'un soin ; seuil d'appel ; modifier, suspendre, reprendre, arrêter ; historique complet. Prescription hors liste : discrète, médecin seulement.
- **Qui prescrit** : médecin (prescription médicale) ; IDE au titre du rôle propre, d'un produit de la liste IDE ou d'un protocole (référence exigée, réglable) ; aide-soignant : soins et surveillances que la liste lui ouvre. Un rôle fourni non médical ne peut jamais recevoir le droit de prescription médicale ; un rôle créé par l'établissement le peut.
- **Traçabilité** : une prescription ne s'annule pas depuis le journal (elle s'arrête, avec sa trace), sauf annulation immédiate de sa propre saisie ; le droit est vérifié à l'écriture et à la lecture selon le contenu de la saisie (contrat : `saisies.sansAnnulation`, `saisies.droitSaisie`).
- **Saisies** : `PRESCRIPTION`, `PRESCRIPTION_MODIFICATION`, `PRESCRIPTION_ETAT`, `PRESCRIPTIONS_LISTE`. **Réglage** : `prescriptions.obligatoires` (`indication`, `protocole`, `motifArret`).
- **Fichiers** : `listes-soins.js`, `module-prescriptions.js`, `ui-listes-soins.js`, `ui-prescriptions.js`, `demo-prescriptions.js` ; `session.js`, `groupes-barre.js`.
- **Tests** : `tests/prescriptions.test.js`, parcours des écrans, relevé d'accessibilité (fenêtre de prescription).
- **Lots suivants** : plan de soins et administrations, lecture des changements de traitement par chaque IDE, pancarte, cathéters, seringues électriques, créateur de soin (formulaires), circuit des protocoles, allergies dans le bandeau, recueil ATIH.
- **Documents** : `CLAUDE.md` § 1 et § 7, `docs/architecture.md` (nouveau module, contrat), `docs/fiche-technique.md`, `docs/fiche-projet.md`, kit (délégué, responsable de la sécurité informatique, direction des soins et commission médicale ; pharmacie : livret à importer), `CHANGELOG.md`.
- **À valider** : qui peut prescrire quoi (rôle propre, liste IDE, protocoles) ; listes de départ et ce qu'elles ouvrent aux aides-soignants ; prescription médicale par un rôle créé par l'établissement ; durée de conservation ; avis du pharmacien sur les conversions de débit.
- **Correctif du socle, fausse alerte d'intégrité** : quand l'écran, la minuterie et une relecture des journaux demandaient une lecture en même temps, chaque saisie pouvait être comptée deux fois en mémoire ; la saisie suivante écrivait alors un repère d'intégrité trop élevé, et le contrôle signalait à tort des saisies manquantes (l'effacement des données échues était refusé). Aucune saisie perdue. Les doublons sont écartés à la lecture et à l'enregistrement (`session.js`, `sansDoublons` ; test dans `tests/session.test.js`). Un repère faussé par une version précédente reste signalé : l'administrateur en prend acte. À écrire : `CHANGELOG.md`, `docs/fiche-technique.md` (intégrité).

### Version 0.133.0 — Prescriptions et surveillance : plan de soins et tour du service (22 décembre 2026)

Suite du report de la maquette (accord du porteur du 22 décembre 2026). Module toujours livré désactivé (Validations, fonction `prescriptions`).

- **Décisions du porteur reprises de la maquette** : jamais de validation en avance (fenêtre réglable, 1 h par défaut) ; une prise se déplace, avec motif ; motif de non-administration dans une liste, plus « Autre » ; si besoin à l'heure donnée, passée ou présente ; intervalle minimum et maximum sur 24 h **écrits par le prescripteur** bloquants (même dénomination, toutes les lignes du patient : simple comparaison avec la prescription, jamais un contrôle de dose ou d'interaction) ; seul l'agent qui a validé corrige, la première saisie reste visible ; « Signaler un problème » par tout agent qui administre ; validation groupée d'un même horaire, tout coché ; poche suivante calculée depuis la dernière posée ; **chaque IDE confirme la lecture des changements de traitement**, sans blocage, réglable par le cadre (service) ou l'administrateur (établissement), affichés 7 jours.
- **Fichiers** : `app/js/plan-soins.js` (calcul des horaires, reconstitution, contrôles), `app/js/ui-plan-soins.js` (écrans), `ui-prescriptions.js` (choix du patient, bandeau et accès tracé partagés), `demo-prescriptions.js`, `app.css` (`.ps-*`), `tests/plan-soins.test.js`.
- **Saisies nouvelles** : `ADMINISTRATION` (une ou plusieurs prises d'un patient), `ADMINISTRATION_CORRECTION`, `ADMINISTRATION_SIGNALEMENT`, `ADMINISTRATION_DEPLACEMENT`, `PRESCRIPTION_LECTURE` ; elles ne s'annulent pas depuis le journal (l'annulation immédiate par l'auteur, quelques secondes après la saisie, reste possible comme partout) ; reprises dans le droit d'accès et suivant le patient (conservation, fusion).
- **Double validation** : si deux postes valident la même prise avant de se synchroniser, les deux saisies sont gardées et la case l'indique (×2) avec un avertissement.
- **Droits** : `prescriptions.administrer` (IDE par défaut) ; les aides-soignants valident les soins marqués « AS » de la liste.
- **Réglages** : `planSoins` (`'*'` ou service : `avance`, `retard`, `motifs`, `lecture { qui, bloquant, jours }`) ; champs obligatoires désactivables ajoutés : motif de non-administration, motif de déplacement, justification d'une quantité différente.
- **Alertes** : compteur du groupe Patient et message « Plan de soins, en retard » pour les agents qui administrent.
- **Reste pour les lots suivants** : évaluation de la douleur, détails propres à chaque voie (site, lot), registre des stupéfiants, traitements remis pour une permission, cathéters, liens avec la pancarte et les transmissions ciblées, impression du plan, proposition aux autres prises du même moment après un vomissement.
- **Points à valider** : direction des soins, commission médicale et pharmacien (fenêtre d'une heure, délai de retard, règles bloquantes d'intervalle et de maximum) ; délégué à la protection des données (administrations nominatives, traces de lecture par agent : représentants du personnel aussi) ; actes ouverts aux aides-soignants par les listes de départ.
- **Documents à mettre à jour** : `docs/architecture.md`, `docs/fiche-technique.md`, `kit/13`, `kit/17`, `CLAUDE.md` § 7, `CHANGELOG.md`.

### Version 0.134.0 — Prescriptions et surveillance : pancarte (22 décembre 2026)

Suite du report de la maquette (« Oui » du porteur, 22 décembre 2026). Même fonction soumise à avis (`prescriptions`), livrée désactivée.

- **Pancarte en tête du plan de soins**, sur le même axe du temps, repliable : courbes (pression artérielle, pouls, température), une ligne par mesure, valeur hors des seuils prescrits signalée (« ! » et couleur). Clic sur une valeur : détail et correction ; clic sur une case vide : saisie à cette heure (jamais à l'avance) ; clic sur le titre : historique (24 h, 7 jours, 30 jours, séjour, dates ; par mesure ou par jour ; courbe et tableau).
- **Mesures** : pression artérielle, pouls, température, saturation, fréquence respiratoire, glycémie capillaire, douleur (échelles EN, EVA, EVS, Algoplus, localisation et type), score de Glasgow, poids, taille, entrées, sorties, selles. Les bornes de saisie écartent les fautes de frappe, sans rien dire de l'état du patient.
- **Seuils d'appel prescrits** : à la prescription d'un soin ou d'une surveillance relié à la pancarte, « moins de » et « plus de » par mesure. Tessera compare la mesure à ce qu'a écrit le prescripteur, sans autre interprétation, et affiche « Prévenez le médecin ».
- **Lien avec les soins** : valider une surveillance ouvre ses mesures ; une mesure saisie propose de valider le soin prévu le plus proche (120 minutes au plus, réglable). Une seule saisie `MESURE` porte les deux (`prises`), avec les contrôles et les droits d'une administration.
- **Température selon le lieu de prise** : correction **désactivée par défaut**, réservée à l'administrateur ; valeurs proposées (buccale + 0,3 ; axillaire et inguinale + 0,5) à fixer par l'établissement ; valeur mesurée et lieu toujours gardés.
- **Bandeau du patient** : jour d'hospitalisation (J0 : jour d'entrée), dernier poids, taille, indice de masse corporelle.
- **Fichiers** : `app/js/pancarte.js`, `app/js/ui-pancarte.js`, `app.css` (`.pa-*`), `tests/pancarte.test.js` ; colonne « Mesures de la pancarte » des listes Soins et Surveillances (`listes-soins.js`), import et export compris.
- **Saisies** : `MESURE`, `MESURE_CORRECTION` (par l'auteur seulement ; correction ou retrait, raison obligatoire). **Accès** : `prescriptions.mesures` ; IDE, AS et médecins par défaut.
- **Réglages** : `pancarte` (`'*'` ou service : `lignes`, `lien` ; `'*'` seulement : `correction`) ; préférence de l'agent `pancarte.lignes` ; champs obligatoires ajoutés : au moins une mesure pour valider une surveillance (oui), lieux de prise (non).
- **Reste pour les lots suivants** : grilles d'hydratation et d'alimentation, scores (Cushman, CIWA-Ar, RUD…) et créateur de formulaires de soins, volumes des perfusions ajoutés aux entrées, réévaluation de la douleur, vomissement noté dans la pancarte, mesures propres à l'établissement.
- **Points à valider** : direction des soins et commission médicale (lignes par défaut, délai de 120 minutes, correction de la température, unité de la glycémie en g/l) ; délégué à la protection des données (mesures nominatives).
- **Documents à mettre à jour** : `docs/architecture.md`, `docs/fiche-technique.md`, `kit/13`, `kit/17`, `CLAUDE.md` § 7, `CHANGELOG.md`.

### Version 0.135.0 — Secours du DPI : mode secours, reprise dans le DPI, plan imprimé sur 24 h (22 décembre 2026)

Suite du report de la maquette (« Ok » du porteur, 22 décembre 2026). Nouveau module `secours`, fonction soumise à avis `secours-dpi`, livrée **désactivée** (Validations : délégué à la protection des données, responsable de la sécurité informatique, service informatique, direction des soins).

- **Décisions du porteur** : modules réglés « toujours » ou « seulement pendant un incident », par établissement et par service (« jamais » : module désactivé pour le service) ; activation par les IDE, le cadre et l'administrateur (réglable par les rôles), depuis « Plus » ou les Paramètres ; la page explique pourquoi l'activer et ce que cela fait (textes modifiables par l'administrateur) ; « Secours du DPI » en rouge, en tête de la barre, seulement pendant un incident puis la reprise ; après l'arrêt, la reprise reste affichée jusqu'à ce que tout soit repris **et** validé par le cadre ou l'administrateur.
- **Reprise** : liste par patient de ce qui a été saisi ou modifié dans Prescriptions et surveillance pendant l'incident, lue à la volée (`prescriptions.aReprendre`) ; prescriptions médicales marquées par le médecin seul, le reste par l'IDE ou le cadre ; « Ressaisi », « Rien à ressaisir » avec motif, « Remettre à ressaisir » ; une saisie arrivée ensuite d'un autre poste rouvre la reprise ; un exercice se clôt sans rien ressaisir.
- **Choix de Claude, à confirmer** : fonction active et rien de réglé → Prescriptions « seulement pendant un incident » ; fonction désactivée → rien ne change ; suivi illisible (clé manquante) → module laissé ouvert ; pendant la reprise, Prescriptions en lecture seule dans un service réglé « seulement pendant un incident » ; début de l'incident au plus 7 jours avant ; les saisies du secours ne s'annulent pas depuis le journal.
- **Impression du plan sur 24 h** : un patient ou tout le service, A4 paysage, début au choix, catégories cochées, lignes vierges (0, 4, 8, 12), mesures à noter, « Ne plus donner », homonymes, signatures, identité répétée sur chaque feuille ; inscrite au journal (`PRESCRIPTIONS_IMPRESSION` : patients et heure de début, sans contenu). Les allergies ne sont pas dans Tessera : ligne à recopier du dossier.
- **Limite** : l'état « seulement pendant un incident » règle l'affichage ; les droits et les clés ne changent pas.
- **Fichiers** : `module-secours.js`, `ui-secours.js`, `impression-soins.js`, `ui-impression-soins.js`, `demo-secours.js`, `app.css` (`.se-*`, `.im-*`), `tests/secours.test.js`. **Saisies** : `SECOURS_ACTIVATION`, `SECOURS_ARRET`, `SECOURS_REPRISE`, `SECOURS_FIN`. **Réglage** : `secours { modules, textes }` (administrateur).
- **Reste pour plus tard** : import de la sauvegarde du DPI, travail à plusieurs postes sans réseau, reconstitution depuis une clé.
- **Points à valider** : direction des soins et direction (place dans la procédure dégradée, qui active, qui valide la reprise) ; délégué à la protection des données (durée de conservation, documents imprimés nominatifs) ; responsable de la sécurité informatique et service informatique.
- **Documents à mettre à jour** : `docs/architecture.md`, `docs/fiche-technique.md`, `kit/10`, `kit/13`, `kit/14`, `kit/15`, `kit/17`, `CLAUDE.md` § 1 et 7, `CHANGELOG.md`.

### Version 0.136.0 — Transmissions ciblées (22 décembre 2026)

Suite du report de la maquette (« Ok » du porteur, 22 décembre 2026). Nouveau module `transmissions`, fonction soumise à avis `transmissions`, livrée **désactivée** (Validations : délégué à la protection des données, responsable de la sécurité informatique, direction des soins). Le tableau de transmissions de la Vue d'ensemble (`transmissions.js`) est un autre outil, inchangé.

- **Décisions du porteur** (19 au 22 décembre 2026) : cible choisie dans une liste codée ou « Autre » ; données, actions, résultats ; module séparé de Prescriptions, qui ne garde que des liens ; l'élément du plan est une donnée de la transmission ; un soin du rôle propre décidé dans une transmission passe au plan ; jamais de modification (résultat complété, rectificatif motivé) ; clore une cible vaut pour toute la cible du patient ; lu / non lu par agent, « depuis la dernière relève », épinglées, synthèse de relève imprimable ; réévaluation programmée ; « donnée de tiers » et « réservée au pôle ».
- **Écrans** : groupe Patient → Transmissions (cibles à gauche, fil par jour et par équipe, filtres, recherche) ; groupe Unité → Relève (transmissions du service, non lues par défaut ; synthèse de relève) ; plan de soins et ordonnance : repère « T » et bouton « Transmission… » sur une prescription, une prise ou une mesure.
- **Choix de Claude, à confirmer** : « lu » gardé dans les préférences de l'agent, visible de lui seul ; ses propres transmissions et celles de plus de 7 jours (réglable) comptent comme lues ; un complément ou un rectificatif d'un autre agent remet la transmission en « non lue » ; « réservée au pôle » est un masquage à l'écran, **pas un chiffrement distinct** (sans pôle réglé : le service de rédaction) et un rectificatif suit les restrictions du texte corrigé ; l'administrateur n'est pas masqué ; rectificatif ouvert à tout agent qui écrit, motif obligatoire (désactivable) ; motif « Erreur de patient » → transmission écartée, absente de la synthèse et du droit d'accès ; une nouvelle transmission sur une cible close la rouvre ; saisie datée de 7 jours au plus en arrière ; le journal ne montre que la cible.
- **Secours du DPI** : Transmissions réglable « toujours » ou « seulement pendant un incident » (défaut quand le secours est actif) ; la reprise liste les transmissions de l'incident ; sa fin ne se valide que par un agent qui lit tous les modules concernés.
- **Entre modules** : formulaires `transmissions.nouvelle` et `prescriptions.soin` ; fournitures `transmissions.aReprendre` et `prescriptions.deTransmission`. Les repères du plan sont affichés par le module Transmissions lui-même (pas de fourniture, pour éviter une dépendance circulaire).
- **Fichiers** : `module-transmissions.js`, `ui-transmissions-ciblees.js`, `demo-transmissions.js`, `app.css` (`.tc-*`), `tests/transmissions-ciblees.test.js`. **Saisies** : `TRANSMISSION`, `TRANSMISSION_SUITE`, `TRANSMISSION_RECTIFICATIF`, `TRANSMISSION_CIBLE`, `TRANSMISSION_EPINGLE` ; champ `transmission` de `PRESCRIPTION`. **Accès** : `transmissions.consulter`, `transmissions.ecrire` ; IDE, AS et cadre écrivent, médecins lisent. **Réglage** : `transmissions` (`'*'` ou service : `cibles`, `debuts`, `motifRectificatif`, `jours`) ; préférence `transmissionsLues`.
- **Reste pour les lots suivants** : transmission de groupe depuis un événement de l'agenda et lien vers l'agenda, soin « fait maintenant » avec son résultat, actions en lignes codées, observations médicales.
- **Points à valider** : délégué à la protection des données (données de tiers, communication du dossier, conservation, transmission écartée) ; responsable de la sécurité informatique (« réservée au pôle » sans clé propre) ; direction des soins (liste des cibles, heures des équipes, double saisie avec le DPI).
- **Documents à mettre à jour** : `docs/architecture.md`, `docs/fiche-technique.md`, `kit/13`, `kit/14`, `kit/17`, `CLAUDE.md` § 1 et 7, `CHANGELOG.md`.

### Version 0.137.0 — Unité : chambres, mouvements, admission ; unité de la glycémie (23 décembre 2026)

Suite du report de la maquette (« Ok » du porteur, 23 décembre 2026). Première partie du lot Unité ; la seconde portera sur la liste des patients (jours d'hospitalisation, motif, colonnes renommées, vues du cadre, patients sortis) et l'onglet Isolement et contention de la fiche. Aucun module nouveau, aucune fonction soumise à avis.

- **Décisions du porteur** (22 décembre 2026) : déplacer un patient depuis la vue des chambres ; vers une chambre d'isolement, proposer la mesure ; chambre hôtelière gardée, en violet ; patients admis « à installer » ; lit occupé : annuler, inverser ou mettre l'occupant en attente ; permissions estompées, retour toujours validé à la main ; occupation à une date passée sur un fond différent ; bouton Admission (« IPP », numéro permanent du patient), statut de l'identité seulement, matricule INS jamais conservé. Unité de la glycémie réglable (23 décembre) ; retard du plan de soins : 1 heure par défaut, déjà réglable.
- **Écrans** : l'onglet « Plan du service » s'appelle « Chambres » (Patients, Isolement et contention, Vue d'ensemble) ; clic sur un patient puis « Placer ici », ou glisser-déposer ; fiche par le bouton « Fiche » (clic direct pour qui ne saisit pas les séjours) ; onglet « Mouvements » (période, type) ; mouvements du séjour dans la fiche ; droit d'accès complété.
- **Choix de Claude, à confirmer** : les mouvements restent dans le module Patients (pas de module Séjours séparé) ; un mouvement ne se saisit ni à l'avance ni avant un mouvement déjà enregistré ; changement de service : le séjour continue, le patient arrive « à installer » ; service sans Tessera : sortie avec sa destination ; motifs et mode de sortie facultatifs ; prénom, date de naissance et sexe obligatoires à l'admission (désactivable) ; déplacement ouvert aux rôles qui saisissent les séjours (IDE, secrétaire, cadre ; pas les aides-soignants) ; CSI en chambre ouverte affichée en jaune, le violet étant réservé à la chambre gardée pendant une mesure.
- **Permission** : horaires repris de l'Agenda si l'agent y a accès, avec l'état de la validation ; Tessera signale une permission non validée, sans bloquer.
- **Occupation passée** : reconstituée à partir des saisies, y compris anciennes ; « chambre supposée » quand la chambre a été saisie après la date affichée ; plan (pièces) actuel.
- **Glycémie** : g/l (défaut), mmol/l ou mg/dl, par établissement et par service ; valeur gardée en g/l avec l'unité de la saisie, convertie à l'affichage (180,16 g/mol) ; seuils prescrits convertis de même.
- **Fichiers** : `mouvements.js`, `ui-mouvements.js`, `ui-chambres.js`, `module-patients.js`, `module-isocont.js`, `pancarte.js`, `ui-pancarte.js`, `app.css` (`.ch-*`), `tests/mouvements.test.js`. **Saisie** `SEJOUR` complétée : `mvt { heure, motif, inversion }`, `permission { depart, retourPrevu }` ou `null`, `modeSortie`, `destination`. **Saisie** `MESURE` : `unites`. **Réglages** : `mouvements { motifsChambre, modesSortie, identiteComplete }` (administrateur, cadre pour ses services) ; `pancarte.unites`. **Entre modules** : formulaire `isocont.mesure` ; option `au` de `isocont.enCours`.
- **Points à valider** : direction des soins et bureau des entrées (admission saisie dans Tessera en plus du logiciel d'admission, modes de sortie) ; cellule d'identitovigilance (traits obligatoires, identité provisoire par défaut) ; délégué à la protection des données (permissions, destination de sortie et motifs : registre, conservation) ; commission médicale (unité de la glycémie).
- **Documents à mettre à jour** : `docs/architecture.md` § 7, `docs/fiche-technique.md`, `kit/13`, `kit/17`, guide pratique IDE / AS (chambres, admission), `CLAUDE.md` § 1 et 7, `CHANGELOG.md`.

### Version 0.138.0 — Unité : liste des patients, patients sortis, mesures du patient (23 décembre 2026)

Seconde partie du lot Unité (« Ok » du porteur, 23 décembre 2026). Aucune saisie nouvelle, aucune fonction nouvelle soumise à avis.

- **Confirmé par le porteur** (23 décembre 2026) : déplacements de patients ouverts aux IDE, secrétaires et cadres, pas aux aides-soignants (0.137.0).
- **Demandes du porteur** (22 décembre 2026) : colonnes de la liste (chambre, nom, prénom, sexe, naissance, entrée, jours d'hospitalisation, motif, mode en psychiatrie seulement, médecins, référents), tri par le titre, titres modifiables, affichages réglés par le cadre pour son service, chambre gardée en violet ; patients sortis dans une fenêtre (période ou dates, mêmes colonnes précédées de la date et du mode de sortie, tri), aussi depuis Chambres ; liste à une date passée ; onglet Isolement et contention de la fiche (mesures, bilan, graphique de l'heure à l'année).
- **Motif d'hospitalisation** : lu à la volée dans la feuille de staff du module Données cliniques (fonction `dossier-clinique`, livrée désactivée), avec ses règles d'accès (« accès restreint » sinon) ; aucune copie dans le module Patients. Colonne absente tant que la fonction est désactivée.
- **Choix de Claude, à confirmer** : affichage « Liste du service » ajouté et ouvert par défaut (les affichages réglés par un établissement et le dernier choix de chaque agent sont gardés) ; J0 = jour d'entrée ; affichages du service proposés avant ceux de l'administrateur ; à une date passée, médecins et référents sont ceux d'aujourd'hui, colonnes des autres modules masquées ; graphique élargi au-delà de 400 barres ; onglet de la fiche limité aux mesures des services de l'agent.
- **Fichiers** : `liste-patients.js`, `ui-liste-patients.js`, `mesures-patient.js`, `ui-mesures-patient.js`, `ui-patients.js` (tables communes), `ui-clinique.js` (`U.clinique.motif`), `tests/liste-unite.test.js`. **Réglage** : `patientsListe.vuesServices { service: [{ id, nom, reglage }] }` (cadre pour ses services), `reglage.libelles`.
- **Points à valider** : délégué à la protection des données (motif visible dans une liste pour les lecteurs des données cliniques).
- **Documents à mettre à jour** : `docs/architecture.md` § 7, `docs/fiche-technique.md`, guide pratique IDE / AS, `CHANGELOG.md`.

### Version 0.139.0 — Observations médicales, suivi et bons somatiques (23 décembre 2026)

Suite du report de la maquette (« Ça me va » du porteur, 23 décembre 2026). Nouveau module `observations`, fonction soumise à avis `observations`, livrée **désactivée** (Validations : délégué à la protection des données, responsable de la sécurité informatique, direction des soins).

- **Décisions du porteur** (20 au 23 décembre 2026) : observations écrites par les médecins, lues par l'équipe selon les droits ; « donnée de tiers » et « réservée au pôle » ; lien « Voir les changements » quand le médecin modifie ses prescriptions ; bon somatique émis par un infirmier ou un médecin, ou depuis une transmission ciblée, lisible depuis le bon ; pris en charge puis conclu par un médecin ; pas de suivi somatique séparé en médecine, chirurgie, obstétrique (réglage par service).
- **Écrans** : groupe Patient → Observations médicales (chronologie : observations, changements de prescription, bons conclus ; onglet Suivi somatique : repères et bons) ; groupe Unité → Bons somatiques (en attente, conclus ou annulés depuis 2 jours) ; Aujourd'hui (bons en attente ; ses bons conclus depuis 24 h) ; transmissions : bouton « Demander un examen somatique » et état du bon.
- **Choix confirmés par le porteur** (23 décembre 2026) : cadre autorisé à émettre un bon, aide-soignant lecteur seulement ; administrateur lecteur, jamais auteur d'une observation ; seul l'auteur rectifie son observation, un autre médecin peut seulement signaler une erreur de patient ; un bon est annulé par son auteur ou un médecin, avec un motif ; un autre médecin peut prendre le relais ; antécédents gardés d'un séjour à l'autre, avis et date de réévaluation propres au séjour ; changements d'un même médecin à moins d'une heure regroupés ; dernières mesures recopiées dans le bon au moment de la demande (case à décocher) ; rappel des 24 heures affiché pour les soins sans consentement, sans alerte.
- **Secours du DPI** : module réglable « toujours » ou « seulement pendant un incident » ; observations, repères et bons figurent dans la reprise.
- **Fichiers** : `module-observations.js`, `ui-observations.js`, `demo-observations.js`, `app.css` (`.ob-*`, `.tc-origine`), `tests/observations.test.js`. **Saisies** : `OBSERVATION`, `OBSERVATION_RECTIFICATIF`, `REPERES_SOMATIQUES`, `BON_SOMATIQUE`, `BON_SOMATIQUE_PRISE`, `BON_SOMATIQUE_CONCLUSION`, `BON_SOMATIQUE_ANNULATION`. **Accès** : `observations.consulter`, `observations.bon`, `observations.medecin`. **Réglage** : `observations` (`'*'` ou service : `natures`, `motifs`, `bons`, `descriptionObligatoire`, `conclusionObligatoire`, `motifRectificatif`). **Entre modules** : formulaire `observations.bon` ; fournitures `observations.aReprendre`, `observations.deTransmission`, `prescriptions.changements`.
- **Points à valider** : délégué à la protection des données (donnée de tiers, conservation, communication du dossier) ; responsable de la sécurité informatique (« réservée au pôle » sans clé propre) ; direction des soins et commission médicale (natures, motifs et délais des bons, circuit avec le médecin de garde, double saisie avec le DPI).
- **Documents à mettre à jour** : `docs/architecture.md`, `docs/fiche-technique.md`, `kit/13`, `kit/14`, `kit/17`, guide pratique IDE / AS, `CLAUDE.md` § 1 et 7, `CHANGELOG.md`.

### Version 0.140.0 — Suivi social (23 décembre 2026)

Suite du report de la maquette (« Ok » du porteur, 23 décembre 2026). Nouveau module `social`, fonction soumise à avis `suivi-social`, livrée **désactivée** (Validations : délégué à la protection des données, responsable de la sécurité informatique, direction des soins).

- **Maquette** : un onglet « Suivi social » du patient, écrit par l'assistant(e) de service social, lu selon les droits (entretiens, démarches). Le détail ci-dessous est proposé par Claude.
- **Écrans** : groupe Patient → Suivi social (situation, démarches, notes) ; groupe Unité → Démarches sociales (en cours, échéance proche ou dépassée, terminées) ; Aujourd'hui et pastille (échéances de ses démarches, ou de toutes pour le service social).
- **Choix confirmés par le porteur** (23 décembre 2026) : notes et situation écrites seulement par un rôle créé par l'établissement (« Assistant(e) de service social », comme « Psychologue ») ; cadre : lecture et suivi des démarches ; infirmiers et médecins : lecture ; aides-soignants et secrétaires : aucun accès par défaut (tout est réglable dans Rôles et accès) ; texte « réservé au service social » masqué à tous les autres, administrateur compris, l'existence de la note restant visible ; situation gardée d'un séjour à l'autre avec la mention « à revoir » ; démarche ouverte reprise au séjour suivant ; échéance signalée 7 jours avant (réglable) ; note datée de 30 jours au plus en arrière ; nom de l'assistant(e) social(e) et mesure de protection lus dans la fiche du patient, jamais recopiés.
- **À savoir** : un rôle créé par l'établissement ouvre aussi « Isolement et contention » en lecture (comportement existant du module Isocont pour tout rôle)  : laissé tel quel (« pas besoin de fermer l'accès », porteur, 23 décembre 2026).
- **Secours du DPI** : module réglable « toujours » ou « seulement pendant un incident » ; notes, situation et démarches figurent dans la reprise, sans le texte réservé.
- **Fichiers** : `module-social.js`, `ui-social.js`, `demo-social.js`, `app.css` (`.so-*`), `tests/social.test.js`. **Saisies** : `SOCIAL_NOTE`, `SOCIAL_RECTIFICATIF`, `SOCIAL_SITUATION`, `SOCIAL_DEMARCHE`, `SOCIAL_DEMARCHE_SUIVI`. **Accès** : `social.consulter`, `social.demarches`, `social.ecrire`. **Réglage** : `social` (`'*'` ou service : `natures`, `demarches`, `logements`, `ressources`, `couvertures`, `alerte`, `motifRectificatif`, `motifSansSuite`). **Entre modules** : fourniture `social.aReprendre`.
- **Points à valider** : délégué à la protection des données (données sociales, données de tiers, conservation, texte réservé dans l'export du droit d'accès) ; responsable de la sécurité informatique (texte réservé masqué à l'écran sans clé propre) ; direction des soins et service social (secret professionnel, partage avec l'équipe de soins, listes, double saisie avec le DPI).
- **Documents à mettre à jour** : `docs/architecture.md`, `docs/fiche-technique.md`, `kit/13`, `kit/14`, `kit/17`, `CLAUDE.md` § 1 et 7, `CHANGELOG.md`.

### Version 0.141.0 — Fin des transmissions : actions en lignes, transmission de groupe, soin « fait maintenant » (23 décembre 2026)

Suite du report de la maquette (« Ok pour la fin des transmissions », porteur, 23 décembre 2026). Aucun module nouveau, aucune fonction nouvelle soumise à avis : module Transmissions toujours livré désactivé.

- **Décisions du porteur** (20 décembre 2026) : les actions sont des lignes ; soins du rôle propre choisis dans la liste commune (codés), cochés « au plan » ; autres actions dans une liste, plus « Autre » ; un seul bouton « Ajouter une action » ; un soin ajouté au plan depuis une transmission se règle comme au plan et ses données se saisissent tout de suite ; transmission de groupe depuis un événement de l'agenda (cible et données communes, résultat propre à chaque patient, une transmission par patient présent), avec le lien gardé vers l'événement ; aucun accès au dossier d'un patient d'un autre service par ce lien, sauf bris de glace (motif dans une liste, plus « Autre »).
- **Écrans** : nouvelle transmission (lignes d'actions) ; fenêtre d'un événement de l'agenda : « Transmission de groupe… » et transmissions déjà liées ; carte d'une transmission : « Voir l'événement », repère « Transmission de groupe » ; prescription d'un soin : case « Fait maintenant » avec mesures et note ; bris de glace : motif dans une liste.
- **Choix de Claude, à confirmer** : liste de départ des actions ; résultat obligatoire pour chaque patient présent (désactivable, `resultatGroupe`) ; « Fait maintenant » décochée par défaut ; un soin coché « au plan » ouvre sa prescription après l'enregistrement de la transmission, une à la fois ; un soin prescrit peut être validé en dehors de ses heures prévues ; liste des motifs de bris de glace ; pour un patient d'un autre service, seuls son nom et son service sont affichés.
- **Fichiers** : `module-transmissions.js`, `ui-transmissions-ciblees.js`, `module-prescriptions.js`, `plan-soins.js`, `ui-plan-soins.js`, `ui-prescriptions.js`, `ui-agenda.js`, `acces-clinique.js`, `ui-acces-clinique.js`, `demo-agenda.js`, `demo-transmissions.js`, `app.css` ; `tests/transmissions-ciblees.test.js`, parcours des écrans et relevé d'accessibilité. **Saisie** `TRANSMISSION` complétée : `actions` (lignes codées ; le texte `a` reste écrit pour la lecture), `groupe`, lien `evenement` (identifiant et date de l'occurrence). **Réglage** `transmissions` complété : `actions`, `resultatGroupe`. **Entre modules** : fourniture `prescriptions.soinsPropres`, formulaire `transmissions.evenement`, champs `liste`, `element`, `consigne` du formulaire `prescriptions.soin`.
- **Points à valider** : direction des soins (liste des actions et des motifs de bris de glace) ; délégué à la protection des données (transmission de groupe : aucun autre participant nommé dans la transmission d'un patient).

## Versions 0.142.0 à 0.157.1 (24 et 25 décembre 2026) — reprises de `docs/a-documenter.md`

### Version 0.142.0 — Installation du dossier réseau (décisions du porteur du 24 décembre 2026)

- **Fichiers** : `kit/outils/installer-tessera.cmd` (nouveau), `kit/outils/mettre-a-jour-outil.ps1` (`-Installer`, `-Lanceur`), `tests/outils-windows.ps1` et tâche « outils-windows » de `tests.yml` (essai réel sous Windows PowerShell 5.1).
- **Guide d'installation (§ 3 bis, § 3 quater)** : poser `installer-tessera.cmd` seul dans le dossier « Tessera » du réseau ; il installe `app` et les outils, crée `data` s'il manque, indique qui peut modifier les dossiers sans changer aucun droit ; après l'initialisation des données dans `data`, le relancer : le dossier est fixé seul (même effet que `-Donnees`, donc plus de mode démonstration dans cette copie). Lecteur réseau converti en chemin `\\serveur\partage`. Autres données trouvées dans `data` : signalées, rien de changé. `-SansDonnees` est à redonner à chaque lancement avec ce fichier.
- **Organisation retenue pour le pilote** : `Tessera\app` en lecture seule pour les agents, `Tessera\data` en « Modifier » pour les seuls agents du pilote, dossier parent en écriture pour le compte de mise à jour. Le dossier non visible dans l'Explorateur n'est pas une protection.
- **Écran d'accueil** : dossier fixé, bouton « 1. Copier le chemin » puis « 2. Ouvrir le dossier des données… ».
- **Exports** : durées de conservation 1, 7 et 14 jours ajoutées (31 jours par défaut, inchangé).
- **À valider** : durée de conservation des exports (délégué à la protection des données) ; essai sur le partage réel, dont l'ouverture du dossier par chemin collé avec un compte ordinaire.

### Version 0.143.0 — Installation des postes (décisions du porteur des 23 et 24 décembre 2026)

- **Fichiers** : `kit/outils/installer-ce-poste.cmd` et `kit/outils/installer-poste.ps1` (nouveaux, à côté de `app` dans le dossier réseau, téléchargés avec les autres outils) ; `copie-locale-outil.ps1` recontrôle tous les fichiers de la copie à chaque passage ; `tests/poste-windows.ps1` (essai réel avec deux comptes ordinaires, sur une machine GitHub jetable).
- **Travail hors réseau (kit/10, § 3.2 et 3.3) et guide d'installation** : sur chaque poste, double-clic sur `installer-ce-poste.cmd`.
  - *Sans administrateur* : `C:\Tessera`, sinon « Documents publics », sinon une copie par session (`%LOCALAPPDATA%\Tessera`). Démarrage et raccourci communs si Windows le permet, sinon chaque agent lance le fichier une fois. Mise à jour à l'ouverture de session puis chaque jour. `app` reste modifiable par les agents : le contrôle à l'ouverture de session répare, il n'empêche pas une modification entre deux contrôles.
  - *Avec un administrateur* : `C:\Tessera\app` en lecture seule, `C:\Tessera\data` modifiable (par un groupe avec `-GroupeAgents`), tâche Windows « TesseraSante - mise a jour du poste » sous le compte système (aucun compte à créer), scripts dans `Program Files\Tessera Sante`. L'ordinateur doit pouvoir lire le dossier réseau (compte `NOM-DU-POSTE$` ou « Ordinateurs du domaine ») : essayé à l'installation. Ces scripts ne se mettent pas à jour seuls : relancer l'installation.
  - *Conversion* d'un poste installé sans administrateur : application reprise du réseau, données réunies par ajout seul, ancien dossier effacé seulement si chaque fichier est retrouvé à l'identique ; arrêt si un lien vers un autre dossier est trouvé.
  - *Copie des données* (`-CopieDonnees`, question posée à l'installation) : tenue à jour toutes les 15 minutes dans la session de l'agent ; postes désignés seulement.
  - *Retrait* : application, tâche et raccourcis ; données laissées en place.
- **À valider** : accès des ordinateurs au dossier réseau, exécution de PowerShell et chemins (service informatique) ; pilote avec `app` modifiable, tâche sous le compte système (responsable de la sécurité informatique) ; copie des données sur les postes (délégué à la protection des données) ; essai sur un vrai poste de l'établissement.

### Version 0.144.0 — Travail à plusieurs postes sans réseau (décisions du porteur des 20 au 24 décembre 2026)

- **Fichiers** : `app/js/postes-service.js` (règles), `app/js/ui-postes.js` (écrans), `store.js` (`echangerAvec`), `session.js` (`echangerSaisies`), `tests/postes-service.test.js`. Réglage `secours.postes` par établissement et par service : `actif` (non par défaut), `regle` (traitements, tout, aucune), `alerte` (30 min ; 5 à 240), `motif` et `verification` obligatoires à la reprise d'un patient (oui par défaut, désactivables).
- **Saisies nouvelles** (module Secours du DPI, sans annulation) : `SECOURS_POSTE` (déclaré, retiré), `SECOURS_REPARTITION` (poste proposé par chambre), `SECOURS_ATTRIBUTION` (poste qui suit chaque patient, motif, vérification). Droits « déclarer un poste, attribuer les patients » (infirmier, cadre) et « régler la répartition par chambre » (cadre). Trace `ECHANGE_POSTES` : chaque clé navette, et tout échange avec un fichier refusé ou différent.
- **Règle « un patient, un poste »** : sans réseau, ou pendant un incident dès qu'un patient a été attribué, si un autre poste est déclaré (un poste retiré depuis moins de 7 jours compte encore). Passage : arrêt immédiat ici, début là-bas à la réception. Reprise à un autre poste : motif et vérification des prises, dernières prises connues affichées. Deux attributions faites sans se connaître : la dernière l'emporte, le patient est signalé jusqu'à la vérification. La chambre propose, elle ne déplace jamais un patient attribué.
- **Limite à écrire dans le kit** : la règle est appliquée par l'écran du plan de soins ; l'enregistrement ne la revérifie pas au journal. Deux infirmiers qui attribuent en même temps, sur deux postes séparés, un patient encore sans poste ne se voient pas avant l'échange : préparer la répartition par chambre et attribuer au début de l'incident.
- **Échanges** : dossier relais (relié une fois par poste, puis chaque minute sans réseau ou pendant un incident, Tessera ouvert) et clé navette (un clic par branchement). Contenu : `echange-tessera.json` (repère), `postes/<poste>.json` (nom du poste et heure, en clair), saisies chiffrées des 62 derniers jours. Jamais le coffre, les clés, les pièces jointes ni les documents déposés. Un élément inattendu fait refuser tout le dossier ; rien n'est exécuté ni remplacé ; une saisie doit s'ouvrir sous son nom et à son jour, sinon elle est refusée et signalée.
- **À valider** : responsable de la sécurité informatique (dossier relais sur un poste, clés USB dédiées, noms des postes en clair, saisie d'un module dont l'agent n'a pas la clé reçue sans être lue) ; direction des soins (règle, reprise d'un patient, délai de 30 min). À ajouter aux documents 14, 15 et 17 du kit, au guide de travail hors réseau (`kit/10`) et à l'architecture (§ 7 sexdecies).
- **Reste à faire** : ajout d'un poste sain pendant l'incident (attention : un poste installé depuis la copie d'un autre porterait le même identifiant), copie locale par service (étiquettes), saisies d'un poste retiré mises à l'écart, patient parti retiré de la copie après 7 jours, comptes provisoires.

### Version 0.145.0 — Nouveau poste pendant un incident (décisions du porteur du 23 décembre 2026)

- **Fichiers** : `store.js` (`preparerPoste`), `session.js` (`preparerPoste`), `ui-postes.js` (« Préparer un nouveau poste… »), réglage `secours.postes.nouveau` (permis par défaut une fois le travail à plusieurs postes activé). Trace `POSTE_PREPARE`.
- **Fonctionnement** : sans réseau ou pendant un incident, un infirmier, un cadre ou l'administrateur nomme le nouveau poste, confirme que le service informatique l'a déclaré sain, et choisit une clé vide. Le poste est déclaré, puis les données (coffre et saisies de tous les services, chiffrées) sont copiées et relues fichier par fichier, avec un identifiant propre. Copie interrompue : pas de coffre, le poste est retiré. Dossier recopié à la main (deux ordinateurs sous le même identifiant) : signalé après un échange.
- **À écrire dans le kit** (`kit/10`) : clé de préparation différente de la clé navette, contenu copié sur le disque puis clé effacée ou gardée sous clé ; faire un échange sur chaque poste avant d'attribuer des patients au nouveau. L'ancien § « Reste à faire » de la 0.144.0 est réglé sur ce point.
- **À valider** : responsable de la sécurité informatique (copie complète des données chiffrées sur une clé par un infirmier pendant un incident).

### Version 0.146.0 — Copie locale limitée à des services (décisions du porteur du 23 décembre 2026)

- **Fichiers** : `app/js/copie-locale.js` (règles), `store.js` (`synchroniserAvec`, option `trier` ; `lireCopiePartielle`), `session.js` (`triCopie`, contrôle d'intégrité), `ui-miroir.js` (« Services… » dans la liste des copies), `tests/copie-locale.test.js`. Réglage `copieLocale` (administrateur, hors de l'export des réglages) : par copie, `services`, `jours` (7 ; 0 à 365), `personnel`. Vide par défaut : tout est copié, comme avant.
- **Fonctionnement** : Administration → Sauvegardes et exports, liste des dossiers de secours, bouton « Services… » d'un poste ; raccourcis « Tous les services » et « Tout le pôle ». Appliqué par le poste lui-même à la mise à jour suivante de sa copie, Tessera ouvert avec les clés. Le tri suit le patient : dossier entier d'un patient suivi dans un service choisi ou qui y a une mesure en cours ; patient transféré : son dossier arrive ou part ; patient sorti : retiré après le délai. Données des agents (congés, formations, heures, équipe) : celles des services choisis, ou aucune.
- **Toujours copiés** : comptes, réglages, messagerie, documents et leurs fichiers, imports en lot, saisies sans service connu ou d'un module dont l'agent connecté n'a pas la clé (elles restent dans l'état d'avant).
- **Sûreté** : le dossier habituel n'est jamais réduit ; un fichier n'est retiré de la copie que s'il existe, de même taille, dans le dossier habituel ; saisies faites hors réseau toujours reprises. `copie-partielle.json`, dans la copie, liste les saisies laissées de côté (noms de fichiers, sans contenu) : le contrôle d'intégrité ne les signale pas, une vraie disparition l'est toujours. Un poste préparé depuis une copie limitée en garde la liste.
- **Limites à écrire dans le kit** (`kit/10`) : une copie faite par robocopy contient toujours tous les services, et une copie limitée tenue aussi par robocopy redeviendrait complète : ne pas combiner les deux. Retirer un fichier du disque ne l'efface pas physiquement (chiffrement du disque). Hors réseau, un patient absent de la copie n'est pas consultable sur ce poste.
- **Reste à faire** : étiquettes opaques à côté des saisies (décision du 23 décembre 2026) pour que le script robocopy et le gardien trient eux aussi sans clé ; comptes provisoires ; saisies d'un poste retiré mises à l'écart.
- **À valider** : délai de 7 jours et services par poste (direction des soins, délégué à la protection des données) ; codes des services en clair dans `miroir-etat.json` de la copie et liste des saisies laissées de côté (responsable de la sécurité informatique).

### Version 0.147.0 — Comptes provisoires créés pendant un incident (décisions du porteur des 23 et 24 décembre 2026)

- **Décision** : pendant l'incident, le cadre ajoute un compte (médecin, agent), provisoire jusqu'à la validation par un administrateur une fois l'incident clos ; sans réponse, suspendu après 7 jours, délai réglable.
- **Fichiers** : `app/js/comptes-provisoires.js` (règles), `app/js/ui-comptes-provisoires.js` (écrans), `session.js` (`creerCompteProvisoire`, `fermerCompteProvisoire`, `validerCompteProvisoire`, `refuserCompteProvisoire`, connexion), `store.js` (dossier `comptes-provisoires`, échanges, sauvegarde complète), `module-secours.js` (`incidents`, lu par le socle), `tests/comptes-provisoires.test.js`.
- **Réglages** : `comptesProvisoires.jours` (1 à 90, exporté) ; `comptesProvisoiresDecisions` (fermetures et refus, jamais exporté ; chaque décision est gardée, même prise sur un poste séparé). Fonction « comptes-provisoires » de l'onglet Validations, livrée **désactivée**.
- **Écrans** : Secours du DPI → Incident → Comptes provisoires (cadre) ; Administration → Comptes → Comptes provisoires (administrateur : valider, refuser, délai) ; rappel à l’administrateur une fois l’incident clos, panneau alors placé en tête (sinon après la liste des comptes). Mention « (compte provisoire) » après le nom, prescriptions comprises. La maquette plaçait la partie du cadre dans « Postes du service » : mise dans « Incident », utilisable même avec un seul poste.
- **Fonctionnement (architecture § 4, fiche technique, cryptographie)** : le coffre n'est pas modifié. Un fichier par compte, écrit une fois, signé par le cadre (ou l'administrateur) ; clé personnelle fermée par un mot de passe tiré au hasard (80 bits), montré une fois ; clés de la fonction, parmi celles que le cadre détient ; nom et identifiant chiffrés ou masqués. Chaque poste vérifie la signature et que l'auteur était cadre de ces services à cette date. Pas de changement de mot de passe avant la validation.
- **Validation** : le compte entre au coffre avec le même identifiant interne (ses saisies restent les siennes), mot de passe à changer ensuite ; identifiant modifiable en cas de doublon ; possible aussi avant la fin de l'incident. **Refus** : motif obligatoire, compte fermé, clés reçues remplacées, saisies d'avant gardées. Décisions refusées sur une copie locale.
- **Limites** : un poste qui n'a pas encore reçu une fermeture ou un refus laisse le compte s'ouvrir ; ses saisies faites après un refus sont écartées, celles faites après une fermeture ou une suspension sont gardées. Si les clés changent pendant l'incident (retrait de droit, « Tout renouveler »), le compte peut ne plus s'ouvrir avant sa validation. Tous les postes doivent être en 0.147.0 : une version plus ancienne refuse le dossier relais ou la clé navette qui contient le nouveau dossier.
- **À valider** : responsable de la sécurité informatique (clés remises par le cadre, sans confirmation préalable de l'administrateur ; fichier protégé par mot de passe sur le relais et la clé) ; direction des soins (fonctions proposées : médecin, interne, infirmier, aide-soignant, secrétaire ; contrôle de l'identité par le cadre) ; délégué à la protection des données (information).

### Version 0.148.0 — Tri par service pour robocopy et le gardien (décisions du porteur du 23 décembre 2026)

- **Décision** : robocopy et le gardien ne copient, eux aussi, que les services choisis pour le poste (patients, outils du service, données des agents selon leur service).
- **Forme retenue (à faire connaître au porteur)** : à la place d'une étiquette par patient à côté de chaque saisie, Tessera ouvert tient dans le dossier principal une liste par copie, `tri-copies/<copie>.txt` : les saisies à laisser de côté, sans contenu ni regroupement par patient. Même tri, moins d'informations visibles, aucun fichier ajouté à côté des saisies.
- **Fichiers** : `copie-locale.js` (`ecrireListe`, `lireListe`, `nouvelleListe`), `store.js` (`lireTris`, `ecrireTri`), `session.js` (`trierCopies`), `ui-miroir.js` (« Services… » ouvert aussi aux copies robocopy), `kit/outils/miroir-robocopy.ps1` (repris dans `outils-robocopy.js`), `tests/copie-locale.test.js`.
- **Fonctionnement** : liste refaite à l'ouverture de Tessera puis toutes les 10 minutes, sur un poste relié au dossier habituel, et à l'enregistrement du choix ; écrite seulement si elle change. Le script lit la liste sans clé, laisse ces saisies de côté, retire de la copie celles qui y étaient seulement si le même fichier (empreinte SHA-256) est dans le dossier principal, et tient `copie-partielle.json`. Liste absente : copie complète. Liste coupée ou modifiée : tri du passage précédent gardé, inscrit au journal du script.
- **Limites (kit/09, kit/10)** : une saisie récente d'un autre service peut passer sur le poste, chiffrée, jusqu'au classement suivant ; un patient transféré dans le service arrive après ce classement ; sans aucun Tessera ouvert, rien n'est reclassé. Script du poste à remplacer par celui de la 0.148.0 (l'ancien copie tout). Remplace la limite « ne pas combiner les deux » de la 0.146.0.
- **À valider** : responsable de la sécurité informatique (liste modifiable par qui peut écrire sur le partage : elle peut priver une copie de saisies, jamais supprimer du dossier principal ; codes des services en clair) ; essai sur un vrai poste.
- **Défaut corrigé** : une saisie du poste, lue par la synchronisation de fond pendant sa propre écriture, restait signalée « fichier vide » par le contrôle d’intégrité jusqu’à la reconnexion et bloquait l’effacement des données échues ; aucune donnée perdue (`session.js`, `lireJournal`). Même famille : une lecture de fond (toutes les 5 secondes) croisant l’effacement des données échues ou le contrôle d’intégrité pouvait donner une fausse alerte ; la lecture de fond attend la fin de l’effacement, le contrôle attend la fin de la lecture (`synchroniser({ fond: true })`, `finLecture`, `oublierSaisies`).
- **Étude et maquette du gardien** : mises à jour le 24 décembre 2026 (liste au lieu des étiquettes).

### Version 0.149.0 — Script robocopy : une saisie abîmée n'est plus recopiée sur la bonne copie

- **Origine** : question du porteur du 24 décembre 2026 (copie de secours suspendue, comment restaurer ?) ; correctif proposé dans l'étude du gardien (étape 1). Jusqu'ici, `/XO` recopiait une saisie modifiée plus récente sur la bonne version du secours.
- **Fonctionnement** : saisies et fichiers joints (dossiers `evenements` et `pieces`) comparés avant toute copie (taille, date, puis empreinte SHA-256) ; un fichier changé n'est jamais recopié ; au-delà de `-Seuil` (20 par défaut), copie suspendue, code 3 ; reprise seule après restauration, ou après un passage avec `-Accepter`. Copie interrompue (fichier vide, date de 1980) refaite.
- **Fichiers** : `kit/outils/miroir-robocopy.ps1` (repris dans `outils-robocopy.js`), `ui-miroir.js` (alerte à l'administrateur, tableau des copies), `tests/miroir-windows.ps1` ; dans le dossier de secours : `saisies-changees.txt`, `saisies-changees-verifiees.txt` ; `miroir-etat.json` : `changees`, `suspendue`. Kit/09 mis à jour (PDF à régénérer).
- **La synchronisation faite par Tessera** ne recopiait déjà jamais une saisie existante : rien à changer.
- **Limites** : un fichier supprimé ou renommé dans le dossier principal n'est pas compté. Un coffre réécrit moins de 2 s après sa copie, avec la même taille, n'est recopié qu'à sa modification suivante (tolérance `/FFT`, déjà présente). Premier passage plus long si la copie a été créée par Tessera (dates alignées une fois). Script des postes et serveurs déjà installés à remplacer. Pas essayé sur un vrai partage.
- **À valider** : seuil de 20 (service informatique, responsable de la sécurité informatique).
- **Suite** : restauration des saisies changées depuis le dossier de secours, dans Tessera (maquette du gardien du 24 décembre 2026).

### Version 0.150.0 — Restaurer les saisies abîmées depuis le dossier de secours

- **Origine** : demande du porteur du 24 décembre 2026 (option de restauration quand la copie de secours est suspendue) ; maquette du gardien.
- **Écran** : Paramètres → Données et conservation → Sauvegardes et exports → « Restaurer depuis un dossier de secours… », réservé à l'administrateur (droit INTEGRITE). Choix du dossier, comparaison sans écriture, résultat, cause obligatoire (liste et « Autre »), bilan.
- **Règles** : seuls les saisies et fichiers joints sont comparés (contenu entier). Un fichier n'est remplacé que si la version du dossier principal ne s'ouvre plus et que celle du secours s'ouvre avec la clé du journal, sous son nom. Saisies absentes : proposées. Fichier joint absent : seulement compté (il a pu être supprimé à la fin de sa conservation). Saisies effacées : jamais reprises. Deux versions lisibles ou deux illisibles, clé que l'administrateur n'a pas : laissées en place et listées.
- **Mise de côté** : `<journal>/quarantaine/restauration-<date>/…`, copie relue avant tout remplacement ; version remise relue. Journal : COMPTE, action RESTAURATION_SECOURS, avec la cause. Relecture et contrôle d'intégrité ensuite.
- **Fichiers** : `ui-restauration.js` (nouveau), `store.js` (comparerSecours, restaurerDepuisSecours, secoursDemo), `session.js`, `ui-miroir.js`, `tests/restauration-secours.test.js`, parcours des écrans. Démonstration : secours fictif, trois saisies fictives abîmées puis remises.
- **Limites** : comparaison longue sur un gros dossier (chaque fichier est lu des deux côtés) ; coffre, repères et préférences non concernés (le coffre a sa propre restauration). Pas essayé sur un vrai partage.
- **Réglage** : cause obligatoire par défaut, rendue facultative par l'administrateur (`sauvegarde.causeFacultative`, case sous le tableau des copies).

### Version 0.151.0 — Gardien des postes, premier lot (décisions du porteur du 24 décembre 2026)

- **Fichiers** : `kit/outils/gardien.ps1` (nouveau), `app/js/gardien.js` et `app/js/ui-gardien.js` (réglages communs), `app/img/gardien.ico` (icône de Tessera en bleu), `installer-poste.ps1` (ouverture avec la session), `mettre-a-jour-outil.ps1` (dossier `gardien` créé à côté de `app` et `data`), `tests/gardien.test.js`, `tests/gardien-windows.ps1` (essai réel sous Windows PowerShell 5.1, tâche « outils-windows »).
- **Réglage** `gardien` (Paramètres → Données et conservation → Sauvegardes et exports), désactivé par défaut, exclu de l'export des réglages : `actif`, `frequences` (copie locale 30 min, secours 15 min, intégrité 60 min ; 5 à 1440), `secours.chemin`, `secours.seuil` (20 ; 1 à 1000), `enregistreLe`.
- **Dépôt des réglages** : « Enregistrer pour les postes… », choix du dossier `Tessera\gardien` ; un seul fichier `reglages-gardien.json`, relu après écriture, sans mot de passe ni donnée de patient. Sans droit d'écriture : « Télécharger le fichier », remis à la personne qui l'a. Dossier en lecture seule pour les agents : droit Windows à régler une fois, Tessera ne peut pas le faire. Le gardien signale dans sa page Réglages si la session peut modifier ce fichier.
- **Gardien** : programme PowerShell, sans .exe, sans droit d'administrateur, sans clé, sans connexion. Fenêtre (Vue d'ensemble, Copie locale, Copie de secours, Intégrité, Réglages, Journal) et icône près de l'horloge. Ouvert avec la session si les réglages communs l'activent ; il remplace alors les passages de `installer-poste.ps1 -Session`, qui reprennent si l'agent le quitte. Réglages relus toutes les 15 minutes ; réseau coupé : derniers réglages reçus.
  - *Copie de secours* : `miroir-robocopy.ps1`, un seul poste à chaque échéance (verrou `tri-copies/gardien.verrou`, retiré même si le poste s'arrête).
  - *Intégrité sans clé* : empreintes de l'application du poste, coffre lisible et jamais revenu en arrière, saisies changées (relevées par les copies), saisies présentes dans le secours seulement, fichiers inconnus.
  - *Poste installé par un administrateur* : l'application est mise à jour par la tâche Windows ; le gardien signale si elle n'a pas abouti depuis 3 jours. Poste déjà installé : relancer l'installation pour ajouter le gardien.
- **Limites** : sur un poste installé sans administrateur, les scripts sont lus sur le réseau ; si la session s'ouvre sans réseau, le gardien ne s'ouvre pas (Tessera reste utilisable avec la copie). La signature du coffre et des marques d'effacement n'est vérifiée que par Tessera. Le gardien ne corrige aucune saisie : la restauration se fait dans Tessera (0.150.0).
- **Reste à faire** : échanges sans réseau (dossier relais, clé navette) par le gardien, copie complète sur clé USB, copie chiffrée de la sauvegarde du DPI (ces deux dernières livrées désactivées, sur avis), signature des scripts.
- **À valider** : service informatique (PowerShell dans la session des agents, dossier `gardien`, charge des copies) ; responsable de la sécurité informatique (scripts non signés, réglages communs modifiables par qui a l'écriture sur le dossier) ; essai sur un vrai poste. À ajouter au kit (09, 10, 14, 15) et au guide d'installation.

### Version 0.152.0 — Gardien, deuxième lot : échanges sans réseau (24 décembre 2026)

- **Fichiers** : `kit/outils/gardien.ps1` 0.2.0 (page « Sans réseau »), `installer-poste.ps1`, `store.js` (`echangeGardien`), `ui-postes.js`, `gardien.js`, `ui-gardien.js`, tests.
- **Réglages** `gardien.echanges`, désactivés par défaut : `relais` (dossier partagé sur un poste du service), `navette`, `delai` (2 min sans réseau ; 0 à 60), `frequence` (2 min ; 1 à 60), `cles` (numéros de volume autorisés ; vide : toute clé préparée par le gardien).
- **Principe** : le gardien n'a aucune clé. Il porte les fichiers entre `data/echange-gardien` (copie locale du poste) et le dossier relais ou la clé navette. Tessera, ouvert sur la copie locale, échange chaque minute avec ce dossier comme avec un dossier relais (0.144.0) : une saisie reçue doit s'ouvrir avec la clé de son journal, sous son nom et à son jour. Il n'y a plus d'accès à autoriser dans le navigateur ni de clé à choisir. Le travail à plusieurs postes doit être activé dans le service.
- **Contrôles du gardien** : mêmes noms, mêmes 62 jours et mêmes tailles que Tessera ; un élément inattendu, un lien ou d'autres données font refuser tout le support ; ajout seul ; copie relue puis renommée ; saisie différente laissée de côté et signalée. Une clé sans repère n'est jamais lue ; « Préparer cette clé » demande une clé vide.
- **Session ouverte sans réseau** : les scripts sont gardés dans le profil de chaque agent (`%LOCALAPPDATA%\Tessera\outils`), mis à jour à chaque session ouverte avec le réseau ; le raccourci de démarrage les utilise si le dossier réseau est absent. Lève la limite notée en 0.151.0. Poste déjà installé : raccourci remplacé à la prochaine session avec réseau ; un raccourci commun à tous les agents demande de relancer l'installation.
- **Limites** : Tessera doit être ouvert sur chaque poste pour déposer ses saisies et reprendre celles des autres ; une saisie met jusqu'à deux échanges à arriver ; le numéro d'une clé peut être imité (il écarte une erreur, pas une attaque) ; `data/echange-gardien` n'est jamais vidé par le gardien. Détection d'une vraie clé USB non essayée sur GitHub (essai avec un dossier).
- **À valider** : responsable de la sécurité informatique (dossier relais partagé, clés USB, scripts dans le profil) ; essai sur deux vrais postes avec une clé.

#### Parcours des écrans en parallèle (demande du porteur du 24 décembre 2026)

- **Fichiers** : `tests/ecrans/commun.py` (navigateur, démonstration neuve, connexion, bilan), `tests/ecrans/parties/01_…` à `10_…` (mêmes vérifications qu'avant), `tests/ecrans/parcours.py` (lance les parties : `--partie N`, `--ensemble N`, deux à la fois par défaut), `.github/workflows/ecrans.yml` (une tâche par partie, puis la tâche exigée « ecrans » qui n'est verte que si toutes ont réussi), `tests/parcours-ecrans.test.js` (aucune partie oubliée).
- **Raison** : 32 minutes à la suite dans un seul navigateur, dont 14 d'attentes fixes. Chaque partie dure 5 minutes au plus et ne compte pas sur une autre.
- **Nouvel écran** : l'ajouter à la partie qui lui correspond ; nouvelle partie quand l'une dépasse 5 minutes (numéro à ajouter dans `ecrans.yml`, le test le rappelle).
- **À reporter** : `CONTRIBUTING.md` (options), `docs/reprise.md`.

### Version 0.153.0 — Gardien, troisième lot : copie complète sur deux clés USB (24 décembre 2026)

- **Fichiers** : `kit/outils/gardien.ps1` 0.3.0 (page « Clé USB »), `miroir-robocopy.ps1` (`-Type cle`, `-Identifiant`, `-Libelle`), `gardien.js`, `ui-gardien.js`, `ui-miroir.js`, `validations.js`, tests.
- **Fonction soumise à avis** `copie-cle-usb`, livrée désactivée (responsable de la sécurité informatique, service informatique, délégué). Après un changement dans « Validations », enregistrer de nouveau les réglages pour les postes : l'écran le rappelle tant que ce n'est pas fait.
- **Réglages** `gardien.usb` : `delai` (alerte sans clé à jour, 72 h ; 1 à 720), `frequence` (clé laissée branchée : 4 h ; 30 min à 24 h), `chiffree` (BitLocker exigé : non par défaut depuis la 0.154.0, décision du porteur du 24 décembre 2026), `cles` (numéros autorisés ; vide : toute clé préparée). `usbDepose` : état remis aux postes au dernier enregistrement.
- **Fonctionnement** : clé vide préparée dans le gardien (A ou B), copiée au branchement : `Tessera\app` contrôlé (version précédente dans `app.ancien`), outils, `Tessera\data` par le script robocopy (ajout seul, saisie changée jamais recopiée, copie suspendue au-delà du seuil, sans les exports), saisies nouvelles relues, `LISEZ-MOI.txt`. Clé refusée si elle contient autre chose, si elle sert à d'autres données ou si elle n'est pas protégée. Tout poste où le gardien tourne peut la faire : la clé préparée le désigne.
- **Alertes** : dans le gardien, sur un poste qui a déjà fait une copie sur clé ; dans Tessera, à l'administrateur, d'après la plus récente des deux clés.
- **À écrire dans le kit** : 04 (reconstituer depuis une clé : poste sain, copier le dossier `Tessera`, puis suivre la procédure du dossier de secours), 09 (préparer, alterner, garder à l'abri), 14 et 15 (avis), 05 (support amovible, perte ou vol, effacement des clés).
- **Limites** : le contenu de la clé est relu par Windows, qui peut répondre depuis sa mémoire ; le coffre d'une clé suit celui du dossier principal (d'où les deux clés) ; une clé branchée pendant une attaque peut être atteinte ; données effacées à la fin de leur conservation encore présentes sur les clés jusqu'à leur remplacement.
- **À valider** : délai de 72 h, sortie des clés de l'établissement, BitLocker To Go permis sur les postes ; essai avec de vraies clés.
- **Reste à faire** : copie chiffrée de la sauvegarde du DPI, signature des scripts.

### Version 0.154.0 — Gardien, quatrième lot : copie chiffrée de la sauvegarde du DPI (24 décembre 2026)

- **Décision du porteur** (21 décembre 2026) : la sauvegarde du DPI déposée en clair sur un poste n'est jamais touchée ; le gardien en fait une copie chiffrée dans les données de Tessera, pour ne plus dépendre d'un seul poste. **24 décembre 2026** : la protection BitLocker des clés USB n'est plus exigée par défaut.
- **Fichiers** : `app/js/sauvegarde-dpi.js` (format, chiffrement, règles), `ui-sauvegarde-dpi.js`, `kit/outils/gardien.ps1` 0.4.0 (page « Sauvegarde du DPI »), `miroir-robocopy.ps1`, `store.js` (`porterSauvegardesDpi`), `session.js` (`cleSauvegardeDpi`, `ouvrirSauvegardeDpi`), `gardien.js`, `module-secours.js`, tests `sauvegarde-dpi.test.js`, `gardien-windows.ps1` (copies faites par Windows PowerShell 5.1, rouvertes par le code de Tessera).
- **Fonction soumise à avis** `copie-sauvegarde-dpi` (donnée clinique), livrée désactivée : délégué à la protection des données, responsable de la sécurité informatique, service informatique, direction des soins et commission médicale.
- **Réglages** `gardien.dpi` : `sources` (nom Windows du poste, service, dossier), `frequence` (60 min ; 15 à 1440), `garde` (7 jours ; 1 à 30), `delai` (alerte sans nouvelle sauvegarde : 36 h ; 0 à 720, 0 : jamais). `gardien.dpiDepose` : clé publique remise aux postes. `secours.sauvegarde` : `incident` (par défaut) ou `toujours`.
- **Saisie nouvelle** `SECOURS_SAUVEGARDE` (service, copie, incident, lu ou téléchargé, nom de l'agent ; jamais le nom du document) et droit « Lire la copie de la sauvegarde du DPI » (infirmier, cadre, médecins par défaut).
- **Rangement** : `data/sauvegarde-dpi/<service>/<date>-<repère>.tdpi`. En clair : service, date, taille. Chiffrés : nom du document, poste, contenu.
- **Chiffrement** (à reporter dans `docs/cryptographie.md`) : paire ECDH P-256 tirée de la clé du module Secours du DPI (génération courante), paire éphémère par document, SHA-256 du secret et de l'en-tête, AES-256-CBC puis HMAC-SHA-256 par bloc de 4 Mo (AES-GCM absent de Windows PowerShell 5.1). Pas encore hybride post-quantique : à ajouter au plan de migration. Clé renouvelée : l'écran demande d'enregistrer de nouveau les réglages ; les anciennes copies restent lisibles par ceux qui ont l'ancienne génération.
- **Périmées** : une copie n'est retirée que si l'original n'est plus présent et qu'elle est plus vieille que la durée de garde, comptée depuis la plus récente. Dossier vidé ou sauvegarde arrêtée : rien n'est retiré.
- **Limites** : une clé publique ne prouve pas l'origine, un fichier déposé par quelqu'un qui écrit sur le partage s'ouvrirait comme une copie ; un fichier de réglages remplacé par un attaquant pourrait donner une autre clé (d'où le dossier en lecture seule et le repère affiché des deux côtés) ; documents de plus de 500 Mo laissés de côté ; un document que Tessera ne sait pas afficher est téléchargé en clair sur le poste ; sauvegarde reprise au passage suivant, donc jusqu'à une heure plus tard ; il faut une session ouverte sur le poste qui la reçoit.
- **À valider** : droit de copier la sauvegarde (éditeur du DPI, service informatique), analyse d'impact, durée de garde, rôles lecteurs, accès des aides-soignants ; essai avec la vraie structure de la sauvegarde sur le poste de l'établissement.
- **Reste à faire** : signature des scripts ; reprise des données de la sauvegarde dans les modules (structure d'exemple attendue du porteur).

### Version 0.155.0 — Vérifier la copie de secours ; « Ce qui a changé » (24 décembre 2026)

#### « Ce qui a changé »

- **Décision du porteur** (24 décembre 2026) : montré une fois à chaque agent après une mise à jour, selon son rôle.
- **Fichiers** : `app/js/nouveautes.js` (textes et tri, à compléter à chaque version qui change un écran : règle ajoutée à `CLAUDE.md` § 5, à reprendre dans `CONTRIBUTING.md`), `ui-nouveautes.js`, `tests/nouveautes.test.js`.
- **Fonctionnement** : bandeau de l'en-tête, « Voir ce qui a changé » ou « Fermer » ; ensuite menu « Plus ». Tri par rôle, par fenêtre accessible et par fonction soumise à avis activée. Dernière version vue gardée dans les préférences de l'agent (`nouveautes`), sans écriture au journal. Rien pendant une panne du DPI, en formation ou dans l'aperçu d'un rôle ; rien pour un agent qui n'a encore rien saisi avant ce jour.
- **Réglage** `nouveautes` (À propos), activé par défaut, avec le groupe « technique » de l'export des réglages.
- **Guides** : IDE / AS, cadre (une phrase dans « Premiers pas »).
- **Correction** : le menu « Plus » ne se referme plus quand la page s'actualise pendant qu'il est ouvert.

#### Vérifier la copie de secours

- **Décision du porteur** (24 décembre 2026) : bouton « Vérifier la copie de secours », avec relecture entière, date et résultat gardés, rappel réglable.
- **Où** : Paramètres → Sauvegardes et exports → Dossier de secours ; réservé à l'administrateur. Dossier choisi par le clic (serveur, copie d'un poste, ou `Tessera\data` d'une clé USB). État repris à l'accueil des Paramètres et dans les points de vigilance.
- **Contrôle** : chaque saisie et chaque fichier joint de la copie est ouvert avec sa clé (`store.verifierSecours`, `session.verifierSecours`) ; fichiers abîmés dans la copie, abîmés des deux côtés, absents alors que la dernière copie aurait dû les prendre (marge d'une heure), récents en attente. Module dont l'administrateur n'a pas la clé : seulement comparé au dossier principal. Copie limitée à des services : les absences ne comptent pas. Rien n'est écrit dans la copie.
- **Journal** : `COMPTE`, action `VERIFICATION_SECOURS` (nom du dossier, nombre de fichiers, résultat). `session.derniereVerification()`.
- **Réglage** `sauvegarde.rappelVerification` : 90 jours par défaut (aucun, 30, 60, 90, 180, 365). Après un résultat avec défauts, le rappel reste jusqu'à une vérification sans défaut.
- **Kit** : 04 (faire cette vérification avant de compter sur une copie), 09 (geste périodique), 14 (preuve de l'essai des sauvegardes), 20 si la liste des contrôles y figure.
- **Limites** : ne prouve pas que la bascule fonctionne sur les postes (exercice à garder) ; un fichier abîmé dans la copie est à supprimer par le service informatique, le script ne remplaçant jamais un fichier existant ; une copie relue par le réseau peut prendre plusieurs minutes.
- **À valider** : délai de 90 jours.

### Version 0.156.0 — Options pour les développeurs ; essais de Tessera et d'un poste (25 décembre 2026)

- **Décisions du porteur** (24 décembre 2026) : une batterie d'essais exhaustive, pour trouver plus vite l'origine d'une erreur ; elle porte sur Tessera dans son ensemble et pas seulement sur le gardien, dans des « Options pour les développeurs ».
- **Où** : Paramètres → « Options pour les développeurs » (administrateur, hors démonstration pour le dossier des données) ; bouton aussi avant la connexion et dans « À propos ». Sur un poste Windows : `tester-ce-poste.cmd` (dossier réseau de Tessera) ou, dans le gardien, Réglages → « Tester ce poste ».
- **Fichiers** : `app/js/essais.js` (environ 75 essais, 11 familles), `ui-essais.js` (lancement, parcours de tous les écrans, rapport), `journal-erreurs.js` (erreurs survenues depuis l'ouverture, en mémoire seulement), `kit/outils/tester-poste.ps1` et `tester-ce-poste.cmd` (environ 55 essais), `gardien.ps1`, `installer-poste.ps1`, tests `essais.test.js`, `ecrans/parties/11_essais_developpeurs.py`, `tester-poste-windows.ps1`.
- **Essais de Tessera** : navigateur, fichiers de l'application, chiffrement, stockage du navigateur, dossier des données (sur demande), parcours complet sur des données fictives, jeu fictif de tous les modules, exports, écrans, état des données en service (lecture seule), erreurs relevées.
- **Essais du poste** : Windows et PowerShell, dossier réseau, copie sur le poste, gardien (sur un dossier fictif), clés USB (écriture seulement sur une clé vide ou préparée pour Tessera), navigateurs et leurs règles, forme de la sauvegarde du DPI (nombre, taille, date, forme des noms : lettres remplacées par A, chiffres par 9).
- **Rapport** : échecs en tête, avec cause probable et geste conseillé. Ni patient, ni agent, ni poste, ni serveur, ni adresse. Jamais envoyé : à relire et à transmettre soi-même.
- **Rien n'est modifié** : dossiers d'essai provisoires (`essai-…`), effacés à la fin ; aucune saisie écrite pendant l'ouverture des écrans.
- **Défaut trouvé et corrigé** (`session.modifierRoles`) : à la fermeture d'un compte dont l'agent avait changé son mot de passe, ses clés de signature suivantes n'étaient pas gardées ; ses saisies faites depuis ce changement étaient écartées à la relecture, avec une alerte d'intégrité. Les fichiers n'étaient pas perdus. Pour un compte fermé avec une version antérieure, les clés ne sont pas retrouvées par la correction.
- **Constat** : l'affichage d'une rubrique des Paramètres prend environ une seconde, car toutes les rubriques sont reconstruites à chaque fois. Piste d'amélioration.
- **Kit** : guide de l'administrateur et document 04 (premier geste en cas de difficulté), document du service informatique (scripts ajoutés).
- **Lecture de la copie du DPI par les aides-soignants** (demande du 24 décembre 2026) : réglage déjà présent dans « Rôles et accès », vérifié par un test ; fermé par défaut.
- **Limites** : le script du poste n'a été essayé que sur les machines Windows de GitHub, jamais sur un poste de l'hôpital ; Windows n'y montre ni partage réseau réel, ni clé USB, ni règles d'établissement.

### Version 0.157.0 — « Prêt pour le pilote » ; rappel et bilan de l'exercice de panne (25 décembre 2026)

#### « Prêt pour le pilote »

- **Décision du porteur** (24 décembre 2026) : une page qui dit ce qui reste à faire avant les premiers vrais patients, cochée toute seule quand Tessera le sait, avec un document pour la direction.
- **Où** : Paramètres → « Prêt pour le pilote » (administrateur). Rien n'est bloqué.
- **Fichiers** : `app/js/pilote.js` (points et règles), `ui-pilote.js`, `tests/pilote.test.js`, `ecrans/parties/09_…`.
- **Points vérifiés par Tessera** (jamais cochés à la main) : avis des fonctions activées, intégrité, copie complète de moins de 30 jours, copie de secours vérifiée, coffre sous scellé, deux administrateurs, comptes activés, exercice de panne clos avec un bilan dans au moins un service.
- **Points notés** (date, référence, nom) : accords et avis, code de secours sous scellé, essais des postes, saisie vue d'un autre poste, version choisie, poste débranché, information et formation de l'équipe, personne à appeler. Chaque point peut être « sans objet », avec un motif.
- **Réglage** `pilote.points`, exclu de l'export des réglages (état propre à l'établissement).
- **À valider** : liste des points (choix de Claude), à rapprocher du kit 20.
- **Kit** : guide de l'administrateur, documents 14 et 20.

#### Exercice de panne

- **Décision du porteur** (24 décembre 2026) : rappel réglable au cadre, date du dernier exercice gardée, court bilan (durée, saisies reprises, difficultés).
- **Rappel** : « Ce qui vous attend » du cadre et de l'administrateur, service par service ; aucun, 90, 180 (par défaut) ou 365 jours. Une vraie panne ne remplace pas un exercice.
- **Bilan** : proposé quand l'exercice est clos, demandé pendant 30 jours, modifiable ; possible aussi pour une vraie panne. Durée et nombre de saisies reprises calculés par Tessera ; difficultés à cocher (liste réglable, « Autre ») ; suites à donner facultatives.
- **Où** : menu des Paramètres → « Exercices de panne » (cadre) ; Paramètres → Secours du DPI → « Exercice de panne » (administrateur) ; « Incidents passés ».
- **Saisie nouvelle** `SECOURS_BILAN` (service, incident, difficultés, suites, nom), avec le droit « Valider la fin de la reprise ». **Réglage** `secours.exercice` : `rappel`, `difficultes`.
- **À valider** : délai de 180 jours, liste des difficultés.
- **Guides** : cadre ; kit : procédure dégradée.

### Version 0.157.1 — Affichage des Paramètres plus rapide (25 décembre 2026)

- **Constat** des essais de la 0.156.0 : chaque rubrique des Paramètres mettait environ une seconde à s'afficher.
- **Cause** : pour chaque donnée ajoutée affichée, `validations.js` relisait toutes les fonctions soumises à avis et reconstruisait leur liste.
- **Correction** : liste gardée en mémoire tant que les modules ne changent pas ; seul l'état de la fonction demandée est lu, toujours dans la configuration en cours (une fonction désactivée l'est aussitôt). Mesure en démonstration : 1 157 ms avant, 144 ms après. Aucune règle ni aucun écran modifié ; les autres écrans qui affichent des données ajoutées en profitent aussi.

## Versions 0.158.0 à 0.165.0 (25 et 26 décembre 2026) — reprises de `docs/a-documenter.md`

### Version 0.158.0 — Poste retiré et historique des connexions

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

### Version 0.159.0 — Analyse de la sauvegarde du DPI (25 décembre 2026)

- **Décision du porteur** (25 décembre 2026) : un outil analyse sur place la sauvegarde du DPI, telle quelle, sans la transmettre ; rangé dans ce dépôt sous forme de page autonome, pas dans un dépôt séparé.
- **Fichiers** : `app/analyse-dpi.html` (règles de sécurité sans aucune connexion), `app/js/analyse-dpi/` : `masque.js` (liste fermée de mots lisibles), `pdf-lecture.js` (lecteur PDF minimal), `analyse.js` (formats, relevé, rapport), `exemples.js` (sauvegarde fictive), `ecran.js` ; tests `tests/analyse-dpi.test.js` ; lien dans Paramètres, Options pour les développeurs.
- **Formats lus** : PDF, Word, Excel, LibreOffice, RTF, HTML, XML, JSON, HL7 version 2, tableaux en texte, texte, archives ZIP. Seulement reconnus : images, anciens `.doc` et `.xls`, bases, impressions. PDF protégés ou numérisés : signalés, non lus.
- **Règles** : lettres « A », chiffres « 9 » ; un intitulé inconnu n'est lisible que s'il est coché un par un ; ses chiffres restent masqués. Limite : un nom de famille identique à un mot du vocabulaire du soin (« Médecin ») resterait lisible. Dates d'écriture des fichiers et mots connus du soin présents dans l'exemple de mise en page : lisibles.
- **À reprendre dans** : `docs/fiche-technique.md`, `docs/architecture.md` (§ 7 septdecies, préparation de l'import), `kit/22` (essai d'un poste), `kit/13` et `kit/14` (information préalable), `docs/evolutions-futures.md` (import de la sauvegarde).
- **À valider** : usage sur une vraie sauvegarde (service informatique, délégué à la protection des données).

### Version 0.160.0 — Information médicale (module « recueil »)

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

### Version 0.161.0 — Information médicale : actes ambulatoires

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

### Version 0.161.1 — Les secrétaires codent les actes ambulatoires

Demande du porteur du 25 décembre 2026 : « Les secrétaires doivent aussi pouvoir coder les actes. »

- Les secrétaires relèvent, corrigent et retirent les actes, et codent le suivi (diagnostics, mode légal, code postal). Elles ne codent pas les séquences d'hospitalisation. Le métier de l'intervenant n'est pas prérempli : elles saisissent pour un collègue.
- Accès `recueil.suivi`, séparé de `recueil.coder`, réglable par rôle.
- **À valider** : le droit de lecture du module est unique, les secrétaires lisent donc aussi les séquences et la dépendance des patients de leurs services (délégué à la protection des données, médecin de l'information médicale).

### Version 0.162.0 — Information médicale : hospitalisation à temps partiel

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

### Version 0.163.0 — Information médicale : isolement et contention seulement

Le porteur a indiqué le 25 décembre 2026 que ces mesures « seront probablement les seules à être fournies dans un premier temps ». Réglage ajouté par Claude dans ce sens, désactivé par défaut, à confirmer par le porteur.

- **Réglage** `recueil.mesuresSeules` (établissement, puis service ; le cadre règle ses services) : « Fournir seulement l’isolement et la contention ».
- **Effet** : seules les séquences avec une mesure sont montrées ; à compléter : numéro de séjour, mode légal, type de chaque contention, motifs (si demandés). Ni dépendance, ni diagnostics, ni entrée et sortie, ni temps partiel, ni actes ambulatoires, ni leurs rappels. Rien n’est effacé : tout revient si la case est décochée.
- **Fichiers** : tableau de l’isolement et de la contention et, si le FINESS est réglé, FICHCOMP 19 ; aucun RPS.
- **Relecture** : l’empreinte ne porte que sur les mesures, le séjour et le mode légal ; changer le réglage fait apparaître les séquences déjà relues ou transmises comme modifiées.
- **À reprendre dans** : mêmes documents que la 0.160.0 ; guide du cadre (réglage).
- **À valider** (médecin de l’information médicale) : le numéro de séjour de Tessera doit être celui des résumés de séquence produits par le dossier patient informatisé.

### Version 0.164.0 — Documents légaux de psychiatrie (module « legaux »)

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

### Version 0.165.0 — Revue générale (26 décembre 2026)

- **Demande du porteur** (26 décembre 2026) : revue complète (sécurité, stabilité, robustesse, droit, documentation), corrections préparées sans le consulter, une seule demande de fusion, documentation comprise.
- **Déclarations d'effacement** (`session.js`, `idsEffaces`) : dans un coffre attesté, une saisie `INTEGRITE` « effacement » ou un lot réécrit ne justifie une saisie manquante que si son signataire est administrateur.
- **Copie complète** (`store.js`, `siAbsent` ; `session.js`, `copieComplete`) : seule l'absence d'un fichier est tolérée ; toute autre erreur arrête la copie. Une saisie connue du poste et absente de la copie est cherchée sur le partage : si elle s'y trouve, la copie est refusée. Le nombre de saisies affiché après une restauration est celui des saisies réellement remises. Fichier nommé `sauvegarde-tessera_<date>.json`. Dossiers `effacements` et `pieces` ajoutés aux noms réservés des exports.
- **Contenu des saisies** (`noyau-journal.js`, `contenuSur`) : clé `__proto__`, et valeurs `__proto__` ou `constructor`, refusées à toute profondeur ; 60 niveaux au plus ; saisies d'un lot contrôlées une à une.
- **Synchronisation avec la messagerie** (`caldav.js`, `videSuspect`) : liste vide alors que trois éléments au moins étaient synchronisés. Choix de Claude : un agent qui efface vraiment tout depuis son téléphone verra ses éléments revenir une fois.
- **Droit** : modèle de notification complété (art. L. 3211-3, 6°) ; un modèle déjà remplacé par l'établissement n'est pas modifié. Champ du proche informé : nom et lien.
- **Règles relues sans écart** : L. 3211-12-1, L. 3212-1 à L. 3212-9, L. 3213-1 à L. 3213-4, L. 3222-5-1.
- **À trancher par le porteur** : information du préfet 48 heures avant une sortie non accompagnée (loi en vigueur depuis le 29 juillet 2026, réglage désactivé à sa demande ; étape absente des permissions de l'Agenda) ; prolongation de 14 jours en cas d'expertise.
