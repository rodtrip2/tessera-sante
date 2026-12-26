# Fiche pour le responsable de la sécurité informatique — Tessera Santé

*Destinataire : responsable de la sécurité informatique (RSSI) de l'établissement. Objet : décrire le modèle de sécurité de Tessera Santé, le comparer aux fichiers Word et Excel rangés aujourd'hui sur les partages, rendre compte de l'audit du 15 novembre 2026 et lister les points à arbitrer. Détail technique complet : fiche technique (`docs/fiche-technique.md`). Version du 26 décembre 2026 (Tessera 0.165.0).*

| En bref | |
| --- | --- |
| **Architecture** | Application statique (HTML, CSS, JavaScript, sans dépendance ni étape de construction), servie par un serveur web ; données dans un dossier d'un partage SMB, lues et écrites par le navigateur (File System Access API, Edge ou Chrome). Aucun serveur applicatif, aucune base de données. |
| **Chiffrement** | AES-GCM 256 sur le poste ; une clé par module et par clé de cloisonnement, remise par ECDH P-256 aux seuls agents qui y ont droit ; coffre des clés signé (ECDSA P-256) par l'administrateur et vérifié par chaque poste. **Chiffrement post-quantique hybride** (ECDH + ML-KEM-1024) prêt, livré désactivé, soumis à votre avis (§ 4 bis). |
| **Réseau** | Aucune connexion sortante : politique de sécurité du contenu `default-src 'none'` et `connect-src 'none'` ; aucun script ni service extérieur (le seul composant tiers, ML-KEM, est copié dans l'application et contrôlé par son empreinte). |
| **Audit** | Audit complet de la version 0.70.1 le 15 novembre 2026 ; les constats bloquants avant toute donnée réelle sont corrigés (versions 0.71 à 0.77). |
| **Ce qui vous est demandé** | Avis sur le modèle de menace, la politique de connexion (second facteur), la chaîne de publication, le chiffrement post-quantique (§ 4 bis) et les points du § 6. |

## 1. Ce que vous cherchez, ce que vous gardez sous votre contrôle

Vous cherchez à savoir ce qu'un attaquant peut obtenir, avec quels moyens, et ce que l'établissement garde en main. Avec Tessera :

- **la surface est réduite** : pas de serveur applicatif à maintenir ni à exposer, pas de port ouvert, pas de compte de service, pas de base de données ; la page ne peut rien envoyer sur le réseau ;
- **les données ne quittent pas l'infrastructure** : le partage, ses droits NTFS et ses sauvegardes restent les vôtres ; seules exceptions : la synchronisation avec l'agenda de la messagerie si vous l'activez, et, pendant le pilote sur GitHub Pages, les données de connexion (adresse IP du poste, heure, navigateur) vues par GitHub au chargement du code ;
- **la version publiée est vérifiable** : code public, non minifié, empreintes SHA-256 de chaque fichier publiées avec chaque version ; en production, l'établissement sert une version qu'il a vérifiée et figée ;
- **les décisions de sécurité sont des réglages attestés** : règle des mots de passe, rôles soumis au second facteur, exigence de signature des saisies sont inscrits dans l'état signé du coffre.

## 2. Ce qui change par rapport aux fichiers Word et Excel sur le partage

| Risque | Fichiers Word et Excel sur un partage | Tessera Santé |
| --- | --- | --- |
| **Copie ou vol du dossier, sauvegarde exfiltrée** | Fichiers lisibles en clair | Fichiers chiffrés (AES-GCM, données associées liées au nom du fichier) ; inexploitables sans moyen de déverrouillage |
| **Administrateur du serveur, compte technique, agent d'un autre service ayant des droits trop larges** | Lecture de tout le dossier | Lecture impossible sans la clé du module, remise personnellement à chaque agent habilité |
| **Rançongiciel, suppression** | Fichier chiffré ou effacé : perte du fichier entier | Une saisie = un fichier, jamais modifié ; suppression détectée (chaînage, repères) ; restauration fichier par fichier ; sauvegardes chiffrées de fait |
| **Falsification** | Modification invisible d'une cellule | Chiffrement authentifié ; **chaque saisie signée** par la clé de son auteur ; saisie altérée, au nom d'un autre ou hors des droits de son auteur à sa date : écartée sur tous les postes et signalée |
| **Macros** | Classeurs avec macros, exécutées sur le poste | Aucun code exécuté depuis les données ; interface construite sans interprétation HTML (jamais `innerHTML`) ; formules neutralisées dans les CSV exportés |
| **Départ d'un agent** | Accès tant que les droits du dossier ne sont pas revus | Retrait du rôle : nouvelle génération de clé ; l'agent retiré ne lit plus les saisies suivantes |
| **Authentification** | Session Windows, parfois mot de passe Office partagé | Compte personnel, mot de passe conforme à la recommandation de la CNIL ; second facteur par clé FIDO2 exigible par rôle |
| **Traçabilité** | « Dernière modification par » | Journal en ajout seul, nominatif, signé, chaîné ; contrôle d'intégrité à la connexion puis toutes les 15 minutes |

## 3. La traçabilité informatisée des tâches, un atout de sécurité

La traçabilité des tâches du service (échéances légales, check-lists, alertes, contrôles) sert d'abord la qualité des soins : ce qui doit être fait est visible, ce qui a été fait est daté et signé. Elle sert aussi la sécurité : chaque action est imputable, une anomalie se repère (saisie écartée, écart d'horloge, trou dans le chaînage, coffre modifié hors de l'outil) et l'administrateur dispose d'un historique fiable pour reconstituer un incident.

## 4. Corrections issues de l'audit du 15 novembre 2026

| Constat | Correction | Version |
| --- | --- | --- |
| Un réglage forgé dans le journal du socle (clé de plateforme détenue par tous) pouvait entraîner la remise d'une clé | Remise d'une clé nouvelle confirmée par l'administrateur (refus possible, cadre prévenu) ; **signature de chaque saisie** (ECDSA P-256, clé tirée de la clé personnelle par HKDF, attestée) ; **droits de l'auteur contrôlés à la lecture**, d'après ses rôles et les réglages à la date de la saisie | 0.71 à 0.74 |
| Publication sans garde-fou | Tests et empreintes bloquants ; signature vérifiée exigée pour les versions stable et bêta ; approbation du porteur ; actions épinglées par empreinte ; droits du jeton par tâche ; branches publiées protégées (suppression, réécriture, signature) ; étiquettes de version réservées | 0.74 |
| Mot de passe seul | Règle de la CNIL appliquée d'office ; second facteur (seconde enveloppe fermée par le secret PRF de la clé autour de l'emballage par mot de passe : sans la clé, aucun essai de mot de passe possible sur une copie du coffre) ; code de la clé exigible | 0.75 |
| Exports en clair conservés sans limite | Purge après 31 jours par défaut ; avertissement | 0.77 |
| Horloge du poste | Écart avec le serveur du partage (date d'écriture du fichier) signalé au-delà de 5 minutes et tracé | 0.77 |
| Injection de formule dans les CSV | Cellules commençant par =, +, - ou @ neutralisées | 0.77 |
| Mots de passe provisoires dans l'export des comptes | Retirés de l'export | 0.77 |
| Robustesse du journal et des imports | Identifiants réservés (« __proto__ »…) écartés ; décompression des classeurs plafonnée | 0.77 |

## 4 bis. Intelligence artificielle et menace quantique (12 et 13 décembre 2026, versions 0.97 à 0.100)

L'Agence nationale de la sécurité des systèmes d'information (ANSSI) a publié le 4 décembre 2026 un avis sur les avancées de l'intelligence artificielle en cryptanalyse : pas d'effet pratique immédiat (AES et courbes elliptiques non concernés), mais la migration post-quantique doit se poursuivre (hybridation, systèmes sensibles d'ici fin 2030) avec des mécanismes faciles à changer. Les recommandations de la NSA (CNSA 2.0) ne s'imposent qu'aux systèmes de sécurité nationale américains ; Tessera n'y est pas conforme (courbe P-256, SHA-256) et retient la référence de l'ANSSI. Inventaire complet et plan de migration : `docs/cryptographie.md`.

| Ce qui a été fait | Ce que cela apporte | Version |
| --- | --- | --- |
| Identifiant d'algorithme dans chaque enveloppe et chaque emballage ; algorithme inconnu refusé | Changer d'algorithme sans rechiffrer l'existant ni risquer un retour silencieux à un algorithme plus faible | 0.97 |
| Inventaire cryptographique, `SECURITY.md` (signalement privé des failles) | Base de l'homologation ; canal pour les chercheurs | 0.97 |
| Analyse automatique du code par CodeQL (chaque demande de fusion, chaque semaine) | Défauts trouvés avant ceux qui les chercheraient avec des outils automatisés | 0.97 |
| **Chiffrement post-quantique hybride** (fonction `chiffrement-post-quantique`, **livrée désactivée**) : paire ML-KEM-1024 attestée pour chaque nouvelle clé personnelle et chaque clé de destinataire ; clés des modules, messages, documents et coordonnées remis en enveloppes ECDH + ML-KEM | Une copie du partage gardée pour être ouverte par un futur ordinateur quantique (« récolter maintenant, déchiffrer plus tard ») ne livre pas les clés : il faut casser ECDH **et** ML-KEM | 0.98 à 0.100 |

**Votre avis est demandé sur** :
- l'**exception au principe « aucune bibliothèque externe »** : ML-KEM-1024 vient de `@noble/post-quantum` 0.7.1 (licence MIT), réduite à ce seul algorithme, copiée dans l'application, version figée, reproductible à l'identique (`scripts/bibliotheque-pq.sh`) et contrôlée par son empreinte SHA-384 à chaque test (avec l'absence d'appel réseau et d'évaluation de code). Elle n'a pas été auditée de façon indépendante (relue par son auteur) et ne garantit pas un temps de calcul constant : d'où son emploi **toujours en hybride** (une faiblesse ne fait pas tomber ECDH) et un risque de fuite par le temps faible (calculs sur le poste, sans serveur à interroger) ; elle sera remplacée par l'interface du navigateur dès que celle-ci proposera ML-KEM ;
- l'**activation** : à l'activation, chaque clé personnelle créée ensuite est équipée ; pour la meilleure protection, faire ensuite « Tout renouveler » (les clés remises avant en enveloppes classiques ont pu être copiées) ; coffre plus volumineux (environ 2,1 ko par enveloppe hybride) ;
- ce qui reste **classique** : signatures des saisies et attestation du coffre (ECDSA ; signatures hybrides mises de côté par le porteur, une signature ne pouvant être falsifiée qu'une fois l'ordinateur quantique disponible) ; mot de passe (PBKDF2, en attendant Argon2id dans les navigateurs).

**Courbe des nouvelles clés** (0.107.0 et 0.108.0, lot PQ-3) : réglage de l'administrateur (Réglages généraux, Sécurité et clés), **P-256 par défaut** ou P-384 avec signatures ECDSA SHA-384. Une clé passe en P-384 à sa recréation (mot de passe, nouveau compte, code de secours) ; « Tout renouveler » migre tout, clé de signature du coffre comprise. Rien n'est rechiffré ; HKDF et HMAC restent en SHA-256 ; deux clés de courbes différentes sont refusées. Gain face aux ordinateurs classiques seulement (le quantique relève du chiffrement hybride ci-dessus). Coût mesuré au test de charge du 14 décembre 2026 : vérifier une signature P-384 demande 6 à 7 fois plus de calcul ; à 10 services sur 2 ans, la connexion d'un poste passerait d'environ 1 à 5 minutes de calcul si toutes les saisies étaient en P-384. **P-256 reste le réglage recommandé** ; garder sur le poste la liste des saisies déjà vérifiées réduirait ce coût, c'est un choix à vous soumettre.

Le porteur a aussi mis de côté le **second facteur obligatoire** sur les modules patients, en attendant les évolutions du système d'information des établissements (certains ne l'ont pas encore mis en place) ; il reste exigible par rôle (§ 6).

