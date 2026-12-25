// SPDX-License-Identifier: EUPL-1.2
/*
 * Information médicale — hospitalisation à temps partiel (0.162.0), interface : séquences du mois, venues du jour sur une seule
 * page, prises en charge, jours de l'agenda à relever, fichiers. Logique : recueil-venues.js.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, R = SIC.recueil, V = SIC.recueilVenues, RX = U.prescriptions, C = U.recueil, AC = U.recueilActes;
  var vue = { mois: '', filtre: 'toutes' }, JOURS_AGENDA = 14, ACTIVITES = ['entretien', 'activite', 'accompagnement'];
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { return C.etat(); }
  function auj() { return R.jourDe(Date.now()); }
  function nom(l, code) { var x = V.trouver(l, code); return x ? x.libelle : ''; }
  function services() { return C.mesServices().filter(function (sv) { return R.options(cfg(), sv).partiel; }); }
  function peut(sv, type) { try { return C.MOD.active() && !s().apercu && s().detientCle('recueil') && R.peut(type, RX.rolesDans(sv), cfg()); } catch (e) { return false; } }
  function lit(sv) { return C.MOD.active() && s().detientCle('recueil') && C.MOD.lecteur(RX.rolesDans(sv)); }
  function estNuit(sv) { return V.nuit(R.options(cfg(), sv).formePartiel); }
  function prises() { var e = st(), svs = services().filter(lit); return Object.keys(e.prises || {}).map(function (k) { return e.prises[k]; }).filter(function (p) { return svs.indexOf(p.service) >= 0; }).map(function (p) { var f = AC.ficheDe(p.patientId); return f && !f.supprime ? { f: f, p: p } : null; }).filter(Boolean).sort(function (a, b) { return RX.nomP(a.f).localeCompare(RX.nomP(b.f), 'fr'); }); }
  function priseDe(f, sv, jour) { var e = st(), ids = RX.idsDe(f); return Object.keys(e.prises || {}).map(function (k) { return e.prises[k]; }).filter(function (p) { return p.service === sv && ids.indexOf(p.patientId) >= 0 && R.venues.ouverte(p, jour); })[0] || null; }
  function venueLe(f, jour) { var e = st(), ids = RX.idsDe(f); return Object.keys(e.prises || {}).some(function (k) { return ids.indexOf(e.prises[k].patientId) >= 0 && !!(e.venues[k] || {})[jour]; }); }
  function sequencesDe(de, a) {
    var e = st(), l = [];
    prises().forEach(function (y) { R.venues.sequences(e, y.f, y.p, { config: cfg(), maintenant: Date.now(), ids: RX.idsDe(y.f) }).forEach(function (r) { if (r.mois >= de && r.mois <= a) l.push({ f: y.f, p: y.p, r: r }); }); });
    return l;
  }
  function hospitalise(f, jour) { return R.actes.hospitalise(f, jour, { config: cfg(), maintenant: Date.now() }); }
  /** Événements passés de l'agenda, par patient et par jour : { « fiche|service|jour »: { f, p, jour, titres } }. */
  function deLAgenda(depuis, jusqua) {
    var ag = null, r = {}, t = Date.now(), svs = services();
    try { ag = s().ouvert('agenda') ? s().etatModule('agenda') : null; } catch (x) { ag = null; }
    if (!ag || !SIC.agenda || !svs.length) return r;
    var par = SIC.agenda.evenementsPatients(ag, depuis, jusqua);
    Object.keys(par).forEach(function (pid) {
      var f = AC.ficheDe(pid); if (!f || f.supprime) return;
      par[pid].forEach(function (v) {
        if (ACTIVITES.indexOf(v.nature) < 0 || svs.indexOf(v.service) < 0 || (v.fin || v.debut) > t) return;
        var jour = R.jourDe(v.debut), p = priseDe(f, v.service, jour), k = f.id + '|' + v.service + '|' + jour; if (!p) return;
        (r[k] = r[k] || { f: f, p: p, jour: jour, titres: [] }).titres.push(v.titre);
      });
    });
    return r;
  }
  /** Jours de l'agenda sans venue relevée ni absence notée. */
  function aRelever() {
    if (!services().some(function (sv) { return peut(sv, 'RECUEIL_VENUE'); })) return [];
    var e = st(), a = deLAgenda(Date.now() - JOURS_AGENDA * 864e5, Date.now());
    return Object.keys(a).map(function (k) { return a[k]; }).filter(function (x) { return peut(x.p.service, 'RECUEIL_VENUE') && !(e.venues[x.p.id] || {})[x.jour] && !e.absences[x.p.id + '|' + x.jour] && !hospitalise(x.f, x.jour); })
      .sort(function (x, y) { return x.jour > y.jour ? -1 : x.jour < y.jour ? 1 : RX.nomP(x.f).localeCompare(RX.nomP(y.f), 'fr'); });
  }
  function select(l, v, vide, o) { return h('select', o || {}, (vide ? [h('option', { value: '', text: vide })] : []).concat(l.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === v }); }))); }

  // ------------------------------------------------------------ Venues du jour
  function modaleVenues(o) {
    o = o || {};
    var svs = services().filter(function (sv) { return peut(sv, 'RECUEIL_VENUE'); }), selSv = h('select', {}, svs.map(function (x) { return h('option', { value: x, text: U.libService(x), selected: x === o.service }); }));
    var quand = h('input', { type: 'date', max: auj(), value: o.jour || auj() }), zone = h('ul', { class: 'im-agenda' }), lignes = [], tous = h('button', { type: 'button', class: 'btn petit', onclick: function () { lignes.forEach(function (x) { if (x.attendu && x.type && !x.type.value) x.type.value = '1'; }); } }, '');
    function dessiner() {
      var sv = selSv.value, j = quand.value, e = st(), nuit = estNuit(sv), ev = {}, debut = new Date(j + 'T00:00').getTime(), types = nuit ? [{ code: '1', libelle: 'Nuitée' }] : V.TYPES_VENUE;
      if (!isNaN(debut)) { var a = deLAgenda(debut, new Date(R.plus(j, 1) + 'T00:00').getTime() - 1); Object.keys(a).forEach(function (k) { ev[a[k].p.id] = a[k].titres; }); }
      lignes = isNaN(debut) ? [] : prises().filter(function (y) { return y.p.service === sv && R.venues.ouverte(y.p, j); }).map(function (y) {
        var v = (e.venues[y.p.id] || {})[j] || null, der = R.venues.venuesDe(e, y.p.id).filter(function (x) { return x.date < j; }).pop(), x = { f: y.f, p: y.p, v: v, attendu: y.p.jours.indexOf(new Date(j + 'T12:00').getDay()) >= 0 };
        x.hosp = hospitalise(y.f, j); x.absent = !!e.absences[y.p.id + '|' + j];
        if (!x.hosp) { x.type = select(types, v ? v.type : '', v ? '' : 'Pas de venue relevée', { 'aria-label': 'Venue de ' + RX.nomP(y.f) }); x.modalite = select(V.MODALITES, v ? v.modalite : der ? der.modalite : '', v || der ? '' : 'Modalité à choisir', { 'aria-label': 'Modalité pour ' + RX.nomP(y.f) }); }
        x.el = h('li', { 'data-venue': y.f.id }, h('span', {}, h('b', { text: RX.nomP(y.f) }), x.attendu ? h('span', { class: 'badge ok', text: 'Attendu' }) : null, x.absent ? h('span', { class: 'badge', text: 'Noté non venu' }) : null, ev[y.p.id] ? h('small', { class: 'muted', text: ' Agenda : ' + ev[y.p.id].join(', ') }) : null),
          x.hosp ? h('span', { class: 'muted', text: 'Hospitalisé à temps plein ce jour-là' }) : h('span', { class: 'en-ligne' }, x.type, x.modalite));
        return x;
      });
      lignes.sort(function (a, b) { return b.attendu - a.attendu; });
      tous.textContent = nuit ? 'Tous les attendus : nuitée' : 'Tous les attendus : journée'; tous.hidden = !lignes.some(function (x) { return x.attendu && x.type && !x.v; });
      zone.replaceChildren.apply(zone, lignes.length ? lignes.map(function (x) { return x.el; }) : [h('li', { class: 'muted', text: 'Aucune prise en charge à temps partiel ouverte ce jour-là.' })]);
    }
    selSv.addEventListener('change', dessiner); quand.addEventListener('change', dessiner); dessiner();
    return U.modale('Venues du jour', h('div', { class: 'pile' }, h('div', { class: 'grille-2' }, h('label', {}, 'Date', quand), svs.length > 1 ? h('label', {}, 'Service', selSv) : null), tous, zone,
      h('small', { class: 'muted', text: 'Relevez les venues réalisées. Une venue de moins de 3 heures ne se compte pas. Modalité : ce qui a occupé la plus grande partie de la venue.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var l = lignes.filter(function (x) { return x.type && x.type.value && (!x.v || x.v.type !== x.type.value || x.v.modalite !== x.modalite.value); });
        if (!l.length) throw new Error('Aucune venue nouvelle ou modifiée.');
        var sans = l.filter(function (x) { return !x.modalite.value; }); if (sans.length) throw new Error('Choisissez la modalité de la venue pour ' + sans.map(function (x) { return RX.nomP(x.f); }).join(', ') + '.');
        for (var i = 0; i < l.length; i++) await s().enregistrer('RECUEIL_VENUE', { prise: l[i].p.id, patientId: l[i].p.patientId, service: l[i].p.service, date: quand.value, typeVenue: l[i].type.value, modalite: l[i].modalite.value, nom: RX.moi() });
        vue.mois = quand.value.slice(0, 7); U.toast(l.length > 1 ? l.length + ' venues enregistrées.' : 'Venue enregistrée.'); if (o.apres) o.apres();
      } }], { large: true, focus: quand });
  }
  function champMotif(l) {
    var motif = h('select', {}, [h('option', { value: '', text: 'Choisir le motif' })].concat(l.map(function (x) { return h('option', { value: x, text: x }); }))), autre = h('input', { type: 'text', maxlength: 120 }), la = h('label', { hidden: true }, 'Précisez', autre);
    motif.addEventListener('change', function () { la.hidden = motif.value !== 'Autre'; });
    return { el: h('div', { class: 'pile' }, h('label', {}, 'Motif', motif), la), sel: motif, lire: function () { var m = motif.value === 'Autre' ? autre.value.trim() : motif.value; if (!m) throw new Error('Indiquez le motif.'); return m; } };
  }
  function modaleRetrait(f, p, jour, absent, apres) {
    var m = champMotif(V.MOTIFS_RETRAIT);
    return U.modale((absent ? 'Pas de venue le ' : 'Retirer la venue du ') + C.fr(jour) + ' — ' + RX.nomP(f), m.el, [{ texte: 'Annuler' }, { texte: absent ? 'Enregistrer' : 'Retirer', classe: absent ? 'primaire' : 'danger', action: async function () {
      await s().enregistrer('RECUEIL_VENUE_RETRAIT', { prise: p.id, patientId: p.patientId, service: p.service, date: jour, motif: m.lire(), nom: RX.moi() }); U.toast(absent ? 'Absence notée.' : 'Venue retirée.'); if (apres) apres();
    } }], { focus: m.sel });
  }
  function modaleListe(y) {
    var zone = h('div');
    function maj() {
      var r = sequencesDe(y.r.mois, y.r.mois).filter(function (x) { return x.r.prise === y.r.prise && x.r.du === y.r.du; }).map(function (x) { return x.r; })[0] || y.r, nuit = V.nuit(r.forme);
      zone.replaceChildren(r.venues.length ? h('ul', { class: 'im-agenda' }, r.venues.map(function (v) {
        return h('li', {}, h('span', {}, h('b', { text: C.fr(v.date) }), ' ' + (nuit ? 'Nuitée' : nom(V.TYPES_VENUE, v.type)) + ', ' + nom(V.MODALITES, v.modalite).toLowerCase()), h('span', { class: 'en-ligne' },
          peut(r.service, 'RECUEIL_VENUE') ? h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Corriger la venue du ' + C.fr(v.date), onclick: function () { modaleVenues({ service: r.service, jour: v.date, apres: maj }); } }, 'Corriger') : null,
          peut(r.service, 'RECUEIL_VENUE_RETRAIT') ? h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Retirer la venue du ' + C.fr(v.date), onclick: function () { modaleRetrait(y.f, y.p, v.date, false, maj); } }, 'Retirer') : null)); })) : h('p', { class: 'info', text: 'Aucune venue relevée.' }));
    }
    maj();
    return U.modale('Venues — ' + RX.nomP(y.f), h('div', { class: 'pile' }, h('p', { class: 'muted', text: titre(y.r) }), zone), [{ texte: 'Fermer' }]);
  }

  // ------------------------------------------------------------ Prise en charge
  function modalePrise(o) {
    o = o || {};
    var p = o.p || null, svs = services().filter(function (sv) { return peut(sv, 'RECUEIL_PRISE'); }), sv = p ? p.service : svs[0], f = o.f || null, choisi = h('p', { 'aria-live': 'polite' }), selP = h('select', { 'aria-label': 'Choisir le patient' });
    var selSv = h('select', {}, svs.map(function (x) { return h('option', { value: x, text: U.libService(x) }); })), iep = h('input', { type: 'text', maxlength: 20, autocomplete: 'off', value: p ? p.iep : '' }), entree = h('input', { type: 'date', max: auj(), value: p ? p.entree : auj() }), sortie = h('input', { type: 'date', max: auj(), value: p ? p.sortie : '' });
    var e = C.champBord('Mode d’entrée', 'Provenance', R.ENTREES, R.couple(p ? p.modeEntree : '8', R.ENTREES)), so = C.champBord('Mode de sortie', 'Destination', R.SORTIES, R.couple(p && p.sortie ? p.modeSortie : '8', R.SORTIES)), sco = h('input', { type: 'checkbox', checked: !!p && p.scolaire });
    var jours = [1, 2, 3, 4, 5, 6, 0].map(function (n) { var c = h('input', { type: 'checkbox', checked: !!p && p.jours.indexOf(n) >= 0 }); return { n: n, c: c, el: h('label', { class: 'case' }, c, h('span', { text: V.JOURS[n] })) }; });
    function dessiner() { choisi.replaceChildren(f ? h('b', { text: RX.nomP(f) }) : h('span', { class: 'muted', text: 'Aucun patient choisi.' })); selP.replaceChildren.apply(selP, [h('option', { value: '', text: 'Choisir le patient' })].concat(AC.patientsDe(sv).map(function (x) { return h('option', { value: x.id, text: RX.nomP(x), selected: !!f && f.id === x.id }); }))); }
    function choisir(x) { f = x; dessiner(); }
    selP.addEventListener('change', function () { choisir(AC.ficheDe(selP.value) || null); }); selSv.addEventListener('change', function () { sv = selSv.value; dessiner(); }); dessiner();
    so.el.hidden = !sortie.value; sortie.addEventListener('change', function () { so.el.hidden = !sortie.value; });
    return U.modale(p ? 'Prise en charge à temps partiel — ' + RX.nomP(f) : 'Prise en charge à temps partiel', h('div', { class: 'pile' }, !p && svs.length > 1 ? h('label', {}, 'Service', selSv) : null, p ? null : h('div', { class: 'pile serre', role: 'group', 'aria-label': 'Patient' }, h('b', { text: 'Patient' }), choisi, selP, AC.autreService(choisir)),
      h('div', { class: 'grille-2' }, h('label', {}, 'Première venue', entree), h('label', {}, 'Numéro du séjour', iep)), h('small', { class: 'muted', text: 'Une hospitalisation à temps partiel a son propre numéro de séjour, différent de celui du temps complet.' }), e.el,
      h('fieldset', {}, h('legend', { text: 'Jours prévus (facultatif)' }), h('div', { class: 'en-ligne' }, jours.map(function (x) { return x.el; }))),
      h('label', { class: 'case' }, sco, h('span', { text: 'Accompagnement thérapeutique en milieu scolaire' })), h('small', { class: 'muted', text: 'Au moins 10 heures d’école par semaine sur le lieu de soin, ou une rencontre par semaine de l’équipe avec l’école.' }),
      p ? h('div', { class: 'pile' }, h('label', {}, 'Dernière venue, si la prise en charge est terminée', sortie), so.el) : null),
      [{ texte: 'Annuler' }].concat(p && !R.venues.venuesDe(st(), p.id).length && peut(p.service, 'RECUEIL_PRISE_RETRAIT') ? [{ texte: 'Retirer', classe: 'danger', action: async function () { if (!(await U.confirmer('Retirer cette prise en charge, ouverte par erreur ?'))) return false; await s().enregistrer('RECUEIL_PRISE_RETRAIT', { id: p.id, patientId: p.patientId, service: p.service, date: p.entree, motif: 'Erreur de saisie', nom: RX.moi() }); U.toast('Prise en charge retirée.'); } }] : [],
        [{ texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
          if (!f) throw new Error('Choisissez le patient.');
          await s().enregistrer('RECUEIL_PRISE', { id: p ? p.id : 'TP' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), patientId: p ? p.patientId : f.id, service: sv, iep: iep.value.trim(), entree: entree.value, date: entree.value, modeEntree: e.lire(), sortie: p ? sortie.value : '', modeSortie: p && sortie.value ? so.lire() : '', scolaire: sco.checked, jours: jours.filter(function (x) { return x.c.checked; }).map(function (x) { return x.n; }), nom: RX.moi() });
          U.toast('Prise en charge enregistrée.');
        } }]), { large: true, focus: p ? entree : selP });
  }

  // ------------------------------------------------------------ Fichiers
  function modaleFichier() {
    var depuis = h('select', {}, h('option', { value: vue.mois, text: 'Le mois de ' + C.moisClair(vue.mois) }), h('option', { value: vue.mois.slice(0, 4) + '-01', text: 'Depuis janvier ' + vue.mois.slice(0, 4) })), bilan = h('p', { 'aria-live': 'polite' }), l = [], off = null;
    function maj() {
      l = sequencesDe(depuis.value, vue.mois).filter(function (y) { return y.r.close && peut(y.r.service, 'RECUEIL_FICHIER'); }); off = R.venues.officiels(l);
      var inc = l.filter(function (y) { return y.r.points.length; }).length, nv = l.reduce(function (n, y) { return n + y.r.venues.length; }, 0);
      bilan.textContent = l.length + (l.length > 1 ? ' séquences terminées' : ' séquence terminée') + ' et ' + nv + (nv > 1 ? ' venues' : ' venue') + (inc ? ', dont ' + inc + (inc > 1 ? ' séquences' : ' séquence') + ' à compléter' : '') + '.' + (l.length && l[0].r.officiel.finess ? ' Format officiel de l’ATIH : ' + off.rps.length + (off.rps.length > 1 ? ' séquences complètes et ' : ' séquence complète et ') + off.venues.length + (off.venues.length > 1 ? ' venues.' : ' venue.') : '');
    }
    depuis.addEventListener('change', maj); maj();
    return U.modale('Fichier du temps partiel', h('div', { class: 'pile' }, h('p', { class: 'muted', text: services().map(U.libService).join(', ') }), h('label', {}, 'Période', depuis), bilan,
      h('p', { class: 'info', text: 'Les fichiers sont enregistrés sur ce poste. Ils ne contiennent aucun nom, mais les numéros des patients et leurs diagnostics, en clair. Remettez-les par la voie prévue par l’établissement, puis supprimez-les du poste.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer les fichiers', classe: 'primaire', action: async function () {
        if (!l.length) throw new Error('Aucune séquence terminée sur cette période.');
        var par = {}, enc = new TextEncoder(), suffixe = (depuis.value === vue.mois ? '' : depuis.value + '_') + vue.mois;
        l.forEach(function (y) { (par[y.r.service] = par[y.r.service] || []).push(y); });
        for (var sv in par) await s().enregistrer('RECUEIL_FICHIER', { service: sv, genre: 'venues', du: depuis.value, au: vue.mois, nombre: par[sv].length, incompletes: par[sv].filter(function (y) { return y.r.points.length; }).length, sequences: [], nom: RX.moi() });
        function csv(n, x) { U.telechargerOctets('information-medicale_temps-partiel_' + n + '_' + suffixe + '.csv', enc.encode(SIC.csv.ecrire(x)), 'text/csv;charset=utf-8'); }
        function officiel(n, x) { if (x.length) U.telechargerOctets('information-medicale_temps-partiel_' + n + '_' + suffixe + '.txt', enc.encode(x.join('\r\n') + '\r\n'), 'text/plain;charset=us-ascii'); }
        csv('sequences', R.venues.lignes(l)); csv('venues', R.venues.lignesVenues(l)); officiel('RPS-P12', off.rps); officiel('FICHCOMP-18', off.venues);
        U.toast('Fichiers enregistrés sur ce poste.');
      } }]);
  }

  // ------------------------------------------------------------ Écran
  function titre(r) { return 'Du ' + C.fr(r.du) + (r.au ? ' au ' + C.fr(r.au) : ', en cours'); }
  function compte(r) { if (V.nuit(r.forme)) return r.jours + (r.jours > 1 ? ' nuitées' : ' nuitée'); return r.jours + (r.jours > 1 ? ' journées' : ' journée') + (r.demi ? ', ' + r.demi + (r.demi > 1 ? ' demi-journées' : ' demi-journée') : ''); }
  function ecran() {
    if (!C.MOD.active()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    if (!services().length) return h('div', { class: 'pile' }, h('h1', { text: 'Temps partiel' }), h('p', { class: 'info', text: 'Aucun des services affichés n’accueille de patients à temps partiel. Le réglage se fait par service, dans « Information médicale ».' }));
    if (!vue.mois) vue.mois = auj().slice(0, 7);
    var tout = sequencesDe(vue.mois, vue.mois), inc = tout.filter(function (y) { return y.r.points.length; }), l = vue.filtre === 'completer' ? inc : tout, ag = aRelever();
    var choix = h('input', { type: 'month', value: vue.mois, max: auj().slice(0, 7), 'aria-label': 'Mois', onchange: function () { if (/^\d{4}-\d{2}$/.test(choix.value)) { vue.mois = choix.value; U.rendreContenu(); } } });
    function possible(t) { return services().some(function (sv) { return peut(sv, t); }); }
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Temps partiel, ' + C.moisClair(vue.mois) }), choix,
      possible('RECUEIL_VENUE') ? h('button', { type: 'button', class: 'btn primaire', onclick: function () { modaleVenues(); } }, 'Venues du jour') : null,
      possible('RECUEIL_PRISE') ? h('button', { type: 'button', class: 'btn', onclick: function () { modalePrise(); } }, '+ Prise en charge') : null,
      possible('RECUEIL_FICHIER') ? h('button', { type: 'button', class: 'btn', onclick: modaleFichier }, 'Préparer le fichier') : null),
      ag.length ? h('section', { class: 'panneau pile', 'data-agenda': 'oui' }, h('h2', { text: 'À relever d’après l’agenda (' + ag.length + ')' }), h('ul', { class: 'im-agenda' }, ag.slice(0, 30).map(function (x) {
        var t = RX.nomP(x.f) + ', ' + C.fr(x.jour); return h('li', {}, h('span', {}, h('b', { text: RX.nomP(x.f) }), ' ' + C.fr(x.jour) + ', ' + x.titres.join(', ')), h('span', { class: 'en-ligne' }, h('button', { type: 'button', class: 'btn petit primaire', 'aria-label': 'Relever la venue : ' + t, onclick: function () { modaleVenues({ service: x.p.service, jour: x.jour }); } }, 'Relever'), h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Pas de venue : ' + t, onclick: function () { modaleRetrait(x.f, x.p, x.jour, true); } }, 'Pas venu'))); }))) : null,
      h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': 'Séquences affichées' }, [['toutes', 'Toutes (' + tout.length + ')'], ['completer', 'À compléter (' + inc.length + ')']].map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (x[0] === vue.filtre ? ' actif' : ''), 'aria-pressed': x[0] === vue.filtre ? 'true' : 'false', onclick: function () { vue.filtre = x[0]; U.rendreContenu(); } }, x[1]); })),
      l.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'im-table' }, h('thead', {}, h('tr', {}, ['Patient', 'Séquence', 'Venues', 'Mode légal', 'Diagnostic principal', 'État', ''].map(function (t) { return h('th', { text: t }); }))), h('tbody', {}, l.map(function (y) {
        var r = y.r, t = RX.nomP(y.f) + ', ' + titre(r).toLowerCase(), suivi = r.points.some(function (p) { return p.quoi === 'suivi'; }), prise = r.points.some(function (p) { return p.quoi === 'prise'; });
        function bouton(texte, primaire, fn) { return h('button', { type: 'button', class: 'btn petit' + (primaire ? ' primaire' : ''), 'aria-label': texte + ' : ' + t, onclick: fn }, texte); }
        return h('tr', { 'data-partiel': r.prise + '|' + r.du }, h('td', { text: RX.nomP(y.f) }), h('td', { text: titre(r) + (r.derniere ? ', terminée' : '') }), h('td', { text: compte(r) }), h('td', { text: r.legal ? R.trouver(R.LEGAUX, r.legal).libelle : '' }), h('td', { text: r.dp ? r.dp.code : '' }),
          h('td', {}, h('span', { class: 'badge ' + (r.points.length ? 'warn' : r.close ? 'ok' : ''), text: r.points.length ? 'À compléter' : r.close ? 'Complète' : 'En cours' }), r.points.length ? h('small', { class: 'im-manques', text: r.points.map(function (p) { return p.libelle; }).join(' ; ') }) : null),
          h('td', { class: 'actions-ligne' }, bouton('Venues', false, function () { modaleListe(y); }),
            peut(r.service, 'RECUEIL_SUIVI') ? bouton('Coder le suivi', suivi, function () { AC.modaleSuivi(y.f, { suivi: r.suivi, date: r.du, legal: r.legal, service: r.service }); }) : null,
            peut(r.service, 'RECUEIL_PRISE') ? bouton('Prise en charge', prise, function () { modalePrise({ p: y.p, f: y.f }); }) : null));
      })))) : h('p', { class: 'info', text: tout.length ? 'Toutes les séquences de ce mois sont complètes.' : 'Aucune prise en charge à temps partiel ce mois-ci.' }),
      h('small', { class: 'muted', text: 'Une séquence se termine à la fin du mois, quand le mode légal change, ou à la dernière venue. La dépendance n’est pas demandée à temps partiel.' }));
  }
  U.recueilVenues = { ecran: ecran, aRelever: aRelever, sequencesDe: sequencesDe, priseDe: priseDe, venueLe: venueLe, ouvrir: function (mois, filtre) { if (mois) vue.mois = mois; if (filtre) vue.filtre = filtre; U.ouvrirFenetre('recueil', 'venues'); } };
})();
