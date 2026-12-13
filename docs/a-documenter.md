# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 26 novembre 2026 (version 0.95.1) : le contenu des versions 0.89.0 à 0.95.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## Version 0.96.0 — présentation de l'interface, barre des modules (12 décembre 2026)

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

## Version 0.96.1 — publication par demande de fusion, tests sur GitHub (12 décembre 2026)

Décisions du porteur du 12 décembre 2026 : tests faits au maximum sur GitHub pour économiser les crédits ; « pour le moment », publication directe depuis `main`, chaque modification arrivant par une demande de fusion validée par le porteur en « Squash and merge » ; commits des branches toujours signés au nom du porteur ; la 0.96.0 publiée en production par la première demande de fusion.

**Fichiers** : `.github/workflows/ecrans.yml` (tâche « ecrans » exigée pour fusionner : parcours des écrans sur chaque demande de fusion, captures en artefact « captures-ecrans » gardées 14 jours), `.github/workflows/pages.yml` (production = `main` tant que la variable `PRODUCTION_DEPUIS_MAIN` ne vaut pas `non` ; pas d'approbation de l'environnement « publication-stable » dans ce mode), `CLAUDE.md` § 6 (procédure), réglages du dépôt (fusion par « Squash and merge » seulement, branche supprimée après la fusion, titre et description de la PR repris dans le commit).

**À mettre à jour**
- `docs/fiche-technique.md` (publication et garde-fous : constat S2 de l'audit, environnement « publication-stable ») : la validation de la demande de fusion par le porteur remplace l'approbation de l'environnement ; les branches `stable` et `beta` sont en sommeil ; la règle « signature vérifiée » de `main` est satisfaite par le commit de fusion signé par GitHub.
- `docs/architecture.md` (publication, trois versions) et kit (guide de mise à jour, adresses des versions) : une seule version publiée pour le moment.
- Règle « Branches publiées » complétée par le porteur le 12 décembre 2026 : demande de fusion obligatoire (fusion par « squash » seulement, sans approbation exigée) et réussite des tâches « tests » et « ecrans » pour `main` (ainsi que `stable` et `beta`) ; parcours des écrans déplacé dans le flux `ecrans.yml` pour qu'une tâche sautée ne compte pas comme réussie.
- `CHANGELOG.md` : entrée 0.96.1.

## Version 0.97.0 — préparation au post-quantique (12 décembre 2026)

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

## Version 0.98.0 — enveloppes hybrides, étape 1 (12 décembre 2026)

Décisions du porteur du 12 décembre 2026 : PQ-4 retenu avec une bibliothèque externe ; PQ-5 (signatures hybrides) et ANS-1 (second facteur obligatoire) mis de côté.

**Fichiers** : `app/vendor/noble-ml-kem-1024.js` et `app/vendor/LICENSE-noble-post-quantum.txt` (nouveaux), `scripts/bibliotheque-pq.sh` (nouveau), `app/index.html` (chargement avant `crypto.js`), `app/js/crypto.js` (`envelopperHybride`, `ouvrirEnveloppe` avec paire ML-KEM, `paireKEM`, `nouvelleGraineKEM`, `graineKEMDepuisOctets`, paquet `ANC2`), `tests/enveloppes-hybrides.test.js`, `docs/cryptographie.md` (à jour).

**À mettre à jour**
- `docs/fiche-technique.md` : exception au principe « aucune bibliothèque externe » (conditions, empreinte, script), enveloppes hybrides « en cours » ; phrase « aucun script externe » à préciser (fichier tiers copié dans l'application, aucun chargement extérieur).
- `docs/architecture.md` § 4 : enveloppes hybrides, paquet `ANC2`.
- Page « À propos » éventuelle : mention du composant tiers sous licence MIT (déjà dans `NOTICE`).
- Kit, fiche du responsable de la sécurité informatique : avis sur l'exception (bibliothèque non auditée de façon indépendante, emploi hybride).

**Points à valider** : responsable de la sécurité informatique — fichier tiers ML-KEM et ses conditions (avant l'activation de l'étape 2).

## Version 0.99.0 — chiffrement post-quantique des clés des modules (13 décembre 2026)

Décision du porteur du 12 décembre 2026 (PQ-4 avec bibliothèque externe), suite de 0.98.0.

**Fichiers** : `app/js/validations.js` (fonction `chiffrement-post-quantique`, interlocuteur : responsable de la sécurité informatique, livrée désactivée), `app/js/trousseau.js` (`nouvelleCle`, `fiche`, `destinataire`, `aMettreAJour` ; `creerCoffre`, `nouvelAgent`, `nouveauSecours`, `migrerCoffre` avec option `pq` ; `ouvrir` avec la paire ML-KEM ; `appliquerDroits` refait en hybride les enveloppes d'un détenteur équipé, `res.hybrides`), `app/js/attestation.js` (état `kem` : empreintes des parties publiques ML-KEM, clé de secours comprise ; preuves de continuité couvrant la nouvelle partie ML-KEM ; contrôles de l'administrateur), `app/js/session.js` (`pq`, graine de la session gardée à chaque nouvel emballage — ancre, clé de sécurité —, installée avec la partie privée, effacée au verrouillage ; création des comptes, comptes d'intervenants, réinitialisation et changement de mot de passe, « Tout renouveler », code de secours, remise de la dernière version attestée), `tests/post-quantique-trousseau.test.js`.

**À mettre à jour**
- `docs/architecture.md` § 4 : partie publique ML-KEM, état attesté `kem`, preuve de continuité étendue, enveloppes hybrides refaites par l'administrateur.
- `docs/fiche-technique.md` : mécanisme « existant » (désactivé par défaut) ; procédure conseillée : activer, laisser les agents s'équiper (changement de mot de passe) ou « Tout renouveler » directement.
- Kit, fiche du responsable de la sécurité informatique et onglet Validations : avis demandé (composant tiers, taille du coffre, limites : messages et documents pas encore concernés, signatures toujours classiques — PQ-5 mis de côté).
- Guide de l'administrateur : « Tout renouveler » après activation pour la meilleure protection.
- Jeu de démonstration : sans objet (le mode démonstration n'emploie pas le coffre réel) ; à confirmer par le porteur.

**Points à valider** : responsable de la sécurité informatique — activation de la fonction.

## Version 0.100.0 — chiffrement post-quantique des contenus réservés à leurs destinataires (13 décembre 2026)

Suite de 0.99.0 (même fonction `chiffrement-post-quantique`, livrée désactivée).

**Fichiers** : `app/js/crypto.js` (`paireKEMDepuisOctets`), `app/js/attestation.js` (`info.pq` ; `coffre.kemGroupes` et état `kemGroupes` pour la génération courante des clés de destinataires, gardés si la fonction est désactivée après usage), `app/js/session.js` (`envelopperGroupe`, `ouvrirGroupe` pour la messagerie, les enveloppes de plusieurs clés et les documents ; `kemGroupesAJour` à la connexion de l'administrateur), `app/js/validations.js` (description), `tests/post-quantique-messages.test.js`.

**À mettre à jour**
- `docs/architecture.md` § 4 et sections Messagerie et Documents : clés de destinataires hybrides.
- `docs/fiche-technique.md`, kit (responsable de la sécurité informatique) : périmètre complet de la fonction (clés des modules et contenus réservés à leurs destinataires) ; taille du coffre (environ 2,1 ko par clé de destinataire).

