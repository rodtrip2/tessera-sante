# Le gardien des postes

*Tessera Santé. Programme facultatif pour les postes Windows : il fait les copies tout seul, contrôle les fichiers et prévient en cas d'anomalie. Pour le service informatique (DSI ou direction du numérique, selon l'établissement), l'administrateur fonctionnel et le responsable de la sécurité informatique (RSSI). Version du 25 décembre 2026 (Tessera 0.157.1, gardien 0.4.0).*

**Tessera fonctionne sans le gardien.** Il évite des gestes et continue quand Tessera est fermé. **Avertissement** : il a été essayé sur les machines Windows de GitHub, pas encore sur un poste d'établissement. Commencer par un seul poste, avec les essais du § 7.

## 1. Ce qu'il fait, ce qu'il ne fait pas

| Tâche | Ce que fait le gardien | État à la livraison |
| --- | --- | --- |
| **Copie locale** | Tient à jour l'application du poste, et les données chiffrées si le poste est désigné (document 10) | Activée avec le gardien |
| **Copie de secours** | Copie les données chiffrées vers un autre dossier du réseau ; un seul poste la fait à chaque échéance (document 09) | Si un chemin est indiqué |
| **Intégrité** | Contrôle les fichiers de l'application, le coffre, les saisies changées ou manquantes, les fichiers inconnus | Activée avec le gardien |
| **Échanges sans réseau** | Porte les saisies d'un poste à l'autre, par un dossier relais ou une clé navette (document 10, § 5 ter) | Désactivés |
| **Copie complète sur clé USB** | Copie Tessera et les données sur deux clés en alternance (§ 5) | **Désactivée, soumise à avis** |
| **Copie de la sauvegarde du DPI** | Fait une copie chiffrée de la sauvegarde du dossier patient informatisé (DPI) déposée sur un poste (§ 6) | **Désactivée, soumise à avis** |

- **Il n'a aucune clé** : il ne peut lire ni un patient, ni une saisie. Il copie et compare des fichiers chiffrés.
- **Il ne corrige rien** : il signale. Une saisie abîmée se restaure dans Tessera, par l'administrateur (document 04).
- **Il ne supprime pas de saisie** dans le dossier habituel.
- C'est un script PowerShell lisible (`kit/outils/gardien.ps1`), sans fichier `.exe`, sans droit d'administrateur, sans connexion à Internet. Il n'est **pas signé** à ce jour.

## 2. Mise en place

