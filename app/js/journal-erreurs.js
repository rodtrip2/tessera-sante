// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — erreurs relevées depuis l'ouverture de la page (0.156.0, demande du porteur du 24 décembre 2026 : essais de
 * Tessera dans son ensemble, options pour les développeurs).
 *
 * Chargé en premier, pour ne rien manquer. Les erreurs restent dans la mémoire de l'onglet : jamais écrites sur le
 * partage ni sur le poste, jamais transmises. Les textes sont masqués quand le rapport est préparé (essais.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {}, MAX = 60, liste = [], total = 0, suspendu = 0;

  function noter(nature, message, lieu) {
    if (suspendu) return;
    total++;
    message = String(message || '').slice(0, 400); lieu = String(lieu || '').slice(0, 600);
    var d = liste[liste.length - 1];
    if (d && d.nature === nature && d.message === message && d.lieu === lieu) { d.fois++; d.le = Date.now(); return; }
    liste.push({ nature: nature, message: message, lieu: lieu, le: Date.now(), fois: 1 });
    if (liste.length > MAX) liste.shift();
  }
  function pile(e) { return e && e.stack ? String(e.stack).split('\n').slice(0, 6).join('\n') : ''; }

  if (root.addEventListener && root.document) {
    root.addEventListener('error', function (ev) {
      var c = ev.target;
      if (c && c !== root && (c.src || c.href)) return noter('fichier', 'Fichier non chargé', c.src || c.href);
      noter('erreur', (ev.error && ev.error.name ? ev.error.name + ' : ' : '') + ((ev.error && ev.error.message) || ev.message), pile(ev.error) || (ev.filename ? ev.filename + ':' + ev.lineno + ':' + ev.colno : ''));
    }, true);
    root.addEventListener('unhandledrejection', function (ev) {
      var r = ev.reason;
      if (r && r.name === 'AbortError') return;   // fenêtre de choix fermée par l'agent
      noter('promesse', (r && r.name ? r.name + ' : ' : '') + ((r && r.message) || r), pile(r));
    });
    root.document.addEventListener('securitypolicyviolation', function (ev) {
      noter('securite', 'Refusé par la politique de sécurité : ' + ev.effectiveDirective, ev.sourceFile ? ev.sourceFile + ':' + ev.lineNumber : '');
    });
  }

  SIC.journalErreurs = {
    noter: noter,
    /** Copie des erreurs gardées, les plus anciennes d'abord : [{ nature, message, lieu, le, fois }]. */
    liste: function () { return liste.map(function (x) { return Object.assign({}, x); }); },
    total: function () { return total; },
    vider: function () { liste = []; total = 0; },
    /** Erreurs provoquées exprès par un essai (refus attendu) : non notées pendant `fn`, ni dans la seconde qui suit. */
    sansNoter: async function (fn) {
      suspendu++;
      try { return await fn(); } finally { setTimeout(function () { suspendu--; }, 300); }
    }
  };
})(typeof self !== 'undefined' ? self : this);
