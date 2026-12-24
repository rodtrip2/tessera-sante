// SPDX-License-Identifier: EUPL-1.2
/*
 * « Prêt pour le pilote » (0.157.0, accord du porteur du 24 décembre 2026) : ce qui doit être fait avant d'utiliser Tessera
 * avec de vrais patients, sur une page. Un point que Tessera sait vérifier est coché tout seul et ne se coche pas à la main ;
 * les autres (avis, essais, information des agents) sont notés par l'administrateur, avec la date, une référence et son nom,
 * ou marqués « sans objet » avec un motif. Rien n'est bloqué : la page informe. Logique seule ; affichage : ui-pilote.js.
 */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else (root.SIC = root.SIC || {}).pilote = fabrique();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var GROUPES = [
    { code: 'avis', libelle: 'Accords et avis' },
    { code: 'donnees', libelle: 'Données et copies' },
    { code: 'comptes', libelle: 'Comptes et accès' },
    { code: 'postes', libelle: 'Postes' },
    { code: 'panne', libelle: 'Panne du DPI ou du réseau' },
    { code: 'equipe', libelle: 'Équipe' }
  ];
  // `auto` : état calculé par Tessera (faits remis par l'écran) ; sinon noté à la main
  var POINTS = [
    { code: 'soins', groupe: 'avis', libelle: 'Accord de la direction des soins', aide: 'Fiche projet du kit.' },
    { code: 'dpo', groupe: 'avis', libelle: 'Avis du délégué à la protection des données (DPO)', aide: 'Au minimum informé avant toute donnée réelle de patient ou d’agent ; inscription au registre des traitements.' },
    { code: 'rssi', groupe: 'avis', libelle: 'Avis du responsable de la sécurité informatique (RSSI)', aide: 'Fiche technique du kit.' },
    { code: 'si', groupe: 'avis', libelle: 'Accord du service informatique', aide: 'Dossier réseau, droits Windows, scripts, sauvegarde du dossier par l’établissement.' },
    { code: 'fonctions', groupe: 'avis', libelle: 'Fonctions activées : avis enregistrés', auto: true },
    { code: 'integrite', groupe: 'donnees', libelle: 'Coffre et saisies sans anomalie', auto: true },
    { code: 'complete', groupe: 'donnees', libelle: 'Copie de sauvegarde complète de moins de 30 jours', auto: true },
    { code: 'secours', groupe: 'donnees', libelle: 'Copie de secours vérifiée en entier', auto: true },
    { code: 'scelle', groupe: 'donnees', libelle: 'Copie du coffre sous scellé, à jour', auto: true },
    { code: 'code', groupe: 'donnees', libelle: 'Code de secours imprimé et mis sous scellé, hors du service', aide: 'Tessera ne peut pas savoir où il est rangé : à vérifier sur place.' },
    { code: 'administrateurs', groupe: 'comptes', libelle: 'Au moins deux administrateurs', auto: true },
    { code: 'comptes', groupe: 'comptes', libelle: 'Comptes de l’équipe créés et activés', auto: true },
    { code: 'essais', groupe: 'postes', libelle: 'Essais faits sur chaque poste, sans échec', aide: 'Options pour les développeurs, et « tester-ce-poste.cmd » dans le dossier réseau.' },
    { code: 'deuxpostes', groupe: 'postes', libelle: 'Une saisie faite sur un poste apparaît sur un autre', aide: 'Avec des données fictives, dans les deux sens.' },
    { code: 'version', groupe: 'postes', libelle: 'Version choisie pour le pilote, mises à jour décidées à l’avance', aide: 'La version utilisée par l’équipe ne change pas sans que le responsable l’ait essayée.' },
    { code: 'exercice', groupe: 'panne', libelle: 'Exercice de panne réalisé, avec son bilan', auto: true },
    { code: 'coupure', groupe: 'panne', libelle: 'Tessera ouvert sur un poste réseau débranché', aide: 'Avec la copie de l’application et des données du poste.' },
    { code: 'information', groupe: 'equipe', libelle: 'Agents informés de l’utilisation de Tessera et de leurs données', aide: 'Obligation d’information ; représentants du personnel selon les fonctions activées.' },
    { code: 'formation', groupe: 'equipe', libelle: 'Équipe formée, guide pratique remis', aide: 'Mode formation et guide pratique du kit.' },
    { code: 'contact', groupe: 'equipe', libelle: 'Personne à appeler en cas de difficulté connue de tous' }
  ];
  var ETATS = { fait: 'Fait', sansobjet: 'Sans objet', afaire: 'À faire' };

  function texte(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''; }
  function jour(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T12:00:00Z')) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v ? v : ''; }
  /** Réglage `pilote` lu et validé : { code: { etat, date, note, nom } } ; codes inconnus écartés. */
  function notes(config) {
    var src = (config && config.pilote && config.pilote.points) || {}, r = {};
    POINTS.forEach(function (p) {
      var x = src && src[p.code];
      if (!x || typeof x !== 'object' || (x.etat !== 'fait' && x.etat !== 'sansobjet') || (p.auto && x.etat === 'fait')) return;
      r[p.code] = { etat: x.etat, date: jour(x.date), note: texte(x.note, 300), nom: texte(x.nom, 80) };
    });
    return r;
  }
  /** Réglage à enregistrer pour un point ; erreur en français si la saisie n'est pas permise. */
  function noter(config, code, x, aujourdhui) {
    var p = POINTS.filter(function (y) { return y.code === code; })[0], v = {}, n = notes(config);
    if (!p || !ETATS[x.etat]) throw new Error('Point inconnu.');
    if (p.auto && x.etat === 'fait') throw new Error('Ce point est vérifié par Tessera : il se coche tout seul.');
    if (x.etat === 'fait' && !jour(x.date)) throw new Error('Indiquez la date.');
    if (x.etat === 'fait' && x.date > aujourdhui) throw new Error('La date ne peut pas être à venir.');
    if (x.etat === 'sansobjet' && !texte(x.note, 300)) throw new Error('Indiquez pourquoi ce point est sans objet.');
    Object.keys(n).forEach(function (k) { v[k] = n[k]; });
    if (x.etat === 'afaire') delete v[code]; else v[code] = { etat: x.etat, date: x.etat === 'fait' ? x.date : aujourdhui, note: texte(x.note, 300), nom: texte(x.nom, 80) };
    return { points: v };
  }
  /**
   * Bilan de la page. `faits` : { code: { bon, texte } } pour les points calculés ; un fait absent reste « à faire », jamais
   * coché par défaut. Renvoie { groupes: [{ libelle, points: [{ code, libelle, auto, etat, detail, aide }] }], faits, total, pret }.
   */
  function evaluer(config, faits) {
    var n = notes(config), ok = 0, total = 0, groupes = GROUPES.map(function (g) {
      return { code: g.code, libelle: g.libelle, points: POINTS.filter(function (p) { return p.groupe === g.code; }).map(function (p) {
        var x = n[p.code], f = p.auto ? (faits && faits[p.code]) || null : null, etat = x ? x.etat : f && f.bon ? 'fait' : 'afaire';
        var d = x ? [x.etat === 'fait' ? 'le ' + x.date.split('-').reverse().join('/') : '', x.note, x.nom].filter(Boolean).join(', ') : f ? f.texte : p.auto ? 'non vérifiable avec votre compte' : '';
        if (etat !== 'sansobjet') { total++; if (etat === 'fait') ok++; }
        return { code: p.code, libelle: p.libelle, auto: !!p.auto, etat: etat, detail: d, aide: p.aide || '' };
      }) };
    });
    return { groupes: groupes, faits: ok, total: total, pret: total > 0 && ok === total };
  }
  return { GROUPES: GROUPES, POINTS: POINTS, ETATS: ETATS, notes: notes, noter: noter, evaluer: evaluer };
});
