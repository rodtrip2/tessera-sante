// SPDX-License-Identifier: EUPL-1.2
/*
 * Trusted Types (constat S5 / J8 de l'audit, 0.104.0). La règle de sécurité de la page exige des valeurs « de confiance »
 * aux points sensibles du navigateur : adresse d'un script ou du script de mise en cache, HTML analysé. Une seule règle,
 * « tessera », définie ici avant tout autre script :
 * - adresses de scripts : seulement ceux de l'application (sw.js, relecture de js/version.js) et les fichiers des
 *   modules de l'établissement (etablissement/<id>/<version>/<fichier>.js, un dossier par version depuis 0.120.0, chargés avec leur empreinte approuvée, 0.115.0) ;
 * - HTML : seulement pour l'analyse du contenu collé dans un document (DOMParser), qui n'est jamais inséré tel quel ni
 *   exécuté : on n'en reprend que le texte et la mise en forme.
 * Ailleurs, l'interface construit le DOM élément par élément (aide h()), sans jamais interpréter de HTML.
 * Navigateur sans Trusted Types : mêmes contrôles d'adresse, valeurs passées telles quelles.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  // 0.115.0 : fichiers des modules de l'établissement approuvés par l'administrateur (modules-etablissement.js)
  var SCRIPTS = /^(sw\.js|js\/version\.js(\?verification=\d+)?|etablissement\/[a-z][a-z0-9-]{1,30}\/\d{1,4}\.\d{1,4}\.\d{1,4}\/[a-z0-9][a-z0-9.-]{0,60}\.js)$/;
  // 0.117.0 : fichiers de l'outil chargés après le premier écran, seulement ceux de la liste de chargement.js
  function deLaSuite(u) { var c = root.SIC && root.SIC.chargement; return !!(c && ((c.SUITE && c.SUITE.indexOf(String(u)) >= 0) || (c.A_LA_DEMANDE && c.A_LA_DEMANDE.indexOf(String(u)) >= 0))); }
  function adresse(u) { if (!SCRIPTS.test(String(u)) && !deLaSuite(u)) throw new TypeError('Adresse de script refusée : ' + u); return String(u); }
  var regle = null;
  try {
    if (root.trustedTypes && root.trustedTypes.createPolicy) {
      regle = root.trustedTypes.createPolicy('tessera', { createScriptURL: adresse, createHTML: function (html) { return String(html); } });
    }
  } catch (e) { regle = null; /* règle déjà créée ou refusée : les contrôles d'adresse restent faits ci-dessous */ }
  SIC.confiance = {
    /** Adresse d'un script de l'application (balise script, enregistrement du script de mise en cache). */
    script: function (u) { return regle ? regle.createScriptURL(u) : adresse(u); },
    /** HTML à analyser hors de la page (DOMParser), jamais inséré ni exécuté. */
    htmlAnalyse: function (html) { return regle ? regle.createHTML(html) : String(html); },
    SCRIPTS: SCRIPTS
  };
})(typeof self !== 'undefined' ? self : this);
