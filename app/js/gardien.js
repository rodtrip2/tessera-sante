// SPDX-License-Identifier: EUPL-1.2
/*
 * Gardien des postes (0.151.0), programme facultatif de kit/outils/gardien.ps1 : réglages communs à tous les postes.
 * L'administrateur les prépare dans Tessera, qui écrit un seul fichier, `reglages-gardien.json`, dans le dossier
 * « gardien » du réseau (à côté de « app »), en lecture seule pour les agents. Le gardien contrôle les mêmes bornes à la
 * lecture. Le fichier ne contient ni mot de passe, ni clé secrète, ni donnée d'un patient ou d'un agent (clé publique
 * seulement, pour chiffrer la copie de la sauvegarde du DPI : 0.154.0).
 */
(function (racine) {
  'use strict';
  var SIC = racine.SIC = racine.SIC || {};
  var FICHIER = 'reglages-gardien.json', DOSSIER = 'gardien';
  var DEFAUT = { actif: false, frequences: { locale: 30, secours: 15, integrite: 60 }, secours: { chemin: '', seuil: 20 }, echanges: { relais: '', navette: false, delai: 2, frequence: 2, cles: [] }, usb: { delai: 72, frequence: 240, chiffree: false, cles: [] }, dpi: { frequence: 60, garde: 7, delai: 36, sources: [] } };
  var FONCTION_USB = 'copie-cle-usb';   // onglet « Validations » : livrée désactivée
  var ECHANGE = [[1, 'minute'], [2, '2 minutes'], [5, '5 minutes'], [10, '10 minutes'], [30, '30 minutes'], [60, '60 minutes']], FREQUENCES = [[5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, 'heure'], [120, '2 heures'], [240, '4 heures'], [480, '8 heures'], [1440, '24 heures']];

  function entier(v, defaut, min, max) { return Number.isInteger(v) && v >= min && v <= max ? v : defaut; }
  /** Dossier complet : \\serveur\partage… ou D:\dossier… (jamais la racine d'un disque, ni « .. »). */
  function cheminValide(c) { return /^(\\\\[^\\/:*?"<>|]+\\|[A-Za-z]:\\)[^/:*?"<>|]+$/.test(c) && !/(^|\\)\.\.?(\\|$)/.test(c); }
  function net(c) { return String(c || '').trim().replace(/\\+$/, ''); }
  /** Numéros des clés autorisées (affichés par le gardien) : huit caractères, avec ou sans tiret. */
  function numeros(l) { var r = []; (Array.isArray(l) ? l : []).forEach(function (x) { var n = String(x).replace(/[\s-]/g, '').toUpperCase(); if (/^[0-9A-F]{8}$/.test(n) && r.indexOf(n) < 0) r.push(n); }); return r; }
  /** Postes qui reçoivent une sauvegarde du DPI : [{ poste, service, dossier }], valeurs inattendues écartées. */
  function sources(l) { return (Array.isArray(l) ? l : []).filter(function (x) { return x && /^[A-Z0-9_-]{1,60}$/.test(x.poste) && typeof x.service === 'string' && x.service && cheminValide(net(x.dossier)); }).slice(0, 50).map(function (x) { return { poste: x.poste, service: x.service, dossier: net(x.dossier) }; }); }
  function cleDpi(c) { return c && Number.isInteger(c.g) && c.g > 0 && /^[A-Za-z0-9+\/]{87}=$/.test(c.publique) ? { g: c.g, publique: c.publique } : null; }
  function options(config) {
    var g = (config || {}).gardien || {}, f = g.frequences || {}, s = g.secours || {}, e = g.echanges || {}, u = g.usb || {}, d = g.dpi || {}, c = net(s.chemin), l = net(e.relais);
    return {
      actif: g.actif === true,
      frequences: { locale: entier(f.locale, DEFAUT.frequences.locale, 5, 1440), secours: entier(f.secours, DEFAUT.frequences.secours, 5, 1440), integrite: entier(f.integrite, DEFAUT.frequences.integrite, 5, 1440) },
      secours: { chemin: cheminValide(c) ? c : '', seuil: entier(s.seuil, DEFAUT.secours.seuil, 1, 1000) },
      echanges: { relais: cheminValide(l) ? l : '', navette: e.navette === true, delai: entier(e.delai, DEFAUT.echanges.delai, 0, 60), frequence: entier(e.frequence, DEFAUT.echanges.frequence, 1, 60), cles: numeros(e.cles) },
      usb: { delai: entier(u.delai, DEFAUT.usb.delai, 1, 720), frequence: entier(u.frequence, DEFAUT.usb.frequence, 30, 1440), chiffree: u.chiffree === true, cles: numeros(u.cles) },
      usbDepose: g.usbDepose === true,
      dpi: { frequence: entier(d.frequence, DEFAUT.dpi.frequence, 15, 1440), garde: entier(d.garde, DEFAUT.dpi.garde, 1, 30), delai: entier(d.delai, DEFAUT.dpi.delai, 0, 720), sources: sources(d.sources) },
      dpiDepose: cleDpi(g.dpiDepose),
      enregistreLe: typeof g.enregistreLe === 'string' ? g.enregistreLe : ''
    };
  }
  /** Premier défaut d'une saisie, ou ''. */
  function defaut(g) {
    var c = net(g.secours.chemin), e = g.echanges || {}, u = g.usb || {}, l = net(e.relais);
    if (c && !cheminValide(c)) return 'Dossier de secours : écrivez le chemin complet, par exemple \\\\serveur\\partage\\Tessera-secours.';
    if (!Number.isInteger(g.secours.seuil) || g.secours.seuil < 1 || g.secours.seuil > 1000) return 'Copie suspendue : de 1 à 1000 saisies changées.';
    if (l && !cheminValide(l)) return 'Dossier relais : écrivez le chemin complet, par exemple \\\\poste-1\\relais-tessera.';
    if (l && l.toLowerCase() === c.toLowerCase()) return 'Le dossier relais doit être différent du dossier de secours.';
    if (e.delai !== undefined && !(Number.isInteger(e.delai) && e.delai >= 0 && e.delai <= 60)) return 'Délai sans réseau : de 0 à 60 minutes.';
    if (e.cles && numeros(e.cles).length !== e.cles.length) return 'Clés autorisées : un numéro de huit caractères par ligne, sans doublon, tel que le gardien l’affiche.';
    if (u.delai !== undefined && !(Number.isInteger(u.delai) && u.delai >= 1 && u.delai <= 720)) return 'Alerte sans clé à jour : de 1 à 720 heures.';
    if (u.cles && numeros(u.cles).length !== u.cles.length) return 'Clés de reconstitution autorisées : un numéro de huit caractères par ligne, sans doublon, tel que le gardien l’affiche.';
    if (u.cles && e.cles && numeros(u.cles).some(function (n) { return numeros(e.cles).indexOf(n) >= 0; })) return 'Une même clé ne peut pas être à la fois clé navette et clé de reconstitution.';
    var d = g.dpi || {}, vus = {};
    if (d.garde !== undefined && !(Number.isInteger(d.garde) && d.garde >= 1 && d.garde <= 30)) return 'Sauvegarde du DPI : anciennes copies gardées de 1 à 30 jours.';
    if (d.delai !== undefined && !(Number.isInteger(d.delai) && d.delai >= 0 && d.delai <= 720)) return 'Sauvegarde du DPI : alerte de 0 à 720 heures.';
    for (var i = 0; i < (d.sources || []).length; i++) {
      var x = d.sources[i], k = x.poste + '|' + net(x.dossier).toLowerCase();
      if (!/^[A-Z0-9_-]{1,60}$/.test(x.poste)) return 'Sauvegarde du DPI : écrivez le nom Windows du poste, affiché dans la page « Sauvegarde du DPI » de son gardien.';
      if (!x.service) return 'Sauvegarde du DPI : choisissez le service.';
      if (!cheminValide(net(x.dossier))) return 'Sauvegarde du DPI : écrivez le chemin complet du dossier, par exemple C:\\SauvegardeDPI.';
      if (vus[k]) return 'Sauvegarde du DPI : ce poste et ce dossier figurent deux fois.';
      vus[k] = 1;
    }
    return '';
  }
  function dpiActive(config) { return SIC.validations.actif(config, SIC.sauvegardeDpi.FONCTION); }
  /** Copie complète sur clé USB activée par l'établissement (Validations) ? */
  function usbActive(config) { return SIC.validations.actif(config, FONCTION_USB); }
  /** Contenu du fichier lu par les postes. */
  function fichier(config) {
    var o = options(config), D = SIC.sauvegardeDpi, a = dpiActive(config) && !!o.dpiDepose;
    // Désactivée : ni postes, ni clé
    var dpi = { actif: a, frequence: o.dpi.frequence, garde: o.dpi.garde, delai: o.dpi.delai, cle: a ? o.dpiDepose : null, sources: a ? o.dpi.sources.map(function (x) { return { poste: x.poste, service: x.service, dossier: x.dossier, rangement: D.rangement(x.service) }; }) : [] };
    return JSON.stringify({ format: 'tessera-gardien', v: 1, enregistreLe: o.enregistreLe, actif: o.actif, frequences: o.frequences, secours: o.secours, echanges: o.echanges, usb: Object.assign({ actif: usbActive(config) }, o.usb), dpi: dpi, exports: SIC.model.optionsExports(config).dossier }, null, 1);
  }
  function libFrequence(n) { var x = FREQUENCES.filter(function (f) { return f[0] === n; })[0]; return 'toutes les ' + (x ? x[1].replace(/^heure$/, 'heures') : n + ' minutes'); }
  function resume(v) {
    var o = options({ gardien: v });
    return (o.actif ? 'activé' : 'désactivé') + ' ; copie locale ' + libFrequence(o.frequences.locale) + ' ; copie de secours ' + (o.secours.chemin ? libFrequence(o.frequences.secours) + ' vers ' + o.secours.chemin + ', suspendue au-delà de ' + o.secours.seuil + ' saisies changées' : 'non réglée') + ' ; intégrité ' + libFrequence(o.frequences.integrite) + ' ; sans réseau : ' + ([o.echanges.relais ? 'dossier relais ' + o.echanges.relais : '', o.echanges.navette ? 'clé navette' + (o.echanges.cles.length ? ' (' + o.echanges.cles.length + ' autorisée(s))' : '') : ''].filter(Boolean).join(', ') || 'aucun échange') + ' ; clé USB : ' + (o.usbDepose ? 'alerte après ' + o.usb.delai + ' h sans clé à jour' + (o.usb.chiffree ? ', BitLocker exigé' : '') : 'non activée') + ' ; sauvegarde du DPI : ' + (o.dpiDepose ? (o.dpi.sources.map(function (x) { return x.poste + ' (' + x.service + ')'; }).join(', ') || 'aucun poste') + ', copies gardées ' + o.dpi.garde + ' jours' : 'non activée');
  }

  SIC.gardien = { FONCTION_USB: FONCTION_USB, usbActive: usbActive, dpiActive: dpiActive, FICHIER: FICHIER, DOSSIER: DOSSIER, ECHANGE: ECHANGE, FREQUENCES: FREQUENCES, options: options, defaut: defaut, cheminValide: cheminValide, fichier: fichier, libFrequence: libFrequence, resume: resume };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIC.gardien;
})(typeof self !== 'undefined' ? self : globalThis);
