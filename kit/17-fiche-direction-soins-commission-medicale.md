# Fiche pour la direction des soins et la commission médicale — Tessera Santé

*Destinataires : directeur des soins, cadres supérieurs de santé, président de la commission médicale d'établissement (CME) et chefs de pôle. Objet : ce que Tessera Santé apporte à la qualité et à la sécurité des soins, en particulier pour l'isolement et la contention, ce qu'il change par rapport aux fichiers Word et Excel des services, et les décisions attendues. Présentation générale : fiche projet (`docs/fiche-projet.md`). Version du 26 décembre 2026 (Tessera 0.165.0).*

| En bref | |
| --- | --- |
| **Finalité** | Outiller l'organisation d'un service de soins là où le dossier patient informatisé (DPI) ne le fait pas : suivi légal de l'isolement et de la contention, agenda et tâches du service, suivi médical, transmissions organisationnelles, contrôles. |
| **Place du DPI** | Le DPI reste la référence clinique : prescription, observation, surveillance clinique. Tessera n'émet aucune recommandation clinique et n'est pas un dispositif médical, module Prescriptions et surveillance compris : il rappelle ce que le prescripteur a écrit, sans contrôler ni proposer de dose. |
| **Données cliniques** | Développées (feuille de staff, notes, prescriptions et surveillance, transmissions, observations médicales, suivi social) mais **désactivées par défaut**, activables fonction par fonction et service par service, après les avis prévus. |
| **Décisions attendues** | Poursuite du projet, périmètre du pilote, statut du registre, données cliniques, réglages par défaut (§ 6). |

## 1. Ce que vous cherchez, ce que vous gardez sous votre contrôle

Vous répondez de la qualité et de la sécurité des soins, du respect des droits des patients et de l'organisation des équipes. Tessera vous laisse les choix structurants :

- **modules et fonctions activés service par service** ; les fonctions sensibles (données cliniques, bris de glace) sont livrées désactivées et rangées dans l'onglet « Validations » ;
- **règles de l'établissement en réglages** : délais d'alerte du suivi médical, désignation des patients dans l'agenda, déduction ou non des pauses, méthode de calcul du délai de sept jours, désignation du juge, alertes de l'établissement ;
- **indicateurs** produits à partir des saisies, sans ressaisie (rapport annuel, cumuls, échéances hors délai).

## 2. Ce qui change par rapport aux fichiers Word et Excel des services

| Besoin | Fichiers Word et Excel sur un partage | Tessera Santé |
| --- | --- | --- |
| **Échéances légales de l'isolement et de la contention** | Calcul manuel ou classeur à macros ; erreur de formule invisible ; fichier verrouillé quand deux soignants y saisissent | Échéances de l'information et de la saisine du juge calculées automatiquement (cumul sur 15 jours, mesures longues, délai de sept jours depuis la décision), couleurs d'alerte, plusieurs postes en même temps |
| **Registre légal** (art. L. 3222-5-1 du code de la santé publique) | Ressaisi ou reconstitué en fin d'année ; complétude incertaine | Produit à partir des saisies, par service et par année ; version pour communication ; trame du rapport annuel |
| **Information des proches** | Notée ou non selon les habitudes | Rappel cycle par cycle, avec l'échéance |
| **Qui suit qui** | Médecin de première ligne et référents dans des tableaux disparates | Fiche patient commune : médecins de 1re et 2e ligne, référents ; patients par médecin |
| **Organisation du service** | Plannings, check-lists et consignes sur papier ou dans des fichiers multiples | Agenda, tâches et check-lists, alertes, accompagnements, permissions, transmissions organisationnelles |
| **Fiabilité de l'information** | Version du fichier incertaine ; modification sans trace | Saisies nominatives, horodatées, signées, jamais effacées ; corrections avec motif |
| **Confidentialité** | Fichiers lisibles par toute personne ayant des droits sur le dossier | Chiffrement ; chaque agent ne lit que les modules de son rôle |

