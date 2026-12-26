# Fiche pour la direction juridique — Tessera Santé

*Destinataire : direction des affaires juridiques de l'établissement. Objet : présenter les questions de droit soulevées par Tessera Santé (registre légal, droits des patients et des agents, preuve, conservation, licence, conditions de création), ce que l'outil change par rapport aux fichiers Word et Excel des services, et les points sur lesquels votre avis est attendu. Version du 26 décembre 2026 (Tessera 0.165.0).*

| En bref | |
| --- | --- |
| **Ce que c'est** | Un outil d'organisation d'un service de soins, dont un module suit les mesures d'isolement et de contention (art. L. 3222-5-1 du code de la santé publique) et produit le registre légal, et dont un autre, livré désactivé, prépare les documents des soins sans consentement. |
| **Licence** | Logiciel libre sous licence publique de l'Union européenne (EUPL-1.2), fourni sans garantie ni support commercial. |
| **Données** | Restent dans l'établissement, chiffrées ; aucun prestataire, aucune transmission extérieure. |
| **Ce qui vous est demandé** | Avis sur le statut du registre, la valeur des traces, les communications, la conservation, l'information des proches, la licence et les conditions de création du logiciel (§ 6). |

## 1. Ce que vous cherchez, ce que vous gardez sous votre contrôle

Vous cherchez à sécuriser l'établissement : conformité aux textes, preuve en cas de contentieux, maîtrise des communications, responsabilité. Tessera ne tranche aucune de ces questions à votre place : il les rend explicites et applique les choix de l'établissement.

- **Les règles légales sont documentées** (règles métier du module, validées une à une) et **les choix d'interprétation sont des réglages** de l'établissement, avec une note explicative (déduction des pauses, délai de sept jours, désignation du juge, passage en soins somatiques).
- **Les données restent la propriété et sous la responsabilité de l'établissement**, sur son infrastructure.
- **L'outil est une aide** : les décisions restent médicales, judiciaires ou administratives ; l'outil calcule, rappelle et trace.

## 2. Ce qui change par rapport aux fichiers Word et Excel sur le partage

| Question juridique | Fichiers Word et Excel sur un partage | Tessera Santé |
| --- | --- | --- |
| **Preuve d'une action** (information du juge, des proches, surveillance) | Cellule modifiable sans trace, auteur inconnu, date incertaine | Saisie nominative, horodatée, **signée par la clé de son auteur**, jamais effacée ; correction et annulation tracées avec motif ; historique complet |
| **Respect des délais légaux** | Calcul manuel ; erreur de formule invisible | Calcul documenté et testé ; alertes avant l'échéance ; méthode prudente retenue en cas de doute |
| **Registre** (art. L. 3222-5-1) | Reconstitué, complétude incertaine | Produit à partir des saisies ; version pour communication |
| **Communication de documents administratifs** (code des relations entre le public et l'administration, CRPA ; commission d'accès aux documents administratifs, CADA) | Occultations faites à la main | Version du registre préparée pour la communication |
| **Droit d'accès des patients** (art. 15 du RGPD ; art. L. 1111-7 du code de la santé publique pour le dossier médical, qui reste dans le DPI) | Recherche manuelle dans des fichiers dispersés | Export par patient, module par module, avec vérification des informations concernant un tiers |
| **Confidentialité, secret professionnel** | Fichiers lisibles par toute personne ayant des droits sur le dossier | Chiffrement ; lecture réservée aux rôles habilités |
| **Conservation et effacement** | Fichiers conservés sans règle | Durées réglables ; journal en ajout seul ; effacement des données échues après une archive chiffrée (fonction soumise à avis, livrée désactivée) |

## 3. La traçabilité des tâches, une sécurité juridique

La traçabilité informatisée des tâches d'un service améliore la qualité des soins : ce qui doit être fait est rappelé, ce qui a été fait est daté. Elle constitue aussi, pour l'établissement, une **preuve organisée** de la diligence des équipes : respect des délais de communication au juge, information des proches, surveillance, contrôles. À l'inverse, elle révèle les manquements : c'est sa raison d'être en matière de qualité, et un point à expliquer aux équipes (usage du journal : document 19).

## 4. Points de droit propres au module Isolement et contention

