# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 13 décembre 2026 (version 0.100.1) : le contenu des versions 0.96.0 à 0.100.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.101.0 — Traçabilité des consultations des dossiers patients (lot ANS-3, 13 décembre 2026)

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

## 0.101.1 — Documentation générée sur GitHub (13 décembre 2026)

- Demande du porteur : tout ce qui peut tourner sur GitHub y tourne (crédits de la session). Nouveau flux `.github/workflows/documentation.yml` (« Documentation (PDF et captures) », lancé à la main sur une branche de travail, refusé sur main, stable et beta) : PDF des documents et du kit, script robocopy intégré, captures du guide pratique IDE / AS (au choix), empreintes, commit des fichiers régénérés par le robot de GitHub sur la branche. `CLAUDE.md` § 6 (points 2 et 5) et `docs/reprise.md` mis à jour.
- Constat S11 (en partie) : fichier `.pyc` retiré du dépôt, `__pycache__/` et `*.pyc` ignorés.
- **`CHANGELOG.md`** : entrée 0.101.1 à écrire.

## 0.102.0 — Identité des patients selon le RNIV (lot ANS-4, 13 décembre 2026)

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

## 0.103.0 — Conservation et effacement des données échues (lot ANS-5, phase 1 : patients, 13 décembre 2026)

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

## 0.104.0 — Petits points du pilote (constats S5 / J8, S9, S11, F5 / Q5 de l'audit, 13 décembre 2026)

**Décision du porteur (13 décembre 2026)** : formulation validée sur ce qui sort du réseau — « Aucune donnée saisie dans Tessera ne sort du réseau de l'établissement, sauf la synchronisation avec l'agenda de la messagerie si l'établissement l'active. Pendant le pilote, le code de l'application est fourni par GitHub Pages (États-Unis) : GitHub voit l'adresse du poste et l'heure de connexion, jamais les données. Hébergé sur l'intranet, plus rien ne sort. »

