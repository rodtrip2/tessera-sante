// SPDX-License-Identifier: EUPL-1.2
/*
 * Sauvegarde fictive (0.159.0) : quelques patients inventés, un document par format courant, pour essayer l'analyse avant de
 * l'utiliser sur une vraie sauvegarde. Rien ici ne reprend la forme réelle de la sauvegarde d'un DPI. Sert aussi aux tests :
 * `NOMS` liste les mots qui ne doivent jamais apparaître dans le rapport.
 */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else { root.SIC = root.SIC || {}; (root.SIC.analyseDpi = root.SIC.analyseDpi || {}).exemples = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PATIENTS = [
    { nom: 'DUBREUIL-FICTIF', prenom: 'Anselme', ne: '14/03/1958', ipp: '900412377', ch: '12', trait: [['LOXAPINE FICTIVE 25 mg', '1 cp', 'Matin, soir'], ['PARACÉTAMOL FICTIF 1 g', '1 cp', 'Si besoin']], note: 'Agité cette nuit, vu avec le Dr Quintefeuille.' },
    { nom: 'VANDERMEULEN', prenom: 'Océane', ne: '02/11/1991', ipp: '900558120', ch: '7', trait: [['SERTRALINE FICTIVE 50 mg', '1 gél', 'Matin']], note: 'A téléphoné à sa sœur Bérengère.' },
    { nom: "N'GUESSAN", prenom: 'Zoé Églantine', ne: '30/06/1974', ipp: '900731094', ch: '21', trait: [['VALPROATE FICTIF 500 mg', '2 cp', 'Midi, soir']], note: 'Permission le 12, retour prévu à 18:30.' }
  ];
  var NOMS = ['dubreuil', 'fictif', 'fictive', 'anselme', 'vandermeulen', 'oceane', 'guessan', 'zoe', 'eglantine', 'quintefeuille', 'berengere', 'loxapine', 'paracetamol', 'sertraline', 'valproate', '900412377', '900558120', '900731094', '1958', '1991', '1974'];
  var enc = new TextEncoder();
  async function degonfle(s, sens) { return new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream(sens || 'deflate'))).arrayBuffer()); }
  function latin(s) { return Uint8Array.from(s, function (c) { return c.charCodeAt(0) & 255; }); }
  function joindre(l) { var n = 0, r; l.forEach(function (x) { n += x.length; }); r = new Uint8Array(n); n = 0; l.forEach(function (x) { r.set(x, n); n += x.length; }); return r; }
  /** PDF d'une page : textes [x, y, corps, gras, texte], contenu compressé. */
  async function pdf(textes) {
    function ch(s) { return '(' + s.replace(/[\\()]/g, '\\$&') + ')'; }
    var flux = await degonfle(latin('40 60 515 700 re S\n' + textes.map(function (t) { return 'BT /F' + (t[3] ? 2 : 1) + ' ' + t[2] + ' Tf 1 0 0 1 ' + t[0] + ' ' + t[1] + ' Tm ' + ch(t[4]) + ' Tj ET'; }).join('\n')));
    var o = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>', null,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', '<< /Producer (JasperReports) /Author (Quintefeuille) >>'];
    var m = [latin('%PDF-1.4\n')], pos = [], n = 9;
    o.forEach(function (t, i) { pos.push(n); var p = t === null ? [latin((i + 1) + ' 0 obj\n<< /Length ' + flux.length + ' /Filter /FlateDecode >>\nstream\n'), flux, latin('\nendstream\nendobj\n')] : [latin((i + 1) + ' 0 obj\n' + t + '\nendobj\n')]; p.forEach(function (x) { m.push(x); n += x.length; }); });
    m.push(latin('xref\n0 8\n0000000000 65535 f \n' + pos.map(function (p) { return String(p).padStart(10, '0') + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n' + n + '\n%%EOF\n'));
    return joindre(m);
  }
  function planPdf(p) {
    var t = [[40, 800, 14, 1, 'Plan de soins'], [400, 800, 9, 0, 'Édité le 24/12/2026 à 06:00'], [40, 775, 10, 0, 'Nom : ' + p.nom + '  Prénom : ' + p.prenom], [330, 775, 10, 0, 'Né(e) le : ' + p.ne], [40, 760, 10, 0, 'IPP : ' + p.ipp], [330, 760, 10, 0, 'Chambre : ' + p.ch],
      [40, 730, 10, 1, 'Médicament'], [260, 730, 10, 1, 'Dose'], [340, 730, 10, 1, 'Moments de prise'], [470, 730, 10, 1, 'Prescripteur']], y = 712;
    p.trait.forEach(function (m) { t.push([40, y, 10, 0, m[0]], [260, y, 10, 0, m[1]], [340, y, 10, 0, m[2]], [470, y, 10, 0, 'Dr Quintefeuille']); y -= 16; });
    t.push([40, y - 20, 10, 1, 'Transmissions'], [40, y - 36, 10, 0, p.note], [280, 40, 8, 0, 'page 1/1']);
    return pdf(t);
  }
  /** Fichiers de la sauvegarde fictive, sous la forme attendue par `analyser`. */
  function fichiers() {
    var date = new Date(2026, 11, 24, 6, 5).getTime(), l = [];
    function ajouter(chemin, faire) { var o = null; l.push({ chemin: chemin, taille: 0, date: date, lire: async function () { if (!o) { o = await faire(); if (typeof o === 'string') o = enc.encode(o); } return o; } }); }
    PATIENTS.forEach(function (p) {
      var base = 'Unité ' + (p.ch > 9 ? 1 : 2) + '/' + p.nom + ' ' + p.prenom + '/';
      ajouter(base + 'plan_soins_' + p.nom + '_' + p.ipp + '.pdf', function () { return planPdf(p); });
      ajouter(base + 'transmissions_' + p.ipp + '.html', function () { return '<!doctype html><html><head><title>Transmissions ' + p.nom + '</title><style>p{color:red}</style></head><body><h1>Transmissions</h1><p>Patient&nbsp;: ' + p.nom + ' ' + p.prenom + '</p><table><tr><th>Date</th><th>Cible</th><th>Donnée</th></tr><tr><td>23/12/2026 21:10</td><td>Sommeil</td><td>' + p.note + '</td></tr></table></body></html>'; });
      ajouter('echange/' + p.ipp + '.xml', function () { return '<?xml version="1.0" encoding="UTF-8"?><ClinicalDocument xmlns="urn:hl7-org:v3"><recordTarget><patientRole><id extension="' + p.ipp + '"/><patient><name><given>' + p.prenom + '</given><family>' + p.nom + '</family></name><birthTime value="' + p.ne.split('/').reverse().join('') + '"/></patient></patientRole></recordTarget></ClinicalDocument>'; });
    });
    ajouter('liste_patients.csv', function () { return 'IPP;Nom;Prénom;Date de naissance;Chambre;Référent Quintefeuille\r\n' + PATIENTS.map(function (p) { return [p.ipp, p.nom, p.prenom, p.ne, p.ch, 'Oui'].join(';'); }).join('\r\n') + '\r\n'; });
    ajouter('mouvements.hl7', function () { return PATIENTS.map(function (p) { return 'MSH|^~\\&|DPI|UF1|||20261224060000||ADT^A01|' + p.ipp + '|P|2.5\rPID|1||' + p.ipp + '||' + p.nom + '^' + p.prenom + '||' + p.ne.split('/').reverse().join('') + '|F\rPV1|1|I|UF1^' + p.ch; }).join('\r'); });
    ajouter('LISEZMOI.txt', function () { return 'Sauvegarde du 24/12/2026 (fictif)\r\nProcédure dégradée : appeler Mme Bérengère Quintefeuille au 02 99 99 99 99\r\n'; });
    return l;
  }
  return { fichiers: fichiers, NOMS: NOMS, pdf: pdf, degonfle: degonfle };
});
