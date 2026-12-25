# À documenter (fichier de travail)

Mise à jour des documents reportable (décision du porteur du 11 novembre 2026) : la fusion dans `main` peut se faire sans elle (`CLAUDE.md` § 6). Ce fichier garde tout ce qu'il faudra écrire, pour ne rien perdre. **Chaque nouveau développement y ajoute ses lignes**, sur `main` comme dans une branche. Il est vidé quand le porteur demande la mise à jour des documents.

*Vidé le 25 décembre 2026 (version 0.157.1) : le contenu des versions 0.142.0 à 0.157.1 est repris dans les documents de référence et gardé en détail dans `docs/historique-decisions.md`.*

## 0.159.0 — Analyse de la sauvegarde du DPI (25 décembre 2026)

- **Décision du porteur** (25 décembre 2026) : un outil analyse sur place la sauvegarde du DPI, telle quelle, sans la transmettre ; rangé dans ce dépôt sous forme de page autonome, pas dans un dépôt séparé.
- **Fichiers** : `app/analyse-dpi.html` (règles de sécurité sans aucune connexion), `app/js/analyse-dpi/` : `masque.js` (liste fermée de mots lisibles), `pdf-lecture.js` (lecteur PDF minimal), `analyse.js` (formats, relevé, rapport), `exemples.js` (sauvegarde fictive), `ecran.js` ; tests `tests/analyse-dpi.test.js` ; lien dans Paramètres, Options pour les développeurs.
- **Formats lus** : PDF, Word, Excel, LibreOffice, RTF, HTML, XML, JSON, HL7 version 2, tableaux en texte, texte, archives ZIP. Seulement reconnus : images, anciens `.doc` et `.xls`, bases, impressions. PDF protégés ou numérisés : signalés, non lus.
- **Règles** : lettres « A », chiffres « 9 » ; un intitulé inconnu n'est lisible que s'il est coché un par un ; ses chiffres restent masqués. Limite : un nom de famille identique à un mot du vocabulaire du soin (« Médecin ») resterait lisible. Dates d'écriture des fichiers et mots connus du soin présents dans l'exemple de mise en page : lisibles.
- **À reprendre dans** : `docs/fiche-technique.md`, `docs/architecture.md` (§ 7 septdecies, préparation de l'import), `kit/22` (essai d'un poste), `kit/13` et `kit/14` (information préalable), `docs/evolutions-futures.md` (import de la sauvegarde).
- **À valider** : usage sur une vraie sauvegarde (service informatique, délégué à la protection des données).
