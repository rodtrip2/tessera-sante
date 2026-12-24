// SPDX-License-Identifier: EUPL-1.2
/*
 * Gardien des postes (0.151.0), programme facultatif de kit/outils/gardien.ps1 : réglages communs à tous les postes.
 * L'administrateur les prépare dans Tessera, qui écrit un seul fichier, `reglages-gardien.json`, dans le dossier
 * « gardien » du réseau (à côté de « app »), en lecture seule pour les agents. Le gardien contrôle les mêmes bornes à la
 * lecture. Le fichier ne contient ni mot de passe, ni clé, ni donnée d'un patient ou d'un agent.
 */
(function (racine) {
  'use strict';
  var SIC = racine.SIC = racine.SIC || {};
  var FICHIER = 'reglages-gardien.json', DOSSIER = 'gardien';
  var DEFAUT = { actif: false, frequences: { locale: 30, secours: 15, integrite: 60 }, secours: { chemin: '', seuil: 20 } };
  var FREQUENCES = [[5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, 'heure'], [120, '2 heures'], [240, '4 heures'], [480, '8 heures'], [1440, '24 heures']];

  function entier(v, defaut, min, max) { return Number.isInteger(v) && v >= min && v <= max ? v : defaut; }
  /** Dossier complet : \\serveur\partage… ou D:\dossier… (jamais la racine d'un disque, ni « .. »). */
  function cheminValide(c) { return /^(\\\\[^\\/:*?"<>|]+\\|[A-Za-z]:\\)[^/:*?"<>|]+$/.test(c) && !/(^|\\)\.\.?(\\|$)/.test(c); }
  function options(config) {
    var g = (config || {}).gardien || {}, f = g.frequences || {}, s = g.secours || {}, c = String(s.chemin || '').trim().replace(/\\+$/, '');
    return {
      actif: g.actif === true,
      frequences: { locale: entier(f.locale, DEFAUT.frequences.locale, 5, 1440), secours: entier(f.secours, DEFAUT.frequences.secours, 5, 1440), integrite: entier(f.integrite, DEFAUT.frequences.integrite, 5, 1440) },
      secours: { chemin: cheminValide(c) ? c : '', seuil: entier(s.seuil, DEFAUT.secours.seuil, 1, 1000) },
      enregistreLe: typeof g.enregistreLe === 'string' ? g.enregistreLe : ''
    };
  }
  /** Premier défaut d'une saisie, ou ''. */
  function defaut(g) {
    var c = String(g.secours.chemin || '').trim().replace(/\\+$/, '');
    if (c && !cheminValide(c)) return 'Dossier de secours : écrivez le chemin complet, par exemple \\\\serveur\\partage\\Tessera-secours.';
    if (!Number.isInteger(g.secours.seuil) || g.secours.seuil < 1 || g.secours.seuil > 1000) return 'Copie suspendue : de 1 à 1000 saisies changées.';
    return '';
  }
  /** Contenu du fichier lu par les postes. */
  function fichier(config) {
    var o = options(config);
    return JSON.stringify({ format: 'tessera-gardien', v: 1, enregistreLe: o.enregistreLe, actif: o.actif, frequences: o.frequences, secours: o.secours, exports: SIC.model.optionsExports(config).dossier }, null, 1);
  }
  function libFrequence(n) { var x = FREQUENCES.filter(function (f) { return f[0] === n; })[0]; return 'toutes les ' + (x ? x[1].replace(/^heure$/, 'heures') : n + ' minutes'); }
  function resume(v) {
    var o = options({ gardien: v });
    return (o.actif ? 'activé' : 'désactivé') + ' ; copie locale ' + libFrequence(o.frequences.locale) + ' ; copie de secours ' + (o.secours.chemin ? libFrequence(o.frequences.secours) + ' vers ' + o.secours.chemin + ', suspendue au-delà de ' + o.secours.seuil + ' saisies changées' : 'non réglée') + ' ; intégrité ' + libFrequence(o.frequences.integrite);
  }

  SIC.gardien = { FICHIER: FICHIER, DOSSIER: DOSSIER, FREQUENCES: FREQUENCES, options: options, defaut: defaut, cheminValide: cheminValide, fichier: fichier, libFrequence: libFrequence, resume: resume };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIC.gardien;
})(typeof self !== 'undefined' ? self : globalThis);
