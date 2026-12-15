// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — modules ajoutés par l'établissement (0.115.0, docs/modules.md § 1, choix du porteur du 15 décembre 2026).
 *
 * Un module écrit par un autre développeur peut être ajouté par l'établissement sans passer par le dépôt du projet :
 *   1. le service informatique pose ses fichiers dans le dossier « modules-etablissement\<id>\ » à côté du dossier
 *      « app » ; le script de mise à jour les recopie dans « app\etablissement\<id>\ » à chaque mise à jour ;
 *   2. l'administrateur approuve le module dans Administration → Modules installés : il choisit les fichiers sur son
 *      poste, Tessera les lit sans les exécuter, applique les règles de forme (charte-modules.js) et calcule leur
 *      empreinte SHA-256 ; l'approbation (fichiers et empreintes) est une saisie du journal du socle ;
 *   3. après la connexion, Tessera ne charge que les fichiers approuvés, et le navigateur vérifie lui-même leur
 *      empreinte (contrôle d'intégrité des scripts) : un fichier modifié sur le serveur n'est pas exécuté.
 * Fonction soumise à avis « modules-etablissement » (responsable de la sécurité informatique, service informatique),
 * livrée désactivée : tant qu'elle l'est, aucun module de l'établissement n'est chargé.
 * Limite (à présenter au responsable de la sécurité informatique) : un module chargé s'exécute dans la même page que le
 * socle ; l'approbation fixe le code exécuté, elle ne remplace pas sa relecture.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else (root.SIC = root.SIC || {}).modulesEtablissement = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  var FONCTION = 'modules-etablissement';
  var DOSSIER = 'etablissement';
  var MOTIF_ID = /^[a-z][a-z0-9-]{1,30}$/;
  var MOTIF_NOM = /^[a-z0-9][a-z0-9.-]{0,60}\.js$/;
  var MOTIF_INTEGRITE = /^sha256-[A-Za-z0-9+/]{43}=$/;
  var MAX_FICHIERS = 10;
  // Identifiants réservés : modules livrés et onglets du socle
  var RESERVES = ['admin', 'aujourdhui', 'journal', 'installes', 'module', 'modules', 'socle', 'formation'];

  function texte(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n || 120) : ''; }

  /** Réglage validé (`config.modulesEtablissement`) : { modules: { id: { libelle, version, auteur, licence, fichiers, le, par, reference } } }. */
  function normaliser(v) {
    var src = v && typeof v === 'object' && v.modules && typeof v.modules === 'object' ? v.modules : {}, res = {};
    Object.keys(src).forEach(function (id) {
      var m = src[id];
      if (!MOTIF_ID.test(id) || RESERVES.indexOf(id) >= 0 || !m || !Array.isArray(m.fichiers) || !m.fichiers.length || m.fichiers.length > MAX_FICHIERS) return;
      var noms = {}, fichiers = m.fichiers.filter(function (f) { return f && MOTIF_NOM.test(String(f.nom)) && MOTIF_INTEGRITE.test(String(f.integrite)) && !noms[f.nom] && (noms[f.nom] = 1); })
        .map(function (f) { return { nom: f.nom, integrite: f.integrite }; });
      if (fichiers.length !== m.fichiers.length) return;
      res[id] = { libelle: texte(m.libelle, 80) || id, version: texte(m.version, 20), auteur: texte(m.auteur, 120), licence: texte(m.licence, 40),
        fichiers: fichiers, le: texte(m.le, 30), par: texte(m.par, 120), reference: texte(m.reference, 300) };
    });
    return { modules: res };
  }
  function approuves(config) { return normaliser(config && config.modulesEtablissement).modules; }
  /** Nouvelle valeur du réglage avec le module approuvé (remplace une approbation précédente du même module). */
  function approuver(config, id, entree) {
    if (!MOTIF_ID.test(String(id)) || RESERVES.indexOf(id) >= 0) throw new Error('Identifiant de module invalide ou réservé : ' + id + '.');
    var v = normaliser(config && config.modulesEtablissement);
    v.modules[id] = entree;
    var n = normaliser(v);
    if (!n.modules[id]) throw new Error('Approbation incomplète : fichiers et empreintes attendus.');
    return n;
  }
  function retirer(config, id) { var v = normaliser(config && config.modulesEtablissement); delete v.modules[id]; return v; }
  /** Adresse d'un fichier approuvé, relative à la page. */
  function adresse(id, nom) { return DOSSIER + '/' + id + '/' + nom; }

  /**
   * Analyse des fichiers choisis par l'administrateur, lus sans être exécutés : [{ nom, texte }]. Le fichier de logique
   * s'appelle « module-<id>.js », l'interface « ui-<id>.js » ; les autres fichiers sont refusés. Renvoie
   * { id, fichiers (logique d'abord), erreurs: [{ fichier, ligne, texte }], declaration: { libelle, version, auteur, licence } }.
   */
  function analyser(fichiers, charte) {
    var err = [], id = null;
    (fichiers || []).forEach(function (f) { var m = /^module-([a-z][a-z0-9-]{1,30})\.js$/.exec(f.nom); if (m) id = id || m[1]; });
    if (!id) return { id: null, fichiers: [], erreurs: [{ fichier: '', ligne: 0, texte: 'fichier de logique « module-<identifiant>.js » absent' }], declaration: {} };
    if (RESERVES.indexOf(id) >= 0) err.push({ fichier: 'module-' + id + '.js', ligne: 0, texte: 'identifiant réservé : ' + id });
    var ordre = (fichiers || []).filter(function (f) { return f.nom === 'module-' + id + '.js'; }).concat((fichiers || []).filter(function (f) { return f.nom !== 'module-' + id + '.js'; }));
    ordre.forEach(function (f) {
      if (f.nom !== 'module-' + id + '.js' && f.nom !== 'ui-' + id + '.js') err.push({ fichier: f.nom, ligne: 0, texte: 'nom de fichier attendu : module-' + id + '.js ou ui-' + id + '.js' });
      if (charte) err = err.concat(charte.verifierSource(String(f.texte || ''), f.nom));
    });
    if (ordre.length > MAX_FICHIERS) err.push({ fichier: '', ligne: 0, texte: MAX_FICHIERS + ' fichiers au plus' });
    // Déclaration lue dans le texte, sans l'exécuter (affichée à l'administrateur ; contrôlée au chargement)
    var t0 = String((ordre[0] || {}).texte || ''), d0 = t0.search(new RegExp("\\bid\\s*:\\s*'" + id + "'")), t = d0 >= 0 ? t0.slice(d0) : t0, lire = function (cle) { var m = new RegExp('\\b' + cle + "\\s*:\\s*'([^']{1,120})'").exec(t); return m ? m[1] : ''; };
    var declaration = { libelle: lire('libelle'), version: lire('version'), auteur: lire('auteur'), licence: lire('licence') };
    if (!/\bcontrat\s*:\s*2\b/.test(t0)) err.push({ fichier: ordre[0].nom, ligne: 0, texte: 'format de contrat 2 attendu (contrat: 2)' });
    return { id: id, fichiers: ordre, erreurs: err, declaration: declaration };
  }
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return typeof btoa === 'function' ? btoa(s) : Buffer.from(u8).toString('base64'); }
  /** Empreinte au format du contrôle d'intégrité des scripts : « sha256-<base64> ». */
  async function empreinte(octets) {
    var c = (root.crypto && root.crypto.subtle) ? root.crypto : require('node:crypto').webcrypto;
    return 'sha256-' + b64(new Uint8Array(await c.subtle.digest('SHA-256', octets)));
  }

  // ------------------------------------------------------------ Chargement (navigateur)
  var resultats = {};   // id → { etat: 'charge' | 'refuse', texte }
  function chargerScript(url, integrite) {
    return new Promise(function (ok, ko) {
      var s = document.createElement('script');
      s.integrity = integrite; s.async = false;
      s.onload = function () { ok(); };
      s.onerror = function () { ko(new Error('fichier absent du serveur ou modifié depuis l’approbation (' + url + ')')); };
      s.src = root.SIC.confiance.script(url);
      document.head.appendChild(s);
    });
  }
  /**
   * Charge les modules approuvés, pas encore déclarés, si la fonction est activée. Renvoie le nombre de modules
   * nouvellement déclarés ; les refus sont gardés dans `resultats` (écran « Modules installés »).
   */
  async function charger(config) {
    var V = root.SIC.validations, reg = root.SIC.modules, n = 0;
    if (!V || !V.actif(config, FONCTION) || typeof document === 'undefined') return 0;
    var a = approuves(config);
    // Modules présents avant tout chargement : livrés avec Tessera, jamais retirés
    reg.liste().forEach(function (m) { if (!m.etablissement) m.livre = true; });
    for (var id in a) {
      if (reg.obtenir(id) || (resultats[id] && resultats[id].etat === 'refuse' && resultats[id].sig === sig(a[id]))) continue;
      var avant = reg.liste().map(function (m) { return m.id; });
      try {
        for (var i = 0; i < a[id].fichiers.length; i++) await chargerScript(adresse(id, a[id].fichiers[i].nom), a[id].fichiers[i].integrite);
        var autres = reg.liste().filter(function (x) { return avant.indexOf(x.id) < 0 && x.id !== id; });
        if (autres.length) throw new Error('le module déclare d’autres modules que lui-même (' + autres.map(function (x) { return x.id; }).join(', ') + ')');
        var m = reg.obtenir(id);
        if (!m) throw new Error('le fichier de logique ne déclare pas le module « ' + id + ' »');
        if (m.contrat !== 2) throw new Error('format de contrat 2 attendu');
        m.etablissement = true;
        resultats[id] = { etat: 'charge', texte: '' }; n++;
      } catch (e) {
        reg.liste().forEach(function (x) { if (avant.indexOf(x.id) < 0) reg.retirer(x.id); });
        resultats[id] = { etat: 'refuse', texte: e.message, sig: sig(a[id]) };
      }
    }
    return n;
  }
  function sig(m) { return m.fichiers.map(function (f) { return f.integrite; }).join('|'); }
  function resultat(id) { return resultats[id] || null; }

  return { FONCTION: FONCTION, DOSSIER: DOSSIER, RESERVES: RESERVES, normaliser: normaliser, approuves: approuves, approuver: approuver, retirer: retirer,
    adresse: adresse, analyser: analyser, empreinte: empreinte, charger: charger, resultat: resultat };
});
