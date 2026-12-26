// SPDX-License-Identifier: EUPL-1.2
/*
 * Chargement en deux temps (0.117.0, lot B de l'ouverture plus rapide, demande du porteur du 15 décembre 2026).
 * La page ne charge d'abord que le nécessaire pour afficher l'écran d'accueil ou de connexion (socle, logique des
 * modules, ui.js et les écrans d'avant la connexion). Les écrans des modules et le jeu de démonstration (`SUITE`,
 * environ la moitié du code) sont chargés juste après, pendant que l'agent tape son mot de passe ; la connexion et
 * l'initialisation d'un dossier attendent leur fin (`SIC.chargement.pret()`).
 * Les fichiers gardent l'ordre de la liste (exécution dans l'ordre, comme des balises de la page) ; ils viennent du
 * même dossier que la page, contrôlés par la politique de sécurité (script-src 'self') et par les empreintes de
 * l'application. Un nouvel écran de module s'ajoute à cette liste, et non plus à index.html.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  var SUITE = [
    'ui-champs',
    'ui-validations',
    'ui-cadres-isoles',
    'catalogue',
    'ui-modules-installes',
    'ui-usage',
    'ui-classement',
    'ui-messageries',
    'ui-intervenants',
    'ui-sorties',
    'ui-isocont',
    'ui-patients',
    'ui-liste-patients',
    'ui-chambres', 'ui-mouvements', 'ui-mesures-patient',
    'import-patients',
    'ui-import-patients',
    'ui-agenda',
    'ui-agenda-taches',
    'ui-agenda-admin',
    'ui-vehicules',
    'ui-travaux',
    'ui-retours',
    'ui-controles',
    'ui-audits',
    'ui-formalites',
    'ui-acces-clinique',
    'ui-consultations', 'ui-connexions',
    'ui-identite',
    'ui-conservation',
    'ui-formations',
    'ui-heures',
    'ui-clinique',
    'ui-prescriptions', 'ui-pancarte', 'ui-plan-soins', 'ui-impression-soins', 'ui-secours', 'ui-postes', 'ui-restauration', 'ui-gardien', 'ui-sauvegarde-dpi', 'ui-comptes-provisoires', 'ui-transmissions-ciblees', 'ui-observations', 'ui-social', 'ui-recueil', 'ui-recueil-actes', 'ui-recueil-venues', 'ui-legaux', 'ui-legaux-document', 'ui-legaux-reglages',
    'ui-listes-soins',
    'ui-conges',
    'ui-messagerie',
    'ui-salles',
    'ui-infos',
    'ui-mes-taches',
    'ui-mes-rdv',
    'ui-synchro-caldav',
    'ui-equipe',
    'ui-entretiens',
    'ui-delegations',
    'ui-roles-services',
    'ui-aujourdhui',
    'ui-groupes-barre',
    'ui-parametres',
    'ui-groupes',
    'ui-tableur',
    'ui-documents',
    'dates-texte',
    'ui-liens',
    'ui-medecins',
    'ui-suivi',
    'ui-psychologues',
    'ui-vue',
    'ui-transmissions',
    'ui-decompte',
    'ui-stats',
    'ui-registre-cada',
    'ui-alertes',
    'ui-cas',
    'ui-parcours',
    'ui-qualite',
    'ui-methode',
    'ui-accueil-admin',
    'pilote', 'ui-pilote', 'essais', 'ui-essais', 'ui-apropos', 'ui-nouveautes',
    'ui-import',
    'ui-comptes',
    'ui-roles',
    'ui-listes',
    'ui-pdf-etab',
    'ui-graphiques',
    'ui-reglages',
    'outils-robocopy'
  ].map(function (n) { return 'js/' + n + '.js'; });
  // Jeu de démonstration (0.127.0, ménage interne, point 5 du porteur) : chargé seulement quand il sert (création d'une
  // démonstration, premier passage en mode formation), et plus à chaque ouverture (175 Ko)
  // 0.128.0 : un fichier par module (demo-<module>.js), même liste que `SIC.demo.FICHIERS` (demo.js)
  var A_LA_DEMANDE = ['demo', 'demo-isocont', 'demo-agenda', 'demo-travaux', 'demo-vehicules', 'demo-suivi', 'demo-salles', 'demo-infos', 'demo-equipe',
    'demo-messagerie', 'demo-controles', 'demo-audits', 'demo-conges', 'demo-clinique', 'demo-prescriptions', 'demo-secours', 'demo-transmissions', 'demo-observations', 'demo-social', 'demo-recueil', 'demo-legaux', 'demo-documents'].map(function (n) { return 'js/' + n + '.js'; });
  var promesseDemo = null;
  var promesse = null, etat = { debut: null, fin: null, fichiers: SUITE.length, erreur: null };
  function horloge() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }
  function charger(src) {
    return new Promise(function (ok, ko) {
      var s = root.document.createElement('script');
      s.async = false;   // exécution dans l'ordre de la liste
      s.onload = function () { ok(); };
      s.onerror = function () { ko(new Error('Fichier de l’outil introuvable ou illisible : ' + src + '. Rechargez la page ; si le problème persiste, faites vérifier l’installation de Tessera par le service informatique.')); };
      s.src = SIC.confiance.script(src);
      root.document.body.appendChild(s);
    });
  }
  SIC.chargement = {
    SUITE: SUITE,
    A_LA_DEMANDE: A_LA_DEMANDE,
    /** Charge le jeu de démonstration (une seule fois), après le reste de l'outil ; rend la promesse de sa fin. */
    demo: function () {
      if (!promesseDemo) promesseDemo = SIC.chargement.pret().then(function () { return Promise.all(A_LA_DEMANDE.map(charger)); })
        .catch(function (e) { promesseDemo = null; throw e; });
      return promesseDemo;
    },
    /** Lance le chargement de la suite (une seule fois) ; rend la promesse de sa fin. */
    lancer: function () {
      if (!promesse) {
        etat.debut = horloge();
        promesse = Promise.all(SUITE.map(charger)).then(function () { etat.fin = horloge(); }, function (e) { etat.erreur = e.message; throw e; });
      }
      return promesse;
    },
    /** Attend que tout l'outil soit chargé (connexion, initialisation d'un dossier). */
    pret: function () { return SIC.chargement.lancer(); },
    /** Mesures pour le chronomètre : { debut, fin, fichiers, erreur } (instants en ms depuis l'ouverture de l'onglet). */
    etat: function () { return etat; }
  };
})(typeof self !== 'undefined' ? self : this);
