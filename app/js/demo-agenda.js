// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Agenda du service (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'agenda', module: 'agenda', rang: 30, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, avant = c.avant, jour = c.jour, lundiDe = c.lundiDe, now = c.now, options = c.options, patients = c.patients, profA = c.profA, profC = c.profC, rdv = c.rdv, t = c.t;
    // ------------------------------------------------------------ Agenda (0.10.0) : un exemple de chaque cas de figure
    // Réunions répétées : chaque jour ouvré, chaque lundi, le 1er mardi du mois
    rdv({ nature: 'reunion', titre: 'Transmissions', debut: lundiDe(-14, 9), fin: lundiDe(-14, 9, 30), lieu: 'Salle de soins', service: U1, regularite: { type: 'semaine', jours: [1, 2, 3, 4, 5] } });
    rdv({ nature: 'reunion', titre: 'Synthèse clinique', debut: lundiDe(-14, 14), fin: lundiDe(-14, 15), lieu: 'Salle de réunion', service: U1, regularite: { type: 'semaine', jours: [1] } });
    rdv({ nature: 'reunion', titre: 'Réunion institutionnelle', debut: lundiDe(-35, 14), fin: lundiDe(-35, 15, 30), lieu: 'Salle de réunion', service: U1, regularite: { type: 'rangPeriode', rang: 1, jour: 2, periode: 'mois' } });
    rdv({ nature: 'reunion', titre: 'Réunion de pôle', debut: lundiDe(-100, 10), fin: lundiDe(-100, 12), lieu: 'Salle du pôle (fictive)', service: U1, regularite: { type: 'rangPeriode', rang: 1, jour: 4, periode: 'trimestre' } });
    // Accompagnement avec un accompagnateur à trouver (bouton « S'inscrire »)
    rdv({ nature: 'accompagnement', titre: 'Consultation extérieure', debut: jour(1, 10), fin: jour(1, 12), lieu: 'Hôpital général (fictif)', service: U1, patients: ['P03'], accompagnateurs: 1 });
    // Activité répétée mardi et vendredi, deux accompagnateurs, un agent déjà inscrit cette semaine
    var piscine = rdv({ nature: 'activite', titre: 'Piscine', debut: lundiDe(-6, 14), fin: lundiDe(-6, 16), lieu: 'Piscine municipale (fictive)', service: U1, patients: ['P01', 'P05'], accompagnateurs: 2, consigneAccompagnateurs: '1 IDE et 1 AS de préférence', regularite: { type: 'semaine', jours: [2, 5] } });
    ajouter(avant, 'INSCRIPTION', { rdv: piscine, occurrence: SIC.model.dateLocaleISO(lundiDe(1, 12)), agent: 'demo-b', nom: 'Agent B (fictif)', service: U1 });
    // « Quel(s) professionnel(s) ? » et « Quel(s) patient(s) ? » (0.21.0) :
    // - sortie avec exactement 3 professionnels (un désigné), inscription libre, liste d'attente ; 3 à 4 patients, un en attente
    var marche = rdv({ nature: 'accompagnement', titre: 'Marché de Noël (fictif)', debut: jour(3, 9, 30), fin: jour(3, 12), lieu: 'Centre-ville (fictif)', service: U1, patients: ['P01', 'P02', 'P03', 'P05', 'P07'], professionnels: [profA],
      participation: { mode: 'exact', nombre: 3, libre: true, patientsMin: 3, patientsMax: 4 }, consigneAccompagnateurs: '1 IDE au moins' });
    var occMarche = SIC.model.dateLocaleISO(jour(3));
    ['demo-b', 'demo-c', 'demo-d'].forEach(function (id, i) { ajouter(avant + i * 6e4, 'INSCRIPTION', { rdv: marche, occurrence: occMarche, agent: id, nom: 'Agent ' + id.slice(-1).toUpperCase() + ' (fictif)', etat: 'inscrit', service: U1 }); });
    // - activité où il manque des patients (au moins 4), inscription à confirmer : une demande à confirmer, un collègue proposé sans réponse
    var relax = rdv({ nature: 'activite', titre: 'Relaxation', debut: jour(2, 10), fin: jour(2, 11), lieu: 'Salle d’activités', service: U1, patients: ['P02', 'P05'],
      participation: { mode: 'min', nombre: 2, max: 3, aConfirmer: true, patientsMin: 4 } });
    ajouter(avant, 'INSCRIPTION', { rdv: relax, occurrence: SIC.model.dateLocaleISO(jour(2)), agent: 'demo-c', nom: 'Agent C (fictif)', etat: 'demande', service: U1 });
    ajouter(avant, 'INSCRIPTION', { rdv: relax, occurrence: SIC.model.dateLocaleISO(jour(2)), agent: 'demo-b', nom: 'Agent B (fictif)', etat: 'propose', service: U1 });
    // - réunion sur invitation (un groupe d'agents et un rôle), deux places : l'agent connecté y est invité
    rdv({ nature: 'reunion', titre: 'Groupe de travail : accueil des familles', debut: jour(4, 14), fin: jour(4, 15), lieu: 'Salle de réunion', service: U1,
      participation: { mode: 'exact', nombre: 2, invites: [{ t: 'groupe', id: 'equipe-jour-u1', nom: 'Équipe de jour' }, { t: 'role', id: 'CADRE', nom: 'Cadre de santé' }] } });
    // - événements de plusieurs services (0.21.0) : l'Unité 2 invitée (elle inscrit ses patients et ses agents) ; l'Unité 1 co-organisatrice
    rdv({ nature: 'activite', titre: 'Tournoi de pétanque inter-unités (fictif)', debut: jour(5, 14), fin: jour(5, 16), lieu: 'Parc de l’établissement', service: U1, services: [U2], partage: 'invites', patients: ['P01', 'P03', 'P04'],
      participation: { mode: 'min', nombre: 3, libre: true, patientsMax: 8 } });
    rdv({ nature: 'reunion', titre: 'Réunion des deux unités', debut: jour(6, 11), fin: jour(6, 12), lieu: 'Salle du pôle (fictive)', service: U2, services: [U1], partage: 'co' });
    rdv({ nature: 'activite', titre: 'Atelier terre', debut: lundiDe(2, 10, 30), fin: lundiDe(2, 11, 30), lieu: 'Salle d’activités', service: U1, patients: ['P01', 'P02', 'P05'], professionnels: [profC], regularite: { type: 'semaine', jours: [3], intervalle: 2 } });
    // Activité sans patient inscrit pour l'instant (transparente, réglage de démonstration)
    rdv({ nature: 'activite', titre: 'Atelier cuisine', debut: jour(2, 15), fin: jour(2, 17), lieu: 'Cuisine thérapeutique', service: U1, patients: [], accompagnateurs: 1 });
    // Activité d'hier avec un service invité : transmission de groupe (demo-transmissions.js, 0.141.0)
    ajouter(avant, 'RDV', { id: 'RD-CUISINE', nature: 'activite', titre: 'Atelier cuisine du matin (fictif)', debut: jour(-1, 10), fin: jour(-1, 11, 30), lieu: 'Cuisine thérapeutique', service: U1, services: [U2], partage: 'invites', patients: ['P01', 'P02', 'P04', 'P05'], professionnels: [profA] });
    rdv({ nature: 'consultation-dentaire', examen: { type: 'Soins dentaires' }, titre: '', debut: jour(1, 14), fin: jour(1, 14, 45), lieu: 'Cabinet dentaire (fictif)', service: U1, patients: ['P05'], accompagnateurs: 1, transports: [{ id: 'tx', type: 'taxi', nombre: 1 }] });
    rdv({ nature: 'atelier-jardin', titre: '', debut: jour(3, 10), fin: jour(3, 11, 30), lieu: 'Jardin thérapeutique', service: U2, patients: [], accompagnateurs: 1 });
    // Entretiens : médical avec la famille (deux professionnels), infirmier individuel
    rdv({ nature: 'entretien', entretien: { type: 'medical', avec: 'famille' }, titre: '', debut: jour(1, 11), fin: jour(1, 12), lieu: 'Bureau médical', service: U1, patients: ['P01'], professionnels: [{ id: null, nom: 'Dr Arnaud (fictif)' }, profA] });
    rdv({ nature: 'entretien', entretien: { type: 'infirmier', avec: 'individuel' }, titre: '', debut: jour(0, 15), fin: jour(0, 15, 45), lieu: 'Bureau infirmier', service: U1, patients: ['P05'], professionnels: [profC] });
    // Permissions : demande d'un patient en SDRE (validation 48 h avant), demande en SDT, permission de week-end validée
    // Étapes de validation (0.21.0) : SDRE, certificat envoyé puis demande d'un 2e avis par l'ARS (retour à « certificat
    // en attente de signature », délai de 48 h dépassé) ; SDT, validation orale obtenue, certificat à faire signer
    // Jours gardés dans la semaine affichée (vérification à l'écran quel que soit le jour du lancement)
    var resteSemaine = (7 - new Date(now).getDay()) % 7, jSdre = Math.max(1, Math.min(2, resteSemaine)), jSdt = Math.max(1, Math.min(4, resteSemaine));
    var permSdre = rdv({ nature: 'permission', titre: '', debut: jour(jSdre, 14), fin: jour(jSdre, 18), service: U2, patients: ['P04'], validations: [{ id: 'pv', type: 'permission', libelle: '' }] });
    [['orale'], ['asigner'], ['envoye'], ['asigner', 'avis', 'Demande d’un 2e avis : avis d’un second psychiatre attendu (fictif)']].forEach(function (e, i) {
      ajouter(avant + (i + 1) * 6e4, 'VALIDATION', { rdv: permSdre, validation: 'pv', occurrence: SIC.model.dateLocaleISO(jour(jSdre)), statut: 'etape', etape: e[0], processus: 'sdre', retourARS: e[1], mention: e[2], service: U2 });
    });
    var permSdt = rdv({ nature: 'permission', titre: 'Permission en famille', debut: jour(jSdt, 10), fin: jour(jSdt, 17), service: U1, patients: ['P01'], validations: [{ id: 'pv', type: 'permission', libelle: '' }] });
    ajouter(avant + 6e4, 'VALIDATION', { rdv: permSdt, validation: 'pv', occurrence: SIC.model.dateLocaleISO(jour(jSdt)), statut: 'etape', etape: 'orale', processus: 'contrainte', service: U1 });
    var samedi = (6 - new Date(now).getDay() + 7) % 7 || 7;
    var permWe = rdv({ nature: 'permission', titre: 'Permission de week-end', debut: jour(samedi, 10), fin: jour(samedi + 1, 18), service: U2, patients: ['P06'], validations: [{ id: 'pv', type: 'permission', libelle: '' }] });
    ajouter(avant, 'VALIDATION', { rdv: permWe, validation: 'pv', occurrence: SIC.model.dateLocaleISO(jour(samedi)), statut: 'validee', nom: 'Dr Diallo (fictif)', service: U2 });
    // Examen (VSL à réserver, patient accompagné) ; audience JLD (deux patients, deux VSL réservés, soignants à prévoir)
    rdv({ nature: 'examen', examen: { type: 'Scanner' }, titre: '', debut: jour(2, 9, 30), fin: jour(2, 11), lieu: 'Hôpital général (fictif), imagerie', service: U1, patients: ['P02'], accompagnateurs: 1, transports: [{ id: 'tv', type: 'vsl', nombre: 1, precision: 'Aller-retour' }] });
    // Audience JLD chaque mercredi 9 h 30 - 12 h (réglages propres à chaque date : patients, VSL, accompagnateurs ; une date
    // décalée, une date annulée faute de patient convoqué ; sans patient prévu, la date s'affiche en transparence)
    var mercredi = function (n) { return lundiDe(2 + 7 * n); };
    var audience = rdv({ nature: 'audience', titre: '', debut: lundiDe(-12, 9, 30), fin: lundiDe(-12, 12), lieu: 'Salle d’audience de l’hôpital (fictive)', service: U1, patients: [], accompagnateurs: 1, transports: [], regularite: { type: 'semaine', jours: [3] } });
    var occ1 = SIC.model.dateLocaleISO(mercredi(1)), occ2 = SIC.model.dateLocaleISO(mercredi(2)), occ3 = SIC.model.dateLocaleISO(mercredi(3));
    ajouter(avant, 'OCCURRENCE', { rdv: audience, occurrence: occ1, patients: ['P01', 'P02'], accompagnateurs: 2, professionnels: [profA], transports: [{ id: 'ta', type: 'vsl', nombre: 2, precision: 'Départ 9 h' }], service: U1 });
    ajouter(avant, 'TRANSPORT', { rdv: audience, transport: 'ta', occurrence: occ1, statut: 'reserve', precision: 'Ambulances du centre (fictif), n° 1234', service: U1 });
    if (options.moi && options.moi.id) ajouter(avant, 'INSCRIPTION', { rdv: audience, occurrence: occ1, agent: options.moi.id, nom: options.moi.nom || '', service: U1 });
    ajouter(avant, 'OCCURRENCE', { rdv: audience, occurrence: occ2, annulee: true, motifAnnulation: 'Aucun patient convoqué', service: U1 });
    ajouter(avant, 'OCCURRENCE', { rdv: audience, occurrence: occ3, debut: mercredi(3) + 864e5 + 14 * 36e5, fin: mercredi(3) + 864e5 + 16 * 36e5, patients: ['P04'], transports: [{ id: 'tb', type: 'vsl', nombre: 1 }], service: U1 });
    c.mercredi = mercredi;
  } });
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'agenda-suite', module: 'agenda', rang: 70, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, avant = c.avant, jour = c.jour, lundiDe = c.lundiDe, now = c.now, patients = c.patients, rdv = c.rdv;
    // Sortie du patient avec sa check-list (un point déjà fait)
    var sortie = rdv({ nature: 'sortie', titre: 'Sortie', debut: jour(3, 11), fin: jour(3, 11, 30), service: U1, patients: ['P03'], validations: [{ id: 'va', type: 'medicale', libelle: 'Avis du psychiatre pour la sortie', delai: 48 }],
      checklist: SIC.agenda && SIC.agenda.CHECKLISTS_DEFAUT ? SIC.agenda.CHECKLISTS_DEFAUT[0].items.map(function (it, i) { return { id: 'c' + i, libelle: it.libelle, delai: it.delai }; }) : [] });
    ajouter(avant, 'CHECK', { rdv: sortie, item: 'c0', occurrence: SIC.model.dateLocaleISO(jour(3)), fait: true, service: U1 });
    // Tâches du service (récurrentes) et de l'équipe (ponctuelle)
    var nT = 0;
    function tache(type, d) { d.id = 'TA' + String(++nT).padStart(3, '0'); d.pour = d.pour || { roles: [], agents: [] }; ajouter(avant, type, d); }
    tache('TACHE', { titre: 'Vérification du réfrigérateur à pharmacie', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-14)), heure: '08:00', regularite: { type: 'jour' } });
    tache('TACHE', { titre: 'Commande de pharmacie', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-14)), heure: '', regularite: { type: 'semaine', jours: [1] }, consigne: 'Avant midi' });
    tache('TACHE', { titre: 'Piluliers de la semaine', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-14)), heure: '16:00', regularite: { type: 'semaine', jours: [2, 5] }, pour: { roles: ['IDE'], agents: [] } });
    tache('TACHE', { titre: 'Contrôle du chariot d’urgence', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-35)), heure: '10:00', regularite: { type: 'rangPeriode', rang: -1, jour: 5, periode: 'mois' } });
    tache('TACHE', { titre: 'Inventaire du linge', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-35)), heure: '', regularite: { type: 'rangPeriode', rang: -1, jour: 'weekend', periode: 'mois' } });
    tache('TACHE', { titre: 'Audit des dossiers de soins', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-100)), heure: '', regularite: { type: 'rangPeriode', rang: 1, jour: 1, periode: 'trimestre' } });
    tache('TACHE', { titre: 'Contrôle des issues de secours', service: U1, debut: SIC.model.dateLocaleISO(lundiDe(-14)), heure: '23:00', regularite: { type: 'semaine', jours: [0] }, pour: { roles: [], agents: [], groupes: ['equipe-nuit-u1'] } });
    tache('TACHE_EQUIPE', { titre: 'Préparer la réunion du groupe qualité', service: U1, debut: SIC.model.dateLocaleISO(jour(2)), heure: '', regularite: { type: 'aucune' }, pour: { roles: [], agents: [], groupes: ['groupe-qualite'] } });
    tache('TACHE_EQUIPE', { titre: 'Ranger la réserve', service: U1, debut: SIC.model.dateLocaleISO(now), heure: '', regularite: { type: 'aucune' } });
    // Absence, alertes (dont une en retard)
    ajouter(avant, 'ABSENCE', { id: 'AB001', agent: 'demo-d', nom: 'Agent D (fictif)', debut: jour(1), fin: jour(3), categorie: 'conge', service: U1 });
    ajouter(avant, 'ALERTE', { id: 'AL001', type: 'medecin', libelle: '', patientId: 'P02', service: U1, avant: SIC.model.dateLocaleISO(jour(1)), heure: '12:00', pour: null, precision: '' });
    ajouter(avant, 'ALERTE', { id: 'AL002', type: 'transmission', libelle: '', patientId: 'P01', service: U1, avant: SIC.model.dateLocaleISO(jour(-1)), heure: '', pour: null, precision: 'Famille à rappeler (fictif)' });
    ajouter(avant, 'ALERTE', { id: 'AL004', type: 'autre', libelle: 'Relire la procédure de sortie avant la réunion', patientId: null, service: U1, avant: SIC.model.dateLocaleISO(jour(3)), heure: '', pour: { groupe: 'groupe-qualite' }, precision: '' });
    ajouter(avant, 'ALERTE', { id: 'AL003', type: 'rdv', libelle: '', patientId: 'P04', service: U2, avant: '', heure: '', pour: null, precision: '' });

    c.sortie = sortie;
    c.tache = tache;
  } });
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'agenda-personnel', module: 'agenda', rang: 50, moment: 'cles', generer: async function (session, c) {
    var at = c.at, jC = c.jC, moiT = c.moiT, demoLiens = c.demoLiens;
        if (moiT && session.aClePersonnelle && session.aClePersonnelle()) {
          var lotT = [], nT = 0;
          var tp = async function (h0, contenu) { lotT.push({ at: at(h0), by: moiT.id, type: 'TACHE_PERSO', data: { id: 'TP-DEMO' + (++nT), agent: moiT.id, chiffre: await session.chiffrerPersonnel('taches', contenu) } }); };
          await tp(-20, { titre: 'Préparer le planning de décembre (fictif)', echeance: jC(2), heure: '', rappel: '2', note: 'Penser aux congés de fin d’année.', element: null, fait: false, faitLe: '' });
          await tp(-48, { titre: 'Relancer les services techniques pour le salon (fictif)', echeance: jC(-1), heure: '10:00', rappel: '0', note: '', element: { module: 'travaux', genre: 'demande', id: 'TR-SAL', service: 'U1' }, fait: false, faitLe: '' });
          await tp(-10, { titre: 'Lire la nouvelle note de service (fictif)', echeance: '', heure: '', rappel: '', note: '', element: null, fait: false, faitLe: '' });
          // Tâche liée à un passage d'un document (23 novembre 2026)
          if (demoLiens) await tp(-20, { titre: 'Mettre à jour le classeur des protocoles (fictif)', echeance: jC(6), heure: '', rappel: '1', note: '', elements: [demoLiens.a1], fait: false, faitLe: '' });
          await tp(-72, { titre: 'Commander les badges des stagiaires (fictif)', echeance: jC(-2), heure: '', rappel: '', note: '', element: null, fait: true, faitLe: at(-24) });
          // Tâches rattachées à un message et à un document (lot I, 14 novembre 2026) : l'élément affiche sa tâche
          var stM0 = session.etatModule && session.etatModule('messagerie'), msCles = Object.keys((stM0 && stM0.messages) || {}).filter(function (k) { return stM0.messages[k].objet === 'Nouvelle procédure de remise des clés de la pharmacie'; })[0];
          if (msCles) await tp(-6, { titre: 'Afficher la procédure des clés au poste de soins (fictif)', echeance: jC(1), heure: '', rappel: '', note: '', element: { module: 'messagerie', genre: 'message', id: msCles, service: '' }, fait: false, faitLe: '' });
          var stD0 = session.etatModule && session.etatModule('documents'), docReg = Object.keys((stD0 && stD0.docs) || {})[0];
          if (docReg) await tp(-30, { titre: 'Relire le document avant la réunion (fictif)', echeance: jC(-3), heure: '', rappel: '', note: '', element: { module: 'documents', genre: 'document', id: docReg, service: '' }, fait: true, faitLe: new Date(Date.now() - 2 * 864e5).toISOString() });
          await session.enregistrerLot(lotT, { libelle: 'Tâches personnelles fictives', by: moiT.id, sansControle: true });
          // Agenda personnel (24 novembre 2026) : rendez-vous personnels, dont une journée entière, et un rendez-vous partagé
          var lotR = [], nR = 0, aH = function (j, hh, mm) { var d = new Date(); d.setHours(hh, mm || 0, 0, 0); d.setDate(d.getDate() + j); return d.getTime(); };
          var rp = async function (h0, c) { lotR.push({ at: at(h0), by: moiT.id, type: 'RDV_PERSO', data: { id: 'RP0000de' + String(++nR).padStart(4, '0'), agent: moiT.id, chiffre: await session.chiffrerPersonnel('rdv', c) } }); };
          await rp(-30, { titre: 'Rendez-vous avec le cadre supérieur (fictif)', debut: aH(1, 11, 0), fin: aH(1, 11, 45), journee: false, lieu: 'Bureau du pôle', note: 'Bilan du pilote Tessera.' });
          await rp(-30, { titre: 'Jury de concours (fictif)', debut: aH(3, 0, 0), fin: aH(4, 0, 0), journee: true, lieu: 'Institut de formation (fictif)', note: '' });
          try {
            var autre = (session.comptes || []).filter(function (c) { return c.id !== moiT.id && c.id !== 'secours' && c.actif !== false && !session.clesEnveloppeManquantes(['t-a.' + c.id]).length; })[0];
            if (autre) {
              var psR = [moiT.id, autre.id];
              lotR.push({ at: at(-12), by: moiT.id, type: 'RDV_PARTAGE', data: { id: 'RS0000de0001', participants: psR, env: await session.chiffrerEnveloppe('rdv:RS0000de0001', psR.map(function (x) { return 't-a.' + x; }), { titre: 'Point sur l’accueil des stagiaires (fictif)', debut: aH(2, 14, 0), fin: aH(2, 14, 30), journee: false, lieu: 'Bureau infirmier', note: '' }) } });
            }
          } catch (e) { /* démonstration sans rendez-vous partagé */ }
          await session.enregistrerLot(lotR, { libelle: 'Rendez-vous personnels fictifs', by: moiT.id, sansControle: true });
        }
  } });
})(typeof self !== 'undefined' ? self : this);
