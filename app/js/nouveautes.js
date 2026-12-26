// SPDX-License-Identifier: EUPL-1.2
/*
 * « Ce qui a changé » (0.155.0, décision du porteur du 24 décembre 2026) : après une mise à jour, chaque agent voit une fois
 * les nouveautés qui le concernent. Ce fichier contient les textes et le tri ; affichage : ui-nouveautes.js.
 * À compléter à chaque version qui change un écran : la plus récente en tête, une phrase par nouveauté, en vocabulaire du
 * soin, avec l'endroit où la trouver. Champs d'une ligne : `texte` ; `roles` (absent : tous) ; `module` (fenêtre à laquelle
 * l'agent doit avoir accès), `onglet`, `sous` (rubrique des réglages généraux) ; `fonction` (fonction soumise à avis qui doit être activée).
 */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else (root.SIC = root.SIC || {}).nouveautes = fabrique();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LISTE = [
    { version: '0.167.1', date: '2026-12-26', lignes: [
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', texte: 'Le site du projet a changé d’adresse : tessera-sante.github.io/tessera-sante. Faites-la autoriser pour les mises à jour. Une clé de sécurité enregistrée à l’ancienne adresse est à réenregistrer.' }
    ] },
    { version: '0.167.0', date: '2026-12-26', lignes: [
      { texte: 'La barre range maintenant les modules par groupes : Agenda, Unité, Équipe, Logistique… Pour retrouver un bouton par module, ouvrez le menu « Plus », puis « Disposer la barre… ».' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'affichage', texte: 'La barre et les Paramètres par groupes deviennent la présentation de départ. Pour garder l’ancienne : Paramètres, Disposition et affichage.' }
    ] },
    { version: '0.166.0', date: '2026-12-26', lignes: [
      { roles: ['SECRETAIRE', 'CADRE'], module: 'legaux', onglet: 'echeances', fonction: 'documents-legaux', texte: 'Documents légaux : si le juge ordonne une expertise, notez-la sur la ligne de sa décision. La date limite est prolongée de 14 jours au plus après l’ordonnance.' }
    ] },
    { version: '0.165.0', date: '2026-12-26', lignes: [
      { roles: ['IDE', 'AS', 'CADRE'], module: 'isocont', texte: 'Information des proches : notez le nom de la personne et son lien avec le patient, les deux doivent figurer au dossier.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'sauvegardes', texte: 'Copie complète : si le réseau se coupe pendant la copie, Tessera l’arrête et le dit. La page précise aussi ce que cette copie ne contient pas.' }
    ] },
    { version: '0.164.0', date: '2026-12-26', lignes: [
      { roles: ['SECRETAIRE', 'CADRE', 'MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'], module: 'legaux', onglet: 'echeances', fonction: 'documents-legaux', texte: 'Nouvelle fenêtre « Documents légaux » : certificats, décisions et saisines, avec leurs échéances calculées. La secrétaire prépare, le médecin complète et signe.' },
      { roles: ['IDE'], module: 'legaux', onglet: 'echeances', fonction: 'documents-legaux', texte: 'Nouvelle fenêtre « Documents légaux » : les échéances en lecture. L’appel aux proches se note avec le même formulaire que dans Isocont.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'validations', texte: 'Le module « Documents légaux » calcule les échéances des soins sans consentement et prépare les documents, sans rien envoyer. Il est livré désactivé, dans l’onglet Validations.' }
    ] },
    { version: '0.163.0', date: '2026-12-25', lignes: [
      { roles: ['ADMIN', 'CADRE'], module: 'recueil', fonction: 'information-medicale', texte: 'Information médicale : un réglage permet de fournir seulement l’isolement et la contention. Le reste du recueil n’est alors plus demandé.' }
    ] },
    { version: '0.162.0', date: '2026-12-25', lignes: [
      { roles: ['IDE', 'SECRETAIRE', 'CADRE', 'MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'], module: 'recueil', onglet: 'venues', fonction: 'information-medicale', texte: 'Information médicale : les venues en hôpital de jour ou de nuit se relèvent en une seule page par jour, avec les patients attendus en premier.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'validations', texte: 'Information médicale : hospitalisation à temps partiel, à activer service par service dans les réglages du module.' }
    ] },
    { version: '0.161.1', date: '2026-12-25', lignes: [
      { roles: ['SECRETAIRE'], module: 'recueil', onglet: 'actes', fonction: 'information-medicale', texte: 'Information médicale : vous pouvez relever les actes ambulatoires de vos services, un par un ou à partir de l’agenda, et coder le suivi des patients.' }
    ] },
    { version: '0.161.0', date: '2026-12-25', lignes: [
      { roles: ['IDE', 'CADRE', 'MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'], module: 'recueil', onglet: 'actes', fonction: 'information-medicale', texte: 'Information médicale : les services concernés relèvent leurs actes ambulatoires, un par un ou à partir de l’agenda, et préparent le fichier du mois.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'validations', texte: 'Information médicale : actes ambulatoires, à activer service par service dans les réglages du module.' }
    ] },
    { version: '0.160.0', date: '2026-12-25', lignes: [
      { roles: ['IDE'], module: 'recueil', onglet: 'dependance', fonction: 'information-medicale', texte: 'Nouvelle fenêtre « Information médicale » : la dépendance de chaque patient se cote en six activités, et se reprend en un geste si rien n’a changé.' },
      { roles: ['CADRE', 'MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'], module: 'recueil', onglet: 'sequences', fonction: 'information-medicale', texte: 'Nouvelle fenêtre « Information médicale » : les séquences du mois sont calculées à partir des séjours, avec ce qui reste à coder pour le département d’information médicale.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'validations', texte: 'Le module « Information médicale » prépare le recueil de psychiatrie (RIM-P), sans rien transmettre. Il est livré désactivé, dans l’onglet Validations.' }
    ] },
    { version: '0.159.0', date: '2026-12-25', lignes: [
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'developpeurs', texte: 'Une page à part décrit la structure de la sauvegarde du DPI, sur le poste et sans réseau, avec les noms, dates et numéros masqués. Paramètres, Options pour les développeurs.' }
    ] },
    { version: '0.158.0', date: '2026-12-25', lignes: [
      { roles: ['IDE', 'CADRE'], module: 'secours', onglet: 'postes', fonction: 'secours-dpi', texte: 'Poste retiré : ce qui y a été saisi après son retrait n’entre plus seul dans les dossiers. Relisez ces saisies dans « Postes du service », puis acceptez-les ou écartez-les.' },
      { roles: ['CADRE', 'CADRE_SUP', 'DIRECTEUR_SOINS'], module: 'admin', onglet: 'cadre-connexions', fonction: 'historique-connexions', texte: 'La page « Postes et connexions » montre les postes utilisés et les connexions des agents de vos services. Elle sert à la sécurité, pas au temps de travail.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'connexions', texte: 'Un historique des connexions peut être activé, après avis, dans l’onglet Validations. Il se lit dans les Paramètres, Postes et connexions.' }
    ] },
    { version: '0.157.0', date: '2026-12-25', lignes: [
      { roles: ['CADRE', 'ADMIN'], fonction: 'secours-dpi', texte: 'Exercice de panne : Tessera rappelle dans « Aujourd’hui » quand en refaire un, et propose un court bilan quand il est clos. Délai réglable dans les Paramètres, Mode secours.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'pilote', texte: 'La page « Prêt pour le pilote » rassemble ce qui doit être fait avant les premiers vrais patients, avec un document pour la direction.' }
    ] },
    { version: '0.156.0', date: '2026-12-25', lignes: [
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'developpeurs', texte: 'Des essais vérifient Tessera dans son ensemble sur ce poste et préparent un rapport sans aucun nom. Paramètres, Options pour les développeurs.' }
    ] },
    { version: '0.155.0', date: '2026-12-24', lignes: [
      { texte: 'Après une mise à jour, Tessera montre une fois ce qui a changé pour vous. Vous le retrouvez ensuite dans le menu « Plus », « Ce qui a changé ».' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'sauvegardes', texte: 'Copie de secours : le bouton « Vérifier la copie de secours » la relit en entier et garde la date et le résultat. Paramètres, Sauvegardes et exports.' }
    ] },
    { version: '0.154.0', date: '2026-12-24', lignes: [
      { module: 'secours', onglet: 'sauvegarde', fonction: 'copie-sauvegarde-dpi', texte: 'Pendant une panne du DPI, la dernière sauvegarde du DPI se lit dans Tessera, onglet « Sauvegarde du DPI ». Chaque ouverture est inscrite au journal.' },
      { roles: ['ADMIN'], module: 'admin', onglet: 'validations', texte: 'Une copie chiffrée de la sauvegarde du DPI peut être activée, après avis, dans l’onglet Validations.' }
    ] },
    { version: '0.153.0', date: '2026-12-24', lignes: [
      { roles: ['ADMIN'], module: 'admin', onglet: 'validations', texte: 'Une copie complète de Tessera sur deux clés USB peut être activée, après avis, dans l’onglet Validations.' }
    ] },
    { version: '0.150.0', date: '2026-12-24', lignes: [
      { roles: ['ADMIN'], module: 'admin', onglet: 'admin', sous: 'sauvegardes', texte: 'Des saisies abîmées peuvent être reprises depuis le dossier de secours. Paramètres, Sauvegardes et exports.' }
    ] },
    { version: '0.147.0', date: '2026-12-24', lignes: [
      { roles: ['CADRE', 'ADMIN'], module: 'secours', onglet: 'incident', texte: 'Pendant une panne du DPI, le cadre peut créer un compte provisoire pour un médecin ou un agent. L’administrateur le valide ensuite.' }
    ] }
  ];

  function comparer(a, b) {
    var x = String(a || '').split('.'), y = String(b || '').split('.');
    for (var i = 0; i < 3; i++) { var d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0); if (d) return d; }
    return 0;
  }

  /**
   * Nouveautés d'un agent : versions après `o.depuis` (toutes si absent) et jusqu'à `o.version`, lignes qui le concernent.
   * `o` : roles, modules (identifiants de ses fenêtres), active(fonction). Retourne [{ version, date, lignes }], sans version vide.
   */
  function pour(o, liste) {
    var roles = o.roles || [], modules = o.modules || [];
    return (liste || LISTE).filter(function (v) { return comparer(v.version, o.version) <= 0 && (!o.depuis || comparer(v.version, o.depuis) > 0); }).map(function (v) {
      return { version: v.version, date: v.date, lignes: v.lignes.filter(function (l) {
        return (!l.roles || l.roles.some(function (r) { return roles.indexOf(r) >= 0; })) && (!l.module || modules.indexOf(l.module) >= 0) && (!l.fonction || !o.active || o.active(l.fonction));
      }) };
    }).filter(function (v) { return v.lignes.length; });
  }

  return { LISTE: LISTE, pour: pour, comparer: comparer };
});
