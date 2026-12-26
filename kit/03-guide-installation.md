# Guide d'installation et de mise en service

*Pour le service informatique — DSI ou direction du numérique, selon l'établissement — (étapes 1 à 3) et l'administrateur fonctionnel, en général un cadre de santé (étapes 4 à 8).*

## 1. Récupérer et vérifier l'application (service informatique)

1. Télécharger la version voulue depuis https://github.com/tessera-sante/tessera-sante (bouton *Code → Download ZIP*, ou page des versions).
2. Seul le dossier `app/` est nécessaire au fonctionnement. Il contient tous les modules : leur ouverture se règle ensuite service par service, sans autre installation.
3. Vérifier les empreintes en PowerShell, depuis le dossier décompressé :

   ```powershell
   Get-ChildItem -Recurse .\app -File | Get-FileHash -Algorithm SHA256 | Format-Table Hash, Path
   ```

   Comparer avec `app/EMPREINTES-SHA256.txt`. Toute différence doit être expliquée avant la mise en service.

   Pour un hébergement sur le partage réseau, le script `outils/mettre-a-jour-outil.ps1` fait ce contrôle fichier par fichier et installe la version (§ 3 bis).

## 2. Créer le dossier de données (service informatique)

1. Créer un dossier vide sur un partage sauvegardé, par exemple `\\serveur\donnees\TesseraSante`.
2. Droits NTFS : **Modifier** pour le groupe des utilisateurs de l'outil (agents des unités concernées, secrétariat, cadres) ; retirer l'héritage des groupes plus larges. Un seul dossier sert à tous les modules : chaque module y a son propre journal (`modules\patients`, `modules\isocont`, `modules\agenda`), chiffré avec sa propre clé, remise aux seuls agents qui y ont droit.
3. Vérifier que le dossier est inclus dans les sauvegardes, avec ces exigences minimales :
   - sauvegarde **au moins quotidienne** du dossier, versions conservées **30 jours ou plus** ;
   - **une copie hors ligne ou non modifiable** (protection contre un rançongiciel) ;
   - droits du dossier limités aux comptes des agents habilités (pas de suppression possible par d'autres utilisateurs) ;
   - test de restauration annuel (voir les procédures de secours, document 04).
4. Rendre le dossier accessible depuis les postes : lecteur réseau mappé ou chemin UNC.
5. **Exports** (`exports\` sous le dossier) : les fichiers exportés (décomptes, registres, CSV) ne sont pas chiffrés ; réserver ce sous-dossier, par des droits NTFS, aux agents qui en ont besoin (par service si besoin). Purge après 31 jours par défaut, réglable.
6. **Horloge des postes** : synchronisation horaire du domaine active ; Tessera signale un écart de plus de 5 minutes avec le serveur du partage.

## 3. Publier l'application (service informatique)

**Intranet (recommandé)** — copier le contenu de `app/` dans un site web statique servi en HTTPS, par exemple `https://intranet.etablissement.fr/tessera/`. Ajouter les en-têtes conseillés dans la fiche technique (section 4, *Serveur web*). Diffuser le lien sur les postes (favori, raccourci).

**Raccourci et icône, dans une fenêtre séparée.** L'application fournit son icône (`app/img/icone.ico`, rosace de tesselles) et se déclare comme application : installée, elle s'ouvre **dans sa propre fenêtre**, sans onglets ni barre d'adresse. Quatre façons de la mettre à disposition :

- **depuis l'outil** (HTTPS) : bouton *Installer comme application* (en-tête, écran d'accueil ou de connexion), affiché quand Edge ou Chrome le permet ;
- **stratégie Edge déployée par le service informatique** (recommandé, HTTPS) : la stratégie `WebAppInstallForceList` installe l'outil sur les postes choisis, avec un raccourci sur le bureau. Valeur (JSON) : `[{"url": "https://intranet.etablissement.fr/tessera/", "default_launch_container": "window", "create_desktop_shortcut": true}]` (Chrome : même stratégie) ;
- **raccourci Windows** (toutes situations) : clic droit sur le bureau → *Nouveau → Raccourci*, cible `"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app=https://intranet.etablissement.fr/tessera/`, puis *Propriétés → Changer d'icône* et choisir `icone.ico` ;
- **stratégie de groupe** : raccourci déployé sur les postes concernés (préférence *Raccourcis*, champ *Fichier d'icône* pointant vers `\\serveur\partage\tessera\img\icone.ico`).

**Sans serveur web : sur le partage réseau** — l'application est copiée dans un dossier du partage, en lecture seule pour les agents, et ouverte avec Edge ou Chrome (`index.html`). Rien n'est installé sur les postes et rien ne vient d'Internet. Les clés de sécurité ne fonctionnent pas dans ce mode. Mise en place et protection du code : § 3 bis.

**Travail hors réseau** (facultatif, postes désignés) : voir le document 10.

**Démonstration** — https://tessera-sante.github.io/tessera-sante/, en *mode démonstration* uniquement, sans aucune donnée réelle. Ouverte depuis cette page, l'application vérifie qu'il s'agit de la dernière version publiée et propose de recharger la page sinon. Sur l'intranet ou un partage, la mise à jour reste faite par le service informatique, après contrôle des empreintes (script du § 3 bis).

Test sur un poste type : ouvrir le lien, cliquer *Ouvrir le dossier réseau du service*, choisir le dossier créé à l'étape 2. L'écran *Initialiser le dossier* doit s'afficher.

## 3 bis. Hébergement sur le partage réseau : protéger le code (service informatique)

Dans ce mode, le code de l'application est un simple dossier de fichiers. Il doit être **modifiable par un petit nombre de personnes seulement**, et son intégrité **contrôlée de l'extérieur** : une version modifiée de l'application pourrait supprimer sa propre vérification. Deux scripts du kit s'en chargent : `outils/mettre-a-jour-outil.ps1` (installation et mise à jour) et `outils/verifier-outil.ps1` (contrôle quotidien). Ils fonctionnent avec Windows PowerShell 5.1, présent sur tous les postes Windows récents, et avec PowerShell 7.

### Deux dossiers séparés

| Dossier (exemple) | Contenu | Droits NTFS |
| --- | --- | --- |
| `\\serveur\applis\TesseraSante\` (dossier parent) | `app\` (l'application), `app.ancien\` (version précédente), `reference-empreintes\`, journaux des scripts | Agents : **Lecture et exécution**. Groupe « Tessera – mise à jour » (service informatique, éventuellement un compte dédié de l'administrateur fonctionnel) : **Modifier**. Aucun autre droit ; héritage des groupes plus larges retiré |
| `\\serveur\donnees\TesseraSante\` (§ 2) | Données chiffrées | Agents : **Modifier**. **Aucun fichier de l'application** dans ce dossier |

Poser les droits sur le **dossier parent** : `app\` en hérite, et les droits sont conservés à chaque mise à jour (le script reprend aussi les droits du dossier remplacé). Les agents peuvent ainsi utiliser Tessera, mais ne peuvent ni modifier, ni remplacer, ni supprimer un fichier de l'application.

**Compte de mise à jour.** Le compte habituel d'un agent, même cadre, ne doit pas avoir le droit d'écrire dans ce dossier : une session laissée ouverte ou un poste infecté suffirait à modifier le code. Utiliser un compte dédié (ouverture de session ou *Exécuter en tant qu'autre utilisateur*), ou confier la mise à jour au service informatique.

### Le plus simple : un dossier « Tessera » installé par un seul fichier (0.142.0)

Pour un pilote sur le partage, application et données peuvent tenir dans **un seul dossier `Tessera`**, avec des droits différents par sous-dossier :

| Dossier | Contenu | Droits NTFS |
| --- | --- | --- |
| `Tessera\` | Scripts d'installation et de mise à jour | Agents : lecture. Compte de mise à jour : Modifier |
| `Tessera\app\` | L'application | Agents : **lecture seule**. Compte de mise à jour : Modifier |
| `Tessera\data\` | Données chiffrées | **Modifier** pour les seuls agents du pilote |
| `Tessera\gardien\` | Réglages communs du gardien (document 22, facultatif) | Agents : **lecture seule**. Administrateur : Modifier |

1. Poser `installer-tessera.cmd` (dossier `kit/outils` du site publié) **seul** dans le dossier `Tessera`, puis le lancer avec le compte de mise à jour. Il télécharge et contrôle l'application et les outils, crée `data` s'il manque et indique qui peut modifier les dossiers. **Il ne change aucun droit** : les régler ensuite avec le tableau ci-dessus.
2. Ouvrir Tessera et initialiser les données dans `data` (§ 4).
3. **Relancer** `installer-tessera.cmd` : le dossier des données est alors fixé (§ 3 quater), et cette copie n'a plus de mode démonstration.
4. Relancer ce même fichier pour chaque mise à jour.

À la première ouverture, chaque agent désigne le dossier une fois par poste : *1. Copier le chemin*, puis *2. Ouvrir le dossier des données…*. Un dossier masqué dans l'Explorateur n'est pas protégé : seuls les droits Windows comptent. Si `data` contient d'autres données, le script le signale et ne change rien. `-SansDonnees` est à redonner à chaque lancement si le dossier ne doit pas être fixé.

### Première installation et mises à jour

*Autre organisation : application et données dans deux dossiers séparés.*

**Le plus simple : un seul fichier, en un double-clic** (26 novembre 2026). Télécharger `mettre-a-jour-tessera.cmd` (dossier `kit/outils` du site publié : `https://tessera-sante.github.io/tessera-sante/kit/outils/mettre-a-jour-tessera.cmd`) et le déposer **seul** dans le dossier qui recevra Tessera. Avec le compte de mise à jour (Maj + clic droit → *Exécuter en tant qu'autre utilisateur*), le lancer :

1. il **télécharge le script** `mettre-a-jour-outil.ps1`, le **contrôle** par son empreinte (liste `EMPREINTES-OUTILS.txt`, publiée avec chaque version) et le range à côté de lui ; si le téléchargement échoue, le script déjà présent est utilisé ;
2. il **vérifie la version** à installer sans rien remplacer et affiche le résultat ;
3. il demande *Installer cette version maintenant [O,N]* ;
4. il **installe ou met à jour** le dossier `app` et les **outils** (contrôle quotidien, copie sur les postes, script de mise à jour, et ce fichier lui-même), tous contrôlés par leurs empreintes, puis affiche le compte rendu.

Après la première installation, le dossier contient :

```
\\serveur\applis\TesseraSante\
   mettre-a-jour-tessera.cmd      ← à relancer pour chaque mise à jour
   mettre-a-jour-outil.ps1
   verifier-outil.ps1, copie-locale-outil.ps1, miroir-robocopy.ps1, EMPREINTES-OUTILS.txt
   app\                           ← Tessera, utilisé par les agents
   reference-empreintes\, journal-mises-a-jour.log
```

Les **outils sont mis à jour à chaque mise à jour** de Tessera, de la même source et après contrôle de leurs empreintes ; au moindre écart, les outils en place sont gardés, sans toucher à l'application (`-SansOutils` pour ne pas les mettre à jour). Paramètres facultatifs (canal bêta, proxy, archive, `-Zimbra`, `-Donnees`) : les ajouter à la fin de la cible d'un raccourci vers `mettre-a-jour-tessera.cmd`, par exemple `mettre-a-jour-tessera.cmd -Proxy http://proxy:8080`. Miroir interne ou version bêta : modifier la ligne `set "ADRESSE=…"` en tête du fichier. **Fichier bloqué par Windows** (téléchargé d'Internet) : *Propriétés → Débloquer*, ou accepter l'avertissement au premier lancement.

**Copie installée avant la version 0.167.1 : nouvelle adresse du projet.** Le site publié est passé de `https://rodtrip2.github.io/tessera-sante/` à `https://tessera-sante.github.io/tessera-sante/`, et l'ancienne adresse ne renvoie pas vers la nouvelle. À faire une seule fois :

1. faire autoriser `https://tessera-sante.github.io` par le proxy, à la place de l'ancienne adresse ;
2. avec le compte de mise à jour, lancer dans le dossier de Tessera `mettre-a-jour-tessera.cmd -Adresse https://tessera-sante.github.io/tessera-sante/` (ou `installer-tessera.cmd` suivi du même paramètre). Le message « Téléchargement du script impossible » est normal : le script déjà présent est utilisé. Il met à jour Tessera et les outils, qui connaissent ensuite la nouvelle adresse ; en cas de tâche planifiée avec `-Adresse`, corriger aussi cette tâche ;
3. si ces fichiers ne sont plus dans le dossier, télécharger `mettre-a-jour-tessera.cmd` à la nouvelle adresse.

**Postes qui ouvraient Tessera depuis le site** (pilote, démonstration) : avant le changement, synchroniser les saisies faites hors réseau. Ensuite, ouvrir la nouvelle adresse, désigner de nouveau le dossier des données, réenregistrer les clés de sécurité (liées à l'adresse), remettre les réglages propres au poste (raccourci, travail hors réseau, copie locale), puis désinstaller l'ancienne application : un poste où Tessera était gardé hors réseau continuerait d'ouvrir l'ancienne version, sans avertissement. Mots de passe et données ne changent pas.

Les droits Windows (agents en lecture seule sur ce dossier, écriture réservée au compte de mise à jour : ci-dessus) restent posés par le service informatique.

**En ligne de commande** (tâche planifiée, autre emplacement), depuis un poste, avec le compte de mise à jour, dans une fenêtre PowerShell :

```powershell
# Version stable, téléchargée depuis le site publié du projet (accès à Internet par le proxy nécessaire)
powershell -ExecutionPolicy Bypass -File .\mettre-a-jour-outil.ps1 -Destination '\\serveur\applis\TesseraSante\app'

# Ou depuis l'archive ZIP téléchargée à part (GitHub : « Code → Download ZIP » ou page des versions)
powershell -ExecutionPolicy Bypass -File .\mettre-a-jour-outil.ps1 -Destination '\\serveur\applis\TesseraSante\app' -Archive 'C:\Telechargements\tessera-sante-stable.zip'
```

Le script :

1. récupère la version (site publié : `-Canal stable`, par défaut, ou `-Canal beta` ; archive : `-Archive` ; dossier déjà décompressé : `-Source`) ;
2. contrôle **chaque fichier** par son empreinte SHA-256 et refuse tout fichier en trop ; avec `-EmpreinteAttendue`, il vérifie aussi l'empreinte du fichier `EMPREINTES-SHA256.txt` lui-même, communiquée par le porteur ou relevée sur le dépôt ;
3. refuse une version plus ancienne que celle en place (sauf `-Forcer`) ;
4. copie la version à côté de l'actuelle, la contrôle de nouveau, puis échange les deux dossiers : la coupure dure une fraction de seconde, et l'ancienne version est gardée dans `app.ancien` ;
5. range une copie des empreintes dans `reference-empreintes\`, utilisée par le contrôle quotidien, et écrit chaque opération dans `journal-mises-a-jour.log` (date, compte, versions, empreinte de la liste).

Au moindre écart, **rien n'est remplacé** et la version en place reste utilisée. Les agents rechargent la page (F5) ou rouvrent Tessera ; les données ne sont pas touchées.

- **Essai sans rien remplacer** : `-Simulation`.
- **Retour à la version précédente** : `-Revenir` (échange `app` et `app.ancien`, après contrôle de ses empreintes).
- **Copie abîmée ou modifiée** : relancer le script sur la même version ; il constate les écarts et réinstalle.
- **Script bloqué par Windows** (fichier téléchargé) : `Unblock-File .\mettre-a-jour-outil.ps1`, ou `-ExecutionPolicy Bypass` comme ci-dessus.
- Codes de sortie : 0 = fait ou déjà à jour ; 1 = source inaccessible ; 2 = contrôle refusé ou erreur ; 3 = version plus ancienne refusée.

### Contrôle quotidien

Tâche planifiée du service informatique, une fois par jour, avec un compte en **lecture seule** (sans `-Dossier`, le script contrôle le dossier `app` situé à côté de lui) :

```powershell
powershell -ExecutionPolicy Bypass -File C:\Scripts\verifier-outil.ps1 -Dossier '\\serveur\applis\TesseraSante\app' -JournalWindows
```

Le script compare le dossier à la copie de référence et signale tout fichier absent, modifié ou en trop, ainsi qu'un fichier d'empreintes remplacé. Résultat dans `journal-controles.log` et, avec `-JournalWindows`, dans le journal *Application* de Windows (source `TesseraSante` : 1000 = conforme, 1001 = écart, 1002 = dossier inaccessible), pour la supervision. Codes de sortie : 0 = conforme, 1 = inaccessible, 2 = écart. Le script lui-même est rangé hors du partage (par exemple `C:\Scripts\` sur le serveur), là où les agents n'écrivent pas.

**En cas d'écart** : prévenir l'administrateur fonctionnel, ne plus utiliser la copie avant vérification, consulter l'audit Windows (ci-dessous) pour savoir qui a écrit, puis réinstaller la version avec `mettre-a-jour-outil.ps1`.

### Traçabilité des écritures

Activer l'**audit Windows des écritures** (stratégie *Auditer l'accès aux objets* et entrée d'audit *Écriture / Suppression* sur le dossier parent) : toute modification du code indique le compte et l'heure.

### Ce qui reste

Un administrateur du serveur peut toujours modifier le dossier : c'est la limite commune à tout logiciel de l'établissement. Les **données** ont leur propre protection, indépendante de ce dossier : fichiers chiffrés, saisies signées, une saisie fabriquée ou modifiée sur le partage est détectée et écartée.

## 3 ter. Synchronisation avec l'agenda de la messagerie (facultatif, service informatique)

Fonction soumise à avis (« Synchronisation de Mes tâches et de Mon agenda avec l'agenda de la messagerie », onglet *Validations*), **livrée désactivée**. Elle permet à chaque agent qui le choisit de retrouver ses tâches et son agenda Tessera dans l'agenda de la messagerie de l'établissement (Zimbra ou tout serveur CalDAV), puis sur son téléphone avec l'application DAVx5, qu'il utilise peut-être déjà pour sa messagerie :

- **Mes tâches** (personnelles et partagées) : liste « Tessera — tâches », dans les deux sens (une tâche cochée, modifiée, ajoutée ou supprimée sur le téléphone revient dans Tessera) ;
- **Mon agenda** : agenda « Tessera — agenda », dans les deux sens : rendez-vous personnels et partagés (créés, modifiés ou supprimés d'un côté ou de l'autre), éléments du service où l'agent est prévu, **sans identité de patient** (type, lieu, horaire), dont seul l'horaire revient du téléphone, si l'agent peut le modifier dans Tessera ;
- l'agenda de la messagerie peut être affiché dans *Mon agenda* (lecture seule, jamais copié sur le partage).

Le navigateur de l'agent échange **directement** avec le serveur de messagerie, dans le réseau de l'hôpital, pendant que Tessera est ouvert (à l'ouverture, puis à la fréquence choisie par l'agent : de toutes les minutes à toutes les heures, 3 minutes par défaut, ou à la demande seulement) : aucun service extérieur, aucun serveur à installer. Trois réglages sont nécessaires.

**1. Autoriser le serveur dans Tessera.** Par défaut, Tessera ne peut joindre aucune adresse (règle `connect-src 'none'`). Le script de mise à jour ajoute l'adresse du serveur, et elle seule, à cette règle :

```powershell
powershell -ExecutionPolicy Bypass -File .\mettre-a-jour-outil.ps1 -Zimbra 'https://zimbra.etablissement.fr'
```

ou `mettre-a-jour-tessera.cmd -Zimbra https://zimbra.etablissement.fr`. L'adresse est notée dans `reference-empreintes\ADAPTATION-LOCALE.txt` et **reprise automatiquement** aux mises à jour suivantes (double-clic compris) ; `-SansZimbra` la retire. Le contrôle quotidien (`verifier-outil.ps1`) vérifie `index.html` une fois cette adresse retirée, et signale toute adresse différente de celle notée. Rien n'est ajouté au dépôt public : l'adresse reste propre à l'établissement. Pour une copie servie par l'intranet, appliquer le même script au dossier publié (`-Destination`) ou ajouter l'adresse à l'en-tête `Content-Security-Policy` du serveur web.

**2. Laisser le serveur de messagerie répondre à Tessera.** Le navigateur n'accepte la réponse du serveur de messagerie que si celui-ci autorise l'adresse de Tessera (échanges entre origines, « CORS ») : en-têtes `Access-Control-Allow-Origin` (adresse de Tessera, par exemple `https://intranet.etablissement.fr` ; pour une copie ouverte depuis le partage, l'origine envoyée par le navigateur est `null`), `Access-Control-Allow-Methods: GET, PUT, DELETE, PROPFIND, REPORT, MKCALENDAR, OPTIONS`, `Access-Control-Allow-Headers: Authorization, Content-Type, Depth, If-Match, If-None-Match`, `Access-Control-Expose-Headers: ETag`, et réponse aux requêtes préalables `OPTIONS` sans authentification, sur les seules adresses `/dav/`. Selon la version de Zimbra, ces en-têtes se règlent dans Zimbra lui-même ou sur le serveur mandataire placé devant lui. Autoriser `null` ouvre le serveur à toute page ouverte depuis un fichier : préférer une copie de Tessera servie par l'intranet pour cette fonction.

**3. Activer la fonction** dans l'onglet *Validations* (administrateur), après avis du délégué à la protection des données (DPO, référent RGPD), du responsable de la sécurité informatique (RSSI) et du service informatique (DSI ou direction du numérique, selon l'établissement), ou sur accord hiérarchique pendant le pilote.

Chaque agent règle ensuite la synchronisation pour lui-même : *Agenda → Mes tâches → Synchroniser avec la messagerie…* (identifiant et mot de passe de sa messagerie ; l'adresse de son agenda est proposée : `https://zimbra.etablissement.fr/dav/<identifiant>/`). Le mot de passe est gardé en mémoire pendant la session ; l'agent peut le faire **mémoriser, chiffré par sa clé de liste** (lisible de lui seul, jamais écrit au journal) ; il est **redemandé** dès que le serveur le refuse, par exemple après son changement. Sur le téléphone, l'agent ajoute à DAVx5 le compte de sa messagerie (adresse `https://zimbra.etablissement.fr/dav/`) et coche les listes « Tessera — tâches » et « Tessera — agenda » ; les tâches s'affichent dans une application de tâches compatible (jtx Board, Tasks.org, OpenTasks).

**Test** : *Tester la connexion* dans la fenêtre de réglage. « Serveur d'agenda injoignable » indique en général l'étape 1 (adresse non autorisée sur cette copie) ou l'étape 2 (en-têtes absents : la console du navigateur, touche F12, mentionne alors « CORS »).

## 3 quater. Fixer le dossier des données (facultatif, service informatique)

Pour une copie de Tessera installée sur le partage par le script de mise à jour (§ 3 bis), le service informatique peut **fixer le dossier des données** : cette copie n'ouvre plus que les données de l'établissement, sur tous les postes, dès la première ouverture.

```powershell
mettre-a-jour-tessera.cmd -Donnees '\\serveur\partage\Tessera\donnees'
```

Le script lit le coffre du dossier indiqué (`coffre.json`, qui doit déjà exister : initialiser le dossier d'abord, § 4) et inscrit dans la page de Tessera la date de création de ce coffre et le chemin. Ensuite :

- l'écran d'accueil affiche le chemin et propose seulement **« Ouvrir le dossier des données… »** et **« Ouvrir une autre copie de ces données… »** (dossier de secours, nouvel emplacement après un déplacement) ;
- un dossier contenant d'autres données, ou un dossier vide, est **refusé** ; plus de **mode démonstration** sur cette copie (le **mode formation**, proposé à la connexion, reste disponible) ; plus de **déblocage par un administrateur** dans Tessera ; le réglage « Choix du dossier sur les postes » de l'administration devient sans objet ;
- la **copie locale des données** (travail hors réseau) contient les mêmes données : elle reste ouverte ;
- le réglage est **repris à chaque mise à jour** (double-clic compris), noté dans `reference-empreintes\ADAPTATION-LOCALE.txt` et **contrôlé chaque jour** par `verifier-outil.ps1` ; `-SansDonnees` le retire ; une nouvelle initialisation des données (nouveau coffre) demande de relancer le script avec `-Donnees`.

**Limites** : le navigateur n'ouvre jamais un dossier à partir de son chemin (règle de sécurité de Chrome et d'Edge) : chaque agent désigne le dossier **une fois par poste**, Tessera s'en souvient ensuite (« Reprendre »). Le réglage ne vaut que pour cette copie de Tessera : une autre copie (par exemple la page publique) peut ouvrir d'autres dossiers ; la barrière reste les **droits Windows** sur les dossiers du partage. Même mécanisme que l'adresse de la messagerie (§ 3 ter) : `-Zimbra` et `-Donnees` se combinent.

**Travail hors réseau** (document 10) : la copie de l'outil sur le poste (`copie-locale-outil.ps1`) et sa mise en cache par le navigateur acceptent la page ainsi adaptée et la reprennent telle quelle (même dossier des données, même adresse de messagerie). `copie-locale-outil.ps1` n'accepte l'adaptation que si elle est celle notée par le script de mise à jour (`reference-empreintes`, à côté du dossier `app` de la source, lisible par le compte qui lance la copie ; autre emplacement : paramètre `-Reference`).

## 3 quinquies. Modules ajoutés par l'établissement (facultatif)

Fonction soumise à avis, **livrée désactivée** (*Validations*, responsable de la sécurité informatique et service informatique). L'administrateur ouvre *Administration → Modules installés → Approuver un module*, choisit les fichiers reçus, lit les permissions demandées et accorde celles qu'il accepte.

- **Module isolé** (recommandé, par défaut) : aucun fichier à déposer sur le serveur ; le code approuvé est gardé avec l'approbation. Bouton *Essayer dans un cadre isolé* avant d'approuver.
- **Module exécuté dans la page** : fichiers rangés dans `modules-etablissement\<identifiant>\<version>\`, à côté de `app` ; `mettre-a-jour-outil.ps1` les recopie, `verifier-outil.ps1` ne les signale pas comme fichiers en trop. Tessera doit être servi en HTTP ou HTTPS. Ces modules ne figurent pas dans la copie hors réseau.
- **Nouvelle version** : elle n'est utilisée qu'après approbation ; l'ancienne continue jusque-là.
- **Catalogue** : télécharger la liste des modules gratuits publiée par le projet, puis *Comparer au catalogue…* ; Tessera ne s'y connecte jamais.

## 3 sexies. Installer Tessera sur les postes (facultatif, 0.143.0)

Chaque poste garde sa propre copie de l'application et ouvre **toujours** cette copie, avec ou sans réseau. Sur le poste, double-cliquer sur `installer-ce-poste.cmd`, dans le dossier réseau de Tessera.

| | 1. Sans administrateur | 2. Avec un administrateur du poste |
| --- | --- | --- |
| **Emplacement** | `C:\Tessera`, sinon « Documents publics », sinon une copie par session Windows | `C:\Tessera\app` et `C:\Tessera\data` |
| **Application** | Reste modifiable par les agents. Tous ses fichiers sont recontrôlés à chaque session et réparés | **Lecture seule** pour les agents |
| **Mise à jour** | À l'ouverture de la session, puis chaque jour | Tâche Windows « TesseraSante - mise a jour du poste », sous le compte système : aucun compte à créer |
| **Démarrage et raccourci** | Communs si Windows le permet ; sinon chaque agent lance le fichier une fois | Communs |
| **À prévoir** | PowerShell autorisé pour les agents | L'**ordinateur** doit pouvoir lire le dossier réseau (compte `NOM-DU-POSTE$` ou « Ordinateurs du domaine ») ; vérifié à l'installation |

La seconde méthode est plus sûre. La première convient à un pilote : le contrôle répare une modification, il ne l'empêche pas entre deux passages.

- **Passer de la première à la seconde** : relancer l'installation et choisir 2. L'application est reprise du réseau, les données sont réunies sans rien effacer ; l'ancien dossier n'est supprimé que si chaque fichier est retrouvé à l'identique.
- **Copie des données sur le poste** : question posée à l'installation. Réservée aux postes désignés, aux conditions du document 10, § 2. Tenue à jour toutes les 15 minutes pendant la session.
- **Déploiement sans question** : `installer-poste.ps1 -Installer -Administrateur -SansQuestion`, avec au besoin `-CopieDonnees` et `-GroupeAgents DOMAINE\groupe`.
- **Retirer Tessera du poste** : choix 3. Les données restent en place, à supprimer à part.
- Les scripts posés dans `Program Files\Tessera Sante` ne se mettent pas à jour seuls : relancer l'installation quand une version le demande.
- **Essayer le poste** : `tester-ce-poste.cmd` (document 22, § 7), sur chaque type de poste, avant le pilote.

Ces scripts ont été essayés sur des machines Windows de GitHub, pas encore sur un poste d'établissement.

## 4. Initialiser le dossier (administrateur)

1. Sur l'écran *Initialiser le dossier* : nom affiché, identifiant (par exemple `prenom.nom`), mot de passe d'au moins 12 caractères. Ce premier compte est **cadre de santé et administrateur**.
2. Le **code de secours** s'affiche une seule fois : l'imprimer, le placer sous enveloppe scellée, datée et signée, et le remettre au coffre désigné (direction des soins, par exemple). Cocher la case de confirmation.
3. *Administration → Sauvegardes et exports* : télécharger la **copie du coffre sous scellé** et la ranger avec le code de secours.

Le coffre est **attesté** : l'administrateur le signe à chaque changement des comptes ou des droits, et chaque agent vérifie la signature à l'ouverture de sa session. Une modification du coffre faite hors de l'outil, ou une restauration d'une ancienne version, est signalée dans *Administration → Comptes et sécurité → Intégrité du coffre* (conduite à tenir : document 04).

## 5. Sécuriser l'accès d'administration

*Administration → Comptes et sécurité → Moyens de déblocage* (site servi en HTTPS uniquement) :

1. *Enregistrer une clé de sécurité* : brancher la première clé (YubiKey ou équivalent compatible), la nommer, la toucher quand le navigateur le demande.
2. Recommencer avec une seconde clé, à conserver avec le code de secours.
3. Tester : *Verrouiller*, puis *Déverrouiller avec une clé de sécurité*.
4. *Réglages généraux → Comptes → Règles de connexion* : règle des mots de passe (renforcée, d'après la recommandation de la CNIL, par défaut) ; si l'établissement le décide, rôles pour lesquels la **clé de sécurité est exigée en plus du mot de passe** (second facteur, désactivé par défaut ; une clé par agent concerné ; essai sur un poste type obligatoire) et code de la clé exigé.
5. Dossier créé avant la version 0.72.0 : *Signature des saisies → Exiger la signature des saisies* dès que tous les comptes actifs ont une clé de signature (chaque agent s'est connecté une fois).

## 6. Paramétrer (administrateur)

Onglet *Administration* : l'onglet général porte les éléments communs ; chaque module a son propre sous-onglet (*Agenda*, et pour Isocont les sous-onglets *Règles et pauses*, *Alertes*, *Cas particuliers*, *Registre et statistiques*, *Décompte du juge*, *Reprise des données*).

| Section | À renseigner |
| --- | --- |
| Établissement et services | Nom de l'établissement (en-tête des documents), services (code ; libellé). **Modules activés par service** : par défaut chaque module est ouvert dans tous les services ; décocher ceux qui ne servent pas (par exemple l'isolement et la contention dans un service qui n'y a pas recours). Désactiver un module dans un service conserve ses données en consultation. |
| Fiche patient | Pour chaque service : service de psychiatrie ou non (champs propres à la psychiatrie, comme le mode d'hospitalisation), libellés des médecins et des référents soignants. |
| Rôles et accès | Rôles fournis (IDE, AS, secrétaire, cadre de santé ; administrateur fixe) et rôles propres à l'établissement. Les accès sont **groupés par module** : un rôle sans aucun accès dans un module n'y entre pas et n'en reçoit pas la clé. Droits proposés par défaut : voir le guide utilisateur (06). |
| Comptes | Un compte par agent, avec ses rôles et ses **services affectés**. Pour toute une équipe : *Créer des comptes en lot…* (ci-dessous). Chaque compte reçoit un mot de passe provisoire tiré au hasard ; l'agent le remplace à sa première connexion. Comptes temporaires (intérimaires, stagiaires) : date de fin de validité. |
| Agenda | Désignation des patients dans l'agenda (initiales par défaut, IPP, nom complet, ou « patient ») ; modification des éléments d'un autre service (non par défaut) ; ce que les autres rôles peuvent ajuster sur les tâches du service ; modèles de check-lists et délai d'alerte de chaque point ; types d'alertes (liste de l'établissement, listes propres à certains services). |
| Identité des patients | *Patients → Identité des patients* : affichage selon le référentiel national d'identitovigilance (recommandé, à valider avec la cellule d'identitovigilance) ; mode de création des fiches (libre, IPP obligatoire, import du DPI seulement). |
| Conservation et traçabilité | *Patients → Conservation des données* et *Traçabilité des consultations* : durées à fixer avec le délégué à la protection des données ; fonctions soumises à avis, à activer dans *Validations* une fois leur avis rendu (ou sur accord hiérarchique pour le pilote). |
| Sécurité et clés | Règles de connexion ; courbe des nouvelles clés (P-256 par défaut, P-384 au choix, avec le responsable de la sécurité informatique) : à décider **avant** de créer les comptes, pour que les clés soient créées d'emblée sur la courbe retenue. |
| Disposition et affichage | **Barre par groupes** (activée par défaut, désactivable) : modules rangés par usage (Unité, Patient, Équipe, Logistique, Qualité) ; l'Administration s'appelle alors « Paramètres ». Disposition de la page « Aujourd'hui », par établissement et par service. |
| Prescriptions et surveillance (si activé) | Listes à importer par l'établissement (traitements d'après le livret de la pharmacie, dispositifs médicaux séparément, protocoles) ; listes de départ à relire pour les soins, surveillances et examens ; plan de soins (fenêtre de validation, retard, motifs, lecture des changements) ; pancarte (lignes, unité de la glycémie). |
| Transmissions, observations, suivi social (si activés) | Cibles, actions, heures des équipes ; natures d'observation et motifs de bon ; démarches. Créer le rôle « Assistant(e) de service social » et lui donner les accès du Suivi social. |
| Secours du DPI (si activé) | Pour chaque module clinique : ouvert « toujours » ou « seulement pendant un incident », par établissement et par service ; rôles qui activent, arrêtent et valident ; texte d'explication. |
| Isolement et contention | Lieux d'isolement par service et leur appellation, liste des psychiatres, organisation des envois au juge (magistrat du siège du tribunal judiciaire, anciennement juge des libertés et de la détention, JLD), postes de surveillance, pauses (levées temporaires), masques du décompte du juge, alertes de l'établissement, cas particuliers. Règles légales : valeurs conformes aux textes, à ne modifier qu'en cas d'évolution réglementaire. Détail des réglages : `docs/consignes-isocont.md`. |

### Reprendre un paramétrage préparé ailleurs

*Administration → Sauvegardes et exports → Réglages : export et import.* Le paramétrage peut être préparé dans un dossier d'essai (données fictives), puis exporté (fichier `.json`) et importé dans le dossier des données réelles. À l'import, l'outil montre les rubriques qui changent ; l'administrateur coche celles à reprendre (les règles légales sont décochées par prudence). L'import tient en une ligne du journal, annulable en une fois. Le fichier ne contient ni donnée de patient, ni compte, ni mot de passe.

### Créer les comptes d'une équipe en une fois

1. Préparer la liste dans un tableur, une ligne par agent, colonnes : **Nom affiché**, **Identifiant** (facultatif), **Rôles** (facultatif), **Services** (facultatif). Exemple (fictif) :

   | Nom | Identifiant | Rôles | Services |
   | --- | --- | --- | --- |
   | Marie DUPONT (fictif) | | IDE | U1 |
   | Paul MARTIN (fictif) | | AS | U1, U2 |
   | Jeanne PETIT (fictif) | | Secrétaire | tous |

2. *Administration → Comptes et sécurité → Créer des comptes en lot…* : coller les cellules copiées, ou choisir le fichier CSV. Choisir le rôle et les services par défaut.
3. Vérifier l'aperçu (identifiants proposés, lignes en erreur), puis *Créer les comptes*.
4. **Imprimer les fiches de remise** (identifiant et mot de passe provisoire) et les remettre en main propre. Ces mots de passe ne seront plus affichés.

### Préparer la formation

Le mode formation ne demande aucune installation : un jeu de données entièrement fictif est créé dans le sous-dossier `formation` du dossier de données, à la première connexion en mode formation. Tous les comptes y ont accès par défaut ; décocher *Accès au mode formation* dans la fiche d'un compte pour le retirer.

## 7. Reprendre les données existantes

Tessera démarre **sans aucune donnée**. Deux reprises sont possibles, dans cet ordre :

1. **Historique de l'isolement et de la contention**, à partir du **registre du service** : *Administration → Reprise des données → Importer un registre…* (document 07). L'import crée aussi les fiches patient correspondantes. Cas particulier : les établissements qui utilisaient le classeur Excel « Suivi_Isolement_Contention » disposent d'un import spécifique (*Importer un classeur V1.3…*), qui reprend en plus les cycles juge, l'information des tiers et la surveillance.
2. **Liste des patients présents**, exportée du dossier patient informatisé (DPI) : onglet *Patients → Importer la liste…* (document 11). Elle complète les fiches (séjour, unité, chambre) et crée celles des patients présents sans mesure.

Chaque import est un lot unique, annulable depuis le journal, et ne crée pas de doublon s'il est relancé. Le fichier importé est lu dans le navigateur, jamais copié sur le partage.

## 8. Recette avant production

- [ ] Deux postes connectés en même temps : une saisie sur l'un apparaît sur l'autre en moins de 10 secondes.
- [ ] Un compte IDE ne voit que ses services, et seulement les modules activés dans ces services et ouverts à son rôle.
- [ ] Un rôle sans accès à un module ne voit pas ce module (barre des modules en bas de l'écran).
- [ ] Fiche patient : création, correction, séjour ; import d'une liste de test (patients fictifs), puis annulation du lot.
- [ ] Isolement et contention : création d'une mesure de test, information du tiers, envoi au juge, décompte imprimé, fin de mesure ; échéances du juge vérifiées sur un cas connu (isolement débuté le 1er à 8 h 45 sans cumul antérieur : information avant le 3 à 8 h 45, saisine avant le 4, décision avant le 5).
- [ ] Agenda : élément répété, check-list, tâche du service cochée par un IDE, absence ; l'échéance du juge de la mesure de test apparaît dans l'onglet *Alertes* pour un rôle qui a l'accès aux envois au juge, et pas pour un rôle qui ne l'a pas.
- [ ] Retrait d'un accès à un rôle : l'agent concerné ne lit plus les saisies nouvelles du module à sa connexion suivante.
- [ ] Première connexion d'un agent : le mot de passe provisoire doit être remplacé.
- [ ] Mot de passe oublié : réinitialisation par l'administrateur.
- [ ] Déverrouillage par le code de secours, puis génération d'un nouveau code.
- [ ] *Intégrité du coffre* : « Coffre attesté » affiché.
- [ ] Annulation des saisies de test depuis le journal.
- [ ] Tessera installé sur un poste de chaque type (§ 3 sexies) ; `tester-ce-poste.cmd` sans échec, rapport gardé.
- [ ] Copie de secours, si elle existe : *Vérifier la copie de secours…* sans défaut (document 04).
- [ ] *Essais de Tessera* (*Administration → Réglages généraux → Options pour les développeurs*) sans échec.
- [ ] Procédure dégradée papier imprimée et rangée dans chaque unité.

## 9. Mise en production

**Page « Prêt pour le pilote »** (*Administration → Réglages généraux*, administrateur) : elle rassemble ce qui doit être fait avant les premiers vrais patients. Tessera vérifie lui-même certains points (avis enregistrés, intégrité, copies, coffre sous scellé, deux administrateurs, comptes activés, exercice de panne) ; les autres se notent avec une date, une référence et un nom, ou « sans objet » avec un motif. Un document peut être préparé pour la direction. **Rien n'est bloqué** : la décision reste à l'établissement.

1. Former les agents (30 minutes par module, guide utilisateur et guide pratique).
2. Démarrer par une unité pilote ; pour l'isolement et la contention, en parallèle de l'outil antérieur pendant quelques semaines, en comparant les échéances.
3. Faire le point avec le service informatique, le délégué à la protection des données (DPO, référent RGPD) et l'encadrement avant d'étendre à d'autres services ou d'ouvrir un autre module.
