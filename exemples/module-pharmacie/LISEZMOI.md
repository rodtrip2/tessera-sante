# Module d'exemple « Commandes de pharmacie » (fictif)

Exemple pour les développeurs de modules : voir `docs/modules.md`. Il n'est pas chargé par Tessera.

- `module-pharmacie.js` : logique et contrat (format 3 : identifiant unique, permissions, dépendances) ;
- `ui-pharmacie.js` : interface ;
- `module.json` : fiche de déclaration, lue sans exécuter le code et approuvée par l'administrateur (permissions demandées avec leur raison, dépendances, données fournies).

Contrôle : `node scripts/verifier-module.mjs exemples/module-pharmacie/module-pharmacie.js exemples/module-pharmacie/ui-pharmacie.js`.
Tests : `tests/module-exemple.test.js`.
