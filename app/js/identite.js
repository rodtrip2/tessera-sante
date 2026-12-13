// SPDX-License-Identifier: EUPL-1.2
/*
 * Identité des patients (lot ANS-4 de l'audit, 0.102.0) : règles de l'identitovigilance reprises du référentiel
 * national d'identitovigilance (RNIV). Fonctions pures, testables sous Node.
 *
 * Décisions du porteur du 13 décembre 2026 :
 *  - le champ « prénom » de la fiche est le premier prénom de naissance ; un « prénom utilisé » s'y ajoute ;
 *  - le matricule INS n'est pas stocké (aucun appel au téléservice INSi) : seul le statut de l'identité l'est
 *    (provisoire, récupérée, validée, qualifiée), avec les attributs « douteuse » et « fictive » ;
 *  - l'affichage selon le RNIV (NOM DE NAISSANCE Prénom, date de naissance, sexe, puis nom utilisé) est un réglage
 *    désactivé par défaut ; l'Agenda garde ses initiales ;
 *  - la création d'une fiche reste libre par défaut, avec les options « IPP obligatoire » et « import du DPI
 *    seulement », qui valent aussi pour la création depuis Isocont ;
 *  - simples réglages de l'établissement (`config.identitePatients`), pas l'onglet « Validations ».
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).identite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Statuts de l'identité (RNIV) : l'ordre va du moins au plus sûr. */
  var STATUTS = {
    provisoire: 'Identité provisoire',
    recuperee: 'Identité récupérée',
    validee: 'Identité validée',
    qualifiee: 'Identité qualifiée'
  };
  var AIDE_STATUTS = {
    provisoire: 'Identité saisie sans vérification sur une pièce d’identité à haut niveau de confiance.',
    recuperee: 'Identité reprise du téléservice INSi, sans vérification sur une pièce d’identité.',
    validee: 'Identité vérifiée sur une pièce d’identité à haut niveau de confiance.',
    qualifiee: 'Identité validée et reprise du téléservice INSi (identité nationale de santé qualifiée).'
  };
  /** Modes de création d'une fiche. */
  var CREATIONS = {
    libre: 'Libre (fiche créée dans Tessera, IPP facultatif)',
    ipp: 'IPP obligatoire à la création',
    import: 'Import de la liste du DPI seulement'
  };
  var SEXES = { F: 'Féminin', M: 'Masculin', I: 'Indéterminé' };

  function txt(v) { return v == null ? '' : String(v).trim(); }
  function norm(s) { return txt(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(fictif\)/gi, '').replace(/[^a-z]/gi, '').toLowerCase(); }

  /** Réglages de l'établissement, validés à la lecture : { affichageRniv, creation }. */
  function options(config) {
    var r = (config && config.identitePatients) || {};
    return { affichageRniv: r.affichageRniv === true, creation: CREATIONS[r.creation] ? r.creation : 'libre' };
  }
  /** Réglages à enregistrer (valeurs connues seulement ; réglages d'origine omis). */
  function normaliser(v) {
    var o = options({ identitePatients: v }), r = {};
    if (o.affichageRniv) r.affichageRniv = true;
    if (o.creation !== 'libre') r.creation = o.creation;
    return r;
  }
  /** Résumé lisible du réglage (export des réglages, journal). */
  function resume(v) {
    var o = options({ identitePatients: v });
    return 'affichage ' + (o.affichageRniv ? 'selon le RNIV' : 'habituel (nom d’usage, prénom)') + ' ; création : ' + CREATIONS[o.creation].toLowerCase();
  }

  /** Statut validé (valeur inconnue : aucun). */
  function statut(v) { return STATUTS[v] ? v : ''; }
  /** Statut lu dans un export du DPI (« Identité qualifiée », « VALI », « Q »…) : code, '' si vide, null si illisible. */
  function lireStatut(v) {
    var s = norm(v).replace(/^identite/, '');
    if (!s) return '';
    if (/^(prov|provisoire|p)$/.test(s)) return 'provisoire';
    if (/^(recup|recuperee|r|reco|recuperer)$/.test(s)) return 'recuperee';
    if (/^(vali|valide|validee|v)$/.test(s)) return 'validee';
    if (/^(qual|qualifie|qualifiee|q|insqualifiee|insq)$/.test(s)) return 'qualifiee';
    return null;
  }

  function jj(d) { return d ? String(d).split('-').reverse().join('/') : ''; }

  /**
   * Libellé du patient. Par défaut : « NOM Prénom » (nom d'usage, comme avant). Affichage RNIV (réglage) :
   * « NOM DE NAISSANCE Prénom, né(e) le JJ/MM/AAAA, sexe », puis le nom utilisé et le prénom utilisé s'ils diffèrent.
   * options : { config } ou { rniv: true } ; { court: true } omet la date de naissance et le sexe.
   */
  function libelle(f, o) {
    f = f || {}; o = o || {};
    var rniv = o.rniv !== undefined ? !!o.rniv : options(o.config).affichageRniv;
    if (!rniv) return ((f.nom || '?') + ' ' + (f.prenom || '')).trim();
    var naiss = txt(f.nomNaissance) || txt(f.nom), r = ((naiss || '?').toUpperCase() + ' ' + txt(f.prenom)).trim();
    if (!o.court) {
      if (f.naissance) r += ', né(e) le ' + jj(f.naissance);
      if (SEXES[f.sexe]) r += ', ' + SEXES[f.sexe].toLowerCase();
    }
    var usage = [];
    if (txt(f.nom) && norm(f.nom) !== norm(naiss)) usage.push(txt(f.nom).toUpperCase());
    if (txt(f.prenomUtilise) && norm(f.prenomUtilise) !== norm(f.prenom)) usage.push(txt(f.prenomUtilise));
    if (usage.length) r += ' — utilisé : ' + usage.join(' ');
    return r;
  }

  /** Attributs à signaler : [{ code, libelle }] (douteuse, fictive). */
  function attributs(f) {
    var r = [];
    if (f && f.identiteDouteuse) r.push({ code: 'douteuse', libelle: 'identité douteuse' });
    if (f && f.identiteFictive) r.push({ code: 'fictive', libelle: 'identité fictive' });
    return r;
  }

  /**
   * Création d'une fiche selon le réglage : erreur si refusée. data : saisie PATIENT ; origine import-* : import du DPI.
   */
  function controlerCreation(data, config) {
    var o = options(config), d = data || {};
    if (o.creation === 'import' && !/^import/.test(d.origine || '')) throw new Error('Les fiches patient se créent par l’import de la liste du dossier patient informatisé (DPI) : réglage de l’établissement (identité des patients).');
    if (o.creation === 'ipp' && !txt(d.ipp)) throw new Error('L’IPP (identifiant permanent du patient) est obligatoire pour créer une fiche : réglage de l’établissement (identité des patients).');
  }
  /** Création permise depuis l'interface (bouton « Nouvelle fiche », « Nouveau patient » d'Isocont). */
  function creationLibre(config) { return options(config).creation !== 'import'; }
  function ippObligatoire(config) { return options(config).creation === 'ipp'; }

  /** Traits stricts comparables (nom de naissance, à défaut nom ; premier prénom ; date de naissance ; sexe ; lieu). */
  function traits(f) {
    return { nom: norm(f.nomNaissance) || norm(f.nom), prenom: norm(txt(f.prenom).split(/[\s,]+/)[0]), naissance: txt(f.naissance), sexe: txt(f.sexe), lieu: norm(f.lieuNaissance) };
  }
  /**
   * Doublons possibles (RNIV) : fiches aux mêmes traits stricts mais aux IPP différents (ou dont l'un manque).
   * Le sexe et le lieu de naissance ne départagent que s'ils sont renseignés des deux côtés. Retourne
   * [{ a, b, raison }] (chaque paire une fois).
   */
  function doublonsTraits(fiches) {
    var liste = Array.isArray(fiches) ? fiches : Object.keys(fiches || {}).map(function (k) { return fiches[k]; }), res = [], groupes = {};
    liste.forEach(function (f) {
      var t = traits(f);
      if (!t.nom || !t.prenom || !t.naissance) return;
      var k = t.nom + '|' + t.prenom + '|' + t.naissance;
      (groupes[k] = groupes[k] || []).push({ f: f, t: t });
    });
    Object.keys(groupes).forEach(function (k) {
      var g = groupes[k];
      for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
        var x = g[i], y = g[j];
        if (x.t.sexe && y.t.sexe && x.t.sexe !== y.t.sexe) continue;
        if (x.t.lieu && y.t.lieu && x.t.lieu !== y.t.lieu) continue;
        var ia = txt(x.f.ipp), ib = txt(y.f.ipp);
        if (ia && ib && ia === ib) continue;   // même IPP : signalé ailleurs (IPP déjà attribué)
        res.push({ a: x.f, b: y.f, raison: ia && ib ? 'mêmes traits d’identité, IPP différents' : 'mêmes traits d’identité, IPP manquant' });
      }
    });
    return res;
  }

  /** Distance d'édition (Levenshtein), plafonnée : au-delà de `max`, renvoie max + 1. */
  function distance(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prec = [], cour;
    for (var j = 0; j <= b.length; j++) prec[j] = j;
    for (var i = 1; i <= a.length; i++) {
      cour = [i]; var mini = i;
      for (var k = 1; k <= b.length; k++) {
        cour[k] = Math.min(prec[k] + 1, cour[k - 1] + 1, prec[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
        if (cour[k] < mini) mini = cour[k];
      }
      if (mini > max) return max + 1;
      prec = cour;
    }
    return prec[b.length];
  }
  function nomsDe(f) { var r = [norm(f.nom), norm(f.nomNaissance)].filter(Boolean); return r.filter(function (x, i) { return r.indexOf(x) === i; }); }
  /**
   * Homonymes parmi les patients présents (RNIV : attribut « homonyme », risque d'erreur d'identité dans le service) :
   * même nom (d'usage ou de naissance) ou nom très proche (une lettre d'écart, noms de 5 lettres ou plus).
   * Retourne { idPatient: [idsDesHomonymes] }.
   */
  function homonymes(fiches) {
    var liste = Array.isArray(fiches) ? fiches : Object.keys(fiches || {}).map(function (k) { return fiches[k]; }), r = {};
    for (var i = 0; i < liste.length; i++) for (var j = i + 1; j < liste.length; j++) {
      var a = liste[i], b = liste[j], na = nomsDe(a), nb = nomsDe(b);
      var proche = na.some(function (x) { return nb.some(function (y) { return x === y || (Math.min(x.length, y.length) >= 5 && distance(x, y, 1) <= 1); }); });
      if (!proche) continue;
      (r[a.id] = r[a.id] || []).push(b.id);
      (r[b.id] = r[b.id] || []).push(a.id);
    }
    return r;
  }

  return { STATUTS: STATUTS, AIDE_STATUTS: AIDE_STATUTS, CREATIONS: CREATIONS, options: options, normaliser: normaliser, resume: resume, statut: statut, lireStatut: lireStatut,
    libelle: libelle, attributs: attributs, controlerCreation: controlerCreation, creationLibre: creationLibre, ippObligatoire: ippObligatoire,
    traits: traits, doublonsTraits: doublonsTraits, distance: distance, homonymes: homonymes };
});
