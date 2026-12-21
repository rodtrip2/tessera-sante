// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Congés (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'conges', module: 'conges', rang: 1000, generer: function (c) {
    var J = c.J, U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, cfg = c.cfg, jour = c.jour, lundi = c.lundi, now = c.now, options = c.options, reel = c.reel, t = c.t;
    // Congés (0.44.0) : types (dont un ajouté), fériés à récupérer pour les IDE et AS de l'Unité 1, message d'avertissement
    // activé ; tableaux de l'année et de l'année suivante, règles (une non respectée), période bloquée, à éviter, vacances
    // scolaires ; souhaits, demandes à valider, validées, refusée, annulée ; temps partiel (dont un changement en cours d'année)
    (function () {
      var moiC = options.moi || {}, Y = new Date(now).getFullYear();
      if (!reel) cfg('conges', { types: [{ code: 'CA', libelle: 'Congés annuels', abrev: 'CA', unite: 'ouvres', droit: 25 }, { code: 'RTT', libelle: 'RTT', abrev: 'RTT', unite: 'ouvres', droit: 15 },
        { code: 'JF', libelle: 'Jours fériés', abrev: 'JF', ferie: true }, { code: 'FR', libelle: 'Fractionnement', abrev: 'FR', unite: 'ouvres', droit: 2 }],
        regleFeries: { U1: { IDE: 'recuperer', AS: 'recuperer' }, U2: { IDE: 'recuperer', AS: 'recuperer' } }, alerte: { active: true } });
      function iso(n) { return SIC.model.dateLocaleISO(now + n * J); }
      function lundi(n) { var d = new Date(now + n * 7 * J); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return SIC.model.dateLocaleISO(d.getTime()); }
      function plus(isoD, k) { var d = new Date(isoD + 'T12:00:00'); d.setDate(d.getDate() + k); return SIC.model.dateLocaleISO(d.getTime()); }
      // Fin d'année (0.129.1) : les congés de démonstration tombent dans les douze semaines à venir ; en décembre, le
      // tableau de l'année en cours est prolongé jusqu'à eux, sans quoi l'écran du jour (limité à la fin du tableau)
      // n'en montrerait aucun
      var finAn = iso(84) > Y + '-12-31' ? iso(84) : Y + '-12-31';
      ajouter(t(-24 * 60), 'TABLEAU_CONGES', { id: 'TC-AN', service: U1, nom: 'Année ' + Y + (finAn > Y + '-12-31' ? ' et début ' + (Y + 1) : '') + ' — Unité 1 (fictive)', debut: Y + '-01-01', fin: finAn, resolution: 'deux', roles: [], visible: true, souhaits: true, totaux: true,
        regles: [{ pour: 'IDE', max: 2, bloquante: false }, { pour: 'AS', max: 2, bloquante: false }, { pour: '*', max: 5, bloquante: false }] }, moiC.id);
      ajouter(t(-24 * 30), 'TABLEAU_CONGES', { id: 'TC-AN2', service: U1, nom: 'Année ' + (Y + 1) + ' — Unité 1 (fictive)', debut: (Y + 1) + '-01-01', fin: (Y + 1) + '-12-31', resolution: 'deux', roles: [], visible: true, souhaits: true, totaux: true,
        regles: [{ pour: 'IDE', max: 2, bloquante: false }, { pour: '*', max: 5, bloquante: false }] }, moiC.id);
      ajouter(t(-24 * 90), 'PERIODE_CONGES', { id: 'PC-VAC', service: '*', libelle: 'Vacances scolaires (zone fictive)', debut: lundi(3), fin: plus(lundi(3), 15), effet: 'info', couleur: '#e4eefb' });
      ajouter(t(-24 * 20), 'PERIODE_CONGES', { id: 'PC-BLQ', service: U1, libelle: 'Visite de certification (fictif)', debut: lundi(1), fin: plus(lundi(1), 4), effet: 'bloquee' }, moiC.id);
      ajouter(t(-24 * 20), 'PERIODE_CONGES', { id: 'PC-EVI', service: U1, libelle: 'Formation d’équipe (fictif)', debut: plus(lundi(5), 1), fin: plus(lundi(5), 3), effet: 'eviter' }, moiC.id);
      // Date limite de dépôt (0.44.1) : congés d'été de l'année suivante à poser avant une date passée depuis un mois
      ajouter(t(-24 * 90), 'PERIODE_CONGES', { id: 'PC-ETE', service: U1, libelle: 'Congés d’été ' + (Y + 1) + ' (fictif)', debut: (Y + 1) + '-07-01', fin: (Y + 1) + '-08-31', effet: 'limite', limite: iso(-30), roles: [] }, moiC.id);
      ajouter(t(-24 * 100), 'QUOTITE', { agent: 'demo-b', depuis: Y + '-01-01', quotite: 80, nonTravailles: [3], service: U1 }, moiC.id);
      ajouter(t(-24 * 100), 'QUOTITE', { agent: 'demo-d', depuis: Y + '-01-01', quotite: 100, nonTravailles: [], service: U1 }, moiC.id);
      ajouter(t(-24 * 50), 'QUOTITE', { agent: 'demo-d', depuis: Y + '-07-01', quotite: 50, nonTravailles: [3, 4, 5], service: U1 }, moiC.id);
      ajouter(t(-24 * 40), 'DROITS_CONGES', { agent: 'demo-a', annee: Y, droits: { CA: 27 }, service: U1 }, moiC.id);
      // RTP (0.45.0) : calculées selon la quotité ; corrigées par le cadre pour l'agent D (quotité changée en cours d'année)
      ajouter(t(-24 * 45), 'DROITS_CONGES', { agent: 'demo-d', annee: Y, droits: { RTP: 55 }, service: U1 }, moiC.id);
      // Formations (lot C, 14 novembre 2026) : trois formations ouvertes (une complète avec liste d'attente et une place
      // libérée par un désistement, une de l'établissement), inscriptions à décider, validée à enregistrer, refusée
      var fs = function (h0, d) { ajouter(t(h0), 'FORMATION_SESSION', d, moiC.id); };
      fs(-24 * 30, { id: 'FS-AFGSU', intitule: 'AFGSU 2, recyclage (fictif)', debut: plus(lundi(3), 1), fin: plus(lundi(3), 2), lieu: 'Centre de formation (fictif)', places: 2, public: 'IDE et AS', service: U1, limite: plus(lundi(2), 0), precision: 'Organisme fictif, 9 h – 17 h' });
      fs(-24 * 25, { id: 'FS-INC', intitule: 'Sécurité incendie (fictif)', debut: plus(lundi(1), 3), lieu: 'Salle de réunion (fictif)', places: 0, public: 'Tous les agents', service: '' });
      fs(-24 * 20, { id: 'FS-DESC', intitule: 'Désescalade et prévention de la violence (fictif)', debut: plus(lundi(6), 0), fin: plus(lundi(6), 1), lieu: 'Institut de formation (fictif)', places: 8, public: 'IDE, AS', service: U1 });
      var fi = function (h0, id, s0, ag, nom, roles, suite) {
        ajouter(t(h0), 'FORMATION_INSCRIPTION', { id: id, session: s0, service: U1, nom: nom, roles: roles, commentaire: '' }, ag);
        (suite || []).forEach(function (x, k) { ajouter(t(h0 + 2 + k), x[0], Object.assign({ inscription: id, service: U1, nom: 'Cadre de santé (fictif)' }, x[1]), x[2] || moiC.id); });
      };
      fi(-24 * 15, 'FI-1', 'FS-AFGSU', 'demo-a', 'Agent A (fictif)', ['IDE'], [['FORMATION_DECISION', { decision: 'valide' }], ['FORMATION_ENREGISTREE', {}]]);
      fi(-24 * 14, 'FI-2', 'FS-AFGSU', 'demo-b', 'Agent B (fictif)', ['AS'], [['FORMATION_DECISION', { decision: 'valide' }]]);
      fi(-24 * 13, 'FI-3', 'FS-AFGSU', 'demo-c', 'Agent C (fictif)', ['IDE'], [['FORMATION_DECISION', { decision: 'attente', motif: 'Formation complète : vous êtes le premier sur la liste (fictif)' }]]);
      fi(-24 * 12, 'FI-4', 'FS-AFGSU', 'demo-d', 'Agent D (fictif)', ['IDE'], [['FORMATION_DECISION', { decision: 'attente' }]]);
      ajouter(t(-24 * 2), 'FORMATION_DESISTEMENT', { inscription: 'FI-2', service: U1, nom: 'Agent B (fictif)' }, 'demo-b');   // place libérée : proposée à l'agent C
      fi(-24 * 5, 'FI-5', 'FS-DESC', 'demo-a', 'Agent A (fictif)', ['IDE']);
      fi(-24 * 4, 'FI-6', 'FS-DESC', 'demo-d', 'Agent D (fictif)', ['IDE']);
      fi(-24 * 6, 'FI-7', 'FS-INC', 'demo-c', 'Agent C (fictif)', ['IDE'], [['FORMATION_DECISION', { decision: 'refuse', motif: 'Déjà formé(e) cette année (fictif)' }]]);
      fi(-24 * 3, 'FI-8', 'FS-INC', moiC.id, moiC.nom || 'Cadre (fictif)', ['CADRE']);
      // Heures supplémentaires (lot C, 14 novembre 2026 ; horaire prévu et horaire effectué, 15 novembre 2026) : heures en
      // plus à valider, acceptées en récupération (dont une en partie) et à enregistrer, payées à saisir en priorité (paie),
      // refusées, annulées ; heures en moins à valider et validées ; motif libre ; récupérations validée et demandée ;
      // correction de solde ; heures du cadre à valider par le cadre supérieur
      var nH = 0;
      function mn(a) { return +a.slice(0, 2) * 60 + +a.slice(3, 5); }
      function lg(a, b) { var d = mn(b) - mn(a); return d <= 0 ? d + 1440 : d; }
      function hs(h0, ag, nom, roles, jour, prevu, eff, motif, com, suite) {
        var id = 'HD-DEMO' + (++nH), libre = motif.indexOf('libre:') === 0, repos = !prevu;
        ajouter(t(h0), 'HEURES_DECLARATION', { id: id, date: jour, repos: repos, prevuDebut: repos ? '' : prevu[0], prevuFin: repos ? '' : prevu[1], poste: repos ? 'Repos' : prevu[2] || '', debut: eff[0], fin: eff[1], minutes: lg(eff[0], eff[1]) - (repos ? 0 : lg(prevu[0], prevu[1])),
          motif: libre ? '' : motif, motifLibre: libre ? motif.slice(6) : '', commentaire: com || '', service: U1, nom: nom, roles: roles }, ag);
        (suite || []).forEach(function (x, k) { ajouter(t(h0 + 2 + k), x[0], Object.assign({ declaration: id, objet: id, service: U1, nom: 'Cadre de santé (fictif)' }, x[1]), x[2] || moiC.id); });
      }
      function rc(h0, ag, nom, roles, jour, minutes, suite) {
        var id = 'HR-DEMO' + (++nH);
        ajouter(t(h0), 'HEURES_RECUP', { id: id, date: jour, debut: '', fin: '', minutes: minutes, commentaire: '', service: U1, nom: nom, roles: roles }, ag);
        (suite || []).forEach(function (x, k) { ajouter(t(h0 + 2 + k), x[0], Object.assign({ recup: id, objet: id, service: U1, nom: 'Cadre de santé (fictif)' }, x[1]), x[2] || moiC.id); });
      }
      var MAT = ['07:00', '14:00', 'Matin'], APM = ['14:00', '21:00', 'Après-midi'], NUIT = ['21:00', '07:00', 'Nuit'];
      hs(-24 * 40, 'demo-a', 'Agent A (fictif)', ['IDE'], iso(-40), APM, ['14:00', '22:30'], 'depassement', 'Transmissions prolongées (fictif)', [['HEURES_DECISION', { decision: 'recuperation', minutes: 90 }], ['HEURES_ENREGISTREE', {}]]);
      hs(-24 * 20, 'demo-a', 'Agent A (fictif)', ['IDE'], iso(-20), null, ['09:00', '16:00'], 'rappel', 'Rappel sur un repos (fictif)', [['HEURES_DECISION', { decision: 'recuperation', minutes: 420 }]]);
      rc(-24 * 10, 'demo-a', 'Agent A (fictif)', ['IDE'], iso(-3), 120, [['HEURES_RECUP_DECISION', { decision: 'valide' }]]);
      rc(-24 * 1, 'demo-a', 'Agent A (fictif)', ['IDE'], iso(5), 180);
      hs(-24 * 3, 'demo-a', 'Agent A (fictif)', ['IDE'], iso(-3), MAT, ['07:00', '15:30'], 'reunion', 'Réunion institutionnelle (fictif)');
      hs(-24 * 15, 'demo-b', 'Agent B (fictif)', ['AS'], iso(-15), APM, ['14:00', '22:00'], 'depassement', '', [['HEURES_DECISION', { decision: 'recuperation', minutes: 45, motif: 'Retenu 45 min, d’après le planning (fictif)' }]]);
      hs(-24 * 12, 'demo-c', 'Agent C (fictif)', ['IDE'], iso(-12), MAT, ['06:30', '14:00'], 'libre:Arrivée anticipée (fictif)', '', [['HEURES_DECISION', { decision: 'refuse', motif: 'Arrivée anticipée non demandée (fictif)' }]]);
      hs(-24 * 6, 'demo-d', 'Agent D (fictif)', ['IDE'], iso(-6), NUIT, ['19:00', '09:00'], 'remplacement', 'Remplacement d’un collègue absent (fictif)');
      hs(-24 * 4, 'demo-d', 'Agent D (fictif)', ['IDE'], iso(-4), MAT, ['07:00', '15:00'], 'formation', '', [['HEURES_ANNULATION', {}, 'demo-d']]);
      hs(-24 * 5, 'demo-c', 'Agent C (fictif)', ['IDE'], iso(-5), APM, ['14:00', '19:00'], 'depart-agent', 'Rendez-vous personnel (fictif)');
      hs(-24 * 9, 'demo-b', 'Agent B (fictif)', ['AS'], iso(-9), MAT, ['07:00', '13:00'], 'depart-service', 'Effectif suffisant (fictif)', [['HEURES_DECISION', { decision: 'moins', minutes: 60 }]]);
      hs(-24 * 8, 'demo-c', 'Agent C (fictif)', ['IDE'], iso(-8), NUIT, ['21:00', '09:00'], 'libre:Accompagnement aux urgences pendant la nuit (fictif)', '', [['HEURES_DECISION', { decision: 'paiement', minutes: 120 }]]);
      ajouter(t(-24 * 30), 'HEURES_CORRECTION', { agent: 'demo-b', annee: String(Y), minutes: 150, motif: 'Reprise du solde du logiciel de gestion du temps (fictif)', service: U1, roles: ['AS'] }, moiC.id);
      if (moiC.id) hs(-24 * 2, moiC.id, moiC.nom || 'Cadre (fictif)', ['CADRE'], iso(-2), ['09:00', '17:00', 'Journée'], ['09:00', '19:00'], 'reunion', 'Commission (fictif)');
      var nC = 0;
      function cg(h0, ag, nom, roles, type, debut, fin, statut, suite) {
        var id = 'CG-DEMO' + (++nC);
        ajouter(t(h0), 'CONGE', { id: id, agent: ag, nom: nom, roles: roles, service: U1, type: type, debut: debut, fin: fin, statut: statut === 'souhait' ? 'souhait' : 'demande', commentaire: '' }, ag);
        if (statut === 'valide' || statut === 'refuse') ajouter(t(h0 + 2), 'CONGE_DECISION', { conge: id, decision: statut, motif: statut === 'refuse' ? 'Effectif minimal ces jours-là (fictif)' : '', nom: moiC.nom || 'Cadre (fictif)', service: U1 }, moiC.id);
        if (statut === 'annule') ajouter(t(h0 + 2), 'CONGE_ANNULATION', { conge: id, motif: '', service: U1 }, ag);
        return id;
      }
      var L2 = lundi(2), L4 = lundi(4), L6 = lundi(6);
      cg(-24 * 30, 'demo-a', 'Agent A (fictif)', ['IDE'], 'CA', L2, plus(L2, 4), 'valide');
      cg(-24 * 12, 'demo-b', 'Agent B (fictif)', ['IDE'], 'CA', plus(L2, 2), plus(L2, 8), 'demande');
      cg(-24 * 8, 'demo-c', 'Agent C (fictif)', ['IDE'], 'CA', plus(L2, 3), plus(L2, 4), 'demande');
      cg(-24 * 5, 'demo-e', 'Agent E (fictif)', ['IDE'], 'RTT', plus(L4, 1), plus(L4, 1), 'souhait');
      cg(-24 * 25, 'demo-f', 'Agent F (fictif)', ['AS'], 'CA', L4, plus(L4, 11), 'valide');
      cg(-24 * 22, 'demo-g', 'Agent G (fictif)', ['AS'], 'CA', plus(L4, 3), plus(L4, 4), 'refuse');
      cg(-24 * 15, 'demo-d', 'Agent D (fictif)', ['IDE'], 'CA', L6, plus(L6, 4), 'annule');
      cg(-24 * 10, 'demo-d', 'Agent D (fictif)', ['IDE'], 'FR', plus(L6, 7), plus(L6, 8), 'demande');
      cg(-24 * 18, 'demo-c', 'Agent C (fictif)', ['IDE'], 'JF', iso(-20), iso(-20), 'valide');
      cg(-24 * 16, 'demo-b', 'Agent B (fictif)', ['IDE'], 'RTP', iso(-9), iso(-9), 'valide');
      cg(-24 * 40, 'demo-a', 'Agent A (fictif)', ['IDE'], 'CA', (Y + 1) + '-07-05', (Y + 1) + '-07-16', 'demande');
      cg(-24 * 2, 'demo-e', 'Agent E (fictif)', ['IDE'], 'CA', (Y + 1) + '-08-02', (Y + 1) + '-08-13', 'demande');   // déposée après la date limite : non prioritaire
      cg(-24 * 4, 'demo-b', 'Agent B (fictif)', ['IDE'], 'CA', (Y + 1) + '-07-12', (Y + 1) + '-07-23', 'souhait');
      if (moiC.id) { cg(-24 * 35, moiC.id, moiC.nom || 'Cadre (fictif)', ['CADRE'], 'CA', plus(L6, 14), plus(L6, 18), 'demande'); cg(-24 * 3, moiC.id, moiC.nom || 'Cadre (fictif)', ['CADRE'], 'RTT', plus(L4, 4), plus(L4, 4), 'souhait'); }
    })();
  } });
})(typeof self !== 'undefined' ? self : this);
