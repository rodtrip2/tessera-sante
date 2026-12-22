// SPDX-License-Identifier: EUPL-1.2
/*
 * Barre par groupes — réglages (0.130.0, décision du porteur du 20 décembre 2026). Logique et contrôle : groupes-barre.js ;
 * affichage de la barre : ui.js. L'administrateur active la barre par groupes et règle l'établissement puis chaque
 * service ; le cadre règle ses services ; chaque agent peut ranger la barre pour lui seul.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, G = SIC.groupesBarre;

  function s() { return U.App.session; }
  function nomModule(id) { var m = SIC.modules.obtenir(id); return m ? m.libelle : id; }
  function libelle(code) { return G.libelleGroupe(code, nomModule); }

  /** Liste de groupes à ranger et à masquer ; `groupes` : [{ code, masque }] dans l'ordre. Renvoie { el, valeur() }. */
  function editeur(groupes) {
    var ordre = groupes.map(function (g) { return g.code; }), masques = groupes.filter(function (g) { return g.masque; }).map(function (g) { return g.code; });
    var liste = h('ol', { class: 'liste-disposition' });
    function fleche(c, k, sens) {
      var lib = libelle(c), haut = sens < 0;
      return h('button', { class: 'btn petit icone-seule', type: 'button', title: haut ? 'Monter' : 'Descendre', 'aria-label': (haut ? 'Monter' : 'Descendre') + ' « ' + lib + ' »', disabled: k === (haut ? 0 : ordre.length - 1), onclick: function () { ordre = G.deplacer(ordre, c, sens); dessiner(); } }, haut ? '▲' : '▼');
    }
    function dessiner() {
      U.vider(liste);
      ordre.forEach(function (c, k) {
        var masque = masques.indexOf(c) >= 0;
        var cb = h('input', { type: 'checkbox', checked: !masque, 'aria-label': 'Afficher « ' + libelle(c) + ' »', onchange: function () { masques = cb.checked ? masques.filter(function (x) { return x !== c; }) : masques.concat([c]); dessiner(); } });
        liste.appendChild(h('li', { class: masque ? 'muted' : '' }, h('label', { class: 'case' }, cb, ' ' + libelle(c)), h('span', { class: 'espace' }), fleche(c, k, -1), fleche(c, k, 1)));
      });
    }
    dessiner();
    return { el: liste, valeur: function () { return { ordre: ordre.slice(), masques: masques.slice() }; } };
  }
  function rangeables(barre) { return barre.groupes.filter(function (g) { return !g.fixe; }); }

  // ------------------------------------------------------------ Choix de l'agent
  function modale() {
    var prefs = s().preferences || {}, p = G.preference(prefs.groupesBarre), d = G.retenue(U.config(), U.App.service, prefs.groupesBarre);
    var barre = G.construire({ disposition: d, fenetres: U.fenetres(), module: function (id) { return SIC.modules.obtenir(id); } });
    var ed = editeur(rangeables(barre)), depart = JSON.stringify(ed.valeur());
    var parDefaut = G.options(U.config()).active ? 'par groupes' : 'un bouton par module';
    var mode = h('select', { 'aria-label': 'Présentation de la barre' }, [['', 'Comme l’établissement (' + parDefaut + ')'], ['groupes', 'Par groupes de modules'], ['modules', 'Un bouton par module']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: p.mode === x[0] }); }));
    var zone = h('div', { class: 'pile' }, h('h3', { text: 'Ordre des groupes' }), ed.el);
    function maj() { zone.hidden = !(mode.value ? mode.value === 'groupes' : G.options(U.config()).active); }
    mode.addEventListener('change', maj);
    maj();
    var origine = { agent: 'votre propre ordre', service: 'l’ordre du service, réglé par le cadre', etablissement: 'l’ordre de l’établissement', tessera: 'l’ordre de Tessera' }[d.source];
    /** Préférence à enregistrer : l'ordre n'est gardé que si l'agent l'a changé (il suit sinon celui du service). */
    function valeur(sansOrdre) {
      var v = mode.value ? { mode: mode.value } : {};
      if (!sansOrdre && (p.propre || JSON.stringify(ed.valeur()) !== depart)) Object.assign(v, ed.valeur());
      return Object.keys(v).length ? v : null;
    }
    async function enregistrer(v) { await s().enregistrerPreference('groupesBarre', v); U.rendreContenu(); }
    U.modale('Disposer la barre', h('div', { class: 'pile' },
      h('p', { class: 'muted', text: 'Pour vous seul, sur tous les postes. En ce moment : ' + origine + '. « Aujourd’hui » reste en tête et l’administration en dernier. Un groupe masqué réapparaît quand un lien ouvre l’un de ses modules ; ses informations ne sont plus comptées dans la barre.' }),
      h('label', {}, 'Présentation de la barre', mode), zone, h('h3', { text: 'Position' }), U.affichageBarre()), [
      { texte: 'Annuler' },
      p.propre ? { texte: 'Revenir à l’ordre du service', action: function () { return enregistrer(valeur(true)); } } : null,
      { texte: 'Enregistrer', classe: 'primaire', action: function () { return enregistrer(valeur(false)); } }
    ].filter(Boolean));
  }

  // ------------------------------------------------------------ Réglage par l'administrateur et le cadre
  /** Modules en service dans l'établissement (les modules arrêtés par l'administrateur n'ont pas de place à régler). */
  function modulesReglables() { return SIC.modules.liste().filter(function (m) { return SIC.modules.enService(m.id, U.config()); }); }
  function panneau() {
    var admin = s().roles().indexOf('ADMIN') >= 0, o = G.options(U.config());
    if (!admin && !o.active) return null;
    var siens = s().compteEffectif().services || [];
    var svs = admin ? [{ code: '*', libelle: 'Tout l’établissement (par défaut)' }].concat(U.tousServices().filter(function (x) { return x.code !== '*'; })) : U.services().filter(function (x) { return x.code !== '*' && siens.indexOf(x.code) >= 0; });
    if (!svs.length) return null;
    var choix = h('select', { 'aria-label': 'Service' }, svs.map(function (x) { return h('option', { value: x.code, text: x.libelle }); }));
    var active = h('input', { type: 'checkbox', checked: o.active }), zone = h('div', { class: 'pile' }), ed = null, depart = '', cases = [], placesOuvertes = false;
    var places = G.GROUPES.concat(G.A_PART);
    function dessiner() {
      U.vider(zone);
      var d = G.retenue(U.config(), choix.value, null), ms = modulesReglables();
      ed = editeur(rangeables(G.construire({ disposition: d, fenetres: ms, module: function (id) { return SIC.modules.obtenir(id); } })));
      depart = JSON.stringify(ed.valeur());
      cases = [];
      var lignes = ms.map(function (m) {
        var ici = G.placesDe(m, d.modules).map(function (p) { return p.groupe; });
        return h('tr', {}, h('th', { scope: 'row', text: m.libelle }), places.map(function (p) {
          var cb = h('input', { type: 'checkbox', checked: ici.indexOf(p.code) >= 0, 'aria-label': m.libelle + ' : ' + p.libelle });
          cases.push({ module: m, place: p.code, cb: cb });
          return h('td', { class: 'centre' }, cb);
        }));
      });
      zone.appendChild(h('h3', { text: 'Ordre des groupes et groupes affichés' }));
      zone.appendChild(ed.el);
      zone.appendChild(h('details', { class: 'pile', open: placesOuvertes, ontoggle: function (ev) { placesOuvertes = ev.target.open; } }, h('summary', { text: 'Place de chaque module' }),
        h('p', { class: 'muted', text: 'Un module peut être dans plusieurs groupes ; sans aucune case cochée, il garde sa place habituelle. « En haut de l’écran » : icône toujours visible.' }),
        h('div', { class: 'table-wrap' }, h('table', { class: 'places-modules' }, h('thead', {}, h('tr', {}, h('th', { text: 'Module' }), places.map(function (p) { return h('th', { scope: 'col', text: p.libelle }); }))), h('tbody', {}, lignes)))));
    }
    /**
     * Disposition saisie : seuls sont gardés l'ordre s'il a été changé (le service suit sinon celui de l'établissement)
     * et les places différentes de celles qui s'appliqueraient sans elle ; null si elle ne change rien.
     */
    function valeur() {
      var base = choix.value === '*' ? {} : (G.options(U.config()).dispositions['*'] || {}).modules || {}, v = ed.valeur(), propre = G.options(U.config()).dispositions[choix.value], modules = {}, parModule = {};
      cases.forEach(function (c) { (parModule[c.module.id] = parModule[c.module.id] || { m: c.module, l: [] }); if (c.cb.checked) parModule[c.module.id].l.push(c.place); });
      Object.keys(parModule).forEach(function (id) {
        var x = parModule[id], avant = G.placesDe(x.m, base).map(function (p) { return p.groupe; });
        var pareil = x.l.every(function (c) { return avant.indexOf(c) >= 0; }) && avant.every(function (c) { return x.l.indexOf(c) >= 0; });
        if (x.l.length && !pareil) modules[id] = x.l;
      });
      if (JSON.stringify(v) === depart && !(propre && (propre.ordre.length || propre.masques.length))) v = { ordre: [], masques: [] };
      return G.normaliser({ ordre: v.ordre, masques: v.masques, modules: modules });
    }
    async function enregistrerDisposition(d) {
      var v = Object.assign({}, (U.config() || {}).groupesBarre || {}), ds = Object.assign({}, v.dispositions || {});
      if (d) ds[choix.value] = d; else delete ds[choix.value];
      v.dispositions = ds;
      if (admin) v.active = active.checked;
      await U.enregistrerConfig([['groupesBarre', v]]);
      dessiner();
    }
    choix.addEventListener('change', dessiner);
    dessiner();
    return h('section', { class: 'panneau panneau-groupes-barre' }, h('h2', { text: 'Barre par groupes' }),
      h('p', { class: 'muted', text: 'Les modules sont rangés par groupes (Unité, Équipe, Logistique…) au lieu d’un bouton par module. Un groupe ne montre que ce qui est déjà ouvert à l’agent : les droits ne changent pas. Chaque agent peut ensuite ranger la barre pour lui seul, ou revenir à un bouton par module (« Disposer la barre… » dans le menu « Plus »).' }),
      admin ? h('label', { class: 'case' }, active, ' Présenter la barre par groupes à tous les agents') : null,
      h('label', {}, 'Service', choix), zone,
      h('div', { class: 'actions gauche' }, U.boutonEnregistrer(function () { return enregistrerDisposition(valeur()); }),
        h('button', { class: 'btn', type: 'button', onclick: async function () { try { await enregistrerDisposition(null); } catch (e) { U.alerte(e.message); } } }, 'Revenir à la disposition par défaut')));
  }

  U.barreParGroupes = { modale: modale, panneau: panneau };
})();
