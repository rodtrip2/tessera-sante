// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — règles de forme d'un module d'un autre développeur (0.115.0, docs/modules.md § 2), lues dans le texte des
 * fichiers sans les exécuter. Partagées par le contrôle automatique (scripts/verifier-module.mjs) et par l'écran
 * « Modules installés » de l'administration, qui les applique avant toute approbation d'un module de l'établissement.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).charteModules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Règles lues dans le texte du fichier (commentaires retirés, sauf l'en-tête de licence). */
  var INTERDITS = [
    [/\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b|\bdocument\.write\b/, 'HTML interprété (innerHTML, outerHTML, insertAdjacentHTML, document.write) : construire le DOM avec h()'],
    [/setAttribute\(\s*['"]style['"]|\bstyle\s*:\s*['"]|\.cssText\b/, 'attribut style (refusé par la règle de sécurité de la page) : classes CSS ou propriétés une à une'],
    [/(^|[^.\w])(alert|confirm|prompt)\s*\(/, 'alert, confirm ou prompt : SIC.ui.alerte, SIC.ui.confirmer, SIC.ui.demander'],
    [/\beval\s*\(|\bnew\s+Function\b|\bset(Timeout|Interval)\s*\(\s*['"`]/, 'code construit à partir d’un texte (eval, new Function)'],
    [/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|\bsendBeacon\b|\bimportScripts\b|\bimport\s*\(|\bRTCPeerConnection\b/, 'connexion sortante (aucune n’est permise : les données ne quittent pas le réseau de l’hôpital)'],
    [/https?:\/\//, 'adresse web dans le code (aucun script ni service extérieur)'],
    [/<script|createElement\(\s*['"](script|iframe|object|embed)['"]/, 'chargement de script ou de cadre'],
    [/\b(trousseau|coffre|privee8|cleDonnees|cleV1|enveloppes?)\b|SIC\.(crypto|Dossier|trousseau|comptes|attestation|signatures)\b/, 'accès aux clés, au coffre ou aux comptes (réservés au socle)'],
    [/\brequire\s*\(/, 'require : un module ne lit le socle que par SIC'],
    [/\blocalStorage\b|\bindexedDB\b|\bsessionStorage\b/, 'stockage du navigateur (préférences : celles de la session ; données : le journal du module)']
  ];
  function sansCommentaires(t) {
    // Retire les commentaires sans toucher aux chaînes (approximation suffisante pour des fichiers lisibles)
    var res = '', i = 0, chaine = null;
    while (i < t.length) {
      var c = t[i], n = t[i + 1];
      if (chaine) { res += c; if (c === '\\') { res += n || ''; i += 2; continue; } if (c === chaine) chaine = null; i++; continue; }
      if (c === '"' || c === "'" || c === '`') { chaine = c; res += c; i++; continue; }
      if (c === '/' && n === '/') { while (i < t.length && t[i] !== '\n') i++; continue; }
      if (c === '/' && n === '*') { i += 2; while (i < t.length && !(t[i] === '*' && t[i + 1] === '/')) { if (t[i] === '\n') res += '\n'; i++; } i += 2; continue; }
      res += c; i++;
    }
    return res;
  }
  /** Erreurs de forme d'un fichier : [{ fichier, ligne, texte }]. */
  function verifierSource(texte, fichier) {
    var err = [];
    if (!/^\/\/ SPDX-License-Identifier: \S+/.test(texte)) err.push({ fichier: fichier, ligne: 1, texte: 'en-tête de licence absent (« // SPDX-License-Identifier: EUPL-1.2 » en première ligne)' });
    var lignes = sansCommentaires(texte).split('\n');
    // Seule exception : l'adresse du dépôt du module, déclarée dans le contrat (`depot:`), jamais utilisée par le code
    lignes.forEach(function (l, i) { var x = /^\s*depot\s*:/.test(l) ? l.replace(/https?:\/\/[^'"]*/, '') : l; INTERDITS.forEach(function (r) { if (r[0].test(x)) err.push({ fichier: fichier, ligne: i + 1, texte: r[1] }); }); });
    return err;
  }

  return { INTERDITS: INTERDITS, sansCommentaires: sansCommentaires, verifierSource: verifierSource };
});
