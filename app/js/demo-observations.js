// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Observations médicales et bons somatiques (0.139.0), tout est fictif : observations de plusieurs
 * natures, donnée de tiers, réservée au pôle, rectificatif, erreur de patient, examen somatique d'entrée tracé ou non,
 * antécédents, réévaluation dépassée ; bons en attente (dont un urgent et un venu d'une transmission), pris en charge,
 * conclu, annulé. Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'observations', module: 'observations', rang: 133, generer: function (c) {
    var O = SIC.observations, t = c.t, n = 0, IDE = 'Agent A (fictif)', PSY = 'Dr Arnaud (fictif)', SOM = 'Dr Martin (fictif)';
    if (!O) return;
    function dh(h) { return SIC.transmissionsCiblees.local(t(h)); }
    function base(p, sv) { return { patientId: p, sejour: 'S' + p, service: sv || c.U1, pole: 'PSM' }; }
    function par(nom) { return nom === IDE ? 'demo-a' : nom === SOM ? 'demo-som' : 'demo-psy'; }
    function code(liste, libelle) { return (liste.filter(function (x) { return x.libelle === libelle; })[0] || { code: '' }).code; }
    function obs(p, h, nature, texte, d, nom, sv) {
      var k = Object.assign(base(p, sv), { id: 'OM-DEMO' + (++n) });
      c.ajouter(t(h), 'OBSERVATION', Object.assign({ nom: nom || PSY, heure: dh(h), nature: nature, codeNature: code(O.NATURES, nature), texte: texte }, k, d), par(nom || PSY));
      return k;
    }
    function bon(p, h, motif, delai, texte, d, sv) {
      var k = Object.assign(base(p, sv), { id: 'BS-DEMO' + (++n) });
      c.ajouter(t(h), 'BON_SOMATIQUE', Object.assign({ nom: IDE, heure: dh(h), motif: motif, codeMotif: code(O.MOTIFS_BON, motif), delai: delai, texte: texte }, k, d), 'demo-a');
      return k;
    }
    function suite(k, h, type, d, nom) { c.ajouter(t(h), type, Object.assign({ nom: nom || SOM, heure: dh(h) }, k, d), par(nom || SOM)); }

    obs('P01', -70, 'Examen somatique d’entrée', 'Examen sans particularité. Tension à recontrôler (fictif).', {}, SOM);
    obs('P01', -69, 'Observation d’entrée', 'Adressé par les urgences pour un état d’agitation anxieuse. Contact possible, discours cohérent (fictif).');
    obs('P01', -45, 'Entretien avec l’entourage', 'La sœur décrit un isolement progressif depuis l’été (fictif).', { conf: { tiers: true } });
    var evo = obs('P01', -21, 'Évolution', 'Apaisement net, sommeil encore fragile. Traitement ajusté (fictif).');
    suite(evo, -20, 'OBSERVATION_RECTIFICATIF', { motif: 'Information incomplète', texte: 'Accord donné pour une sortie accompagnée dans le parc (fictif).' }, PSY);
    obs('P01', -4, 'Entretien médical', 'Évoque un conflit familial ancien (fictif).', { conf: { pole: true } });
    c.ajouter(t(-68), 'REPERES_SOMATIQUES', Object.assign({ nom: SOM, antecedents: 'Hypertension artérielle traitée (fictif).', avis: 'Cardiologie : consultation demandée (fictif).', reevaluation: dh(-24).slice(0, 10) }, base('P01')), 'demo-som');
    obs('P02', -48, 'Observation d’entrée', 'Repli, ralentissement, apports alimentaires faibles (fictif).');
    suite(obs('P02', -26, 'Évolution', 'Demande à sortir (fictif).'), -25, 'OBSERVATION_RECTIFICATIF', { motif: O.PATIENT, texte: '' }, PSY);
    obs('P04', -30, 'Évolution', 'Stabilité. Permission envisagée (fictif).', {}, null, c.U2);

    var cst = bon('P01', -30, 'Douleur', 'jour', 'Céphalées depuis la veille, cotées à 5 sur l’échelle numérique (fictif).');
    suite(cst, -29, 'BON_SOMATIQUE_PRISE'); suite(cst, -27, 'BON_SOMATIQUE_CONCLUSION', { texte: 'Céphalées de tension. Paracétamol si besoin, tension surveillée deux fois par jour (fictif).' });
    suite(bon('P01', -6, 'Renouvellement d’un traitement somatique', 'routine', 'Traitement de la tension à renouveler (fictif).'), -5, 'BON_SOMATIQUE_PRISE');
    bon('P02', -5, 'Constipation', 'jour', 'Pas de selles depuis quatre jours, ventre ballonné, pas de douleur (fictif).', { transmission: 'TC-DEMO10' });
    bon('P03', -1, 'Malaise', 'urgent', 'Malaise au lever, sueurs. Médecin de garde appelé (fictif).', { mesures: 'Pression artérielle 95/60 mmHg · Pouls 104 /min (fictif)' });
    suite(bon('P02', -16, 'Demande du patient', 'routine', 'Souhaite un avis dentaire (fictif).'), -15, 'BON_SOMATIQUE_ANNULATION', { motif: 'Doublon' }, IDE);
  } });
})(typeof self !== 'undefined' ? self : this);