- **Déjà écrit dans cette version** : `kit/05-elements-rgpd-aipd.md` (transferts hors de l'Union européenne), `docs/fiche-technique.md` (flux réseau, ce que GitHub héberge), `kit/13` (point à valider GitHub Pages), `kit/14` (exceptions), `docs/fiche-projet.md`, `README.md` (formulation et tableau des 19 modules), description de l'application (`app/manifest.webmanifest`).
- **S5 / J8, Trusted Types** : règle de sécurité de la page complétée par `require-trusted-types-for 'script'; trusted-types tessera` ; nouveau fichier `app/js/confiance.js`, chargé juste après `theme.js`, seule règle « tessera » : adresses des scripts de l'application seulement (`sw.js`, relecture de `js/version.js`), HTML seulement pour l'analyse du contenu collé dans un document (DOMParser, jamais inséré). Points concernés : `ui-version.js`, `ui-hors-reseau.js`, `ui-documents.js`. À reporter : `docs/fiche-technique.md` § en-têtes recommandés (ajouter les deux directives à l'en-tête `Content-Security-Policy` servi par l'intranet), `docs/architecture.md` (socle), `docs/cryptographie.md` non concerné.
- **S9, identifiants masqués** : à chaque écriture du coffre, l'identifiant des emballages par mot de passe est remplacé par `ident` = `sha256:` + SHA-256 (« Tessera-identifiant », sel propre au coffre `selIdentifiants`, identifiant) (`C.identifiantMasque`, `store.js` `masquerIdentifiants`) ; un ancien coffre est converti à sa prochaine écriture, la connexion accepte les deux formes ; l'historique du coffre garde les anciennes versions (30 au plus). Limite à écrire : un identifiant se devine souvent d'après le nom ; le masquage évite la lecture directe, la protection reste le mot de passe. Administration : l'emballage est présenté avec le nom de l'agent. À reporter : `docs/architecture.md` § 4 (forme du coffre), `docs/fiche-technique.md` (« existant »), `docs/cryptographie.md` (empreinte SHA-256 nouvelle), `kit/14`.
- **S9, essais limités** : sur chaque poste (stockage du navigateur, clé `sic-essais-connexion`), 5 essais libres, puis attente de 30 secondes doublée à chaque échec, 15 minutes au plus ; remise à zéro après une connexion réussie (`Session.essais`). Limite : frein aux essais à la main, contournable en changeant de poste ou en vidant le navigateur ; la protection contre une copie du coffre reste PBKDF2. À reporter : fiche technique, kit 14, guide utilisateur (message « Trop d'essais incorrects sur ce poste »). Point à valider (responsable de la sécurité informatique) : seuils (5 essais, 30 s, 15 min).
- **S11** : en-têtes de licence ajoutés (`ics.js`, `messageries.js`, `ui-messageries.js`, `app.css`) ; plus aucun `.pyc` versionné (déjà exclu par `.gitignore`).
- **Tests** : `tests/confiance.test.js`, `tests/identifiants.test.js` ; parcours des écrans : HTML refusé hors de la règle, coffre sans identifiant en clair.
- **`CHANGELOG.md`** : entrée 0.104.0.

## 0.105.0 — Conservation : éléments des modules (lot ANS-5, deuxième étape, première partie, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** : chaque module déclare ses saisies datées dans son contrat ; les durées déjà présentes dans les modules (messagerie, registre des contrôles, instantanés de la Vue d'ensemble) deviennent effaçantes ; nouvelles durées par catégorie (organisation du service, audits, documents), « non fixée » par défaut ; un document rattaché à un patient suit le patient ; données du personnel comptées depuis la date de chaque donnée (deuxième partie, à venir) ; élément partagé par plusieurs patients gardé jusqu'au dernier patient échu (règle de la première étape) ; une seule fonction « effacement-donnees », ressources humaines ajoutées à ses interlocuteurs.

- **Contrat de module** (`docs/architecture.md` § 3) : nouvelle rubrique `conservation: { categorie, libelle, objets: { TYPE: champ }, exige, mois(config) }` ; un objet (rendez-vous, réservation, demande, message, contrôle, audit, instantané, document) regroupe les saisies qui portent le même identifiant ; dernière activité = la plus récente de ses saisies et de ses dates (`fin`, `debut`, `date`, `jour`, `jusquau`) ; répétition sans fin (`regularite.jusquAu`, `repetition.jusqua` vides) : jamais échu.
- **Modules déclarés** : agenda (rendez-vous et leurs occurrences, tâches du service et de l'équipe, alertes ; pas les éléments personnels chiffrés ni les absences, qui relèvent du personnel), salles (réservations, demandes, prêts, fermetures), véhicules (réservations, prêts, signalements), travaux, retours, audits, documents (seulement ceux effacés, `exige: 'DOC_EFFACE'` : rattachement chiffré illisible par le socle, un document en usage n'est jamais effacé), messagerie (durée du module, 12 mois par défaut), contrôles (durée du registre), instantanés (durée de la Vue d'ensemble, parts rangées dans d'autres journaux comprises).
- **Réglage `conservation`** : `organisationMois`, `auditsMois`, `documentsMois` (1 à 1 200 mois, vide = non fixée). Rubrique « Conservation des données » : trois durées, rappel des durées réglées dans les modules, tableau des éléments échus par module.
- **Session** : `declarationsConservation()`, `donneesEchues()` rend aussi `objets` ; `effacerEchues()` efface patients et éléments ensemble ; prise d'acte `effacement.objets` (nombre par module) ; archive avec la liste des éléments.
- **Point d'attention à écrire** (kit 13, guide de l'administrateur) : la messagerie a une durée par défaut (12 mois) : une fois l'effacement activé, les messages de plus de 12 mois sont proposés à l'effacement.
- **Démonstration** : `organisationMois: 12`, demande de travaux fictive `TR-ANC` réalisée il y a plus d'un an (échue).
- **Tests** : `tests/conservation.test.js` (éléments, répétition, objet exigé, plan) ; parcours : élément échu repéré et effacé avec le patient.
- **À valider** : durées par catégorie (délégué à la protection des données) ; messagerie 12 mois effaçants.

## 0.106.0 — Conservation : données du personnel (lot ANS-5, deuxième étape, fin, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026)** : une durée par type (congés et absences, heures, formations, entretiens), « non fixée » par défaut ; effacement par année civile close, une fois la durée passée depuis la fin de l'année ; soldes inchangés ; fiches des agents (coordonnées, référents) non concernées (agents partis : plus tard, si le porteur le souhaite).

- **Soldes** : les soldes de congés (`soldes`) et d'heures (`solde`) sont calculés année par année, sans report d'une année sur l'autre : effacer une année close ne change pas ceux des années gardées. Le report de solde envisagé n'est donc pas nécessaire. Les quotités (`QUOTITE`, valables jusqu'au changement suivant) ne sont jamais effacées.
- **Moteur** (`conservation.js`) : clé d'objet calculée (fonction), champ `annee` (fin de l'année), option `parAnnee` (dernière activité ramenée à la fin de son année) ; un module peut déclarer plusieurs catégories (tableau).
- **Modules** : congés (congés et décisions, tableaux, périodes, droits de l'année), heures (déclarations, récupérations, décisions, enregistrements, corrections de l'année), formations (sessions, inscriptions et leurs suites), équipe (entretiens des agents), agenda (absences de l'équipe, avec les congés).
- **Réglage `conservation`** : `congesMois`, `heuresMois`, `formationsMois`, `entretiensMois`. Rubrique « Conservation des données » : section « Données du personnel ».
- **Kit** : fiche des ressources humaines (`kit/16`) : durées à fixer ; guide de l'administrateur.
- **Tests** : `tests/conservation.test.js` (année close, clé calculée) ; parcours : section du personnel affichée.
- **À valider** (ressources humaines, délégué à la protection des données) : durées par type ; place de ces données par rapport au dossier administratif de l'agent.

## 0.107.0 — Courbe P-384 et signatures SHA-384, première partie : briques du chiffrement (lot PQ-3, 13 décembre 2026)

**Décisions du porteur (13 décembre 2026, plan validé)** : réglage de l'administrateur « Courbe des nouvelles clés », P-256 par défaut ; une clé ne passe en P-384 qu'à sa recréation (mot de passe, nouveau compte, « Tout renouveler ») ; attestation migrée par « Tout renouveler » ; HKDF et HMAC restent en SHA-256, seules les signatures passent en SHA-384 ; rien d'existant n'est rechiffré. Le lot est livré en deux demandes de fusion : la clé témoin de l'attestation étant en P-256, une clé d'agent P-384 ne pourrait pas calculer avec elle les secrets des preuves de continuité et de la signature des saisies ; la seconde partie ajoutera un témoin par courbe, le réglage et la migration.

- **`docs/cryptographie.md`** : nouveaux identifiants `p384` (parties publiques écrites « p384:<base64> », 97 octets), `ecdsa-p384-sha384` (signatures « ecdsa-p384-sha384:<base64> », 96 octets), `ecdh-p384` et `ecdh-p384+ml-kem-1024` (enveloppes) ; pour P-384, l'algorithme entre dans la dérivation (`Tessera enveloppe|ecdh-p384|<contexte>`) et dans les données authentifiées (`enveloppe:ecdh-p384:<contexte>`) ; secret ECDH de 48 octets ; paires tirées d'un secret (groupes de la messagerie, signature des saisies) : scalaire de 48 octets, usage HKDF distinct (« Tessera paire p384 … », « Tessera signature p384 … ») ; la courbe d'une clé se lit sur la clé (préfixe, identifiant de courbe PKCS #8) ; deux clés de courbes différentes : refus explicite. Tout ce qui est en P-256 reste écrit et calculé exactement comme avant (valeur de référence vérifiée par un test). Aucune clé P-384 n'est encore créée par l'application.
- **Code** : `crypto.js` (table `COURBES`, `courbePrivee`, `courbePublique`, `estHybride`, paramètre `courbe` de `nouvellePaire`, `nouvellePaireSignature`, `paireDepuisOctets`, `paireSignatureDepuisOctets`) ; `trousseau.js` et `session.js` reconnaissent une enveloppe hybride quelle que soit sa courbe.
- **Tests** : `tests/courbes-p384.test.js`.
- **`CHANGELOG.md`** : entrée 0.107.0 à écrire.

## 0.108.0 — Courbe P-384, seconde partie : réglage, témoin P-384 et « Tout renouveler » (lot PQ-3, 13 décembre 2026)

Suite de la 0.107.0, mêmes décisions du porteur (13 décembre 2026).

- **Réglage de l'administrateur** « Chiffrement : courbe des nouvelles clés » (rubrique « Sécurité et clés » des réglages généraux, `ui.js` `panneauCourbe`) : P-256 (par défaut) ou P-384 ; affiche la répartition des clés personnelles et la courbe de la clé de signature du coffre. Inscrit dans l'**état attesté** (`etat.courbe`, présent seulement en P-384 : état inchangé par défaut), jamais lu dans le coffre seul ; `Session.reglerCourbe`, `Session.courbeNouvellesCles` ; trace `COURBE_CLES` au journal du socle (libellé « courbe des nouvelles clés modifiée »). Pas de paramètre CONFIG : comme les règles de connexion, le réglage vit dans le coffre attesté (pas de groupe d'export des réglages).
- **Clés concernées** : une clé ne change de courbe qu'à sa recréation : changement de mot de passe par l'agent, nouveau compte, demande de compte d'intervenant, mot de passe réinitialisé, nouveau code de secours ; « Tout renouveler » fait le passage complet, **clé de signature du coffre comprise** (ECDSA P-384 SHA-384 ; nouvelle ancre). Données déjà chiffrées jamais rechiffrées. Paires de groupe de la messagerie (tirées des générations) : restent en P-256.
- **Témoin P-384** (`attestation.js`) : créé dès que le réglage passe en P-384 (`ajouterTemoin`), puis toujours gardé (même après retour en P-256) ; partie publique dans l'état attesté (`temoin384`) et `coffre.attestation.temoin384`, partie privée avec les autres (`privees`). Preuves de continuité et preuves des clés de signature calculées avec le témoin de la courbe de l'ancienne clé (`temoinPour`, `temoinPrive`). Une clé d'agent n'est créée en P-384 que si l'état attesté a ce témoin.
- **Signature des saisies** (`signatures.js`) : clé de signature de l'agent sur la courbe de sa clé personnelle (P-384 : signatures `ecdsa-p384-sha384:`).
- **`docs/fiche-technique.md`**, **`docs/cryptographie.md`** : PQ-3 passe à « existant » ; préciser que le gain est classique seulement (le quantique relève de PQ-4) et que P-384 est « recommandé » par l'ANSSI au-delà de 2030 pour les durées de protection longues (à vérifier au moment d'écrire). **Kit** : `kit/14` (responsable de la sécurité informatique) : réglage, migration par « Tout renouveler », coût (calculs un peu plus longs).
- **Tests** : `tests/courbe-p384-session.test.js` ; parcours des écrans : panneau et passage en P-384.
- **`CHANGELOG.md`** : entrée 0.108.0 à écrire.

## 0.109.0 — Tests d'attaque : marques d'effacement glissées sur le partage (constats Q2 / Q4, 14 décembre 2026)

Demande du porteur (13 décembre 2026) : compléter la suite de tests d'attaque. Défaut trouvé et corrigé.

- **Défaut** : les marques d'effacement (`effacements/EF….json`, en clair, 0.103.0) et les marques « document effacé » (`documents-cles/DC….efface`, 0.34.0) étaient suivies sans contrôle. Un agent qui peut écrire sur le partage pouvait en glisser une désignant des saisies (ou la clé d'un document) : le dossier de secours les supprimait alors **des deux côtés**, et la réparation depuis une copie refusait de les remettre. Le contrôle d'intégrité signalait bien des saisies manquantes, mais le dossier de secours ne permettait plus de les retrouver.
- **Correctif** (`store.js`, `session.js`) : une marque d'effacement n'est suivie que si une prise d'acte de l'effacement (`INTEGRITE` avec `effacement.id`) figure au journal, écrite par un administrateur, ou si la marque est **signée par un administrateur attesté** (les nouvelles marques sont signées comme une saisie : `type: 'EFFACEMENT'`, `by`, `sig`). Une marque « document effacé » n'est suivie que si l'effacement du document (`DOC_EFFACE`) figure au journal du module Documents (un poste sans la clé de Documents ne supprime rien). Les marques refusées sont comptées et tracées au journal (« marque(s) d'effacement non authentique(s) ignorée(s) »). Les marques des versions 0.103.0 à 0.108.0 restent valables par leur prise d'acte.
- **Limites à écrire** (`docs/fiche-technique.md` § 13, `kit/14`) : la restauration d'une copie complète dans un dossier vide (avant connexion) suit encore toutes les marques de la copie : une saisie écartée à tort se retrouve par « Réparer depuis une copie », qui, elle, contrôle les marques ; une marque « document effacé » glissée bloque l'écriture d'une nouvelle version du document (la clé reste lisible) ; un agent qui peut écrire sur le partage peut toujours supprimer des fichiers (détecté par le contrôle d'intégrité, réparé depuis le dossier de secours ou une copie).
- **Tests** : `tests/attaques-effacement.test.js` (marque glissée ou signée par un agent ignorée ; marque de l'administrateur suivie ; marque « document effacé » glissée).
- **`CHANGELOG.md`** : entrée 0.109.0 à écrire.
