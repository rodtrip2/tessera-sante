// SPDX-License-Identifier: EUPL-1.2
/*
 * Secours du DPI — travail à plusieurs postes sans réseau (0.144.0, décisions du porteur des 20 au 24 décembre 2026).
 * Logique seule : postes du service, répartition des patients, règle « un patient, un poste », fraîcheur des nouvelles.
 *
 * Un patient est suivi par un poste. Sans réseau, ses traitements ne se valident que sur ce poste : deux postes qui ne se
 * voient pas ne peuvent pas donner la même prise. Le poste qui suit un patient peut le passer à un autre : il s'arrête
 * tout de suite ici, et l'autre commence quand il reçoit la nouvelle, jamais l'inverse. Reprendre un patient à un poste
 * qui ne répond plus demande de vérifier ce qui y a été donné.
 * La chambre ne sert qu'à proposer le poste : un patient qui change de chambre garde le sien.
 * Poste retiré (0.158.0) : ce qu'il a saisi sans réseau après son retrait est mis à l'écart, donc absent des dossiers, jusqu'à
 * ce qu'un agent autorisé le relise et l'accepte ou l'écarte. Chaque saisie faite sur une copie locale porte le poste
 * (`poste`, session.js) ; le fichier reste au journal dans tous les cas.
 * Désactivé par défaut (`config.secours.postes`). Fichiers échangés entre les postes : store.js (`echangerAvec`).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).postesService = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TYPES = ['SECOURS_POSTE', 'SECOURS_REPARTITION', 'SECOURS_ATTRIBUTION', 'SECOURS_RELECTURE'];
  // Traces techniques et prises d'acte : jamais mises à l'écart
  var JAMAIS_A_PART = { COMPTE: 1, INTEGRITE: 1 };
  var MOTIFS_ECART = ['Déjà saisi sur un autre poste', 'Erreur de saisie', 'Origine douteuse'];
  var REGLES = { traitements: 'Les traitements', tout: 'Les traitements, les soins, les surveillances et les examens', aucune: 'Rien (déconseillé : risque de donner deux fois)' };
  var MOTIFS = ['Poste en panne ou inaccessible', 'Erreur de répartition', 'Réorganisation du service'];
  var MOTIF_ID = /^[\w-]{4,60}$/;

  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function propre(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined; }

  /** Réglages d'un service : les siens, sinon ceux de l'établissement (« * »), sinon ceux de Tessera. */
  function options(config, service) {
    var v = objet(objet(config && config.secours).postes), o = Object.assign({}, objet(v['*']), objet(propre(v, service || '*'))), n = Math.round(+o.alerte);
    return { actif: o.actif === true, regle: propre(REGLES, o.regle) ? o.regle : 'traitements', alerte: n >= 5 && n <= 240 ? n : 30, motif: o.motif !== false, verification: o.verification !== false, nouveau: o.nouveau !== false, ecart: o.ecart !== false, motifEcart: o.motifEcart !== false };
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function etatInitial() { return { postes: {}, repartition: {}, attributions: {}, retraits: {}, relectures: {} }; }
  function appliquer(st, e) {
    var d = e.data || {}, nom = texte(d.nom, 80), quoi = { le: e.at, par: e.by, nom: nom }, l;
    if (!d.service) return;
    if (e.type === 'SECOURS_POSTE') {
      if (!MOTIF_ID.test(d.poste || '') || ['ajoute', 'retire'].indexOf(d.etat) < 0) return;
      if (d.etat === 'ajoute' && e.poste === d.poste && retireLe(st, d.poste)) return;   // un poste retiré ne se remet pas lui-même en service
      suivreRetrait(st, d, e.at);
      l = st.postes[d.service] = st.postes[d.service] || {};
      l[d.poste] = Object.assign({ id: d.poste, libelle: texte(d.libelle, 40) || (l[d.poste] || {}).libelle || d.poste, retire: d.etat === 'retire', motif: texte(d.motif) }, quoi);
    } else if (e.type === 'SECOURS_REPARTITION') {
      var c = {};
      Object.keys(objet(d.chambres)).slice(0, 300).forEach(function (k) { if (MOTIF_ID.test(d.chambres[k])) c[k] = d.chambres[k]; });
      st.repartition[d.service] = Object.assign({ chambres: c }, quoi);
    } else if (e.type === 'SECOURS_RELECTURE') {
      if (['accepter', 'ecarter'].indexOf(d.decision) < 0) return;
      (Array.isArray(d.saisies) ? d.saisies : []).slice(0, 2000).forEach(function (id) { if (typeof id === 'string' && id) st.relectures[id] = Object.assign({ decision: d.decision, motif: texte(d.motif) }, quoi); });
    } else if (e.type === 'SECOURS_ATTRIBUTION') {
      if (!MOTIF_ID.test(d.poste || '')) return;
      (Array.isArray(d.patients) ? d.patients : []).slice(0, 300).forEach(function (x) {
        if (!x || typeof x.id !== 'string' || !x.id) return;
        var a = propre(st.attributions, x.id), conflit = null;
        // Écrite sans connaître la précédente (postes séparés) : le patient a pu être suivi sur deux postes à la fois
        if (a && a.poste !== (x.avant || '') && a.poste !== d.poste) conflit = { poste: a.poste, le: a.le, nom: a.nom };
        else if (a && a.conflit && !(a.poste === d.poste && x.avant === d.poste)) conflit = a.conflit;
        st.attributions[x.id] = Object.assign({ poste: d.poste, service: d.service, motif: texte(d.motif), conflit: conflit }, quoi);
      });
    }
  }

  // ------------------------------------------------------------ Poste retiré : saisies mises à l'écart (0.158.0)
  /**
   * Un poste peut servir à plusieurs services : il est retiré quand plus aucun ne le déclare. `retraits[poste]` :
   * { services: { service: vrai }, periodes: [{ du, au (null : toujours retiré), service (dernier à l'avoir retiré) }] }.
   */
  function suivreRetrait(st, d, at) {
    var r = st.retraits[d.poste] = st.retraits[d.poste] || { services: {}, periodes: [] }, p = r.periodes[r.periodes.length - 1];
    if (d.etat === 'ajoute') { r.services[d.service] = true; if (p && !p.au) p.au = at; return; }
    if (!r.services[d.service]) return;
    delete r.services[d.service];
    if (!Object.keys(r.services).length) r.periodes.push({ du: at, au: null, service: d.service });
  }
  /** Date du retrait d'un poste qui n'est plus déclaré nulle part ; '' sinon. */
  function retireLe(st, id) { var r = propre(objet(st && st.retraits), id), p = r && r.periodes[r.periodes.length - 1]; return p && !p.au ? p.du : ''; }
  /**
   * Saisies faites sur un poste pendant qu'il était retiré : [{ e, poste, service, decision (null : à relire) }]. `evts` :
   * saisies lues, avec leur `poste`. Seulement si le service qui a retiré le poste a activé la mise à l'écart.
   */
  function saisiesRetirees(st, config, evts) {
    var suivis = {}, n = 0, res = [], retraits = objet(st && st.retraits);
    Object.keys(retraits).forEach(function (id) {
      var l = retraits[id].periodes.filter(function (p) { var o = options(config, p.service); return o.actif && o.ecart; });
      if (l.length) { suivis[id] = l; n++; }
    });
    if (!n) return res;
    evts.forEach(function (e) {
      var l = e.poste && !JAMAIS_A_PART[e.type] && propre(suivis, e.poste);
      if (!l) return;
      for (var i = 0; i < l.length; i++) if (e.at >= l[i].du && (!l[i].au || e.at < l[i].au)) { res.push({ e: e, poste: e.poste, service: l[i].service, decision: propre(st.relectures, e.id) || null }); return; }
    });
    return res;
  }
  /** Une administration de ce patient attend-elle d'être relue ? Donner sans le savoir ferait donner deux fois. */
  function priseARelire(retirees, idsPatient) {
    return retirees.filter(function (x) { return !x.decision && /^ADMINISTRATION/.test(x.e.type) && idsPatient.indexOf((x.e.data || {}).patientId) >= 0; })[0] || null;
  }

  // ------------------------------------------------------------ Lecture
  /** Postes d'un service, retirés compris si `tous`, par nom. */
  function postes(st, service, tous) {
    var l = objet(st && st.postes && propre(st.postes, service));
    return Object.keys(l).map(function (k) { return l[k]; }).filter(function (p) { return tous || !p.retire; }).sort(function (a, b) { return a.libelle.localeCompare(b.libelle, 'fr', { numeric: true }); });
  }
  function poste(st, service, id) { return postes(st, service, true).filter(function (p) { return p.id === id; })[0] || null; }
  function libelle(st, service, id) { var p = poste(st, service, id); return p ? p.libelle : 'un poste inconnu'; }
  /** Attribution d'un patient : { poste, … }, `valable` faux si le poste est retiré ou d'un autre service. */
  function attribution(st, service, patientId) {
    var a = propre(objet(st && st.attributions), patientId), p = a && a.service === service && poste(st, service, a.poste);
    return a ? Object.assign({ valable: !!p && !p.retire }, a) : null;
  }
  /** Poste proposé pour un patient à attribuer, selon sa chambre ; '' sans proposition. */
  function propose(st, service, chambre) {
    var r = objet(st && st.repartition && propre(st.repartition, service)), id = propre(objet(r.chambres), String(chambre || '')) || '', p = id && poste(st, service, id);
    return p && !p.retire ? id : '';
  }

  /**
   * La règle « un patient, un poste » s'applique-t-elle ? `ctx` : { service, poste (celui-ci), local (travail sur la copie
   * locale), incident (en cours, ou null) }. Il faut un autre poste, et que les postes soient séparés : ce poste travaille
   * sans réseau, ou des patients ont été répartis pendant l'incident (d'autres postes travaillent donc sans réseau).
   * Un poste retiré depuis moins de 7 jours compte encore : il a pu ne pas le savoir et continuer.
   */
  function applicable(st, config, ctx) {
    var o = options(config, ctx.service);
    if (!st || !o.actif || o.regle === 'aucune') return false;
    var recent = new Date((ctx.maintenant || Date.now()) - 7 * 86400000).toISOString();
    if (!postes(st, ctx.service, true).some(function (p) { return p.id !== ctx.poste && (!p.retire || p.le >= recent); })) return false;
    if (ctx.local) return true;
    return !!ctx.incident && Object.keys(st.attributions).some(function (k) { var a = st.attributions[k]; return a.service === ctx.service && a.le >= ctx.incident.le; });
  }
  /**
   * Ce poste peut-il valider cette ligne du plan pour ce patient ? null si oui ; sinon { code, texte } :
   * 'declarer' (poste non déclaré), 'attribuer' (patient sans poste), 'autre' (suivi par un autre poste).
   */
  function blocage(st, config, ctx, patientId, categorie) {
    if (!applicable(st, config, ctx)) return null;
    if (options(config, ctx.service).regle === 'traitements' && categorie !== 'traitement') return null;
    var moi = ctx.poste && poste(st, ctx.service, ctx.poste), a = attribution(st, ctx.service, patientId);
    if (!moi || moi.retire) return { code: 'declarer', texte: 'Ce poste n’est pas déclaré parmi les postes du service : déclarez-le avant d’y valider des traitements.' };
    if (!a || !a.valable) return { code: 'attribuer', texte: 'Aucun poste ne suit ce patient : attribuez-le à un poste avant de valider ses traitements.' };
    if (a.poste !== ctx.poste) return { code: 'autre', texte: 'Les traitements de ce patient se valident sur ' + libelle(st, ctx.service, a.poste) + ', pour ne pas les donner deux fois.' };
    return null;
  }
  /** Reprendre un patient à un poste qui n'a pas dit l'avoir passé : à vérifier d'abord. */
  function forcee(a, depuis, vers) { return !!a && a.poste !== depuis && a.poste !== vers; }

  /** Nouvelles d'un poste : { retard (sans nouvelles depuis trop longtemps), minutes } ; `le` : dernier échange connu. */
  function fraicheur(le, maintenant, alerte) {
    var t = Date.parse(le || ''), m = isNaN(t) ? null : Math.max(0, Math.floor((maintenant - t) / 60000));
    return { minutes: m, retard: m === null || m >= alerte };
  }
  /** Réunit les nouvelles des postes ({ id: { libelle, le } }) : la plus récente de chacun, jamais une date à venir. */
  function reunirNouvelles(a, b, maintenant) {
    var r = {};
    [a, b].forEach(function (o) {
      Object.keys(objet(o)).forEach(function (id) {
        var x = objet(o[id]), t = Date.parse(x.le);
        if (!MOTIF_ID.test(id) || isNaN(t) || t > maintenant + 5 * 60000) return;
        if (!r[id] || Date.parse(r[id].le) < t) r[id] = { libelle: texte(x.libelle, 40), le: new Date(t).toISOString() };
      });
    });
    return r;
  }

  // ------------------------------------------------------------ Contrôles
  /** `ctx` : { etat, config, peut(type) } ; service et affectation déjà contrôlés par le module Secours. */
  function controler(type, d, ctx) {
    var st = ctx.etat, o = options(ctx.config, d.service);
    if (!o.actif) throw new Error('Travail à plusieurs postes : désactivé dans ce service (Administration → Secours du DPI).');
    if (!ctx.peut(type)) throw new Error('Votre rôle ne permet pas cette action.');
    function valide(id) { var p = MOTIF_ID.test(id || '') && poste(st, d.service, id); if (!p || p.retire) throw new Error('Poste inconnu ou retiré : choisissez un poste déclaré dans le service.'); }
    if (type === 'SECOURS_POSTE') {
      if (!MOTIF_ID.test(d.poste || '')) throw new Error('Ce poste n’a pas d’identifiant : créez d’abord sa copie locale des données.');
      if (d.etat === 'retire') { valide(d.poste); return; }
      if (d.etat !== 'ajoute') throw new Error('Choix inconnu.');
      if (ctx.posteLocal && ctx.posteLocal === d.poste && retireLe(st, d.poste)) throw new Error('Ce poste a été retiré : il se remet en service depuis un autre poste, ou ici une fois Tessera relié au dossier habituel.');
      var nom = texte(d.libelle, 40);
      if (!nom) throw new Error('Donnez un nom au poste.');
      if (postes(st, d.service).some(function (p) { return p.id !== d.poste && p.libelle.toLowerCase() === nom.toLowerCase(); })) throw new Error('Un autre poste du service porte déjà ce nom.');
      return;
    }
    if (type === 'SECOURS_RELECTURE') {
      if (!Array.isArray(d.saisies) || !d.saisies.length || d.saisies.length > 2000) throw new Error('Aucune saisie à relire.');
      if (['accepter', 'ecarter'].indexOf(d.decision) < 0) throw new Error('Choix inconnu.');
      if (ctx.posteLocal && retireLe(st, ctx.posteLocal)) throw new Error('Ce poste a été retiré : la relecture se fait depuis un autre poste.');
      if (d.decision === 'ecarter' && o.motifEcart && !texte(d.motif)) throw new Error('Indiquez pourquoi ces saisies sont écartées.');
      return;
    }
    if (type === 'SECOURS_REPARTITION') {
      var ch = objet(d.chambres), l = Object.keys(ch);
      if (l.length > 300) throw new Error('Trop de chambres.');
      l.forEach(function (k) { valide(ch[k]); });
      return;
    }
    valide(d.poste);
    if (!Array.isArray(d.patients) || !d.patients.length || d.patients.length > 300) throw new Error('Choisissez au moins un patient.');
    d.patients.forEach(function (x) {
      var a = x && x.id && attribution(st, d.service, x.id);
      if (!x || !x.id) throw new Error('Patient introuvable.');
      if ((a ? a.poste : '') !== (x.avant || '')) throw new Error('L’attribution vient de changer : relisez la liste.');
      if (!forcee(a, d.depuis, d.poste)) return;
      if (o.motif && !texte(d.motif)) throw new Error('Indiquez pourquoi vous reprenez un patient suivi par un autre poste.');
      if (o.verification && d.verifie !== true) throw new Error('Vérifiez d’abord ce qui a été donné sur l’autre poste, puis cochez la case.');
    });
  }

  return { TYPES: TYPES, REGLES: REGLES, MOTIFS: MOTIFS, MOTIFS_ECART: MOTIFS_ECART, retireLe: retireLe, saisiesRetirees: saisiesRetirees, priseARelire: priseARelire, options: options, etatInitial: etatInitial, appliquer: appliquer, postes: postes, poste: poste, libelle: libelle, attribution: attribution, propose: propose,
    applicable: applicable, blocage: blocage, forcee: forcee, fraicheur: fraicheur, reunirNouvelles: reunirNouvelles, controler: controler };
});
