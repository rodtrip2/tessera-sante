// SPDX-License-Identifier: EUPL-1.2
/*
 * Analyse de la sauvegarde du DPI (0.159.0) : reconnaître les formats, relever la structure (intitulés, colonnes, balises,
 * emplacements), écrire le rapport. Lecture seule, dans le navigateur, sans réseau. Le format est reconnu d'après le contenu
 * du fichier, pas d'après son nom. Les textes bruts restent en mémoire le temps de la page ; `rapport` ne sort que ce que
 * masque.js laisse passer, et les intitulés acceptés un par un par la personne qui relit.
 */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique(require('./masque.js'), require('./pdf-lecture.js'), require('../xlsx.js'));
  else { root.SIC = root.SIC || {}; var A = root.SIC.analyseDpi = root.SIC.analyseDpi || {}; A.analyse = fabrique(A.masque, A.pdf, root.SIC.xlsx); }
})(typeof self !== 'undefined' ? self : this, function (M, P, X) {
  'use strict';
  var TAILLE_MAX = 60 * 1024 * 1024, NB_ARCHIVE = 2000, LIGNES_EXEMPLE = 140;

  // ---- Reconnaître
  var SIGNATURES = [['PDF', '%PDF-'], ['ZIP', 'PK\x03\x04'], ['ZIP', 'PK\x05\x06'], ['RTF', '{\\rtf'], ['Image JPEG', '\xff\xd8\xff'], ['Image PNG', '\x89PNG'], ['Image TIFF', 'II*\0'], ['Image TIFF', 'MM\0*'], ['Image GIF', 'GIF8'],
    ['Ancien document Office (.doc, .xls)', '\xd0\xcf\x11\xe0'], ['Base SQLite', 'SQLite format 3\0'], ['Base Access', '\0\x01\0\0Standard'], ['Archive 7z', '7z\xbc\xaf'], ['Archive RAR', 'Rar!'], ['Archive GZIP', '\x1f\x8b'], ['Archive CAB', 'MSCF'], ['Impression PostScript', '%!PS'], ['Impression PCL', '\x1bE'], ['Impression XPS / EMF', '\x01\0\0\0'], ['Programme Windows', 'MZ']];
  function debut(o, n) { return String.fromCharCode.apply(null, o.subarray(0, n)); }
  /** Texte d'un fichier et son codage, ou null si le contenu n'est pas du texte. */
  function texteDe(o) {
    var t, c, i, nuls = 0, n = Math.min(o.length, 4000);
    if (o[0] === 0xff && o[1] === 0xfe) return { t: new TextDecoder('utf-16le').decode(o), codage: 'UTF-16' };
    if (o[0] === 0xfe && o[1] === 0xff) return { t: new TextDecoder('utf-16be').decode(o), codage: 'UTF-16' };
    for (i = 0; i < n; i++) if (o[i] < 32 && [9, 10, 11, 12, 13, 28, 29, 30].indexOf(o[i]) < 0) nuls++;
    if (nuls > n / 200) return null;
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(o); c = o[0] === 0xef ? 'UTF-8 avec marque' : 'UTF-8 ou ASCII'; } catch (e) { t = new TextDecoder('windows-1252').decode(o); c = 'Windows-1252'; }
    return { t: t.replace(/^\ufeff/, ''), codage: c };
  }
  function separateur(t, ext) {
    var l = t.split(/\r\n|\r|\n/).filter(function (x) { return x.trim(); }).slice(0, 6), r = '';
    [';', '\t', '|', ','].forEach(function (s) { if (r || (s === ',' && ext !== 'csv')) return; var n = l.map(function (x) { return x.replace(/"[^"]*"/g, '').split(s).length; }); if (n[0] > 2 && n.filter(function (v) { return v === n[0]; }).length >= Math.max(1, l.length * 0.6)) r = s; });
    return r;
  }
  function extension(nom) { var m = /\.([^.\/\\]{1,8})$/.exec(nom); return m ? m[1].toLowerCase() : ''; }

  // ---- Balises (XML, HTML, bureautique) : lecture par morceaux, rien n'est interprété ni exécuté
  function entites(s) {
    var N = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', ugrave: 'ù', Eacute: 'É', Egrave: 'È', Agrave: 'À', deg: '°', laquo: '«', raquo: '»', rsquo: '’' };
    return s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, function (e, n) { if (n[0] === '#') { var c = n[1] === 'x' ? parseInt(n.slice(2), 16) : +n.slice(1); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ' '; } return N[n] || ' '; });
  }
  function balises(t, f) {
    var re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[!?][^>]*>|<(\/?)([^\s\/>]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g, m;
    while ((m = re.exec(t))) { if (m[1] !== undefined) f.texte(m[1]); else if (m[5] !== undefined) f.texte(entites(m[5])); else if (m[3]) { if (m[2]) f.fin(m[3]); else { f.debut(m[3], m[4] || ''); if (/\/\s*$/.test(m[4])) f.fin(m[3]); } } }
  }
  function attributs(s) { var r = [], re = /([^\s=\/]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g, m; while ((m = re.exec(s))) r.push([m[1], entites(m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : m[5])]); return r; }
  /** Document balisé → lignes de cellules. `ligne`, `cellule`, `saut`, `ignorer` : noms de balises sans préfixe. */
  function lignesBalisees(t, r) {
    var lignes = [], cur = [''], rangee = 0, muet = 0, tables = 0;
    function n(x) { return x.replace(/^.*:/, '').toLowerCase(); }
    function finir() { var s = cur.map(function (x) { return x.replace(/\s+/g, ' ').trim(); }); if (s.some(Boolean)) lignes.push({ seg: s.filter(Boolean).map(function (x) { return { t: x }; }), cellules: rangee ? s.length : 0 }); cur = ['']; }
    balises(t, {
      texte: function (x) { if (!muet && (!r.texte || r.dans)) cur[cur.length - 1] += x; },
      debut: function (b, at) { b = n(b); if (r.ignorer.test(b) && !/\/\s*$/.test(at)) muet++; else if (r.texte && r.texte.test(b)) r.dans = true; if (r.table.test(b)) tables++; if (r.ligne.test(b)) { if (!rangee) finir(); rangee++; cur = ['']; } else if (r.cellule.test(b)) { if (rangee && (cur.length > 1 || cur[0].trim() || cur.ouverte)) cur.push(''); cur.ouverte = 1; } else if (r.saut.test(b)) { if (rangee) cur[cur.length - 1] += ' '; else finir(); } else if (r.blanc && r.blanc.test(b)) cur[cur.length - 1] += ' '; },
      fin: function (b) { b = n(b); if (r.ignorer.test(b)) muet = Math.max(0, muet - 1); else if (r.texte && r.texte.test(b)) r.dans = false; if (r.ligne.test(b)) { finir(); rangee = Math.max(0, rangee - 1); } else if (r.saut.test(b)) { if (rangee) cur[cur.length - 1] += ' '; else finir(); } }
    });
    finir(); return { lignes: lignes, tables: tables };
  }
  var HTML = function () { return { ligne: /^tr$/, cellule: /^t[dh]$/, saut: /^(p|div|br|li|h\d|title|table|section|article|header|footer|dt|dd|pre|hr)$/, table: /^table$/, ignorer: /^(script|style)$/ }; };
  var WORD = function () { return { ligne: /^tr$/, cellule: /^tc$/, saut: /^(p|br)$/, blanc: /^tab$/, table: /^tbl$/, ignorer: /^(instrtext|deltext)$/, texte: /^t$/, dans: false }; };
  var ODT = function () { return { ligne: /^table-row$/, cellule: /^table-cell$/, saut: /^(p|h|line-break)$/, blanc: /^(s|tab)$/, table: /^table$/, ignorer: /^(automatic-styles|styles|scripts|font-face-decls|annotation)$/ }; };

  /** Texte d'un document RTF (mise en forme et images écartées). */
  function texteRtf(t) {
    var r = '', pile = [], muet = false, sauter = 0, re = /\\([a-z]{1,32})(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|([^\\{}\r\n]+)/gi, m, dec = new TextDecoder('windows-1252');
    while ((m = re.exec(t))) {
      if (m[5] === '{') pile.push(muet); else if (m[5] === '}') muet = pile.pop() || false;
      else if (m[4]) { if (m[4] === '*') muet = true; else if (!muet) r += m[4] === '~' ? ' ' : /[\\{}]/.test(m[4]) ? m[4] : ''; }
      else if (m[1]) { if (/^(fonttbl|colortbl|stylesheet|info|pict|object|listtable|generator)$/.test(m[1])) muet = true; else if (!muet) { if (/^(par|line|row|sect|page)$/.test(m[1])) r += '\n'; else if (/^(cell|tab)$/.test(m[1])) r += '\t'; else if (m[1] === 'u' && m[2]) { r += String.fromCharCode((+m[2] + 65536) % 65536); sauter = 1; } } }
      else if (m[3]) { if (sauter) sauter = 0; else if (!muet) r += dec.decode(new Uint8Array([parseInt(m[3], 16)])); }
      else if (!muet) { r += sauter ? m[6].slice(1) : m[6]; sauter = 0; }
    }
    return r;
  }
  function lignesTexte(t) { return t.split(/\r\n|\r|\n|\f/).map(function (l) { return { seg: l.split(/\t+| {3,}/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return { t: x }; }) }; }).filter(function (l) { return l.seg.length; }); }

  // ---- Un document → { type, notes, lignes | tables | arbre }
  function table(nom, lignes) {
    var largeur = lignes.reduce(function (a, l) { return Math.max(a, l.length); }, 0), i, e = 0;
    // En-tête : première ligne remplie sur au moins deux colonnes et la moitié de la largeur ; les lignes au-dessus sont un titre
    for (i = 0; i < Math.min(lignes.length, 15); i++) if (lignes[i].filter(function (x) { return String(x == null ? '' : x).trim(); }).length >= Math.max(2, largeur / 2)) { e = i; break; }
    var entete = [], c; for (c = 0; c < Math.min(largeur, 200); c++) entete.push(String((lignes[e] || [])[c] == null ? '' : lignes[e][c]).trim());
    return { nom: nom, avant: e, entete: entete, n: Math.max(0, lignes.length - e - 1), valeurs: entete.map(function (_, k) { var f = new Map(), vides = 0; lignes.slice(e + 1, e + 3001).forEach(function (l) { var v = l[k]; if (v == null || String(v).trim() === '') vides++; else compter(f, M.masquer(typeof v === 'number' ? String(v).replace('.', ',') : v, 40)); }); return { formes: f, vides: vides, vues: Math.min(lignes.length - e - 1, 3000) }; }) };
  }
  function compter(m, k, n) { m.set(k, (m.get(k) || 0) + (n || 1)); }
  function noter(arbre, chemin, v) { var k = chemin.join('\u0001'), x = arbre.get(k); if (!x) arbre.set(k, x = { chemin: chemin, n: 0, formes: new Map() }); x.n++; if (v !== undefined && String(v).trim() !== '') compter(x.formes, M.masquer(v, 40)); }
  function arbreXml(t) {
    var a = new Map(), pile = [], textes = [];
    balises(t, {
      texte: function (x) { if (textes.length) textes[textes.length - 1] += x; },
      debut: function (b, at) { pile.push(b); textes.push(''); if (pile.length < 40 && a.size < 5000) { noter(a, pile.slice()); attributs(at).forEach(function (x) { noter(a, pile.concat('@' + x[0]), x[1]); }); } },
      fin: function () { var x = textes.pop(); if (x && x.trim() && pile.length < 40) { var e = a.get(pile.join('\u0001')); if (e) compter(e.formes, M.masquer(x, 40)); } pile.pop(); }
    });
    return a;
  }
  function arbreJson(v, chemin, a) {
    if (a.size > 5000 || chemin.length > 40) return a;
    if (Array.isArray(v)) { v.slice(0, 500).forEach(function (x) { arbreJson(x, chemin.length ? chemin.slice(0, -1).concat(chemin[chemin.length - 1].replace(/(\[\])?$/, '[]')) : ['[]'], a); }); return a; }
    if (chemin.length) noter(a, chemin, v !== null && typeof v === 'object' ? undefined : v === null ? 'null' : v);
    if (v && typeof v === 'object') Object.keys(v).slice(0, 300).forEach(function (k) { arbreJson(v[k], chemin.concat(k), a); });
    return a;
  }
  function arbreHl7(t) {
    var a = new Map(); t.split(/\r\n|\r|\n/).forEach(function (l) { var f = l.split('|'), s = f[0].trim(); if (!s || f.length < 2) return; noter(a, [s]); f.slice(1).forEach(function (v, i) { if (v) noter(a, [s, '#' + (s === 'MSH' ? i + 2 : i + 1)], v); }); });
    return a;
  }

  /** Lit un document. `o` : octets ; `nom` : son nom. Les erreurs ne reprennent jamais le texte du document. */
  async function lireDocument(o, nom) {
    var s = SIGNATURES.find(function (x) { return debut(o, x[1].length) === x[1]; }), ext = extension(nom);
    if (!o.length) return { type: 'Fichier vide', notes: [] };
    if (s && s[0] === 'PDF') {
      var p = await P.lire(o); if (p.chiffre) return { type: 'PDF', notes: ['protégé (contenu chiffré) : non lu'], pages: p.pages };
      var texte = p.lues.some(function (x) { return x.lignes.length; }), images = p.lues.reduce(function (a, x) { return a + x.images; }, 0), notes = ['PDF ' + p.version];
      if (!texte) notes.push(images ? 'document numérisé (image), sans texte lisible' : 'aucun texte lisible');
      if (p.lues.some(function (x) { return x.illisible > 0.2; })) notes.push('une partie des lettres n’a pas de correspondance : texte incomplet');
      var g = p.lues[0]; if (g) notes.push('page de ' + Math.round(g.largeur / 72 * 25.4) + ' × ' + Math.round(g.hauteur / 72 * 25.4) + ' mm');
      if (p.lues.some(function (x) { return x.traits > 10; })) notes.push('tableaux tracés (cadres ou filets)'); if (images && texte) notes.push('contient des images'); if (p.champs.length) notes.push('formulaire à remplir');
      return { type: 'PDF', notes: notes, pages: p.pages, logiciels: [p.producteur, p.createur].filter(Boolean), champs: p.champs, lignes: [].concat.apply([], p.lues.map(function (x, i) { return x.lignes.map(function (l) { return { page: i + 1, y: Math.round(l.y / 72 * 25.4), seg: l.seg.map(function (q) { return { x: Math.round(q.x / 72 * 25.4), t: q.t, gras: q.gras, corps: Math.round(q.corps) }; }) }; }); })) };
    }
    if (s && s[0] === 'ZIP') {
      var z = X.lireZip(o), dec = new TextDecoder(), r;
      if (z['word/document.xml']) { r = lignesBalisees(dec.decode(await z['word/document.xml']()), WORD()); return { type: 'Word (.docx)', notes: r.tables ? ['tableaux'] : [], lignes: r.lignes }; }
      if (z['xl/workbook.xml']) { var c = await X.lire(o); return { type: 'Excel (.xlsx)', notes: [], tables: Object.keys(c.feuilles).map(function (n) { return table(n, Array.from(c.feuilles[n], function (l) { return Array.from(l || []); })); }) }; }
      if (z['content.xml']) { r = lignesBalisees(dec.decode(await z['content.xml']()), ODT()); return { type: 'LibreOffice (.odt, .ods)', notes: r.tables ? ['tableaux'] : [], lignes: r.lignes }; }
      return { type: 'Archive ZIP', notes: [], archive: z };
    }
    if (s && s[0] === 'RTF') return { type: 'RTF', notes: [], lignes: lignesTexte(texteRtf(debutTexte(o))) };
    var t = s && !/PCL|PostScript/.test(s[0]) && !texteDe(o) ? null : s && s[1].length > 2 && !/PCL|PostScript/.test(s[0]) ? null : texteDe(o);
    if (s && (!t || /PCL|PostScript/.test(s[0]))) return { type: s[0], notes: ['reconnu, contenu non lu'] };
    if (!t) return { type: 'Format inconnu', notes: ['ni texte ni format connu (peut être chiffré ou compressé)'] };
    var x = t.t, tete = x.slice(0, 2000).trimStart(), base = ['codage ' + t.codage];
    if (/^\x0b?(MSH|FHS|BHS)\|/.test(tete)) return { type: 'HL7 version 2', notes: base, arbre: arbreHl7(x.replace(/[\x0b\x1c]/g, '')) };
    if (/^[\[{]/.test(tete)) {
      try { return { type: 'JSON', notes: base, arbre: arbreJson(JSON.parse(x), [], new Map()) }; } catch (e) { /* une donnée par ligne ? */ }
      try { var a = new Map(), l = x.split(/\r?\n/).filter(function (y) { return y.trim(); }); l.slice(0, 2000).forEach(function (y) { arbreJson(JSON.parse(y), [], a); }); return { type: 'JSON (une donnée par ligne)', notes: base, arbre: a }; } catch (e) { /* texte simple */ }
    }
    if (/^(<!doctype html|<html|<\?xml[\s\S]{0,300}<html)/i.test(tete) || (/^html?$/.test(ext) && tete[0] === '<')) { var h = lignesBalisees(x, HTML()); return { type: 'HTML', notes: base.concat(h.tables ? ['tableaux'] : [], /<script/i.test(x) ? ['contient des scripts (non exécutés)'] : []), lignes: h.lignes }; }
    if (/^<(\?xml|[A-Za-z][\w:.-]*[\s\/>])/.test(tete)) return { type: 'XML', notes: base, arbre: arbreXml(x) };
    var sep = separateur(x, ext);
    if (sep) { var lg = sep === '|' ? x.split(/\r\n|\r|\n/).filter(function (y) { return y.trim(); }).map(function (y) { return y.split('|'); }) : X.lireCSV(x); return { type: 'Tableau en texte', notes: base.concat('séparateur ' + { ';': 'point-virgule', '\t': 'tabulation', '|': 'barre verticale', ',': 'virgule' }[sep]), tables: [table('', lg)] }; }
    return { type: 'Texte', notes: base, lignes: lignesTexte(x) };
  }
  function debutTexte(o) { var r = '', i; for (i = 0; i < o.length; i += 32768) r += String.fromCharCode.apply(null, o.subarray(i, i + 32768)); return r; }

  // ---- Intitulés d'un texte : ce qui précède « : », et les textes entiers (comparés d'un document à l'autre)
  /** Texte → morceaux { t, e } ; e : intitulé suivi de « : ». Rien n'est perdu : les morceaux bout à bout redonnent le texte. */
  function morceaux(t) {
    var i = t.search(/\s*:(?!\d|\/\/)/); if (i < 1 || i > 80) return [{ t: t, e: false }];
    return [{ t: t.slice(0, i), e: true }, { t: t.slice(i), e: false }];
  }

  // ---- Ensemble du dossier
  /**
   * Analyse des fichiers : [{ chemin, taille, date, lire: async () => Uint8Array }]. Options : `max` documents lus par sorte
   * (200), `avancer(fait, total)`, `arret()`. Rend le relevé, gardé en mémoire ; `rapport` en tire le texte.
   */
  async function analyser(fichiers, options) {
    var o = options || {}, max = o.max || 200, sortes = new Map(), releve = { n: fichiers.length, taille: 0, profondeur: new Map(), moments: new Map(), familles: [], arrete: false };
    fichiers.forEach(function (f) {
      releve.taille += f.taille || 0; compter(releve.profondeur, f.chemin.split('/').length - 1); if (f.date) compter(releve.moments, Math.floor(f.date / 36e5) * 36e5);
      var k = extension(f.chemin) + '|' + M.motsConnus(f.chemin.replace(/\.[^.\/]*$/, '')).sort().join(' '); if (!sortes.has(k)) sortes.set(k, []); sortes.get(k).push(f);
    });
    var choisis = []; sortes.forEach(function (l, k) { var pas = Math.max(1, l.length / max), i; for (i = 0; i < l.length; i += pas) { choisis.push({ f: l[Math.floor(i)], k: k }); } });
    var familles = new Map(), fait = 0;
    function famille(type, k) { var c = type + '|' + k, x = familles.get(c); if (!x) familles.set(c, x = { type: type, mots: k.split('|')[1], n: 0, lus: 0, noms: new Map(), tailles: [], notes: new Map(), logiciels: new Map(), pages: [], textes: new Map(), champs: new Map(), tables: new Map(), arbre: new Map(), exemple: null, erreurs: 0, tropGros: 0 }); return x; }
    async function un(f, k, dansArchive) {
      var d, fa;
      if (f.taille > TAILLE_MAX) { fa = famille('Non lu', k); fa.tropGros++; fa.tailles.push(f.taille); return; }
      try { d = await lireDocument(await f.lire(), f.chemin); } catch (e) { fa = famille('Lecture impossible', k); fa.erreurs++; fa.tailles.push(f.taille); compter(fa.noms, formeNom(f.chemin)); return; }
      fa = famille(d.type, k); fa.lus++; fa.tailles.push(f.taille); compter(fa.noms, formeNom(f.chemin)); d.notes.forEach(function (n) { compter(fa.notes, n); });
      if (d.pages) fa.pages.push(d.pages); (d.logiciels || []).forEach(function (l) { compter(fa.logiciels, M.masquer(l, 80)); }); (d.champs || []).forEach(function (c) { intitule(fa.champs, c, fa.lus); });
      if (d.lignes) {
        var cles = new Set(); d.lignes.forEach(function (l) { l.seg.forEach(function (s) { var m = morceaux(s.t); intitule(fa.textes, m[0].t, fa.lus, m[0].e); cles.add(M.cle(m[0].t)); }); });
        if (!fa.exemple || cles.size > fa.exemple.sortes) fa.exemple = { sortes: cles.size, lignes: d.lignes.slice(0, 600), total: d.lignes.length };
      }
      (d.tables || []).forEach(function (t) { var c = t.entete.map(M.cle).join('\u0001'), x = fa.tables.get(c); if (!x) fa.tables.set(c, Object.assign(t, { docs: 1, noms: [t.nom] })); else { x.docs++; x.n += t.n; if (x.noms.indexOf(t.nom) < 0) x.noms.push(t.nom); x.valeurs.forEach(function (v, i) { v.vides += t.valeurs[i].vides; v.vues += t.valeurs[i].vues; t.valeurs[i].formes.forEach(function (n, f2) { compter(v.formes, f2, n); }); }); } });
      if (d.arbre) d.arbre.forEach(function (v, c) { var x = fa.arbre.get(c); if (!x) { if (fa.arbre.size < 8000) fa.arbre.set(c, Object.assign(v, { docs: 1 })); } else { x.docs++; x.n += v.n; v.formes.forEach(function (n, f2) { compter(x.formes, f2, n); }); } });
      if (d.archive && !dansArchive) {
        var noms = Object.keys(d.archive).filter(function (n) { return !/\/$/.test(n); }); compter(fa.notes, 'documents rangés dans l’archive, analysés à part');
        for (var i = 0; i < Math.min(noms.length, NB_ARCHIVE) && !(o.arret && o.arret()); i++) await un({ chemin: noms[i], taille: 0, lire: d.archive[noms[i]] }, extension(noms[i]) + '|' + M.motsConnus(noms[i].replace(/\.[^.\/]*$/, '')).sort().join(' '), true);
      }
    }
    for (var q = 0; q < choisis.length; q++) { if (o.arret && o.arret()) { releve.arrete = true; break; } await un(choisis[q].f, choisis[q].k); fait++; if (o.avancer) await o.avancer(fait, choisis.length); }
    releve.lus = fait; releve.familles = Array.from(familles.values()).sort(function (a, b) { return b.lus - a.lus; }); return releve;
  }
  function formeNom(chemin) { var i = chemin.lastIndexOf('.'), e = extension(chemin); return M.masquer(e ? chemin.slice(0, i) : chemin, 120) + (e ? '.' + extensionSure(e) : ''); }
  function extensionSure(e) { return /^(pdf|xml|html?|txt|csv|json|rtf|docx?|xlsx?|od[ts]|zip|hl7|dat|log|bak|db|sqlite|mdb|accdb|tiff?|jpe?g|png|gif|7z|rar|gz|cab|ps|prn|pcl|xps|emf|ini|cfg|lnk|exe|js|css|p7m|enc|tdpi)$/.test(e) ? e : M.masquer(e); }
  function intitule(m, t, doc, e) { var k = M.cle(t); if (!k) return; var x = m.get(k); if (!x) { if (m.size >= 50000) return; m.set(k, x = { t: t, n: 0, docs: 0, dernier: -1, e: false }); } x.n++; if (e) x.e = true; if (x.dernier !== doc) { x.docs++; x.dernier = doc; } }

  /** Intitulés masqués proposés à la relecture : [{ cle, t, docs, ou }], les plus répandus d'abord. */
  function aRelire(releve) {
    var r = new Map();
    function proposer(t, docs, ou) { var k = M.cle(t); if (!k || t.length > 80 || !M.estMasque(t)) return; var x = r.get(k); if (!x) r.set(k, { cle: k, t: t, docs: docs, ou: ou }); else x.docs = Math.max(x.docs, docs); }
    releve.familles.forEach(function (f) {
      f.tables.forEach(function (t) { t.entete.forEach(function (e) { proposer(e, t.docs, 'colonne'); }); t.noms.forEach(function (n) { proposer(n, t.docs, 'feuille'); }); });
      f.arbre.forEach(function (a) { proposer(a.chemin[a.chemin.length - 1].replace(/^@|\[\]$/g, ''), a.docs, 'balise'); });
      f.champs.forEach(function (c) { proposer(c.t, c.docs, 'champ de formulaire'); });
      f.textes.forEach(function (t) { if (t.docs >= 2 || t.n >= 3 || t.e) proposer(t.t, t.docs, t.e ? 'intitulé' : 'texte répété'); });
    });
    return Array.from(r.values()).sort(function (a, b) { return b.docs - a.docs || a.t.localeCompare(b.t); });
  }

  // ---- Rapport
  function pluriel(n, s, p) { return n.toLocaleString('fr-FR') + ' ' + (n > 1 ? p || s + 's' : s); }
  function poids(n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko'; }
  function plusFrequents(m, n) { return Array.from(m).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, n); }
  /** Texte du rapport. `acceptes` : clés (aRelire) des intitulés que la personne qui relit laisse lisibles. */
  function rapport(releve, acceptes, version) {
    var L = [], ok = acceptes || new Set();
    function dire(t) { L.push(t || ''); }
    function voir(t) { return ok.has(M.cle(t)) ? M.accepte(t) : M.masquer(t); }
    function nom(t) { return ok.has(M.cle(t)) ? M.accepte(t) : M.masquer(t, 160, true); }   // colonne, balise ou champ : majuscules gardées
    function segment(t) { var m = morceaux(t); return (voir(m[0].t) + (m[1] ? ' ' + M.masquer(m[1].t) : '')).slice(0, 200); }
    function marche(e) { var a = e[0] === '@', l = /\[\]$/.test(e), n = e.replace(/^@|\[\]$/g, ''); return (a ? '@' : '') + (/^#\d+$/.test(n) ? n : nom(n)) + (l ? '[]' : ''); }
    dire('Analyse de la sauvegarde du DPI : structure seulement' + (version ? ' (Tessera ' + version + ')' : ''));
    dire('Lettres masquées : A ; chiffres masqués : 9. ' + pluriel(ok.size, 'intitulé laissé lisible', 'intitulés laissés lisibles') + ' par la personne qui a relu.'); dire();
    dire('DOSSIER'); dire('  ' + pluriel(releve.n, 'fichier') + (releve.taille ? ', ' + poids(releve.taille) : '') + ' ; ' + pluriel(releve.lus || 0, 'fichier lu', 'fichiers lus') + (releve.arrete ? ' (analyse arrêtée avant la fin)' : ''));
    dire('  Rangement : ' + plusFrequents(releve.profondeur, 8).map(function (x) { return pluriel(x[1], 'fichier') + (x[0] ? ' à ' + pluriel(x[0], 'niveau de sous-dossier', 'niveaux de sous-dossiers') : ' à la racine'); }).join(' ; '));
    if (releve.moments.size) { dire('  Écriture des fichiers (les 12 heures les plus récentes) :'); Array.from(releve.moments).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 12).forEach(function (m) { dire('    ' + new Date(m[0]).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit' }) + ' : ' + pluriel(m[1], 'fichier')); }); }
    releve.familles.forEach(function (f, i) {
      dire(); dire('SORTE ' + (i + 1) + ' : ' + f.type + (f.mots ? ' (' + f.mots + ')' : ''));
      var t = f.tailles.slice().sort(function (a, b) { return a - b; });
      dire('  ' + pluriel(t.length, 'document') + (t[t.length - 1] ? ', de ' + poids(t[0]) + ' à ' + poids(t[t.length - 1]) : '') + (f.pages.length ? ' ; ' + (Math.min.apply(null, f.pages) < Math.max.apply(null, f.pages) ? Math.min.apply(null, f.pages) + ' à ' : '') + pluriel(Math.max.apply(null, f.pages), 'page') : ''));
      if (f.erreurs) dire('  Fichiers abîmés, protégés ou d’un format non pris en charge.'); if (f.tropGros) dire('  Fichiers de plus de ' + poids(TAILLE_MAX) + ', laissés de côté.');
      plusFrequents(f.notes, 10).forEach(function (n) { dire('  - ' + n[0] + (n[1] < f.lus ? ' (' + n[1] + ' sur ' + f.lus + ')' : '')); });
      plusFrequents(f.logiciels, 6).forEach(function (n) { dire('  - produit par : ' + n[0]); });
      dire('  Forme des noms :'); plusFrequents(f.noms, 10).forEach(function (n) { dire('    ' + n[0] + ' (' + n[1] + ')'); }); if (f.noms.size > 10) dire('    … et ' + (f.noms.size - 10) + ' autres formes');
      if (f.champs.size) { dire('  Champs du formulaire :'); Array.from(f.champs.values()).slice(0, 200).forEach(function (c) { dire('    ' + nom(c.t)); }); }
      Array.from(f.tables.values()).slice(0, 15).forEach(function (x) {
        dire('  Tableau' + (x.noms.join('') ? ' (feuille : ' + x.noms.slice(0, 5).map(nom).join(', ') + ')' : '') + ' : ' + pluriel(x.n, 'ligne') + ', ' + pluriel(x.docs, 'document') + (x.avant ? ', ' + pluriel(x.avant, 'ligne') + ' au-dessus des colonnes' : ''));
        x.entete.forEach(function (e, k) { var v = x.valeurs[k]; dire('    ' + (k + 1) + '. ' + (e ? nom(e) : '(sans titre)') + ' | ' + (v.vues ? 'rempli à ' + Math.round((1 - v.vides / v.vues) * 100) + ' % | ' : '') + plusFrequents(v.formes, 4).map(function (y) { return y[0] + ' (' + y[1] + ')'; }).join(' ; ')); });
      });
      if (f.tables.size > 15) dire('  … et ' + (f.tables.size - 15) + ' autres tableaux');
      if (f.arbre.size) {
        // Après masquage, des chemins différents peuvent se confondre : regroupés
        var g = new Map(); f.arbre.forEach(function (a) { var c = a.chemin.map(marche), k = c.join(' > '), x = g.get(k); if (!x) g.set(k, x = { c: c, n: 0, formes: new Map() }); x.n += a.n; a.formes.forEach(function (n, y) { compter(x.formes, y, n); }); });
        dire('  Balises, champs ou segments :'); Array.from(g.values()).slice(0, 700).forEach(function (x) { dire('    ' + '  '.repeat(Math.min(x.c.length - 1, 15)) + x.c[x.c.length - 1] + ' (' + x.n + ')' + (x.formes.size ? ' = ' + plusFrequents(x.formes, 3).map(function (y) { return y[0]; }).join(' ; ') : '')); }); if (g.size > 700) dire('    … et ' + (g.size - 700) + ' autres');
      }
      if (f.exemple) {
        var vus = Array.from(f.textes.values()).filter(function (x) { return (x.e || x.docs > 1) && /\p{L}/u.test(x.t) && (ok.has(M.cle(x.t)) || !M.estMasque(x.t)); }).sort(function (a, b) { return b.docs - a.docs; }).slice(0, 150);
        if (vus.length) { dire('  Intitulés relevés (documents où ils figurent, sur ' + f.lus + ') :'); vus.forEach(function (x) { dire('    ' + voir(x.t) + ' (' + x.docs + ')'); }); }
        dire('  Mise en page d’un document, masquée' + (f.type === 'PDF' ? ' ([distance du haut] distance de la gauche, en mm ; * : gras)' : '') + ' :');
        var avant = '', rep = 0, page = 0, ecrites = 0, reste = 0;
        function vider() { if (rep) dire('      (même forme, ' + rep + ' fois de plus)'); rep = 0; }
        f.exemple.lignes.forEach(function (l) {
          if (l.page && l.page !== page) { vider(); if (ecrites < LIGNES_EXEMPLE) dire('    page ' + l.page); page = l.page; avant = ''; }
          var forme = l.seg.map(function (s) { return (s.x !== undefined ? s.x + (s.gras ? '* ' : ' ') : '') + segment(s.t); }).join('  |  ');
          if (forme === avant) { rep++; return; } vider(); avant = forme; if (ecrites >= LIGNES_EXEMPLE) { reste++; return; } ecrites++; dire('    ' + (l.y !== undefined ? '[' + l.y + '] ' : '') + forme);
        });
        vider(); if (reste || f.exemple.total > f.exemple.lignes.length) dire('    … suite non reprise');
      }
    });
    return L.join('\n') + '\n';
  }
  return { analyser: analyser, aRelire: aRelire, rapport: rapport, lireDocument: lireDocument };
});
