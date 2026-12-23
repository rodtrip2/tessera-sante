// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Prescriptions et surveillance — contrat déclaré au registre des modules (0.132.0, premier lot du report de la
 * maquette ; décisions du porteur des 19 au 22 décembre 2026).
 *
 * Ce lot : les listes (listes-soins.js) et l'ordonnance du patient, rattachée au séjour. Trois catégories séparées :
 * traitements (médicament ou perfusion), soins et surveillances, examens. Plan de soins, administrations et lecture des
 * changements (0.133.0) : logique dans plan-soins.js, droits et contrat ici.
 *
 * Qui prescrit :
 *   - prescription médicale : le médecin seul, avec son compte. Un rôle fourni non médical (IDE, AS, cadre…) ne peut pas
 *     la recevoir, même si l'accès lui est coché ; un rôle créé par l'établissement le peut (interne, par exemple) ;
 *   - IDE : soins, surveillances et examens que la liste lui ouvre, traitements marqués « liste IDE », et prescriptions
 *     en application d'un protocole (référence citée) ;
 *   - AS : soins et surveillances que la liste leur ouvre.
 * Une prescription n'est jamais effacée : modification (versions gardées), suspension, reprise, arrêt.
 *
 * Aucun contrôle de dose, aucune alerte d'interaction, aucune dose proposée selon le patient : ce serait un dispositif
 * médical. Le débit d'une perfusion est une simple conversion de ce qui est prescrit, formule affichée. Données
 * cliniques : fonction « prescriptions » de l'onglet Validations, livrée désactivée ; le dossier patient informatisé
 * (DPI) reste la référence. Limites d'accès communes : patients présents, bris de glace (acces-clinique.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'), require('./listes-soins.js'), require('./plan-soins.js'), require('./pancarte.js'));
  else (root.SIC = root.SIC || {}).prescriptions = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules, root.SIC.listesSoins, root.SIC.planSoins, root.SIC.pancarte);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre, L, PS, PA) {
  'use strict';

  var TYPES_PATIENT = ['PRESCRIPTION', 'PRESCRIPTION_MODIFICATION', 'PRESCRIPTION_ETAT'];
  // Plan de soins (0.133.0)
  var TYPES_PLAN = ['ADMINISTRATION', 'ADMINISTRATION_CORRECTION', 'ADMINISTRATION_SIGNALEMENT', 'ADMINISTRATION_DEPLACEMENT'], TYPE_LECTURE = 'PRESCRIPTION_LECTURE';
  // Pancarte (0.134.0) : une mesure peut valider en même temps le soin prévu (`prises`, comme une administration)
  var TYPES_MESURE = ['MESURE', 'MESURE_CORRECTION'];
  // Plan imprimé (0.135.0) : trace de l'impression, sans contenu
  var IMPRESSION = 'PRESCRIPTIONS_IMPRESSION';
  var TYPES = TYPES_PATIENT.concat(TYPES_PLAN, TYPES_MESURE, [TYPE_LECTURE, 'PRESCRIPTIONS_LISTE', IMPRESSION]);
  // Repères de droits (jamais écrits) : accès réglés rôle par rôle
  var LECTURE = 'PRESCRIPTIONS_LECTURE', MEDECIN = 'PRESCRIPTIONS_MEDECIN', IDE = 'PRESCRIPTIONS_IDE', AS = 'PRESCRIPTIONS_AS', ADMINISTRER = 'PRESCRIPTIONS_ADMINISTRER';
  var ROLES_MEDECIN = ['MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'];
  var FONCTION = 'prescriptions';

  var CATEGORIES = [{ code: 'traitement', libelle: 'Traitements', un: 'Traitement', listes: ['traitements'] },
    { code: 'soin', libelle: 'Soins et surveillances', un: 'Soin ou surveillance', listes: ['soins', 'surveillances'] },
    { code: 'examen', libelle: 'Examens', un: 'Examen', listes: ['examens'] }];
  var ORIGINES = { medicale: 'Prescription médicale', propre: 'Rôle propre', liste: 'Produit de la liste IDE', protocole: 'Application d’un protocole' };
  var STATUTS = { cours: 'En cours', avenir: 'À venir', suspendue: 'Suspendue', terminee: 'Terminée', arretee: 'Arrêtée' };
  var RYTHMES = [{ code: 'heures', libelle: 'À heures fixes, chaque jour' }, { code: 'toutes', libelle: 'Toutes les X heures' }, { code: 'jours', libelle: 'Tous les X jours' }, { code: 'une', libelle: 'Une seule fois' }, { code: 'besoin', libelle: 'Si besoin' }, { code: 'continu', libelle: 'En continu' }];
  var MOMENTS = [{ libelle: 'Matin', heure: '08:00' }, { libelle: 'Midi', heure: '12:00' }, { libelle: 'Soir', heure: '18:00' }, { libelle: 'Coucher', heure: '22:00' }];
  var MODES_DEBIT = [{ code: 'debit', libelle: 'Débit (ml/h)' }, { code: '24h', libelle: 'Volume sur 24 h (ml)' }, { code: 'duree', libelle: 'Durée d’une poche (h)' }];
  var MOTIF_H = /^([01]\d|2[0-3]):[0-5]\d$/;

  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function long(v, n) { return String(v == null ? '' : v).slice(0, n || 1000).trim(); }
  /** Nombre écrit à la française (« 2,5 ») ; NaN si ce n'est pas un nombre. */
  function nombre(v) { var s = String(v == null ? '' : v).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; }
  function fr(n, d) { return n.toLocaleString('fr-FR', { maximumFractionDigits: d === undefined ? 2 : d }); }
  var local = PS.local, dateHeure = PS.dateHeure;
  function libDate(v) { return v ? v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) + ' à ' + v.slice(11, 16) : ''; }

  // ------------------------------------------------------------ Réglages
  // Règle générale du porteur (21 décembre 2026) : un champ obligatoire qu'aucun texte n'impose peut être rendu facultatif
  var CHAMPS_OBLIGATOIRES = [
    { code: 'indication', libelle: 'Indication d’un traitement « si besoin »', defaut: true },
    { code: 'protocole', libelle: 'Référence du protocole appliqué', defaut: true },
    { code: 'motifArret', libelle: 'Motif d’une suspension ou d’un arrêt', defaut: false },
    { code: 'motifNonAdm', libelle: 'Motif d’une non-administration', defaut: true },
    { code: 'motifDeplacement', libelle: 'Motif du déplacement d’une prise', defaut: true },
    { code: 'justificationDose', libelle: 'Justification d’une quantité donnée différente de la prescription', defaut: true },
    { code: 'mesureSoin', libelle: 'Au moins une mesure pour valider une surveillance reliée à la pancarte', defaut: true },
    { code: 'lieuPa', libelle: 'Lieu de prise de la pression artérielle', defaut: false },
    { code: 'lieuTemp', libelle: 'Lieu de prise de la température', defaut: false }
  ];
  /** Réglages lus et validés (`config.prescriptions` = { obligatoires: { code: vrai ou faux } }). */
  function options(config) {
    var v = config && config.prescriptions, o = v && typeof v === 'object' && v.obligatoires && typeof v.obligatoires === 'object' ? v.obligatoires : {}, r = {};
    CHAMPS_OBLIGATOIRES.forEach(function (c) { r[c.code] = typeof o[c.code] === 'boolean' ? o[c.code] : c.defaut; });
    return { obligatoires: r };
  }

  // ------------------------------------------------------------ Contenu d'une prescription
  function lireRythme(r) {
    r = r && typeof r === 'object' ? r : {};
    var x = { type: RYTHMES.some(function (y) { return y.code === r.type; }) ? r.type : '' }, h = {};
    (Array.isArray(r.heures) ? r.heures : []).forEach(function (y) { if (MOTIF_H.test(String(y))) h[y] = 1; });
    if (x.type === 'heures' || x.type === 'jours') x.heures = Object.keys(h).sort().slice(0, 24);
    if (x.type === 'toutes' || x.type === 'jours') x.intervalle = nombre(r.intervalle);
    if (x.type === 'besoin') { x.indication = texte(r.indication, 300); x.minimum = nombre(r.minimum) || 0; x.maximum = nombre(r.maximum) || 0; }
    return x;
  }
  function lirePerfusion(p) {
    if (!p || typeof p !== 'object') return null;
    return { poche: nombre(p.poche), mode: MODES_DEBIT.some(function (m) { return m.code === p.mode; }) ? p.mode : 'debit', valeur: nombre(p.valeur), materiel: p.materiel === 'pompe' ? 'pompe' : 'gravite',
      gouttes: +p.gouttes === 60 ? 60 : 20, ajouts: texte(p.ajouts, 300) };
  }
  /** Champs d'une prescription, nettoyés (création et modification). */
  function lire(d) {
    var cat = CATEGORIES.some(function (c) { return c.code === d.categorie; }) ? d.categorie : '', perf = cat === 'traitement' ? lirePerfusion(d.perfusion) : null;
    var x = { categorie: cat, liste: L.liste(d.liste) ? d.liste : '', element: L.cleCode(d.element), libelle: texte(d.libelle, 200), origine: ORIGINES[d.origine] ? d.origine : 'medicale', protocole: texte(d.protocole, 160),
      rythme: lireRythme(d.rythme), debut: dateHeure(d.debut), fin: dateHeure(d.fin), consigne: long(d.consigne, 1000) };
    if (cat === 'traitement') { x.dosage = texte(d.dosage, 160); x.voie = L.voie(d.voie) ? d.voie : ''; x.quantite = texte(d.quantite, 12); x.unite = texte(d.unite, 30); x.ecraser = d.ecraser === true; x.stupefiant = d.stupefiant === true; if (perf) x.perfusion = perf; }
    if (cat === 'soin') { x.mesures = PA.codes(d.mesures); x.seuils = PA.lireSeuils(d.seuils, x.mesures); x.appel = texte(d.appel, 300); x.dm = (Array.isArray(d.dm) ? d.dm : []).map(function (y) { return y && L.cleCode(y.code) ? { code: L.cleCode(y.code), libelle: texte(y.libelle, 200) } : null; }).filter(Boolean).slice(0, 30); }
    if (cat === 'examen') { x.precision = texte(d.precision, 300); x.jeun = d.jeun === true; }
    return x;
  }

  // ------------------------------------------------------------ Conversions d'une perfusion (formules affichées, aucune dose calculée)
  /**
   * Débit prescrit converti : { mlh, ml24, dureePoche, gouttes, formule } ; null si la saisie est incomplète.
   * Gouttes par minute = ml/h × gouttes par ml du perfuseur ÷ 60.
   */
  function debit(p) {
    if (!p || !(p.valeur > 0) || !(p.poche > 0)) return null;
    var mlh = p.mode === '24h' ? p.valeur / 24 : p.mode === 'duree' ? p.poche / p.valeur : p.valeur, g = p.materiel === 'gravite' ? Math.round(mlh * p.gouttes / 60) : null;
    var base = p.mode === '24h' ? fr(p.valeur) + ' ml ÷ 24 h = ' : p.mode === 'duree' ? fr(p.poche) + ' ml ÷ ' + fr(p.valeur) + ' h = ' : '';
    return { mlh: mlh, ml24: mlh * 24, dureePoche: p.poche / mlh, gouttes: g,
      formule: base + fr(mlh, 1) + ' ml/h' + (g === null ? ', à régler sur la pompe' : ' ; ' + fr(mlh, 1) + ' × ' + p.gouttes + ' ÷ 60 = ' + g + ' gouttes/min') + ' ; ' + fr(mlh * 24, 0) + ' ml sur 24 h ; une poche de ' + fr(p.poche) + ' ml dure ' + duree(p.poche / mlh) };
  }
  function duree(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); }

  // ------------------------------------------------------------ Libellés
  /** Unité au pluriel à partir de 2 (« 25 gouttes », « 1,5 sachet ») ; les abréviations ne changent pas. */
  function accorder(q, u) {
    if (!(nombre(q) >= 2)) return u;
    if (['gélule', 'goutte', 'sachet', 'patch', 'bouffée', 'ampoule', 'injection', 'unidose', 'suppositoire'].indexOf(u) >= 0) return u + 's';
    return u.replace(/^cuillère (?=à )/, 'cuillères ');
  }
  function libRythme(r) {
    if (!r) return '';
    if (r.type === 'heures') return 'chaque jour à ' + (r.heures || []).join(', ');
    if (r.type === 'toutes') return r.intervalle === 1 ? 'toutes les heures' : 'toutes les ' + fr(r.intervalle) + ' h';
    if (r.type === 'jours') return (r.intervalle === 1 ? 'chaque jour' : 'tous les ' + fr(r.intervalle) + ' jours') + (r.heures && r.heures.length ? ' à ' + r.heures.join(', ') : '');
    if (r.type === 'une') return 'une seule fois';
    if (r.type === 'besoin') return 'si besoin' + (r.indication ? ' : ' + r.indication : '') + (r.minimum ? ' ; au moins ' + fr(r.minimum) + ' h entre deux prises' : '') + (r.maximum ? ' ; ' + fr(r.maximum) + ' prises au plus sur 24 h' : '');
    if (r.type === 'continu') return 'en continu';
    return '';
  }
  /** Ce qui est prescrit, en une phrase : dose, voie, rythme ; `u` : unités d'affichage des seuils (pancarte). */
  function resume(p, u) {
    var l = [];
    if (p.categorie === 'traitement') {
      if (p.perfusion) { var d = debit(p.perfusion); l.push('poche de ' + fr(p.perfusion.poche) + ' ml', d ? fr(d.mlh, 1) + ' ml/h' + (d.gouttes === null ? '' : ' (' + d.gouttes + ' gouttes/min)') : ''); if (p.perfusion.ajouts) l.push('ajouts : ' + p.perfusion.ajouts); }
      else l.push(p.quantite + ' ' + accorder(p.quantite, p.unite));
      if (p.ecraser) l.push('à écraser ou à ouvrir');
    }
    if (p.categorie === 'examen') { if (p.precision) l.push(p.precision); if (p.jeun) l.push('à jeun'); }
    l.push(libRythme(p.rythme));
    if (p.categorie === 'soin' && p.dm && p.dm.length) l.push('dispositifs : ' + p.dm.map(function (x) { return x.libelle; }).join(', '));
    var appel = [PA.libSeuils(p.seuils, u), p.appel].filter(Boolean).join(' ; ');
    if (appel) l.push('appeler le médecin si ' + appel);
    return l.filter(Boolean).join(' · ');
  }
  /** Statut à un moment donné ; une prescription « une seule fois » reste en cours jusqu'à sa fin, son arrêt ou son administration. */
  function statut(p, ms) {
    var m = local(ms);
    if (p.arret) return 'arretee';
    if (p.fin && p.fin <= m) return 'terminee';
    if (p.faite) return 'terminee';
    if (p.suspension) return 'suspendue';
    return p.debut > m ? 'avenir' : 'cours';
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function appliquer(st, e) {
    var d = e.data || {}, p;
    if (TYPES_PLAN.indexOf(e.type) >= 0 || e.type === TYPE_LECTURE) { PS.appliquer(st.plan, st.prescriptions, e); return; }
    if (TYPES_MESURE.indexOf(e.type) >= 0) {
      PA.appliquer(st.mesures, st.prescriptions, e);
      if (e.type === 'MESURE' && Array.isArray(d.prises) && st.mesures[d.id] && st.mesures[d.id].evt === e.id) PS.appliquer(st.plan, st.prescriptions, Object.assign({}, e, { type: 'ADMINISTRATION' }));
      return;
    }
    if (e.type === 'PRESCRIPTIONS_LISTE') { L.appliquer(st.listes, d, e.at, e.by); return; }
    if (e.type === 'PRESCRIPTION') {
      if (!d.id || !d.patientId || !d.sejour || st.prescriptions[d.id]) return;
      st.prescriptions[d.id] = Object.assign(lire(d), { id: d.id, saisie: e.id, patientId: d.patientId, sejour: d.sejour, service: d.service || '', qui: texte(d.qui, 10), le: e.at, par: e.by, nom: texte(d.nom, 80), transmission: texte(d.transmission, 80), versions: [], etats: [], suspension: null, arret: null });
      return;
    }
    p = st.prescriptions[d.id];
    if (!p || p.patientId !== d.patientId || (d.saisie && d.saisie !== p.saisie)) return;
    if (e.type === 'PRESCRIPTION_MODIFICATION' && !p.arret) {
      // L'élément, la catégorie et l'origine ne changent pas : un autre produit est une autre prescription
      var x = lire(Object.assign({}, d, { categorie: p.categorie, liste: p.liste, element: p.element, libelle: p.libelle, origine: p.origine, stupefiant: p.stupefiant }));
      p.versions.push({ resume: resume(p), brut: p.seuils && p.seuils.gly ? { categorie: p.categorie, rythme: p.rythme, dm: p.dm, seuils: p.seuils, appel: p.appel } : undefined, rythme: p.rythme, perfusion: p.perfusion, dosage: p.dosage || '', voie: p.voie || '', consigne: p.consigne, debut: p.debut, fin: p.fin, le: p.modifieLe || p.le, par: p.modifiePar || p.par, nom: p.modifieNom || p.nom });
      Object.keys(x).forEach(function (k) { p[k] = x[k]; });
      if (!x.perfusion) delete p.perfusion;
      p.modifieLe = e.at; p.modifiePar = e.by; p.modifieNom = texte(d.nom, 80);
    }
    if (e.type === 'PRESCRIPTION_ETAT') {
      var t = { etat: d.etat, motif: texte(d.motif, 300), le: e.at, par: e.by, nom: texte(d.nom, 80) };
      if (p.arret) return;
      if (d.etat === 'arretee') p.arret = t;
      else if (d.etat === 'suspendue' && !p.suspension) p.suspension = t;
      else if (d.etat === 'reprise' && p.suspension) p.suspension = null;
      else return;
      p.etats.push(t);
    }
  }
  function reduire(evts) { return N.reduire(evts, { cle: 'prescriptions', etat: function () { return { listes: L.etatInitial(), prescriptions: {}, plan: PS.etatInitial(), mesures: PA.etatInitial() }; }, appliquer: appliquer }); }

  /** Prescriptions d'un patient (`ids` : sa fiche et celles qui ont été fusionnées avec elle), les plus récentes d'abord. */
  function dePatient(st, ids, sejour) {
    ids = [].concat(ids);
    return Object.keys((st && st.prescriptions) || {}).map(function (k) { return st.prescriptions[k]; }).filter(function (p) { return ids.indexOf(p.patientId) >= 0 && (!sejour || p.sejour === sejour); })
      .sort(function (a, b) { return String(b.le).localeCompare(String(a.le)); });
  }

  // ------------------------------------------------------------ Droits
  function fonctionActive(config) { var V = (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; return !V || !config || V.actif(config, FONCTION); }
  /** Rôles qui peuvent porter une prescription médicale : médecins, ou rôles créés par l'établissement. */
  function peutMedecin(roles, config) { return D.peut((roles || []).filter(function (r) { return ROLES_MEDECIN.indexOf(r) >= 0 || (r !== 'ADMIN' && M.ROLES_FOURNIS.indexOf(r) < 0); }), MEDECIN, config); }
  /**
   * Origines ouvertes à l'agent pour un élément d'une liste (null : élément hors liste, réservé au médecin).
   * Le médecin prescrit toujours médicalement ; l'IDE et l'AS seulement ce que la liste leur ouvre.
   */
  function origines(roles, config, codeListe, e) {
    if (peutMedecin(roles, config)) return ['medicale'];
    var ide = D.peut(roles, IDE, config), as = D.peut(roles, AS, config), r = [];
    if (!e) return r;
    if (codeListe === 'traitements') { if (ide && e.ide) r.push('liste'); if (ide) r.push('protocole'); }
    if (codeListe === 'soins' || codeListe === 'surveillances') { if ((ide && e.qui !== 'med') || (as && e.qui === 'as')) r.push('propre'); if (ide && e.qui === 'med') r.push('protocole'); }
    if (codeListe === 'examens' && ide) { if (e.qui === 'ide') r.push('propre'); if (e.qui !== 'med') r.push('protocole'); }
    return r;
  }
  function peutPrescrire(roles, config) { return peutMedecin(roles, config) || D.peut(roles, IDE, config) || D.peut(roles, AS, config); }
  /** Valider une prise ou un soin : l'infirmier (accès « administrer »), l'aide-soignant pour les soins que la liste lui ouvre. */
  function peutAdministrer(p, roles, config) { return D.peut(roles, ADMINISTRER, config) || (D.peut(roles, AS, config) && p.categorie === 'soin' && p.qui === 'as'); }
  /** Agents à qui la lecture des changements de traitement est demandée. */
  function doitLire(roles, config) { return D.peut(roles, ADMINISTRER, config); }
  /** Modifier, suspendre, reprendre ou arrêter : le médecin toujours ; sinon l'agent qui aurait pu la créer, jamais une prescription médicale. */
  function peutAgir(p, roles, config) {
    if (peutMedecin(roles, config)) return true;
    if (p.origine === 'medicale') return false;
    return D.peut(roles, IDE, config) || (D.peut(roles, AS, config) && p.origine === 'propre' && p.qui === 'as');
  }

  /**
   * Même règle à la lecture du journal qu'à l'écriture : une prescription médicale, sa modification ou son arrêt écrits
   * par un agent qui n'en avait pas le droit ne sont pas appliqués. `trouver(id)` rend une saisie du journal.
   */
  function droitSaisie(type, d, roles, config, trouver) {
    if (TYPES_MESURE.indexOf(type) >= 0 && (type !== 'MESURE' || !d.prises)) return true;
    if (TYPES_PLAN.indexOf(type) >= 0 || type === 'MESURE') {
      var l = type === 'ADMINISTRATION' || type === 'MESURE' ? d.prises : [d];
      return Array.isArray(l) && l.every(function (x) { var e = x && trouver(x.saisie); return !!e && e.type === 'PRESCRIPTION' && !!e.data && e.data.id === x.rx && peutAdministrer(e.data, roles, config); });
    }
    if (TYPES_PATIENT.indexOf(type) < 0) return true;
    var p = d;
    if (type !== 'PRESCRIPTION') { var e = trouver(d.saisie); p = e && e.type === 'PRESCRIPTION' && e.data && e.data.id === d.id ? e.data : null; }
    if (!p) return false;
    return (ORIGINES[p.origine] && p.origine !== 'medicale') ? peutPrescrire(roles, config) : peutMedecin(roles, config);
  }

  // ------------------------------------------------------------ Contrôles
  function controlerContenu(x, o) {
    var r = x.rythme;
    if (!x.debut) throw new Error('Indiquez la date et l’heure de début.');
    if (x.fin && x.fin <= x.debut) throw new Error('La fin est avant le début.');
    if (!r.type) throw new Error('Choisissez le rythme.');
    if (r.type === 'heures' && !r.heures.length) throw new Error('Indiquez au moins une heure.');
    if (r.type === 'toutes' && !(r.intervalle >= 1 && r.intervalle <= 72 && r.intervalle % 1 === 0)) throw new Error('Toutes les X heures : un nombre entier de 1 à 72.');
    if (r.type === 'jours' && !(r.intervalle >= 1 && r.intervalle <= 366 && r.intervalle % 1 === 0)) throw new Error('Tous les X jours : un nombre entier de 1 à 366.');
    if (r.type === 'besoin' && o.obligatoires.indication && !r.indication) throw new Error('Si besoin : précisez l’indication.');
    if (r.type === 'continu' && !x.perfusion && !(x.categorie === 'traitement' && x.voie === 'O2')) throw new Error('« En continu » est réservé aux perfusions et à l’oxygène.');
    if (x.categorie !== 'traitement') return;
    if (!x.voie) throw new Error('Choisissez la voie d’administration.');
    if (x.perfusion) {
      if (L.voie(x.voie).famille !== 'perfusion') throw new Error('Une perfusion demande une voie de perfusion.');
      if (!(x.perfusion.poche > 0)) throw new Error('Indiquez le volume de la poche (ml).');
      if (!(x.perfusion.valeur > 0)) throw new Error('Indiquez le débit de la perfusion.');
    } else {
      if (!(nombre(x.quantite) > 0)) throw new Error('Indiquez la quantité par prise (un nombre).');
      if (!x.unite) throw new Error('Indiquez l’unité.');
    }
  }
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = ctx && ctx.compte, roles = (c && c.roles) || [], st = (ctx && ctx.etat) || { listes: {}, prescriptions: {} }, o = options(cfg);
    if (type === 'PRESCRIPTIONS_LISTE') {
      // Préparées même si la fonction est encore désactivée (l'établissement importe ses listes avant de l'activer)
      if (!d.service) throw new Error('Portée de la liste manquante.');
      if (d.service === '*' && roles.indexOf('ADMIN') < 0) throw new Error('La liste de l’établissement est réservée à l’administrateur ; vous pouvez compléter celle de votre service.');
      if (d.service !== '*' && roles.indexOf('ADMIN') < 0 && c && (c.services || []).indexOf(d.service) < 0) throw new Error('Vous ne gérez pas la liste de ce service.');
      L.controler(st.listes, d);
      return;
    }
    if (!fonctionActive(cfg)) throw new Error('Prescriptions et surveillance : fonction désactivée par l’établissement (onglet « Validations »).');
    if (type === IMPRESSION) {
      if (!D.peut(roles, IMPRESSION, cfg)) throw new Error('Votre rôle ne permet pas d’imprimer le plan de soins.');
      if (!d.service || !Array.isArray(d.patients) || !d.patients.length) throw new Error('Aucun plan à imprimer.');
      return;
    }
    if (TYPES_MESURE.indexOf(type) >= 0) {
      if (!D.peut(roles, type, cfg)) throw new Error('Votre rôle ne permet pas de saisir des mesures.');
      PA.controler(type, d, { st: st.mesures || {}, prescriptions: st.prescriptions, agent: c && c.id, maintenant: (ctx && ctx.maintenant) || Date.now(), o: PA.options(cfg, d.service), obligatoires: o.obligatoires });
      if (type !== 'MESURE' || !d.prises) return;
      if (!Array.isArray(d.prises) || !d.prises.every(function (x) { var y = x && st.prescriptions[x.rx]; return y && x.heure === d.heure && PA.mesuresDe(y).some(function (k) { return PA.nombre(d.valeurs[k]) >= 0; }); })) throw new Error('Le soin validé ne correspond pas aux mesures saisies.');
      controler('ADMINISTRATION', d, ctx);
      return;
    }
    if (TYPES_PLAN.indexOf(type) >= 0 || type === TYPE_LECTURE) {
      if (!d.patientId) throw new Error('Patient manquant.');
      if (type === TYPE_LECTURE && !doitLire(roles, cfg)) throw new Error('La lecture des changements est demandée aux agents qui administrent les traitements.');
      PS.controler(type, d, { st: st.plan || PS.etatInitial(), prescriptions: st.prescriptions, agent: c && c.id, maintenant: (ctx && ctx.maintenant) || Date.now(), o: PS.options(cfg, d.service), obligatoires: o.obligatoires, peut: function (x) { return peutAdministrer(x, roles, cfg); } });
      return;
    }
    if (!d.patientId || !d.sejour || !d.id) throw new Error('Patient ou séjour manquant.');
    var p = st.prescriptions[d.id];
    if (type === 'PRESCRIPTION') {
      if (p) throw new Error('Prescription déjà enregistrée.');
      var x = lire(d), cat = CATEGORIES.filter(function (k) { return k.code === x.categorie; })[0], e = null;
      if (!cat) throw new Error('Choisissez la catégorie.');
      if (!x.libelle) throw new Error('Choisissez ce que vous prescrivez.');
      if (x.element) {
        if (cat.listes.indexOf(x.liste) < 0) throw new Error('« ' + x.libelle + ' » n’appartient pas à une liste de cette catégorie.');
        e = L.trouver(st.listes, x.liste, d.service, x.element);
        if (!e) throw new Error('« ' + x.libelle + ' » n’est plus dans la liste : choisissez-le à nouveau.');
        if (x.libelle !== e[L.liste(x.liste).nom]) throw new Error('Le libellé ne correspond pas à la liste.');
        if (x.categorie === 'traitement') {
          if (e.voies.length && e.voies.indexOf(x.voie) < 0) throw new Error('Voie non prévue pour ce traitement : ' + e.voies.map(function (v) { return L.voie(v).libelle; }).join(', ') + '.');
          if (x.ecraser && e.entier) throw new Error('Ce traitement ne doit être ni écrasé ni ouvert.');
        }
      }
      if (origines(roles, cfg, x.liste, e).indexOf(x.origine) < 0) throw new Error(peutPrescrire(roles, cfg) ? 'Cette prescription est réservée au médecin.' : 'Votre rôle ne permet pas de prescrire.');
      if (x.origine === 'protocole' && o.obligatoires.protocole && !x.protocole) throw new Error('Indiquez la référence du protocole appliqué.');
      controlerContenu(x, o);
      return;
    }
    if (!p || p.patientId !== d.patientId) throw new Error('Prescription introuvable.');
    if (d.saisie !== p.saisie) throw new Error('Prescription introuvable.');
    if (p.arret) throw new Error('Cette prescription est arrêtée : faites-en une nouvelle.');
    if (!peutAgir(p, roles, cfg)) throw new Error(p.origine === 'medicale' ? 'Seul un médecin modifie, suspend ou arrête une prescription médicale.' : 'Votre rôle ne permet pas de modifier cette prescription.');
    if (type === 'PRESCRIPTION_MODIFICATION') {
      var y = lire(Object.assign({}, d, { categorie: p.categorie, liste: p.liste, element: p.element, libelle: p.libelle, origine: p.origine }));
      var el = p.element ? L.trouver(st.listes, p.liste, p.service, p.element) : null;
      if (p.categorie === 'traitement' && el) {
        if (el.voies.length && el.voies.indexOf(y.voie) < 0) throw new Error('Voie non prévue pour ce traitement : ' + el.voies.map(function (v) { return L.voie(v).libelle; }).join(', ') + '.');
        if (y.ecraser && el.entier) throw new Error('Ce traitement ne doit être ni écrasé ni ouvert.');
      }
      if (y.origine === 'protocole' && o.obligatoires.protocole && !y.protocole) throw new Error('Indiquez la référence du protocole appliqué.');
      controlerContenu(y, o);
    }
    if (type === 'PRESCRIPTION_ETAT') {
      if (['suspendue', 'reprise', 'arretee'].indexOf(d.etat) < 0) throw new Error('Changement inconnu.');
      if (d.etat === 'suspendue' && p.suspension) throw new Error('Prescription déjà suspendue.');
      if (d.etat === 'reprise' && !p.suspension) throw new Error('Cette prescription n’est pas suspendue.');
      if (d.etat !== 'reprise' && o.obligatoires.motifArret && !texte(d.motif)) throw new Error('Indiquez le motif.');
    }
  }

  // ------------------------------------------------------------ Reprise dans le DPI après un incident (module Secours, 0.135.0)
  /**
   * Ce qui a été saisi dans un service pendant un incident : `o` = { service, debut (heure locale), fin (date ISO ; vide :
   * incident en cours) }. Une prescription est un élément, avec ses changements ; chaque administration et chaque mesure
   * aussi. L'identifiant change avec la saisie : ce qui est corrigé ensuite est à reprendre de nouveau.
   */
  function aReprendre(st, o) {
    var de = new Date(PS.ms(o.debut)).toISOString(), a = o.fin || '9999', finLocale = o.fin ? local(PS.ms(o.fin)) : '9999', r = [];
    function dans(le) { return le >= de && le <= a; }
    function soin(p, x, id, type, libelle, detail) {
      var chg = (x.corrections || []).concat(x.signalements || []);
      if (!(dans(x.le) || (x.heure >= o.debut && x.heure <= finLocale) || chg.some(function (c) { return dans(c.le); }))) return;
      r.push({ id: id + ':' + x.id + ':' + chg.length, patientId: x.patientId, qui: 'soin', type: type, groupe: true, libelle: libelle, detail: detail, heure: x.heure, le: x.le, par: x.par, nom: x.nom });
    }
    Object.keys(st.prescriptions || {}).forEach(function (k) {
      var p = st.prescriptions[k], l = [{ le: p.le, t: 'nouvelle' }];
      if (p.service !== o.service) return;
      p.versions.slice(1).concat(p.modifieLe ? [{ le: p.modifieLe }] : []).forEach(function (v) { l.push({ le: v.le, t: 'modifiée' }); });
      p.etats.forEach(function (e) { l.push({ le: e.le, t: { suspendue: 'suspendue', reprise: 'reprise', arretee: 'arrêtée' }[e.etat] + (e.motif ? ' (' + e.motif + ')' : '') }); });
      l = l.filter(function (x) { return dans(x.le); });
      if (l.length) r.push({ id: 'rx:' + p.id + ':' + l[l.length - 1].le, patientId: p.patientId, qui: p.origine === 'medicale' ? 'med' : 'soin', type: 'Prescription', groupe: false, libelle: [p.libelle, p.dosage].filter(Boolean).join(' ') + ' : ' + l.map(function (x) { return x.t; }).join(', '),
        detail: resume(p) + (p.consigne ? ' · consigne : ' + p.consigne : '') + (p.protocole ? ' · protocole : ' + p.protocole : ''), heure: local(PS.ms(l[l.length - 1].le)), le: l[l.length - 1].le, par: p.modifiePar || p.par, nom: p.modifieNom || p.nom });
      ((st.plan && st.plan.parRx[p.id]) || []).forEach(function (x) {
        soin(p, x, 'adm', 'Administrations et soins', [p.libelle, p.dosage].filter(Boolean).join(' '), PS.ETATS[x.etat].toLowerCase() + (x.quantite ? ', ' + x.quantite + ' ' + accorder(x.quantite, x.unite) : '') + (x.motif ? ' : ' + x.motif : '') +
          x.signalements.map(function (g) { return ' ; ' + (PS.PROBLEMES.filter(function (y) { return y.code === g.probleme; })[0] || {}).libelle; }).join('') + (x.note ? ' ; note : ' + x.note : ''));
      });
    });
    Object.keys(st.mesures || {}).forEach(function (k) {
      var m = st.mesures[k];
      if (m.service !== o.service || (m.retiree && !(o.fin && m.corrections.some(function (c) { return c.le > o.fin; })))) return;
      soin(null, m, 'mes', 'Mesures', PA.libValeurs(m), (m.retiree ? 'mesure retirée depuis' : '') + (m.note ? 'note : ' + m.note : ''));
    });
    return r;
  }

  /** Soins et surveillances du rôle propre d'un service, sans donnée de patient : actions proposées dans une transmission (0.141.0). */
  function soinsPropres(st, o) {
    var r = [];
    ['soins', 'surveillances'].forEach(function (l) { L.elements((st && st.listes) || {}, l, (o && o.service) || '').forEach(function (e) { if (e.qui !== 'med') r.push({ liste: l, code: e.code, libelle: e.libelle, qui: e.qui }); }); });
    return r;
  }
  /** Soins prescrits depuis des transmissions ciblées (`o.transmissions` : identifiants), lus par le module Transmissions (0.136.0). */
  function deTransmission(st, o) {
    var l = (o && o.transmissions) || [];
    return Object.keys((st && st.prescriptions) || {}).map(function (k) { return st.prescriptions[k]; }).filter(function (p) { return p.transmission && l.indexOf(p.transmission) >= 0; })
      .map(function (p) { return { id: p.id, transmission: p.transmission, libelle: p.libelle, resume: resume(p), statut: STATUTS[statut(p, (o && o.maintenant) || Date.now())] }; });
  }

  /**
   * Changements des prescriptions médicales d'un patient (`o` : { patients, sejour }), lus par le module Observations
   * médicales (0.139.0) : nouvelle, modifiée, suspendue, reprise, arrêtée, avec le médecin et l'heure.
   */
  function changements(st, o) {
    var r = [];
    dePatient(st, (o && o.patients) || [], o && o.sejour).filter(function (p) { return p.origine === 'medicale'; }).forEach(function (p) {
      var libelle = [p.libelle, p.dosage].filter(Boolean).join(' '), etats = { suspendue: 'suspendue', reprise: 'reprise', arretee: 'arrêtée' };
      function noter(x, quoi, detail) { r.push({ id: p.id, categorie: p.categorie, libelle: libelle, quoi: quoi, detail: detail, le: x.le, par: x.par, nom: x.nom }); }
      // Chaque version gardée est suivie de celle qui l'a remplacée ; la dernière est la prescription elle-même
      var v = p.versions.map(function (x) { return { le: x.le, par: x.par, nom: x.nom, resume: x.resume }; }).concat([{ le: p.modifieLe || p.le, par: p.modifiePar || p.par, nom: p.modifieNom || p.nom, resume: resume(p) }]);
      v.forEach(function (x, i) { noter(x, i ? 'modifiée' : 'nouvelle', i ? 'avant : ' + v[i - 1].resume + ' ; après : ' + x.resume : x.resume); });
      p.etats.forEach(function (x) { noter(x, etats[x.etat], x.motif ? 'motif : ' + x.motif : ''); });
    });
    return r;
  }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'prescriptions.consulter', libelle: 'Consulter les prescriptions et les surveillances', types: [LECTURE, IMPRESSION] },
    { code: 'prescriptions.medecin', libelle: 'Prescrire médicalement (médecins, ou rôle créé par l’établissement : sans effet pour les autres rôles)', types: [LECTURE, IMPRESSION, MEDECIN].concat(TYPES_PATIENT) },
    { code: 'prescriptions.ide', libelle: 'Prescrire ce qui relève du rôle propre infirmier, de la liste IDE ou d’un protocole', types: [LECTURE, IMPRESSION, IDE].concat(TYPES_PATIENT) },
    { code: 'prescriptions.as', libelle: 'Ajouter et valider les soins et surveillances ouverts aux aides-soignants, saisir des mesures', types: [LECTURE, IMPRESSION, AS].concat(TYPES_PATIENT, TYPES_PLAN, TYPES_MESURE) },
    { code: 'prescriptions.administrer', libelle: 'Valider le plan de soins : administrations, soins, examens ; confirmer la lecture des changements de traitement', types: [LECTURE, IMPRESSION, ADMINISTRER, TYPE_LECTURE].concat(TYPES_PLAN, TYPES_MESURE) },
    { code: 'prescriptions.mesures', libelle: 'Saisir des mesures dans la pancarte', types: [LECTURE, IMPRESSION].concat(TYPES_MESURE) },
    { code: 'prescriptions.listes', libelle: 'Compléter les listes pour son service (traitements, dispositifs médicaux, soins, surveillances, examens, protocoles)', types: [LECTURE, IMPRESSION, 'PRESCRIPTIONS_LISTE'] }
  ];
  var MED = [LECTURE, IMPRESSION, MEDECIN].concat(TYPES_PATIENT, TYPES_MESURE);
  var DROITS = { IDE: [LECTURE, IMPRESSION, IDE, ADMINISTRER, TYPE_LECTURE].concat(TYPES_PATIENT, TYPES_PLAN, TYPES_MESURE), AS: [LECTURE, IMPRESSION, AS].concat(TYPES_PATIENT, TYPES_PLAN, TYPES_MESURE), CADRE: [LECTURE, IMPRESSION, 'PRESCRIPTIONS_LISTE'], MEDECIN: MED, MEDECIN_CHEF_SERVICE: MED, MEDECIN_CHEF_POLE: MED };
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, droits: DROITS, acces: ACCES, typesAdmin: ['PRESCRIPTIONS_LISTE'], rolesFournis: M.ROLES_FOURNIS,
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: 'prescriptions', rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.prescriptions : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) { var d = (e && e.data) || {}, p = st && st.prescriptions ? st.prescriptions[d.id] : null, sv = d.service || (p && p.service); return sv && sv !== '*' ? [sv] : []; }
  var contrat = {
    id: 'prescriptions',
    libelle: 'Prescriptions et surveillance',
    version: '0.5.0',
    dessin: ['M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7z', 'M7 10l7 7', 'M19 15v6', 'M16 18h6'], theme: 'soins',
    groupes: [{ groupe: 'patient', rang: 1 }],
    icone: 'PS',
    acces: ACCES,
    droits: D,
    clesBrisDeGlace: true,   // clé remise aussi aux rôles qui peuvent recourir au bris de glace (acces-clinique.js)
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, reduire: reduire, controler: controler, services: cibles,
      // Une prescription s'arrête ou se modifie par ceux qui en ont le droit ; elle ne s'annule pas depuis le journal
      sansAnnulation: TYPES_PATIENT.concat(TYPES_PLAN, TYPES_MESURE, [TYPE_LECTURE, IMPRESSION]), droitSaisie: droitSaisie },
    // Plan de soins : le cadre règle ses services, l'administrateur l'établissement
    reglages: { defaut: {}, groupes: [], exclus: [], cadre: { planSoins: PS.controlerReglage, pancarte: PS.controlerReglage } },
    vues: { onglets: [{ code: 'plan', libelle: 'Plan de soins' }, { code: 'tour', libelle: 'Tour du service' }, { code: 'ordonnance', libelle: 'Prescriptions' }, { code: 'listes', libelle: 'Listes' }] },
    avis: [{ code: FONCTION, libelle: 'Prescriptions et surveillance : ordonnance, plan de soins et pancarte du patient (traitements, soins, surveillances, examens, administrations, mesures)', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], masquerModule: true,
      description: 'Données de santé rattachées au séjour : prescriptions du médecin, soins et surveillances du rôle propre, applications de protocoles, administrations (heure, agent, motif de non-administration), mesures de la pancarte (paramètres vitaux, poids, douleur, entrées et sorties) et lecture des changements de traitement par les agents. Accès réglé par rôle, avec les limites communes (patients présents, bris de glace). Le dossier patient informatisé reste la référence : risque de double prescription à examiner avec la direction des soins, la commission médicale et le pharmacien avant tout usage courant. Tessera ne contrôle ni les doses ni les interactions ; une mesure n’est comparée qu’aux seuils écrits par le prescripteur. Désactivé : la fenêtre est masquée, les données sont conservées ; les listes peuvent être préparées dans l’administration.',
      ou: 'Administration → Prescriptions et surveillance ; Rôles et accès' }],
    migrations: [],
    fournitures: [{ nom: 'prescriptions.aReprendre', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Saisies à reporter dans le DPI après un incident',
      champs: ['id', 'patientId', 'qui', 'type', 'groupe', 'libelle', 'detail', 'heure', 'le', 'par', 'nom'], lire: aReprendre },
      { nom: 'prescriptions.deTransmission', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Soins prescrits depuis une transmission ciblée', champs: ['id', 'transmission', 'libelle', 'resume', 'statut'], lire: deTransmission },
      { nom: 'prescriptions.soinsPropres', version: 1, niveau: 'ordinaire', acces: [LECTURE], publication: false, libelle: 'Liste des soins et surveillances du rôle propre', champs: ['liste', 'code', 'libelle', 'qui'], lire: soinsPropres },
      { nom: 'prescriptions.changements', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Changements des prescriptions médicales d’un patient', champs: ['id', 'categorie', 'libelle', 'quoi', 'detail', 'le', 'par', 'nom'], lire: changements }],
    // Actions croisées (0.136.0) : soin du rôle propre décidé dans une transmission ; l'agent choisit, règle et signe
    formulaires: [{ nom: 'prescriptions.soin', version: 1, libelle: 'Soin ou surveillance au plan de soins', niveau: 'clinique', champs: [{ cle: 'patient', libelle: 'Patient' }, { cle: 'transmission', libelle: 'Transmission d’origine' }, { cle: 'cible', libelle: 'Cible' }, { cle: 'liste', libelle: 'Liste du soin' }, { cle: 'element', libelle: 'Code du soin' }, { cle: 'consigne', libelle: 'Précision' }] }],
    besoins: []
  };
  registre.declarer(contrat);
  return { contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, TYPES_PATIENT: TYPES_PATIENT, TYPES_PLAN: TYPES_PLAN, TYPES_MESURE: TYPES_MESURE, LECTURE: LECTURE, IMPRESSION: IMPRESSION, aReprendre: aReprendre, FONCTION: FONCTION, CATEGORIES: CATEGORIES, ORIGINES: ORIGINES, STATUTS: STATUTS, RYTHMES: RYTHMES, MOMENTS: MOMENTS, MODES_DEBIT: MODES_DEBIT,
    CHAMPS_OBLIGATOIRES: CHAMPS_OBLIGATOIRES, options: options, lire: lire, nombre: nombre, local: local, libDate: libDate, debit: debit, libRythme: libRythme, resume: resume, statut: statut, reduire: reduire, dePatient: dePatient, fonctionActive: fonctionActive,
    peutMedecin: peutMedecin, peutPrescrire: peutPrescrire, peutAgir: peutAgir, peutAdministrer: peutAdministrer, doitLire: doitLire, origines: origines, droitSaisie: droitSaisie, controler: controler };
});
