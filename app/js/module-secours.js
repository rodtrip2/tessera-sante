// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Secours du DPI — contrat et logique (0.135.0, lot « secours » du report de la maquette ; décisions du porteur des
 * 19 au 22 décembre 2026). Quand le dossier patient informatisé (DPI) est inaccessible :
 *   1. un agent autorisé active le mode secours dans son service (motif, début de l'incident) : bandeau, bouton rouge en
 *      tête de la barre, et modules réglés « seulement pendant un incident » ouverts dans ce service ;
 *   2. le DPI revenu, il l'arrête : Tessera donne la liste de ce qui a été saisi pendant l'incident et doit être ressaisi ;
 *   3. chaque élément est marqué « ressaisi » ou « rien à ressaisir » (prescription médicale : par le médecin seulement) ;
 *      le cadre ou l'administrateur valide la fin de la reprise, qui disparaît alors de la barre. Une saisie d'un autre
 *      poste arrivée après cette validation rouvre la reprise.
 *
 * Rien n'est envoyé au DPI. Ce module ne garde que le suivi (qui, quand, quels éléments) : les éléments sont lus à la
 * volée dans le module qui les a saisis (fournitures « <module>.aReprendre »), jamais recopiés. L'état d'un module
 * (« toujours » ou « seulement pendant un incident ») règle l'affichage ; les droits et les clés ne changent pas.
 * Fonction « secours-dpi » de l'onglet Validations, livrée désactivée. Travail à plusieurs postes sans réseau :
 * postes-service.js (0.144.0). Copie chiffrée de la sauvegarde du DPI, lue ici : sauvegarde-dpi.js (0.154.0).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'), require('./postes-service.js'));
  else (root.SIC = root.SIC || {}).secours = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules, root.SIC.postesService);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre, PO) {
  'use strict';

  var TYPES = ['SECOURS_ACTIVATION', 'SECOURS_ARRET', 'SECOURS_REPRISE', 'SECOURS_FIN', 'SECOURS_BILAN', 'SECOURS_SAUVEGARDE'].concat(PO.TYPES);
  // Repères de droits (jamais écrits)
  var LECTURE = 'SECOURS_LECTURE', MEDECIN = 'SECOURS_MEDECIN';
  var ROLES_MEDECIN = ['MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE'];
  var FONCTION = 'secours-dpi', MODULE = 'secours';
  var JOUR = 86400000, MOTIF_DH = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
  var EXERCICE = 'Exercice';
  var MOTIFS = ['Panne du DPI', 'Panne du réseau', 'Cyberattaque suspectée', 'Maintenance imprévue du DPI', EXERCICE];
  var MOTIFS_RIEN = ['Déjà saisi dans le DPI', 'Doublon d’une autre ligne', 'Saisie déclarée en erreur'];
  // Exercice de panne (0.157.0, accord du porteur du 24 décembre 2026) : rappel au cadre, en jours (0 : aucun), et bilan
  var RAPPELS = [0, 90, 180, 365], RAPPEL_DEFAUT = 180, BILAN_JOURS = 30;
  var DIFFICULTES = ['Équipe pas assez informée', 'Compte ou mot de passe', 'Poste ou réseau', 'Impression des plans', 'Prescription par le médecin', 'Reprise dans le DPI trop longue'];
  /** Modules qui peuvent n'être ouverts que pendant un incident, avec leur état par défaut (décision du 19 décembre 2026). */
  var MODULES = [{ id: 'prescriptions', libelle: 'Prescriptions et surveillance', defaut: 'incident' }, { id: 'transmissions', libelle: 'Transmissions', defaut: 'incident' }, { id: 'observations', libelle: 'Observations médicales', defaut: 'incident' }, { id: 'social', libelle: 'Suivi social', defaut: 'incident' }];
  var ETATS_MODULE = { toujours: 'Toujours ouvert', incident: 'Seulement pendant un incident' };
  var TEXTES = {
    pourquoi: ['Le dossier patient informatisé (DPI) est inaccessible dans le service : panne, maintenance imprévue, cyberattaque.',
      'La direction ou le service informatique demande d’appliquer la procédure dégradée de l’établissement.',
      'À ne pas faire : pour une lenteur passagère ou la panne d’un seul poste (changez de poste et prévenez le service informatique).'],
    effets: ['« Secours du DPI » apparaît en tête de la barre, en rouge, avec un bandeau qui rappelle l’incident aux agents du service.',
      'Les modules réglés « seulement pendant un incident » s’ouvrent dans le service.',
      'Chaque saisie garde son auteur et son heure. Les prescriptions médicales sont faites par un médecin, avec son propre compte.',
      'L’activation est inscrite au journal (auteur, heure, motif) et visible du cadre et de l’administrateur.',
      'Rien n’est envoyé au DPI : à l’arrêt, Tessera donne la liste de ce qui doit y être ressaisi.']
  };

  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function deux(x) { return String(x).padStart(2, '0'); }
  function local(ms) { var d = new Date(ms); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()) + 'T' + deux(d.getHours()) + ':' + deux(d.getMinutes()); }
  function dateHeure(v) { return MOTIF_DH.test(String(v || '')) && !isNaN(new Date(v)) && local(new Date(v).getTime()) === v ? v : ''; }
  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function lignesTexte(l, defaut) { var r = (Array.isArray(l) ? l : []).map(function (x) { return texte(x, 400); }).filter(Boolean).slice(0, 15); return r.length ? r : defaut; }

  // ------------------------------------------------------------ Réglages (`config.secours`, administrateur)
  /** { modules: { '*' | <service>: { <module>: état } }, textes: { pourquoi, effets } } lu et validé. */
  function options(config) {
    var v = objet(config && config.secours), m = objet(v.modules), t = objet(v.textes), r = {};
    Object.keys(m).forEach(function (sv) {
      var x = {};
      MODULES.forEach(function (d) { if (ETATS_MODULE[objet(m[sv])[d.id]]) x[d.id] = m[sv][d.id]; });
      if (Object.keys(x).length) r[sv] = x;
    });
    return { modules: r, textes: { pourquoi: lignesTexte(t.pourquoi, TEXTES.pourquoi), effets: lignesTexte(t.effets, TEXTES.effets) }, textesPropres: !!(t.pourquoi || t.effets), exercice: optionsExercice(v.exercice), sauvegarde: v.sauvegarde === 'toujours' ? 'toujours' : 'incident' };
  }
  function optionsExercice(v) {
    v = objet(v); var r = v.rappel;
    return { rappel: typeof r === 'number' && r >= 0 && r <= 730 ? Math.round(r) : RAPPEL_DEFAUT, difficultes: lignesTexte(v.difficultes, DIFFICULTES) };
  }
  function SIC_validations() { return (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; }
  function fonctionActive(config) { var V = SIC_validations(); return !V || !config || V.actif(config, FONCTION); }
  /** État d'un module dans un service : celui du service, sinon de l'établissement, sinon par défaut ; fonction désactivée : « toujours ». */
  function reglageModule(config, id, service) {
    var d = MODULES.filter(function (x) { return x.id === id; })[0];
    if (!d || !fonctionActive(config)) return 'toujours';
    var o = options(config).modules;
    return (o[service] || {})[id] || (o['*'] || {})[id] || d.defaut;
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function trouver(st, id) { return st.incidents[st.alias[id] || id] || null; }
  function appliquer(st, e) {
    if (PO.TYPES.indexOf(e.type) >= 0) { PO.appliquer(st, e); return; }
    var d = e.data || {}, nom = texte(d.nom, 80), i;
    if (e.type === 'SECOURS_ACTIVATION') {
      if (!d.id || !d.service || st.incidents[d.id] || st.alias[d.id]) return;
      // Activé sur deux postes à la fois : un seul incident, le premier ; le second y est rattaché
      var actif = enCours(st, d.service);
      if (actif) { st.alias[d.id] = actif.id; actif.doubles.push({ par: e.by, nom: nom, le: e.at, motif: texte(d.motif) }); if (dateHeure(d.debut) && d.debut < actif.debut) actif.debut = d.debut; return; }
      st.incidents[d.id] = { id: d.id, saisie: e.id, service: d.service, motif: texte(d.motif), debut: dateHeure(d.debut) || local(new Date(e.at).getTime()), le: e.at, par: e.by, nom: nom, arret: null, fin: null, bilan: null, marques: {}, doubles: [] };
      return;
    }
    i = trouver(st, d.incident);
    if (!i || i.service !== d.service) return;
    if (e.type === 'SECOURS_ARRET' && !i.arret) i.arret = { le: e.at, heure: dateHeure(d.heure) || local(new Date(e.at).getTime()), par: e.by, nom: nom };
    if (e.type === 'SECOURS_REPRISE' && i.arret && ['ressaisi', 'rien', 'remis'].indexOf(d.etat) >= 0) {
      (Array.isArray(d.ids) ? d.ids : []).slice(0, 2000).forEach(function (x) {
        if (typeof x !== 'string' || !x) return;
        if (d.etat === 'remis') delete i.marques[x];
        else i.marques[x] = { evt: e.id, etat: d.etat, qui: d.qui === 'med' ? 'med' : 'soin', motif: texte(d.motif), le: e.at, par: e.by, nom: nom };
      });
    }
    if (e.type === 'SECOURS_FIN' && i.arret) i.fin = { le: e.at, par: e.by, nom: nom, total: +d.total || 0 };
    // Bilan : le dernier enregistré remplace le précédent, qui reste au journal
    if (e.type === 'SECOURS_BILAN' && i.fin) i.bilan = { le: e.at, par: e.by, nom: nom, difficultes: (Array.isArray(d.difficultes) ? d.difficultes : []).map(function (x) { return texte(x); }).filter(Boolean).slice(0, 20), suites: texte(d.suites, 1000) };
  }
  function reduire(evts) { return N.reduire(evts, { cle: 'secours', etat: function () { return Object.assign({ incidents: {}, alias: {} }, PO.etatInitial()); }, appliquer: appliquer }); }

  function incidents(st, services) {
    return Object.keys((st && st.incidents) || {}).map(function (k) { return st.incidents[k]; }).filter(function (i) { return !services || services.indexOf(i.service) >= 0; })
      .sort(function (a, b) { return a.le < b.le ? 1 : -1; });
  }
  /** Incident en cours dans un service (mode secours activé), ou null. */
  function enCours(st, service) { return incidents(st, [service]).filter(function (i) { return !i.arret; })[0] || null; }

  // ------------------------------------------------------------ Exercice de panne (0.157.0)
  /** Durée d'un incident arrêté, en minutes ; saisies marquées pendant la reprise. */
  function mesures(i) {
    var m = Object.keys(i.marques).map(function (k) { return i.marques[k].etat; });
    return { duree: i.arret ? Math.max(0, Math.round((new Date(i.arret.heure) - new Date(i.debut)) / 60000)) : null, reprises: m.filter(function (x) { return x === 'ressaisi'; }).length, sansReprise: m.filter(function (x) { return x === 'rien'; }).length };
  }
  /**
   * Exercices d'un service : { dernier (exercice clos le plus récent, ou null), aRefaire (délai du rappel dépassé, ou jamais
   * fait), bilan (exercice clos depuis moins de 30 jours et sans bilan, ou null) }. Une vraie panne ne remplace pas un exercice.
   */
  function exercices(st, config, service, maintenant) {
    var l = incidents(st, [service]).filter(function (i) { return i.motif === EXERCICE; }), dernier = l.filter(function (i) { return i.fin; })[0] || null, n = options(config).exercice.rappel;
    var enCoursOuReprise = l.some(function (i) { return !i.fin; });
    return { dernier: dernier, aRefaire: n > 0 && !enCoursOuReprise && !enCours(st, service) && (!dernier || maintenant - new Date(dernier.fin.le).getTime() > n * JOUR),
      bilan: dernier && !dernier.bilan && maintenant - new Date(dernier.fin.le).getTime() < BILAN_JOURS * JOUR ? dernier : null };
  }

  // ------------------------------------------------------------ Reprise dans le DPI
  /**
   * Éléments à ressaisir d'un incident, rangés par patient. `elements` : fourniture des modules, [{ id, patientId, qui
   * ('med' ou 'soin'), type, groupe (rangés sur une seule ligne), libelle, detail, heure, le, auteur }]. Une marque ne vaut
   * que pour les éléments qu'elle cite : ce qui arrive ensuite fait une nouvelle ligne.
   * Renvoie { patients: [{ patientId, lignes, reste }], reste, total } (en lignes).
   */
  function reprise(incident, elements) {
    var par = {}, ordre = [], reste = 0, total = 0;
    (elements || []).forEach(function (x) {
      var m = incident.marques[x.id];
      if (m && m.qui !== x.qui) m = null;   // marque posée au titre d'un autre rôle : sans effet
      var k = [x.patientId, x.qui, x.type, x.groupe ? (m ? m.evt : '') : x.id].join('|');
      if (!par[k]) { ordre.push(k); par[k] = { cle: k, patientId: x.patientId, qui: x.qui, type: x.type, groupe: !!x.groupe, marque: m || null, elements: [] }; }
      par[k].elements.push(x);
    });
    var patients = {}, l = [];
    ordre.forEach(function (k) {
      var y = par[k], p = patients[y.patientId];
      if (!p) l.push(p = patients[y.patientId] = { patientId: y.patientId, lignes: [], reste: 0 });
      y.elements.sort(function (a, b) { return a.heure < b.heure ? -1 : a.heure > b.heure ? 1 : 0; });
      p.lignes.push(y); total++;
      if (!y.marque) { p.reste++; reste++; }
    });
    return { patients: l, reste: reste, total: total };
  }
  /**
   * La reprise de cet incident est-elle à suivre ? Arrêté et pas validé ; validé, mais une saisie d'un autre poste est
   * arrivée depuis (`elements`, regardés pendant 30 jours). Un exercice validé est clos.
   */
  function aReprendre(i, elements, maintenant) {
    if (!i.arret) return false;
    if (!i.fin) return true;
    if (i.motif === EXERCICE || new Date(i.fin.le).getTime() < maintenant - 30 * JOUR) return false;
    return !!elements && reprise(i, elements).reste > 0;
  }
  /**
   * Accès à un module dans un service, selon son état et l'incident : 'ouvert' ; 'lecture' (reprise en cours : on relit pour
   * ressaisir, on n'ajoute plus rien) ; 'ferme' (hors incident). `st` null (clé du module Secours non détenue) : 'ouvert',
   * pour ne jamais fermer un outil de soins faute d'information.
   */
  function acces(st, config, id, service, elements, maintenant) {
    if (!st || reglageModule(config, id, service) !== 'incident') return 'ouvert';
    var l = incidents(st, [service]);
    if (l.some(function (i) { return !i.arret; })) return 'ouvert';
    return l.some(function (i) { return aReprendre(i, elements ? elements(i) : null, maintenant || Date.now()); }) ? 'lecture' : 'ferme';
  }

  // ------------------------------------------------------------ Droits et contrôles
  /** Lire la copie de la sauvegarde du DPI d'un service : rôle autorisé, pendant un incident (ou à tout moment, selon le réglage). */
  function peutLireSauvegarde(st, config, service, roles) { return D.peut(roles, 'SECOURS_SAUVEGARDE', config) && (options(config).sauvegarde === 'toujours' || !!enCours(st, service)); }
  /** Marquer la ressaisie d'une prescription médicale : médecins, ou rôles créés par l'établissement. */
  function peutMedecin(roles, config) { return D.peut((roles || []).filter(function (r) { return ROLES_MEDECIN.indexOf(r) >= 0 || (r !== 'ADMIN' && M.ROLES_FOURNIS.indexOf(r) < 0); }), MEDECIN, config); }
  /** L'agent peut-il marquer cette ligne ? `i.motif` : lors d'un exercice, celui qui valide peut tout clore. */
  function peutMarquer(i, qui, etat, roles, config) {
    var valide = D.peut(roles, 'SECOURS_FIN', config);
    if (valide && (etat === 'remis' || (etat === 'rien' && i.motif === EXERCICE))) return true;
    return qui === 'med' ? peutMedecin(roles, config) : D.peut(roles, 'SECOURS_REPRISE', config) && !peutMedecin(roles, config);
  }
  /** Même règle à la lecture du journal qu'à l'écriture (`trouver(id)` : saisie du journal). */
  function droitSaisie(type, d, roles, config, chercher) {
    if (type !== 'SECOURS_REPRISE') return true;
    var e = chercher(d.saisie);
    return !!e && e.type === 'SECOURS_ACTIVATION' && peutMarquer({ motif: texte((e.data || {}).motif) }, d.qui, d.etat, roles, config);
  }
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = ctx && ctx.compte, roles = (c && c.roles) || [], st = (ctx && ctx.etat) || reduire([]), t = (ctx && ctx.maintenant) || Date.now(), now = local(t);
    if (!fonctionActive(cfg)) throw new Error('Secours du DPI : fonction désactivée par l’établissement (onglet « Validations »).');
    if (!d.service) throw new Error('Choisissez le service.');
    if (c && roles.indexOf('ADMIN') < 0 && (c.services || []).indexOf(d.service) < 0) throw new Error('Vous n’êtes pas affecté à ce service.');
    if (PO.TYPES.indexOf(type) >= 0) { PO.controler(type, d, { etat: st, config: cfg, posteLocal: ctx && ctx.posteLocal, peut: function (x) { return D.peut(roles, x, cfg); } }); return; }
    if (type === 'SECOURS_SAUVEGARDE') {
      var V = SIC_validations();
      if (V && !V.actif(cfg, 'copie-sauvegarde-dpi')) throw new Error('Copie de la sauvegarde du DPI : fonction désactivée par l’établissement (onglet « Validations »).');
      if (!peutLireSauvegarde(st, cfg, d.service, roles)) throw new Error('La sauvegarde du DPI se lit avec un rôle autorisé, pendant que le mode secours est activé dans le service.');
      if (!/^[0-9]{8}-[0-9]{6}-[0-9a-f]{32}\.tdpi$/.test(d.copie) || ['lu', 'telecharge'].indexOf(d.forme) < 0) throw new Error('Copie inconnue.');
      return;
    }
    if (type === 'SECOURS_ACTIVATION') {
      if (!D.peut(roles, type, cfg)) throw new Error('Votre rôle ne permet pas d’activer le mode secours.');
      if (!d.id || trouver(st, d.id)) throw new Error('Activation déjà enregistrée.');
      if (enCours(st, d.service)) throw new Error('Le mode secours est déjà activé dans ce service.');
      if (!texte(d.motif)) throw new Error('Choisissez le motif.');
      if (!dateHeure(d.debut)) throw new Error('Indiquez le début de l’incident.');
      if (d.debut > now) throw new Error('Le début de l’incident ne peut pas être à venir.');
      if (d.debut < local(t - 7 * JOUR)) throw new Error('Le début de l’incident remonte à plus de 7 jours : vérifiez la date.');
      return;
    }
    var i = trouver(st, d.incident);
    if (!i || i.service !== d.service || i.saisie !== d.saisie) throw new Error('Incident introuvable.');
    if (type === 'SECOURS_ARRET') {
      if (!D.peut(roles, type, cfg)) throw new Error('Votre rôle ne permet pas d’arrêter le mode secours.');
      if (i.arret) throw new Error('Le mode secours est déjà arrêté.');
      if (!dateHeure(d.heure)) throw new Error('Indiquez l’heure du retour du DPI.');
      if (d.heure > now) throw new Error('L’heure du retour du DPI ne peut pas être à venir.');
      if (d.heure < i.debut) throw new Error('L’heure du retour du DPI est avant le début de l’incident.');
      return;
    }
    if (!i.arret) throw new Error('Le mode secours est encore activé : la reprise commence quand il est arrêté.');
    if (type === 'SECOURS_REPRISE') {
      if (['ressaisi', 'rien', 'remis'].indexOf(d.etat) < 0) throw new Error('Choix inconnu.');
      if (!Array.isArray(d.ids) || !d.ids.length || d.ids.length > 2000) throw new Error('Aucun élément à marquer.');
      if (!peutMarquer(i, d.qui, d.etat, roles, cfg)) throw new Error(d.qui === 'med' ? 'Une prescription médicale est ressaisie dans le DPI par un médecin.' : 'Votre rôle ne permet pas de marquer cette ligne.');
      if (d.etat === 'rien' && !texte(d.motif)) throw new Error('Indiquez pourquoi il n’y a rien à ressaisir.');
    }
    if (type === 'SECOURS_FIN' && !D.peut(roles, type, cfg)) throw new Error('La fin de la reprise est validée par le cadre ou l’administrateur.');
    if (type === 'SECOURS_BILAN') {
      if (!D.peut(roles, type, cfg)) throw new Error('Le bilan est fait par le cadre ou l’administrateur.');
      if (!i.fin) throw new Error('Le bilan se fait une fois la reprise validée ou l’exercice clos.');
      if (!Array.isArray(d.difficultes)) throw new Error('Difficultés illisibles.');
    }
  }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'secours.consulter', libelle: 'Voir l’incident en cours et la reprise dans le DPI', types: [LECTURE] },
    { code: 'secours.activer', libelle: 'Activer et arrêter le mode secours dans son service', types: [LECTURE, 'SECOURS_ACTIVATION', 'SECOURS_ARRET'] },
    { code: 'secours.ressaisir', libelle: 'Marquer ce qui a été ressaisi dans le DPI (administrations, mesures, soins)', types: [LECTURE, 'SECOURS_REPRISE'] },
    { code: 'secours.medecin', libelle: 'Marquer les prescriptions médicales ressaisies (médecins, ou rôle créé par l’établissement : sans effet pour les autres rôles)', types: [LECTURE, 'SECOURS_REPRISE', MEDECIN] },
    { code: 'secours.valider', libelle: 'Valider la fin de la reprise dans le DPI, faire le bilan ; rappel de l’exercice de panne', types: [LECTURE, 'SECOURS_REPRISE', 'SECOURS_FIN', 'SECOURS_BILAN'] },
    { code: 'secours.sauvegarde', libelle: 'Lire la copie de la sauvegarde du DPI pendant un incident (données cliniques du service)', types: [LECTURE, 'SECOURS_SAUVEGARDE'] },
    { code: 'secours.postes', libelle: 'Travail à plusieurs postes : déclarer un poste, attribuer les patients', types: [LECTURE, 'SECOURS_POSTE', 'SECOURS_ATTRIBUTION'] },
    { code: 'secours.relire', libelle: 'Travail à plusieurs postes : relire les saisies d’un poste retiré, les accepter ou les écarter', types: [LECTURE, 'SECOURS_RELECTURE'] },
    { code: 'secours.repartir', libelle: 'Travail à plusieurs postes : régler la répartition par chambre', types: [LECTURE, 'SECOURS_REPARTITION'] }
  ];
  var MED = [LECTURE, 'SECOURS_REPRISE', MEDECIN, 'SECOURS_SAUVEGARDE'];
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: TYPES, rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: [LECTURE, 'SECOURS_ACTIVATION', 'SECOURS_ARRET', 'SECOURS_REPRISE', 'SECOURS_SAUVEGARDE', 'SECOURS_POSTE', 'SECOURS_ATTRIBUTION', 'SECOURS_RELECTURE'], AS: [LECTURE], CADRE: [LECTURE].concat(TYPES), MEDECIN: MED, MEDECIN_CHEF_SERVICE: MED, MEDECIN_CHEF_POLE: MED },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: MODULE, rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.secours : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) { var sv = e && e.data && e.data.service; return sv ? [sv] : []; }
  var contrat = {
    id: MODULE,
    libelle: 'Secours du DPI',
    version: '0.2.0',
    dessin: ['M12 3l9.5 17h-19z', 'M12 10v4', 'M12 17v.5'], theme: 'soins',
    groupes: [{ groupe: 'secours', rang: 1 }],
    icone: 'SD',
    // Saisies d'un poste retiré (0.158.0), que le socle garde hors du calcul de tous les modules tant qu'elles ne sont pas acceptées
    saisiesRetirees: PO.saisiesRetirees,
    // Incidents, lus par le socle pour les comptes provisoires (0.147.0) ; `clos` : heure d'arrêt en ms, null s'il est en cours
    incidents: { enCours: enCours, clos: function (st, id, service) { var i = trouver(st, id); return i && i.service === service ? (i.arret ? new Date(i.arret.le).getTime() : null) : undefined; } },
    acces: ACCES,
    droits: D,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, services: cibles, reduire: reduire, controler: controler, sansAnnulation: TYPES, droitSaisie: droitSaisie },
    reglages: { defaut: {}, groupes: [], exclus: [] },
    vues: { onglets: [{ code: 'incident', libelle: 'Incident' }, { code: 'reprise', libelle: 'Reprise dans le DPI' }, { code: 'sauvegarde', libelle: 'Sauvegarde du DPI', visible: function (config) { var V = SIC_validations(); return !!V && V.actif(config, 'copie-sauvegarde-dpi'); } }, { code: 'postes', libelle: 'Postes du service' }] },
    avis: [{ code: FONCTION, libelle: 'Secours du DPI : mode secours pendant une panne, puis reprise des saisies dans le DPI', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'si', 'soins'], masquerModule: true,
      description: 'Quand le dossier patient informatisé est inaccessible, un agent autorisé active le mode secours dans son service : les modules réglés « seulement pendant un incident » s’y ouvrent, puis Tessera donne la liste de ce qui doit être ressaisi dans le DPI et en suit la reprise jusqu’à la validation du cadre. Le suivi garde l’agent, l’heure et le motif, pas les données cliniques, lues dans leur module. À accorder avec la procédure dégradée de l’établissement et son plan de continuité. Désactivé : pas de mode secours, et chaque module suit son seul réglage par service ; les données sont conservées.',
      ou: 'Administration → Secours du DPI ; Rôles et accès' }],
    migrations: [],
    fournitures: [],
    besoins: [{ fourniture: 'prescriptions.aReprendre', version: 1, obligatoire: false }, { fourniture: 'transmissions.aReprendre', version: 1, obligatoire: false }, { fourniture: 'observations.aReprendre', version: 1, obligatoire: false }, { fourniture: 'social.aReprendre', version: 1, obligatoire: false }]
  };
  registre.declarer(contrat);
  return { contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, LECTURE: LECTURE, FONCTION: FONCTION, MOTIFS: MOTIFS, MOTIFS_RIEN: MOTIFS_RIEN, EXERCICE: EXERCICE, RAPPELS: RAPPELS, mesures: mesures, exercices: exercices, MODULES: MODULES, ETATS_MODULE: ETATS_MODULE, TEXTES: TEXTES,
    local: local, options: options, fonctionActive: fonctionActive, reglageModule: reglageModule, reduire: reduire, incidents: incidents, enCours: enCours, reprise: reprise, aReprendre: aReprendre, acces: acces,
    peutMedecin: peutMedecin, peutMarquer: peutMarquer, peutLireSauvegarde: peutLireSauvegarde, droitSaisie: droitSaisie, controler: controler };
});
