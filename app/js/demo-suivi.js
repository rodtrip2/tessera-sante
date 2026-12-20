// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Suivi médical (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'suivi', module: 'suivi', rang: 60, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, jour = c.jour, lundiISO = c.lundiISO, t = c.t;
    // Suivi médical (0.17.0) : présences habituelles et ponctuelles, absence remplacée, gardes (dont garde de jour aux
    // urgences), une demi-journée sans psychiatre en Unité 1 (mercredi après-midi) ; entretiens et contrats de soins
    // à jour, en retard, jamais faits
    var pm = 0, presence = function (d) { ajouter(t(-24 * 20), 'PRESENCE', Object.assign({ id: 'PM' + String(++pm).padStart(3, '0'), repetition: 'semaine', debut: lundiISO(-21), moments: ['matin', 'apresmidi'], precision: '' }, d)); };
    presence({ medecin: 'Dr Arnaud (fictif)', service: U1, nature: 'presence', jours: [1, 2, 5], salle: 'SA-MED' });
    presence({ medecin: 'Dr Arnaud (fictif)', service: U1, nature: 'presence', jours: [3], moments: ['matin'] });
    presence({ medecin: 'Dr Benoît (fictif)', service: U1, nature: 'presence', jours: [2], moments: ['apresmidi'] });
    presence({ medecin: 'Dr Benoît (fictif)', service: U1, nature: 'presence', jours: [4] });
    presence({ medecin: 'Dr Benoît (fictif)', service: U2, nature: 'presence', jours: [1, 3], moments: ['matin'] });
    presence({ medecin: 'Dr Chen (fictif)', service: U1, nature: 'presence', jours: [3], moments: ['matin'], precision: 'Vacation' });
    presence({ medecin: 'Dr Diallo (fictif)', service: U2, nature: 'presence', jours: [1, 2, 3, 4, 5], moments: ['matin'] });
    presence({ medecin: 'Dr Diallo (fictif)', service: U2, nature: 'presence', jours: [1, 4], moments: ['apresmidi'] });
    presence({ medecin: 'Dr Esposito (fictif)', service: U1, nature: 'presence', jours: [1, 4, 5], moments: ['matin'] });
    presence({ medecin: 'Dr Esposito (fictif)', service: U2, nature: 'presence', jours: [2], moments: ['matin'] });
    presence({ medecin: 'Dr Chen (fictif)', service: U1, nature: 'presence', repetition: 'date', debut: lundiISO(4), jours: [], moments: ['apresmidi'], precision: 'Staff' });
    presence({ medecin: 'Dr Arnaud (fictif)', nature: 'absence', repetition: 'date', debut: lundiISO(4), jours: [], service: U1, precision: 'Formation', remplacant: 'Dr Fontaine (fictif)' });
    presence({ medecin: 'Dr Chen (fictif)', nature: 'garde', garde: 'jour', jours: [1], moments: [], service: U1 });
    presence({ medecin: 'Dr Benoît (fictif)', nature: 'garde', garde: 'nuit', repetition: 'date', debut: lundiISO(1), jours: [], moments: [], service: U1 });
    presence({ medecin: 'Dr Diallo (fictif)', nature: 'garde', garde: 'astreinte', jours: [3], moments: [], service: U2 });
    // Jours modifiés dans une série (0.20.0) : la série du Dr Esposito en Unité 1 (PM009) est remplacée jeudi par un
    // après-midi et retirée vendredi, sans changer les autres semaines (marqués « * » dans la grille)
    ajouter(t(-24 * 2), 'PRESENCE', { id: 'PM009', sauf: [lundiISO(3), lundiISO(4)], service: U1 });
    presence({ medecin: 'Dr Esposito (fictif)', service: U1, nature: 'presence', repetition: 'date', debut: lundiISO(3), jours: [], moments: ['apresmidi'], precision: 'Décalé l’après-midi', remplace: 'PM009' });
    var sv0 = 0, suivi = function (p, n, medecin, quoi, svc) { ajouter(t(-24 * n + 2), 'SUIVI', { id: 'SV' + String(++sv0).padStart(3, '0'), patient: p, service: svc || U1, date: SIC.model.dateLocaleISO(t(-24 * n)), medecin: medecin, quoi: quoi }); };
    suivi('P01', 20, 'Dr Arnaud (fictif)', 'contrat'); suivi('P01', 3, 'Dr Arnaud (fictif)', 'entretien');
    suivi('P02', 16, 'Dr Benoît (fictif)', 'entretien'); suivi('P02', 10, 'Dr Benoît (fictif)', 'contrat');
    suivi('P03', 40, 'Dr Chen (fictif)', 'contrat'); suivi('P03', 5, 'Dr Chen (fictif)', 'entretien');
    suivi('P05', 2, 'Dr Arnaud (fictif)', 'entretien');
    suivi('P04', 1, 'Dr Diallo (fictif)', 'lesdeux', U2);
    c.pm = pm;
    c.presence = presence;
    c.suivi = suivi;
  } });
})(typeof self !== 'undefined' ? self : this);
