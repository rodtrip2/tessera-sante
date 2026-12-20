// SPDX-License-Identifier: EUPL-1.2
/*
 * Module d'exemple « Commandes de pharmacie » (fictif) — logique et contrat. Interface : ui-pharmacie.js.
 *
 * Exemple pour les développeurs de modules (docs/modules.md) : il n'est pas chargé par Tessera. Il montre un module au
 * format 3 du contrat : identité (identifiant unique), auteur et licence, permissions demandées avec leur raison,
 * dépendances (socle, modules, données lues), fiche de déclaration (module.json), droits, saisies préfixées, réglages,
 * onglets, fourniture lue par d'autres modules, donnée lue facultative, fonction soumise à avis livrée désactivée,
 * durée de conservation, jeu de démonstration. Commandes de produits par service, sans donnée de patient (sauf fonction soumise à avis).
 *
 * Le module ne lit le socle que par `SIC` (aucun `require`) : sous Node, le contrôle des modules
 * (scripts/verifier-module.mjs) prépare `SIC` avant de le charger.
 */
(function (root, factory) {
  var SIC = root.SIC;
  var api = factory(SIC.noyauJournal, SIC.droits, SIC.model, SIC.modules, SIC.validations);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else SIC.pharmacie = api;
})(typeof self !== 'undefined' ? self : globalThis, function (N, Droits, M, registre, V) {
  'use strict';

  // Types de saisie : tous préfixés par l'identifiant du module (règle du format 2)
  var TYPES = ['PHARMACIE_COMMANDE', 'PHARMACIE_LIVRAISON', 'PHARMACIE_ANNULATION'];
  var URGENCES = { normale: 'Normale', urgente: 'Urgente' };
  var NOMINATIVE = 'pharmacie-nominative';
  var MAX_PRODUIT = 120;

  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 120); }

  // ------------------------------------------------------------ Réglages (valeur par défaut, validés à la lecture)
  var DEFAUT = { pharmacieDelaiJours: 2 };
  function options(config) {
    var n = Math.round(+((config || {}).pharmacieDelaiJours));
    return { delaiJours: n >= 1 && n <= 30 ? n : DEFAUT.pharmacieDelaiJours };
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function appliquer(st, e) {
    var d = e.data || {}, c;
    switch (e.type) {
      case 'PHARMACIE_COMMANDE':
        if (!d.id || st.commandes[d.id]) break;
        st.commandes[d.id] = { id: d.id, service: d.service, produit: texte(d.produit, MAX_PRODUIT), quantite: Math.max(1, Math.round(+d.quantite || 1)),
          urgence: URGENCES[d.urgence] ? d.urgence : 'normale', patient: d.patient || '', le: e.at, par: e.by, etat: 'attente' };
        break;
      case 'PHARMACIE_LIVRAISON':
        c = st.commandes[d.commande];
        if (c && c.etat === 'attente') { c.etat = 'livree'; c.livreeLe = e.at; }
        break;
      case 'PHARMACIE_ANNULATION':
        c = st.commandes[d.commande];
        if (c && c.etat === 'attente') c.etat = 'annulee';
        break;
    }
  }
  function reduire(evts) { return N.reduire(evts, { cle: 'pharmacie', etat: function () { return { commandes: {} }; }, appliquer: appliquer }); }

  // ------------------------------------------------------------ Lecture
  /** Commandes d'un ou plusieurs services, les plus récentes d'abord. */
  function commandes(st, services, etat) {
    return Object.keys((st && st.commandes) || {}).map(function (k) { return st.commandes[k]; })
      .filter(function (c) { return services.indexOf(c.service) >= 0 && (!etat || c.etat === etat); })
      .sort(function (a, b) { return String(b.le).localeCompare(String(a.le)); });
  }
  /** Commandes en attente depuis plus que le délai réglé. */
  function enRetard(st, services, config, maintenant) {
    var limite = (maintenant || Date.now()) - options(config).delaiJours * 864e5;
    return commandes(st, services, 'attente').filter(function (c) { return Date.parse(c.le) < limite; });
  }

  // ------------------------------------------------------------ Contrôles (appelés par le socle avant d'écrire)
  function controler(type, d, ctx) {
    var st = (ctx && ctx.etat) || { commandes: {} }, config = (ctx && ctx.config) || {};
    if (type === 'PHARMACIE_COMMANDE') {
      if (!d.id || st.commandes[d.id]) throw new Error('Commande sans identifiant ou déjà enregistrée.');
      if (!d.service) throw new Error('Indiquez le service.');
      if (!texte(d.produit, MAX_PRODUIT)) throw new Error('Indiquez le produit.');
      if (!(+d.quantite >= 1)) throw new Error('Indiquez une quantité.');
      // Fonction soumise à avis : une commande au nom d'un patient n'est acceptée que si l'établissement l'a activée
      if (d.patient && !(V && V.actif(config, NOMINATIVE))) throw new Error('Les commandes au nom d’un patient ne sont pas activées dans l’établissement.');
      return;
    }
    var c = st.commandes[d.commande];
    if (!c) throw new Error('Commande introuvable.');
    if (c.etat !== 'attente') throw new Error('Cette commande est déjà livrée ou annulée.');
  }

  // ------------------------------------------------------------ Droits
  var ACCES = [
    { code: 'pharmacie.commander', libelle: 'Passer et annuler une commande de pharmacie', types: ['PHARMACIE_COMMANDE', 'PHARMACIE_ANNULATION'] },
    { code: 'pharmacie.livrer', libelle: 'Enregistrer la livraison d’une commande', types: ['PHARMACIE_LIVRAISON'] }
  ];
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: TYPES.slice(), rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: ['PHARMACIE_COMMANDE', 'PHARMACIE_ANNULATION', 'PHARMACIE_LIVRAISON'], CADRE: TYPES.slice(), SECRETAIRE: ['PHARMACIE_LIVRAISON'] },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: 'pharmacie', rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.pharmacie : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) {
    var d = e.data || {}, c = st && st.commandes && st.commandes[d.commande];
    var sv = d.service || (c && c.service);
    return sv ? [sv] : [];
  }

  // ------------------------------------------------------------ Jeu de démonstration (données fictives)
  function jeuFictif(config) {
    var sv = (((config && config.services) || [])[0] || {}).code || 'U1', t = Date.now(), H = 3600e3;
    function at(h) { return new Date(t + h * H).toISOString(); }
    return [
      { at: at(-80), type: 'PHARMACIE_COMMANDE', data: { id: 'PH-F1', service: sv, produit: 'Gants non stériles, taille M (fictif)', quantite: 4, urgence: 'normale' } },
      { at: at(-30), type: 'PHARMACIE_COMMANDE', data: { id: 'PH-F2', service: sv, produit: 'Compresses stériles (fictif)', quantite: 2, urgence: 'urgente' } },
      { at: at(-6), type: 'PHARMACIE_LIVRAISON', data: { commande: 'PH-F2', service: sv } },
      { at: at(-2), type: 'PHARMACIE_COMMANDE', data: { id: 'PH-F3', service: sv, produit: 'Solution hydroalcoolique (fictif)', quantite: 6, urgence: 'normale' } }
    ];
  }

  // ------------------------------------------------------------ Contrat
  var contrat = {
    id: 'pharmacie',
    libelle: 'Commandes de pharmacie (exemple)',
    identifiant: 'tessera-sante.exemples/pharmacie',
    version: '1.5.0',
    contrat: 3,
    auteur: 'Projet Tessera Santé (exemple fictif)',
    licence: 'EUPL-1.2',
    depot: 'https://github.com/rodtrip2/tessera-sante/tree/main/exemples/module-pharmacie',
    dessin: ['M8 3h8v4H8z', 'M6 7h12v14H6z', 'M12 11v6', 'M9 14h6'],
    theme: 'soins',
    epingle: { rang: 6, roles: ['IDE'] },
    acces: ACCES,
    droits: D,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, reduire: reduire, controler: controler, services: function (st, e) { return cibles(st, e); } },
    reglages: { defaut: DEFAUT, groupes: [], exclus: [] },
    vues: { onglets: [{ code: 'commandes', libelle: 'Commandes' }] },
    migrations: [],
    formation: { generer: jeuFictif },
    // Fourniture lue à la volée par d'autres modules (ex. Vue d'ensemble) : numérotée, jamais modifiée une fois publiée
    fournitures: [{ nom: 'pharmacie.enAttente', version: 1, niveau: 'ordinaire', acces: 'lecture', champs: ['id', 'service', 'produit', 'quantite', 'urgence', 'le'],
      lire: function (st, o) { return commandes(st, (o && o.services) || [], 'attente').map(function (c) { return { id: c.id, service: c.service, produit: c.produit, quantite: c.quantite, urgence: c.urgence, le: c.le }; }); } }],
    // Permissions demandées (catalogue du socle), chacune avec sa raison, montrée à l'administrateur qui l'accorde ou non
    permissions: [
      { id: 'notifier', raison: 'Signaler sur l’icône les commandes en retard de livraison.', obligatoire: false },
      { id: 'encart-aujourdhui', raison: 'Rappeler dans « Aujourd’hui » les commandes en attente du service.', obligatoire: false },
      { id: 'encart-patient', raison: 'Montrer dans la fiche d’un patient les commandes faites à son nom (fonction soumise à avis).', obligatoire: false }
    ],
    // Dépendances : version du socle, modules requis, données lues chez d'autres modules (lecture = permission « lire: »).
    // Donnée facultative : sans le module Équipe ou sans la permission, le référent pharmacie n'est pas affiché
    dependances: {
      socle: '0.120.0',
      modules: [],
      donnees: [{ fourniture: 'equipe.referents', version: 1, obligatoire: false, raison: 'Afficher le référent pharmacie du service à côté des commandes.' }],
      // Action croisée : proposer une demande de travaux préremplie (panne du réfrigérateur), complétée et validée par l'agent
      actions: [{ formulaire: 'travaux.demande', version: 1, obligatoire: false, raison: 'Signaler aux services techniques une panne du réfrigérateur de la pharmacie du service.' }]
    },
    // Fonction soumise à avis : livrée désactivée, rangée dans l'onglet Validations sous ses interlocuteurs
    avis: [{ code: NOMINATIVE, libelle: 'Commandes de pharmacie au nom d’un patient', categorie: 'clinique', interlocuteurs: ['dpo', 'soins'],
      description: 'Une commande peut porter le nom d’un patient (traitement personnel apporté, produit spécifique). Désactivé : seules les commandes de service sont acceptées.',
      ou: 'Commandes de pharmacie → Commandes' }],
    // Durée de conservation propre au module (réglée dans Administration → Patients → Conservation des données)
    conservation: { categorie: 'pharmacie', libelle: 'Commandes de pharmacie', duree: { libelle: 'Commandes de pharmacie', depart: 'date de la commande' },
      objets: { PHARMACIE_COMMANDE: 'id', PHARMACIE_LIVRAISON: 'commande', PHARMACIE_ANNULATION: 'commande' } }
  };

  registre.declarer(contrat);
  return { contrat: contrat, reduire: reduire, commandes: commandes, enRetard: enRetard, controler: controler, options: options, URGENCES: URGENCES, TYPES: TYPES };
});
