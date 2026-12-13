# Inventaire cryptographique de Tessera Santé

*Version 0.100.0, 13 décembre 2026 (lot PQ-1 de l'audit du 15 novembre 2026). Destinataires : responsable de la sécurité informatique (RSSI), service informatique (DSI ou direction du numérique, selon l'établissement), relecteurs du code. À tenir à jour à chaque changement d'algorithme ou de paramètre.*

## 1. Principes

- **Web Crypto, une exception** : les calculs passent par l'interface de chiffrement du navigateur (`crypto.subtle`), mise en œuvre par le navigateur lui-même (`app/js/crypto.js`). **Seule exception (0.98.0, décision du porteur du 12 décembre 2026)** : ML-KEM-1024, que les navigateurs ne proposent pas encore, vient du fichier tiers `app/vendor/noble-ml-kem-1024.js` (§ 5).
- Les calculs se font **sur le poste de l'agent** ; le partage réseau ne reçoit que des fichiers chiffrés et le coffre (parties publiques, enveloppes, emballages, état attesté).
- **Crypto-agilité** (0.97.0, lot PQ-2) : chaque objet indique son algorithme (§ 4), pour en ajouter un sans rechiffrer l'existant ; un algorithme inconnu est refusé, jamais remplacé par un autre.
- Aléa : `crypto.getRandomValues` pour toute clé, sel, vecteur d'initialisation, code de secours et mot de passe provisoire. `Math.random` ne sert qu'à des identifiants d'affichage ou de saisie, qui ne protègent rien.

## 2. Inventaire