## 4 ter. Mécanismes ajoutés le 13 décembre 2026 (versions 0.101 à 0.108)

| Mécanisme | Ce qu'il apporte | Version |
| --- | --- | --- |
| **Traçabilité des consultations** (fonction `tracabilite-consultations`, **livrée désactivée**) | Qui a ouvert quel dossier, quand, depuis quel écran. Traces hors du journal, un fichier par lot, clé propre à chaque lot emballée pour les clés de lecture de l'établissement et de chaque service (hybride si le post-quantique est activé), lot signé, numérotation par agent (lot supprimé signalé) | 0.101 |
| **Effacement des données échues** (fonction `effacement-donnees`, **livrée désactivée**) | Durées de conservation appliquées : contrôle d'intégrité préalable, archive chiffrée, fichiers supprimés avec leur empreinte SHA-256 déclarée au journal, prise d'acte d'intégrité (aucune fausse alerte), marque respectée par le dossier de secours, la réparation et la sauvegarde | 0.103 à 0.106 |
| **Trusted Types** (`require-trusted-types-for 'script'`) | Aucune adresse de script ni HTML produit hors de la règle unique de l'application (`confiance.js`) : défense en profondeur contre l'injection | 0.104 |
| **Identifiants masqués** | Le coffre ne montre plus la liste des identifiants (empreinte SHA-256 salée par coffre) | 0.104 |
| **Essais limités sur chaque poste** | 5 essais libres, puis attente de 30 secondes doublée à chaque échec, 15 minutes au plus | 0.104 |
| **Courbe P-384** | § 4 bis | 0.107, 0.108 |
| **Marques d'effacement authentifiées** | Défaut trouvé par les tests d'attaque du 14 décembre 2026 et corrigé : un agent qui pouvait écrire sur le partage y glissait une fausse marque d'effacement, et le dossier de secours supprimait alors les saisies désignées des deux côtés. Désormais une marque n'est suivie que si l'effacement est pris en acte au journal par un administrateur, ou si elle est signée par un administrateur attesté ; une marque refusée est ignorée et tracée | 0.109 |
| **Plusieurs clés de sécurité par agent** | Jusqu'à 5 clés associées au mot de passe (clé de rechange), chacune avec sa copie de l'enveloppe ; ajout soumis à une clé déjà associée et au mot de passe actuel ; retrait d'une clé perdue avec renouvellement de la clé personnelle (la clé perdue n'ouvre plus rien, même avec l'historique du coffre) | 0.110 |
| **Test de charge** | Refait sur GitHub : coût de P-384 (§ 4 bis) et place des traces des consultations (+ 43 Mo et 11 000 fichiers par service et par an, sans effet sur les temps de réponse) | 0.111 |

