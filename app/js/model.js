// SPDX-License-Identifier: EUPL-1.2
/*
 * Modèle — reconstitution de l'état à partir du journal d'événements.
 * Aucun événement n'est jamais modifié : les corrections et annulations
 * sont elles-mêmes des événements. Les conflits (deux saisies concurrentes
 * sur la même donnée d'une même mesure) sont détectés et listés pour arbitrage.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'), require('./noyau-journal.js'), require('./droits.js'), require('./exports-rangement.js'));
  else (root.SIC = root.SIC || {}).model = factory(root.SIC.rules, root.SIC.noyauJournal, root.SIC.droits, root.SIC.exportsRangement);
})(typeof self !== 'undefined' ? self : this, function (rules, N, Droits, X) {
  'use strict';

  var H = rules.H, J = rules.J;

  // ---------------------------------------------------------------- Rôles et accès d'Isocont (règles : socle, droits.js)
  var ROLES = {
    IDE: 'IDE',
    AS: 'Aide-soignant(e)',
    SECRETAIRE: 'Secrétaire',
    CADRE: 'Cadre de santé',
    // Cadre supérieur de santé (0.27.2, décision du porteur du 11 novembre 2026) : cadre de tous les services de son pôle ;
    // un compte qui porte ce rôle porte aussi le rôle Cadre (ajouté d'office), il a donc tout ce que fait le cadre
    CADRE_SUP: 'Cadre supérieur de santé',
    // Rôles de lecture (0.27.3, décisions du porteur du 11 novembre 2026) : médecins chefs (services, pôle), administrateur
    // de garde (identité des patients en initiales), directeur des soins ; accès réglables dans « Rôles et accès »
    // Médecin (0.28.1) : réserve des salles, échange des messages, reçoit les alertes, lit les modules, saisit ses présences
    MEDECIN: 'Médecin',
    MEDECIN_CHEF_SERVICE: 'Médecin chef de service',
    MEDECIN_CHEF_POLE: 'Médecin chef de pôle',
    ADMIN_GARDE: 'Administrateur de garde',
    DIRECTEUR_SOINS: 'Directeur des soins',
    // Intervenant extérieur (0.31.0, lot D) : bénévole, enseignant, libéral, étudiant… ; aucun module par défaut sauf
    // l'agenda de ses activités, identité des patients en initiales, compte daté
    INTERVENANT: 'Intervenant extérieur',
    ADMIN: 'Administrateur'
  };
  /** Rôles d'un compte, complétés : le cadre supérieur est aussi cadre. */
  function rolesComplets(roles) { var r = (roles || []).slice(); if (r.indexOf('CADRE_SUP') >= 0 && r.indexOf('CADRE') < 0) r.push('CADRE'); return r; }
  /**
   * Pôles (0.27.2) : regroupements de services réglés par l'administrateur (`config.poles` = [{ code, libelle,
   * services }]), validés à la lecture (service inconnu écarté, un service dans un seul pôle).
   */
  function poles(config) {
    var connus = ((config && config.services) || []).map(function (x) { return x.code; }), pris = {};
    return (Array.isArray(config && config.poles) ? config.poles : []).filter(function (p) { return p && /^[A-Za-z0-9_-]{1,20}$/.test(p.code || '') && String(p.libelle || '').trim(); })
      .map(function (p) { return { code: p.code, libelle: String(p.libelle).trim().slice(0, 80), services: (Array.isArray(p.services) ? p.services : []).filter(function (s) { if (connus.indexOf(s) < 0 || pris[s]) return false; pris[s] = 1; return true; }) }; });
  }
  function poleDe(config, service) { return poles(config).filter(function (p) { return p.services.indexOf(service) >= 0; })[0] || null; }
  /**
   * Comptes qui suivent un pôle (14 novembre 2026, cadre supérieur de santé, médecin chef de pôle) : `config.comptesPoles`
   * = { <compte>: <pôle> }. Leurs services sont ceux du pôle ; quand l'administrateur change les pôles, son poste remet les
   * services de ces comptes à jour par la voie habituelle (remise ou retrait des clés des services, inscrit au journal).
   */
  function poleSuivi(config, compteId) {
    var c = (config && config.comptesPoles) || {}, code = c[compteId];
    return code ? poles(config).filter(function (p) { return p.code === code; })[0] || null : null;
  }
  /** Comptes actifs dont les services ne sont plus ceux de leur pôle : [{ compte, pole, services, ajoutes, retires }]. */
  function ecartsPoles(config, comptes) {
    return (comptes || []).filter(function (c) { return c && c.actif !== false; }).map(function (c) {
      var p = poleSuivi(config, c.id);
      if (!p) return null;
      var act = c.services || [], aj = p.services.filter(function (s) { return act.indexOf(s) < 0; }), re = act.filter(function (s) { return p.services.indexOf(s) < 0; });
      return aj.length || re.length ? { compte: c, pole: p, services: p.services.slice(), ajoutes: aj, retires: re } : null;
    }).filter(Boolean);
  }

  // Rôles qui exigent au moins un service affecté.
  var ROLES_DE_SERVICE = ['IDE', 'AS', 'SECRETAIRE', 'CADRE', 'CADRE_SUP', 'MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE', 'INTERVENANT'];

  // Types d'événements autorisés par rôle. L'IDE dispose en permanence des
  // actions JLD (usage prévu le week-end et en l'absence de la secrétaire).
  var DROITS = {
    IDE: ['PATIENT', 'SEJOUR', 'MODE_HOSPI', 'INTERVENANT', 'PRISE_EN_CHARGE', 'MESURE_DEBUT', 'MESURE_FIN', 'PAUSE', 'REPRISE', 'TIERS', 'PROFESSIONNEL', 'JLD', 'INFORMATION', 'TRANSFERT', 'SOMATIQUE', 'SOMATIQUE_RETOUR', 'RECOURS', 'PROPOSITION', 'ENTRETIEN'],
    // AS : ni création ni correction des fiches patient (décision du porteur du 7 novembre 2026), sinon comme l'IDE
    AS: ['MODE_HOSPI', 'MESURE_DEBUT', 'MESURE_FIN', 'PAUSE', 'REPRISE', 'TIERS', 'PROFESSIONNEL', 'JLD', 'INFORMATION', 'TRANSFERT', 'SOMATIQUE', 'SOMATIQUE_RETOUR', 'RECOURS', 'PROPOSITION', 'ENTRETIEN'],
    SECRETAIRE: ['PATIENT', 'SEJOUR', 'MODE_HOSPI', 'INTERVENANT', 'PRISE_EN_CHARGE', 'JLD', 'RECOURS'],   // fiches patient : IDE, secrétaire et cadre par défaut (décision du 4 novembre 2026)
    CADRE: ['PATIENT', 'SEJOUR', 'MODE_HOSPI', 'INTERVENANT', 'PRISE_EN_CHARGE', 'MESURE_DEBUT', 'MESURE_FIN', 'PAUSE', 'REPRISE', 'TIERS', 'PROFESSIONNEL', 'JLD', 'INFORMATION', 'TRANSFERT', 'SOMATIQUE', 'SOMATIQUE_RETOUR', 'RECOURS', 'ENTRETIEN', 'CORRECTION', 'REFUS_PROPOSITION', 'ANNULATION', 'STATS', 'FUSION'],
    ADMIN: ['CONFIG', 'ANNULATION', 'COMPTE', 'LOT', 'INTEGRITE']
  };

  /**
   * Accès regroupés, cochés pour chaque rôle (Administration → Comptes et sécurité → Rôles et accès).
   * Chaque accès ouvre un ou plusieurs types de saisie (ou d'action) contrôlés par `peut`.
   * Le rôle Administrateur est fixe : droits d'administration, non modifiable (choix du porteur).
   */
  var ACCES = [
    { code: 'patients', libelle: 'Fiches patient : créer et corriger, mode d’hospitalisation, séjours (module Patients)', types: ['PATIENT', 'SEJOUR', 'MODE_HOSPI', 'INTERVENANT', 'PRISE_EN_CHARGE'] },
    { code: 'mesures', libelle: 'Début et fin des mesures, changement de lieu, mode d’hospitalisation saisi avec la mesure', types: ['MESURE_DEBUT', 'MESURE_FIN', 'MODE_HOSPI'] },
    { code: 'pauses', libelle: 'Pauses (levées temporaires) et reprises', types: ['PAUSE', 'REPRISE'] },
    { code: 'tiers', libelle: 'Information du tiers', types: ['TIERS'] },
    { code: 'jld', libelle: 'Envois au JLD et décisions reçues', types: ['JLD'] },
    { code: 'recours', libelle: 'Recours et appels', types: ['RECOURS'] },
    { code: 'surveillance', libelle: 'Surveillance : professionnels par poste', types: ['PROFESSIONNEL'] },
    { code: 'alertes', libelle: 'Tracer l’information demandée par une alerte', types: ['INFORMATION'] },
    { code: 'parcours', libelle: 'Transferts, soins somatiques ou urgences', types: ['TRANSFERT', 'SOMATIQUE', 'SOMATIQUE_RETOUR'] },
    { code: 'entretien', libelle: 'Entretien après la mesure', types: ['ENTRETIEN'] },
    { code: 'proposition', libelle: 'Proposer une correction (validée ensuite par un cadre)', types: ['PROPOSITION'] },
    { code: 'correction', libelle: 'Corriger une saisie, valider ou refuser les corrections proposées', types: ['CORRECTION', 'REFUS_PROPOSITION'] },
    { code: 'annulation', libelle: 'Annuler une saisie (mesures et patients)', types: ['ANNULATION'] },
    { code: 'fusion', libelle: 'Fusionner deux fiches patient', types: ['FUSION'] },
    { code: 'stats', libelle: 'Statistiques : saisir les effectifs', types: ['STATS'] },
    { code: 'communication', libelle: 'Registre pour communication (CADA) et export des données d’un patient', types: ['EDITION_CADA', 'EXPORT_PATIENT'] }
  ];

  var TYPES_ADMIN = ['CONFIG', 'ANNULATION', 'COMPTE', 'LOT', 'INTEGRITE', 'EDITION_CADA', 'EXPORT_PATIENT'];

  var ROLES_FOURNIS = ['IDE', 'AS', 'SECRETAIRE', 'CADRE', 'CADRE_SUP', 'MEDECIN', 'MEDECIN_CHEF_SERVICE', 'MEDECIN_CHEF_POLE', 'ADMIN_GARDE', 'DIRECTEUR_SOINS', 'INTERVENANT'];

  // Onglets que l'établissement peut masquer rôle par rôle (demande du porteur).
  // (Journal : réglage « Journal des saisies » du rôle ; Administration : administrateur seulement.)
  var ONGLETS_MASQUABLES = ['tableau', 'mesures', 'patients', 'jld', 'surveillance', 'registre', 'stats'];

  var D = Droits.creer({
    roles: ROLES, rolesDeService: ROLES_DE_SERVICE, droits: DROITS, acces: ACCES, typesAdmin: TYPES_ADMIN, rolesFournis: ROLES_FOURNIS,
    ongletsMasquables: ONGLETS_MASQUABLES,
    typesEnPlus: { CADRE: ['EDITION_CADA', 'EXPORT_PATIENT'] },   // registre communiqué et droit d'accès : cadre par défaut
    rolesJournalComplet: ['CADRE'],                               // journal complet par défaut (choix du porteur)
    ongletRegistreSeul: 'registre',
    module: 'isocont',
    rolesEncadrement: ['CADRE']                                   // consultation des services où le module est désactivé
  });
  var accesFormation = D.accesFormation, accesDefaut = D.accesDefaut, rolesConfig = D.rolesConfig, libRole = D.libRole, peut = D.peut;
  var voitTousServices = D.voitTousServices, exigeService = D.exigeService, servicesDe = D.servicesDe;
  var NIVEAUX_JOURNAL = D.NIVEAUX_JOURNAL, niveauJournal = D.niveauJournal, ongletVisible = D.ongletVisible, registreSeul = D.registreSeul;

  // Saisies propres à l'administration (comptes, paramétrage, imports, intégrité) : journal complet seulement.
  var TYPES_JOURNAL_ADMIN = { CONFIG: 1, COMPTE: 1, LOT: 1, INTEGRITE: 1 };

  /**
   * Services concernés par une saisie (état réduit `st`) : service de la mesure et de ses segments, du patient et de
   * ses mesures, de la saisie elle-même ; annulation : ceux de la saisie annulée. [] si aucun (saisie d'administration).
   */
  function servicesSaisie(st, e, profondeur) {
    var d = (e && e.data) || {}, res = {};
    if (TYPES_JOURNAL_ADMIN[e.type]) return [];
    function mesure(id) {
      var m = st.mesures[id];
      if (!m) return;
      if (m.service) res[m.service] = 1;
      (m.segments || []).forEach(function (x) { if (x.service) res[x.service] = 1; });
    }
    function patient(id) {
      var pid = ciblePatient(st, id), p = st.patients[pid];
      if (p && p.service) res[p.service] = 1;
      Object.keys(st.mesures).forEach(function (k) { if (st.mesures[k].patientId === pid) mesure(k); });
    }
    if (d.service) res[d.service] = 1;
    if (d.mesureId) mesure(d.mesureId);
    if (d.patientId) patient(d.patientId);
    if (e.type === 'FUSION') { patient(d.garde); patient(d.absorbe); }
    if (d.proposition && st.propositions[d.proposition]) mesure(st.propositions[d.proposition].mesureId);
    if (d.cible && (profondeur || 0) < 5) {
      var c = st.parId[d.cible];
      if (c) servicesSaisie(st, c, (profondeur || 0) + 1).forEach(function (x) { res[x] = 1; });
    }
    return Object.keys(res);
  }

  /**
   * Services sur lesquels une saisie agit (activation du module par service) : service indiqué dans la saisie, service
   * qui suit la mesure concernée, service de la fiche pour une saisie de fiche patient ; pour une annulation, ceux de la
   * saisie annulée. Plus étroit que `servicesSaisie` (visibilité du journal), qui compte aussi les autres mesures du patient.
   */
  function servicesCibles(st, e, profondeur) {
    var d = (e && e.data) || {}, res = {};
    if (TYPES_JOURNAL_ADMIN[e.type]) return [];
    if (d.service) res[d.service] = 1;
    if (d.mesureId && st.mesures[d.mesureId] && st.mesures[d.mesureId].service) res[st.mesures[d.mesureId].service] = 1;
    if ((e.type === 'PATIENT' || e.type === 'MODE_HOSPI') && d.patientId) {
      var p = st.patients[ciblePatient(st, d.patientId)];
      if (p && p.service && !d.service) res[p.service] = 1;
    }
    if (d.proposition && st.propositions[d.proposition]) { var mp = st.mesures[st.propositions[d.proposition].mesureId]; if (mp && mp.service) res[mp.service] = 1; }
    if (d.cible && (profondeur || 0) < 5) {
      var c = st.parId[d.cible];
      if (c) servicesCibles(st, c, (profondeur || 0) + 1).forEach(function (x) { res[x] = 1; });
    }
    return Object.keys(res);
  }

  /** Saisies du journal visibles par un compte (règle du socle, services d'une saisie selon Isocont). */
  function journalVisible(st, compte, config) {
    return D.journalVisible(st.journal, compte, config, function (e) { return servicesSaisie(st, e); });
  }

  // --------------------------------------------------------- Configuration
  var CONFIG_DEFAUT = {
    etablissement: '',
    services: [{ code: 'U1', libelle: 'Unité 1' }],
    lieuxCSI: { U1: ['CSI 1', 'CSI 2'] },
    psychiatres: [],
    periodes: [
      { code: 'M', libelle: 'Matin', debut: '07:00', fin: '14:00' },
      { code: 'AM', libelle: 'Après-midi', debut: '14:00', fin: '21:00' },
      { code: 'N', libelle: 'Nuit', debut: '21:00', fin: '07:00' }
    ],
    periodesService: {},       // surcharge par service : { U1: [ ...périodes ] }
    modesHospitalisation: [
      { code: 'SDT', libelle: "Soins à la demande d'un tiers", contrainte: true },
      { code: 'SDTU', libelle: "Soins à la demande d'un tiers en urgence", contrainte: true },
      { code: 'SPI', libelle: 'Soins pour péril imminent', contrainte: true },
      { code: 'SDRE', libelle: "Soins sur décision du représentant de l'État", contrainte: true },
      { code: 'SL', libelle: 'Soins libres', contrainte: false },
      { code: 'SL mineur', libelle: 'Soins libres - mineur', contrainte: false }
    ],
    parametres: {},            // surcharges des PARAMETRES_DEFAUT par type
    delaiModeHospiHeures: 12,  // registre : bascule SL -> contrainte retenue si < 12 h
    compteursRegistre: {},     // { U1: { 2026: 37 } } : dernier numéro déjà utilisé (registre papier antérieur)
    registreFige: {},          // { U1: { 2025: true } } : années dont les mesures importées gardent la numérotation du classeur
    derniersClasseur: {},      // { U1: { 2025: 37 } } : dernier numéro du registre du classeur importé (pour recalculer le compteur)
    registreFigeMesures: {},   // { mesureId: true|false } : décision mesure par mesure, prioritaire sur le choix de l'année
    decompte: {},              // masques du décompte JLD : { '*': masque de l'établissement, U1: masque du service } (voir masqueDecompte)
    inactiviteMinutes: 10,
    // Levées temporaires : retrancher les pauses des décomptes, reprise automatique à l'heure prévue, seuils (h).
    // Onglet Patients : colonnes annuelles, chacune regroupant des catégories du registre (A à E) ;
    // `alerte` : la colonne devrait rester à 0 (affichée en rouge sinon).
    colonnesPatients: [
      { libelle: 'Isolement seul', categories: ['A', 'B'], alerte: false },
      { libelle: 'Contention seule', categories: ['D', 'E'], alerte: true },
      { libelle: 'Isolement + contention', categories: ['C'], alerte: false }
    ],
    // active : bouton Pause disponible (toujours vrai si les pauses sont déduites) ;
    // portee : toujours 'jld' depuis 0.83.0 (la déduction ne vaut que pour les délais du juge ; le registre coupe les entrées aux pauses) ;
    // colonneRegistre : colonne « Levée temporaire » du registre (entrées arrêtées par une pause ou ouvertes par une reprise).
    // contentionSeule : réglage retiré en 0.83.0 (toujours 'isolement' : pause de la contention seule = isolement seul, entrée A).
    // verrouContention : interdit la pause de l'isolement seul pendant une contention (pause commune ou fin de la contention).
    pauses: { active: true, retrancher: false, portee: 'jld', contentionSeule: 'isolement', verrouContention: false, colonneRegistre: true, repriseAuto: false, alerteHeures: 12, refusHeures: 48 },
    // Cas particuliers (Administration → Cas particuliers), voir optionsCas :
    // mainleveeType : 'tout' (toute nouvelle mesure) ou 'meme' (même type) dans les 48 h suivant une mainlevée du JLD ;
    // mainleveeInfoSansDelai : l'information du JLD de cette nouvelle mesure est due sans délai (art. L. 3222-5-1, II) ;
    // debutAilleurs : saisie d'une mesure débutée avant l'arrivée dans le service (urgences, autre établissement).
    // somatique : passage en soins somatiques ou aux urgences pendant une mesure — 'poursuite-service' (la mesure continue,
    // lieu changé, comptée au registre du service), 'poursuite-registre' (comptée au registre du service `serviceSomatique`,
    // ex. « Hébergement somatique » ou « Urgences »), 'suspension' (mesure suspendue jusqu'au retour, période non comptée),
    // 'arret' (la mesure prend fin ; une nouvelle mesure est saisie au retour si besoin).
    // septJours (0.76.0) : délai de sept jours des mesures d'isolement longues (après deux décisions de maintien) —
    // 'decision' (recommandé, par défaut) : compté aussi depuis la précédente décision du juge, échéance la plus proche
    // retenue ; 'debut' : depuis le début de la mesure seulement, comme le classeur V1.3 (voir rules.septJours).
    casParticuliers: { mainleveeType: 'tout', mainleveeInfoSansDelai: true, debutAilleurs: true, somatique: 'poursuite-service', serviceSomatique: '', septJours: 'decision' },
    // Qualité (Administration → Registre et statistiques), voir optionsQualite : motif du recours et entretien après
    // la mesure, facultatifs ; traces de surveillance aussi pour les mesures hors CSI ; durée de conservation (années).
    qualite: { motifRecours: false, motifsRecours: ['Prévention d’une violence imminente envers autrui', 'Prévention d’un passage à l’acte auto-agressif imminent', 'Agitation avec mise en danger', 'Risque de fugue avec mise en danger', 'Autre'],
      entretien: false, nomEntretien: 'Entretien après la mesure', surveillanceHorsCSI: false, conservationAns: 0 },
    rapportsAnnuels: {},
    sauvegarde: { rappelJours: 7, causeFacultative: false, rappelVerification: 90 },
    // Nom des lieux dédiés à l'isolement dans les textes de l'outil (sigle, libellé, pluriel) — Établissement et services
    lieuIsolement: { court: 'CSI', long: 'chambre de soins intensifs', longs: 'chambres de soins intensifs' },
    // Information du tiers : fonctions proposées en plus du psychiatre (toujours en tête, la loi confiant cette
    // information au médecin). Chaque établissement complète la liste selon son organisation.
    informateursTiers: [{ code: 'IDE', libelle: 'IDE' }],
    // Organisation des envois au JLD, affichée en tête de l'onglet JLD (texte libre de l'établissement ; vide = rien d'affiché)
    organisationJLD: '',
    // Désignation du juge (0.77.0, constat J1 de l'audit) : le juge des libertés et de la détention est devenu le
    // « magistrat du siège du tribunal judiciaire » (art. L. 3222-5-1 CSP, depuis le 1er septembre 2024). `court`
    // remplace « JLD » dans les écrans et les exports ; `long`, l'appellation complète. Voir libelleJuge.
    libelleJuge: { court: 'juge', long: 'magistrat du siège du tribunal judiciaire' },
    // Listes de l'établissement (voir listesConfig) : fonctions des professionnels de surveillance, motifs de pause,
    // motifs de fin propres (ajoutés à ceux de l'outil), raccourcis de durée des pauses (minutes)
    listes: { fonctionsSurveillance: ['IDE', 'AS', 'ASH', 'Psychiatre', 'Médecin', 'Cadre de santé', 'Autre'],
      motifsPause: ['Repas', 'Hygiène, douche', 'Visite', 'Appel téléphonique', 'Sortie accompagnée dans l’unité', 'Activité thérapeutique', 'Examen ou soin', 'Autre'],
      motifsFin: [], raccourcisPause: [30, 60, 120, 240] },
    // Points de vigilance « cumul élevé » sur 15 jours (heures) : rouge et orange, par type de mesure
    vigilance: { isolementRouge: 48, contentionRouge: 24, isolementJaune: 24, contentionJaune: 12 },
    // Affichage : mesures terminées visibles dans la liste (jours), contact et consigne de l'écran de connexion, logo (image data:)
    affichage: { mesuresTermineesJours: 15, contact: '', consigne: '', logo: '' },
    // Dossier de secours (miroir) : attendu ou non, nom du dossier (le lien est propre à chaque poste) — Administration → Sauvegardes et exports
    miroir: { attendu: false, nom: '' },
    // Services copiés sur chaque poste qui a une copie locale ({ <copie>: { services, jours, personnel } }) ; vide : tout est copié
    copieLocale: {},
    // Gardien des postes (0.151.0, gardien.js) : réglages communs enregistrés pour les postes ; désactivé par défaut
    gardien: { actif: false, frequences: { locale: 30, secours: 15, integrite: 60 }, secours: { chemin: '', seuil: 20 }, echanges: { relais: '', navette: false, delai: 2, frequence: 2, cles: [] }, usb: { delai: 72, frequence: 240, chiffree: false, cles: [] }, usbDepose: false, dpi: { frequence: 60, garde: 7, delai: 36, sources: [] }, dpiDepose: null, enregistreLe: '' },
    // Comptes provisoires créés pendant un incident (0.147.0) : jours avant la suspension d'un compte non validé, et
    // décisions prises (fermeture par le cadre, refus par l'administrateur)
    pilote: { points: {} },   // « Prêt pour le pilote » (pilote.js, 0.157.0) : points notés par l'administrateur
    comptesProvisoires: { jours: 7 }, comptesProvisoiresDecisions: { liste: {} },
    // Bloquer le changement de dossier sur les postes (déblocage par un administrateur) — Administration → Comptes et sécurité
    verrouDossier: false,
    // Page GitHub : vérifier que la version utilisée est la dernière publiée (désactivable)
    verificationVersion: true,
    // « Ce qui a changé » : nouveautés annoncées une fois à chaque agent après une mise à jour (désactivable)
    nouveautes: true,
    // Exports (PDF, CSV) enregistrés automatiquement dans ce sous-dossier du dossier des données
    // Purge des exports après 31 jours par défaut (0.77.0, constat S4 de l'audit : fichiers en clair sur le partage) ;
    // l'administrateur règle la durée, « aucune purge » restant possible
    exports: { dossier: 'exports', conservationJours: 31, cheminReseau: '' },
    // Fonctions soumises à avis (validations.js, 13 novembre 2026) : { etats: { code: { etat, date, auteur, reference, dpoInforme } } } ; vide = états par défaut
    validations: {},
    // Étiquettes communes du classement des messages et documents (classement.js, 14 novembre 2026) : { '*': [{ code, libelle, couleur }], U1: [...] }
    etiquettesCommunes: {},
    // Barre des modules (barre-modules.js, 14 novembre 2026) : { active (désactivée par défaut), defauts: { ROLE: [fenêtres] } }
    barreModules: {},
    // Disposition de la page « Aujourd'hui » (disposition.js, 0.126.0) : { '*' | service: { ordre, masques } }
    aujourdhui: {},
    // Barre par groupes (groupes-barre.js, 0.130.0) : { active (désactivée par défaut), dispositions: { '*' | service: { ordre, masques, modules } } }
    groupesBarre: {},
    // Messageries du service sans connexion (messageries.js, 14 novembre 2026) : { '*': [boîtes], <service>: [boîtes] }
    boitesMail: {},
    // Contrôles des CSI (module-controles.js, 14 novembre 2026) : { '*': { csiLibre: { actif, liste, deuxAgents }, surveillance: { actif } }, <service>: ... }
    controles: {},
    // Audits internes (module-audits.js, 17 novembre 2026) : { '*': { grilles: [...] }, <service>: { grilles: [...], auditeurs: [comptes] } }
    audits: {},
    // Formalités d'admission et de sortie (formalites.js, 14 novembre 2026) : { '*': { active (non par défaut), liste }, <service>: ... }
    formalites: {},
    // Formations (module-formations.js, 14 novembre 2026) : { etapeGtt, rolesGtt, validateurs }
    formations: {},
    // Heures supplémentaires (module-heures.js, 14 novembre 2026) : { motifs, paiement (non par défaut), plafondMensuel, etapeGtt, rolesGtt, validateurs }
    heures: {},
    agenda: {},            // module Agenda (journal du socle) : { identite: 'initiales' | 'aucune' | 'ipp' | 'nom', typesAlertes: [{ code, libelle }] } ; vide = défauts
    importPatients: {},    // module Patients : modèles d'import de la liste du DPI { modeles: { '*': modèle, U1: modèle } } (noms de colonnes et correspondances, aucune donnée de patient)
    medecins: {},          // liste commune des médecins (medecins.js) : { liste, gestion } ; reprend l'ancienne liste « psychiatres »
    suiviMedical: {},      // module Suivi médical : délais selon la durée d'hospitalisation, gardes, lieux de présence (module-suivi.js, options)
    groupes: [],           // groupes d'agents créés par le cadre ou l'administrateur (groupes.js) : équipes de jour et de nuit, groupes de travail
    vehiculesInformation: {}, // module Véhicules : destinataires de l'information d'une pré-réservation remplacée, par service (réglés par le cadre)
    vehicules: {},         // module Véhicules : types de véhicules et de signalements, données ajoutées (module-vehicules.js, options)
    champsAjoutes: null,   // champs ajoutés (champs.js, 0.18.0) : patients et médecins, tous modules ; null = reprise de patientsChamps
    reglagesDonnees: {},   // réglages attachés aux données (couleurs.js, 0.18.0) : { code: { '*': { regles, delai }, U1: {...} } }
    capacites: {},         // capacité d'accueil par service (capacites.js, 0.18.2) : lits, fermetures et réservations datées
    vuesEnsemble: {},      // module Vue d'ensemble (0.19.0) : vues de l'établissement et des services
    psychologues: { liste: [] },   // liste commune des psychologues (medecins.js, 0.20.0), mêmes réglages que les médecins
    chambres: {},          // chambres et lits par service, CSI, autres pièces, plan (0.29.0)
    delegations: { prets: [] },           // prêts de droits pendant une absence (0.31.0, delegations.js)
    comptesDemandes: { demandes: [] },    // comptes d'intervenants extérieurs demandés par le cadre (0.31.0)
    remisesRefusees: { liste: [] },       // remises de clés refusées par l'administrateur (0.72.0, session.js)
    charteIntervenants: { texte: '', version: 0 },   // charte de confidentialité des intervenants extérieurs (0.31.0)
    poles: [],             // pôles : regroupements de services (0.27.2)
    rolesServices: {},
    accesClinique: {},     // accès aux données cliniques : { '*': { presents: [rôles], bris: { roles, duree } }, <service>: ... } (phase 5)     // rôles selon le service : { compte: { service: [rôles de service] } } (phase 5, 15 novembre 2026)
    connexions: {},        // historique des connexions (connexions.js, 0.158.0) : { conservationMois, fin, lecteurs, noms }
    consultations: {},     // traçabilité des consultations des dossiers patients (consultations.js, 0.101.0) : { conservationAns, ecrans, lecteurs }
    comptesPoles: {},      // comptes qui suivent un pôle : { compte: pôle } (14 novembre 2026)
    infos: {},             // informations du service : pièces jointes (désactivées par défaut), taille maximale (0.26.2)
    salles: {},            // salles et bureaux : plage affichée, horaires des demi-journées des présences, par service (0.25.0)
    conges: {},            // congés : types, validateurs, fériés, couleurs, délai, message d'avertissement (0.44.0)
    documents: {},         // documents : durée de la corbeille (0.34.1, administrateur)
    masquesDocuments: {},  // documents : masques de fond de service et d'établissement (0.42.0, cadre pour ses services)
    messagerie: {},        // messagerie : onglet Informations, pièces jointes, conservation, affichage par service (0.23.0)
    prescriptions: {},     // prescriptions et surveillance : champs obligatoires (0.132.0)
    planSoins: {},         // plan de soins : délais, motifs, lecture des changements, par service (0.133.0)
    mouvements: {},        // motifs de changement de chambre, modes de sortie, admission, par service (0.137.0)
    transmissions: {},     // transmissions ciblées : cibles, équipes, lecture, par service (0.136.0)
    secours: {},           // secours du DPI : modules ouverts seulement pendant un incident, textes (0.135.0)
    pancarte: {},          // pancarte : lignes, lien avec les soins, correction de la température (0.134.0)
    travaux: {},           // demandes de travaux : listes, délai d'affichage, options, numéro des services techniques (0.22.0)
    intervenants: {},      // prise en charge : types de professionnels ou structures et champs ajoutés (0.21.0)
    agendaReglages: {},    // réglages de l'Agenda par service, ouverts au cadre (0.21.0) : { '*': {...}, <service>: {...} }
    largeursColonnes: {},  // largeur des colonnes réglée par le cadre ou l'administrateur (tableaux d'Isocont, 0.20.0)
    patientsChamps: [],    // module Patients : données complémentaires ajoutées par l'administrateur (module-patients.js, champsComplementaires)
    patientsListe: {},     // module Patients, liste : { joursRecents, couleursModes, vues, vuesServices } (liste-patients.js) ; vide = réglages proposés
    conservation: {},     // durées de conservation (conservation.js, ANS-5, 0.103.0) : { patientsAns, registreAns } ; vide = non fixées
    identitePatients: {}, // identité des patients (identite.js, ANS-4, 0.102.0) : { affichageRniv, creation } ; vide = affichage habituel, création libre
    fichePatient: {},      // module Patients, par service : { services: { U1: { psychiatrie, medecin1, medecin2 } } } ; vide = psychiatrie, libellés par défaut
    modulesServices: {},   // activation des modules par service (journal du socle) : { isocont: { tous: false, services: [...] } } ; vide = tous les services   // 0 = aucune purge ; cheminReseau : chemin Windows du dossier des données
    // Surveillance en CSI : nombre minimal de professionnels attendus par poste
    surveillance: { minParPoste: 2 },
    // Rôles de l'établissement (libellé, accès, services) ; vide = rôles fournis avec leurs droits par défaut
    roles: {},   // rappel au tableau de bord (administrateur) d'une copie de sauvegarde complète
    // Méthode des statistiques (voir optionsStats) : tolérance de regroupement des entrées en séquences (minutes,
    // 0 = entrées qui se touchent, jusqu'à 48 h), unité principale du rapport, mentions affichées, méthode antérieure par année.
    statsMethode: { toleranceMinutes: 0, unitePrincipale: 'entrees', colonneSequences: false,
      mentions: { regles: true, changements: true, comparaison: false, methodeAnterieure: true }, methodesAnterieures: {} },      // { 2026: { politique, evaluation, actions, avisCDU, avisCS } } : textes de la trame du rapport annuel
    // Alertes de l'établissement (voir alertesConfig) : 'rappel' affiché à la saisie, ou 'information' d'une personne
    // à tracer dans un délai (0 = sans délai). services [] = tous. depuis : mesures saisies à partir de cette date.
    alertes: [
      { id: 'soins-libres', libelle: 'Patient en soins libres', active: false, declencheur: 'soins-libres', services: [], nature: 'information',
        destinataires: 'Cadre de santé ou administrateur de garde', delaiMinutes: 0, message: '', depuis: 0 },
      { id: 'contention-hors-csi', libelle: 'Contention hors CSI : exceptions prévues', active: true, declencheur: 'contention-hors-csi', services: [], nature: 'rappel',
        destinataires: '', delaiMinutes: 0, message: '', depuis: 0 }
    ]
  };


  function periodesDe(config, service) {
    var ps = config.periodesService || {};
    return ps[service] && ps[service].length ? ps[service] : (config.periodes || []);
  }

  function estContrainte(config, code) {
    var def = (config.modesHospitalisation || []).filter(function (x) { return x.code === code; })[0];
    return def ? !!def.contrainte : true;
  }

  // ------------------------------------------------------------- Réduction (socle : noyau-journal.js)
  var cloner = N.cloner, trierEvenements = N.trierEvenements, deplier = N.deplier, cheminEvenement = N.cheminEvenement;
  var filtrerIntegrite = N.filtrerIntegrite, annulabilite = N.annulabilite;

  /** Champ logique modifié par un événement sur une mesure (pour la détection de conflits). */
  function champ(e) {
    switch (e.type) {
      case 'MESURE_FIN': return 'fin';
      case 'PAUSE': case 'REPRISE': return 'pause';
      case 'JLD': return 'jld:' + e.data.cycle + ':' + e.data.nature;
      case 'CORRECTION': return 'corr:' + Object.keys(e.data.champs || {}).sort().join(',');
      default: return null;
    }
  }

  /**
   * Reconstitue l'état. `evts` : liste d'événements déchiffrés.
   * Retourne { config, patients, mesures, professionnels, saisiesStats, conflits, annules, journal, parId }.
   * Tri, annulations, chaînage et intégrité : noyau du journal ; application des saisies : ci-dessous.
   */
  /**
   * Fiches patient lues à la volée chez le module Patients (fourniture `patients.fiches`, étape 5) : Isocont ne
   * reconstitue plus la fiche lui-même. `contexte.patients` permet de les fournir directement (tests).
   */
  function fichesPatients(evts, contexte) {
    if (contexte && contexte.patients) return contexte.patients;
    var reg = typeof module === 'object' && module.exports ? (require('./module-patients.js'), require('./modules.js')) : (self.SIC && self.SIC.modules);
    return (reg && reg.fournir('patients.fiches', evts)) || { fiches: {}, fusions: {} };
  }

  var TYPES_FICHE = { PATIENT: 1, MODE_HOSPI: 1, FUSION: 1, SEJOUR: 1, COMPLEMENT: 1, INTERVENANT: 1, PRISE_EN_CHARGE: 1, FORMALITE: 1 };
  function reduire(evts, contexte) {
    var fp = fichesPatients(evts, contexte);
    return N.reduire(evts, {
      // Recalcul incrémental (0.21.2) : fiches patient remises à jour à chaque fois ; recalcul complet dès qu'une saisie
      // de la fiche arrive (un mode d'hospitalisation rétroactif, une fusion changent ce qui a été calculé avant)
      cle: contexte && contexte.patients ? null : 'isocont',
      rafraichir: function (st) { st.patients = fp.fiches; st.fusions = fp.fusions; },
      complet: function (nouvelles) { return nouvelles.some(function (e) { return TYPES_FICHE[e.type]; }); },
      etat: function () {
        return { config: cloner(CONFIG_DEFAUT), fusions: fp.fusions, propositions: {}, patients: fp.fiches, mesures: {}, professionnels: [], saisiesStats: {} };
      },
      appliquer: appliquer
    });
  }

  /** Fiche qui porte aujourd'hui un patient (après fusions éventuelles). */
  function ciblePatient(st, id) {
    var n = 0;
    while (id && st.fusions[id] && n++ < 50) id = st.fusions[id];
    return id;
  }

  /** Contrôle des réglages lus, posé par la session pendant le recalcul (null : tout réglage est appliqué). */
  var controleConfig = null;
  function definirControleConfig(f) { controleConfig = typeof f === 'function' ? f : null; }
  function appliquer(st, e) {
    var d = e.data || {}, m;
    if (d.patientId && st.fusions[d.patientId]) d = Object.assign({}, d, { patientId: ciblePatient(st, d.patientId) });
    switch (e.type) {
      // FUSION, PATIENT, MODE_HOSPI : fiche reconstituée par le module Patients (fichesPatients) ; les mesures d'une
      // fiche fusionnée sont rattachées à la fiche conservée dès leur lecture (`patientId` redirigé ci-dessus).
      case 'CONFIG':
        // Contrôle des droits de l'auteur à la lecture (0.73.0) : un réglage écrit par un agent qui n'avait pas le droit
        // de l'écrire (sans passer par l'écran) n'est pas appliqué ; il est gardé à part (`horsDroit`) et signalé
        if (controleConfig && !controleConfig(st, e)) { st.horsDroit = (st.horsDroit || []).concat([e]); break; }
        st.config[d.cle] = cloner(d.valeur);
        // Historique des réglages appliqués (0.74.0) : réglages en vigueur à la date d'une saisie (contrôle des droits à la lecture)
        (st.histoConfig = st.histoConfig || []).push({ at: e.at, id: e.id, cle: d.cle, valeur: st.config[d.cle] });
        break;

      case 'INTEGRITE':
        N.appliquerIntegrite(st, e);
        break;

      case 'STATS':
        var s = st.saisiesStats[d.service] = st.saisiesStats[d.service] || {};
        s[d.annee] = { hc: d.hc, ssc: d.ssc, commentaire: d.commentaire || '' };
        break;

      case 'MESURE_DEBUT':
        st.mesures[d.mesureId] = {
          id: d.mesureId, patientId: d.patientId, service: d.service, type: d.typeMesure,
          debut: d.debut, fin: null, lieu: d.lieu || '', csi: !!d.csi, exception: !!d.exception,
          // Mesure débutée avant l'arrivée dans le service : début de la décision initiale et lieu d'origine
          debutInitial: typeof d.debutInitial === 'number' && d.debutInitial < d.debut ? d.debutInitial : null, lieuInitial: d.lieuInitial || '',
          psychiatreDebut: d.psychiatre || '', psychiatreDebutId: d.psychiatreId || null, psychiatreFin: '', modeHospi: d.modeHospi || '',
          cycle: 1, jld: {}, leveeJLD: false, tiers: [], pauses: [], creePar: e.by, creeLe: e.at, saisiLe: Date.parse(e.at) || 0,
          origine: d.origine || '', numeroOrigine: d.numeroOrigine || '', correctionImport: d.correctionImport || '', suite: d.suiteDe || '',
          // Import d'un registre : entrées d'origine (numéro, catégorie, période, soignants) et soignants cités
          entreesOrigine: d.entreesOrigine || null, professionnelsOrigine: d.professionnelsOrigine || '',
          informations: {}, segments: null, somatique: null, recours: [], motifRecours: d.motifRecours || '', entretien: null,
          version: 1, champs: {}, evts: [e.id]
        };
        break;

      default:
        if (!d.mesureId) { if (e.type === 'PROFESSIONNEL') appliquerProfessionnel(st, e); return; }
        m = st.mesures[d.mesureId];
        if (!m) return;
        if (!detecterConflit(st, m, e)) appliquerSurMesure(st, m, e);
        m.version += 1;
        m.evts.push(e.id);
    }
  }

  /** Vrai si `e` entre en conflit avec une saisie que son auteur n'avait pas vue : elle n'est alors pas appliquée. */
  function detecterConflit(st, m, e) { return N.detecterConflit(st, m, champ(e), e, 'mesureId'); }

  function appliquerSurMesure(st, m, e) {
    var d = e.data;
    switch (e.type) {
      case 'MESURE_FIN':
        m.fin = d.fin; m.psychiatreFin = d.psychiatre || ''; m.psychiatreFinId = d.psychiatreId || null; m.motifFin = d.motif || '';
        break;
      case 'PAUSE':
        if (typeof m.fin === 'number') break;
        m.pauses.forEach(function (x) { if (x.reprise == null) x.reprise = d.debut; });   // une nouvelle pause clôt la précédente
        m.pauses.push({ debut: d.debut, reprisePrevue: d.reprisePrevue, reprise: null, psychiatre: d.psychiatre || '', psychiatreId: d.psychiatreId || null, motif: d.motif || '', evt: e.id, by: e.by });
        break;
      case 'REPRISE':
        var ouverte = m.pauses.filter(function (x) { return x.reprise == null && (!d.pause || x.evt === d.pause); }).pop();
        if (ouverte) { ouverte.reprise = d.date; ouverte.evtReprise = e.id; }
        break;
      case 'TRANSFERT':
      case 'SOMATIQUE':
      case 'SOMATIQUE_RETOUR':
        if (typeof m.fin === 'number' || typeof d.date !== 'number' || d.date <= m.debut) break;
        m.segments = m.segments || [{ debut: m.debut, service: m.service, lieu: m.lieu, csi: m.csi, exception: m.exception, nature: 'service' }];
        if (e.type === 'TRANSFERT') {
          m.segments.push({ debut: d.date, service: d.service, lieu: d.lieu || '', csi: !!d.csi, exception: !!d.exception, nature: 'service', transfert: true, evt: e.id });
          m.service = d.service; m.lieu = d.lieu || ''; m.csi = !!d.csi; m.exception = !!d.exception; m.somatique = null;
        } else if (e.type === 'SOMATIQUE') {
          var mode = d.mode === 'suspension' || d.mode === 'poursuite-registre' ? d.mode : 'poursuite-service';
          var seg = { debut: d.date, service: mode === 'poursuite-registre' && d.serviceRegistre ? d.serviceRegistre : m.service, lieu: d.lieu || 'Soins somatiques', csi: false, exception: false, nature: 'somatique', mode: mode, evt: e.id };
          m.segments.push(seg);
          m.somatique = { debut: d.date, lieu: seg.lieu, mode: mode, lieuAvant: m.lieu, csiAvant: m.csi };
        } else {
          var av = m.somatique || {};
          m.segments.push({ debut: d.date, service: m.service, lieu: d.lieu || av.lieuAvant || m.lieu, csi: d.csi != null ? !!d.csi : !!av.csiAvant, exception: !!d.exception, nature: 'service', retour: true, evt: e.id });
          m.lieu = d.lieu || av.lieuAvant || m.lieu; m.csi = d.csi != null ? !!d.csi : !!av.csiAvant; m.somatique = null;
        }
        m.segments.sort(function (a, b) { return a.debut - b.debut; });
        break;
      case 'ENTRETIEN':
        m.entretien = { realise: d.realise !== false, date: d.date, motif: d.motif || '', commentaire: d.commentaire || '', evt: e.id, by: e.by };
        break;
      case 'RECOURS':
        m.recours = m.recours || [];
        m.recours.push({ nature: d.nature, auteur: d.auteur || '', date: d.date, decision: d.decision || null, commentaire: d.commentaire || '', evt: e.id, by: e.by });
        if ((d.nature === 'DECISION' || d.nature === 'DECISION_APPEL') && d.decision === 'LEVEE') m.leveeJLD = true;
        break;
      case 'INFORMATION':
        m.informations = m.informations || {};
        m.informations[d.regle] = { regle: d.regle, libelle: d.libelle || '', personne: d.personne || '', moyen: d.moyen || '', date: d.date, commentaire: d.commentaire || '', evt: e.id, by: e.by };
        break;
      case 'TIERS':
        m.tiers.push({ cycle: d.cycle || m.cycle, statut: d.statut, personne: d.personne || '', informateur: d.informateur, nomInformateur: d.nomInformateur || '', date: d.date, motif: d.motif || '', evt: e.id, by: e.by });
        break;
      case 'JLD':
        var c = m.jld[d.cycle] = m.jld[d.cycle] || {};
        c[d.nature] = { date: d.date, by: e.by, evt: e.id, decision: d.decision || null };
        if (d.nature === 'DECISION') {
          if (d.decision === 'LEVEE') m.leveeJLD = true;          // indicateur légal : ne clôt pas la mesure
          else if (d.decision === 'MAINTIEN' && d.cycle >= m.cycle) m.cycle = d.cycle + 1;   // cycle d'une suite de mesures : peut dépasser le cycle propre
        }
        break;
      case 'PROPOSITION':
        st.propositions[e.id] = { id: e.id, mesureId: m.id, champs: d.champs || {}, motif: d.motif || '', by: e.by, at: e.at, statut: 'attente' };
        break;
      case 'REFUS_PROPOSITION':
        var pr = st.propositions[d.proposition];
        if (pr && pr.statut === 'attente') { pr.statut = 'refusee'; pr.decision = { by: e.by, at: e.at, motif: d.motif || '', evt: e.id }; }
        break;
      case 'CORRECTION':
        var ch = d.champs || {};
        var prop = d.proposition && st.propositions[d.proposition];
        if (prop && prop.statut === 'attente') { prop.statut = 'acceptee'; prop.decision = { by: e.by, at: e.at, motif: d.motif || '', evt: e.id }; }
        ['debut', 'fin', 'lieu', 'csi', 'psychiatreDebut', 'psychiatreFin', 'modeHospi', 'exception', 'type', 'debutInitial', 'lieuInitial', 'motifRecours'].forEach(function (k) {
          if (ch[k] !== undefined) m[k] = ch[k];
        });
        // Début, type ou lieu corrigés : la place de la mesure au registre peut changer (alerte de décalage des numéros)
        if (ch.debut !== undefined || ch.type !== undefined || ch.csi !== undefined) m.saisiLe = Date.parse(e.at) || m.saisiLe;
        // Mesure découpée (transfert, soins somatiques) : le lieu corrigé est celui de la période en cours.
        if (m.segments) ['lieu', 'csi', 'exception'].forEach(function (k) { if (ch[k] !== undefined) m.segments[m.segments.length - 1][k] = ch[k]; });
        break;
    }
  }

  function appliquerProfessionnel(st, e) {
    var d = e.data;
    // lieux : lieux précisés par l'agent ; liste vide = tous les lieux du service (comportement historique)
    var lieux = Array.isArray(d.lieux) ? d.lieux.map(String).filter(Boolean) : [];
    st.professionnels.push({ service: d.service, date: d.date, periode: d.periode, nom: d.nom, fonction: d.fonction || '', lieux: lieux, evt: e.id, by: e.by });
  }

  /** Réglages de la surveillance, validés : { minParPoste } (1 à 6, 2 par défaut). */
  function optionsSurveillance(config) {
    var v = (config && config.surveillance) || {};
    var n = Math.round(+v.minParPoste);
    // Rôles dont les comptes sont proposés dans la liste des professionnels (IDE et AS par défaut)
    var codes = rolesConfig(config).map(function (r) { return r.code; });
    var roles = Array.isArray(v.rolesListe) ? v.rolesListe.filter(function (c) { return codes.indexOf(c) >= 0 && c !== 'ADMIN'; }) : ['IDE', 'AS'];
    return { minParPoste: isFinite(n) && n >= 1 && n <= 6 ? n : 2, rolesListe: roles };
  }

  /**
   * Agents proposés pour la surveillance d'un service : comptes actifs, non expirés au jour `dateISO` (AAAA-MM-JJ),
   * portant un rôle de la liste réglée et affectés au service (ou à tous les services). Triés par nom.
   */
  function agentsSurveillance(comptes, config, service, dateISO) {
    var roles = optionsSurveillance(config).rolesListe;
    return (comptes || []).filter(function (c) {
      if (!c || c.actif === false || c.id === 'secours') return false;
      if (c.finValidite && dateISO && c.finValidite < dateISO) return false;
      var r = (c.roles || []).filter(function (x) { return roles.indexOf(x) >= 0; });
      if (!r.length) return false;
      return voitTousServices(c.roles, config) || (c.services || []).indexOf(service) >= 0;
    }).sort(function (a, b) { return String(a.nom).localeCompare(String(b.nom), 'fr'); });
  }

  // ------------------------------------------------------- Rangement des exports : socle (exports-rangement.js)
  var CONSERVATION_EXPORTS = X.CONSERVATION_EXPORTS, DOSSIER_ETABLISSEMENT = X.DOSSIER_ETABLISSEMENT, optionsExports = X.optionsExports;
  var dossierExportService = X.dossierExportService, cheminWindowsExports = X.cheminWindowsExports, exportsAPurger = X.exportsAPurger, dossierExports = X.dossierExports;

  // ------------------------------------------------------- Vues calculées
  function listeMesures(st) {
    return Object.keys(st.mesures).map(function (k) { return st.mesures[k]; });
  }

  /** Échéances et statuts JLD d'une mesure pour un cycle (par défaut le cycle courant). */
  /**
   * Suite d'une mesure pour le juge (moins de 48 h entre deux mesures du même type, rules.mesuresSuite) : mesures qui la
   * précèdent, cycle du juge en cours (le cycle se poursuit d'une mesure à l'autre) et saisies du juge de la suite
   * (celles des mesures précédentes, complétées de celles de la mesure). Sans suite : la mesure seule.
   */
  function suiteJuge(st, m, maintenant) {
    var toutes = mesuresCalcul(st, maintenant == null ? Date.now() : maintenant);
    var x = toutes.filter(function (y) { return y.id === m.id; })[0] || m;
    var avant = rules.mesuresSuite(toutes, x), cycle = 1, jld = {};
    avant.concat([x]).forEach(function (y) {
      cycle = Math.max(cycle, y.cycle || 1);
      Object.keys(y.jld || {}).forEach(function (c) { jld[c] = Object.assign({}, jld[c] || {}, y.jld[c]); });
    });
    return { precedentes: avant, cycle: cycle, jld: jld, debut: avant.length ? avant[0].debut : x.debut };
  }
  /** Cycle du juge en cours d'une mesure (poursuivi dans une suite de mesures séparées de moins de 48 h). */
  function cycleJuge(st, m, maintenant) { return suiteJuge(st, m, maintenant).cycle; }

  function suiviJLD(st, m, maintenant, cycle) {
    var toutes = mesuresCalcul(st, maintenant);
    var suite = suiteJuge(st, m, maintenant);
    cycle = cycle || suite.cycle;
    m = toutes.filter(function (x) { return x.id === m.id; })[0] || m;
    if (suite.precedentes.length) m = Object.assign({}, m, { jld: suite.jld });
    var e = rules.echeances(toutes, m, cycle, st.config.parametres, { septJours: optionsCas(st.config).septJours });
    var p = rules.params(m.type, st.config.parametres);
    var c = m.jld[cycle] || {};
    var eff = function (n) { return c[n] && typeof c[n].date === 'number' ? c[n].date : undefined; };
    var termine = typeof m.fin === 'number';
    function statut(ech, n) {
      var s = rules.statutEcheance(ech, eff(n), maintenant, p.seuilJaune);
      if (termine && (s === 'depasse' || s === 'proche' || s === 'ok')) return ech > m.fin ? 'na' : s;
      return s;
    }
    // Nouvelle mesure dans les 48 h suivant une mainlevée : information du juge sans délai.
    var ml = apresMainlevee(st, m);
    if (ml && cycle === 1 && optionsCas(st.config).mainleveeInfoSansDelai) e.info = Math.min(e.info, m.debut);
    return {
      cycle: cycle, rythmeLong: e.rythmeLong, apresMainlevee: ml, debutService: m.debutService || null,
      depuisDecision: e.depuisDecision || null, decisionManquante: !!e.decisionManquante && !termine,
      info: { echeance: e.info, effective: eff('INFO'), statut: statut(e.info, 'INFO') },
      saisine: { echeance: e.saisine, effective: eff('SAISINE'), statut: statut(e.saisine, 'SAISINE') },
      decision: { echeance: e.decision, effective: eff('DECISION'), statut: statut(e.decision, 'DECISION') },
      cumulAvant: rules.cumulAvantMesure(toutes, m, 15),
      suite: suite.precedentes.length ? { mesures: suite.precedentes.map(function (y) { return y.id; }), debut: suite.debut } : null
    };
  }

  // ------------------------------------------------- Levées temporaires
  // Une pause (levée temporaire décidée par le psychiatre, avec reprise prévue) ne met pas fin à la mesure.
  // Par défaut, la durée et les échéances JLD continuent de courir ; l'option `retrancher` soustrait les
  // pauses des durées et reporte les échéances d'autant. Au-delà de `refusHeures`, c'est une fin de mesure.
  var PAUSE_MAX_HEURES = 48;   // plafond légal : une interruption de 48 h ou plus n'est pas une levée temporaire

  function optionsPauses(config) {
    var o = Object.assign({}, CONFIG_DEFAUT.pauses, (config && config.pauses) || {});
    o.refusHeures = Math.min(PAUSE_MAX_HEURES, Math.max(1, +o.refusHeures || PAUSE_MAX_HEURES));
    o.alerteHeures = Math.max(0, Math.min(o.refusHeures, +o.alerteHeures || 0));
    o.retrancher = !!o.retrancher;
    o.active = o.retrancher || o.active !== false;
    // Depuis 0.83.0, le registre et les statistiques coupent les entrées aux pauses : la déduction ne vaut que
    // pour les délais du juge (l'ancien réglage « partout » est lu comme « délais du juge »).
    o.portee = 'jld';
    o.deduireRegistre = false;
    if (o.contentionSeule !== 'contention') o.contentionSeule = 'isolement';
    o.verrouContention = o.verrouContention === true;
    o.colonneRegistre = o.active && o.colonneRegistre !== false;
    return o;
  }

  /**
   * Pause en cours (ou null). `depassee` : l'heure de reprise prévue est passée sans reprise saisie.
   * Avec la reprise automatique, la mesure reprend d'elle-même à l'heure prévue.
   */
  function pauseEnCours(m, maintenant, config) {
    if (typeof m.fin === 'number' || !m.pauses) return null;
    var p = m.pauses.filter(function (x) { return x.reprise == null && x.debut <= maintenant; }).pop();
    if (!p) return null;
    if (optionsPauses(config).repriseAuto && maintenant >= p.reprisePrevue) return null;
    return Object.assign({}, p, { depassee: maintenant > p.reprisePrevue });
  }

  /** Vrai si la pause a repris automatiquement (option activée, aucune reprise saisie, heure prévue atteinte). */
  function repriseAutomatique(m, p, maintenant, config) {
    return p.reprise == null && optionsPauses(config).repriseAuto && p.reprisePrevue <= Math.min(maintenant, typeof m.fin === 'number' ? m.fin : Infinity);
  }

  /** Fin effective d'une pause : reprise saisie, sinon reprise automatique, sinon fin de la mesure, sinon maintenant. */
  function finPause(m, p, maintenant, config) {
    if (p.reprise != null) return p.reprise;
    var limite = typeof m.fin === 'number' ? Math.min(m.fin, maintenant) : maintenant;
    if (optionsPauses(config).repriseAuto) return Math.min(p.reprisePrevue, limite);
    return limite;
  }

  /**
   * Plages retranchées des décomptes (option `retrancher`), sinon aucune.
   * Une pause non reprise n'est retranchée que jusqu'à l'heure de reprise prévue (calcul prudent).
   */
  function exclusions(m, maintenant, config) {
    if (!optionsPauses(config).retrancher) return [];
    return plagesPauses(m, maintenant).map(function (x) { return [x.debut, x.fin]; });
  }

  /** Plages de pause d'une mesure telles qu'elles seraient déduites : jusqu'à la reprise, ou au plus jusqu'à l'heure prévue. */
  function plagesPauses(m, maintenant) {
    var limite = typeof m.fin === 'number' ? Math.min(m.fin, maintenant) : maintenant;
    return (m.pauses || []).map(function (p) {
      var f = p.reprise != null ? p.reprise : p.reprisePrevue;
      return { debut: p.debut, fin: Math.min(f, limite), pause: p, nonConfirmee: p.reprise == null && f < limite };
    }).filter(function (x) { return x.fin > x.debut; }).sort(function (a, b) { return a.debut - b.debut; });
  }

  /** Mesures prêtes pour le moteur de règles : copies portant leurs plages retranchées si l'option est active. */
  /**
   * Mesures telles que comptées pour les délais légaux (JLD, cumuls, décompte) : pauses retranchées si l'option
   * est active, et début ramené à la décision initiale pour une mesure débutée avant l'arrivée dans le service
   * (`debutService` garde l'heure d'arrivée ; le registre du service, lui, part de l'arrivée).
   */
  function mesuresCalcul(st, maintenant) {
    var ms = listeMesures(st), retr = optionsPauses(st.config).retrancher;
    return ms.map(function (m) {
      var ailleurs = typeof m.debutInitial === 'number' && m.debutInitial < m.debut;
      var susp = suspensions(m, maintenant);
      if (!retr && !ailleurs && !susp.length) return m;
      var x = Object.assign({}, m);
      if (ailleurs) { x.debutService = m.debut; x.debut = m.debutInitial; }
      if (retr || susp.length) x.exclusions = (retr ? exclusions(m, maintenant, st.config) : []).concat(susp).sort(function (a, b) { return a[0] - b[0]; });
      return x;
    });
  }

  // ------------------------------------------------- Cas particuliers
  /** Désignation du juge, validée : { court, long } ; `court` = 'JLD' garde l'ancienne appellation. */
  function libelleJuge(config) {
    var v = (config && config.libelleJuge) || {}, d = CONFIG_DEFAUT.libelleJuge;
    var court = String(v.court || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 30), long = String(v.long || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 90);
    return { court: court || d.court, long: long || d.long };
  }
  /**
   * Texte affiché ou exporté avec la désignation du juge de l'établissement : « JLD » et « juge des libertés et de la
   * détention » remplacés (affichage seulement ; le journal et les données saisies ne changent pas).
   */
  function texteJuge(texte, config) {
    var s = String(texte);
    if (s.indexOf('JLD') < 0 && !/libert[ée]s et de la d[ée]tention/i.test(s)) return s;
    var l = libelleJuge(config);
    if (l.court === 'JLD') return s;
    return s.replace(/juges? des libert[ée]s et de la d[ée]tention/gi, function (m) { return /^J/.test(m) ? l.long.charAt(0).toUpperCase() + l.long.slice(1) : l.long; })
      .replace(/\bJLD\b/g, function (m, i) { return i === 0 ? l.court.charAt(0).toUpperCase() + l.court.slice(1) : l.court; });   // « JLD » en tête : majuscule
  }

  function optionsCas(config) {
    var o = Object.assign({}, CONFIG_DEFAUT.casParticuliers, (config && config.casParticuliers) || {});
    o.mainleveeType = o.mainleveeType === 'meme' ? 'meme' : 'tout';
    o.mainleveeInfoSansDelai = o.mainleveeInfoSansDelai !== false;
    o.debutAilleurs = o.debutAilleurs !== false;
    o.septJours = o.septJours === 'debut' ? 'debut' : 'decision';
    if (['poursuite-service', 'poursuite-registre', 'suspension', 'arret'].indexOf(o.somatique) < 0) o.somatique = 'poursuite-service';
    o.serviceSomatique = String(o.serviceSomatique || '');
    if (o.somatique === 'poursuite-registre' && !o.serviceSomatique) o.somatique = 'poursuite-service';
    return o;
  }

  /**
   * Morceaux d'une mesure pour le registre : une mesure transférée ou passée en soins somatiques est répartie
   * entre les services (et lieux) successifs ; une période de suspension n'est comptée nulle part.
   * Sans découpage, la mesure elle-même.
   */
  function morceaux(m) {
    if (!m.segments || m.segments.length < 2) return [m];
    var segs = m.segments.slice().sort(function (a, b) { return a.debut - b.debut; }), res = [];
    segs.forEach(function (sg, i) {
      var d = i === 0 ? m.debut : Math.max(sg.debut, m.debut);
      var f = i + 1 < segs.length ? segs[i + 1].debut : (typeof m.fin === 'number' ? m.fin : null);
      if (typeof m.fin === 'number') { if (d >= m.fin) return; if (f !== null && f > m.fin) f = m.fin; }
      if (f !== null && f <= d) return;
      if (sg.mode === 'suspension') return;
      res.push(Object.assign({}, m, { debut: d, fin: f, service: sg.service, lieu: sg.lieu, csi: sg.csi, exception: sg.exception, morceau: i, nature: sg.nature, debutMesure: m.debut }));
    });
    return res;
  }

  /** Périodes de suspension d'une mesure (soins somatiques, réglage « suspension ») : non comptées dans les durées. */
  function suspensions(m, maintenant) {
    if (!m.segments) return [];
    var segs = m.segments.slice().sort(function (a, b) { return a.debut - b.debut; }), res = [];
    var limite = typeof m.fin === 'number' ? m.fin : maintenant;
    segs.forEach(function (sg, i) {
      if (sg.mode !== 'suspension') return;
      var f = i + 1 < segs.length ? segs[i + 1].debut : limite;
      f = Math.min(f, limite);
      if (f > sg.debut) res.push([sg.debut, f]);
    });
    return res;
  }

  /** Mainlevées ordonnées par le JLD : [{ date, mesure, type, patientId }]. */
  function mainlevees(st, patientId) {
    var res = [];
    listeMesures(st).forEach(function (m) {
      if (m.patientId !== patientId) return;
      Object.keys(m.jld || {}).forEach(function (c) {
        var dec = m.jld[c].DECISION;
        if (dec && dec.decision === 'LEVEE' && typeof dec.date === 'number') res.push({ date: dec.date, mesure: m, type: m.type, patientId: patientId });
      });
      (m.recours || []).forEach(function (r) {
        if ((r.nature === 'DECISION' || r.nature === 'DECISION_APPEL') && r.decision === 'LEVEE' && typeof r.date === 'number') res.push({ date: r.date, mesure: m, type: m.type, patientId: patientId, recours: r.nature });
      });
    });
    return res.sort(function (a, b) { return a.date - b.date; });
  }

  /**
   * Mainlevée intervenue dans les 48 h précédant `instant` (art. L. 3222-5-1, II : aucune nouvelle mesure avant 48 h,
   * sauf éléments nouveaux ; le directeur en informe le juge sans délai). `exclure` : identifiant de la mesure étudiée.
   */
  function mainleveeRecente(st, patientId, type, instant, exclure) {
    var o = optionsCas(st.config);
    return mainlevees(st, patientId).filter(function (x) {
      return x.mesure.id !== exclure && x.date <= instant && instant < x.date + 48 * H && (o.mainleveeType === 'tout' || x.type === type);
    }).pop() || null;
  }

  /** Mainlevée précédant une mesure enregistrée (début initial si la mesure a débuté ailleurs). */
  function apresMainlevee(st, m) {
    var debut = typeof m.debutInitial === 'number' && m.debutInitial < m.debut ? m.debutInitial : m.debut;
    return mainleveeRecente(st, m.patientId, m.type, debut, m.id);
  }

  /** Plages de pause d'une mesure entre `d` et `f`, telles que comptées par l'établissement (déduites ou réelles). */
  function pausesSur(m, d, f, maintenant, config) {
    var plages = optionsPauses(config).retrancher ? plagesPauses(m, maintenant)
      : (m.pauses || []).map(function (p) { return { debut: p.debut, fin: finPause(m, p, maintenant, config), pause: p }; });
    return plages.map(function (q) { return { debut: Math.max(q.debut, d), fin: Math.min(q.fin, f), pause: q.pause }; })
      .filter(function (q) { return q.fin > q.debut; });
  }

  /** Durée cumulée des pauses d'une mesure (heures). */
  function dureePausesHeures(m, maintenant, config) {
    return (m.pauses || []).reduce(function (s, p) { return s + Math.max(0, finPause(m, p, maintenant, config) - p.debut); }, 0) / H;
  }

  /** Durée décomptée d'une mesure (heures) ; avec `config`, les pauses sont retranchées si l'option est active. */
  function dureeHeures(m, maintenant, config) {
    var fin = typeof m.fin === 'number' ? m.fin : maintenant;
    return rules.heuresEffectives({ exclusions: exclusions(m, maintenant, config).concat(suspensions(m, maintenant)) }, m.debut, fin);
  }

  /** Dernière information du tiers pour le cycle courant (ou null). */
  function tiersCycle(m, cycle) {
    cycle = cycle || m.cycle;
    var t = m.tiers.filter(function (x) { return x.cycle === cycle; });
    return t.length ? t[t.length - 1] : null;
  }

  function modeA(st, patientId, date) {
    var p = st.patients[patientId], mode = '';
    (p ? p.modes : []).forEach(function (x) { if (x.date <= date) mode = x.mode; });
    return mode;
  }

  /** Mode d'hospitalisation retenu pour une mesure (règle du registre V1.3). */
  function modeRetenu(st, m) {
    var p = st.patients[m.patientId];
    var modes = p ? p.modes : [];
    var auDebut = modeA(st, m.patientId, m.debut) || m.modeHospi, i;
    if (!estContrainte(st.config, auDebut)) {
      var limite = m.debut + (st.config.delaiModeHospiHeures || 12) * H;
      for (i = 0; i < modes.length; i++) {
        if (modes[i].date > m.debut && modes[i].date <= limite && estContrainte(st.config, modes[i].mode)) return { mode: modes[i].mode, bascule: true };
      }
    }
    return { mode: auDebut, bascule: false };
  }

  /** Âge révolu d'un patient à une date (null si la date de naissance est inconnue). */
  function ageAu(st, patientId, date) {
    var p = st.patients[patientId];
    if (!p || !p.naissance) return null;
    var n = new Date(p.naissance + 'T00:00:00'), d = new Date(date);
    if (isNaN(n.getTime())) return null;
    return d.getFullYear() - n.getFullYear() - ((d.getMonth() < n.getMonth() || (d.getMonth() === n.getMonth() && d.getDate() < n.getDate())) ? 1 : 0);
  }

  function estMineur(st, patientId, date) {
    var p = st.patients[patientId];
    if (!p) return false;
    if (modeA(st, patientId, date) === 'SL mineur') return true;
    if (!p.naissance) return false;
    var n = new Date(p.naissance + 'T00:00:00'), d = new Date(date);
    var age = d.getFullYear() - n.getFullYear() - ((d.getMonth() < n.getMonth() || (d.getMonth() === n.getMonth() && d.getDate() < n.getDate())) ? 1 : 0);
    return age < 18;
  }

  // ------------------------------------------------------- Qualité, droit d'accès, conservation
  function optionsQualite(config) {
    var o = Object.assign({}, CONFIG_DEFAUT.qualite, (config && config.qualite) || {});
    o.motifRecours = !!o.motifRecours; o.entretien = !!o.entretien; o.surveillanceHorsCSI = !!o.surveillanceHorsCSI;
    o.motifsRecours = (Array.isArray(o.motifsRecours) ? o.motifsRecours : CONFIG_DEFAUT.qualite.motifsRecours).map(function (x) { return String(x).trim(); }).filter(Boolean);
    o.nomEntretien = String(o.nomEntretien || '').trim() || CONFIG_DEFAUT.qualite.nomEntretien;
    o.conservationAns = Math.max(0, Math.round(+o.conservationAns || 0));
    return o;
  }

  /**
   * Toutes les données d'un patient (droit d'accès, art. 15 du RGPD) : fiche, modes d'hospitalisation, mesures
   * (lieux, pauses, JLD, tiers, recours, informations, entretien, motifs) et entrées du registre.
   */
  function donneesPatient(st, patientId, maintenant) {
    var p = st.patients[ciblePatient(st, patientId)];
    if (!p) return null;
    var mesures = listeMesures(st).filter(function (m) { return m.patientId === p.id; }).sort(function (a, b) { return a.debut - b.debut; });
    var services = {};
    mesures.forEach(function (m) { morceaux(m).forEach(function (x) { services[x.service] = 1; }); });
    var entrees = [];
    Object.keys(services).forEach(function (sv) {
      var ans = {};
      mesures.forEach(function (m) { ans[new Date(m.debut).getFullYear()] = 1; if (typeof m.fin === 'number') ans[new Date(m.fin).getFullYear()] = 1; });
      Object.keys(ans).forEach(function (an) { registre(st, sv, +an, maintenant).forEach(function (e) { if (e.patientId === p.id) entrees.push(e); }); });
    });
    return { patient: p, mesures: mesures, registre: entrees.sort(function (a, b) { return a.debut - b.debut; }) };
  }

  /**
   * Patients dont la dernière activité, dans tous les modules, remonte à plus de `ans` années (durée de conservation
   * dépassée) : fin de la dernière mesure (Isocont) et sortie du dernier séjour (Patients) ; une mesure ou un séjour en
   * cours retient le patient. Signalement seulement, aucune suppression.
   */
  function auDelaConservation(st, ans, maintenant) {
    if (!ans) return [];
    var limite = new Date(maintenant); limite.setFullYear(limite.getFullYear() - ans);
    var derniere = {};
    function noter(id, f) { if (!(id in derniere) || f > derniere[id]) derniere[id] = f; }
    listeMesures(st).forEach(function (m) { noter(m.patientId, typeof m.fin === 'number' ? m.fin : Infinity); });
    Object.keys(st.patients).forEach(function (id) {
      (st.patients[id].sejours || []).forEach(function (s) { noter(id, s.sortie ? new Date(s.sortie + 'T23:59:59').getTime() : Infinity); });
    });
    return Object.keys(derniere).filter(function (id) { return derniere[id] < limite.getTime() && st.patients[id]; })
      .map(function (id) { return { patient: st.patients[id], derniereFin: derniere[id] }; });
  }

  /** Fonctions proposées pour l'information du tiers : le psychiatre, puis la liste de l'établissement. */
  function informateursTiers(config) {
    var autres = Array.isArray(config && config.informateursTiers) ? config.informateursTiers : CONFIG_DEFAUT.informateursTiers;
    return [{ code: 'PSYCHIATRE', libelle: 'Psychiatre', psychiatre: true }].concat(autres.filter(function (x) { return x && x.code && x.code !== 'PSYCHIATRE' && String(x.libelle || '').trim(); })
      .map(function (x) { return { code: String(x.code), libelle: String(x.libelle).trim() }; }));
  }

  /** « le psychiatre (Dr X) », « IDE (Mme Y) »… pour une information du tiers enregistrée. */
  function libInformateur(config, t) {
    var f = informateursTiers(config).filter(function (x) { return x.code === t.informateur; })[0];
    var lib = f ? (f.psychiatre ? 'le psychiatre' : f.libelle) : (t.informateur === 'IDE' ? 'IDE' : String(t.informateur || '').replace(/^F:/, '') || 'non précisé');
    return lib + (t.nomInformateur ? ' (' + t.nomInformateur + ')' : '');
  }

  /** Corrections proposées (par un IDE ou un AS) en attente de la décision du cadre. */
  function propositionsEnAttente(st, filtre) {
    return Object.keys(st.propositions || {}).map(function (k) { return st.propositions[k]; })
      .filter(function (p) { return p.statut === 'attente' && st.mesures[p.mesureId] && (!filtre || filtre(st.mesures[p.mesureId])); })
      .sort(function (a, b) { return a.at < b.at ? -1 : 1; });
  }

  // Motifs de fin de mesure (le premier est la décision médicale ordinaire).
  var MOTIFS_FIN = ['Décision médicale', 'Suite à la mainlevée du JLD', 'Sortie du patient', 'Transfert hors de l’établissement',
    'Passage en soins somatiques ou aux urgences', 'Fugue', 'Décès', 'Autre'];

  function texteListe(v, max, defaut) {
    if (!Array.isArray(v)) return defaut.slice();
    var vus = {}, r = [];
    v.forEach(function (x) { var t = String(x == null ? '' : x).trim().slice(0, 80); if (t && !vus[t.toLowerCase()]) { vus[t.toLowerCase()] = 1; r.push(t); } });
    return r.slice(0, max);
  }
  /** Listes de l'établissement, validées (valeurs par défaut si absentes ou vides). */
  function listesConfig(config) {
    var v = (config && config.listes) || {}, d = CONFIG_DEFAUT.listes;
    var fonctions = texteListe(v.fonctionsSurveillance, 30, d.fonctionsSurveillance);
    var pauses = texteListe(v.motifsPause, 30, d.motifsPause);
    if (!fonctions.length) fonctions = d.fonctionsSurveillance.slice();
    if (!pauses.length) pauses = d.motifsPause.slice();
    var propres = texteListe(v.motifsFin, 20, []).filter(function (x) { return MOTIFS_FIN.map(function (y) { return y.toLowerCase(); }).indexOf(x.toLowerCase()) < 0; });
    var racc = (Array.isArray(v.raccourcisPause) ? v.raccourcisPause : d.raccourcisPause).map(Number)
      .filter(function (x) { return isFinite(x) && x >= 5 && x <= 47 * 60; }).map(Math.round)
      .filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(function (a, b) { return a - b; }).slice(0, 8);
    return { fonctionsSurveillance: fonctions, motifsPause: pauses, motifsFinPropres: propres,
      // Motifs de fin proposés : ceux de l'outil (qui déclenchent un traitement), les motifs propres, puis « Autre » (à préciser)
      motifsFin: MOTIFS_FIN.slice(0, -1).concat(propres, ['Autre']), raccourcisPause: racc };
  }
  /** Libellé d'une durée de raccourci (minutes) : « 30 min », « 1 h », « 1 h 30 ». */
  function libRaccourci(min) { var hh = Math.floor(min / 60), mm = min % 60; return hh ? hh + ' h' + (mm ? ' ' + String(mm).padStart(2, '0') : '') : mm + ' min'; }

  /** Seuils des points de vigilance (heures sur 15 jours), validés. */
  function optionsVigilance(config) {
    var v = (config && config.vigilance) || {}, d = CONFIG_DEFAUT.vigilance, r = {};
    Object.keys(d).forEach(function (k) { var x = +v[k]; r[k] = isFinite(x) && x > 0 && x <= 360 ? x : d[k]; });
    if (r.isolementJaune > r.isolementRouge) r.isolementJaune = r.isolementRouge;
    if (r.contentionJaune > r.contentionRouge) r.contentionJaune = r.contentionRouge;
    return r;
  }
  /** Réglages d'affichage, validés. */
  function optionsAffichage(config) {
    var v = (config && config.affichage) || {}, j = Math.round(+v.mesuresTermineesJours);
    return { mesuresTermineesJours: isFinite(j) && j >= 1 && j <= 90 ? j : 15, contact: String(v.contact || '').trim().slice(0, 300),
      consigne: String(v.consigne || '').trim().slice(0, 600), logo: /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v.logo || '') && v.logo.length < 120000 ? v.logo : '' };
  }

  // ------------------------------------------------------- Fiches en double
  function normaliserNom(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(fictif\)/gi, '').replace(/[^a-z]/gi, '').toLowerCase();
  }

  /**
   * Fiches qui pourraient désigner le même patient que `fiche` ({ nom, prenom, naissance, ipp }) :
   * même IPP, même nom et prénom, ou même nom (ou prénom) et même date de naissance. `exclure` : id de la fiche elle-même.
   */
  function doublonsPossibles(st, fiche, exclure) {
    var n = normaliserNom(fiche.nom), pr = normaliserNom(fiche.prenom), ipp = String(fiche.ipp || '').trim();
    return Object.keys(st.patients).map(function (k) { return st.patients[k]; }).filter(function (p) { return p.id !== exclure; }).map(function (p) {
      var raisons = [];
      if (ipp && p.ipp && String(p.ipp).trim() === ipp) raisons.push('même IPP');
      var pn = normaliserNom(p.nom), pp = normaliserNom(p.prenom);
      if (n && pn === n && pr && pp === pr) raisons.push('même nom et prénom');
      else if (fiche.naissance && p.naissance === fiche.naissance && ((n && pn === n) || (pr && pp === pr))) raisons.push('même date de naissance et même ' + (n && pn === n ? 'nom' : 'prénom'));
      return raisons.length ? { patient: p, raisons: raisons } : null;
    }).filter(Boolean);
  }

  // ------------------------------------------------------- Nom des lieux dédiés à l'isolement
  /** Appellations proposées (l'établissement peut aussi saisir la sienne). */
  var LIEUX_ISOLEMENT = [
    { court: 'CSI', long: 'chambre de soins intensifs', longs: 'chambres de soins intensifs' },
    { court: 'CI', long: 'chambre d’isolement', longs: 'chambres d’isolement' },
    { court: 'EI', long: 'espace d’isolement', longs: 'espaces d’isolement' },
    { court: 'CSIP', long: 'chambre de soins intensifs psychiatriques', longs: 'chambres de soins intensifs psychiatriques' }
  ];

  /** Appellation retenue, validée : { court, long, longs }. */
  function libLieu(config) {
    var v = (config && config.lieuIsolement) || {}, d = CONFIG_DEFAUT.lieuIsolement;
    var court = String(v.court || '').trim().slice(0, 12), long = String(v.long || '').trim().slice(0, 60);
    if (!court || !long) return { court: d.court, long: d.long, longs: d.longs };
    return { court: court, long: long, longs: String(v.longs || '').trim().slice(0, 60) || long };
  }

  /**
   * Remplace dans un texte de l'outil le sigle « CSI » et « chambre(s) de soins intensifs » par l'appellation
   * de l'établissement. Ne s'applique qu'aux textes de l'outil, jamais aux noms de lieux saisis.
   */
  function txtLieu(config, texte) {
    if (texte === null || texte === undefined) return texte;
    var l = libLieu(config), d = CONFIG_DEFAUT.lieuIsolement;
    if (l.court === d.court && l.long === d.long && l.longs === d.longs) return texte;
    function casse(premiere, mot) { return premiere === premiere.toUpperCase() ? mot.charAt(0).toUpperCase() + mot.slice(1) : mot; }
    return String(texte)
      .replace(/([Cc])hambres de soins intensifs/g, function (m, c) { return casse(c, l.longs); })
      .replace(/([Cc])hambre de soins intensifs/g, function (m, c) { return casse(c, l.long); })
      .replace(/\bCSI\b/g, l.court);
  }

  /**
   * Lieu exact et type d'espace, pour le décompte JLD : « CSI 1 — chambre de soins intensifs »,
   * « Chambre 12 — hors chambre de soins intensifs ». Un nom générique (« CSI », « Hors CSI ») est signalé comme non précisé.
   */
  function lieuDetaille(config, lieu, csi) {
    var l = libLieu(config), nom = String(lieu || '').trim();
    function n(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
    var cap = l.long.charAt(0).toUpperCase() + l.long.slice(1);
    if (csi) {
      var generiques = ['', 'csi', n(l.court), n(l.long), n(l.longs), 'chambre de soins intensifs', 'espace d isolement', 'chambre d isolement'];
      return generiques.indexOf(n(nom)) >= 0 ? cap + ' (nom du lieu non précisé)' : nom + ' — ' + l.long;
    }
    var vides = ['', 'chambre', 'hors csi', 'hors ' + n(l.court), 'hors espace d isolement', 'chambre hors csi'];
    return vides.indexOf(n(nom)) >= 0 ? 'Hors ' + l.long + ' (lieu non précisé)' : nom + ' — hors ' + l.long;
  }

  /** Compare deux numéros de version « 1.45.0 » : négatif si a < b, 0 si égaux. */
  function comparerVersions(a, b) {
    var x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (x[i] || 0) - (y[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  // ------------------------------------------------------- Alertes de l'établissement
  var DECLENCHEURS_ALERTE = {
    'soins-libres': 'Patient en soins libres au début de la mesure',
    'mineur': 'Patient mineur',
    'protection': 'Patient sous protection juridique',
    'detenu': 'Patient détenu',
    'contention-hors-csi': 'Contention hors chambre de soins intensifs',
    'isolement-hors-csi': 'Isolement hors chambre de soins intensifs',
    'contention': 'Toute contention',
    'toute-mesure': 'Toute nouvelle mesure'
  };
  // Textes proposés par défaut (modifiables par l'établissement).
  var TEXTES_ALERTE = {
    'soins-libres': 'L’isolement et la contention ne peuvent concerner que des patients en hospitalisation complète sans consentement (art. L. 3222-5-1 CSP). ' +
      'À titre exceptionnel et en urgence, l’isolement d’un patient en soins libres doit être le plus court possible, 12 heures au maximum, ' +
      'le temps de résoudre la situation ou d’engager la transformation du mode d’hospitalisation (recommandations HAS, 2017).',
    'contention-hors-csi': 'La contention mécanique est une pratique de dernier recours, « prise dans le cadre d’une mesure d’isolement » (art. L. 3222-5-1 CSP), ' +
      'dans un espace dédié et équipé. Seule exception prévue (recommandations HAS, 2017) : la contention mécanique ambulatoire (vêtement de contention par exemple) ' +
      'pour des troubles psychiatriques gravissimes de longue évolution avec conduites auto-agressives ou mutilations répétées, afin de préserver l’intégrité physique du patient. ' +
      'Elle s’inscrit dans un plan de soins spécifique établi par le psychiatre traitant, en dehors de l’urgence, et fait l’objet d’une évaluation clinique régulière : ' +
      'cochez alors « exception prévue » (catégorie E). Toute autre contention hors espace d’isolement doit rester très exceptionnelle et être motivée dans le dossier du patient (catégorie D).',
    'mineur': 'Patient mineur : vigilance renforcée ; informer les titulaires de l’autorité parentale.',
    'protection': 'Patient sous mesure de protection juridique : informer la personne chargée de la mesure de protection.',
    'isolement-hors-csi': 'Isolement hors chambre de soins intensifs : situation qui doit rester très exceptionnelle, à motiver dans le dossier du patient.',
    'detenu': 'Patient détenu (soins psychiatriques des personnes détenues, art. L. 3214-1 et suivants du code de la santé publique) : appliquer la procédure de l’établissement (information de l’établissement pénitentiaire, mesures de sécurité).',
    'contention': '', 'toute-mesure': ''
  };
  var DELAIS_ALERTE = [0, 15, 30, 60, 120, 240, 720, 1440];

  /** Vrai pour un libellé d'alerte vide ou fourni par l'outil (adapté à l'appellation des lieux). */
  function libelleDefaut(lib) {
    lib = String(lib || '');
    return !lib || CONFIG_DEFAUT.alertes.some(function (a) { return a.libelle === lib; }) || Object.keys(DECLENCHEURS_ALERTE).some(function (k) { return DECLENCHEURS_ALERTE[k] === lib; });
  }

  /** Règles d'alerte validées (texte par défaut si le message est vide). */
  function alertesConfig(config) {
    var liste = Array.isArray(config && config.alertes) ? config.alertes : CONFIG_DEFAUT.alertes;
    return liste.filter(function (r) { return r && DECLENCHEURS_ALERTE[r.declencheur]; }).map(function (r, i) {
      return {
        id: String(r.id || 'alerte-' + i), libelle: libelleDefaut(r.libelle) ? txtLieu(config, String(r.libelle || DECLENCHEURS_ALERTE[r.declencheur])) : String(r.libelle), active: !!r.active, declencheur: r.declencheur,
        services: Array.isArray(r.services) ? r.services.filter(Boolean) : [], nature: r.nature === 'information' ? 'information' : 'rappel',
        destinataires: String(r.destinataires || ''), delaiMinutes: Math.max(0, Math.round(+r.delaiMinutes || 0)),
        message: String(r.message || '').trim() || txtLieu(config, TEXTES_ALERTE[r.declencheur] || ''), messagePropre: !!String(r.message || '').trim(), depuis: +r.depuis || 0
      };
    });
  }

  /** Faits qui déclenchent les alertes, pour une mesure enregistrée. */
  function faitsMesure(st, m) {
    var p = st.patients[m.patientId] || {};
    return {
      type: m.type, csi: !!m.csi, service: m.service,
      libre: !estContrainte(st.config, modeA(st, m.patientId, m.debut) || m.modeHospi),
      mineur: estMineur(st, m.patientId, m.debut), protection: !!p.protection, detenu: !!p.detenu
    };
  }

  function declenche(regle, f) {
    switch (regle.declencheur) {
      case 'soins-libres': return f.libre;
      case 'mineur': return f.mineur;
      case 'protection': return f.protection;
      case 'detenu': return f.detenu;
      case 'contention-hors-csi': return f.type === 'Contention' && !f.csi;
      case 'isolement-hors-csi': return f.type === 'Isolement' && !f.csi;
      case 'contention': return f.type === 'Contention';
      case 'toute-mesure': return true;
      default: return false;
    }
  }

  /** Règles actives déclenchées par des faits (saisie en cours ou mesure enregistrée). */
  function reglesDeclenchees(config, f) {
    return alertesConfig(config).filter(function (r) {
      return r.active && (!r.services.length || r.services.indexOf(f.service) >= 0) && declenche(r, f);
    });
  }

  /**
   * Alertes d'une mesure enregistrée. Les mesures importées et celles saisies avant l'activation
   * de la règle ne déclenchent rien (l'information n'a pas pu être tracée dans l'outil).
   */
  function alertesMesure(st, m) {
    if (m.origine) return [];
    var saisie = Date.parse(m.creeLe) || m.debut;
    return reglesDeclenchees(st.config, faitsMesure(st, m)).filter(function (r) { return saisie >= r.depuis; });
  }

  /** Informations à tracer : [{ mesure, regle, echeance, retard }], les plus urgentes d'abord. */
  function informationsATracer(st, maintenant, filtre) {
    var res = [];
    listeMesures(st).forEach(function (m) {
      if (filtre && !filtre(m)) return;
      alertesMesure(st, m).forEach(function (r) {
        if (r.nature !== 'information' || (m.informations && m.informations[r.id])) return;
        var ech = m.debut + r.delaiMinutes * 60000;
        res.push({ mesure: m, regle: r, echeance: ech, retard: maintenant > ech });
      });
    });
    return res.sort(function (a, b) { return a.echeance - b.echeance; });
  }

  /** Cumuls glissants d'un patient (heures) et niveau d'alerte V1.3 (vert / jaune / rouge). */
  function cumulsPatient(st, patientId, maintenant) {
    var vg = optionsVigilance(st.config);
    var toutes = mesuresCalcul(st, maintenant);
    var c = {
      iso48: rules.cumulHeures(toutes, patientId, 'Isolement', maintenant, 2),
      cont48: rules.cumulHeures(toutes, patientId, 'Contention', maintenant, 2),
      iso15: rules.cumulHeures(toutes, patientId, 'Isolement', maintenant, 15),
      cont15: rules.cumulHeures(toutes, patientId, 'Contention', maintenant, 15)
    };
    c.niveau = (c.iso15 >= vg.isolementRouge || c.cont15 >= vg.contentionRouge) ? 'rouge' : (c.iso15 >= vg.isolementJaune || c.cont15 >= vg.contentionJaune) ? 'jaune' : 'vert';
    return c;
  }

  // ------------------------------------------------ Postes de surveillance
  function minutes(hhmm) { var x = hhmm.split(':'); return (+x[0]) * 60 + (+x[1]); }

  /** Instance de période [debut, fin] pour une date locale AAAA-MM-JJ. */
  function bornesPeriode(dateISO, periode) {
    // Constructeur en heure locale : correct aussi les jours de changement d'heure.
    var j = dateISO.split('-');
    var a = minutes(periode.debut), b = minutes(periode.fin);
    var debut = new Date(+j[0], +j[1] - 1, +j[2], 0, a).getTime();
    var fin = new Date(+j[0], +j[1] - 1, +j[2], 0, b <= a ? b + 1440 : b).getTime();
    return [debut, fin];
  }

  function dateLocaleISO(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /**
   * Postes (date × période) couverts par une mesure en CSI d'un service sur
   * les `jours` derniers jours, avec les professionnels saisis.
   * Deux emplacements par poste, comme en V1.3.
   */
  function postesSurveillance(st, service, maintenant, jours) {
    jours = jours || 7;
    var depuis = maintenant - jours * J;
    var horsCSI = optionsQualite(st.config).surveillanceHorsCSI;
    var csi = listeMesures(st).filter(function (m) {
      return m.service === service && (m.csi || horsCSI) && (typeof m.fin !== 'number' || m.fin >= depuis) && m.debut <= maintenant;
    });
    var postes = {}, min = optionsSurveillance(st.config).minParPoste;
    var periodes = periodesDe(st.config, service);
    var d = new Date(depuis - J); d.setHours(12, 0, 0, 0);
    for (; d.getTime() <= maintenant + J; d.setDate(d.getDate() + 1)) {
      var dateISO = dateLocaleISO(d.getTime());
      periodes.forEach(function (p) {
        var b = bornesPeriode(dateISO, p);
        if (b[0] > maintenant || b[1] < depuis) return;
        var couvrant = csi.filter(function (m) { var f = typeof m.fin === 'number' ? m.fin : maintenant; return m.debut < b[1] && f > b[0]; });
        if (!couvrant.length) return;
        var lieux = [];
        couvrant.forEach(function (m) { if (m.lieu && lieux.indexOf(m.lieu) < 0) lieux.push(m.lieu); });
        postes[dateISO + '|' + p.code] = { date: dateISO, periode: p.code, libelle: p.libelle, debut: b[0], fin: b[1], professionnels: [], lieux: lieux.sort(), min: min };
      });
    }
    st.professionnels.forEach(function (x) {
      var cle = x.date + '|' + x.periode;
      if (x.service === service && postes[cle]) postes[cle].professionnels.push(x);
    });
    return Object.keys(postes).map(function (k) { var p = postes[k]; p.complet = p.professionnels.length >= p.min; return p; })
      .sort(function (a, b) { return b.debut - a.debut; });
  }

  // ---------------------------------------------------- Registre anonymisé
  /** Soustrait des intervalles [a,b] à un intervalle [d,f]. */
  function soustraire(d, f, trous) {
    var morceaux = [[d, f]];
    trous.forEach(function (t) {
      var res = [];
      morceaux.forEach(function (x) {
        if (t[1] <= x[0] || t[0] >= x[1]) { res.push(x); return; }
        if (t[0] > x[0]) res.push([x[0], t[0]]);
        if (t[1] < x[1]) res.push([t[1], x[1]]);
      });
      morceaux = res;
    });
    return morceaux.filter(function (x) { return x[1] > x[0]; });
  }

  var LIB_CATEGORIES = {
    A: 'Isolement en espace dédié (CSI)',
    B: 'Isolement hors espace dédié',
    C: 'Contention en espace dédié (CSI)',
    D: "Contention hors espace d'isolement",
    E: "Contention hors espace d'isolement (exception prévue)"
  };

  /** Entrées brutes (catégorisées) d'un service, toutes années. */
  /** Vrai si la mesure (importée, numérotée dans le classeur) garde la numérotation du classeur pour son année. */
  function estFigee(st, m) {
    if (!m.numeroOrigine) return false;
    var parMesure = (st.config.registreFigeMesures || {})[m.id];
    if (parMesure === true || parMesure === false) return parMesure;
    var f = (st.config.registreFige || {})[m.service] || {};
    return !!f[new Date(m.debut).getFullYear()];
  }

  /**
   * Compteur cohérent avec la numérotation choisie pour une année importée : le dernier numéro du classeur si la
   * numérotation du classeur est conservée, sinon ce numéro diminué des entrées que l'outil numérotera lui-même
   * à partir des mesures importées. null si le dernier numéro du classeur n'est pas connu.
   */
  function compteurPour(st, service, annee, figer, maintenant) {
    var dernier = ((st.config.derniersClasseur || {})[service] || {})[annee];
    if (dernier == null) return null;
    if (figer) return +dernier;
    var fige = JSON.parse(JSON.stringify(st.config.registreFige || {}));
    if (fige[service]) delete fige[service][annee];
    var tmp = Object.assign({}, st, { config: Object.assign({}, st.config, { registreFige: fige }) });
    var n = registre(tmp, service, annee, maintenant).filter(function (e) { return e.fin !== null && (st.mesures[e.mesureId] || {}).numeroOrigine; }).length;
    return Math.max(0, +dernier - n);
  }

  var REGLES_CATEGORIES = {
    A: 'isolement en chambre de soins intensifs',
    B: 'isolement hors chambre de soins intensifs',
    C: 'contention en chambre de soins intensifs (elle couvre l’isolement qui l’accompagne)',
    D: 'contention hors espace d’isolement, sans exception prévue',
    E: 'contention hors espace d’isolement, exception prévue'
  };

  /**
   * Pourquoi une entrée du registre a sa catégorie : règle appliquée et données de la mesure,
   * et, pour une mesure importée, comparaison avec la catégorie inscrite dans le classeur.
   */
  function explicationEntree(st, e) {
    var m = st.mesures[e.mesureId] || {}, lieu = m.lieu || txtLieu(st.config, m.csi ? 'CSI' : 'hors CSI');
    if (e.fige) return 'Catégorie et numéro repris du document importé (' + e.numero + ').';
    var t = 'Catégorie ' + e.categorie + ' : ' + txtLieu(st.config, REGLES_CATEGORIES[e.categorie]) + ' — lieu « ' + lieu + ' »';
    if (m.type === 'Contention' && !m.csi) t += ', case « exception » ' + (m.exception ? 'cochée' : 'non cochée');
    if (e.categorie === 'A' && (e.debut !== m.debut || (e.fin !== null && e.fin !== m.fin))) t += txtLieu(st.config, ', portion de l’isolement en dehors de la contention en CSI');
    t += '.';
    var no = String(m.numeroOrigine || '').trim().toUpperCase(), mo = /^([A-E])/.exec(no);
    if (mo && mo[1] !== e.categorie) {
      var piste = (mo[1] === 'D' && e.categorie === 'E') || (mo[1] === 'E' && e.categorie === 'D') ? 'vérifier la case « exception » de la mesure'
        : /[AB]/.test(mo[1] + e.categorie) && /[CDE]/.test(mo[1] + e.categorie) ? 'vérifier le type de mesure ou la contention concomitante'
        : txtLieu(st.config, 'vérifier le lieu (CSI ou non)');
      t += ' Le document importé indiquait ' + mo[1] + ' (' + no + ') : ' + piste + '.';
    }
    return t;
  }

  /** Plages réelles des pauses d'une mesure (de la pause à la reprise effective, ou en cours). */
  function plagesActivesPauses(st, m, maintenant) {
    return (m.pauses || []).map(function (p) { return [p.debut, finPause(m, p, maintenant, st.config)]; })
      .filter(function (q) { return q[1] > q[0]; }).sort(function (a, b) { return a[0] - b[0]; });
  }

  /**
   * Périodes actives d'une mesure (ou d'un morceau) pour le registre : la mesure moins ses pauses réelles,
   * quel que soit le réglage des pauses (qui ne concerne que les délais du juge). `fin` null : période en cours.
   */
  function periodesActives(st, m, maintenant) {
    var fin = typeof m.fin === 'number' ? m.fin : null, finCalc = fin === null ? maintenant : fin;
    var pauses = plagesActivesPauses(st, m, maintenant);
    return soustraire(m.debut, finCalc, pauses).map(function (x) {
      return { debut: x[0], fin: (fin === null && x[1] === finCalc) ? null : x[1],
        pauseAvant: pauses.some(function (q) { return q[1] === x[0]; }), pauseApres: pauses.some(function (q) { return q[0] === x[1]; }) };
    });
  }

  function entreesRegistre(st, service, maintenant) {
    var ms = [];
    listeMesures(st).forEach(function (m) { if (typeof m.debut === 'number') morceaux(m).forEach(function (x) { if (x.service === service) ms.push(x); }); });
    var entrees = [];
    ms.forEach(function (m) {
      var fin = typeof m.fin === 'number' ? m.fin : null;
      if (estFigee(st, m) && m.entreesOrigine && m.entreesOrigine.length) {
        // Registre importé, numérotation conservée : ses lignes sont reprises à l'identique.
        m.entreesOrigine.forEach(function (o) {
          var no = String(o.numero || '').trim().toUpperCase(), mo = /^([A-E])\s*-?\s*(\d+)$/.exec(no);
          entrees.push({ cat: o.categorie || (mo ? mo[1] : 'A'), mesure: m, debut: o.debut, fin: o.fin == null ? null : o.fin, fige: true, numero: mo ? mo[1] + mo[2] : no, rang: mo ? +mo[2] : 0, professionnelsOrigine: o.professionnels || '' });
        });
        return;
      }
      if (estFigee(st, m)) {
        // Numérotation du classeur conservée : une entrée par mesure, catégorie et numéro du classeur.
        var no = String(m.numeroOrigine).trim().toUpperCase(), mo = /^([A-E])\s*-?\s*(\d+)$/.exec(no);
        var calc = m.type === 'Contention' ? (m.csi ? 'C' : (m.exception ? 'E' : 'D')) : (m.csi ? 'A' : 'B');
        entrees.push({ cat: mo ? mo[1] : calc, mesure: m, debut: m.debut, fin: fin, fige: true, numero: mo ? mo[1] + mo[2] : no, rang: mo ? +mo[2] : 0 });
        return;
      }
      // Une pause (levée temporaire) arrête la mesure au sens du registre : chaque période active forme une entrée.
      var actives = periodesActives(st, m, maintenant);
      if (m.type === 'Contention') {
        var catC = m.csi ? 'C' : (m.exception ? 'E' : 'D');
        actives.forEach(function (x) { entrees.push({ cat: catC, mesure: m, debut: x.debut, fin: x.fin, pauseAvant: x.pauseAvant, pauseApres: x.pauseApres }); });
      } else if (!m.csi) {
        actives.forEach(function (x) { entrees.push({ cat: 'B', mesure: m, debut: x.debut, fin: x.fin, pauseAvant: x.pauseAvant, pauseApres: x.pauseApres }); });
      } else {
        // Les périodes actives d'une contention en CSI deviennent des entrées C ; le reste de l'isolement actif est en A
        // (une pause de la contention seule, l'isolement continuant, est donc de l'isolement seul).
        var contentions = [];
        ms.filter(function (c) { return c.type === 'Contention' && c.csi && c.patientId === m.patientId; }).forEach(function (c) {
          periodesActives(st, c, maintenant).forEach(function (x) { contentions.push([x.debut, x.fin === null ? maintenant : x.fin]); });
        });
        var pIso = plagesActivesPauses(st, m, maintenant);
        actives.forEach(function (a) {
          var finA = a.fin === null ? maintenant : a.fin;
          soustraire(a.debut, finA, contentions).forEach(function (x) {
            entrees.push({ cat: 'A', mesure: m, debut: x[0], fin: (a.fin === null && x[1] === finA) ? null : x[1],
              pauseAvant: pIso.some(function (q) { return q[1] === x[0]; }), pauseApres: pIso.some(function (q) { return q[0] === x[1]; }) });
          });
        });
      }
    });
    return entrees;
  }

  function professionnelsSur(st, service, debut, fin) {
    return professionnelsDetailSur(st, service, debut, fin).map(function (p) { return p.nom + (p.fonction ? ' (' + p.fonction + ')' : ''); });
  }

  /**
   * Professionnels d'une entrée du registre : traces de surveillance en CSI (catégories A et C) ; à défaut,
   * soignants cités par le registre importé (« Nom (fonction) ; … »).
   */
  function professionnelsEntree(st, service, x, finRef) {
    var lieuEntree = x.lieu || (x.mesure && x.mesure.lieu) || '';
    var pros = (x.cat === 'A' || x.cat === 'C' || optionsQualite(st.config).surveillanceHorsCSI) ? professionnelsDetailSur(st, service, x.debut, finRef, lieuEntree) : [];
    if (pros.length) return pros;
    var cites = x.professionnelsOrigine || (x.fige ? '' : x.mesure.professionnelsOrigine) || '';
    return String(cites).split(/[;\n]+/).map(function (t) { t = t.trim(); var mo = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(t); return t ? { nom: mo ? mo[1] : t, fonction: mo ? mo[2] : '' } : null; }).filter(Boolean);
  }

  /**
   * Professionnels (nom, fonction) ayant surveillé une CSI d'un service entre `debut` et `fin`, sans doublon.
   * Avec `lieu` : seuls ceux qui ont surveillé ce lieu (ou tous les lieux, faute de précision).
   */
  /**
   * Traces de surveillance rangées par service et par jour (index tenu à part de l'état, refait quand la liste change) :
   * le registre n'examine que les jours couverts par chaque entrée (test de charge du 16 novembre 2026 : sans index, le
   * registre d'un service parcourait toutes les traces de tous les services pour chaque entrée).
   */
  var INDEX_PROS = typeof WeakMap === 'function' ? new WeakMap() : null;
  function indexProfessionnels(st) {
    var liste = st.professionnels || [], x = INDEX_PROS && INDEX_PROS.get(liste);
    if (x && x.n === liste.length) return x.parService;
    var parService = {};
    liste.forEach(function (p) { var sv = parService[p.service] = parService[p.service] || {}; (sv[p.date] = sv[p.date] || []).push(p); });
    if (INDEX_PROS) INDEX_PROS.set(liste, { n: liste.length, parService: parService });
    return parService;
  }
  function professionnelsDetailSur(st, service, debut, fin, lieu) {
    var pros = [], vus = {}, periodes = periodesDe(st.config, service);
    var parJour = indexProfessionnels(st)[service] || {}, candidats = [];
    // Une période peut déborder sur le lendemain (nuit) : jours de la veille du début jusqu'au jour de la fin
    for (var t = debut - J, n = 0; n < 400 && dateLocaleISO(t) <= dateLocaleISO(fin); t += J, n++) candidats = candidats.concat(parJour[dateLocaleISO(t)] || []);
    if (n >= 400) candidats = st.professionnels;   // entrée de plus d'un an : parcours complet
    candidats.forEach(function (p) {
      if (p.service !== service) return;
      if (lieu && p.lieux && p.lieux.length && p.lieux.indexOf(lieu) < 0) return;
      var per = periodes.filter(function (q) { return q.code === p.periode; })[0];
      if (!per) return;
      var b = bornesPeriode(p.date, per);
      if (b[0] < fin && b[1] > debut) {
        var cle = p.nom + '|' + (p.fonction || '');
        if (!vus[cle]) { vus[cle] = 1; pros.push({ nom: p.nom, fonction: p.fonction || '' }); }
      }
    });
    return pros;
  }

  /**
   * Registre d'un service pour une année (année du début de l'entrée).
   * A : isolement en CSI · B : isolement hors CSI · C : contention en CSI
   * D : contention hors espace d'isolement · E : idem, exception prévue.
   * Une contention en CSI couvre l'isolement qui l'accompagne : seules les
   * portions d'isolement non couvertes deviennent des entrées A. Une pause
   * (levée temporaire) arrête la mesure au sens du registre : la reprise
   * ouvre une nouvelle entrée (le réglage des pauses ne vaut que pour les
   * délais du juge). Numérotation commune aux catégories, dans l'ordre
   * d'apparition (début), attribuée dès le début de l'entrée, à la suite du
   * dernier numéro du registre antérieur s'il a été paramétré.
   */
  function registre(st, service, annee, maintenant) {
    var debutAn = new Date(annee, 0, 1).getTime(), finAn = new Date(annee + 1, 0, 1).getTime();
    var entrees = entreesRegistre(st, service, maintenant)
      .filter(function (x) { return x.debut >= debutAn && x.debut < finAn; });
    // Numérotation dans l'ordre d'apparition (début), attribuée dès le début de l'entrée.
    entrees.sort(function (a, b) {
      return a.debut - b.debut || (a.fin === null ? Infinity : a.fin) - (b.fin === null ? Infinity : b.fin) || (a.mesure.id < b.mesure.id ? -1 : a.mesure.id > b.mesure.id ? 1 : 0);
    });
    var depart = +(((st.config.compteursRegistre || {})[service] || {})[annee] || 0);
    // Numéros conservés du classeur : la numérotation de l'outil part du compteur et saute les numéros déjà pris.
    var pris = {};
    entrees.forEach(function (x) { if (x.fige && x.rang) pris[x.rang] = true; });
    var rang = depart;
    function suivant() { do { rang++; } while (pris[rang]); return rang; }
    return entrees.map(function (x) {
      var mode = modeRetenu(st, x.mesure);
      var finRef = x.fin === null ? maintenant : x.fin;
      return {
        numero: x.fige ? x.numero : x.cat + suivant(), fige: !!x.fige,
        categorie: x.cat, debut: x.debut, fin: x.fin,
        dureeHeures: (finRef - x.debut) / H,
        dureeReelleHeures: (finRef - x.debut) / H,
        pauses: [], pauseAvant: !!x.pauseAvant, pauseApres: !!x.pauseApres,
        type: x.mesure.type, lieu: x.mesure.lieu,
        psychiatre: nomMedecin(st.config, x.mesure.psychiatreDebut, x.mesure.psychiatreDebutId), modeHospi: mode.mode, basculeMode: mode.bascule,
        professionnelsDetail: (x._pd = professionnelsEntree(st, service, x, finRef)),
        professionnels: x._pd.map(function (p) { return p.nom + (p.fonction ? ' (' + p.fonction + ')' : ''); }),
        ipp: (st.patients[x.mesure.patientId] || {}).ipp || '', age: ageAu(st, x.mesure.patientId, x.debut),
        mesureId: x.mesure.id, patientId: x.mesure.patientId, service: service
      };
    });
  }

  /**
   * Numéros du registre décalés par une saisie tardive (demande du porteur du 16 novembre 2026) : une mesure saisie (ou
   * dont le début a été corrigé) après d'autres entrées de l'année qui débutent après elle prend un numéro plus petit, et
   * ces entrées sont renumérotées. Alerte postérieure, pour le cadre seulement. Mesures importées exclues.
   * Retourne [{ mesureId, patientId, saisiLe, par, debut, numeros: [numéros de la saisie], decales: [{ avant, apres }] }].
   * `depuis` : seules les saisies faites depuis cet instant.
   */
  function decalagesRegistre(st, service, annee, maintenant, depuis) {
    // Aucune mesure du service saisie dans la période demandée : rien à chercher (appel fréquent : pastille, Aujourd'hui)
    if (depuis && !Object.keys(st.mesures).some(function (k) { var m = st.mesures[k]; return m.service === service && (m.saisiLe || 0) >= depuis; })) return [];
    var reg = registre(st, service, annee, maintenant), parMesure = {};
    reg.forEach(function (e) { (parMesure[e.mesureId] = parMesure[e.mesureId] || []).push(e); });
    function saisi(e) { var m = st.mesures[e.mesureId]; return m ? (m.saisiLe || Date.parse(m.creeLe) || 0) : 0; }
    var res = [];
    Object.keys(parMesure).forEach(function (id) {
      var m = st.mesures[id];
      if (!m || m.origine || m.numeroOrigine) return;
      var t = saisi(parMesure[id][0]);
      if (!t || (depuis && t < depuis)) return;
      var siennes = parMesure[id], premier = siennes.reduce(function (a, e) { return Math.min(a, e.debut); }, Infinity);
      // Entrées des autres patients qui existaient déjà au moment de la saisie (celles du même patient se recomposent : une
      // contention découpe l'isolement qui l'accompagne)
      var decales = reg.filter(function (f) { return f.patientId !== m.patientId && !f.fige && f.debut > premier && f.debut < t && saisi(f) < t; }).map(function (f) {
        var n = siennes.filter(function (e) { return e.debut < f.debut || (e.debut === f.debut && reg.indexOf(e) < reg.indexOf(f)); }).length;
        var mo = /^([A-E])(\d+)$/.exec(f.numero);
        return n && mo ? { avant: mo[1] + (+mo[2] - n), apres: f.numero } : null;
      }).filter(Boolean);
      if (decales.length) res.push({ mesureId: id, patientId: m.patientId, saisiLe: t, par: m.creePar, debut: premier, numeros: siennes.map(function (e) { return e.numero; }), decales: decales });
    });
    return res.sort(function (a, b) { return b.saisiLe - a.saisiLe; });
  }

  // ------------------------------------------ Statistiques annuelles par patient
  /** Colonnes annuelles de l'onglet Patients (paramétrage validé : catégories A à E connues, libellé non vide). */
  function colonnesPatients(config) {
    var c = (config && config.colonnesPatients) || CONFIG_DEFAUT.colonnesPatients;
    return c.map(function (x) {
      return { libelle: String(x.libelle || '').trim(), categories: (x.categories || []).filter(function (k) { return LIB_CATEGORIES[k]; }), alerte: !!x.alerte };
    }).filter(function (x) { return x.libelle && x.categories.length; });
  }

  /**
   * Pour une année (année du début de l'entrée) et des services : par patient, nombre d'entrées du registre
   * et durée cumulée pour chaque colonne paramétrée, et nombre de mesures d'isolement et de contention
   * (décompte du juge, qui les compte séparément).
   * Retourne { colonnes, parPatient: { id: { colonnes: [{ n, heures }], isolements, contentions } } }.
   */
  function statistiquesPatients(st, services, annee, maintenant) {
    var cols = colonnesPatients(st.config), res = {};
    var debutAn = new Date(annee, 0, 1).getTime(), finAn = new Date(annee + 1, 0, 1).getTime();
    function ligne(id) {
      if (!res[id]) res[id] = { colonnes: cols.map(function () { return { n: 0, heures: 0, enCours: 0 }; }), isolements: 0, contentions: 0, entrees: 0, heuresTotal: 0, enCours: 0 };
      return res[id];
    }
    services.forEach(function (sv) {
      registre(st, sv, annee, maintenant).forEach(function (e) {
        var l = ligne(e.patientId);
        // Total de l'année : toutes les entrées (elles ne se chevauchent pas : une contention en CSI couvre son isolement)
        l.entrees++; l.heuresTotal += e.dureeHeures; if (e.fin === null) l.enCours++;
        cols.forEach(function (c, i) {
          if (c.categories.indexOf(e.categorie) < 0) return;
          l.colonnes[i].n++; l.colonnes[i].heures += e.dureeHeures;
          if (e.fin === null) l.colonnes[i].enCours++;
        });
      });
    });
    listeMesures(st).forEach(function (m) {
      if (services.indexOf(m.service) < 0 || m.debut < debutAn || m.debut >= finAn) return;
      var l = ligne(m.patientId);
      if (m.type === 'Isolement') l.isolements++; else l.contentions++;
    });
    if (optionsStats(st.config).colonneSequences) {
      sequences(st, services, annee, maintenant).forEach(function (q) { var l = ligne(q.patientId); l.sequences = (l.sequences || 0) + 1; l.heuresSequences = (l.heuresSequences || 0) + q.dureeHeures; });
    }
    return { colonnes: cols, parPatient: res, sequences: optionsStats(st.config).colonneSequences };
  }

  /**
   * Profil annuel d'un patient pour sa fiche. Totaux : entrées du registre débutées dans l'année (même règle
   * que les statistiques). Histogramme : heures réparties sur les mois réellement couverts (une entrée à cheval
   * sur deux mois ou deux années compte pour chacun sa part ; pauses déduites si le registre les déduit).
   * Retourne { annee, mois: [{ iso, cont, n }] × 12, total, iso, cont, heuresAnnee, entrees: [...] }.
   */
  function profilAnnuelPatient(st, patientId, services, annee, maintenant) {
    var res = { annee: annee, mois: [], total: 0, iso: 0, cont: 0, heuresAnnee: 0, entrees: [] };
    var d0 = new Date(annee, 0, 1).getTime(), d1 = new Date(annee + 1, 0, 1).getTime();
    var bornes = []; for (var i = 0; i <= 12; i++) bornes.push(new Date(annee, i, 1).getTime());
    for (i = 0; i < 12; i++) res.mois.push({ iso: 0, cont: 0, n: 0 });
    function recouvre(a, b, c, d) { return Math.max(0, Math.min(b, d) - Math.max(a, c)); }
    services.forEach(function (sv) {
      [annee - 1, annee].forEach(function (an) {
        registre(st, sv, an, maintenant).forEach(function (e) {
          if (e.patientId !== patientId) return;
          var fin = e.fin === null ? maintenant : e.fin, cont = /[CDE]/.test(e.categorie), cle = cont ? 'cont' : 'iso';
          if (an === annee) {
            res[cle] += e.dureeHeures; res.total += e.dureeHeures;
            res.mois[new Date(e.debut).getMonth()].n++;
          }
          if (fin <= d0 || e.debut >= d1) return;
          // Pauses déduites de la durée de l'entrée : elles sont retirées mois par mois
          var reelle = (fin - e.debut) / H, pauses = e.dureeHeures < reelle - 1e-6 ? (e.pauses || []) : [];
          for (var k = 0; k < 12; k++) {
            var ms = recouvre(e.debut, fin, bornes[k], bornes[k + 1]);
            pauses.forEach(function (p) { ms -= recouvre(Math.max(p[0], e.debut), Math.min(p[1], fin), bornes[k], bornes[k + 1]); });
            if (ms > 0) { res.mois[k][cle] += ms / H; res.heuresAnnee += ms / H; }
          }
          res.entrees.push({ debut: e.debut, fin: e.fin, finAffichee: fin, categorie: e.categorie, numero: e.numero || '', dureeHeures: e.dureeHeures, service: sv, anneeDebut: an });
        });
      });
    });
    res.entrees.sort(function (a, b) { return a.debut - b.debut; });
    return res;
  }

  // ------------------------------------------ Registre pour communication (CADA)
  /**
   * Options d'occultation du registre communiqué à un tiers (demande CADA, art. L. 311-6 CRPA).
   * Par défaut, les options les plus protectrices (CE, 8 février 2023, n° 455887).
   */
  /** Nom actuel d'un psychiatre de la liste commune des médecins (un ancien nom suit le médecin ; medecins.js). */
  function nomMedecin(config, n, id) {
    if (!n && !id) return n;
    try { var MED = (typeof self !== 'undefined' && self.SIC && self.SIC.medecins) || require('./medecins.js'); return MED.resoudre(config, n, id); } catch (e) { return n; }
  }
  var OCCULTATION_DEFAUT = { patient: 'masquer', age: 'mineur', dates: 'jour', psychiatre: 'masquer', professionnels: 'masquer', lieu: 'masquer', mode: 'afficher', pauses: 'afficher' };
  var OCCULTATION_CHOIX = {
    patient: ['masquer', 'numero'], age: ['exact', 'tranche', 'mineur', 'masquer'], dates: ['complete', 'jour', 'mois'],
    psychiatre: ['masquer', 'numero', 'generique'], professionnels: ['masquer', 'numero', 'fonction'],
    lieu: ['afficher', 'categorie', 'masquer'], mode: ['afficher', 'contrainte', 'masquer'], pauses: ['afficher', 'masquer']
  };

  function trancheAge(a) {
    if (a == null) return 'non renseigné';
    if (a < 18) return 'moins de 18 ans';
    if (a < 26) return '18 à 25 ans';
    if (a < 41) return '26 à 40 ans';
    if (a < 61) return '41 à 60 ans';
    return 'plus de 60 ans';
  }

  /**
   * Registre occulté : { colonnes, lignes (tableaux de textes), occultations (libellés des choix appliqués) }.
   * `fmt` : { date(ms), jour(ms), mois(ms), duree(h) } pour la mise en forme (fournis par l'interface).
   * Les numéros de remplacement (patients, psychiatres, soignants) sont propres à chaque édition, attribués
   * dans l'ordre d'apparition, et ne sont conservés nulle part.
   */
  function registreCommunicable(st, service, annee, maintenant, options, fmt) {
    var o = Object.assign({}, OCCULTATION_DEFAUT, options || {});
    Object.keys(OCCULTATION_CHOIX).forEach(function (k) { if (OCCULTATION_CHOIX[k].indexOf(o[k]) < 0) o[k] = OCCULTATION_DEFAUT[k]; });
    var op = optionsPauses(st.config);
    var entrees = registre(st, service, annee, maintenant);
    var numPatient = {}, nP = 0, numPsy = {}, nPsy = 0, numPro = {}, nParFonction = {};
    function patient(e) { if (!numPatient[e.patientId]) numPatient[e.patientId] = 'Patient ' + (++nP); return numPatient[e.patientId]; }
    function psychiatre(nom) {
      if (!nom) return '—';
      if (o.psychiatre === 'generique') return 'Psychiatre';
      if (!numPsy[nom]) numPsy[nom] = 'Psychiatre ' + (++nPsy);
      return numPsy[nom];
    }
    function pro(p) {
      var f = p.fonction || 'Soignant';
      if (o.professionnels === 'fonction') return f;
      var cle = p.nom + '|' + f;
      if (!numPro[cle]) { nParFonction[f] = (nParFonction[f] || 0) + 1; numPro[cle] = f + ' ' + nParFonction[f]; }
      return numPro[cle];
    }
    function quand(t) { return t == null ? 'en cours' : o.dates === 'complete' ? fmt.date(t) : o.dates === 'jour' ? fmt.jour(t) : fmt.mois(t); }
    var colonnes = ['N°', 'Catégorie'];
    if (o.patient === 'numero') colonnes.push('Patient');
    if (o.age !== 'masquer') colonnes.push(o.age === 'exact' ? 'Âge' : o.age === 'tranche' ? 'Tranche d’âge' : 'Mineur');
    if (o.mode !== 'masquer') colonnes.push(o.mode === 'contrainte' ? 'Soins sans consentement' : "Mode d'hospitalisation");
    colonnes.push('Début', 'Fin', 'Durée');
    var avecPauses = o.pauses === 'afficher' && op.active;
    if (avecPauses) colonnes.push('Levées temporaires');
    if (o.lieu !== 'masquer') colonnes.push('Lieu');
    if (o.psychiatre !== 'masquer') colonnes.push('Psychiatre');
    if (o.professionnels !== 'masquer') colonnes.push('Professionnels chargés de la surveillance');
    var lignes = entrees.map(function (e) {
      var l = [e.numero || 'en cours', e.categorie];
      if (o.patient === 'numero') l.push(patient(e));
      if (o.age === 'exact') l.push(e.age == null ? 'non renseigné' : String(e.age));
      else if (o.age === 'tranche') l.push(trancheAge(e.age));
      else if (o.age === 'mineur') l.push(e.age == null ? (estMineur(st, e.patientId, e.debut) ? 'oui' : 'non renseigné') : (e.age < 18 ? 'oui' : 'non'));
      if (o.mode === 'afficher') l.push(e.modeHospi || '—');
      else if (o.mode === 'contrainte') l.push(estContrainte(st.config, e.modeHospi) ? 'oui' : 'non');
      l.push(quand(e.debut), quand(e.fin), fmt.duree(e.dureeHeures));
      if (avecPauses) l.push([e.pauseAvant ? 'début : reprise après pause' : '', e.pauseApres ? 'fin : pause' : ''].filter(Boolean).join(' ; ') || '—');
      if (o.lieu === 'afficher') l.push(e.lieu || '—');
      else if (o.lieu === 'categorie') l.push(e.categorie === 'A' || e.categorie === 'C' ? txtLieu(st.config, 'Espace d’isolement (CSI)') : 'Hors espace d’isolement');
      if (o.psychiatre !== 'masquer') l.push(psychiatre(e.psychiatre));
      if (o.professionnels === 'fonction') {
        var parF = {}, ordreF = [];
        e.professionnelsDetail.forEach(function (p) { var f = p.fonction || 'Soignant'; if (!parF[f]) { parF[f] = 0; ordreF.push(f); } parF[f]++; });
        l.push(ordreF.length ? ordreF.map(function (f) { return parF[f] + ' ' + f; }).join(', ') : '—');
      } else if (o.professionnels !== 'masquer') l.push(e.professionnelsDetail.length ? e.professionnelsDetail.map(pro).join(', ') : '—');
      return l;
    });
    var occ = [];
    occ.push(o.patient === 'masquer' ? 'identifiant des patients occulté' : 'identifiant des patients remplacé par un numéro propre à ce document');
    occ.push({ exact: 'âge affiché', tranche: 'âge remplacé par une tranche d’âge', mineur: 'âge remplacé par la mention mineur / majeur', masquer: 'âge occulté' }[o.age]);
    occ.push({ complete: 'dates et heures complètes', jour: 'dates sans les heures', mois: 'dates réduites au mois' }[o.dates]);
    occ.push({ masquer: 'nom des psychiatres occulté', numero: 'nom des psychiatres remplacé par un numéro (Psychiatre 1…)', generique: 'nom des psychiatres remplacé par la mention « Psychiatre »' }[o.psychiatre]);
    occ.push({ masquer: 'nom des professionnels occulté', numero: 'nom des professionnels remplacé par leur fonction et un numéro (IDE 1…)', fonction: 'nom des professionnels remplacé par leur fonction et leur nombre' }[o.professionnels]);
    occ.push({ afficher: 'lieu affiché', categorie: txtLieu(st.config, 'lieu réduit à « CSI / hors CSI »'), masquer: 'lieu occulté' }[o.lieu]);
    occ.push({ afficher: 'mode d’hospitalisation affiché', contrainte: 'mode d’hospitalisation réduit à « sous contrainte : oui / non »', masquer: 'mode d’hospitalisation occulté' }[o.mode]);
    return { colonnes: colonnes, lignes: lignes, occultations: occ, options: o, entrees: entrees.length };
  }

  // ---------------------------------------------------------- Statistiques
  function stat(valeurs) {
    if (!valeurs.length) return { n: 0, total: 0, moyenne: null, min: null, max: null, mediane: null };
    var v = valeurs.slice().sort(function (a, b) { return a - b; });
    var total = v.reduce(function (s, x) { return s + x; }, 0);
    var mid = Math.floor(v.length / 2);
    return { n: v.length, total: total, moyenne: total / v.length, min: v[0], max: v[v.length - 1], mediane: v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2 };
  }

  // ------------------------------------------------ Méthode des statistiques
  var UNITES_STATS = { entrees: 'Entrées du registre', sequences: 'Séquences', mesures: 'Mesures au sens du juge (isolement et contention séparés)' };
  var TOLERANCES_SEQUENCE = [0, 15, 60, 360, 720, 1440, 2880];

  function optionsStats(config) {
    var d = CONFIG_DEFAUT.statsMethode, o = Object.assign({}, d, (config && config.statsMethode) || {});
    o.toleranceMinutes = Math.max(0, Math.min(2880, Math.round(+o.toleranceMinutes || 0)));
    if (!UNITES_STATS[o.unitePrincipale]) o.unitePrincipale = 'entrees';
    o.colonneSequences = !!o.colonneSequences;
    o.mentions = Object.assign({}, d.mentions, o.mentions || {});
    o.methodesAnterieures = o.methodesAnterieures && typeof o.methodesAnterieures === 'object' ? o.methodesAnterieures : {};
    return o;
  }

  /**
   * Séquences : entrées du registre d'un même patient (tous services confondus) qui se suivent avec un écart
   * au plus égal à la tolérance réglée (0 = elles se touchent). Une séquence est comptée l'année de son début ;
   * sa durée est la somme des durées de ses entrées (les écarts tolérés ne sont pas comptés).
   */
  function sequences(st, services, annee, maintenant, filtrePatient) {
    var tol = optionsStats(st.config).toleranceMinutes * 60000, entrees = [];
    services.forEach(function (sv) { [annee - 1, annee].forEach(function (an) { entrees = entrees.concat(registre(st, sv, an, maintenant)); }); });
    if (filtrePatient) entrees = entrees.filter(function (e) { return e.patientId === filtrePatient; });
    var parPatient = {};
    entrees.forEach(function (e) { (parPatient[e.patientId] = parPatient[e.patientId] || []).push(e); });
    var res = [];
    Object.keys(parPatient).forEach(function (pid) {
      var l = parPatient[pid].sort(function (a, b) { return a.debut - b.debut; }), cour = null;
      l.forEach(function (e) {
        var fin = e.fin === null ? maintenant : e.fin;
        if (cour && e.debut - cour.finMax <= tol) {
          cour.entrees.push(e); cour.finMax = Math.max(cour.finMax, fin); cour.enCours = cour.enCours || e.fin === null;
        } else {
          cour = { patientId: pid, debut: e.debut, finMax: fin, entrees: [e], enCours: e.fin === null };
          res.push(cour);
        }
      });
    });
    var debutAn = new Date(annee, 0, 1).getTime(), finAn = new Date(annee + 1, 0, 1).getTime();
    return res.filter(function (q) { return q.debut >= debutAn && q.debut < finAn; }).map(function (q) {
      var cats = {}; q.entrees.forEach(function (e) { cats[e.categorie] = 1; });
      var iso = cats.A || cats.B, cont = cats.C || cats.D || cats.E;
      return { patientId: q.patientId, debut: q.debut, fin: q.enCours ? null : q.finMax, enCours: q.enCours, entrees: q.entrees.length,
        dureeHeures: q.entrees.reduce(function (s, e) { return s + e.dureeHeures; }, 0),
        composition: cats.C || (iso && cont) ? 'Isolement avec contention' : iso ? 'Isolement seul' : 'Contention seule hors espace d’isolement' };
    });
  }

  function indicateursSequences(liste) {
    var term = liste.filter(function (q) { return !q.enCours; }), patients = {}, comp = {};
    term.forEach(function (q) { patients[q.patientId] = 1; comp[q.composition] = (comp[q.composition] || 0) + 1; });
    return {
      n: term.length, enCours: liste.length - term.length, patients: Object.keys(patients).length,
      duree: stat(term.map(function (q) { return q.dureeHeures; })),
      entreesParSequence: term.length ? term.reduce(function (s, q) { return s + q.entrees; }, 0) / term.length : null,
      composition: comp
    };
  }

  /** Réglages en vigueur qui influencent les statistiques, en phrases. */
  function reglesCalcul(config) {
    var op = optionsPauses(config), oc = optionsCas(config), os = optionsStats(config);
    var r = [];
    r.push(op.retrancher ? 'Levées temporaires (pauses) déduites des seuls délais du juge' : 'Levées temporaires (pauses) comptées dans les délais du juge');
    r.push('Registre et statistiques : une pause arrête la mesure (fin de l’entrée), la reprise ouvre une nouvelle entrée ; une pause de la contention seule, l’isolement continuant, est de l’isolement seul');
    r.push('Passage en soins somatiques ou aux urgences : ' + { 'poursuite-service': 'mesure poursuivie, comptée au registre du service', 'poursuite-registre': 'mesure poursuivie, comptée au registre dédié', suspension: 'mesure suspendue, période non comptée', arret: 'fin de la mesure' }[oc.somatique] + ' (règle enregistrée à chaque départ)');
    r.push('Mode d’hospitalisation retenu : le nouveau mode s’il passe des soins libres à la contrainte dans les ' + (config.delaiModeHospiHeures || 12) + ' h suivant le début');
    r.push('Séquences : entrées regroupées si l’écart ' + (os.toleranceMinutes ? 'ne dépasse pas ' + libDuree(os.toleranceMinutes) : 'est nul (entrées qui se touchent)'));
    var fige = config.registreFige || {}, ans = [];
    Object.keys(fige).forEach(function (sv) { Object.keys(fige[sv]).forEach(function (an) { if (fige[sv][an]) ans.push(an + ' (' + sv + ')'); }); });
    if (ans.length) r.push('Années importées gardant les entrées du document d’origine : ' + ans.join(', '));
    return r;
  }
  function libDuree(min) { return !min ? 'continu' : min < 60 ? min + ' min' : (min / 60) + ' h'; }

  var CLES_METHODE = ['pauses', 'casParticuliers', 'delaiModeHospiHeures', 'registreFige', 'registreFigeMesures', 'statsMethode'];

  /** Ce qui change entre deux valeurs d'un réglage de méthode (phrases), ou []. */
  function diffMethode(cle, avant, apres) {
    function cfg(v) { var c = {}; c[cle] = v; return c; }
    var a = cfg(avant), b = cfg(apres), res = [];
    if (cle === 'pauses') {
      var pa = optionsPauses(a), pb = optionsPauses(b);
      if (pa.retrancher !== pb.retrancher) res.push('pauses ' + (pa.retrancher ? 'déduites (délais du juge)' : 'comptées') + ' → ' + (pb.retrancher ? 'déduites (délais du juge)' : 'comptées'));
    } else if (cle === 'casParticuliers') {
      var ca = optionsCas(a), cb = optionsCas(b);
      if (ca.somatique !== cb.somatique || ca.serviceSomatique !== cb.serviceSomatique) res.push('règle des soins somatiques : ' + ca.somatique + ' → ' + cb.somatique + ' (départs suivants seulement)');
      if (ca.septJours !== cb.septJours) res.push('délai de sept jours (isolement, mesures longues) : ' + (ca.septJours === 'decision' ? 'depuis la décision du juge' : 'depuis le début de la mesure') + ' → ' + (cb.septJours === 'decision' ? 'depuis la décision du juge' : 'depuis le début de la mesure') + ' (échéances en cours recalculées)');
    } else if (cle === 'delaiModeHospiHeures') {
      if ((avant || 12) !== (apres || 12)) res.push('délai de bascule du mode d’hospitalisation : ' + (avant || 12) + ' h → ' + (apres || 12) + ' h');
    } else if (cle === 'statsMethode') {
      var sa = optionsStats(a), sb = optionsStats(b);
      if (sa.toleranceMinutes !== sb.toleranceMinutes) res.push('tolérance des séquences : ' + libDuree(sa.toleranceMinutes) + ' → ' + libDuree(sb.toleranceMinutes));
    } else if (JSON.stringify(avant || {}) !== JSON.stringify(apres || {})) {
      res.push(cle === 'registreFige' ? 'numérotation conservée des années importées modifiée' : 'numérotation conservée de mesures importées modifiée');
    }
    return res;
  }

  /**
   * Changements des réglages de méthode, relus au journal : [{ date, by, cle, textes, avant }] entre `debut` et `fin`.
   * Toutes les années sont recalculées avec les réglages actuels (sauf la règle des soins somatiques, enregistrée
   * avec chaque départ) : ces changements rendent les chiffres non comparables à ceux publiés avant eux.
   */
  function changementsMethode(st, debut, fin) {
    var valeurs = {}, res = [];
    CLES_METHODE.forEach(function (k) { valeurs[k] = cloner(CONFIG_DEFAUT[k] === undefined ? null : CONFIG_DEFAUT[k]); });
    function voir(e, d, at) {
      if (CLES_METHODE.indexOf(d.cle) < 0) return;
      var avant = valeurs[d.cle], textes = diffMethode(d.cle, avant, d.valeur);
      valeurs[d.cle] = cloner(d.valeur);
      var t = Date.parse(at);
      if (textes.length && t >= debut && t < fin) res.push({ date: t, by: e.by, cle: d.cle, textes: textes, avant: avant });
    }
    st.journal.forEach(function (e) {
      if (st.annules[e.id]) return;
      if (e.type === 'CONFIG') voir(e, e.data, e.at);
      if (e.type === 'LOT') (e.data.evenements || []).forEach(function (x) { if (x.type === 'CONFIG') voir(e, x.data, x.at || e.at); });
    });
    return res;
  }

  /** Statistiques recalculées avec d'autres valeurs de réglages (comparaison avant / après un changement). */
  function statistiquesAvec(st, surcharge, services, annee, maintenant) {
    var config = Object.assign({}, st.config, surcharge);
    return statistiquesAnnee(Object.assign({}, st, { config: config }), services, annee, maintenant);
  }

  /**
   * Indicateurs annuels (rapport « L'isolement et la contention en chiffres »).
   * Une mesure = une entrée du registre terminée, comptée l'année de son début.
   */
  function statistiquesAnnee(st, services, annee, maintenant) {
    var entrees = [];
    services.forEach(function (sv) { entrees = entrees.concat(registre(st, sv, annee, maintenant)); });
    var term = entrees.filter(function (e) { return e.fin !== null; });
    var pIso = {}, pCont = {}, pTous = {}, pSSC = {}, pMineurs = {}, cat = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    var heuresCSI = 0, soinsLibres = 0, mois = [];
    for (var k = 0; k < 12; k++) mois.push({ mesures: 0, heures: 0 });
    term.forEach(function (e) {
      cat[e.categorie]++;
      pTous[e.patientId] = 1;
      if (e.categorie === 'A' || e.categorie === 'B') pIso[e.patientId] = 1; else pCont[e.patientId] = 1;
      if (estContrainte(st.config, e.modeHospi)) pSSC[e.patientId] = 1; else soinsLibres++;
      if (estMineur(st, e.patientId, e.debut)) pMineurs[e.patientId] = 1;
      if (e.categorie === 'A' || e.categorie === 'C') heuresCSI += e.dureeHeures;
      var mo = new Date(e.debut).getMonth();
      mois[mo].mesures++; mois[mo].heures += e.dureeHeures;
    });
    var durees = stat(term.map(function (e) { return e.dureeHeures; }));

    // Suivi réglementaire, par mesure (dont le début est dans l'année)
    var debutAn = new Date(annee, 0, 1).getTime(), finAn = new Date(annee + 1, 0, 1).getTime();
    var mesures = listeMesures(st).filter(function (m) { return services.indexOf(m.service) >= 0 && m.debut >= debutAn && m.debut < finAn; });
    var tiers = { INFORME: 0, NON: 0, TENTATIVE: 0, A_RENSEIGNER: 0 };
    var jld = { info: 0, saisine: 0, decision: 0, levee: 0, cyclesHorsDelai: 0 };
    var motifs = {}, entretiens = { realises: 0, nonRealises: 0, nonRenseignes: 0 }, motifsFin = {};
    mesures.forEach(function (m) {
      var mo = m.motifRecours || 'Non renseigné';
      motifs[mo] = (motifs[mo] || 0) + 1;
      if (typeof m.fin === 'number') {
        if (!m.entretien) entretiens.nonRenseignes++; else if (m.entretien.realise) entretiens.realises++; else entretiens.nonRealises++;
        var mf = String(m.motifFin || 'Décision médicale').replace(/\s*\(.*$/, '');
        motifsFin[mf] = (motifsFin[mf] || 0) + 1;
      }
    });
    var calc = mesuresCalcul(st, maintenant);
    mesures.forEach(function (m) {
      m = calc.filter(function (x) { return x.id === m.id; })[0] || m;
      var t = m.tiers.length ? m.tiers[m.tiers.length - 1] : null;
      if (!t) tiers.A_RENSEIGNER++;
      else if (t.statut === 'INFORME') tiers.INFORME++;
      else if (t.statut === 'TENTATIVE') tiers.TENTATIVE++;
      else tiers.NON++;
      if (m.leveeJLD) jld.levee++;
      Object.keys(m.jld).forEach(function (c) {
        var x = m.jld[c], e = rules.echeances(calc, m, +c, st.config.parametres), hors = false;
        if (x.INFO) { jld.info++; if (typeof x.INFO.date === 'number' && x.INFO.date > e.info) hors = true; }
        if (x.SAISINE) { jld.saisine++; if (typeof x.SAISINE.date === 'number' && x.SAISINE.date > e.saisine) hors = true; }
        if (x.DECISION) { jld.decision++; if (typeof x.DECISION.date === 'number' && x.DECISION.date > e.decision) hors = true; }
        if (hors) jld.cyclesHorsDelai++;
      });
    });

    // Données saisies par le cadre (patients HC et sous contrainte, fournies par le DIM)
    var hc = 0, ssc = 0, hcOk = true, sscOk = true, commentaires = [];
    services.forEach(function (sv) {
      var s = (st.saisiesStats[sv] || {})[annee];
      if (!s || typeof s.hc !== 'number') hcOk = false; else hc += s.hc;
      if (!s || typeof s.ssc !== 'number') sscOk = false; else ssc += s.ssc;
      if (s && s.commentaire) commentaires.push(s.commentaire);
    });
    var nPat = Object.keys(pTous).length;
    return {
      annee: annee,
      patientsHC: hcOk ? hc : null, patientsSSC: sscOk ? ssc : null, commentaires: commentaires,
      mesures: term.length, enCours: entrees.length - term.length,
      patientsIsolement: Object.keys(pIso).length, patientsContention: Object.keys(pCont).length,
      patients: nPat, patientsSSCAvecMesure: Object.keys(pSSC).length,
      mesuresParPatient: nPat ? term.length / nPat : null,
      duree: durees, heuresCSI: heuresCSI,
      partPatientsHC: hcOk && hc ? nPat / hc : null,
      partPatientsSSC: sscOk && ssc ? Object.keys(pSSC).length / ssc : null,
      categories: cat, soinsLibres: soinsLibres, patientsMineurs: Object.keys(pMineurs).length,
      sequences: indicateursSequences(sequences(st, services, annee, maintenant)),
      tiers: tiers, jld: jld, mois: mois, motifsRecours: motifs, entretiens: entretiens, motifsFin: motifsFin,
      mesuresIsolement: mesures.filter(function (m) { return m.type === 'Isolement'; }).length, mesuresContention: mesures.filter(function (m) { return m.type === 'Contention'; }).length
    };
  }

  // ----------------------------------------------------------- Décompte JLD
  /**
   * Décompte d'une mesure pour la saisine du juge : mesures antérieures du
   * même type comptant dans les 15 jours glissants, puis la mesure découpée en
   * segments de 24 h (isolement) ou 12 h (contention), avec cumul progressif.
   */
  // ------------------------------------------------ Masques du décompte JLD
  var COLONNES_DECOMPTE = ['N', 'Debut', 'Fin', 'Duree', 'Cumul', 'Statut', 'Lieu', 'Commentaire'];
  var IDENTITE_DECOMPTE = ['patient', 'naissance', 'ipp', 'service', 'modeHospi', 'protection', 'mesure', 'lieu', 'psychiatre'];
  var SECTIONS_DECOMPTE = ['periode', 'situation', 'total', 'cycle', 'jld', 'tiers', 'pauses', 'mentionLegale', 'dateEdition', 'auteur'];
  var FORMATS_DUREE = ['h', 'j', 'hj'];
  var MASQUE_DEFAUT = {
    titreIsolement: 'Cumul des mesures d’isolement', titreContention: 'Cumul des mesures de contention', sousTitre: '',
    entete: '', destinataire: '', confidentiel: false,
    identite: ['patient', 'naissance', 'ipp', 'mesure', 'lieu', 'psychiatre'],
    colonnes: COLONNES_DECOMPTE.slice(),
    sections: { periode: true, situation: true, total: true, cycle: true, jld: false, tiers: false, pauses: true, mentionLegale: true, dateEdition: true, auteur: true },
    piedPage: '', signature: '',
    // Format des durées : 'h' (68 h 05), 'j' (2 j 20 h), 'hj' (68 h 05, soit 2 j 20 h 05)
    formatDuree: 'j', formatCumul: 'j',
    // Durée maximale d'une ligne du décompte (heures) ; 0 = la mesure sur une seule ligne.
    trancheIsolement: 24, trancheContention: 12,
    // Mise en évidence : 'aucune', 'actuelle' (surbrillance de la mesure actuelle), 'anterieures' (mesures antérieures grisées), 'les-deux'
    miseEnEvidence: 'aucune',
    // Papier à en-tête : image de fond (identifiant dans config.imagesDecompte), sur toutes les pages ou la première, marges (mm).
    fond: '', fondPages: 'toutes', marges: { haut: 15, droite: 15, bas: 15, gauche: 15 },
    // Export CSV du décompte (fichier nominatif) : proposé seulement si l'établissement l'active.
    exportCSV: false,
    // Mise en forme des titres (demande du porteur) : ligne « établissement — service » et titre de la mesure (le sous-titre
    // suit l'alignement du titre ; serviceALaLigne : le service sous l'établissement au lieu de « établissement — service »). taille en points (6 à 36), aligne 'gauche' | 'centre' | 'droite', avant : espace au-dessus (mm, 0 à 120).
    titres: { etab: { taille: 8.5, aligne: 'gauche', avant: 0, gras: false, italique: false, serviceALaLigne: false }, titre: { taille: 15, aligne: 'gauche', avant: 0, gras: true, italique: false },
      // service à la ligne : mise en forme propre ; sans réglage, celle de l'établissement
      service: null }
  };
  var ALIGNEMENTS_TITRE = ['gauche', 'centre', 'droite'];

  /**
   * Masque du décompte d'un service : masque par défaut, puis masque de l'établissement (`'*'`), puis
   * masque du service. Les anciens réglages (`masquer` : colonnes masquées) restent compris.
   */
  function masqueDecompte(config, service) {
    var r = cloner(MASQUE_DEFAUT), dec = (config && config.decompte) || {};
    [dec['*'], service && service !== '*' ? dec[service] : null].forEach(function (x) {
      if (!x) return;
      Object.keys(x).forEach(function (k) {
        if (k === 'masquer' || x[k] == null) return;
        if (k === 'sections') {
          Object.assign(r.sections, x.sections);
          if (x.sections.editeur !== undefined) {           // ancien réglage commun « date d'édition et auteur »
            if (x.sections.dateEdition === undefined) r.sections.dateEdition = !!x.sections.editeur;
            if (x.sections.auteur === undefined) r.sections.auteur = !!x.sections.editeur;
          }
          delete r.sections.editeur;
        }
        else if (k === 'marges') Object.assign(r.marges, x.marges);
        else if (k === 'titres') ['etab', 'titre', 'service'].forEach(function (t) { if (x.titres && x.titres[t]) r.titres[t] = Object.assign({}, r.titres[t] || {}, x.titres[t]); });
        else if (k === 'titreIsolement' || k === 'titreContention') { if (x[k]) r[k] = x[k]; }
        else r[k] = cloner(x[k]);
      });
      // Colonne « Lieu » (1.45.0) : ajoutée aux masques enregistrés avant elle.
      if (x.colonnes && !x.colonnesLieu && r.colonnes.indexOf('Lieu') < 0) {
        var ic = r.colonnes.indexOf('Commentaire');
        r.colonnes.splice(ic >= 0 ? ic : r.colonnes.length, 0, 'Lieu');
      }
      if (x.masquer && !x.colonnes) r.colonnes = COLONNES_DECOMPTE.filter(function (c) { return x.masquer.indexOf(c) < 0; });
    });
    r.colonnes = r.colonnes.filter(function (c) { return COLONNES_DECOMPTE.indexOf(c) >= 0; });
    r.identite = r.identite.filter(function (c) { return IDENTITE_DECOMPTE.indexOf(c) >= 0; });
    Object.keys(r.marges).forEach(function (k) { var v = +r.marges[k]; r.marges[k] = isFinite(v) ? Math.max(0, Math.min(80, v)) : 15; });
    ['formatDuree', 'formatCumul'].forEach(function (k) { if (FORMATS_DUREE.indexOf(r[k]) < 0) r[k] = 'j'; });
    function styleTitre(x, d) {
      var tl = +x.taille, av = +x.avant;
      return { taille: isFinite(tl) && tl >= 6 && tl <= 36 ? Math.round(tl * 2) / 2 : d.taille,
        aligne: ALIGNEMENTS_TITRE.indexOf(x.aligne) >= 0 ? x.aligne : d.aligne,
        avant: isFinite(av) ? Math.max(0, Math.min(120, Math.round(av))) : 0,
        gras: typeof x.gras === 'boolean' ? x.gras : d.gras, italique: typeof x.italique === 'boolean' ? x.italique : !!d.italique };
    }
    var etabBrut = r.titres.etab, serviceBrut = r.titres.service;
    r.titres.etab = styleTitre(etabBrut, MASQUE_DEFAUT.titres.etab);
    r.titres.etab.serviceALaLigne = etabBrut.serviceALaLigne === true;
    r.titres.titre = styleTitre(r.titres.titre, MASQUE_DEFAUT.titres.titre);
    // Service à la ligne : sans réglage propre, il reprend la mise en forme de l'établissement (espace au-dessus nul).
    var baseSv = Object.assign({}, r.titres.etab, { avant: 0 }); delete baseSv.serviceALaLigne;
    r.titres.service = serviceBrut ? styleTitre(Object.assign({}, baseSv, serviceBrut), baseSv) : baseSv;
    if (['aucune', 'actuelle', 'anterieures', 'les-deux'].indexOf(r.miseEnEvidence) < 0) r.miseEnEvidence = 'aucune';
    r.exportCSV = r.exportCSV === true;
    delete r.colonnesLieu;
    [['trancheIsolement', 24], ['trancheContention', 12]].forEach(function (x) { var v = +r[x[0]]; r[x[0]] = isFinite(v) && v >= 0 ? Math.min(168, v) : x[1]; });
    if (r.fond && !((config && config.imagesDecompte) || {})[r.fond]) r.fond = '';
    r.propre = !!(service && service !== '*' && dec[service]);
    return r;
  }

  /**
   * Décompte JLD d'une mesure à une date de référence : lignes des mesures antérieures (15 jours glissants, ou toute la
   * suite de mesures séparées de moins de 48 h si elle remonte plus loin),
   * puis de la mesure par tranches de 24 h (isolement) ou 12 h (contention).
   * Pauses déduites (option) : chaque pause interrompt le décompte par une ligne « pause » dont la durée est déduite du cumul,
   * et la ligne suivante reprend à l'heure de reprise. Sinon, les pauses sont signalées dans le commentaire.
   */
  function decompte(st, m, reference, options) {
    options = options || {};
    var toutes = mesuresCalcul(st, reference);
    m = toutes.filter(function (x) { return x.id === m.id; })[0] || m;
    var deduire = optionsPauses(st.config).retrancher;
    var fin = typeof m.fin === 'number' && m.fin < reference ? m.fin : reference;
    // Durée maximale d'une tranche (heures) : réglable par masque, 0 = mesure sur une seule ligne.
    var tranche = options.tranche != null ? +options.tranche : (m.type === 'Isolement' ? 24 : 12);
    var pas = tranche > 0 ? tranche * H : 0;
    var noMesure = 0, mesureFinie = typeof m.fin === 'number' && m.fin <= reference;
    var borne = rules.borneCumul(toutes, m, 15), debut15 = m.debut - 15 * J;
    var intervalles = [], lignes = [];
    function hhmm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    function libPause(p) { return 'levée temporaire' + (p.motif ? ' (' + p.motif + ')' : '') + (p.psychiatre ? ', décidée par ' + p.psychiatre : ''); }
    function notePausesComptees(x, d, f) {
      var notes = plagesPauses(x, reference).filter(function (q) { return q.debut < f && q.fin > d; }).map(function (q) {
        return 'levée temporaire de ' + hhmm(Math.max(q.debut, d)) + ' à ' + hhmm(Math.min(q.fin, f)) + (q.pause.motif ? ' (' + q.pause.motif + ')' : '');
      });
      return notes.length ? ' — dont ' + notes.join(', ') + ', non déduite (comptée dans le cumul)' : '';
    }
    /** Lieu de la mesure à l'instant t (segment en cours ; lieu d'origine avant l'arrivée dans le service). */
    function lieuA(x, t) {
      if (x.debutService && t < x.debutService) return { lieu: x.lieuInitial || '', csi: null, avant: true };
      var sg = (x.segments || []).filter(function (y) { return y.debut <= t; }).sort(function (a, b) { return a.debut - b.debut; }).pop();
      return sg ? { lieu: sg.lieu, csi: sg.csi } : { lieu: x.lieu, csi: x.csi };
    }
    function ligneMesure(x, d, f, commentaire, statut) {
      intervalles.push([d, f]);
      var lx = lieuA(x, d);
      lignes.push({ type: 'mesure', mesure: noMesure, lieu: lx.lieu, csi: lx.csi, avantArrivee: !!lx.avant, debut: d, fin: f, duree: (f - d) / H, cumul: rules.heuresFusionnees(intervalles), statut: statut, commentaire: commentaire + (deduire ? '' : notePausesComptees(x, d, f)) });
    }
    function lignePause(q, d, f) {
      if (q.suspension) {
        lignes.push({ type: 'pause', suspension: true, mesure: noMesure, lieu: q.lieu, csi: false, debut: d, fin: f, duree: (f - d) / H, cumul: rules.heuresFusionnees(intervalles), statut: 'SUSPENDUE',
          commentaire: 'Mesure suspendue pendant les soins somatiques ou aux urgences (' + q.lieu + ') : durée non ajoutée au cumul, règle de l’établissement.' });
        return;
      }
      lignes.push({ type: 'pause', mesure: noMesure, debut: d, fin: f, duree: (f - d) / H, cumul: rules.heuresFusionnees(intervalles), statut: 'PAUSE',
        commentaire: 'Pause : ' + libPause(q.pause) + '. Durée déduite, non ajoutée au cumul.' + (q.nonConfirmee ? ' Reprise non saisie : la durée est de nouveau comptée à partir de l’heure de reprise prévue.' : '') });
    }
    /** Découpe [d, f] d'une mesure aux bornes `grille` et aux pauses déduites ; appelle `ligne(d, f, apresPause, premiere)`. */
    function parcourir(x, d, f, grille, ligne) {
      var plages = (deduire ? plagesPauses(x, reference) : []).concat(suspensions(x, reference).map(function (z) {
        var sg = (x.segments || []).filter(function (y) { return y.debut === z[0]; })[0] || {};
        return { debut: z[0], fin: z[1], suspension: true, lieu: sg.lieu || 'soins somatiques' };
      })).filter(function (q) { return q.debut < f && q.fin > d; }).sort(function (a, b) { return a.debut - b.debut; });
      var coupe = x.debutService && x.debutService > d && x.debutService < f ? x.debutService : null;   // arrivée dans le service
      var t = d, apresPause = false, premiere = true, k = 0;
      while (t < f || (premiere && t === f)) {
        var q = plages.filter(function (z) { return z.debut <= t && z.fin > t; })[0];
        if (q) { var fp = Math.min(q.fin, f); lignePause(q, t, fp); t = fp; apresPause = q.suspension ? 'suspension' : true; premiere = false; continue; }
        while (grille && grille(k) <= t) k++;
        var suivante = Math.min(f, grille ? grille(k) : f);
        plages.forEach(function (z) { if (z.debut > t && z.debut < suivante) suivante = z.debut; });
        if (coupe && coupe > t && coupe < suivante) suivante = coupe;
        (x.segments || []).forEach(function (sg) { if (sg.debut > t && sg.debut < suivante) suivante = sg.debut; });   // changement de lieu : nouvelle ligne
        ligne(t, suivante, apresPause, premiere);
        if (suivante === t) break;
        t = suivante; apresPause = false; premiere = false;
      }
    }
    toutes.filter(function (x) {
      return x.id !== m.id && x.patientId === m.patientId && x.type === m.type && x.debut < m.debut &&
        (typeof x.fin !== 'number' || x.fin > borne);
    }).sort(function (a, b) { return a.debut - b.debut; }).forEach(function (x) {
      var d = Math.max(x.debut, borne), f = Math.min(typeof x.fin === 'number' ? x.fin : m.debut, m.debut);
      if (f <= d) return;
      noMesure++;
      parcourir(x, d, f, null, function (a, b, apres) {
        ligneMesure(x, a, b, apres ? 'Mesure antérieure : reprise après levée temporaire'
          : borne < debut15 && x.debut < debut15 ? 'Mesure antérieure comptée : suite de mesures séparées de moins de 48 heures (mesure unique pour le juge, au-delà des 15 jours)'
          : 'Mesure antérieure comptée dans les 15 jours glissants' + (x.debut < borne ? ' (partiellement)' : ''), 'TERMINÉE');
      });
    });
    var cumulAvant = rules.heuresFusionnees(intervalles);
    var grille = pas ? function (k) { return m.debut + (k + 1) * pas; } : null;
    noMesure++;
    var nTranche = 0;
    parcourir(m, m.debut, fin, grille, function (a, b, apres, premiere) {
      nTranche++;
      // Le statut est celui de la mesure (et non de la tranche) : une mesure en cours l'est sur toutes ses lignes.
      var lieuAvant = m.debutService && a < m.debutService ? ' — ' + (m.lieuInitial || 'avant l’arrivée dans le service') + ' (avant l’arrivée dans le service)' : '';
      ligneMesure(m, a, b, (m.debutService && a === m.debutService ? 'Arrivée dans le service, suite de la même mesure' : premiere ? 'Début de la mesure' + lieuAvant : apres === 'suspension' ? 'Retour dans le service : reprise de la mesure' : apres ? 'Reprise de la mesure après levée temporaire' + (pas ? ' (tranche ' + nTranche + ')' : '') : 'Suite de la même mesure (tranche ' + nTranche + ')'), mesureFinie ? 'TERMINÉE' : 'EN COURS');
    });
    // N° : numéro de la mesure dans le décompte, suivi du numéro de tranche si elle occupe plusieurs lignes (2.1, 2.2…).
    var parMesure = {}, rang = {};
    lignes.forEach(function (l) { if (l.type === 'mesure') parMesure[l.mesure] = (parMesure[l.mesure] || 0) + 1; });
    lignes.forEach(function (l) {
      l.actuelle = l.mesure === noMesure;   // lignes de la mesure faisant l'objet du décompte (pauses comprises)
      if (l.type !== 'mesure') { l.n = ''; return; }
      rang[l.mesure] = (rang[l.mesure] || 0) + 1;
      l.n = parMesure[l.mesure] > 1 ? l.mesure + '.' + rang[l.mesure] : String(l.mesure);
    });
    var dernier = lignes[lignes.length - 1];
    if (dernier && dernier.type === 'pause' && !mesureFinie) dernier.statut = dernier.suspension ? 'SUSPENDUE (EN COURS)' : 'PAUSE EN COURS';
    return {
      lignes: lignes, cumulAvant: cumulAvant, total: rules.heuresFusionnees(intervalles), enCours: !mesureFinie, reference: fin, fenetreDebut: borne, suite: borne < debut15,
      tranches: lignes.some(function (l) { return /\./.test(l.n); }), tranche: tranche, debutService: m.debutService || null, lieuInitial: m.lieuInitial || '', apresMainlevee: apresMainlevee(st, m),
      pausesRetranchees: deduire, pauses: plagesPauses(m, fin)
    };
  }

  // ------------------------------------------------------------------ Assistant d'installation de la copie robocopy
  // Prépare un bloc de commandes PowerShell à coller une seule fois, en administrateur, sur la machine qui fera la copie :
  // script recopié sur le disque, dossiers créés, première copie, tâche planifiée. Le script lui-même (`script`,
  // kit/outils/miroir-robocopy.ps1) est intégré au bloc : rien à télécharger.
  var INTERVALLES_ROBOCOPY = [5, 10, 15, 30, 60];

  /** Chemin Windows absolu : UNC (\\serveur\partage…) ou lecteur (C:\…), sans caractère interdit. */
  function cheminWindows(c) {
    c = String(c || '').trim().replace(/\//g, '\\').replace(/\\+$/, '');
    if (!c || /[<>"|?*\r\n\t]/.test(c)) return null;
    if (/^\\\\[^\\]+\\[^\\]+/.test(c)) return { chemin: c, unc: true };
    if (/^[A-Za-z]:\\[^:]*$/.test(c) || /^[A-Za-z]:$/.test(c)) return { chemin: c.length === 2 ? c + '\\' : c, unc: false };
    return null;
  }

  /**
   * `o` : { type 'serveur' | 'local', principal, secours, exports (sous-dossier), intervalle (min), compte 'service' | 'agents',
   * utilisateur (compte de service, ex. DOMAINE\svc-tessera), script (texte du script), dossierOutil (C:\TesseraSante) }.
   * Retourne { erreurs: [texte], texte (bloc à coller), tache (nom de la tâche planifiée) }.
   */
  function commandesRobocopy(o) {
    o = o || {};
    var erreurs = [], type = o.type === 'local' ? 'local' : 'serveur';
    var p = cheminWindows(o.principal), sv = cheminWindows(o.secours), outil = cheminWindows(o.dossierOutil || 'C:\\TesseraSante');
    // compte : 'service' (compte du domaine), 'agents' (groupe Utilisateurs, administrateur requis pour l'installer),
    // 'session' (session Windows de la personne qui colle les commandes, sans droits d'administrateur ; copie locale seulement)
    var compte = o.compte === 'agents' || o.compte === 'session' ? o.compte : 'service', utilisateur = String(o.utilisateur || '').trim();
    var intervalle = INTERVALLES_ROBOCOPY.indexOf(+o.intervalle) >= 0 ? +o.intervalle : 15;
    var exports = String(o.exports || 'exports').replace(/\//g, '\\').replace(/^\\+|\\+$/g, '') || 'exports';
    if (!p) erreurs.push('Chemin du dossier des données : indiquez un chemin réseau complet (ex. \\\\serveur\\partage\\TesseraSante) ou un lecteur (ex. Z:\\TesseraSante).');
    if (!sv) erreurs.push(type === 'local' ? 'Dossier de la copie locale : indiquez un dossier du disque du poste (ex. C:\\TesseraSante-local).' : 'Dossier de secours : indiquez un chemin réseau complet (ex. \\\\serveur-secours\\partage\\TesseraSante-secours).');
    if (sv && type === 'local' && sv.unc) erreurs.push('La copie locale doit être sur le disque du poste (ex. C:\\TesseraSante-local), pas sur le réseau.');
    if (p && sv && p.chemin.toLowerCase() === sv.chemin.toLowerCase()) erreurs.push('Le dossier des données et le dossier de copie doivent être différents.');
    if (p && sv && sv.chemin.toLowerCase().indexOf(p.chemin.toLowerCase() + '\\') === 0) erreurs.push('Le dossier de copie ne doit pas se trouver à l’intérieur du dossier des données.');
    if (!outil || outil.unc) erreurs.push('Dossier du script : indiquez un dossier du disque de la machine (ex. C:\\TesseraSante).');
    if (compte === 'service' && !/^[^\\\s'"]+\\[^\\\s'"]+$/.test(utilisateur) && !/^[^@\s'"]+@[^@\s'"]+$/.test(utilisateur)) erreurs.push('Compte de service : indiquez-le sous la forme DOMAINE\\nom-du-compte.');
    if (compte === 'session' && type !== 'local') erreurs.push('« Ma session seulement » est réservé à la copie locale d’un poste : un dossier de secours sur un serveur doit être copié par un compte de service, même quand personne n’est connecté.');
    if (!o.script) erreurs.push('Script de copie introuvable dans l’outil.');
    var tache = type === 'local' ? 'TesseraSante - copie locale' : 'TesseraSante - dossier de secours';
    if (compte === 'session') tache += ' - <votre identifiant Windows>';
    if (erreurs.length) return { erreurs: erreurs, texte: '', tache: tache };
    function q(v) { return "'" + String(v).replace(/'/g, "''") + "'"; }
    var L = [];
    L.push('# Tessera Santé — installation de la ' + (type === 'local' ? 'copie locale de ce poste' : 'copie vers le dossier de secours') + ' (robocopy).');
    L.push(compte === 'session' ? '# À coller en une fois dans PowerShell (sans droits d’administrateur), dans la session Windows qui utilisera le poste, puis Entrée.' : '# À coller en une fois dans PowerShell ouvert en administrateur, sur ' + (type === 'local' ? 'le poste désigné' : 'la machine qui fera la copie (serveur de préférence)') + ', puis Entrée.');
    L.push('& {');
    L.push("$ErrorActionPreference = 'Stop'");
    L.push('$Principal = ' + q(p.chemin) + '; $Secours = ' + q(sv.chemin) + '; $Exports = ' + q(exports) + "; $Type = '" + type + "'");
    if (compte === 'session') {
      // Sans droits d'administrateur : script et journal dans le profil de la personne, tâche à son nom
      L.push("$Outil = Join-Path $env:LOCALAPPDATA 'TesseraSante'; $Script = Join-Path $Outil 'miroir-robocopy.ps1'; $Journal = $Outil");
      L.push("$Moi = $env:USERDOMAIN + '\\' + $env:USERNAME; $Tache = " + q(tache.replace(' - <votre identifiant Windows>', '')) + " + ' - ' + $env:USERNAME");
    } else {
      L.push('$Outil = ' + q(outil.chemin) + "; $Script = Join-Path $Outil 'miroir-robocopy.ps1'; $Tache = " + q(tache));
      L.push("$Journal = Join-Path $env:ProgramData 'TesseraSante'");
      L.push("$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)");
      L.push("if (-not $admin) { throw 'PowerShell n’est pas ouvert en administrateur : clic droit sur PowerShell, « Exécuter en tant qu’administrateur », puis recollez ces commandes.' }");
    }
    L.push("if (-not (Test-Path -LiteralPath $Principal)) { throw ('Dossier des données inaccessible depuis cette machine : ' + $Principal) }");
    L.push("if (-not (Test-Path -LiteralPath (Join-Path $Principal 'coffre.json'))) { throw ('Ce dossier ne contient pas les données de l’outil (coffre.json absent) : ' + $Principal) }");
    if (type === 'local') L.push("if (-not (Test-Path -LiteralPath $Secours)) { New-Item -ItemType Directory -Path $Secours | Out-Null; Write-Host ('Dossier créé : ' + $Secours) }");
    else L.push("if (-not (Test-Path -LiteralPath $Secours)) { throw ('Dossier de secours inaccessible : ' + $Secours + ' (créez-le, vide, avec les mêmes droits que le dossier des données)') }");
    L.push('New-Item -ItemType Directory -Force -Path $Outil, $Journal | Out-Null');
    if (compte === 'agents') {
      L.push("# Agents connectés au poste : droits de modification sur le journal et la copie locale (groupe Utilisateurs)");
      L.push("& icacls.exe $Journal /grant '*S-1-5-32-545:(OI)(CI)M' | Out-Null");
      if (type === 'local') L.push("& icacls.exe $Secours /grant '*S-1-5-32-545:(OI)(CI)M' | Out-Null");
    } else if (compte === 'session') {
      // rien à régler : la personne a déjà accès à son profil et au dossier qu'elle crée
    } else if (type === 'local') {
      L.push("& icacls.exe $Journal /grant ($Compte + ':(OI)(CI)M') | Out-Null; & icacls.exe $Secours /grant ($Compte + ':(OI)(CI)M') | Out-Null".replace(/\$Compte/g, q(utilisateur)));
    } else {
      L.push("& icacls.exe $Journal /grant (" + q(utilisateur) + " + ':(OI)(CI)M') | Out-Null");
    }
    L.push("$contenu = @'");
    String(o.script).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n').forEach(function (l) { L.push(l); });
    L.push("'@");
    L.push('[IO.File]::WriteAllText($Script, $contenu, (New-Object Text.UTF8Encoding $true))');
    L.push("Write-Host ('Script enregistré : ' + $Script)");
    L.push("Write-Host 'Première copie en cours (quelques minutes la première fois)…'");
    L.push("$Log = Join-Path $Journal 'miroir-robocopy.log'");
    L.push('& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Script -Principal $Principal -Secours $Secours -Exports $Exports -Type $Type -Journal $Log');
    L.push("if ($LASTEXITCODE -ne 0) { throw ('La première copie s’est arrêtée (code ' + $LASTEXITCODE + ') : la raison est dans ' + $Log + '. Rien n’a été planifié.') }");
    L.push("$arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"' + $Script + '\" -Principal \"' + $Principal + '\" -Secours \"' + $Secours + '\" -Exports \"' + $Exports + '\" -Type ' + $Type + ' -Journal \"' + $Log + '\"'");
    L.push("$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments");
    L.push('$declencheurs = @(New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes ' + intervalle + '))');
    if (compte === 'agents') L.push('$declencheurs += New-ScheduledTaskTrigger -AtLogOn');
    if (compte === 'session') L.push('$declencheurs += New-ScheduledTaskTrigger -AtLogOn -User $Moi');
    L.push('$reglages = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 2)');
    if (compte === 'agents') {
      L.push("$qui = New-ScheduledTaskPrincipal -GroupId 'S-1-5-32-545' -RunLevel Limited");
      L.push('Register-ScheduledTask -TaskName $Tache -Action $action -Trigger $declencheurs -Settings $reglages -Principal $qui -Force | Out-Null');
    } else if (compte === 'session') {
      L.push("$qui = New-ScheduledTaskPrincipal -UserId $Moi -LogonType Interactive -RunLevel Limited");
      L.push("try { Register-ScheduledTask -TaskName $Tache -Action $action -Trigger $declencheurs -Settings $reglages -Principal $qui -Force -ErrorAction Stop | Out-Null }");
      L.push("catch { throw ('Ce poste n’autorise pas la création de tâches planifiées sans droits d’administrateur (' + $_.Exception.Message + '). La première copie est faite ; demandez au service informatique l’installation en mode administrateur.') }");
    } else {
      L.push('$id = Get-Credential -UserName ' + q(utilisateur) + " -Message 'Mot de passe du compte de service qui exécutera la copie'");
      L.push("if (-not $id) { throw 'Mot de passe non saisi : rien n’a été planifié (la première copie est faite).' }");
      L.push('Register-ScheduledTask -TaskName $Tache -Action $action -Trigger $declencheurs -Settings $reglages -User $id.UserName -Password $id.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null');
    }
    L.push("Write-Host ('Installation terminée : tâche « ' + $Tache + ' » toutes les " + intervalle + " minutes" + (compte === 'agents' ? ", quand un agent est connecté au poste" : compte === 'session' ? ", pendant la session de ' + $Moi + '" : ", sous le compte " + utilisateur.replace(/'/g, "''")) + ".') -ForegroundColor Green");
    L.push("Write-Host ('Journal : ' + $Log)");
    L.push('}');
    // PowerShell lit l'apostrophe typographique comme un guillemet : apostrophes droites (doublées dans les chaînes),
    // sauf dans le script intégré (chaîne littérale) et les commentaires.
    var debutScript = L.indexOf("$contenu = @'"), finScript = L.lastIndexOf("'@");
    L = L.map(function (l, i) { return (i > debutScript && i < finScript) || /^#/.test(l) ? l : l.replace(/[\u2018\u2019]/g, "''"); });
    return { erreurs: [], texte: L.join('\r\n') + '\r\n', tache: tache };
  }

  // ------------------------------------------------------------------ Export et import des réglages
  // Fichier JSON en clair, sans aucune donnée de patient, ni compte, ni mot de passe : paramétrage seulement.
  // Groupes = rubriques de l'administration ; les réglages propres aux données (numérotation, rapports annuels,
  // dossier de secours) ne sont jamais exportés. Tout nouveau paramètre de CONFIG_DEFAUT doit figurer dans un groupe
  // ou dans REGLAGES_EXCLUS (test unitaire).
  var FORMAT_REGLAGES = 'suivi-isocont-reglages';
  var GROUPES_REGLAGES = [
    { code: 'etablissement', libelle: 'Établissement, services et lieux d’isolement', cles: ['etablissement', 'services', 'modulesServices', 'fichePatient', 'lieuxCSI', 'lieuIsolement'] },
    { code: 'conservation', libelle: 'Conservation des données : durées (données des patients, registre d’isolement et de contention)', cles: ['conservation'] },
    { code: 'identitePatients', libelle: 'Identité des patients : affichage selon le RNIV, création des fiches', cles: ['identitePatients'] },
    { code: 'patients', libelle: 'Module Patients : modèles d’import de la liste du DPI', cles: ['importPatients', 'patientsListe', 'patientsChamps'] },
    { code: 'champs', libelle: 'Données ajoutées (patients, médecins) et réglages des données (couleurs, délais)', cles: ['champsAjoutes', 'reglagesDonnees'] },
    { code: 'capacites', libelle: 'Capacité d’accueil des services (lits, fermetures, lits réservés)', cles: ['capacites'] },
    { code: 'psychologues', libelle: 'Liste commune des psychologues', cles: ['psychologues'] },
    { code: 'infos', libelle: 'Informations du service : pièces jointes', cles: ['infos'] },
    { code: 'poles', libelle: 'Pôles (regroupements de services)', cles: ['poles'] },
    { code: 'chambres', libelle: 'Chambres, lits et plan des services', cles: ['chambres'] },
    { code: 'charteIntervenants', libelle: 'Charte de confidentialité des intervenants extérieurs', cles: ['charteIntervenants'] },
    { code: 'salles', libelle: 'Salles et bureaux : plage affichée, horaires des présences, nom sur les occupations des autres plannings', cles: ['salles'] },
    { code: 'messagerie', libelle: 'Messagerie : onglet Informations, pièces jointes, conservation, durée d’affichage', cles: ['messagerie', 'etiquettesCommunes'] },
    { code: 'documents', libelle: 'Documents : corbeille, masques de fond', cles: ['documents', 'masquesDocuments'] },
    { code: 'conges', libelle: 'Congés : types, droits, validateurs, jours fériés, couleurs, avertissement', cles: ['conges'] },
    { code: 'prescriptions', libelle: 'Prescriptions et surveillance : champs obligatoires, plan de soins, pancarte', cles: ['prescriptions', 'planSoins', 'pancarte'] },
    { code: 'mouvements', libelle: 'Mouvements : motifs, modes de sortie, admission', cles: ['mouvements'] },
    { code: 'transmissions', libelle: 'Transmissions ciblées : cibles, équipes, lecture', cles: ['transmissions'] },
    { code: 'observations', libelle: 'Observations médicales : natures, bons somatiques', cles: ['observations'] },
    { code: 'social', libelle: 'Suivi social : natures, démarches, listes de la situation', cles: ['social'] },
    { code: 'legaux', libelle: 'Documents légaux : documents suivis, signatures, modèles, destinataires', cles: ['legaux'] },
    { code: 'recueil', libelle: 'Information médicale : unités, formes d’activité, correspondances, délais', cles: ['recueil'] },
    { code: 'secours', libelle: 'Secours du DPI : modules ouverts pendant un incident, plusieurs postes sans réseau, textes, exercice de panne, comptes provisoires', cles: ['secours', 'comptesProvisoires'] },
    { code: 'travaux', libelle: 'Demandes de travaux : types, lieux, gravités, urgences, délai d’affichage, numéro des services techniques', cles: ['travaux'] },
    { code: 'intervenants', libelle: 'Patients : types et champs des professionnels ou structures de la prise en charge', cles: ['intervenants'] },
    { code: 'agendaReglages', libelle: 'Agenda : réglages par service (inscriptions, permissions, sorties)', cles: ['agendaReglages'] },
    { code: 'largeursColonnes', libelle: 'Largeur des colonnes des tableaux d’Isocont', cles: ['largeursColonnes'] },
    { code: 'vuesEnsemble', libelle: 'Module Vue d’ensemble : vues, colonnes, groupes, synthèse', cles: ['vuesEnsemble'] },
    { code: 'vehicules', libelle: 'Module Véhicules : types de véhicules et de signalements, données ajoutées', cles: ['vehicules', 'vehiculesInformation'] },
    { code: 'agenda', libelle: 'Module Agenda : identité du patient affichée, types d’alertes', cles: ['agenda'] },
    { code: 'psychiatres', libelle: 'Liste des médecins (noms) et ancienne liste des psychiatres', cles: ['psychiatres', 'medecins'] },
    { code: 'suiviMedical', libelle: 'Module Suivi médical : délais d’alerte, gardes et astreintes, lieux de présence', cles: ['suiviMedical'] },
    { code: 'saisie', libelle: 'Postes de surveillance, modes d’hospitalisation et listes de saisie', cles: ['libelleJuge', 'periodes', 'periodesService', 'surveillance', 'modesHospitalisation', 'listes', 'informateursTiers', 'organisationJLD'] },
    { code: 'affichage', libelle: 'Points de vigilance, écran de connexion (contact, consigne, logo), barre des modules, page « Aujourd’hui »', cles: ['vigilance', 'affichage', 'barreModules', 'groupesBarre', 'aujourdhui'] },
    { code: 'boitesMail', libelle: 'Messageries du service : boîtes aux lettres et webmail', cles: ['boitesMail'] },
    { code: 'accesClinique', libelle: 'Données cliniques : rôles limités aux patients présents, bris de glace (rôles, durée)', cles: ['accesClinique'] },
    { code: 'consultations', libelle: 'Traçabilité des consultations des dossiers patients : durée de conservation, écrans tracés, rôles lecteurs', cles: ['consultations'] },
    { code: 'connexions', libelle: 'Historique des connexions : durée de conservation, heure de fin, rôles lecteurs, noms des postes', cles: ['connexions'] },
    { code: 'heures', libelle: 'Heures supplémentaires : motifs, heures payées et plafond, enregistrement dans le logiciel de gestion du temps', cles: ['heures'] },
    { code: 'formations', libelle: 'Formations : étape d’enregistrement dans le logiciel de gestion du temps, rôles qui la confirment', cles: ['formations'] },
    { code: 'formalites', libelle: 'Formalités d’admission et de sortie : activation, liste, délais', cles: ['formalites'] },
    { code: 'controles', libelle: 'Contrôles des chambres de soins intensifs et contrôles périodiques : check-list, second agent, surveillance', cles: ['controles'] },
    { code: 'audits', libelle: 'Audits internes : grilles et auditeurs désignés', cles: ['audits'] },
    { code: 'roles', libelle: 'Rôles et accès, verrouillage après inactivité', cles: ['roles', 'inactiviteMinutes'] },
    { code: 'groupes', libelle: 'Groupes d’agents (équipes, groupes de travail)', cles: ['groupes'] },
    { code: 'legal', libelle: 'Règles légales (seuils et cycles JLD)', cles: ['parametres'], prudence: true },
    { code: 'pauses', libelle: 'Pauses et délai de bascule du mode d’hospitalisation', cles: ['pauses', 'delaiModeHospiHeures'] },
    { code: 'alertes', libelle: 'Alertes de l’établissement', cles: ['alertes'] },
    { code: 'cas', libelle: 'Cas particuliers', cles: ['casParticuliers'] },
    { code: 'registre', libelle: 'Registre, statistiques et qualité', cles: ['colonnesPatients', 'statsMethode', 'qualite'] },
    { code: 'decompte', libelle: 'Décompte JLD (masques, papier à en-tête)', cles: ['decompte', 'imagesDecompte'] },
    { code: 'technique', libelle: 'Exports, rappel des sauvegardes, postes de travail', cles: ['exports', 'sauvegarde', 'verrouDossier', 'verificationVersion', 'nouveautes'] }
  ];
  // Prêts de droits et demandes de comptes (0.31.0) : propres aux agents de l'établissement, jamais exportés ;
  // fonctions soumises à avis (13 novembre 2026) : décisions et avis propres à chaque établissement
  var REGLAGES_EXCLUS = { modulesEtablissement: 1, permissionsModules: 1, compteursRegistre: 1, registreFige: 1, derniersClasseur: 1, registreFigeMesures: 1, rapportsAnnuels: 1, miroir: 1, copieLocale: 1, gardien: 1, pilote: 1, comptesProvisoiresDecisions: 1, delegations: 1, comptesDemandes: 1, remisesRefusees: 1, validations: 1, comptesPoles: 1, rolesServices: 1 };
  var REGLAGES_SUPPLEMENTAIRES = { imagesDecompte: {} };   // paramètres sans valeur par défaut dans CONFIG_DEFAUT

  function groupeDeCle(cle) { return GROUPES_REGLAGES.filter(function (g) { return g.cles.indexOf(cle) >= 0; })[0] || null; }
  function natureValeur(v) { return v === null ? 'null' : Array.isArray(v) ? 'tableau' : typeof v; }

  /**
   * Fichier des réglages : `groupes` = codes des groupes à exporter (tous par défaut).
   * `meta` : { outil (version), etablissement, maintenant (ms) }.
   */
  function exporterReglages(config, groupes, meta) {
    meta = meta || {};
    var choisis = GROUPES_REGLAGES.filter(function (g) { return !groupes || groupes.indexOf(g.code) >= 0; });
    var reglages = {};
    choisis.forEach(function (g) {
      g.cles.forEach(function (k) {
        if (config[k] === undefined) return;
        var v = cloner(config[k]);
        if (k === 'statsMethode' && v) delete v.methodesAnterieures;   // propre à l'historique de ces données
        if (k === 'alertes' && Array.isArray(v)) v = v.map(function (r) { var x = Object.assign({}, r); delete x.depuis; return x; });
        reglages[k] = v;
      });
    });
    return { format: FORMAT_REGLAGES, version: 1, outil: meta.outil || '', exporteLe: new Date(meta.maintenant || Date.now()).toISOString(),
      etablissement: meta.etablissement || config.etablissement || '', groupes: choisis.map(function (g) { return g.code; }), reglages: reglages };
  }

  /**
   * Analyse un fichier de réglages avant import. `ctx` : { servicesUtilises: [codes], rolesUtilises: [codes], maintenant }.
   * Retourne { source, groupes: [{ code, libelle, prudence, cles: [{ cle, valeur, change }], change }], ignores: [{ cle, raison }] }.
   * Lève une erreur si le fichier n'est pas un fichier de réglages de l'outil.
   */
  function analyserReglages(fichier, config, ctx) {
    ctx = ctx || {};
    if (!fichier || typeof fichier !== 'object' || fichier.format !== FORMAT_REGLAGES) throw new Error('Ce fichier n’est pas un fichier de réglages de l’outil (export « Réglages » de l’administration).');
    if (!(fichier.version >= 1) || fichier.version > 1) throw new Error('Ce fichier de réglages vient d’une version plus récente de l’outil (format ' + fichier.version + ') : mettez d’abord l’outil à jour.');
    var src = fichier.reglages;
    if (!src || natureValeur(src) !== 'object') throw new Error('Le fichier de réglages est vide ou abîmé.');
    var ignores = [], parGroupe = {};
    Object.keys(src).forEach(function (k) {
      if (REGLAGES_EXCLUS[k]) { ignores.push({ cle: k, raison: 'propre aux données d’origine, jamais importé' }); return; }
      var g = groupeDeCle(k);
      var defaut = CONFIG_DEFAUT[k] !== undefined ? CONFIG_DEFAUT[k] : REGLAGES_SUPPLEMENTAIRES[k];
      if (!g || defaut === undefined) { ignores.push({ cle: k, raison: 'inconnu de cette version de l’outil' }); return; }
      if (natureValeur(src[k]) !== natureValeur(defaut)) { ignores.push({ cle: k, raison: 'valeur invalide' }); return; }
      var notes = [], v = ajusterReglage(k, cloner(src[k]), config, ctx, notes);
      (parGroupe[g.code] = parGroupe[g.code] || []).push({ cle: k, valeur: v, note: notes.join(' '), change: JSON.stringify(v) !== JSON.stringify(config[k] === undefined ? defaut : config[k]) });
    });
    var groupes = GROUPES_REGLAGES.filter(function (g) { return parGroupe[g.code]; }).map(function (g) {
      var cles = parGroupe[g.code];
      return { code: g.code, libelle: g.libelle, prudence: !!g.prudence, cles: cles, change: cles.some(function (c) { return c.change; }) };
    });
    return { source: { etablissement: String(fichier.etablissement || ''), exporteLe: fichier.exporteLe || '', outil: String(fichier.outil || '') }, groupes: groupes, ignores: ignores };
  }

  /** Adapte une valeur importée aux données présentes (sans jamais retirer ce qui est utilisé). */
  function ajusterReglage(k, v, config, ctx, notes) {
    if (k === 'alertes') {
      // Une alerte ne s'applique qu'aux mesures saisies après son activation : jamais à l'historique.
      var actuelles = alertesConfig(config);
      return v.filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
        var a = actuelles.filter(function (x) { return x.id === r.id; })[0];
        return Object.assign({}, r, { depuis: r.active ? (a && a.active && a.declencheur === r.declencheur ? (a.depuis || 0) : (ctx.maintenant || Date.now())) : 0 });
      });
    }
    if (k === 'statsMethode') {
      var ant = (config.statsMethode || {}).methodesAnterieures;
      delete v.methodesAnterieures;
      if (ant) v.methodesAnterieures = cloner(ant);
      return v;
    }
    if (k === 'services') {
      v = v.filter(function (x) { return x && typeof x.code === 'string' && x.code.trim(); });
      var codes = v.map(function (x) { return x.code; }), gardes = [];
      (ctx.servicesUtilises || []).forEach(function (c) {
        if (codes.indexOf(c) >= 0) return;
        var a = (config.services || []).filter(function (x) { return x.code === c; })[0];
        v.push(a ? cloner(a) : { code: c, libelle: c });
        codes.push(c); gardes.push(c);
      });
      if (gardes.length) notes.push('Service(s) absent(s) du fichier mais utilisé(s) dans ces données (mesures ou comptes), conservé(s) : ' + gardes.join(', ') + '.');
      return v;
    }
    if (k === 'roles') {
      var act = config.roles || {}, rgardes = [];
      (ctx.rolesUtilises || []).forEach(function (c) {
        if (c === 'ADMIN' || ROLES_FOURNIS.indexOf(c) >= 0) return;
        if ((!v[c] || v[c].supprime) && act[c]) { v[c] = cloner(act[c]); rgardes.push(act[c].libelle || c); }
      });
      if (rgardes.length) notes.push('Rôle(s) attribué(s) à des comptes mais absent(s) du fichier, conservé(s) : ' + rgardes.join(', ') + '.');
      return v;
    }
    return v;
  }

  /**
   * Changements à enregistrer pour les groupes choisis, et avertissements sur leur cohérence avec les données.
   * Retourne { changements: [[cle, valeur]], avertissements: [texte] }.
   */
  function reglagesAImporter(analyse, groupesChoisis, config, ctx) {
    ctx = ctx || {};
    var changements = [], avert = [], finale = Object.assign({}, config);
    analyse.groupes.forEach(function (g) {
      if (groupesChoisis.indexOf(g.code) < 0) return;
      g.cles.forEach(function (c) { if (c.change) { changements.push([c.cle, c.valeur]); finale[c.cle] = c.valeur; } });
    });
    var importe = {}; changements.forEach(function (c) { importe[c[0]] = c[1]; });
    analyse.groupes.forEach(function (g) {
      if (groupesChoisis.indexOf(g.code) >= 0) g.cles.forEach(function (c) { if (c.change && c.note) avert.push(c.note); });
    });
    var codesSv = (finale.services || []).map(function (x) { return x.code; });
    var orphelins = {};
    function voir(c) { if (c && c !== '*' && codesSv.indexOf(c) < 0) orphelins[c] = 1; }
    if (importe.lieuxCSI) Object.keys(importe.lieuxCSI).forEach(voir);
    if (importe.periodesService) Object.keys(importe.periodesService).forEach(voir);
    if (importe.decompte) Object.keys(importe.decompte).forEach(voir);
    if (importe.alertes) importe.alertes.forEach(function (r) { (r.services || []).forEach(voir); });
    if (importe.roles) Object.keys(importe.roles).forEach(function (k) { var r = importe.roles[k]; if (r && Array.isArray(r.services)) r.services.forEach(voir); });
    if (Object.keys(orphelins).length) avert.push('Réglages prévus pour des services qui n’existent pas ici (sans effet tant que ces services n’existent pas) : ' + Object.keys(orphelins).join(', ') + '.');
    if (importe.alertes && importe.alertes.some(function (r) { return r.active; })) avert.push('Les alertes actives ne s’appliqueront qu’aux mesures saisies après l’import, jamais à l’historique.');
    if (importe.parametres) avert.push('Les règles légales (seuils et cycles JLD) seront modifiées : à n’importer qu’en cas d’évolution des textes, après vérification.');
    if (importe.verrouDossier === true) avert.push('Le choix du dossier sera bloqué sur les postes à leur prochaine connexion.');
    if (importe.exports && JSON.stringify((importe.exports || {}).cheminReseau) !== JSON.stringify((config.exports || {}).cheminReseau)) avert.push('Le chemin réseau du dossier des exports change : vérifiez-le (Sauvegardes et exports → Dossier des exports).');
    return { changements: changements, avertissements: avert };
  }

  return {
    rolesComplets: rolesComplets, poles: poles, poleDe: poleDe, poleSuivi: poleSuivi, ecartsPoles: ecartsPoles,
    droits: D, champ: champ, ROLES: ROLES, DROITS: DROITS, ACCES: ACCES, ROLES_FOURNIS: ROLES_FOURNIS, rolesConfig: rolesConfig, libRole: libRole, accesDefaut: accesDefaut, voitTousServices: voitTousServices, exigeService: exigeService, ROLES_DE_SERVICE: ROLES_DE_SERVICE, accesFormation: accesFormation, CONFIG_DEFAUT: CONFIG_DEFAUT, LIB_CATEGORIES: LIB_CATEGORIES,
    peut: peut, servicesDe: servicesDe, periodesDe: periodesDe, estContrainte: estContrainte,
    reduire: reduire, definirControleConfig: definirControleConfig, optionsSurveillance: optionsSurveillance, agentsSurveillance: agentsSurveillance, dossierExports: dossierExports, optionsExports: optionsExports, exportsAPurger: exportsAPurger, dossierExportService: dossierExportService, cheminWindowsExports: cheminWindowsExports, DOSSIER_ETABLISSEMENT: DOSSIER_ETABLISSEMENT, CONSERVATION_EXPORTS: CONSERVATION_EXPORTS, annulabilite: annulabilite, profilAnnuelPatient: profilAnnuelPatient, libLieu: libLieu, txtLieu: txtLieu, lieuDetaille: lieuDetaille, listesConfig: listesConfig, libRaccourci: libRaccourci, optionsVigilance: optionsVigilance, optionsAffichage: optionsAffichage, comparerVersions: comparerVersions, commandesRobocopy: commandesRobocopy, cheminWindows: cheminWindows, INTERVALLES_ROBOCOPY: INTERVALLES_ROBOCOPY, registreSeul: registreSeul, ONGLETS_MASQUABLES: ONGLETS_MASQUABLES, ongletVisible: ongletVisible, NIVEAUX_JOURNAL: NIVEAUX_JOURNAL, niveauJournal: niveauJournal, servicesSaisie: servicesSaisie, servicesCibles: servicesCibles, journalVisible: journalVisible, GROUPES_REGLAGES: GROUPES_REGLAGES, REGLAGES_EXCLUS: REGLAGES_EXCLUS, exporterReglages: exporterReglages, analyserReglages: analyserReglages, reglagesAImporter: reglagesAImporter, LIEUX_ISOLEMENT: LIEUX_ISOLEMENT, cheminEvenement: cheminEvenement, filtrerIntegrite: filtrerIntegrite, trierEvenements: trierEvenements, deplier: deplier,
    listeMesures: listeMesures, suiviJLD: suiviJLD, suiteJuge: suiteJuge, decalagesRegistre: decalagesRegistre, cycleJuge: cycleJuge, dureeHeures: dureeHeures,
    tiersCycle: tiersCycle, modeA: modeA, modeRetenu: modeRetenu, estMineur: estMineur, cumulsPatient: cumulsPatient,
    postesSurveillance: postesSurveillance, bornesPeriode: bornesPeriode, dateLocaleISO: dateLocaleISO,
    registre: registre, estFigee: estFigee, explicationEntree: explicationEntree, REGLES_CATEGORIES: REGLES_CATEGORIES, compteurPour: compteurPour, colonnesPatients: colonnesPatients, statistiquesPatients: statistiquesPatients, registreCommunicable: registreCommunicable, OCCULTATION_DEFAUT: OCCULTATION_DEFAUT, OCCULTATION_CHOIX: OCCULTATION_CHOIX, trancheAge: trancheAge, ageAu: ageAu, soustraire: soustraire, statistiquesAnnee: statistiquesAnnee, decompte: decompte,
    PAUSE_MAX_HEURES: PAUSE_MAX_HEURES, optionsPauses: optionsPauses, pauseEnCours: pauseEnCours, repriseAutomatique: repriseAutomatique, finPause: finPause,
    exclusions: exclusions, plagesPauses: plagesPauses, pausesSur: pausesSur, mesuresCalcul: mesuresCalcul, dureePausesHeures: dureePausesHeures,
    optionsCas: optionsCas, libelleJuge: libelleJuge, texteJuge: texteJuge, informateursTiers: informateursTiers, libInformateur: libInformateur, optionsStats: optionsStats, UNITES_STATS: UNITES_STATS, TOLERANCES_SEQUENCE: TOLERANCES_SEQUENCE, sequences: sequences, indicateursSequences: indicateursSequences,
    reglesCalcul: reglesCalcul, changementsMethode: changementsMethode, statistiquesAvec: statistiquesAvec, CLES_METHODE: CLES_METHODE, optionsQualite: optionsQualite, donneesPatient: donneesPatient, auDelaConservation: auDelaConservation, propositionsEnAttente: propositionsEnAttente, morceaux: morceaux, suspensions: suspensions, MOTIFS_FIN: MOTIFS_FIN, mainlevees: mainlevees, mainleveeRecente: mainleveeRecente, apresMainlevee: apresMainlevee, ciblePatient: ciblePatient, doublonsPossibles: doublonsPossibles, normaliserNom: normaliserNom,
    DECLENCHEURS_ALERTE: DECLENCHEURS_ALERTE, TEXTES_ALERTE: TEXTES_ALERTE, DELAIS_ALERTE: DELAIS_ALERTE, alertesConfig: alertesConfig, faitsMesure: faitsMesure,
    reglesDeclenchees: reglesDeclenchees, alertesMesure: alertesMesure, informationsATracer: informationsATracer,
    COLONNES_DECOMPTE: COLONNES_DECOMPTE, IDENTITE_DECOMPTE: IDENTITE_DECOMPTE, SECTIONS_DECOMPTE: SECTIONS_DECOMPTE, MASQUE_DEFAUT: MASQUE_DEFAUT, FORMATS_DUREE: FORMATS_DUREE, masqueDecompte: masqueDecompte
  };
});