// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Secours du DPI (0.135.0) : un exercice clos et une panne passée, reprise et validée (fictifs). Le
 * mode secours s'essaie ensuite dans la démonstration : « Plus » → « Mode secours… », en reculant le début de l'incident
 * pour retrouver des saisies à reprendre. Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'secours', module: 'secours', rang: 131, generer: function (c) {
    var S = SIC.secours, t = c.t;
    if (!S) return;
    // Panne de la nuit de l'avant-veille : ses lignes sont celles du jeu fictif des prescriptions, reprises puis validées
    function incident(n, service, motif, h, duree, fin) {
      var id = 'SEC-DEMO' + n, k = { incident: id, service: service };
      c.ajouter(t(h), 'SECOURS_ACTIVATION', { id: id, service: service, motif: motif, debut: S.local(t(h) - 12e5), nom: 'Agent A (fictif)' }, 'demo-a');
      c.ajouter(t(h + duree), 'SECOURS_ARRET', Object.assign({ heure: S.local(t(h + duree)), nom: 'Agent A (fictif)' }, k), 'demo-a');
      c.ajouter(t(h + fin), 'SECOURS_FIN', Object.assign({ total: 0, nom: 'Cadre Démo (fictif)' }, k));
    }
    incident(1, c.U1, S.EXERCICE, -24 * 40, 2, 3);
    incident(2, c.U2, 'Panne du DPI', -24 * 21, 5, 9);
    // Deux postes préparés dans l'Unité 1 (0.144.0) : la règle « un patient, un poste » ne s'applique qu'une fois un incident en cours
    ['Poste de soins (fictif)', 'Bureau infirmier (fictif)'].forEach(function (l, i) { c.ajouter(t(-24 * 20 + i), 'SECOURS_POSTE', { service: c.U1, poste: 'demo-poste-' + (i + 1), etat: 'ajoute', libelle: l, nom: 'Cadre Démo (fictif)' }); });
  } });
  // Compte provisoire d'un médecin remplaçant (0.147.0), à valider ou refuser dans Administration → Comptes (fictif)
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'compte-provisoire', module: 'secours', rang: 70, moment: 'cles', generer: async function (session) {
    if (session.creerCompteProvisoire) await session.creerCompteProvisoire({ nom: 'Docteur Remplaçant (fictif)', login: 'dr.remplacant', fonction: 'medecin', services: ['U1'] }, { demonstration: true });
  } });
})(typeof self !== 'undefined' ? self : this);
