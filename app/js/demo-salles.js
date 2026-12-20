// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Salles et bureaux (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'salles', module: 'salles', rang: 80, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, avant = c.avant, jD = c.jD, jour = c.jour, lundiDe = c.lundiDe, options = c.options, patients = c.patients, pm = c.pm, presence = c.presence, rdv = c.rdv, t = c.t;
    // Salles et bureaux (0.25.0) : salles de l'Unité 1 (dont une soumise à validation), salle commune fermée pendant les repas,
    // bureau prêté à l'Unité 2 le mardi, réservation simple répétée, événements de l'agenda et présences qui occupent une
    // salle, demande en conflit à arbitrer, réservation à valider ; planning des psychologues avec entretiens prévus
    (function () {
      var jD = function (n) { return SIC.model.dateLocaleISO(jour(n)); }, lun = function (n) { return SIC.model.dateLocaleISO(lundiDe(n)); };
      var salle = function (d) { ajouter(t(-24 * 90), 'SALLE', d); };
      salle({ id: 'SA-E1', nom: 'Bureau d’entretien 1', type: 'entretien', capacite: 4, accessible: true, service: U1 });
      salle({ id: 'SA-E2', nom: 'Bureau d’entretien 2', type: 'entretien', capacite: 3, service: U1 });
      salle({ id: 'SA-MED', nom: 'Bureau médical', type: 'medical', capacite: 2, service: U1 });
      salle({ id: 'SA-REU', nom: 'Salle de réunion', type: 'reunion', capacite: 14, equipement: 'Écran, visioconférence', service: U1 });
      salle({ id: 'SA-FAM', nom: 'Salle des familles', type: 'familles', capacite: 6, accessible: true, service: U1, validation: true });
      salle({ id: 'SA-ACT', nom: 'Salle d’activités', type: 'activites', capacite: 12, accessible: true, service: '', services: [U1, U2] });
      salle({ id: 'SA-PSY2', nom: 'Bureau du psychologue', type: 'psychologue', capacite: 3, service: U2 });
      salle({ id: 'SA-DET', nom: 'Salon des patients', type: 'autre', capacite: 10, service: U1 });
      // Retours sur Tessera (lot O, 14 novembre 2026) : défaut nouveau, idée retenue avec réponse, défaut fait, idée écartée,
      // et un retour de l'agent connecté auquel le cadre a répondu (information dans sa session)
      var ecr = function (f, o) { return { fenetre: f, onglet: o }; }, nav = 'Edge 131 (fictif)';
      ajouter(t(-3), 'RETOUR', { id: 'R001', service: U1, nature: 'defaut', texte: 'Le bouton « Enregistrer » de la fiche patient reste grisé après avoir choisi la chambre (fictif)', ecran: ecr('Patients', 'Fiches'), version: SIC.VERSION, navigateur: nav, roles: ['IDE'], nom: 'Agent A (fictif)' }, 'demo-a');
      ajouter(t(-24 * 6), 'RETOUR', { id: 'R002', service: U1, nature: 'idee', texte: 'Pouvoir imprimer l’agenda de la semaine sur une seule page (fictif)', ecran: ecr('Agenda du service', 'Agenda'), version: SIC.VERSION, navigateur: nav, roles: ['AS'], nom: 'Agent B (fictif)' }, 'demo-b');
      ajouter(t(-24 * 4), 'RETOUR_SUIVI', { retour: 'R002', service: U1, etat: 'retenu', reponse: 'Bonne idée : transmise au porteur du projet pour une prochaine version (fictif).' , nom: 'Cadre de santé (fictif)' }, 'demo-cadre');
      ajouter(t(-24 * 12), 'RETOUR', { id: 'R003', service: U2, nature: 'defaut', texte: 'Le tableau des congés déborde sur un petit écran (fictif)', ecran: ecr('Congés', 'Tableau du service'), version: SIC.VERSION, navigateur: nav, roles: ['IDE'], nom: 'Agent C (fictif)' }, 'demo-c');
      ajouter(t(-24 * 9), 'RETOUR_SUIVI', { retour: 'R003', service: U2, etat: 'fait', reponse: 'Corrigé dans la version suivante (fictif).' , nom: 'Cadre de santé (fictif)' }, 'demo-cadre');
      ajouter(t(-24 * 15), 'RETOUR', { id: 'R004', service: U1, nature: 'idee', texte: 'Afficher la météo sur la page d’accueil (fictif)', ecran: ecr('Aujourd’hui', 'Aujourd’hui'), version: SIC.VERSION, navigateur: nav, roles: ['IDE'], nom: 'Agent A (fictif)' }, 'demo-a');
      ajouter(t(-24 * 14), 'RETOUR_SUIVI', { retour: 'R004', service: U1, etat: 'ecarte', reponse: 'Tessera ne se connecte à aucun service extérieur (fictif).' , nom: 'Cadre de santé (fictif)' }, 'demo-cadre');
      if (options.moi && options.moi.id) {
        ajouter(t(-24 * 2), 'RETOUR', { id: 'R005', service: U1, nature: 'idee', texte: 'Trier les demandes de travaux par urgence (fictif)', ecran: ecr('Demandes de travaux', 'Demandes'), version: SIC.VERSION, navigateur: nav, roles: ['CADRE'] }, options.moi.id);
        ajouter(t(-20), 'RETOUR_SUIVI', { retour: 'R005', service: U1, etat: 'retenu', reponse: 'Retenu pour le prochain lot de développement (fictif).', nom: 'Administrateur (fictif)' }, 'demo-admin');
      }
      // Demande de travaux sur une salle, case « salle indisponible » cochée : salle fermée jusqu'à la fin des travaux
      ajouter(t(-24), 'TRAVAUX', { id: 'TR-SAL', service: U1, type: 'electricite', lieu: 'salle', salle: 'SA-DET', salleNom: 'Salon des patients', salleIndisponible: true, precisionLieu: 'Plafonnier', gravite: 'gene', urgence: 'non', description: 'Plafonnier qui grésille, à vérifier avant usage (fictif)', nom: 'Agent B (fictif)' }, 'demo-b');
      if (options.moi && options.moi.id) ajouter(t(-24), 'SALLE_RESERVATION', { id: 'SR-MOI', salle: 'SA-REU', jour: SIC.model.dateLocaleISO(jour(3)), de: '08:00', a: '09:00', titre: 'Préparation du staff', service: U1, nom: options.moi.nom || '', repetition: { type: 'aucune', jours: [] } }, options.moi.id);
      ajouter(t(-24 * 80), 'SALLE_FERMETURE', { id: 'SF-REPAS', salle: 'SA-ACT', jour: lun(-28), de: '12:00', a: '13:30', repetition: { type: 'semaine', jours: [0, 1, 2, 3, 4, 5, 6] }, motif: 'Repas' });
      ajouter(t(-24 * 80), 'SALLE_FERMETURE', { id: 'SF-REPAS2', salle: 'SA-ACT', jour: lun(-28), de: '18:30', a: '19:30', repetition: { type: 'semaine', jours: [0, 1, 2, 3, 4, 5, 6] }, motif: 'Repas du soir' });
      ajouter(t(-24 * 40), 'SALLE_PRET', { id: 'SP-U2', salle: 'SA-E1', jour: lun(-14), repetition: { type: 'semaine', jours: [2] }, services: [U2], motif: 'Consultations de l’Unité 2 le mardi' });
      ajouter(t(-24 * 10), 'SALLE_RESERVATION', { id: 'SR-INV', salle: 'SA-MED', jour: lun(0), de: '16:00', a: '17:00', titre: 'Inventaire de la pharmacie', service: U1, nom: 'Cadre de santé (fictif)', repetition: { type: 'semaine', jours: [1] } }, 'demo-cadre');
      rdv({ nature: 'reunion', titre: 'Staff Unité 1', debut: lundiDe(-7, 10), fin: lundiDe(-7, 11, 30), lieu: '', salle: 'SA-REU', service: U1, patients: [], regularite: { type: 'semaine', jours: [1] } });
      rdv({ nature: 'activite', titre: 'Atelier cuisine', debut: jour(1, 10), fin: jour(1, 11, 30), salle: 'SA-ACT', service: U1, patients: ['P01', 'P05'], accompagnateurs: 2, transports: [] });
      rdv({ nature: 'entretien', titre: 'Entretien infirmier', debut: jour(0, 9), fin: jour(0, 10, 30), salle: 'SA-E1', service: U1, patients: ['P02'], transports: [] });
      // Conflit : l'atelier mémoire occupe la salle de réunion ; la réunion de service la demande (à arbitrer par le cadre)
      var atelier = rdv({ nature: 'activite', titre: 'Atelier mémoire', debut: jour(2, 13, 30), fin: jour(2, 14, 30), salle: 'SA-REU', service: U1, patients: ['P03'], transports: [] });
      var reunion = rdv({ nature: 'reunion', titre: 'Réunion de service', debut: jour(2, 13, 30), fin: jour(2, 14, 30), salle: 'SA-REU', service: U1, patients: [], transports: [] });
      ajouter(t(-2), 'SALLE_DEMANDE', { id: 'SD-REU', salle: 'SA-REU', ref: 'agenda|' + reunion + '|' + jD(2), debut: jour(2, 13, 30), fin: jour(2, 14, 30), titre: 'Réunion de service', genre: 'agenda', service: U1,
        motif: 'Seule salle avec écran ; réunion prévue de longue date (fictif)', conflits: [{ ref: 'agenda|' + atelier + '|' + jD(2), par: 'demo', titre: 'Atelier mémoire' }], nom: 'Agent B (fictif)' }, 'demo-b');
      ajouter(t(-5), 'SALLE_DEMANDE', { id: 'SD-FAM', salle: 'SA-FAM', ref: 'salles|SD-FAM|' + jD(3), debut: jour(3, 15), fin: jour(3, 16, 30), titre: 'Rencontre avec une famille', genre: 'simple', service: U1, motif: '', validation: true, conflits: [], nom: 'Agent C (fictif)' }, 'demo-c');
      // Planning des psychologues
      var pp = function (d) { ajouter(t(-24 * 30), 'PRESENCE_PSY', d); return d.id; };
      var pm = pp({ id: 'PP-M1', psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', service: U1, nature: 'presence', jours: [1], repetition: 'semaine', debut: lun(-14), de: '09:00', a: '12:30', salle: 'SA-E2' });
      pp({ id: 'PP-M3', psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', service: U1, nature: 'presence', jours: [3], repetition: 'semaine', debut: lun(-14), de: '09:30', a: '12:00', salle: 'SA-E1' });
      pp({ id: 'PP-L', psychologue: 'M. Leroy (fictif)', psychologueId: 'p-leroy', service: U1, nature: 'presence', jours: [4], repetition: 'semaine', debut: lun(-14), de: '13:30', a: '17:00', precision: 'Bilans neuropsychologiques', salle: 'SA-E2' });
      pp({ id: 'PP-N', psychologue: 'Mme Nguyen (fictif)', psychologueId: 'p-nguyen', service: U2, nature: 'presence', jours: [1, 4], repetition: 'semaine', debut: lun(-14), de: '14:00', a: '17:00', salle: 'SA-PSY2' });
      pp({ id: 'PP-ABS', psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', service: U1, nature: 'absence', jours: [], repetition: 'date', debut: lun(9), precision: 'Formation', remplacant: 'M. Leroy (fictif)', remplacantId: 'p-leroy' });
      ajouter(t(-24 * 3), 'PRESENCE_PSY', { id: 'PP-M3', sauf: [lun(9)], service: U1 });
      var ep = function (d) { ajouter(t(-24 * 2), 'ENTRETIEN_PREVU', d); };
      ep({ id: 'EP-1', psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', patient: 'P01', jour: lun(7), de: '09:30', a: '10:15', presence: pm, salle: 'SA-E2', service: U1 });
      ep({ id: 'EP-2', psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', patient: 'P02', jour: lun(7), de: '11:00', a: '11:45', presence: pm, salle: 'SA-E2', service: U1 });
      ep({ id: 'EP-3', psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', patient: 'P03', jour: lun(9), de: '14:00', a: '15:00', salle: 'SA-E1', service: U1 });
    })();
  } });
})(typeof self !== 'undefined' ? self : this);
