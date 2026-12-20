// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Contrôles (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'controles', module: 'controles', rang: 130, generer: function (c) {
    var CSI1 = c.CSI1, CSI2 = c.CSI2, J = c.J, U1 = c.U1, ajouter = c.ajouter, cfg = c.cfg, file = c.file, now = c.now, periodes = c.periodes, reel = c.reel;
    // Contrôles des CSI (lot B, 14 novembre 2026), Unité 1, deux derniers jours : occupation reprise des mesures fictives
    // ci-dessus ; contrôles des CSI libres confirmés par un second agent (dont un avec un écart), passages de surveillance
    // notés, un passage oublié (alerte au cadre) ; poste en cours : un passage à noter, un contrôle à confirmer
    if (SIC.controles) (function () {
      var occ = {}, K = SIC.controles;
      file.forEach(function (x) {
        if (x.type === 'MESURE_DEBUT' && x.data.service === U1 && x.data.lieu && x.data.lieu.indexOf('Chambre ') !== 0) occ[x.data.mesureId] = { lieu: x.data.lieu, debut: x.data.debut, fin: null };
        if (x.type === 'MESURE_FIN' && occ[x.data.mesureId]) occ[x.data.mesureId].fin = x.data.fin;
      });
      var cfgK = { lieuxCSI: {}, periodes: SIC.model.periodesDe(SIC.model.CONFIG_DEFAUT, U1) };
      cfgK.lieuxCSI[U1] = [CSI1, CSI2];
      var ech = K.echeances({ controles: {} }, cfgK, { service: U1, occupations: Object.keys(occ).map(function (k) { return occ[k]; }), maintenant: now, jours: 2 });
      var ag = [['Agent A (fictif)', 'demo-a'], ['Agent B (fictif)', 'demo-b'], ['Agent C (fictif)', 'demo-c'], ['Agent D (fictif)', 'demo-d']], n = 0, ecart = false, oubli = false, aFaire = false;
      ech.forEach(function (x) {
        var cours = x.fin > now, a1 = ag[n % 4], a2 = ag[(n + 1) % 4], id = 'CT-D' + String(++n).padStart(3, '0'), at = Math.min(x.debut + 45 * 60000 + n * 60000, now - 60000);
        if (x.modele === 'surveillance' && !cours && !oubli) { oubli = true; return; }
        if (x.modele === 'surveillance' && cours && !aFaire) { aFaire = true; return; }
        var nc = x.modele === 'csiLibre' && !cours && !ecart ? 'Appel malade fonctionnel' : '';
        if (nc) ecart = true;
        ajouter(at, 'CONTROLE', { id: id, modele: x.modele, service: U1, lieu: x.lieu, date: x.date, poste: x.poste, libellePoste: x.libellePoste, deuxAgents: x.modele === 'csiLibre',
          items: x.modele === 'csiLibre' ? K.LISTE_PROVISOIRE.map(function (l) { return { libelle: l, ok: l !== nc }; }) : [], ecart: nc ? 'Appel malade en panne : demande faite aux services techniques (fictif)' : '', nom: a1[0] }, a1[1]);
        if (x.modele === 'csiLibre' && !cours) ajouter(at + 2 * 60000, 'CONTROLE_CONFIRME', { controle: id, service: U1, nom: a2[0] }, a2[1]);
      });
    })();
    // Contrôles périodiques (0.86.0), Unité 1 : chariot d'urgence (hebdomadaire, à deux agents, contrôlé et confirmé,
    // une péremption proche, une utilisation signalée à contrôler), réfrigérateur (quotidien : relevé conforme avant-hier,
    // 9 °C hier, écart signalé au cadre ; aujourd'hui à faire), sac d'urgence (mensuel, contrôlé le 1er)
    if (SIC.controles) (function () {
      var K = SIC.controles, defs = [K.depuisModele('chariot', 'cp-chariot'), K.depuisModele('refrigerateur', 'cp-frigo'), K.depuisModele('trousse', 'cp-sac')];
      if (!reel) cfg('controles', { U1: { periodiques: defs } });
      var cfgP = { controles: { U1: { periodiques: defs } } }, ech = K.echeancesPeriodiques({ controles: {}, utilisations: {} }, cfgP, { service: U1, maintenant: now, jours: 2 });
      function iso(n) { return SIC.model.dateLocaleISO(now + n * J); }
      function items(d, f) { return d.points.map(function (p) { var it = { libelle: p.libelle, type: p.type, ok: true }; f(p, it); if (p.type === 'case') delete it.type; return it; }); }
      var n = 0;
      ech.forEach(function (x) {
        var d = x.def, id = 'CT-P' + String(++n).padStart(3, '0'), at = Math.min(x.debut + 9 * 3600000 + n * 60000, now - 3600000);
        if (x.date === iso(0) && d.id === 'cp-frigo') return;              // relevé du jour : à faire
        if (at < x.debut) return;
        var hier = d.id === 'cp-frigo' && x.date === iso(-1);
        var it = items(d, function (p, i) {
          if (p.type === 'valeur') { i.valeur = hier && /relevée|maximale/.test(p.libelle) ? 9 : (/minimale/.test(p.libelle) ? 3.5 : 5); i.unite = p.unite; i.min = p.min; i.max = p.max; i.ok = !(i.valeur > p.max); }
          if (p.type === 'peremption') i.peremption = d.id === 'cp-chariot' && /Électrodes/.test(p.libelle) ? iso(20) : iso(240);
          if (p.type === 'texte') i.texte = d.id === 'cp-chariot' ? 'S-104 (fictif)' : 'S-221 (fictif)';
        });
        ajouter(at, 'CONTROLE', { id: id, modele: 'periodique', def: d.id, service: U1, lieu: d.libelle, date: x.date, poste: x.poste, libellePoste: x.libellePoste, deuxAgents: d.deuxAgents, items: it,
          ecart: hier ? 'Porte restée entrouverte après la livraison de la pharmacie : refermée, pharmacien prévenu, produits mis de côté (fictif)' : '', nom: 'Agent A (fictif)' }, 'demo-a');
        if (d.deuxAgents) ajouter(at + 3 * 60000, 'CONTROLE_CONFIRME', { controle: id, service: U1, nom: 'Agent B (fictif)' }, 'demo-b');
      });
      ajouter(now - 90 * 60000, 'CONTROLE_UTILISATION', { id: 'UT-D001', service: U1, def: 'cp-chariot', libelle: 'Chariot d’urgence', commentaire: 'Ouvert pour un malaise en salle commune ; deux ampoules utilisées (fictif)', nom: 'Agent C (fictif)' }, 'demo-c');
    })();
  } });
})(typeof self !== 'undefined' ? self : this);
