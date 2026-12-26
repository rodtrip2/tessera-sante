# Journal des modifications — Tessera Santé

## 0.166.0 — 26 décembre 2026

**Documents légaux** : expertise ordonnée par le juge. Une fois notée, la date limite de sa décision est prolongée de 14 jours au plus à compter de l'ordonnance (art. L. 3211-12-1), pour la première décision comme pour le contrôle des 6 mois.

## 0.165.0 — 26 décembre 2026

**Revue générale** (sécurité, stabilité, droit, documentation). Corrections :
- une déclaration d'effacement ne compte que si un administrateur l'a signée ;
- une copie complète faite pendant une coupure du réseau est arrêtée au lieu d'être incomplète sans le dire ;
- identifiants réservés refusés à toute profondeur du contenu d'une saisie ;
- agenda de la messagerie rendu vide par le serveur : plus rien n'est supprimé dans Tessera ;
- notification des droits : consultation du règlement intérieur ajoutée au modèle fourni ;
- information des proches : le champ demande le nom et le lien avec le patient.

**Documentation à jour** pour les versions 0.158.0 à 0.165.0 ; nouveaux guides du kit : documents légaux (23) et information médicale (24).

## 0.164.0 — 26 décembre 2026

**Documents légaux de psychiatrie** (module `legaux`, **livré désactivé**) : échéances des certificats, décisions et saisines ; modèles, destinataires, signatures ; envois notés. Tessera n'envoie rien.

## 0.163.0 — 25 décembre 2026

**Information médicale** : réglage « isolement et contention seulement », désactivé par défaut.

## 0.162.1 — 25 décembre 2026

**Information médicale** : accessibilité d'un bouton.

## 0.162.0 — 25 décembre 2026

**Information médicale : hospitalisation à temps partiel**, activée service par service.

## 0.161.1 — 25 décembre 2026

**Information médicale** : les secrétaires relèvent et codent les actes ambulatoires.

## 0.161.0 — 25 décembre 2026

**Information médicale : actes ambulatoires**, activés service par service. « Sortie contre avis médical » codée 4 par défaut.

## 0.160.0 — 25 décembre 2026

**Information médicale** (module `recueil`, **livré désactivé**) : prépare le recueil de psychiatrie (RIM-P) pour le département d'information médicale, sans rien transmettre.

## 0.159.0 — 25 décembre 2026

**Analyse de la sauvegarde du DPI** : page à part, sur le poste et sans réseau, qui en décrit la structure avec les noms, dates et numéros masqués.

## 0.158.0 — 25 décembre 2026

**Saisies d'un poste retiré** mises à l'écart jusqu'à leur relecture. **Historique des connexions** (fonction soumise à avis `historique-connexions`, **livrée désactivée**).

## 0.157.2 — 25 décembre 2026

**Documentation à jour** pour les versions 0.142.0 à 0.157.1 : nouveau document 22 du kit (gardien des postes) ; guides, fiches par interlocuteur, architecture, fiche technique et inventaire cryptographique complétés ; `docs/a-documenter.md` vidé dans `docs/historique-decisions.md`. Essai automatique ajouté : un médecin provisoire prescrit et écrit une observation. Documents PDF : un mot en italique ne passe plus à la ligne.

## 0.157.1 — 25 décembre 2026

**Paramètres plus rapides** : la liste des fonctions soumises à avis n'est plus reconstruite pour chaque donnée ajoutée (environ huit fois plus rapide en démonstration).

## 0.157.0 — 25 décembre 2026

**« Prêt pour le pilote »** : ce qui reste à faire avant les premiers vrais patients, avec un document pour la direction. **Exercices de panne** : rappel réglable et court bilan.

## 0.156.0 — 25 décembre 2026

**Options pour les développeurs** : essais de Tessera et d'un poste Windows (`tester-ce-poste.cmd`), avec un rapport sans aucun nom. **Correction** : les clés de signature d'un compte fermé sont toutes gardées ; des saisies de ce compte pouvaient être écartées à la relecture.

## 0.155.0 — 24 décembre 2026

**Vérifier la copie de secours** : relecture entière avec les clés, date et résultat gardés, rappel réglable. **« Ce qui a changé »**, montré une fois à chaque agent selon son rôle.

## 0.154.0 — 24 décembre 2026

**Gardien : copie chiffrée de la sauvegarde du DPI** (fonction soumise à avis `copie-sauvegarde-dpi`, **livrée désactivée**), lisible dans Secours du DPI. BitLocker des clés USB non exigé par défaut.

## 0.153.0 — 24 décembre 2026

**Gardien : copie complète sur deux clés USB** en alternance (fonction soumise à avis `copie-cle-usb`, **livrée désactivée**).

## 0.152.0 — 24 décembre 2026

**Gardien : échanges sans réseau** par dossier relais ou clé navette. Parcours des écrans découpé en parties parallèles.

## 0.151.0 — 24 décembre 2026

**Gardien des postes** (facultatif, désactivé par défaut) : copies, contrôle d'intégrité et alertes, sans aucune clé ; réglages communs préparés dans Tessera.

## 0.150.0 — 24 décembre 2026

**Restaurer les saisies abîmées** depuis le dossier de secours, avec la cause et la mise de côté des fichiers remplacés.

## 0.149.0 — 24 décembre 2026

**Script robocopy** : une saisie changée n'est plus recopiée sur la bonne copie ; copie suspendue au-delà d'un seuil. **Script des postes et serveurs à remplacer.**

## 0.148.0 — 24 décembre 2026

**Tri par service** pour robocopy et le gardien, sans clé. Correction de fausses alertes d'intégrité.

## 0.147.0 — 24 décembre 2026

**Comptes provisoires** créés par le cadre pendant un incident, validés ensuite par l'administrateur (fonction soumise à avis `comptes-provisoires`, **livrée désactivée**).

## 0.146.0 — 24 décembre 2026

**Copie locale limitée à des services**, au choix de l'administrateur ; patient sorti retiré de la copie après 7 jours, réglable.

## 0.145.0 — 24 décembre 2026

**Préparer un nouveau poste** pendant un incident, depuis un poste qui fonctionne.

## 0.144.0 — 24 décembre 2026

**Travail à plusieurs postes sans réseau** (désactivé par défaut) : postes déclarés, « un patient, un poste », échanges par dossier relais ou clé navette.

## 0.143.0 — 24 décembre 2026

**Installation des postes** : `installer-ce-poste.cmd`, avec ou sans administrateur, conversion et retrait.

## 0.142.0 — 24 décembre 2026

**Installation du dossier réseau** : `installer-tessera.cmd`, dossier des données fixé seul. Conservation des exports : 1, 7 et 14 jours ajoutés.

## 0.141.0 — 23 décembre 2026

**Fin des transmissions ciblées ; documentation à jour.** Actions saisies en lignes, choisies dans une liste (soins du rôle propre, cochés « au plan », ou autres actions) ; **transmission de groupe** depuis un événement de l'agenda, avec un résultat pour chaque patient présent ; soin prescrit « **fait maintenant** », avec ses mesures ; motif du bris de glace choisi dans une liste. Documents, kit et guides mis à jour pour les versions 0.112.2 à 0.141.0 ; `docs/a-documenter.md` vidé dans `docs/historique-decisions.md`.

## 0.140.0 — 23 décembre 2026

**Suivi social** (nouveau module, fonction soumise à avis `suivi-social`, **livrée désactivée**) : situation, démarches avec échéance et notes, écrites par le service social ; texte « réservé au service social » masqué aux autres agents ; vue des démarches du service.

## 0.139.0 — 23 décembre 2026

**Observations médicales, suivi et bons somatiques** (nouveau module, fonction soumise à avis `observations`, **livrée désactivée**) : observations écrites par les médecins, demandes d'examen somatique émises depuis le service ou une transmission, prises en charge puis conclues par un médecin.

## 0.138.0 — 23 décembre 2026

**Liste des patients** : jours d'hospitalisation, motif (si les données cliniques sont activées), titres modifiables, affichages réglés par le cadre pour son service ; patients sortis dans une fenêtre ; liste à une date passée ; onglet Isolement et contention de la fiche.

## 0.137.0 — 23 décembre 2026

**Chambres, mouvements et admission** : déplacement d'un patient sur la vue des chambres, patients à installer, chambre gardée pendant une mesure, permissions, occupation à une date passée, onglet *Mouvements*, bouton *Admission*. Unité de la glycémie réglable.

## 0.136.0 — 22 décembre 2026

**Transmissions ciblées** (nouveau module, fonction soumise à avis `transmissions`, **livrée désactivée**) : cible, données, actions, résultats ; vue de relève du service, synthèse imprimable ; liens avec le plan de soins.

## 0.135.0 — 22 décembre 2026

**Secours du DPI** (nouveau module, fonction soumise à avis `secours-dpi`, **livrée désactivée**) : mode secours pendant une panne du dossier patient informatisé, reprise des saisies dans le DPI, plan de soins imprimé sur 24 heures.

## 0.134.0 — 22 décembre 2026

**Pancarte** du plan de soins : mesures, courbes, seuils d'appel écrits par le prescripteur, historique, bandeau du patient.

## 0.133.0 — 22 décembre 2026

**Plan de soins et tour du service** : validation des prises à l'heure prévue, non-administration motivée, si besoin, intervalle minimum et maximum sur 24 heures écrits par le prescripteur, lecture des changements de traitement par chaque IDE.

## 0.132.0 — 22 décembre 2026

**Prescriptions et surveillance** (nouveau module, fonction soumise à avis `prescriptions`, **livrée désactivée**) : listes des traitements, dispositifs médicaux, soins, surveillances, examens et protocoles ; ordonnance par patient. Aucun contrôle de dose, d'interaction ni d'allergie. Correction d'une **fausse alerte d'intégrité** (saisies comptées deux fois en mémoire lors de lectures simultanées).

## 0.131.0 — 22 décembre 2026

**Paramètres par groupes** : avec la barre par groupes, la fenêtre Administration devient « Paramètres » (groupes à gauche, recherche, *Mes réglages*) ; mêmes rubriques, mêmes droits. Rubrique « Disposition et affichage ».

## 0.130.0 — 22 décembre 2026

**Barre par groupes** (désactivée par défaut) : Aujourd'hui, Agenda, Mes documents, Unité, Patient, Équipe, Logistique, Qualité ; les modules sont les onglets du groupe ; réglable par l'administrateur, le cadre et chaque agent.

## 0.129.1 — 21 décembre 2026

**Continuité du projet** : document 21 du kit, `CONTRIBUTING.md`, flux « Veille mensuelle » (tests avec les versions récentes de Node et de Chromium).

## 0.129.0 — 20 décembre 2026

**Catalogue des modules gratuits** publié par le projet ; comparaison des modules installés à ce catalogue, sans connexion.

## 0.128.0 — 20 décembre 2026

Jeu de démonstration découpé : un fichier par module.

## 0.127.0 — 20 décembre 2026

Jeu de démonstration chargé seulement quand il sert.

## 0.126.0 — 20 décembre 2026

**Page « Aujourd'hui » réglable** : ordre et masquage des blocs par l'agent, par défaut selon le service ; un onglet par module dans la fiche patient.

## 0.125.0 — 20 décembre 2026

**Encarts des modules** dans « Aujourd'hui » et dans la fiche patient.

## 0.124.0 — 20 décembre 2026

**Actions croisées** : un module propose à un autre un formulaire prérempli, que l'agent valide (premier cas : demande de travaux depuis un contrôle).

## 0.123.1 — 19 décembre 2026

Avertissement à l'approbation d'un module qui range des données de patients sous une clé par service.

## 0.123.0 — 19 décembre 2026

**Une clé par service** pour un module isolé, déclarée sans code et remise par le socle.

## 0.122.0 — 19 décembre 2026

Modules isolés complétés : données fournies, droit d'accès, onglet d'administration, jeu de formation.

## 0.121.0 — 19 décembre 2026

**Cadre isolé** pour les modules hors du dépôt : exécution séparée, permissions imposées, incidents inscrits au journal, module suspendu après un incident grave.

## 0.120.0 — 19 décembre 2026

**Permissions et dépendances des modules** déclarées et accordées par l'administrateur ; fiche `module.json` lue sans exécuter le code.

## 0.119.1 — 16 décembre 2026

Piste « chargement par année » décrite dans les évolutions futures.

## 0.119.0 — 15 décembre 2026

**Saisies vérifiées gardées sur le poste** (fonction soumise à avis `memoire-poste`, **livrée désactivée**) : connexion plus rapide, copie chiffrée lisible par le seul agent.

## 0.118.0 — 15 décembre 2026

Copies groupées des jours clos : moins de fichiers lus à la connexion.

## 0.117.0 — 15 décembre 2026

Écran de connexion affiché avant le chargement du reste de l'outil.

## 0.116.0 — 15 décembre 2026

**Ouverture plus rapide** : chronomètre dans *À propos*, outil gardé sur le poste servi d'abord, journaux lus en même temps.

## 0.115.0 — 15 décembre 2026

**Modules ajoutés par l'établissement** (fonction soumise à avis `modules-etablissement`, **livrée désactivée**) : approbation par empreinte, écran *Modules installés*.

## 0.114.1 — 15 décembre 2026

Le directeur des soins lit toujours la trace d'une consultation de message.

## 0.114.0 — 15 décembre 2026

Guide du développeur (`docs/modules.md`), module d'exemple, contrôle automatique d'un module.

## 0.113.0 — 15 décembre 2026

Contrat de module enrichi : un module s'ajoute par sa seule déclaration.

## 0.112.2 — 15 décembre 2026

Trace des consultations de messages lisible seulement par l'auteur, l'administrateur et les rôles habilités ; aperçu d'un rôle sans les saisies de l'administrateur ; boutons de repli des véhicules.

## 0.112.1 — 14 décembre 2026

**Documentation à jour** des versions 0.109.0 à 0.112.0 : architecture (§ 4, nouveau § 7 terdecies, § 12), fiche technique (§ 4, § 6, § 13), inventaire cryptographique (coût de P-384), guide utilisateur (clés de rechange), fiches du responsable de la sécurité informatique et des représentants du personnel, reprise, évolutions futures, points à valider ; `docs/a-documenter.md` vidé dans `docs/historique-decisions.md`.

## 0.112.0 — 14 décembre 2026

