# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 14 décembre 2026 (version 0.108.1) : le contenu des versions 0.101.0 à 0.108.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## Version 0.112.0 — Accessibilité : relevé automatique de tous les écrans et projet de déclaration (constat J6, 14 décembre 2026)

Demande du porteur (« Fais les points 2 et 3 », 14 décembre 2026).

- **Relevé** : flux GitHub « Accessibilité » (`.github/workflows/accessibilite.yml`, `tests/ecrans/accessibilite.py`), axe-core 4 téléchargé pour le seul relevé (jamais dans l'application), critères WCAG 2.1 A et AA, 242 écrans (thèmes clair et sombre). Premier relevé : 5 règles en défaut ; après corrections : aucune.
- **Corrections** : noms des champs de l'administration du Suivi médical ; tableau des Congés et éléments de la grille de l'Agenda déclarés comme groupes nommés ; nom lu = texte affiché pour les éléments de l'Agenda et les demandes de travaux ; contrastes (demandes traitées sans transparence, bord en pointillé ; cases vides des transmissions ; badges du mode d'hospitalisation en thème sombre ; légendes des graphiques des audits).
- **Nouveau document** `docs/accessibilite.md` : obligation, méthode, résultats, audit manuel à faire, modèle de déclaration d'accessibilité à compléter par l'établissement.
- **À documenter** : `docs/evolutions-futures.md` lot N (relevé fait, reste l'audit manuel et la déclaration) ; `docs/reprise.md` (J6 en partie fait) ; `kit/19` (représentants du personnel : relevé fait) ; `kit/06` si le guide décrit les demandes traitées « en grisé » ; PDF de `docs/accessibilite.md` à ajouter à `scripts/docs-pdf.py` ; `CHANGELOG.md` : entrée 0.112.0.
- **À valider** : niveau visé (RGAA 4.1, niveau AA) et publication de la déclaration par l'établissement ; agent volontaire pour l'essai avec un lecteur d'écran.
