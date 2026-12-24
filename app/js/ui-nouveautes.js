// SPDX-License-Identifier: EUPL-1.2
/*
 * « Ce qui a changé » (0.155.0) : bandeau discret après une mise à jour, montré une fois à chaque agent selon son rôle et ses
 * modules, puis fenêtre toujours accessible par le menu « Plus ». Textes et tri : nouveautes.js. La dernière version vue est
 * une préférence de l'agent (`nouveautes`) : elle le suit d'un poste à l'autre et n'est pas inscrite au journal.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, N = SIC.nouveautes;

  function s() { return U.App.session; }
  function vue() { return (s().preferences || {}).nouveautes || ''; }
  function lignes(depuis) {
    var V = SIC.validations;
    return N.pour({ depuis: depuis, version: SIC.VERSION, roles: s().utilisateur.roles, modules: U.fenetres().map(function (f) { return f.id; }),
      active: function (code) { return V.actif(U.config(), code); } });
  }
  /** Agent qui n'a encore rien saisi avant aujourd'hui : tout est nouveau pour lui, rien ne lui est annoncé. */
  function nouvelAgent() {
    var jour = new Date(); jour.setHours(0, 0, 0, 0);
    var id = s().utilisateur.id, avant = jour.toISOString();
    return !s().evts.some(function (e) { return e.by === id && e.at < avant; });
  }
  function noter() {
    s().preferences = Object.assign({}, s().preferences || {}, { nouveautes: SIC.VERSION });
    s().enregistrerPreference('nouveautes', SIC.VERSION).catch(function () { /* dossier en lecture seule : montré de nouveau à la prochaine connexion */ });
  }

  /** Bandeau de l'en-tête, ou null. Jamais pendant une panne du DPI, une formation ou l'aperçu d'un rôle. */
  function bandeau() {
    var x = s(), demo = U.App.dossier.mode === 'demo';
    if (!x || !x.preferences || x.formation || x.apercu || x.utilisateur.id === 'secours' || U.config().nouveautes === false) return null;
    if (vue() && N.comparer(vue(), SIC.VERSION) >= 0) return null;
    if (SIC.ui.secours && SIC.ui.secours.bandeau()) return null;
    if (!vue() && !demo && nouvelAgent()) { noter(); return null; }
    var l = lignes(vue());
    if (!l.length) return null;
    var b = h('div', { class: 'bandeau-nouveautes', role: 'status' }, h('span', { text: 'Tessera a été mis à jour.' }),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { b.remove(); noter(); modale(l); } }, 'Voir ce qui a changé'),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { b.remove(); noter(); U.toast('À retrouver dans le menu « Plus », « Ce qui a changé ».'); } }, 'Fermer'));
    return b;
  }

  /** Fenêtre des nouveautés `l` ; sans argument, toutes celles qui concernent l'agent. */
  function modale(l) {
    var fermer = null;
    l = l || lignes('');
    var corps = h('div', { class: 'pile', 'data-nouveautes': l.length }, l.length ? l.map(function (v) {
      return h('section', { class: 'nouveautes-version' }, h('h3', { text: U.date(Date.parse(v.date + 'T12:00:00')).slice(0, 10) + ' (version ' + v.version + ')' }),
        h('ul', { class: 'nouveautes-liste' }, v.lignes.map(function (x) {
          var f = x.module && U.fenetres().filter(function (y) { return y.id === x.module; })[0];
          return h('li', {}, h('span', { text: x.texte }), f ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Ouvrir ' + f.libelle, onclick: function () { fermer(); if (x.sous) U.App.sousOngletAdmin = x.sous; U.ouvrirFenetre(x.module, x.onglet); } }, 'Ouvrir') : null);
        })));
    }) : h('p', { text: 'Aucune nouveauté récente pour vos modules.' }));
    fermer = function () { var d = corps.closest('dialog'); if (d) { d.close(); d.remove(); } };   // retirée de la page : sinon l'écran ouvert ensuite n'est pas affiché
    return U.modale('Ce qui a changé', corps, [{ texte: 'Fermer', classe: 'primaire' }]);
  }

  /** Réglage de l'administrateur (À propos). */
  function panneau() {
    var c = h('input', { type: 'checkbox', checked: U.config().nouveautes !== false });
    return h('section', { class: 'panneau' }, h('h2', { text: 'Ce qui a changé' }),
      h('p', { class: 'muted', text: 'Après une mise à jour, chaque agent voit une fois un bandeau avec les nouveautés de ses modules et de son rôle. Elles restent accessibles dans le menu « Plus ».' }),
      h('label', { class: 'case' }, c, h('span', { text: 'Annoncer les nouveautés aux agents après une mise à jour' })),
      h('div', { class: 'actions gauche' }, U.boutonEnregistrer(async function () { await U.enregistrerConfig([['nouveautes', c.checked]]); }),
        h('button', { class: 'btn', type: 'button', onclick: function () { modale(); } }, 'Voir ce qui a changé')));
  }

  U.nouveautes = { bandeau: bandeau, modale: modale, panneau: panneau };
})();
