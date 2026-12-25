// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — registre des modules (étape 2 du plan d'architecture, docs/architecture.md § 3).
 * Chaque module déclare son contrat ; le socle (session, coquille, rôles, réglages, formation) ne lit que ce contrat.
 *
 * Contrat d'un module :
 *   identité     id, libelle, version, icone
 *   acces        accès cochables pour les rôles : [{ code, libelle, types }]
 *   droits       fonctions des droits liées aux données du module (droits.js, `creer`)
 *   saisies      { types: [...], champ(e) : champ logique modifié (conflits), reduire(evts) : état reconstitué }
 *   reglages     { defaut, groupes (export des réglages), exclus (jamais exportés) }
 *   vues         { onglets: [{ code, libelle, masquable }] } ; affichage fourni par l'interface du module
 *   migrations   [{ numero, libelle, appliquer }] numérotées, idempotentes
 *   formation    { generer(config) } : saisies fictives du jeu de formation (facultatif)
 *   fournitures  [{ nom, version, champs, acces, publication }] : données lues par d'autres modules
 *   besoins      [{ fourniture, version, obligatoire }] : fournitures attendues d'autres modules
 *   0.114.0 — format et compatibilité : contrat (1 ou 2), socle (version exigée), auteur, licence, depot ; au format 2
 *                (modules d'autres développeurs) : auteur, licence, socle, icône et jeu de démonstration obligatoires,
 *                types de saisie préfixés par l'identifiant (`PHARMACIE_…`)
 *   0.120.0 — format 3 (modules de l'établissement et place de marché) : format 2, plus identifiant unique
 *                (« <éditeur>/<id> »), permissions [{ id, raison, obligatoire }] et dependances { socle, modules, donnees }
 *                à la place de `socle` et `besoins` (permissions.js) ; fournitures : `niveau` (ordinaire, sensible,
 *                clinique) de la permission de les lire
 *   0.113.0 — présentation et intégration déclarées (un module s'ajoute sans modifier le socle) :
 *   dessin       icône : tracés SVG d'un dessin au trait 24 × 24
 *   theme        thème de son onglet d'administration : 'soins', 'organisation' (par défaut) ou 'equipe'
 *   rangAdmin    rang parmi les premiers onglets d'administration (Isocont 1, Patients 2, Agenda 3) ; sans rang : à la suite
 *   groupes      place dans la barre par groupes (groupes-barre.js, 0.130.0) : [{ groupe, rang, libelle, onglets }]
 *   epingle      favoris proposés : { rang, roles } (barre des modules, après « Aujourd'hui »)
 *   cles         clés propres : { prefixes, noms(config, comptes, avecEtat), remise(nom, compte, config, membre) } ; sans
 *                remise, une clé n'est remise qu'aux agents qui ont droit au module ; forme déclarée sans code (0.123.0,
 *                choix du porteur du 19 décembre 2026, seule permise à un module isolé) : { par: 'service', prefixe: 'ph-' },
 *                une clé par service (`<prefixe>s.<service>`), remise aux agents du service qui ont droit au module et
 *                aux rôles qui voient tous les services ;
 *                chaque saisie qui porte `data.service` est rangée dans le journal de la clé de ce service
 *   avis         fonctions soumises à avis : [{ code, libelle, interlocuteurs, categorie, description, ou, masquerModule }],
 *                ajoutées à l'onglet « Validations », livrées désactivées
 *   conservation `duree: { libelle, depart, personnel }` : catégorie de durée propre au module, ajoutée aux réglages
 *   interface    ajoutée par le fichier d'interface du module (navigateur) : { vues, journal, admin }
 *   indispensable vrai pour un module que l'administrateur ne peut pas arrêter (0.43.0 : Équipe, prêts de droits) ;
 *                un module de référence (Patients) est toujours indispensable
 *   reference    vrai pour un module de référence partagé par d'autres (Patients, étape 5) : sans onglet ni droits
 *                propres tant qu'il n'a pas son écran ; ses saisies sont permises par les modules qui en dépendent,
 *                et sa clé est remise à qui a droit à l'un d'eux
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).modules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MOTIF_ID = /^[a-z][a-z0-9-]{1,30}$/;
  var MOTIF_TRACE = /^[MLHVCSQTAZmlhvcsqtaz0-9 .,-]{1,400}$/;
  var THEMES = ['soins', 'organisation', 'equipe'];
  var FORMATS = [1, 2, 3];
  // Permissions et dépendances (0.120.0) : permissions.js, chargé avant ce fichier dans la page
  function PM() { var g = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : null); if (g && g.SIC && g.SIC.permissions) return g.SIC.permissions; return typeof require === 'function' ? require('./permissions.js') : null; }
  // Barre par groupes (0.130.0) : groupes-barre.js, chargé avant ce fichier dans la page
  function GB() { var g = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : null); if (g && g.SIC && g.SIC.groupesBarre) return g.SIC.groupesBarre; return typeof require === 'function' ? require('./groupes-barre.js') : null; }
  // Licences acceptées pour un module d'un autre développeur : l'EUPL-1.2 et les licences compatibles qu'elle liste
  var LICENCES = ['EUPL-1.2', 'GPL-2.0-only', 'GPL-3.0-only', 'AGPL-3.0-only', 'LGPL-2.1-only', 'LGPL-3.0-only', 'MPL-2.0', 'EPL-1.0', 'CECILL-2.1', 'OSL-3.0', 'CC-BY-SA-3.0'];
  /** Préfixe des types de saisie d'un module au format 2 : son identifiant en majuscules, tirets remplacés, suivi de « _ ». */
  function prefixeTypes(id) { return String(id).toUpperCase().replace(/-/g, '_') + '_'; }
  function comparer(a, b) {
    var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; }
    return 0;
  }
  function versionSocle() { var g = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : null); return (g && g.SIC && g.SIC.VERSION) || ''; }
  // Préfixes des clés propres du socle (données ajoutées, traces des consultations, historique des connexions)
  var PREFIXES_SOCLE = ['d-', 'r-', 'h-'];
  /**
   * Clés propres déclarées sans code (0.123.0) : une clé par service, nommée `<prefixe>s.<code>`,
   * remise aux agents affectés au service qui ont droit au module ; `journal(type, data)` range la saisie d'un service
   * sous sa clé. La déclaration d'origine est gardée (`declaration`) pour le cadre isolé.
   */
  function clesParService(c, d) {
    var id = c.id;
    if (d.par !== 'service' || typeof d.prefixe !== 'string') throw erreur(id, 'clés propres déclarées : { par: \'service\', prefixe: \'ph-\' }.');
    var pre = d.prefixe, sp = pre + 's.';
    function code(nom) { return String(nom).indexOf(sp) === 0 ? String(nom).slice(sp.length) : null; }
    return {
      declaration: { par: 'service', prefixe: pre }, prefixes: [pre],
      noms: function (config, comptes, avecEtat) {
        if (!avecEtat) return [];
        // Tous les services, même ceux où le module est arrêté : les données déjà saisies restent lisibles
        return ((config && config.services) || []).map(function (x) { return x && x.code; }).filter(function (sv) { return typeof sv === 'string' && /^[A-Za-z0-9 _-]{1,40}$/.test(sv); }).map(function (sv) { return sp + sv; });
      },
      // Agents affectés au service, et rôles qui voient tous les services (directeur des soins, cadre supérieur…), comme
      // pour la clé du module ; le service peut être arrêté pour le module : les données déjà saisies restent lisibles
      remise: function (nom, compte, config, membre) {
        var sv = code(nom);
        if (!(membre && compte && sv)) return false;
        var tous = false;
        try { tous = !!(c.droits && typeof c.droits.voitTousServices === 'function' && c.droits.voitTousServices(compte.roles || [], config || {})); } catch (e) { tous = false; }
        return tous || (compte.services || []).indexOf(sv) >= 0;
      },
      journal: function (type, data) { var sv = data && data.service; return typeof sv === 'string' && sv && sv !== '*' ? sp + sv : null; }
    };
  }
  var MOTIF_FOURNITURE = /^[a-z][a-z0-9-]{1,30}\.[A-Za-z][A-Za-z0-9]{1,40}$/;

  /**
   * Encart d'un module (0.125.0) réduit à ce que le socle affiche : { titre, lignes: [{ texte, detail, niveau }], vide }.
   * Textes bornés, 20 lignes au plus ; null si rien à afficher.
   */
  function normaliserEncart(x) {
    if (!x || typeof x !== 'object') return null;
    function t(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : typeof v === 'number' && isFinite(v) ? String(v) : ''; }
    var lignes = (Array.isArray(x.lignes) ? x.lignes : []).slice(0, 20).filter(function (l) { return l && typeof l === 'object'; })
      .map(function (l) { return { texte: t(l.texte, 300), detail: t(l.detail, 300), niveau: ['alerte', 'info'].indexOf(l.niveau) >= 0 ? l.niveau : '' }; })
      .filter(function (l) { return l.texte; });
    var r = { titre: t(x.titre, 80), lignes: lignes, vide: t(x.vide, 200) };
    return r.titre || r.lignes.length || r.vide ? r : null;
  }
  function erreur(id, texte) { return new Error('Module « ' + (id || '?') + ' » : ' + texte); }

  /** Contrôle d'un contrat ; renvoie une copie figée de ses éléments obligatoires, complétée des valeurs par défaut. */
  function valider(c) {
    if (!c || typeof c !== 'object') throw erreur(null, 'contrat absent.');
    var id = c.id;
    if (!MOTIF_ID.test(String(id || ''))) throw erreur(id, 'identifiant invalide (minuscules, chiffres, tirets).');
    if (!String(c.libelle || '').trim()) throw erreur(id, 'libellé obligatoire.');
    if (!/^\d+\.\d+\.\d+$/.test(String(c.version || ''))) throw erreur(id, 'version attendue au format 1.2.3.');
    if (!Array.isArray(c.acces)) throw erreur(id, 'liste des accès obligatoire (vide si aucun).');
    var codes = {};
    c.acces.forEach(function (a) {
      if (!a || !a.code || !a.libelle || !Array.isArray(a.types)) throw erreur(id, 'accès incomplet (code, libellé, types).');
      if (codes[a.code]) throw erreur(id, 'accès en double : ' + a.code + '.');
      codes[a.code] = 1;
    });
    if (!c.reference && (!c.droits || typeof c.droits.peut !== 'function' || typeof c.droits.rolesConfig !== 'function')) throw erreur(id, 'droits absents (droits.js, creer).');
    if (!c.saisies || typeof c.saisies.reduire !== 'function' || !Array.isArray(c.saisies.types)) throw erreur(id, 'saisies : types et reduire obligatoires.');
    if (!c.reglages || !c.reglages.defaut || typeof c.reglages.defaut !== 'object') throw erreur(id, 'réglages par défaut obligatoires.');
    if (!c.vues || !Array.isArray(c.vues.onglets) || (!c.reference && !c.vues.onglets.length)) throw erreur(id, 'au moins un onglet.');
    var onglets = {};
    c.vues.onglets.forEach(function (o) {
      if (!o || !o.code || !o.libelle) throw erreur(id, 'onglet incomplet (code, libellé).');
      if (onglets[o.code] || o.code === 'journal' || o.code === 'admin') throw erreur(id, 'onglet en double ou réservé au socle : ' + o.code + '.');
      onglets[o.code] = 1;
    });
    // Formulaires que d'autres modules peuvent proposer prérempli (actions croisées, 0.124.0) : données seulement ; le
    // formulaire lui-même est une fonction de l'interface (`interface.formulaires[nom](valeurs)`)
    if (c.formulaires !== undefined) {
      if (!Array.isArray(c.formulaires)) throw erreur(id, 'formulaires : liste attendue.');
      c.formulaires.forEach(function (f) {
        if (!f || !MOTIF_FOURNITURE.test(String(f.nom || '')) || f.nom.split('.')[0] !== id || !(f.version >= 1)) throw erreur(id, 'formulaire : { nom: « ' + id + '.nom », version, libelle, champs }.');
        if (!String(f.libelle || '').trim()) throw erreur(id, 'formulaire ' + f.nom + ' : libellé obligatoire.');
        if (f.niveau !== undefined && ['ordinaire', 'sensible', 'clinique'].indexOf(f.niveau) < 0) throw erreur(id, 'formulaire ' + f.nom + ' : niveau ordinaire, sensible ou clinique.');
        if (!Array.isArray(f.champs) || !f.champs.length || f.champs.some(function (x) { return !x || !/^[a-z][a-zA-Z0-9]{0,40}$/.test(String(x.cle || '')) || !String(x.libelle || '').trim(); })) throw erreur(id, 'formulaire ' + f.nom + ' : champs [{ cle, libelle }] attendus.');
      });
    }
    var numeros = {};
    (c.migrations || []).forEach(function (m, i) {
      if (!m || m.numero !== i + 1 || typeof m.appliquer !== 'function') throw erreur(id, 'migrations numérotées 1, 2, 3… avec une fonction appliquer.');
      numeros[m.numero] = 1;
    });
    if (c.formation && typeof c.formation.generer !== 'function') throw erreur(id, 'formation : fonction generer attendue.');
    (c.fournitures || []).forEach(function (f) {
      if (!f || !MOTIF_FOURNITURE.test(String(f.nom || '')) || f.nom.split('.')[0] !== id) throw erreur(id, 'fourniture mal nommée (« ' + id + '.nom »).');
      if (!(f.version >= 1) || !Array.isArray(f.champs)) throw erreur(id, 'fourniture ' + f.nom + ' : version et champs obligatoires.');
      if (f.publication) throw erreur(id, 'fourniture ' + f.nom + ' : la publication est désactivée (lecture à la volée seulement).');
    });
    (c.besoins || []).forEach(function (b) {
      if (!b || !MOTIF_FOURNITURE.test(String(b.fourniture || '')) || !(b.version >= 1)) throw erreur(id, 'besoin mal décrit (fourniture, version).');
      if (b.fourniture.split('.')[0] === id) throw erreur(id, 'un module ne dépend pas de lui-même.');
    });
    // Format du contrat et compatibilité (0.114.0) : contrat 1 (modules livrés avant 0.114.0) ou 2 (modules d'autres
    // développeurs) ; version du socle exigée ; auteur et licence
    var fmt = c.contrat === undefined ? 1 : c.contrat;
    if (FORMATS.indexOf(fmt) < 0) throw erreur(id, 'format de contrat inconnu (' + FORMATS.join(' ou ') + ').');
    if (c.socle !== undefined) {
      if (!/^\d+\.\d+\.\d+$/.test(String(c.socle))) throw erreur(id, 'version du socle exigée au format 1.2.3.');
      var vs = versionSocle();
      if (vs && comparer(c.socle, vs) > 0) throw erreur(id, 'demande le socle ' + c.socle + ' ou plus récent (version installée : ' + vs + ').');
    }
    if (fmt >= 3) {
      var P = PM();
      if (!P) throw erreur(id, 'permissions indisponibles (permissions.js).');
      // « socle » et « besoins » sont tirés de « dependances » (déjà présents sur un contrat déjà déclaré : identiques)
      var derives = c.dependances && Array.isArray(c.dependances.donnees) ? c.dependances.donnees.map(function (b) { return { fourniture: b.fourniture, version: b.version, obligatoire: b.obligatoire }; }) : null;
      if ((c.besoins !== undefined && JSON.stringify(c.besoins) !== JSON.stringify(derives)) || (c.socle !== undefined && (!c.dependances || c.socle !== c.dependances.socle))) throw erreur(id, 'format 3 : « socle » et « besoins » sont déclarés dans « dependances ».');
      if (!P.MOTIF_IDENTIFIANT.test(String(c.identifiant || '')) || String(c.identifiant).split('/')[1] !== id) throw erreur(id, 'identifiant unique attendu : « <éditeur>/' + id + ' ».');
      var ep = P.verifier(c, id);
      if (ep.length) throw erreur(id, ep[0] + '.');
      if (c.cles && !c.permissions.some(function (p) { return p.id === 'cles-propres' && p.obligatoire; })) throw erreur(id, 'clés propres : permission « cles-propres » obligatoire à déclarer.');
      c.socle = c.dependances.socle;
      c.besoins = c.dependances.donnees.map(function (b) { return { fourniture: b.fourniture, version: b.version, obligatoire: b.obligatoire }; });
      c.actions = (c.dependances.actions || []).map(function (a) { return { formulaire: a.formulaire, version: a.version, obligatoire: a.obligatoire }; });
      var vs3 = versionSocle();
      if (vs3 && comparer(c.socle, vs3) > 0) throw erreur(id, 'demande le socle ' + c.socle + ' ou plus récent (version installée : ' + vs3 + ').');
    } else if (c.identifiant !== undefined || c.permissions !== undefined || c.dependances !== undefined) throw erreur(id, 'identifiant, permissions et dépendances : format de contrat 3 attendu.');
    (c.fournitures || []).forEach(function (f) { if (f.niveau !== undefined && ['ordinaire', 'sensible', 'clinique'].indexOf(f.niveau) < 0) throw erreur(id, 'fourniture ' + f.nom + ' : niveau ordinaire, sensible ou clinique.'); });
    if (fmt >= 2) {
      if (!String(c.auteur || '').trim()) throw erreur(id, 'auteur obligatoire (nom ou organisation).');
      if (LICENCES.indexOf(c.licence) < 0) throw erreur(id, 'licence : ' + LICENCES.join(', ') + '.');
      if (!c.socle) throw erreur(id, 'version du socle exigée obligatoire.');
      var pre = prefixeTypes(id);
      c.saisies.types.forEach(function (t) { if (String(t).indexOf(pre) !== 0) throw erreur(id, 'type de saisie « ' + t + ' » : il doit commencer par « ' + pre + ' ».'); });
      if (!c.formation) throw erreur(id, 'jeu de démonstration obligatoire (formation.generer).');
      if (!c.dessin) throw erreur(id, 'icône obligatoire (dessin).');
    }
    // Présentation et intégration déclarées (0.113.0) : un module s'ajoute sans modifier le socle
    if (c.dessin !== undefined && (!Array.isArray(c.dessin) || !c.dessin.length || c.dessin.some(function (d) { return typeof d !== 'string' || !MOTIF_TRACE.test(d); }))) throw erreur(id, 'icône : liste de tracés SVG (lettres M, L, H, V, C, S, Q, T, A, Z et nombres).');
    if (c.theme !== undefined && THEMES.indexOf(c.theme) < 0) throw erreur(id, 'thème de l’administration : ' + THEMES.join(', ') + '.');
    if (c.groupes !== undefined && GB()) { var refusG = GB().refus(c.groupes, Object.keys(onglets)); if (refusG) throw erreur(id, refusG); }
    if (c.epingle !== undefined && (!c.epingle || !Array.isArray(c.epingle.roles) || c.epingle.roles.some(function (r) { return !/^[A-Z][A-Z0-9_]{1,30}$/.test(r); }))) throw erreur(id, 'favoris proposés : { rang, roles: [codes des rôles] }.');
    if (c.cles && c.cles.par !== undefined) c.cles = clesParService(c, c.cles);
    if (c.cles !== undefined) {
      if (!c.cles || typeof c.cles.noms !== 'function' || !Array.isArray(c.cles.prefixes) || !c.cles.prefixes.length) throw erreur(id, 'clés propres : { prefixes, noms(config, comptes, avecEtat), remise(nom, compte, config, membre) }.');
      c.cles.prefixes.forEach(function (p) { if (!/^[a-z][a-z0-9]{0,3}[-.]([a-z][-.])?$/.test(p) || PREFIXES_SOCLE.some(function (q) { return p.indexOf(q) === 0 || q.indexOf(p) === 0; })) throw erreur(id, 'préfixe de clé invalide ou réservé au socle : ' + p + '.'); });
    }
    (Array.isArray(c.avis) ? c.avis : (c.avis === undefined ? [] : [null])).forEach(function (a) {
      if (!a || !MOTIF_ID.test(String(a.code || '')) || !String(a.libelle || '').trim() || !Array.isArray(a.interlocuteurs) || !a.interlocuteurs.length) throw erreur(id, 'fonction soumise à avis : code, libellé et interlocuteurs obligatoires.');
    });
    [].concat(c.conservation || []).forEach(function (d) {
      if (d && d.duree !== undefined && (!d.duree || !String(d.duree.libelle || '').trim())) throw erreur(id, 'conservation : durée propre sans libellé.');
    });
    return c;
  }

  /** Registre (une instance par page ; `nouveau()` pour les tests). */
  function nouveau() {
    var liste = [];
    var reg = {
      /** Déclare un module ; refuse un contrat incomplet ou un identifiant déjà pris. */
      declarer: function (contrat) {
        var c = valider(contrat);
        if (liste.some(function (x) { return x.id === c.id; })) throw erreur(c.id, 'déjà déclaré.');
        var types = {};
        liste.forEach(function (m) { m.saisies.types.forEach(function (t) { types[t] = m.id; }); });
        c.saisies.types.forEach(function (t) { if (types[t]) throw erreur(c.id, 'type de saisie « ' + t + ' » déjà déclaré par « ' + types[t] + ' ».'); });
        // Préfixes de clés propres et fonctions soumises à avis : jamais partagés entre deux modules (0.113.0)
        var prefixes = c.cles ? c.cles.prefixes : [], avis = (c.avis || []).map(function (a) { return a.code; });
        liste.forEach(function (m) {
          (m.cles ? m.cles.prefixes : []).forEach(function (p) { prefixes.forEach(function (q) { if (p.indexOf(q) === 0 || q.indexOf(p) === 0) throw erreur(c.id, 'préfixe de clé « ' + q + ' » en conflit avec « ' + m.id + ' ».'); }); });
          (m.avis || []).forEach(function (a) { if (avis.indexOf(a.code) >= 0) throw erreur(c.id, 'fonction soumise à avis « ' + a.code + ' » déjà déclarée par « ' + m.id + ' ».'); });
        });
        c.migrations = c.migrations || []; c.fournitures = c.fournitures || []; c.besoins = c.besoins || []; c.formulaires = c.formulaires || []; c.actions = c.actions || [];
        liste.push(c);
        return c;
      },
      /** Ajoute au contrat les éléments d'interface (navigateur) : { vues, journal, admin }. */
      completerInterface: function (id, interfaceModule) {
        var c = reg.obtenir(id);
        if (!c) throw erreur(id, 'non déclaré : déclarer le module avant son interface.');
        c.interface = Object.assign(c.interface || {}, interfaceModule);
        return c;
      },
      /** Retire un module de l'établissement refusé au chargement (0.115.0) : jamais un module livré. */
      retirer: function (id) { var i = liste.map(function (x) { return x.id; }).indexOf(id); if (i >= 0 && !liste[i].livre) liste.splice(i, 1); },
      obtenir: function (id) { return liste.filter(function (x) { return x.id === id; })[0] || null; },
      liste: function () { return liste.slice(); },
      /**
       * Module affiché. Un seul module est déclaré tant que le module Patients et l'Agenda n'existent pas
       * (étapes 5 et 6) ; l'écran d'accueil des modules viendra avec eux.
       */
      actif: function () { return liste.filter(function (m) { return !m.reference; })[0] || null; },
      /**
       * Onglets de la fenêtre d'un module (décision du porteur du 7 novembre 2026 : une fenêtre par module, avec ses
       * propres onglets) ; sans identifiant, ceux du module principal.
       */
      onglets: function (idModule) {
        var a = (idModule && reg.obtenir(idModule)) || reg.actif();
        return a ? a.vues.onglets.slice() : [];
      },
      /** Module indispensable (0.43.0) : ni arrêt depuis l'accueil de l'administration, ni désactivation complète. */
      indispensable: function (id) { var m = reg.obtenir(id); return !!(m && (m.reference || m.indispensable)); },
      /**
       * Réglage d'activation d'un module (`modulesServices`) avec les services choisis : l'arrêt éventuel est gardé ;
       * `tous` : tous les services cochés (réglage d'origine). Modifie et renvoie `valeur`.
       */
      ecrireActivation: function (valeur, id, actifs, tous) {
        var arret = !!(valeur[id] && valeur[id].arret), m = reg.obtenir(id), inactif = !!(m && m.droits && m.droits.INACTIF_PAR_DEFAUT);
        if (tous && inactif) valeur[id] = arret ? { tous: true, arret: true } : { tous: true };   // module désactivé par défaut : « tous » écrit
        else if (tous) { if (arret) valeur[id] = { arret: true }; else delete valeur[id]; }
        else valeur[id] = arret ? { tous: false, services: actifs, arret: true } : { tous: false, services: actifs };
        return valeur;
      },
      /** Arrêt ou remise en marche d'un module (0.43.0), réglage par service gardé. Modifie et renvoie `valeur`. */
      ecrireArret: function (valeur, id, arret) {
        var v = Object.assign({}, valeur[id] || {});
        if (arret) v.arret = true; else delete v.arret;
        if (v.tous !== undefined || v.arret) valeur[id] = v; else delete valeur[id];
        return valeur;
      },
      /** Module en service (0.43.0) : déclaré et pas arrêté par l'administrateur (les données d'un module arrêté restent lisibles). */
      enService: function (id, config) { var m = reg.obtenir(id); if (!m) return false; var V = typeof self !== 'undefined' && self.SIC && self.SIC.validations; if (V && !V.moduleAutorise(id, config)) return false; if (reg.suspendu(id, config)) return false; if (m.reference || m.indispensable || !m.droits || !m.droits.arrete) return true; return !m.droits.arrete(config); },
      /**
       * Module suspendu (0.120.0) : contrat au format 3 dont une permission obligatoire n'est pas accordée par
       * l'administrateur, ou dont un module requis manque.
       */
      suspendu: function (id, config) {
        var m = reg.obtenir(id), P = PM();
        if (!m || m.contrat !== 3 || !P) return false;
        if (P.situation(config, m, m.id, !m.etablissement).suspendu) return true;
        return reg.modulesManquants().some(function (x) { return x.module === id && x.obligatoire; });
      },
      /** Permission accordée à un module (toujours vrai avant le format 3, qui ne déclare pas de permissions). */
      permis: function (id, perm, config) { var P = PM(); return !P || P.accordee(config, reg.obtenir(id), perm); },
      /**
       * Lecture d'une fourniture pour le compte d'un module (0.120.0) : null si le module ne l'a pas déclarée dans ses
       * dépendances ou si l'administrateur n'a pas accordé la permission de la lire.
       */
      lirePour: function (idModule, nom, etat, options, config) {
        var m = reg.obtenir(idModule);
        if (!m || !m.besoins.some(function (b) { return b.fourniture === nom; })) return null;
        if (!reg.permis(idModule, 'lire:' + nom, config)) return null;
        return reg.lire(nom, etat, options);
      },
      /**
       * Actions croisées (0.124.0, point 4 du porteur, 19-20 décembre 2026) : un module propose à un autre un formulaire
       * prérempli ; l'agent le voit, le modifie s'il le veut et le valide lui-même : rien n'est enregistré sans lui.
       * Formulaire accepté : { module, def } ou null.
       */
      formulaire: function (nom) {
        for (var i = 0; i < liste.length; i++) { var f = (liste[i].formulaires || []).filter(function (x) { return x.nom === nom; })[0]; if (f) return { module: liste[i], def: f }; }
        return null;
      },
      /**
       * Le module `idSource` peut-il proposer le formulaire `nom` ? Déclaré dans ses dépendances (`actions`, format 3 ;
       * les modules livrés n'ont pas à le déclarer), permission « proposer:<nom> » accordée, module visé présent avec
       * son formulaire, et ouvert à l'agent (`ouvert(id)`, facultatif).
       */
      peutProposer: function (idSource, nom, config, ouvert) {
        var m = reg.obtenir(idSource), f = reg.formulaire(nom);
        if (!m || !f || f.module.id === idSource) return false;
        if (m.contrat === 3 && !(m.actions || []).some(function (a) { return a.formulaire === nom && f.def.version >= a.version; })) return false;
        if (!reg.permis(idSource, 'proposer:' + nom, config)) return false;
        if (reg.suspendu(f.module.id, config)) return false;
        if (!(f.module.interface && f.module.interface.formulaires && typeof f.module.interface.formulaires[nom] === 'function')) return false;
        return typeof ouvert !== 'function' || !!ouvert(f.module.id);
      },
      /**
       * Ouvre le formulaire `nom` du module visé, prérempli avec les seuls champs qu'il déclare (textes, nombres, oui/non,
       * bornés). Lève une erreur si la proposition n'est pas permise. Renvoie ce que rend le formulaire.
       */
      proposer: function (idSource, nom, valeurs, config, ouvert) {
        if (!reg.peutProposer(idSource, nom, config, ouvert)) throw new Error('Proposition « ' + nom + ' » non permise au module « ' + idSource + ' ».');
        var f = reg.formulaire(nom), v = {};
        f.def.champs.forEach(function (ch) {
          var x = valeurs && valeurs[ch.cle];
          if (typeof x === 'string') v[ch.cle] = x.slice(0, 2000);
          else if ((typeof x === 'number' && isFinite(x)) || typeof x === 'boolean') v[ch.cle] = x;
        });
        return f.module.interface.formulaires[nom](v, { source: idSource, libelleSource: (reg.obtenir(idSource) || {}).libelle || idSource });
      },
      /**
       * Emplacements (0.125.0, point 3 du porteur) : modules qui affichent un encart à `lieu` (« aujourdhui » ou
       * « patient ») : fonction `interface.encarts[lieu]` (ou `encartsIsoles` pour un module isolé), permission
       * « encart-<lieu> » accordée (d'office pour un module livré), module non suspendu et ouvert à l'agent.
       */
      encartsPour: function (lieu, config, ouvert) {
        return liste.filter(function (m) {
          var e = m.interface && m.interface.encarts;
          if (!e || typeof e[lieu] !== 'function') return false;
          if (!reg.permis(m.id, 'encart-' + lieu, config) || reg.suspendu(m.id, config)) return false;
          return typeof ouvert !== 'function' || !!ouvert(m.id);
        });
      },
      /** Modules requis absents ou trop anciens (format 3) : [{ module, requis, version, obligatoire }]. */
      modulesManquants: function () {
        var res = [];
        liste.forEach(function (m) {
          ((m.dependances && m.dependances.modules) || []).forEach(function (d) {
            var x = reg.obtenir(d.id);
            if (!x || comparer(x.version, d.version) < 0) res.push({ module: m.id, requis: d.id, version: d.version, obligatoire: !!d.obligatoire });
          });
        });
        return res;
      },
      /** Modules affichés (hors modules de référence). */
      affiches: function () { return liste.filter(function (m) { return !m.reference; }); },
      /**
       * Modules dans l'ordre de chargement : un module fournisseur avant ceux qui en ont besoin (le socle charge
       * Patients d'abord). Une dépendance circulaire est refusée.
       */
      ordre: function () {
        var res = [], vus = {}, enCours = {};
        function fournisseur(nom) { return liste.filter(function (m) { return m.fournitures.some(function (f) { return f.nom === nom; }); })[0]; }
        function visiter(m) {
          if (vus[m.id]) return;
          if (enCours[m.id]) throw erreur(m.id, 'dépendance circulaire.');
          enCours[m.id] = 1;
          m.besoins.forEach(function (b) { var f = fournisseur(b.fourniture); if (f) visiter(f); });
          vus[m.id] = 1; res.push(m);
        }
        liste.forEach(visiter);
        return res;
      },
      /**
       * Lecture à la volée d'une fourniture (architecture § 6) : le module fournisseur calcule, sur le poste, à partir
       * des saisies qu'on lui passe ; rien n'est écrit. null si aucun module ne la fournit.
       */
      fournir: function (nom, evts) {
        for (var i = 0; i < liste.length; i++) {
          var f = liste[i].fournitures.filter(function (x) { return x.nom === nom && typeof x.calculer === 'function'; })[0];
          if (f) return f.calculer(evts);
        }
        return null;
      },
      /**
       * Lecture à la volée d'une fourniture à partir de l'état déjà reconstitué du module fournisseur (évite de tout
       * recalculer à chaque affichage) : `lire(etat, options)` du fournisseur. null si aucun module ne la fournit.
       */
      lire: function (nom, etat, options) {
        for (var i = 0; i < liste.length; i++) {
          var f = liste[i].fournitures.filter(function (x) { return x.nom === nom && typeof x.lire === 'function'; })[0];
          if (f) return etat ? f.lire(etat, options || {}) : [];
        }
        return null;
      },
      /** Module qui déclare un type de saisie (null : saisie du socle ou inconnue). */
      moduleDuType: function (type) { return liste.filter(function (m) { return m.saisies.types.indexOf(type) >= 0; })[0] || null; },
      /**
       * Droit exigé pour lire une saisie au journal (0.112.2) : `saisies.journalRestreint[type]` du module qui la déclare,
       * pour une saisie confidentielle (consultation tracée d'un message) ; une annulation suit la saisie qu'elle vise.
       * null : saisie lisible selon le niveau du journal.
       */
      droitLectureJournal: function (etat, e, profondeur) {
        if (!e) return null;
        if (e.type === 'ANNULATION' && e.data && e.data.cible && etat && etat.parId && (profondeur || 0) < 5) {
          var c = etat.parId[e.data.cible];
          return c ? reg.droitLectureJournal(etat, c, (profondeur || 0) + 1) : null;
        }
        var m = reg.moduleDuType(e.type), r = m && m.saisies && m.saisies.journalRestreint;
        return (r && r[e.type]) || null;
      },
      /** Modules qui ont besoin d'une fourniture du module `id`. */
      dependants: function (id) { return liste.filter(function (m) { return m.besoins.some(function (b) { return b.fourniture.split('.')[0] === id; }); }); },
      /** Besoins non satisfaits : [{ module, fourniture, version, obligatoire }]. */
      besoinsManquants: function () {
        var dispo = {};
        liste.forEach(function (m) { m.fournitures.forEach(function (f) { dispo[f.nom] = Math.max(dispo[f.nom] || 0, f.version); }); });
        var res = [];
        liste.forEach(function (m) {
          m.besoins.forEach(function (b) { if (!(dispo[b.fourniture] >= b.version)) res.push({ module: m.id, fourniture: b.fourniture, version: b.version, obligatoire: !!b.obligatoire }); });
        });
        return res;
      },
      /** Migrations restant à appliquer pour un module, d'après le dernier numéro déjà appliqué. */
      migrationsAFaire: function (id, dernierFait) {
        var c = reg.obtenir(id);
        return c ? c.migrations.filter(function (m) { return m.numero > (dernierFait || 0); }) : [];
      }
    };
    return reg;
  }

  var registre = nouveau();
  registre.nouveau = nouveau;
  registre.valider = valider;
  registre.prefixeTypes = prefixeTypes;
  registre.normaliserEncart = normaliserEncart;
  registre.LICENCES = LICENCES;
  registre.comparerVersions = comparer;
  return registre;
});
