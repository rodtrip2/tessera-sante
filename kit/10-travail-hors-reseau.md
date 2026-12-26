# Travail hors réseau sur des postes désignés

*Tessera Santé. Permettre à quelques postes désignés de continuer à travailler (mesures d'isolement et de contention, agenda, fiches) pendant une panne du réseau, puis de tout reprendre au retour. Pour le service informatique, l'administrateur fonctionnel et le délégué à la protection des données (DPO, référent RGPD).*

## 1. Principe

Pendant une panne du réseau, un poste perd à la fois l'outil (s'il est servi par l'intranet) et les données (sur le partage). Un poste désigné garde donc **les deux sur son disque** :

| Élément | Outil servi en HTTPS (intranet HTTPS ou page GitHub) | Outil ouvert sans HTTPS (depuis le partage ou un intranet en HTTP) |
| --- | --- | --- |
| **L'outil** | Mis en cache par le navigateur : *Administration → Sauvegardes et exports → Garder l'outil disponible hors réseau sur ce poste*. Chaque fichier est contrôlé par son empreinte SHA-256 avant d'être gardé ; mises à jour automatiques. | Copié sur le disque du poste par le service informatique : script `outils/copie-locale-outil.ps1` (ci-dessous). Le poste utilise **toujours** cette copie locale (raccourci du bureau), en temps normal comme en panne. |
| **Les données** | Copie locale des données : *Administration → Sauvegardes et exports → Créer une copie locale des données sur ce poste*. | Idem, en ouvrant l'outil depuis sa copie locale. |

La **copie locale des données** est un dossier de secours placé sur le disque du poste : chiffrée comme le dossier principal, tenue à jour par le poste à la connexion puis toutes les 10 minutes. Le dossier principal garde la liste des copies (nom du poste, date de la dernière copie), visible dans *Administration → Sauvegardes et exports*.

**Le plus simple** (0.143.0) : installer Tessera sur le poste avec `installer-ce-poste.cmd` (guide d'installation, § 3 sexies), qui place l'application et, si on le demande, la copie des données. Les méthodes du § 3 restent valables. Ce travail sans réseau ne dépend pas du module Secours du DPI.

## 2. Conditions à réunir avant la mise en place

- **Accord du délégué à la protection des données et du responsable de la sécurité informatique (RSSI)** : des données de santé, chiffrées, sont copiées sur le disque des postes désignés. À ajouter à l'analyse d'impact (document 05).
- **Liste nominative des postes désignés** (ex. un poste infirmier par unité), tenue à jour ; disque **chiffré par BitLocker** ; session Windows verrouillée en l'absence de l'agent.
- **Dossier local réservé** aux agents habilités (droits NTFS), par exemple `C:\TesseraSante-local`, exclu des sauvegardes du poste et de toute synchronisation vers un service extérieur (OneDrive personnel…).
- À la réforme ou au changement d'affectation d'un poste : *Retirer la copie locale* dans l'outil, suppression du dossier local, puis *Retirer de la liste* dans *Administration → Sauvegardes et exports*.

## 3. Mise en place

### 3.1 Outil servi en HTTPS

1. Sur le poste désigné, l'administrateur se connecte et ouvre *Administration → Sauvegardes et exports → Travail hors réseau sur ce poste*.
2. *Garder l'outil disponible hors réseau sur ce poste* : l'outil est mis en cache (une minute environ).
3. *Créer une copie locale des données sur ce poste…* : saisir le nom du poste (ex. `PC-UHP-IDE-1`), puis *Choisir le dossier…* et désigner le dossier local **vide** ; autoriser l'accès quand le navigateur le demande.
4. Intranet seulement : la page doit autoriser son script de mise en cache. Ajouter `worker-src 'self'` à l'en-tête de sécurité de l'intranet, et servir le fichier `sw.js` avec un en-tête propre qui l'autorise à relire les fichiers du site, par exemple sous IIS :

```
<location path="tessera/sw.js">
  <system.webServer><httpProtocol><customHeaders>
    <remove name="Content-Security-Policy" />
    <add name="Content-Security-Policy" value="default-src 'none'; script-src 'self'; connect-src 'self'" />
    <add name="Cache-Control" value="no-cache" />
  </customHeaders></httpProtocol></system.webServer>
</location>
```

   Cet en-tête ne vaut que pour ce script, qui ne lit que les fichiers du site lui-même ; la page garde `connect-src 'none'`. Avec la page GitHub, rien à faire.

### 3.2 Outil ouvert sans HTTPS

1. Le service informatique publie le dossier `app` de la version validée dans un dossier en lecture seule pour les agents (ex. `\\serveur\partage\TesseraSante-outil\app`), avec son fichier `EMPREINTES-SHA256.txt`.
2. Sur chaque poste désigné, le script `outils/copie-locale-outil.ps1` est lancé à l'ouverture de session (stratégie de groupe ou tâche planifiée) avec les chemins `-Source` et `-Local` (par défaut `C:\TesseraSante\app`). Il copie l'outil dans un dossier temporaire, **contrôle chaque fichier par son empreinte**, puis remplace la version locale ; au moindre écart, ou si la source est inaccessible, la version locale reste en place. Il crée le raccourci « Suivi isolement contention » sur le bureau, avec l'icône de l'outil. Journal : `%ProgramData%\TesseraSante\copie-locale-outil.log`. Une page adaptée par le script de mise à jour (adresse de la messagerie, dossier des données fixé : guide d'installation, § 3 ter et § 3 quater) est acceptée si son adaptation est celle notée dans `reference-empreintes\ADAPTATION-LOCALE.txt`, et la copie du poste la garde.
3. Le poste utilise ce raccourci en temps normal : le choix du dossier des données et la copie locale des données sont retenus par cette copie de l'outil (le navigateur sépare les réglages d'une page ouverte depuis le disque et ceux d'une page de l'intranet). Créer la copie locale des données comme en 3.1, étape 3, depuis cette copie de l'outil.
4. Les clés de sécurité (YubiKey) ne fonctionnent pas dans une page ouverte depuis le disque : connexion par mot de passe.
5. Le contrôle des empreintes protège contre une copie abîmée ou incomplète ; il ne protège pas contre une modification volontaire de la source (empreintes comprises) : le dossier source doit rester en lecture seule pour tous, sauf le service informatique.

### 3.3 Copie des données indépendante du navigateur (recommandée)

La copie faite par l'outil n'a lieu que lorsqu'un agent a l'outil ouvert sur le poste (à la connexion, puis toutes les 10 minutes). Après une nuit ou un week-end sans connexion, elle peut être en retard.

**Méthode simple (assistant de l'outil).** Sur le poste désigné : *Administration → Sauvegardes et exports → Tenir la copie locale à jour par robocopy…*. Indiquer le même dossier local que pour la copie de l'outil (ex. `C:\TesseraSante-local`). Choisir qui fait la copie :
- **les agents connectés à la machine** : aucun mot de passe ; la copie se fait à chaque ouverture de session Windows, puis à intervalle régulier, même si l'outil n'est pas ouvert ;
- **un compte de service** : la copie se fait même quand personne n'est connecté ;
- **ma session Windows seulement**, sans droits d'administrateur : pour un poste toujours ouvert sous la même session (compte du poste ou agent référent). Les commandes se collent dans un PowerShell ordinaire ; le script et son journal vont dans le profil de la session (`%LOCALAPPDATA%\TesseraSante`). La copie ne se fait que pendant cette session. Si le poste interdit les tâches planifiées aux utilisateurs, un message l'indique : la première copie est faite, l'installation en administrateur reste nécessaire.

Ouvrir ensuite PowerShell sur le poste, en administrateur (clic droit sur Démarrer → *Terminal (administrateur)*), sauf pour « ma session Windows seulement » : dans ce cas, un PowerShell ordinaire suffit. Coller les commandes préparées par l'outil (*Copier les commandes*), puis appuyer sur Entrée. Le message vert « Installation terminée » confirme la mise en place.

**Méthode détaillée.** Pour une copie tenue à jour dès que le poste est allumé, sans assistant, le service informatique ajoute sur le poste désigné la tâche planifiée du document 09, en mode « local » :

```
schtasks /Create /TN "TesseraSante - copie locale" /SC MINUTE /MO 15 /RU DOMAINE\svc-tessera-secours /RP * /RL LIMITED /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\TesseraSante\miroir-robocopy.ps1 -Type local -Principal \\serveur-donnees\partage\TesseraSante -Secours C:\TesseraSante-local"
```

- La tâche s'exécute même si personne n'est connecté (compte de service avec lecture et écriture sur le dossier principal et sur le dossier local).
- Elle reprend l'identifiant de la copie créée par l'outil : l'outil et la tâche tiennent à jour la même ligne du tableau des dossiers de secours (*Administration → Sauvegardes et exports*).
- Mêmes garanties que pour le dossier de secours du serveur : contrôles avant copie, aucune suppression, aucun fichier plus récent écrasé, exports exclus. Le retour des saisies faites hors réseau se fait toujours par l'outil (paragraphe 5).
- Garder aussi la copie locale créée dans l'outil (3.1, étape 3) : c'est elle qui propose *Travailler hors réseau* à l'écran d'accueil et qui reprend les saisies au retour.

**Avec `installer-ce-poste.cmd` ou le gardien** (document 22), cette copie est déjà tenue à jour pendant la session : ne pas ajouter une seconde tâche.

**Copie limitée à certains services** : document 09, § 3 ter. Sans réseau, un patient absent de la copie n'est pas consultable sur ce poste.

### 3.4 Avertissement sur le poste

Sur un poste désigné, un bandeau orange apparaît en haut de l'outil, pour tous les agents et sur tous les onglets, quand la copie locale n'a pas été mise à jour depuis plus d'une heure, quand sa mise à jour échoue, ou quand le navigateur a perdu l'accès au dossier local (après un redémarrage, selon les réglages d'Edge ou de Chrome). Le bouton *Mettre à jour maintenant* (ou *Autoriser l'accès et mettre à jour*) règle la situation en un clic. Pour que l'accès soit gardé, répondre « Autoriser à chaque visite » quand le navigateur le propose.

## 4. Pendant une panne du réseau

1. Sur le poste désigné, ouvrir l'outil comme d'habitude (il s'ouvre depuis le cache ou la copie locale). « Reprendre » le dossier habituel échoue : cliquer sur **Travailler hors réseau (copie locale de ce poste)**.
2. Se connecter (mêmes comptes, mêmes mots de passe). Un bandeau rouge « Hors réseau » est affiché. Saisir normalement, aux heures réelles.
3. Les saisies faites ailleurs dans les 10 minutes qui ont précédé la panne peuvent manquer sur ce poste ; les autres postes, sans copie locale, appliquent la procédure dégradée sur papier (document 04).

## 5. Au retour du réseau

1. Sur le poste désigné : *Verrouiller*, *Changer de dossier*, puis **Reprendre** le dossier habituel.
2. Dès la connexion, le poste synchronise sa copie locale : les saisies faites hors réseau sont reprises dans le dossier principal, sans rien écraser. Si plusieurs postes ont travaillé hors réseau, toutes leurs saisies sont réunies ; deux saisies concurrentes sur une même mesure sont signalées dans le *Journal* (saisies en conflit), comme d'habitude.
3. Ressaisir dans l'outil ce qui a été tracé sur papier par les autres postes.
4. L'administrateur vérifie dans *Administration → Sauvegardes et exports* la date de la dernière copie de chaque poste.

## 5 bis. Panne du dossier patient informatisé : le mode secours

Module **Secours du DPI**, fonction soumise à avis, **livrée désactivée**. Il sert quand le DPI est arrêté et que Tessera fonctionne encore (avec le réseau, ou sur un poste désigné avec sa copie locale).

1. **Activer** : *Plus ▾ → Mode secours…* (IDE, cadre ou administrateur par défaut). Lire la page, indiquer le motif et l'heure de début. « Secours du DPI » s'affiche en rouge en tête de la barre, et les modules prévus s'ouvrent.
2. **Imprimer le plan de soins sur 24 heures**, pour un patient ou tout le service, avec des lignes vierges : il sert si Tessera ou le réseau s'arrêtent aussi. Les allergies ne sont pas dans Tessera : les recopier du dossier. Ranger puis détruire ces feuilles, qui sont nominatives.
3. **Saisir** prescriptions, administrations, mesures et transmissions aux heures réelles.
4. **Arrêter le mode secours** au retour du DPI. L'onglet *Reprise dans le DPI* liste, patient par patient, ce qui a été saisi : marquer « Ressaisi » ou « Rien à ressaisir » avec un motif. Les prescriptions médicales sont marquées par un médecin.
5. **Valider la fin de la reprise** (cadre ou administrateur), quand tout est traité. Une saisie qui arrive ensuite d'un autre poste rouvre la reprise.
6. **Faire le bilan** : proposé quand un exercice est clos, possible aussi après une vraie panne. Tessera calcule la durée et le nombre de saisies reprises ; il reste à cocher les difficultés et à noter les suites.

**Exercices de panne** : activer le mode secours avec le motif « Exercice ». Le cadre et l'administrateur sont rappelés dans *Aujourd'hui* 180 jours après le dernier (réglable, ou jamais). Une vraie panne ne remplace pas un exercice.

**Compte provisoire** pour un médecin ou un agent sans compte : document 04. **Sauvegarde du DPI lisible dans Tessera** : document 22, § 6.

**Limite** : l'import de la sauvegarde du DPI dans les modules de Tessera reste à construire.

## 5 ter. Travailler à plusieurs postes sans réseau

Réglage du module Secours du DPI, **désactivé par défaut**, par établissement ou par service (*Administration → Secours du DPI → Travail à plusieurs postes sans réseau*). Sans lui, chaque poste travaille seul et les saisies se réunissent au retour du réseau.

### Avant la panne

1. **Déclarer chaque poste**, sur place : *Secours du DPI → Postes du service → Déclarer ce poste…* (infirmier ou cadre). Tessera ne détecte pas les postes.
2. **Répartir les chambres** entre les postes (cadre). C'est une proposition : elle ne déplace jamais un patient déjà attribué.
3. **Préparer l'échange**, au choix :
   - **dossier relais** : dossier partagé sur l'un des postes, accessible aux autres si le réseau local tient ; à relier une fois par poste ;
   - **clé navette** : clé USB réservée à cet usage, vide au départ.

### Pendant la panne : un patient, un poste

- Un patient n'est suivi **que sur un poste** pour ses traitements (réglable : tout, traitements, aucune règle). Attribuer les patients **dès le début**.
- **Passer un patient à un autre poste** : il est bloqué ici tout de suite, et suivi là-bas après l'échange.
- **Reprendre un patient** dont le poste ne répond plus : *Reprendre sur ce poste…*, avec un motif et la vérification de ce qui a déjà été donné, auprès de l'équipe ou sur la feuille papier. Tessera affiche les dernières prises connues, pas forcément les dernières prises faites.
- Patient admis pendant la panne : à attribuer.

### Échanger les saisies

- **Dossier relais** : chaque minute, si Tessera est ouvert.
- **Clé navette** : *Échanger avec la clé…*, puis de même sur l'autre poste, puis **revenir au premier**. Chacun a alors tout reçu.
- Avec le gardien (document 22), ces échanges se font seuls ; Tessera doit rester ouvert sur chaque poste.
- Une alerte signale un poste sans nouvelles depuis 30 minutes (réglable).

L'échange ne contient que des saisies chiffrées des 62 derniers jours et le nom des postes ; jamais le coffre, les clés ni les pièces jointes. **Un support qui contient autre chose est refusé en entier.** Ne rien ranger d'autre sur la clé navette.

### Ajouter un poste pendant l'incident

1. Le service informatique confirme que l'ordinateur est **sain**.
2. Sur un poste qui fonctionne : *Préparer un nouveau poste…*, nommer le poste, choisir une clé vide, **différente de la clé navette**.
3. Copier le contenu sur le disque du nouveau poste et l'ouvrir. Ensuite **effacer la clé ou la garder sous clé** : elle contient toutes les données, chiffrées, et le coffre.
4. Faire un échange sur chaque poste **avant** d'attribuer des patients au nouveau. Ne jamais recopier à la main le dossier d'un poste vers un autre.

### Limites à connaître

- La règle « un patient, un poste » est appliquée par l'écran du plan de soins ; deux infirmiers qui attribuent en même temps, sur deux postes séparés, un patient encore sans poste ne se voient pas avant l'échange. La dernière attribution l'emporte et le patient est signalé jusqu'à vérification.
- Une prise validée deux fois est gardée deux fois et signalée ; Tessera ne tranche pas.
- Une pièce jointe ajoutée sans réseau n'arrive aux autres postes qu'au retour du réseau.
- Un poste retiré : ses patients sont à attribuer de nouveau ; ce qui y est saisi ensuite est mis à l'écart jusqu'à sa relecture par un IDE ou le cadre (accepter ou écarter, avec un motif). Tant qu'une administration d'un patient est à relire, ses traitements ne se valident pas. Un poste retiré ne se remet pas lui-même en service.
- **Tous les postes doivent avoir la même version** (0.147.0 au moins).

## 6. Vérifications

- **Chaque mois** : journal de la tâche planifiée de chaque poste désigné (`%ProgramData%\TesseraSante\miroir-robocopy.log`) ; liste des copies locales et date de leur dernière mise à jour (*Administration → Sauvegardes et exports*) ; postes désignés toujours en service.
- **Postes du service** : liste à jour, un échange d'essai par dossier relais ou clé navette.
- **Chaque année**, avec le test des procédures de secours : sur un poste désigné, débrancher le réseau, ouvrir l'outil, *Travailler hors réseau*, se connecter, vérifier les dernières saisies, puis rebrancher et *Reprendre*. Ne rien saisir pendant le test, ou utiliser le mode formation.
