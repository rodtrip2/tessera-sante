// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Transmissions ciblées (0.136.0), tout est fictif : cibles ouvertes et closes, résultat complété,
 * réévaluation programmée et en retard, épinglée, donnée de tiers, réservée au pôle, rectificatif, erreur de patient, lien
 * avec le plan de soins. Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'transmissions', module: 'transmissions', rang: 132, generer: function (c) {
    var T = SIC.transmissionsCiblees, t = c.t, n = 0, A = 'Agent A (fictif)', B = 'Agent C (fictif)';
    if (!T) return;
    function base(p, sv) { return { patientId: p, sejour: 'S' + p, service: sv || c.U1, pole: 'PSM' }; }
    function tr(p, h, cible, d, sv, nom) {
      var x = T.CIBLES.filter(function (y) { return y.libelle === cible; })[0], k = Object.assign(base(p, sv), { id: 'TC-DEMO' + (++n) });
      c.ajouter(t(h), 'TRANSMISSION', Object.assign({ nom: nom || A, heure: T.local(t(h)), cible: cible, codeCible: x ? x.code : '' }, k, d), nom === B ? 'demo-c' : 'demo-a');
      return k;
    }
    function suite(k, h, texte, d) { c.ajouter(t(h), 'TRANSMISSION_SUITE', Object.assign({ nom: B, heure: T.local(t(h)), texte: texte }, k, d), 'demo-c'); }
    function clore(p, cible, h) { c.ajouter(t(h), 'TRANSMISSION_CIBLE', Object.assign(base(p), { cible: cible, etat: 'close', nom: A }), 'demo-a'); }
    var anx = tr('P01', -46, 'Anxiété', { d: 'Dit se sentir oppressé en fin de journée (fictif).', a: 'Entretien infirmier.\nTemps calme proposé en chambre.', r: 'Plus détendu après l’entretien (fictif).' });
    suite(anx, -40, 'A pu participer au repas en salle (fictif).');
    tr('P01', -20, 'Troubles du sommeil', { d: 'Réveillé à deux reprises, évoque un conflit familial (fictif).', a: 'Écoute, boisson chaude.', r: 'Endormi une heure plus tard (fictif).', conf: { d: { pole: true } } }, c.U1, B);
    tr('P01', -9, 'Anxiété', { d: 'Demande un traitement « si besoin » après un appel (fictif).', a: 'Cyamémazine donnée selon la prescription.', lien: { type: 'rx', id: 'RX-DEMO2', rx: 'RX-DEMO2', libelle: 'Prescription : Cyamémazine (fictif)' }, reeval: T.local(t(-7)), epingle: true });
    tr('P01', -3, 'Relation avec l’entourage', { d: 'Sa sœur appelle, inquiète pour la sortie (fictif).', a: 'Rendez-vous proposé avec l’équipe.', conf: { d: { tiers: true } } });
    var dou = tr('P01', -30, 'Douleur', { d: 'Céphalée frontale, EN 5 (fictif).', a: 'Paracétamol selon la prescription.', r: 'EN 2 une heure après (fictif).' });
    clore('P01', 'Douleur', -28);
    c.ajouter(t(-27), 'TRANSMISSION_RECTIFICATIF', Object.assign({}, dou, { motif: 'Information inexacte', texte: 'Cotation à l’arrivée : EN 4 et non 5 (fictif).', nom: A }), 'demo-a');
    tr('P02', -31, 'Déshydratation', { d: 'A bu 300 ml depuis le matin (fictif).', a: 'Boissons fraîches proposées toutes les deux heures.', r: 'Boit par petites quantités (fictif).', reeval: T.local(t(3)) }, c.U1, B);
    tr('P02', -2, 'Déshydratation', { d: 'Bouche moins sèche (fictif).', a: 'Poursuite des propositions.', r: '' });
    var err = tr('P02', -12, 'Chute', { d: 'Chute dans le couloir (fictif).', a: 'Médecin prévenu.' }, c.U1, B);
    c.ajouter(t(-11), 'TRANSMISSION_RECTIFICATIF', Object.assign({}, err, { motif: T.PATIENT, texte: '', nom: B }), 'demo-c');
    tr('P04', -8, 'Sortie, permission', { d: 'Prépare sa permission du week-end (fictif).', a: 'Point sur le traitement à emporter.', r: 'Dit se sentir prêt (fictif).' }, c.U2);
    // Transmission de groupe d'après l'atelier de la veille (demo-agenda.js) : un patient d'un service invité, un patient sans transmission
    var j1 = c.jour(-1, 11, 45), occ = T.local(j1).slice(0, 10);
    [['P01', c.U1, 'A cuisiné avec plaisir, a échangé avec les autres (fictif).'], ['P02', c.U1, 'Est restée une demi-heure, fatigable (fictif).'], ['P04', c.U2, 'A aidé au rangement, souhaite revenir (fictif).']].forEach(function (x, i) {
      c.ajouter(j1, 'TRANSMISSION', Object.assign(base(x[0], x[1]), { id: 'TC-DEMOG' + (i + 1), groupe: 'TG-DEMO', nom: A, heure: T.local(j1), cible: 'Activité thérapeutique', codeCible: 'CIB-ACT', lien: { type: 'evenement', id: 'RD-CUISINE', rx: occ, libelle: 'Atelier cuisine du matin (fictif), ' + occ.split('-').reverse().join('/') + ' à 10:00' },
        d: 'Préparation d’un gâteau en petit groupe (fictif).', actions: [{ code: 'ACT-ANI', libelle: 'Animation de l’activité' }, { code: '', libelle: 'Aide à la lecture de la recette' }], r: x[2] }), 'demo-a');
    });
    // Origine d'un bon somatique (demo-observations.js) : TC-DEMO10
    tr('P02', -5, 'Constipation', { d: 'Pas de selles depuis quatre jours, ventre ballonné (fictif).', a: 'Hydratation, marche. Bon somatique demandé.' }, c.U1, B);
  } });
})(typeof self !== 'undefined' ? self : this);
