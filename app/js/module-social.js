// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Suivi social — contrat et logique (0.140.0, report de la maquette ; accord du porteur du 23 décembre 2026).
 *
 * - Entretien ou note (`SOCIAL_NOTE`) : écrit et signé par l'assistant(e) de service social. Jamais modifié : un
 *   rectificatif motivé (`SOCIAL_RECTIFICATIF`) de son auteur s'y ajoute ; une note écrite dans le mauvais dossier est
 *   écartée par « Erreur de patient ».
 * - Situation sociale (`SOCIAL_SITUATION`) : logement, ressources, couverture, entourage, projet ; versions gardées. Elle
 *   suit le patient d'un séjour à l'autre, avec un rappel tant qu'elle n'a pas été revue pendant le séjour en cours.
 * - Démarche (`SOCIAL_DEMARCHE`) : ouverture de droits, logement, aide à domicile… avec une échéance, suivie étape par
 *   étape (`SOCIAL_DEMARCHE_SUIVI`) jusqu'à son issue.
 *
 * Écriture par un rôle « Assistant(e) de service social » créé par l'établissement (comme « Psychologue » pour le suivi
 * médical) : aucun rôle fourni n'écrit de note par défaut.
 * Confidentialité : « donnée de tiers », exclue du droit d'accès ; « réservé au service social », dont le texte n'est lu que
 * par les rôles qui écrivent les notes. C'est un masquage à l'écran, sans chiffrement distinct.
 * Fonction « suivi-social » de l'onglet Validations, livrée désactivée.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'), require('./module-transmissions.js'), require('./module-observations.js'));
  else (root.SIC = root.SIC || {}).social = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules, root.SIC.transmissionsCiblees, root.SIC.observations);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre, T, O) {
  'use strict';

  var MODULE = 'social', FONCTION = 'suivi-social', LECTURE = 'SOCIAL_LECTURE';
  var TYPES_DEMARCHE = ['SOCIAL_DEMARCHE', 'SOCIAL_DEMARCHE_SUIVI'], TYPES_NOTE = ['SOCIAL_NOTE', 'SOCIAL_RECTIFICATIF', 'SOCIAL_SITUATION'], TYPES = TYPES_NOTE.concat(TYPES_DEMARCHE);
  var MIN = 60000, JOUR = 1440 * MIN, texte = T.texte, local = T.local, long = O.long, date = O.date, dateHeure = O.dateHeure;
  function liste(prefixe, l) { return l.map(function (x) { return { code: prefixe + '-' + x[0], libelle: x[1] }; }); }
  // Propositions de départ, modifiables par l'établissement et par le cadre pour ses services
  var LISTES = {
    natures: liste('SOC', [['PRE', 'Premier entretien'], ['ENT', 'Entretien'], ['FAM', 'Entretien avec l’entourage'], ['PAR', 'Échange avec un partenaire'], ['REU', 'Réunion, synthèse'], ['VAD', 'Visite à domicile'], ['SOR', 'Préparation de la sortie']]),
    demarches: liste('DEM', [['DRO', 'Ouverture ou renouvellement des droits à l’assurance maladie'], ['CSS', 'Complémentaire santé'], ['ALD', 'Affection de longue durée'], ['MDP', 'Dossier auprès de la maison départementale des personnes handicapées'], ['APA', 'Allocation personnalisée d’autonomie'], ['RES', 'Ressources, minima sociaux'], ['LOG', 'Logement'], ['HEB', 'Recherche d’hébergement ou d’établissement'], ['DOM', 'Aide à domicile'], ['PRO', 'Demande de mesure de protection juridique'], ['ADM', 'Papiers d’identité, titre de séjour'], ['BUD', 'Budget, dettes'], ['EMP', 'Emploi, formation'], ['TRA', 'Transport']]),
    logements: liste('LOG', [['LOC', 'Locataire'], ['PRO', 'Propriétaire'], ['FAM', 'Hébergé par la famille ou des proches'], ['ETA', 'Établissement ou foyer'], ['ACC', 'Logement accompagné'], ['URG', 'Hébergement d’urgence'], ['SDF', 'Sans domicile']]),
    ressources: liste('REV', [['SAL', 'Salaire'], ['CHO', 'Allocation chômage'], ['IND', 'Indemnités journalières'], ['INV', 'Pension d’invalidité'], ['RET', 'Retraite'], ['AAH', 'Allocation aux adultes handicapés'], ['RSA', 'Revenu de solidarité active'], ['AUC', 'Aucune ressource']]),
    couvertures: liste('COU', [['OUV', 'Droits ouverts, complémentaire à jour'], ['SAN', 'Droits ouverts, sans complémentaire'], ['REN', 'Droits à renouveler'], ['AUC', 'Aucun droit ouvert'], ['AME', 'Aide médicale de l’État']])
  };
  var LIB_LISTES = { natures: 'Natures de note', demarches: 'Types de démarche', logements: 'Logement', ressources: 'Ressources', couvertures: 'Couverture maladie' };
  // `clos` : démarche terminée ; « écartée » : erreur de patient
  var ETATS = [{ code: 'afaire', libelle: 'À faire' }, { code: 'encours', libelle: 'En cours' }, { code: 'attente', libelle: 'En attente d’une réponse' }, { code: 'aboutie', libelle: 'Aboutie', clos: true }, { code: 'sanssuite', libelle: 'Sans suite', clos: true }, { code: 'ecartee', libelle: 'Écartée (erreur de patient)', clos: true }];
  var PATIENT = T.PATIENT, MOTIFS = T.MOTIFS, CHAMPS_SITUATION = [{ code: 'logement', liste: 'logements', libelle: 'Logement' }, { code: 'ressources', liste: 'ressources', libelle: 'Ressources' }, { code: 'couverture', liste: 'couvertures', libelle: 'Couverture maladie' }, { code: 'entourage', libelle: 'Entourage, aides en place' }, { code: 'projet', libelle: 'Projet, souhaits du patient' }];
  var DEFAUT = { motifRectificatif: true, motifSansSuite: true, alerte: 7 };

  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function etat(code) { return ETATS.filter(function (x) { return x.code === code; })[0] || null; }
  function conf(v) { v = objet(v); return v.tiers === true || v.reserve === true ? { tiers: v.tiers === true, reserve: v.reserve === true } : null; }
  function fonctionActive(config) { var V = (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; return !V || !config || V.actif(config, FONCTION); }

  // ------------------------------------------------------------ Réglages (`config.social` : établissement « * », puis service)
  function options(config, service) {
    var r = objet(config && config.social), l = [objet(r[service]), objet(r['*'])], res = {};
    function premier(k, ok, defaut) { for (var i = 0; i < l.length; i++) if (ok(l[i][k])) return l[i][k]; return defaut; }
    Object.keys(LISTES).forEach(function (k) { res[k] = T.lireCibles(premier(k, function (v) { return T.lireCibles(v).length > 0; }, LISTES[k])); });
    ['motifRectificatif', 'motifSansSuite'].forEach(function (k) { res[k] = premier(k, function (v) { return typeof v === 'boolean'; }, DEFAUT[k]); });
    res.alerte = premier('alerte', function (v) { return Number.isInteger(v) && v >= 0 && v <= 60; }, DEFAUT.alerte);
    return res;
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function lireNote(d) { return { heure: dateHeure(d.heure), nature: texte(d.nature, 120), codeNature: texte(d.codeNature, 40).toUpperCase(), texte: long(d.texte), conf: conf(d.conf) }; }
  function lireDemarche(d) { return { type: texte(d.type, 120), codeType: texte(d.codeType, 40).toUpperCase(), organisme: texte(d.organisme, 120), etat: etat(d.etat) && !etat(d.etat).clos ? d.etat : 'afaire', echeance: date(d.echeance), texte: long(d.texte, 2000) }; }
  function lireSituation(d) { var r = {}; CHAMPS_SITUATION.forEach(function (c) { r[c.code] = c.liste ? texte(d[c.code], 120) : long(d[c.code], 2000); }); return r; }
  function appliquer(st, e) {
    var d = e.data || {}, qui = { le: e.at, par: e.by, nom: texte(d.nom, 80) }, tete = { id: d.id, saisie: e.id, patientId: d.patientId, sejour: d.sejour, service: texte(d.service, 40) }, x;
    if (!d.patientId || !d.sejour) return;
    if (e.type === 'SOCIAL_NOTE') {
      x = lireNote(d);
      if (!d.id || !x.texte || !x.nature || st.notes[d.id]) return;
      st.notes[d.id] = Object.assign(x, tete, qui, { heure: x.heure || local(new Date(e.at).getTime()), rectificatifs: [], ecartee: false });
    } else if (e.type === 'SOCIAL_SITUATION') {
      (st.situations[d.patientId] = st.situations[d.patientId] || []).push(Object.assign(lireSituation(d), { sejour: d.sejour, service: tete.service }, qui));
    } else if (e.type === 'SOCIAL_DEMARCHE') {
      x = lireDemarche(d);
      if (!d.id || !x.type || st.demarches[d.id]) return;
      st.demarches[d.id] = Object.assign(x, tete, qui, { depart: x.etat, suites: [] });
    } else if (e.type === 'SOCIAL_RECTIFICATIF') {
      x = st.notes[d.id];
      if (!x || x.patientId !== d.patientId || (d.saisie && d.saisie !== x.saisie) || (!long(d.texte) && texte(d.motif) !== PATIENT)) return;
      x.rectificatifs.push(Object.assign({ motif: texte(d.motif), texte: long(d.texte) }, qui));
      if (texte(d.motif) === PATIENT) x.ecartee = true;
    } else if (e.type === 'SOCIAL_DEMARCHE_SUIVI') {
      x = st.demarches[d.id];
      if (!x || x.patientId !== d.patientId || (d.saisie && d.saisie !== x.saisie) || !etat(d.etat) || x.etat === 'ecartee') return;
      x.suites.push(Object.assign({ etat: d.etat, echeance: date(d.echeance), texte: long(d.texte, 2000) }, qui));
      x.etat = d.etat; x.echeance = etat(d.etat).clos ? '' : date(d.echeance);
    }
  }
  function reduire(evts) { return N.reduire(evts, { cle: MODULE, etat: function () { return { notes: {}, situations: {}, demarches: {} }; }, appliquer: appliquer }); }

  // ------------------------------------------------------------ Lectures
  function du(o, ids, sejour) { ids = [].concat(ids); return Object.keys(o || {}).map(function (k) { return o[k]; }).filter(function (x) { return ids.indexOf(x.patientId) >= 0 && (!sejour || x.sejour === sejour); }); }
  /** Notes d'un patient (`ids` : sa fiche et celles fusionnées avec elle), les plus récentes d'abord. */
  function notesDe(st, ids, sejour) { return du(st && st.notes, ids, sejour).sort(function (a, b) { return a.heure < b.heure ? 1 : a.heure > b.heure ? -1 : a.le < b.le ? 1 : -1; }); }
  function ouverte(x) { return !etat(x.etat).clos; }
  /** Ouvertes d'abord, par échéance (sans échéance à la fin) ; puis les terminées, les plus récentes d'abord. */
  function ranger(l) {
    function der(x) { return x.suites.length ? x.suites[x.suites.length - 1].le : x.le; }
    return l.slice().sort(function (a, b) {
      if (ouverte(a) !== ouverte(b)) return ouverte(a) ? -1 : 1;
      if (!ouverte(a)) return der(a) < der(b) ? 1 : -1;
      var x = a.echeance || '9999', y = b.echeance || '9999';
      return x < y ? -1 : x > y ? 1 : a.le < b.le ? -1 : 1;
    });
  }
  /** Démarches du séjour, et celles encore ouvertes d'un séjour précédent : une démarche ne s'arrête pas à la sortie. */
  function demarchesDe(st, ids, sejour) { return ranger(du(st && st.demarches, ids).filter(function (x) { return !sejour || x.sejour === sejour || ouverte(x); })); }
  /** 'retard', 'proche' (dans les `alerte` jours) ou '' ; `jour` : date du jour. */
  function echeance(x, jour, alerte) {
    if (!ouverte(x) || !x.echeance) return '';
    if (x.echeance < jour) return 'retard';
    return Math.round((new Date(x.echeance + 'T12:00') - new Date(jour + 'T12:00')) / JOUR) <= alerte ? 'proche' : '';
  }
  /** Dernière situation : { valeurs, derniere, versions, aRevoir (renseignée lors d'un séjour précédent) }. */
  function situation(st, ids, sejour) {
    var v = [];
    [].concat(ids).forEach(function (i) { v = v.concat(((st && st.situations) || {})[i] || []); });
    v.sort(function (a, b) { return a.le < b.le ? 1 : -1; });
    return { valeurs: v[0] || lireSituation({}), derniere: v[0] || null, versions: v, aRevoir: !!v[0] && v[0].sejour !== sejour };
  }

  // ------------------------------------------------------------ Droits et contrôles
  function peut(type, roles, config) { return D.peut(roles, type, config); }
  /** Lecture d'un texte « réservé au service social » : son auteur, ou un rôle qui écrit les notes. */
  function litReserve(x, agent, roles, config) { return !(x.conf && x.conf.reserve) || x.par === agent || peut('SOCIAL_NOTE', roles, config); }
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = (ctx && ctx.compte) || {}, st = (ctx && ctx.etat) || reduire([]), t = (ctx && ctx.maintenant) || Date.now(), o = options(cfg, d.service), x;
    if (!fonctionActive(cfg)) throw new Error('Suivi social : fonction désactivée par l’établissement (onglet « Validations »).');
    if (!peut(type, c.roles, cfg)) throw new Error(TYPES_NOTE.indexOf(type) >= 0 ? 'Cette saisie est réservée au service social.' : 'Votre rôle ne permet pas de suivre les démarches sociales.');
    if (!d.patientId || !d.sejour || !d.service) throw new Error('Patient ou séjour manquant.');
    if (d.echeance && !date(d.echeance)) throw new Error('L’échéance n’est pas une date valide.');
    if (type === 'SOCIAL_NOTE') {
      x = lireNote(d);
      if (!d.id || st.notes[d.id]) throw new Error('Note déjà enregistrée.');
      if (!x.nature) throw new Error('Choisissez la nature de la note.');
      if (!x.texte) throw new Error('Écrivez la note.');
      if (!x.heure) throw new Error('Indiquez la date et l’heure.');
      if (x.heure > local(t + MIN)) throw new Error('L’heure ne peut pas être à venir.');
      if (x.heure < local(t - 30 * JOUR)) throw new Error('La saisie remonte à plus de 30 jours : vérifiez la date.');
    } else if (type === 'SOCIAL_RECTIFICATIF') {
      x = st.notes[d.id];
      if (!x || x.saisie !== d.saisie || x.patientId !== d.patientId) throw new Error('Note introuvable.');
      if (x.ecartee) throw new Error('Cette note a été écartée (erreur de patient).');
      if (texte(d.motif) === PATIENT) return;
      if (x.par !== c.id) throw new Error('Seul l’auteur rectifie sa note ; écrivez une nouvelle note.');
      if (o.motifRectificatif && !texte(d.motif)) throw new Error('Indiquez le motif du rectificatif.');
      if (!long(d.texte)) throw new Error('Écrivez ce qu’il fallait lire.');
    } else if (type === 'SOCIAL_SITUATION') {
      x = lireSituation(d);
      if (!CHAMPS_SITUATION.some(function (y) { return x[y.code]; }) && !((st.situations[d.patientId] || []).length)) throw new Error('Renseignez au moins un élément de la situation.');
    } else if (type === 'SOCIAL_DEMARCHE') {
      if (!d.id || st.demarches[d.id]) throw new Error('Démarche déjà enregistrée.');
      if (!lireDemarche(d).type) throw new Error('Choisissez le type de démarche.');
      if (!etat(d.etat) || etat(d.etat).clos) throw new Error('Une nouvelle démarche est à faire, en cours ou en attente.');
    } else if (type === 'SOCIAL_DEMARCHE_SUIVI') {
      x = st.demarches[d.id];
      if (!x || x.saisie !== d.saisie || x.patientId !== d.patientId) throw new Error('Démarche introuvable.');
      if (x.etat === 'ecartee') throw new Error('Cette démarche a été écartée (erreur de patient).');
      if (!etat(d.etat)) throw new Error('Choisissez l’état de la démarche.');
      if (d.etat === 'sanssuite' && o.motifSansSuite && !long(d.texte)) throw new Error('Indiquez pourquoi la démarche reste sans suite.');
      if (d.etat === x.etat && !long(d.texte) && date(d.echeance) === x.echeance) throw new Error('Rien n’a changé : modifiez l’état, l’échéance, ou écrivez une précision.');
    }
  }

  // ------------------------------------------------------------ Fournitures
  /** Ce qui a été saisi pendant un incident (module Secours) : `o` = { service, debut (heure locale), fin (date ISO ou '') }. */
  function aReprendre(st, o) {
    var de = new Date(o.debut).toISOString(), a = o.fin || '9999', finLocale = o.fin ? local(new Date(o.fin).getTime()) : '9999', r = [];
    function dans(x) { return (x.le >= de && x.le <= a) || (!!x.heure && x.heure >= o.debut && x.heure <= finLocale); }
    // Écarté pendant l'incident : rien à reporter ; après son arrêt, la ligne reste avec sa mention
    function ecarte(x) { return !!x && !(o.fin && x.le > o.fin); }
    function ligne(x, id, type, libelle, detail) { r.push({ id: id, patientId: x.patientId, qui: 'soin', type: type, groupe: false, libelle: libelle, detail: detail, heure: x.heure || local(new Date(x.le).getTime()), le: x.le, par: x.par, nom: x.nom }); }
    Object.keys((st && st.notes) || {}).forEach(function (k) {
      var x = st.notes[k];
      if (x.service !== o.service || ecarte(x.rectificatifs.filter(function (y) { return y.motif === PATIENT; })[0]) || !(dans(x) || x.rectificatifs.some(dans))) return;
      // Le texte réservé ne quitte jamais le module : seul son auteur, ou un collègue du service social, peut le reporter
      ligne(x, 'soc:' + x.id + ':' + x.rectificatifs.length, 'Suivi social', x.nature + (x.ecartee ? ' (écartée depuis : erreur de patient)' : ''), x.conf && x.conf.reserve ? '[Réservé au service social : texte à lire dans Suivi social et à ressaisir par le service social]' : (x.conf ? '[donnée de tiers] ' : '') + x.texte + x.rectificatifs.map(function (y) { return y.texte ? ' · Rectificatif : ' + y.texte : ''; }).join(''));
    });
    Object.keys((st && st.situations) || {}).forEach(function (p) {
      st.situations[p].filter(function (x) { return x.service === o.service && dans(x); }).slice(-1).forEach(function (x) {
        ligne(Object.assign({}, x, { patientId: p }), 'sit:' + p + ':' + x.le, 'Situation sociale', 'Situation sociale', CHAMPS_SITUATION.filter(function (c) { return x[c.code]; }).map(function (c) { return c.libelle + ' : ' + x[c.code]; }).join(' · '));
      });
    });
    Object.keys((st && st.demarches) || {}).forEach(function (k) {
      var x = st.demarches[k];
      if (x.service !== o.service || ecarte(x.suites.filter(function (y) { return y.etat === 'ecartee'; })[0]) || !(dans(x) || x.suites.some(dans))) return;
      ligne(x, 'dem:' + x.id + ':' + x.suites.length, 'Démarche sociale', x.type + ' : ' + etat(x.etat).libelle.toLowerCase(), [x.organisme, x.texte].concat(x.suites.map(function (y) { return y.texte; }), [x.echeance && 'Échéance le ' + x.echeance.split('-').reverse().join('/')]).filter(Boolean).join(' · '));
    });
    return r;
  }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'social.consulter', libelle: 'Lire le suivi social (sauf les textes réservés au service social)', types: [LECTURE] },
    { code: 'social.demarches', libelle: 'Créer et suivre les démarches sociales', types: [LECTURE].concat(TYPES_DEMARCHE) },
    { code: 'social.ecrire', libelle: 'Écrire les notes et la situation sociale, lire les textes réservés (rôle « Assistant(e) de service social » à créer dans Rôles et accès)', types: [LECTURE].concat(TYPES) }
  ];
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: [], rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: [LECTURE], CADRE: [LECTURE].concat(TYPES_DEMARCHE), MEDECIN: [LECTURE], MEDECIN_CHEF_SERVICE: [LECTURE], MEDECIN_CHEF_POLE: [LECTURE] },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: MODULE, rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.social : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) { var sv = e && e.data && e.data.service; return sv ? [sv] : []; }
  var contrat = {
    id: MODULE,
    libelle: 'Suivi social',
    version: '0.1.0',
    dessin: ['M4 11l8-7 8 7', 'M6 10v10h12V10', 'M12 17l-2.5-2.5a1.6 1.6 0 0 1 2.5-2 1.6 1.6 0 0 1 2.5 2z'], theme: 'soins',
    groupes: [{ groupe: 'patient', rang: 4, libelle: 'Suivi social', onglets: ['patient', 'journal'] }, { groupe: 'unite', rang: 5, libelle: 'Démarches sociales', onglets: ['service'] }],
    icone: 'SO',
    acces: ACCES,
    droits: D,
    clesBrisDeGlace: true,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, services: cibles, reduire: reduire, controler: controler, sansAnnulation: TYPES },
    reglages: { defaut: {}, groupes: [], exclus: [], cadre: { social: T.controlerReglage } },
    vues: { onglets: [{ code: 'patient', libelle: 'Suivi social' }, { code: 'service', libelle: 'Démarches du service' }] },
    avis: [{ code: FONCTION, libelle: 'Suivi social : notes, situation et démarches', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins'], masquerModule: true,
      description: 'Données sociales rattachées au séjour : notes de l’assistant(e) de service social, logement, ressources, couverture maladie, entourage, démarches et échéances. Accès réglé par rôle, avec les limites communes (patients présents, bris de glace) ; aides-soignants et secrétaires sans accès par défaut. L’assistant(e) de service social est tenu(e) au secret professionnel : il ou elle peut réserver un texte au service social. Ce texte est masqué à l’écran des autres agents, administrateur compris, sans chiffrement distinct. Une information venant d’un tiers est marquée et exclue de l’export du droit d’accès. Le dossier patient informatisé reste la référence. Désactivé : module masqué, données conservées.',
      ou: 'Administration → Suivi social ; Rôles et accès' }],
    migrations: [],
    fournitures: [{ nom: 'social.aReprendre', version: 1, niveau: 'clinique', acces: [LECTURE], publication: false, libelle: 'Notes et démarches sociales à reporter dans le DPI après un incident', champs: ['id', 'patientId', 'qui', 'type', 'groupe', 'libelle', 'detail', 'heure', 'le', 'par', 'nom'], lire: aReprendre }],
    besoins: []
  };
  registre.declarer(contrat);
  return { contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, LECTURE: LECTURE, FONCTION: FONCTION, LISTES: LISTES, LIB_LISTES: LIB_LISTES, ETATS: ETATS, CHAMPS_SITUATION: CHAMPS_SITUATION, MOTIFS: MOTIFS, PATIENT: PATIENT, DEFAUT: DEFAUT,
    options: options, fonctionActive: fonctionActive, reduire: reduire, notesDe: notesDe, demarchesDe: demarchesDe, ranger: ranger, ouverte: ouverte, etat: etat, echeance: echeance, situation: situation, peut: peut, litReserve: litReserve, controler: controler, aReprendre: aReprendre };
});