## 4 quater. Mécanismes ajoutés du 15 au 23 décembre 2026 (versions 0.112.2 à 0.141.0)

| Mécanisme | Ce qu'il apporte, ce qu'il change | Version |
| --- | --- | --- |
| **Modules ajoutés par l'établissement** (fonction `modules-etablissement`, **livrée désactivée**) | L'administrateur approuve un code précis (empreintes SHA-256) et des permissions, après lecture d'une fiche sans exécuter le code ; un fichier modifié n'est pas chargé | 0.115, 0.120 |
| **Cadre isolé** (par défaut pour tout module hors du dépôt) | Le module s'exécute dans une page séparée, d'origine distincte, sans connexion possible ni accès aux clés, au coffre, au journal des autres modules ou au stockage du poste ; messages contrôlés et bornés ; tentative de connexion ou de sortie : incident au journal, module suspendu pour tous | 0.121, 0.122 |
| **Clé par service** d'un module | Déclarée par le module, créée et remise par le socle ; le module ne voit jamais une clé | 0.123 |
| **Catalogue des modules gratuits** | Aucune connexion : l'administrateur compare les empreintes avec une liste téléchargée ; la signature des éditeurs n'est pas vérifiée | 0.129 |
| **Saisies vérifiées gardées sur le poste** (fonction `memoire-poste`, **livrée désactivée**) | Connexion plus rapide ; copie locale chiffrée par une clé tirée de la clé personnelle de l'agent, reprise seulement si la clé de signature de l'auteur est toujours valide | 0.119 |
| **Chargement en deux temps, outil servi d'abord depuis le poste** | Les fichiers restent contrôlés (liste fermée, empreintes, Trusted Types) ; sur un poste hors réseau, une nouvelle version n'est utilisée qu'à l'ouverture suivante | 0.116, 0.117 |
| **Modules cliniques et secours du DPI** (cinq fonctions, **livrées désactivées**) | Une clé par module ; droit contrôlé à l'écriture et à la lecture selon le contenu de la saisie ; pas d'annulation depuis le journal | 0.132 à 0.141 |
| **Motif du bris de glace** choisi dans une liste, précisions obligatoires pour « Autre » | Relecture mensuelle plus facile | 0.141 |

