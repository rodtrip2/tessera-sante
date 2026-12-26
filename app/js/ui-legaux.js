// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Documents légaux — interface (0.164.0). Logique : module-legaux.js ; page d'un document et fichiers PDF :
 * ui-legaux-document.js ; réglages, modèles et destinataires : ui-legaux-reglages.js.
 * Échéances du service, parcours légal d'un patient, envois, pièces reçues, renseignements de la mesure, « Aujourd'hui »,
 * droit d'accès et journal. Un document ouvert remplace la liste, dans le même onglet.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, L = SIC.legaux, RX = U.prescriptions, TC = U.transmissionsCiblees, local = SIC.transmissionsCiblees.local;
  var HEURE = 36e5, JOUR = 24 * HEURE;
  var V = { filtre: 'tout', doc: null, b: null, onglet: 'echeances' };   // document ouvert, brouillon en cours
  var BADGES = { prep: '', sign: 'warn', contre: 'iso', signe: 'iso', envoye: 'ok', attente: '', recu: 'ok', fait: 'ok', sansobjet: '', appel: 'warn', rappel: 'warn', note: 'ok' };
  var NIVEAUX = { retard: 'bad', proche: 'warn', ok: 'ok' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { try { return s().detientCle('legaux') && s().etatModule('legaux') || L.reduire([]); } catch (e) { return L.reduire([]); } }
  var MOD = { id: 'legaux', libelle: 'Documents légaux', ouverture: function () { return 'ouvert'; }, active: function () { return L.fonctionActive(cfg()); }, lecteur: function (roles) { return L.droits.peut(roles, L.LECTURE, cfg()); } };
  /** Un programme de soins continue après la sortie : le service garde l'accès à ses patients, présents ou non. */
  function lit(f) {
    var c = s().compteEffectif() || {}, roles = RX.rolesDans(f.service);
    if (!MOD.active() || !s().detientCle('legaux')) return false;
    var a = SIC.accesClinique.acces({ config: cfg(), roles: roles, lecteur: MOD.lecteur(roles), present: (c.services || []).indexOf(f.service) >= 0 || (c.roles || []).indexOf('ADMIN') >= 0, service: f.service, bris: {}, agent: s().utilisateur.id, patientId: f.id, maintenant: Date.now() });
    return a.ok && a.raison !== 'bris';
  }
  function peut(f, type) { try { return lit(f) && !s().apercu && L.peut(type, RX.rolesDans(f.service), cfg()); } catch (e) { return false; } }
  function mesServices() { return s().mesServices().filter(function (x) { return U.App.service === '*' || !U.App.service || x === U.App.service; }); }
  function libMode(code) { var m = (cfg().modesHospitalisation || SIC.model.CONFIG_DEFAUT.modesHospitalisation).filter(function (x) { return x.code === code; })[0]; return m ? m.libelle : code; }

  // ------------------------------------------------------------ Lecture
  /** Contrôles du juge des mesures d'Isocont ; null si l'agent ne lit pas Isocont. */
  function isocont() {
    try { return SIC.modules.enService('isocont', cfg()) && s().ouvert('isocont') ? s().etatModule('isocont') : null; } catch (e) { return null; }
  }
  function documents(f) {
    var e = isocont(), t = Date.now();
    return L.documents(f, st(), { config: cfg(), maintenant: t, ids: RX.idsDe(f), isocont: e ? SIC.modules.lire('isocont.suiviJuge', e, { maintenant: t }) : null });
  }
  var memo = {};
  /** Patients des services affichés qui ont une mesure ou un document : [{ f, r }], gardé une minute. */
  function patients() {
    if (!MOD.active() || !s().detientCle('legaux')) return [];
    var e = st(), i = isocont(), fs = RX.fiches(), cle = [Math.floor(Date.now() / 60000), U.App.service, s().utilisateur.id, s().evts.length].join('|');
    if (memo.cle === cle && memo.e === e && memo.i === i && memo.fs === fs && memo.c === cfg()) return memo.l;
    var svs = mesServices(), l = Object.keys(fs).map(function (k) { return fs[k]; }).filter(function (f) { return f && !f.fusionneDans && !f.supprime && svs.indexOf(f.service) >= 0 && lit(f); })
      .map(function (f) { return { f: f, r: documents(f) }; }).filter(function (x) { return x.r.documents.length || (x.r.options.portee === 'tout' && x.r.mesures.some(function (p) { return p.fin === null; })); })
      .sort(function (a, b) { return RX.nomP(a.f).localeCompare(RX.nomP(b.f), 'fr'); });
    memo = { cle: cle, e: e, i: i, fs: fs, c: cfg(), l: l };
    return l;
  }
  function tous() { var r = []; patients().forEach(function (x) { x.r.documents.forEach(function (e) { r.push({ f: x.f, e: e, r: x.r }); }); }); return r; }
  /** Document ouvert, relu dans l'état à jour ; null s'il n'est plus attendu. */
  function courant() {
    var d = V.doc, f = d && RX.fiches()[d.patient];
    if (!f || !lit(f)) return null;
    var r = documents(f), e = r.documents.filter(function (x) { return x.cle === d.cle && (x.periode ? x.periode.adm : 0) === d.adm; })[0];
    return e ? { f: f, e: e, r: r } : null;
  }

  // ------------------------------------------------------------ Dates en clair
  function jourClair(t) { var d = new Date(t), o = { weekday: 'short', day: 'numeric', month: 'short' }; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString('fr-FR', o); }
  function quand(t) { var d = new Date(t); return jourClair(t) + ', ' + d.getHours() + ' h' + (d.getMinutes() ? ' ' + String(d.getMinutes()).padStart(2, '0') : ''); }
  function echeance(e) { return e.due === null ? (e.fini && e.date ? quand(e.date) : 'Sans date limite') : L.aHeure(e.due) ? quand(e.due) : jourClair(e.due); }
  function duree(x) { return x < HEURE ? Math.max(1, Math.round(x / 6e4)) + ' min' : x < 2 * JOUR ? Math.floor(x / HEURE) + ' h' : Math.floor(x / JOUR) + ' j'; }
  function reste(e) {
    var t = Date.now();
    if (e.fini) return e.date ? 'le ' + quand(e.date) + (typeof e.due === 'number' && e.date > e.due ? ', après l’échéance' : '') : '';
    if (e.statut === 'signe' && !e.type.juge && e.ty !== 'avis') return 'signé le ' + quand(e.date) + ', à envoyer';
    if (e.due === null) return '';
    return e.due < t ? 'dépassé de ' + duree(t - e.due) : typeof e.ouv === 'number' && t < e.ouv ? 'à partir du ' + jourClair(e.ouv) : 'reste ' + duree(e.due - t);
  }

  // ------------------------------------------------------------ Actions sur un document attendu
  function ouvert(id) { return s().ouvert(id); }
  /** Formulaire d'Isocont (information des proches, envoi au juge) que l'agent peut ouvrir. */
  function peutIsocont(nom) { try { return SIC.modules.peutProposer('legaux', nom, cfg(), ouvert) && s().peut(nom === 'isocont.tiers' ? 'TIERS' : 'JLD') && !s().apercu; } catch (e) { return false; } }
  function dansIsocont(nom, v) { try { return SIC.modules.proposer('legaux', nom, v, cfg(), ouvert); } catch (e) { U.alerte(e.message); } }
  function aSigner(x) { return L.DOCUMENTS[x.e.ty].sig === 'med' ? peut(x.f, 'LEGAUX_SIGNATURE') : peut(x.f, 'LEGAUX_DECISION'); }
  /** Geste attendu de l'agent sur ce document : { texte, fn, moi (il lui revient) } ; null s'il n'y a rien à ouvrir. */
  function geste(x) {
    var e = x.e, t = e.type;
    if (t.appel) return !e.fini && e.mesure && peutIsocont('isocont.tiers') ? { texte: 'Noter l’appel', moi: true, fn: function () { dansIsocont('isocont.tiers', { mesure: e.mesure.mesure }); } } : null;
    if (t.ext) {
      if (e.fini) return null;
      if (e.ty === 'ijuge') return e.mesure && peutIsocont('isocont.jld') ? { texte: 'Noter la décision', moi: true, fn: function () { dansIsocont('isocont.jld', { mesure: e.mesure.mesure, nature: 'DECISION' }); } } : null;
      return peut(x.f, 'LEGAUX_FAIT') ? { texte: 'Noter la réception', moi: true, fn: function () { modaleFait(x, 'fait'); } } : null;
    }
    var signer = aSigner(x), preparer = peut(x.f, 'LEGAUX_ENVOI'), fn = function () { ouvrir(x); };
    if (e.fini) return e.doc ? { texte: 'Voir', fn: fn } : null;
    if (e.statut === 'signe') return { texte: preparer ? 'Envoyer' : 'Voir', moi: preparer, fn: fn };
    if (e.attend) return { texte: preparer ? 'Préparer' : 'Voir', fn: fn };
    if (e.statut === 'contre') return { texte: signer ? 'Contresigner' : 'Voir', moi: signer, fn: fn };
    if (signer) return { texte: t.sig === 'med' ? 'Compléter et signer' : 'Signer', moi: true, fn: fn };
    return { texte: preparer && e.statut === 'prep' ? 'Préparer' : 'Voir', moi: preparer && e.statut === 'prep', fn: fn };
  }
  function ouvrir(x) {
    V.doc = { patient: x.f.id, cle: x.e.cle, adm: x.e.periode ? x.e.periode.adm : 0, onglet: V.onglet }; V.b = null;
    if (U.tracerConsultation) U.tracerConsultation(x.f, 'legaux', x.e.libelle);
    U.rendreContenu(); window.scrollTo(0, 0);
  }
  function fermer() { V.doc = null; V.b = null; U.rendreContenu(); }
  function bouton(x) {
    var g = geste(x);
    return g ? h('button', { class: 'btn' + (g.moi && (x.e.niveau === 'retard' || x.e.niveau === 'proche') ? ' primaire' : ''), type: 'button', 'aria-label': g.texte + ' : ' + x.e.libelle + ', ' + RX.nomP(x.f), onclick: g.fn }, g.texte) : null;
  }
  function badgeStatut(e) { return e.attend && e.statut !== 'contre' ? h('span', { class: 'badge iso', text: 'Attend le psychiatre' }) : h('span', { class: 'badge ' + BADGES[e.statut], text: L.STATUTS[e.statut] }); }
  function base(f, x) { return Object.assign({ patientId: x && x.doc ? x.doc.patientId : f.id, service: (x && x.service) || f.service, adm: x && x.periode ? x.periode.adm : 0, nom: RX.moi() }); }

  // ------------------------------------------------------------ Formulaires
  /** Médecins proposés par le service, avec leur qualité. */
  function medecins(sv) { return SIC.medecins.proposes(cfg(), { service: sv }).map(function (m) { return { nom: m.nom, qualite: qualiteDe(m) }; }); }
  function qualiteDe(m) { return !m ? '' : m.fonction === 'psychiatre' ? 'psychiatre' : m.fonction === 'interne' ? 'interne' : 'medecin'; }
  function noms(sv) { return medecins(sv).map(function (m) { return m.nom; }); }
  /** Pièce reçue, document fait hors de Tessera, ou sans objet. */
  function modaleFait(x, etat) {
    var e = x.e, ext = e.type.ext, q = RX.champDate(ext ? 'Date et heure de la pièce' : 'Date et heure du document', local(Date.now()), true), med = e.type.sig === 'med', qui = med ? TC.champListe('Signé par', noms(e.service), '', e.ty === 'c24') : null, motif = h('input', { type: 'text', maxlength: 300 });
    var sens = e.type.sens ? h('select', {}, h('option', { value: 'maintien', text: 'Maintien de l’hospitalisation complète' }), h('option', { value: 'mainlevee', text: 'Mainlevée de l’hospitalisation complète' })) : null;
    return U.modale((etat === 'sansobjet' ? 'Sans objet : ' : ext ? 'Pièce reçue : ' : 'Fait hors de Tessera : ') + e.libelle, h('div', { class: 'pile' }, h('p', { class: 'muted', text: RX.nomP(x.f) }),
      etat === 'sansobjet' ? null : q.el, etat === 'sansobjet' ? null : qui && qui.el, sens ? h('label', {}, 'Décision', sens) : null, h('label', {}, etat === 'sansobjet' ? 'Pourquoi (obligatoire)' : 'Précision (facultatif)', motif),
      h('small', { class: 'muted', text: etat === 'sansobjet' ? 'Le document ne sera plus demandé pour cette échéance.' : 'Les échéances suivantes sont calculées depuis cette date.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        await s().enregistrer('LEGAUX_FAIT', Object.assign(base(x.f, e), { cle: e.cle, ty: e.ty, etat: etat, date: etat === 'sansobjet' ? '' : q.lire(), auteur: qui ? qui.lire() : '', motif: motif.value, sens: sens ? sens.value : 'maintien' }));
        U.toast('Enregistré.'); if (V.doc && V.doc.cle === e.cle) fermer();
      } }]);
  }
  /** Expertise ordonnée par le juge : la date limite de sa décision est prolongée (art. L. 3211-12-1). */
  function modaleExpertise(x) {
    var e = x.e, q = h('input', { type: 'date', max: local(Date.now()).slice(0, 10) }), lim = h('input', { type: 'date' }), motif = h('input', { type: 'text', maxlength: 300 }), res = h('p', { class: 'info', 'aria-live': 'polite', hidden: true });
    function apercu() { res.hidden = !L.ms(q.value); if (!res.hidden) res.textContent = L.prolonger(e.due, { date: q.value, limite: lim.value }).expl; }
    q.addEventListener('change', apercu); lim.addEventListener('change', apercu);
    return U.modale('Expertise ordonnée par le juge', h('div', { class: 'pile' }, h('p', { class: 'muted', text: RX.nomP(x.f) }),
      h('label', {}, 'Date de l’ordonnance', q), h('label', {}, 'Date limite fixée par le juge (facultatif)', lim), h('label', {}, 'Précision (facultatif)', motif), res,
      h('small', { class: 'muted', text: 'Le délai est prolongé de 14 jours au plus à compter de l’ordonnance. N’écrivez ici aucun élément médical.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        await s().enregistrer('LEGAUX_FAIT', Object.assign(base(x.f, e), { cle: e.cle, ty: 'juge', etat: 'expertise', date: L.dateHeure(q.value), limite: L.dateHeure(lim.value), motif: motif.value }));
        U.toast('Enregistré. L’échéance est recalculée.');
      } }], { focus: q });
  }
  /** `fait` : pièce, document noté ou expertise à retirer ; absent pour un document de Tessera. */
  function modaleAnnuler(x, fait) {
    var signe = !fait && x.e.doc.signature, motif = h('input', { type: 'text', maxlength: 300 });
    return U.modale((fait ? 'Retirer cette saisie : ' + (fait === x.e.expertise ? 'expertise, ' : '') : signe ? 'Remplacer : ' : 'Abandonner : ') + x.e.libelle, h('div', { class: 'pile' }, h('p', { text: signe ? 'Un document signé ne se modifie pas. Il est écarté, reste au journal, et un nouveau document est à établir. S’il est déjà parti, prévenez ses destinataires.' : 'La saisie est écartée et reste au journal.' }), h('label', {}, 'Motif (obligatoire)', motif)),
      [{ texte: 'Annuler' }, { texte: signe ? 'Remplacer' : 'Écarter', classe: 'danger', action: async function () {
        var d = base(x.f, x.e); if (fait) { d.fait = fait.id; d.patientId = fait.patientId; } else d.doc = x.e.doc.id;
        d.motif = motif.value; await s().enregistrer('LEGAUX_ANNULATION', d); U.toast('Enregistré.'); V.b = null; if (!signe) fermer();
      } }], { focus: motif });
  }
  /** Document créé à la demande : programme de soins, réintégration, levée, sortie non accompagnée. */
  function creer(f, p, ty) {
    async function faire(prevue) {
      var id = 'DL-' + SIC.crypto.hex(SIC.crypto.aleatoire(8)), e = { ty: ty, cle: ty + ':' + id, periode: p, service: f.service };
      await s().enregistrer('LEGAUX_DOC', Object.assign(base(f, e), { doc: id, cle: e.cle, ty: ty, mode: p.mode, etape: 'prep', prevue: prevue || '' }));
      ouvrir({ f: f, e: Object.assign(e, { libelle: L.DOCUMENTS[ty].l }) });
    }
    if (ty !== 'sortie') return faire().catch(function (x) { U.alerte(x.message); });
    var q = RX.champDate('Date et heure de la sortie', '', false);
    return U.modale('Sortie non accompagnée — ' + RX.nomP(f), h('div', { class: 'pile' }, q.el), [{ texte: 'Annuler' }, { texte: 'Préparer', classe: 'primaire', action: async function () { if (!q.lire()) throw new Error('Indiquez la date et l’heure de la sortie.'); await faire(q.lire()); } }]);
  }
  /** Renseignements de la mesure : heure d'admission, certificat d'admission, demandeur, et reprise d'un suivi déjà commencé. */
  function modaleSuivi(f, p) {
    var x = p.suivi || { demandeur: {} }, R = p.reprise, reprend = p.aReprendre || !!R, adm = RX.champDate('Admission', local(p.debut), false), cert = TC.champListe('Certificat d’admission établi par', noms(f.service), x.certificateur, false);
    var nom = h('input', { type: 'text', maxlength: 120, value: x.demandeur.nom || '' }), lien = h('input', { type: 'text', maxlength: 80, value: x.demandeur.lien || '' }), contact = h('input', { type: 'text', maxlength: 300, value: x.demandeur.contact || '' });
    var forme = h('select', {}, h('option', { value: 'HC', text: 'Hospitalisation complète' }), h('option', { value: 'PS', text: 'Programme de soins', selected: !!R && R.forme === 'PS' }));
    var mt = RX.champDate(p.prefet ? 'Dernier certificat mensuel : date de l’examen' : 'Première décision de maintien (après les 72 heures)', R ? (p.prefet ? R.examen : R.maintien) : '', false), jg = RX.champDate('Dernière décision du juge', R ? R.juge : '', false);
    return U.modale('Mesure de soins — ' + RX.nomP(f), h('div', { class: 'pile' }, adm.el, cert.el, h('small', { class: 'muted', text: 'Ce médecin ne peut pas établir ensuite le certificat des 24 heures ni celui des 72 heures.' }),
      p.mode === 'SPI' || p.prefet ? null : h('fieldset', { class: 'pile' }, h('legend', { text: 'Personne ayant demandé les soins' }), h('div', { class: 'grille-2' }, h('label', {}, 'Nom et prénom', nom), h('label', {}, 'Lien avec le patient', lien)), h('label', {}, 'Téléphone ou adresse', contact)),
      reprend ? h('fieldset', { class: 'pile' }, h('legend', { text: 'Reprise d’un suivi déjà commencé' }), h('p', { class: 'muted', text: 'Rien n’est réclamé avant aujourd’hui. Ces dates servent à calculer les prochaines échéances.' }), h('label', {}, 'Forme actuelle des soins', forme), mt.el, jg.el) : null),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var a = adm.lire(), d = Object.assign(base(f, { periode: p }), { admission: a && (L.ms(a) !== p.debut || x.admission) ? a : x.admission || '', certificateur: cert.lire(), demandeur: { nom: nom.value, lien: lien.value, contact: contact.value } });
        if (reprend) { d.reprise = { au: (R && R.au) || local(Date.now()), forme: forme.value, juge: jg.lire(), maintien: p.prefet ? '' : mt.lire(), examen: p.prefet ? mt.lire() : '' }; }
        await s().enregistrer('LEGAUX_SUIVI', d); U.toast('Enregistré. Les échéances sont recalculées.');
      } }], { large: true });
  }

  // ------------------------------------------------------------ Échéances du service
  function indisponible() {
    if (!MOD.active()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    if (!s().detientCle('legaux')) return h('p', { class: 'muted', text: 'Vous n’avez pas encore accès à ce module.' });
    return null;
  }
  /** Écran d'un onglet : le document ouvert depuis cet onglet, sinon la liste. */
  function ecran(code, liste) {
    return function () {
      V.onglet = code;
      var non = indisponible(); if (non) return non;
      if (V.doc && V.doc.onglet === code) { var c = courant(); if (c) return U.legaux.pageDocument(c); V.doc = null; V.b = null; }
      return liste();
    };
  }
  function ligne(x, o) {
    var e = x.e;
    return h('li', { class: 'lg-ligne', 'data-document': e.cle, 'data-patient': x.f.id },
      h('div', { class: 'lg-date' }, h('span', { class: 'badge ' + (NIVEAUX[e.niveau] || ''), text: echeance(e) }), h('small', { text: reste(e) })),
      h('div', { class: 'lg-quoi' }, h('b', { text: e.libelle }), o && o.patient ? h('small', { text: [RX.nomP(x.f), libMode(e.mode), e.base].filter(Boolean).join(' · ') }) : null,
        o && o.pourquoi && e.expl ? h('details', {}, h('summary', { text: 'Pourquoi cette date ?' }), h('p', { text: e.expl }), h('p', { text: 'Texte : ' + e.type.art + ' du code de la santé publique.' })) : null,
        e.expertise ? h('small', { text: 'Expertise ordonnée le ' + L.fr(L.ms(e.expertise.date)) + (e.due > e.initiale ? ' : délai prolongé.' : ' : échéance inchangée.') + (e.expertise.motif ? ' ' + e.expertise.motif : '') }) : null,
        e.statut === 'sansobjet' && e.fait ? h('small', { text: e.fait.motif }) : null,
        !e.fini && (e.type.appel || e.ty === 'ijuge') && !geste(x) ? h('small', { text: 'À noter dans Isocont par un agent qui en a le droit.' }) : null),
      badgeStatut(e), h('div', { class: 'rx-actions' }, bouton(x), o && o.pourquoi && e.fait && peut(x.f, 'LEGAUX_ANNULATION') ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Retirer : ' + e.libelle, onclick: function () { modaleAnnuler(x, e.fait); } }, 'Retirer') : null,
        e.ty === 'juge' && !e.fini && !e.expertise && peut(x.f, 'LEGAUX_FAIT') ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Expertise ordonnée par le juge, ' + RX.nomP(x.f), onclick: function () { modaleExpertise(x); } }, 'Expertise ordonnée') : null,
        o && o.pourquoi && e.expertise && !e.fini && peut(x.f, 'LEGAUX_ANNULATION') ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Retirer l’expertise ordonnée le ' + L.fr(L.ms(e.expertise.date)), onclick: function () { modaleAnnuler(x, e.expertise); } }, 'Retirer l’expertise') : null));
  }
  var FILTRES = [['tout', 'Tout', function () { return true; }], ['prep', 'À préparer', function (e) { return e.statut === 'prep' && !!e.type.sig; }], ['sign', 'À signer', function (e) { return (e.statut === 'sign' || e.statut === 'contre' || e.statut === 'prep') && !!e.type.sig && !e.attend; }],
    ['juge', 'Juge', function (e) { return !!e.type.juge || e.ty === 'avis'; }], ['iso', 'Isolement et contention', function (e) { return !!e.type.iso; }]];
  function groupe(e) {
    var t = Date.now(), a = L.fin(t);
    return e.due === null || (e.statut === 'signe' && e.niveau === 'proche') ? 1 : e.due < t ? 0 : e.due <= a ? 1 : e.due <= L.fin(L.jours(t, 1)) ? 2 : e.due <= L.fin(L.jours(t, 7)) ? 3 : 4;
  }
  function vueEcheances() {
    var l = tous().filter(function (x) { return !x.e.fini && (x.e.due === null || x.e.due - Date.now() < L.HORIZON); }), actif = FILTRES.filter(function (x) { return x[0] === V.filtre; })[0] || FILTRES[0], vu = l.filter(function (x) { return actif[2](x.e); });
    var rang = L.ranger(vu.map(function (x) { return x.e; })); vu.sort(function (a, b) { return rang.indexOf(a.e) - rang.indexOf(b.e); });
    var reprises = patients().filter(function (x) { return x.r.options.portee === 'tout' && peut(x.f, 'LEGAUX_SUIVI'); }).map(function (x) { return { f: x.f, p: x.r.mesures.filter(function (p) { return p.aReprendre; })[0] }; }).filter(function (x) { return x.p; });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Documents légaux : échéances' })),
      h('div', { class: 'segment rx-segment lg-filtres', role: 'group', 'aria-label': 'Documents affichés' }, FILTRES.map(function (x) { var n = l.filter(function (y) { return x[2](y.e); }).length; return h('button', { type: 'button', class: 'segment-choix' + (x === actif ? ' actif' : ''), 'aria-pressed': x === actif ? 'true' : 'false', onclick: function () { V.filtre = x[0]; U.rendreContenu(); } }, x[1] + ' (' + n + ')'); })),
      reprises.length ? h('section', { class: 'rx-categorie' }, h('h2', { text: 'Suivi à reprendre (' + reprises.length + ')' }), h('p', { class: 'muted', text: 'Mesures commencées avant l’usage de ce module : indiquez les dernières dates connues pour calculer les suivantes.' }),
        h('ul', { class: 'lg-liste' }, reprises.map(function (x) { return h('li', { class: 'lg-ligne', 'data-reprise': x.f.id }, h('div', { class: 'lg-quoi' }, h('b', { text: RX.nomP(x.f) }), h('small', { text: libMode(x.p.mode) + ', depuis le ' + L.fr(x.p.debut) })), h('button', { class: 'btn', type: 'button', 'aria-label': 'Reprendre le suivi de ' + RX.nomP(x.f), onclick: function () { modaleSuivi(x.f, x.p); } }, 'Reprendre le suivi')); }))) : null,
      ['En retard', 'Aujourd’hui', 'Demain', 'Dans les 7 jours', 'Plus tard'].map(function (t, i) {
        var g = vu.filter(function (x) { return groupe(x.e) === i; });
        return g.length ? h('section', { class: 'rx-categorie', 'data-groupe': i }, h('h2', { text: t + ' (' + g.length + ')' }), h('ul', { class: 'lg-liste' }, g.map(function (x) { return ligne(x, { patient: true }); }))) : null;
      }), vu.length ? null : h('p', { class: 'info', text: 'Aucun document dans cette liste.' }),
      h('small', { class: 'muted', text: 'Échéances des 60 prochains jours. Tessera calcule et rappelle ; il n’envoie rien. Le dossier du patient reste la référence.' }));
  }

  // ------------------------------------------------------------ Parcours légal d'un patient
  function vuePatient() {
    var l = patients(), c = l.filter(function (x) { return x.f.id === RX.choix.patient; })[0] || l[0];
    if (!c) return h('div', { class: 'pile' }, h('h1', { text: 'Parcours légal' }), h('p', { class: 'info', text: 'Aucun patient en soins sans consentement, en isolement ou en contention dans ces services.' }));
    if (V.vu !== c.f.id) { V.vu = c.f.id; if (U.tracerConsultation) U.tracerConsultation(c.f, 'legaux', ''); }
    var f = c.f, r = c.r, tout = r.options.portee === 'tout', act = r.mesures.filter(function (p) { return p.fin === null; }).pop(), finies = r.mesures.filter(function (p) { return p !== act; }).reverse(), iso = r.documents.filter(function (e) { return !e.periode; }), sj = RX.sejourEnCours(f);
    function lignes(l) { return h('ul', { class: 'lg-liste' }, L.ranger(l).map(function (e) { return ligne({ f: f, e: e, r: r }, { pourquoi: true }); })); }
    function de(p) { return r.documents.filter(function (e) { return e.periode === p; }); }
    var nouveaux = act && tout && !act.aReprendre && peut(f, 'LEGAUX_DOC') ? ['prog', 'reint', 'levee', 'sortie'].filter(function (ty) { return L.suivi(r.options, ty) && (ty === 'reint' ? act.forme === 'PS' : ty === 'prog' || ty === 'levee' || act.forme === 'HC'); }) : [];
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Parcours légal' }), h('label', { class: 'en-ligne' }, 'Patient', h('select', { class: 'rx-choix-patient', onchange: function (e) { RX.choix.patient = e.target.value; U.rendreContenu(); } }, l.map(function (x) { return h('option', { value: x.f.id, text: RX.nomP(x.f), selected: x === c }); })))),
      h('div', { class: 'rx-patient' }, h('b', { text: RX.nomP(f) }), [f.naissance ? 'né(e) le ' + f.naissance.split('-').reverse().join('/') : '', f.ipp ? 'identifiant ' + f.ipp : '', sj ? (sj.chambre ? 'chambre ' + sj.chambre : 'hospitalisé(e)') : 'sorti(e)'].filter(Boolean).map(function (x) { return h('span', { text: x }); }),
        act ? h('span', { class: 'badge iso', text: libMode(act.mode) }) : null, act && tout ? h('span', { class: 'badge', text: act.forme === 'PS' ? 'Programme de soins' : 'Hospitalisation complète' }) : null),
      act && act.mainlevee && tout ? h('p', { class: 'alerte', text: 'Mainlevée de l’hospitalisation complète décidée par le juge : établissez un programme de soins ou la levée, et corrigez le mode de soins dans la fiche du patient.' }) : null,
      act && tout ? h('section', { class: 'rx-categorie' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Mesure de soins' }), peut(f, 'LEGAUX_SUIVI') ? h('button', { class: 'btn petit', type: 'button', onclick: function () { modaleSuivi(f, act); } }, act.aReprendre ? 'Reprendre le suivi' : 'Renseigner la mesure') : null),
        h('p', { text: 'Admission le ' + (act.heureConnue ? L.frH(act.debut) : L.fr(act.debut)) + '.' + (act.suivi && act.suivi.certificateur ? ' Certificat d’admission : ' + act.suivi.certificateur + '.' : '') + (act.suivi && act.suivi.demandeur.nom ? ' Soins demandés par ' + act.suivi.demandeur.nom + (act.suivi.demandeur.lien ? ' (' + act.suivi.demandeur.lien + ')' : '') + '.' : '') }),
        act.heureConnue ? null : h('p', { class: 'alerte', text: 'L’heure d’admission n’est pas connue : les délais de 24 et 72 heures se comptent d’heure à heure. Indiquez-la dans « Renseigner la mesure ».' }),
        act.aReprendre ? h('p', { class: 'info', text: 'Mesure commencée avant l’usage de ce module : aucune échéance n’est calculée tant que le suivi n’est pas repris.' }) : null,
        nouveaux.length ? h('div', { class: 'rx-actions' }, h('b', { text: 'Nouveau document' }), nouveaux.map(function (ty) { return h('button', { class: 'btn', type: 'button', 'data-nouveau': ty, onclick: function () { creer(f, act, ty); } }, { prog: 'Programme de soins', reint: 'Réintégration', levee: 'Levée des soins', sortie: 'Sortie non accompagnée' }[ty]); })) : null) : null,
      act && tout && de(act).length ? h('section', { class: 'rx-categorie' }, h('h2', { text: 'Soins sans consentement' }), lignes(de(act))) : null,
      iso.length ? h('section', { class: 'rx-categorie' }, h('h2', { text: 'Isolement et contention' }), lignes(iso)) : null,
      tout ? finies.filter(function (p) { return de(p).length; }).map(function (p) { return h('details', { class: 'rx-categorie', open: de(p).some(function (e) { return !e.fini; }) }, h('summary', { text: 'Mesure du ' + L.fr(p.debut) + ' au ' + L.fr(p.fin) + ' (' + libMode(p.mode) + ')' }), lignes(de(p))); }) : null);
  }

  // ------------------------------------------------------------ Envois
  function vueEnvois() {
    var t = tous(), l = t.filter(function (x) { return x.e.statut === 'signe'; }), env = t.filter(function (x) { return x.e.doc && x.e.doc.envoi; }).sort(function (a, b) { return a.e.doc.envoi.date < b.e.doc.envoi.date ? 1 : -1; });
    function ligneEnvoi(x) {
      var v = x.e.doc.envoi, r = L.destinataires(x.r.options, x.e.ty, x.e.mode, x.e.doc);
      return h('li', { class: 'lg-ligne', 'data-envoi': x.e.cle }, h('div', { class: 'lg-quoi' }, h('b', { text: x.e.libelle }), h('small', { text: RX.nomP(x.f) + ' · ' + (v ? v.destinataires.map(function (d) { return d.l + (d.moyen ? ' (' + d.moyen + ')' : ''); }) : r.map(function (k) { return x.r.options.destinataires[k].l; })).join(', ') })),
        v ? h('small', { text: 'Envoyé le ' + quand(L.ms(v.date)) + (v.pieces.length ? ', avec : ' + v.pieces.join(', ') : '') + (v.depot ? ' (dépôt : ' + v.depot + ')' : '') }) : h('span', { class: 'badge ' + (NIVEAUX[x.e.niveau] || ''), text: echeance(x.e) }), bouton(x));
    }
    return h('div', { class: 'pile' }, h('h1', { text: 'Documents légaux : envois' }), h('section', { class: 'rx-categorie' }, h('h2', { text: 'Signés, à envoyer (' + l.length + ')' }), l.length ? h('ul', { class: 'lg-liste' }, l.map(ligneEnvoi)) : h('p', { class: 'muted', text: 'Rien à envoyer.' })),
      h('section', { class: 'rx-categorie' }, h('h2', { text: 'Registre des envois' }), env.length ? h('ul', { class: 'lg-liste' }, env.slice(0, 100).map(ligneEnvoi)) : h('p', { class: 'muted', text: 'Aucun envoi noté.' })));
  }

  // ------------------------------------------------------------ Barre et « Aujourd'hui » : ce qui revient à l'agent
  function aFaire() { try { return tous().filter(function (x) { var g; return (x.e.niveau === 'retard' || x.e.niveau === 'proche') && (g = geste(x)) && g.moi && !(typeof x.e.ouv === 'number' && x.e.ouv > Date.now()); }); } catch (e) { return []; } }
  function informations() {
    var l = aFaire(), ret = l.filter(function (x) { return x.e.niveau === 'retard'; });
    if (!l.length) return [];
    return [{ id: 'lg-' + local(Date.now()).slice(0, 13) + '-' + l.length, niveau: ret.length ? 'bad' : 'warn', titre: 'Documents légaux à traiter : ' + l.length + (ret.length ? ', dont ' + ret.length + ' en retard' : ''),
      detail: l.slice(0, 6).map(function (x) { return RX.nomP(x.f) + ', ' + x.e.libelle + ' (' + echeance(x.e) + ')'; }).join(' ; '), ouvrir: function () { V.filtre = 'tout'; V.doc = null; U.ouvrirFenetre('legaux', 'echeances'); } }];
  }

  // ------------------------------------------------------------ Droit d'accès et journal
  function droitAcces(etat, pt) {
    var entete = ['Date', 'Document', 'Signataire', 'Contenu', 'Envoi'];
    return Object.keys(etat.docs).map(function (k) { return etat.docs[k]; }).filter(function (d) { return d.patientId === pt.id && d.signature && !d.annule; }).map(function (d) {
      // Le destinataire « personne ayant demandé les soins » est un tiers : son nom n'est pas dans ces lignes
      return { libelle: L.DOCUMENTS[d.ty].l + ' du ' + L.frH(L.ms(d.signature.examen)), entete: entete, cellules: [d.signature.examen.replace('T', ' '), L.DOCUMENTS[d.ty].l, d.signature.signataire + (d.contreseing ? ', contresigné par ' + d.contreseing.signataire : ''), Object.keys(d.textes).map(function (n) { return n + ' : ' + d.textes[n]; }).join(' | '), d.envoi ? d.envoi.date.replace('T', ' ') + ', ' + d.envoi.destinataires.map(function (x) { return x.l; }).join(', ') : ''] };
    });
  }
  var LIB = { LEGAUX_DOC: 'Document légal préparé', LEGAUX_PAPIER: 'Signature sur papier notée', LEGAUX_ENVOI: 'Envoi noté', LEGAUX_FAIT: 'Pièce ou document noté', LEGAUX_SUIVI: 'Mesure de soins renseignée', LEGAUX_ANNULATION: 'Document légal écarté', LEGAUX_SIGNATURE: 'Document médical signé', LEGAUX_DECISION: 'Document signé pour la direction' };
  SIC.modules.completerInterface('legaux', {
    vues: { echeances: ecran('echeances', vueEcheances), patient: ecran('patient', vuePatient), envois: ecran('envois', vueEnvois) },
    pastille: function () { return aFaire().length; }, informations: informations,
    admin: { onglets: function () { return [['legaux-reglages', 'Documents légaux', U.legaux.panneaux()]]; }, cadre: function () { return U.legaux.panneaux(); } },
    droitAcces: droitAcces,
    journal: {
      // Ni texte médical ni nom du demandeur
      resume: function (e) {
        var d = e.data || {}, f = RX.fiches()[d.patientId], x = st().docs[d.doc] || st().faits[d.fait] || st().expertises[d.fait] || {}, ty = L.DOCUMENTS[d.ty || x.ty];
        return (f ? RX.nomP(f) : d.patientId) + (ty ? ' — ' + ty.l : '') + (e.type === 'LEGAUX_FAIT' ? ' : ' + (d.etat === 'expertise' ? 'expertise ordonnée le ' + L.fr(L.ms(d.date)) : d.etat === 'sansobjet' ? 'sans objet' : 'fait ou reçu') : e.type === 'LEGAUX_ANNULATION' ? ' : ' + (d.motif || '') : d.contre ? ' : contreseing' : '');
      },
      action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; }
    }
  });
  U.legaux = { V: V, etat: st, peut: peut, aSigner: aSigner, base: base, fermer: fermer, documents: documents, courant: courant, libMode: libMode, medecins: medecins, qualiteDe: qualiteDe, echeance: echeance, reste: reste, quand: quand, badgeStatut: badgeStatut, NIVEAUX: NIVEAUX, peutIsocont: peutIsocont, dansIsocont: dansIsocont, modaleFait: modaleFait, modaleAnnuler: modaleAnnuler, ouvrir: ouvrir, isocont: isocont };
})();
