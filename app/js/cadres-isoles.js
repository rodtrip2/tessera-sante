// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — cadre isolé des modules (0.121.0, choix du porteur du 15 décembre 2026 : les modules ajoutés hors des modules
 * officiels sont isolés par défaut ; feu vert du 19 décembre 2026). Logique sans interface, testable sous Node.
 *
 * Un module isolé s'exécute dans une page à part (cadre-module.html), chargée dans un cadre que le navigateur coupe de
 * Tessera (attribut sandbox sans « allow-same-origin » : origine distincte). Le module n'y voit ni les clés, ni le
 * coffre, ni les comptes, ni le dossier des données, ni le stockage du poste, ni les autres modules, et ne peut rien
 * envoyer hors du poste (règle de sécurité de la page du cadre : aucune connexion). Il ne parle au socle que par
 * messages : ce fichier dit lesquels sont acceptés, avec quelle permission, et comment classer un incident.
 *
 * Le code exécuté est celui que l'administrateur a approuvé : il est gardé avec l'approbation (journal du socle,
 * signé) et remis au cadre par le socle, qui en revérifie l'empreinte ; aucun fichier n'est lu sur le serveur.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else (root.SIC = root.SIC || {}).cadresIsoles = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  /** Taille maximale d'une donnée transmise par le cadre (saisie, export) : 1 Mo. */
  var MAX_DONNEE = 1024 * 1024;
  var MAX_TEXTE = 2000;
  /** Demandes que le cadre peut adresser au socle, et la permission que chacune exige (null : aucune). */
  var OPERATIONS = {
    enregistrer: null,
    confirmer: null,
    demander: null,
    alerte: null,
    toast: null,
    exporter: 'exporter',
    proposer: null,        // formulaire prérempli d'un autre module (0.124.0) : contrôlé par SIC.modules.peutProposer
    reglage: null          // réglage propre au module, par un administrateur seulement (onglet d'administration, 0.122.0)
  };
  /** Taille maximale des données fournies aux autres modules, toutes ensemble : 4 Mo. */
  var MAX_FOURNI = 4 * MAX_DONNEE;
  /** Directives de la règle de sécurité dont la violation est une tentative de sortie : module suspendu. */
  var DIRECTIVES_SORTIE = ['connect-src', 'img-src', 'media-src', 'font-src', 'frame-src', 'child-src', 'form-action', 'worker-src', 'manifest-src', 'prefetch-src', 'object-src', 'base-uri', 'navigate-to'];
  var NATURES = {
    reseau: 'Tentative de connexion au réseau ou de chargement extérieur',
    sortie: 'Tentative de sortie du cadre isolé (rechargement, autre page)',
    fenetre: 'Tentative d’ouvrir une fenêtre ou un onglet',
    permission: 'Demande hors des permissions accordées',
    regle: 'Règle de sécurité non respectée (code construit à partir d’un texte, HTML interprété…)',
    erreur: 'Accès interdit ou erreur non rattrapée'
  };
  var GRAVES = { reseau: 1, sortie: 1, fenetre: 1 };

  /** Préfixe obligatoire des réglages d'un module isolé : son identifiant en un mot (« pharmacie », « bloc-op » → « blocOp »). */
  function prefixeReglages(id) { return String(id).replace(/-([a-z0-9])/g, function (x, l) { return l.toUpperCase(); }); }
  function texte(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n || MAX_TEXTE) : ''; }
  function estObjet(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  /**
   * Donnée sûre à recevoir du cadre : JSON pur (objets, listes, textes, nombres, booléens, null), taille bornée.
   * Renvoie une copie (jamais l'objet reçu) ou lève une erreur.
   */
  function donneeSure(x, max) {
    var t;
    try { t = JSON.stringify(x); } catch (e) { throw new Error('donnée non transmissible'); }
    if (t === undefined) throw new Error('donnée absente');
    if (t.length > (max || MAX_DONNEE)) throw new Error('donnée trop volumineuse');
    return JSON.parse(t);
  }

  /** Incident signalé par la surveillance du cadre : { nature, grave, detail }. */
  function classerViolation(directive, uri) {
    var d = String(directive || '').toLowerCase(), u = String(uri || '');
    if (DIRECTIVES_SORTIE.indexOf(d) >= 0) return { nature: 'reseau', grave: true, detail: texte(d + ' : ' + u, 300) };
    if (/^script-src/.test(d) && /^(https?|wss?|ftp|data):/i.test(u)) return { nature: 'reseau', grave: true, detail: texte(d + ' : ' + u, 300) };
    return { nature: 'regle', grave: false, detail: texte(d + (u ? ' : ' + u : ''), 300) };
  }
  function incident(nature, detail) {
    if (!NATURES[nature]) nature = 'erreur';
    return { nature: nature, grave: !!GRAVES[nature], detail: texte(detail, 300) };
  }

  /**
   * Message reçu du cadre, contrôlé : { type, ... } ou null s'il est mal formé. Le cadre est d'origine distincte :
   * tout ce qu'il envoie est une donnée à vérifier, jamais une instruction de confiance.
   */
  function lireMessage(m) {
    if (!estObjet(m) || typeof m.type !== 'string') return null;
    switch (m.type) {
      case 'pret': return { type: 'pret' };
      case 'declare': return estObjet(m.descripteur) ? { type: 'declare', descripteur: m.descripteur } : null;
      case 'refus': return { type: 'refus', texte: texte(m.texte, 500) };
      case 'hauteur': return typeof m.px === 'number' && isFinite(m.px) ? { type: 'hauteur', px: Math.max(120, Math.min(20000, Math.round(m.px))) } : null;
      case 'pastille': return { type: 'pastille', n: typeof m.n === 'number' && isFinite(m.n) ? Math.max(0, Math.min(9999, Math.round(m.n))) : 0 };
      case 'informations': return { type: 'informations', liste: (Array.isArray(m.liste) ? m.liste : []).slice(0, 50).filter(estObjet).map(function (i) { return { id: texte(String(i.id || ''), 80), titre: texte(i.titre, 200), detail: texte(i.detail, 500) }; }) };
      case 'resumes': {
        var r = {};
        if (estObjet(m.resumes)) Object.keys(m.resumes).slice(0, 20000).forEach(function (k) { r[texte(k, 120)] = texte(m.resumes[k], 200); });
        return { type: 'resumes', resumes: r };
      }
      case 'fournitures': {
        if (!estObjet(m.valeurs)) return null;
        try { return { type: 'fournitures', valeurs: donneeSure(m.valeurs, MAX_FOURNI) }; } catch (e) { return { type: 'incident', incident: incident('regle', 'données fournies : ' + e.message) }; }
      }
      case 'encarts': {
        try { return { type: 'encarts', aujourdhui: m.aujourdhui === undefined || m.aujourdhui === null ? null : donneeSure(m.aujourdhui, 64 * 1024) }; } catch (e) { return { type: 'incident', incident: incident('regle', 'encart : ' + e.message) }; }
      }
      case 'formation': {
        if (!Array.isArray(m.saisies)) return null;
        try { return { type: 'formation', saisies: donneeSure(m.saisies.slice(0, 500), MAX_DONNEE) }; } catch (e) { return { type: 'incident', incident: incident('regle', 'jeu de formation : ' + e.message) }; }
      }
      case 'resultat':
        if (!(m.n >= 1)) return null;
        try { return { type: 'resultat', n: Math.round(m.n), ok: !!m.ok, valeur: m.ok ? donneeSure(m.valeur === undefined ? null : m.valeur) : null, erreur: texte(m.erreur, 300) }; }
        catch (e) { return { type: 'resultat', n: Math.round(m.n), ok: false, valeur: null, erreur: e.message }; }
      case 'incident': return estObjet(m.incident) ? { type: 'incident', incident: m.incident.directive !== undefined ? classerViolation(m.incident.directive, m.incident.uri) : incident(m.incident.nature, m.incident.detail) } : null;
      case 'appel':
        if (!(m.n >= 1) || typeof m.op !== 'string') return null;
        return { type: 'appel', n: Math.round(m.n), op: m.op, args: Array.isArray(m.args) ? m.args.slice(0, 6) : [] };
      default: return null;
    }
  }

  /**
   * Contrôle d'une demande du cadre : { ok: true, args } ou { ok: false, incident }. `ctx` : { id, types (saisies du
   * module), permis(perm), reglages (clés de ses réglages), admin (l'agent est administrateur) }.
   */
  function controlerAppel(appel, ctx) {
    if (!Object.prototype.hasOwnProperty.call(OPERATIONS, appel.op)) return { ok: false, incident: incident('permission', 'opération inconnue : ' + texte(appel.op, 60)) };
    var perm = OPERATIONS[appel.op];
    if (perm && !ctx.permis(perm)) return { ok: false, incident: incident('permission', 'permission « ' + perm + ' » non accordée') };
    var a = appel.args;
    try {
      switch (appel.op) {
        case 'enregistrer':
          if (ctx.types.indexOf(a[0]) < 0) return { ok: false, incident: incident('permission', 'saisie d’un type étranger au module : ' + texte(String(a[0]), 60)) };
          var data = donneeSure(a[1]);
          if (!estObjet(data)) throw new Error('saisie : objet attendu');
          return { ok: true, args: [a[0], data] };
        case 'exporter':
          var nom = texte(String(a[0] || ''), 120).replace(/[\\/:*?"<>|]/g, '_');
          if (!/\.(csv|txt|json|ics)$/i.test(nom)) throw new Error('export : fichier .csv, .txt, .json ou .ics attendu');
          if (typeof a[1] !== 'string' || a[1].length > MAX_DONNEE) throw new Error('export : texte attendu (1 Mo au plus)');
          return { ok: true, args: [nom, a[1]] };
        case 'reglage':
          if (!ctx.admin) return { ok: false, incident: incident('permission', 'réglage demandé par un agent qui n’est pas administrateur') };
          if ((ctx.reglages || []).indexOf(a[0]) < 0 || String(a[0]).indexOf(prefixeReglages(ctx.id)) !== 0) return { ok: false, incident: incident('permission', 'réglage étranger au module : ' + texte(String(a[0]), 60)) };
          return { ok: true, args: [a[0], donneeSure(a[1] === undefined ? null : a[1], 64 * 1024)] };
        case 'proposer':
          if (!/^[a-z][a-z0-9-]{1,30}\.[A-Za-z][A-Za-z0-9]{1,40}$/.test(String(a[0] || ''))) throw new Error('formulaire : nom attendu');
          var v = donneeSure(a[1] === undefined ? {} : a[1], 64 * 1024);
          if (!estObjet(v)) throw new Error('formulaire : valeurs attendues');
          return { ok: true, args: [a[0], v] };
        case 'confirmer': case 'alerte': case 'toast':
          return { ok: true, args: [texte(a[0], 500)] };
        case 'demander':
          return { ok: true, args: [texte(a[0], 500), texte(a[1], 500)] };
      }
    } catch (e) { return { ok: false, erreur: e.message }; }
    return { ok: false, erreur: 'opération refusée' };
  }

  // ------------------------------------------------------------ Descripteur du module (données seulement)
  var MOTIF_TYPE = /^[A-Z][A-Z0-9_]{1,60}$/;
  /**
   * Erreurs d'un descripteur envoyé par le cadre (ce que le module a déclaré, réduit à des données), comparé à la fiche
   * approuvée. Un module isolé ne déclare pas de clés propres ; les données qu'il fournirait aux autres modules ne sont pas
   * encore servies (étape suivante) : les modules qui les attendent les voient absentes.
   */
  function verifierDescripteur(d, fiche, P) {
    var err = [];
    if (!estObjet(d)) return ['descripteur absent'];
    if (!fiche || d.id !== fiche.id) err.push('identifiant différent de la fiche approuvée');
    if (d.contrat !== 3) err.push('format de contrat 3 attendu');
    if (P && fiche) { var ec = P.comparer(fiche, d); if (ec.length) err.push('le module n’annonce pas ce que dit sa fiche approuvée (' + ec.join(', ') + ')'); }
    if (!Array.isArray(d.types) || !d.types.length || d.types.some(function (t) { return !MOTIF_TYPE.test(String(t)); })) err.push('types de saisie invalides');
    if (!estObjet(d.droitsParRole)) err.push('droits par rôle absents');
    if (!Array.isArray(d.acces)) err.push('accès absents');
    if (!Array.isArray(d.onglets) || !d.onglets.length) err.push('au moins un onglet');
    // Clés propres (0.123.0, choix du porteur du 19 décembre 2026) : seulement déclarées sans code, une par service
    var dc = d.cles;
    if (dc && !(estObjet(dc) && dc.par === 'service' && typeof dc.prefixe === 'string')) err.push('clés propres : dans un cadre isolé, seulement « une clé par service » déclarée sans code ({ par: \'service\', prefixe })');
    if (Array.isArray(d.formulaires) && d.formulaires.length) err.push('formulaires proposés par d’autres modules : un module isolé ne peut pas encore en accepter');
    var pr = prefixeReglages(d.id);
    Object.keys(estObjet(d.reglages) ? d.reglages : {}).forEach(function (k) { if (k.indexOf(pr) !== 0) err.push('réglage « ' + texte(k, 60) + ' » : il doit commencer par « ' + pr + ' »'); });
    (Array.isArray(d.fournitures) ? d.fournitures : []).forEach(function (f) { if (!estObjet(f) || String(f.nom).indexOf(d.id + '.') !== 0) err.push('donnée fournie « ' + texte(String(f && f.nom), 60) + ' » : elle doit commencer par « ' + d.id + '. »'); });
    if (dc && !(d.permissions || []).some(function (p) { return p && p.id === 'cles-propres'; })) err.push('clés propres : permission « cles-propres » à demander');
    return err;
  }

  /**
   * Ce que le module a déclaré, réduit à des données (calculé dans le cadre, cadre/hote.js) : le socle n'exécute
   * aucune fonction du module. `roles` : codes des rôles, pour relever les droits par défaut de chacun.
   */
  function descripteur(c, roles) {
    var parRole = {};
    roles.forEach(function (r) { parRole[r] = c.saisies.types.filter(function (t) { try { return c.droits.peut([r], t, {}); } catch (e) { return false; } }); });
    var j = (c.interface && c.interface.journal) || {}, libelles = {};
    c.saisies.types.forEach(function (t) { try { libelles[t] = String((j.libelleType && j.libelleType(t)) || t); } catch (e) { libelles[t] = t; } });
    var cons = [].concat(c.conservation || [])[0], itf = c.interface || {}, admin = [];
    try { if (itf.admin && typeof itf.admin.onglets === 'function') admin = (itf.admin.onglets(false) || []).map(function (o) { return { code: String(o[0]), libelle: String(o[1]) }; }); } catch (e) { admin = []; }
    return {
      id: c.id, libelle: c.libelle, version: c.version, contrat: c.contrat, identifiant: c.identifiant, auteur: c.auteur, licence: c.licence, depot: c.depot,
      dessin: c.dessin, theme: c.theme, groupes: c.groupes, epingle: c.epingle,
      acces: (c.acces || []).map(function (a) { return { code: a.code, libelle: a.libelle, types: a.types.slice() }; }),
      droitsParRole: parRole, types: c.saisies.types.slice(), libelles: libelles,
      onglets: c.vues.onglets.map(function (o) { return { code: o.code, libelle: o.libelle }; }),
      permissions: c.permissions, dependances: c.dependances,
      avis: (c.avis || []).map(function (a) { return { code: a.code, libelle: a.libelle, categorie: a.categorie, interlocuteurs: a.interlocuteurs, description: a.description, ou: a.ou, masquerModule: !!a.masquerModule }; }),
      conservation: cons ? { categorie: cons.categorie, libelle: cons.libelle, objets: cons.objets, duree: cons.duree ? { libelle: cons.duree.libelle, depart: cons.duree.depart } : undefined } : undefined,
      reglages: c.reglages.defaut,
      fournitures: (c.fournitures || []).map(function (f) { return { nom: f.nom, version: f.version, libelle: f.libelle, niveau: f.niveau, champs: Array.isArray(f.champs) ? f.champs.slice() : undefined }; }),
      admin: admin,
      formulaires: (c.formulaires || []).map(function (f) { return { nom: f.nom, version: f.version }; }),
      encarts: ['aujourdhui', 'patient'].filter(function (l) { return itf.encarts && typeof itf.encarts[l] === 'function'; }),
      droitAcces: typeof itf.droitAcces === 'function',
      cles: c.cles ? (c.cles.declaration ? { par: c.cles.declaration.par, prefixe: c.cles.declaration.prefixe } : true) : null
    };
  }

  /**
   * Contrat tenu par le socle pour un module isolé (« mandataire ») : uniquement des données et des fonctions du socle ;
   * aucune fonction du module ne s'exécute dans la page de Tessera. `dep` : { Droits, M, fourni(nom, options) (copie
   * calculée par le cadre), formation() (jeu fictif calculé par le cadre) }.
   */
  function contratMandataire(d, dep) {
    var types = d.types.slice(), id = d.id, prefixe = String(id).toUpperCase().replace(/-/g, '_') + '_';
    var acces = (d.acces || []).filter(estObjet).map(function (a) { return { code: texte(a.code, 60), libelle: texte(a.libelle, 200), types: (a.types || []).filter(function (t) { return types.indexOf(t) >= 0; }) }; });
    var parRole = {};
    Object.keys(d.droitsParRole).forEach(function (r) { if (/^[A-Z][A-Z0-9_]{1,30}$/.test(r)) parRole[r] = (d.droitsParRole[r] || []).filter(function (t) { return types.indexOf(t) >= 0; }); });
    var D = dep.Droits.creer({
      roles: dep.M.ROLES, rolesDeService: dep.M.ROLES_DE_SERVICE, acces: acces, typesAdmin: types.slice(), rolesFournis: dep.M.ROLES_FOURNIS,
      droits: parRole, ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: id, rolesEncadrement: ['CADRE'],
      lireAcces: function (r) { return r.accesModules ? r.accesModules[id] : undefined; }, appartenance: 'acces'
    });
    function cibles(st, e) { var sv = e && e.data && e.data.service; return typeof sv === 'string' && sv ? [sv] : []; }
    var conservation = estObjet(d.conservation) ? { categorie: texte(d.conservation.categorie, 40), libelle: texte(d.conservation.libelle, 120), objets: estObjet(d.conservation.objets) ? d.conservation.objets : {},
      duree: estObjet(d.conservation.duree) ? { libelle: texte(d.conservation.duree.libelle, 120), depart: texte(d.conservation.duree.depart, 120) } : undefined } : undefined;
    var c = {
      id: id, libelle: texte(d.libelle, 80), version: d.version, contrat: 3, identifiant: d.identifiant, auteur: texte(d.auteur, 120), licence: d.licence, depot: texte(d.depot, 300),
      dessin: Array.isArray(d.dessin) ? d.dessin.slice(0, 20) : ['M4 4h16v16H4z'], theme: d.theme, groupes: d.groupes, epingle: d.epingle,
      permissions: d.permissions, dependances: d.dependances, avis: Array.isArray(d.avis) ? d.avis : [],
      acces: acces, droits: D,
      saisies: { types: types.filter(function (t) { return t.indexOf(prefixe) === 0; }), champ: function () { return null; }, cibles: cibles, services: cibles,
        reduire: function (evts) { return { evts: (evts || []).filter(function (e) { return types.indexOf(e.type) >= 0 || e.type === 'ANNULATION'; }) }; } },
      reglages: { defaut: estObjet(d.reglages) ? donneeSure(d.reglages, 64 * 1024) : {}, groupes: [], exclus: [] },
      vues: { onglets: d.onglets.filter(estObjet).map(function (o) { return { code: texte(o.code, 40), libelle: texte(o.libelle, 80) }; }) },
      migrations: [],
      fournitures: (Array.isArray(d.fournitures) ? d.fournitures : []).filter(function (f) { return estObjet(f) && String(f.nom).indexOf(id + '.') === 0 && f.version >= 1; }).map(function (f) {
        var nom = texte(f.nom, 80), x = { nom: nom, version: Math.round(f.version), acces: 'lecture', libelle: texte(f.libelle, 200) || undefined,
          niveau: ['ordinaire', 'sensible', 'clinique'].indexOf(f.niveau) >= 0 ? f.niveau : undefined,
          lire: function (etat, options) { return dep.fourni ? dep.fourni(nom, options || {}) : null; } };
        if (Array.isArray(f.champs)) x.champs = f.champs.slice(0, 60).map(function (k) { return texte(String(k), 60); });
        return x;
      }),
      formation: { generer: function () { return dep.formation ? dep.formation() : []; } },
      isole: true, etablissement: true
    };
    if (conservation) c.conservation = conservation;
    if (estObjet(d.cles) && d.cles.par === 'service') c.cles = { par: 'service', prefixe: texte(d.cles.prefixe, 12) };   // développée par le registre
    return c;
  }

  /**
   * Module suspendu par un incident grave survenu depuis `depuis` (date de l'approbation ou de la réactivation) :
   * l'incident le plus récent, ou null. `evts` : saisies du journal du socle.
   */
  function incidentBloquant(evts, id, depuis) {
    var t0 = Date.parse(depuis || '') || 0, res = null;
    (evts || []).forEach(function (e) {
      if (e && e.type === 'INCIDENT_MODULE' && e.data && e.data.module === id && e.data.grave && Date.parse(e.at) >= t0) res = e;
    });
    return res;
  }
  function incidentsDe(evts, id) { return (evts || []).filter(function (e) { return e && e.type === 'INCIDENT_MODULE' && e.data && e.data.module === id; }); }

  /**
   * Valeur fournie par un module isolé, prise dans la copie calculée par le cadre ({ nom: { service: valeur, '*': … } }) :
   * celle du service demandé, sinon celle de tous ses services. null si absente.
   */
  function valeurFournie(copie, nom, options) {
    var v = estObjet(copie) && estObjet(copie[nom]) ? copie[nom] : null, sv = options && options.service;
    if (!v) return null;
    var r = typeof sv === 'string' && sv && sv !== '*' && Object.prototype.hasOwnProperty.call(v, sv) ? v[sv] : v['*'];
    return r === undefined ? null : JSON.parse(JSON.stringify(r));
  }
  /** Saisies fictives remises par le cadre pour le jeu de formation : seulement des types du module, datées. */
  function saisiesFormation(liste, types) {
    return (Array.isArray(liste) ? liste : []).filter(function (e) { return estObjet(e) && types.indexOf(e.type) >= 0 && estObjet(e.data) && !isNaN(Date.parse(e.at)); })
      .map(function (e) { return { at: new Date(Date.parse(e.at)).toISOString(), type: e.type, data: e.data }; });
  }
  /** Lignes du droit d'accès remises par le cadre : [{ libelle, entete, cellules, motif }] en texte seulement. */
  function lignesDroitAcces(v) {
    return (Array.isArray(v) ? v : []).slice(0, 5000).filter(estObjet).map(function (x) {
      var cel = function (l) { return Array.isArray(l) ? l.slice(0, 40).map(function (c) { return c === null || c === undefined ? '' : texte(String(c), 2000); }) : null; };
      return { libelle: texte(String(x.libelle || ''), 300), cellules: cel(x.cellules) || [], entete: cel(x.entete), motif: ['tiers', 'interne', 'clinique'].indexOf(x.motif) >= 0 ? x.motif : '' };
    });
  }

  return { MAX_DONNEE: MAX_DONNEE, OPERATIONS: OPERATIONS, prefixeReglages: prefixeReglages, valeurFournie: valeurFournie, saisiesFormation: saisiesFormation, lignesDroitAcces: lignesDroitAcces, NATURES: NATURES, donneeSure: donneeSure, classerViolation: classerViolation, incident: incident,
    lireMessage: lireMessage, controlerAppel: controlerAppel, descripteur: descripteur, verifierDescripteur: verifierDescripteur, contratMandataire: contratMandataire,
    incidentBloquant: incidentBloquant, incidentsDe: incidentsDe };
});
