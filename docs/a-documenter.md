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
