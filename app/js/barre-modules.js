// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — barre des modules : favoris épinglés et menu des autres modules (lot A, phase 2 du plan d'action, demande du
 * porteur du 13 novembre 2026).
 *
 * Option de l'établissement, désactivée par défaut (la barre actuelle, avec tous les modules, reste). Activée : chaque
 * agent épingle ses modules favoris dans la barre, dans l'ordre qu'il choisit (préférence personnelle) ; les autres
 * sont dans le menu « Modules » ; la fenêtre ouverte d'un module non épinglé apparaît dans la barre tant qu'elle est
 * ouverte ; la pastille du bouton « Modules » totalise celles des modules non épinglés. L'établissement propose des
 * favoris par défaut selon le rôle ; un rôle sans favoris proposés garde tous ses modules dans la barre.
 *
 * 0.96.0 (demande du porteur du 12 décembre 2026) : le menu « Modules » et l'épinglage sont ouverts à tous les agents ;
 * l'option de l'établissement ne décide plus que des favoris proposés par rôle (désactivée : tous les modules de l'agent
 * restent épinglés tant qu'il n'a pas fait son choix, comme avant). Disposition de la barre (préférence de l'agent) :
 * en bas ou à gauche de l'écran, avec ou sans rétractation automatique.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(function () { return require('./modules.js'); });
  else (root.SIC = root.SIC || {}).barreModules = factory(function () { return root.SIC.modules; });
})(typeof self !== 'undefined' ? self : this, function (registreModules) {
  'use strict';
  var MOTIF = /^[a-z][a-z0-9-]{1,30}$/;
  // Favoris proposés (demande du porteur du 13 novembre 2026) ; l'établissement les remplace rôle par rôle.
  // 0.113.0 : chaque module déclare dans son contrat `epingle: { rang, roles }` ; « Aujourd'hui » (socle) vient en tête.
  // Livrés : IDE et AS (Aujourd'hui, Patients, Agenda, Isocont, Messagerie), secrétaire (Aujourd'hui, Agenda, Suivi médical, Messagerie).
  function defautsProposes() {
    var reg = null; try { reg = registreModules(); } catch (e) { reg = null; }
    var mods = reg && typeof reg.liste === 'function' ? reg.liste().filter(function (m) { return m.epingle && Array.isArray(m.epingle.roles); }) : [];
    mods = mods.map(function (m, i) { return { id: m.id, rang: +m.epingle.rang || 100, i: i, roles: m.epingle.roles }; }).sort(function (a, b) { return a.rang - b.rang || a.i - b.i; });
    var d = {};
    mods.forEach(function (m) { m.roles.forEach(function (r) { (d[r] = d[r] || ['aujourdhui']).push(m.id); }); });
    return d;
  }
  function liste(v) { var vus = {}; return (Array.isArray(v) ? v : []).filter(function (x) { return typeof x === 'string' && MOTIF.test(x) && !vus[x] && (vus[x] = 1); }); }

  /** Réglage de l'établissement (`config.barreModules`) : { active, defauts: { ROLE: [modules] } }. */
  function options(config) {
    var v = (config && config.barreModules) || {}, d = {};
    var src = v.defauts && typeof v.defauts === 'object' ? v.defauts : defautsProposes();
    Object.keys(src).forEach(function (r) { if (/^[A-Z][A-Z0-9_]{1,30}$/.test(r)) d[r] = liste(src[r]); });
    return { active: v.active === true, defauts: d };
  }
  /**
   * Modules épinglés, dans l'ordre : le choix de l'agent (`perso`, liste) s'il existe, sinon les favoris proposés pour
   * ses rôles ; limités aux fenêtres `disponibles` (identifiants). Sans favoris pour ses rôles : toutes ses fenêtres.
   */
  function epingles(config, perso, roles, disponibles) {
    var dispo = liste(disponibles), choix = null;
    if (Array.isArray(perso)) choix = liste(perso);
    else if (options(config).active) {
      var o = options(config), union = [];
      (roles || []).forEach(function (r) { (o.defauts[r] || []).forEach(function (x) { if (union.indexOf(x) < 0) union.push(x); }); });
      choix = union.length ? union : null;
    }
    if (!choix) return dispo.slice();
    return choix.filter(function (x) { return dispo.indexOf(x) >= 0; });
  }
  /** Boutons de la barre : les épinglés, puis la fenêtre ouverte si elle n'est pas épinglée (`temporaire`). */
  function boutons(epingle, ouverte) {
    var res = epingle.map(function (id) { return { id: id, temporaire: false }; });
    if (ouverte && epingle.indexOf(ouverte) < 0) res.push({ id: ouverte, temporaire: true });
    return res;
  }
  /** Nouvelle liste après épinglage, désépinglage ou déplacement (`sens` : -1 vers la gauche, +1 vers la droite). */
  function epingler(liste0, id, oui) { var l = liste(liste0).filter(function (x) { return x !== id; }); if (oui) l.push(id); return l; }
  function deplacer(liste0, id, sens) {
    var l = liste(liste0), i = l.indexOf(id), j = i + sens;
    if (i < 0 || j < 0 || j >= l.length) return l;
    l.splice(i, 1); l.splice(j, 0, id);
    return l;
  }
  /** Pastille du bouton « Modules » : somme des pastilles des fenêtres non épinglées. */
  function pastilleMenu(epingle, pastilles) {
    return Object.keys(pastilles || {}).reduce(function (s, id) { return s + (epingle.indexOf(id) < 0 ? (+pastilles[id] || 0) : 0); }, 0);
  }
  /**
   * Disposition de la barre, préférence d'affichage de l'agent (`affichage.barre`, `affichage.retractable`) : en bas
   * (par défaut, comme avant) ou à gauche ; rétractation automatique désactivée par défaut.
   */
  var POSITIONS = ['bas', 'gauche'];
  function presentation(a) {
    a = a && typeof a === 'object' ? a : {};
    return { position: POSITIONS.indexOf(a.barre) >= 0 ? a.barre : 'bas', retractable: a.retractable === true };
  }
  return { defautsProposes: defautsProposes, POSITIONS: POSITIONS, presentation: presentation, options: options, epingles: epingles, boutons: boutons, epingler: epingler, deplacer: deplacer, pastilleMenu: pastilleMenu };
});
