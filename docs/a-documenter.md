# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 14 décembre 2026 (version 0.112.1) : le contenu des versions 0.109.0 à 0.112.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.112.2 — Trace des consultations de messages et cartes des véhicules (15 décembre 2026, demande du porteur)

- **Messagerie, journal** : la trace d'une consultation tracée d'un message chiffré (motif, précision, information ou non des intéressés) peut relever d'une enquête ; elle n'est plus montrée selon le seul niveau de journal du rôle. Elle reste visible de son auteur, de l'encadrement et de la direction (cadre, cadre supérieur, directeur des soins, administrateur) et des rôles qui ont l'accès « Consulter un message chiffré » (auditeur) ; un IDE, un AS, un secrétaire ou un médecin ne la voit plus, même avec le journal complet. Mécanisme du socle : un module déclare `saisies.journalReserve(e, roles, config)` (contrat, `docs/architecture.md` § 3) ; fichiers `app/js/module-messagerie.js`, `app/js/ui.js`. Test : `tests/messagerie.test.js`.
- **Aperçu d'un rôle** (administrateur) : les saisies de l'administrateur ne sont plus comptées comme celles de l'agent simulé dans le journal (l'aperçu montrait toutes ses propres saisies).
- **Véhicules** : les boutons « Tout déplier / Tout replier » occupent toute la ligne au-dessus des cartes, au lieu d'une case vide de la grille (`app/css/app.css`) ; contrôle ajouté au parcours des écrans.
- À documenter : `docs/architecture.md` (contrat, § 3 ; messagerie), `docs/fiche-technique.md` (consultation tracée), guide du cadre (qui voit les consultations), `CHANGELOG.md`.
- À faire valider (délégué à la protection des données, direction juridique) : liste des rôles qui voient les traces des consultations.