| Usage | Algorithme et paramètres | Fichiers | Ce qui est protégé |
| --- | --- | --- | --- |
| Chiffrement des fichiers (journal, coffre, pièces, exports internes) | AES-GCM, clé de 256 bits, vecteur d'initialisation aléatoire de 96 bits, données authentifiées (nom du fichier, génération) ; en-têtes `SIC1` / `SIC2` | `crypto.js` (`chiffrerOctets`) | Confidentialité et intégrité de toutes les données |
| Clés de droit (plateforme, chaque module, générations) | Clé maîtresse aléatoire de 256 bits ; générations tirées par HKDF-SHA-256 | `crypto.js` (`octetsGeneration`), `trousseau.js` | Un droit = une clé ; retrait d'un droit par nouvelle génération |
| Clé personnelle de chaque agent, clé de secours | ECDH P-256 ; en plus, depuis 0.99.0 et fonction activée, ML-KEM-1024 (partie publique `agents[id].kem`, empreinte dans l'état attesté `kem`, couverte par les preuves de continuité) | `crypto.js`, `trousseau.js`, `attestation.js` | Remise des clés de droit |
| Enveloppes (remise d'une clé à un agent, messages et documents réservés à leurs destinataires) | ECDH P-256 éphémère + HKDF-SHA-256 + AES-GCM 256, contexte lié (`alg` : `ecdh-p256`) | `crypto.js` (`envelopper`), `session.js`, `trousseau.js` | Clés de droit et clés de message en transit dans le coffre ou le journal |
| Enveloppes hybrides (0.98.0 ; employées par le trousseau depuis 0.99.0 quand la fonction « chiffrement-post-quantique » est activée) | ECDH P-256 éphémère + ML-KEM-1024 (FIPS 203) ; clé AES-GCM 256 tirée par HKDF-SHA-256 des deux secrets, de l'algorithme, du contexte et de l'empreinte des parties échangées (`alg` : `ecdh-p256+ml-kem-1024`) | `crypto.js` (`envelopperHybride`), `app/vendor/noble-ml-kem-1024.js` | Clés de droit face à un futur ordinateur quantique (« récolter maintenant, déchiffrer plus tard ») |
| Paires ML-KEM-1024 | Graine de 64 octets : aléatoire pour un agent ou la clé de secours, gardée avec sa partie privée dans le paquet emballé (`ANC2`) ; tirée par HKDF-SHA-256 d'une génération de clé de droit pour les paires de groupe | `crypto.js` (`paireKEM`, `graineKEMDepuisOctets`, `paquet`) | Partie privée ML-KEM jamais stockée en clair, indépendante de la clé ECDH |
| Paires de groupe, de rôle, de service (messagerie, documents, coordonnées, tâches) | ECDH P-256 tirée d'une génération de clé de droit (HKDF-SHA-256) ; en plus, depuis 0.100.0 et fonction activée, ML-KEM-1024 tirée de la même génération (`paireKEMDepuisOctets`) : partie publique de la génération courante dans le coffre (`kemGroupes`), empreinte dans l'état attesté (`kemGroupes`) ; enveloppes hybrides, refusées si la partie attestée manque ou diffère | `crypto.js`, `attestation.js`, `session.js` (`envelopperGroupe`, `ouvrirGroupe`) | Écrire à un groupe sans en être membre |
| Mot de passe | PBKDF2-SHA-256, 600 000 itérations, sel aléatoire de 128 bits (`kdf` : `pbkdf2-sha256`) | `crypto.js` (`emballerMotDePasse`) | Partie privée de la clé personnelle |
| Mot de passe provisoire (80 bits d'aléa), code de secours (100 bits) | PBKDF2-SHA-256, 100 000 itérations | `crypto.js` | Idem, clé de secours |
| Clé de sécurité (second facteur) | Secret PRF de la clé (WebAuthn, extension PRF) + HKDF-SHA-256 (`kdf` : `hkdf-sha256`) ; seconde enveloppe autour de celle du mot de passe | `crypto.js` (`creerCleSecurite`, `surEmballer`) | Sans la clé, aucun essai de mot de passe possible sur une copie du coffre |
| Attestation du coffre | ECDSA P-256 / SHA-256 ; ancre = SHA-256 de la clé publique, gardée dans chaque emballage | `attestation.js` | Parties publiques, générations, droits des comptes |
| Droits des comptes dans l'état attesté | HMAC-SHA-256 (clé tirée de la clé d'attestation) | `attestation.js` | Rôles et services sans les écrire en clair |
| Signature des saisies | ECDSA P-256 / SHA-256, paire tirée de la clé personnelle | `signatures.js` | Auteur de chaque saisie du journal |
| Empreintes | SHA-256 | `module-documents.js`, `ui-documents.js`, `ui-clinique.js` ; `scripts/empreintes.mjs` | Intégrité des pièces jointes et de l'application publiée |
| Publication | Commits signés, tests et empreintes bloquants, approbation ; analyse CodeQL (0.97.0) | `.github/workflows/` | Chaîne de publication |

## 3. Solidité face aux menaces connues

- **Intelligence artificielle** : l'avis de l'Agence nationale de la sécurité des systèmes d'information (ANSSI) du 4 décembre 2026 conclut que les travaux récents (réseaux euclidiens) n'ont pas d'effet pratique immédiat ; ils ne concernent ni AES ni les courbes elliptiques. Risques concrets retenus pour Tessera : essais de mots de passe plus rapides (réponse : règle renforcée des mots de passe, 600 000 itérations, second facteur exigible par rôle) et failles du code trouvées automatiquement (réponse : CodeQL, tests d'attaque, relecture extérieure).
- **Ordinateur quantique** : AES-256 et SHA-256 restent solides. **ECDH et ECDSA (P-256 comme P-384) seront cassés.** Risque principal : une copie du coffre et du partage, gardée pour être ouverte plus tard (« récolter maintenant, déchiffrer plus tard ») ; les données de santé et les registres se conservent longtemps. Une signature, elle, ne peut être falsifiée qu'une fois un tel ordinateur disponible.
- **Recommandations de la NSA (CNSA 2.0)** : non applicables à Tessera (systèmes de sécurité nationale américains) ; Tessera n'y est pas conforme (P-256, SHA-256 au lieu de ML-KEM-1024, ML-DSA-87, SHA-384). Référence retenue : l'ANSSI — hybridation post-quantique, migration des systèmes sensibles d'ici fin 2030, paramètres les plus élevés possibles, crypto-agilité.

## 4. Identifiants d'algorithme (0.97.0)

| Objet | Où est l'identifiant | Valeur actuelle | Objet d'avant 0.97.0 |
| --- | --- | --- | --- |
| Enveloppe | champ `alg` | `ecdh-p256` ou `ecdh-p256+ml-kem-1024` (0.98.0, champ `kem` : texte chiffré ML-KEM) | sans champ : lu comme `ecdh-p256` |
| Paquet emballé (partie privée de l'agent) | en-tête | `ANC2` : ancre, graine ML-KEM, partie privée (0.98.0) | `ANC1` : ancre, partie privée |
| Emballage (mot de passe, code de secours) | champ `kdf` | `pbkdf2-sha256` | sans champ : idem |
| Emballage par clé de sécurité | champ `kdf` | `hkdf-sha256` | sans champ : idem |
| Partie publique (texte) | préfixe facultatif `alg:` | aucun (`p256` par défaut) | inchangé |
| Signature (texte) | préfixe facultatif `alg:` | aucun (`ecdsa-p256-sha256` par défaut) | inchangé |
| Fichier chiffré | en-tête | `SIC1`, `SIC2` = AES-GCM 256 | inchangé |

**Fichier tiers ML-KEM** (0.98.0) : `@noble/post-quantum` 0.7.1 (licence MIT, `app/vendor/LICENSE-noble-post-quantum.txt`), réduit à ML-KEM-1024 et rassemblé en un seul fichier par `scripts/bibliotheque-pq.sh`, qui le reproduit à l'identique ; empreinte SHA-384 `c83cf180…bd7d43` vérifiée par `tests/enveloppes-hybrides.test.js`, qui contrôle aussi l'absence d'appel réseau et d'évaluation de code. Version 0.7.1 (août 2026) préférée à la 0.8.0, publiée quatre jours plus tôt. La bibliothèque n'a pas encore été auditée de façon indépendante (relue par son auteur en avril 2026, version 0.6.1) et ne garantit pas un temps de calcul constant ; d'où l'emploi toujours hybride, et un risque faible ici (calculs sur le poste de l'agent, sans serveur à interroger). Changement de version : seulement volontaire, après relecture du changement, avec le script et la nouvelle empreinte.

Les algorithmes par défaut s'écrivent **sans préfixe**, pour que l'état attesté, les ancres et les signatures existantes restent identiques. Un identifiant d'un autre usage est refusé (« algorithme inattendu »). **Règle pour tout algorithme ajouté** : son identifiant entre dans les données authentifiées et dans la dérivation HKDF, pour qu'un identifiant retiré ou modifié ne fasse pas lire l'objet avec un algorithme plus faible ; l'ancre d'une clé déclarée avec un autre algorithme inclut déjà son nom. Registre : `ALGOS` dans `app/js/crypto.js` ; tests : `tests/crypto-agilite.test.js`.

## 5. Plan de migration (lots PQ, fiche d'audit)

1. **Fait en 0.97.0** : identifiants d'algorithme (PQ-2), cet inventaire (PQ-1), analyse CodeQL (PQ-7).
2. **P-384 et SHA-384** pour les nouvelles clés et signatures (PQ-3) : migration par une nouvelle génération et « Tout renouveler » ; gain classique seulement.
3. **Enveloppes hybrides ECDH + ML-KEM-1024** (PQ-4), priorité post-quantique : secret final dérivé des deux ; une faiblesse de l'un ne fait pas tomber l'autre. **Étape 1 faite en 0.98.0** : fichier tiers, enveloppes hybrides, paires ML-KEM, paquet `ANC2`, tests. **Étape 2 faite en 0.99.0 pour les clés de droit** : fonction « chiffrement-post-quantique » de l'onglet « Validations » (responsable de la sécurité informatique), livrée désactivée ; activée, chaque clé personnelle créée (compte, mot de passe changé ou réinitialisé, « Tout renouveler », code de secours) reçoit une paire ML-KEM attestée, et toute enveloppe destinée à un détenteur équipé est hybride (les anciennes sont refaites par l'administrateur). Désactivée après usage : plus de nouvelle paire, les existantes restent employées. **Protection complète** : une fois les agents équipés, « Tout renouveler » (des générations remises jusque-là en enveloppes classiques ont pu être copiées avant). **Étape 3 faite en 0.100.0** : messages, documents et coordonnées réservés à leurs destinataires (clés de destinataires : partie ML-KEM attestée à la connexion suivante de l'administrateur, enveloppes hybrides ; jamais de repli classique si la partie attestée manque ou diffère). Taille : environ 2,1 ko de plus par enveloppe hybride dans le coffre.
4. **Signatures hybrides ECDSA + ML-DSA-87** (PQ-5) : attestation du coffre, puis saisies.
5. **Argon2id** pour le mot de passe (PQ-6).

**Décisions du porteur du 12 décembre 2026** : les enveloppes hybrides (étape 3) se feront **sans attendre l'interface du navigateur**, avec une bibliothèque externe, à ces conditions — fichier unique copié dans le dépôt, version figée, empreinte vérifiée par les tests, toujours en hybride, abandon au profit de l'interface du navigateur dès qu'elle est disponible ; exception au principe « aucune bibliothèque externe » soumise à l'avis du RSSI (fonction de l'onglet « Validations », livrée désactivée). Les signatures hybrides (étape 4) sont **mises de côté** : une signature ne peut être falsifiée qu'une fois l'ordinateur quantique disponible, pas rétroactivement. Argon2id (étape 5) attend l'interface du navigateur (en essai dans Chrome fin 2026). Échéance : fin 2030 au plus tard.

## 6. Limites connues

- L'administrateur détient techniquement toutes les clés ; la consultation tracée repose sur l'application, pas sur la cryptographie.
- Les identifiants des comptes sont en clair dans le coffre (constat S9).
- Les fichiers exportés en clair (CSV, PDF) sortent du coffre : purge à 31 jours et droits du dossier (constat S4).
- Une copie du partage permet des essais de mots de passe hors ligne pour les comptes sans second facteur ; le rendre obligatoire (lot ANS-1) est mis de côté jusqu'aux évolutions du système d'information des établissements (décision du porteur du 12 décembre 2026).
