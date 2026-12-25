// SPDX-License-Identifier: EUPL-1.2
// Analyse de la sauvegarde du DPI (0.159.0) : rien de ce qui identifie une personne ne doit sortir dans le rapport.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../app/js/analyse-dpi/masque.js');
const P = require('../app/js/analyse-dpi/pdf-lecture.js');
const A = require('../app/js/analyse-dpi/analyse.js');
const E = require('../app/js/analyse-dpi/exemples.js');
const enc = new TextEncoder();
const plat = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const doc = (chemin, contenu) => ({ chemin, taille: 10, date: 0, lire: async () => typeof contenu === 'string' ? enc.encode(contenu) : contenu });

test('masquage : lettres et chiffres masqués, vocabulaire du soin lisible', () => {
  const cas = {
    'DUPONT Jean 12/03/1980': 'A A 99/99/9999', 'NOM DE NAISSANCE': 'nom de naissance', 'Né(e) le :': 'né(e) le :', 'Date d’administration : 08 h 30': 'date d’administration : 99 h 99',
    'jean de la fontaine': 'A A A A', 'Dr LE': 'A A', 'Médecin LE': 'médecin A', 'Douleur D.': 'douleur A.', 'M. Page': 'A. A', 'page 1/3': 'page 9/9', "l'Haÿ d'Estaing": "A'A A'A", 'Крылов 李': 'A A',
    'dateNaissance': 'dateNaissance', 'dateDupont': 'dateA', 'ADT^A01': 'ADT^A01', 'ADT^DUPONT': 'A^A', '٣٤ ans': '99 ans', '4 J': '9 A', 'De\u0301sire\u0301e': 'A'
  };
  for (const [t, attendu] of Object.entries(cas)) assert.equal(M.masquer(t), attendu, t);
  assert.equal(M.masquer('MedicationRequest_id', 160, true), 'MedicationRequest_id');
  assert.ok(M.estMasque('dateDupont') && M.estMasque('Référent Martin') && !M.estMasque('Date de naissance'));
  assert.equal(M.accepte('SpO2 à 12 h'), 'SpO9 à 99 h', 'intitulé accepté : chiffres toujours masqués');
});

test('masquage : aucun nom, prénom ni mois courant dans la liste des mots lisibles', () => {
  const noms = ('martin bernard thomas petit robert richard durand dubois moreau laurent simon michel lefebvre leroy roux david bertrand morel fournier girard bonnet dupont lambert fontaine rousseau vincent muller lefevre faure andre mercier blanc guerin boyer garnier chevalier francois legrand gauthier garcia perrin robin clement morin nicolas henry roussel mathieu gautier masson marchand duval denis dumont marie lemaire noel meyer dufour meunier brun blanchard giraud joly riviere lucas brunet gaillard barbier arnaud martinez gerard roche renard schmitt roy leroux colin vidal caron picard roger fabre aubert lemoine renaud dumas lacroix olivier philippe bourgeois pierre benoit rey leclerc payet rolland leclercq guillaume lecomte lopez jean dupuy guillot hubert berger carpentier sanchez dupuis moulin louis deschamps huet vasseur perez boucher fleury royer klein jacquet adam paris poirier marty aubry guyot carre charles renault charpentier menard maillard baron bertin bailly herve schneider fernandez collet leger bouvier julien prevost millet perrot daniel cousin germain breton besson langlois remy le nguyen page pages long bon rose camille lea emma jade louise alice chloe lina mila manon jules leo hugo arthur nathan gabriel raphael paul victor crystal jasper constant legal legall sage major fort faible rouge vert matin marin mars avril mai juin juillet aout tran min an han ho li ma ba sy').split(' ');
  assert.deepEqual(noms.filter((n) => M.VOCABULAIRE[n]), []);
});

test('sauvegarde fictive : formats reconnus, aucun nom, produit ni numéro dans le rapport', async () => {
  const r = await A.analyser(E.fichiers()), t = A.rapport(r, new Set(), '0');
  assert.deepEqual([...new Set(r.familles.map((f) => f.type))].sort(), ['HL7 version 2', 'HTML', 'PDF', 'Tableau en texte', 'Texte', 'XML']);
  for (const n of E.NOMS) assert.ok(!plat(t).includes(n), n);
  for (const x of ['plan de soins', 'médicament', 'prescripteur', 'IPP', 'Date de naissance', 'ADT^A01', 'birthTime', '@extension', 'JasperReports', '99/99/9999']) assert.ok(t.includes(x), x);
  // Un intitulé coché devient lisible, à cet endroit seulement
  const l = A.aRelire(r), x = l.find((y) => y.t === 'Référent Quintefeuille'); assert.ok(x);
  const t2 = A.rapport(r, new Set([x.cle]), '0'); assert.equal(t2.split('Quintefeuille').length, 2);
  assert.ok(l.some((y) => y.t === 'Dr Quintefeuille'), 'texte répété proposé, masqué par défaut');
});