**Accessibilité** (constat J6) : relevé automatique de tous les écrans sur GitHub (flux « Accessibilité », axe-core, critères WCAG 2.1 A et AA, 242 écrans en thèmes clair et sombre). Corrections : noms des champs de l'administration du Suivi médical, grille de l'Agenda et tableau des Congés déclarés comme groupes nommés, nom lu égal au texte affiché, contrastes (demandes de travaux traitées, cases vides des transmissions, badges du mode d'hospitalisation en thème sombre, légendes des audits). Nouveau `docs/accessibilite.md` avec un modèle de déclaration.

## 0.111.0 — 14 décembre 2026

**Test de charge** refait sur GitHub (flux « Test de charge », options `--p384` et `--consultations`) : vérifier une signature P-384 coûte 6 à 7 fois plus qu'en P-256 ; traces des consultations : + 43 Mo et + 11 000 fichiers par service et par an. Le panneau « Courbe des nouvelles clés » chiffre ce coût.

## 0.110.0 — 14 décembre 2026

**Plusieurs clés de sécurité par agent** : jusqu'à 5 clés associées au mot de passe (clé de rechange), écran « Mes clés de sécurité » ; retrait d'une clé perdue avec renouvellement de la clé personnelle ; au changement de mot de passe, chaque clé gardée est présentée à son tour.

## 0.109.0 — 14 décembre 2026

**Tests d'attaque : marques d'effacement authentifiées.** Défaut corrigé : une marque d'effacement glissée sur le partage faisait supprimer des saisies du dossier de secours. Une marque n'est plus suivie que si l'effacement est pris en acte par un administrateur ou si elle est signée par un administrateur attesté ; les marques refusées sont ignorées et tracées. Tests : `tests/attaques-effacement.test.js`.

## 0.108.1 — 14 décembre 2026

**Documentation à jour** des versions 0.101.0 à 0.108.0 : architecture (§ 3, § 4, § 7, nouveau § 7 duodecies, § 8, § 12), fiche technique, fiche projet, inventaire cryptographique, guides (installation, utilisateur, IDE / AS), fiches du délégué à la protection des données, du responsable de la sécurité informatique, des ressources humaines, de la direction des soins et de la commission médicale, de la direction juridique et des représentants du personnel ; `CLAUDE.md` § 7 (points à valider) ; `docs/a-documenter.md` vidé (détail dans `docs/historique-decisions.md`).

## 0.108.0 — 13 décembre 2026

**Courbe des nouvelles clés** (lot PQ-3, seconde partie).
- Réglage de l'administrateur (*Réglages généraux → Sécurité et clés*) : **P-256 par défaut**, ou P-384 avec signatures ECDSA SHA-384 ; inscrit dans l'état attesté, tracé au journal.
- Une clé ne change de courbe qu'à sa recréation (mot de passe, compte, code de secours) ; *Tout renouveler* passe tout en P-384, clé de signature du coffre comprise. Rien n'est rechiffré.
- Témoin P-384 pour les preuves de continuité et les preuves des clés de signature, gardé une fois créé ; clé de signature des saisies sur la courbe de la clé personnelle.
- Tests : `tests/courbe-p384-session.test.js`.

## 0.107.0 — 13 décembre 2026

**Briques P-384 du chiffrement** (lot PQ-3, première partie) : le module de chiffrement ne suppose plus la courbe P-256. Identifiants `p384`, `ecdsa-p384-sha384`, `ecdh-p384`, `ecdh-p384+ml-kem-1024` ; algorithme lié à la dérivation et aux données authentifiées ; deux clés de courbes différentes refusées. P-256 inchangé (valeur de référence vérifiée). Aucune clé P-384 créée à ce stade. Tests : `tests/courbes-p384.test.js`.

## 0.106.0 — 13 décembre 2026

**Conservation des données du personnel** (lot ANS-5, fin) : durées pour les congés et absences, les heures, les formations et les entretiens (« non fixée » par défaut) ; effacement par année civile close ; soldes annuels inchangés ; fiches des agents non concernées.

## 0.105.0 — 13 décembre 2026

**Conservation des éléments des modules** (lot ANS-5) : chaque module déclare ses saisies datées dans son contrat (`conservation`) ; durées pour l'organisation du service, les audits et les documents ; durées existantes (messagerie, contrôles, instantanés) rendues effaçantes ; un élément qui concerne un patient non échu est gardé ; un document rattaché à un patient suit le patient.

## 0.104.0 — 13 décembre 2026

**Petits points du pilote** (constats S5 / J8, S9, S11, F5 / Q5 de l'audit).
- Formulation validée sur ce qui sort du réseau (kit, fiches, README).
- **Trusted Types** : `require-trusted-types-for 'script'`, règle unique `confiance.js`.
- **Identifiants masqués** dans le coffre (empreinte salée) ; **essais de connexion limités** sur chaque poste (5 essais, puis attente croissante jusqu'à 15 minutes).
- En-têtes de licence complétés ; README et description de l'application à jour (19 modules).
- Tests : `tests/confiance.test.js`, `tests/identifiants.test.js`.

## 0.103.0 — 13 décembre 2026

**Conservation et effacement des données échues** (lot ANS-5, = J4 ; fonction soumise à avis `effacement-donnees`, **livrée désactivée**).
- Durées pour les patients et le registre d'isolement et de contention, « non fixée » par défaut ; effacement déclenché par l'administrateur.
- Contrôle d'intégrité, **archive chiffrée** relisible par Tessera (code d'ouverture affiché une fois), suppression des fichiers déclarée au journal avec leurs empreintes, lots mêlés réécrits, prise d'acte d'intégrité ; marques respectées par le dossier de secours, la réparation et la sauvegarde.
- Tests : `tests/conservation.test.js`.

## 0.102.0 — 13 décembre 2026

**Identité des patients selon le référentiel national d'identitovigilance** (lot ANS-4).
- Premier prénom de naissance, prénom utilisé, lieu de naissance, statut de l'identité (sans matricule INS), attributs « douteuse » et « fictive ».
- Affichage selon le RNIV (réglage désactivé par défaut) ; repères d'homonymie, doublons possibles ; création des fiches libre, avec IPP obligatoire ou par import seulement.
- Import du DPI : nouvelles colonnes. Tests : `tests/identite.test.js`.

## 0.101.1 — 13 décembre 2026

**Documentation générée sur GitHub** : flux « Documentation (PDF et captures) » (`documentation.yml`) lancé sur une branche de travail ; fichier `.pyc` retiré du dépôt.

## 0.101.0 — 13 décembre 2026

**Traçabilité des consultations des dossiers patients** (lot ANS-3 ; fonction soumise à avis `tracabilite-consultations`, **livrée désactivée**).
- Fiches tracées (pas les listes) : fiche du patient, mesures, données cliniques du séjour, exports au nom du patient.
- Traces hors du journal, chiffrées par lot pour les clés de lecture de l'établissement et des services, signées, numérotées par agent ; registre dans l'onglet *Consultations* de la fenêtre Patients ; conservation 5 ans par défaut, purge par l'administrateur.
- Tests : `tests/consultations.test.js`.

## 0.100.1 — 13 décembre 2026

**Documentation à jour** des versions 0.96.0 à 0.100.0 : architecture (§ 4, § 7 undecies, § 10, § 12), fiche technique, fiche projet, fiche du responsable de la sécurité informatique (§ 4 bis : intelligence artificielle et menace quantique), guides (barre des modules) et captures du guide IDE / AS, PDF régénérés ; `docs/a-documenter.md` vidé (détail dans `docs/historique-decisions.md`).

## 0.100.0 — 13 décembre 2026

**Chiffrement post-quantique des messages, documents et coordonnées réservés à leurs destinataires** (lot PQ-4, étape 3 ; même fonction soumise à avis, **livrée désactivée**).
- Activée : à sa connexion suivante, l'administrateur atteste une partie publique ML-KEM-1024 pour la génération courante de chaque clé de destinataire (messagerie, documents, coordonnées de l'Équipe, tâches partagées).
- Les enveloppes de ces contenus deviennent hybrides (ECDH + ML-KEM) ; les détenteurs recalculent la paire ML-KEM depuis leur clé.
- Partie ML-KEM attestée mais absente ou différente dans le coffre : chiffrement refusé, jamais de retour au chiffrement classique.
- Tests : `tests/post-quantique-messages.test.js`. Documentation : `docs/cryptographie.md` ; reste reporté (`docs/a-documenter.md`).

## 0.99.0 — 13 décembre 2026

**Chiffrement post-quantique des clés des modules** (lot PQ-4, étape 2 ; fonction soumise à l'avis du responsable de la sécurité informatique, **livrée désactivée**).
- Onglet « Validations » : « Chiffrement post-quantique hybride des clés (ECDH + ML-KEM-1024) ».
- Activée : chaque clé personnelle créée (nouveau compte, mot de passe changé ou réinitialisé, « Tout renouveler », nouveau code de secours) reçoit une paire ML-KEM-1024 ; sa partie publique est attestée avec le coffre et couverte par les preuves de continuité ; sa graine est emballée avec la partie privée. Les clés des modules remises à un détenteur équipé le sont en enveloppes hybrides ; l'administrateur refait les anciennes.
- Partie publique ML-KEM remplacée ou retirée hors de l'outil : signalée et bloquante pour l'administrateur.
- Désactivée après usage : plus de nouvelle paire ; les existantes restent employées.
- Messages et documents réservés à leurs destinataires : étape suivante.
- Tests : `tests/post-quantique-trousseau.test.js`. Documentation : `docs/cryptographie.md` ; reste reporté (`docs/a-documenter.md`).

## 0.98.0 — 12 décembre 2026

**Enveloppes post-quantiques hybrides, étape 1** (décision du porteur du 12 décembre 2026, lot PQ-4).
- Seul fichier tiers de Tessera : ML-KEM-1024 (`@noble/post-quantum` 0.7.1), version figée, `app/vendor/noble-ml-kem-1024.js`, reproductible par `scripts/bibliotheque-pq.sh`, empreinte vérifiée par les tests.
- Enveloppes hybrides ECDH P-256 + ML-KEM-1024 (`alg` : `ecdh-p256+ml-kem-1024`) : clé tirée des deux secrets ; paires ML-KEM par graine ; paquet emballé `ANC2` gardant la graine avec la partie privée.
- **Aucun changement pour les agents** : le trousseau n'emploie pas encore ces enveloppes (étape 2 : coffre, attestation, remise des clés, fonction soumise à l'avis du responsable de la sécurité informatique, livrée désactivée).
- Tests : `tests/enveloppes-hybrides.test.js`. Documentation : `docs/cryptographie.md` ; reste reporté (`docs/a-documenter.md`).

## 0.97.0 — 12 décembre 2026

**Préparation au chiffrement post-quantique** (demande du porteur du 12 décembre 2026, lots PQ-1, PQ-2 et PQ-7 de l'audit, après l'avis de l'ANSSI du 4 décembre 2026 sur l'IA et la cryptographie).
- **Identifiant d'algorithme** dans chaque enveloppe (`alg`) et chaque emballage (`kdf`) ; préfixe facultatif pour les parties publiques et les signatures. Les objets existants restent lisibles sans changement ; un algorithme inconnu ou d'un autre usage est refusé. Prépare l'ajout de P-384, puis de ML-KEM et ML-DSA en hybride, sans rechiffrer l'existant.
- **Inventaire cryptographique** : `docs/cryptographie.md` ; politique de signalement des failles : `SECURITY.md`.
- **Analyse automatique du code par CodeQL** sur chaque demande de fusion, sur `main` et chaque semaine (`.github/workflows/codeql.yml`).
- Tests : `tests/crypto-agilite.test.js`. Documentation reportée (`docs/a-documenter.md`).

## 0.96.1 — 12 décembre 2026

**Publication par demande de fusion, tests sur GitHub** (décisions du porteur du 12 décembre 2026).
- Parcours complet des écrans sur chaque demande de fusion (`ecrans.yml`, captures en artefact) ; tests unitaires à chaque envoi.
- Pour le moment, production depuis `main` : chaque modification arrive par une demande de fusion validée par le porteur (« Squash and merge ») ; fonctionnement à trois versions en sommeil (`PRODUCTION_DEPUIS_MAIN`).

## 0.96.0 — 12 décembre 2026

**Présentation de l'interface et barre des modules** (demande du porteur du 12 décembre 2026).
- Thèmes clair et sombre, en-tête, fenêtres, onglets, boutons et tableaux revus.
- Barre des modules en bas ou à gauche, au choix de l'agent, rétractable ou non ; menu « Modules » toujours présent (recherche, épinglage) ; favoris selon le rôle en option de l'établissement.

## 0.95.1 — 26 novembre 2026

**Documentation mise à jour** (demande du porteur du 26 novembre 2026) pour les versions 0.89.0 à 0.95.0 : architecture (§ 7 decies, hébergement, plan, décisions), fiche technique (mécanismes du 23 au 26 novembre, installation et adaptations locales), fiche projet, évolutions futures (fichiers joints et synchronisation des agendas réalisés), guide de l'utilisateur (Mes tâches, Mon agenda, synchronisation, Documents), fiches du délégué à la protection des données, du responsable de la sécurité informatique et du service informatique, éléments RGPD, sommaire du kit ; PDF régénérés ; `docs/a-documenter.md` vidé (détail dans `docs/historique-decisions.md`). Version passée en stable.

## 0.95.0 — 26 novembre 2026

**Installation de Tessera en un seul fichier** (demande du porteur du 26 novembre 2026).
- `mettre-a-jour-tessera.cmd` suffit : déposé seul dans le dossier du partage, il télécharge le script de mise à jour, le contrôle par son empreinte, puis installe ou met à jour Tessera après vérification et confirmation.
- Les outils du partage (script de mise à jour, contrôle quotidien, copie sur les postes, ce fichier) sont téléchargés et mis à jour avec Tessera, contrôlés par la liste `EMPREINTES-OUTILS.txt`, publiée et vérifiée avec chaque version.
- Guide d'installation, § 3 bis ; tests. Documentation reportée (`docs/a-documenter.md`).

## 0.94.0 — 26 novembre 2026

**Dossier des données fixé par le service informatique** (demande du porteur du 26 novembre 2026).
- `mettre-a-jour-tessera.cmd -Donnees '\\serveur\partage\…'` : la copie de Tessera du partage n'ouvre plus que ces données, sur tous les postes ; ni autre dossier, ni mode démonstration (le mode formation reste), ni déblocage dans Tessera. Repris à chaque mise à jour, contrôlé chaque jour ; `-SansDonnees` le retire. Chaque agent désigne le dossier une fois par poste (le navigateur n'ouvre pas un chemin de lui-même).
- **Travail hors ligne complet** inchangé : la copie locale des données s'ouvre toujours ; la copie de l'outil sur le poste et sa mise en cache par le navigateur acceptent désormais une page adaptée (dossier fixé, adresse de la messagerie) — correction : depuis 0.92.0, `-Zimbra` faisait refuser la copie de l'outil sur le poste.
- Guide d'installation, § 3 quater ; tests ; documentation reportée (`docs/a-documenter.md`).

## 0.93.1 — 24 novembre 2026

**Liste des codes CIM : import de la terminologie officielle au format RDF** (signalement du porteur du 24 novembre 2026).
- Le fichier de la CIM-10 diffusé par l'Agence du numérique en santé au format RDF (« terminologie-cim-10-….rdf ») est lu : codes des catégories, libellé français, version ; chapitres et blocs écartés. Taille maximale portée à 120 Mo (le fichier de 2026 dépasse 40 Mo).
- Codes avec « + » au milieu (X47.2+0) désormais distincts de leurs voisins (X47.20) : 247 codes n'étaient plus perdus comme doublons.
- Libellé d'un code de la feuille de staff : 300 caractères (libellés officiels longs).
- Tests (extrait fictif) ; vérifié dans le navigateur avec le fichier officiel, qui n'est pas ajouté au dépôt.

## 0.93.0 — 24 novembre 2026

**Synchronisation de l'agenda dans les deux sens, fréquence réglable** (demande du porteur du 24 novembre 2026).
- **Agenda personnel** dans Mon agenda : « + Rendez-vous » (journée entière possible, lieu, note), chiffré par la clé de liste de l'agent ; **rendez-vous partagés** avec un ou plusieurs collègues, chiffrés pour les seuls participants.
- **Dans les deux sens** avec l'agenda « Tessera — agenda » de la messagerie et le téléphone : un rendez-vous créé, modifié ou supprimé d'un côté l'est de l'autre ; un événement créé sur le téléphone dans cet agenda devient un rendez-vous personnel. Éléments du service : l'horaire modifié sur le téléphone revient dans Tessera si l'agent a le droit de le modifier ; le reste est remis comme dans Tessera.
- **Fréquence de la synchronisation** choisie par chaque agent : de toutes les minutes à toutes les heures (3 minutes par défaut), ou à la demande seulement.
- Démonstration : rendez-vous personnels et partagé. Tests : agenda dans les deux sens, rendez-vous ; parcours des écrans complété. Documentation reportée (`docs/a-documenter.md`).

## 0.92.0 — 24 novembre 2026

