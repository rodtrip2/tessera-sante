# Écrire un module pour Tessera Santé

*Guide du développeur de modules — version 0.165.0 (26 décembre 2026). Exemple complet : `exemples/module-pharmacie/`. Contrôle automatique : `node scripts/verifier-module.mjs`.*

Tessera Santé est fait d'un **socle commun** (connexion, comptes, services, droits, chiffrement, stockage, journal, administration) et de **modules** activés service par service. Ce guide dit comment écrire un module qui s'intègre à tout Tessera **sans modifier le socle** : il déclare ce qu'il est, ce qu'il fournit, ce dont il dépend et ce qu'il ajoute, et le socle fait le reste (droits, clés, réglages, onglet Validations, conservation, journal, barre des modules).

## 1. Deux façons de distribuer un module

| Voie | Qui relit le code | État |
| --- | --- | --- |
| **Contribution au dépôt** : demande de fusion sur `tessera-sante/tessera-sante`, relue par le porteur du projet | le porteur du projet, aidé du contrôle automatique et des tests sur GitHub | ouverte (0.114.0) |
| **Module ajouté par l'établissement** : fichiers posés à part dans l'installation de l'établissement, chargés seulement si leur empreinte a été approuvée par l'administrateur, livrés désactivés | le service informatique et le responsable de la sécurité informatique (RSSI) de l'établissement | ouverte (0.115.0, § 8) ; fonction soumise à avis, livrée désactivée |

**Cadre isolé (0.121.0)** : un module ajouté par l'établissement s'exécute par défaut dans un cadre isolé (§ 9), où le navigateur lui impose ses permissions. Les modules officiels du dépôt, relus par le projet, s'exécutent dans la page.

**Pourquoi la relecture compte** : un module qui n'est pas isolé s'exécute dans la même page que le socle. Il pourrait donc, techniquement, lire les clés ouvertes de l'agent connecté. Les règles « un module ne voit jamais le coffre, les clés ni les comptes » tiennent par le contrôle automatique et par la relecture, pas par une barrière technique. Un module n'est jamais utilisé sur des données réelles sans avoir été relu.

## 2. Règles d'un module (charte)

Les règles marquées ✔ sont vérifiées par `scripts/verifier-module.mjs` ; les autres le sont à la relecture.

**Licence et forme**
- ✔ Licence EUPL-1.2 ou compatible (liste : `SIC.modules.LICENCES`), en-tête `// SPDX-License-Identifier: …` en première ligne de chaque fichier.
- ✔ HTML, CSS et JavaScript sans dépendance ni étape de construction ; aucun script, cadre ni service extérieur ; aucune connexion sortante (`fetch`, `XMLHttpRequest`, `WebSocket`…) ; aucune adresse web dans le code (sauf `depot` dans le contrat).
- ✔ Écran construit avec l'aide `h()` du socle : jamais `innerHTML`, `outerHTML`, `document.write`, jamais d'attribut `style` (la règle de sécurité de la page le refuse), jamais `alert`, `confirm`, `prompt` (utiliser `SIC.ui.alerte`, `await SIC.ui.confirmer(…)`, `await SIC.ui.demander(…)`), jamais `eval` ni `new Function`.
- ✔ Le module ne lit le socle que par l'objet global `SIC` (aucun `require`), ne touche pas au stockage du navigateur (`localStorage`, `indexedDB`).
- Logique métier séparée de l'interface (deux fichiers), avec ses tests sous Node.

**Données et sécurité**
- ✔ Jamais d'accès au trousseau, au coffre, aux clés, aux comptes ni au chiffrement (`SIC.crypto`, `SIC.Dossier`, `trousseau`, `coffre`…).
- Le module n'écrit que dans son propre journal, par `session.enregistrer(type, data)` ; il ne lit un autre module que par une **fourniture** déclarée, en lecture seule.
- ✔ Ses types de saisie commencent par son identifiant en majuscules (`pharmacie` → `PHARMACIE_COMMANDE`).
- Toute saisie datée déclare sa conservation (§ 3, `conservation`) ; toute donnée concernant une personne figure dans l'export du droit d'accès (`interface.droitAcces`).
- ✔ Aucune donnée réelle : le module fournit son jeu de démonstration, marqué « (fictif) ».

