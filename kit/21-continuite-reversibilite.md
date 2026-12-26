# Continuité et réversibilité — Tessera Santé

*Destinataires : direction, direction des soins, service informatique (DSI ou direction du numérique, selon l'établissement), responsable de la sécurité informatique (RSSI), délégué à la protection des données (DPO, référent RGPD), direction juridique. Objet : ce qui continue si le porteur du projet n'est plus disponible, ce que l'établissement doit garder pour rester autonome, et comment il reprend ses données s'il cesse d'utiliser Tessera. Version du 21 décembre 2026 (Tessera 0.129.1).*

| En bref | |
| --- | --- |
| **Si le porteur n'est plus disponible** | Tessera continue de fonctionner : c'est un ensemble de fichiers installés chez vous, sans serveur, sans abonnement, sans connexion à Internet. Seules les évolutions et les corrections s'arrêtent, jusqu'à ce qu'une autre personne les reprenne. |
| **Données et clés** | Elles restent chez vous. Le porteur ne détient ni donnée, ni mot de passe, ni clé, ni code de secours. |
| **Droit de reprendre le code** | Licence libre EUPL-1.2 : l'établissement peut utiliser, modifier et faire maintenir Tessera par qui il veut (service informatique, prestataire, autre établissement), sans autorisation. |
| **À garder chez vous** | La version installée et une copie de chaque version (archive et empreintes) ; le code de secours sous scellé ; les sauvegardes du partage. |
| **Pour arrêter Tessera** | Exports du registre, des décomptes, des statistiques, des documents et des données de chaque patient ; la dernière version installée continue d'ouvrir les données. |

## 1. Ce que vous cherchez, ce que vous gardez sous votre contrôle

Un outil porté par une seule personne fait courir un risque : qu'il s'arrête avec elle. Ce risque est réel pour les **évolutions** et les **corrections** ; il ne l'est pas pour l'**usage quotidien** ni pour les **données**, parce que Tessera a été conçu pour ne dépendre de personne une fois installé :

- **aucun service à distance** : pas de serveur du projet, pas de compte chez un éditeur, pas de licence à renouveler ; la politique de sécurité de la page interdit toute connexion sortante ;
- **les données sont dans votre partage**, chiffrées par des clés remises à vos agents ; le **code de secours** unique de la plateforme est gardé sous scellé par l'établissement (document 04) ;
- **le code est public et libre** (EUPL-1.2), avec son historique complet, ses tests et sa documentation ;
- **l'adaptation passe par les réglages** : libellés, délais, rôles, modules activés, fonctions soumises à avis sont modifiés dans la console d'administration, sans toucher au code.

## 2. Ce qui continue, ce qui s'arrête

| Situation | Ce qui continue | Ce qui s'arrête ou demande une reprise |
| --- | --- | --- |
| **Version installée sur l'intranet ou le partage** (mode recommandé après le pilote) | Tout l'usage quotidien, sans limite de durée ; contrôle quotidien des fichiers (`verifier-outil.ps1`) ; sauvegardes, dossier de secours, travail hors réseau | Nouvelles versions et corrections |
| **Version publiée sur GitHub Pages** (pilote) | Le site reste en ligne tant que le dépôt existe | Si le dépôt ou le compte qui le publie disparaît, le site s'arrête : réinstaller la dernière version sur l'intranet à partir de votre copie (§ 3) |
| **Évolution d'un navigateur** (Edge, Chrome) qui casserait une fonction | Les postes non mis à jour continuent | Correction à faire par un développeur ; les tests planifiés chaque mois sur GitHub signalent ce type de panne avant les agents (§ 5) |
| **Changement de la loi** (isolement et contention, conservation) | Les réglages couvrent une partie des changements (délais, règles de l'établissement) | Une règle nouvelle demande une modification du code |
| **Faille de sécurité signalée** | Les protections en place (chiffrement, intégrité, absence de connexion sortante) | Correction à publier ; l'établissement peut décider de suspendre l'usage en attendant |

## 3. Ce que l'établissement garde pour rester autonome

**Une copie de chaque version.** À chaque mise à jour, le service informatique garde l'archive de la version installée et sa liste d'empreintes (`EMPREINTES-SHA256.txt`). Le script de mise à jour garde déjà la version précédente (`app.ancien`) ; une copie datée dans un dossier d'archives du service informatique permet de réinstaller n'importe quelle version sans Internet :

```
powershell -ExecutionPolicy Bypass -File .\mettre-a-jour-outil.ps1 -Destination '\\serveur\applis\TesseraSante\app' -Archive '\\serveur\archives\tessera\tessera-sante-0.129.1.zip'
```

Les outils du kit (dossier `kit/outils/`) sont dans la même archive. Le fichier `mettre-a-jour-tessera.cmd` peut aussi télécharger depuis un **miroir interne** : modifier la ligne `set "ADRESSE=…"` en tête du fichier (guide d'installation, § 3 bis).

**Une copie du dépôt** (facultatif) : le code complet, avec son historique, ses tests et sa documentation, se télécharge depuis GitHub (« Code → Download ZIP ») ou se copie dans la forge de l'établissement ou d'un groupement. Elle sert à faire maintenir Tessera par un autre développeur.

**Le code de secours et la clé de secours** sous scellé, testés une fois par an (document 04, « Test annuel »).

**Les sauvegardes du partage**, selon la politique de l'établissement, et éventuellement le dossier de secours (document 09).

**Facultatif : deux clés USB de copie complète**, faites par le gardien des postes si l'établissement active cette fonction (document 22, § 5) : application, outils et données chiffrées, pour repartir sans le réseau.

**Un administrateur fonctionnel formé** (et un suppléant) : il gère les comptes, les services, les rôles, les réglages, les imports et l'onglet « Validations » sans recourir au porteur.

## 4. Reprendre ses données, arrêter Tessera

Tessera ne retient pas les données de l'établissement : elles peuvent en sortir à tout moment, dans des formats ouverts.

| Données | Comment les sortir | Format |
| --- | --- | --- |
| Registre de l'isolement et de la contention | Onglet *Registre*, par service et par année | PDF, CSV (tableur) |
| Décomptes pour le juge, statistiques et rapport annuel | Module Isolement et contention | PDF, CSV si activé |
| Données d'un patient (tous modules) | Fiche du patient, *Exporter ses données (droit d'accès)* : éléments vérifiés un à un ; informations d'un tiers, données cliniques et échanges internes écartés par défaut | Fichier du dossier des exports, tracé au journal |
| Documents du service | Module Documents, *Exporter…* | ZIP de fichiers Word, Excel ou PDF |
| Tableaux, agendas, audits | Boutons *Exporter* et *Imprimer* de chaque écran | Tableur, PDF, `.ics` pour l'agenda personnel |
| Paramétrage | *Administration → Sauvegardes et exports → Réglages : export* | `.json` (sans donnée de patient ni compte) |

Les fichiers exportés ne sont pas chiffrés : ils sont enregistrés dans le dossier des exports, sur le réseau de l'établissement (guide du module Isolement et contention, document 12). **Limite** : il n'existe pas aujourd'hui d'export de toutes les données de tous les modules en un seul fichier ouvert ; la dernière version installée reste le moyen de les relire en entier.

**Après l'arrêt**, la dernière version installée continue d'ouvrir le dossier des données, tant que le navigateur de l'établissement le permet ; garder cette version et le code de secours pendant toute la durée de conservation du registre et des autres données (fiche du délégué à la protection des données, document 13). L'effacement des données échues, s'il a été activé, se fait par l'administrateur avant l'arrêt.

## 5. Ce que le projet fait pour sa propre continuité

- **Savoir écrit** : règles du projet (`CLAUDE.md`), point d'entrée d'une reprise (`docs/reprise.md`), architecture, historique des décisions, guide des contributeurs (`CONTRIBUTING.md`), guide des développeurs de modules (`docs/modules.md`).
- **Code sans dépendance** : HTML, CSS et JavaScript, sans bibliothèque à mettre à jour (exception : le composant de chiffrement post-quantique, copié et figé dans le dépôt) ni étape de construction ; un développeur web le reprend sans outillage particulier.
- **Contrôles automatiques sur GitHub** : tests unitaires et parcours des écrans à chaque demande de fusion ; analyse CodeQL chaque semaine ; **tests et parcours des écrans planifiés chaque mois** sur la dernière version de Chromium (moteur d'Edge et de Chrome), qui ouvrent un ticket en cas d'échec (flux « Veille mensuelle »).
- **Publication protégée** : une version ne part qu'après réussite des tests, par une demande de fusion ; commits signés.

## 6. Niveau de service

Tessera est un logiciel libre fourni **sans garantie** (licence EUPL-1.2, articles 7 et 8). Le projet est mené bénévolement : il s'efforce de corriger rapidement les failles de sécurité et les erreurs de calcul du registre, sans délai garanti. Relèvent de l'établissement : l'installation et les mises à jour, les droits du partage, les sauvegardes, la garde du code de secours, l'administration fonctionnelle et la décision d'activer les fonctions soumises à avis. Un établissement qui a besoin d'un engagement de délai peut confier la maintenance de sa copie à son service informatique ou à un prestataire, ce que permet la licence.

## 7. Pistes pour renforcer la continuité

Ces pistes dépendent du porteur et des établissements utilisateurs ; elles sont indiquées pour information :

- confier la publication à **plusieurs mainteneurs** : le dépôt appartient à l'organisation GitHub `tessera-sante`, et non plus au compte personnel du porteur (décision du 26 décembre 2026) ; reste à nommer un co-mainteneur ayant le droit de publier ;
- nommer dans l'établissement des **référents fonctionnels** par module (Isolement et contention en premier) et un petit comité qui tranche les choix fonctionnels ;
- **mutualiser** la maintenance entre établissements (groupement hospitalier de territoire, référencement dans les catalogues de logiciels libres du secteur public) ;
- prévoir, dans l'annexe à la fiche projet sur les conditions de création, une **clause de continuité** : usage sans limite de durée, copie du code détenue par l'établissement, droit de le faire maintenir.

## 8. Points sur lesquels votre avis est attendu

- [ ] Service informatique : archivage de chaque version installée (archive et empreintes), miroir interne éventuel.
- [ ] Direction et direction des soins : désignation d'un administrateur fonctionnel et d'un suppléant ; référents fonctionnels.
- [ ] Direction juridique : clause de continuité dans l'annexe sur les conditions de création ; durée de garde de la dernière version après un arrêt.
- [ ] Délégué à la protection des données : formats et procédure de reprise des données en cas d'arrêt.

## 9. Documents de référence

Guide d'installation (03), procédures de secours (04), dossier de secours (09), guide du module Isolement et contention (12), fiche pour le délégué à la protection des données (13), fiche pour le service informatique (15), fiche pour la direction juridique (18) ; `CONTRIBUTING.md` et `docs/reprise.md` dans le dépôt.
