// SPDX-License-Identifier: EUPL-1.2
/*
 * Conservation des données : durées, données échues, plan d'effacement (lot ANS-5 de l'audit, 0.103.0). Fonctions
 * pures, testables sous Node ; l'effacement lui-même (archive, suppression des fichiers, prise d'acte) est fait par la
 * session (session.js).
 *
 * Décisions du porteur du 13 décembre 2026 :
 *  - une durée par type de donnée, réglable par l'établissement, « non fixée » par défaut : rien n'est signalé ni
 *    effacé tant que l'établissement n'a pas fixé ses durées avec son délégué à la protection des données ;
 *  - première étape : les données des patients, tous modules confondus, comptées depuis la dernière activité du patient ;
 *    le registre d'isolement et de contention a sa propre durée (un patient qui a eu une mesure n'est échu qu'une fois
 *    les deux durées passées) ;
 *  - effacement compatible avec le journal en ajout seul : les fichiers des saisies sont supprimés et une prise d'acte
 *    d'intégrité (saisie `INTEGRITE` marquée `effacement`) les déclare, avec leurs empreintes ; un lot qui mêle des
 *    patients échus et d'autres données est réécrit sans eux ; une saisie qui concerne aussi un patient non échu est
 *    gardée ;
 *  - archive chiffrée, relisible par Tessera, écrite avant l'effacement ; déclenchement à la main par l'administrateur ;
 *  - fonction soumise à avis, livrée désactivée (onglet « Validations »).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).conservation = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FONCTION = 'effacement-donnees';
  var MAX_ANS = 100;
  var TYPES = [
    { code: 'patients', libelle: 'Données des patients (tous modules)', depart: 'dernière activité du patient (sortie, fin de mesure, dernière saisie)' },
    { code: 'registre', libelle: 'Registre d’isolement et de contention', depart: 'fin de la dernière mesure du patient' }
  ];
  var FORMAT_ARCHIVE = 'tessera-archive-effacement';
  var J = 864e5;

  function ans(v) { var n = Math.round(+v || 0); return n >= 1 && n <= MAX_ANS ? n : 0; }
  /** Réglages validés : { patientsAns, registreAns } (0 : durée non fixée). */
  function options(config) {
    var r = (config && config.conservation) || {};
    return { patientsAns: ans(r.patientsAns), registreAns: ans(r.registreAns) };
  }
  function normaliser(v) { var o = options({ conservation: v }), r = {}; if (o.patientsAns) r.patientsAns = o.patientsAns; if (o.registreAns) r.registreAns = o.registreAns; return r; }
  function libAns(n) { return n ? n + ' an' + (n > 1 ? 's' : '') : 'non fixée'; }
  function resume(v) { var o = options({ conservation: v }); return 'données des patients : ' + libAns(o.patientsAns) + ' ; registre d’isolement et de contention : ' + libAns(o.registreAns); }
  function fixee(config) { return options(config).patientsAns > 0; }

  // ------------------------------------------------------------ Saisies et patients
  function pad(i) { return String(i).padStart(5, '0'); }
  /** Saisies d'un journal, lots dépliés (identifiants des saisies d'un lot : « <lot>.<n° sur 5 chiffres> »). */
  function deplier(evts) {
    var res = [];
    (evts || []).forEach(function (e) {
      if (!e || !e.id) return;
      res.push(e);
      if (e.type === 'LOT') ((e.data && e.data.evenements) || []).forEach(function (s, i) { res.push({ id: e.id + '.' + pad(i), at: s.at || e.at, by: s.by || e.by, type: s.type, data: s.data || {}, lot: e.id, rang: i }); });
    });
    return res;
  }
  function cibleFusion(fusions, id) { var n = 0; while (fusions && fusions[id] && n++ < 50) id = fusions[id]; return id; }
  /** Patients cités directement par une saisie (identifiant de fiche, donnée ajoutée d'un patient, fusion). */
  function patientsDirects(e) {
    var d = e.data || {}, r = [];
    if (typeof d.patientId === 'string' && d.patientId) r.push(d.patientId);
    if (typeof d.patient === 'string' && d.patient) r.push(d.patient);
    if (e.type === 'FUSION') { if (d.garde) r.push(d.garde); if (d.absorbe) r.push(d.absorbe); }
    if (d.entite === 'patient' && typeof d.id === 'string' && d.id) r.push(d.id);
    return r;
  }
  // Références sûres vers un objet propre à un patient : mesure d'Isocont, bris de glace, saisie visée (annulation)
  var REFERENCES = ['mesureId', 'bris', 'cible'];
  /**
   * Patients concernés par chaque saisie de tous les journaux : { idSaisie: [idsPatients] } (fiches fusionnées ramenées
   * à la fiche gardée). Une saisie sans patient direct hérite des patients de l'objet qu'elle vise (mesure, bris de
   * glace, saisie annulée) ; un lot réunit les patients de ses saisies.
   */
  function patientsDesSaisies(journaux, fusions) {
    var tout = [];
    journaux.forEach(function (j) { deplier(j.evts).forEach(function (e) { tout.push(e); }); });
    var par = {}, objets = {};
    function ajouter(t, k, ids) { var s = t[k] = t[k] || {}; ids.forEach(function (x) { s[x] = 1; }); }
    tout.forEach(function (e) {
      var ids = patientsDirects(e).map(function (x) { return cibleFusion(fusions, x); });
      if (!ids.length) return;
      ajouter(par, e.id, ids);
      var d = e.data || {};
      if (d.mesureId) ajouter(objets, 'mesureId:' + d.mesureId, ids);
      if (e.type === 'BRIS_GLACE' && d.id) ajouter(objets, 'bris:' + d.id, ids);
    });
    for (var tour = 0; tour < 3; tour++) {
      tout.forEach(function (e) {
        if (patientsDirects(e).length) return;
        var d = e.data || {}, ids = [];
        REFERENCES.forEach(function (k) {
          var v = d[k]; if (typeof v !== 'string' || !v) return;
          var o = k === 'cible' ? par[v] : objets[k + ':' + v];
          if (o) ids = ids.concat(Object.keys(o));
        });
        if (ids.length) ajouter(par, e.id, ids);
      });
    }
    // Lot : patients de ses saisies
    tout.forEach(function (e) { if (e.lot && par[e.id]) ajouter(par, e.lot, Object.keys(par[e.id])); });
    var res = {};
    Object.keys(par).forEach(function (k) { res[k] = Object.keys(par[k]); });
    return res;
  }

  // ------------------------------------------------------------ Données échues
  function finJour(iso) { var t = Date.parse(String(iso || '').slice(0, 10) + 'T23:59:59'); return isFinite(t) ? t : null; }
  /**
   * Dernière activité de chaque patient (ms ; Infinity : séjour ou mesure en cours). fiches : { id: fiche } (séjours) ;
   * mesures : [{ patientId, debut, fin }] ; parSaisie : résultat de `patientsDesSaisies` ; dates : { idSaisie: at }.
   * Retourne { activite: { id: ms }, avecMesure: { id: true } }.
   */
  function activites(fiches, mesures, parSaisie, dates, fusions) {
    var act = {}, avecMesure = {};
    function noter(id, t) { id = cibleFusion(fusions, id); if (t === null || t === undefined || (typeof t === 'number' && isNaN(t))) return; if (!(id in act) || t > act[id]) act[id] = t; }
    Object.keys(fiches || {}).forEach(function (id) {
      var f = fiches[id]; act[id] = act[id] || 0;
      (f.sejours || []).forEach(function (s) { noter(id, s.sortie ? finJour(s.sortie) : Infinity); });
    });
    (mesures || []).forEach(function (m) {
      if (!m || !m.patientId) return;
      avecMesure[cibleFusion(fusions, m.patientId)] = true;
      noter(m.patientId, typeof m.fin === 'number' ? m.fin : Infinity);
    });
    Object.keys(parSaisie || {}).forEach(function (k) {
      var d = (dates || {})[k], t = typeof d === 'number' ? d : Date.parse(d || ''); // saisies : instant en millisecondes
      if (isFinite(t)) parSaisie[k].forEach(function (id) { noter(id, t); });
    });
    return { activite: act, avecMesure: avecMesure };
  }
  function moinsAns(maintenant, n) { var d = new Date(maintenant); d.setFullYear(d.getFullYear() - n); return d.getTime(); }
  /**
   * Patients échus : [{ id, derniere, avecMesure, duree }] (fiches existantes seulement). Un patient qui a eu une mesure
   * attend les deux durées (la plus longue) ; sans durée du registre, il n'est jamais échu.
   */
  function echus(config, act, fiches, maintenant) {
    var o = options(config), res = [];
    if (!o.patientsAns) return res;
    Object.keys(fiches || {}).forEach(function (id) {
      var d = act.activite[id] || 0, m = !!act.avecMesure[id];
      if (m && !o.registreAns) return;
      var duree = m ? Math.max(o.patientsAns, o.registreAns) : o.patientsAns;
      if (d < moinsAns(maintenant, duree)) res.push({ id: id, derniere: d, avecMesure: m, duree: duree });
    });
    return res.sort(function (a, b) { return a.derniere - b.derniere; });
  }

  // ------------------------------------------------------------ Plan d'effacement
  /** Saisies annulées (annulation non annulée elle-même), d'après les saisies ANNULATION. */
  function annulees(journaux) {
    var annul = {}, cibles = {};
    journaux.forEach(function (j) { (j.evts || []).forEach(function (e) { if (e.type === 'ANNULATION' && e.data && e.data.cible) { annul[e.id] = e.data.cible; } }); });
    Object.keys(annul).forEach(function (a) { cibles[annul[a]] = (cibles[annul[a]] || []).concat([a]); });
    var res = {};
    function estAnnulee(id, n) { if (n > 20) return false; return (cibles[id] || []).some(function (a) { return !estAnnulee(a, n + 1); }); }
    Object.keys(cibles).forEach(function (id) { if (estAnnulee(id, 0)) res[id] = true; });
    return res;
  }
  /**
   * Ce qui sera effacé, journal par journal. journaux : [{ nom, evts }] (saisies telles qu'écrites, lots non dépliés) ;
   * ids : identifiants des patients échus. Retourne { supprimer: [{ journal, evt }], reecrire: [{ journal, lot, garder,
   * retirees }], gardees: [{ journal, id }] (saisies qui concernent aussi un patient non échu), saisies, patients }.
   */
  function plan(journaux, ids, fusions) {
    var echu = {}; (ids || []).forEach(function (x) { echu[x] = true; });
    var par = patientsDesSaisies(journaux, fusions), ann = annulees(journaux);
    var res = { supprimer: [], reecrire: [], gardees: [], saisies: 0, patients: Object.keys(echu).length };
    function statut(id) { var p = par[id]; if (!p || !p.length) return 'aucun'; var n = p.filter(function (x) { return echu[x]; }).length; return n === p.length ? 'echu' : (n ? 'mixte' : 'aucun'); }
    journaux.forEach(function (j) {
      (j.evts || []).forEach(function (e) {
        if (e.type !== 'LOT') {
          var s = statut(e.id);
          if (s === 'echu') { res.supprimer.push({ journal: j.nom, evt: e }); res.saisies++; }
          else if (s === 'mixte') res.gardees.push({ journal: j.nom, id: e.id });
          return;
        }
        var interieures = (e.data && e.data.evenements) || [], garder = [], retirees = 0;
        interieures.forEach(function (x, i) {
          var s = statut(e.id + '.' + pad(i));
          if (s === 'echu') retirees++;
          else { if (s === 'mixte') res.gardees.push({ journal: j.nom, id: e.id + '.' + pad(i) }); garder.push(Object.assign({}, x, { at: x.at || e.at, by: x.by || e.by })); }
        });
        if (!retirees) return;
        res.saisies += retirees;
        // Lot entièrement échu, ou annulé (sans effet) : supprimé ; sinon réécrit sans les saisies des patients échus
        if (!garder.length || ann[e.id]) res.supprimer.push({ journal: j.nom, evt: e });
        else res.reecrire.push({ journal: j.nom, lot: e, garder: garder, retirees: retirees });
      });
    });
    return res;
  }

  /** Repères à déclarer après l'effacement : { 'journal/agent': nombre de fichiers supprimés de cet agent }. */
  function parAgent(supprimer) {
    var r = {};
    supprimer.forEach(function (x) { var k = x.journal + '/' + x.evt.by; r[k] = (r[k] || 0) + 1; });
    return r;
  }

  /** Contenu de l'archive (avant chiffrement) : saisies supprimées et lots réécrits, par journal. */
  function contenuArchive(p, meta) {
    var j = {};
    p.supprimer.forEach(function (x) { (j[x.journal] = j[x.journal] || []).push(x.evt); });
    p.reecrire.forEach(function (x) { (j[x.journal] = j[x.journal] || []).push(x.lot); });
    return Object.assign({ format: FORMAT_ARCHIVE, version: 1, journaux: j }, meta || {});
  }

  /** Résumé lisible d'une archive ouverte : patients (fiche reconstituée par `reduireFiches`), saisies par journal. */
  function resumeArchive(a) {
    var n = {}; Object.keys(a.journaux || {}).forEach(function (k) { n[k] = deplier(a.journaux[k]).filter(function (e) { return e.type !== 'LOT'; }).length; });
    return { creeLe: a.creeLe || '', par: a.par || '', durees: a.durees || {}, patients: (a.patients || []).length, saisies: n };
  }

  return { FONCTION: FONCTION, TYPES: TYPES, MAX_ANS: MAX_ANS, FORMAT_ARCHIVE: FORMAT_ARCHIVE, options: options, normaliser: normaliser, resume: resume, fixee: fixee, libAns: libAns,
    deplier: deplier, patientsDesSaisies: patientsDesSaisies, activites: activites, echus: echus, annulees: annulees, plan: plan, parAgent: parAgent,
    contenuArchive: contenuArchive, resumeArchive: resumeArchive, J: J };
});