## 3. La traçabilité informatisée des tâches, au service de la qualité des soins

Tracer les tâches d'un service, ce n'est pas ajouter de l'administratif : c'est rendre visible ce qui doit être fait, par qui et pour quand, et garder la preuve de ce qui a été fait.

- **Sécurité des patients** : une échéance légale, une surveillance, une information des proches, une check-list de sortie ou un contrôle de chambre de soins intensifs (CSI) qui n'ont pas été faits apparaissent en alerte au lieu de passer inaperçus.
- **Continuité entre les équipes** : les tâches, alertes et transmissions organisationnelles se transmettent d'un poste à l'autre sans dépendre de la mémoire ni d'un cahier.
- **Respect des droits des patients** : le contrôle du juge, l'information des proches et le registre reposent sur des données fiables et datées.
- **Démarche qualité et certification** : la traçabilité est exploitable pour les revues de pertinence, l'analyse des événements indésirables, les évaluations de pratiques et la préparation de la certification par la Haute Autorité de santé (HAS) ; les indicateurs se produisent sans ressaisie.
- **Moins de charge** : la liste des patients s'importe du DPI ; les décomptes destinés au juge se produisent en un clic.

## 4. Points de vigilance

- **Double saisie avec le DPI** : Tessera se limite à ce que le DPI ne fait pas ou fait mal ; les données cliniques ne doivent être activées que si elles comblent un manque réel.
- **Statut du registre** : l'utilisation du registre produit par Tessera comme support officiel relève d'une décision de l'établissement.
- **Bris de glace** (accès à un patient non présent dans son service) : justifié, limité à la fin du poste, tracé, relu chaque mois par le cadre ; garanti par l'application et la traçabilité, pas par une clé par patient (choix du porteur).
- **Délai de sept jours** : calcul recommandé (compté aussi depuis la précédente décision du juge, échéance la plus proche retenue) ; un message type au greffe du tribunal permet de faire confirmer le point de départ.
- **Identité des patients** (0.102.0) : fiche conforme au référentiel national d'identitovigilance (RNIV) : nom de naissance, premier prénom de naissance, date de naissance, sexe, avec le nom et le prénom utilisés en complément ; statut de l'identité (provisoire, récupérée, validée, qualifiée), repris du DPI, sans matricule INS ni appel au téléservice ; repères « identité douteuse », « homonyme » et doublons possibles.
- **Traçabilité des consultations** (fonction soumise à avis, livrée désactivée, 0.101.0) : qui a ouvert quel dossier patient, registre lu par le cadre, le cadre supérieur et le directeur des soins par défaut.
- **Audit du 15 novembre 2026** : sécurité, droit, fonctionnalités et ergonomie ; les points bloquants avant toute donnée réelle sont corrigés.

## 4 bis. Panne du DPI et modules cliniques (décembre 2026, livrés désactivés)

Lors d'une panne du dossier patient informatisé, le mode **Secours du DPI** ouvre les modules que vous avez choisis ; à son arrêt, la liste de ce qui reste à ressaisir dans le DPI est suivie jusqu'à sa validation par le cadre ou l'administrateur. Vous pouvez aussi laisser un module ouvert en permanence, service par service.

