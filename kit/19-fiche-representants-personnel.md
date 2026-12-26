# Fiche pour les représentants du personnel — Tessera Santé

*Destinataires : représentants du personnel au comité social d'établissement (CSE) et à sa formation spécialisée en matière de santé, de sécurité et de conditions de travail (F3SCT), selon l'organisation de l'établissement. Objet : présenter ce que Tessera Santé change dans le travail des équipes, ce qu'il trace et ce qu'il ne trace pas, les protections prévues pour les agents, et les points sur lesquels votre avis est attendu. Version du 26 décembre 2026 (Tessera 0.165.0).*

| En bref | |
| --- | --- |
| **Ce que c'est** | Un outil qui réunit, avec une seule connexion, ce dont un service de soins a besoin au quotidien et que le dossier patient informatisé (DPI) ne couvre pas : échéances légales de l'isolement et de la contention, agenda, tâches et check-lists, messagerie interne, documents, organisation de l'équipe. |
| **Qui l'a fait** | Un faisant fonction cadre de santé de l'établissement, sur son temps personnel, à partir des besoins du terrain. Logiciel libre et gratuit. |
| **Ce qui est tracé** | Les **saisies** (qui a enregistré quoi, quand). Pas les consultations courantes. |
| **Protections** | Mesure d'usage de l'outil désactivée par défaut ; données du personnel (congés, formations, heures, entretiens) soumises à avis ; données chiffrées, réservées aux personnes habilitées. |

## 1. Ce que vous cherchez, ce que vous gardez sous votre contrôle

Vous veillez aux conditions de travail, à la charge des agents, à la protection de leurs données et à ce qu'un outil ne devienne pas un moyen de surveillance. Tessera prévoit :

