# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 26 décembre 2026 (version 0.165.0) : le contenu des versions 0.158.0 à 0.165.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## Version 0.166.0 — Expertise ordonnée par le juge (26 décembre 2026)

*Déjà à jour : `kit/18` § 4 bis, `kit/23` § 6, `docs/evolutions-futures.md`, `docs/architecture.md` et `docs/reprise.md` (reste à faire), `CHANGELOG.md`.*

- **Décision du porteur** (26 décembre 2026) : ajouter la prolongation de 14 jours, laissée à trancher par la revue générale (0.165.0).
- **Règle** (art. L. 3211-12-1, I, relu sur Légifrance) : expertise ordonnée avant la fin du délai de 12 jours ou de 6 mois ; délai prolongé de 14 jours au plus à compter de l'ordonnance ; hospitalisation complète maintenue jusqu'à la décision du juge.
- **Saisie** : `LEGAUX_FAIT`, `ty` « juge », `etat` « expertise », `date` (ordonnance), `limite` (date fixée par le juge, facultative, dans les 14 jours) ; rangée à part (`expertises`), la décision reste attendue ; retrait par `LEGAUX_ANNULATION` avec motif. Calcul : `prolonger` (`app/js/module-legaux.js`). Mêmes droits que « Noter la réception » (secrétaire, cadre).
- **Choix de Claude, à confirmer** : 14 jours comptés du lendemain de l'ordonnance, jusqu'à la fin du quatorzième jour ; délai jamais raccourci si l'ordonnance est ancienne ; ordonnance postérieure au délai sans effet.
- **À reprendre dans** : `docs/historique-decisions.md`, `docs/architecture.md` § 7 octodecies.
- **À valider** (direction juridique) : cette lecture de l'article (`kit/18` § 4 bis).

## 0.167.0 — Barre et Paramètres par groupes activés par défaut

Demande du porteur du 26 décembre 2026. `groupesBarre.active` vaut oui quand il n'a jamais été réglé (`app/js/groupes-barre.js`) ; un « non » enregistré par l'établissement et le choix de chaque agent sont gardés. Textes déjà corrigés : `CLAUDE.md` § 3, `docs/architecture.md` § 7 quindecies, `kit/03`, `kit/06`, `kit/08`. Reste à faire (PDF régénérés avec la 0.167.1) : captures du guide IDE / AS (elles montrent un bouton par module), entrée du `CHANGELOG.md`, renvois « Administration → … » des guides à compléter par « Paramètres ».

## 0.167.1 — Dépôt transféré à l'organisation GitHub `tessera-sante`

Décision du porteur du 26 décembre 2026 (continuité du projet) : le dépôt passe du compte `rodtrip2` à l'organisation `tessera-sante` ; site publié : `https://tessera-sante.github.io/tessera-sante/`. GitHub redirige les liens du dépôt, pas ceux du site.

- **Déjà fait** : adresses de l'application (À propos), des scripts du kit, du catalogue, de `README.md`, `CLAUDE.md`, de la documentation et du kit ; procédure des copies déjà installées (`kit/03` § 3 bis) ; `kit/21` § 7 ; PDF régénérés.
- **Laissé tel quel** : dépôt `rodtrip2/Suivi-mesures-isocont` (non transféré) ; anciennes entrées du `CHANGELOG.md` ; module d'exemple « pharmacie » (version 1.5.0 figée par ses empreintes : son lien `depot`, redirigé par GitHub, sera corrigé à sa prochaine version).
- **À ne jamais faire** : recréer un dépôt `rodtrip2/tessera-sante`, ce qui supprimerait les redirections de GitHub.
- **À reprendre dans** : `CHANGELOG.md`, `docs/historique-decisions.md`, `docs/reprise.md`.
- **À valider** : autorisation de `https://tessera-sante.github.io` par le proxy (service informatique) ; membres de l'organisation et double authentification exigée (responsable de la sécurité informatique).