## 4 quinquies. Postes, copies et pannes (24 et 25 décembre 2026, versions 0.142.0 à 0.157.1)

**À savoir d'abord** : les scripts Windows sont essayés sur des machines GitHub (Windows PowerShell 5.1), **jamais encore sur un poste d'établissement**, et ne sont **pas signés**. Rien ne s'installe sans un geste volontaire sur le poste ou un réglage de l'administrateur.

| Mécanisme | Ce qu'il apporte, ce qu'il change | Version |
| --- | --- | --- |
| **Installation du dossier réseau et des postes** (`installer-tessera.cmd`, `installer-ce-poste.cmd`) | Fichiers contrôlés par empreinte. Sans administrateur : `app` modifiable par les agents, recontrôlé et réparé à chaque session. Avec administrateur : `app` en lecture seule, tâche sous le compte système, scripts dans `Program Files` jamais mis à jour depuis le réseau | 0.142, 0.143 |
| **Travail à plusieurs postes sans réseau** (désactivé par défaut) | Saisies chiffrées portées par dossier relais ou clé USB. Ajout seul, rien d'exécuté ni remplacé ; chaque saisie doit s'ouvrir sous son nom et à son jour ; un élément inattendu fait refuser tout le support. Jamais le coffre ni les clés. En clair : noms des postes et heures | 0.144 |
| **Nouveau poste pendant un incident** (permis si le travail à plusieurs postes est activé, désactivable) | Un infirmier peut copier sur une clé vide **toutes les données chiffrées et le coffre** ; confirmation que le poste est sain, action tracée | 0.145 |
| **Copie limitée à des services** | Moins de données par poste ; liste des saisies laissées de côté et codes des services en clair | 0.146, 0.148 |
| **Comptes provisoires** (fonction `comptes-provisoires`, **livrée désactivée**) | Exception à la confirmation de l'administrateur : le poste du cadre remet les clés d'une fonction, parmi celles qu'il détient. Fichier signé par le cadre, mot de passe de 80 bits, coffre inchangé, jamais cadre ni administrateur | 0.147 |
| **Copie robocopy : saisie changée jamais recopiée** | Un rançongiciel ne remplace plus la bonne copie ; suspension au-delà de 20 saisies changées | 0.149 |
| **Restauration depuis le secours, vérification de la copie** | Chaque fichier contrôlé avec sa clé ; ancienne version mise de côté ; action tracée avec sa cause | 0.150, 0.155 |
| **Gardien des postes** (désactivé par défaut) | Programme PowerShell dans la session, **sans aucune clé** ni droit d'administrateur : copies, contrôle d'intégrité, alertes (document 22) | 0.151, 0.152 |
| **Copie complète sur deux clés USB** (fonction `copie-cle-usb`, **livrée désactivée**) | Données chiffrées et coffre sur support amovible ; BitLocker non exigé par défaut, à exiger d'une case | 0.153, 0.154 |
| **Copie chiffrée de la sauvegarde du DPI** (fonction `copie-sauvegarde-dpi`, **livrée désactivée**) | Le poste n'a qu'une clé publique ; ECDH P-256, AES-256-CBC et HMAC-SHA-256 par bloc (AES-GCM absent de PowerShell 5.1) ; ouverture tracée ; **pas encore post-quantique** | 0.154 |
| **Essais de Tessera et du poste** | Rapport sans nom de personne, de poste ni de serveur, jamais envoyé | 0.156 |

