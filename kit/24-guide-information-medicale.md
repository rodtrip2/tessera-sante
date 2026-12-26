# Guide du module Information médicale

*Module livré désactivé, pour la psychiatrie. Pour les infirmiers, les secrétaires, les médecins, les cadres et le médecin de l'information médicale. Version du 26 décembre 2026 (Tessera 0.165.0).*

**À retenir**

- Tessera **prépare** le recueil d'informations médicalisé en psychiatrie (RIM-P) pour le département d'information médicale. Il ne transmet rien.
- Les séquences sont **calculées** à partir des séjours : personne ne les saisit.
- **À faire relire par le médecin de l'information médicale avant toute activation.** Les fichiers officiels n'ont pas encore été essayés avec les logiciels de contrôle de l'Agence technique de l'information sur l'hospitalisation (ATIH).

## 1. Qui fait quoi

| Agent | Par défaut |
| --- | --- |
| Infirmier | Coter la dépendance ; relever les venues et les actes |
| Secrétaire | Relever les venues et les actes ; coder le suivi (diagnostics, mode légal, code postal). Pas les séquences d'hospitalisation |
| Médecin | Coder les diagnostics et le suivi ; coter la dépendance ; relever les venues et les actes |
| Cadre | Tout, dont la préparation du fichier |

## 2. Dépendance

Onglet *Dépendance* : six activités, quatre niveaux. Cotez ce que le patient fait réellement et habituellement ; en cas de doute, le niveau le plus élevé. Si rien n'a changé, l'évaluation précédente se reprend en un geste. Elle est redemandée à chaque séquence et après 30 jours (réglable).

## 3. Séquences du service

Une séquence se termine à la fin du mois, au changement d'unité, de forme d'activité ou de mode légal. Pour chacune, Tessera montre **ce qui reste à compléter** : diagnostics, entrée et sortie, numéro de séjour, motifs des mesures. Une fois complète, *Marquer comme relue*. Une séquence modifiée après sa relecture est signalée.

L'isolement et la contention viennent du module Isolement et contention : rien à ressaisir, sauf le type de chaque contention et les motifs demandés.

## 4. Hôpital de jour ou de nuit

*Si le service en relève (réglage).* Onglet *Temps partiel* : les patients attendus sont en premier. Choisissez pour chacun la durée et la modalité. Journée : 6 heures ou plus ; demi-journée : de 3 à moins de 6 heures ; moins de 3 heures : ne se relève pas. Le séjour à temps partiel a **son propre numéro**.

## 5. Actes ambulatoires

*Si le service en relève (réglage).* Onglet *Actes ambulatoires* : relevez l'activité **réalisée**, un acte par patient. Les entretiens et activités terminés de l'agenda des 14 derniers jours sont proposés : à relever ou à écarter. Le diagnostic et le mode légal se codent une fois, pour tous les actes du patient, jusqu'au codage suivant.

## 6. Préparer le fichier

1. Choisissez le mois, puis *Préparer le fichier*.
2. Lisez les points signalés. Les séquences incomplètes ne sont pas dans le format officiel.
3. Le fichier est enregistré **sur votre poste**. Il ne contient aucun nom, mais les numéros des patients, leur date de naissance et leurs diagnostics **en clair**.
4. Remettez-le par la voie prévue par l'établissement, puis **supprimez-le du poste**.

## 7. Isolement et contention seulement

Un réglage limite le module à ces mesures. Le reste n'est plus demandé ; ce qui a été saisi est gardé et revient si la case est décochée. Restent à compléter : le numéro de séjour, le mode légal, le type de chaque contention, les motifs s'ils sont demandés. Le numéro de séjour doit être celui des résumés produits par le dossier patient informatisé (DPI).

## 8. Réglages (administrateur ; cadre pour ses services)

*Administration → Information médicale* : numéro FINESS (numéro national de l'établissement, nécessaire aux formats officiels), numéro et forme d'activité de chaque unité, correspondances des modes légaux et de sortie, temps partiel, actes ambulatoires, relecture exigée ou non. Un changement s'applique aussi aux séquences passées.

## 9. À valider avec le médecin de l'information médicale

- [ ] Périmètre : tout, ou isolement et contention seulement ; double saisie avec le DPI.
- [ ] Numéro et forme d'activité de chaque unité ; correspondances des modes légaux et de sortie.
- [ ] Comptage de l'isolement aux jours limites ; règle des 48 heures entre deux mesures ; type de chaque contention.
- [ ] Venue du dernier jour du mois ; mois sans venue ; nuitée ; modalité.
- [ ] Qui code les diagnostics ; métiers dont les actes se relèvent.
- [ ] Essai des fichiers avec les logiciels de contrôle de l'ATIH ; voie de remise.
- [ ] Avec le délégué à la protection des données : fichiers en clair, conservation, accès des secrétaires.

## 10. Limites

Psychiatrie seulement. Ni séances des établissements privés, ni ateliers thérapeutiques, ni transports. Un patient passé d'une unité à temps partiel à une autre a deux prises en charge, alors que le guide de l'ATIH y voit un seul séjour.
