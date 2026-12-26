# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 26 décembre 2026 (version 0.165.0) : le contenu des versions 0.158.0 à 0.165.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.167.0 — Barre et Paramètres par groupes activés par défaut

Demande du porteur du 26 décembre 2026. `groupesBarre.active` vaut oui quand il n'a jamais été réglé (`app/js/groupes-barre.js`) ; un « non » enregistré par l'établissement et le choix de chaque agent sont gardés. Textes déjà corrigés : `CLAUDE.md` § 3, `docs/architecture.md` § 7 quindecies, `kit/03`, `kit/06`, `kit/08`. Reste à faire : PDF de ces documents, captures du guide IDE / AS (elles montrent un bouton par module), entrée du `CHANGELOG.md`, renvois « Administration → … » des guides à compléter par « Paramètres ».
