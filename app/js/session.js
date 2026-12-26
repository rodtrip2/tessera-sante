// SPDX-License-Identifier: EUPL-1.2
/*
 * Session (socle) — coffre de clés, comptes, journal et synchronisation.
 * Aucune règle métier : droits, journal et rangement des exports viennent du socle (droits.js,
 * noyau-journal.js, exports-rangement.js) ; la reconstitution de l'état et les réglages par défaut
 * viennent du module (`moduleActif()`, son contrat au registre des modules), seul point d'appel au métier.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  var C = SIC.crypto;
  // Fichiers du socle : chargés par la page, ou lus directement sous Node (tests).
  function socle(nom, fichier) { return SIC[nom] || (typeof require === 'function' ? require(fichier) : undefined); }
  var Droits = socle('droits', './droits.js'), N = socle('noyauJournal', './noyau-journal.js'), X = socle('exportsRangement', './exports-rangement.js');
  var T = socle('trousseau', './trousseau.js'), A = socle('attestation', './attestation.js');
  function SG() { return socle('signatures', './signatures.js'); }
  /** Comptes provisoires créés par le cadre pendant un incident (0.147.0) : comptes-provisoires.js. */
  function CP() { return socle('comptesProvisoires', './comptes-provisoires.js'); }
  /** Traçabilité des consultations des dossiers patients (lot ANS-3, 0.101.0) : consultations.js. */
  function CS() { return socle('consultations', './consultations.js'); }
  /** Historique des connexions (0.158.0) : connexions.js ; registre tenu comme celui des consultations. */
  function CX() { return socle('connexions', './connexions.js'); }
  /** Conservation et effacement des données échues (lot ANS-5, 0.103.0) : conservation.js. */
  function CV() { return socle('conservation', './conservation.js'); }
  /**
   * Chiffrement post-quantique (lot PQ-4, 0.99.0) : fonction soumise à avis « chiffrement-post-quantique » (responsable
   * de la sécurité informatique), livrée désactivée. Activée : chaque clé personnelle créée reçoit une paire ML-KEM-1024
   * (trousseau.js) ; les enveloppes destinées à ses détenteurs sont hybrides.
   */
  function pq(s) { var V = socle('validations', './validations.js'); return !!V && V.actif(config(s), 'chiffrement-post-quantique'); }
  /**
   * Courbe des nouvelles clés (lot PQ-3, 0.108.0) : réglée par l'administrateur, inscrite dans l'état attesté (jamais lue
   * dans le coffre seul) ; 'p256' par défaut. Une clé ne change de courbe qu'à sa recréation.
   */
  function courbe(s) {
    var c = s.courbeEnAttente || (s.controle && s.controle.etat && s.controle.etat.courbe);
    return c === 'p384' ? 'p384' : 'p256';
  }
  /** Courbe des nouvelles clés d'un agent : P-384 seulement si l'état attesté a le témoin P-384 (preuves de continuité). */
  function courbeAgent(s) { return courbe(s) === 'p384' && (s.courbeEnAttente || (s.controle && s.controle.etat && s.controle.etat.temoin384)) ? 'p384' : 'p256'; }
  /** Paire ML-KEM de la session (null sans graine) ; partie privée à effacer après usage. */
  function paireKEMSession(s) { return s.graineKEM ? C.paireKEM(s.graineKEM) : null; }
  /** Paquet de la clé personnelle de la session : la graine ML-KEM est toujours gardée avec la partie privée. */
  function paquetSession(s, ancre) { return C.paquet(s.privee8, ancre, ancre ? s.graineKEM : null); }
  function poserGraine(s, graine) { if (s.graineKEM && s.graineKEM !== graine) s.graineKEM.fill(0); s.graineKEM = graine || null; }
  /**
   * Module dont la session tient le journal : celui du registre des modules (contrat, modules.js). Sans registre
   * (tests qui ne chargent que le modèle), le modèle d'Isocont est lu comme un contrat.
   */
  function moduleActif() {
    var m = SIC.modules && SIC.modules.actif();
    if (m) return m;
    return { saisies: { reduire: SIC.model.reduire }, reglages: { defaut: SIC.model.CONFIG_DEFAUT }, droits: SIC.model.droits };
  }
  function D() { return moduleActif().droits; }
  /** Module qui décide des droits d'une saisie : celui qui déclare le type (hors modules de référence), sinon le module principal. */
  function moduleDe(type) {
    var m = SIC.modules && SIC.modules.moduleDuType ? SIC.modules.moduleDuType(type) : null;
    return m && !m.reference && m.droits ? m : moduleActif();
  }
  /** Module affiché par l'interface (choisi par l'agent, étape 6) ; à défaut le module principal. */
  function moduleAffiche(s) {
    var m = s.moduleChoisi && SIC.modules && SIC.modules.obtenir(s.moduleChoisi);
    return m && !m.reference && m.droits ? m : moduleActif();
  }
  function etatDe(s, m) { return !m || m === moduleActif() ? s.etat : (s.etats && s.etats[m.id]) || null; }
  /** Réglages en vigueur, ou réglages par défaut du module avant la première lecture du journal. */
  function config(s) { return s.etat ? s.etat.config : moduleActif().reglages.defaut; }

  function id8() { return C.hex(C.aleatoire(4)); }

  function Session(dossier) {
    this.dossier = dossier;
    this.cle = null;
    this.coffre = null;
    this.comptes = [];         // [{id, login, nom, roles, actif}]
    this.utilisateur = null;   // compte connecté (ou compte de secours)
    this.evts = [];            // saisies de tous les journaux du jeu actif
    this.rejetes = [];         // fichiers illisibles de tous les journaux ({ journal, nom, chemin… })
    this.journauxActifs = null;
    this.etat = null;
    this.derniereSynchro = null;
    this.auditeurs = [];
    // Jeu de données actif : les données réelles (dossier principal) ou le jeu de formation.
    this.donnees = null;       // Dossier du jeu de formation quand il est ouvert
    this.cleDonnees = null;    // sa clé
    this.formation = false;
  }

  function dossierActif(s) { return s.formation ? s.donnees : s.dossier; }
  /** Sous-dossier du jeu de formation : dans le dossier du module (modules\<module>\formation). */
  function cheminFormation() { return SIC.Dossier.cheminJournal(moduleActif().id || 'isocont').concat(['formation']); }

  // ---------------------------------------------------------- Journaux (étape 3 du plan d'architecture)
  /*
   * Données réelles : deux journaux, chacun dans son sous-dossier (saisies, repères, instantanés, quarantaine) :
   * le journal du socle (socle\) et celui du module (modules\<module>\). Le module reconstitue son état à partir
   * des deux (réglages communs du socle + ses saisies). Jeu de formation : un seul journal, comme avant.
   */
  var SOCLE = 'socle';
  /** Saisies du socle : traces des comptes et des clés, prises d'acte d'intégrité, réglages communs. */
  var TYPES_SOCLE = { COMPTE: 1, INTEGRITE: 1, INCIDENT_MODULE: 1 };   // INCIDENT_MODULE : cadre isolé d'un module (0.121.0)
  // validations (13 novembre 2026) : lues par tous les modules, donc dans le journal du socle
  var REGLAGES_SOCLE = { nouveautes: 1, pilote: 1, comptesProvisoires: 1, comptesProvisoiresDecisions: 1, copieLocale: 1, gardien: 1, mouvements: 1, transmissions: 1, observations: 1, social: 1, recueil: 1, legaux: 1, secours: 1, prescriptions: 1, planSoins: 1, pancarte: 1, aujourdhui: 1, groupesBarre: 1, validations: 1, modulesEtablissement: 1, permissionsModules: 1, etiquettesCommunes: 1, barreModules: 1, boitesMail: 1, comptesPoles: 1, controles: 1, audits: 1, formalites: 1, formations: 1, heures: 1, rolesServices: 1, accesClinique: 1, consultations: 1, etablissement: 1, services: 1, roles: 1, modulesServices: 1, fichePatient: 1, identitePatients: 1, conservation: 1, importPatients: 1, patientsListe: 1, patientsChamps: 1, vehicules: 1, vehiculesInformation: 1, agenda: 1, groupes: 1, medecins: 1, suiviMedical: 1,
    champsAjoutes: 1, reglagesDonnees: 1, capacites: 1, vuesEnsemble: 1, psychologues: 1, largeursColonnes: 1, agendaReglages: 1, intervenants: 1, travaux: 1, conges: 1, messagerie: 1, documents: 1, masquesDocuments: 1, salles: 1, infos: 1, poles: 1, chambres: 1, delegations: 1, comptesDemandes: 1, charteIntervenants: 1 };
  /** Champs ajoutés (0.18.0) : définitions, droits réglés pour chaque donnée, clés propres (`d-<id>`). */
  function CH() { return socle('champs', './champs.js'); }
  /** Clés propres à une donnée détenues par la session (journaux `modules\d-<id>\`). */
  // Clés qui portent un journal : clés propres des données ajoutées (« d- »), et clés par service déclarées sans code par
  // un module (0.123.0 : `cles.journal`)
  function clesPropresDetenues(s) {
    return Object.keys(s.trousseau || {}).filter(function (n) { var mc; return (/^d-/.test(n) || ((mc = moduleDeCle(n)) && typeof mc.cles.journal === 'function')) && aCle(s, n); }).sort();
  }

  var LECTURE_COMPLETE = 10 * 60000;   // lecture complète des journaux : à la connexion, puis toutes les 10 minutes
  var RECALCUL_GARANTIE = 60 * 60000;  // recalcul complet de garantie : au plus une fois par heure (0.85.0)
  /**
   * Journaux lus en même temps sur le partage (0.116.0, demande du porteur du 15 décembre 2026) : chacun attend les
   * réponses du serveur de fichiers ; les lire par groupes de quatre raccourcit la connexion sans charger le partage
   * (chaque journal lit déjà ses fichiers par lots de 32). Résultat identique à une lecture l'un après l'autre.
   */
  var JOURNAUX_EN_PARALLELE = 4;
  // ------------------------------------------- Chronomètre de l'ouverture (0.116.0, demande du porteur du 15 décembre 2026)
  /**
   * Temps de chaque étape de la dernière ouverture de session sur ce poste, affiché dans « À propos » pour savoir où
   * passe le temps (déverrouillage, lecture du partage, vérification des signatures, calcul des modules, premier écran).
   * Gardé en mémoire seulement : rien n'est écrit sur le partage ni dans le journal.
   */
  function horloge() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function debutChrono(s, mode) { s.chronoEnCours = { mode: mode, le: Date.now(), debut: horloge(), etapes: {}, journaux: {}, saisies: 0 }; }
  function chronoAjouter(s, etape, ms) { var c = s.chronoEnCours; if (c) c.etapes[etape] = (c.etapes[etape] || 0) + ms; }
  /** Données prêtes (session ouverte, première lecture faite) : l'interface ajoute ensuite l'affichage par `chronoFin`. */
  function chronoPret(s) { var c = s.chronoEnCours; if (!c) return; c.pret = horloge() - c.debut; s.chronoOuverture = c; }
  Session.prototype.chronoAjouter = function (etape, ms) { chronoAjouter(this, etape, ms); };
  /** Fin de l'ouverture : premier écran affiché. */
  Session.prototype.chronoFin = function () {
    var c = this.chronoEnCours; if (!c) return null;
    c.total = horloge() - c.debut; this.chronoOuverture = c; this.chronoEnCours = null;
    return c;
  };
  /**
   * Mesures de la dernière ouverture : { mode, le, total, pret, etapes: { deverrouillage, lecture, verification, calcul,
   * affichage, … } (ms), journaux: { nom: ms }, saisies } ; null avant toute connexion.
   */
  Session.prototype.chronometre = function () { return this.chronoOuverture || null; };
  Session.horloge = horloge;
  function secondes(ms) { return ms == null || !isFinite(ms) ? '—' : (ms < 100 ? '< 0,1 s' : (Math.round(ms / 100) / 10).toFixed(1).replace('.', ',') + ' s'); }
  Session.secondes = secondes;
  /**
   * Lignes du chronomètre affichées dans « À propos » : `demarrage` (chargement de l'outil, mesuré par l'interface :
   * { page, scripts, ecran, fichiers, enCache, suite: { debut, fin, fichiers, erreur } }, instants en ms depuis l'ouverture de l'onglet) et `ouverture`
   * (`chronometre()`). Rend { avant: [{ libelle, duree, detail }], connexion: [...], journaux: [{ nom, duree }] }.
   */
  Session.lignesChrono = function (demarrage, ouverture) {
    var res = { avant: [], connexion: [], journaux: [] }, d = demarrage, o = ouverture;
    function l(liste, libelle, ms, detail) { liste.push({ libelle: libelle, duree: secondes(ms), ms: ms, detail: detail || '' }); }
    if (d && d.scripts != null) {
      if (d.page != null) l(res.avant, 'Page reçue du serveur', d.page);
      l(res.avant, 'Chargement des scripts de l’outil', d.scripts - (d.page || 0), d.fichiers ? d.fichiers + ' fichiers' + (d.enCache != null ? ', dont ' + d.enCache + ' depuis le cache du poste' : '') : '');
      if (d.ecran != null) {
        l(res.avant, 'Lecture du dossier et du coffre', d.ecran - d.scripts);
        l(res.avant, 'Total : premier écran affiché', d.ecran);
      }
      // Reste de l'outil chargé après le premier écran, pendant la saisie du mot de passe (0.117.0)
      if (d.suite && d.suite.debut != null) l(res.avant, 'Reste de l’outil, chargé ensuite', d.suite.fin != null ? d.suite.fin - d.suite.debut : null,
        d.suite.erreur ? 'échec : ' + d.suite.erreur : d.suite.fin == null ? 'en cours' : d.suite.fichiers + ' fichiers, pendant la saisie du mot de passe');
    }
    if (o) {
      var e = o.etapes || {};
      l(res.connexion, 'Déverrouillage (' + o.mode + ', clés)', e.deverrouillage);
      l(res.connexion, 'Lecture du partage', e.lecture, (o.saisies || 0) + ' saisie' + (o.saisies > 1 ? 's' : '') + ' lue' + (o.saisies > 1 ? 's' : '') + (o.memoire ? ', dont ' + o.memoire + ' reprise' + (o.memoire > 1 ? 's' : '') + ' de la copie du poste' : ''));
      l(res.connexion, 'Vérification des signatures', e.verification);
      l(res.connexion, 'Calcul des modules', e.calcul);
      if (o.total != null && o.pret != null) l(res.connexion, 'Premier écran (jeu de données, modules de l’établissement, affichage)', o.total - o.pret);
      l(res.connexion, 'Total de la connexion', o.total != null ? o.total : o.pret);
      res.journaux = Object.keys(o.journaux || {}).map(function (n) { return { nom: n, ms: o.journaux[n], duree: secondes(o.journaux[n]) }; })
        .sort(function (a, b) { return b.ms - a.ms; }).slice(0, 5);
    }
    return res;
  };
  function nouveauJournal(nom, dossier, cle) { return { nom: nom, dossier: dossier, cle: cle, evts: [], connus: new Set(), rejetes: [], reperesLus: {} }; }
  /** Journaux du jeu de données actif. */
  /**
   * Journaux du jeu de données actif : le socle, puis chaque module dont la session détient la clé, fournisseurs
   * d'abord (Patients avant Isocont, étape 5). Le module affiché reconstitue son état à partir de tous.
   */
  function journaux(s) {
    if (!s.journauxActifs) {
      s.journauxActifs = s.formation ? [nouveauJournal('formation', s.donnees, s.cleDonnees)]
        : [nouveauJournal(SOCLE, null, s.cle)].concat(modulesOrdre().filter(function (m) { return aCle(s, m.id); }).map(function (m) { return nouveauJournal(m.id, null, s.trousseau[m.id]); }))
          .concat(clesPropresDetenues(s).map(function (n) { return nouveauJournal(n, null, s.trousseau[n]); }));
    }
    return s.journauxActifs;
  }
  function modulesOrdre() { return SIC.modules && SIC.modules.ordre ? SIC.modules.ordre() : [{ id: idModule() }]; }
  /** La session détient-elle la clé d'un module (coffre version 1 : la clé unique vaut pour tous) ? */
  function aCle(s, nom) {
    var j = s.trousseau && s.trousseau[nom];
    if (!j) return false;
    if (!v2(s) || j.v1) return true;
    return !!j.maitresse || Object.keys(j.octets).length > 0;
  }
  function signatureCles(s) { return modulesOrdre().map(function (m) { return aCle(s, m.id) ? m.id : ''; }).concat(clesPropresDetenues(s)).join('|'); }
  /** Dossier d'un journal (créé à la première saisie) ; null s'il n'existe pas encore et `creer` est faux. */
  async function dossierJournal(s, j, creer) {
    if (!j.dossier) j.dossier = await s.dossier.journal(j.nom, creer);
    return j.dossier;
  }
  /** Préfixe des chemins d'un journal depuis le dossier des données (affiché au service informatique). */
  function prefixeJournal(s, nom) { return s.formation ? '' : SIC.Dossier.cheminJournal(nom).join('/') + '/'; }
  /**
   * Journal qui reçoit une saisie : celui de la saisie visée pour une annulation, le socle pour ses saisies, sinon le
   * module qui déclare le type de saisie (fiche patient → module Patients), à défaut le module affiché.
   */
  /** Périmètre (pôle) du patient d'une valeur réservée au pôle : service du séjour en cours, sinon de la fiche (0.32.0). */
  function perimetrePatient(s, def, data) {
    if (!def || def.perimetre !== 'pole') return '';
    if (data && typeof data.perimetre === 'string' && data.perimetre) return data.perimetre;   // lot (démonstration, import)
    var p = s.etat && s.etat.patients && data && s.etat.patients[data.id], sv = null;
    ((p && p.sejours) || []).forEach(function (x) { if (!x.sortie && x.service) sv = x.service; });
    return CH().perimetreDe(config(s), sv || (p && p.service) || '');
  }
  function journalPour(s, js, type, data) {
    if (js.length === 1 && js[0].nom !== SOCLE) return js[0];   // jeu de formation : un seul journal
    if (type === 'ANNULATION' && data && data.cible) {
      var vise = js.filter(function (j) { return j.evts.some(function (e) { return e.id === data.cible; }); })[0];
      if (vise) return vise;
    }
    if (TYPES_SOCLE[type] || (type === 'CONFIG' && data && REGLAGES_SOCLE[data.cle])) return js[0];
    // Valeur d'une donnée ajoutée (0.18.0) : journal de sa clé propre, sinon du module de rattachement
    if (type === 'VALEUR' && CH()) {
      // Définition connue, sinon journal indiqué dans la saisie (lot qui crée la donnée et ses valeurs : démonstration, import)
      var def = CH().definition(config(s), data && data.champ), nomJ = def ? CH().journalDe(def, perimetrePatient(s, def, data)) : (data && typeof data.journal === 'string' ? data.journal : null);
      var jv = nomJ && js.filter(function (x) { return x.nom === nomJ; })[0];
      if (!jv) throw new Error(def && def.protection === 'cle' && nomJ && !(s.coffre && s.coffre.cles && s.coffre.cles[nomJ]) ? 'La clé propre de « ' + def.libelle + ' » n’est pas encore créée : elle le sera à la prochaine connexion d’un administrateur.' : 'Vous n’avez pas la clé de « ' + (def ? def.libelle : 'cette donnée') + ' »' + (def && def.perimetre === 'pole' ? ' pour le pôle de ce patient' : '') + ' : saisie impossible.');
      return jv;
    }
    // Part d'un instantané de la Vue d'ensemble (0.19.5) : rangée dans le journal des colonnes qu'elle porte (Patients,
    // Suivi médical, clé propre d'une donnée…), chiffrée par sa clé : chacun ne revoit que ce qu'il pouvait voir
    if (type === 'INSTANTANE_PART' && data && typeof data.journal === 'string') {
      var jp = js.filter(function (x) { return x.nom === data.journal; })[0];
      if (!jp) throw new Error('Clé du journal « ' + data.journal + ' » absente : part de l’instantané impossible à enregistrer.');
      return jp;
    }
    var m = SIC.modules && SIC.modules.moduleDuType ? SIC.modules.moduleDuType(type) : null;
    // Clés propres par service déclarées sans code (0.123.0) : saisie rangée sous la clé du service qu'elle concerne
    if (m && m.cles && typeof m.cles.journal === 'function') {
      var nk = m.cles.journal(type, data);
      if (nk) {
        var jk = js.filter(function (x) { return x.nom === nk; })[0];
        if (jk) return jk;
        throw new Error(s.coffre && s.coffre.cles && !s.coffre.cles[nk] ? 'La clé de « ' + (m.libelle || m.id) + ' » pour ce service n’est pas encore créée : elle le sera à la prochaine connexion d’un administrateur.'
          : 'Vous n’avez pas la clé de « ' + (m.libelle || m.id) + ' » pour ce service : saisie impossible.');
      }
    }
    // Clé du module pas encore créée (coffre d'avant ce module, en attente de l'administrateur) : module affiché, comme avant
    if (m && v2(s) && s.coffre && !s.coffre.cles[m.id]) m = null;
    var nom = m ? m.id : idModule(), j = js.filter(function (x) { return x.nom === nom; })[0];
    if (!j) throw new Error('Vous n’avez pas la clé du module « ' + ((m || moduleActif()).libelle || nom) + ' » : saisie impossible.');
    return j;
  }
  /**
   * Activation du module par service (architecture § 5) : aucune saisie du module ne peut toucher un service où il
   * est désactivé (données conservées, consultation seule). Les saisies du socle ne sont pas concernées.
   */
  function controlerActivation(s, type, data) {
    var m = moduleDe(type), cfg = config(s);
    var jv = null;
    try { jv = journalPour(s, journaux(s), type, data); } catch (e) { jv = null; }   // clé absente : le motif d'activation prime
    if (!s.etat || !m.saisies.cibles || (jv && jv.nom === SOCLE)) return;
    var inactifs = m.saisies.cibles(etatDe(s, m) || {}, { type: type, data: data || {} }).filter(function (c) { return !m.droits.serviceActif(cfg, c); });
    if (inactifs.length) {
      var lib = inactifs.map(function (c) { var x = (cfg.services || []).filter(function (v) { return v.code === c; })[0]; return x ? x.libelle : c; }).join(', ');
      throw new Error('Le module « ' + (m.libelle || m.id) + ' » est désactivé pour ' + (inactifs.length > 1 ? 'les services ' : 'le service ') + lib + ' : consultation seule, aucune saisie possible.');
    }
  }
  /** Contrôles propres au module avant l'enregistrement (contrat : `saisies.controler(type, data, ctx)`), ex. tâches de l'Agenda. */
  function controlerModule(s, type, data) {
    var m = moduleDe(type);
    if (!m || !m.saisies || typeof m.saisies.controler !== 'function') return;
    var c = s.compteEffectif && s.compteEffectif(), G = c && socle('groupes', './groupes.js'), comptes = s.comptes || [];
    // Rôles selon le service (phase 5) : le module contrôle avec les rôles du compte, et des autres comptes, dans le
    // service que la saisie concerne (un seul service : sinon rôles habituels)
    var RS = socle('rolesServices', './roles-services.js'), cfg = config(s), cib = ciblesDe(s, type, data);
    if (RS && c && cib.length === 1) {
      var base = compteDeBase(s);
      if (base && RS.aDesRoles(cfg, base)) c = RS.compteDans(base, cfg, cib[0]);
      comptes = comptes.map(function (x) { return RS.aDesRoles(cfg, x) ? RS.compteDans(x, cfg, cib[0]) : x; });
    }
    m.saisies.controler(type, data || {}, { etat: etatDe(s, m), config: cfg, posteLocal: s.posteLocal || '', peut: function (t) { return s.peut(t); },
      compte: c ? Object.assign({}, c, { groupes: G ? G.de(cfg, c.id) : [] }) : null, comptes: comptes });
  }
  /** Services que vise une saisie (contrat du module : `saisies.cibles`) ; aucun pour le journal du socle. */
  function ciblesDe(s, type, data) {
    var m = moduleDe(type);
    if (!s.etat || !m || !m.saisies || !m.saisies.cibles) return [];
    var jv = null;
    try { jv = journalPour(s, journaux(s), type, data); } catch (e) { jv = null; }
    if (jv && jv.nom === SOCLE) return [];
    try { return m.saisies.cibles(etatDe(s, m) || {}, { type: type, data: data || {} }) || []; } catch (e) { return []; }
  }
  /** Compte connecté avec ses prêts de droits, sans les rôles propres à un service (base des rôles selon le service). */
  function compteDeBase(s) {
    if (!s.utilisateur || s.apercu) return null;
    var DL = socle('delegations', './delegations.js');
    return DL && s.etat ? DL.appliquer(s.utilisateur, config(s), Date.now()) : s.utilisateur;
  }
  /**
   * Rôles selon le service (phase 5, décision du porteur du 15 novembre 2026) : chaque saisie est permise par les rôles
   * du compte dans chacun des services qu'elle concerne ; « Tous les services » cumule l'affichage, pas les droits.
   */
  function controlerRolesService(s, type, data) {
    var RS = socle('rolesServices', './roles-services.js'), cfg = config(s), base = compteDeBase(s);
    if (!RS || !base || !RS.aDesRoles(cfg, base)) return;
    var m = moduleDe(type);
    ciblesDe(s, type, data).forEach(function (sv) {
      if (m.droits.peut(RS.rolesDans(base, cfg, sv), type, cfg)) return;
      var x = (cfg.services || []).filter(function (v) { return v.code === sv; })[0];
      throw new Error('Votre rôle dans le service ' + (x ? x.libelle : sv) + ' ne permet pas cette action.');
    });
  }
  // ---------------------------------------------------------- Trousseau (étape 4)
  function v2(s) { return !!(s.coffre && s.coffre.version === 2); }
  function idModule() { return moduleActif().id || 'isocont'; }
  function modulesDeclares() { return SIC.modules ? SIC.modules.liste().map(function (m) { return m.id; }) : [idModule()]; }
  /** Clés à créer par l'administrateur : modules déclarés et clés propres des données protégées (0.18.0). */
  function MSG() { return SIC.messagerie || null; }
  function DOCM() { return SIC.documents || null; }
  function clesDeclarees(s) {
    return modulesDeclares().concat(CH() && s.etat ? CH().clesPropres(config(s)).map(function (x) { return x.nom; }) : [])
      // Clés propres déclarées par les modules (`cles` du contrat, 0.113.0) : messagerie (destinataires), Mes tâches de
      // l'agenda (une clé de liste par agent), Équipe (coordonnées), Documents (partages)…
      .concat(clesDesModules(s))
      // Traçabilité des consultations (0.101.0) : clés de lecture des traces, par service et pour l'établissement
      .concat(CS() && s.etat ? CS().clesNecessaires(config(s)) : [], CX() && s.etat ? CX().clesNecessaires(config(s)) : []);
  }
  function clesDesModules(s) {
    var r = [];
    (SIC.modules ? SIC.modules.liste() : []).forEach(function (m) { if (m.cles && typeof m.cles.noms === 'function') r = r.concat(m.cles.noms(config(s), s.comptes || [], !!s.etat) || []); });
    return r;
  }
  /** Module qui déclare le préfixe d'une clé propre (null : clé du socle ou d'un module). */
  function moduleDeCle(nom) {
    return (SIC.modules ? SIC.modules.liste() : []).filter(function (m) { return m.cles && (m.cles.prefixes || []).some(function (p) { return String(nom).indexOf(p) === 0; }); })[0] || null;
  }
  /** Trousseau ouvert : `cle` = jeu de la plateforme (comptes, journal du socle, préférences, traces). */
  function installerTrousseau(s, trousseau, privee8, cleV1) {
    s.trousseau = trousseau; s.privee8 = privee8 || null; s.cleV1 = cleV1 || null;
    s.cle = trousseau[T.PLATEFORME];
  }
  /** Coffre version 1 : la clé de données unique tient lieu de toutes les clés de droit (comportement d'origine). */
  function trousseauV1(s, cle) { var j = T.jeuV1(cle), t = {}; t[T.PLATEFORME] = j; t[idModule()] = j; modulesDeclares().forEach(function (n) { t[n] = j; }); installerTrousseau(s, t, null, cle); }
  function jeuModule(s) { return s.trousseau && (s.trousseau[idModule()] || s.trousseau[T.PLATEFORME]); }
  /**
   * Ouvre le trousseau avec le contenu d'un emballage (partie privée et ancre, 0.5.0) : attestation du coffre vérifiée
   * d'abord (signature, ancre, version) ; seules les générations attestées sont acceptées.
   */
  async function ouvrirAvecPrivee(s, pour, octets) {
    var p = C.ouvrirPaquet(octets);
    s.ancre = p.ancre;
    s.controle = await controler(s, s.coffre);
    poserGraine(s, p.kem || null);
    var kem = paireKEMSession(s);
    try { installerTrousseau(s, await T.ouvrir(vueCoffre(s, s.coffre), pour, await C.importerPrivee(p.prive8), s.controle.etat, kem), p.prive8); }
    finally { if (kem) kem.prive.fill(0); }
    await ouvrirAttestation(s, s.coffre);
  }

  // ---------------------------------------------------------- Attestation du coffre (0.5.0, attestation.js)
  /** Mémoire du poste : plus haut compteur d'attestation vu pour ce coffre (une version antérieure remise est détectée). */
  function memoire(s) {
    if (s.memoirePoste) return s.memoirePoste;
    try { if (typeof localStorage !== 'undefined') return { lire: function (k) { return localStorage.getItem(k); }, ecrire: function (k, v) { localStorage.setItem(k, v); } }; } catch (e) { /* sans stockage */ }
    return null;
  }
  function nVu(s, coffre) { var m = memoire(s); return m && coffre ? +(m.lire('sic-attestation-n:' + coffre.creeLe) || 0) : 0; }
  function retenirN(s, coffre, n) { var m = memoire(s); if (m && coffre && n > nVu(s, coffre)) m.ecrire('sic-attestation-n:' + coffre.creeLe, String(n)); }
  function bloquantes(r) { return ((r && r.anomalies) || []).filter(function (x) { return x.bloquante; }); }
  /** Vérification faite par tout agent : attestation (attestation.js) et mémoire du poste. */
  async function controler(s, coffre) {
    if (!coffre || coffre.version !== 2) return { etat: null, anomalies: [] };
    var r = await A.verifier(coffre, s.ancre), vu = nVu(s, coffre);
    if (r.etat && r.etat.n < vu) r.anomalies.push({ code: 'ancienne', texte: 'Une version antérieure du coffre a été remise en place : l’administrateur doit renouveler les clés avant toute saisie.', bloquante: true });
    if (!r.etat && vu > 0) r.anomalies.forEach(function (x) { if (x.code === 'absente') { x.bloquante = true; x.texte = 'L’attestation du coffre a été retirée hors de l’outil.'; } });
    return r;
  }
  /** Clés d'attestation ouvertes si la session détient la clé maîtresse de plateforme (administrateur, clé de secours). */
  async function ouvrirAttestation(s, coffre) {
    A.effacerCles(s.attest);
    s.attest = null;
    var j = s.trousseau && s.trousseau[T.PLATEFORME];
    if (v2(s) && j && j.maitresse) s.attest = await A.ouvrirCles(coffre, j.maitresse);
  }
  function attestateur(s) { var j = v2(s) && s.trousseau && s.trousseau[T.PLATEFORME]; return !!(j && j.maitresse); }
  async function ancreSession(s) { return s.ancre || (s.attest ? C.ancreDe(s.attest.publique) : null); }
  /**
   * Ce que disent les versions attestées du coffre (historique et coffre actuel) : plus haut compteur, plus hautes
   * générations employées, empreintes attestées des générations et des clés maîtresses. Seules les versions signées
   * par la clé d'attestation de la session (ou du coffre actuel) comptent.
   */
  async function historiqueAttestations(s, coffre) {
    var res = { n: 0, cles: {}, empreintes: {}, maitresses: {} }, vs = [];
    try { vs = await s.dossier.versionsCoffre(); } catch (e) { vs = []; }
    var publique = s.attest ? s.attest.publique : coffre.attestation && coffre.attestation.publique;
    vs = [{ coffre: coffre }].concat(vs);
    for (var i = 0; i < vs.length; i++) {
      var c = vs[i].coffre;
      if (!c || c.version !== 2 || c.creeLe !== coffre.creeLe) continue;
      var a = c.attestation, e = A.etatDe(c);
      if (!a || !e || a.publique !== publique || !(await C.verifierSignature(a.publique, a.etat, a.signature))) continue;
      res.n = Math.max(res.n, e.n);
      Object.keys(e.cles || {}).forEach(function (n) { res.cles[n] = Math.max(res.cles[n] || 0, e.cles[n].courante || 0); });
      Object.keys(e.empreintes || {}).forEach(function (n) { var m = res.empreintes[n] = res.empreintes[n] || {}; Object.keys(e.empreintes[n]).forEach(function (g) { m[g] = e.empreintes[n][g]; }); });
      Object.keys(e.maitresses || {}).forEach(function (n) { (res.maitresses[n] = res.maitresses[n] || []).push(e.maitresses[n]); });
    }
    return res;
  }
  /**
   * Avant un renouvellement de toutes les clés : seules les générations dont l'empreinte est attestée sont gardées
   * (remises explicitement ensuite) ; les autres sont déclarées perdues. Retourne la plus haute génération employée
   * de chaque clé (le renouvellement crée la suivante).
   */
  async function preparerRenouvellement(s, coffre, trousseau, h) {
    var depuis = {}, noms = Object.keys(coffre.cles);
    for (var i = 0; i < noms.length; i++) {
      var nom = noms[i], c = coffre.cles[nom], jeu = trousseau[nom], max = Math.max(c.courante, h.cles[nom] || 0);
      for (var g = 1; g <= max; g++) {
        if (T.perdue(c, g)) continue;
        var o = await jeu.octetsDe(g), att = h.empreintes[nom] && h.empreintes[nom][g];
        if (o && att && att === (await A.empreinteGeneration(nom, g, o))) continue;
        if (jeu.octets[g]) { jeu.octets[g].fill(0); delete jeu.octets[g]; }
        (c.perdues = c.perdues || []).push(g);
      }
      var okM = jeu.maitresse && (h.maitresses[nom] || []).indexOf(await A.empreinteGeneration(nom, 'm', jeu.maitresse)) >= 0;
      if (!okM) { if (jeu.maitresse) jeu.maitresse.fill(0); jeu.maitresse = C.nouvelleMaitresse(); }   // remplacée par le renouvellement
      depuis[nom] = max;
    }
    return depuis;
  }
  var TOUTES = ['absente', 'signature', 'ancre', 'coffre', 'cles', 'restaure', 'ancienne', 'comptes', 'agents', 'secours'];
  /** Anomalies vues par l'administrateur : celles de tout agent, puis comptes, parties publiques, clé de secours. */
  async function anomaliesAdmin(s, coffre, comptes, historique) {
    var r = await controler(s, coffre);
    var an = r.anomalies.slice();
    if (r.etat && s.attest) an = an.concat(await A.verifierAdmin(s.attest, coffre, r.etat, comptes));
    if (historique && r.etat) {
      var h = await historiqueAttestations(s, coffre);
      if (h.n > r.etat.n && !an.some(function (x) { return x.code === 'ancienne'; })) an.push({ code: 'ancienne', texte: 'Une version antérieure du coffre a été remise en place (une version plus récente figure dans l’historique) : renouvelez les clés.', bloquante: true });
    }
    return { etat: r.etat, anomalies: an };
  }
  // --- Signature des saisies (0.72.0, correctif de fond du constat S1) : voir signatures.js ---
  /** Identifiant de signature de la session (le compte de secours signe sous « secours »). */
  function idSignature(s) { return s.utilisateur ? (s.utilisateur.id === 'secours' ? T.SECOURS : s.utilisateur.id) : null; }
  /** Clé de signature de la session, tirée de sa clé personnelle (recalculée quand celle-ci change). */
  async function cleSignature(s) {
    if (!v2(s) || !s.privee8 || !SG() || !s.utilisateur) return null;
    if (s.signature && s.signature.de === s.privee8) return s.signature.k;
    if (s.signature) s.signature.k.prive8.fill(0);
    s.signature = { de: s.privee8, k: await SG().paireAgent(s.privee8) };
    return s.signature.k;
  }
  function oublierSignature(s) { if (s.signature) s.signature.k.prive8.fill(0); s.signature = null; s.ctxSignatures = null; }
  /** Signe une saisie avant son écriture (sans effet pour un coffre version 1). */
  async function signerSaisie(s, evt) {
    var k = await cleSignature(s);
    if (k) await SG().signerSaisie(evt, k, idSignature(s));
    return evt;
  }
  /** Clé de signature posée par l'administrateur (compte créé, mot de passe réinitialisé) : attestée à la signature du coffre. */
  function retenirSignature(s, id, p) { s.nouvellesSignatures = s.nouvellesSignatures || {}; (s.nouvellesSignatures[id] = s.nouvellesSignatures[id] || []).push(p); }
  /**
   * Champs de l'état attesté propres aux signatures : clés attestées (déjà valides, preuves vérifiées, clés posées par
   * l'administrateur, clé de la session qui signe), comptes administrateurs, exigence (jamais retirée une fois posée).
   */
  async function infoSignatures(s, coffre, cles, info, prec) {
    if (!SG()) return;
    var nouv = JSON.parse(JSON.stringify(s.nouvellesSignatures || {})), moi = idSignature(s), k = await cleSignature(s);
    if (moi && k) (nouv[moi] = nouv[moi] || []).push(k.publique);
    if (moi && s.priveeEnAttente) (nouv[moi] = nouv[moi] || []).push(await SG().publiqueAgent(s.priveeEnAttente));
    var r = await SG().aAttester(coffre, prec || null, cles, nouv);
    info.signatures = r.signatures; s.signaturesNonVerifiees = r.nonVerifiees;
    info.admins = (s.comptes || []).filter(function (c) { return c.actif !== false && (c.roles || []).indexOf('ADMIN') >= 0; }).map(function (c) { return c.id; }).concat([T.SECOURS]);
    var exige = (prec && prec.saisiesSignees) || s.exigerSignaturesLe;
    if (exige) info.saisiesSignees = exige;
  }
  /** Contexte de vérification des saisies lues (gardé tant que le coffre et son état attesté ne changent pas). */
  async function contexteSignatures(s) {
    var etat = s.controle && s.controle.etat, cle = (s.coffre && s.coffre.rev) + '|' + (etat ? etat.n + '|' + (s.coffre.attestation || {}).signature : '-'), pv = s.provisoires || {}, idsPv = Object.keys(pv).sort();
    if (idsPv.length) cle += '|' + idsPv.join();
    if (!s.ctxSignatures || s.ctxSignatures.cle !== cle) {
      var ctx = await SG().contexte(s.coffre, etat);
      // Comptes provisoires (0.147.0) : clé de signature garantie par la signature du cadre, tant que le coffre ne l'atteste pas
      idsPv.forEach(function (id) { if (!(ctx.cles[id] && ctx.cles[id].cles.length)) ctx.cles[id] = { cles: [pv[id].signature], enAttente: [] }; });
      s.ctxSignatures = { cle: cle, ctx: ctx };
    }
    return s.ctxSignatures;
  }
  /**
   * Vérifie les saisies lues d'un journal : les saisies écartées (non signées sous exigence, signature fausse, écrites
   * au nom d'un autre) sont gardées à part, masquées et signalées ; revérifiées quand le coffre change (clé reçue).
   */
  async function verifierLues(s, j, evts) {
    if (!v2(s) || s.formation || !SG() || !s.coffre) return evts;
    var c = await contexteSignatures(s), garde = [];
    j.ecartes = j.ecartes || []; j.statSig = j.statSig || { ok: 0, provisoire: 0, ancienne: 0 };
    if (j.ecartes.length && j.ctxEcartes !== c.cle) { evts = j.ecartes.map(function (x) { return x.evt; }).concat(evts); j.ecartes = []; }
    j.ctxEcartes = c.cle;
    // Vérification par lots de saisies traitées en parallèle (test de charge du 16 novembre 2026 : trois fois plus rapide
    // sur deux cœurs, davantage sur un poste qui en a plus) ; résultat dans l'ordre des saisies, identique
    var LOT = 64, resultats = new Array(evts.length);
    for (var i = 0; i < evts.length; i += LOT) {
      var lot = evts.slice(i, i + LOT), sorties = lot.map(function () { return {}; });
      var rs = await Promise.all(lot.map(function (e, n) { return SG().verifierSaisie(e, c.ctx, sorties[n]); }));
      for (var k = 0; k < rs.length; k++) { resultats[i + k] = rs[k]; if (sorties[k].cle) { j.clesVerif = j.clesVerif || {}; j.clesVerif[lot[k].id] = sorties[k].cle; } }
    }
    for (i = 0; i < evts.length; i++) {
      var r = resultats[i];
      if (r === 'ok' || r === 'provisoire' || r === 'ancienne') { j.statSig[r]++; garde.push(evts[i]); }
      else j.ecartes.push({ evt: evts[i], raison: r });
    }
    return garde;
  }
  /**
   * Inscrit la clé de signature de la session dans le coffre si elle n'y est pas (compte d'avant 0.72.0 : preuve tirée
   * du témoin, vérifiée par l'administrateur) ; administrateur : fait attester sa clé et les clés en attente.
   */
  async function inscrireSignature(s) {
    if (!v2(s) || s.formation || !SG() || !s.coffre || !s.privee8) return;
    var k = await cleSignature(s), moi = idSignature(s), c = await contexteSignatures(s), x = c.ctx.cles[moi] || { cles: [], enAttente: [] };
    if (attestateur(s)) {
      var attente = Object.keys(c.ctx.cles).some(function (id) { return c.ctx.cles[id].enAttente.length; });
      if ((x.cles.indexOf(k.publique) < 0 || attente) && !bloquantes(s.controle).length) await s.modifierCoffre(async function () { /* nouvel état attesté */ });
      return;
    }
    if (x.cles.indexOf(k.publique) >= 0 || x.enAttente.indexOf(k.publique) >= 0) return;
    var etat = s.controle && s.controle.etat;
    var temoin = A.temoinPour(etat, C.courbePrivee(s.privee8).id);
    if (!temoin) return;
    var e = await SG().preuve(s.privee8, temoin, moi, k.publique);
    await s.modifierCoffre(async function (cf) {
      var a = cf.agents[moi];
      if (!a) return;
      a.sig = (Array.isArray(a.sig) ? a.sig : []).filter(function (y) { return y && y.p !== e.p; }).concat([e]);
    });
  }

  /** Signe l'état du coffre à écrire (administrateur) ; crée les clés d'attestation si le coffre n'en a pas encore. */
  async function signerCoffre(s, coffre, trousseau, nMin) {
    if (!s.attestEnAttente && !s.attest) s.attestEnAttente = await A.creerCles(courbe(s));
    var cles = s.attestEnAttente || s.attest, prec = A.etatDe(coffre);
    // Nouvelles clés en P-384 : témoin P-384 créé s'il manque, puis toujours gardé (clés d'agents déjà passées en P-384)
    if (courbe(s) === 'p384') await A.ajouterTemoin(cles, 'p384');
    var n = Math.max(prec ? prec.n : 0, s.controle && s.controle.etat ? s.controle.etat.n : 0, nVu(s, coffre), nMin || 0) + 1;
    var info = { n: n, par: s.utilisateur ? s.utilisateur.id : null };
    await infoSignatures(s, coffre, cles, info, s.controle && s.controle.etat);
    // Règles de connexion : celles que l'administrateur vient de régler, sinon celles de l'état attesté précédent — jamais
    // celles lues dans le coffre (un fichier modifié hors de l'outil ne lève pas l'exigence du second facteur)
    var cx = s.connexionEnAttente || (s.controle && s.controle.etat && s.controle.etat.connexion) || null;
    if (cx) info.connexion = coffre.connexion = normaliserConnexion(cx); else delete coffre.connexion;
    info.pq = pq(s);   // parties publiques ML-KEM des clés de destinataires (0.100.0)
    info.courbe = courbe(s);
    return A.signer(cles, trousseau, coffre, s.comptes, info);
  }
  // --- Horloge du poste (0.77.0, constat S6 de l'audit) ---
  // Les heures des saisies et les échéances légales viennent de l'horloge du poste. À chaque écriture, la date que le
  // serveur du partage donne au fichier est comparée à celle du poste : un écart de plus de 5 minutes est signalé
  // (bandeau, trace au journal une fois par session). Sans date fiable du système de fichiers, rien n'est signalé.
  var ECART_HORLOGE_MAX = 5 * 60 * 1000;
  function noterHorloge(s, d) {
    var m = d && d.ecartHorloge;
    if (!m || s.formation) return;
    // Écart mesuré deux fois de suite au-delà du seuil : évite une fausse alerte sur un fichier copié ou un cache
    var hors = Math.abs(m.ecart) > ECART_HORLOGE_MAX;
    s.ecartHorloge = hors && s.ecartHorlogeBrut && Math.abs(s.ecartHorlogeBrut.ecart) > ECART_HORLOGE_MAX ? m : (hors ? s.ecartHorloge : null);
    s.ecartHorlogeBrut = m;
    if (s.ecartHorloge && !s.horlogeTracee) {
      s.horlogeTracee = true;
      var min = Math.round(s.ecartHorloge.ecart / 60000);
      s.tracer('HORLOGE', { ecartMinutes: min, libelle: 'horloge du poste ' + (min > 0 ? 'en avance' : 'en retard') + ' de ' + Math.abs(min) + ' min sur le serveur du partage' }).catch(function () { /* trace facultative */ });
    }
  }
  /** Écart d'horloge signalé : { minutes } (positif : le poste avance), ou null. */
  Session.prototype.ecartHorlogeSignale = function () { return this.ecartHorloge ? { minutes: Math.round(this.ecartHorloge.ecart / 60000) } : null; };

  // --- Connexion : règle des mots de passe, second facteur, code de la clé (0.75.0, constat S3 de l'audit) ---
  var CONNEXION_DEFAUT = { regleMdp: 'renforcee', secondFacteur: [], codeCle: false };
  function normaliserConnexion(v) {
    v = v && typeof v === 'object' ? v : {};
    var l = Array.isArray(v.secondFacteur) ? v.secondFacteur.filter(function (r, i, a) { return typeof r === 'string' && /^[A-Z_*]{1,40}$/.test(r) && a.indexOf(r) === i; }) : [];
    return { regleMdp: v.regleMdp === 'simple' ? 'simple' : 'renforcee', secondFacteur: l.indexOf('*') >= 0 ? ['*'] : l.sort(), codeCle: v.codeCle === true };
  }
  /** Règles de connexion en vigueur : celles de l'état attesté (à défaut, avant la connexion, celles du coffre). */
  function politique(s) {
    var etat = s.controle && s.controle.etat;
    return normaliserConnexion(etat ? etat.connexion : s.coffre && s.coffre.connexion);
  }
  /**
   * Ouvre l'un des emballages par mot de passe (`embs`, d'un même compte) : enveloppe simple, ou à deux enveloppes
   * (clé de sécurité demandée d'abord). Retourne { secret, emb } ou null si le mot de passe n'ouvre rien.
   */
  async function ouvrirParMotDePasse(s, embs, motDePasse, brut) {
    var simples = embs.filter(function (e) { return !e.cle2; }), doubles = embs.filter(function (e) { return e.cle2; });
    for (var i = 0; i < simples.length; i++) { try { return { secret: await C.deballerMotDePasse(simples[i], motDePasse, brut), emb: simples[i] }; } catch (e) { /* suivant */ } }
    if (!doubles.length) return null;
    var r = await C.evaluerCles(doubles.map(function (e) { return Object.assign({ embId: e.id }, e.cle2); }), politique(s).codeCle);
    var emb = doubles.filter(function (e) { return e.id === r.cle.embId; })[0];
    try { return { secret: await C.deballerDouble(emb, r.k, motDePasse, brut), emb: emb, k: r.k }; } catch (e) { return null; }
  }

  /** Réemballe l'emballage de connexion avec l'ancre (emballage d'avant 0.5.0, ou attestation tout juste établie). */
  async function ancrerEmballage(s, emb, secret) {
    var ancre = await ancreSession(s);
    if (!ancre || !s.privee8 || !emb || emb.cle2) return;
    var neuf = emb.methode === 'secours' ? await C.emballerCodeSecours(paquetSession(s, ancre), secret) : await C.emballerMotDePasse(paquetSession(s, ancre), secret, emb.iterations);
    await s.modifierCoffre(async function (coffre) {
      var e = coffre.emballages.filter(function (x) { return x.id === emb.id; })[0];
      if (e) { e.sel = neuf.sel; e.iterations = neuf.iterations; e.cle = neuf.cle; }
    });
    s.ancre = ancre;
  }
  /**
   * Après l'ouverture d'une session (version 2) : un agent ne se connecte pas sur un coffre dont l'attestation est
   * invalide ; l'administrateur, oui, pour le réparer (aucune remise de clé tant que l'anomalie demeure). Attestation
   * établie au besoin (coffre d'avant 0.5.0) et emballage ancré.
   */
  async function apresOuverture(s, emb, secret) {
    if (!v2(s) || s.formation) return;
    if (attestateur(s)) {
      s.controle = await anomaliesAdmin(s, s.coffre, horsProvisoires(s.comptes), true);
      if (!s.coffre.attestation && !bloquantes(s.controle).length) { await s.modifierCoffre(async function () {}); await s.tracer('ATTESTATION', { libelle: 'attestation du coffre établie' }); }
    } else {
      var b = bloquantes(s.controle);
      if (b.length) { s.verrouiller(); throw new Error(b[0].texte + ' Connexion impossible : prévenez l’administrateur.'); }
    }
    if (s.controle.etat || s.attest) retenirN(s, s.coffre, (A.etatDe(s.coffre) || {}).n || 0);
    if (!s.ancre && secret && s.coffre.attestation && !bloquantes(s.controle).length) await ancrerEmballage(s, emb, secret);
  }
  /**
   * Après la première lecture des journaux (réglages connus) : l'administrateur crée la clé d'un module déclaré après
   * la création du coffre (module Patients, étape 5) et la remet selon les droits.
   */
  async function apresSynchro(s) {
    try { await inscrireSignature(s); } catch (e) { /* clé de signature inscrite à la prochaine connexion */ }
    if (!v2(s) || s.formation || !attestateur(s) || bloquantes(s.controle).length) return;
    await clesModulesManquantes(s);
    try { await kemGroupesAJour(s); } catch (e) { /* parties publiques ML-KEM attestées à la prochaine connexion */ }
    // Accès particuliers (0.31.0) : prêts de droits finis (clés retirées). Depuis le correctif du 15 novembre 2026, les
    // comptes d'intervenants demandés et les clés nouvelles attendent la confirmation de l'administrateur
    // (`remisesAConfirmer`, `demandesComptesAConfirmer`) : ils découlent de réglages qu'un autre agent a écrits.
    try { if (s.etat) await s.appliquerDroits(); } catch (e) { s.erreurDroits = e.message; }
  }
  /** Fonction post-quantique activée : clés de destinataires dont la génération courante n'a pas encore de partie ML-KEM attestée. */
  function groupesSansKEM(s) {
    var etat = s.controle && s.controle.etat, p = (etat && etat.publiques) || {}, k = (etat && etat.kemGroupes) || {};
    return Object.keys(p).filter(function (n) { var g = s.coffre.cles[n] && s.coffre.cles[n].courante; return g && p[n][g] && !(k[n] && k[n][g]); });
  }
  /** Administrateur : attestation refaite pour donner leur partie ML-KEM aux clés de destinataires (0.100.0). */
  async function kemGroupesAJour(s) {
    if (!pq(s) || !groupesSansKEM(s).length) return;
    await s.modifierCoffre(async function () {});
  }
  async function clesModulesManquantes(s) {
    var manquantes = clesDeclarees(s).filter(function (n) { return !s.coffre.cles[n]; });
    if (!manquantes.length) return;
    await s.modifierCoffre(async function (cf, comptes) {
      var t = travail(s);
      manquantes.forEach(function (n) { T.ajouterCle(t, cf, n); });
      await T.appliquerDroits(t, cf, comptesPourClesAvec(comptes, config(s)), aDroitPour(s), { approuve: approbation(s) });
    });
    oublierJournaux(s);
    await s.synchroniser();
    await s.tracer('CLE_MODULE', { cles: manquantes, libelle: 'clé créée pour ' + manquantes.map(function (n) { var m = SIC.modules && SIC.modules.obtenir(n), lk = /^d-/.test(n) && CH() ? CH().lireCle(n) : null, d = lk ? CH().definition(config(s), lk.id) : null; return m ? m.libelle : d ? 'la donnée « ' + d.libelle + ' »' + (lk.perimetre ? ' (' + lk.perimetre.replace(/^sv-/, '') + ')' : '') : n; }).join(', ') });
  }
  /**
   * Demandes de comptes d'intervenants extérieurs (0.31.0) : la session d'un administrateur crée les comptes préparés par
   * le cadre (partie publique et partie privée emballée par le mot de passe provisoire, jamais le mot de passe), ou
   * applique la prolongation ou la fin demandée ; la demande est marquée faite (ou refusée, avec le motif).
   */
  async function traiterDemandesComptes(s, ids) {
    var DL = socle('delegations', './delegations.js'), cfg = config(s);
    if (!DL || !s.etat) return;
    var att = DL.enAttente(cfg).filter(function (d) { return !ids || ids.indexOf(d.id) >= 0; });
    if (!att.length) return;
    var brut = JSON.parse(JSON.stringify(cfg.comptesDemandes || { demandes: [] })), faits = [];
    for (var i = 0; i < att.length; i++) {
      var d = att[i], x = brut.demandes.filter(function (y) { return y.id === d.id; })[0];
      try {
        var auteur = (s.comptes || []).filter(function (c) { return c.id === d.par; })[0];
        if (!auteur) throw new Error('auteur de la demande inconnu');
        DL.controlerDemande(d, auteur, s.comptes || [], Date.now());
        if (d.action === 'creer') {
          var id = await creerComptePrepare(s, d);
          x.compte = id;
        } else {
          var c = s.comptes.filter(function (y) { return y.id === d.compte; })[0];
          await s.modifierRoles(c.id, ['INTERVENANT'], d.actif, d.services, c.formation !== false, d.finValidite || c.finValidite || '');
        }
        x.etat = 'faite'; x.traiteLe = new Date().toISOString(); delete x.emb;
        faits.push(d.nom || d.login || d.compte);
      } catch (e) { x.etat = 'refusee'; x.message = String(e.message || e).slice(0, 200); x.traiteLe = new Date().toISOString(); delete x.emb; }
    }
    await s.enregistrer('CONFIG', { cle: 'comptesDemandes', valeur: brut });
    if (faits.length) await s.tracer('INTERVENANTS', { comptes: faits, libelle: 'demandes de comptes d’intervenants extérieurs traitées' });
  }
  /** Crée un compte préparé hors de la session de l'administrateur (demande du cadre) : identifiant du compte créé. */
  async function creerComptePrepare(s, d) {
    var id = 'u' + id8(), publique = d.publique.publique, cle = await C.importerPublique(publique), emb = Object.assign({}, d.emb, { id: nouvelId(), userId: id, login: d.login });
    var compte = { id: id, login: d.login, nom: d.nom, roles: ['INTERVENANT'], services: d.services, actif: true, mdpProvisoire: true, formation: false, finValidite: d.finValidite, intervenant: { type: d.type } };
    await s.modifierCoffre(async function (coffre, comptes) {
      if (comptes.some(function (x) { return x.login === d.login; })) throw new Error('L’identifiant « ' + d.login + ' » existe déjà.');
      comptes.push(compte); coffre.emballages.push(emb); coffre.agents[id] = { publique: publique };
      if (typeof d.publique.kem === 'string') coffre.agents[id].kem = d.publique.kem;
      if (typeof d.publique.signature === 'string') { coffre.agents[id].sig = [{ p: d.publique.signature }]; retenirSignature(s, id, d.publique.signature); }
      coffre.enveloppes = coffre.enveloppes.concat(await T.enveloppesPour(s.trousseau, coffre, id, { ecdh: cle, kem: coffre.agents[id].kem || null }, T.droitsDe(coffre, compte, aDroitPour(s))));
    });
    await clesMessagerieAJour(s);
    await s.tracer('CREATION', { login: d.login, roles: ['INTERVENANT'], services: d.services, finValidite: d.finValidite, demandePar: d.par });
    return id;
  }
  /**
   * Demande d'un compte d'intervenant extérieur (cadre, 0.31.0) : la paire de clés et l'emballage par le mot de passe
   * provisoire sont préparés sur ce poste ; le compte est créé à la prochaine connexion d'un administrateur (aussitôt si
   * la session en est une). `c` : { nom, login, type, services, finValidite, motDePasse }.
   */
  Session.prototype.demanderCompteIntervenant = async function (c) {
    var DL = socle('delegations', './delegations.js');
    if (!v2(this)) throw new Error('Coffre d’ancien format : demandez à l’administrateur de créer le compte.');
    var nk = await T.nouvelleCle(pq(this), courbeAgent(this)), paire = nk.paire, p8 = nk.p8, ancre = await ancreSession(this);
    var sigIntervenant = SG() ? await SG().publiqueAgent(p8) : undefined;
    var emb = await C.emballerMotDePasse(C.paquet(p8, ancre, ancre ? nk.graine : null), c.motDePasse, c.aleatoire ? C.ITERATIONS_PROVISOIRE : undefined); p8.fill(0); if (nk.graine) nk.graine.fill(0);
    var d = { id: 'dc' + id8(), action: 'creer', etat: 'attente', login: String(c.login || '').trim().toLowerCase(), nom: String(c.nom || '').trim(), type: c.type, services: c.services || [], finValidite: c.finValidite,
      publique: { publique: nk.publique, signature: sigIntervenant, kem: ancre && nk.kem ? nk.kem : undefined }, emb: emb, par: this.utilisateur.id, le: new Date().toISOString() };
    DL.controlerDemande(DL.demande(d), this.utilisateur, this.comptes || [], Date.now());
    var v = JSON.parse(JSON.stringify(config(this).comptesDemandes || { demandes: [] }));
    v.demandes = (v.demandes || []).concat([d]);
    await this.enregistrer('CONFIG', { cle: 'comptesDemandes', valeur: v });
    if (attestateur(this)) await traiterDemandesComptes(this, [d.id]);   // sa propre demande seulement
    return d.id;
  };
  /** Prolongation, fin anticipée ou changement de services d'un compte d'intervenant (cadre ; appliqué par l'administrateur). */
  Session.prototype.demanderModificationIntervenant = async function (compteId, changement) {
    var DL = socle('delegations', './delegations.js'), c = (this.comptes || []).filter(function (x) { return x.id === compteId; })[0];
    if (!c) throw new Error('Compte introuvable.');
    var d = { id: 'dc' + id8(), action: 'modifier', etat: 'attente', compte: compteId, nom: c.nom, type: (c.intervenant && c.intervenant.type) || 'autre', services: changement.services || c.services, finValidite: changement.finValidite || c.finValidite,
      actif: changement.actif !== false, par: this.utilisateur.id, le: new Date().toISOString() };
    DL.controlerDemande(DL.demande(d), this.utilisateur, this.comptes || [], Date.now());
    var v = JSON.parse(JSON.stringify(config(this).comptesDemandes || { demandes: [] }));
    v.demandes = (v.demandes || []).concat([d]);
    await this.enregistrer('CONFIG', { cle: 'comptesDemandes', valeur: v });
    if (attestateur(this)) await traiterDemandesComptes(this, [d.id]);   // sa propre demande seulement
    return d.id;
  };
  /**
   * Demandes de comptes d'intervenants en attente de la confirmation d'un administrateur : [{ id, action, nom, login,
   * type, services, finValidite, par, auteur }] (vide pour un autre agent).
   */
  Session.prototype.demandesComptesAConfirmer = function () {
    var DL = socle('delegations', './delegations.js'), s = this;
    if (!DL || !gardien(this)) return [];
    return DL.enAttente(config(this)).map(function (d) {
      var c = (s.comptes || []).filter(function (x) { return x.id === d.par; })[0];
      return { id: d.id, action: d.action, nom: d.nom, login: d.login, type: d.type, services: d.services, finValidite: d.finValidite, par: d.par, auteur: c ? c.nom : 'auteur inconnu' };
    });
  };
  /** Traite les demandes de comptes d'intervenants confirmées par l'administrateur (`ids` ; toutes par défaut). */
  Session.prototype.confirmerDemandesComptes = async function (ids) {
    var s = this;
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    await acte(this, function () { return traiterDemandesComptes(s, ids || s.demandesComptesAConfirmer().map(function (d) { return d.id; })); });
  };
  /** Crée les clés manquantes (modules déclarés, clés propres des données) : connexion d'un administrateur, démonstration. */
  Session.prototype.creerClesManquantes = function () { return apresSynchro(this); };
  // --- Comptes provisoires (0.147.0) : créés par le cadre pendant un incident, voir comptes-provisoires.js ---
  function provisoiresActifs(s) { var V = socle('validations', './validations.js'); return !!CP() && !!V && V.actif(config(s), CP().FONCTION); }
  /** Coffre tel que le voit la session : pour un compte provisoire, avec la clé et les enveloppes de son fichier. */
  function vueCoffre(s, coffre) {
    var o = s.fichierProvisoire;
    if (!o || !coffre || (coffre.agents && coffre.agents[o.id])) return coffre;
    var ag = {}; ag[o.id] = { publique: o.agent.publique, kem: o.agent.kem || undefined };
    return Object.assign({}, coffre, { agents: Object.assign({}, coffre.agents, ag), enveloppes: (coffre.enveloppes || []).concat(o.enveloppes) });
  }
  /**
   * Vérifie un fichier de compte : forme, données de ce coffre, signature d'un agent dont la clé est attestée, contenu.
   * Retourne { fichier, compte, signature } ou null. Le rôle de l'auteur est contrôlé ensuite (`joindreProvisoires`).
   */
  async function verifierProvisoire(s, o, ctx) {
    if (!CP().forme(o) || o.donnees !== s.coffre.creeLe || !s.cle) return null;
    var cles = (ctx.cles[o.par] || {}).cles || [], t = CP().texteSigne(o), ok = false;
    for (var i = 0; i < cles.length && !ok; i++) ok = await C.verifierSignatureRapide(cles[i], t, o.signature);
    if (!ok) return null;
    try { var c = CP().compte(await C.dechiffrerJSON(s.cle, C.deb64(o.compte), 'compte-provisoire:' + o.id), o); return c ? { fichier: o, compte: c, signature: o.agent.signature } : null; } catch (e) { return null; }
  }
  /** Lit les fichiers de comptes arrivés depuis la dernière lecture. Vrai si l'un d'eux est nouveau. */
  async function lireProvisoires(s) {
    if (!v2(s) || s.formation || !SG() || !CP() || !s.dossier.nomsProvisoires) return false;
    var ids = await s.dossier.nomsProvisoires(), change = false, ctx = null, rev = s.coffre.rev;
    s.provisoires = s.provisoires || {}; s.provisoiresEcartes = s.provisoiresEcartes || {};
    for (var i = 0; i < ids.length; i++) {
      // Fichier écarté : revu seulement quand le coffre change (clé de signature du cadre reçue depuis)
      if (s.provisoires[ids[i]] || s.provisoiresEcartes[ids[i]] === rev) continue;
      ctx = ctx || await SG().contexte(s.coffre, s.controle && s.controle.etat);
      var o = await s.dossier.lireProvisoire(ids[i]), x = o && o.id === ids[i] ? await verifierProvisoire(s, o, ctx) : null;
      if (!s.cle) return false;
      if (x) { s.provisoires[ids[i]] = x; delete s.provisoiresEcartes[ids[i]]; change = true; } else s.provisoiresEcartes[ids[i]] = rev;
    }
    if (change) joindreProvisoires(s);
    return change;
  }
  function horsProvisoires(comptes) { return (comptes || []).filter(function (c) { return !c.provisoire; }); }
  function decisionsProvisoires(s) { return CP() && s.etat ? CP().decisions(s.etat.histoConfig) : {}; }
  /** Fin de l'incident d'un compte : ms, null s'il est en cours, undefined si la session ne peut pas le savoir. */
  function closIncident(s, inc) {
    var m = SIC.modules && SIC.modules.liste ? SIC.modules.liste().filter(function (x) { return x.incidents; })[0] : null, e = m && etatDe(s, m);
    return e ? m.incidents.clos(e, inc.id, inc.service) : undefined;
  }
  /**
   * Ajoute aux comptes lus dans le coffre les comptes provisoires reconnus : signés par un cadre des services visés (à la
   * date du fichier). Jamais écrits dans le coffre (`lireComptes` les écarte) ; un compte validé vient du coffre.
   */
  function joindreProvisoires(s) {
    if (!s.provisoires || !s.comptes) return;
    var du = s.comptes.filter(function (c) { return !c.provisoire; }), dec = decisionsProvisoires(s), delai = CP().jours(config(s)), now = Date.now();
    s.comptes = du;
    var plus = Object.keys(s.provisoires).sort().map(function (id) {
      var x = s.provisoires[id], par = du.filter(function (c) { return c.id === x.fichier.par; })[0];
      if (du.some(function (c) { return c.id === id; }) || !par || !CP().auteurPermis(compteA(s, par, x.fichier.le), x.compte.services)) return null;
      var st = CP().statut(x.fichier.le, dec[id], closIncident(s, x.compte.incident), delai, now);
      return Object.assign({}, x.compte, { nom: x.compte.nom + ' (compte provisoire)', actif: CP().ouvert(st) && provisoiresActifs(s), formation: false,
        provisoire: { nom: x.compte.nom, par: x.fichier.par, le: x.fichier.le, etat: st.etat, fin: st.fin, motif: (dec[id] || {}).motif || '' } });
    }).filter(Boolean);
    if (plus.length) s.comptes = du.concat(plus);
    var moi = s.utilisateur && s.fichierProvisoire && s.comptes.filter(function (c) { return c.id === s.utilisateur.id; })[0];
    if (moi) s.utilisateur = moi;
  }
  /** Session d'un compte provisoire refusé, fermé ou suspendu depuis : verrouillée, avec l'explication. */
  function motifClos(s) {
    var u = s.utilisateur;
    if (!u || !u.provisoire || u.actif) return '';
    return provisoiresActifs(s) ? CP().refus(u.provisoire) : 'Les comptes provisoires ont été désactivés par l’établissement.';
  }
  function fermerSiProvisoireClos(s) {
    var m = s.connexionEnCours ? '' : motifClos(s);
    if (!m) return false;
    s.verrouiller(); s.notifier({ source: 'verrou', message: m });
    return true;
  }
  /** Connexion d'un compte provisoire ; faux si l'identifiant et le mot de passe n'en ouvrent aucun. */
  async function connexionProvisoire(s, login, motDePasse) {
    if (!v2(s) || !CP() || !SG() || !s.dossier.nomsProvisoires) return false;
    var ids = await s.dossier.nomsProvisoires(), ident = ids.length ? await C.identifiantMasque(s.coffre.selIdentifiants, login) : '', o = null, secret = null;
    for (var i = 0; i < ids.length && !secret; i++) {
      o = await s.dossier.lireProvisoire(ids[i]);
      if (!CP().forme(o, ids[i]) || o.ident !== ident || (s.coffre.agents && s.coffre.agents[o.id])) continue;
      try { secret = await C.deballerMotDePasse(o.emb, motDePasse, true); } catch (e) { secret = null; }
    }
    if (!secret) return false;
    Session.essais.reussite();
    s.fichierProvisoire = o; s.connexionEnCours = true;
    try {
      await ouvrirAvecPrivee(s, o.id, secret);
      if (!s.ancre || !s.controle.etat || bloquantes(s.controle).length) throw new Error('Le coffre de ce poste n’a pas pu être vérifié : connexion impossible avec un compte provisoire. Prévenez l’administrateur.');
      try { await lireComptes(s); } catch (e) { throw new Error('Ce compte provisoire ne s’ouvre plus : il a été refusé par l’administrateur, ou les clés ont changé depuis sa création. Adressez-vous au cadre ou à l’administrateur.'); }
      await lireProvisoires(s);
      s.utilisateur = s.comptes.filter(function (c) { return c.id === o.id && c.provisoire; })[0] || null;
      if (!s.utilisateur) throw new Error('Ce compte provisoire n’est pas reconnu sur ce poste : adressez-vous au cadre qui l’a créé.');
      retenirN(s, s.coffre, s.controle.etat.n);
      await s.synchroniser();
      var m = motifClos(s);
      if (m) throw new Error(m);
    } catch (e) { s.verrouiller(); throw e; } finally { s.connexionEnCours = false; }
    if (s.chronoEnCours) chronoPret(s);
    return true;
  }
  /**
   * Crée un compte provisoire. `d` : { nom, login, fonction, services, incidentService }. Retourne { id, login, motDePasse
   * (montré une fois, écrit nulle part), manquantes : libellés des clés que le cadre ne détient pas }.
   */
  Session.prototype.creerCompteProvisoire = async function (d, options) {
    var s = this, moi = this.utilisateur, clos = null;
    if (!v2(this) || this.formation || !SG()) throw new Error('Possible seulement sur les données réelles.');
    if (!provisoiresActifs(this)) throw new Error('Comptes provisoires : fonction désactivée par l’établissement (onglet « Validations »).');
    var m = SIC.modules.liste().filter(function (x) { return x.incidents; })[0], e = m && etatDe(this, m);
    d = Object.assign({}, d, { nom: String(d.nom || '').trim(), login: String(d.login || '').trim().toLowerCase() });
    var inc = options && options.demonstration && this.dossier.mode === 'demo' ? { id: 'demonstration' } : e && (d.services || []).indexOf(d.incidentService) >= 0 ? m.incidents.enCours(e, d.incidentService) : null;
    CP().controler(d, moi, { comptes: this.comptes, incident: inc });
    var ancre = await ancreSession(this), k = await cleSignature(this);
    if (!ancre || !k || !this.controle || !this.controle.etat || bloquantes(this.controle).length) throw new Error('Coffre non vérifié : aucun compte ne peut être créé depuis ce poste. Prévenez l’administrateur.');
    var id = 'u' + id8(), f = CP().fonction(d.fonction), mdp = C.nouveauMotDePasseProvisoire(), nk = await T.nouvelleCle(pq(this), courbeAgent(this)), sig = await SG().publiqueAgent(nk.p8);
    var emb = await C.emballerMotDePasse(C.paquet(nk.p8, ancre, nk.graine), mdp);
    nk.p8.fill(0); if (nk.graine) nk.graine.fill(0);
    var compte = { id: id, login: d.login, nom: d.nom, fonction: f.code, services: d.services, incident: { id: inc.id, service: d.incidentService || d.services[0] } };
    // Clés de la fonction, parmi celles que le cadre détient en entier : il ne peut pas remettre ce qu'il n'a pas
    var regle = aDroitPour(this), vu = { id: id, roles: [f.role], services: d.services, actif: true }, noms = [], manquantes = [];
    for (var nom in this.coffre.cles) {
      if (nom !== T.PLATEFORME && !regle(nom, vu)) continue;
      var tenue = !!this.trousseau[nom];
      for (var g = 1; tenue && g <= this.coffre.cles[nom].courante; g++) tenue = T.perdue(this.coffre.cles[nom], g) || !!(await this.trousseau[nom].octetsDe(g));
      if (tenue) noms.push(nom); else manquantes.push(libelleCle(this, nom));
    }
    var o = { format: CP().FORMAT, v: 1, id: id, donnees: this.coffre.creeLe, ident: await C.identifiantMasque(this.coffre.selIdentifiants, d.login), emb: emb, agent: { publique: nk.publique, signature: sig },
      enveloppes: await T.enveloppesPour(this.trousseau, this.coffre, id, { ecdh: nk.paire.publicKey, kem: nk.kem }, { cles: noms, maitresses: false }),
      compte: C.b64(await C.chiffrerJSON(this.cle, compte, 'compte-provisoire:' + id)), par: moi.id, le: new Date().toISOString() };
    if (nk.kem) o.agent.kem = nk.kem;
    o.signature = await C.signer(k.prive8, CP().texteSigne(o));
    await this.dossier.ecrireProvisoire(o);
    await lireProvisoires(this);
    await this.tracer('PROVISOIRE_CREE', { login: d.login, services: d.services, libelle: f.libelle + ', ' + d.services.join(', ') });
    return { id: id, login: d.login, motDePasse: mdp, manquantes: manquantes };
  };
  /** Comptes provisoires que la session peut suivre : tous pour l'administrateur, sinon ceux de ses services. */
  Session.prototype.comptesProvisoires = function () {
    var moi = this.utilisateur, admin = moi && moi.id === 'secours';
    return (this.comptes || []).filter(function (c) { return c.provisoire && (admin || c.services.some(function (sv) { return CP().auteurPermis(moi, [sv]); })); }).sort(function (a, b) { return a.provisoire.le < b.provisoire.le ? 1 : -1; });
  };
  /** Comptes qui attendent la décision de l'administrateur (vide pour un autre agent, ou sur une copie locale). */
  Session.prototype.provisoiresAValider = function () { return gardien(this) ? this.comptesProvisoires().filter(function (c) { return c.provisoire.etat !== 'refuse'; }) : []; };
  function provisoireDe(s, id) { var c = (s.comptes || []).filter(function (x) { return x.id === id && x.provisoire; })[0]; if (!c) throw new Error('Compte provisoire introuvable.'); return c; }
  async function surDossierPrincipal(s) { var em = await s.dossier.lireEtatMiroir(); if (em && em.role === 'secours') throw new Error('Décision à prendre dans le dossier habituel : ce poste travaille sur une copie.'); }
  function deciderProvisoire(s, id, etat, motif) {
    var l = Object.assign({}, (config(s).comptesProvisoiresDecisions || {}).liste);
    l[id] = { etat: etat, le: new Date().toISOString(), par: s.utilisateur.id, motif: String(motif || '').trim().slice(0, 200) };
    return s.enregistrer('CONFIG', { cle: 'comptesProvisoiresDecisions', valeur: { liste: l } });
  }
  /** Le cadre ferme un compte de ses services (erreur, départ) : il ne s'ouvre plus là où la fermeture est connue. */
  Session.prototype.fermerCompteProvisoire = async function (id, motif) {
    var c = provisoireDe(this, id);
    if (!CP().auteurPermis(this.utilisateur, c.services)) throw new Error('Un compte provisoire se ferme par le cadre de ses services.');
    if (!CP().ouvert(c.provisoire)) throw new Error('Ce compte est déjà fermé ou suspendu.');
    if (!String(motif || '').trim()) throw new Error('Indiquez le motif.');
    await deciderProvisoire(this, id, 'ferme', motif);
    await this.tracer('PROVISOIRE_FERME', { login: c.login, libelle: 'motif : ' + String(motif).trim().slice(0, 200) });
  };
  /**
   * L'administrateur valide : le compte entre au coffre avec le même identifiant interne (ses saisies restent les siennes)
   * et le même mot de passe, à changer à la connexion suivante. `o` : { login, finValidite }.
   */
  Session.prototype.validerCompteProvisoire = async function (id, o) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    await surDossierPrincipal(this);
    var s = this, c = provisoireDe(this, id), x = this.provisoires[id].fichier, login = String((o && o.login) || c.login).trim().toLowerCase(), fin = (o && o.finValidite) || '';
    if (c.provisoire.etat === 'refuse') throw new Error('Ce compte a déjà été refusé.');
    if (!MOTIF_LOGIN.test(login)) throw new Error('Identifiant : lettres minuscules, chiffres, point, tiret (2 à 40 caractères).');
    var compte = { id: id, login: login, nom: c.provisoire.nom, roles: c.roles, services: c.services, actif: true, mdpProvisoire: true, formation: false, finValidite: fin };
    var cle = await C.importerPublique(x.agent.publique);
    await this.modifierCoffre(async function (coffre, comptes) {
      if (comptes.some(function (y) { return y.login === login; })) throw new Error('L’identifiant « ' + login + ' » existe déjà : donnez-en un autre.');
      comptes.push(compte); coffre.emballages.push(Object.assign({}, x.emb, { id: nouvelId(), userId: id, login: login }));
      coffre.agents[id] = { publique: x.agent.publique, sig: [{ p: x.agent.signature }] };
      if (x.agent.kem) coffre.agents[id].kem = x.agent.kem;
      retenirSignature(s, id, x.agent.signature);
      coffre.enveloppes = coffre.enveloppes.concat(await T.enveloppesPour(s.trousseau, coffre, id, { ecdh: cle, kem: x.agent.kem || null }, T.droitsDe(coffre, compte, aDroitPour(s))));
    });
    await clesMessagerieAJour(this);
    await this.tracer('CREATION', { login: login, roles: c.roles, services: c.services, finValidite: fin || undefined, libelle: 'compte provisoire validé, créé pendant un incident par ' + this.nomAuteur(c.provisoire.par) });
    this.recalculer();
  };
  /** L'administrateur refuse : le compte ne s'ouvre plus, et les clés qu'il avait reçues sont remplacées pour la suite. */
  Session.prototype.refuserCompteProvisoire = async function (id, motif) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    await surDossierPrincipal(this);
    var s = this, c = provisoireDe(this, id), x = this.provisoires[id].fichier;
    if (!String(motif || '').trim()) throw new Error('Indiquez le motif : il est montré au cadre.');
    await this.modifierCoffre(async function (coffre, comptes) {
      // Ses enveloppes, présentées un instant comme celles d'un compte retiré : chaque clé reçue change de génération
      coffre.enveloppes = coffre.enveloppes.concat(x.enveloppes.filter(function (e) { return coffre.cles[e.cle]; }));
      await T.appliquerDroits(travail(s), coffre, comptesPourClesAvec(comptes, config(s)), aDroitPour(s), { approuve: approbation(s) });
    });
    await deciderProvisoire(this, id, 'refuse', motif);
    await this.tracer('PROVISOIRE_REFUSE', { login: c.login, libelle: 'motif : ' + String(motif).trim().slice(0, 200) });
  };
  function nouvelId() { return 'k' + id8(); }
  /** Première génération produite par la clé maîtresse en vigueur, pour chaque clé de droit (copie sous scellé). */
  function basesDe(coffre) {
    if (!coffre || coffre.version !== 2) return null;
    var r = {};
    Object.keys(coffre.cles).sort().forEach(function (n) { r[n] = T.baseDe(coffre.cles[n]); });
    return r;
  }
  /** Résumé du trousseau pour l'affichage : générations, clés de chaque compte (administrateur). */
  function resumeTrousseau(s) {
    if (!v2(s)) return null;
    var cf = s.coffre, parCompte = {};
    (cf.enveloppes || []).forEach(function (e) {
      if (e.g === 'm' || e.pour === T.SECOURS) return;
      (parCompte[e.pour] = parCompte[e.pour] || {})[e.cle] = true;
    });
    var m = {};
    (cf.enveloppes || []).forEach(function (e) { if (e.g === 'm' && e.pour !== T.SECOURS) m[e.pour] = true; });
    var res = { cles: {}, comptes: {} };
    Object.keys(cf.cles).forEach(function (n) { res.cles[n] = cf.cles[n].courante; });
    Object.keys(parCompte).forEach(function (id) { res.comptes[id] = { cles: Object.keys(parCompte[id]).sort(), maitresses: !!m[id] }; });
    return res;
  }

  /**
   * Règle de remise de la clé d'un module (0.4.4) : un rôle dans le module et au moins un service où il est activé
   * (l'encadrement et les rôles « tous services » suivent l'activation du module ; l'administrateur a toujours la clé).
   */
  function aDroitPour(s) {
    var cfg = config(s);
    function regle(m) {
      var d = m.droits, codes = d.rolesConfig(cfg).map(function (r) { return r.code; });
      return function (compte) {
        var roles = compte.roles || [];
        if (!roles.some(function (r) { return codes.indexOf(r) >= 0; })) return false;
        // Données cliniques (phase 5) : clé du module aussi remise aux rôles qui peuvent recourir au bris de glace
        var ACb = m.clesBrisDeGlace ? socle('accesClinique', './acces-clinique.js') : null, parBris = !!ACb && roles.some(function (r) { return ACb.rolesBris(cfg).indexOf(r) >= 0; });
        if (d.membre && !d.membre(roles, cfg) && !parBris) return false;   // module où un rôle n'entre que par ses accès (Agenda)
        // Module arrêté (0.43.0, décision du porteur du 12 novembre 2026) : les agents gardent sa clé (pas de nouvelle
        // génération à chaque arrêt) ; la règle suit le choix des services, comme si le module était en marche
        var arrete = d.arrete && d.arrete(cfg), actif = arrete ? d.serviceChoisi : d.serviceActif;
        var reglePar = arrete ? (((cfg.modulesServices || {})[m.id] || {}).tous === false) : !!(d.activation && d.activation(cfg));
        if (!reglePar || d.consulteInactifs(roles)) return true;
        var svs = d.voitTousServices(roles, cfg) ? (cfg.services || []).map(function (x) { return x.code; }) : (compte.services || []);
        return svs.some(function (c) { return actif(cfg, c); });
      };
    }
    var regles = {};
    (SIC.modules ? SIC.modules.liste() : [Object.assign({ id: 'isocont' }, moduleActif())]).forEach(function (m) { if (!m.reference && m.droits) regles[m.id || 'isocont'] = regle(m); });
    return function (nom, compte) {
      if (nom === T.PLATEFORME || (compte.roles || []).indexOf('ADMIN') >= 0) return true;
      if (regles[nom]) return regles[nom](compte);
      // Clé propre d'une donnée (0.18.0) : remise aux seuls rôles qui la voient ou la saisissent (administrateur toujours)
      if (/^d-/.test(nom)) {
        var lc = CH() ? CH().lireCle(nom) : { id: nom.slice(2) }, dc = CH() && CH().definition(cfg, lc.id);
        // Donnée clinique (phase 5) : clé aussi remise aux rôles qui peuvent recourir au bris de glace (accès garanti par
        // l'application et la traçabilité, choix du porteur du 15 novembre 2026)
        var ACk = socle('accesClinique', './acces-clinique.js'), brisR = dc && dc.clinique && ACk ? ACk.rolesBris(cfg) : [];
        if (!(dc && dc.protection === 'cle' && dc.actif && (CH().aDroitCle(dc, compte.roles) || (compte.roles || []).some(function (r) { return brisR.indexOf(r) >= 0; })))) return false;
        // Donnée réservée au pôle (0.32.0) : agents affectés à un service du périmètre seulement (pas les rôles « tous services »)
        if (dc.perimetre === 'pole') { var svp = CH().servicesDuPerimetre(cfg, lc.perimetre); return !!lc.perimetre && (compte.services || []).some(function (x) { return svp.indexOf(x) >= 0; }); }
        return true;
      }
      // Clés propres déclarées par un module (`cles` du contrat, 0.113.0 : Équipe, Mes tâches, Documents, Messagerie…) :
      // remises selon la règle du module ; sans règle, aux seuls agents qui ont droit au module
      var mc = moduleDeCle(nom);
      if (mc) return typeof mc.cles.remise === 'function' ? !!mc.cles.remise(nom, compte, cfg, !!(regles[mc.id] && regles[mc.id](compte))) : !!(regles[mc.id] && regles[mc.id](compte));
      // Traçabilité des consultations (0.101.0) : clés de lecture des traces, remises aux rôles lecteurs réglés
      if (CX() && CX().estCle(nom)) { var Mh = socle('model', './model.js'); return CX().aDroitCle(nom, compte, cfg, !!(Mh && Mh.voitTousServices(compte.roles, cfg))); }
      if (CS() && CS().estCle(nom)) { var Mx = socle('model', './model.js'); return CS().aDroitCle(nom, compte, cfg, !!(Mx && Mx.voitTousServices(compte.roles, cfg))); }
      // Module de référence (Patients) : sa clé suit les droits aux modules qui en dépendent
      var m = SIC.modules && SIC.modules.obtenir(nom);
      if (m && m.reference) return SIC.modules.dependants(nom).some(function (x) { return regles[x.id] && regles[x.id](compte); });
      return true;
    };
  }
  /** Comptes vus par la remise des clés : un compte temporaire expiré est traité comme désactivé (retrait de droit). */
  function comptesPourClesAvec(comptes, cfg) {
    var now = Date.now(), DL = socle('delegations', './delegations.js');
    return comptes.map(function (c) {
      if (c.actif && SIC.comptes && SIC.comptes.validite(c, now).expire) return Object.assign({}, c, { actif: false });
      // Prêts de droits en cours (0.31.0) : les clés des rôles prêtés vont au délégataire, retirées à la fin du prêt
      var x = DL && cfg ? DL.appliquer(c, cfg, now) : c, RS = socle('rolesServices', './roles-services.js');
      // Rôles selon le service (phase 5) : clés remises selon l'ensemble des rôles du compte, tous services confondus
      var y = RS && cfg && RS.aDesRoles(cfg, x) ? Object.assign({}, x, { roles: RS.rolesTous(x, cfg) }) : x;
      // Le rôle d'administrateur ne vient jamais d'un réglage : seulement du compte, attesté dans le coffre
      if ((y.roles || []).indexOf('ADMIN') >= 0 && (c.roles || []).indexOf('ADMIN') < 0) y = Object.assign({}, y, { roles: y.roles.filter(function (r) { return r !== 'ADMIN'; }) });
      return y;
    });
  }

  // --- Remises de clés à confirmer (correctif du 15 novembre 2026, constat S1 de l'audit) ---
  // Le journal du socle est chiffré par la clé de plateforme, que tout agent détient : un réglage qui ouvre un droit
  // (prêt de droits, rôle selon le service, rôles d'un module, activation…) peut y avoir été écrit par un agent qui n'en
  // avait pas le pouvoir. Une clé qu'un compte ne détient pas encore ne lui est donc remise d'office que si elle découle
  // d'un acte de l'administrateur dans sa session (compte modifié, réglage enregistré) ; sinon elle attend sa
  // confirmation (Administration : « Clés à remettre »). Les administrateurs et la clé de plateforme ne sont pas concernés.
  /** Session qui remet les clés : administrateur, données réelles, réglages lus. */
  function gardien(s) { return v2(s) && !s.formation && attestateur(s) && !!s.etat && !!s.coffre; }
  /** Clés dues et non détenues : { 'compte|clé': true } (hors administrateurs et clé de plateforme). */
  function nonTenues(s) {
    var res = {}, cf = s.coffre, tient = {};
    if (!cf || !cf.cles || !s.etat) return res;
    var aDroit = aDroitPour(s);
    (cf.enveloppes || []).forEach(function (e) { if (e.g !== 'm') tient[e.pour + '|' + e.cle] = true; });
    comptesPourClesAvec(s.comptes || [], config(s)).forEach(function (x) {
      if (!x.actif || (x.roles || []).indexOf('ADMIN') >= 0) return;
      Object.keys(cf.cles).forEach(function (nom) { if (nom !== T.PLATEFORME && !tient[x.id + '|' + nom] && aDroit(nom, x)) res[x.id + '|' + nom] = true; });
    });
    return res;
  }
  /**
   * Acte de l'administrateur : les remises qu'il fait naître sont approuvées (celles qui attendaient déjà restent en
   * attente). Sans effet pour une autre session ou à l'intérieur d'un acte en cours.
   */
  async function acte(s, fn) {
    if (s.acte || !gardien(s)) return fn();
    var a = s.acte = { avant: nonTenues(s) };
    try { return await fn(); }
    finally {
      try {
        // Remises nées de l'acte et pas encore faites (compte sans clé personnelle…) : approuvées pour la session
        var apres = gardien(s) ? nonTenues(s) : {};
        s.remisesApprouvees = s.remisesApprouvees || {};
        Object.keys(apres).forEach(function (k) { if (!a.avant[k]) s.remisesApprouvees[k] = true; });
      } catch (e) { /* sans conséquence : ces remises attendront la confirmation */ }
      if (s.acte === a) s.acte = null;
    }
  }
  /** Règle d'approbation d'une remise nouvelle : confirmée (`remises` : liste de { id, cle } ou 'toutes'), ou née d'un acte. */
  function approbation(s, remises) {
    var plus = {}, toutes = remises === 'toutes';
    if (Array.isArray(remises)) remises.forEach(function (r) { plus[r.id + '|' + r.cle] = true; });
    return function (id, nom) {
      var k = id + '|' + nom;
      return toutes || !!plus[k] || !!(s.remisesApprouvees && s.remisesApprouvees[k]) || !!(s.acte && !s.acte.avant[k]);
    };
  }
  /** Libellé d'une clé pour l'administrateur (module, donnée sous clé propre, clés de l'équipe, des documents, de la messagerie). */
  function libelleCle(s, nom) {
    var m = SIC.modules && SIC.modules.obtenir(nom);
    if (m) return m.libelle;
    if (/^d-/.test(nom) && CH()) { var lk = CH().lireCle(nom), d = lk ? CH().definition(config(s), lk.id) : null; if (d) return 'donnée « ' + d.libelle + ' »' + (lk.perimetre ? ' (' + lk.perimetre.replace(/^sv-/, '') + ')' : ''); }
    if (/^e-p\./.test(nom)) return 'Équipe : coordonnées des agents (' + nom.slice(4) + ')';
    if (/^e-m\./.test(nom)) return 'Équipe : coordonnées des médecins (' + nom.slice(4) + ')';
    if (/^t-a\./.test(nom)) return 'Mes tâches (liste de l’agent)';
    if (/^k-/.test(nom)) return 'Documents : partage (' + nom.slice(2) + ')';
    if (/^m-/.test(nom)) return 'Messagerie : destinataires (' + nom.slice(2) + ')';
    if (CX() && CX().estCle(nom)) return 'Historique des connexions (' + (nom === CX().CLE_ETAB ? 'établissement' : nom.slice(4)) + ')';
    if (CS() && CS().estCle(nom)) return 'Registre des consultations des dossiers (' + (nom === CS().CLE_ETAB ? 'établissement' : nom.slice(4)) + ')';
    return nom;
  }
  /** Trousseau de travail d'une modification du coffre : installé seulement si l'écriture réussit (modifierCoffre). */
  function travail(s) {
    if (!s.trousseauEnAttente) s.trousseauEnAttente = T.copier(s.trousseau);
    return s.trousseauEnAttente;
  }
  function installerJeux(s, t) {
    var ancien = s.trousseau;
    s.trousseau = t; s.cle = t[T.PLATEFORME];
    (s.journauxActifs || []).forEach(function (j) { if (j.nom === SOCLE) j.cle = t[T.PLATEFORME]; else if (t[j.nom]) j.cle = t[j.nom]; });
    if (ancien && ancien !== t) T.effacer(ancien);
  }
  /**
   * Confronte le trousseau en mémoire au coffre relu (générations, clés maîtresses, clé personnelle) et le rouvre au
   * besoin. Retourne false si la session doit être verrouillée (accès retiré, clé personnelle renouvelée ailleurs).
   * Appelée avant toute modification du coffre, à chaque relecture du coffre (mode formation compris) et au retour
   * du mode formation : un poste n'écrit jamais longtemps avec une génération périmée.
   */
  async function confronterTrousseau(s, coffre) {
    if (!coffre || !s.coffre || !s.trousseau || !s.privee8) return true;
    if (coffre.version !== 2) return true;
    var pour = s.utilisateur && s.utilisateur.id === 'secours' ? T.SECOURS : s.utilisateur && s.utilisateur.id;
    var vue = vueCoffre(s, coffre), vueAvant = vueCoffre(s, s.coffre), a = vue.agents && vue.agents[pour], b = vueAvant.agents && vueAvant.agents[pour];
    if (!a || (b && a.publique !== b.publique)) {
      s.verrouiller();
      s.notifier({ source: 'verrou', message: !a ? 'Votre accès a été retiré : reconnectez-vous ou adressez-vous à l’administrateur.' : 'Vos clés ont été renouvelées : reconnectez-vous.' });
      return false;
    }
    var controle = await controler(s, coffre);
    if (bloquantes(controle).length && !attestateur(s)) {
      s.verrouiller();
      s.notifier({ source: 'verrou', message: bloquantes(controle)[0].texte + ' Prévenez l’administrateur.' });
      return false;
    }
    s.controle = controle;
    if (attestateur(s) && s.attest && controle.etat) {
      try { var cps = (await C.dechiffrerJSON(s.cle, C.deb64(coffre.comptes), 'comptes')).comptes; s.controle = { etat: controle.etat, anomalies: controle.anomalies.concat(await A.verifierAdmin(s.attest, coffre, controle.etat, cps)) }; }
      catch (e) { /* comptes relus ensuite par la synchronisation */ }
    }
    if (!controle.etat && s.coffre.attestation && coffre.attestation) return true;   // administrateur : attestation invalide, trousseau inchangé (réparation)
    if (controle.etat) retenirN(s, coffre, controle.etat.n);
    var identique = (coffre.attestation || {}).signature === (s.coffre.attestation || {}).signature && JSON.stringify(coffre.cles) === JSON.stringify(s.coffre.cles) && JSON.stringify((coffre.enveloppes || []).filter(function (e) { return e.pour === pour; }).map(function (e) { return e.cle + e.g; })) === JSON.stringify((s.coffre.enveloppes || []).filter(function (e) { return e.pour === pour; }).map(function (e) { return e.cle + e.g; }));
    if (identique) return true;
    var kemC = paireKEMSession(s), t;
    try { t = await T.ouvrir(vue, pour, await C.importerPrivee(s.privee8), controle.etat, kemC); } finally { if (kemC) kemC.prive.fill(0); }
    if (!(await t[T.PLATEFORME].cle(t[T.PLATEFORME].courante))) {
      T.effacer(t); s.verrouiller();
      s.notifier({ source: 'verrou', message: 'Votre accès a été retiré ou vos clés ne sont plus à jour : reconnectez-vous ou adressez-vous à l’administrateur.' });
      return false;
    }
    // Jamais de recul de la génération d'écriture (coffre restauré ou modifié) : on garde la plus haute détenue
    // (sans attestation seulement : avec, la génération d'écriture est celle de l'état signé)
    if (!controle.etat) for (var n in s.trousseau) {
      if (t[n] && s.trousseau[n].courante > t[n].courante && (await s.trousseau[n].cle(s.trousseau[n].courante))) {
        var g = s.trousseau[n].courante, o = await s.trousseau[n].octetsDe(g);
        if (o) { t[n].octets[g] = o.slice(); t[n].courante = g; }
      }
    }
    var avaient = signatureCles(s);
    installerJeux(s, t);
    await ouvrirAttestation(s, coffre);
    if (avaient !== signatureCles(s)) oublierJournaux(s);   // clé d'un module reçue ou retirée : journaux relus
    return true;
  }

  /** Vrai si la session détient la clé du module (coffre version 1 : toujours). */
  function accesModule(s) {
    if (!v2(s) || s.formation) return true;
    var j = s.trousseau && s.trousseau[idModule()];
    return !!j && (!!j.maitresse || Object.keys(j.octets).length > 0);
  }

  function oublierJournaux(s) {
    s.epoque = (s.epoque || 0) + 1;
    s.journauxActifs = null; s.evts = []; s.rejetes = []; s.etat = null; s.integrite = null; s.exclus = null; s.aPart = null; s.retirees = null;
  }

  /**
   * Modules de l'établissement chargés après la connexion (0.115.0) : journaux relus avec les nouveaux modules ;
   * l'administrateur crée leurs clés à la synchronisation qui suit.
   */
  Session.prototype.modulesAjoutes = async function () { oublierJournaux(this); await this.synchroniser(); try { await apresSynchro(this); } catch (e) { /* clés créées à la prochaine synchronisation */ } this.notifier(); };

  Session.prototype.sur = function (fn) { this.auditeurs.push(fn); };
  /** Prévient l'interface. `info` : { source: 'synchro', nouveaux: n } pour une synchronisation, sinon saisie locale. */
  Session.prototype.notifier = function (info) { var s = this; this.auditeurs.forEach(function (f) { f(s, info || { source: 'local' }); }); };

  // --------------------------------------------------------- Coffre
  Session.prototype.chargerCoffre = async function () {
    this.coffre = await this.dossier.lireCoffre();
    return this.coffre;
  };

  async function chiffrerComptes(cle, comptes) {
    return C.b64(await C.chiffrerJSON(cle, { comptes: comptes }, 'comptes'));
  }

  /**
   * Initialise un dossier vide, directement en coffre version 2 (trousseau) : clés de droit, clé de secours
   * (code de secours), clé personnelle du compte administrateur.
   */
  Session.prototype.initialiser = async function (admin) {
    if (await this.dossier.lireCoffre()) throw new Error('Ce dossier contient déjà des données.');
    var compte = { id: 'u' + id8(), login: admin.login.trim().toLowerCase(), nom: admin.nom.trim(), roles: ['CADRE', 'ADMIN'], actif: true };
    var code = C.nouveauCodeSecours(), cles = await A.creerCles(), ancre = await C.ancreDe(cles.publique);
    var r = await T.creerCoffre({ compte: compte, motDePasse: admin.motDePasse, codeSecours: code, modules: modulesDeclares(), id: nouvelId, ancre: ancre });
    installerTrousseau(this, r.trousseau, r.privee8);
    this.comptes = [compte]; this.utilisateur = compte; this.attest = cles; this.ancre = ancre;
    r.coffre.comptes = await chiffrerComptes(this.cle, this.comptes);
    // Coffre créé à partir de 0.72.0 : toute saisie est signée dès le départ (aucune saisie ancienne à reprendre)
    var sigAdmin = SG() ? await SG().publiqueAgent(r.privee8) : null;
    if (sigAdmin) r.coffre.agents[compte.id].sig = [{ p: sigAdmin }];
    var etat = await A.signer(cles, r.trousseau, r.coffre, this.comptes, sigAdmin ? { n: 1, par: compte.id, signatures: { [compte.id]: [sigAdmin] }, admins: [compte.id, T.SECOURS], saisiesSignees: new Date().toISOString() } : { n: 1, par: compte.id });
    this.coffre = await this.dossier.ecrireCoffre(r.coffre, undefined);
    this.controle = { etat: etat, anomalies: [] }; retenirN(this, this.coffre, 1);
    await this.synchroniser();
    return code;
  };

  async function lireComptes(session) {
    var o;
    try { o = await C.dechiffrerJSON(session.cle, C.deb64(session.coffre.comptes), 'comptes'); }
    catch (e) {
      if (v2(session)) throw new Error('Votre trousseau ne permet pas d’ouvrir la liste des comptes : votre accès a été retiré ou vos clés ne sont pas à jour. Demandez à l’administrateur de réémettre vos clés.');
      throw e;
    }
    session.comptes = o.comptes;
  }
  async function lireComptesAvec(session, coffre) {
    var o = await C.dechiffrerJSON(session.cle, C.deb64(coffre.comptes), 'comptes');
    session.comptes = o.comptes;
  }

  /** Emballages par mot de passe d'un identifiant : forme masquée (0.104.0) ou ancienne forme en clair. */
  async function emballagesMdp(coffre, login) {
    var ident = coffre.selIdentifiants ? await C.identifiantMasque(coffre.selIdentifiants, login) : null;
    return coffre.emballages.filter(function (e) { return e.methode === 'mdp' && ((ident && e.ident === ident) || (typeof e.login === 'string' && e.login === login)); });
  }

  /**
   * Essais de mot de passe limités sur le poste (constat S9, 0.104.0) : 5 essais libres, puis attente de 30 secondes
   * doublée à chaque nouvel échec, 15 minutes au plus ; remise à zéro après une connexion réussie. Frein contre les essais
   * à la main sur un poste ; la protection contre une copie du coffre reste la dérivation du mot de passe (PBKDF2).
   */
  // Compteur gardé dans le stockage du navigateur (par poste) ; sans stockage (outils sous Node), pas de limite.
  var ESSAIS_LIBRES = 5, ATTENTE_MIN = 30000, ATTENTE_MAX = 15 * 60000, CLE_ESSAIS = 'sic-essais-connexion';
  function stockageEssais() { try { return Session.essais.stockage || root.localStorage || null; } catch (e) { return null; } }
  function lireEssais() {
    try { var v = JSON.parse(stockageEssais().getItem(CLE_ESSAIS) || 'null'); if (v && typeof v.n === 'number') return v; } catch (e) { /* stockage indisponible */ }
    return { n: 0, le: 0 };
  }
  function ecrireEssais(v) { try { var st = stockageEssais(); if (v.n) st.setItem(CLE_ESSAIS, JSON.stringify(v)); else st.removeItem(CLE_ESSAIS); } catch (e) { /* sans stockage : pas de limite */ } }
  Session.essais = {
    /** Attente imposée après n échecs (ms). */
    attente: function (n) { return n < ESSAIS_LIBRES ? 0 : Math.min(ATTENTE_MAX, ATTENTE_MIN * Math.pow(2, n - ESSAIS_LIBRES)); },
    /** Millisecondes à attendre avant le prochain essai (0 : essai possible). */
    reste: function (maintenant) { var v = lireEssais(); return Math.max(0, v.le + Session.essais.attente(v.n) - (maintenant || Date.now())); },
    echec: function (maintenant) { var v = lireEssais(); ecrireEssais({ n: v.n + 1, le: maintenant || Date.now() }); },
    reussite: function () { ecrireEssais({ n: 0, le: 0 }); }
  };

  Session.prototype.connexionMotDePasse = async function (login, motDePasse) {
    debutChrono(this, 'mot de passe');
    login = login.trim().toLowerCase();
    var reste = Session.essais.reste();
    if (reste > 0) throw new Error('Trop d’essais incorrects sur ce poste : réessayez dans ' + (reste < 60000 ? Math.ceil(reste / 1000) + ' secondes' : Math.ceil(reste / 60000) + ' minutes') + '.');
    var embs = await emballagesMdp(this.coffre, login);
    var o = embs.length ? await ouvrirParMotDePasse(this, embs, motDePasse, v2(this)) : null;
    if (!o && await connexionProvisoire(this, login, motDePasse)) return;
    if (!o) { Session.essais.echec(); throw new Error('Identifiant ou mot de passe incorrect.'); }
    Session.essais.reussite();
    var secret = o.secret, trouve = o.emb;
    if (v2(this)) await ouvrirAvecPrivee(this, trouve.userId, secret); else trousseauV1(this, secret);
    this.connexionDouble = !!trouve.cle2;
    await lireComptes(this);
    var u = this.comptes.filter(function (c) { return c.id === trouve.userId; })[0];
    if (!u || !u.actif) { this.verrouiller(); throw new Error('Ce compte est désactivé.'); }
    var val = SIC.comptes.validite(u, Date.now());
    if (val.expire) { this.verrouiller(); throw new Error('Ce compte temporaire a expiré (dernier jour d’accès : ' + u.finValidite.split('-').reverse().join('/') + '). Demandez sa prolongation à l’administrateur.'); }
    this.utilisateur = u;
    if (this.chronoEnCours) chronoAjouter(this, 'deverrouillage', horloge() - this.chronoEnCours.debut);
    await apresOuverture(this, trouve, motDePasse);
    await this.synchroniser();
    await apresSynchro(this);
    chronoPret(this);
  };

  Session.prototype.connexionCleSecurite = async function () {
    debutChrono(this, 'clé de sécurité');
    var embs = this.coffre.emballages.filter(function (e) { return e.methode === 'cle'; });
    var r = await C.deballerCleSecurite(embs, v2(this), politique(this).codeCle);
    this.connexionDouble = false;
    if (v2(this)) await ouvrirAvecPrivee(this, r.emballage.userId || T.SECOURS, r.cle); else trousseauV1(this, r.cle);
    await lireComptes(this);
    var u = this.comptes.filter(function (c) { return c.id === r.emballage.userId; })[0];
    if (u && SIC.comptes.validite(u, Date.now()).expire) { this.verrouiller(); throw new Error('Ce compte temporaire a expiré : demandez sa prolongation à l’administrateur.'); }
    if (r.emballage.userId && (!u || !u.actif)) { this.verrouiller(); throw new Error('Ce compte est désactivé.'); }
    this.utilisateur = u && u.actif ? u : { id: 'secours', login: 'secours', nom: 'Déblocage par clé de sécurité', roles: ['ADMIN'], actif: true };
    if (this.chronoEnCours) chronoAjouter(this, 'deverrouillage', horloge() - this.chronoEnCours.debut);
    await apresOuverture(this, null, null);
    await this.synchroniser();
    await apresSynchro(this);
    chronoPret(this);
  };

  Session.prototype.connexionCodeSecours = async function (code) {
    debutChrono(this, 'code de secours');
    var emb = this.coffre.emballages.filter(function (e) { return e.methode === 'secours'; })[0];
    if (!emb) throw new Error('Aucun code de secours enregistré.');
    var secret;
    try { secret = await C.deballerCodeSecours(emb, code, v2(this)); } catch (e) { throw new Error('Code de secours incorrect.'); }
    if (v2(this)) await ouvrirAvecPrivee(this, T.SECOURS, secret); else trousseauV1(this, secret);
    await lireComptes(this);
    this.utilisateur = { id: 'secours', login: 'secours', nom: 'Déblocage par code de secours', roles: ['ADMIN'], actif: true };
    if (this.chronoEnCours) chronoAjouter(this, 'deverrouillage', horloge() - this.chronoEnCours.debut);
    await apresOuverture(this, emb, code);
    await this.synchroniser();
    await apresSynchro(this);
    chronoPret(this);
  };

  /**
   * Vérifie, sans ouvrir de session de travail, qu'un identifiant et un mot de passe (ou le code de secours,
   * `login` vide) sont ceux d'un administrateur de ce dossier. Retourne le nom de l'administrateur.
   */
  Session.verifierAdministrateur = async function (dossier, login, secret) {
    var s = new Session(dossier);
    await s.chargerCoffre();
    if (!s.coffre) throw new Error('Coffre du dossier illisible : vérification impossible.');
    try {
      if (login) {
        login = login.trim().toLowerCase();
        var embs = await emballagesMdp(s.coffre, login);
        var o = await ouvrirParMotDePasse(s, embs, secret, v2(s)), ouvert = o && o.secret, trouve = o && o.emb;
        if (!ouvert) throw new Error('Identifiant ou mot de passe incorrect.');
        if (v2(s)) await ouvrirAvecPrivee(s, trouve.userId, ouvert); else trousseauV1(s, ouvert);
        await lireComptes(s);
        var u = s.comptes.filter(function (c) { return c.id === trouve.userId; })[0];
        if (!u || !u.actif || (u.roles || []).indexOf('ADMIN') < 0) throw new Error('Ce compte n’est pas un compte administrateur actif.');
        return u.nom;
      }
      var emb = s.coffre.emballages.filter(function (e) { return e.methode === 'secours'; })[0];
      if (!emb) throw new Error('Aucun code de secours enregistré.');
      try { await C.deballerCodeSecours(emb, secret, v2(s)); } catch (e) { throw new Error('Code de secours incorrect.'); }
      return 'code de secours';
    } finally { s.verrouiller(); }
  };

  Session.prototype.verrouiller = function () {
    // Trousseau effacé de la mémoire (octets des clés et partie privée remis à zéro)
    T.effacer(this.trousseau); if (this.privee8) this.privee8.fill(0); poserGraine(this, null); this.clesPerso = null; oublierSignature(this); this.nouvellesSignatures = null;
    this.clesMessages = null;   // clés des messages chiffrés ouverts (messagerie, 0.24.0)
    this.trousseau = null; this.privee8 = null; this.cleV1 = null; this.moduleChoisi = undefined;
    A.effacerCles(this.attest); this.attest = null; this.ancre = null; this.controle = null;
    this.cle = null; this.utilisateur = null; this.comptes = []; this.connexionDouble = false;
    this.donnees = null; this.cleDonnees = null; this.formation = false; oublierJournaux(this); this.preferences = null;
    this.connexionTracee = null;
    this.apercu = null; this.provisoires = null; this.fichierProvisoire = null; this.provisoiresEcartes = null;
  };

  /**
   * Relit le coffre, applique `modif`, réécrit (contrôle de révision). Administrateur (version 2) : l'attestation est
   * vérifiée avant la modification (aucune remise de clé sur un coffre modifié hors de l'outil), puis le nouvel état est
   * signé. `options.reparation` : codes d'anomalies que l'opération répare (elle est alors permise malgré elles).
   */
  Session.prototype.modifierCoffre = async function (modif, options) {
    if (this.utilisateur && this.utilisateur.provisoire) throw new Error('Impossible avec un compte provisoire : il faut d’abord que l’administrateur le valide.');
    var coffre = await this.dossier.lireCoffre();
    if (!(await confronterTrousseau(this, coffre))) throw new Error('Session verrouillée : vos clés ont changé.');
    var avant = this.coffre, s = this, permis = (options && options.reparation) || [];
    this.coffre = coffre;
    this.trousseauEnAttente = null; this.priveeEnAttente = null; this.graineEnAttente = null; this.attestEnAttente = null; this.ancreEnAttente = null;
    var signe = null;
    try {
      await lireComptes(this);
      var att = attestateur(this);   // mode formation compris : le coffre et le trousseau sont ceux des données réelles
      if (att) {
        var ctl = await anomaliesAdmin(this, coffre, this.comptes, false);
        var genantes = bloquantes(ctl).filter(function (x) { return permis.indexOf(x.code) < 0; });
        if (genantes.length) throw new Error('Coffre modifié hors de l’outil : ' + genantes.map(function (x) { return x.texte; }).join(' ') + ' Aucune modification possible avant réparation (Administration → Comptes et sécurité).');
        this.controle = ctl;
      } else if (v2(this) && bloquantes(this.controle).length) throw new Error(bloquantes(this.controle)[0].texte);
      await modif(coffre, this.comptes);
      var jeuComptes = this.trousseauEnAttente ? this.trousseauEnAttente[T.PLATEFORME] : this.cle;
      coffre.comptes = await chiffrerComptes(jeuComptes, this.comptes);
      if (att) signe = await signerCoffre(this, coffre, this.trousseauEnAttente || this.trousseau, options && options.nMin);
      this.coffre = await this.dossier.ecrireCoffre(coffre, coffre.rev);
    } catch (e) {
      // Rien n'est installé : ni nouvelle génération, ni nouvelle clé maîtresse (aucune saisie chiffrée avec une clé perdue)
      if (this.trousseauEnAttente) T.effacer(this.trousseauEnAttente);
      if (this.priveeEnAttente) this.priveeEnAttente.fill(0);
      if (this.graineEnAttente) this.graineEnAttente.fill(0);
      A.effacerCles(this.attestEnAttente);
      this.trousseauEnAttente = null; this.priveeEnAttente = null; this.graineEnAttente = null; this.attestEnAttente = null; this.ancreEnAttente = null; this.coffre = avant;
      joindreProvisoires(this);
      throw e;
    }
    if (this.trousseauEnAttente) { installerJeux(this, this.trousseauEnAttente); this.trousseauEnAttente = null; }
    if (this.priveeEnAttente) { if (this.privee8) this.privee8.fill(0); this.privee8 = this.priveeEnAttente; this.priveeEnAttente = null; poserGraine(this, this.graineEnAttente); this.graineEnAttente = null; }
    if (this.attestEnAttente) { if (this.attest !== this.attestEnAttente) A.effacerCles(this.attest); this.attest = this.attestEnAttente; this.attestEnAttente = null; }
    if (this.ancreEnAttente) { this.ancre = this.ancreEnAttente; this.ancreEnAttente = null; }
    if (signe) { this.controle = { etat: signe, anomalies: [] }; retenirN(this, this.coffre, signe.n); }
    joindreProvisoires(this);
    var moi = this.utilisateur && this.comptes.filter(function (x) { return x.id === this.utilisateur.id; }, this)[0];
    if (moi) this.utilisateur = moi;
    this.notifier();
  };

  /** Trace dans le journal une opération sur les comptes ou les clés (sans aucun secret). */
  Session.prototype.tracer = function (action, detail) {
    return this.enregistrer('COMPTE', Object.assign({ action: action }, detail || {}), undefined, { sansControle: true, journalReel: true });
  };

  var MOTIF_LOGIN = /^[a-z0-9._-]{2,40}$/;

  /** Crée un compte. Le mot de passe est provisoire : il devra être changé à la première connexion. */
  Session.prototype.creerCompte = async function (c) {
    await this.creerComptes([c]);
  };

  /**
   * Crée plusieurs comptes en une seule écriture du coffre.
   * `liste` : [{ nom, login, roles, services, motDePasse, aleatoire? }] ; `progres(n, total)` facultatif.
   */
  Session.prototype.creerComptes = async function (liste, progres) {
    var s = this;
    liste.forEach(function (c) {
      c.roles = SIC.model && SIC.model.rolesComplets ? SIC.model.rolesComplets(c.roles) : c.roles;   // cadre supérieur : aussi cadre
      c.login = c.login.trim().toLowerCase();
      if (!MOTIF_LOGIN.test(c.login)) throw new Error('Identifiant « ' + c.login + ' » : lettres minuscules, chiffres, point, tiret (2 à 40 caractères).');
      if (!c.nom || !c.nom.trim()) throw new Error('Nom manquant pour « ' + c.login + ' ».');
    });
    // Emballages préparés avant d'ouvrir le coffre : la fenêtre d'écriture reste courte.
    // Version 2 : une clé personnelle par compte, partie privée emballée par le mot de passe provisoire, enveloppes
    // des clés de droit selon ses droits. Version 1 : emballage de la clé de données (format d'origine).
    var prepares = [];
    for (var i = 0; i < liste.length; i++) {
      var c = liste[i], id = 'u' + id8(), it = c.aleatoire ? C.ITERATIONS_PROVISOIRE : undefined;
      var compte = { id: id, login: c.login, nom: c.nom.trim(), roles: c.roles, services: c.services || [], actif: true, mdpProvisoire: true, formation: c.formation !== false, finValidite: c.finValidite || '' };
      var agent = null, emb, ancre = v2(s) ? await ancreSession(s) : null;
      if (v2(s)) {
        // Paire et emballage préparés ici (calcul lent) ; enveloppes calculées sur le coffre relu, dans l'écriture
        var nk = await T.nouvelleCle(pq(s) && !!ancre, courbeAgent(s)), p8 = nk.p8;
        var sigC = SG() ? await SG().publiqueAgent(p8) : null;
        emb = await C.emballerMotDePasse(C.paquet(p8, ancre, nk.graine), c.motDePasse, it); p8.fill(0); if (nk.graine) nk.graine.fill(0);
        agent = { publique: nk.publique, kem: nk.kem, cle: nk.paire.publicKey, sig: sigC };
      }
      else emb = await C.emballerMotDePasse(s.cleV1, c.motDePasse, it);
      emb.id = nouvelId(); emb.userId = id; emb.login = c.login;
      prepares.push({ compte: compte, emb: emb, agent: agent });
      if (progres) progres(i + 1, liste.length);
    }
    await this.modifierCoffre(async function (coffre, comptes) {
      prepares.forEach(function (p) {
        if (comptes.some(function (x) { return x.login === p.compte.login; })) throw new Error('L’identifiant « ' + p.compte.login + ' » existe déjà.');
      });
      prepares.forEach(function (p) {
        comptes.push(p.compte); coffre.emballages.push(p.emb);
        if (p.agent) coffre.agents[p.compte.id] = p.agent.kem ? { publique: p.agent.publique, kem: p.agent.kem } : { publique: p.agent.publique };
        if (p.agent && p.agent.sig) { coffre.agents[p.compte.id].sig = [{ p: p.agent.sig }]; retenirSignature(s, p.compte.id, p.agent.sig); }
      });
      for (var k = 0; k < prepares.length; k++) {
        var p = prepares[k];
        if (p.agent) coffre.enveloppes = coffre.enveloppes.concat(await T.enveloppesPour(s.trousseau, coffre, p.compte.id, { ecdh: p.agent.cle, kem: p.agent.kem }, T.droitsDe(coffre, p.compte, aDroitPour(s))));
      }
    });
    await clesMessagerieAJour(this);
    try { if (v2(this) && !this.formation && attestateur(this) && !bloquantes(this.controle).length) await clesModulesManquantes(this); } catch (e) { /* clés de liste créées à la prochaine connexion d'un administrateur */ }
    if (prepares.length === 1) await this.tracer('CREATION', { login: prepares[0].compte.login, roles: prepares[0].compte.roles, services: prepares[0].compte.services, finValidite: prepares[0].compte.finValidite || undefined });
    else await this.tracer('CREATION_LOT', { comptes: prepares.map(function (p) { return { login: p.compte.login, roles: p.compte.roles, services: p.compte.services }; }) });
  };

  /** Modifie un compte. `formation` (facultatif) : accès au mode formation. */
  Session.prototype.modifierRoles = async function (userId, roles, actif, services, formation, finValidite) {
    var s = this;
    await this.modifierCoffre(async function (coffre, comptes) {
      var c = comptes.filter(function (x) { return x.id === userId; })[0];
      if (!c) throw new Error('Compte introuvable.');
      c.roles = SIC.model && SIC.model.rolesComplets ? SIC.model.rolesComplets(roles) : roles; c.actif = actif; c.services = services || [];
      if (typeof formation === 'boolean') c.formation = formation;
      if (typeof finValidite === 'string') c.finValidite = finValidite;
      if (!actif) {
        coffre.emballages = coffre.emballages.filter(function (e) { return e.userId !== userId; });
        // Enveloppes : retirées par l'application des droits ci-dessous, qui crée alors les nouvelles générations.
        // Clé personnelle oubliée : à la réactivation, une nouvelle est créée (réinitialisation du mot de passe).
      }
      if (coffre.version === 2) {
        await T.appliquerDroits(travail(s), coffre, comptesPourClesAvec(comptes, config(s)), aDroitPour(s), { approuve: approbation(s) });   // clés selon les droits, nouvelle génération si retrait
        if (!actif) {
          // Clé de signature choisie par l'agent (mot de passe changé) et reliée à sa clé attestée : attestée avant l'oubli
          // de sa fiche, sinon ses saisies faites depuis ce changement seraient écartées (0.156.0)
          if (SG() && coffre.agents[userId]) (await SG().clesValides({ agents: { [userId]: coffre.agents[userId] } }, s.controle && s.controle.etat))[userId].cles.forEach(function (p) { retenirSignature(s, userId, p); });
          delete coffre.agents[userId];
        }
      }
    });
    var c2 = this.comptes.filter(function (x) { return x.id === userId; })[0];
    await this.tracer('ROLES', { login: c2 ? c2.login : userId, roles: roles, actif: actif, services: services || [], formation: c2 ? c2.formation !== false : undefined, finValidite: c2 && c2.finValidite ? c2.finValidite : undefined });
    if (userId === this.utilisateur.id && c2) this.utilisateur = c2;
  };

  /**
   * Remplace le mot de passe d'un compte. Fait par l'administrateur pour un autre agent,
   * le mot de passe est provisoire (à changer à la connexion suivante) ; fait par l'agent
   * lui-même, il devient définitif.
   */
  Session.prototype.reinitialiserMotDePasse = async function (userId, motDePasse, options) {
    var s = this, provisoire = userId !== this.utilisateur.id, it = options && options.aleatoire ? C.ITERATIONS_PROVISOIRE : undefined;
    var ancre = v2(this) ? await ancreSession(this) : null;
    // Par l'agent lui-même : sa partie privée réemballée. Par l'administrateur (version 2) : il ne connaît pas la partie
    // privée de l'agent, il lui crée une nouvelle clé personnelle et lui remet de nouvelles enveloppes.
    // Premier changement par l'agent (mot de passe provisoire) : il crée sa propre clé personnelle, que l'administrateur
    // n'a jamais connue (décision du porteur) ; il se remet lui-même ses clés.
    // Changement par l'agent : nouvelle clé personnelle à chaque fois (un ancien mot de passe resté dans l'historique
    // du coffre n'ouvre plus qu'une clé sans enveloppe) ; ses clés de sécurité, liées à l'ancienne clé, sont retirées.
    var nouvellePaire = v2(this);
    // Second facteur (0.75.0) : clé de sécurité nouvelle (`options.secondFacteur` : { libelle }), ou clé déjà associée au
    // compte, redemandée pour refermer la seconde enveloppe sur le nouveau mot de passe. Préparé avant l'écriture du coffre.
    // Plusieurs clés (0.110.0) : chacune des clés gardées est présentée à son tour (`options.presenter`) ; une clé non
    // présentée est retirée (à réenregistrer). `options.exclure` : clé retirée, jamais refermée sur le nouveau mot de passe.
    var facteurs = [], abandonnees = [];
    if (v2(this) && !provisoire && this.utilisateur.id !== 'secours' && !(options && options.sansSecondFacteur)) {
      if (options && options.secondFacteur) facteurs = [await C.creerCleSecurite(this.utilisateur.login, options.secondFacteur.libelle, politique(this).codeCle)];
      else {
        var exclu = options && options.exclure;
        var doubles = mesDoubles(this, userId).filter(function (e) { return e.id !== exclu; });
        if (doubles.length) {
          var ev = await evaluerFacteurs(this, doubles, options && options.presenter, options && options.verifier);
          facteurs = ev.facteurs; abandonnees = ev.abandonnees;
        }
      }
    }
    var neufs = null;
    var emb = v2(this) ? (nouvellePaire ? null : await C.emballerMotDePasse(s.privee8, motDePasse, it)) : await C.emballerMotDePasse(s.cleV1, motDePasse, it);
    await this.modifierCoffre(async function (coffre, comptes) {
      var c = comptes.filter(function (x) { return x.id === userId; })[0];
      if (!c) throw new Error('Compte introuvable.');
      coffre.emballages = coffre.emballages.filter(function (e) { return !(e.methode === 'mdp' && e.userId === userId); });
      if (!emb) {
        // Clés remises avec la nouvelle clé personnelle : celles que le compte détenait, ou dont la remise est approuvée
        // (administrateur) ; celles que l'agent tient lui-même (changement par l'agent). Les autres attendent.
        var regle = aDroitPour(s), ok = approbation(s), tenues = {}, maitre = attestateur(s);
        (coffre.enveloppes || []).forEach(function (e) { if (e.pour === userId && e.g !== 'm') tenues[e.cle] = true; });
        var a = await T.nouvelAgent(s.trousseau, coffre, c, motDePasse, it, function (nom, compte) {
          return regle(nom, compte) && (maitre ? !!(tenues[nom] || ok(userId, nom)) : !!s.trousseau[nom]);
        }, ancre, pq(s) && !!ancre, courbeAgent(s));
        var ancien = coffre.agents[userId], preuves;
        // Clé personnelle créée par l'agent lui-même (sans les clés d'attestation) : preuve de continuité pour
        // l'administrateur, tirée de son ancienne partie privée (0.5.0)
        var temoinAncien = s.privee8 && s.controle ? A.temoinPour(s.controle.etat, C.courbePrivee(s.privee8).id) : null;
        if (!provisoire && !attestateur(s) && ancien && s.privee8 && temoinAncien) {
          preuves = (ancien.preuves || []).concat([await A.preuve(s.privee8, ancien.publique, temoinAncien, userId, a.publique, a.kem)]);
        }
        // Clé de signature tirée de la nouvelle clé personnelle : posée par l'administrateur (attestée), ou reliée par
        // l'agent à sa clé précédente (lien signé, vérifiable par tous)
        var sigN = SG() ? await SG().publiqueAgent(a.privee8) : null, sigs = ancien && Array.isArray(ancien.sig) ? ancien.sig.slice() : [];
        if (sigN) {
          var ancK = !provisoire ? await cleSignature(s) : null;
          if (ancK && userId === idSignature(s)) sigs.push(await SG().lien(ancK, userId, sigN));
          else { sigs.push({ p: sigN }); if (maitre) retenirSignature(s, userId, sigN); }
        }
        if (provisoire) { a.privee8.fill(0); if (a.graine) a.graine.fill(0); } else { s.priveeEnAttente = a.privee8; s.graineEnAttente = a.graine; }   // installées après l'écriture du coffre
        emb = a.emballage;
        if (facteurs.length) {
          var simple = Object.assign({}, emb);
          neufs = [];
          for (var f = 0; f < facteurs.length; f++) neufs.push(await C.surEmballer(Object.assign({}, simple), facteurs[f]));
        }
        coffre.agents[userId] = Object.assign({}, a.fiche, preuves ? { preuves: preuves } : {});
        if (sigs.length) coffre.agents[userId].sig = sigs;
        coffre.emballages = coffre.emballages.filter(function (e) { return e.userId !== userId; });   // clés de sécurité de l'ancienne paire
        coffre.enveloppes = coffre.enveloppes.filter(function (e) { return e.pour !== userId; }).concat(a.enveloppes);
      }
      (neufs || [emb]).forEach(function (e) { e.id = nouvelId(); e.userId = userId; e.login = c.login; coffre.emballages.push(e); });
      c.mdpProvisoire = provisoire;
    }, options && options.reparation ? { reparation: ['agents'] } : undefined);
    if (!provisoire && v2(this)) this.connexionDouble = facteurs.length > 0;
    var c3 = this.comptes.filter(function (x) { return x.id === userId; })[0];
    await this.tracer(userId === this.utilisateur.id ? 'MDP_CHANGE' : 'MDP_REINIT', { login: c3 ? c3.login : userId, secondFacteur: facteurs.length ? true : undefined, cles: facteurs.length > 1 ? facteurs.length : undefined });
    return { cles: facteurs.length, abandonnees: abandonnees };
  };

  /**
   * Change le mot de passe de l'agent connecté. `options.presenter(libelle)` (plusieurs clés de sécurité) : appelé pour
   * chacune des autres clés associées au mot de passe ; vrai pour la présenter, faux pour l'abandonner.
   * Retourne { cles (clés gardées), abandonnees (libellés des clés retirées) }.
   */
  Session.prototype.changerMonMotDePasse = function (motDePasse, options) {
    return this.reinitialiserMotDePasse(this.utilisateur.id, motDePasse, options && options.presenter ? { presenter: options.presenter } : undefined);
  };

  // --- Plusieurs clés de sécurité par agent (0.110.0) ---
  /** Nombre maximal de clés de sécurité associées au mot de passe d'un agent. */
  var MAX_CLES_FACTEUR = 5;
  Session.MAX_CLES_FACTEUR = MAX_CLES_FACTEUR;
  /** Emballages par mot de passe et clé de sécurité d'un compte. */
  function mesDoubles(s, userId) {
    return ((s.coffre && s.coffre.emballages) || []).filter(function (e) { return e.methode === 'mdp' && e.userId === userId && e.cle2; });
  }
  /**
   * Fait présenter les clés à refermer : l'une d'elles d'abord (au choix de l'agent), puis, si `presenter` est donné,
   * chacune des autres après accord. `verifier` : mot de passe actuel, contrôlé avec la première clé présentée.
   * Retourne { facteurs, abandonnees (libellés) }.
   */
  async function evaluerFacteurs(s, doubles, presenter, verifier) {
    var codeCle = politique(s).codeCle;
    var premier = await C.evaluerCles(doubles.map(function (e) { return Object.assign({ embId: e.id }, e.cle2); }), codeCle);
    if (verifier !== undefined) {
      var emb = doubles.filter(function (e) { return e.id === premier.cle.embId; })[0], ok = null;
      try { ok = await C.deballerDouble(emb, premier.k, verifier, true); } catch (e) { ok = null; }
      if (!ok) throw new Error('Mot de passe incorrect.');
      ok.fill(0);
    }
    var facteurs = [premier], abandonnees = [];
    var autres = doubles.filter(function (e) { return e.id !== premier.cle.embId; });
    for (var i = 0; i < autres.length; i++) {
      var e = autres[i], f = null;
      if (presenter && await presenter(e.cle2.libelle || 'Clé de sécurité')) {
        try { f = await C.evaluerCles([Object.assign({ embId: e.id }, e.cle2)], codeCle); } catch (err) { f = null; }
        if (f && f.cle.embId !== e.id) f = null;
      }
      if (f) facteurs.push(f); else abandonnees.push(e.cle2.libelle || 'Clé de sécurité');
    }
    return { facteurs: facteurs, abandonnees: abandonnees };
  }
  /** Clés de sécurité associées au mot de passe de l'agent connecté : [{ id, libelle, rpId, uv }]. */
  Session.prototype.mesClesSecondFacteur = function () {
    return mesDoubles(this, this.utilisateur && this.utilisateur.id).map(function (e) { return { id: e.id, libelle: e.cle2.libelle || 'Clé de sécurité', rpId: e.cle2.rpId, uv: !!e.cle2.uv }; });
  };
  /**
   * Associe une clé de sécurité de plus au mot de passe (clé de rechange) : une clé déjà associée est présentée, avec le
   * mot de passe actuel, puis la nouvelle clé est enregistrée. Chaque clé ouvre seule la première enveloppe ; le mot de
   * passe reste exigé. Au plus MAX_CLES_FACTEUR clés.
   */
  Session.prototype.ajouterCleSecondFacteur = async function (motDePasse, libelle) {
    if (!v2(this) || this.formation) throw new Error('Disponible sur les données réelles, coffre au format du trousseau.');
    if (this.utilisateur.id === 'secours') throw new Error('Le compte de secours garde son code.');
    var s = this, doubles = mesDoubles(this, this.utilisateur.id);
    if (!doubles.length) throw new Error('Associez d’abord une clé de sécurité à votre mot de passe (« Changer mon mot de passe »).');
    if (doubles.length >= MAX_CLES_FACTEUR) throw new Error('Vous avez déjà ' + MAX_CLES_FACTEUR + ' clés de sécurité : retirez-en une avant d’en ajouter une autre.');
    var ev = await evaluerFacteurs(this, doubles, null, motDePasse);
    var emb = doubles.filter(function (e) { return e.id === ev.facteurs[0].cle.embId; })[0];
    var f = await C.creerCleSecurite(this.utilisateur.login, String(libelle || 'Clé de sécurité').slice(0, 60), politique(this).codeCle);
    var neuf = await C.copierDouble(emb, ev.facteurs[0].k, f);
    neuf.id = nouvelId(); neuf.userId = this.utilisateur.id; neuf.login = this.utilisateur.login;
    await this.modifierCoffre(async function (coffre) {
      if (!coffre.emballages.some(function (e) { return e.id === emb.id; })) throw new Error('Votre mot de passe a changé entre-temps : recommencez.');
      if (coffre.emballages.filter(function (e) { return e.methode === 'mdp' && e.userId === s.utilisateur.id && e.cle2; }).length >= MAX_CLES_FACTEUR) throw new Error('Nombre maximal de clés atteint.');
      coffre.emballages.push(neuf);
    });
    await this.tracer('CLE_AJOUT', { libelle: neuf.cle2.libelle, rpId: neuf.cle2.rpId, secondFacteur: true });
  };
  /**
   * Retire l'une des clés de sécurité associées au mot de passe (clé perdue). Clé personnelle renouvelée, pour que la
   * clé retirée n'ouvre plus rien, même avec l'historique du coffre : l'une des clés gardées est présentée avec le mot
   * de passe, puis chacune des autres (`presenter`). Dernière clé : retirée comme avant (si le rôle ne l'exige pas).
   */
  Session.prototype.retirerCleSecondFacteur = async function (idEmb, motDePasse, presenter) {
    var doubles = mesDoubles(this, this.utilisateur.id), emb = doubles.filter(function (e) { return e.id === idEmb; })[0];
    if (!emb) throw new Error('Clé introuvable.');
    if (!motDePasse) throw new Error('Votre mot de passe est nécessaire pour renouveler votre clé personnelle.');
    if (doubles.length === 1) return this.retirerEmballage(idEmb, motDePasse);
    var r = await this.reinitialiserMotDePasse(this.utilisateur.id, motDePasse, { exclure: idEmb, presenter: presenter, verifier: motDePasse });
    await this.tracer('CLE_RETRAIT', { id: idEmb, libelle: emb.cle2.libelle, secondFacteur: true });
    return r;
  };

  /** Trousseau en résumé : { cles: { nom: génération courante }, comptes: { id: { cles, maitresses } } }, ou null (version 1). */
  Session.prototype.resumeTrousseau = function () { return resumeTrousseau(this); };

  /** Vrai si la session détient la clé du module affiché (sinon : aucune donnée du module n'est lue). */
  Session.prototype.accesModule = function () { return accesModule(this); };

  /**
   * Applique les droits actuels aux clés (administrateur, données réelles, coffre version 2) : enveloppes à remettre
   * ou à retirer, nouvelle génération si un détenteur perd une clé. Sans effet si rien n'a changé.
   * Une clé qu'un compte ne détient pas encore n'est remise que si elle découle d'un acte de l'administrateur ou si elle
   * est confirmée (`options.remises` : liste de { id, cle }, ou 'toutes') ; sinon elle reste en attente.
   * Retourne { change, generations, maitresses, enAttente }.
   */
  Session.prototype.appliquerDroits = async function (options) {
    var s = this, res = { change: false, generations: [], maitresses: [], enAttente: [] }, approuve = approbation(this, options && options.remises);
    if (!v2(this) || this.formation || !this.trousseau || !this.trousseau[T.PLATEFORME].maitresse || !this.etat) return res;
    var coffre = await this.dossier.lireCoffre(), aDroit = aDroitPour(this);
    var essai = JSON.parse(JSON.stringify(coffre));
    await lireComptesAvec(this, coffre);
    var gens = {};
    Object.keys(coffre.cles).forEach(function (n) { gens[n] = coffre.cles[n].courante; });
    // Calcul à blanc sur une copie : le coffre n'est réécrit que s'il y a quelque chose à faire
    var jeuxCopie = {};
    Object.keys(this.trousseau).forEach(function (n) {
      var j = s.trousseau[n], o = {};
      Object.keys(j.octets).forEach(function (g) { o[g] = j.octets[g].slice(); });   // vraie copie : la copie est effacée ensuite
      jeuxCopie[n] = T.nouveauJeu(n, j.courante, o, j.maitresse && j.maitresse.slice(), j.base);
    });
    var bruts = this.comptes; joindreProvisoires(this);
    var blanc = await T.appliquerDroits(jeuxCopie, essai, comptesPourClesAvec(bruts, config(this)), aDroit, { approuve: approuve });
    T.effacer(jeuxCopie);
    if (!blanc.change) { res.enAttente = blanc.enAttente; return res; }
    await this.modifierCoffre(async function (cf, comptes) { res = await T.appliquerDroits(travail(s), cf, comptesPourClesAvec(comptes, config(s)), aDroit, { approuve: approuve }); });
    if (res.generations.length) await this.tracer('GENERATION', { cles: res.generations, maitresses: res.maitresses.length ? res.maitresses : undefined, libelle: 'nouvelle génération de clé après un retrait de droit' });
    return res;
  };

  /**
   * Clés dues à un compte qui ne les détient pas encore, en attente de la confirmation de l'administrateur :
   * [{ id, nom, login, cle, libelle, motif, detail }]. `motif` : 'compte' (rôles et services du compte, réglages des
   * modules), 'pret' (prêt de droits en cours), 'roleService' (rôle selon le service). Vide pour un autre agent.
   */
  Session.prototype.remisesAConfirmer = function () {
    if (!gardien(this)) return [];
    return remisesDues(this).filter(function (r) { return !r.refus; });
  };
  /** Refus en vigueur : { 'compte|clé': { id, cle, motif, le, par, raison } } (réglage `remisesRefusees`, 0.72.0). */
  function refusDe(cfg) {
    var r = {}, x = cfg && cfg.remisesRefusees, l = x && Array.isArray(x.liste) ? x.liste : [];
    l.forEach(function (e) { if (e && typeof e.id === 'string' && typeof e.cle === 'string') r[e.id + '|' + e.cle] = e; });
    return r;
  }
  /**
   * Clés dues et non détenues, avec leur motif et le refus éventuel de l'administrateur (`seul` : un compte seulement).
   * Lisible par toute session (enveloppes et réglages sont connus de tous) : le cadre et l'agent voient ce qui attend.
   */
  function remisesDues(s, seul) {
    var res = [];
    if (!v2(s) || !s.coffre || !s.coffre.cles || !s.etat) return res;
    var cfg = config(s), aDroit = aDroitPour(s), DL = socle('delegations', './delegations.js'), now = Date.now(), tient = {}, refus = refusDe(cfg);
    (s.coffre.enveloppes || []).forEach(function (e) { if (e.g !== 'm') tient[e.pour + '|' + e.cle] = true; });
    var vus = comptesPourClesAvec(s.comptes || [], cfg);
    (s.comptes || []).forEach(function (c, i) {
      var x = vus[i];
      if ((seul && c.id !== seul) || !x.actif || !s.coffre.agents[c.id] || (x.roles || []).indexOf('ADMIN') >= 0) return;
      var prete = DL ? DL.appliquer(c, cfg, now) : c;
      Object.keys(s.coffre.cles).forEach(function (nom) {
        if (nom === T.PLATEFORME || tient[c.id + '|' + nom] || !aDroit(nom, x)) return;
        var motif = aDroit(nom, c) ? 'compte' : aDroit(nom, prete) ? 'pret' : 'roleService', detail = '', prets = [];
        if (motif === 'pret') {
          prets = (prete.pretsRecus || []).map(function (d) { return d.id; });
          detail = (prete.pretsRecus || []).map(function (d) { return 'prêt de ' + s.nomAuteur(d.de) + ' jusqu’au ' + String(d.fin).split('-').reverse().join('/'); }).join(' ; ');
        }
        res.push({ id: c.id, nom: c.nom, login: c.login, cle: nom, libelle: libelleCle(s, nom), motif: motif, detail: detail, prets: prets, refus: refus[c.id + '|' + nom] || null });
      });
    });
    return res;
  }
  /**
   * Remises en attente pour un compte, vues par n'importe quelle session (information du cadre et de l'agent, 0.72.0) :
   * [{ cle, libelle, motif, detail, prets, refus }]. Les administrateurs n'attendent jamais.
   */
  Session.prototype.remisesEnAttenteDe = function (compteId) {
    return remisesDues(this, compteId).map(function (r) { return { cle: r.cle, libelle: r.libelle, motif: r.motif, detail: r.detail, prets: r.prets, refus: r.refus }; });
  };
  /** Remises refusées par l'administrateur et toujours dues : [{ id, nom, login, cle, libelle, motif, refus }] (administrateur). */
  Session.prototype.remisesRefusees = function () {
    if (!gardien(this)) return [];
    return remisesDues(this).filter(function (r) { return !!r.refus; });
  };
  /**
   * Refuse les remises (`liste` de { id, cle }) : un prêt de droits en cause est annulé et marqué « refusé par
   * l'administrateur » ; les autres remises sont inscrites au réglage `remisesRefusees` (plus proposées, jusqu'à la levée
   * du refus). `raison` : motif court montré au cadre, sans donnée de patient. Inscrit au journal.
   */
  Session.prototype.refuserRemises = async function (liste, raison) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var s = this, att = this.remisesAConfirmer(), maintenant = new Date().toISOString(), motifCourt = String(raison || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
    var choix = att.filter(function (r) { return (liste || []).some(function (l) { return l.id === r.id && l.cle === r.cle; }); });
    if (!choix.length) return false;
    var pretsRefuses = {}, autres = [];
    choix.forEach(function (r) { if (r.motif === 'pret' && r.prets.length) r.prets.forEach(function (id) { pretsRefuses[id] = true; }); else autres.push(r); });
    var ids = Object.keys(pretsRefuses);
    if (ids.length) {
      var brut = JSON.parse(JSON.stringify((config(s).delegations && config(s).delegations.prets) || []));
      brut = brut.map(function (d) { return pretsRefuses[d.id] ? Object.assign({}, d, { annule: true, annulePar: s.utilisateur.id, refuse: true, refuseLe: maintenant, refusMotif: motifCourt }) : d; });
      await s.enregistrer('CONFIG', { cle: 'delegations', valeur: { prets: brut } });
    }
    if (autres.length) {
      var v = JSON.parse(JSON.stringify((config(s).remisesRefusees && config(s).remisesRefusees.liste) || []));
      autres.forEach(function (r) { v.push({ id: r.id, cle: r.cle, motif: r.motif, le: maintenant, par: s.utilisateur.id, raison: motifCourt }); });
      await s.enregistrer('CONFIG', { cle: 'remisesRefusees', valeur: { liste: v } });
    }
    await s.tracer('REMISES_REFUSEES', { remises: choix.map(function (r) { return { login: r.login, cle: r.cle, motif: r.motif }; }), prets: ids,
      libelle: ('remise de clés refusée : ' + choix.map(function (r) { return r.login + ' (' + r.libelle + ')'; }).join(', ') + (motifCourt ? ' — motif : ' + motifCourt : '')).slice(0, 600) });
    return true;
  };
  /** Lève le refus de remises (`liste` de { id, cle }) : elles attendent de nouveau la confirmation. Inscrit au journal. */
  Session.prototype.leverRefusRemises = async function (liste) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var cles = {}; (liste || []).forEach(function (l) { cles[l.id + '|' + l.cle] = true; });
    var avant = (config(this).remisesRefusees && config(this).remisesRefusees.liste) || [];
    var garde = avant.filter(function (e) { return !(e && cles[e.id + '|' + e.cle]); });
    if (garde.length === avant.length) return false;
    await this.enregistrer('CONFIG', { cle: 'remisesRefusees', valeur: { liste: JSON.parse(JSON.stringify(garde)) } });
    await this.tracer('REFUS_LEVE', { remises: Object.keys(cles), libelle: 'refus de remise de clés levé (' + (avant.length - garde.length) + ')' });
    return true;
  };
  /** Refuse des demandes de comptes d'intervenants (`ids`) : marquées « refusée », avec le motif montré au cadre. */
  Session.prototype.refuserDemandesComptes = async function (ids, raison) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var DL = socle('delegations', './delegations.js'), cfg = config(this), att = DL.enAttente(cfg).filter(function (d) { return (ids || []).indexOf(d.id) >= 0; });
    if (!att.length) return false;
    var motifCourt = String(raison || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200) || 'refusée par l’administrateur';
    var brut = JSON.parse(JSON.stringify(cfg.comptesDemandes || { demandes: [] })), le = new Date().toISOString();
    brut.demandes.forEach(function (x) { if (att.some(function (d) { return d.id === x.id; })) { x.etat = 'refusee'; x.message = motifCourt; x.traiteLe = le; delete x.emb; } });
    await this.enregistrer('CONFIG', { cle: 'comptesDemandes', valeur: brut });
    await this.tracer('INTERVENANTS', { comptes: att.map(function (d) { return d.nom || d.login || d.compte; }), libelle: ('demandes de comptes d’intervenants extérieurs refusées — motif : ' + motifCourt).slice(0, 600) });
    return true;
  };
  /**
   * Remet les clés confirmées par l'administrateur (`liste` de { id, cle } ; par défaut toutes celles qui attendent) et
   * l'inscrit au journal. Retourne { change, generations, maitresses, enAttente }.
   */
  Session.prototype.confirmerRemises = async function (liste) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var att = this.remisesAConfirmer(), choix = !liste ? att : att.filter(function (r) { return liste.some(function (l) { return l.id === r.id && l.cle === r.cle; }); });
    if (!choix.length) return { change: false, generations: [], maitresses: [], enAttente: att.map(function (r) { return { id: r.id, cle: r.cle }; }) };
    var res = await this.appliquerDroits({ remises: choix });
    var parCompte = {};
    choix.forEach(function (r) { (parCompte[r.login] = parCompte[r.login] || []).push(r.libelle); });
    await this.tracer('REMISES_CLES', { remises: choix.map(function (r) { return { login: r.login, cle: r.cle, motif: r.motif }; }),
      libelle: 'remise de clés confirmée : ' + Object.keys(parCompte).map(function (l) { return l + ' (' + parCompte[l].join(', ') + ')'; }).join(' ; ').slice(0, 600) });
    return res;
  };

  // --- Connexion (0.75.0) : règles de l'établissement, second facteur ---
  /** Règles de connexion en vigueur : { regleMdp: 'renforcee' | 'simple', secondFacteur: [rôles, ou '*'], codeCle }. */
  Session.prototype.politiqueConnexion = function () { return politique(this); };
  /** Le second facteur (mot de passe et clé de sécurité) est-il exigé pour ce compte, d'après ses rôles ? */
  Session.prototype.secondFacteurExigePour = function (compte) {
    var l = politique(this).secondFacteur, roles = (compte && compte.roles) || [];
    return !!compte && compte.id !== 'secours' && (l.indexOf('*') >= 0 || roles.some(function (r) { return l.indexOf(r) >= 0; }));
  };
  /** La session doit-elle enregistrer une clé de sécurité avant de continuer ? (rôle concerné, connexion par mot de passe seul) */
  Session.prototype.secondFacteurAEnregistrer = function () {
    return v2(this) && !!this.utilisateur && !!this.privee8 && !this.connexionDouble && this.secondFacteurExigePour(this.utilisateur);
  };
  /** Comptes actifs tenus au mot de passe et à une clé : [{ id, nom, login, exige, double }] (administrateur). */
  Session.prototype.etatSecondFacteur = function () {
    var s = this, embs = (this.coffre && this.coffre.emballages) || [];
    return (this.comptes || []).filter(function (c) { return c.actif !== false; }).map(function (c) {
      return { id: c.id, nom: c.nom, login: c.login, exige: s.secondFacteurExigePour(c), double: embs.some(function (e) { return e.methode === 'mdp' && e.userId === c.id && e.cle2; }) };
    });
  };
  /**
   * Associe une clé de sécurité au mot de passe de la session : la connexion demandera désormais les deux. La clé
   * personnelle est renouvelée (l'ancien emballage, resté dans l'historique du coffre, n'ouvre plus rien) ; les clés de
   * sécurité qui ouvraient seules la session sont retirées. `motDePasse` : le mot de passe actuel, ou un nouveau.
   */
  Session.prototype.activerSecondFacteur = async function (motDePasse, libelle) {
    if (!v2(this) || this.formation) throw new Error('Disponible sur les données réelles, coffre au format du trousseau.');
    if (this.utilisateur.id === 'secours') throw new Error('Le compte de secours garde son code.');
    await this.reinitialiserMotDePasse(this.utilisateur.id, motDePasse, { secondFacteur: { libelle: String(libelle || 'Clé de sécurité').slice(0, 60) } });
    await this.tracer('SECOND_FACTEUR', { libelle: 'clé de sécurité associée au mot de passe (connexion à deux facteurs)' });
  };
  /** Règle les règles de connexion de l'établissement (administrateur) : inscrites dans le coffre attesté et au journal. */
  Session.prototype.reglerConnexion = async function (v) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var n = normaliserConnexion(v), avant = politique(this);
    if (JSON.stringify(n) === JSON.stringify(avant)) return n;
    this.connexionEnAttente = n;
    try { await this.modifierCoffre(async function () { /* règles inscrites à la signature de l'état */ }); } finally { this.connexionEnAttente = null; }
    await this.tracer('CONNEXION_REGLES', { regles: n, libelle: 'règles de connexion : mot de passe ' + (n.regleMdp === 'simple' ? 'simple' : 'renforcé') + ' ; second facteur ' + (n.secondFacteur.length ? 'exigé (' + (n.secondFacteur[0] === '*' ? 'tous' : n.secondFacteur.join(', ')) + ')' : 'non exigé') + ' ; code de la clé ' + (n.codeCle ? 'exigé' : 'non exigé') });
    return n;
  };

  // --- Courbe des nouvelles clés (lot PQ-3, 0.108.0) ---
  /**
   * Courbe des nouvelles clés et répartition des clés existantes : { courbe, attestation, temoin384, agents: { p256, p384 } }.
   * `attestation` : courbe de la clé d'attestation ; agents : comptes actifs et clé de secours.
   */
  Session.prototype.courbeNouvellesCles = function () {
    var cf = this.coffre || {}, etat = this.controle && this.controle.etat, n = { p256: 0, p384: 0 };
    Object.keys(cf.agents || {}).forEach(function (id) { try { n[C.courbePublique(cf.agents[id].publique)]++; } catch (e) { /* partie publique illisible : ignorée */ } });
    var att = null; try { att = cf.attestation ? C.courbePublique(cf.attestation.publique) : null; } catch (e) { att = null; }
    return { courbe: courbe(this), attestation: att, temoin384: !!(etat && etat.temoin384), agents: n };
  };
  /** Règle la courbe des nouvelles clés (administrateur) : inscrite dans l'état attesté et au journal. */
  Session.prototype.reglerCourbe = async function (v) {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var n = v === 'p384' ? 'p384' : 'p256';
    if (n === courbe(this)) return n;
    this.courbeEnAttente = n;
    try { await this.modifierCoffre(async function () { /* courbe inscrite à la signature de l'état */ }); } finally { this.courbeEnAttente = null; }
    await this.tracer('COURBE_CLES', { courbe: n, libelle: 'courbe des nouvelles clés : ' + (n === 'p384' ? 'P-384 (signatures en SHA-384)' : 'P-256 (par défaut)') });
    return n;
  };

  // --- Signature des saisies (0.72.0) : état et exigence ---
  /** Saisies écartées à la lecture : [{ journal, id, at, by, sg, type, raison, libelle }] (plus récentes d'abord). */
  Session.prototype.saisiesEcartees = function () {
    var L = SG() ? SG().LIB_ECART : {}, res = [];
    (this.journauxActifs || []).forEach(function (j) { (j.ecartes || []).forEach(function (x) { var e = x.evt || {}; res.push({ journal: j.nom, id: e.id, at: e.at, by: e.by, sg: e.sg || null, type: e.type, raison: x.raison, libelle: L[x.raison] || x.raison }); }); });
    return res.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  };
  /**
   * État de la signature des saisies : { exigee (date ou null), provisoires, anciennes, ecartees, comptesSansCle:
   * [{ id, nom }] (comptes actifs sans clé attestée), nonVerifiees: [{ id, nom }] (preuve invalide, administrateur) }.
   */
  Session.prototype.etatSignatures = function () {
    var s = this, etat = this.controle && this.controle.etat, stat = { provisoire: 0, ancienne: 0 }, n = 0;
    (this.journauxActifs || []).forEach(function (j) { if (j.statSig) { stat.provisoire += j.statSig.provisoire; stat.ancienne += j.statSig.ancienne; } n += (j.ecartes || []).length; });
    var att = (etat && etat.signatures) || {}, nom = function (id) { return { id: id, nom: s.nomAuteur(id) }; };
    var sans = (this.comptes || []).filter(function (c) { return c.actif !== false && !(att[c.id] && att[c.id].length); }).map(function (c) { return nom(c.id); });
    return { exigee: (etat && etat.saisiesSignees) || null, provisoires: stat.provisoire, anciennes: stat.ancienne, ecartees: n, comptesSansCle: sans, nonVerifiees: (this.signaturesNonVerifiees || []).map(nom) };
  };
  /**
   * Exige la signature de toute saisie (coffre créé avant 0.72.0) : inscrit dans l'état attesté, jamais retiré ensuite.
   * Les saisies non signées sont alors écartées (masquées, jamais supprimées). Réservé à l'administrateur, quand chaque
   * compte actif a une clé de signature attestée.
   */
  Session.prototype.exigerSignatures = async function () {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var e = this.etatSignatures();
    if (e.exigee) return e.exigee;
    if (e.comptesSansCle.length) throw new Error('Comptes sans clé de signature attestée : ' + e.comptesSansCle.map(function (x) { return x.nom; }).join(', ') + '. Chacun doit se connecter une fois (ou voir son mot de passe réinitialisé) avant d’exiger la signature.');
    this.exigerSignaturesLe = new Date().toISOString();
    try { await this.modifierCoffre(async function () { /* exigence inscrite dans l'état attesté */ }); }
    finally { this.exigerSignaturesLe = null; }
    oublierJournaux(this); await this.synchroniser();
    await this.tracer('SIGNATURES_EXIGEES', { libelle: 'signature des saisies exigée : les saisies non signées sont écartées' });
    return this.controle && this.controle.etat && this.controle.etat.saisiesSignees;
  };

  /** Comptes actifs dont le trousseau est incomplet : [{ id, nom, cles }] (administrateur, coffre version 2). */
  Session.prototype.trousseauxIncomplets = function () {
    if (!v2(this) || this.formation || !this.etat) return [];
    var s = this;
    return T.incomplets(this.coffre, comptesPourClesAvec(horsProvisoires(this.comptes), config(this)), aDroitPour(this)).map(function (x) { var c = s.comptes.filter(function (y) { return y.id === x.id; })[0]; return { id: x.id, nom: c ? c.nom : x.id, cles: x.cles }; });
  };

  /** Vrai si le coffre est encore en version 1 (clé de données unique) : migration vers le trousseau à proposer. */
  Session.prototype.migrationTrousseauPossible = function () { return !!this.coffre && !v2(this); };

  /**
   * Migration du coffre version 1 vers le trousseau (étape 4, 0.4.3). Réservée à un compte administrateur, sur les
   * données réelles. `motDePasse` : celui de l'administrateur (il le garde) ; `codeSecours` (facultatif) : le code
   * actuel, repris s'il est donné, sinon un nouveau code est créé. Aucun fichier de saisie n'est modifié ; l'ancien
   * coffre reste dans l'historique du coffre. Retourne { codeSecours (nouveau code, ou null), provisoires: [fiches] }.
   */
  Session.prototype.migrerVersTrousseau = async function (motDePasse, codeSecours) {
    var s = this;
    if (v2(this)) throw new Error('Ce dossier utilise déjà le trousseau.');
    if (this.formation) throw new Error('Quittez le mode formation pour migrer les données réelles.');
    if (!this.utilisateur || this.utilisateur.id === 'secours' || (this.utilisateur.roles || []).indexOf('ADMIN') < 0) throw new Error('Migration réservée à un compte administrateur (connexion par mot de passe).');
    var coffre = await this.dossier.lireCoffre();
    this.coffre = coffre;
    if (v2(this)) throw new Error('Ce dossier vient d’être migré depuis un autre poste : reconnectez-vous.');
    var embMdp = coffre.emballages.filter(function (e) { return e.methode === 'mdp' && e.userId === s.utilisateur.id; });
    var ok = false;
    for (var i = 0; i < embMdp.length && !ok; i++) { try { await C.deballerMotDePasse(embMdp[i], motDePasse); ok = true; } catch (e) { /* suivant */ } }
    if (!ok) throw new Error('Mot de passe incorrect.');
    var code = (codeSecours || '').trim(), nouveau = null;
    if (code) {
      var embSec = coffre.emballages.filter(function (e) { return e.methode === 'secours'; })[0];
      try { await C.deballerCodeSecours(embSec, code); } catch (e) { throw new Error('Code de secours incorrect : laissez le champ vide pour en créer un nouveau.'); }
    } else { code = nouveau = C.nouveauCodeSecours(); }
    await lireComptes(this);
    var cles = await A.creerCles(), ancre = await C.ancreDe(cles.publique);
    var r = await T.migrerCoffre(coffre, this.cleV1, this.comptes, { modules: modulesDeclares(), adminId: this.utilisateur.id, motDePasseAdmin: motDePasse, codeSecours: code, provisoire: C.nouveauMotDePasseProvisoire, id: nouvelId, aDroit: aDroitPour(this), ancre: ancre });
    var provisoires = r.provisoires.map(function (p) { p.compte.mdpProvisoire = true; return { nom: p.compte.nom, login: p.compte.login, motDePasse: p.motDePasse, roles: p.compte.roles, services: p.compte.services || [], finValidite: p.compte.finValidite || '' }; });
    r.coffre.comptes = await chiffrerComptes(r.trousseau[T.PLATEFORME], this.comptes);
    var sigM = SG() ? await SG().publiqueAgent(r.privee8) : null, infoM = { n: 1, par: this.utilisateur.id };
    if (sigM) { r.coffre.agents[this.utilisateur.id].sig = [{ p: sigM }]; infoM.signatures = { [this.utilisateur.id]: [sigM] }; infoM.admins = [this.utilisateur.id, T.SECOURS]; }
    var etat = await A.signer(cles, r.trousseau, r.coffre, this.comptes, infoM);
    this.coffre = await this.dossier.ecrireCoffre(r.coffre, coffre.rev);
    T.effacer(this.trousseau);
    installerTrousseau(this, r.trousseau, r.privee8);
    this.attest = cles; this.ancre = ancre; this.controle = { etat: etat, anomalies: [] }; retenirN(this, this.coffre, 1);
    oublierJournaux(this);   // relecture complète avec le trousseau (l'existant est en génération 1)
    await this.synchroniser();
    await this.tracer('MIGRATION_TROUSSEAU', { libelle: 'coffre migré vers le trousseau de clés', comptes: provisoires.length + 1, nouveauCodeSecours: !!nouveau });
    return { codeSecours: nouveau, provisoires: provisoires };
  };

  /** Date de la migration vers le trousseau si l'ancien coffre (version 1) est encore dans l'historique, sinon null. */
  Session.prototype.retourAvantTrousseauPossible = async function () {
    if (!v2(this) || !this.coffre.migreLe) return null;
    var versions = await this.dossier.versionsCoffre();
    return versions.some(function (v) { return v.valide && v.coffre && v.coffre.version !== 2; }) ? this.coffre.migreLe : null;
  };

  /**
   * Retour à la clé unique : remet en place le dernier coffre version 1 de l'historique (le coffre actuel y reste).
   * Les saisies faites depuis la migration, chiffrées avec le trousseau, ne seront plus lisibles. La session est
   * fermée : reconnexion avec les mots de passe d'avant la migration.
   */
  Session.prototype.revenirAvantTrousseau = async function () {
    if (!this.utilisateur || this.utilisateur.id === 'secours' || (this.utilisateur.roles || []).indexOf('ADMIN') < 0) throw new Error('Réservé à un compte administrateur.');
    var actuel = await this.dossier.lireCoffre();
    if (!actuel || actuel.version !== 2) throw new Error('Ce dossier n’utilise pas le trousseau.');
    var v1 = (await this.dossier.versionsCoffre()).filter(function (v) { return v.valide && v.coffre && v.coffre.version !== 2; })[0];
    if (!v1) throw new Error('Aucun coffre d’avant la migration dans l’historique.');
    var c = JSON.parse(JSON.stringify(v1.coffre));
    delete c.archiveLe; c.retourTrousseauLe = new Date().toISOString();
    await this.dossier.ecrireCoffre(c, actuel.rev);
    this.verrouiller();
  };

  Session.prototype.ajouterCleSecurite = async function (libelle) {
    var s = this;
    var secret = v2(this) ? this.privee8 : this.cleV1;   // partie privée de l'agent (ou de la clé de secours en déblocage)
    if (!secret) throw new Error('Session sans clé personnelle ouverte : reconnectez-vous.');
    var soi = this.utilisateur.id !== 'secours';
    // Compte tenu au mot de passe et à la clé : une clé qui ouvrirait seule la session n'est pas permise
    if (soi && v2(this) && (this.connexionDouble || this.secondFacteurExigePour(this.utilisateur))) throw new Error('Votre compte se connecte par le mot de passe et une clé de sécurité : une clé qui ouvrirait seule la session n’est pas permise. Pour changer de clé, passez par « Changer mon mot de passe ».');
    var emb = await C.emballerCleSecurite(v2(this) ? paquetSession(this, await ancreSession(this)) : secret, this.utilisateur.login, libelle, politique(this).codeCle);
    emb.id = 'k' + id8(); emb.userId = this.utilisateur.id === 'secours' ? null : this.utilisateur.id;
    await this.modifierCoffre(async function (coffre) { coffre.emballages.push(emb); });
    await this.tracer('CLE_AJOUT', { libelle: emb.libelle, rpId: emb.rpId });
    return s;
  };

  /**
   * Retire une clé de sécurité. Trousseau : sa propre clé → nouvelle clé personnelle (mot de passe demandé), pour qu'une
   * clé perdue ne serve plus, même avec l'historique du coffre ; la clé d'un autre agent → par la réinitialisation de
   * son mot de passe ; une YubiKey de secours → retirée (si elle est perdue, renouveler le code de secours).
   */
  Session.prototype.retirerEmballage = async function (idEmb, motDePasse) {
    var s = this, emb = (this.coffre.emballages || []).filter(function (e) { return e.id === idEmb; })[0];
    if (v2(this) && emb && emb.userId) {
      if (emb.userId !== this.utilisateur.id) throw new Error('Pour retirer la clé de sécurité d’un autre agent, réinitialisez son mot de passe : ses clés de sécurité sont alors retirées et sa clé personnelle renouvelée.');
      if (!motDePasse) throw new Error('Votre mot de passe est nécessaire pour renouveler votre clé personnelle.');
      var mien = this.coffre.emballages.filter(function (e) { return e.methode === 'mdp' && e.userId === s.utilisateur.id; });
      var om = await ouvrirParMotDePasse(this, mien, motDePasse, true);
      if (!om) throw new Error('Mot de passe incorrect.');
      om.secret.fill(0);
      if (emb.cle2 && this.secondFacteurExigePour(this.utilisateur)) throw new Error('Votre rôle exige le mot de passe et une clé de sécurité : enregistrez d’abord une autre clé (« Changer mon mot de passe »), elle remplacera celle-ci.');
      await this.reinitialiserMotDePasse(this.utilisateur.id, motDePasse, { sansSecondFacteur: true });   // nouvelle paire, clés de sécurité retirées
      await this.tracer('CLE_RETRAIT', { id: idEmb });
      return;
    }
    await this.modifierCoffre(async function (coffre) {
      coffre.emballages = coffre.emballages.filter(function (e) { return e.id !== idEmb; });
    });
    await this.tracer('CLE_RETRAIT', { id: idEmb });
  };

  Session.prototype.nouveauCodeSecours = async function () {
    var s = this, code = C.nouveauCodeSecours();
    if (v2(this)) {
      // Nouvelle clé de secours : clés maîtresses réenveloppées ; l'ancien code et une YubiKey de secours n'ouvrent plus rien
      var ancre = await ancreSession(this);
      await this.modifierCoffre(async function (coffre) { await T.nouveauSecours(s.trousseau, coffre, code, nouvelId(), ancre, pq(s), courbeAgent(s)); }, { reparation: ['secours'] });
    } else {
      var emb = await C.emballerCodeSecours(this.cleV1, code);
      emb.id = nouvelId(); emb.userId = null;
      await this.modifierCoffre(async function (coffre) {
        coffre.emballages = coffre.emballages.filter(function (e) { return e.methode !== 'secours'; }).concat([emb]);
      });
    }
    await this.tracer('CODE_SECOURS', {});
    return code;
  };

  // ------------------------------------------------- Attestation : état, réparations, compromission (0.5.0)
  /** État de l'attestation pour l'affichage : { etat, anomalies, attestateur } ou null (coffre version 1). */
  Session.prototype.etatAttestation = function () {
    if (!v2(this)) return null;
    return { etat: this.controle && this.controle.etat, anomalies: (this.controle && this.controle.anomalies) || [], attestateur: attestateur(this) };
  };
  /** Contrôle complet de l'attestation (administrateur : comptes, parties publiques, historique). */
  Session.prototype.controlerAttestation = async function () {
    if (!v2(this)) return null;
    var coffre = await this.dossier.lireCoffre();
    if (attestateur(this)) {
      var cps = horsProvisoires(this.comptes);
      try { cps = (await C.dechiffrerJSON(this.cle, C.deb64(coffre.comptes), 'comptes')).comptes; } catch (e) { /* comptes en mémoire */ }
      this.controle = await anomaliesAdmin(this, coffre, cps, true);
    } else this.controle = await controler(this, coffre);
    return this.etatAttestation();
  };

  /**
   * Renouvellement de toutes les clés (décision du porteur : après une restauration du coffre, ou une version antérieure
   * remise en place) : nouvelles clés maîtresses et nouvelle génération de chaque clé, au-dessus de toute génération déjà
   * employée ; les générations attestées restent remises aux détenteurs. Les mots de passe ne changent pas.
   */
  Session.prototype.renouvelerCles = async function () {
    if (!attestateur(this) || this.formation) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var s = this, h = await historiqueAttestations(this, await this.dossier.lireCoffre()), res;
    await this.modifierCoffre(async function (cf, comptes) {
      var t = travail(s), depuis = await preparerRenouvellement(s, cf, t, h);
      res = await T.appliquerDroits(t, cf, comptesPourClesAvec(comptes, config(s)), aDroitPour(s), { tout: true, depuis: depuis, approuve: approbation(s) });
      delete cf.restaureLe; cf.renouveleLe = new Date().toISOString();
    }, { reparation: ['restaure', 'ancienne', 'cles'], nMin: h.n });
    await this.tracer('RENOUVELLEMENT', { cles: res.generations, libelle: 'renouvellement de toutes les clés' });
    return res;
  };

  /**
   * Remet en place la dernière version du coffre dont l'attestation est intacte (signature, comptes, parties publiques),
   * puis renouvelle toutes les clés. La clé personnelle de l'administrateur qui répare est gardée telle qu'elle est.
   * Les comptes créés ou modifiés depuis cette version sont à refaire. Retourne la date de la version remise.
   */
  Session.prototype.remettreDerniereAttestee = async function () {
    if (!attestateur(this) || !this.attest || this.formation) throw new Error('Réservé à un administrateur, sur les données réelles.');
    // La version attestée au compteur le plus élevé (pas la plus récemment écrite : une version antérieure recopiée
    // par un tiers porte une attestation valide, mais un compteur plus bas)
    var s = this, actuel = await this.dossier.lireCoffre(), vs = await this.dossier.versionsCoffre(), choisi = null, comptesChoisis = null, nChoisi = -1;
    for (var i = 0; i < vs.length; i++) {
      var c = vs[i].coffre;
      if (!vs[i].valide || !c || c.version !== 2 || c.creeLe !== actuel.creeLe || !c.attestation || c.attestation.publique !== this.attest.publique) continue;
      var r = await A.verifier(c, this.ancre);
      if (!r.etat || r.anomalies.some(function (x) { return x.bloquante && x.code !== 'restaure'; })) continue;
      var cps;
      try { cps = (await C.dechiffrerJSON(this.cle, C.deb64(c.comptes), 'comptes')).comptes; } catch (e) { continue; }
      if ((await A.verifierAdmin(this.attest, c, r.etat, cps)).length || r.etat.n <= nChoisi) continue;
      choisi = c; comptesChoisis = cps; nChoisi = r.etat.n;
    }
    if (!choisi) throw new Error('Aucune version attestée du coffre dans l’historique. Utilisez la copie sous scellé (restauration du coffre), puis renouvelez les clés.');
    var h = await historiqueAttestations(this, actuel), etat = A.etatDe(choisi);
    var moi = this.utilisateur.id === 'secours' ? T.SECOURS : this.utilisateur.id, userId = moi === T.SECOURS ? null : moi;
    await this.modifierCoffre(async function (cf, comptes) {
      var rev = cf.rev, mien = cf.agents[moi], mesEmb = cf.emballages.filter(function (e) { return e.userId === userId && (userId || e.methode !== 'mdp'); });
      Object.keys(cf).forEach(function (k) { delete cf[k]; });
      Object.assign(cf, JSON.parse(JSON.stringify(choisi)));
      cf.rev = rev; delete cf.archiveLe; delete cf.restaureLe;
      if (mien) {   // la partie privée de la session reste utilisable
        cf.agents[moi] = mien.kem ? { publique: mien.publique, kem: mien.kem } : { publique: mien.publique };
        cf.emballages = cf.emballages.filter(function (e) { return !(e.userId === userId && (userId || e.methode !== 'mdp')); }).concat(mesEmb);
      }
      comptes.splice.apply(comptes, [0, comptes.length].concat(comptesChoisis));
      var t = travail(s), depuis = await preparerRenouvellement(s, cf, t, h);
      await T.appliquerDroits(t, cf, comptesPourClesAvec(comptes, config(s)), aDroitPour(s), { tout: true, depuis: depuis, approuve: approbation(s) });
      cf.renouveleLe = cf.remiseAttesteeLe = new Date().toISOString();
    }, { reparation: TOUTES, nMin: h.n });
    await this.tracer('REMISE_ATTESTEE', { libelle: 'dernière version attestée du coffre remise en place, clés renouvelées', etatDu: etat.le });
    return etat.le;
  };

  /**
   * Compromission (décision du porteur) : tout renouveler. Nouvelles clés maîtresses et générations, nouvelles clés
   * d'attestation, nouveau code de secours, nouvelle clé personnelle pour chaque compte actif : l'administrateur garde son
   * mot de passe (`motDePasse`), les autres reçoivent un mot de passe provisoire ; clés de sécurité à réenregistrer.
   * Retourne { codeSecours, provisoires: [fiches] }.
   */
  Session.prototype.renouvelerTout = async function (motDePasse) {
    if (!attestateur(this) || this.formation) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var s = this, moi = this.utilisateur.id, secours = moi === 'secours';
    if (!secours) {
      var mien = this.coffre.emballages.filter(function (e) { return e.methode === 'mdp' && e.userId === moi; });
      var om = await ouvrirParMotDePasse(this, mien, motDePasse || '', true);
      if (!om) throw new Error('Mot de passe incorrect.');
      om.secret.fill(0);
    }
    // Courbe des nouvelles clés (lot PQ-3) : tout renouveler est le passage complet en P-384 (clé d'attestation comprise)
    var cbe = courbe(this), cles = await A.creerCles(cbe), ancre = await C.ancreDe(cles.publique), code = C.nouveauCodeSecours();
    var h = await historiqueAttestations(this, await this.dossier.lireCoffre());
    var actifs = comptesPourClesAvec(horsProvisoires(this.comptes), config(this)).filter(function (c) { return c.actif; }), nouvelles = {}, provisoires = [];
    for (var k = 0; k < actifs.length; k++) {
      var c = actifs[k], lui = c.id === moi, mdp = lui ? motDePasse : C.nouveauMotDePasseProvisoire();
      var nk = await T.nouvelleCle(pq(this), cbe), p8 = nk.p8;
      var emb = await C.emballerMotDePasse(C.paquet(p8, ancre, nk.graine), mdp, lui ? undefined : C.ITERATIONS_PROVISOIRE);
      emb.id = nouvelId(); emb.userId = c.id; emb.login = c.login;
      nouvelles[c.id] = { fiche: T.fiche(nk), emb: emb, p8: lui ? p8 : null, graine: lui ? nk.graine : null, sig: SG() ? await SG().publiqueAgent(p8) : null };
      if (!lui) { p8.fill(0); if (nk.graine) nk.graine.fill(0); provisoires.push({ nom: c.nom, login: c.login, motDePasse: mdp, roles: c.roles, services: c.services || [], finValidite: c.finValidite || '' }); }
    }
    await this.modifierCoffre(async function (cf, comptes) {
      var manquants = comptesPourClesAvec(comptes, config(s)).filter(function (c) { return c.actif && !nouvelles[c.id]; });
      if (manquants.length) throw new Error('Des comptes ont été créés ou réactivés pendant l’opération : recommencez.');
      // Les clés que chaque compte détenait lui sont rendues ; celles qui attendaient une confirmation attendent encore
      var tenuesAvant = (cf.enveloppes || []).filter(function (e) { return e.g !== 'm'; }).map(function (e) { return { id: e.pour, cle: e.cle }; });
      cf.agents = { secours: cf.agents.secours }; cf.emballages = []; cf.enveloppes = [];
      Object.keys(nouvelles).forEach(function (id) {
        cf.agents[id] = nouvelles[id].fiche; cf.emballages.push(nouvelles[id].emb);
        if (nouvelles[id].sig) { cf.agents[id].sig = [{ p: nouvelles[id].sig }]; retenirSignature(s, id, nouvelles[id].sig); }
        var c = comptes.filter(function (x) { return x.id === id; })[0];
        if (c && id !== moi) c.mdpProvisoire = true;
      });
      if (nouvelles[moi]) { s.priveeEnAttente = nouvelles[moi].p8; s.graineEnAttente = nouvelles[moi].graine; }
      s.attestEnAttente = cles; s.ancreEnAttente = ancre;
      var t = travail(s), depuis = await preparerRenouvellement(s, cf, t, h);
      await T.appliquerDroits(t, cf, comptesPourClesAvec(comptes, config(s)), aDroitPour(s), { tout: true, depuis: depuis, approuve: approbation(s, tenuesAvant) });
      await T.nouveauSecours(t, cf, code, nouvelId(), ancre, pq(s), cbe);
      delete cf.restaureLe; cf.renouveleLe = cf.compromissionLe = new Date().toISOString();
    }, { reparation: ['absente', 'cles', 'restaure', 'ancienne', 'agents', 'secours'], nMin: h.n });
    await this.tracer('COMPROMISSION', { libelle: actifs.length + ' compte(s) : nouvelle clé personnelle', nbComptes: actifs.length });
    if (secours) this.verrouiller();   // la clé de secours a changé : reconnexion avec le nouveau code
    return { codeSecours: code, provisoires: provisoires };
  };

  // ---------------------------------------------------------- Journal
  /** Rôles de l'utilisateur : les mêmes dans les données réelles et dans le jeu de formation. */
  Session.prototype.roles = function () { var c = this.compteEffectif(); return c ? c.roles : []; };
  /** Codes des services visibles (tous pour un administrateur). */
  Session.prototype.mesServices = function () { return this.etat ? moduleAffiche(this).droits.servicesDe(this.compteEffectif(), this.etat.config) : []; };

  // ---------------------------------------------------------- Modules affichés (étape 6)
  /**
   * Modules que l'agent peut ouvrir : il y a un rôle (accès du module), en détient la clé, et le module est activé
   * pour l'un de ses services (l'encadrement et l'administrateur consultent aussi les services désactivés).
   */
  Session.prototype.modulesAccessibles = function () {
    var s = this, cfg = config(this), c = this.compteEffectif(), RSm = socle('rolesServices', './roles-services.js');
    // Rôles selon le service : les fenêtres suivent l'ensemble des rôles (elles ne changent pas avec le service affiché)
    if (c && RSm && !this.apercu && RSm.aDesRoles(cfg, c)) c = Object.assign({}, c, { roles: RSm.rolesTous(compteDeBase(this) || c, cfg) });
    if (!c || !SIC.modules || !SIC.modules.affiches) return [moduleActif()];
    return SIC.modules.affiches().filter(function (m) {
      if (!m.droits || !aCle(s, m.id)) return false;
      if (SIC.modules.enService && !SIC.modules.enService(m.id, cfg)) return false;   // module arrêté (0.43.0) : fenêtre masquée pour tous
      if (m.droits.membre && !m.droits.membre(c.roles, cfg)) return false;
      return m === moduleActif() || m.droits.servicesDe(c, cfg).length > 0 || (c.roles || []).indexOf('ADMIN') >= 0;
    });
  };
  /** Choix du module affiché (identifiant), gardé pour la session ; un module inaccessible est refusé. */
  Session.prototype.choisirModule = function (id) {
    var ok = this.modulesAccessibles().some(function (m) { return m.id === id; });
    this.moduleChoisi = ok ? id : null;
    return ok;
  };
  /** La session détient-elle la clé du module (fenêtre Patients : clé remise à qui a droit à un module qui en dépend) ? */
  Session.prototype.detientCle = function (id) { return aCle(this, id); };
  /**
   * Module ouvert à l'affichage (0.43.0) : clé détenue et module en service. Les écrans des autres modules n'affichent
   * rien d'un module arrêté ; ses données restent lisibles (droit d'accès d'un patient, sauvegardes, journal).
   */
  Session.prototype.ouvert = function (id) { return aCle(this, id) && (!SIC.modules || !SIC.modules.enService || SIC.modules.enService(id, config(this))); };
  Session.prototype.moduleAffiche = function () { var m = moduleAffiche(this); return m.id || 'isocont'; };
  /** État reconstitué d'un module (le module principal : `etat`). */
  Session.prototype.etatModule = function (id) { return etatDe(this, SIC.modules ? SIC.modules.obtenir(id) : null); };

  // ---------------------------------------------------------- Aperçu de l'affichage d'un rôle (administrateur)
  /**
   * L'administrateur voit l'outil comme un agent portant le rôle `code` (onglets, boutons, journal), sur tous les
   * services. Rien n'est enregistré pendant l'aperçu (voir `enregistrer`) ; il cesse au verrouillage. null = fin.
   */
  Session.prototype.definirApercu = function (code) {
    if (!code) { this.apercu = null; return; }
    if (!this.utilisateur || (this.utilisateur.roles || []).indexOf('ADMIN') < 0) throw new Error('Réservé à l’administrateur.');
    var cfg = config(this);
    var r = D().rolesConfig(cfg).filter(function (x) { return x.code === code && !x.admin; })[0];
    if (!r) throw new Error('Rôle inconnu : ' + code);
    this.apercu = { code: code, libelle: r.libelle };
  };
  /** Compte tel que l'interface doit le traiter : le compte connecté, ou le rôle en aperçu (tous les services). */
  Session.prototype.compteEffectif = function () {
    if (!this.utilisateur) return null;
    // Prêts de droits en cours (0.31.0) : rôles et services prêtés ajoutés (affichage et droits ; clés : session de l'administrateur)
    if (!this.apercu) {
      var DL = socle('delegations', './delegations.js'), c0 = DL && this.etat ? DL.appliquer(this.utilisateur, config(this), Date.now()) : this.utilisateur;
      // Rôles selon le service (phase 5) : rôles du service affiché (`serviceCourant`, choisi par l'interface) ; « Tous les
      // services » : ensemble de ses rôles pour l'affichage, chaque saisie restant contrôlée dans son service
      var RS = socle('rolesServices', './roles-services.js'), cf0 = this.etat ? config(this) : null;
      if (RS && cf0 && RS.aDesRoles(cf0, c0)) return Object.assign({}, c0, { roles: this.serviceCourant && this.serviceCourant !== '*' ? RS.rolesDans(c0, cf0, this.serviceCourant) : RS.rolesTous(c0, cf0) });
      return c0;
    }
    var cfg = config(this);
    return Object.assign({}, this.utilisateur, { roles: [this.apercu.code], services: (cfg.services || []).map(function (s) { return s.code; }) });
  };
  Session.prototype.accesFormation = function () { return Droits.accesFormation(this.utilisateur); };
  Session.prototype.peut = function (type) { return moduleDe(type).droits.peut(this.roles(), type, config(this)); };
  /** Saisie permise à un agent pour lui-même (ses propres absences dans l'Agenda), même sans l'accès correspondant. */
  /** Délai pendant lequel l'auteur annule lui-même sa saisie (bouton « Annuler » du message de confirmation, 0.26.4). */
  var DELAI_ANNULATION_AUTEUR = 2 * 60 * 1000, NON_ANNULABLES_AUTEUR = { CONFIG: 1, LOT: 1, COMPTE: 1, INTEGRITE: 1, ANNULATION: 1 };
  /**
   * Saisie qui ne s'annule pas depuis le journal (contrat : `saisies.sansAnnulation`, 0.132.0), par exemple une
   * prescription : elle s'arrête ou se modifie, par ceux qui en ont le droit. `trouver(id)` rend une saisie ; une
   * annulation est jugée d'après la saisie qu'elle vise. L'annulation immédiate par l'auteur reste possible.
   */
  function sansAnnulation(e, trouver) {
    for (var i = 0; e && e.type === 'ANNULATION' && i < 10; i++) e = trouver(e.data && e.data.cible);
    var m = e && SIC.modules && SIC.modules.moduleDuType ? SIC.modules.moduleDuType(e.type) : null, l = m && m.saisies && m.saisies.sansAnnulation;
    return Array.isArray(l) && l.indexOf(e.type) >= 0;
  }
  function annulableParAuteur(s, e) {
    if (!e || !s.utilisateur || e.by !== s.utilisateur.id || NON_ANNULABLES_AUTEUR[e.type] || e.lot) return false;
    if (!(Date.now() - Date.parse(e.at) < DELAI_ANNULATION_AUTEUR)) return false;
    var m = moduleDe(e.type), st = etatDe(s, m);
    return !(st && st.annules && st.annules[e.id]);
  }
  /**
   * Réglage permis à un auteur qui n'est pas administrateur (cadre, encadrement, rôles désignés…) : true ou false si une
   * règle propre au réglage s'applique (erreur en clair possible), null sinon. `cfg` : réglages avant le changement.
   * Partagé par le contrôle de l'écriture et celui de la lecture (0.73.0).
   */
  function permisConfig(cfg, auteur, data, comptes, maintenant, lecture) {
    var cadre = (auteur.roles || []).indexOf('CADRE') >= 0;
    // Groupes d'agents (décision du 8 novembre 2026) : le cadre modifie les groupes de ses services (contrôle de chaque groupe changé)
    if (data.cle === 'groupes' && cadre) {
      var G = socle('groupes', './groupes.js');
      return !!G && G.controler(cfg.groupes, data.valeur, auteur);
    }
    // Disposition de « Aujourd'hui » (0.126.0) : le cadre règle celle de ses services
    if (data.cle === 'aujourdhui' && cadre) {
      var DP = socle('disposition', './disposition.js');
      return !!DP && DP.controler(cfg.aujourdhui, data.valeur, auteur);
    }
    // Barre par groupes (0.130.0) : le cadre règle la disposition de ses services
    if (data.cle === 'groupesBarre' && cadre) {
      var GBc = socle('groupesBarre', './groupes-barre.js');
      return !!GBc && GBc.controler(cfg.groupesBarre, data.valeur, auteur);
    }
    // Rôles selon le service (phase 5) : le cadre règle ceux des agents de ses services (contrôle de chaque changement)
    if (data.cle === 'rolesServices' && cadre) {
      var RSc = socle('rolesServices', './roles-services.js');
      return !!RSc && RSc.controler(cfg.rolesServices, data.valeur, auteur, comptes);
    }
    // Accès particuliers (0.31.0) : prêts de droits (l'agent prête les siens, le cadre ceux de ses services) ; demandes
    // de comptes d'intervenants extérieurs (cadre pour ses services), créés par la session d'un administrateur
    if (data.cle === 'delegations') {
      var DL = socle('delegations', './delegations.js');
      return !!DL && DL.controler(cfg.delegations, data.valeur, auteur, comptes);
    }
    if (data.cle === 'comptesDemandes') {
      var DL2 = socle('delegations', './delegations.js');
      return !!DL2 && DL2.controlerDemandes(cfg.comptesDemandes, data.valeur, auteur, comptes, maintenant, lecture);
    }
    // Comptes provisoires (0.147.0) : le cadre ferme ceux de ses services
    if (data.cle === 'comptesProvisoiresDecisions') return !!CP() && CP().controlerDecisions(cfg.comptesProvisoiresDecisions, data.valeur, auteur, comptes);
    // Liste commune des médecins (décision du 8 novembre 2026) : gérée aussi par les rôles désignés (cadre et secrétaire
    // par défaut) ; l'ancienne liste `psychiatres` est tenue à jour avec elle
    if ((data.cle === 'medecins' || data.cle === 'psychiatres')) {
      var MD = socle('medecins', './medecins.js');
      return !!MD && MD.controler(cfg, data.cle, data.valeur, auteur);
    }
    // Liste commune des psychologues (0.20.0) : mêmes règles que celle des médecins
    if (data.cle === 'psychologues') {
      var MP = socle('medecins', './medecins.js');
      return !!MP && MP.psychologues.controler(cfg, data.cle, data.valeur, auteur);
    }
    // Réglages qu'un module ouvre à l'encadrement de ses services, cadre et médecins chefs (contrat : reglages.encadrement[cle],
    // le contrôle vérifie lui-même les rôles ; Suivi médical, 14 novembre 2026)
    if (SIC.modules && SIC.modules.liste) {
      var me = SIC.modules.liste().filter(function (x) { return x.reglages && x.reglages.encadrement && typeof x.reglages.encadrement[data.cle] === 'function'; })[0];
      if (me) return !!me.reglages.encadrement[data.cle](cfg[data.cle], data.valeur, auteur);
    }
    // Réglages qu'un module ouvre au cadre pour ses services (contrat : reglages.cadre[cle], contrôle du changement)
    if (cadre && SIC.modules && SIC.modules.liste) {
      var mc = SIC.modules.liste().filter(function (x) { return x.reglages && x.reglages.cadre && typeof x.reglages.cadre[data.cle] === 'function'; })[0];
      if (mc) return !!mc.reglages.cadre[data.cle](cfg[data.cle], data.valeur, auteur);
    }
    return null;
  }
  function permisPourSoi(s, type, data) {
    // Annulation immédiate par l'auteur de sa propre saisie, dans les deux minutes (0.26.4) : saisie d'annulation habituelle
    if (type === 'ANNULATION' && data && data.immediate === true && data.cible) {
      var vise = s.evts.filter(function (x) { return x.id === data.cible; })[0];
      return annulableParAuteur(s, vise);
    }
    // Réglages ouverts à d'autres que l'administrateur (même contrôle à la lecture : `autoriseConfigLue`)
    if (type === 'CONFIG' && data) { var pc = permisConfig(config(s), s.utilisateur, data, s.comptes || []); if (pc !== null) return pc; }
    // Module qui déclare le type, y compris un module de référence (données complémentaires de la fiche patient)
    var d = SIC.modules && SIC.modules.moduleDuType ? SIC.modules.moduleDuType(type) : null, m = d && d.saisies && d.saisies.permisPourSoi ? d : moduleDe(type);
    return !!(m.saisies && m.saisies.permisPourSoi && m.saisies.permisPourSoi(type, data, s.utilisateur, { config: config(s), etat: etatDe(s, m), peut: function (t) { return s.peut(t); }, comptes: s.comptes || [] }));
  }

  /**
   * Valeur d'une donnée ajoutée (`VALEUR`, 0.18.0) : permise selon les rôles réglés pour la donnée ; sans rôles de saisie
   * précisés, aux rôles qui écrivent déjà dans le module de rattachement. Lève une erreur explicite.
   */
  function ecritDans(s, idModule) {
    var m = SIC.modules && SIC.modules.obtenir(idModule);
    if (!m) return false;
    if (idModule === 'patients') return s.peut('PATIENT');
    return m.saisies.types.some(function (t) { try { return m.droits && m.droits.peut(s.roles(), t, config(s)); } catch (e) { return false; } });
  }
  function controlerValeur(s, data) {
    var c = CH().controlerSaisie('VALEUR', data || {}, s.roles(), { config: config(s), peutModule: function (c) { return ecritDans(s, c.module); } });
    // Valeur enregistrée sous sa forme contrôlée (ex. numéro de téléphone groupé par deux)
    if (data.op) data.op = CH().operation(c, data.op); else data.valeur = CH().valeur(c, data.valeur);
    data.journal = CH().journalDe(c);
  }
  /**
   * Retrait d'une note ou d'un élément libre de check-list (décision du porteur du 9 novembre 2026) : par son auteur, le
   * cadre ou l'administrateur. La note retirée reste dans l'historique.
   */
  function controlerRetrait(s, type, data) {
    var roles = s.roles();
    if (roles.indexOf('ADMIN') >= 0 || roles.indexOf('CADRE') >= 0) return;
    var v = type === 'COMPLEMENT' ? (((s.etat && s.etat.patients && s.etat.patients[data.patientId]) || {}).complements || {})[data.champ]
      : (((s.valeurs()[data.entite] || {})[data.id]) || {})[data.champ];
    var cible = data.op.retrait || (data.op.tiers && data.op.tiers.element), l = Array.isArray(v) ? v : (v && v.elements) || [], x = l.filter(function (e) { return e.id === cible; })[0];
    if (x && x.par && x.par !== s.utilisateur.id) throw new Error(data.op.tiers ? 'Seuls son auteur et le cadre marquent cette note.' : 'Seuls son auteur et le cadre retirent cet élément.');
  }
  /** Valeurs des données ajoutées portées par les saisies `VALEUR` (champs.js, reduireValeurs), recalculées au besoin. */
  Session.prototype.valeurs = function () {
    if (!this._valeurs || this._valeurs.n !== this.evts.length || this._valeurs.etat !== this.etat) {
      this._valeurs = { n: this.evts.length, etat: this.etat, v: CH() ? CH().reduireValeurs(this.evts, this.etat && this.etat.annules) : { patient: {}, medecin: {}, agent: {}, historique: { patient: {}, medecin: {}, agent: {} } } };
    }
    return this._valeurs.v;
  };
  Session.prototype.ecritDans = function (idModule) { return ecritDans(this, idModule); };

  Session.prototype.nomAuteur = function (userId) {
    var c = this.comptes.filter(function (x) { return x.id === userId; })[0];
    return c ? c.nom : (userId === 'secours' ? 'Compte de secours' : userId === 'demo' ? 'Données fictives' : userId);
  };

  /**
   * Enregistre une saisie dans le jeu de données actif. `base` = version de la mesure au moment de la saisie.
   * `options.journalReel` : la saisie va toujours dans le journal des données réelles (traces des comptes),
   * même pendant le mode formation ; elle n'apparaît alors pas dans le jeu de formation.
   */
  Session.prototype.enregistrer = async function (type, data, base, options) {
    if (options && options.journalReel && this.formation) {
      var at0 = new Date().toISOString(), by0 = this.utilisateur.id;
      var trace = await signerSaisie(this, { v: 1, id: SIC.horodatageCompact(at0) + '_' + by0 + '_' + id8(), at: at0, by: by0, type: type, data: data, prec: null });
      await (await this.dossier.journal(SOCLE, true)).ecrireEvenement(this.cle, trace);   // journal du socle des données réelles
      return trace;
    }
    // Aperçu d'un rôle : rien n'est enregistré (seules les traces techniques des opérations réellement faites passent)
    if (this.apercu && type !== 'COMPTE') throw new Error('Aperçu de l’affichage du rôle « ' + this.apercu.libelle + ' » : aucune saisie n’est enregistrée. Revenez à votre affichage (liste « Affichage » en haut de l’écran) pour saisir.');
    if ((type === 'VALEUR' || type === 'COMPLEMENT') && data && data.op && (data.op.retrait || data.op.tiers) && !(options && options.sansControle)) controlerRetrait(this, type, data);
    if (type === 'ANNULATION' && !(data && data.immediate === true) && !(options && options.sansControle) && !this.annulableAuJournal({ type: 'ANNULATION', data: data })) throw new Error('Cette saisie ne s’annule pas depuis le journal : elle se modifie ou s’arrête dans son module.');
    if (type === 'VALEUR') { if (!(options && options.sansControle)) controlerValeur(this, data); }
    else {
      if (!(options && options.sansControle) && !this.peut(type) && !permisPourSoi(this, type, data)) throw new Error("Votre rôle ne permet pas cette action.");
      if (!(options && options.sansControle)) { controlerActivation(this, type, data); if (!permisPourSoi(this, type, data)) controlerRolesService(this, type, data); controlerModule(this, type, data); }
    }
    var at = (options && options.at) || new Date().toISOString();
    var by = (options && options.by) || this.utilisateur.id;
    var j = options && options.journalLot ? journaux(this).filter(function (x) { return x.nom === options.journalLot; })[0] : journalPour(this, journaux(this), type, data);
    var d = await dossierJournal(this, j, true);
    var mesUns = j.evts.filter(function (e) { return e.by === by; });   // chaînage et repère : propres à chaque journal
    var evt = {
      v: 1,
      id: SIC.horodatageCompact(at) + '_' + by + '_' + id8(),
      at: at, by: by, type: type, data: data,
      prec: mesUns.length ? mesUns[mesUns.length - 1].id : null
    };
    if (typeof base === 'number') evt.base = base;
    // Saisie faite sur la copie locale d'un poste (0.158.0) : elle porte ce poste, pour être relue s'il a été retiré entre-temps
    var poste = options && options.poste && this.dossier.mode === 'demo' ? options.poste : this.formation ? '' : this.posteLocal;
    if (poste) evt.poste = poste;
    // Saisie permise par un prêt de droits (0.31.0) : faite « pour le compte de » l'agent absent
    var DLp = socle('delegations', './delegations.js'), sv = this;
    if (DLp && this.etat && !(options && (options.by || options.sansControle)) && !this.apercu && type !== 'VALEUR') {
      var pr = DLp.pourLeCompteDe(this.utilisateur, config(this), Date.now(), function (rs) { try { return moduleDe(type).droits.peut(rs, type, config(sv)); } catch (e) { return true; } });
      if (pr) evt.pour = pr.de;
    }
    await signerSaisie(this, evt);
    await d.ecrireEvenement(j.cle, evt);
    j.connus.add(evt.id + '.enc');
    noterHorloge(this, d);
    // Saisie déjà reprise par une lecture en cours : ajoutée une seule fois
    j.evts = j.evts.concat(sansDoublons(j.evts, [evt]));
    this.evts = this.evts.concat(sansDoublons(this.evts, [evt]));
    // Repère d'intégrité de l'agent (par journal) : permet de détecter la disparition de ses dernières saisies.
    // Le compteur ne recule jamais : un poste qui ne voit pas une saisie perdue ne doit pas effacer l'écart.
    if (j.reperesLus[by] === undefined) {
      var lu = await d.lireRepere(j.cle, by);
      j.reperesLus[by] = (lu && lu.n) || 0;
    }
    var n = Math.max(mesUns.length, j.reperesLus[by] || 0) + 1;
    j.reperesLus[by] = n;
    try { await d.ecrireRepere(j.cle, by, { n: n, dernier: evt.id, at: at }); } catch (e) { /* sans conséquence sur la saisie */ }
    this.recalculer();
    // Saisies liées (lots d'un même import rangés dans plusieurs journaux) : annuler l'un annule les autres. Les
    // annulations produites citent l'annulation d'origine (`origine`) : « Rétablir » l'une les rétablit toutes.
    if (type === 'ANNULATION' && data && data.cible && !(options && options.conjointe)) {
      var visee = this.evts.filter(function (x) { return x.id === data.cible; })[0];
      var autres = visee ? saisiesLiees(this.evts, visee).filter(function (x) { return !(this.etat && this.etat.annules[x.id]); }, this) : [];
      for (var k = 0; k < autres.length; k++) await this.enregistrer('ANNULATION', { cible: autres[k].id, motif: data.motif, origine: evt.id, conjointe: true }, undefined, Object.assign({}, options, { conjointe: true }));
    }
    // Réglages qui changent les droits (rôles, services, activation des modules), annulations, imports : clés à jour
    if (v2(this) && !this.formation && (type === 'CONFIG' || type === 'ANNULATION' || type === 'LOT') && this.trousseau[T.PLATEFORME].maitresse) {
      if (type === 'CONFIG' && data && ['messagerie', 'groupes', 'services', 'roles'].indexOf(data.cle) >= 0) await clesMessagerieAJour(this);
      try { await this.appliquerDroits(); } catch (e) { this.erreurDroits = e.message; }
    }
    // Dernière saisie de l'agent (bouton « Annuler » du message de confirmation) : plusieurs saisies rapprochées n'en proposent pas
    if (type !== 'ANNULATION' && !(options && (options.by || options.conjointe || options.journalLot))) {
      var dern = this.derniereSaisie, t0 = Date.now();
      this.derniereSaisie = { evt: evt, le: t0, nb: dern && t0 - dern.le < 3000 ? dern.nb + 1 : 1 };
    }
    return evt;
  };
  /** Faux si la saisie (ou celle que vise une annulation) ne s'annule pas depuis le journal. */
  Session.prototype.annulableAuJournal = function (e) { var evts = this.evts; return !sansAnnulation(e, function (id) { return evts.filter(function (x) { return x.id === id; })[0]; }); };
  Session.prototype.annulableParAuteur = function (e) { return annulableParAuteur(this, e); };

  // ---------------------------------------------------------- Pièces jointes (Messagerie, 0.23.0)
  /**
   * Enregistre un fichier joint dans le journal d'un module (chiffré par sa clé, `pieces/<id>.enc`), avant la saisie
   * qui le cite. Le module ne voit ni la clé ni le dossier : il passe son identifiant et les octets. Retourne l'id.
   */
  Session.prototype.enregistrerPiece = async function (idModuleCible, octets) {
    if (this.apercu) throw new Error('Aperçu de l’affichage d’un rôle : aucune saisie n’est enregistrée.');
    var j = journaux(this).filter(function (x) { return x.nom === idModuleCible; })[0] || (this.formation ? journaux(this)[0] : null);
    if (!j) throw new Error('Vous n’avez pas la clé de ce module : fichier impossible à enregistrer.');
    var id = 'PJ' + C.hex(C.aleatoire(12));
    await (await dossierJournal(this, j, true)).ecrirePiece(j.cle, id, octets);
    return id;
  };
  /** Octets d'un fichier joint (null s'il est introuvable, par exemple supprimé après la durée de conservation). */
  Session.prototype.lirePiece = async function (idModuleCible, id) {
    var j = journaux(this).filter(function (x) { return x.nom === idModuleCible; })[0] || (this.formation ? journaux(this)[0] : null);
    if (!j) throw new Error('Vous n’avez pas la clé de ce module.');
    var d = await dossierJournal(this, j, false);
    return d ? d.lirePiece(j.cle, id) : null;
  };

  // ---------------------------------------------------------- Données personnelles de l'agent (Mes tâches, 0.26.3 et 0.26.5)
  /*
   * Décision du porteur du 11 novembre 2026 (option 1) : la liste est chiffrée par la clé de liste de l'agent (`t-a.<id>`),
   * tenue par le trousseau comme les clés des modules : elle est remise à l'agent seul, survit à la réinitialisation de
   * son mot de passe et à « Tout renouveler ». L'administrateur détient les clés maîtresses : l'application n'ouvre la
   * liste que pour son agent (même garantie que les messages chiffrés, 0.24.0). Format « t2: » ; l'ancien format
   * (0.26.3, clé dérivée de la clé personnelle) reste lu, puis la liste est réenregistrée au nouveau format.
   */
  var FORMAT_LISTE = 't2:';
  function cleListe(s) { var n = s.utilisateur && s.utilisateur.id !== 'secours' ? 't-a.' + s.utilisateur.id : null; return n && s.trousseau && s.trousseau[n] ? { jeu: s.trousseau[n], aad: 'liste:' + n } : null; }
  async function cleAncienne(s, usage) {
    if (!s.utilisateur || !s.privee8 || s.utilisateur.id === 'secours') return null;
    s.clesPerso = s.clesPerso || {};
    var k = 'perso:' + usage + ':' + s.utilisateur.id;
    if (!s.clesPerso[k]) s.clesPerso[k] = await C.cleUsagePersonnel(s.privee8, k);
    return { cle: s.clesPerso[k], aad: k };
  }
  Session.prototype.chiffrerPersonnel = async function (usage, objet) {
    var k = cleListe(this);
    if (!k) throw new Error('Votre clé de liste n’est pas encore créée : elle le sera à la prochaine connexion de l’administrateur.');
    return FORMAT_LISTE + C.b64(await C.chiffrerJSON(k.jeu, objet, k.aad + ':' + usage));
  };
  /** Contenu déchiffré, ou null s'il ne s'ouvre pas (autre agent). `ancien` vrai : à réenregistrer au nouveau format. */
  Session.prototype.dechiffrerPersonnel = async function (usage, texte) {
    try {
      if (String(texte).indexOf(FORMAT_LISTE) === 0) { var k = cleListe(this); return k ? await C.dechiffrerJSON(k.jeu, C.deb64(texte.slice(FORMAT_LISTE.length)), k.aad + ':' + usage) : null; }
      var a = await cleAncienne(this, usage);
      return a ? await C.dechiffrerJSON(a.cle, C.deb64(texte), a.aad) : null;
    } catch (e) { return null; }
  };
  Session.prototype.formatPersonnelAncien = function (texte) { return String(texte || '').indexOf(FORMAT_LISTE) !== 0; };
  Session.prototype.aClePersonnelle = function () { return !!cleListe(this); };

  // ---------------------------------------------------------- Enveloppes pour plusieurs clés (Équipe, 0.27.0)
  /*
   * Coordonnées personnelles : contenu chiffré par une clé aléatoire, emballée pour chaque clé lectrice avec sa partie
   * publique attestée (comme les messages chiffrés) : l'agent écrit sa fiche sans détenir la clé du cadre. `contexte`
   * lie l'enveloppe à son usage (ex. « fiche:<agent> »). Lecture : seulement par une clé que le compte tient de ses
   * droits (`admin` faux : l'administrateur, qui détient techniquement toutes les clés, n'ouvre pas).
   */
  Session.prototype.clesEnveloppeManquantes = function (noms) { return this.clesMessagerieManquantes(noms); };
  Session.prototype.chiffrerEnveloppe = async function (contexte, noms, contenu) {
    var manquantes = this.clesMessagerieManquantes(noms);
    if (manquantes.length) throw new Error('Chiffrement impossible : certaines clés ne sont pas encore créées (elles le seront à la prochaine connexion d’un administrateur).');
    var p = publiquesAttestees(this), k8 = C.aleatoire(32), cles = {};
    for (var i = 0; i < noms.length; i++) {
      var g = this.coffre.cles[noms[i]].courante;
      cles[noms[i]] = { g: g, env: await envelopperGroupe(this, k8, noms[i], g, 'env:' + contexte + ':' + noms[i] + ':' + g) };
    }
    var k = await C.importerCleOctets(k8); k8.fill(0);
    return { cles: cles, ct: C.b64(await C.chiffrerJSON(k, contenu, 'env:' + contexte)) };
  };
  Session.prototype.ouvrirEnveloppe = async function (contexte, chiffre, options) {
    if (!chiffre || !chiffre.cles || !chiffre.ct) return null;
    var s = this, c = this.compteEffectif && this.compteEffectif(), regle = aDroitPour(this), admin = !!(options && options.admin);
    // Administrateur sans service affecté : ses autres rôles (cadre…) valent pour tous les services
    var tousSv = (config(this).services || []).map(function (x) { return x.code; });
    var qui = c ? (admin ? c : Object.assign({}, c, { roles: (c.roles || []).filter(function (r) { return r !== 'ADMIN'; }), services: (c.services || []).length || (c.roles || []).indexOf('ADMIN') < 0 ? c.services : tousSv })) : null;
    var noms = Object.keys(chiffre.cles).filter(function (n) { return s.trousseau && s.trousseau[n] && qui && regle(n, qui); });
    for (var i = 0; i < noms.length; i++) {
      var e = chiffre.cles[noms[i]];
      try {
        var o = await this.trousseau[noms[i]].octetsDe(e.g);
        if (!o) continue;
        var k8 = await ouvrirGroupe(o, noms[i], e.g, e.env, 'env:' + contexte + ':' + noms[i] + ':' + e.g);
        var k = await C.importerCleOctets(k8); k8.fill(0);
        return await C.dechiffrerJSON(k, C.deb64(chiffre.ct), 'env:' + contexte);
      } catch (err) { /* clé suivante */ }
    }
    return null;
  };

  // ---------------------------------------------------------- Messages chiffrés pour leurs seuls destinataires (0.24.0)
  /**
   * Un message chiffré a sa propre clé (aléatoire, gardée en mémoire de la session) : elle chiffre son contenu, ses
   * réponses et ses pièces jointes, et elle est emballée pour chaque clé de destinataire avec la partie publique attestée
   * de sa génération courante (l'auteur n'a pas besoin d'être membre du groupe). Seuls les détenteurs d'une de ces
   * clés l'ouvrent. Le module ne voit ni les clés de droit ni le trousseau.
   */
  function publiquesAttestees(s) { return (s.controle && s.controle.etat && s.controle.etat.publiques) || null; }
  /**
   * Enveloppe pour une clé de destinataire (génération `g` de `nom`) : hybride ECDH + ML-KEM si l'état attesté donne une
   * partie ML-KEM à cette génération (0.100.0), sinon ECDH seul. Une partie ML-KEM attestée mais absente ou différente
   * dans le coffre est refusée : jamais de retour silencieux au chiffrement classique.
   */
  async function envelopperGroupe(s, octets, nom, g, ctx) {
    var p = publiquesAttestees(s), etat = s.controle && s.controle.etat;
    var attendu = etat && etat.kemGroupes && etat.kemGroupes[nom] && etat.kemGroupes[nom][g];
    if (!attendu) return C.envelopper(octets, await C.importerPublique(p[nom][g]), ctx);
    var kp = s.coffre.kemGroupes && s.coffre.kemGroupes[nom] && s.coffre.kemGroupes[nom][g];
    if (!kp || (await A.empreinteKEM(kp)) !== attendu) throw new Error('Partie post-quantique d’une clé de destinataire modifiée hors de l’outil : chiffrement refusé. Prévenez l’administrateur.');
    return C.envelopperHybride(octets, await C.importerPublique(p[nom][g]), kp, ctx);
  }
  /** Ouvre une enveloppe de destinataire avec les octets de la génération : paires ECDH et, si hybride, ML-KEM recalculées. */
  async function ouvrirGroupe(octets, nom, g, env, ctx) {
    var paire = await C.paireDepuisOctets(octets, nom + ':' + g), kem = env && C.estHybride(env.alg) ? await C.paireKEMDepuisOctets(octets, nom + ':' + g) : null;
    try { return await C.ouvrirEnveloppe(env, paire.privee, ctx, kem); } finally { if (kem) kem.prive.fill(0); }
  }
  /** Clés de destinataire absentes (pas encore créées par l'administrateur, ou partie publique pas encore attestée). */
  Session.prototype.clesMessagerieManquantes = function (noms) {
    var p = publiquesAttestees(this), cf = this.coffre || {};
    return (noms || []).filter(function (n) { return !(cf.cles && cf.cles[n] && p && p[n] && p[n][cf.cles[n].courante]); });
  };
  Session.prototype.chiffrerMessage = async function (id, noms, contenu) {
    var manquantes = this.clesMessagerieManquantes(noms);
    if (manquantes.length) throw new Error('Chiffrement impossible : les clés de certains destinataires ne sont pas encore créées (elles le seront à la prochaine connexion d’un administrateur).');
    var p = publiquesAttestees(this), k8 = C.aleatoire(32), cles = {};
    for (var i = 0; i < noms.length; i++) {
      var g = this.coffre.cles[noms[i]].courante;
      cles[noms[i]] = { g: g, env: await envelopperGroupe(this, k8, noms[i], g, 'msg:' + id + ':' + noms[i] + ':' + g) };
    }
    var k = await C.importerCleOctets(k8); k8.fill(0);
    (this.clesMessages = this.clesMessages || {})[id] = k;
    // Sans contenu : clé préparée (pièces jointes chiffrées d'abord), contenu chiffré ensuite par `contenuMessage`
    return contenu === undefined ? { cles: cles } : { cles: cles, ct: C.b64(await C.chiffrerJSON(k, contenu, 'msg:' + id)) };
  };
  // ---------------------------------------------------------- Copie chiffrée de la sauvegarde du DPI (0.154.0)
  /** Partie publique remise au gardien : { g, publique }, tirée de la génération courante de la clé du module Secours du DPI. */
  Session.prototype.cleSauvegardeDpi = async function () {
    var D = SIC.sauvegardeDpi, jeu = this.trousseau && this.trousseau[D.CLE], g = v2(this) && !this.formation && jeu && jeu.courante, o = g ? await jeu.octetsDe(g) : null;
    if (!o) throw new Error('La clé du module Secours du DPI n’est pas encore créée ou remise : activez le module, puis reconnectez-vous.');
    return { g: g, publique: (await D.paire(o, g)).publique };
  };
  /** Ouvre une copie de la sauvegarde du DPI du service `service` ; `titre` : son nom et ses dates seulement. */
  Session.prototype.ouvrirSauvegardeDpi = async function (octets, service, titre) {
    var D = SIC.sauvegardeDpi, e = D.lireEntete(octets || new Uint8Array(0)), jeu = this.trousseau && this.trousseau[D.CLE], o = jeu && jeu.octetsDe ? await jeu.octetsDe(e.g) : null;
    if (e.service !== service) throw new Error('Cette copie appartient à un autre service : elle n’est pas ouverte.');
    if (!o) throw new Error('Copie illisible avec vos clés : elle a été faite pour une clé que vous n’avez pas.');
    return D.ouvrir(octets, (await D.paire(o, e.g)).privee, titre);
  };
  Session.prototype.contenuMessage = async function (id, contenu) {
    var k = this.clesMessages && this.clesMessages[id];
    if (!k) throw new Error('Clé du message absente.');
    return C.b64(await C.chiffrerJSON(k, contenu, 'msg:' + id));
  };
  /** Clés de la messagerie manquantes après la création de comptes ou un changement des groupes (administrateur). */
  async function clesMessagerieAJour(s) {
    if (!MSG() || !SIC.modules || !SIC.modules.obtenir('messagerie') || !s.etat || MSG().options(config(s)).chiffrement === 'desactive') return;
    try { if (v2(s) && !s.formation && attestateur(s) && !bloquantes(s.controle).length) await clesModulesManquantes(s); } catch (e) { /* créées à la prochaine connexion d'un administrateur */ }
  }
  /**
   * Ouvre un message chiffré : contenu (objet, texte…) ou null si l'agent n'a aucune clé de ses destinataires.
   * `options.consultation` : aussi par la clé de consultation de ses services, seulement après une consultation tracée
   * au journal par cet agent. Sans elle, seules les clés que l'agent tient de ses propres droits servent (l'administrateur,
   * qui détient techniquement toutes les clés, n'ouvre ainsi que ce qui lui est adressé).
   */
  Session.prototype.ouvrirMessage = async function (id, chiffre, options) {
    if (!chiffre || !chiffre.cles) return null;
    var s = this, k = this.clesMessages && this.clesMessages[id];
    if (!k) {
      var c = this.compteEffectif && this.compteEffectif(), cfg = config(this), sansAdmin = c ? Object.assign({}, c, { services: MSG() ? MSG().normaliser(c, cfg).services : c.services, roles: (c.roles || []).filter(function (r) { return r !== 'ADMIN'; }) }) : null;
      var st = this.etatModule ? this.etatModule('messagerie') : null, m = st && st.messages && st.messages[id];
      var consult = !!(options && options.consultation && m && (m.consultations || []).some(function (x) { return x.par === s.utilisateur.id; }));
      var regle = aDroitPour(this);
      var noms = Object.keys(chiffre.cles).filter(function (n) { return s.trousseau && s.trousseau[n] && sansAdmin && (/^m-c\./.test(n) ? consult : true) && regle(n, sansAdmin); });
      for (var i = 0; i < noms.length && !k; i++) {
        var e = chiffre.cles[noms[i]], o = await this.trousseau[noms[i]].octetsDe(e.g);
        if (!o) continue;
        try {
          var k8 = await ouvrirGroupe(o, noms[i], e.g, e.env, 'msg:' + id + ':' + noms[i] + ':' + e.g);
          k = await C.importerCleOctets(k8); k8.fill(0);
        } catch (err) { k = null; }
      }
      if (!k) return null;
      (this.clesMessages = this.clesMessages || {})[id] = k;
    }
    return C.dechiffrerJSON(k, C.deb64(chiffre.ct), 'msg:' + id);
  };
  /** Chiffre (ou déchiffre) avec la clé d'un message déjà ouvert : réponses (objet) et pièces jointes (octets). */
  Session.prototype.chiffrerPourMessage = async function (id, valeur, aad) {
    var k = this.clesMessages && this.clesMessages[id];
    if (!k) throw new Error('Message pas encore ouvert : chiffrement impossible.');
    return valeur instanceof Uint8Array ? C.chiffrerOctets(k, valeur, 'msg:' + id + ':' + aad) : C.b64(await C.chiffrerJSON(k, valeur, 'msg:' + id + ':' + aad));
  };
  Session.prototype.dechiffrerPourMessage = async function (id, valeur, aad) {
    var k = this.clesMessages && this.clesMessages[id];
    if (!k) return null;
    return valeur instanceof Uint8Array ? C.dechiffrerOctets(k, valeur, 'msg:' + id + ':' + aad) : C.dechiffrerJSON(k, C.deb64(valeur), 'msg:' + id + ':' + aad);
  };

  // ---------------------------------------------------------- Traçabilité des consultations (lot ANS-3, 0.101.0)
  /*
   * Chaque ouverture du dossier d'un patient est mise en attente (`tracerConsultation`), puis écrite par lots : au plus
   * `LOT_MAX` traces, au plus tard `DELAI_LOT` après la première, et à la déconnexion. Un lot a sa propre clé, emballée
   * pour les clés de lecture des traces (« r-e », « r-c.<service> ») avec leur partie publique attestée : l'agent qui écrit
   * ne relit pas les traces. Le lot est signé comme une saisie et numéroté par agent (repère chiffré par la clé de
   * plateforme) : un lot supprimé hors de l'outil laisse un trou dans la numérotation. Règles : consultations.js.
   */
  var MAX_ATTENTE_CONSULTATIONS = 500;
  // `R` : règles du registre (consultations.js par défaut, connexions.js), qui a son dossier et ses clés de lecture
  function repTraces(R) { return R.DOSSIER || 'consultations'; }
  function aadConsultation(id, R) { return repTraces(R) + ':' + id; }
  function aadConsultationCle(id, nom, g, R) { return repTraces(R) + ':' + id + ':' + nom + ':' + g; }
  async function ecrireLotConsultations(s, mois, traces, by, R) {
    R = R || CS();
    var rep = repTraces(R), noms = R.clesPour(traces).filter(function (n) { return !s.clesMessagerieManquantes([n]).length; });
    if (!noms.length) throw new Error('Les clés de lecture des traces ne sont pas encore créées (elles le seront à la prochaine connexion d’un administrateur).');
    var d = dossierActif(s), reps = await d.lireReperesConsultations(s.cle, rep), dernier = (s.derniersLotsConsultations = s.derniersLotsConsultations || {}), deja = (dernier[rep] = dernier[rep] || {});
    var n = Math.max(reps[by] || 0, deja[by] || 0) + 1, id = R.nomFichier(by, n, C.hex(C.aleatoire(6))).replace(/\.json$/, '');
    var k8 = C.aleatoire(32), cles = {};
    try {
      for (var i = 0; i < noms.length; i++) {
        var g = s.coffre.cles[noms[i]].courante;
        cles[noms[i]] = { g: g, env: await envelopperGroupe(s, k8, noms[i], g, aadConsultationCle(id, noms[i], g, R)) };
      }
      var k = await C.importerCleOctets(k8);
    } finally { k8.fill(0); }
    var objet = { v: 1, id: id, by: by, at: new Date().toISOString(), n: n, mois: mois, cles: cles, ct: C.b64(await C.chiffrerJSON(k, { traces: traces }, aadConsultation(id, R))) };
    await signerSaisie(s, objet);
    await d.ecrireConsultation(mois, id + '.json', objet, rep);
    deja[by] = n;
    try { await d.ecrireRepereConsultations(s.cle, by, { n: n, at: objet.at }, rep); } catch (e) { /* le numéro du lot suffit */ }
    return traces.length;
  }
  /**
   * Met en attente la trace d'une consultation : { ecran, patient, service, hors, detail } (consultations.js). Sans effet
   * si la fonction est désactivée, si l'écran n'est pas tracé, en mode formation ou sur un coffre version 1.
   */
  Session.prototype.tracerConsultation = function (x) {
    var s = this;
    if (!CS() || !this.utilisateur || this.formation || !v2(this) || !this.etat || !CS().aTracer(config(this), x && x.ecran)) return false;
    var t = CS().trace(x, Date.now());
    if (!t) return false;
    var l = this.consultationsEnAttente = this.consultationsEnAttente || [];
    l.push(t);
    if (l.length > MAX_ATTENTE_CONSULTATIONS) l.splice(0, l.length - MAX_ATTENTE_CONSULTATIONS);
    if (l.length >= CS().LOT_MAX) this.ecrireConsultations().catch(function () { /* nouvel essai au lot suivant */ });
    else if (!this.minuteurConsultations) {
      this.minuteurConsultations = setTimeout(function () { s.minuteurConsultations = null; s.ecrireConsultations().catch(function () { /* nouvel essai */ }); }, CS().DELAI_LOT);
      if (this.minuteurConsultations && this.minuteurConsultations.unref) this.minuteurConsultations.unref();
    }
    return true;
  };
  /** Écrit les traces en attente (à la déconnexion, à la fin du délai). Retourne le nombre de traces écrites. */
  Session.prototype.ecrireConsultations = async function () {
    if (this.minuteurConsultations) { clearTimeout(this.minuteurConsultations); this.minuteurConsultations = null; }
    if (this.ecritureConsultations) { try { await this.ecritureConsultations; } catch (e) { /* lot précédent */ } }
    var attente = this.consultationsEnAttente || [], s = this, by = idSignature(this);
    if (!attente.length || !CS() || !by || !v2(this) || this.formation) return 0;
    this.consultationsEnAttente = [];
    this.ecritureConsultations = (async function () {
      var groupes = CS().parMois(attente), reste = [], n = 0, erreur = null;
      for (var mois in groupes) {
        try { n += await ecrireLotConsultations(s, mois, groupes[mois], by); }
        catch (e) { reste = reste.concat(groupes[mois]); erreur = e; }
      }
      if (reste.length) s.consultationsEnAttente = reste.concat(s.consultationsEnAttente || []).slice(-MAX_ATTENTE_CONSULTATIONS);
      if (erreur && !n) throw erreur;
      return n;
    })();
    try { return await this.ecritureConsultations; } finally { this.ecritureConsultations = null; }
  };
  /**
   * Traces lisibles par la session de `du` à `au` (« AAAA-MM ») : { traces: [{ …trace, agent, verifie }], mois,
   * illisibles (fichiers abîmés), nonVerifiees (signature fausse ou absente sous exigence), ecarts (lots manquants) }.
   * Les clés servent selon les droits du compte (l'administrateur les détient toutes).
   */
  Session.prototype.lireConsultations = function (du, au) { return lireTraces(this, du, au, CS()); };
  async function lireTraces(s, du, au, R) {
    var res = { traces: [], mois: [], illisibles: 0, nonVerifiees: 0, ecarts: [] };
    if (!R || !s.utilisateur || !v2(s) || s.formation) return res;
    var rep = repTraces(R), d = dossierActif(s), c = s.compteEffectif && s.compteEffectif(), regle = aDroitPour(s);
    var tous = await d.moisConsultations(rep), lots = [], etab = !!(c && s.trousseau && s.trousseau[R.CLE_ETAB] && regle(R.CLE_ETAB, c));
    function lisible(sv) { var n = R.cleService(sv); return etab || (!!sv && !!c && !!s.trousseau && !!s.trousseau[n] && regle(n, c)); }
    res.mois = R.moisEntre(du, au).filter(function (m) { return tous.indexOf(m) >= 0; });
    var ctx = SG() && s.coffre ? (await contexteSignatures(s)).ctx : null;
    for (var i = 0; i < res.mois.length; i++) {
      var fichiers = await d.lireConsultations(res.mois[i], rep);
      for (var j = 0; j < fichiers.length; j++) {
        var f = fichiers[j], o = f.objet, ln = R.lireNom(f.nom);
        if (ln) lots.push(ln);
        if (!o || !o.cles || typeof o.ct !== 'string' || typeof o.id !== 'string') { res.illisibles++; continue; }
        var noms = Object.keys(o.cles).filter(function (n) { return R.estCle(n) && s.trousseau && s.trousseau[n] && c && regle(n, c); }), contenu = null;
        for (var k = 0; k < noms.length && !contenu; k++) {
          try {
            var e = o.cles[noms[k]], oc = await s.trousseau[noms[k]].octetsDe(e.g);
            if (!oc) continue;
            var k8 = await ouvrirGroupe(oc, noms[k], e.g, e.env, aadConsultationCle(o.id, noms[k], e.g, R)), cle = await C.importerCleOctets(k8);
            k8.fill(0);
            contenu = await C.dechiffrerJSON(cle, C.deb64(o.ct), aadConsultation(o.id, R));
          } catch (err) { contenu = null; }
        }
        if (!contenu) continue;
        var verifie = ctx ? await SG().verifierSaisie(o, ctx) : 'ancienne';
        if (['ok', 'provisoire', 'ancienne'].indexOf(verifie) < 0) res.nonVerifiees++;
        // Un lot peut concerner plusieurs services : seules les traces des services du lecteur sont gardées
        (contenu.traces || []).forEach(function (t) { var x = R.trace(t); if (x && (x.services ? etab || x.services.some(lisible) : lisible(x.service))) res.traces.push(Object.assign(x, { agent: o.by, verifie: verifie })); });
      }
    }
    var reps = await d.lireReperesConsultations(s.cle, rep), surs = {};
    Object.keys(reps).forEach(function (a) { surs[a.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60)] = reps[a]; });
    res.ecarts = R.ecarts(lots, surs, res.mois.length === tous.length);
    return res;
  }
  /** Mois de traces échus (durée de conservation réglée), à purger. */
  Session.prototype.consultationsAPurger = async function () {
    if (!CS() || !this.etat) return [];
    return CS().moisAPurger(await dossierActif(this).moisConsultations(), Date.now(), CS().options(config(this)).conservationAns);
  };
  /** Purge des traces échues (administrateur) ; la purge est elle-même tracée. Retourne les mois supprimés. */
  Session.prototype.purgerConsultations = async function () {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var mois = await this.consultationsAPurger();
    for (var i = 0; i < mois.length; i++) await this.dossier.supprimerMoisConsultations(mois[i]);
    if (mois.length && this.tracerConsultation({ ecran: 'purge', detail: 'mois supprimés : ' + mois.join(', ') })) { try { await this.ecrireConsultations(); } catch (e) { /* trace écrite plus tard */ } }
    return mois;
  };
  // ---------------------------------------------------------- Historique des connexions (0.158.0, connexions.js)
  /**
   * Inscrit la connexion de l'agent. `x` : { poste, nom, mode, version }. Sans effet si la fonction est désactivée, en mode
   * formation ou en démonstration. Retourne vrai si elle est écrite ; la connexion n'est jamais empêchée par son inscription.
   */
  Session.prototype.tracerConnexion = async function (x) {
    var R = CX(), by = idSignature(this);
    if (!R || !by || this.formation || !v2(this) || !this.etat || !R.actif(config(this)) || this.dossier.mode === 'demo') return false;
    var t = R.trace(Object.assign({}, x, { quoi: 'debut', at: '', session: C.hex(C.aleatoire(8)), services: by === T.SECOURS ? [] : this.utilisateur.services || [] }), Date.now());
    if (!t) return false;
    await ecrireLotConsultations(this, R.moisDe(t.at), [t], by, R);
    this.connexionTracee = t;
    return true;
  };
  /** Heure de fin, seulement si l'établissement la garde ; à appeler avant le verrouillage, qui efface les clés. */
  Session.prototype.tracerDeconnexion = async function () {
    var R = CX(), t = this.connexionTracee, by = idSignature(this);
    this.connexionTracee = null;
    if (!R || !t || !by || this.formation || !this.etat || !R.actif(config(this)) || !R.options(config(this)).fin) return false;
    var f = R.trace(Object.assign({}, t, { quoi: 'fin', at: '' }), Date.now());
    await ecrireLotConsultations(this, R.moisDe(f.at), [f], by, R);
    return true;
  };
  Session.prototype.lireConnexions = function (du, au) { return lireTraces(this, du, au, CX()); };
  Session.prototype.connexionsAPurger = async function () {
    return CX() && this.etat ? CX().moisAPurger(await dossierActif(this).moisConsultations(CX().DOSSIER), Date.now(), CX().options(config(this)).conservationMois) : [];
  };
  /** Supprime les connexions échues (administrateur, données réelles) ; inscrit au journal. Retourne les mois supprimés. */
  Session.prototype.purgerConnexions = async function () {
    if (!gardien(this)) throw new Error('Réservé à un administrateur, sur les données réelles.');
    var mois = await this.connexionsAPurger();
    for (var i = 0; i < mois.length; i++) await this.dossier.supprimerMoisConsultations(mois[i], CX().DOSSIER);
    if (mois.length) { try { await this.tracer('CONNEXIONS_PURGE', { libelle: 'Historique des connexions : mois échus supprimés (' + mois.join(', ') + ')' }); } catch (e) { /* trace facultative */ } }
    return mois;
  };
  /** Démonstration : connexions fictives ([{ by, traces }]), signées par l'administrateur. */
  Session.prototype.ecrireConnexionsFictives = async function (lots) {
    var R = CX();
    if (!R || !this.dossier || this.dossier.mode !== 'demo' || !attestateur(this)) return 0;
    var n = 0;
    for (var i = 0; i < (lots || []).length; i++) {
      var g = R.parMois(lots[i].traces.map(function (t) { return R.trace(t); }).filter(Boolean));
      for (var m in g) n += await ecrireLotConsultations(this, m, g[m], lots[i].by, R);
    }
    return n;
  };
  /** Démonstration : lots fictifs écrits au nom d'agents fictifs ([{ by, traces }]), signés par l'administrateur. */
  Session.prototype.ecrireConsultationsFictives = async function (lots) {
    if (!CS() || !this.dossier || this.dossier.mode !== 'demo' || !attestateur(this)) return 0;
    var n = 0;
    for (var i = 0; i < (lots || []).length; i++) {
      var ts = (lots[i].traces || []).map(function (t) { return CS().trace(t); }).filter(Boolean), g = CS().parMois(ts);
      for (var m in g) n += await ecrireLotConsultations(this, m, g[m], lots[i].by);
    }
    return n;
  };

  // ---------------------------------------------------------- Documents : une clé par document (0.34.0)
  /*
   * La clé d'un document (aléatoire, une par génération) est emballée pour chaque clé de partage avec la partie publique
   * attestée de sa génération courante, dans le fichier de clés du document (`documents-cles/`). Un retrait de partage
   * crée une génération nouvelle et retire les emballages des clés retirées ; l'effacement détruit le fichier. Le module
   * ne voit que des contenus chiffrés et l'identifiant du document.
   */
  function aadDoc(id, nom, g, gen) { return 'doc:' + id + ':' + nom + ':' + g + ':' + gen; }
  async function emballerDoc(s, id, gen, k8, noms) {
    var p = publiquesAttestees(s), cles = {};
    for (var i = 0; i < noms.length; i++) {
      var g = s.coffre.cles[noms[i]].courante;
      cles[noms[i]] = { g: g, env: await envelopperGroupe(s, k8, noms[i], g, aadDoc(id, noms[i], g, gen)) };
    }
    return cles;
  }
  /** Clés de partage absentes (pas encore créées par l'administrateur) : le document ne peut pas leur être partagé. */
  Session.prototype.clesDocumentManquantes = function (noms) { return this.clesMessagerieManquantes(noms); };
  /** Crée la clé d'un nouveau document, emballée pour `noms` (clés de partage disponibles). */
  Session.prototype.creerCleDocument = async function (id, noms) {
    var ok = noms.filter(function (n) { return !this.clesMessagerieManquantes([n]).length; }, this);
    if (!ok.length) throw new Error('Votre clé de documents n’est pas encore créée : elle le sera à la prochaine connexion d’un administrateur.');
    var k8 = C.aleatoire(32), fichier = { id: id, v: 1, courante: 1, gens: { 1: await emballerDoc(this, id, 1, k8, ok) } };
    await dossierActif(this).ecrireClesDocument(id, fichier);
    var k = await C.importerCleOctets(k8, true); k8.fill(0);
    ((this.clesDocuments = this.clesDocuments || {})[id] = {})[1] = k;
    return { cles: ok, absentes: noms.filter(function (n) { return ok.indexOf(n) < 0; }) };
  };
  /** Clé d'une génération d'un document (null : l'agent n'a aucune des clés de partage). */
  Session.prototype.cleDocument = async function (id, gen) {
    var cache = (this.clesDocuments = this.clesDocuments || {})[id] || (this.clesDocuments[id] = {});
    if (cache[gen]) return cache[gen];
    var f = await dossierActif(this).lireClesDocument(id), e = f && f.gens && f.gens[gen];
    if (!e) return null;
    var s = this, c = this.compteEffectif && this.compteEffectif(), regle = aDroitPour(this), moi = 'k-a.' + (c && c.id);
    // Administrateur : seulement ce qui lui est partagé (comme la messagerie), pas toutes les clés qu'il détient
    var sansAdmin = c ? Object.assign({}, c, { roles: (c.roles || []).filter(function (r) { return r !== 'ADMIN'; }) }) : null;
    var noms = Object.keys(e).filter(function (n) { return s.trousseau && s.trousseau[n] && (n === moi || (sansAdmin && regle(n, sansAdmin))); });
    for (var i = 0; i < noms.length; i++) {
      try {
        var o = await this.trousseau[noms[i]].octetsDe(e[noms[i]].g);
        if (!o) continue;
        var k8 = await ouvrirGroupe(o, noms[i], e[noms[i]].g, e[noms[i]].env, aadDoc(id, noms[i], e[noms[i]].g, gen));
        var k = await C.importerCleOctets(k8, true); k8.fill(0);
        cache[gen] = k; cache.courante = f.courante;
        return k;
      } catch (err) { /* clé suivante */ }
    }
    return null;
  };
  /**
   * Transfert de la gestion d'un document dont l'auteur n'a plus de compte actif (0.34.1, session de l'administrateur) :
   * la clé de chaque génération est ouverte par une clé que l'administrateur détient (sans être gardée en mémoire), puis
   * emballée pour les clés d'agent des destinataires (`noms`, ex. « k-a.<cadre> »).
   */
  Session.prototype.transfererCleDocument = async function (id, noms) {
    var s = this, c = this.compteEffectif && this.compteEffectif();
    if (!c || (c.roles || []).indexOf('ADMIN') < 0) throw new Error('Transfert réservé à l’administrateur.');
    var d = dossierActif(this), f = await d.lireClesDocument(id);
    if (!f) throw new Error('Clés du document introuvables.');
    var ok = noms.filter(function (n) { return !s.clesMessagerieManquantes([n]).length; }), gens = Object.keys(f.gens);
    for (var i = 0; i < gens.length; i++) {
      var gen = gens[i], e = f.gens[gen], k8 = null, ns = Object.keys(e).filter(function (n) { return s.trousseau && s.trousseau[n]; });
      for (var j = 0; j < ns.length && !k8; j++) {
        try {
          var o = await this.trousseau[ns[j]].octetsDe(e[ns[j]].g);
          if (!o) continue;
          k8 = await ouvrirGroupe(o, ns[j], e[ns[j]].g, e[ns[j]].env, aadDoc(id, ns[j], e[ns[j]].g, gen));
        } catch (err) { k8 = null; }
      }
      if (!k8) throw new Error('Clé du document illisible : transfert impossible.');
      var aj = ok.filter(function (n) { return !e[n]; });
      if (aj.length) Object.assign(e, await emballerDoc(this, id, gen, k8, aj));
      k8.fill(0);
    }
    await d.ecrireClesDocument(id, f);
    return { cles: ok, absentes: noms.filter(function (n) { return ok.indexOf(n) < 0; }) };
  };
  /** Génération courante du fichier de clés d'un document. */
  Session.prototype.generationDocument = async function (id) {
    var c = this.clesDocuments && this.clesDocuments[id];
    if (c && c.courante) return c.courante;
    var f = await dossierActif(this).lireClesDocument(id);
    return f ? f.courante : null;
  };
  Session.prototype.chiffrerDocument = async function (id, objet) {
    var g = await this.generationDocument(id), k = g && await this.cleDocument(id, g);
    if (!k) throw new Error('Clé du document indisponible : enregistrement impossible.');
    return { g: g, ct: C.b64(await C.chiffrerJSON(k, objet, 'docv:' + id + ':' + g)) };
  };
  Session.prototype.dechiffrerDocument = async function (id, g, ct) {
    if (!ct) return null;
    var k = await this.cleDocument(id, g);
    if (!k) return null;
    try { return await C.dechiffrerJSON(k, C.deb64(ct), 'docv:' + id + ':' + g); } catch (e) { return null; }
  };
  /** Image d'un document (0.42.0) : chiffrée par la clé du document, données additionnelles propres aux images. */
  Session.prototype.chiffrerImageDocument = async function (id, imageId, objet) {
    var g = await this.generationDocument(id), k = g && await this.cleDocument(id, g);
    if (!k) throw new Error('Clé du document indisponible : image non enregistrée.');
    return { g: g, ct: C.b64(await C.chiffrerJSON(k, objet, 'doci:' + id + ':' + imageId + ':' + g)) };
  };
  Session.prototype.dechiffrerImageDocument = async function (id, imageId, g, ct) {
    if (!ct) return null;
    var k = await this.cleDocument(id, g);
    if (!k) return null;
    try { return await C.dechiffrerJSON(k, C.deb64(ct), 'doci:' + id + ':' + imageId + ':' + g); } catch (e) { return null; }
  };
  /**
   * Fichier joint d'un document (23 novembre 2026) : octets chiffrés par la clé du document (génération courante), puis
   * rangés avec les pièces du module (double chiffrement : clé du document, clé du module). Données additionnelles
   * propres aux fichiers ; renvoie { g, octets }.
   */
  Session.prototype.chiffrerFichierDocument = async function (id, octets) {
    var g = await this.generationDocument(id), k = g && await this.cleDocument(id, g);
    if (!k) throw new Error('Clé du document indisponible : fichier non enregistré.');
    return { g: g, octets: await C.chiffrerOctets(k, octets, 'docf:' + id + ':' + g) };
  };
  Session.prototype.dechiffrerFichierDocument = async function (id, g, octets) {
    if (!octets) return null;
    var k = await this.cleDocument(id, g);
    if (!k) return null;
    try { return await C.dechiffrerOctets(k, octets, 'docf:' + id + ':' + g); } catch (e) { return null; }
  };
  /**
   * Nouveau partage d'un document : les clés ajoutées reçoivent toutes les générations (historique lisible) ; un retrait
   * (`retrait`) retire les emballages des clés retirées et crée une génération nouvelle pour la suite.
   */
  Session.prototype.partagerCleDocument = async function (id, noms, retrait) {
    var d = dossierActif(this), f = await d.lireClesDocument(id);
    if (!f) throw new Error('Clés du document introuvables.');
    var ok = noms.filter(function (n) { return !this.clesMessagerieManquantes([n]).length; }, this), gens = Object.keys(f.gens);
    for (var i = 0; i < gens.length; i++) {
      var gen = gens[i], k = await this.cleDocument(id, gen);
      if (!k) throw new Error('Vous n’avez pas toutes les clés de ce document : partage impossible.');
      var k8 = new Uint8Array(await crypto.subtle.exportKey('raw', k)), e = f.gens[gen];
      if (retrait) Object.keys(e).forEach(function (n) { if (ok.indexOf(n) < 0) delete e[n]; });
      var aj = ok.filter(function (n) { return !e[n]; });
      if (aj.length) Object.assign(e, await emballerDoc(this, id, gen, k8, aj));
      k8.fill(0);
    }
    if (retrait) {
      var ng = Math.max.apply(null, gens.map(Number)) + 1, n8 = C.aleatoire(32);
      f.gens[ng] = await emballerDoc(this, id, ng, n8, ok); f.courante = ng;
      var kn = await C.importerCleOctets(n8, true); n8.fill(0);
      ((this.clesDocuments = this.clesDocuments || {})[id] = this.clesDocuments[id] || {})[ng] = kn;
      this.clesDocuments[id].courante = ng;
    }
    await d.ecrireClesDocument(id, f);
    return { cles: ok, absentes: noms.filter(function (n) { return ok.indexOf(n) < 0; }), generation: f.courante };
  };
  /**
   * Présence sur un document ouvert (0.37.0) : { agent, nom, modifie (édition), le }, chiffrée par la clé du document ;
   * les présences de plus de 45 secondes sont ignorées (poste fermé sans retrait).
   */
  Session.prototype.signalerPresence = async function (id, info) {
    var c = this.compteEffectif(), g = await this.generationDocument(id), k = g && await this.cleDocument(id, g);
    if (!c || !k) return;
    var o = { nom: c.nom, modifie: !!(info && info.modifie), le: new Date().toISOString() };
    await dossierActif(this).ecrirePresence(id, c.id, { g: g, ct: C.b64(await C.chiffrerJSON(k, o, 'docp:' + id + ':' + c.id + ':' + g)) });
  };
  Session.prototype.presencesDocument = async function (id) {
    var s = this, c = this.compteEffectif(), l = await dossierActif(this).lirePresences(id), res = [];
    for (var i = 0; i < l.length; i++) {
      var x = l[i]; if (c && x.agent === c.id) continue;
      try {
        var k = await s.cleDocument(id, x.objet.g); if (!k) continue;
        var o = await C.dechiffrerJSON(k, C.deb64(x.objet.ct), 'docp:' + id + ':' + x.agent + ':' + x.objet.g);
        if (Date.now() - Date.parse(o.le) < 45000) res.push({ agent: x.agent, nom: o.nom, modifie: !!o.modifie, le: o.le });
      } catch (e) { /* présence illisible : ignorée */ }
    }
    return res;
  };
  Session.prototype.retirerPresence = function (id) { var c = this.compteEffectif(); return c ? dossierActif(this).retirerPresence(id, c.id) : Promise.resolve(); };
  /** Effacement définitif : destruction du fichier de clés (les versions du journal deviennent illisibles). */
  Session.prototype.effacerCleDocument = async function (id) {
    await dossierActif(this).effacerClesDocument(id);
    if (this.clesDocuments) delete this.clesDocuments[id];
  };

  // ---------------------------------------------------------- Exports
  /**
   * Enregistre un export (PDF, CSV) dans le dossier des exports du jeu de données actif (réglage
   * `config.exports.dossier`, « exports » par défaut), sous-dossier `categorie`. Tracé au journal
   * (nom du fichier) sauf `options.sansTrace` (export déjà tracé par ailleurs). Retourne le chemin relatif.
   */
  Session.prototype.exporter = async function (categorie, nom, octets, options) {
    var d = dossierActif(this), dossier = X.dossierExports(config(this)), CSV = socle('csv', './csv.js');
    if (CSV && /\.csv$/i.test(nom)) octets = CSV.neutraliserOctets(octets);   // injection de formule (constat S7)
    var chemin = await d.ecrireExport(dossier, [X.dossierExportService(options && options.service), categorie], nom, octets);
    if (!(options && options.sansTrace)) { try { await this.tracer('EXPORT', { libelle: chemin }); } catch (e) { /* sans conséquence sur l'export */ } }
    return chemin;
  };
  Session.prototype.listerExports = function () {
    return dossierActif(this).listerExports(X.dossierExports(config(this)));
  };
  Session.prototype.lireExport = function (chemin) { return dossierActif(this).lireExport(chemin); };

  /**
   * Purge des exports selon la durée de conservation réglée par l'administrateur (`config.exports.conservationJours`).
   * `options.simulation` : liste seulement. Sinon supprime les fichiers trop anciens et trace la purge au journal
   * (règle de l'établissement appliquée à la connexion de n'importe quel agent, ou par l'administrateur).
   * Retourne la liste des fichiers concernés.
   */
  Session.prototype.purgerExports = async function (options) {
    var cfg = config(this), o = X.optionsExports(cfg);
    var maintenant = (options && options.maintenant) || Date.now();
    var jours = options && options.conservationJours !== undefined ? options.conservationJours : o.conservationJours;
    var cibles = X.exportsAPurger(await this.listerExports(), jours, maintenant);
    if ((options && options.simulation) || !cibles.length) return cibles;
    var d = dossierActif(this), faits = [];
    for (var i = 0; i < cibles.length; i++) { try { await d.supprimerExport(cibles[i].chemin); faits.push(cibles[i]); } catch (e) { /* fichier déjà supprimé ou verrouillé */ } }
    if (faits.length) await this.tracer('PURGE_EXPORTS', { libelle: faits.length + ' fichier(s) de plus de ' + jours + ' jours supprimé(s) du dossier « ' + o.dossier + ' »' });
    return faits;
  };
  Session.prototype.supprimerExport = async function (chemin) {
    if (!this.peut('CONFIG')) throw new Error('Réservé à l’administrateur.');
    await dossierActif(this).supprimerExport(chemin);
    await this.tracer('EXPORT_SUPPRIME', { libelle: chemin });
  };

  // ---------------------------------------------------------- Préférences de l'agent
  /**
   * Préférences d'affichage de l'agent connecté (thème clair ou sombre…), rangées avec les données réelles
   * (même en mode formation) : elles le suivent d'un poste à l'autre. Rien n'est écrit au journal.
   */
  Session.prototype.lirePreferences = async function () {
    if (!this.utilisateur || !this.cle) return {};
    this.preferences = await this.dossier.lirePreferences(this.cle, this.utilisateur.id);
    return this.preferences;
  };

  Session.prototype.enregistrerPreference = async function (cle, valeur) {
    if (!this.utilisateur || !this.cle) return;
    var p = Object.assign({}, this.preferences || await this.dossier.lirePreferences(this.cle, this.utilisateur.id));
    p[cle] = valeur; p.modifieLe = new Date().toISOString();
    await this.dossier.ecrirePreferences(this.cle, this.utilisateur.id, p);
    this.preferences = p;
  };

  // ---------------------------------------------------------- Intégrité et copies
  /**
   * Contrôle d'intégrité du jeu de données actif : repères des agents (nombre de saisies et dernière
   * saisie attendus), saisies chargées qui ne sont plus sur le partage, fichiers illisibles, maillons
   * manquants du chaînage. Les anomalies dont l'administrateur a pris acte sont écartées (N.filtrerIntegrite).
   * Retourne { verifieLe, reperes: [], disparus: [], illisibles, fichiersIllisibles: [], manquants,
   * listeManquants: [], acquis }.
   */
  Session.prototype.verifierIntegrite = async function () {
    await finLecture(this);
    var s = this, js = journaux(this), etat = this.etat || { manquants: [], manquantsAcquis: [] }, voulues = await absencesVoulues(this);
    var journalDe = {};
    js.forEach(function (j) { j.evts.forEach(function (e) { journalDe[e.id] = j.nom; }); });
    var res = { verifieLe: Date.now(), reperes: [], disparus: [],
      fichiersIllisibles: this.rejetes.map(function (r) { return { nom: r.nom, journal: r.journal, chemin: prefixeJournal(s, r.journal) + (r.chemin || N.cheminEvenement(r.nom)), raison: r.raison || '', taille: r.taille }; }),
      listeManquants: this.manquantsReels().map(function (x) { return { id: x.manque, chemin: prefixeJournal(s, journalDe[x.evt]) + N.cheminEvenement(x.manque + '.enc'), by: x.by, suivant: x.evt }; }),
      manquantsAcquis: (etat.manquantsAcquis || []).length };
    res.manquants = res.listeManquants.length;
    // Contrôle journal par journal : repères des agents et fichiers chargés encore présents sur le partage
    for (var k = 0; k < js.length; k++) {
      var j = js[k], d = await dossierJournal(this, j, false);
      if (!d) continue;
      var ids = {};
      j.evts.forEach(function (e) { ids[e.id] = e.by; });
      (await d.lireReperes(j.cle)).forEach(function (r) {
        var cle = js.length > 1 ? j.nom : undefined;
        if (r.illisible) { res.reperes.push({ journal: cle, agent: r.agent, illisible: true }); return; }
        j.reperesLus[r.agent] = Math.max(j.reperesLus[r.agent] || 0, r.n || 0);
        var n = j.evts.filter(function (e) { return e.by === r.agent; }).length, hors = voulues && voulues.ids.has(r.dernier);
        if (voulues) n += voulues.parAgent[j.nom + '|' + r.agent] || 0;
        if ((!ids[r.dernier] && !hors) || n < r.n) res.reperes.push({ journal: cle, agent: r.agent, attendu: r.n, present: n, dernier: r.dernier, dernierManquant: !ids[r.dernier], dernierLe: r.at });
      });
      var surPartage = await d.nomsEvenements();
      j.connus.forEach(function (nom) { if (!surPartage.has(nom) && !(voulues && voulues.ids.has(nom.replace(/\.enc$/, '')))) res.disparus.push(nom); });
    }
    res = N.filtrerIntegrite(res, etat.integrite);
    this.integrite = res;
    return res;
  };

  /** Vrai si le dernier contrôle a relevé une anomalie non prise en compte. */
  Session.prototype.anomaliesIntegrite = function () {
    var r = this.integrite;
    return !!r && !!(r.reperes.length || r.disparus.length || r.illisibles || r.manquants);
  };

  /**
   * Répare le dossier des données réelles depuis une copie de sauvegarde complète : seuls les fichiers
   * absents ou illisibles sont remis, après vérification qu'ils s'ouvrent avec la clé actuelle ;
   * les fichiers illisibles remplacés passent en quarantaine. Relit le dossier, refait le contrôle,
   * trace l'opération au journal. Retourne le rapport de store.reparerDepuisCopie.
   */
  Session.prototype.reparerDepuisCopie = async function (copie) {
    if (this.formation) throw new Error('Réparation possible seulement sur les données réelles (quittez le mode formation).');
    if (!this.peut('INTEGRITE')) throw new Error('Réservé à l’administrateur.');
    var jeux = journaux(this).map(function (j) { return j.cle; }), illisibles = new Set(this.rejetes.map(function (r) { return r.nom; }));
    var rapport = await this.dossier.reparerDepuisCopie(copie, illisibles, async function (nom, octets) {
      for (var i = 0; i < jeux.length; i++) {   // saisie du socle ou du module : vérifiée avec la clé actuelle
        try { var e = await C.dechiffrerJSON(jeux[i], octets, 'evt:' + nom); if (e && e.id + '.enc' === nom) return true; } catch (err) { /* autre clé */ }
      }
      return false;
    }, await filtreEffacements(this));
    var charges = {};
    this.evts.forEach(function (e) { charges[e.id + '.enc'] = true; });
    var remis = new Set(rapport.remis.map(function (c) { return c.split('/').pop(); }));
    journaux(this).forEach(function (j) {
      remis.forEach(function (nom) { if (!charges[nom]) j.connus.delete(nom); });
      j.rejetes = j.rejetes.filter(function (r) { return !remis.has(r.nom); });
    });
    this.rejetes = this.rejetes.filter(function (r) { return !remis.has(r.nom); });
    if (rapport.remis.length || rapport.invalides.length) await this.tracer('REPARATION', { libelle: rapport.remis.length + ' fichier(s) remis depuis la copie du ' + (copie.creeLe ? copie.creeLe.slice(0, 10) : '?') + (rapport.invalides.length ? ', ' + rapport.invalides.length + ' refusé(s)' : '') });
    await this.synchroniser();
    await this.verifierIntegrite();
    return rapport;
  };

  /** Met en quarantaine les fichiers illisibles désignés (noms), tracé au journal. Retourne les chemins de destination. */
  Session.prototype.mettreEnQuarantaine = async function (noms) {
    if (!this.peut('INTEGRITE')) throw new Error('Réservé à l’administrateur.');
    var voulus = new Set(noms), faits = [], s = this, js = journaux(this);
    for (var i = 0; i < this.rejetes.length; i++) {
      var r = this.rejetes[i];
      if (!voulus.has(r.nom)) continue;
      var j = js.filter(function (x) { return x.nom === r.journal; })[0] || js[js.length - 1];
      var d = await dossierJournal(this, j, false);
      faits.push({ nom: r.nom, vers: prefixeJournal(this, j.nom) + await d.mettreEnQuarantaine(r.chemin || N.cheminEvenement(r.nom)) });
    }
    var ecartes = new Set(faits.map(function (f) { return f.nom; }));
    this.rejetes = this.rejetes.filter(function (r) { return !ecartes.has(r.nom); });
    js.forEach(function (j) {   // jamais chargés : ne pas les signaler comme disparus
      j.rejetes = j.rejetes.filter(function (r) { return !ecartes.has(r.nom); });
      ecartes.forEach(function (nom) { j.connus.delete(nom); });
    });
    if (faits.length) await this.tracer('QUARANTAINE', { libelle: faits.length + ' fichier(s) illisible(s) mis en quarantaine : ' + faits.map(function (f) { return f.nom; }).join(', ') });
    await s.verifierIntegrite();
    return faits;
  };


  // ---------------------------------------------------------- Effacement des données échues (lot ANS-5, 0.103.0)
  /*
   * Décisions du porteur du 13 décembre 2026 (règles : conservation.js). Les fichiers des saisies des patients échus sont
   * supprimés du partage, après une archive chiffrée ; la suppression est déclarée par une prise d'acte d'intégrité
   * (saisie INTEGRITE marquée `effacement` : saisies, empreintes, repères des agents) et par une marque en clair
   * (effacements/<id>.json) que le dossier de secours, la réparation et la restauration respectent.
   */
  /** Saisies que la session ne doit plus garder en mémoire : effacées (prises d'acte), lots remplacés par une réécriture. */
  // `ctx` (contexte de signature, null sans signature) : seul un administrateur attesté efface (0.165.0) ; sans ce contrôle,
  // la saisie signée d'un agent sans ce droit aurait fait disparaître de l'écran de tous une saisie toujours présente
  function idsEffaces(evts, ctx) {
    var r = {};
    evts.forEach(function (e) {
      var d = e.data || {};
      if ((e.type !== 'INTEGRITE' && e.type !== 'LOT') || (ctx && ctx.attestees && ctx.admins.indexOf(e.sg || e.by) < 0)) return;
      if (e.type === 'INTEGRITE' && d.effacement && Array.isArray(d.effacement.fichiers)) d.effacement.fichiers.forEach(function (f) { if (f && f.id) r[f.id] = true; });
      if (e.type === 'LOT' && typeof d.reecritDe === 'string' && d.reecritDe) r[d.reecritDe] = true;
    });
    return r;
  }
  function oublierSaisies(s, ids) {
    if (!Object.keys(ids).length) return 0;
    var n = 0;
    function garde(x) { return !ids[x.nom.replace(/\.enc$/, '')]; }   // fichier effacé pendant sa lecture
    s.rejetes = s.rejetes.filter(garde);
    journaux(s).forEach(function (j) { j.rejetes = j.rejetes.filter(garde); var a = j.evts.length; j.evts = j.evts.filter(function (e) { return !ids[e.id]; }); n += a - j.evts.length; });
    s.evts = s.evts.filter(function (e) { return !ids[e.id]; });
    return n;
  }
  Session.idsEffaces = idsEffaces;

  /**
   * Données échues selon les durées de l'établissement : { fixee, patients: [{ id, fiche, derniere, avecMesure, duree }],
   * plan } (plan : conservation.plan). Durée des données des patients non fixée : rien.
   */
  /**
   * Objets datés déclarés par les modules (contrat `conservation`, deuxième étape d'ANS-5) avec leur durée en mois :
   * durée du module (fonction `mois`) ou de sa catégorie (réglage `conservation`).
   */
  function declarationsConservation(cfg) {
    var CVm = CV(), R = SIC.modules;
    var res = [];
    // Un module peut déclarer plusieurs catégories (agenda : organisation, et absences de l'équipe avec le personnel)
    (R && R.liste ? R.liste() : []).forEach(function (m) {
      [].concat(m.conservation || []).filter(function (c) { return c && c.objets; }).forEach(function (c) {
        var n = 0;
        try { n = typeof c.mois === 'function' ? Math.round(+c.mois(cfg) || 0) : CVm.moisCategorie(cfg, c.categorie); } catch (e) { n = 0; }
        res.push(Object.assign({}, c, { module: m.id, mois: n > 0 ? n : 0 }));
      });
    });
    return res;
  }
  /** Objets effacés par module : { module: nombre }. */
  function parModule(objets) { var r = {}; (objets || []).forEach(function (o) { r[o.module] = (r[o.module] || 0) + 1; }); return r; }
  Session.prototype.declarationsConservation = function () { return declarationsConservation(config(this)); };

  Session.prototype.donneesEchues = function (maintenant) {
    var CVm = CV(), cfg = config(this), st = this.etat || {}, decls = declarationsConservation(cfg);
    if (!CVm.fixee(cfg) && !decls.some(function (d) { return d.mois > 0; })) return { fixee: false, patients: [], objets: [], plan: null };
    var fus = st.fusions || {}, fiches = st.patients || {};
    var js = journaux(this).map(function (j) { return { nom: j.nom, evts: j.evts }; });
    var par = CVm.patientsDesSaisies(js, fus), dates = {};
    // Un lot compte par les dates de ses saisies (un import ancien n'est pas une activité récente), pas par sa date d'écriture
    js.forEach(function (j) { CVm.deplier(j.evts).forEach(function (e) { if (e.type !== 'LOT') dates[e.id] = e.at; }); });
    // Mesures du registre (module Isocont, s'il est chargé) : en cours, elles retiennent le patient
    var mesures = SIC.model && SIC.model.listeMesures && st.mesures ? SIC.model.listeMesures(st) : [];
    var act = CVm.activites(fiches, mesures, par, dates, fus);
    var ech = CVm.echus(cfg, act, fiches, maintenant || Date.now());
    var obj = CVm.objetsEchus(js, decls, maintenant || Date.now());
    return { fixee: true, patients: ech.map(function (x) { return Object.assign({ fiche: fiches[x.id] }, x); }), objets: obj.objets,
      plan: CVm.plan(js, ech.map(function (x) { return x.id; }), fus, obj) };
  };

  /**
   * Efface les données échues (administrateur, fonction « effacement-donnees » activée, données réelles). Étapes :
   * contrôle d'intégrité sans anomalie, archive chiffrée (code d'ouverture rendu une fois), marque d'effacement, lots
   * réécrits sans les patients échus, suppression des fichiers et des instantanés des mois concernés, prise d'acte.
   * `options.attendu` : nombre de saisies affiché à l'administrateur (refus si les données ont changé depuis).
   * Retourne { archive, code, patients, saisies, fichiers, reecrits, gardees }.
   */
  Session.prototype.effacerEchues = async function (options) {
    if (this.exclusif) throw new Error('Un effacement est déjà en cours.');
    this.exclusif = true;
    try { await finLecture(this); return await effacerEchues.call(this, options || {}); } finally { this.exclusif = false; }
  };
  /** Attend la fin des lectures du dossier en cours : jusque-là, des fichiers sont connus sans que leurs saisies soient chargées. */
  async function finLecture(s) { while (s.dansSynchro) await s.fileSynchro.catch(function () {}); }
  async function effacerEchues(options) {
    var CVm = CV(), V = socle('validations', './validations.js'), cfg = config(this), s = this;
    if (this.formation) throw new Error('L’effacement se fait sur les données réelles (quittez le mode formation).');
    if (!this.peut('INTEGRITE')) throw new Error('Réservé à l’administrateur.');
    if (!V || !V.actif(cfg, CVm.FONCTION)) throw new Error('La fonction « Effacement des données échues » est désactivée (Administration → Validations).');
    // Lecture complète exigée : une lecture interrompue (dossier modifié pendant le parcours par un autre poste) laisse des
    // saisies non chargées, que le contrôle d'intégrité prendrait pour des saisies disparues
    for (var essai = 0; essai < 3; essai++) { await this.synchroniser(); if (!this.interruption) break; }
    if (this.interruption) throw new Error('La lecture du partage a été interrompue (saisies en cours sur un autre poste) : réessayez dans un moment.');
    await this.verifierIntegrite();
    if (this.anomaliesIntegrite()) throw new Error('Le contrôle d’intégrité signale des anomalies : réglez-les, ou prenez-en acte, avant d’effacer des données.');
    var r = this.donneesEchues(options.maintenant);
    if (!r.fixee) throw new Error('Aucune durée de conservation n’est fixée.');
    if (!r.plan.saisies) throw new Error('Aucune donnée échue.');
    var p = r.plan;
    if (options.attendu !== undefined && options.attendu !== p.saisies) throw new Error('Les données échues ont changé depuis la liste affichée : relancez la recherche.');
    var js = journaux(this), parNom = {};
    js.forEach(function (j) { parNom[j.nom] = j; });
    var at = new Date().toISOString(), id = 'EF' + C.hex(C.aleatoire(6));
    // 1. Archive chiffrée, relisible par Tessera avec son code d'ouverture (jamais purgée avec les exports)
    var contenu = CVm.contenuArchive(p, { id: id, creeLe: at, par: this.utilisateur.nom || this.utilisateur.id, durees: CVm.options(cfg), etablissement: cfg.etablissement || '', objets: r.objets, patients: r.patients.map(function (x) { return x.id; }) });
    var k = await C.nouvelleCleDonnees(), code = C.nouveauCodeSecours();
    var archive = { format: CVm.FORMAT_ARCHIVE, version: 1, id: id, creeLe: at, emballage: await C.emballerCodeSecours(k, code), contenu: C.b64(await C.chiffrerJSON(k, contenu, 'archive-effacement:' + id)) };
    var cheminArchive = await this.exporter('archives-effacement', 'archive-effacement-' + at.slice(0, 10) + '-' + id + '.json', new TextEncoder().encode(JSON.stringify(archive)), { sansTrace: true });
    // 2. Marque d'effacement (avant toute suppression : un dossier de secours ne remettra pas ces fichiers)
    var supprimer = p.supprimer.slice();
    p.reecrire.forEach(function (x) { supprimer.push({ journal: x.journal, evt: x.lot }); });
    // Marque signée par l'administrateur (0.109.0) : une marque glissée sur le partage par un agent est ignorée
    var marqueEf = { v: 1, id: id, at: at, by: this.utilisateur.id, type: 'EFFACEMENT', le: at, archive: cheminArchive, noms: supprimer.map(function (x) { return x.evt.id + '.enc'; }) };
    await signerSaisie(this, marqueEf);
    await this.dossier.ecrireEffacement(id, marqueEf);
    // 3. Lots réécrits sans les saisies des patients échus (auteur et date de chaque saisie gardés)
    var reecrits = [];
    for (var i = 0; i < p.reecrire.length; i++) {
      var x = p.reecrire[i], dl = Object.assign({}, x.lot.data, { evenements: x.garder, reecritDe: x.lot.id, auteurOrigine: x.lot.by, libelle: String((x.lot.data && x.lot.data.libelle) || 'Lot') + ' (réécrit après effacement de données échues)' });
      var nv = await this.enregistrer('LOT', dl, undefined, { journalLot: x.journal, sansControle: true });
      reecrits.push({ journal: x.journal, de: x.lot.id, vers: nv.id, retirees: x.retirees });
    }
    // 4. Suppression des fichiers (empreinte gardée) et des instantanés des mois concernés
    var fichiers = [], mois = {}, oublies = {};
    for (var n = 0; n < supprimer.length; n++) {
      var y = supprimer[n], j = parNom[y.journal], d = j && await dossierJournal(this, j, false), nom = y.evt.id + '.enc';
      if (!d) continue;
      var octets = await d.octetsEvenement(nom);
      if (octets && await d.supprimerEvenement(nom)) {
        fichiers.push({ journal: y.journal, id: y.evt.id, empreinte: C.hex(await C.sha256(octets)) });
        (mois[y.journal] = mois[y.journal] || {})[y.evt.at.slice(0, 7)] = true;
      }
      oublies[y.evt.id] = true;
      j.connus.delete(nom);
    }
    for (var jn in mois) { var dj = await dossierJournal(this, parNom[jn], false); for (var mo in mois[jn]) await dj.supprimerInstantane(mo); }
    oublierSaisies(this, oublies);
    N.oublierEtats();
    this.recalculer();
    // 5. Prise d'acte : repères des agents et maillons du chaînage qui manquent du fait de l'effacement
    var rv = await this.verifierIntegrite(), ids = {};
    Object.keys(oublies).forEach(function (x) { ids[x] = true; });
    rv.listeManquants.forEach(function (x) { if (oublies[x.id]) ids[x.id] = true; });
    var data = {
      motif: 'Effacement des données échues (durées de conservation de l’établissement)',
      reperes: rv.reperes.filter(function (x) { return !x.illisible; }).map(function (x) { return { journal: x.journal, agent: x.agent, ecart: Math.max(0, x.attendu - x.present), dernier: x.dernierManquant ? x.dernier : '' }; }),
      manquants: Object.keys(ids), fichiers: [],
      effacement: { id: id, patients: r.patients.length, objets: parModule(r.objets), saisies: p.saisies, fichiers: fichiers, reecrits: reecrits, gardees: p.gardees.length, archive: cheminArchive, durees: CVm.options(cfg) }
    };
    await this.enregistrer('INTEGRITE', data);
    await this.verifierIntegrite();
    return { archive: cheminArchive, code: code, patients: r.patients.length, objets: (r.objets || []).length, saisies: p.saisies, fichiers: fichiers.length, reecrits: reecrits.length, gardees: p.gardees.length };
  }

  /**
   * Filtre des marques d'effacement (tests d'attaque, 0.109.0) : une marque n'est suivie (fichiers supprimés du dossier de
   * secours, jamais remis par une réparation) que si une prise d'acte de l'effacement figure au journal, écrite par un
   * administrateur, ou si elle est signée par un administrateur attesté (effacement interrompu avant sa prise d'acte).
   * Sans cela, un agent qui peut écrire sur le partage ferait supprimer des saisies du dossier de secours.
   */
  async function filtreEffacements(s) {
    var ctx = v2(s) && SG() && s.coffre && !s.formation ? (await contexteSignatures(s)).ctx : null, ids = {};
    function admin(e) { return !ctx || ctx.admins.indexOf(e.sg || e.by) >= 0; }
    (s.evts || []).forEach(function (e) { if (e.type === 'INTEGRITE' && e.data && e.data.effacement && typeof e.data.effacement.id === 'string' && admin(e)) ids[e.data.effacement.id] = true; });
    return async function (m) {
      if (!m || typeof m.id !== 'string' || !Array.isArray(m.noms)) return false;
      if (ids[m.id]) return true;
      if (!ctx || m.type !== 'EFFACEMENT' || !m.sig || !admin(m)) return false;
      return (await SG().verifierSaisie(m, ctx)) === 'ok';
    };
  }

  /** Effacement d'un document attesté par le journal du module Documents (faux si ce poste n'en a pas la clé). */
  function documentEfface(s) {
    return function (id) { var st = s.etatModule ? s.etatModule('documents') : null; return !!(st && st.docs && st.docs[id] && st.docs[id].efface); };
  }

  /** Ouvre une archive d'effacement (objet JSON lu par l'agent) avec son code : contenu déchiffré (conservation.contenuArchive). */
  Session.ouvrirArchiveEffacement = async function (archive, code) {
    var CVm = CV();
    if (!archive || archive.format !== CVm.FORMAT_ARCHIVE || !archive.emballage || !archive.contenu) throw new Error('Ce fichier n’est pas une archive d’effacement de Tessera.');
    var k;
    try { k = await C.deballerCodeSecours(archive.emballage, code); } catch (e) { throw new Error('Code d’ouverture incorrect.'); }
    return C.dechiffrerJSON(k, C.deb64(archive.contenu), 'archive-effacement:' + archive.id);
  };

  /**
   * Prise d'acte, par l'administrateur, des anomalies du dernier contrôle (récupération impossible) :
   * saisie INTEGRITE avec motif obligatoire. Les anomalies listées ne déclenchent plus d'alerte ;
   * une anomalie nouvelle en déclenche une.
   */
  Session.prototype.prendreActeIntegrite = async function (motif) {
    motif = String(motif || '').trim();
    if (!motif) throw new Error('Le motif est obligatoire.');
    var r = await this.verifierIntegrite();
    if (!this.anomaliesIntegrite()) throw new Error('Aucune anomalie à prendre en compte.');
    var ids = {};
    r.listeManquants.forEach(function (x) { ids[x.id] = true; });
    r.disparus.forEach(function (nom) { ids[nom.replace(/\.enc$/, '')] = true; });
    var data = {
      motif: motif,
      reperes: r.reperes.map(function (x) { return x.illisible ? { journal: x.journal, agent: x.agent, illisible: true } : { journal: x.journal, agent: x.agent, ecart: Math.max(0, x.attendu - x.present), dernier: x.dernierManquant ? x.dernier : '' }; }),
      manquants: Object.keys(ids),
      fichiers: r.fichiersIllisibles.map(function (f) { return f.nom; })
    };
    var evt = await this.enregistrer('INTEGRITE', data);
    await this.verifierIntegrite();
    return evt;
  };

  /**
   * Copie du coffre à conserver sous scellé avec le code de secours : sans les mots de passe des agents
   * (ils seraient à réinitialiser après une restauration), avec le code de secours et les clés de sécurité.
   * La date et le code de secours couverts sont notés dans le coffre.
   */
  Session.prototype.copieSousScelle = async function () {
    var secours = this.coffre.emballages.filter(function (e) { return e.methode === 'secours'; })[0];
    if (!secours) throw new Error('Aucun code de secours enregistré.');
    var creeLe = new Date().toISOString();
    await this.modifierCoffre(async function (coffre) { coffre.scelle = { creeLe: creeLe, secours: secours.id, bases: basesDe(coffre) }; });
    var copie = JSON.parse(JSON.stringify(this.coffre));
    copie.emballages = copie.emballages.filter(function (e) { return e.methode !== 'mdp'; });
    copie.copieSousScelle = creeLe;
    await this.tracer('SCELLE', { libelle: 'copie du coffre sous scellé' });
    return copie;
  };

  /** État de la copie sous scellé : { creeLe, aJour } (à refaire si le code de secours a été renouvelé). */
  /**
   * État de la copie sous scellé : { creeLe, aJour }. À refaire si le code de secours a été renouvelé, ou (trousseau)
   * si une clé maîtresse a changé depuis (retrait d'un administrateur) : la copie ne couvrirait pas les générations suivantes.
   */
  Session.prototype.etatScelle = function () {
    var sc = this.coffre && this.coffre.scelle, secours = this.coffre && this.coffre.emballages.filter(function (e) { return e.methode === 'secours'; })[0];
    if (!sc) return null;
    var bases = v2(this) ? JSON.stringify(basesDe(this.coffre)) === JSON.stringify(sc.bases || null) : true;
    return { creeLe: sc.creeLe, aJour: !!secours && sc.secours === secours.id && bases };
  };

  /** Copie de sauvegarde complète (coffre et saisies chiffrées), tracée au journal. */
  Session.prototype.copieComplete = async function () {
    var copie = await this.dossier.copieComplete(), js = journaux(this), dedans = new Set();
    // Coupure pendant la copie (0.165.0) : une saisie connue, absente de la copie mais lisible sur le partage, la rend incomplète
    copie.fichiers.forEach(function (f) { dedans.add(f.chemin.split('/').pop()); });
    for (var i = 0; i < js.length; i++) {
      var absents = Array.from(js[i].connus || []).filter(function (n) { return !dedans.has(n); }), d = absents.length ? await dossierJournal(this, js[i], false) : null;
      for (var k = 0; d && k < absents.length; k++) if (await d.octetsEvenement(absents[k])) throw new Error('La copie est incomplète (lecture du partage interrompue) : rien n’a été enregistré. Recommencez.');
    }
    await this.tracer('SAUVEGARDE', { libelle: copie.fichiers.length + ' fichiers de saisie' });
    return copie;
  };

  /** Date de la dernière copie de sauvegarde complète (journal), ou null. */
  Session.prototype.derniereCopie = function () {
    var t = null;
    this.evts.forEach(function (e) { if (e.type === 'COMPTE' && e.data && e.data.action === 'SAUVEGARDE' && (!t || e.at > t)) t = e.at; });
    return t ? Date.parse(t) : null;
  };

  /** Enregistre plusieurs saisies dans un seul fichier (import, données de démonstration). */
  /** Saisies liées à `v` : autres lots d'un même enregistrement (`lien`), ou annulations conjointes (même `origine`). */
  function saisiesLiees(evts, v) {
    var d = v.data || {};
    if (v.type === 'LOT' && d.lien) return evts.filter(function (x) { return x.id !== v.id && x.type === 'LOT' && x.data && x.data.lien === d.lien; });
    if (v.type === 'ANNULATION') {
      var cle = d.origine || v.id;
      return evts.filter(function (x) { return x.id !== v.id && x.type === 'ANNULATION' && ((x.data && x.data.origine) || x.id) === cle; });
    }
    return [];
  }

  /**
   * Lot de saisies (import, jeu de démonstration, réglages importés). Les saisies de plusieurs modules sont rangées en
   * un lot par journal (fiches patient dans celui de Patients, le reste dans celui du module), liés par un même `lien` :
   * annuler l'un annule les autres. Retourne le lot du module affiché (ou le seul lot).
   */
  Session.prototype.enregistrerLot = async function (evenements, options) {
    var s = this, js = journaux(this), groupes = {}, ordre = [];
    evenements.forEach(function (x) {
      var nom = journalPour(s, js, x.type, x.data).nom;
      if (!groupes[nom]) { groupes[nom] = []; ordre.push(nom); }
      groupes[nom].push(x);
    });
    var libelle = (options && options.libelle) || '';
    if (ordre.length <= 1) return this.enregistrer('LOT', { evenements: evenements, libelle: libelle }, undefined, options);
    // Fournisseurs d'abord (Patients avant Isocont), comme la lecture
    var rang = {}; js.forEach(function (j, i) { rang[j.nom] = i; });
    ordre.sort(function (a, b) { return rang[a] - rang[b]; });
    var lien = 'l' + id8() + id8(), res = null;
    for (var i = 0; i < ordre.length; i++) {
      var e = await this.enregistrer('LOT', { evenements: groupes[ordre[i]], libelle: libelle, lien: lien, journal: ordre[i] }, undefined, Object.assign({}, options, { journalLot: ordre[i] }));
      if (ordre[i] === idModule() || !res) res = e;
    }
    return res;
  };

  /**
   * Contrôle des droits de l'auteur à la lecture (0.73.0, constat S1) : un réglage signé n'est appliqué que si son
   * signataire pouvait l'écrire, d'après les réglages d'avant (`st.config`) : administrateur attesté, droit d'écrire les
   * réglages, ou règle propre au réglage (cadre, encadrement, prêts…, `permisConfig`). Saisie non signée (exigence pas
   * encore en vigueur) : appliquée comme avant ; mode formation : sans contrôle.
   */
  function autoriseConfigLue(s, st, e) {
    if (s.formation || !v2(s)) return true;
    var porteur = e.lot ? st.parId && st.parId[e.lot] : e;
    if (!porteur || !porteur.sig) return true;
    var sg = porteur.sg || porteur.by, etat = s.controle && s.controle.etat, cpt = (s.comptes || []).filter(function (c) { return c.id === sg; })[0];
    if (etat && Array.isArray(etat.admins) ? etat.admins.indexOf(sg) >= 0 : !!(cpt && (cpt.roles || []).indexOf('ADMIN') >= 0)) return true;
    if (!cpt) return false;
    cpt = compteA(s, cpt, e.at);   // rôles, services et activité du compte à la date de la saisie
    if (cpt.actif === false) return false;
    var cfg = st.config || {}, t = Date.parse(e.at) || Date.now(), DL = socle('delegations', './delegations.js'), RS = socle('rolesServices', './roles-services.js');
    var x = DL ? DL.appliquer(cpt, cfg, t) : cpt, roles = RS && RS.aDesRoles(cfg, x) ? RS.rolesTous(x, cfg) : (x.roles || []), m = moduleDe('CONFIG');
    try { if (m.droits.peut(roles, 'CONFIG', cfg)) return true; } catch (er) { /* règle suivante */ }
    var cs = comptesA(s, e.at);
    try { var pc = permisConfig(cfg, cpt, e.data || {}, cs, t, true); if (pc !== null) return pc; } catch (er) { return false; }
    try { return !!(m.saisies && m.saisies.permisPourSoi && m.saisies.permisPourSoi('CONFIG', e.data || {}, cpt, { config: cfg, etat: st, peut: function (ty) { return m.droits.peut(roles, ty, cfg); }, comptes: cs })); } catch (er) { return false; }
  }
  /**
   * Compte tel qu'il était à une date, d'après les traces signées de l'administrateur (création, changement de rôles) :
   * un réglage permis au moment où il a été écrit le reste quand le compte change ensuite (fin de faisant fonction,
   * départ). Sans trace antérieure : le compte tel qu'il est.
   */
  function compteA(s, cpt, at) {
    // Compte provisoire : ses saisies restent valables jusqu'au refus de l'administrateur. Une fermeture par le cadre peut ne
    // pas être encore connue du poste où il travaille : ce qui y a été donné ou prescrit ne doit pas disparaître
    if (cpt && cpt.provisoire) { var dp = decisionsProvisoires(s)[cpt.id]; return Object.assign({}, cpt, { actif: !(dp && dp.etat === 'refuse' && Date.parse(at) > Date.parse(dp.le)) }); }
    if (!s.histoComptes) {
      var h = {}, etat = s.controle && s.controle.etat, admins = etat && Array.isArray(etat.admins) ? etat.admins : null;
      var parLogin = {}; (s.comptes || []).forEach(function (c) { parLogin[c.login] = c.id; });
      var noter = function (e, x) { var id = parLogin[x.login]; if (id && Array.isArray(x.roles)) (h[id] = h[id] || []).push({ creation: e.data.action !== 'ROLES', at: e.at, roles: SIC.model && SIC.model.rolesComplets ? SIC.model.rolesComplets(x.roles) : x.roles, services: x.services, actif: x.actif }); };
      (s.evts || []).forEach(function (e) {
        if (e.type !== 'COMPTE' || !e.data || !e.sig) return;
        var sg = e.sg || e.by;
        if (admins ? admins.indexOf(sg) < 0 : !(s.comptes || []).some(function (c) { return c.id === sg && (c.roles || []).indexOf('ADMIN') >= 0; })) return;
        if (e.data.action === 'CREATION' || e.data.action === 'ROLES') noter(e, e.data);
        else if (e.data.action === 'CREATION_LOT') (e.data.comptes || []).forEach(function (x) { noter(e, x); });
      });
      Object.keys(h).forEach(function (id) { h[id].sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); }); });
      s.histoComptes = h;
    }
    var l = (cpt && s.histoComptes[cpt.id]) || [], r = null;
    for (var i = 0; i < l.length && String(l[i].at) <= String(at); i++) r = l[i];
    if (!r && l.length && l[0].creation) r = l[0];   // date antérieure à la création (horloge d'un poste) : rôles de la création
    if (!r) return cpt;
    return Object.assign({}, cpt, { roles: r.roles, services: Array.isArray(r.services) ? r.services : cpt.services, actif: r.actif === undefined ? true : r.actif !== false });
  }
  /** Comptes tels qu'ils étaient à une date (ceux créés après, d'après les traces, sont omis). */
  function comptesA(s, at) {
    var res = [];
    (s.comptes || []).forEach(function (c) {
      var x = compteA(s, c, at), l = s.histoComptes[c.id];
      if (l && l.length && l[0].creation && String(l[0].at) > String(at)) return;   // créé après la date
      res.push(x);
    });
    return res;
  }
  // --- Contrôle des droits à la lecture, autres saisies (0.74.0) : annulations, lots, saisies des modules ---
  /** Réglages en vigueur à une date, d'après l'historique des réglages appliqués (état du module principal). */
  var cumulsConfig = typeof WeakMap === 'function' ? new WeakMap() : null;
  function rangConfig(tl, at) {
    var lo = 0, hi = tl.length;
    while (lo < hi) { var mi = (lo + hi) >> 1; if (String(tl[mi].at) <= String(at)) lo = mi + 1; else hi = mi; }
    return lo;
  }
  function configA(s, tl, rang) {
    var c = cumulsConfig && cumulsConfig.get(tl);
    if (!c) { c = [Object.assign({}, moduleActif().reglages.defaut)]; if (cumulsConfig) cumulsConfig.set(tl, c); }
    while (c.length <= rang) { var x = tl[c.length - 1], n = Object.assign({}, c[c.length - 1]); n[x.cle] = x.valeur; c.push(n); }
    return c[rang];
  }
  var TOLERANCE_HORLOGE = 15 * 60 * 1000;   // écart d'horloge entre postes : droits reçus peu après la date indiquée
  /**
   * La saisie signée était-elle permise à son signataire ? Mêmes règles qu'à l'écriture, au niveau du rôle : administrateur
   * attesté ; rôles du compte à la date de la saisie (prêts en cours et rôles par service compris) selon les droits du
   * module et les réglages de cette date ; saisie permise « pour soi » par le module. Prudence : ce qui ne peut pas être
   * rejoué à la lecture est accepté (permission qui dépend de l'état du module à l'époque — types déclarés par le module,
   * `pourSoiSelonEtat` —, données ajoutées, traces des comptes, erreur d'un contrôle).
   */
  function autoriseSaisieLue(s, e, tl, at, index) {
    var type = e.type, data = e.data || {};
    if (type === 'CONFIG' || type === 'COMPTE' || type === 'VALEUR') return true;   // réglages : contrôlés à leur application
    if (type === 'ANNULATION' && data.immediate !== true && sansAnnulation(index()[data.cible], function (id) { return index()[id]; })) return false;
    var sg = e.sg || e.by, etat = s.controle && s.controle.etat, brut = (s.comptes || []).filter(function (c) { return c.id === sg; })[0];
    if (etat && Array.isArray(etat.admins) ? etat.admins.indexOf(sg) >= 0 : !!(brut && (brut.roles || []).indexOf('ADMIN') >= 0)) return true;
    if (!brut) return false;
    var cpt = compteA(s, brut, at);
    if (cpt.actif === false) return false;
    var cfg = configA(s, tl, rangConfig(tl, at)), t = Date.parse(at) || Date.now(), DL = socle('delegations', './delegations.js'), RS = socle('rolesServices', './roles-services.js');
    var x = DL ? DL.appliquer(cpt, cfg, t) : cpt, roles = RS && RS.aDesRoles(cfg, x) ? RS.rolesTous(x, cfg) : (x.roles || []), m = moduleDe(type);
    var peut = function (ty) { try { return !!moduleDe(ty).droits.peut(roles, ty, cfg); } catch (er) { return true; } };
    if (peut(type)) {
      // Droit qui dépend du contenu de la saisie (contrat : `saisies.droitSaisie`, 0.132.0), ex. prescription médicale
      var dt = SIC.modules && SIC.modules.moduleDuType ? SIC.modules.moduleDuType(type) : null, ds = dt && dt.saisies && dt.saisies.droitSaisie;
      try { return !ds || !!ds(type, data, roles, cfg, function (id) { return index()[id]; }); } catch (er) { return true; }
    }
    // Annulation immédiate de sa propre saisie (deux minutes à l'écriture ; marge pour l'écart d'horloge)
    if (type === 'ANNULATION' && data.immediate === true && data.cible) {
      var v = index()[data.cible];
      return !v || (v.by === e.by && !NON_ANNULABLES_AUTEUR[v.type] && Date.parse(e.at) - Date.parse(v.at) < DELAI_ANNULATION_AUTEUR + TOLERANCE_HORLOGE);
    }
    // La fiche suit le patient transféré (écrite par l'écran du transfert, sans le droit de corriger les fiches)
    if (type === 'PATIENT' && Object.keys(data).sort().join() === 'patientId,service' && peut('TRANSFERT')) return true;
    var d = SIC.modules && SIC.modules.moduleDuType ? SIC.modules.moduleDuType(type) : null, mp = d && d.saisies && d.saisies.permisPourSoi ? d : m, sa = mp.saisies || {};
    if (!sa.permisPourSoi) return false;
    if (!Array.isArray(sa.pourSoiSelonEtat) || sa.pourSoiSelonEtat.indexOf(type) >= 0) return true;
    try { return !!sa.permisPourSoi(type, data, cpt, { config: cfg, etat: null, peut: peut, comptes: comptesA(s, at) }); } catch (er) { return true; }
  }
  /** Saisies (hors réglages) écrites sans en avoir le droit : { id: saisie }. Verdicts gardés tant que rien ne les change. */
  var verdictsLus = typeof WeakMap === 'function' ? new WeakMap() : null;
  function saisiesHorsDroit(s) {
    var res = {};
    if (s.formation || !v2(s) || !s.etat || !verdictsLus) return res;
    var tl = s.etat.histoConfig || [], ep = (s.coffre && s.coffre.rev) + '|' + ((s.controle && s.controle.etat && s.controle.etat.n) || 0), idx = null;
    var index = function () { if (!idx) { idx = {}; s.evts.forEach(function (x) { idx[x.id] = x; }); } return idx; };
    compteA(s, {}, '');   // historique des comptes prêt
    ep += '|' + Object.keys(s.histoComptes).reduce(function (n, k) { return n + s.histoComptes[k].length; }, 0);
    var refusP = decisionsProvisoires(s);
    ep += '|' + (s.comptes || []).filter(function (c) { return c.provisoire; }).map(function (c) { return c.id + ((refusP[c.id] || {}).etat || ''); }).join();
    for (var i = 0; i < s.evts.length; i++) {
      var e = s.evts[i];
      if (!e.sig || e.type === 'CONFIG' || e.type === 'COMPTE' || e.type === 'VALEUR') continue;
      var r = rangConfig(tl, e.at), cle = ep + '|' + r + '|' + (r ? tl[r - 1].id : ''), v = verdictsLus.get(e);
      if (!v || v.cle !== cle) {
        var ok = autoriseSaisieLue(s, e, tl, e.at, index);
        // Écart d'horloge entre postes : permis d'après les droits d'un quart d'heure avant ou après la date indiquée
        for (var k = 0; !ok && k < 2; k++) ok = autoriseSaisieLue(s, e, tl, new Date((Date.parse(e.at) || 0) + (k ? -1 : 1) * TOLERANCE_HORLOGE).toISOString(), index);
        v = { cle: cle, ok: ok }; verdictsLus.set(e, v);
      }
      if (!v.ok) res[e.id] = e;
    }
    return res;
  }
  function memesCles(a, b) { var k = Object.keys(a); return k.length === Object.keys(b).length && k.every(function (x) { return b[x]; }); }
  /** Saisies faites sur un poste retiré, d'après le module qui tient la liste des postes (contrat : `saisiesRetirees`). */
  function saisiesRetirees(s) {
    var res = [];
    if (s.formation || !SIC.modules || !s.etats) return res;
    SIC.modules.liste().forEach(function (m) { if (typeof m.saisiesRetirees === 'function' && s.etats[m.id]) res = res.concat(m.saisiesRetirees(s.etats[m.id], config(s), s.evts)); });
    return res;
  }
  Session.prototype.recalculer = function (info) {
    var s0 = this;
    this.histoComptes = null;
    joindreProvisoires(this);
    var Mo = SIC.model && SIC.model.definirControleConfig ? SIC.model : null;
    if (Mo) Mo.definirControleConfig(function (st, e) { return autoriseConfigLue(s0, st, e); });
    try {
      // Les saisies hors droit sont retirées avant le calcul (une annulation hors droit n'annule rien) ; leur retrait
      // peut changer les réglages en vigueur : trois reprises au plus
      // Même principe pour les saisies d'un poste retiré, à relire ou écartées (0.158.0)
      for (var tour = 0; tour < 4; tour++) {
        var ex = this.exclus || {}, part = this.aPart || {}, n = Object.keys(ex).length + Object.keys(part).length;
        recalculerEtats(this, n ? this.evts.filter(function (e) { return !ex[e.id] && !part[e.id]; }) : this.evts);
        var neuf = saisiesHorsDroit(this), retirees = saisiesRetirees(this), neufPart = {};
        retirees.forEach(function (x) { if (!x.decision || x.decision.decision !== 'accepter') neufPart[x.e.id] = true; });
        this.retirees = retirees;
        if (memesCles(neuf, ex) && memesCles(neufPart, part)) break;
        this.exclus = neuf; this.aPart = neufPart;
      }
    } finally { if (Mo) Mo.definirControleConfig(null); }
    joindreProvisoires(this);   // état de chaque compte d'après les décisions et les incidents lus
    this.notifier(info);
  };
  /**
   * Saisies signées écrites sans en avoir le droit, non appliquées : [{ id, at, by, sg, type, cle, journal }] (réglages
   * et autres saisies, plus récentes d'abord).
   */
  Session.prototype.saisiesHorsDroit = function () {
    var res = this.reglagesHorsDroit().map(function (x) { return Object.assign({ type: 'CONFIG' }, x); }), ex = this.exclus || {};
    Object.keys(ex).forEach(function (k) { var e = ex[k]; res.push({ id: e.id, at: e.at, by: e.by, sg: e.sg || null, type: e.type, cle: null }); });
    return res.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  };
  /** Réglages écrits par un agent qui n'avait pas le droit de les écrire : [{ id, at, by, sg, cle }] (plus récents d'abord). */
  Session.prototype.reglagesHorsDroit = function () {
    var vus = {}, res = [];
    ((this.etat && this.etat.horsDroit) || []).forEach(function (e) { if (vus[e.id]) return; vus[e.id] = 1; res.push({ id: e.id, at: e.at, by: e.by, sg: e.sg || null, cle: (e.data || {}).cle }); });
    return res.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  };
  function recalculerEtats(sess, evts) {
    N.suivre(evts);   // journal de la session : recalcul incrémental des modules (0.21.2)
    sess.etat = moduleActif().saisies.reduire(evts);
    // Autres modules affichés dont la session détient la clé : leur propre état (étape 6)
    var s = sess, etats = {};
    etats[idModule()] = sess.etat;
    if (SIC.modules && SIC.modules.affiches) SIC.modules.affiches().forEach(function (m) {
      if (m !== moduleActif() && aCle(s, m.id)) etats[m.id] = m.saisies.reduire(evts);
    });
    // Module Patients (module de référence, sans fenêtre de module) : son état complet, pour ce que les fiches fournies
    // ne portent pas (répertoire de la prise en charge, 0.21.0)
    var mp = SIC.modules && SIC.modules.obtenir ? SIC.modules.obtenir('patients') : null;
    if (mp && !etats.patients && aCle(s, 'patients')) etats.patients = mp.saisies.reduire(evts);
    // Identité des patients réduite aux initiales (0.27.3 : administrateur de garde par défaut, réglable par rôle) :
    // états d'affichage recopiés avec les fiches réduites ; le journal et les états d'origine ne changent pas
    var cpt = sess.utilisateur && sess.compteEffectif ? sess.compteEffectif() : null;
    if (cpt && !sess.apercu && moduleActif().droits.identiteReduite && moduleActif().droits.identiteReduite(cpt.roles, config(sess))) {
      var reduire = function (e) { if (!e || !e.patients) return e; var p = {}; Object.keys(e.patients).forEach(function (k) { p[k] = patientReduit(e.patients[k]); }); return Object.assign({}, e, { patients: p }); };
      sess.etat = reduire(sess.etat);
      Object.keys(etats).forEach(function (k) { etats[k] = k === idModule() ? s.etat : reduire(etats[k]); });
    }
    sess.etats = etats;
  };
  /** Fiche réduite : initiales du nom et du prénom, sans IPP ni date de naissance (l'âge reste calculable à l'année). */
  function patientReduit(p) {
    if (!p || typeof p !== 'object') return p;
    var ini = function (t) { t = String(t || '').trim(); return t ? t.charAt(0).toUpperCase() + '.' : ''; };
    var an = /^(\d{4})/.exec(p.naissance || '');
    return Object.assign({}, p, { nom: ini(p.nom), prenom: ini(p.prenom), nomUsage: '', ipp: '', iep: '', naissance: an ? an[1] + '-07-01' : '', identiteReduite: true });
  }

  /**
   * Synchronisation : une seule à la fois (les appels se suivent dans une file). Deux lectures simultanées des mêmes
   * journaux, ou une lecture commencée avant un changement de clés ou de jeu (formation), pouvaient laisser la session
   * sans patients ni mesures jusqu'à la reconnexion (défaut signalé par le porteur le 7 novembre 2026).
   */
  Session.prototype.synchroniser = function (options) {
    var s = this;
    // Lecture de fond pendant un effacement de données (0.148.0) : remise à plus tard, elle lirait des fichiers en cours de retrait
    if (options && options.fond && s.exclusif) return Promise.resolve(0);
    // Appel fait pendant une synchronisation (jeu de formation changé depuis un autre poste) : lecture immédiate,
    // sinon elle attendrait la fin de celle qui l'a demandée ; les journaux changés écartent l'ancienne lecture.
    if (s.dansSynchro) return synchroniserUneFois(s);
    var suite = (s.fileSynchro || Promise.resolve()).catch(function () {}).then(async function () {
      s.dansSynchro = true;
      try { return await synchroniserUneFois(s); } finally { s.dansSynchro = false; }
    });
    s.fileSynchro = suite;
    return suite;
  };
  async function synchroniserUneFois(s) { return Session.prototype.synchroniserUneFois.call(s); }
  /** Saisies de `nouvelles` absentes de `presentes` (une saisie comptée deux fois fausserait le repère d'intégrité de l'agent). */
  function sansDoublons(presentes, nouvelles) {
    if (!nouvelles.length) return nouvelles;
    var vus = new Set(presentes.map(function (e) { return e.id; }));
    return nouvelles.filter(function (e) { if (vus.has(e.id)) return false; vus.add(e.id); return true; });
  }
  /**
   * Lit les saisies nouvelles d'un journal et vérifie leurs signatures : { evenements, interruption, duree, verification }
   * (durées en ms). Un journal momentanément illisible rend son erreur sans empêcher la lecture des autres.
   */
  async function lireJournal(s, j) {
    var t0 = horloge(), res = { evenements: [], interruption: null, duree: 0, verification: 0, memoire: 0 }, d = null, r;
    // Saisies gardées sur le poste (0.119.0), à la première lecture du journal : ni relues ni revérifiées
    if (!j.memoireLue) {
      j.memoireLue = true;
      var gardees = await chargerMemoire(s, j);
      if (gardees.length) { j.evts = j.evts.concat(gardees); res.evenements = gardees; res.memoire = gardees.length; }
    }
    try {
      d = await dossierJournal(s, j, false);
      if (!d) { res.duree = horloge() - t0; return res; }   // journal pas encore créé (aucune saisie)
      // Lecture rapide (mois en cours et précédent) entre deux lectures complètes (0.21.1, test de charge) : la liste
      // des fichiers des mois clos n'est relue qu'à la connexion puis toutes les LECTURE_COMPLETE millisecondes
      var complete = !j.lectureComplete || Date.now() - j.lectureComplete >= LECTURE_COMPLETE;
      r = await d.lireNouveaux(j.cle, j.connus, complete ? undefined : { recents: true });
      if (complete && !r.interrompu) {
        j.lectureComplete = Date.now();
        // Recalcul complet de garantie (0.85.0, test de charge) : au plus une fois par heure, et non plus à chaque lecture
        // complète ; une saisie arrivée en retard, une annulation ou une correction de fiche le déclenchent toujours aussitôt
        if (!s.recalculCompletLe || Date.now() - s.recalculCompletLe >= RECALCUL_GARANTIE) { s.recalculCompletLe = Date.now(); N.oublierEtats(); }
      }
    } catch (e) { res.interruption = e; res.duree = horloge() - t0; return res; }   // journal momentanément illisible : les autres sont lus quand même
    if (r.interrompu) res.interruption = new Error(r.interrompu);
    // Fichiers illisibles : liste tenue à jour à chaque lecture (un fichier relu avec succès en sort).
    // Une saisie de ce poste lue pendant sa propre écriture (fichier encore vide) n'est jamais relue : elle en sort dès
    // qu'elle est enregistrée, sinon le contrôle d'intégrité la signalerait à tort jusqu'à la reconnexion (0.148.0)
    var lus = {}; r.evenements.forEach(function (e) { lus[e.id + '.enc'] = true; });
    var parNom = {}; j.rejetes.forEach(function (x) { if (!lus[x.nom] && !j.connus.has(x.nom)) parNom[x.nom] = x; });
    r.rejetes.forEach(function (x) { if (j.connus.has(x.nom)) return; var a = parNom[x.nom]; x.essais = (a && a.essais || 0) + 1; x.journal = j.nom; parNom[x.nom] = x; });
    j.rejetes = Object.keys(parNom).map(function (n) { return parNom[n]; });
    var t1 = horloge();
    r.evenements = await verifierLues(s, j, r.evenements);
    res.verification = horloge() - t1;
    // Deux lectures simultanées du même journal (0.132.0) : une saisie déjà reprise par l'autre n'est pas ajoutée deux fois
    r.evenements = sansDoublons(j.evts, r.evenements);
    j.evts = j.evts.concat(r.evenements);
    res.evenements = res.evenements.concat(r.evenements);
    if (complete && !r.interrompu) j.lectureFaite = true;   // copie du poste tenue à jour après le calcul (majMemoire)
    res.duree = horloge() - t0;
    return res;
  }

  // ------------------------------------------- Saisies gardées sur le poste (0.119.0, lot E, memoire-poste.js)
  function MP() { return SIC.memoirePoste || null; }
  /** Paramètres de la copie du poste pour un journal, ou null (formation, secours, coffre version 1, stockage absent). */
  // Clé tirée de la clé personnelle de l'agent connecté (comme ses préférences) : lui seul peut relire ou fabriquer sa copie
  async function optionsMemoire(s, j) {
    if (!MP() || s.formation || !v2(s) || !SG() || !s.coffre || !s.coffre.creeLe || !s.utilisateur || !s.privee8 || s.utilisateur.id === 'secours') return null;
    if (s.stockageMemoire === undefined) s.stockageMemoire = typeof indexedDB !== 'undefined' ? MP().stockageNavigateur(SIC.suffixeCanal || '') : null;
    if (!s.stockageMemoire) return null;
    var k = await cleAncienne(s, MP().FONCTION);
    return k ? { stockage: s.stockageMemoire, C: C, cle: k.cle, dossierId: s.coffre.creeLe, agentId: s.utilisateur.id, journal: j.nom } : null;
  }
  async function chargerMemoire(s, j) {
    var o = null;
    try { o = await optionsMemoire(s, j); } catch (e) { o = null; }
    if (!o) return [];
    try {
      var c = await contexteSignatures(s);
      var r = await MP().charger(Object.assign(o, { ctx: c.ctx }));
      j.memoireMois = r.mois;
      var res = r.evenements.filter(function (e) { return !j.connus.has(e.id + '.enc'); });
      j.clesVerif = j.clesVerif || {};
      res.forEach(function (e) { j.connus.add(e.id + '.enc'); j.clesVerif[e.id] = r.cles[e.id]; });
      return res;
    } catch (e) { return []; }   // copie du poste illisible : tout est relu sur le partage
  }
  /**
   * Après le calcul : fonction activée → copie du poste mise à jour pour les journaux lus en entier (mois changés
   * seulement) ; désactivée → copie de l'agent effacée du poste (une fois par session). Fait en arrière-plan.
   */
  function majMemoire(s) {
    var V = socle('validations', './validations.js');
    if (!s.etat || !V) return null;
    var actif = V.actif(config(s), MP() ? MP().FONCTION : 'memoire-poste'), js = journaux(s);
    s.fileMemoire = (s.fileMemoire || Promise.resolve()).then(async function () {
      if (!actif) {
        if (s.memoireEffacee) return;
        var o = await optionsMemoire(s, js[0] || { nom: '' });
        if (o) { await MP().effacer(o.stockage, o.dossierId, o.agentId); s.memoireEffacee = true; }
        return;
      }
      s.memoireEffacee = false;
      for (var i = 0; i < js.length; i++) {
        var j = js[i];
        if (!j.lectureFaite) continue;
        var o2 = await optionsMemoire(s, j);
        if (!o2) return;
        j.memoireMois = j.memoireMois || {};
        await MP().enregistrer(Object.assign(o2, { evenements: j.evts, cles: j.clesVerif || {}, deja: j.memoireMois }));
        j.lectureFaite = false;
      }
    }).catch(function () { /* copie du poste non tenue : tout sera relu sur le partage */ });
    return s.fileMemoire;
  }
  Session.prototype.attendreMemoire = function () { return this.fileMemoire || Promise.resolve(); };
  Session.prototype.synchroniserUneFois = async function () {
    if (!this.cle) return 0;
    if (this.derniereSynchro && Date.now() - (this.dernierCoffre || 0) > 60000) {
      this.dernierCoffre = Date.now();
      try {
        var coffre = await this.dossier.lireCoffre();
        if (coffre && this.coffre && coffre.version !== this.coffre.version) {
          // Coffre migré vers le trousseau depuis un autre poste : l'ancienne clé n'ouvre plus les comptes
          this.verrouiller();
          this.notifier({ source: 'verrou', message: 'Le dossier a été migré vers le trousseau de clés depuis un autre poste : reconnectez-vous.' });
          return 0;
        }
        if (coffre && this.coffre && coffre.rev !== this.coffre.rev && v2(this) && this.privee8) {
          // Coffre modifié ailleurs (droits, générations) : trousseau confronté au coffre ; accès retiré → verrouillage
          if (!(await confronterTrousseau(this, coffre))) return 0;
        }
        if (coffre && this.coffre && coffre.rev !== this.coffre.rev) {
          var jeuChange = this.formation && JSON.stringify(coffre.formation || null) !== JSON.stringify(this.coffre.formation || null);
          this.coffre = coffre; await lireComptes(this); joindreProvisoires(this);
          var moi = this.utilisateur && this.comptes.filter(function (c) { return c.id === this.utilisateur.id; }, this)[0];
          if (moi) this.utilisateur = moi;
          if (this.formation && !this.accesFormation()) { await this.fermerFormation(); return 0; }
          if (jeuChange) {   // jeu de formation régénéré ou supprimé depuis un autre poste
            if (coffre.formation && this.accesFormation()) { await this.ouvrirFormation(); return 0; }
            await this.fermerFormation(); return 0;
          }
        }
      } catch (e) { /* coffre momentanément illisible : nouvelle tentative plus tard */ }
    }
    // Comptes provisoires arrivés depuis (0.147.0) : avant les saisies, dont ils portent les clés de signature
    var arrives = await lireProvisoires(this);
    if (!this.cle) return 0;
    var js = journaux(this), nouveaux = [], epoque = this.epoque || 0, interruption = null, s = this;
    var parJournal = new Array(js.length), t0 = horloge();
    // Journaux lus par groupes en parallèle (0.116.0) ; résultats repris ensuite dans l'ordre des journaux
    for (var g0 = 0; g0 < js.length; g0 += JOURNAUX_EN_PARALLELE) {
      await Promise.all(js.slice(g0, g0 + JOURNAUX_EN_PARALLELE).map(function (j, i) {
        return lireJournal(s, j).then(function (x) { parJournal[g0 + i] = x; });
      }));
    }
    for (var k = 0; k < js.length; k++) {
      var x = parJournal[k];
      if (x.interruption) interruption = x.interruption;
      nouveaux = nouveaux.concat(x.evenements);
    }
    if (s.chronoEnCours) {
      var lu = horloge() - t0, verif = parJournal.reduce(function (t, x) { return t + x.verification; }, 0);
      // Vérification comptée en temps de calcul (sommée sur les journaux) ; lecture = durée totale moins ce calcul
      chronoAjouter(s, 'verification', Math.min(verif, lu));
      chronoAjouter(s, 'lecture', Math.max(0, lu - verif));
      s.chronoEnCours.saisies += nouveaux.length;
      s.chronoEnCours.memoire = (s.chronoEnCours.memoire || 0) + parJournal.reduce(function (t, x) { return t + x.memoire; }, 0);
      js.forEach(function (j, i) { s.chronoEnCours.journaux[j.nom] = (s.chronoEnCours.journaux[j.nom] || 0) + parJournal[i].duree; });
    }
    // Effacement fait sur un autre poste (ANS-5, 0.103.0) : les saisies effacées et les lots réécrits sortent de la mémoire
    var effaces = idsEffaces(nouveaux, v2(this) && !this.formation && SG() && this.coffre ? (await contexteSignatures(this)).ctx : null);
    if (Object.keys(effaces).length) {
      var avant = this.evts.length;
      oublierSaisies(this, effaces);
      nouveaux = nouveaux.filter(function (e) { return !effaces[e.id]; });
      if (this.evts.length !== avant) { N.oublierEtats(); if (!nouveaux.length) this.recalculer({ source: 'synchro', nouveaux: 0 }); }
    }
    // Journaux oubliés pendant la lecture (clés ou jeu changés) : résultat écarté, la lecture suivante repart de zéro
    if ((this.epoque || 0) !== epoque || this.journauxActifs !== js) return 0;
    this.rejetes = [].concat.apply([], js.map(function (x) { return x.rejetes; }));
    this.interruption = interruption ? String(interruption.message || interruption) : null;
    this.derniereSynchro = Date.now();
    if (nouveaux.length || !this.etat) {
      this.evts = this.evts.concat(sansDoublons(this.evts, nouveaux));
      allegerContenus(this, nouveaux);
      var tc = horloge();
      this.recalculer({ source: 'synchro', nouveaux: nouveaux.length });
      chronoAjouter(this, 'calcul', horloge() - tc);
    } else if (arrives) this.recalculer({ source: 'synchro', nouveaux: 0 });
    else { joindreProvisoires(this); this.notifier({ source: 'synchro', nouveaux: 0 }); }
    if (fermerSiProvisoireClos(this)) return 0;
    majMemoire(this);
    return nouveaux.length;
  };

  // ------------------------------------------- Contenus allégés en mémoire (0.85.0, test de charge du 16 novembre 2026)
  /**
   * Les anciennes versions des documents (chaque enregistrement est une version complète, jusqu'à 1,8 Mo) occupaient
   * l'essentiel de la mémoire au bout de quelques années : seules les GARDER_VERSIONS dernières versions de chaque
   * document et les versions validées gardent leur contenu en mémoire ; les autres sont relues sur le partage à la
   * demande (`relireSaisie`), signature vérifiée. Rien ne change sur le partage.
   */
  var GARDER_VERSIONS = 3;
  function allegerContenus(s, nouveaux) {
    if (s.contenusAlleges && !(nouveaux || []).some(function (e) { return e.type === 'DOC_VERSION' || e.type === 'DOC_VALIDATION'; })) return;
    s.contenusAlleges = true;
    var parDoc = {}, valides = {};
    s.evts.forEach(function (e) {
      var d = e.data;
      if (!d) return;
      if (e.type === 'DOC_VERSION' && typeof d.doc === 'string') (parDoc[d.doc] = parDoc[d.doc] || []).push(e);
      else if ((e.type === 'DOC_VALIDATION' || e.type === 'DOC_STATUT') && typeof d.version === 'string') valides[d.version] = true;
    });
    Object.keys(parDoc).forEach(function (k) {
      var l = parDoc[k].sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
      for (var i = 0; i < l.length - GARDER_VERSIONS; i++) {
        var e = l[i], d = e.data;
        if (valides[e.id] || typeof d.ct !== 'string') continue;
        var x = {};
        Object.keys(d).forEach(function (c) { if (c !== 'ct') x[c] = d[c]; });
        x.ctTaille = d.ct.length;
        e.data = x;   // même objet dans tous les index de la session
      }
    });
  }
  /**
   * Saisie relue sur le partage par son identifiant (contenu allégé en mémoire) : déchiffrée par la clé de son journal et
   * signature vérifiée comme à la lecture ; null si absente, illisible ou écartée.
   */
  Session.prototype.relireSaisie = async function (id) {
    var js = journaux(this);
    for (var k = 0; k < js.length; k++) {
      var j = js[k];
      if (!j.evts.some(function (e) { return e.id === id; })) continue;
      var d = await dossierJournal(this, j, false);
      if (!d) return null;
      var e = null;
      try { e = await d.lireEvenementNom(j.cle, id + '.enc'); } catch (err) { return null; }
      if (!e || e.id !== id) return null;
      if (v2(this) && !this.formation && SG() && this.coffre) {
        var c = await contexteSignatures(this), r = await SG().verifierSaisie(e, c.ctx);
        if (!(r === 'ok' || r === 'provisoire' || r === 'ancienne')) return null;
      }
      return e;
    }
    return null;
  };
  Session.allegerContenus = allegerContenus;

  // ------------------------------------------- Dossier de secours (miroir) et déplacement
  /**
   * Vérifie qu'un dossier peut servir de dossier de secours : vide, ou copie des mêmes données (même coffre d'origine).
   * Retourne 'vide' ou 'meme'.
   */
  Session.prototype.controlerMiroir = async function (autre) {
    if (await this.dossier.memeQue(autre)) throw new Error('C’est le dossier des données lui-même : choisissez un dossier sur un autre partage ou un autre serveur.');
    var coffre = await autre.lireCoffre();
    if (coffre) {
      if (coffre.creeLe !== this.coffre.creeLe) throw new Error('Ce dossier contient d’autres données (autre établissement, autre service ou jeu de démonstration) : choisissez un dossier vide.');
      return 'meme';
    }
    if (autre.coffreIllisible) throw new Error('Ce dossier contient un coffre illisible : choisissez un dossier vide.');
    for await (var k of autre.handle.keys()) { if (k !== 'miroir-etat.json') throw new Error('Ce dossier n’est pas vide : choisissez un dossier vide (ou un dossier de secours de ces mêmes données).'); }
    return 'vide';
  };
  /** Tri d'une copie locale limitée à des services (copie-locale.js) ; null si elle est complète. */
  async function triCopie(s, miroir) {
    var CL = SIC.copieLocale, em = CL && s.etat ? await miroir.lireEtatMiroir() : null, sel = em && CL.selection(config(s), em.id);
    return sel ? { services: sel.services, trier: trieurDe(s, sel) } : null;
  }
  function trieurDe(s, sel) {
    var CL = SIC.copieLocale, index = {};
    s.evts.forEach(function (e) { index[e.id] = e; });
    return CL.trieur(sel, { etat: s.etat, maintenant: Date.now(), evenement: function (id) { return index[id] || null; }, services: function (e) {
      var m = moduleDe(e.type), f = m && m.saisies && (m.saisies.services || m.saisies.cibles);
      try { return f ? f(etatDe(s, m) || {}, e) : null; } catch (x) { return null; }
    } });
  }
  /**
   * Tient à jour, dans le dossier principal, la liste de tri de chaque copie limitée à des services (0.148.0) : le script
   * robocopy et le gardien, sans clé, trient d'après elle. Écrite seulement si elle change ; ce que cet agent ne peut pas
   * lire reste dans l'état d'avant. Retourne le nombre de listes écrites ou retirées.
   */
  Session.prototype.trierCopies = async function () {
    var s = this, CL = SIC.copieLocale, n = 0;
    if (!CL || !this.cle || !this.etat || this.formation || !v2(this)) return 0;
    var cfg = config(this), em = await this.dossier.lireEtatMiroir();
    if (em && em.role === 'secours') return 0;                       // sur une copie : la liste se tient dans le dossier principal
    var tris = await this.dossier.lireTris(), ids = Object.keys(cfg.copieLocale || {}).filter(function (id) { return CL.ID_COPIE.test(id) && CL.selection(cfg, id); }), connus = null;
    for (var i = 0; i < ids.length; i++) {
      var sel = CL.selection(cfg, ids[i]), lu = tris[ids[i]] === undefined ? null : CL.lireListe(tris[ids[i]]);
      if (!connus) {
        connus = [];
        journaux(this).forEach(function (j) { var p = prefixeJournal(s, j.nom); if (/^modules\//.test(p)) j.evts.forEach(function (e) { connus.push(p + N.cheminEvenement(e.id + '.enc')); }); });
      }
      var l = CL.nouvelleListe(lu && lu.chemins, connus, trieurDe(this, sel)), t = CL.ecrireListe(l, sel.services, new Date().toISOString()), neuf = CL.lireListe(t);
      if (lu && lu.services === neuf.services && lu.chemins.join() === neuf.chemins.join()) continue;
      if (!this.cle) return n;
      await this.dossier.ecrireTri(ids[i], t); n++;
    }
    for (var k in tris) if (ids.indexOf(k) < 0) { await this.dossier.ecrireTri(k, null); n++; }
    return n;
  };
  /** Saisies laissées volontairement hors de la copie ouverte (0.146.0) : elles ne comptent pas comme des anomalies. */
  async function absencesVoulues(s) {
    var l = !s.formation && SIC.copieLocale ? await s.dossier.lireCopiePartielle() : null;
    return (s.absencesVoulues = l && l.length ? SIC.copieLocale.absences(l) : null);
  }
  /** Maillons manquants du chaînage, sans ceux laissés volontairement hors de cette copie. */
  Session.prototype.manquantsReels = function () { var a = this.absencesVoulues, part = this.aPart || {}, l = ((this.etat && this.etat.manquants) || []).filter(function (x) { return !part[x.manque]; }); return a ? l.filter(function (x) { return !a.ids.has(x.manque); }) : l; };
  /** Registres purgés par mois (0.158.0) : ce fichier est-il échu ? Il est alors retiré de la copie et n'en revient jamais. */
  function moisEchu(s) {
    if (!s.etat) return null;
    var cfg = config(s), t = Date.now();
    return function (c) {
      var m = /^(connexions|consultations)\/(\d{4})\/(\d{2})\//.exec(c), R = m && (m[1] === 'connexions' ? CX() : CS());
      if (!R) return false;
      return R.moisAPurger([m[2] + '-' + m[3]], t, m[1] === 'connexions' ? R.options(cfg).conservationMois : R.options(cfg).conservationAns).length > 0;
    };
  }
  /** Synchronise le dossier des données et le dossier de secours ; relit les saisies venues du secours. */
  Session.prototype.synchroniserMiroir = async function (miroir, options) {
    options = options || {};
    if (!this.cle || !this.coffre) throw new Error('Session fermée.');
    await this.controlerMiroir(miroir);
    var tri = options.type === 'local' ? await triCopie(this, miroir) : null;
    var r = await this.dossier.synchroniserAvec(miroir, { echu: moisEchu(this), trier: tri && tri.trier, services: tri && tri.services, type: options.type, poste: options.poste || (this.utilisateur && this.utilisateur.nom) || '', filtreEffacements: await filtreEffacements(this), documentEfface: documentEfface(this) });
    if (r.marquesRefusees.length) { try { await this.tracer('MIROIR', { libelle: r.marquesRefusees.length + ' marque(s) d’effacement non authentique(s) ignorée(s) (dossier « ' + miroir.nom + ' ») : aucune saisie supprimée' }); } catch (e) { /* trace facultative */ } }
    if (r.depuisAutre) {
      try { await this.tracer('MIROIR_REPRISE', { libelle: r.depuisAutre + ' fichier(s) repris du dossier de secours « ' + miroir.nom + ' »' }); } catch (e) { /* trace facultative */ }
      if (r.coffre === 'depuis') { this.coffre = await this.dossier.lireCoffre(); await lireComptes(this); joindreProvisoires(this); }
      await this.synchroniser();
    }
    if (options.tracer || r.coffre === 'conflit') { try { await this.tracer('MIROIR', { libelle: 'Synchronisation avec « ' + miroir.nom + ' » : ' + r.versAutre + ' fichier(s) copié(s)' + (r.coffre === 'conflit' ? ' ; coffres différents de même révision, celui du dossier principal retenu' : '') }); } catch (e) { /* trace facultative */ } }
    return r;
  };
  // ---------------------------------------------------------- Restauration depuis le dossier de secours (0.150.0)
  /** Une version s'ouvre-t-elle avec la clé de son journal, sous son nom ? true, false, ou null sans la clé. */
  function verificateurFichiers(s) {
    var cles = {};
    journaux(s).forEach(function (j) { cles[SIC.Dossier.cheminJournal(j.nom).join('/')] = j.cle; });
    return async function (journal, nature, nom, octets) {
      var cle = cles[journal];
      if (!cle) return null;
      try {
        if (nature === 'pieces') { await C.dechiffrerOctets(cle, octets, 'piece:' + nom); return true; }
        var e = await C.dechiffrerJSON(cle, octets, 'evt:' + nom); return !!e && e.id + '.enc' === nom;
      } catch (err) { return false; }
    };
  }
  function exigerRestauration(s) {
    if (!s.cle || !s.coffre) throw new Error('Session fermée.');
    if (s.formation) throw new Error('Restauration possible seulement sur les données réelles (quittez le mode formation).');
    if (!s.peut('INTEGRITE')) throw new Error('Réservé à l’administrateur.');
  }
  /** Compare le dossier des données au dossier de secours choisi (store.comparerSecours). N'écrit rien. */
  Session.prototype.comparerSecours = async function (autre, progres) {
    exigerRestauration(this);
    if ((await this.controlerMiroir(autre)) !== 'meme') throw new Error('Ce dossier est vide : choisissez le dossier de secours de ces données.');
    return this.dossier.comparerSecours(autre, { verifier: verificateurFichiers(this), filtreEffacements: await filtreEffacements(this), progres: progres });
  };
  /**
   * Relit en entier une copie de secours (store.verifierSecours) et inscrit le résultat au journal, avec sa date.
   * Retourne le rapport, complété de `bon`, `copieLe` et `coffreIdentique`.
   */
  Session.prototype.verifierSecours = async function (autre, progres) {
    exigerRestauration(this);
    if ((await this.controlerMiroir(autre)) !== 'meme') throw new Error('Ce dossier est vide : choisissez le dossier de secours de ces données.');
    var em = await autre.lireEtatMiroir(), le = em && em.derniere ? Date.parse(em.derniere) : NaN, demo = this.dossier.mode === 'demo';
    var r = await this.dossier.verifierSecours(autre, { verifier: verificateurFichiers(this), filtreEffacements: await filtreEffacements(this), progres: progres,
      copieLe: isNaN(le) ? 0 : le, marge: demo ? -Infinity : undefined, partielle: !!(await triCopie(this, autre)) });
    r.copieLe = isNaN(le) ? null : le;
    r.coffreIdentique = JSON.stringify(await autre.lireCoffre()) === JSON.stringify(await this.dossier.lireCoffre());
    r.bon = r.lus > 0 && !(r.abimes.length + r.abimesPartout.length + r.manquants.length + r.differentsSansCle.length);
    var ko = r.abimes.length + r.abimesPartout.length + r.differentsSansCle.length;
    await this.tracer('VERIFICATION_SECOURS', { copie: autre.nom, bon: r.bon, libelle: '« ' + autre.nom + ' » : ' + r.lus + ' fichier(s) relu(s), ' + (r.bon ? 'copie complète et lisible' : ko + ' abîmé(s) ou différent(s), ' + r.manquants.length + ' absent(s)') });
    return r;
  };
  /** Dernière vérification d'une copie de secours (journal) : { le, copie, bon }, ou null. */
  Session.prototype.derniereVerification = function () {
    var x = null;
    this.evts.forEach(function (e) { if (e.type === 'COMPTE' && e.data && e.data.action === 'VERIFICATION_SECOURS' && (!x || e.at > x.at)) x = e; });
    return x ? { le: Date.parse(x.at), copie: String(x.data.copie || ''), bon: x.data.bon === true } : null;
  };
  /**
   * Remet les fichiers `chemins` (issus de comparerSecours) depuis le dossier de secours. Cause obligatoire, inscrite au
   * journal. Relit ensuite les données et refait le contrôle d'intégrité. Retourne le rapport de store.restaurerDepuisSecours.
   */
  Session.prototype.restaurerDepuisSecours = async function (autre, chemins, cause, progres) {
    exigerRestauration(this);
    cause = String(cause || '').trim().slice(0, 200);
    if (!cause && !((this.etat && this.etat.config && this.etat.config.sauvegarde) || {}).causeFacultative) throw new Error('Indiquez la cause.');
    if ((await this.controlerMiroir(autre)) !== 'meme') throw new Error('Ce dossier est vide : choisissez le dossier de secours de ces données.');
    var r = await this.dossier.restaurerDepuisSecours(autre, chemins, { verifier: verificateurFichiers(this), progres: progres });
    var remis = new Set(r.remis.map(function (c) { return c.split('/').pop(); })), charges = {};
    journaux(this).forEach(function (j) { j.evts.forEach(function (e) { charges[e.id + '.enc'] = true; }); });
    journaux(this).forEach(function (j) {
      remis.forEach(function (nom) { if (!charges[nom]) j.connus.delete(nom); });
      j.rejetes = j.rejetes.filter(function (x) { return !remis.has(x.nom); });
      j.lectureComplete = 0;   // une saisie remise peut être d'un mois clos : lecture complète
    });
    this.rejetes = this.rejetes.filter(function (x) { return !remis.has(x.nom); });
    if (chemins.length) await this.tracer('RESTAURATION_SECOURS', { libelle: r.remis.length + ' fichier(s) remis depuis le dossier de secours « ' + autre.nom + ' », ' + r.misDeCote + ' mis de côté (quarantaine/' + r.dossier + ')' + (r.refuses.length ? ', ' + r.refuses.length + ' refusé(s)' : '') + '. Cause : ' + (cause || 'non précisée') });
    await this.synchroniser();
    await this.verifierIntegrite();
    return r;
  };
  /**
   * Échange de saisies avec les autres postes du service sans réseau (0.144.0), par un dossier relais ou une clé navette.
   * Une saisie reçue doit s'ouvrir avec la clé de son journal, sous son nom et à son jour ; si l'agent n'a pas cette clé,
   * elle est reçue sans être lue, comme lors d'une copie du dossier. Signatures et chaînage : contrôlés à la lecture.
   */
  Session.prototype.echangerSaisies = async function (autre, options) {
    if (!this.cle || !this.coffre) throw new Error('Session fermée.');
    if (this.formation) throw new Error('Échange possible seulement sur les données réelles (quittez le mode formation).');
    if (!v2(this)) throw new Error('Échange impossible avec un ancien coffre : l’administrateur doit d’abord le mettre à niveau.');
    var js = {}, s = this;
    journaux(this).forEach(function (j) { js[SIC.Dossier.cheminJournal(j.nom).join('/')] = j.cle; });
    var r = await this.dossier.echangerAvec(autre, Object.assign({}, options, { donnees: this.coffre.creeLe, filtreEffacements: await filtreEffacements(this), comptes: provisoiresActifs(this), verifierCompte: async function (o) { return !!(await verifierProvisoire(s, o, await SG().contexte(s.coffre, s.controle && s.controle.etat))); }, verifier: async function (chemin, nom, octets) {
      var p = chemin.split('/evenements/'), cle = js[p[0]];
      if (!cle) return true;
      try { var e = await C.dechiffrerJSON(cle, octets, 'evt:' + nom); return !!e && e.id + '.enc' === nom && String(e.at).slice(0, 10).replace(/-/g, '/') === p[1].split('/').slice(0, 3).join('/'); } catch (err) { return false; }
    } }));
    if (r.recues || r.comptes) await this.synchroniser();
    if (options.tracer || r.refusees.length || r.differentes.length) { try { await s.tracer('ECHANGE_POSTES', { libelle: (options.libelle || 'Dossier relais') + ' : ' + r.envoyees + ' saisie(s) envoyée(s), ' + r.recues + ' reçue(s)' + (r.refusees.length ? ', ' + r.refusees.length + ' refusée(s)' : '') + (r.differentes.length ? ', ' + r.differentes.length + ' différente(s) de celle de ce poste, laissée(s) de côté' : '') }); } catch (e) { /* trace facultative */ } }
    return r;
  };
  /**
   * Prépare un nouveau poste pendant un incident (0.145.0) : il est déclaré ici, puis les données (déclaration comprise)
   * sont copiées dans `cible` (vide). `d` : { service, libelle, nom }. Retourne le nombre de fichiers copiés.
   */
  Session.prototype.preparerPoste = async function (cible, d, progres) {
    if (!this.cle || !this.coffre) throw new Error('Session fermée.');
    if (this.formation) throw new Error('Possible seulement sur les données réelles (quittez le mode formation).');
    if (await this.dossier.memeQue(cible)) throw new Error('C’est le dossier des données lui-même : choisissez un dossier vide.');
    if (!(await cible.estVide())) throw new Error('Ce dossier n’est pas vide : choisissez un dossier vide. Rien n’y a été écrit.');
    var id = 'm' + C.hex(C.aleatoire(6));
    await this.enregistrer('SECOURS_POSTE', { service: d.service, poste: id, etat: 'ajoute', libelle: d.libelle, nom: d.nom });
    try {
      var n = await this.dossier.preparerPoste(cible, { id: id, poste: d.libelle, filtreEffacements: await filtreEffacements(this), progres: progres });
      try { await this.tracer('POSTE_PREPARE', { libelle: 'Copie des données préparée pour le poste « ' + d.libelle + ' » : ' + n + ' fichier(s)' }); } catch (e) { /* trace facultative */ }
      return n;
    } catch (e) {
      try { await this.enregistrer('SECOURS_POSTE', { service: d.service, poste: id, etat: 'retire', libelle: d.libelle, motif: 'Copie interrompue', nom: d.nom }); } catch (x) { /* le poste reste à retirer à la main */ }
      throw e;
    }
  };
  /** Déplace toutes les données vers `cible` (vide) ; ce dossier est ensuite marqué « déplacé » et ne s'ouvre plus. */
  Session.prototype.deplacerDonnees = async function (cible, progres) {
    if (!this.peut('CONFIG')) throw new Error('Réservé à l’administrateur.');
    if (this.formation) throw new Error('Quittez le mode formation avant de déplacer les données.');
    if (await this.dossier.memeQue(cible)) throw new Error('Choisissez un autre dossier que le dossier actuel.');
    await this.tracer('DEPLACEMENT', { libelle: 'Données déplacées de « ' + this.dossier.nom + ' » vers « ' + cible.nom + ' »' });
    return this.dossier.deplacerVers(cible, { par: this.utilisateur.nom, progres: progres });
  };

  // ---------------------------------------------------------- Mode formation
  /*
   * Le jeu de formation est un second jeu de données, entièrement fictif, rangé dans le
   * sous-dossier « formation » du dossier principal, chiffré avec sa propre clé. Cette clé est
   * conservée dans le coffre, chiffrée par la clé des données réelles : seul un agent connecté
   * avec son vrai compte peut l'ouvrir, avec ses vrais rôles et services. À la connexion, chaque
   * agent dont l'accès au mode formation n'a pas été désactivé choisit entre les données réelles
   * et le jeu de formation. Les comptes, mots de passe et clés restent ceux du coffre réel.
   */
  Session.prototype.jeuFormation = function () { return (this.coffre && this.coffre.formation) || null; };

  /**
   * Crée le jeu de formation (première ouverture par un agent) ou le recrée en effaçant
   * l'ancien (administrateur), à partir des saisies fictives fournies.
   */
  Session.prototype.creerFormation = async function (saisies, libelle) {
    var admin = this.roles().indexOf('ADMIN') >= 0;
    if (!(admin || (this.accesFormation() && !this.jeuFormation()))) throw new Error('Seul un administrateur peut régénérer le jeu de formation.');
    if (this.formation) throw new Error('Revenez d’abord aux données réelles.');
    var s = this;
    var handle = await this.dossier.sousDossier(cheminFormation(), true);
    var df = new SIC.Dossier(handle, 'formation');
    await df.vider();
    await df.ecrireFichier(handle, 'FORMATION-LISEZMOI.txt', new TextEncoder().encode(
      'Jeu de données FICTIVES de Tessera Santé (module ' + (moduleActif().libelle || 'Isocont') + '), utilisé pour la formation et les tests.\r\n' +
      'Ne pas ouvrir ce dossier comme dossier principal. Il peut être supprimé sans perte de données réelles :\r\n' +
      'le formateur le recrée depuis l’application (bouton « Mode formation »).\r\n'));
    var cle = await C.nouvelleCleDonnees();
    var at = new Date().toISOString();
    var lot = { v: 1, id: SIC.horodatageCompact(at) + '_' + this.utilisateur.id + '_' + id8(), at: at, by: this.utilisateur.id, type: 'LOT', data: { evenements: saisies, libelle: libelle || 'Jeu de formation' }, prec: null };
    await signerSaisie(this, lot);
    await df.ecrireEvenement(cle, lot);
    var protege = C.b64(await C.chiffrerJSON(jeuModule(this), { k: await C.exporterCle(cle) }, 'formation'));   // sous la clé du module
    await this.modifierCoffre(async function (coffre) {
      coffre.formation = { cle: protege, creeLe: at, par: s.utilisateur.nom };
    });
    await this.tracer('FORMATION_CREEE', { saisies: saisies.length });
  };

  /**
   * Bascule la session sur le jeu de formation. `generer(config)` fournit les saisies fictives
   * si le jeu n'existe pas encore (il est alors créé à partir du paramétrage réel).
   */
  Session.prototype.ouvrirFormation = async function (generer) {
    if (!this.accesFormation()) throw new Error('L’accès au mode formation est désactivé pour ce compte.');
    if (!this.jeuFormation()) this.coffre = await this.dossier.lireCoffre();
    if (!this.jeuFormation()) {
      if (!generer) throw new Error('Le jeu de formation n’existe pas encore.');
      await this.creerFormation(await generer(this.etat.config), 'Jeu de formation (données fictives)');
    }
    var jeu = this.jeuFormation();
    var o = await C.dechiffrerJSON(jeuModule(this), C.deb64(jeu.cle), 'formation');
    this.cleDonnees = await C.importerCle(o.k);
    this.donnees = new SIC.Dossier(await this.dossier.sousDossier(cheminFormation(), false), 'formation');
    this.formation = true;
    oublierJournaux(this);
    await this.synchroniser();
  };

  /** Revient aux données réelles. */
  Session.prototype.fermerFormation = async function () {
    this.donnees = null; this.cleDonnees = null; this.formation = false;
    var coffre = await this.dossier.lireCoffre();
    if (!(await confronterTrousseau(this, coffre))) return;
    this.coffre = coffre;
    oublierJournaux(this);
    await this.synchroniser();
  };

  // Actes de l'administrateur (correctif du 15 novembre 2026) : les remises de clés qu'ils font naître sont approuvées ;
  // celles qui attendaient déjà, ou qu'une lecture du dossier amène pendant l'acte, restent à confirmer.
  ['modifierRoles', 'creerComptes', 'validerCompteProvisoire'].forEach(function (n) {
    var f = Session.prototype[n];
    Session.prototype[n] = function () { var s = this, args = arguments; return acte(s, function () { return f.apply(s, args); }); };
  });
  (function () {
    var f = Session.prototype.enregistrer;
    Session.prototype.enregistrer = function (type) {
      var s = this, args = arguments;
      if (type !== 'CONFIG' && type !== 'ANNULATION' && type !== 'LOT') return f.apply(s, args);
      return acte(s, function () { return f.apply(s, args); });
    };
    var g = Session.prototype.synchroniserUneFois;
    Session.prototype.synchroniserUneFois = async function () {
      var a0 = this.acte, avant = a0 ? nonTenues(this) : null;
      var r = await g.apply(this, arguments);
      var a1 = this.acte;
      // Droits amenés par la lecture du dossier pendant un acte : ils ne viennent pas de l'acte, ils attendent
      if (a1 && gardien(this)) { var apres = nonTenues(this); Object.keys(apres).forEach(function (k) { if (!(a1 === a0 && avant[k])) a1.avant[k] = true; }); }
      return r;
    };
  })();

  SIC.Session = Session;
})(typeof self !== 'undefined' ? self : this);