| Module | Règles à connaître avant de décider |
| --- | --- |
| **Prescriptions et surveillance** | Un médecin seul fait une prescription médicale ; l'IDE agit dans son rôle propre, sur la liste IDE de l'établissement ou par un protocole dont il donne la référence ; l'aide-soignant valide les soins que la liste lui ouvre. Aucune validation en avance (1 heure au plus, réglable). **Aucun contrôle de dose, d'interaction ni d'allergie** : Tessera compare seulement à ce qu'a écrit le prescripteur (seuils d'appel, intervalle, maximum sur 24 heures) et convertit les débits en montrant la formule. Les allergies ne figurent pas dans Tessera. |
| **Transmissions** | Transmissions ciblées ; cibles et actions dans des listes réglables ; une transmission ne se modifie pas, elle se rectifie avec un motif. |
| **Observations médicales** | Écrites par les médecins. Un bon somatique est émis par un IDE, un médecin ou le cadre, conclu par un médecin ; **il ne remplace pas l'appel au médecin de garde**. |
| **Suivi social** | Écrit par le service social (rôle à créer) ; un texte peut lui être réservé. |

**Si le réseau tombe aussi** (0.144.0, désactivé par défaut) : plusieurs postes d'un service peuvent continuer et s'échanger leurs saisies. Règle proposée : **un patient n'est suivi que sur un poste** pour ses traitements. Sa reprise sur un autre poste demande un motif et la vérification de ce qui a déjà été donné. Cette règle réduit le risque de double administration ; elle ne remplace pas la vigilance de l'équipe.

**Comptes provisoires** (0.147.0, livrés désactivés) : pendant un incident, le cadre crée le compte d'un médecin, interne, infirmier, aide-soignant ou secrétaire qui n'en a pas, après avoir vérifié son identité. Un médecin provisoire peut prescrire. L'administrateur valide ou refuse ensuite. Pour le moment, un interne a les mêmes droits qu'un médecin.

**Sauvegarde du DPI lisible dans Tessera** (0.154.0, livrée désactivée) : pendant un incident, par les rôles que vous désignez ; chaque ouverture est tracée.

**Exercices de panne** (0.157.0) : rappel tous les 180 jours (réglable) et court bilan : durée, saisies reprises, difficultés, suites.

**Unité** : déplacement d'un patient sur la vue des chambres, permissions, admission saisie dans Tessera (en double avec le logiciel d'admission, faute de lien pour l'instant) ; ouverts aux IDE, secrétaires et cadres.

## 4 ter. Documents légaux et information médicale (décembre 2026, livrés désactivés)

**Documents légaux** (guide : document 23). Tessera calcule les échéances des certificats, décisions et saisines, et prépare les documents d'après vos modèles. Il n'envoie rien : l'envoi est noté.

- La secrétaire prépare ; le médecin écrit la partie médicale, ou la relit si elle a été tapée sous sa dictée ; le psychiatre signe avant le directeur.
- Le signataire est réglable pour chaque document (psychiatre, tout médecin, contreseing).
- Les décisions et réévaluations médicales de l'isolement et de la contention restent à prendre dans le dossier informatisé. Rappel : au-delà des 12 premières heures d'isolement, le texte demande deux évaluations par vingt-quatre heures.

**Information médicale** (guide : document 24). Tessera prépare le recueil pour le département d'information médicale : dépendance cotée par les infirmiers, diagnostics codés par les médecins, séquences calculées. Il peut être limité à l'isolement et à la contention. Les fichiers officiels n'ont pas encore été essayés avec les logiciels de contrôle de l'Agence technique de l'information sur l'hospitalisation (ATIH).

## 5. Démarche proposée

Présentation, avis du service informatique, du responsable de la sécurité informatique et du délégué à la protection des données, installation, pilote de un à deux mois dans une unité en parallèle des outils actuels (comparaison des échéances), bilan, puis extension module par module.

## 6. Décisions attendues

- [ ] Poursuite du projet et périmètre du pilote (proposé : Patients, Isolement et contention, Agenda du service).
- [ ] Reconnaissance du registre produit par Tessera comme support du registre légal, ou articulation avec le registre existant.
- [ ] Données cliniques du séjour, accès réglable aux données cliniques et bris de glace : activation ou non, services concernés (avec le délégué à la protection des données et le responsable de la sécurité informatique ; analyse d'impact).
- [ ] Rôle « médecin » quand les médecins utiliseront Tessera ; droits par défaut du suivi médical (présences : secrétaire et cadre ; entretiens : IDE et cadre) ; délais d'alerte selon la durée d'hospitalisation.
- [ ] **Secours du DPI** : place dans la procédure dégradée de l'établissement ; modules ouverts pendant une panne ; qui active, qui arrête, qui valide la reprise ; rythme des exercices (180 jours proposés).
- [ ] **Plusieurs postes sans réseau** : règle « un patient, un poste », conditions de reprise d'un patient, alerte après 30 minutes sans nouvelles.
- [ ] **Comptes provisoires** : fonctions permises, contrôle de l'identité par le cadre, délai de 7 jours.
- [ ] **Copie de la sauvegarde du DPI** : activation, rôles lecteurs (aides-soignants compris ou non).
- [ ] **Prescriptions et surveillance**, avec le pharmacien et la commission médicale : qui prescrit quoi (rôle propre, liste IDE, protocoles) ; listes à importer (livret de la pharmacie, dispositifs médicaux) ; soins ouverts aux aides-soignants ; fenêtre de validation et délai de retard (1 heure) ; règles bloquantes d'intervalle et de maximum ; conversions de débit ; unité de la glycémie ; lignes de la pancarte et correction de la température selon le lieu de prise (désactivée).
- [ ] **Transmissions, observations, suivi social** : listes (cibles, actions, natures, motifs, démarches), heures des équipes, circuit des bons somatiques avec le médecin de garde, partage des informations sociales avec l'équipe, double saisie avec le DPI.
- [ ] **Documents légaux**, avec le bureau des soins sans consentement : circuit des signatures et des envois, signataire de chaque document, certificat joint à la saisine en isolement et en contention, valeur d'un certificat signé par un interne (avec la direction juridique).
- [ ] **Information médicale**, avec le médecin de l'information médicale : périmètre (tout, ou isolement et contention seulement), qui code les diagnostics, correspondances des modes légaux et de sortie, double saisie avec le DPI.
- [ ] **Saisies d'un poste retiré** : relecture par l'IDE ou le cadre.
- [ ] **Bris de glace** : liste des motifs proposés.
- [ ] **Unité**, avec le bureau des entrées : admission et sorties saisies dans Tessera, modes de sortie, traits d'identité obligatoires.
- [ ] Agenda : identité des patients affichée par défaut (proposé : initiales) ; délais de validation des permissions pour les soins sans consentement (proposé : 24 h).
- [ ] Isolement et contention : déduction des pauses, méthode du délai de sept jours (méthode recommandée par défaut), formulation des alertes, règle en cas de passage en soins somatiques.
- [ ] Contrôles : check-list des CSI (fournie par le porteur) ; listes des contrôles périodiques (chariot d'urgence, réfrigérateur à médicaments, sac d'urgence) et seuils de température, avec la pharmacie et le référent du matériel d'urgence.
- [ ] Audits internes : grilles de l'établissement (circuit du médicament, isolement et contention) à substituer aux grilles proposées ; activation de l'audit de la tenue du dossier (fonction soumise à avis, avec le délégué à la protection des données) ; plans d'action, prévus plus tard.
- [ ] Identité des patients, avec la **cellule d'identitovigilance** : affichage selon le RNIV (proposé : activé ; désactivé par défaut dans l'outil), création des fiches (libre, IPP obligatoire ou import du DPI seulement), règle des homonymes (une lettre d'écart à partir de 5 lettres), reprise du statut de l'identité depuis l'export du DPI.
- [ ] Traçabilité des consultations : activation et rôles lecteurs (avec le délégué à la protection des données).
- [ ] Désignation de l'administrateur fonctionnel et des détenteurs des clés de secours.

## 7. Documents de référence

Fiche projet ; guide du module Isolement et contention (document 12) ; guide pratique IDE et AS (document 08) ; éléments RGPD (document 05) ; travail hors réseau et mode secours (document 10).
