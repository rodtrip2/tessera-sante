// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Documents légaux (0.164.0), tout est fictif : admission de ce matin (certificat des 24 heures à
 * faire), saisine à 8 jours avec avis motivé tapé sous la dictée, certificat mensuel d'un suivi repris, décision du préfet,
 * contrôle des six mois prolongé par une expertise, programme de soins poursuivi après la sortie, suivi à reprendre, document signé à envoyer. Chargé à la demande.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'legaux', module: 'legaux', rang: 137, generer: function (c) {
    var L = SIC.legaux, T = SIC.transmissionsCiblees, t = c.t, CADRE = 'Agent D (fictif)', DIR = 'M. Bernard, directeur (fictif)', ANCIEN = t(-24 * 400);
    if (!L || !T || c.reel) return;
    function local(x) { return T.local(t(x)); }
    function ajouter(x, type, p, d) { c.ajouter(t(x), type, Object.assign({ patientId: p, service: p === 'P04' || p === 'P06' ? c.U2 : c.U1, adm: p === 'P11' ? t(-3) : p === 'P08' ? t(-24 * 50) : ANCIEN, nom: CADRE }, d), 'demo-d'); }
    /** Document préparé, signé sur papier, puis envoyé (`envoi` : false pour le laisser à envoyer). */
    function signer(id, p, ty, cle, x, qui, o) {
      var d = Object.assign({ mode: 'SDTU', envoi: true, textes: {} }, o), med = L.DOCUMENTS[ty].sig === 'med';
      ajouter(x - 0.4, 'LEGAUX_DOC', p, { doc: id, ty: ty, cle: cle, mode: d.mode, ref: 'REF-' + id.slice(-3) + ' (fictif)', textes: d.textes, etape: 'sign' });
      ajouter(x, 'LEGAUX_PAPIER', p, { doc: id, examen: local(x), signataire: qui, qualite: med ? 'psychiatre' : 'directeur', aContresigner: false, fige: {} });
      if (d.envoi) ajouter(x + 1, 'LEGAUX_ENVOI', p, { doc: id, date: local(x + 1), destinataires: L.destinataires(L.options({}, c.U1), ty, d.mode).map(function (k) { return { l: L.FOURNIS[k].l, moyen: L.FOURNIS[k].moyen }; }), pieces: [] });
    }
    var TEXTE = 'Texte d’exemple, sans valeur clinique (fictif).';
    // P11 : admis ce matin en péril imminent, tout est à faire
    c.ajouter(t(-3), 'MODE_HOSPI', { patientId: 'P11', mode: 'SPI', date: t(-3) });
    ajouter(-2.5, 'LEGAUX_SUIVI', 'P11', { admission: '', certificateur: 'Dr Durand, médecin de ville (fictif)', demandeur: {} });
    // P05 : admission il y a bientôt 8 jours, saisine du juge à envoyer ; avis motivé tapé sous la dictée
    var A = -24 * 8 + 6;
    ajouter(A + 1, 'LEGAUX_SUIVI', 'P05', { admission: local(A), certificateur: 'Dr Chen (fictif)', demandeur: { nom: 'ECHO Claude (fictif)', lien: 'Sœur', contact: '06 00 00 00 05 (fictif)' } });
    signer('DL-DEMO01', 'P05', 'adm', 'adm', A + 1.5, DIR); signer('DL-DEMO02', 'P05', 'notif', 'notif', A + 20, DIR);
    signer('DL-DEMO03', 'P05', 'c24', 'c24', A + 22, 'Dr Arnaud (fictif)', { textes: { 'État mental constaté': TEXTE, 'Nécessité de maintenir les soins sans consentement': TEXTE, 'Observations du patient': TEXTE } });
    signer('DL-DEMO04', 'P05', 'c72', 'c72', A + 70, 'Dr Benoît (fictif)', { textes: { 'État mental constaté': TEXTE, 'Nécessité de maintenir les soins sans consentement': TEXTE, 'Forme de prise en charge proposée': 'Hospitalisation complète (fictif)', 'Observations du patient': TEXTE } });
    signer('DL-DEMO05', 'P05', 'maint', 'maint:0', A + 71.5, DIR, { envoi: false });
    ajouter(-5, 'LEGAUX_DOC', 'P05', { doc: 'DL-DEMO06', ty: 'avis', cle: 'avis:adm', mode: 'SDTU', dictee: true, etape: 'sign', note: 'À voir avant 16 h (fictif)', textes: { 'État mental et évolution': TEXTE, 'Motifs qui rendent nécessaire l’hospitalisation complète': TEXTE, 'Le patient peut-il être entendu par le juge ?': 'Oui (fictif)' } });
    // P02 : suivi repris, certificat mensuel dans ses trois derniers jours
    var d = new Date(t(24)), m0 = new Date(d.getFullYear(), d.getMonth() - 1, Math.min(d.getDate(), 28), 10).getTime();
    ajouter(-24 * 20, 'LEGAUX_SUIVI', 'P02', { admission: T.local(m0 - 72 * 36e5), certificateur: '', demandeur: {}, reprise: { au: local(-24 * 20), maintien: T.local(m0), juge: T.local(m0 + 8 * 864e5 < t(-24 * 20) ? m0 + 8 * 864e5 : t(-24 * 20)), forme: 'HC' } });
    // P04 : décision du préfet, dernier examen il y a quatre semaines ; expertise ordonnée peu avant la fin des six mois ; P01 et P06 : suivis à reprendre
    ajouter(-24 * 19, 'LEGAUX_SUIVI', 'P04', { admission: '', certificateur: '', demandeur: {}, reprise: { au: local(-24 * 19), examen: local(-24 * 28), juge: local(-24 * 178), forme: 'HC' } });
    signer('DL-DEMO08', 'P04', 'avis', 'avis:repris:1', -24 * 14, 'Dr Benoît (fictif)', { mode: 'SDRE', textes: { 'État mental et évolution': TEXTE, 'Motifs qui rendent nécessaire l’hospitalisation complète': TEXTE, 'Le patient peut-il être entendu par le juge ?': 'Oui (fictif)' } });
    ajouter(-24 * 13, 'LEGAUX_FAIT', 'P04', { cle: 'reqp:repris:1', ty: 'reqp', etat: 'fait', date: local(-24 * 13), motif: '' });
    ajouter(-24 * 2, 'LEGAUX_FAIT', 'P04', { cle: 'juge:repris:1', ty: 'juge', etat: 'expertise', date: local(-24 * 2), limite: '', motif: '' });
    // P08 : programme de soins, suivi après la sortie
    ajouter(-24 * 49, 'LEGAUX_SUIVI', 'P08', { admission: '', certificateur: '', demandeur: { nom: 'HOTEL Lou (fictif)', lien: 'Parent', contact: '' }, reprise: { au: local(-24 * 24), maintien: local(-24 * 47), juge: local(-24 * 40), forme: 'HC' } });
    signer('DL-DEMO07', 'P08', 'prog', 'prog:DL-DEMO07', -24 * 22, 'Dr Arnaud (fictif)', { mode: 'SDT', textes: { 'Types de soins': 'Consultations (fictif)', 'Lieux et périodicité': 'Centre médico-psychologique, une fois par semaine (fictif)', 'Avis du patient recueilli pendant l’entretien': TEXTE } });
    ajouter(-24 * 22 + 2, 'LEGAUX_FAIT', 'P08', { cle: 'forme:DL-DEMO07', ty: 'forme', etat: 'fait', date: local(-24 * 22 + 2), motif: '' });
  } });
})(typeof self !== 'undefined' ? self : this);