test('noms glissés partout (colonnes, balises, clés, dossiers, erreurs) : toujours masqués', async () => {
  const N = 'Zorglubine', c = [
    doc(N + '/' + N + '.' + N.slice(0, 6), N + ' : ' + N), doc('a.csv', N + ';b;c\n1;' + N + ';3\n'), doc('a.xml', '<' + N + ' ' + N + '="' + N + '"><!-- ' + N + ' --><![CDATA[' + N + ']]></' + N + '>'),
    doc('a.json', JSON.stringify({ [N]: { nom: N, liste: [{ [N]: N }] } })), doc('b.json', '{"' + N + '": '), doc('l.json', '{"nom":"' + N + '"}\n{"nom":"' + N + '"}'), doc('a.html', '<html><title>' + N + '</title><script>' + N + '</script><p title="' + N + '">' + N + '</p></html>'),
    doc('a.hl7', 'MSH|^~\\&|' + N + '|\r' + N + '|' + N + '|2'), doc('a.pdf', '%PDF-1.4\n' + N), doc('b.docx', 'PK\x03\x04' + N), doc('a.rtf', '{\\rtf1{\\fonttbl ' + N + '}{\\info{\\author ' + N + '}}Nom : ' + N + '\\par Pr\\\'e9nom\\par}'),
    { chemin: N, taille: 1, date: 0, lire: async () => { throw new Error(N); } }, { chemin: N + '2', taille: 1e9, date: 0, lire: async () => assert.fail('trop gros : jamais ouvert') },
    doc('n.pdf', await E.pdf([[40, 700, 10, 0, 'Nom : ' + N]]))
  ];
  const t = A.rapport(await A.analyser(c), new Set(), '0');
  assert.ok(!/zorg|glubine/i.test(t), t);
  assert.ok(/RTF/.test(t) && /prénom/.test(t) && /Lecture impossible/.test(t) && /Non lu/.test(t) && /une donnée par ligne/.test(t));
});

test('PDF : mise en page, polices composées, objets regroupés, document protégé', async () => {
  let p = await P.lire(await E.pdf([[40, 800, 14, 1, 'Plan de soins'], [40, 780, 10, 0, 'Né(e) le'], [300, 780, 10, 0, 'œuf']].map((x) => (x[4] = x[4].replace('œ', '\x9c'), x))));
  assert.equal(p.pages, 1); assert.deepEqual(p.lues[0].lignes.map((l) => l.seg.map((s) => s.t)), [['Plan de soins'], ['Né(e) le', 'œuf']]); assert.ok(p.lues[0].lignes[0].seg[0].gras);
  // Police composée avec table de correspondance, objets dans un flux compressé (PDF 1.5)
  const flux = async (o, d, s) => { const z = await E.degonfle(s); return [o + ' 0 obj\n<< ' + d + ' /Length ' + z.length + ' /Filter /FlateDecode >>\nstream\n', z, '\nendstream\nendobj\n']; };
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 595 842] >>', '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', '<< /Type /Font /Subtype /Type0 /BaseFont /X /DescendantFonts [<< /DW 500 /W [1 [600 600]] >>] /ToUnicode 6 0 R >>'];
  let table = '', corps = ''; [1, 2, 3, 5].forEach((n, i) => { table += n + ' ' + corps.length + ' '; corps += objs[i] + ' '; });
  const m = ['%PDF-1.5\n', ...await flux(4, '', 'BT /F1 12 Tf 40 700 Td [<0001> -20 <0002>] TJ ET'), ...await flux(6, '', '1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfchar <0001> <00C9> endbfchar 1 beginbfrange <0002> <0003> <0074> endbfrange'), ...await flux(7, '/Type /ObjStm /N 4 /First ' + table.length, table + corps), 'trailer << /Root 1 0 R >>'];
  p = await P.lire(Buffer.concat(m.map((x) => Buffer.from(x, 'latin1')))); assert.equal(p.lues[0].lignes[0].seg[0].t, 'Ét');
  p = await P.lire(Buffer.from('%PDF-1.6\n3 0 obj << /Type /Page >> endobj trailer << /Encrypt 9 0 R >>')); assert.ok(p.chiffre && p.pages === 1);
});

test('page autonome : aucune connexion possible, seulement ses propres fichiers', () => {
  const app = path.join(__dirname, '..', 'app'), html = fs.readFileSync(path.join(app, 'analyse-dpi.html'), 'utf8');
  assert.match(html, /default-src 'none'/); assert.match(html, /connect-src 'none'/); assert.match(html, /trusted-types 'none'/); assert.doesNotMatch(html, /https?:|unsafe|\sstyle=/);
  const js = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(js.filter((f) => /analyse-dpi/.test(f)).map((f) => path.basename(f)).sort(), fs.readdirSync(path.join(app, 'js/analyse-dpi')).sort());
  js.forEach((f) => assert.doesNotMatch(fs.readFileSync(path.join(app, f), 'utf8'), /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|innerHTML|localStorage\.setItem/, f));
});
