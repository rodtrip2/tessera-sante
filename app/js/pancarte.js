// SPDX-License-Identifier: EUPL-1.2
/*
 * Pancarte du patient (0.134.0) : mesures (paramètres vitaux, poids, douleur, entrées et sorties), logique sans interface.
 *
 * Les bornes de saisie écartent les fautes de frappe ; elles ne disent rien de l'état du patient. Seuls les seuils écrits
 * par le prescripteur sont comparés aux mesures, sans autre interprétation. Jamais de dose ni de conduite à tenir déduite
 * d'une mesure. Une mesure ne se modifie pas : son auteur la corrige ou la retire, la première saisie reste visible.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan-soins.js'));
  else (root.SIC = root.SIC || {}).pancarte = factory(root.SIC.planSoins);
})(typeof self !== 'undefined' ? self : this, function (PS) {
  'use strict';

  /** Mesures : code, libellé, unité, bornes de saisie, décimales ; `somme` : s'additionne sur la journée. */
  var MESURES = [
    ['pas', 'Pression artérielle systolique', 'mmHg', 30, 300, 0], ['pad', 'Pression artérielle diastolique', 'mmHg', 10, 200, 0], ['fc', 'Pouls', '/min', 20, 300, 0], ['temp', 'Température', '°C', 25, 45, 1],
    ['spo2', 'Saturation en oxygène', '%', 30, 100, 0], ['fr', 'Fréquence respiratoire', '/min', 2, 80, 0], ['gly', 'Glycémie capillaire', 'g/l', 0.1, 9.99, 2], ['dou', 'Douleur', '', 0, 10, 0],
    ['gcs', 'Score de Glasgow', '/15', 3, 15, 0], ['poids', 'Poids', 'kg', 1, 400, 1], ['taille', 'Taille', 'cm', 30, 250, 0], ['ent', 'Entrées (boissons, perfusions)', 'ml', 0, 10000, 0, true], ['sor', 'Sorties (diurèse, pertes)', 'ml', 0, 10000, 0, true], ['sel', 'Selles', '', 0, 30, 0, true]
  ].map(function (x) { return { code: x[0], libelle: x[1], unite: x[2], min: x[3], max: x[4], decimales: x[5], somme: !!x[6] }; });
  /** Lignes de la pancarte ; la pression artérielle réunit ses deux mesures. */
  var LIGNES = [{ code: 'pa', libelle: 'Pression artérielle', unite: 'mmHg', mesures: ['pas', 'pad'] }].concat(MESURES.slice(2).map(function (m) { return { code: m.code, libelle: m.libelle, unite: m.unite, mesures: [m.code] }; }));
  var LIEUX_PA = ['Bras gauche', 'Bras droit', 'Avant-bras gauche', 'Avant-bras droit', 'Poignet gauche', 'Poignet droit', 'Cheville ou jambe gauche', 'Cheville ou jambe droite'];
  var LIEUX_TEMP = ['Tympanique (auriculaire)', 'Buccale', 'Axillaire', 'Cutanée (frontale ou temporale)', 'Rectale', 'Inguinale'];
  var ECHELLES = [{ code: 'EN', libelle: 'Échelle numérique (0 à 10)', max: 10 }, { code: 'EVA', libelle: 'Échelle visuelle analogique (0 à 10)', max: 10 }, { code: 'EVS', libelle: 'Échelle verbale simple (0 à 4)', max: 4 }, { code: 'ALGOPLUS', libelle: 'Algoplus (0 à 5)', max: 5 }];
  var LOCALISATIONS = ['Tête', 'Cou', 'Thorax', 'Abdomen', 'Dos', 'Bassin', 'Membre supérieur gauche', 'Membre supérieur droit', 'Membre inférieur gauche', 'Membre inférieur droit', 'Bouche, dents'];
  var TYPES_DOULEUR = ['Brûlure', 'Décharge électrique', 'Crampe', 'Pression, serrement', 'Élancement', 'À la mobilisation'];
  // Lieu de prise de la température : valeurs proposées, appliquées seulement si l'établissement active la correction
  var CORRECTIONS = { 'Buccale': 0.3, 'Axillaire': 0.5, 'Inguinale': 0.5 };
  /**
   * Unités au choix (0.137.0) : une mesure est gardée dans l'unité de référence (g/l pour la glycémie), avec l'unité de sa
   * saisie ; seul l'affichage est converti. `k` : 1 g/l de glucose (180,16 g/mol) = 5,551 mmol/l = 100 mg/dl.
   */
  var UNITES = { gly: { 'g/l': { k: 1, decimales: 2, min: 0.1, max: 9.99 }, 'mmol/l': { k: 1000 / 180.156, decimales: 1, min: 0.6, max: 55.5 }, 'mg/dl': { k: 100, decimales: 0, min: 10, max: 999 } } };
  var DEFAUT = { unites: {}, lignes: ['pa', 'fc', 'temp', 'spo2', 'fr', 'dou', 'gly', 'poids', 'ent', 'sor'], lien: 120, correction: { active: false, valeurs: CORRECTIONS } };
  // Surveillances de départ reliées à la pancarte (liste de l'établissement antérieure à la colonne « Mesures » comprise)
  var LIENS = { 'SUR-PAR': ['pas', 'pad', 'fc', 'temp', 'spo2'], 'SUR-TEM': ['temp'], 'SUR-POU': ['fc'], 'SUR-SAT': ['spo2'], 'SUR-FR': ['fr'], 'SUR-GLY': ['gly'], 'SUR-POI': ['poids'], 'SUR-HYD': ['ent'], 'SUR-DIU': ['sor'], 'SUR-TRA': ['sel'], 'SUR-DOU': ['dou'], 'SUR-CON': ['gcs'] };

  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function plat(v) { return texte(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function mesure(code) { return MESURES.filter(function (m) { return m.code === code; })[0] || null; }
  function ligne(code) { return LIGNES.filter(function (l) { return l.code === code; })[0] || null; }
  function nombre(v) { var s = String(v == null ? '' : v).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; }
  function arrondi(n, d) { var k = Math.pow(10, d); return Math.round(n * k) / k; }
  function fr(n, d) { return n.toLocaleString('fr-FR', { maximumFractionDigits: d === undefined ? 2 : d, useGrouping: false }); }
  /** Unité d'une mesure selon le choix `u` ({ gly: 'mmol/l' }), sinon l'unité de référence. */
  function unite(code, u) { return UNITES[code] && u && UNITES[code][u[code]] ? u[code] : (mesure(code) || {}).unite || ''; }
  function def(code, u) { return UNITES[code] ? UNITES[code][unite(code, u)] : null; }
  /** Bornes et décimales de saisie dans l'unité choisie. */
  function bornes(code, u) { return def(code, u) || mesure(code); }
  /** Unité de référence → unité affichée (arrondie), et l'inverse (assez précis pour revenir à la valeur saisie). */
  function affiche(code, v, u) { var x = def(code, u); return x && v !== undefined ? arrondi(v * x.k, x.decimales) : v; }
  function interne(code, v, u) { var x = def(code, u); return x && x.k !== 1 ? arrondi(v / x.k, 6) : v; }
  function lireUnites(v) { var r = {}; Object.keys(UNITES).forEach(function (c) { if (v && UNITES[c][v[c]]) r[c] = v[c]; }); return r; }
  function codes(l) { return (Array.isArray(l) ? l : []).filter(function (c, i, t) { return mesure(c) && t.indexOf(c) === i; }); }
  /** Mesures lues dans un tableur : codes ou libellés séparés par des virgules ; { codes, inconnues }. */
  function lireCodes(v) {
    var r = [], inconnues = [];
    (Array.isArray(v) ? v : String(v == null ? '' : v).split(/[;,|\n]/)).forEach(function (x) {
      var p = plat(x), t; if (!p) return;
      if (p === 'pression arterielle' || p === 'tension' || p === 'ta' || p === 'pa') t = ['pas', 'pad'];
      else t = MESURES.filter(function (m) { return m.code === p || plat(m.libelle) === p || plat(m.libelle.replace(/ \(.*/, '')) === p; }).map(function (m) { return m.code; });
      if (!t.length) inconnues.push(texte(x, 40)); else t.forEach(function (c) { if (r.indexOf(c) < 0) r.push(c); });
    });
    return { codes: r, inconnues: inconnues };
  }
  /** Mesures attendues par une prescription de soin ou de surveillance. */
  function mesuresDe(p) { return !p || p.categorie !== 'soin' ? [] : p.mesures && p.mesures.length ? p.mesures : LIENS[p.element] || []; }

  // ------------------------------------------------------------ Réglages (`config.pancarte` = { '*' | service : … })
  function lireReglage(v, etablissement) {
    v = v && typeof v === 'object' ? v : {};
    var r = {}, l;
    if (Array.isArray(v.lignes)) { l = v.lignes.filter(function (c, i, t) { return ligne(c) && t.indexOf(c) === i; }); if (l.length) r.lignes = l; }
    if (v.unites && Object.keys(lireUnites(v.unites)).length) r.unites = lireUnites(v.unites);
    if (typeof v.lien === 'number' && v.lien >= 0 && v.lien <= 720) r.lien = Math.round(v.lien);
    if (etablissement && v.correction && typeof v.correction === 'object') {
      var c = v.correction.valeurs && typeof v.correction.valeurs === 'object' ? v.correction.valeurs : CORRECTIONS, x = {};
      LIEUX_TEMP.forEach(function (k) { if (typeof c[k] === 'number' && Math.abs(c[k]) <= 2 && c[k] !== 0) x[k] = arrondi(c[k], 1); });
      r.correction = { active: v.correction.active === true, valeurs: x };
    }
    return r;
  }
  /** Réglage le plus proche : l'agent (lignes affichées seulement), puis le service, puis l'établissement. */
  function options(config, service, preference) {
    var c = (config && config.pancarte) || {}, p = lireReglage(preference);
    return Object.assign({}, DEFAUT, lireReglage(c['*'], true), service && service !== '*' ? lireReglage(c[service]) : {}, p.lignes ? { lignes: p.lignes } : {});
  }
  function correctionDe(o, lieu) { return (o.correction.active && o.correction.valeurs[lieu]) || 0; }

  // ------------------------------------------------------------ Lecture d'une saisie
  function lire(d) {
    var x = { heure: PS.dateHeure(d.heure), valeurs: {}, lieux: {}, note: texte(d.note, 500), correction: 0 }, v = d.valeurs && typeof d.valeurs === 'object' ? d.valeurs : {}, l = d.lieux && typeof d.lieux === 'object' ? d.lieux : {};
    var u = lireUnites(d.unites);
    MESURES.forEach(function (m) { var n = nombre(v[m.code]), b = bornes(m.code, u); if (!isNaN(n) && n >= b.min && n <= b.max) { x.valeurs[m.code] = interne(m.code, arrondi(n, b.decimales), u); if (u[m.code] && u[m.code] !== m.unite) (x.unites = x.unites || {})[m.code] = u[m.code]; } });
    if (x.valeurs.pas !== undefined && texte(l.pa)) x.lieux.pa = texte(l.pa, 80);
    if (x.valeurs.temp !== undefined) {
      if (texte(l.temp)) x.lieux.temp = texte(l.temp, 80);
      if (typeof d.correction === 'number' && Math.abs(d.correction) <= 2) x.correction = arrondi(d.correction, 1);
    }
    if (x.valeurs.dou !== undefined) { var w = d.douleur && typeof d.douleur === 'object' ? d.douleur : {}; x.douleur = { echelle: ECHELLES.some(function (e) { return e.code === w.echelle; }) ? w.echelle : 'EN', localisation: texte(w.localisation, 80), type: texte(w.type, 80) }; }
    return x;
  }
  /** Valeur affichée : la température tient compte de la correction enregistrée avec la mesure. */
  function valeur(m, code) { var v = m.valeurs[code]; return v === undefined ? undefined : code === 'temp' ? arrondi(v + (m.correction || 0), 1) : v; }

  // ------------------------------------------------------------ Seuils d'appel écrits par le prescripteur
  /** { code: { bas, haut } } nettoyé, pour les mesures `permises`. */
  function lireSeuils(v, permises) {
    var r = {};
    permises.forEach(function (c) {
      var x = v && v[c]; if (!x) return;
      var b = nombre(x.bas), h = nombre(x.haut), s = {};
      if (!isNaN(b)) s.bas = b; if (!isNaN(h)) s.haut = h;
      if (s.bas !== undefined || s.haut !== undefined) r[c] = s;
    });
    return r;
  }
  function libSeuils(seuils, un) {
    return Object.keys(seuils || {}).filter(mesure).map(function (c) { var m = mesure(c), s = seuils[c], u = m.unite ? ' ' + unite(c, un) : ''; return m.libelle.toLowerCase() + ' ' + [s.bas !== undefined ? 'moins de ' + fr(affiche(c, s.bas, un)) + u : '', s.haut !== undefined ? 'plus de ' + fr(affiche(c, s.haut, un)) + u : ''].filter(Boolean).join(' ou '); }).join(' ; ');
  }
  /** Mesures hors des seuils des prescriptions en vigueur à l'heure de la mesure : [{ code, sens, seuil, rx, libelle }]. */
  function horsSeuils(m, prescriptions, patientId) {
    var r = [];
    Object.keys(prescriptions || {}).forEach(function (k) {
      var p = prescriptions[k];
      if (p.patientId !== patientId || !p.seuils || !m.heure || !PS.versionA(p, m.heure)) return;
      Object.keys(p.seuils).forEach(function (c) {
        var v = valeur(m, c), s = p.seuils[c]; if (v === undefined) return;
        if (s.bas !== undefined && v < s.bas) r.push({ code: c, sens: 'bas', seuil: s.bas, rx: p.id, libelle: p.libelle });
        if (s.haut !== undefined && v > s.haut) r.push({ code: c, sens: 'haut', seuil: s.haut, rx: p.id, libelle: p.libelle });
      });
    });
    return r;
  }

  // ------------------------------------------------------------ Reconstitution
  function etatInitial() { return {}; }
  function appliquer(st, prescriptions, e) {
    var d = e.data || {}, m = st[d.id], x;
    if (e.type === 'MESURE') {
      x = lire(d);
      if (!d.id || !d.patientId || m || !x.heure || !Object.keys(x.valeurs).length) return;
      st[d.id] = Object.assign(x, { id: d.id, evt: e.id, patientId: d.patientId, sejour: d.sejour || '', service: texte(d.service, 40), le: e.at, par: e.by, nom: texte(d.nom, 80), corrections: [], retiree: null, hors: horsSeuils(x, prescriptions, d.patientId) });
      return;
    }
    if (e.type !== 'MESURE_CORRECTION' || !m || m.patientId !== d.patientId || (d.saisie && d.saisie !== m.evt) || m.par !== e.by || m.retiree) return;
    if (d.retiree === true) { m.retiree = { le: e.at, raison: texte(d.raison, 300) }; return; }
    x = lire(d);
    if (!x.heure || !Object.keys(x.valeurs).length) return;
    m.corrections.push({ heure: m.heure, valeurs: m.valeurs, lieux: m.lieux, unites: m.unites, correction: m.correction, douleur: m.douleur, note: m.note, raison: texte(d.raison, 300), le: e.at });
    delete m.douleur; delete m.unites; Object.assign(m, x, { hors: horsSeuils(x, prescriptions, m.patientId) });
  }
  /** Toutes les valeurs d'une mesure, en une phrase ; `u` : unités affichées (à défaut, celles de la saisie). */
  function libValeurs(m, u) { u = u || m.unites; return LIGNES.filter(function (l) { return libValeur(m, l.code); }).map(function (l) { return l.libelle.replace(/ \(.*/, '') + ' ' + libValeur(m, l.code, u) + (l.unite && l.unite !== '/15' ? ' ' + unite(l.code, u) : l.unite); }).join(' · '); }
  /** Mesures d'un patient (`ids` : sa fiche et celles fusionnées avec elle), dans l'ordre des heures ; retirées comprises si demandé. */
  function dePatient(st, ids, sejour, retirees) {
    ids = [].concat(ids);
    return Object.keys(st || {}).map(function (k) { return st[k]; }).filter(function (m) { return ids.indexOf(m.patientId) >= 0 && (!sejour || m.sejour === sejour) && (retirees || !m.retiree); })
      .sort(function (a, b) { return a.heure < b.heure ? -1 : a.heure > b.heure ? 1 : a.le < b.le ? -1 : 1; });
  }
  /** Dernière mesure d'un code : { valeur, m } ou null. */
  function derniere(ms, code) { for (var i = ms.length - 1; i >= 0; i--) if (ms[i].valeurs[code] !== undefined) return { valeur: valeur(ms[i], code), m: ms[i] }; return null; }
  /** Indice de masse corporelle (poids en kg ÷ taille en m, au carré), ou null. */
  function imc(ms) { var p = derniere(ms, 'poids'), t = derniere(ms, 'taille'); return p && t ? arrondi(p.valeur / Math.pow(t.valeur / 100, 2), 1) : null; }
  /** Texte d'une ligne pour une mesure : « 120/80 », « 38,2 », « EN 4/10 » ; '' si elle n'y figure pas. */
  function libValeur(m, codeLigne, u) {
    var v = ligne(codeLigne).mesures.map(function (c) { return valeur(m, c); });
    if (v[0] === undefined) return '';
    if (codeLigne === 'pa') return v[0] + (v[1] !== undefined ? '/' + v[1] : '');
    if (codeLigne === 'dou') return (m.douleur.echelle === 'ALGOPLUS' ? 'Algoplus' : m.douleur.echelle) + ' ' + v[0] + '/' + ECHELLES.filter(function (e) { return e.code === m.douleur.echelle; })[0].max;
    return fr(affiche(codeLigne, v[0], u));
  }
  /** Total par jour d'une ligne qui s'additionne : { 'AAAA-MM-JJ': total }. */
  function parJour(ms, code) { var r = {}; ms.forEach(function (m) { var v = valeur(m, code); if (v !== undefined) r[m.heure.slice(0, 10)] = (r[m.heure.slice(0, 10)] || 0) + v; }); return r; }

  // ------------------------------------------------------------ Lien avec les soins du plan
  /**
   * Soins prévus que ces mesures peuvent valider : pour chaque prescription reliée, la prise non validée la plus proche
   * de l'heure de la mesure, à `o.lien` minutes au plus, sans jamais valider à l'avance (réglage du plan de soins).
   */
  function soinsLies(plan, ps, saisies, heure, maintenant, o, op) {
    if (!PS.dateHeure(heure)) return [];
    var t = PS.ms(heure), lies = ps.filter(function (p) { return mesuresDe(p).some(function (c) { return saisies.indexOf(c) >= 0; }); }), par = {};
    PS.plan(plan, lies, PS.local(t - o.lien * PS.MIN), PS.local(t + (o.lien + 1) * PS.MIN), maintenant, op).forEach(function (x) {
      if (x.prise || !x.prevu || t < PS.ms(x.attendu) - op.avance * PS.MIN || maintenant < PS.ms(x.attendu) - op.avance * PS.MIN) return;
      var e = Math.abs(PS.ms(x.attendu) - t); if (!par[x.p.id] || e < par[x.p.id].e) par[x.p.id] = { e: e, x: x };
    });
    return Object.keys(par).map(function (k) { return par[k].x; });
  }

  // ------------------------------------------------------------ Contrôles
  /** `c` : { st, prescriptions, agent, maintenant, o (réglages), obligatoires }. */
  function controler(type, d, c) {
    if (!d.patientId || !d.sejour || !d.id) throw new Error('Patient ou séjour manquant.');
    var m = c.st[d.id];
    if (type === 'MESURE') { if (m) throw new Error('Mesure déjà enregistrée.'); }
    else {
      if (!m || m.patientId !== d.patientId || m.evt !== d.saisie || m.retiree) throw new Error('Mesure introuvable.');
      if (m.par !== c.agent) throw new Error('Seul l’agent qui a saisi cette mesure peut la corriger.');
      if (!texte(d.raison)) throw new Error('Indiquez la raison de la correction.');
      if (d.retiree === true) return;
    }
    var v = d.valeurs || {}, l = d.lieux || {}, n = 0, w = d.douleur || {}, ech = ECHELLES.filter(function (e) { return e.code === w.echelle; })[0];
    if (!PS.dateHeure(d.heure)) throw new Error('Indiquez l’heure de la mesure.');
    if (d.heure > PS.local(c.maintenant)) throw new Error('Une mesure se saisit à l’heure où elle est faite, jamais à l’avance.');
    if (d.unites !== undefined && (!d.unites || typeof d.unites !== 'object' || Object.keys(d.unites).some(function (k) { return !UNITES[k] || !UNITES[k][d.unites[k]]; }))) throw new Error('Unité de mesure inconnue.');
    var un = lireUnites(d.unites);
    MESURES.forEach(function (y) {
      if (texte(v[y.code]) === '') return;
      var x = nombre(v[y.code]), b = bornes(y.code, un), max = y.code === 'dou' && ech ? ech.max : b.max, lu = unite(y.code, un); n++;
      if (isNaN(x) || x < b.min || x > max) throw new Error(y.libelle + ' : un nombre entre ' + fr(b.min) + ' et ' + fr(max) + (lu && lu !== '/15' ? ' ' + lu : '') + '.');
      if (arrondi(x, b.decimales) !== x) throw new Error(y.libelle + ' : ' + (b.decimales ? pluriel(b.decimales) + ' au plus après la virgule.' : 'un nombre entier.'));
    });
    if (!n) throw new Error('Saisissez au moins une mesure.');
    if (texte(v.pad) && !texte(v.pas)) throw new Error('Pression artérielle : indiquez aussi la systolique.');
    if (texte(v.pad) && nombre(v.pad) >= nombre(v.pas)) throw new Error('Pression artérielle : la diastolique est inférieure à la systolique.');
    if (texte(v.dou) && !ech) throw new Error('Douleur : choisissez l’échelle.');
    if (c.obligatoires.lieuPa && texte(v.pas) && !texte(l.pa)) throw new Error('Précisez le lieu de prise de la pression artérielle.');
    if (c.obligatoires.lieuTemp && texte(v.temp) && !texte(l.temp)) throw new Error('Précisez le lieu de prise de la température.');
    // Une correction garde la règle appliquée à la première saisie, ou suit le réglage actuel
    if (texte(v.temp) && (d.correction || 0) !== correctionDe(c.o, texte(l.temp)) && !(m && (d.correction || 0) === m.correction && texte(l.temp) === (m.lieux.temp || ''))) throw new Error('La correction de la température a changé dans les réglages : fermez puis rouvrez la saisie.');
  }
  function pluriel(n) { return n + (n > 1 ? ' chiffres' : ' chiffre'); }

  return { MESURES: MESURES, LIGNES: LIGNES, LIEUX_PA: LIEUX_PA, LIEUX_TEMP: LIEUX_TEMP, ECHELLES: ECHELLES, LOCALISATIONS: LOCALISATIONS, TYPES_DOULEUR: TYPES_DOULEUR, CORRECTIONS: CORRECTIONS, DEFAUT: DEFAUT, LIENS: LIENS, UNITES: UNITES, unite: unite, affiche: affiche, interne: interne, bornes: bornes, mesure: mesure, ligne: ligne, nombre: nombre, fr: fr, codes: codes, lireCodes: lireCodes,
    mesuresDe: mesuresDe, lireReglage: lireReglage, options: options, correctionDe: correctionDe, lire: lire, valeur: valeur, lireSeuils: lireSeuils, libSeuils: libSeuils, horsSeuils: horsSeuils, etatInitial: etatInitial, appliquer: appliquer, dePatient: dePatient, derniere: derniere, imc: imc,
    libValeur: libValeur, libValeurs: libValeurs, parJour: parJour, soinsLies: soinsLies, controler: controler };
});
