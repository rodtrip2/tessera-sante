# Reprise du projet — état au 26 décembre 2026 (version 0.165.0)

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
| Documentation reportée en attente | `docs/a-documenter.md` (vide au 26 décembre 2026) |
| Écrire un module ; modules d'autres développeurs | `docs/modules.md`, `exemples/module-pharmacie/`, `catalogue/` |
| Postes, copies, pannes | `docs/architecture.md` § 7 septdecies, `kit/10`, `kit/22` |
| Contribuer, reprendre le projet | `CONTRIBUTING.md`, `kit/21-continuite-reversibilite.md` |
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

**Fait récemment (25 et 26 décembre 2026)**
- 0.158.0 : saisies d'un poste retiré, historique des connexions (livré désactivé).
- 0.159.0 : analyse sur place de la sauvegarde du DPI.
- 0.160.0 à 0.163.0 : module Information médicale (livré désactivé).
- 0.164.0 : module Documents légaux (livré désactivé).
- 0.165.0 : revue générale, corrections, documentation à jour (`docs/architecture.md` § 7 octodecies).

**Fait les 24 et 25 décembre 2026**
- 0.142.0, 0.143.0 : installation du dossier réseau et des postes.
- 0.144.0 à 0.148.0 : plusieurs postes sans réseau, nouveau poste, copie limitée à des services, comptes provisoires.
- 0.149.0, 0.150.0, 0.155.0 : copie de secours protégée, restauration, vérification ; « Ce qui a changé ».
- 0.151.0 à 0.154.0 : gardien des postes, clés USB, copie chiffrée de la sauvegarde du DPI.
- 0.156.0, 0.157.0 : essais de Tessera et d'un poste, « Prêt pour le pilote », exercices de panne ; 0.157.1 : Paramètres plus rapides.
- Parcours des écrans découpé en parties parallèles (`tests/ecrans/parties/`, `--partie N`) : un nouvel écran va dans la partie qui lui correspond, une partie de plus s'ajoute aussi dans `ecrans.yml`.

**En attente du porteur**
- Essai de `tester-ce-poste.cmd` sur un vrai poste, puis installation et gardien.
- Rapport d'analyse d'une vraie sauvegarde du DPI (page `analyse-dpi.html`), après l'accord de l'établissement.
- Relecture du module Information médicale par le médecin de l'information médicale, et du module Documents légaux par la direction juridique.
- Décision sur l'information du préfet 48 heures avant une sortie non accompagnée (loi du 27 juillet 2026), dans Documents légaux et dans les permissions de l'Agenda.
- **Juste avant le pilote** : lui rappeler le retour aux trois versions (`PRODUCTION_DEPUIS_MAIN` = `non`, `CLAUDE.md` § 6).

**Fait du 15 au 23 décembre 2026**
- 0.113.0 à 0.129.0 : modules d'autres développeurs (contrat, permissions, cadre isolé, catalogue de modules gratuits), actions croisées, encarts, page « Aujourd'hui » réglable.
- 0.116.0 à 0.119.0 : ouverture plus rapide.
- 0.129.1 : continuité du projet, veille mensuelle (`veille.yml`).
- 0.130.0, 0.131.0 : barre et Paramètres par groupes (désactivés par défaut).
- 0.132.0 à 0.136.0, 0.139.0 à 0.141.0 : modules cliniques Prescriptions et surveillance, Secours du DPI, Transmissions, Observations médicales, Suivi social, tous livrés désactivés.
- 0.137.0, 0.138.0 : chambres, mouvements, admission, liste des patients.
- 0.141.0 : documentation à jour.

**Lots suivants, avec l'accord du porteur pour chacun**
- Décisions et réévaluations médicales de l'isolement et de la contention dans Isocont ; prolongation de 14 jours en cas d'expertise.
- Signature des scripts ; enveloppe post-quantique de la copie du DPI.
- Import de la sauvegarde du DPI, une fois sa structure connue.
- Isolement des modules du dépôt dans le cadre isolé : reporté.

**Choix proposés, à confirmer par le porteur** (détail : `docs/historique-decisions.md`, « Choix de Claude, à confirmer » des versions 0.135.0 à 0.138.0 et 0.141.0)
- Secours du DPI : Prescriptions « seulement pendant un incident » par défaut, lecture seule pendant la reprise.
- Transmissions : « réservée au pôle » masquée à l'écran sans clé distincte ; lecture gardée par agent ; liste de départ des actions ; résultat exigé pour chaque patient présent dans une transmission de groupe.
- Unité : mouvements gardés dans le module Patients ; affichage « Liste du service » ouvert par défaut.
- Accès : motifs proposés pour le bris de glace.
- Postes, copies et pannes : délais par défaut (vérification de la copie 90 jours, exercice 180 jours, clé USB 72 heures, sauvegarde du DPI gardée 7 jours et alerte à 36 heures), seuil de 20 saisies changées, liste des points de « Prêt pour le pilote ».

**Fait auparavant (12 au 14 décembre 2026)**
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
- 0.112.0 : relevé automatique d'accessibilité sur GitHub (`accessibilite.yml`, à lancer à la main sur la branche), corrections, `docs/accessibilite.md`.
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
