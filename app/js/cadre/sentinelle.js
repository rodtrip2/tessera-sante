// SPDX-License-Identifier: EUPL-1.2
/*
 * Cadre isolé d'un module — surveillance (0.121.0). Premier script de la page du cadre (cadre-module.html), chargé
 * avant tout code du module : il garde sa propre référence vers Tessera et signale chaque tentative bloquée par le
 * navigateur (connexion, chargement extérieur, code construit à partir d'un texte…), chaque ouverture de fenêtre et
 * chaque erreur non rattrapée. Le module ne peut pas le faire taire : ses écouteurs sont posés avant lui, et la
 * référence vers Tessera est prise avant qu'il ne s'exécute.
 */
(function () {
  'use strict';
  var parent = window.parent, envoyer = parent.postMessage.bind(parent);
  var arme = false, compte = 0, MAX = 200;
  function signaler(incident) {
    if (++compte > MAX) return;   // un module qui boucle n'inonde pas Tessera
    try { envoyer({ type: 'incident', incident: incident }, '*'); } catch (e) { /* Tessera fermé */ }
  }
  // Tentative bloquée par la règle de sécurité du cadre (réseau, chargement extérieur, HTML interprété…)
  document.addEventListener('securitypolicyviolation', function (e) {
    signaler({ directive: e.effectiveDirective || e.violatedDirective, uri: e.blockedURI || '' });
  }, true);
  // Erreurs non rattrapées (stockage du poste, page de Tessera, fenêtres…) : seulement une fois le module lancé
  window.addEventListener('error', function (e) {
    if (arme) signaler({ nature: 'erreur', detail: (e.message || 'erreur') + (e.filename ? '' : '') });
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    if (arme) signaler({ nature: 'erreur', detail: 'promesse rejetée : ' + ((e.reason && e.reason.message) || String(e.reason || '')) });
  });
  // Ouverture d'une fenêtre ou d'un onglet : refusée par le cadre, signalée ici
  try {
    var ouvrir = function () { signaler({ nature: 'fenetre', detail: 'window.open' }); return null; };
    Object.defineProperty(window, 'open', { value: ouvrir, writable: false, configurable: false });
  } catch (e) { /* navigateur sans redéfinition possible : l'ouverture reste refusée par le cadre */ }
  // Réservé à l'hôte du cadre (cadre/hote.js), qui l'efface après usage
  self.SIC = self.SIC || {};
  self.SIC.sentinelle = { armer: function () { arme = true; }, envoyer: function (m) { envoyer(m, '*'); } };
})();
