// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Demandes de travaux (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'travaux', module: 'travaux', rang: 40, generer: function (c) {
    var U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, jISO = c.jISO, options = c.options, t = c.t;
    // Demandes de travaux (0.22.0) : une urgence immédiate, une chambre indisponible avec intervention programmée (agenda,
    // places disponibles), une réalisée à confirmer (l'agent connecté, auteur, en est informé), une confirmée récemment
    // (en grisé), une rouverte, un doublon, un refus, une ancienne (historique seulement), une en Unité 2
    (function () {
      var moiT = options.moi && options.moi.id, nT = 0;
      function dt(h0, d, by) { d.id = 'TR' + String(++nT).padStart(3, '0'); d.service = d.service || U1; ajouter(t(h0), 'TRAVAUX', d, by); return d.id; }
      function et(h0, id, d, svc) { ajouter(t(h0), 'TRAVAUX_ETAPE', Object.assign({ demande: id, service: svc || U1 }, d)); }
      function cf(h0, id, d) { ajouter(t(h0), 'TRAVAUX_CONFIRMATION', Object.assign({ demande: id, service: U1 }, d)); }
      function com(h0, id, texte, by) { ajouter(t(h0), 'TRAVAUX_COMMENTAIRE', { demande: id, id: 'K' + nT + '-' + h0, texte: texte, service: U1 }, by); }
      var jH = function (n) { return jISO(24 * n); };
      var ancienne = dt(-24 * 70, { type: 'menuiserie', lieu: 'salon', gravite: 'gene', urgence: 'non', description: 'Porte de placard qui ne ferme plus (fictif)', nom: 'Agent A (fictif)' });
      et(-24 * 65, ancienne, { etape: 'realisee' }); cf(-24 * 64, ancienne, {});
      // Conservation (ANS-5, deuxième étape, 0.105.0) : demande réalisée il y a plus d'un an, échue avec la durée de démonstration
      ajouter(t(-24 * 450), 'TRAVAUX', { id: 'TR-ANC', service: U1, type: 'plomberie', lieu: 'office', gravite: 'gene', urgence: 'non', description: 'Robinet qui goutte à l’office (fictif)', nom: 'Agent B (fictif)' });
      et(-24 * 448, 'TR-ANC', { etape: 'realisee' }); cf(-24 * 447, 'TR-ANC', {});
      var refus = dt(-24 * 20, { type: 'mobilier', lieu: 'office', gravite: 'gene', urgence: 'non', description: 'Demande d’un second réfrigérateur pour l’office (fictif)', nom: 'Agent C (fictif)' });
      et(-24 * 19, refus, { etape: 'transmise', reference: 'BT-2026-0398 (fictif)' }); et(-24 * 15, refus, { etape: 'refusee', motif: 'Relève d’une demande d’équipement, pas de travaux (fictif)' });
      var confirmee = dt(-24 * 9, { type: 'menuiserie', lieu: 'chambre', chambre: '5', gravite: 'degradation', urgence: 'non', description: 'Poignée de fenêtre cassée (fictif)', nom: 'Agent B (fictif)' });
      et(-24 * 8, confirmee, { etape: 'transmise', reference: '' }); et(-24 * 6, confirmee, { etape: 'realisee' }); cf(-24 * 5, confirmee, {});
      var rouverte = dt(-24 * 12, { type: 'chauffage', lieu: 'salon', gravite: 'gene', urgence: 'non', description: 'Radiateur froid côté fenêtre (fictif)', nom: 'Agent A (fictif)' });
      et(-24 * 11, rouverte, { etape: 'transmise', reference: 'BT-2026-0402 (fictif)' }); et(-24 * 7, rouverte, { etape: 'realisee' });
      cf(-24 * 3, rouverte, { rouvrir: true, motif: 'Le radiateur est de nouveau froid (fictif)' });
      com(-24 * 2, rouverte, 'Les services techniques passent à nouveau cette semaine (fictif).');
      var fuite = dt(-24 * 4, { type: 'plomberie', lieu: 'chambre', chambre: '12', precisionLieu: 'lavabo', gravite: 'degradation', urgence: 'non', description: 'Fuite d’eau sous le lavabo ; le sol reste mouillé (fictif)', chambreIndisponible: true, lits: 1, nom: 'Agent C (fictif)' });
      et(-24 * 3, fuite, { etape: 'transmise', reference: 'BT-2026-0412 (fictif)' }); et(-24 * 2, fuite, { etape: 'programmee', date: jH(2) });
      com(-24 * 2, fuite, 'Patient changé de chambre en attendant (fictif).');
      var doublon = dt(-24 * 3, { type: 'plomberie', lieu: 'chambre', chambre: '12', gravite: 'degradation', urgence: 'non', description: 'Lavabo qui fuit (fictif)', nom: 'Agent D (fictif)' });
      et(-24 * 3 + 2, doublon, { etape: 'doublon', doublonDe: fuite });
      var serrure = dt(-24 * 5, { type: 'serrurerie', lieu: 'office', gravite: 'degradation', urgence: 'non', description: 'La serrure de l’office accroche, la clé force (fictif)', nom: (options.moi && options.moi.nom) || 'Agent (fictif)' }, moiT || undefined);
      et(-24 * 4, serrure, { etape: 'transmise', reference: '' }); et(-20, serrure, { etape: 'realisee' });
      dt(-3, { type: 'electricite', lieu: 'soins', precisionLieu: 'prise près du chariot', gravite: 'danger', urgence: 'immediate', description: 'Prise murale arrachée, fils apparents ; zone balisée (fictif)', nom: 'Agent B (fictif)' });
      var u2 = dt(-24 * 2, { service: U2, type: 'informatique', lieu: 'medical', gravite: 'gene', urgence: 'non', description: 'Imprimante du bureau médical hors service (fictif)', nom: 'Agent D (fictif)' });
      et(-24 * 1, u2, { etape: 'transmise', reference: 'INFO-7781 (fictif)' }, U2);
    })();
  } });
})(typeof self !== 'undefined' ? self : this);
