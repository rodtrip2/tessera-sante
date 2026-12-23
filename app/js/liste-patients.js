// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Patients — liste des patients (décisions du porteur du 7 novembre 2026) : périmètre (hospitalisés, avec les
 * sorties récentes, tous), affichage par chambre, tri, recherche, colonnes choisies, couleur de la ligne ou du texte
 * selon le mode d'hospitalisation, filtres ; affichages enregistrés par l'agent et affichages par défaut réglés par
 * l'administrateur pour un service et un métier. Logique sans interface (testée sous Node) ; écran : ui-liste-patients.js.
 * Réglages : `config.patientsListe` = { joursRecents, couleursModes: { SDT: '#…' }, vues: [{ id, nom, services, roles, reglage }],
 * vuesServices: { service: [{ id, nom, reglage }] } } ; `vuesServices` (0.138.0) : affichages que le cadre règle pour ses services.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).listePatients = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PERIMETRES = { hospitalises: 'Patients hospitalisés', recents: 'Hospitalisés et sorties récentes', tous: 'Tous les patients' };
  var REGROUPEMENTS = { aucun: 'Liste', chambre: 'Par chambre' };
  var COLORATIONS = { aucune: 'Sans couleur', ligne: 'Couleur de la ligne', texte: 'Couleur du texte' };
  // Colonnes proposées ; `isocont` : colonne fournie par le module Isolement et contention (lecture à la volée), affichée
  // seulement à qui en détient la clé
  var COLONNES = [
    { code: 'patient', libelle: 'Patient' },
    { code: 'nom', libelle: 'Nom' },
    { code: 'prenom', libelle: 'Prénom' },
    { code: 'ipp', libelle: 'IPP' },
    { code: 'naissance', libelle: 'Date de naissance (âge)' },
    { code: 'age', libelle: 'Âge' },
    { code: 'sexe', libelle: 'Sexe' },
    { code: 'service', libelle: 'Unité' },
    { code: 'chambre', libelle: 'Chambre et lit' },
    { code: 'entree', libelle: 'Entrée' },
    { code: 'jours', libelle: 'Jours d’hospitalisation' },
    { code: 'motif', libelle: 'Motif d’hospitalisation', clinique: true },
    { code: 'situation', libelle: 'Situation' },
    { code: 'sortie', libelle: 'Sortie' },
    { code: 'modeSortie', libelle: 'Mode de sortie' },
    { code: 'mode', libelle: 'Mode d’hospitalisation' },
    { code: 'medecin1', libelle: 'Médecin de 1re ligne' },
    { code: 'medecin2', libelle: 'Médecin de 2e ligne' },
    { code: 'referents', libelle: 'Référents soignants' },
    { code: 'psychologue', libelle: 'Psychologue référent' },
    { code: 'suiviAS', libelle: 'Suivi par l’assistant(e) social(e)' },
    { code: 'protection', libelle: 'Mesure de protection' },
    { code: 'detenu', libelle: 'Patient détenu' },
    { code: 'mesuresEnCours', libelle: 'Isolement / contention en cours', isocont: true },
    { code: 'cumuls', libelle: 'Cumuls isolement et contention sur 15 jours', isocont: true },
    { code: 'vigilance', libelle: 'Vigilance (isolement et contention)', isocont: true },
    { code: 'dernierEntretien', libelle: 'Dernier entretien médical', suivi: true },
    { code: 'contratReevalue', libelle: 'Contrat de soins réévalué le', suivi: true }
  ];
  var CODES = COLONNES.map(function (c) { return c.code; });
  var TRIS = ['patient', 'nom', 'prenom', 'ipp', 'naissance', 'age', 'sexe', 'service', 'chambre', 'entree', 'jours', 'motif', 'situation', 'sortie', 'modeSortie', 'mode', 'medecin1', 'medecin2', 'referents', 'psychologue'];
  // Colonnes calculées à l'instant présent : absentes d'une liste à une date passée
  var ACTUELLES = COLONNES.filter(function (c) { return c.isocont || c.suivi || c.clinique; }).map(function (c) { return c.code; });
  // Couleurs proposées par mode (contrainte : teintes chaudes ; soins libres : vert ; réglables)
  var COULEURS_MODES_DEFAUT = { SDRE: '#b3261e', SDT: '#c25e00', SDTU: '#a14a00', SPI: '#8a4baf', SL: '#2e7d4f', 'SL mineur': '#1f7a6d' };
  var REGLAGE_DEFAUT = { perimetre: 'hospitalises', regroupement: 'aucun', tri: 'patient', sens: 1, coloration: 'aucune',
    colonnes: ['patient', 'ipp', 'service', 'chambre', 'mode', 'medecin1', 'referents'], filtres: { modes: [], medecin: '', referent: '' } };
  // Affichages fournis par défaut (modifiables par l'administrateur) ; « Isolement et contention » reprend les colonnes
  // utiles au suivi des mesures
  var VUES_FOURNIES = [
    // Colonnes demandées par le porteur le 22 décembre 2026 (0.138.0)
    { id: 'service', nom: 'Liste du service', services: [], roles: [], reglage: { perimetre: 'hospitalises', regroupement: 'aucun', tri: 'chambre', sens: 1, coloration: 'aucune', colonnes: ['chambre', 'nom', 'prenom', 'sexe', 'naissance', 'entree', 'jours', 'motif', 'mode', 'medecin1', 'medecin2', 'referents', 'situation', 'service'], filtres: {} } },
    { id: 'standard', nom: 'Patients hospitalisés', services: [], roles: [], reglage: REGLAGE_DEFAUT },
    { id: 'chambres', nom: 'Par chambre', services: [], roles: [], reglage: { perimetre: 'hospitalises', regroupement: 'chambre', tri: 'chambre', sens: 1, coloration: 'ligne', colonnes: ['patient', 'chambre', 'mode', 'medecin1', 'referents', 'psychologue'], filtres: {} } },
    { id: 'isocont', nom: 'Isolement et contention', services: [], roles: [], reglage: { perimetre: 'recents', regroupement: 'aucun', tri: 'mode', sens: 1, coloration: 'texte', colonnes: ['patient', 'ipp', 'service', 'mode', 'mesuresEnCours', 'cumuls', 'vigilance'], filtres: {} } }
  ];

  function hex(c) { return /^#[0-9a-fA-F]{6}$/.test(c || '') ? String(c).toLowerCase() : null; }
  function texte(v, n) { return String(v === undefined || v === null ? '' : v).trim().slice(0, n || 80); }

  function largeurs(m) {
    var r = {};
    if (m && typeof m === 'object' && !Array.isArray(m)) Object.keys(m).forEach(function (k) { var n = Math.round(+m[k]); if ((CODES.indexOf(k) >= 0 || /^c:[a-z][a-z0-9-]{1,30}$/.test(k)) && isFinite(n) && n >= 40 && n <= 800) r[k] = n; });
    return r;
  }
  /** Titres de colonnes choisis (0.138.0) : { code: titre }, 40 caractères ; un titre vide reprend le titre d'origine. */
  function libelles(m) {
    var r = {};
    if (m && typeof m === 'object' && !Array.isArray(m)) Object.keys(m).forEach(function (k) { var t = texte(m[k], 40); if (t && (CODES.indexOf(k) >= 0 || /^c:[a-z][a-z0-9-]{1,30}$/.test(k))) r[k] = t; });
    return r;
  }
  /** Réglage d'un affichage, validé (valeurs inconnues remplacées par celles par défaut). */
  function reglage(r) {
    r = r || {};
    var f = r.filtres || {};
    // Colonnes des données complémentaires de la fiche : « c:<identifiant> » (0.13.0)
    var cols = Array.isArray(r.colonnes) ? r.colonnes.filter(function (c, i, t) { return (CODES.indexOf(c) >= 0 || /^c:[a-z][a-z0-9-]{1,30}$/.test(c)) && t.indexOf(c) === i; }) : REGLAGE_DEFAUT.colonnes.slice();
    var fc = {};
    Object.keys(f.complements || {}).forEach(function (k) { if (/^[a-z][a-z0-9-]{1,30}$/.test(k) && String(f.complements[k] || '')) fc[k] = String(f.complements[k]).slice(0, 60); });
    // Le patient reste toujours identifiable : colonne « Patient » ou colonne « Nom »
    if (cols.indexOf('patient') < 0 && cols.indexOf('nom') < 0) cols.unshift('patient');
    return {
      perimetre: PERIMETRES[r.perimetre] ? r.perimetre : 'hospitalises',
      regroupement: REGROUPEMENTS[r.regroupement] ? r.regroupement : 'aucun',
      tri: TRIS.indexOf(r.tri) >= 0 ? r.tri : 'patient', sens: r.sens === -1 ? -1 : 1,
      coloration: COLORATIONS[r.coloration] ? r.coloration : 'aucune',
      colonnes: cols,
      filtres: { modes: Array.isArray(f.modes) ? f.modes.map(function (m) { return texte(m, 20); }).filter(Boolean) : [], medecin: texte(f.medecin), referent: texte(f.referent), complements: fc },
      // Largeur des colonnes réglée (0.20.0) : { code: pixels de 40 à 800 }, gardée avec l'affichage
      largeurs: largeurs(r.largeurs),
      libelles: libelles(r.libelles)
    };
  }

  function vuesDuService(l) { return (Array.isArray(l) ? l : []).filter(function (v) { return v && v.id && texte(v.nom); }).slice(0, 20).map(function (v) { return { id: texte(v.id, 40), nom: texte(v.nom, 60), reglage: reglage(v.reglage) }; }); }
  /** Contrat `reglages.cadre` : le cadre ne change que les affichages de ses services (`vuesServices`), rien d'autre. */
  function controlerCadre(avant, apres, auteur) {
    var roles = (auteur && auteur.roles) || [], svs = (auteur && auteur.services) || [];
    if (roles.indexOf('ADMIN') >= 0) return true;
    if (roles.indexOf('CADRE') < 0 || !apres || typeof apres !== 'object' || Array.isArray(apres)) return false;
    avant = avant || {};
    function pareil(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    var a = avant.vuesServices || {}, b = apres.vuesServices || {};
    if (typeof b !== 'object' || Array.isArray(b)) return false;
    return Object.keys(Object.assign({}, avant, apres)).every(function (k) { return k === 'vuesServices' || pareil(avant[k], apres[k]); }) &&
      Object.keys(Object.assign({}, a, b)).every(function (k) { return pareil(a[k], b[k]) || svs.indexOf(k) >= 0; });
  }
  /** Réglages de la liste (`config.patientsListe`), validés à la lecture. */
  function options(config) {
    var o = (config && config.patientsListe) || {}, couleurs = {};
    Object.keys(COULEURS_MODES_DEFAUT).concat(Object.keys(o.couleursModes || {})).forEach(function (k) { couleurs[k] = hex((o.couleursModes || {})[k]) || COULEURS_MODES_DEFAUT[k] || '#545c57'; });
    var vues = Array.isArray(o.vues) && o.vues.length ? o.vues : VUES_FOURNIES, vs = {};
    Object.keys(o.vuesServices && typeof o.vuesServices === 'object' ? o.vuesServices : {}).forEach(function (sv) { var l = vuesDuService(o.vuesServices[sv]); if (l.length) vs[sv] = l; });
    return {
      joursRecents: o.joursRecents >= 1 && o.joursRecents <= 90 ? Math.round(o.joursRecents) : 7,
      couleursModes: couleurs,
      vuesServices: vs,
      vues: vues.filter(function (v) { return v && v.id && texte(v.nom); }).map(function (v) {
        return { id: texte(v.id, 40), nom: texte(v.nom), services: Array.isArray(v.services) ? v.services.slice() : [], roles: Array.isArray(v.roles) ? v.roles.slice() : [], reglage: reglage(v.reglage) };
      })
    };
  }

  /**
   * Affichages par défaut proposés à un agent : ceux réglés pour l'un de ses services (ou tous) et l'un de ses métiers
   * (ou tous), dans l'ordre de l'administrateur. Le premier est ouvert par défaut.
   */
  function vuesPour(config, services, roles) {
    var o = options(config), propres = [];
    // Affichages réglés par le cadre pour un service (0.138.0) : proposés en premier à ses agents
    (services || []).forEach(function (s) { (o.vuesServices[s] || []).forEach(function (v) { propres.push(Object.assign({ services: [s], roles: [], duService: s }, v)); }); });
    return propres.concat(o.vues.filter(function (v) {
      var okS = !v.services.length || v.services.some(function (s) { return (services || []).indexOf(s) >= 0; });
      var okR = !v.roles.length || v.roles.some(function (r) { return (roles || []).indexOf(r) >= 0; });
      return okS && okR;
    }));
  }

  // ------------------------------------------------------------ Lignes
  function jour(t) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dernierSejour(p) { var s = (p && p.sejours) || []; return s.length ? s[s.length - 1] : null; }
  function sejourEnCours(p) { var s = (p && p.sejours) || [], r = null; s.forEach(function (x) { if (!x.sortie) r = x; }); return r; }
  function modeActuel(p) { return p && p.modes && p.modes.length ? p.modes[p.modes.length - 1].mode : ''; }
  function age(naissance, maintenant) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(naissance || '');
    if (!m) return null;
    var d = new Date(maintenant), a = d.getFullYear() - +m[1];
    if (d.getMonth() + 1 < +m[2] || (d.getMonth() + 1 === +m[2] && d.getDate() < +m[3])) a--;
    return a;
  }
  /**
   * Situation d'un patient : 'hospitalise' (séjour en cours, ou fiche sans séjour connu), 'recent' (sorti depuis moins de
   * `jours` jours), 'sorti'. Une fiche sans séjour (saisie avant l'import de la liste du DPI) compte comme hospitalisée.
   */
  function situation(p, maintenant, jours) {
    if (sejourEnCours(p)) return 'hospitalise';
    var d = dernierSejour(p);
    if (!d) return 'hospitalise';
    return d.sortie && d.sortie >= jour(maintenant - jours * 864e5) ? 'recent' : 'sorti';
  }
  function serviceDe(p) { var s = sejourEnCours(p) || dernierSejour(p); return (s && s.service) || p.service || ''; }
  function chambreDe(p) { var s = sejourEnCours(p) || dernierSejour(p); return s ? { chambre: s.chambre || '', lit: s.lit || '' } : { chambre: '', lit: '' }; }
  function nomComplet(p) { return ((p.nom || '') + ' ' + (p.prenom || '')).trim(); }
  /** Comparaison « naturelle » des chambres (2 avant 10, 12A après 12). */
  function compNaturel(a, b) {
    var x = String(a || ''), y = String(b || '');
    if (!x && y) return 1; if (x && !y) return -1;
    return x.localeCompare(y, 'fr', { numeric: true, sensitivity: 'base' });
  }

  /** Jours d'hospitalisation : J0 le jour de l'entrée ; jusqu'à la sortie pour un séjour terminé. */
  function joursDepuis(entree, jusque) {
    var a = /^(\d{4})-(\d{2})-(\d{2})/.exec(entree || ''), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(jusque || '');
    if (!a || !b) return null;
    var n = Math.round((Date.UTC(+b[1], b[2] - 1, +b[3]) - Date.UTC(+a[1], a[2] - 1, +a[3])) / 864e5);
    return n < 0 ? null : n;
  }
  function modeAu(p, ms) { var r = ''; ((p && p.modes) || []).forEach(function (m) { if (m.date <= ms) r = m.mode; }); return r; }
  function noms(p) { return ((p.referents) || []).map(function (x) { return x.nom; }).join(', '); }
  function ligneDe(p, sc, ch, sit, maintenant, mode) {
    var entree = (sc && sc.entree) || '', sortie = (sc && sc.sortie) || '';
    return { p: p, sejour: sc || null, situation: sit, service: (sc && sc.service) || p.service || '', chambre: ch.chambre, lit: ch.lit, entree: entree, sortie: sortie, modeSortie: (sc && sc.modeSortie) || '', destination: (sc && sc.destination) || '',
      jours: joursDepuis(entree, sortie || jour(maintenant)), mode: mode, age: age(p.naissance, maintenant) };
  }
  /** Tri des lignes par une colonne ; `c` : { nomMedecin, motif(l), situation(l) } pour les valeurs lues ailleurs. */
  function trier(ls, code, sens, c) {
    c = c || {};
    var nm = typeof c.nomMedecin === 'function' ? c.nomMedecin : function (x) { return x || ''; };
    var cle = {
      patient: function (l) { return nomComplet(l.p); }, nom: function (l) { return l.p.nom || ''; }, prenom: function (l) { return l.p.prenomUtilise || l.p.prenom || ''; }, ipp: function (l) { return l.p.ipp || ''; }, naissance: function (l) { return l.p.naissance || ''; },
      age: function (l) { return l.age === null ? '' : String(l.age); }, sexe: function (l) { return l.p.sexe || ''; }, service: function (l) { return l.service; }, chambre: function (l) { return (l.chambre + ' ' + l.lit).trim(); }, entree: function (l) { return l.entree; },
      jours: function (l) { return l.jours === null ? '' : String(l.jours); }, motif: function (l) { return c.motif ? c.motif(l) || '' : ''; }, situation: function (l) { return c.situation ? c.situation(l) || '' : l.situation; },
      sortie: function (l) { return l.sortie; }, modeSortie: function (l) { return l.modeSortie; }, mode: function (l) { return l.mode; }, medecin1: function (l) { return nm(l.p.medecin1); }, medecin2: function (l) { return nm(l.p.medecin2); },
      referents: function (l) { return noms(l.p); }, psychologue: function (l) { return l.p.psychologue || ''; }
    }[code] || function (l) { return nomComplet(l.p); };
    return ls.sort(function (a, b) { return (sens === -1 ? -1 : 1) * compNaturel(cle(a), cle(b)) || compNaturel(nomComplet(a.p), nomComplet(b.p)); });
  }
  /**
   * Séjours terminés entre deux jours (0.138.0, fenêtre « Patients sortis ») : une ligne par séjour, avec la chambre et le
   * service de ce séjour ; triés par date de sortie, les plus récents d'abord (`contexte.tri`, `contexte.sens`).
   */
  function sortis(patients, de, a, contexte) {
    var c = contexte || {}, res = [];
    Object.keys(patients || {}).forEach(function (k) {
      var p = patients[k]; if (!p || p.fusionneDans) return;
      (p.sejours || []).forEach(function (s) {
        if (!s.sortie || s.sortie < de || s.sortie > a || (c.services && c.services.indexOf(s.service || p.service || '') < 0)) return;
        var fin = new Date(s.sortie + 'T23:59').getTime();
        res.push(ligneDe(p, s, { chambre: s.chambre || '', lit: s.lit || '' }, 'sorti', fin, modeAu(p, fin)));
      });
    });
    return trier(res, c.tri || 'sortie', c.tri ? c.sens : -1, c);
  }

  /**
   * Lignes de la liste : fiches des `services` (unité du séjour en cours ou du dernier séjour, sinon service de la fiche),
   * selon le réglage (périmètre, recherche, filtres), triées. Chaque ligne : { p, situation, service, chambre, lit,
   * entree, sortie, mode, age }.
   */
  function lignes(patients, r, contexte) {
    var reg = reglage(r), c = contexte || {}, maintenant = c.maintenant || Date.now(), jours = c.joursRecents || 7, svs = c.services || null;
    var q = String(c.recherche || '').trim().toLowerCase(), f = reg.filtres;
    // Médecins ramenés à leur nom actuel (un ancien nom suit le médecin : liste commune, medecins.js)
    var nm = typeof c.nomMedecin === 'function' ? c.nomMedecin : function (x) { return x || ''; };
    var res = Object.keys(patients || {}).map(function (k) { return patients[k]; }).map(function (p) {
      // Date passée (0.138.0) : `c.fichesAu` = fiches réduites au séjour d'alors (mouvements.js), les autres sont absentes
      if (c.fichesAu) { var fa = c.fichesAu[p.id], sa = fa && fa.sejours[0]; return sa ? ligneDe(p, sa, { chambre: sa.chambre || '', lit: sa.lit || '' }, 'hospitalise', maintenant, modeAu(p, maintenant)) : null; }
      var l = ligneDe(p, sejourEnCours(p) || dernierSejour(p), chambreDe(p), situation(p, maintenant, jours), maintenant, modeActuel(p));
      l.service = serviceDe(p); return l;
    }).filter(function (l) {
      if (!l) return false;
      if (svs && svs.indexOf(l.service) < 0) return false;
      if (reg.perimetre === 'hospitalises' && l.situation !== 'hospitalise') return false;
      if (reg.perimetre === 'recents' && l.situation === 'sorti') return false;
      if (f.modes.length && f.modes.indexOf(l.mode) < 0) return false;
      if (f.medecin && [nm(l.p.medecin1), nm(l.p.medecin2)].indexOf(nm(f.medecin)) < 0) return false;
      if (f.referent && !(l.p.referents || []).some(function (x) { return x.nom === f.referent; }) && l.p.psychologue !== f.referent) return false;
      var ko = Object.keys(f.complements || {}).some(function (k) {
        var v = (l.p.complements || {})[k], w = f.complements[k];
        if (w === '(vide)') return v !== undefined && v !== null && v !== '';
        if (w === 'oui' || w === 'non') return v !== (w === 'oui');
        return String(v === undefined || v === null ? '' : (typeof v === 'object' ? v.nom : v)) !== w;
      });
      if (ko) return false;
      if (q && (nomComplet(l.p) + ' ' + (l.p.nomNaissance || '') + ' ' + (l.p.ipp || '') + ' ' + l.chambre).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return reg.regroupement === 'chambre' ? trier(res, 'chambre', 1, c) : trier(res, reg.tri, reg.sens, c);
  }

  /** Lignes groupées par chambre (affichage par chambre) : [{ chambre, lignes }], chambres sans numéro en dernier. */
  function parChambre(ls) {
    var g = [], index = {};
    ls.forEach(function (l) { var k = l.chambre || ''; if (!index.hasOwnProperty(k)) { index[k] = g.length; g.push({ chambre: k, lignes: [] }); } g[index[k]].lignes.push(l); });
    return g;
  }

  return { PERIMETRES: PERIMETRES, REGROUPEMENTS: REGROUPEMENTS, COLORATIONS: COLORATIONS, COLONNES: COLONNES, TRIS: TRIS,
    COULEURS_MODES_DEFAUT: COULEURS_MODES_DEFAUT, REGLAGE_DEFAUT: REGLAGE_DEFAUT, VUES_FOURNIES: VUES_FOURNIES,
    ACTUELLES: ACTUELLES, sortis: sortis, trier: trier, joursDepuis: joursDepuis, controlerCadre: controlerCadre, noms: noms,
    reglage: reglage, options: options, vuesPour: vuesPour, lignes: lignes, parChambre: parChambre, situation: situation, modeActuel: modeActuel, age: age, compNaturel: compNaturel };
});
