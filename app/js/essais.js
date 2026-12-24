// SPDX-License-Identifier: EUPL-1.2
/*
 * Options pour les développeurs — essais de Tessera dans son ensemble (0.156.0, demande du porteur du 24 décembre 2026).
 *
 * Batterie d'essais à lancer sur le poste même, pour trouver d'où vient une erreur : navigateur, fichiers de l'outil,
 * chiffrement, stockage, parcours complet sur des données fictives (comptes, droits, saisies simultanées, fichier abîmé
 * ou disparu, copies, restauration), modules, exports, écrans (ui-essais.js) et contrôle en lecture des données en service.
 *
 * Règles : aucune saisie réelle n'est écrite, modifiée ni effacée. Les essais d'écriture se font dans un dossier à part
 * (stockage du navigateur ; et, si demandé, `tri-copies/essai-<n°>` du dossier des données, que les copies laissent de
 * côté), effacé à la fin. Le rapport ne contient ni patient, ni agent, ni nom de serveur : voir `masquer`.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  var OK = 'ok', ATTENTION = 'attention', ECHEC = 'echec', INFO = 'info', NON = 'non';
  var LIB = { ok: 'OK', attention: 'ATTENTION', echec: 'ÉCHEC', info: 'INFO', non: 'NON ESSAYÉ' };
  var FAMILLES = [
    { code: 'A', libelle: 'Navigateur et poste' },
    { code: 'B', libelle: 'Fichiers de Tessera' },
    { code: 'C', libelle: 'Chiffrement et signatures' },
    { code: 'D', libelle: 'Stockage du navigateur' },
    { code: 'E', libelle: 'Dossier des données' },
    { code: 'F', libelle: 'Parcours complet sur des données fictives' },
    { code: 'G', libelle: 'Modules et jeu de démonstration' },
    { code: 'H', libelle: 'Exports et imports' },
    { code: 'I', libelle: 'Écrans' },
    { code: 'J', libelle: 'Données en service (lecture seulement)' },
    { code: 'K', libelle: 'Erreurs relevées depuis l’ouverture' }
  ];
  var PREFIXE = 'essai-', essais = [];

  function ajouter(code, titre, fn, o) { essais.push(Object.assign({ code: code, famille: code[0], titre: titre, fn: fn, delai: 30000 }, o || {})); }
  function r(etat, detail, conseil) { return { etat: etat, detail: detail || '', conseil: conseil || '' }; }
  function exiger(v, message) { if (!v) throw new Error(message); }
  function horloge() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }
  function ms(n) { return n >= 120000 ? Math.round(n / 60000) + ' minutes' : n < 1000 ? Math.round(n) + ' ms' : (n / 1000).toFixed(1).replace('.', ',') + ' s'; }
  function memes(a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function octets(t) { return new TextEncoder().encode(t); }
  /** Vérifie qu'une opération est refusée ; `motif` : ce que le refus doit dire (facultatif). */
  async function refusee(fn, message, motif) {
    var e = null;
    try { await fn(); } catch (x) { e = x; }
    if (!e) throw new Error(message);
    if (motif && !motif.test(e.message)) throw new Error(message + ' (refus inattendu : ' + e.message + ')');
    return e;
  }

  // ------------------------------------------------------------ Masquage du rapport
  /**
   * Retire d'un texte ce qui pourrait désigner une personne ou un lieu : noms connus de la session, textes cités, chemins
   * réseau, adresses, longues suites de chiffres. Les noms des fichiers de l'outil et les numéros de ligne restent.
   */
  function masquer(texte, noms) {
    var t = String(texte === undefined || texte === null ? '' : texte);
    t = t.replace(/(?:https?|file):\/\/[^\s)'"»]*?\/((?:js|css|img|vendor)\/[\w./-]+(?:\?[\w=.-]*)?(?::\d+)*|[\w-]+\.(?:html|js)(?::\d+)*)/g, '$1').replace(/(?:https?|file):\/\/[^\s)'"»]+/g, '<adresse>');
    t = t.replace(/\\\\[^\s"'«»)]+/g, '<dossier réseau>').replace(/\b[A-Za-z]:\\[^\r\n"'«»)]*/g, '<dossier>').replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '<courriel>').replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, function (x) { return /^\d+\.0\.0\.0$/.test(x) ? x : '<ip>'; });
    (noms || []).filter(function (n) { return String(n || '').trim().length >= 3; }).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
      t = t.replace(new RegExp('(^|[^A-Za-zÀ-ÿ])' + String(n).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-zÀ-ÿ])', 'gi'), '$1<nom>');
    });
    return t.replace(/\b\d{6,}\b/g, '<n°>');
  }
  /** Texte d'une erreur : en plus, tout ce qui est entre guillemets est retiré (il peut citer une saisie). */
  function masquerErreur(texte, noms) { return masquer(String(texte || '').replace(/«[^»]*»/g, '« … »').replace(/"[^"\n]*"/g, '"…"'), noms); }
  /** Noms à masquer, connus de la session ouverte : agents, patients, services, établissement. */
  function nomsConnus(s) {
    var l = [];
    if (!s) return l;
    try {
      (s.comptes || []).concat(s.utilisateur ? [s.utilisateur] : []).forEach(function (c) { l.push(c.nom, c.login); String(c.nom || '').split(/\s+/).forEach(function (m) { l.push(m); }); });
      var ps = (s.etat && s.etat.patients) || {};
      Object.keys(ps).forEach(function (k) { var p = ps[k] || {}; ['nom', 'prenom', 'prenoms', 'nomNaissance', 'nomUtilise', 'nomUsage', 'ipp'].forEach(function (c) { if (typeof p[c] === 'string') l.push(p[c]); }); });
      var cf = (s.etat && s.etat.config) || {};
      if (typeof cf.etablissement === 'string') l.push(cf.etablissement);
      (Array.isArray(cf.services) ? cf.services : []).forEach(function (x) { if (x && String(x.libelle || '').length > 4) l.push(x.libelle); });
    } catch (e) { /* session en cours de lecture */ }
    return l.filter(function (x, i) { return x && l.indexOf(x) === i && !/^(fictif|agent|admin|cadre|service|dossier|erreur|unité|avec|pour|dans|des|les|une)$/i.test(x); });
  }

  // ------------------------------------------------------------ Dossiers d'essai
  async function trouver(dossier, nom) {
    for await (var x of dossier.values()) {
      if (x.kind === 'file' && x.name === nom) return { dossier: dossier, fichier: x };
      if (x.kind === 'directory' && x.name !== 'quarantaine') { var t = await trouver(x, nom); if (t) return t; }
    }
    return null;
  }
  async function ecrire(dossier, nom, o) { var f = await dossier.getFileHandle(nom, { create: true }), w = await f.createWritable(); await w.write(o); await w.close(); return f; }
  async function lire(dossier, nom) { return new Uint8Array(await (await (await dossier.getFileHandle(nom)).getFile()).arrayBuffer()); }
  /** Retire les dossiers d'essai laissés par un essai interrompu (plus d'une heure), et eux seuls. */
  async function menage(parent) {
    var anciens = [];
    for await (var x of parent.values()) { var m = x.kind === 'directory' && /^essai-([0-9a-z]{8,9})-[0-9a-f]{6}$/.exec(x.name); if (m && Date.now() - parseInt(m[1], 36) > 36e5) anciens.push(x.name); }
    for (var i = 0; i < anciens.length; i++) await parent.removeEntry(anciens[i], { recursive: true });
    return anciens.length;
  }
  function nouveauNom() { return PREFIXE + Date.now().toString(36) + '-' + SIC.crypto.hex(SIC.crypto.aleatoire(3)); }
  async function creerZone(ctx, lieu) {
    var parent = lieu === 'donnees' ? await ctx.dossier.handle.getDirectoryHandle('tri-copies', { create: true }) : await (ctx.racineNavigateur ? ctx.racineNavigateur() : root.navigator.storage.getDirectory());
    try { await menage(parent); } catch (e) { /* un autre poste s'en charge */ }
    var nom = nouveauNom(), h = await parent.getDirectoryHandle(nom, { create: true });
    ctx.zones.push({ parent: parent, nom: nom });
    return h;
  }

  // ------------------------------------------------------------ A. Navigateur et poste
  function navigateur() {
    var u = (root.navigator && root.navigator.userAgent) || '', m = /(Edg|Chrome|Firefox|Version)\/(\d+)/.exec(/Edg\//.test(u) ? u.slice(u.indexOf('Edg/')) : u);
    return { nom: !m ? 'inconnu' : m[1] === 'Edg' ? 'Edge' : m[1] === 'Version' ? 'Safari' : m[1], version: m ? +m[2] : 0 };
  }
  var dansPage = function () { return root.document ? '' : 'hors du navigateur'; };
  ajouter('A01', 'Navigateur et version', function () {
    var n = navigateur(), t = n.nom + ' ' + n.version + ', ' + (root.navigator.platform || '');
    if (n.nom !== 'Edge' && n.nom !== 'Chrome') return r(ECHEC, t, 'Tessera demande Edge ou Chrome.');
    if (n.version < 86) return r(ECHEC, t, 'Navigateur trop ancien pour ouvrir un dossier : version 86 au moins.');
    if (n.version < 116) return r(ATTENTION, t, 'Les clés de sécurité demandent la version 116 ; faire mettre à jour le navigateur.');
    return t;
  }, { si: dansPage });
  ajouter('A02', 'Adresse sûre', function () {
    var p = root.location.protocol, t = p === 'file:' ? 'fichier du poste ou du réseau' : p.replace(':', '') + (root.isSecureContext ? ', contexte sûr' : '');
    if (p === 'file:') return r(INFO, t, 'Mode possible ; clés de sécurité et installation hors réseau indisponibles.');
    return root.isSecureContext ? t : r(ECHEC, t, 'Servir Tessera en HTTPS : sinon le chiffrement et l’ouverture des dossiers sont bloqués.');
  }, { si: dansPage });
  ajouter('A03', 'Ouverture d’un dossier', function () { return root.showDirectoryPicker ? 'permise par le navigateur' : r(ECHEC, 'fonction absente', 'Navigateur trop ancien, ou règle de l’établissement qui bloque l’accès aux fichiers (FileSystemWriteAskForUrls, DefaultFileSystemWriteGuardSetting).'); }, { si: dansPage });
  ajouter('A04', 'Autorisation du dossier ouvert', async function (ctx) {
    var h = ctx.dossier.handle, l = await h.queryPermission({ mode: 'read' }), e = await h.queryPermission({ mode: 'readwrite' });
    return e === 'granted' ? 'lecture et écriture' : r(ECHEC, 'lecture : ' + l + ', écriture : ' + e, 'Rouvrir le dossier et accepter l’écriture.');
  }, { si: function (ctx) { return !ctx.dossier || ctx.dossier.mode !== 'reseau' ? 'aucun dossier réseau ouvert' : !ctx.dossier.handle.queryPermission ? 'non prévu par le navigateur' : ''; } });
  ajouter('A05', 'Mémoire des réglages du poste', async function () {
    var nom = 'tessera-essai-' + Date.now();
    var db = await new Promise(function (ok, ko) { var q = root.indexedDB.open(nom, 1); q.onupgradeneeded = function () { q.result.createObjectStore('kv'); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ko(q.error); }; });
    try {
      await new Promise(function (ok, ko) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put('fictif', 'x'); t.oncomplete = ok; t.onerror = function () { ko(t.error); }; });
      var v = await new Promise(function (ok, ko) { var q = db.transaction('kv').objectStore('kv').get('x'); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ko(q.error); }; });
      exiger(v === 'fictif', 'valeur relue différente');
      root.localStorage.setItem(nom, '1'); exiger(root.localStorage.getItem(nom) === '1', 'stockage simple indisponible'); root.localStorage.removeItem(nom);
    } finally { db.close(); root.indexedDB.deleteDatabase(nom); }
    return 'écrite et relue';
  }, { si: dansPage, conseil: 'Navigation privée, ou effacement des données du navigateur imposé : le dossier devra être choisi à chaque ouverture.' });
  ajouter('A06', 'Place accordée au navigateur', async function () {
    var e = await root.navigator.storage.estimate(), libre = (e.quota || 0) - (e.usage || 0), durable = root.navigator.storage.persisted ? await root.navigator.storage.persisted() : null;
    var t = Math.round(libre / 1048576) + ' Mo libres, ' + Math.round((e.usage || 0) / 1048576) + ' Mo employés' + (durable === null ? '' : durable ? ', gardée' : ', effaçable par le navigateur si le disque manque de place');
    return libre < 200 * 1048576 ? r(ATTENTION, t, 'Moins de 200 Mo : libérer de la place sur le poste.') : t;
  }, { si: function () { return dansPage() || (root.navigator.storage && root.navigator.storage.estimate ? '' : 'non prévu par le navigateur'); } });
  ajouter('A07', 'Politique de sécurité de la page', async function () {
    var l = [];
    await SIC.journalErreurs.sansNoter(async function () {
      try { await root.fetch('js/version.js?essai=1'); l.push('connexions permises'); } catch (e) { /* refus attendu */ }
      try { if (new root.Function('return 1')() === 1) l.push('code construit à la volée permis'); } catch (e) { /* refus attendu */ }
    });
    return l.length ? r(ECHEC, l.join(', '), 'La règle de sécurité écrite dans index.html n’est pas appliquée : page modifiée, ou extension du navigateur.') : 'aucune connexion sortante, aucun code ajouté';
  }, { si: dansPage });
  ajouter('A08', 'Clés de sécurité', async function () {
    if (!SIC.crypto.webauthnDisponible()) return r(INFO, 'indisponibles à cette adresse', 'Demandent une adresse HTTPS.');
    var c = root.PublicKeyCredential.getClientCapabilities ? await root.PublicKeyCredential.getClientCapabilities().catch(function () { return {}; }) : {};
    return 'proposées par le navigateur' + (c['extension:prf'] === false ? ' ; secret PRF non annoncé' : c['extension:prf'] ? ', secret PRF annoncé' : '');
  }, { si: dansPage });
  ajouter('A09', 'Usage hors réseau de la page', async function () {
    var l = await root.navigator.serviceWorker.getRegistrations(), noms = root.caches ? await root.caches.keys() : [];
    return r(INFO, l.length ? 'installé (' + noms.length + ' copie(s) gardée(s))' : 'non installé sur ce poste');
  }, { si: function () { return dansPage() || (root.navigator.serviceWorker && root.isSecureContext && root.location.protocol !== 'file:' ? '' : 'non prévu à cette adresse'); } });
  ajouter('A10', 'Écran, langue et fuseau horaire', function () {
    var f = Intl.DateTimeFormat().resolvedOptions().timeZone, t = root.innerWidth + ' × ' + root.innerHeight + ' points, échelle ' + Math.round((root.devicePixelRatio || 1) * 100) + ' %, ' + root.navigator.language + ', ' + f + ', ' + (root.navigator.hardwareConcurrency || '?') + ' cœurs, mémoire ' + (root.navigator.deviceMemory || '?') + ' Go';
    return f !== 'Europe/Paris' && !/^(America|Indian|Pacific)\//.test(f) ? r(ATTENTION, t, 'Fuseau horaire inattendu : les heures des saisies seraient fausses.') : root.innerWidth < 1000 ? r(ATTENTION, t, 'Écran étroit : certains tableaux se lisent en les faisant défiler.') : t;
  }, { si: dansPage });
  ajouter('A11', 'Changements d’heure', function () {
    var ete = new Date(2026, 2, 29, 12) - new Date(2026, 2, 28, 12), hiver = new Date(2026, 9, 25, 12) - new Date(2026, 9, 24, 12);
    if (Intl.DateTimeFormat().resolvedOptions().timeZone !== 'Europe/Paris') return r(INFO, 'sans objet dans ce fuseau');
    exiger(ete === 23 * 36e5 && hiver === 25 * 36e5, 'jour de 23 h ou de 25 h mal compté');
    return 'jours de 23 et de 25 heures bien comptés';
  });
  ajouter('A12', 'Vitesse du poste', function () {
    var t = horloge(), x = 0;
    for (var i = 0; i < 2e7; i++) x = (x + i * 7) % 1000003;
    var d = horloge() - t;
    return x >= 0 && d > 400 ? r(ATTENTION, ms(d), 'Poste lent : ouvertures et recherches plus longues.') : ms(d);
  });

  // ------------------------------------------------------------ B. Fichiers de Tessera
  ajouter('B01', 'Version', function () { return 'Tessera ' + SIC.VERSION + (SIC.suffixeCanal ? ' (' + SIC.suffixeCanal.replace(/^-/, '') + ')' : ''); });
  ajouter('B02', 'Tous les fichiers sont chargés', async function () {
    await SIC.chargement.pret();
    var presents = {}; Array.prototype.forEach.call(root.document.scripts, function (s) { presents[(s.getAttribute('src') || '').split('?')[0]] = 1; });
    var manque = SIC.chargement.SUITE.filter(function (f) { return !presents[f]; });
    exiger(!manque.length, manque.length + ' fichier(s) non chargé(s) : ' + manque.slice(0, 5).join(', '));
    var e = SIC.chargement.etat();
    return Object.keys(presents).length + ' fichiers' + (e.debut !== null && e.fin !== null ? ', suite chargée en ' + ms(e.fin - e.debut) : '');
  }, { si: dansPage, conseil: 'Recharger la page ; si l’essai échoue encore, réinstaller Tessera (copie incomplète).' });
  ajouter('B03', 'Parties du socle', function () {
    var l = ['confiance', 'crypto', 'attestation', 'signatures', 'trousseau', 'Dossier', 'Session', 'noyauJournal', 'model', 'droits', 'validations', 'modules', 'comptes', 'motsDePasse', 'rules', 'tri', 'pdf', 'csv', 'xlsx', 'gardien', 'copieLocale'].filter(function (n) { return !SIC[n]; });
    exiger(!l.length, 'absente(s) : ' + l.join(', '));
    return 'toutes présentes';
  }, { si: dansPage });
  ajouter('B04', 'Contrat de chaque module', function () {
    var l = SIC.modules.liste(), codes = {};
    exiger(l.length > 0, 'aucun module déclaré');
    l.forEach(function (m) { exiger(!codes[m.id], 'module en double : ' + m.id); codes[m.id] = 1; exiger(m.libelle && m.version && m.saisies && m.reglages && m.vues, 'contrat incomplet : ' + m.id); });
    return l.length + ' modules : ' + l.map(function (m) { return m.id + ' ' + m.version; }).join(', ');
  }, { si: function () { return SIC.modules && SIC.modules.liste().length ? '' : 'modules non chargés'; } });
  ajouter('B05', 'Mise en forme de la page', function () {
    var v = root.getComputedStyle(root.document.documentElement), c = root.document.createElement('button'); c.className = 'btn primaire'; root.document.body.appendChild(c);
    var f = root.getComputedStyle(c).backgroundColor; c.remove();
    exiger(root.document.styleSheets.length && f && f !== 'rgba(0, 0, 0, 0)', 'feuille de style absente');
    return 'appliquée, thème ' + (v.colorScheme || root.document.documentElement.getAttribute('data-theme') || 'par défaut');
  }, { si: dansPage });
  ajouter('B06', 'Temps d’ouverture', function (ctx) {
    var l = SIC.Session.lignesChrono(ctx.chrono || null, ctx.session && ctx.session.chronometre ? ctx.session.chronometre() : null), x = l.avant.concat(l.connexion);
    return r(INFO, x.length ? x.map(function (y) { return y.libelle + ' ' + y.duree; }).join(' ; ') : 'aucune mesure');
  }, { si: function () { return SIC.Session && SIC.Session.lignesChrono ? '' : 'mesures absentes'; } });

  // ------------------------------------------------------------ C. Chiffrement et signatures
  ajouter('C01', 'Empreinte SHA-256', async function () {
    exiger(await SIC.crypto.empreinte('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'résultat différent de la valeur connue');
    return 'conforme à la valeur connue';
  });
  ajouter('C02', 'Chiffrement AES-GCM', async function () {
    var C = SIC.crypto, k = await C.nouvelleCleDonnees(), k2 = await C.nouvelleCleDonnees(), o = { texte: 'Éléonore, « été » 😀 (fictif)' };
    var x = await C.chiffrerJSON(k, o, 'essai');
    exiger((await C.dechiffrerJSON(k, x, 'essai')).texte === o.texte, 'texte relu différent');
    await refusee(function () { return C.dechiffrerJSON(k2, x, 'essai'); }, 'une autre clé a ouvert le texte');
    await refusee(function () { return C.dechiffrerJSON(k, x, 'autre'); }, 'accepté dans un autre contexte');
    var y = x.slice(); y[y.length - 3] ^= 1;
    await refusee(function () { return C.dechiffrerJSON(k, y, 'essai'); }, 'texte abîmé accepté');
    return 'relu ; autre clé, autre contexte et texte abîmé refusés';
  });
  ajouter('C03', 'Générations de clés', async function () {
    var C = SIC.crypto, k = await C.nouvelleCleDonnees(), x = await C.chiffrerOctets(k, octets('fictif'), 'essai', 7);
    exiger(C.generationFichier(x) === 7 && memes(await C.dechiffrerOctets(k, x, 'essai'), octets('fictif')), 'génération mal relue');
    x[7] = 8; await refusee(function () { return C.dechiffrerOctets(k, x, 'essai'); }, 'numéro de génération falsifié accepté');
    return 'numéro gardé, falsification refusée';
  });
  ajouter('C04', 'Mot de passe', async function () {
    var C = SIC.crypto, k = await C.nouvelleCleDonnees(), t = horloge(), e = await C.emballerMotDePasse(k, 'Mot de passe fictif é'), d = horloge() - t;
    await C.deballerMotDePasse(e, 'Mot de passe fictif é');
    await refusee(function () { return C.deballerMotDePasse(e, 'Mot de passe fictif e'); }, 'mauvais mot de passe accepté');
    return d > 4000 ? r(ATTENTION, ms(d) + ' de calcul', 'Poste lent : la connexion prend ce temps à chaque fois.') : ms(d) + ' de calcul, mauvais mot de passe refusé';
  }, { delai: 60000 });
  ['p256', 'p384'].forEach(function (c, i) {
    ajouter('C0' + (5 + i), 'Clés d’agent et signatures (' + (i ? 'P-384' : 'P-256') + ')', async function () {
      var C = SIC.crypto, p = await C.nouvellePaire(c), q = await C.nouvellePaire(c), e = await C.envelopper(octets('clé fictive'), p.publicKey, 'essai');
      exiger(memes(await C.ouvrirEnveloppe(e, p.privateKey, 'essai'), octets('clé fictive')), 'enveloppe mal relue');
      await refusee(function () { return C.ouvrirEnveloppe(e, q.privateKey, 'essai'); }, 'enveloppe ouverte par une autre clé');
      var s = await C.nouvellePaireSignature(c), g = await C.signer(s.prive8, 'texte fictif');
      exiger(await C.verifierSignature(s.publique, 'texte fictif', g), 'signature juste refusée');
      exiger(!(await C.verifierSignature(s.publique, 'texte modifié', g)), 'signature acceptée pour un autre texte');
      return 'enveloppe et signature justes, falsifications refusées';
    });
  });
  ajouter('C07', 'Chiffrement post-quantique', async function () {
    var C = SIC.crypto, p = await C.nouvellePaire(), k = C.paireKEM(C.nouvelleGraineKEM()), autre = C.paireKEM(C.nouvelleGraineKEM()), t = horloge();
    var e = await C.envelopperHybride(octets('clé fictive'), p.publicKey, k.publique, 'essai');
    exiger(memes(await C.ouvrirEnveloppe(e, p.privateKey, 'essai', k), octets('clé fictive')), 'enveloppe mal relue');
    await refusee(function () { return C.ouvrirEnveloppe(e, p.privateKey, 'essai', autre); }, 'enveloppe ouverte par une autre clé');
    return 'ML-KEM-1024 et ECDH, ' + ms(horloge() - t);
  });
  ajouter('C08', 'Hasard du poste', function () {
    var C = SIC.crypto, vus = {}, n = 2000;
    for (var i = 0; i < n; i++) vus[C.hex(C.aleatoire(8))] = 1;
    exiger(Object.keys(vus).length === n, 'valeurs répétées');
    return n + ' tirages, tous différents';
  });
  ajouter('C09', 'Vitesse du chiffrement', async function () {
    var C = SIC.crypto, k = await C.nouvelleCleDonnees(), o = new Uint8Array(5 * 1048576), t = horloge();
    exiger((await C.dechiffrerOctets(k, await C.chiffrerOctets(k, o, 'essai'), 'essai')).length === o.length, 'taille relue différente');
    var gros = horloge() - t; t = horloge();
    for (var i = 0; i < 300; i++) await C.dechiffrerOctets(k, await C.chiffrerOctets(k, octets('saisie fictive ' + i), 'essai'), 'essai');
    return '5 Mo en ' + ms(gros) + ', 300 petites saisies en ' + ms(horloge() - t);
  });

  // ------------------------------------------------------------ D et E. Stockage
  /** Mêmes essais d'écriture dans le navigateur (D) et dans le dossier des données (E). */
  function stockage(f, lieu, si) {
    var z = function (ctx) { exiger(ctx['zone' + f], 'dossier d’essai absent'); return ctx['zone' + f]; }, o = { si: si, besoin: f + '01' }, lent = lieu === 'donnees';
    ajouter(f + '01', 'Dossier d’essai créé', async function (ctx) { ctx['zone' + f] = await creerZone(ctx, lieu); return lent ? 'dans « tri-copies », effacé à la fin' : 'effacé à la fin'; }, { si: si, conseil: lent ? 'Droit « Modifier » absent sur le dossier des données pour cette session Windows, ou réseau coupé.' : 'Navigation privée, ou stockage bloqué par une règle du navigateur.' });
    ajouter(f + '02', 'Écrire, relire, remplacer, effacer', async function (ctx) {
      var d = z(ctx), a = octets('première version (fictif)'), b = octets('seconde (fictif)');
      await ecrire(d, 'essai.txt', a); exiger(memes(await lire(d, 'essai.txt'), a), 'contenu relu différent');
      await ecrire(d, 'essai.txt', b); exiger(memes(await lire(d, 'essai.txt'), b), 'ancienne version relue après un remplacement');
      await d.removeEntry('essai.txt');
      var e = await refusee(function () { return lire(d, 'essai.txt'); }, 'fichier encore lisible après son effacement');
      exiger(e.name === 'NotFoundError', 'erreur inattendue après l’effacement : ' + e.name);
      return 'conforme';
    }, Object.assign({ conseil: lent ? 'Droits du partage, antivirus du serveur ou fichiers hors connexion de Windows.' : '' }, o));
    ajouter(f + '03', 'Noms longs, accents et sous-dossiers', async function (ctx) {
      var d = z(ctx), nom = 'é-à-ç ' + new Array(90).join('x') + '.enc';
      for (var i = 0; i < 6; i++) d = await d.getDirectoryHandle('niveau-' + i, { create: true });
      await ecrire(d, nom, octets('fictif')); var l = []; for await (var x of d.values()) l.push(x.name);
      exiger(l.length === 1 && l[0].normalize('NFC') === nom.normalize('NFC'), 'nom modifié par le stockage');
      return 'conforme';
    }, Object.assign({ conseil: 'Chemin complet trop long (260 caractères sous Windows) : placer les données plus près de la racine du partage.' }, o));
    ajouter(f + '04', 'Vitesse avec de petites saisies', async function (ctx) {
      var d = await z(ctx).getDirectoryHandle('petites', { create: true }), n = 40, t = horloge(), i;
      for (i = 0; i < n; i++) await ecrire(d, 's' + i + '.enc', SIC.crypto.aleatoire(700));
      var e = horloge() - t; t = horloge(); var l = 0; for await (var x of d.values()) if (x) l++;
      var liste = horloge() - t; t = horloge();
      await Promise.all(Array.from({ length: n }, function (_, k) { return lire(d, 's' + k + '.enc'); }));
      var lu = horloge() - t, txt = n + ' écrites en ' + ms(e) + ' (' + ms(e / n) + ' chacune), liste en ' + ms(liste) + ', relues en ' + ms(lu);
      exiger(l === n, l + ' fichiers listés sur ' + n);
      return e / n > 400 ? r(ATTENTION, txt, 'Écriture lente : réseau chargé, ou antivirus qui contrôle chaque fichier.') : txt;
    }, Object.assign({}, o, { delai: 120000 }));
    ajouter(f + '05', 'Fichier de 5 Mo', async function (ctx) {
      var o5 = new Uint8Array(5 * 1048576); for (var i = 0; i < o5.length; i += 4096) o5[i] = i % 251;
      var t = horloge(); await ecrire(z(ctx), 'gros.enc', o5); var e = horloge() - t; t = horloge();
      exiger(memes(await lire(z(ctx), 'gros.enc'), o5), 'contenu relu différent');
      return 'écrit en ' + ms(e) + ', relu en ' + ms(horloge() - t);
    }, Object.assign({}, o, { delai: 120000 }));
    ajouter(f + '06', 'Écritures en même temps', async function (ctx) {
      var d = await z(ctx).getDirectoryHandle('ensemble', { create: true });
      await Promise.all(Array.from({ length: 12 }, function (_, i) { return ecrire(d, 'e' + i, octets('fictif ' + i)); }));
      for (var i = 0; i < 12; i++) exiger(memes(await lire(d, 'e' + i), octets('fictif ' + i)), 'contenu mélangé');
      return '12 fichiers écrits ensemble, tous justes';
    }, o);
    ajouter(f + '07', 'Heure ' + (lent ? 'du serveur' : 'des fichiers'), async function (ctx) {
      var h = await ecrire(z(ctx), 'heure.txt', octets('fictif')), e = (await h.getFile()).lastModified - Date.now(), t = 'écart de ' + ms(Math.abs(e)) + (e < 0 ? ' en retard' : ' en avance');
      return Math.abs(e) > 120000 ? r(ATTENTION, t, 'Horloge du poste ou du serveur à régler : l’ordre des saisies en dépend.') : t;
    }, o);
  }
  stockage('D', 'navigateur', function (ctx) { return ctx.racineNavigateur || (root.navigator && root.navigator.storage && root.navigator.storage.getDirectory) ? '' : 'stockage absent du navigateur'; });
  stockage('E', 'donnees', function (ctx) { return !ctx.dossier || ctx.dossier.mode !== 'reseau' ? 'aucun dossier réseau ouvert' : !ctx.essaiDonnees ? 'non demandé' : ''; });

  // ------------------------------------------------------------ F. Parcours complet
  var MDP = 'Mot-de-passe-fictif-2026', J = 864e5;
  function dossier(h) { return new SIC.Dossier(h, 'reseau'); }
  async function connecter(h, login, mdp) { var s = new SIC.Session(dossier(h)); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp || MDP); return s; }
  function PF(ctx) { exiger(ctx.p, 'parcours non commencé'); return ctx.p; }
  function f(code, titre, fn, o) { ajouter(code, titre, fn, Object.assign({ besoin: code === 'F01' ? null : 'F01', delai: 90000 }, o || {})); }
  f('F01', 'Dossier neuf initialisé', async function (ctx) {
    var h = await creerZone(ctx, ctx.lieuParcours === 'donnees' ? 'donnees' : 'navigateur'), a = new SIC.Session(dossier(h));
    var code = await a.initialiser({ nom: 'Administrateur (fictif)', login: 'essai.admin', motDePasse: MDP });
    ctx.p = { h: h, a: a, code: code };
    await a.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'Unité 1 (fictive)' }, { code: 'U2', libelle: 'Unité 2 (fictive)' }] });
    await refusee(function () { return new SIC.Session(dossier(h)).initialiser({ nom: 'x', login: 'x', motDePasse: MDP }); }, 'un second coffre a pu être créé', /déjà/);
    return 'coffre créé et attesté' + (ctx.lieuParcours === 'donnees' ? ', sur le dossier des données' : ', dans le navigateur');
  }, { si: function (ctx) { return ctx.racineNavigateur || (root.navigator && root.navigator.storage && root.navigator.storage.getDirectory) ? '' : 'stockage absent du navigateur'; } });
  f('F02', 'Comptes et connexions', async function (ctx) {
    var p = PF(ctx);
    await p.a.creerCompte({ nom: 'Infirmier (fictif)', login: 'essai.ide', motDePasse: MDP, roles: ['IDE'], services: ['U1'] });
    await p.a.creerCompte({ nom: 'Soignant (fictif)', login: 'essai.as', motDePasse: MDP, roles: ['AS'], services: ['U2'] });
    var t = horloge(); p.i = await connecter(p.h, 'essai.ide'); var d = horloge() - t;
    exiger(p.i.mesServices().join() === 'U1', 'services de l’agent inattendus');
    await refusee(function () { return connecter(p.h, 'essai.ide', 'faux mot de passe'); }, 'mauvais mot de passe accepté', /incorrect/);
    return '2 comptes créés, connexion en ' + ms(d) + ', mauvais mot de passe refusé';
  });
  f('F03', 'Code de secours', async function (ctx) {
    var p = PF(ctx), s = new SIC.Session(dossier(p.h)); await s.chargerCoffre(); await s.connexionCodeSecours(p.code.toLowerCase());
    exiger(s.utilisateur.id === 'secours', 'autre compte ouvert'); s.verrouiller();
    return 'ouvre le dossier';
  });
  f('F04', 'Droits de chacun', async function (ctx) {
    var p = PF(ctx); exiger(!p.i.peut('CONFIG'), 'un infirmier peut modifier les réglages');
    await refusee(function () { return p.i.enregistrer('CONFIG', { cle: 'etablissement', valeur: 'x' }); }, 'réglage enregistré sans droit', /rôle/);
    await refusee(function () { return p.i.creerCompte({ nom: 'x', login: 'x', motDePasse: MDP, roles: ['ADMIN'], services: [] }); }, 'compte créé sans droit');
    return 'réglages et comptes refusés à l’infirmier';
  }, { besoin: 'F02' });
  f('F05', 'Saisie sur un poste, lue sur un autre', async function (ctx) {
    var p = PF(ctx), t = horloge();
    p.m = await p.i.enregistrer('MESURE_DEBUT', { mesureId: 'ESSAI1', patientId: 'P', service: 'U1', typeMesure: 'Isolement', debut: Date.now() - 5 * 36e5, csi: true });
    var e = horloge() - t; t = horloge(); await p.a.synchroniser();
    exiger(p.a.etat.mesures.ESSAI1, 'saisie absente sur l’autre poste');
    exiger(p.a.etat.mesures.ESSAI1.debut === p.i.etat.mesures.ESSAI1.debut, 'saisie différente sur l’autre poste');
    return 'écrite en ' + ms(e) + ', lue en ' + ms(horloge() - t);
  }, { besoin: 'F02' });
  f('F06', 'Deux saisies en même temps', async function (ctx) {
    var p = PF(ctx), base = p.a.etat.mesures.ESSAI1.version;
    await Promise.all([p.a.enregistrer('MESURE_FIN', { mesureId: 'ESSAI1', fin: Date.now() - 36e5 }, base), p.i.enregistrer('MESURE_FIN', { mesureId: 'ESSAI1', fin: Date.now() - 18e5 }, base)]);
    await p.a.synchroniser(); await p.i.synchroniser();
    exiger(p.a.evts.length === p.i.evts.length || p.a.etat.conflits.length === p.i.etat.conflits.length, 'les deux postes ne voient pas la même chose');
    exiger(p.a.etat.conflits.length === 1 && p.i.etat.conflits.length === 1, 'conflit non signalé (' + p.a.etat.conflits.length + ', ' + p.i.etat.conflits.length + ')');
    return 'les deux gardées, conflit signalé sur les deux postes';
  }, { besoin: 'F05' });
  f('F07', 'Correction et annulation', async function (ctx) {
    var p = PF(ctx), x = await p.a.enregistrer('CONFIG', { cle: 'etablissement', valeur: 'Établissement (fictif)' });
    exiger(p.a.etat.config.etablissement === 'Établissement (fictif)', 'réglage non pris en compte');
    await p.a.enregistrer('ANNULATION', { cible: x.id, motif: 'essai (fictif)' });
    exiger(p.a.etat.config.etablissement !== 'Établissement (fictif)', 'réglage encore actif après son annulation');
    exiger(p.a.evts.some(function (e) { return e.id === x.id; }), 'la saisie annulée a disparu du journal');
    return 'annulée, et toujours au journal';
  });
  f('F08', 'Fichier joint', async function (ctx) {
    var p = PF(ctx), o = SIC.crypto.aleatoire(60000), id = await p.a.enregistrerPiece('isocont', o), l = await p.a.lirePiece('isocont', id);
    exiger(memes(l, o), 'contenu relu différent');
    return '60 Ko chiffrés et relus';
  });
  f('F09', 'Réglages personnels et exports', async function (ctx) {
    var p = PF(ctx); await p.a.enregistrerPreference('essai', { a: 1 });
    var c = await p.a.exporter('essai', 'essai-fictif.txt', octets('export fictif')), l = await p.a.listerExports();
    exiger(l.length === 1, l.length + ' export(s) trouvé(s) au lieu d’un');
    return 'écrits et retrouvés' + (c ? '' : ' (chemin non rendu)');
  });
  f('F10', 'Mot de passe changé, compte fermé', async function (ctx) {
    var p = PF(ctx), s = await connecter(p.h, 'essai.as'); await s.changerMonMotDePasse('Nouveau-mot-de-passe-2026');
    await refusee(function () { return connecter(p.h, 'essai.as'); }, 'ancien mot de passe encore accepté', /incorrect/);
    await connecter(p.h, 'essai.as', 'Nouveau-mot-de-passe-2026'); await p.a.chargerCoffre();
    await p.a.modifierRoles(s.utilisateur.id, ['AS'], false, ['U2']); await p.a.synchroniser();
    exiger(!p.a.saisiesEcartees().length, 'saisies du compte fermé écartées');
    await refusee(function () { return connecter(p.h, 'essai.as', 'Nouveau-mot-de-passe-2026'); }, 'compte fermé encore ouvert', /incorrect/);
    return 'ancien mot de passe et compte fermé refusés';
  }, { besoin: 'F02' });
  f('F11', 'Copie de secours et vérification', async function (ctx) {
    var p = PF(ctx); p.s = dossier(await creerZone(ctx, 'navigateur')); var n = await p.a.synchroniserMiroir(p.s), v = await p.a.verifierSecours(p.s);
    exiger(v.lus > 0 && v.bon, 'copie incomplète ou abîmée (' + v.abimes.length + ' abîmée(s), ' + v.manquants.length + ' absente(s))');
    return v.lus + ' fichiers copiés et relus' + (n && n.copies ? '' : '');
  });
  f('F12', 'Fichier abîmé : refusé, puis restauré', async function (ctx) {
    var p = PF(ctx), nom = p.m.id + '.enc', t = await trouver(p.h, nom); exiger(t, 'saisie introuvable sur le stockage');
    await ecrire(t.dossier, nom, octets('abîmé (fictif)'));
    var s = await connecter(p.h, 'essai.admin'); exiger(s.rejetes.length === 1, 'fichier abîmé non signalé (' + s.rejetes.length + ')');
    await s.verifierIntegrite(); exiger(s.anomaliesIntegrite(), 'contrôle d’intégrité sans alerte');
    var c = await s.comparerSecours(p.s); exiger(c.aRemettre.length === 1, 'fichier non retrouvé dans le secours');
    var x = await s.restaurerDepuisSecours(p.s, c.aRemettre, 'essai (fictif)');
    exiger(x.remis.length === 1 && s.rejetes.length === 0, 'restauration incomplète'); p.a = s;
    return 'signalé, mis de côté et remis depuis le secours';
  }, { besoin: 'F11' });
  f('F13', 'Fichier disparu : signalé', async function (ctx) {
    var p = PF(ctx), nom = p.m.id + '.enc', t = await trouver(p.h, nom), o = await lire(t.dossier, nom); await t.dossier.removeEntry(nom);
    var i = await p.a.verifierIntegrite(); await ecrire(t.dossier, nom, o);
    exiger(i.disparus.length === 1, 'disparition non signalée');
    await p.a.verifierIntegrite(); exiger(!p.a.anomaliesIntegrite(), 'alerte gardée après la remise du fichier');
    return 'signalé, puis alerte levée';
  }, { besoin: 'F12' });
  f('F14', 'Saisie falsifiée : écartée', async function (ctx) {
    var p = PF(ctx), avant = p.a.evts.length, t = await trouver(p.h, p.m.id + '.enc'), o = await lire(t.dossier, p.m.id + '.enc'), faux = p.m.id.slice(0, -2) + (p.m.id.slice(-2) === 'aa' ? 'bb' : 'aa') + '.enc';
    await ecrire(t.dossier, faux, o);   // saisie authentique, recopiée sous un autre nom
    var s = await connecter(p.h, 'essai.admin'); await t.dossier.removeEntry(faux);
    exiger(s.rejetes.length === 1 && s.evts.length <= avant + 1, 'saisie recopiée sous un autre nom acceptée');
    return 'saisie recopiée sous un autre nom refusée';
  }, { besoin: 'F12' });
  f('F15', 'Copie complète restaurée ailleurs', async function (ctx) {
    var p = PF(ctx), c = JSON.parse(JSON.stringify(await p.a.copieComplete())), h = await creerZone(ctx, 'navigateur'), n = await dossier(h).restaurerCopie(c);
    exiger(n === c.fichiers.length, 'fichiers manquants');
    var s = await connecter(h, 'essai.admin'); exiger(s.etat.mesures.ESSAI1 && !s.rejetes.length, 'données incomplètes après restauration');
    await refusee(function () { return dossier(h).restaurerCopie(c); }, 'restauration acceptée dans un dossier occupé', /vide/);
    return n + ' fichiers remis, dossier ouvert';
  }, { besoin: 'F05' });
  f('F16', 'Renouvellement des clés', async function (ctx) {
    var p = PF(ctx); await p.a.chargerCoffre(); await p.a.renouvelerCles(); var s = await connecter(p.h, 'essai.ide');
    exiger(s.etat.mesures.ESSAI1, 'ancienne saisie illisible après le renouvellement');
    await s.enregistrer('MESURE_DEBUT', { mesureId: 'ESSAI2', patientId: 'P', service: 'U1', typeMesure: 'Isolement', debut: Date.now() - 36e5, csi: true });
    await p.a.synchroniser(); exiger(p.a.etat.mesures.ESSAI2, 'nouvelle saisie non lue');
    return 'anciennes et nouvelles saisies lues';
  }, { besoin: 'F05' });
  f('F17', 'Coffre falsifié : refusé', async function (ctx) {
    var p = PF(ctx), h = p.h, o = await lire(h, 'coffre.json'), c = JSON.parse(new TextDecoder().decode(o));
    c.rev += 1; c.attestation.etat = c.attestation.etat.replace(/"n":(\d+)/, function (_, n) { return '"n":' + (+n + 1); }); await ecrire(h, 'coffre.json', octets(JSON.stringify(c)));
    var etat = 'refusé à la connexion';
    try {
      try { var s = await connecter(h, 'essai.ide'), a = s.etatAttestation(); etat = a && a.anomalies.length ? 'signalé (' + a.anomalies.length + ' anomalie(s))' : ''; } catch (e) { /* refus attendu */ }
    } finally { await ecrire(h, 'coffre.json', o); }
    exiger(etat, 'coffre modifié accepté sans alerte');
    return etat;
  }, { besoin: 'F02' });

  // ------------------------------------------------------------ G. Modules et jeu de démonstration
  function g(code, titre, fn, o) { ajouter(code, titre, fn, Object.assign({ besoin: code === 'G01' ? null : 'G01', delai: 240000 }, o || {})); }
  g('G01', 'Jeu fictif de tous les modules', async function (ctx) {
    await SIC.chargement.demo(); var av = (SIC.demoAvertissements || []).length, h = await creerZone(ctx, 'navigateur'), a = new SIC.Session(new SIC.Dossier(h, 'demo'));
    await a.initialiser({ nom: 'Administrateur (fictif)', login: 'essai.admin', motDePasse: MDP });
    var t = horloge(); await SIC.chargerDemo(a); ctx.g = { h: h, a: a };
    var x = (SIC.demoAvertissements || []).slice(av), txt = a.evts.length + ' saisies écrites en ' + ms(horloge() - t);
    return x.length ? r(ATTENTION, txt + ' ; ' + x.join(' ; '), 'Jeu de démonstration incomplet.') : txt;
  }, { si: function (ctx) { return SIC.chargement && root.document && (ctx.racineNavigateur || root.navigator.storage.getDirectory) ? '' : 'hors du navigateur'; } });
  g('G02', 'Relecture complète', async function (ctx) {
    var t = horloge(), s = await connecter(ctx.g.h, 'essai.admin'), d = horloge() - t; ctx.g.s = s;
    // Une connexion d'administrateur peut créer une clé manquante et l'inscrire au journal : comparé après lecture par l'autre session
    await ctx.g.a.synchroniser();
    exiger(!s.rejetes.length, s.rejetes.length + ' saisie(s) illisible(s)');
    exiger(s.evts.length === ctx.g.a.evts.length, s.evts.length + ' saisies relues sur ' + ctx.g.a.evts.length);
    return s.evts.length + ' saisies relues en ' + ms(d);
  });
  g('G03', 'État de chaque module', function (ctx) {
    var s = ctx.g.a, l = [], ko = [];
    s.modulesAccessibles().forEach(function (m) { try { var e = m.id === 'isocont' ? s.etat : s.etatModule(m.id); if (!e) ko.push(m.id); else l.push(m.id); } catch (x) { ko.push(m.id + ' (' + x.message + ')'); } });
    exiger(!ko.length, 'sans état : ' + ko.join(', '));
    return l.length + ' modules calculés : ' + l.join(', ');
  });
  g('G04', 'Même résultat sur deux postes', async function (ctx) {
    exiger(ctx.g.s, 'relecture non faite'); await ctx.g.a.synchroniser();
    var a = ctx.g.a, b = ctx.g.s, ko = ['patients', 'mesures', 'config'].filter(function (k) { return a.etat[k] && JSON.stringify(a.etat[k]) !== JSON.stringify(b.etat[k]); });
    exiger(!ko.length, 'état différent selon le poste : ' + ko.join(', '));
    return 'patients, mesures et réglages identiques';
  }, { besoin: 'G02' });
  g('G05', 'Recalcul de l’état', function (ctx) {
    var a = ctx.g.a, t = horloge(); a.recalculer(); var d = horloge() - t;
    return d > 1500 ? r(ATTENTION, ms(d), 'Calcul long sur ce poste : affichage ralenti après chaque saisie.') : ms(d) + ' pour ' + a.evts.length + ' saisies';
  });
  g('G06', 'Intégrité du jeu fictif', async function (ctx) { var i = await ctx.g.a.verifierIntegrite(); exiger(!ctx.g.a.anomaliesIntegrite(), i.disparus.length + ' disparue(s), ' + (i.manquants || 0) + ' manquante(s), ' + i.reperes.length + ' repère(s) en écart'); return 'aucune anomalie'; });

  // ------------------------------------------------------------ H. Exports et imports
  ajouter('H01', 'Document PDF', function () {
    var d = new SIC.pdf.Document({ titre: 'Essai (fictif)' }); d.paragraphe('Éléonore, « été », œuvre, 12 € (fictif)');
    d.tableau({ entetes: ['A', 'B'], poids: [1, 2], lignes: Array.from({ length: 80 }, function (_, i) { return ['ligne ' + i, 'texte fictif']; }) });
    var o = d.octets(), t = new TextDecoder('latin1').decode(o);
    exiger(t.slice(0, 5) === '%PDF-' && /%%EOF\s*$/.test(t) && d.pages.length > 1, 'fichier mal formé');
    return d.pages.length + ' pages, ' + Math.round(o.length / 1024) + ' Ko';
  }, { si: function () { return SIC.pdf ? '' : 'non chargé'; } });
  ajouter('H02', 'Tableau CSV', function () {
    var v = [['Nom', 'Texte'], ['é ; "x"', '=1+1'], ['ligne\nsuivante', '-3,5']], t = SIC.csv.ecrire(v), l = SIC.csv.lire(t);
    exiger(l.length === 3 && l[1][0] === v[1][0] && l[2][0] === v[2][0], 'contenu relu différent');
    exiger(l[1][1] === "'=1+1", 'formule non neutralisée');
    return 'relu, formules neutralisées';
  }, { si: function () { return SIC.csv && SIC.csv.ecrire ? '' : 'non chargé'; } });
  ajouter('H03', 'Archive et classeur', async function () {
    var z = SIC.documentsExport.zip([{ nom: 'a.txt', contenu: 'fictif' }]), l = await SIC.xlsx.lireZip(z);
    exiger(l, 'archive illisible');
    return 'archive écrite et relue (' + z.length + ' octets)';
  }, { si: function () { return SIC.documentsExport && SIC.xlsx ? '' : 'non chargé'; } });

  // ------------------------------------------------------------ J. Données en service
  var enService = function (ctx) { return !ctx.session || !ctx.session.etat || !ctx.session.cle ? 'aucune session ouverte' : ctx.session.formation ? 'mode formation' : ''; };
  function j(code, titre, fn, o) { ajouter(code, titre, fn, Object.assign({ si: enService, delai: 180000 }, o || {})); }
  j('J01', 'Volume', function (ctx) {
    var s = ctx.session, n = (s.journauxActifs || []).map(function (x) { return x.nom + ' ' + x.evts.length; });
    return r(INFO, s.evts.length + ' saisies, ' + (s.comptes || []).length + ' comptes, coffre révision ' + s.coffre.rev + ' ; ' + n.join(', '));
  });
  j('J02', 'Relecture du dossier', async function (ctx) { var t = horloge(); await ctx.session.synchroniser(); var d = horloge() - t; return d > 5000 ? r(ATTENTION, ms(d), 'Dossier lent à relire : réseau, ou antivirus du serveur.') : ms(d); });
  j('J03', 'Fichiers illisibles', function (ctx) {
    var l = ctx.session.rejetes, par = {}; l.forEach(function (x) { var k = x.journal + ' : ' + (x.raison || 'raison inconnue'); par[k] = (par[k] || 0) + 1; });
    return l.length ? r(ECHEC, l.length + ' fichier(s) ; ' + Object.keys(par).map(function (k) { return k + ' (' + par[k] + ')'; }).join(' ; '), 'Paramètres → Sauvegardes : comparer avec la copie de secours.') : 'aucun';
  });
  j('J04', 'Contrôle d’intégrité', async function (ctx) {
    var i = await ctx.session.verifierIntegrite();
    return ctx.session.anomaliesIntegrite() ? r(ECHEC, i.disparus.length + ' disparu(s), ' + (i.manquants || 0) + ' manquant(s), ' + i.reperes.length + ' repère(s) en écart', 'Ne rien effacer ; comparer avec la copie de secours.') : 'aucune anomalie';
  }, { si: function (ctx) { return enService(ctx) || (ctx.session.peut('INTEGRITE') ? '' : 'réservé à l’administrateur'); } });
  j('J05', 'Coffre attesté', function (ctx) {
    var a = ctx.session.etatAttestation(); if (!a) return r(ATTENTION, 'coffre d’une ancienne version', 'Migration à faire par l’administrateur.');
    return a.anomalies.length ? r(ECHEC, a.anomalies.length + ' anomalie(s)', 'Paramètres → Sécurité : lire le détail.') : 'conforme';
  });
  j('J06', 'Signatures des saisies', function (ctx) {
    var e = ctx.session.etatSignatures(); return e.ecartees ? r(ECHEC, e.ecartees + ' saisie(s) écartée(s)', 'Journal : lire les saisies écartées.') : e.nonVerifiees.length ? r(ATTENTION, e.nonVerifiees.length + ' agent(s) dont la signature n’est pas vérifiable') : 'aucune saisie écartée' + (e.provisoires ? ', ' + e.provisoires + ' provisoire(s)' : '');
  });
  j('J07', 'Clés des agents', function (ctx) { var n = ctx.session.trousseauxIncomplets().length; return n ? r(ATTENTION, n + ' trousseau(x) incomplet(s)', 'Paramètres → Agents : mettre les clés à jour.') : 'complètes'; }, { si: function (ctx) { return enService(ctx) || (ctx.session.roles().indexOf('ADMIN') >= 0 ? '' : 'réservé à l’administrateur'); } });
  j('J08', 'Horloge du poste', function (ctx) { var e = ctx.session.ecartHorlogeSignale(); return e ? r(ATTENTION, Math.abs(e.minutes) + ' minute(s) d’écart avec les autres postes', 'Régler l’heure du poste.') : 'pas d’écart signalé'; });
  j('J09', 'Modules calculés', function (ctx) {
    var s = ctx.session, ko = []; s.modulesAccessibles().forEach(function (m) { try { if (!(m.id === 'isocont' ? s.etat : s.etatModule(m.id))) ko.push(m.id); } catch (e) { ko.push(m.id + ' (' + e.message + ')'); } });
    exiger(!ko.length, 'sans état : ' + ko.join(', ')); return s.modulesAccessibles().length + ' modules';
  });

  // ------------------------------------------------------------ K. Erreurs relevées
  ajouter('K01', 'Erreurs depuis l’ouverture', function (ctx) {
    var l = SIC.journalErreurs.liste(); if (!l.length) return 'aucune';
    return r(ATTENTION, SIC.journalErreurs.total() + ' erreur(s)\n' + l.slice(-20).map(function (x) {
      return new Date(x.le).toTimeString().slice(0, 8) + ' ' + masquerErreur(x.message, ctx.noms) + (x.fois > 1 ? ' (' + x.fois + ' fois)' : '') + (x.lieu ? '\n    ' + masquer(x.lieu, ctx.noms).split('\n').slice(/^\w*Error/.test(x.lieu) ? 1 : 0).map(function (y) { return y.trim(); }).join('\n    ') : '');
    }).join('\n'), 'Envoyer ce rapport avec ce que vous faisiez à ce moment.');
  }, { si: function () { return SIC.journalErreurs ? '' : 'relevé absent'; } });

  // ------------------------------------------------------------ Lancement
  function delai(p, n) {
    var t; return Promise.race([p, new Promise(function (_, ko) { t = setTimeout(function () { ko(new Error('sans réponse après ' + Math.round(n / 1000) + ' secondes')); }, n); })]).finally(function () { clearTimeout(t); });
  }
  function choisis(familles, codes) { return essais.filter(function (e) { return (!familles || familles.indexOf(e.famille) >= 0) && (!codes || codes.indexOf(e.code) >= 0); }).sort(function (a, b) { return a.code < b.code ? -1 : a.code > b.code ? 1 : 0; }); }
  /**
   * Lance les essais l'un après l'autre. `ctx` : { session, dossier, chrono, essaiDonnees, lieuParcours, familles, codes,
   * arret() }. `progres(fait, total, essai)`. Renvoie [{ code, famille, titre, etat, detail, conseil, duree }].
   */
  async function lancer(ctx, progres) {
    ctx = Object.assign({}, ctx, { zones: [], noms: nomsConnus(ctx && ctx.session) });
    var l = choisis(ctx.familles, ctx.codes), res = [], etats = {}, Se = SIC.Session && SIC.Session.essais, garde = Se && Se.stockage, m = {};
    // Mauvais mots de passe des essais : jamais comptés avec ceux du poste (essais de connexion limités)
    if (Se) Se.stockage = { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
    try {
      for (var i = 0; i < l.length; i++) {
        var e = l[i], x = { code: e.code, famille: e.famille, titre: e.titre, etat: OK, detail: '', conseil: '', duree: 0 }, t = horloge(), pourquoi = '';
        if (progres) progres(i, l.length, e);
        await new Promise(function (ok) { setTimeout(ok, 0); });   // l'écran avance et l'arrêt reste possible
        if (ctx.arret && ctx.arret()) pourquoi = 'arrêté';
        else if (e.besoin && etats[e.besoin] && etats[e.besoin] !== OK && etats[e.besoin] !== ATTENTION) pourquoi = 'dépend de ' + e.besoin;
        else try { pourquoi = e.si ? e.si(ctx) || '' : ''; } catch (err) { pourquoi = 'condition illisible : ' + err.message; }
        if (pourquoi) { x.etat = NON; x.detail = pourquoi; }
        else {
          try {
            var v = await delai(Promise.resolve().then(function () { return e.fn(ctx); }), e.delai);
            if (v && typeof v === 'object') Object.assign(x, v); else x.detail = v === undefined ? '' : String(v);
          } catch (err) {
            x.etat = ECHEC; x.conseil = e.conseil || '';
            var pl = err && err.stack ? String(err.stack).split('\n').filter(function (y) { return /\.js[:?]/.test(y); }).slice(0, 4).map(function (y) { return y.trim(); }).join('\n    ') : '';
            x.detail = (err && err.name && err.name !== 'Error' ? err.name + ' : ' : '') + masquerErreur((err && err.message) || err, ctx.noms) + (pl ? '\n    ' + masquer(pl, ctx.noms) : '');
          }
          x.duree = horloge() - t;
        }
        x.detail = masquer(x.detail, ctx.noms); etats[e.code] = x.etat; res.push(x);
      }
    } finally {
      if (Se) Se.stockage = garde;
      var restes = 0;
      for (var q = 0; q < ctx.zones.length; q++) try { await ctx.zones[q].parent.removeEntry(ctx.zones[q].nom, { recursive: true }); } catch (err) { restes++; }
      if (restes) res.push({ code: 'Z01', famille: 'K', titre: 'Dossiers d’essai effacés', etat: ATTENTION, detail: restes + ' dossier(s) encore en place', conseil: 'Ils seront retirés au prochain essai, une heure plus tard.', duree: 0 });
    }
    if (progres) progres(l.length, l.length, null);
    return res;
  }
  function bilan(res) { var b = { ok: 0, attention: 0, echec: 0, info: 0, non: 0 }; res.forEach(function (x) { b[x.etat]++; }); return b; }
  /** Rapport en texte simple : bilan, ce qui ne va pas, puis tout le détail. */
  function rapport(res, o) {
    o = o || {}; var b = bilan(res), le = new Date(o.le || Date.now());
    function ligne(x) { return '[' + LIB[x.etat] + '] ' + x.code + ' ' + x.titre + (x.detail ? ' | ' + x.detail : '') + (x.conseil && x.etat !== OK ? ' | ' + x.conseil : '') + (x.duree >= 1 ? ' (' + ms(x.duree) + ')' : ''); }
    var ko = res.filter(function (x) { return x.etat === ECHEC; }).concat(res.filter(function (x) { return x.etat === ATTENTION; }));
    return ['Tessera Santé : rapport d’essais', 'Version ' + SIC.VERSION + ', ' + le.toLocaleString('fr-FR'), b.ok + ' réussi(s), ' + b.attention + ' à surveiller, ' + b.echec + ' échec(s), ' + b.non + ' non essayé(s)',
      'Sans nom de patient, d’agent ni de serveur. Relisez avant d’envoyer.', '', ko.length ? 'À REGARDER D’ABORD' : 'AUCUN ÉCHEC'].concat(ko.map(ligne), ['', 'DÉTAIL'],
      FAMILLES.reduce(function (l, fa) { var x = res.filter(function (y) { return y.famille === fa.code; }); return x.length ? l.concat(['', fa.code + '. ' + fa.libelle], x.map(ligne)) : l; }, [])).join('\r\n').replace(/\r?\n/g, '\r\n') + '\r\n';
  }

  SIC.essais = { FAMILLES: FAMILLES, LIB: LIB, ajouter: ajouter, resultat: r, liste: function () { return choisis(); }, lancer: lancer, bilan: bilan, rapport: rapport, masquer: masquer, masquerErreur: masquerErreur, nomsConnus: nomsConnus };
})(typeof self !== 'undefined' ? self : this);
