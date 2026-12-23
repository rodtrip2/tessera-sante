// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Suivi social (0.140.0), tout est fictif : situation renseignée, à revoir (séjour précédent) ou
 * vide ; note réservée au service social, donnée de tiers, rectificatif, erreur de patient ; démarches à faire, en
 * attente, en retard, aboutie, sans suite, reprise d'un séjour précédent. Chargé à la demande (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'social', module: 'social', rang: 134, generer: function (c) {
    var S = SIC.social, t = c.t, n = 0, AS = 'M. Social (fictif)', CADRE = 'Agent D (fictif)';
    if (!S) return;
    function dh(h) { return SIC.transmissionsCiblees.local(t(h)); }
    function jour(j) { return dh(24 * j).slice(0, 10); }
    function base(p, o) { return Object.assign({ patientId: p, sejour: 'S' + p, service: c.U1 }, o); }
    function ajouter(h, type, d, nom) { c.ajouter(t(h), type, Object.assign({ nom: nom || AS }, d), nom === CADRE ? 'demo-d' : 'demo-social'); }
    function code(liste, libelle) { return (S.LISTES[liste].filter(function (x) { return x.libelle === libelle; })[0] || { code: '' }).code; }
    function note(p, h, nature, texte, conf, o) { var k = base(p, Object.assign({ id: 'SN-DEMO' + (++n) }, o)); ajouter(h, 'SOCIAL_NOTE', Object.assign({ heure: dh(h), nature: nature, codeNature: code('natures', nature), texte: texte, conf: conf || null }, k)); return k; }
    function demarche(p, h, type, etat, echeance, organisme, texte, o, nom) { var k = base(p, Object.assign({ id: 'SD-DEMO' + (++n) }, o)); ajouter(h, 'SOCIAL_DEMARCHE', Object.assign({ type: type, codeType: code('demarches', type), etat: etat, echeance: echeance, organisme: organisme, texte: texte }, k), nom); return k; }
    function suivi(k, h, etat, echeance, texte) { ajouter(h, 'SOCIAL_DEMARCHE_SUIVI', Object.assign({ etat: etat, echeance: echeance || '', texte: texte || '' }, k)); }

    ajouter(-120, 'SOCIAL_SITUATION', base('P01', { logement: 'Locataire', ressources: 'Allocation aux adultes handicapés', couverture: 'Droits ouverts, complémentaire à jour', entourage: 'Vit seul. Une sœur présente (fictif).', projet: 'Retour à domicile avec une aide (fictif).' }));
    note('P01', -120, 'Premier entretien', 'Vit seul, droits ouverts. Demande d’aide à domicile à préparer pour la sortie (fictif).');
    ajouter(-119, 'SOCIAL_RECTIFICATIF', base('P01', { id: 'SN-DEMO1', motif: 'Information incomplète', texte: 'Loyer à jour (fictif).' }));
    note('P01', -72, 'Entretien avec l’entourage', 'La sœur propose de tenir le budget pendant l’hospitalisation (fictif).', { tiers: true });
    note('P01', -26, 'Entretien', 'Évoque une situation personnelle qu’il souhaite garder confidentielle (fictif).', { reserve: true });
    var dom = demarche('P01', -118, 'Aide à domicile', 'encours', jour(3), 'Service d’aide à domicile (fictif)', 'Justificatif de ressources à fournir (fictif).');
    suivi(dom, -50, 'attente', jour(3), 'Dossier envoyé, réponse attendue (fictif).');
    suivi(demarche('P01', -118, 'Complémentaire santé', 'encours', '', 'Mutuelle (fictif)', ''), -90, 'aboutie', '', 'Contrat à jour (fictif).');
    demarche('P02', -60, 'Ouverture ou renouvellement des droits à l’assurance maladie', 'afaire', jour(-1), 'Caisse d’assurance maladie (fictif)', 'Droits à renouveler avant la sortie (fictif).', null, CADRE);
    ajouter(-29, 'SOCIAL_RECTIFICATIF', Object.assign(note('P02', -30, 'Entretien', 'Note écrite par erreur dans ce dossier (fictif).'), { motif: S.PATIENT, texte: '' }));
    // Séjour précédent : situation à revoir, démarche encore ouverte
    ajouter(-24 * 200, 'SOCIAL_SITUATION', base('P03', { sejour: 'S0P03', logement: 'Hébergé par la famille ou des proches', ressources: 'Revenu de solidarité active', couverture: 'Droits à renouveler', entourage: '', projet: '' }));
    demarche('P03', -24 * 200, 'Logement', 'attente', jour(20), 'Bailleur social (fictif)', 'Demande déposée (fictif).', { sejour: 'S0P03' });
    suivi(demarche('P03', -40, 'Transport', 'encours', '', '', ''), -20, 'sanssuite', '', 'Le patient s’organise avec un proche (fictif).');
    demarche('P04', -48, 'Recherche d’hébergement ou d’établissement', 'encours', jour(12), 'Foyer (fictif)', 'Visite à organiser (fictif).', { service: c.U2 });
  } });
})(typeof self !== 'undefined' ? self : this);
