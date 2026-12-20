// SPDX-License-Identifier: EUPL-1.2
/*
 * Module d'exemple « Commandes de pharmacie » (fictif) — interface. Logique : module-pharmacie.js.
 * L'interface n'utilise que ce que le socle lui ouvre : SIC.ui (h, modale, toast, services, rendreContenu) et la session
 * (ouvert, etatModule, peut, enregistrer, compteEffectif). Jamais innerHTML, jamais d'attribut style, jamais alert.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, P = SIC.pharmacie;

  function s() { return U.App.session; }
  function st() { return (s() && s().ouvert && s().ouvert('pharmacie') && s().etatModule('pharmacie')) || { commandes: {} }; }
  function peut(t) { try { return s().peut(t); } catch (e) { return false; } }
  function services() { return U.services().map(function (x) { return x.code; }); }
  function dateFr(iso) { return iso ? new Date(Date.parse(iso)).toLocaleDateString('fr-FR') : ''; }

  function modaleCommande() {
    var produit = h('input', { type: 'text', maxlength: 120, 'aria-label': 'Produit' });
    var quantite = h('input', { type: 'number', min: 1, value: 1, 'aria-label': 'Quantité' });
    var urgence = h('select', { 'aria-label': 'Urgence' }, Object.keys(P.URGENCES).map(function (k) { return h('option', { value: k, text: P.URGENCES[k] }); }));
    var contenu = h('div', { class: 'pile' }, h('label', {}, 'Produit', produit), h('label', {}, 'Quantité', quantite), h('label', {}, 'Urgence', urgence),
      h('p', { class: 'alerte', text: 'Aucune donnée sur un patient : commande pour le service.' }));
    return U.modale('Nouvelle commande de pharmacie', contenu, [
      { texte: 'Annuler' },
      { texte: 'Commander', classe: 'primaire', action: async function () {
        await s().enregistrer('PHARMACIE_COMMANDE', { id: 'PH' + Date.now().toString(36), service: U.App.service || services()[0], produit: produit.value.trim(), quantite: +quantite.value, urgence: urgence.value });
        U.toast('Commande enregistrée.');
      } }
    ], { focus: produit });
  }

  function ligne(c) {
    var livrer = c.etat === 'attente' && peut('PHARMACIE_LIVRAISON') ? h('button', { class: 'btn petit', type: 'button', onclick: async function () { await s().enregistrer('PHARMACIE_LIVRAISON', { commande: c.id, service: c.service }); U.rendreContenu(); } }, 'Livrée') : null;
    return h('li', {}, h('b', { text: c.produit }), ' × ' + c.quantite + ' — ' + P.URGENCES[c.urgence] + ' — ' + dateFr(c.le) + ' — ' + ({ attente: 'en attente', livree: 'livrée', annulee: 'annulée' })[c.etat] + ' ', livrer);
  }

  function vueCommandes() {
    var ls = P.commandes(st(), services());
    return h('div', {},
      h('div', { class: 'barre' }, h('h1', { text: 'Commandes de pharmacie' }), h('div', { class: 'espace' }),
        peut('PHARMACIE_COMMANDE') ? h('button', { class: 'btn primaire', type: 'button', onclick: modaleCommande }, '+ Commander') : null,
        // Action croisée : demande de travaux préremplie, ouverte par Tessera dans le module Demandes de travaux
        SIC.modules.peutProposer('pharmacie', 'travaux.demande', s().etat && s().etat.config, function (id) { return s().ouvert(id); }) ? h('button', { class: 'btn', type: 'button', onclick: async function () {
          try { await SIC.modules.proposer('pharmacie', 'travaux.demande', { service: U.App.service || services()[0], lieu: 'autre', precisionLieu: 'Pharmacie du service', description: 'Réfrigérateur de la pharmacie en panne (température trop haute).' }, s().etat && s().etat.config, function (id) { return s().ouvert(id); }); }
          catch (e) { U.toast(e.message); }
        } }, 'Signaler une panne du réfrigérateur') : null),
      ls.length ? h('ul', { class: 'liste-simple' }, ls.map(ligne)) : h('p', { class: 'muted', text: 'Aucune commande.' }));
  }

  // Onglet d'administration : délai d'alerte des commandes non livrées (réglage propre au module, administrateur seulement)
  function panneauReglages() {
    var cf = (s().etat && s().etat.config) || {}, delai = h('input', { type: 'number', min: 1, max: 30, value: P.options(cf).delaiJours, 'aria-label': 'Délai avant alerte, en jours' });
    return h('section', { class: 'panneau' }, h('h2', { text: 'Délai avant alerte' }),
      h('p', { class: 'muted', text: 'Une commande en attente depuis plus de ce délai est signalée sur l’icône du module.' }),
      h('label', {}, 'Délai (jours)', delai),
      h('button', { class: 'btn primaire', type: 'button', onclick: async function () {
        var n = Math.round(+delai.value);
        if (!(n >= 1 && n <= 30)) { U.toast('Délai de 1 à 30 jours.'); return; }
        await s().enregistrer('CONFIG', { cle: 'pharmacieDelaiJours', valeur: n });
        U.toast('Délai enregistré : ' + n + ' jour(s).');
      } }, 'Enregistrer'));
  }

  // Droit d'accès : commandes faites au nom du patient (fonction soumise à avis)
  function droitAcces(etat, p) {
    return Object.keys((etat && etat.commandes) || {}).map(function (k) { return etat.commandes[k]; }).filter(function (c) { return p && c.patient && c.patient === p.id; })
      .map(function (c) { return { libelle: 'Commande du ' + dateFr(c.le), entete: ['Date', 'Produit', 'Quantité', 'État'], cellules: [dateFr(c.le), c.produit, String(c.quantite), c.etat] }; });
  }

  var LIB = { PHARMACIE_COMMANDE: 'Commande de pharmacie', PHARMACIE_LIVRAISON: 'Livraison de pharmacie', PHARMACIE_ANNULATION: 'Annulation de commande' };
  SIC.modules.completerInterface('pharmacie', {
    vues: { commandes: vueCommandes },
    journal: { resume: function (e) { return (e.data && e.data.produit) || ''; }, action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; } },
    // Emplacements : encart dans « Aujourd'hui » et dans la fiche d'un patient (données du module seulement ; le patient n'est
    // connu que par son identifiant)
    encarts: {
      aujourdhui: function () {
        var l = P.commandes(st(), services(), 'attente');
        return { titre: 'Commandes de pharmacie en attente', vide: 'Aucune commande en attente.',
          lignes: l.slice(0, 5).map(function (c) { return { texte: c.produit + ' × ' + c.quantite, detail: P.URGENCES[c.urgence] + ' — ' + dateFr(c.le), niveau: c.urgence === 'urgente' ? 'alerte' : '' }; }) };
      },
      // Onglet du module dans la fiche du patient : mise en page libre (élément construit par le module)
      patient: function (p) {
        var l = Object.keys(st().commandes || {}).map(function (k) { return st().commandes[k]; }).filter(function (c) { return p && c.patient === p.id; });
        return h('div', { class: 'pile' }, h('h2', { text: 'Commandes de pharmacie au nom du patient' }),
          l.length ? h('table', { class: 'tableau' }, h('thead', {}, h('tr', {}, h('th', { text: 'Produit' }), h('th', { text: 'Quantité' }), h('th', { text: 'Urgence' }), h('th', { text: 'Commandé le' }))),
            h('tbody', {}, l.map(function (c) { return h('tr', {}, h('td', { text: c.produit }), h('td', { text: String(c.quantite) }), h('td', { text: P.URGENCES[c.urgence] || '' }), h('td', { text: dateFr(c.le) })); })))
            : h('p', { class: 'muted', text: 'Aucune commande au nom de ce patient.' }));
      }
    },
    admin: { onglets: function () { return [['reglages', 'Réglages', [panneauReglages()]]]; } },
    droitAcces: droitAcces,
    pastille: function () { try { return P.enRetard(st(), services(), s().etat && s().etat.config).length; } catch (e) { return 0; } }
  });
})();
