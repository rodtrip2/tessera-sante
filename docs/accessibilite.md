# Tessera Santé — accessibilité numérique

*Document du 14 décembre 2026 (version 0.112.0), constat J6 de l'audit du 15 novembre 2026. Destinataires : porteur du projet, direction des soins, service informatique (DSI ou direction du numérique, selon l'établissement), référent accessibilité de l'établissement.*

## 1. En bref

- **Obligation** : les établissements publics de santé sont soumis à l'obligation d'accessibilité numérique (article 47 de la loi n° 2005-102 du 11 février 2005 et décret n° 2019-768 du 24 juillet 2019). Elle porte aussi sur les applications internes (intranet, outils des agents) ; sa portée exacte pour un outil comme Tessera est à confirmer avec le référent accessibilité ou le service informatique de l'établissement.
- **Référentiel** : référentiel général d'amélioration de l'accessibilité (RGAA 4.1), qui reprend les critères WCAG 2.1 niveaux A et AA. Une déclaration d'accessibilité est publiée pour chaque service numérique ; un **audit complet** (106 critères, sur un échantillon d'écrans) en fixe le taux de conformité.
- **Fait** :
  - améliorations des versions 0.79 à 0.81 : contrastes conformes en thèmes clair et sombre, textes de 12 px au moins, noms lus par les outils d'accessibilité alignés sur le texte affiché, fenêtres de l'outil au lieu de celles du navigateur ;
  - **relevé automatique** de toutes les fenêtres et de tous les onglets, en thème clair et en thème sombre (§ 3), relancé sur GitHub à chaque besoin.
- **Reste** : l'audit manuel (clavier, lecteur d'écran, pertinence des textes et des titres), puis la déclaration (modèle au § 5). Un relevé automatique ne couvre qu'environ un tiers des critères du RGAA.

## 2. Méthode du relevé automatique

