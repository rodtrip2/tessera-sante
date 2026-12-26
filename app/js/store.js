// SPDX-License-Identifier: EUPL-1.2
/*
 * Stockage — dossier réseau (API File System Access) ou stockage privé du
 * navigateur (mode démonstration, même API via navigator.storage.getDirectory).
 *
 *   coffre.json                       copies emballées de la clé + comptes chiffrés
 *   evenements/AAAA/MM/JJ/<nom>.enc   une saisie = un fichier chiffré, jamais modifié (dossier du jour depuis la
 *                                     0.33.0 ; les saisies plus anciennes restent dans evenements/AAAA/MM/)
 *   instantanes/AAAA-MM.enc           copie consolidée des saisies d'un mois clos
 *   instantanes/AAAA-MM-JJ.enc        copie consolidée d'un jour clos du mois en cours ou précédent (0.118.0)
 *   coffre-historique/rev-N.json      versions du coffre, la dernière comprise (les 30 dernières)
 *   reperes/<agent>.enc               repère d'intégrité : nombre et dernière saisie de chaque agent
 *
 * Instantanés : les saisies sont rangées par mois de saisie. Un mois clos
 * (antérieur au mois précédent) ne reçoit plus de fichiers ; ses saisies sont
 * regroupées dans un instantané, lu en une seule fois au lieu de centaines de
 * petits fichiers. Les fichiers d'origine ne sont jamais supprimés : si un
 * instantané ne couvre pas tous les fichiers du mois, il est complété.
 *
 * Écriture atomique : createWritable() écrit dans un fichier temporaire et ne
 * remplace la cible qu'à la fermeture ; un fichier interrompu n'apparaît jamais.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  var C = SIC.crypto;
  // Version bêta ou de développement (canal.js) : réglages du navigateur et stockage de démonstration séparés
  function suffixe() { return SIC.suffixeCanal || ''; }

  // --------------------------------------------- Mémorisation du dossier
  function idb() {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open('sic-reglages' + suffixe(), 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }
  async function memoriser(cle, valeur) {
    try {
      var db = await idb();
      await new Promise(function (ok, ko) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(valeur, cle); t.oncomplete = ok; t.onerror = function () { ko(t.error); }; });
    } catch (e) { /* stockage indisponible : sans conséquence */ }
  }
  async function relire(cle) {
    try {
      var db = await idb();
      return await new Promise(function (ok) { var r = db.transaction('kv').objectStore('kv').get(cle); r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(undefined); }; });
    } catch (e) { return undefined; }
  }

  // ---------------------------------------------------------- Le dossier
  function Dossier(handle, mode) {
    this.handle = handle;
    this.mode = mode; // 'reseau' | 'demo'
    this.nom = mode === 'demo' ? 'Stockage de démonstration du navigateur' : handle.name;
  }

  Dossier.choisirReseau = async function () {
    if (!window.showDirectoryPicker) throw new Error("Ce navigateur ne permet pas d'ouvrir un dossier réseau. Utilisez Edge ou Chrome à jour.");
    var h = await window.showDirectoryPicker({ id: 'sic-dossier' + suffixe(), mode: 'readwrite' });
    await Dossier.verifierEssai(h);
    await new Dossier(h, 'reseau').verifierDonneesFixees();   // avant d'être retenu sur le poste
    await memoriser('dossier', h);
    await memoriser('mode', 'reseau');
    return new Dossier(h, 'reseau');
  };

  Dossier.demo = async function () {
    if (fixees()) throw new Error('Mode démonstration indisponible : cette copie de Tessera n’ouvre que les données de l’établissement, fixées par le service informatique. Le mode formation reste proposé à la connexion.');
    if (!navigator.storage || !navigator.storage.getDirectory) throw new Error('Le stockage de démonstration n\'est pas disponible dans ce navigateur.');
    var racine = await navigator.storage.getDirectory();
    var h = await racine.getDirectoryHandle('SuiviIsoCont-demo' + suffixe(), { create: true });
    await memoriser('mode', 'demo');
    return new Dossier(h, 'demo');
  };

  /** Dossier utilisé lors de la dernière session (permission redemandée si nécessaire). */
  Dossier.precedent = async function () {
    var mode = await relire('mode');
    if (mode === 'demo') return { mode: 'demo', nom: 'Stockage de démonstration du navigateur' };
    var h = await relire('dossier');
    if (mode === 'reseau' && h) return { mode: 'reseau', nom: h.name, handle: h };
    return null;
  };

  Dossier.rouvrir = async function (prec) {
    if (prec.mode === 'demo') return Dossier.demo();
    var opts = { mode: 'readwrite' };
    if ((await prec.handle.queryPermission(opts)) !== 'granted' && (await prec.handle.requestPermission(opts)) !== 'granted') {
      throw new Error("L'accès au dossier a été refusé.");
    }
    await Dossier.verifierEssai(prec.handle);
    var d = new Dossier(prec.handle, 'reseau');
    await d.verifierDonneesFixees();
    return d;
  };

  /**
   * Dossier des données fixé par le service informatique (26 novembre 2026, donnees-fixees.js) : seul un dossier
   * contenant les mêmes données (même date de création du coffre) s'ouvre ; un coffre abîmé ou absent d'un dossier
   * de données reste ouvert pour l'écran de restauration ; un dossier vide n'est jamais initialisé.
   */
  function fixees() { return (SIC.donneesFixees && SIC.donneesFixees.actuelles) || null; }
  Dossier.donneesFixees = fixees;
  Dossier.prototype.verifierDonneesFixees = async function () {
    var R = fixees();
    if (!R) return;
    if (this.mode !== 'reseau') throw new Error('Cette copie de Tessera n’ouvre que les données de l’établissement, fixées par le service informatique.');
    var c = null;
    try { c = await this.lireCoffre(); } catch (e) { c = null; }
    if (SIC.donneesFixees.conforme(c, R)) return;
    if (!c) { var an = null; try { an = await this.anomalie(); } catch (e) { an = null; } if (an === 'coffre-illisible' || an === 'sans-coffre') return; }
    throw new Error(SIC.donneesFixees.refus(c, R));
  };

  /**
   * Version bêta ou de développement (13 novembre 2026) : un dossier réseau n'est ouvert que s'il est marqué comme
   * dossier d'essai (fichier ESSAI-LISEZMOI.txt). Un dossier vide est marqué à son premier choix ; un dossier qui
   * contient déjà des données sans ce fichier est refusé : une version d'essai n'écrit jamais dans les données du service.
   * Sans effet sur la version stable.
   */
  Dossier.verifierEssai = async function (handle, canal) {
    canal = canal || SIC.CANAL || 'stable';
    if (canal === 'stable') return 'stable';
    try { await handle.getFileHandle('ESSAI-LISEZMOI.txt'); return 'essai'; } catch (e) { /* absent */ }
    var vide = true;
    for await (var k of handle.keys()) { vide = false; break; }   // eslint-disable-line no-unused-vars
    var lib = canal === 'beta' ? 'version bêta' : 'version de développement';
    if (!vide) throw new Error('Cette ' + lib + ' sert aux essais : elle n’ouvre qu’un dossier d’essai. Ce dossier contient déjà des données et n’est pas marqué comme dossier d’essai : ouvrez-le avec la version stable, ou choisissez un dossier vide (il sera marqué comme dossier d’essai).');
    var f = await handle.getFileHandle('ESSAI-LISEZMOI.txt', { create: true }), w = await f.createWritable();
    await w.write(new TextEncoder().encode('Dossier d’essai de Tessera Santé, créé par la ' + lib + ' le ' + new Date().toISOString().slice(0, 10) + '.\r\nNe pas y mettre de données réelles. La version stable peut l’ouvrir ; les versions bêta et de développement n’ouvrent que les dossiers marqués ainsi.\r\n'));
    await w.close();
    return 'marque';
  };

  /**
   * Verrou du choix du dossier sur ce poste (demande du porteur) : { nom, le, par } ou null. Posé à la connexion quand
   * l'établissement l'a activé ; seul un administrateur (mot de passe ou code de secours vérifiés sur le coffre du
   * dossier verrouillé) peut le lever. Réglage du navigateur : contrainte d'organisation, pas une barrière technique.
   */
  Dossier.lireVerrou = function () { return relire('verrou'); };
  Dossier.ecrireVerrou = function (v) { return memoriser('verrou', v || null); };

  /** Réglages propres à ce poste de travail (navigateur), hors données. */
  Dossier.lireReglage = relire;
  Dossier.ecrireReglage = memoriser;

  /** Signale un dossier sans coffre qui contient pourtant des saisies (jeu de formation, coffre perdu ou illisible). */
  Dossier.prototype.anomalie = async function () {
    try { await this.handle.getFileHandle('FORMATION-LISEZMOI.txt'); return 'formation'; } catch (e) { /* absent */ }
    if (this.coffreIllisible) return 'coffre-illisible';
    for (var i = 0; i < DOSSIERS_JOURNAUX.length; i++) {
      try { await this.handle.getDirectoryHandle(DOSSIERS_JOURNAUX[i]); return 'sans-coffre'; } catch (e) { /* absent */ }
    }
    return null;
  };

  Dossier.oublier = async function () { await memoriser('mode', null); await memoriser('dossier', null); };

  // Comptes provisoires (0.147.0) : un fichier par compte, écrit une seule fois (comptes-provisoires.js)
  var NOM_PROVISOIRE = /^(u[0-9a-f]{8})\.json$/, PROVISOIRE_MAX = 4 * 1048576;
  /** Identifiants des comptes provisoires présents dans ce dossier. */
  Dossier.prototype.nomsProvisoires = async function () {
    var r = [], d, m;
    try { d = await this.sousDossier(['comptes-provisoires'], false); for await (var x of d.values()) if (x.kind === 'file' && (m = NOM_PROVISOIRE.exec(x.name))) r.push(m[1]); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    return r.sort();
  };
  Dossier.prototype.lireProvisoire = async function (id) {
    try { return await lireObjet(await (await this.sousDossier(['comptes-provisoires'], false)).getFileHandle(id + '.json'), PROVISOIRE_MAX); } catch (e) { return null; }
  };
  Dossier.prototype.ecrireProvisoire = async function (o) {
    if (!NOM_PROVISOIRE.test(o.id + '.json') || (await this.nomsProvisoires()).indexOf(o.id) >= 0) throw new Error('Compte provisoire déjà écrit.');
    await this.ecrireFichier(await this.sousDossier(['comptes-provisoires'], true), o.id + '.json', new TextEncoder().encode(JSON.stringify(o)));
  };

  Dossier.prototype.sousDossier = async function (chemin, creer) {
    var h = this.handle;
    for (var i = 0; i < chemin.length; i++) h = await h.getDirectoryHandle(chemin[i], { create: !!creer });
    return h;
  };

  // ------------------------------------------------------------ Journaux (étape 3 du plan d'architecture)
  // Chaque journal est un sous-dossier complet (saisies, repères, instantanés, quarantaine) : socle\ pour le socle,
  // modules\<module>\ pour chaque module. « evenements » à la racine : rangement d'Isocont, repris dans modules\isocont.
  var DOSSIERS_JOURNAUX = ['socle', 'modules', 'evenements'];
  /** Chemin d'un journal depuis la racine des données : ['socle'] ou ['modules', id]. */
  function cheminJournal(nom) { return nom === 'socle' ? ['socle'] : ['modules', nom]; }
  Dossier.cheminJournal = cheminJournal;
  /** Journal `nom` de ce dossier, comme un dossier à part entière ; null s'il n'existe pas encore (`creer` faux). */
  Dossier.prototype.journal = async function (nom, creer) {
    var h;
    try { h = await this.sousDossier(cheminJournal(nom), creer); } catch (e) { if (creer) throw e; return null; }
    var d = new Dossier(h, this.mode === 'reseau' ? 'reseau' : this.mode);
    d.nom = this.nom; d.journalNom = nom; d.prefixe = cheminJournal(nom).join('/') + '/';
    return d;
  };
  /** Dossier absent : rien à lire. Toute autre erreur (coupure du réseau, accès refusé) remonte : elle ne vaut pas « vide ». */
  function siAbsent(e) { if (!e || e.name !== 'NotFoundError') throw e; }
  /** Journaux présents dans ce dossier : [{ nom, prefixe: 'socle/' | 'modules/<id>/' }]. */
  Dossier.prototype.journauxPresents = async function () {
    var res = [];
    try { await this.handle.getDirectoryHandle('socle'); res.push({ nom: 'socle', prefixe: ['socle'] }); } catch (e) { siAbsent(e); }
    try {
      var m = await this.handle.getDirectoryHandle('modules');
      for await (var x of m.values()) if (x.kind === 'directory') res.push({ nom: x.name, prefixe: ['modules', x.name] });
    } catch (e) { siAbsent(e); }
    return res;
  };

  Dossier.prototype.lireFichier = async function (dirHandle, nom) {
    try { var f = await (await dirHandle.getFileHandle(nom)).getFile(); return new Uint8Array(await f.arrayBuffer()); }
    catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
  };

  Dossier.prototype.ecrireFichier = async function (dirHandle, nom, octets, exclusif) {
    if (exclusif) {
      var existe = true;
      try { await dirHandle.getFileHandle(nom); } catch (e) { existe = false; }
      if (existe) throw new Error('Un fichier de ce nom existe déjà : ' + nom);
    }
    var fh = await dirHandle.getFileHandle(nom, { create: true });
    var w = await fh.createWritable();
    await w.write(octets);
    await w.close();
    // Horloge du poste (0.77.0, constat S6 de l'audit) : date d'écriture du fichier donnée par le système de fichiers
    // (serveur du partage), comparée à l'horloge du poste au même instant
    try { var f = await fh.getFile(); if (typeof f.lastModified === 'number' && f.lastModified > 0) this.ecartHorloge = { ecart: Date.now() - f.lastModified, le: Date.now() }; } catch (e) { /* mesure facultative */ }
  };

  // ------------------------------------------------------------- Coffre
  /** Vrai si l'objet a la forme d'un coffre utilisable (au moins un moyen de déblocage et les comptes). */
  function coffreValide(c) {
    return !!(c && c.format === 'SIC-coffre' && Array.isArray(c.emballages) && c.emballages.length && typeof c.comptes === 'string');
  }

  /** Lit le coffre ; un coffre abîmé est signalé (coffreIllisible) et vaut absence de coffre. */
  Dossier.prototype.lireCoffre = async function () {
    var o = await this.lireFichier(this.handle, 'coffre.json');
    this.coffreIllisible = false;
    if (!o) return null;
    try {
      var c = JSON.parse(new TextDecoder().decode(o));
      if (!coffreValide(c)) throw new Error('forme inattendue');
      return c;
    } catch (e) { this.coffreIllisible = true; return null; }
  };

  var HISTORIQUE_COFFRE = 30;

  /**
   * Identifiants de connexion masqués (constat S9, 0.104.0) : à chaque écriture du coffre, l'identifiant en clair d'un
   * emballage par mot de passe est remplacé par son empreinte (sel propre au coffre, créé à la première écriture).
   * Un ancien coffre est converti à sa prochaine écriture ; la connexion accepte les deux formes.
   */
  async function masquerIdentifiants(coffre) {
    var embs = (coffre.emballages || []).filter(function (e) { return e && e.methode === 'mdp' && typeof e.login === 'string'; });
    if (!embs.length) return;
    if (!coffre.selIdentifiants) { var a = globalThis.crypto.getRandomValues(new Uint8Array(16)), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); coffre.selIdentifiants = btoa(s); }
    for (var j = 0; j < embs.length; j++) { embs[j].ident = await C.identifiantMasque(coffre.selIdentifiants, embs[j].login); delete embs[j].login; }
  }
  Dossier.masquerIdentifiants = masquerIdentifiants;

  /**
   * Écrit le coffre si personne ne l'a modifié depuis la lecture (contrôle de révision). La version
   * remplacée est d'abord copiée dans coffre-historique ; le nouveau coffre est vérifié avant et
   * relu après l'écriture, et l'ancienne version est remise en place si la relecture échoue.
   */
  Dossier.prototype.ecrireCoffre = async function (coffre, revAttendue) {
    var actuel = await this.lireCoffre();
    if (this.coffreIllisible) throw new Error('Le coffre actuel est illisible : restaurez une version précédente avant toute modification.');
    if (actuel && actuel.rev !== revAttendue) throw new Error('Le coffre a été modifié sur un autre poste. Rechargez puis recommencez.');
    coffre.rev = (revAttendue || 0) + 1;
    await masquerIdentifiants(coffre);
    if (!coffreValide(coffre)) throw new Error('Coffre incomplet : écriture refusée.');
    var octets = new TextEncoder().encode(JSON.stringify(coffre, null, 1));
    if (actuel) await this.archiverCoffre(actuel);
    await this.ecrireFichier(this.handle, 'coffre.json', octets);
    var relu = await this.lireCoffre();
    if (!relu || relu.rev !== coffre.rev) {
      if (actuel) await this.ecrireFichier(this.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(actuel, null, 1)));
      throw new Error('L’écriture du coffre n’a pas pu être vérifiée : la version précédente a été remise en place.');
    }
    // La version qui vient d'être écrite est aussi copiée : l'historique contient toujours la dernière version valide.
    try { await this.archiverCoffre(coffre); } catch (e) { /* sans conséquence sur l'écriture */ }
    return coffre;
  };

  /** Copie une version du coffre dans coffre-historique (les plus anciennes au-delà de 30 sont retirées). */
  Dossier.prototype.archiverCoffre = async function (coffre) {
    var dir = await this.sousDossier(['coffre-historique'], true);
    var nom = 'rev-' + String(coffre.rev || 0).padStart(6, '0') + '.json';
    await this.ecrireFichier(dir, nom, new TextEncoder().encode(JSON.stringify(Object.assign({}, coffre, { archiveLe: new Date().toISOString() }), null, 1)));
    var noms = [];
    for await (var f of dir.values()) if (f.kind === 'file' && /^rev-\d+\.json$/.test(f.name)) noms.push(f.name);
    noms.sort();
    for (var i = 0; i < noms.length - HISTORIQUE_COFFRE; i++) { try { await dir.removeEntry(noms[i]); } catch (e) { /* sans conséquence */ } }
  };

  /** Versions précédentes du coffre : [{ nom, rev, archiveLe, valide }], la plus récente d'abord. */
  Dossier.prototype.versionsCoffre = async function () {
    var res = [], dir;
    try { dir = await this.sousDossier(['coffre-historique'], false); } catch (e) { return res; }
    for await (var f of dir.values()) {
      if (f.kind !== 'file' || !/^rev-\d+\.json$/.test(f.name)) continue;
      var c = null;
      try { c = JSON.parse(new TextDecoder().decode(await this.lireFichier(dir, f.name))); } catch (e) { c = null; }
      res.push({ nom: f.name, rev: c ? c.rev : null, archiveLe: c ? c.archiveLe : null, valide: coffreValide(c), coffre: c });
    }
    return res.sort(function (a, b) { return a.nom < b.nom ? 1 : -1; });
  };

  /**
   * Remet en place un coffre (version de l'historique ou copie sous scellé), sans contrôle de révision :
   * réservé au cas où le coffre actuel est absent ou illisible. La révision repart au-dessus de toutes
   * les versions connues.
   */
  Dossier.prototype.restaurerCoffre = async function (coffre) {
    if (!coffreValide(coffre)) throw new Error('Ce fichier n’est pas un coffre utilisable.');
    var actuel = await this.lireCoffre();
    if (actuel) throw new Error('Le dossier contient déjà un coffre lisible : restauration inutile.');
    var versions = await this.versionsCoffre();
    var max = versions.reduce(function (m, v) { return Math.max(m, v.rev || 0); }, coffre.rev || 0);
    var c = Object.assign({}, coffre, { rev: max + 1, restaureLe: new Date().toISOString() });
    delete c.archiveLe;
    await this.ecrireFichier(this.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(c, null, 1)));
    var relu = await this.lireCoffre();
    if (!relu) throw new Error('La restauration du coffre a échoué.');
    return relu;
  };

  // ------------------------------------------------- Copie de sauvegarde complète
  /** Fichiers d'un sous-dossier, récursivement : [{ chemin, octets }]. */
  async function fichiers(dir, prefixe, res) {
    for await (var x of dir.values()) {
      if (x.kind === 'directory') await fichiers(x, prefixe + x.name + '/', res);
      else res.push({ chemin: prefixe + x.name, octets: new Uint8Array(await (await x.getFile()).arrayBuffer()) });
    }
    return res;
  }

  /**
   * Copie de sauvegarde complète : coffre et fichiers de saisie de chaque journal (socle, modules), toujours chiffrés,
   * copiés tels quels. Les instantanés (reconstruits automatiquement) et le jeu de formation (fictif) n'y figurent pas.
   */
  Dossier.prototype.copieComplete = async function () {
    var coffre = await this.lireCoffre();
    if (!coffre) throw new Error('Coffre absent ou illisible : copie impossible.');
    var liste = [], journaux = await this.journauxPresents();
    for (var j = 0; j < journaux.length; j++) {
      var pref = journaux[j].prefixe.concat(['evenements']);
      try { await fichiers(await this.sousDossier(pref, false), pref.join('/') + '/', liste); } catch (e) { siAbsent(e); }
    }
    // Fichiers de clés des documents (0.34.0) et marques d'effacement : sans eux, les documents seraient illisibles après une restauration
    var docs = [], marques = [];
    try { await fichiers(await this.sousDossier(['documents-cles'], false), '', docs); } catch (e) { siAbsent(e); }
    try { await fichiers(await this.sousDossier(['effacements'], false), '', marques); } catch (e) { siAbsent(e); }
    // Comptes provisoires : sans leurs fichiers, leurs saisies ne seraient plus vérifiables après une restauration
    var prov = [], idsP = await this.nomsProvisoires();
    for (var p0 = 0; p0 < idsP.length; p0++) { var op = await this.lireProvisoire(idsP[p0]); if (op) prov.push(op); }
    return { format: 'SIC-sauvegarde', version: 1, comptesProvisoires: prov.length ? prov : undefined, creeLe: new Date().toISOString(), coffre: coffre,
      effacements: marques.filter(function (f) { return /^EF[0-9a-f]{8,32}\.json$/.test(f.chemin); }).map(function (f) { return { nom: f.chemin, contenu: C.b64(f.octets) }; }),
      fichiers: liste.map(function (f) { return { chemin: f.chemin, contenu: C.b64(f.octets) }; }),
      documents: docs.filter(function (f) { return NOM_CLES_DOC.test(f.chemin); }).map(function (f) { return { nom: f.chemin, contenu: C.b64(f.octets) }; }) };
  };

  /** Restaure une copie complète dans un dossier vide. */
  Dossier.prototype.restaurerCopie = async function (copie) {
    if (!copie || copie.format !== 'SIC-sauvegarde' || !coffreValide(copie.coffre) || !Array.isArray(copie.fichiers)) throw new Error('Ce fichier n’est pas une copie de sauvegarde de l’outil.');
    for await (var k of this.handle.keys()) { if (k) throw new Error('Le dossier n’est pas vide : choisissez un dossier vide pour restaurer la copie.'); }
    // Marques d'effacement de la copie (ANS-5) : restaurées, et les saisies effacées ne sont pas remises
    var effaces = new Set();
    if (Array.isArray(copie.effacements) && copie.effacements.length) {
      var de = await this.sousDossier(['effacements'], true);
      for (var e0 = 0; e0 < copie.effacements.length; e0++) {
        var m0 = copie.effacements[e0];
        if (!/^EF[0-9a-f]{8,32}\.json$/.test(m0.nom || '')) continue;
        var o0 = C.deb64(m0.contenu);
        await this.ecrireFichier(de, m0.nom, o0);
        try { (JSON.parse(new TextDecoder().decode(o0)).noms || []).forEach(function (n) { effaces.add(n); }); } catch (err) { /* marque illisible */ }
      }
    }
    for (var p1 = 0; p1 < (copie.comptesProvisoires || []).length; p1++) if (copie.comptesProvisoires[p1]) await this.ecrireProvisoire(copie.comptesProvisoires[p1]);
    var remis = 0;
    for (var i = 0; i < copie.fichiers.length; i++) {
      var f = copie.fichiers[i], c = cheminSur(f.chemin);
      if (!c) continue;
      if (effaces.has(c.parties[c.parties.length - 1])) continue;
      remis++;
      var dir = await this.sousDossier(c.journal.concat(c.parties.slice(0, -1)), true);
      await this.ecrireFichier(dir, c.parties[c.parties.length - 1], C.deb64(f.contenu));
    }
    if (Array.isArray(copie.documents) && copie.documents.length) {
      var dd = await this.sousDossier(['documents-cles'], true);
      for (var k2 = 0; k2 < copie.documents.length; k2++) { var x2 = copie.documents[k2]; if (NOM_CLES_DOC.test(x2.nom || '')) await this.ecrireFichier(dd, x2.nom, C.deb64(x2.contenu)); }
    }
    // Coffre restauré : l'administrateur renouvellera les clés avant toute saisie (trousseau, 0.5.0)
    var coffre = copie.coffre.version === 2 ? Object.assign({}, copie.coffre, { restaureLe: new Date().toISOString() }) : copie.coffre;
    await this.ecrireFichier(this.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(coffre, null, 1)));
    return remis;
  };

  /**
   * Chemin sûr d'un fichier de saisie : [journal]/evenements/AAAA/MM/nom.enc, où journal est « socle »,
   * « modules/<id> », ou absent (chemin relatif au dossier d'un journal ; dans une copie de sauvegarde : ancien
   * rangement d'Isocont, repris dans modules/isocont). Retourne { journal: [...], parties: [evenements, AAAA, MM, nom] } ou null.
   */
  function cheminSur(chemin, relatif) {
    var p = String(chemin || '').split('/');
    if (p.some(function (x) { return !x || x === '..' || x === '.'; })) return null;
    var journal = p[0] === 'socle' ? p.slice(0, 1) : p[0] === 'modules' && /^[a-z][a-z0-9-]{1,30}$/.test(p[1] || '') ? p.slice(0, 2) : [];
    var parties = p.slice(journal.length);
    // Dossier du mois (avant la 0.33.0) ou du jour : evenements/AAAA/MM[/JJ]/nom.enc
    var jour = parties.length === 5;
    if (!((parties.length === 4 || jour) && parties[0] === 'evenements' && /^\d{4}$/.test(parties[1]) && /^\d{2}$/.test(parties[2]) && (!jour || /^\d{2}$/.test(parties[3])) && /\.enc$/.test(parties[parties.length - 1]))) return null;
    if (!journal.length && !relatif) journal = ['modules', 'isocont'];
    return { journal: journal, parties: parties };
  }

  /**
   * Met un fichier de saisie à l'écart dans quarantaine/AAAA/MM (copie relue, puis retrait du dossier
   * en service). Rien n'est supprimé : le service informatique peut l'examiner ou le restaurer.
   */
  Dossier.prototype.mettreEnQuarantaine = async function (chemin) {
    var c = cheminSur(chemin, true);
    if (!c) throw new Error('Chemin de fichier inattendu : ' + chemin);
    var parties = c.parties, j = c.journal;   // quarantaine du journal concerné
    var source = await this.sousDossier(j.concat(parties.slice(0, -1)), false), nom = parties[parties.length - 1];
    var octets = await this.lireFichier(source, nom);
    if (!octets) throw new Error('Fichier introuvable : ' + chemin);
    var sous = ['quarantaine'].concat(parties.slice(1, -1));
    var dest = await this.sousDossier(j.concat(sous), true);
    await this.ecrireFichier(dest, nom, octets);
    var relu = await this.lireFichier(dest, nom);
    if (!relu || relu.length !== octets.length) throw new Error('La copie en quarantaine n’a pas pu être vérifiée : le fichier est laissé en place.');
    await source.removeEntry(nom);
    return j.concat(sous, [nom]).join('/');
  };

  /**
   * Réparation depuis une copie de sauvegarde complète : ne remet que les fichiers de saisie absents du
   * dossier en service ou illisibles (`illisibles` : Set de noms), jamais un fichier présent et lisible.
   * `verifier(nom, octets)` doit confirmer que le fichier de la copie s'ouvre avec la clé actuelle.
   * Un fichier illisible remplacé est d'abord mis en quarantaine.
   * Retourne { remis: [chemin], invalides: [chemin], dejaPresents: n }.
   */
  Dossier.prototype.reparerDepuisCopie = async function (copie, illisibles, verifier, filtreEffacements) {
    if (!copie || copie.format !== 'SIC-sauvegarde' || !Array.isArray(copie.fichiers)) throw new Error('Ce fichier n’est pas une copie de sauvegarde de l’outil.');
    var res = { remis: [], invalides: [], dejaPresents: 0 }, presents = new Set();
    var journaux = await this.journauxPresents();
    for (var k = 0; k < journaux.length; k++) {
      var dj = await this.journal(journaux[k].nom, false);
      if (dj) (await dj.nomsEvenements()).forEach(function (n) { presents.add(n); });
    }
    illisibles = illisibles || new Set();
    var effaces = await this.nomsEffaces(filtreEffacements);
    for (var i = 0; i < copie.fichiers.length; i++) {
      var f = copie.fichiers[i], c = cheminSur(f.chemin);
      if (!c) continue;
      var parties = c.parties, nom = parties[parties.length - 1], chemin = c.journal.concat(parties).join('/');
      if (effaces.has(nom)) continue;   // saisie effacée (ANS-5) : jamais remise
      if (presents.has(nom) && !illisibles.has(nom)) { res.dejaPresents++; continue; }
      var octets;
      try { octets = C.deb64(f.contenu); if (!(await verifier(nom, octets))) throw new Error('contenu inattendu'); }
      catch (e) { res.invalides.push(f.chemin); continue; }
      if (presents.has(nom)) { try { await this.mettreEnQuarantaine(chemin); } catch (e) { res.invalides.push(f.chemin); continue; } }
      var dir = await this.sousDossier(c.journal.concat(parties.slice(0, -1)), true);
      await this.ecrireFichier(dir, nom, octets);
      res.remis.push(chemin);
    }
    return res;
  };

  /** Noms des fichiers de saisie présents sur le partage. */
  Dossier.prototype.nomsEvenements = async function () {
    var noms = new Set(), racine;
    try { racine = await this.sousDossier(['evenements'], false); } catch (e) { return noms; }
    for await (var an of racine.values()) {
      if (an.kind !== 'directory') continue;
      for await (var mois of an.values()) {
        if (mois.kind !== 'directory') continue;
        for await (var f of mois.values()) {
          if (f.kind === 'file' && /\.enc$/.test(f.name)) noms.add(f.name);
          else if (f.kind === 'directory' && /^\d{2}$/.test(f.name)) for await (var g of f.values()) if (g.kind === 'file' && /\.enc$/.test(g.name)) noms.add(g.name);
        }
      }
    }
    return noms;
  };

  // ------------------------------------------------------ Repères d'intégrité
  /** Repère d'un agent : nombre de ses saisies et identifiant de la dernière (chiffré). */
  Dossier.prototype.ecrireRepere = async function (cle, agent, repere) {
    var dir = await this.sousDossier(['reperes'], true), nom = agent.replace(/[^a-zA-Z0-9_-]/g, '_') + '.enc';
    await this.ecrireFichier(dir, nom, await C.chiffrerJSON(cle, Object.assign({ agent: agent }, repere), 'repere:' + nom));
  };

  /** Repère d'un agent, ou null (absent ou illisible). */
  Dossier.prototype.lireRepere = async function (cle, agent) {
    try {
      var dir = await this.sousDossier(['reperes'], false), nom = agent.replace(/[^a-zA-Z0-9_-]/g, '_') + '.enc';
      var o = await this.lireFichier(dir, nom);
      return o ? await C.dechiffrerJSON(cle, o, 'repere:' + nom) : null;
    } catch (e) { return null; }
  };

  // ------------------------------------------------------ Traces des consultations (ANS-3, 0.101.0)
  // consultations\AAAA\MM\<agent>-<n>-<aléa>.json : un lot de traces, chiffré et signé, jamais modifié ; un mois entier
  // est supprimé à la fin de la durée de conservation (consultations.js). consultations\reperes\<agent>.enc : dernier
  // numéro de lot écrit par l'agent (chiffré par la clé de plateforme).
  // `rep` : autre registre tenu de la même façon (« connexions », 0.158.0).
  function partiesMois(mois) { var m = /^(\d{4})-(\d{2})$/.exec(mois || ''); if (!m) throw new Error('Mois inattendu : ' + mois); return [m[1], m[2]]; }
  Dossier.prototype.ecrireConsultation = async function (mois, nom, objet, rep) {
    if (!/^[a-zA-Z0-9_-]+\.json$/.test(nom)) throw new Error('Nom de lot inattendu.');
    var dir = await this.sousDossier([rep || 'consultations'].concat(partiesMois(mois)), true);
    await this.ecrireFichier(dir, nom, new TextEncoder().encode(JSON.stringify(objet)), true);
  };
  /** Lots d'un mois : [{ nom, objet }] (fichier illisible : objet null). */
  Dossier.prototype.lireConsultations = async function (mois, rep) {
    var dir, res = [];
    try { dir = await this.sousDossier([rep || 'consultations'].concat(partiesMois(mois)), false); } catch (e) { return res; }
    for await (var f of dir.values()) {
      if (f.kind !== 'file' || !/\.json$/.test(f.name)) continue;
      var o = await this.lireFichier(dir, f.name), objet = null;
      try { objet = o ? JSON.parse(new TextDecoder().decode(o)) : null; } catch (e) { objet = null; }
      res.push({ nom: f.name, objet: objet });
    }
    return res;
  };
  /** Mois qui ont des traces (« AAAA-MM »), triés. */
  Dossier.prototype.moisConsultations = async function (rep) {
    var res = [], racine;
    try { racine = await this.sousDossier([rep || 'consultations'], false); } catch (e) { return res; }
    for await (var an of racine.values()) {
      if (an.kind !== 'directory' || !/^\d{4}$/.test(an.name)) continue;
      for await (var m of an.values()) if (m.kind === 'directory' && /^\d{2}$/.test(m.name)) res.push(an.name + '-' + m.name);
    }
    return res.sort();
  };
  /** Supprime les traces d'un mois (purge à la fin de la durée de conservation). */
  Dossier.prototype.supprimerMoisConsultations = async function (mois, rep) {
    var p = partiesMois(mois), an;
    try { an = await this.sousDossier([rep || 'consultations', p[0]], false); } catch (e) { return; }
    try { await an.removeEntry(p[1], { recursive: true }); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    var reste = false;
    for await (var x of an.values()) { reste = !!x; if (reste) break; }
    if (!reste) { try { await (await this.sousDossier([rep || 'consultations'], false)).removeEntry(p[0], { recursive: true }); } catch (e) { /* déjà absent */ } }
  };
  Dossier.prototype.ecrireRepereConsultations = async function (cle, agent, repere, rep) {
    var dir = await this.sousDossier([rep || 'consultations', 'reperes'], true), nom = agent.replace(/[^a-zA-Z0-9_-]/g, '_') + '.enc';
    await this.ecrireFichier(dir, nom, await C.chiffrerJSON(cle, Object.assign({ agent: agent }, repere), 'repere-' + (rep || 'consultations') + ':' + nom));
  };
  /** Repères de tous les agents : { agent: n } (repère illisible écarté). */
  Dossier.prototype.lireReperesConsultations = async function (cle, rep) {
    var res = {}, dir;
    try { dir = await this.sousDossier([rep || 'consultations', 'reperes'], false); } catch (e) { return res; }
    for await (var f of dir.values()) {
      if (f.kind !== 'file' || !/\.enc$/.test(f.name)) continue;
      try { var r = await C.dechiffrerJSON(cle, await this.lireFichier(dir, f.name), 'repere-' + (rep || 'consultations') + ':' + f.name); if (r && r.agent) res[r.agent] = +r.n || 0; } catch (e) { /* illisible */ }
    }
    return res;
  };

  // ------------------------------------------------------ Dossier des exports
  /** Chemin relatif sûr (« exports », « exports/2026 »…) : segments simples, jamais « .. ». */
  function cheminExport(chemin) {
    var parties = String(chemin || '').replace(/\\/g, '/').split('/').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!parties.length || parties.some(function (x) { return x === '.' || x === '..' || !/^[\p{L}\p{N}_ .()'-]{1,60}$/u.test(x); })) return null;
    return parties;
  }
  var RESERVES = ['evenements', 'instantanes', 'coffre-historique', 'comptes-provisoires', 'reperes', 'quarantaine', 'preferences', 'formation', 'socle', 'modules', 'documents-cles', 'documents-presence', 'effacements', 'pieces', 'consultations', 'connexions', 'tri-copies', 'echange-gardien', 'sauvegarde-dpi'];

  /**
   * Enregistre un fichier exporté (PDF, CSV…) dans le dossier des exports, sous-dossier `categorie`.
   * Un fichier de même nom n'est jamais écrasé (suffixe -2, -3…). Retourne le chemin relatif écrit.
   */
  Dossier.prototype.ecrireExport = async function (dossierExports, categorie, nom, octets) {
    var base = cheminExport(dossierExports);
    if (!base) throw new Error('Dossier des exports mal défini : « ' + dossierExports + ' ».');
    if (RESERVES.indexOf(base[0].toLowerCase()) >= 0) throw new Error('Le dossier des exports ne peut pas être un dossier réservé de l’outil (« ' + base[0] + ' »).');
    var sous = Array.isArray(categorie) ? categorie : (categorie ? [categorie] : []);
    if (sous.some(function (x) { return !cheminExport(x) || cheminExport(x).length !== 1; })) throw new Error('Sous-dossier d’export inattendu.');
    var chemin = base.concat(sous);
    var dir = await this.sousDossier(chemin, true);
    var propre = String(nom).replace(/[\\/:*?"<>|]+/g, '_');
    var point = propre.lastIndexOf('.'), racine = point > 0 ? propre.slice(0, point) : propre, ext = point > 0 ? propre.slice(point) : '';
    var final = propre, k = 2;
    while (await this.lireFichier(dir, final)) final = racine + '-' + k++ + ext;
    await this.ecrireFichier(dir, final, octets, true);
    return chemin.concat([final]).join('/');
  };

  /** Fichiers du dossier des exports : [{ chemin, nom, categorie, taille, modifieLe }], les plus récents d'abord. */
  Dossier.prototype.listerExports = async function (dossierExports) {
    var base = cheminExport(dossierExports), res = [];
    if (!base) return res;
    var racine;
    try { racine = await this.sousDossier(base, false); } catch (e) { return res; }
    async function parcourir(dir, prefixe) {
      for await (var x of dir.values()) {
        if (x.kind === 'directory') await parcourir(x, prefixe.concat([x.name]));
        else { var f = await x.getFile(); res.push({ chemin: base.concat(prefixe, [x.name]).join('/'), nom: x.name, categorie: prefixe.join('/'), taille: f.size, modifieLe: f.lastModified }); }
      }
    }
    await parcourir(racine, []);
    return res.sort(function (a, b) { return b.modifieLe - a.modifieLe; });
  };

  async function fichierExport(d, chemin) {
    var parties = cheminExport(chemin);
    if (!parties || parties.length < 2) throw new Error('Chemin inattendu : ' + chemin);
    return { dir: await d.sousDossier(parties.slice(0, -1), false), nom: parties[parties.length - 1] };
  }
  Dossier.prototype.lireExport = async function (chemin) {
    var x = await fichierExport(this, chemin);
    var o = await this.lireFichier(x.dir, x.nom);
    if (!o) throw new Error('Fichier introuvable : ' + chemin);
    return o;
  };
  Dossier.prototype.supprimerExport = async function (chemin) {
    var x = await fichierExport(this, chemin);
    await x.dir.removeEntry(x.nom);
  };
  SIC.cheminExport = cheminExport;

  // ------------------------------------------------------ Pièces jointes (Messagerie, 0.23.0)
  /**
   * Fichier joint, chiffré par la clé du journal, rangé à part des saisies : pieces/<id>.enc (jamais modifié). Le nom,
   * le type et la taille restent dans la saisie qui le cite ; le fichier n'est lu qu'à l'ouverture.
   */
  function nomPiece(id) { if (!/^PJ[0-9a-f]{8,32}$/.test(id || '')) throw new Error('Identifiant de pièce jointe invalide.'); return id + '.enc'; }
  Dossier.prototype.ecrirePiece = async function (cle, id, octets) {
    var dir = await this.sousDossier(['pieces'], true), nom = nomPiece(id);
    await this.ecrireFichier(dir, nom, await C.chiffrerOctets(cle, octets, 'piece:' + nom), true);
  };
  Dossier.prototype.lirePiece = async function (cle, id) {
    var nom = nomPiece(id), dir;
    try { dir = await this.sousDossier(['pieces'], false); } catch (e) { return null; }
    var o = await this.lireFichier(dir, nom);
    return o ? C.dechiffrerOctets(cle, o, 'piece:' + nom) : null;
  };

  // ------------------------------------------------------ Préférences d'un agent
  /** Préférences d'affichage d'un agent (thème…), chiffrées, une par agent : preferences/<agent>.enc. */
  Dossier.prototype.ecrirePreferences = async function (cle, agent, prefs) {
    var dir = await this.sousDossier(['preferences'], true), nom = agent.replace(/[^a-zA-Z0-9_-]/g, '_') + '.enc';
    await this.ecrireFichier(dir, nom, await C.chiffrerJSON(cle, Object.assign({}, prefs, { agent: agent }), 'pref:' + nom));
  };

  Dossier.prototype.lirePreferences = async function (cle, agent) {
    try {
      var dir = await this.sousDossier(['preferences'], false), nom = agent.replace(/[^a-zA-Z0-9_-]/g, '_') + '.enc';
      var o = await this.lireFichier(dir, nom);
      var p = o ? await C.dechiffrerJSON(cle, o, 'pref:' + nom) : null;
      return p && p.agent === agent ? p : {};
    } catch (e) { return {}; }
  };

  Dossier.prototype.lireReperes = async function (cle) {
    var res = [], dir;
    try { dir = await this.sousDossier(['reperes'], false); } catch (e) { return res; }
    for await (var f of dir.values()) {
      if (f.kind !== 'file' || !/\.enc$/.test(f.name)) continue;
      try { res.push(await C.dechiffrerJSON(cle, await this.lireFichier(dir, f.name), 'repere:' + f.name)); }
      catch (e) { res.push({ agent: f.name.replace(/\.enc$/, ''), illisible: true }); }
    }
    return res;
  };

  // ---------------------------------------------------------- Clés des documents (0.34.0)
  /*
   * Un fichier par document : la clé du document (une par génération) emballée pour chaque clé de partage, avec les
   * parties publiques attestées. Effacement (corbeille échue) : le fichier est supprimé et une marque « .efface » le
   * remplace, pour que le dossier de secours ne le recopie pas ; les versions du journal deviennent illisibles.
   */
  var NOM_CLES_DOC = /^DC[0-9a-f]{8,32}\.(json|efface)$/;
  function nomClesDoc(id, ext) { var n = id + '.' + (ext || 'json'); if (!NOM_CLES_DOC.test(n)) throw new Error('Identifiant de document invalide.'); return n; }
  Dossier.prototype.ecrireClesDocument = async function (id, objet) {
    var dir = await this.sousDossier(['documents-cles'], true);
    if (await this.lireFichier(dir, nomClesDoc(id, 'efface'))) throw new Error('Document effacé.');
    await this.ecrireFichier(dir, nomClesDoc(id), new TextEncoder().encode(JSON.stringify(objet)));
  };
  Dossier.prototype.lireClesDocument = async function (id) {
    var dir; try { dir = await this.sousDossier(['documents-cles'], false); } catch (e) { return null; }
    var o = await this.lireFichier(dir, nomClesDoc(id));
    try { return o ? JSON.parse(new TextDecoder().decode(o)) : null; } catch (e) { return null; }
  };
  Dossier.prototype.effacerClesDocument = async function (id) {
    var dir = await this.sousDossier(['documents-cles'], true);
    await this.ecrireFichier(dir, nomClesDoc(id, 'efface'), new TextEncoder().encode(JSON.stringify({ efface: new Date().toISOString() })));
    try { await dir.removeEntry(nomClesDoc(id)); } catch (e) { /* déjà absent */ }
  };

  /**
   * Présence sur un document (0.37.0) : `documents-presence/<document>.<agent>.json`, réécrit toutes les quelques secondes
   * par le poste qui a le document ouvert et retiré à la fermeture ; contenu chiffré par la clé du document. Ni copié par
   * le miroir, ni gardé dans les sauvegardes (information de l'instant).
   */
  var NOM_PRESENCE = /^(DC[0-9a-f]{8,32})\.([A-Za-z0-9_-]{1,60})\.json$/;
  Dossier.prototype.ecrirePresence = async function (id, agent, objet) {
    var n = id + '.' + agent + '.json'; if (!NOM_PRESENCE.test(n)) throw new Error('Présence : nom invalide.');
    await this.ecrireFichier(await this.sousDossier(['documents-presence'], true), n, new TextEncoder().encode(JSON.stringify(objet)));
  };
  Dossier.prototype.lirePresences = async function (id) {
    var dir; try { dir = await this.sousDossier(['documents-presence'], false); } catch (e) { return []; }
    var res = [];
    for await (var h of dir.values()) {
      var m = h.kind === 'file' && NOM_PRESENCE.exec(h.name);
      if (!m || m[1] !== id) continue;
      try { var f = await h.getFile(), o = JSON.parse(new TextDecoder().decode(new Uint8Array(await f.arrayBuffer()))); res.push({ agent: m[2], modifie: f.lastModified, objet: o }); } catch (e) { /* fichier en cours d'écriture */ }
    }
    return res;
  };
  Dossier.prototype.retirerPresence = async function (id, agent) {
    try { var dir = await this.sousDossier(['documents-presence'], false); await dir.removeEntry(id + '.' + agent + '.json'); } catch (e) { /* déjà absent */ }
  };

  // ---------------------------------------------------------- Événements
  function horodatageCompact(iso) { return iso.replace(/[-:]/g, '').replace(/\.\d+/, ''); }

  /**
   * Rangement par jour (0.33.0, décision du porteur du 12 novembre 2026, bascule automatique) : evenements/AAAA/MM/JJ/
   * d'après l'horodatage de la saisie (UTC). Les saisies déjà écrites ne sont jamais déplacées (journal en ajout seul) :
   * la lecture prend les deux rangements.
   */
  Dossier.prototype.ecrireEvenement = async function (cle, evt) {
    var mois = evt.at.slice(0, 10).split('-');
    var dir = await this.sousDossier(['evenements', mois[0], mois[1], mois[2]], true);
    var nom = evt.id + '.enc';
    var octets = await C.chiffrerJSON(cle, evt, 'evt:' + nom);
    await this.ecrireFichier(dir, nom, octets, true);
    return nom;
  };

  function moisClos(cle, maintenant) {
    var d = new Date(maintenant); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1);
    return cle < d.toISOString().slice(0, 7);
  }

  /** Raison lisible d'un échec de lecture d'une saisie (diagnostic d'intégrité). */
  function diagnosticLecture(err, taille) {
    if (taille === 0) return 'fichier vide (0 octet) : écriture interrompue, ou fichier remplacé par un service de synchronisation (OneDrive, Google Drive…)';
    if (taille != null && taille < 40) return 'fichier tronqué (' + taille + ' octets)';
    var m = (err && (err.name + ' ' + err.message)) || String(err);
    if (/nom incohérent/.test(m)) return 'contenu d’une autre saisie (fichier renommé ou copié sous un autre nom)';
    if (/OperationError|decrypt|déchiffr/i.test(m)) return 'déchiffrement impossible (' + taille + ' octets) : fichier modifié, chiffré avec une autre clé, ou contenu remplacé';
    if (/NotReadable|NotAllowed|Security/i.test(m)) return 'lecture refusée par le système (' + m.trim() + ') : fichier verrouillé, hors ligne ou en cours de synchronisation';
    return m.trim() + (taille != null ? ' (' + taille + ' octets)' : '');
  }

  /** Applique `f` aux éléments par lots de `n` traités en parallèle (lots successifs). */
  var LOT_LECTURE = 32;
  async function parLots(liste, n, f) {
    for (var i = 0; i < liste.length; i += n) await Promise.all(liste.slice(i, i + n).map(function (x) { return f(x); }));
  }
  Dossier.parLots = parLots;

  async function lireEvenement(cle, fichier) {
    var octets = new Uint8Array(await (await fichier.getFile()).arrayBuffer());
    var e = await C.dechiffrerJSON(cle, octets, 'evt:' + fichier.name);
    if (e.id + '.enc' !== fichier.name) throw new Error('nom incohérent');
    return e;
  }

  /**
   * Lit les saisies absentes de `connus` (noms de fichiers déjà chargés) :
   * instantané du mois s'il existe, puis fichiers individuels restants.
   * Écrit les instantanés manquants ou incomplets des mois clos.
   * `options.recents` (0.21.1, test de charge) : seuls le mois en cours et le mois précédent sont parcourus ; les mois
   * clos, dont la liste des fichiers ne change plus en temps normal, sont parcourus par la lecture complète (connexion,
   * puis à intervalle régulier), qui rattrape une saisie arrivée tard (poste hors réseau, dossier de secours).
   */
  Dossier.prototype.lireNouveaux = async function (cle, connus, options) {
    var res = { evenements: [], rejetes: [], instantanes: 0 };
    var racine;
    try { racine = await this.sousDossier(['evenements'], false); } catch (e) { return res; }
    var maintenant = Date.now();
    // Lecture rapide : jours d'avant-hier à aujourd'hui (UTC) ; une saisie arrivée plus tard (poste hors réseau) est
    // rattrapée par la lecture complète, comme pour les mois clos
    var limiteJours = new Date(maintenant - 2 * 864e5).toISOString().slice(0, 10);
    // Parcours interrompu (dossier modifié pendant la lecture par une saisie d'un autre poste, partage momentanément
    // indisponible) : les saisies déjà lues sont rendues avec `interrompu`, jamais perdues (elles sont déjà dans
    // `connus`) ; le reste est lu à la synchronisation suivante.
    try { await parcourirMois(this); } catch (e) { res.interrompu = (e && (e.name + ' ' + e.message)) || String(e); }
    return res;
    async function parcourirMois(dossier) {
    for await (var an of racine.values()) {
      if (an.kind !== 'directory') continue;
      for await (var mois of an.values()) {
        if (mois.kind !== 'directory') continue;
        var cleMois = an.name + '-' + mois.name;
        if (options && options.recents && moisClos(cleMois, maintenant)) continue;
        // Fichiers du mois (ancien rangement) et des dossiers du jour ; lecture rapide : jours récents seulement
        var fichiers = [], chemins = {}, jourDe = {}, base = 'evenements/' + an.name + '/' + mois.name + '/';
        for await (var f of mois.values()) {
          if (f.kind === 'file' && /\.enc$/.test(f.name)) { fichiers.push(f); chemins[f.name] = base + f.name; }
          else if (f.kind === 'directory' && /^\d{2}$/.test(f.name)) {
            if (options && options.recents && cleMois + '-' + f.name < limiteJours) continue;
            for await (var g of f.values()) if (g.kind === 'file' && /\.enc$/.test(g.name)) { fichiers.push(g); chemins[g.name] = base + f.name + '/' + g.name; jourDe[g.name] = cleMois + '-' + f.name; }
          }
        }
        var nouveaux = fichiers.filter(function (x) { return !connus.has(x.name); });
        if (!nouveaux.length) continue;
        var clos = moisClos(cleMois, maintenant) && !(options && options.sansInstantanes);
        var duMois = {}, rejetsMois = 0;
        if (clos) {
          var snap = await dossier.lireInstantane(cle, cleMois);
          if (snap) snap.evenements.forEach(function (e) { duMois[e.id + '.enc'] = e; });
        }
        // Instantanés des jours clos du mois en cours et du précédent (0.118.0, lot D de l'ouverture plus rapide) : un
        // jour d'avant-hier ou plus ancien a sa copie groupée, comme un mois clos, au lieu d'un fichier lu par saisie
        var joursClos = [], snapsJours = {};
        if (!clos && !(options && options.sansInstantanes)) {
          var vus = {};
          nouveaux.forEach(function (x) { var j = jourDe[x.name]; if (j && j < limiteJours && !vus[j]) { vus[j] = true; joursClos.push(j); } });
          await parLots(joursClos, 8, async function (j) {
            var sj = await dossier.lireInstantane(cle, j);
            snapsJours[j] = sj;
            if (sj) sj.evenements.forEach(function (e) { if (jourDe[e.id + '.enc'] === j) duMois[e.id + '.enc'] = e; });
          });
        }
        // Fichiers restants lus par lots en parallèle (le partage répond à plusieurs demandes à la fois ; test de charge
        // du 16 novembre 2026) ; résultat et diagnostics identiques à une lecture une à une, dans l'ordre des fichiers
        var aLire = fichiers.filter(function (x) { return !duMois[x.name] && !connus.has(x.name); }), echecs = [];
        await parLots(aLire, LOT_LECTURE, async function (f) {
          try { duMois[f.name] = await lireEvenement(cle, f); }
          catch (err) {
            var taille = null; try { taille = (await f.getFile()).size; } catch (e2) { /* taille inconnue */ }
            echecs.push({ f: f, rejet: { nom: f.name, chemin: chemins[f.name], raison: diagnosticLecture(err, taille), taille: taille } });
          }
        });
        echecs.sort(function (a, b) { return aLire.indexOf(a.f) - aLire.indexOf(b.f); }).forEach(function (x) { rejetsMois++; res.rejetes.push(x.rejet); });
        // Un fichier illisible n'est pas marqué comme connu : il est relu à la synchronisation suivante
        // (un échec passager — réseau, fichier en cours de synchronisation — ne doit pas masquer une saisie).
        nouveaux.forEach(function (x) {
          if (!duMois[x.name]) return;
          connus.add(x.name);
          res.evenements.push(duMois[x.name]);
        });
        // Instantané : seulement si tous les fichiers du mois sont lisibles et en main.
        if (clos && !rejetsMois && fichiers.every(function (x) { return duMois[x.name]; })) {
          var evts = fichiers.map(function (x) { return duMois[x.name]; });
          if (!snap || snap.evenements.length !== evts.length) {
            try { await dossier.ecrireInstantane(cle, cleMois, evts); res.instantanes++; } catch (err) { /* sans conséquence */ }
          }
          // Mois clos : ses instantanés de jours ne servent plus
          if (!snap || snap.evenements.length !== evts.length) { try { await dossier.supprimerInstantanesJours(cleMois); } catch (err) { /* sans conséquence */ } }
        }
        // Instantané d'un jour clos : seulement si tous ses fichiers sont lisibles et en main
        if (joursClos.length) {
          var echoues = {};
          echecs.forEach(function (x) { echoues[jourDe[x.f.name]] = true; });
          for (var jj = 0; jj < joursClos.length; jj++) {
            var jour = joursClos[jj];
            if (echoues[jour]) continue;
            var duJour = fichiers.filter(function (x) { return jourDe[x.name] === jour; });
            if (!duJour.every(function (x) { return duMois[x.name]; })) continue;
            var sjr = snapsJours[jour];
            if (!sjr || sjr.evenements.length !== duJour.length) {
              try { await dossier.ecrireInstantane(cle, jour, duJour.map(function (x) { return duMois[x.name]; })); res.instantanes++; } catch (err) { /* sans conséquence */ }
            }
          }
        }
      }
    }
    }
  };

  /**
   * Relit une saisie de ce journal par son nom (« <id>.enc ») : dossier du jour, dossier du mois (rangement d'avant
   * 0.33.0), à défaut instantané du mois. Sert aux contenus allégés en mémoire (anciennes versions des documents).
   */
  Dossier.prototype.lireEvenementNom = async function (cle, nom) {
    var m = /^(\d{4})(\d{2})(\d{2})T/.exec(nom || '');
    if (!m) return null;
    var chemins = [['evenements', m[1], m[2], m[3]], ['evenements', m[1], m[2]]];
    for (var i = 0; i < chemins.length; i++) {
      var dir = null;
      try { dir = await this.sousDossier(chemins[i], false); } catch (e) { continue; }
      var fh = null;
      try { fh = await dir.getFileHandle(nom); } catch (e) { continue; }
      return lireEvenement(cle, { name: nom, getFile: function () { return fh.getFile(); } });
    }
    var snap = await this.lireInstantane(cle, m[1] + '-' + m[2]);
    var id = nom.replace(/\.enc$/, '');
    return snap ? snap.evenements.filter(function (e) { return e.id === id; })[0] || null : null;
  };

  // ------------------------------------------- Effacement des données échues (lot ANS-5, 0.103.0)
  /** Dossier qui contient le fichier d'une saisie (dossier du jour, ou du mois avant la 0.33.0), ou null. */
  async function dossierSaisie(d, nom) {
    var m = /^(\d{4})(\d{2})(\d{2})T/.exec(nom || '');
    if (!m || !/^[A-Za-z0-9._-]+\.enc$/.test(nom)) return null;
    var chemins = [['evenements', m[1], m[2], m[3]], ['evenements', m[1], m[2]]];
    for (var i = 0; i < chemins.length; i++) {
      var dir = null;
      try { dir = await d.sousDossier(chemins[i], false); await dir.getFileHandle(nom); return dir; } catch (e) { /* autre rangement */ }
    }
    return null;
  }
  /** Octets chiffrés du fichier d'une saisie de ce journal (empreinte avant effacement), ou null. */
  Dossier.prototype.octetsEvenement = async function (nom) {
    var dir = await dossierSaisie(this, nom);
    return dir ? this.lireFichier(dir, nom) : null;
  };
  /** Supprime le fichier d'une saisie de ce journal ; vrai s'il existait. */
  Dossier.prototype.supprimerEvenement = async function (nom) {
    var dir = await dossierSaisie(this, nom);
    if (!dir) return false;
    await dir.removeEntry(nom);
    return true;
  };
  /** Supprime l'instantané d'un mois de ce journal (il contient les saisies effacées ; reconstruit ensuite). */
  Dossier.prototype.supprimerInstantane = async function (cleMois) {
    try { await this.supprimerInstantanesJours(cleMois); } catch (e) { /* aucun instantané de jour */ }
    try { var dir = await this.sousDossier(['instantanes'], false); await dir.removeEntry(cleMois + '.enc'); return true; } catch (e) { return false; }
  };
  /** Supprime les instantanés des jours d'un mois (« AAAA-MM-JJ.enc », 0.118.0) : mois devenu clos, ou effacement. */
  Dossier.prototype.supprimerInstantanesJours = async function (cleMois) {
    var dir;
    try { dir = await this.sousDossier(['instantanes'], false); } catch (e) { return 0; }
    var noms = [];
    for await (var f of dir.values()) if (f.kind === 'file' && f.name.indexOf(cleMois + '-') === 0 && /^\d{4}-\d{2}-\d{2}\.enc$/.test(f.name)) noms.push(f.name);
    for (var i = 0; i < noms.length; i++) await dir.removeEntry(noms[i]);
    return noms.length;
  };
  /**
   * Marque d'effacement (dossier des données) : effacements/<id>.json, en clair, liste des noms des fichiers de saisie
   * supprimés. Le dossier de secours, la réparation depuis une copie et la restauration ne les remettent jamais.
   */
  Dossier.prototype.ecrireEffacement = async function (id, objet) {
    if (!/^EF[0-9a-f]{8,32}$/.test(id || '')) throw new Error('Identifiant d’effacement invalide.');
    var dir = await this.sousDossier(['effacements'], true);
    await this.ecrireFichier(dir, id + '.json', new TextEncoder().encode(JSON.stringify(objet, null, 1)));
  };
  /**
   * Noms des fichiers de saisie effacés. `filtre` (async, marque → vrai si elle est authentique) : fourni par la session
   * (0.109.0, tests d'attaque) ; une marque glissée sur le partage par un agent (non signée par un administrateur, sans
   * prise d'acte au journal) est ignorée et comptée dans `refusees` (tableau facultatif). Sans filtre : toutes les marques.
   */
  Dossier.prototype.nomsEffaces = async function (filtre, refusees) {
    var noms = new Set(), dir;
    try { dir = await this.sousDossier(['effacements'], false); } catch (e) { siAbsent(e); return noms; }
    for await (var f of dir.values()) {
      if (f.kind !== 'file' || !/\.json$/.test(f.name)) continue;
      var o;
      try { o = JSON.parse(new TextDecoder().decode(new Uint8Array(await (await f.getFile()).arrayBuffer()))); } catch (e) { continue; /* marque illisible */ }
      if (filtre && !(await filtre(o))) { if (refusees) refusees.push(f.name); continue; }
      (Array.isArray(o.noms) ? o.noms : []).forEach(function (n) { noms.add(n); });
    }
    return noms;
  };

  Dossier.prototype.lireInstantane = async function (cle, cleMois) {
    try {
      var dir = await this.sousDossier(['instantanes'], false);
      var o = await this.lireFichier(dir, cleMois + '.enc');
      if (!o) return null;
      var snap = await C.dechiffrerJSON(cle, o, 'snap:' + cleMois);
      return snap && snap.mois === cleMois && Array.isArray(snap.evenements) ? snap : null;
    } catch (e) { return null; }
  };

  Dossier.prototype.ecrireInstantane = async function (cle, cleMois, evts) {
    var dir = await this.sousDossier(['instantanes'], true);
    var octets = await C.chiffrerJSON(cle, { mois: cleMois, creeLe: new Date().toISOString(), evenements: evts }, 'snap:' + cleMois);
    await this.ecrireFichier(dir, cleMois + '.enc', octets);
  };

  Dossier.prototype.vider = async function () {
    for await (var k of this.handle.keys()) await this.handle.removeEntry(k, { recursive: true });
  };

  // ---------------------------------------- Dossier de secours (miroir) et déplacement des données
  // Demande du porteur : un second dossier, sur un autre serveur, tenu à jour par les postes qui y sont reliés ;
  // déplacement des données vers un nouveau dossier. Les saisies (fichiers jamais modifiés) sont réunies dans les
  // deux sens ; le coffre retenu est celui de plus haute révision ; les autres fichiers, le plus récent.
  var INSTANTANES = ['instantanes', 'socle/instantanes', 'modules/*/instantanes'];
  var EXCLUS_MIROIR = INSTANTANES.concat(['formation', 'modules/*/formation', 'exports', 'documents-presence', 'tri-copies', 'echange-gardien', 'sauvegarde-dpi']);
  function exclu(chemin, exclus) {
    var p = chemin.split('/');
    return exclus.some(function (e) { var q = e.split('/'); return q.length === p.length && q.every(function (x, i) { return x === '*' || x === p[i]; }); });
  }
  var FICHIERS_RACINE = ['coffre.json'];

  /** Inventaire d'un dossier : { chemin: { fichier (handle), parent (handle dossier), nom } }. */
  async function inventaire(racine, exclus, fichiersRacine) {
    var res = {};
    async function parcourir(dir, prefixe, niveau) {
      for await (var x of dir.values()) {
        if (x.kind === 'directory') {
          if (exclu(prefixe + x.name, exclus)) continue;
          await parcourir(x, prefixe + x.name + '/', niveau + 1);
        } else if (niveau > 0 || !fichiersRacine || fichiersRacine.indexOf(x.name) >= 0) {
          res[prefixe + x.name] = { fichier: x, parent: dir, nom: x.name };
        }
      }
    }
    await parcourir(racine, '', 0);
    return res;
  }
  async function dossierDe(racine, chemin) {
    var parties = chemin.split('/').slice(0, -1), h = racine;
    for (var i = 0; i < parties.length; i++) h = await h.getDirectoryHandle(parties[i], { create: true });
    return h;
  }
  function memesOctets(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  async function copier(entree, cibleRacine, chemin) {
    var octets = new Uint8Array(await (await entree.fichier.getFile()).arrayBuffer());
    var dir = await dossierDe(cibleRacine, chemin), nom = chemin.split('/').pop();
    var w = await (await dir.getFileHandle(nom, { create: true })).createWritable();
    await w.write(octets); await w.close();
    return octets.length;
  }

  // ------------------------------------------------------------ Copies chiffrées de la sauvegarde du DPI (0.154.0)
  // Écrites par le gardien (sauvegarde-dpi.js) ; Tessera les liste, les lit, et les porte vers une copie en un seul sens.
  /** Noms des copies d'un service (sous-dossier `rang`), [] si aucune. */
  Dossier.prototype.nomsSauvegardeDpi = async function (rang) {
    var l = [];
    try { for await (var x of (await this.sousDossier([SIC.sauvegardeDpi.DOSSIER, rang], false)).values()) if (x.kind === 'file' && SIC.sauvegardeDpi.dateNom(x.name) !== null) l.push(x.name); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    return l;
  };
  /** Contenu d'une copie ; `debut` : ses premiers octets seulement (titre). null si elle n'existe pas. */
  Dossier.prototype.lireSauvegardeDpi = async function (rang, nom, debut) {
    if (SIC.sauvegardeDpi.dateNom(nom) === null) return null;
    try { var f = await (await (await this.sousDossier([SIC.sauvegardeDpi.DOSSIER, rang], false)).getFileHandle(nom)).getFile(); return new Uint8Array(await (debut ? f.slice(0, debut) : f).arrayBuffer()); }
    catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
  };
  Dossier.prototype.ecrireSauvegardeDpi = async function (rang, nom, octets) { await this.ecrireFichier(await this.sousDossier([SIC.sauvegardeDpi.DOSSIER, rang], true), nom, octets); };
  /**
   * Porte les copies vers `autre` : ajout, puis retrait des périmées (mêmes règles que miroir-robocopy.ps1) ; `rangs` :
   * services gardés dans cette copie, null pour tous. Jamais en sens inverse. Renvoie le nombre de copies ajoutées.
   */
  Dossier.prototype.porterSauvegardesDpi = async function (autre, rangs) {
    var D = SIC.sauvegardeDpi, jours = D.GARDE, l = [], n = 0, racine;
    try { racine = await this.sousDossier([D.DOSSIER], false); } catch (e) { if (e.name === 'NotFoundError') return 0; throw e; }
    try { var g = JSON.parse(new TextDecoder().decode(await this.lireFichier(racine, 'garde.json'))).jours; if (Number.isInteger(g) && g >= 1 && g <= 30) jours = g; } catch (e) { /* durée par défaut */ }
    for await (var x of racine.values()) if (x.kind === 'directory') l.push(x.name);
    for (var i = 0; i < l.length; i++) {
      var voulu = !rangs || rangs.indexOf(l[i]) >= 0, ici = await this.nomsSauvegardeDpi(l[i]), la = await autre.nomsSauvegardeDpi(l[i]);
      if (!voulu && !la.length) continue;
      if (voulu) for (var j = 0; j < ici.length; j++) if (la.indexOf(ici[j]) < 0) { var o = await this.lireSauvegardeDpi(l[i], ici[j]); if (o) { await autre.ecrireSauvegardeDpi(l[i], ici[j], o); n++; } }
      var retirer = voulu ? D.perimees(ici, la, jours, Date.now()) : la.filter(function (x) { return ici.indexOf(x) >= 0; }), dir = retirer.length ? await autre.sousDossier([D.DOSSIER, l[i]], false) : null;
      for (var k = 0; k < retirer.length; k++) await dir.removeEntry(retirer[k]);
    }
    return n;
  };

  /** Rôle d'un dossier dans le couple principal / secours, ou dossier abandonné après un déplacement. */
  Dossier.prototype.lireEtatMiroir = async function () {
    var o = await this.lireFichier(this.handle, 'miroir-etat.json');
    try { return o ? JSON.parse(new TextDecoder().decode(o)) : null; } catch (e) { return null; }
  };
  Dossier.prototype.ecrireEtatMiroir = function (etat) {
    return this.ecrireFichier(this.handle, 'miroir-etat.json', new TextEncoder().encode(JSON.stringify(etat, null, 1)));
  };
  Dossier.prototype.lireDeplacement = async function () {
    var o = await this.lireFichier(this.handle, 'deplace.json');
    try { return o ? JSON.parse(new TextDecoder().decode(o)) : null; } catch (e) { return { vers: '?', le: null }; }
  };

  /** Listes de tri des copies faites sans Tessera (0.148.0, copie-locale.js) : { <copie>: texte }. */
  Dossier.prototype.lireTris = async function () {
    var r = {}, d;
    try { d = await this.sousDossier(['tri-copies'], false); } catch (e) { if (e.name === 'NotFoundError') return r; throw e; }
    for await (var x of d.values()) { var m = x.kind === 'file' && /^([\w-]{1,80})\.txt$/.exec(x.name); if (m) r[m[1]] = new TextDecoder().decode(await (await x.getFile()).arrayBuffer()); }
    return r;
  };
  /** `texte` nul : liste retirée, la copie redevient complète. */
  Dossier.prototype.ecrireTri = async function (id, texte) {
    var d = await this.sousDossier(['tri-copies'], true);
    if (texte === null) { try { await d.removeEntry(id + '.txt'); } catch (e) { if (e.name !== 'NotFoundError') throw e; } return; }
    await this.ecrireFichier(d, id + '.txt', new TextEncoder().encode(texte));
  };

  /** Chemins des saisies laissées volontairement hors de cette copie (`copie-partielle.json`) ; null si elle est complète. */
  Dossier.prototype.lireCopiePartielle = async function () {
    var o = await this.lireFichier(this.handle, 'copie-partielle.json');
    try { var x = o && JSON.parse(new TextDecoder().decode(o)); return x && Array.isArray(x.absents) ? x.absents.filter(function (c) { return typeof c === 'string'; }) : null; } catch (e) { return null; }
  };
  Dossier.prototype.ecrireCopiePartielle = async function (absents, avant) {
    if (!absents.length) { try { await this.handle.removeEntry('copie-partielle.json'); } catch (e) { /* déjà absent */ } return; }
    var l = absents.slice().sort();
    if (avant && avant.length === l.length && l.every(function (c, i) { return c === avant[i]; })) return;
    await this.ecrireFichier(this.handle, 'copie-partielle.json', new TextEncoder().encode(JSON.stringify({ v: 1, absents: l })));
  };

  /**
   * Synchronise ce dossier (principal) avec `autre` (secours), dans les deux sens.
   * `options.trier` (0.146.0) : chemin → faux si la saisie n'a pas sa place dans `autre` (copie locale limitée à des
   * services), null si on ne sait pas (la situation d'avant est gardée). Ce qui est retiré de la copie l'est seulement si
   * le même fichier est dans ce dossier-ci, qui n'est jamais réduit ; la liste en est gardée dans la copie.
   * Retourne { versAutre, depuisAutre, retires, octets, coffre: 'egal'|'vers'|'depuis'|'conflit'|null }.
   */
  Dossier.prototype.synchroniserAvec = async function (autre, options) {
    options = options || {};
    var a = await inventaire(this.handle, EXCLUS_MIROIR, FICHIERS_RACINE), b = await inventaire(autre.handle, EXCLUS_MIROIR, FICHIERS_RACINE);
    var res = { versAutre: 0, depuisAutre: 0, octets: 0, coffre: null, effaces: 0, marquesRefusees: [], retires: 0 };
    var avant = await autre.lireCopiePartielle(), dejaAbsents = new Set(avant || []), absents = [], retraits = [], journauxReduits = {};
    var chemins = Object.keys(a).concat(Object.keys(b).filter(function (k) { return !a[k]; }));
    // Saisies effacées (ANS-5, 0.103.0) : marques des deux dossiers réunies ; les fichiers listés sont supprimés des deux
    // côtés et jamais recopiés
    var effaces = new Set();
    [await this.nomsEffaces(options.filtreEffacements, res.marquesRefusees), await autre.nomsEffaces(options.filtreEffacements, res.marquesRefusees)].forEach(function (s) { s.forEach(function (n) { effaces.add(n); }); });
    for (var i = 0; i < chemins.length; i++) {
      var c = chemins[i], x = a[c], y = b[c];
      if (c === 'coffre.json') continue;
      // Mois échu d'un registre (connexions, consultations) : retiré de la copie, jamais recopié ; ici, purgé par l'administrateur
      if (options.echu && options.echu(c)) { if (y) await y.parent.removeEntry(y.nom); continue; }
      // Clés d'un document effacé (0.34.0) : supprimées des deux côtés, jamais recopiées depuis l'autre dossier
      var ke = /^documents-cles\/(DC[0-9a-f]{8,32})\.json$/.exec(c);
      // Session (0.109.0) : seulement si l'effacement du document figure au journal du module ; une marque « .efface »
      // glissée sur le partage par un agent ne fait rien supprimer
      if (ke && (a['documents-cles/' + ke[1] + '.efface'] || b['documents-cles/' + ke[1] + '.efface'])) {
        if (!options.documentEfface || options.documentEfface(ke[1])) {
          if (x) await x.parent.removeEntry(x.nom); if (y) await y.parent.removeEntry(y.nom);
          continue;
        }
        res.marquesRefusees.push('documents-cles/' + ke[1] + '.efface');
      }
      if (effaces.size && /(^|\/)evenements\//.test(c) && effaces.has(c.split('/').pop())) {
        if (x) await x.parent.removeEntry(x.nom); if (y) await y.parent.removeEntry(y.nom);
        res.effaces++;
        continue;
      }
      if (x && options.trier && /(^|\/)evenements\//.test(c)) {
        var place = options.trier(c);
        if (place === null) place = !dejaAbsents.has(c) || !!y;
        if (!place) {
          if (y) {
            if ((await x.fichier.getFile()).size !== (await y.fichier.getFile()).size) continue;   // fichiers différents : rien n'est retiré
            retraits.push(y); journauxReduits[c.split('/evenements/')[0]] = 1;
          }
          absents.push(c);
          continue;
        }
      }
      if (x && !y) { res.octets += await copier(x, autre.handle, c); res.versAutre++; continue; }
      if (y && !x) { res.octets += await copier(y, this.handle, c); res.depuisAutre++; continue; }
      if (/(^|\/)evenements\//.test(c)) continue;                  // saisies : jamais modifiées
      var fx = await x.fichier.getFile(), fy = await y.fichier.getFile();
      if (fx.size === fy.size && memesOctets(new Uint8Array(await fx.arrayBuffer()), new Uint8Array(await fy.arrayBuffer()))) continue;
      if (fx.lastModified >= fy.lastModified) { res.octets += await copier(x, autre.handle, c); res.versAutre++; }
      else { res.octets += await copier(y, this.handle, c); res.depuisAutre++; }
    }
    // La liste d'abord, les retraits ensuite : une mise à jour interrompue ne fait pas croire à des saisies disparues
    if (absents.length || avant) await autre.ecrireCopiePartielle(absents, avant);
    for (var ir = 0; ir < retraits.length; ir++) { await retraits[ir].parent.removeEntry(retraits[ir].nom); res.retires++; }
    // Relevés mensuels de la copie : ils reprennent les saisies retirées ; refaits à la prochaine ouverture
    for (var jr in journauxReduits) { try { await (await autre.sousDossier(jr.split('/'), false)).removeEntry('instantanes', { recursive: true }); } catch (e) { if (e.name !== 'NotFoundError') throw e; } }
    // Coffre : la plus haute révision l'emporte ; la version remplacée est gardée dans l'historique.
    var ca = await this.lireCoffre(), cb = await autre.lireCoffre();
    if (ca && !cb && !autre.coffreIllisible) { await autre.ecrireFichier(autre.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(ca, null, 1))); res.coffre = 'vers'; }
    else if (cb && !ca && !this.coffreIllisible) { await this.ecrireFichier(this.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(cb, null, 1))); res.coffre = 'depuis'; }
    else if (ca && cb) {
      var ja = JSON.stringify(ca), jb = JSON.stringify(cb);
      if (ja === jb) res.coffre = 'egal';
      else if ((cb.rev || 0) > (ca.rev || 0)) { await this.archiverCoffre(ca); await this.ecrireFichier(this.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(cb, null, 1))); res.coffre = 'depuis'; }
      else {
        res.coffre = (cb.rev || 0) === (ca.rev || 0) ? 'conflit' : 'vers';   // même révision, contenus différents : le principal l'emporte
        await autre.archiverCoffre(cb); await autre.ecrireFichier(autre.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(ca, null, 1)));
      }
    }
    try { res.versAutre += await this.porterSauvegardesDpi(autre, options.services ? options.services.map(SIC.sauvegardeDpi.rangement) : null); } catch (e) { res.sauvegardeDpi = e.message || String(e); }   // n'empêche pas la copie des saisies
    var maintenant = new Date().toISOString();
    var etat = { derniere: maintenant, poste: options.poste || '', versAutre: res.versAutre, depuisAutre: res.depuisAutre };
    // Plusieurs dossiers de secours possibles (serveur, copie locale de chaque poste désigné, copie robocopy) :
    // chacun porte un identifiant, et le dossier principal garde l'état de chacun.
    var ea = await autre.lireEtatMiroir(), id = (ea && ea.id) || ('m' + C.hex(C.aleatoire(6)));
    var type = options.type || (ea && ea.type) || 'serveur';
    await autre.ecrireEtatMiroir(Object.assign({ role: 'secours', id: id, type: type, autre: this.nom }, options.services ? { services: options.services } : {}, etat));
    var ep = (await this.lireEtatMiroir()) || {}, miroirs = (ep.miroirs && typeof ep.miroirs === 'object') ? ep.miroirs : {};
    miroirs[id] = { nom: autre.nom, type: type, derniere: maintenant, poste: options.poste || '', outil: 'outil', absents: absents.length };
    await this.ecrireEtatMiroir(Object.assign({ role: 'principal', autre: autre.nom, miroirs: miroirs }, etat));
    return res;
  };

  // ---------------------------------------- Restauration depuis le dossier de secours (0.150.0)
  // Une saisie ou un fichier joint ne change jamais une fois écrit : s'il diffère du dossier de secours, l'un des deux est
  // abîmé. La clé du journal tranche ; rien n'est remplacé sans une bonne version vérifiée, ni sans mise de côté.
  var IMMUABLE = /^((?:socle|modules\/[^/]+)\/)?(evenements|pieces)\/(?:.+\/)?([^/]+\.enc)$/;
  var HORS_RESTAURATION = EXCLUS_MIROIR.concat(['quarantaine', 'socle/quarantaine', 'modules/*/quarantaine', 'coffre-historique', 'effacements']);
  async function octetsDe(entree) { return new Uint8Array(await (await entree.fichier.getFile()).arrayBuffer()); }
  /**
   * Compare ce dossier au dossier de secours `autre`. `verifier(journal, nature, nom, octets)` : true, false (ne s'ouvre pas)
   * ou null (clé que l'agent n'a pas). Retourne des listes de chemins : aRemettre (changés ici, bonne version dans le
   * secours), absents (saisies absentes d'ici, bonnes dans le secours), secoursAbime (la version d'ici est la bonne),
   * incertains (les deux versions s'ouvrent, ou aucune), sansCle ; piecesAbsentes : nombre de fichiers joints absents d'ici.
   */
  Dossier.prototype.comparerSecours = async function (autre, options) {
    options = options || {};
    var a = await inventaire(this.handle, HORS_RESTAURATION, []), b = await inventaire(autre.handle, HORS_RESTAURATION, []);
    var res = { compares: 0, aRemettre: [], absents: [], secoursAbime: [], incertains: [], sansCle: [], piecesAbsentes: 0 }, effaces = new Set();
    [await this.nomsEffaces(options.filtreEffacements), await autre.nomsEffaces(options.filtreEffacements)].forEach(function (s) { s.forEach(function (n) { effaces.add(n); }); });
    var chemins = Object.keys(b).filter(function (c) { var m = IMMUABLE.exec(c); return m && !effaces.has(m[3]); }).sort(), faits = 0;
    async function comparer(c) {
      var m = IMMUABLE.exec(c), journal = (m[1] || '').replace(/\/$/, ''), nature = m[2], x = a[c], ici = null;
      if (!x && nature === 'pieces') { res.piecesAbsentes++; return; }   // un fichier joint peut avoir été supprimé à la fin de sa conservation
      var la = await octetsDe(b[c]);
      if (x) { ici = await octetsDe(x); res.compares++; if (memesOctets(ici, la)) return; }
      var bonLa = await options.verifier(journal, nature, m[3], la);
      if (bonLa === null) { res.sansCle.push(c); return; }
      if (!x) { if (bonLa) res.absents.push(c); else res.secoursAbime.push(c); return; }
      var bonIci = await options.verifier(journal, nature, m[3], ici);
      if (bonLa && !bonIci) res.aRemettre.push(c); else if (bonIci && !bonLa) res.secoursAbime.push(c); else res.incertains.push(c);
    }
    for (var i = 0; i < chemins.length; i += 8) {
      await Promise.all(chemins.slice(i, i + 8).map(comparer));
      faits = Math.min(i + 8, chemins.length);
      if (options.progres) options.progres(faits, chemins.length);
    }
    ['aRemettre', 'absents', 'secoursAbime', 'incertains', 'sansCle'].forEach(function (k) { res[k].sort(); });
    return res;
  };
  /**
   * Relit en entier la copie de secours `autre` (0.155.0) : chaque saisie et chaque fichier joint doit s'ouvrir. N'écrit rien.
   * `options` : verifier et filtreEffacements (voir comparerSecours), progres, copieLe (date de la dernière copie, en ms),
   * marge (1 h : saisie écrite pendant la copie), partielle (copie limitée à des services : les absences ne comptent pas).
   * Retourne { lus, abimes, abimesPartout, manquants, enAttente, sansCle, differentsSansCle } : abimes, abimesPartout (abîmés
   * des deux côtés), manquants et differentsSansCle sont des listes de chemins, les autres des nombres.
   */
  Dossier.prototype.verifierSecours = async function (autre, options) {
    var a = await inventaire(this.handle, HORS_RESTAURATION, []), b = await inventaire(autre.handle, HORS_RESTAURATION, []), effaces = new Set();
    var res = { lus: 0, abimes: [], abimesPartout: [], manquants: [], enAttente: 0, sansCle: 0, differentsSansCle: [] };
    [await this.nomsEffaces(options.filtreEffacements), await autre.nomsEffaces(options.filtreEffacements)].forEach(function (s) { s.forEach(function (n) { effaces.add(n); }); });
    function utile(c) { var m = IMMUABLE.exec(c); return m && !effaces.has(m[3]); }
    var chemins = Object.keys(b).filter(utile).sort(), absents = options.partielle ? [] : Object.keys(a).filter(function (c) { return utile(c) && !b[c]; }).sort();
    // Sans date de copie connue, une saisie de moins d'un jour peut ne pas encore avoir été copiée
    var limite = options.copieLe ? options.copieLe - (options.marge === undefined ? 3600000 : options.marge) : Date.now() - 86400000;
    async function relire(c) {
      var m = IMMUABLE.exec(c), journal = (m[1] || '').replace(/\/$/, ''), la = null, bon = false;
      try { la = await octetsDe(b[c]); } catch (e) { /* fichier illisible sur le disque : compté comme abîmé */ }
      if (la) bon = await options.verifier(journal, m[2], m[3], la);
      res.lus++;
      if (bon === true) return;
      var ici = a[c] ? await octetsDe(a[c]) : null;
      if (bon === null) { res.sansCle++; if (ici && !memesOctets(ici, la)) res.differentsSansCle.push(c); return; }
      if (ici && (await options.verifier(journal, m[2], m[3], ici)) === false) res.abimesPartout.push(c); else res.abimes.push(c);
    }
    for (var i = 0; i < chemins.length; i += 8) {
      await Promise.all(chemins.slice(i, i + 8).map(relire));
      if (options.progres) options.progres(Math.min(i + 8, chemins.length), chemins.length);
    }
    for (var k = 0; k < absents.length; k++) {
      if ((await a[absents[k]].fichier.getFile()).lastModified <= limite) res.manquants.push(absents[k]); else res.enAttente++;
    }
    ['abimes', 'abimesPartout', 'differentsSansCle'].forEach(function (x) { res[x].sort(); });
    return res;
  };
  /**
   * Remet depuis le dossier de secours les fichiers `chemins`, un par un : la version du secours est revérifiée, le fichier
   * d'ici est copié et relu dans `<journal>/quarantaine/restauration-<date>/`, puis la bonne version est écrite et relue.
   * Retourne { remis, misDeCote, refuses: [{ chemin, raison }], dossier }.
   */
  Dossier.prototype.restaurerDepuisSecours = async function (autre, chemins, options) {
    var res = { remis: [], misDeCote: 0, refuses: [], dossier: 'restauration-' + new Date().toISOString().replace(/[-:]|\.\d+Z$/g, '') };
    for (var i = 0; i < chemins.length; i++) {
      var c = chemins[i], m = IMMUABLE.exec(c);
      try {
        if (!m || c.split('/').some(function (p) { return !p || p === '.' || p === '..'; })) throw new Error('chemin inattendu');
        var parties = c.split('/'), nom = parties.pop(), journal = (m[1] || '').split('/').filter(Boolean);
        var bon = await autre.lireFichier(await autre.sousDossier(parties, false), nom);
        if (!bon || (await options.verifier(journal.join('/'), m[2], nom, bon)) !== true) throw new Error('version du secours illisible');
        var dir = await this.sousDossier(parties, true), ici = await this.lireFichier(dir, nom);
        if (ici && !memesOctets(ici, bon)) {
          if ((await options.verifier(journal.join('/'), m[2], nom, ici)) === true) throw new Error('le fichier du dossier principal est redevenu lisible');
          var cote = await this.sousDossier(journal.concat(['quarantaine', res.dossier], parties.slice(journal.length)), true);
          await this.ecrireFichier(cote, nom, ici);
          var relu = await this.lireFichier(cote, nom);
          if (!relu || !memesOctets(relu, ici)) throw new Error('mise de côté non vérifiée');
          res.misDeCote++;
        }
        if (!ici || !memesOctets(ici, bon)) {
          await this.ecrireFichier(dir, nom, bon);
          var ecrit = await this.lireFichier(dir, nom);
          if (!ecrit || !memesOctets(ecrit, bon)) throw new Error('écriture non vérifiée');
        }
        res.remis.push(c);
      } catch (e) { res.refuses.push({ chemin: c, raison: e.message || String(e) }); }
      if (options.progres) options.progres(i + 1, chemins.length);
    }
    return res;
  };
  /**
   * Démonstration : secours fictif dans le stockage du navigateur, puis `n` saisies du dossier de démonstration abîmées.
   * `aVerifier` : copie avec les fichiers joints, dont une saisie est abîmée et une autre absente (vérification du secours).
   */
  Dossier.prototype.secoursDemo = async function (n, aVerifier) {
    if (this.mode !== 'demo') throw new Error('Réservé à la démonstration.');
    var racine = await navigator.storage.getDirectory(), nom = 'SuiviIsoCont-demo-secours' + suffixe();
    try { await racine.removeEntry(nom, { recursive: true }); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    var autre = new Dossier(await racine.getDirectoryHandle(nom, { create: true }), 'demo'), src = await inventaire(this.handle, HORS_RESTAURATION, FICHIERS_RACINE), l = [];
    for (var c in src) { var m = IMMUABLE.exec(c); if (c !== 'coffre.json' && !(m && (aVerifier || m[2] === 'evenements'))) continue; await copier(src[c], autre.handle, c); if (m) l.push(c); }
    l.sort();
    for (var i = 0; i < Math.min(n, l.length); i++) await this.ecrireFichier(src[l[i]].parent, src[l[i]].nom, new TextEncoder().encode('fichier abîmé (fictif)'));
    if (aVerifier && l.length > 1) {
      var copies = await inventaire(autre.handle, HORS_RESTAURATION, []);
      await this.ecrireFichier(copies[l[0]].parent, copies[l[0]].nom, new TextEncoder().encode('fichier abîmé (fictif)'));
      await copies[l[1]].parent.removeEntry(copies[l[1]].nom);
      await autre.ecrireEtatMiroir({ role: 'secours', derniere: new Date().toISOString() });
    }
    autre.nom = 'Tessera-secours (fictif)';
    return autre;
  };

  /**
   * Copie toutes les données de ce dossier dans `cible` (vide), vérifie chaque fichier relu, puis marque ce dossier
   * comme déplacé (deplace.json) : il ne s'ouvre plus. Les instantanés, reconstruits automatiquement, ne sont pas copiés.
   */
  Dossier.prototype.deplacerVers = async function (cible, options) {
    options = options || {};
    for await (var k of cible.handle.keys()) { if (k) throw new Error('Le nouveau dossier n’est pas vide : choisissez un dossier vide.'); }
    if (await this.lireDeplacement()) throw new Error('Ce dossier a déjà été déplacé.');
    var src = await inventaire(this.handle, INSTANTANES, null), chemins = Object.keys(src).filter(function (c) { return c !== 'miroir-etat.json'; });
    var n = 0;
    for (var i = 0; i < chemins.length; i++) {
      var c = chemins[i], octets = new Uint8Array(await (await src[c].fichier.getFile()).arrayBuffer());
      var dir = await dossierDe(cible.handle, c), nom = c.split('/').pop();
      var w = await (await dir.getFileHandle(nom, { create: true })).createWritable();
      await w.write(octets); await w.close();
      var relu = new Uint8Array(await (await (await dir.getFileHandle(nom)).getFile()).arrayBuffer());
      if (!memesOctets(octets, relu)) throw new Error('Copie non vérifiée : ' + c + '. Le dossier d’origine reste utilisé ; videz le nouveau dossier avant de recommencer.');
      n++;
      if (options.progres) options.progres(n, chemins.length);
    }
    if (!(await cible.lireCoffre())) throw new Error('Le coffre copié est illisible : déplacement interrompu, le dossier d’origine reste utilisé.');
    await this.ecrireFichier(this.handle, 'deplace.json', new TextEncoder().encode(JSON.stringify({ vers: cible.nom, le: new Date().toISOString(), par: options.par || '' }, null, 1)));
    await this.ecrireFichier(this.handle, 'DONNEES-DEPLACEES-LISEZMOI.txt', new TextEncoder().encode(
      'Les données de l\'outil de suivi des mesures d\'isolement et de contention ont été déplacées le ' + new Date().toLocaleString('fr-FR') +
      ' vers le dossier « ' + cible.nom + ' ».\r\nCe dossier n\'est plus utilisé : ouvrez le nouveau dossier depuis l\'outil (« Changer de dossier »).\r\nNe le supprimez qu\'après vérification du nouveau dossier et de ses sauvegardes.\r\n'));
    return n;
  };

  // ---------------------------------------- Échange de saisies entre postes sans réseau (0.144.0)
  // Dossier relais (partagé sur un poste du service) ou clé USB navette : seulement des fichiers de saisie, déjà
  // chiffrés, ajoutés et jamais remplacés. Le coffre, les clés et les réglages du poste n'y vont jamais. Un seul fichier
  // inattendu fait refuser tout le dossier : rien n'en est lu.
  var REPERE_ECHANGE = 'echange-tessera.json', ECHANGE_JOURS = 62, SAISIE_MIN = 40, SAISIE_MAX = 64 * 1048576;
  var NOM_SAISIE = /^[\w.@-]{8,200}\.enc$/, NOM_MODULE = /^[a-z][\w.@-]{0,100}$/i, NOM_POSTE = /^([\w-]{4,60})\.json$/;
  var SYSTEME = ['System Volume Information', '$RECYCLE.BIN'];        // dossiers que Windows crée sur une clé : jamais lus
  function niveauAttendu(p) {
    // p : dossiers parcourus depuis le journal
    return p.length === 0 ? /^evenements$/ : p.length === 1 ? /^\d{4}$/ : p.length <= 3 ? /^\d{2}$/ : null;
  }
  /** Saisies d'un journal rangées par jour : ajoute { chemin: fichier } à `res`, ce qui n'a rien à y faire à `intrus`. */
  async function saisiesDe(journal, prefixe, depuis, res, intrus) {
    async function parcourir(dir, p) {
      var motif = niveauAttendu(p);
      for await (var x of dir.values()) {
        var chemin = prefixe + p.concat([x.name]).join('/');
        if (x.kind === 'directory') {
          if (!motif || !motif.test(x.name)) { if (intrus) intrus.push(chemin + '/'); continue; }
          // Sur ce poste, les jours anciens ne sont pas parcourus ; sur le dossier d'échange, tout est contrôlé
          if (!intrus && p.length === 3 && [p[1], p[2], x.name].join('-') < depuis) continue;
          if (!intrus && p.length === 2 && [p[1], x.name].join('-') < depuis.slice(0, 7)) continue;
          await parcourir(x, p.concat([x.name]));
        } else if (p.length === 4 && NOM_SAISIE.test(x.name)) { if (p.slice(1).join('-') >= depuis) res[chemin] = x; }
        else if (intrus && !(p.length === 4 && /\.enc\.crswap$/.test(x.name))) intrus.push(chemin);   // .crswap : écriture en cours
      }
    }
    await parcourir(journal, []);
  }
  /** Contenu d'un dossier d'échange, entièrement contrôlé : { repere, vide, saisies, postes, intrus }. */
  async function lireEchange(racine, depuis) {
    var r = { repere: null, vide: true, saisies: {}, postes: {}, comptes: {}, intrus: [] }, x, y;
    for await (x of racine.values()) {
      if (x.kind === 'directory' && SYSTEME.indexOf(x.name) >= 0) continue;
      if (x.name === REPERE_ECHANGE + '.crswap') continue;
      r.vide = false;
      if (x.kind === 'file') { if (x.name === REPERE_ECHANGE) r.repere = x; else r.intrus.push(x.name); }
      else if (x.name === 'socle') await saisiesDe(x, 'socle/', depuis, r.saisies, r.intrus);
      else if (x.name === 'modules') {
        for await (y of x.values()) {
          if (y.kind === 'directory' && NOM_MODULE.test(y.name)) await saisiesDe(y, 'modules/' + y.name + '/', depuis, r.saisies, r.intrus);
          else r.intrus.push('modules/' + y.name);
        }
      } else if (x.name === 'postes') {
        for await (y of x.values()) {
          var m = y.kind === 'file' && NOM_POSTE.exec(y.name);
          if (m) r.postes[m[1]] = y; else if (!/\.json\.crswap$/.test(y.name)) r.intrus.push('postes/' + y.name);
        }
      } else if (x.name === 'comptes-provisoires') {
        for await (y of x.values()) {
          var mc = y.kind === 'file' && NOM_PROVISOIRE.exec(y.name);
          if (mc) r.comptes[mc[1]] = y; else if (!/\.json\.crswap$/.test(y.name)) r.intrus.push('comptes-provisoires/' + y.name);
        }
      } else r.intrus.push(x.name + '/');
    }
    return r;
  }
  async function lireObjet(f, max) {
    try { var g = await f.getFile(); return g.size > (max || 4096) ? null : JSON.parse(new TextDecoder().decode(new Uint8Array(await g.arrayBuffer()))); } catch (e) { return null; }
  }
  /**
   * Échange les saisies récentes avec `autre` (dossier relais ou clé navette), dans les deux sens. `options` : { donnees
   * (repère de ces données), nouvelles ({ id: { libelle, le } }, postes connus de celui-ci), reunir(a, b), verifier(chemin,
   * nom, octets) → faux si la saisie ne s'ouvre pas, filtreEffacements, vus (Set gardé d'un échange à l'autre), maintenant }.
   * Retourne { envoyees, recues, refusees: [chemin], differentes: [chemin], nouvelles }.
   */
  Dossier.prototype.echangerAvec = async function (autre, options) {
    var o = options, vus = o.vus || new Set(), t = o.maintenant || Date.now(), depuis = new Date(t - ECHANGE_JOURS * 86400000).toISOString().slice(0, 10), i, c, f, octets;
    if (await this.memeQue(autre)) throw new Error('C’est le dossier des données lui-même : choisissez le dossier d’échange.');
    var la = await lireEchange(autre.handle, depuis), rep = la.repere ? await lireObjet(la.repere) : null;
    if (!la.repere && !la.vide) throw new Error('Ce dossier n’est ni vide, ni un dossier d’échange de Tessera : rien n’a été lu. Choisissez un dossier vide réservé à cet usage.');
    if (la.intrus.length) throw Object.assign(new Error('Dossier refusé : il contient ' + la.intrus.length + ' élément(s) inattendu(s) (« ' + la.intrus.slice(0, 3).join(' », « ') + ' »). Rien n’a été lu. Prévenez le service informatique et n’utilisez plus ce support.'), { intrus: la.intrus });
    if (la.repere && (!rep || rep.format !== 'tessera-echange')) throw new Error('Repère du dossier d’échange illisible : rien n’a été lu.');
    if (rep && rep.donnees !== o.donnees) throw new Error('Ce dossier sert à l’échange d’autres données (autre établissement ou jeu d’essai) : rien n’a été lu.');
    if (!rep) await this.ecrireFichier(autre.handle, REPERE_ECHANGE, new TextEncoder().encode(JSON.stringify({ format: 'tessera-echange', v: 1, donnees: o.donnees }, null, 1)));

    var ici = {}, modules = null;
    try { await saisiesDe(await this.sousDossier(['socle'], false), 'socle/', depuis, ici, null); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    try { modules = await this.sousDossier(['modules'], false); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    if (modules) for await (var m of modules.values()) if (m.kind === 'directory' && NOM_MODULE.test(m.name)) await saisiesDe(m, 'modules/' + m.name + '/', depuis, ici, null);

    var res = { envoyees: 0, recues: 0, comptes: 0, refusees: [], differentes: [], nouvelles: {} }, effaces = await this.nomsEffaces(o.filtreEffacements), nom;
    async function poser(racine, chemin, contenu) {
      var d = await dossierDe(racine, chemin), w = await (await d.getFileHandle(chemin.split('/').pop(), { create: true })).createWritable();
      await w.write(contenu); await w.close();
    }
    // Comptes provisoires (fonction activée) : avant les saisies qu'ils ont signées
    if (o.comptes) {
      var miens = await this.nomsProvisoires(), leurs = Object.keys(la.comptes);
      for (i = 0; i < leurs.length; i++) {
        c = leurs[i];
        if (miens.indexOf(c) >= 0 || vus.has('compte ' + c)) continue;
        f = await lireObjet(la.comptes[c], PROVISOIRE_MAX);
        if (!f) continue;                                            // écriture en cours : au prochain échange
        if (f.id !== c || !(await o.verifierCompte(f))) { res.refusees.push('comptes-provisoires/' + c + '.json'); vus.add('compte ' + c); continue; }
        await this.ecrireProvisoire(f); res.comptes++;
      }
      for (i = 0; i < miens.length; i++) if (!la.comptes[miens[i]]) { f = await this.lireProvisoire(miens[i]); if (f) await autre.ecrireProvisoire(f); }
    }
    var recus = Object.keys(la.saisies).sort();
    for (i = 0; i < recus.length; i++) {
      c = recus[i]; nom = c.split('/').pop();
      if (vus.has(c) || effaces.has(nom)) continue;
      f = await la.saisies[c].getFile();
      if (f.size < SAISIE_MIN) continue;                             // écriture en cours ou interrompue : au prochain échange
      if (ici[c]) {
        octets = new Uint8Array(await f.arrayBuffer());
        // Une saisie ne change jamais : la version de ce poste est gardée, l'autre signalée
        if (!memesOctets(octets, new Uint8Array(await (await ici[c].getFile()).arrayBuffer()))) res.differentes.push(c);
        vus.add(c);
        continue;
      }
      if (f.size > SAISIE_MAX) { res.refusees.push(c); vus.add(c); continue; }
      octets = new Uint8Array(await f.arrayBuffer());
      if (o.verifier && !(await o.verifier(c, nom, octets))) { res.refusees.push(c); vus.add(c); continue; }
      await poser(this.handle, c, octets);
      vus.add(c); res.recues++;
    }
    var envoi = Object.keys(ici).sort();
    for (i = 0; i < envoi.length; i++) {
      c = envoi[i];
      if (vus.has(c) || effaces.has(c.split('/').pop())) continue;
      if (la.saisies[c] && (await la.saisies[c].getFile()).size >= SAISIE_MIN) continue;
      octets = new Uint8Array(await (await ici[c].getFile()).arrayBuffer());
      if (octets.length < SAISIE_MIN) continue;
      await poser(autre.handle, c, octets);
      vus.add(c); res.envoyees++;
    }
    // Nouvelles des postes : la clé porte aussi celles des postes qu'elle a déjà vus
    var lues = {}, ids = Object.keys(la.postes).slice(0, 100);
    for (i = 0; i < ids.length; i++) { var y = await lireObjet(la.postes[ids[i]]); if (y) lues[ids[i]] = y; }
    res.nouvelles = o.reunir(o.nouvelles, lues);
    var dp = await autre.sousDossier(['postes'], true);
    for (var id in res.nouvelles) if (!lues[id] || lues[id].le !== res.nouvelles[id].le) await this.ecrireFichier(dp, id + '.json', new TextEncoder().encode(JSON.stringify(res.nouvelles[id])));
    return res;
  };

  /**
   * Dossier d'échange tenu par le gardien de ce poste (0.152.0), dans la copie locale : le gardien, sans clé, le relie au
   * dossier relais ou à la clé navette ; Tessera l'échange comme un dossier relais, avec les mêmes vérifications. Null si absent.
   */
  Dossier.prototype.echangeGardien = async function () {
    try { return new Dossier(await this.sousDossier(['echange-gardien'], false), 'reseau'); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
  };

  /**
   * Prépare dans `cible` (vide) la copie des données d'un nouveau poste (0.145.0) : coffre et saisies, sans exports, avec
   * son propre identifiant `id` : deux postes ne se confondent jamais, ce qui arriverait en recopiant le dossier à la main.
   * Chaque fichier est relu après l'écriture. Retourne le nombre de fichiers copiés.
   */
  Dossier.prototype.preparerPoste = async function (cible, options) {
    if (!/^[\w-]{4,60}$/.test(options.id || '')) throw new Error('Identifiant de poste invalide.');
    var src = await inventaire(this.handle, EXCLUS_MIROIR, []), effaces = await this.nomsEffaces(options.filtreEffacements), n = 0;
    var chemins = Object.keys(src).filter(function (c) { return !(/(^|\/)evenements\//.test(c) && effaces.has(c.split('/').pop())); });
    var coffre = await this.lireCoffre();
    if (!coffre) throw new Error('Coffre illisible : le nouveau poste ne peut pas être préparé depuis celui-ci.');
    async function ecrire(chemin, octets) {
      var dir = await dossierDe(cible.handle, chemin), nom = chemin.split('/').pop(), w = await (await dir.getFileHandle(nom, { create: true })).createWritable();
      await w.write(octets); await w.close();
      if (!memesOctets(octets, new Uint8Array(await (await (await dir.getFileHandle(nom)).getFile()).arrayBuffer()))) throw new Error('Copie non vérifiée : ' + chemin + '. Videz le support et recommencez, ou changez de support.');
    }
    for (var i = 0; i < chemins.length; i++) {
      await ecrire(chemins[i], new Uint8Array(await (await src[chemins[i]].fichier.getFile()).arrayBuffer()));
      n++;
      if (options.progres) options.progres(n, chemins.length);
    }
    await cible.ecrireEtatMiroir({ role: 'secours', type: 'local', id: options.id, autre: this.nom, poste: options.poste || '', derniere: new Date().toISOString() });
    var partielle = await this.lireCopiePartielle();
    if (partielle) await cible.ecrireCopiePartielle(partielle, null);
    if (SIC.sauvegardeDpi) await this.porterSauvegardesDpi(cible, null);
    // Coffre en dernier : une copie interrompue n'en a pas et ne s'ouvre pas
    await ecrire('coffre.json', new TextEncoder().encode(JSON.stringify(coffre, null, 1)));
    return n + 1;
  };
  /** Ce dossier est-il vide (dossiers que Windows crée sur une clé mis à part) ? */
  Dossier.prototype.estVide = async function () { for await (var k of this.handle.keys()) if (SYSTEME.indexOf(k) < 0) return false; return true; };

  /** Dossier choisi par l'utilisateur, sans le retenir comme dossier de travail (secours, nouveau dossier). */
  Dossier.choisirAutre = async function (id) {
    if (!window.showDirectoryPicker) throw new Error("Ce navigateur ne permet pas d'ouvrir un dossier réseau. Utilisez Edge ou Chrome à jour.");
    return new Dossier(await window.showDirectoryPicker({ id: id || 'sic-autre', mode: 'readwrite' }), 'reseau');
  };
  /** Dossier de secours relié à ce poste (mémorisé dans le navigateur). */
  // Deux liens par poste : le dossier de secours du service ('serveur', clé « miroir ») et la copie locale ('local').
  function cleMiroir(type) { return type === 'local' ? 'miroirLocal' : type === 'relais' ? 'relaisPostes' : 'miroir'; }
  Dossier.miroirPoste = async function (type) { var h = await relire(cleMiroir(type)); return h ? new Dossier(h, 'reseau') : null; };
  Dossier.relierMiroir = function (d, type) { return memoriser(cleMiroir(type), d ? d.handle : null); };
  /** Ouvre la copie locale de ce poste (panne réseau) sans changer le dossier de travail retenu. */
  Dossier.ouvrirLocal = async function () {
    var d = await Dossier.miroirPoste('local');
    if (!d) throw new Error('Aucune copie locale des données sur ce poste.');
    if (!(await d.autorise(true))) throw new Error('L’accès à la copie locale a été refusé.');
    await d.verifierDonneesFixees();
    return d;
  };
  /** Retire du dossier principal l'état d'un dossier de secours qui n'existe plus (poste retiré, serveur arrêté). */
  Dossier.prototype.oublierMiroir = async function (id) {
    var ep = await this.lireEtatMiroir();
    if (!ep || !ep.miroirs || !ep.miroirs[id]) return;
    delete ep.miroirs[id];
    await this.ecrireEtatMiroir(ep);
  };
  Dossier.prototype.autorise = async function (demander) {
    if (this.mode !== 'reseau' || !this.handle.queryPermission) return true;
    var o = { mode: 'readwrite' };
    if ((await this.handle.queryPermission(o)) === 'granted') return true;
    return demander ? (await this.handle.requestPermission(o)) === 'granted' : false;
  };
  Dossier.prototype.memeQue = function (autre) { return !!(autre && this.handle.isSameEntry) ? this.handle.isSameEntry(autre.handle) : Promise.resolve(false); };
  /** Retient ce dossier comme dossier de travail de ce poste (après un déplacement). */
  Dossier.prototype.retenir = async function () { await memoriser('dossier', this.handle); await memoriser('mode', 'reseau'); };

  SIC.Dossier = Dossier;
  SIC.horodatageCompact = horodatageCompact;
})(typeof self !== 'undefined' ? self : this);
