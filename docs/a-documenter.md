# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 23 décembre 2026 (version 0.141.0) : le contenu des versions 0.112.2 à 0.141.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.157.1 — Affichage des Paramètres plus rapide (25 décembre 2026)

- **Constat** des essais de la 0.156.0 : chaque rubrique des Paramètres mettait environ une seconde à s'afficher.
- **Cause** : pour chaque donnée ajoutée affichée, `validations.js` relisait toutes les fonctions soumises à avis et reconstruisait leur liste.
- **Correction** : liste gardée en mémoire tant que les modules ne changent pas ; seul l'état de la fonction demandée est lu, toujours dans la configuration en cours (une fonction désactivée l'est aussitôt). Mesure en démonstration : 1 157 ms avant, 144 ms après. Aucune règle ni aucun écran modifié ; les autres écrans qui affichent des données ajoutées en profitent aussi.

## 0.157.0 — « Prêt pour le pilote » ; rappel et bilan de l'exercice de panne (25 décembre 2026)

### « Prêt pour le pilote »

- **Décision du porteur** (24 décembre 2026) : une page qui dit ce qui reste à faire avant les premiers vrais patients, cochée toute seule quand Tessera le sait, avec un document pour la direction.
- **Où** : Paramètres → « Prêt pour le pilote » (administrateur). Rien n'est bloqué.
- **Fichiers** : `app/js/pilote.js` (points et règles), `ui-pilote.js`, `tests/pilote.test.js`, `ecrans/parties/09_…`.
- **Points vérifiés par Tessera** (jamais cochés à la main) : avis des fonctions activées, intégrité, copie complète de moins de 30 jours, copie de secours vérifiée, coffre sous scellé, deux administrateurs, comptes activés, exercice de panne clos avec un bilan dans au moins un service.
- **Points notés** (date, référence, nom) : accords et avis, code de secours sous scellé, essais des postes, saisie vue d'un autre poste, version choisie, poste débranché, information et formation de l'équipe, personne à appeler. Chaque point peut être « sans objet », avec un motif.
- **Réglage** `pilote.points`, exclu de l'export des réglages (état propre à l'établissement).
- **À valider** : liste des points (choix de Claude), à rapprocher du kit 20.
- **Kit** : guide de l'administrateur, documents 14 et 20.

### Exercice de panne

- **Décision du porteur** (24 décembre 2026) : rappel réglable au cadre, date du dernier exercice gardée, court bilan (durée, saisies reprises, difficultés).
- **Rappel** : « Ce qui vous attend » du cadre et de l'administrateur, service par service ; aucun, 90, 180 (par défaut) ou 365 jours. Une vraie panne ne remplace pas un exercice.
- **Bilan** : proposé quand l'exercice est clos, demandé pendant 30 jours, modifiable ; possible aussi pour une vraie panne. Durée et nombre de saisies reprises calculés par Tessera ; difficultés à cocher (liste réglable, « Autre ») ; suites à donner facultatives.
- **Où** : menu des Paramètres → « Exercices de panne » (cadre) ; Paramètres → Secours du DPI → « Exercice de panne » (administrateur) ; « Incidents passés ».
- **Saisie nouvelle** `SECOURS_BILAN` (service, incident, difficultés, suites, nom), avec le droit « Valider la fin de la reprise ». **Réglage** `secours.exercice` : `rappel`, `difficultes`.
- **À valider** : délai de 180 jours, liste des difficultés.
- **Guides** : cadre ; kit : procédure dégradée.

## 0.156.0 — Options pour les développeurs ; essais de Tessera et d'un poste (25 décembre 2026)