- **Désignation du juge** : depuis le 1er septembre 2024, le texte désigne le magistrat du siège du tribunal judiciaire ; l'appellation affichée est réglable (« juge » par défaut, « JLD » conservé au choix).
- **Délai de sept jours** (art. L. 3222-5-1, II ; Cass., avis, 6 mars 2024, n° 23-70.017) : pour l'isolement, après deux décisions de maintien, l'outil compte le délai aussi depuis la précédente décision du juge et retient l'échéance la plus proche ; un message type au greffe du tribunal, intégré à l'outil, permet de faire confirmer le point de départ (heure de l'ordonnance, de sa notification ou de sa réception).
- **Nouvelle mesure dans les 48 heures après une mainlevée** : signalée, avec rappel des éléments nouveaux exigés.
- **Information des proches** : portée pratique de la décision n° 2024-1127 QPC pour les majeurs protégés (tuteur ou curateur), à confirmer.
- **Pauses** (levées temporaires) : déduction ou non de leur durée, à décider par l'établissement.

## 4 bis. Points de droit propres au module Documents légaux (0.164.0, livré désactivé)

Tessera calcule et rappelle ; il n'envoie rien et ne décide rien. Règles relues le 26 décembre 2026 dans le code de la santé publique en vigueur (lien en fin de document).

| Sujet | Règle appliquée | À confirmer |
| --- | --- | --- |
| **Contrôle du juge** (art. L. 3211-12-1) | Saisine dans les 8 jours, décision dans les 12 jours depuis l'admission ou la réintégration ; puis tous les 6 mois, saisine 15 jours avant | Compte du huitième jour. **Expertise ordonnée par le juge** avant la fin du délai : une fois notée, l'échéance est prolongée jusqu'à 14 jours après l'ordonnance, ou jusqu'à la date fixée par le juge ; elle n'est jamais raccourcie (première décision et contrôle des 6 mois). Lecture à confirmer |
| **Certificats mensuels**, demande d'un tiers et péril imminent (art. L. 3212-7) | Trois derniers jours de chaque période d'un mois, comptée depuis la décision de maintien, ou depuis l'admission (réglage) | Point de départ (Cass. 1re civ., 20 mars 2024, n° 22-21.919, connu seulement par une chronique) |
| **Soins sur décision du préfet** (art. L. 3213-3, L. 3213-4) | Certificat dans le mois, puis au moins chaque mois ; arrêtés attendus à 1 mois, 4 mois, puis tous les 6 mois | Date des arrêtés : celle du préfet fait foi |
| **Information du préfet** (loi n° 2026-667 du 27 juillet 2026) | Admission et levée : toujours proposées. Changement de forme et sortie non accompagnée (48 heures avant) : **réglage désactivé par défaut** | **Date d'application dans l'établissement. Le texte est en vigueur depuis le 29 juillet 2026.** Les permissions de l'Agenda ne comportent pas cette étape |
| **Notification des droits** (art. L. 3211-3) | Modèle fourni avec les droits de la liste légale, règlement intérieur compris (ajouté le 26 décembre 2026) | Relecture du modèle ; un modèle déjà remplacé par l'établissement est à compléter à la main |
| **Signature** | Le psychiatre avant le directeur ; sur papier ou dans Tessera (pas une signature électronique qualifiée) | Valeur de cette signature ; certificat signé par un interne ; **délégation de signature** : une délégation générale ne suffit pas pour saisir le juge (Cass. 1re civ., 13 novembre 2025, n° 24-18.680) |

**Décisions récentes utiles à l'isolement et à la contention**, lues dans un panorama d'avocat et non dans les arrêts :

- au-delà des 12 premières heures, deux évaluations par vingt-quatre heures, pas nécessairement une par tranche de 12 heures (Cass. 1re civ., 24 septembre 2025, n° 24-15.779) ;
- l'**identité** du proche informé du renouvellement et son **lien** avec le patient doivent figurer au dossier (9 avril 2025, n° 23-23.219) : le champ de Tessera demande maintenant les deux ;
- la requête du directeur doit être accompagnée des décisions d'isolement des psychiatres, sinon elle est irrecevable (13 novembre 2025, n° 24-15.925) : Tessera liste les pièces, mais ces décisions sont à joindre à la main depuis le dossier informatisé.

## 5. Licence et conditions de création

- **Licence EUPL-1.2** : chaque établissement peut utiliser, étudier, adapter et redistribuer le logiciel ; absence de garantie ; compatibilité avec la politique de l'établissement en matière de logiciels libres à confirmer.
- **Conditions de création** : Tessera Santé a été développé par le porteur (faisant fonction cadre de santé) chez lui, sur son temps personnel et avec ses propres moyens (quelques consultations et essais sur un poste de l'établissement). Le module Isolement et contention reprend la logique de calcul d'un classeur Excel que le porteur a créé au travail et qu'utilise aujourd'hui son service ; ce classeur n'a pas été publié. Une **annexe descriptive à la fiche projet** retrace ces conditions ; la qualification des droits qui en découlent vous revient.

## 6. Points sur lesquels votre avis est attendu

- [ ] Statut du registre produit par Tessera (support officiel ou articulation avec le registre existant) ; version communiquée au titre du CRPA.
- [ ] Valeur probante des saisies signées et du journal ; conservation des registres (contrôles, bris de glace).
- [ ] Durée de conservation du registre d'isolement et de contention (fonction d'effacement soumise à avis, livrée désactivée, 0.103.0 : durée propre au registre, « non fixée » par défaut, aucun effacement tant qu'elle ne l'est pas ; archive chiffrée écrite avant tout effacement).
- [ ] Point de départ du délai de sept jours (avec le greffe) ; acceptation du décompte au format CSV par le greffe.
- [ ] Information des proches des majeurs protégés (décision n° 2024-1127 QPC).
- [ ] Droit d'accès : exclusion des informations concernant un tiers ; données des modules arrêtés.
- [ ] Licence EUPL-1.2 et conditions de création du logiciel (annexe à la fiche projet).
- [ ] Liste des codes CIM : conditions d'utilisation du fichier officiel par l'établissement (licence CC BY-NC-ND 3.0 IGO indiquée par l'Agence du numérique en santé, droits de l'Organisation mondiale de la santé) ; Tessera ne la fournit pas, l'établissement l'importe.
- [ ] Modules cliniques, dont les prescriptions pendant une panne du dossier patient informatisé (DPI) : valeur des saisies avant leur reprise dans le DPI, durée de conservation, communication au patient (données de tiers, textes réservés). Position de l'auteur : le module Prescriptions et surveillance **n'est pas un dispositif médical**. Il n'a pas de finalité médicale propre : ni contrôle de dose, d'interaction, d'allergie ou de contre-indication (fonctions visées par l'arrêt de la Cour de justice de l'Union européenne du 7 décembre 2017, affaire C-329/16), ni dose calculée d'après le patient, ni recommandation. Trois fonctions à connaître pour votre lecture, car elles comparent ou calculent : le rappel des seuils écrits par le prescripteur, le blocage d'une prise qui ne respecte pas l'intervalle ou le maximum qu'il a prescrits, la conversion d'un débit de perfusion avec sa formule affichée.
- [ ] Copie chiffrée de la sauvegarde du DPI (fonction livrée désactivée) : droit de la copier au regard du contrat avec l'éditeur du DPI.
- [ ] Prescriptions écrites pendant un incident sous un compte provisoire, avant sa validation par l'administrateur : valeur, vérification de l'identité et de la qualité du prescripteur.
- [ ] Suivi social : secret professionnel du service social et partage avec l'équipe de soins.
- [ ] Documents légaux : chaque ligne « À confirmer » du § 4 bis ; délai de remise des pièces au greffe ; textes des modèles ; convention d'usage de PLEX, plateforme d'échange du ministère de la Justice.
- [ ] Continuité : clause sur la reprise du projet et niveau de service attendu (document 21).
- [ ] Usage de GitHub Pages pendant le pilote (conditions d'utilisation du service ; seul le code y est servi).

## 7. Documents de référence

Fiche projet et son annexe ; règles métier du module Isolement et contention (`docs/consignes-isocont.md`) ; guide du module (document 12) ; éléments RGPD (document 05).

---
*Sources du § 4 bis, consultées le 26 décembre 2026 : [Légifrance, code de la santé publique, modalités de soins psychiatriques](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006072665/LEGISCTA000006155032/) ; [panorama de jurisprudence 2025 en matière de soins sans consentement](https://consultation.avocat.fr/blog/remy-schmitt/article-2979079-panorama-de-jurisprudence-en-matiere-de-soins-sans-consentement-en-2025.html).*
