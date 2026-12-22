// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Prescriptions et surveillance (0.132.0) : extrait fictif des listes (aucun livret réel dans le
 * dépôt) et prescriptions fictives montrant les cas de figure : traitement à heures fixes, si besoin, perfusion, produit
 * de la liste IDE, protocole, modifié, suspendu, arrêté, à venir ; soins avec dispositifs médicaux, surveillances,
 * examens. Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'prescriptions', module: 'prescriptions', rang: 130, generer: function (c) {
    var L = SIC.listesSoins, P = SIC.prescriptions, ajouter = c.ajouter, t = c.t, U1 = c.U1, U2 = c.U2;
    if (!L || !P) return;
    var liste = function (code, elements, service, h) { ajouter(t(h || -24 * 30), 'PRESCRIPTIONS_LISTE', { liste: code, service: service || '*', mode: 'ajouter', elements: elements }); };
    var TRT = {};
    var trt = [['T01', 'Paracétamol', 'cp 1 g', 'PO', '1', 'cp', 'ide'], ['T02', 'Lorazépam', 'cp sécable 1 mg', 'PO, SL', '1', 'cp'], ['T03', 'Cyamémazine', 'sol. buv. 40 mg/ml', 'PO', '25', 'goutte'], ['T04', 'Loxapine', 'sol. inj. 50 mg/2 ml', 'IM', '1', 'ampoule'],
      ['T05', 'Quétiapine', 'cp LP 50 mg', 'PO', '1', 'cp', '', 'entier'], ['T06', 'Lactulose', 'sol. buv. 10 g/15 ml', 'PO', '1', 'sachet', 'ide'], ['T07', 'Nicotine', 'dispositif transdermique 21 mg/24 h', 'TD', '1', 'patch', 'ide'], ['T08', 'Salbutamol', 'aérosol 100 µg/bouffée', 'INH', '2', 'bouffée'],
      ['T09', 'Chlorure de sodium 0,9 %', 'poche 500 ml', 'IV, HDC', '', ''], ['T10', 'Morphine', 'cp LP 10 mg', 'PO', '1', 'cp', '', 'entier', 'stup'], ['T11', 'Carbomère', 'gel ophtalmique 0,2 %', 'OPH', '1', 'goutte', 'ide'], ['T12', 'Oxygène', 'gaz médical', 'O2', '2', 'l/min']]
      .map(function (x) { return (TRT[x[0]] = { code: x[0], dci: x[1] + ' (fictif)', dosage: x[2], voies: x[3], quantite: x[4], unite: x[5], ide: x[6] === 'ide', entier: x[7] === 'entier', stupefiant: x[8] === 'stup' }); });
    liste('traitements', trt);
    liste('dm', [['DM01', 'Compresses stériles 10 × 10 cm', 'compresses'], ['DM02', 'Compresses non stériles', 'compresses'], ['DM03', 'Sérum physiologique 10 ml, dosette de lavage', 'lavage'], ['DM04', 'Pansement hydrocolloïde', 'pansements'], ['DM05', 'Pansement hydrocellulaire', 'pansements'],
      ['DM06', 'Pansement adhésif avec compresse', 'pansements'], ['DM07', 'Film transparent adhésif', 'fixation'], ['DM08', 'Bande extensible', 'fixation'], ['DM09', 'Cathéter court 20 G', 'abord veineux'], ['DM10', 'Gants stériles', 'protection']]
      .map(function (x) { return { code: x[0], libelle: x[1], categorie: x[2] }; }));
    ['soins', 'surveillances'].forEach(function (k) { liste(k, L.DEPART[k]); });
    liste('examens', L.DEPART.examens.map(function (x) { return Object.assign({}, x, { lieu: x.type === 'biologie' ? 'Laboratoire (fictif)' : 'Plateau technique (fictif)', qui: ['EXA-ION', 'EXA-ECG'].indexOf(x.code) >= 0 ? 'proto' : 'med' }); }));
    liste('protocoles', [['PRO-DOU-03', 'Prise en charge de la douleur (fictif)', 'medical'], ['PRO-HYP-01', 'Hypoglycémie : resucrage (fictif)', 'medical'], ['PRO-CHU-02', 'Prévention des chutes (fictif)', 'paramedical']].map(function (x) { return { code: x[0], libelle: x[1], type: x[2] }; }));
    // Le cadre de l'Unité 1 a ajouté un soin à la liste de son service
    liste('soins', [{ code: 'U1-CAL', libelle: 'Accompagnement en salon d’apaisement (fictif)', qui: 'as' }], U1, -24 * 12);

    var n = 0, dh = function (h) { return P.local(t(h)); }, rx = function (patient, h, d, service, nom) {
      var id = 'RX-DEMO' + (++n), k = { id: id, patientId: patient, sejour: 'S' + patient, service: service || U1 };
      ajouter(t(h), 'PRESCRIPTION', Object.assign({ origine: 'medicale', nom: nom || 'Dr Arnaud (fictif)', debut: dh(h) }, k, d), nom ? 'demo-a' : 'demo');
      return k;
    };
    var trait = function (code, d) { var x = TRT[code]; return Object.assign({ categorie: 'traitement', liste: 'traitements', element: code, libelle: x.dci, dosage: x.dosage, voie: x.voies.split(',')[0], quantite: x.quantite, unite: x.unite, stupefiant: x.stupefiant }, d); };
    var acte = function (categorie, l, code, d) { var x = L.DEPART[l].filter(function (y) { return y.code === code; })[0]; return Object.assign({ categorie: categorie, liste: l, element: code, libelle: x.libelle, qui: x.qui }, d); };
    var IDE = 'Agent A (fictif)';
    var lor = rx('P01', -72, trait('T02', { rythme: { type: 'heures', heures: ['08:00', '12:00', '20:00'] } }));
    ajouter(t(-20), 'PRESCRIPTION_MODIFICATION', Object.assign({}, lor, trait('T02', { rythme: { type: 'heures', heures: ['08:00', '20:00'] }, debut: dh(-20), consigne: 'Vérifier la prise (fictif).', nom: 'Dr Arnaud (fictif)' })));
    rx('P01', -70, trait('T03', { rythme: { type: 'besoin', indication: 'anxiété, après entretien (fictif)', minimum: 6, maximum: 3 } }));
    rx('P01', -48, trait('T01', { origine: 'liste', rythme: { type: 'besoin', indication: 'douleur (fictif)', minimum: 6, maximum: 3 } }), U1, IDE);
    var que = rx('P01', -60, trait('T05', { rythme: { type: 'heures', heures: ['22:00'] } }));
    ajouter(t(-6), 'PRESCRIPTION_ETAT', Object.assign({ etat: 'suspendue', motif: 'en attente de l’électrocardiogramme (fictif)', nom: 'Dr Arnaud (fictif)' }, que));
    var zop = rx('P01', -90, trait('T04', { rythme: { type: 'une' } }));
    ajouter(t(-66), 'PRESCRIPTION_ETAT', Object.assign({ etat: 'arretee', motif: 'relais par voie orale (fictif)', nom: 'Dr Arnaud (fictif)' }, zop));
    rx('P01', -24, acte('soin', 'soins', 'SOI-PAN', { origine: 'propre', rythme: { type: 'jours', intervalle: 2, heures: ['10:30'] }, dm: [{ code: 'DM03', libelle: 'Sérum physiologique 10 ml, dosette de lavage' }, { code: 'DM01', libelle: 'Compresses stériles 10 × 10 cm' }, { code: 'DM06', libelle: 'Pansement adhésif avec compresse' }], consigne: 'Plaie superficielle de la main (fictif).' }), U1, IDE);
    rx('P01', -40, acte('soin', 'surveillances', 'SUR-PAR', { rythme: { type: 'heures', heures: ['08:00', '18:00'] }, appel: 'tension systolique inférieure à 90 (fictif)' }));
    rx('P01', -5, acte('examen', 'examens', 'EXA-ECG', { rythme: { type: 'une' }, precision: 'avant reprise du traitement (fictif)' }));
    rx('P02', -30, trait('T09', { quantite: '', unite: '', rythme: { type: 'continu' }, perfusion: { poche: 500, mode: '24h', valeur: 1500, materiel: 'gravite', gouttes: 20 }, consigne: 'Réévaluer demain (fictif).' }), U1);
    rx('P02', -30, acte('soin', 'surveillances', 'SUR-HYD', { rythme: { type: 'heures', heures: ['08:00', '12:00', '18:00'] } }));
    rx('P02', -4, acte('examen', 'examens', 'EXA-ION', { origine: 'protocole', protocole: 'PRO-HYP-01 · Hypoglycémie : resucrage (fictif)', rythme: { type: 'une' }, jeun: true, debut: dh(16) }), U1, IDE);
    rx('P04', -50, trait('T07', { origine: 'liste', rythme: { type: 'heures', heures: ['08:00'] } }), U2, IDE);
  } });
})(typeof self !== 'undefined' ? self : this);
