// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — copie locale d'un poste limitée à certains services (0.146.0, décisions du porteur du 23 décembre 2026). Logique.
 *
 * L'administrateur choisit, poste par poste, les services copiés (`config.copieLocale`, par identifiant de copie). Sans
 * choix : tout est copié, comme avant. Le tri suit le patient, pas la saisie : le dossier d'un patient suivi dans un
 * service choisi est copié en entier, même ses saisies faites ailleurs ; un patient parti est retiré de la copie après
 * quelques jours. En cas de doute (saisie que l'agent ne peut pas lire, sans service), la saisie est gardée.
 * Seule la copie du poste change : le dossier principal n'est jamais réduit (store.js, `synchroniserAvec`).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).copieLocale = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var JOURS = 7, JOUR = 86400000;
  /** Données liées aux agents : leurs modules peuvent être laissés hors de la copie. */
  var PERSONNEL = ['conges', 'formations', 'heures', 'equipe'];
  /** Outils communs à plusieurs services ou personnels : toujours copiés. */
  var COMMUNS = ['messagerie', 'documents', 'retours'];
  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }

  /** Choix fait pour une copie : { services, jours, personnel }, ou null (tout est copié). */
  function selection(config, id) {
    var l = objet(config && config.copieLocale), o = id && Object.prototype.hasOwnProperty.call(l, id) ? objet(l[id]) : null, connus = ((config && config.services) || []).map(function (x) { return x.code; });
    if (!o || !Array.isArray(o.services)) return null;
    var sv = o.services.filter(function (x, i, t) { return connus.indexOf(x) >= 0 && t.indexOf(x) === i; }), j = Math.round(+o.jours);
    if (!sv.length) return null;                               // services supprimés depuis : mieux vaut trop copier que rien
    return { services: sv, jours: o.jours !== undefined && o.jours !== null && j >= 0 && j <= 365 ? j : JOURS, personnel: o.personnel !== false };
  }

  function debut(v) { return typeof v === 'number' ? v : Date.parse(String(v || '').slice(0, 10) + 'T00:00:00'); }
  /** Le patient est-il à garder ? null s'il n'est pas connu. `st` : { patients, mesures }. */
  function patientGarde(st, id, sel, maintenant) {
    var ps = st.patients || {}, f = ps[id], n = 0;
    while (f && f.fusionneDans && n++ < 20) { id = f.fusionneDans; f = ps[id]; }
    if (!f || !f.service) return null;
    // Mesure d'isolement ou de contention en cours dans un service choisi : gardé quoi qu'il en soit
    var ms = st.mesures || {};
    if (Object.keys(ms).some(function (k) { var m = ms[k]; return m && m.patientId === id && !m.fin && sel.services.indexOf(m.service) >= 0; })) return true;
    if (sel.services.indexOf(f.service) < 0) return false;
    var sj = f.sejours || [];
    return !sj.length || sj.some(function (x) { if (!x.sortie) return true; var t = debut(x.sortie); return isNaN(t) || t + (sel.jours + 1) * JOUR > maintenant; });
  }

  /**
   * Fonction de tri des fichiers : chemin → vrai (à copier), faux (à laisser), null (inconnu de cet agent : ne rien changer).
   * `ctx` : { etat, evenement(id), services(e) → services de la saisie ou null, maintenant }.
   */
  function trieur(sel, ctx) {
    var patients = {}, st = ctx.etat || {};
    function patient(id) { if (!Object.prototype.hasOwnProperty.call(patients, id)) patients[id] = patientGarde(st, id, sel, ctx.maintenant); return patients[id]; }
    function saisie(e, profondeur) {
      if (!e || e.type === 'LOT') return null;
      var d = e.data || {}, m = d.mesureId && (st.mesures || {})[d.mesureId], p = typeof d.patientId === 'string' && d.patientId || (m && m.patientId);
      if (e.type === 'FUSION') { var g = patient(d.garde); return g === null ? patient(d.absorbe) : g; }
      if (p) return patient(p);
      if (typeof d.cible === 'string' && profondeur < 5) { var c = ctx.evenement(d.cible); if (c) return saisie(c, profondeur + 1); }
      var sv = ctx.services(e);
      if (!Array.isArray(sv) || !sv.length || sv.indexOf('*') >= 0) return null;
      return sv.some(function (x) { return sel.services.indexOf(x) >= 0; });
    }
    return function (chemin) {
      var x = /^modules\/([^/]+)\/evenements\/.*?([^/]+)\.enc$/.exec(chemin);
      if (!x) return true;                                     // journal du socle : comptes, réglages
      if (PERSONNEL.indexOf(x[1]) >= 0 && !sel.personnel) return false;
      if (COMMUNS.indexOf(x[1]) >= 0) return true;
      return saisie(ctx.evenement(x[2]), 0);
    };
  }

  // Liste de tri d'une copie faite sans Tessera (0.148.0) : `tri-copies/<copie>.txt` dans le dossier principal, lue sans clé
  // par kit/outils/miroir-robocopy.ps1 (et par le gardien). Elle ne donne que les saisies qui n'ont pas leur place dans la
  // copie : ni patient, ni regroupement par patient. Une saisie qui n'y est pas est copiée.
  var ENTETE = /^tessera-tri 1 \S+ services=[\w.,-]*$/, LIGNE = /^modules\/[a-z][\w.@-]{0,100}\/evenements\/(?:\d+\/){0,3}[\w.@-]{8,200}\.enc$/i, ID_COPIE = /^[\w-]{1,80}$/;
  function ecrireListe(chemins, services, date) {
    var l = chemins.filter(function (c) { return LIGNE.test(c); }).sort();
    return ['tessera-tri 1 ' + date + ' services=' + services.filter(function (x) { return /^[\w.-]+$/.test(x); }).join(',')].concat(l, ['fin ' + l.length, '']).join('\n');
  }
  /** { services, chemins }, ou null si la liste est absente, coupée ou d'une autre forme. */
  function lireListe(texte) {
    var l = String(texte || '').split(/\r?\n/);
    if (l[l.length - 1] === '') l.pop();
    var tete = l.shift() || '', fin = l.pop();
    if (!ENTETE.test(tete) || fin !== 'fin ' + l.length || !l.every(function (c) { return LIGNE.test(c); })) return null;
    return { services: tete.split('services=')[1], chemins: l };
  }
  /** Nouvelle liste : `place(chemin)` faux → absente, vrai → copiée, null → comme avant. `connus` : saisies lues par la session. */
  function nouvelleListe(avant, connus, place) {
    var r = {};
    (avant || []).forEach(function (c) { r[c] = 1; });
    connus.forEach(function (c) { var p = place(c); if (p === false) r[c] = 1; else if (p === true) delete r[c]; });
    return Object.keys(r).sort();
  }

  /** Saisies volontairement absentes de la copie : { ids: Set, parAgent: { <journal>|<agent>: n } } depuis la liste des chemins. */
  function absences(chemins) {
    var r = { ids: new Set(), parAgent: {} };
    (chemins || []).forEach(function (c) {
      var m = /^(?:socle|modules\/([^/]+))\/evenements\/(?:.*\/)?([^/]+)\.enc$/.exec(c), q = m && m[2].split('_');
      if (!m) return;
      r.ids.add(m[2]);
      if (q.length >= 3) { var k = (m[1] || 'socle') + '|' + q.slice(1, -1).join('_'); r.parAgent[k] = (r.parAgent[k] || 0) + 1; }
    });
    return r;
  }
  return { JOURS: JOURS, PERSONNEL: PERSONNEL, selection: selection, patientGarde: patientGarde, trieur: trieur, ID_COPIE: ID_COPIE, ecrireListe: ecrireListe, lireListe: lireListe, nouvelleListe: nouvelleListe, absences: absences };
});
