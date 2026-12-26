// SPDX-License-Identifier: EUPL-1.2
/*
 * Interface — coquille de Tessera Santé (socle) : outils d'affichage, accueil, connexion, en-tête, onglets,
 * fenêtres, exports, thème, journal et administration. Vues et fenêtres d'Isocont : ui-isocont.js (étape 1 du plan).
 * Construction du DOM sans innerHTML : aucune donnée saisie n'est jamais
 * interprétée comme du HTML.
 */
(function () {
  'use strict';
  var SIC = self.SIC, M = SIC.model, R = SIC.rules, C = SIC.crypto;
  var H = R.H, J = R.J;

  // ================================================================ Outils
  /**
   * Désignation du juge de l'établissement (0.77.0, constat J1) appliquée aux textes affichés : « JLD » devient le
   * libellé réglé (par défaut « juge »). Les valeurs des champs de saisie ne sont jamais modifiées.
   */
  function affiche(v) {
    if (typeof v !== 'string' || (v.indexOf('JLD') < 0 && v.indexOf('tention') < 0)) return v;
    var s = typeof App !== 'undefined' && App.session, cfg = s && s.etat ? s.etat.config : null;
    return SIC.model && SIC.model.texteJuge ? SIC.model.texteJuge(v, cfg) : v;
  }
  if (SIC.pdf && SIC.pdf.definirTransformation) SIC.pdf.definirTransformation(affiche);   // PDF : même désignation du juge
  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = affiche(v);
      else if (k === 'title' || k === 'aria-label' || k === 'placeholder') el.setAttribute(k, affiche(v));
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'required') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) ajouterEnfant(el, arguments[i]);
    return el;
  }
  function ajouterEnfant(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { ajouterEnfant(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(affiche(String(c))) : c);
  }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  var fmtDate = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  var fmtCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  var fmtJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  function date(ms) { return typeof ms === 'number' ? fmtDate.format(ms) : '—'; }
  function court(ms) { return typeof ms === 'number' ? fmtCourt.format(ms) : '—'; }
  function duree(heures) {
    if (!isFinite(heures)) return '—';
    var neg = heures < 0; heures = Math.abs(heures);
    var tot = Math.round(heures * 60), j = Math.floor(tot / 1440), hh = Math.floor((tot % 1440) / 60), mm = tot % 60;
    var s = j ? j + ' j ' + hh + ' h' : hh + ' h ' + String(mm).padStart(2, '0');
    return (neg ? '−' : '') + s;
  }
  function relatif(ms, maintenant) {
    var d = (ms - maintenant) / H;
    return d >= 0 ? 'dans ' + duree(d) : 'il y a ' + duree(-d);
  }
  function versSaisie(ms) {
    var d = new Date(ms);
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function depuisSaisie(s) { var t = new Date(s).getTime(); if (!isFinite(t)) throw new Error('Date invalide.'); return t; }
  function idMesure() { return 'M' + Date.now().toString(36).toUpperCase() + C.hex(C.aleatoire(2)).toUpperCase(); }

  /**
   * Message de confirmation. Juste après une seule saisie de l'agent (0.26.4) : bouton « Annuler » pendant quelques
   * secondes, qui enregistre une saisie d'annulation (rien n'est effacé ; elle reste au journal).
   */
  // ---------------------------------------------------------------- Rubriques repliables et onglets locaux (0.43.0)
  /*
   * Décision du porteur du 12 novembre 2026 : les pages de réglages et les fiches trop longues se lisent en rubriques
   * repliables (titre cliquable) ou en onglets. L'état ouvert ou replié de chaque rubrique est retenu sur le poste, par agent.
   */
  function cleReplis() { return 'sic-replis:' + ((App.session && App.session.utilisateur && App.session.utilisateur.id) || ''); }
  function replis() { try { var x = JSON.parse(localStorage.getItem(cleReplis()) || '{}'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } }
  function retenirRepli(cle, ouvert) { if (!cle) return; try { var x = replis(); x[cle] = ouvert ? 1 : 0; var ks = Object.keys(x); if (ks.length > 400) delete x[ks[0]]; localStorage.setItem(cleReplis(), JSON.stringify(x)); } catch (e) { /* stockage indisponible */ } }
  /**
   * Rend repliable un bloc déjà construit (section, fieldset…) : `titre` (son h2, sa légende…) devient le bouton qui
   * replie ou déplie le reste ; `resume` (facultatif) s'affiche quand il est replié. o : { cle, ouvert (défaut faux), resume }.
   * Le bloc reste le même élément (les écrans qui le mettent à jour le gardent).
   */
  function rendreRepliable(bloc, titre, o) {
    o = o || {};
    if (!bloc || !titre || bloc.classList.contains('repliable')) return bloc;
    var memo = o.cle ? replis()[o.cle] : undefined, ouvert = memo === undefined ? !!o.ouvert : !!memo;
    bloc.classList.add('repliable'); bloc.classList.toggle('replie', !ouvert);
    titre.classList.add('repliable-titre');
    // Titre qui porte des boutons (ligne de tête) : un petit bouton ▾ fait la bascule (un bouton ne peut pas en contenir d'autres)
    var bascule = null;
    if (titre.querySelector('button, input, select, a, textarea')) {
      bascule = h('button', { type: 'button', class: 'repliable-bascule', 'aria-label': 'Replier ou déplier la rubrique', title: 'Replier ou déplier « ' + ((titre.querySelector('h2, h3, legend') || titre).textContent || '').trim().slice(0, 60) + ' »' });
      titre.insertBefore(bascule, titre.firstChild); titre.classList.add('avec-bascule');
    } else { titre.setAttribute('role', 'button'); titre.tabIndex = 0; }
    (bascule || titre).setAttribute('aria-expanded', ouvert ? 'true' : 'false');
    var resume = o.resume ? h('span', { class: 'repliable-resume muted', text: o.resume }) : null;
    if (resume) titre.appendChild(resume);
    function basculer(ev) {
      if (ev && ev.target && ev.target.closest && ev.target.closest('input, select, button, a, textarea') && ev.target !== titre && ev.target !== bascule) return;
      var ouv = bloc.classList.contains('replie');
      bloc.classList.toggle('replie', !ouv); (bascule || titre).setAttribute('aria-expanded', ouv ? 'true' : 'false'); retenirRepli(o.cle, ouv);
    }
    titre.addEventListener('click', basculer);
    titre.addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === titre) { ev.preventDefault(); basculer(); } });
    return bloc;
  }
  /** Ouvre un bloc repliable (après un ajout, une erreur à montrer…). */
  function controleRepli(bloc) { var t = bloc.querySelector(':scope > .repliable-titre'); return t ? (t.querySelector(':scope > .repliable-bascule') || t) : null; }
  function deplier(bloc) { if (bloc && bloc.classList.contains('replie')) { var t = controleRepli(bloc); bloc.classList.remove('replie'); if (t) t.setAttribute('aria-expanded', 'true'); } }
  /** Titre d'un panneau : son h2, ou la ligne de tête (premier élément) qui contient le h2 et ses boutons. */
  function titrePanneau(p) {
    var t = p.querySelector(':scope > h2'); if (t) return t;
    var f = p.firstElementChild; return f && f.tagName !== 'H2' && f.querySelector(':scope > h2') ? f : null;
  }
  /**
   * Panneaux d'une page longue (0.43.0) : à partir de `seuil` panneaux (3), chaque `section.panneau` titrée (h2) devient
   * repliable ; le premier est ouvert par défaut, les autres repliés ; boutons « Tout déplier / Tout replier ».
   */
  function replierPanneaux(noeuds, prefixe, seuil) {
    var ps = (noeuds || []).filter(function (n) { return n && n.nodeType === 1 && n.classList.contains('panneau') && titrePanneau(n); });
    if (ps.length < (seuil || 3)) return null;
    ps.forEach(function (p, i) { var t = titrePanneau(p), cle = prefixe + '|' + (t.querySelector('h2') || t).textContent.trim().slice(0, 60); p.setAttribute('data-repli', cle); rendreRepliable(p, t, { cle: cle, ouvert: i === 0 }); });
    function tous(ouv) { ps.forEach(function (p) { var t = controleRepli(p); p.classList.toggle('replie', !ouv); if (t) t.setAttribute('aria-expanded', ouv ? 'true' : 'false'); retenirRepli(p.getAttribute('data-repli'), ouv); }); }
    return h('div', { class: 'actions gauche replis-commandes' },
      h('button', { class: 'btn petit', type: 'button', onclick: function () { tous(true); } }, 'Tout déplier'),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { tous(false); } }, 'Tout replier'));
  }
  /**
   * Onglets dans une page ou un panneau (0.43.0) : liste [[code, libellé, contenu (nœud ou fonction)]] ; un seul contenu
   * affiché à la fois ; o : { cle (onglet retenu sur le poste), libelle (pour les lecteurs d'écran) }.
   */
  function ongletsLocaux(liste, o) {
    o = o || {};
    liste = liste.filter(Boolean);
    if (!liste.length) return null;
    var memo = o.cle ? replis()['onglet|' + o.cle] : undefined, actif = liste.some(function (x) { return x[0] === memo; }) ? memo : liste[0][0];
    var nav = h('div', { class: 'onglets-locaux', role: 'tablist', 'aria-label': o.libelle || 'Rubriques' }), zone = h('div', { class: 'onglets-locaux-contenu', role: 'tabpanel' }), faits = {};
    function montrer(code) {
      actif = code;
      Array.prototype.forEach.call(nav.children, function (b) { var oui = b.getAttribute('data-code') === code; b.setAttribute('aria-selected', oui ? 'true' : 'false'); b.classList.toggle('actif', oui); });
      Array.prototype.forEach.call(zone.children, function (c) { c.hidden = c.getAttribute('data-code') !== code; });
      if (!faits[code]) {
        var x = liste.filter(function (y) { return y[0] === code; })[0], c = typeof x[2] === 'function' ? x[2]() : x[2];
        zone.appendChild(h('div', { 'data-code': code }, c)); faits[code] = 1;
      }
      if (o.cle) { try { var r = replis(); r['onglet|' + o.cle] = code; localStorage.setItem(cleReplis(), JSON.stringify(r)); } catch (e) { /* */ } }
    }
    liste.forEach(function (x) {
      nav.appendChild(h('button', { type: 'button', role: 'tab', class: 'onglet-local', 'data-code': x[0], onclick: function () { montrer(x[0]); } }, x[1]));
      // Contenu déjà construit : placé tout de suite (masqué), les champs restent dans la page ; fonction : construite à l'ouverture
      if (typeof x[2] !== 'function') { zone.appendChild(h('div', { 'data-code': x[0], hidden: true }, x[2])); faits[x[0]] = 1; }
    });
    var el = h('div', { class: 'onglets-locaux-bloc' }, liste.length > 1 ? nav : null, zone);
    montrer(actif);
    return el;
  }

  function toast(msg) {
    var t = h('div', { class: 'toast', role: 'status' }, h('span', { text: msg })), s = App.session, d = s && s.derniereSaisie, duree = 3500;
    if (d && Date.now() - d.le < 4000 && d.nb === 1 && s.annulableParAuteur && s.annulableParAuteur(d.evt)) {
      duree = 8000;
      var b = h('button', { class: 'btn petit', type: 'button', onclick: async function () {
        b.disabled = true;
        try { await s.enregistrer('ANNULATION', { cible: d.evt.id, motif: 'Annulée par son auteur juste après la saisie', immediate: true }); t.remove(); toast('Saisie annulée (elle reste au journal avec son annulation).'); }
        catch (e) { SIC.ui.alerte(e.message); b.disabled = false; }
      } }, 'Annuler');
      t.appendChild(b); t.classList.add('avec-action');
      s.derniereSaisie = null;
    }
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, duree);
  }

  // ---------------------------------------------------------------- Fenêtres de l'outil (0.80.0, constat E3 de l'audit)
  // Remplacent alert, confirm et prompt du navigateur : même apparence que le reste de l'outil, texte lisible,
  // libellés de boutons explicites, thème clair ou sombre, sans bloquer la page.
  var reponsesAuto = null;
  /** Message d'information ou d'erreur : bandeau non bloquant, fermé par l'agent ou après 12 secondes. */
  function alerte(message) {
    // Fenêtre ouverte : le message s'affiche dans sa couche, sinon il resterait caché derrière elle
    var ouvertes = document.querySelectorAll('dialog[open]'), parent = ouvertes.length ? ouvertes[ouvertes.length - 1] : document.body;
    var zone = Array.prototype.filter.call(parent.children, function (x) { return x.classList.contains('zone-alertes'); })[0];
    if (!zone) { zone = h('div', { class: 'zone-alertes' }); parent.appendChild(zone); }
    var t = h('div', { class: 'alerte-outil', role: 'alert' }, h('span', { class: 'alerte-texte', text: String(message == null ? '' : message) }));
    var b = h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Fermer le message', onclick: function () { t.remove(); } }, '✕');
    t.appendChild(b);
    zone.appendChild(t);
    while (zone.children.length > 4) zone.firstChild.remove();
    setTimeout(function () { t.remove(); }, 12000);
  }
  /**
   * Encre lisible sur une couleur choisie par l'établissement (0.81.0, constat E4) : presque noir ou blanc, selon celui
   * qui contraste le plus ; null si la couleur n'est pas un code « #rgb » ou « #rrggbb ».
   */
  function encreSur(couleur) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(couleur || '').trim());
    if (!m) return null;
    var hx = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
    var l = [0, 2, 4].map(function (i) { var v = parseInt(hx.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    var L = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    return (L + 0.05) / 0.0607 >= 1.05 / (L + 0.05) ? '#16191a' : '#ffffff';
  }
  /** Encre lisible sur une teinte (couleur mêlée à `part` % au fond des fenêtres du thème affiché). */
  function encreSurTeinte(couleur, part) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(couleur || '').trim());
    var f = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue('--surface').trim());
    if (!m || !f) return null;
    var c = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1], k = Math.max(0, Math.min(100, part)) / 100;
    var mel = [0, 2, 4].map(function (i) { var v = Math.round(parseInt(c.slice(i, i + 2), 16) * k + parseInt(f[1].slice(i, i + 2), 16) * (1 - k)); return ('0' + v.toString(16)).slice(-2); }).join('');
    return encreSur('#' + mel);
  }
  /** Petite fenêtre modale : message, champ éventuel, deux boutons ; Échap = Annuler. Promesse de la réponse. */
  function petiteFenetre(message, champ, ok, danger) {
    return new Promise(function (resoudre) {
      var d = h('dialog', { class: 'petite-fenetre', 'aria-label': champ ? 'Question' : 'Confirmation' });
      function fin(v) { d.close(); d.remove(); resoudre(v); }
      var bOk = h('button', { class: 'btn ' + (danger ? 'danger' : 'primaire'), type: 'button', onclick: function () { fin(champ ? champ.value : true); } }, ok);
      d.appendChild(h('div', { class: 'corps' }, h('p', { class: 'petite-fenetre-texte', text: String(message == null ? '' : message) }), champ || null));
      d.appendChild(h('div', { class: 'pied' }, h('button', { class: 'btn', type: 'button', onclick: function () { fin(champ ? null : false); } }, 'Annuler'), bOk));
      d.addEventListener('cancel', function (ev) { ev.preventDefault(); fin(champ ? null : false); });
      if (champ) champ.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && champ.tagName === 'INPUT') { ev.preventDefault(); fin(champ.value); } });
      document.body.appendChild(d);
      d.showModal();
      setTimeout(function () { (champ || bOk).focus(); if (champ && champ.select) champ.select(); }, 20);
    });
  }
  /** Confirmation (remplace confirm) : promesse d'un booléen ; bouton rouge pour une suppression, un arrêt, un retrait. */
  function confirmer(message, options) {
    options = options || {};
    if (reponsesAuto) return Promise.resolve(!!reponsesAuto(String(message), 'confirmation'));
    var danger = options.danger !== undefined ? options.danger : /^(Supprimer|Arrêter|Désactiver|Effacer|Retirer|Purger|Mettre à la corbeille|Tout renouveler|Annuler la|Refuser|Fermer définitivement)/i.test(String(message));
    return petiteFenetre(message, null, options.ok || 'Confirmer', danger);
  }
  /** Question à réponse libre (remplace prompt) : promesse du texte saisi, ou null si l'agent annule. */
  function demander(message, valeur) {
    if (reponsesAuto) { var r = reponsesAuto(String(message), 'question', valeur == null ? '' : String(valeur)); return Promise.resolve(r === undefined ? (valeur == null ? '' : String(valeur)) : r); }
    var long = String(message || '').length > 160;
    var champ = h(long ? 'textarea' : 'input', { rows: long ? 2 : null, maxlength: 2000, 'aria-label': 'Réponse' });
    champ.value = valeur == null ? '' : String(valeur);
    return petiteFenetre(message, champ, 'Valider', false);
  }
  /** Parcours automatisé des écrans : réponses données d'office (fonction message, genre, valeur → réponse), ou null. */
  function reponsesAutomatiques(f) { reponsesAuto = typeof f === 'function' ? f : null; }

  // ================================================================ État
  var App = { dossier: null, session: null, onglet: 'tableau', service: '*', minuteurs: [], derniereActivite: Date.now(), message: null };
  try { App.service = localStorage.getItem('sic-service') || '*'; } catch (e) { /* stockage indisponible */ }
  var racine = document.getElementById('app');

  // Socle et module affiché (contrat déclaré au registre des modules, modules.js)
  var X = SIC.exportsRangement, N = SIC.noyauJournal;
  function moduleActif() { return SIC.modules.actif(); }
  /** Éléments d'interface du module (vues, libellés du journal, panneaux d'administration) : ui-isocont.js. */
  function interfaceModule() { return moduleActif().interface || {}; }
  /** Module affiché (choisi par l'agent dans l'en-tête ou l'accueil des modules, étape 6). */
  function moduleAffiche() { return (App.session && SIC.modules.obtenir(App.session.moduleAffiche())) || moduleActif(); }
  /** Libellés du journal d'une saisie : ceux du module qui déclare son type, sinon ceux du module principal. */
  function journalDe(e) { var m = e && SIC.modules.moduleDuType(e.type); return (m && m.interface && m.interface.journal) || interfaceModule().journal; }
  function droits() { return moduleActif().droits; }
  function st() { return App.session && App.session.etat; }
  function config() { return st() ? st().config : moduleActif().reglages.defaut; }
  /** Texte de l'outil avec l'appellation des lieux d'isolement de l'établissement (« CSI » par défaut). */
  function lieu(texte) { return M.txtLieu(config(), texte); }
  function tousServices() { return config().services || []; }
  /** Services visibles par l'utilisateur connecté (tous pour un administrateur). */
  function services() {
    if (!App.session || !App.session.utilisateur || !st()) return tousServices();
    var miens = App.session.mesServices();
    return tousServices().filter(function (x) { return miens.indexOf(x.code) >= 0; });
  }
  function libService(code) { var s = tousServices().filter(function (x) { return x.code === code; })[0]; return s ? s.libelle : code; }
  function patient(id) { return st().patients[M.ciblePatient(st(), id)] || { id: id, nom: '?', prenom: '', modes: [] }; }
  function nomPatient(id) { var p = patient(id); return SIC.ui && SIC.ui.libPatient ? SIC.ui.libPatient(p, { court: true }) : (p.nom || '?') + ' ' + (p.prenom || ''); }
  function modeActuel(p) { return p.modes && p.modes.length ? p.modes[p.modes.length - 1].mode : ''; }
  function dansService(m) {
    if (App.service !== '*') return m.service === App.service;
    return App.session.mesServices().indexOf(m.service) >= 0;
  }
  function etablissement() { return config().etablissement || ''; }
  /** Initiales affichées dans la pastille de l'agent connecté (0.96.0), sans la mention « (fictif) ». */
  function initiales(nom) {
    var m = String(nom || '').replace(/\([^)]*\)/g, ' ').trim().split(/[\s.'’-]+/).filter(Boolean);
    return ((m[0] || '?').charAt(0) + (m.length > 1 ? m[m.length - 1].charAt(0) : '')).toUpperCase();
  }

  function erreurDans(zone, e) {
    vider(zone);
    if (e) zone.appendChild(h('div', { class: 'erreur', role: 'alert', text: e.message || String(e) }));
  }

  // ================================================================ Rendu principal
  function rendre() {
    vider(racine);
    if (App.dossier && App.dossier.mode === 'demo') racine.appendChild(h('div', { class: 'bandeau-demo', text: 'Mode démonstration — données fictives uniquement, stockées dans ce navigateur. Ne saisissez aucune donnée réelle.' }));
    // Version bêta ou de développement (13 novembre 2026) : bandeau permanent, essais seulement
    if (SIC.CANAL && SIC.CANAL !== 'stable') racine.appendChild(h('div', { class: 'bandeau-canal bandeau-canal-' + SIC.CANAL, role: 'note', text: SIC.libelleCanal + ' ' + SIC.VERSION + ' — essais seulement : mode démonstration ou dossier d’essai, jamais les données du service.' }));
    if (!App.dossier) return racine.appendChild(ecranAccueil());
    if (App.deplacement) return racine.appendChild(SIC.ui.miroir.ecranDeplace(App.deplacement));
    if (App.secours) racine.appendChild(h('div', { class: 'bandeau-secours', role: 'alert', text: App.secours === 'local'
      ? 'Hors réseau — copie locale de ce poste' + (App.copieServices ? ', limitée à ' + App.copieServices + (App.copieServices > 1 ? ' services' : ' service') : '') + '. Au retour du réseau : Verrouiller, Changer de dossier, puis « Reprendre » le dossier habituel ; les saisies faites ici seront reprises.'
      : 'Dossier de secours — à n’utiliser que si le dossier principal est inaccessible. Au retour du dossier principal, l’administrateur l’ouvre et synchronise.' }));
    if (!App.session.coffre) return racine.appendChild(App.anomalie ? ecranAnomalie() : ecranInitialisation());
    if (!App.session.cle) return racine.appendChild(ecranConnexion());
    if (App.session.utilisateur && App.session.utilisateur.mdpProvisoire) return racine.appendChild(ecranMotDePasseObligatoire());
    if (!App.session.formation && App.session.secondFacteurAEnregistrer && App.session.secondFacteurAEnregistrer()) return racine.appendChild(ecranSecondFacteur());
    racine.appendChild(ecranApplication());
    vueAffichee = null;
    rendreContenu();   // une fois la page insérée dans le document
  }

  /** Logo de l'établissement : réglage du coffre, ou dernier connu sur ce poste (écran de connexion). */
  function logoEtablissement() {
    var s = App.session;
    if (s && s.etat && s.etat.config) return M.optionsAffichage(s.etat.config).logo;
    return accueilPoste().logo || '';
  }
  /** Contact, consigne et logo de l'établissement retenus sur le poste (affichés avant la connexion, le coffre étant chiffré). */
  function cleAccueil() { return 'sic-accueil:' + ((App.dossier && App.dossier.nom) || ''); }
  function accueilPoste() { try { return JSON.parse(localStorage.getItem(cleAccueil()) || '{}') || {}; } catch (e) { return {}; } }
  function retenirAccueil() {
    var s = App.session; if (!s || !s.etat || s.formation) return;
    var a = M.optionsAffichage(s.etat.config);
    try { localStorage.setItem(cleAccueil(), JSON.stringify({ contact: a.contact, consigne: a.consigne, logo: a.logo })); } catch (e) { /* stockage plein ou indisponible */ }
  }
  function blocAccueil() {
    var a = accueilPoste();
    if (!a.contact && !a.consigne) return null;
    return h('div', { class: 'accueil-etab' },
      a.consigne ? h('p', { class: 'consigne' }, multiligne(a.consigne)) : null,
      a.contact ? h('p', {}, h('b', { text: 'En cas de difficulté : ' }), multiligne(a.contact)) : null);
  }
  function multiligne(t) { var l = String(t).split('\n'); return l.map(function (x, i) { return [x, i < l.length - 1 ? h('br') : null]; }); }

  function marque(sousTitre) {
    return h('div', { class: 'marque' },
      logoEtablissement() ? h('img', { class: 'logo-etab', src: logoEtablissement(), alt: '' }) : h('img', { class: 'logo', src: 'img/icone-256.png', alt: '' }),
      h('div', {}, h('b', { text: 'Tessera Santé' }), h('small', { text: sousTitre || ('Version ' + SIC.VERSION) })));
  }

  /** Essais de l'outil avant la connexion (0.156.0) : écran chargé avec la suite (ui-essais.js). */
  function boutonEssais() {
    return h('button', { class: 'btn lien', type: 'button', onclick: async function (ev) {
      var b = ev.currentTarget; b.disabled = true;
      try { await SIC.chargement.pret(); await SIC.ui.essais.modale(); } catch (e) { SIC.ui.alerte(e.message); } finally { b.disabled = false; }
    } }, 'Essais de l’outil sur ce poste');
  }

  // ---------------------------------------------------------------- Accueil
  function ecranAccueil() {
    var zoneErr = h('div');
    if (App.message) { zoneErr.appendChild(h('div', { class: 'info', text: App.message })); App.message = null; }
    var pile = h('div', { class: 'pile' });
    var carte = h('div', { class: 'carte' }, marque(), h('p', { text: 'Les données restent dans un dossier du réseau de l’établissement, chiffrées sur ce poste avant d’y être écrites. Rien n’est envoyé sur Internet.' }), zoneErr, pile);

    async function ouvrir(fn) {
      try { App.dossier = await fn(); await App.dossier.verifierDonneesFixees(); await demarrerSession(); }
      catch (e) { if (e.name !== 'AbortError') erreurDans(zoneErr, e); }
    }
    SIC.Dossier.miroirPoste('local').then(function (local) {
      if (!local) return;
      pile.appendChild(h('div', { class: 'separateur', text: 'panne du réseau' }));
      pile.appendChild(h('button', { class: 'btn', title: 'Copie locale des données de ce poste, tenue à jour toutes les 10 minutes', onclick: function () { ouvrir(SIC.Dossier.ouvrirLocal); } }, 'Travailler hors réseau (copie locale de ce poste)'));
    }).catch(function () {});
    Promise.all([SIC.Dossier.precedent(), SIC.Dossier.lireVerrou().catch(function () { return null; })]).then(function (r) {
      var prec = r[0];
      if (prec && !((r[1] || SIC.Dossier.donneesFixees()) && prec.mode === 'demo')) {
        pile.insertBefore(h('button', { class: 'btn primaire', onclick: function () { ouvrir(function () { return SIC.Dossier.rouvrir(prec); }); } }, 'Reprendre : ' + prec.nom), pile.firstChild);
        pile.insertBefore(h('div', { class: 'separateur', text: 'ou' }), pile.children[1]);
      }
    });
    var reseauOk = !!window.showDirectoryPicker;
    var zoneChoix = h('div', { class: 'pile' });
    pile.appendChild(zoneChoix);
    function choixLibres() {
      vider(zoneChoix);
      zoneChoix.appendChild(h('button', { class: 'btn' + (reseauOk ? ' primaire' : ''), disabled: !reseauOk, onclick: function () { ouvrir(SIC.Dossier.choisirReseau); } }, 'Ouvrir le dossier réseau du service…'));
      if (!reseauOk) zoneChoix.appendChild(h('small', { text: 'L’ouverture d’un dossier réseau nécessite Edge ou Chrome à jour.' }));
      zoneChoix.appendChild(h('button', { class: 'btn', onclick: function () { ouvrir(SIC.Dossier.demo); } }, 'Mode démonstration (données fictives)'));
    }
    // Choix du dossier bloqué par l'établissement : seules les mêmes données s'ouvrent sans administrateur,
    // ni autre dossier ni mode démonstration (rien n'est proposé avant de savoir si le poste est bloqué)
    // Dossier des données fixé par le service informatique (script de mise à jour, 26 novembre 2026) : ces données seules
    var fixe = SIC.Dossier.donneesFixees();
    if (fixe) {
      zoneChoix.appendChild(h('div', { class: 'info', text: 'Données de l’établissement fixées par le service informatique' + (fixe.chemin ? ' : « ' + fixe.chemin + ' »' : '') + '. Désignez ce dossier une fois sur ce poste : Tessera s’en souvient ensuite.' }));
      // Le navigateur n'ouvre pas un chemin de lui-même : l'agent le colle dans la fenêtre de choix (0.142.0)
      if (fixe.chemin) {
        zoneChoix.appendChild(h('button', { class: 'btn', type: 'button', onclick: async function () {
          try { await navigator.clipboard.writeText(fixe.chemin); toast('Chemin copié : collez-le dans la fenêtre de choix du dossier.'); }
          catch (e) { await SIC.ui.demander('Copiez ce chemin :', fixe.chemin); }
        } }, '1. Copier le chemin'));
        zoneChoix.appendChild(h('small', { text: 'Dans la fenêtre qui s’ouvre ensuite, collez le chemin dans le champ « Dossier », puis validez.' }));
      }
      zoneChoix.appendChild(h('button', { class: 'btn primaire', disabled: !reseauOk, onclick: function () { ouvrir(SIC.Dossier.choisirReseau); } }, (fixe.chemin ? '2. ' : '') + 'Ouvrir le dossier des données…'));
      zoneChoix.appendChild(h('button', { class: 'btn', disabled: !reseauOk, title: 'Dossier de secours, nouvel emplacement après un déplacement : les mêmes données seulement', onclick: function () { ouvrir(SIC.ui.verrou.ouvrirMemesDonnees); } }, 'Ouvrir une autre copie de ces données…'));
      if (!reseauOk) zoneChoix.appendChild(h('small', { text: 'L’ouverture d’un dossier réseau nécessite Edge ou Chrome à jour.' }));
    }
    if (!fixe) SIC.Dossier.lireVerrou().catch(function () { return null; }).then(function (v) {
      if (!v) { choixLibres(); astuce.hidden = false; return; }
      vider(zoneChoix);
      zoneChoix.appendChild(h('div', { class: 'info', text: 'Choix du dossier bloqué sur ce poste : données de « ' + v.nom + ' ».' }));
      zoneChoix.appendChild(h('button', { class: 'btn', disabled: !reseauOk, title: 'Dossier de secours, nouveau dossier après un déplacement…', onclick: function () { ouvrir(SIC.ui.verrou.ouvrirMemesDonnees); } }, 'Ouvrir un autre dossier de ces mêmes données…'));
      zoneChoix.appendChild(h('button', { class: 'btn lien', onclick: async function () {
        erreurDans(zoneErr, null);
        try { if (await SIC.ui.verrou.debloquer('Pour ouvrir d’autres données ou le mode démonstration.')) choixLibres(); }
        catch (e) { if (e.name !== 'AbortError') erreurDans(zoneErr, e); }
      } }, 'Débloquer le choix du dossier (administrateur)…'));
    }).catch(function () {});
    var astuce = h('small', { hidden: true, text: location.protocol === 'file:' ? 'Application ouverte depuis un fichier : les clés de sécurité (YubiKey) ne sont pas disponibles dans ce mode.' : 'Astuce démonstration : ouvrez un second onglet pour simuler un autre poste et observer la saisie simultanée.' });
    pile.appendChild(astuce);
    pile.appendChild(SIC.ui.horsReseau.boutonInstaller('btn lien'));
    pile.appendChild(boutonEssais());
    return h('div', { class: 'ecran' }, carte);
  }

  async function demarrerSession() {
    App.session = new SIC.Session(App.dossier);
    App.session.sur(function (s, info) { if (info && info.source === 'verrou') { verrouiller(info.message); return; } if (App.session.cle) apresNotification(info); });
    await App.session.chargerCoffre();
    App.anomalie = App.session.coffre ? null : await App.dossier.anomalie();
    App.deplacement = null; App.secours = false;
    if (App.dossier.mode === 'reseau') {
      // Deux lectures indépendantes faites en même temps (0.116.0)
      var lu = await Promise.all([
        App.dossier.lireDeplacement().catch(function () { return null; }),   // lecture impossible
        App.dossier.lireEtatMiroir().catch(function () { return null; })]);
      App.deplacement = lu[0] || null;
      var em = lu[1]; App.secours = em && em.role === 'secours' ? (em.type || 'serveur') : false; App.session.posteLocal = App.secours === 'local' ? em.id || '' : ''; App.copieServices = em && Array.isArray(em.services) ? em.services.length : 0;
    }
    rendre();
  }

  /** Dossier sans coffre mais contenant des saisies : jamais proposé à l'initialisation. */
  function ecranAnomalie() {
    var formation = App.anomalie === 'formation';
    return h('div', { class: 'ecran' }, h('div', { class: 'carte' }, marque(App.dossier.nom),
      h('h1', { text: formation ? 'Ce dossier est un jeu de formation' : App.anomalie === 'coffre-illisible' ? 'Coffre illisible' : 'Coffre introuvable' }),
      h('div', { class: 'erreur', text: formation
        ? 'Vous avez ouvert le sous-dossier « formation », qui contient le jeu de données fictives. Ouvrez le dossier principal (le dossier parent) ; le mode formation se choisit ensuite à la connexion.'
        : (App.anomalie === 'coffre-illisible' ? 'Le fichier coffre.json de ce dossier est abîmé' : 'Ce dossier contient des saisies mais pas de fichier coffre.json') + ' : sans coffre, les données ne peuvent pas être lues. Ne réinitialisez pas ce dossier. Restaurez une version précédente du coffre ci-dessous, ou la copie sous scellé ; à défaut, faites restaurer coffre.json depuis la sauvegarde par le service informatique (voir les procédures de secours).' }),
      formation ? null : SIC.ui.sauvegarde.blocRestaurationCoffre(demarrerSession),
      h('div', { class: 'actions' }, h('button', { class: 'btn' + (formation ? ' primaire' : ''), onclick: changerDossier }, 'Choisir un autre dossier'))));
  }

  // ---------------------------------------------------------------- Initialisation
  function ecranInitialisation() {
    var zoneErr = h('div');
    var nom = h('input', { type: 'text', required: true, autocomplete: 'name', placeholder: 'Prénom NOM' });
    var login = h('input', { type: 'text', required: true, autocomplete: 'username', placeholder: 'ex. prenom.nom' });
    var mdp = h('input', { type: 'password', required: true, autocomplete: 'new-password' });
    var mdp2 = h('input', { type: 'password', required: true, autocomplete: 'new-password' });
    var demo = h('input', { type: 'checkbox', checked: App.dossier.mode === 'demo' });
    var bouton = h('button', { class: 'btn primaire', type: 'submit' }, 'Initialiser le dossier');
    var form = h('form', { class: 'pile', onsubmit: async function (ev) {
      ev.preventDefault(); erreurDans(zoneErr, null);
      try {
        SIC.motsDePasse.verifier(mdp.value, { login: login.value, nom: nom.value });
        if (mdp.value !== mdp2.value) throw new Error('Les deux mots de passe ne correspondent pas.');
        bouton.disabled = true;
        await outilCharge(bouton);   // écrans des modules (0.117.0 ; jeu de démonstration chargé à la demande, 0.127.0)
        bouton.textContent = 'Chiffrement en cours…';
        var code = await App.session.initialiser({ nom: nom.value, login: login.value, motDePasse: mdp.value });
        if (demo.checked) { bouton.textContent = 'Chargement des données fictives…'; await SIC.chargement.demo(); await SIC.chargerDemo(App.session); }
        afficherCodeSecours(code, true);
      } catch (e) { bouton.disabled = false; bouton.textContent = 'Initialiser le dossier'; erreurDans(zoneErr, e); }
    } },
      h('h1', { text: 'Initialiser le dossier' }),
      h('p', { class: 'muted', text: 'Dossier : ' + App.dossier.nom + '. Ce compte sera cadre de santé et administrateur ; les deux rôles pourront être séparés ensuite.' }),
      zoneErr,
      h('div', { class: 'grille-2' }, h('label', {}, 'Nom affiché', nom), h('label', {}, 'Identifiant', login)),
      h('div', { class: 'grille-2' }, h('label', {}, 'Mot de passe', mdp), h('label', {}, 'Confirmation', mdp2)),
      h('small', { class: 'muted', text: SIC.motsDePasse.consigne() }),
      h('label', { class: 'case' }, demo, h('span', {}, 'Charger des données fictives de démonstration')),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: changerDossier }, 'Changer de dossier'), bouton));
    return h('div', { class: 'ecran' }, h('div', { class: 'carte' }, marque(), form, SIC.ui.sauvegarde.blocRestaurationCopie(demarrerSession)));
  }

  function afficherCodeSecours(code, premiere) {
    vider(racine);
    var ok = h('input', { type: 'checkbox' });
    var suite = h('button', { class: 'btn primaire', disabled: true, onclick: function () { demarrerMinuteurs(); rendre(); } }, 'Continuer');
    ok.addEventListener('change', function () { suite.disabled = !ok.checked; });
    racine.appendChild(h('div', { class: 'ecran' }, h('div', { class: 'carte' }, marque(),
      h('h1', { text: premiere ? 'Code de secours' : 'Nouveau code de secours' }),
      h('p', { text: 'Ce code permet de récupérer les données si tous les mots de passe et clés de sécurité sont perdus. Il ne sera plus jamais affiché.' }),
      h('div', { class: 'code-secours', text: code }),
      h('p', { class: 'muted', text: 'Imprimez-le ou recopiez-le, puis conservez-le sous enveloppe scellée au coffre. Sans lui, une perte de tous les moyens de déblocage rendrait les données définitivement illisibles.' }),
      h('label', { class: 'case' }, ok, h('span', { text: 'J’ai noté le code de secours et je le conserve en lieu sûr.' })),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: function () { imprimerPage(); } }, 'Imprimer'), suite))));
  }

  // ---------------------------------------------------------------- Connexion
  function ecranConnexion() {
    var zoneErr = h('div');
    if (App.message) { zoneErr.appendChild(h('div', { class: 'info', text: App.message })); App.message = null; }
    var login = h('input', { type: 'text', required: true, autocomplete: 'username' });
    var mdp = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
    var bouton = h('button', { class: 'btn primaire', type: 'submit' }, 'Se connecter');
    var choix = SIC.ui.formation.choixConnexion();
    async function apres(jeu) {
      await outilCharge(bouton);   // écrans des modules chargés pendant la saisie du mot de passe (0.117.0)
      if (SIC.ui.connexions) await SIC.ui.connexions.inscrire();   // historique des connexions (0.158.0), s'il est activé
      await SIC.ui.formation.appliquerChoix(jeu);   // données réelles ou mode formation
      // Modules de l'établissement approuvés (0.115.0) : chargés après la connexion, empreintes vérifiées
      if (SIC.ui.modulesInstalles) await SIC.ui.modulesInstalles.chargerApresConnexion();
      demarrerMinuteurs(); rendre();
      if (App.session && App.session.chronoFin) App.session.chronoFin();   // chronomètre de l'ouverture (0.116.0)
    }
    var form = h('form', { class: 'pile', onsubmit: async function (ev) {
      ev.preventDefault(); erreurDans(zoneErr, null); bouton.disabled = true; bouton.textContent = 'Déverrouillage…';
      try { await App.session.connexionMotDePasse(login.value, mdp.value); App.mdpProvisoireSaisi = mdp.value; await apres(choix.valeur()); }
      catch (e) { bouton.disabled = false; bouton.textContent = 'Se connecter'; erreurDans(zoneErr, e); }
    } }, h('label', {}, 'Identifiant', login), h('label', {}, 'Mot de passe', mdp), choix, bouton);

    var cles = App.session.coffre.emballages.filter(function (e) { return e.methode === 'cle'; });
    var autres = h('div', { class: 'pile' });
    if (cles.length) {
      var dispo = C.webauthnDisponible();
      autres.appendChild(h('button', { class: 'btn', disabled: !dispo, onclick: async function () {
        erreurDans(zoneErr, null);
        try { await App.session.connexionCleSecurite(); await apres(choix.valeur()); } catch (e) { erreurDans(zoneErr, e); }
      } }, 'Déverrouiller avec une clé de sécurité'));
      if (!dispo) autres.appendChild(h('small', { text: 'Clé de sécurité indisponible : la page doit être servie en HTTPS.' }));
    }
    var code = h('input', { type: 'text', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off' });
    var blocCode = h('div', { class: 'pile', hidden: true }, h('label', {}, 'Code de secours', code),
      h('button', { class: 'btn', onclick: async function () {
        erreurDans(zoneErr, null);
        try { await App.session.connexionCodeSecours(code.value); App.onglet = 'admin'; await apres('reel'); } catch (e) { erreurDans(zoneErr, e); }
      } }, 'Déverrouiller avec le code de secours'));
    autres.appendChild(h('button', { class: 'btn lien', onclick: function () { blocCode.hidden = !blocCode.hidden; } }, 'Mot de passe perdu ? Utiliser le code de secours'));
    autres.appendChild(blocCode);

    return h('div', { class: 'ecran-pile' }, h('div', { class: 'ecran' }, h('div', { class: 'carte' }, marque(App.dossier.nom), blocAccueil(), zoneErr, form,
      h('div', { class: 'separateur', text: 'secours' }), autres,
      h('div', { class: 'actions' }, SIC.ui.horsReseau.boutonInstaller('btn lien'), boutonEssais(), h('button', { class: 'btn lien', onclick: changerDossier }, 'Changer de dossier')))));
  }

  /** Première connexion ou mot de passe réinitialisé : changement obligatoire avant tout accès. */
  function ecranMotDePasseObligatoire() {
    var zoneErr = h('div');
    var a = h('input', { type: 'password', required: true, autocomplete: 'new-password' });
    var b = h('input', { type: 'password', required: true, autocomplete: 'new-password' });
    var bouton = h('button', { class: 'btn primaire', type: 'submit' }, 'Enregistrer et continuer');
    var form = h('form', { class: 'pile', onsubmit: async function (ev) {
      ev.preventDefault(); erreurDans(zoneErr, null);
      try {
        verifierNouveauMotDePasse(a.value, b.value);
        if (App.mdpProvisoireSaisi && a.value === App.mdpProvisoireSaisi) throw new Error('Choisissez un mot de passe différent du mot de passe provisoire.');
        bouton.disabled = true; bouton.textContent = 'Chiffrement en cours…';
        await App.session.changerMonMotDePasse(a.value);
        App.mdpProvisoireSaisi = null;
        toast('Mot de passe enregistré.');
        rendre();
      } catch (e) { bouton.disabled = false; bouton.textContent = 'Enregistrer et continuer'; erreurDans(zoneErr, e); }
    } },
      h('h1', { text: 'Choisissez votre mot de passe' }),
      h('p', { text: 'Bonjour ' + App.session.utilisateur.nom + '. Vous vous êtes connecté avec un mot de passe provisoire : vous devez le remplacer par un mot de passe personnel avant de continuer.' }),
      zoneErr,
      h('label', {}, 'Nouveau mot de passe', a),
      h('label', {}, 'Confirmation', b),
      h('small', { class: 'muted', text: consigneMotDePasse() + ' Conseil : une phrase facile à retenir, de sept mots ou plus. Ne la notez pas près du poste.' }),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function () { App.mdpProvisoireSaisi = null; verrouiller(); } }, 'Se déconnecter'), bouton));
    setTimeout(function () { a.focus(); }, 30);
    return h('div', { class: 'ecran-pile' }, SIC.ui.formation.bandeau(), h('div', { class: 'ecran' }, h('div', { class: 'carte' }, marque(etablissement() || App.dossier.nom), form)));
  }

  /** Règle des mots de passe de l'établissement (0.75.0) : consigne affichée, contrôle d'un nouveau mot de passe. */
  function regleMotDePasse() { var s = App.session; return s && s.politiqueConnexion ? s.politiqueConnexion().regleMdp : 'renforcee'; }
  function consigneMotDePasse() { return SIC.motsDePasse.consigne(regleMotDePasse()); }
  function verifierNouveauMotDePasse(a, b, compte) {
    var u = compte || App.session.utilisateur || {};
    SIC.motsDePasse.verifier(a, { login: u.login, nom: u.nom, etablissement: App.session.etat ? etablissement() : '' }, regleMotDePasse());
    if (b !== undefined && a !== b) throw new Error('Les deux saisies diffèrent.');
  }

  /**
   * Second facteur exigé pour le rôle de l'agent (0.75.0) : il associe une clé de sécurité à son mot de passe avant tout
   * accès. La connexion demandera ensuite la clé, puis le mot de passe.
   */
  function ecranSecondFacteur() {
    var zoneErr = h('div'), s = App.session, dispo = C.webauthnDisponible();
    var mdp = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
    var lib = h('input', { type: 'text', maxlength: 60, value: 'Clé de sécurité' });
    var bouton = h('button', { class: 'btn primaire', type: 'submit', disabled: !dispo }, 'Enregistrer ma clé et continuer');
    var form = h('form', { class: 'pile', onsubmit: async function (ev) {
      ev.preventDefault(); erreurDans(zoneErr, null);
      try {
        if (!mdp.value) throw new Error('Saisissez votre mot de passe.');
        bouton.disabled = true; bouton.textContent = 'Présentez votre clé…';
        await s.activerSecondFacteur(mdp.value, lib.value.trim() || 'Clé de sécurité');
        toast('Clé de sécurité associée à votre mot de passe.');
        rendre();
      } catch (e) { bouton.disabled = false; bouton.textContent = 'Enregistrer ma clé et continuer'; erreurDans(zoneErr, e); }
    } },
      h('h1', { text: 'Associez une clé de sécurité' }),
      h('p', { text: 'Bonjour ' + s.utilisateur.nom + '. L’établissement demande, pour votre rôle, une connexion par le mot de passe et une clé de sécurité (YubiKey ou équivalent). Branchez votre clé, puis saisissez votre mot de passe : la clé vous sera demandée à chaque connexion' + (s.politiqueConnexion().codeCle ? ', avec son code' : '') + '.' }),
      dispo ? null : h('div', { class: 'alerte', text: 'Les clés de sécurité nécessitent une page servie en HTTPS : ouvrez l’outil par son adresse habituelle, ou adressez-vous à l’administrateur.' }),
      zoneErr,
      h('label', {}, 'Votre mot de passe', mdp),
      h('label', {}, 'Nom de la clé (pour la reconnaître)', lib),
      h('small', { class: 'muted', text: 'Clé perdue ou oubliée : l’administrateur réinitialise votre mot de passe ; vous associerez une nouvelle clé à la connexion suivante.' }),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function () { verrouiller(); } }, 'Se déconnecter'), bouton));
    setTimeout(function () { mdp.focus(); }, 30);
    return h('div', { class: 'ecran-pile' }, SIC.ui.formation.bandeau(), h('div', { class: 'ecran' }, h('div', { class: 'carte' }, marque(App.session.etat ? etablissement() || App.dossier.nom : App.dossier.nom), form)));
  }

  /**
   * Ouverture de l'outil : si ce poste a déjà un dossier réseau dont l'accès est encore accordé par le navigateur,
   * il est rouvert directement (invite de connexion) ; sinon, écran d'accueil (« Reprendre » demande l'accès).
   */
  /**
   * Chronomètre du chargement de l'outil (0.116.0) : page reçue, scripts exécutés (début de `demarrer`), premier écran
   * affiché ; nombre de fichiers chargés et part servie par le cache du poste. Affiché dans « À propos ».
   */
  function debutDemarrage() {
    var c = { scripts: SIC.Session.horloge(), page: null, ecran: null, fichiers: 0, enCache: null };
    try {
      var nav = performance.getEntriesByType('navigation')[0];
      if (nav) c.page = nav.responseEnd;
      var res = performance.getEntriesByType('resource').filter(function (r) { return r.initiatorType === 'script' || r.initiatorType === 'link'; });
      c.fichiers = res.length;
      // Fichier venu d'un cache (navigateur ou outil gardé hors réseau) : rien de transféré sur le réseau
      c.enCache = res.filter(function (r) { return r.transferSize === 0 && r.decodedBodySize > 0; }).length;
    } catch (e) { /* mesures indisponibles dans ce navigateur */ }
    App.chronoDemarrage = c;
  }
  function finDemarrage() {
    var c = App.chronoDemarrage; if (c && c.ecran == null) c.ecran = SIC.Session.horloge();
    // Reste de l'outil (écrans des modules, démonstration) chargé une fois le premier écran affiché (0.117.0)
    if (SIC.chargement) SIC.chargement.lancer().catch(function (e) { App.message = e.message; if (!(App.session && App.session.cle)) rendre(); });
  }
  /**
   * Attend la fin du chargement de l'outil avant la connexion ou l'initialisation d'un dossier (0.117.0) ; le bouton
   * l'indique si l'agent a été plus rapide que le chargement.
   */
  async function outilCharge(bouton) {
    if (!SIC.chargement) return;
    var p = SIC.chargement.lancer();
    if (bouton && !SIC.chargement.etat().fin) bouton.textContent = 'Chargement de l’outil…';
    await p;
  }

  async function demarrer() {
    debutDemarrage();
    try { await ouvrirPrecedent(); } finally { finDemarrage(); }
  }
  async function ouvrirPrecedent() {
    var prec = null;
    try { prec = await SIC.Dossier.precedent(); } catch (e) { prec = null; }
    if (prec && prec.mode === 'reseau' && prec.handle && prec.handle.queryPermission) {
      try {
        if ((await prec.handle.queryPermission({ mode: 'readwrite' })) === 'granted') {
          App.dossier = await SIC.Dossier.rouvrir(prec);
          await demarrerSession();
          return;
        }
      } catch (e) {
        App.dossier = null; App.session = null;
        App.message = 'Le dossier « ' + prec.nom + ' » est inaccessible pour le moment (réseau ou partage indisponible). ' + (e && e.message ? '(' + e.message + ')' : '');
      }
    }
    rendre();
  }

  async function changerDossier() {
    arreterMinuteurs();
    if (App.session && App.session.ecrireConsultations) { try { await App.session.ecrireConsultations(); } catch (e) { /* traces perdues si le partage est indisponible */ } }
    if (App.session && App.session.connexionTracee) { try { await App.session.tracerDeconnexion(); } catch (e) { /* heure de fin inconnue */ } }
    if (App.session) App.session.verrouiller();
    // La copie locale n'a jamais remplacé le dossier habituel retenu ; un poste au choix bloqué garde aussi son dossier (« Reprendre »)
    if (App.secours !== 'local' && !(await SIC.Dossier.lireVerrou())) await SIC.Dossier.oublier();
    App.secours = false;
    App.dossier = null; App.session = null;
    rendre();
  }

  function verrouiller(message) {
    retenirAccueil();
    arreterMinuteurs();
    var s = App.session;
    function fin() { s.verrouiller(); App.message = message || null; rendre(); }
    // Traces en attente des consultations (0.101.0) et heure de fin de la connexion (0.158.0) écrites avant l'effacement des clés
    var ecritures = [];
    if (s.consultationsEnAttente && s.consultationsEnAttente.length && s.ecrireConsultations) ecritures.push(s.ecrireConsultations().catch(function () { /* perdues si le partage est indisponible */ }));
    if (s.connexionTracee && SIC.connexions.options(config()).fin) ecritures.push(s.tracerDeconnexion().catch(function () { /* heure de fin inconnue */ }));
    if (ecritures.length) Promise.all(ecritures).then(fin);
    else fin();
  }

  // ---------------------------------------------------------------- Minuteurs
  // ---------------------------------------------------------------- Exports
  function telechargerOctets(nom, octets, type) {
    if (/\.csv$/i.test(nom) && SIC.csv) octets = SIC.csv.neutraliserOctets(typeof octets === 'string' ? new TextEncoder().encode(octets) : octets);
    var a = h('a', { href: URL.createObjectURL(new Blob([octets], { type: type || 'application/octet-stream' })), download: nom });
    document.body.appendChild(a); a.click(); a.remove();
  }
  /**
   * Enregistre un export dans le dossier des exports (Administration → Sauvegardes et exports) ;
   * en cas d'échec (droits du partage…), le fichier est téléchargé sur le poste, avec un avertissement.
   */
  async function exporter(categorie, nom, contenu, type, options) {
    // Tableau trié à l'écran (0.26.0) : l'agent choisit l'ordre des lignes du CSV, si la colonne triée y figure
    if (typeof contenu === 'string' && /\.csv$/i.test(nom) && App.trisActifs.length && SIC.tri.enteteCsv(SIC.tri.lireCsv(contenu), App.trisActifs[0].titre)) {
      var ordre = await choisirOrdre('Exporter');
      if (!ordre) return null;
      if (ordre === 'ecran') contenu = SIC.tri.ordonnerCsv(contenu, App.trisActifs[0]);
    }
    // CSV : désignation du juge de l'établissement (constat J1), cellules neutralisées contre l'injection de formule (S7)
    if (typeof contenu === 'string' && /\.csv$/i.test(nom)) contenu = SIC.csv.neutraliser(affiche(contenu));
    var octets = typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu;
    try {
      var chemin = await App.session.exporter(categorie, nom, octets, options);
      toast('Enregistré dans le dossier des exports : ' + chemin + ' (bouton « Exports » en haut de l’écran).');
      return chemin;
    } catch (e) {
      telechargerOctets(nom, octets, type);
      toast('Dossier des exports inaccessible (' + (e.message || e) + ') : fichier téléchargé sur ce poste, à ranger sur le réseau de l’établissement.');
      return null;
    }
  }
  var LIB_CATEGORIES_EXPORT = { comptes: 'Comptes créés', decomptes: 'Décomptes JLD', registres: 'Registres', statistiques: 'Statistiques', graphiques: 'Graphiques', communication: 'Registre pour communication', patients: 'Droit d’accès', archives: 'Archives annuelles', reglages: 'Réglages', agenda: 'Agendas exportés (.ics)' };
  function typeFichier(nom) { return /\.pdf$/i.test(nom) ? 'application/pdf' : /\.csv$/i.test(nom) ? 'text/csv;charset=utf-8' : /\.json$/i.test(nom) ? 'application/json' : /\.ics$/i.test(nom) ? 'text/calendar;charset=utf-8' : 'application/octet-stream'; }
  function taille(o) { return o < 1024 ? o + ' o' : o < 1048576 ? Math.round(o / 1024) + ' Ko' : (o / 1048576).toFixed(1).replace('.', ',') + ' Mo'; }

  /** Raccourci Windows (.url) vers un dossier réseau : à garder sur le bureau, il ouvre l'Explorateur sur ce dossier. */
  function urlFichier(cheminWindows) {
    var c = cheminWindows.replace(/\\/g, '/');
    var url = /^\/\//.test(c) ? 'file:' + c : 'file:///' + c;
    return url.split('/').map(function (x, i) { return i < 1 || /:$/.test(x) ? x : encodeURIComponent(x).replace(/%24/g, '$'); }).join('/');
  }

  /** Dossiers d'exports visibles par l'agent : ses services ; « Etablissement » si son rôle couvre plusieurs services. */
  function dossiersExportsVisibles() {
    var s = App.session, tous = droits().voitTousServices(s.roles(), config());
    var vis = {};
    (tous ? tousServices() : services()).forEach(function (x) { vis[X.dossierExportService(x.code)] = x.libelle; });
    if (tous || s.peut('STATS') || s.peut('EXPORT_PATIENT') || s.peut('CONFIG')) vis[X.DOSSIER_ETABLISSEMENT] = 'Établissement (plusieurs services)';
    return { libelles: vis, tous: tous };
  }

  /** Fenêtre « Exports » : fichiers du dossier des exports (services de l'agent), à ouvrir, télécharger ou (administrateur) supprimer. */
  function modaleExports() {
    var s = App.session, zone = h('div', { class: 'pile' }, h('div', { class: 'muted', text: 'Lecture du dossier des exports…' }));
    var vis = dossiersExportsVisibles();
    var filtreSv = h('select', { 'aria-label': 'Service', class: 'champ-moyen' }, h('option', { value: '', text: 'Tous mes services' }), Object.keys(vis.libelles).map(function (k) { return h('option', { value: k, text: vis.libelles[k], selected: App.service !== '*' && X.dossierExportService(App.service) === k }); }));
    var filtre = h('select', { 'aria-label': 'Catégorie', class: 'champ-moyen' }, h('option', { value: '', text: 'Toutes les catégories' }), Object.keys(LIB_CATEGORIES_EXPORT).map(function (k) { return h('option', { value: k, text: LIB_CATEGORIES_EXPORT[k] }); }));
    var cherche = h('input', { type: 'search', placeholder: 'Rechercher un fichier', class: 'champ-moyen' });
    var zoneChemin = h('div', { class: 'pile' });
    var liste = [];
    /** Service et catégorie d'un fichier : exports/<service>/<catégorie>/fichier ; ancien rangement exports/<catégorie>/fichier. */
    function parts(f) {
      var p = f.categorie.split('/');
      if (p.length >= 2) return { service: p[0], categorie: p[1] };
      return { service: '', categorie: p[0] };   // ancien rangement, sans service
    }
    function majChemin() {
      vider(zoneChemin);
      var sous = filtreSv.value ? [filtreSv.value] : [];
      var chemin = X.cheminWindowsExports(config(), sous);
      if (!chemin) {
        zoneChemin.appendChild(h('small', { class: 'muted', text: s.peut('CONFIG') ? 'Pour proposer un accès direct au dossier depuis Windows, renseignez le chemin réseau du dossier des données (Administration → Sauvegardes et exports → Dossier des exports).' : 'Accès direct au dossier depuis Windows : demandez à l’administrateur de renseigner le chemin réseau.' }));
        return;
      }
      var nomRaccourci = 'Exports isolement-contention' + (filtreSv.value ? ' - ' + filtreSv.value : '');
      zoneChemin.appendChild(h('div', { class: 'recap' },
        h('div', {}, 'Dossier Windows : ', h('span', { class: 'mono', text: chemin })),
        h('div', { class: 'actions gauche' },
          h('button', { class: 'btn petit', type: 'button', onclick: async function () {
            try { await navigator.clipboard.writeText(chemin); toast('Chemin copié : collez-le dans la barre d’adresse de l’Explorateur Windows.'); }
            catch (e) { await SIC.ui.demander('Copiez ce chemin :', chemin); }
          } }, 'Copier le chemin'),
          location.protocol === 'file:' ? h('a', { class: 'btn petit', href: urlFichier(chemin), target: '_blank' }, 'Ouvrir le dossier') : null),
        // Raccourci créé par Windows : un fichier .url téléchargé est bloqué par Edge et Chrome (type de fichier jugé dangereux).
        h('details', { class: 'pile' }, h('summary', { text: 'Créer un raccourci sur le bureau (une fois par poste)' }),
          h('ol', {},
            h('li', { text: 'Cliquez sur « Copier le chemin » ci-dessus.' }),
            h('li', { text: 'Sur le bureau Windows, clic droit → Nouveau → Raccourci.' }),
            h('li', { text: 'Collez le chemin (Ctrl + V) dans « Entrez l’emplacement de l’élément », puis cliquez sur Suivant.' }),
            h('li', { text: 'Nommez le raccourci « ' + nomRaccourci + ' », puis cliquez sur Terminer.' }))),
        h('small', { class: 'muted', text: 'Un navigateur ne peut pas ouvrir lui-même l’Explorateur Windows : copiez le chemin dans la barre d’adresse de l’Explorateur, ou créez une fois le raccourci sur le bureau. Le service informatique peut aussi déployer ce raccourci sur les postes par stratégie de groupe.' })));
    }
    function dessiner() {
      var q = cherche.value.trim().toLowerCase();
      var vus = liste.filter(function (f) {
        var x = parts(f);
        if (!(x.service ? vis.libelles[x.service] !== undefined : vis.tous)) return false;   // fichiers des autres services masqués
        return (!filtreSv.value || x.service === filtreSv.value) && (!filtre.value || x.categorie === filtre.value) && (!q || f.nom.toLowerCase().indexOf(q) >= 0);
      });
      vider(zone);
      if (!vus.length) { zone.appendChild(h('div', { class: 'vide', text: liste.length ? 'Aucun fichier ne correspond.' : 'Aucun export pour le moment.' })); return; }
      zone.appendChild(h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Enregistré le', 'Service', 'Catégorie', 'Fichier', 'Taille', ''].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, vus.slice(0, 300).map(function (f) {
          var x = parts(f);
          return h('tr', {},
            h('td', { class: 'nowrap', text: date(f.modifieLe) }),
            h('td', { text: x.service ? (vis.libelles[x.service] || x.service) : '—' }),
            h('td', { text: LIB_CATEGORIES_EXPORT[x.categorie] || x.categorie || '—' }),
            h('td', { class: 'mono', text: f.nom }),
            h('td', { class: 'nowrap', text: taille(f.taille) }),
            h('td', { class: 'actions-ligne' },
              /\.pdf$/i.test(f.nom) ? h('button', { class: 'btn petit', type: 'button', onclick: async function () {
                var w = window.open('', '_blank');
                try { var o = await s.lireExport(f.chemin); var url = URL.createObjectURL(new Blob([o], { type: 'application/pdf' })); if (w) w.location = url; else telechargerOctets(f.nom, o, 'application/pdf'); }
                catch (e) { if (w) w.close(); SIC.ui.alerte(e.message); }
              } }, 'Ouvrir') : null, ' ',
              h('button', { class: 'btn petit', type: 'button', title: 'Copie sur ce poste (à ne pas conserver hors du réseau de l’établissement)', onclick: async function () {
                try { telechargerOctets(f.nom, await s.lireExport(f.chemin), typeFichier(f.nom)); } catch (e) { SIC.ui.alerte(e.message); }
              } }, 'Télécharger'), ' ',
              s.peut('CONFIG') ? h('button', { class: 'btn petit danger', type: 'button', onclick: async function () {
                if (!await SIC.ui.confirmer('Supprimer définitivement « ' + f.nom + ' » du dossier des exports ? La suppression est tracée au journal.')) return;
                try { await s.supprimerExport(f.chemin); liste = liste.filter(function (y) { return y !== f; }); dessiner(); toast('Fichier supprimé.'); } catch (e) { SIC.ui.alerte(e.message); }
              } }, 'Supprimer') : null));
        })))));
      if (vus.length > 300) zone.appendChild(h('small', { class: 'muted', text: 'Affichage limité aux 300 fichiers les plus récents.' }));
    }
    filtreSv.addEventListener('change', function () { dessiner(); majChemin(); });
    filtre.addEventListener('change', dessiner); cherche.addEventListener('input', dessiner);
    majChemin();
    s.listerExports().then(function (l) { liste = l; dessiner(); }).catch(function (e) { vider(zone).appendChild(h('div', { class: 'erreur', text: e.message })); });
    var dossier = X.dossierExports(config()), nomDossier = App.dossier && App.dossier.handle && App.dossier.handle.name;
    modale('Exports', h('div', { class: 'pile' },
      X.optionsExports(config()).conservationJours ? h('p', { class: 'muted', text: 'Durée de conservation fixée par l’établissement : ' + X.optionsExports(config()).conservationJours + ' jours ; les fichiers plus anciens sont supprimés automatiquement.' }) : null,
      h('p', { class: 'muted', text: 'Les décomptes, registres, statistiques et autres exports sont enregistrés automatiquement dans le dossier « ' + dossier + ' »' + (nomDossier ? ' du dossier des données (« ' + nomDossier + ' »)' : '') + (App.session.formation ? ', jeu de formation' : '') + ', un sous-dossier par service. Vous voyez les fichiers de vos services. Ils contiennent des données nominatives : ne les copiez pas hors du réseau de l’établissement.' }),
      zoneChemin,
      h('div', { class: 'actions gauche' }, filtreSv, filtre, cherche),
      zone), [{ texte: 'Fermer' }], { large: true });
  }

  // ---------------------------------------------------------------- Thème clair / sombre
  /** Thème affiché : choix de l'agent (attribut data-theme) ou, à défaut, celui du système. */
  function themeActuel() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function appliquerTheme(t) {
    if (t !== 'light' && t !== 'dark') return;
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('sic-theme', t); } catch (e) { /* stockage indisponible */ }
    var b = document.getElementById('bouton-theme');
    if (b) majBoutonTheme(b);
  }
  function majBoutonTheme(b) {
    var sombre = themeActuel() === 'dark';
    b.textContent = sombre ? '☀ Clair' : '☾ Sombre';
    b.setAttribute('aria-pressed', sombre ? 'true' : 'false');
    b.title = sombre ? 'Passer à l’affichage clair (choix mémorisé pour votre compte)' : 'Passer à l’affichage sombre (choix mémorisé pour votre compte)';
  }
  function changerTheme() {
    var t = themeActuel() === 'dark' ? 'light' : 'dark';
    appliquerTheme(t);
    if (App.session && App.session.utilisateur) App.session.enregistrerPreference('theme', t).catch(function () { toast('Thème appliqué sur ce poste ; il n’a pas pu être enregistré pour votre compte.'); });
  }
  function boutonTheme() {
    var b = h('button', { id: 'bouton-theme', class: 'btn petit theme', type: 'button', onclick: changerTheme });
    majBoutonTheme(b);
    return b;
  }
  /** Après la connexion : thème enregistré pour l'agent (s'il en a choisi un). */
  function chargerPreferences() {
    var s = App.session;
    if (!s || !s.lirePreferences) return;
    s.lirePreferences().then(function (p) { if (p && p.theme) appliquerTheme(p.theme); if (p && p.affichage) appliquerAffichage(affichageActuel()); if (p && (p.tris || p.affichage)) rendreContenu(); }).catch(function () { /* thème du poste */ });
  }

  /** Purge automatique des exports (règle de l'administrateur), une fois par jour et par poste. */
  function purgeAutomatique() {
    var s = App.session;
    if (!s || !s.etat || !X.optionsExports(s.etat.config).conservationJours) return;
    var cle = 'sic-purge-exports' + (s.formation ? '-formation' : ''), jour = M.dateLocaleISO(Date.now());
    try { if (localStorage.getItem(cle) === jour) return; localStorage.setItem(cle, jour); } catch (e) { /* stockage indisponible : purge à chaque connexion */ }
    s.purgerExports().then(function (f) { if (f.length) toast(f.length + ' ancien(s) export(s) supprimé(s) selon la durée de conservation de l’établissement.'); }).catch(function () { /* nouvelle tentative au prochain jour */ });
  }

  function demarrerMinuteurs() {
    chargerPreferences();
    try { SIC.ui.verrou.appliquer(); } catch (e) { /* sans effet sur la session */ }
    try { SIC.ui.miroir.demarrer(); } catch (e) { /* sans effet sur la session */ }
    try { if (SIC.ui.postes) SIC.ui.postes.demarrer(); } catch (e) { /* sans effet sur la session */ }
    retenirAccueil();
    setTimeout(purgeAutomatique, 4000);
    setTimeout(function () { if (SIC.ui.documents && App.session && App.session.cle && !App.session.apercu && App.session.ouvert('documents')) SIC.ui.documents.effacementAutomatique().then(function (n) { if (n) toast(n + ' document(s) de la corbeille effacé(s) définitivement (durée de la corbeille écoulée).'); }).catch(function () {}); if (SIC.ui.documents && App.session && App.session.cle && App.session.ouvert('documents')) SIC.ui.documents.transfertsAutomatiques().then(function (n) { if (n) toast(n + ' document(s) d’un compte retiré transféré(s) au cadre de ses services.'); }).catch(function () {}); }, 6000);
    arreterMinuteurs();
    App.derniereActivite = Date.now();
    App.minuteurs.push(setInterval(function () {
      if (App.session && App.session.cle && document.visibilityState === 'visible') App.session.synchroniser({ fond: true }).catch(function () {});
    }, 5000));
    try { if (SIC.ui.synchroCaldav) SIC.ui.synchroCaldav.demarrer(App.minuteurs); } catch (e) { /* sans effet sur la session */ }   // agenda de la messagerie (24 novembre 2026)
    setTimeout(function () { SIC.ui.sauvegarde.controler(); }, 1500);   // contrôle d'intégrité à la connexion, puis toutes les 15 min
    App.minuteurs.push(setInterval(function () { if (App.session && App.session.cle) SIC.ui.sauvegarde.controler(); }, 15 * 60000));
    App.minuteurs.push(setInterval(function () {   // heures relatives (« dans 3 h ») et échéances qui changent de couleur
      if (App.session && App.session.cle && document.visibilityState === 'visible' && !saisieEnCours() && !estOngletAdmin(App.onglet)) rendreContenu();
    }, 60000));
    App.minuteurs.push(setInterval(function () {
      var limite = (config().inactiviteMinutes || 10) * 60000;
      if (App.session && App.session.cle && Date.now() - App.derniereActivite > limite) verrouiller('Session verrouillée après ' + (config().inactiviteMinutes || 10) + ' minutes d’inactivité.');
    }, 15000));
  }
  function arreterMinuteurs() { App.minuteurs.forEach(clearInterval); App.minuteurs = []; if (SIC.ui.miroir) SIC.ui.miroir.arreter(); if (SIC.ui.postes) SIC.ui.postes.arreter(); }
  ['pointerdown', 'keydown'].forEach(function (t) { document.addEventListener(t, function () { App.derniereActivite = Date.now(); }, true); });

  // ================================================================ Application
  var zoneContenu = null, zoneEntete = null;

  // ---------------------------------------------------------------- Fenêtres des modules (décision du 7 novembre 2026)
  // Une fenêtre par module, avec ses propres onglets ; une barre en bas de l'écran pour passer de l'une à l'autre,
  // chaque module avec son icône. Patients et Administration ont leur fenêtre ; le journal est un onglet de chacune.
  var NS_SVG = 'http://www.w3.org/2000/svg';
  // Icônes dessinées au trait (24 × 24), couleur du texte. Icônes du socle ; celle de chaque module est déclarée dans son contrat (`dessin`, 0.113.0)
  var ICONES = {
    aujourdhui: ['M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8', 'M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
    admin: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
    module: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z']
  };
  function icone(id, dessin) {
    var svg = document.createElementNS(NS_SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icone-module'); svg.setAttribute('aria-hidden', 'true');
    var m = SIC.modules && SIC.modules.obtenir(id), d = dessin || (m && Array.isArray(m.dessin) && m.dessin.length ? m.dessin : (ICONES[id] || ICONES.module));
    d.forEach(function (t) { var p = document.createElementNS(NS_SVG, 'path'); p.setAttribute('d', t); svg.appendChild(p); });
    return svg;
  }
  /** Fenêtres ouvertes à l'agent : Patients (clé détenue), modules accessibles, Administration (administrateur). */
  function limiteAuxSiens() { var s = App.session, c = s && s.compteEffectif && s.compteEffectif(); return !!(c && SIC.agenda && SIC.agenda.limiteAuxSiens && SIC.agenda.limiteAuxSiens(c.roles)); }
  function fenetres() {
    var s = App.session, res = [];
    if (!s) return res;
    var ms = s.modulesAccessibles();
    // Intervenant extérieur (0.31.0) : ses modules seulement (l'agenda de ses activités), ni page « Aujourd'hui » ni Patients
    var limite = limiteAuxSiens();
    // Page « Aujourd'hui » (0.26.4) : ouverte à la connexion, en tête de la barre des modules
    if (ms.length && SIC.ui.vueAujourdhui && !s.apercu && !limite) res.push({ id: 'aujourdhui', libelle: 'Aujourd’hui' });
    if (ms.length && s.ouvert && s.ouvert('patients') && SIC.modules.obtenir('patients') && !limite) res.push({ id: 'patients', libelle: 'Patients' });
    // Secours du DPI (0.135.0) : en tête pendant un incident et la reprise ; modules réservés aux incidents masqués le reste du temps
    var SE = SIC.ui.secours;
    if (SE) { ms = ms.filter(function (m) { return SE.moduleAffiche(m); }); ms.sort(function (a, b) { return (b.id === 'secours') - (a.id === 'secours'); }); }
    ms.forEach(function (m) { res.push({ id: m.id, libelle: m.libelle }); });
    // Administration : l'administrateur ; le cadre y trouve les groupes d'agents de ses services (décision du 8 novembre 2026)
    // Barre par groupes : « Paramètres », ouverts à tous (réglages personnels de l'agent), sauf pendant l'aperçu d'un rôle
    var par = parametresActifs();
    if (s.roles().indexOf('ADMIN') >= 0 || (s.roles().indexOf('CADRE') >= 0 && SIC.groupes && !s.apercu) || (par && !s.apercu)) res.push({ id: 'admin', libelle: par ? 'Paramètres' : 'Administration' });
    return res;
  }
  /** Paramètres par groupes (0.131.0) : présentation de l'administration liée à la barre par groupes. */
  function parametresActifs() { var s = App.session; return !!(s && SIC.ui.parametres && GB.active(config(), (s.preferences || {}).groupesBarre)); }
  /** Onglets de l'administration (décision du 8 novembre 2026) : réglages généraux, puis un onglet par module. */
  function estOngletAdmin(o) { return o === 'admin' || /^admin-/.test(String(o || '')); }
  // Ordre : modules qui déclarent un rang (`rangAdmin` : Isocont, Patients, Agenda), puis les autres modules qui ont des
  // rubriques d'administration (`interface.admin.onglets`), dans l'ordre de leur déclaration (0.113.0)
  function modulesAdmin() {
    var l = SIC.modules.liste();
    return l.filter(function (m) { return m.rangAdmin > 0; }).sort(function (a, b) { return a.rangAdmin - b.rangAdmin; })
      .concat(l.filter(function (m) { return !(m.rangAdmin > 0) && m.interface && m.interface.admin && m.interface.admin.onglets; }))
      .map(function (m) { return [m.id, m.libelle]; });
  }
  /** Modules dont certains réglages sont ouverts au cadre dans sa fenêtre Administration (`interface.admin.cadre`, 0.21.0). */
  function modulesCadre() {
    var s = App.session, acc = s ? s.modulesAccessibles().map(function (m) { return m.id; }) : [];
    return SIC.modules.liste().filter(function (m) { return (acc.indexOf(m.id) >= 0 || (m.id === 'patients' && s && s.ouvert && s.ouvert('patients'))) && m.interface && m.interface.admin && typeof m.interface.admin.cadre === 'function'; });
  }
  /** Onglets de la fenêtre affichée : ceux du module (son contrat), puis le journal commun. */
  function onglets() {
    if (App.fenetre === 'aujourdhui') return [['aujourdhui', 'Aujourd’hui']];
    if (App.fenetre === 'admin') {
      // Validations (13 novembre 2026) : fonctions soumises à avis, consultées par le cadre, modifiées par l'administrateur
      if (App.session && App.session.roles().indexOf('ADMIN') < 0 && App.session.roles().indexOf('CADRE') < 0) return [];
      if (App.session && App.session.roles().indexOf('ADMIN') < 0) return [['groupes', 'Groupes d’agents']].concat([['cadre-aujourdhui', GB.options(config()).active ? 'Page « Aujourd’hui » et barre' : 'Page « Aujourd’hui »']], modulesCadre().map(function (m) { return ['cadre-' + m.id, m.libelle]; }), SIC.ui.connexions && SIC.ui.connexions.lecteur() ? [['cadre-connexions', 'Postes et connexions']] : [], [['validations', 'Validations'], ['usage', 'Mesure d’usage'], ['journal', 'Journal']]);
      return [['admin-accueil', 'Accueil'], ['admin', 'Réglages généraux'], ['validations', 'Validations'], ['admin-installes', 'Modules installés'], ['groupes', 'Groupes d’agents']].concat(modulesAdmin().map(function (x) { return ['admin-' + x[0], x[1]]; }), [['usage', 'Mesure d’usage'], ['journal', 'Journal']]);
    }
    var id = App.fenetre === 'patients' ? 'patients' : (App.session ? App.session.moduleAffiche() : null);
    var m = id && SIC.modules.obtenir(id);
    var res = (m ? m.vues.onglets : SIC.modules.onglets(null)).map(function (o) { return [o.code, o.libelle]; }).concat([['journal', 'Journal']]);
    // Intervenant extérieur (0.31.0) : agenda de ses activités et son propre agenda seulement
    if (limiteAuxSiens() && id === 'agenda') res = res.filter(function (o) { return o[0] === 'agenda' || o[0] === 'mon-agenda'; });
    return res;
  }
  /**
   * Thèmes des onglets de l'administration (0.81.0, constat E2) : déclarés par chaque module (`theme` : 'soins',
   * 'organisation', 'equipe', 0.113.0) ; un module sans thème rejoint « Organisation ».
   */
  var THEMES_ADMIN = { soins: 'Patients et soins', organisation: 'Organisation', equipe: 'Équipe' };
  function themeAdmin(id) { var m = SIC.modules.obtenir(id); return (m && THEMES_ADMIN[m.theme]) || 'Organisation'; }
  function groupesAdmin(liste) {
    var ordre = ['Général', 'Patients et soins', 'Organisation', 'Équipe'], g = {};
    liste.forEach(function (o) {
      var m = /^(admin|cadre)-(.+)$/.exec(o[0]), t = m && ['accueil', 'installes', 'aujourdhui'].indexOf(m[2]) < 0 ? themeAdmin(m[2]) : 'Général';
      (g[t] = g[t] || []).push(o);
    });
    return ordre.filter(function (t) { return g[t]; }).map(function (t) { return { titre: t, onglets: g[t] }; });
  }
  App.ongletsFenetres = {};
  /** Ouvre la fenêtre d'un module : son dernier onglet affiché, sinon le premier ; choix retenu sur le poste. */
  // Retour sur sa dernière position (0.26.4) : onglet et service de chaque fenêtre, retenus sur le poste
  // Retenues par agent : deux agents du même poste ne retrouvent pas la position de l'autre
  function clePositions() { return 'sic-positions:' + ((App.session && App.session.utilisateur && App.session.utilisateur.id) || ''); }
  function positions() { try { var p = JSON.parse(localStorage.getItem(clePositions()) || '{}'); return p && typeof p === 'object' ? p : {}; } catch (e) { return {}; } }
  function retenirPosition() {
    if (!App.fenetre) return;
    App.ongletsFenetres[App.fenetre] = App.onglet;
    try { var p = positions(); p[App.fenetre] = { onglet: App.onglet, service: App.service }; localStorage.setItem(clePositions(), JSON.stringify(p)); } catch (e) { /* stockage indisponible */ }
  }
  function ouvrirFenetre(id, onglet) {
    var s = App.session, pseudo = id === 'patients' || id === 'admin' || id === 'aujourdhui';
    retenirPosition();
    if (!pseudo && !s.choisirModule(id)) return;
    App.fenetre = id;
    try { if (id !== 'aujourdhui') localStorage.setItem('sic-fenetre', id); if (!pseudo) localStorage.setItem('sic-module', id); } catch (e) { /* stockage indisponible */ }
    var codes = onglets().map(function (o) { return o[0]; }), pos = positions()[id] || {};
    var voulu = onglet || App.ongletsFenetres[id] || pos.onglet;
    App.onglet = codes.indexOf(voulu) >= 0 ? voulu : codes[0];
    if (pos.service && (pos.service === '*' || services().some(function (x) { return x.code === pos.service; }))) App.service = pos.service;
    rendreContenu();
  }
  // Ancien nom (liens internes) : ouvrir le module, c'est ouvrir sa fenêtre
  function ouvrirModule(id) { ouvrirFenetre(id); }
  /** Barre des modules, en bas de l'écran. */
  function pastilleDe(id) { var m = SIC.modules.obtenir(id); try { if (m && !SIC.modules.permis(id, 'notifier', config())) return 0; return m && m.interface && m.interface.pastille ? m.interface.pastille() : (id === 'admin' && SIC.ui.pastilleGroupes ? SIC.ui.pastilleGroupes() : 0); } catch (e) { return 0; } }
  function boutonModule(f, temporaire) {
    var actif = f.id === App.fenetre, n = pastilleDe(f.id);
    var b = h('button', { type: 'button', class: 'bouton-module' + (f.id === 'secours' ? ' bouton-secours' : '') + (actif ? ' actif' : '') + (temporaire ? ' temporaire' : ''), 'aria-current': actif ? 'page' : null, title: f.libelle + (n ? ' — ' + n + ' information(s) pour vous' : '') + (temporaire ? ' (non épinglé)' : ''), onclick: function () { ouvrirFenetre(f.id); } },
      icone(f.id), h('span', { class: 'bouton-module-libelle', text: f.libelle }), n ? h('span', { class: 'pastille', text: String(n) }) : null);
    // Clic droit sur un module épinglé = le désépingler (le menu « Modules » le garde)
    if (!temporaire) b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); changerEpingles(BM.epingler(epinglesActuels(), f.id, false)); toast('« ' + f.libelle + ' » retiré de la barre : il reste dans le menu « Modules ».'); });
    return b;
  }
  // ---------------------------------------------------------------- Barre des modules : favoris et menu (14 novembre 2026)
  // 0.96.0 (12 décembre 2026) : menu et épinglage ouverts à tous ; barre en bas ou à gauche, rétractable
  var BM = SIC.barreModules;
  function epinglesActuels() {
    var s = App.session, prefs = (s && s.preferences) || {};
    return BM.epingles(config(), prefs.barreModules, s ? s.roles() : [], fenetres().map(function (f) { return f.id; }));
  }
  async function changerEpingles(l) { try { await App.session.enregistrerPreference('barreModules', l); } catch (e) { SIC.ui.alerte(e.message); } rendreContenu(); }
  var NS_PIN = ['M9 3h6l-1 6 3 3v2H7v-2l3-3z', 'M12 14v7'];
  function iconePunaise() {
    var svg = document.createElementNS(NS_SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icone-punaise'); svg.setAttribute('aria-hidden', 'true');
    NS_PIN.forEach(function (d) { var p = document.createElementNS(NS_SVG, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  }
  function menuModules() {
    var fs = fenetres(), zone = h('div', { class: 'pile menu-modules' }), q = h('input', { type: 'search', class: 'menu-modules-recherche', placeholder: 'Rechercher un module', 'aria-label': 'Rechercher un module' });
    var aff = affichageActuel();
    function majPref(cle, l) { return App.session.enregistrerPreference(cle, l).catch(function (e) { SIC.ui.alerte(e.message); }); }
    function fermerEtOuvrir(id) { var d = document.querySelector('dialog[open]'); if (d) d.dispatchEvent(new Event('cancel')); setTimeout(function () { ouvrirFenetre(id); }, 0); }
    function ligne(f, ep) {
      var oui = ep.indexOf(f.id) >= 0, n = pastilleDe(f.id), k = ep.indexOf(f.id), vertical = aff.barre === 'gauche';
      return h('div', { class: 'menu-module' + (oui ? ' epingle' : '') + (f.id === App.fenetre ? ' ouvert' : '') },
        h('button', { class: 'menu-module-nom', type: 'button', title: 'Ouvrir « ' + f.libelle + ' »', onclick: function () { fermerEtOuvrir(f.id); } },
          h('span', { class: 'menu-module-icone' }, icone(f.id)), h('span', { class: 'menu-module-libelle', text: f.libelle }), n ? h('span', { class: 'pastille', text: String(n) }) : null),
        oui ? h('button', { class: 'btn petit icone-seule', type: 'button', title: vertical ? 'Monter' : 'Vers la gauche', 'aria-label': 'Déplacer « ' + f.libelle + ' » ' + (vertical ? 'vers le haut' : 'vers la gauche'), disabled: k === 0, onclick: async function () { await majPref('barreModules', BM.deplacer(ep, f.id, -1)); dessiner(); } }, vertical ? '▲' : '◀') : null,
        oui ? h('button', { class: 'btn petit icone-seule', type: 'button', title: vertical ? 'Descendre' : 'Vers la droite', 'aria-label': 'Déplacer « ' + f.libelle + ' » ' + (vertical ? 'vers le bas' : 'vers la droite'), disabled: k === ep.length - 1, onclick: async function () { await majPref('barreModules', BM.deplacer(ep, f.id, 1)); dessiner(); } }, vertical ? '▼' : '▶') : null,
        h('button', { class: 'btn petit bouton-punaise' + (oui ? ' actif' : ''), type: 'button', 'aria-pressed': oui ? 'true' : 'false', title: oui ? 'Retirer de la barre (le module reste dans ce menu)' : 'Garder ce module dans la barre', onclick: async function () { await majPref('barreModules', BM.epingler(ep, f.id, !oui)); dessiner(); } },
          iconePunaise(), h('span', { text: oui ? 'Désépingler' : 'Épingler' })));
    }
    function dessiner() {
      vider(zone);
      var ep = epinglesActuels(), texte = q.value.trim().toLowerCase();
      var voit = function (f) { return !texte || f.libelle.toLowerCase().indexOf(texte) >= 0; };
      var parId = {}; fs.forEach(function (f) { parId[f.id] = f; });
      var epF = ep.map(function (id) { return parId[id]; }).filter(Boolean).filter(voit), autres = fs.filter(function (f) { return ep.indexOf(f.id) < 0 && voit(f); });
      if (epF.length) zone.appendChild(h('section', { class: 'menu-modules-groupe' }, h('h3', {}, 'Épinglés dans la barre', h('small', { class: 'muted', text: ' · ' + epF.length })), h('div', { class: 'menu-modules-liste' }, epF.map(function (f) { return ligne(f, ep); }))));
      if (autres.length) zone.appendChild(h('section', { class: 'menu-modules-groupe' }, h('h3', {}, 'Autres modules', h('small', { class: 'muted', text: ' · ' + autres.length })), h('div', { class: 'menu-modules-liste' }, autres.map(function (f) { return ligne(f, ep); }))));
      if (!epF.length && !autres.length) zone.appendChild(h('p', { class: 'muted', text: 'Aucun module ne correspond à « ' + q.value.trim() + ' ».' }));
    }
    q.addEventListener('input', dessiner);
    q.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { var b = zone.querySelector('.menu-module-nom'); if (b) { ev.preventDefault(); b.click(); } } });
    dessiner();
    return modale('Modules', h('div', { class: 'pile' }, q, zone,
      h('section', { class: 'menu-modules-groupe' }, h('h3', { text: 'Disposition de la barre' }), affichageBarre(aff, dessiner)),
      h('small', { class: 'muted', text: 'Les modules épinglés restent dans la barre, dans l’ordre choisi ; les autres sont ici. Un clic droit sur un module de la barre le retire de la barre. Vos choix vous suivent sur tous les postes.' })),
      [SIC.ui.barreParGroupes ? { texte: 'Barre par groupes…', action: function () { setTimeout(function () { SIC.ui.barreParGroupes.modale(); }, 0); } } : null,
        { texte: 'Revenir aux favoris proposés', action: async function () { await App.session.enregistrerPreference('barreModules', null); } }, { texte: 'Fermer' }].filter(Boolean), { focus: q, classe: 'dialog-modules' });
  }
  /** Réglage de l'établissement : barre des favoris (désactivée par défaut) et favoris proposés par rôle. */
  function panneauBarre() {
    var o = BM.options(config()), cb = h('input', { type: 'checkbox', checked: o.active });
    var roles = droits().rolesConfig(config()).filter(function (r) { return !r.admin; });
    var lignes = roles.map(function (r) { return { r: r, champ: h('input', { type: 'text', value: (o.defauts[r.code] || []).join(', '), placeholder: 'tous ses modules', 'aria-label': 'Favoris proposés : ' + r.libelle }) }; });
    var codes = fenetres().map(function (f) { return f.id + ' (' + f.libelle + ')'; }).join(', ');
    return h('section', { class: 'panneau' }, h('h2', { text: 'Barre des modules' }),
      h('label', { class: 'case' }, cb, ' Proposer des favoris selon le rôle de l’agent'),
      h('p', { class: 'muted', text: 'Chaque agent peut toujours épingler ses modules par le menu « Modules » et placer la barre en bas ou à gauche de l’écran. Désactivé : tant que l’agent n’a pas fait son choix, sa barre montre tous ses modules. Activé : elle montre les favoris proposés pour son rôle (identifiants séparés par des virgules ; vide = tous ses modules). Identifiants : ' + codes + '.' }),
      h('div', { class: 'table-wrap' }, h('table', {}, h('tbody', {}, lignes.map(function (l) { return h('tr', {}, h('td', { text: l.r.libelle }), h('td', {}, l.champ)); })))),
      boutonEnregistrer(async function () {
        var d = {};
        lignes.forEach(function (l) { var v = l.champ.value.split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); if (v.length) d[l.r.code] = v; });
        await enregistrerConfig([['barreModules', { active: cb.checked, defauts: d }]]);
      }));
  }
  // ---------------------------------------------------------------- Barre par groupes (0.130.0, décision du porteur du 20 décembre 2026)
  var GB = SIC.groupesBarre;
  App.entreesGroupes = {};
  /** Onglet d'un module ouvert à l'agent : fonction activée, droit, journal selon son niveau, onglets de ses rôles. */
  function ongletPermis(idModule, o) {
    var s = App.session, def = SIC.modules.onglets(idModule).filter(function (x) { return x.code === o; })[0];
    if (def && typeof def.visible === 'function' && !def.visible(config())) return false;
    if (def && def.droit && s.roles().indexOf('ADMIN') < 0 && ![].concat(def.droit).some(function (t) { return s.peut(t); })) return false;
    var anonyme = droits().registreSeul(s.roles(), config());
    if (o === 'journal') return droits().niveauJournal(s.roles(), config()) !== 'aucun' && !anonyme;
    if (anonyme) return o === 'registre';
    return droits().ongletVisible(s.roles(), config(), o);
  }
  /** Barre par groupes de l'agent ; null si l'établissement ou l'agent garde un bouton par module. */
  function barreGroupes() {
    var s = App.session, perso = ((s && s.preferences) || {}).groupesBarre;
    if (!s || !GB.active(config(), perso)) return null;
    return GB.construire({ disposition: GB.retenue(config(), App.service, perso), fenetres: fenetres(), module: function (id) { return SIC.modules.obtenir(id); }, permis: ongletPermis });
  }
  /** Ouvre un groupe : la dernière partie affichée, sinon la première. */
  function ouvrirGroupe(g) { ouvrirEntree(g, g.entrees.filter(function (e) { return e.cle === App.entreesGroupes[g.code]; })[0] || g.entrees[0]); }
  function ouvrirEntree(g, e) {
    var dernier = App.ongletsFenetres[e.module] || (positions()[e.module] || {}).onglet;
    if (App.fenetre === e.module) dernier = App.onglet;
    App.groupe = g.code;
    ouvrirFenetre(e.module, e.onglets && e.onglets.indexOf(dernier) < 0 ? e.onglets[0] : dernier);
  }
  function navGroupes(barre, ici) {
    var ps = GB.pastilles(barre, pastilleDe), total = 0;
    var boutons = barre.groupes.filter(function (g) { return !g.masque || (ici && ici.groupe.code === g.code); }).map(function (g) {
      var actif = !!ici && ici.groupe.code === g.code, n = ps[g.code] || 0;
      total += n;
      return h('button', { type: 'button', class: 'bouton-module' + (g.code === 'secours' ? ' bouton-secours' : '') + (actif ? ' actif' : '') + (g.masque ? ' temporaire' : ''), 'aria-current': actif ? 'page' : null, title: g.libelle + (n ? ' — ' + n + ' information(s) pour vous' : '') + (g.masque ? ' (masqué dans la barre)' : ''), onclick: function () { ouvrirGroupe(g); } },
        icone(g.module || g.code, g.module ? null : GB.dessin(g.code)), h('span', { class: 'bouton-module-libelle', text: g.libelle }), n ? h('span', { class: 'pastille', text: String(n) }) : null);
    });
    if (boutons.length < 2) return null;
    return h('nav', { class: 'barre-modules barre-groupes' + (total ? ' avec-pastilles' : ''), 'aria-label': 'Groupes de modules' }, [h('span', { class: 'barre-poignee', 'aria-hidden': 'true' })].concat(boutons));
  }
  /** Modules d'un groupe, en tête de la fenêtre ; null si le groupe n'en montre qu'un. */
  function navEntrees(ici) {
    if (!ici || ici.groupe.entrees.length < 2) return null;
    var vus = {};
    return h('nav', { class: 'onglets-groupe-barre', 'aria-label': 'Modules du groupe ' + ici.groupe.libelle }, ici.groupe.entrees.map(function (e) {
      var actif = e.cle === ici.entree.cle, n = vus[e.module] ? 0 : pastilleDe(e.module);
      vus[e.module] = true;
      return h('button', { type: 'button', 'aria-current': actif ? 'page' : null, onclick: function () { ouvrirEntree(ici.groupe, e); } }, lieu(e.libelle), n ? h('span', { class: 'pastille', text: String(n) }) : null);
    }));
  }
  /** Icônes fixes de l'en-tête (messagerie) : toujours accessibles, avec le nombre d'informations. */
  function boutonsEntete(barre) {
    return barre.entete.map(function (id) {
      var f = fenetres().filter(function (x) { return x.id === id; })[0], n = pastilleDe(id), lib = f.libelle + (n ? ', ' + n + ' information(s) pour vous' : '');
      return h('button', { type: 'button', class: 'btn petit bouton-entete-module' + (App.fenetre === id ? ' actif' : ''), 'aria-current': App.fenetre === id ? 'page' : null, title: lib, 'aria-label': lib, onclick: function () { ouvrirFenetre(id); } }, icone(id), n ? h('span', { class: 'pastille', text: String(n) }) : null);
    });
  }
  function barreModules() {
    var fs = fenetres();
    if (fs.length < 2) return null;
    var ep = epinglesActuels(), parId = {}, pastilles = {};
    fs.forEach(function (f) { parId[f.id] = f; pastilles[f.id] = pastilleDe(f.id); });
    var n = BM.pastilleMenu(ep, pastilles);
    var menu = h('button', { type: 'button', class: 'bouton-module bouton-menu-modules', 'aria-haspopup': 'dialog', title: 'Tous les modules, épingler, disposition de la barre' + (n ? ' — ' + n + ' information(s) dans les modules non épinglés' : ''), onclick: menuModules },
      icone('module'), h('span', { class: 'bouton-module-libelle', text: 'Modules' }), n ? h('span', { class: 'pastille', text: String(n) }) : null);
    var total = Object.keys(pastilles).reduce(function (t, k) { return t + (+pastilles[k] || 0); }, 0);
    // Rétractation automatique (0.96.0) : poignée visible quand la barre est repliée, point rouge s'il y a des informations
    return h('nav', { class: 'barre-modules' + (total ? ' avec-pastilles' : ''), 'aria-label': 'Modules' },
      [h('span', { class: 'barre-poignee', 'aria-hidden': 'true' }), menu, h('span', { class: 'barre-separateur', 'aria-hidden': 'true' })].concat(BM.boutons(parId.secours ? ['secours'].concat(ep.filter(function (x) { return x !== 'secours'; })) : ep, App.fenetre).filter(function (x) { return parId[x.id]; }).map(function (x) { return boutonModule(parId[x.id], x.temporaire); })));
  }
  /** Fenêtre affichée : bandeau de titre et onglets propres au module. */
  function titreFenetre(ici) {
    if (ici && !ici.groupe.module) return h('div', { class: 'fenetre-titre' }, icone(ici.groupe.code, GB.dessin(ici.groupe.code)), h('b', { text: ici.groupe.libelle }));
    var f = fenetres().filter(function (x) { return x.id === App.fenetre; })[0] || { id: App.fenetre, libelle: (SIC.modules.obtenir(App.fenetre) || {}).libelle || '' };
    return h('div', { class: 'fenetre-titre' }, icone(f.id), h('b', { text: f.libelle }));
  }

  /** Liste « Affichage » de l'en-tête (administrateur) : voir l'outil comme un agent portant un autre rôle. */
  function selApercu(s) {
    if ((s.utilisateur.roles || []).indexOf('ADMIN') < 0) return null;
    var sel = h('select', { 'aria-label': 'Affichage selon le rôle', title: 'Voir l’outil comme un agent portant ce rôle (aucune saisie n’est enregistrée pendant l’aperçu)', onchange: function () {
      try { s.definirApercu(sel.value || null); } catch (e) { SIC.ui.alerte(e.message); }
      if (s.apercu && App.fenetre === 'admin') { App.fenetre = s.moduleAffiche(); App.onglet = onglets()[0][0]; }
      rendreContenu();
    } }, h('option', { value: '', text: 'Affichage : le mien' }),
      droits().rolesConfig(config()).filter(function (r) { return !r.admin; }).map(function (r) { return h('option', { value: r.code, text: 'Affichage : ' + r.libelle, selected: !!s.apercu && s.apercu.code === r.code }); }));
    return sel;
  }

  function ecranApplication() {
    zoneEntete = h('header', { class: 'entete' });
    zoneContenu = h('main', { id: 'contenu' });
    // Tableaux affichés après coup (lectures du journal, vues recalculées) : tri et filtre activés à leur arrivée
    if (typeof MutationObserver !== 'undefined') {
      var attente = null;
      new MutationObserver(function () { if (!attente) attente = setTimeout(function () { attente = null; try { activerTris(zoneContenu); } catch (e) { /* tri : sans conséquence */ } }, 60); }).observe(zoneContenu, { childList: true, subtree: true });
    }
    var frag = h('div', {}, zoneEntete, zoneContenu);
    rendreContenu();
    return frag;
  }

  // ---------------------------------------------------------------- Actualisation sans perte de position
  /** Vrai si l'agent est en train de saisir dans la page (champ actif, hors fenêtre). */
  function saisieEnCours() {
    var a = document.activeElement;
    // Édition maintenue ouverte (0.43.0 : choix en un clic) : les saisies enregistrées n'actualisent pas la page avant sa fermeture
    if (document.querySelector('.edition-maintenue')) return true;
    // Menu « Plus » ouvert : l'actualisation périodique le refermait sous le clic de l'agent (0.155.0)
    if (zoneEntete && zoneEntete.querySelector('.menu-entete-liste:not([hidden])')) return true;
    return !!(a && zoneContenu && zoneContenu.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  function signalerAttente() {
    var b = document.getElementById('actualisation-attente');
    if (b) b.hidden = !App.miseAJourEnAttente;
  }
  /** Après une synchronisation ou une saisie : n'actualise que ce qui doit l'être, sans ramener la page en haut. */
  function apresNotification(info) {
    if (info && info.source === 'synchro' && !info.nouveaux) { majStatutSynchro(); return; }
    if (info && info.source === 'synchro' && (estOngletAdmin(App.onglet) || saisieEnCours())) {
      // Saisies arrivées d'un autre poste pendant une saisie ou un paramétrage : on ne touche pas au formulaire.
      App.miseAJourEnAttente = true; signalerAttente(); majStatutSynchro(); return;
    }
    if (document.querySelector('.edition-maintenue')) { App.miseAJourEnAttente = true; return; }
    rendreContenu();
  }
  function majStatutSynchro() {
    var z = zoneEntete && zoneEntete.querySelector('.statut-synchro');
    if (z && App.session) z.title = App.session.evts.length + ' saisies dans le journal — dernière synchronisation à ' + new Date(App.session.derniereSynchro || Date.now()).toLocaleTimeString('fr-FR');
  }
  document.addEventListener('focusout', function () {
    // Fin de la saisie : appliquer les nouveautés en attente (sauf en administration, où l'agent choisit).
    setTimeout(function () { if (App.miseAJourEnAttente && !estOngletAdmin(App.onglet) && !saisieEnCours() && App.session && App.session.cle) rendreContenu(); }, 300);
  });

  var vueAffichee = null;
  function rendreContenu() {
    if (!zoneContenu || !document.body.contains(zoneContenu)) return;
    Array.prototype.forEach.call(document.querySelectorAll('body > .edition-maintenue'), function (x) { x.remove(); });   // édition en un clic fermée par l'actualisation
    // Même onglet : on garde la position de défilement de la page et des tableaux
    var cleVue = App.onglet + '|' + App.service + (estOngletAdmin(App.onglet) ? '|' + App.sousOngletAdmin : '');
    var memeVue = vueAffichee === cleVue;
    var pos = memeVue ? { x: window.scrollX, y: window.scrollY, h: zoneContenu.offsetHeight, zones: Array.prototype.map.call(zoneContenu.querySelectorAll('.table-wrap, .apercu-document, .apercu-registre'), function (z) { return [z.scrollLeft, z.scrollTop]; }) } : null;
    rendreContenuBrut();
    try { activerLargeurs(zoneContenu); } catch (e) { /* largeurs : sans conséquence sur l'affichage */ }
    try { activerTris(zoneContenu); } catch (e) { console.warn('Tri des tableaux :', e.message); }
    vueAffichee = App.onglet + '|' + App.service + (estOngletAdmin(App.onglet) ? '|' + App.sousOngletAdmin : '');
    App.miseAJourEnAttente = false; signalerAttente();
    if (pos) {
      zoneContenu.querySelectorAll('.table-wrap, .apercu-document, .apercu-registre').forEach(function (z, i) { if (pos.zones[i]) { z.scrollLeft = pos.zones[i][0]; z.scrollTop = pos.zones[i][1]; } });
      window.scrollTo(pos.x, pos.y);
      zoneContenu.style.minHeight = '';
    } else { zoneContenu.style.minHeight = ''; window.scrollTo(0, 0); }
  }

  function rendreContenuBrut() {
    if (!zoneContenu || !document.body.contains(zoneContenu)) return;
    var s = App.session;
    s.serviceCourant = App.service;   // rôles selon le service (phase 5) : rôles du service affiché
    var focus = document.activeElement && document.activeElement.closest && document.activeElement.closest('dialog');
    if (focus) return; // ne pas reconstruire derrière une fenêtre ouverte
    if (s.utilisateur && s.utilisateur.mdpProvisoire) return rendre();
    if (!s.formation && s.secondFacteurAEnregistrer && s.secondFacteurAEnregistrer() && !document.querySelector('.ecran-pile')) return rendre();
    // Journaux en cours de relecture (clés reçues, jeu de formation ouvert ou fermé) : attente, puis affichage
    if (!s.etat) {
      vider(zoneContenu).appendChild(h('div', { class: 'panneau vide', text: 'Lecture des données en cours…' }));
      s.synchroniser().catch(function () {});
      return;
    }
    // Module affiché retenu sur le poste (étape 6) ; un module devenu inaccessible ramène au module principal
    if (s.moduleChoisi === undefined) { try { s.choisirModule(localStorage.getItem('sic-module') || ''); } catch (e) { s.moduleChoisi = null; } }
    else if (s.moduleChoisi && !s.modulesAccessibles().some(function (m) { return m.id === s.moduleChoisi; })) s.choisirModule(null);
    var maintenant = Date.now();
    var estAdmin = s.roles().indexOf('ADMIN') >= 0;
    // Fenêtre affichée : retenue sur le poste ; l'administration ouverte depuis un lien ouvre sa fenêtre
    var fs = fenetres();
    if (estOngletAdmin(App.onglet) && estAdmin) App.fenetre = 'admin';
    if (!App.fenetre) { try { App.fenetre = localStorage.getItem('sic-fenetre') || ''; } catch (e) { App.fenetre = ''; } }
    // Connexion : la page « Aujourd'hui » s'ouvre d'abord (une fois par session)
    if (!s._accueilVu) { s._accueilVu = true; App.ongletsFenetres = {}; if (fs.some(function (f) { return f.id === 'aujourdhui'; }) && !estOngletAdmin(App.onglet)) { App.fenetre = 'aujourdhui'; App.onglet = 'aujourdhui'; } }
    // Module affiché sans clé (intervenant extérieur, 0.31.0) : le premier module accessible le remplace
    var msA = s.modulesAccessibles();
    if (msA.length && !msA.some(function (m) { return (m.id || 'isocont') === s.moduleAffiche(); }) && !s.accesModule()) s.choisirModule(msA[0].id);
    if (App.fenetre === 'patients' || App.fenetre === 'admin' || App.fenetre === 'aujourdhui') { if (!fs.some(function (f) { return f.id === App.fenetre; })) App.fenetre = ''; }
    else if (App.fenetre !== s.moduleAffiche()) App.fenetre = '';
    if (!App.fenetre) App.fenetre = s.moduleAffiche();
    if (estOngletAdmin(App.onglet) && App.fenetre !== 'admin') App.onglet = '';
    var nivJournal = droits().niveauJournal(s.roles(), config());
    // Rôle « registre seulement » : un seul onglet, le registre tel qu'il s'affiche habituellement
    var anonyme = droits().registreSeul(s.roles(), config());
    // Onglets affichés : réglage des rôles (Rôles et accès), journal selon son niveau, administration pour l'administrateur
    // Onglets réservés à un droit (ex. « Tâches du service » : régler les tâches) ou d'une fonction soumise à avis (ex.
    // « Entretiens » de l'Équipe), déclarés par le module affiché : ongletPermis
    var idFenetre = App.fenetre === 'patients' ? 'patients' : s.moduleAffiche();
    var par = App.fenetre === 'admin' && parametresActifs();
    function affichable(o) {
      if (o === 'parametres') return par;
      if (App.fenetre === 'aujourdhui') return o === 'aujourdhui';
      if (o === 'aujourdhui') return false;
      if (estOngletAdmin(o)) return estAdmin;
      if (o === 'validations') return !!(SIC.ui.validations && SIC.ui.validations.consultable());
      if (o === 'usage') return !!(SIC.ui.usage && SIC.ui.usage.consultable());
      return ongletPermis(idFenetre, o);
    }
    if (!affichable(App.onglet) && par && !estAdmin) App.onglet = 'parametres';
    if (!affichable(App.onglet)) App.onglet = (onglets().filter(function (o) { return affichable(o[0]); })[0] || ['aucun'])[0];
    // Barre par groupes (0.130.0) : groupe et partie du module où se trouve l'écran affiché
    var gb = barreGroupes(), ici = gb ? GB.trouver(gb, App.groupe, App.fenetre, App.onglet) : null;
    if (ici) { App.groupe = ici.groupe.code; App.entreesGroupes[ici.groupe.code] = ici.entree.cle; }
    var conflits = nivJournal === 'aucun' ? 0 : conflitsVisibles().length;
    // Pages de tableaux : toute la largeur de l'écran (les pages de réglage gardent une largeur de lecture)
    zoneContenu.classList.toggle('large', ['tableau', 'mesures', 'patients', 'fiches', 'agenda', 'mon-agenda', 'jld', 'surveillance', 'registre', 'journal', 'stats', 'instantanes', 'vues'].indexOf(App.onglet) >= 0 || /^v:/.test(String(App.onglet || '')));
    if (!s.utilisateur.actif) return verrouiller('Votre compte a été désactivé.');
    var mesSv = services();
    if (App.service !== '*' && !mesSv.some(function (x) { return x.code === App.service; })) App.service = '*';
    if (mesSv.length === 1) App.service = mesSv[0].code;
    s.serviceCourant = App.service;

    // En-tête
    vider(zoneEntete);
    var bandeau = SIC.ui.formation.bandeau();
    if (bandeau) zoneEntete.appendChild(bandeau);
    document.body.classList.toggle('en-formation', !!s.formation);
    var selService = h('select', { 'aria-label': 'Service', onchange: function () { App.service = selService.value; try { localStorage.setItem('sic-service', App.service); } catch (e) { /* */ } rendreContenu(); } },
      mesSv.length > 1 ? h('option', { value: '*', text: estAdmin ? 'Tous les services' : 'Tous mes services' }) : null,
      (function () {
        // Services rangés par pôle quand l'établissement en a réglé (0.27.2)
        var opt = function (x) { return h('option', { value: x.code, text: x.libelle + (droits().serviceActif(config(), x.code) ? '' : ' — consultation seule'), selected: App.service === x.code }); };
        var ps = M.poles(config()).filter(function (p) { return mesSv.some(function (x) { return p.services.indexOf(x.code) >= 0; }); });
        if (!ps.length || mesSv.length < 2) return mesSv.map(opt);
        var hors = mesSv.filter(function (x) { return !ps.some(function (p) { return p.services.indexOf(x.code) >= 0; }); });
        return ps.map(function (p) { return h('optgroup', { label: p.libelle }, mesSv.filter(function (x) { return p.services.indexOf(x.code) >= 0; }).map(opt)); }).concat(hors.length ? [h('optgroup', { label: 'Autres services' }, hors.map(opt))] : []);
      })());
    if (App.service === '*') selService.value = '*';
    var age = s.derniereSynchro ? Math.round((maintenant - s.derniereSynchro) / 1000) : null;
    zoneEntete.appendChild(h('div', { class: 'entete-haut' }, marque(etablissement() || App.dossier.nom), h('div', { class: 'espace' }), mesSv.length ? selService : null,
      h('div', { class: 'statut-synchro', title: s.evts.length + ' saisies dans le journal' }, h('span', { class: 'point' }), age !== null ? 'Synchronisé' : '—'),
      h('div', { class: 'utilisateur-bloc' }, h('span', { class: 'avatar', 'aria-hidden': 'true', text: initiales(s.utilisateur.nom) }),
        h('div', { class: 'utilisateur' }, h('b', { text: s.utilisateur.nom }), s.utilisateur.roles.map(function (r) { return droits().libRole(config(), r); }).join(' · '))),
      selApercu(s),
      SIC.ui.modaleRecherche && !anonyme ? h('button', { class: 'btn petit', type: 'button', title: 'Rechercher dans Tessera (Ctrl + K)', onclick: function () { SIC.ui.modaleRecherche(); } }, 'Rechercher') : null,
      gb ? boutonsEntete(gb) : null,
      // En-tête sur une seule rangée (0.79.0, constat E1 de l'audit) : actions moins fréquentes dans le menu « Plus »
      menuEntete([
        gb ? gb.menu.map(function (id) { var f = fenetres().filter(function (x) { return x.id === id; })[0]; return h('button', { class: 'btn petit', type: 'button', onclick: function () { ouvrirFenetre(id); } }, f.libelle); }) : null,
        gb && SIC.ui.barreParGroupes ? h('button', { class: 'btn petit', type: 'button', title: 'Ordre des groupes, groupes masqués, position de la barre', onclick: function () { SIC.ui.barreParGroupes.modale(); } }, 'Disposer la barre…') : null,
        SIC.ui.secours && SIC.ui.secours.servicesActivables().length ? h('button', { class: 'btn petit', type: 'button', title: 'Panne du DPI : activer ou arrêter le mode secours', onclick: function () { SIC.ui.secours.modale(); } }, 'Mode secours…') : null,
        s.utilisateur.id !== 'secours' ? h('button', { class: 'btn petit', type: 'button', onclick: modaleMonMotDePasse }, 'Mot de passe') : null,
        anonyme ? null : h('button', { class: 'btn petit', type: 'button', title: 'Fichiers exportés (décomptes, registres, statistiques…)', onclick: modaleExports }, 'Exports'),
        boutonAffichage(), boutonTheme(),
        SIC.ui.horsReseau.boutonInstaller(),
        h('button', { class: 'btn petit', type: 'button', title: 'Licence, crédits, signaler un problème', onclick: function () { SIC.ui.apropos.modale(); } }, 'À propos'),
        SIC.ui.nouveautes ? h('button', { class: 'btn petit', type: 'button', title: 'Nouveautés des dernières mises à jour, selon vos modules et votre rôle', onclick: function () { SIC.ui.nouveautes.modale(); } }, 'Ce qui a changé') : null]),
      // Retours sur Tessera (lot O, 14 novembre 2026) : signaler un défaut ou une idée depuis n'importe quelle fenêtre
      SIC.ui.retours && SIC.ui.retours.disponible() ? h('button', { class: 'btn petit', type: 'button', title: 'Signaler un défaut ou proposer une amélioration de Tessera (l’écran ouvert est joint)', onclick: function () { SIC.ui.retours.modaleSignaler(); } }, 'Signaler') : null,
      h('button', { class: 'btn petit', onclick: function () { verrouiller(); } }, 'Verrouiller')));
    zoneEntete.appendChild(h('div', { id: 'actualisation-attente', class: 'actualisation-attente', hidden: !App.miseAJourEnAttente },
      'Nouvelles saisies depuis un autre poste. ',
      h('button', { class: 'btn petit primaire', onclick: function () { rendreContenu(); } }, 'Actualiser'),
      estOngletAdmin(App.onglet) ? h('small', { text: ' (les modifications non enregistrées de cette page seront perdues)' }) : null));
    if (s.apercu) zoneEntete.appendChild(h('div', { class: 'bandeau-apercu', role: 'status' },
      h('span', { text: 'Aperçu de l’affichage du rôle « ' + s.apercu.libelle + ' », sur tous les services : aucune saisie n’est enregistrée. Choisissez un service dans la liste pour voir ce qu’un agent de ce service voit.' }),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { s.definirApercu(null); rendreContenu(); } }, 'Revenir à mon affichage')));
    try { var bsd = SIC.ui.secours ? SIC.ui.secours.bandeau() : null; if (bsd) zoneEntete.appendChild(bsd); } catch (e) { console.error(e); }
    try { var bpo = SIC.ui.postes ? SIC.ui.postes.bandeau() : null; if (bpo) zoneEntete.appendChild(bpo); } catch (e) { console.error(e); }
    try { var bnv = SIC.ui.nouveautes ? SIC.ui.nouveautes.bandeau() : null; if (bnv) zoneEntete.appendChild(bnv); } catch (e) { console.error(e); }
    var bl = SIC.ui.miroir.bandeauLocal(); if (bl) zoneEntete.appendChild(bl);
    var ea = s.etatAttestation && s.etatAttestation();
    if (ea && ea.attestateur && !s.formation && ea.anomalies.some(function (x) { return x.bloquante; })) zoneEntete.appendChild(h('div', { class: 'bandeau-secours', role: 'alert' },
      h('span', { text: 'Coffre modifié hors de l’outil ou restauré : aucune remise de clé avant réparation. ' }),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { App.onglet = 'admin'; App.sousOngletAdmin = 'securite'; rendreContenu(); } }, 'Voir')));
    // Horloge du poste (0.77.0, constat S6) : écart de plus de 5 minutes avec le serveur du partage, pour tous les agents
    var eh = s.ecartHorlogeSignale ? s.ecartHorlogeSignale() : null;
    if (eh && !s.apercu) zoneEntete.appendChild(h('div', { class: 'bandeau-secours', role: 'alert' },
      h('span', { text: 'L’horloge de ce poste ' + (eh.minutes > 0 ? 'avance' : 'retarde') + ' d’environ ' + Math.abs(eh.minutes) + ' minutes sur celle du serveur de fichiers. Les heures des saisies et les échéances légales en dépendent : vérifiez l’heure saisie et prévenez le service informatique.' })));
    // Saisies écartées à la lecture (signature des saisies, 0.72.0) : rappel à l'administrateur
    var nEc = ea && ea.attestateur && !s.formation && s.saisiesEcartees ? s.saisiesEcartees().length + (s.saisiesHorsDroit ? s.saisiesHorsDroit().length : 0) : 0;
    if (nEc && !s.apercu && !(App.onglet === 'admin' && App.sousOngletAdmin === 'securite')) zoneEntete.appendChild(h('div', { class: 'bandeau-secours', role: 'alert' },
      h('span', { text: nEc + ' saisie(s) écartée(s) : non signée(s), altérée(s), écrite(s) au nom d’un autre agent ou sans en avoir le droit. ' }),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { App.onglet = 'admin'; App.sousOngletAdmin = 'securite'; rendreContenu(); } }, 'Voir')));
    // Remises de clés et comptes demandés qui attendent la confirmation de l'administrateur (correctif du 15 novembre 2026)
    var nAtt = (s.remisesAConfirmer ? s.remisesAConfirmer().length : 0) + (s.demandesComptesAConfirmer ? s.demandesComptesAConfirmer().length : 0) + (s.provisoiresAValider ? s.provisoiresAValider().filter(function (c) { return SIC.comptesProvisoires.attendDecision(c.provisoire); }).length : 0);
    if (nAtt && !s.apercu && !(App.onglet === 'admin' && App.sousOngletAdmin === 'comptes')) zoneEntete.appendChild(h('div', { class: 'bandeau-apercu', role: 'status' },
      h('span', { text: 'Des clés ou des comptes attendent votre confirmation avant d’être remis.' }),
      h('button', { class: 'btn petit', type: 'button', onclick: function () { App.onglet = 'admin'; App.sousOngletAdmin = 'comptes'; rendreContenu(); } }, 'Voir')));
    var nav = h('nav', { class: 'onglets' + (App.fenetre === 'admin' ? ' onglets-groupes' : ''), 'aria-label': 'Sections' });
    function boutonOnglet(o) {
      return h('button', { 'aria-current': App.onglet === o[0] ? 'page' : null, onclick: function () { App.onglet = o[0]; rendreContenu(); } },
        lieu(o[1]), o[0] === 'journal' && conflits ? h('span', { class: 'pastille', text: conflits }) : null);
    }
    var visibles = onglets().filter(function (o) { return affichable(o[0]) && (!ici || !ici.entree.onglets || ici.entree.onglets.indexOf(o[0]) >= 0 || o[0] === App.onglet); });
    if (par) nav = null;   // groupes et recherche dans la page (ui-parametres.js)
    else if (App.fenetre === 'admin') {
      // Administration (0.81.0, constat E2 de l'audit) : onglets rangés par thème, tous visibles sur quelques rangées
      groupesAdmin(visibles).forEach(function (g) {
        nav.appendChild(h('div', { class: 'groupe-onglets', role: 'group', 'aria-label': g.titre }, h('span', { class: 'groupe-onglets-titre', text: g.titre }), g.onglets.map(boutonOnglet)));
      });
    } else visibles.forEach(function (o) { nav.appendChild(boutonOnglet(o)); });
    var barre = gb ? navGroupes(gb, ici) : barreModules(), entrees = navEntrees(ici);
    document.body.classList.toggle('avec-barre-modules', !!barre);
    if (barre) zoneEntete.appendChild(barre);

    zoneContenu.style.minHeight = zoneContenu.offsetHeight + 'px';   // évite que la page se replie pendant la reconstruction
    vider(zoneContenu);
    var corps = h('div', { class: 'fenetre-corps' });
    zoneContenu.appendChild(h('section', { class: 'fenetre', 'aria-label': 'Fenêtre du module' }, entrees
      ? [h('div', { class: 'fenetre-tete' }, titreFenetre(ici), entrees), visibles.length > 1 ? h('div', { class: 'fenetre-tete fenetre-tete-module' }, nav) : null]
      : h('div', { class: 'fenetre-tete' }, titreFenetre(ici), nav), corps));
    // Petit écran : la partie affichée du groupe reste visible dans la rangée qui défile
    var courante = entrees && entrees.querySelector('[aria-current]');
    if (courante) entrees.scrollLeft = Math.max(0, courante.offsetLeft - entrees.offsetLeft - 40);
    var vues = { aucun: function () { return h('p', { class: 'muted', text: 'Aucun onglet n’est ouvert à vos rôles : demandez à l’administrateur de vérifier vos accès.' }); }, journal: vueJournal, admin: function () { return vueAdmin('general'); }, groupes: function () { return SIC.ui.vueGroupes ? SIC.ui.vueGroupes() : h('p', { class: 'muted', text: 'Groupes indisponibles.' }); } };
    modulesAdmin().forEach(function (x) { vues['admin-' + x[0]] = function () { return vueAdmin(x[0]); }; });
    vues.aujourdhui = function () { return SIC.ui.vueAujourdhui ? SIC.ui.vueAujourdhui() : vues.aucun(); };
    vues.usage = function () { return SIC.ui.usage ? SIC.ui.usage.vue() : h('p', { class: 'muted', text: 'Mesure d’usage indisponible.' }); };
    vues.validations = function () { return SIC.ui.validations ? SIC.ui.validations.vue() : h('p', { class: 'muted', text: 'Validations indisponibles.' }); };
    vues['admin-installes'] = function () { return SIC.ui.modulesInstalles ? SIC.ui.modulesInstalles.vue() : h('p', { class: 'muted', text: 'Écran indisponible.' }); };
    vues['admin-accueil'] = function () { return SIC.ui.vueAccueilAdmin ? SIC.ui.vueAccueilAdmin() : vueAdmin('general'); };
    // Disposition de « Aujourd'hui » réglée par le cadre pour ses services (0.126.0)
    vues['cadre-aujourdhui'] = function () { return h('div', { class: 'pile' }, SIC.ui.dispositionAujourdhui ? SIC.ui.dispositionAujourdhui.panneau() : null, SIC.ui.barreParGroupes ? SIC.ui.barreParGroupes.panneau() : null); };
    vues['cadre-connexions'] = function () { return h('div', { class: 'pile' }, SIC.ui.connexions.panneaux()); };
    modulesCadre().forEach(function (m) { vues['cadre-' + m.id] = function () { return h('div', { class: 'pile' }, m.interface.admin.cadre()); }; });
    var mAff = moduleAffiche(), vuesAff = (mAff.interface && mAff.interface.vues) || {}, vuesModule = interfaceModule().vues || {};
    var mPat = SIC.modules.obtenir('patients'), vuesPat = (mPat && mPat.interface && mPat.interface.vues) || {};
    var vue = vues[App.onglet] || (App.fenetre === 'patients' ? vuesPat[App.onglet] : null) || vuesAff[App.onglet] || vuesModule[App.onglet] || vuesAff[(mAff.vues.onglets[0] || {}).code] || vues.aucun;
    // Charte de confidentialité des intervenants extérieurs (0.31.0) : à accepter avant tout affichage
    try { var ch = SIC.ui.delegations && SIC.ui.delegations.charte ? SIC.ui.delegations.charte() : null; if (ch) { corps.appendChild(ch); return; } } catch (e) { /* sans charte */ }
    if (par) {
      try { corps.appendChild(SIC.ui.parametres.vue({ onglets: visibles, rubriques: estAdmin ? rubriquesAdmin() : {}, vue: function () { return vue(maintenant); } })); }
      catch (e) { corps.appendChild(h('div', { class: 'erreur', text: 'Erreur d’affichage : ' + e.message })); console.error(e); }
      return;
    }
    if (App.fenetre !== 'patients' && App.fenetre !== 'aujourdhui' && mAff === moduleActif() && !s.accesModule() && App.onglet !== 'journal' && !estOngletAdmin(App.onglet)) {
      corps.appendChild(h('div', { class: 'panneau vide', text: 'Les données du module « ' + moduleActif().libelle + ' » ne vous sont pas remises : vous n’y avez pas de rôle, ou il n’est activé pour aucun de vos services. Demandez à l’administrateur si vous devez y avoir accès.' }));
      return;
    }
    var affectes = (s.compteEffectif().services || []).filter(function (c) { return tousServices().some(function (x) { return x.code === c; }); });
    if (!mesSv.length && !estAdmin && affectes.length) { corps.appendChild(h('div', { class: 'panneau vide', text: 'Le module « ' + mAff.libelle + ' » n’est activé pour aucun de vos services. Demandez à l’administrateur de vérifier son activation (Administration → Établissement et services).' })); return; }
    if (!mesSv.length && !estAdmin) { corps.appendChild(h('div', { class: 'panneau vide', text: 'Aucun service ne vous est affecté. Demandez à l’administrateur de vous en attribuer un.' })); return; }
    // Agent ajouté à un groupe d'agents : information affichée dans toutes les fenêtres jusqu'à « Vu »
    // Prêts de droits (0.31.0) : « Vous remplacez… », et au retour de l'absent « Pendant votre absence… »
    var messages = [];
    try { var bpr = SIC.ui.delegations && SIC.ui.delegations.bandeau ? SIC.ui.delegations.bandeau() : null; if (bpr) messages.push(bpr); } catch (e) { /* sans effet sur la vue */ }
    try { var bg = SIC.ui.bandeauAjoutsGroupes ? SIC.ui.bandeauAjoutsGroupes() : null; if (bg) messages.push(bg); } catch (e) { /* sans effet sur la vue */ }
    // Médecins non répertoriés à confirmer : information des gestionnaires de la liste (cadre et secrétaire par défaut)
    try { var bm = SIC.ui.medecins && SIC.ui.medecins.bandeauAConfirmer ? SIC.ui.medecins.bandeauAConfirmer() : null; if (bm) messages.push(bm); } catch (e) { /* sans effet sur la vue */ }
    try { var bp = SIC.ui.psychologues && SIC.ui.psychologues.bandeauAConfirmer ? SIC.ui.psychologues.bandeauAConfirmer() : null; if (bp) messages.push(bp); } catch (e) { /* sans effet sur la vue */ }
    if (messages.length) corps.appendChild(messagesPerso(messages));
    try { var vueEl = vue(maintenant); corps.appendChild(vueEl); if (!estOngletAdmin(App.onglet)) replierVue(vueEl, App.fenetre + '|' + App.onglet); }
    catch (e) { corps.appendChild(h('div', { class: 'erreur', text: 'Erreur d’affichage : ' + e.message })); console.error(e); }
  }
  /**
   * Messages pour l'agent (remplacement, retour d'absence, groupes, médecins et psychologues à confirmer) : en entier dans
   * « Aujourd'hui », repliés sur une ligne dans les autres fenêtres (0.79.0, constat E1 de l'audit) ; l'agent les
   * déplie au besoin, et ce choix vaut pour la session.
   */
  function messagesPerso(messages) {
    var nb = messages.reduce(function (n, m) { return n + Math.max(1, m.classList && m.classList.contains('pile') ? m.children.length : 1); }, 0);
    if (App.fenetre === 'aujourdhui') return h('div', { class: 'pile messages-perso' }, messages);
    var rempl = null;
    messages.forEach(function (m) { var b = m.querySelector && m.querySelector('b'); if (!rempl && b && /^Vous remplacez/.test(b.textContent)) rempl = b.textContent; });
    var d = h('details', { class: 'messages-perso', open: !!App.messagesOuverts, ontoggle: function () { App.messagesOuverts = d.open; } },
      h('summary', {}, h('b', { text: nb > 1 ? nb + ' messages pour vous' : 'Un message pour vous' }), rempl ? ' — ' + rempl : null),
      h('div', { class: 'pile' }, messages));
    return d;
  }
  /**
   * Même logique partout (décision du porteur du 12 novembre 2026) : une page de module ou une fiche à partir de trois
   * panneaux titrés les présente repliables (le premier ouvert), avec « Tout déplier » et « Tout replier ».
   */
  function panneauxDe(racine) {
    return Array.prototype.filter.call(racine.querySelectorAll('section.panneau'), function (p) { var x = p.parentNode; while (x && x !== racine) { if (x.classList && x.classList.contains('panneau')) return false; x = x.parentNode; } return !!titrePanneau(p); });
  }
  function replierVue(racine, prefixe, seuil) {
    if (!racine || racine.nodeType !== 1) return;
    var ps = panneauxDe(racine);
    if (ps.length < (seuil || 3) || ps.some(function (p) { return p.classList.contains('repliable'); })) return;
    var cmd = replierPanneaux(ps, prefixe, seuil || 3);
    if (cmd) ps[0].parentNode.insertBefore(cmd, ps[0]);
  }

  // ---------------------------------------------------------------- Journal
  // ---------------------------------------------------------------- Annulation depuis le journal
  function boutonAnnulationJournal(etat, e) {
    var a = N.annulabilite(etat, e);
    if (!a || !App.session.peut(a.droit) || !App.session.peut('ANNULATION') || !App.session.annulableAuJournal(e)) return null;
    return h('button', { class: 'btn petit', title: a.action === 'retablir' ? 'Annuler cette annulation : la saisie d’origine produit de nouveau son effet' : 'Annuler cette saisie (motif obligatoire ; elle reste au journal)', onclick: function () { modaleAnnulationJournal(e, a); } }, a.action === 'retablir' ? 'Rétablir' : 'Annuler');
  }
  function modaleAnnulationJournal(e, a) {
    var motif = h('textarea', { rows: 2, placeholder: a.action === 'retablir' ? 'Ex. : annulation faite par erreur' : 'Ex. : saisie en double, erreur de patient…' });
    var cible = a.cible;
    var effet = a.action === 'retablir' ? 'La saisie annulée produit de nouveau son effet.' : ((journalDe(cible).effetAnnulation && journalDe(cible).effetAnnulation(cible)) || 'La saisie cesse de produire son effet (échéances, registre et statistiques sont recalculés).');
    modale(a.action === 'retablir' ? 'Rétablir une saisie annulée' : 'Annuler une saisie', h('div', { class: 'pile' },
      h('div', { class: 'recap' },
        h('div', {}, h('b', { text: journalDe(cible).libelleType(cible.type) + ' — ' }), date(Date.parse(cible.at)) + ', ' + App.session.nomAuteur(cible.by)),
        h('div', { text: journalDe(cible).resume(cible) })),
      h('div', { class: 'alerte', text: effet + ' Rien n’est effacé : la saisie et son annulation restent au journal, et l’annulation peut elle-même être annulée.' }),
      h('label', {}, 'Motif (obligatoire)', motif)), [
      { texte: 'Fermer' },
      { texte: a.action === 'retablir' ? 'Rétablir' : 'Annuler la saisie', classe: a.action === 'retablir' ? 'primaire' : 'danger', action: async function () {
        if (!motif.value.trim()) { motif.focus(); throw new Error('Indiquez le motif.'); }
        await App.session.enregistrer('ANNULATION', { cible: e.id, motif: motif.value.trim() });
        toast(a.action === 'retablir' ? 'Saisie rétablie.' : 'Saisie annulée.');
      } }], { focus: motif });
  }

  /** Saisies du journal visibles par l'agent connecté (niveau de ses rôles, Rôles et accès). */
  function journalVisible() {
    var etat = st();
    return droits().journalVisible(etat.journal, App.session.compteEffectif(), config(), function (e) { return moduleActif().saisies.services(etat, e); }, {
      apercu: !!App.session.apercu,
      peut: function (droit) { return App.session.peut(droit); },
      droitLecture: function (e) { return SIC.modules.droitLectureJournal ? SIC.modules.droitLectureJournal(etat, e) : null; }
    });
  }
  /** Conflits dont les deux saisies sont visibles par l'agent connecté. */
  function conflitsVisibles() {
    var etat = st();
    if (droits().niveauJournal(App.session.roles(), config()) === 'complet') return etat.conflits;
    var vis = {}; journalVisible().forEach(function (e) { vis[e.id] = 1; });
    return etat.conflits.filter(function (c) { return vis[c.retenu] || vis[c.concurrent]; });
  }

  function vueJournal() {
    var etat = st(), niveau = droits().niveauJournal(App.session.roles(), config());
    if (niveau === 'aucun') return h('p', { class: 'muted', text: 'Le journal n’est pas accessible avec vos rôles.' });
    var visibles = journalVisible(), conflitsV = conflitsVisibles();
    var conflitsIds = {};
    conflitsV.forEach(function (c) { conflitsIds[c.concurrent] = c; conflitsIds[c.retenu] = c; });
    var peutArbitrer = App.session.peut('ANNULATION');
    var blocConflits = conflitsV.length ? h('section', { class: 'panneau' },
      h('h2', { text: 'Saisies en conflit à arbitrer' }),
      h('p', { class: 'muted', text: 'Deux saisies concurrentes portent sur la même donnée. La première est appliquée ; aucune n’est perdue. Choisissez celle à conserver.' }),
      conflitsV.map(function (c) {
        var a = etat.parId[c.retenu], b = etat.parId[c.concurrent];
        function choix(garder, annuler) {
          return h('button', { class: 'btn petit', disabled: !peutArbitrer, onclick: async function () {
            try { await App.session.enregistrer('ANNULATION', { cible: annuler.id, motif: 'Arbitrage de conflit : saisie de ' + App.session.nomAuteur(garder.by) + ' conservée' }); toast('Conflit arbitré.'); }
            catch (e) { SIC.ui.alerte(e.message); }
          } }, 'Garder');
        }
        return h('div', { class: 'recap' },
          h('div', {}, h('b', { text: 'Appliquée : ' }), journalDe(a).resume(a), ' — ', App.session.nomAuteur(a.by), ' ', choix(a, b)),
          h('div', {}, h('b', { text: 'Concurrente : ' }), journalDe(b).resume(b), ' — ', App.session.nomAuteur(b.by), ' ', choix(b, a)));
      })) : null;
    var complet = niveau === 'complet';
    var manquants = complet && App.session.manquantsReels().length ? h('div', { class: 'erreur', text: App.session.manquantsReels().length + ' saisie(s) manquante(s) dans le dossier (fichier supprimé ou non encore synchronisé) : ' + etat.manquants.map(function (x) { return x.manque; }).join(', ') + '. Détail, réparation depuis une copie ou prise d’acte : Administration → Sauvegardes et exports.' }) : null;
    var rejetes = complet && App.session.rejetes.length ? h('div', { class: 'erreur', text: App.session.rejetes.length + ' fichier(s) illisible(s) ou altéré(s) ignoré(s) : ' + App.session.rejetes.map(function (r) { return r.nom; }).join(', ') }) : null;

    var lignes = visibles.slice().reverse().slice(0, 400);
    var portee = complet ? null : h('p', { class: 'muted', text: niveau === 'siennes' ? 'Vous voyez vos propres saisies (réglage de vos rôles).' : 'Vous voyez les saisies concernant vos services et vos propres saisies (réglage de vos rôles).' });
    interfaceModule().journal.preparer();
    return h('div', {},
      h('div', { class: 'barre' }, h('h1', { text: 'Journal des saisies' }), h('div', { class: 'espace' }), h('small', { class: 'muted', text: (complet ? etat.journal.length + ' saisies' : visibles.length + ' saisies affichées') + ', chacune dans un fichier chiffré distinct, jamais modifié.' })),
      portee, rejetes, manquants, blocConflits,
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Saisi le', 'Auteur', 'Action', 'Détail', ''].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, lignes.map(function (e) {
          var annule = etat.annules[e.id];
          return h('tr', { class: annule ? 'ancienne' : '' },
            h('td', { class: 'nowrap', text: date(Date.parse(e.at)) }),
            h('td', { text: App.session.nomAuteur(e.by) + (e.pour ? ' pour le compte de ' + App.session.nomAuteur(e.pour) : '') }),
            h('td', {}, (journalDe(e).action || interfaceModule().journal.action)(e)),
            h('td', {}, journalDe(e).resume(e)),
            h('td', {}, annule ? h('span', { class: 'badge', text: 'annulée' }) : null, conflitsIds[e.id] ? h('span', { class: 'badge bad', text: 'conflit' }) : null),
            h('td', { class: 'actions-ligne' }, boutonAnnulationJournal(etat, e)));
        })))),
      visibles.length > 400 ? h('p', { class: 'muted', text: 'Affichage limité aux 400 saisies les plus récentes.' }) : null);
  }

  // ================================================================ Fenêtres
  function modale(titre, contenu, boutons, options) {
    return new Promise(function (resoudre) {
      var zoneErr = h('div');
      var d = h('dialog', { 'aria-label': titre, class: [options && options.large ? 'large' : '', options && options.classe ? options.classe : ''].join(' ').trim() || null });
      function fermer(v) { d.close(); d.remove(); resoudre(v); rendreContenu(); }
      var pied = h('div', { class: 'pied' });
      boutons.forEach(function (b) {
        pied.appendChild(h('button', { class: 'btn ' + (b.classe || ''), type: 'button', onclick: async function (ev) {
          if (!b.action) return fermer(null);
          var bt = ev.currentTarget; bt.disabled = true; erreurDans(zoneErr, null);
          try { var r = await b.action(); if (r !== false) fermer(r === undefined ? true : r); }
          catch (e) { erreurDans(zoneErr, e); zoneErr.scrollIntoView({ block: 'nearest' }); }
          finally { bt.disabled = false; }
        } }, b.texte));
      });
      d.appendChild(h('div', { class: 'tete' }, h('h2', { text: titre }), h('button', { class: 'btn petit', 'aria-label': 'Fermer', onclick: function () { fermer(null); } }, '✕')));
      d.appendChild(h('div', { class: 'corps' }, zoneErr, contenu));
      if (contenu && contenu.nodeType === 1) replierVue(contenu, 'fenetre|' + titre.replace(/ — .*$/, '').slice(0, 50));
      d.appendChild(pied);
      d.addEventListener('cancel', function (ev) { ev.preventDefault(); fermer(null); });
      document.body.appendChild(d);
      d.showModal();
      if (options && options.focus) setTimeout(function () { options.focus.focus(); }, 30);
    });
  }

  // ---------------------------------------------------------------- Mot de passe
  function modaleMonMotDePasse() {
    var a = h('input', { type: 'password', autocomplete: 'new-password' }), b = h('input', { type: 'password', autocomplete: 'new-password' });
    var s = App.session, mesCles = (s.coffre.emballages || []).filter(function (e) { return e.methode === 'cle' && e.userId === s.utilisateur.id; }).length;
    var avis = s.coffre.version === 2 && mesCles ? h('p', { class: 'alerte', text: 'Votre clé personnelle sera renouvelée : vos clés de sécurité (' + mesCles + ') seront retirées et seront à réenregistrer.' }) : null;
    var double = !!s.connexionDouble, cleDispo = s.coffre.version === 2 && !s.formation && C.webauthnDisponible() && s.utilisateur.id !== 'secours';
    var nbCles = double ? s.mesClesSecondFacteur().length : 0;
    if (double) avis = h('p', { class: 'info', text: nbCles > 1
      ? 'Votre connexion demande le mot de passe et une clé de sécurité : présentez l’une de vos ' + nbCles + ' clés, puis chacune des autres pour la garder (une clé non présentée sera retirée).'
      : 'Votre connexion demande le mot de passe et votre clé de sécurité : la clé vous sera demandée pour enregistrer le nouveau mot de passe.' });
    var boutons = [
      { texte: 'Annuler' },
      { texte: 'Changer', classe: 'primaire', action: async function () {
        verifierNouveauMotDePasse(a.value, b.value);
        var r = await App.session.changerMonMotDePasse(a.value, { presenter: presenterCle });
        toast('Mot de passe modifié.' + (r && r.abandonnees && r.abandonnees.length ? ' Clé(s) non présentée(s), retirée(s) : ' + r.abandonnees.join(', ') + '.' : ''));
      } }];
    // Plusieurs clés de sécurité (0.110.0) : liste, clé de rechange, retrait d'une clé perdue
    if (double && cleDispo) boutons.splice(1, 0, { texte: 'Mes clés de sécurité…', action: function () { setTimeout(modaleMesCles, 0); } });
    // Second facteur (0.75.0) : associer une clé de sécurité au mot de passe (ou la remplacer), avec ce nouveau mot de passe
    if (cleDispo) boutons.splice(1, 0, { texte: double ? 'Changer, avec une nouvelle clé' : 'Changer et associer une clé de sécurité', action: async function () {
      verifierNouveauMotDePasse(a.value, b.value);
      var lib = await SIC.ui.demander('Branchez la clé de sécurité à associer à votre mot de passe.\nNom de cette clé :', 'Clé de sécurité');
      if (lib === null) return false;
      await App.session.activerSecondFacteur(a.value, lib);
      toast('Mot de passe modifié ; la connexion demandera votre clé de sécurité, puis votre mot de passe.');
    } });
    modale('Changer mon mot de passe', h('div', { class: 'pile' }, avis, h('label', {}, 'Nouveau mot de passe', a), h('label', {}, 'Confirmation', b),
      h('small', { class: 'muted', text: consigneMotDePasse() }),
      cleDispo && !double ? h('small', { class: 'muted', text: 'Second facteur : en associant une clé de sécurité, la connexion demandera la clé puis le mot de passe ; sans la clé, le mot de passe seul n’ouvrira plus rien.' }) : null), boutons, { focus: a });
  }

  /** Demande à l'agent de présenter une autre de ses clés de sécurité (changement de mot de passe, retrait d'une clé). */
  function presenterCle(libelle) {
    return SIC.ui.confirmer('Présentez maintenant votre clé « ' + libelle + ' » pour la garder.\n\nAnnuler : cette clé sera retirée (à réenregistrer plus tard).');
  }
  /** Clés de sécurité associées au mot de passe de l'agent (0.110.0) : clé de rechange, retrait d'une clé perdue. */
  function modaleMesCles() {
    var s = App.session, cles = s.mesClesSecondFacteur(), max = SIC.Session.MAX_CLES_FACTEUR || 5;
    var mdp = h('input', { type: 'password', autocomplete: 'current-password' });
    var lib = h('input', { type: 'text', maxlength: '60', value: 'Clé de rechange', 'aria-label': 'Nom de la nouvelle clé' });
    var choix = null;
    var liste = h('ul', { class: 'liste-simple' }, cles.map(function (c) {
      var r = h('input', { type: 'radio', name: 'cle-retrait', value: c.id, onchange: function () { choix = c.id; } });
      return h('li', {}, h('label', {}, cles.length > 1 ? r : null, ' ' + c.libelle + (c.uv ? ' (avec code)' : '') + ' — ' + c.rpId));
    }));
    modale('Mes clés de sécurité', h('div', { class: 'pile' },
      h('p', { text: 'Chacune de ces clés, avec votre mot de passe, ouvre votre session. Gardez une clé de rechange en lieu sûr : si vous perdez votre clé, vous continuez avec l’autre, sans passer par l’administrateur.' }),
      liste,
      h('label', {}, 'Votre mot de passe actuel', mdp),
      cles.length < max ? h('label', {}, 'Nom de la clé à ajouter', lib) : h('small', { class: 'muted', text: 'Nombre maximal de clés atteint (' + max + ').' }),
      h('small', { class: 'muted', text: 'Ajouter : présentez d’abord une clé déjà associée, puis branchez la nouvelle. Retirer (clé perdue) : votre clé personnelle est renouvelée pour que la clé retirée n’ouvre plus rien ; présentez l’une des clés gardées, puis chacune des autres.' })),
      [{ texte: 'Fermer' },
        cles.length > 1 ? { texte: 'Retirer la clé cochée', classe: 'danger', action: async function () {
          if (!choix) throw new Error('Cochez la clé à retirer.');
          var r = await s.retirerCleSecondFacteur(choix, mdp.value, presenterCle);
          toast('Clé retirée, clé personnelle renouvelée.' + (r && r.abandonnees && r.abandonnees.length ? ' Clé(s) non présentée(s), retirée(s) aussi : ' + r.abandonnees.join(', ') + '.' : ''));
        } } : null,
        cles.length < max ? { texte: 'Ajouter une clé', classe: 'primaire', action: async function () {
          await s.ajouterCleSecondFacteur(mdp.value, lib.value.trim() || 'Clé de rechange');
          toast('Clé de sécurité ajoutée.');
        } } : null].filter(Boolean), { focus: mdp });
  }

  // ================================================================ Administration
  function lignesDe(t) { return t.value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function zoneTexte(valeur, lignes) { return h('textarea', { rows: lignes || 4, class: 'mono', spellcheck: 'false' }, valeur); }
  async function enregistrerConfig(changements) {
    var cfg = config(), n = 0;
    for (var i = 0; i < changements.length; i++) {
      if (JSON.stringify(cfg[changements[i][0]]) !== JSON.stringify(changements[i][1])) { await App.session.enregistrer('CONFIG', { cle: changements[i][0], valeur: changements[i][1] }); n++; if (changements[i][0] === 'affichage') retenirAccueil(); }
    }
    toast(n ? 'Paramétrage enregistré (' + n + ' modification' + (n > 1 ? 's' : '') + ').' : 'Aucune modification.');
  }
  function boutonEnregistrer(fn) {
    return h('div', { class: 'actions' }, h('button', { class: 'btn primaire', onclick: async function (ev) {
      var b = ev.currentTarget; b.disabled = true;
      try { await fn(); } catch (err) { SIC.ui.alerte(err.message); } finally { b.disabled = false; }
    } }, 'Enregistrer'));
  }
  function periodeDepuis(x, l) {
    if (x.length !== 4 || !/^\d\d:\d\d$/.test(x[2]) || !/^\d\d:\d\d$/.test(x[3])) throw new Error('Période mal formée : ' + l);
    return { code: x[0], libelle: x[1], debut: x[2], fin: x[3] };
  }

  /** Onglet de l'administration, un groupe de rubriques à la fois : 'general' ou l'identifiant d'un module. */
  function vueAdmin(groupe) {
    var m = SIC.modules.obtenir(groupe);
    return sousOngletsAdmin(rubriquesAdmin()[groupe] || [], groupe === 'general' ? 'Réglages généraux' : 'Administration' + (m ? ' — ' + m.libelle : ''));
  }
  /** Sous-onglets de l'administration : seul le contenu du sous-onglet choisi est affiché. */
  function sousOngletsAdmin(liste, titre) {
    if (!liste.length) return h('div', { class: 'panneau vide', text: 'Aucun réglage pour ce module.' });
    if (!liste.some(function (x) { return x[0] === App.sousOngletAdmin; })) App.sousOngletAdmin = liste[0][0];
    var actif = liste.filter(function (x) { return x[0] === App.sousOngletAdmin; })[0];
    var nav = h('nav', { class: 'sous-onglets', 'aria-label': 'Rubriques de l’administration' }, liste.map(function (x) {
      return h('button', { type: 'button', 'aria-current': x[0] === App.sousOngletAdmin ? 'page' : null, onclick: function () {
        App.sousOngletAdmin = x[0];
        try { localStorage.setItem('sic-admin', x[0]); } catch (e) { /* stockage indisponible */ }
        rendreContenu();
      } }, x[1]);
    }));
    // Rubrique longue (0.43.0) : panneaux repliables, le premier ouvert
    var cmd = replierPanneaux(actif[2], 'admin|' + App.onglet + '|' + actif[0], 2);
    return h('div', {}, h('h1', { text: titre }), liste.length > 1 ? nav : null, h('div', { class: 'contenu-sous-onglet' }, cmd, actif[2]));
  }
  /** Rubriques de l'administration : { general, <module> } → [[code, libellé, panneaux]]. */
  function rubriquesAdmin() {
    var s = App.session, cfg = config();
    // -- Migration vers le trousseau de clés (coffre version 1, étape 4)
    var pTrousseau = null;
    if (s.migrationTrousseauPossible() && !s.formation) {
      pTrousseau = h('section', { class: 'panneau' }, h('h2', { text: 'Protection des données : passage au trousseau de clés' }),
        h('p', { text: 'Ce dossier est protégé par une clé unique, détenue par tous les comptes. Le trousseau donne à chaque droit sa propre clé : un agent ne reçoit que les clés de ce à quoi il a droit, et le code de secours ouvre toujours tout.' }),
        h('ul', {},
          h('li', { text: 'Aucune saisie n’est modifiée : l’historique reste lisible comme aujourd’hui ; seules les saisies à venir sont cloisonnées.' }),
          h('li', { text: 'Vous gardez votre mot de passe. Les autres comptes actifs reçoivent un mot de passe provisoire (fiches de remise à imprimer), à changer à leur prochaine connexion.' }),
          h('li', { text: 'Les clés de sécurité (YubiKey) sont à réenregistrer et la copie du coffre sous scellé est à refaire.' }),
          h('li', { text: 'L’ancien coffre reste dans l’historique du coffre : il peut être remis en place depuis cet onglet (« Revenir à la clé unique »), mais les saisies faites après la migration ne seraient plus lisibles.' })),
        h('div', { class: 'actions' }, h('button', { class: 'btn primaire', onclick: function () { modaleMigrationTrousseau(); } }, 'Passer au trousseau…')));
    }
    else if (s.coffre && s.coffre.migreLe && !s.formation && s.utilisateur.id !== 'secours' && (s.utilisateur.roles || []).indexOf('ADMIN') >= 0) {
      pTrousseau = h('section', { class: 'panneau' }, h('h2', { text: 'Trousseau de clés' }),
        h('p', { class: 'muted', text: 'Trousseau en place depuis le ' + date(Date.parse(s.coffre.migreLe)) + '. En cas de difficulté, l’ancien coffre (clé unique) peut être remis en place tant qu’il figure dans l’historique du coffre.' }),
        h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async function () {
          try {
            if (!(await s.retourAvantTrousseauPossible())) throw new Error('L’ancien coffre ne figure plus dans l’historique du coffre.');
            if (!await SIC.ui.confirmer('Revenir à la clé unique ?\n\nLes saisies faites depuis la migration ne seront plus lisibles. Chaque agent se reconnectera avec son mot de passe d’avant la migration ; les mots de passe provisoires et le code de secours créés à la migration ne serviront plus.')) return;
            await s.revenirAvantTrousseau();
            verrouiller('Ancien coffre remis en place : reconnectez-vous avec votre mot de passe d’avant la migration.');
          } catch (err) { SIC.ui.alerte(err.message); }
        } }, 'Revenir à la clé unique…')));
    }
    var pAttestation = panneauAttestation(s), pSignatures = panneauSignatures(s), pConnexion = panneauConnexion(s), pCourbe = panneauCourbe(s);
    // -- Trousseaux incomplets (coffre version 2) : clés à réémettre
    var incomplets = s.trousseauxIncomplets ? s.trousseauxIncomplets() : [];
    // Remises à confirmer (correctif du 15 novembre 2026) : une clé nouvelle n'est remise d'office que si elle découle
    // d'un acte de l'administrateur ; les autres, et les comptes d'intervenants demandés, attendent sa confirmation ici
    var remises = s.remisesAConfirmer ? s.remisesAConfirmer() : [], demandes = s.demandesComptesAConfirmer ? s.demandesComptesAConfirmer() : [];
    var LIB_MOTIF = { compte: 'rôles et services du compte', pret: 'prêt de droits', roleService: 'rôle selon le service' };
    var parAgent = [];
    remises.forEach(function (r) {
      var a = parAgent.filter(function (x) { return x.id === r.id; })[0];
      if (!a) parAgent.push(a = { id: r.id, nom: r.nom, lignes: [] });
      a.lignes.push(r);
    });
    function motifs(lignes) {
      var vus = [];
      lignes.forEach(function (r) { var t = LIB_MOTIF[r.motif] + (r.detail ? ' (' + r.detail + ')' : ''); if (vus.indexOf(t) < 0) vus.push(t); });
      return vus.join(' ; ');
    }
    async function remettre(liste) {
      try { s.erreurDroits = null; var r = await s.confirmerRemises(liste); toast(r.change ? 'Clés remises.' : 'Aucune clé à remettre.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); }
    }
    // Refus (0.72.0) : un prêt refusé est annulé ; les autres remises refusées ne sont plus proposées jusqu'à la levée du refus
    async function refuser(liste, qui) {
      var raison = await SIC.ui.demander('Refuser la remise des clés à ' + qui + ' ?\nMotif montré au cadre (facultatif, court, sans donnée de patient) :', '');
      if (raison === null) return;
      try { await s.refuserRemises(liste, raison); toast('Remise refusée.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); }
    }
    var refusees = s.remisesRefusees ? s.remisesRefusees() : [];
    var sansRemise = incomplets.filter(function (x) { return !parAgent.some(function (a) { return a.id === x.id; }) && !refusees.some(function (r) { return r.id === x.id; }); });
    var pIncomplets = remises.length || demandes.length || refusees.length || sansRemise.length || s.erreurDroits ? h('section', { class: 'panneau' }, h('h2', { text: 'Clés à remettre' }),
      remises.length ? [
        h('div', { class: 'alerte', text: parAgent.length + ' compte(s) attendent votre confirmation pour recevoir des clés.' }),
        h('p', { class: 'muted', text: 'Une clé nouvelle n’est remise d’office que si elle découle d’un changement que vous faites vous-même (compte créé ou modifié, réglage enregistré). Celles-ci découlent d’un réglage écrit par un autre agent (prêt de droits, rôle selon le service) ou trouvé à votre connexion. Vérifiez qui reçoit quoi ; en cas de doute, ne confirmez pas et consultez le journal.' }),
        h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { text: 'Agent' }), h('th', { text: 'Clés' }), h('th', { text: 'D’après' }), h('th', { 'aria-label': 'Action' }))),
          h('tbody', {}, parAgent.map(function (a) {
            return h('tr', {}, h('td', { text: a.nom }), h('td', { text: a.lignes.map(function (r) { return r.libelle; }).join(', ') }), h('td', { text: motifs(a.lignes) }),
              h('td', { class: 'actions-ligne' }, h('button', { class: 'btn petit primaire', type: 'button', onclick: function () { remettre(a.lignes); } }, 'Remettre'),
                h('button', { class: 'btn petit danger', type: 'button', onclick: function () { refuser(a.lignes, a.nom); } }, 'Refuser')));
          })))),
        h('div', { class: 'actions' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { remettre(null); } }, 'Tout remettre'))] : null,
      demandes.length ? [
        h('div', { class: 'alerte', text: demandes.length + ' demande(s) de compte d’intervenant extérieur attendent votre confirmation.' }),
        h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { text: 'Intervenant' }), h('th', { text: 'Demande' }), h('th', { text: 'Demandée par' }), h('th', { 'aria-label': 'Action' }))),
          h('tbody', {}, demandes.map(function (d) {
            return h('tr', {}, h('td', { text: d.nom + (d.login ? ' (' + d.login + ')' : '') }),
              h('td', { text: (d.action === 'creer' ? 'création' : 'modification') + ' — ' + ((d.services || []).map(libService).join(', ') || 'aucun service') + (d.finValidite ? ' — jusqu’au ' + String(d.finValidite).split('-').reverse().join('/') : '') }),
              h('td', { text: d.auteur }),
              h('td', { class: 'actions-ligne' }, h('button', { class: 'btn petit', type: 'button', onclick: async function () {
                try { await s.confirmerDemandesComptes([d.id]); toast('Demande traitée.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); }
              } }, d.action === 'creer' ? 'Créer le compte' : 'Appliquer'),
                h('button', { class: 'btn petit danger', type: 'button', onclick: async function () {
                  var raison = await SIC.ui.demander('Refuser la demande concernant ' + d.nom + ' ?\nMotif montré au cadre (facultatif, court) :', '');
                  if (raison === null) return;
                  try { await s.refuserDemandesComptes([d.id], raison); toast('Demande refusée.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); }
                } }, 'Refuser')));
          }))))] : null,
      refusees.length ? [
        h('h3', { text: 'Remises refusées' }),
        h('p', { class: 'muted', text: 'Ces clés restent dues d’après les réglages, mais vous en avez refusé la remise. Levez le refus pour qu’elles attendent de nouveau votre confirmation.' }),
        h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { text: 'Agent' }), h('th', { text: 'Clé' }), h('th', { text: 'Refusée le' }), h('th', { text: 'Motif' }), h('th', { 'aria-label': 'Action' }))),
          h('tbody', {}, refusees.map(function (r) {
            return h('tr', {}, h('td', { text: r.nom }), h('td', { text: r.libelle }), h('td', { text: String(r.refus.le || '').slice(0, 10).split('-').reverse().join('/') }), h('td', { text: r.refus.raison || '—' }),
              h('td', { class: 'actions-ligne' }, h('button', { class: 'btn petit', type: 'button', onclick: async function () {
                try { await s.leverRefusRemises([r]); toast('Refus levé.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); }
              } }, 'Lever le refus')));
          }))))] : null,
      sansRemise.length ? h('div', { class: 'alerte', text: sansRemise.length + ' compte(s) n’ont pas toutes les clés auxquelles ils ont droit : ' + sansRemise.map(function (x) { return x.nom; }).join(', ') + '.' }) : null,
      s.erreurDroits ? h('div', { class: 'alerte', text: 'Dernière mise à jour des clés en échec : ' + s.erreurDroits }) : null,
      sansRemise.length || s.erreurDroits ? [
        h('p', { class: 'muted', text: 'Un compte réactivé reçoit sa clé personnelle à la réinitialisation de son mot de passe. Pour les autres, la réémission complète les clés qu’ils détiennent déjà.' }),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: async function () {
          try { s.erreurDroits = null; var r = await s.appliquerDroits(); toast(r.change ? 'Clés réémises.' : 'Aucune clé à réémettre.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); }
        } }, 'Réémettre les clés'))] : null) : null;
    // Comptes qui suivent un pôle et dont les services ne sont plus ceux du pôle (14 novembre 2026)
    var ecartsP = M.ecartsPoles(config(), (s.comptes || []).filter(function (c) { return !c.provisoire; }));
    // Comptes provisoires (0.147.0) : en tête quand une décision est attendue, sinon après la liste des comptes (qui reste ouverte)
    var pProvisoires = SIC.ui.comptesProvisoires ? SIC.ui.comptesProvisoires.panneauAdmin() : null, provisoiresAttendus = !!pProvisoires && s.provisoiresAValider().some(function (c) { return SIC.comptesProvisoires.attendDecision(c.provisoire); });
    var pPoles = ecartsP.length ? h('section', { class: 'panneau' }, h('h2', { text: 'Comptes à mettre à jour selon leur pôle' }),
      h('ul', { class: 'liste-simple' }, ecartsP.map(function (e) { return h('li', { text: e.compte.nom + ' (pôle ' + e.pole.libelle + ')' + (e.ajoutes.length ? ' — à ajouter : ' + e.ajoutes.map(libService).join(', ') : '') + (e.retires.length ? ' — à retirer : ' + e.retires.map(libService).join(', ') : '') }); })),
      h('div', { class: 'actions' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function () { try { await appliquerPoles(ecartsP); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); } } }, 'Mettre à jour'))) : null;
    // Trousseau : clés détenues par chaque compte (coffre version 2)
    var resume = s.resumeTrousseau ? s.resumeTrousseau() : null;
    function libCle(n) { if (n === 'plateforme') return 'Plateforme'; var m = SIC.modules.obtenir(n); return m ? m.libelle : n; }
    // Clés de cloisonnement à l'intérieur d'un module (destinataires d'un message, partage d'un document, coordonnées d'un
    // service, données ajoutées, clé personnelle) : regroupées par famille, le détail reste dans une rubrique repliée
    var FAMILLES = [['m-', 'Messagerie : destinataires'], ['k-', 'Documents : partages'], ['e-', 'Équipe : coordonnées par service'], ['d-', 'Données ajoutées'], ['t-a.', 'Clés personnelles des agents']];
    function famille(n) { return FAMILLES.filter(function (f) { return n.indexOf(f[0]) === 0; })[0] || null; }
    function estModule(n) { return n === 'plateforme' || !!SIC.modules.obtenir(n) || !famille(n); }
    function resumeFamilles(liste) {
      return FAMILLES.map(function (f) { var k = liste.filter(function (n) { return famille(n) === f; }).length; return k ? f[1] + ' (' + k + ')' : null; }).filter(Boolean);
    }
    function celluleCles(c) {
      var x = resume.comptes[c.id];
      if (!c.actif) return h('td', {}, h('small', { class: 'muted', text: '—' }));
      if (!x) return h('td', {}, h('span', { class: 'badge', text: 'aucune : à réémettre' }));
      var mods = x.cles.filter(estModule).sort(function (a, b) { return a === 'plateforme' ? -1 : b === 'plateforme' ? 1 : libCle(a).localeCompare(libCle(b)); });
      var autres = x.cles.filter(function (n) { return !estModule(n); });
      return h('td', {}, h('small', { text: mods.map(libCle).join(', ') + (x.maitresses ? ' · clés maîtresses' : '') }),
        autres.length ? h('div', {}, h('small', { class: 'muted', title: resumeFamilles(autres).join(' ; '), text: '+ ' + autres.length + ' clé' + (autres.length > 1 ? 's' : '') + ' de cloisonnement' })) : null);
    }
    var detailCles = null;
    if (resume) {
      var noms = Object.keys(resume.cles), nm = noms.filter(estModule), na = noms.filter(function (n) { return !estModule(n); });
      var gen = function (n) { return resume.cles[n] > 1 ? ' (génération ' + resume.cles[n] + ')' : ''; };
      detailCles = h('div', { class: 'pile' },
        h('p', { class: 'muted', text: 'Trousseau de clés : ' + nm.length + ' clé' + (nm.length > 1 ? 's' : '') + ' de plateforme et de modules' + (na.length ? ' et ' + na.length + ' clé' + (na.length > 1 ? 's' : '') + ' de cloisonnement (' + resumeFamilles(na).join(' ; ') + ')' : '') + '. Un agent ne reçoit que les clés de ce à quoi il a droit ; une nouvelle génération est créée à chaque retrait de droit.' }));
      var rub = h('section', { class: 'panneau' }, h('h2', { text: 'Détail des clés' }),
        h('p', {}, h('b', { text: 'Plateforme et modules : ' }), h('span', { text: nm.map(function (n) { return libCle(n) + gen(n); }).join(' · ') })),
        FAMILLES.map(function (f) { var l = na.filter(function (n) { return famille(n) === f; }); return l.length ? h('p', {}, h('b', { text: f[1] + ' : ' }), h('small', { class: 'mono', text: l.map(function (n) { return n + gen(n); }).join(' · ') })) : null; }));
      rendreRepliable(rub, rub.querySelector('h2'), { cle: 'comptes-detail-cles', ouvert: false, resume: nm.length + na.length + ' clés' });
      detailCles.appendChild(rub);
    }
    var comptes = h('section', { class: 'panneau' }, h('h2', { text: 'Comptes' }),
      detailCles,
      h('p', { class: 'muted', text: 'Un compte peut cumuler plusieurs rôles. Les services affectés limitent ce que l’agent voit, à la connexion comme à la création d’une mesure ; un administrateur voit tous les services.' }),
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Nom', 'Identifiant', 'Rôles', 'Services', 'État'].concat(resume ? ['Clés'] : [], ['']).map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, s.comptes.filter(function (c) { return !c.provisoire; }).map(function (c) {
          var admin = droits().voitTousServices(c.roles, config());
          return h('tr', { class: c.actif ? '' : 'ancienne' },
            h('td', { text: c.nom }), h('td', { class: 'mono', text: c.login }),
            h('td', { text: c.roles.map(function (r) { return droits().libRole(config(), r); }).join(', ') }),
            h('td', {}, admin ? h('small', { text: c.roles.indexOf('ADMIN') >= 0 ? 'Tous (administrateur)' : 'Tous' }) : ((c.services || []).length ? (c.services || []).map(libService).join(', ') : h('span', { class: 'badge warn', text: 'aucun' }))),
            h('td', {}, h('span', { class: 'badge ' + (c.actif ? 'ok' : ''), text: c.actif ? 'actif' : 'désactivé' }), (function () {
              var v = SIC.comptes.validite(c, Date.now());
              if (!c.actif || !v.temporaire) return null;
              var fin = c.finValidite.split('-').reverse().join('/');
              return h('div', {}, h('span', { class: 'badge ' + (v.expire ? 'bad' : v.bientot ? 'warn' : ''), title: 'Compte temporaire : dernier jour d’accès le ' + fin, text: v.expire ? 'expiré le ' + fin : v.bientot ? 'expire le ' + fin + ' (' + v.jours + ' j)' : 'jusqu’au ' + fin }));
            })(), c.actif && c.mdpProvisoire ? h('div', {}, h('span', { class: 'badge warn', title: 'Le mot de passe sera changé à la prochaine connexion', text: 'mot de passe provisoire' })) : null,
              c.formation === false ? h('div', {}, h('span', { class: 'badge', text: 'sans mode formation' })) : null),
            resume ? celluleCles(c) : null,
            h('td', { class: 'actions-ligne' },
              h('button', { class: 'btn petit', onclick: function () { modaleCompte(c); } }, 'Modifier'), ' ',
              SIC.ui.champs && c.id !== 'secours' ? h('button', { class: 'btn petit', title: 'Fiche de l’agent : données ajoutées (données du personnel)', onclick: function () { SIC.ui.champs.ficheAgent(c); } }, 'Fiche') : null, ' ',
              h('button', { class: 'btn petit', onclick: function () { modaleReinit(c); } }, c.actif ? 'Réinitialiser le mot de passe' : 'Réactiver avec un mot de passe')));
        })))),
      (function () {
        var expires = s.comptes.filter(function (c) { return c.actif && SIC.comptes.validite(c, Date.now()).expire; });
        if (!expires.length) return null;
        return h('div', { class: 'alerte' }, expires.length + ' compte(s) temporaire(s) expiré(s) : ' + expires.map(function (c) { return c.nom; }).join(', ') + '. La connexion leur est déjà refusée ; les désactiver retire aussi leur mot de passe du coffre. ',
          h('button', { class: 'btn petit', onclick: async function () {
            if (!await SIC.ui.confirmer('Désactiver ' + expires.length + ' compte(s) expiré(s) ?')) return;
            for (var i = 0; i < expires.length; i++) await s.modifierRoles(expires[i].id, expires[i].roles, false, expires[i].services || []);
            toast('Comptes expirés désactivés.'); rendreContenu();
          } }, 'Désactiver les comptes expirés'));
      })(),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: function () { if (SIC.ui.actions.comptesEnLot) SIC.ui.actions.comptesEnLot(); } }, 'Créer des comptes en lot…'),
        h('button', { class: 'btn primaire', onclick: function () { modaleCompte(null); } }, '+ Nouveau compte')));

    var embs = s.coffre.emballages;
    var webauthn = C.webauthnDisponible();
    var deblocage = h('section', { class: 'panneau' }, h('h2', { text: 'Moyens de déblocage de la clé de données' }),
      h('p', { class: 'muted', text: 'Gardez au moins deux clés de sécurité d’administration (dont une au coffre) et le code de secours papier. Une clé est liée à l’adresse du site : à enregistrer dans chaque mode de déploiement utilisé.' }),
      h('div', { class: 'table-wrap' }, h('table', {}, h('tbody', {}, embs.map(function (e) {
        var lib = e.methode === 'mdp' ? (e.cle2 ? 'Mot de passe et clé « ' + (e.cle2.libelle || 'Clé de sécurité') + ' »' : 'Mot de passe') + ' — ' + s.nomAuteur(e.userId) : e.methode === 'cle' ? (e.libelle || 'Clé de sécurité') + ' — ' + s.nomAuteur(e.userId) + ' — ' + e.rpId : 'Code de secours papier';
        return h('tr', {}, h('td', {}, h('span', { class: 'badge', text: e.methode === 'mdp' ? 'mot de passe' : e.methode === 'cle' ? 'clé de sécurité' : 'secours' })), h('td', { text: lib }),
          h('td', { class: 'actions-ligne' }, e.methode === 'cle' ? h('button', { class: 'btn petit danger', onclick: async function () {
            // Trousseau : sa propre clé → mot de passe demandé, clé personnelle renouvelée (une clé perdue ne sert plus)
            if (s.coffre.version === 2 && e.userId && e.userId === s.utilisateur.id) {
              var mdp = h('input', { type: 'password', autocomplete: 'current-password' });
              modale('Retirer ma clé de sécurité', h('div', { class: 'pile' },
                h('p', { text: 'Votre clé personnelle sera renouvelée : la clé retirée n’ouvrira plus rien, même retrouvée. Vos autres clés de sécurité seront aussi à réenregistrer.' }),
                h('label', {}, 'Votre mot de passe', mdp)),
                [{ texte: 'Annuler' }, { texte: 'Retirer', classe: 'danger', action: async function () { await s.retirerEmballage(e.id, mdp.value); toast('Clé retirée, clé personnelle renouvelée.'); } }], { focus: mdp });
              return;
            }
            if (!await SIC.ui.confirmer(e.userId ? 'Retirer cette clé de sécurité ?' : 'Retirer cette clé de sécurité de secours ?\n\nSi elle est perdue, renouvelez aussi le code de secours : la clé retrouvée ouvrirait encore la clé de secours d’une ancienne version du coffre.')) return;
            try { await s.retirerEmballage(e.id); toast('Clé retirée.'); } catch (err) { SIC.ui.alerte(err.message); }
          } }, 'Retirer') : null));
      })))),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', disabled: !webauthn, title: webauthn ? '' : 'Disponible uniquement en HTTPS', onclick: async function () {
          var lib = await SIC.ui.demander('Nom de cette clé (ex. « YubiKey cadre », « YubiKey coffre ») :', 'YubiKey');
          if (lib === null) return;
          try { await s.ajouterCleSecurite(lib); toast('Clé de sécurité enregistrée.'); } catch (err) { SIC.ui.alerte(err.message); }
        } }, 'Enregistrer une clé de sécurité'),
        h('button', { class: 'btn', onclick: async function () {
          if (!await SIC.ui.confirmer('Générer un nouveau code de secours ? L’ancien ne fonctionnera plus.')) return;
          try { var code = await s.nouveauCodeSecours(); arreterMinuteurs(); afficherCodeSecours(code, false); } catch (err) { SIC.ui.alerte(err.message); }
        } }, 'Nouveau code de secours')),
      webauthn ? null : h('small', { class: 'muted', text: 'Les clés de sécurité nécessitent une page servie en HTTPS (GitHub Pages ou intranet).' }));

    // -- Établissement et services
    var etab = h('input', { type: 'text', value: cfg.etablissement || '', placeholder: 'Nom de l’établissement (en-tête des documents imprimés)' });
    var tServices = zoneTexte(tousServices().map(function (x) { return x.code + ' ; ' + x.libelle; }).join('\n'));
    var tLieux = zoneTexte(Object.keys(cfg.lieuxCSI || {}).map(function (k) { return k + ' : ' + cfg.lieuxCSI[k].join(', '); }).join('\n'));
    // Pôles (0.27.2) : regroupements de services (cadre supérieur de santé, médecin chef de pôle)
    var tPoles = zoneTexte(M.poles(cfg).map(function (p) { return p.code + ' ; ' + p.libelle + ' ; ' + p.services.join(', '); }).join('\n'));
    var pServices = h('section', { class: 'panneau' }, h('h2', { text: 'Établissement et services' }),
      h('label', {}, 'Établissement', etab),
      h('div', { class: 'grille-2' },
        h('label', {}, 'Services (code ; libellé), un par ligne', tServices),
        h('label', {}, lieu('Chambres de soins intensifs (code service : CSI 1, CSI 2)'), tLieux)),
      h('label', {}, 'Pôles (code ; libellé ; services du pôle séparés par des virgules), un par ligne — facultatif : cadre supérieur de santé, médecin chef de pôle', tPoles),
      h('div', { class: 'barre' }, h('span', { text: 'Médecins (fiche patient, Isocont, Suivi médical) : ' + (SIC.medecins ? SIC.medecins.liste(cfg).length : 0) + ' dans la liste commune.' }),
        SIC.ui.medecins ? h('button', { class: 'btn petit', type: 'button', onclick: function () { SIC.ui.medecins.modaleListe(); } }, 'Gérer la liste des médecins…') : null,
        SIC.ui.psychologues ? h('button', { class: 'btn petit', type: 'button', onclick: function () { SIC.ui.psychologues.modaleListe(); } }, 'Gérer la liste des psychologues…') : null),
      boutonEnregistrer(async function () {
        var svs = lignesDe(tServices).map(function (l) { var x = l.split(';'); if (x.length < 2 || !x[0].trim()) throw new Error('Service mal formé : ' + l); return { code: x[0].trim(), libelle: x.slice(1).join(';').trim() }; });
        var codes = svs.map(function (x) { return x.code; });
        if (codes.some(function (c, i) { return codes.indexOf(c) !== i; })) throw new Error('Deux services portent le même code.');
        var utilises = M.listeMesures(st()).map(function (m) { return m.service; });
        tousServices().forEach(function (x) { if (codes.indexOf(x.code) < 0 && utilises.indexOf(x.code) >= 0) throw new Error('Le service ' + x.code + ' a des mesures : il ne peut pas être supprimé (renommez son libellé).'); });
        var lieux = {}; lignesDe(tLieux).forEach(function (l) { var x = l.split(':'); if (x.length < 2) throw new Error('Lieu mal formé : ' + l); lieux[x[0].trim()] = x.slice(1).join(':').split(',').map(function (v) { return v.trim(); }).filter(Boolean); });
        var poles = lignesDe(tPoles).map(function (l) {
          var x = l.split(';'); if (x.length < 3 || !/^[A-Za-z0-9_-]{1,20}$/.test(x[0].trim()) || !x[1].trim()) throw new Error('Pôle mal formé : ' + l + ' (code ; libellé ; services).');
          var sv = x.slice(2).join(';').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
          sv.forEach(function (c) { if (codes.indexOf(c) < 0) throw new Error('Pôle ' + x[0].trim() + ' : service inconnu « ' + c + ' ».'); });
          return { code: x[0].trim(), libelle: x[1].trim(), services: sv };
        });
        var vusP = {}; poles.forEach(function (p) { p.services.forEach(function (c) { if (vusP[c]) throw new Error('Le service ' + c + ' est dans deux pôles.'); vusP[c] = 1; }); });
        await enregistrerConfig([['etablissement', etab.value.trim()], ['services', svs], ['lieuxCSI', lieux], ['poles', poles]]);
        var ecarts = M.ecartsPoles(config(), (App.session.comptes || []).filter(function (c) { return !c.provisoire; }));
        if (ecarts.length && await SIC.ui.confirmer(ecarts.length + ' compte(s) suivent un pôle modifié (' + ecarts.map(function (e) { return e.compte.nom; }).join(', ') + ') : mettre leurs services à jour maintenant ? Les clés des services ajoutés leur sont remises, celles des services retirés leur sont retirées.')) await appliquerPoles(ecarts);
      }));

    // -- Activation des modules par service (socle, architecture § 5)
    var casesModules = [];
    var tableModules = h('table', {},
      h('thead', {}, h('tr', {}, [h('th', { text: 'Service' })].concat(SIC.modules.affiches().map(function (m) { return h('th', { text: m.libelle + (m.droits.arrete && m.droits.arrete(cfg) ? ' (arrêté)' : '') }); })))),
      h('tbody', {}, tousServices().map(function (sv) {
        return h('tr', {}, [h('td', { text: sv.libelle + ' (' + sv.code + ')' })].concat(SIC.modules.affiches().map(function (m) {
          var cb = h('input', { type: 'checkbox', checked: m.droits.serviceChoisi(cfg, sv.code), 'aria-label': m.libelle + ' — ' + sv.libelle });
          casesModules.push({ module: m, service: sv, cb: cb });
          return h('td', {}, h('label', { class: 'case' }, cb, h('span', { text: 'activé' })));
        })));
      })));
    var encadrement = SIC.modules.affiches().map(function (m) { return (m.droits.ROLES_ENCADREMENT || []).map(function (r) { return droits().libRole(cfg, r).toLowerCase(); }); })[0] || [];
    var pModulesServices = h('section', { class: 'panneau' }, h('h2', { text: 'Modules activés par service' }),
      h('p', { class: 'muted', text: 'Un agent voit un module dans un service si le module y est activé, s’il est affecté au service et s’il a un rôle dans le module. Sans réglage, chaque module est activé pour tous les services, y compris ceux créés ensuite ; dès qu’un module est désactivé pour un service, un service créé ensuite doit être activé ici.' }),
      SIC.modules.liste().some(function (m) { return m.reference; }) ? h('p', { class: 'muted', text: 'Les modules de référence (' + SIC.modules.liste().filter(function (m) { return m.reference; }).map(function (m) { return m.libelle; }).join(', ') + ') ne s’activent pas ici : ils suivent les modules qui en dépendent, et leur clé est remise à qui a droit à l’un d’eux.' }) : null,
      h('p', { class: 'muted', text: 'Désactiver un module pour un service : ses données sont conservées, aucune saisie n’est plus possible dans ce service, et seuls ' + (encadrement.length ? encadrement.join(', ') + ' et l’administrateur' : 'l’administrateur') + ' les consultent.' }),
      tousServices().length ? h('div', { class: 'table-wrap' }, tableModules) : h('p', { class: 'muted', text: 'Créez d’abord les services ci-dessus.' }),
      boutonEnregistrer(async function () {
        var valeur = JSON.parse(JSON.stringify(cfg.modulesServices || {})), desactives = [];
        SIC.modules.affiches().forEach(function (m) {
          var lignes = casesModules.filter(function (c) { return c.module === m; });
          var actifs = lignes.filter(function (c) { return c.cb.checked; }).map(function (c) { return c.service.code; });
          lignes.forEach(function (c) { if (!c.cb.checked && m.droits.serviceActif(cfg, c.service.code)) desactives.push(m.libelle + ' — ' + c.service.libelle); });
          if (!actifs.length && SIC.modules.indispensable(m.id)) throw new Error('« ' + m.libelle + ' » est indispensable : laissez-le activé pour au moins un service.');
          SIC.modules.ecrireActivation(valeur, m.id, actifs, actifs.length === lignes.length);   // tous les services : réglage d'origine ; arrêt gardé
        });
        if (desactives.length && !await SIC.ui.confirmer('Désactiver :\n' + desactives.join('\n') + '\n\nLes données sont conservées, mais plus aucune saisie ne sera possible dans ces services ; seuls ' + (encadrement.length ? encadrement.join(', ') + ' et l’administrateur' : 'l’administrateur') + ' les consulteront. Continuer ?')) return;
        await enregistrerConfig([['modulesServices', valeur]]);
      }));

    // -- Fiche patient par service (module Patients, décision du porteur du 7 novembre 2026)
    var lignesFiche = tousServices().map(function (sv) {
      var o = SIC.patients.optionsFiche(cfg, sv.code), r = ((cfg.fichePatient && cfg.fichePatient.services) || {})[sv.code] || {};
      return { sv: sv, psy: h('input', { type: 'checkbox', checked: o.psychiatrie, 'aria-label': 'Service de psychiatrie : ' + sv.libelle }),
        m1: h('input', { type: 'text', maxlength: 60, value: r.medecin1 || '', placeholder: o.medecin1, 'aria-label': 'Libellé du médecin de 1re ligne' }),
        m2: h('input', { type: 'text', maxlength: 60, value: r.medecin2 || '', placeholder: o.medecin2, 'aria-label': 'Libellé du médecin de 2e ligne' }) };
    });
    var pFiche = h('section', { class: 'panneau' }, h('h2', { text: 'Fiche patient par service' }),
      h('p', { class: 'muted', text: 'Service de psychiatrie : la fiche montre le mode d’hospitalisation et la case « patient détenu », et les médecins s’appellent « psychiatres ». Laissez un libellé vide pour garder celui proposé.' }),
      lignesFiche.length ? h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Service', 'Psychiatrie', 'Libellé : médecin de 1re ligne', 'Libellé : médecin de 2e ligne'].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, lignesFiche.map(function (l) { return h('tr', {}, h('td', { text: l.sv.libelle + ' (' + l.sv.code + ')' }), h('td', {}, l.psy), h('td', {}, l.m1), h('td', {}, l.m2)); })))) : h('p', { class: 'muted', text: 'Créez d’abord les services ci-dessus.' }),
      boutonEnregistrer(async function () {
        var svs = {};
        lignesFiche.forEach(function (l) {
          var r = {};
          if (!l.psy.checked) r.psychiatrie = false;
          if (l.m1.value.trim()) r.medecin1 = l.m1.value.trim();
          if (l.m2.value.trim()) r.medecin2 = l.m2.value.trim();
          if (Object.keys(r).length) svs[l.sv.code] = r;
        });
        await enregistrerConfig([['fichePatient', Object.keys(svs).length ? { services: svs } : {}]]);
      }));

    // -- Dossier des exports
    var tExports = h('input', { type: 'text', maxlength: 120, value: X.dossierExports(cfg), placeholder: 'exports' });
    var oExp = X.optionsExports(cfg);
    var tReseau = h('input', { type: 'text', maxlength: 200, value: oExp.cheminReseau, placeholder: '\\\\serveur\\partage\\TesseraSante' });
    function libConservation(j) { return !j ? 'Aucune purge automatique' : j < 31 ? j + (j > 1 ? ' jours' : ' jour') : j < 365 ? Math.round(j / 30.5) + ' mois' : Math.round(j / 365.25) + ' an' + (Math.round(j / 365.25) > 1 ? 's' : ''); }
    var selConservation = h('select', {}, X.CONSERVATION_EXPORTS.map(function (j) { return h('option', { value: j, text: libConservation(j), selected: j === oExp.conservationJours }); }));
    var apercuPurge = h('small', { class: 'muted' });
    function majApercuPurge() {
      var j = +selConservation.value;
      if (!j) { apercuPurge.textContent = 'Les exports sont conservés sans limite : à purger manuellement (bouton « Exports », Supprimer).'; return; }
      apercuPurge.textContent = 'Calcul…';
      App.session.purgerExports({ simulation: true, conservationJours: j }).then(function (l) {
        apercuPurge.textContent = l.length ? l.length + ' fichier(s) ont aujourd’hui plus de ' + libConservation(j) + ' et seront supprimés.' : 'Aucun fichier n’a aujourd’hui plus de ' + libConservation(j) + '.';
      }).catch(function () { apercuPurge.textContent = ''; });
    }
    selConservation.addEventListener('change', majApercuPurge); majApercuPurge();
    var pExports = h('section', { class: 'panneau' }, h('h2', { text: 'Dossier des exports' }),
      h('p', { class: 'muted', text: 'Les décomptes JLD (PDF, CSV), registres, statistiques, registres pour communication, données d’un patient (droit d’accès) et archives sont enregistrés automatiquement dans ce sous-dossier du dossier des données, classés par catégorie, et consultables par le bouton « Exports » en haut de l’écran. Ces fichiers ne sont pas chiffrés : le dossier doit garder les mêmes droits d’accès que le dossier des données. Les copies de sauvegarde et les mots de passe provisoires restent téléchargés à part (ils ne doivent pas rester sur le partage).' }),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: modaleExports }, 'Voir les fichiers exportés')),
      h('label', {}, 'Sous-dossier (ex. « exports », « exports/unite-1 »)', tExports),
      h('label', {}, 'Chemin réseau du dossier des données (facultatif, pour l’accès direct depuis Windows)', tReseau),
      h('small', { class: 'muted', text: 'Ex. \\\\serveur\\partage\\TesseraSante ou Z:\\TesseraSante. La fenêtre « Exports » propose alors de copier le chemin du dossier de chaque service et explique comment créer un raccourci sur le bureau. Le navigateur ne connaît pas ce chemin : il est à recopier depuis l’Explorateur.' }),
      h('div', { class: 'alerte', text: 'Les exports sont enregistrés en clair : quiconque accède au partage peut les ouvrir, sans le chiffrement qui protège les données de l’outil. Demandez au service informatique de réserver ce dossier aux agents concernés (droits du partage), gardez une durée de conservation courte et supprimez un export dès qu’il a servi.' }),
      h('label', {}, 'Durée de conservation des exports', selConservation), h('div', {}, h('b', {}, apercuPurge)),
      h('small', { class: 'muted', text: 'Purge automatique : à la première connexion de la journée sur chaque poste, les fichiers du dossier des exports plus anciens que cette durée (date d’enregistrement) sont supprimés, et la purge est inscrite au journal. La durée est à fixer avec le délégué à la protection des données ; elle ne concerne que les exports, jamais les données de l’outil ni le registre.' }),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: async function () {
        var j = X.optionsExports(config()).conservationJours;
        if (!j) return SIC.ui.alerte('Aucune durée de conservation enregistrée : choisissez une durée puis « Enregistrer ».');
        var l = await App.session.purgerExports({ simulation: true });
        if (!l.length) return toast('Aucun export à purger.');
        if (!await SIC.ui.confirmer('Supprimer ' + l.length + ' fichier(s) de plus de ' + libConservation(j) + ' du dossier des exports ? L’opération est inscrite au journal.')) return;
        var f = await App.session.purgerExports(); toast(f.length + ' fichier(s) supprimé(s).'); majApercuPurge();
      } }, 'Purger maintenant')),
      boutonEnregistrer(async function () {
        var v = tExports.value.trim() || 'exports';
        if (!SIC.cheminExport(v)) throw new Error('Nom de dossier invalide : lettres, chiffres, espaces, tirets, points et « / » entre sous-dossiers ; jamais « .. ».');
        if (['evenements', 'instantanes', 'coffre-historique', 'reperes', 'quarantaine', 'preferences', 'formation'].indexOf(SIC.cheminExport(v)[0].toLowerCase()) >= 0) throw new Error('Ce nom est réservé par l’outil.');
        var j = +selConservation.value;
        if (j && j < X.optionsExports(config()).conservationJours || (j && !X.optionsExports(config()).conservationJours)) {
          var l = await App.session.purgerExports({ simulation: true, conservationJours: j });
          if (l.length && !await SIC.ui.confirmer('Avec une conservation de ' + libConservation(j) + ', ' + l.length + ' fichier(s) existant(s) seront supprimés à la prochaine purge automatique (première connexion de la journée). Enregistrer ?')) return;
        }
        var reseau = tReseau.value.trim().replace(/[\\/]+$/, '');
        if (reseau && !/^(\\\\[^\\/]+[\\/][^\\/]+|[A-Za-z]:[\\/]?)/.test(reseau)) throw new Error('Chemin réseau inattendu : il commence par \\\\serveur\\partage ou par une lettre de lecteur (Z:\\…).');
        await enregistrerConfig([['exports', { dossier: SIC.cheminExport(v).join('/'), conservationJours: j, cheminReseau: reseau }]]);
      }));

    // -- Organisation des envois au JLD (texte affiché en tête de l'onglet JLD)
    // Panneaux du module (onglets propres et contributions aux onglets communs) : ui-isocont.js
    var pModule = interfaceModule().admin.panneaux(!!s.formation);
    // Sous-onglets d'administration des autres modules affichés (Agenda…) : un onglet par module
    // Onglets d'administration des autres modules (Patients, Agenda…), rangés par module
    function ongletsDe(id) { var m = SIC.modules.obtenir(id); return m && m.interface && m.interface.admin && m.interface.admin.onglets ? m.interface.admin.onglets(!!s.formation) : []; }

    var demo = App.dossier.mode === 'demo' ? h('section', { class: 'panneau' }, h('h2', { text: 'Démonstration' }),
      h('p', { class: 'muted', text: 'Efface toutes les données de démonstration de ce navigateur et revient à l’accueil.' }),
      h('button', { class: 'btn danger', onclick: async function () {
        if (!await SIC.ui.confirmer('Effacer toutes les données de démonstration ?')) return;
        arreterMinuteurs(); await App.dossier.vider(); await changerDossier();
      } }, 'Effacer la démonstration')) : null;

    var infos = h('section', { class: 'panneau' }, h('h2', { text: 'Informations techniques' }),
      h('div', { class: 'recap' },
        h('div', { text: 'Version : ' + SIC.VERSION }),
        h('div', { text: 'Dossier : ' + App.dossier.nom + ' (' + (App.dossier.mode === 'demo' ? 'démonstration' : 'réseau') + ')' }),
        h('div', { text: 'Saisies dans le journal : ' + s.evts.length + (s.rejetes.length ? ' — ' + s.rejetes.length + ' fichier(s) illisible(s)' : '') }),
        h('div', { text: 'Coffre : révision ' + s.coffre.rev + ', ' + embs.length + ' moyen(s) de déblocage' }),
        h('div', { text: 'Adresse : ' + location.protocol + '//' + (location.host || '(fichier local)') }),
        h('div', { text: 'Licence : EUPL-1.2 — code source : github.com/tessera-sante/tessera-sante' })));

    var note = s.formation ? h('section', { class: 'panneau' }, h('h2', { text: 'Administration en mode formation' }),
      h('p', { text: 'Le paramétrage ci-dessous ne concerne que le jeu de formation. Les comptes, les clés de sécurité et l’import se gèrent depuis les données réelles.' })) : null;
    function avecNote(liste) { return note ? liste.map(function (o) { return [o[0], o[1], [note].concat(o[2])]; }) : liste; }
    var groupes = {
      general: s.formation ? [['services', 'Établissement et services', [pServices, pModulesServices].concat(pModule.services)], ['sauvegardes', 'Sauvegardes et exports', [pExports].concat(pModule.sauvegardes)], ['apropos', 'À propos', [SIC.ui.apropos.panneau(), infos]]]
        // Comptes et sécurité découpé en trois rubriques (0.43.0, demande du porteur du 12 novembre 2026 : pages trop longues)
        : [['comptes', 'Comptes', [pIncomplets, provisoiresAttendus ? pProvisoires : null, pPoles, comptes, provisoiresAttendus ? null : pProvisoires].filter(Boolean)],
          ['roles', 'Rôles et accès', [SIC.ui.roles.panneau()]],
          ['securite', 'Sécurité et clés', [pAttestation, pConnexion, pCourbe, pSignatures, pTrousseau, deblocage, SIC.ui.verrou.panneau(), SIC.ui.formation.sectionAdmin()].filter(Boolean)],
          ['services', 'Établissement et services', [pServices, pModulesServices].concat(pModule.services)],
          ['affichage', 'Disposition et affichage', [SIC.ui.barreParGroupes ? SIC.ui.barreParGroupes.panneau() : null, panneauBarre(), SIC.ui.dispositionAujourdhui ? SIC.ui.dispositionAujourdhui.panneau() : null].filter(Boolean)],
          ['sauvegardes', 'Sauvegardes et exports', [SIC.ui.sauvegarde.panneau(), SIC.ui.miroir.panneau(), SIC.ui.gardien ? SIC.ui.gardien.panneau() : null, pExports].filter(Boolean).concat(pModule.sauvegardes, [SIC.ui.reglages.panneau()])],
          ['apropos', 'À propos', [SIC.ui.apropos.panneau(), infos, SIC.ui.version.panneau(), SIC.ui.nouveautes.panneau(), demo]],
          ['connexions', 'Postes et connexions', SIC.ui.connexions ? SIC.ui.connexions.panneaux() : []],
          ['pilote', 'Prêt pour le pilote', SIC.ui.pilote.panneaux()],
          ['developpeurs', 'Options pour les développeurs', SIC.ui.essais.panneaux()]],
      isocont: pModule.onglets,
      patients: [['fiche', 'Fiche patient par service', [pFiche]]].concat(ongletsDe('patients'))
    };
    modulesAdmin().forEach(function (x) { if (!groupes[x[0]]) groupes[x[0]] = ongletsDe(x[0]); });
    Object.keys(groupes).forEach(function (k) { groupes[k] = avecNote(groupes[k] || []); });
    return groupes;
  }

  // ------------------------------------------------------------ Règles de connexion (0.75.0)
  /**
   * Panneau « Connexion » (administrateur) : règle des mots de passe, rôles tenus au mot de passe et à une clé de
   * sécurité, code de la clé exigé. Les règles sont inscrites dans le coffre attesté.
   */
  function panneauConnexion(s) {
    var at = s.etatAttestation && s.etatAttestation();
    if (!at || !at.attestateur || s.formation || !s.politiqueConnexion) return null;
    var p = s.politiqueConnexion(), MP = SIC.motsDePasse;
    var selRegle = h('select', { 'aria-label': 'Règle des mots de passe' }, Object.keys(MP.REGLES).map(function (k) { return h('option', { value: k, text: MP.REGLES[k], selected: p.regleMdp === k }); }));
    var tous = h('input', { type: 'checkbox', checked: p.secondFacteur[0] === '*', 'aria-label': 'Second facteur exigé pour tous les comptes' });
    var cases = droits().rolesConfig(config()).map(function (r) { return { r: r.code, cb: h('input', { type: 'checkbox', checked: p.secondFacteur.indexOf(r.code) >= 0, 'aria-label': 'Second facteur exigé : ' + r.libelle }), lib: r.libelle }; });
    function maj() { cases.forEach(function (x) { x.cb.disabled = tous.checked; }); }
    tous.addEventListener('change', maj); maj();
    var code = h('input', { type: 'checkbox', checked: p.codeCle, 'aria-label': 'Code de la clé de sécurité exigé' });
    var etat = s.etatSecondFacteur().filter(function (x) { return x.exige || x.double; }), manquent = etat.filter(function (x) { return x.exige && !x.double; });
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Connexion : mots de passe et second facteur' }),
      h('p', { class: 'muted', text: 'Le coffre est sur le partage : qui peut le copier peut essayer des mots de passe sans limite. La règle renforcée suit la recommandation de la CNIL pour un mot de passe employé seul. Les mots de passe déjà choisis restent valables jusqu’à leur changement.' }),
      h('label', {}, 'Règle des nouveaux mots de passe', selRegle),
      h('small', { class: 'muted', text: MP.consigne(p.regleMdp) }),
      h('fieldset', {}, h('legend', { text: 'Mot de passe et clé de sécurité exigés pour' }),
        h('div', { class: 'actions gauche' }, h('label', { class: 'case' }, tous, h('span', { text: 'Tous les comptes' })), cases.map(function (x) { return h('label', { class: 'case' }, x.cb, h('span', { text: x.lib })); })),
        h('small', { class: 'muted', text: 'Un agent concerné associe sa clé (YubiKey ou équivalent) à sa prochaine connexion ; ensuite la connexion demande la clé puis le mot de passe, et le mot de passe seul n’ouvre plus rien, même sur une copie du coffre. Clé perdue : réinitialisez son mot de passe. Prévoyez une clé par agent concerné et une page servie en HTTPS. Le compte de secours garde son code.' })),
      h('label', { class: 'case' }, code, h('span', { text: 'Exiger le code de la clé de sécurité (code PIN) à chaque usage' })),
      h('small', { class: 'muted', text: 'Une clé enregistrée sans son code ne s’ouvre pas avec, et inversement : après un changement de ce réglage, les clés déjà enregistrées gardent leur mode jusqu’à leur réenregistrement.' }),
      etat.length ? h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Compte', 'Second facteur exigé', 'Clé associée au mot de passe'].map(function (x) { return h('th', { text: x }); }))),
        h('tbody', {}, etat.map(function (x) { return h('tr', {}, h('td', { text: x.nom }), h('td', { text: x.exige ? 'oui' : 'non' }), h('td', {}, h('span', { class: 'badge' + (x.exige && !x.double ? ' warn' : ''), text: x.double ? 'oui' : 'pas encore' }))); })))) : null,
      manquent.length ? h('small', { class: 'muted', text: manquent.length + ' compte(s) concerné(s) associeront leur clé à leur prochaine connexion.' }) : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function (ev) {
        var v = { regleMdp: selRegle.value, secondFacteur: tous.checked ? ['*'] : cases.filter(function (x) { return x.cb.checked; }).map(function (x) { return x.r; }), codeCle: code.checked };
        var moi = v.secondFacteur.length && (v.secondFacteur[0] === '*' || (s.utilisateur.roles || []).some(function (r) { return v.secondFacteur.indexOf(r) >= 0; })) && !s.connexionDouble;
        if (moi && !C.webauthnDisponible()) return SIC.ui.alerte('Votre propre compte serait concerné, mais cette page ne permet pas d’enregistrer une clé de sécurité (HTTPS nécessaire) : vous ne pourriez plus continuer. Ouvrez l’outil par son adresse HTTPS pour régler ce point.');
        if (moi && !await SIC.ui.confirmer('Votre propre compte est concerné : vous devrez associer une clé de sécurité à votre mot de passe aussitôt après l’enregistrement. Ayez votre clé sous la main.\n\nEnregistrer ?')) return;
        var b = ev.currentTarget; b.disabled = true;
        try { await s.reglerConnexion(v); toast('Règles de connexion enregistrées.'); rendre(); } catch (err) { SIC.ui.alerte(err.message); b.disabled = false; }
      } }, 'Enregistrer les règles de connexion')));
  }

  // ------------------------------------------------------------ Courbe des nouvelles clés (lot PQ-3, 0.108.0)
  /**
   * Panneau « Chiffrement : courbe des nouvelles clés » (administrateur) : P-256 (par défaut) ou P-384, répartition des
   * clés existantes. Les clés existantes ne changent qu'à leur recréation ; « Tout renouveler » fait le passage complet.
   */
  function panneauCourbe(s) {
    var at = s.etatAttestation && s.etatAttestation();
    if (!at || !at.attestateur || s.formation || !s.courbeNouvellesCles) return null;
    var e = s.courbeNouvellesCles(), LIB = { p256: 'P-256 (par défaut)', p384: 'P-384 (signatures en SHA-384)' };
    var sel = h('select', { 'aria-label': 'Courbe des nouvelles clés' }, ['p256', 'p384'].map(function (k) { return h('option', { value: k, text: LIB[k], selected: e.courbe === k }); }));
    var total = e.agents.p256 + e.agents.p384;
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Chiffrement : courbe des nouvelles clés' }),
      h('p', { class: 'muted', text: 'Les clés personnelles des agents, la clé de secours et la clé qui signe le coffre reposent sur une courbe elliptique. P-384 offre une marge de sécurité plus grande que P-256 face aux ordinateurs classiques, au prix de calculs plus longs : vérifier une saisie signée en P-384 demande environ 6 fois plus de calcul, ce qui allonge la connexion d’un poste (test de charge du 14 décembre 2026 : de 1 à 5 minutes de calcul pour 10 services sur 2 ans, si toutes les saisies étaient signées en P-384) ; face à un futur ordinateur quantique, les deux sont aussi fragiles (c’est le rôle du chiffrement post-quantique, onglet Validations). Les données déjà chiffrées ne sont jamais rechiffrées.' }),
      h('label', {}, 'Courbe des nouvelles clés', sel),
      h('small', { class: 'muted', text: 'Une clé existante ne change de courbe qu’à sa recréation : changement de mot de passe, nouveau compte, mot de passe réinitialisé, nouveau code de secours. Pour tout passer d’un coup, clé de signature du coffre comprise, utilisez « Tout renouveler » (tous les agents reçoivent alors un mot de passe provisoire).' }),
      h('p', { text: 'Clés actuelles : ' + total + ' clé(s) personnelle(s), dont ' + e.agents.p384 + ' en P-384 ; clé de signature du coffre en ' + (e.attestation === 'p384' ? 'P-384' : 'P-256') + '.' }),
      h('div', { class: 'actions' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function (ev) {
        var b = ev.currentTarget; b.disabled = true;
        try { await s.reglerCourbe(sel.value); toast('Courbe des nouvelles clés enregistrée.'); rendre(); } catch (err) { SIC.ui.alerte(err.message); b.disabled = false; }
      } }, 'Enregistrer la courbe')));
  }

  // ------------------------------------------------------------ Signature des saisies (0.72.0)
  var LIB_TYPE_ECART = { CONFIG: 'réglage', ANNULATION: 'annulation', LOT: 'import ou lot', COMPTE: 'trace de compte' };
  /**
   * Panneau « Signature des saisies » (administrateur) : exigence, comptes sans clé attestée, clés non vérifiées,
   * saisies écartées à la lecture (masquées, jamais supprimées), et exigence à décider pour un coffre d'avant 0.72.0.
   */
  function panneauSignatures(s) {
    var e = s.etatSignatures && s.etatSignatures(), at = s.etatAttestation && s.etatAttestation();
    if (!e || !at || !at.attestateur || s.formation) return null;
    var ec = s.saisiesEcartees(), hd = s.saisiesHorsDroit ? s.saisiesHorsDroit() : [], nomDe = function (id) { return id ? s.nomAuteur(id) : '—'; };
    var libReglage = function (cle) { try { return (SIC.ui.libConfig ? SIC.ui.libConfig(cle) : '') || cle; } catch (er) { return cle; } };
    return h('section', { class: 'panneau' }, h('h2', { text: 'Signature des saisies' }),
      h('p', { class: 'muted', text: 'Chaque saisie est signée par la clé de son auteur, tirée de sa clé personnelle et attestée dans le coffre. Une saisie non signée, altérée, ou écrite au nom d’un autre agent est écartée à la lecture sur tous les postes : elle est masquée, jamais supprimée, et listée ici. Une saisie ou un réglage signé par un agent qui n’avait pas le droit de l’écrire (d’après ses rôles à la date de la saisie) n’est pas appliqué et figure aussi ici.' }),
      e.exigee ? h('p', { text: 'Signature exigée depuis le ' + dateIso(e.exigee) + '.' })
        : h('div', { class: 'alerte', text: 'Signature pas encore exigée (coffre créé avant la version 0.72.0) : les saisies non signées restent acceptées' + (e.anciennes ? ' (' + e.anciennes + ' lue(s) sur ce poste)' : '') + '.' }),
      !e.exigee && e.provisoires ? h('p', { class: 'muted', text: e.provisoires + ' saisie(s) signée(s) par une clé pas encore attestée : attestée à la connexion d’un administrateur.' }) : null,
      e.comptesSansCle.length ? h('p', { class: 'muted', text: 'Comptes sans clé de signature attestée : ' + e.comptesSansCle.map(function (x) { return x.nom; }).join(', ') + '. La clé est inscrite à la prochaine connexion de l’agent, puis attestée à celle d’un administrateur (ou à la réinitialisation de son mot de passe).' }) : null,
      e.nonVerifiees.length ? h('div', { class: 'alerte', text: 'Clé de signature ajoutée hors de l’outil, non attestée : ' + e.nonVerifiees.map(function (x) { return x.nom; }).join(', ') + '. Les saisies signées par cette clé sont écartées ; consultez le journal et, au besoin, réinitialisez le mot de passe du compte.' }) : null,
      ec.length ? [
        h('div', { class: 'alerte', text: ec.length + ' saisie(s) écartée(s) à la lecture.' }),
        h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date indiquée', 'Auteur indiqué', 'Signée par', 'Nature', 'Journal', 'Motif'].map(function (x) { return h('th', { text: x }); }))),
          h('tbody', {}, ec.slice(0, 50).map(function (x) {
            return h('tr', {}, h('td', { text: dateIso(x.at) }), h('td', { text: nomDe(x.by) }), h('td', { text: x.sg ? nomDe(x.sg) : '—' }), h('td', { text: LIB_TYPE_ECART[x.type] || 'saisie' }),
              h('td', { text: x.journal === 'socle' ? 'commun' : ((SIC.modules.obtenir(x.journal) || {}).libelle || x.journal) }), h('td', { text: x.libelle }));
          })))),
        ec.length > 50 ? h('p', { class: 'muted', text: 'Les 50 plus récentes sont affichées.' }) : null] : h('p', { class: 'muted', text: 'Aucune saisie écartée.' }),
      // Contrôle des droits à la lecture (0.73.0) : réglages signés par un agent qui n'avait pas le droit de les écrire
      hd.length ? [
        h('div', { class: 'alerte', text: hd.length + ' saisie(s) ou réglage(s) écrit(s) sans en avoir le droit, non appliqué(s).' }),
        h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Écrit par', 'Saisie ou réglage'].map(function (x) { return h('th', { text: x }); }))),
          h('tbody', {}, hd.slice(0, 50).map(function (x) { return h('tr', {}, h('td', { text: dateIso(x.at) }), h('td', { text: nomDe(x.sg || x.by) }), h('td', { text: x.type === 'CONFIG' ? 'réglage : ' + libReglage(x.cle) : (LIB_TYPE_ECART[x.type] || 'saisie') + ((SIC.modules.moduleDuType(x.type) || {}).libelle ? ' — ' + SIC.modules.moduleDuType(x.type).libelle : '') })); }))))] : null,
      !e.exigee ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', disabled: e.comptesSansCle.length > 0, onclick: async function (ev) {
        if (!await SIC.ui.confirmer('Exiger la signature de toute saisie ?\n\nLes saisies non signées (écrites avant la version 0.72.0) seront écartées sur tous les postes : masquées, jamais supprimées. Ce choix est inscrit dans le coffre attesté et ne peut pas être retiré.')) return;
        var b = ev.currentTarget; b.disabled = true;
        try { await s.exigerSignatures(); toast('Signature des saisies exigée.'); rendreContenu(); } catch (err) { SIC.ui.alerte(err.message); b.disabled = false; }
      } }, 'Exiger la signature des saisies')) : null);
  }

  /** Fenêtre de migration vers le trousseau : mot de passe de l'administrateur, code de secours actuel (facultatif). */
  // ------------------------------------------------------------ Attestation du coffre (0.5.0)
  /** Libellé lisible d'une date ISO. */
  function dateIso(x) { return x ? date(Date.parse(x)) : '—'; }
  /**
   * Panneau « Intégrité du coffre » (administrateur, trousseau) : état attesté, anomalies et réparations
   * (renouveler les clés, nouvelle clé personnelle d'un compte, nouveau code de secours, dernière version attestée),
   * et « Tout renouveler » en cas de compromission.
   */
  function panneauAttestation(s) {
    var e = s.etatAttestation && s.etatAttestation();
    if (!e || !e.attestateur || s.formation) return null;
    var an = e.anomalies.filter(function (x) { return x.bloquante; }), avis = e.anomalies.filter(function (x) { return !x.bloquante; });
    var codes = an.map(function (x) { return x.code; });
    function action(texte, classe, fn) {
      return h('button', { class: 'btn ' + (classe || ''), onclick: async function (ev) {
        var b = ev.currentTarget; b.disabled = true;
        try { await fn(); } catch (err) { SIC.ui.alerte(err.message); } finally { b.disabled = false; }
      } }, texte);
    }
    var actions = h('div', { class: 'actions gauche' });
    var seulement = function (liste) { return codes.length && codes.every(function (c) { return liste.indexOf(c) >= 0; }); };
    if (seulement(['restaure', 'ancienne'])) actions.appendChild(action('Renouveler les clés', 'primaire', async function () {
      if (!await SIC.ui.confirmer('Renouveler toutes les clés ?\n\nNouvelles clés maîtresses et nouvelle génération de chaque clé, remises selon les comptes tels qu’ils figurent dans ce coffre : vérifiez d’abord les comptes (un compte retiré depuis la version restaurée doit être désactivé ensuite). Les mots de passe ne changent pas ; la copie sous scellé sera à refaire.')) return;
      await s.renouvelerCles(); toast('Clés renouvelées.'); rendreContenu();
    }));
    var ag = an.filter(function (x) { return x.code === 'agents'; })[0];
    if (ag && seulement(['agents', 'secours'])) (ag.comptes || []).forEach(function (id) {
      var c = s.comptes.filter(function (x) { return x.id === id; })[0];
      if (!c || !c.actif) return;
      actions.appendChild(action('Nouvelle clé personnelle : ' + c.nom, '', async function () {
        if (!await SIC.ui.confirmer('Créer une nouvelle clé personnelle pour ' + c.nom + ' ?\n\nUn mot de passe provisoire lui est attribué (fiche de remise) ; ses clés de sécurité sont retirées.')) return;
        var mdp = C.nouveauMotDePasseProvisoire();
        await s.reinitialiserMotDePasse(id, mdp, { reparation: true, aleatoire: true });
        if (SIC.ui.actions.fichesRemise) SIC.ui.actions.fichesRemise([{ nom: c.nom, login: c.login, motDePasse: mdp, roles: c.roles, services: c.services || [], finValidite: c.finValidite || '' }], 'Nouvelle clé personnelle');
        rendreContenu();
      }));
    });
    if (codes.indexOf('secours') >= 0 && seulement(['agents', 'secours'])) actions.appendChild(action('Nouveau code de secours', '', async function () {
      if (!await SIC.ui.confirmer('Créer un nouveau code de secours ? L’ancien n’ouvrira plus rien.')) return;
      var code = await s.nouveauCodeSecours();
      modale('Nouveau code de secours', h('div', { class: 'pile' }, h('p', { text: 'Notez ce code et conservez-le sous scellé ; refaites la copie du coffre sous scellé.' }), h('div', { class: 'code-secours', text: code })), [{ texte: 'J’ai noté le code', classe: 'primaire' }]);
    }));
    if (codes.length) actions.appendChild(action('Remettre la dernière version attestée…', codes.some(function (c) { return ['restaure', 'ancienne', 'agents', 'secours'].indexOf(c) < 0; }) ? 'primaire' : '', async function () {
      if (!await SIC.ui.confirmer('Remettre en place la dernière version du coffre dont l’attestation est intacte ?\n\nLes comptes, rôles et mots de passe reviennent à cette version : ce qui a été fait depuis (comptes créés, rôles changés, mots de passe) sera à refaire. Votre propre mot de passe est conservé. Toutes les clés sont ensuite renouvelées.')) return;
      var le = await s.remettreDerniereAttestee();
      toast('Version attestée du ' + dateIso(le) + ' remise en place, clés renouvelées.'); rendreContenu();
    }));
    var etat = e.etat;
    var compromission = h('details', { class: 'restauration' }, h('summary', { text: 'En cas de compromission : tout renouveler…' }),
      h('div', { class: 'pile' },
        h('p', { text: 'Si un mot de passe d’administrateur, le code de secours, une clé de sécurité ou une copie du coffre a pu tomber entre de mauvaises mains : nouvelles clés maîtresses et nouvelles générations, nouvelles clés d’attestation, nouveau code de secours, nouvelle clé personnelle pour chaque compte actif.' }),
        h('ul', {},
          h('li', { text: 'Vous gardez votre mot de passe ; les autres comptes reçoivent un mot de passe provisoire (fiches de remise à imprimer).' }),
          h('li', { text: 'Clés de sécurité à réenregistrer ; copie du coffre sous scellé à refaire ; les postes ouverts se verrouillent.' }),
          h('li', { text: 'Les saisies existantes restent lisibles par les agents qui y ont droit.' })),
        h('div', { class: 'actions gauche' }, h('button', { class: 'btn danger', onclick: function () { modaleCompromission(); } }, 'Tout renouveler…'))));
    return h('section', { class: 'panneau' }, h('h2', { text: 'Intégrité du coffre' }),
      an.length ? h('div', { class: 'alerte', role: 'alert' },
        h('b', { text: 'Coffre modifié hors de l’outil ou restauré : aucune remise de clé ni modification des comptes avant réparation.' }),
        h('ul', {}, an.map(function (x) { return h('li', { text: x.texte }); }))) : null,
      avis.map(function (x) { return h('p', { class: 'muted', text: x.texte }); }),
      !an.length && etat ? h('p', { class: 'muted', text: 'Coffre attesté : état n° ' + etat.n + ', signé le ' + dateIso(etat.le) + (etat.par ? ' par ' + s.nomAuteur(etat.par) : '') + '. Chaque agent vérifie la signature à l’ouverture de sa session ; avant toute remise de clé, l’administrateur vérifie aussi les comptes et les clés personnelles.' }) : null,
      actions.childNodes.length ? actions : null,
      h('div', { class: 'actions gauche' }, action('Vérifier maintenant', '', async function () { await s.controlerAttestation(); toast('Vérification faite.'); rendreContenu(); })),
      compromission);
  }

  function modaleCompromission() {
    var s = App.session, secours = s.utilisateur.id === 'secours';
    var mdp = h('input', { type: 'password', autocomplete: 'current-password' }), ok = h('input', { type: 'checkbox' });
    modale('Tout renouveler (compromission)', h('div', { class: 'pile' },
      h('div', { class: 'alerte', text: 'Opération lourde : tous les agents devront se reconnecter avec un mot de passe provisoire, et le code de secours change.' }),
      secours ? h('p', { text: 'Session ouverte par le code de secours : tous les comptes reçoivent un mot de passe provisoire ; vous serez déconnecté et vous reconnecterez avec le nouveau code.' }) : h('label', {}, 'Votre mot de passe', mdp),
      h('label', { class: 'case' }, ok, h('span', { text: 'Je pourrai remettre les fiches et noter le nouveau code de secours tout de suite.' }))),
      [{ texte: 'Annuler' }, { texte: 'Tout renouveler', classe: 'danger', action: async function () {
        if (!ok.checked) throw new Error('Cochez la case pour confirmer.');
        var r = await s.renouvelerTout(mdp.value);
        setTimeout(function () {
          modale('Nouveau code de secours', h('div', { class: 'pile' },
            h('p', { text: 'Tout est renouvelé. Notez ce nouveau code de secours et conservez-le sous scellé : l’ancien n’ouvre plus rien.' }),
            h('div', { class: 'code-secours', text: r.codeSecours }),
            h('p', { class: 'muted', text: 'Refaites ensuite la copie du coffre sous scellé (Sauvegardes et exports) et réenregistrez les clés de sécurité.' })),
            [{ texte: 'J’ai noté le code', classe: 'primaire', action: function () {
              setTimeout(function () {
                if (r.provisoires.length && SIC.ui.actions.fichesRemise) SIC.ui.actions.fichesRemise(r.provisoires, 'Renouvellement complet des clés');
                if (secours) verrouiller('Tout est renouvelé : reconnectez-vous avec le nouveau code de secours.');
              }, 0);
              return true;
            } }]);
          if (!secours) rendreContenu();
        }, 0);
      } }], { focus: secours ? null : mdp });
  }

  function modaleMigrationTrousseau() {
    var mdp = h('input', { type: 'password', autocomplete: 'current-password' });
    var code = h('input', { type: 'text', autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX' });
    var copie = h('input', { type: 'checkbox' });
    modale('Passer au trousseau de clés', h('div', { class: 'pile' },
      h('div', { class: 'alerte', text: 'Avant tout dossier réel : faites une copie complète (Sauvegardes et exports), restaurez-la dans un dossier vide et essayez-y la migration.' }),
      h('label', {}, 'Votre mot de passe', mdp),
      h('label', {}, 'Code de secours actuel (facultatif : laissé vide, un nouveau code est créé)', code),
      h('label', { class: 'case' }, copie, h('span', { text: 'J’ai fait une copie complète des données et je l’ai essayée.' }))),
      [{ texte: 'Annuler' }, { texte: 'Migrer', classe: 'primaire', action: async function () {
        if (!copie.checked) throw new Error('Faites d’abord une copie complète des données et essayez-la.');
        var r = await App.session.migrerVersTrousseau(mdp.value, code.value);
        setTimeout(function () {
          var suite = function () { if (r.provisoires.length && SIC.ui.actions.fichesRemise) SIC.ui.actions.fichesRemise(r.provisoires, 'Passage au trousseau'); };
          if (r.codeSecours) {
            modale('Nouveau code de secours', h('div', { class: 'pile' },
              h('p', { text: 'Le trousseau est en place. Notez ce nouveau code de secours et conservez-le sous scellé : il ouvre toutes les données. L’ancien code n’ouvre plus rien.' }),
              h('div', { class: 'code-secours', text: r.codeSecours }),
              h('p', { class: 'muted', text: 'Refaites ensuite la copie du coffre sous scellé (Sauvegardes et exports).' })),
              [{ texte: 'J’ai noté le code', classe: 'primaire', action: function () { setTimeout(suite, 0); return true; } }]);
          } else { toast('Trousseau en place. Refaites la copie du coffre sous scellé.'); suite(); }
          rendreContenu();
        }, 0);
      } }]);
  }

  function casesRoles(actuels) {
    var bloc = h('div', { class: 'pile' });
    var cases = {};
    droits().rolesConfig(config()).forEach(function (r) {
      cases[r.code] = h('input', { type: 'checkbox', checked: actuels.indexOf(r.code) >= 0 });
      var resume = r.admin ? 'réglages, comptes, imports, annulations' : SIC.ui.roles.resumeAcces(r.acces);
      bloc.appendChild(h('label', { class: 'case' }, cases[r.code], h('span', { text: r.libelle + ' — ' + resume + (!r.admin && !r.services ? ' (tous les services)' : '') })));
    });
    // Rôle retiré par l'administrateur mais encore porté par le compte : affiché pour pouvoir le décocher
    actuels.forEach(function (code) {
      if (cases[code]) return;
      cases[code] = h('input', { type: 'checkbox', checked: true });
      bloc.appendChild(h('label', { class: 'case' }, cases[code], h('span', { class: 'texte-bad', text: code + ' — rôle supprimé : sans effet, à décocher' })));
    });
    bloc.cases = cases;
    bloc.valeur = function () { var v = Object.keys(cases).filter(function (r) { return cases[r].checked; }); if (!v.length) throw new Error('Choisissez au moins un rôle.'); return v; };
    return bloc;
  }

  function casesServices(actuels, roles, compteId) {
    var bloc = h('div', { class: 'pile' });
    var cases = {};
    var note = h('small', { class: 'muted', text: 'Ce rôle donne accès à tous les services.' });
    tousServices().forEach(function (x) {
      cases[x.code] = h('input', { type: 'checkbox', checked: actuels.indexOf(x.code) >= 0 });
      bloc.appendChild(h('label', { class: 'case' }, cases[x.code], h('span', { text: x.libelle + ' (' + x.code + ')' })));
    });
    bloc.appendChild(note);
    // Cadre supérieur de santé (0.27.2) : services de son pôle d'un clic ; le rôle Cadre suit
    var ps = M.poles(config()), selPole = ps.length ? h('select', { 'aria-label': 'Pôle', onchange: function () { var p = ps.filter(function (x) { return x.code === selPole.value; })[0]; if (p) Object.keys(cases).forEach(function (k) { cases[k].checked = p.services.indexOf(k) >= 0; }); selPole.value = ''; } },
      [h('option', { value: '', text: 'Cocher les services d’un pôle…' })].concat(ps.map(function (p) { return h('option', { value: p.code, text: p.libelle + ' (' + p.services.join(', ') + ')' }); }))) : null;
    if (selPole) bloc.appendChild(selPole);
    // Suivre un pôle (14 novembre 2026) : les services du compte restent ceux du pôle quand l'administrateur change les pôles
    var pSuivi = compteId ? M.poleSuivi(config(), compteId) : null;
    var selSuivi = ps.length ? h('select', { 'aria-label': 'Pôle suivi', onchange: function () { majSuivi(); } },
      [h('option', { value: '', text: 'Ne suit pas de pôle (services cochés)' })].concat(ps.map(function (p) { return h('option', { value: p.code, text: 'Suit le pôle ' + p.libelle + ' : ses services, mis à jour avec le pôle', selected: !!pSuivi && pSuivi.code === p.code }); }))) : null;
    if (selSuivi) bloc.appendChild(h('label', {}, 'Pôle suivi (cadre supérieur de santé, médecin chef de pôle)', selSuivi));
    function majSuivi() {
      var p = selSuivi && selSuivi.value ? ps.filter(function (x) { return x.code === selSuivi.value; })[0] : null;
      if (p) Object.keys(cases).forEach(function (k) { cases[k].checked = p.services.indexOf(k) >= 0; });
      if (selPole) selPole.disabled = !!p;
      maj();
    }
    function maj() {
      if (roles.cases.CADRE_SUP && roles.cases.CADRE_SUP.checked && roles.cases.CADRE) roles.cases.CADRE.checked = true;
      var choisis = Object.keys(roles.cases).filter(function (r) { return roles.cases[r].checked; });
      var tous = droits().voitTousServices(choisis, config());
      note.hidden = !tous;
      var suit = !!(selSuivi && selSuivi.value);
      Object.keys(cases).forEach(function (k) { cases[k].disabled = tous || suit; });
    }
    Object.keys(roles.cases).forEach(function (r) { roles.cases[r].addEventListener('change', maj); }); majSuivi();
    bloc.poleSuivi = function () { return selSuivi ? selSuivi.value : ''; };
    bloc.valeur = function (rolesChoisis) {
      var v = Object.keys(cases).filter(function (k) { return cases[k].checked; });
      var exige = droits().exigeService(rolesChoisis, config());
      if (exige && !v.length) throw new Error('Affectez au moins un service.');
      return v;
    };
    return bloc;
  }

  /** Pôle suivi d'un compte (`config.comptesPoles`), enregistré seulement s'il change. */
  async function enregistrerPoleSuivi(id, code) {
    var v = Object.assign({}, config().comptesPoles || {});
    if ((v[id] || '') === (code || '')) return;
    if (code) v[id] = code; else delete v[id];
    await enregistrerConfig([['comptesPoles', v]]);
  }
  /** Remet les services des comptes qui suivent un pôle à ceux du pôle (voie habituelle : clés remises ou retirées). */
  async function appliquerPoles(ecarts) {
    var s = App.session, faits = 0;
    for (var i = 0; i < ecarts.length; i++) {
      var c = ecarts[i].compte;
      await s.modifierRoles(c.id, c.roles, c.actif !== false, ecarts[i].services, c.formation !== false, c.finValidite || '');
      faits++;
    }
    if (faits) toast(faits + ' compte(s) mis à jour selon leur pôle.');
    return faits;
  }
  function modaleCompte(c) {
    var s = App.session;
    var roles = casesRoles(c ? c.roles : ['IDE']);
    var svs = casesServices(c ? (c.services || []) : (App.service !== '*' ? [App.service] : []), roles, c ? c.id : null);
    if (c) {
      var actif = h('input', { type: 'checkbox', checked: c.actif });
      var formation = h('input', { type: 'checkbox', checked: c.formation !== false });
      var finVal = h('input', { type: 'date', value: c.finValidite || '' });
      return modale('Compte — ' + c.nom, h('div', { class: 'pile' },
        h('div', {}, h('b', { text: 'Rôles' }), roles), h('div', {}, h('b', { text: 'Services affectés' }), svs),
        // Rôles selon le service (phase 5) : réglage à part, pour un compte affecté à plusieurs services
        SIC.ui.rolesServices && (c.services || []).length > 1 ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn petit', type: 'button', onclick: function () { SIC.ui.rolesServices.modale(c); } }, 'Rôles par service…'),
          h('small', { class: 'muted', text: SIC.ui.rolesServices.resume(c) || 'Mêmes rôles dans tous ses services.' })) : null,
        h('label', { class: 'case' }, formation, h('span', { text: 'Accès au mode formation (choix proposé à la connexion)' })),
        h('label', { class: 'case' }, actif, h('span', { text: 'Compte actif (désactiver retire son mot de passe du coffre)' })),
        h('label', {}, 'Dernier jour d’accès (compte temporaire ; vide = sans limite)', finVal)), [
        { texte: 'Annuler' },
        { texte: 'Enregistrer', classe: 'primaire', action: async function () {
          var r = roles.valeur(), sv = svs.valeur(r);
          if (c.id === s.utilisateur.id && r.indexOf('ADMIN') < 0 && !await SIC.ui.confirmer('Vous retirez votre propre rôle d’administrateur. Continuer ?')) return false;
          if (r.indexOf('ADMIN') >= 0 && !actif.checked && s.comptes.filter(function (x) { return x.actif && x.roles.indexOf('ADMIN') >= 0 && x.id !== c.id; }).length === 0) throw new Error('Il doit rester au moins un administrateur actif.');
          await s.modifierRoles(c.id, r, actif.checked, sv, formation.checked, finVal.value);
          await enregistrerPoleSuivi(c.id, svs.poleSuivi());
          toast('Compte mis à jour.');
        } }]);
    }
    var nom = h('input', { type: 'text' }), login = h('input', { type: 'text', placeholder: 'prenom.nom' });
    var genere = C.nouveauMotDePasseProvisoire();
    var mdp = h('input', { type: 'text', class: 'mono', value: genere, autocomplete: 'off', spellcheck: 'false' });
    var accesForm = h('input', { type: 'checkbox', checked: true });
    var finVal = h('input', { type: 'date', min: M.dateLocaleISO(Date.now()) });
    nom.addEventListener('input', function () { if (!login.dataset.modifie) login.value = SIC.comptes.identifiantDepuisNom(nom.value); });
    login.addEventListener('input', function () { login.dataset.modifie = '1'; });
    modale('Nouveau compte', h('div', { class: 'pile' },
      h('div', { class: 'grille-2' }, h('label', {}, 'Nom affiché', nom), h('label', {}, 'Identifiant', login)),
      h('label', {}, 'Mot de passe provisoire', mdp),
      h('div', {}, h('b', { text: 'Rôles' }), roles),
      h('div', {}, h('b', { text: 'Services affectés' }), svs),
      h('label', { class: 'case' }, accesForm, h('span', { text: 'Accès au mode formation (choix proposé à la connexion)' })),
      h('label', {}, 'Dernier jour d’accès (compte temporaire : intérimaire, vacataire, stagiaire — facultatif)', finVal),
      h('small', { class: 'muted', text: 'Notez le mot de passe provisoire et remettez-le en main propre : l’agent devra obligatoirement le remplacer à sa première connexion.' })), [
      { texte: 'Annuler' },
      { texte: 'Créer le compte', classe: 'primaire', action: async function () {
        if (!nom.value.trim()) throw new Error('Indiquez le nom.');
        if (mdp.value !== genere) verifierNouveauMotDePasse(mdp.value, undefined, { login: login.value, nom: nom.value });
        var r = roles.valeur();
        var c2 = { nom: nom.value, login: login.value || SIC.comptes.identifiantDepuisNom(nom.value), motDePasse: mdp.value, roles: r, services: svs.valeur(r), aleatoire: mdp.value === genere, formation: accesForm.checked, finValidite: finVal.value };
        await s.creerCompte(c2);
        setTimeout(function () { if (SIC.ui.actions.fichesRemise) SIC.ui.actions.fichesRemise([c2], 'Compte créé'); }, 0);
      } }], { focus: nom });
  }

  function modaleReinit(c) {
    var genere = C.nouveauMotDePasseProvisoire();
    var mdp = h('input', { type: 'text', class: 'mono', value: genere, autocomplete: 'off', spellcheck: 'false' });
    var soi = c.id === App.session.utilisateur.id;
    if (soi) return modaleMonMotDePasse();
    modale((c.actif ? 'Réinitialiser le mot de passe — ' : 'Réactiver — ') + c.nom, h('div', { class: 'pile' },
      h('p', { text: 'En cas de perte du mot de passe : l’ancien mot de passe cesse de fonctionner et un mot de passe provisoire le remplace. L’agent devra le changer à sa prochaine connexion. L’opération est tracée.' }),
      h('label', {}, 'Mot de passe provisoire', mdp)), [
      { texte: 'Annuler' },
      { texte: c.actif ? 'Réinitialiser' : 'Réactiver', classe: 'primaire', action: async function () {
        if (mdp.value !== genere) verifierNouveauMotDePasse(mdp.value, undefined, c);
        if (!c.actif) await App.session.modifierRoles(c.id, c.roles, true, c.services || []);
        await App.session.reinitialiserMotDePasse(c.id, mdp.value, { aleatoire: mdp.value === genere });
        var fiche = { nom: c.nom, login: c.login, motDePasse: mdp.value, roles: c.roles, services: c.services || [] };
        setTimeout(function () { if (SIC.ui.actions.fichesRemise) SIC.ui.actions.fichesRemise([fiche], c.actif ? 'Mot de passe réinitialisé' : 'Compte réactivé'); }, 0);
      } }]);
  }

  // ================================================================ Impression
  /** Imprime un document construit à part (décompte, rapport), sans l'interface autour. */
  // ---------------------------------------------------------------- Impression en couleur ou en noir et blanc (0.18.1)
  /*
   * Décision du porteur du 9 novembre 2026 : partout où Tessera imprime, l'agent choisit couleur ou noir et blanc ; le
   * choix est retenu dans ses préférences (`impression`), couleur par défaut, et vaut aussi pour les PDF. En noir et
   * blanc, chaque couleur des réglages des données a son symbole (● ▲ ◆ ■…), et la page est imprimée en nuances de gris.
   */
  function impressionNB() { var p = (App.session && App.session.preferences) || {}; return p.impression === 'nb'; }
  function choisirImpression() {
    return new Promise(function (resoudre) {
      var nb = impressionNB(), retenir = h('input', { type: 'checkbox', checked: true });
      var fini = false;
      function choix(v) { return async function () { fini = true; if (retenir.checked && v !== nb && App.session && App.session.enregistrerPreference) { try { await App.session.enregistrerPreference('impression', v ? 'nb' : 'couleur'); } catch (e) { /* préférence non retenue : sans conséquence */ } } resoudre(v); }; }
      modale('Imprimer', h('div', { class: 'pile' }, h('p', { text: 'Impression en couleur ou en noir et blanc ? En noir et blanc, chaque couleur est remplacée par une nuance de gris et un symbole repris dans la légende.' }),
        h('label', { class: 'case' }, retenir, h('span', { text: 'Retenir mon choix pour mes prochaines impressions et mes PDF' }))), [
        { texte: 'Annuler' },
        { texte: 'Noir et blanc', classe: nb ? 'primaire' : '', action: choix(true) },
        { texte: 'Couleur', classe: nb ? '' : 'primaire', action: choix(false) }]).then(function () { if (!fini) resoudre(null); });
    });
  }
  function lancerImpression(nb, apres) {
    document.body.classList.toggle('impression-nb', !!nb);
    var fin = function () { document.body.classList.remove('impression-nb'); if (apres) apres(); window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin);
    setTimeout(function () { window.print(); }, 60);
  }
  async function imprimer(noeud) {
    var ordre = App.trisActifs.length ? await choisirOrdre('Imprimer') : 'origine';
    if (!ordre) return;
    if (ordre === 'ecran') trierDocument(noeud);
    var nb = await choisirImpression();
    if (nb === null) return;
    var zone = document.getElementById('zone-impression') || document.body.appendChild(h('div', { id: 'zone-impression' }));
    vider(zone).appendChild(noeud);
    document.body.classList.add('mode-impression');
    lancerImpression(nb, function () { document.body.classList.remove('mode-impression'); vider(zone); });
  }
  /** Impression de la page affichée (aperçus du registre, des statistiques…), après le choix couleur / noir et blanc. */
  async function imprimerPage() {
    var ordre = App.trisActifs.length ? await choisirOrdre('Imprimer') : 'origine';
    if (!ordre) return;
    var nb = await choisirImpression();
    if (nb === null) return;
    // Ordre d'origine : lignes remises dans leur ordre le temps de l'impression, puis tri de l'écran rétabli
    var tris = ordre === 'origine' ? App.trisActifs.slice() : [];
    tris.forEach(function (t) { trierTable(t.table, -1, 0); });
    lancerImpression(nb, function () { tris.forEach(function (t) { var idx = Array.prototype.map.call(t.table.tHead.rows[0].cells, function (c) { return SIC.tri.codeTitre(titreCase(c)); }).indexOf(t.col); trierTable(t.table, idx, t.sens); }); });
  }

  // ================================================================ Largeur des colonnes (0.20.0)
  /*
   * Décisions du porteur du 9 novembre 2026 : les colonnes des tableaux se redimensionnent en glissant le bord droit de
   * leur titre (double-clic : largeur automatique). Liste des patients : largeurs gardées avec l'affichage (le tableau
   * fournit `_largeurs`) ; tableaux d'Isolement et contention : réglées par l'administrateur (établissement) ou le cadre
   * (ses services) ; autres tableaux : préférence de l'agent. Grilles (agenda, planning, présences) et Vue d'ensemble
   * (réglage propre) écartées, comme les tableaux marqués `sans-largeurs`.
   */
  var EXCLUS_LARGEURS = 'table-vue, grille-agenda, planning-vehicules, grille-presences, sans-largeurs, agenda-grille, semaine-agenda'.split(', ');
  function appliquerLargeurCol(table, i, px) {
    Array.prototype.forEach.call(table.rows, function (tr) {
      var c = tr.cells[i];
      if (!c || tr.cells.length !== table.tHead.rows[table.tHead.rows.length - 1].cells.length) return;
      if (px) { c.style.width = px + 'px'; c.style.minWidth = px + 'px'; c.style.maxWidth = px + 'px'; c.classList.add('largeur-reglee'); }
      else { c.style.width = ''; c.style.minWidth = ''; c.style.maxWidth = ''; c.classList.remove('largeur-reglee'); }
    });
  }
  /** Source des largeurs d'un tableau sans réglage propre : selon la fenêtre (Isolement et contention : réglage commun). */
  function sourceLargeurs(cle) {
    var s = App.session, K = SIC.largeurs, roles = s.roles();
    if (App.fenetre === 'isocont') {
      var svc = App.service !== '*' ? App.service : (services()[0] || '');
      var admin = roles.indexOf('ADMIN') >= 0, cadre = roles.indexOf('CADRE') >= 0;
      var portees = admin ? [App.service !== '*' ? App.service : '*'] : cadre ? (App.service !== '*' ? [App.service] : services()) : [];
      return {
        lire: function () { return K.pourService(config(), cle, admin && App.service === '*' ? '*' : svc); },
        peutRegler: portees.length > 0,
        titre: admin && App.service === '*' ? 'largeur pour l’établissement' : 'largeur pour ' + (portees.length > 1 ? 'vos services' : 'le service'),
        enregistrer: function (col, px) { return enregistrerConfig([['largeursColonnes', K.reglerCommun(config().largeursColonnes, cle, portees, col, px)]]); }
      };
    }
    return {
      lire: function () { return K.carte(((s.preferences || {}).largeurs || {})[cle]); },
      peutRegler: !!s.utilisateur,
      titre: 'votre largeur, sur tous les postes',
      enregistrer: function (col, px) {
        var tout = Object.assign({}, (s.preferences || {}).largeurs || {}), c = K.regler(tout[cle], col, px);
        if (Object.keys(c).length) tout[cle] = c; else delete tout[cle];
        return s.enregistrerPreference('largeurs', tout);
      }
    };
  }
  function poigneeLargeur(table, th, i, col, src) {
    var p = h('span', { class: 'poignee-largeur', title: 'Glisser pour régler la largeur (' + src.titre + ') ; double-clic : largeur automatique', 'aria-hidden': 'true' });
    var x0 = 0, l0 = 0, actif = false;
    function bouger(ev) { if (actif) appliquerLargeurCol(table, i, Math.max(40, Math.min(800, Math.round(l0 + ev.clientX - x0)))); }
    async function finir() {
      if (!actif) return; actif = false;
      document.removeEventListener('pointermove', bouger); document.removeEventListener('pointerup', finir);
      document.body.classList.remove('redimension');
      try { await src.enregistrer(col, Math.round(th.getBoundingClientRect().width)); } catch (e) { toast('Largeur appliquée sur cet écran ; elle n’a pas pu être enregistrée (' + e.message + ').'); }
    }
    p.addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); actif = true; x0 = ev.clientX; l0 = th.getBoundingClientRect().width; document.body.classList.add('redimension'); document.addEventListener('pointermove', bouger); document.addEventListener('pointerup', finir); });
    p.addEventListener('click', function (ev) { ev.stopPropagation(); });
    p.addEventListener('dblclick', async function (ev) { ev.stopPropagation(); appliquerLargeurCol(table, i, 0); try { await src.enregistrer(col, 0); } catch (e) { toast(e.message); } });
    return p;
  }
  /** Rend redimensionnables les tableaux d'une zone affichée (appelé après chaque affichage). */
  function activerLargeurs(zone) {
    if (!zone || !SIC.largeurs || !App.session || !App.session.utilisateur) return;
    var vus = {};
    Array.prototype.forEach.call(zone.querySelectorAll('table'), function (table) {
      if (!table.tHead || !table.tHead.rows.length || table.closest('dialog') || EXCLUS_LARGEURS.some(function (c) { return table.classList.contains(c); })) return;
      var ligne = table.tHead.rows[table.tHead.rows.length - 1];
      if (table.tHead.rows.length > 1 || Array.prototype.some.call(ligne.cells, function (c) { return c.colSpan > 1; })) return;   // en-têtes groupés : grille
      var titres = Array.prototype.map.call(ligne.cells, function (c) { return c.getAttribute('data-col') || SIC.largeurs.codeTitre(c.textContent); });
      var base = (App.fenetre || '') + '/' + (App.onglet || '') + '/' + (titres.filter(Boolean)[0] || 'tableau');
      var cle = table.getAttribute('data-largeurs') || (vus[base] ? base + '#' + (vus[base] + 1) : base);
      vus[base] = (vus[base] || 0) + 1;
      var src = table._largeurs || sourceLargeurs(cle), m = src.lire() || {};
      Array.prototype.forEach.call(ligne.cells, function (th, i) {
        var col = titres[i];
        if (!col) return;   // colonne sans titre (boutons) : largeur automatique
        if (m[col]) appliquerLargeurCol(table, i, m[col]);
        if (src.peutRegler) { th.classList.add('redimensionnable'); th.appendChild(poigneeLargeur(table, th, i, col, src)); }
      });
    });
  }

  // ================================================================ Tri et filtre des tableaux, affichage (0.26.0)
  /*
   * Lot A, décisions du porteur du 11 novembre 2026 : un clic sur le titre d'une colonne trie le tableau (croissant,
   * décroissant, ordre d'origine), tri retenu dans les préférences de l'agent ; l'ordre réglé de la Vue d'ensemble
   * reste le réglage commun (le tri de l'agent ne vaut que pour lui) ; à l'export et à l'impression, l'agent choisit
   * l'ordre affiché ou l'ordre d'origine. Filtre rapide au-dessus des longs tableaux. Tableaux à l'ordre voulu (grilles,
   * documents officiels, tableaux qui ont leur propre tri, `sans-tri`) écartés.
   */
  var EXCLUS_TRI = 'grille-agenda, planning-vehicules, grille-presences, agenda-grille, semaine-agenda, sans-tri'.split(', ');
  var LIGNES_FILTRE = 12;
  App.trisActifs = []; App.filtres = {};
  function texteCase(c) { return c ? (c.getAttribute('data-tri') || c.textContent || '') : ''; }
  function titreCase(th) { var c = th.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('.tri-fleche, .poignee-largeur, button'), function (x) { x.remove(); }); return (c.textContent || '').trim(); }
  function tableTriable(table) {
    if (!table.tHead || table.tHead.rows.length !== 1 || !table.tBodies.length || table.closest('dialog, .apercu-registre, .apercu-document, .document-jld')) return false;
    if (EXCLUS_TRI.some(function (c) { return table.classList.contains(c); })) return false;
    var ligne = table.tHead.rows[0];
    if (Array.prototype.some.call(ligne.cells, function (c) { return c.colSpan > 1 || c.hasAttribute('aria-sort') || c.querySelector('button.tri, select, input'); })) return false;
    var n = ligne.cells.length, donnees = 0;
    for (var b = 0; b < table.tBodies.length; b++) for (var r = 0; r < table.tBodies[b].rows.length; r++) {
      var tr = table.tBodies[b].rows[r];
      if (Array.prototype.some.call(tr.cells, function (c) { return c.rowSpan > 1; })) return false;
      if (estDonnee(tr, n)) donnees++;
    }
    return donnees >= 2;
  }
  /** Ligne de données : pas de case fusionnée (une ligne de groupe ou de détail occupe la largeur du tableau). */
  function estDonnee(tr, n) { return tr.cells.length >= Math.min(n, 2) && !Array.prototype.some.call(tr.cells, function (c) { return c.colSpan > 1; }); }
  /** Lignes de données et séparateurs (lignes de groupe) d'un corps de tableau. */
  function segments(tb, n) {
    var res = [[]], seps = [];
    Array.prototype.forEach.call(tb.rows, function (tr, i) {
      if (tr._ordre === undefined) tr._ordre = i;
      if (estDonnee(tr, n)) res[res.length - 1].push(tr); else { seps.push(tr); res.push([]); }
    });
    return { lignes: res, seps: seps };
  }
  function trierTable(table, idx, sens) {
    var n = table.tHead.rows[0].cells.length;
    Array.prototype.forEach.call(table.tBodies, function (tb) {
      var sg = segments(tb, n), ordre = [];
      sg.lignes.forEach(function (ls, k) {
        if (k > 0) ordre.push(sg.seps[k - 1]);
        ordre = ordre.concat(sens ? SIC.tri.trier(ls, function (tr) { return texteCase(tr.cells[idx]); }, sens) : ls.slice().sort(function (a, b) { return a._ordre - b._ordre; }));
      });
      ordre.forEach(function (tr) { tb.appendChild(tr); });
    });
  }
  function marquerTri(table, idx, sens) {
    Array.prototype.forEach.call(table.tHead.rows[0].cells, function (th, i) {
      var f = th.querySelector('.tri-fleche');
      if (!th.classList.contains('triable')) return;
      th.setAttribute('aria-sort', i === idx && sens ? (sens === 1 ? 'ascending' : 'descending') : 'none');
      if (f) f.textContent = i === idx && sens ? (sens === 1 ? ' ▲' : ' ▼') : '';
    });
  }
  function filtrerTable(table, texte, compteur) {
    var n = table.tHead.rows[0].cells.length, vus = 0, total = 0;
    Array.prototype.forEach.call(table.tBodies, function (tb) {
      var sg = segments(tb, n);
      sg.lignes.forEach(function (ls, k) {
        var visibles = 0;
        ls.forEach(function (tr) { var ok = SIC.tri.correspond(tr.textContent, texte); tr.hidden = !ok; total++; if (ok) { vus++; visibles++; } });
        if (k > 0) sg.seps[k - 1].hidden = !!texte && !visibles;
      });
    });
    if (compteur) compteur.textContent = texte ? vus + ' ligne' + (vus > 1 ? 's' : '') + ' sur ' + total : '';
  }
  function activerTris(zone) {
    App.trisActifs = App.trisActifs.filter(function (x) { return document.body.contains(x.table); });
    if (!zone || !SIC.tri || !App.session || !App.session.utilisateur) return;
    var s = App.session, prefs = SIC.tri.preference((s.preferences || {}).tris), vus = {}, rechercheEcran = !!zone.querySelector('input[type="search"]:not(.filtre-tableau)');
    Array.prototype.forEach.call(zone.querySelectorAll('table'), function (table) {
      if (!table._tri && !tableTriable(table)) return;
      var ligne = table.tHead.rows[0], titres = Array.prototype.map.call(ligne.cells, titreCase);
      var base = 'tri/' + (App.fenetre || '') + '/' + (App.onglet || '') + '/' + (SIC.tri.codeTitre(titres.filter(Boolean)[0] || 'tableau'));
      var cle = table.getAttribute('data-tri-cle') || (vus[base] ? base + '#' + (vus[base] + 1) : base);
      vus[base] = (vus[base] || 0) + 1;
      if (table._tri) return;   // déjà traité (tableau affiché après coup : observateur ci-dessous)
      table._tri = true;
      var actif = null;
      function appliquer(tri, enregistrer) {
        var idx = tri ? titres.map(SIC.tri.codeTitre).indexOf(tri.col) : -1;
        if (tri && idx < 0) tri = null;
        trierTable(table, idx, tri ? tri.sens : 0); marquerTri(table, idx, tri ? tri.sens : 0);
        actif = tri;
        App.trisActifs = App.trisActifs.filter(function (x) { return x.table !== table; });
        if (tri) App.trisActifs.push({ table: table, cle: cle, col: tri.col, titre: titres[idx], sens: tri.sens });
        if (enregistrer && !s.apercu) { var nv = SIC.tri.regler((s.preferences || {}).tris, cle, tri); s.preferences = Object.assign({}, s.preferences || {}, { tris: nv }); s.enregistrerPreference('tris', nv).catch(function () { /* tri appliqué sur cet écran seulement */ }); }
      }
      Array.prototype.forEach.call(ligne.cells, function (th, i) {
        if (!titres[i]) return;
        th.classList.add('triable'); th.tabIndex = 0; th.setAttribute('aria-sort', 'none');
        if (!th.title) th.title = 'Trier : un clic, ordre croissant ; deux clics, décroissant ; trois clics, ordre d’origine';
        th.insertBefore(h('span', { class: 'tri-fleche', 'aria-hidden': 'true' }), th.querySelector('.poignee-largeur'));
        function clic() { appliquer(SIC.tri.suivant(actif, SIC.tri.codeTitre(titres[i])), true); }
        th.addEventListener('click', function (ev) { if (ev.target !== th && ev.target.closest && ev.target.closest('button, a, input, select, .poignee-largeur')) return; clic(); });
        th.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); clic(); } });
      });
      if (prefs[cle]) appliquer(prefs[cle], false);
      // Filtre rapide : longs tableaux, sauf si l'écran a déjà sa propre recherche
      var donnees = 0; Array.prototype.forEach.call(table.tBodies, function (tb) { donnees += Array.prototype.filter.call(tb.rows, function (tr) { return estDonnee(tr, ligne.cells.length); }).length; });
      if (!rechercheEcran && donnees >= LIGNES_FILTRE && !table.classList.contains('sans-filtre')) {
        var compteur = h('small', { class: 'muted' });
        var champ = h('input', { type: 'search', class: 'champ-moyen filtre-tableau', placeholder: 'Filtrer le tableau…', 'aria-label': 'Filtrer le tableau', value: App.filtres[cle] || '' });
        champ.addEventListener('input', function () { App.filtres[cle] = champ.value; filtrerTable(table, champ.value, compteur); });
        var avant = table.parentNode && table.parentNode.classList && table.parentNode.classList.contains('table-wrap') ? table.parentNode : table;
        avant.parentNode.insertBefore(h('div', { class: 'filtre-rapide actions gauche' }, champ, compteur), avant);
        if (champ.value) filtrerTable(table, champ.value, compteur);
      }
    });
  }
  /**
   * Ordre des lignes à l'export ou à l'impression quand un tableau de l'écran est trié : 'ecran', 'origine', ou null
   * (abandon). Sans tri actif : 'origine' sans rien demander.
   */
  function choisirOrdre(titre) {
    var t = App.trisActifs[0];
    if (!t) return Promise.resolve('origine');
    return new Promise(function (resoudre) {
      var fini = false;
      modale(titre || 'Ordre des lignes', h('p', { text: 'Le tableau est trié à l’écran (« ' + t.titre + ' », ' + (t.sens === 1 ? 'croissant' : 'décroissant') + '). Dans quel ordre faut-il garder les lignes ?' }), [
        { texte: 'Annuler' },
        { texte: 'Ordre d’origine', action: function () { fini = true; resoudre('origine'); } },
        { texte: 'Ordre affiché à l’écran', classe: 'primaire', action: function () { fini = true; resoudre('ecran'); } }]).then(function () { if (!fini) resoudre(null); });
    });
  }
  /** Applique le tri de l'écran aux tableaux d'un document à imprimer qui ont la colonne triée. */
  function trierDocument(noeud) {
    var t = App.trisActifs[0];
    if (!t || !noeud) return;
    Array.prototype.forEach.call(noeud.querySelectorAll('table'), function (table) {
      if (!table.tHead || table.tHead.rows.length !== 1) return;
      var idx = Array.prototype.map.call(table.tHead.rows[0].cells, function (c) { return SIC.tri.codeTitre(titreCase(c)); }).indexOf(t.col);
      if (idx >= 0) trierTable(table, idx, t.sens);
    });
  }

  // ---------------------------------------------------------------- Taille d'affichage et hauteur des lignes
  var AFFICHAGE = { barre: [['bas', 'En bas de l’écran'], ['gauche', 'À gauche de l’écran']], taille: [['normale', 'Normale'], ['grande', 'Grande'], ['tres-grande', 'Très grande']], lignes: [['compactes', 'Compactes'], ['normales', 'Normales'], ['aerees', 'Aérées'], ['tres-aerees', 'Très aérées']] };
  function affichageActuel() {
    var p = {};
    try { p = JSON.parse(localStorage.getItem('sic-affichage') || '{}') || {}; } catch (e) { /* stockage indisponible */ }
    var a = (App.session && App.session.preferences && App.session.preferences.affichage) || p;
    var ok = function (liste, v, d) { return liste.some(function (x) { return x[0] === v; }) ? v : d; };
    // Disposition de la barre des modules (0.96.0) : en bas ou à gauche, rétractation automatique
    var b = SIC.barreModules ? SIC.barreModules.presentation(a) : { position: 'bas', retractable: false };
    return { taille: ok(AFFICHAGE.taille, a.taille, 'normale'), lignes: ok(AFFICHAGE.lignes, a.lignes, 'normales'), barre: b.position, retractable: b.retractable };
  }
  function appliquerAffichage(a) {
    var r = document.documentElement;
    r.classList.toggle('barre-gauche', a.barre === 'gauche');
    r.classList.toggle('barre-retractable', a.retractable === true);
    AFFICHAGE.taille.forEach(function (x) { r.classList.toggle('taille-' + x[0], a.taille === x[0] && x[0] !== 'normale'); });
    AFFICHAGE.lignes.forEach(function (x) { r.classList.toggle('lignes-' + x[0], a.lignes === x[0] && x[0] !== 'normales'); });
    try { localStorage.setItem('sic-affichage', JSON.stringify(a)); } catch (e) { /* stockage indisponible */ }
  }
  function modaleAffichage() {
    var a = affichageActuel();
    function choix(cle, lib) {
      var sel = h('select', { 'aria-label': lib, onchange: function () { a[cle] = sel.value; appliquerAffichage(a); } }, AFFICHAGE[cle].map(function (x) { return h('option', { value: x[0], text: x[1], selected: a[cle] === x[0] }); }));
      return h('label', {}, lib, sel);
    }
    modale('Affichage', h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Réglage de votre compte, sur tous les postes. Les impressions gardent leur taille habituelle.' }),
      choix('taille', 'Taille du texte et des boutons'), choix('lignes', 'Hauteur des lignes des tableaux'),
      choix('barre', 'Barre des modules'), caseRetractable(a, function () { appliquerAffichage(a); })),
    [{ texte: 'Fermer', classe: 'primaire', action: function () { return enregistrerAffichage(a); } }]);
  }
  /** Position et rétractation de la barre, appliquées et enregistrées aussitôt (menu « Modules », disposition des groupes). */
  function affichageBarre(aff, apres) {
    aff = aff || affichageActuel();
    var zone = h('div', { class: 'menu-modules-disposition' });
    function maj() { appliquerAffichage(aff); enregistrerAffichage(aff); }
    (function dessiner() {
      vider(zone);
      zone.appendChild(h('div', { class: 'segment', role: 'group', 'aria-label': 'Position de la barre' }, AFFICHAGE.barre.map(function (x) {
        return h('button', { type: 'button', class: 'segment-choix' + (aff.barre === x[0] ? ' actif' : ''), 'aria-pressed': aff.barre === x[0] ? 'true' : 'false', onclick: function () { aff.barre = x[0]; maj(); dessiner(); if (apres) apres(); } }, x[0] === 'bas' ? 'Barre en bas' : 'Barre à gauche');
      })));
      zone.appendChild(caseRetractable(aff, maj));
    })();
    return zone;
  }
  /** Case « rétractation automatique » de la barre des modules (0.96.0). */
  function caseRetractable(a, apres) {
    var cb = h('input', { type: 'checkbox', checked: a.retractable === true, onchange: function () { a.retractable = cb.checked; apres(); } });
    return h('label', { class: 'case' }, cb, h('span', {}, 'Rétractation automatique de la barre des modules', h('small', { class: 'muted bloc', text: 'La barre se replie quand elle n’est pas utilisée et réapparaît au passage de la souris ou au clavier (touche Tab).' })));
  }
  async function enregistrerAffichage(a) {
    if (App.session && App.session.utilisateur && !App.session.apercu) { try { await App.session.enregistrerPreference('affichage', a); } catch (e) { toast('Affichage appliqué sur ce poste ; il n’a pas pu être enregistré pour votre compte.'); } }
  }
  try { appliquerAffichage(affichageActuel()); } catch (e) { /* affichage par défaut */ }
  /**
   * Menu « Plus » de l'en-tête (0.79.0, constat E1) : liste déroulante de boutons, fermée par un clic ailleurs, par
   * Échap ou après le choix d'une action.
   */
  function menuEntete(items) {
    items = [].concat.apply([], items).filter(Boolean);
    var liste = h('div', { class: 'menu-entete-liste', role: 'menu', hidden: true }, items);
    var b = h('button', { class: 'btn petit', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: 'Mot de passe, exports, affichage, thème, à propos', onclick: function () { basculer(liste.hidden); } }, 'Plus ▾');
    var boite = h('div', { class: 'menu-entete' }, b, liste);
    function fermer(e) { if (!boite.isConnected || !boite.contains(e.target)) basculer(false); }
    function basculer(ouvrir) {
      liste.hidden = !ouvrir; b.setAttribute('aria-expanded', String(!!ouvrir));
      document.removeEventListener('click', fermer, true);
      if (ouvrir) { document.addEventListener('click', fermer, true); var p = liste.querySelector('button:not([hidden])'); if (p) p.focus(); }
    }
    items.forEach(function (it) { it.setAttribute('role', 'menuitem'); it.addEventListener('click', function () { basculer(false); }); });
    boite.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !liste.hidden) { e.stopPropagation(); basculer(false); b.focus(); } });
    return boite;
  }
  function boutonAffichage() { return h('button', { class: 'btn petit', type: 'button', title: 'Taille d’affichage et hauteur des lignes des tableaux', onclick: modaleAffichage }, 'Affichage'); }

  // ---------------------------------------------------------------- Formulaires plus courts (0.26.4)
  /** Champs rarement utilisés repliés sous « Plus d'options » (ouverts d'emblée si l'un d'eux est déjà rempli). */
  function plusOptions(ouvert) {
    var d = h('details', { class: 'plus-options pile' }, h('summary', { text: 'Plus d’options' }));
    Array.prototype.slice.call(arguments, 1).forEach(function (x) { if (x) d.appendChild(x); });
    d.open = !!ouvert;
    return d;
  }
  /**
   * Dernier choix de l'agent dans une liste (service, salle habituelle…), retenu sur le poste : repris quand `reprendre`
   * est vrai (nouvelle saisie) et que la valeur existe encore dans la liste.
   */
  function dernierChoix(cle, sel, reprendre) {
    var k = 'sic-choix', id = (App.session && App.session.utilisateur && App.session.utilisateur.id) || '';
    var lire = function () { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
    var v = lire()[id + '|' + cle];
    if (reprendre && v && Array.prototype.some.call(sel.options, function (o) { return o.value === v; })) { sel.value = v; sel.dispatchEvent(new Event('change')); }
    sel.addEventListener('change', function () { try { var x = lire(); x[id + '|' + cle] = sel.value; localStorage.setItem(k, JSON.stringify(x)); } catch (e) { /* stockage indisponible */ } });
    return sel;
  }

  // ---------------------------------------------------------------- Raccourcis clavier
  var RACCOURCIS = [['Ctrl + K', 'Rechercher dans Tessera'], ['Ctrl + Entrée', 'Enregistrer le formulaire ouvert (bouton principal)'], ['← et →', 'Jour ou semaine précédente, suivante, dans les plannings (hors d’un champ de saisie)'],
    ['Alt + 1 à 9', 'Ouvrir la fenêtre d’un module (ordre de la barre des modules)'], ['Échap', 'Fermer la fenêtre de dialogue'], ['?', 'Afficher cette aide']];
  function dansChamp(el) { return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable); }
  document.addEventListener('keydown', function (ev) {
    if (!App.session || !App.session.utilisateur || !App.session.cle) return;
    var dlg = document.querySelector('dialog[open]');
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter' && dlg) {
      var b = dlg.querySelector('.actions .btn.primaire:not([disabled])') || Array.prototype.filter.call(dlg.querySelectorAll('.btn.primaire:not([disabled])'), function (x) { return x.offsetParent; }).pop();
      if (b) { ev.preventDefault(); b.click(); }
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K') && !dlg && SIC.ui.modaleRecherche) { ev.preventDefault(); SIC.ui.modaleRecherche(); return; }
    if (dlg || dansChamp(document.activeElement)) return;
    if (ev.altKey && /^[1-9]$/.test(ev.key)) {
      var gr = barreGroupes(), f = gr ? gr.groupes.filter(function (g) { return !g.masque; })[+ev.key - 1] : fenetres()[+ev.key - 1];
      if (f) { ev.preventDefault(); if (gr) ouvrirGroupe(f); else ouvrirFenetre(f.id); }
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === '?') { ev.preventDefault(); modale('Raccourcis clavier', h('table', {}, h('tbody', {}, RACCOURCIS.map(function (r) { return h('tr', {}, h('th', { text: r[0] }), h('td', { text: r[1] })); }))), [{ texte: 'Fermer', classe: 'primaire' }]); return; }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      var noms = ev.key === 'ArrowLeft' ? ['Précédent', 'Semaine précédente', 'Jour précédent'] : ['Suivant', 'Semaine suivante', 'Jour suivant'];
      var bt = zoneContenu && Array.prototype.filter.call(zoneContenu.querySelectorAll('button[aria-label]'), function (x) { return noms.indexOf(x.getAttribute('aria-label')) >= 0 && x.offsetParent; })[0];
      if (bt) { ev.preventDefault(); bt.click(); }
    }
  });

  /**
   * Chambres indisponibles pendant des travaux (module Demandes de travaux, 0.22.0), lues à la volée pour la Vue
   * d'ensemble et la liste des patients ; vide si l'agent n'a pas la clé du module ou si l'option n'est pas activée.
   */
  function chambresTravaux(services) {
    var s = App.session;
    try { var e = s && s.ouvert && s.ouvert('travaux') ? s.etatModule('travaux') : null; return e ? SIC.modules.lire('travaux.chambres', e, { services: services, config: config() }) || [] : []; }
    catch (err) { return []; }
  }

  // ================================================================ Partage avec les autres modules
  SIC.ui = {
    vues: (SIC.ui && SIC.ui.vues) || {}, actions: (SIC.ui && SIC.ui.actions) || {},
    rendreRepliable: rendreRepliable, replierVue: replierVue, controleRepli: controleRepli, deplier: deplier, replierPanneaux: replierPanneaux, ongletsLocaux: ongletsLocaux,
    h: h, vider: vider, date: date, court: court, duree: duree, relatif: relatif, versSaisie: versSaisie, depuisSaisie: depuisSaisie,
    /** Redessine l'écran, sauf pendant une saisie ou dans les réglages. */
    redessinerSiLibre: function () { if (App.session && App.session.cle && !estOngletAdmin(App.onglet) && !saisieEnCours()) rendreContenu(); },
    ouvrirFenetre: ouvrirFenetre, fenetres: fenetres, ongletsFenetre: onglets, rubriquesAdmin: rubriquesAdmin, barreGroupes: barreGroupes, affichageBarre: affichageBarre, toast: toast, alerte: alerte, encreSur: encreSur, encreSurTeinte: encreSurTeinte, confirmer: confirmer, demander: demander, reponsesAutomatiques: reponsesAutomatiques, modale: modale, imprimer: imprimer, imprimerPage: imprimerPage, impressionNB: impressionNB, erreurDans: erreurDans, fmtJour: fmtJour,
    App: App, st: st, config: config, affiche: affiche, services: services, tousServices: tousServices, libService: libService, etablissement: etablissement,
    patient: patient, nomPatient: nomPatient, modeActuel: modeActuel, dansService: dansService, idMesure: idMesure,
    boutonEnregistrer: boutonEnregistrer, enregistrerConfig: enregistrerConfig, lignesDe: lignesDe, zoneTexte: zoneTexte, periodeDepuis: periodeDepuis, changerDossier: function () { return changerDossier(); },
    journalDe: journalDe, lieu: lieu, exporter: exporter, telechargerOctets: telechargerOctets, rendreContenu: rendreContenu, activerLargeurs: activerLargeurs, activerTris: activerTris, plusOptions: plusOptions, dernierChoix: dernierChoix, icone: icone, ongletsAdmin: function () { return App.fenetre === 'admin' ? onglets() : []; }, choisirOrdre: choisirOrdre, modaleAffichage: modaleAffichage, modaleMonMotDePasse: modaleMonMotDePasse, changerTheme: changerTheme, chambresTravaux: chambresTravaux,
    demarrer: demarrer, verrouiller: verrouiller,
    retenirAccueil: function () { retenirAccueil(); }
  };
})();
