// SPDX-License-Identifier: EUPL-1.2
/*
 * Lecteur PDF minimal, sans bibliothèque (0.159.0) : objets, flux compressés, polices et position des textes, pour connaître
 * la mise en page des documents de la sauvegarde du DPI. Il n'affiche rien et n'exécute rien (scripts, formulaires et pièces
 * jointes sont ignorés). Un document protégé par mot de passe ou numérisé (image) est signalé, pas lu.
 * Les objets sont relevés en parcourant le fichier, sans se fier à sa table : un document abîmé reste souvent lisible.
 */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else { root.SIC = root.SIC || {}; (root.SIC.analyseDpi = root.SIC.analyseDpi || {}).pdf = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PLAFOND = 64 * 1024 * 1024, PROFONDEUR = 60;
  function latin(o) { var r = [], i; for (i = 0; i < o.length; i += 32768) r.push(String.fromCharCode.apply(null, o.subarray(i, i + 32768))); return r.join(''); }
  function octets(s) { var r = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) r[i] = s.charCodeAt(i); return r; }

  // ---- Objets : nombre, booléen, null, { nom }, { s: chaîne }, { ref }, tableau, { d: dictionnaire }, { op: opérateur }
  function Lecteur(t, p) { this.t = t; this.p = p || 0; }
  var BLANC = /[\0\t\n\f\r ]/, FIN = /[\0\t\n\f\r ()<>\[\]{}\/%]/;
  Lecteur.prototype.passer = function () {
    for (;;) {
      var c = this.t[this.p];
      if (c === '%') { while (this.p < this.t.length && !/[\r\n]/.test(this.t[this.p])) this.p++; } else if (c !== undefined && BLANC.test(c)) this.p++; else return;
    }
  };
  Lecteur.prototype.mot = function () { var d = this.p; while (this.p < this.t.length && !FIN.test(this.t[this.p])) this.p++; return this.t.slice(d, this.p); };
  Lecteur.prototype.lire = function (niveau) {
    niveau = niveau || 0; if (niveau > PROFONDEUR) throw new Error('PDF trop imbriqué');
    this.passer(); var t = this.t, c = t[this.p], r, v;
    if (c === undefined) return undefined;
    if (c === '/') { this.p++; return { nom: this.mot().replace(/#([0-9a-fA-F]{2})/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); }) }; }
    if (c === '(') return this.chaine();
    if (c === '<' && t[this.p + 1] === '<') {
      this.p += 2; r = Object.create(null);
      for (;;) {
        this.passer(); if (this.p >= t.length) return { d: r };
        if (t[this.p] === '>') { this.p += 2; return { d: r }; }
        var k = this.lire(niveau + 1); if (!k || k.nom === undefined) continue;
        this.passer(); if (t[this.p] === '>') continue;
        v = this.lire(niveau + 1); r[k.nom] = v;
      }
    }
    if (c === '<') { v = t.indexOf('>', this.p); if (v < 0) v = t.length; r = t.slice(this.p + 1, v).replace(/[^0-9a-fA-F]/g, ''); if (r.length % 2) r += '0'; this.p = v + 1; return { s: r.replace(/../g, function (h) { return String.fromCharCode(parseInt(h, 16)); }) }; }
    if (c === '[') { this.p++; r = []; for (;;) { this.passer(); if (this.p >= t.length) return r; if (t[this.p] === ']') { this.p++; return r; } r.push(this.lire(niveau + 1)); } }
    if (FIN.test(c)) { this.p++; return { op: c }; }
    var m = this.mot();
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(m)) {
      if (/^\d+$/.test(m)) { var x = /^\s+\d+\s+R(?![A-Za-z])/.exec(t.slice(this.p, this.p + 24)); if (x) { this.p += x[0].length; return { ref: +m }; } }
      return parseFloat(m);
    }
    return m === 'true' ? true : m === 'false' ? false : m === 'null' ? null : { op: m };
  };
  Lecteur.prototype.chaine = function () {
    var t = this.t, n = 1, r = [], c, x; this.p++;
    while (this.p < t.length) {
      c = t[this.p++];
      if (c === '\\') {
        c = t[this.p++];
        if (/[0-7]/.test(c)) { x = /^[0-7]{1,3}/.exec(t.slice(this.p - 1, this.p + 2))[0]; this.p += x.length - 1; r.push(String.fromCharCode(parseInt(x, 8) & 255)); }
        else if (c === '\r') { if (t[this.p] === '\n') this.p++; } else if (c !== '\n') r.push({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[c] || c);
      } else if (c === '(') { n++; r.push(c); } else if (c === ')') { if (!--n) break; r.push(c); } else r.push(c);
    }
    return { s: r.join('') };
  };

  // ---- Flux
  async function degonfler(o, brut) {
    var lecteur = new Blob([o]).stream().pipeThrough(new DecompressionStream(brut ? 'deflate-raw' : 'deflate')).getReader(), l = [], n = 0, r;
    try { for (;;) { r = await lecteur.read(); if (r.done) break; l.push(r.value); n += r.value.length; if (n > PLAFOND) { await lecteur.cancel(); throw new Error('Flux anormalement gros'); } } }
    catch (e) { if (n > PLAFOND || !n) throw e; /* fin de flux abîmée : ce qui est déjà lu est gardé */ }
    r = new Uint8Array(n); n = 0; l.forEach(function (x) { r.set(x, n); n += x.length; }); return r;
  }
  function ascii85(s) {
    var r = [], g = [], i, c; s = s.replace(/\s/g, '').replace(/^<~/, '').replace(/~>[\s\S]*$/, '');
    function sortir(n) { var v = 0, j; for (j = 0; j < 5; j++) v = v * 85 + (j < g.length ? g[j] : 84); for (j = 0; j < n; j++) r.push(Math.floor(v / Math.pow(256, 3 - j)) & 255); g = []; }
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); if (c === 122 && !g.length) r.push(0, 0, 0, 0); else if (c >= 33 && c <= 117) { g.push(c - 33); if (g.length === 5) sortir(4); } }
    if (g.length > 1) sortir(g.length - 1);
    return new Uint8Array(r);
  }

  // ---- Polices
  // Noms de glyphes des lettres accentuées (tableaux « Differences »)
  var ACCENTS = { grave: '̀', acute: '́', circumflex: '̂', tilde: '̃', dieresis: '̈', cedilla: '̧', caron: '̌', ring: '̊' };
  var GLYPHES = { space: ' ', period: '.', comma: ',', colon: ':', semicolon: ';', hyphen: '-', minus: '-', slash: '/', parenleft: '(', parenright: ')', quotesingle: "'", quoteright: '’', quoteleft: '‘', percent: '%', degree: '°', plus: '+', equal: '=', less: '<', greater: '>', underscore: '_', at: '@', numbersign: '#', asterisk: '*', exclam: '!', question: '?', bullet: '•', endash: '–', emdash: '—', ampersand: '&', oe: 'œ', OE: 'Œ', ae: 'æ', AE: 'Æ', mu: 'µ', Euro: '€', guillemotleft: '«', guillemotright: '»', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
  function glyphe(n) {
    if (n.length === 1) return n; if (GLYPHES[n]) return GLYPHES[n];
    var m = /^uni([0-9A-Fa-f]{4})/.exec(n) || /^u([0-9A-Fa-f]{4,5})$/.exec(n); if (m) return String.fromCodePoint(parseInt(m[1], 16));
    m = /^([A-Za-z])([a-z]+)$/.exec(n); return m && ACCENTS[m[2]] ? (m[1] + ACCENTS[m[2]]).normalize('NFC') : null;
  }
  function utf16(s) { var r = '', i; for (i = 0; i + 1 < s.length; i += 2) r += String.fromCharCode(s.charCodeAt(i) * 256 + s.charCodeAt(i + 1)); return r; }
  function nombre(s) { var v = 0, i; for (i = 0; i < s.length; i++) v = v * 256 + s.charCodeAt(i); return v; }
  function lireCMap(t) {
    var L = new Lecteur(t), pile = [], r = { car: Object.create(null), octets: 0 }, x, i, j;
    while ((x = L.lire()) !== undefined) {
      if (!x || x.op === undefined) { pile.push(x); continue; }
      if (x.op === 'endcodespacerange' && pile[0] && pile[0].s) r.octets = pile[0].s.length;
      if (x.op === 'endbfchar') for (i = 0; i + 1 < pile.length; i += 2) if (pile[i].s !== undefined && pile[i + 1].s !== undefined) r.car[nombre(pile[i].s)] = utf16(pile[i + 1].s);
      if (x.op === 'endbfrange') for (i = 0; i + 2 < pile.length; i += 3) {
        var a = nombre(pile[i].s || ''), b = Math.min(nombre(pile[i + 1].s || ''), a + 65535), v = pile[i + 2];
        for (j = a; j <= b; j++) {
          if (Array.isArray(v)) { if (v[j - a] && v[j - a].s) r.car[j] = utf16(v[j - a].s); }
          else if (v && v.s) { var u = utf16(v.s); r.car[j] = u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + j - a); }
        }
      }
      pile = [];
    }
    return r;
  }
  var CP1252 = new TextDecoder('windows-1252');

  /** Lit un PDF : { version, chiffre, pages, producteur, createur, champs, lues: [{ largeur, hauteur, lignes, images, traits, illisible }] }. */
  async function lire(donnees, options) {
    var maxPages = (options && options.pages) || 20, t = latin(donnees), objets = Object.create(null), flux = Object.create(null), m, polices = new Map(), racines = [], chiffre = false;
    var tete = /%PDF-(\d\.\d)/.exec(t.slice(0, 1024)); if (!tete) throw new Error('PDF non reconnu');
    function prendre(d) { if (d.Encrypt) chiffre = true; racines.push(d); }
    var re = /(\d+)\s+\d+\s+obj\b|\btrailer\b/g;
    while ((m = re.exec(t))) {
      var L = new Lecteur(t, re.lastIndex), v;
      try { v = L.lire(); } catch (e) { continue; }
      if (m[1] === undefined) { if (v && v.d) prendre(v.d); re.lastIndex = Math.max(re.lastIndex, L.p); continue; }
      objets[m[1]] = v; delete flux[m[1]]; L.passer();
      if (v && v.d && t.substr(L.p, 6) === 'stream') {
        var d = L.p + 6; if (t[d] === '\r') d++; if (t[d] === '\n') d++;
        var lg = v.d.Length, f = typeof lg === 'number' && /^\s*endstream/.test(t.substr(d + lg, 14)) ? d + lg : t.indexOf('endstream', d);
        if (f < 0) f = t.length;
        flux[m[1]] = donnees.subarray(d, f); re.lastIndex = f; v.num = +m[1];
        if (v.d.Type && v.d.Type.nom === 'XRef') prendre(v.d);
      } else re.lastIndex = Math.max(re.lastIndex, L.p);
    }
    function deref(x) { for (var i = 0; x && x.ref !== undefined && i < 20; i++) x = objets[x.ref]; return x; }
    function dict(x) { x = deref(x); return (x && x.d) || Object.create(null); }
    function nomDe(x) { x = deref(x); return (x && x.nom) || ''; }
    async function contenu(x) {
      x = deref(x); if (!x || x.num === undefined || !flux[x.num]) return new Uint8Array(0);
      var o = flux[x.num], fs = deref(x.d.Filter); fs = Array.isArray(fs) ? fs : fs ? [fs] : [];
      for (var i = 0; i < fs.length; i++) {
        var n = nomDe(fs[i]);
        if (n === 'FlateDecode' || n === 'Fl') { try { o = await degonfler(o); } catch (e) { o = await degonfler(o.subarray(2), true); } }
        else if (n === 'ASCII85Decode' || n === 'A85') o = ascii85(latin(o));
        else if (n === 'ASCIIHexDecode' || n === 'AHx') o = octets(new Lecteur('<' + latin(o).replace(/>[\s\S]*$/, '') + '>').lire().s);
        else throw new Error('Compression non prise en charge');
      }
      return o;
    }
    // Protégé : les chaînes et les flux sont chiffrés, rien d'autre n'est lisible
    if (chiffre) return { version: tete[1], chiffre: true, pages: Object.keys(objets).filter(function (k) { var o = objets[k]; return o && o.d && nomDe(o.d.Type) === 'Page'; }).length, producteur: '', createur: '', champs: [], lues: [] };
    for (var k of Object.keys(flux)) {
      if (nomDe(objets[k].d.Type) !== 'ObjStm') continue;
      try {
        var os = latin(await contenu({ ref: +k })), lo = new Lecteur(os), nb = deref(objets[k].d.N), premier = deref(objets[k].d.First), table = [];
        for (var q = 0; q < nb; q++) table.push([lo.lire(), lo.lire()]);
        table.forEach(function (e) { if (!(e[0] in objets)) objets[e[0]] = new Lecteur(os, premier + e[1]).lire(); });
      } catch (e) { /* groupe d'objets abîmé : les autres restent lisibles */ }
    }
    var racine = Object.create(null), infos = Object.create(null);
    racines.forEach(function (r) { if (r.Root) racine = dict(r.Root); if (r.Info) infos = dict(r.Info); });
    if (!racine.Pages) Object.keys(objets).forEach(function (n) { if (objets[n] && objets[n].d && nomDe(objets[n].d.Type) === 'Catalog') racine = objets[n].d; });
    var pages = [], vus = new Set();
    (function descendre(x, herite, niveau) {
      var n = deref(x); if (!n || !n.d || vus.has(n) || niveau > PROFONDEUR) return; vus.add(n);
      var h = { Resources: n.d.Resources || herite.Resources, MediaBox: n.d.MediaBox || herite.MediaBox }, enfants = deref(n.d.Kids);
      if (Array.isArray(enfants)) enfants.forEach(function (e) { descendre(e, h, niveau + 1); }); else pages.push({ d: n.d, h: h });
    })(racine.Pages, {}, 0);
    if (!pages.length) Object.keys(objets).forEach(function (n) { var o = objets[n]; if (o && o.d && nomDe(o.d.Type) === 'Page') pages.push({ d: o.d, h: o.d }); });

    async function police(x) {
      var o = deref(x); if (!o || !o.d) return null; if (polices.has(o)) return polices.get(o);
      var f = o.d, deux = nomDe(f.Subtype) === 'Type0', cm = null, desc = deux ? dict((deref(f.DescendantFonts) || [])[0]) : f, larg = Object.create(null), defaut = 0.5, i, j;
      if (f.ToUnicode) try { cm = lireCMap(latin(await contenu(f.ToUnicode))); } catch (e) { cm = null; }
      if (deux) {
        defaut = (typeof deref(desc.DW) === 'number' ? deref(desc.DW) : 1000) / 1000; var w = deref(desc.W) || [];
        for (i = 0; i < w.length;) { var a = deref(w[i]), b = deref(w[i + 1]); if (Array.isArray(b)) { b.forEach(function (v, z) { larg[a + z] = deref(v) / 1000; }); i += 2; } else { for (j = a; j <= b && j - a < 65536; j++) larg[j] = deref(w[i + 2]) / 1000; i += 3; } }
      } else { var ws = deref(f.Widths), fc = deref(f.FirstChar) || 0, ech = nomDe(f.Subtype) === 'Type3' && Array.isArray(deref(f.FontMatrix)) ? Math.abs(deref(deref(f.FontMatrix)[0])) : 0.001; if (Array.isArray(ws)) ws.forEach(function (v, z) { larg[fc + z] = deref(v) * ech; }); }
      var diff = Object.create(null), enc = deref(f.Encoding); if (enc && enc.d && Array.isArray(deref(enc.d.Differences))) { var c = 0; deref(enc.d.Differences).forEach(function (v) { v = deref(v); if (typeof v === 'number') c = v; else if (v && v.nom) diff[c++] = glyphe(v.nom); }); }
      var r = { octets: deux ? (cm && cm.octets) || 2 : 1, gras: /bold|black|gras|heavy/i.test(nomDe(f.BaseFont)), lire: function (s) {
        var texte = '', l = 0, espaces = 0, rate = 0, p = r.octets;
        for (var z = 0; z + p <= s.length; z += p) {
          var code = nombre(s.substr(z, p)), u = cm && cm.car[code] !== undefined ? cm.car[code] : deux ? null : diff[code] !== undefined ? diff[code] : CP1252.decode(new Uint8Array([code]));
          if (u === null) { u = '\ufffd'; rate++; } texte += u; l += larg[code] !== undefined ? larg[code] : defaut; if (p === 1 && code === 32) espaces++;
        }
        return { t: texte, l: l, n: Math.floor(s.length / p), espaces: espaces, rate: rate };
      } };
      polices.set(o, r); return r;
    }
    function mul(a, b) { return [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]; }

    async function dessiner(texte, res, ctm, sortie, niveau) {
      var L = new Lecteur(texte), pile = [], etats = [], E = { ctm: ctm, f: null, corps: 0, car: 0, mot: 0, inter: 0, h: 1, haut: 0 }, tm = [1, 0, 0, 1, 0, 0], tl = tm, x;
      var pol = dict(res.Font), xo = dict(res.XObject);
      function montrer(s) {
        if (!E.f || !s || s.s === undefined) return;
        var r = E.f.lire(s.s), m2 = mul([E.corps * E.h, 0, 0, E.corps, 0, E.haut], mul(tm, E.ctm)), avance = (r.l * E.corps + r.n * E.car + r.espaces * E.mot) * E.h;
        var fin = mul([1, 0, 0, 1, avance, 0], mul(tm, E.ctm)), corps = Math.hypot(m2[2], m2[3]);
        sortie.rate += r.rate; sortie.signes += r.n;
        if (r.t.trim()) sortie.textes.push({ x: m2[4], y: m2[5], fin: fin[4], t: r.t, corps: corps, gras: E.f.gras, droit: Math.abs(m2[1]) < 0.01 * corps + 1e-6 });
        tm = mul([1, 0, 0, 1, avance, 0], tm);
      }
      function suivante(dx, dy) { tl = mul([1, 0, 0, 1, dx, dy], tl); tm = tl; }
      while ((x = L.lire()) !== undefined) {
        if (!x || x.op === undefined) { pile.push(x); if (pile.length > 2000) pile = []; continue; }
        var a = pile; pile = [];
        switch (x.op) {
          case 'q': etats.push(Object.assign({}, E)); break;
          case 'Q': if (etats.length) E = etats.pop(); break;
          case 'cm': if (a.length >= 6) E.ctm = mul(a.slice(-6), E.ctm); break;
          case 'BT': tm = tl = [1, 0, 0, 1, 0, 0]; break;
          case 'Tf': if (a[0] && a[0].nom) { E.f = await police(pol[a[0].nom]); E.corps = a[1] || 0; } break;
          case 'Tc': E.car = a[0] || 0; break; case 'Tw': E.mot = a[0] || 0; break; case 'TL': E.inter = a[0] || 0; break;
          case 'Tz': E.h = (a[0] || 100) / 100; break; case 'Ts': E.haut = a[0] || 0; break;
          case 'Tm': if (a.length >= 6) tm = tl = a.slice(-6); break;
          case 'Td': suivante(a[0] || 0, a[1] || 0); break;
          case 'TD': E.inter = -(a[1] || 0); suivante(a[0] || 0, a[1] || 0); break;
          case 'T*': suivante(0, -E.inter); break;
          case 'Tj': montrer(a[0]); break;
          case "'": suivante(0, -E.inter); montrer(a[0]); break;
          case '"': E.mot = a[0] || 0; E.car = a[1] || 0; suivante(0, -E.inter); montrer(a[2]); break;
          case 'TJ': (Array.isArray(a[0]) ? a[0] : []).forEach(function (e) { if (typeof e === 'number') tm = mul([1, 0, 0, 1, -e / 1000 * E.corps * E.h, 0], tm); else montrer(e); }); break;
          case 're': case 'l': sortie.traits++; break;
          case 'BI': { var fi = /[\s]EI(?=[\s]|$)/g; fi.lastIndex = L.p; var z = fi.exec(texte); L.p = z ? fi.lastIndex : texte.length; sortie.images++; break; }
          case 'Do': {
            var ob = a[0] && a[0].nom ? deref(xo[a[0].nom]) : null, st = ob && ob.d ? nomDe(ob.d.Subtype) : '';
            if (st === 'Image') sortie.images++;
            else if (st === 'Form' && niveau < 8) { var mt = deref(ob.d.Matrix); await dessiner(latin(await contenu(ob)), ob.d.Resources ? dict(ob.d.Resources) : res, mul(Array.isArray(mt) ? mt.map(deref) : [1, 0, 0, 1, 0, 0], E.ctm), sortie, niveau + 1); }
          }
        }
      }
    }
    var lues = [];
    for (var ip = 0; ip < Math.min(pages.length, maxPages); ip++) {
      var pg = pages[ip], bo = (deref(pg.h.MediaBox) || [0, 0, 595, 842]).map(deref), so = { textes: [], images: 0, traits: 0, rate: 0, signes: 0 }, cs = deref(pg.d.Contents), txt = '';
      for (var part of Array.isArray(cs) ? cs : [pg.d.Contents]) txt += latin(await contenu(part)) + '\n';
      await dessiner(txt, dict(pg.h.Resources), [1, 0, 0, 1, -bo[0], -bo[1]], so, 0);
      lues.push({ largeur: bo[2] - bo[0], hauteur: bo[3] - bo[1], lignes: enLignes(so.textes, bo[3] - bo[1]), images: so.images, traits: so.traits, illisible: so.signes ? so.rate / so.signes : 0 });
    }
    var champs = [];
    (function champ(l, niveau) { (Array.isArray(l) ? l : []).forEach(function (x) { var c = dict(x); if (deref(c.T) && deref(c.T).s !== undefined) champs.push(chaineTexte(deref(c.T).s)); if (niveau < 8) champ(deref(c.Kids), niveau + 1); }); })(deref(dict(racine.AcroForm).Fields), 0);
    function info(x) { x = deref(x); return x && x.s !== undefined ? chaineTexte(x.s) : ''; }
    return { version: tete[1], chiffre: false, pages: pages.length, producteur: info(infos.Producer), createur: info(infos.Creator), champs: champs, lues: lues };
  }
  function chaineTexte(s) { return s.slice(0, 2) === '\xfe\xff' ? utf16(s.slice(2)) : CP1252.decode(octets(s)); }

  /** Textes placés → lignes de haut en bas : { y, seg: [{ x, t, corps, gras }] } ; un grand blanc sépare deux cellules. */
  function enLignes(textes, hauteur) {
    var lignes = [];
    textes.filter(function (t) { return t.droit; }).sort(function (a, b) { return b.y - a.y || a.x - b.x; }).forEach(function (t) {
      var l = lignes[lignes.length - 1]; if (l && Math.abs(l.y - t.y) <= Math.max(1, 0.35 * Math.min(l.corps, t.corps))) l.t.push(t); else lignes.push({ y: t.y, corps: t.corps, t: [t] });
    });
    return lignes.map(function (l) {
      var seg = [], s = null;
      l.t.sort(function (a, b) { return a.x - b.x; }).forEach(function (t) {
        var e = s ? (t.x - s.fin) / (t.corps || 1) : 0;
        if (!s || e > 0.75) { s = { x: t.x, t: t.t, fin: t.fin, corps: t.corps, gras: t.gras }; seg.push(s); }
        else { s.t += (e > 0.14 && !/\s$/.test(s.t) && !/^\s/.test(t.t) ? ' ' : '') + t.t; s.fin = Math.max(s.fin, t.fin); }
      });
      return { y: hauteur - l.y, seg: seg.map(function (x) { return { x: x.x, t: x.t.replace(/\s+/g, ' ').trim(), corps: x.corps, gras: x.gras }; }) };
    });
  }
  return { lire: lire };
});