1. **Dossier réseau** installé avec `installer-tessera.cmd` (guide d'installation, § 3 bis). Un dossier `gardien` est créé à côté de `app` et `data`.
2. **Droits Windows du dossier `gardien`** : lecture seule pour les agents, écriture pour l'administrateur seulement. À régler une fois par le service informatique ; Tessera ne peut pas le faire. Celui qui peut modifier ce fichier choisit où vont les copies : ce droit est important.
3. **Réglages communs**, par l'administrateur dans Tessera : *Administration → Sauvegardes et exports → Gardien des postes*. Cocher l'ouverture du gardien, régler les fréquences, puis **Enregistrer pour les postes…** et choisir le dossier `gardien`. Un seul fichier est écrit, `reglages-gardien.json`, sans mot de passe ni donnée de patient. Sans droit d'écriture : *Télécharger le fichier* et le remettre à la personne qui l'a.
4. **Postes** : installer Tessera avec `installer-ce-poste.cmd` (guide d'installation, § 3 sexies). Le gardien s'ouvre ensuite avec la session Windows. Poste installé avant la version 0.151.0 : relancer l'installation.

Les postes relisent les réglages toutes les 15 minutes. Réseau coupé : ils gardent les derniers reçus. **Après chaque changement**, y compris dans *Validations*, enregistrer de nouveau pour les postes ; Tessera le rappelle.

| Réglage | Par défaut | Limites |
| --- | --- | --- |
| Copie locale | 30 min | 5 min à 24 h |
| Copie de secours | 15 min | 5 min à 24 h |
| Contrôle d'intégrité | 60 min | 5 min à 24 h |
| Saisies changées avant suspension de la copie | 20 | 1 à 1 000 |
| Début des échanges sans réseau | 2 min après la coupure | 0 à 60 min |
| Fréquence des échanges | 2 min | 1 à 60 min |

## 3. La fenêtre et l'icône

L'icône bleue de Tessera, près de l'horloge, ouvre le tableau de bord, ouvre Tessera, lance les copies ou le contrôle. La fenêtre a une page par tâche, plus *Réglages* (lecture seule, avec *Tester ce poste*) et *Journal*. Si l'agent quitte le gardien, les copies du poste continuent par le mécanisme simple de l'installation jusqu'à la fin de la session.

## 4. Que faire quand il prévient

| Message | Conduite à tenir |
| --- | --- |
| Dossier de secours injoignable | Prévenir le service informatique. La copie reprend seule. |
| Copie suspendue, des saisies existantes ont changé | **Ne pas relancer.** Suivre le document 09, § 4 bis : chercher la cause, puis restaurer dans Tessera. |
| Fichiers de l'application différents | La copie du poste est refaite depuis le réseau. Si le message revient, prévenir le service informatique. |
| Mise à jour non faite depuis 3 jours (poste installé par un administrateur) | Vérifier la tâche Windows et l'accès de l'ordinateur au dossier réseau. |
| Clé refusée | Elle contient autre chose, sert à d'autres données ou n'est pas autorisée. Rien n'a été lu ni écrit. |
| Le fichier de réglages est modifiable par cette session | Corriger les droits du dossier `gardien` (§ 2). |

## 5. Copie complète sur deux clés USB

*Fonction soumise à avis `copie-cle-usb`, **livrée désactivée** (responsable de la sécurité informatique, service informatique, délégué à la protection des données).*

**But** : reconstituer Tessera si le réseau, le dossier de secours et les postes sont perdus en même temps.

1. Activer la fonction dans *Validations*, cocher la copie dans les réglages du gardien, enregistrer pour les postes.
2. Brancher une clé **vide**, ouvrir la page *Clé USB*, la préparer comme **clé A**. Faire de même avec une seconde clé, **B**.
3. Brancher une clé après l'autre, en alternance. La copie commence au branchement ; attendre le message de fin et **éjecter la clé** avant de la retirer.
4. Garder la clé non branchée **sous clé, hors du service**. Une clé branchée pendant une attaque peut être atteinte : d'où les deux clés.

La clé contient l'application, les outils et les données chiffrées, **sans les exports**, qui sont en clair. Alerte sans clé à jour : 72 heures par défaut, réglable. Chiffrement BitLocker de la clé : **non exigé par défaut**, à exiger d'une case. Les clés peuvent être limitées à une liste de numéros.

**Clé perdue ou volée** : les données restent chiffrées ; prévenir le responsable de la sécurité informatique et le délégué à la protection des données. **Clé réformée** : l'effacer. Une donnée effacée à la fin de sa conservation reste sur les clés jusqu'à leur remplacement.

**Reconstituer depuis une clé** : document 04, « Perte du dossier entier ».

## 6. Copie chiffrée de la sauvegarde du DPI

*Fonction soumise à avis `copie-sauvegarde-dpi` (donnée clinique), **livrée désactivée** : délégué à la protection des données, responsable de la sécurité informatique, service informatique, direction des soins et commission médicale. À vérifier avec l'éditeur du DPI : le droit de copier cette sauvegarde.*

Certains établissements reçoivent, sur un poste du service, une sauvegarde du DPI à lire pendant une panne. Si ce poste est indisponible, elle l'est aussi. Le gardien de ce poste en fait une copie chiffrée dans les données de Tessera, qui suit ensuite toutes les copies.

- **L'original n'est jamais touché** : ni modifié, ni déplacé, ni supprimé.
- Le gardien **ne peut pas relire** la copie : il n'a que la partie publique d'une clé.
- **Lecture dans Tessera** : *Secours du DPI → Sauvegarde du DPI*, pendant un incident seulement (réglable), avec le droit « Lire la copie de la sauvegarde du DPI » (infirmier, cadre et médecins par défaut ; aides-soignants à ajouter dans *Rôles et accès*). Chaque ouverture est inscrite au journal, sans le nom du document.
- **Réglages** : poste, service et dossier ; passage toutes les 60 minutes ; copies gardées 7 jours ; alerte après 36 heures sans nouvelle sauvegarde.

**Limites** : une session doit être ouverte sur le poste ; les documents de plus de 500 Mo sont laissés de côté ; un document que Tessera ne sait pas afficher est téléchargé **en clair** sur le poste, à supprimer après lecture. Une copie ne prouve pas son origine : comparer le repère affiché par Tessera et par le gardien à la mise en place. Clé du module renouvelée : enregistrer de nouveau les réglages.

## 7. Essayer un poste

Double-cliquer sur `tester-ce-poste.cmd` (dossier réseau de Tessera), ou *Réglages → Tester ce poste* dans le gardien. Environ 55 essais : Windows et PowerShell, dossier réseau, copies, gardien, clés USB, navigateurs, forme de la sauvegarde du DPI. Seuls des dossiers d'essai provisoires sont écrits, puis effacés.

Le rapport, posé sur le bureau, donne d'abord les échecs, avec une cause probable et le geste conseillé. Il ne contient ni patient, ni agent, ni nom de poste ou de serveur. Il n'est envoyé à personne : le relire, puis le transmettre soi-même.

**À vérifier sur un vrai poste avant le pilote** : PowerShell autorisé pour les agents, démarrage avec la session, copie locale, copie de secours, dossier relais entre deux postes, clé USB reconnue.

## 8. Arrêter le gardien

Décocher l'ouverture dans *Gardien des postes*, enregistrer pour les postes. Tessera et les copies de l'installation continuent. Désactiver la copie sur clé : récupérer et effacer les clés déjà faites.

## 9. Points à valider

- [ ] Service informatique : PowerShell dans la session des agents, dossier `gardien` et ses droits, charge des copies, essai sur un vrai poste.
- [ ] Responsable de la sécurité informatique : scripts non signés et gardés dans le profil des agents, réglages communs, dossier relais partagé, clés USB, seuil de 20 saisies changées.
- [ ] Délégué à la protection des données : copies sur les postes et sur les clés, copie de la sauvegarde du DPI.
