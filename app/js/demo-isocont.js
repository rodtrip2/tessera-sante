// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Isolement et contention (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'isocont', module: 'isocont', rang: 20, generer: function (c) {
    var CSI1 = c.CSI1, CSI2 = c.CSI2, CSIA = c.CSIA, H = c.H, J = c.J, U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, jour = c.jour, now = c.now, periodes = c.periodes, t = c.t;
    var nMes = 0;
    function mesure(patientId, service, type, debutH, finH, lieu, psy, opts) {
      opts = opts || {};
      var id = 'M' + String(++nMes).padStart(3, '0');
      var csi = lieu.indexOf('Chambre ') !== 0;   // les lieux hors CSI sont écrits « Chambre n »
      // opts.saisieH : mesure saisie après coup (alerte au cadre des numéros du registre décalés)
      ajouter(t(opts.saisieH != null ? opts.saisieH : debutH), 'MESURE_DEBUT', { mesureId: id, patientId: patientId, service: service, typeMesure: type, debut: t(debutH), lieu: csi ? lieu : 'Chambre ' + lieu.replace(/^Chambre /, ''), csi: csi, psychiatre: psy, exception: !!opts.exception, modeHospi: '' });
      if (opts.tiers) ajouter(t(opts.saisieH != null ? opts.saisieH + 0.005 : debutH + 1), 'TIERS', { mesureId: id, cycle: 1, statut: opts.tiers, personne: opts.personne || '', informateur: opts.informateur || 'PSYCHIATRE', nomInformateur: opts.informateur === 'IDE' ? '' : psy, date: t(debutH + 1) });
      (opts.jld || []).forEach(function (j) { ajouter(t(j[2]), 'JLD', { mesureId: id, cycle: j[0], nature: j[1], date: t(j[2]), decision: j[3] || null }); });
      (opts.pauses || []).forEach(function (pz) {
        ajouter(t(pz[0]), 'PAUSE', { mesureId: id, debut: t(pz[0]), reprisePrevue: t(pz[1]), psychiatre: psy, motif: pz[3] || '' });
        if (pz[2] !== null) ajouter(t(pz[2]), 'REPRISE', { mesureId: id, date: t(pz[2]) });
      });
      if (finH !== null) ajouter(t(opts.saisieH != null ? Math.max(finH, opts.saisieH + 0.01) : finH), 'MESURE_FIN', { mesureId: id, fin: t(finH), psychiatre: psy });
      return id;
    }

    // Historique de l'année (registre) — Unité 1
    var debutAnnee = (new Date(new Date(now).getFullYear(), 0, 1).getTime() - now) / H;
    var hist = Math.min(-24 * 20, debutAnnee + 24 * 20);
    mesure('P03', U1, 'Isolement', hist, hist + 18, CSI1, 'Dr Arnaud (fictif)', { tiers: 'INFORME', personne: 'Mère' });
    mesure('P02', U1, 'Isolement', hist + 24 * 30, hist + 24 * 31 + 6, CSI2, 'Dr Benoît (fictif)', { tiers: 'TENTATIVE', informateur: 'IDE' });
    mesure('P02', U1, 'Contention', hist + 24 * 30 + 4, hist + 24 * 30 + 10, CSI2, 'Dr Benoît (fictif)', { tiers: 'INFORME', personne: 'Frère' });
    mesure('P05', U1, 'Contention', hist + 24 * 60, hist + 24 * 60 + 3, 'Chambre 12', 'Dr Chen (fictif)', { exception: true, tiers: 'PAS_DE_TIERS' });
    mesure('P01', U1, 'Isolement', hist + 24 * 90, hist + 24 * 90 + 9, 'Chambre 8', 'Dr Arnaud (fictif)', { tiers: 'REFUS_PATIENT' });

    // Mesures récentes
    // ALPHA : isolement terminé il y a 10 jours (20 h), puis isolement en cours depuis 60 h
    mesure('P01', U1, 'Isolement', -24 * 10 - 20, -24 * 10, CSI1, 'Dr Arnaud (fictif)', { tiers: 'INFORME', personne: 'Sœur' });
    mesure('P01', U1, 'Isolement', -60, null, CSI1, 'Dr Arnaud (fictif)', {
      tiers: 'INFORME', personne: 'Sœur',
      jld: [[1, 'INFO', -33], [1, 'SAISINE', -10]],
      pauses: [[-28, -27, -27, 'Repas'], [-8, -7.5, -7.25, 'Hygiène, douche']]
    });
    // BRAVO : isolement depuis 26 h, contention en CSI depuis 20 h ; isolement précédent terminé 14 h avant (moins de
    // 48 h) : pour le juge, une seule mesure, cumul de la suite (0.84.0)
    mesure('P02', U1, 'Isolement', -50, -40, CSI2, 'Dr Benoît (fictif)', { tiers: 'INFORME', personne: 'Frère' });
    mesure('P02', U1, 'Isolement', -26, null, CSI2, 'Dr Benoît (fictif)', { tiers: 'INFORME', personne: 'Frère' });
    mesure('P02', U1, 'Contention', -20, null, CSI2, 'Dr Benoît (fictif)');
    // ECHO : contention hors espace d'isolement d'il y a 4 jours, saisie il y a 3 heures : numéros du registre décalés,
    // signalés au cadre (0.84.0)
    mesure('P05', U1, 'Contention', -24 * 4, -24 * 4 + 2, 'Chambre 12', 'Dr Chen (fictif)', { exception: true, tiers: 'PAS_DE_TIERS', saisieH: -3 });
    // CHARLIE : isolement hors CSI terminé il y a 3 jours
    mesure('P03', U1, 'Isolement', -24 * 3 - 10, -24 * 3, 'Chambre 14', 'Dr Chen (fictif)', { tiers: 'PAS_DE_TIERS' });
    // DELTA (Unité 2) : isolement long, deux maintiens du JLD ; le second rendu à la 170e heure, avant la 192e : au
    // cycle 3, le délai de sept jours court depuis cette décision (0.76.0) et l'échéance tombe 22 h plus tôt
    mesure('P04', U2, 'Isolement', -300, null, CSIA, 'Dr Diallo (fictif)', {
      tiers: 'INFORME', personne: 'Curateur',
      jld: [[1, 'INFO', -254], [1, 'SAISINE', -230], [1, 'DECISION', -210, 'MAINTIEN'], [2, 'INFO', -160], [2, 'SAISINE', -150], [2, 'DECISION', -130, 'MAINTIEN']],
      pauses: [[-0.75, 1.25, null, 'Visite']]
    });

    // Professionnels en CSI — Unité 1, derniers postes (certains incomplets)
    var noms = [['Agent A (fictif)', 'IDE'], ['Agent B (fictif)', 'AS'], ['Agent C (fictif)', 'IDE'], ['Agent D (fictif)', 'AS'], ['Agent E (fictif)', 'IDE']];
    for (var jour = 2; jour >= 0; jour--) {
      var d = new Date(now - jour * J);
      var dateISO = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      periodes.forEach(function (p, i) {
        var debutPoste = new Date(d.getFullYear(), d.getMonth(), d.getDate(), p[1]).getTime();
        if (debutPoste > now - 2 * H) return;
        var nb = (jour === 0 && i > 0) ? 1 : 2;
        for (var k = 0; k < nb; k++) {
          var a = noms[(jour * 3 + i + k) % noms.length];
          ajouter(debutPoste + H + k * 60000, 'PROFESSIONNEL', { service: U1, date: dateISO, periode: p[0], nom: a[0], fonction: a[1] });
        }
      });
    }
    c.noms = noms;
  } });
})(typeof self !== 'undefined' ? self : this);
