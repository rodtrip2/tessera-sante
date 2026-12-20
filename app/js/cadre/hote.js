// SPDX-License-Identifier: EUPL-1.2
/*
 * Cadre isolé d'un module — hôte (0.121.0). Dernier script de la page du cadre (cadre-module.html) : il reçoit de
 * Tessera le code approuvé du module, l'exécute, puis lui ouvre une version réduite de ce qu'un module voit dans la page
 * (docs/modules.md § 4) : `SIC.ui` (h, modale, toast, alerte, confirmer, demander, exporter, services, rendreContenu)
 * et la session (ouvert, etatModule, peut, enregistrer, compteEffectif, roles, nomAuteur). Tout ce qui sort du cadre
 * passe par des messages que Tessera contrôle (cadres-isoles.js) : saisie, confirmation, export.
 */
(function () {
  'use strict';
  var SIC = self.SIC, garde = SIC.sentinelle;
  delete SIC.sentinelle;
  var envoyer = garde.envoyer;
  var parent = window.parent;

  // Seules les adresses « blob: » créées ici pour le code approuvé peuvent être chargées comme script
  var permis = {};
  var regle = self.trustedTypes ? self.trustedTypes.createPolicy('tessera-cadre', {
    createScriptURL: function (u) { if (!permis[u]) throw new TypeError('Script refusé : ' + u); return u; }
  }) : null;

  var moi = null, contexte = { service: '', services: [], peut: [], roles: [], compte: {}, noms: {}, config: {}, donnees: {}, permis: {} };
  var evts = [], etat = null, onglet = null, contrat = null, numero = 0, attentes = {};

  // ------------------------------------------------------------ Construction de l'écran (même règle que la page)
  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'required') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) ajouter(el, arguments[i]);
    return el;
  }
  function ajouter(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { ajouter(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  /** Demande adressée à Tessera ; la réponse arrive par message. */
  function appeler(op, args) {
    var n = ++numero;
    return new Promise(function (ok, ko) { attentes[n] = { ok: ok, ko: ko }; envoyer({ type: 'appel', n: n, op: op, args: args || [] }); });
  }

  function modale(titre, contenu, boutons, options) {
    return new Promise(function (resoudre) {
      var zoneErr = h('div');
      var d = h('dialog', { 'aria-label': titre, class: options && options.large ? 'large' : null });
      function fermer(v) { d.close(); d.remove(); resoudre(v); rendre(); }
      var pied = h('div', { class: 'pied' });
      (boutons || []).forEach(function (b) {
        pied.appendChild(h('button', { class: 'btn ' + (b.classe || ''), type: 'button', onclick: async function (ev) {
          if (!b.action) return fermer(null);
          var bt = ev.currentTarget; bt.disabled = true; vider(zoneErr);
          try { var r = await b.action(); if (r !== false) fermer(r === undefined ? true : r); }
          catch (e) { zoneErr.appendChild(h('p', { class: 'alerte', role: 'alert', text: e.message })); }
          finally { bt.disabled = false; }
        } }, b.texte));
      });
      d.appendChild(h('div', { class: 'tete' }, h('h2', { text: titre }), h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Fermer', onclick: function () { fermer(null); } }, '✕')));
      d.appendChild(h('div', { class: 'corps' }, zoneErr, contenu));
      d.appendChild(pied);
      d.addEventListener('cancel', function (ev) { ev.preventDefault(); fermer(null); });
      document.body.appendChild(d);
      d.showModal();
      hauteur();
      if (options && options.focus) setTimeout(function () { options.focus.focus(); }, 30);
    });
  }

  // ------------------------------------------------------------ Ce que le module voit
  var session = {
    ouvert: function (id) { return id === moi; },
    etatModule: function (id) { return id === moi ? etat : null; },
    peut: function (type) { return contexte.peut.indexOf(type) >= 0; },
    enregistrer: async function (type, data) {
      // Réglage du module depuis son onglet d'administration : demandé à Tessera, qui vérifie l'agent et la clé du réglage
      if (type === 'CONFIG') return appeler('reglage', [data && data.cle, data && data.valeur]);
      var c = contrat.saisies.controler;
      if (typeof c === 'function') c(type, data || {}, { etat: etat, config: contexte.config, peut: session.peut, compte: contexte.compte, comptes: [] });
      return appeler('enregistrer', [type, data || {}]);
    },
    compteEffectif: function () { return { id: contexte.compte.id, nom: contexte.compte.nom }; },
    roles: function () { return contexte.roles.slice(); },
    nomAuteur: function (id) { return contexte.noms[id] || 'Agent'; },
    get etat() { return { config: contexte.config }; }
  };
  var App = { session: session, get service() { return contexte.service; } };
  SIC.ui = {
    h: h, vider: vider, modale: modale, App: App,
    toast: function (t) { appeler('toast', [t]).catch(function () {}); },
    alerte: function (t) { return appeler('alerte', [t]); },
    confirmer: function (t) { return appeler('confirmer', [t]); },
    demander: function (t, v) { return appeler('demander', [t, v]); },
    exporter: function (categorie, nom, contenu) { return appeler('exporter', [nom, typeof contenu === 'string' ? contenu : String(contenu)]); },
    services: function () { return contexte.services.slice(); },
    libService: function (code) { var x = contexte.services.filter(function (s) { return s.code === code; })[0]; return x ? x.libelle : code; },
    config: function () { return contexte.config; },
    rendreContenu: function () { rendre(); }
  };
  // Lecture des données d'un autre module : celles que Tessera a remises, si la permission est accordée
  SIC.modules.lirePour = function (id, nom) { return id === moi && Object.prototype.hasOwnProperty.call(contexte.donnees, nom) ? contexte.donnees[nom] : null; };
  SIC.modules.permis = function (id, perm) { return id === moi && !!contexte.permis[perm]; };
  // Actions croisées (0.124.0) : formulaires d'autres modules que Tessera ouvre préremplis, dans la page, validés par l'agent
  SIC.modules.peutProposer = function (id, nom) { return id === moi && (contexte.proposables || []).indexOf(nom) >= 0; };
  SIC.modules.proposer = function (id, nom, valeurs) { return id === moi ? appeler('proposer', [nom, valeurs || {}]) : Promise.reject(new Error('module inconnu')); };

  // ------------------------------------------------------------ Affichage et nouvelles de l'état
  function recalculer() {
    etat = contrat.saisies.reduire(evts.slice());
    var i = contrat.interface || {}, res = {};
    try { envoyer({ type: 'pastille', n: typeof i.pastille === 'function' ? i.pastille() || 0 : 0 }); } catch (e) { /* sans pastille */ }
    try { if (typeof i.informations === 'function') envoyer({ type: 'informations', liste: (i.informations({ sansPerso: true }) || []).map(function (x) { return { id: x.id, titre: x.titre, detail: x.detail }; }) }); } catch (e) { /* sans informations */ }
    fournitures();
    // Encart d'« Aujourd'hui » (0.125.0) : calculé ici, affiché par Tessera
    try { if (i.encarts && typeof i.encarts.aujourdhui === 'function') envoyer({ type: 'encarts', aujourdhui: JSON.parse(JSON.stringify(i.encarts.aujourdhui() || null)) }); } catch (e) { /* sans encart */ }
    if (i.journal && typeof i.journal.resume === 'function') {
      evts.forEach(function (e) { try { res[e.id] = String(i.journal.resume(e) || ''); } catch (x) { /* résumé absent */ } });
      envoyer({ type: 'resumes', resumes: res });
    }
  }
  /**
   * Données fournies aux autres modules (0.122.0) : calculées ici à chaque changement, pour chaque service de l'agent et
   * pour tous ensemble (« * ») ; Tessera sert cette copie aux modules qui ont la permission de la lire.
   */
  function fournitures() {
    var l = contrat.fournitures || [], res = {}, codes = contexte.services.map(function (x) { return x.code; });
    if (!l.length) return;
    l.forEach(function (f) {
      if (typeof f.lire !== 'function') return;
      var v = {};
      try {
        codes.forEach(function (sv) { v[sv] = f.lire(etat, { service: sv, services: [sv], config: contexte.config }); });
        v['*'] = f.lire(etat, { service: '*', services: codes, config: contexte.config });
        res[f.nom] = v;
      } catch (e) { /* donnée non calculée : absente pour les autres modules */ }
    });
    try { envoyer({ type: 'fournitures', valeurs: JSON.parse(JSON.stringify(res)) }); } catch (e) { /* non transmissible */ }
  }
  /** Jeu de formation du module (0.122.0), calculé une fois avec les services de l'établissement. */
  function formation() {
    if (!contrat.formation || typeof contrat.formation.generer !== 'function') return;
    try { envoyer({ type: 'formation', saisies: JSON.parse(JSON.stringify(contrat.formation.generer(contexte.config) || [])) }); } catch (e) { /* sans jeu de formation */ }
  }
  /** Onglet d'administration du module (« admin:<code> ») : ses panneaux, affichés dans le cadre. */
  function panneauxAdmin(code) {
    var a = contrat.interface && contrat.interface.admin, l = a && typeof a.onglets === 'function' ? a.onglets(false) || [] : [];
    var o = l.filter(function (x) { return 'admin:' + x[0] === code; })[0];
    return o ? h('div', { class: 'pile' }, o[2]) : null;
  }
  /** Onglet du module dans la fiche d'un patient (« patient:<identifiant> », 0.126.0) : élément du module ou encart en données. */
  function ongletPatient(code) {
    var e = contrat.interface && contrat.interface.encarts, f = e && typeof e.patient === 'function' ? e.patient : null;
    if (!f) return h('p', { class: 'muted', text: 'Rien à afficher pour ce patient.' });
    var v = f({ id: code.slice(8) });
    if (v && v.nodeType === 1) return v;
    var x = SIC.modules.normaliserEncart(v);
    if (!x) return h('p', { class: 'muted', text: 'Rien à signaler.' });
    return h('div', { class: 'pile' }, x.titre ? h('h2', { text: x.titre }) : null, x.lignes.length ? h('ul', { class: 'liste-simple' }, x.lignes.map(function (l) {
      return h('li', { class: l.niveau === 'alerte' ? 'texte-bad' : '' }, h('b', { text: l.texte }), l.detail ? ' — ' + l.detail : '');
    })) : h('p', { class: 'muted', text: x.vide || 'Rien à signaler.' }));
  }
  function rendre() {
    var zone = document.getElementById('contenu');
    if (!contrat || !zone) return;
    if (document.querySelector('dialog[open]')) return;   // ne pas reconstruire derrière une fenêtre ouverte
    var vues = (contrat.interface && contrat.interface.vues) || {}, f = vues[onglet] || vues[contrat.vues.onglets[0].code];
    vider(zone);
    try { ajouter(zone, /^admin:/.test(onglet || '') ? panneauxAdmin(onglet) || h('p', { class: 'muted', text: 'Onglet absent.' }) : /^patient:/.test(onglet || '') ? ongletPatient(onglet) : f ? f() : h('p', { class: 'muted', text: 'Écran absent.' })); }
    catch (e) { zone.appendChild(h('p', { class: 'alerte', text: 'Affichage impossible : ' + e.message })); }
    hauteur();
  }
  var derniere = 0;
  function hauteur() {
    var d = document.querySelector('dialog[open]');
    var px = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, d ? Math.ceil(d.getBoundingClientRect().height) + 80 : 0, d ? 520 : 0);
    if (px !== derniere) { derniere = px; envoyer({ type: 'hauteur', px: px }); }
  }


  // ------------------------------------------------------------ Lancement du module approuvé
  function chargerCode(texte) {
    return new Promise(function (ok, ko) {
      var url = URL.createObjectURL(new Blob([texte], { type: 'text/javascript' }));
      permis[url] = true;
      var s = document.createElement('script');
      s.async = false;
      s.onload = function () { URL.revokeObjectURL(url); delete permis[url]; ok(); };
      s.onerror = function () { URL.revokeObjectURL(url); delete permis[url]; ko(new Error('code du module illisible')); };
      s.src = regle ? regle.createScriptURL(url) : url;
      document.head.appendChild(s);
    });
  }
  async function demarrer(m) {
    moi = m.id; contexte = m.contexte; evts = m.evts || []; onglet = m.onglet;
    if (m.theme) document.documentElement.setAttribute('data-theme', m.theme);
    var avant = SIC.modules.liste().map(function (x) { return x.id; });
    garde.armer();
    try {
      for (var i = 0; i < m.code.length; i++) await chargerCode(m.code[i].texte);
      var nouveaux = SIC.modules.liste().filter(function (x) { return avant.indexOf(x.id) < 0; });
      if (nouveaux.length !== 1 || nouveaux[0].id !== moi) throw new Error('le code ne déclare pas le seul module « ' + moi + ' »');
      contrat = nouveaux[0];
      envoyer({ type: 'declare', descripteur: JSON.parse(JSON.stringify(SIC.cadresIsoles.descripteur(contrat, Object.keys(SIC.model.ROLES)))) });
      recalculer();
      formation();
      rendre();
    } catch (e) { envoyer({ type: 'refus', texte: e.message }); }
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== parent || !ev.data || typeof ev.data !== 'object') return;
    var m = ev.data;
    switch (m.type) {
      case 'demarrer': if (!moi) demarrer(m); break;
      case 'contexte': contexte = m.contexte; if (m.theme) document.documentElement.setAttribute('data-theme', m.theme); if (contrat) { recalculer(); rendre(); } break;
      case 'saisies': evts = m.evts || []; if (contrat) { recalculer(); rendre(); } break;
      case 'vue': onglet = m.onglet; rendre(); break;
      case 'demande': {
        // Droit d'accès : lignes du patient (seul son identifiant est transmis)
        var r = { type: 'resultat', n: m.n, ok: false, erreur: 'demande inconnue' };
        if (m.quoi === 'encartPatient' && contrat) {
          try { r = { type: 'resultat', n: m.n, ok: true, valeur: JSON.parse(JSON.stringify(contrat.interface && contrat.interface.encarts && typeof contrat.interface.encarts.patient === 'function' ? contrat.interface.encarts.patient({ id: m.arg && m.arg.id }) || null : null)) }; }
          catch (e) { r = { type: 'resultat', n: m.n, ok: false, erreur: e.message }; }
        }
        if (m.quoi === 'droitAcces' && contrat) {
          try { r = { type: 'resultat', n: m.n, ok: true, valeur: JSON.parse(JSON.stringify(contrat.interface && typeof contrat.interface.droitAcces === 'function' ? contrat.interface.droitAcces(etat, { id: m.arg && m.arg.id }) || [] : [])) }; }
          catch (e) { r = { type: 'resultat', n: m.n, ok: false, erreur: e.message }; }
        }
        envoyer(r);
        break;
      }
      case 'reponse': {
        var a = attentes[m.n]; delete attentes[m.n];
        if (a) { if (m.ok) a.ok(m.valeur); else a.ko(new Error(m.erreur || 'Refusé par Tessera.')); }
        break;
      }
    }
  });
  // Page prête (scripts chargés dans l'en-tête : le corps n'existe qu'ensuite)
  function pret() {
    if (self.ResizeObserver) new ResizeObserver(hauteur).observe(document.body);
    envoyer({ type: 'pret' });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pret); else pret();
})();
