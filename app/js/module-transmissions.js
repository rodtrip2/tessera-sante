// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Transmissions — contrat et logique (0.136.0, lot « transmissions ciblées » du report de la maquette ; décisions du
 * porteur des 19 au 22 décembre 2026).
 *
 * Une transmission ciblée porte sur un patient : une cible (choisie dans une liste, ou « Autre »), des données (D), des
 * actions (A) et des résultats (R). Elle n'est jamais modifiée : le résultat se complète, une erreur se corrige par un
 * rectificatif motivé, la cible se clôt ou se rouvre (toute la cible du patient), chaque fois par une saisie. Une
 * réévaluation peut être programmée ; une transmission peut être épinglée pour la relève.
 *
 * Lien avec le plan de soins : un élément du plan (prescription, prise, mesure) peut être la donnée d'une transmission ;
 * seul le lien est gardé ici, avec le libellé de l'élément. Un soin décidé dans une transmission est prescrit par le
 * formulaire du module Prescriptions, prérempli : ce module n'écrit jamais dans le journal d'un autre.
 *
 * Actions (0.141.0) : une ligne par action, choisie dans une liste codée (actions du service, soins et surveillances du
 * rôle propre lus dans le module Prescriptions) ou écrite ; `a` en garde le texte. Transmission de groupe : une
 * transmission par patient présent, reliée au même événement de l'agenda (`groupe`), jamais les noms des autres.
 *
 * Confidentialité, champ par champ : « donnée de tiers » (exclue de la communication du dossier au patient) et « réservée
 * au pôle » (masquée à l'écran hors du pôle de rédaction ; la clé reste celle du module). « Lu » est propre à chaque agent
 * et gardé dans ses préférences : personne d'autre ne voit qui a lu quoi.
 * Données de santé : fonction « transmissions » de l'onglet Validations, livrée désactivée.
 * Le tableau de transmissions de la Vue d'ensemble (transmissions.js) est un autre outil, inchangé.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'));
  else (root.SIC = root.SIC || {}).transmissionsCiblees = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre) {
  'use strict';

  var MODULE = 'transmissions', FONCTION = 'transmissions', LECTURE = 'TRANSMISSION_LECTURE';
  var TYPES = ['TRANSMISSION', 'TRANSMISSION_SUITE', 'TRANSMISSION_RECTIFICATIF', 'TRANSMISSION_CIBLE', 'TRANSMISSION_EPINGLE'];
  var MIN = 60000, HEURE = 60 * MIN, JOUR = 24 * HEURE, MOTIF_DH = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, MOTIF_H = /^([01]\d|2[0-3]):[0-5]\d$/;
  var MAX = 4000;
  // Proposition de départ (codes propres à Tessera, modifiables par l'établissement)
  var CIBLES = [['CIB-DOU', 'Douleur'], ['CIB-ANX', 'Anxiété'], ['CIB-AGI', 'Agitation'], ['CIB-SUI', 'Idées suicidaires'], ['CIB-SOM', 'Troubles du sommeil'], ['CIB-REF', 'Refus de traitement'], ['CIB-ALI', 'Refus alimentaire'],
    ['CIB-HYD', 'Déshydratation'], ['CIB-TRA', 'Constipation'], ['CIB-VOM', 'Nausées, vomissements'], ['CIB-GLY', 'Hypoglycémie'], ['CIB-CHU', 'Chute'], ['CIB-ESC', 'Risque d’escarre'], ['CIB-HYG', 'Hygiène'],
    ['CIB-ACT', 'Activité thérapeutique'], ['CIB-ENT', 'Relation avec l’entourage'], ['CIB-SOR', 'Sortie, permission']].map(function (x) { return { code: x[0], libelle: x[1] }; });
  var ACTIONS = [['ACT-ECO', 'Écoute, réassurance'], ['ACT-INF', 'Information du patient'], ['ACT-CAL', 'Temps calme proposé'], ['ACT-MED', 'Médecin prévenu'], ['ACT-CAD', 'Cadre prévenu'], ['ACT-FAM', 'Échange avec l’entourage'],
    ['ACT-SBE', 'Traitement « si besoin » donné selon la prescription'], ['ACT-NMD', 'Aide non médicamenteuse (relaxation, musique, marche)'], ['ACT-ANI', 'Animation de l’activité'], ['ACT-REU', 'Point fait en équipe']].map(function (x) { return { code: x[0], libelle: x[1] }; });
  var BON = { code: 'ACT-BON', libelle: 'Examen somatique demandé' };
  var PATIENT = 'Erreur de patient';
  var MOTIFS = [PATIENT, 'Erreur de saisie', 'Information incomplète', 'Information inexacte'];
  var EQUIPES = [{ code: 'matin', libelle: 'Équipe du matin' }, { code: 'apresmidi', libelle: 'Équipe d’après-midi' }, { code: 'nuit', libelle: 'Équipe de nuit' }];
  var DEFAUT = { debuts: { matin: '06:30', apresmidi: '13:30', nuit: '21:00' }, motifRectificatif: true, resultatGroupe: true, jours: 7 };
  var CHAMPS = [{ code: 'd', libelle: 'Données' }, { code: 'a', libelle: 'Actions' }, { code: 'r', libelle: 'Résultats' }];
  var TYPES_LIEN = ['rx', 'prise', 'mesure', 'evenement'];

  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function long(v) { return String(v == null ? '' : v).replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, MAX); }
  function deux(x) { return String(x).padStart(2, '0'); }
  function local(ms) { var d = new Date(ms); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()) + 'T' + deux(d.getHours()) + ':' + deux(d.getMinutes()); }
  function dateHeure(v) { return MOTIF_DH.test(String(v || '')) && !isNaN(new Date(v)) && local(new Date(v).getTime()) === v ? v : ''; }
  /** Une cible se reconnaît à son libellé, sans tenir compte des accents, des majuscules ni de la ponctuation. */
  function cleCible(v) { return String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 120); }

  // ------------------------------------------------------------ Réglages (`config.transmissions` : établissement « * », puis service)
  function lireCibles(l) {
    var vus = {};
    return (Array.isArray(l) ? l : []).map(function (x) { return { code: texte(objet(x).code, 40).toUpperCase(), libelle: texte(objet(x).libelle, 120) }; })
      .filter(function (x) { var k = cleCible(x.libelle); if (!k || vus[k]) return false; vus[k] = 1; return true; }).slice(0, 300);
  }
  /** { cibles, actions, debuts, motifRectificatif, resultatGroupe, jours } : réglage du service, sinon de l'établissement, sinon proposé. */
  function options(config, service) {
    var r = objet(config && config.transmissions), l = [objet(r[service]), objet(r['*'])], res = { debuts: {} };
    function premier(k, ok, defaut) { for (var i = 0; i < l.length; i++) if (ok(l[i][k])) return l[i][k]; return defaut; }
    res.cibles = lireCibles(premier('cibles', function (v) { return lireCibles(v).length > 0; }, CIBLES));
    res.actions = lireCibles(premier('actions', function (v) { return lireCibles(v).length > 0; }, ACTIONS));
    var d = premier('debuts', function (v) { v = objet(v); return EQUIPES.every(function (e) { return MOTIF_H.test(v[e.code] || ''); }) && v.matin < v.apresmidi && v.apresmidi < v.nuit; }, DEFAUT.debuts);
    EQUIPES.forEach(function (e) { res.debuts[e.code] = d[e.code]; });
    res.motifRectificatif = premier('motifRectificatif', function (v) { return typeof v === 'boolean'; }, DEFAUT.motifRectificatif);
    res.resultatGroupe = premier('resultatGroupe', function (v) { return typeof v === 'boolean'; }, DEFAUT.resultatGroupe);
    res.jours = premier('jours', function (v) { return v >= 1 && v <= 60 && v % 1 === 0; }, DEFAUT.jours);
    return res;
  }
  /** Contrat `reglages.cadre` : le cadre ne change que ses services, jamais l'établissement. */
  function controlerReglage(avant, apres, auteur) {
    avant = avant || {};
    if (!apres || typeof apres !== 'object' || Array.isArray(apres)) return false;
    return Object.keys(Object.assign({}, avant, apres)).every(function (k) { return JSON.stringify(avant[k]) === JSON.stringify(apres[k]) || (k !== '*' && ((auteur && auteur.services) || []).indexOf(k) >= 0); });
  }
  function fonctionActive(config) { var V = (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; return !V || !config || V.actif(config, FONCTION); }

  // ------------------------------------------------------------ Équipes
  /** Équipe présente à une heure : { code, libelle, jour (celui où elle a commencé), debut (heure locale) }. */
  function equipe(heure, o) {
    var h = heure.slice(11), d = o.debuts, code = h >= d.nuit || h < d.matin ? 'nuit' : h >= d.apresmidi ? 'apresmidi' : 'matin', jour = heure.slice(0, 10);
    if (h < d.matin) { var v = new Date(jour + 'T12:00'); v.setDate(v.getDate() - 1); jour = local(v.getTime()).slice(0, 10); }
    return { code: code, libelle: EQUIPES.filter(function (e) { return e.code === code; })[0].libelle, jour: jour, debut: jour + 'T' + d[code] };
  }
  /** Début de l'équipe précédente : ce qu'il faut lire en prenant son poste. */
  function depuisReleve(maintenant, o) { return equipe(local(new Date(equipe(local(maintenant), o).debut).getTime() - MIN), o).debut; }

  // ------------------------------------------------------------ Lecture d'une transmission
  function lireConf(v, champs) { var r = {}; champs.forEach(function (k) { var x = objet(objet(v)[k]); if (x.tiers === true || x.pole === true) r[k] = { tiers: x.tiers === true, pole: x.pole === true }; }); return r; }
  function lireLien(v) {
    v = objet(v);
    return TYPES_LIEN.indexOf(v.type) >= 0 && texte(v.id, 80) ? { type: v.type, id: texte(v.id, 80), rx: texte(v.rx, 80), libelle: texte(v.libelle, 300) } : null;
  }
  /** Actions en lignes : [{ code, libelle, precision }] ; sans code : texte libre. */
  function lireActions(l) {
    return (Array.isArray(l) ? l : []).map(function (x) { x = objet(x); return { code: texte(x.code, 40).toUpperCase(), libelle: texte(x.libelle, 200), precision: texte(x.precision, 300) }; }).filter(function (x) { return x.libelle; }).slice(0, 30);
  }
  function texteActions(l) { return l.map(function (x) { return x.libelle + (x.precision ? ' : ' + x.precision : ''); }).join('\n'); }
  function lire(d) {
    var actions = lireActions(d.actions);
    return { heure: dateHeure(d.heure), cible: texte(d.cible, 120), codeCible: texte(d.codeCible, 40).toUpperCase(), lien: lireLien(d.lien), d: long(d.d), a: actions.length ? long(texteActions(actions)) : long(d.a), actions: actions, groupe: texte(d.groupe, 40), r: long(d.r), reeval: dateHeure(d.reeval), epingle: d.epingle === true, conf: lireConf(d.conf, ['d', 'a', 'r']) };
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function cleDe(patientId, sejour, cible) { return [patientId, sejour, cleCible(cible)].join('|'); }
  function appliquer(st, e) {
    var d = e.data || {}, nom = texte(d.nom, 80), t;
    if (e.type === 'TRANSMISSION') {
      var x = lire(d);
      if (!d.id || !d.patientId || !d.sejour || !x.cible || st.transmissions[d.id]) return;
      st.transmissions[d.id] = Object.assign(x, { id: d.id, saisie: e.id, patientId: d.patientId, sejour: d.sejour, service: texte(d.service, 40), pole: texte(d.pole, 40), metier: texte(d.metier, 40), heure: x.heure || local(new Date(e.at).getTime()), le: e.at, par: e.by, nom: nom, suites: [], rectificatifs: [], ecartee: false });
      return;
    }
    if (e.type === 'TRANSMISSION_CIBLE') {
      if (!d.patientId || !d.sejour || !cleCible(d.cible) || ['close', 'ouverte'].indexOf(d.etat) < 0) return;
      st.cibles[cleDe(d.patientId, d.sejour, d.cible)] = { etat: d.etat, le: e.at, par: e.by, nom: nom };
      return;
    }
    t = st.transmissions[d.id];
    if (!t || t.patientId !== d.patientId || (d.saisie && d.saisie !== t.saisie)) return;
    if (e.type === 'TRANSMISSION_SUITE' && long(d.texte)) t.suites.push({ texte: long(d.texte), reevaluee: d.reevaluee === true, conf: lireConf({ r: d.conf }, ['r']).r || null, service: texte(d.service, 40), pole: texte(d.pole, 40), heure: dateHeure(d.heure) || local(new Date(e.at).getTime()), le: e.at, par: e.by, nom: nom });
    if (e.type === 'TRANSMISSION_RECTIFICATIF' && (long(d.texte) || texte(d.motif) === PATIENT)) { t.rectificatifs.push({ texte: long(d.texte), motif: texte(d.motif), service: texte(d.service, 40), pole: texte(d.pole, 40), le: e.at, par: e.by, nom: nom }); if (texte(d.motif) === PATIENT) t.ecartee = true; }
    if (e.type === 'TRANSMISSION_EPINGLE') t.epingle = d.epingle === true;
  }
  function reduire(evts) { return N.reduire(evts, { cle: MODULE, etat: function () { return { transmissions: {}, cibles: {} }; }, appliquer: appliquer }); }

  // ------------------------------------------------------------ Lectures
  /** Transmissions d'un patient (`ids` : sa fiche et celles fusionnées avec elle), les plus récentes d'abord. */
  function dePatient(st, ids, sejour) {
    ids = [].concat(ids);
    return Object.keys((st && st.transmissions) || {}).map(function (k) { return st.transmissions[k]; }).filter(function (t) { return ids.indexOf(t.patientId) >= 0 && (!sejour || t.sejour === sejour); })
      .sort(function (a, b) { return a.heure < b.heure ? 1 : a.heure > b.heure ? -1 : a.le < b.le ? 1 : -1; });
  }
  /** Clôture d'une cible, ou null. Une transmission saisie après la clôture rouvre la cible. */
  function cloture(st, t) {
    var c = st.cibles[cleDe(t.patientId, t.sejour, t.cible)], k = cleCible(t.cible);
    if (!c || c.etat !== 'close') return null;
    return Object.keys(st.transmissions).some(function (i) { var x = st.transmissions[i]; return x.patientId === t.patientId && x.sejour === t.sejour && !x.ecartee && x.le > c.le && cleCible(x.cible) === k; }) ? null : c;
  }
  /** Réévaluation encore à faire : programmée, pas encore déclarée faite par un résultat, cible ouverte. */
  function reevaluation(st, t, maintenant) {
    if (!t.reeval || t.suites.some(function (x) { return x.reevaluee; }) || t.ecartee || cloture(st, t)) return null;
    return { heure: t.reeval, retard: t.reeval < local(maintenant) };
  }
  /** Cibles d'un ensemble de transmissions : [{ cle, cible, l, close, epingle, reeval }], ouvertes et épinglées d'abord. */
  function cibles(st, l, maintenant) {
    var par = {}, ordre = [];
    l.forEach(function (t) {
      if (t.ecartee) return;
      var k = cleCible(t.cible), c = par[k];
      if (!c) { c = par[k] = { cle: k, cible: t.cible, l: [], close: cloture(st, t), epingle: false, reeval: null }; ordre.push(c); }
      c.l.push(t); if (t.epingle) c.epingle = true;
      var r = reevaluation(st, t, maintenant); if (r && (!c.reeval || r.heure < c.reeval.heure)) c.reeval = r;
    });
    return ordre.map(function (c, i) { return { c: c, i: i }; }).sort(function (a, b) { return !!a.c.close - !!b.c.close || b.c.epingle - a.c.epingle || a.i - b.i; }).map(function (x) { return x.c; });
  }
  /**
   * Champ masqué à l'agent ? « Réservée au pôle » : lisible seulement par les agents d'un service du pôle de rédaction
   * (à défaut de pôle réglé, du service de rédaction).
   */
  function masque(conf, origine, config, services) {
    if (!conf || !conf.pole) return false;
    var p = (M.poles(config) || []).filter(function (x) { return x.code === origine.pole; })[0], ok = p ? p.services : [origine.service];
    return !(services || []).some(function (s) { return s === origine.service || ok.indexOf(s) >= 0; });
  }
  /** Un rectificatif suit les restrictions de la transmission qu'il corrige : son texte peut reprendre n'importe quel champ. */
  function confRectificatif(t) { var l = Object.keys(t.conf).map(function (k) { return t.conf[k]; }).concat(t.suites.map(function (x) { return x.conf || {}; })); return { tiers: l.some(function (x) { return x.tiers; }), pole: l.some(function (x) { return x.pole; }) }; }
  /** Non lue par l'agent : ni la sienne, ni dans ses lectures, et plus récente que la durée réglée. Une suite ou un rectificatif d'un autre la rend à relire. */
  function version(t) { return t.id + ':' + (t.suites.length + t.rectificatifs.length); }
  function nonLue(t, lues, agent, maintenant, o) {
    var der = t.suites.concat(t.rectificatifs, [t]).sort(function (a, b) { return a.le < b.le ? 1 : -1; })[0];
    if (der.par === agent || new Date(der.le).getTime() < maintenant - o.jours * JOUR) return false;
    return (lues || []).indexOf(version(t)) < 0;
  }

  // ------------------------------------------------------------ Contrôles
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = ctx && ctx.compte, roles = (c && c.roles) || [], st = (ctx && ctx.etat) || { transmissions: {}, cibles: {} }, t = (ctx && ctx.maintenant) || Date.now(), now = local(t + MIN);
    if (!fonctionActive(cfg)) throw new Error('Transmissions : fonction désactivée par l’établissement (onglet « Validations »).');
    if (!D.peut(roles, type, cfg)) throw new Error('Votre rôle ne permet pas de saisir des transmissions.');
    if (!d.patientId || !d.sejour || !d.service) throw new Error('Patient ou séjour manquant.');
    if (type === 'TRANSMISSION') {
      var x = lire(d);
      if (!d.id || st.transmissions[d.id]) throw new Error('Transmission déjà enregistrée.');
      if (!x.cible || !cleCible(x.cible)) throw new Error('Choisissez la cible.');
      if (!x.d && !x.a && !x.r && !x.lien) throw new Error('Écrivez au moins une donnée, une action ou un résultat.');
      if (x.groupe && (!x.lien || x.lien.type !== 'evenement')) throw new Error('Une transmission de groupe est reliée à un événement de l’agenda.');
      if (x.groupe && options(cfg, d.service).resultatGroupe && !x.r) throw new Error('Écrivez le résultat observé pour chaque patient présent.');
      if (!x.heure) throw new Error('Indiquez la date et l’heure.');
      if (x.heure > now) throw new Error('L’heure de la transmission ne peut pas être à venir.');
      if (x.heure < local(t - 7 * JOUR)) throw new Error('La transmission remonte à plus de 7 jours : vérifiez la date.');
      if (d.reeval && !x.reeval) throw new Error('La date de la réévaluation n’est pas valide.');
      if (x.reeval && x.reeval <= local(t)) throw new Error('La réévaluation se programme pour plus tard.');
      return;
    }
    if (type === 'TRANSMISSION_CIBLE') {
      if (['close', 'ouverte'].indexOf(d.etat) < 0) throw new Error('Changement inconnu.');
      var l = dePatient(st, d.patientId, d.sejour).filter(function (y) { return !y.ecartee && cleCible(y.cible) === cleCible(d.cible); });
      if (!l.length) throw new Error('Cible introuvable.');
      if ((d.etat === 'close') === !!cloture(st, l[0])) throw new Error(d.etat === 'close' ? 'Cette cible est déjà close.' : 'Cette cible est déjà ouverte.');
      return;
    }
    var tr = st.transmissions[d.id];
    if (!tr || tr.saisie !== d.saisie || tr.patientId !== d.patientId) throw new Error('Transmission introuvable.');
    if (tr.ecartee) throw new Error('Cette transmission a été écartée (erreur de patient).');
    if (type === 'TRANSMISSION_SUITE') {
      if (!long(d.texte)) throw new Error('Écrivez le résultat observé.');
      if (!dateHeure(d.heure)) throw new Error('Indiquez la date et l’heure.');
      if (d.heure > now) throw new Error('L’heure du résultat ne peut pas être à venir.');
      if (d.heure < tr.heure) throw new Error('Le résultat est avant la transmission : vérifiez l’heure.');
    }
    if (type === 'TRANSMISSION_RECTIFICATIF') {
      if (options(cfg, d.service).motifRectificatif && !texte(d.motif)) throw new Error('Indiquez le motif du rectificatif.');
      if (texte(d.motif) !== PATIENT && !long(d.texte)) throw new Error('Écrivez ce qu’il fallait lire.');
    }
  }

  // ------------------------------------------------------------ Fournitures
  /** Repères que ce module affiche lui-même dans le plan de soins (pas de fourniture : Prescriptions n'a pas à le lire, ce qui créerait une dépendance circulaire) : { id, patientId, lien, cible, heure, close }, sans le contenu. */
  function liens(st, o) {
    return dePatient(st, (o && o.patients) || []).filter(function (t) { return t.lien && t.lien.type !== 'evenement' && !t.ecartee; }).map(function (t) { return { id: t.id, patientId: t.patientId, lien: t.lien, cible: t.cible, heure: t.heure, close: !!cloture(st, t) }; });
  }
  /** Transmissions reliées à un événement de l'agenda (`rx` du lien : la date), rangées par patient ; le contenu reste soumis à l'accès de chacun. */
  function deEvenement(st, id, occurrence) {
    return Object.keys((st && st.transmissions) || {}).map(function (k) { return st.transmissions[k]; }).filter(function (t) { return !t.ecartee && t.lien && t.lien.type === 'evenement' && t.lien.id === id && t.lien.rx === occurrence; })
      .sort(function (a, b) { return a.patientId < b.patientId ? -1 : a.patientId > b.patientId ? 1 : a.heure < b.heure ? -1 : 1; });
  }
  /** Ce qui a été saisi pendant un incident (module Secours) : `o` = { service, debut (heure locale), fin (date ISO ou '') }. */
  function aReprendre(st, o) {
    var de = new Date(o.debut).toISOString(), a = o.fin || '9999', finLocale = o.fin ? local(new Date(o.fin).getTime()) : '9999', r = [];
    function dans(x) { return (x.le >= de && x.le <= a) || (x.heure && x.heure >= o.debut && x.heure <= finLocale); }
    function reserve(t, k) { return t.conf[k] && (t.conf[k].tiers || t.conf[k].pole) ? ' [' + (t.conf[k].tiers ? 'donnée de tiers' : '') + (t.conf[k].tiers && t.conf[k].pole ? ', ' : '') + (t.conf[k].pole ? 'réservée au pôle' : '') + ']' : ''; }
    Object.keys((st && st.transmissions) || {}).forEach(function (k) {
      var t = st.transmissions[k];
      if (t.service !== o.service || (t.ecartee && !(o.fin && t.rectificatifs.some(function (x) { return x.motif === PATIENT && x.le > o.fin; })))) return;
      var complements = t.suites.concat(t.rectificatifs);
      if (!dans(t) && !complements.some(dans)) return;
      r.push({ id: 'tra:' + version(t), patientId: t.patientId, qui: 'soin', type: 'Transmission', groupe: false, libelle: t.cible + (t.ecartee ? ' (écartée depuis : erreur de patient)' : ''), heure: t.heure, le: t.le, par: t.par, nom: t.nom,
        detail: CHAMPS.filter(function (c) { return t[c.code]; }).map(function (c) { return c.code.toUpperCase() + reserve(t, c.code) + ' : ' + t[c.code]; }).concat(t.suites.map(function (x) { return 'R complété' + (x.conf ? reserve({ conf: { r: x.conf } }, 'r') : '') + ' : ' + x.texte; }), t.rectificatifs.map(function (x) { return 'Rectificatif' + reserve({ conf: { x: confRectificatif(t) } }, 'x') + ' : ' + x.texte; })).join(' · ') });
    });
    return r;
  }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'transmissions.consulter', libelle: 'Lire les transmissions des patients', types: [LECTURE] },
    { code: 'transmissions.ecrire', libelle: 'Écrire et compléter les transmissions, clore une cible', types: [LECTURE].concat(TYPES) }
  ];
  var ECRIT = [LECTURE].concat(TYPES);
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: [], rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: ECRIT, AS: ECRIT, CADRE: ECRIT, MEDECIN: [LECTURE], MEDECIN_CHEF_SERVICE: [LECTURE], MEDECIN_CHEF_POLE: [LECTURE] },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: MODULE, rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.transmissions : undefined; },
    appartenance: 'acces'
  });
  function ciblesSaisie(st, e) { var sv = e && e.data && e.data.service; return sv ? [sv] : []; }
  var contrat = {
    id: MODULE,
    libelle: 'Transmissions',
    version: '0.1.0',
    dessin: ['M4 5h16v11H9l-5 4z', 'M8 9h8', 'M8 12h5'], theme: 'soins',
    groupes: [{ groupe: 'patient', rang: 2, libelle: 'Transmissions', onglets: ['patient', 'journal'] }, { groupe: 'unite', rang: 3, libelle: 'Relève', onglets: ['service', 'releve'] }],
    icone: 'TC',
    acces: ACCES,
    droits: D,
    clesBrisDeGlace: true,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: ciblesSaisie, services: ciblesSaisie, reduire: reduire, controler: controler, sansAnnulation: TYPES },
    reglages: { defaut: {}, groupes: [], exclus: [], cadre: { transmissions: controlerReglage } },
    vues: { onglets: [{ code: 'patient', libelle: 'Transmissions' }, { code: 'service', libelle: 'Transmissions du service' }, { code: 'releve', libelle: 'Synthèse de relève' }] },
    avis: [{ code: FONCTION, libelle: 'Transmissions ciblées du patient (données, actions, résultats) et synthèse de relève', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], masquerModule: true,
      description: 'Données de santé rattachées au séjour : cible, données, actions et résultats écrits par les soignants, avec leur auteur et l’heure. Accès réglé par rôle, avec les limites communes (patients présents, bris de glace). Une information venant d’un tiers est marquée et exclue de l’export du droit d’accès ; une information réservée au pôle est masquée à l’écran hors du pôle de rédaction, sans chiffrement distinct. Les lectures de chaque agent restent dans ses préférences, visibles de lui seul. Le dossier patient informatisé reste la référence : risque de double saisie à examiner avec la direction des soins. Désactivé : module masqué, données conservées.',
      ou: 'Administration → Transmissions ; Rôles et accès' }],
    migrations: [],
    formulaires: [{ nom: 'transmissions.nouvelle', version: 1, libelle: 'Transmission ciblée', niveau: 'clinique',
      champs: [{ cle: 'patient', libelle: 'Patient' }, { cle: 'cible', libelle: 'Cible' }, { cle: 'type', libelle: 'Type de l’élément lié' }, { cle: 'element', libelle: 'Élément lié' }, { cle: 'rx', libelle: 'Prescription liée' }, { cle: 'libelle', libelle: 'Donnée liée' }] },
      { nom: 'transmissions.evenement', version: 1, libelle: 'Transmission de groupe depuis un événement', niveau: 'clinique',
      champs: [{ cle: 'patients', libelle: 'Patients inscrits (identifiants)' }, { cle: 'evenement', libelle: 'Événement' }, { cle: 'occurrence', libelle: 'Date de l’événement' }, { cle: 'libelle', libelle: 'Intitulé, sans nom de patient' }, { cle: 'heure', libelle: 'Heure de fin' }] }],
    fournitures: [
      { nom: 'transmissions.aReprendre', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Transmissions à reporter dans le DPI après un incident', champs: ['id', 'patientId', 'qui', 'type', 'groupe', 'libelle', 'detail', 'heure', 'le', 'par', 'nom'], lire: aReprendre }],
    besoins: [{ fourniture: 'prescriptions.deTransmission', version: 1, obligatoire: false }, { fourniture: 'prescriptions.soinsPropres', version: 1, obligatoire: false }, { fourniture: 'observations.deTransmission', version: 1, obligatoire: false }]
  };
  registre.declarer(contrat);
  return { contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, LECTURE: LECTURE, FONCTION: FONCTION, CIBLES: CIBLES, ACTIONS: ACTIONS, BON: BON, MOTIFS: MOTIFS, PATIENT: PATIENT, EQUIPES: EQUIPES, CHAMPS: CHAMPS, DEFAUT: DEFAUT, options: options, controlerReglage: controlerReglage, lireCibles: lireCibles, cleCible: cleCible, fonctionActive: fonctionActive,
    equipe: equipe, depuisReleve: depuisReleve, reduire: reduire, dePatient: dePatient, cloture: cloture, reevaluation: reevaluation, cibles: cibles, masque: masque, confRectificatif: confRectificatif, version: version, nonLue: nonLue, liens: liens, deEvenement: deEvenement, lireActions: lireActions, texteActions: texteActions, aReprendre: aReprendre, controler: controler, local: local, texte: texte };
});
