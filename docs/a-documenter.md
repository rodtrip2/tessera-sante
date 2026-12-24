# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 23 décembre 2026 (version 0.141.0) : le contenu des versions 0.112.2 à 0.141.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.142.0 — Installation du dossier réseau (décisions du porteur du 24 décembre 2026)

- **Fichiers** : `kit/outils/installer-tessera.cmd` (nouveau), `kit/outils/mettre-a-jour-outil.ps1` (`-Installer`, `-Lanceur`), `tests/outils-windows.ps1` et tâche « outils-windows » de `tests.yml` (essai réel sous Windows PowerShell 5.1).
- **Guide d'installation (§ 3 bis, § 3 quater)** : poser `installer-tessera.cmd` seul dans le dossier « Tessera » du réseau ; il installe `app` et les outils, crée `data` s'il manque, indique qui peut modifier les dossiers sans changer aucun droit ; après l'initialisation des données dans `data`, le relancer : le dossier est fixé seul (même effet que `-Donnees`, donc plus de mode démonstration dans cette copie). Lecteur réseau converti en chemin `\\serveur\partage`. Autres données trouvées dans `data` : signalées, rien de changé. `-SansDonnees` est à redonner à chaque lancement avec ce fichier.
- **Organisation retenue pour le pilote** : `Tessera\app` en lecture seule pour les agents, `Tessera\data` en « Modifier » pour les seuls agents du pilote, dossier parent en écriture pour le compte de mise à jour. Le dossier non visible dans l'Explorateur n'est pas une protection.
- **Écran d'accueil** : dossier fixé, bouton « 1. Copier le chemin » puis « 2. Ouvrir le dossier des données… ».
- **Exports** : durées de conservation 1, 7 et 14 jours ajoutées (31 jours par défaut, inchangé).
- **À valider** : durée de conservation des exports (délégué à la protection des données) ; essai sur le partage réel, dont l'ouverture du dossier par chemin collé avec un compte ordinaire.
