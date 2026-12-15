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
        peut('PHARMACIE_COMMANDE') ? h('button', { class: 'btn primaire', type: 'button', onclick: modaleCommande }, '+ Commander') : null),
      ls.length ? h('ul', { class: 'liste-simple' }, ls.map(ligne)) : h('p', { class: 'muted', text: 'Aucune commande.' }));
  }

  var LIB = { PHARMACIE_COMMANDE: 'Commande de pharmacie', PHARMACIE_LIVRAISON: 'Livraison de pharmacie', PHARMACIE_ANNULATION: 'Annulation de commande' };
  SIC.modules.completerInterface('pharmacie', {
    vues: { commandes: vueCommandes },
    journal: { resume: function (e) { return (e.data && e.data.produit) || ''; }, action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; } },
    pastille: function () { try { return P.enRetard(st(), services(), s().etat && s().etat.config).length; } catch (e) { return 0; } }
  });
})();
