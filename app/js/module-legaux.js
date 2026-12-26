// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Documents légaux — contrat et logique (0.164.0, demande du porteur du 25 décembre 2026, maquette validée le même jour).
 *
 * Documents légaux des soins psychiatriques sans consentement (certificats, décisions, saisines, programmes de soins) et de
 * l'isolement et de la contention. Tessera calcule quand chaque document est attendu, le prépare (la secrétaire complète
 * avant la signature), garde la signature et l'envoi. Il n'envoie rien lui-même.
 *
 * - Échéances : calculées, jamais saisies, à partir du mode de soins daté de la fiche du patient, des documents signés et
 *   des mesures d'Isocont (`isocont.suiviJuge`, dont les règles ne sont pas refaites ici).
 *     24 h et 72 h : d'heure à heure, l'heure de l'examen étant obligatoire (Cass. 1re civ., 26 octobre 2022, n° 20-22.827) ;
 *     mensuel, demande d'un tiers ou péril imminent : trois derniers jours de chaque période d'un mois (L. 3212-7), comptée
 *     depuis la décision de maintien ou l'admission (réglage) ;
 *     mensuel, décision du préfet : même quantième du mois suivant, sans report (Cass. 1re civ., 21 novembre 2018, n° 17-21.184) ;
 *     juge : saisine à 8 jours, décision à 12 jours, puis tous les 6 mois avec saisine 15 jours avant (L. 3211-12-1) ;
 *     expertise ordonnée avant la fin de ce délai : prolongé jusqu'à 14 jours au plus après l'ordonnance (0.166.0).
 * - Saisies : préparation (`LEGAUX_DOC`), signature d'un médecin (`LEGAUX_SIGNATURE`) ou du directeur (`LEGAUX_DECISION`),
 *   signature sur papier notée (`LEGAUX_PAPIER`), envoi (`LEGAUX_ENVOI`), pièce reçue, faite hors de Tessera ou sans objet
 *   (`LEGAUX_FAIT`, qui porte aussi l'expertise ordonnée par le juge), renseignements de la mesure (`LEGAUX_SUIVI`), remplacement (`LEGAUX_ANNULATION`).
 *   Un document signé ne se modifie plus : sa signature en garde le contenu ; une erreur se corrige par un nouveau document.
 * - Ordre : le psychiatre signe avant le directeur (avis motivé avant la saisine, certificat avant le maintien).
 * - Le préfet ne reçoit jamais de certificat pour les soins à la demande d'un tiers ou en péril imminent (Cons. const.,
 *   23 juillet 2026, n° 2026-906 DC). L'information du préfet créée par la loi du 27 juillet 2026 est un réglage, désactivé.
 * Fonction « documents-legaux » de l'onglet Validations, livrée désactivée. Le dossier patient reste la référence.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./noyau-journal.js'), require('./droits.js'), require('./model.js'), require('./modules.js'), require('./module-transmissions.js'), require('./remplissage.js'), require('./legaux-textes.js'));
  else (root.SIC = root.SIC || {}).legaux = factory(root.SIC.noyauJournal, root.SIC.droits, root.SIC.model, root.SIC.modules, root.SIC.transmissionsCiblees, root.SIC.remplissage, root.SIC.legauxTextes);
})(typeof self !== 'undefined' ? self : this, function (N, Droits, M, registre, T, RP, X) {
  'use strict';

  var MODULE = 'legaux', FONCTION = 'documents-legaux', LECTURE = 'LEGAUX_LECTURE';
  var PREPARER = ['LEGAUX_DOC', 'LEGAUX_PAPIER', 'LEGAUX_ENVOI', 'LEGAUX_FAIT', 'LEGAUX_SUIVI', 'LEGAUX_ANNULATION'], TYPES = PREPARER.concat(['LEGAUX_SIGNATURE', 'LEGAUX_DECISION']);
  var HEURE = 36e5, JOUR = 24 * HEURE, TY = X.TYPES, texte = T.texte, local = T.local;
  var QUALITES = [{ code: 'psychiatre', libelle: 'Psychiatre' }, { code: 'medecin', libelle: 'Autre médecin' }, { code: 'interne', libelle: 'Interne' }, { code: 'padhue', libelle: 'Médecin à diplôme hors Union européenne (PADHUE)' }];
  var QUI = [{ code: 'contre', libelle: 'Tout médecin, avec contreseing d’un psychiatre s’il ne l’est pas' }, { code: 'rpps', libelle: 'Psychiatre seulement (numéro RPPS)' }, { code: 'tous', libelle: 'Tout médecin, interne compris' }];
  var OU = [{ code: 'deux', libelle: 'Sur papier ou dans Tessera' }, { code: 'tessera', libelle: 'Dans Tessera seulement' }, { code: 'papier', libelle: 'Sur papier seulement' }];
  var DEFAUT = { portee: 'tout', mois: 'maintien', avance: 2, prefet: false, certSaisine: true, decompte: true, unPdf: true, sansDelai: 4 };
  // Pièce que le psychiatre signe avant le directeur : même suffixe de clé
  var AVANT = { req: 'avis', isais: 'icert' };
  var EXPERTISE = 14;        // jours, au plus, à compter de l'ordonnance (art. L. 3211-12-1, I)
  var MARGE = 3 * JOUR;      // saisies d'une même mesure dont l'heure d'admission a été corrigée entre-temps
  var HORIZON = 60 * JOUR;   // au-delà, une échéance n'est montrée que dans le parcours du patient
  var TIERS_FAIT = ['INFORME', 'PAS_DE_TIERS', 'REFUS_PATIENT', 'AUTRE'];

  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function long(v, n) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, n || 6000); }
  function trouver(l, code) { return l.filter(function (x) { return x.code === code; })[0] || null; }
  function dateHeure(v) { v = String(v || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(v)) v += 'T00:00'; return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) && !isNaN(new Date(v)) && local(new Date(v).getTime()) === v ? v : ''; }
  function ms(v) { v = dateHeure(v); return v ? new Date(v).getTime() : null; }
  function fonctionActive(config) { var V = (typeof self !== 'undefined' && self.SIC && self.SIC.validations) || null; return !V || !config || V.actif(config, FONCTION); }

  // ------------------------------------------------------------ Dates
  function jours(t, n) { var a = new Date(t); return new Date(a.getFullYear(), a.getMonth(), a.getDate() + n).getTime(); }
  /** Même quantième `n` mois plus tard (dernier jour du mois s'il n'existe pas), à minuit. */
  function mois(t, n) { var a = new Date(t), b = new Date(a.getFullYear(), a.getMonth() + n, 1), der = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate(); return new Date(b.getFullYear(), b.getMonth(), Math.min(a.getDate(), der)).getTime(); }
  /** Dernière minute du jour. */
  function fin(t) { return jours(t, 1) - 60000; }
  /** L'échéance porte-t-elle une heure (sinon : fin du jour) ? */
  function aHeure(t) { var d = new Date(t); return d.getHours() !== 23 || d.getMinutes() !== 59; }
  function deux(n) { return String(n).padStart(2, '0'); }
  function fr(t) { var d = new Date(t); return deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function frH(t) { var d = new Date(t); return fr(t) + ' à ' + d.getHours() + ' h' + (d.getMinutes() ? ' ' + deux(d.getMinutes()) : ''); }

  // ------------------------------------------------------------ Réglages (`config.legaux` : établissement « * », puis service)
  function lireDestinataire(x) { x = objet(x); var l = texte(x.l, 120); return l ? { l: l, svc: texte(x.svc, 160), adr: long(x.adr, 400), mail: texte(x.mail, 160), moyen: X.MOYENS.indexOf(x.moyen) >= 0 ? x.moyen : 'Courrier' } : null; }
  function options(config, service) {
    var r = objet(config && config.legaux), l = [objet(r[service]), objet(r['*'])], res = {};
    function premier(k, ok, defaut) { for (var i = 0; i < l.length; i++) if (ok(l[i][k])) return l[i][k]; return defaut; }
    /** Réglage par document : celui du service, sinon celui de l'établissement. */
    function parCle(k, lire) { var o = {}; [1, 0].forEach(function (i) { var v = objet(l[i][k]); Object.keys(v).forEach(function (c) { var y = lire(v[c], c); if (y !== undefined) o[c] = y; }); }); return o; }
    res.portee = premier('portee', function (v) { return v === 'tout' || v === 'iso'; }, DEFAUT.portee);
    res.mois = premier('mois', function (v) { return v === 'maintien' || v === 'admission'; }, DEFAUT.mois);
    res.avance = premier('avance', function (v) { return Number.isInteger(v) && v >= 0 && v <= 15; }, DEFAUT.avance);
    res.sansDelai = premier('sansDelai', function (v) { return Number.isInteger(v) && v >= 1 && v <= 48; }, DEFAUT.sansDelai);
    ['prefet', 'certSaisine', 'decompte', 'unPdf'].forEach(function (k) { res[k] = premier(k, function (v) { return typeof v === 'boolean'; }, DEFAUT[k]); });
    res.off = parCle('off', function (v, c) { return TY[c] && typeof v === 'boolean' ? v : undefined; });
    res.qui = parCle('qui', function (v, c) { return TY[c] && TY[c].sig === 'med' && trouver(QUI, v) ? v : undefined; });
    res.ou = parCle('ou', function (v, c) { return TY[c] && TY[c].sig && trouver(OU, v) ? v : undefined; });
    res.destinataires = {}; Object.keys(X.DESTINATAIRES).forEach(function (k) { res.destinataires[k] = lireDestinataire(X.DESTINATAIRES[k]); });
    Object.assign(res.destinataires, parCle('destinataires', function (v, c) { return /^[a-z0-9-]{1,30}$/.test(c) ? lireDestinataire(v) || undefined : undefined; }));
    res.envois = parCle('envois', function (v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : undefined; });
    // Champs et modèles de l'établissement ; '' dans un service revient au modèle fourni
    res.modeles = parCle('modeles', function (v, c) { return TY[c] && typeof v === 'string' ? long(v, 20000) : undefined; });
    res.champs = Object.assign({}, X.A_SAISIR, parCle('champs', function (v) { return v === 'sec' || v === 'med' ? v : undefined; }));
    res.delegataires = premier('delegataires', function (v) { return Array.isArray(v) && v.length > 0; }, []).map(function (x) { return texte(x, 120); }).filter(Boolean).slice(0, 60);
    return res;
  }
  function reglageQui(op, ty) { return op.qui[ty] || (ty === 'iaud' ? 'tous' : 'contre'); }
  function reglageOu(op, ty) { return op.ou[ty] || 'deux'; }
  function modele(op, ty) { return op.modeles[ty] || X.MODELES[ty] || ''; }
  /** Document produit par ce service ? */
  function suivi(op, ty) { return !op.off[ty] && (op.portee === 'tout' || !!TY[ty].iso) && (ty !== 'icert' || op.certSaisine); }
  /** Le préfet ne peut-il pas recevoir ce document ? `s` : soins sur décision du préfet. '' si rien ne s'y oppose. */
  function interdit(op, ty, s, dest) {
    if (dest !== 'pref' || s) return '';
    if (TY[ty].sig === 'med') return 'secret';
    return TY[ty].nouveau && !op.prefet ? 'reglage' : '';
  }
  function proposes(op, ty, s) { return X.proposes(ty, s).filter(function (x) { return !interdit(op, ty, s, x); }); }
  /** Destinataires d'un document : réglage du service, puis ajouts et retraits propres au document (`d` : { plus, moins }). */
  function destinataires(op, ty, mode, d) {
    var s = estPrefet(mode), l = (op.envois[ty + '|' + (s ? 's' : 'n')] || proposes(op, ty, s)).concat((d && d.plus) || []), moins = (d && d.moins) || [];
    return l.filter(function (x, i) { return op.destinataires[x] && l.indexOf(x) === i && moins.indexOf(x) < 0 && !interdit(op, ty, s, x) && !(x === 'tiers' && mode === 'SPI'); });
  }

  // ------------------------------------------------------------ Reconstitution de l'état
  function lireTextes(x) { var r = {}; x = objet(x); Object.keys(x).slice(0, 60).forEach(function (k) { var v = long(x[k]); if (v) r[texte(k, 120)] = v; }); return r; }
  function lireIds(l) { return (Array.isArray(l) ? l : []).map(function (x) { return texte(x, 40); }).filter(Boolean).slice(0, 40); }
  function lireQualite(q) { return q === 'directeur' || trouver(QUALITES, q) ? q : ''; }
  function appliquer(st, e) {
    var d = e.data || {}, qui = { le: e.at, par: e.by, nom: texte(d.nom, 80) }, x;
    if (!d.patientId) return;
    if (e.type === 'LEGAUX_SUIVI') {
      var r = objet(d.reprise);
      (st.suivis[d.patientId] = st.suivis[d.patientId] || []).push(Object.assign({ adm: +d.adm || 0, admission: dateHeure(d.admission), certificateur: texte(d.certificateur, 80), demandeur: { nom: texte(objet(d.demandeur).nom, 120), lien: texte(objet(d.demandeur).lien, 80), contact: long(objet(d.demandeur).contact, 300) },
        reprise: r.au ? { au: dateHeure(r.au), maintien: dateHeure(r.maintien), examen: dateHeure(r.examen), juge: dateHeure(r.juge), arrete: dateHeure(r.arrete), forme: r.forme === 'PS' ? 'PS' : 'HC' } : null }, qui));
      return;
    }
    if (e.type === 'LEGAUX_FAIT' && d.etat === 'expertise') {
      // Rangée à part : la décision du juge reste attendue
      if (!d.cle || d.ty !== 'juge' || !dateHeure(d.date)) return;
      st.expertises[e.id] = Object.assign({ id: e.id, patientId: d.patientId, adm: +d.adm || 0, cle: texte(d.cle, 200), ty: 'juge', date: dateHeure(d.date), limite: dateHeure(d.limite), motif: texte(d.motif, 300), annule: null }, qui);
      return;
    }
    if (e.type === 'LEGAUX_FAIT') {
      if (!d.cle || !TY[d.ty] || ['fait', 'sansobjet'].indexOf(d.etat) < 0) return;
      st.faits[e.id] = Object.assign({ id: e.id, patientId: d.patientId, adm: +d.adm || 0, cle: texte(d.cle, 200), ty: d.ty, etat: d.etat, date: dateHeure(d.date), auteur: texte(d.auteur, 80), motif: texte(d.motif, 300), sens: d.sens === 'mainlevee' ? 'mainlevee' : 'maintien', annule: null }, qui);
      return;
    }
    if (e.type === 'LEGAUX_ANNULATION') {
      x = st.docs[d.doc] || st.faits[d.fait] || st.expertises[d.fait];
      if (x && x.patientId === d.patientId && !x.annule) x.annule = Object.assign({ motif: texte(d.motif, 300) }, qui);
      return;
    }
    if (!d.doc) return;
    x = st.docs[d.doc];
    if (e.type === 'LEGAUX_DOC') {
      if (!TY[d.ty] || !d.cle) return;
      if (!x) x = st.docs[d.doc] = { id: d.doc, patientId: d.patientId, adm: +d.adm || 0, cle: texte(d.cle, 200), ty: d.ty, mode: texte(d.mode, 20), service: texte(d.service, 40), cree: e.at, versions: 0, signature: null, contreseing: null, envoi: null, annule: null };
      if (x.patientId !== d.patientId || x.signature || x.annule) return;   // signé : le contenu ne change plus
      Object.assign(x, { version: e.id, versions: x.versions + 1, modifie: qui, ref: texte(d.ref, 80), note: long(d.note, 500), textes: lireTextes(d.textes), champs: lireTextes(d.champs), dictee: d.dictee === true, etape: d.etape === 'sign' ? 'sign' : 'prep', prevue: dateHeure(d.prevue), plus: lireIds(d.plus), moins: lireIds(d.moins) });
      return;
    }
    if (!x || x.patientId !== d.patientId || x.annule) return;
    if (e.type === 'LEGAUX_ENVOI') {
      if (!pret(x) || x.envoi) return;
      x.envoi = Object.assign({ date: dateHeure(d.date), destinataires: (Array.isArray(d.destinataires) ? d.destinataires : []).slice(0, 40).map(function (y) { y = objet(y); return { l: texte(y.l, 120), moyen: texte(y.moyen, 60) }; }).filter(function (y) { return y.l; }), depot: texte(d.depot, 120), pieces: (Array.isArray(d.pieces) ? d.pieces : []).map(function (y) { return texte(y, 160); }).filter(Boolean).slice(0, 40), avec: '' }, qui);
      lireIds(d.avec).forEach(function (i) { var y = st.docs[i]; if (y && y.patientId === d.patientId && pret(y) && !y.envoi) y.envoi = Object.assign({}, x.envoi, { pieces: [], avec: x.id }); });
      return;
    }
    // Signature : médecin, directeur, ou sur papier
    var g = Object.assign({ examen: dateHeure(d.examen), signataire: texte(d.signataire, 80), compte: e.type === 'LEGAUX_PAPIER' ? '' : e.by, qualite: lireQualite(d.qualite), papier: e.type === 'LEGAUX_PAPIER' }, qui);
    if (!g.signataire) return;
    if (d.contre === true) { if (x.signature && x.signature.aContresigner && !x.contreseing) x.contreseing = g; return; }
    if (x.signature || !g.examen) return;
    var f = objet(d.fige);
    x.signature = Object.assign(g, { aContresigner: d.aContresigner === true, fige: { modele: long(f.modele, 20000), valeurs: lireTextes(f.valeurs) } });
  }
  function reduire(evts) { return N.reduire(evts, { cle: MODULE, etat: function () { return { docs: {}, faits: {}, suivis: {}, expertises: {} }; }, appliquer: appliquer }); }
  /** Document signé, contreseing compris. */
  function pret(x) { return !!(x && x.signature && (!x.signature.aContresigner || x.contreseing)); }

  // ------------------------------------------------------------ Mesures de soins sans consentement
  function estPrefet(mode) { return /^SDRE/.test(mode || ''); }
  function contrainte(config, mode) { var x = ((config && config.modesHospitalisation) || M.CONFIG_DEFAUT.modesHospitalisation).filter(function (y) { return y.code === mode; })[0]; return !!x && x.contrainte === true; }
  /** Rattache une saisie à la mesure la plus proche : l'heure d'admission a pu être corrigée depuis dans la fiche. */
  function plusProche(l, adm) { var r = null; l.forEach(function (p) { if (!r || Math.abs(p.adm - adm) < Math.abs(r.adm - adm)) r = p; }); return r; }
  /**
   * Mesures d'un patient, de la plus ancienne à la plus récente. Un changement entre demande d'un tiers et péril imminent
   * poursuit la même mesure ; le passage à une décision du préfet, ou l'inverse, en ouvre une autre.
   * { adm (date du mode dans la fiche), debut, fin (null), motifFin, mode, prefet, service, forme, reprise, suivi, levee }.
   */
  function mesures(fiche, st, o) {
    var l = [], cour = null, maintenant = o.maintenant || Date.now();
    (fiche.modes || []).filter(function (x) { return typeof x.date === 'number' && x.date <= maintenant; }).forEach(function (x) {
      var c = contrainte(o.config, x.mode), s = estPrefet(x.mode);
      if (cour && (!c || s !== cour.prefet)) { cour.fin = x.date; cour.motifFin = c ? 'mode' : 'libre'; cour = null; }
      if (!c) return;
      if (cour) cour.mode = x.mode; else l.push(cour = { adm: x.date, debut: x.date, fin: null, motifFin: '', mode: x.mode, prefet: s });
    });
    var ids = o.ids || [fiche.id], docs = tous(st.docs, ids), sejours = fiche.sejours || [], ouvert = sejours.some(function (x) { return !x.sortie; }), dernier = sejours[sejours.length - 1];
    ids.forEach(function (i) { ((st.suivis || {})[i] || []).forEach(function (x) { var p = plusProche(l, x.adm); if (p && (!p.suivi || p.suivi.le < x.le)) p.suivi = x; }); });
    l.forEach(function (p) {
      p.service = fiche.service || ''; p.reprise = p.suivi && p.suivi.reprise;
      if (p.suivi && p.suivi.admission) p.debut = ms(p.suivi.admission);
      var d0 = new Date(p.debut); p.heureConnue = d0.getHours() !== 0 || d0.getMinutes() !== 0 || !!(p.suivi && p.suivi.admission);
      p.docs = docs.filter(function (x) { return !TY[x.ty].iso && plusProche(l, x.adm) === p; });
      p.faits = tous(st.faits, ids).filter(function (x) { return !TY[x.ty].iso && plusProche(l, x.adm) === p; });
      p.expertises = tous(st.expertises, ids).filter(function (x) { return plusProche(l, x.adm) === p; });
      p.forme = p.reprise ? p.reprise.forme : 'HC'; p.formes = [];
      p.docs.filter(function (x) { return (x.ty === 'prog' || x.ty === 'reint') && !x.annule && pret(x); }).sort(function (a, b) { return a.signature.examen < b.signature.examen ? -1 : 1; })
        .forEach(function (x) { p.forme = x.ty === 'prog' ? 'PS' : 'HC'; p.formes.push(x); });
      p.levee = p.docs.filter(function (x) { return x.ty === 'levee' && !x.annule && pret(x); })[0] || null;
      if (p.levee) { p.fin = ms(p.levee.signature.examen); p.motifFin = 'levee'; }
      // Un programme de soins continue après la sortie ; une hospitalisation complète s'arrête avec le séjour
      else if (p.fin === null && !ouvert && dernier && p.forme === 'HC') { p.fin = Math.max(fin(new Date(dernier.sortie + 'T12:00').getTime()), p.debut); p.motifFin = 'sortie'; }
      p.aReprendre = p.fin === null && !p.reprise && maintenant - p.debut > 4 * JOUR && !p.docs.length && !p.faits.length && !p.expertises.length;
    });
    return l;
  }
  function tous(o, ids) { return Object.keys(o || {}).map(function (k) { return o[k]; }).filter(function (x) { return ids.indexOf(x.patientId) >= 0; }); }

  // ------------------------------------------------------------ Échéances
  /**
   * Échéance de la décision du juge quand il a ordonné une expertise : le délai est prolongé jusqu'à 14 jours au plus après
   * l'ordonnance, ou jusqu'à la date qu'il a fixée. Il n'est jamais raccourci ; une ordonnance postérieure au délai ne le
   * prolonge pas. `x` : { date, limite } ; `due` : échéance de départ. Rend { due, prolonge, expl }.
   */
  function prolonger(due, x) {
    var t = ms(x.date), f = fin(x.limite ? ms(x.limite) : jours(t, EXPERTISE)), debut = 'Expertise ordonnée par le juge le ' + fr(t);
    if (t > due) return { due: due, prolonge: false, expl: debut + ', après la fin du délai (' + fr(due) + ') : il n’est pas prolongé.' };
    if (f <= due) return { due: due, prolonge: false, expl: debut + ' : la prolongation se terminerait le ' + fr(f) + ', avant la fin du délai. L’échéance ne change pas.' };
    return { due: f, prolonge: true, expl: debut + ' : le délai, qui finissait le ' + fr(due) + ', est prolongé jusqu’au ' + fr(f) + (x.limite ? ', date fixée par le juge' : ', soit 14 jours après l’ordonnance. C’est un maximum : si le juge a fixé une date plus proche, elle fait foi') + '. L’hospitalisation complète est maintenue jusqu’à sa décision, sauf si les soins sont levés avant.' };
  }
  /**
   * Documents attendus pour une mesure : [{ cle, ty, due (ms, null : sans échéance calculée), ouv, base, expl, dep }].
   * `connu(cle)` : date (ms) d'un document signé, reçu ou fait ailleurs ; undefined s'il reste à faire.
   */
  function attendus(p, o) {
    var L = [], A = p.debut, op = o.op, connu = o.connu, s = p.prefet, R = p.reprise, au = R ? ms(R.au) : 0, k, f, x;
    function a(cle, ty, due, base, expl, plus) {
      // Avant la reprise du suivi, rien n'est réclamé
      if (R && (due === null || due <= au) && connu(cle) === undefined) return;
      L.push(Object.assign({ cle: cle, ty: ty, due: due, base: base, expl: expl }, plus || {}));
    }
    function controle(suffixe, t0, base, saisine, decision, expl) {
      a('avis:' + suffixe, 'avis', saisine, s ? 'remis au préfet, qui saisit le juge' : 'joint à la saisine', 'À signer par le psychiatre avant la saisine, qui part avec cet avis.');
      a((s ? 'reqp:' : 'req:') + suffixe, s ? 'reqp' : 'req', saisine, base[0], expl[0] + (s ? ' La saisine revient ici au préfet ; l’établissement lui fournit l’avis motivé.' : ''), s ? {} : { dep: 'avis:' + suffixe });
      var x = p.expertises.filter(function (y) { return y.cle === 'juge:' + suffixe && !y.annule; }).pop(), r = x && prolonger(decision, x);
      a('juge:' + suffixe, 'juge', r ? r.due : decision, r && r.prolonge ? 'délai prolongé, expertise ordonnée le ' + fr(ms(x.date)) : base[1], (r ? r.expl + ' ' : '') + expl[1], r ? { expertise: x, initiale: decision } : {});
    }
    if (p.fin !== null) {
      // Mesure terminée : il ne reste que l'information de la levée
      if (!s && p.motifFin !== 'sortie' && p.motifFin !== 'mode' && (p.levee || o.maintenant - p.fin < 7 * JOUR)) a('linfo:' + (p.levee ? p.levee.id : 'mode'), 'linfo', p.fin + 24 * HEURE, '24 h après la levée', (p.levee ? 'Certificat de levée du ' : 'Passage en soins libres noté dans la fiche du patient le ') + frH(p.fin) + '. Le préfet, la commission et la personne ayant demandé les soins sont informés dans les 24 heures.');
      formes();
      return L;
    }
    if (s) a('arra', 'arra', null, 'à l’admission', 'Arrêté pris par le préfet : l’établissement en garde la copie.');
    else a('adm', 'adm', null, 'à l’admission', 'La décision d’admission est prise par le directeur au vu de la demande et des certificats.');
    a('notif', 'notif', fin(A + JOUR), 'dès que son état le permet', 'La loi ne fixe pas d’heure : le patient est informé le plus rapidement possible. Tessera propose le lendemain de l’admission.');
    a('c24', 'c24', A + 24 * HEURE, '24 h après l’admission', 'Admission le ' + frH(A) + ', plus 24 heures. Le délai se compte d’heure à heure : l’heure de l’examen figure sur le certificat.');
    a('c72', 'c72', A + 72 * HEURE, '72 h après l’admission', 'Admission le ' + frH(A) + ', plus 72 heures, d’heure à heure.');
    if (!s) a('maint:0', 'maint', A + 72 * HEURE, 'après le certificat des 72 heures', 'Décision du directeur, au vu des certificats des 24 et 72 heures.', { dep: 'c72' });
    // Certificats mensuels
    if (s) {
      x = R && R.examen ? ms(R.examen) : null;
      // Suivi repris sans la date du dernier examen : prochain quantième de l'admission
      var saut = 1; while (R && !x && fin(mois(A, saut)) <= au) saut++;
      for (k = 1; k < 400; k++) {
        f = fin(x ? mois(x, 1) : mois(A, saut));
        a('mens:' + k, 'mens', f, x ? 'dans le mois suivant l’examen' : 'dans le mois suivant l’admission', 'Délai compté du lendemain ' + (x ? 'du dernier examen, fait le ' + frH(x) : 'de l’admission') + ', jusqu’au même jour du mois suivant, soit le ' + fr(f) + ', sans report un dimanche ou un jour férié.');
        if (connu('mens:' + k) === undefined) break;
        x = connu('mens:' + k) || x;
      }
      // Arrêtés du préfet : un mois, puis trois, puis six au plus
      for (k = 0; k < 60; k++) {
        f = fin(mois(A, k ? 4 + 6 * (k - 1) : 1));
        if (R && f <= au && connu('arrete:' + k) === undefined) continue;
        a('arrete:' + k, 'arrete', f, k === 0 ? 'fin du premier mois' : k === 1 ? 'après trois mois de plus' : 'après six mois de plus', 'Le préfet peut maintenir la mesure pour un mois, puis trois, puis six au plus. Sans arrêté à cette date, elle est levée : vérifiez la durée écrite sur le dernier arrêté.');
        if (connu('arrete:' + k) === undefined) break;
      }
    } else {
      var m0 = connu('maint:0') || (R && R.maintien ? ms(R.maintien) : null), dep = op.mois === 'admission' ? A : m0 || A + 72 * HEURE;
      for (k = 1; k < 400; k++) {
        f = mois(dep, k);
        if (R && fin(f) <= au && connu('mens:' + k) === undefined) continue;
        a('mens:' + k, 'mens', fin(f), 'du ' + fr(jours(f, -2)) + ' au ' + fr(f), 'Mois compté depuis ' + (op.mois === 'admission' ? 'l’admission' : 'la décision de maintien') + ' du ' + fr(dep) + (op.mois === 'maintien' && !m0 ? ' (date estimée : la décision n’est pas encore signée)' : '') + ' : il se termine le ' + fr(f) + '. Certificat à établir dans les trois derniers jours, week-ends et jours fériés compris.', { ouv: jours(f, -2) });
        a('maint:' + k, 'maint', fin(f), 'après le certificat mensuel', 'Décision du directeur pour le mois suivant, prise au vu du certificat mensuel.', { ouv: jours(f, -2), dep: 'mens:' + k });
        // Un mois manqué reste affiché, et le suivant avec lui
        if (fin(f) >= o.maintenant && (connu('mens:' + k) === undefined || connu('maint:' + k) === undefined)) break;
      }
      for (k = 1; k < 60; k++) {
        f = fin(mois(A, 12 * k));
        if (R && f <= au && connu('college:' + k) === undefined) continue;
        a('college:' + k, 'college', f, k > 1 ? k + ' ans après l’admission' : 'un an après l’admission', 'Soins ininterrompus depuis ' + (k > 1 ? k + ' ans' : 'un an') + ' : évaluation par le collège, renouvelée chaque année.');
        if (connu('college:' + k) === undefined) break;
      }
    }
    // Contrôle du juge : hospitalisation complète seulement ; une réintégration le relance
    var re = p.formes.filter(function (y) { return y.ty === 'reint'; }).pop(), anc = re ? re.id : 'adm', t0 = re ? ms(re.signature.examen) : A, quoi = re ? 'la réintégration' : 'l’admission', J = null, rang = 1;
    if (p.forme === 'HC' && !(R && R.juge && !re)) {
      controle(anc, t0, ['8 jours après ' + quoi, '12 jours après ' + quoi], fin(jours(t0, 8)), fin(jours(t0, 12)), [(re ? 'Réintégration le ' : 'Admission le ') + fr(t0) + ', plus 8 jours. Le juge statue avant le ' + fr(jours(t0, 12)) + '.', 'Sans décision dans ce délai, l’hospitalisation complète est levée.']);
      J = connu('juge:' + anc) || null;
    } else if (p.forme === 'HC') { anc = 'repris'; J = ms(R.juge); }
    while (J && !o.mainlevee('juge:' + (rang > 1 ? anc + ':' + (rang - 1) : anc)) && rang < 60) {
      f = mois(J, 6); x = anc + ':' + rang;
      controle(x, J, ['15 jours avant les 6 mois', '6 mois après la dernière décision'], fin(jours(f, -15)), fin(f), ['Dernière décision du juge le ' + fr(J) + ', plus 6 mois : le ' + fr(f) + '. Saisine au moins 15 jours avant.', 'Sans décision dans ce délai, l’hospitalisation complète est levée.']);
      J = connu('juge:' + x) || null; rang++;
    }
    formes();
    return L;
    /** Changement de forme : information sans délai (demande d'un tiers, péril imminent). */
    function formes() {
      if (s) return;
      p.formes.forEach(function (y) { var t = ms(y.signature.examen); a('forme:' + y.id, 'forme', t + op.sansDelai * HEURE, 'sans délai', 'La loi dit « sans délai ». Tessera propose ' + op.sansDelai + ' heure' + (op.sansDelai > 1 ? 's' : '') + ' après le certificat du ' + frH(t) + '.'); });
    }
  }
  /** Documents attendus pour une mesure d'isolement ou de contention (`m` : élément de `isocont.suiviJuge`). */
  function attendusIso(m, op) {
    var suf = m.mesure + ':' + m.cycle, t = m.type, x = t + (t === 'Contention' ? ' commencée le ' : ' commencé le ') + frH(m.debut) + (m.cycle > 1 ? ', contrôle n° ' + m.cycle : '') + '. Échéance reprise d’Isocont, qui la recalcule si une pause, une fin ou une mesure antérieure est saisie.', L = [];
    function a(ty, e, base, expl, plus) { if (e && typeof e.echeance === 'number') L.push(Object.assign({ cle: ty + ':' + suf, ty: ty, due: e.echeance, base: base, expl: expl, mesure: m }, plus || {})); }
    a('iinfo', m.info, 'information du juge', x, { ailleurs: m.info && m.info.effective });
    a('iproche', m.info, 'avec l’information du juge', x + ' La nuit, l’information peut attendre le matin.', { tiers: m.tiers });
    // Saisine déjà partie : le certificat qui la précédait n'est plus réclamé
    if (!m.saisine || typeof m.saisine.effective !== 'number') a('icert', m.saisine, 'avant la saisine', 'À signer par le psychiatre avant la saisine, qui part avec ce certificat.');
    a('isais', m.saisine, 'saisine du juge', x, Object.assign({ ailleurs: m.saisine && m.saisine.effective }, op.certSaisine && !op.off.icert ? { dep: 'icert:' + suf } : {}));
    if (m.saisine && !(m.decision && typeof m.decision.effective === 'number')) a('iaud', { echeance: (typeof m.saisine.effective === 'number' ? m.saisine.effective : m.saisine.echeance) + 10 * HEURE }, '10 h après la saisine, si le patient veut être entendu', 'Dans les 10 heures qui suivent l’enregistrement de la saisine par le greffe, si le patient demande à être entendu.' + (typeof m.saisine.effective === 'number' ? '' : ' Date estimée tant que la saisine n’est pas partie.'));
    a('ijuge', m.decision, 'décision du juge', x, { ailleurs: m.decision && m.decision.effective });
    return L;
  }

  // ------------------------------------------------------------ Documents d'un patient : attendus et existants
  var STATUTS = { prep: 'À préparer', sign: 'À signer', contre: 'À contresigner', signe: 'Signé, à envoyer', envoye: 'Envoyé', attente: 'En attente', recu: 'Reçu', fait: 'Fait hors de Tessera', sansobjet: 'Sans objet', appel: 'À appeler', rappel: 'À rappeler', note: 'Fait' };
  var FINIS = ['envoye', 'recu', 'fait', 'sansobjet', 'note'];
  /**
   * `o` : { config, maintenant, ids (fiches réunies), isocont (éléments de `isocont.suiviJuge`, null si non lu) }.
   * Rend { mesures, documents }, chaque document : l'attendu, plus { id, ty, libelle, mode, periode, doc, fait, statut, fini,
   * avant (document à signer d'abord), attend (il ne l'est pas encore), niveau, date (faite le) }.
   */
  function documents(fiche, st, o) {
    st = st || reduire([]); o = Object.assign({ maintenant: Date.now() }, o);
    var op = options(o.config, fiche.service), ids = o.ids || [fiche.id], pers = mesures(fiche, st, Object.assign({}, o, { ids: ids })), res = [];
    function actif(l, cle) { var r = null; l.forEach(function (x) { if (x.cle === cle && !x.annule && (!r || (pret(x) && !pret(r)))) r = x; }); return r; }
    function entree(e, docs, faits, p) {
      var t = TY[e.ty], d = t.ext || t.appel ? null : actif(docs, e.cle), f = actif(faits, e.cle), s = '', date = null;
      if (d && d.signature) { s = !pret(d) ? 'contre' : d.envoi ? 'envoye' : 'signe'; date = ms(d.signature.examen); }
      else if (f) { s = f.etat === 'sansobjet' ? 'sansobjet' : t.ext ? 'recu' : 'fait'; date = ms(f.date); }
      else if (typeof e.ailleurs === 'number') { s = t.ext ? 'recu' : 'fait'; date = e.ailleurs; }
      else if (t.appel) { s = !e.tiers ? 'appel' : TIERS_FAIT.indexOf(e.tiers.statut) >= 0 ? 'note' : 'rappel'; if (s === 'note') date = e.tiers.date; }
      else if (t.ext) s = 'attente';
      else s = d && d.etape === 'sign' ? 'sign' : 'prep';
      var mode = p ? p.mode : (pers.filter(function (y) { return y.fin === null; }).pop() || {}).mode || '';
      res.push(Object.assign({}, e, { patientId: fiche.id, libelle: t.l + (e.mesure ? ', ' + e.mesure.type.toLowerCase() : ''), type: t, mode: mode, prefet: estPrefet(mode), periode: p || null, service: (e.mesure && e.mesure.service) || fiche.service, doc: d, fait: f, statut: s, fini: FINIS.indexOf(s) >= 0, date: date }));
    }
    if (op.portee === 'tout') pers.forEach(function (p) {
      function sait(cle) { var d = actif(p.docs, cle), f = actif(p.faits, cle); return pret(d) ? ms(d.signature.examen) : f ? ms(f.date) || 0 : undefined; }
      var l = p.aReprendre ? [] : attendus(p, { op: op, maintenant: o.maintenant, connu: sait, mainlevee: function (cle) { var f = actif(p.faits, cle); return !!f && f.sens === 'mainlevee'; } }), vus = {};
      p.mainlevee = p.faits.some(function (f) { return f.ty === 'juge' && !f.annule && f.sens === 'mainlevee' && !p.formes.some(function (x) { return x.ty === 'reint' && x.signature.examen > f.date; }); });
      l.forEach(function (e) { vus[e.cle] = 1; if (suivi(op, e.ty) || actif(p.docs, e.cle)) entree(e, p.docs, p.faits, p); });
      p.docs.concat(p.faits).filter(function (x) { return !x.annule && !vus[x.cle]; }).forEach(function (x) {
        vus[x.cle] = 1;
        var due = null, base = TY[x.ty].demande ? 'à la demande' : 'document déjà établi', expl = TY[x.ty].demande ? 'Document créé à la demande, sans échéance calculée.' : '';
        if (x.ty === 'sortie' && x.prevue) { due = ms(x.prevue) - (op.prefet && !p.prefet ? 48 * HEURE : 0); base = op.prefet && !p.prefet ? '48 h avant la sortie' : 'avant la sortie'; expl = 'Sortie prévue le ' + frH(ms(x.prevue)) + '.' + (op.prefet && !p.prefet ? ' Le préfet est informé au plus tard 48 heures avant.' : ''); }
        entree({ cle: x.cle, ty: x.ty, due: due, base: base, expl: expl }, p.docs, p.faits, p);
      });
    });
    var isoDocs = tous(st.docs, ids).filter(function (x) { return TY[x.ty].iso; }), isoFaits = tous(st.faits, ids).filter(function (x) { return TY[x.ty].iso; }), iso = {}, lus = {};
    (o.isocont || []).filter(function (m) { return ids.indexOf(m.patientId) >= 0; }).forEach(function (m) {
      lus[m.mesure] = m;
      attendusIso(m, op).forEach(function (e) {
        var x = actif(isoDocs, e.cle);
        // Mesure terminée : ce qui n'était pas encore dû ne l'est plus
        if (typeof m.fin === 'number' && !x && (e.due > m.fin || typeof e.ailleurs === 'number' || e.due < m.fin - 7 * JOUR)) return;
        iso[e.cle] = 1; if (suivi(op, e.ty) || x) entree(e, isoDocs, isoFaits, null);
      });
    });
    isoDocs.concat(isoFaits).filter(function (x) { return !x.annule && !iso[x.cle]; }).forEach(function (x) { iso[x.cle] = 1; entree({ cle: x.cle, ty: x.ty, due: null, base: 'contrôle précédent', expl: '', mesure: lus[x.cle.split(':')[1]] || null }, isoDocs, isoFaits, null); });
    var parCle = {}; res.forEach(function (e) { parCle[(e.periode ? e.periode.adm : '') + '|' + e.cle] = e; });
    res.forEach(function (e) {
      var x = e.dep && parCle[(e.periode ? e.periode.adm : '') + '|' + e.dep];
      if (x) { e.avant = x; e.attend = !e.fini && !(e.doc && e.doc.signature) && !x.fini && x.statut !== 'signe'; }
      var r = e.due === null ? null : e.due - o.maintenant;
      // Signé à temps : seul l'envoi reste à faire ; pour le juge, c'est l'envoi qui tient le délai
      e.niveau = e.statut === 'signe' && !e.type.juge && e.ty !== 'avis' ? 'proche' : e.fini || r === null ? '' : r < 0 ? 'retard' : r < (aHeure(e.due) ? 24 * HEURE : op.avance * JOUR) ? 'proche' : 'ok';
    });
    return { mesures: pers, documents: res, options: op };
  }
  /** Identifiant d'un document : le même pour deux agents qui commencent le même au même moment (`n` : nombre déjà remplacé). */
  function identifiant(patientId, adm, cle, n) {
    var t = [patientId, adm, cle, n].join('|'), a = 0x811c9dc5, b = 0x1000193, i;
    for (i = 0; i < t.length; i++) { a = Math.imul(a ^ t.charCodeAt(i), 0x01000193) >>> 0; b = Math.imul(b ^ t.charCodeAt(i), 0x5bd1e995) >>> 0; }
    return 'DL-' + a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  }
  function ranger(l) { return l.slice().sort(function (a, b) { var x = a.due === null ? 0 : a.due, y = b.due === null ? 0 : b.due; return x - y || a.libelle.localeCompare(b.libelle, 'fr'); }); }

  // ------------------------------------------------------------ Signature : ce qui bloque, ce qui avertit
  function memePersonne(a, b) { return !!a && !!b && RP.cle(a).replace(/^(dr|pr|docteur|professeur)\.? /, '') === RP.cle(b).replace(/^(dr|pr|docteur|professeur)\.? /, ''); }
  /**
   * `c` : { ty, op, maintenant, mode, avant (null, ou { libelle, signe, date }), due, ouv, admisPar, c24Par, dejaSignePar, dictee,
   * vides } ; `g` : { examen, signataire, qualite, papier, contre }. Rend { bloque: [], avertit: [], aContresigner }.
   */
  function verifier(c, g) {
    var b = [], w = [], t = ms(g.examen), med = TY[c.ty].sig === 'med', qui = reglageQui(c.op, c.ty), ou = reglageOu(c.op, c.ty), contre = false;
    if (!texte(g.signataire)) b.push('Indiquez qui signe.');
    if (ou === 'tessera' && g.papier) b.push('Ce document se signe dans Tessera (réglage de l’établissement).');
    if (ou === 'papier' && !g.papier) b.push('Ce document se signe sur papier (réglage de l’établissement).');
    if (g.contre) {
      if (g.qualite !== 'psychiatre') b.push('Le contreseing revient à un psychiatre.');
      if (memePersonne(g.signataire, c.dejaSignePar)) b.push('Le contreseing revient à un autre médecin que le signataire.');
      return { bloque: b, avertit: w, aContresigner: false };
    }
    if (t === null) b.push(med ? 'Indiquez la date et l’heure de l’examen.' : 'Indiquez la date et l’heure de la décision.');
    else {
      if (t > c.maintenant + 60000) b.push('Cette heure n’est pas encore passée.');
      if (c.debut && t < c.debut - JOUR) b.push('Cette date précède le début de la mesure.');
      if (typeof c.due === 'number' && t > c.due) w.push('Après l’échéance (' + (aHeure(c.due) ? frH(c.due) : fr(c.due)) + ') : la signature reste possible, le retard est noté.');
      else if (typeof c.ouv === 'number' && t < c.ouv) w.push('Trop tôt : ce document s’établit à partir du ' + fr(c.ouv) + '. La signature reste possible.');
    }
    if (c.avant) {
      if (!c.avant.signe) b.push('Le psychiatre signe d’abord : ' + c.avant.libelle + '.');
      else if (t !== null && c.avant.date && t < c.avant.date) b.push('Cette heure précède l’examen du psychiatre (' + frH(c.avant.date) + ').');
    }
    if (med) {
      if (!trouver(QUALITES, g.qualite)) b.push('Indiquez la qualité du médecin.');
      else if (g.qualite !== 'psychiatre') {
        if (qui === 'rpps') b.push('Ce document demande un psychiatre (réglage de l’établissement).');
        else if (qui === 'contre') { contre = true; w.push('Le document sera ensuite contresigné par un psychiatre.'); }
      }
      if ((c.ty === 'c24' || c.ty === 'c72') && memePersonne(g.signataire, c.admisPar)) b.push('Ce médecin a établi le certificat d’admission : un autre psychiatre établit ce certificat.');
      if (c.ty === 'c72' && (c.mode === 'SDTU' || c.mode === 'SPI') && memePersonne(g.signataire, c.c24Par)) b.push('En urgence ou en péril imminent, les certificats des 24 et 72 heures sont établis par deux psychiatres différents.');
      if (c.vides && !g.papier) b.push('Une partie médicale est vide : ' + c.vides + '.');
      if (c.dictee && !g.papier) w.push('Texte tapé par la secrétaire : en signant, vous confirmez l’avoir relu.');
    }
    return { bloque: b, avertit: w, aContresigner: contre };
  }
  /** Contexte de signature à partir de l'état seul (contrôle à l'enregistrement). `d` : document. */
  function contexte(st, d, config, maintenant) {
    var op = options(config, d.service), memes = tous(st.docs, [d.patientId]).filter(function (x) { return !x.annule && Math.abs(x.adm - d.adm) < MARGE; }), faits = tous(st.faits, [d.patientId]).filter(function (x) { return !x.annule && Math.abs(x.adm - d.adm) < MARGE; });
    function cherche(cle) { return { d: memes.filter(function (x) { return x.cle === cle && pret(x); })[0], f: faits.filter(function (x) { return x.cle === cle; })[0] }; }
    var i = d.cle.indexOf(':'), suf = i < 0 ? '' : d.cle.slice(i + 1), cle = d.ty === 'maint' ? (suf === '0' ? 'c72' : 'mens:' + suf) : AVANT[d.ty] ? AVANT[d.ty] + ':' + suf : '', avant = null, x;
    var ta = cle ? cle.split(':')[0] : '';
    if (cle && suivi(op, ta)) { x = cherche(cle); avant = { libelle: TY[ta].l.toLowerCase(), signe: !!(x.d || x.f), date: x.d ? ms(x.d.signature.examen) : x.f ? ms(x.f.date) : null }; }
    x = cherche('c24');
    var sv = ((st.suivis || {})[d.patientId] || []).filter(function (y) { return Math.abs(y.adm - d.adm) < MARGE; }).pop();
    return { ty: d.ty, op: op, maintenant: maintenant, mode: d.mode, avant: avant, admisPar: sv ? sv.certificateur : '', c24Par: x.d ? x.d.signature.signataire : x.f ? x.f.auteur : '', dejaSignePar: d.signature ? d.signature.signataire : '', dictee: d.dictee, vides: vides(op, d) };
  }
  /** Rubriques médicales demandées par le modèle et encore vides, en clair. */
  function vides(op, d) {
    var cles = champsDe(modele(op, d.ty)).map(RP.cle), v = Object.assign({}, d.textes, d.champs), rem = {};
    Object.keys(v).forEach(function (k) { rem[RP.cle(k)] = 1; });
    return (TY[d.ty].tx || []).concat(Object.keys(op.champs).filter(function (k) { return op.champs[k] === 'med'; })).filter(function (k) { return cles.indexOf(RP.cle(k)) >= 0 && !rem[RP.cle(k)]; }).join(', ');
  }

  // ------------------------------------------------------------ Modèles : champs et fusion
  var RE = /\{\{\s*([^{}\n]{1,120}?)\s*\}\}/g;
  function champsDe(t) { var l = [], vus = {}; String(t || '').replace(RE, function (_, n) { var k = RP.cle(n); if (!vus[k]) { vus[k] = 1; l.push(n); } return ''; }); return l; }
  /** Nature d'un champ dans un modèle : 'auto', 'med' (rubrique médicale), 'sec' ou 'medetab' (champ de l'établissement), '' (inconnu). */
  function nature(op, ty, nom) {
    var k = RP.cle(nom);
    function a(l) { return l.some(function (x) { return RP.cle(x) === k; }); }
    if (a(TY[ty].tx || [])) return 'med';
    if (a(X.CHAMPS) || a(RP.CHAMPS.map(function (c) { return c.nom; }))) return 'auto';
    var c = Object.keys(op.champs).filter(function (x) { return RP.cle(x) === k; })[0];
    return c ? (op.champs[c] === 'med' ? 'medetab' : 'sec') : '';
  }
  /**
   * Texte d'un modèle Word (contenu rendu par documents-import.js) : seul le texte est repris, la mise en page vient du
   * papier à en-tête de l'établissement. Titre ou ligne centrée en gras : « # » ; ligne en gras : « ## ». Les champs de
   * publipostage de Word («Nom») deviennent des champs de Tessera.
   */
  function depuisWord(contenu) {
    function dit(runs) { return (runs || []).filter(function (x) { return !x.del; }).map(function (x) { return x.x || ''; }).join('').replace(/«\s*([^«»\n]{1,120}?)\s*»/g, '{{$1}}').replace(/_/g, function (c, i, t) { return /\{\{[^{}]*$/.test(t.slice(0, i)) ? ' ' : c; }); }
    function cellule(c) { return Array.isArray(c) ? dit(c) : c && c.runs ? dit(c.runs) : c && c.blocs ? c.blocs.map(function (b) { return dit(b.runs); }).join(' ') : ''; }
    return ((contenu && contenu.blocs) || []).map(function (b) {
      if (b.t === 'table') return (b.lignes || []).map(function (l) { return (l.cellules || l).map(cellule).filter(Boolean).join(' : '); }).join('\n');
      var t = dit(b.runs).trim(), pleins = (b.runs || []).filter(function (x) { return String(x.x || '').trim(); }), gras = pleins.length > 0 && pleins.every(function (x) { return x.g; });
      if (!t) return b.runs ? '' : null;
      return (b.t === 'h1' || (gras && b.al === 'c') ? '# ' : /^h\d/.test(b.t) || gras ? '## ' : b.t === 'li' ? '– ' : '') + t;
    }).filter(function (x) { return x !== null; }).join('\n').replace(/\n{4,}/g, '\n\n\n').trim();
  }
  /** Lignes d'un document rempli : [{ style: 'titre' | 'gras' | '', segs: [{ t, etat: '' | 'rempli' | 'manque' }] }]. `v` : { clé: valeur }. */
  function fusion(t, v) {
    return String(t || '').split('\n').map(function (l) {
      var m = /^(##?)\s+/.exec(l), segs = [], i = 0; if (m) l = l.slice(m[0].length);
      l.replace(RE, function (tout, nom, pos) { if (pos > i) segs.push({ t: l.slice(i, pos), etat: '' }); var x = v[RP.cle(nom)]; segs.push(x ? { t: x, etat: 'rempli' } : { t: '[' + nom + ']', etat: 'manque' }); i = pos + tout.length; return ''; });
      if (i < l.length) segs.push({ t: l.slice(i), etat: '' });
      return { style: m ? (m[1] === '#' ? 'titre' : 'gras') : '', segs: segs };
    });
  }
  /**
   * Valeurs d'un document : `e` (document), `c` : { patient, soins (mesure de soins en cours, pour l'isolement et la contention), service, etablissement, agent, libMode, libMedecin, maintenant, pieces }.
   * Le destinataire est ajouté exemplaire par exemplaire (`avecDestinataire`).
   */
  function valeurs(e, c) {
    var v = RP.valeurs(c), p = e.periode || c.soins, d = e.doc || {}, g = d.signature;
    function mettre(k, x) { if (x) v[RP.cle(k)] = String(x); }
    if (p) { mettre('Mode de soins', c.libMode ? c.libMode(p.mode) : p.mode); mettre('Date et heure d’admission', p.heureConnue ? frH(p.debut) : fr(p.debut)); }
    else mettre('Mode de soins', e.mode && c.libMode ? c.libMode(e.mode) : e.mode);
    if (e.mesure) { mettre('Type de mesure', e.mesure.type.toLowerCase()); mettre('Début de la mesure', frH(e.mesure.debut)); }
    mettre('Échéance', e.due === null ? '' : aHeure(e.due) ? frH(e.due) : fr(e.due)); mettre('Référence', d.ref); mettre('Pièces jointes', (c.pieces || []).map(function (x) { return '– ' + x; }).join('\n'));
    if (e.ty === 'forme' && p) { var x = p.formes.filter(function (y) { return 'forme:' + y.id === e.cle; })[0]; if (x) { mettre('Date du changement', frH(ms(x.signature.examen))); mettre('Nouvelle forme des soins', x.ty === 'prog' ? 'programme de soins' : 'hospitalisation complète'); } }
    if (e.ty === 'linfo' && p && p.fin) mettre('Date du changement', frH(p.fin));
    if (d.prevue) mettre('Date de la sortie', frH(ms(d.prevue)));
    Object.keys(d.textes || {}).forEach(function (k) { mettre(k, d.textes[k]); }); Object.keys(d.champs || {}).forEach(function (k) { mettre(k, d.champs[k]); });
    if (g) signer(v, g, d.contreseing);
    return v;
  }
  function libQualite(q) { return q === 'directeur' ? '' : (trouver(QUALITES, q) || {}).libelle || ''; }
  function signer(v, g, contre) {
    v[RP.cle('Date de l’examen')] = frH(ms(g.examen));
    v[RP.cle('Signataire')] = g.signataire + (g.qualite === 'padhue' ? ', médecin' : libQualite(g.qualite) ? ', ' + libQualite(g.qualite).toLowerCase() : '') + (contre ? ' ; contresigné par ' + contre.signataire + ', psychiatre' : '');
    return v;
  }
  function avecDestinataire(v, x) { var r = Object.assign({}, v); if (x) { r[RP.cle('Destinataire')] = x.l + (x.svc ? '\n' + x.svc : ''); if (x.adr) r[RP.cle('Adresse du destinataire')] = x.adr; else r[RP.cle('Adresse du destinataire')] = ' '; } return r; }

  /** Pièces à joindre à une saisine : [{ libelle, etat: 'pret' | 'manque' | 'dpi' | 'avec' }]. `tout` : documents du patient. */
  function pieces(e, tout, op, o) {
    var l = [], p = e.periode || tout.map(function (x) { return x.periode; }).filter(function (x) { return x && x.fin === null; }).pop();
    function de(cle) { return tout.filter(function (x) { return x.cle === cle && x.periode === p; })[0]; }
    function ok(x) { return !!x && (x.fini ? x.statut !== 'sansobjet' : x.statut === 'signe'); }
    function piece(libelle, x) { l.push({ libelle: libelle, etat: op.portee === 'iso' || !p || p.reprise && !x ? 'dpi' : ok(x) ? 'pret' : 'manque', doc: ok(x) ? x.doc : null }); }
    if (e.type.pieces) {
      piece(p && p.prefet ? 'Arrêté d’admission' : 'Décision d’admission', de(p && p.prefet ? 'arra' : 'adm'));
      piece('Certificat des 24 heures', de('c24')); piece('Certificat des 72 heures', de('c72'));
      if (!p || !p.prefet) piece('Dernière décision de maintien', tout.filter(function (x) { return x.ty === 'maint' && x.periode === p && ok(x); }).pop());
      if (e.avant) l.push({ libelle: e.avant.type.l, etat: ok(e.avant) ? 'pret' : 'manque', doc: ok(e.avant) ? e.avant.doc : null });
    }
    if (e.ty === 'iinfo' || e.ty === 'isais') l.push({ libelle: 'Décompte des heures', etat: o && o.decompte ? 'avec' : 'manque' }, { libelle: 'Décisions motivées successives et réévaluations médicales', etat: 'dpi' });
    return l;
  }

  // ------------------------------------------------------------ Droits et contrôles
  function peut(type, roles, config) { return D.peut(roles, type, config); }
  var REFUS = { LEGAUX_SIGNATURE: 'de signer un document médical', LEGAUX_DECISION: 'de signer pour la direction' };
  function controler(type, d, ctx) {
    var cfg = (ctx && ctx.config) || {}, c = (ctx && ctx.compte) || {}, st = (ctx && ctx.etat) || reduire([]), t = (ctx && ctx.maintenant) || Date.now(), x, op;
    if (!fonctionActive(cfg)) throw new Error('Documents légaux : fonction désactivée par l’établissement (onglet « Validations »).');
    if (!peut(type, c.roles, cfg)) throw new Error('Votre rôle ne permet pas ' + (REFUS[type] || 'de préparer les documents légaux') + '.');
    if (!d.patientId || !d.service) throw new Error('Patient ou service manquant.');
    op = options(cfg, d.service); x = st.docs[d.doc];
    if (type === 'LEGAUX_SUIVI') {
      if (d.admission && (!dateHeure(d.admission) || ms(d.admission) > t)) throw new Error('La date d’admission n’est pas valide.');
      if (d.reprise) ['au', 'maintien', 'examen', 'juge', 'arrete'].forEach(function (k) { if (d.reprise[k] && (!dateHeure(d.reprise[k]) || ms(d.reprise[k]) > t + 60000)) throw new Error('Une date de la reprise n’est pas valide, ou est à venir.'); });
      return;
    }
    if (type === 'LEGAUX_FAIT' && d.etat === 'expertise') {
      if (d.ty !== 'juge' || !/^juge:/.test(d.cle || '')) throw new Error('Document inconnu.');
      if (!dateHeure(d.date) || ms(d.date) > t + 60000) throw new Error('Indiquez la date de l’ordonnance, déjà passée.');
      if (d.limite && (!dateHeure(d.limite) || ms(d.limite) < jours(ms(d.date), 0) || ms(d.limite) > fin(jours(ms(d.date), EXPERTISE)))) throw new Error('La date fixée par le juge se situe dans les 14 jours qui suivent l’ordonnance.');
      if (tous(st.expertises, [d.patientId]).some(function (y) { return y.cle === d.cle && !y.annule && Math.abs(y.adm - (+d.adm || 0)) < MARGE; })) throw new Error('Une expertise est déjà notée pour cette décision : retirez-la d’abord.');
      return;
    }
    if (type === 'LEGAUX_FAIT') {
      if (!TY[d.ty] || !d.cle || ['fait', 'sansobjet'].indexOf(d.etat) < 0) throw new Error('Document inconnu.');
      if (d.etat === 'fait' && (!dateHeure(d.date) || ms(d.date) > t + 60000)) throw new Error('Indiquez la date et l’heure, déjà passées.');
      if (d.etat === 'sansobjet' && !texte(d.motif)) throw new Error('Indiquez pourquoi ce document est sans objet.');
      if (tous(st.docs, [d.patientId]).some(function (y) { return y.cle === d.cle && !y.annule && y.signature && Math.abs(y.adm - (+d.adm || 0)) < MARGE; })) throw new Error('Ce document est déjà signé dans Tessera.');
      return;
    }
    if (type === 'LEGAUX_ANNULATION') {
      x = x || st.faits[d.fait] || st.expertises[d.fait];
      if (!x || x.patientId !== d.patientId || x.annule) throw new Error('Document introuvable, ou déjà remplacé.');
      if (!texte(d.motif)) throw new Error('Indiquez le motif.');
      return;
    }
    if (type === 'LEGAUX_DOC') {
      if (!d.doc || !TY[d.ty] || !TY[d.ty].sig || !d.cle) throw new Error('Document inconnu.');
      if (!x && !suivi(op, d.ty)) throw new Error('Ce document n’est pas suivi dans ce service (réglages).');
      if (x && x.annule) throw new Error('Ce document a été remplacé.');
      if (x && x.signature) throw new Error('Ce document est signé : il ne se modifie plus.');
      if (x && d.version !== x.version) throw new Error('Ce document vient d’être modifié par un autre agent : rouvrez-le pour voir sa version.');
      if (!x && tous(st.docs, [d.patientId]).some(function (y) { return y.cle === d.cle && !y.annule && Math.abs(y.adm - (+d.adm || 0)) < MARGE; })) throw new Error('Ce document est déjà commencé : rouvrez-le.');
      // La partie médicale vient du médecin, ou de la secrétaire sous sa dictée
      if (TY[d.ty].sig === 'med' && !peut('LEGAUX_SIGNATURE', c.roles, cfg) && d.dictee !== true && JSON.stringify(lireTextes(d.textes)) !== JSON.stringify((x && x.textes) || {})) throw new Error('La partie médicale est écrite par le médecin, ou tapée sous sa dictée.');
      if (d.ty === 'sortie' && !dateHeure(d.prevue)) throw new Error('Indiquez la date et l’heure de la sortie.');
      return;
    }
    if (!x || x.patientId !== d.patientId || x.annule) throw new Error('Document introuvable.');
    if (type === 'LEGAUX_ENVOI') {
      if (!pret(x)) throw new Error('Le document se signe avant son envoi.');
      if (x.envoi) throw new Error('L’envoi est déjà noté.');
      if (!dateHeure(d.date) || ms(d.date) > t + 60000) throw new Error('Indiquez la date et l’heure de l’envoi, déjà passées.');
      if (ms(d.date) < ms(x.signature.examen)) throw new Error('L’envoi ne peut pas précéder la signature.');
      if (!Array.isArray(d.destinataires) || !d.destinataires.length) throw new Error('Indiquez au moins un destinataire.');
      return;
    }
    if (d.contre === true ? !x.signature || !x.signature.aContresigner || x.contreseing : !!x.signature) throw new Error(d.contre ? 'Ce document n’attend pas de contreseing.' : 'Ce document est déjà signé.');
    if (!d.contre && d.version !== x.version) throw new Error('Ce document vient d’être modifié par un autre agent : relisez-le avant de signer.');
    if (type !== 'LEGAUX_PAPIER' && (TY[x.ty].sig === 'med') !== (type === 'LEGAUX_SIGNATURE')) throw new Error(TY[x.ty].sig === 'med' ? 'Ce document est signé par un médecin.' : 'Ce document est signé par la direction.');
    var r = verifier(contexte(st, x, cfg, t), { examen: d.examen, signataire: d.signataire, qualite: d.qualite, papier: type === 'LEGAUX_PAPIER', contre: d.contre === true });
    if (r.bloque.length) throw new Error(r.bloque[0]);
    if (!d.contre && r.aContresigner !== (d.aContresigner === true)) throw new Error('Contreseing : relisez les réglages de ce document, puis recommencez.');
  }
  /** Réglage écrit par le cadre : ses services seulement ; un réglage illisible est refusé. */
  function controlerReglage(avant, apres, auteur) { return T.controlerReglage(avant, apres, auteur); }

  // ------------------------------------------------------------ Contrat
  var ACCES = [
    { code: 'legaux.consulter', libelle: 'Consulter les documents légaux et leurs échéances', types: [LECTURE] },
    { code: 'legaux.preparer', libelle: 'Préparer les documents légaux, noter une signature sur papier, un envoi, une pièce reçue', types: [LECTURE].concat(PREPARER) },
    { code: 'legaux.signer', libelle: 'Signer et contresigner les certificats et avis médicaux', types: [LECTURE, 'LEGAUX_DOC', 'LEGAUX_SIGNATURE', 'LEGAUX_ANNULATION'] },
    { code: 'legaux.decider', libelle: 'Signer les décisions et saisines pour la direction (directeur ou délégataire)', types: [LECTURE, 'LEGAUX_DECISION'] }
  ];
  var MEDECIN = [LECTURE, 'LEGAUX_DOC', 'LEGAUX_SIGNATURE', 'LEGAUX_ANNULATION'];
  var D = Droits.creer({
    roles: M.ROLES, rolesDeService: M.ROLES_DE_SERVICE, acces: ACCES, typesAdmin: [], rolesFournis: M.ROLES_FOURNIS,
    droits: { IDE: [LECTURE], SECRETAIRE: [LECTURE].concat(PREPARER), CADRE: [LECTURE].concat(PREPARER), MEDECIN: MEDECIN, MEDECIN_CHEF_SERVICE: MEDECIN, MEDECIN_CHEF_POLE: MEDECIN },
    ongletsMasquables: [], rolesJournalComplet: ['CADRE'], module: MODULE, rolesEncadrement: ['CADRE'],
    lireAcces: function (r) { return r.accesModules ? r.accesModules.legaux : undefined; },
    appartenance: 'acces'
  });
  function cibles(st, e) { var sv = e && e.data && e.data.service; return sv ? [sv] : []; }
  var contrat = {
    id: MODULE,
    libelle: 'Documents légaux',
    version: '0.1.0',
    dessin: ['M6 3h9l4 4v14H6z', 'M15 3v4h4', 'M9 11h7', 'M9 14h4', 'M9 18.5c1-1.5 2-1.5 2.5 0s1.5 1 2.5-.5'], theme: 'soins',
    groupes: [{ groupe: 'unite', rang: 6, libelle: 'Documents légaux', onglets: ['echeances', 'envois'] }, { groupe: 'patient', rang: 5, libelle: 'Documents légaux', onglets: ['patient', 'journal'] }],
    icone: 'DL',
    acces: ACCES,
    droits: D,
    clesBrisDeGlace: true,
    saisies: { types: TYPES, champ: function () { return null; }, cibles: cibles, services: cibles, reduire: reduire, controler: controler, sansAnnulation: TYPES },
    reglages: { defaut: {}, groupes: [], exclus: [], cadre: { legaux: controlerReglage } },
    vues: { onglets: [{ code: 'echeances', libelle: 'Échéances' }, { code: 'patient', libelle: 'Par patient' }, { code: 'envois', libelle: 'Envois' }] },
    avis: [{ code: FONCTION, libelle: 'Documents légaux de psychiatrie : certificats, décisions, saisines, isolement et contention', categorie: 'clinique', interlocuteurs: ['dpo', 'rssi', 'soins', 'juridique'], masquerModule: true,
      description: 'Échéances calculées des documents des soins sans consentement, de l’isolement et de la contention ; documents préparés par le secrétariat, signés dans Tessera ou sur papier, envois notés. Le texte des certificats est une donnée de santé. Une signature dans Tessera est une validation par le compte de l’agent, pas une signature électronique qualifiée : la direction juridique dit si elle suffit ou si les documents restent signés sur papier. Tessera n’envoie rien. Le dossier patient reste la référence.',
      ou: 'Administration → Documents légaux ; Rôles et accès' }],
    migrations: [],
    fournitures: [],
    besoins: [{ fourniture: 'patients.fiches', version: 1, obligatoire: true }, { fourniture: 'isocont.suiviJuge', version: 1, obligatoire: false }]
  };
  registre.declarer(contrat);
  return { contrat: contrat, droits: D, ACCES: ACCES, TYPES: TYPES, LECTURE: LECTURE, FONCTION: FONCTION, DOCUMENTS: TY, MOYENS: X.MOYENS, PLEX: X.PLEX, FOURNIS: X.DESTINATAIRES, CHAMPS: X.CHAMPS, MODELES: X.MODELES, QUALITES: QUALITES, QUI: QUI, OU: OU, STATUTS: STATUTS, DEFAUT: DEFAUT, HORIZON: HORIZON,
    options: options, reglageQui: reglageQui, reglageOu: reglageOu, modele: modele, suivi: suivi, interdit: interdit, proposes: proposes, destinataires: destinataires, fonctionActive: fonctionActive, reduire: reduire, pret: pret, mesures: mesures, prolonger: prolonger, documents: documents, identifiant: identifiant, ranger: ranger,
    verifier: verifier, contexte: contexte, vides: vides, champsDe: champsDe, nature: nature, depuisWord: depuisWord, fusion: fusion, valeurs: valeurs, signer: signer, avecDestinataire: avecDestinataire, pieces: pieces, peut: peut, controler: controler, ms: ms, mois: mois, jours: jours, fin: fin, aHeure: aHeure, fr: fr, frH: frH, dateHeure: dateHeure, trouver: trouver, memePersonne: memePersonne };
});
