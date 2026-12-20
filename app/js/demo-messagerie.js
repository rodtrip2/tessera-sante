// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Messagerie (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js (`SIC.donneesFictives`) dans l’ordre de leur rang, avec la base commune (services,
 * patients, dates, `ajouter`, `cfg`). Chargé à la demande, avec le jeu de démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'messagerie', module: 'messagerie', rang: 120, generer: function (c) {
    var J = c.J, U1 = c.U1, U2 = c.U2, ajouter = c.ajouter, avant = c.avant, cfg = c.cfg, jour = c.jour, lundi = c.lundi, minibus = c.minibus, noms = c.noms, now = c.now, options = c.options, patients = c.patients, reel = c.reel, sortie = c.sortie, suivi = c.suivi, t = c.t, tache = c.tache;
    // Messagerie (0.23.0) : message important à confirmer avec éléments rattachés (demande de travaux, tâche, accès
    // réservé pour qui n'a pas le module), message à un groupe avec réponses à tous, message envoyé par l'agent connecté
    // (suivi des lectures, réponse reçue), message relancé, message de tout l'établissement, fiche patient rattachée,
    // message ancien (archives), message retiré ; informations des autres modules affichées dans l'onglet Informations
    (function () {
      var moiM = options.moi && options.moi.id, nM = 0, jM = function (n) { return SIC.model.dateLocaleISO(now + n * J); };
      function msg(h0, by, d) {
        d.id = 'MS' + String(++nM).padStart(3, '0');
        d = Object.assign({ important: false, accuse: 'auto', reponses: 'auteur', jusquau: jM(15), rattaches: [], pieces: [] }, d);
        d.services = SIC.messagerie ? SIC.messagerie.servicesDe(d.destinataires, { groupes: [{ code: 'groupe-qualite', libelle: 'q', services: [U1, U2], membres: [] }, { code: 'equipe-nuit-u1', libelle: 'n', services: [U1], membres: [] }] }) : [];
        ajouter(t(h0), 'MESSAGE', d, by); return d.id;
      }
      function lu(h0, id, by, confirme) { ajouter(t(h0), 'MESSAGE_LU', { message: id, confirme: !!confirme }, by); }
      function rep(h0, id, by, nom, texte) { ajouter(t(h0), 'MESSAGE_REPONSE', { message: id, id: 'R' + nM + '-' + (-h0), texte: texte, nom: nom }, by); }
      var cles = msg(-26, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Nouvelle procédure de remise des clés de la pharmacie', important: true, accuse: 'confirmer',
        texte: 'À partir de lundi, les clés de la pharmacie du service ne sont plus remises de main à main.\nElles sont rangées dans la boîte à code du poste de soins ; le code est donné par le cadre ou l’IDE coordinateur.\nMerci de noter chaque emprunt sur la feuille fixée à l’intérieur de la boîte. (fictif)',
        destinataires: [{ genre: 'service', code: U1 }], jusquau: jM(30),
        rattaches: [{ module: 'agenda', genre: 'tache', id: 'TA002', service: U1 }, { module: 'travaux', genre: 'demande', id: 'TR007', service: U1 }] });
      lu(-25, cles, 'demo-a', true); lu(-24, cles, 'demo-c', false);
      rep(-23, cles, 'demo-a', 'Agent A (fictif)', 'Bien noté. Faut-il garder une clé de secours au bureau infirmier ? (fictif)');
      var qualite = msg(-30, 'demo-b', { nom: 'Agent B (fictif)', objet: 'Réunion du groupe qualité : ordre du jour', reponses: 'tous',
        texte: 'Je propose de revoir la procédure de sortie et la grille d’audit des dossiers. Ajoutez vos points en réponse. (fictif)', destinataires: [{ genre: 'groupe', code: 'groupe-qualite' }] });
      if (moiM) { lu(-29, qualite, moiM); rep(-28, qualite, moiM, options.moi.nom || '', 'Je prépare la grille d’audit pour la réunion. (fictif)'); }
      rep(-4, qualite, 'demo-b', 'Agent B (fictif)', 'Merci ! J’ajoute aussi le point sur les check-lists d’entrée. (fictif)');
      if (moiM) {
        var envoi = msg(-48, moiM, { nom: options.moi.nom || '', objet: 'Nuit du 15 au 16 : renfort prévu', accuse: 'confirmer',
          texte: 'Un renfort AS de la suppléance arrive à 21 h. Merci de lui présenter le service et le circuit des clés. (fictif)',
          destinataires: [{ genre: 'groupe', code: 'equipe-nuit-u1' }, { genre: 'agent', code: 'demo-c', nom: 'Agent C (fictif)' }] });
        lu(-40, envoi, 'demo-b', true); lu(-30, envoi, 'demo-c', false);
        rep(-6, envoi, 'demo-b', 'Agent B (fictif)', 'Bien reçu, je l’accueille à son arrivée. (fictif)');
      }
      var relance = msg(-24 * 3, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Inscriptions à la formation incendie', texte: 'Merci de vous inscrire avant vendredi sur la feuille du secrétariat. (fictif)',
        destinataires: [{ genre: 'service', code: U1 }], reponses: 'aucune' });
      ajouter(t(-20), 'MESSAGE_RELANCE', { message: relance }, 'demo-cadre');
      msg(-8, 'demo-admin', { nom: 'Administrateur (fictif)', objet: 'Coupure du réseau informatique dimanche matin', texte: 'Le réseau sera coupé dimanche de 6 h à 8 h pour maintenance. Tessera reste utilisable en mode hors réseau. (fictif)',
        destinataires: [{ genre: 'etablissement', code: '*' }], reponses: 'aucune', rattaches: [{ module: 'vehicules', genre: 'reservation', id: 'RV004', service: U1 }] });
      msg(-5, 'demo-a', { nom: 'Agent A (fictif)', objet: 'Accompagnement de M. Durand demain', texte: 'Le rendez-vous est confirmé ; prévoir le minibus. (fictif)',
        destinataires: [{ genre: 'role', code: 'IDE', service: U1 }, { genre: 'role', code: 'CADRE', service: U1 }], rattaches: [{ module: 'patients', genre: 'fiche', id: 'P01', service: U1 }] });
      // Information d'un tiers (0.32.0) : appel de la famille, exclu des données remises au patient
      msg(-4, 'demo-b', { nom: 'Agent B (fictif)', objet: 'Appel de la sœur de Mme Alpha', texte: 'Sa sœur a appelé pour prévenir de son déménagement ; elle demande à être rappelée. (fictif)', tiers: true,
        destinataires: [{ genre: 'role', code: 'CADRE', service: U1 }], rattaches: [{ module: 'patients', genre: 'fiche', id: 'P01', service: U1 }] });
      var ancien = msg(-24 * 40, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Planning des congés d’été', texte: 'Les demandes sont à rendre avant la fin du mois. (fictif)', destinataires: [{ genre: 'service', code: U1 }], jusquau: jM(-10) });
      if (moiM) lu(-24 * 39, ancien, moiM);
      // Sondages (0.23.0) : dates à remplir par l'agent connecté, choix unique public déjà voté (résultats visibles),
      // choix multiples privé à noms masqués avec réponse « Autre » envoyé par l'agent connecté, sondage clos
      function vote(h0, id, by, nom, choix, autre) { ajouter(t(h0), 'VOTE', { message: id, choix: choix, autre: autre || '', nom: nom }, by); }
      var dateQ = msg(-10, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Date de la prochaine réunion du groupe qualité', texte: 'Cochez les dates qui vous conviennent. (fictif)',
        destinataires: [{ genre: 'groupe', code: 'groupe-qualite' }], reponses: 'aucune',
        sondage: { genre: 'dates', resultats: 'public', cloture: jM(5), options: [{ id: 'o1', jour: jM(8), heure: '14:00', libelle: '' }, { id: 'o2', jour: jM(9), heure: '10:00', libelle: '' }, { id: 'o3', jour: jM(10), heure: '14:00', libelle: 'Salle du pôle' }] } });
      vote(-9, dateQ, 'demo-b', 'Agent B (fictif)', ['o1', 'o3']);
      var horaire = msg(-24 * 2, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Horaire de la réunion de service', texte: 'Quel horaire préférez-vous pour la réunion mensuelle ? (fictif)',
        destinataires: [{ genre: 'service', code: U1 }], reponses: 'aucune',
        sondage: { genre: 'unique', question: 'Horaire préféré', resultats: 'public', cloture: jM(3), options: [{ id: 'o1', libelle: '13 h 30 (relève)' }, { id: 'o2', libelle: '14 h 30' }, { id: 'o3', libelle: '16 h' }] } });
      vote(-40, horaire, 'demo-a', 'Agent A (fictif)', ['o1']); vote(-30, horaire, 'demo-c', 'Agent C (fictif)', ['o1']);
      if (moiM) vote(-20, horaire, moiM, options.moi.nom || '', ['o2']);
      if (moiM) {
        var themes = msg(-24 * 3, moiM, { nom: options.moi.nom || '', objet: 'Thèmes de la prochaine formation de l’équipe de nuit', texte: 'Plusieurs choix possibles. Les noms sont masqués. (fictif)',
          destinataires: [{ genre: 'groupe', code: 'equipe-nuit-u1' }], reponses: 'aucune',
          sondage: { genre: 'multiple', resultats: 'prive', anonyme: true, autre: true, cloture: '', options: [{ id: 'o1', libelle: 'Gestion de l’agressivité' }, { id: 'o2', libelle: 'Gestes d’urgence' }, { id: 'o3', libelle: 'Isolement et contention : cadre légal' }] } });
        vote(-60, themes, 'demo-b', 'Agent B (fictif)', ['o1', 'o3']); vote(-50, themes, 'demo-d', 'Agent D (fictif)', ['o3'], 'Sommeil et travail de nuit (fictif)');
      }
      var clos = msg(-24 * 12, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Repas de fin d’année : quel jour ?', texte: 'Merci pour vos réponses. (fictif)', destinataires: [{ genre: 'service', code: U1 }], reponses: 'aucune', jusquau: jM(10),
        sondage: { genre: 'unique', resultats: 'public', cloture: '', options: [{ id: 'o1', libelle: 'Jeudi 18 décembre' }, { id: 'o2', libelle: 'Vendredi 19 décembre' }] } });
      vote(-24 * 11, clos, 'demo-a', 'Agent A (fictif)', ['o2']); vote(-24 * 11 + 3, clos, 'demo-c', 'Agent C (fictif)', ['o2']); vote(-24 * 10, clos, 'demo-b', 'Agent B (fictif)', ['o1']);
      ajouter(t(-24 * 9), 'SONDAGE_CLOTURE', { message: clos }, 'demo-cadre');
      var retire = msg(-24 * 2, 'demo-cadre', { nom: 'Cadre de santé (fictif)', objet: 'Réunion de service jeudi', texte: 'Réunion à 14 h. (fictif)', destinataires: [{ genre: 'service', code: U1 }] });
      ajouter(t(-24 * 2 + 1), 'MESSAGE_RETRAIT', { message: retire, motif: 'Réunion reportée (fictif)' }, 'demo-cadre');
    })();
    if (!reel) cfg('messagerie', { '*': { informations: { agenda: true, vehicules: true, travaux: true, suivi: true }, piecesJointes: true, chiffrement: 'choixCoche' }, U1: { affichageJours: 15 } });
  } });
  // Après la création du dossier : pièces jointes (écrites chiffrées avant la saisie qui les cite), message chiffré
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'messagerie-pieces', module: 'messagerie', rang: 10, moment: 'pieces', generer: async function (session, c) {
    var at = c.at;
    // Messagerie (0.23.0) : un message avec deux pièces jointes fictives (une image affichée dans l'application, un texte
    // téléchargé après avertissement), écrites chiffrées avant la saisie qui les cite
      try {
        var png = SIC.crypto.deb64('iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAVElEQVR42u3WsQ0AIAgEQDZxMAsXdwATl3ABLI0Fl1CScNXz0UZPZ+6Vzuv9AAICKgf6dfi2DwQEVA8kqYGAgPQhrwMISB+S1EBAQPqQ1wEEVBp0AOAC5OIP3b9UAAAAAElFTkSuQmCC');
        var txt = new TextEncoder().encode('Feuille des emprunts de clés (fictif)\nDate ; Heure ; Agent ; Retour\n');
        var pj1 = await session.enregistrerPiece('messagerie', png), pj2 = await session.enregistrerPiece('messagerie', txt);
        await session.enregistrerLot([{ at: new Date(Date.now() - 3 * 36e5).toISOString(), by: 'demo-cadre', type: 'MESSAGE', data: { id: 'MS900', nom: 'Cadre de santé (fictif)',
          objet: 'Plan de la boîte à code et feuille des emprunts', texte: 'Ci-joint le plan d’emplacement de la boîte à code et la feuille des emprunts à imprimer. (fictif)',
          destinataires: [{ genre: 'service', code: 'U1' }], services: ['U1'], important: false, accuse: 'auto', reponses: 'auteur', jusquau: SIC.model.dateLocaleISO(Date.now() + 15 * 864e5),
          rattaches: [], pieces: [{ id: pj1, nom: 'plan-boite-a-code (fictif).png', taille: png.length }, { id: pj2, nom: 'feuille-emprunts (fictif).txt', taille: txt.length }] } }],
          { libelle: 'Message fictif avec pièces jointes', by: 'demo', sansControle: true });
      } catch (e) { /* démonstration sans pièces jointes */ }
  } });
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'messagerie-chiffree', module: 'messagerie', rang: 20, moment: 'cles', generer: async function (session, c) {
    var at = c.at, jC = c.jC;
        // Messagerie chiffrée pour les seuls destinataires (0.24.0) : un message au service avec une réponse chiffrée,
        // un message à l'équipe de nuit (dont l'agent connecté n'est pas membre) : il ne peut que le consulter, tracé
        var MSG = SIC.messagerie, cfgD = session.etat && session.etat.config;
        if (MSG && session.chiffrerMessage && cfgD && MSG.options(cfgD).chiffrement !== 'desactive') {
          var lot = [], moiC = session.compteEffectif();
          var chiffre = async function (id, by, nom, dest, contenu, h0) {
            var auteur = { id: by, roles: ['IDE'], services: ['U1'] }, d = { id: id, nom: nom, destinataires: dest, services: MSG.servicesDe(dest, cfgD), important: false, accuse: 'auto', reponses: 'tous',
              jusquau: jC(15), objet: '', texte: '', rattaches: [], pieces: [] };
            // Auteurs fictifs sans compte : pas de clé d'agent (seules les clés existantes servent)
            d.chiffre = await session.chiffrerMessage(id, MSG.clesPourMessage(dest, auteur, cfgD, []).filter(function (n) { return !session.clesMessagerieManquantes([n]).length; }));
            d.chiffre.ct = await session.contenuMessage(id, contenu);
            lot.push({ at: at(h0), by: by, type: 'MESSAGE', data: d });
          };
          await chiffre('MS950', 'demo-cadre', 'Cadre de santé (fictif)', [{ genre: 'service', code: 'U1' }], { objet: 'Entretiens annuels : planning confidentiel', texte: 'Le planning des entretiens annuels est affiché au bureau du cadre. Merci de ne pas le diffuser. (fictif)', rattaches: [], pieces: [] }, -6);
          lot.push({ at: at(-5), by: 'demo-a', type: 'MESSAGE_REPONSE', data: { message: 'MS950', id: 'R950', nom: 'Agent A (fictif)', texte: '', chiffre: await session.chiffrerPourMessage('MS950', { texte: 'Je passerai jeudi matin. (fictif)' }, 'r:R950') } });
          await chiffre('MS951', 'demo-b', 'Agent B (fictif)', [{ genre: 'groupe', code: 'equipe-nuit-u1' }], { objet: 'Désaccord sur le planning de nuit', texte: 'Échange entre agents de nuit, chiffré pour l’équipe seulement. (fictif)', rattaches: [], pieces: [] }, -30);
          if (moiC) await session.enregistrerLot(lot, { libelle: 'Messages chiffrés fictifs', by: 'demo', sansControle: true });
          session.clesMessages = {};   // l'agent connecté n'est pas l'auteur : il ouvre ce qui lui est adressé, consulte le reste
        }
  } });
})(typeof self !== 'undefined' ? self : this);
