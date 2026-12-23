# Sécurité de Tessera Santé

## Signaler une faille

Merci de **ne pas ouvrir de ticket public** pour une faille de sécurité. Utilisez le signalement privé de GitHub : onglet **Security › Report a vulnerability** de ce dépôt. Décrivez la version concernée, les étapes pour reproduire le problème et ses conséquences possibles. Une réponse est donnée dès que possible ; le projet est mené bénévolement par son porteur.

Ne joignez **aucune donnée réelle** (patient, agent, établissement) : décrivez le problème avec des données fictives.

## Versions suivies

Seule la dernière version publiée (branche `main`) reçoit les corrections de sécurité.

## Documents de référence

- `docs/cryptographie.md` : inventaire des algorithmes, solidité face à l'intelligence artificielle et à l'ordinateur quantique, plan de migration.
- `docs/fiche-technique.md` : présentation au service informatique et au responsable de la sécurité informatique (RSSI).
- `docs/architecture.md` § 4 : trousseau de clés, coffre attesté, renouvellement des clés.

## Contrôles automatiques

Le 1er de chaque mois : tests unitaires et parcours des écrans avec les dernières versions de Node et de Chromium (flux « Veille mensuelle »). À chaque demande de fusion : tests unitaires (dont tests d'attaque), empreintes de l'application, parcours des écrans et analyse du code par CodeQL. La publication exige des commits signés et l'accord du porteur.