- **un onglet « Validations »** où les fonctions soumises à votre avis sont rangées sous votre nom ; elles sont livrées désactivées (mesure d'usage) ou désactivables (données du personnel) ;
- **pendant le pilote**, aucun rappel d'une fonction en attente d'avis n'est affiché aux agents ; le cadre et la direction le voient ;
- **une fonction désactivée après un avis négatif** masque ses données, sans les supprimer, jusqu'à leur purge.

## 2. Ce qui change par rapport aux fichiers Word et Excel du service

| Pour les agents | Aujourd'hui (fichiers sur un partage, papier) | Avec Tessera Santé |
| --- | --- | --- |
| **Saisie** | Fichier verrouillé quand un collègue l'a ouvert, ressaisies, copies en conflit | Plusieurs postes saisissent en même temps sans perte |
| **Calculs légaux** | Calcul des échéances à la main, sous pression, avec un risque d'erreur qui pèse sur le soignant | Échéances calculées et rappelées par l'outil ; l'agent vérifie au lieu de calculer |
| **Recherche d'information** | Plusieurs fichiers, plusieurs cahiers, appels pour savoir qui suit quel patient | Une fiche patient commune, un agenda, une liste de tâches partagée |
| **Données personnelles des agents** | Téléphone personnel, comptes rendus d'entretien ou congés dans des fichiers lisibles par des collègues | Chiffrées ; coordonnées personnelles et entretiens sous clés propres, lus par les seules personnes habilitées |
| **Responsabilité** | « Qui a modifié cette cellule ? » sans réponse ; erreur d'un autre attribuée au service | Chaque saisie porte le nom de son auteur et ne peut pas être écrite au nom d'un autre ; une correction garde l'original et son motif |
| **Équité** (congés, heures) | Tableaux modifiables sans trace | Demandes, validations et refus nominatifs et datés |

## 3. La traçabilité des tâches : pour la qualité des soins, pas pour surveiller

Tracer les tâches du service améliore la qualité des soins : ce qui doit être fait est visible pour toute l'équipe, rien ne repose sur la mémoire d'un seul agent, la passation entre les postes est plus sûre, les obligations légales sont respectées. Elle protège aussi les agents : une action faite est prouvée, la charge de travail devient visible et peut appuyer une demande de moyens.

Ce que Tessera **ne fait pas** :

- il ne trace pas les consultations courantes (seules exceptions : le bris de glace pour accéder au dossier d'un patient hors de son service, et la lecture d'un message chiffré, tracées pour protéger les patients) ;
- les rapports d'essai d'un poste ne contiennent aucun nom d'agent et ne sont envoyés à personne  ;
- il ne tient pas d'**historique des connexions**, sauf si l'établissement active cette fonction, livrée désactivée et soumise à votre avis : agent, date, heure et poste, gardés 6 mois, jamais la durée ; l'heure de fin n'est inscrite que sur choix de l'établissement ; lecture par le cadre, le cadre supérieur et le directeur des soins pour leurs services, et par l'administrateur ;
- pour les prescriptions (module livré désactivé), chaque IDE confirme avoir lu un changement de traitement : cette confirmation est nominative, sert la sécurité du patient et ne bloque pas le travail par défaut ;
- il ne mesure ni temps de saisie, ni nombre de clics, ni présence à l'écran ;
- la **mesure d'usage**, prévue pour évaluer le pilote, est **anonyme** : nombre de saisies par module et par semaine et nombre d'agents ayant saisi, jamais leur identité (nombre masqué en dessous de 3 agents) ; elle est désactivée par défaut et soumise à votre avis et à celui du délégué à la protection des données ;
- les données saisies ne sont pas destinées à l'appréciation de la valeur professionnelle : l'établissement peut l'inscrire dans une charte d'utilisation, avec vous (proposition).

## 4. Conditions de travail

- **Formation courte** : 20 à 30 minutes par agent, avec un mode formation sur données fictives.
- **Accessibilité et ergonomie** : améliorations identifiées par l'audit du 15 novembre 2026 faites le 16 novembre (versions 0.79 à 0.81) : en-tête sur une rangée et plus de place pour les tableaux, fenêtres de confirmation de l'outil au lieu de celles du navigateur, contrastes conformes en thème clair et sombre, textes de 12 px au moins ; relevé automatique de tous les écrans selon les critères du référentiel général d'amélioration de l'accessibilité (RGAA) fait le 14 décembre 2026, défauts corrigés (version 0.112.0) ; audit manuel (clavier, lecteur d'écran) encore à faire, idéalement avec un agent volontaire ; retours des agents par le bouton « Signaler ».
- **Mot de passe** : personnel, robuste (une phrase de 7 mots est acceptée) ; clé de sécurité seulement pour les rôles choisis par l'établissement.
- **Panne** : procédure dégradée papier, puis ressaisie avec les heures réelles.

## 5. Points sur lesquels votre avis est attendu

- [ ] Mesure d'usage de l'outil (désactivée par défaut).
- [ ] Données du personnel : congés, formations, heures supplémentaires, entretiens des agents (registre, conservation, frontière avec le dossier administratif ; avec les ressources humaines et le délégué à la protection des données).
- [ ] Charte d'utilisation : usage du journal, absence d'évaluation individuelle fondée sur les traces, information des agents.
- [ ] Traçabilité des consultations des dossiers patients (fonction soumise à avis, livrée désactivée) : l'ouverture d'un dossier patient est tracée au nom de l'agent ; finalité : protection des patients et contrôle des accès, pas l'évaluation du travail ; information des agents avant activation.
- [ ] Modules cliniques et secours pendant une panne du dossier patient informatisé (livrés désactivés) : charge de la reprise dans le DPI, administrations et lectures nominatives, formation des équipes ; exercices de panne ; ouverture nominative de la sauvegarde du DPI.
- [ ] Historique des connexions (livré désactivé) : finalité de sécurité seulement, durée, lecteurs, heure de fin, information des agents avant activation.
- [ ] Conditions du pilote : unité concernée, durée, formation, recueil des retours des agents.

## 6. Documents de référence

Fiche projet (`docs/fiche-projet.md`) ; guide utilisateur (document 06) ; fiche pour les ressources humaines (document 16) ; éléments RGPD (document 05).
