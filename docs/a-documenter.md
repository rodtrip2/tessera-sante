# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 14 décembre 2026 (version 0.112.1) : le contenu des versions 0.109.0 à 0.112.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## Version 0.112.2 (15 décembre 2026, signalements du porteur)

- **Journal, consultation tracée d'un message** : la saisie `CONSULTATION` (motif, dont « Enquête interne ou administrative ») et son éventuelle annulation ne sont plus lues au journal que par leur auteur, l'administrateur et les rôles qui ont le droit « Consulter un message chiffré » (cadre, auditeur), **quel que soit le niveau de journal du rôle** (même « complet »). Contrat d'un module : `saisies.journalRestreint` (type → droit exigé) ; registre : `SIC.modules.droitLectureJournal(etat, e)` ; `droits.journalVisible(..., options)` (`droitLecture`, `peut`, `apercu`). À écrire : `docs/architecture.md` (contrat des modules, § 3 ; messagerie), guide de la messagerie, kit (délégué à la protection des données, représentants du personnel : confidentialité des consultations tracées).
- **Aperçu de l'affichage d'un rôle** : les saisies propres de l'administrateur ne sont plus montrées comme « vos propres saisies » dans le journal de l'aperçu (un agent de ce rôle ne les verrait pas).
- **Véhicules, cartes repliables** : les boutons « Tout déplier / Tout replier » occupent toute une ligne d'une grille de cartes (`.replis-commandes { grid-column: 1 / -1 }`) au lieu de prendre la place d'une carte (colonne vide à gauche).
- `CHANGELOG.md` : entrée 0.112.2 à écrire.

## Version 0.112.3 (15 décembre 2026, décision du porteur)

- **Journal, consultation tracée d'un message** : le **directeur des soins** lit toujours la trace d'une consultation (et son annulation), comme l'administrateur, même si son rôle n'a pas le droit « Consulter un message chiffré » (réponse « oui » du porteur le 15 décembre 2026). Fichier : `app/js/droits.js` (`journalVisible`) ; test : `tests/messagerie.test.js`. À écrire avec l'entrée 0.112.2 (architecture, guide de la messagerie, kit, `CHANGELOG.md`).
