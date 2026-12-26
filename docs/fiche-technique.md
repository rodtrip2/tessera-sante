# Fiche technique — à l'attention du service informatique et du responsable de la sécurité informatique

*Destinataires : le service informatique (DSI ou direction du numérique, selon l'établissement) et le responsable de la sécurité informatique (RSSI).*

*Tessera Santé — document de travail du 5 novembre 2026. Application web statique, données chiffrées sur un partage réseau de l'établissement. Licence EUPL-1.2. Code source : https://github.com/tessera-sante/tessera-sante*

**À lire d'abord.** Ce document décrit l'**architecture cible** de la plateforme. La colonne ou la mention **« existant »** désigne un mécanisme déjà développé et testé dans le module Isolement et contention (application Suivi-mesures-isocont), repris tel quel par le socle. La mention **« à construire »** désigne un mécanisme défini mais pas encore développé. Les paramètres annoncés pour les éléments à construire pourront être précisés au développement ; la fiche sera alors mise à jour.

## 1. Résumé

| Élément | Choix technique | État |
| --- | --- | --- |
| Type d'application | Page web statique (HTML, CSS, JavaScript), sans serveur applicatif, sans base de données, sans étape de construction | existant |
| Organisation | Un **socle commun** (connexion, comptes, services, droits, chiffrement, stockage, sauvegardes, journal) et des **modules** : Patients, Isolement et contention (Isocont), Agenda du service, Véhicules de l'établissement, Suivi médical, Vue d'ensemble, Demandes de travaux, Messagerie, Salles et bureaux, Informations du service, Équipe, Documents, Congés, Contrôles, Audits internes, Retours sur Tessera, Formations, Heures supplémentaires, Données cliniques, et cinq modules cliniques **livrés désactivés** (Prescriptions et surveillance, Transmissions, Observations médicales, Suivi social, Secours du DPI) | existant : socle commun et contrat de module (registre des modules), module Isocont, module Patients (journal et clé propres, fiche commune et séjours, import de la liste des patients), module Agenda (journal, clé et droits propres, choix du module affiché ; agenda du service, tâches à deux niveaux de droits, absences, répétition, check-lists avec délais, alertes dont les échéances JLD lues à la volée chez Isocont, « Mon agenda »), module Véhicules (journal, clé et droits propres ; parc, prêts, réservations dont la disponibilité est lue à la volée par l'Agenda, signalements), module Suivi médical (journal, clé et droits propres ; présences médicales, dates des entretiens et des contrats de soins, patients par médecin), liste commune des médecins (réglage du socle ; identité stable, fiches à confirmer) |
| Dépendances | Uniquement les API standard du navigateur, **une exception** : le chiffrement post-quantique ML-KEM-1024, que les navigateurs ne proposent pas encore, vient d'un fichier tiers copié dans l'application (`app/vendor/noble-ml-kem-1024.js`, `@noble/post-quantum` 0.7.1, licence MIT) : version figée, reproductible, empreinte vérifiée par les tests, aucun chargement extérieur ; employé seulement si la fonction `chiffrement-post-quantique` est activée (§ 6) | existant (exception : 0.98.0) |
| Stockage | Dossier d'un partage réseau (SMB) accédé par l'API *File System Access* du navigateur ; un sous-dossier et un journal par module | existant : un journal du socle et un journal par module |
| Chiffrement | AES-GCM 256 bits côté poste (Web Crypto API), chiffrement en enveloppe ; **une clé par module**, remise seulement aux agents qui y ont droit | existant (depuis la version 0.4.4) |
| Authentification | Comptes nominatifs, **connexion unique** pour tous les modules ; mot de passe (PBKDF2-SHA-256, 600 000 itérations), clé de sécurité FIDO2 (WebAuthn, extension PRF) ou code de secours ; mot de passe provisoire à changer à la première connexion | existant |
| Flux réseau | **Aucun flux sortant de données** : politique de sécurité du contenu `connect-src 'none'` et Trusted Types (`require-trusted-types-for 'script'`, une seule règle `tessera`, 0.104.0) ; seul le chargement des fichiers de l'application depuis l'hébergement choisi (pendant le pilote, GitHub Pages voit alors l'adresse IP du poste, l'heure et le navigateur, jamais les données ; même chose pour le script de mise à jour qui télécharge depuis GitHub). Ni police, ni CDN, ni mesure d'audience. Seule exception possible, ajoutée sur place par le service informatique : le serveur d'agenda de la messagerie de l'établissement (fonction soumise à avis, 0.92.0) | existant |
| Échanges avec le DPI | Aucun flux : import manuel d'un fichier CSV exporté du DPI (liste des patients), lu dans le navigateur | existant (version 0.6.4) |
| Navigateurs | Microsoft Edge ou Google Chrome récents (Chromium). Firefox et Safari : mode démonstration uniquement | existant |
| Postes | Windows 10/11 (ou tout système avec Edge/Chrome) ; aucun logiciel à installer | existant |
| Volumétrie | Test de charge du 16 novembre 2026 (`docs/test-de-charge.md`, tous modules) : environ 144 saisies par service et par jour, 53 000 fichiers et **300 Mo par service et par an** sur le partage (blocs de 4 Ko), le double avec un dossier de secours, + 450 Mo avec les pièces jointes de la messagerie ; mise à jour de l'écran après une saisie en 10 à 220 ms ; 0.85.0 : lecture du partage et vérification des signatures par lots en parallèle, index des saisies commun aux modules, recalcul complet de garantie une fois par heure, anciennes versions des documents relues à la demande (mémoire divisée par 3 à 4) ; au-delà d'environ 10 services sur 4 à 5 ans : chargement par année à décider | existant |
| Fonctions soumises à avis | Onglet « Validations » : chaque fonction qui demande un avis (délégué à la protection des données, responsable de la sécurité informatique, ressources humaines…) est désactivable ; les nouvelles sont livrées désactivées ; changements datés et inscrits au journal | existant (version 0.46.0) |
| Versions publiées | **Pour le moment** (décision du porteur du 12 décembre 2026) : une seule version, publiée depuis `main` à chaque demande de fusion validée par le porteur (« Squash and merge »), après réussite des tests unitaires et du parcours complet des écrans sur GitHub. Fonctionnement à trois versions — stable (branche `stable` ou étiquette signée `vX.Y.Z`), bêta (`beta` ou `vX.Y.Z-beta.N`), développement (`main`) — en sommeil, rétabli par la variable du dépôt `PRODUCTION_DEPUIS_MAIN` = `non` | existant (0.96.1) |

## 2. Architecture

```
  Hébergement des fichiers de l'application (au choix)
  ┌────────────────────┬──────────────────────┬─────────────────────────┐
  │ Intranet HTTPS     │ GitHub Pages         │ Partage réseau (file://)│
  │ (à maturité)       │ (phase pilote)       │ (repli)                 │
  └─────────┬──────────┴──────────┬───────────┴────────────┬────────────┘
            └────────── code uniquement, aucune donnée ─────┘
                                  ▼
  Navigateur du poste (Edge / Chrome)
  ┌──────────────────────────────────────────────────────────────────────┐
  │ Socle : connexion unique, trousseau de clés, comptes, droits         │
  │   ├─ module Patients    (fiche commune, import CSV du DPI)           │
  │   ├─ module Isocont     (règles légales, JLD, registre)              │
  │   ├─ module Agenda      (calendrier, échéances lues chez Isocont)    │
  │   ├─ module Véhicules   (parc, réservations, signalements)           │
  │   └─ module Suivi médical (présences, entretiens, patients/médecin)  │
  │ Clés en mémoire uniquement, effacées au verrouillage                 │
  └───────────────────────────────┬──────────────────────────────────────┘
                                  │ fichiers chiffrés uniquement (SMB)
                                  ▼
  Partage réseau de l'établissement : \\serveur\donnees\TesseraSante\
    coffre.json                 clés emballées, clés publiques, comptes (chiffrés)
    coffre-historique\          30 dernières versions du coffre
    socle\evenements\AAAA\MM\   saisies du socle (comptes, services, réglages)
    modules\patients\...        saisies du module Patients
    modules\isocont\...         saisies du module Isocont (+ instantanes\, formation\)
    modules\agenda\...          saisies du module Agenda
    modules\vehicules\...       saisies du module Véhicules
    modules\suivi\...           saisies du module Suivi médical
    reperes\  preferences\  quarantaine\  exports\
```

**Principe.** Le socle ne connaît aucune règle métier ; un module ne voit jamais le coffre, les clés ni les comptes. Le socle remet à chaque module un contexte : l'agent connecté, ses services, ses droits dans ce module, et une fonction d'écriture qui chiffre avec la seule clé de ce module.

### Modes d'hébergement

| Critère | Intranet HTTPS | GitHub Pages | Partage réseau (`file://`) |
| --- | --- | --- | --- |
| Mise en place | Serveur web existant (IIS, Apache, nginx) | Immédiate | Copie de fichiers |
| Accès Internet requis | Non | Oui (chargement du code) | Non |
| Clés de sécurité (WebAuthn) | Oui (nom de domaine et certificat valides) | Oui | Non |
| Maîtrise de la version | Service informatique | Porteur du projet | Service informatique |
| Mise à jour | Par le service informatique, à chaque version | Immédiate, sans intervention du service informatique | Par le service informatique ou un compte dédié, script `mettre-a-jour-outil.ps1` (contrôle des empreintes, retour arrière) |
| Usage conseillé | **Production, une fois les modules mûrs** | **Phase pilote**, démonstration | Repli |

Une clé de sécurité est liée au nom de domaine du site : elle doit être enregistrée dans chaque mode utilisé. Le mot de passe et le code de secours fonctionnent partout.

**Application sur le partage : protection du code** *(existant, 0.88.1)*. Dossier de l'application séparé du dossier des données, en **lecture et exécution** pour les agents, modifiable par un petit groupe de mise à jour seulement (compte dédié). Mise à jour par `kit/outils/mettre-a-jour-outil.ps1` : chaque fichier contrôlé par son empreinte SHA-256, fichier en trop refusé, version plus ancienne refusée, copie contrôlée puis échange des dossiers, version précédente gardée, journal, copie de référence des empreintes rangée hors du dossier. Contrôle quotidien hors de l'application par `kit/outils/verifier-outil.ps1` (tâche planifiée, journal *Application* de Windows) : fichier absent, modifié ou en trop, liste d'empreintes remplacée. Audit Windows des écritures recommandé. Limite : un administrateur du serveur garde la main sur le dossier (détail : guide d'installation, § 3 bis).

**Installation en un seul fichier ; adaptations locales** *(existant, 0.92.0 à 0.95.0)*. `mettre-a-jour-tessera.cmd`, seul, télécharge le script de mise à jour, le contrôle par la liste `EMPREINTES-OUTILS.txt` (publiée et contrôlée avec chaque version), vérifie la version sans rien remplacer, fait confirmer puis installe ; les outils du partage (scripts de mise à jour, de contrôle et de copie sur les postes) sont repris de la même source et contrôlés à chaque mise à jour. Deux **adaptations propres à l'établissement**, faites sur place dans `index.html` et jamais dans le dépôt public, notées dans `reference-empreintes\ADAPTATION-LOCALE.txt`, reprises à chaque mise à jour et contrôlées chaque jour (fichier contrôlé une fois l'adaptation retirée) : `-Zimbra` ajoute **une seule adresse** à `connect-src` (serveur d'agenda de la messagerie) ; `-Donnees` **fixe le dossier des données** (date de création du coffre et chemin) : cette copie n'ouvre plus que ces données — dossier habituel, de secours, copie locale du poste —, sans démonstration ni déblocage dans Tessera. Limites : le navigateur n'ouvre pas un chemin de lui-même (désignation une fois par poste) ; une autre copie de Tessera n'est pas concernée ; la barrière reste les droits Windows du partage. La copie de l'outil sur les postes (`copie-locale-outil.ps1`) et sa mise en cache par le navigateur acceptent la page adaptée (guide d'installation, § 3 bis à 3 quater).

