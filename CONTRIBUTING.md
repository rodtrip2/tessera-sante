# Contribuer à Tessera Santé

Ce guide s'adresse à toute personne qui veut corriger, améliorer ou reprendre Tessera Santé : développeur d'un établissement, d'un prestataire, bénévole, ou futur mainteneur. Il complète `CLAUDE.md`, qui fixe les règles du projet et fait foi, et `docs/reprise.md`, qui donne l'état du projet et les chantiers en cours.

Toute contribution est publiée sous la licence du projet, **EUPL-1.2** (`LICENSE`).

## 1. Avant de commencer

- **Aucune donnée réelle**, nulle part : ni dans le code, ni dans les tests, ni dans un ticket, ni dans une capture. Toute donnée d'exemple est inventée et marquée « (fictif) ».
- **Une faille de sécurité** ne se signale pas par un ticket public : voir `SECURITY.md`.
- **Une idée ou un défaut** : ouvrir un ticket (modèles « Signaler un problème » et « Demander une amélioration »). Pour un changement important, en discuter dans un ticket avant d'écrire le code.
- **Un nouveau module** : suivre `docs/modules.md` (règles, contrat, module d'exemple dans `exemples/module-pharmacie/`, contrôle automatique `node scripts/verifier-module.mjs`).

## 2. Lire dans cet ordre

| Document | Pourquoi |
| --- | --- |
| `CLAUDE.md` | Règles non négociables (données, sécurité, conventions de code, procédure après chaque modification) |
| `docs/reprise.md` | État du projet, où trouver quoi, chantiers en cours |
| `docs/architecture.md` | Architecture (§ 3 : contrat d'un module ; § 4 : comptes, droits et clés ; § 12 : décisions) |
| `docs/cryptographie.md` | Algorithmes et plan de migration, avant de toucher au chiffrement |
| `docs/consignes-isocont.md` | Règles métier du module Isolement et contention, validées une à une |
| `docs/modules.md` | Écrire un module |

## 3. Installer et lancer

Aucune dépendance, aucune étape de construction : HTML, CSS et JavaScript servis tels quels.

- **Lancer l'application** : servir la racine du dépôt (`python3 -m http.server 8765`), puis ouvrir `http://localhost:8765/app/` dans Edge ou Chrome, en **mode démonstration** (données fictives).
- **Tests unitaires** : `npm test` (Node 20 ou plus récent). La logique métier est hors de l'interface et testée sous Node (`tests/*.test.js`).
- **Parcours des écrans** : `npm run ecrans` (Python 3 et Playwright, serveur local sur le port 8765). Il tourne aussi sur GitHub à chaque demande de fusion : inutile de l'installer pour une petite contribution. Il est découpé en parties indépendantes (`tests/ecrans/parties/`) : `--partie N` en lance une seule. Un nouvel écran s'ajoute à la partie qui lui correspond ; une nouvelle partie s'ajoute aussi dans `ecrans.yml`.

## 4. Visite du code

| Emplacement | Contenu |
| --- | --- |
| `app/index.html` | Page de l'application, politique de sécurité du contenu, liste des scripts chargés |
| `app/js/crypto.js`, `trousseau.js`, `attestation.js` | Chiffrement, trousseau de clés, coffre attesté (socle) |
| `app/js/model.js`, `droits.js`, `comptes.js` | Saisies, droits, comptes (socle) |
| `app/js/modules.js`, `charte-modules.js` | Registre et contrôle des contrats de modules |
| `app/js/module-*.js` | Logique de chaque module (testable sous Node) |
| `app/js/ui*.js` | Interface : n'affiche que ce que la logique calcule |
| `app/js/demo*.js` | Jeu de démonstration fictif, un fichier par module |
| `app/vendor/` | Seul composant externe (chiffrement post-quantique), copié et figé, empreinte vérifiée |
| `tests/` | Tests unitaires ; `tests/ecrans/` : parcours des écrans |
| `scripts/` | Empreintes, PDF de la documentation, contrôle d'un module, test de charge |
| `kit/` | Documents de déploiement pour les établissements ; `kit/outils/` : scripts d'installation et de contrôle |
| `docs/` | Documentation de référence |

## 5. Conventions essentielles

Le détail est dans `CLAUDE.md` § 4 et § 5. Les plus souvent oubliées :

- DOM construit avec l'aide `h()`, **jamais `innerHTML`** ; jamais d'attribut `style` ni de `<style>` ; jamais `alert`, `confirm` ni `prompt` (`SIC.ui.alerte`, `SIC.ui.confirmer`, `SIC.ui.demander`).
- **Aucune connexion sortante** (`connect-src 'none'`), aucun script ni service externe.
- Un module ne voit jamais le coffre, les clés ni les comptes, et n'écrit jamais dans le journal d'un autre module.
- Tout nouveau paramètre a une valeur par défaut validée à la lecture, figure dans le jeu de formation, les libellés du journal et l'export des réglages.
- Toute fonction nouvelle a ses **données de démonstration fictives** et ses tests.
- Une option qui change un comportement existant est **désactivée par défaut** ; une fonction qui demande un avis (délégué à la protection des données, sécurité informatique, ressources humaines…) est livrée désactivée et rangée dans l'onglet « Validations ».
- Interface et documentation **en français**, vocabulaire du soin et du droit ; sigles écrits en toutes lettres à leur première mention (`CLAUDE.md` § 4).

## 6. Proposer une modification

1. Créer une branche depuis `main` (ou une copie du dépôt, pour une contribution extérieure).
2. Faire la modification, avec ses tests ; lancer les tests liés.
3. Mettre à jour le numéro de version (`app/js/version.js` et `package.json`) et les empreintes (`node scripts/empreintes.mjs`).
   Si un écran change, ajouter sa phrase en tête de `app/js/nouveautes.js` (« Ce qui a changé », montrée aux agents concernés).
4. Noter dans `docs/a-documenter.md` ce qu'il faudra écrire dans la documentation (décisions, fichiers, saisies, réglages, points à valider), si elle n'est pas mise à jour tout de suite.
5. Ouvrir une **demande de fusion** en français : ce qui change, ce qui reste à valider. Les tâches « tests » et « ecrans » doivent être vertes ; CodeQL analyse le code.
6. Un mainteneur relit et fusionne par « Squash and merge », ce qui **publie la version** sur le site du projet.

**Commits signés** : la branche `main` n'accepte que des commits signés (clé GPG ou SSH déclarée sur GitHub comme « Signing Key »). Le commit de fusion est signé par GitHub.

## 7. Décisions fonctionnelles

Les règles métier (délais légaux, calculs du registre, rôles par défaut…) sont des **décisions** : elles sont tracées dans `docs/architecture.md` § 12 et `docs/historique-decisions.md`. Ne pas les changer sans les avoir discutées dans un ticket avec un mainteneur. En cas de doute sur une règle légale, demander plutôt que supposer. Ce qui varie d'un établissement à l'autre doit devenir un **réglage** de la console d'administration, pas une modification du code.

## 8. Contrôles automatiques sur GitHub

| Flux | Quand | Rôle |
| --- | --- | --- |
| Tests (`tests.yml`) | À chaque envoi d'une branche et demande de fusion | Tests unitaires, empreintes à jour |
| Parcours des écrans (`ecrans.yml`) | À chaque demande de fusion | Écrans en mode démonstration, captures jointes |
| CodeQL (`codeql.yml`) | Demande de fusion, `main`, chaque lundi | Défauts de sécurité du code |
| Veille mensuelle (`veille.yml`) | Le 1er de chaque mois | Tests et parcours des écrans sur la dernière version de Chromium ; ouvre un ticket « veille » en cas d'échec |
| Accessibilité, test de charge, documentation | À la demande | Relevé d'accessibilité, mesures de charge, PDF et captures |
| Publication (`pages.yml`) | Fusion dans `main` | Tests bloquants, puis publication du site |

## 9. Reprendre le projet

Une personne qui reprend la maintenance commence par `docs/reprise.md`, puis le document 21 du kit (`kit/21-continuite-reversibilite.md`), qui décrit ce que les établissements gardent de leur côté. Les flux GitHub, la règle de protection « Branches publiées » (demande de fusion, commits signés, tâches « tests » et « ecrans » exigées) et la variable `PRODUCTION_DEPUIS_MAIN` (fonctionnement à une ou trois versions, `CLAUDE.md` § 6) sont à reprendre dans le nouveau dépôt si le projet change de place.