**Défaut corrigé en 0.156.0** : à la fermeture d'un compte dont l'agent avait changé son mot de passe, ses clés de signature suivantes n'étaient pas gardées ; ses saisies récentes étaient alors écartées, avec une alerte d'intégrité. Fichiers non perdus. La correction ne retrouve pas les clés d'un compte fermé avant cette version.

## 4 sexies. Historique des connexions, modules de psychiatrie, revue du 26 décembre 2026 (versions 0.158.0 à 0.165.0)

| Mécanisme | Ce qu'il apporte, ce qu'il change | Version |
| --- | --- | --- |
| **Saisies d'un poste retiré** | Chaque saisie faite sur la copie d'un poste porte ce poste (champ signé). Après son retrait, ses saisies sont exclues des calculs jusqu'à leur relecture par un IDE ou le cadre | 0.158 |
| **Historique des connexions** (fonction `historique-connexions`, **livrée désactivée**) | Dossier `connexions\AAAA\MM\`, chiffré, signé, numéroté (fichier manquant signalé) ; hors du journal pour être purgé. Échecs de connexion non inscrits : aucune clé n'est alors ouverte pour écrire | 0.158 |
| **Analyse de la sauvegarde du DPI** (`analyse-dpi.html`) | Page à part, sans aucune connexion ; rapport masqué, liste fermée de mots lisibles | 0.159 |
| **Information médicale**, **Documents légaux** (fonctions **livrées désactivées**) | Une clé par module. Fichiers pour l'information médicale et PDF légaux enregistrés **en clair sur le poste** | 0.160 à 0.164 |

**Défauts trouvés et corrigés par la revue du 26 décembre 2026** (chacun reproduit par un essai avant sa correction) :

| Défaut | Conséquence possible | Correction |
| --- | --- | --- |
| Une déclaration d'effacement écrite par un agent sans droit d'administrateur était prise en compte pour ignorer des saisies manquantes | Une suppression de fichiers pouvait ne pas être signalée | Seule la signature d'un administrateur compte |
| Copie complète faite pendant une coupure du réseau | Une copie incomplète pouvait être présentée comme complète | Toute erreur de lecture arrête la copie ; elle est comparée aux saisies connues |
| Identifiants réservés du langage refusés au premier niveau seulement | Une saisie construite à la main pouvait gêner les calculs d'un poste | Contrôle à toute profondeur, y compris dans un lot |
| Agenda de la messagerie rendu vide par le serveur | Tâches et rendez-vous personnels supprimés aussi dans Tessera | Liste vide jugée anormale : rien n'est supprimé, tout est renvoyé |

## 5. Limites assumées

- **Cloisonnement entre services d'un même module** par l'interface (choix du porteur) ; la séparation entre modules est cryptographique.
- **Hors du contrôle des droits à la lecture** : permissions qui dépendent de l'état du module, données ajoutées, contrôles fins (service visé, règles métier) ; ces saisies restent signées et nominatives.
- **Bris de glace, limite « patients présents », lecture tracée d'un message chiffré** : garantis par l'application et la traçabilité, pas par la cryptographie.
- **Textes réservés** (« réservée au pôle », « réservé au service social ») : masqués par l'application, sans clé distincte.
- **Mode secours** : l'état « seulement pendant un incident » règle l'affichage ; les droits et les clés ne changent pas, un agent habilité détient déjà la clé du module.
- **Module de l'établissement exécuté dans la page** (si l'administrateur renonce au cadre isolé) : l'approbation fixe son code, elle ne remplace pas sa relecture ; Tessera ne peut pas savoir si le navigateur place le cadre isolé dans un processus séparé.
- **Métadonnées en clair** : auteur et dates des entretiens chiffrés, liste des détenteurs des clés maîtresses, participants des tâches et rendez-vous partagés.
- **Dossier des données fixé** (`-Donnees`) : seule la copie installée par le script est concernée ; le navigateur n'ouvrant pas un chemin de lui-même, chaque agent désigne le dossier une fois par poste ; les droits Windows du partage restent la barrière.
- **Essais de mot de passe** : limités sur chaque poste depuis 0.104.0, mais contournables (autre poste, navigateur vidé) ; face à une copie du coffre, PBKDF2-SHA-256 600 000 itérations, règle renforcée et second facteur y répondent.
- **Traçabilité des consultations** : garantie par l'application ; une lecture directe des fichiers par un détenteur de clé ne laisse pas de trace ; traces en attente (20 secondes au plus) perdues si le navigateur est fermé brutalement.
- **Effacement** : les sauvegardes, le miroir robocopy et l'historique du coffre gardent leurs copies jusqu'à leur propre rotation.
- **Réglages communs du gardien** : qui peut écrire dans le dossier `gardien` choisit la destination des copies et la clé de la sauvegarde du DPI. Ce dossier doit être en lecture seule pour les agents.
- **Copie de la sauvegarde du DPI** : une clé publique ne prouve pas l'origine d'un fichier. Un document que Tessera ne sait pas afficher est téléchargé en clair sur le poste.
- **Clés USB** : le numéro d'une clé s'imite, il écarte une erreur et non une attaque ; une clé branchée pendant une attaque peut être atteinte.
- **Liste de tri des copies** : qui écrit sur le partage peut priver une copie de saisies, jamais les supprimer du dossier principal.
- **Comptes provisoires** : un poste qui n'a pas reçu un refus laisse le compte s'ouvrir ; les saisies faites après un refus sont écartées.
- **Poste retiré du service** : un agent sans accès au module Secours du DPI ne voit pas le retrait, donc ces saisies s'appliquent pour lui ; une copie de Tessera modifiée pourrait ne pas écrire le poste (la signature de l'agent reste exigée).
- **Historique des connexions** : le repère du poste est tiré au hasard par le navigateur ; une session Windows compte pour un poste. Seule l'application inscrit.
- **Signature dans Documents légaux** : c'est celle de la saisie (clé de l'agent), pas une signature électronique qualifiée.
- **Poste compromis** (enregistreur de frappe) et **exports ouverts sur un poste** : hors du périmètre de l'application.
- **Second facteur** essayé avec l'authentificateur virtuel de Chrome et des clés simulées ; essai avec de vraies clés (dont deux pour un même agent) à faire en recette. Au changement de mot de passe, une clé non présentée est retirée (à réenregistrer).
- **Marques d'effacement** : la restauration d'une copie complète dans un dossier vide, avant toute connexion, suit encore les marques de la copie (« Réparer depuis une copie » les contrôle) ; un agent qui peut écrire sur le partage peut toujours supprimer des fichiers, ce que le contrôle d'intégrité détecte et que le dossier de secours répare.

## 6. Points à arbitrer

- [ ] Modèle de menace et limites ci-dessus.
- [ ] Rôles pour lesquels le second facteur est exigé (proposé : administrateur, puis cadres) ; code de la clé ; modèle de clé retenu ; ports USB autorisés.
- [ ] Rôles par service réglés par le cadre : remise indirecte de clés, désormais confirmée par l'administrateur.
- [ ] Justification des bris de glace lisible par les détenteurs de la clé du module Patients.
- [ ] Compte qui suit un pôle ; chiffrement réservé aux destinataires de la messagerie ; clés par document.
- [ ] Clé de signature tirée de la clé personnelle ; tolérance d'horloge de 15 minutes pour le contrôle des droits ; seuil d'alerte d'horloge de 5 minutes.
- [ ] Phase pilote sur GitHub Pages (dépôt public, compte du porteur en double authentification, commits signés, demande de fusion validée par le porteur) ; passage sur l'intranet ensuite.
- [ ] Postes hors réseau (BitLocker, liste nominative) ; fichiers exportés du DPI ; droits NTFS du sous-dossier des exports.
- [ ] Synchronisation avec l'agenda de la messagerie (fonction soumise à avis `synchro-caldav`, livrée désactivée) : règle `connect-src` ouverte vers ce seul serveur, sur place (`-Zimbra`) ; authentification « Basic » sur https ; mot de passe de la messagerie mémorisé, au choix de l'agent, chiffré par sa clé de liste dans ses préférences (jamais au journal) ; copie des tâches et des rendez-vous (sans donnée clinique) sur le serveur de messagerie et le téléphone ; horaire d'un élément du service modifiable depuis le téléphone, avec les droits de l'agent ; réglage CORS du serveur (origine `null` à éviter).
- [ ] Fichiers joints des Documents (fonction soumise à avis `documents-fichiers`, livrée désactivée) : types et taille acceptés (20 Mo par défaut), fichiers chiffrés deux fois, ouverts dans le navigateur.
- [ ] Application hébergée sur le partage (sans serveur web) : code en lecture seule pour les agents, mise à jour par un compte dédié avec contrôle des empreintes (`mettre-a-jour-outil.ps1`), contrôle quotidien hors de l'application (`verifier-outil.ps1`), audit des écritures ; installation et mises à jour par `mettre-a-jour-tessera.cmd` (script et outils contrôlés par leurs empreintes) ; dossier des données fixé (guide d'installation, § 3 bis à 3 quater).
- [ ] Chiffrement post-quantique hybride (fonction `chiffrement-post-quantique`, livrée désactivée) : exception du fichier tiers ML-KEM et ses conditions ; activation puis « Tout renouveler » (§ 4 bis).
- [ ] Publication depuis `main` pour le moment (demande de fusion validée par le porteur, tests et parcours des écrans exigés, CodeQL) au lieu des versions stable et bêta approuvées.
- [ ] Traçabilité des consultations et effacement des données échues (fonctions livrées désactivées) : stockage, chiffrement et limites ci-dessus ; rotation des sauvegardes après un effacement.
- [ ] Seuils des essais de connexion (5 essais, 30 secondes doublées, 15 minutes au plus).
- [ ] Courbe des nouvelles clés : P-256 (défaut) ou P-384, et migration par « Tout renouveler ».
- [ ] En-tête `Content-Security-Policy` servi par l'intranet, complété par `require-trusted-types-for 'script'; trusted-types tessera` (fiche technique, § 4).
- [ ] Nombre maximal de clés de sécurité par agent (5 proposé).
- [ ] Saisies vérifiées gardées sur le poste (fonction `memoire-poste`, livrée désactivée) : chiffrement du disque, profils Windows partagés.
- [ ] Modules ajoutés par l'établissement : activation, qui relit le code, cadre isolé obligatoire ou non, permissions sensibles et cliniques ; clés par service remises aussi aux rôles qui voient tous les services.
- [ ] Modules cliniques : activation permanente ou seulement pendant une panne ; textes réservés sans clé distincte ; rôles qui activent et arrêtent le mode secours.
- [ ] Installation des postes : avec ou sans administrateur ; pilote avec `app` modifiable ; tâche sous le compte système ; scripts non signés, gardés dans le profil des agents.
- [ ] Gardien : activation, droits du dossier `gardien`, seuil de 20 saisies changées.
- [ ] Plusieurs postes sans réseau : dossier relais partagé sur un poste, clés USB dédiées, noms des postes en clair ; copie complète faite par un infirmier pour un nouveau poste.
- [ ] Comptes provisoires : remise de clés par le cadre sans confirmation préalable ; délai de suspension (7 jours).
- [ ] Copie sur clés USB : activation, BitLocker exigé ou non, lieu de garde, alerte après 72 heures.
- [ ] Copie de la sauvegarde du DPI : activation, algorithmes, durée de garde (7 jours).
- [ ] Historique des connexions : activation, durée, rôles lecteurs.
- [ ] Documents légaux et information médicale : droits de signature, fichiers en clair sur le poste.
- [ ] Suites proposées : relecture extérieure du socle (tests d'attaque complémentaires et test de charge faits le 14 décembre 2026).

## 7. Documents de référence

Fiche technique (§ 6 cryptographie, § 9 modèle de menace, § 13 limites, § 14 recette) ; inventaire cryptographique (`docs/cryptographie.md`) ; `SECURITY.md` ; procédures de secours (document 04) ; dossier de secours robocopy (document 09) ; travail hors réseau (document 10) ; gardien des postes (document 22).