### Phase pilote : version publiée sur GitHub

Pendant le pilote, l'établissement peut utiliser **la version publiée par le porteur du projet sur GitHub Pages** (`https://tessera-sante.github.io/tessera-sante/`), puis passer à l'hébergement sur l'intranet une fois les modules mûrs.

**Ce que GitHub héberge, et ce qu'il n'héberge pas.** GitHub sert uniquement les fichiers de l'application (le code). **Les données restent sur le partage de l'établissement**, chiffrées sur le poste ; aucune donnée n'est envoyée à GitHub ni ailleurs (`connect-src 'none'`). En revanche, comme tout site consulté, **GitHub voit l'adresse IP du poste, l'heure de connexion et le navigateur** de chaque ouverture de Tessera : ce sont des données de connexion des agents, traitées par une société établie aux États-Unis (à inscrire au registre comme transfert hors de l'Union européenne pendant le pilote). Hébergé sur l'intranet, Tessera ne laisse plus cette trace. Le mode d'hébergement ne change ni le dossier de données, ni les droits NTFS, ni les sauvegardes.

| Avantage | Pourquoi c'est utile pendant le pilote |
| --- | --- |
| Maîtrise des évolutions par le porteur | Le porteur publie lui-même corrections et ajustements tant que les modules évoluent, sans mobiliser le service informatique à chaque version |
| Mise à jour immédiate de tous les postes | Bandeau *Recharger la page* à la publication d'une version (vérification existante, désactivable) |
| Aucune installation | Ni serveur web, ni certificat à préparer pour démarrer le pilote |
| Traçabilité publique des changements | Chaque modification du code est visible et datée dans l'historique du dépôt ; chaque version est étiquetée, avec ses empreintes SHA-256 |
| Passage à l'intranet sans perte | Le même code est copié sur l'intranet le moment venu ; les données ne bougent pas |

