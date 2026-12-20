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
 * 0.120.0 — fiche de déclaration (module.json) : identifiant unique, permissions et dépendances, lue sans exécuter le code
 * et approuvée avec les fichiers ; l'administrateur accorde ou refuse chaque permission (permissions.js) ; au chargement,
 * le contrat (format 3) doit annoncer exactement ce que dit la fiche approuvée.
 * 0.120.0 — un dossier par version (« modules-etablissement\<id>\<version>\ ») : une version déposée n'écrase pas la
 * précédente ; Tessera charge la version approuvée, qui reste en service jusqu'à l'approbation de la suivante ; le
 * dossier d'une ancienne version peut être gardé pour y revenir (en la réapprouvant), ou supprimé.
 * 0.121.0 — cadre isolé (cadres-isoles.js, ui-cadres-isoles.js), par défaut pour tout module de l'établissement : le
 * code approuvé est gardé avec l'approbation (`code`) et remis au cadre ; aucun fichier n'est déposé ni lu sur le
 * serveur. Sans isolement (`isole: false`, choix de l'administrateur), le module est chargé dans la page depuis le
 * dossier de sa version, comme en 0.120.0.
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
  var MAX_CODE = 1024 * 1024;   // 1 Mo par fichier gardé avec l'approbation (module isolé)
  // Identifiants réservés : modules livrés et onglets du socle
  var RESERVES = ['admin', 'aujourdhui', 'journal', 'installes', 'module', 'modules', 'socle', 'formation'];

  function PM() { return (root.SIC && root.SIC.permissions) || (typeof require === 'function' ? require('./permissions.js') : null); }
  /** Copie de la fiche gardée avec l'approbation (seulement les éléments connus), ou null si elle n'est pas conforme. */
  function ficheNette(f, id) {
    var P = PM();
    if (!P || !f || P.verifierFiche(f, id).length) return null;
    var d = f.dependances;
    return { fiche: 1, identifiant: f.identifiant, id: f.id, libelle: texte(f.libelle, 80), version: f.version, auteur: texte(f.auteur, 120), licence: texte(f.licence, 40), depot: texte(f.depot, 300),
      permissions: f.permissions.map(function (p) { return { id: p.id, raison: texte(p.raison, 200), obligatoire: p.obligatoire }; }),
      dependances: { socle: d.socle, modules: d.modules.map(function (m) { return { id: m.id, version: m.version, obligatoire: m.obligatoire, raison: texte(m.raison, 200) }; }),
        donnees: d.donnees.map(function (b) { return { fourniture: b.fourniture, version: b.version, obligatoire: b.obligatoire, raison: texte(b.raison, 200) }; }),
        // Actions croisées (0.124.0) : formulaires d'autres modules proposés préremplis
        actions: (d.actions || []).map(function (a) { return { formulaire: a.formulaire, version: a.version, obligatoire: a.obligatoire, raison: texte(a.raison, 200) }; }) },
      fournit: (f.fournit || []).map(function (x) { return { nom: x.nom, version: x.version }; }),
      formulaires: (f.formulaires || []).map(function (x) { return { nom: x.nom, version: x.version }; }), signature: typeof f.signature === 'string' ? f.signature.slice(0, 2000) : null };
  }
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
      var fiche = ficheNette(m.fiche, id);
      if (!fiche) return;
      // La version approuvée est celle de la fiche : elle désigne le dossier chargé
      m = Object.assign({}, m, { version: fiche.version });
      var isole = m.isole !== false, code = null;
      if (isole) {
        code = (Array.isArray(m.code) ? m.code : []).filter(function (c) { return c && typeof c.texte === 'string' && c.texte.length <= MAX_CODE && fichiers.some(function (f) { return f.nom === c.nom; }); })
          .map(function (c) { return { nom: c.nom, texte: c.texte }; });
        if (code.length !== fichiers.length) return;
      }
      res[id] = { isole: isole, code: code, reactiveLe: texte(m.reactiveLe, 30), fiche: fiche, identifiant: fiche.identifiant, libelle: texte(m.libelle, 80) || id, version: texte(m.version, 20), auteur: texte(m.auteur, 120), licence: texte(m.licence, 40),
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
  /** Réactivation d'un module isolé suspendu après un incident (les incidents antérieurs ne comptent plus). */
  function reactiver(config, id, le) { var v = normaliser(config && config.modulesEtablissement); if (!v.modules[id]) throw new Error('Module non approuvé : ' + id + '.'); v.modules[id].reactiveLe = le || new Date().toISOString(); return normaliser(v); }
  /** Permissions et dépendances approuvées d'un module de l'établissement (sa fiche), ou null. */
  function fiche(config, id) { var m = approuves(config)[id]; return m ? m.fiche : null; }
  function retirer(config, id) { var v = normaliser(config && config.modulesEtablissement); delete v.modules[id]; return v; }
  /** Adresse d'un fichier approuvé, relative à la page : dossier de la version approuvée. */
  function adresse(id, version, nom) { return DOSSIER + '/' + id + '/' + version + '/' + nom; }

  /**
   * Analyse des fichiers choisis par l'administrateur, lus sans être exécutés : [{ nom, texte }]. Le fichier de logique
   * s'appelle « module-<id>.js », l'interface « ui-<id>.js », la fiche de déclaration « module.json » (0.120.0) ; les
   * autres fichiers sont refusés. Renvoie { id, fichiers (scripts, logique d'abord), fiche, erreurs: [{ fichier, ligne,
   * texte }], declaration: { libelle, version, auteur, licence } }.
   */
  function analyser(fichiers, charte) {
    var err = [], id = null;
    (fichiers || []).forEach(function (f) { var m = /^module-([a-z][a-z0-9-]{1,30})\.js$/.exec(f.nom); if (m) id = id || m[1]; });
    if (!id) return { id: null, fichiers: [], erreurs: [{ fichier: '', ligne: 0, texte: 'fichier de logique « module-<identifiant>.js » absent' }], declaration: {} };
    if (RESERVES.indexOf(id) >= 0) err.push({ fichier: 'module-' + id + '.js', ligne: 0, texte: 'identifiant réservé : ' + id });
    var json = (fichiers || []).filter(function (f) { return f.nom === 'module.json'; })[0], fiche = null;
    var scripts = (fichiers || []).filter(function (f) { return f.nom !== 'module.json'; });
    var ordre = scripts.filter(function (f) { return f.nom === 'module-' + id + '.js'; }).concat(scripts.filter(function (f) { return f.nom !== 'module-' + id + '.js'; }));
    if (!json) err.push({ fichier: 'module.json', ligne: 0, texte: 'fiche de déclaration « module.json » absente (identifiant, permissions, dépendances)' });
    else {
      var brut = null;
      try { brut = JSON.parse(String(json.texte || '')); } catch (e) { err.push({ fichier: 'module.json', ligne: 0, texte: 'fiche illisible (JSON) : ' + e.message }); }
      if (brut) {
        var ef = PM().verifierFiche(brut, id);
        ef.forEach(function (t) { err.push({ fichier: 'module.json', ligne: 0, texte: t }); });
        if (!ef.length) fiche = ficheNette(brut, id);
      }
    }
    ordre.forEach(function (f) {
      if (f.nom !== 'module-' + id + '.js' && f.nom !== 'ui-' + id + '.js') err.push({ fichier: f.nom, ligne: 0, texte: 'nom de fichier attendu : module-' + id + '.js ou ui-' + id + '.js' });
      if (charte) err = err.concat(charte.verifierSource(String(f.texte || ''), f.nom));
    });
    if (ordre.length > MAX_FICHIERS) err.push({ fichier: '', ligne: 0, texte: MAX_FICHIERS + ' fichiers au plus' });
    // Déclaration lue dans le texte, sans l'exécuter (affichée à l'administrateur ; contrôlée au chargement)
    var t0 = String((ordre[0] || {}).texte || '');
    var declaration = fiche ? { libelle: fiche.libelle, version: fiche.version, auteur: fiche.auteur, licence: fiche.licence } : { libelle: '', version: '', auteur: '', licence: '' };
    if (!/\bcontrat\s*:\s*3\b/.test(t0)) err.push({ fichier: ordre[0].nom, ligne: 0, texte: 'format de contrat 3 attendu (contrat: 3)' });
    return { id: id, fichiers: ordre, fiche: fiche, erreurs: err, declaration: declaration };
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
      if (a[id].isole) {
        try {
          if (!root.SIC.cadres) throw new Error('cadre isolé indisponible');
          await root.SIC.cadres.lancer(id, a[id]);
          resultats[id] = { etat: 'charge', texte: '', isole: true }; n++;
        } catch (e) {
          reg.liste().forEach(function (x) { if (avant.indexOf(x.id) < 0) reg.retirer(x.id); });
          resultats[id] = { etat: 'refuse', texte: e.message, sig: sig(a[id]) };
        }
        continue;
      }
      try {
        for (var i = 0; i < a[id].fichiers.length; i++) await chargerScript(adresse(id, a[id].version, a[id].fichiers[i].nom), a[id].fichiers[i].integrite);
        var autres = reg.liste().filter(function (x) { return avant.indexOf(x.id) < 0 && x.id !== id; });
        if (autres.length) throw new Error('le module déclare d’autres modules que lui-même (' + autres.map(function (x) { return x.id; }).join(', ') + ')');
        var m = reg.obtenir(id);
        if (!m) throw new Error('le fichier de logique ne déclare pas le module « ' + id + ' »');
        if (m.contrat !== 3) throw new Error('format de contrat 3 attendu');
        var ecarts = PM().comparer(a[id].fiche, m);
        if (ecarts.length) throw new Error('le module n’annonce pas ce que dit sa fiche approuvée (' + ecarts.join(', ') + ')');
        m.etablissement = true;
        resultats[id] = { etat: 'charge', texte: '' }; n++;
      } catch (e) {
        reg.liste().forEach(function (x) { if (avant.indexOf(x.id) < 0) reg.retirer(x.id); });
        resultats[id] = { etat: 'refuse', texte: e.message, sig: sig(a[id]) };
      }
    }
    return n;
  }
  function sig(m) { return m.fichiers.map(function (f) { return f.integrite; }).join('|') + '|' + (m.reactiveLe || ''); }
  function resultat(id) { return resultats[id] || null; }

  return { FONCTION: FONCTION, DOSSIER: DOSSIER, RESERVES: RESERVES, normaliser: normaliser, approuves: approuves, approuver: approuver, reactiver: reactiver, fiche: fiche, ficheNette: ficheNette, retirer: retirer,
    adresse: adresse, analyser: analyser, empreinte: empreinte, charger: charger, resultat: resultat };
});
