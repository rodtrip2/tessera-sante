// SPDX-License-Identifier: EUPL-1.2
/*
 * Information médicale — actes ambulatoires (0.161.0), interface : liste du mois, événements de l'agenda à relever, saisie d'un
 * acte (un patient, ou plusieurs pour un groupe), codage du suivi, fichier. Logique : recueil-actes.js.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, R = SIC.recueil, A = SIC.recueilActes, RX = U.prescriptions, C = U.recueil;
  var vue = { mois: '', filtre: 'toutes' }, JOURS_AGENDA = 14;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { return C.etat(); }
  function nom(l, code) { var x = A.trouver(l, code); return x ? x.libelle : ''; }
  function services() { return C.mesServices().filter(function (sv) { return R.options(cfg(), sv).ambulatoire; }); }
  function peut(sv, type) { try { return C.MOD.active() && !s().apercu && s().detientCle('recueil') && R.peut(type, RX.rolesDans(sv), cfg()); } catch (e) { return false; } }
  function lit(sv) { return C.MOD.active() && s().detientCle('recueil') && C.MOD.lecteur(RX.rolesDans(sv)); }
  function identifiant() { return 'AC' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  /** Fiche en vigueur d'un patient (après une fusion). */
  function ficheDe(id) { var f = RX.fiches()[id]; return f && f.fusionneDans ? RX.fiches()[f.fusionneDans] || f : f; }
  function completer(f, a) { return R.actes.completer(st(), f, a, { config: cfg(), maintenant: Date.now(), ids: RX.idsDe(f) }); }
  function actesDe(de, a) {
    var e = st(), svs = services().filter(lit);
    return Object.keys(e.actes || {}).map(function (k) { return e.actes[k]; }).filter(function (x) { return svs.indexOf(x.service) >= 0 && x.date.slice(0, 7) >= de && x.date.slice(0, 7) <= a; })
      .map(function (x) { var f = ficheDe(x.patientId); return f ? { f: f, r: completer(f, x) } : null; }).filter(Boolean)
      .sort(function (x, y) { return x.r.date > y.r.date ? -1 : x.r.date < y.r.date ? 1 : RX.nomP(x.f).localeCompare(RX.nomP(y.f), 'fr'); });
  }
  /** Patients proposés pour un service : les siens, et ceux pour lesquels il a déjà relevé un acte. */
  function patientsDe(sv) {
    var o = {}, e = st();
    Object.keys(RX.fiches()).forEach(function (k) { var f = RX.fiches()[k]; if (f && !f.fusionneDans && !f.supprime && f.service === sv) o[f.id] = f; });
    Object.keys(e.actes || {}).forEach(function (k) { var x = e.actes[k], f = x.service === sv ? ficheDe(x.patientId) : null; if (f && !f.supprime) o[f.id] = f; });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return RX.nomP(a).localeCompare(RX.nomP(b), 'fr'); });
  }
  /** Événements passés de l'agenda (entretien, activité, accompagnement) sans acte relevé ni écarté. */
  function aRelever() {
    var svs = services().filter(function (sv) { return peut(sv, 'RECUEIL_ACTE'); }), ag = null, l = [], e = st(), t = Date.now();
    if (!svs.length) return l;
    try { ag = s().ouvert('agenda') ? s().etatModule('agenda') : null; } catch (x) { ag = null; }
    if (!ag || !SIC.agenda) return l;
    var par = SIC.agenda.evenementsPatients(ag, t - JOURS_AGENDA * 864e5, t);
    Object.keys(par).forEach(function (pid) {
      var f = ficheDe(pid); if (!f || f.supprime) return;
      par[pid].forEach(function (v) {
        var ref = f.id + '|' + v.debut + '|' + v.nature, jour = R.jourDe(v.debut);
        if (!A.AGENDA[v.nature] || svs.indexOf(v.service) < 0 || (v.fin || v.debut) > t || e.agenda[ref] || U.recueilVenues.priseDe(f, v.service, jour) || R.actes.hospitalise(f, jour, { config: cfg(), maintenant: t })) return;
        l.push({ f: f, ref: ref, jour: jour, titre: v.titre, nature: A.AGENDA[v.nature], service: v.service, debut: v.debut });
      });
    });
    return l.sort(function (a, b) { return b.debut - a.debut; });
  }

  /** Patient d'un autre service, trouvé par son numéro exact ou sa date de naissance. */
  function autreService(choisir) {
    var rech = h('input', { type: 'text', maxlength: 20, autocomplete: 'off', placeholder: 'Numéro du patient, ou date de naissance (JJ/MM/AAAA)', 'aria-label': 'Chercher un patient d’un autre service' }), trouves = h('div', { class: 'en-ligne', 'aria-live': 'polite' });
    function chercher() {
      var v = rech.value.trim(), m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v), l = !v ? [] : Object.keys(RX.fiches()).map(function (k) { return RX.fiches()[k]; }).filter(function (f) { return f && !f.fusionneDans && !f.supprime && (m ? f.naissance === m[3] + '-' + m[2] + '-' + m[1] : f.ipp === v); });
      trouves.replaceChildren.apply(trouves, l.length ? l.map(function (f) { return h('button', { type: 'button', class: 'btn petit', onclick: function () { choisir(f); rech.value = ''; trouves.replaceChildren(); } }, 'Ajouter ' + RX.nomP(f) + (f.service ? ' (' + U.libService(f.service) + ')' : '')); }) : [h('span', { class: 'muted', text: v ? 'Aucune fiche. Créez d’abord le patient dans le module Patients.' : '' })]);
    }
    rech.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); chercher(); } });
    return h('details', {}, h('summary', { text: 'Patient suivi dans un autre service' }), h('div', { class: 'en-ligne' }, rech, h('button', { type: 'button', class: 'btn petit', onclick: chercher }, 'Chercher')), trouves);
  }

  // ------------------------------------------------------------ Saisie d'un acte
  function options(l, v, vide) { return (vide ? [h('option', { value: '', text: vide })] : []).concat(l.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === v }); })); }
  /** `o` : { acte (à corriger) } ou { evt (événement de l'agenda) } ou rien. */
  function modaleActe(o) {
    o = o || {};
    var svs = services().filter(function (sv) { return peut(sv, 'RECUEIL_ACTE'); }), ref = o.acte || o.evt || {}, sv = ref.service || svs[0], moi = s().utilisateur.id, e = st();
    // Repris du dernier acte de l'agent dans ce service ; le métier vient sinon de son rôle
    var der = Object.keys(e.actes).map(function (k) { return e.actes[k]; }).filter(function (x) { return x.auteur === moi && x.service === sv; }).sort(function (a, b) { return a.le < b.le ? 1 : -1; })[0] || {};
    var metier = RX.rolesDans(sv).map(function (r) { return A.ROLES[r]; }).filter(Boolean)[0] || '', init = o.acte || { date: ref.jour || R.jourDe(Date.now()), nature: ref.nature || '', lieu: der.lieu && der.lieu !== 'LNA' ? der.lieu : '', modalite: der.modalite || 'P', categorie: der.categorie || metier, nombre: der.nombre || 1, liberal: false };
    var choisis = (o.acte ? [ficheDe(o.acte.patientId)] : o.evt ? [o.evt.f] : []).filter(Boolean), fixe = choisis.length > 0;
    var selSv = h('select', {}, svs.map(function (x) { return h('option', { value: x, text: U.libService(x), selected: x === sv }); })), selP = h('select', { 'aria-label': 'Ajouter un patient' }), puces = h('div', { class: 'en-ligne' });
    function dessiner() {
      puces.replaceChildren.apply(puces, choisis.map(function (f) { return h('span', { class: 'badge' }, RX.nomP(f), fixe ? null : h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Retirer ' + RX.nomP(f), onclick: function () { choisis.splice(choisis.indexOf(f), 1); dessiner(); } }, '×')); }));
      selP.replaceChildren.apply(selP, [h('option', { value: '', text: choisis.length ? 'Ajouter un patient (groupe)' : 'Choisir le patient' })].concat(patientsDe(sv).filter(function (f) { return choisis.indexOf(f) < 0; }).map(function (f) { return h('option', { value: f.id, text: RX.nomP(f) }); })));
    }
    function ajouter(f) { if (f && choisis.indexOf(f) < 0) choisis.push(f); dessiner(); }
    selP.addEventListener('change', function () { ajouter(ficheDe(selP.value)); });
    selSv.addEventListener('change', function () { sv = selSv.value; dessiner(); });
    var quand = h('input', { type: 'date', max: R.jourDe(Date.now()), value: init.date }), nature = h('select', {}, options(A.NATURES, init.nature, 'Choisir')), aide = h('small', { class: 'muted', 'aria-live': 'polite' }), lieu = h('select', {}, options(A.LIEUX.filter(function (x) { return x.code !== 'LNA'; }), init.lieu, 'Choisir')), labLieu = h('label', {}, 'Lieu où se trouvait le patient', lieu);
    var modalite = h('select', {}, options(A.MODALITES, init.modalite)), cat = h('select', {}, options(A.CATEGORIES, init.categorie, 'Choisir')), nombre = h('input', { type: 'number', min: 1, max: 9, class: 'champ-court', value: init.nombre }), lib = h('input', { type: 'checkbox', checked: init.liberal }), labLib = h('label', { class: 'case' }, lib, h('span', { text: 'Activité libérale du praticien' }));
    function sansLieu() { return A.SANS_LIEU.indexOf(nature.value) >= 0; }
    function maj() { var x = A.trouver(A.NATURES, nature.value); aide.textContent = x ? x.aide : ''; labLieu.hidden = sansLieu(); labLib.hidden = ['M', 'X'].indexOf(cat.value) < 0; if (labLib.hidden) lib.checked = false; }
    nature.addEventListener('change', maj); cat.addEventListener('change', maj); maj(); dessiner();
    return U.modale(o.acte ? 'Corriger un acte ambulatoire' : 'Acte ambulatoire', h('div', { class: 'pile' }, ref.titre ? h('p', { class: 'info', text: 'D’après l’agenda : ' + ref.titre }) : null,
      svs.length > 1 && !fixe ? h('label', {}, 'Service', selSv) : null, h('div', { role: 'group', 'aria-label': 'Patients' }, h('b', { text: 'Patient' }), puces, fixe ? null : selP,
        fixe ? null : autreService(ajouter)),
      h('div', { class: 'grille-2' }, h('label', {}, 'Date', quand), h('label', {}, 'Nature de l’acte', nature)), aide,
      h('div', { class: 'grille-2' }, labLieu, h('label', {}, 'Modalité', modalite), h('label', {}, 'Intervenant', cat), h('label', {}, 'Nombre d’intervenants', nombre)), labLib,
      h('small', { class: 'muted', text: 'Relevez l’activité réalisée, jamais l’activité prévue. L’entretien doit être tracé dans le dossier du patient.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        if (!choisis.length) throw new Error('Choisissez le patient.');
        if (choisis.length > 1 && A.GROUPES.indexOf(nature.value) < 0) throw new Error('Un acte avec plusieurs patients est un groupe : changez la nature, ou gardez un seul patient.');
        var d = { service: sv, date: quand.value, nature: nature.value, lieu: sansLieu() ? 'LNA' : lieu.value, modalite: modalite.value, categorie: cat.value, nombre: Number(nombre.value), liberal: lib.checked, nom: RX.moi() }, df = A.defaut(d);
        if (df) throw new Error(df + '.');
        var hosp = choisis.filter(function (f) { return R.actes.hospitalise(f, d.date, { config: cfg(), maintenant: Date.now() }); });
        if (hosp.length) throw new Error(hosp.map(RX.nomP).join(', ') + ' : hospitalisé à temps plein ce jour-là. Un acte ambulatoire ne se relève pas pendant une hospitalisation.');
        var deja = o.acte ? [] : choisis.filter(function (f) { var ids = RX.idsDe(f); return Object.keys(e.actes).some(function (k) { var x = e.actes[k]; return ids.indexOf(x.patientId) >= 0 && x.service === sv && x.date === d.date && x.nature === d.nature; }); });
        if (deja.length && !(await U.confirmer(deja.map(RX.nomP).join(', ') + ' : un acte de même nature est déjà relevé ce jour-là. Est-ce bien un autre acte ?'))) return false;
        var venus = o.acte ? [] : choisis.filter(function (f) { return U.recueilVenues.venueLe(f, d.date); });
        if (venus.length && !(await U.confirmer(venus.map(RX.nomP).join(', ') + ' : une venue à temps partiel est relevée ce jour-là. Un acte pendant la même demi-journée ne se compte pas. L’acte a-t-il eu lieu à un autre moment ?'))) return false;
        for (var i = 0; i < choisis.length; i++) await s().enregistrer('RECUEIL_ACTE', Object.assign({ id: o.acte ? o.acte.id : identifiant(), patientId: choisis[i].id, agenda: o.acte ? o.acte.agenda : o.evt ? o.evt.ref : '' }, d));
        vue.mois = d.date.slice(0, 7); U.toast(choisis.length > 1 ? choisis.length + ' actes enregistrés.' : 'Acte enregistré.');
      } }], { large: true, focus: fixe ? nature : selP });
  }
  function modaleRetrait(o) {
    var motif = h('select', {}, [h('option', { value: '', text: 'Choisir le motif' })].concat(A.MOTIFS_RETRAIT.map(function (x) { return h('option', { value: x, text: x }); }))), autre = h('input', { type: 'text', maxlength: 120 }), la = h('label', { hidden: true }, 'Précisez', autre);
    motif.addEventListener('change', function () { la.hidden = motif.value !== 'Autre'; });
    var f = o.evt ? o.evt.f : ficheDe(o.acte.patientId);
    return U.modale((o.evt ? 'Pas d’acte à relever — ' : 'Retirer un acte — ') + RX.nomP(f), h('div', { class: 'pile' }, h('label', {}, 'Motif', motif), la), [{ texte: 'Annuler' }, { texte: o.evt ? 'Écarter' : 'Retirer', classe: o.evt ? 'primaire' : 'danger', action: async function () {
      var m = motif.value === 'Autre' ? autre.value.trim() : motif.value; if (!m) throw new Error('Indiquez le motif.');
      await s().enregistrer('RECUEIL_ACTE_RETRAIT', Object.assign({ patientId: f.id, service: (o.evt || o.acte).service, motif: m, nom: RX.moi() }, o.evt ? { agenda: o.evt.ref, date: o.evt.jour } : { id: o.acte.id, date: o.acte.date }));
      U.toast(o.evt ? 'Événement écarté.' : 'Acte retiré.');
    } }], { focus: motif });
  }

  // ------------------------------------------------------------ Codage du suivi
  function modaleSuivi(f, r) {
    var v = r.suivi, du = h('input', { type: 'date', max: R.jourDe(Date.now()), value: r.date }), cp = h('input', { type: 'text', maxlength: 5, class: 'champ-court', autocomplete: 'off', value: v ? v.codePostal : '' }), fiche = !v || !v.legal ? r.legal : '';
    var diag = C.champsDiagnostics(v ? v.dp : null, v ? v.da : []);
    var legal = h('select', {}, [h('option', { value: '', text: 'D’après la fiche du patient' + (fiche ? ' : ' + R.trouver(R.LEGAUX, fiche).libelle : ' : non précisé') })].concat(R.LEGAUX.map(function (x) { return h('option', { value: x.code, text: x.code + ' — ' + x.libelle, selected: v && v.legal ? v.legal === x.code : !r.legal && x.code === '1' }); })));
    return U.modale('Codage du suivi — ' + RX.nomP(f), h('div', { class: 'pile' }, h('p', { class: 'info', text: 'Ce codage vaut pour tous les actes et toutes les venues à temps partiel du patient dans ce service à partir de la date choisie, jusqu’au codage suivant.' }), h('label', {}, 'À partir du', du), diag.el,
      h('label', {}, 'Mode légal de soins', legal), h('label', {}, 'Code postal de résidence', cp), h('small', { class: 'muted', text: R.AIDE_POSTAL })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        await s().enregistrer('RECUEIL_SUIVI', Object.assign({ patientId: f.id, service: r.service, du: du.value, legal: legal.value, codePostal: cp.value.trim().toUpperCase(), nom: RX.moi() }, diag.lire())); U.toast('Codage du suivi enregistré.');
      } }], { large: true, focus: diag.focus });
  }

  // ------------------------------------------------------------ Fichier
  function modaleFichier() {
    var depuis = h('select', {}, h('option', { value: vue.mois, text: 'Le mois de ' + C.moisClair(vue.mois) }), h('option', { value: vue.mois.slice(0, 4) + '-01', text: 'Depuis janvier ' + vue.mois.slice(0, 4) })), bilan = h('p', { 'aria-live': 'polite' }), l = [], off = null;
    function maj() {
      l = actesDe(depuis.value, vue.mois).filter(function (y) { return peut(y.r.service, 'RECUEIL_FICHIER'); }).reverse(); off = R.actes.officiels(l);
      var inc = l.filter(function (y) { return y.r.points.length; }).length;
      bilan.textContent = l.length + (l.length > 1 ? ' actes' : ' acte') + (inc ? ', dont ' + inc + ' à compléter' : '') + '.' + (l.length && l[0].r.officiel.finess ? ' Format officiel de l’ATIH : ' + off.raa.length + (off.raa.length > 1 ? ' actes complets.' : ' acte complet.') : '');
    }
    depuis.addEventListener('change', maj); maj();
    return U.modale('Fichier des actes ambulatoires', h('div', { class: 'pile' }, h('p', { class: 'muted', text: services().map(U.libService).join(', ') }), h('label', {}, 'Période', depuis), bilan,
      h('p', { class: 'info', text: 'Les fichiers sont enregistrés sur ce poste. Ils ne contiennent aucun nom, mais les numéros des patients et leurs diagnostics, en clair. Remettez-les par la voie prévue par l’établissement, puis supprimez-les du poste.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer les fichiers', classe: 'primaire', action: async function () {
        if (!l.length) throw new Error('Aucun acte sur cette période.');
        var par = {}, enc = new TextEncoder(), suffixe = (depuis.value === vue.mois ? '' : depuis.value + '_') + vue.mois;
        l.forEach(function (y) { (par[y.r.service] = par[y.r.service] || []).push(y); });
        for (var sv in par) await s().enregistrer('RECUEIL_FICHIER', { service: sv, genre: 'actes', du: depuis.value, au: vue.mois, nombre: par[sv].length, incompletes: par[sv].filter(function (y) { return y.r.points.length; }).length, sequences: [], nom: RX.moi() });
        U.telechargerOctets('information-medicale_actes_' + suffixe + '.csv', enc.encode(SIC.csv.ecrire(R.actes.lignes(l))), 'text/csv;charset=utf-8');
        if (off.raa.length) U.telechargerOctets('information-medicale_RAA-P14_' + suffixe + '.txt', enc.encode(off.raa.join('\r\n') + '\r\n'), 'text/plain;charset=us-ascii');
        U.toast('Fichiers enregistrés sur ce poste.');
      } }]);
  }

  // ------------------------------------------------------------ Écran
  function ecran() {
    if (!C.MOD.active()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    if (!services().length) return h('div', { class: 'pile' }, h('h1', { text: 'Actes ambulatoires' }), h('p', { class: 'info', text: 'Aucun des services affichés ne relève d’actes ambulatoires. Le réglage se fait par service, dans « Information médicale ».' }));
    if (!vue.mois) vue.mois = R.jourDe(Date.now()).slice(0, 7);
    var tout = actesDe(vue.mois, vue.mois), inc = tout.filter(function (y) { return y.r.points.length; }), l = vue.filtre === 'completer' ? inc : tout, ag = aRelever(), max = R.jourDe(Date.now()).slice(0, 7);
    var choix = h('input', { type: 'month', value: vue.mois, max: max, 'aria-label': 'Mois', onchange: function () { if (/^\d{4}-\d{2}$/.test(choix.value)) { vue.mois = choix.value; U.rendreContenu(); } } });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Actes ambulatoires, ' + C.moisClair(vue.mois) }), choix,
      services().some(function (sv) { return peut(sv, 'RECUEIL_ACTE'); }) ? h('button', { type: 'button', class: 'btn primaire', onclick: function () { modaleActe(); } }, '+ Acte') : null,
      services().some(function (sv) { return peut(sv, 'RECUEIL_FICHIER'); }) ? h('button', { type: 'button', class: 'btn', onclick: modaleFichier }, 'Préparer le fichier') : null),
      ag.length ? h('section', { class: 'panneau pile', 'data-agenda': 'oui' }, h('h2', { text: 'À relever d’après l’agenda (' + ag.length + ')' }), h('ul', { class: 'im-agenda' }, ag.slice(0, 30).map(function (v) {
        var t = RX.nomP(v.f) + ', ' + C.fr(v.jour); return h('li', {}, h('span', {}, h('b', { text: RX.nomP(v.f) }), ' ' + C.fr(v.jour) + ', ' + v.titre), h('span', { class: 'en-ligne' }, h('button', { type: 'button', class: 'btn petit primaire', 'aria-label': 'Relever l’acte : ' + t, onclick: function () { modaleActe({ evt: v }); } }, 'Relever'), h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Pas d’acte : ' + t, onclick: function () { modaleRetrait({ evt: v }); } }, 'Pas d’acte'))); })),
        h('small', { class: 'muted', text: 'Entretiens, activités et accompagnements des ' + JOURS_AGENDA + ' derniers jours, sans les patients hospitalisés.' })) : null,
      h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': 'Actes affichés' }, [['toutes', 'Tous (' + tout.length + ')'], ['completer', 'À compléter (' + inc.length + ')']].map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (x[0] === vue.filtre ? ' actif' : ''), 'aria-pressed': x[0] === vue.filtre ? 'true' : 'false', onclick: function () { vue.filtre = x[0]; U.rendreContenu(); } }, x[1]); })),
      l.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'im-table' }, h('thead', {}, h('tr', {}, ['Date', 'Patient', 'Acte', 'Lieu', 'Intervenants', 'État', ''].map(function (t) { return h('th', { text: t }); }))), h('tbody', {}, l.map(function (y) {
        var r = y.r, t = RX.nomP(y.f) + ', ' + C.fr(r.date), suivi = r.points.some(function (p) { return p.quoi === 'suivi'; });
        return h('tr', { 'data-acte': r.id }, h('td', { text: C.fr(r.date) }), h('td', { text: RX.nomP(y.f) }), h('td', { text: nom(A.NATURES, r.nature) + (r.modalite === 'P' ? '' : ', ' + nom(A.MODALITES, r.modalite).toLowerCase()) }), h('td', { text: r.lieu === 'LNA' ? '' : nom(A.LIEUX, r.lieu) }), h('td', { text: nom(A.CATEGORIES, r.categorie) + (r.nombre > 1 ? ' (' + r.nombre + ')' : '') + (r.liberal ? ', libéral' : '') }),
          h('td', {}, h('span', { class: 'badge ' + (r.points.length ? 'warn' : 'ok'), text: r.points.length ? 'À compléter' : 'Complet' }), r.points.length ? h('small', { class: 'im-manques', text: r.points.map(function (p) { return p.libelle; }).join(' ; ') }) : null),
          h('td', { class: 'actions-ligne' }, peut(r.service, 'RECUEIL_SUIVI') ? h('button', { type: 'button', class: 'btn petit' + (suivi ? ' primaire' : ''), 'aria-label': 'Coder le suivi : ' + t, onclick: function () { modaleSuivi(y.f, r); } }, 'Coder le suivi') : null,
            peut(r.service, 'RECUEIL_ACTE') ? h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Corriger l’acte : ' + t, onclick: function () { modaleActe({ acte: st().actes[r.id] }); } }, 'Corriger') : null,
            peut(r.service, 'RECUEIL_ACTE_RETRAIT') ? h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Retirer l’acte : ' + t, onclick: function () { modaleRetrait({ acte: st().actes[r.id] }); } }, 'Retirer') : null));
      })))) : h('p', { class: 'info', text: tout.length ? 'Tous les actes de ce mois sont complets.' : 'Aucun acte relevé ce mois-ci.' }));
  }
  U.recueilActes = { ecran: ecran, aRelever: aRelever, actesDe: actesDe, ficheDe: ficheDe, patientsDe: patientsDe, autreService: autreService, modaleSuivi: modaleSuivi, ouvrir: function (mois, filtre) { if (mois) vue.mois = mois; if (filtre) vue.filtre = filtre; U.ouvrirFenetre('recueil', 'actes'); } };
})();
