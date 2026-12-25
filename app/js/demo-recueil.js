// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Information médicale (0.160.0), tout est fictif : séquence complète et relue, relue puis modifiée,
 * à compléter ; dépendance à jour, à confirmer, jamais cotée ; mesure aux motifs renseignés ; unité 2 sans numéro d'unité
 * médicale ; actes ambulatoires (unité 2) ; hôpital de jour (unité 1). Chargé à la demande (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'recueil', module: 'recueil', rang: 136, generer: function (c) {
    var R = SIC.recueil, t = c.t, CADRE = 'Agent D (fictif)', IDE = 'Agent A (fictif)';
    if (!R) return;
    function jour(h) { return R.jourDe(t(h)); }
    function ajouter(h, type, p, d, cadre) { c.ajouter(t(h), type, Object.assign({ patientId: p, sejour: 'S' + p, service: p === 'P04' || p === 'P06' ? c.U2 : c.U1, nom: cadre ? CADRE : IDE }, d), cadre ? 'demo-d' : 'demo-a'); }
    function avq(p, h, cotes) { var a = {}; R.AVQ.forEach(function (v, i) { a[v.code] = cotes[i]; }); ajouter(h, 'RECUEIL_AVQ', p, { date: jour(h), avq: a, reprise: false }); }
    var entrees = { P01: -24 * 40, P02: -24 * 35, P03: -24 * 60, P04: -24 * 20, P05: -24 * 8 };
    function bornes(p) {   // premier jour de chaque séquence du séjour, d'après les fins de mois
      var l = [jour(entrees[p])], fin = jour(0), d = new Date(l[0] + 'T12:00');
      for (var n = 1; n < 6; n++) { var f = R.jourDe(new Date(d.getFullYear(), d.getMonth() + n, 0, 12).getTime()); if (f > l[0] && f < fin) l.push(f); }
      return l;
    }
    function diag(p, du, h, dp, da) { ajouter(h, 'RECUEIL_SEQUENCE', p, { du: du, dp: { code: dp, libelle: 'Code de démonstration (fictif)' }, da: (da || []).map(function (x) { return { code: x, libelle: 'Code de démonstration (fictif)' }; }), legal: '' }, true); }
    // P01 : toutes les séquences codées, dépendance à jour, entrée codée
    avq('P01', -24 * 40 + 3, [2, 1, 1, 1, 3, 2]); avq('P01', -5, [1, 1, 1, 1, 2, 2]);
    ajouter(-24 * 39, 'RECUEIL_SEJOUR', 'P01', { du: jour(entrees.P01), entree: '8/5', sortie: '', codePostal: '75001' }, true);
    bornes('P01').forEach(function (du, i) { diag('P01', du, -4 + i / 10, 'F20.0', i ? ['Z59.0'] : []); });
    // P02 : première séquence codée, dépendance jamais cotée dans la séquence en cours
    avq('P02', -24 * 35 + 4, [2, 2, 1, 1, 3, 1]); diag('P02', jour(entrees.P02), -3.5, 'F31.1');
    ajouter(-3.4, 'RECUEIL_SEJOUR', 'P02', { du: jour(entrees.P02), entree: '6/1', sortie: '', codePostal: '75001' }, true);
    // P03 : dépendance ancienne ; P05 : jamais cotée ; P04 (unité 2) : cotée
    avq('P03', -24 * 59, [1, 1, 1, 1, 2, 1]); diag('P03', jour(entrees.P03), -3.3, 'F20.0');
    ajouter(-3.2, 'RECUEIL_SEJOUR', 'P03', { du: jour(entrees.P03), entree: '8', sortie: '', codePostal: '75001' }, true);
    // Actes ambulatoires de l'unité 2 (0.161.0) : suivi codé, suivi à coder, démarche sans lieu, téléphone, groupe
    function acte(id, p, h, nature, lieu, modalite, categorie, nombre) { c.ajouter(t(h), 'RECUEIL_ACTE', { id: id, patientId: p, service: c.U2, date: jour(h), nature: nature, lieu: lieu, modalite: modalite, categorie: categorie, nombre: nombre, liberal: false, agenda: '', nom: CADRE }, 'demo-d'); }
    acte('AC-DEMO1', 'P07', -26, 'E', 'L01', 'P', 'I', 1); acte('AC-DEMO2', 'P07', -25, 'D', 'LNA', 'A', 'A', 1); acte('AC-DEMO3', 'P08', -50, 'EF', 'L07', 'P', 'X', 2); acte('AC-DEMO4', 'P07', -27, 'G', 'L11', 'P', 'Y', 2);
    c.ajouter(t(-49), 'PATIENT', { patientId: 'P08', sexe: 'F' }); c.ajouter(t(-49), 'PATIENT', { patientId: 'P07', sexe: 'M' });
    c.rdv({ nature: 'entretien', titre: 'Entretien de suivi (fictif)', debut: t(-46), fin: t(-45), lieu: 'CMP (fictif)', service: c.U2, patients: ['P08'] });   // à relever d'après l'agenda
    c.ajouter(t(-24), 'RECUEIL_SUIVI', { patientId: 'P08', service: c.U2, du: jour(-50), dp: { code: 'F31.7', libelle: 'Code de démonstration (fictif)' }, da: [], legal: '1', codePostal: '75001', nom: CADRE }, 'demo-d');
    // Hôpital de jour rattaché à l'unité 1 (0.162.0) : prise en charge codée avec une venue à relever d'après l'agenda ; une autre à compléter
    function prise(id, p, h, iep, jours) { c.ajouter(t(h), 'RECUEIL_PRISE', { id: id, patientId: p, service: c.U1, iep: iep, entree: jour(h), modeEntree: '8', sortie: '', modeSortie: '', scolaire: false, jours: jours, nom: CADRE }, 'demo-d'); }
    function venue(id, p, j, type, modalite) { c.ajouter(t(-24 * j + 1), 'RECUEIL_VENUE', { prise: id, patientId: p, service: c.U1, date: jour(-24 * j), typeVenue: type, modalite: modalite, nom: IDE }, 'demo-a'); }
    prise('TP-DEMO1', 'P08', -24 * 20, '7900208', [1, 3, 5]);
    [[20, '1', '4'], [17, '2', '3'], [13, '1', '4'], [10, '1', '4'], [6, '2', '1']].forEach(function (x) { venue('TP-DEMO1', 'P08', x[0], x[1], x[2]); });
    c.ajouter(t(-24 * 9), 'RECUEIL_SUIVI', { patientId: 'P08', service: c.U1, du: jour(-24 * 20), dp: { code: 'F31.7', libelle: 'Code de démonstration (fictif)' }, da: [], legal: '1', codePostal: '75001', nom: CADRE }, 'demo-d');
    c.rdv({ nature: 'activite', titre: 'Atelier d’hôpital de jour (fictif)', debut: t(-24 * 4), fin: t(-24 * 4 + 2), lieu: 'Salle d’activités (fictif)', service: c.U1, patients: ['P08'] });
    prise('TP-DEMO2', 'P07', -48, '', []); venue('TP-DEMO2', 'P07', 2, '1', '2');
    avq('P04', -24 * 19, [3, 2, 2, 1, 4, 3]);
  } });
  // Relectures : elles portent l'empreinte de la séquence, donc calculées une fois tout le reste du jeu connu
  SIC.demoParties.push({ id: 'recueil-relectures', module: 'recueil', rang: 1010, generer: function (c) {
    var R = SIC.recueil, PT = SIC.modules && SIC.modules.obtenir('patients'), IC = SIC.modules && SIC.modules.obtenir('isocont');
    if (!R || !PT || !IC) return;
    var evts = c.file.map(function (x, i) { return { v: 1, id: 'd' + i, at: new Date(Math.min(x.at, c.now)).toISOString(), by: x.by || 'demo', type: x.type, data: x.data }; });
    var cfg = {}; evts.forEach(function (e) { if (e.type === 'CONFIG') cfg[e.data.cle] = e.data.valeur; });
    var fiches = PT.saisies.reduire(evts).fiches, periodes = SIC.modules.lire('isocont.periodes', IC.saisies.reduire(evts), {}) || [], n = 0;
    function saisir(f, sj, q, type, d) { var x = { v: 1, id: 'dr' + (++n), at: new Date(c.t(-2) + n * 1000).toISOString(), by: 'demo-d', type: type, data: Object.assign({ patientId: f.id, sejour: sj.id, service: q.service, nom: 'Agent D (fictif)' }, d) }; evts.push(x); c.ajouter(Date.parse(x.at), type, x.data, 'demo-d'); }
    ['P01', 'P02', 'P03'].forEach(function (p) {
      var f = fiches[p], sj = f && f.sejours.filter(function (x) { return x.id === 'S' + p; })[0], o = { config: cfg, maintenant: c.now, ids: [p], periodes: periodes.filter(function (x) { return x.patientId === p; }) };
      var q = sj && R.sequences(f, sj, o)[0];
      if (!q || !q.au) return;
      var vus = {};
      R.completer(R.reduire(evts), f, sj, q, o).mesures.forEach(function (m) {
        if (vus[m.mesure]) return; vus[m.mesure] = 1;
        var d = {}; R.DETAIL_MESURE.forEach(function (k) { d[k.code] = '0'; }); d.violence = '1'; d.schizophrenie = '1'; d.connu = '1';
        saisir(f, sj, q, 'RECUEIL_MESURE', { mesure: m.mesure, typeMesure: m.nature === 'Contention' ? 'C' : '', detail: d });
      });
      // P01 relue ; P02 relue puis modifiée ; P03 à relire
      if (p !== 'P03') saisir(f, sj, q, 'RECUEIL_RELECTURE', { du: q.du, empreinte: p === 'P01' ? R.completer(R.reduire(evts), f, sj, q, o).empreinte : 'avant-correction' });
    });
  } });
})(typeof self !== 'undefined' ? self : this);
