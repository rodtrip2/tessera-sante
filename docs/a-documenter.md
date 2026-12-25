# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 25 décembre 2026 (version 0.157.1) : le contenu des versions 0.142.0 à 0.157.1 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.158.0 — Poste retiré et historique des connexions

Demande du porteur du 25 décembre 2026 (« Poste retiré et historique des connexions »), d'après la maquette du 23 décembre.

**Saisies d'un poste retiré** (`app/js/postes-service.js`, `session.js`, `ui-postes.js`) — `docs/architecture.md` (secours, plusieurs postes), `docs/fiche-technique.md`, `docs/modules.md` (contrat : `saisiesRetirees`), `kit/22`, guides IDE et cadre :

- toute saisie faite sur la copie locale d'un poste porte ce poste (champ signé `poste`) ; les saisies antérieures n'en ont pas et ne changent pas ;
- un poste est retiré quand plus aucun service ne le déclare ; ce qui y est saisi ensuite est exclu du calcul de tous les modules jusqu'à sa relecture (nouvelle saisie `SECOURS_RELECTURE` : accepter ou écarter) ; une saisie écartée reste au journal et peut être acceptée plus tard ; les traces de comptes et d'intégrité ne sont jamais mises à l'écart ;
- tant qu'une administration d'un patient est à relire, ses traitements ne se valident pas (risque de donner deux fois) ;
- un poste retiré ne se remet pas lui-même en service et ne relit pas ses saisies sans réseau : un autre poste, ou le dossier habituel ;
- droit « Relire les saisies d'un poste retiré » : IDE et cadre par défaut ; options par service `ecart` (activée) et `motifEcart` (motif obligatoire pour écarter, activé, désactivable) ; sans effet si « plusieurs postes » est désactivé ;
- limites : un agent sans accès au module Secours du DPI ne voit pas le retrait, donc ces saisies s'appliquent pour lui ; une copie de Tessera modifiée pourrait ne pas écrire le poste (la signature de l'agent reste exigée).

**Historique des connexions** (fonction « historique-connexions », livrée désactivée ; `app/js/connexions.js`, `ui-connexions.js`) — `docs/architecture.md`, `docs/fiche-technique.md`, `docs/cryptographie.md` (clés `h-e` et `h-c.<service>`), `docs/evolutions-futures.md` (piste à retirer), `kit/13`, `kit/14`, `kit/19` (la phrase « Tessera ne tient pas d'historique des connexions » devient fausse), registre des traitements, information des agents, `CLAUDE.md` § 7 :

- inscrits : agent, date et heure, repère et nom du poste, dossier habituel, de secours ou copie du poste, version ; jamais de durée ; heure de fin seulement si l'établissement le choisit (désactivée par défaut) ; échecs de connexion non inscrits (aucune clé n'est alors ouverte pour écrire) ; rien en mode formation ;
- repère du poste tiré au hasard et gardé par le navigateur : une session Windows compte pour un poste ; l'administrateur réunit les repères d'un même ordinateur en leur donnant le même nom ;
- dossier `connexions\AAAA\MM\`, mêmes protections que le registre des consultations (chiffré, signé, numéroté, fichier manquant signalé), hors du journal pour être purgé ;
- réglage `connexions` : conservation de 6 mois (1 à 12), heure de fin, rôles lecteurs (cadre, cadre supérieur, directeur des soins : agents de leurs services ; administrateur : tous), noms des postes ; purge à la connexion d'un administrateur ; un mois échu est retiré des copies (secours, poste) par la synchronisation de Tessera et n'en revient plus, registre des consultations compris (il en revenait jusqu'ici) ; les copies faites par robocopy ou par le gardien gardent le mois jusqu'à la synchronisation suivante par Tessera ;
- écran « Postes et connexions » : Réglages généraux pour l'administrateur, onglet des Paramètres pour les rôles lecteurs quand la fonction est activée.

**À valider** : relecture par l'IDE ou le cadre seulement (direction des soins) ; durée de 6 mois, rôles lecteurs, heure de fin, information des agents (délégué à la protection des données, responsable de la sécurité informatique, représentants du personnel).
