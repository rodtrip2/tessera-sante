# Reprise du projet — état au 14 décembre 2026 (version 0.112.1)

*Point d'entrée pour une nouvelle session de travail (nouveau projet Claude, autre outil, autre contributeur). À lire après `CLAUDE.md`, qui fait foi pour les règles. À tenir à jour à la fin de chaque grande étape.*

## 1. Où trouver quoi

| Besoin | Document |
| --- | --- |
| Règles du projet, procédure après chaque modification | `CLAUDE.md` |
| Architecture, décisions du porteur, plan de développement | `docs/architecture.md` (§ 12 : tableau des décisions) |
| Présentation aux décideurs | `docs/fiche-projet.md`, `docs/fiche-technique.md`, `kit/13` à `kit/19` |
| Chiffrement : algorithmes, IA, post-quantique, plan de migration | `docs/cryptographie.md` |
| Règles métier d'Isocont | `docs/consignes-isocont.md` |
| Pistes pour plus tard (ne pas développer sans demande) | `docs/evolutions-futures.md` |
| Historique détaillé des décisions | `docs/historique-decisions.md` |
| Documentation reportée en attente | `docs/a-documenter.md` (vide au 14 décembre 2026) |
| Journal des versions | `CHANGELOG.md` |
| Signalement des failles | `SECURITY.md` |

## 2. Façon de travailler (décisions du porteur)

- Toute modification passe par une **branche** et une **demande de fusion** ; le porteur la valide par « Squash and merge », ce qui publie aussitôt la version (production depuis `main`, pour le moment). Ne jamais pousser sur `main`, `stable` ni `beta`. Donner au porteur le **lien de la demande de fusion** directement dans la conversation.
- **Tests faits au maximum sur GitHub** (crédits) : dans la session, seulement les tests liés à la modification, jamais la suite complète ni l'installation de Chromium ; ensuite suivre `tests`, `ecrans` et `CodeQL` sur la demande de fusion jusqu'au vert. PDF, captures du guide et script robocopy : flux « Documentation (PDF et captures) » lancé sur la branche de travail (`CLAUDE.md` § 6.5).
- **Commits** : auteur `Roddy Ricart <114506398+rodtrip2@users.noreply.github.com>`, signés par une clé SSH créée dans la session (partie publique à faire ajouter par le porteur sur GitHub comme « Signing Key », l'ancienne à retirer) ; Claude en co-auteur.
- Numéro de version et empreintes (`node scripts/empreintes.mjs`) à chaque demande de fusion ; documentation reportable dans `docs/a-documenter.md`.
- Fonctions soumises à avis : développées, **livrées désactivées**, rangées dans l'onglet « Validations » par interlocuteur.
- Aucune donnée réelle, nulle part ; rien de personnel sur le porteur dans ce dépôt public.

## 3. État des chantiers

**Fait récemment (12 au 14 décembre 2026)**
- 0.96.0 : présentation de l'interface, barre des modules en bas ou à gauche, menu « Modules ».
- 0.96.1 : publication par demande de fusion, parcours des écrans sur GitHub.
- 0.97.0 à 0.100.0 : cryptographie et menace quantique (lots PQ de l'audit) — identifiants d'algorithme, inventaire, CodeQL, chiffrement post-quantique hybride ECDH + ML-KEM-1024 des clés des modules et des contenus réservés à leurs destinataires (fonction `chiffrement-post-quantique`, livrée désactivée).
- 0.100.1 : documentation à jour.
- 0.101.0 : traçabilité des consultations (ANS-3, fonction livrée désactivée) ; 0.101.1 : PDF et captures générés sur GitHub (`documentation.yml`).
- 0.102.0 : identité des patients selon le RNIV (ANS-4).
- 0.103.0, 0.105.0, 0.106.0 : conservation et effacement des données échues (ANS-5, fonction `effacement-donnees` livrée désactivée).
- 0.104.0 : petits points du pilote (S5 / J8 Trusted Types, S9 identifiants masqués et essais limités, S11, F5 / Q5).
- 0.107.0, 0.108.0 : courbe P-384 pour les nouvelles clés (PQ-3), P-256 par défaut.
- 0.108.1 : documentation à jour.
- 0.109.0 : tests d'attaque, marques d'effacement authentifiées (défaut corrigé).
- 0.110.0 : plusieurs clés de sécurité par agent (5 au plus).
- 0.111.0 : test de charge refait sur GitHub (`charge.yml`) : coût de P-384, traces des consultations.
- 0.112.0 : relevé automatique d'accessibilité sur GitHub (`accessibilite.yml`), corrections, `docs/accessibilite.md`.
- 0.112.1 : documentation à jour.

**En attente d'avis ou de décision (hors code)**
- Responsable de la sécurité informatique : fiche `kit/14` (§ 4 bis : chiffrement post-quantique et composant tiers ML-KEM ; § 6 : points à arbitrer).
- Délégué à la protection des données, service informatique, direction des soins : fiches `kit/13`, `kit/15`, `kit/17` ; récapitulatif dans `CLAUDE.md` § 7.
- Greffe du tribunal : message type sur le délai de sept jours (constat J2).

**Lots de l'audit restant à faire** (liste de travail du porteur)
- Cryptographie : PQ-6 (Argon2id, quand les navigateurs le proposeront) ; PQ-5 (signatures hybrides) **mis de côté**.
- Référentiels de l'Agence du numérique en santé : ANS-1 (second facteur obligatoire sur les modules patients) **mis de côté** jusqu'aux évolutions du système d'information des établissements ; ANS-2 et ANS-6 en version 2 ; ANS-7 à ANS-10 : documents de l'établissement.
- Avant d'étendre : J6 (accessibilité : relevé automatique fait, audit manuel et déclaration à faire), J7 (avis de la cellule d'identitovigilance), Q4 (relecture extérieure du socle), F1 / F2 (critères de passage) ; vérifications de signatures gardées sur le poste (à soumettre au responsable de la sécurité informatique) ; chargement par année au-delà de 10 services.

## 4. Pour démarrer une session

1. Lire `CLAUDE.md`, puis ce document, puis les documents du § 1 utiles à la demande.
2. Créer la clé de signature SSH de la session et la donner au porteur.
3. Partir de `main` à jour, créer une branche, travailler, ouvrir la demande de fusion et en donner le lien.
