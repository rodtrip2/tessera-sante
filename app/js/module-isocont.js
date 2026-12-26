// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Isocont — contrat déclaré au registre des modules (étape 2 du plan d'architecture, docs/architecture.md § 3).
 * Les règles restent dans rules.js et model.js ; l'interface (vues, libellés du journal, panneaux d'administration)
 * s'ajoute au contrat depuis ui-isocont.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { require('./module-patients.js'); module.exports = factory(require('./model.js'), require('./modules.js'), root); }
  else factory(root.SIC.model, root.SIC.modules, root);
})(typeof self !== 'undefined' ? self : this, function (M, registre, root) {
  'use strict';

  /**
   * Fourniture `isocont.echeancesJLD` v1 (lue par l'Agenda) : prochaine échéance JLD non encore tracée de chaque mesure en cours
   * des services demandés, dépassées ou dans les `heures` à venir (72 par défaut). Toujours calculées par le moteur
   * d'Isocont (depuis le début de la mesure), jamais recopiées. options : { maintenant, services, heures }.
   */
  var NATURES_JLD = { info: 'Information du juge', saisine: 'Saisine du juge', decision: 'Décision du juge attendue' };
  function echeancesJLD(st, options) {
    var maintenant = options.maintenant || Date.now(), horizon = maintenant + (options.heures || 72) * 36e5, res = [];
    if (!st || !st.mesures || !M) return res;
    Object.keys(st.mesures).forEach(function (k) {
      var m = st.mesures[k];
      if (typeof m.fin === 'number' || m.annulee || (options.services && options.services.indexOf(m.service) < 0)) return;
      var j = M.suiviJLD(st, m, maintenant);
      // Prochaine démarche seulement (la première non tracée), pour ne pas encombrer l'agenda des étapes suivantes
      var suivante = ['info', 'saisine', 'decision'].filter(function (n) { return j[n] && typeof j[n].echeance === 'number' && typeof j[n].effective !== 'number'; })[0];
      [suivante].forEach(function (n) {
        var e = n && j[n];
        if (!e || e.echeance > horizon) return;
        res.push({ date: e.echeance, nature: n, libelle: NATURES_JLD[n], typeMesure: m.type, service: m.service, mesure: m.id, patientId: m.patientId, cycle: j.cycle, statut: e.statut });
      });
    });
    return res.sort(function (a, b) { return a.date - b.date; });
  }

  /**
   * Mesures en cours (0.29.1, plan du service) : [{ patientId, service, lieu, csi, type, debut }]. Une mesure en soins
   * somatiques est hors du service : non comptée.
   */
  function enCours(st, options) {
    var res = [];
    if (options.au) return enCoursAu(st, options);
    if (!st || !st.mesures) return res;
    Object.keys(st.mesures).forEach(function (k) {
      var m = st.mesures[k];
      if (typeof m.fin === 'number' || m.annulee || m.somatique || (options.services && options.services.indexOf(m.service) < 0)) return;
      res.push({ patientId: m.patientId, service: m.service, lieu: m.lieu || '', csi: !!m.csi, type: m.type, debut: m.debut });
    });
    return res;
  }

  /** Mêmes mesures à un instant passé (`options.au`, 0.137.0 : chambres à une date passée), avec leur lieu d'alors. */
  function enCoursAu(st, options) {
    var res = [], t = options.au;
    if (!st || !st.mesures) return res;
    Object.keys(st.mesures).forEach(function (k) {
      var m = st.mesures[k];
      if (m.annulee || m.debut > t || (typeof m.fin === 'number' && m.fin <= t)) return;
      var sg = (Array.isArray(m.segments) ? m.segments : []).filter(function (x) { return x.debut <= t; }).pop() || m;
      if (sg.nature === 'somatique' || (options.services && options.services.indexOf(sg.service) < 0)) return;
      res.push({ patientId: m.patientId, service: sg.service, lieu: sg.lieu || '', csi: !!sg.csi, type: m.type, debut: m.debut });
    });
    return res;
  }

  /**
   * Occupation des chambres de soins intensifs (CSI) depuis `options.depuis` (module Contrôles, 14 novembre 2026) :
   * lieu, service, début et fin (null si en cours) des mesures en CSI, sans patient.
   */
  function occupationsCSI(st, options) {
    var res = [], o = options || {}, depuis = o.depuis || 0;
    if (!st || !st.mesures) return res;
    Object.keys(st.mesures).forEach(function (k) {
      var m = st.mesures[k];
      if (m.annulee || (typeof m.fin === 'number' && m.fin < depuis)) return;
      // Segments : transferts et soins somatiques changent de lieu en cours de mesure
      var segs = Array.isArray(m.segments) && m.segments.length ? m.segments : [{ debut: m.debut, service: m.service, lieu: m.lieu, csi: m.csi }];
      segs.forEach(function (sg, i) {
        var fin = i + 1 < segs.length ? segs[i + 1].debut : (typeof m.fin === 'number' ? m.fin : null);
        if (!sg.csi || !sg.lieu || (o.services && o.services.indexOf(sg.service) < 0) || (fin !== null && fin < depuis)) return;
        res.push({ service: sg.service, lieu: sg.lieu, debut: sg.debut, fin: fin });
      });
    });
    return res;
  }

  /**
   * Périodes continues d'isolement et de contention (0.160.0, module Information médicale) : une mesure est coupée par ses
   * levées temporaires, par une suspension en soins somatiques et par un changement entre espace dédié et chambre.
   * [{ mesure, patientId, service, nature, dedie, debut, fin (null si en cours), motif }]. options : { patients: [ids] }.
   */
  function periodes(st, options) {
    var res = [], o = options || {};
    if (!st || !st.mesures) return res;
    Object.keys(st.mesures).forEach(function (k) {
      var m = st.mesures[k];
      if (m.annulee || (o.patients && o.patients.indexOf(m.patientId) < 0)) return;
      var segs = Array.isArray(m.segments) && m.segments.length ? m.segments : [{ debut: m.debut, service: m.service, csi: m.csi }], fin = typeof m.fin === 'number' ? m.fin : Infinity, l = [];
      segs.forEach(function (sg, i) {
        if (sg.nature === 'somatique' && sg.mode === 'suspension') return;
        var x = { debut: Math.max(sg.debut, m.debut), fin: i + 1 < segs.length ? Math.min(segs[i + 1].debut, fin) : fin, service: sg.service, dedie: !!sg.csi }, der = l[l.length - 1];
        if (x.fin <= x.debut) return;
        if (der && der.fin === x.debut && der.dedie === x.dedie) der.fin = x.fin; else l.push(x);
      });
      (m.pauses || []).forEach(function (p) {
        var a = p.debut, b = typeof p.reprise === 'number' ? p.reprise : Infinity;
        l = l.reduce(function (r, x) {
          if (b <= x.debut || a >= x.fin) return r.concat([x]);
          return r.concat(a > x.debut ? [Object.assign({}, x, { fin: a })] : [], b < x.fin ? [Object.assign({}, x, { debut: b })] : []);
        }, []);
      });
      l.forEach(function (x) { res.push({ mesure: m.id, patientId: m.patientId, service: x.service, nature: m.type, dedie: x.dedie, debut: x.debut, fin: x.fin === Infinity ? null : x.fin, motif: m.motifRecours || '' }); });
    });
    return res.sort(function (a, b) { return a.debut - b.debut; });
  }

  /**
   * Contrôle du juge de chaque mesure en cours, ou terminée depuis moins de sept jours (0.164.0, module Documents légaux) :
   * échéances du moteur d'Isocont, ce qui est déjà tracé, et dernière information des proches du contrôle en cours.
   * [{ mesure, patientId, service, type, debut, fin, cycle, info, saisine, decision, tiers }]. options : { maintenant, services }.
   */
  function suiviJuge(st, options) {
    var o = options || {}, maintenant = o.maintenant || Date.now(), res = [];
    if (!st || !st.mesures || !M) return res;
    Object.keys(st.mesures).forEach(function (k) {
      var m = st.mesures[k];
      if (m.annulee || (typeof m.fin === 'number' && m.fin < maintenant - 7 * 864e5) || (o.services && o.services.indexOf(m.service) < 0)) return;
      var j = M.suiviJLD(st, m, maintenant), t = M.tiersCycle(m, j.cycle);
      function e(n) { return { echeance: j[n].echeance, effective: typeof j[n].effective === 'number' ? j[n].effective : null }; }
      res.push({ mesure: m.id, patientId: m.patientId, service: m.service, type: m.type, debut: j.suite ? j.suite.debut : m.debut, fin: typeof m.fin === 'number' ? m.fin : null, cycle: j.cycle, info: e('info'), saisine: e('saisine'), decision: e('decision'),
        tiers: t ? { statut: t.statut, personne: t.personne || '', date: t.date, par: M.libInformateur(st.config, t) } : null });
    });
    return res;
  }

  var contrat = {
    // Identité
    id: 'isocont',
    libelle: 'Isolement et contention',
    version: '1.67.1',          // règles d'Isocont reprises (Suivi-mesures-isocont 1.67.1)
    // Présentation déclarée (0.113.0) : icône (tracés 24 × 24), thème de l'administration, favoris proposés
    dessin: ['M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16', 'M2 21h20', 'M9 10h6v6H9z', 'M12 13v1'], theme: 'soins',
    groupes: [{ groupe: 'seul' }, { groupe: 'unite', rang: 5, onglets: ['tableau', 'surveillance'] }], epingle: { rang: 4, roles: ['IDE', 'AS'] }, rangAdmin: 1,
    icone: 'IC',

    // Accès cochables pour les rôles, et droits liés (règles du socle, données du module : model.js)
    acces: M.ACCES,
    droits: M.droits,

    // Saisies : types propres au module, champ logique pour les conflits, reconstitution de l'état
    saisies: {
      // (PATIENT, MODE_HOSPI, FUSION : saisies du module Patients, lues à la volée et reconstituées ici comme avant)
      types: ['MESURE_DEBUT', 'MESURE_FIN', 'PAUSE', 'REPRISE', 'TIERS', 'JLD', 'RECOURS',
        'PROFESSIONNEL', 'INFORMATION', 'TRANSFERT', 'SOMATIQUE', 'SOMATIQUE_RETOUR', 'ENTRETIEN', 'PROPOSITION', 'CORRECTION',
        'REFUS_PROPOSITION', 'STATS'],
      champ: M.champ,
      services: M.servicesSaisie,   // services concernés par une saisie (visibilité du journal)
      cibles: M.servicesCibles,     // services sur lesquels une saisie agit (activation du module par service)
      reduire: M.reduire
    },

    // Réglages : valeurs par défaut, groupes de l'export des réglages, réglages jamais exportés
    reglages: { defaut: M.CONFIG_DEFAUT, groupes: M.GROUPES_REGLAGES, exclus: M.REGLAGES_EXCLUS },

    // Vues : onglets du module (« Journal » et « Administration » appartiennent au socle)
    vues: {
      onglets: [
        // Onglet « Patients » d'Isocont : statistiques d'isolement et de contention par patient (décision du porteur du
        // 7 novembre 2026 : gardé tel quel dans la fenêtre d'Isocont ; la liste des patients a sa propre fenêtre)
        { code: 'patients', libelle: 'Patients' },
        { code: 'tableau', libelle: 'Tableau de bord' }, { code: 'mesures', libelle: 'Mesures' },
        { code: 'jld', libelle: 'JLD' }, { code: 'surveillance', libelle: 'Surveillance CSI' }, { code: 'registre', libelle: 'Registre' },
        { code: 'stats', libelle: 'Statistiques' }, { code: 'plan', libelle: 'Chambres' }
      ].map(function (o) { o.masquable = M.ONGLETS_MASQUABLES.indexOf(o.code) >= 0; return o; })
    },

    // Migrations : aucune pour l'instant (le paramétrage d'Isocont 1.67 est repris tel quel)
    migrations: [],

    // Jeu de formation : données fictives générées à partir du paramétrage réel (demo.js)
    formation: { generer: function (config) { return root.SIC.donneesFictives({ config: config }); } },

    // Fournitures : lues à la volée par d'autres modules (calcul à brancher avec l'Agenda, étape 6)
    fournitures: [
      { nom: 'isocont.echeancesJLD', version: 1, libelle: 'les échéances des mesures d’isolement et de contention', niveau: 'clinique', acces: 'jld', lire: echeancesJLD,
        champs: ['date', 'nature', 'typeMesure', 'service', 'mesure', 'patientId', 'statut'] },
      { nom: 'isocont.enCours', version: 1, libelle: 'les mesures d’isolement et de contention en cours', niveau: 'clinique', acces: 'lecture', lire: enCours, champs: ['patientId', 'service', 'lieu', 'csi', 'type', 'debut'] },
      { nom: 'isocont.periodes', version: 1, libelle: 'les périodes d’isolement et de contention', niveau: 'clinique', acces: 'lecture', lire: periodes, champs: ['mesure', 'patientId', 'service', 'nature', 'dedie', 'debut', 'fin', 'motif'] },
      { nom: 'isocont.suiviJuge', version: 1, libelle: 'les contrôles du juge des mesures d’isolement et de contention', niveau: 'clinique', acces: 'jld', lire: suiviJuge, champs: ['mesure', 'patientId', 'service', 'type', 'debut', 'fin', 'cycle', 'info', 'saisine', 'decision', 'tiers'] },
      { nom: 'isocont.occupationsCSI', version: 1, libelle: 'l’occupation des chambres d’isolement', niveau: 'ordinaire', acces: 'lecture', lire: occupationsCSI, champs: ['service', 'lieu', 'debut', 'fin'] }
    ],

    // Besoins : la fiche commune du module Patients (étape 5), indispensable
    // Nouvelle mesure proposée par un autre module (Chambres, 0.137.0) : l'agent complète et valide lui-même
    formulaires: [{ nom: 'isocont.mesure', version: 1, libelle: 'Nouvelle mesure d’isolement ou de contention', niveau: 'clinique', champs: [{ cle: 'patient', libelle: 'Patient' }, { cle: 'service', libelle: 'Service' }, { cle: 'lieu', libelle: 'Lieu' }] },
      // Documents légaux (0.164.0) : l'appel aux proches et l'envoi au juge se notent une seule fois, ici
      { nom: 'isocont.tiers', version: 1, libelle: 'Information des proches', niveau: 'clinique', champs: [{ cle: 'mesure', libelle: 'Mesure' }] },
      { nom: 'isocont.jld', version: 1, libelle: 'Envoi au juge ou décision reçue', niveau: 'clinique', champs: [{ cle: 'mesure', libelle: 'Mesure' }, { cle: 'nature', libelle: 'Nature' }, { cle: 'date', libelle: 'Date et heure' }] }],
    besoins: [{ fourniture: 'patients.fiches', version: 1, obligatoire: true }]
  };

  registre.declarer(contrat);
  return { contrat: contrat };
});
