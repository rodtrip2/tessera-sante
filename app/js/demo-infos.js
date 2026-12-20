// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Informations du service (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'infos', module: 'infos', rang: 90, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, jour = c.jour, lundi = c.lundi, options = c.options, t = c.t;
    // Informations du service (0.26.2) : page de l'établissement (numéros utiles), page de l'Unité 1 remplie (coordonnées
    // avec un contact relié au compte connecté, horaires, consignes, rubrique masquée en préparation) ; Unité 2 vide
    (function () {
      var moiI = options.moi && options.moi.id;
      var ir = function (d, by) { ajouter(t(-24 * 20), 'INFO_RUBRIQUE', d, by || moiI || 'demo'); };
      ir({ id: 'IR-E1', service: '*', titre: 'Numéros utiles de l’établissement', ordre: 1, texte: 'Numéros internes fictifs de démonstration.',
        contacts: [{ nom: 'Services techniques (fictif)', fonction: 'Dépannage, travaux', numero: '4210' }, { nom: 'Sécurité incendie (fictif)', fonction: 'Urgence', numero: '18 18' },
          { nom: 'Pharmacie (fictif)', fonction: 'Du lundi au vendredi, 8 h 30 – 17 h', numero: '4350' }, { nom: 'Administrateur de garde (fictif)', fonction: 'Nuits, week-ends et jours fériés', numero: '06 00 00 00 00' }] }, 'demo');
      ir({ id: 'IR-U1', service: U1, titre: 'Coordonnées du service', ordre: 1, texte: 'Unité 1 (fictive) — bâtiment B, 2e étage.\nPoste de soins ouvert jour et nuit.',
        contacts: [{ nom: 'Poste de soins (fictif)', fonction: 'IDE de jour et de nuit', numero: '4501' }, { nom: 'Secrétariat médical (fictif)', fonction: '9 h – 17 h', numero: '4502', courriel: 'secretariat.u1@exemple.invalid' }]
          .concat(moiI ? [{ nom: (options.moi.nom || 'Cadre de santé') , fonction: 'Cadre de santé', numero: '4500', agent: moiI }] : []) });
      ir({ id: 'IR-U2', service: U1, titre: 'Horaires (visites, repas, relèves)', ordre: 2, texte: 'Visites : 13 h 30 – 19 h (fictif).\nRepas : 12 h et 18 h 30.\nRelèves : 6 h 45, 13 h 45, 20 h 45.' });
      ir({ id: 'IR-U3', service: U1, titre: 'Consignes et procédures du service', ordre: 3, texte: 'Inventaire du chariot d’urgence chaque lundi (fictif).\nClés de la CSI au poste de soins, jamais dans une poche.' });
      ir({ id: 'IR-U4', service: U1, titre: 'Livret d’accueil des nouveaux agents', ordre: 4, texte: 'En préparation (fictif).', masquee: true });
    })();
  } });
})(typeof self !== 'undefined' ? self : this);