- **Décisions du porteur** (24 décembre 2026) : une batterie d'essais exhaustive, pour trouver plus vite l'origine d'une erreur ; elle porte sur Tessera dans son ensemble et pas seulement sur le gardien, dans des « Options pour les développeurs ».
- **Où** : Paramètres → « Options pour les développeurs » (administrateur, hors démonstration pour le dossier des données) ; bouton aussi avant la connexion et dans « À propos ». Sur un poste Windows : `tester-ce-poste.cmd` (dossier réseau de Tessera) ou, dans le gardien, Réglages → « Tester ce poste ».
- **Fichiers** : `app/js/essais.js` (environ 75 essais, 11 familles), `ui-essais.js` (lancement, parcours de tous les écrans, rapport), `journal-erreurs.js` (erreurs survenues depuis l'ouverture, en mémoire seulement), `kit/outils/tester-poste.ps1` et `tester-ce-poste.cmd` (environ 55 essais), `gardien.ps1`, `installer-poste.ps1`, tests `essais.test.js`, `ecrans/parties/11_essais_developpeurs.py`, `tester-poste-windows.ps1`.
- **Essais de Tessera** : navigateur, fichiers de l'application, chiffrement, stockage du navigateur, dossier des données (sur demande), parcours complet sur des données fictives, jeu fictif de tous les modules, exports, écrans, état des données en service (lecture seule), erreurs relevées.
- **Essais du poste** : Windows et PowerShell, dossier réseau, copie sur le poste, gardien (sur un dossier fictif), clés USB (écriture seulement sur une clé vide ou préparée pour Tessera), navigateurs et leurs règles, forme de la sauvegarde du DPI (nombre, taille, date, forme des noms : lettres remplacées par A, chiffres par 9).
- **Rapport** : échecs en tête, avec cause probable et geste conseillé. Ni patient, ni agent, ni poste, ni serveur, ni adresse. Jamais envoyé : à relire et à transmettre soi-même.
- **Rien n'est modifié** : dossiers d'essai provisoires (`essai-…`), effacés à la fin ; aucune saisie écrite pendant l'ouverture des écrans.
- **Défaut trouvé et corrigé** (`session.modifierRoles`) : à la fermeture d'un compte dont l'agent avait changé son mot de passe, ses clés de signature suivantes n'étaient pas gardées ; ses saisies faites depuis ce changement étaient écartées à la relecture, avec une alerte d'intégrité. Les fichiers n'étaient pas perdus. Pour un compte fermé avec une version antérieure, les clés ne sont pas retrouvées par la correction.
- **Constat** : l'affichage d'une rubrique des Paramètres prend environ une seconde, car toutes les rubriques sont reconstruites à chaque fois. Piste d'amélioration.
- **Kit** : guide de l'administrateur et document 04 (premier geste en cas de difficulté), document du service informatique (scripts ajoutés).
- **Lecture de la copie du DPI par les aides-soignants** (demande du 24 décembre 2026) : réglage déjà présent dans « Rôles et accès », vérifié par un test ; fermé par défaut.
- **Limites** : le script du poste n'a été essayé que sur les machines Windows de GitHub, jamais sur un poste de l'hôpital ; Windows n'y montre ni partage réseau réel, ni clé USB, ni règles d'établissement.

## 0.155.0 — Vérifier la copie de secours ; « Ce qui a changé » (24 décembre 2026)

### « Ce qui a changé »

- **Décision du porteur** (24 décembre 2026) : montré une fois à chaque agent après une mise à jour, selon son rôle.
- **Fichiers** : `app/js/nouveautes.js` (textes et tri, à compléter à chaque version qui change un écran : règle ajoutée à `CLAUDE.md` § 5, à reprendre dans `CONTRIBUTING.md`), `ui-nouveautes.js`, `tests/nouveautes.test.js`.
- **Fonctionnement** : bandeau de l'en-tête, « Voir ce qui a changé » ou « Fermer » ; ensuite menu « Plus ». Tri par rôle, par fenêtre accessible et par fonction soumise à avis activée. Dernière version vue gardée dans les préférences de l'agent (`nouveautes`), sans écriture au journal. Rien pendant une panne du DPI, en formation ou dans l'aperçu d'un rôle ; rien pour un agent qui n'a encore rien saisi avant ce jour.
- **Réglage** `nouveautes` (À propos), activé par défaut, avec le groupe « technique » de l'export des réglages.
- **Guides** : IDE / AS, cadre (une phrase dans « Premiers pas »).
- **Correction** : le menu « Plus » ne se referme plus quand la page s'actualise pendant qu'il est ouvert.

### Vérifier la copie de secours

- **Décision du porteur** (24 décembre 2026) : bouton « Vérifier la copie de secours », avec relecture entière, date et résultat gardés, rappel réglable.
- **Où** : Paramètres → Sauvegardes et exports → Dossier de secours ; réservé à l'administrateur. Dossier choisi par le clic (serveur, copie d'un poste, ou `Tessera\data` d'une clé USB). État repris à l'accueil des Paramètres et dans les points de vigilance.
- **Contrôle** : chaque saisie et chaque fichier joint de la copie est ouvert avec sa clé (`store.verifierSecours`, `session.verifierSecours`) ; fichiers abîmés dans la copie, abîmés des deux côtés, absents alors que la dernière copie aurait dû les prendre (marge d'une heure), récents en attente. Module dont l'administrateur n'a pas la clé : seulement comparé au dossier principal. Copie limitée à des services : les absences ne comptent pas. Rien n'est écrit dans la copie.
- **Journal** : `COMPTE`, action `VERIFICATION_SECOURS` (nom du dossier, nombre de fichiers, résultat). `session.derniereVerification()`.
- **Réglage** `sauvegarde.rappelVerification` : 90 jours par défaut (aucun, 30, 60, 90, 180, 365). Après un résultat avec défauts, le rappel reste jusqu'à une vérification sans défaut.
- **Kit** : 04 (faire cette vérification avant de compter sur une copie), 09 (geste périodique), 14 (preuve de l'essai des sauvegardes), 20 si la liste des contrôles y figure.
- **Limites** : ne prouve pas que la bascule fonctionne sur les postes (exercice à garder) ; un fichier abîmé dans la copie est à supprimer par le service informatique, le script ne remplaçant jamais un fichier existant ; une copie relue par le réseau peut prendre plusieurs minutes.
- **À valider** : délai de 90 jours.

## 0.154.0 — Gardien, quatrième lot : copie chiffrée de la sauvegarde du DPI (24 décembre 2026)

- **Décision du porteur** (21 décembre 2026) : la sauvegarde du DPI déposée en clair sur un poste n'est jamais touchée ; le gardien en fait une copie chiffrée dans les données de Tessera, pour ne plus dépendre d'un seul poste. **24 décembre 2026** : la protection BitLocker des clés USB n'est plus exigée par défaut.
- **Fichiers** : `app/js/sauvegarde-dpi.js` (format, chiffrement, règles), `ui-sauvegarde-dpi.js`, `kit/outils/gardien.ps1` 0.4.0 (page « Sauvegarde du DPI »), `miroir-robocopy.ps1`, `store.js` (`porterSauvegardesDpi`), `session.js` (`cleSauvegardeDpi`, `ouvrirSauvegardeDpi`), `gardien.js`, `module-secours.js`, tests `sauvegarde-dpi.test.js`, `gardien-windows.ps1` (copies faites par Windows PowerShell 5.1, rouvertes par le code de Tessera).
- **Fonction soumise à avis** `copie-sauvegarde-dpi` (donnée clinique), livrée désactivée : délégué à la protection des données, responsable de la sécurité informatique, service informatique, direction des soins et commission médicale.
- **Réglages** `gardien.dpi` : `sources` (nom Windows du poste, service, dossier), `frequence` (60 min ; 15 à 1440), `garde` (7 jours ; 1 à 30), `delai` (alerte sans nouvelle sauvegarde : 36 h ; 0 à 720, 0 : jamais). `gardien.dpiDepose` : clé publique remise aux postes. `secours.sauvegarde` : `incident` (par défaut) ou `toujours`.
- **Saisie nouvelle** `SECOURS_SAUVEGARDE` (service, copie, incident, lu ou téléchargé, nom de l'agent ; jamais le nom du document) et droit « Lire la copie de la sauvegarde du DPI » (infirmier, cadre, médecins par défaut).
- **Rangement** : `data/sauvegarde-dpi/<service>/<date>-<repère>.tdpi`. En clair : service, date, taille. Chiffrés : nom du document, poste, contenu.
- **Chiffrement** (à reporter dans `docs/cryptographie.md`) : paire ECDH P-256 tirée de la clé du module Secours du DPI (génération courante), paire éphémère par document, SHA-256 du secret et de l'en-tête, AES-256-CBC puis HMAC-SHA-256 par bloc de 4 Mo (AES-GCM absent de Windows PowerShell 5.1). Pas encore hybride post-quantique : à ajouter au plan de migration. Clé renouvelée : l'écran demande d'enregistrer de nouveau les réglages ; les anciennes copies restent lisibles par ceux qui ont l'ancienne génération.
- **Périmées** : une copie n'est retirée que si l'original n'est plus présent et qu'elle est plus vieille que la durée de garde, comptée depuis la plus récente. Dossier vidé ou sauvegarde arrêtée : rien n'est retiré.
- **Limites** : une clé publique ne prouve pas l'origine, un fichier déposé par quelqu'un qui écrit sur le partage s'ouvrirait comme une copie ; un fichier de réglages remplacé par un attaquant pourrait donner une autre clé (d'où le dossier en lecture seule et le repère affiché des deux côtés) ; documents de plus de 500 Mo laissés de côté ; un document que Tessera ne sait pas afficher est téléchargé en clair sur le poste ; sauvegarde reprise au passage suivant, donc jusqu'à une heure plus tard ; il faut une session ouverte sur le poste qui la reçoit.
- **À valider** : droit de copier la sauvegarde (éditeur du DPI, service informatique), analyse d'impact, durée de garde, rôles lecteurs, accès des aides-soignants ; essai avec la vraie structure de la sauvegarde sur le poste de l'établissement.
- **Reste à faire** : signature des scripts ; reprise des données de la sauvegarde dans les modules (structure d'exemple attendue du porteur).

## 0.153.0 — Gardien, troisième lot : copie complète sur deux clés USB (24 décembre 2026)

- **Fichiers** : `kit/outils/gardien.ps1` 0.3.0 (page « Clé USB »), `miroir-robocopy.ps1` (`-Type cle`, `-Identifiant`, `-Libelle`), `gardien.js`, `ui-gardien.js`, `ui-miroir.js`, `validations.js`, tests.
- **Fonction soumise à avis** `copie-cle-usb`, livrée désactivée (responsable de la sécurité informatique, service informatique, délégué). Après un changement dans « Validations », enregistrer de nouveau les réglages pour les postes : l'écran le rappelle tant que ce n'est pas fait.
- **Réglages** `gardien.usb` : `delai` (alerte sans clé à jour, 72 h ; 1 à 720), `frequence` (clé laissée branchée : 4 h ; 30 min à 24 h), `chiffree` (BitLocker exigé : non par défaut depuis la 0.154.0, décision du porteur du 24 décembre 2026), `cles` (numéros autorisés ; vide : toute clé préparée). `usbDepose` : état remis aux postes au dernier enregistrement.
- **Fonctionnement** : clé vide préparée dans le gardien (A ou B), copiée au branchement : `Tessera\app` contrôlé (version précédente dans `app.ancien`), outils, `Tessera\data` par le script robocopy (ajout seul, saisie changée jamais recopiée, copie suspendue au-delà du seuil, sans les exports), saisies nouvelles relues, `LISEZ-MOI.txt`. Clé refusée si elle contient autre chose, si elle sert à d'autres données ou si elle n'est pas protégée. Tout poste où le gardien tourne peut la faire : la clé préparée le désigne.
- **Alertes** : dans le gardien, sur un poste qui a déjà fait une copie sur clé ; dans Tessera, à l'administrateur, d'après la plus récente des deux clés.
- **À écrire dans le kit** : 04 (reconstituer depuis une clé : poste sain, copier le dossier `Tessera`, puis suivre la procédure du dossier de secours), 09 (préparer, alterner, garder à l'abri), 14 et 15 (avis), 05 (support amovible, perte ou vol, effacement des clés).
- **Limites** : le contenu de la clé est relu par Windows, qui peut répondre depuis sa mémoire ; le coffre d'une clé suit celui du dossier principal (d'où les deux clés) ; une clé branchée pendant une attaque peut être atteinte ; données effacées à la fin de leur conservation encore présentes sur les clés jusqu'à leur remplacement.
- **À valider** : délai de 72 h, sortie des clés de l'établissement, BitLocker To Go permis sur les postes ; essai avec de vraies clés.
- **Reste à faire** : copie chiffrée de la sauvegarde du DPI, signature des scripts.

## 0.152.0 — Gardien, deuxième lot : échanges sans réseau (24 décembre 2026)

- **Fichiers** : `kit/outils/gardien.ps1` 0.2.0 (page « Sans réseau »), `installer-poste.ps1`, `store.js` (`echangeGardien`), `ui-postes.js`, `gardien.js`, `ui-gardien.js`, tests.
- **Réglages** `gardien.echanges`, désactivés par défaut : `relais` (dossier partagé sur un poste du service), `navette`, `delai` (2 min sans réseau ; 0 à 60), `frequence` (2 min ; 1 à 60), `cles` (numéros de volume autorisés ; vide : toute clé préparée par le gardien).
- **Principe** : le gardien n'a aucune clé. Il porte les fichiers entre `data/echange-gardien` (copie locale du poste) et le dossier relais ou la clé navette. Tessera, ouvert sur la copie locale, échange chaque minute avec ce dossier comme avec un dossier relais (0.144.0) : une saisie reçue doit s'ouvrir avec la clé de son journal, sous son nom et à son jour. Il n'y a plus d'accès à autoriser dans le navigateur ni de clé à choisir. Le travail à plusieurs postes doit être activé dans le service.
- **Contrôles du gardien** : mêmes noms, mêmes 62 jours et mêmes tailles que Tessera ; un élément inattendu, un lien ou d'autres données font refuser tout le support ; ajout seul ; copie relue puis renommée ; saisie différente laissée de côté et signalée. Une clé sans repère n'est jamais lue ; « Préparer cette clé » demande une clé vide.
- **Session ouverte sans réseau** : les scripts sont gardés dans le profil de chaque agent (`%LOCALAPPDATA%\Tessera\outils`), mis à jour à chaque session ouverte avec le réseau ; le raccourci de démarrage les utilise si le dossier réseau est absent. Lève la limite notée en 0.151.0. Poste déjà installé : raccourci remplacé à la prochaine session avec réseau ; un raccourci commun à tous les agents demande de relancer l'installation.
- **Limites** : Tessera doit être ouvert sur chaque poste pour déposer ses saisies et reprendre celles des autres ; une saisie met jusqu'à deux échanges à arriver ; le numéro d'une clé peut être imité (il écarte une erreur, pas une attaque) ; `data/echange-gardien` n'est jamais vidé par le gardien. Détection d'une vraie clé USB non essayée sur GitHub (essai avec un dossier).
- **À valider** : responsable de la sécurité informatique (dossier relais partagé, clés USB, scripts dans le profil) ; essai sur deux vrais postes avec une clé.

### Parcours des écrans en parallèle (demande du porteur du 24 décembre 2026)

- **Fichiers** : `tests/ecrans/commun.py` (navigateur, démonstration neuve, connexion, bilan), `tests/ecrans/parties/01_…` à `10_…` (mêmes vérifications qu'avant), `tests/ecrans/parcours.py` (lance les parties : `--partie N`, `--ensemble N`, deux à la fois par défaut), `.github/workflows/ecrans.yml` (une tâche par partie, puis la tâche exigée « ecrans » qui n'est verte que si toutes ont réussi), `tests/parcours-ecrans.test.js` (aucune partie oubliée).
- **Raison** : 32 minutes à la suite dans un seul navigateur, dont 14 d'attentes fixes. Chaque partie dure 5 minutes au plus et ne compte pas sur une autre.
- **Nouvel écran** : l'ajouter à la partie qui lui correspond ; nouvelle partie quand l'une dépasse 5 minutes (numéro à ajouter dans `ecrans.yml`, le test le rappelle).
- **À reporter** : `CONTRIBUTING.md` (options), `docs/reprise.md`.

## 0.151.0 — Gardien des postes, premier lot (décisions du porteur du 24 décembre 2026)

- **Fichiers** : `kit/outils/gardien.ps1` (nouveau), `app/js/gardien.js` et `app/js/ui-gardien.js` (réglages communs), `app/img/gardien.ico` (icône de Tessera en bleu), `installer-poste.ps1` (ouverture avec la session), `mettre-a-jour-outil.ps1` (dossier `gardien` créé à côté de `app` et `data`), `tests/gardien.test.js`, `tests/gardien-windows.ps1` (essai réel sous Windows PowerShell 5.1, tâche « outils-windows »).
- **Réglage** `gardien` (Paramètres → Données et conservation → Sauvegardes et exports), désactivé par défaut, exclu de l'export des réglages : `actif`, `frequences` (copie locale 30 min, secours 15 min, intégrité 60 min ; 5 à 1440), `secours.chemin`, `secours.seuil` (20 ; 1 à 1000), `enregistreLe`.
- **Dépôt des réglages** : « Enregistrer pour les postes… », choix du dossier `Tessera\gardien` ; un seul fichier `reglages-gardien.json`, relu après écriture, sans mot de passe ni donnée de patient. Sans droit d'écriture : « Télécharger le fichier », remis à la personne qui l'a. Dossier en lecture seule pour les agents : droit Windows à régler une fois, Tessera ne peut pas le faire. Le gardien signale dans sa page Réglages si la session peut modifier ce fichier.
- **Gardien** : programme PowerShell, sans .exe, sans droit d'administrateur, sans clé, sans connexion. Fenêtre (Vue d'ensemble, Copie locale, Copie de secours, Intégrité, Réglages, Journal) et icône près de l'horloge. Ouvert avec la session si les réglages communs l'activent ; il remplace alors les passages de `installer-poste.ps1 -Session`, qui reprennent si l'agent le quitte. Réglages relus toutes les 15 minutes ; réseau coupé : derniers réglages reçus.
  - *Copie de secours* : `miroir-robocopy.ps1`, un seul poste à chaque échéance (verrou `tri-copies/gardien.verrou`, retiré même si le poste s'arrête).
  - *Intégrité sans clé* : empreintes de l'application du poste, coffre lisible et jamais revenu en arrière, saisies changées (relevées par les copies), saisies présentes dans le secours seulement, fichiers inconnus.
  - *Poste installé par un administrateur* : l'application est mise à jour par la tâche Windows ; le gardien signale si elle n'a pas abouti depuis 3 jours. Poste déjà installé : relancer l'installation pour ajouter le gardien.
- **Limites** : sur un poste installé sans administrateur, les scripts sont lus sur le réseau ; si la session s'ouvre sans réseau, le gardien ne s'ouvre pas (Tessera reste utilisable avec la copie). La signature du coffre et des marques d'effacement n'est vérifiée que par Tessera. Le gardien ne corrige aucune saisie : la restauration se fait dans Tessera (0.150.0).
- **Reste à faire** : échanges sans réseau (dossier relais, clé navette) par le gardien, copie complète sur clé USB, copie chiffrée de la sauvegarde du DPI (ces deux dernières livrées désactivées, sur avis), signature des scripts.
- **À valider** : service informatique (PowerShell dans la session des agents, dossier `gardien`, charge des copies) ; responsable de la sécurité informatique (scripts non signés, réglages communs modifiables par qui a l'écriture sur le dossier) ; essai sur un vrai poste. À ajouter au kit (09, 10, 14, 15) et au guide d'installation.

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

## 0.144.0 — Travail à plusieurs postes sans réseau (décisions du porteur des 20 au 24 décembre 2026)

- **Fichiers** : `app/js/postes-service.js` (règles), `app/js/ui-postes.js` (écrans), `store.js` (`echangerAvec`), `session.js` (`echangerSaisies`), `tests/postes-service.test.js`. Réglage `secours.postes` par établissement et par service : `actif` (non par défaut), `regle` (traitements, tout, aucune), `alerte` (30 min ; 5 à 240), `motif` et `verification` obligatoires à la reprise d'un patient (oui par défaut, désactivables).
- **Saisies nouvelles** (module Secours du DPI, sans annulation) : `SECOURS_POSTE` (déclaré, retiré), `SECOURS_REPARTITION` (poste proposé par chambre), `SECOURS_ATTRIBUTION` (poste qui suit chaque patient, motif, vérification). Droits « déclarer un poste, attribuer les patients » (infirmier, cadre) et « régler la répartition par chambre » (cadre). Trace `ECHANGE_POSTES` : chaque clé navette, et tout échange avec un fichier refusé ou différent.
- **Règle « un patient, un poste »** : sans réseau, ou pendant un incident dès qu'un patient a été attribué, si un autre poste est déclaré (un poste retiré depuis moins de 7 jours compte encore). Passage : arrêt immédiat ici, début là-bas à la réception. Reprise à un autre poste : motif et vérification des prises, dernières prises connues affichées. Deux attributions faites sans se connaître : la dernière l'emporte, le patient est signalé jusqu'à la vérification. La chambre propose, elle ne déplace jamais un patient attribué.
- **Limite à écrire dans le kit** : la règle est appliquée par l'écran du plan de soins ; l'enregistrement ne la revérifie pas au journal. Deux infirmiers qui attribuent en même temps, sur deux postes séparés, un patient encore sans poste ne se voient pas avant l'échange : préparer la répartition par chambre et attribuer au début de l'incident.
- **Échanges** : dossier relais (relié une fois par poste, puis chaque minute sans réseau ou pendant un incident, Tessera ouvert) et clé navette (un clic par branchement). Contenu : `echange-tessera.json` (repère), `postes/<poste>.json` (nom du poste et heure, en clair), saisies chiffrées des 62 derniers jours. Jamais le coffre, les clés, les pièces jointes ni les documents déposés. Un élément inattendu fait refuser tout le dossier ; rien n'est exécuté ni remplacé ; une saisie doit s'ouvrir sous son nom et à son jour, sinon elle est refusée et signalée.
- **À valider** : responsable de la sécurité informatique (dossier relais sur un poste, clés USB dédiées, noms des postes en clair, saisie d'un module dont l'agent n'a pas la clé reçue sans être lue) ; direction des soins (règle, reprise d'un patient, délai de 30 min). À ajouter aux documents 14, 15 et 17 du kit, au guide de travail hors réseau (`kit/10`) et à l'architecture (§ 7 sexdecies).
- **Reste à faire** : ajout d'un poste sain pendant l'incident (attention : un poste installé depuis la copie d'un autre porterait le même identifiant), copie locale par service (étiquettes), saisies d'un poste retiré mises à l'écart, patient parti retiré de la copie après 7 jours, comptes provisoires.

## 0.145.0 — Nouveau poste pendant un incident (décisions du porteur du 23 décembre 2026)

- **Fichiers** : `store.js` (`preparerPoste`), `session.js` (`preparerPoste`), `ui-postes.js` (« Préparer un nouveau poste… »), réglage `secours.postes.nouveau` (permis par défaut une fois le travail à plusieurs postes activé). Trace `POSTE_PREPARE`.
- **Fonctionnement** : sans réseau ou pendant un incident, un infirmier, un cadre ou l'administrateur nomme le nouveau poste, confirme que le service informatique l'a déclaré sain, et choisit une clé vide. Le poste est déclaré, puis les données (coffre et saisies de tous les services, chiffrées) sont copiées et relues fichier par fichier, avec un identifiant propre. Copie interrompue : pas de coffre, le poste est retiré. Dossier recopié à la main (deux ordinateurs sous le même identifiant) : signalé après un échange.
- **À écrire dans le kit** (`kit/10`) : clé de préparation différente de la clé navette, contenu copié sur le disque puis clé effacée ou gardée sous clé ; faire un échange sur chaque poste avant d'attribuer des patients au nouveau. L'ancien § « Reste à faire » de la 0.144.0 est réglé sur ce point.
- **À valider** : responsable de la sécurité informatique (copie complète des données chiffrées sur une clé par un infirmier pendant un incident).

## 0.146.0 — Copie locale limitée à des services (décisions du porteur du 23 décembre 2026)

- **Fichiers** : `app/js/copie-locale.js` (règles), `store.js` (`synchroniserAvec`, option `trier` ; `lireCopiePartielle`), `session.js` (`triCopie`, contrôle d'intégrité), `ui-miroir.js` (« Services… » dans la liste des copies), `tests/copie-locale.test.js`. Réglage `copieLocale` (administrateur, hors de l'export des réglages) : par copie, `services`, `jours` (7 ; 0 à 365), `personnel`. Vide par défaut : tout est copié, comme avant.
- **Fonctionnement** : Administration → Sauvegardes et exports, liste des dossiers de secours, bouton « Services… » d'un poste ; raccourcis « Tous les services » et « Tout le pôle ». Appliqué par le poste lui-même à la mise à jour suivante de sa copie, Tessera ouvert avec les clés. Le tri suit le patient : dossier entier d'un patient suivi dans un service choisi ou qui y a une mesure en cours ; patient transféré : son dossier arrive ou part ; patient sorti : retiré après le délai. Données des agents (congés, formations, heures, équipe) : celles des services choisis, ou aucune.
- **Toujours copiés** : comptes, réglages, messagerie, documents et leurs fichiers, imports en lot, saisies sans service connu ou d'un module dont l'agent connecté n'a pas la clé (elles restent dans l'état d'avant).
- **Sûreté** : le dossier habituel n'est jamais réduit ; un fichier n'est retiré de la copie que s'il existe, de même taille, dans le dossier habituel ; saisies faites hors réseau toujours reprises. `copie-partielle.json`, dans la copie, liste les saisies laissées de côté (noms de fichiers, sans contenu) : le contrôle d'intégrité ne les signale pas, une vraie disparition l'est toujours. Un poste préparé depuis une copie limitée en garde la liste.
- **Limites à écrire dans le kit** (`kit/10`) : une copie faite par robocopy contient toujours tous les services, et une copie limitée tenue aussi par robocopy redeviendrait complète : ne pas combiner les deux. Retirer un fichier du disque ne l'efface pas physiquement (chiffrement du disque). Hors réseau, un patient absent de la copie n'est pas consultable sur ce poste.
- **Reste à faire** : étiquettes opaques à côté des saisies (décision du 23 décembre 2026) pour que le script robocopy et le gardien trient eux aussi sans clé ; comptes provisoires ; saisies d'un poste retiré mises à l'écart.
- **À valider** : délai de 7 jours et services par poste (direction des soins, délégué à la protection des données) ; codes des services en clair dans `miroir-etat.json` de la copie et liste des saisies laissées de côté (responsable de la sécurité informatique).

## 0.147.0 — Comptes provisoires créés pendant un incident (décisions du porteur des 23 et 24 décembre 2026)

- **Décision** : pendant l'incident, le cadre ajoute un compte (médecin, agent), provisoire jusqu'à la validation par un administrateur une fois l'incident clos ; sans réponse, suspendu après 7 jours, délai réglable.
- **Fichiers** : `app/js/comptes-provisoires.js` (règles), `app/js/ui-comptes-provisoires.js` (écrans), `session.js` (`creerCompteProvisoire`, `fermerCompteProvisoire`, `validerCompteProvisoire`, `refuserCompteProvisoire`, connexion), `store.js` (dossier `comptes-provisoires`, échanges, sauvegarde complète), `module-secours.js` (`incidents`, lu par le socle), `tests/comptes-provisoires.test.js`.
- **Réglages** : `comptesProvisoires.jours` (1 à 90, exporté) ; `comptesProvisoiresDecisions` (fermetures et refus, jamais exporté ; chaque décision est gardée, même prise sur un poste séparé). Fonction « comptes-provisoires » de l'onglet Validations, livrée **désactivée**.
- **Écrans** : Secours du DPI → Incident → Comptes provisoires (cadre) ; Administration → Comptes → Comptes provisoires (administrateur : valider, refuser, délai) ; rappel à l’administrateur une fois l’incident clos, panneau alors placé en tête (sinon après la liste des comptes). Mention « (compte provisoire) » après le nom, prescriptions comprises. La maquette plaçait la partie du cadre dans « Postes du service » : mise dans « Incident », utilisable même avec un seul poste.
- **Fonctionnement (architecture § 4, fiche technique, cryptographie)** : le coffre n'est pas modifié. Un fichier par compte, écrit une fois, signé par le cadre (ou l'administrateur) ; clé personnelle fermée par un mot de passe tiré au hasard (80 bits), montré une fois ; clés de la fonction, parmi celles que le cadre détient ; nom et identifiant chiffrés ou masqués. Chaque poste vérifie la signature et que l'auteur était cadre de ces services à cette date. Pas de changement de mot de passe avant la validation.
- **Validation** : le compte entre au coffre avec le même identifiant interne (ses saisies restent les siennes), mot de passe à changer ensuite ; identifiant modifiable en cas de doublon ; possible aussi avant la fin de l'incident. **Refus** : motif obligatoire, compte fermé, clés reçues remplacées, saisies d'avant gardées. Décisions refusées sur une copie locale.
- **Limites** : un poste qui n'a pas encore reçu une fermeture ou un refus laisse le compte s'ouvrir ; ses saisies faites après un refus sont écartées, celles faites après une fermeture ou une suspension sont gardées. Si les clés changent pendant l'incident (retrait de droit, « Tout renouveler »), le compte peut ne plus s'ouvrir avant sa validation. Tous les postes doivent être en 0.147.0 : une version plus ancienne refuse le dossier relais ou la clé navette qui contient le nouveau dossier.
- **À valider** : responsable de la sécurité informatique (clés remises par le cadre, sans confirmation préalable de l'administrateur ; fichier protégé par mot de passe sur le relais et la clé) ; direction des soins (fonctions proposées : médecin, interne, infirmier, aide-soignant, secrétaire ; contrôle de l'identité par le cadre) ; délégué à la protection des données (information).

## 0.150.0 — Restaurer les saisies abîmées depuis le dossier de secours

- **Origine** : demande du porteur du 24 décembre 2026 (option de restauration quand la copie de secours est suspendue) ; maquette du gardien.
- **Écran** : Paramètres → Données et conservation → Sauvegardes et exports → « Restaurer depuis un dossier de secours… », réservé à l'administrateur (droit INTEGRITE). Choix du dossier, comparaison sans écriture, résultat, cause obligatoire (liste et « Autre »), bilan.
- **Règles** : seuls les saisies et fichiers joints sont comparés (contenu entier). Un fichier n'est remplacé que si la version du dossier principal ne s'ouvre plus et que celle du secours s'ouvre avec la clé du journal, sous son nom. Saisies absentes : proposées. Fichier joint absent : seulement compté (il a pu être supprimé à la fin de sa conservation). Saisies effacées : jamais reprises. Deux versions lisibles ou deux illisibles, clé que l'administrateur n'a pas : laissées en place et listées.
- **Mise de côté** : `<journal>/quarantaine/restauration-<date>/…`, copie relue avant tout remplacement ; version remise relue. Journal : COMPTE, action RESTAURATION_SECOURS, avec la cause. Relecture et contrôle d'intégrité ensuite.
- **Fichiers** : `ui-restauration.js` (nouveau), `store.js` (comparerSecours, restaurerDepuisSecours, secoursDemo), `session.js`, `ui-miroir.js`, `tests/restauration-secours.test.js`, parcours des écrans. Démonstration : secours fictif, trois saisies fictives abîmées puis remises.
- **Limites** : comparaison longue sur un gros dossier (chaque fichier est lu des deux côtés) ; coffre, repères et préférences non concernés (le coffre a sa propre restauration). Pas essayé sur un vrai partage.
- **Réglage** : cause obligatoire par défaut, rendue facultative par l'administrateur (`sauvegarde.causeFacultative`, case sous le tableau des copies).

## 0.149.0 — Script robocopy : une saisie abîmée n'est plus recopiée sur la bonne copie

- **Origine** : question du porteur du 24 décembre 2026 (copie de secours suspendue, comment restaurer ?) ; correctif proposé dans l'étude du gardien (étape 1). Jusqu'ici, `/XO` recopiait une saisie modifiée plus récente sur la bonne version du secours.
- **Fonctionnement** : saisies et fichiers joints (dossiers `evenements` et `pieces`) comparés avant toute copie (taille, date, puis empreinte SHA-256) ; un fichier changé n'est jamais recopié ; au-delà de `-Seuil` (20 par défaut), copie suspendue, code 3 ; reprise seule après restauration, ou après un passage avec `-Accepter`. Copie interrompue (fichier vide, date de 1980) refaite.
- **Fichiers** : `kit/outils/miroir-robocopy.ps1` (repris dans `outils-robocopy.js`), `ui-miroir.js` (alerte à l'administrateur, tableau des copies), `tests/miroir-windows.ps1` ; dans le dossier de secours : `saisies-changees.txt`, `saisies-changees-verifiees.txt` ; `miroir-etat.json` : `changees`, `suspendue`. Kit/09 mis à jour (PDF à régénérer).
- **La synchronisation faite par Tessera** ne recopiait déjà jamais une saisie existante : rien à changer.
- **Limites** : un fichier supprimé ou renommé dans le dossier principal n'est pas compté. Un coffre réécrit moins de 2 s après sa copie, avec la même taille, n'est recopié qu'à sa modification suivante (tolérance `/FFT`, déjà présente). Premier passage plus long si la copie a été créée par Tessera (dates alignées une fois). Script des postes et serveurs déjà installés à remplacer. Pas essayé sur un vrai partage.
- **À valider** : seuil de 20 (service informatique, responsable de la sécurité informatique).
- **Suite** : restauration des saisies changées depuis le dossier de secours, dans Tessera (maquette du gardien du 24 décembre 2026).

## 0.148.0 — Tri par service pour robocopy et le gardien (décisions du porteur du 23 décembre 2026)

- **Décision** : robocopy et le gardien ne copient, eux aussi, que les services choisis pour le poste (patients, outils du service, données des agents selon leur service).
- **Forme retenue (à faire connaître au porteur)** : à la place d'une étiquette par patient à côté de chaque saisie, Tessera ouvert tient dans le dossier principal une liste par copie, `tri-copies/<copie>.txt` : les saisies à laisser de côté, sans contenu ni regroupement par patient. Même tri, moins d'informations visibles, aucun fichier ajouté à côté des saisies.
- **Fichiers** : `copie-locale.js` (`ecrireListe`, `lireListe`, `nouvelleListe`), `store.js` (`lireTris`, `ecrireTri`), `session.js` (`trierCopies`), `ui-miroir.js` (« Services… » ouvert aussi aux copies robocopy), `kit/outils/miroir-robocopy.ps1` (repris dans `outils-robocopy.js`), `tests/copie-locale.test.js`.
- **Fonctionnement** : liste refaite à l'ouverture de Tessera puis toutes les 10 minutes, sur un poste relié au dossier habituel, et à l'enregistrement du choix ; écrite seulement si elle change. Le script lit la liste sans clé, laisse ces saisies de côté, retire de la copie celles qui y étaient seulement si le même fichier (empreinte SHA-256) est dans le dossier principal, et tient `copie-partielle.json`. Liste absente : copie complète. Liste coupée ou modifiée : tri du passage précédent gardé, inscrit au journal du script.
- **Limites (kit/09, kit/10)** : une saisie récente d'un autre service peut passer sur le poste, chiffrée, jusqu'au classement suivant ; un patient transféré dans le service arrive après ce classement ; sans aucun Tessera ouvert, rien n'est reclassé. Script du poste à remplacer par celui de la 0.148.0 (l'ancien copie tout). Remplace la limite « ne pas combiner les deux » de la 0.146.0.
- **À valider** : responsable de la sécurité informatique (liste modifiable par qui peut écrire sur le partage : elle peut priver une copie de saisies, jamais supprimer du dossier principal ; codes des services en clair) ; essai sur un vrai poste.
- **Défaut corrigé** : une saisie du poste, lue par la synchronisation de fond pendant sa propre écriture, restait signalée « fichier vide » par le contrôle d’intégrité jusqu’à la reconnexion et bloquait l’effacement des données échues ; aucune donnée perdue (`session.js`, `lireJournal`). Même famille : une lecture de fond (toutes les 5 secondes) croisant l’effacement des données échues ou le contrôle d’intégrité pouvait donner une fausse alerte ; la lecture de fond attend la fin de l’effacement, le contrôle attend la fin de la lecture (`synchroniser({ fond: true })`, `finLecture`, `oublierSaisies`).
- **Étude et maquette du gardien** : mises à jour le 24 décembre 2026 (liste au lieu des étiquettes).
