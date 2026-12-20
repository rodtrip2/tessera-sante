// SPDX-License-Identifier: EUPL-1.2
/*
 * Cadre isolé des modules — côté Tessera (0.121.0). Lance chaque module isolé dans son cadre (cadre-module.html,
 * attribut sandbox sans « allow-same-origin »), lui remet le code approuvé et ses données, répond à ses demandes
 * après contrôle (cadres-isoles.js : permissions, types de saisie, tailles), inscrit au journal chaque incident signalé
 * et suspend le module après une tentative de sortie (réseau, autre page, fenêtre). Le cadre est posé par-dessus
 * l'emplacement réservé dans la fenêtre du module : il n'est jamais déplacé dans la page, ce qui le rechargerait.
 * Essai avant approbation : le module tourne isolé dans la fenêtre d'approbation, sans rien enregistrer.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, CI = SIC.cadresIsoles, ME = SIC.modulesEtablissement;
  var cadres = {}, couche = null, boucle = null;
  var MAX_INCIDENTS = 20;

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function theme() { return document.documentElement.getAttribute('data-theme') || ''; }

  // ------------------------------------------------------------ Ce que le module reçoit
  /** Réglages remis au module : les siens, l'état de ses fonctions soumises à avis, les services ; rien d'autre. */
  function configDe(c, d) {
    var cf = cfg() || {}, res = { services: (cf.services || []).map(function (x) { return { code: x.code, libelle: x.libelle }; }) };
    Object.keys((d && d.reglages) || {}).forEach(function (k) { if (cf[k] !== undefined) res[k] = CI.donneeSure(cf[k], 64 * 1024); });
    var codes = ((d && d.avis) || []).map(function (a) { return a.code; });
    if (codes.length && cf.validations && typeof cf.validations === 'object') {
      res.validations = {};
      Object.keys(cf.validations).forEach(function (k) { if (codes.indexOf(k) >= 0) res.validations[k] = CI.donneeSure(cf.validations[k], 8 * 1024); });
    }
    return res;
  }
  function evtsDe(id) {
    var e = s() && s().etatModule(id);
    return ((e && e.evts) || []).map(function (x) { return { id: x.id, at: x.at, by: x.by, type: x.type, data: x.data }; });
  }
  function contexteDe(id, c) {
    var ss = s(), d = c.descripteur, config = cfg(), evts = evtsDe(id), noms = {}, permis = {}, donnees = {};
    evts.forEach(function (e) { if (!noms[e.by]) noms[e.by] = ss.nomAuteur(e.by); });
    SIC.permissions.declarees(c.entree.fiche).forEach(function (p) { if (SIC.modules.permis(id, p.id, config)) permis[p.id] = true; });
    var services = U.services().map(function (x) { return { code: x.code, libelle: x.libelle }; });
    ((c.entree.fiche.dependances || {}).donnees || []).forEach(function (b) {
      if (!permis['lire:' + b.fourniture]) return;
      var fourn = b.fourniture.split('.')[0];
      try {
        var v = SIC.modules.lirePour(id, b.fourniture, ss.ouvert(fourn) ? ss.etatModule(fourn) : null, { service: U.App.service, services: services.map(function (x) { return x.code; }), config: config }, config);
        if (v !== null && v !== undefined) donnees[b.fourniture] = CI.donneeSure(v);
      } catch (e) { /* donnée indisponible : la fonction qui en dépend reste masquée */ }
    });
    var moi = ss.compteEffectif() || {}, proposables = [];
    (((c.entree.fiche.dependances || {}).actions) || []).forEach(function (x) { try { if (SIC.modules.peutProposer(id, x.formulaire, config, function (m) { return ss.ouvert(m); })) proposables.push(x.formulaire); } catch (e) { /* non proposable */ } });
    return { proposables: proposables, service: U.App.service, services: services, peut: d ? d.types.filter(function (t) { try { return ss.peut(t); } catch (e) { return false; } }) : [],
      roles: ss.roles(), compte: { id: moi.id, nom: moi.nom }, noms: noms, config: configDe(c, d), donnees: donnees, permis: permis, evts: evts };
  }

  // ------------------------------------------------------------ Incidents
  async function noterIncident(c, inc) {
    c.incidents = (c.incidents || 0) + 1;
    if (!c.essai && c.incidents <= MAX_INCIDENTS) {
      try { await s().enregistrer('INCIDENT_MODULE', { module: c.id, version: c.entree.version, nature: inc.nature, grave: !!inc.grave, detail: inc.detail }, undefined, { sansControle: true }); }
      catch (e) { /* journal indisponible : l'incident reste affiché */ }
    }
    if (c.essai && c.surIncident) c.surIncident(inc);
    if (inc.grave && !c.arrete) {
      arreter(c);
      if (!c.essai) U.alerte('Le module « ' + c.entree.libelle + ' » a été suspendu : ' + (CI.NATURES[inc.nature] || inc.nature).toLowerCase() + '. L’incident est inscrit au journal ; l’administrateur peut réactiver le module dans Administration → Modules installés.');
    }
  }
  function arreter(c) {
    c.arrete = true;
    if (c.secondaire) { if (c.iframe) c.iframe.remove(); if (c.principal && !c.principal.arrete) arreter(c.principal); return; }
    if (c.iframe) c.iframe.remove();
    if (c.refuser) { c.refuser(new Error('module arrêté')); c.refuser = null; }
    if (!c.essai) {
      delete cadres[c.id];
      if (SIC.modules.obtenir(c.id)) { SIC.modules.retirer(c.id); s().modulesAjoutes().catch(function () {}); }
    }
  }

  // ------------------------------------------------------------ Demandes du module
  async function executer(c, appel) {
    var ctl = CI.controlerAppel(appel, { id: c.id, types: c.descripteur ? c.descripteur.types : [], reglages: Object.keys((c.descripteur && c.descripteur.reglages) || {}),
      admin: c.essai || s().roles().indexOf('ADMIN') >= 0, permis: function (p) { return c.essai ? true : SIC.modules.permis(c.id, p, cfg()); } });
    if (ctl.incident) { noterIncident(c, ctl.incident); throw new Error('Refusé par Tessera : ' + ctl.incident.detail + '.'); }
    if (!ctl.ok) throw new Error(ctl.erreur || 'Refusé par Tessera.');
    var a = ctl.args, nom = '« ' + c.entree.libelle + ' » : ';
    switch (appel.op) {
      case 'enregistrer':
        if (c.essai) { var e = { id: 'essai-' + Date.now().toString(36) + '-' + (c.evts.length + 1), at: new Date().toISOString(), by: 'essai', type: a[0], data: a[1] }; c.evts.push(e); envoyerSaisies(c); return { id: e.id }; }
        var evt = await s().enregistrer(a[0], a[1]);
        return { id: evt.id };
      case 'reglage':
        if (c.essai) { c.reglagesEssai = c.reglagesEssai || {}; c.reglagesEssai[a[0]] = a[1]; poster(c, { type: 'contexte', contexte: contexteEssai(c), theme: theme() }); return true; }
        await s().enregistrer('CONFIG', { cle: a[0], valeur: a[1] });
        return true;
      case 'proposer': {
        // Action croisée (0.124.0) : le formulaire du module visé s'ouvre dans la page, prérempli ; l'agent valide
        if (c.essai) { U.toast(nom + 'proposerait le formulaire « ' + a[0] + ' » prérempli (essai : rien n’est ouvert).'); return true; }
        var r = SIC.modules.proposer(c.id, a[0], a[1], cfg(), function (id) { return s().ouvert(id); });
        return r && typeof r.then === 'function' ? !!(await r) : !!r;
      }
      case 'confirmer': return !!(await U.confirmer(nom + a[0]));
      case 'demander': return await U.demander(nom + a[0], a[1]);
      case 'alerte': U.alerte(nom + a[0]); return true;
      case 'toast': U.toast(nom + a[0]); return true;
      case 'exporter':
        if (c.essai) { U.toast(nom + 'export « ' + a[0] + ' » (essai : rien n’est enregistré).'); return null; }
        var type = /\.csv$/i.test(a[0]) ? 'text/csv;charset=utf-8' : /\.json$/i.test(a[0]) ? 'application/json' : /\.ics$/i.test(a[0]) ? 'text/calendar' : 'text/plain;charset=utf-8';
        return await U.exporter('modules', c.id + '_' + a[0], a[1], type, { service: U.App.service !== '*' ? U.App.service : null });
    }
    return null;
  }
  /** Demande adressée au cadre (droit d'accès) ; échoue si le cadre ne répond pas à temps. */
  function demander(c, quoi, arg, delai) {
    if (c.arrete || !c.iframe) return Promise.reject(new Error('module arrêté'));
    c.demandes = c.demandes || {}; c.numero = (c.numero || 0) + 1;
    var n = c.numero;
    return new Promise(function (ok, ko) {
      c.demandes[n] = { ok: ok, ko: ko };
      poster(c, { type: 'demande', n: n, quoi: quoi, arg: arg });
      setTimeout(function () { if (c.demandes[n]) { delete c.demandes[n]; ko(new Error('le module n’a pas répondu')); } }, delai || 5000);
    });
  }
  function poster(c, m) { if (c.iframe && c.iframe.contentWindow && !c.arrete) c.iframe.contentWindow.postMessage(m, '*'); }
  function envoyerSaisies(c) { poster(c, { type: 'saisies', evts: c.essai ? c.evts.slice() : evtsDe(c.id) }); }

  function declarer(c, d) {
    var err = CI.verifierDescripteur(d, c.entree.fiche, SIC.permissions);
    if (err.length) throw new Error(err.join(' ; '));
    c.descripteur = d;
    if (c.essai || c.secondaire) return;
    var contrat = CI.contratMandataire(d, { Droits: SIC.droits, M: SIC.model,
      fourni: function (nom, options) { return CI.valeurFournie(c.fournitures, nom, options); },
      formation: function () { return CI.saisiesFormation(c.formation, d.types); } });
    contrat.interface = {
      vues: {},
      journal: {
        resume: function (e) { return (c.resumes && c.resumes[e.id]) || ''; },
        action: function (e) { return (d.libelles && d.libelles[e.type]) || e.type; },
        libelleType: function (t) { return (d.libelles && d.libelles[t]) || t; }
      },
      pastille: function () { return c.pastille || 0; },
      informations: function () { return (c.informations || []).map(function (i) { return Object.assign({}, i, { ouvrir: function () { U.App.fenetre = c.id; U.App.onglet = contrat.vues.onglets[0].code; U.rendreContenu(); } }); }); }
    };
    contrat.vues.onglets.forEach(function (o) { contrat.interface.vues[o.code] = function () { return emplacement(c, o.code); }; });
    // Onglet d'administration (0.122.0) : affiché dans le cadre ; le module n'y change que ses propres réglages
    if ((d.admin || []).length) contrat.interface.admin = { onglets: function () { return d.admin.map(function (o) { return [o.code, o.libelle, [emplacement(c, 'admin:' + o.code)]]; }); } };
    // Droit d'accès (0.122.0) : lignes demandées au cadre, qui ne reçoit que l'identifiant du patient
    // Emplacements (0.125.0) : encart d'« Aujourd'hui » calculé par le cadre à chaque changement ; encart de la fiche d'un
    // patient demandé au cadre avec le seul identifiant du patient
    var enc = Array.isArray(d.encarts) ? d.encarts : [];
    if (enc.length) {
      contrat.interface.encarts = {};
      if (enc.indexOf('aujourdhui') >= 0) contrat.interface.encarts.aujourdhui = function () { return c.encartAujourdhui || null; };
      if (enc.indexOf('patient') >= 0) {
        contrat.interface.encarts.patient = function (p) { return demander(c, 'encartPatient', { id: p && p.id }, 5000); };
        // Onglet du module dans la fiche d'un patient (0.126.0) : le cadre lui-même, mise en page libre ; il ne reçoit que l'identifiant
        contrat.interface.ongletPatient = function (p) { return cadreSecondaire(c.id, 'patient:' + String((p && p.id) || '').slice(0, 120)); };
      }
    }
    if (d.droitAcces) contrat.interface.droitAccesIsole = function (p) { return demander(c, 'droitAcces', { id: p && p.id }, 5000).then(CI.lignesDroitAcces); };
    SIC.modules.declarer(contrat);
  }

  function recevoir(c, brut) {
    var m = CI.lireMessage(brut);
    if (!m) return noterIncident(c, CI.incident('permission', 'message mal formé'));
    switch (m.type) {
      case 'pret':
        if (c.demarre) return noterIncident(c, CI.incident('sortie', 'page du cadre rechargée'));
        c.demarre = true;
        poster(c, { type: 'demarrer', id: c.id, code: c.code, contexte: c.essai ? contexteEssai(c) : contexteDe(c.id, c), evts: c.essai ? [] : evtsDe(c.id), onglet: c.onglet, theme: theme() });
        return;
      case 'declare':
        try { declarer(c, m.descripteur); if (c.accepter) { c.accepter(c); c.accepter = null; } if (c.essai) poster(c, { type: 'contexte', contexte: contexteEssai(c), theme: theme() }); if (c.secondaire) poster(c, { type: 'contexte', contexte: contexteDe(c.id, c), theme: theme() }); }
        catch (e) { c.refus = e.message; if (c.refuser) { c.refuser(e); c.refuser = null; } arreter(c); }
        return;
      case 'refus': c.refus = m.texte; if (c.refuser) { c.refuser(new Error(m.texte)); c.refuser = null; } arreter(c); return;
      case 'hauteur': c.hauteur = m.px; if (c.surHauteur) c.surHauteur(m.px); return;
      case 'pastille': c.pastille = m.n; return;
      case 'informations': c.informations = m.liste; return;
      case 'resumes': c.resumes = m.resumes; return;
      case 'fournitures': c.fournitures = m.valeurs; return;
      case 'formation': c.formation = m.saisies; return;
      case 'encarts': c.encartAujourdhui = m.aujourdhui; return;
      case 'resultat': {
        var dm = c.demandes && c.demandes[m.n];
        if (!dm) return;
        delete c.demandes[m.n];
        if (m.ok) dm.ok(m.valeur); else dm.ko(new Error(m.erreur || 'refus du module'));
        return;
      }
      case 'incident': return noterIncident(c, m.incident);
      case 'appel':
        executer(c, m).then(function (v) { poster(c, { type: 'reponse', n: m.n, ok: true, valeur: v === undefined ? null : CI.donneeSure(v) }); },
          function (e) { poster(c, { type: 'reponse', n: m.n, ok: false, erreur: e.message }); });
        return;
    }
  }

  window.addEventListener('message', function (ev) {
    Object.keys(cadres).concat(essais.map(function (x, i) { return 'essai:' + i; }), secondaires.map(function (x, i) { return 'sec:' + i; })).forEach(function (k) {
      var c = k.indexOf('essai:') === 0 ? essais[+k.slice(6)] : k.indexOf('sec:') === 0 ? secondaires[+k.slice(4)] : cadres[k];
      if (c && c.iframe && ev.source === c.iframe.contentWindow) recevoir(c, ev.data);
    });
  });

  function creerCadre(c, parent) {
    c.iframe = h('iframe', { class: 'cadre-isole' + (c.essai || c.secondaire ? ' essai' : ' cache'), sandbox: 'allow-scripts', src: 'cadre-module.html', title: 'Module « ' + c.entree.libelle + ' » (cadre isolé)', referrerpolicy: 'no-referrer' });
    var charges = 0;
    c.iframe.addEventListener('load', function () { if (++charges > 1) noterIncident(c, CI.incident('sortie', 'le cadre a changé de page')); });
    parent.appendChild(c.iframe);
  }

  /** Vérifie que le code gardé avec l'approbation est bien celui dont l'empreinte a été approuvée. */
  async function codeVerifie(entree) {
    var code = [];
    for (var i = 0; i < entree.fichiers.length; i++) {
      var f = entree.fichiers[i], t = (entree.code || []).filter(function (x) { return x.nom === f.nom; })[0];
      if (!t || (await ME.empreinte(new TextEncoder().encode(t.texte))) !== f.integrite) throw new Error('code du fichier « ' + f.nom + ' » absent ou différent de celui qui a été approuvé');
      code.push({ nom: f.nom, texte: t.texte });
    }
    return code;
  }

  /** Lance un module isolé approuvé ; se résout une fois le module déclaré au registre (mandataire). */
  async function lancer(id, entree) {
    var bloquant = CI.incidentBloquant(s() ? s().evts : [], id, entree.reactiveLe || entree.le);
    if (bloquant) throw new Error('suspendu le ' + new Date(Date.parse(bloquant.at)).toLocaleDateString('fr-FR') + ' après un incident (' + (CI.NATURES[bloquant.data.nature] || bloquant.data.nature).toLowerCase() + ') : à réactiver par l’administrateur');
    if (!couche) { couche = h('div', { class: 'couche-cadres', 'aria-live': 'off' }); document.body.appendChild(couche); }
    var c = { id: id, entree: entree, code: await codeVerifie(entree), onglet: null };
    cadres[id] = c;
    return new Promise(function (ok, ko) {
      c.accepter = ok; c.refuser = ko;
      creerCadre(c, couche);
      setTimeout(function () { if (c.refuser) { c.refuser(new Error('le cadre ne répond pas')); c.refuser = null; arreter(c); } }, 20000);
    }).then(function () { suivre(); });
  }

  // ------------------------------------------------------------ Cadre secondaire (fiche d'un patient, 0.126.0)
  /**
   * La fiche d'un patient s'ouvre dans une fenêtre de premier plan, que le cadre principal (posé par-dessus la page) ne
   * peut pas recouvrir : le module y tourne dans un second cadre isolé, avec le même code approuvé, les mêmes contrôles et
   * ses seules données ; il ne s'inscrit pas une seconde fois au registre. Le cadre disparaît avec la fenêtre.
   */
  var secondaires = [];
  function cadreSecondaire(id, onglet) {
    var p = cadres[id];
    if (!p || p.arrete) return h('p', { class: 'muted', text: 'Module arrêté.' });
    secondaires = secondaires.filter(function (x) { return x.iframe && x.iframe.isConnected && !x.arrete; });
    var c = { id: id, entree: p.entree, code: p.code, onglet: onglet, secondaire: true, principal: p };
    c.surHauteur = function (px) { if (c.iframe) c.iframe.style.height = Math.max(160, Math.min(px, 1600)) + 'px'; };
    secondaires.push(c);
    var zone = h('div', { class: 'cadre-patient' });
    creerCadre(c, zone);
    return zone;
  }

  // ------------------------------------------------------------ Emplacement dans la fenêtre du module
  // Plusieurs emplacements d'un même module peuvent exister (fenêtre du module, onglet de la fiche d'un patient) : le cadre
  // se pose sur celui qui est visible et y affiche l'écran demandé (0.126.0)
  function emplacement(c, onglet) {
    var el = h('div', { class: 'cadre-place', 'data-cadre': c.id, 'data-onglet': onglet });
    el.style.height = (c.hauteur || 400) + 'px';
    demarrerBoucle();
    return el;
  }
  function positionner() {
    var visibles = 0;
    Object.keys(cadres).forEach(function (id) {
      var c = cadres[id], p = Array.prototype.filter.call(document.querySelectorAll('.cadre-place[data-cadre="' + id + '"]'), function (x) { return x.isConnected && x.offsetParent; })[0];
      if (!c.iframe) return;
      if (!p) { c.iframe.classList.add('cache'); return; }
      var og = p.getAttribute('data-onglet');
      if (og && c.onglet !== og) { c.onglet = og; poster(c, { type: 'vue', onglet: og }); }
      var r = p.getBoundingClientRect(), hpx = (c.hauteur || 400) + 'px';
      if (p.style.height !== hpx) p.style.height = hpx;
      c.iframe.style.left = (r.left + window.scrollX) + 'px';
      c.iframe.style.top = (r.top + window.scrollY) + 'px';
      c.iframe.style.width = r.width + 'px';
      c.iframe.style.height = hpx;
      c.iframe.classList.remove('cache');
      visibles++;
    });
    boucle = visibles ? requestAnimationFrame(positionner) : null;
  }
  function demarrerBoucle() { if (!boucle) boucle = requestAnimationFrame(positionner); }

  // Nouvelles saisies, changement de service ou de thème : le cadre est tenu à jour
  var suiviPose = false;
  function suivre() {
    if (suiviPose || !s()) return;
    suiviPose = true;
    s().sur(function () {
      Object.keys(cadres).map(function (id) { return cadres[id]; }).concat(secondaires).forEach(function (c) {
        var id = c.id;
        if (!c.descripteur || c.arrete || (c.secondaire && !(c.iframe && c.iframe.isConnected))) return;
        poster(c, { type: 'contexte', contexte: contexteDe(id, c), theme: theme() });
        envoyerSaisies(c);
      });
    });
  }

  // ------------------------------------------------------------ Essai avant approbation
  var essais = [];
  function contexteEssai(c) {
    var d = c.descripteur;
    return { service: 'ESSAI', services: [{ code: 'ESSAI', libelle: 'Service d’essai (fictif)' }], peut: d ? d.types.slice() : [], roles: ['CADRE'], compte: { id: 'essai', nom: 'Agent d’essai (fictif)' },
      proposables: (((c.entree.fiche && c.entree.fiche.dependances) || {}).actions || []).map(function (x) { return x.formulaire; }),
      noms: { essai: 'Agent d’essai (fictif)' }, config: Object.assign({}, (d && d.reglages) || {}, c.reglagesEssai || {}, { services: [{ code: 'ESSAI', libelle: 'Service d’essai (fictif)' }] }), donnees: {}, permis: {}, evts: c.evts.slice() };
  }
  /**
   * Essai d'un module analysé (fichiers choisis par l'administrateur, pas encore approuvés) : il tourne isolé dans
   * `zone`, sans rien enregistrer ; `surIncident(incident)` est appelé à chaque incident signalé.
   */
  function essayer(zone, analyse, surIncident) {
    var entree = { libelle: (analyse.declaration && analyse.declaration.libelle) || analyse.id, version: (analyse.declaration && analyse.declaration.version) || '', fiche: analyse.fiche };
    var c = { id: analyse.id, entree: entree, essai: true, evts: [], code: analyse.fichiers.map(function (f) { return { nom: f.nom, texte: f.texte }; }), onglet: null, surIncident: surIncident };
    c.surHauteur = function (px) { if (c.iframe) c.iframe.style.height = Math.max(360, Math.min(px, 1200)) + 'px'; };
    essais.push(c);
    creerCadre(c, zone);
    return new Promise(function (ok, ko) { c.accepter = ok; c.refuser = ko; setTimeout(function () { if (c.refuser) { c.refuser(new Error('le cadre ne répond pas')); c.refuser = null; } }, 20000); })
      .then(function () {
        var d = c.descripteur;
        // Ce que l'administrateur peut parcourir pendant l'essai : écrans, onglets d'administration, données fournies, jeu de formation
        return {
          vues: d.onglets.map(function (o) { return { code: o.code, libelle: o.libelle }; }).concat((d.admin || []).map(function (o) { return { code: 'admin:' + o.code, libelle: 'Administration : ' + o.libelle }; }),
            (d.encarts || []).indexOf('patient') >= 0 ? [{ code: 'patient:essai', libelle: 'Fiche d’un patient (fictif)' }] : []),
          afficher: function (code) { c.onglet = code; poster(c, { type: 'vue', onglet: code }); },
          fournitures: function () { return (d.fournitures || []).map(function (f) { var v = CI.valeurFournie(c.fournitures, f.nom, {}); return { nom: f.nom, libelle: f.libelle || f.nom, nombre: Array.isArray(v) ? v.length : v === null ? 0 : 1 }; }); },
          formation: function () { return CI.saisiesFormation(c.formation, d.types).length; },
          droitAcces: !!d.droitAcces,
          // Emplacements (0.125.0) : encart d'« Aujourd'hui » calculé dans le cadre, lieux déclarés
          encarts: function () { return { lieux: (d.encarts || []).slice(), aujourdhui: SIC.modules.normaliserEncart(c.encartAujourdhui) }; }
        };
      });
  }

  SIC.cadres = { lancer: lancer, essayer: essayer, enCours: function (id) { return !!cadres[id]; }, incidents: function (id) { return CI.incidentsDe(s() ? s().evts : [], id); } };
})();
