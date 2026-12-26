# Fiche pour le délégué à la protection des données — Tessera Santé

*Destinataire : délégué à la protection des données (DPO, référent RGPD) de l'établissement. Objet : présenter les traitements de Tessera Santé, ce qu'ils changent par rapport aux fichiers Word et Excel rangés aujourd'hui sur les partages du réseau, et les points sur lesquels votre avis est attendu. Version du 26 décembre 2026 (Tessera 0.165.0).*

| En bref | |
| --- | --- |
| **Ce que c'est** | Un outil d'organisation d'un service de soins (suivi légal de l'isolement et de la contention, agenda, tâches, équipe, documents…), fait d'un socle commun et de modules activés service par service. Logiciel libre (licence EUPL-1.2), sans serveur ni prestataire. |
| **Où sont les données** | Dans un dossier du réseau de l'établissement, **chiffrées sur le poste** avant d'y être écrites. Aucune donnée n'est envoyée à l'extérieur : la page ne peut ouvrir aucune connexion. |
| **Ce que l'outil ne fait pas** | Il ne remplace pas le dossier patient informatisé (DPI), qui reste la référence clinique. Les données cliniques (feuille de staff, notes) sont **désactivées par défaut** et ne s'activent que sur décision de l'établissement, après votre information. |
| **Ce qui vous est demandé** | Un avis sur les traitements (un par module), la préparation de l'analyse d'impact (AIPD), les durées de conservation et les fonctions soumises à avis. **Aucune donnée réelle avant votre avis et celui du service informatique.** |

## 1. Ce que vous cherchez, ce que vous gardez sous votre contrôle

Votre rôle est de vérifier que chaque traitement a une finalité claire, ne collecte que le nécessaire, protège les données, respecte les droits des personnes et figure au registre. Tessera a été construit pour que ces vérifications soient possibles et que vos décisions soient appliquées par l'outil lui-même :