- Outil : **axe-core** (bibliothèque libre de Deque, utilisée par la plupart des outils d'audit), version 4, règles des critères WCAG 2.1 A et AA.
- Écrans : mode démonstration (données fictives), compte « cadre » de tous les services ; **chaque fenêtre et chaque onglet**, rubriques dépliées ; écran de connexion et page « Aujourd'hui » ; thème clair puis thème sombre.
- Lancement : flux GitHub « Accessibilité » (`.github/workflows/accessibilite.yml`, script `tests/ecrans/accessibilite.py`), à la main ou à l'envoi d'une branche `accessibilite-*`. Rapport dans le résumé du flux et l'artefact « accessibilite ». axe-core n'est utilisé que pour le relevé : il n'entre jamais dans l'application.
- Limites : les fenêtres de saisie (boîtes de dialogue) et les écrans réservés aux données réelles (clés de sécurité, sauvegardes) ne sont pas ouverts ; la correspondance entre règles d'axe-core et critères du RGAA est indicative.

## 3. Résultats du relevé du 14 décembre 2026

**242 écrans analysés** (121 en thème clair, 121 en thème sombre) : toutes les fenêtres des modules et de l'administration, chacun de leurs onglets, l'écran de connexion et la page « Aujourd'hui ».

| Relevé | Règles en défaut | Détail |
| --- | --- | --- |
| Premier relevé | 5 règles, 229 éléments | voir ci-dessous |
| Après corrections (version 0.112.0) | **aucune** | — |

Défauts trouvés et corrigés :

| Règle (critère RGAA) | Écran | Défaut | Correction |
| --- | --- | --- | --- |
| `label` (11.1) | Administration › Suivi médical | Champs des tranches de durée et des horaires de garde sans nom lu par les lecteurs d'écran | Nom donné à chaque champ |
| `aria-required-children` (7.1) | Congés › Tableau du service | Tableau déclaré comme tableau de données sans lignes ni cellules | Déclaré comme groupe nommé ; une vraie structure de tableau est à revoir à l'audit manuel |
| `nested-interactive` (7.1) | Agenda › grille horaire | Élément de l'agenda déclaré comme bouton, alors qu'il contient lui-même des boutons | Déclaré comme groupe nommé, toujours ouvert par Entrée |
| `label-content-name-mismatch` (2.5.3 du WCAG) | Agenda, Demandes de travaux | Nom lu différent du texte affiché (commande vocale impossible) | Le nom lu est le texte affiché |
| `color-contrast` (3.2) | Demandes de travaux, Vue d'ensemble (transmissions), Patients (thème sombre), Audits internes (thème sombre) | Demandes traitées et cases vides grisées par transparence ; badges du mode d'hospitalisation trop foncés en thème sombre ; légendes des graphiques | Plus de transparence sur du texte (bord en pointillé pour les demandes traitées) ; couleurs ajustées en thème sombre ; légendes sur fond propre |

Un relevé sans défaut **ne vaut pas conformité** : il ne dit rien de l'usage au clavier ni avec un lecteur d'écran (§ 4).

## 4. Audit manuel à faire

| Thème du RGAA | Ce qu'il faut vérifier | Pourquoi ce n'est pas automatique |
| --- | --- | --- |
| 7. Scripts, 12. Navigation | Toutes les actions faisables au clavier seul : fenêtres, onglets, barre des modules, grilles (Agenda, Vue d'ensemble, tableur), glisser-déposer (une autre façon de faire doit exister) ; ordre de tabulation ; focus visible ; retour du focus à la fermeture d'une fenêtre | Demande un parcours réel |
| 7. Scripts | Messages de confirmation et d'erreur annoncés par les lecteurs d'écran (NVDA, JAWS) ; mises à jour automatiques de l'écran (synchronisation toutes les 10 minutes) sans perte de position | Demande un lecteur d'écran |
| 3. Couleurs | Information jamais portée par la couleur seule (alertes, échéances du juge, états des tâches, graphiques des audits) | Jugement humain |
| 9. Structuration | Titres pertinents et hiérarchisés dans chaque fenêtre ; listes balisées comme telles | Pertinence |
| 10. Présentation | Zoom à 200 % et affichage sur 320 px de large sans perte ; espacement du texte modifiable | Mise en page à regarder |
| 11. Formulaires | Libellés explicites, champs obligatoires signalés, erreurs décrites avec une suggestion | Pertinence |
| 13. Consultation | Délais (verrouillage de session après inactivité : réglable ? prévenu ?), documents à télécharger (PDF des registres, exports) accessibles | Fonctionnel |

Proposition : un agent malvoyant ou utilisateur d'un lecteur d'écran, volontaire, teste les tâches courantes (se connecter, cocher une tâche, lire un message, saisir une mesure d'isolement) pendant le pilote ; ses retours passent par le bouton « Signaler ».

## 5. Modèle de déclaration d'accessibilité

*À compléter et publier par l'établissement (intranet ou page d'accueil de Tessera), sur le modèle de la déclaration du RGAA 4.1. Les passages entre crochets sont à remplir.*

---

**Déclaration d'accessibilité**

[Nom de l'établissement] s'engage à rendre ses services numériques accessibles, conformément à l'article 47 de la loi n° 2005-102 du 11 février 2005.

Cette déclaration d'accessibilité s'applique à **Tessera Santé**, version [X.Y.Z], outil de suivi et d'organisation des services de soins, utilisé par les agents de l'établissement à l'adresse [adresse].

**État de conformité** : Tessera Santé est **[non conforme / partiellement conforme]** avec le référentiel général d'amélioration de l'accessibilité (RGAA), version 4.1, [en raison des non-conformités énumérées ci-dessous / aucun audit n'ayant encore été réalisé].

**Résultats des tests** : [l'audit de conformité réalisé par (nom de l'auditeur) le (date) révèle que (taux) % des critères du RGAA version 4.1 sont respectés. / Aucun audit complet n'a encore été réalisé ; un relevé automatique de tous les écrans est fait à chaque version.]

**Contenus non accessibles** :

- Non-conformités : [liste issue de l'audit].
- Dérogations pour charge disproportionnée : [aucune / liste].
- Contenus non soumis à l'obligation : [documents bureautiques déposés par les agents avant (date), le cas échéant].

**Établissement de cette déclaration** : déclaration établie le [date].

- Technologies utilisées : HTML, CSS, JavaScript (WAI-ARIA).
- Environnement de test : [navigateurs et lecteurs d'écran, par exemple Edge et Firefox avec NVDA sous Windows].
- Outils d'évaluation : axe-core (relevé automatique), [outils de l'audit].
- Pages ou écrans vérifiés : [échantillon de l'audit].

**Retour d'information et contact** : si vous n'arrivez pas à accéder à un contenu ou à un service, signalez-le par le bouton « Signaler » de Tessera ou contactez [référent accessibilité, adresse ou téléphone interne] pour être orienté vers une alternative accessible.

**Voies de recours** : si vous constatez un défaut d'accessibilité vous empêchant d'accéder à un contenu ou à une fonctionnalité, que vous nous l'avez signalé et que vous n'avez pas obtenu de réponse satisfaisante, vous pouvez écrire un message au Défenseur des droits (formulaire en ligne), contacter le délégué du Défenseur des droits de votre région, ou écrire au Défenseur des droits, Libre réponse 71120, 75342 Paris CEDEX 07.

---
