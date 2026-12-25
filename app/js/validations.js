// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — fonctions soumises à avis (décision du porteur du 13 novembre 2026, CLAUDE.md § 2).
 *
 * Une fonction qui demande un avis (délégué à la protection des données, responsable de la sécurité informatique,
 * ressources humaines, direction des soins…) peut être développée sans attendre l'avis, mais l'établissement doit
 * pouvoir la désactiver. Ce fichier tient :
 *   - le catalogue de ces fonctions, chacune rattachée à ses interlocuteurs ;
 *   - leur état dans l'établissement (réglage `validations`, saisie CONFIG du journal du socle) : « désactivé »,
 *     « activé sur accord hiérarchique (pilote) » ou « activé après avis », avec date, auteur et référence ;
 *   - les contrôles utilisés par le reste de l'application (module masqué, données ajoutées masquées).
 *
 * Fonctions nouvelles : livrées désactivées. Fonctions déjà développées avant la décision : activées par défaut
 * (« accord hiérarchique », sans date), pour ne rien changer à l'existant. Isocont n'y figure pas (registre légal).
 * Une fonction désactivée masque ses écrans : ses données sont conservées, jamais supprimées, et restent reprises
 * dans l'export du droit d'accès.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(function () { return require('./modules.js'); });
  else (root.SIC = root.SIC || {}).validations = factory(function () { return root.SIC.modules; });
})(typeof self !== 'undefined' ? self : this, function (registreModules) {
  'use strict';

  /** Interlocuteurs, dans l'ordre d'affichage de l'onglet « Validations ». */
  var INTERLOCUTEURS = [
    { code: 'dpo', libelle: 'Délégué à la protection des données (DPO, référent RGPD)' },
    { code: 'rssi', libelle: 'Responsable de la sécurité informatique (RSSI)' },
    { code: 'si', libelle: 'Service informatique (DSI ou direction du numérique, selon l’établissement)' },
    { code: 'rh', libelle: 'Direction des ressources humaines' },
    { code: 'soins', libelle: 'Direction des soins et commission médicale d’établissement (CME)' },
    { code: 'juridique', libelle: 'Direction juridique' },
    { code: 'representants', libelle: 'Représentants du personnel' }
  ];

  /**
   * Catalogue. `categorie` : 'clinique' ou 'personnel' (pendant le pilote, l'accord hiérarchique suppose d'avoir
   * informé le délégué à la protection des données), sinon 'autre'. `existante` : fonction développée avant la
   * décision du 13 novembre 2026 (activée par défaut). `modules` : modules masqués quand la fonction est désactivée.
   * `champs` : données ajoutées masquées ('clinique' : option « donnée clinique » ; 'agent' : données du personnel).
   * `ou` : où se trouvent les réglages propres à la fonction dans l'application.
   */
  var CATALOGUE = [
    { code: 'conges', libelle: 'Module Congés : demandes, droits et soldes des agents', categorie: 'personnel', interlocuteurs: ['dpo', 'rh'], existante: true, modules: ['conges'],
      description: 'Données du personnel (absences, droits à congés, soldes). Désactivé : la fenêtre Congés est masquée ; les demandes et décisions sont conservées.',
      ou: 'Administration → Congés' },
    { code: 'donnees-personnel', libelle: 'Données du personnel ajoutées aux fiches des agents', categorie: 'personnel', interlocuteurs: ['dpo', 'rh', 'representants'], existante: true, champs: ['agent'],
      description: 'Données ajoutées par l’établissement dans la fiche des agents (Équipe, vues « Agents » de la Vue d’ensemble). Désactivé : ces données sont masquées partout ; elles sont conservées.',
      ou: 'Administration → Réglages généraux → données ajoutées (agents)' },
    { code: 'vehicules', libelle: 'Module Véhicules : réservations et signalements', categorie: 'autre', interlocuteurs: ['dpo'], existante: true, modules: ['vehicules'],
      description: 'Réservations nominatives des véhicules de l’établissement (agent, trajet, horaires). Base légale et durée de conservation à confirmer. Désactivé : la fenêtre Véhicules est masquée ; les réservations sont conservées.',
      ou: 'Administration → Véhicules de l’établissement' },
    { code: 'donnee-clinique', libelle: 'Option « donnée clinique » des données ajoutées', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], existante: true, champs: ['clinique'],
      description: 'Données ajoutées marquées « donnée clinique » par l’administrateur (clé propre obligatoire). Désactivé : ces données sont masquées partout ; elles sont conservées.',
      ou: 'Administration → Réglages généraux → données ajoutées' },
    { code: 'formations', libelle: 'Module Formations : inscriptions des agents, décisions, départs en formation', categorie: 'personnel', interlocuteurs: ['dpo', 'rh'], existante: false, modules: ['formations'],
      description: 'Données du personnel (formations demandées, décisions, liste d’attente, départs). Désactivé : la fenêtre Formations est masquée ; les inscriptions sont conservées. Pendant le pilote, activation sur accord hiérarchique après information du délégué à la protection des données.',
      ou: 'Administration → Formations' },
    { code: 'heures', libelle: 'Module Heures supplémentaires : déclarations, récupérations, décisions, soldes', categorie: 'personnel', interlocuteurs: ['dpo', 'rh'], existante: false, modules: ['heures'],
      description: 'Données du personnel (heures supplémentaires déclarées, motifs, décisions, récupérations, soldes et corrections). Tessera ne calcule pas la paie : le logiciel de gestion du temps reste la référence. Désactivé : la fenêtre Heures supplémentaires est masquée ; les saisies sont conservées. Pendant le pilote, activation sur accord hiérarchique après information du délégué à la protection des données.',
      ou: 'Administration → Heures supplémentaires' },
    { code: 'entretiens', libelle: 'Entretiens des agents (suivi, recadrage, reprise, intégration)', categorie: 'personnel', interlocuteurs: ['dpo', 'rh', 'representants'], existante: false,
      description: 'Comptes rendus d’entretiens menés par le cadre de l’agent, lus par lui seul et, à son choix, par un ou plusieurs supérieurs et par l’agent (signature possible, avec ses observations). Contenu chiffré pour les seuls lecteurs ; l’administrateur ne le lit pas. Retrait possible de l’export du droit d’accès quand un entretien concerne d’autres agents. À articuler avec le dossier administratif de l’agent (éviter un dossier parallèle). Désactivé : l’onglet Entretiens est masqué ; les entretiens sont conservés.',
      ou: 'Équipe → Entretiens' },
    { code: 'bris-de-glace', libelle: 'Bris de glace : lecture temporaire des données cliniques d’un patient', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], existante: false,
      description: 'Un agent sans accès aux données cliniques d’un patient les lit pour une durée limitée (fin du poste par défaut), avec une justification obligatoire ; tracé au journal, cadre du service et administrateur de garde informés, relecture mensuelle par le cadre, export pour le délégué à la protection des données. Accès garanti par l’application et la traçabilité (la clé des données cliniques est remise aux rôles qui peuvent y recourir). Désactivé : plus de nouveau bris de glace ; la liste reste consultable.',
      ou: 'Administration → Patients → Données cliniques' },
    { code: 'dossier-clinique', libelle: 'Données cliniques du séjour : feuille de staff clinique (codes CIM, motif, projet thérapeutique, dépendance) et notes cliniques', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], existante: false, modules: ['clinique'],
      description: 'Données de santé rattachées au séjour, écrites et lues par les rôles réglés (IDE, cadre, médecins par défaut), avec les limites communes (patients présents, bris de glace). Le dossier patient informatisé reste la référence clinique : risque de double saisie et de divergence à examiner avec la direction des soins et la commission médicale. Désactivé : la fenêtre Données cliniques est masquée ; les données sont conservées.',
      ou: 'Administration → Rôles et accès ; Données cliniques' },
    { code: 'audit-dossier', libelle: 'Audits de la tenue du dossier du patient', categorie: 'clinique', interlocuteurs: ['dpo', 'soins'], existante: false,
      description: 'Audit interne réalisé sur le dossier d’un patient (grille « Tenue du dossier » du module Audits internes) : la saisie garde la référence du séjour, jamais le nom, et les réponses aux critères. Le dossier patient informatisé reste la référence ; l’audit en vérifie la tenue. Désactivé : la grille est masquée et ne peut plus être remplie ; les audits faits sont conservés.',
      ou: 'Administration → Audits internes' },
    { code: 'documents-fichiers', libelle: 'Documents : fichiers joints gardés tels quels (PDF, images, Word, Excel…)', categorie: 'autre', interlocuteurs: ['dpo', 'rssi'], existante: false,
      description: 'Fichiers déposés dans le module Documents sans conversion, seuls ou par lots : chiffrés par la clé propre de chaque document, rangés à part des saisies sur le partage, privés jusqu’à leur partage ; rattachables à un agent, un patient ou une salle sans être partagés avec eux. Images et PDF affichés dans l’application, autres fichiers téléchargés (droit d’export du document, tracé au journal). Taille maximale et types acceptés réglés par l’établissement. Points à examiner : nature des fichiers déposés (aucune donnée clinique ; documents concernant des agents ou des patients), durée de conservation, place occupée sur le partage, fichiers en clair une fois téléchargés. Désactivé : l’import en lots convertit seulement Word et Excel ; les fichiers déjà déposés restent conservés et lisibles par ceux qui y ont accès.',
      ou: 'Documents → Importer des fichiers ; Administration → Documents' },
    { code: 'synchro-caldav', libelle: 'Synchronisation de Mes tâches et de Mon agenda avec l’agenda de la messagerie (Zimbra…) et le téléphone (DAVx5)', categorie: 'autre', interlocuteurs: ['dpo', 'rssi', 'si'], existante: false,
      description: 'Chaque agent qui le choisit relie Tessera à son agenda de la messagerie de l’établissement (protocole CalDAV) : ses tâches personnelles et partagées (liste « Tessera — tâches ») et son agenda (« Tessera — agenda » : rendez-vous personnels et partagés, éléments de Mon agenda sans identité de patient — type, lieu, horaire) y sont copiés et synchronisés dans les deux sens avec le téléphone (application DAVx5), à la fréquence choisie par l’agent ; seul l’horaire d’un élément du service revient du téléphone, si l’agent peut le modifier dans Tessera ; l’agenda de la messagerie peut être affiché dans Mon agenda. Le navigateur échange directement avec le serveur de messagerie de l’établissement, dont l’adresse est autorisée sur place par le script de mise à jour (aucune autre connexion). Mot de passe de la messagerie saisi par l’agent, gardé en mémoire pendant la session ou, s’il le choisit, chiffré par sa clé de liste (jamais écrit au journal), redemandé quand le serveur le refuse. Points à examiner : copie des tâches et des rendez-vous (sans donnée clinique) sur le serveur de messagerie et sur le téléphone de l’agent (téléphone professionnel ou personnel, verrouillage, perte), messagerie hébergée dans l’établissement ou non, mémorisation du mot de passe, ouverture de la règle de connexion de la page vers ce seul serveur, réglage du serveur de messagerie (échanges entre origines). Désactivé : la synchronisation s’arrête ; ce qui a été copié reste dans l’agenda de la messagerie jusqu’à ce que l’agent le supprime.',
      ou: 'Agenda → Mes tâches → Synchronisation ; Administration → Validations' },
    { code: 'chiffrement-post-quantique', libelle: 'Chiffrement post-quantique hybride des clés (ECDH + ML-KEM-1024)', categorie: 'autre', interlocuteurs: ['rssi'], existante: false,
      description: 'Protège les clés des modules contre un futur ordinateur quantique capable de casser le chiffrement à courbes elliptiques (risque « récolter maintenant, déchiffrer plus tard » : copie du partage gardée pour être ouverte plus tard). Activé : chaque clé personnelle créée ensuite (nouveau compte, mot de passe changé ou réinitialisé, « Tout renouveler », nouveau code de secours) reçoit aussi une clé ML-KEM-1024 (norme FIPS 203), attestée avec le coffre ; les clés des modules remises à ses détenteurs le sont dans des enveloppes hybrides, qui exigent de casser les deux algorithmes. ML-KEM vient du seul composant tiers de Tessera (bibliothèque @noble/post-quantum 0.7.1, version figée et contrôlée par son empreinte, non auditée de façon indépendante), employé toujours avec le chiffrement actuel : une faiblesse de l’un ne fait pas tomber l’autre. Les données déjà chiffrées sont protégées pour les générations de clés remises ensuite : après l’équipement des agents, « Tout renouveler » donne la meilleure protection. Les messages, documents et coordonnées réservés à leurs destinataires le sont aussi : chaque clé de destinataire reçoit une partie ML-KEM attestée à la connexion suivante de l’administrateur. Désactivé : plus aucune clé ML-KEM n’est créée ; celles qui existent restent employées.',
      ou: 'Administration → Validations ; Comptes et sécurité' },
    { code: 'tracabilite-consultations', libelle: 'Traçabilité des consultations des dossiers patients', categorie: 'personnel', interlocuteurs: ['dpo', 'rssi', 'representants'], existante: false,
      description: 'Chaque ouverture du dossier d’un patient (fiche, mesures d’isolement et de contention, données cliniques, exports à son nom ; pas les listes) laisse une trace : agent, date et heure, patient, écran, service, mention « hors de ses services ». Référentiels de l’Agence du numérique en santé (politique de sécurité des systèmes d’information de santé). Traces chiffrées, lisibles par l’administrateur et les rôles lecteurs réglés (cadre pour ses services par défaut ; rôle à créer pour le délégué à la protection des données), signées par l’agent, rangées hors du journal pour être purgées à la fin de leur durée de conservation (5 ans par défaut). Utiles pour répondre à un patient qui demande qui a consulté son dossier. Points à examiner : information des agents (l’outil trace leur activité, sans servir à évaluer leur travail), durée de conservation, inscription au registre des traitements, rôles lecteurs. Limite : seule l’application trace. Désactivé : plus aucune trace n’est écrite ; celles qui existent restent consultables et sont purgées à leur échéance.',
      ou: 'Patients → Consultations ; Administration → Patients → Traçabilité des consultations' },
    { code: 'historique-connexions', libelle: 'Historique des connexions : agents et postes', categorie: 'personnel', interlocuteurs: ['dpo', 'rssi', 'representants'], existante: false,
      description: 'Chaque connexion est inscrite : agent, date et heure, poste, dossier habituel ou copie du poste, version de Tessera. Sert à la sécurité des accès, jamais au contrôle du temps de travail : aucune durée n’est calculée, et l’heure de fin n’est gardée que si l’établissement le choisit. Conservation de 6 mois, réglable de 1 à 12, puis suppression. Lecture par le cadre pour les agents de ses services, et par l’administrateur. Information des agents et des représentants du personnel avant l’activation. Désactivé : plus rien n’est inscrit ; l’historique existant reste lisible jusqu’à son échéance.',
      ou: 'Administration → Réglages généraux → Postes et connexions' },
    { code: 'effacement-donnees', libelle: 'Effacement des données échues', categorie: 'autre', interlocuteurs: ['dpo', 'rssi', 'juridique', 'rh'], existante: false,
      description: 'Efface les données dont la durée de conservation est dépassée (durées fixées par l’établissement, « non fixée » par défaut) : données des patients depuis leur dernière activité, registre d’isolement et de contention à part ; éléments des modules (agenda, réservations, demandes, messages, contrôles, audits, instantanés, documents supprimés) depuis leur dernière activité (0.105.0) ; données du personnel à venir. L’administrateur lance l’effacement à la main, après la liste des données échues : une archive chiffrée est d’abord écrite dans le dossier des exports (code d’ouverture remis une fois, à garder sous scellé), puis les fichiers des saisies sont supprimés du partage et déclarés au journal (empreintes), sans fausse alerte d’intégrité ; une saisie qui concerne aussi un patient non échu est gardée. Action irréversible sur le partage. Limites : les sauvegardes, le miroir robocopy et l’historique du coffre gardent leurs copies jusqu’à leur propre rotation. Points à examiner : durées de conservation (registre des traitements), procédure d’archivage, place du registre légal, durées des données du personnel (ressources humaines).',
      ou: 'Administration → Patients → Conservation des données' },
    { code: 'comptes-provisoires', libelle: 'Comptes provisoires créés par le cadre pendant un incident', categorie: 'autre', interlocuteurs: ['rssi', 'soins', 'dpo'], existante: false,
      description: 'Pendant un incident déclaré (Secours du DPI), le cadre crée pour ses services le compte d’un médecin ou d’un agent qui n’en a pas : médecin, interne, infirmier, aide-soignant ou secrétaire, jamais cadre ni administrateur. Le poste du cadre remet à ce compte les clés de sa fonction, parmi celles que le cadre détient : exception à la règle selon laquelle l’administrateur confirme toute remise de clé. Le compte tient dans un fichier à part, signé par le cadre et vérifié par chaque poste ; il passe d’un poste à l’autre par le dossier relais ou la clé navette, protégé par un mot de passe tiré au hasard. L’administrateur valide ou refuse après l’incident ; sans réponse, le compte est suspendu (7 jours par défaut, réglable). Désactivé : ces comptes ne s’ouvrent plus, leurs saisies sont conservées.',
      ou: 'Secours du DPI → Incident ; Administration → Comptes' },
    { code: 'modules-etablissement', libelle: 'Modules ajoutés par l’établissement (écrits par d’autres développeurs)', categorie: 'autre', interlocuteurs: ['rssi', 'si'], existante: false,
      description: 'Modules posés par le service informatique à côté de Tessera (dossier « modules-etablissement »), approuvés un par un par l’administrateur : seuls les fichiers approuvés, à l’empreinte près, sont chargés après la connexion. Un module chargé s’exécute dans la même page que Tessera : l’approbation fixe le code exécuté, elle ne remplace pas sa relecture par le responsable de la sécurité informatique. Désactivé : aucun module de l’établissement n’est chargé ; les données déjà saisies sont conservées.',
      ou: 'Administration → Modules installés' },
    { code: 'memoire-poste', libelle: 'Connexion plus rapide : saisies déjà vérifiées gardées sur le poste', categorie: 'autre', interlocuteurs: ['rssi', 'dpo'], existante: false,
      description: 'Le navigateur de chaque poste garde une copie des saisies déjà lues et dont la signature a été vérifiée, chiffrée par la clé personnelle de l’agent connecté (lui seul peut la relire), pour ne relire sur le partage que les saisies nouvelles à la connexion suivante. Une saisie n’est reprise que si la clé qui l’a vérifiée est toujours valide. Copie de données de santé sur le disque du poste : à examiner avec le chiffrement du poste et le profil Windows des agents. Désactivé : la copie de chaque agent est effacée du poste à sa connexion suivante ; le partage reste la seule référence.',
      ou: 'Administration → Validations ; À propos → Vitesse d’ouverture sur ce poste' },
    { code: 'copie-cle-usb', libelle: 'Gardien des postes : copie complète sur deux clés USB', categorie: 'autre', interlocuteurs: ['rssi', 'si', 'dpo'], existante: false,
      description: 'Le gardien copie l’application et toutes les données chiffrées (sans les exports, qui sont en clair) sur deux clés préparées, utilisées en alternance, pour reconstituer Tessera si le réseau, le dossier de secours et les postes sont perdus. Données de santé chiffrées sur un support amovible : perte ou vol possible, sortie de l’établissement à encadrer. Protection BitLocker des clés : non exigée par défaut, à exiger d’une case dans les réglages. Désactivé : plus aucune copie, après un nouvel enregistrement des réglages pour les postes ; les clés déjà faites sont à récupérer et à effacer.',
      ou: 'Administration → Sauvegardes et exports → Gardien des postes' },
    { code: 'copie-sauvegarde-dpi', libelle: 'Copie chiffrée de la sauvegarde du DPI, faite par le gardien d’un poste', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'si', 'soins'], existante: false,
      description: 'Le logiciel de l’établissement dépose la sauvegarde du dossier patient informatisé en clair sur un poste du service. Le gardien de ce poste en écrit une copie chiffrée dans les données de Tessera, pour ne pas dépendre de ce seul poste ; elle suit les copies locales, le dossier de secours et les clés USB. L’original est seulement lu. Le gardien ne peut pas relire la copie ; elle s’ouvre dans Secours du DPI, avec un rôle autorisé, pendant que le mode secours est activé (réglable), et chaque ouverture est inscrite au journal. À vérifier avec le service informatique et l’éditeur du DPI : droit de copier cette sauvegarde. Copie du dossier de tous les patients du service : analyse d’impact, durée de garde (7 jours par défaut). Désactivé : plus aucune copie, après un nouvel enregistrement des réglages pour les postes ; les copies déjà faites ne se lisent plus et sont à effacer par le service informatique (dossier « sauvegarde-dpi »).',
      ou: 'Administration → Sauvegardes et exports → Gardien des postes ; Secours du DPI' },
    { code: 'mesure-usage', libelle: 'Mesure d’usage anonyme', categorie: 'autre', interlocuteurs: ['representants', 'dpo'], existante: false,
      description: 'Nombre de saisies par module et par semaine, et nombre d’agents ayant saisi (jamais leur identité ; masqué sous 3 agents), calculés à partir du journal, pour évaluer le pilote. Information des agents et des représentants du personnel avant activation.',
      ou: 'Administration → Mesure d’usage' }
  ];

  var ETATS = { desactive: 'Désactivé', accord: 'Activé sur accord hiérarchique (pilote)', avis: 'Activé après avis' };
  /** Rôles qui voient le rappel d'une fonction activée sur accord hiérarchique seulement : le cadre et la direction. */
  var ROLES_RAPPEL = ['ADMIN', 'CADRE', 'CADRE_SUP', 'DIRECTEUR_SOINS'];
  var MOTIF_DATE = /^\d{4}-\d{2}-\d{2}$/;

  function texte(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max || 200) : ''; }
  function dateValide(v) { return typeof v === 'string' && MOTIF_DATE.test(v) && !isNaN(Date.parse(v + 'T12:00:00Z')) ? v : ''; }
  function interlocuteur(code) { return INTERLOCUTEURS.filter(function (i) { return i.code === code; })[0] || null; }
  /**
   * Fonctions soumises à avis déclarées par les modules (`avis` du contrat, 0.113.0) : ajoutées au catalogue sans
   * toucher au socle. Une fonction déclarée par un module est toujours nouvelle (livrée désactivée) ; `masquerModule`
   * masque la fenêtre du module tant qu'elle est désactivée. Un code déjà pris par le socle est ignoré.
   */
  function declarees() {
    var reg = null; try { reg = registreModules(); } catch (e) { reg = null; }
    if (!reg || typeof reg.liste !== 'function') return [];
    var codes = {}, res = [];
    CATALOGUE.forEach(function (f) { codes[f.code] = 1; });
    reg.liste().forEach(function (m) {
      (Array.isArray(m.avis) ? m.avis : []).forEach(function (a) {
        if (!a || !a.code || codes[a.code]) return;
        codes[a.code] = 1;
        res.push({ code: a.code, libelle: a.libelle, categorie: ['clinique', 'personnel'].indexOf(a.categorie) >= 0 ? a.categorie : 'autre',
          interlocuteurs: (a.interlocuteurs || []).filter(function (i) { return interlocuteur(i); }), existante: false,
          modules: a.masquerModule ? [m.id] : undefined, description: a.description || '', ou: a.ou || '', module: m.id });
      });
    });
    return res;
  }
  /** Catalogue complet : fonctions du socle et des modules livrés avec Tessera, puis fonctions déclarées par les modules. */
  // Gardé en mémoire (0.157.1) tant que les modules déclarés et leurs fonctions sont les mêmes : consulté des milliers de
  // fois pour afficher une page. L'état choisi par l'établissement, lui, est relu à chaque fois dans la configuration.
  var garde = null;
  function modulesDeclares() { var reg = null; try { reg = registreModules(); } catch (e) { reg = null; } return reg && typeof reg.liste === 'function' ? reg.liste() : []; }
  function lireCatalogue() {
    var l = modulesDeclares();
    if (!garde || garde.avis.length !== l.length || l.some(function (m, i) { return garde.modules[i] !== m || garde.avis[i] !== m.avis || garde.tailles[i] !== (m.avis || []).length; })) {
      garde = { modules: l.slice(), avis: l.map(function (m) { return m.avis; }), tailles: l.map(function (m) { return (m.avis || []).length; }), liste: CATALOGUE.concat(declarees()), par: Object.create(null) };
      garde.liste.forEach(function (f) { if (!garde.par[f.code]) garde.par[f.code] = f; });
    }
    return garde;
  }
  function catalogue() { return lireCatalogue().liste.slice(); }
  function fonction(code) { return lireCatalogue().par[code] || null; }

  /** Réglage lu et validé : { etats: { code: { etat, date, auteur, reference, dpoInforme } } }, codes inconnus écartés. */
  function sources(v) { return v && typeof v === 'object' && v.etats && typeof v.etats === 'object' ? v.etats : {}; }
  function lireEtat(src, code) {
    var e = Object.prototype.hasOwnProperty.call(src, code) ? src[code] : null;
    if (!e || !ETATS[e.etat]) return null;
    return { etat: e.etat, date: dateValide(e.date), auteur: texte(e.auteur, 120), reference: texte(e.reference, 300), dpoInforme: dateValide(e.dpoInforme) };
  }
  function normaliser(v) {
    var src = sources(v), etats = {};
    Object.keys(src).forEach(function (code) { var e = fonction(code) ? lireEtat(src, code) : null; if (e) etats[code] = e; });
    return { etats: etats };
  }

  /** État d'une fonction dans l'établissement ; `defaut` : rien n'a encore été enregistré pour elle. */
  function etat(config, code) {
    var f = fonction(code);
    if (!f) return null;
    var e = lireEtat(sources(config && config.validations), code);   // seule cette fonction est lue (0.157.1)
    if (e) return Object.assign({ defaut: false }, e);
    return { etat: f.existante ? 'accord' : 'desactive', date: '', auteur: '', reference: '', dpoInforme: '', defaut: true };
  }
  /** La fonction est-elle activée ? Un code absent du catalogue n'est jamais bloqué. */
  function actif(config, code) { var e = etat(config, code); return !e || e.etat !== 'desactive'; }
  /** Un module est masqué quand une fonction du catalogue qui le désigne est désactivée. */
  function moduleAutorise(id, config) {
    return catalogue().every(function (f) { return !f.modules || f.modules.indexOf(id) < 0 || actif(config, f.code); });
  }
  /** Une donnée ajoutée (définition normalisée de champs.js) est-elle affichée ? */
  function champAutorise(def, config) {
    if (!def) return true;
    return catalogue().every(function (f) {
      if (!f.champs || actif(config, f.code)) return true;
      if (f.champs.indexOf('clinique') >= 0 && def.clinique === true) return false;
      if (f.champs.indexOf('agent') >= 0 && def.entite === 'agent') return false;
      return true;
    });
  }

  /** Fonctions rangées par interlocuteur (une fonction figure chez chacun de ses interlocuteurs), groupes vides écartés. */
  function parInterlocuteur(config) {
    return INTERLOCUTEURS.map(function (i) {
      return { interlocuteur: i, fonctions: catalogue().filter(function (f) { return f.interlocuteurs.indexOf(i.code) >= 0; }).map(function (f) { return { fonction: f, etat: etat(config, f.code) }; }) };
    }).filter(function (g) { return g.fonctions.length; });
  }
  /** Fonctions activées sur accord hiérarchique seulement (rappel au cadre et à la direction). */
  function aRappeler(config) {
    return catalogue().filter(function (f) { return etat(config, f.code).etat === 'accord'; });
  }
  /** Le rappel est-il montré à ces rôles ? Jamais aux autres agents. */
  function voitRappel(roles) { return (roles || []).some(function (r) { return ROLES_RAPPEL.indexOf(r) >= 0; }); }

  /**
   * Nouvel état d'une fonction ; renvoie la nouvelle valeur du réglage `validations` (la saisie CONFIG est faite par
   * l'appelant). `saisie` : { etat, date, auteur, reference, dpoInforme }. Contrôles : date et auteur de l'accord ou
   * de l'avis ; pour une donnée clinique ou du personnel activée sur accord hiérarchique, date à laquelle le délégué
   * à la protection des données a été informé.
   */
  function changer(config, code, saisie) {
    var f = fonction(code);
    if (!f) throw new Error('Fonction inconnue : ' + code + '.');
    var s = saisie || {}, e = { etat: s.etat, date: dateValide(s.date), auteur: texte(s.auteur, 120), reference: texte(s.reference, 300), dpoInforme: dateValide(s.dpoInforme) };
    if (!ETATS[e.etat]) throw new Error('Choisissez un état.');
    if (e.etat !== 'desactive') {
      if (!e.date) throw new Error(e.etat === 'avis' ? 'Indiquez la date de l’avis.' : 'Indiquez la date de l’accord hiérarchique.');
      if (!e.auteur) throw new Error(e.etat === 'avis' ? 'Indiquez qui a rendu l’avis.' : 'Indiquez qui a donné l’accord.');
    }
    if (e.etat === 'accord' && (f.categorie === 'clinique' || f.categorie === 'personnel') && !e.dpoInforme)
      throw new Error('Pendant le pilote, une fonction portant sur des ' + (f.categorie === 'clinique' ? 'données cliniques' : 'données du personnel') + ' n’est activée sur accord hiérarchique qu’après avoir informé le délégué à la protection des données : indiquez la date de cette information.');
    if (e.etat !== 'accord') e.dpoInforme = e.etat === 'avis' ? e.dpoInforme : '';
    var v = normaliser(config && config.validations);
    v.etats[code] = e;
    return v;
  }

  /** Résumé lisible du réglage (journal). */
  function resume(v) {
    var n = normaliser(v), codes = Object.keys(n.etats);
    if (!codes.length) return 'états par défaut';
    return codes.map(function (c) { var e = n.etats[c]; return fonction(c).libelle + ' : ' + ETATS[e.etat].toLowerCase() + (e.date ? ' (' + e.date + (e.auteur ? ', ' + e.auteur : '') + ')' : ''); }).join(' ; ');
  }

  return {
    INTERLOCUTEURS: INTERLOCUTEURS, CATALOGUE: CATALOGUE, catalogue: catalogue, ETATS: ETATS, ROLES_RAPPEL: ROLES_RAPPEL,
    interlocuteur: interlocuteur, fonction: fonction, normaliser: normaliser, etat: etat, actif: actif,
    moduleAutorise: moduleAutorise, champAutorise: champAutorise, parInterlocuteur: parInterlocuteur,
    aRappeler: aRappeler, voitRappel: voitRappel, changer: changer, resume: resume
  };
});
