// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Secours du DPI (0.135.0) : un exercice clos avec son bilan et une panne passée, reprise et validée (fictifs). Le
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
    function incident(n, service, motif, h, duree, fin, bilan) {
      var id = 'SEC-DEMO' + n, k = { incident: id, service: service };
      c.ajouter(t(h), 'SECOURS_ACTIVATION', { id: id, service: service, motif: motif, debut: S.local(t(h) - 12e5), nom: 'Agent A (fictif)' }, 'demo-a');
      c.ajouter(t(h + duree), 'SECOURS_ARRET', Object.assign({ heure: S.local(t(h + duree)), nom: 'Agent A (fictif)' }, k), 'demo-a');
      c.ajouter(t(h + fin), 'SECOURS_FIN', Object.assign({ total: 0, nom: 'Cadre Démo (fictif)' }, k));
      if (bilan) c.ajouter(t(h + fin + 0.5), 'SECOURS_BILAN', Object.assign({ difficultes: ['Impression des plans'], suites: 'Vérifier l’imprimante du poste de soins (fictif)', nom: 'Cadre Démo (fictif)' }, k));
    }
    incident(1, c.U1, S.EXERCICE, -24 * 40, 2, 3, true);
    incident(2, c.U2, 'Panne du DPI', -24 * 21, 5, 9);
    // Deux postes préparés dans l'Unité 1 (0.144.0) : la règle « un patient, un poste » ne s'applique qu'une fois un incident en cours
    ['Poste de soins (fictif)', 'Bureau infirmier (fictif)'].forEach(function (l, i) { c.ajouter(t(-24 * 20 + i), 'SECOURS_POSTE', { service: c.U1, poste: 'demo-poste-' + (i + 1), etat: 'ajoute', libelle: l, nom: 'Cadre Démo (fictif)' }); });
  } });
  // Poste prêté, retiré il y a six heures, qui a continué de servir sans réseau (0.158.0) : trois saisies à relire une fois le
  // travail à plusieurs postes activé (fictives)
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'poste-retire', module: 'secours', rang: 75, moment: 'cles', generer: async function (session) {
    var h = function (x) { return new Date(Date.now() + x * 36e5).toISOString(); }, id = 'demo-pret-3', poste = { service: 'U1', poste: id, libelle: 'Poste prêté (fictif)', nom: 'Cadre Démo (fictif)' }, e = session.etatModule && session.etatModule('prescriptions');
    if (session.formation || !e) return;
    async function ecrire(x, type, d, surPoste) { await session.enregistrer(type, d, undefined, { at: h(x), sansControle: true, poste: surPoste ? id : '' }); }
    await ecrire(-30, 'SECOURS_POSTE', Object.assign({ etat: 'ajoute' }, poste)); await ecrire(-6, 'SECOURS_POSTE', Object.assign({ etat: 'retire', motif: 'Poste suspect' }, poste));
    var k = { patientId: 'P02', sejour: 'SP02', service: 'U1', nom: 'Agent B (fictif)' }, rx = Object.keys(e.prescriptions).map(function (x) { return e.prescriptions[x]; }).filter(function (p) { return p.patientId === 'P02' && p.categorie !== 'examen'; })[0], S = SIC.secours;
    await ecrire(-5, 'MESURE', Object.assign({ id: 'ME-DEMO-PRET1', heure: S.local(Date.parse(h(-5))), valeurs: { temp: '37,2' } }, k), true);
    await ecrire(-4.5, 'MESURE', Object.assign({ id: 'ME-DEMO-PRET2', heure: S.local(Date.parse(h(-4.5))), valeurs: { fc: '82' } }, k), true);
    if (rx) await ecrire(-4, 'ADMINISTRATION', Object.assign({ prises: [{ id: 'AD-DEMO-PRET', rx: rx.id, saisie: rx.saisie, prevu: '', heure: S.local(Date.parse(h(-4))), etat: 'fait' }] }, k), true);
  } });
  // Compte provisoire d'un médecin remplaçant (0.147.0), à valider ou refuser dans Administration → Comptes (fictif)
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'compte-provisoire', module: 'secours', rang: 70, moment: 'cles', generer: async function (session) {
    if (session.creerCompteProvisoire) await session.creerCompteProvisoire({ nom: 'Docteur Remplaçant (fictif)', login: 'dr.remplacant', fonction: 'medecin', services: ['U1'] }, { demonstration: true });
  } });
  // Copies chiffrées d'une sauvegarde du DPI (0.154.0), lisibles pendant un incident de l'Unité 1 (fictives)
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'sauvegarde-dpi', module: 'secours', rang: 80, moment: 'cles', generer: async function (session) {
    var D = SIC.sauvegardeDpi;
    if (!D || !session.cleSauvegardeDpi || !session.dossier.ecrireSauvegardeDpi) return;
    var c = await session.cleSauvegardeDpi(), enc = new TextEncoder(), t = Date.now() - 2 * 36e5;
    async function copie(nom, ms, texte) { var x = await D.chiffrer(c.publique, c.g, 'U1', { nom: nom, poste: 'POSTE-IDE-1', modifie: new Date(ms).toISOString(), fait: new Date(ms + 6e5).toISOString() }, enc.encode(texte)); await session.dossier.ecrireSauvegardeDpi(D.rangement('U1'), x.nom, x.octets); }
    await copie('Plan de soins Unité 1 (fictif).txt', t - 864e5, 'PLAN DE SOINS, UNITÉ 1 (document entièrement fictif)\nÉdition de la veille');
    await copie('Plan de soins Unité 1 (fictif).txt', t, 'PLAN DE SOINS, UNITÉ 1 (document entièrement fictif)\n\nCh. 12  Patient A (fictif)\n  08:00  Traitement du matin (fictif)\n  20:00  Traitement du soir (fictif)\n\nCh. 14  Patient B (fictif)\n  08:00  Surveillance (fictive)');
    await copie('Liste des patients (fictif).csv', t, 'Chambre;Patient;Entrée\n12;Patient A (fictif);01/12/2026\n14;Patient B (fictif);15/12/2026');
  } });
})(typeof self !== 'undefined' ? self : this);
