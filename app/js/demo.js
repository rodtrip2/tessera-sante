// SPDX-License-Identifier: EUPL-1.2
/*
 * Données fictives de démonstration. Aucun nom réel : patients, soignants et
 * psychiatres sont inventés et marqués comme tels.
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  var H = 3600 * 1000, J = 24 * H;

  /**
   * Saisies fictives, relatives à l'instant présent.
   * options.config : paramétrage réel à reprendre (jeu de formation) ; sinon, paramétrage de démonstration.
   */
  SIC.donneesFictives = function (options) {
    options = options || {};
    var reel = options.config || null;
    var now = Date.now();
    var arrondi = function (ms) { return Math.round(ms / (15 * 60000)) * 15 * 60000; };
    var t = function (h) { return arrondi(now + h * H); };
    var jourIso = function (j) { var d = new Date(now + j * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    var seq = 0;
    var file = [];
    function ajouter(at, type, data, by) { file.push({ at: at, type: type, data: data, n: seq++, by: by }); }

    var cfg = function (cle, valeur) { ajouter(t(-24 * 300), 'CONFIG', { cle: cle, valeur: valeur }); };
    var U1 = 'U1', U2 = 'U2', CSI1 = 'CSI 1', CSI2 = 'CSI 2', CSIA = 'CSI A';
    var periodes = [['M', 7], ['AM', 14], ['N', 21]];
    if (reel) {
      // Jeu de formation : mêmes services, CSI et postes que les données réelles, contenu fictif.
      ['mouvements', 'services', 'libelleJuge', 'modulesServices', 'fichePatient', 'importPatients', 'patientsListe', 'patientsChamps', 'champsAjoutes', 'reglagesDonnees', 'capacites', 'vuesEnsemble', 'psychologues', 'largeursColonnes', 'vehicules', 'vehiculesInformation', 'travaux', 'messagerie', 'salles', 'infos', 'poles', 'chambres', 'delegations', 'charteIntervenants', 'groupes', 'medecins', 'suiviMedical', 'agenda', 'lieuxCSI', 'periodes', 'periodesService', 'modesHospitalisation', 'parametres', 'delaiModeHospiHeures', 'decompte', 'inactiviteMinutes', 'pauses', 'imagesDecompte', 'colonnesPatients', 'casParticuliers', 'qualite', 'statsMethode', 'informateursTiers', 'lieuIsolement', 'organisationJLD', 'verificationVersion', 'listes', 'vigilance', 'affichage', 'roles', 'surveillance', 'exports', 'validations', 'pilote', 'etiquettesCommunes', 'barreModules', 'groupesBarre', 'prescriptions', 'planSoins', 'pancarte', 'secours', 'transmissions', 'observations', 'social', 'legaux', 'recueil', 'aujourdhui', 'boitesMail', 'comptesPoles', 'controles', 'audits', 'formalites', 'formations', 'heures', 'rolesServices', 'accesClinique', 'consultations', 'connexions', 'identitePatients', 'conservation', 'modulesEtablissement', 'permissionsModules'].forEach(function (k) {
        if (reel[k] !== undefined) cfg(k, reel[k]);
      });
      // Alertes : seules les mesures saisies pendant la formation les déclenchent.
      if (reel.alertes !== undefined) cfg('alertes', reel.alertes.map(function (r) { return Object.assign({}, r, { depuis: r.active ? now : 0 }); }));
      cfg('etablissement', ((reel.etablissement || '') + ' — FORMATION').replace(/^ — /, ''));
      var svs = (reel.services || []).map(function (x) { return x.code; });
      if (!svs.length) { svs = ['U1']; cfg('services', [{ code: 'U1', libelle: 'Unité 1 (fictive)' }]); }
      U1 = svs[0]; U2 = svs[1] || svs[0];
      var l1 = ((reel.lieuxCSI || {})[U1] || []), l2 = ((reel.lieuxCSI || {})[U2] || []);
      CSI1 = l1[0] || 'CSI 1'; CSI2 = l1[1] || l1[0] || 'CSI 2'; CSIA = l2[0] || 'CSI A';
      var lieux = JSON.parse(JSON.stringify(reel.lieuxCSI || {}));
      [[U1, CSI1], [U1, CSI2], [U2, CSIA]].forEach(function (x) { lieux[x[0]] = lieux[x[0]] || []; if (lieux[x[0]].indexOf(x[1]) < 0) lieux[x[0]].push(x[1]); });
      cfg('lieuxCSI', lieux);
      periodes = SIC.model.periodesDe(reel, U1).map(function (p) { return [p.code, +p.debut.split(':')[0]]; });
    } else {
      cfg('services', [{ code: 'U1', libelle: 'Unité 1 (fictive)' }, { code: 'U2', libelle: 'Unité 2 (fictive)' }]);
      cfg('etablissement', 'Établissement fictif de démonstration');
      cfg('poles', [{ code: 'PSM', libelle: 'Pôle santé mentale (fictif)', services: ['U1', 'U2'] }]);   // 0.27.2
      cfg('gardien', { actif: true, frequences: { locale: 30, secours: 15, integrite: 60 }, secours: { chemin: '\\\\serveur-b\\secours\\Tessera', seuil: 20 }, echanges: { relais: '\\\\poste-infirmier\\relais-tessera', navette: true, delai: 2, frequence: 2, cles: ['A1B2C3D4'] }, usb: { delai: 72, frequence: 240, chiffree: false, cles: ['0A0A0A0A', '0B0B0B0B'] }, usbDepose: true, dpi: { frequence: 60, garde: 7, delai: 36, sources: [{ poste: 'POSTE-IDE-1', service: 'U1', dossier: 'C:\\SauvegardeDPI (fictif)' }] }, enregistreLe: new Date().toISOString() });   // chemin fictif
      cfg('copieLocale', { 'demo-copie-2': { nom: 'Bureau infirmier (fictif)', services: ['U1'], jours: 7, personnel: true } });
      cfg('modulesServices', { controles: { tous: false, services: ['U1'] }, audits: { tous: false, services: ['U1', 'U2'] } });   // modules Contrôles et Audits (désactivés par défaut) activés pour la démonstration
      // Chambres et lits (0.29.0) : Unité 1 (chambres doubles et simples, deux CSI, pièces dont un espace d'apaisement
      // utilisé par les patients), Unité 2 (chambres simples, une CSI) ; plan du service en grille
      var ch = function (nom, lits, x, y, w) { return { id: 'c' + nom, nom: nom, type: 'chambre', lits: lits, x: x, y: y, w: w || 1, h: 1 }; };
      cfg('chambres', {
        U1: { colonnes: 8, pieces: [ch('8', ['P', 'F'], 0, 0), ch('10', ['P', 'F'], 1, 0), ch('12', ['P', 'F'], 2, 0), ch('14', [], 3, 0), ch('16', [], 4, 0), ch('18', ['P', 'F'], 5, 0),
          { id: 'csi1', nom: 'CSI 1', type: 'csi', x: 6, y: 0 }, { id: 'csi2', nom: 'CSI 2', type: 'csi', x: 7, y: 0 },
          { id: 'poste', nom: 'Poste de soins', type: 'piece', nature: 'poste', x: 0, y: 2, w: 2 }, { id: 'apais', nom: 'Espace d’apaisement', type: 'piece', nature: 'apaisement', usage: true, x: 2, y: 2, w: 2 },
          { id: 'bur', nom: 'Bureau médical', type: 'piece', nature: 'bureau', x: 4, y: 2 }, { id: 'sam', nom: 'Salle à manger', type: 'piece', nature: 'repas', usage: true, x: 5, y: 2, w: 3 }] },
        U2: { colonnes: 6, pieces: [ch('A1', [], 0, 0), ch('A3', [], 1, 0), ch('A5', [], 2, 0), ch('A7', [], 3, 0), { id: 'csia', nom: 'CSI A', type: 'csi', x: 5, y: 0 },
          { id: 'off', nom: 'Office', type: 'piece', nature: 'office', x: 0, y: 2, w: 2 }] }
      });
      cfg('lieuxCSI', { U1: ['CSI 1', 'CSI 2'], U2: ['CSI A'] });
      // Accès particuliers (0.31.0) : prêts de droits (en cours, reçu par l'agent connecté ; à venir, donné par lui ; terminé
      // pendant son absence) et charte de confidentialité des intervenants extérieurs (fictifs)
      var idMoi = options.moi && options.moi.id, jD = function (n) { return SIC.model.dateLocaleISO(Date.now() + n * 864e5); };
      if (idMoi) cfg('delegations', { prets: [
        { id: 'pr-demo1', de: 'demo-d', a: idMoi, debut: jD(-2), fin: jD(5), roles: ['IDE'], services: ['U1'], motif: 'Congés annuels (fictif)', par: 'demo-d', le: new Date(Date.now() - 3 * 864e5).toISOString() },
        { id: 'pr-demo2', de: idMoi, a: 'demo-a', debut: jD(20), fin: jD(34), roles: ['CADRE'], services: ['U1'], motif: 'Formation (fictif)', par: idMoi, le: new Date(Date.now() - 864e5).toISOString() },
        { id: 'pr-demo3', de: idMoi, a: 'demo-c', debut: jD(-9), fin: jD(-2), roles: ['CADRE'], services: ['U2'], motif: 'Congés (fictif)', par: idMoi, le: new Date(Date.now() - 12 * 864e5).toISOString() }] });
      cfg('charteIntervenants', { version: 1, texte: 'Charte de confidentialité (fictive, à rédiger par l’établissement)\n\n1. Je respecte le secret professionnel et la vie privée des patients rencontrés.\n2. Je ne communique à personne les informations vues dans Tessera Santé.\n3. Je ne prends ni photo ni note nominative.\n4. Mon compte est personnel : je ne le prête pas et je verrouille l’écran en partant.' });
      // Agenda : audiences JLD et activités thérapeutiques en transparence tant qu'aucun patient n'y est prévu
      // Fiche patient : données complémentaires (sorties libres saisies aussi par les AS dans l'Unité 1 ; éducateur référent
      // visible des IDE et cadres ; repas favori en liste de choix ; une donnée masquée)
      cfg('patientsChamps', [
        { id: 'sorties-libres', libelle: 'Sorties libres', type: 'ouiNon', services: ['U1'], saisie: ['IDE', 'AS', 'CADRE'], lecture: [] },
        { id: 'educateur', libelle: 'Éducateur référent', type: 'professionnel', services: [], saisie: [], lecture: ['IDE', 'CADRE', 'SECRETAIRE'] },
        { id: 'repas', libelle: 'Repas favori', type: 'liste', choix: ['Pâtes', 'Couscous', 'Poisson', 'Végétarien'], services: [], saisie: ['IDE', 'AS', 'CADRE'], lecture: [] },
        { id: 'activite-preferee', libelle: 'Activité préférée', type: 'texte', services: [], saisie: [], lecture: [], actif: false }]);
      // Données ajoutées communes (0.18.0) : reprise des données complémentaires ci-dessus, puis téléphone d'un proche
      // (information concernant un tiers), activités en choix multiple, démarches en notes, check-list d'entrée (modèle et
      // éléments libres), sortie envisagée en période ; pour les médecins, téléphone professionnel (Suivi médical) ;
      // une donnée sous clé propre (vigilance organisationnelle, IDE et cadres) ; fictives
      cfg('champsAjoutes', [
        { id: 'sorties-libres', libelle: 'Sorties libres', type: 'ouiNon', entite: 'patient', module: 'patients', services: ['U1'], saisie: ['IDE', 'AS', 'CADRE'], lecture: [] },
        { id: 'educateur', libelle: 'Éducateur référent', type: 'professionnel', entite: 'patient', module: 'patients', services: [], saisie: [], lecture: ['IDE', 'CADRE', 'SECRETAIRE'] },
        { id: 'repas', libelle: 'Repas favori', type: 'liste', choix: ['Pâtes', 'Couscous', 'Poisson', 'Végétarien'], entite: 'patient', module: 'patients', services: [], saisie: ['IDE', 'AS', 'CADRE'], lecture: [] },
        { id: 'activite-preferee', libelle: 'Activité préférée', type: 'texte', entite: 'patient', module: 'patients', services: [], saisie: [], lecture: [], actif: false },
        { id: 'tel-proche', libelle: 'Téléphone de la personne à prévenir', type: 'telephone', entite: 'patient', module: 'patients', services: [], saisie: ['IDE', 'CADRE', 'SECRETAIRE'], lecture: ['IDE', 'CADRE', 'SECRETAIRE'], tiers: true },
        { id: 'activites', libelle: 'Activités thérapeutiques', type: 'choixMultiple', choix: ['Piscine', 'Jardin', 'Musique', 'Cuisine', 'Sport adapté'], entite: 'patient', module: 'patients', services: [], saisie: ['IDE', 'AS', 'CADRE'], lecture: [] },
        // Consignes du tableau de transmissions (0.30.0) : choix réglés par le cadre, précisions en texte libre (fictifs)
        { id: 'consignes', libelle: 'Consignes', type: 'choixMultiple', choix: ['Repas en chambre', 'Temps en chambre de 17 h à 18 h', 'Sorties accompagnées', 'Visites en salle des familles', 'Téléphone à la demande'], entite: 'patient', module: 'patients', services: [], saisie: ['IDE', 'CADRE'], lecture: [] },
        { id: 'consignes-precisions', libelle: 'Précisions sur les consignes', type: 'texte', entite: 'patient', module: 'patients', services: [], saisie: ['IDE', 'CADRE'], lecture: [] },
        { id: 'demarches', libelle: 'Démarches et rendez-vous', type: 'notes', entite: 'patient', module: 'patients', services: [], saisie: ['IDE', 'AS', 'CADRE', 'SECRETAIRE'], lecture: [], tri: 'desc' },
        { id: 'accueil', libelle: 'Check-list d’entrée', type: 'checklist', entite: 'patient', module: 'patients', services: ['U1'], saisie: ['IDE', 'AS', 'CADRE'], lecture: [], libre: true, par: { role: 'CADRE', services: ['U1'] },
          modele: [{ id: 'inventaire', libelle: 'Inventaire des effets personnels' }, { id: 'livret', libelle: 'Livret d’accueil remis' }, { id: 'droits', libelle: 'Information sur les droits' }, { id: 'personne-confiance', libelle: 'Personne de confiance recueillie' }] },
        { id: 'projet-sortie', libelle: 'Projet de sortie', type: 'texte', entite: 'patient', module: 'suivi', services: [], saisie: ['IDE', 'CADRE'], lecture: [] },
        { id: 'vigilance-orga', libelle: 'Vigilance organisationnelle', type: 'notes', entite: 'patient', module: 'patients', protection: 'cle', services: [], saisie: ['IDE', 'CADRE'], lecture: ['IDE', 'CADRE'] },
        // Réservée au pôle du patient (0.32.0) : informations très sensibles, une clé par pôle (fictive)
        { id: 'info-sensible', libelle: 'Information très sensible (pôle)', type: 'notes', entite: 'patient', module: 'patients', perimetre: 'pole', services: [], saisie: ['IDE', 'CADRE'], lecture: ['IDE', 'CADRE'] },
        { id: 'jours-avant-sortie', libelle: 'Jours avant la sortie', type: 'formule', formule: 'SIERREUR(-JOURS([Sortie prévisionnelle]); "")', entite: 'patient', module: 'patients', services: ['U1'], saisie: [], lecture: [], par: { role: 'CADRE', services: ['U1'] } },
        // Données des agents (0.20.0) : données du personnel, clé propre, cadre seul par défaut (fictives)
        { id: 'afgsu', libelle: 'Formation aux gestes d’urgence (AFGSU) valable jusqu’au', type: 'date', entite: 'agent', services: [], saisie: ['CADRE'], lecture: ['CADRE'], soi: 'lecture' },
        // Ouverte à l'agent lui-même en écriture (0.28.0) : il la tient dans « Ma fiche »
        { id: 'tenue', libelle: 'Taille de tenue', type: 'liste', choix: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], entite: 'agent', services: [], saisie: ['CADRE'], lecture: ['CADRE'], soi: 'ecriture' },
        { id: 'habilitations', libelle: 'Habilitations', type: 'choixMultiple', choix: ['Conduite d’un véhicule', 'Accompagnement des sorties', 'Référent hygiène', 'Tuteur de stage'], entite: 'agent', services: [], saisie: ['CADRE'], lecture: ['CADRE'] },
        { id: 'tel-pro', libelle: 'Téléphone professionnel', type: 'telephone', entite: 'medecin', module: 'suivi', services: [], saisie: ['CADRE', 'SECRETAIRE'], lecture: [] },
        { id: 'jours-presence', libelle: 'Jours de présence habituels', type: 'choixMultiple', choix: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'], entite: 'medecin', module: 'suivi', services: [], saisie: ['CADRE', 'SECRETAIRE'], lecture: [] }]);
      // Réglages des données (0.18.0) : une couleur par psychiatre de 1re ligne, sortie prévisionnelle proche, check-list
      // d'entrée selon l'avancement, délai de la donnée « Projet de sortie » ; l'Unité 2 a ses propres couleurs (fictifs)
      cfg('reglagesDonnees', {
        'patients.medecin1': { '*': { regles: [
          { si: { op: 'egal', valeur: 'm-arnaud' }, couleur: 'bleu', rendu: 'pastille', libelle: 'Dr Arnaud (fictif)' },
          { si: { op: 'egal', valeur: 'm-benoit' }, couleur: 'violet', rendu: 'pastille', libelle: 'Dr Benoît (fictif)' },
          { si: { op: 'egal', valeur: 'm-chen' }, couleur: 'turquoise', rendu: 'pastille', libelle: 'Dr Chen (fictif)' },
          { si: { op: 'vide' }, couleur: 'rouge', rendu: 'fond', libelle: 'Sans médecin de 1re ligne' }] },
          U2: { regles: [{ si: { op: 'egal', valeur: 'm-diallo' }, couleur: 'brun', rendu: 'pastille', libelle: 'Dr Diallo (fictif)' }, { si: { op: 'vide' }, couleur: 'rouge', rendu: 'fond', libelle: 'Sans médecin de 1re ligne' }] } },
        'patients.sortiePrevue': { '*': { regles: [{ si: { op: 'depuisPlusDe', n: 0 }, couleur: 'rouge', rendu: 'fond', libelle: 'Date de sortie passée' }, { si: { op: 'egal', valeur: 'actee' }, couleur: 'vert', rendu: 'fond', libelle: 'Sortie actée (date arrêtée avec le patient)' }, { si: { op: 'egal', valeur: 'envisagee' }, couleur: 'jaune', rendu: 'fond', libelle: 'Sortie envisagée (à confirmer)' }] } },
        'c:accueil': { '*': { regles: [{ si: { op: 'complete' }, couleur: 'vert', rendu: 'fond', libelle: 'Check-list complète' }, { si: { op: 'avancementMoins', n: 50 }, couleur: 'orange', rendu: 'fond', libelle: 'Moins de la moitié faite' }] } },
        'c:afgsu': { '*': { regles: [{ si: { op: 'depuisPlusDe', n: 0 }, couleur: 'rouge', rendu: 'fond', libelle: 'Formation à renouveler' }, { si: { op: 'dansMoinsDe', n: 60 }, couleur: 'orange', rendu: 'fond', libelle: 'À renouveler dans les 2 mois' }] } },
        'c:demarches': { '*': { regles: [{ si: { op: 'importance', valeur: 'urgent' }, couleur: 'rouge', rendu: 'texte', libelle: 'Note urgente' }, { si: { op: 'importance', valeur: 'important' }, couleur: 'orange', rendu: 'texte', libelle: 'Note importante' }] } }
      });
      // Capacité d'accueil (0.18.2, fictive) : deux lits fermés pour travaux dans l'Unité 1, un lit réservé dans l'Unité 2
      var jC = function (n) { return SIC.model.dateLocaleISO(now + n * J); };
      cfg('capacites', { services: {
        U1: { lits: 8, chambresSeules: 4, chambresDoubles: 2, fermetures: [{ id: 'f1', debut: jC(-3), fin: jC(10), lits: 2, motif: 'Travaux de peinture (fictif)' }], reserves: [] },
        U2: { lits: 6, chambresSeules: 6, chambresDoubles: 0, fermetures: [], reserves: [{ id: 'r1', debut: jC(-2), fin: jC(5), lits: 1, motif: 'Permission longue (fictif)' }] } } });
      // Vue d'ensemble (0.19, fictive) : vue médicale de l'établissement, feuille du staff de l'Unité 1 (groupes : entrés depuis
      // dix jours, entrés depuis une date et une heure, présents depuis plus de 30 jours ; notes, check-list, calcul),
      // médecins (téléphone et jours de présence ajoutés), équipe ; une colonne réservée aux IDE et cadres
      cfg('vuesEnsemble', { vues: [
        { id: 'medicale', nom: 'Vue médicale', lignes: 'patients', services: [], roles: [], perimetre: 'hospitalises', tri: { colonne: 'chambre', sens: 1 },
          colonnes: [{ code: 'patient' }, { code: 'chambre' }, { code: 'entree' }, { code: 'mode' }, { code: 'medecin1', affichage: 'initiales' }, { code: 'psychologue' }, { code: 'suiviAS' }, { code: 'dernierEntretien' }, { code: 'contrat' }, { code: 'sortiePrevue' }],
          groupes: [], synthese: ['effectif', 'places', 'sorties'] },
        { id: 'staff-u1', nom: 'Staff Unité 1', lignes: 'patients', services: ['U1'], roles: [], perimetre: 'hospitalises', tri: { colonne: 'entree', sens: -1 }, par: { role: 'CADRE', services: ['U1'] },
          colonnes: [{ code: 'patient' }, { code: 'chambre' }, { code: 'jours' }, { code: 'mode' }, { code: 'medecin1' }, { code: 'referents' }, { code: 'c:demarches' }, { code: 'c:accueil' }, { code: 'c:jours-avant-sortie' }, { code: 'sortiePrevue' },
            { code: 'c:activites', roles: ['IDE', 'CADRE'], regles: [{ si: { op: 'vide' }, couleur: 'gris', rendu: 'fond', libelle: 'Aucune activité' }] }],
          groupes: [{ id: 'entrants', titre: 'Entrés depuis le ' + jC(-9).split('-').reverse().join('/') + ' 14 h', combinaison: 'toutes', conditions: [{ colonne: 'entree', op: 'apresLe', valeur: jC(-9) + 'T14:00' }] },
            { id: 'tres-longs', titre: 'Présents depuis plus de 90 jours', combinaison: 'toutes', conditions: [{ colonne: 'entree', op: 'depuisPlusDe', n: 90 }] },
            { id: 'longs', titre: 'Présents depuis plus de 30 jours', combinaison: 'toutes', conditions: [{ colonne: 'entree', op: 'depuisPlusDe', n: 30 }] }],
          autres: { titre: 'Autres patients' }, synthese: ['effectif', 'places', 'sorties', 'parMode', 'parMedecin', 'ageMoyen'], instantane: { roles: ['CADRE'] } },
        // Tableau de transmissions de l'Unité 1 (0.30.0) : modèle du cadre, plusieurs données par case, consignes, événements, notes
        { id: 'transmissions-u1', nom: 'Transmissions Unité 1', type: 'transmissions', lignes: 'patients', services: ['U1'], roles: [], perimetre: 'hospitalises', tri: { colonne: 'chambre', sens: 1 }, par: { role: 'CADRE', services: ['U1'] },
          transmissions: (SIC.transmissions || (typeof require === 'function' ? require('./transmissions.js') : null)).modele({ consignes: ['c:sorties-libres', 'c:consignes', 'c:consignes-precisions'] }), groupes: [], synthese: [] },
        { id: 'medecins', nom: 'Médecins', lignes: 'medecins', services: [], roles: [], colonnes: [{ code: 'nom' }, { code: 'initiales' }, { code: 'fonction' }, { code: 'statut' }, { code: 'presence' }, { code: 'salle' }, { code: 'c:tel-pro' }, { code: 'c:jours-presence' }, { code: 'patients1' }, { code: 'patients2' }, { code: 'retards' }], groupes: [], synthese: [] },
        { id: 'equipe', nom: 'Équipe', lignes: 'agents', services: [], roles: ['CADRE'], colonnes: [{ code: 'nom' }, { code: 'roles' }, { code: 'groupes' }, { code: 'referent' }, { code: 'absence' }, { code: 'taches' }, { code: 'c:afgsu' }, { code: 'c:habilitations' }], groupes: [], synthese: [] }] });
      // Véhicules : deux données ajoutées par l'administrateur (fictives)
      cfg('vehicules', { champs: [{ id: 'carte-carburant', libelle: 'Carte carburant à bord', type: 'ouiNon' }, { id: 'revision', libelle: 'Prochaine révision', type: 'date' },
        { id: 'equipement', libelle: 'Équipement', type: 'liste', choix: ['Rampe d’accès', 'Siège enfant', 'Galerie de toit'] }] });
      // Groupes d'agents (équipes de jour et de nuit de l'Unité 1, groupe de travail commun aux deux unités ; fictifs)
      var moiG = options.moi && options.moi.id ? [{ id: options.moi.id, nom: options.moi.nom || '' }] : [];
      cfg('groupes', [
        { code: 'equipe-jour-u1', libelle: 'Équipe de jour', services: ['U1'], membres: [{ id: 'demo-a', nom: 'Agent A (fictif)' }, { id: 'demo-c', nom: 'Agent C (fictif)' }].concat(moiG) },
        { code: 'equipe-nuit-u1', libelle: 'Équipe de nuit', services: ['U1'], membres: [{ id: 'demo-b', nom: 'Agent B (fictif)' }, { id: 'demo-d', nom: 'Agent D (fictif)' }] },
        { code: 'groupe-qualite', libelle: 'Groupe de travail qualité', services: ['U1', 'U2'], membres: [{ id: 'demo-b', nom: 'Agent B (fictif)' }].concat(moiG) }]);
      // Information des pré-réservations remplacées : l'Unité 2 informe le cadre et le groupe qualité (sans la secrétaire)
      // Demandes de travaux (0.22.0) : numéro des services techniques ; case « chambre indisponible » proposée en Unité 1
      cfg('travaux', { '*': { telephone: '5555 (fictif)' }, U1: { chambreIndisponible: true, salleIndisponible: true } });
      cfg('vehiculesInformation', { U2: { roles: ['CADRE'], groupes: ['groupe-qualite'], agents: [] } });
      cfg('boitesMail', { '*': [{ libelle: 'Services techniques (fictif)', adresse: 'services.techniques@hopital-fictif.example', roles: [], webmail: 'https://webmail.hopital-fictif.example' }],
        U1: [{ libelle: 'Paramédicaux Unité 1 (fictif)', adresse: 'paramedicaux.u1@hopital-fictif.example', roles: ['IDE', 'AS'], webmail: 'https://webmail.hopital-fictif.example' },
          { libelle: 'Secrétariat Unité 1 (fictif)', adresse: 'secretariat.u1@hopital-fictif.example', roles: ['SECRETAIRE'], webmail: 'https://webmail.hopital-fictif.example' },
          { libelle: 'Cadre de santé Unité 1 (fictif)', adresse: 'cadre.u1@hopital-fictif.example', roles: ['CADRE'], webmail: 'https://webmail.hopital-fictif.example' }] });
      cfg('barreModules', { active: true, defauts: { IDE: ['aujourdhui', 'patients', 'agenda', 'isocont', 'messagerie'], AS: ['aujourdhui', 'patients', 'agenda', 'isocont', 'messagerie'], SECRETAIRE: ['aujourdhui', 'agenda', 'suivi', 'messagerie'] } });
      // Barre par groupes (0.130.0) : activée ; l'Unité 2 met l'équipe avant l'unité et range aussi les salles avec l'agenda
      cfg('groupesBarre', { active: true, dispositions: { U2: { ordre: ['agenda', 'equipe', 'unite'], masques: [], modules: { salles: ['logistique', 'agenda'] } } } });
      // Disposition de « Aujourd'hui » (0.126.0) : l'Unité 2 met « Ce qui vous attend » en tête ; chaque agent peut la changer pour lui
      cfg('aujourdhui', { U2: { ordre: ['attente', 'agenda', 'taches'], masques: [] } });
      cfg('etiquettesCommunes', { '*': [{ code: 'qualite', libelle: 'Qualité', couleur: 'vert' }], U1: [{ code: 'pharmacie', libelle: 'Pharmacie', couleur: 'bleu' }] });
      // Validations (13 novembre 2026) : un avis rendu, un accord hiérarchique après information du délégué, une fonction
      // désactivée ; les données du personnel restent à l'état par défaut (fonction existante, rappel au cadre et à la direction)
      // « Prêt pour le pilote » (0.157.0) : un accord, un avis et un point sans objet notés, le reste à faire
      cfg('pilote', { points: { soins: { etat: 'fait', date: jourIso(-30), note: 'Accord écrit (fictif)', nom: 'Administrateur (fictif)' }, dpo: { etat: 'fait', date: jourIso(-20), note: 'Registre des traitements n° 12 (fictif)', nom: 'Administrateur (fictif)' }, contact: { etat: 'sansobjet', date: jourIso(-5), note: 'Déjà affiché dans le service (fictif)', nom: 'Administrateur (fictif)' } } });
      cfg('validations', { etats: {
        vehicules: { etat: 'avis', date: jourIso(-20), auteur: 'Délégué à la protection des données (fictif)', reference: 'Avis écrit, inscription au registre des traitements n° 12 (fictif)' },
        conges: { etat: 'accord', date: jourIso(-10), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote dans l’Unité 1 (fictif)', dpoInforme: jourIso(-12) },
        'donnee-clinique': { etat: 'desactive', date: jourIso(-5), auteur: '', reference: 'En attente de l’analyse d’impact (fictif)' },
        formations: { etat: 'accord', date: jourIso(-3), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote dans l’Unité 1 (fictif)', dpoInforme: jourIso(-4) },
        'documents-fichiers': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote dans l’Unité 1 (fictif)' },
        'synchro-caldav': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Essai avec le serveur de messagerie simulé (fictif)' },
        'copie-cle-usb': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Essai avec deux clés (fictif)' },
        'copie-sauvegarde-dpi': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Essai avec une sauvegarde fictive', dpoInforme: jourIso(-2) },
        entretiens: { etat: 'accord', date: jourIso(-2), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote dans l’Unité 1 (fictif)', dpoInforme: jourIso(-4) },
        'dossier-clinique': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        prescriptions: { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        transmissions: { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        observations: { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        'suivi-social': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        'information-medicale': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord du médecin de l’information médicale (démonstration, fictif)', dpoInforme: jourIso(-2) },
        'documents-legaux': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        'comptes-provisoires': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)' },
        'secours-dpi': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        heures: { etat: 'accord', date: jourIso(-2), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote dans l’Unité 1 (fictif)', dpoInforme: jourIso(-4) },
        'audit-dossier': { etat: 'accord', date: jourIso(-1), auteur: 'Directeur des soins (fictif)', reference: 'Accord pour le pilote (démonstration, fictif)', dpoInforme: jourIso(-2) },
        'mesure-usage': { etat: 'accord', date: jourIso(-7), auteur: 'Cadre supérieur de santé (fictif)', reference: 'Agents informés en réunion d’équipe (fictif)' },
        'historique-connexions': { etat: 'accord', date: jourIso(-6), auteur: 'Directeur des soins (fictif)', reference: 'Agents et représentants du personnel informés (fictif)', dpoInforme: jourIso(-8) },
        'tracabilite-consultations': { etat: 'accord', date: jourIso(-6), auteur: 'Directeur des soins (fictif)', reference: 'Agents et représentants du personnel informés (fictif)', dpoInforme: jourIso(-8) },
        'effacement-donnees': { etat: 'accord', date: jourIso(-2), auteur: 'Directeur des soins (fictif)', reference: 'Durées fixées avec le délégué (démonstration, fictif)' }
      } });
      // Secours du DPI (0.135.0) : prescriptions toujours ouvertes dans la démonstration (par défaut : seulement pendant un incident)
      cfg('secours', { modules: { '*': { prescriptions: 'toujours', transmissions: 'toujours', observations: 'toujours', social: 'toujours' } }, postes: { '*': { actif: true } } });
      // Information médicale (0.160.0) : l'unité 2 n'a pas encore de numéro d'unité médicale
      cfg('recueil', { '*': { finess: '999999999' }, U1: { um: '1001', forme: '01', secteur: '99G01', partiel: true, umPartiel: '1002', formePartiel: '20' }, U2: { ambulatoire: true, umAmbu: '2001', formeAmbu: '31', secteur: '99G01' } });
      // Documents légaux (0.164.0) : un modèle de l'établissement et un destinataire ajouté
      cfg('legaux', { '*': { delegataires: ['M. Bernard, directeur (fictif)', 'Mme Faure, cadre d’astreinte avec délégation (fictif)'], champs: { 'Coordonnées du tribunal': 'sec' }, destinataires: { bureau: { l: 'Bureau des soins sans consentement (fictif)', svc: '', adr: '1 rue de l’Exemple (fictif)', mail: 'bureau@exemple.invalid', moyen: 'Messagerie interne' } } } });
      // Conservation des données (ANS-5, 0.103.0, fictif) : durées courtes pour montrer un patient échu
      cfg('conservation', { patientsAns: 1, registreAns: 2, organisationMois: 12 });
      // Catégories : préréglages de l'établissement, une catégorie ajoutée pour tous, une propre à l'Unité 2 (fictives)
      cfg('agenda', { categories: {
        '*': { activite: { prereglages: { attente: true } }, examen: { prereglages: { lieu: 'Hôpital général (fictif)' } },
          'consultation-dentaire': { libelle: 'Consultation dentaire', base: 'examen', couleur: '#8a5a2b', prereglages: { duree: 45, lieu: 'Cabinet dentaire (fictif)', accompagnateurs: 1, transports: [{ type: 'taxi', nombre: 1 }] } } },
        U2: { 'atelier-jardin': { libelle: 'Atelier jardin', base: 'activite', couleur: '#4f7d2e', prereglages: { duree: 90, lieu: 'Jardin thérapeutique', accompagnateurs: 1, attente: true } } } } });
      // Démonstration : information du cadre ou de l'administrateur de garde pour un patient en soins libres (Unité 1)
      cfg('alertes', SIC.model.CONFIG_DEFAUT.alertes.map(function (r) {
        return r.declencheur === 'soins-libres' ? Object.assign({}, r, { active: true, services: ['U1'], depuis: now }) : Object.assign({}, r, { depuis: r.active ? now : 0 });
      }));
    }
    cfg('psychiatres', ['Dr Arnaud (fictif)', 'Dr Benoît (fictif)', 'Dr Chen (fictif)', 'Dr Diallo (fictif)']);
    // Liste commune des médecins et module Suivi médical (0.17.0) : somaticien, vacataire, intérimaire ; urgences
    // médico-psychologiques comme lieu de présence sans patient, où compte la garde de jour (fictifs)
    var lundiISO = function (n) { var d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + n); return SIC.model.dateLocaleISO(d.getTime()); };
    // Liste commune des psychologues (0.20.0, fictive) : titulaire, neuropsychologue, intérimaire ; une fiche à confirmer
    if (!(reel && reel.psychologues)) cfg('psychologues', { liste: [
      { id: 'p-martin', nom: 'Mme Martin (fictif)', fonction: 'clinicien', services: [U1], statut: 'titulaire', initiales: 'MM' },
      { id: 'p-leroy', nom: 'M. Leroy (fictif)', fonction: 'neuropsychologue', services: [], statut: 'titulaire' },
      { id: 'p-nguyen', nom: 'Mme Nguyen (fictif)', fonction: 'clinicien', services: [U2], statut: 'interimaire', debut: SIC.model.dateLocaleISO(now - 20 * J), fin: SIC.model.dateLocaleISO(now + 40 * J) },
      { id: 'p-propose', nom: 'Mme Petit (fictif)', fonction: 'clinicien', services: [U1], statut: 'titulaire', aConfirmer: true, propose: { par: 'demo-a', nom: 'Agent A (fictif)', le: new Date(now - 2 * J).toISOString(), service: U1 } }] });
    if (!(reel && reel.medecins)) cfg('medecins', { liste: [
      { id: 'm-arnaud', nom: 'Dr Arnaud (fictif)', fonction: 'psychiatre', services: [U1], statut: 'titulaire', initiales: 'AR' },
      { id: 'm-benoit', nom: 'Dr Benoît (fictif)', fonction: 'psychiatre', services: [U1, U2], statut: 'titulaire' },
      { id: 'm-chen', nom: 'Dr Chen (fictif)', fonction: 'psychiatre', services: [U1], statut: 'vacataire' },
      { id: 'm-diallo', nom: 'Dr Diallo (fictif)', fonction: 'psychiatre', services: [U2], statut: 'titulaire' },
      { id: 'm-esposito', nom: 'Dr Esposito (fictif)', fonction: 'somaticien', services: [U1, U2], statut: 'titulaire' },
      { id: 'm-fontaine', nom: 'Dr Fontaine (fictif)', fonction: 'psychiatre', services: [U1], statut: 'interimaire', debut: lundiISO(-7), fin: lundiISO(11) }] });
    if (!(reel && reel.suiviMedical)) cfg('suiviMedical', { lieux: [{ code: 'UMP', libelle: 'Urgences médico-psychologiques (fictif)' }],
      gardes: [{ code: 'nuit', libelle: 'Garde de nuit', debut: '17:30', fin: '08:30', lieu: '' }, { code: 'jour', libelle: 'Garde de jour', debut: '08:30', fin: '17:30', lieu: 'UMP' },
        { code: 'astreinte', libelle: 'Astreinte', debut: '18:30', fin: '08:30', lieu: '' }] });

    var patients = [
      ['P01', '900101', 'ALPHA', 'Camille', 'SDT', U1, 41],
      ['P02', '900102', 'BRAVO', 'Dominique', 'SPI', U1, 33],
      ['P03', '900103', 'CHARLIE', 'Sacha', 'SL', U1, 48],
      ['P04', '900104', 'DELTA', 'Alix', 'SDRE', U2, 66],
      ['P05', '900105', 'ECHO', 'Noa', 'SDTU', U1, 16],
      ['P06', '900106', 'FOXTROT', 'Eden', 'SDT', U2, 27]
    ];
    var naissances = {};
    patients.forEach(function (p, i) {
      var dn = new Date(now); dn.setFullYear(dn.getFullYear() - p[6]); dn.setMonth((i * 5) % 12, 3 + i * 4);
      if (dn.getTime() > now - p[6] * 365.25 * J) dn.setFullYear(dn.getFullYear() - 1);   // âge révolu = p[6]
      naissances[p[0]] = SIC.model.dateLocaleISO(dn.getTime());
      ajouter(t(-24 * 280 + i), 'PATIENT', { patientId: p[0], ipp: p[1], nom: p[2] + ' (fictif)', prenom: p[3], naissance: naissances[p[0]], protection: i === 3 ? 'Curatelle' : '', service: p[5] });
      ajouter(t(-24 * 280 + i), 'MODE_HOSPI', { patientId: p[0], mode: p[4], date: t(-24 * 400) });
    });

    // Fiche commune enrichie (0.10.0) : séjours avec chambre et lit, psychologue référent, suivi par l'assistant(e) social(e),
    // référents ; deux patients sortis (récemment, et il y a trois semaines) pour la liste des patients
    var jISO = function (h) { return SIC.model.dateLocaleISO(t(h)); };
    var complements = {
      // Médecins de 1re et 2e ligne (Suivi médical, 0.17.0) : un patient sans médecin de 1re ligne par unité, plusieurs sans 2e ligne
      P01: { chambre: '12', lit: 'P', entree: -24 * 40, psychologue: 'Mme Psy (fictif)', suiviAS: { suivi: true, nom: 'M. Social (fictif)' }, referents: [{ id: null, nom: 'Agent A (fictif)' }], medecin1: 'Dr Arnaud (fictif)', medecin2: 'Dr Benoît (fictif)' },
      P02: { chambre: '14', lit: '', entree: -24 * 35, psychologue: 'Mme Martin (fictif)', psychologueId: 'p-martin', referents: [{ id: null, nom: 'Agent C (fictif)' }], medecin1: 'Dr Benoît (fictif)', medecin2: 'Dr Arnaud (fictif)' },
      P03: { chambre: '8', lit: 'F', entree: -24 * 60, suiviAS: { suivi: false, nom: '' }, medecin1: 'Dr Chen (fictif)' },
      P04: { chambre: 'A3', lit: '', entree: -24 * 20, psychologue: 'Mme Nguyen (fictif)', psychologueId: 'p-nguyen', suiviAS: { suivi: true, nom: '' }, medecin1: 'Dr Diallo (fictif)', medecin2: 'Dr Benoît (fictif)' },
      P05: { chambre: '10', lit: 'P', entree: -24 * 8, referents: [{ id: null, nom: 'Agent E (fictif)' }], medecin1: '', medecin2: 'Dr Fontaine (fictif)' },
      P06: { chambre: 'A5', lit: '', entree: -24 * 12, medecin1: '' }
    };
    patients.forEach(function (p) {
      var c = complements[p[0]];
      ajouter(t(-24 * 279), 'PATIENT', { patientId: p[0], medecin1: c.medecin1, medecin2: c.medecin2 || '', referents: c.referents || [], psychologue: c.psychologue || '', psychologueId: c.psychologueId || '', suiviAS: c.suiviAS || null });
      ajouter(t(c.entree), 'SEJOUR', { patientId: p[0], sejourId: 'S' + p[0], iep: '7' + p[1], entree: jISO(c.entree), service: p[5], chambre: p[0] === 'P01' ? '18' : c.chambre, lit: c.lit });
    });
    ajouter(t(-24 * 20), 'PATIENT', { patientId: 'P02', protection: 'Curatelle renforcée' });   // mesure de protection dans l'Unité 1 (tableau de transmissions)
    // Identité des patients (ANS-4, 0.102.0, fictif) : statuts du RNIV, prénom utilisé, lieu de naissance ; nom de
    // naissance qui fait de deux patients de l'Unité 1 des homonymes (BRAVO) ; identité douteuse ; fiche créée sans IPP
    // aux mêmes traits qu'une autre (doublon possible, Unité 2)
    [['P01', { statutIdentite: 'qualifiee', sexe: 'F', nomNaissance: 'ALPHA (fictif)', lieuNaissance: 'Angers (fictif)' }],
      ['P02', { statutIdentite: 'validee', sexe: 'M', prenomUtilise: 'Dom' }],
      ['P03', { statutIdentite: 'validee', sexe: 'M', nomNaissance: 'BRAVO (fictif)', lieuNaissance: 'Nantes (fictif)' }],
      ['P04', { statutIdentite: 'recuperee', sexe: 'F' }],
      ['P05', { statutIdentite: 'provisoire', identiteDouteuse: true }],
      ['P06', { statutIdentite: 'validee', sexe: 'M' }]].forEach(function (x) { ajouter(t(-24 * 278), 'PATIENT', Object.assign({ patientId: x[0] }, x[1])); });
    ajouter(t(-24 * 2), 'PATIENT', { patientId: 'P09', ipp: '', nom: 'FOXTROT (fictif)', prenom: 'Eden', naissance: naissances.P06, sexe: 'M', service: U2, statutIdentite: 'provisoire' });
    ajouter(t(-24 * 2), 'MODE_HOSPI', { patientId: 'P09', mode: 'SDT', date: t(-24 * 2) });
    ajouter(t(-24 * 10), 'SEJOUR', { patientId: 'P01', sejourId: 'SP01', chambre: '12', lit: 'P' });   // changement de chambre (historique des lits, 0.29.0)
    [['P07', '900107', 'GOLF', 'Ilan', 'SL', U1, 52, -24 * 15, -24 * 3, '6'], ['P08', '900108', 'HOTEL', 'Maé', 'SDT', U1, 29, -24 * 50, -24 * 21, '3']].forEach(function (p) {
      ajouter(t(p[7]), 'PATIENT', { patientId: p[0], ipp: p[1], nom: p[2] + ' (fictif)', prenom: p[3], naissance: SIC.model.dateLocaleISO(now - p[6] * 365.25 * J - 40 * J), service: p[5], medecin1: 'Dr Arnaud (fictif)' });
      ajouter(t(p[7]), 'MODE_HOSPI', { patientId: p[0], mode: p[4], date: t(p[7]) });
      ajouter(t(p[8]), 'SEJOUR', { patientId: p[0], sejourId: 'S' + p[0], iep: '7' + p[1], entree: jISO(p[7]), sortie: jISO(p[8]), service: p[5], chambre: p[9] });
    });
    // Patient sorti il y a plus de deux ans (ANS-5, 0.103.0, fictif) : données échues selon les durées de la démonstration
    ajouter(t(-24 * 800), 'PATIENT', { patientId: 'P10', ipp: '900110', nom: 'INDIA (fictif)', prenom: 'Lou', naissance: '1970-06-15', service: U1, statutIdentite: 'validee' });
    ajouter(t(-24 * 800), 'SEJOUR', { patientId: 'P10', sejourId: 'SP10', iep: '7900110', entree: jISO(-24 * 800), sortie: jISO(-24 * 780), service: U1, chambre: '9' });
    // Données complémentaires (fictives)
    [['P01', 'sorties-libres', false], ['P03', 'sorties-libres', true], ['P05', 'sorties-libres', true], ['P01', 'educateur', { id: null, nom: 'M. Éducateur (fictif)' }],
      ['P02', 'repas', 'Couscous'], ['P03', 'repas', 'Végétarien'], ['P04', 'educateur', { id: null, nom: 'Mme Éducatrice (fictif)' }]].forEach(function (x) {
      ajouter(t(-24 * 5), 'COMPLEMENT', { patientId: x[0], champ: x[1], valeur: x[2] });
    });
    // Données ajoutées (0.18.0, fictives) : téléphone d'un proche, activités, démarches en notes (dont une retirée), check-list
    // d'entrée en cours, projet de sortie (rangé dans le Suivi médical), téléphone et jours de présence d'un médecin ;
    // sorties prévisionnelles (date, période, précision seule) gardées avec le séjour
    if (!reel) {
      ajouter(t(-24 * 5), 'COMPLEMENT', { patientId: 'P01', champ: 'tel-proche', valeur: '06 00 00 00 01' });
      ajouter(t(-24 * 5), 'COMPLEMENT', { patientId: 'P01', champ: 'activites', valeur: ['Piscine', 'Musique'] });
      ajouter(t(-24 * 3), 'COMPLEMENT', { patientId: 'P01', champ: 'consignes', valeur: ['Repas en chambre', 'Temps en chambre de 17 h à 18 h'] });
      ajouter(t(-24 * 3), 'COMPLEMENT', { patientId: 'P03', champ: 'consignes', valeur: ['Sorties accompagnées', 'Téléphone à la demande'] });
      ajouter(t(-24 * 2), 'COMPLEMENT', { patientId: 'P03', champ: 'consignes-precisions', valeur: 'Appel à la famille le soir après 19 h (fictif)' });
      ajouter(t(-24 * 1), 'COMPLEMENT', { patientId: 'P05', champ: 'consignes', valeur: ['Visites en salle des familles'] });
      ajouter(t(-24 * 5), 'COMPLEMENT', { patientId: 'P03', champ: 'activites', valeur: ['Jardin'] });
      ajouter(t(-24 * 4), 'COMPLEMENT', { patientId: 'P01', champ: 'demarches', op: { ajout: { id: 'nd1', texte: 'Dossier MDPH à compléter (fictif)', importance: 'important' } } });
      ajouter(t(-24 * 3), 'COMPLEMENT', { patientId: 'P01', champ: 'demarches', op: { ajout: { id: 'nd2t', texte: 'La sœur signale des difficultés de logement (fictif)', importance: 'info', tiers: true } } });   // information d'un tiers (0.32.0)
      ajouter(t(-24 * 2), 'COMPLEMENT', { patientId: 'P01', champ: 'demarches', op: { ajout: { id: 'nd2', texte: 'Rendez-vous banque jeudi (fictif)', importance: 'info' } } });
      ajouter(t(-24 * 3), 'COMPLEMENT', { patientId: 'P02', champ: 'demarches', op: { ajout: { id: 'nd3', texte: 'Appeler le mandataire avant vendredi (fictif)', importance: 'urgent' } } });
      ajouter(t(-24 * 6), 'COMPLEMENT', { patientId: 'P03', champ: 'demarches', op: { ajout: { id: 'nd4', texte: 'Carte vitale retrouvée (fictif)', importance: 'info' } } });
      ajouter(t(-24 * 1), 'COMPLEMENT', { patientId: 'P03', champ: 'demarches', op: { retrait: 'nd4' } });
      ['inventaire', 'livret', 'droits'].forEach(function (k) { ajouter(t(-24 * 8 + 1), 'COMPLEMENT', { patientId: 'P05', champ: 'accueil', op: { cocher: { element: k, fait: true } } }); });
      ajouter(t(-24 * 8 + 2), 'COMPLEMENT', { patientId: 'P05', champ: 'accueil', op: { ajout: { id: 'ea1', libelle: 'Autorisation parentale de sortie (fictif)' } } });
      ajouter(t(-24 * 40 + 2), 'COMPLEMENT', { patientId: 'P01', champ: 'accueil', op: { cocher: { element: 'inventaire', fait: true } } });
      ajouter(t(-24 * 2), 'VALEUR', { entite: 'patient', id: 'P03', champ: 'projet-sortie', valeur: 'Retour à domicile avec suivi CMP (fictif)', journal: 'suivi' });
      ajouter(t(-24 * 2), 'VALEUR', { entite: 'patient', id: 'P04', champ: 'projet-sortie', valeur: 'Orientation en appartement thérapeutique (fictif)', journal: 'suivi' });
      ajouter(t(-24 * 30), 'VALEUR', { entite: 'medecin', id: 'm-arnaud', champ: 'tel-pro', valeur: '01 00 00 00 11', journal: 'suivi' });
      ajouter(t(-24 * 30), 'VALEUR', { entite: 'medecin', id: 'm-benoit', champ: 'tel-pro', valeur: '01 00 00 00 12', journal: 'suivi' });
      ajouter(t(-24 * 30), 'VALEUR', { entite: 'medecin', id: 'm-arnaud', champ: 'jours-presence', valeur: ['Lundi', 'Mardi', 'Jeudi'], journal: 'suivi' });
    }
    // Professionnels ou structures participant à la prise en charge (0.21.0) : répertoire commun et fiches des patients ;
    // l'agenda en tire des tâches suggérées (ex. « Appeler l'infirmier libéral » avant une sortie ou une permission)
    [['IV001', 'idel', 'Cabinet infirmier du Centre (fictif)', '02 00 00 00 01', 'Passages matin et soir ; prévenir 48 h avant'],
      ['IV002', 'foyer', 'Foyer Les Tilleuls (fictif)', '02 00 00 00 02', 'Référente : éducatrice du foyer (fictif)'],
      ['IV003', 'hdj', 'Hôpital de jour du secteur (fictif)', '02 00 00 00 03', ''],
      ['IV004', 'cmp', 'Centre médico-psychologique du secteur (fictif)', '02 00 00 00 04', '']].forEach(function (i) {
      ajouter(t(-24 * 20), 'INTERVENANT', { id: i[0], type: i[1], nom: i[2], contact: i[3], commentaire: i[4], champs: {} });
    });
    [['P03', 'IV001', 'Prévenir le cabinet de la date de sortie'], ['P03', 'IV004', ''], ['P01', 'IV002', ''], ['P01', 'IV003', 'Mardi et jeudi'], ['P05', 'IV001', '']].forEach(function (l, i) {
      // Information d'un tiers (0.32.0) : le foyer de P01, signalé par la famille, exclu du droit d'accès
      ajouter(t(-24 * 19), 'PRISE_EN_CHARGE', { patientId: l[0], lien: 'LD' + i, intervenant: l[1], commentaire: l[2], tiers: l[0] === 'P01' && l[1] === 'IV002' });
    });
    // Sorties (0.21.0) : une sortie actée (date et heure arrêtées avec le patient), une envisagée en fourchette, une approximation seule
    ajouter(t(-24 * 3), 'SEJOUR', { patientId: 'P03', sejourId: 'SP03', sortiePrevue: { etat: 'actee', debut: jISO(24 * Math.min(3, (7 - new Date(now).getDay()) % 7)), heure: '11:00' } });   // dans la semaine affichée (au plus tard dimanche)
    // Formalités d'admission et de sortie (lot P, 14 novembre 2026) : activées pour l'Unité 1 ; P01 : trois faites, une sans objet,
    // une en retard (inventaire) ; P02, P03 : rien de coché (en retard si l'entrée date de plus de 48 heures)
    if (!reel) cfg('formalites', { U1: { active: true } });
    [['livret', 'fait', -24 * 9], ['droits', 'fait', -24 * 9 + 2], ['prevenir', 'fait', -24 * 8], ['confiance', 'sansObjet', -24 * 8 + 1]].forEach(function (x) {
      ajouter(t(x[2]), 'FORMALITE', { patientId: 'P01', sejourId: 'SP01', formalite: x[0], etat: x[1], nom: 'Agent A (fictif)' }, 'demo-a');
    });
    ajouter(t(-24 * 2), 'SEJOUR', { patientId: 'P01', sejourId: 'SP01', sortiePrevue: { debut: jISO(24 * 6), fin: jISO(24 * 10), precision: 'après la synthèse (fictif)' } });
    ajouter(t(-24 * 1), 'SEJOUR', { patientId: 'P04', sejourId: 'SP04', sortiePrevue: { precision: 'selon place en appartement thérapeutique (fictif)' } });
    // Plan du service (0.29.1) : placements temporaires, chambre gardée (CSI en chambre ouverte dans l'Unité 2, alors
    // qu'une mesure y est en cours : point à régler signalé ; espace d'apaisement dans l'Unité 1) ; les patients en mesure
    // apparaissent dans leur CSI et, estompés, dans leur chambre
    ajouter(t(-3), 'SEJOUR', { patientId: 'P06', sejourId: 'SP06', placement: { piece: 'CSI A' } });
    ajouter(t(-1), 'SEJOUR', { patientId: 'P05', sejourId: 'SP05', placement: { piece: 'Espace d’apaisement' } });
    // Mouvements (0.137.0, fictif) : patients à installer (admis ce matin, chambre libérée hier), en permission (retour à
    // l'heure, retour non validé), changement de service, échange de chambres, sortie avec son mode
    if (!reel) {
      var hL = function (x) { var d = new Date(t(x)); return SIC.model.dateLocaleISO(t(x)) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
      [['P11', '900111', 'JULIET', 'Noa', 'F', 41, U1, -3], ['P12', '900112', 'KILO', 'Andrea', 'M', 66, U1, -24 * 6], ['P13', '900113', 'LIMA', 'Morgan', 'F', 29, U1, -24 * 9], ['P14', '900114', 'MIKE', 'Sacha', 'M', 54, U2, -24 * 11], ['P15', '900115', 'NOVEMBER', 'Alix', 'F', 37, U1, -24 * 5]].forEach(function (p) {
        ajouter(t(p[7]), 'PATIENT', { patientId: p[0], ipp: p[1], nom: p[2] + ' (fictif)', nomNaissance: p[2] + ' (fictif)', prenom: p[3], sexe: p[4], naissance: SIC.model.dateLocaleISO(now - p[5] * 365.25 * J - 80 * J), service: p[6], statutIdentite: p[0] === 'P11' ? 'provisoire' : 'validee' });
        ajouter(t(p[7]), 'MODE_HOSPI', { patientId: p[0], mode: 'SL', date: t(p[7]) });
      });
      var mvs = function (id, x, d, motif) { ajouter(t(x), 'SEJOUR', Object.assign({ patientId: id, sejourId: 'S' + id, mvt: motif ? { heure: hL(x), motif: motif } : { heure: hL(x) } }, d)); };
      mvs('P11', -3, { iep: '7900111', entree: jISO(-3), service: U1, chambre: '', lit: '' });
      mvs('P12', -24 * 6, { iep: '7900112', entree: jISO(-24 * 6), service: U1, chambre: '16', lit: '' });
      mvs('P12', -20, { chambre: '', lit: '' }, 'Chambre indisponible (travaux, panne)');
      mvs('P13', -24 * 9, { iep: '7900113', entree: jISO(-24 * 9), service: U1, chambre: '8', lit: 'P' });
      mvs('P13', -24 * 4, { chambre: '18', lit: 'P' }, 'Demande du patient');
      mvs('P13', -5, { permission: { depart: hL(-5), retourPrevu: hL(4) } });
      mvs('P14', -24 * 11, { iep: '7900114', entree: jISO(-24 * 11), service: U1, chambre: '18', lit: 'F' });
      mvs('P14', -24 * 7, { service: U2, chambre: '', lit: '' }, 'Rapprochement familial (fictif)');
      mvs('P14', -24 * 7 + 1, { chambre: 'A1', lit: '' });
      mvs('P14', -26, { permission: { depart: hL(-26), retourPrevu: hL(-2) } });
      mvs('P15', -24 * 5, { iep: '7900115', entree: jISO(-24 * 5), service: U1, chambre: '10', lit: 'F' });
      mvs('P15', -24 * 2, { sortie: jISO(-24 * 2), modeSortie: 'Domicile', destination: 'avec suivi au centre médico-psychologique (fictif)' });
    }
    // Rappel : P01 soins sans consentement (SDT), P03 soins libres, P04 SDRE (Unité 2)
    // Données cliniques du séjour (phase 5, 15 novembre 2026) : séjour ancien de P02 renseigné (codes CIM et dépendance
    // rappelés pour référence), feuilles de staff des séjours en cours, notes cliniques, note retirée (tout est fictif)
    ajouter(t(-24 * 20), 'SEJOUR', { patientId: 'P02', sejourId: 'SP02-A', iep: '7900', entree: jISO(-24 * 400), sortie: jISO(-24 * 372), service: 'U1', chambre: '14' });
    ajouter(t(-24 * 19), 'CLINIQUE_STAFF', { patientId: 'P02', sejour: 'SP02-A', service: 'U1', cim: [{ code: 'F31.1', libelle: 'Code fictif de démonstration' }], motif: 'Motif fictif du séjour précédent', projet: 'Projet fictif', avq: { habillage: 2, deplacement: 1, alimentation: 2, continence: 1, comportement: 3, communication: 2 } });
    ajouter(t(-24 * 3), 'CLINIQUE_STAFF', { patientId: 'P02', sejour: 'SP02', service: 'U1', cim: [{ code: 'F31.2', libelle: 'Code fictif de démonstration' }], motif: 'Motif fictif de l’hospitalisation', projet: 'Projet thérapeutique fictif : stabilisation, préparation de la sortie avec le centre médico-psychologique (fictif).', avq: { habillage: 1, deplacement: 1, alimentation: 2, continence: 1, comportement: 2, communication: 2 } });
    ajouter(t(-24 * 2), 'CLINIQUE_STAFF', { patientId: 'P01', sejour: 'SP01', service: 'U1', cim: [{ code: 'F20.0', libelle: 'Code fictif de démonstration' }, { code: 'Z91.1', libelle: '' }], motif: 'Motif fictif', projet: 'Projet fictif en cours d’élaboration', avq: { habillage: 2, deplacement: 1, alimentation: 1 } });
    ajouter(t(-20), 'CLINIQUE_NOTE', { patientId: 'P02', sejour: 'SP02', service: 'U1', id: 'CN-DEMO1', texte: 'Note clinique fictive de démonstration.', nom: 'Agent A (fictif)' }, 'demo-a');
    ajouter(t(-10), 'CLINIQUE_NOTE', { patientId: 'P02', sejour: 'SP02', service: 'U1', id: 'CN-DEMO2', texte: 'Note fictive écrite par erreur dans ce dossier.', nom: 'Agent A (fictif)' }, 'demo-a');
    ajouter(t(-9), 'CLINIQUE_NOTE_RETRAIT', { patientId: 'P02', sejour: 'SP02', service: 'U1', id: 'CN-DEMO2', motif: 'Mauvais patient (fictif)' }, 'demo-a');

    var minuitAuj = new Date(now); minuitAuj.setHours(0, 0, 0, 0);
    var jour = function (n, heure, minute) { var d = new Date(minuitAuj.getTime()); d.setDate(d.getDate() + n); d.setHours(heure || 0, minute || 0, 0, 0); return d.getTime(); };
    var lundi = (function () { var d = new Date(minuitAuj.getTime()); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; })();
    var lundiDe = function (n, heure, minute) { var d = new Date(lundi.getTime()); d.setDate(d.getDate() + n); d.setHours(heure || 0, minute || 0, 0, 0); return d.getTime(); };
    var avant = t(-24 * 3), nR = 0;
    function rdv(d) { d.id = 'RD' + String(++nR).padStart(3, '0'); ajouter(avant, 'RDV', d); return d.id; }
    var profA = { id: null, nom: 'Agent A (fictif)' }, profC = { id: null, nom: 'Agent C (fictif)' };

    // ------------------------------------------------------------ Parties des modules (0.128.0)
    // Base commune ci-dessus (services, patients, chambres, médecins, dates) ; chaque module ajoute ensuite ses données
    // fictives (fichiers demo-<module>.js), dans l’ordre de leur rang ; rang 1000 et plus : après le tri chronologique
    var c = { H: H, J: J, options: options, reel: reel, now: now, arrondi: arrondi, t: t, jourIso: jourIso, file: file, ajouter: ajouter, cfg: cfg, U1: U1, U2: U2, CSI1: CSI1, CSI2: CSI2, CSIA: CSIA, periodes: periodes, svs: svs, l1: l1, l2: l2, lieux: lieux, ch: ch, idMoi: idMoi, jD: jD, jC: jC, moiG: moiG, lundiISO: lundiISO, patients: patients, naissances: naissances, jISO: jISO, complements: complements, minuitAuj: minuitAuj, jour: jour, lundi: lundi, lundiDe: lundiDe, avant: avant, rdv: rdv, profA: profA, profC: profC };
    var parties = SIC.demo.parties();
    parties.forEach(function (p) { if (p.rang < 1000) p.generer(c); });
    file.sort(function (a, b) { return a.at - b.at || a.n - b.n; });
    parties.forEach(function (p) { if (p.rang >= 1000) p.generer(c); });
    // Jeu de formation : saisies fictives des modules de l'établissement chargés (0.122.0 ; module isolé : calculées dans son cadre)
    if (reel && SIC.modules) SIC.modules.liste().forEach(function (m) {
      if (!m.etablissement || !m.formation || typeof m.formation.generer !== 'function') return;
      try { (m.formation.generer(reel) || []).forEach(function (e) { if (e && e.type && e.data && !isNaN(Date.parse(e.at))) ajouter(Date.parse(e.at), e.type, e.data); }); }
      catch (e) { /* module sans jeu de formation */ }
    });
    return file.map(function (x, i) { return { at: new Date(Math.min(x.at, now) + i).toISOString(), by: x.by || 'demo', type: x.type, data: x.data }; });
  };

  SIC.chargerDemo = async function (session) {
    // L'agent qui crée la démonstration est inscrit par les « données fictives » à une audience : information reçue
    var u = session.utilisateur || {};
    await session.enregistrerLot(SIC.donneesFictives({ moi: { id: u.id, nom: u.nom } }), { libelle: 'Données fictives de démonstration', by: 'demo', sansControle: true });
    // Parties des modules (0.128.0) : avant les clés propres (pièces jointes), puis après leur création
    var enSession = function (moment) { return (SIC.demoSession || []).filter(function (p) { return p.moment === moment; }).sort(function (a, b) { return a.rang - b.rang; }); };
    if (session.enregistrerPiece && !session.formation) {
      var avant = enSession('pieces');
      for (var k = 0; k < avant.length; k++) await avant[k].generer(session, {});
    }
    // Données sous clé propre (0.20.0) : la clé de chaque donnée est créée d'abord, puis ses valeurs fictives sont écrites
    // dans son journal (vigilance organisationnelle, données des agents)
    if (session.creerClesManquantes && !session.formation) {
      try {
        await session.creerClesManquantes();
        // Jeu fictif écrit au nom « demo » : les remises qu'il fait naître sont confirmées d'emblée (correctif du 15 novembre 2026)
        if (session.confirmerDemandesComptes) await session.confirmerDemandesComptes();
        if (session.confirmerRemises) await session.confirmerRemises();
        // Traçabilité des consultations (ANS-3, 0.101.0) : quelques ouvertures fictives de dossiers, dont une hors des
        // services de l'agent et une le mois précédent (registre « Consultations » de la fenêtre Patients)
        if (session.ecrireConsultationsFictives) {
          try {
            var hT = function (x) { return new Date(Date.now() + x * 36e5).toISOString(); };
            var nC = await session.ecrireConsultationsFictives([
              { by: 'demo-a', traces: [{ at: hT(-3), ecran: 'fiche', patient: 'P01', service: 'U1' }, { at: hT(-2.9), ecran: 'isocont', patient: 'P01', service: 'U1' }, { at: hT(-1), ecran: 'fiche', patient: 'P03', service: 'U1' }] },
              { by: 'demo-b', traces: [{ at: hT(-20), ecran: 'fiche', patient: 'P04', service: 'U2', hors: true }, { at: hT(-19.5), ecran: 'export', patient: 'P04', service: 'U2', hors: true, detail: 'Décompte JLD (PDF)' }] },
              { by: 'demo-c', traces: [{ at: hT(-24 * 35), ecran: 'fiche', patient: 'P06', service: 'U2' }, { at: hT(-24 * 35 + 0.2), ecran: 'clinique', patient: 'P06', service: 'U2', detail: 'séjour en cours' }] }]);
            if (!nC) (SIC.demoAvertissements = SIC.demoAvertissements || []).push('aucune trace de consultation écrite (dossier ' + (session.dossier && session.dossier.mode) + ')');
          } catch (e) { (SIC.demoAvertissements = SIC.demoAvertissements || []).push('traces de consultation : ' + e.message); if (typeof console !== 'undefined') console.warn('Démonstration sans traces de consultation : ' + e.message); }
        }
        // Historique des connexions (0.158.0) : quatre postes fictifs, dont un sans nom et un utilisé sur sa copie, sans réseau
        try {
          var hC = function (x, agent, poste, nom, mode, services) { var o = { quoi: 'debut', at: new Date(Date.now() + x * 36e5).toISOString(), session: (Math.round(-x * 100) + 0x10000000).toString(16), poste: poste, nom: nom, mode: mode, version: SIC.VERSION || '', services: services }; return { by: agent, traces: [o] }; };
          await session.ecrireConnexionsFictives([hC(-2, 'demo-a', 'demo-poste-1', 'Poste de soins (fictif)', 'reseau', ['U1']), hC(-5, 'demo-b', 'demo-poste-2', 'Bureau infirmier (fictif)', 'local', ['U1']), hC(-26, 'demo-b', 'p-demo-7f3a', '', 'reseau', ['U2']), hC(-30, 'demo-c', 'demo-poste-4', 'Salle de réunion (fictif)', 'reseau', ['U2'])]);
        } catch (e) { (SIC.demoAvertissements = SIC.demoAvertissements || []).push('historique des connexions : ' + e.message); }
        var now = Date.now(), J = 864e5, at = function (h) { return new Date(now + h * 36e5).toISOString(); }, jC = function (n) { return SIC.model.dateLocaleISO(now + n * J); };
        var v = [
          { at: at(-30), by: 'demo', type: 'VALEUR', data: { entite: 'patient', id: 'P01', champ: 'vigilance-orga', op: { ajout: { id: 'nv1', texte: 'Ne pas programmer de sortie le jeudi, jour de visite (fictif)', importance: 'important' } } } },
          { at: at(-28), by: 'demo', type: 'VALEUR', data: { entite: 'patient', id: 'P01', champ: 'info-sensible', perimetre: 'PSM', op: { ajout: { id: 'ns1', texte: 'Mesure de protection de l’enfance en cours pour la fratrie : ne rien dire aux visiteurs (fictif)', importance: 'urgent' } } } },
          { at: at(-40), by: 'demo', type: 'VALEUR', data: { entite: 'agent', id: 'demo-a', champ: 'afgsu', valeur: jC(120) } },
          { at: at(-40), by: 'demo', type: 'VALEUR', data: { entite: 'agent', id: 'demo-b', champ: 'afgsu', valeur: jC(-10) } },
          { at: at(-40), by: 'demo', type: 'VALEUR', data: { entite: 'agent', id: 'demo-a', champ: 'habilitations', valeur: ['Conduite d’un véhicule', 'Tuteur de stage'] } },
          { at: at(-40), by: 'demo', type: 'VALEUR', data: { entite: 'agent', id: 'demo-c', champ: 'habilitations', valeur: ['Accompagnement des sorties'] } }];
        await session.enregistrerLot(v, { libelle: 'Données fictives sous clé propre', by: 'demo', sansControle: true });
        var moiT = session.compteEffectif && session.compteEffectif();
        var cs = { now: now, J: J, at: at, jC: jC, v: v, moiT: moiT, demoLiens: null };
        var apres = enSession('cles');
        for (var q = 0; q < apres.length; q++) await apres[q].generer(session, cs);
      } catch (e) { if (typeof console !== 'undefined') console.warn('Démonstration incomplète : ' + e.message); /* démonstration sans ces valeurs */ }
    }
  };
  // Parties du socle (0.128.0) : rôles « Psychologue » et « Assistant(e) de service social » de la démonstration
  (SIC.demoParties = SIC.demoParties || []).push({ id: 'roles', module: 'socle', rang: 110, generer: function (c) {
    var cfg = c.cfg, reel = c.reel, suivi = c.suivi;
    // Rôle « Psychologue » (rôle créé par l'administrateur) : planning des psychologues, salles, messagerie (fictif)
    if (!reel) cfg('roles', { PSYCHOLOGUE: { libelle: 'Psychologue', services: true, accesModules: { suivi: ['suivi.consulter', 'suivi.psychologues'], salles: ['salles.consulter', 'salles.reserver'], messagerie: ['messagerie.lire', 'messagerie.ecrire'], agenda: [] } },
      // Rôle « Assistant(e) de service social » (0.140.0) : écrit le suivi social, lit les transmissions
      SOCIAL: { libelle: 'Assistant(e) de service social', services: true, accesModules: { social: ['social.consulter', 'social.demarches', 'social.ecrire'], transmissions: ['transmissions.consulter'], agenda: ['agenda.consulter'], messagerie: ['messagerie.lire', 'messagerie.ecrire'] } } });
  } });

  // Classement personnel de l’agent (socle)
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'classement', module: 'socle', rang: 60, moment: 'cles', generer: async function (session, c) {
    var moiT = c.moiT;
        // Classement personnel (lot I, 14 novembre 2026) : favori, étiquettes personnelle et commune, dossiers et sous-dossier
        if (moiT && session.enregistrerPreference) {
          var stM = session.etatModule && session.etatModule('messagerie'), stDc = session.etatModule && session.etatModule('documents');
          var idMsg = function (objet) { var ms = (stM && stM.messages) || {}; return Object.keys(ms).filter(function (k) { return ms[k].objet === objet; })[0]; };
          var cl = { etiquettes: [{ id: 'e1', libelle: 'À relire', couleur: 'orange' }],
            dossiers: { messagerie: [{ id: 'd1', libelle: 'Formations (fictif)' }, { id: 'd2', libelle: 'Incendie', parent: 'd1' }], documents: [{ id: 'd1', libelle: 'Protocoles (fictif)' }] }, elements: {} };
          var mCles = idMsg('Nouvelle procédure de remise des clés de la pharmacie'), mFormation = idMsg('Inscriptions à la formation incendie');
          if (mCles) cl.elements['messagerie|' + mCles] = { favori: true, etiquettes: ['e1', 'c-qualite'] };
          if (mFormation) cl.elements['messagerie|' + mFormation] = { dossier: 'd2' };
          Object.keys((stDc && stDc.docs) || {}).slice(0, 2).forEach(function (k, i) { cl.elements['documents|' + k] = i ? { etiquettes: ['c-qualite'] } : { favori: true, dossier: 'd1' }; });
          await session.enregistrerPreference('classement', cl);
        }
  } });
  // Fichiers des parties propres aux modules (chargés à la demande avec demo.js ; même liste que chargement.js)
  var FICHIERS = ['demo-isocont', 'demo-agenda', 'demo-travaux', 'demo-vehicules', 'demo-suivi', 'demo-salles', 'demo-infos', 'demo-equipe', 'demo-messagerie', 'demo-controles', 'demo-audits', 'demo-conges', 'demo-clinique', 'demo-prescriptions', 'demo-secours', 'demo-transmissions', 'demo-observations', 'demo-social', 'demo-recueil', 'demo-legaux', 'demo-documents'];
  SIC.demo = {
    FICHIERS: FICHIERS,
    /** Parties du jeu de démonstration (socle et modules), rangées par rang. */
    parties: function () { return (SIC.demoParties || []).slice().sort(function (a, b) { return a.rang - b.rang; }); }
  };
  if (typeof module === 'object' && module.exports && typeof require === 'function') FICHIERS.forEach(function (f) { require('./' + f + '.js'); });
})(typeof self !== 'undefined' ? self : this);
