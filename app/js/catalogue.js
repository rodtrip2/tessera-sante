// SPDX-License-Identifier: EUPL-1.2
/*
 * Catalogue des modules (0.129.0, point 6 du porteur, 20 décembre 2026 : « uniquement pour des modules gratuits »).
 *
 * Le catalogue est une page publiée par le projet (…/catalogue/), avec sa liste `catalogue.json` : modules d'autres
 * développeurs relus par le projet, gratuits et sous licence libre, avec l'empreinte de chacun de leurs fichiers.
 * Tessera ne s'y connecte jamais : l'administrateur télécharge les fichiers d'un module et la liste, puis les choisit
 * dans « Modules installés ». Tessera compare alors les empreintes : module référencé au catalogue, version
 * différente, version retirée (avec son motif), ou module absent du catalogue.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).catalogue = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MOTIF_ID = /^[a-z][a-z0-9-]{1,30}$/;
  var MOTIF_IDENTIFIANT = /^[a-z0-9][a-z0-9.-]{2,80}\/[a-z][a-z0-9-]{1,30}$/;
  var MOTIF_VERSION = /^\d+\.\d+\.\d+$/;
  var MOTIF_NOM = /^(module\.json|(module|ui)-[a-z][a-z0-9-]{1,30}\.js)$/;
  var MOTIF_INTEGRITE = /^sha256-[A-Za-z0-9+/]{43}=$/;
  var MOTIF_CHEMIN = /^[A-Za-z0-9._/-]{1,200}$/;

  function texte(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''; }

  /**
   * Liste du catalogue lue et contrôlée (texte JSON ou objet). Lève une erreur si ce n'est pas une liste de catalogue ;
   * les entrées mal formées sont écartées et comptées (`ecartees`).
   */
  function lire(brut) {
    var c = brut;
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { throw new Error('Liste du catalogue illisible (JSON) : ' + e.message); } }
    if (!c || typeof c !== 'object' || c.format !== 1 || !Array.isArray(c.modules)) throw new Error('Ce fichier n’est pas la liste du catalogue des modules (catalogue.json, format 1).');
    var ecartees = 0, vus = {};
    var modules = c.modules.map(function (m) {
      if (!m || !MOTIF_ID.test(String(m.id)) || !MOTIF_IDENTIFIANT.test(String(m.identifiant)) || vus[m.identifiant] || m.gratuit !== true || !Array.isArray(m.versions)) { ecartees++; return null; }
      vus[m.identifiant] = 1;
      var versions = m.versions.map(function (v) {
        if (!v || !MOTIF_VERSION.test(String(v.version)) || !Array.isArray(v.fichiers) || !v.fichiers.length) return null;
        var fichiers = v.fichiers.filter(function (f) { return f && MOTIF_NOM.test(String(f.nom)) && MOTIF_INTEGRITE.test(String(f.integrite)) && MOTIF_CHEMIN.test(String(f.chemin)) && String(f.chemin).indexOf('..') < 0; })
          .map(function (f) { return { nom: f.nom, chemin: f.chemin, integrite: f.integrite }; });
        if (fichiers.length !== v.fichiers.length) return null;
        return { version: v.version, socle: MOTIF_VERSION.test(String(v.socle)) ? v.socle : '', ajouteLe: texte(v.ajouteLe, 10), fichiers: fichiers,
          etat: v.etat === 'retire' ? 'retire' : 'publie', motif: texte(v.motif, 300) };
      }).filter(Boolean);
      if (!versions.length) { ecartees++; return null; }
      return { id: m.id, identifiant: m.identifiant, libelle: texte(m.libelle, 80) || m.id, description: texte(m.description, 600), auteur: texte(m.auteur, 120),
        licence: texte(m.licence, 40), depot: texte(m.depot, 200), exemple: m.exemple === true, gratuit: true, versions: versions };
    }).filter(Boolean);
    return { nom: texte(c.nom, 120) || 'Catalogue des modules', misAJour: texte(c.misAJour, 10), modules: modules, ecartees: ecartees };
  }

  /** Mêmes scripts (nom et empreinte) ; la fiche « module.json » n'entre pas dans la comparaison (non exécutée). */
  function memesFichiers(a, b) {
    var sc = function (l) { return (l || []).filter(function (f) { return f.nom !== 'module.json'; }); };
    a = sc(a); b = sc(b);
    var x = a.map(function (f) { return f.nom + '|' + f.integrite; }).sort(), y = b.map(function (f) { return f.nom + '|' + f.integrite; }).sort();
    return x.length === y.length && x.every(function (v, i) { return v === y[i]; });
  }
  /**
   * Situation d'un module (identifiant unique de sa fiche, fichiers avec leur empreinte) au regard du catalogue :
   * { etat: 'reference' | 'retire' | 'differente' | 'absent', module, version, derniere, texte }.
   * - reference : mêmes fichiers qu'une version publiée ;
   * - retire : mêmes fichiers qu'une version retirée du catalogue (motif donné) ;
   * - differente : module connu du catalogue, mais fichiers différents de toutes ses versions (modifiés, ou version
   *   non publiée) ;
   * - absent : module inconnu du catalogue.
   */
  function situation(cat, identifiant, fichiers) {
    var m = cat && (cat.modules || []).filter(function (x) { return x.identifiant === identifiant; })[0];
    if (!m) return { etat: 'absent', texte: 'Absent du catalogue : module non relu par le projet Tessera Santé (relecture par l’établissement).' };
    var publiees = m.versions.filter(function (v) { return v.etat === 'publie'; }), derniere = publiees[publiees.length - 1] || null;
    var v = m.versions.filter(function (x) { return memesFichiers(x.fichiers, fichiers); })[0];
    if (!v) return { etat: 'differente', module: m, derniere: derniere, texte: 'Fichiers différents de ceux du catalogue (« ' + m.libelle + ' ») : module modifié ou version non publiée.' + (derniere ? ' Dernière version publiée : ' + derniere.version + '.' : '') };
    if (v.etat === 'retire') return { etat: 'retire', module: m, version: v, derniere: derniere, texte: 'Version ' + v.version + ' retirée du catalogue' + (v.motif ? ' : ' + v.motif : '') + '.' + (derniere ? ' Version publiée : ' + derniere.version + '.' : '') };
    return { etat: 'reference', module: m, version: v, derniere: derniere, texte: 'Référencé au catalogue : version ' + v.version + ', fichiers identiques à ceux relus par le projet.' + (derniere && derniere.version !== v.version ? ' Version plus récente publiée : ' + derniere.version + '.' : '') };
  }

  return { lire: lire, situation: situation, memesFichiers: memesFichiers };
});
