// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Information médicale — contrat et logique (0.160.0, demande du porteur du 25 décembre 2026 ; cadrage du 20 décembre).
 *
 * Prépare le recueil d'informations médicalisé en psychiatrie (RIM-P) pour le département d'information médicale : Tessera
 * n'envoie rien : il produit des tableaux et, si le FINESS est réglé, les fichiers au format officiel. Champ : psychiatrie à temps complet (ce fichier) et actes
 * ambulatoires (`recueil-actes.js`, 0.161.0), hôpital de jour et de nuit (`recueil-venues.js`, 0.162.0).
 * Sources : guide méthodologique de production du RIM-P 2026 (Agence technique de l'information sur l'hospitalisation,
 * ATIH), notice « Nouveautés PMSI 2027 » (formats de psychiatrie inchangés), instruction de 2022 sur le recueil des mesures
 * d'isolement et de contention (types A à E, motifs).
 *
 * - Séquence : partie du séjour sans changement d'unité médicale, de forme d'activité ni de mode légal, dans un même mois.
 *   Calculée, jamais saisie. Les séquences se suivent : le dernier jour de l'une est le premier de la suivante (la coupure de
 *   fin de mois se fait le dernier jour du mois).
 * - Saisies : dépendance (`RECUEIL_AVQ`), diagnostics et mode légal corrigé (`RECUEIL_SEQUENCE`), entrée et sortie codées
 *   (`RECUEIL_SEJOUR`), détail d'une mesure d'isolement ou de contention (`RECUEIL_MESURE`), relecture (`RECUEIL_RELECTURE`),
 *   trace d'un fichier préparé (`RECUEIL_FICHIER`). La dernière saisie l'emporte ; les précédentes restent au journal, où une
 *   erreur de patient s'annule.
 * - Une saisie de séquence est datée du début de la séquence : si une correction déplace les bornes, elle reste rattachée à
 *   la séquence qui contient cette date.
 * Fonction « information-medicale » de l'onglet Validations, livrée désactivée. Le dossier patient reste la référence.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'), require('./mouvements.js'), require('./module-clinique.js'), require('./module-transmissions.js'), require('./module-patients.js'), require('./recueil-actes.js'), require('./recueil-venues.js'));
  else (root.SIC = root.SIC || {}).recueil = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules, root.SIC.mouvements, root.SIC.clinique, root.SIC.transmissionsCiblees, root.SIC.patients, root.SIC.recueilActes, root.SIC.recueilVenues);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre, MV, K, T, PT, Actes, Venues) {
  'use strict';

  var MODULE = 'recueil', FONCTION = 'information-medicale', LECTURE = 'RECUEIL_LECTURE';
  var TYPES_CODAGE = ['RECUEIL_SEQUENCE', 'RECUEIL_SEJOUR', 'RECUEIL_MESURE', 'RECUEIL_RELECTURE', 'RECUEIL_SUIVI'], TYPES_ACTES = ['RECUEIL_ACTE', 'RECUEIL_ACTE_RETRAIT'], TYPES_VENUES = ['RECUEIL_PRISE', 'RECUEIL_PRISE_RETRAIT', 'RECUEIL_VENUE', 'RECUEIL_VENUE_RETRAIT'], TYPES = ['RECUEIL_AVQ'].concat(TYPES_CODAGE, TYPES_ACTES, TYPES_VENUES, ['RECUEIL_FICHIER']);
  var HEURE = 36e5, JOUR = 24 * HEURE, texte = T.texte, local = T.local, AVQ = K.AVQ;

  // ------------------------------------------------------------ Codes du recueil (guide méthodologique)
  var FORMES = [['01', 'Hospitalisation à temps plein'], ['01P', 'Hospitalisation à temps plein, psychiatrie périnatale'], ['01S', 'Unité hospitalière spécialement aménagée'], ['01D', 'Unité pour malades difficiles'],
    ['04', 'Accueil familial thérapeutique'], ['05', 'Appartement thérapeutique'], ['06', 'Centre de soins post-aigus'], ['07', 'Centre d’accueil et de crise']].map(paire);
  var LEGAUX = [['1', 'Soins libres'], ['3', 'Décision du représentant de l’État'], ['4', 'Personne jugée pénalement irresponsable'], ['5', 'Ordonnance provisoire de placement'], ['6', 'Personne détenue'], ['7', 'Demande d’un tiers, en urgence ou non'], ['8', 'Péril imminent']].map(paire);
  var LEGAL_DEFAUT = { SL: '1', 'SL mineur': '1', SDT: '7', SDTU: '7', SPI: '8', SDRE: '3' };
  var CHAMPS_HOPITAL = [['1', 'Médecine, chirurgie, obstétrique'], ['2', 'Soins médicaux et de réadaptation'], ['3', 'Soins de longue durée'], ['4', 'Psychiatrie'], ['6', 'Hospitalisation à domicile']];
  var ENTREES = [{ code: '8', libelle: 'Domicile', suites: [['', 'Domicile, sans passage par les urgences'], ['5', 'Passage par les urgences'], ['7', 'Structure médico-sociale']], facultatif: true },
    { code: '6', libelle: 'Mutation (autre unité du même établissement)', suites: CHAMPS_HOPITAL }, { code: '7', libelle: 'Transfert (autre établissement)', suites: CHAMPS_HOPITAL }, { code: '0', libelle: 'Transfert provisoire', suites: CHAMPS_HOPITAL }];
  var SORTIES = [{ code: '8', libelle: 'Domicile', suites: [['', 'Domicile'], ['7', 'Structure médico-sociale']], facultatif: true },
    { code: '6', libelle: 'Mutation (autre unité du même établissement)', suites: CHAMPS_HOPITAL }, { code: '7', libelle: 'Transfert (autre établissement)', suites: CHAMPS_HOPITAL }, { code: '0', libelle: 'Transfert provisoire', suites: CHAMPS_HOPITAL },
    { code: '4', libelle: 'Sortie sans autorisation, dont contre avis médical', suites: [], facultatif: true }, { code: '9', libelle: 'Décès', suites: [], facultatif: true }];
  // Modes de sortie proposés par Tessera (mouvements.js). « Sans autorisation » comprend les fugues et les sorties contre avis médical (guide, § 2.1.1)
  var SORTIES_DEFAUT = { 'Domicile': '8', 'Transfert vers un autre établissement': '7', 'Mutation vers un service sans Tessera': '6', 'Structure médico-sociale': '8/7', 'Sortie contre avis médical': '4', 'Décès': '9' };
  // Isolement et contention : types et motifs du fichier complémentaire
  var TYPES_MESURE = [{ code: 'A', libelle: 'Isolement en espace dédié', nature: 'Isolement' }, { code: 'B', libelle: 'Isolement en espace non dédié (chambre comprise)', nature: 'Isolement' },
    { code: 'C', libelle: 'Contention mécanique non ambulatoire (au lit, au fauteuil…)', nature: 'Contention' }, { code: 'E', libelle: 'Contention mécanique ambulatoire (vêtement…)', nature: 'Contention' }, { code: 'D', libelle: 'Autre contention mécanique', nature: 'Contention' }];
  var OUI_NON = [['0', 'Non'], ['1', 'Oui']];
  var MOTIFS_MESURE = [
    { code: 'violence', libelle: 'Violence envers autrui', valeurs: [['0', 'Non'], ['1', 'Menace ou imminence'], ['2', 'Passage à l’acte'], ['8', 'Autre']] },
    { code: 'suicide', libelle: 'Suicide ou tentative de suicide', valeurs: [['0', 'Non'], ['1', 'Menaces persistantes et répétées'], ['2', 'Passage à l’acte depuis l’admission'], ['8', 'Autre']] },
    { code: 'autoagressivite', libelle: 'Auto-agressivité hors suicide', valeurs: [['0', 'Non'], ['1', 'Automutilation'], ['8', 'Autre']] },
    { code: 'agitation', libelle: 'Agitation non dirigée', valeurs: OUI_NON }, { code: 'autreMotif', libelle: 'Autre motif', valeurs: OUI_NON }];
  var CONTEXTE_MESURE = [['schizophrenie', 'Schizophrénie'], ['maniaque', 'Épisode maniaque'], ['bipolaire', 'Trouble bipolaire'], ['depressif', 'Épisode dépressif'], ['neurodeveloppemental', 'Trouble neurodéveloppemental'], ['neurodegeneratif', 'Trouble neurodégénératif'], ['deficitaire', 'Trouble déficitaire'], ['autrePathologie', 'Autre pathologie chronique']]
    .map(function (x) { return { code: x[0], libelle: x[1], valeurs: OUI_NON }; }).concat([
      { code: 'personnalite', libelle: 'Trouble de la personnalité', valeurs: [['0', 'Non'], ['1', 'Dyssociale (F60.2)'], ['2', 'Émotionnellement labile (F60.30, F60.31)'], ['8', 'Autre type']] },
      { code: 'intoxAigue', libelle: 'Intoxication aiguë', valeurs: OUI_NON }, { code: 'intoxChronique', libelle: 'Intoxication chronique', valeurs: OUI_NON },
      { code: 'connu', libelle: 'Patient connu', valeurs: [['0', 'Non'], ['1', 'De l’équipe qui réalise la mesure'], ['2', 'D’une autre équipe, qui a transmis des éléments']] }]);
  var DETAIL_MESURE = MOTIFS_MESURE.concat(CONTEXTE_MESURE);
  var RE_FINESS = /^[0-9][0-9AB][0-9]{7}$/, RE_SECTEUR = /^[0-9][0-9AB][GIPZD][0-9]{2}$/, RE_POSTAL = /^[0-9][0-9AB][0-9]{3}$/, RE_UM = /^[0-9A-Z]{1,4}$/i;
  var DEFAUT = { champ: 'psy', forme: '01', um: '', delaiAvq: 30, rappel: 5, detailMesures: true, relectureExigee: false, mesuresSeules: false };

  function paire(x) { return { code: x[0], libelle: x[1] }; }
  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function trouver(l, code) { return l.filter(function (x) { return x.code === code; })[0] || null; }
  function date(v) { v = String(v || ''); return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + 'T12:00')) && local(new Date(v + 'T12:00').getTime()).slice(0, 10) === v ? v : ''; }
  function plus(j, n) { var d = new Date(j + 'T12:00'); d.setDate(d.getDate() + n); return local(d.getTime()).slice(0, 10); }
  function ecart(a, b) { return Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / JOUR); }
  function jourDe(t) { return local(new Date(t).getTime()).slice(0, 10); }
  function fonctionActive(config) { var V = (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; return !V || !config || V.actif(config, FONCTION); }

  // ------------------------------------------------------------ Réglages (`config.recueil` : établissement « * », puis service)
  /** Couple « mode/précision » (« 8/7 ») lu dans une liste de codes : { mode, precision } ou null. */
  function couple(v, liste) {
    var p = String(v || '').split('/'), m = trouver(liste, p[0]), s = p[1] || '';
    return m && (!s || m.suites.some(function (x) { return x[0] === s; })) ? { mode: p[0], precision: s } : null;
  }
  function options(config, service) {
    var r = objet(config && config.recueil), et = objet(r['*']), l = [objet(r[service]), et], res = {};
    function premier(k, ok, defaut) { for (var i = 0; i < l.length; i++) if (ok(l[i][k])) return l[i][k]; return defaut; }
    // Un service que l'établissement a dit « hors psychiatrie » n'est pas concerné, sauf réglage contraire
    res.champ = premier('champ', function (v) { return v === 'psy' || v === 'aucun'; }, service && !PT.optionsFiche(config, service).psychiatrie ? 'aucun' : DEFAUT.champ);
    res.forme = premier('forme', function (v) { return !!trouver(FORMES, v); }, DEFAUT.forme);
    function propre(x, k, re) { var v = texte(objet(x)[k], 20).toUpperCase(); return re.test(v) ? v : ''; }
    // Propres au service, jamais repris de l'établissement
    res.um = propre(r[service], 'um', RE_UM); res.secteur = propre(r[service], 'secteur', RE_SECTEUR);
    // Format officiel : seulement si l'établissement a donné son numéro FINESS d'inscription
    res.finess = propre(et, 'finess', RE_FINESS); res.finessGeo = propre(r[service], 'finessGeo', RE_FINESS) || propre(et, 'finessGeo', RE_FINESS) || res.finess;
    res.delaiAvq = premier('delaiAvq', function (v) { return Number.isInteger(v) && v >= 0 && v <= 365; }, DEFAUT.delaiAvq);
    res.rappel = premier('rappel', function (v) { return Number.isInteger(v) && v >= 0 && v <= 31; }, DEFAUT.rappel);
    ['detailMesures', 'relectureExigee', 'mesuresSeules'].forEach(function (k) { res[k] = premier(k, function (v) { return typeof v === 'boolean'; }, DEFAUT[k]); });
    // Actes ambulatoires (0.161.0) : activés service par service ; une unité médicale n'a qu'une forme d'activité, d'où un numéro à part
    res.ambulatoire = objet(r[service]).ambulatoire === true; res.umAmbu = propre(r[service], 'umAmbu', RE_UM);
    res.formeAmbu = trouver(Actes.FORMES, objet(r[service]).formeAmbu) ? r[service].formeAmbu : '30';
    // Temps partiel (0.162.0) : même principe
    res.partiel = objet(r[service]).partiel === true; res.umPartiel = propre(r[service], 'umPartiel', RE_UM);
    res.formePartiel = trouver(Venues.FORMES, objet(r[service]).formePartiel) ? r[service].formePartiel : '20';
    // Isolement et contention seulement (0.163.0) : le reste du recueil est laissé de côté, ses réglages sont gardés
    if (res.mesuresSeules) { res.ambulatoire = false; res.partiel = false; }
    // Correspondances : communes à l'établissement
    res.legaux = Object.assign({}, LEGAL_DEFAUT); Object.keys(objet(et.legaux)).forEach(function (k) { var v = et.legaux[k]; if (v === '' || trouver(LEGAUX, v)) res.legaux[k] = v; });
    res.sorties = Object.assign({}, SORTIES_DEFAUT); Object.keys(objet(et.sorties)).forEach(function (k) { var v = et.sorties[k]; if (v === '' || couple(v, SORTIES)) res.sorties[k] = v; });
    return res;
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function lireCode(x) { x = objet(x); var c = texte(x.code, 12).toUpperCase(); return c ? { code: c, libelle: texte(x.libelle, 300) } : null; }
  function lireCodes(l) { var vus = {}; return (Array.isArray(l) ? l : []).map(lireCode).filter(function (x) { if (!x || vus[x.code]) return false; vus[x.code] = 1; return true; }).slice(0, 99); }
  function lireAvq(a) { var r = {}; AVQ.forEach(function (v) { var n = objet(a)[v.code]; if ([1, 2, 3, 4].indexOf(n) >= 0) r[v.code] = n; }); return r; }
  function lireDetail(d) { var r = {}; DETAIL_MESURE.forEach(function (c) { var v = objet(d)[c.code]; if (c.valeurs.some(function (x) { return x[0] === v; })) r[c.code] = v; }); return r; }
  function appliquer(st, e) {
    var d = e.data || {}, qui = { le: e.at, par: e.by, nom: texte(d.nom, 80) }, x;
    if (e.type === 'RECUEIL_FICHIER') {
      x = { service: texte(d.service, 40), du: texte(d.du, 7), au: texte(d.au, 7), nombre: Math.max(0, Math.round(+d.nombre) || 0), incompletes: Math.max(0, Math.round(+d.incompletes) || 0), genre: ['actes', 'venues'].indexOf(d.genre) >= 0 ? d.genre : 'sequences' };
      st.fichiers.push(Object.assign(x, qui));
      (Array.isArray(d.sequences) ? d.sequences : []).forEach(function (s) { if (Array.isArray(s) && s[0] && date(s[1])) st.transmises[s[0] + '|' + s[1]] = { empreinte: texte(s[2], 40), le: e.at }; });
      return;
    }
    if (/^RECUEIL_(ACTE|SUIVI)/.test(e.type)) { A.appliquer(st, e, qui); return; }
    if (/^RECUEIL_(PRISE|VENUE)/.test(e.type)) { V.appliquer(st, e, qui); return; }
    if (!d.patientId || !d.sejour) return;
    var k = d.patientId + '|' + d.sejour;
    x = st.sejours[k] || (st.sejours[k] = { patientId: d.patientId, sejour: d.sejour, avq: [], sequences: [], bords: [], mesures: {}, relectures: [] });
    if (e.type === 'RECUEIL_AVQ') { if (date(d.date) && K.score(lireAvq(d.avq)) !== null) x.avq.push(Object.assign({ date: d.date, avq: lireAvq(d.avq), reprise: d.reprise === true }, qui)); }
    else if (e.type === 'RECUEIL_SEQUENCE') { if (date(d.du)) x.sequences.push(Object.assign({ du: d.du, dp: lireCode(d.dp), da: lireCodes(d.da), legal: trouver(LEGAUX, d.legal) ? d.legal : '' }, qui)); }
    else if (e.type === 'RECUEIL_SEJOUR') { if (date(d.du)) x.bords.push(Object.assign({ du: d.du, entree: couple(d.entree, ENTREES) ? d.entree : '', sortie: couple(d.sortie, SORTIES) ? d.sortie : '', codePostal: RE_POSTAL.test(d.codePostal || '') ? d.codePostal : '' }, qui)); }
    else if (e.type === 'RECUEIL_MESURE') { if (d.mesure) x.mesures[d.mesure] = Object.assign({ type: trouver(TYPES_MESURE, d.typeMesure) ? d.typeMesure : '', detail: lireDetail(d.detail) }, qui); }
    else if (e.type === 'RECUEIL_RELECTURE') { if (date(d.du)) x.relectures.push(Object.assign({ du: d.du, empreinte: texte(d.empreinte, 40) }, qui)); }
  }
  function reduire(evts) { return N.reduire(evts, { cle: MODULE, etat: function () { return { sejours: {}, fichiers: [], transmises: {}, actes: {}, suivis: {}, agenda: {}, prises: {}, venues: {}, absences: {} }; }, appliquer: appliquer }); }

  /** Saisies d'un séjour ; `ids` : la fiche et celles fusionnées avec elle. */
  function saisies(st, ids, sejour) {
    var r = { avq: [], sequences: [], bords: [], mesures: {}, relectures: [] };
    [].concat(ids).forEach(function (i) { var x = ((st && st.sejours) || {})[i + '|' + sejour]; if (!x) return; ['avq', 'sequences', 'bords', 'relectures'].forEach(function (k) { r[k] = r[k].concat(x[k]); }); Object.assign(r.mesures, x.mesures); });
    ['avq', 'sequences', 'bords', 'relectures'].forEach(function (k) { r[k].sort(function (a, b) { return a.le < b.le ? -1 : a.le > b.le ? 1 : 0; }); });
    return r;
  }

  // ------------------------------------------------------------ Séquences
  /** Services successifs du séjour : [{ jour, service }], le premier depuis l'entrée. */
  function services(sj) {
    var p = MV.parcours(sj), mut = p.filter(function (x) { return x.type === 'mutation'; }), e = p.filter(function (x) { return x.type === 'entree'; })[0];
    return [{ jour: sj.entree, service: (mut[0] && mut[0].de) || (e && e.service) || sj.service || '' }].concat(mut.map(function (x) { return { jour: jourDe(x.du), service: x.service }; }));
  }
  function valeurAu(l, jour) { var r = l[0]; l.forEach(function (x) { if (x.jour <= jour) r = x; }); return r; }
  function finDeMois(j) { var d = new Date(+j.slice(0, 4), +j.slice(5, 7), 0, 12); return local(d.getTime()).slice(0, 10); }
  /** Permissions du séjour : [{ de, a }] en millisecondes (a : Infinity si le patient n'est pas rentré). */
  function permissions(sj) {
    var r = [];
    MV.parcours(sj).forEach(function (x) {
      var der = r[r.length - 1], t = Date.parse(x.du);
      if (x.type === 'permission') r.push({ de: t, a: Infinity });
      else if (x.type === 'retourPermission' && der && der.a === Infinity) der.a = t;
    });
    return r;
  }
  /** Nuits passées dans l'unité entre deux jours : une journée compte si le patient est présent à minuit. */
  function nuits(sj, du, au) {
    var p = permissions(sj), n = 0;
    for (var j = du; j < au; j = plus(j, 1)) { var minuit = new Date(plus(j, 1) + 'T00:00').getTime(); if (!p.some(function (x) { return x.de < minuit && x.a > minuit; })) n++; }
    return n;
  }
  /**
   * Séquences d'un séjour, de la plus ancienne à la plus récente. `o` : { config, maintenant }.
   * { sejour, du, au ('' si en cours), jusquau (dernier jour compté), mois, service, forme, um, legal, mode, debutPassage
   *   (premier jour dans le champ de la psychiatrie), premiere, derniere, jours }.
   */
  function sequences(fiche, sj, o) {
    var auj = jourDe(o.maintenant || Date.now()), entree = date(sj && sj.entree), sortie = date(sj && sj.sortie);
    if (!entree || entree > auj || (sortie && sortie < entree)) return [];
    var fini = !!sortie && sortie <= auj, fin = fini ? sortie : auj, svs = services(sj), g = {}, options_ = options(o.config);
    var modes = (fiche.modes || []).filter(function (x) { return typeof x.date === 'number'; }).map(function (x) { return { jour: jourDe(x.date), mode: x.mode }; });
    function etatAu(jour) {
      var sv = valeurAu(svs, jour).service, ops = g[sv] || (g[sv] = options(o.config, sv)), m = modes.length ? valeurAu(modes, jour).mode : '', legal = options_.legaux[m] || '';
      // Patient détenu en soins sans consentement : code propre
      if (fiche.detenu && legal && legal !== '1') legal = '6';
      return { service: sv, champ: ops.champ, forme: ops.forme, um: ops.um, mode: m, legal: legal };
    }
    var coupes = svs.concat(modes).map(function (x) { return x.jour; });
    for (var f = finDeMois(entree); f < fin; f = finDeMois(plus(f, 1))) coupes.push(f);
    coupes = coupes.filter(function (j, i, l) { return j > entree && j < fin && l.indexOf(j) === i; }).sort();
    var r = [], cour = Object.assign({ du: entree }, etatAu(entree));
    function clore(au) { cour.au = au; r.push(cour); }
    coupes.forEach(function (j) {
      var e = etatAu(j), change = ['service', 'forme', 'um', 'legal', 'champ'].some(function (k) { return e[k] !== cour[k]; });
      if (!change && finDeMois(j) !== j) return;
      clore(j); cour = Object.assign({ du: j }, e);
    });
    clore(fini ? fin : '');
    // Passages successifs dans le champ de la psychiatrie : l'entrée et la sortie se codent une fois par passage
    var passage = '';
    r.forEach(function (x, i) {
      var avant = r[i - 1], apres = r[i + 1];
      if (!avant || avant.champ !== 'psy') passage = x.du;
      x.debutPassage = passage; x.premiere = passage === x.du;
      x.derniere = !!x.au && (!apres || apres.champ !== 'psy');
      x.venuAutreChamp = !!passage && x.premiere && !!avant; x.versAutreChamp = x.derniere && !!apres;
      x.sejour = sj.id; x.jusquau = x.au || auj; x.mois = x.jusquau.slice(0, 7);
      x.jours = nuits(sj, x.du, x.jusquau);
    });
    return r.filter(function (x) { return x.champ === 'psy'; });
  }

  // ------------------------------------------------------------ Isolement et contention (lus dans Isocont, jamais recopiés)
  /** Périodes d'isolement réunies quand elles se suivent (changement de lieu) : [{ debut, fin }]. */
  function continues(periodes, maintenant) {
    var r = [];
    periodes.filter(function (x) { return x.nature === 'Isolement'; }).map(function (x) { return { debut: x.debut, fin: typeof x.fin === 'number' ? x.fin : maintenant }; })
      .sort(function (a, b) { return a.debut - b.debut; }).forEach(function (x) { var d = r[r.length - 1]; if (d && x.debut <= d.fin) d.fin = Math.max(d.fin, x.fin); else r.push(x); });
    return r;
  }
  /**
   * Jours calendaires touchés par un isolement continu d'au moins deux heures. Le dernier jour d'une séquence est aussi le
   * premier de la suivante : il n'est compté que dans la suivante, sauf pour la dernière séquence.
   */
  function joursIsolement(periodes, seq, maintenant) {
    var dernier = seq.derniere || !seq.au, vus = {};
    continues(periodes, maintenant).filter(function (x) { return x.fin - x.debut >= 2 * HEURE; }).forEach(function (x) {
      for (var j = jourDe(x.debut), f = jourDe(x.fin - 1); j <= f; j = plus(j, 1)) if (j >= seq.du && (j < seq.jusquau || (dernier && j === seq.jusquau))) vus[j] = 1;
    });
    return Object.keys(vus).length;
  }
  /**
   * Mesures au sens du fichier officiel : périodes de même nature qui se suivent ou sont espacées de moins de 48 heures (les
   * contentions ambulatoires, type E, sont à part). Rend, par « mesure|début », { debut, fin (null si elle dure encore) }.
   * `l` : toutes les périodes du patient, avec leur type.
   */
  function chaines(l) {
    var der = {}, r = {};
    l.slice().sort(function (a, b) { return a.debut - b.debut; }).forEach(function (p) {
      var g = p.nature === 'Isolement' ? 'I' : p.type === 'E' ? 'E' : 'C', f = typeof p.fin === 'number' ? p.fin : Infinity;
      if (!der[g] || p.debut - der[g].bout >= 48 * HEURE) der[g] = { debut: p.debut, bout: f };
      else der[g].bout = Math.max(der[g].bout, f);
      der[g].fin = der[g].bout === Infinity ? null : der[g].bout; r[p.mesure + '|' + p.debut] = der[g];
    });
    return r;
  }
  /** Numéro stable d'une séquence ou d'une mesure (7 caractères au plus) : le même d'un fichier à l'autre. */
  function numero(t) { return Math.floor(t / 60000).toString(36).toUpperCase(); }
  /** Périodes commencées pendant la séquence. */
  function periodesDe(periodes, seq) { var dernier = seq.derniere || !seq.au; return periodes.filter(function (x) { var j = jourDe(x.debut); return j >= seq.du && (j < seq.jusquau || (dernier && j === seq.jusquau)); }); }
  function typePeriode(p, detail) {
    if (p.nature === 'Isolement') return p.dedie ? 'A' : 'B';
    var t = detail && trouver(TYPES_MESURE, detail.type);
    return t && t.nature === 'Contention' ? t.code : '';
  }
  function detailComplet(x) { return !!x && MOTIFS_MESURE.concat(CONTEXTE_MESURE).every(function (c) { return x.detail[c.code] !== undefined; }); }

  // ------------------------------------------------------------ Dépendance
  /** { evaluation (dernière du séjour au plus tard à la fin de la séquence), faite, ancienne } pour une séquence. */
  function dependance(x, seq, delai) {
    var l = x.avq.filter(function (a) { return a.date >= seq.debutPassage && a.date <= seq.jusquau; }), e = null;
    l.forEach(function (a) { if (!e || a.date >= e.date) e = a; });
    return { evaluation: e, faite: !!e && e.date >= seq.du, ancienne: !!e && !seq.au && delai > 0 && ecart(e.date, seq.jusquau) >= delai };
  }

  // ------------------------------------------------------------ Diagnostics
  var RE_CODE = /^[A-Z][0-9]{2}(\.?[0-9A-Z+]{1,4})?[+*†]?$/;
  function codeValide(c) { return RE_CODE.test(String(c || '')); }
  /** Défaut d'un couple diagnostic principal, diagnostics associés, en clair ; '' si rien à redire. */
  function defautDiagnostics(dp, da) {
    if (!dp) return 'Diagnostic ou motif principal à coder';
    if (!codeValide(dp.code)) return 'Code « ' + dp.code + ' » : ce n’est pas un code CIM-10';
    if (/^[V-Y]/.test(dp.code)) return 'Une cause externe (codes V à Y) ne peut pas être le diagnostic principal';
    for (var i = 0; i < da.length; i++) { if (!codeValide(da[i].code)) return 'Code « ' + da[i].code + ' » : ce n’est pas un code CIM-10'; if (da[i].code === dp.code) return 'Le diagnostic principal est répété dans les diagnostics associés'; }
    return '';
  }

  // ------------------------------------------------------------ Séquence complète : valeurs et points à compléter
  /** Dernière saisie datée dans la séquence. */
  function dans(l, seq) { return l.filter(function (y) { return y.du >= seq.du && (y.du < seq.jusquau || y.du === seq.du); }).pop() || null; }
  function empreinte(v) { var s = JSON.stringify(v), a = 0x811c9dc5, b = 0x1000193; for (var i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b + s.charCodeAt(i), 2654435761) ^ (b >>> 13); } return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); }
  /**
   * `o` : { config, maintenant, ids, periodes (du patient, null si l'agent ne lit pas Isocont) }.
   * Avec le réglage « isolement et contention seulement », seul ce que demande leur fichier est à compléter (`mesuresSeules`).
   * Rend la séquence complétée de : dependance, dp, da, legal, entree, sortie, isolement, mesures, points, relecture, transmise.
   */
  function completer(st, fiche, sj, seq, o) {
    var x = saisies(st, o.ids || [fiche.id], sj.id), op = options(o.config, seq.service), r = Object.assign({}, seq), points = [], t = o.maintenant || Date.now();
    function point(quoi, libelle) { points.push({ quoi: quoi, libelle: libelle }); }
    var c = dans(x.sequences, seq), b = x.bords.filter(function (y) { return y.du === seq.debutPassage; }).pop() || null, ent = null, sor = null;
    r.saisie = c; r.dependance = dependance(x, seq, op.delaiAvq);
    r.dp = c ? c.dp : null; r.da = c ? c.da : []; if (c && c.legal) { r.legal = c.legal; r.legalCorrige = true; }
    // Entrée et sortie : ce qu'a codé l'agent, sinon ce que dit le séjour
    if (b && b.entree) ent = couple(b.entree, ENTREES); else if (seq.venuAutreChamp && seq.debutPassage === seq.du) ent = { mode: '6', precision: '' };
    if (seq.derniere) { if (b && b.sortie) sor = couple(b.sortie, SORTIES); else if (seq.versAutreChamp) sor = { mode: '6', precision: '' }; else sor = couple(op.sorties[sj.modeSortie || ''], SORTIES); }
    r.entree = ent; r.sortie = sor;
    if (sor && sor.mode === '9') r.jours += 1;   // décès : la journée est comptée
    // Isolement : hospitalisation à temps plein seulement
    var plein = seq.forme.slice(0, 2) === '01';
    r.isolement = !plein ? 0 : o.periodes ? joursIsolement(o.periodes, seq, t) : null;
    var typees = (o.periodes || []).map(function (p) { var d = x.mesures[p.mesure]; return Object.assign({}, p, { type: typePeriode(p, d), detail: d ? d.detail : {}, complete: detailComplet(d) }); }), ch = chaines(typees);
    r.mesures = periodesDe(typees, seq).map(function (p) { p.chaine = ch[p.mesure + '|' + p.debut]; return p; });
    r.codePostal = b ? b.codePostal : ''; r.officiel = op;

    r.mesuresSeules = op.mesuresSeules;
    if (r.mesuresSeules) {
      if (r.mesures.length && !sj.iep) point('fiche', 'Numéro du séjour manquant');
      if (r.mesures.length && texte(sj.iep, 99).length > 20) point('fiche', 'Numéro du séjour trop long (20 caractères au plus)');
      if (r.mesures.length && !r.legal) point('sequence', 'Mode légal de soins à préciser');
    } else pointsSequence();
    if (plein && !o.periodes) point('isolement', 'Isolement et contention : votre rôle ne lit pas ces mesures');
    var sansType = {}, sansDetail = {}; r.mesures.forEach(function (m) { if (!m.type) sansType[m.mesure] = 1; else if (op.detailMesures && !m.complete) sansDetail[m.mesure] = 1; });
    if (Object.keys(sansType).length) point('mesures', 'Type de contention à préciser');
    if (Object.keys(sansDetail).length) point('mesures', 'Motifs à compléter pour ' + Object.keys(sansDetail).length + (Object.keys(sansDetail).length > 1 ? ' mesures' : ' mesure'));
    r.points = points; r.close = !!seq.au;
    r.valeurs = valeurs(fiche, sj, r);
    r.empreinte = empreinte([r.mesuresSeules ? [sj.iep || '', r.legal] : r.valeurs, r.mesures.map(function (m) { return [m.mesure, m.type, m.debut, m.fin, DETAIL_MESURE.map(function (k) { return m.detail[k.code] || ''; })]; })]);
    var rel = dans(x.relectures, seq), tr = ((st && st.transmises) || {})[sj.id + '|' + seq.du] || null;
    r.relecture = rel ? Object.assign({ aJour: rel.empreinte === r.empreinte }, rel) : null;
    r.transmise = tr ? Object.assign({ aJour: tr.empreinte === r.empreinte }, tr) : null;
    return r;
    function pointsSequence() {
      if (!seq.um) point('unite', 'Numéro de l’unité médicale à régler');
      if (!fiche.ipp) point('fiche', 'Numéro du patient (IPP) manquant');
      if (!sj.iep) point('fiche', 'Numéro du séjour manquant');
      if (texte(fiche.ipp, 99).length > 20 || texte(sj.iep, 99).length > 20) point('fiche', 'Numéro du patient ou du séjour trop long (20 caractères au plus)');
      if (op.finess && !r.codePostal) point('sejour', 'Code postal de résidence à saisir');
      if (!date(fiche.naissance)) point('fiche', 'Date de naissance manquante');
      if (!fiche.sexe) point('fiche', 'Sexe manquant');
      if (!r.legal) point('sequence', 'Mode légal de soins à préciser');
      if (!ent) point('sejour', 'Mode d’entrée à coder'); else if (!ent.precision && !trouver(ENTREES, ent.mode).facultatif) point('sejour', 'Provenance à préciser');
      if (seq.derniere) { if (!sor) point('sejour', 'Mode de sortie à coder'); else if (!sor.precision && !trouver(SORTIES, sor.mode).facultatif) point('sejour', 'Destination à préciser'); }
      // Facultative en accueil familial thérapeutique
      if (seq.forme !== '04') { if (!r.dependance.evaluation) point('dependance', 'Dépendance à coter'); else if (!r.dependance.faite) point('dependance', 'Dépendance à confirmer pour cette séquence'); else if (r.dependance.ancienne) point('dependance', 'Dépendance à réévaluer'); }
      var df = defautDiagnostics(r.dp, r.da); if (df) point('sequence', df);
    }
  }
  /** 'cours', 'completer', 'relire', 'modifiee' (depuis la relecture) ou 'relue'. */
  function etat(r) { return !r.close ? 'cours' : r.points.length ? 'completer' : !r.relecture ? 'relire' : r.relecture.aJour ? 'relue' : 'modifiee'; }

  // ------------------------------------------------------------ Fichiers pour l'information médicale
  var COLONNES = ['Unité médicale', 'Service', 'Forme d’activité', 'IPP', 'Numéro de séjour', 'Date de naissance', 'Sexe', 'Code postal', 'Début du séjour', 'Mode d’entrée', 'Provenance', 'Fin du séjour', 'Mode de sortie', 'Destination', 'Début de séquence', 'Fin de séquence', 'Mode légal de soins', 'Jours de présence', 'Jours d’isolement']
    .concat(AVQ.map(function (v) { return 'Dépendance : ' + v.libelle; }), ['Diagnostic principal', 'Diagnostics associés']);
  function fr(j) { return j ? j.split('-').reverse().join('/') : ''; }
  /** Valeurs d'une séquence, dans l'ordre de COLONNES. Sexe : 1 masculin, 2 féminin, 3 indéterminé. Codes CIM sans point. */
  function valeurs(f, sj, r) {
    var a = (r.dependance.evaluation || { avq: {} }).avq, sans = function (x) { return x ? x.code.replace(/\./g, '') : ''; };
    return [r.um, r.service, r.forme, f.ipp || '', sj.iep || '', fr(date(f.naissance)), { M: '1', F: '2', I: '3' }[f.sexe] || '', r.codePostal, fr(r.debutPassage), r.entree ? r.entree.mode : '', r.entree ? r.entree.precision : '', r.derniere ? fr(r.au) : '', r.sortie ? r.sortie.mode : '', r.sortie ? r.sortie.precision : '',
      fr(r.du), fr(r.au), r.legal, String(r.jours), r.isolement === null ? '' : String(r.isolement)].concat(AVQ.map(function (v) { return a[v.code] ? String(a[v.code]) : ''; }), [sans(r.dp), r.da.map(sans).join(' ')]);
  }
  /** Lignes (en-tête comprise) du fichier des séquences : jamais de nom ni de prénom. */
  function lignesSequences(l) { return [COLONNES.concat(['État dans Tessera', 'Points à compléter'])].concat(l.map(function (r) { return r.valeurs.concat([LIB_ETATS[etat(r)], r.points.map(function (p) { return p.libelle; }).join(' ; ')]); })); }
  var LIB_ETATS = { cours: 'En cours', completer: 'À compléter', relire: 'À relire', modifiee: 'Modifiée depuis la relecture', relue: 'Relue' };
  /** Lignes du fichier de l'isolement et de la contention : une par période continue. `l` : [{ f, sj, r }]. */
  function lignesMesures(l) {
    var res = [['Unité médicale', 'IPP', 'Numéro de séjour', 'Mode légal de soins', 'Type de mesure', 'Numéro de la mesure', 'Date de début', 'Heure de début', 'Date de fin', 'Heure de fin'].concat(DETAIL_MESURE.map(function (c) { return c.libelle; }))];
    l.forEach(function (y) {
      y.r.mesures.forEach(function (m) {
        var d = local(m.debut), f = typeof m.fin === 'number' ? local(m.fin) : '';
        res.push([y.r.um, y.f.ipp || '', y.sj.iep || '', y.r.legal, m.type, numero(m.chaine.debut), fr(d.slice(0, 10)), d.slice(11), fr(f.slice(0, 10)), f.slice(11)].concat(DETAIL_MESURE.map(function (c) { return m.detail[c.code] || ''; })));
      });
    });
    return res;
  }

  // ------------------------------------------------------------ Format officiel (ATIH, « Formats PSY 2027 » : RPS P12, FICHCOMP 19)
  /** Champ de largeur fixe : à gauche, complété d'espaces ; `zero` : à droite, complété de zéros. Jamais tronqué. */
  function champ(v, n, zero) { v = String(v == null ? '' : v); if (v.length > n) throw new Error('Valeur trop longue pour le format officiel : ' + v); return zero ? v.padStart(n, '0') : v.padEnd(n, ' '); }
  function jma(j) { return j ? j.slice(8, 10) + j.slice(5, 7) + j.slice(0, 4) : ''; }
  function horaire(t) { var d = local(t); return jma(d.slice(0, 10)) + d.slice(11, 13) + d.slice(14, 16); }
  function sansPoint(x) { return x.code.replace(/\./g, ''); }
  /** Une séquence complète et terminée, en une ligne de 154 caractères et 8 par diagnostic associé (aucun acte recueilli). */
  function ligneRps(f, sj, r) {
    var a = (r.dependance.evaluation || { avq: {} }).avq, avq = r.forme === '04' ? {} : a, o = r.officiel;
    return champ(o.finess, 9) + champ(o.finessGeo, 9) + 'P12' + champ(f.ipp, 20) + champ(jma(f.naissance), 8) + ({ M: '1', F: '2', I: '3' }[f.sexe] || ' ') + champ(r.codePostal, 5) + champ(r.forme, 4) + champ(sj.iep, 20)
      + champ(jma(r.debutPassage), 8) + champ(r.entree && r.entree.mode, 1) + champ(r.entree && r.entree.precision, 1) + champ(r.derniere ? jma(r.au) : '', 8) + champ(r.sortie && r.sortie.mode, 1) + champ(r.sortie && r.sortie.precision, 1)
      + champ(r.um, 4) + champ(o.secteur, 5) + champ(r.legal, 1) + ' ' + champ(jma(r.du), 8) + champ(jma(r.au), 8) + champ(r.jours, 3, true) + champ(r.demi || 0, 3, true) + champ(r.isolement || 0, 3, true)
      + AVQ.map(function (v) { return champ(avq[v.code], 1); }).join('') + (r.scolaire ? 'S' : ' ') + champ(sansPoint(r.dp), 8) + champ(r.da.length, 2, true) + '00' + r.da.map(function (x) { return champ(sansPoint(x), 8); }).join('');
  }
  var LEGAL_FICHCOMP = { 1: 'A', 5: 'A', 3: 'B', 4: 'B', 6: 'B', 7: 'C', 8: 'D' };
  /** Une période terminée d'isolement ou de contention, en une ligne de 113 caractères. */
  function ligneFichcomp(sj, r, m) {
    var c = m.chaine;
    return champ(r.officiel.finess, 9) + '19' + champ(sj.iep, 20) + champ(numero(m.debut), 7) + champ(m.type, 1) + horaire(m.debut) + horaire(m.fin) + champ(numero(c.debut), 7) + (m.nature === 'Isolement' ? '1' : m.type === 'E' ? '3' : '2')
      + horaire(c.debut) + champ(c.fin === null ? '' : horaire(c.fin), 12) + DETAIL_MESURE.map(function (k) { return champ(m.detail[k.code], 1); }).join('') + champ(LEGAL_FICHCOMP[r.legal], 1);
  }
  /**
   * Fichiers officiels : { rps: [lignes], fichcomp: [lignes], ecartees (séquences incomplètes), enCours (mesures non terminées) }.
   * Une séquence incomplète n'y figure jamais : elle serait refusée au contrôle. `l` : [{ f, sj, r }].
   */
  function officiels(l) {
    var res = { rps: [], fichcomp: [], ecartees: 0, enCours: 0 };
    l.forEach(function (y) {
      if (!y.r.close || y.r.points.length || !y.r.officiel.finess) { res.ecartees++; return; }
      if (!y.r.mesuresSeules) res.rps.push(ligneRps(y.f, y.sj, y.r));
      y.r.mesures.forEach(function (m) { if (typeof m.fin !== 'number') res.enCours++; else res.fichcomp.push(ligneFichcomp(y.sj, y.r, m)); });
    });
    return res;
  }

  var AIDE_POSTAL = 'Code postal : cinq caractères. À l’étranger : 99 puis le code du pays de l’Insee. Commune inconnue : le département puis 999. Inconnu : 99100.';
  var AIDES = { texte: texte, date: date, jourDe: jourDe, lireCode: lireCode, lireCodes: lireCodes, legalConnu: function (v) { return !!trouver(LEGAUX, v); }, postal: function (v) { return RE_POSTAL.test(v || ''); }, AIDE_POSTAL: AIDE_POSTAL,
    options: options, sequences: sequences, defautDiagnostics: defautDiagnostics, champ: champ, jma: jma, fr: fr, sansPoint: sansPoint, SEXE: { M: '1', F: '2', I: '3' },
    couple: couple, ENTREES: ENTREES, SORTIES: SORTIES, plus: plus, finDeMois: finDeMois, ligneRps: ligneRps };
  var A = Actes.creer(AIDES), V = Venues.creer(AIDES, A);

  // ------------------------------------------------------------ Droits et contrôles
  function peut(type, roles, config) { return D.peut(roles, type, config); }
  var REFUS = { RECUEIL_AVQ: 'de coter la dépendance', RECUEIL_ACTE: 'de saisir les actes ambulatoires', RECUEIL_ACTE_RETRAIT: 'de retirer un acte ambulatoire', RECUEIL_PRISE: 'd’ouvrir ou de modifier une prise en charge à temps partiel', RECUEIL_PRISE_RETRAIT: 'de retirer une prise en charge à temps partiel', RECUEIL_VENUE: 'de relever les venues', RECUEIL_VENUE_RETRAIT: 'de retirer une venue', RECUEIL_SUIVI: 'de coder le suivi', RECUEIL_FICHIER: 'de préparer le fichier pour l’information médicale' };
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = (ctx && ctx.compte) || {}, t = (ctx && ctx.maintenant) || Date.now(), auj = jourDe(t), x;
    if (!fonctionActive(cfg)) throw new Error('Information médicale : fonction désactivée par l’établissement (onglet « Validations »).');
    if (!peut(type, c.roles, cfg)) throw new Error('Votre rôle ne permet pas ' + (REFUS[type] || 'de coder les séquences') + '.');
    if (!d.service) throw new Error('Service manquant.');
    if (type === 'RECUEIL_FICHIER') { if (!/^\d{4}-\d{2}$/.test(d.du || '') || !/^\d{4}-\d{2}$/.test(d.au || '') || d.du > d.au) throw new Error('Période du fichier invalide.'); return; }
    if (/^RECUEIL_(ACTE|SUIVI)/.test(type)) { A.controler(type, d, ctx); return; }
    if (/^RECUEIL_(PRISE|VENUE)/.test(type)) { V.controler(type, d, ctx); return; }
    if (!d.patientId || !d.sejour) throw new Error('Patient ou séjour manquant.');
    if (type === 'RECUEIL_AVQ') {
      if (!date(d.date)) throw new Error('Indiquez la date de l’évaluation.');
      if (d.date > auj) throw new Error('La date de l’évaluation ne peut pas être à venir.');
      if (K.score(lireAvq(d.avq)) === null) throw new Error('Cotez les six activités, de 1 à 4.');
    } else if (type === 'RECUEIL_MESURE') {
      if (!d.mesure) throw new Error('Mesure manquante.');
      if (d.typeMesure && !trouver(TYPES_MESURE, d.typeMesure)) throw new Error('Type de mesure inconnu.');
      x = lireDetail(d.detail); Object.keys(objet(d.detail)).forEach(function (k) { if (d.detail[k] !== '' && x[k] === undefined) throw new Error('Réponse inconnue pour cette mesure.'); });
    } else {
      if (!date(d.du) || d.du > auj) throw new Error('Séquence introuvable.');
      if (type === 'RECUEIL_SEQUENCE') {
        // Le codage peut être enregistré incomplet, jamais avec un code impossible
        x = { dp: lireCode(d.dp), da: lireCodes(d.da) };
        var df = x.dp ? defautDiagnostics(x.dp, x.da) : x.da.length ? defautDiagnostics(null, []) : '';
        if (df) throw new Error(df + '.');
        if (d.legal && !trouver(LEGAUX, d.legal)) throw new Error('Mode légal de soins inconnu.');
      } else if (type === 'RECUEIL_SEJOUR') {
        if (d.entree && !couple(d.entree, ENTREES)) throw new Error('Mode d’entrée ou provenance inconnus.');
        if (d.sortie && !couple(d.sortie, SORTIES)) throw new Error('Mode de sortie ou destination inconnus.');
        if (d.codePostal && !RE_POSTAL.test(d.codePostal)) throw new Error(AIDE_POSTAL);
      } else if (!texte(d.empreinte)) throw new Error('Séquence à relire introuvable.');
    }
  }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'recueil.consulter', libelle: 'Consulter le recueil pour l’information médicale', types: [LECTURE] },
    { code: 'recueil.dependance', libelle: 'Coter la dépendance (activités de la vie quotidienne)', types: [LECTURE, 'RECUEIL_AVQ'] },
    { code: 'recueil.coder', libelle: 'Coder et relire les séquences : diagnostics, entrée, sortie, motifs d’isolement et de contention', types: [LECTURE].concat(TYPES_CODAGE.filter(function (t) { return t !== 'RECUEIL_SUIVI'; })) },
    { code: 'recueil.actes', libelle: 'Saisir les actes ambulatoires (services qui en relèvent)', types: [LECTURE].concat(TYPES_ACTES) },
    { code: 'recueil.venues', libelle: 'Relever les venues à temps partiel : hôpital de jour ou de nuit (services qui en accueillent)', types: [LECTURE].concat(TYPES_VENUES) },
    { code: 'recueil.suivi', libelle: 'Coder le suivi (ambulatoire, temps partiel) : diagnostics, mode légal, code postal', types: [LECTURE, 'RECUEIL_SUIVI'] },
    { code: 'recueil.fichier', libelle: 'Préparer le fichier pour le département d’information médicale', types: [LECTURE, 'RECUEIL_FICHIER'] }
  ];
  var MEDECIN = [LECTURE, 'RECUEIL_AVQ'].concat(TYPES_CODAGE, TYPES_ACTES, TYPES_VENUES);
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: [], rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: [LECTURE, 'RECUEIL_AVQ'].concat(TYPES_ACTES, TYPES_VENUES), SECRETAIRE: [LECTURE, 'RECUEIL_SUIVI'].concat(TYPES_ACTES, TYPES_VENUES), CADRE: [LECTURE].concat(TYPES), MEDECIN: MEDECIN, MEDECIN_CHEF_SERVICE: MEDECIN, MEDECIN_CHEF_POLE: MEDECIN },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: MODULE, rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.recueil : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) { var sv = e && e.data && e.data.service; return sv ? [sv] : []; }
  var contrat = {
    id: MODULE,
    libelle: 'Information médicale',
    version: '0.1.0',
    dessin: ['M6 3h9l4 4v14H6z', 'M15 3v4h4', 'M9 17v-3', 'M12.5 17v-6', 'M16 17v-4'], theme: 'soins',
    groupes: [{ groupe: 'patient', rang: 6, libelle: 'Information médicale', onglets: ['patient', 'journal'] }, { groupe: 'unite', rang: 7, libelle: 'Information médicale', onglets: ['sequences', 'dependance', 'venues', 'actes'] }],
    icone: 'IM',
    acces: ACCES,
    droits: D,
    clesBrisDeGlace: true,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, services: cibles, reduire: reduire, controler: controler, sansAnnulation: ['RECUEIL_FICHIER'] },
    reglages: { defaut: {}, groupes: [], exclus: [], cadre: { recueil: T.controlerReglage } },
    vues: { onglets: [{ code: 'sequences', libelle: 'Séquences du service' }, { code: 'dependance', libelle: 'Dépendance', visible: function (c) { var l = (c && c.services) || []; return !l.length || l.some(function (x) { return !options(c, x.code).mesuresSeules; }); } }, { code: 'venues', libelle: 'Temps partiel', visible: function (c) { return Object.keys(objet(c && c.recueil)).some(function (k) { return options(c, k).partiel; }); } }, { code: 'actes', libelle: 'Actes ambulatoires', visible: function (c) { return Object.keys(objet(c && c.recueil)).some(function (k) { return options(c, k).ambulatoire; }); } }, { code: 'patient', libelle: 'Séquences du patient' }] },
    avis: [{ code: FONCTION, libelle: 'Information médicale : recueil de psychiatrie (RIM-P) préparé pour le département d’information médicale', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], masquerModule: true,
      description: 'Séquences des séjours de psychiatrie à temps complet, venues en hôpital de jour ou de nuit et actes ambulatoires, dans les services réglés. Séquences calculées à partir des séjours, des modes de soins et des mesures d’isolement et de contention ; dépendance, diagnostics et motifs des mesures codés par les rôles réglés. Le recueil est placé sous la responsabilité du médecin de l’information médicale : à activer avec son accord et selon ses consignes. Tessera ne transmet rien : il prépare des tableaux, et des fichiers au format de l’ATIH si l’établissement donne son numéro FINESS, en clair, sans nom ni prénom mais avec les numéros du patient et du séjour, enregistrés sur le poste de l’agent. Le dossier patient informatisé reste la référence : risque de double saisie. Désactivé : module masqué, données conservées.',
      ou: 'Administration → Information médicale ; Rôles et accès' }],
    migrations: [],
    fournitures: [],
    besoins: [{ fourniture: 'patients.fiches', version: 1, obligatoire: true }, { fourniture: 'isocont.periodes', version: 1, obligatoire: false }, { fourniture: 'clinique.staff', version: 1, obligatoire: false }]
  };
  registre.declarer(contrat);
  return { contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, LECTURE: LECTURE, FONCTION: FONCTION, FORMES: FORMES, LEGAUX: LEGAUX, ENTREES: ENTREES, SORTIES: SORTIES, TYPES_MESURE: TYPES_MESURE, MOTIFS_MESURE: MOTIFS_MESURE, CONTEXTE_MESURE: CONTEXTE_MESURE, DETAIL_MESURE: DETAIL_MESURE, AVQ: AVQ, AIDE_POSTAL: AIDE_POSTAL, actes: A, venues: V, COLONNES: COLONNES, LIB_ETATS: LIB_ETATS, DEFAUT: DEFAUT,
    options: options, couple: couple, fonctionActive: fonctionActive, reduire: reduire, saisies: saisies, sequences: sequences, joursIsolement: joursIsolement, dependance: dependance, defautDiagnostics: defautDiagnostics, completer: completer, etat: etat, lignesSequences: lignesSequences, lignesMesures: lignesMesures, officiels: officiels, chaines: chaines, RE_FINESS: RE_FINESS, RE_SECTEUR: RE_SECTEUR, RE_UM: RE_UM, peut: peut, controler: controler, trouver: trouver, jourDe: jourDe, plus: plus, ecart: ecart };
});
