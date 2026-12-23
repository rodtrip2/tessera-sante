// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Suivi social — interface (0.140.0). Logique : module-social.js.
 * Suivi social d'un patient (situation, démarches, notes), démarches du service, formulaires, « Aujourd'hui », réglages,
 * droit d'accès et journal.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, S = SIC.social, T = SIC.transmissionsCiblees, C = SIC.crypto, RX = U.prescriptions, TC = U.transmissionsCiblees;
  var vue = { demarches: 'ouvertes' };
  var RESERVE = 'Texte réservé au service social.';
  var BADGES = { afaire: 'warn', encours: 'iso', attente: 'iso', aboutie: 'ok', sanssuite: '', ecartee: '' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { try { return s().detientCle('social') && s().etatModule('social') || S.reduire([]); } catch (e) { return S.reduire([]); } }
  function lib(v) { return SIC.planSoins.lib(v); }
  function fr(j) { return j ? j.split('-').reverse().join('/') : ''; }
  function jour() { return T.local(Date.now()).slice(0, 10); }
  function ouverture(sv) { return U.secours ? U.secours.ouverture('social', sv) : 'ouvert'; }
  var MOD = { id: 'social', libelle: 'Suivi social', ouverture: ouverture, active: function () { return S.fonctionActive(cfg()); }, lecteur: function (roles) { return S.droits.peut(roles, S.LECTURE, cfg()); } };
  function peut(f, type) {
    try { var a = RX.acces(f, MOD); return MOD.active() && a.ok && a.raison !== 'bris' && !s().apercu && s().detientCle('social') && ouverture(f.service) === 'ouvert' && S.peut(type, RX.rolesDans(f.service), cfg()); } catch (e) { return false; }
  }
  function redacteur(f) { return peut(f, 'SOCIAL_NOTE'); }
  function suitDemarches(f) { return peut(f, 'SOCIAL_DEMARCHE'); }
  function lisible(f, x) { return S.litReserve(x, s().utilisateur.id, RX.rolesDans(f.service), cfg()); }
  function signature(f) { return { patientId: f.id, sejour: RX.sejourEnCours(f).id, service: f.service, nom: RX.moi() }; }
  /** Saisie sur une note ou une démarche existante : la fiche d'origine du patient est gardée (fiches fusionnées). */
  function sur(f, x) { return Object.assign(signature(f), { patientId: x.patientId, sejour: x.sejour, id: x.id, saisie: x.saisie }); }
  function identifiant(prefixe) { return prefixe + '-' + C.hex(C.aleatoire(8)); }
  function qui(x) { return RX.auteur(x.par, x.nom); }
  function bouton(texte, nom, fn, classe) { return h('button', { class: 'btn petit' + (classe || ''), type: 'button', 'aria-label': texte + ' : ' + nom, onclick: fn }, texte); }
  function choisi(liste, libelle) { return liste.filter(function (x) { return T.cleCible(x.libelle) === T.cleCible(libelle); })[0] || { code: '', libelle: libelle }; }
  function libelles(l) { return l.map(function (x) { return x.libelle; }); }
  function coche(texte, valeur) { var c = h('input', { type: 'checkbox', checked: !!valeur }); return { c: c, el: h('label', { class: 'case' }, c, h('span', { text: texte })) }; }
  function champJour(libelle, valeur) { var c = h('input', { type: 'date', value: valeur || '' }); return { c: c, el: h('label', {}, libelle, c) }; }
  function segment(nom, valeurs, valeur, change) { return h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': nom }, valeurs.map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (x[0] === valeur ? ' actif' : ''), 'aria-pressed': x[0] === valeur ? 'true' : 'false', onclick: function () { change(x[0]); U.rendreContenu(); } }, x[1]); })); }

  // ------------------------------------------------------------ Formulaires
  function modaleNote(f) {
    var o = S.options(cfg(), f.service), id = identifiant('SN'), n = TC.champListe('Nature', libelles(o.natures), '', true), txt = TC.zone('Note (obligatoire)', '', 9), quand = RX.champDate('Date et heure', T.local(Date.now()), true), tiers = coche('Donnée de tiers'), res = coche('Réservé au service social');
    txt.t.maxLength = 8000;
    return U.modale('Note sociale — ' + RX.nomP(f), h('div', { class: 'pile' }, n.el, txt.el, h('div', { class: 'en-ligne' }, res.el, tiers.el),
      h('small', { class: 'muted', text: 'Réservé au service social : les autres agents voient qu’une note existe, pas son texte. Donnée de tiers : information venant d’un tiers ou le concernant, exclue de la communication du dossier au patient.' }), quand.el),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var x = choisi(o.natures, n.lire());
        await s().enregistrer('SOCIAL_NOTE', Object.assign(signature(f), { id: id, nature: x.libelle, codeNature: x.code, texte: txt.t.value, heure: quand.lire(), conf: { tiers: tiers.c.checked, reserve: res.c.checked } }));
        U.toast('Note enregistrée.');
      } }], { large: true, focus: n.sel });
  }
  function modaleRectifier(f, x) {
    var auteur = x.par === s().utilisateur.id, o = S.options(cfg(), f.service), motif = TC.champListe('Motif', auteur ? S.MOTIFS : [S.PATIENT], auteur ? '' : S.PATIENT, o.motifRectificatif), txt = TC.zone('Ce qu’il fallait lire', '', 4), info = h('p', { class: 'info', text: 'Erreur de patient : la note sera écartée du dossier de ce patient. Elle reste au journal ; refaites-la dans le bon dossier.' });
    function maj() { info.hidden = motif.sel.value !== S.PATIENT; txt.el.hidden = !info.hidden; }
    motif.sel.addEventListener('change', maj); maj();
    return U.modale('Rectifier — ' + x.nature, h('div', { class: 'pile' }, h('p', { class: 'muted', text: auteur ? 'Le texte d’origine reste lisible ; votre rectificatif s’affiche en dessous, avec votre nom.' : 'Seul l’auteur rectifie le contenu. Vous pouvez signaler que cette note concerne un autre patient.' }), motif.el, info, txt.el),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () { await s().enregistrer('SOCIAL_RECTIFICATIF', Object.assign(sur(f, x), { motif: motif.lire(), texte: motif.lire() === S.PATIENT ? '' : txt.t.value })); U.toast('Rectificatif enregistré.'); } }], { focus: motif.sel });
  }
  function modaleSituation(f, x) {
    var o = S.options(cfg(), f.service), champs = S.CHAMPS_SITUATION.map(function (c) {
      var v = x.valeurs[c.code];
      if (c.liste) { var l = TC.champListe(c.libelle, libelles(o[c.liste]), v, false); return { c: c, el: l.el, lire: l.lire, focus: l.sel }; }
      var z = TC.zone(c.libelle, '', 3); z.t.maxLength = 2000; z.t.value = v; return { c: c, el: z.el, lire: function () { return z.t.value; } };
    });
    return U.modale('Situation sociale — ' + RX.nomP(f), h('div', { class: 'pile' }, champs.map(function (c) { return c.el; }), h('small', { class: 'muted', text: 'La situation suit le patient d’un séjour à l’autre ; les versions précédentes sont gardées. Elle est lue par l’équipe : gardez pour une note réservée ce qui ne lui est pas nécessaire.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () { var d = signature(f); champs.forEach(function (c) { d[c.c.code] = c.lire(); }); await s().enregistrer('SOCIAL_SITUATION', d); U.toast('Situation enregistrée.'); } }], { large: true, focus: champs[0].focus });
  }
  function choixEtat(valeur, tous) { return h('select', {}, S.ETATS.filter(function (x) { return x.code !== 'ecartee' && (tous || !x.clos); }).map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === valeur }); })); }
  function modaleDemarche(f) {
    var o = S.options(cfg(), f.service), id = identifiant('SD'), type = TC.champListe('Démarche', libelles(o.demarches), '', true), org = h('input', { type: 'text', maxlength: 120 }), et = choixEtat('afaire'), ech = champJour('Échéance (facultative)'), txt = TC.zone('Précisions (pièces à fournir, interlocuteur…)', '', 3);
    return U.modale('Nouvelle démarche — ' + RX.nomP(f), h('div', { class: 'pile' }, type.el, h('label', {}, 'Organisme ou service contacté', org), h('div', { class: 'grille-2' }, h('label', {}, 'État', et), ech.el), txt.el),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var x = choisi(o.demarches, type.lire());
        await s().enregistrer('SOCIAL_DEMARCHE', Object.assign(signature(f), { id: id, type: x.libelle, codeType: x.code, organisme: org.value, etat: et.value, echeance: ech.c.value, texte: txt.t.value }));
        U.toast('Démarche enregistrée.');
      } }], { large: true, focus: type.sel });
  }
  function modaleSuivi(f, x) {
    var et = choixEtat(x.etat, true), ech = champJour('Échéance (facultative)', x.echeance), txt = TC.zone('Ce qui a été fait ou répondu', '', 3), err = coche('Erreur de patient : écarter cette démarche du dossier');
    function maj() { ech.el.hidden = err.c.checked || S.etat(et.value).clos; et.disabled = err.c.checked; }
    et.addEventListener('change', maj); err.c.addEventListener('change', maj); maj();
    return U.modale('Suivre — ' + x.type, h('div', { class: 'pile' }, h('div', { class: 'grille-2' }, h('label', {}, 'État', et), ech.el), txt.el, err.el),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var e = err.c.checked ? 'ecartee' : et.value;
        await s().enregistrer('SOCIAL_DEMARCHE_SUIVI', Object.assign(sur(f, x), { etat: e, echeance: S.etat(e).clos ? '' : ech.c.value, texte: txt.t.value }));
        U.toast('Démarche mise à jour.');
      } }], { focus: et });
  }

  // ------------------------------------------------------------ Suivi social d'un patient
  function contenu(f, x, texte) { return lisible(f, x) ? h('span', { class: 'tc-texte', text: texte }) : h('i', { class: 'muted', text: RESERVE }); }
  function carteNote(f, x) {
    if (x.ecartee) { var e = x.rectificatifs.filter(function (y) { return y.motif === S.PATIENT; })[0]; return h('li', { class: 'tc-carte tc-ecartee', 'data-note': x.id }, h('b', { text: lib(x.heure) + ' · Note écartée' }), h('span', { text: 'Erreur de patient, signalée par ' + qui(e) + ' le ' + RX.quand(e.le) + '. Le contenu reste au journal.' })); }
    return h('li', { class: 'tc-carte so-note', 'data-note': x.id }, h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: x.nature }), h('span', { text: lib(x.heure) + ' · ' + qui(x) }), x.conf && x.conf.reserve ? h('span', { class: 'badge iso', text: 'Réservé au service social' }) : null, x.conf && x.conf.tiers ? h('span', { class: 'badge warn', title: 'Exclue de la communication du dossier au patient', text: 'Donnée de tiers' }) : null),
      h('div', {}, contenu(f, x, x.texte)),
      x.rectificatifs.map(function (y) { return h('div', { class: 'rx-attention' }, h('b', { text: 'Rectificatif' + (y.motif ? ' (' + y.motif + ')' : '') + ', ' + qui(y) + ' le ' + RX.quand(y.le) + ' : ' }), contenu(f, x, y.texte)); }),
      redacteur(f) ? h('div', { class: 'rx-actions tc-actions' }, bouton(x.par === s().utilisateur.id ? 'Rectifier' : 'Signaler une erreur de patient', x.nature + ', ' + lib(x.heure), function () { modaleRectifier(f, x); })) : null);
  }
  function badgeEcheance(f, x) {
    var e = S.echeance(x, jour(), S.options(cfg(), f.service).alerte);
    return x.echeance ? h('span', { class: 'badge ' + (e === 'retard' ? 'bad' : e === 'proche' ? 'warn' : ''), text: (e === 'retard' ? 'Échéance dépassée : ' : 'Échéance : ') + fr(x.echeance) }) : null;
  }
  /** `o` : { patient (nom et chambre en tête, liste du service), sejour (séjour affiché) }. */
  function carteDemarche(f, x, o) {
    var nom = x.type + ', ' + RX.nomP(f), der = x.suites[x.suites.length - 1];
    if (x.etat === 'ecartee') return h('li', { class: 'tc-carte tc-ecartee', 'data-demarche': x.id }, h('b', { text: 'Démarche écartée' }), h('span', { text: 'Erreur de patient, signalée par ' + qui(der) + ' le ' + RX.quand(der.le) + '. Le contenu reste au journal.' }));
    return h('li', { class: 'tc-carte so-demarche so-' + x.etat + (S.echeance(x, jour(), 0) === 'retard' ? ' so-retard' : ''), 'data-demarche': x.id },
      o.patient ? h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: o.patient }), bouton('Ouvrir', RX.nomP(f), function () { RX.choix.patient = f.id; U.ouvrirFenetre('social', 'patient'); })) : null,
      h('div', { class: 'rx-tete' }, h('b', { class: o.patient ? null : 'tc-cible', text: x.type }), h('span', { class: 'badge ' + BADGES[x.etat], text: S.etat(x.etat).libelle }), badgeEcheance(f, x), o.sejour && x.sejour !== o.sejour ? h('span', { class: 'badge', text: 'Séjour précédent' }) : null),
      h('small', { text: [x.organisme, 'ouverte par ' + qui(x) + ' le ' + RX.quand(x.le)].filter(Boolean).join(' · ') }), x.texte ? h('div', { class: 'tc-texte', text: x.texte }) : null,
      x.suites.length ? h('details', { open: x.suites.length < 3 }, h('summary', { text: x.suites.length > 1 ? x.suites.length + ' étapes' : 'Dernière étape' }), h('ul', { class: 'rx-historique' }, x.suites.slice().reverse().map(function (y) { return h('li', {}, h('b', { text: S.etat(y.etat).libelle + ', ' + RX.quand(y.le) + ', ' + qui(y) }), y.texte ? h('span', { text: y.texte }) : null); }))) : null,
      suitDemarches(f) ? h('div', { class: 'rx-actions tc-actions' }, bouton(S.ouverte(x) ? 'Mettre à jour' : 'Reprendre ou corriger', nom, function () { modaleSuivi(f, x); })) : null);
  }
  function corps(c) {
    var f = c.f, ids = RX.idsDe(f), e = st(), x = S.situation(e, ids, c.sj.id), dem = S.demarchesDe(e, ids, c.sj.id), notes = S.notesDe(e, ids, c.sj.id), anciennes = S.notesDe(e, ids).length - notes.length, a = f.suiviAS;
    function ligne(titre, v) { return h('div', { class: 'ob-repere' }, h('dt', { text: titre }), h('dd', { class: 'tc-texte', text: v })); }
    return h('div', { class: 'pile' },
      h('section', { class: 'rx-categorie' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Situation sociale' }), redacteur(f) ? bouton('Modifier', 'situation sociale', function () { modaleSituation(f, x); }) : null),
        x.aRevoir ? h('p', { class: 'info', text: 'Renseignée lors d’un séjour précédent : à revoir avec le patient.' }) : null,
        h('dl', { class: 'ob-reperes' }, ligne('Assistant(e) social(e) (fiche du patient)', !a ? 'Non renseigné' : a.suivi ? a.nom || 'Suivi en cours, nom non renseigné' : 'Pas de suivi'),
          S.CHAMPS_SITUATION.map(function (y) { return ligne(y.libelle, x.valeurs[y.code] || 'Non renseigné'); }), ligne('Mesure de protection juridique (fiche du patient)', f.protection || 'Non renseigné')),
        x.derniere ? h('small', { class: 'muted', text: 'Tenue à jour par ' + qui(x.derniere) + ' le ' + RX.quand(x.derniere.le) + (x.versions.length > 1 ? ' ; ' + x.versions.length + ' versions gardées' : '') + '.' }) : null),
      h('section', { class: 'rx-categorie' }, h('h2', { text: 'Démarches' }), dem.length ? h('ul', { class: 'tc-fil' }, dem.map(function (y) { return carteDemarche(f, y, { sejour: c.sj.id }); })) : h('p', { class: 'muted', text: 'Aucune démarche pour ce patient.' })),
      h('section', { class: 'rx-categorie' }, h('h2', { text: 'Notes et entretiens' }), notes.length ? h('ul', { class: 'tc-fil' }, notes.map(function (y) { return carteNote(f, y); })) : h('p', { class: 'muted', text: 'Aucune note pour ce séjour.' }),
        anciennes > 0 ? h('details', {}, h('summary', { text: 'Séjours précédents : ' + anciennes + (anciennes > 1 ? ' notes' : ' note') }), h('ul', { class: 'tc-fil' }, S.notesDe(e, ids).filter(function (y) { return y.sejour !== c.sj.id; }).map(function (y) { return carteNote(f, y); }))) : null));
  }
  function vuePatient() {
    return RX.ecranPatient('Suivi social', function (f) {
      return RX.dossier(f, function () { return [suitDemarches(f) ? h('button', { class: 'btn', type: 'button', onclick: function () { modaleDemarche(f); } }, 'Nouvelle démarche') : null, redacteur(f) ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleNote(f); } }, 'Nouvelle note') : null]; }, corps, MOD);
    }, MOD);
  }

  // ------------------------------------------------------------ Démarches du service
  /** Démarches des patients présents dont l'agent lit le dossier, sans bris de glace : [{ f, sj, x }]. */
  function duService() {
    if (!MOD.active() || !s().detientCle('social')) return [];
    var e = st(), r = [];
    RX.patients(MOD).forEach(function (f) { var a = RX.acces(f, MOD), sj = RX.sejourEnCours(f); if (a.ok && a.raison !== 'bris') S.demarchesDe(e, RX.idsDe(f), sj.id).forEach(function (x) { if (x.etat !== 'ecartee') r.push({ f: f, sj: sj, x: x }); }); });
    return r;
  }
  function signalee(y) { return S.echeance(y.x, jour(), S.options(cfg(), y.f.service).alerte) !== ''; }
  function vueService() {
    if (!MOD.active()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    var svs = s().mesServices().filter(function (x) { return U.App.service === '*' || !U.App.service || x === U.App.service; });
    if (svs.length && svs.every(function (x) { return ouverture(x) === 'ferme'; })) return h('p', { class: 'info', text: 'Dans ce service, « Suivi social » ne s’ouvre que pendant un incident du DPI.' });
    var tout = duService(), ouv = tout.filter(function (y) { return S.ouverte(y.x); }), sig = ouv.filter(signalee), l = vue.demarches === 'echeances' ? sig : vue.demarches === 'closes' ? tout.filter(function (y) { return !S.ouverte(y.x); }) : ouv, ordre = S.ranger(l.map(function (y) { return y.x; }));
    l.sort(function (a, b) { return ordre.indexOf(a.x) - ordre.indexOf(b.x); });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Démarches sociales du service' }), segment('Démarches affichées', [['ouvertes', 'En cours (' + ouv.length + ')'], ['echeances', 'Échéance proche ou dépassée (' + sig.length + ')'], ['closes', 'Terminées']], vue.demarches, function (v) { vue.demarches = v; })),
      l.length ? h('ul', { class: 'tc-fil' }, l.map(function (y) { return carteDemarche(y.f, y.x, { sejour: y.sj.id, patient: (y.sj.chambre ? 'Ch. ' + y.sj.chambre + ' · ' : '') + RX.nomP(y.f) }); })) : h('p', { class: 'info', text: 'Aucune démarche à afficher pour les patients du service.' }),
      h('small', { class: 'muted', text: 'Patients présents seulement. Une démarche s’ouvre depuis le suivi social du patient.' }));
  }

  // ------------------------------------------------------------ Barre et « Aujourd'hui » : ses démarches, ou toutes pour le service social
  var memo = {};
  function aSuivre() {
    try {
      var e = st(), cle = [s().utilisateur.id, Math.floor(Date.now() / 60000), U.App.service, s().evts.length].join('|');
      if (memo.cle !== cle || memo.e !== e) memo = { cle: cle, e: e, r: duService().filter(function (y) { return signalee(y) && (y.x.par === s().utilisateur.id || redacteur(y.f)); }) };
      return memo.r;
    } catch (x) { return []; }
  }
  function informations() {
    var l = aSuivre(), ret = l.filter(function (y) { return S.echeance(y.x, jour(), 0) === 'retard'; });
    if (!l.length) return [];
    return [{ id: 'so-' + jour() + '-' + l.map(function (y) { return y.x.id; }).join(',').slice(0, 300), niveau: ret.length ? 'warn' : 'info', titre: 'Démarches sociales à suivre : ' + l.length + (ret.length ? ', dont ' + ret.length + (ret.length > 1 ? ' échéances dépassées' : ' échéance dépassée') : ''),
      detail: l.slice(0, 6).map(function (y) { return RX.nomP(y.f) + ', ' + y.x.type + ' (' + fr(y.x.echeance) + ')'; }).join(' ; '), ouvrir: function () { vue.demarches = 'echeances'; U.ouvrirFenetre('social', 'service'); } }];
  }

  // ------------------------------------------------------------ Réglages (administrateur : établissement et services ; cadre : ses services)
  var portee = null;
  function panneauReglages() {
    var svs = ((s().roles() || []).indexOf('ADMIN') >= 0 ? ['*'] : []).concat(s().mesServices());
    if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Suivi social' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var brut = (cfg().social || {})[portee], o = S.options(cfg(), portee), zones = {}, mr = coche('Motif obligatoire pour un rectificatif', o.motifRectificatif), ms = coche('Explication obligatoire pour une démarche sans suite', o.motifSansSuite), al = h('input', { type: 'number', min: 0, max: 60, value: o.alerte });
    function lire(t) { return T.lireCibles(t.value.split('\n').map(function (x) { var i = x.indexOf(';'); return i < 0 ? { libelle: x } : { code: x.slice(0, i), libelle: x.slice(i + 1) }; })); }
    async function ecrire(v) { var x = Object.assign({}, cfg().social); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['social', x]]); U.toast('Réglage enregistré.'); } catch (e) { U.alerte(e.message); } }
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Suivi social' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      portee !== '*' ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('p', { class: 'info', text: 'Les notes sont écrites par un rôle que l’établissement crée dans « Rôles et accès » (par exemple « Assistant(e) de service social »), avec l’accès « Écrire les notes et la situation sociale ».' }),
      h('small', { class: 'muted', text: 'Listes : un élément par ligne, « code ; libellé », code facultatif ; « Autre » est toujours ajouté.' }),
      Object.keys(S.LISTES).map(function (k) { var t = zones[k] = h('textarea', { rows: 7 }); t.value = o[k].map(function (c) { return (c.code ? c.code + ' ; ' : '') + c.libelle; }).join('\n'); return h('label', {}, S.LIB_LISTES[k], t); }),
      h('label', { class: 'en-ligne' }, 'Signaler une échéance', al, 'jours avant'), mr.el, ms.el,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var v = { alerte: Number(al.value), motifRectificatif: mr.c.checked, motifSansSuite: ms.c.checked }, vide = '';
        Object.keys(zones).forEach(function (k) { v[k] = lire(zones[k]); if (!v[k].length) vide = S.LIB_LISTES[k]; });
        if (vide) { U.alerte('Indiquez au moins un élément : ' + vide + '.'); return; }
        if (al.value === '' || !Number.isInteger(v.alerte) || v.alerte < 0 || v.alerte > 60) { U.alerte('Le délai va de 0 à 60 jours.'); return; }
        ecrire(v);
      } }, 'Enregistrer'), brut ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(null); } }, portee === '*' ? 'Reprendre les réglages proposés' : 'Revenir aux réglages de l’établissement') : null));
  }

  // ------------------------------------------------------------ Droit d'accès et journal
  function droitAcces(etat, pt) {
    var entete = ['Date', 'Nature', 'Auteur', 'Contenu', 'Suite'], roles = (s().roles && s().roles()) || [];
    function cache(x) { return x.conf && x.conf.tiers ? '[information concernant un tiers, non communiquée]' : !S.litReserve(x, s().utilisateur.id, roles, cfg()) ? '[réservé au service social : texte à demander à son auteur]' : ''; }
    // Écartées pour erreur de patient : elles concernent quelqu'un d'autre
    return S.notesDe(etat, pt.id).filter(function (x) { return !x.ecartee; }).map(function (x) {
      return { libelle: 'Note sociale du ' + lib(x.heure), entete: entete, cellules: [x.heure.replace('T', ' '), x.nature, qui(x), cache(x) || x.texte, x.rectificatifs.map(function (y) { return 'Rectificatif : ' + (cache(x) || y.texte); }).join(' | ')] };
    }).concat((etat.situations[pt.id] || []).map(function (x) {
      return { libelle: 'Situation sociale du ' + RX.quand(x.le), entete: entete, cellules: [T.local(new Date(x.le).getTime()).replace('T', ' '), 'Situation sociale', qui(x), S.CHAMPS_SITUATION.filter(function (c) { return x[c.code]; }).map(function (c) { return c.libelle + ' : ' + x[c.code]; }).join(' | '), ''] };
    }), S.demarchesDe(etat, pt.id).filter(function (x) { return x.etat !== 'ecartee'; }).map(function (x) {
      return { libelle: 'Démarche sociale : ' + x.type, entete: entete, cellules: [T.local(new Date(x.le).getTime()).replace('T', ' '), 'Démarche : ' + x.type, qui(x), [x.organisme, x.texte].filter(Boolean).join(' | '), x.suites.map(function (y) { return S.etat(y.etat).libelle + ' le ' + RX.quand(y.le) + (y.texte ? ' : ' + y.texte : ''); }).join(' | ')] };
    }));
  }
  var LIB = { SOCIAL_NOTE: 'Note sociale', SOCIAL_RECTIFICATIF: 'Note sociale rectifiée', SOCIAL_SITUATION: 'Situation sociale', SOCIAL_DEMARCHE: 'Démarche sociale ouverte', SOCIAL_DEMARCHE_SUIVI: 'Démarche sociale suivie' };
  SIC.modules.completerInterface('social', {
    vues: { patient: vuePatient, service: vueService },
    pastille: function () { return aSuivre().length; }, informations: informations,
    admin: { onglets: function () { return [['social-reglages', 'Suivi social', [panneauReglages()]]]; }, cadre: function () { return [panneauReglages()]; } },
    droitAcces: droitAcces,
    journal: {
      // Le journal ne montre que la nature : le contenu se lit dans le dossier, avec ses restrictions
      resume: function (e) {
        var d = e.data || {}, f = RX.fiches()[d.patientId], x = st().notes[d.id] || st().demarches[d.id] || {}, et = e.type === 'SOCIAL_DEMARCHE_SUIVI' && S.etat(d.etat);
        return (f ? RX.nomP(f) : d.patientId) + (e.type === 'SOCIAL_SITUATION' ? '' : ' — ' + (d.nature || d.type || x.nature || x.type || '')) + (e.type === 'SOCIAL_RECTIFICATIF' ? ' : ' + (d.motif || '') : et ? ' : ' + et.libelle.toLowerCase() : '');
      },
      action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; }
    }
  });
})();