**Synchronisation de Mes tâches et de Mon agenda avec l'agenda de la messagerie (Zimbra…) et le téléphone (DAVx5)** (demande du porteur du 24 novembre 2026).
- *Mes tâches → Synchroniser avec la messagerie…* : chaque agent qui le choisit relie Tessera à l'agenda de sa messagerie (protocole CalDAV), avec son identifiant et son mot de passe.
- **Tâches personnelles et partagées** : liste « Tessera — tâches », dans les deux sens ; une tâche cochée, modifiée, ajoutée ou supprimée sur le téléphone revient dans Tessera (pour tous les participants d'une tâche partagée) ; modifiée des deux côtés : la plus récente l'emporte.
- **Mon agenda** : agenda « Tessera — agenda », copie en lecture seule, sans identité de patient ; l'agenda de la messagerie peut être affiché dans Mon agenda.
- **Mot de passe** gardé pendant la session, mémorisable chiffré par la clé de liste de l'agent (jamais au journal), redemandé dès que la messagerie le refuse.
- Synchronisation à l'ouverture de Tessera, puis toutes les 3 minutes, et à la demande. Fonction soumise à avis (« synchro-caldav » : délégué à la protection des données, responsable de la sécurité informatique, service informatique), **livrée désactivée**.
- **Script de mise à jour** : `-Zimbra 'https://…'` autorise ce seul serveur dans la copie de l'établissement (règle `connect-src`), reprise aux mises à jour suivantes, contrôlée chaque jour par `verifier-outil.ps1` ; `-SansZimbra` la retire. Guide d'installation, § 3 ter (réglage du serveur de messagerie).
- Démonstration avec un serveur simulé. Tests : `tests/caldav.test.js`, adaptation locale des scripts ; parcours des écrans complété. Documentation reportée (`docs/a-documenter.md`).

## 0.91.0 — 24 novembre 2026

**« Lier à… » : créer ou ajouter à ; titre, date et heure repris du texte** (demande du porteur du 24 novembre 2026).
- Deux rubriques, **Tâches** et **Agenda**, chacune avec **« Créer »** et **« Ajouter à »** (tâche : la mienne, personnelle ou partagée, de l'équipe ou du service ; événement nouveau ou existant).
- **Création d'une tâche** : le titre reprend le texte sélectionné (modifiable). **Création d'un événement** : la date et l'heure trouvées dans le texte sont reprises (« le 3 décembre à 14h30 », « 12/01/2027 de 9h à 17h », « demain à 15 h »…), et le reste du texte devient le titre ; la date lue est annoncée avant de créer. Tableur : le texte des cases sélectionnées.
- Correction : choisir le type d'un nouvel événement depuis un document ne ferme plus le document.
- Tests : `tests/dates-texte.test.js` ; parcours des écrans mis à jour. Documentation reportée (`docs/a-documenter.md`).

## 0.90.0 — 23 novembre 2026

**Passages, cases et pages d'un document liés aux tâches et à l'agenda ; tâches partagées** (demande du porteur du 23 novembre 2026).
- **« Lier à… »** dans un document : le passage sélectionné (texte), les cases sélectionnées (tableur), une page (fichier joint PDF) ou le document entier est lié à une **nouvelle tâche** (personnelle ou partagée), une **tâche existante**, une **tâche de l'équipe ou du service** (nouvelle ou existante) ou un **événement de l'agenda** (nouveau ou existant). Le passage reçoit un repère, surligné dans le document, qui suit le texte modifié autour ; la tâche ou l'événement ne garde qu'un lien et un libellé court, jamais le texte.
- **Liens** du document : passages repérés et tâches ou événements liés (ceux que l'agent peut voir) ; Alt + clic sur un passage surligné ; ouverture d'une tâche ou d'un événement depuis la liste, et du document sur le passage (surligné) depuis la tâche ou l'événement.
- **Mes tâches** : plusieurs éléments liés par tâche ; **tâches partagées** avec une ou plusieurs personnes, chiffrées pour les seuls participants, modifiées et cochées faites pour tous, quittées par chacun.
- **Agenda** : éléments liés des événements et des tâches de l'équipe et du service (fenêtres de modification ; bouton 🔗 sur les tâches du jour).
- Démonstration : compte rendu de réunion lié à une tâche, une tâche de l'équipe et un événement. Tests : repères, tâches partagées, liens ; parcours des écrans complété. Documentation reportée (`docs/a-documenter.md`).

## 0.89.0 — 23 novembre 2026

**Documents : fichiers joints, import, étiquetage, rattachement et export en lots** (demande du porteur du 23 novembre 2026).
- **Importer des fichiers…** (liste des documents, fiche d'un agent, d'un patient ou d'une salle) : plusieurs fichiers à la fois ; Word, Excel et CSV convertis en documents modifiables (case à cocher) ; PDF, images et autres fichiers gardés tels quels (**fichiers joints**) ; sort de chaque fichier affiché avant l'import (type non accepté, trop volumineux…) ; rattachement commun à un agent, un patient ou une salle **sans aucun partage** ; étiquettes et dossier personnels ; documents privés jusqu'à leur partage. Un seul fichier Word, Excel ou CSV garde l'import détaillé.
- **Fichiers joints** : chiffrés par la clé propre du document puis rangés avec les pièces du module (hors saisies), empreinte SHA-256 vérifiée à chaque lecture ; fenêtre du fichier (titre, rattachements, Afficher pour les images et PDF, Télécharger selon le droit d'export, tracé au journal, Partager, Classer, Corbeille). Fonction soumise à avis (« documents-fichiers » : délégué à la protection des données, responsable de la sécurité informatique), **livrée désactivée** ; taille maximale (20 Mo par défaut) et types acceptés réglés dans *Administration → Documents*.
- **Sélection dans les listes** : cases à cocher et barre « N document(s) sélectionné(s) » : **Exporter…** (archive ZIP, format choisi à chaque export : Word et Excel, ou PDF ; fichiers joints tels quels ; chaque export inscrit au journal), **Étiqueter…**, **Rattacher…**.
- Démonstration : attestation PDF rattachée à un agent, plan en image partagé avec le service. Tests : `tests/documents.test.js` ; parcours des écrans complété. Documentation reportée (`docs/a-documenter.md`).

## 0.88.4 — 23 novembre 2026

**`docs/evolutions-futures.md` nettoyé** (demande du porteur du 23 novembre 2026) : retrait de tout ce qui est déjà réalisé. Lots A, B et I retirés entièrement ; parties faites retirées des lots C, D, E, F, G, H, K, N, O et P (formalités d'admission et de sortie, faites en 0.63.0, comprises) ; état au 23 novembre 2026 et tableau des lots réduits à ce qui reste à faire. Aucun changement de l'application.

## 0.88.3 — 23 novembre 2026

**Flux de publication : actions GitHub à jour** (avertissement « Node.js 20 is deprecated » signalé par le porteur le 23 novembre 2026). Aucun changement de l'application.
- Actions épinglées par empreinte de commit, passées sur leurs versions pour Node.js 24 : `actions/checkout` 7.0.1, `actions/setup-node` 7.1.0, `actions/configure-pages` 6.0.0, `actions/upload-pages-artifact` 5.0.0 (avec `include-hidden-files` pour garder `.nojekyll`), `actions/deploy-pages` 5.0.1.
- Tests du flux exécutés avec Node.js 22 (Node.js 20 n'est plus maintenu) ; cache automatique de `setup-node` désactivé (`package-manager-cache: false`, aucun paquet à mettre en cache, recommandé pour un flux qui publie).

## 0.88.2 — 23 novembre 2026

**Mise à jour de l'application sur le partage en un double-clic** (demande du porteur du 23 novembre 2026). Aucun changement de l'application.
- **`kit/outils/mettre-a-jour-tessera.cmd`**, à placer avec `mettre-a-jour-outil.ps1` à côté du dossier `app` : vérification de la nouvelle version sans rien remplacer, question *Installer cette version maintenant [O,N]*, installation et compte rendu ; paramètres facultatifs transmis au script (archive, canal, proxy).
- Sans `-Destination` (ou `-Dossier`), `mettre-a-jour-outil.ps1` et `verifier-outil.ps1` visent le dossier `app` situé à côté d'eux ; première installation confirmée (« O ») quand ce dossier n'existe pas encore.
- Guide d'installation § 3 bis, fiche du service informatique ; `.gitattributes` (fins de ligne CRLF des `.cmd`) ; tests.

## 0.88.1 — 23 novembre 2026

**Application hébergée sur le partage réseau : code protégé et mises à jour contrôlées** (demande du porteur du 23 novembre 2026). Aucun changement de l'application.
- **`kit/outils/mettre-a-jour-outil.ps1`** : installation et mise à jour du dossier `app` depuis le site publié (`-Canal stable` ou `beta`), une archive ZIP (`-Archive`) ou un dossier (`-Source`) ; chaque fichier contrôlé par son empreinte SHA-256, fichier en trop refusé, empreinte attendue de la liste facultative (`-EmpreinteAttendue`), version plus ancienne refusée (sauf `-Forcer`), copie contrôlée une seconde fois puis échange instantané des dossiers, droits NTFS repris, version précédente gardée (`app.ancien`, retour par `-Revenir`), essai sans remplacement (`-Simulation`), copie de référence des empreintes et journal des mises à jour. Au moindre écart, la version en place reste utilisée.
- **`kit/outils/verifier-outil.ps1`** : contrôle quotidien hors de l'application (tâche planifiée) par rapport à la copie de référence : fichier absent, modifié ou en trop, liste d'empreintes remplacée ; journal et, au choix, journal *Application* de Windows (événements 1000, 1001, 1002).
- **Documentation de la version 0.88.0** (audits : import d'un tableau mensuel, évolution sur l'année) : architecture (§ 7 nonies, tableau des modules, état du plan), fiche projet, guide de l'utilisateur, `CLAUDE.md` (points à valider), historique des décisions ; `docs/a-documenter.md` vidé.
- Guide d'installation, nouveau § 3 bis (deux dossiers séparés, droits NTFS, compte dédié aux mises à jour, contrôle quotidien, audit des écritures, limites) ; fiches du service informatique et du responsable de la sécurité informatique ; fiche technique (modes d'hébergement). Tests : `tests/outils-partage.test.js` ; scripts essayés sous PowerShell 7 (installation, déjà à jour, réparation, version plus récente, refus d'une version plus ancienne, retour arrière, source falsifiée, falsification du code et de la liste).

## 0.88.0 — 17 novembre 2026

**Audits internes : import d'un tableau d'audit mensuel et évolution sur l'année** (demande du porteur du 17 novembre 2026) :
- **Import** (onglet « Audits », bouton *Importer un tableau d'audit…*, cadre et administrateur) d'un classeur Excel tenu par le service : feuille de synthèse avec les mois en première colonne (« Janvier % », « Octobre n-1 % »…) et un critère par colonne. Le bloc de mois le plus rempli et sa ligne de critères sont repérés ; chaque colonne est lue comme proportion (fraction, pourcentage, « 3/5 »), conforme / non conforme (« OK » / « KO »), nombre (indicateur), commentaire ou ignorée, au choix. Grille existante (critères rapprochés par leur libellé) ou créée d'après les colonnes. Un audit par mois rempli, daté du 1er du mois ; cases vides ou en erreur (#DIV/0!) non évaluées ; mois à venir et mois déjà importés écartés ; « Vérifier avant d'importer ». Le fichier est lu sur le poste, jamais copié ; seul son nom est gardé avec l'audit.
- **Critères en proportion et indicateurs** : réponse attendue réglable par critère (conforme ou non ; X conformes sur N vérifiés ; nombre, hors du taux) ; saisie « X sur N » dans la fenêtre d'audit. Taux d'un audit : moyenne des critères évalués (identique au calcul précédent pour des réponses conforme / non conforme).
- **Résultats → Évolution sur l'année** (affichage par défaut) : graphique de la conformité globale mois par mois, un graphique par critère et par indicateur, barres colorées (vert 90 % et plus, orange de 70 à 89 %, rouge en dessous) avec leur valeur ; détail de l'année ; impression et **export en PDF** au papier de l'établissement. « Tableaux par période » garde l'affichage précédent.
- Saisie `AUDIT` : éléments `mode` (`reponse`, `ratio` avec `conformes`, `evalues` ou `pourcentage`, `indicateur` avec `valeur`), `origine: 'import'` et `fichier`. Tableur : option d'échelle fixe et valeurs au-dessus des barres des graphiques.
- Démonstration : « Audit flash mensuel (fictif) » importé, de janvier de l'an dernier au mois en cours.

## 0.87.1 — 17 novembre 2026 (version stable)

Documentation des versions 0.86.0 et 0.87.0 : architecture (§ 7 nonies, tableau des modules, plan, décisions), fiche projet, fiche technique (modules désactivés par défaut, audit de la tenue du dossier), kit (traitements 15 et 19 du registre, guide de l'utilisateur, fiches du délégué à la protection des données et de la direction des soins), `CLAUDE.md`, historique des décisions ; PDF régénérés. Aucun changement de l'application.

## 0.87.0 — 17 novembre 2026

**Audits internes** (lot P, demande du porteur du 17 novembre 2026), nouveau module, désactivé par défaut et activé service par service :
- **Grilles** réglées par l'établissement (communes à tous les services) et par le cadre pour ses services : critères rangés par rubrique, aide facultative, référence demandée à chaque audit (numéro de la mesure au registre, du séjour). Grilles proposées, à adapter : **circuit du médicament**, **tenue du dossier du patient**, **isolement et contention**.
- **Tenue du dossier** : fonction soumise à avis (délégué à la protection des données, direction des soins et commission médicale), **livrée désactivée** (onglet « Validations ») ; la référence du séjour, jamais le nom du patient.
- **Un audit = une grille remplie une fois** (décision du porteur) : chaque critère conforme, non conforme ou non concerné, avec un commentaire ; taux de conformité = conformes / (conformes + non conformes).
- **Auditeurs** : le cadre et les agents qu'il désigne (décision du porteur) ; contrôle à l'enregistrement.
- **Onglets** : « Audits » (grilles, dernier résultat, derniers audits), « Résultats » (conformité globale, par mois, trimestre ou année, par critère du moins au plus conforme ; impression, export), « Registre » (détail, impression, annulation motivée).
- **Écarts** : ajoutés sur demande à « Mes tâches » (l'audit est l'élément rattaché) ; plans d'action plus tard (décision du porteur). Aujourd'hui : audits des 7 derniers jours avec des écarts, pour le cadre.
- Saisies `AUDIT`, `AUDIT_ANNULE` ; réglage `audits` (`'*'` et services : `grilles`, `auditeurs`) ; fonction soumise à avis `audit-dossier`.
- Démonstration : audits fictifs des six derniers mois (Unités 1 et 2), un audit annulé.
- Filtres des registres (contrôles, audits) sur une ligne.

## 0.86.0 — 17 novembre 2026

**Contrôles périodiques** (lot K, demande du porteur du 17 novembre 2026), dans le module Contrôles :
- **Réglage par service** (Administration → Contrôles, et le cadre pour ses services) : contrôles ajoutés depuis un modèle — **chariot d'urgence** (chaque lundi et après chaque utilisation, à deux agents), **réfrigérateur à médicaments** (chaque jour, températures entre 2 et 8 °C), **sac d'urgence** (le 1er du mois et après utilisation) — ou vides ; rythme (à chaque poste, chaque jour, chaque semaine, chaque mois), contrôle après utilisation (délai en heures), second agent, alerte avant péremption (30 jours par défaut) ; points de quatre types : conforme ou non, valeur relevée avec seuils, date de péremption, texte court (numéro de scellé). Modèles à adapter à la procédure de l'établissement.
- **Onglet « Contrôles périodiques »** : contrôles à faire maintenant, en retard, péremptions relevées au dernier contrôle, contrôles réglés (dernier et prochain), bouton « Signaler une utilisation ».
- **Saisie** : une valeur hors des seuils ou une date dépassée est un écart (commentaire obligatoire, signalé au cadre, demande de travaux proposée), sans relevé de contrôle imposé (décision du porteur) ; péremption proche rappelée à l'avance.
- **Aujourd'hui** : contrôles à faire pour l'équipe ; retards, écarts et péremptions pour le cadre. **Agenda** : échéances du jour (à chaque poste : une ligne par jour avec le décompte), lues à la volée.
- **Registre** : relevés (valeurs, dates, scellé) affichés, imprimables et exportés.
- Saisies : `CONTROLE` (modèle `periodique`, avec `def`, `utilisation`, relevés typés), nouvelle saisie `CONTROLE_UTILISATION` ; réglage `controles[service].periodiques`.
- Démonstration : trois contrôles pour l'Unité 1 (fictifs) — relevé du réfrigérateur hors des seuils hier, relevé du jour à faire, chariot contrôlé avec une péremption proche et une utilisation à contrôler.

## 0.85.1 — 16 novembre 2026 (version stable)

Documentation, sans changement de l'application (demande du porteur du 16 novembre 2026) :
- **Évolutions futures** (§ R) : suites du test de charge — chargement par année, vérification des signatures gardée sur le poste (avis du responsable de la sécurité informatique), quotas des documents et des pièces jointes, espacement des versions des gros documents, garde-fou anti-emballement, tableau de la place occupée, lecture complète du partage, regroupement des mois clos.
- **Présentation synthétique des fonctionnalités** de Tessera (12 diapositives).
- Fiche projet et architecture : version stable 0.85.1.

## 0.85.0 — 16 novembre 2026

Les trois limites du test de charge (demande du porteur du 16 novembre 2026), sans changement des résultats :
- **Connexion** : fichiers d'un mois lus par lots de 32 en parallèle ; signatures vérifiées par lots de 64 en parallèle (calcul deux fois plus court).
- **Recalcul** : index des saisies, journal, annulations et maillons manquants calculés une fois pour tous les modules (au lieu d'une copie par module) ; tri plus rapide ; comparaison du journal et copie des fiches patient faites une fois par recalcul ; recalcul complet de garantie une fois par heure au lieu de chaque lecture complète (toutes les 10 minutes). 3 services sur 3 ans : 8,2 → 2,4 s ; après une saisie : 110 → 70 ms.
- **Mémoire** : anciennes versions des documents (au-delà des 3 dernières, versions validées gardées) relues sur le partage à la demande, signature vérifiée (`Session.relireSaisie`, `Dossier.lireEvenementNom`). 3 services sur 3 ans : 1,8 → 0,5 Go.
- Test de charge : contenus réalistes (mémoire), vérification par lots, recalcul de garantie mesuré ; rapport `docs/test-de-charge.md` complété (§ 3 bis).

## 0.84.1 — 16 novembre 2026

Test de charge (demande du porteur du 16 novembre 2026) : `docs/test-de-charge.md`, script `scripts/charge.cjs` étendu à tous les modules (plusieurs services, plusieurs années, chiffrement et signature réels, place occupée par blocs de 4 Ko, écriture réelle facultative).
- **Registre** : traces de surveillance rangées par service et par jour ; le registre d'un service passe de 424 à 8 ms (un an d'activité), et ne ralentit plus avec le nombre de services.
- **Alerte au cadre des numéros décalés** : résultat gardé tant que les données ne changent pas ; aucune recherche si aucune mesure n'a été saisie dans les 7 derniers jours.
- Fiche technique : volumétrie mise à jour (300 Mo et 53 000 fichiers par service et par an).

## 0.84.0 — 16 novembre 2026

Calcul pour le juge et registre (décisions du porteur du 16 novembre 2026, après vérification des textes et de la jurisprudence).
- **Suite de mesures séparées de moins de 48 h** : mesure unique pour le juge (art. L. 3222-5-1, II, et R. 3211-31, I, 2°, CSP ; circulaire de la Justice du 23 mars 2022). Durées additionnées sans limite de 15 jours (l'échéance la plus proche l'emporte avec le cumul des 15 jours), cycle du juge poursuivi d'une mesure à l'autre (maintien, envois et décisions des mesures précédentes repris), décompte montrant toute la suite. Type par type ; remise à zéro après une mainlevée du juge. Le registre légal n'est pas concerné.
- **Numéros du registre décalés par une saisie tardive** : alerte postérieure au cadre seulement (cadre, cadre supérieur, administrateur), dans *Aujourd'hui* pendant 7 jours et sous le registre, avec les numéros changés ; mesures importées exclues.
- Démonstration : isolement repris moins de 48 h après le précédent (BRAVO), contention saisie après coup (ECHO).
- Documentation : document 20 du kit (§ 2 à 4 et 6, logigramme 1) et son PDF, consignes Isocont (§ 4 et 6), guide du module.

## 0.83.0 — 16 novembre 2026

Registre d'isolement et de contention (demande du porteur du 16 novembre 2026 : « le registre ne prend légalement pas en compte la différence entre un arrêt et une pause »).
- **Une pause est un arrêt au sens du registre** : l'entrée s'arrête au début de la pause, la reprise ouvre une nouvelle entrée. Pause de la contention seule, l'isolement continuant : entrée A pendant la pause (exemple : isolement + contention de 10 h à 18 h, contention arrêtée de 12 h à 13 h → C1 10 h – 12 h, A2 12 h – 13 h, C3 13 h – 18 h). Pause commune ou de l'isolement : aucune entrée pendant la pause. Statistiques, fiche patient, séquences et registre pour communication suivent.
- **Numérotation dans l'ordre d'apparition** (ordre des débuts), attribuée dès le début de l'entrée (une entrée en cours a son numéro) ; une saisie tardive d'une mesure plus ancienne décale les numéros suivants, ce que rappelle la note sous le registre.
- **Réglage des pauses** : la déduction ne vaut plus que pour les délais du juge (cumul, échéances, décompte). La portée « partout » et le choix « pause de la contention seule au registre » sont retirés ; un ancien réglage « partout » est lu comme « délais du juge ». La colonne facultative « Levée temporaire » signale les entrées arrêtées par une pause ou ouvertes par une reprise.
- Documentation : document 20 du kit (règles, exemple, logigrammes 3 à 5) et son PDF, consignes Isocont (§ 5 et 6), guide du module.

## 0.82.1 — 16 novembre 2026

Documentation, sans changement de l'application : nouveau document du kit **« Isolement et contention — calcul des durées, échéances du juge et inscription au registre »** (`kit/20`, avec PDF) : cumul sur 15 jours, échéances du premier cycle et des suivants (délai de sept jours), pauses selon le réglage de l'établissement, catégories et règles d'inscription au registre, exemple complet (isolement, contention avec pause et reprise, arrêt, pause et reprise de l'isolement, seconde contention) calculé par l'outil ; cinq logigrammes (`kit/images/calculs/`, produits par `scripts/logigrammes-calculs.py`).

## 0.82.0 — 16 novembre 2026

Demande du porteur du 16 novembre 2026 : liste des codes CIM dans Tessera.
- **Import par l'établissement** (*Administration → Données cliniques → Liste des codes CIM*, administrateur) : fichier officiel de la nomenclature de l'ATIH, terminologie au format JSON du serveur de l'Agence du numérique en santé, ou tableau code ; libellé ; aperçu (nombre de codes, lignes écartées, doublons), version et origine, mise en service, remplacement, retrait ; chiffré par la clé du module, tracé au journal. Tessera ne fournit pas la liste, soumise à la licence de son éditeur (droits de l'Organisation mondiale de la santé) ; la démonstration contient un extrait fictif.
- **Feuille de staff** : codes et libellés proposés au fil de la saisie (début du code ou mots du libellé, sans accents), libellé rempli d'office, code absent de la liste signalé, codes imprécis ou de catégorie rappelés ; saisie libre conservée ; les codes séparés depuis un seul champ reçoivent aussi leur libellé.

## 0.81.1 — 16 novembre 2026 (version stable)

Documentation mise à jour pour les versions 0.78 à 0.81, sans changement de l'application : architecture (§ 7 septies et octies, décisions), fiche technique (graphiques en PDF, fenêtres de l'outil), fiche projet, guides du kit (menu « Plus ▾ », messages repliés, confirmations, onglets de l'administration par thème, plusieurs codes CIM, graphiques en PDF), fiche pour les représentants du personnel (ergonomie faite), convention de code (CLAUDE.md § 5) ; PDF régénérés.

## 0.81.0 — 16 novembre 2026

Ergonomie et lisibilité (constats E2, E4 et E5 de l'audit du 15 novembre 2026).
- **Administration** : onglets rangés par thème (Général, Patients et soins, Organisation, Équipe), tous visibles sur quelques rangées, sans défilement.
- **Contrastes** : plus aucun texte sous le seuil des règles d'accessibilité (4,5 : 1, ou 3 : 1 pour un grand texte) sur les écrans parcourus, en thème clair et sombre (73 cas relevés avant). Orange et vert des badges plus foncés en thème clair ; pastilles et rubriques choisies lisibles en thème sombre ; textes colorés des données mêlés à l'encre du thème ; textes estompés (permissions en attente, événements annulés, patients ailleurs, réglages des colonnes, congés refusés ou tardifs) lisibles sans transparence ; encre noire ou blanche calculée sur les couleurs choisies par l'établissement (statuts des congés, périodes, étapes des processus de l'agenda).
- **Taille des textes** : 12 px au moins partout (badges, petites mentions, barre des modules, tableau des congés, véhicules, présences), sauf la mise en page imprimable du tableau de transmissions, à la taille réglée par l'établissement.
- **Noms lus par les outils d'accessibilité** : les éléments de l'agenda commencent par le texte affiché (heure et titre), puis leur type.

## 0.80.0 — 16 novembre 2026

Ergonomie (constat E3 de l'audit du 15 novembre 2026) : plus aucune fenêtre du navigateur.
- **Confirmations** (114) : fenêtre de l'outil, boutons « Annuler » et « Confirmer », bouton rouge pour une suppression, un arrêt, un retrait ou un refus ; Échap répond « Annuler ».
- **Questions à réponse libre** (35, motifs de refus, précisions…) : fenêtre de l'outil avec un champ, validé par Entrée.
- **Messages d’information et d’erreur** (125) : bandeau non bloquant en bas à droite, fermé par l'agent ou après 12 secondes ; affiché au-dessus de la fenêtre ouverte, au lieu de rester caché derrière.
- Même apparence que le reste de l'outil, thème clair ou sombre respecté, texte sur plusieurs lignes lisible.

## 0.79.0 — 16 novembre 2026

Ergonomie (constat E1 de l'audit du 15 novembre 2026) : plus de place pour les tableaux sur un écran de 1 366 × 768.
- **En-tête sur une seule rangée** : Rechercher, Signaler et Verrouiller restent visibles ; Mot de passe, Exports, Affichage, thème clair ou sombre et À propos passent dans le menu « Plus ▾ » (fermé par Échap, un clic ailleurs ou le choix d'une action). Listes de l'en-tête moins larges ; le bouton « Aa » s'appelle désormais « Affichage ».
- **Titre de la fenêtre et onglets sur la même rangée** (rangées séparées sur un écran étroit).
- **Messages pour l'agent** (remplacement, retour d'absence, groupes, médecins et psychologues à confirmer) : en entier dans « Aujourd'hui », repliés sur une ligne dans les autres fenêtres (« 3 messages pour vous — Vous remplacez … »), dépliables pour la session.
- Résultat : le contenu du tableau de bord d'Isolement et contention commence à 212 px du haut de l'écran au lieu de 479 px.

## 0.78.0 — 16 novembre 2026

Demandes du porteur du 16 novembre 2026.
- **Plusieurs codes CIM dans un seul champ** (feuille de staff des données cliniques) : « Saisir plusieurs codes à la fois », puis « Séparer en codes » ; chaque code (F20, F20.0, F200, F10.24, U07.1…) ouvre une ligne, le texte qui le suit devient son libellé ; séparateurs : point-virgule, virgule, retour à la ligne ; codes déjà présents non dupliqués (libellé complété s'il manquait) ; un code au milieu d'un libellé (« carence en vitamine B12 ») n'est pas séparé. Vérification par l'agent, puis enregistrement.
- **Graphiques en PDF** : bouton « Exporter en PDF » sur le graphique des statistiques d'Isolement et contention, sur les deux graphiques de l'année d'un patient (document confidentiel) et sur chaque graphique du tableur ; graphique redessiné en vecteurs au papier de l'établissement, avec sa légende, couleurs du thème clair même en thème sombre, noir et blanc respecté ; fichier rangé dans le dossier des exports (catégorie « Graphiques »). Le PDF des statistiques contient désormais le graphique mensuel.
- Frise de l'année d'un patient : légende des couleurs (isolement seul, contention).

## 0.77.2 — 16 novembre 2026

Test de l'attestation rendu stable : il pouvait échouer par hasard quand les lettres « IDE » apparaissaient dans le texte chiffré (base64). Sans changement de l'application.

## 0.77.1 — 16 novembre 2026

Documentation mise à jour (versions 0.71 à 0.77), sans changement de l'application.
- **Documents de référence** : architecture (remises de clés, signature des saisies, droits contrôlés à la lecture, connexion, corrections de l'audit), fiche technique (mécanismes existants, modèle de menace, limites, recette), fiche projet, règles du module Isolement et contention (délai de sept jours, désignation du juge).
- **Kit** : guides mis à jour (juge, connexion et second facteur, clés à remettre, signature des saisies, exports, horloge, délai de sept jours, procédures de secours) ; **fiches pour chaque décideur** (documents 13 à 19 : délégué à la protection des données, responsable de la sécurité informatique, service informatique, ressources humaines, direction des soins et commission médicale, direction juridique, représentants du personnel), avec la comparaison aux fichiers Word et Excel des partages et l'apport de la traçabilité des tâches à la qualité des soins.
- Notes de travail reprises dans `docs/historique-decisions.md`.

## 0.77.0 — 16 novembre 2026

Points de l'audit réglés avant les données réelles (décision du porteur du 16 novembre 2026).
- **Exports** : purgés après 31 jours par défaut (réglable) ; avertissement sur les fichiers en clair et les droits du dossier à réserver.
- **Fichiers CSV** : une cellule qui serait lue comme une formule par le tableur (commençant par =, +, -, @) est neutralisée ; la liste des comptes créés ne contient plus les mots de passe provisoires, qui ne figurent que sur les fiches imprimées.
- **Désignation du juge** : « juge » remplace l'ancien sigle dans les écrans, les CSV et les PDF (magistrat du siège du tribunal judiciaire depuis le 1er septembre 2024) ; réglable, sigle conservé au choix.
- **Horloge du poste** : un écart de plus de 5 minutes avec le serveur du partage est signalé et tracé.
- **Robustesse** : identifiants réservés écartés du journal, décompression des classeurs importés plafonnée.
- Tests : `tests/avant-donnees-reelles.test.js`, `tests/horloge.test.js`.

## 0.76.0 — 16 novembre 2026

- **Délai de sept jours depuis la décision du juge** (constat J2 de l'audit, décision du porteur du 16 novembre 2026). Pour un isolement, après deux décisions de maintien, les échéances sont désormais comptées aussi depuis la précédente décision du juge (168 heures, saisine 24 heures avant, article L. 3222-5-1, II, du code de la santé publique), et l'échéance la plus proche est retenue. Réglage par établissement dans *Cas particuliers* (méthode recommandée par défaut ; méthode du classeur V1.3 au choix), avec une note explicative. Si la décision n'est pas saisie, un avertissement s'affiche. La contention n'est pas concernée.
- **Message type au greffe du tribunal** (*Cas particuliers*) pour faire valider le calcul ; Tessera n'envoie rien.
- Tests : `tests/sept-jours.test.js`.

## 0.75.0 — 15 novembre 2026

- **Mots de passe renforcés** (constat S3 de l'audit, décision du porteur du 15 novembre 2026 : appliqué d'office). Tout nouveau mot de passe suit la recommandation de la CNIL : 12 caractères mêlant majuscules, minuscules, chiffres et caractères spéciaux, ou 14 caractères avec trois de ces familles, ou une phrase d'au moins 7 mots. Les mots de passe courants ou devinables (nom, identifiant, suites du clavier…) sont refusés. L'administrateur peut revenir à la règle simple (12 caractères). Les mots de passe actuels restent valables jusqu'à leur changement.
- **Second facteur, livré désactivé** : l'administrateur peut exiger, rôle par rôle, la connexion par le mot de passe **et** une clé de sécurité (*Sécurité et clés → Connexion*). L'agent concerné associe sa clé à sa prochaine connexion ; ensuite le mot de passe seul n'ouvre plus rien, même sur une copie du coffre. Clé perdue : l'administrateur réinitialise le mot de passe.
- **Code de la clé de sécurité exigible** (désactivé par défaut).
- Tests : `tests/mots-de-passe.test.js`, `tests/second-facteur.test.js`.

## 0.74.0 — 15 novembre 2026

- **Droits contrôlés à la lecture pour toutes les saisies** (suite du constat S1, demande du porteur du 15 novembre 2026). Une annulation, un lot ou une saisie d'un module signés par un agent dont le rôle ne le permettait pas, écrits sans passer par l'écran, ne sont appliqués sur aucun poste (une annulation hors droit n'annule rien) ; ils sont listés dans le panneau « Signature des saisies ». Les droits sont ceux du compte et des réglages à la date de la saisie. Par prudence, ce qui ne peut pas être rejoué à la lecture reste accepté (permissions qui dépendent de l'état du module à l'époque, données ajoutées, traces des comptes).
- **Publication sécurisée** (constat S2) : rien n'est publié si les tests échouent ; une version stable ou bêta doit porter une signature vérifiée et attend l'approbation du porteur quand elle change ; actions désignées par l'empreinte de leur commit ; tests lancés sur chaque branche.
- Tests : `tests/droits-lecture.test.js` complété.

## 0.73.0 — 15 novembre 2026

- **Contrôle des droits de l'auteur à la lecture** (suite du constat S1 de l'audit, accord du porteur du 15 novembre 2026). Un réglage signé par un agent qui n'avait pas le droit de l'écrire, sans passer par l'écran, n'est appliqué sur aucun poste (pas même le sien) ; il est listé dans le panneau « Signature des saisies ». Les droits sont ceux du compte à la date du réglage : un réglage permis reste en vigueur quand son auteur change de rôle ou quitte l'établissement.
- Tests : `tests/droits-lecture.test.js`.

## 0.72.0 — 15 novembre 2026

- **Signature des saisies** (correction de fond du constat S1 de l'audit du 15 novembre 2026, demande du porteur du même jour). Chaque saisie est signée par la clé de son auteur, tirée de sa clé personnelle et attestée par l'administrateur dans le coffre. Sur tous les postes, une saisie non signée, altérée, ou écrite au nom d'un autre agent sans passer par l'écran est **écartée** à la lecture (masquée, jamais supprimée) et signalée à l'administrateur (rappel en haut de l'écran, panneau « Signature des saisies » dans *Sécurité et clés*). Un dossier créé à partir de cette version exige la signature dès le départ ; pour un dossier plus ancien, l'administrateur décide d'exiger la signature quand chaque compte a une clé attestée (choix inscrit dans le coffre, définitif).
- **Refus d'une remise de clés ou d'une demande de compte** : boutons « Refuser » dans « Clés à remettre », avec un motif facultatif montré au cadre. Un prêt de droits refusé est annulé et marqué « refusé par l'administrateur » ; les autres remises refusées ne sont plus proposées jusqu'à la levée du refus.
- **Cadre et agents prévenus** : prêts de droits et rôles par service montrent les clés en attente de la confirmation de l'administrateur, ou le refus (date, motif) ; bandeau « Prêt refusé » pour l'agent absent, le remplaçant et l'auteur du prêt.
- Tests : `tests/signatures-saisies.test.js`, `tests/remises-cles.test.js` complété.

## 0.71.0 — 15 novembre 2026

- **Remises de clés confirmées par l'administrateur** (correctif de sécurité, constat S1 de l'audit du 15 novembre 2026, accord du porteur le même jour). Le journal du socle est chiffré par la clé de plateforme, que tout agent détient : un réglage qui ouvre un droit (prêt de droits, rôle selon le service, activation d'un module…) pouvait y être écrit par un agent qui n'en avait pas le pouvoir, au nom d'un autre, et l'administrateur remettait alors les clés d'office à sa connexion. Désormais, une clé qu'un compte ne détient pas encore n'est remise d'office que si elle découle d'un **acte de l'administrateur dans sa session** (compte créé ou modifié, réglage enregistré par lui) ; les autres attendent sa confirmation dans *Administration → Réglages généraux → Comptes → « Clés à remettre »* (agent, clés, origine : rôles du compte, prêt de droits, rôle selon le service), avec un rappel en haut de l'écran. Les **comptes d'intervenants demandés par le cadre** ne sont plus créés d'office : ils attendent la même confirmation. Chaque confirmation est inscrite au journal. Les administrateurs et la clé de plateforme ne sont pas concernés ; les retraits de clés restent automatiques. « Tout renouveler » rend à chacun les clés qu'il détenait.
- **Limite qui demeure** : l'auteur d'une saisie n'est toujours pas prouvé (signature des saisies : à venir). Un réglage forgé peut encore changer l'affichage des rôles d'un agent dans les modules dont il détient déjà la clé ; il ne lui donne plus aucune clé nouvelle.
- Tests : `tests/remises-cles.test.js` (prêt forgé, rôle par service forgé, acte de l'administrateur, compte d'intervenant, changement de mot de passe avec une clé en attente).

## 0.70.1 — 15 novembre 2026

- **Publication de la version stable sans étiquette** (demande du porteur du 15 novembre 2026) : le flux GitHub Pages retient aussi les branches `stable` et `beta`, poussées par Claude sur demande du porteur (la session ne peut pas envoyer d'étiquette) ; la plus récente de la branche et de la dernière étiquette l'emporte ; une branche qui ne pointe pas sur un commit de `main` est ignorée ; le fichier `versions-publiees.txt` indique les numéros de version. Première publication par ce moyen : 0.70.0.

## 0.70.0 — 15 novembre 2026 (version stable)

Version stable rassemblant les développements 0.48 à 0.69 (plan d'action en cinq phases) et mise à jour de la documentation (demande du porteur du 15 novembre 2026).

- Documentation : architecture, fiches projet et technique, `CLAUDE.md`, kit (guide utilisateur, éléments RGPD, README) et évolutions futures mis à jour ; détail des décisions des versions 0.21 à 0.69 gardé dans `docs/historique-decisions.md` ; journal des modifications complété ; PDF régénérés.
- Publication : étiquette signée `v0.70.0` (version publiée à la racine du site ; précédente version stable : 0.47.0).

## 0.69.0 — 15 novembre 2026

- **Module Données cliniques** (phase 5) : feuille de staff clinique des patients hospitalisés (codes CIM en saisie libre, motif d'hospitalisation, projet thérapeutique, dépendance par les 6 variables AVQ du RIM-P cotées de 1 à 4, score de 6 à 24), fenêtre du séjour avec **rappel des codes CIM et de la dépendance du séjour précédent**, notes cliniques rattachées au séjour (retirées, jamais effacées) ; IDE, cadre et médecins par défaut, selon les réglages de l'établissement ; reprises dans l'export du droit d'accès ; fonction « dossier-clinique » soumise à avis, livrée désactivée.

## 0.68.0 — 15 novembre 2026

- **Accès réglable aux données cliniques** : rôles limités aux patients présents (valeurs masquées pour un patient sans séjour en cours dans leurs services) ; **bris de glace** justifié, jusqu'à la fin du poste, tracé au journal du module Patients, cadre du service et administrateur de garde informés, relecture mensuelle par le cadre et export pour le délégué à la protection des données ; fonction soumise à avis, livrée désactivée ; accès garanti par l'application et la traçabilité.

## 0.67.0 — 15 novembre 2026

- **Rôles selon le service** : rôles propres à un service pour un compte (ex. aide-soignant en Unité 1, IDE en Unité 2) ; chaque saisie contrôlée avec les rôles du service qu'elle concerne ; réglage par l'administrateur, et par le cadre pour ses agents (rôles de soins seulement) ; fenêtre « Rôles par service » (fiche du compte, annuaire de l'Équipe).

## 0.66.0 — 15 novembre 2026

- **Entretiens des agents** (Équipe) : suivi, recadrage, reprise, intégration ou type écrit par le cadre ; lus par le cadre seul, partagés à son choix avec des supérieurs et l'agent, signature de l'agent avec ses observations, retrait possible de l'export du droit d'accès ; contenu chiffré pour les seuls lecteurs ; fonction soumise à avis, livrée désactivée.

## 0.65.0 à 0.65.3 — 14 et 15 novembre 2026

- **Module Heures supplémentaires** : déclaration de l'horaire prévu (raccourcis des postes, repos pour un rappel) et de l'horaire effectué, écart en heures en plus ou en moins ; motif de la liste ou écrit par l'agent ; validation en h+ (temps de travail annuel), en h+ payées (h+P, à part, à saisir en priorité dans le logiciel de gestion du temps) ou en h− ; récupérations (jamais bloquées) ; soldes h+, h−, différence remise à zéro en fin d'année ; totaux et export ; fonction soumise à avis, livrée désactivée.

## 0.64.0 — 14 novembre 2026

- **Module Formations** : catalogue, inscriptions, décision du validateur (règle des Congés), liste d'attente et place libérée, étape « enregistrée dans le logiciel de gestion du temps », tableau annuel, départs affichés dans l'Agenda ; fonction soumise à avis, livrée désactivée.

## 0.63.0 — 14 novembre 2026

- **Formalités d'admission et de sortie** dans la fiche patient, par séjour (liste modifiable, alerte après 48 heures, réglable par formalité) ; désactivées par défaut.

## 0.62.0 — 14 novembre 2026

- **Droit d'accès** : chaque module déclare ses données (`interface.droitAcces`), reprises **y compris pour les modules arrêtés** ; Agenda et Suivi médical repris.

## 0.61.0 — 14 novembre 2026

- **Graphiques du tableur** (histogramme, courbes, secteurs), dessinés sans bibliothèque, imprimés avec la feuille.

## 0.60.0 — 14 novembre 2026

- Suivi des modifications étendu à la **mise en forme des paragraphes** (style, alignement, retrait, listes), repris à l'export et à l'import Word.

## 0.59.0 — 14 novembre 2026

- **Modèles remplis automatiquement** : champs entre doubles accolades (patient, séjour, mesure en cours, service, agent, date) remplacés à la création d'un document.

## 0.57.0 et 0.58.0 — 14 novembre 2026

- **Module Contrôles** : contrôle des CSI libres (check-list provisoire, second agent), passage de surveillance des CSI occupées une fois par poste, contrôle à la libération ; rappels à l'équipe puis alerte au cadre ; registre exportable ; demande de travaux préremplie après un écart ; durée de conservation fixée par l'établissement ; module désactivé par défaut (nouveau mécanisme du socle `inactifParDefaut`).

## 0.56.0 — 14 novembre 2026

- Délais du Suivi médical **par service**, réglables par le cadre et les médecins chefs (mécanisme `reglages.encadrement`) ; **compte qui suit un pôle** (cadre supérieur, médecin chef de pôle).

## 0.55.0 — 14 novembre 2026

- **Échanges d'agenda par fichier .ics** (export sans identité des patients, import en lecture seule, couche masquable) ; **boîtes aux lettres du service** dans l'annuaire, « Écrire à… » par la messagerie du poste (aucune connexion).

## 0.54.0 — 14 novembre 2026

- **Barre des modules** avec favoris par agent, proposés par rôle, et menu « Modules » (option de l'établissement, désactivée par défaut).

## 0.53.0 — 14 novembre 2026

- **Liens entre messages, documents et tâches** : « + Ma liste » partout, tâches rappelées sur l'élément.

## 0.52.0 — 14 novembre 2026

- **Classement personnel** des messages et des documents : favoris, étiquettes en couleur, dossiers ; étiquettes communes de l'établissement et des services.

## 0.51.0 — 14 novembre 2026

- **Recherche partout** étendue aux documents, médecins et psychologues, retours et tâches (seulement ce que l'agent peut déjà consulter).

## 0.50.0 — 14 novembre 2026

- Salles des présences médicales et des psychologues dans « Mon agenda » et « Aujourd'hui » ; colonne « Salle aujourd'hui » de la Vue d'ensemble.

## 0.49.0 — 14 novembre 2026

- **Contact d'un clic** dans l'Agenda, la Messagerie, les Salles et la Vue d'ensemble.

## 0.48.0 — 14 novembre 2026

- **Retours sur Tessera** (bouton « Signaler », suivi par le cadre et l'administrateur, export) ; **mesure d'usage anonyme** (fonction soumise à avis, désactivée par défaut).

## 0.47.0 — 14 novembre 2026 (version stable précédente)

- **Versions stable, bêta et développement** sur GitHub Pages (étiquettes signées), réglages du navigateur séparés, versions d'essai limitées à un dossier d'essai, bandeau.

## 0.46.0 — 14 novembre 2026

- **Onglet « Validations »** : fonctions soumises à avis rangées par interlocuteur, trois états (désactivé, accord hiérarchique, après avis), information du délégué à la protection des données exigée pour les données cliniques et du personnel, rappel au cadre et à la direction ; désactivation : données masquées et conservées.

## 0.44.0 à 0.45.1 — 12 novembre 2026

- **Module Congés** : souhaits et demandes, validateur selon le rôle, tableaux par service avec règles « au plus N agents », périodes (information, à éviter, bloquée, date limite de dépôt), types et droits proratisés à la quotité, récupérations de temps partiel (RTP), jours fériés selon le service et le rôle, absences reprises dans l'Agenda ; temps partiel masqué par défaut ; demandes tardives non prioritaires.
- Comptes : trousseau affiché lisiblement ; parcours des écrans indépendant du jour.

## 0.43.0 et 0.43.1 — 12 novembre 2026

- **Design général** : rubriques repliables partout, administration découpée (Comptes, Rôles et accès, Sécurité et clés), fiche patient en onglets, consignes en un clic, **mise en marche et arrêt des modules** (rien n'est effacé ; Patients et Équipe indispensables).

## 0.34.0 à 0.42.0 — 12 novembre 2026

- **Module Documents** : documents texte (une clé par document, partage, versions, validation avec validation supplémentaire, modèles, rattachement, corbeille et effacement par destruction de la clé, transfert au cadre), **tableur** (formules en français, mise en forme conditionnelle, validation des saisies, filtres), **édition simultanée** et **suivi des modifications**, onglets, **exports** PDF, Word, RTF, Excel, CSV et **imports** Word, Excel, CSV, **images** et **masques de fond** (papier à en-tête).

## 0.33.0 — 12 novembre 2026

- **Rangement des saisies par jour** sur le partage (lecture des deux rangements).

## 0.32.0 — 12 novembre 2026

- **Droit d'accès des patients** : information d'un tiers, vérification élément par élément avant l'export ; **données réservées au pôle** du patient (une clé par pôle).

## 0.31.0 — 12 novembre 2026

- **Accès particuliers** : rôle « Intervenant extérieur » (comptes datés créés à la demande du cadre, charte de confidentialité), **prêt de droits** pendant une absence (« pour le compte de »).

## 0.29.0 à 0.30.2 — 12 novembre 2026

- **Chambres et lits** (un patient par lit, historique), **plan du service** (patients, CSI, pièces utilisées), **tableau de transmissions** imprimable (cases réglées par le cadre, consignes, prochains événements, tâches du poste).

## 0.27.0 à 0.28.1 — 11 novembre 2026

- **Module Équipe** : fiches des agents, coordonnées personnelles chiffrées avec accord, numéro personnel des médecins, référents par domaine, contact d'un clic ; pôles et **cadre supérieur de santé** ; rôles **médecin chef de service et de pôle**, **administrateur de garde** (identité réduite), **directeur des soins**, **médecin** ; données ajoutées des agents saisies par l'agent lui-même.

## 0.26.0 à 0.26.5 — 11 novembre 2026

- Tri des colonnes, filtre rapide, taille d'affichage et raccourcis clavier ; page d'accueil de l'administration ; **module Informations du service** ; **Mes tâches** (clé de liste tenue par le trousseau) ; page **Aujourd'hui**, recherche générale, annulation par l'auteur dans les deux minutes, formulaires plus courts.

## 0.25.0 à 0.25.2 — 11 novembre 2026

- **Module Salles et bureaux** (salles du service ou communes, prêts, fermetures, réservations, conflits et arbitrage, relevé « occupé ») et **planning des psychologues** ; salle fermée pendant des travaux.

## 0.24.0 — 11 novembre 2026

- Messagerie : **chiffrement réservé aux destinataires** (réglage à quatre positions, désactivé par défaut), consultation tracée par le cadre ou un auditeur.

## 0.23.0 et 0.23.1 — 11 novembre 2026

- **Module Messagerie** : destinataires (services, groupes, rôles, agents), accusés de lecture, réponses, archives, onglet Informations des modules, éléments rattachés, pièces jointes (désactivées par défaut), **sondages**.

## 0.22.0 — 11 novembre 2026

- **Module Demandes de travaux** : types, gravité, urgence, lieux, étapes jusqu'à la confirmation du cadre, chambre indisponible (option), bon imprimable, historique.

## 0.21.0 à 0.21.2 — 11 novembre 2026

- Agenda : « Quel(s) professionnel(s) ? » et « Quel(s) patient(s) ? » (inscriptions, invitations, liste d'attente), événements de plusieurs services, **étapes de validation des permissions** par mode d'hospitalisation, tâches suggérées, sorties envisagées ou actées, prise en charge par des professionnels ou structures extérieurs ; réglages par service ouverts au cadre ; parcours des écrans versionné.
- Test de charge, tri mémorisé, lecture rapide et **recalcul incrémental** (jusqu'à 25 fois plus rapide sur un an d'historique).

## 0.20.0 — 9 novembre 2026

Retours du porteur sur la 0.19.0 (décisions du 9 novembre 2026).

- **Impression en couleur effective** : les fonds et les pastilles s'impriment quand « Couleur » est choisi (consigne d'impression des couleurs ajoutée) ; « Noir et blanc » inchangé.
- **Liste commune des psychologues**, sur le modèle de celle des médecins : fonction (psychologue clinicien, neuropsychologue, psychologue du travail, autre), services, statut, compte rattaché ; gérée par l'administrateur, le cadre et la secrétaire ; psychologue non répertorié ajouté par tout agent puis confirmé, réuni ou refusé ; **Noms à rattacher** pour les noms déjà saisis en texte libre. **Un psychologue par patient**, choisi dans la fiche patient, repris dans la liste des patients et la Vue d'ensemble. Onglet *Psychologues* du Suivi médical et *Administration*.
- **Données ajoutées créées et gérées depuis les fiches** : bouton « Gérer les données ajoutées… » dans la fiche patient, la fiche d'un médecin et la nouvelle **fiche d'un agent** (*Administration → Comptes → Fiche*, et agents d'un groupe sans compte). **Données du personnel** : avertissement sur leur nature de données de gestion du personnel, **clé propre obligatoire**, visibles et modifiées par le cadre seul par défaut ; colonnes possibles dans les vues de lignes « Agents » (ex. AFGSU, habilitations).
- **Vue d'ensemble** : les données qui ne peuvent pas être ajoutées en colonne apparaissent grisées dans la liste, avec la raison (clé propre pas encore créée, rôles non autorisés, donnée d'un autre type de lignes) ; les titres de colonnes reviennent à la ligne quand la colonne est étroite.
- **Suivi médical — un seul jour d'une série** : une case d'une présence répétée propose « Modifier ce jour seulement », « Retirer ce jour seulement », « Modifier toute la série » et « Arrêter la série à partir de ce jour » (une saisie d'un jour : « Modifier », « Retirer ») ; « Ajouter autre chose ce jour » ; jours écartés rétablis d'un clic ; **astérisque** sur les jours modifiés (détail au survol) dans les grilles par service et par médecin.
- **Largeur des colonnes réglable dans les tableaux** (glisser le bord droit du titre, double-clic : largeur automatique) : **liste des patients** (largeurs gardées avec l'affichage, celui de l'agent ou celui de l'établissement) ; tableaux d'**Isolement et contention** (réglées par l'administrateur pour l'établissement et par le cadre pour ses services, réglage commun `largeursColonnes`) ; **autres tableaux** (Suivi médical, Agenda, Véhicules, administration) : préférence de l'agent, qui le suit sur tous les postes. Grilles (agenda, planning des véhicules, présences médicales) écartées ; Vue d'ensemble inchangée (réglage de la vue).
- Démonstration : liste des psychologues (dont un à confirmer), psychologues des patients, données du personnel (AFGSU avec couleur d'échéance, habilitations) dans la vue *Équipe*, série d'un médecin modifiée un jeudi et retirée un vendredi.
- Tests : 263 au vert (nouveau fichier `largeurs.test.js`, tests des psychologues, des données du personnel et des jours de série) ; écrans vérifiés dans Chrome ; architecture, fiche projet, fiche technique, éléments RGPD et guide utilisateur à jour.

## 0.19.0 — 9 novembre 2026

Nouveau module **Vue d'ensemble** et ses fondations au socle (plan relu par le porteur le 9 novembre 2026, 34 décisions ; développé dans la branche `vue-d-ensemble`, étapes 0.18.0 à 0.19.5).

- **Champs ajoutés communs** (`champs.js`) : les données complémentaires de la fiche patient (reprises telles quelles) et les données ajoutées des véhicules passent sur un mécanisme commun, étendu aux **médecins** et à **tous les modules** (module de rattachement : valeurs rangées dans son journal, chiffrées par sa clé). Nouveaux types : **numéro de téléphone**, **choix multiple**, **date ou période**, **liste de notes** (importance information / important / urgent, tri, retrait par l'auteur ou le cadre, note gardée dans l'historique), **check-list** (modèle commun et éléments propres à chaque patient si autorisé, éléments cochés datés), **calcul**. Droits propres à chaque donnée (« visible par », « modifiée par ») ; protection **par l'écran** ou par **clé propre** (`d-<identifiant>`, remise aux seuls rôles cochés, créée à la connexion suivante d'un administrateur) ; case **information concernant un tiers** (exclue de l'export du droit d'accès) ; option **donnée clinique** réservée à l'administrateur, après avertissement, clé propre obligatoire. Le cadre règle les données de ses services. *Administration → Patients → Données ajoutées* ; fiche patient, liste des patients, journal et droit d'accès à jour.
- **Réglages des données** (`couleurs.js`) : couleurs et délai attachés à une donnée, appliqués partout ; règles évaluées dans l'ordre (la première vraie l'emporte ; fond, texte ou pastille) ; délai fixe ou selon la durée d'hospitalisation ; réglage de l'établissement remplaçable par service ; règles propres à une vue ; équivalent noir et blanc (nuance de gris et symbole) et légende.
- **Initiales des médecins** (proposées d'après le nom, modifiables dans la fiche du médecin) ; **sortie prévisionnelle** du séjour (date, période ou précision, historique).
- **Impression en couleur ou en noir et blanc partout** : choix demandé à chaque impression, retenu pour l'agent ; PDF du registre, des statistiques et du décompte en nuances de gris, papier à en-tête compris.
- **Capacité d'accueil** des services (`capacites.js`) : lits, chambres, fermetures temporaires et lits réservés datés ; places disponibles ; réglée par l'administrateur et par le cadre pour ses services.
- **Module Vue d'ensemble** (`module-vue.js`, `ui-vue.js`) : un onglet par vue ; lignes de **patients, médecins ou agents** ; colonnes natives (médecins en nom ou en initiales, psychologue, suivi social, dernier entretien médical et contrat de soins avec les délais du Suivi médical, mode d'hospitalisation, date d'entrée et jours, sortie prévisionnelle, isolement en cours ; présence du jour et retards des médecins ; absences et tâches des agents), données ajoutées et colonnes calculées ; **modification sur place** dans le module propriétaire de la donnée ; **largeur des colonnes** réglable (réglages de la vue ou glisser l'en-tête) ; **groupes de lignes** (conditions combinées, date et heure) ; **bandeau de synthèse** (patients, places disponibles, sorties prévues, par mode, par médecin, âge moyen) ; vues réglées par le cadre pour ses services ; impression et export.
- **Formules** (`formules.js`) : syntaxe proche d'Excel, fonctions en français, interprète sans évaluation de code ; **aide à la rédaction** (colonnes et fonctions à insérer, aperçu) et **formules prêtes**.
- **Instantanés** : feuille préparée, complétée puis close (cadre par défaut, réglable) ; une part par journal des colonnes (chacun ne revoit que ce qu'il pouvait voir), synthèse figée ; annotations datées ; durée de conservation réglée par l'administrateur.
- Démonstration : données ajoutées de tous types (dont une sous clé propre et une d'un tiers), couleurs par psychiatre (réglage propre à l'Unité 2), capacité d'accueil, sorties prévisionnelles, vues *Vue médicale*, *Staff Unité 1*, *Médecins*, *Équipe*.
- Tests : 257 au vert (nouveaux fichiers `champs.test.js`, `formules.test.js`, `vue-ensemble.test.js`, `impression.test.js`) ; écrans vérifiés dans Chrome (compte cadre et compte IDE) ; architecture (§ 7 quinquies), fiches projet et technique, éléments RGPD (traitement 6), guide utilisateur, évolutions futures (feuille de staff et notes réalisées sans données cliniques) à jour.

## 0.17.0 — 8 novembre 2026

Nouveau module **Suivi médical** (maquettes validées par le porteur le 8 novembre 2026) et **liste commune des médecins**.

- **Présences médicales** : par service (une ligne par médecin, matin et après-midi ; gardes et astreintes ; psychiatres présents et somaticien compté à part ; alerte quand aucun psychiatre n'est présent sur une demi-journée ouvrée) ou par médecin (sa semaine dans tous ses services) ; présence, absence avec remplaçant, garde ou astreinte ; répétition chaque semaine, toutes les deux semaines ou pour une date ; **types de garde à horaires réglables** (ex. garde de nuit 17 h 30 – 8 h 30) rattachés à un lieu ; **lieux de présence sans patient** (ex. urgences médico-psychologiques, où compte la garde de jour).
- **Entretiens médicaux et contrats de soins** : dates seulement (aucun contenu) ; contrat de soins pour tous les patients ; **délais d'alerte selon la durée d'hospitalisation** (tranches réglables) ; **saisie en une fois** des patients vus : rien n'est coché d'office, les patients du médecin choisi sont mis en évidence (bleu : 1re ligne, orangé : 2e ligne) ; historique et annulation.
- **Patients par médecin** : une ligne par médecin, colonnes 1re et 2e ligne avec les dates du dernier entretien et du dernier contrat ; ligne **Non attribués** (alerte pour les deux niveaux) ; **+ Ajouter un patient** depuis une case, avec confirmation du changement de responsabilité.
- **Impression** : mise en page dédiée (A4 paysage, en-tête, mention « Document confidentiel », noms en gras, dates dépassées soulignées avec ⚠ en gras) pour tous les tableaux du module.
- Patients écrits partout dans le module « NOM Prénom (ch. 12, J24) ».
- **Liste commune des médecins** (fiche patient, Isolement et contention, Suivi médical) : fonction, services, statut (titulaire, vacataire, intérimaire avec période), compte rattaché ; gérée par l'administrateur et les rôles désignés (cadre et secrétaire par défaut) ; reprise automatique de l'ancienne liste des psychiatres. **Identité stable** : un renommage ou un rattachement à un compte ne coupe aucun lien (anciens noms, identifiant enregistré avec le nom). **Liste déroulante commune** dans la fiche patient et Isocont ; **médecin non répertorié** ajouté par tout agent, utilisable aussitôt, à confirmer (confirmer en corrigeant, réunir avec un médecin existant, refuser) par le cadre ou la secrétaire, informés par un bandeau ; **Noms à rattacher** pour les noms déjà saisis hors liste.
- Intégration : colonnes « Dernier entretien médical » et « Contrat de soins réévalué le » de la liste des patients ; rubrique « À voir par le médecin » et compteur dans les alertes de l'agenda ; pastille sur l'icône du module ; *Administration → Suivi médical*.
- Évolutions futures : module Agents (fiches des agents et des psychiatres, champs ajoutés), rôle Cadre supérieur de santé ; les trois demandes réalisées en sont retirées.
- Démonstration : six médecins fictifs (somaticien, vacataire, intérimaire), urgences comme lieu de présence, absence remplacée, gardes, demi-journée sans psychiatre, entretiens et contrats à jour, en retard ou jamais faits, patients sans médecin.
- Tests : 240 au vert (nouveau fichier `tests/suivi.test.js`) ; écrans vérifiés dans Chrome ; architecture (§ 7 quater), fiche projet, fiche technique, éléments RGPD (traitement 5), guides utilisateur et IDE / AS à jour.

## 0.16.1 — 8 novembre 2026

- **Accompagnateurs : consigne en texte libre** (décision du porteur du 8 novembre 2026) : à côté du nombre d'accompagnateurs nécessaires, une consigne facultative (« 1 IDE le matin, 1 AS l'après-midi », « un éducateur de préférence »), réglable pour une date ou pour toutes, affichée dans l'élément et au survol du badge « Accompagnateurs ». Indicative : elle n'empêche aucune inscription.
- Les **catégories d'accompagnateurs** de la 0.16.0 (lignes nombre, rôle, précision ; « hors consigne ») sont **retirées** : trop complexes à utiliser.
- Démonstration : consignes sur la piscine et la sortie au marché. Test remplacé (235 au vert) ; écran vérifié dans Chrome ; architecture, fiche projet et guide utilisateur à jour.

## 0.16.0 — 8 novembre 2026 (remplacée par la 0.16.1)

- Catégories d'accompagnateurs (lignes nombre, rôle, précision ; inscription selon la consigne, « hors consigne »), retirées dans la 0.16.1.

## 0.15.3 — 8 novembre 2026

- **Groupes d'agents — information de l'agent ajouté** (décision du porteur du 8 novembre 2026) : un agent ajouté à un groupe par un autre que lui voit un bandeau dans toutes ses fenêtres (groupe, services, auteur et date de l'ajout ; tâches et alertes du groupe dans « Mon agenda ») jusqu'à « Vu ». Le nom de l'auteur de l'ajout est gardé avec l'ajout.
- Nouveau test (234 au vert) ; écran vérifié dans Chrome ; architecture et guide utilisateur à jour.

## 0.15.2 — 8 novembre 2026

- **Groupes d'agents — agents d'autres services** (décision du porteur du 8 novembre 2026) : le cadre peut ajouter à un groupe de ses services des agents qui n'y sont pas affectés (liste « Agents d'autres services » dans la fenêtre du groupe) ; l'ajout est daté et **le cadre des services de l'agent en est informé** : bandeau dans l'onglet *Groupes d'agents*, pastille sur l'icône Administration, « Vu ».
- Nouveau test (233 au vert) ; écran vérifié dans Chrome ; architecture, fiche projet et guide utilisateur à jour.

## 0.15.1 — 8 novembre 2026

Décisions du porteur du 8 novembre 2026.

- **Véhicules — destinataires de l'information d'une pré-réservation remplacée réglables par le cadre** (*Information des pré-réservations…*, fenêtre Véhicules) : par service, rôles, groupes d'agents et agents nommés ; par défaut le cadre et la secrétaire ; **l'auteur de la pré-réservation est toujours informé**. Le cadre règle ses services, l'administrateur tous ; contrôle par le module avant l'enregistrement (réglages ouverts au cadre déclarés dans le contrat du module, `reglages.cadre`). Réglage `vehiculesInformation` (journal du socle, export des réglages).
- **Évolutions futures — demandes de travaux** : liste de la plus récente à la plus ancienne, demandes traitées indiquées et grisées, délai d'affichage réglable (30 jours par défaut).
- Démonstration : l'Unité 2 informe le cadre et le groupe qualité. Test étendu (232 au vert) ; écran vérifié dans Chrome ; architecture, fiche projet, guide utilisateur à jour.

## 0.15.0 — 8 novembre 2026

Décisions du porteur du 8 novembre 2026.

- **Groupes d'agents** : en plus de leur affectation aux services, les agents peuvent être réunis en groupes (équipe de jour, équipe de nuit, groupe de travail…). Fenêtre *Administration*, onglet *Groupes d'agents* : nom, services (aucun : tout l'établissement, réservé à l'administrateur), membres, actif. **Le cadre crée et modifie les groupes de ses services** (la fenêtre Administration lui est ouverte avec ce seul onglet) ; son écriture est contrôlée groupe par groupe. Agenda : tâche et alerte adressées à un groupe, retrouvées par ses membres dans *Mon agenda*. Un groupe ne donne aucun droit. Réglage `groupes` (journal du socle, export des réglages).
- **Véhicules** : **motif obligatoire** pour une réservation comme pour une pré-réservation (contrôlé par le module) ; l'information d'une pré-réservation remplacée va à son auteur, au **cadre et à la secrétaire** (plus à l'administrateur).
- **Évolutions futures** : module Messagerie (groupes et services, accusé de lecture automatique ou à confirmer, message important retiré seulement après validation de lecture) ; module Demandes de travaux et de réparation (type, lieu, chambre, gravité, urgence, texte libre ; réalisation confirmée par le cadre).
- Démonstration : équipes de jour et de nuit de l'Unité 1, groupe de travail qualité commun aux deux unités ; tâche pour l'équipe de nuit, tâche et alerte pour le groupe qualité.
- Quatre nouveaux tests (232 au vert) ; écrans vérifiés dans Chrome ; architecture (§ 6 bis, décisions), fiche projet, guide utilisateur et évolutions futures à jour.

## 0.14.1 — 8 novembre 2026

- **Pré-réservation d'un véhicule** (décision du porteur du 8 novembre 2026) : nature « Pré-réservation » avec motif obligatoire ; on sait qui a pré-réservé et pourquoi. Elle **n'empêche pas de réserver** : la personne qui réserve sur ce créneau est avertie (nom, service, horaires, motif) et peut **forcer la réservation** ; la pré-réservation est alors remplacée et **son auteur, le cadre et la secrétaire de son service sont informés** (bandeau dans la fenêtre Véhicules, pastille, « Vu »). Le module refuse une réservation qui passerait outre une pré-réservation sans la désigner. *Confirmer la réservation* passe une pré-réservation en réservation. Même avertissement depuis l'Agenda (transport « Véhicule du service »), puis réservation forcée.
- Planning : pré-réservations hachurées, avec leur auteur et leur motif.
- Démonstration : une pré-réservation en cours, une pré-réservation remplacée (information visible du cadre). Nouveau test (228 au vert) ; écrans vérifiés dans Chrome ; architecture, fiche projet, guide utilisateur et éléments RGPD à jour.

## 0.14.0 — 8 novembre 2026

Nouveau module demandé par le porteur (8 novembre 2026) : **Véhicules de l'établissement** (journal `modules\vehicules\`, clé et droits propres, activation par service, icône dans la barre des modules).

- **Parc** : véhicules (automobile, minibus, utilitaire, véhicule adapté : types réglables), service d'affectation, immatriculation, nombre de places, lieu de stationnement, précision, en service ou non, et **données ajoutées par l'administrateur** (oui ou non, texte, liste de choix, date, nombre), comme les données complémentaires de la fiche patient.
- **Prêt** à un autre service pendant une période (seul le service emprunteur réserve) ou **mise à disposition** (réservable aussi par les services désignés, ou par tous).
- **Réservations** directes avec vérification de la disponibilité à l'écran puis par le module avant l'enregistrement (chevauchement, hors service, prêts) ; annulation par qui a l'accès « Réserver » ou par l'agent pour sa propre réservation ; planning sur 7 jours par véhicule.
- **Lien avec l'Agenda** : transport « Véhicule du service » avec choix du véhicule et disponibilité sur les horaires saisis (fourniture `vehicules.disponibles`) ; à l'enregistrement, la réservation s'inscrit pour le véhicule et le transport passe « réservé » (avertissement avant d'enregistrer si le véhicule est pris) ; la réservation suit l'événement (horaires ou véhicule changés, date annulée ou retirée, répétition arrêtée, suppression) ; élément répété : 28 prochains jours réservés d'office, puis *Réserver le véhicule* à la date. La réservation ne porte que la catégorie de l'événement, jamais le patient.
- **Signalements** : faire le plein, voyant allumé, à nettoyer, entretien à prévoir, dégât, information (types réglables) ; « Fait » daté ; pastille sur l'icône du module.
- *Administration → Véhicules* : types de véhicules, données ajoutées (tableau), types de signalements (réglage `vehicules`, journal et export des réglages).
- Démonstration : trois véhicules fictifs, un prêt, une mise à disposition, réservations directes et depuis l'agenda (une réservée, une à réserver), signalements en cours et fait.
- Documentation : architecture (§ 7 ter, décisions, état du plan), fiche projet, fiche technique, éléments RGPD (traitement 4), guide utilisateur. Trois nouveaux tests (227 au vert) ; écrans vérifiés dans Chrome.

## 0.13.0 — 8 novembre 2026

Évolution reprise à la demande du porteur (8 novembre 2026) : **données complémentaires de la fiche patient**.

- *Administration → Patients → Données complémentaires* : **tableau** des données ajoutées à la fiche, une ligne par donnée : nom, **type de valeur attendu** (oui ou non, texte court, liste de choix avec ses choix, date, nombre, professionnel), **services** concernés (aucun : tous), **rôles qui saisissent** (par défaut ceux qui ont l'accès aux fiches patient ; ouvrable à d'autres rôles, ex. aides-soignants), **rôles qui voient** (par défaut tous), proposée ou masquée, ordre. Rappel « aucune donnée clinique » et avertissement si le nom évoque une donnée clinique. Une donnée déjà enregistrée garde son type et se masque au lieu d'être retirée.
- **Fiche patient** : section « Données complémentaires » selon le service du patient et le rôle de l'agent ; un agent sans l'accès aux fiches enregistre les données que son rôle saisit.
- Saisie `COMPLEMENT` du module Patients, **datée** dans l'historique de la fiche, **contrôlée par le module selon les rôles réglés pour chaque donnée** (le socle demande au module qui déclare le type) ; valeur vérifiée selon son type ; reprise à la fusion de deux fiches.
- **Liste des patients** : chaque donnée visible devient une **colonne** (choix des colonnes de l'agent et des affichages par défaut) et, pour « oui ou non » et « liste de choix », un **filtre** (dont « non renseigné »).
- Export du droit d'accès : psychologue, suivi social et données complémentaires, avec leurs changements datés ; journal et export des réglages (`patientsChamps`, groupe « Module Patients »).
- Démonstration : sorties libres (Unité 1, saisies aussi par les AS), éducateur référent (visible des IDE, cadres et secrétaires), repas favori (liste), une donnée masquée ; valeurs fictives.
- Évolution retirée de `docs/evolutions-futures.md` ; architecture, guide utilisateur et éléments RGPD (document 05) à jour. Nouveau test (224 au vert) ; écrans vérifiés dans Chrome.

## 0.12.1 — 8 novembre 2026

- **Affichages par défaut de la liste des patients** (*Administration → Patients → Liste des patients*, décision du porteur du 8 novembre 2026) : colonnes **cochées et ordonnées directement** dans chaque affichage, ainsi que le périmètre, la présentation, le tri, l'ordre et la couleur selon le mode ; *Reprendre l'affichage en cours* reste proposé.
- Écran vérifié dans Chrome ; architecture et guide utilisateur à jour (223 tests au vert).

## 0.12.0 — 8 novembre 2026

Décisions du porteur du 8 novembre 2026.

- **Jour de fin** distinct du jour de début : un élément peut durer plusieurs jours (ex. permission de 48 h), jusqu'à 14 jours ; alerte au-delà de la durée maximale de la catégorie (48 h pour la permission de sortie).
- **Catégories d'événements** (*Administration → Agenda du service → Catégories d'événements*) : les types fournis et des **catégories ajoutées** (nom, couleur, « comportement de » l'un des types fournis), proposées ou masquées, avec leurs **préréglages** appliqués à la création : durée, heure de début, durée maximale, lieu, intitulé, section Patients, accompagnateurs, transports, permission et validations, check-list, transparence sans patient prévu, services de psychiatrie seulement. **Réglages de l'établissement puis par service** : un service hérite, s'écarte, masque ou ajoute ses catégories ; seuls les écarts sont enregistrés. Libellés, couleurs, légende, filtres, vue du jour et journal suivent les catégories. Couleurs et transparence par type des versions précédentes reprises.
- **Administration rangée par module** : onglet *Réglages généraux* (comptes et sécurité, établissement et services, sauvegardes et exports, à propos), puis un onglet par module — *Isolement et contention* (nouvelle rubrique *Organisation du module* : lieux, surveillance, listes, tiers, envois au JLD, vigilance ; archive annuelle rangée avec le registre), *Patients* (fiche patient par service, liste des patients), *Agenda du service* (catégories, réglages).
- Vue du jour : colonnes Examens et Audiences JLD.
- Démonstration : catégorie « Consultation dentaire » (comme un examen, taxi et accompagnateur préréglés), catégorie « Atelier jardin » propre à l'Unité 2, activités transparentes sans patient.
- Nouveau test (catégories, préréglages de l'établissement et du service ; 223 au vert) ; écrans vérifiés dans Chrome ; architecture, `CLAUDE.md`, guides 06 et 12 à jour.

## 0.11.2 — 8 novembre 2026

Décisions du porteur du 8 novembre 2026.

- « Cette date seulement » confirmé comme choix par défaut à l'ouverture d'une date d'un élément répété.
- **Transparence sans patient prévu, activable par type d'élément** (*Administration → Agenda*, « Éléments sans patient prévu » ; audience JLD par défaut) : affichage en transparence, sans rappel de transport ni d'accompagnateur, tant qu'aucun patient n'est prévu. Réglage `agenda.attenteSansPatient`.
- Démonstration : réglage étendu aux activités thérapeutiques, atelier cuisine sans patient inscrit.
- Nouveau test (222 au vert) ; architecture et guide utilisateur à jour.

## 0.11.1 — 8 novembre 2026

Décisions du porteur du 8 novembre 2026 sur les événements répétés.

- **Réglages propres à une date** : un élément répété ouvert à une date se modifie pour **cette date seulement** (par défaut) ou pour **toutes les dates**. Pour une date : patients, professionnels prévus, accompagnateurs, transports (nombre de VSL), validations, check-list, horaires et lieu ; la date peut être **décalée** (même à un autre jour). Saisie `OCCURRENCE`, réglages de la date qui l'emportent sur les réglages communs ; « Date modifiée » sur l'élément. Le type, le service et la répétition restent communs.
- **Annuler une date** (gardée barrée dans l'agenda, motif facultatif, sans rappel ni alerte), **Rétablir**, **Reprendre les réglages communs**. *Retirer cette date* (suppression définitive) et *Arrêter à cette date* restent proposés en mode « toutes les dates ».
- **Audience JLD sans patient prévu** : affichée en transparence, sans rappel de transport ni d'accompagnateur, jusqu'à ce qu'un patient soit convoqué.
- Démonstration : audience JLD chaque mercredi de 9 h 30 à midi, sans patient par défaut (transparente), complétée la semaine suivante (deux patients, deux VSL réservés, deux accompagnateurs dont l'agent de la démonstration), annulée la semaine d'après faute de patient, décalée au jeudi après-midi ensuite.
- Nouveau test (réglages d'une date, date décalée, annulée, rétablie ; 221 au vert) ; écrans vérifiés dans Chrome ; architecture et guide utilisateur à jour.

## 0.11.0 — 8 novembre 2026

Décisions du porteur du 8 novembre 2026 (agenda et fiche patient).

- **Répétitions généralisées** : tous les N jours ; jours cochés chaque semaine ou toutes les N semaines (« le mercredi, tous les 15 jours ») ; même date tous les N mois ; **un jour repéré par son rang** (1er à 5e, dernier, avant-dernier) dans **le mois, le trimestre, le semestre ou l'année** — jour de la semaine, week-end, jour ouvré ou jour (« 1er dimanche du trimestre », « dernier vendredi du mois », « dernier jour ouvré du mois ») —, éventuellement une période sur N. La répétition choisie s'affiche en toutes lettres. Répétitions de la 0.10.0 relues à l'identique.
- **Nouveaux événements** : **Examen** (type d'examen, lieu, VSL à prévoir, patient accompagné) et **Audience JLD** (services de psychiatrie : patients convoqués, un ou plusieurs VSL à réserver, soignants à prévoir).
- **Éléments ajoutables à tout événement** : *+ Patients*, *+ Transport* (VSL, taxi, ambulance, véhicule du service, autre ; nombre, précision), *+ Accompagnateur* (désigné ou à trouver), *+ Permission à faire valider*, *+ Validation* (médicale ou autre, délai choisi). Réservation des transports (saisie `TRANSPORT`) et validations (saisie `VALIDATION` : validée ou refusée, signataire) **date par date** ; rappels dans l'agenda (« Réserver : … », « Faire valider … »), le résumé et l'onglet *Alertes* (validations à obtenir, transports à réserver, accompagnateurs à trouver). La permission de sortie devient une validation de type « permission ».
- **Inscrire ou désinscrire un collègue** comme accompagnateur (nouvel accès, IDE, AS, secrétaire et cadre par défaut) : le collègue **en est informé dans sa session** — bandeau dans l'Agenda et *Mon agenda*, pastille sur la barre des modules — jusqu'à « Vu » (gardé pour son compte).
- Nouvel accès **« Enregistrer les validations »** (IDE, secrétaire, cadre par défaut) ; l'accès « Planifier » comprend la réservation des transports.
- **Fiche patient** : **agenda du patient** (éléments des 60 prochains jours) et **+ Événement pour ce patient** (patient et service préremplis).
- Jeu de démonstration : examen avec VSL à réserver, audience JLD avec deux VSL réservés et l'agent de la démonstration inscrit par un tiers (information reçue), sortie avec validation médicale, permissions demandées et validée, réunion de pôle le 1er jeudi du trimestre, audit le 1er lundi du trimestre.
- Nouveaux tests (répétitions généralisées, transports, validations, inscription d'un collègue et information reçue ; 220 au vert) ; écrans vérifiés dans Chrome ; architecture, fiche projet et guide utilisateur à jour.

## 0.10.0 — 8 novembre 2026

Retours du porteur après ses premiers essais (7 novembre 2026).

- **Une fenêtre par module** : chaque module s'ouvre dans sa fenêtre, avec son nom, son icône et **ses propres onglets** ; une **barre des modules** en bas de l'écran (comme la barre des tâches de Windows) permet de passer de l'un à l'autre, l'onglet laissé dans chaque fenêtre étant retrouvé. **Patients** et **Administration** sont des modules à part ; le journal est le dernier onglet de chaque fenêtre. L'onglet *Patients* d'Isocont (statistiques d'isolement et de contention par patient) reste tel quel dans la fenêtre d'Isocont. La liste *Module* et l'onglet *Accueil* disparaissent.
- **Module Patients — liste des patients réglable** (`liste-patients.js`, `ui-liste-patients.js`) : patients hospitalisés, hospitalisés et sorties récentes (7 jours par défaut, réglable), ou tous ; affichage **par chambre** ; tri (liste ou en-têtes de colonnes) ; recherche (nom, IPP, chambre) ; **colonnes choisies et ordonnées** (dont, pour qui a accès à Isocont, mesures en cours, cumuls sur 15 jours, vigilance) ; **couleur de la ligne ou du texte selon le mode d'hospitalisation** ; filtres (modes, médecin, référent). **Affichages enregistrés** par l'agent (pour son compte) et **affichages par défaut par service et par métier** réglés dans *Administration → Patients* (fournis : « Patients hospitalisés », « Par chambre », « Isolement et contention »), avec la durée des sorties récentes et la couleur de chaque mode.
- **Fiche patient** : **psychologue référent** et **suivi par l'assistant(e) social(e) du service** (oui ou non, nom facultatif), datés dans l'historique.
- **Agenda — affichages choisis par le porteur** parmi quatre maquettes : **semaine** avec une ligne « sans heure » par jour (alertes, échéances JLD, permissions à faire valider, tâches sans heure, absences, éléments sur plusieurs jours) au-dessus d'une **grille horaire** (éléments placés à leur heure, chevauchements côte à côte, heure actuelle) ; **jour** avec une colonne par type d'élément et sa ligne « sans heure ».
- **Agenda — événements et tâches ajoutés au même endroit** (*+ Nouveau* : choix du type, dont « Tâche de l'équipe » et « Tâche du service ») ; une tâche se modifie en cliquant dessus. L'onglet *Tâches du service* devient *Tâches récurrentes* (listing des tâches du service et des tâches récurrentes).
- **Répétitions** : jours cochés (ex. mardi et vendredi), toutes les 1 à 4 semaines, **nième jour de la semaine du mois** (1er mardi, dernier vendredi…), **week-end du mois** (dernier week-end : samedi et dimanche). Répétitions déjà enregistrées inchangées.
- **Accompagnateurs** : nombre nécessaire indiqué sans nom ; les agents **s'inscrivent ou se désinscrivent** eux-mêmes, date par date (saisie `INSCRIPTION`, permise à chacun pour soi) ; « Accompagnateurs 1/2 » sur l'élément ; les inscrits retrouvent l'élément dans *Mon agenda*.
- **Entretien** (nouvelle catégorie) : médical ou infirmier, individuel ou avec la famille, un ou plusieurs professionnels prévus.
- **Permission de sortie** : demande notée dans l'agenda, **alerte de validation médicale** jusqu'à la signature, attendue avant le début selon le mode d'hospitalisation (48 h pour les SDRE ; 24 h proposées pour SDT, SDTU, SPI ; jusqu'au dernier moment pour les soins libres ; réglable dans *Administration → Agenda*), en retard une fois l'échéance passée ; « Permission validée » avec le médecin signataire. Section dédiée dans l'onglet *Alertes* et dans le résumé de l'agenda. La « sortie ou permission » devient « Sortie du patient ».
- **Couleurs** par type d'élément, pour les tâches et les alertes, **personnalisables** (*Administration → Agenda*) ; légende sous la grille.
- **Jeu de démonstration enrichi** (consigne permanente ajoutée à `CLAUDE.md`) : séjours avec chambres, psychologues, suivi social, deux patients sortis ; agenda montrant chaque cas (réunions répétées chaque jour ouvré, chaque lundi, le 1er mardi du mois ; accompagnement à pourvoir ; activité mardi et vendredi avec un inscrit ; entretiens ; permissions demandées et validée ; sortie avec check-list ; tâches quotidienne, hebdomadaire, du dernier vendredi, du dernier week-end, de l'équipe ; absence ; alertes).
- **Évolution future** notée : données propres à un service dans la fiche patient (cellules ajoutées par l'administrateur, type de valeur attendu, affichage en tableau).
- Documentation : architecture (décisions, § 7 et 7 bis), fiche projet, guides 03, 06, 08 et 12 ; nouveaux tests (répétitions, accompagnateurs, permissions, couleurs, liste des patients, fiche ; 218 au vert) ; écrans vérifiés dans Chrome.

## 0.9.3 — 7 novembre 2026

Défaut signalé par le porteur pendant ses essais : patients et mesures disparus de l'écran, avec une erreur de fichier illisible, revenus après rechargement et reconnexion.

- **Cause** : une lecture des journaux interrompue (dossier modifié pendant la lecture, par exemple par une saisie faite dans un autre onglet ou un autre poste) faisait perdre à la session les saisies déjà lues des autres journaux : elles étaient marquées comme lues sans être ajoutées à l'écran, et la session ne les relisait plus avant la reconnexion. Deux synchronisations pouvaient aussi se chevaucher (lecture complète lente, changement de clés ou ouverture du jeu de formation pendant une lecture).
- **Correction** : les synchronisations se suivent, une à la fois ; une lecture interrompue rend ce qu'elle a déjà lu et le reste est lu à la synchronisation suivante ; un journal momentanément illisible n'empêche plus la lecture des autres ; une lecture commencée avant un changement de clés ou de jeu est écartée. Pendant une relecture complète, l'écran affiche « Lecture des données en cours… » au lieu d'une erreur.
- Nouveau test (lecture interrompue, synchronisations simultanées sans doublon ; 210 au vert).

## 0.9.2 — 7 novembre 2026

- **Nouvelle icône** (choix du porteur) : rosace de tesselles sur le fond vert de l'outil, en plusieurs teintes accordées (verts, bleu pétrole, vert sauge, quelques tesselles ambre) ; les tesselles claires dessinent un T. Version simplifiée pour les petites tailles (onglet du navigateur), où le T reste lisible. Produite par `scripts/icone.py` (icône Windows, PNG de l'en-tête et de l'application installée).
- Captures du guide pratique IDE et AS refaites.

## 0.9.1 — 7 novembre 2026

Décisions du porteur du 7 novembre 2026.

- **Mode d'hospitalisation dans la fiche patient** (il servira à d'autres modules) : l'accès « Fiches patient » comprend désormais le mode d'hospitalisation ; à la création d'une fiche (service de psychiatrie), mode et date de début ; dans la fiche, mode actuel et *Historique et changement…*. La secrétaire le saisit par défaut ; un rôle créé par l'établissement qui a les fiches sans les mesures le saisit aussi. L'IDE et l'AS le saisissent toujours avec la mesure.
- **Sexe** : valeurs Féminin, Masculin, Indéterminé validées.
- Test des droits mis à jour (209 au vert) ; fiche vérifiée dans Chrome.

## 0.9.0 — 7 novembre 2026

Étape 7 : **kit de déploiement**. Toutes les étapes du plan de développement sont faites.

- Dossier `kit/` (Markdown modifiable, PDF dans `kit/pdf/`) :
  - 03 guide d'installation (dossier unique pour tous les modules, activation par service, rôles et accès par module, comptes, reprise des données, recette par module) ;
  - 04 procédures de secours (départ d'un agent et retrait d'un droit, compromission et « Tout renouveler », coffre modifié ou restauré, procédure dégradée de l'agenda) ;
  - 05 éléments RGPD et analyse d'impact : **une fiche du registre des traitements par module** (fiche patient, isolement et contention, agenda), risques et mesures (un droit = une clé, coffre attesté) ;
  - 06 guide utilisateur de la plateforme (connexion, écran, fiche patient, agenda, alertes, Mon agenda, journal, droits par défaut) ; 12 guide du module Isolement et contention ; 08 guide pratique IDE et AS avec captures refaites dans Tessera ;
  - 07 reprise à partir du registre, 09 dossier de secours par robocopy, 10 travail hors réseau, 11 import de la liste des patients du DPI.
- Chemins d'exemple, raccourci et tâches planifiées renommés « TesseraSante » (assistant robocopy, scripts du kit) ; page d'accueil du dépôt qui ouvre l'application (`index.html`).
- `scripts/docs-pdf.py` produit aussi les PDF du kit ; `scripts/captures-guide-ide-as.py` adapté à Tessera.

## 0.8.5 — 7 novembre 2026

Étape 6 (module Agenda), dernière sous-étape : **alertes et « Mon agenda »**. L'étape 6 est terminée.

- **Onglet Alertes** :
  - *alertes de l'équipe* : type de la liste du service (ou « Autre » avec un intitulé), patient du service facultatif, « à faire avant le » (date, heure), pour toute l'équipe, un rôle ou une personne, précision sans donnée clinique ; affichées jusqu'à **Vu** (qui, quand ; *Remettre à voir* possible), en rouge une fois la date passée ; option pour revoir les alertes vues depuis 7 jours ;
  - *échéances JLD* : prochaine démarche non tracée de chaque mesure en cours (information, saisine, décision attendue), dépassée ou dans les 72 heures, **calculée à la volée par le module Isolement et contention** (jamais recopiée) ; affichée seulement à qui a l'accès aux envois au JLD ;
  - *points de check-list en retard* (selon le délai de chaque point) et *réunions des 7 prochains jours*, qui ouvrent l'élément.
- Résumé en tête de l'agenda (« 2 alertes de l'équipe · 1 échéance JLD sous 72 h… ») avec *Voir les alertes*.
- **Onglet Mon agenda** : la semaine de l'agent, tous ses services réunis : éléments où il est prévu, tâches qui lui sont affectées ou qui reviennent à son rôle, ses absences, alertes qui lui sont adressées (personne ou rôle). Vue dans Tessera seulement.
- Journal : alerte et « vu » décrits avec le type et le patient (selon la désignation réglée).
- Nouveaux tests (alertes, réunions, Mon agenda, fourniture des échéances JLD ; 209 au vert) ; écrans vérifiés dans Chrome.

## 0.8.4 — 7 novembre 2026

Agenda : décisions du porteur du 7 novembre 2026 sur les tâches, les check-lists et la répétition.

- **Retirer cette date et les suivantes** : arrête la répétition d'un événement à partir d'une date (les dates précédentes sont gardées), à côté de *Retirer cette date*.
- **Deux niveaux de tâches**, chacun avec ses droits :
  - *tâche du service*, créée par les rôles qui règlent les tâches (cadre par défaut) : les autres rôles la cochent et, avec l'accès « Ajuster les tâches du service » (IDE et cadre par défaut), l'**ajustent** dans les limites du réglage : **agent affecté** à une date ou à certains jours de la répétition (affichage « → nom » dans l'agenda, bouton *Affecter*), et si l'établissement le permet heure et précision ; **seuls les rôles qui règlent les tâches la suppriment** ;
  - *tâche de l'équipe*, créée par un agent (accès « Tâches de l'équipe » : IDE, AS, secrétaire, cadre) : modifiable et supprimable par toute l'équipe ; ponctuelle seulement, sauf réglage.
  - Contrôles faits avant l'enregistrement (une saisie de l'équipe ne peut ni modifier ni supprimer une tâche du service) ; réglages dans *Administration → Agenda* ; onglet *Tâches du service* ouvert à qui a l'un des trois accès.
- **Délai d'alerte pour chaque point de check-list** (jour même, veille, 2, 3, 5, 7 ou 14 jours avant, ou sans alerte). Modèle « Sortie du patient » fourni : infirmier libéral prévenu 2 jours avant ; rendez-vous au centre médico-psychologique et transport la veille ; lettre de sortie et ordonnance le jour même. Point non coché à sa date : « en retard » sur l'élément et dans sa check-list. Les alertes de l'agenda (sous-étape suivante) reprendront ces points.
- Nouveaux tests (délais, tâches du service et de l'équipe, ajustement, contrôles par la session ; 207 au vert) ; écrans vérifiés dans Chrome.

## 0.8.3 — 7 novembre 2026

Étape 6 (module Agenda), troisième sous-étape : **tâches, absences, répétition et check-lists**. Décisions du porteur du 7 novembre 2026.

- **Icône** : mosaïque de neuf tesselles, sans initiales (« TS » est trop connoté en psychiatrie) ; l'en-tête affiche l'icône.
- **Onglet « Tâches du service »**, affiché seulement à qui a l'accès « Régler les tâches » (cadre par défaut) : tâches ponctuelles ou récurrentes (chaque jour, certains jours, chaque mois, jusqu'à une date), heure facultative, précision, pour certains rôles ou toute l'équipe. Elles apparaissent chaque jour dû dans l'agenda ; l'agent les coche « faites » (nom et heure gardés).
- **Absences** : *+ Absence* dans l'agenda ; chacun saisit les siennes, le cadre celles de l'équipe ; **motif facultatif** (« non précisé » possible) ; affichées dans l'agenda ; un professionnel prévu sur un élément pendant son absence est signalé.
- **Répétition d'un événement** : chaque jour, chaque semaine (jours choisis), chaque mois, jusqu'à une date ou sans fin ; même heure locale au changement d'heure ; *Retirer cette date* pour une seule occurrence.
- **Check-list d'un événement** (ex. sortie d'un patient : lettre de sortie, ordonnance, infirmier libéral, rendez-vous au centre médico-psychologique, transport) : modèles réglables dans *Administration → Agenda*, points libres ; points cochés pour chaque date (qui, quand) ; avancement affiché sur l'élément (« Check-list : 1/5 »).
- Nouveaux types d'événements : sortie ou permission, autre événement.
- Accès de l'Agenda revus : « Planifier » (événements), « Régler les tâches » (nouveau), « Cocher les tâches faites et les check-lists ».
- Nouveaux tests (répétition, changement d'heure, check-list, tâches dues, absences ; 204 au vert) ; écrans vérifiés dans Chrome (dont l'onglet masqué pour l'AS).

## 0.8.2 — 7 novembre 2026

Décisions du porteur du 7 novembre 2026 sur l'Agenda et le nom de l'application.

- **Tessera Santé** : nouveau nom affiché dans l'en-tête, l'onglet du navigateur, l'application installée (icône « TS ») et *À propos* (présentation de la plateforme et de ses modules ; liens vers le dépôt `rodtrip2/tessera-sante` et ses formulaires de signalement, ajoutés au dépôt).
- Élément d'un autre service concernant un patient du service : lecture seule par défaut, **modification permise par un réglage** (*Administration → Agenda*) ; le service du patient peut **toujours ajouter un commentaire** (tout agent de l'Agenda, information d'organisation sans donnée clinique ; retrait par annulation depuis le journal).
- **Types d'alertes par service** : la liste de l'établissement s'applique à tous les services, sauf à ceux qui ont leur propre liste.
- Nouveau test (commentaire sans accès particulier, listes par service ; 202 au vert) ; commentaire, réglages et nouveau nom vérifiés dans Chrome.

## 0.8.1 — 7 novembre 2026

Étape 6 (module Agenda), deuxième sous-étape : **agenda du service**. Besoins complétés par le porteur le 7 novembre 2026 (types d'alertes paramétrables, patient suivi par un autre service).

- Onglet *Agenda* : vues jour et semaine, navigation (précédent, aujourd'hui, suivant), filtre par type. *+ Nouveau* (accès « Planifier ») : accompagnement, activité thérapeutique ou réunion ; intitulé, date, heures de début et de fin, lieu, service, patients du service (recherche), professionnels prévus (comptes du service ou nom libre). Modification et suppression depuis l'élément.
- Patient suivi par un autre service : l'accompagnement ou l'activité d'un service B qui concerne un patient hospitalisé dans le service A s'affiche dans l'agenda de A, marqué du nom de B, en lecture seule et avec les seuls patients de A.
- Patients désignés selon le réglage de l'établissement : initiales par défaut, ou aucune, IPP, nom complet.
- *Administration → Agenda* : identité affichée ; types d'alertes (« À voir par le médecin », psychologue, service social, rendez-vous à organiser, information à transmettre), modifiables, à compléter par l'établissement ; « Autre » toujours proposé à la saisie. Réglage `agenda` au journal du socle (export des réglages, jeu de formation, libellé du journal).
- Les alertes de l'Agenda deviennent génériques (saisie `ALERTE` avec son type) ; leurs écrans viennent avec la sous-étape 4.
- Nouveaux tests (éléments de la période, autre service, identité, réglages ; 201 au vert) ; vues, saisie, élément d'un autre service et réglages vérifiés dans Chrome.

## 0.8.0 — 7 novembre 2026

Étape 6 (module Agenda), première sous-étape : **plusieurs modules affichés** et **module Agenda déclaré**. Besoins de l'Agenda et décisions du porteur consignés dans `docs/architecture.md` § 7 bis.

- Onglet *Accueil* et liste *Module* dans l'en-tête dès que deux modules sont ouverts à l'agent ; le module choisi est retenu sur le poste. Les onglets *Patients*, *Journal* et *Administration* restent communs.
- Module *Agenda du service* : journal (`modules\agenda\`) et clé propres, activation par service, accès dans *Rôles et accès* (consulter ; planifier ; cocher les tâches faites ; alertes « à voir par le médecin » ; absences de l'équipe). Chacun peut saisir ses propres absences. Accès par défaut proposés : IDE (planifier, tâches, alertes), AS (tâches, alertes), secrétaire (planifier, tâches), cadre (tout). Un rôle créé par l'établissement n'entre dans l'Agenda que si un accès lui est coché ; sinon il n'en reçoit pas la clé.
- Droits d'une saisie décidés par le module qui la déclare ; services visibles selon le module affiché ; libellés du journal propres à l'Agenda.
- Onglet *Agenda* : éléments à venir (les écrans de planification arrivent aux sous-étapes suivantes).
- Nouveau test `tests/agenda.test.js` (200 au vert) ; accueil, changement de module, journal et *Rôles et accès* vérifiés dans Chrome.

## 0.7.0 — 7 novembre 2026

Étape 5 (module Patients) terminée : **reprise de l'historique sur les deux modules**.

- Imports du registre et du classeur : fiches patient dans le journal de Patients, mesures dans celui d'Isocont, en deux lots liés (annulés et rétablis ensemble) ; registre et calculs identiques à ceux d'un import en un seul lot (vérifié par test). Relancer l'import ne crée pas de doublon.
- Les fiches créées par la reprise de l'historique sont marquées comme importées : la liste du DPI importée ensuite les complète (rattachement par l'IPP ; séjour, chambre et lit, sexe, prénom). Ordre conseillé : historique, puis liste du DPI.
- Droit d'accès : l'export réunit la fiche complète (nom de naissance, sexe, médecins, référents), les séjours, les modes d'hospitalisation, les changements datés et les mesures.
- Durée de conservation : calculée sur la dernière activité dans tous les modules (fin de la dernière mesure, sortie du dernier séjour) ; un séjour en cours retient le patient. Signalement seulement, aucune suppression.
- Nouveau test de bout en bout (registre, puis liste du DPI, relance, conservation ; 197 au vert) ; export du droit d'accès vérifié dans Chrome.

## 0.6.4 — 7 novembre 2026

Étape 5 (module Patients), quatrième sous-étape : **import de la liste des patients exportée du DPI**.

- Onglet *Patients → Importer la liste du DPI…* (accès « Fiches patient ») : fichier CSV ou Excel lu sur le poste, jamais copié sur le partage.
- Colonnes proposées d'après leur titre et modifiables ; « Non fourni par l'export : à renseigner dans Tessera » pour un champ sans colonne (jamais modifié par l'import). Colonnes découpées : « Nom prénom » (règles validées pour l'export de Sillage : nom de naissance après « Né » / « Née », nom d'usage, prénom) et « Loc. » (chambre et lit). Le médecin responsable et les commentaires ne sont jamais proposés.
- Unités de l'export rattachées aux services (ou écartées), valeurs du sexe à faire correspondre.
- Aperçu : nouveaux patients, fiches et séjours mis à jour, valeurs corrigées dans Tessera gardées (écart signalé), doublons possibles à confirmer (réadmission sans IPP), découpages du nom à vérifier et corriger, lignes en erreur, patients absents de la liste (sortie proposée, jamais appliquée d'office).
- Fiche retrouvée par l'IPP, puis par le numéro de séjour ; un second import identique n'enregistre rien.
- Enregistrement en un lot annulable (journal du module Patients) ; modèle d'import mémorisé (établissement ou service ; noms de colonnes et correspondances, aucune donnée de patient), dans l'export des réglages.
- Nouveaux tests (`tests/import-patients.test.js` ; 196 au vert) ; import d'un fichier fictif en Windows-1252 vérifié dans Chrome.

## 0.6.3 — 7 novembre 2026

Étape 5 (module Patients), troisième sous-étape terminée : **fiche commune complète et séjours**.

- Fiche patient : nom d'usage et nom de naissance, sexe, médecins de 1re et 2e ligne, référents soignants (comptes du service ou nom libre). Chaque changement de médecin, de référents, de protection, du statut de détenu ou de service est gardé avec sa date.
- Séjours successifs : numéro de séjour (IEP), entrée, sortie, unité, chambre et lit ; la liste des patients montre le séjour en cours.
- Onglet *Patients* : *+ Nouvelle fiche* pour un patient sans mesure ; bouton *Fiche* ouvert à tous (lecture seule sans l'accès « Fiches patient ») ; *Mode* réservé aux services de psychiatrie.
- *Administration → Établissement et services → Fiche patient par service* : service de psychiatrie (par défaut ; sinon ni mode d'hospitalisation ni case « patient détenu » sur la fiche, et « Médecin » au lieu de « Psychiatre »), libellés des médecins modifiables. Réglage `fichePatient` (journal du socle, export des réglages, jeu de formation, libellé du journal).
- Journal : libellés des nouveaux champs et des séjours.
- Nouveaux tests (champs, séjours, fusion des séjours, réglages par service, droits ; 191 au vert) ; création d'une fiche, d'un séjour et réglage vérifiés dans Chrome.

## 0.6.2 — 7 novembre 2026

Étape 5 (module Patients), troisième sous-étape, première partie : **droits de la fiche patient et onglet en tête**. Décisions du porteur du 7 novembre 2026.

- Créer ou corriger une fiche patient : IDE, secrétaire et cadre par défaut. **L'AS ne crée plus de fiche** : dans la fenêtre *Nouvelle mesure*, elle choisit une fiche existante ; si la date de naissance manque, un IDE, la secrétaire ou le cadre la complète. La secrétaire peut désormais créer et corriger les fiches (onglet *Patients*). Réglable dans *Rôles et accès* (accès « Fiches patient : créer et corriger »).
- Le mode d'hospitalisation reste saisi avec la mesure : il passe dans l'accès « Début et fin des mesures, changement de lieu, mode d'hospitalisation ». Un rôle créé par l'établissement qui avait l'accès aux fiches sans celui des mesures ne saisit plus le mode.
- La fiche suit le patient lors d'un transfert, même sans le droit de corriger les fiches.
- L'onglet *Patients* appartient au module Patients et s'affiche en tête de la barre d'onglets.
- Tests mis à jour (189 au vert) ; fenêtre *Nouvelle mesure* vue avec le rôle AS dans Chrome.

## 0.6.1 — 7 novembre 2026

Étape 5 (module Patients), deuxième sous-étape : **la fiche patient est tenue par le module Patients**. Aucun changement de calcul : registre, cumuls et échéances identiques.

- Isocont ne reconstitue plus la fiche : il lit à la volée les fiches calculées par Patients (identité, protection, détenu, service, modes d'hospitalisation, fiches fusionnées).
- Historique daté, jamais écrasé : chaque changement de protection juridique, du statut de détenu et du service est gardé avec sa date ; il figure dans l'export du droit d'accès (« Changements de la fiche »).
- Imports et jeu de démonstration : rangés en un lot par journal (réglages communs, fiches patient, mesures), liés. Annuler l'un des lots depuis le journal annule les autres ; « Rétablir » les rétablit ensemble. Le journal indique les lots liés.
- Nouveaux tests (lots liés, annulation et rétablissement conjoints, historique daté, fourniture lue par Isocont ; 189 au vert) ; création d'une mesure pour un nouveau patient vérifiée dans Chrome (fiche et mode dans le journal de Patients, mesure dans celui d'Isocont).

## 0.6.0 — 7 novembre 2026

Étape 5 (module Patients), première sous-étape : **journal et clé propres au module Patients**. Aucun changement à l'écran pour les agents.

- Nouveau module de référence *Patients* (`module-patients.js`) : les saisies de la fiche patient (création et correction, mode d'hospitalisation, fusion de fiches) sont écrites dans son propre journal (`modules\patients\`), chiffrées par sa propre clé. Isocont les lit à la volée et calcule registre, cumuls et échéances comme avant.
- La clé de Patients est remise à qui a droit à Isocont (et à l'administrateur) ; retrait du droit à Isocont : nouvelle génération de la clé de Patients aussi. Un compte sans droit à Isocont ne lit plus les fiches.
- Dossier créé avant cette version : la clé de Patients est créée à la connexion de l'administrateur ; en attendant, les fiches s'écrivent dans le journal d'Isocont, comme avant, et restent lues ensuite.
- Registre des modules : ordre de chargement (Patients avant Isocont), module de chaque type de saisie, modules dépendants, dépendance circulaire refusée.
- *Modules activés par service* : les modules de référence n'y figurent pas (ils suivent les modules qui en dépendent).
- Restent dans le journal d'Isocont jusqu'à la sous-étape suivante : les imports et le jeu de démonstration (enregistrés en un lot).
- Nouveau test `tests/patients-journal.test.js` (187 au vert) ; vérification dans Chrome.

## 0.5.0 — 7 novembre 2026

Étape 4 (trousseau) terminée : **attestation du coffre**, renouvellement des clés après une restauration, option « compromission ». Décisions du porteur du 7 novembre 2026 : un agent qui garde un accès en écriture au partage fait partie de la menace couverte ; renouvellement obligatoire après une restauration ; bouton pour tout renouveler.

- Le coffre est signé par l'administrateur à chaque modification (parties publiques des agents, générations et empreintes des clés, droits des comptes, compteur). L'empreinte de la clé de signature est gardée dans chaque emballage, protégé par le mot de passe, la clé de sécurité ou le code de secours.
- Chaque agent vérifie la signature à l'ouverture de sa session et n'accepte que les générations attestées : une fausse génération glissée dans le coffre est ignorée. Connexion refusée sur un coffre modifié hors de l'outil.
- Avant toute remise de clé, l'administrateur vérifie les comptes (rôles, services, activité), les clés personnelles et la clé de secours : un rôle ajouté ou une clé personnelle substituée hors de l'outil bloque toute remise. Une clé personnelle créée par l'agent lui-même porte une preuve de continuité.
- Version antérieure du coffre recopiée : détectée par les postes qui ont vu une version plus récente et par l'historique du coffre.
- *Comptes et sécurité → Intégrité du coffre* (et bandeau rouge pour l'administrateur) : état attesté, anomalies, réparations : *Renouveler les clés*, *Nouvelle clé personnelle* d'un compte, *Nouveau code de secours*, *Remettre la dernière version attestée*.
- Après toute restauration du coffre (historique, copie sous scellé, copie complète) : les agents ne se connectent pas tant que l'administrateur n'a pas renouvelé toutes les clés (nouvelles clés maîtresses, génération au-dessus de toute génération déjà employée ; les saisies existantes restent lisibles).
- *Tout renouveler* en cas de compromission : clés, clés d'attestation, code de secours, nouvelle clé personnelle et mot de passe provisoire pour chaque compte (l'administrateur garde le sien), fiches de remise.
- Dossiers d'essai d'avant 0.5.0 : attestation établie à la connexion d'un administrateur.
- Journal : libellés des traces du trousseau (génération, passage au trousseau, attestation, renouvellement, compromission) ; une trace de passage au trousseau ne fait plus échouer l'affichage de sa ligne.
- Nouveau test `tests/attestation.test.js` (183 au vert) ; panneau, réparation et compromission vérifiés dans Chrome.

## 0.4.5 — 7 novembre 2026

Étape 4 (trousseau) : **corrections après une relecture indépendante** du code des clés.

- Un compte temporaire arrivé à expiration est traité comme désactivé pour les clés (nouvelle génération, plus de remise) ; la connexion par clé de sécurité est refusée pour un compte expiré ou désactivé.
- Chaque changement de son mot de passe crée une nouvelle clé personnelle : l'ancienne, même copiée, n'ouvre plus les clés remises ensuite. Les clés de sécurité de l'agent sont alors retirées ; l'écran de changement de mot de passe le signale.
- Retrait de sa propre clé de sécurité : le mot de passe est redemandé et la clé personnelle renouvelée (une clé perdue puis retrouvée n'ouvre plus rien). La clé d'un autre agent se retire en réinitialisant son mot de passe.
- Avant chaque écriture du coffre, le trousseau du poste est confronté au coffre relu : clés changées entre-temps → trousseau rouvert ; clé personnelle retirée ou remplacée → verrouillage. Une écriture interrompue ne laisse plus de clé à moitié installée.
- La génération courante d'une clé ne recule jamais ; une enveloppe illisible n'empêche plus d'ouvrir les autres.
- Copie sous scellé signalée « à refaire » aussi quand une clé maîtresse a changé.
- Point ouvert, à trancher par le porteur : signature (attestation) du coffre par l'administrateur, contre un agent qui garderait un accès en écriture au partage (`docs/architecture.md` § 4).
- Nouveau test `tests/trousseau-revue.test.js` (173 au vert) ; retrait d'une clé vérifié dans Chrome.

## 0.4.4 — 7 novembre 2026

Étape 4 (trousseau), quatrième sous-étape : **remise et retrait des clés selon les droits**. Un droit = une clé est désormais effectif.

- La clé d'Isocont n'est remise qu'aux comptes qui ont un rôle d'Isocont et au moins un service où le module est activé (cadre et administrateur selon les règles d'activation ; l'administrateur a toujours toutes les clés). Un agent sans cette clé ne lit pas le journal d'Isocont et en est informé ; les réglages communs (services, établissement) restent lisibles.
- Retrait d'un rôle, désactivation d'un compte, module désactivé pour les services d'un agent : nouvelle génération de la clé concernée, automatique, remise aux seuls détenteurs restants ; l'agent retiré ne lit pas les saisies postérieures, même avec une clé gardée. Retrait du rôle d'administrateur : nouvelle clé maîtresse ; le code de secours lit toujours toutes les générations.
- Premier changement de mot de passe : l'agent crée sa propre clé personnelle, que l'administrateur n'a jamais connue.
- Postes ouverts : trousseau relu quand le coffre change ; accès retiré ou clés renouvelées → verrouillage avec message.
- *Comptes et sécurité* : « Clés à réémettre » liste les comptes au trousseau incomplet, avec réémission.
- Défaut trouvé et corrigé pendant le développement (jamais publié) : une copie de travail du trousseau partageait les octets des clés et pouvait les effacer. Garde-fou ajouté : une clé aux octets tous nuls est refusée.
- Nouveau test `tests/trousseau-droits.test.js` (166 au vert) ; vérification dans Chrome.

## 0.4.3 — 7 novembre 2026

Étape 4 (trousseau), troisième sous-étape : **migration d'un coffre version 1**.

- *Administration → Comptes et sécurité* : panneau « Protection des données : passage au trousseau de clés » pour un dossier encore protégé par une clé unique (dossiers d'essai, sauvegardes d'Isocont reprises). La fenêtre demande le mot de passe de l'administrateur, le code de secours actuel (facultatif) et la confirmation qu'une copie complète a été faite et essayée.
- Aucune saisie n'est modifiée : l'ancienne clé devient la génération 1 de la clé de plateforme et de la clé d'Isocont ; les saisies à venir utilisent une génération 2 propre à chacune. L'administrateur garde son mot de passe ; les autres comptes actifs reçoivent un mot de passe provisoire (fiches de remise). Code de secours repris s'il est saisi, sinon nouveau code affiché. Clés de sécurité à réenregistrer, copie sous scellé à refaire.
- Un poste resté connecté pendant la migration se verrouille et demande une reconnexion.
- « Revenir à la clé unique » : tant que l'ancien coffre est dans l'historique, l'administrateur peut le remettre en place (les saisies faites depuis la migration deviennent illisibles).
- Tests de migration (dossier fictif de la 0.4.0, code repris ou nouveau, jeu de formation, poste resté connecté, retour arrière) ; parcours complet vérifié dans Chrome.

## 0.4.2 — 7 novembre 2026

Étape 4 (trousseau), deuxième sous-étape : **coffre version 2 et trousseau en mémoire**, sans changement à l'écran.

- Un dossier neuf est créé en coffre version 2 (`trousseau.js`) : clé de plateforme et clé d'Isocont tirées de clés maîtresses, clé personnelle de l'administrateur, clé de secours ouverte par le code de secours. Plus aucune clé de données unique.
- Connexion par mot de passe, YubiKey ou code de secours : ouverture de la clé personnelle (ou de secours), puis des enveloppes. Journal du socle, comptes et préférences chiffrés par la clé de plateforme ; journal d'Isocont par la clé du module ; jeu de formation sous la clé du module ; fichiers au nouvel en-tête « SIC2 ».
- Comptes : clé personnelle créée à la création du compte ; à la réinitialisation par l'administrateur, nouvelle clé personnelle et nouvelles enveloppes ; changement de mot de passe par l'agent sans changer sa clé. Code de secours renouvelé : nouvelle clé de secours, l'ancien code n'ouvre plus rien.
- À ce stade, tous les comptes reçoivent toutes les clés de droit (la remise selon les rôles vient en 0.4.4) ; les administrateurs et la clé de secours reçoivent les clés maîtresses.
- Un coffre version 1 (dossier de la 0.4.0) s'ouvre et s'utilise exactement comme avant jusqu'à sa migration (0.4.3).
- Nouveau test `tests/trousseau-session.test.js` ; vérification dans Chrome, identique à la version précédente.

## 0.4.1 — 7 novembre 2026

Étape 4 du plan d'architecture (trousseau), première sous-étape : **briques de chiffrement**, sans effet à l'écran.

- Décisions du porteur sur le trousseau reportées dans `docs/architecture.md` § 4 (clés maîtresses et clé de secours, nouvelle génération automatique, aucun rechiffrement à la migration, YubiKey de secours conservée, nouvelle paire créée par l'agent).
- `crypto.js` : clés personnelles (paires ECDH P-256, partie privée rouverte non exportable), enveloppes d'une clé pour la partie publique d'un agent (ECDH éphémère, HKDF-SHA-256, AES-GCM, liées à leur contexte), générations tirées d'une clé maîtresse, en-tête de fichier « SIC2 » portant le numéro de génération (fichiers actuels lus comme génération 1). Les emballages par mot de passe, code de secours et clé de sécurité peuvent emballer la partie privée d'une clé personnelle.
- Nouveau test `tests/trousseau-crypto.test.js` ; briques vérifiées aussi dans Chrome.

## 0.4.0 — 7 novembre 2026

**Étape 3 du plan d'architecture terminée** : comptes et services au socle, activation des modules par service.

- **Modules activés par service** (*Administration → Établissement et services*, nouveau panneau) : l'administrateur coche, service par service, les modules activés. Réglage enregistré au journal du socle, annulable. Sans réglage, le module est activé pour tous les services (comportement d'origine).
- **Service où le module est désactivé** : données conservées ; aucune saisie possible (refus expliqué) ; consultation par le cadre de santé et l'administrateur seulement, le service étant marqué « consultation seule » dans la liste de l'en-tête ; les autres agents ne le voient plus. Un agent dont tous les services sont désactivés en est informé.
- Dès qu'un module est désactivé pour un service, un service créé ensuite est à activer dans le panneau.
- Règles au socle (`droits.js`), services sur lesquels agit une saisie déclarés par le module (`saisies.cibles`).
- Tests : activation, services visibles, refus des saisies, consultation par l'encadrement, réactivation.

## 0.3.1 — 7 novembre 2026

Étape 3 du plan d'architecture, première partie : **journal du socle et rangement par journal**, sans changement de fonctionnement à l'écran.

- **Rangement** : `socle\` (journal du socle) et `modules\isocont\` (journal d'Isocont, jeu de formation dans `modules\isocont\formation\`), chacun avec ses saisies, ses repères d'intégrité, ses instantanés et sa quarantaine. Plus rien n'est écrit à la racine en dehors du coffre, des préférences et des exports.
- **Aiguillage des saisies** : traces des comptes et des clés, prises d'acte d'intégrité et réglages communs (établissement, services, rôles) au journal du socle ; annulation dans le journal de la saisie visée ; tout le reste au journal du module. L'état d'Isocont se reconstitue à partir des deux journaux.
- **Intégrité journal par journal** : chaînage et repères propres à chaque journal ; une prise d'acte ne couvre que le journal concerné ; chemins complets affichés pour le service informatique.
- **Copies, réparation, quarantaine, dossier de secours, déplacement** : adaptés au rangement par journal. Une copie de sauvegarde d'Isocont (`evenements\` à la racine) se restaure dans `modules\isocont\`.
- Nouveau test `tests/journaux.test.js` ; tests de session adaptés au nouveau rangement (chemins seulement).
- Vérification dans Chrome, comparée à Isocont 1.67 : écrans, saisies, journal, administration et rôles identiques ; rangement et intégrité contrôlés dans le stockage de démonstration.

## 0.3.0 — 7 novembre 2026

**Étape 2 du plan d'architecture : contrat de module et registre des modules**, sans changement de fonctionnement.

- `modules.js` (socle) : registre des modules. Chaque module déclare son contrat (identité, accès, droits, saisies, réglages, onglets, migrations, formation, fournitures, besoins), contrôlé à la déclaration ; son fichier d'interface y ajoute ses vues, les libellés du journal et ses panneaux d'administration. Le registre signale les besoins non satisfaits et les migrations à faire.
- `module-isocont.js` : contrat d'Isocont. La fourniture `isocont.echeancesJLD` (v1) est décrite ; son calcul sera branché avec l'Agenda (étape 6). Aucun besoin tant que le module Patients n'existe pas.
- `droits.js` devient un moule : le socle porte les règles des rôles, des accès et de la visibilité du journal ; les accès cochables, les rôles fournis et leurs droits historiques sont des données d'Isocont (`model.js`).
- La session, la coquille (onglets, vues, journal, administration), *Rôles et accès*, l'export des réglages et le mode formation lisent le contrat du module au lieu du modèle d'Isocont.
- Nouveau test `tests/modules.test.js` : contrat d'Isocont identique à ce qu'exposait le modèle, contrats incomplets refusés, besoins satisfaits par un faux fournisseur, migrations.
- Vérification dans Chrome, comparée à Isocont 1.67 : vues, fenêtres, journal, administration (démonstration et formation), aperçu de chaque rôle et modification d'un rôle identiques.

## 0.2.0 — 7 novembre 2026

**Étape 1 du plan d'architecture terminée** (découper sans changer le comportement).

- **Administration** : la coquille garde le cadre (sous-onglets) et les éléments communs (comptes, rôles, moyens de déblocage, choix du dossier, mode formation, établissement et services, dossier des exports, sauvegardes, réglages, à propos). Les panneaux d'Isocont (appellation des lieux, surveillance, tiers, organisation JLD, règles et pauses, alertes, cas particuliers, registre et statistiques, décompte JLD, reprise des données, archive annuelle) passent dans `ui-isocont.js`, que la coquille lit par `SIC.ui.admin`, dans le même ordre qu'avant.
- Bilan du découpage : `model.js` → `noyau-journal.js`, `droits.js`, `exports-rangement.js` + modèle d'Isocont ; `session.js` → session du socle (un seul point d'appel au module) ; `ui.js` → coquille + `ui-isocont.js` (vues, fenêtres, libellés du journal, panneaux d'administration).
- Vérification dans Chrome, comparée à Isocont 1.67 : chaque sous-onglet de l'administration identique (données de démonstration et mode formation), réglage enregistré depuis un panneau déplacé.

## 0.1.4 — 7 novembre 2026

Étape 1 du plan d'architecture, découpage de l'interface (deuxième bloc d'écran).

- **Journal** : l'affichage (liste, conflits à arbitrer, annulation et rétablissement) reste dans la coquille ; les libellés des saisies d'Isocont (résumés, colonne « Action », effet d'une annulation) passent dans `ui-isocont.js`, que la coquille lit par `SIC.ui.journal`.
- **Correction (défaut de la 0.1.3)** : l'export du registre en PDF et en CSV depuis l'onglet *Registre* ne se faisait plus (aide `exporter` non reprise dans `ui-isocont.js`). Nouveau test `tests/interface-noms.test.js` : tout nom de la coquille employé par un fichier d'interface d'un module doit y être importé.
- Vérification dans Chrome, comparée à Isocont 1.67 : journal, fenêtre d'annulation, annulation enregistrée et export du registre identiques.

## 0.1.3 — 7 novembre 2026

Étape 1 du plan d'architecture, découpage de l'interface (premier bloc d'écran), sans changement de fonctionnement.

- `ui-isocont.js` (module Isocont) : tableau de bord, mesures, JLD, surveillance, registre et fenêtres de saisie (nouvelle mesure, fin, pause, reprise, tiers, JLD, détail, lieu, correction, proposition, professionnels), sortis de `ui.js`. Les vues sont déclarées auprès de la coquille (`SIC.ui.vues`), comme l'étaient déjà *Patients* et *Statistiques*.
- `ui.js` garde la coquille : outils d'affichage, accueil, connexion, en-tête, onglets, fenêtres, exports, thème ; le journal et l'administration seront découpés aux blocs suivants.
- Vérification dans Chrome : écrans et fenêtres identiques à Isocont 1.67, saisie enregistrée normalement.

## 0.1.2 — 7 novembre 2026

Étape 1 du plan d'architecture, deuxième découpage, sans changement de fonctionnement.

- `exports-rangement.js` (socle) : dossier des exports, sous-dossier par service, chemin Windows, conservation et purge, sortis du modèle d'Isocont.
- `session.js` devient la session du socle : droits, journal et exports viennent des fichiers du socle ; la reconstitution de l'état et les réglages par défaut passent par un seul point d'appel au module (`moduleActif()`, le modèle d'Isocont jusqu'au registre des modules de l'étape 2).

## 0.1.1 — 7 novembre 2026

- **Correction : ordre des saisies enregistrées dans la même milliseconde.** À horodatage égal, les saisies étaient classées par leur identifiant, dont la fin est aléatoire : plusieurs saisies enregistrées d'un coup par un même agent (début puis fin d'une mesure, pause d'un isolement et de sa contention, transfert de plusieurs mesures) pouvaient être appliquées dans le désordre, une saisie pouvant alors être ignorée. Elles suivent désormais le chaînage (chaque saisie passe après celle qu'elle cite). Défaut hérité d'Isocont 1.67, révélé par un test qui échouait environ une fois sur dix ; nouveau test `tests/noyau-journal.test.js`.

## 0.1.0 — 7 novembre 2026

Première version de Tessera Santé, sans changement de fonctionnement par rapport à Isocont 1.67.

- **Reprise du code d'Isocont** : application, tests et outils du kit repris à l'identique du dépôt `rodtrip2/Suivi-mesures-isocont` (version 1.67.0, commit 7064f81). L'historique des deux dépôts est relié : le parcours de chaque fichier repris reste consultable depuis Tessera.
- **Étape 1 du plan d'architecture, premier découpage** (`docs/architecture.md` § 11) : le modèle est séparé en trois fichiers.
  - `noyau-journal.js` (socle) : ordre des saisies, lots, annulations et rétablissements, chaînage, conflits, prises d'acte d'intégrité. Aucune règle métier : le module fournit son état initial et l'application de ses saisies.
  - `droits.js` (socle) : rôles, accès, services visibles, visibilité du journal et des onglets.
  - `model.js` : modèle d'Isocont, avec la même interface qu'avant ; les 139 tests repris passent sans modification.
- Numérotation propre à Tessera à partir de 0.1.0 (Isocont s'arrête à 1.67.0).


