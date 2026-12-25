// SPDX-License-Identifier: EUPL-1.2
/*
 * Paramètres par groupes (0.131.0, décision du porteur du 20 décembre 2026, deuxième étape du report de la maquette) :
 * avec la barre par groupes, la fenêtre d'administration devient « Paramètres » : groupes à gauche, recherche, cartes des
 * rubriques, page de détail avec le chemin suivi. Ce fichier range les rubriques existantes dans les groupes ; il ne
 * change ni les réglages, ni qui peut les modifier. Les réglages d'un module suivent son groupe de la barre.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).parametres = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // section 'tessera' : réglages communs ; section 'modules' : réglages des modules, rangés comme la barre
  var GROUPES = [
    { code: 'accueil', libelle: 'Accueil', section: 'tessera' },
    { code: 'perso', libelle: 'Mes réglages', section: 'tessera' },
    { code: 'secours', libelle: 'Mode secours', section: 'tessera' },
    { code: 'etablissement', libelle: 'Établissement et services', section: 'tessera' },
    { code: 'agents', libelle: 'Agents et accès', section: 'tessera' },
    { code: 'securite', libelle: 'Sécurité', section: 'tessera' },
    { code: 'donnees', libelle: 'Données et conservation', section: 'tessera' },
    { code: 'affichage', libelle: 'Disposition et affichage', section: 'tessera' },
    { code: 'validations', libelle: 'Validations', section: 'tessera' },
    { code: 'pilote', libelle: 'Prêt pour le pilote', section: 'tessera' },
    { code: 'installes', libelle: 'Modules installés', section: 'tessera' },
    { code: 'apropos', libelle: 'À propos', section: 'tessera' },
    { code: 'developpeurs', libelle: 'Options pour les développeurs', section: 'tessera' }
  ];
  // Rubriques du socle (onglet, ou onglet|rubrique) et rubriques de modules qui relèvent d'un réglage commun
  var RANGEMENT = {
    'admin-accueil': 'accueil',
    'admin|services': 'etablissement',
    'admin|comptes': 'agents', 'admin|roles': 'agents', 'admin|connexions': 'agents', 'cadre-connexions': 'agents', groupes: 'agents', 'admin-equipe|equipe-intervenants': 'agents', 'admin-equipe|equipe-prets': 'agents', 'admin-patients|acces-clinique': 'agents',
    'admin|securite': 'securite',
    'admin|sauvegardes': 'donnees', 'admin-patients|conservation': 'donnees', 'admin-patients|consultations': 'donnees', journal: 'donnees',
    'admin|affichage': 'affichage', 'cadre-aujourdhui': 'affichage',
    'admin-secours': 'secours',
    validations: 'validations', usage: 'validations',
    'admin-installes': 'installes',
    'admin|apropos': 'apropos', 'admin|developpeurs': 'developpeurs', 'admin|pilote': 'pilote'
  };
  // Titre précisé quand la rubrique n'est plus sous le nom de son module (« Données cliniques » de Patients : qui y a accès)
  var TITRES = { 'admin-patients|acces-clinique': 'Accès aux données cliniques', 'admin-patients|patients-champs': 'Données ajoutées aux fiches' };
  function titre(onglet, sous, libelle) { return TITRES[onglet + '|' + sous] || libelle; }

  /** Groupe d'une page { onglet, sous, groupe } ; `placeModule(id)` : code du groupe de la barre où se trouve le module. */
  function groupeDe(p, placeModule) {
    if (p.groupe) return p.groupe;
    var fixe = RANGEMENT[p.onglet + '|' + (p.sous || '')] || RANGEMENT[p.onglet];
    if (fixe) return fixe;
    var m = /^(?:admin|cadre)-(.+)$/.exec(p.onglet);
    return m ? 'module:' + placeModule(m[1]) : 'etablissement';
  }
  /**
   * Groupes à montrer, dans l'ordre : ceux du socle, puis ceux des modules dans l'ordre de `places` ([{ code, libelle }],
   * groupes de la barre). Renvoie [{ code, libelle, section, pages }] ; un groupe sans page est absent.
   */
  function ranger(pages, places, placeModule) {
    var par = {};
    pages.forEach(function (p) { var g = groupeDe(p, placeModule); (par[g] = par[g] || []).push(p); });
    return GROUPES.concat(places.map(function (x) { return { code: 'module:' + x.code, libelle: x.libelle, section: 'modules' }; }))
      .filter(function (g) { return par[g.code]; }).map(function (g) { return { code: g.code, libelle: g.libelle, section: g.section, pages: par[g.code] }; });
  }
  /** Groupe et page de l'écran affiché (`onglet`, `sous`) : la rubrique demandée, sinon la première de l'onglet ; null sinon. */
  function trouver(groupes, onglet, sous) {
    var premier = null;
    for (var i = 0; i < groupes.length; i++) for (var j = 0; j < groupes[i].pages.length; j++) {
      var p = groupes[i].pages[j];
      if (p.action || p.onglet !== onglet) continue;
      if (!p.sous || p.sous === sous) return { groupe: groupes[i], page: p };
      if (!premier) premier = { groupe: groupes[i], page: p };
    }
    return premier;
  }
  /**
   * Recherche dans les titres des pages et de leurs panneaux ; `correspond(texte, recherche)` : filtre de tri.js.
   * Renvoie [{ groupe, page, panneau }] : `panneau`, le titre du panneau trouvé quand la page elle-même ne correspond pas.
   */
  function chercher(groupes, texte, correspond) {
    var res = [];
    groupes.forEach(function (g) {
      g.pages.forEach(function (p) {
        if (correspond(p.titre + ' ' + g.libelle, texte)) { res.push({ groupe: g, page: p, panneau: '' }); return; }
        (p.panneaux || []).forEach(function (t) { if (correspond(t + ' ' + p.titre, texte)) res.push({ groupe: g, page: p, panneau: t }); });
        if (p.description && !(p.panneaux || []).length && correspond(p.description, texte)) res.push({ groupe: g, page: p, panneau: '' });
      });
    });
    return res;
  }

  return { GROUPES: GROUPES, titre: titre, groupeDe: groupeDe, ranger: ranger, trouver: trouver, chercher: chercher };
});
