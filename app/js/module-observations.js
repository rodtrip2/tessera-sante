// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Observations médicales — contrat et logique (0.139.0, report de la maquette ; décisions du porteur des 20, 21 et
 * 23 décembre 2026).
 *
 * - Observation médicale (`OBSERVATION`) : écrite et signée par un médecin, lue par l'équipe selon les droits. Jamais
 *   modifiée : un rectificatif motivé (`OBSERVATION_RECTIFICATIF`) de son auteur s'y ajoute ; une observation écrite dans
 *   le mauvais dossier est écartée par « Erreur de patient ».
 * - Repères somatiques (`REPERES_SOMATIQUES`) : antécédents, avis spécialisés, date de réévaluation, tenus par les médecins ;
 *   versions gardées. L'examen somatique d'entrée est une observation de cette nature.
 * - Bon somatique (`BON_SOMATIQUE`) : demande d'examen émise par un infirmier ou un médecin (psychiatre) ; un médecin la
 *   prend en charge puis la conclut ; elle s'annule avec un motif. Une prescription éventuelle se fait dans
 *   Prescriptions. Le bon ne remplace jamais l'appel au médecin de garde. Réglable par service : là où le suivi médical
 *   se fait dans les observations (médecine, chirurgie, obstétrique), il n'y a ni bon ni suivi somatique.
 *
 * Un bon peut venir d'une transmission ciblée : seul son identifiant est gardé ici. Les changements de traitement du
 * médecin sont lus à la volée dans Prescriptions, jamais recopiés.
 * Confidentialité : « donnée de tiers » et « réservée au pôle », comme pour les transmissions (mêmes fonctions).
 * Données de santé : fonction « observations » de l'onglet Validations, livrée désactivée.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'), require('./module-transmissions.js'));
  else (root.SIC = root.SIC || {}).observations = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules, root.SIC.transmissionsCiblees);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre, T) {
  'use strict';

  var MODULE = 'observations', FONCTION = 'observations', LECTURE = 'OBSERVATION_LECTURE';
  var TYPES_OBS = ['OBSERVATION', 'OBSERVATION_RECTIFICATIF', 'REPERES_SOMATIQUES'], TYPES_MEDECIN_BON = ['BON_SOMATIQUE_PRISE', 'BON_SOMATIQUE_CONCLUSION'], TYPES_BON = ['BON_SOMATIQUE', 'BON_SOMATIQUE_ANNULATION'];
  var TYPES = TYPES_OBS.concat(TYPES_BON, TYPES_MEDECIN_BON), RESERVES_MEDECIN = TYPES_OBS.concat(TYPES_MEDECIN_BON);
  var ROLES_MEDECIN = ['MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'];
  var MIN = 60000, JOUR = 1440 * MIN, MAX = 8000, texte = T.texte, local = T.local;
  // Propositions de départ, modifiables par l'établissement ; le code de l'examen d'entrée sert au suivi somatique
  var EXAMEN_ENTREE = 'OBS-SOE';
  var NATURES = [['OBS-ENT', 'Observation d’entrée'], [EXAMEN_ENTREE, 'Examen somatique d’entrée'], ['OBS-EVO', 'Évolution'], ['OBS-CS', 'Entretien médical'], ['OBS-SOM', 'Examen somatique'], ['OBS-AVI', 'Avis spécialisé'], ['OBS-FAM', 'Entretien avec l’entourage'], ['OBS-SOR', 'Observation de sortie']].map(element);
  var MOTIFS_BON = [['BON-DOU', 'Douleur'], ['BON-FIE', 'Fièvre'], ['BON-MAL', 'Malaise'], ['BON-CHU', 'Chute'], ['BON-CST', 'Constantes anormales'], ['BON-PLA', 'Plaie, lésion cutanée'], ['BON-TRA', 'Constipation'], ['BON-DIG', 'Troubles digestifs'],
    ['BON-RES', 'Troubles respiratoires'], ['BON-REN', 'Renouvellement d’un traitement somatique'], ['BON-DEM', 'Demande du patient']].map(element);
  var DELAIS = [{ code: 'routine', libelle: 'Non urgent (à la prochaine visite)', court: 'Non urgent' }, { code: 'jour', libelle: 'Dans la journée', court: 'Dans la journée' }, { code: 'urgent', libelle: 'Urgent : médecin de garde appelé aussi', court: 'Urgent' }];
  var STATUTS = { emis: 'En attente', pris: 'Pris en charge', conclu: 'Conclu', annule: 'Annulé' };
  var PATIENT = T.PATIENT, MOTIFS = T.MOTIFS;
  var MOTIFS_ANNULATION = ['Demande sans objet', 'Doublon', PATIENT, 'Patient vu dans un autre cadre'];
  var DEFAUT = { bons: true, descriptionObligatoire: true, conclusionObligatoire: true, motifRectificatif: true };

  function element(x) { return { code: x[0], libelle: x[1] }; }
  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function long(v, n) { return String(v == null ? '' : v).replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, n || MAX); }
  function date(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(new Date(v + 'T12:00')) && local(new Date(v + 'T12:00').getTime()).slice(0, 10) === v ? v : ''; }
  function dateHeure(v) { v = String(v || ''); return date(v.slice(0, 10)) && /^T([01]\d|2[0-3]):[0-5]\d$/.test(v.slice(10)) ? v : ''; }
  function delai(code) { return DELAIS.filter(function (x) { return x.code === code; })[0] || null; }
  function conf(v) { v = objet(v); return v.tiers === true || v.pole === true ? { tiers: v.tiers === true, pole: v.pole === true } : null; }

  // ------------------------------------------------------------ Réglages (`config.observations` : établissement « * », puis service)
  function options(config, service) {
    var r = objet(config && config.observations), l = [objet(r[service]), objet(r['*'])], res = {};
    function premier(k, ok, defaut) { for (var i = 0; i < l.length; i++) if (ok(l[i][k])) return l[i][k]; return defaut; }
    function liste(k, defaut) { return T.lireCibles(premier(k, function (v) { return T.lireCibles(v).length > 0; }, defaut)); }
    res.natures = liste('natures', NATURES); res.motifs = liste('motifs', MOTIFS_BON);
    Object.keys(DEFAUT).forEach(function (k) { res[k] = premier(k, function (v) { return typeof v === 'boolean'; }, DEFAUT[k]); });
    return res;
  }
  /** Bons ouverts dans au moins un service : sinon les onglets du suivi somatique sont masqués. */
  function bonsOuverts(config) { return ['*'].concat(Object.keys(objet(config && config.observations))).some(function (sv) { return options(config, sv).bons; }); }
  function fonctionActive(config) { var V = (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; return !V || !config || V.actif(config, FONCTION); }

  // ------------------------------------------------------------ Reconstitution de l'état
  function lireObservation(d) { return { heure: dateHeure(d.heure), nature: texte(d.nature, 120), codeNature: texte(d.codeNature, 40).toUpperCase(), texte: long(d.texte), conf: conf(d.conf) }; }
  function lireBon(d) { return { heure: dateHeure(d.heure), motif: texte(d.motif, 120), codeMotif: texte(d.codeMotif, 40).toUpperCase(), delai: delai(d.delai) ? d.delai : '', texte: long(d.texte, 4000), mesures: texte(d.mesures, 600), transmission: texte(d.transmission, 80) }; }
  function appliquer(st, e) {
    var d = e.data || {}, qui = { le: e.at, par: e.by, nom: texte(d.nom, 80) }, tete = { id: d.id, saisie: e.id, patientId: d.patientId, sejour: d.sejour, service: texte(d.service, 40), pole: texte(d.pole, 40) }, x;
    if (!d.patientId || !d.sejour) return;
    if (e.type === 'OBSERVATION') {
      x = lireObservation(d);
      if (!d.id || !x.texte || !x.nature || st.observations[d.id]) return;
      st.observations[d.id] = Object.assign(x, tete, qui, { heure: x.heure || local(new Date(e.at).getTime()), rectificatifs: [], ecartee: false });
      return;
    }
    if (e.type === 'REPERES_SOMATIQUES') {
      (st.somatique[d.patientId] = st.somatique[d.patientId] || []).push(Object.assign({ sejour: d.sejour, service: tete.service, antecedents: long(d.antecedents, 4000), avis: long(d.avis, 4000), reevaluation: date(d.reevaluation) }, qui));
      return;
    }
    if (e.type === 'BON_SOMATIQUE') {
      x = lireBon(d);
      if (!d.id || !x.motif || !x.delai || st.bons[d.id]) return;
      st.bons[d.id] = Object.assign(x, tete, qui, { heure: x.heure || local(new Date(e.at).getTime()), prise: null, conclusion: null, annulation: null });
      return;
    }
    x = e.type === 'OBSERVATION_RECTIFICATIF' ? st.observations[d.id] : st.bons[d.id];
    if (!x || x.patientId !== d.patientId || (d.saisie && d.saisie !== x.saisie)) return;
    if (e.type === 'OBSERVATION_RECTIFICATIF') {
      if (!long(d.texte) && texte(d.motif) !== PATIENT) return;
      x.rectificatifs.push(Object.assign({ motif: texte(d.motif), texte: long(d.texte) }, qui));
      if (texte(d.motif) === PATIENT) x.ecartee = true;
      return;
    }
    if (x.conclusion || x.annulation) return;   // saisies simultanées : la première clôture l'emporte
    if (e.type === 'BON_SOMATIQUE_PRISE') x.prise = qui;
    if (e.type === 'BON_SOMATIQUE_CONCLUSION') x.conclusion = Object.assign({ texte: long(d.texte, 4000), heure: dateHeure(d.heure) || local(new Date(e.at).getTime()) }, qui);
    if (e.type === 'BON_SOMATIQUE_ANNULATION') x.annulation = Object.assign({ motif: texte(d.motif) }, qui);
  }
  function reduire(evts) { return N.reduire(evts, { cle: MODULE, etat: function () { return { observations: {}, somatique: {}, bons: {} }; }, appliquer: appliquer }); }

  // ------------------------------------------------------------ Lectures
  function du(o, ids, sejour) {
    ids = [].concat(ids);
    return Object.keys(o || {}).map(function (k) { return o[k]; }).filter(function (x) { return ids.indexOf(x.patientId) >= 0 && (!sejour || x.sejour === sejour); })
      .sort(function (a, b) { return a.heure < b.heure ? 1 : a.heure > b.heure ? -1 : a.le < b.le ? 1 : -1; });
  }
  /** Observations d'un patient (`ids` : sa fiche et celles fusionnées avec elle), les plus récentes d'abord. */
  function dePatient(st, ids, sejour) { return du(st && st.observations, ids, sejour); }
  function bonsDe(st, ids, sejour) { return du(st && st.bons, ids, sejour); }
  function statut(b) { return b.annulation ? 'annule' : b.conclusion ? 'conclu' : b.prise ? 'pris' : 'emis'; }
  function enAttente(b) { return !b.annulation && !b.conclusion; }
  /** Ordre de traitement : urgents, puis dans la journée, puis non urgents ; les plus anciens d'abord. */
  function parUrgence(l) { function r(b) { return { urgent: 0, jour: 1, routine: 2 }[b.delai]; } return l.slice().sort(function (a, b) { return r(a) - r(b) || (a.heure < b.heure ? -1 : a.heure > b.heure ? 1 : 0); }); }
  /**
   * Suivi somatique : { antecedents, avis, reevaluation, retard, versions, examen }. Les antécédents suivent le patient ;
   * les avis et la réévaluation sont ceux du séjour. `examen` : première observation « Examen somatique d'entrée » du séjour.
   */
  function somatique(st, ids, sejour, maintenant) {
    var v = [], ex = dePatient(st, ids, sejour).filter(function (o) { return !o.ecartee && o.codeNature === EXAMEN_ENTREE; });
    [].concat(ids).forEach(function (i) { v = v.concat(((st && st.somatique) || {})[i] || []); });
    v.sort(function (a, b) { return a.le < b.le ? 1 : -1; });
    var der = v[0] || null, ici = v.filter(function (x) { return x.sejour === sejour; })[0] || null, re = ici ? ici.reevaluation : '';
    return { antecedents: der ? der.antecedents : '', avis: ici ? ici.avis : '', reevaluation: re, retard: !!re && re < local(maintenant).slice(0, 10), derniere: der, versions: v, examen: ex[ex.length - 1] || null };
  }
  /**
   * Changements de traitement (fourniture `prescriptions.changements`) rassemblés par médecin : ceux qu'un même médecin a
   * faits à moins d'une heure d'intervalle forment une seule ligne : [{ heure, le, par, nom, l }], les plus récents d'abord.
   */
  function regrouper(changements) {
    var res = [];
    (changements || []).slice().sort(function (a, b) { return a.le < b.le ? -1 : a.le > b.le ? 1 : 0; }).forEach(function (c) {
      var g = res.filter(function (x) { return x.par === c.par && x.nom === c.nom; }).pop();
      if (!g || new Date(c.le) - new Date(g.le) > 60 * MIN) { g = { par: c.par, nom: c.nom, l: [] }; res.push(g); }
      g.l.push(c); g.le = c.le; g.heure = local(new Date(c.le).getTime());
    });
    return res.sort(function (a, b) { return a.le < b.le ? 1 : -1; });
  }

  // ------------------------------------------------------------ Droits et contrôles
  /** Rôles qui peuvent écrire une observation ou répondre à un bon : médecins, ou rôles créés par l'établissement. */
  function peutMedecin(roles, config) { return D.peut((roles || []).filter(function (r) { return ROLES_MEDECIN.indexOf(r) >= 0 || (r !== 'ADMIN' && M.ROLES_FOURNIS.indexOf(r) < 0); }), 'OBSERVATION', config); }
  function peut(type, roles, config) { return RESERVES_MEDECIN.indexOf(type) >= 0 ? peutMedecin(roles, config) : D.peut(roles, type, config) || peutMedecin(roles, config); }
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = (ctx && ctx.compte) || {}, st = (ctx && ctx.etat) || reduire([]), t = (ctx && ctx.maintenant) || Date.now(), now = local(t + MIN), o = options(cfg, d.service), x;
    if (!fonctionActive(cfg)) throw new Error('Observations médicales : fonction désactivée par l’établissement (onglet « Validations »).');
    if (!peut(type, c.roles, cfg)) throw new Error(RESERVES_MEDECIN.indexOf(type) >= 0 ? 'Cette saisie est réservée aux médecins.' : 'Votre rôle ne permet pas d’émettre un bon somatique.');
    if (!d.patientId || !d.sejour || !d.service) throw new Error('Patient ou séjour manquant.');
    function heure(v) {
      if (!v) throw new Error('Indiquez la date et l’heure.');
      if (v > now) throw new Error('L’heure ne peut pas être à venir.');
      if (v < local(t - 7 * JOUR)) throw new Error('La saisie remonte à plus de 7 jours : vérifiez la date.');
    }
    if (type === 'OBSERVATION') {
      x = lireObservation(d);
      if (!d.id || st.observations[d.id]) throw new Error('Observation déjà enregistrée.');
      if (!x.nature) throw new Error('Choisissez la nature de l’observation.');
      if (!x.texte) throw new Error('Écrivez l’observation.');
      return heure(x.heure);
    }
    if (type === 'REPERES_SOMATIQUES') {
      if (!o.bons) throw new Error('Le suivi somatique n’est pas ouvert dans ce service.');
      if (d.reevaluation && !date(d.reevaluation)) throw new Error('La date de réévaluation n’est pas valide.');
      return;
    }
    if (type === 'BON_SOMATIQUE') {
      x = lireBon(d);
      if (!o.bons) throw new Error('Les bons somatiques ne sont pas ouverts dans ce service.');
      if (!d.id || st.bons[d.id]) throw new Error('Bon déjà enregistré.');
      if (!x.motif) throw new Error('Choisissez le motif.');
      if (!x.delai) throw new Error('Choisissez le délai souhaité.');
      if (o.descriptionObligatoire && !x.texte) throw new Error('Décrivez ce que vous observez.');
      return heure(x.heure);
    }
    x = type === 'OBSERVATION_RECTIFICATIF' ? st.observations[d.id] : st.bons[d.id];
    if (!x || x.saisie !== d.saisie || x.patientId !== d.patientId) throw new Error(type === 'OBSERVATION_RECTIFICATIF' ? 'Observation introuvable.' : 'Bon introuvable.');
    if (type === 'OBSERVATION_RECTIFICATIF') {
      if (x.ecartee) throw new Error('Cette observation a été écartée (erreur de patient).');
      if (texte(d.motif) !== PATIENT && x.par !== c.id) throw new Error('Seul l’auteur rectifie son observation ; écrivez une nouvelle observation.');
      if (o.motifRectificatif && !texte(d.motif)) throw new Error('Indiquez le motif du rectificatif.');
      if (texte(d.motif) !== PATIENT && !long(d.texte)) throw new Error('Écrivez ce qu’il fallait lire.');
      return;
    }
    if (!enAttente(x)) throw new Error('Ce bon est déjà ' + STATUTS[statut(x)].toLowerCase() + '.');
    if (type === 'BON_SOMATIQUE_PRISE' && x.prise && x.prise.par === c.id) throw new Error('Vous avez déjà pris ce bon en charge.');
    if (type === 'BON_SOMATIQUE_CONCLUSION') {
      if (o.conclusionObligatoire && !long(d.texte)) throw new Error('Écrivez la conclusion.');
      heure(dateHeure(d.heure));
      if (d.heure < x.heure) throw new Error('La conclusion est avant la demande : vérifiez l’heure.');
    }
    if (type === 'BON_SOMATIQUE_ANNULATION') {
      if (x.par !== c.id && !peutMedecin(c.roles, cfg)) throw new Error('Un bon est annulé par son auteur ou par un médecin.');
      if (!texte(d.motif)) throw new Error('Indiquez le motif de l’annulation.');
    }
  }

  // ------------------------------------------------------------ Fournitures
  /** Bons émis depuis des transmissions ciblées (`o.transmissions` : identifiants), sans leur contenu. */
  function deTransmission(st, o) {
    var l = (o && o.transmissions) || [];
    return Object.keys((st && st.bons) || {}).map(function (k) { return st.bons[k]; }).filter(function (b) { return b.transmission && l.indexOf(b.transmission) >= 0; })
      .map(function (b) { return { id: b.id, transmission: b.transmission, motif: b.motif, delai: delai(b.delai).court, statut: STATUTS[statut(b)] }; });
  }
  /** Ce qui a été saisi pendant un incident (module Secours) : `o` = { service, debut (heure locale), fin (date ISO ou '') }. */
  function aReprendre(st, o) {
    var de = new Date(o.debut).toISOString(), a = o.fin || '9999', finLocale = o.fin ? local(new Date(o.fin).getTime()) : '9999', r = [];
    function dans(x) { return !!x && ((x.le >= de && x.le <= a) || (x.heure && x.heure >= o.debut && x.heure <= finLocale)); }
    // Écarté ou annulé pendant l'incident : rien à reporter ; après son arrêt, la ligne reste avec sa mention
    function ecarte(x) { return x && !(o.fin && x.le > o.fin); }
    function ligne(x, id, qui, type, libelle, detail) { r.push({ id: id, patientId: x.patientId, qui: qui, type: type, groupe: false, libelle: libelle, detail: detail, heure: x.heure, le: x.le, par: x.par, nom: x.nom }); }
    Object.keys((st && st.observations) || {}).forEach(function (k) {
      var x = st.observations[k], res = x.conf ? [x.conf.tiers ? 'donnée de tiers' : '', x.conf.pole ? 'réservée au pôle' : ''].filter(Boolean).join(', ') : '';
      if (x.service !== o.service || ecarte(x.rectificatifs.filter(function (y) { return y.motif === PATIENT; })[0]) || !(dans(x) || x.rectificatifs.some(dans))) return;
      ligne(x, 'obs:' + x.id + ':' + x.rectificatifs.length, 'med', 'Observation médicale', x.nature + (x.ecartee ? ' (écartée depuis : erreur de patient)' : ''), (res ? '[' + res + '] ' : '') + x.texte + x.rectificatifs.map(function (y) { return ' · Rectificatif : ' + y.texte; }).join(''));
    });
    Object.keys((st && st.somatique) || {}).forEach(function (p) {
      st.somatique[p].filter(function (x) { return x.service === o.service && dans(x); }).slice(-1).forEach(function (x) {
        ligne(Object.assign({}, x, { patientId: p, heure: local(new Date(x.le).getTime()) }), 'som:' + p + ':' + x.le, 'med', 'Suivi somatique', 'Repères somatiques', [x.antecedents && 'Antécédents : ' + x.antecedents, x.avis && 'Avis spécialisés : ' + x.avis, x.reevaluation && 'Réévaluation le ' + x.reevaluation.split('-').reverse().join('/')].filter(Boolean).join(' · '));
      });
    });
    Object.keys((st && st.bons) || {}).forEach(function (k) {
      var b = st.bons[k];
      if (b.service !== o.service || ecarte(b.annulation) || !(dans(b) || dans(b.prise) || dans(b.conclusion))) return;
      ligne(b, 'bon:' + b.id + ':' + (b.conclusion ? 1 : 0), 'soin', 'Bon somatique', b.motif + ' (' + delai(b.delai).court.toLowerCase() + ') : ' + STATUTS[statut(b)].toLowerCase(), [b.texte, b.mesures && 'Mesures : ' + b.mesures, b.conclusion && 'Conclusion (' + (b.conclusion.nom || '') + ') : ' + b.conclusion.texte].filter(Boolean).join(' · '));
    });
    return r;
  }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'observations.consulter', libelle: 'Lire les observations médicales et les bons somatiques', types: [LECTURE] },
    { code: 'observations.bon', libelle: 'Émettre un bon somatique (demande d’examen)', types: [LECTURE].concat(TYPES_BON) },
    { code: 'observations.medecin', libelle: 'Écrire les observations, répondre aux bons somatiques (médecins, ou rôle créé par l’établissement : sans effet pour les autres rôles)', types: [LECTURE].concat(TYPES) }
  ];
  var MED = [LECTURE].concat(TYPES);
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: [], rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: [LECTURE].concat(TYPES_BON), AS: [LECTURE], CADRE: [LECTURE].concat(TYPES_BON), MEDECIN: MED, MEDECIN_CHEF_SERVICE: MED, MEDECIN_CHEF_POLE: MED },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: MODULE, rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.observations : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) { var sv = e && e.data && e.data.service; return sv ? [sv] : []; }
  var contrat = {
    id: MODULE,
    libelle: 'Observations médicales',
    version: '0.1.0',
    dessin: ['M6 3h9l4 4v14H6z', 'M15 3v4h4', 'M12.5 10v6', 'M9.5 13h6'], theme: 'soins',
    groupes: [{ groupe: 'patient', rang: 3, libelle: 'Observations médicales', onglets: ['patient', 'somatique', 'journal'] }, { groupe: 'unite', rang: 4, libelle: 'Bons somatiques', onglets: ['bons'] }],
    icone: 'OM',
    acces: ACCES,
    droits: D,
    clesBrisDeGlace: true,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, services: cibles, reduire: reduire, controler: controler, sansAnnulation: TYPES },
    reglages: { defaut: {}, groupes: [], exclus: [], cadre: { observations: T.controlerReglage } },
    vues: { onglets: [{ code: 'patient', libelle: 'Observations' }, { code: 'somatique', libelle: 'Suivi somatique', visible: bonsOuverts }, { code: 'bons', libelle: 'Bons somatiques', visible: bonsOuverts }] },
    avis: [{ code: FONCTION, libelle: 'Observations médicales, suivi et bons somatiques', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], masquerModule: true,
      description: 'Données de santé rattachées au séjour : observations écrites par les médecins, antécédents et avis somatiques, demandes d’examen émises par les soignants et leur conclusion. Accès réglé par rôle, avec les limites communes (patients présents, bris de glace). Une observation venant d’un tiers est marquée et exclue de l’export du droit d’accès ; une observation réservée au pôle est masquée à l’écran hors du pôle de rédaction, sans chiffrement distinct. Le dossier patient informatisé reste la référence : risque de double saisie à examiner avec la direction des soins et la commission médicale. Un bon somatique ne remplace pas l’appel au médecin de garde. Désactivé : module masqué, données conservées.',
      ou: 'Administration → Observations médicales ; Rôles et accès' }],
    migrations: [],
    formulaires: [{ nom: 'observations.bon', version: 1, libelle: 'Bon somatique', niveau: 'clinique', champs: [{ cle: 'patient', libelle: 'Patient' }, { cle: 'transmission', libelle: 'Transmission d’origine' }, { cle: 'cible', libelle: 'Cible' }, { cle: 'texte', libelle: 'Observation' }] }],
    fournitures: [
      { nom: 'observations.aReprendre', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Observations et bons à reporter dans le DPI après un incident', champs: ['id', 'patientId', 'qui', 'type', 'groupe', 'libelle', 'detail', 'heure', 'le', 'par', 'nom'], lire: aReprendre },
      { nom: 'observations.deTransmission', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Bons somatiques émis depuis une transmission ciblée', champs: ['id', 'transmission', 'motif', 'delai', 'statut'], lire: deTransmission }],
    besoins: [{ fourniture: 'prescriptions.changements', version: 1, obligatoire: false }]
  };
  registre.declarer(contrat);
  return { long: long, date: date, dateHeure: dateHeure, contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, LECTURE: LECTURE, FONCTION: FONCTION, NATURES: NATURES, EXAMEN_ENTREE: EXAMEN_ENTREE, MOTIFS_BON: MOTIFS_BON, DELAIS: DELAIS, STATUTS: STATUTS, MOTIFS: MOTIFS, PATIENT: PATIENT, MOTIFS_ANNULATION: MOTIFS_ANNULATION, DEFAUT: DEFAUT,
    options: options, bonsOuverts: bonsOuverts, fonctionActive: fonctionActive, reduire: reduire, dePatient: dePatient, bonsDe: bonsDe, statut: statut, enAttente: enAttente, parUrgence: parUrgence, delai: delai, somatique: somatique, regrouper: regrouper, peutMedecin: peutMedecin, peut: peut, controler: controler, deTransmission: deTransmission, aReprendre: aReprendre };
});
