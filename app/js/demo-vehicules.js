// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Véhicules de l’établissement (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'vehicules', module: 'vehicules', rang: 50, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, avant = c.avant, complements = c.complements, jour = c.jour, patients = c.patients, profC = c.profC, rdv = c.rdv, t = c.t;
    // Véhicules de l'établissement (0.14.0) : trois véhicules fictifs, un prêt, une mise à disposition, réservations directes
    // et depuis l'agenda (une réservée, une à réserver), signalements en cours et fait
    var vh = function (d) { ajouter(t(-24 * 60), 'VEHICULE', d); return d.id; };
    var clio = vh({ id: 'VH001', nom: 'Citadine blanche (fictif)', type: 'automobile', immatriculation: 'XX-001-XX', places: 5, parking: 'Parking P2, place 14 (fictif)', service: U1, actif: true,
      precision: 'Clés au bureau infirmier', complements: { 'carte-carburant': true, revision: SIC.model.dateLocaleISO(jour(40)) } });
    var minibus = vh({ id: 'VH002', nom: 'Minibus 9 places (fictif)', type: 'minibus', immatriculation: 'XX-002-XX', places: 9, parking: 'Parking du pôle (fictif)', service: U1, actif: true, complements: { 'carte-carburant': true, equipement: 'Galerie de toit' } });
    var adapte = vh({ id: 'VH003', nom: 'Ludospace adapté (fictif)', type: 'adapte', immatriculation: 'XX-003-XX', places: 4, parking: 'Parking P1 (fictif)', service: U2, actif: true, complements: { equipement: 'Rampe d’accès' } });
    ajouter(t(-24 * 2), 'PRET', { id: 'PR001', vehicule: adapte, mode: 'partage', services: [U1], debut: SIC.model.dateLocaleISO(jour(0)), fin: SIC.model.dateLocaleISO(jour(14)), motif: 'Pendant les travaux du parking (fictif)' });
    ajouter(t(-24 * 2), 'PRET', { id: 'PR002', vehicule: minibus, mode: 'pret', services: [U2], debut: SIC.model.dateLocaleISO(jour(5)), fin: SIC.model.dateLocaleISO(jour(6)), motif: 'Séjour thérapeutique de l’Unité 2 (fictif)' });
    var resa = function (d) { ajouter(avant, 'RESERVATION', Object.assign({ agent: 'demo-b', nom: 'Agent B (fictif)' }, d)); };
    resa({ id: 'RV001', vehicule: clio, debut: jour(-2, 14), fin: jour(-2, 16), service: U1, motif: 'Achats pour l’atelier cuisine' });
    resa({ id: 'RV002', vehicule: clio, debut: jour(2, 13, 30), fin: jour(2, 15), service: U1, motif: 'Achats pour l’atelier cuisine' });
    resa({ id: 'RV003', vehicule: adapte, debut: jour(1, 9), fin: jour(1, 12), service: U2, motif: 'Rendez-vous extérieur', agent: 'demo-d', nom: 'Agent D (fictif)' });
    var marche = rdv({ nature: 'activite', titre: 'Sortie au marché', debut: jour(1, 9), fin: jour(1, 11, 30), lieu: 'Marché du centre-ville (fictif)', service: U1, patients: ['P01', 'P05'], accompagnateurs: 1, consigneAccompagnateurs: 'Un éducateur ou un AS du matin', professionnels: [profC],
      transports: [{ id: 'tm', type: 'vehicule', nombre: 1, vehicule: minibus }] });
    resa({ id: 'RV004', vehicule: minibus, debut: jour(1, 9), fin: jour(1, 11, 30), service: U1, motif: 'Agenda : Activité', lien: { rdv: marche, occurrence: SIC.model.dateLocaleISO(jour(1)), transport: 'tm' } });
    ajouter(avant, 'TRANSPORT', { rdv: marche, transport: 'tm', occurrence: SIC.model.dateLocaleISO(jour(1)), statut: 'reserve', precision: 'Minibus 9 places (fictif) (XX-002-XX)', service: U1 });
    rdv({ nature: 'accompagnement', titre: 'Démarches à la mairie', debut: jour(4, 14), fin: jour(4, 16), lieu: 'Mairie (fictif)', service: U1, patients: ['P02'], accompagnateurs: 1, transports: [{ id: 'tc', type: 'vehicule', nombre: 1, vehicule: clio }] });
    // Pré-réservations : une en cours (le véhicule reste réservable : la démarche à la mairie ci-dessus le montre), une
    // remplacée par une réservation forcée (information de l'auteur, du cadre et de la secrétaire)
    resa({ id: 'RV005', statut: 'pre', vehicule: clio, debut: jour(4, 13), fin: jour(4, 17), service: U1, motif: 'Visite à domicile, à confirmer', agent: 'demo-d', nom: 'Agent D (fictif)' });
    resa({ id: 'RV006', statut: 'pre', vehicule: minibus, debut: jour(2, 10), fin: jour(2, 12), service: U1, motif: 'Sortie au parc, à confirmer', agent: 'demo-d', nom: 'Agent D (fictif)' });
    ajouter(t(-10), 'RESERVATION', { id: 'RV007', statut: 'ferme', vehicule: minibus, debut: jour(2, 9, 30), fin: jour(2, 12), service: U1, motif: 'Rendez-vous extérieur', agent: 'demo-b', nom: 'Agent B (fictif)', supplante: ['RV006'] });
    ajouter(t(-20), 'SIGNALEMENT', { id: 'SG001', vehicule: clio, type: 'plein', texte: 'Reste un quart du réservoir' });
    ajouter(t(-30), 'SIGNALEMENT', { id: 'SG002', vehicule: minibus, type: 'voyant', texte: 'Voyant orange de pression des pneus' });
    ajouter(t(-24 * 4), 'SIGNALEMENT', { id: 'SG003', vehicule: minibus, type: 'nettoyage', texte: 'Sièges arrière' });
    ajouter(t(-24 * 3), 'SIGNALEMENT_FAIT', { signalement: 'SG003' });
    c.minibus = minibus;
  } });
})(typeof self !== 'undefined' ? self : this);