**Fonctionnement**
- Une fonction qui demande un avis (délégué à la protection des données, ressources humaines, direction des soins…) est déclarée dans `avis` : elle est livrée désactivée et apparaît dans l'onglet « Validations ». Un module qui porte des données cliniques est entièrement soumis à avis (`masquerModule: true`).
- Toute option qui change un comportement est désactivée par défaut ; tout réglage a une valeur par défaut, validée à la lecture.
- Une fourniture publiée ne change jamais de sens : une nouvelle version s'ajoute à côté de l'ancienne.

**Interface**
- Français, vocabulaire du soin et du droit ; sigles écrits en toutes lettres à leur première mention (« délégué à la protection des données (DPO, référent RGPD) », « service informatique » et jamais « DSI » seul).
- Thème clair et sombre par les classes et variables du socle ; textes de 12 px au moins ; contraste conforme (relevé d'accessibilité sur GitHub).

## 3. Le contrat du module

Le fichier de logique déclare un objet au registre : `SIC.modules.declarer(contrat)`. Le registre refuse un contrat incomplet, avec un message qui dit quoi corriger.

| Élément | Obligatoire | Contenu |
| --- | --- | --- |
| `id` | oui | identifiant : minuscules, chiffres, tirets (`pharmacie`) |
| `libelle`, `version` | oui | nom affiché ; version du module (`1.0.0`) |
| `contrat` | oui (3) | format du contrat : `3` pour un module d'un autre développeur (0.120.0) ; le format 2 (0.114.0) reste lu par le registre, mais le contrôle automatique et l’approbation exigent le format 3 |
| `identifiant` | oui (3) | identifiant unique au monde : `<éditeur>/<id>` (`mon-hopital.fr/pharmacie`) |
| `permissions` | oui (3) | ce que le module demande, pris dans le catalogue du socle, avec la raison montrée à l'administrateur : `[{ id: 'exporter', raison: '…', obligatoire: false }]` (§ 3 bis) |
| `dependances` | oui (3) | `{ socle: '0.120.0', modules: [{ id, version, obligatoire, raison }], donnees: [{ fourniture, version, obligatoire, raison }] }` : remplace `socle` et `besoins` |
| `socle` | oui (2) | format 2 : plus petite version de Tessera compatible (`0.114.0`) ; refusé si Tessera est plus ancien |
| `auteur`, `licence`, `depot` | auteur et licence | nom ou organisation ; licence (`EUPL-1.2`…) ; adresse du dépôt du module |
| `dessin` | oui | icône : tracés SVG d'un dessin au trait 24 × 24 (`['M8 3h8v4H8z', …]`) |
| `theme` | non | groupe de l'onglet d'administration : `soins`, `organisation` (par défaut), `equipe` |
| `groupes` | non | place dans la barre par groupes : `[{ groupe, rang, libelle, onglets }]`, `groupe` parmi `agenda`, `documents`, `unite`, `patient`, `equipe`, `logistique`, `qualite`, `autres`, ou `seul` (bouton propre), `entete` (icône en haut de l'écran), `menu` (menu « Plus ») ; `onglets` pour n'y montrer qu'une partie du module ; sans déclaration, groupe du thème (0.130.0) |
| `epingle` | non | favoris proposés : `{ rang, roles: ['IDE'] }` (barre des modules, après « Aujourd'hui ») |
| `acces` | oui | accès cochables pour les rôles : `[{ code, libelle, types }]` |
| `droits` | oui | `SIC.droits.creer({ roles, droits, acces, typesAdmin, rolesFournis, module, lireAcces, … })` |
| `saisies` | oui | `{ types, reduire(evts), controler(type, data, ctx), cibles(etat, e), champ(e) }` |
| `saisies.sansAnnulation`, `saisies.droitSaisie` | non | types qui ne s'annulent pas depuis le journal (`[types]`) ; droit qui dépend du contenu d'une saisie, vérifié à la lecture du journal : `droitSaisie(type, data, roles, config, trouver)` (0.132.0) |
| `saisiesRetirees` | non | réservé au module Secours du DPI : `saisiesRetirees(evts)` désigne les saisies d'un poste retiré, que le socle exclut du calcul de tous les modules jusqu'à leur relecture (0.158.0) |
| `reglages` | oui | `{ defaut, groupes, exclus }` : valeurs par défaut et export des réglages |
| `vues` | oui | `{ onglets: [{ code, libelle }] }` ; les écrans sont fournis par l'interface |
| `formation` | oui | `{ generer(config) }` : saisies fictives `[{ at, type, data }]` |
| `fournitures` | non | données lues par d'autres modules : `[{ nom: 'pharmacie.enAttente', version: 1, libelle, niveau, champs, lire(etat, options) }]` ; `libelle` et `niveau` (`ordinaire`, `sensible` par défaut, `clinique`) sont montrés à l'administrateur qui accorde la lecture |
| `besoins` | non (2) | format 2 : fournitures attendues `[{ fourniture: 'equipe.referents', version: 1, obligatoire: false }]` ; au format 3, `dependances.donnees` |
| `avis` | non | fonctions soumises à avis : `[{ code, libelle, interlocuteurs: ['dpo', 'rssi', 'si', 'rh', 'soins', 'juridique', 'representants'], categorie: 'clinique' \| 'personnel' \| 'autre', description, ou, masquerModule }]` |
| `conservation` | si saisies datées | `{ categorie, libelle, objets: { TYPE: 'champ' }, duree: { libelle, depart, personnel } }` : `duree` ajoute une durée propre au module dans les réglages de conservation |
| `cles` | non | clés propres : `{ prefixes: ['ph-'], noms(config, comptes, avecEtat), remise(nom, compte, config, membre) }` ; sans `remise`, la clé n'est remise qu'aux agents qui ont droit au module ; préfixes `d-` et `r-` réservés au socle. Forme déclarée sans code (0.123.0, seule permise à un module isolé) : `{ par: 'service', prefixe: 'ph-' }` : une clé par service (`ph-s.<service>`), remise aux agents affectés au service qui ont droit au module et aux rôles qui voient tous les services ; chaque saisie qui porte `data.service` est rangée sous la clé de ce service et n'est lue que par eux. **À réserver aux données du service** (commandes, organisation) : une donnée saisie pour un patient reste sous la clé du service où elle a été saisie, et les agents d'un autre service ne la lisent pas après un changement de service ; des données qui doivent suivre le patient restent sous la clé du module, cloisonnées par l'écran selon le service où le patient est présent (avertissement montré à l'approbation d'un module qui demande `cles-propres` et lit `patients.…`) |
| `migrations` | non | étapes numérotées `[{ numero: 1, libelle, appliquer }]` |

## 3 bis. Permissions et dépendances (0.120.0)

Comme sur un téléphone, le module dit ce qu'il demande et pourquoi, et l'administrateur accorde ou refuse chaque permission (Administration → Modules installés).

| Permission | Niveau | Ce qu'elle permet |
| --- | --- | --- |
| `exporter` | ordinaire | créer des fichiers enregistrés sur le poste (exports) |
| `importer` | ordinaire | lire un fichier choisi par l'agent sur son poste |
| `notifier` | ordinaire | afficher un nombre à traiter sur son icône et des informations dans « Aujourd'hui » |
| `agents` | sensible | lire la liste des agents des services (noms et rôles) |
| `cles-propres` | sensible | chiffrer une partie de ses données avec des clés propres (obligatoire pour un module qui déclare `cles`) |
| `donnees-cliniques` | clinique | enregistrer des données cliniques (soumise aussi à l'onglet Validations) |
| `lire:<fourniture>` | celui de la fourniture | lire une donnée d'un autre module : demandée par `dependances.donnees`, jamais dans `permissions` |

Aucune permission ne permet de se connecter au réseau, de lire les clés, le coffre, les comptes ou les mots de passe, d'écrire dans le journal d'un autre module, ni de lire le dossier des données ou le stockage du poste.

- **Permission facultative refusée** : le module doit masquer la fonction qui en dépend. Il le vérifie par `SIC.modules.permis(id, 'exporter', config)` ; il lit une donnée d'un autre module par `SIC.modules.lirePour(id, 'equipe.referents', etat, options, config)`, qui renvoie `null` si la lecture n'est pas accordée. La pastille et les informations d'« Aujourd'hui » ne sont affichées par le socle que si `notifier` est accordée.
- **Permission obligatoire non accordée**, ou **module requis absent** : le module est suspendu (masqué, données conservées).
- **Mise à jour** qui demande une permission nouvelle : elle est « à décider » ; obligatoire, le module reste suspendu jusqu'à la décision de l'administrateur.
- **Modules officiels** (livrés avec Tessera) : toutes leurs permissions sont accordées tant que l'administrateur n'en a pas décidé autrement.
- Module isolé (§ 9) : ces permissions sont imposées par le navigateur et toute tentative de dépassement est inscrite au journal. Module non isolé : elles sont vérifiées par le socle là où il est le passage obligé (pastilles, lecture des données d'un autre module, suspension) et, pour le reste, à la relecture.

**Fiche de déclaration** (`module.json`, à côté des fichiers du module) : les mêmes éléments que le contrat, lisibles sans exécuter le code, pour l'écran d'installation et, plus tard, pour un catalogue de modules. Au chargement, le contrat doit annoncer exactement ce que dit la fiche approuvée (identifiant, version, permissions, dépendances, données fournies), sinon le module est écarté.

```json
{ "fiche": 1, "identifiant": "mon-hopital.fr/pharmacie", "id": "pharmacie", "libelle": "…", "version": "1.1.0",
  "auteur": "…", "licence": "EUPL-1.2", "depot": "…",
  "permissions": [{ "id": "notifier", "raison": "…", "obligatoire": false }],
  "dependances": { "socle": "0.120.0", "modules": [], "donnees": [{ "fourniture": "equipe.referents", "version": 1, "obligatoire": false, "raison": "…" }] },
  "fournit": [{ "nom": "pharmacie.enAttente", "version": 1 }], "signature": null }
```

`signature` est réservée à une future signature de l'éditeur (place de marché) ; elle n'est pas encore vérifiée.

Ce que le socle fait à partir du contrat, sans autre code : clé du module remise aux seuls agents qui y ont droit, activation par service et arrêt, rôles selon le service, journal chiffré du module (`modules/<id>/`), annulations, contrôle d'intégrité, onglet d'administration, rubriques du cadre, export et import des réglages, onglet Validations, conservation et effacement des données échues, icône, barre des modules.

## 4. L'interface du module

Le fichier d'interface complète le contrat : `SIC.modules.completerInterface(id, { … })`.

| Élément | Contenu |
| --- | --- |
| `vues` | `{ <code de l'onglet>: function () { return élément } }` |
| `journal` | `{ resume(e), action(e), libelleType(type), effetAnnulation(e) }` : libellés du journal commun |
| `admin` | `{ onglets: function () { return [[code, libellé, [panneaux]]]; }, cadre: function () { return [panneaux]; } }` |
| `pastille` | `function () { return nombre }` : nombre à traiter, sur l'icône |
| `informations` | `function () { return [{ id, titre, detail, ouvrir }] }` : informations de l'agent |
| `droitAcces` | `function (etat, patient) { return [{ libelle, entete, cellules }] }` : export du droit d'accès |
| `encarts` | `{ aujourdhui: function () {…}, patient: function ({ id }) {…} }` (0.125.0) : encart affiché dans « Aujourd'hui » (place réglable par le cadre puis par chaque agent, 0.126.0) ou **onglet du module** dans la fiche d'un patient (0.126.0 : un onglet par module, construit à son ouverture ; `patient` peut renvoyer un élément construit avec `h()`, mise en page libre ; module isolé : l'onglet est un second cadre isolé qui affiche ce que renvoie `patient`) ; renvoie `{ titre, lignes: [{ texte, detail, niveau }], vide }` (niveau : « alerte », « info » ou rien ; 20 lignes au plus, textes courts) ; demande la permission « encart-aujourdhui » (ordinaire) ou « encart-patient » (sensible) ; la fiche du patient ne reçoit que son identifiant, le module n'affiche que ses propres données |

Ce que l'interface peut utiliser : `SIC.ui` (`h`, `modale`, `toast`, `alerte`, `confirmer`, `demander`, `services`, `rendreContenu`, `exporter`, `App.service`) et la session `SIC.ui.App.session` : `ouvert(id)`, `etatModule(id)`, `peut(type)`, `enregistrer(type, data)`, `compteEffectif()`, `roles()`, `nomAuteur(id)`. Rien d'autre.

Le contrôle d'une saisie (`saisies.controler`) reçoit `ctx` : `{ etat, config, peut(type), compte, comptes }`. Il lève une erreur dont le message est montré à l'agent.

## 5. Utilisations croisées entre modules

- **Lire** chez un autre module : déclarer le besoin (`besoins`), puis `SIC.modules.lire('equipe.referents', etatDuFournisseur, options)`. Besoin obligatoire absent : le module ne peut pas fonctionner ; besoin facultatif absent : la fonction qui en dépend est masquée.
- **Fournir** : déclarer la fourniture avec sa version et ses champs ; ne jamais changer le sens d'une version publiée.
  - Isocont fournit `isocont.echeancesJLD`, `isocont.periodes` (périodes d'isolement et de contention sans les pauses, avec le type de lieu, 0.160.0) et `isocont.suiviJuge` (cycles, envois et information des proches de chaque mesure, 0.164.0), et accepte les formulaires `isocont.tiers` et `isocont.jld` (0.164.0).
- **Agir** chez un autre module (0.124.0) : jamais directement (un module n'écrit jamais dans le journal d'un autre), mais en lui **proposant un formulaire prérempli**, que l'agent voit, complète et valide lui-même :
  - le module visé déclare le formulaire dans son contrat : `formulaires: [{ nom: 'travaux.demande', version: 1, libelle, niveau, champs: [{ cle, libelle }] }]` (et `"formulaires": [{ "nom", "version" }]` dans sa fiche), et l'ouvre par son interface : `interface.formulaires['travaux.demande'] = function (valeurs, ctx) { … }` ;
  - le module qui propose le déclare dans ses dépendances : `actions: [{ formulaire: 'travaux.demande', version: 1, obligatoire: false, raison }]`, ce qui demande la permission « proposer:travaux.demande » (niveau du formulaire, ordinaire par défaut) ;
  - il vérifie `SIC.modules.peutProposer(id, nom, config, ouvert)` pour afficher son bouton, puis appelle `SIC.modules.proposer(id, nom, valeurs, config, ouvert)` : seuls les champs déclarés passent (textes de 2 000 caractères au plus, nombres, oui/non) ;
  - un module isolé peut proposer (le formulaire s'ouvre dans la page) ; il ne peut pas encore en accepter. Premier cas : Contrôles et le module d'exemple proposent une « Demande de travaux ».
- Pas de dépendance circulaire : le registre la refuse.

## 6. Démarche

1. Partir de `exemples/module-pharmacie/` : copier les deux fichiers, changer l'identifiant, le préfixe des types et le contenu.
2. Écrire les tests de la logique sous Node (`tests/<id>.test.js`), avec des données fictives.
3. Écrire la fiche `module.json` (§ 3 bis), puis lancer `node scripts/verifier-module.mjs app/js/module-<id>.js app/js/ui-<id>.js` jusqu'à « Module conforme » (la fiche est cherchée à côté du fichier de logique).
4. **Contribution au dépôt** : ajouter les fichiers à `app/js/`, charger la logique dans `app/index.html` avec les autres modules et l’interface dans la liste `SUITE` de `app/js/chargement.js` (écrans chargés après le premier écran, version 0.117.0), ajouter l'écran au parcours des écrans (`tests/ecrans/`), puis ouvrir une demande de fusion en français : ce que fait le module, les avis qu'il demande, ce qui reste à valider.

- **Module livré avec Tessera** (0.128.0) : ses données fictives de démonstration vont dans `app/js/demo-<identifiant>.js` (une ou plusieurs parties `SIC.demoParties` / `SIC.demoSession`, avec un rang qui fixe l'ordre), ajouté aux deux listes `SIC.demo.FICHIERS` (`demo.js`) et `A_LA_DEMANDE` (`chargement.js`) ; la base commune (services, patients, chambres, médecins, dates, `ajouter`, `cfg`) est fournie par `demo.js`. Chargé seulement à la création d'une démonstration ou du jeu de formation. Un module d'un autre développeur garde son `formation.generer`.
- **Module d'un autre développeur** : peut être proposé au catalogue des modules (§ 9 bis), s'il est gratuit.

## 7. Relecture

Le porteur du projet (ou, pour un module ajouté par l'établissement, son responsable de la sécurité informatique) vérifie au minimum :

- que le module ne lit que ce que le § 4 lui ouvre, et n'envoie rien hors du poste ;
- que les fonctions qui demandent un avis sont déclarées dans `avis` ;
- que les données concernant une personne sont reprises dans le droit d'accès et ont une durée de conservation ;
- que le jeu de démonstration montre les cas de figure du module ;
- que les textes respectent le § 2 (Interface).

## 8. Ajouter un module à son établissement

Un établissement peut utiliser un module qui n'est pas dans le dépôt du projet. Le module ne s'exécute qu'après l'approbation de l'empreinte exacte de ses fichiers par l'administrateur : un fichier modifié ensuite sur le serveur n'est pas chargé.

1. **Relecture** : le responsable de la sécurité informatique (ou une personne qu'il désigne) relit le module (§ 7) et lance le contrôle automatique.
2. **Activation de la fonction** : Administration → Validations → « Modules ajoutés par l'établissement » (responsable de la sécurité informatique, service informatique), livrée désactivée.
3. **Dépôt des fichiers** : le service informatique pose les fichiers de chaque version dans son propre dossier, `modules-etablissement\<identifiant>\<version>\`, à côté du dossier `app` (par exemple `\\serveur\applis\TesseraSante\modules-etablissement\pharmacie\1.1.0\module-pharmacie.js`, `ui-pharmacie.js` et `module.json`), puis lance le script de mise à jour (`mettre-a-jour-tessera.cmd`) : il recopie ce dossier dans `app\etablissement\` à chaque mise à jour, sans qu'une version écrase l'autre (0.120.0). Le contrôle d'intégrité de l'application (`verifier-outil.ps1`) ne compte pas ces fichiers comme « en trop ».
4. **Approbation** : Administration → Modules installés → « Approuver un module » : l'administrateur choisit les mêmes fichiers sur son poste, fiche `module.json` comprise ; Tessera les lit sans les exécuter, applique les règles de forme du § 2, calcule leur empreinte et montre les permissions demandées (avec leur raison, rangées par niveau) et les dépendances. L'administrateur coche les permissions facultatives qu'il accorde ; les obligatoires sont accordées avec l'approbation. Un module qui ne respecte pas une règle ne peut pas être approuvé. L'approbation (fichiers, empreintes, fiche, date, auteur, référence de la relecture) et les permissions accordées sont inscrites au journal ; « Modifier les permissions » permet d'y revenir.
5. **Chargement** : à la connexion suivante, Tessera charge les fichiers approuvés ; le navigateur vérifie lui-même leur empreinte (contrôle d'intégrité des scripts). Un module qui ne se déclare pas au format 3, qui n'annonce pas ce que dit sa fiche approuvée, ou qui déclare d'autres modules que lui-même, est écarté. L'écran « Modules installés » montre l'état de chaque module : chargé, refusé (avec la raison), ou fonction désactivée.
6. **Nouvelle version** : déposée dans son propre dossier (`…\pharmacie\1.2.0\`), elle ne change rien tant qu'elle n'est pas approuvée : la version approuvée reste en service. L'administrateur l'approuve par « Approuver une nouvelle version », en voyant les permissions nouvelles ; elle est chargée à la connexion suivante. Le dossier de l'ancienne version peut ensuite être supprimé, ou gardé pour y revenir en le réapprouvant.
7. **Clés** : la clé du module est créée à la connexion suivante de l'administrateur, puis remise aux agents qui y ont droit ; le module s'active ensuite service par service comme les autres.

Limites : Tessera doit être servi par le serveur web de l'établissement (le contrôle d'intégrité des scripts n'est pas garanti quand la page est ouverte comme fichier) ; un module de l'établissement n'est pas gardé dans la copie hors réseau du poste ; retirer l'approbation arrête le chargement à la connexion suivante, les données du module restent conservées.

## 9. Cadre isolé (0.121.0)

Un module ajouté par l'établissement s'exécute par défaut dans un **cadre isolé** : une page à part (`app/cadre-module.html`), chargée dans un cadre que le navigateur coupe de Tessera (attribut `sandbox` sans `allow-same-origin`). Le module n'y voit ni les clés, ni le coffre, ni les comptes, ni le dossier des données, ni le stockage du poste, ni les autres modules, et la règle de sécurité du cadre interdit toute connexion et tout chargement extérieur.

**Ce que le module voit dans le cadre** : `SIC.ui` réduit (`h`, `vider`, `modale`, `toast`, `alerte`, `confirmer`, `demander`, `exporter`, `services`, `libService`, `config`, `rendreContenu`, `App.service`) et la session réduite (`ouvert`, `etatModule`, `peut`, `enregistrer`, `compteEffectif`, `roles`, `nomAuteur`). Ses réglages : les siens, l'état de ses fonctions soumises à avis et la liste des services, rien d'autre. Les données d'un autre module : celles dont la lecture est accordée, calculées par le socle pour le service affiché (`SIC.modules.lirePour`).

**Ce que le socle fait** : il remet au cadre le code approuvé (gardé avec l'approbation, empreinte revérifiée ; rien n'est déposé ni lu sur le serveur), puis les saisies déchiffrées du module ; chaque demande du module (saisie, confirmation, export…) est contrôlée (`app/js/cadres-isoles.js` : permission, type de saisie du module, taille) avant d'être faite par le socle, qui chiffre, signe et inscrit au journal. Le module est tenu dans la page par un **mandataire** fait seulement de données : types, droits par rôle, onglets, libellés du journal, avis, conservation.

**Règles propres à un module isolé** : chaque saisie porte le service qu'elle concerne (`data.service`) ; clés propres seulement sous la forme déclarée « une clé par service » (`cles: { par: 'service', prefixe }`, avec la permission `cles-propres`, 0.123.0) ; ses réglages commencent par son identifiant en un mot (`pharmacieDelaiJours`) et ne sont changés que par un administrateur, depuis l'onglet d'administration du module, affiché dans le cadre (pas de rubriques pour le cadre de santé) ; ses données fournies sont calculées dans le cadre pour chaque service de l'agent et pour tous ensemble, puis servies par le socle (seule l'option `service` est prise en compte) ; ses lignes du droit d'accès sont demandées au cadre avec le seul identifiant du patient (5 secondes au plus) ; son jeu de formation est calculé dans le cadre et repris dans le jeu de formation de l'établissement (0.122.0).

**Surveillance et incidents** : un premier script (`app/js/cadre/sentinelle.js`), chargé avant le module, signale chaque tentative bloquée par le navigateur (connexion, chargement extérieur, code construit à partir d'un texte…), chaque ouverture de fenêtre et chaque erreur non rattrapée ; le socle note aussi les demandes hors permission et tout rechargement du cadre. Chaque incident est inscrit au journal (saisie du socle `INCIDENT_MODULE`, 20 au plus par module et par connexion). Une tentative de connexion, de sortie du cadre ou d'ouverture de fenêtre **suspend le module** aussitôt, pour tous, jusqu'à sa réactivation par l'administrateur (Administration → Modules installés).

**Essai avant approbation** : « Essayer dans un cadre isolé » lance le module choisi, isolé, avec un service et un agent fictifs, sans rien enregistrer, et montre les incidents.

**Sans isolement** (case décochée à l'approbation, à réserver à un module relu ligne à ligne) : le module est chargé dans la page depuis le dossier de sa version (§ 8).

**Mémoire et vitesse** : chaque module isolé lancé occupe sa propre page (quelques mégaoctets) ; il est lancé après la connexion, sans retarder l'ouverture de Tessera.

## 9 bis. Catalogue des modules (0.129.0)

Le projet publie un **catalogue des modules d'autres développeurs** : une page du site du projet (`…/catalogue/`), sa liste `catalogue/catalogue.json` et les fichiers de chaque version, avec leur empreinte. **Seuls des modules gratuits y figurent** (décision du porteur du 20 décembre 2026).

**Règles pour figurer au catalogue** :

- module **gratuit, sans contrepartie** : ni version payante, ni abonnement, ni fonction réservée contre paiement, ni publicité (`"gratuit": true` exigé, une entrée sans lui est écartée par Tessera) ;
- licence libre de la liste du § 2 (EUPL-1.2 ou licence compatible), code public ;
- module conforme au contrôle automatique (`scripts/verifier-module.mjs`) et à la charte, fiche `module.json` cohérente avec l'entrée du catalogue (identifiant unique, version, licence, version de Tessera exigée) ;
- relu par le projet (§ 7) ; aucune donnée réelle.

**Proposer un module** : demande de fusion au dépôt qui ajoute les fichiers sous `catalogue/modules/<identifiant>/<version>/` et une entrée dans `catalogue/catalogue.json` (identifiant, libellé, description, auteur, licence, dépôt, puis pour chaque version : `version`, `socle`, `ajouteLe`, fichiers avec leur `chemin`), puis lancer `node scripts/catalogue.mjs --ecrire` (empreintes et page recalculées) et `node scripts/catalogue.mjs` (« Catalogue conforme. », vérifié aussi par les tests). Une version qui pose problème n'est jamais effacée : elle passe à `"etat": "retire"` avec un `motif`. Le module d'exemple (`exemples/module-pharmacie/`) y figure ; toute modification de ses fichiers demande `node scripts/catalogue.mjs --ecrire`.

**Côté établissement** : Tessera ne se connecte jamais au catalogue. L'administrateur télécharge les fichiers du module et la liste `catalogue.json`, puis, dans Administration → Modules installés, les choisit ensemble dans « Approuver un module » (ou choisit la liste seule par « Comparer au catalogue… »). Tessera compare les empreintes et indique : **référencé** (fichiers identiques à ceux relus par le projet), **version retirée** (avec son motif), **fichiers différents** (module modifié ou version non publiée) ou **absent du catalogue** (relecture par l'établissement). La liste est gardée le temps de la session, jamais enregistrée. Un module référencé reste à approuver par l'établissement (§ 8), qui garde la décision ; la signature des éditeurs (champ `signature` de la fiche) n'est pas encore vérifiée.
