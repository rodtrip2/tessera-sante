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
 *
 * Deuxième étape (décisions du porteur du 13 décembre 2026, 0.105.0) : les autres données datées, objet par objet
 * (rendez-vous, réservation, demande de travaux, message, contrôle, audit, instantané, document effacé…). Chaque module
 * déclare dans son contrat (`conservation`) les types de saisies qui forment ses objets, le champ qui les relie et la
 * durée qui s'applique ; un objet est échu quand sa dernière activité (dernière saisie, dates de l'objet, répétition
 * terminée) dépasse la durée. Les durées déjà présentes dans les modules (messagerie, registre des contrôles,
 * instantanés) servent telles quelles ; les autres sont réglées par catégorie, « non fixée » par défaut.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(function () { return require('./modules.js'); });
  else (root.SIC = root.SIC || {}).conservation = factory(function () { return root.SIC.modules; });
})(typeof self !== 'undefined' ? self : this, function (registreModules) {
  'use strict';

  var FONCTION = 'effacement-donnees';
  var MAX_ANS = 100;
  var TYPES = [
    { code: 'patients', libelle: 'Données des patients (tous modules)', depart: 'dernière activité du patient (sortie, fin de mesure, dernière saisie)' },
    { code: 'registre', libelle: 'Registre d’isolement et de contention', depart: 'fin de la dernière mesure du patient' }
  ];
  /** Catégories de la deuxième étape réglées ici (mois ; les autres durées sont celles des modules). */
  var CATEGORIES = [
    { code: 'organisation', libelle: 'Organisation du service (agenda, véhicules, salles, travaux, retours sur Tessera)', depart: 'dernière activité de l’élément (date prévue, fin de la répétition, dernière saisie)' },
    { code: 'audits', libelle: 'Audits internes', depart: 'dernière saisie de l’audit' },
    { code: 'documents', libelle: 'Documents supprimés (corbeille vidée, devenus illisibles)', depart: 'dernière saisie du document' },
    // Données du personnel (0.106.0) : effacées par année civile close, une fois la durée passée depuis sa fin
    { code: 'conges', libelle: 'Congés et absences des agents', depart: 'fin de l’année civile du congé ou de l’absence', personnel: true },
    { code: 'heures', libelle: 'Heures supplémentaires et récupérations', depart: 'fin de l’année civile des heures', personnel: true },
    { code: 'formations', libelle: 'Formations des agents (sessions, inscriptions)', depart: 'fin de l’année civile de la formation', personnel: true },
    { code: 'entretiens', libelle: 'Entretiens des agents', depart: 'fin de l’année civile de la dernière mise à jour', personnel: true }
  ];
  /**
   * Catégories déclarées par les modules (0.113.0) : `conservation.duree` du contrat ({ libelle, depart, personnel })
   * ajoute la catégorie du module aux réglages de conservation, sans toucher au socle. Code déjà pris : ignoré.
   */
  function categories() {
    var reg = null; try { reg = registreModules(); } catch (e) { reg = null; }
    var res = CATEGORIES.slice(), codes = {};
    res.forEach(function (c) { codes[c.code] = 1; });
    if (!reg || typeof reg.liste !== 'function') return res;
    reg.liste().forEach(function (m) {
      [].concat(m.conservation || []).forEach(function (d) {
        if (!d || !d.duree || !/^[a-z][a-z0-9-]{1,30}$/.test(String(d.categorie || '')) || codes[d.categorie]) return;
        codes[d.categorie] = 1;
        res.push({ code: d.categorie, libelle: String(d.duree.libelle || d.libelle || m.libelle), depart: String(d.duree.depart || 'dernière saisie de l’élément'), personnel: d.duree.personnel === true || undefined, module: m.id });
      });
    });
    return res;
  }
  var MAX_MOIS = 1200;
  var FORMAT_ARCHIVE = 'tessera-archive-effacement';
  var J = 864e5;

  function ans(v) { var n = Math.round(+v || 0); return n >= 1 && n <= MAX_ANS ? n : 0; }
  /** Réglages validés : { patientsAns, registreAns } (0 : durée non fixée). */
  function mois(v) { var n = Math.round(+v || 0); return n >= 1 && n <= MAX_MOIS ? n : 0; }
  /** Réglages validés : { patientsAns, registreAns, organisationMois, auditsMois, documentsMois } (0 : durée non fixée). */
  function options(config) {
    var r = (config && config.conservation) || {}, o = { patientsAns: ans(r.patientsAns), registreAns: ans(r.registreAns) };
    categories().forEach(function (c) { o[c.code + 'Mois'] = mois(r[c.code + 'Mois']); });
    return o;
  }
  function normaliser(v) { var o = options({ conservation: v }), r = {}; Object.keys(o).forEach(function (k) { if (o[k]) r[k] = o[k]; }); return r; }
  function libAns(n) { return n ? n + ' an' + (n > 1 ? 's' : '') : 'non fixée'; }
  function libMois(n) { return n ? (n % 12 === 0 ? libAns(n / 12) : n + ' mois') : 'non fixée'; }
  function resume(v) {
    var o = options({ conservation: v });
    return 'données des patients : ' + libAns(o.patientsAns) + ' ; registre d’isolement et de contention : ' + libAns(o.registreAns) +
      categories().map(function (c) { return ' ; ' + c.code + ' : ' + libMois(o[c.code + 'Mois']); }).join('');
  }
  /** Durée des patients fixée (première étape). */
  function fixee(config) { return options(config).patientsAns > 0; }
  /** Durée d'une catégorie de la deuxième étape (mois ; 0 : non fixée). */
  function moisCategorie(config, code) { return options(config)[code + 'Mois'] || 0; }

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

  // ------------------------------------------------------------ Objets datés des modules (deuxième étape)
  function instant(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(v)) return null;
    var t = Date.parse(v.length === 10 ? v + 'T23:59:59' : v); return isFinite(t) ? t : null;
  }
  /** Répétition sans fin (agenda : `regularite.jusquAu`, salles : `repetition.jusqua`) : l'objet reste actif. */
  function repetee(d) {
    var r = d.regularite || d.repetition;
    if (!r) return null;
    if (typeof r === 'string') return r === 'aucune' ? null : Infinity;
    if (typeof r !== 'object' || !r.type || r.type === 'aucune') return null;
    var f = instant(r.jusquAu || r.jusqua || '');
    return f === null ? Infinity : f;
  }
  /** Dernière activité portée par une saisie : son instant d'écriture, les dates de l'objet, la fin de sa répétition. */
  function activiteSaisie(e) {
    var d = e.data || {}, t = instant(e.at) || 0;
    ['fin', 'debut', 'date', 'jour', 'jusquau'].forEach(function (k) { var x = instant(d[k]); if (x !== null && x > t) t = x; });
    // Année (droits, corrections de solde) : fin de l'année
    if (/^\d{4}$/.test(String(d.annee || ''))) { var fa = new Date(+d.annee, 11, 31, 23, 59, 59).getTime(); if (fa > t) t = fa; }
    var r = repetee(d); if (r !== null && r > t) t = r;
    return t;
  }
  /** Fin de l'année civile d'un instant (données du personnel : effacées par année close). */
  function finAnnee(t) { if (!isFinite(t)) return t; var d = new Date(t); return new Date(d.getFullYear(), 11, 31, 23, 59, 59).getTime(); }
  function moinsMois(maintenant, n) { var d = new Date(maintenant); d.setMonth(d.getMonth() - n); return d.getTime(); }
  /**
   * Objets échus des modules. decls : [{ module, categorie, libelle, mois (durée, 0 : non fixée), objets: { TYPE: champ
   * ou fonction (data) → clé }, exige (type de saisie requis : objet seulement effaçable s'il en a une), parAnnee (compté
   * depuis la fin de l'année civile de sa dernière activité : soldes annuels intacts) }]. Retourne { ids: { idSaisie: true },
   * objets: [{ module, categorie, id, derniere, saisies }] }.
   */
  function objetsEchus(journaux, decls, maintenant) {
    var parType = {};
    (decls || []).forEach(function (d) { if (d && d.mois > 0) Object.keys(d.objets || {}).forEach(function (t) { parType[t] = d; }); });
    var groupes = {};
    (journaux || []).forEach(function (j) {
      deplier(j.evts).forEach(function (e) {
        var d = parType[e.type]; if (!d) return;
        var champ = d.objets[e.type], v = typeof champ === 'function' ? champ(e.data || {}) : (e.data || {})[champ];
        if (v === undefined || v === null || v === '' || typeof v === 'object') return;
        var k = d.module + '\u0000' + v, g = groupes[k] || (groupes[k] = { decl: d, id: String(v), ids: [], derniere: 0, types: {} });
        g.ids.push(e.id); g.types[e.type] = true;
        var a = activiteSaisie(e); if (a > g.derniere) g.derniere = a;
      });
    });
    var res = { ids: {}, objets: [] };
    Object.keys(groupes).forEach(function (k) {
      var g = groupes[k], d = g.decl;
      if (d.exige && !g.types[d.exige]) return;
      if (d.parAnnee) g.derniere = finAnnee(g.derniere);
      if (!(g.derniere < moinsMois(maintenant, d.mois))) return;
      g.ids.forEach(function (id) { res.ids[id] = true; });
      res.objets.push({ module: d.module, categorie: d.categorie, libelle: d.libelle || d.module, id: g.id, derniere: g.derniere, saisies: g.ids.length });
    });
    res.objets.sort(function (a, b) { return a.derniere - b.derniere; });
    return res;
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
  function plan(journaux, ids, fusions, objets) {
    var echu = {}; (ids || []).forEach(function (x) { echu[x] = true; });
    var par = patientsDesSaisies(journaux, fusions), ann = annulees(journaux), obj = (objets && objets.ids) || {};
    var res = { supprimer: [], reecrire: [], gardees: [], saisies: 0, patients: Object.keys(echu).length, objets: ((objets && objets.objets) || []).length };
    // Saisie d'un objet échu (deuxième étape) : effacée avec son objet ; sinon, règle des patients (première étape)
    function statut(id) { if (obj[id]) return 'echu'; var p = par[id]; if (!p || !p.length) return 'aucun'; var n = p.filter(function (x) { return echu[x]; }).length; return n === p.length ? 'echu' : (n ? 'mixte' : 'aucun'); }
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
    return { creeLe: a.creeLe || '', par: a.par || '', durees: a.durees || {}, patients: (a.patients || []).length, objets: (a.objets || []).length, saisies: n };
  }

  return { FONCTION: FONCTION, TYPES: TYPES, CATEGORIES: CATEGORIES, categories: categories, MAX_ANS: MAX_ANS, MAX_MOIS: MAX_MOIS, libMois: libMois, moisCategorie: moisCategorie,
    objetsEchus: objetsEchus, activiteSaisie: activiteSaisie, FORMAT_ARCHIVE: FORMAT_ARCHIVE, options: options, normaliser: normaliser, resume: resume, fixee: fixee, libAns: libAns,
    deplier: deplier, patientsDesSaisies: patientsDesSaisies, activites: activites, echus: echus, annulees: annulees, plan: plan, parAgent: parAgent,
    contenuArchive: contenuArchive, resumeArchive: resumeArchive, J: J };
});
