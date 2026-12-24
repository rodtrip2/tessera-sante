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

## 0.143.0 — Installation des postes (décisions du porteur des 23 et 24 décembre 2026)

- **Fichiers** : `kit/outils/installer-ce-poste.cmd` et `kit/outils/installer-poste.ps1` (nouveaux, à côté de `app` dans le dossier réseau, téléchargés avec les autres outils) ; `copie-locale-outil.ps1` recontrôle tous les fichiers de la copie à chaque passage ; `tests/poste-windows.ps1` (essai réel avec deux comptes ordinaires, sur une machine GitHub jetable).
- **Travail hors réseau (kit/10, § 3.2 et 3.3) et guide d'installation** : sur chaque poste, double-clic sur `installer-ce-poste.cmd`.
  - *Sans administrateur* : `C:\Tessera`, sinon « Documents publics », sinon une copie par session (`%LOCALAPPDATA%\Tessera`). Démarrage et raccourci communs si Windows le permet, sinon chaque agent lance le fichier une fois. Mise à jour à l'ouverture de session puis chaque jour. `app` reste modifiable par les agents : le contrôle à l'ouverture de session répare, il n'empêche pas une modification entre deux contrôles.
  - *Avec un administrateur* : `C:\Tessera\app` en lecture seule, `C:\Tessera\data` modifiable (par un groupe avec `-GroupeAgents`), tâche Windows « TesseraSante - mise a jour du poste » sous le compte système (aucun compte à créer), scripts dans `Program Files\Tessera Sante`. L'ordinateur doit pouvoir lire le dossier réseau (compte `NOM-DU-POSTE$` ou « Ordinateurs du domaine ») : essayé à l'installation. Ces scripts ne se mettent pas à jour seuls : relancer l'installation.
  - *Conversion* d'un poste installé sans administrateur : application reprise du réseau, données réunies par ajout seul, ancien dossier effacé seulement si chaque fichier est retrouvé à l'identique ; arrêt si un lien vers un autre dossier est trouvé.
  - *Copie des données* (`-CopieDonnees`, question posée à l'installation) : tenue à jour toutes les 15 minutes dans la session de l'agent ; postes désignés seulement.
  - *Retrait* : application, tâche et raccourcis ; données laissées en place.
- **À valider** : accès des ordinateurs au dossier réseau, exécution de PowerShell et chemins (service informatique) ; pilote avec `app` modifiable, tâche sous le compte système (responsable de la sécurité informatique) ; copie des données sur les postes (délégué à la protection des données) ; essai sur un vrai poste de l'établissement.
