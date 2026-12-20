// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Équipe (référents) (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'equipe', module: 'equipe', rang: 100, generer: function (c) {
    var U1 = c.U1, ajouter = c.ajouter, lundi = c.lundi, mercredi = c.mercredi, options = c.options, t = c.t;
    // Référents (0.27.1) : Unité 1 (plaies et escarres, pharmacie avec suppléant, restriction des libertés tenue par
    // l'agent connecté, domaine ajouté par le cadre, douleur masquée), établissement (identitovigilance)
    (function () {
      var moiR = options.moi && options.moi.id ? { id: options.moi.id, nom: options.moi.nom || 'Cadre de santé' } : null;
      var rf = function (d) { ajouter(t(-24 * 15), d.code ? 'DOMAINE_REFERENT' : 'REFERENTS', d, moiR ? moiR.id : 'demo'); };
      rf({ service: U1, domaine: 'plaies', titulaires: [{ id: 'demo-a', nom: 'Agent A (fictif)' }], suppleants: [], precision: 'Avis sur les pansements complexes, du lundi au vendredi' });
      rf({ service: U1, domaine: 'pharmacie', titulaires: [{ id: 'demo-c', nom: 'Agent C (fictif)' }], suppleants: [{ id: 'demo-b', nom: 'Agent B (fictif)' }], precision: '' });
      if (moiR) rf({ service: U1, domaine: 'libertes', titulaires: [moiR], suppleants: [], precision: '' });
      rf({ service: U1, code: 'p-sport', libelle: 'Activité physique adaptée', masque: false });
      rf({ service: U1, domaine: 'p-sport', titulaires: [{ id: 'demo-d', nom: 'Agent D (fictif)' }], suppleants: [], precision: 'Créneaux du mercredi' });
      rf({ service: U1, code: 'douleur', masque: true });
      rf({ service: '*', domaine: 'identito', titulaires: [{ id: 'demo-b', nom: 'Agent B (fictif)' }], suppleants: [], precision: 'Cellule d’identitovigilance de l’établissement (fictive)' });
    })();
  } });
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'equipe-coordonnees', module: 'equipe', rang: 30, moment: 'cles', generer: async function (session, c) {
    var at = c.at, jC = c.jC, v = c.v, moiT = c.moiT;
        // Équipe (0.27.0) : coordonnées professionnelles d'agents fictifs ; coordonnées personnelles chiffrées (agent B avec
        // son accord, agent connecté) ; numéro personnel d'un médecin (cadre et médecin chef de service)
        if (moiT && session.chiffrerEnveloppe && SIC.equipe) {
          var EQ = SIC.equipe, lotE = [], dispo = function (noms) { return noms.filter(function (n) { return !session.clesEnveloppeManquantes([n]).length; }); };
          var fiche = async function (by, d, perso, svs) { if (perso) d.perso = await session.chiffrerEnveloppe('fiche:' + d.agent, dispo(EQ.clesAgent(d.agent, svs)), perso); lotE.push({ at: at(-30), by: by, type: 'COORDONNEES', data: d }); };
          await fiche('demo', { agent: 'demo-a', telPro: '4511', mailPro: 'agent.a@exemple.invalid', fonction: 'IDE de jour' });
          await fiche('demo', { agent: 'demo-b', telPro: '4512', mailPro: 'agent.b@exemple.invalid', fonction: 'IDE de nuit', accord: true }, { tel: '06 00 00 00 01', mail: 'agent.b.perso@exemple.invalid' }, ['U1']);
          await fiche('demo', { agent: 'demo-c', telPro: '4513', fonction: 'Aide-soignante' });
          await fiche(moiT.id, { agent: moiT.id, telPro: '4500', mailPro: 'cadre.u1@exemple.invalid', fonction: 'Cadre de santé', accord: true }, { tel: '06 00 00 00 02', mail: '' }, moiT.services && moiT.services.length ? moiT.services : ['U1', 'U2']);
          // Donnée ajoutée tenue par l'agent lui-même (taille de tenue) : copie chiffrée pour la clé de la donnée et sa clé de liste
          var envSoi = async function (ag, champ, v) { var n = dispo(['d-' + champ, 't-a.' + ag]); if (n.length) lotE.push({ at: at(-20), by: ag === moiT.id ? moiT.id : 'demo', type: 'VALEUR_SOI', data: { agent: ag, champ: champ, env: await session.chiffrerEnveloppe('soi:' + ag + ':' + champ, n, { v: v }) } }); };
          await envSoi(moiT.id, 'tenue', 'M');
          await envSoi('demo-b', 'tenue', 'L');
          var noms = dispo(['e-m.U1']);
          if (noms.length) lotE.push({ at: at(-30), by: 'demo', type: 'COORDONNEES_MEDECIN', data: { medecin: 'm-arnaud', perso: await session.chiffrerEnveloppe('medecin:m-arnaud', noms, { tel: '06 00 00 00 10' }) } });
          // Entretiens des agents (lot F, 15 novembre 2026) : entretien de suivi non partagé, recadrage retiré du droit d'accès,
          // entretien du cadre connecté mené par le cadre supérieur (fictif), partagé avec lui et à signer
          if (EQ.clesEntretien && dispo(['t-a.' + moiT.id]).length) {
            var ent = async function (by, h0, id, c) { var noms = dispo(EQ.clesEntretien(by, c)); if (noms.indexOf('t-a.' + (by === 'demo-cs' ? moiT.id : by)) < 0) return; lotE.push({ at: at(h0 * 24), by: by, type: 'ENTRETIEN_AGENT', data: { id: id, env: await session.chiffrerEnveloppe('entretien:' + id, noms, c), signataire: c.signatureDemandee ? c.agent : '' } }); };
            await ent(moiT.id, -40, 'EN-DEMO1', EQ.contenuEntretien({ agent: 'demo-a', nomAgent: 'Agent A (fictif)', nomAuteur: moiT.nom || '', date: jC(-40), type: 'integration', compteRendu: 'Fin de la période d’intégration (fictif). Points forts : relation avec les patients, transmissions. Point à travailler : organisation de la distribution des traitements.', suites: 'Point dans trois mois (fictif).' }));
            await ent(moiT.id, -12, 'EN-DEMO2', EQ.contenuEntretien({ agent: 'demo-c', nomAgent: 'Agent C (fictif)', nomAuteur: moiT.nom || '', date: jC(-12), type: 'recadrage', presents: 'Cadre supérieur de santé (fictif)', compteRendu: 'Retards répétés à la prise de poste (fictif). Rappel des horaires et de l’organisation des transmissions. Un collègue a dû rester après son poste.', suites: 'Nouveau point dans un mois (fictif).', horsDroitAcces: true, motifHorsDroitAcces: 'Mentionne un autre agent (fictif)' }));
            await ent('demo-cs', -3, 'EN-DEMO3', EQ.contenuEntretien({ agent: moiT.id, nomAgent: moiT.nom || 'Cadre (fictif)', nomAuteur: 'Cadre supérieur de santé (fictif)', date: jC(-3), type: 'suivi', compteRendu: 'Entretien de suivi de la prise de fonction (fictif) : projets du service, organisation des plannings, besoins de formation.', suites: 'Formation au management à prévoir (fictif).', partageAgent: true, signatureDemandee: true }));
          }
          await session.enregistrerLot(lotE, { libelle: 'Fiches fictives de l’équipe', by: 'demo', sansControle: true });
        }
  } });
})(typeof self !== 'undefined' ? self : this);
