// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Observations médicales — interface (0.139.0). Logique : module-observations.js.
 * Observations d'un patient (avec les changements de traitement du médecin et les bons conclus), suivi somatique et bons
 * du patient, bons en attente du service, formulaires, « Aujourd'hui », réglages, droit d'accès et journal.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, O = SIC.observations, T = SIC.transmissionsCiblees, M = SIC.model, C = SIC.crypto, PA = SIC.pancarte, RX = U.prescriptions, TC = U.transmissionsCiblees;
  var vue = { filtre: '', bons: 'attente' };
  var FILTRES = [['', 'Tout'], ['observations', 'Observations'], ['prescriptions', 'Changements de prescription'], ['bons', 'Bons conclus']];
  var BADGES = { emis: 'warn', pris: 'iso', conclu: 'ok', annule: '' };
  var MESURES_JOINTES = ['pa', 'fc', 'temp', 'spo2', 'fr', 'gly', 'dou'];

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { try { return s().detientCle('observations') && s().etatModule('observations') || O.reduire([]); } catch (e) { return O.reduire([]); } }
  function lib(v) { return SIC.planSoins.lib(v); }
  function fr(j) { return j ? j.split('-').reverse().join('/') : ''; }
  function ouverture(sv) { return U.secours ? U.secours.ouverture('observations', sv) : 'ouvert'; }
  var MOD = { id: 'observations', libelle: 'Observations médicales', ouverture: ouverture, active: function () { return O.fonctionActive(cfg()); }, lecteur: function (roles) { return O.droits.peut(roles, O.LECTURE, cfg()); } };
  function peut(f, type) {
    try { var a = RX.acces(f, MOD); return MOD.active() && a.ok && a.raison !== 'bris' && !s().apercu && s().detientCle('observations') && ouverture(f.service) === 'ouvert' && O.peut(type, RX.rolesDans(f.service), cfg()); } catch (e) { return false; }
  }
  function medecin(f) { return peut(f, 'OBSERVATION'); }
  function peutEmettre(f) { return O.options(cfg(), f.service).bons && peut(f, 'BON_SOMATIQUE'); }
  function signature(f) { var p = M.poleDe(cfg(), f.service); return { patientId: f.id, sejour: RX.sejourEnCours(f).id, service: f.service, pole: p ? p.code : '', nom: RX.moi() }; }
  /** Saisie sur une observation ou un bon existant : la fiche d'origine du patient est gardée (fiches fusionnées). */
  function sur(f, x) { return Object.assign(signature(f), { patientId: x.patientId, sejour: x.sejour, id: x.id, saisie: x.saisie }); }
  function identifiant(prefixe) { return prefixe + '-' + C.hex(C.aleatoire(8)); }
  function qui(x) { return RX.auteur(x.par, x.nom); }
  function bouton(texte, nom, fn, classe) { return h('button', { class: 'btn petit' + (classe || ''), type: 'button', 'aria-label': texte + ' : ' + nom, onclick: fn }, texte); }
  function choisi(liste, libelle) { return liste.filter(function (x) { return T.cleCible(x.libelle) === T.cleCible(libelle); })[0] || { code: '', libelle: libelle }; }
  function libelles(l) { return l.map(function (x) { return x.libelle; }); }

  // ------------------------------------------------------------ Formulaires
  function modaleObservation(f, nature) {
    var o = O.options(cfg(), f.service), id = identifiant('OM'), n = TC.champListe('Nature', libelles(o.natures), nature || '', true), txt = TC.zone('Observation (obligatoire)', '', 10), conf = TC.champConf('Observation'), quand = RX.champDate('Date et heure', T.local(Date.now()), true);
    txt.t.maxLength = 8000;
    return U.modale('Observation médicale — ' + RX.nomP(f), h('div', { class: 'pile' }, n.el, txt.el, quand.el, h('details', {}, h('summary', { text: 'Confidentialité' }), h('div', { class: 'pile serre' }, conf.el, TC.noteConf()))),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var x = choisi(o.natures, n.lire());
        await s().enregistrer('OBSERVATION', Object.assign(signature(f), { id: id, nature: x.libelle, codeNature: x.code, texte: txt.t.value, heure: quand.lire(), conf: conf.lire() }));
        U.toast('Observation enregistrée.');
      } }], { large: true, focus: nature ? txt.t : n.sel });
  }
  function modaleRectifier(f, x) {
    var auteur = x.par === s().utilisateur.id, o = O.options(cfg(), f.service), motif = TC.champListe('Motif', auteur ? O.MOTIFS : [O.PATIENT], auteur ? '' : O.PATIENT, o.motifRectificatif), txt = TC.zone('Ce qu’il fallait lire', '', 4), info = h('p', { class: 'info', text: 'Erreur de patient : l’observation sera écartée du dossier de ce patient. Elle reste au journal ; refaites-la dans le bon dossier.' });
    function maj() { info.hidden = motif.sel.value !== O.PATIENT; }
    motif.sel.addEventListener('change', maj); maj();
    return U.modale('Rectifier — ' + x.nature, h('div', { class: 'pile' }, h('p', { class: 'muted', text: auteur ? 'Le texte d’origine reste lisible ; votre rectificatif s’affiche en dessous, avec votre nom.' : 'Seul l’auteur rectifie le contenu. Vous pouvez signaler que cette observation concerne un autre patient.' }), motif.el, info, txt.el),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () { await s().enregistrer('OBSERVATION_RECTIFICATIF', Object.assign(sur(f, x), { motif: motif.lire(), texte: txt.t.value })); U.toast('Rectificatif enregistré.'); } }], { focus: motif.sel });
  }
  function modaleSomatique(f, x) {
    var a = TC.zone('Antécédents somatiques', 'Suivent le patient d’un séjour à l’autre', 4), v = TC.zone('Avis spécialisés de ce séjour', 'Spécialité, date, conclusion', 3), re = h('input', { type: 'date', value: x.reevaluation });
    a.t.value = x.antecedents; v.t.value = x.avis;
    return U.modale('Repères somatiques — ' + RX.nomP(f), h('div', { class: 'pile' }, a.el, v.el, h('label', {}, 'Prochaine réévaluation somatique', re)),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () { await s().enregistrer('REPERES_SOMATIQUES', Object.assign(signature(f), { antecedents: a.t.value, avis: v.t.value, reevaluation: re.value })); U.toast('Repères somatiques enregistrés.'); } }], { large: true, focus: a.t });
  }
  /** Dernières mesures de la pancarte, chacune avec sa date : « Température 38,2 °C (22/12 à 08:00) » ; '' sans accès à la pancarte. */
  function dernieresMesures(f) {
    try {
      if (!SIC.modules.enService('prescriptions', cfg()) || !SIC.prescriptions.fonctionActive(cfg()) || RX.ouverture(f.service) === 'ferme' || !RX.acces(f).ok) return '';
      var un = PA.options(cfg(), f.service).unites, ms = PA.dePatient(RX.etat().mesures, RX.idsDe(f), RX.sejourEnCours(f).id).reverse();
      return MESURES_JOINTES.map(function (code) {
        var m = ms.filter(function (x) { return PA.libValeur(x, code); })[0], l = PA.ligne(code), u = PA.unite(code, un) || l.unite;
        return m ? l.libelle + ' ' + PA.libValeur(m, code, un) + (u ? ' ' + u : '') + ' (' + lib(m.heure) + ')' : '';
      }).filter(Boolean).join(' · ');
    } catch (e) { return ''; }
  }
  function modaleBon(f, init) {
    init = init || {};
    var o = O.options(cfg(), f.service), id = identifiant('BS'), connu = o.motifs.filter(function (m) { return T.cleCible(m.libelle) === T.cleCible(init.cible); })[0], motif = TC.champListe('Motif', libelles(o.motifs), connu ? connu.libelle : '', true);
    var txt = TC.zone('Ce que vous observez' + (o.descriptionObligatoire ? ' (obligatoire)' : ''), '', 3), mes = dernieresMesures(f), joindre = h('input', { type: 'checkbox', checked: !!mes }), quand = RX.champDate('Date et heure', T.local(Date.now()), true), delai = 'jour';
    var urgent = h('p', { class: 'erreur', role: 'alert', hidden: true, text: 'Urgence : appelez le médecin de garde sans attendre. Le bon garde la trace de la demande, il ne remplace pas l’appel.' }), choix = h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': 'Délai souhaité' });
    if (init.texte) txt.t.value = init.texte;
    function maj() { choix.replaceChildren.apply(choix, O.DELAIS.map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (x.code === delai ? ' actif' : ''), 'aria-pressed': x.code === delai ? 'true' : 'false', onclick: function () { delai = x.code; maj(); choix.children[O.DELAIS.indexOf(x)].focus(); } }, x.libelle); })); urgent.hidden = delai !== 'urgent'; }
    maj();
    return U.modale('Bon somatique — ' + RX.nomP(f), h('div', { class: 'pile' }, init.transmission ? h('p', { class: 'info', text: 'Demande liée à la transmission ciblée' + (init.cible ? ' « ' + init.cible + ' »' : '') + ' : le médecin pourra la lire depuis le bon.' }) : null, motif.el,
      h('div', { class: 'pile serre' }, h('b', { text: 'Délai souhaité' }), choix), urgent, txt.el, mes ? h('label', { class: 'case' }, joindre, h('span', { text: 'Joindre les dernières mesures : ' + mes })) : null, quand.el),
      [{ texte: 'Annuler' }, { texte: 'Émettre le bon', classe: 'primaire', action: async function () {
        var x = choisi(o.motifs, motif.lire());
        await s().enregistrer('BON_SOMATIQUE', Object.assign(signature(f), { id: id, motif: x.libelle, codeMotif: x.code, delai: delai, texte: txt.t.value, mesures: mes && joindre.checked ? mes : '', transmission: init.transmission || '', heure: quand.lire() }));
        U.toast('Bon somatique émis' + (delai === 'urgent' ? ' : appelez aussi le médecin de garde.' : '.'));
      } }], { large: true, focus: motif.sel });
  }
  function modaleConclure(f, b) {
    var o = O.options(cfg(), f.service), txt = TC.zone('Conclusion' + (o.conclusionObligatoire ? ' (obligatoire)' : ''), '', 4), quand = RX.champDate('Patient vu le', T.local(Date.now()), true), suite = h('input', { type: 'checkbox' }), rx = lienPrescriptions(f);
    return U.modale('Conclure le bon — ' + b.motif, h('div', { class: 'pile' }, txt.el, quand.el, rx ? h('label', { class: 'case' }, suite, h('span', { text: 'Ouvrir ensuite les prescriptions du patient' })) : null),
      [{ texte: 'Annuler' }, { texte: 'Conclure et signer', classe: 'primaire', action: async function () { await s().enregistrer('BON_SOMATIQUE_CONCLUSION', Object.assign(sur(f, b), { texte: txt.t.value, heure: quand.lire() })); U.toast('Bon conclu.'); if (suite.checked) setTimeout(function () { ouvrirPrescriptions(f); }, 0); } }], { focus: txt.t });
  }
  function modaleAnnuler(f, b) {
    var motif = TC.champListe('Motif', O.MOTIFS_ANNULATION, '', true);
    return U.modale('Annuler le bon — ' + b.motif, h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Le bon reste lisible, avec le motif de son annulation.' }), motif.el), [{ texte: 'Retour' }, { texte: 'Annuler le bon', classe: 'danger', action: async function () { await s().enregistrer('BON_SOMATIQUE_ANNULATION', Object.assign(sur(f, b), { motif: motif.lire() })); U.toast('Bon annulé.'); } }], { focus: motif.sel });
  }
  async function prendre(f, b) { try { await s().enregistrer('BON_SOMATIQUE_PRISE', sur(f, b)); U.toast('Bon pris en charge.'); U.rendreContenu(); } catch (e) { U.alerte(e.message); } }

  // ------------------------------------------------------------ Lien avec les prescriptions
  function lienPrescriptions(f) { try { return s().ouvert('prescriptions') && SIC.prescriptions.fonctionActive(cfg()) && RX.ouverture(f.service) !== 'ferme' && RX.acces(f).ok; } catch (e) { return false; } }
  function ouvrirPrescriptions(f) { RX.choix.patient = f.id; U.ouvrirFenetre('prescriptions', 'ordonnance'); }
  function changements(f, sejour) {
    if (!lienPrescriptions(f)) return [];
    try { return O.regrouper(SIC.modules.lire('prescriptions.changements', RX.etat(), { patients: RX.idsDe(f), sejour: sejour })); } catch (e) { return []; }
  }
  function modaleChangements(f, g) {
    return U.modale('Changements de prescription — ' + RX.nomP(f), h('div', { class: 'pile' }, h('p', { text: qui(g) + ', ' + lib(g.heure) }),
      h('ul', { class: 'rx-historique' }, g.l.map(function (x) { return h('li', {}, h('b', { text: x.libelle + ' : ' + x.quoi }), x.detail ? h('span', { text: x.detail }) : null); }))),
      [{ texte: 'Fermer' }, { texte: 'Ouvrir les prescriptions', classe: 'primaire', action: function () { setTimeout(function () { ouvrirPrescriptions(f); }, 0); } }], { large: true });
  }

  // ------------------------------------------------------------ Observations d'un patient
  function carteObservation(f, x) {
    if (x.ecartee) { var e = x.rectificatifs.filter(function (y) { return y.motif === O.PATIENT; })[0]; return h('li', { class: 'tc-carte tc-ecartee', 'data-observation': x.id }, h('b', { text: lib(x.heure) + ' · Observation écartée' }), h('span', { text: 'Erreur de patient, signalée par ' + qui(e) + ' le ' + RX.quand(e.le) + '. Le contenu reste au journal.' })); }
    return h('li', { class: 'tc-carte', 'data-observation': x.id }, h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: x.nature }), h('span', { text: lib(x.heure) + ' · ' + qui(x) }), TC.reserves(x.conf)), h('div', {}, TC.contenu(x.texte, x.conf, x)),
      x.rectificatifs.map(function (y) { return h('div', { class: 'rx-attention' }, h('b', { text: 'Rectificatif' + (y.motif ? ' (' + y.motif + ')' : '') + ', ' + qui(y) + ' le ' + RX.quand(y.le) + ' : ' }), TC.contenu(y.texte, x.conf, x)); }),
      medecin(f) ? h('div', { class: 'rx-actions tc-actions' }, bouton(x.par === s().utilisateur.id ? 'Rectifier' : 'Signaler une erreur de patient', x.nature + ', ' + lib(x.heure), function () { modaleRectifier(f, x); })) : null);
  }
  function carteChangements(f, g) {
    return h('li', { class: 'tc-carte ob-traitement' }, h('div', { class: 'rx-tete' }, h('b', { text: 'Changement de prescription' }), h('span', { text: lib(g.heure) + ' · ' + qui(g) })), h('span', { text: g.l.slice(0, 4).map(function (x) { return x.libelle + ' (' + x.quoi + ')'; }).join(' ; ') + (g.l.length > 4 ? ' ; et ' + (g.l.length - 4) + ' de plus' : '') }),
      h('div', { class: 'rx-actions' }, bouton('Voir les changements', qui(g) + ', ' + lib(g.heure), function () { modaleChangements(f, g); })));
  }
  function carteConclusion(f, b) { return h('li', { class: 'tc-carte ob-bon-conclu' }, h('div', { class: 'rx-tete' }, h('b', { text: 'Bon somatique conclu : ' + b.motif }), h('span', { text: lib(b.conclusion.heure) + ' · ' + qui(b.conclusion) })), h('span', { class: 'tc-texte', text: b.conclusion.texte || 'Sans texte.' })); }
  function corps(c) {
    var f = c.f, ids = RX.idsDe(f), e = st(), l = [];
    O.dePatient(e, ids, c.sj.id).forEach(function (x) { l.push({ t: 'observations', q: x.heure, el: function () { return carteObservation(f, x); } }); });
    changements(f, c.sj.id).forEach(function (g) { l.push({ t: 'prescriptions', q: g.heure, el: function () { return carteChangements(f, g); } }); });
    O.bonsDe(e, ids, c.sj.id).filter(function (b) { return b.conclusion; }).forEach(function (b) { l.push({ t: 'bons', q: b.conclusion.heure, el: function () { return carteConclusion(f, b); } }); });
    var dispo = FILTRES.filter(function (x) { return !x[0] || l.some(function (y) { return y.t === x[0]; }); }), filtre = dispo.some(function (x) { return x[0] === vue.filtre; }) ? vue.filtre : '';
    l.sort(function (a, b) { return a.q < b.q ? 1 : a.q > b.q ? -1 : 0; });
    return h('div', { class: 'pile' }, dispo.length > 2 ? segment('Affichage', dispo, filtre, function (v) { vue.filtre = v; }) : null,
      l.length ? h('ul', { class: 'tc-fil' }, l.filter(function (x) { return !filtre || x.t === filtre; }).map(function (x) { return x.el(); })) : h('p', { class: 'muted', text: 'Aucune observation pour ce séjour.' }));
  }
  function segment(nom, valeurs, valeur, change) { return h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': nom }, valeurs.map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (x[0] === valeur ? ' actif' : ''), 'aria-pressed': x[0] === valeur ? 'true' : 'false', onclick: function () { change(x[0]); U.rendreContenu(); } }, x[1]); })); }
  function vuePatient() { return RX.ecranPatient('Observations médicales', function (f) { return RX.dossier(f, function () { return medecin(f) ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleObservation(f); } }, 'Nouvelle observation') : null; }, corps, MOD); }, MOD); }

  // ------------------------------------------------------------ Bons somatiques
  /** `o.patient` : nom et chambre en tête (liste du service). */
  function carteBon(f, b, o) {
    var x = O.statut(b), att = O.enAttente(b), nom = b.motif + ', ' + RX.nomP(f), med = medecin(f), moi = s().utilisateur.id, org = b.transmission && TC.origine(f, b.transmission);
    return h('li', { class: 'tc-carte ob-bon ob-' + x + (att && b.delai === 'urgent' ? ' ob-urgent' : ''), 'data-bon': b.id },
      o && o.patient ? h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: o.patient }), bouton('Ouvrir', RX.nomP(f), function () { RX.choix.patient = f.id; U.ouvrirFenetre('observations', 'somatique'); })) : null,
      h('div', { class: 'rx-tete' }, h('b', { class: o && o.patient ? null : 'tc-cible', text: b.motif }), h('span', { class: 'badge ' + (b.delai === 'urgent' ? 'bad' : ''), text: O.delai(b.delai).court }), h('span', { class: 'badge ' + BADGES[x], text: O.STATUTS[x] }), h('span', { text: lib(b.heure) + ' · ' + qui(b) })),
      b.texte ? h('div', { class: 'tc-texte', text: b.texte }) : null, b.mesures ? h('small', { text: 'Dernières mesures jointes : ' + b.mesures }) : null, org || null,
      b.prise && !b.annulation ? h('span', { text: 'Pris en charge par ' + qui(b.prise) + ' le ' + RX.quand(b.prise.le) }) : null,
      b.conclusion ? h('div', { class: 'ob-conclusion' }, h('b', { text: 'Conclusion, ' + qui(b.conclusion) + ', ' + lib(b.conclusion.heure) + ' : ' }), h('span', { class: 'tc-texte', text: b.conclusion.texte || 'sans texte' })) : null,
      b.annulation ? h('span', { text: 'Annulé par ' + qui(b.annulation) + ' le ' + RX.quand(b.annulation.le) + ' : ' + b.annulation.motif }) : null,
      att && (med || (b.par === moi && peutEmettre(f))) ? h('div', { class: 'rx-actions tc-actions' }, med && (!b.prise || b.prise.par !== moi) ? bouton(b.prise ? 'Prendre le relais' : 'Je prends en charge', nom, function () { prendre(f, b); }) : null, med ? bouton('Patient vu : conclure', nom, function () { modaleConclure(f, b); }, ' primaire') : null, bouton('Annuler le bon', nom, function () { modaleAnnuler(f, b); })) : null);
  }
  function corpsSomatique(c) {
    var f = c.f, ids = RX.idsDe(f), e = st(), o = O.options(cfg(), f.service);
    if (!o.bons) return h('p', { class: 'info', text: 'Dans ce service, le suivi médical se fait dans « Observations » : ni bon somatique ni suivi somatique séparé.' });
    var x = O.somatique(e, ids, c.sj.id, Date.now()), bons = O.bonsDe(e, ids, c.sj.id), med = medecin(f), mode = SIC.listePatients.modeActuel(f), contrainte = mode && M.estContrainte(cfg(), mode);
    function ligne(titre, contenu) { return h('div', { class: 'ob-repere' }, h('dt', { text: titre }), h('dd', {}, contenu)); }
    return h('div', { class: 'pile' },
      h('section', { class: 'rx-categorie' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Repères somatiques' }), med ? bouton('Modifier', 'repères somatiques', function () { modaleSomatique(f, x); }) : null),
        h('dl', { class: 'ob-reperes' },
          ligne('Examen somatique d’entrée', x.examen ? lib(x.examen.heure) + ' · ' + qui(x.examen) : [h('span', { text: 'Non tracé dans Tessera' + (contrainte ? ' ; soins sans consentement : à faire dans les 24 heures qui suivent l’admission' : '') + '. ' }), med ? bouton('Écrire l’examen', 'examen somatique d’entrée', function () { modaleObservation(f, (o.natures.filter(function (n) { return n.code === O.EXAMEN_ENTREE; })[0] || {}).libelle); }) : null]),
          ligne('Antécédents somatiques', h('span', { class: 'tc-texte', text: x.antecedents || 'Non renseignés' })),
          ligne('Avis spécialisés', h('span', { class: 'tc-texte', text: x.avis || 'Aucun pour ce séjour' })),
          ligne('Prochaine réévaluation', x.reevaluation ? [fr(x.reevaluation) + ' ', x.retard ? h('span', { class: 'badge bad', text: 'Date dépassée' }) : null] : 'Non programmée'),
          lienPrescriptions(f) ? ligne('Traitements', bouton('Voir les prescriptions en cours', RX.nomP(f), function () { ouvrirPrescriptions(f); })) : null),
        x.derniere ? h('small', { class: 'muted', text: 'Tenus à jour par ' + qui(x.derniere) + ' le ' + RX.quand(x.derniere.le) + '.' }) : null),
      h('section', { class: 'rx-categorie' }, h('h2', { text: 'Bons somatiques' }), bons.length ? h('ul', { class: 'tc-fil' }, O.parUrgence(bons.filter(O.enAttente)).concat(bons.filter(function (b) { return !O.enAttente(b); })).map(function (b) { return carteBon(f, b); })) : h('p', { class: 'muted', text: 'Aucun bon pour ce séjour.' }), h('small', { class: 'muted', text: 'Le bon ne remplace pas l’appel au médecin de garde en urgence.' })));
  }
  function vueSomatique() { return RX.ecranPatient('Suivi somatique', function (f) { return RX.dossier(f, function () { return peutEmettre(f) ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleBon(f); } }, 'Émettre un bon somatique') : null; }, corpsSomatique, MOD); }, MOD); }

  /** Bons des patients présents dont l'agent lit le dossier, sans bris de glace : [{ f, sj, b }]. */
  function duService() {
    if (!MOD.active() || !s().detientCle('observations')) return [];
    var e = st(), r = [];
    RX.patients(MOD).forEach(function (f) { var a = RX.acces(f, MOD), sj = RX.sejourEnCours(f); if (a.ok && a.raison !== 'bris' && O.options(cfg(), f.service).bons) O.bonsDe(e, RX.idsDe(f), sj.id).forEach(function (b) { r.push({ f: f, sj: sj, b: b }); }); });
    return r;
  }
  function vueBons() {
    if (!MOD.active()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    var svs = s().mesServices().filter(function (x) { return U.App.service === '*' || !U.App.service || x === U.App.service; });
    if (svs.length && svs.every(function (x) { return ouverture(x) === 'ferme'; })) return h('p', { class: 'info', text: 'Dans ce service, « Observations médicales » ne s’ouvre que pendant un incident du DPI.' });
    var tout = duService(), hier = T.local(Date.now() - 2 * 864e5), att = tout.filter(function (x) { return O.enAttente(x.b); }), l, ordre = O.parUrgence(att.map(function (x) { return x.b; }));
    if (vue.bons === 'attente') l = att.sort(function (a, b) { return ordre.indexOf(a.b) - ordre.indexOf(b.b); });
    else l = tout.filter(function (x) { return !O.enAttente(x.b) && (x.b.conclusion ? x.b.conclusion.heure : T.local(new Date(x.b.annulation.le).getTime())) >= hier; }).sort(function (a, b) { return a.b.heure < b.b.heure ? 1 : -1; });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Bons somatiques du service' }), segment('Bons affichés', [['attente', 'En attente (' + att.length + ')'], ['clos', 'Conclus ou annulés depuis 2 jours']], vue.bons, function (v) { vue.bons = v; })),
      l.length ? h('ul', { class: 'tc-fil' }, l.map(function (x) { return carteBon(x.f, x.b, { patient: (x.sj.chambre ? 'Ch. ' + x.sj.chambre + ' · ' : '') + RX.nomP(x.f) }); })) : h('p', { class: 'info', text: vue.bons === 'attente' ? 'Aucun bon en attente pour les patients du service.' : 'Aucun bon conclu ou annulé depuis deux jours.' }),
      h('small', { class: 'muted', text: 'Un bon s’émet depuis le suivi somatique du patient ou depuis une transmission ciblée. Il ne remplace pas l’appel au médecin de garde en urgence.' }));
  }

  // ------------------------------------------------------------ Barre et « Aujourd'hui »
  var memo = {};
  function bons() {
    try {
      var e = st(), cle = [s().utilisateur.id, Math.floor(Date.now() / 60000), U.App.service, s().evts.length].join('|');
      if (memo.cle !== cle || memo.e !== e) memo = { cle: cle, e: e, r: duService() };
      return memo.r;
    } catch (x) { return []; }
  }
  function enAttente() { return bons().filter(function (x) { return O.enAttente(x.b); }); }
  function informations() {
    var att = enAttente(), urg = att.filter(function (x) { return x.b.delai === 'urgent'; }), r = [], moi = s().utilisateur.id, limite = new Date(Date.now() - 864e5).toISOString();
    var clos = bons().filter(function (x) { return x.b.par === moi && x.b.conclusion && x.b.conclusion.par !== moi && x.b.conclusion.le > limite; });
    function nom(x) { return RX.nomP(x.f) + ', ' + x.b.motif; }
    if (att.length) r.push({ id: 'ob-b-' + att.map(function (x) { return x.b.id; }).join(',').slice(0, 300), niveau: urg.length ? 'warn' : 'info', titre: 'Bons somatiques en attente : ' + att.length + (urg.length ? ', dont ' + urg.length + (urg.length > 1 ? ' urgents' : ' urgent') : ''), detail: att.slice(0, 6).map(nom).join(' ; '), ouvrir: function () { vue.bons = 'attente'; U.ouvrirFenetre('observations', 'bons'); } });
    if (clos.length) r.push({ id: 'ob-c-' + clos.map(function (x) { return x.b.id; }).join(',').slice(0, 300), niveau: 'info', titre: 'Vos bons somatiques conclus : ' + clos.length, detail: clos.slice(0, 6).map(nom).join(' ; '), ouvrir: function () { vue.bons = 'clos'; U.ouvrirFenetre('observations', 'bons'); } });
    return r;
  }

  // ------------------------------------------------------------ Réglages (administrateur : établissement et services ; cadre : ses services)
  var portee = null;
  function panneauReglages() {
    var svs = ((s().roles() || []).indexOf('ADMIN') >= 0 ? ['*'] : []).concat(s().mesServices());
    if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Observations médicales' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var brut = (cfg().observations || {})[portee], o = O.options(cfg(), portee), cases = {};
    function zone(l) { var t = h('textarea', { rows: 10 }); t.value = l.map(function (c) { return (c.code ? c.code + ' ; ' : '') + c.libelle; }).join('\n'); return t; }
    function lire(t) { return T.lireCibles(t.value.split('\n').map(function (x) { var i = x.indexOf(';'); return i < 0 ? { libelle: x } : { code: x.slice(0, i), libelle: x.slice(i + 1) }; })); }
    function coche(k, texte) { cases[k] = h('input', { type: 'checkbox', checked: o[k] }); return h('label', { class: 'case' }, cases[k], h('span', { text: texte })); }
    async function ecrire(v) { var x = Object.assign({}, cfg().observations); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['observations', x]]); U.toast('Réglage enregistré.'); } catch (e) { U.alerte(e.message); } }
    var natures = zone(o.natures), motifs = zone(o.motifs);
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Observations médicales' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      portee !== '*' ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('label', {}, 'Natures d’observation (une par ligne : « code ; libellé », code facultatif ; « Autre » est toujours ajouté)', natures), h('small', { class: 'muted', text: 'Le code ' + O.EXAMEN_ENTREE + ' désigne l’examen somatique d’entrée : gardez-le pour que le suivi somatique le retrouve.' }),
      coche('bons', 'Suivi somatique et bons somatiques (à désactiver là où le suivi médical se fait dans les observations)'), h('label', {}, 'Motifs d’un bon somatique (même présentation)', motifs),
      coche('descriptionObligatoire', 'Description obligatoire dans un bon'), coche('conclusionObligatoire', 'Conclusion écrite obligatoire pour clore un bon'), coche('motifRectificatif', 'Motif obligatoire pour un rectificatif'),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var v = { natures: lire(natures), motifs: lire(motifs) };
        if (!v.natures.length || !v.motifs.length) { U.alerte('Indiquez au moins une nature et un motif.'); return; }
        Object.keys(cases).forEach(function (k) { v[k] = cases[k].checked; }); ecrire(v);
      } }, 'Enregistrer'), brut ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(null); } }, portee === '*' ? 'Reprendre les réglages proposés' : 'Revenir aux réglages de l’établissement') : null));
  }

  // ------------------------------------------------------------ Droit d'accès et journal
  function droitAcces(etat, pt) {
    var TIERS = '[information concernant un tiers, non communiquée]', entete = ['Date', 'Nature', 'Auteur', 'Contenu', 'Suite'];
    // Écartés pour erreur de patient : ils concernent quelqu'un d'autre
    return O.dePatient(etat, pt.id).filter(function (x) { return !x.ecartee; }).map(function (x) {
      var tiers = x.conf && x.conf.tiers;
      return { libelle: 'Observation médicale du ' + lib(x.heure), entete: entete, cellules: [x.heure.replace('T', ' '), x.nature, qui(x), tiers ? TIERS : x.texte, x.rectificatifs.map(function (y) { return 'Rectificatif : ' + (tiers ? TIERS : y.texte); }).join(' | ')] };
    }).concat((etat.somatique[pt.id] || []).map(function (x) {
      return { libelle: 'Repères somatiques du ' + RX.quand(x.le), entete: entete, cellules: [T.local(new Date(x.le).getTime()).replace('T', ' '), 'Repères somatiques', qui(x), [x.antecedents && 'Antécédents : ' + x.antecedents, x.avis && 'Avis spécialisés : ' + x.avis].filter(Boolean).join(' | '), x.reevaluation ? 'Réévaluation le ' + fr(x.reevaluation) : ''] };
    }), O.bonsDe(etat, pt.id).filter(function (b) { return !b.annulation || b.annulation.motif !== O.PATIENT; }).map(function (b) {
      return { libelle: 'Bon somatique du ' + lib(b.heure) + ' : ' + b.motif, entete: entete, cellules: [b.heure.replace('T', ' '), 'Bon somatique : ' + b.motif, qui(b), [b.texte, b.mesures].filter(Boolean).join(' | '), b.conclusion ? 'Conclusion : ' + b.conclusion.texte : b.annulation ? 'Annulé : ' + b.annulation.motif : 'En attente'] };
    }));
  }
  var LIB = { OBSERVATION: 'Observation médicale', OBSERVATION_RECTIFICATIF: 'Observation rectifiée', REPERES_SOMATIQUES: 'Repères somatiques', BON_SOMATIQUE: 'Bon somatique émis', BON_SOMATIQUE_PRISE: 'Bon somatique pris en charge', BON_SOMATIQUE_CONCLUSION: 'Bon somatique conclu', BON_SOMATIQUE_ANNULATION: 'Bon somatique annulé' };
  SIC.modules.completerInterface('observations', {
    vues: { patient: vuePatient, somatique: vueSomatique, bons: vueBons },
    pastille: function () { return enAttente().length; }, informations: informations,
    // Action croisée : bon demandé depuis une transmission ciblée, complété et signé par l'agent
    formulaires: { 'observations.bon': function (v) {
      var f = RX.fiches()[v.patient];
      if (!f || !RX.sejourEnCours(f) || !peutEmettre(f)) throw new Error('Vous ne pouvez pas émettre de bon somatique pour ce patient.');
      modaleBon(f, { transmission: v.transmission || '', cible: v.cible || '', texte: v.texte || '' });
      return true;
    } },
    admin: { onglets: function () { return [['observations-reglages', 'Observations et bons somatiques', [panneauReglages()]]]; }, cadre: function () { return [panneauReglages()]; } },
    droitAcces: droitAcces,
    journal: {
      // Le journal ne montre que la nature ou le motif : le contenu se lit dans le dossier, avec ses restrictions
      resume: function (e) {
        var d = e.data || {}, f = RX.fiches()[d.patientId], x = st().observations[d.id] || st().bons[d.id] || {};
        return (f ? RX.nomP(f) : d.patientId) + (e.type === 'REPERES_SOMATIQUES' ? '' : ' — ' + (d.nature || x.nature || x.motif || d.motif || '')) + (e.type === 'BON_SOMATIQUE_ANNULATION' || e.type === 'OBSERVATION_RECTIFICATIF' ? ' : ' + (d.motif || '') : '');
      },
      action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; }
    }
  });
  U.observations = { peutEmettre: peutEmettre };
})();