| Risque propre à ce mode | Parade |
| --- | --- |
| Compte GitHub du porteur compromis : une version malveillante pourrait être publiée, avec une politique de sécurité modifiée | **Double authentification activée sur le compte GitHub** (clé de sécurité ou application d'authentification), à exiger aussi de tout futur membre de l'organisation GitHub `tessera-sante` qui détient le dépôt, branche principale protégée, aucun autre contributeur avec droit de publication ; historique public des modifications ; bandeau signalant toute nouvelle version |
| Postes sans accès Internet, ou GitHub indisponible | Le proxy de l'établissement doit autoriser `https://tessera-sante.github.io` pour les postes concernés ; mise en cache de l'outil sur les postes désignés (travail hors réseau) ; copie de repli prête sur l'intranet ou le partage |
| Version modifiée sans validation de l'établissement | Journal des versions publié ; possibilité pour l'établissement de figer une version vérifiée en la copiant sur l'intranet |

**Passage à l'intranet**, une fois les modules mûrs : copier le dossier `app` d'une version étiquetée sur le serveur web, vérifier ses empreintes, puis faire réenregistrer les clés de sécurité (liées au nom de domaine). Mots de passe, code de secours et données ne changent pas.

L'usage de GitHub Pages avec des données réelles, même si seul le code y est hébergé, est soumis à l'accord du service informatique, du responsable de la sécurité informatique et du délégué à la protection des données.

## 3. Socle et modules

### Ce que déclare un module

| Élément | Exemple (Isocont) |
| --- | --- |
| Identité et version | `isocont`, « Isolement et contention » |
| Accès proposés aux rôles | les accès cochables actuels d'Isocont (report des décisions, envois JLD, registre…) |
| Types de saisie | début et fin de mesure, pause, envoi JLD… |
| Réglages par défaut | seuils légaux, listes, masques du décompte |
| Écrans et onglet d'administration | tableau de bord, mesures, JLD, registre ; onglet *Isocont* de l'administration |
| Migrations de format | étapes numérotées, rejouables sans effet de bord |
| Fournitures et besoins | fournit `isocont.echeancesJLD` ; a besoin de `patients` |

### Activation par service et droits

Un agent voit un module dans un service si **trois conditions** sont réunies : le module est **activé pour ce service** (réglage de l'administrateur, tracé au journal du socle), l'agent est **affecté à ce service**, et il a **un rôle dans ce module**. Le modèle de données prévoit dès le départ un rôle différent selon le service ; l'écran correspondant viendra si le besoin se présente.

*Existant (version 0.4.0)* : activation réglée par l'administrateur (*Administration → Établissement et services → Modules activés par service*) et tracée au journal du socle ; sans réglage, le module est activé pour tous les services. Un module désactivé pour un service y garde ses données ; aucune saisie n'y est plus possible et seuls le cadre de santé et l'administrateur les consultent.

L'agent reçoit la clé d'un module dès qu'un de ses services l'active. **À l'intérieur d'un module, le cloisonnement entre services est fait par l'interface**, pas par le chiffrement : ce choix permet de transférer simplement un patient d'un service à l'autre. Un agent techniquement compétent pourrait donc lire les données d'un autre service **du même module** ; il ne peut pas lire un module dont il n'a pas la clé.

### Dépendance au module Patients

Les modules qui concernent des patients (Isocont, Agenda) **dépendent** du module Patients : identité, âge, mode d'hospitalisation, séjour. Le socle charge Patients en premier ; un agent qui a accès à Isocont ou à l'Agenda dans un service reçoit aussi la clé de Patients, en lecture. Créer ou corriger une fiche patient est un accès distinct, réglable (IDE, secrétaire et cadre par défaut).

### Champs ajoutés, réglages des données, Vue d'ensemble *(existant, versions 0.19.0 et 0.20.0)*

- **Champs ajoutés** (`champs.js`) : données ajoutées par l'administrateur ou par le cadre pour ses services (patients, médecins), rattachées à un module : leurs valeurs sont des saisies de ce module, chiffrées par sa clé (saisie `COMPLEMENT` de la fiche patient, ou `VALEUR`). Droits propres à chaque donnée (« visible par », « modifiée par »), appliqués par l'interface, ou **clé propre à la donnée** (`d-<identifiant>`, journal `modules\d-<identifiant>\`) remise aux seuls rôles réglés, avec les mêmes générations et la même attestation que les clés de module. Option « donnée clinique » réservée à l'administrateur (clé propre obligatoire) ; case « information concernant un tiers » qui exclut la donnée de l'export du droit d'accès.
- **Réglages des données** (`couleurs.js`) : règles de couleur et délais attachés à une donnée, appliqués partout ; établissement remplaçable par service.
- **Vue d'ensemble** (`module-vue.js`) : module à clé propre ; une case modifiée l'est dans le module propriétaire de la donnée, avec ses contrôles. **Instantanés** : une part par journal des colonnes (chiffrée par la clé de ce journal) et un en-tête ; un agent ne déchiffre que les parts des journaux dont il détient la clé.
- **Formules** (`formules.js`) : interprète écrit à la main, sans évaluation de code (la politique de sécurité de contenu l'interdit) ; une formule ne lit que les colonnes de sa ligne visibles par l'agent.
- **Données du personnel** (0.20.0) : données ajoutées à la fiche d'un agent ; clé propre obligatoire (seuls les rôles cochés, le cadre par défaut, la détiennent).
- **Largeur des colonnes** (`largeurs.js`, 0.20.0) : liste des patients avec l'affichage ; Isolement et contention dans le réglage commun `largeursColonnes` (administrateur pour l'établissement, cadre pour ses services, contrôlé par la session) ; autres tableaux dans les préférences chiffrées de l'agent. Aucune donnée de patient.
- **Impression** : choix couleur ou noir et blanc (couleurs des fonds imprimées : `print-color-adjust: exact`) ; en PDF, couleurs ramenées au gris et page désaturée par un aplat en mode de fusion « Saturation » (papier à en-tête compris).

### Échanges entre modules

- **Lecture à la volée** (seul mode activé) : quand l'Agenda affiche les échéances JLD, le socle demande au module Isocont de les calculer **sur le poste**, avec la clé d'Isocont que l'agent détient déjà. Rien n'est écrit sur le partage ; aucune copie n'existe hors du module Isocont. Un agent sans accès à Isocont ne voit pas les échéances. *Existant* depuis la version 0.6.1 pour la fiche patient : Isocont lit les fiches calculées par le module Patients (fourniture `patients.fiches`), sans les reconstituer lui-même.
- **Publication** (prévue, **désactivée par défaut**) : le module fournisseur écrirait un extrait minimal chiffré par une clé d'échange propre au service (`echanges\<module>\<service>.enc`). Ce mode crée une copie de données de santé hors du module source : il ne sera activé qu'après avis du délégué à la protection des données.
- Un import ou un lot de saisies touchant plusieurs modules est rangé en un lot par journal, liés entre eux : annuler l'un annule les autres, « Rétablir » les rétablit ensemble (existant).
- Un module n'écrit jamais dans le journal d'un autre. L'import de l'historique d'Isocont transmet ses propositions de fiches à Patients, qui les vérifie et les enregistre lui-même.

## 4. Prérequis

### Postes
- Edge ou Chrome dans une version récente, avec l'API *File System Access* (présente depuis la version 86) et l'extension WebAuthn PRF pour les clés matérielles (Chrome 116 et suivants).
- Accès en lecture et écriture au dossier de données, via un lecteur réseau ou un chemin UNC.
- À chaque nouvelle session, le navigateur peut redemander l'autorisation d'accéder au dossier : c'est un comportement normal.
- Si le site est hébergé sur l'intranet, aucune extension de navigateur ne doit injecter de script dans la page (politique de sécurité stricte).

### Clés de sécurité (optionnel ; second facteur exigible par rôle)
- YubiKey série 5 (FIDO2, fonction *hmac-secret*), micrologiciel 5.2 ou plus récent, ou toute clé FIDO2 compatible PRF.
- Deux usages *(existant, 0.75.0)* : clé qui ouvre seule la session (en remplacement du mot de passe), ou **second facteur** — mot de passe **et** clé, exigible par l'administrateur rôle par rôle (désactivé par défaut) ; code (PIN) de la clé exigible. Jusqu'à 5 clés par agent associées au mot de passe (clé de rechange, 0.110.0) ; page servie en HTTPS.
- Ports USB autorisés pour les clés de sécurité par la politique de l'établissement.
- Sous Windows, la prise en charge de PRF dépend de la version du système et du navigateur : **test obligatoire sur un poste type**.

### Serveur web (mode intranet)
- Service de fichiers statiques en HTTPS avec certificat reconnu par les postes.
- En-têtes recommandés (la page déclare déjà sa politique de sécurité dans une balise `meta`) :
  - `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; manifest-src 'self'; worker-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types tessera` (les deux dernières directives, depuis 0.104.0 : seule la règle « tessera » de l'application peut produire une adresse de script ou du HTML)
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`
  - `Cache-Control: no-cache` sur `index.html` et les scripts, pour que les postes prennent une mise à jour sans délai.
  - Pour la mise en cache de l'outil sur des postes désignés (travail hors réseau) : `sw.js` servi avec son propre en-tête `Content-Security-Policy: default-src 'none'; script-src 'self'; connect-src 'self'` (ce script ne relit que les fichiers du site ; la page garde `connect-src 'none'`).

### Mécanismes ajoutés du 11 au 15 novembre 2026 *(existant, versions 0.21 à 0.70)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Journal | Recalcul incrémental de l'état de chaque module, tri mémorisé, lecture rapide des seuls jours récents toutes les 5 s (lecture complète à la connexion puis toutes les 10 min) ; **saisies rangées par jour** (`evenements/AAAA/MM/JJ/`, 0.33.0 ; ancien rangement par mois toujours lu) ; annulation de sa propre saisie dans les deux minutes |
| Familles de clés de cloisonnement | `m-` (destinataires de la messagerie chiffrée : service, rôle d'un service, groupe, agent, consultation), `k-` (partage des documents ; **une clé par document**, fichiers `documents-cles/<id>.json` modifiables hors du journal, effacement par destruction de la clé), `e-p.` et `e-m.` (coordonnées personnelles des agents, numéro personnel des médecins), `t-a.` (clé de liste de chaque agent : Mes tâches, entretiens), `d-<donnée>.<pôle>` (données réservées au pôle) ; parties publiques ECDH attestées dans le coffre pour écrire à une clé sans la détenir |
| Enveloppes | Contenu chiffré par une clé aléatoire emballée pour chaque clé lectrice (messages chiffrés, coordonnées personnelles, entretiens des agents) ; l'application n'ouvre pour l'administrateur que ce qui lui est adressé (il détient techniquement toutes les clés) |
| Pièces jointes, images | Messagerie et Informations du service : pièces chiffrées rangées à part (`modules\<module>\pieces\<id>.enc`, jamais modifiées ; désactivées par défaut ; aucun contrôle antivirus par l'application) ; Documents : images chiffrées par la clé du document, inscrites au journal |
| Présence dans un document | Fichiers `documents-presence/` réécrits par le poste, chiffrés, ignorés après 45 s, exclus du miroir et des sauvegardes |
| Rôles selon le service | Réglage `rolesServices` ; contrôle de chaque saisie avec les rôles du service visé (`saisies.cibles` du module) ; clés selon l'ensemble des rôles (0.67.0) |
| Prêts de droits, intervenants | Rôles prêtés comptés pour la remise des clés, retirés à la fin du prêt (nouvelle génération) ; saisies « pour le compte de » ; comptes d'intervenants extérieurs préparés sur le poste du cadre (paire de clés emballée par le mot de passe provisoire), créés par la session d'un administrateur |
| Données cliniques | Désactivées par défaut (onglet « Validations ») ; accès limité aux patients présents selon le rôle ; **bris de glace** justifié, limité à la fin du poste, tracé et relu ; la clé des données cliniques est aussi remise aux rôles qui peuvent recourir au bris de glace : **accès garanti par l'application et la traçabilité**, pas par la cryptographie (choix du porteur) |
| Audits de la tenue du dossier | Fonction soumise à avis `audit-dossier`, livrée désactivée ; la saisie garde la **référence du séjour, jamais le nom du patient**, et les réponses aux critères ; module Audits internes à clé propre, remise aux seuls agents qui y ont droit |
| Échanges sans connexion | Agenda exporté et importé en fichier `.ics` (export sans identité des patients, import lu dans le navigateur, jamais copié sur le partage) ; « Écrire à… » et webmail : liens `mailto:` et ouvertures de page, la politique de sécurité du contenu reste `connect-src 'none'` |
| Exports de documents | PDF, Word, RTF, Excel, CSV écrits dans le navigateur sans bibliothèque ; rangés **en clair** dans le dossier des exports, tracés au journal ; imports Word, Excel, CSV lus sur le poste, jamais copiés sur le partage |
| Modules désactivés par défaut | `Droits.creer({ inactifParDefaut })` (Contrôles, Audits internes) ; arrêt d'un module sans effacement (clé gardée par les agents) |

### Mécanismes ajoutés les 15 et 16 novembre 2026, à la suite de l'audit *(existant, versions 0.71 à 0.77)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Remise des clés confirmée | Une clé qu'un compte ne détient pas encore n'est remise d'office que si elle découle d'un acte de l'administrateur dans sa session ; sinon elle attend sa confirmation (panneau « Clés à remettre » : Remettre, Refuser avec motif montré au cadre, Lever le refus). Demandes de comptes d'intervenants confirmées ou refusées de même. Le cadre et l'agent voient les clés en attente et les refus (0.71.0, 0.72.0) |
| Signature des saisies | Chaque saisie est signée (ECDSA P-256) par une clé tirée de la clé personnelle de l'agent (HKDF, une clé par usage, rien n'est stocké en plus), attestée par l'administrateur dans l'état signé du coffre ; changement de mot de passe : nouvelle clé reliée à la précédente par un lien signé. À la lecture, sur chaque poste, une saisie non signée, altérée ou écrite au nom d'un autre agent est **écartée** (masquée, jamais supprimée) et signalée (0.72.0) |
| Droits contrôlés à la lecture | Une saisie signée n'est appliquée que si son auteur pouvait l'écrire, d'après ses rôles et les réglages **à la date de la saisie** (traces signées de l'administrateur) ; une annulation hors droit n'annule rien. Acceptés sans contrôle à la lecture, pour ne jamais masquer une saisie légitime : permissions qui dépendent de l'état du module (déclarées par le module), données ajoutées, traces des comptes (0.73.0, 0.74.0) |
| Connexion | Règle des mots de passe d'après la recommandation de la CNIL (délibération n° 2022-100) appliquée d'office : 12 caractères et 4 familles, 14 et 3, ou phrase de 7 mots, mots de passe courants refusés ; règle simple au choix. Second facteur : seconde enveloppe fermée par le secret PRF de la clé autour de l'emballage par mot de passe — sans la clé, aucun essai de mot de passe n'est possible, même sur une copie du coffre. Règles inscrites dans l'état attesté (0.75.0) |
| Délai de sept jours | Isolement, après deux décisions de maintien : échéances comptées aussi depuis la précédente décision du juge (168 h), échéance la plus proche retenue ; réglage par établissement (0.76.0) |
| Exports et CSV | Purge après 31 jours par défaut ; toute cellule de CSV commençant par =, +, - ou @ est neutralisée (injection de formule) ; mots de passe provisoires jamais exportés (0.77.0) |
| Liste des codes CIM | Fichier officiel importé par l'administrateur, lu dans le navigateur (aucun téléchargement par l'application), chiffré par la clé du module Données cliniques ; jamais livré avec Tessera (licence de l'éditeur) (0.82.0) |
| Graphiques en PDF | Graphique affiché redessiné en vecteurs dans le PDF (générateur PDF de l'application, sans image ni bibliothèque) ; même dossier des exports et même régime que les autres PDF (0.78.0) |
| Fenêtres de l'outil | Plus aucune fenêtre du navigateur (`alert`, `confirm`, `prompt`) : confirmations, questions et messages construits par l'application, sans HTML interprété (0.80.0) |
| Horloge du poste | Date d'écriture donnée par le système de fichiers comparée à l'horloge du poste ; écart de plus de 5 minutes signalé et tracé (0.77.0) |
| Robustesse | Saisies portant un identifiant réservé (« __proto__ »…) écartées ; décompression des classeurs importés plafonnée (0.77.0) |
| Publication | Flux de publication : tests et empreintes bloquants, signature vérifiée exigée pour les versions stable et bêta, approbation du porteur, actions épinglées par empreinte ; branches publiées protégées (0.74.0). Depuis 0.96.1 : la validation de la demande de fusion par le porteur remplace l'approbation de l'environnement « publication-stable » ; demande de fusion obligatoire et réussite des tâches « tests » et « ecrans » exigées pour `main` ; commit de fusion signé par GitHub, commits des branches signés au nom du porteur |

### Mécanismes ajoutés du 23 au 26 novembre 2026 *(existant, versions 0.89 à 0.95)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Fichiers joints (Documents) | Fonction soumise à avis `documents-fichiers`, livrée désactivée. Fichier chiffré par la clé du document, puis par la clé du module, rangé avec les pièces (`modules\documents\pieces\`), hors des saisies ; empreinte SHA-256 vérifiée à la lecture ; taille (20 Mo par défaut, 50 au plus) et types réglables ; PDF affiché dans un nouvel onglet par une adresse locale `blob:`, images en `data:` ; aucune connexion. Place occupée sur le partage à prévoir |
| Tâches et rendez-vous partagés | Contenu dans une enveloppe chiffrée pour la clé de liste de chaque participant (illisible des autres, administrateur compris) ; seule métadonnée en clair : la liste des participants, visible des agents de l'Agenda ; modification réservée aux participants (contrôle à l'écriture et à la lecture). Rendez-vous personnels chiffrés par la clé de liste de l'agent |
| Liens d'un document | Repère sans contenu (identifiant, page) : le texte du passage n'est jamais recopié dans la tâche ou l'événement ; seul le titre choisi par l'agent l'est |
| Synchronisation avec l'agenda de la messagerie | Fonction soumise à avis `synchro-caldav`, livrée désactivée. Le navigateur de l'agent échange directement avec le serveur CalDAV de la messagerie (adresse ajoutée à `connect-src` par le script, `-Zimbra`) ; authentification « Basic » sur https, sans cookie ; le serveur doit accepter les échanges entre origines (en-têtes CORS ; l'origine `null` d'une copie ouverte depuis le partage est à éviter : copie servie par l'intranet conseillée). Tâches, rendez-vous et éléments de Mon agenda (sans identité de patient) copiés sur le serveur de messagerie et le téléphone de l'agent, dans les deux sens (horaire seulement pour un élément du service, avec les droits de l'agent dans Tessera). Mot de passe de la messagerie gardé en mémoire pendant la session ou, au choix de l'agent, chiffré par sa clé de liste dans ses préférences, **jamais au journal** ; redemandé s'il est refusé. Fréquence réglable par l'agent (1 à 60 minutes, ou à la demande) |
| Liste des codes CIM | Lecture aussi de la terminologie au format RDF (SKOS) de l'Agence du numérique en santé (fichier de 44 Mo en 2026 ; 120 Mo au plus) ; le fichier reste lu dans le navigateur, jamais copié |
| Dossier des données fixé | Balise `tessera-donnees` de la page (vide dans la version publiée), remplie par le script (`-Donnees`) ; tout dossier dont le coffre n'a pas la même date de création est refusé avant d'être retenu sur le poste ; mode démonstration retiré de cette copie |

### Mécanismes ajoutés les 12 et 13 décembre 2026 *(existant, versions 0.96 à 0.100)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Inventaire cryptographique | `docs/cryptographie.md` : algorithmes, paramètres, solidité face à l'intelligence artificielle (avis de l'Agence nationale de la sécurité des systèmes d'information, ANSSI, du 4 décembre 2026) et à l'ordinateur quantique, recommandations de la NSA (CNSA 2.0) et de l'ANSSI, plan de migration ; `SECURITY.md` : signalement privé des failles (0.97.0) |
| Identifiants d'algorithme | Chaque enveloppe et chaque emballage porte son algorithme ; un algorithme inconnu ou d'un autre usage est refusé, jamais remplacé par un autre ; l'existant reste lu sans changement (0.97.0) |
| Analyse du code | CodeQL (requêtes « security-extended », JavaScript et flux GitHub) sur chaque demande de fusion, sur `main` et chaque lundi ; résultats dans l'onglet « Security » du dépôt (0.97.0) |
| Chiffrement post-quantique hybride | Fonction soumise à avis `chiffrement-post-quantique` (responsable de la sécurité informatique), **livrée désactivée** ; détail au § 6 (0.98.0 à 0.100.0) |
| Barre des modules | En bas ou à gauche, rétractable ou non, au choix de chaque agent (préférence personnelle, rien au journal) ; menu « Modules » avec épinglage (0.96.0) |

### Mécanismes ajoutés le 13 décembre 2026 *(existant, versions 0.101 à 0.108)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Traçabilité des consultations | Fonction soumise à avis `tracabilite-consultations`, **livrée désactivée**. Ouverture des fiches (pas des listes) tracée : fiche du patient, mesures du patient, données cliniques du séjour, exports au nom du patient. Traces hors du journal (`consultations\AAAA\MM\`), un fichier par lot de 25 traces au plus écrit 20 secondes après la première ; clé propre à chaque lot, emballée (enveloppes ECDH, hybrides si le post-quantique est activé) pour les clés de lecture de l'établissement et de chaque service ; lot signé comme une saisie ; numérotation par agent, lot manquant signalé. Conservation réglable (5 ans par défaut), purge par mois entiers, tracée (0.101.0) |
| Identité des patients | Traits du référentiel national d'identitovigilance (RNIV), statut de l'identité sans matricule INS ni appel au téléservice INSi, repères d'homonymie et de doublon, création des fiches réglable (libre, IPP obligatoire, import seulement, contrôlée à l'écriture) (0.102.0) |
| Conservation et effacement | Fonction soumise à avis `effacement-donnees`, **livrée désactivée**, déclenchée à la main par l'administrateur. Durées par type de donnée, non fixées par défaut. Avant l'effacement : contrôle d'intégrité sans anomalie, puis **archive chiffrée** relisible par Tessera (code d'ouverture à 100 bits d'entropie, affiché une fois). Suppression des fichiers des saisies échues, avec leur empreinte SHA-256, marque d'effacement respectée par le dossier de secours, la réparation et la sauvegarde ; lots mêlés réécrits sans les patients échus ; prise d'acte d'intégrité au journal qui déclare repères et maillons du chaînage (aucune fausse alerte) (0.103.0, 0.105.0, 0.106.0) |
| Trusted Types | Directive `require-trusted-types-for 'script'` ; une seule règle (`confiance.js`) : adresses des scripts de l'application, HTML seulement pour analyser un contenu collé dans un document, jamais inséré dans la page (0.104.0) |
| Identifiants masqués | Le coffre ne garde plus les identifiants de connexion en clair : empreinte SHA-256 salée par coffre ; un ancien coffre est converti à sa prochaine écriture (0.104.0) |
| Essais de connexion limités | Sur chaque poste : 5 essais libres, puis attente de 30 secondes doublée à chaque échec, 15 minutes au plus (0.104.0) |
| Courbe des nouvelles clés | Réglage de l'administrateur : P-256 (par défaut) ou P-384 avec signatures SHA-384 ; détail au § 6 (0.107.0, 0.108.0) |

### Mécanismes ajoutés le 14 décembre 2026 *(existant, versions 0.109 à 0.112)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Marques d'effacement authentifiées | Une marque d'effacement n'est suivie (dossier de secours, réparation depuis une copie) que si une prise d'acte de l'effacement écrite par un administrateur figure au journal, ou si la marque est signée par un administrateur attesté ; une marque « document effacé » seulement si l'effacement du document figure au journal du module Documents. Les marques refusées sont ignorées et tracées. Défaut trouvé par les tests d'attaque : une marque glissée sur le partage faisait supprimer des saisies du dossier de secours (0.109.0) |
| Plusieurs clés de sécurité par agent | Jusqu'à 5 clés associées au mot de passe. Chacune ferme sa propre copie de l'enveloppe du mot de passe (l'enveloppe intérieure est reprise telle quelle). Ajouter une clé exige une clé déjà associée et le mot de passe actuel ; retirer une clé perdue renouvelle la clé personnelle de l'agent, pour que la clé retirée n'ouvre plus rien, même avec l'historique du coffre (0.110.0) |
| Test de charge sur GitHub | Flux « Test de charge » : coût mesuré de P-384 et place des traces des consultations (`docs/test-de-charge.md` § 3 ter) (0.111.0) |
| Relevé d'accessibilité | Flux « Accessibilité » : axe-core, critères WCAG 2.1 A et AA (base du RGAA 4.1), 242 écrans en thèmes clair et sombre ; aucun défaut après corrections ; axe-core n'entre jamais dans l'application (`docs/accessibilite.md`) (0.112.0) |

### Mécanismes ajoutés du 15 au 23 décembre 2026 *(existant, versions 0.112.2 à 0.141.0)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Ouverture plus rapide | Écran de connexion affiché avant le chargement des écrans des modules ; jeu de démonstration chargé seulement s'il sert ; journaux lus par groupes de quatre ; copies groupées chiffrées des **jours clos** (la liste des fichiers du jour reste lue, les signatures restent vérifiées). Outil gardé hors réseau : fichiers servis depuis le poste, contrôlés par leur empreinte ; une nouvelle version est utilisée à l'ouverture suivante. Chronomètre dans *À propos*, mesures gardées sur le poste (0.116.0 à 0.118.0) |
| Saisies vérifiées gardées sur le poste | Fonction soumise à avis `memoire-poste`, **livrée désactivée**. Copie des saisies dont la signature a été vérifiée, dans la base locale du navigateur, chiffrée (AES-GCM) par une clé tirée de la clé personnelle de l'agent ; reprise seulement si la clé de l'auteur est toujours valide ; effacée à la connexion suivante si la fonction est désactivée (0.119.0) |
| Modules de l'établissement | Fonction soumise à avis `modules-etablissement`, **livrée désactivée**. Approbation par l'administrateur : règles de forme, empreintes SHA-256, fiche de permissions lue sans exécuter le code. Par défaut, **cadre isolé** : page séparée sans accès à celle de Tessera (`sandbox` sans `allow-same-origin`), sans connexion possible, échanges par messages contrôlés ; tentative de connexion ou de sortie inscrite au journal et module suspendu (0.115.0 à 0.123.1) |
| Catalogue de modules | Liste publiée sur le site du projet, modules gratuits seulement ; Tessera ne s'y connecte pas, l'administrateur compare avec un fichier téléchargé (0.129.0) |
| Échanges entre modules | Formulaire prérempli proposé à un autre module et validé par l'agent avec ses propres droits ; encarts dans « Aujourd'hui » et dans la fiche patient (0.124.0 à 0.126.0) |
| Modules cliniques | Prescriptions et surveillance, Transmissions, Observations médicales, Suivi social, Secours du DPI : une clé par module, une fonction soumise à avis par module, **livrés désactivés**. Droit vérifié à l'écriture et à la lecture selon le contenu de la saisie ; ces saisies ne s'annulent pas depuis le journal (correction, rectificatif ou arrêt tracés). Ni contrôle de dose, ni contrôle d'interaction : comparaison avec ce qu'a écrit le prescripteur (0.132.0 à 0.141.0) |
| Secours du DPI | Modules cliniques ouverts « toujours » ou « seulement pendant un incident », par établissement et par service ; reprise suivie jusqu'à sa validation. L'état « seulement pendant un incident » règle l'affichage : droits et clés ne changent pas (0.135.0) |
| Intégrité | Correction d'une fausse alerte : des lectures simultanées pouvaient compter deux fois une saisie en mémoire et écrire un repère trop élevé. Aucune saisie perdue ; un repère faussé avant la 0.132.0 reste signalé, l'administrateur en prend acte |
| Veille mensuelle | Flux GitHub du 1er de chaque mois : tests unitaires et parcours des écrans avec les dernières versions de Node et de Chromium ; un ticket est ouvert en cas d'échec (0.129.1) |

### Mécanismes ajoutés les 24 et 25 décembre 2026 *(existant, versions 0.142.0 à 0.157.1)*

*Scripts Windows essayés sous Windows PowerShell 5.1 sur des machines GitHub ; essai sur un poste d'établissement à faire. Scripts non signés.*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Installation du dossier réseau et des postes | `installer-tessera.cmd` : `app`, outils et `data`, dossier des données fixé au second lancement. `installer-ce-poste.cmd` : copie de l'application sur le poste, sans administrateur (contrôle de tous les fichiers à chaque session) ou avec (lecture seule, tâche sous le compte système) (0.142.0, 0.143.0) |
| Plusieurs postes sans réseau | Réglage `secours.postes`, **désactivé par défaut**. Dossier relais (chaque minute) ou clé navette : repère `echange-tessera.json`, noms des postes en clair, saisies chiffrées des 62 derniers jours. Une saisie doit s'ouvrir sous son nom et à son jour. Un élément inattendu fait refuser tout le support (0.144.0, 0.145.0) |
| Copie limitée à des services | Tri par Tessera ouvert ; liste `tri-copies/<copie>.txt` pour robocopy et le gardien ; `copie-partielle.json` évite une fausse alerte d'intégrité. Une saisie n'est retirée de la copie que si elle est dans le dossier principal (0.146.0, 0.148.0) |
| Comptes provisoires | Fonction soumise à avis `comptes-provisoires`, **livrée désactivée**. Un fichier signé par compte, coffre inchangé ; clés parmi celles que le cadre détient ; validation ou refus par l'administrateur (0.147.0) |
| Copie de secours | Saisie changée jamais recopiée, suspension au-delà de 20 ; restauration depuis le secours avec mise de côté ; vérification entière avec les clés, rappel à 90 jours (0.149.0, 0.150.0, 0.155.0) |
| Gardien des postes | `gardien.ps1`, facultatif et désactivé par défaut, sans clé ni droit d'administrateur ; réglages dans `gardien\reglages-gardien.json`, à protéger en lecture seule. Copies sur clés USB (`copie-cle-usb`) et de la sauvegarde du DPI (`copie-sauvegarde-dpi`) soumises à avis, **livrées désactivées** (0.151.0 à 0.154.0) ; document 22 du kit |
| Essais et rapport | Environ 75 essais dans Tessera, 55 sur le poste ; dossiers provisoires effacés ; aucun nom dans le rapport, aucun envoi (0.156.0) |
| Clés de signature d'un compte fermé | Correction : les clés créées aux changements de mot de passe sont gardées à la fermeture du compte ; auparavant, les saisies concernées étaient écartées à la relecture (0.156.0) |
| Paramètres plus rapides | Liste des fonctions soumises à avis gardée en mémoire ; leur état reste relu à chaque fois (0.157.1) |

### Mécanismes ajoutés les 25 et 26 décembre 2026 *(existant, versions 0.158.0 à 0.165.0)*

| Mécanisme | Mise en œuvre |
| --- | --- |
| Saisies d'un poste retiré | Champ signé `poste` sur toute saisie faite sur la copie d'un poste ; exclusion des calculs de tous les modules jusqu'à la saisie `SECOURS_RELECTURE` (0.158.0) |
| Historique des connexions | Fonction soumise à avis `historique-connexions`, **livrée désactivée**. Dossier `connexions\AAAA\MM\`, clés `h-e` (établissement) et `h-c.<service>`, lots signés et numérotés ; conservation de 1 à 12 mois (6 par défaut), purge par mois entiers, respectée par les copies de Tessera (0.158.0) |
| Analyse de la sauvegarde du DPI | `analyse-dpi.html`, page autonome sans connexion : PDF, Word, Excel, LibreOffice, RTF, HTML, XML, JSON, HL7 version 2, textes, ZIP ; rapport masqué (0.159.0) |
| Information médicale | Module `recueil`, **livré désactivé** : tableaux et, si le numéro FINESS est réglé, formats officiels de l'ATIH (RPS P12, RAA P14, FICHCOMP 18 et 19). Fichiers sur le poste, jamais dans le dossier partagé des exports (0.160.0 à 0.163.0) |
| Documents légaux | Module `legaux`, **livré désactivé** : échéances, modèles, signatures, envois notés ; aucun envoi (0.164.0) |
| Déclarations d'effacement | Prises en compte seulement si elles sont signées par un administrateur (0.165.0) |
| Copie complète | Une erreur de lecture autre que « fichier absent » arrête la copie ; saisies connues mais absentes de la copie recherchées sur le partage (0.165.0) |
| Contenu des saisies | Identifiants réservés refusés à toute profondeur, 60 niveaux au plus, chaque saisie d'un lot contrôlée (0.165.0) |
| Synchronisation avec la messagerie | Liste vide renvoyée par le serveur alors que trois éléments au moins étaient synchronisés : rien n'est supprimé, tout est renvoyé (0.165.0) |

## 5. Dossier de données et droits

- Créer un dossier dédié, par exemple `\\serveur\donnees\TesseraSante`, **un par périmètre de confidentialité** (un établissement, un pôle). Tous les modules y sont rangés.
- Donner les droits NTFS **Modifier** au groupe des agents utilisateurs, **aucun droit** aux autres. Le navigateur écrit un fichier temporaire puis le renomme : création, écriture et suppression du temporaire doivent être permises.
- Les droits NTFS s'appliquent au dossier entier : ils ne distinguent pas les modules. La séparation entre modules est assurée par le chiffrement (une clé par module).
- L'application ne supprime jamais un fichier de données, sauf l'**effacement des données échues** (fonction soumise à avis, livrée désactivée, depuis 0.103.0) : déclenché par l'administrateur après une archive chiffrée, chaque fichier supprimé est déclaré au journal avec son empreinte. Toute autre suppression est détectée lorsqu'elle crée un trou dans la chaîne des saisies d'un poste, et les sauvegardes permettent de restaurer le fichier.
- Les droits Windows sont une seconde barrière, indépendante du chiffrement : un fichier copié hors du dossier reste illisible sans moyen de déverrouillage.
- **Exports** (`exports\<service>\<catégorie>`) : décomptes JLD, registres, statistiques, données d'un patient y sont écrits **en clair** (PDF, CSV), jamais écrasés, tracés au journal, purgés selon la durée de conservation réglée par l'établissement (**31 jours par défaut** depuis 0.77.0 ; « aucune purge » au choix). Les cellules des CSV sont neutralisées contre l'injection de formule. **Recommandation** : réserver par des droits NTFS le sous-dossier des exports (et, si l'établissement le souhaite, chaque sous-dossier de service) aux agents concernés, car ces fichiers ne sont pas chiffrés. *(existant)*

## 6. Cryptographie

| Élément | Mise en œuvre | État |
| --- | --- | --- |
| Chiffrement d'un fichier | AES-GCM 256 ; en-tête portant le numéro de génération de la clé + IV aléatoire de 96 bits + texte chiffré authentifié ; données associées = nom du fichier et numéro de génération (un fichier renommé, échangé ou dont l'en-tête est modifié est rejeté) | existant |
| Clé personnelle de l'agent | Paire de clés ECDH (courbe P-256, ou P-384 si l'établissement le choisit, Web Crypto API) créée par l'agent à son premier changement de mot de passe (l'administrateur ne la connaît jamais) ; partie publique en clair dans le coffre ; partie privée emballée par le mot de passe ou la clé de sécurité ; le code de secours ouvre une clé de secours distincte | existant |
| Clé de plateforme | AES-GCM 256 ; chiffre les comptes, les services, les rôles et le journal du socle (aucune donnée de patient) ; remise à tous les comptes actifs | existant |
| Clé d'un module | AES-GCM 256 ; chiffre les saisies et réglages du module ; remise, chiffrée pour lui (ECDH + HKDF-SHA-256), à chaque agent qui y a droit (rôle dans le module et service où il est activé) | existant |
| Remise d'une clé | L'administrateur chiffre la clé du module avec la partie publique de l'agent : il n'a pas besoin de connaître son mot de passe, et rien ne passe par un serveur. Une clé nouvelle qui ne découle pas d'un acte de l'administrateur attend sa confirmation | existant (confirmation : 0.71.0) |
| Signature des saisies | ECDSA P-256, SHA-256 (P-384, SHA-384, pour une clé personnelle en P-384) ; clé tirée de la clé personnelle (HKDF-SHA-256, contexte propre) ; parties publiques attestées dans l'état signé (`signatures`, `admins`, `saisiesSignees`) ; chaîne de liens signés au changement de mot de passe ; vérification de chaque saisie à la lecture (≈ 0,15 ms par saisie) | existant (0.72.0) |
| Second facteur | Emballage par mot de passe (PBKDF2) refermé dans une seconde enveloppe AES-GCM dont la clé est tirée du secret PRF de la clé de sécurité ; code de la clé exigible (`userVerification: required`) ; jusqu'à 5 clés par agent, chacune avec sa copie de l'enveloppe (0.110.0) | existant (0.75.0), désactivé par défaut |
| Retrait d'un droit | Suppression de l'enveloppe de l'agent, puis **nouvelle génération** de la clé du module pour les saisies à venir. Les générations précédentes restent remises aux agents qui gardent l'accès et à tout nouvel agent : ils lisent tout l'historique ; seul l'agent retiré ne reçoit pas la nouvelle. Automatique (retrait d'un rôle, compte désactivé, module désactivé pour ses services). Générations tirées d'une clé maîtresse (HKDF-SHA-256) détenue par l'administrateur et le code de secours ; nouvelle clé maîtresse au retrait d'un administrateur | existant |
| Emballage par mot de passe | PBKDF2-SHA-256, 600 000 itérations, sel aléatoire de 128 bits | existant |
| Emballage par clé de sécurité | Secret WebAuthn PRF (*hmac-secret*) calculé dans la clé, dérivé par HKDF-SHA-256 | existant |
| Code de secours | **Un seul pour la plateforme** ; 20 caractères tirés au hasard (100 bits d'entropie), PBKDF2-SHA-256 ; ouvre une clé de secours (paire ECDH), qui détient les clés maîtresses : clé de plateforme et toutes les clés de module, toutes générations | existant |
| Mot de passe provisoire | 16 caractères tirés au hasard (80 bits), remplacé à la première connexion | existant |
| Mode formation | Jeu de données fictives par module, avec sa propre clé, enveloppée par la clé du module | existant (Isocont) |
| En mémoire | Clés non exportées vers le stockage du navigateur ; clés AES importées non exportables ; partie privée de l'agent gardée en mémoire pendant la session (réemballage) ; tout est effacé au verrouillage, à la fermeture de l'onglet et après inactivité (10 minutes par défaut) | existant |
| Crypto-agilité | Algorithme inscrit dans chaque enveloppe (`alg`) et emballage (`kdf`) ; préfixe facultatif des parties publiques et signatures ; inventaire et plan de migration : `docs/cryptographie.md` | existant (0.97.0) |
| Chiffrement post-quantique hybride | Fonction `chiffrement-post-quantique`, livrée désactivée. Activée : chaque clé personnelle créée ensuite (compte, mot de passe changé ou réinitialisé, « Tout renouveler », code de secours) reçoit une paire **ML-KEM-1024** (FIPS 203) ; sa partie publique est attestée avec le coffre, sa graine emballée avec la partie privée. Les clés des modules et les contenus réservés à leurs destinataires (messagerie, documents, coordonnées, tâches partagées) sont remis en **enveloppes hybrides** : clé tirée par HKDF-SHA-256 d'un secret ECDH **et** d'un secret ML-KEM, qu'il faut casser tous les deux. Partie ML-KEM ajoutée, retirée ou remplacée hors de l'outil : anomalie bloquante ou chiffrement refusé, jamais de retour silencieux au chiffrement classique. Désactivée après usage : plus de nouvelle paire, les existantes restent employées. Protection complète : activer, puis « Tout renouveler ». ML-KEM vient du seul fichier tiers de l'application (§ 1), non audité de façon indépendante (relu par son auteur), d'où l'emploi toujours hybride. Taille : environ 2,1 ko de plus par enveloppe hybride | existant (0.98.0 à 0.100.0), désactivé par défaut |
| Courbe des nouvelles clés | Réglage de l'administrateur, inscrit dans l'état attesté : **P-256 par défaut** ou P-384 (ECDH ; signatures ECDSA SHA-384). Une clé ne change de courbe qu'à sa recréation (mot de passe changé ou réinitialisé, nouveau compte, nouveau code de secours) ; « Tout renouveler » passe tout en P-384, clé de signature du coffre comprise. Chaque objet porte l'identifiant de sa courbe ; deux clés de courbes différentes sont refusées. Rien n'est rechiffré ; HKDF et HMAC restent en SHA-256. Gain face aux ordinateurs classiques seulement : la protection face au quantique relève du chiffrement post-quantique hybride | existant (0.107.0, 0.108.0), P-256 par défaut |
| Identifiants de connexion | Masqués dans le coffre : empreinte SHA-256 (sel propre au coffre, identifiant) ; un identifiant se devine souvent d'après le nom : le masquage évite la lecture directe, la protection reste le mot de passe | existant (0.104.0) |
| Écriture du coffre | Contrôle de révision (une modification concurrente est refusée), relecture après écriture, historique des 30 dernières versions | existant |
| Intégrité du coffre (attestation) | État du coffre signé (ECDSA P-256, SHA-256) par l'administrateur à chaque modification : parties publiques des agents, générations et empreintes SHA-256 de chaque clé, code d'authentification (HMAC-SHA-256) des droits des comptes, compteur. Clé de signature chiffrée par une clé tirée de la clé maîtresse de plateforme ; son empreinte (« ancre ») est gardée dans chaque emballage, protégé par le mot de passe, la clé de sécurité ou le code de secours. Chaque agent vérifie signature et ancre à l'ouverture de sa session et n'accepte que les générations attestées ; l'administrateur vérifie aussi comptes et clés personnelles avant toute remise de clé. Une clé personnelle créée par l'agent porte une preuve de continuité (HMAC tiré d'un échange ECDH avec une clé « témoin ») | existant |
| Version antérieure du coffre | Compteur signé ; plus haut compteur retenu par chaque poste et lu dans l'historique du coffre : une version antérieure remise en place est signalée et bloque les saisies jusqu'à la réparation | existant |
| Restauration et compromission | Après toute restauration du coffre : renouvellement de toutes les clés (nouvelles clés maîtresses, génération au-dessus de toute génération déjà employée) avant toute saisie. « Tout renouveler » en cas de compromission : clés, clés d'attestation, code de secours, nouvelle clé personnelle et mot de passe provisoire pour chaque compte | existant |

Les mots de passe ne figurent jamais dans le journal. Désactiver un compte supprime ses enveloppes : son mot de passe ne déverrouille plus rien.

## 7. Saisie simultanée et intégrité *(existant, appliqué à chaque journal)*

- **Une saisie = un fichier**, nommé par l'horodatage, l'identifiant de l'agent et un aléa ; deux saisies simultanées ne peuvent pas s'écraser. L'état est reconstitué en relisant le journal ; les postes relisent les nouveaux fichiers toutes les 5 secondes.
- **Conflits** : deux modifications concurrentes de la même donnée sont détectées ; la première est appliquée, la seconde est conservée et signalée pour arbitrage. Rien n'est perdu.
- **Corrections et annulations** : de nouvelles saisies, avec leur motif ; l'historique reste intact.
- **Chaînage et repères** : chaque saisie référence la précédente du même agent ; chaque agent laisse un repère chiffré dont le compteur ne recule jamais. Le contrôle d'intégrité (connexion, puis toutes les 15 minutes) signale les saisies disparues, les fichiers illisibles et les trous du chaînage, **journal par journal** (socle, puis chaque module).
- **Instantanés** : regroupement chiffré des saisies d'un mois clos, reconstruit au besoin ; les fichiers d'origine font foi.
- **Dossier de secours** (facultatif) : second dossier synchronisé par les postes ou par une tâche robocopy du service informatique, sans suppression ni écrasement d'un fichier plus récent.
- **Travail hors réseau** (postes désignés) : outil mis en cache (`sw.js`, empreintes SHA-256 contrôlées) et copie locale des données chiffrées ; disque chiffré (BitLocker) et liste nominative des postes exigés.
- **Anomalie** : liste des fichiers à restaurer à l'identique ; réparation depuis une copie complète (seuls les fichiers absents ou illisibles) ; quarantaine des fichiers illisibles, jamais de suppression.

## 8. Imports *(existant : liste des patients depuis la version 0.6.4, historique des mesures depuis la version 0.7.0)*

Tous les fichiers importés sont **lus dans le navigateur** ; ils ne sont ni copiés sur le partage, ni envoyés ailleurs.

| Import | Fonctionnement |
| --- | --- |
| Liste des patients exportée du DPI (CSV ou Excel) | Un agent exporte la liste depuis le DPI et l'ouvre dans Tessera. Attribution des colonnes au moment de l'import (l'export diffère d'un DPI à l'autre), mémorisée dans les réglages ; **découpage d'une colonne qui regroupe plusieurs champs** (voir ci-dessous) ; correspondance des valeurs (sexe, codes d'unité, formats de date) ; aperçu ; enregistrement en un lot annulable. L'IPP est indispensable pour retrouver la fiche d'un import à l'autre. |
| Historique des mesures (registre du service ou classeur Excel existant) | Import existant d'Isocont, adapté (existant depuis la version 0.7.0) : un lot pour Patients et un lot pour Isocont, liés (annulation conjointe, pas de doublon si relancé). |

**Colonne regroupant plusieurs champs.** Certains DPI exportent le nom, le prénom et le nom de naissance dans une seule colonne. L'import permet d'attribuer une colonne à plusieurs champs et de la découper selon une règle choisie sur un aperçu des premières lignes :

- **séparateur** : virgule, point-virgule, barre, parenthèses ;
- **mot-clé** introduisant le nom de naissance : « née », « né », « NN », « nom de naissance » (réglables) ;
- **convention d'écriture** : nom en majuscules, prénom en minuscules (« DUPONT Marie-Claire ») ; les noms composés en majuscules (« LE GALL », « DE LA FONTAINE ») restent ensemble.

*Existant (0.6.4)* : la règle « NOM PRENOM Né(e) NOMNAISSANCE » décrite ci-dessous (exemple de Sillage), colonnes séparées (nom, prénom, nom de naissance) et colonne « chambre et lit » découpée ; *à construire* si un autre DPI le demande : séparateurs et mots-clés réglables. La règle est enregistrée avec le modèle d'import. Les lignes que la règle ne permet pas de découper sans doute (aucun nom en majuscules, mot-clé absent, plusieurs lectures possibles) sont **signalées dans l'aperçu** et corrigées à la main avant l'enregistrement. La fiche est retrouvée par l'IPP, à défaut par le numéro de séjour, puis par les doublons possibles (nom, prénom, nom de naissance, date de naissance, sexe) rattachés seulement après confirmation ; un découpage validé est gardé pour la fiche, et une correction manuelle n'est pas écrasée par l'import suivant (l'écart est signalé).

**Exemple : liste des patients présents exportée de Sillage** (fichier de démonstration aux données fictives fourni par le porteur le 7 novembre 2026). Fichier CSV séparé par des points-virgules, encodé en Windows-1252 (lu comme les autres imports : UTF-8 d'abord, puis Windows-1252), lignes vides en fin de fichier ignorées. Correspondance proposée par défaut :

| Colonne de l'export | Champ de Tessera | Remarque |
| --- | --- | --- |
| `IEP` | Numéro de séjour | Identifiant d'épisode : **change à chaque séjour** (voir ci-dessous) |
| `Sexe` | Sexe | `F` / `M` |
| `Nom prénom` | Nom, prénom, nom de naissance | Découpée : « NOM PRENOM Née NOMNAISSANCE », mot-clé `Née` ou `Né` toujours présent, même si le nom de naissance est identique |
| `Né·e le` | Date de naissance | JJ/MM/AAAA |
| `Entrée` | Date d'entrée du séjour | JJ/MM/AAAA |
| `RM`, `RH` | Unité médicale, unité d'hébergement | Codes d'unité du DPI (confirmé), à faire correspondre aux services de Tessera |
| `Loc.` | Chambre et lit | Ex. `HD412-U` = chambre 412, lit U (unique) ; P = côté porte, F = côté fenêtre (confirmé). Le préfixe (`HD`) est conservé tel quel |
| `Médecin responsable` | Non importé par défaut | Médecin référent du DPI, distinct des médecins de 1re et 2e ligne de Tessera |
| `Commentaires` | Non importé | Texte libre : risque de données cliniques |

**Identifiant d'épisode (IEP) et identifiant permanent (IPP).** L'IEP identifie un séjour, l'IPP identifie le patient pour toute sa vie. Si l'export ne contient que l'IEP, une réadmission arrive avec un nouvel IEP : Tessera doit alors rattacher le patient à sa fiche existante par la détection des doublons (nom, prénom, nom de naissance, date de naissance, sexe), avec confirmation dans l'aperçu. Le registre de l'isolement et de la contention exige l'identifiant du patient : **l'ajout de l'IPP à l'export est à demander** à l'administrateur du DPI ; à défaut, il est saisi dans Tessera.

**Découpage du nom.** Dans l'export de Sillage, tout est en majuscules sauf le mot-clé `Né` ou `Née` (confirmé par le porteur) : un nom composé sans trait d'union (« LE GALL ») ne se distingue donc pas d'un prénom par l'écriture. Règles appliquées dans l'ordre :

1. **Le mot-clé sépare le nom de naissance** : ce qui suit `Né` ou `Née` est le nom de naissance.
2. **Le nom de naissance sert de repère** : si le texte avant le mot-clé commence par le nom de naissance, ce nom est le nom d'usage et le reste est le prénom (« LE GALL MARIE Née LE GALL » → nom LE GALL, prénom MARIE). C'est le cas de la plupart des hommes et des femmes qui portent leur nom de naissance.
3. **Sinon, le dernier mot avant le mot-clé est le prénom**, le reste est le nom ; un prénom composé avec trait d'union reste entier.
4. **Vérification** : toute ligne découpée par la règle 3 avec plus de deux mots avant le mot-clé est signalée dans l'aperçu (nom composé ou prénom composé sans trait d'union) ; le découpage validé est gardé pour cette fiche aux imports suivants.

Le prénom est affiché avec une initiale majuscule (« Marie », « Jean-Pierre ») ; le nom reste en capitales.

**À prévoir par l'établissement** : le fichier exporté du DPI contient des données nominatives en clair sur le poste. Il doit être enregistré dans un dossier aux droits restreints et supprimé après l'import. Aucune interface automatique avec le DPI n'est prévue à ce stade ; des flux HL7 (profil IHE PAM, extension française) pourraient être étudiés plus tard avec le service informatique.

## 9. Sécurité applicative

- Politique de sécurité du contenu stricte : aucun script chargé hors de l’application (le fichier tiers ML-KEM est copié dans l’application et contrôlé par son empreinte), aucune requête réseau, aucun formulaire envoyé ; analyse automatique du code par CodeQL (0.97.0).
- Interface construite sans interprétation HTML des données saisies (pas d'`innerHTML`) : pas d'injection de script par une donnée, y compris par un fichier importé.
- Aucune donnée de patient conservée dans le navigateur après fermeture ; seuls le dernier dossier ouvert, le service affiché et des préférences d'affichage sont mémorisés localement.
- Code public, sans minification, relisible ; empreinte SHA-256 de chaque fichier publiée avec chaque version.

### Modèle de menace

| Menace | Couverture |
| --- | --- |
| Vol ou copie du dossier de données | Données chiffrées ; inexploitables sans moyen de déverrouillage |
| Lecture par un agent sans droit sur le partage | Droits NTFS ; chiffrement |
| Agent lisant un module auquel il n'a pas droit | **Impossible sans la clé du module** : la séparation est cryptographique |
| Agent lisant un autre service du même module | Filtré par l'interface seulement (choix assumé, voir § 3) ; saisies nominatives et chaînées ; ouverture des fiches patients tracée si l'établissement active la traçabilité des consultations (0.101.0) |
| Agent autorisé outrepassant son rôle dans un module | Rôles appliqués par l'interface, **et à la lecture sur chaque poste** depuis 0.74.0 : une saisie signée hors des droits de son auteur (à la date de la saisie) n'est appliquée nulle part et est signalée à l'administrateur. Restent permises, faute de pouvoir les rejouer : les permissions qui dépendent de l'état du module, les données ajoutées, les contrôles fins (service, règles métier) |
| Agent écrivant une saisie ou un réglage au nom d'un autre (journal du socle, clé de plateforme détenue par tous) | **Signature des saisies** (0.72.0) : écartée et signalée sur tous les postes ; remise des clés confirmée par l'administrateur (0.71.0) |
| Copie du coffre et essais de mots de passe hors ligne | PBKDF2 600 000 itérations, règle renforcée des mots de passe (0.75.0) ; second facteur exigible par rôle : sans la clé, aucun essai possible ; identifiants masqués (0.104.0) |
| Essais de mots de passe sur un poste | 5 essais libres, puis attente croissante jusqu'à 15 minutes (0.104.0) ; contournable en changeant de poste ou en vidant le navigateur : frein, pas barrière |
| Formule piégée dans un export CSV ouvert dans un tableur | Cellules neutralisées (0.77.0) |
| Horloge d'un poste décalée (échéances légales faussées) | Écart avec le serveur du partage signalé et tracé (0.77.0) |
| Agent retiré ayant gardé une ancienne clé en mémoire | Nouvelle génération de clé : il ne lit pas les saisies postérieures au retrait |
| Agent gardant un accès en écriture au partage et la clé de plateforme, qui modifie le coffre (partie publique substituée, rôles ajoutés, fausse génération, version antérieure recopiée) | **Attestation du coffre** : signature vérifiée par chaque agent, comptes et clés personnelles vérifiés par l'administrateur avant toute remise de clé ; anomalie signalée, réparation guidée (dernière version attestée, renouvellement des clés). Il peut encore rendre le coffre inutilisable (suppression, altération) : les sauvegardes et l'historique du coffre y répondent |
| Altération d'un fichier | Rejetée (chiffrement authentifié) et signalée |
| Code de l'application modifié | Hébergement intranet maîtrisé, empreintes SHA-256, `connect-src 'none'` empêchant l'exfiltration par le réseau ; sur le partage : dossier en lecture seule pour les agents, mise à jour contrôlée, contrôle quotidien ; adaptation locale (serveur d'agenda, dossier des données) comparée chaque jour à celle notée par la mise à jour |
| Fichier d'export du DPI laissé sur un poste | Hors application : règle d'organisation (dossier restreint, suppression après import) |
| Poste compromis (enregistreur de frappe, etc.) | Hors périmètre de l'application : relève de la sécurité du poste |
| Perte de tous les moyens de déverrouillage | Données irrécupérables par conception : deux clés d'administration dont une au coffre, code de secours papier scellé |

## 10. Sauvegarde et restauration

- Sauvegarder le dossier entier comme tout partage de fichiers ; les sauvegardes sont chiffrées de fait.
- Restaurer = remettre les fichiers en place. Les fichiers de saisie sont indépendants : une restauration partielle ne corrompt pas le reste.
- `coffre.json` est indispensable : sans lui, aucune donnée d'aucun module n'est lisible. Il doit figurer dans chaque sauvegarde.
- Après une restauration du coffre (historique, copie sous scellé, copie complète), l'administrateur renouvelle toutes les clés avant que les agents puissent saisir : une version ancienne du coffre peut contenir des clés remises à des agents retirés depuis.
- Tester une restauration lors de la recette, puis une fois par an.
- **Dossier de secours** : le vérifier avant de compter dessus (*Vérifier la copie de secours…*, rappel à 90 jours). Des saisies abîmées se reprennent une à une (*Restaurer depuis un dossier de secours…*) ; le coffre a sa propre restauration.
- **Remplacer les scripts robocopy installés avant la 0.149.0** : ils pouvaient recopier une saisie modifiée sur la bonne version.

## 11. Mise à jour et vérification

1. Télécharger la version (dépôt GitHub, étiquette de version). Depuis 0.74.0, une version stable ou bêta n'est publiée que si les tests passent, si son commit porte une signature vérifiée et après approbation du porteur ; depuis 0.96.1, pour le moment, la version publiée est celle de `main`, mise à jour à chaque demande de fusion validée par le porteur après réussite des tests et du parcours des écrans sur GitHub.
2. Vérifier les empreintes : `Get-FileHash -Algorithm SHA256 .\app\js\*.js` (PowerShell), à comparer avec le fichier d'empreintes publié.
3. Remplacer le dossier `app` sur le serveur web. Les données ne sont pas touchées. **En phase pilote sur GitHub Pages**, ces étapes sont faites par le porteur du projet à chaque publication ; les postes affichent le bandeau *Recharger la page*.
4. Le format des données est versionné, module par module : une nouvelle version lit les données des versions antérieures.
5. **Mise en production** : à partir d'un dossier vide ; l'historique des mesures et la liste des patients sont importés ensuite (§ 8).

## 12. Conformité

| Sujet | Analyse | À valider par |
| --- | --- | --- |
| Hébergement de données de santé (art. L. 1111-8 du code de la santé publique) | Les données restent sur l'infrastructure de l'établissement, sans prestataire. La certification d'hébergeur de données de santé (HDS) s'impose à qui propose un service d'hébergement ; elle ne devrait donc pas s'appliquer ici, mais tout projet est examiné au cas par cas ([Agence du numérique en santé](https://esante.gouv.fr/faq/quel-est-le-champ-dapplication-de-la-legislation-relative-lhebergement-de-donnees-de-sante-caractere-personnel)). | Délégué à la protection des données (DPO, référent RGPD), service informatique |
| RGPD | **Un traitement par module** à inscrire au registre des traitements (Patients, Isocont, Agenda, Véhicules, Suivi médical, Demandes de travaux, Messagerie, Salles et bureaux, Informations du service, Équipe, Documents, Congés, Contrôles, Audits internes, Retours, Formations, Heures supplémentaires, Données cliniques) ; données du personnel et données cliniques soumises à avis, livrées désactivées (onglet « Validations ») ; analyse d'impact probablement requise ([liste CNIL](https://www.cnil.fr/sites/default/files/atoms/files/liste-traitements-avec-aipd-requise-v2.pdf)). Minimisation : aucune donnée clinique ; la fiche patient ne garde que ce qui sert à plusieurs modules. | Délégué à la protection des données |
| Registre légal (art. L. 3222-5-1 du code de la santé publique) | Le module Isocont produit le registre ; son statut de support officiel relève d'une décision de l'établissement. | Direction |
| Hébergement du code sur GitHub pendant le pilote | Seul le code est servi par GitHub ; aucune donnée n'y transite. Double authentification sur le compte du porteur. | Service informatique, responsable de la sécurité informatique, délégué à la protection des données |
| Politique de sécurité | Navigateurs, clés USB, droits du partage, postes hors réseau, fichiers exportés du DPI. | Responsable de la sécurité informatique |

## 13. Limites connues

- Contrôle des rôles et cloisonnement entre services d'un même module côté poste (voir le modèle de menace).
- Pas d'interface automatique avec le DPI : import manuel d'un fichier.
- Pas de notification hors de l'application (courriel, SMS) : les alertes s'affichent à l'ouverture.
- Firefox et Safari ne permettent pas d'ouvrir un dossier réseau.
- Pas de connexion avec la session Windows à ce stade (étudiée pour plus tard).
- Les saisies sont signées et les droits de leur auteur contrôlés à la lecture (0.72.0 à 0.74.0). Restent hors de ce contrôle : les permissions « pour soi » qui dépendent de l'état du module, les données ajoutées, les traces des comptes ; un coffre ancien n'exige la signature qu'après décision de l'administrateur. Les enveloppes, en clair dans le coffre, laissent voir quels comptes détiennent les clés maîtresses (administrateurs).
- Second facteur essayé avec l'authentificateur virtuel de Chrome et des clés simulées dans les tests : essai avec de vraies clés (dont deux clés pour un même agent) à faire en recette. Au changement de mot de passe, une clé que l'agent ne présente pas est retirée et doit être réenregistrée.
- Clés P-384 : vérifier une saisie signée en P-384 demande 6 à 7 fois plus de calcul qu'en P-256 ; la connexion d'un poste s'allonge d'autant pour les saisies concernées (environ 5 minutes de calcul au lieu de 1 à 10 services sur 2 ans si toutes les saisies étaient en P-384 ; `docs/test-de-charge.md` § 3 ter).
- Marques d'effacement : la restauration d'une copie complète dans un dossier vide, avant toute connexion, suit encore toutes les marques de la copie (une saisie écartée à tort se retrouve par « Réparer depuis une copie », qui contrôle les marques) ; une marque « document effacé » glissée bloque l'écriture d'une nouvelle version du document (la clé reste lisible) ; un agent qui peut écrire sur le partage peut toujours supprimer des fichiers (détecté par le contrôle d'intégrité, réparé depuis le dossier de secours ou une copie).
- Accessibilité : un relevé automatique sans défaut ne vaut pas conformité au RGAA ; l'audit manuel (clavier, lecteur d'écran) reste à faire (`docs/accessibilite.md`).
- Horloge du poste : si le partage reprend la date du poste au lieu de la sienne, aucun écart n'est mesurable.
- Une donnée protégée « par l'écran » (droits plus restreints que son module) reste chiffrée par la clé du module : un agent du module techniquement compétent pourrait la lire ; seule la protection par clé propre l'en empêche.
- Consultation tracée d'un message chiffré, bris de glace, limites « patients présents » : garanties par l'application et la traçabilité, pas par la cryptographie (la clé est détenue par les rôles concernés).
- Entretiens des agents chiffrés : restent lisibles en clair l'auteur, les dates et la liste des clés lectrices (donc l'agent concerné si l'entretien est partagé avec lui).
- Un fichier exporté (documents, registres, agenda .ics) sort du chiffrement ; un lecteur peut toujours recopier ce qu'il voit à l'écran.
- Chiffrement post-quantique (fonction désactivée par défaut) : les signatures et l'attestation du coffre restent ECDSA (signatures hybrides mises de côté par le porteur : une signature ne peut être falsifiée qu'une fois un ordinateur quantique disponible, pas rétroactivement) ; les générations remises en enveloppes classiques avant l'activation restent exposées à une copie déjà faite, d'où « Tout renouveler » après activation ; ML-KEM vient d'une bibliothèque tierce non auditée de façon indépendante (emploi toujours hybride).
- Traçabilité des consultations (fonction désactivée par défaut) : seule l'application trace ; un détenteur de clé qui lit les fichiers directement ne laisse pas de trace ; des traces en attente (20 secondes au plus) sont perdues si le navigateur est fermé brutalement.
- Effacement des données échues : les sauvegardes du service informatique, le miroir robocopy et l'historique du coffre gardent leurs copies jusqu'à leur propre rotation ; un poste resté ouvert garde les données en mémoire jusqu'à sa synchronisation suivante.
- Détection d'une version antérieure du coffre : par les postes qui ont vu une version plus récente et par l'historique du coffre ; si l'historique a aussi été supprimé, un poste neuf ne peut pas la détecter.
- Texte « réservé au pôle » ou « réservé au service social » : masqué à l'écran, sans clé distincte ; un agent qui détient la clé du module et des compétences techniques pourrait le lire.
- Mode secours : il ne remplace pas un réseau. Sans réseau, seul un poste désigné avec une copie locale continue ; plusieurs postes peuvent s'échanger leurs saisies si l'établissement l'active. L'import de la sauvegarde du DPI dans les modules reste à construire.
- Règle « un patient, un poste » : appliquée par l'écran du plan de soins, pas revérifiée au journal ; deux attributions simultanées sur deux postes séparés ne se voient qu'après un échange.
- Copies limitées à des services : une saisie récente d'un autre service peut arriver, chiffrée, jusqu'au classement suivant .
- Poste retiré : un agent sans accès au module Secours du DPI ne voit pas le retrait ; pour lui, les saisies de ce poste s'appliquent.
- Copie complète (fichier unique) : sans les fichiers joints, les préférences et « Mes tâches », ni les historiques des connexions et des consultations ; ils sont dans la copie de secours du dossier.
- Fichiers de l'information médicale et documents légaux en PDF : en clair sur le poste de l'agent.
- Formats officiels de l'ATIH : jamais essayés avec les logiciels de contrôle de l'Agence.
- Compte provisoire : un poste qui n'a pas reçu la fermeture ou le refus laisse le compte s'ouvrir ; si les clés changent pendant l'incident, il peut ne plus s'ouvrir avant sa validation.
- Copie de la sauvegarde du DPI : une clé publique ne prouve pas l'origine d'un fichier ; documents de plus de 500 Mo laissés de côté.
- Validation d'une même prise sur deux postes avant leur synchronisation : les deux saisies sont gardées et signalées (« ×2 »), pas empêchées.
- Module de l'établissement non isolé (choix de l'administrateur) : il s'exécute dans la page ; l'approbation fixe son code, elle ne remplace pas sa relecture.

## 14. Recette technique — liste de contrôle

- [ ] Empreintes SHA-256 des fichiers vérifiées.
- [ ] Phase pilote : `https://tessera-sante.github.io` autorisé par le proxy pour les postes concernés ; double authentification du compte GitHub du porteur confirmée.
- [ ] Production : application servie en HTTPS sur l'intranet ; certificat reconnu par les postes.
- [ ] Dossier de données créé ; droits NTFS limités au groupe des utilisateurs.
- [ ] Poste type : ouverture du dossier, initialisation, saisie, relecture depuis un second poste.
- [ ] Saisie simultanée depuis deux postes : aucune perte, conflit signalé.
- [ ] Modules cliniques, s'ils sont retenus : fonction activée dans « Validations » avec la référence de l'avis ; exercice de panne (activation du mode secours, saisies, arrêt, reprise validée, plan imprimé sur 24 heures).
- [ ] Module activé dans un service et pas dans un autre : un agent du second service ne le voit pas.
- [ ] Agent sans droit sur un module : les fichiers de ce module restent illisibles pour son compte.
- [ ] Retrait d'un droit : l'agent retiré ne lit plus les nouvelles saisies ; un autre agent lit tout l'historique.
- [ ] Import d'une liste de patients exportée du DPI (données fictives) : colonnes attribuées, aperçu, annulation.
- [ ] Clé de sécurité enregistrée puis utilisée pour déverrouiller (si retenue) ; second facteur : clé associée au mot de passe, connexion refusée sans la clé (si retenu).
- [ ] Signature des saisies : panneau « Signature des saisies » sans saisie écartée après la recette ; exigence en vigueur.
- [ ] Horloge : un poste volontairement décalé de 10 minutes affiche le bandeau d'écart.
- [ ] Droits NTFS du sous-dossier des exports restreints ; durée de conservation des exports confirmée.
- [ ] Sauvegarde puis restauration du dossier testées ; copie de secours vérifiée sans défaut.
- [ ] Postes : installation essayée sur chaque type de poste, `tester-ce-poste.cmd` sans échec ; *Essais de Tessera* sans échec.
- [ ] Gardien, s'il est retenu : dossier `gardien` en lecture seule pour les agents, copie de secours faite, alerte visible.
- [ ] Plusieurs postes, s'ils sont retenus : échange par relais et par clé navette entre deux postes débranchés du réseau, puis réunion des saisies.
- [ ] Vérification qu'aucune requête sortante n'est émise (outils de développement, onglet Réseau).
- [ ] Mode formation : seules les données fictives s'affichent.
- [ ] Donnée ajoutée à clé propre : un agent sans rôle coché ne déchiffre pas le journal `modules\d-<identifiant>\` ; un agent coché la lit et la modifie.
- [ ] Instantané de la Vue d'ensemble : chaque part rangée dans le journal de sa donnée ; un agent sans la clé d'un journal ne voit pas les colonnes correspondantes.
- [ ] Impression en noir et blanc : PDF sans couleur, papier à en-tête compris.
