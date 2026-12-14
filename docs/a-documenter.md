# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 14 décembre 2026 (version 0.108.1) : le contenu des versions 0.101.0 à 0.108.0 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.109.0 — Tests d'attaque : marques d'effacement glissées sur le partage (constats Q2 / Q4, 14 décembre 2026)

Demande du porteur (13 décembre 2026) : compléter la suite de tests d'attaque. Défaut trouvé et corrigé.

- **Défaut** : les marques d'effacement (`effacements/EF….json`, en clair, 0.103.0) et les marques « document effacé » (`documents-cles/DC….efface`, 0.34.0) étaient suivies sans contrôle. Un agent qui peut écrire sur le partage pouvait en glisser une désignant des saisies (ou la clé d'un document) : le dossier de secours les supprimait alors **des deux côtés**, et la réparation depuis une copie refusait de les remettre. Le contrôle d'intégrité signalait bien des saisies manquantes, mais le dossier de secours ne permettait plus de les retrouver.
- **Correctif** (`store.js`, `session.js`) : une marque d'effacement n'est suivie que si une prise d'acte de l'effacement (`INTEGRITE` avec `effacement.id`) figure au journal, écrite par un administrateur, ou si la marque est **signée par un administrateur attesté** (les nouvelles marques sont signées comme une saisie : `type: 'EFFACEMENT'`, `by`, `sig`). Une marque « document effacé » n'est suivie que si l'effacement du document (`DOC_EFFACE`) figure au journal du module Documents (un poste sans la clé de Documents ne supprime rien). Les marques refusées sont comptées et tracées au journal (« marque(s) d'effacement non authentique(s) ignorée(s) »). Les marques des versions 0.103.0 à 0.108.0 restent valables par leur prise d'acte.
- **Limites à écrire** (`docs/fiche-technique.md` § 13, `kit/14`) : la restauration d'une copie complète dans un dossier vide (avant connexion) suit encore toutes les marques de la copie : une saisie écartée à tort se retrouve par « Réparer depuis une copie », qui, elle, contrôle les marques ; une marque « document effacé » glissée bloque l'écriture d'une nouvelle version du document (la clé reste lisible) ; un agent qui peut écrire sur le partage peut toujours supprimer des fichiers (détecté par le contrôle d'intégrité, réparé depuis le dossier de secours ou une copie).
- **Tests** : `tests/attaques-effacement.test.js` (marque glissée ou signée par un agent ignorée ; marque de l'administrateur suivie ; marque « document effacé » glissée).
- **`CHANGELOG.md`** : entrée 0.109.0 à écrire.

## Version 0.110.0 — Plusieurs clés de sécurité par agent (14 décembre 2026)

Demande du porteur (« Fais les points 2 et 3 », 14 décembre 2026) : une clé de rechange pour la connexion « mot de passe et clé de sécurité ».

- **Fonctionnement** : jusqu'à 5 clés de sécurité associées au mot de passe d'un agent (`Session.MAX_CLES_FACTEUR`). Chacune ferme sa propre copie de l'enveloppe du mot de passe (`crypto.copierDouble` : l'enveloppe intérieure est reprise telle quelle, même mot de passe, aucun calcul PBKDF2) ; la connexion propose toutes les clés du compte. Ajout : une clé déjà associée et le mot de passe actuel sont présentés, puis la nouvelle clé est enregistrée (`ajouterCleSecondFacteur`, trace `CLE_AJOUT`).
- **Changement de mot de passe** : l'agent présente l'une de ses clés, puis chacune des autres pour la garder ; une clé non présentée est retirée (à réenregistrer), le message le dit (`changerMonMotDePasse(mdp, { presenter })`).
- **Clé perdue** : « Mes clés de sécurité » (depuis « Changer mon mot de passe ») → retirer la clé ; la clé personnelle est renouvelée (comme pour une clé seule), pour que la clé retirée n'ouvre plus rien même avec l'historique du coffre ; l'agent présente une clé gardée avec son mot de passe, puis les autres (`retirerCleSecondFacteur`, trace `CLE_RETRAIT`). La dernière clé se retire comme avant (refusé si le rôle exige le second facteur).
- **« Changer, avec une nouvelle clé »** : remplace toutes les clés par la nouvelle (inchangé).
- **Administration** : la liste des moyens de déblocage nomme la clé de chaque emballage « mot de passe et clé ».
- **À documenter** : `kit/06` (guide utilisateur : clé de rechange, clé perdue), `kit/14` (responsable de la sécurité informatique : une copie de l'enveloppe par clé, ajout soumis à une clé déjà associée), `docs/fiche-technique.md` § 6 (second facteur), `docs/architecture.md` § 4 ; `CHANGELOG.md` : entrée 0.110.0.
- **Tests** : `tests/second-facteur.test.js` (deux tests). Écran non couvert par le parcours (clés de sécurité indisponibles en mode démonstration).

## Version 0.111.0 — Test de charge : clés P-384 et traces des consultations (14 décembre 2026)

- **Mesures** (flux GitHub « Test de charge », `.github/workflows/charge.yml`, nouvelles options `--p384` et `--consultations` de `scripts/charge.cjs`) : rapport à jour, `docs/test-de-charge.md` § 1 et § 3 ter.
- **Constat** : vérifier une signature P-384 coûte 6 à 7 fois plus qu'en P-256 ; connexion d'un poste à 10 services sur 2 ans : environ 1 minute de calcul en P-256, 5 minutes si toutes les saisies sont en P-384. Traces des consultations : + 43 Mo et + 11 000 fichiers par service et par an, sans effet sur les temps de réponse.
- **Interface** : le panneau « Courbe des nouvelles clés » chiffre ce coût (« environ 6 fois plus de calcul »).
- **À documenter** : `kit/14` et `docs/cryptographie.md` (coût mesuré de P-384 à la connexion, à la place de « calculs un peu plus longs ») ; `docs/fiche-technique.md` (dimensionnement : traces des consultations) ; `CHANGELOG.md` : entrée 0.111.0.

## Version 0.112.0 — Accessibilité : relevé automatique de tous les écrans et projet de déclaration (constat J6, 14 décembre 2026)

Demande du porteur (« Fais les points 2 et 3 », 14 décembre 2026).

- **Relevé** : flux GitHub « Accessibilité » (`.github/workflows/accessibilite.yml`, `tests/ecrans/accessibilite.py`), axe-core 4 téléchargé pour le seul relevé (jamais dans l'application), critères WCAG 2.1 A et AA, 242 écrans (thèmes clair et sombre). Premier relevé : 5 règles en défaut ; après corrections : aucune.
- **Corrections** : noms des champs de l'administration du Suivi médical ; tableau des Congés et éléments de la grille de l'Agenda déclarés comme groupes nommés ; nom lu = texte affiché pour les éléments de l'Agenda et les demandes de travaux ; contrastes (demandes traitées sans transparence, bord en pointillé ; cases vides des transmissions ; badges du mode d'hospitalisation en thème sombre ; légendes des graphiques des audits).
- **Nouveau document** `docs/accessibilite.md` : obligation, méthode, résultats, audit manuel à faire, modèle de déclaration d'accessibilité à compléter par l'établissement.
- **À documenter** : `docs/evolutions-futures.md` lot N (relevé fait, reste l'audit manuel et la déclaration) ; `docs/reprise.md` (J6 en partie fait) ; `kit/19` (représentants du personnel : relevé fait) ; `kit/06` si le guide décrit les demandes traitées « en grisé » ; PDF de `docs/accessibilite.md` à ajouter à `scripts/docs-pdf.py` ; `CHANGELOG.md` : entrée 0.112.0.
- **À valider** : niveau visé (RGAA 4.1, niveau AA) et publication de la déclaration par l'établissement ; agent volontaire pour l'essai avec un lecteur d'écran.
