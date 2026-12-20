// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — permissions et dépendances des modules (0.120.0, docs/modules.md § 3 bis, choix du porteur du 15 décembre 2026 :
 * « un système de permission clair, qu'on pourrait accorder ou non, un peu comme sur Android, et une déclaration claire
 * des dépendances »).
 *
 * Un module au format 3 du contrat déclare :
 *   identifiant   unique au monde : « <éditeur>/<id> » (ex. « tessera-sante.exemples/pharmacie »)
 *   permissions   [{ id, raison, obligatoire }] : ce qu'il demande, pris dans le catalogue du socle, avec la raison en
 *                 une phrase, montrée à l'administrateur
 *   dependances   { socle, modules: [{ id, version, obligatoire, raison }], donnees: [{ fourniture, version, obligatoire, raison }] }
 *                 lire une donnée d'un autre module revient à demander la permission « lire:<fourniture> »
 * Les mêmes éléments figurent dans la fiche de déclaration du module (module.json), lue sans exécuter le code : c'est
 * elle que l'administrateur approuve ; au chargement, le contrat doit annoncer exactement la même chose.
 *
 * L'administrateur accorde ou refuse chaque permission (réglage `permissionsModules`, inscrit au journal). Permission
 * facultative refusée : la fonction qui en dépend est masquée. Permission obligatoire non accordée : le module est
 * suspendu. Permission nouvelle (mise à jour) : « à décider », traitée comme refusée tant que l'administrateur n'a pas
 * choisi. Modules officiels (livrés avec Tessera) : toutes leurs permissions sont accordées tant que l'administrateur
 * n'en a pas décidé autrement.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else (root.SIC = root.SIC || {}).permissions = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  var NIVEAUX = {
    ordinaire: 'Ordinaire',
    sensible: 'Sensible',
    clinique: 'Clinique (soumise aussi à l’onglet Validations)'
  };
  /** Permissions que le socle sait accorder (hors lecture des données d'un autre module, « lire:<fourniture> »). */
  var CATALOGUE = {
    exporter: { libelle: 'Créer des fichiers enregistrés sur le poste (exports)', niveau: 'ordinaire' },
    importer: { libelle: 'Lire un fichier choisi par l’agent sur son poste', niveau: 'ordinaire' },
    notifier: { libelle: 'Afficher un nombre à traiter sur son icône et des informations dans « Aujourd’hui »', niveau: 'ordinaire' },
    agents: { libelle: 'Lire la liste des agents des services (noms et rôles)', niveau: 'sensible' },
    'cles-propres': { libelle: 'Chiffrer une partie de ses données avec des clés propres, remises à certains agents seulement', niveau: 'sensible' },
    'donnees-cliniques': { libelle: 'Enregistrer des données cliniques concernant des patients', niveau: 'clinique' },
    // Emplacements (0.125.0, point 3 du porteur, 20 décembre 2026) : encart du module ailleurs que dans sa fenêtre
    'encart-aujourdhui': { libelle: 'Afficher un encart dans « Aujourd’hui » (ses propres données, pour l’agent connecté)', niveau: 'ordinaire' },
    'encart-patient': { libelle: 'Afficher un encart dans la fiche d’un patient (ses propres données sur ce patient)', niveau: 'sensible' }
  };
  /** Ce qu'aucune permission ne permet (montré à l'administrateur avec chaque module). */
  var IMPOSSIBLES = [
    'se connecter au réseau ou à un service extérieur',
    'lire les clés de chiffrement, le coffre, les comptes ou les mots de passe',
    'écrire dans le journal d’un autre module',
    'lire le dossier des données ou le stockage du poste'
  ];
  var MOTIF_ID = /^[a-z][a-z0-9-]{1,30}$/;
  var MOTIF_FOURNITURE = /^[a-z][a-z0-9-]{1,30}\.[A-Za-z][A-Za-z0-9]{1,40}$/;
  var MOTIF_IDENTIFIANT = /^[a-z0-9][a-z0-9.-]{1,60}\/[a-z][a-z0-9-]{1,30}$/;
  var MOTIF_VERSION = /^\d+\.\d+\.\d+$/;
  var MAX_RAISON = 200;

  function texte(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n || 120) : ''; }
  function registre() { return root.SIC && root.SIC.modules; }

  /** Niveau d'une permission ; pour « lire:<fourniture> », celui que déclare la fourniture (sensible par défaut). */
  function niveau(id) {
    if (CATALOGUE[id]) return CATALOGUE[id].niveau;
    var nom = String(id).slice(5), reg = registre(), n = 'sensible';
    if (reg && String(id).indexOf('lire:') === 0) reg.liste().forEach(function (m) { (m.fournitures || []).forEach(function (f) { if (f.nom === nom && NIVEAUX[f.niveau]) n = f.niveau; }); });
    // Proposer un formulaire prérempli (0.124.0) : niveau déclaré par le formulaire, ordinaire par défaut (l'agent valide)
    if (String(id).indexOf('proposer:') === 0) {
      var nf = String(id).slice(9), fo = reg && reg.formulaire ? reg.formulaire(nf) : null;
      n = fo && NIVEAUX[fo.def.niveau] ? fo.def.niveau : 'ordinaire';
    }
    return n;
  }
  function libelle(id) {
    if (CATALOGUE[id]) return CATALOGUE[id].libelle;
    if (String(id).indexOf('lire:') === 0) {
      var nom = String(id).slice(5), reg = registre(), m = reg && reg.obtenir(nom.split('.')[0]);
      var f = m && (m.fournitures || []).filter(function (x) { return x.nom === nom; })[0];
      return 'Lire ' + (f && f.libelle ? f.libelle : '« ' + nom.split('.')[1] + ' »') + ' (module ' + (m ? m.libelle : nom.split('.')[0]) + ')';
    }
    if (String(id).indexOf('proposer:') === 0) {
      var nf = String(id).slice(9), rg = registre(), fo = rg && rg.formulaire ? rg.formulaire(nf) : null;
      return 'Proposer un formulaire prérempli : ' + (fo ? fo.def.libelle : '« ' + nf.split('.')[1] + ' »') + ' (module ' + (fo ? fo.module.libelle : nf.split('.')[0]) + '), validé par l’agent';
    }
    return id;
  }

  // ------------------------------------------------------------ Déclarations (contrat ou fiche)
  /** Erreurs d'une déclaration de permissions et de dépendances : liste de textes. */
  function verifier(decl, id) {
    var err = [], vus = {};
    if (!Array.isArray(decl.permissions)) err.push('permissions : liste attendue (vide si aucune)');
    (Array.isArray(decl.permissions) ? decl.permissions : []).forEach(function (p) {
      if (!p || !CATALOGUE[p.id]) { err.push('permission inconnue : ' + (p && p.id) + ' (catalogue : ' + Object.keys(CATALOGUE).join(', ') + ' ; lecture des données d’un autre module : rubrique dépendances)'); return; }
      if (vus[p.id]) err.push('permission en double : ' + p.id);
      vus[p.id] = 1;
      if (!texte(p.raison, MAX_RAISON)) err.push('permission ' + p.id + ' : raison obligatoire (une phrase, montrée à l’administrateur)');
      if (typeof p.obligatoire !== 'boolean') err.push('permission ' + p.id + ' : préciser obligatoire (true ou false)');
    });
    var d = decl.dependances;
    if (!d || typeof d !== 'object') { err.push('dépendances : { socle, modules, donnees } attendu'); return err; }
    if (!MOTIF_VERSION.test(String(d.socle || ''))) err.push('dépendances : version du socle exigée au format 1.2.3');
    if (!Array.isArray(d.modules)) err.push('dépendances : modules, liste attendue (vide si aucun)');
    (Array.isArray(d.modules) ? d.modules : []).forEach(function (m) {
      if (!m || !MOTIF_ID.test(String(m.id || '')) || m.id === id) { err.push('dépendance de module mal décrite : ' + (m && m.id)); return; }
      if (!MOTIF_VERSION.test(String(m.version || ''))) err.push('dépendance ' + m.id + ' : version minimale au format 1.2.3');
      if (typeof m.obligatoire !== 'boolean') err.push('dépendance ' + m.id + ' : préciser obligatoire (true ou false)');
      if (!texte(m.raison, MAX_RAISON)) err.push('dépendance ' + m.id + ' : raison obligatoire');
    });
    if (!Array.isArray(d.donnees)) err.push('dépendances : donnees, liste attendue (vide si aucune)');
    var fv = {};
    (Array.isArray(d.donnees) ? d.donnees : []).forEach(function (b) {
      if (!b || !MOTIF_FOURNITURE.test(String(b.fourniture || '')) || !(b.version >= 1)) { err.push('donnée lue mal décrite (fourniture, version)'); return; }
      if (b.fourniture.split('.')[0] === id) err.push('un module ne dépend pas de lui-même');
      if (fv[b.fourniture]) err.push('donnée lue en double : ' + b.fourniture);
      fv[b.fourniture] = 1;
      if (typeof b.obligatoire !== 'boolean') err.push('donnée ' + b.fourniture + ' : préciser obligatoire (true ou false)');
      if (!texte(b.raison, MAX_RAISON)) err.push('donnée ' + b.fourniture + ' : raison obligatoire');
    });
    // Actions croisées (0.124.0) : formulaires d'autres modules que ce module propose préremplis
    var av = {};
    if (d.actions !== undefined && !Array.isArray(d.actions)) err.push('dépendances : actions, liste attendue');
    (Array.isArray(d.actions) ? d.actions : []).forEach(function (a) {
      if (!a || !MOTIF_FOURNITURE.test(String(a.formulaire || '')) || !(a.version >= 1)) { err.push('action mal décrite (formulaire, version)'); return; }
      if (a.formulaire.split('.')[0] === id) err.push('un module ne se propose pas un formulaire à lui-même');
      if (av[a.formulaire]) err.push('action en double : ' + a.formulaire);
      av[a.formulaire] = 1;
      if (typeof a.obligatoire !== 'boolean') err.push('action ' + a.formulaire + ' : préciser obligatoire (true ou false)');
      if (!texte(a.raison, MAX_RAISON)) err.push('action ' + a.formulaire + ' : raison obligatoire');
    });
    Object.keys(d).forEach(function (k) { if (['socle', 'modules', 'donnees', 'actions'].indexOf(k) < 0) err.push('dépendances : rubrique inconnue « ' + k + ' »'); });
    return err;
  }

  /** Permissions demandées : celles déclarées, puis la lecture de chaque donnée d'un autre module. */
  function declarees(decl) {
    var res = (decl && Array.isArray(decl.permissions) ? decl.permissions : []).filter(function (p) { return p && CATALOGUE[p.id]; })
      .map(function (p) { return { id: p.id, raison: texte(p.raison, MAX_RAISON), obligatoire: !!p.obligatoire }; });
    ((decl && decl.dependances && decl.dependances.donnees) || []).forEach(function (b) {
      if (b && MOTIF_FOURNITURE.test(String(b.fourniture || ''))) res.push({ id: 'lire:' + b.fourniture, raison: texte(b.raison, MAX_RAISON), obligatoire: !!b.obligatoire });
    });
    ((decl && decl.dependances && decl.dependances.actions) || []).forEach(function (a) {
      if (a && MOTIF_FOURNITURE.test(String(a.formulaire || ''))) res.push({ id: 'proposer:' + a.formulaire, raison: texte(a.raison, MAX_RAISON), obligatoire: !!a.obligatoire });
    });
    return res.map(function (p) { return Object.assign(p, { libelle: libelle(p.id), niveau: niveau(p.id) }); });
  }

  /** Fiche de déclaration (module.json), lue sans exécuter le code : erreurs (textes). */
  function verifierFiche(f, idAttendu) {
    var err = [];
    if (!f || typeof f !== 'object' || Array.isArray(f)) return ['fiche de déclaration illisible (objet JSON attendu)'];
    if (f.fiche !== 1) err.push('format de fiche attendu : « fiche »: 1');
    if (!MOTIF_ID.test(String(f.id || ''))) err.push('identifiant invalide (minuscules, chiffres, tirets)');
    if (idAttendu && f.id !== idAttendu) err.push('identifiant « ' + f.id + ' » différent du fichier module-' + idAttendu + '.js');
    if (!MOTIF_IDENTIFIANT.test(String(f.identifiant || '')) || String(f.identifiant).split('/')[1] !== f.id) err.push('identifiant unique attendu : « <éditeur>/' + (f.id || '<id>') + ' » (ex. « mon-hopital.fr/' + (f.id || 'module') + ' »)');
    ['libelle', 'auteur', 'licence'].forEach(function (k) { if (!texte(f[k])) err.push(k + ' obligatoire'); });
    if (!MOTIF_VERSION.test(String(f.version || ''))) err.push('version attendue au format 1.2.3');
    if (f.fournit !== undefined && (!Array.isArray(f.fournit) || f.fournit.some(function (x) { return !x || !MOTIF_FOURNITURE.test(String(x.nom || '')) || x.nom.split('.')[0] !== f.id || !(x.version >= 1); }))) err.push('fournit : [{ nom: « ' + f.id + '.nom », version }]');
    if (f.formulaires !== undefined && (!Array.isArray(f.formulaires) || f.formulaires.some(function (x) { return !x || !MOTIF_FOURNITURE.test(String(x.nom || '')) || x.nom.split('.')[0] !== f.id || !(x.version >= 1); }))) err.push('formulaires : [{ nom: « ' + f.id + '.nom », version }]');
    if (f.signature !== undefined && f.signature !== null && typeof f.signature !== 'string') err.push('signature : texte ou null (prévue pour une place de marché, pas encore vérifiée)');
    return err.concat(verifier(f, f.id));
  }

  /** Forme comparable d'une déclaration (contrat ou fiche) : ce que l'administrateur a approuvé. */
  function resume(decl) {
    var d = decl.dependances || {};
    return {
      identifiant: decl.identifiant || '', version: decl.version || '',
      permissions: declarees(decl).map(function (p) { return { id: p.id, obligatoire: p.obligatoire }; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }),
      socle: d.socle || '',
      modules: (d.modules || []).map(function (m) { return { id: m.id, version: m.version, obligatoire: !!m.obligatoire }; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }),
      fournit: (decl.fournit || decl.fournitures || []).map(function (x) { return { nom: x.nom, version: x.version }; }).sort(function (a, b) { return a.nom < b.nom ? -1 : 1; }),
      formulaires: (decl.formulaires || []).map(function (x) { return { nom: x.nom, version: x.version }; }).sort(function (a, b) { return a.nom < b.nom ? -1 : 1; })
    };
  }
  /**
   * Avertissements montrés à l'approbation (0.123.1, question du porteur du 19 décembre 2026) : un module qui chiffre
   * par des clés propres (une clé par service, seule forme d'un module isolé) et lit les fiches des patients garde
   * l'historique d'un patient sous la clé du service où il a été saisi : après un changement de service, les agents du
   * nouveau service ne le lisent pas. Liste de textes (vide : rien à signaler).
   */
  function avertissements(fiche) {
    var res = [], perms = declarees(fiche || {}).map(function (p) { return p.id; });
    var lit = ((fiche && fiche.dependances && fiche.dependances.donnees) || []).some(function (b) { return /^patients\./.test(String(b.fourniture)); });
    if (perms.indexOf('cles-propres') >= 0 && lit) res.push('Ce module chiffre ses données par des clés propres (une clé par service) et lit les fiches des patients : si un patient change de service, les agents du nouveau service ne liront pas ce qui a été saisi avant son arrivée. Les clés par service conviennent aux données du service (commandes, organisation) ; des données qui doivent suivre le patient restent sous la clé du module (guide des développeurs, § 3).');
    return res;
  }
  /** Différences entre la fiche approuvée et le contrat chargé : liste de textes (vide : identiques). */
  function comparer(fiche, contrat) {
    var a = resume(fiche), b = resume(contrat), err = [];
    Object.keys(a).forEach(function (k) { if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) err.push(k); });
    return err;
  }

  // ------------------------------------------------------------ Accords de l'administrateur
  function liste(v) { return Array.isArray(v) ? v.filter(function (x, i) { return typeof x === 'string' && /^(lire:|proposer:)?[a-z][a-zA-Z0-9.-]{1,80}$/.test(x) && v.indexOf(x) === i; }) : []; }
  /** Réglage validé (`config.permissionsModules`) : { id: { accordees, refusees, le, par } }. */
  function normaliser(v) {
    var res = {};
    if (!v || typeof v !== 'object') return res;
    Object.keys(v).forEach(function (id) {
      var e = v[id];
      if (!MOTIF_ID.test(id) || !e || typeof e !== 'object') return;
      var acc = liste(e.accordees), ref = liste(e.refusees).filter(function (x) { return acc.indexOf(x) < 0; });
      res[id] = { accordees: acc, refusees: ref, le: texte(e.le, 30), par: texte(e.par, 120) };
    });
    return res;
  }
  function accords(config) { return normaliser(config && config.permissionsModules); }
  /** Nouvelle valeur du réglage après la décision de l'administrateur pour un module. */
  function ecrire(config, id, accordees, refusees, par, le) {
    if (!MOTIF_ID.test(String(id))) throw new Error('Identifiant de module invalide : ' + id + '.');
    var v = accords(config);
    v[id] = { accordees: liste(accordees), refusees: liste(refusees), le: le || new Date().toISOString(), par: par || '' };
    return normaliser(v);
  }
  function oublier(config, id) { var v = accords(config); delete v[id]; return v; }

  /**
   * Situation d'un module : chaque permission demandée avec son état (« accordee », « refusee », « a-decider »),
   * suspendu si une permission obligatoire n'est pas accordée. `officiel` : module livré avec Tessera, dont les
   * permissions sont accordées tant que l'administrateur n'a rien décidé.
   */
  function situation(config, decl, id, officiel) {
    var a = accords(config)[id || (decl && decl.id)];
    var perms = declarees(decl).map(function (p) {
      var etat = !a ? (officiel ? 'accordee' : 'a-decider') : a.accordees.indexOf(p.id) >= 0 ? 'accordee' : a.refusees.indexOf(p.id) >= 0 ? 'refusee' : 'a-decider';
      return Object.assign(p, { etat: etat });
    });
    var bloquantes = perms.filter(function (p) { return p.obligatoire && p.etat !== 'accordee'; });
    return { permissions: perms, suspendu: bloquantes.length > 0, bloquantes: bloquantes, aDecider: perms.filter(function (p) { return p.etat === 'a-decider'; }).length, decision: a || null };
  }
  /** Permission accordée à un module chargé (contrat au format 3 ; les autres formats n'en déclarent pas). */
  function accordee(config, contrat, perm) {
    if (!contrat || contrat.contrat !== 3) return true;
    var p = situation(config, contrat, contrat.id, !contrat.etablissement).permissions.filter(function (x) { return x.id === perm; })[0];
    return !!p && p.etat === 'accordee';
  }

  return { NIVEAUX: NIVEAUX, CATALOGUE: CATALOGUE, IMPOSSIBLES: IMPOSSIBLES, MOTIF_IDENTIFIANT: MOTIF_IDENTIFIANT, niveau: niveau, libelle: libelle,
    avertissements: avertissements, verifier: verifier, declarees: declarees, verifierFiche: verifierFiche, resume: resume, comparer: comparer,
    normaliser: normaliser, accords: accords, ecrire: ecrire, oublier: oublier, situation: situation, accordee: accordee };
});
