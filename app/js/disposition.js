// SPDX-License-Identifier: EUPL-1.2
/*
 * Disposition de la page « Aujourd'hui » (0.126.0, demande du porteur du 20 décembre 2026 : « la place des encarts doit
 * pouvoir être modifiée » ; choix du porteur : l'agent, ordre par défaut du cadre).
 *
 * Réglage commun `aujourdhui` (journal du socle) : { '*': disposition de l'établissement (administrateur), <service>:
 * disposition du service (cadre de ce service ou administrateur) } ; disposition = { ordre: [codes], masques: [codes] }.
 * Préférence de l'agent `aujourdhui` (même forme) : elle remplace celle du service, pour lui seul.
 * Codes des blocs : ceux du socle (BLOCS) et « module:<identifiant> » pour l'encart d'un module. Le rappel des fonctions
 * activées sans avis (cadre et direction) reste toujours en tête : il n'est ni déplaçable ni masquable.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).disposition = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BLOCS = [
    { code: 'agenda', libelle: 'Mon agenda' },
    { code: 'taches', libelle: 'Mes tâches' },
    { code: 'attente', libelle: 'Ce qui vous attend' },
    { code: 'salles', libelle: 'Mes salles aujourd’hui' }
  ];
  var MOTIF = /^(agenda|taches|attente|salles|module:[a-z][a-z0-9-]{1,30})$/;
  var MAX = 60;

  function codes(l) {
    var vus = {};
    return (Array.isArray(l) ? l : []).filter(function (c) { return typeof c === 'string' && MOTIF.test(c) && !vus[c] && (vus[c] = true); }).slice(0, MAX);
  }
  /** Disposition validée à la lecture ; null si absente ou vide de sens. */
  function normaliser(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    var r = { ordre: codes(x.ordre), masques: codes(x.masques) };
    return r.ordre.length || r.masques.length ? r : null;
  }
  /** Réglage commun lu et validé : { '*' | service: disposition }. */
  function lire(config) {
    var v = (config && config.aujourdhui) || {}, res = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return res;
    Object.keys(v).forEach(function (k) { var d = normaliser(v[k]); if (d && (k === '*' || /^[A-Za-z0-9 _-]{1,40}$/.test(k))) res[k] = d; });
    return res;
  }
  /** Disposition qui s'applique : celle de l'agent, sinon celle du service, sinon celle de l'établissement. */
  function retenue(config, service, perso) {
    var p = normaliser(perso);
    if (p) return { source: 'agent', disposition: p };
    var l = lire(config);
    if (service && service !== '*' && l[service]) return { source: 'service', disposition: l[service] };
    if (l['*']) return { source: 'etablissement', disposition: l['*'] };
    return { source: 'tessera', disposition: { ordre: [], masques: [] } };
  }
  /**
   * Range les blocs présents (`presents` : codes dans l'ordre de Tessera) : ceux que la disposition nomme d'abord, dans
   * son ordre, puis les autres à leur place d'origine (un module ajouté plus tard apparaît sans réglage). Renvoie
   * { visibles, masques }.
   */
  function ordonner(presents, disposition) {
    var d = normaliser(disposition) || { ordre: [], masques: [] }, rang = {};
    d.ordre.forEach(function (c, i) { rang[c] = i; });
    var l = presents.map(function (c, i) { return { c: c, i: i, r: rang[c] !== undefined ? rang[c] : MAX + i }; }).sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (x) { return x.c; });
    return { visibles: l.filter(function (c) { return d.masques.indexOf(c) < 0; }), masques: l.filter(function (c) { return d.masques.indexOf(c) >= 0; }) };
  }
  /** Déplace `code` d'un rang (sens -1 ou 1) dans la liste `ordre` ; renvoie une nouvelle liste. */
  function deplacer(ordre, code, sens) {
    var l = ordre.slice(), i = l.indexOf(code), j = i + (sens < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= l.length) return l;
    l[i] = l[j]; l[j] = code;
    return l;
  }
  /**
   * Changement du réglage par un agent : l'administrateur change tout ; le cadre ne change que la disposition de ses
   * services (jamais celle de l'établissement, « * ») ; valeurs mal formées refusées.
   */
  function controler(ancien, nouveau, compte) {
    var roles = (compte && compte.roles) || [], sv = (compte && compte.services) || [];
    if (nouveau !== null && (typeof nouveau !== 'object' || Array.isArray(nouveau))) return false;
    if (roles.indexOf('ADMIN') >= 0) return true;
    if (roles.indexOf('CADRE') < 0) return false;
    var a = (ancien && typeof ancien === 'object') ? ancien : {}, n = nouveau || {}, cles = {};
    Object.keys(a).concat(Object.keys(n)).forEach(function (k) { cles[k] = 1; });
    return Object.keys(cles).every(function (k) { return JSON.stringify(a[k]) === JSON.stringify(n[k]) || (k !== '*' && sv.indexOf(k) >= 0); });
  }
  /** Libellé d'un bloc pour l'écran de disposition et le journal. */
  function libelle(code, nomModule) {
    var b = BLOCS.filter(function (x) { return x.code === code; })[0];
    if (b) return b.libelle;
    return 'Encart du module « ' + (nomModule ? nomModule(code.slice(7)) : code.slice(7)) + ' »';
  }
  /** Description du réglage pour le journal. */
  function decrire(v, nomModule) {
    var l = lire({ aujourdhui: v }), k = Object.keys(l);
    if (!k.length) return 'ordre de Tessera partout';
    return k.map(function (s) {
      var d = l[s];
      return (s === '*' ? 'établissement' : 'service ' + s) + ' : ' + (d.ordre.length ? d.ordre.map(function (c) { return libelle(c, nomModule); }).join(', ') : 'ordre de Tessera') +
        (d.masques.length ? ' (masqués : ' + d.masques.map(function (c) { return libelle(c, nomModule); }).join(', ') + ')' : '');
    }).join(' ; ');
  }

  return { BLOCS: BLOCS, normaliser: normaliser, lire: lire, retenue: retenue, ordonner: ordonner, deplacer: deplacer, controler: controler, libelle: libelle, decrire: decrire };
});
