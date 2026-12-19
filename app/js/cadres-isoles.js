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
    exporter: 'exporter'
  };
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
      case 'incident': return estObjet(m.incident) ? { type: 'incident', incident: m.incident.directive !== undefined ? classerViolation(m.incident.directive, m.incident.uri) : incident(m.incident.nature, m.incident.detail) } : null;
      case 'appel':
        if (!(m.n >= 1) || typeof m.op !== 'string') return null;
        return { type: 'appel', n: Math.round(m.n), op: m.op, args: Array.isArray(m.args) ? m.args.slice(0, 6) : [] };
      default: return null;
    }
  }

  /**
   * Contrôle d'une demande du cadre : { ok: true, args } ou { ok: false, incident }. `ctx` : { id, types (saisies du
   * module), permis(perm) }.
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
    if (d.cles) err.push('clés propres : non disponibles dans un cadre isolé');
    if ((d.permissions || []).some(function (p) { return p && p.id === 'cles-propres'; })) err.push('permission « cles-propres » : non disponible dans un cadre isolé');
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
    var cons = [].concat(c.conservation || [])[0];
    return {
      id: c.id, libelle: c.libelle, version: c.version, contrat: c.contrat, identifiant: c.identifiant, auteur: c.auteur, licence: c.licence, depot: c.depot,
      dessin: c.dessin, theme: c.theme, epingle: c.epingle,
      acces: (c.acces || []).map(function (a) { return { code: a.code, libelle: a.libelle, types: a.types.slice() }; }),
      droitsParRole: parRole, types: c.saisies.types.slice(), libelles: libelles,
      onglets: c.vues.onglets.map(function (o) { return { code: o.code, libelle: o.libelle }; }),
      permissions: c.permissions, dependances: c.dependances,
      avis: (c.avis || []).map(function (a) { return { code: a.code, libelle: a.libelle, categorie: a.categorie, interlocuteurs: a.interlocuteurs, description: a.description, ou: a.ou, masquerModule: !!a.masquerModule }; }),
      conservation: cons ? { categorie: cons.categorie, libelle: cons.libelle, objets: cons.objets, duree: cons.duree ? { libelle: cons.duree.libelle, depart: cons.duree.depart } : undefined } : undefined,
      reglages: c.reglages.defaut,
      fournitures: (c.fournitures || []).map(function (f) { return { nom: f.nom, version: f.version }; }),
      cles: !!c.cles
    };
  }

  /**
   * Contrat tenu par le socle pour un module isolé (« mandataire ») : uniquement des données et des fonctions du socle ;
   * aucune fonction du module ne s'exécute dans la page de Tessera. `dep` : { Droits, M }.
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
      dessin: Array.isArray(d.dessin) ? d.dessin.slice(0, 20) : ['M4 4h16v16H4z'], theme: d.theme, epingle: d.epingle,
      permissions: d.permissions, dependances: d.dependances, avis: Array.isArray(d.avis) ? d.avis : [],
      acces: acces, droits: D,
      saisies: { types: types.filter(function (t) { return t.indexOf(prefixe) === 0; }), champ: function () { return null; }, cibles: cibles, services: cibles,
        reduire: function (evts) { return { evts: (evts || []).filter(function (e) { return types.indexOf(e.type) >= 0 || e.type === 'ANNULATION'; }) }; } },
      reglages: { defaut: estObjet(d.reglages) ? donneeSure(d.reglages, 64 * 1024) : {}, groupes: [], exclus: [] },
      vues: { onglets: d.onglets.filter(estObjet).map(function (o) { return { code: texte(o.code, 40), libelle: texte(o.libelle, 80) }; }) },
      migrations: [], fournitures: [],
      formation: { generer: function () { return []; } },
      isole: true, etablissement: true
    };
    if (conservation) c.conservation = conservation;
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

  return { MAX_DONNEE: MAX_DONNEE, OPERATIONS: OPERATIONS, NATURES: NATURES, donneeSure: donneeSure, classerViolation: classerViolation, incident: incident,
    lireMessage: lireMessage, controlerAppel: controlerAppel, descripteur: descripteur, verifierDescripteur: verifierDescripteur, contratMandataire: contratMandataire,
    incidentBloquant: incidentBloquant, incidentsDe: incidentsDe };
});