- **chaque module est un traitement distinct**, avec sa fiche de registre proposée (document 05 du kit) ;
- **les fonctions qui demandent votre avis sont livrées désactivées** (données cliniques, prescriptions, transmissions, observations médicales, suivi social, secours du DPI, documents légaux, information médicale, historique des connexions, bris de glace, entretiens des agents, formations, heures supplémentaires, mesure d'usage) et rangées par interlocuteur dans l'onglet « Validations » de l'administration ; les **données cliniques et les données du personnel** exigent au minimum de vous avoir informé avant leur activation sur des données réelles ;
- un avis négatif rendu en cours de pilote **désactive la fonction** : les données déjà saisies sont masquées, conservées, reprises dans l'export du droit d'accès, puis purgeables à la fin de leur durée de conservation ;
- chaque changement d'état d'une fonction est inscrit au journal avec sa date, son auteur et sa référence (votre avis, par exemple).

## 2. Ce qui change par rapport aux fichiers Word et Excel sur le partage

Aujourd'hui, les services suivent une partie de leur organisation dans des tableaux Excel et des documents Word rangés sur des partages réseau : suivi des mesures d'isolement, listes de patients avec leurs référents, plannings, fiches d'entretien des agents, comptes rendus de réunion. Ces fichiers contiennent souvent des données de santé ou des données du personnel.

| Exigence du RGPD | Fichiers Word et Excel sur un partage | Tessera Santé |
| --- | --- | --- |
| **Confidentialité** (art. 32) | Lisibles par toute personne qui a des droits sur le dossier, y compris les comptes techniques et les administrateurs du serveur ; un fichier copié sur une clé USB ou envoyé par courriel est lisible partout | Chiffrement AES-256 sur le poste ; **un droit = une clé** : sans rôle dans un module, un agent ne peut pas en lire les données, même avec un accès au dossier ; un fichier copié reste illisible |
| **Minimisation** (art. 5) | Colonnes ajoutées au fil du temps, copies multiples du même tableau, informations cliniques glissées dans des fichiers d'organisation | Champs définis par module ; fiche patient commune au lieu de copies ; rappel « aucune donnée clinique » dans les modules d'organisation ; identité des patients réduite aux initiales dans l'agenda par défaut |
| **Limitation de la conservation** | Fichiers gardés indéfiniment, faute de savoir qui les a créés et pourquoi ; anciennes versions dispersées | Durées réglables par donnée ; exports purgés après 31 jours par défaut ; données d'une fonction désactivée purgeables à la fin de leur durée |
| **Intégrité, exactitude** | Modification ou suppression d'une ligne sans trace ; « dernière modification par » seul indice ; fichier corrompu ou verrouillé quand deux postes l'ouvrent | Journal en ajout seul : chaque saisie est **nominative, horodatée, signée par son auteur**, jamais effacée ; corrections et annulations sont elles-mêmes tracées avec leur motif ; plusieurs postes saisissent en même temps sans perte |
| **Droits des personnes** (art. 15 à 21) | Recherche manuelle du nom dans tous les fichiers, sans certitude d'exhaustivité | **Export du droit d'accès** d'un patient, module par module, y compris les modules arrêtés, avec vérification élément par élément (information concernant un tiers, échange interne) |
| **Registre** (art. 30) | Traitements souvent absents du registre, car non identifiés | Un traitement par module, fiche proposée ; données ajoutées par l'établissement à inscrire avant usage |
| **Habilitations** | Droits accordés au dossier entier, rarement revus ; un agent parti garde l'accès tant que son compte n'est pas fermé | Comptes nominatifs, rôles par module et par service, comptes temporaires datés ; au retrait d'un droit, nouvelle clé : l'agent retiré ne lit plus les saisies suivantes |
| **Sécurité des accès** | Mot de passe du réseau seul ; mots de passe Office partagés quand un fichier est protégé | Mot de passe personnel conforme à la recommandation de la CNIL (délibération n° 2022-100) ; clé de sécurité exigible en plus pour les rôles choisis ; verrouillage après inactivité |

## 3. La traçabilité informatisée des tâches, au service de la qualité des soins

Le cœur de Tessera est la traçabilité des actions d'un service : échéances légales des mesures d'isolement et de contention, information des proches, tâches et check-lists de l'équipe, alertes, accompagnements, contrôles. Pour vous, cette traçabilité a deux faces :

- **elle protège les patients** : une échéance de communication au juge, une information des proches, une surveillance ou un contrôle qui ne sont pas faits apparaissent, au lieu de rester invisibles dans un tableau ; le registre légal se produit sans ressaisie ;
- **elle concerne aussi les agents** : chaque saisie porte le nom de son auteur. Tessera ne trace pas les consultations courantes (sauf le bris de glace et la lecture d'un message chiffré), la mesure d'usage est désactivée par défaut, et l'établissement peut fixer par écrit que le journal ne sert pas à l'évaluation individuelle. Ce point est présenté aux représentants du personnel (document 19).

## 4. Garanties techniques utiles à votre analyse

- **Pas d'hébergeur** : les données restent sur l'infrastructure de l'établissement ; la certification d'hébergeur de données de santé (HDS) ne devrait pas s'appliquer, sous réserve de votre qualification avec le service informatique.
- **Aucune connexion sortante** : politique de sécurité du contenu `connect-src 'none'` ; aucun script ni service extérieur.
- **Fichiers importés** (export du DPI, registre) : lus dans le navigateur, jamais copiés sur le partage.
- **Saisies falsifiées** : une saisie altérée, écrite au nom d'un autre agent ou hors des droits de son auteur est écartée sur tous les postes et signalée à l'administrateur.
- **Exports** (PDF, CSV) : seule sortie en clair ; rangés dans un dossier dédié, tracés, purgés après 31 jours par défaut.
- **Traçabilité des consultations** (fonction soumise à avis, livrée désactivée, 0.101.0) : l'ouverture d'une fiche patient, des mesures d'isolement et de contention, des données cliniques d'un séjour et les exports au nom d'un patient sont tracés (date, agent, patient, écran, mention « hors de ses services »). Registre lisible par les rôles choisis par l'établissement (cadre, cadre supérieur, directeur des soins par défaut), traces chiffrées, purgées par mois entiers à la fin de leur durée (5 ans par défaut, réglable).
- **Conservation et effacement** (fonction soumise à avis, livrée désactivée, 0.103.0 à 0.106.0) : une durée par type de donnée (patients, registre d'isolement et de contention, organisation du service, audits, documents, congés et absences, heures, formations, entretiens), « non fixée » par défaut. L'administrateur lance l'effacement des données échues ; une **archive chiffrée** est écrite avant (code d'ouverture affiché une fois, à garder sous scellé), puis chaque fichier effacé est déclaré au journal. Un séjour ou une mesure en cours n'est jamais effacé ; une donnée qui concerne aussi un patient non échu est gardée. **Attention** : la messagerie a déjà une durée (12 mois par défaut), qui devient effaçante dès l'activation.
- **Identifiants de connexion** masqués dans le coffre (0.104.0).
- **Consultation tracée d'un message** : son motif n'est lu au journal que par son auteur, l'administrateur, le directeur des soins et les rôles habilités à consulter (0.112.2, 0.114.1).
- **Modules cliniques** (0.132.0 à 0.141.0, livrés désactivés) : chaque module a sa clé et sa fonction soumise à avis ; il peut n'être ouvert que **pendant une panne du DPI**, puis se referme une fois la reprise validée ; les saisies ne s'effacent pas, elles se corrigent avec leur trace.
- **Copies pour les pannes** (0.142.0 à 0.157.1, facultatives) : copie chiffrée sur des postes désignés, qui peut être **limitée aux services utiles** (patient sorti retiré après 7 jours, réglable) ; échanges chiffrés entre postes sans réseau ; copie complète sur deux clés USB et copie de la sauvegarde du DPI, **livrées désactivées** et soumises à votre avis. Les exports en clair ne sont jamais copiés.
- **Documents légaux** (module livré désactivé, 0.164.0) : certificats, décisions et saisines préparés dans Tessera. Le contenu médical est écrit par le médecin, ou tapé par la secrétaire sous sa dictée puis relu avant signature. L'envoi au préfet d'un certificat concernant des soins à la demande d'un tiers ou en péril imminent est bloqué : il ne reçoit que l'identité et la situation administrative. Tessera n'envoie rien.
- **Information médicale** (module livré désactivé, 0.160.0 à 0.163.0) : fichiers sans nom ni prénom, mais avec l'IPP (identifiant permanent du patient), le numéro de séjour, la date de naissance et les diagnostics **en clair** ; enregistrés sur le poste de l'agent, à remettre par la voie prévue par l'établissement, puis à supprimer.
- **Historique des connexions** (fonction livrée désactivée, 0.158.0) : agent, date et heure, poste, type de dossier, version. Jamais de durée ; heure de fin seulement si l'établissement le choisit. Gardé 6 mois (1 à 12), lu par le cadre, le cadre supérieur et le directeur des soins pour les agents de leurs services, et par l'administrateur.
- **Analyse de la sauvegarde du DPI** (0.159.0) : page à part, sans aucune connexion, qui décrit la structure des fichiers avec lettres et chiffres masqués. Limite : un nom de famille identique à un mot du soin resterait lisible ; relire le rapport avant de le transmettre.
- **Rapports d'essai** : sans nom de patient, d'agent, de poste ni de serveur, jamais envoyés.

## 5. Limites à connaître

- Le contrôle des rôles se fait sur le poste, sans serveur. Entre modules, la séparation est cryptographique ; **entre services d'un même module**, elle repose sur l'interface : un agent du module techniquement compétent pourrait lire les données d'un autre service du même module, sans pouvoir y écrire hors de ses droits ni effacer la trace de ses saisies.
- La consultation d'une fiche n'est tracée que si l'établissement active la traçabilité des consultations ; seule l'application trace (un détenteur de clé qui lirait les fichiers directement ne laisserait pas de trace).
- Après un effacement, les sauvegardes du service informatique, le dossier de secours copié par robocopy et l'historique du coffre gardent leurs copies jusqu'à leur propre rotation.
- Un fichier exporté ou imprimé sort du chiffrement ; le plan de soins imprimé sur 24 heures est nominatif.
- « Réservée au pôle » et « réservé au service social » masquent un texte à l'écran, sans clé distincte.
- Un poste ou une clé USB volés emportent des données chiffrées ; un fichier retiré d'un disque n'est pas effacé physiquement (chiffrement du disque) ; une donnée effacée reste sur une clé jusqu'à son remplacement.
- Un document de la sauvegarde du DPI que Tessera ne sait pas afficher est téléchargé en clair sur le poste.
- La perte simultanée de tous les moyens de déverrouillage rend les données irrécupérables (contrepartie d'un chiffrement effectif) : deux clés d'administration et un code de secours sous scellé y répondent.

## 6. Points sur lesquels votre avis est attendu

- [ ] Fiches du registre des traitements, une par module (document 05) ; inscription des données ajoutées par l'établissement.
- [ ] Analyse d'impact : nécessité (liste de la CNIL), périmètre, gravité et vraisemblance des risques.
- [ ] Durées de conservation : réservations de véhicules, instantanés de la Vue d'ensemble, registres des contrôles et des bris de glace, audits internes, exports (31 jours proposés).
- [ ] Droit d'accès : données des modules arrêtés, documents rattachés, formalités ; exclusion des informations concernant un tiers.
- [ ] Option « donnée clinique » des données ajoutées, données cliniques du séjour et bris de glace : conditions d'activation (information préalable, registre, conservation).
- [ ] Audit de la tenue du dossier du patient (module Audits internes, fonction soumise à avis livrée désactivée) : finalité qualité, référence du séjour sans nom, conservation, inscription au registre (traitement 19).
- [ ] Données du personnel : formations, heures supplémentaires, entretiens des agents ; frontière avec le dossier administratif (avec les ressources humaines).
- [ ] Mesure d'usage anonyme de l'outil (nombre de saisies par module et par semaine, jamais l'identité des agents ; avec les représentants du personnel).
- [ ] Agenda exporté en fichier `.ics` vers une messagerie éventuellement hébergée hors de l'établissement.
- [ ] Synchronisation de Mes tâches et de Mon agenda avec l'agenda de la messagerie et le téléphone de l'agent (fonction soumise à avis livrée désactivée) : copie des tâches, rendez-vous et éléments de l'agenda du service (sans identité de patient) sur le serveur de messagerie (hébergé dans l'établissement ou non) et sur le téléphone (professionnel ou personnel, verrouillage) ; participants d'une tâche ou d'un rendez-vous partagé visibles des agents de l'Agenda.
- [ ] Fichiers joints des Documents (fonction soumise à avis livrée désactivée) : durée de conservation ; documents concernant des agents (frontière avec le dossier administratif, avec les ressources humaines).
- [ ] Usage de GitHub Pages pendant le pilote : seul le code y est servi, aucune donnée saisie n'y transite ; mais GitHub (société établie aux États-Unis) voit l'adresse IP du poste, l'heure de connexion et le navigateur de chaque ouverture : données de connexion des agents, transfert hors de l'Union européenne à apprécier et à inscrire au registre (hébergement sur l'intranet : plus aucune trace).
- [ ] Traçabilité des consultations : durée de conservation des traces (5 ans proposés par le porteur ; la CNIL recommande en général de 6 mois à 1 an pour les journaux techniques : à arbitrer), rôles lecteurs (un rôle pour vous-même est à créer), inscription au registre, information des agents et droit du patient à connaître les accès à son dossier.
- [ ] Durées de conservation par type de donnée (patients, registre, organisation, audits, documents, données du personnel avec les ressources humaines), procédure d'archivage, garde du code d'ouverture des archives, rotation des sauvegardes après un effacement ; messagerie à 12 mois effaçants.
- [ ] Modules cliniques (traitements 20 à 27 du document 05) : activation permanente ou seulement pendant une panne du DPI ; analyse d'impact ; durées de conservation ; double saisie avec le DPI ; plan imprimé.
- [ ] Données de tiers et textes réservés : exclusion ou non de l'export du droit d'accès (texte réservé au service social en particulier) ; transmission écartée pour erreur de patient.
- [ ] Mouvements et permissions des patients, mode et destination de sortie : inscription au registre, conservation.
- [ ] Lecture des changements de traitement tracée par agent (avec les représentants du personnel).
- [ ] Saisies vérifiées gardées sur le poste ; modules ajoutés par l'établissement (fonctions livrées désactivées).
- [ ] Copies sur les postes : postes désignés, services copiés, délai de 7 jours après la sortie, données des agents incluses ou non.
- [ ] Copie complète sur clés USB : sortie de l'établissement, garde, perte ou vol, effacement.
- [ ] Copie chiffrée de la sauvegarde du DPI (donnée clinique) : analyse d'impact, durée de garde (7 jours), rôles lecteurs, aides-soignants compris ou non.
- [ ] Comptes provisoires créés par le cadre pendant un incident : information, délai.
- [ ] Documents légaux : accès aux documents d'un patient en programme de soins sorti de l'établissement, conservation, texte médical tapé par la secrétaire, fichiers PDF enregistrés sur le poste.
- [ ] Information médicale : fichiers en clair sur le poste, voie de remise, conservation ; les secrétaires qui codent les actes lisent aussi les séquences et la dépendance ; recherche d'un patient d'un autre service (seuls son nom et son service s'affichent).
- [ ] Historique des connexions : durée (6 mois), rôles lecteurs, heure de fin, information des agents.
- [ ] Analyse sur place de la sauvegarde du DPI : accord avant tout usage sur une vraie sauvegarde.
- [ ] Durée de conservation des exports (31 jours par défaut ; 1, 7 et 14 jours possibles).
- [ ] Information des patients et des agents (mentions proposées au document 05, § 4).

## 7. Documents de référence

Fiche technique (`docs/fiche-technique.md`) ; éléments RGPD et analyse d'impact (document 05) ; travail hors réseau (document 10) ; gardien des postes (document 22) ; fiche projet (`docs/fiche-projet.md`).
