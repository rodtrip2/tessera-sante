// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Patients — mouvements et admission, interface (0.137.0). Logique : mouvements.js ; vue des chambres : ui-chambres.js.
 * Déplacer un patient (chambre, isolement, pièce, attente), permission et retour (toujours validé à la main), changement de
 * service, sortie ; admission en une fenêtre ; onglet « Mouvements » ; réglages (motifs, modes de sortie, identité).
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, K = SIC.chambres, V = SIC.mouvements, P = SIC.patients, C = SIC.crypto;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function fiches() { return U.chambres.fiches(); }
  function nom(id) { return U.chambres.nom(id); }
  function peut() { return !s().apercu && s().peut('SEJOUR'); }
  function jjh(v) { return v ? v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) + ' à ' + v.slice(11, 16) : ''; }
  function iso(x) { return V.local(Date.parse(x)); }
  function mesuresDe(sv, id) { return U.chambres.mesures(sv).filter(function (m) { return m.patientId === id; }); }
  function sejour(sv, id) { var sj = K.sejourEnCours(fiches()[id], sv); if (!sj) throw new Error('Ce patient n’est plus hospitalisé dans ce service.'); return sj; }

  // ------------------------------------------------------------ Champs
  function champHeure(libelle, v) {
    var i = h('input', { type: 'datetime-local', value: v || V.local(Date.now()) });
    return { el: h('label', {}, libelle, i), i: i, lire: function () { var x = V.dateHeure(i.value); if (!x) throw new Error(libelle + ' : indiquez la date et l’heure.'); return x; } };
  }
  /** Liste de l'établissement ou du service, avec « Autre » ; facultative. */
  function champListe(libelle, choix) {
    var sel = h('select', {}, [h('option', { value: '', text: 'Non précisé' })].concat(choix.map(function (x) { return h('option', { value: x, text: x }); }), [h('option', { value: '*', text: 'Autre…' })]));
    var autre = h('input', { type: 'text', maxlength: 120, hidden: true, 'aria-label': libelle + ', autre', placeholder: 'Préciser' });
    sel.addEventListener('change', function () { autre.hidden = sel.value !== '*'; if (!autre.hidden) autre.focus(); });
    return { el: h('label', {}, libelle, sel, autre), sel: sel, lire: function () { if (sel.value === '*' && !autre.value.trim()) throw new Error(libelle + ' : précisez.'); return sel.value === '*' ? autre.value.trim() : sel.value; } };
  }
  function mvt(heure, motif, plus) { var m = Object.assign({ heure: heure }, plus || {}); if (motif) m.motif = motif; return m; }
  async function ecrire(evts, libelle) {
    if (evts.length === 1) await s().enregistrer(evts[0].type, evts[0].data); else await s().enregistrerLot(evts, { libelle: libelle });
    U.chambres.choisir(null);
  }
  function ev(id, sj, d) { return { type: 'SEJOUR', data: Object.assign({ patientId: id, sejourId: sj.id }, d) }; }
  function titre(t, id) { return t + ' — ' + nom(id); }

  // ------------------------------------------------------------ Déplacer
  /** `cible` : { piece, lit } (lit absent : CSI ou pièce utilisée par les patients). */
  function deplacer(sv, id, cible) {
    try { sejour(sv, id); } catch (e) { return U.toast(e.message); }
    if (cible.piece.type === 'csi') return modaleIsolement(sv, id, cible.piece);
    if (cible.piece.type === 'piece') return modalePlacement(sv, id, cible.piece);
    return modaleChambre(sv, id, cible.piece.nom, cible.lit.nom);
  }
  function modaleChambre(sv, id, chambre, lit) {
    var sj = sejour(sv, id), cle = K.cle(chambre, lit), lib = K.libelle(chambre, lit), meme = K.cle(sj.chambre, sj.lit) === cle;
    if (meme) return sj.placement ? U.chambres.revenir(sv, id) : U.toast(nom(id) + ' occupe déjà ce lit.');
    var occ = (K.occupation(fiches(), sv)[cle] || []).filter(function (x) { return x.patient !== id; }), o = occ[0], ms = mesuresDe(sv, id);
    var quand = champHeure('Heure du mouvement'), motif = champListe(sj.chambre ? 'Motif du changement de chambre' : 'Motif', V.options(cfg(), sv).motifsChambre), choix = 'inverser', groupe = null;
    if (o) {
      var n = 'mv-' + C.hex(C.aleatoire(3)), radio = function (v, t) { return h('label', { class: 'case' }, h('input', { type: 'radio', name: n, value: v, checked: choix === v, onchange: function () { choix = v; } }), h('span', { text: t })); };
      if (!sj.chambre) choix = 'attente';
      groupe = h('fieldset', {}, h('legend', { text: 'Ce lit est occupé par ' + occ.map(function (x) { return nom(x.patient); }).join(', ') }),
        sj.chambre ? radio('inverser', 'Inverser : ' + nom(o.patient) + ' prend la place libérée, ' + K.libelle(sj.chambre, sj.lit)) : null,
        radio('attente', 'Mettre ' + nom(o.patient) + ' en attente d’une chambre'));
    }
    return U.modale(titre('Installer en ' + lib, id), h('div', { class: 'pile' },
      h('p', { text: sj.chambre ? K.libelle(sj.chambre, sj.lit) + ' → ' + lib : 'Pas encore de chambre → ' + lib }), groupe,
      ms.length ? h('p', { class: 'info', text: 'Une mesure est en cours : le patient reste où il est, seule la chambre gardée pour lui change.' }) : sj.placement ? h('p', { class: 'info', text: 'Il quitte ' + sj.placement.piece + ' pour cette chambre.' }) : null,
      h('div', { class: 'grille-2' }, quand.el, motif.el)), [{ texte: 'Annuler' }, { texte: 'Déplacer', classe: 'primaire', action: async function () {
      var ici = (K.occupation(fiches(), sv)[cle] || []).filter(function (x) { return x.patient !== id; }), maintenant = sejour(sv, id);
      if (ici.map(function (x) { return x.patient; }).join() !== occ.map(function (x) { return x.patient; }).join()) throw new Error('L’occupation de ce lit vient de changer : fermez puis recommencez.');
      var t = quand.lire(), m = motif.lire(), inv = o && choix === 'inverser', libere = K.libelle(maintenant.chambre, maintenant.lit), l = [];
      occ.forEach(function (x, i) {
        var vers = inv && !i ? { chambre: maintenant.chambre, lit: maintenant.lit || '' } : { chambre: '', lit: '' };
        l.push(ev(x.patient, { id: x.sejour }, Object.assign(vers, { mvt: mvt(t, m, inv && !i ? { inversion: true } : null) })));
      });
      l.push(ev(id, maintenant, Object.assign({ chambre: chambre, lit: lit || '', mvt: mvt(t, m, inv ? { inversion: true } : null) }, maintenant.placement && !ms.length ? { placement: null } : {})));
      await ecrire(l, inv ? 'Échange de chambres' : 'Changement de chambre');
      U.toast(nom(id) + ' : ' + lib + '.' + (o ? ' ' + nom(o.patient) + ' : ' + (inv ? libere : 'en attente d’une chambre') + '.' : ''));
    } }]);
  }
  function modalePlacement(sv, id, piece) {
    var sj = sejour(sv, id), quand = champHeure('Heure du mouvement'), occupe = piece.type === 'csi' ? K.csiOccupee(cfg(), fiches(), sv, piece.nom, id) : null;
    return U.modale(titre(piece.nom, id), h('div', { class: 'pile' },
      h('p', { text: piece.type === 'csi' ? 'Chambre ouverte, sans mesure d’isolement (en fin de mesure, en attendant de regagner sa chambre…).' : 'Passage dans cette pièce.' }),
      h('p', { class: 'muted', text: sj.chambre ? 'La chambre ' + K.libelle(sj.chambre, sj.lit) + ' reste gardée.' : 'Ce patient n’a pas encore de chambre.' }), occupe ? h('p', { class: 'alerte', text: 'Déjà occupée par ' + nom(occupe.patient) + '.' }) : null, quand.el),
    [{ texte: 'Annuler' }, { texte: 'Placer', classe: 'primaire', action: async function () { await ecrire([ev(id, sejour(sv, id), { placement: { piece: piece.nom }, mvt: mvt(quand.lire()) })]); U.toast(nom(id) + ' : ' + piece.nom + ' (chambre gardée).'); } }]);
  }
  /** Vers une chambre d'isolement : créer la mesure (formulaire d'Isolement et contention), ou chambre ouverte. */
  function modaleIsolement(sv, id, piece) {
    var ouvert = function (m) { return s().ouvert(m); }, F = 'isocont.mesure', suite = null, permis = false;
    try { permis = SIC.modules.peutProposer('patients', F, cfg(), ouvert) && s().peut('MESURE_DEBUT') && SIC.modules.enService('isocont', cfg()); } catch (e) { permis = false; }
    if (mesuresDe(sv, id).length) return U.alerte('Une mesure est déjà en cours pour ce patient : son changement de lieu se saisit dans Isolement et contention.');
    return U.modale(titre(piece.nom, id), h('div', { class: 'pile' },
      h('p', { text: 'Le patient fait-il l’objet d’une mesure d’isolement ou de contention ?' }),
      h('p', { class: 'muted', text: 'Une mesure repose sur la décision d’un psychiatre : le formulaire s’ouvre prérempli, rien n’est enregistré sans votre validation. Sa chambre reste gardée.' }),
      permis ? null : h('p', { class: 'info', text: 'Vous n’avez pas accès à la création d’une mesure.' })),
    [{ texte: 'Annuler' }, { texte: 'Non, chambre ouverte…', action: function () { suite = function () { modalePlacement(sv, id, piece); }; } }].concat(permis ? [{ texte: 'Créer une mesure…', classe: 'primaire', action: function () { suite = function () { U.chambres.choisir(null); SIC.modules.proposer('patients', F, { patient: id, service: sv, lieu: piece.nom }, cfg(), ouvert); }; } }] : []))
      .then(function () { if (suite) suite(); });
  }
  function modaleAttente(sv, id) {
    var sj = sejour(sv, id), quand = champHeure('Heure du mouvement'), motif = champListe('Motif', V.options(cfg(), sv).motifsChambre);
    return U.modale(titre('Mettre en attente', id), h('div', { class: 'pile' }, h('p', { text: 'La chambre ' + K.libelle(sj.chambre, sj.lit) + ' est libérée ; le patient reste dans le service, en attente d’une chambre.' }), h('div', { class: 'grille-2' }, quand.el, motif.el)),
      [{ texte: 'Annuler' }, { texte: 'Libérer la chambre', classe: 'primaire', action: async function () { await ecrire([ev(id, sejour(sv, id), { chambre: '', lit: '', mvt: mvt(quand.lire(), motif.lire()) })]); U.toast(nom(id) + ' : en attente d’une chambre.'); } }]);
  }

  // ------------------------------------------------------------ Permission
  /** Permissions de l'agenda du patient, du jour et du lendemain (module Agenda ouvert à l'agent) : [{ debut, fin, statut, titre }]. */
  function permissionsAgenda(sv, id) {
    try {
      var A = SIC.agenda, st = s().ouvert('agenda') ? s().etatModule('agenda') : null, n = Date.now(); if (!st || !A) return [];
      return A.elements(st, fiches(), [sv], n - 12 * 36e5, n + 36 * 36e5).filter(function (x) { return x.rdv && x.rdv.nature === 'permission' && (x.rdv.patients || []).indexOf(id) >= 0 && x.fin; })
        .map(function (x) { return { debut: V.local(x.debut), fin: V.local(x.fin), statut: A.statutPermission(x.rdv, x.occurrence), titre: x.rdv.titre || 'Permission' }; }).filter(function (x) { return x.statut !== 'refusee' && x.fin > V.local(n); });
    } catch (e) { return []; }
  }
  function modalePermission(sv, id) {
    var ag = permissionsAgenda(sv, id), x = ag[0], n = Date.now(), dep = champHeure('Départ'), ret = champHeure('Retour prévu', x ? x.fin : V.local(n + 4 * 36e5)), motif = h('input', { type: 'text', maxlength: 200, placeholder: 'ex. en famille (facultatif)' });
    var avis = h('p', { class: x && x.statut === 'validee' ? 'info' : 'alerte', text: x ? 'Prévue à l’Agenda du ' + jjh(x.debut) + ' au ' + jjh(x.fin) + (x.statut === 'validee' ? ', validée.' : ' : pas encore validée.') : 'Aucune permission validée trouvée à l’Agenda : vérifiez l’accord du médecin.' });
    return U.modale(titre('Départ en permission', id), h('div', { class: 'pile' }, avis, h('div', { class: 'grille-2' }, dep.el, ret.el), h('label', {}, 'Précision', motif), h('small', { class: 'muted', text: 'La chambre reste gardée. Le retour se valide à la main, il n’est jamais automatique.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer le départ', classe: 'primaire', action: async function () { var t = dep.lire(); await ecrire([ev(id, sejour(sv, id), { permission: { depart: t, retourPrevu: ret.lire() }, mvt: mvt(t, motif.value.trim()) })]); U.toast(nom(id) + ' : en permission.'); } }]);
  }
  function modaleRetour(sv, id) {
    var sj = sejour(sv, id), quand = champHeure('Heure du retour'), note = h('input', { type: 'text', maxlength: 200, placeholder: 'facultatif' });
    return U.modale(titre('Retour de permission', id), h('div', { class: 'pile' }, h('p', { text: 'Parti(e) le ' + jjh(sj.permission.depart) + ', retour prévu le ' + jjh(sj.permission.retourPrevu) + '.' }), quand.el, h('label', {}, 'Précision', note)),
      [{ texte: 'Annuler' }, { texte: 'Valider le retour', classe: 'primaire', action: async function () { await ecrire([ev(id, sejour(sv, id), { permission: null, mvt: mvt(quand.lire(), note.value.trim()) })]); U.toast(nom(id) + ' : de retour.'); } }]);
  }

  // ------------------------------------------------------------ Changement de service, sortie
  function modaleMutation(sv, id) {
    var sj = sejour(sv, id), autres = U.tousServices().filter(function (x) { return x.code !== sv; }), quand = champHeure('Heure du mouvement'), ms = mesuresDe(sv, id), motif = h('input', { type: 'text', maxlength: 200, placeholder: 'facultatif' });
    var sel = h('select', {}, autres.map(function (x) { return h('option', { value: x.code, text: x.libelle }); }));
    if (!autres.length) return U.alerte('Aucun autre service dans Tessera : enregistrez une sortie, avec la destination.');
    return U.modale(titre('Changer de service', id), h('div', { class: 'pile' },
      ms.length ? h('p', { class: 'alerte', text: 'Une mesure d’isolement ou de contention est en cours : saisissez aussi son changement de lieu dans Isolement et contention.' }) : null, sj.permission ? h('p', { class: 'alerte', text: 'Ce patient est en permission : validez d’abord son retour.' }) : null,
      h('div', { class: 'grille-2' }, h('label', {}, 'Vers le service', sel), quand.el), h('label', {}, 'Motif', motif), h('small', { class: 'muted', text: 'Le séjour continue. Le patient arrive « à installer » dans l’autre service, qui choisit sa chambre. Médecins et référents restent à mettre à jour sur sa fiche. Service sans Tessera : enregistrez une sortie.' })),
    [{ texte: 'Annuler' }, { texte: 'Changer de service', classe: 'primaire', action: async function () {
      var x = sejour(sv, id), d = { service: sel.value, chambre: '', lit: '', mvt: mvt(quand.lire(), motif.value.trim()) };
      if (x.permission) throw new Error('Ce patient est en permission : validez d’abord son retour.');
      if (x.placement) d.placement = null;
      await ecrire([ev(id, x, d), { type: 'PATIENT', data: { patientId: id, service: sel.value } }], 'Changement de service'); U.toast(nom(id) + ' : ' + U.libService(sel.value) + ', à installer.');
    } }]);
  }
  function modaleSortie(sv, id) {
    sejour(sv, id);
    var quand = champHeure('Heure de la sortie'), mode = champListe('Mode de sortie', V.options(cfg(), sv).modesSortie), dest = h('input', { type: 'text', maxlength: 200, placeholder: 'établissement, service, structure (facultatif)' }), ms = mesuresDe(sv, id);
    return U.modale(titre('Sortie', id), h('div', { class: 'pile' }, ms.length ? h('p', { class: 'alerte', text: 'Une mesure d’isolement ou de contention est en cours : saisissez sa fin dans Isolement et contention.' }) : null,
      h('div', { class: 'grille-2' }, quand.el, mode.el), h('label', {}, 'Destination', dest), h('small', { class: 'muted', text: 'Le séjour est terminé et la chambre libérée. La fiche et l’historique sont conservés.' })),
    [{ texte: 'Annuler' }, { texte: 'Enregistrer la sortie', classe: 'primaire', action: async function () { var t = quand.lire(); await ecrire([ev(id, sejour(sv, id), { sortie: t.slice(0, 10), modeSortie: mode.lire(), destination: dest.value.trim(), mvt: mvt(t) })]); U.toast(nom(id) + ' : sortie enregistrée.'); } }]);
  }

  // ------------------------------------------------------------ Autour du plan
  /** Patient choisi : ce qu'on peut faire de lui. */
  function barreChoisi(c, ms) {
    var id = c.choisi, sj = K.sejourEnCours(c.fiches[id], c.sv), b = function (t, fn, cl) { return h('button', { class: 'btn petit' + (cl ? ' ' + cl : ''), type: 'button', onclick: fn }, t); };
    return h('div', { class: 'ch-choix', role: 'group', 'aria-label': 'Patient choisi' }, h('span', { 'aria-live': 'polite' }, h('b', { text: nom(id) }), h('small', { class: 'muted', text: ' ' + (sj.chambre ? 'chambre ' + K.libelle(sj.chambre, sj.lit) : 'sans chambre') + ' · choisissez « Placer ici » sur le plan, ou :' })),
      h('div', { class: 'actions gauche' }, b('Fiche', function () { U.chambres.ouvrirFiche(id); }), sj.placement && !ms.length ? b('Retour en chambre', function () { U.chambres.revenir(c.sv, id); }) : null,
        sj.permission ? b('Valider le retour…', function () { modaleRetour(c.sv, id); }) : b('Permission…', function () { modalePermission(c.sv, id); }),
        sj.chambre ? b('Mettre en attente…', function () { modaleAttente(c.sv, id); }) : null, b('Changer de service…', function () { modaleMutation(c.sv, id); }), b('Sortie…', function () { modaleSortie(c.sv, id); }), b('Ne plus choisir', function () { U.chambres.choisir(null); })));
  }
  /** Sous le plan : patients à installer, permissions en cours. */
  function listesSousPlan(c) {
    var l = V.aInstaller(c.fiches, c.sv), p = c.au ? [] : V.enPermission(c.fiches, c.sv, Date.now()), r = [];
    if (l.length) r.push(h('section', { class: 'panneau ch-installer' }, h('h2', { text: 'À installer (' + l.length + ')' }), h('ul', { class: 'liste-simple' }, l.map(function (x) {
      return h('li', {}, U.chambres.bPatient(c, { patient: x.patient, etat: c.enMesure[x.patient] ? 'mesure' : 'present' }), h('small', { class: 'muted', text: x.attente ? 'en attente d’une chambre' : 'admis(e), pas encore de chambre' })); }))));
    if (p.length) r.push(h('section', { class: 'panneau ch-permissions' }, h('h2', { text: 'En permission (' + p.length + ')' }), h('div', { class: 'table-wrap' }, h('table', { class: 'sans-tri' }, h('thead', {}, h('tr', {}, ['Patient', 'Chambre gardée', 'Départ', 'Retour prévu', ''].map(function (t) { return h('th', { scope: 'col', text: t }); }))), h('tbody', {}, p.map(function (x) {
      return h('tr', {}, h('td', {}, h('button', { class: 'btn lien', type: 'button', onclick: function () { U.chambres.ouvrirFiche(x.patient); } }, nom(x.patient))), h('td', { text: K.libelle(x.sejour.chambre, x.sejour.lit) || '—' }), h('td', { text: jjh(x.depart) }), h('td', {}, jjh(x.retourPrevu), x.depasse ? h('span', { class: 'badge bad', text: 'retour non validé' }) : null),
        h('td', { class: 'actions-ligne' }, c.agir ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Valider le retour : ' + nom(x.patient), onclick: function () { modaleRetour(c.sv, x.patient); } }, 'Valider le retour…') : null)); }))))));
    return r;
  }

  // ------------------------------------------------------------ Admission
  function modaleAdmission(svInit) {
    var svs = U.services(), libre = U.identite.creationLibre(), sv = h('select', {}, svs.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === (svInit || U.App.service) }); }));
    var t = function (n, o) { return h('input', Object.assign({ type: 'text', maxlength: n, autocomplete: 'off' }, o || {})); };
    var ipp = t(30), nomN = t(80), prenom = t(80), nomU = t(80, { placeholder: 'si différent' }), naissance = h('input', { type: 'date', max: V.local(Date.now()).slice(0, 10) }), idt = U.identite.champs({ statutIdentite: 'provisoire' }), iep = t(30);
    var sexe = h('select', {}, [['', '—']].concat(Object.keys(P.SEXES).map(function (k) { return [k, P.SEXES[k]]; })).map(function (x) { return h('option', { value: x[0], text: x[1] }); }));
    var quand = champHeure('Entrée'), modes = cfg().modesHospitalisation || [], mode = h('select', {}, [h('option', { value: '', text: '— Non renseigné —' })].concat(modes.map(function (x) { return h('option', { value: x.code, text: x.code + ' — ' + x.libelle }); })));
    var lits = h('select'), zoneLit = h('label', {}, 'Chambre', lits), texteCh = t(20, { placeholder: 'ex. 412' }), texteLit = t(6, { placeholder: 'ex. P' }), zoneTexte = h('div', { class: 'grille-2' }, h('label', {}, 'Chambre (vide : plus tard)', texteCh), h('label', {}, 'Lit', texteLit));
    var medecin = null, zoneMed = h('div'), zoneMode = h('label', {}, 'Mode d’hospitalisation', mode), avis = h('div', { class: 'pile', 'aria-live': 'polite' }), identite = h('div', { class: 'pile' });
    function connue() { var v = ipp.value.trim(); return v ? Object.keys(fiches()).map(function (k) { return fiches()[k]; }).filter(function (f) { return f.ipp === v; })[0] || null : null; }
    function exige() { return V.options(cfg(), sv.value).identiteComplete; }
    function saisie() { return { id: '__admission', ipp: ipp.value.trim(), nomNaissance: nomN.value.trim().toUpperCase(), nom: (nomU.value.trim() || nomN.value.trim()).toUpperCase(), prenom: prenom.value.trim(), naissance: naissance.value, sexe: sexe.value }; }
    function maj() {
      var f = connue(), l = []; identite.hidden = !!f;
      if (f) {
        var sj = V.sejourEnCours(f);
        l.push(h('p', { class: sj ? 'alerte' : 'info', text: 'Fiche existante : ' + U.libPatient(f) + (f.naissance ? ', né(e) le ' + f.naissance.split('-').reverse().join('/') : '') + '. ' + (sj ? 'Un séjour est déjà en cours (' + (U.libService(sj.service) || 'service non précisé') + ') : utilisez « Changer de service » ou enregistrez d’abord sa sortie.' : 'Vérifiez son identité : un nouveau séjour sera ouvert sur sa fiche.') }));
      } else {
        if (!libre) l.push(h('p', { class: 'alerte', text: 'Les fiches se créent par l’import de la liste du dossier patient informatisé (réglage de l’établissement) : indiquez l’IPP d’une fiche existante.' }));
        var x = saisie();
        if (x.nom && x.prenom) {
          var doubles = SIC.identite.doublonsTraits(Object.keys(fiches()).map(function (k) { return fiches()[k]; }).filter(function (y) { return !y.fusionneDans; }).concat([x])).map(function (d) { return d.a.id === x.id ? d.b : d.b.id === x.id ? d.a : null; }).filter(Boolean);
          if (doubles.length) l.push(h('p', { class: 'alerte', text: 'Ce patient est peut-être déjà connu : ' + doubles.map(function (d) { return U.libPatient(d) + (d.ipp ? ' (IPP ' + d.ipp + ')' : ''); }).join(', ') + '. Vérifiez avant de créer une autre fiche.' }));
          else {
            var presents = Object.keys(fiches()).map(function (k) { return fiches()[k]; }).filter(function (y) { return !y.fusionneDans && V.sejourEnCours(y, sv.value); }).concat([x]), hm = SIC.identite.homonymes(presents)[x.id] || [];
            if (hm.length) l.push(h('p', { class: 'alerte', text: 'Homonyme dans le service : ' + hm.map(nom).join(', ') + '. Vérifiez l’identité.' }));
          }
        }
      }
      U.vider(avis); l.forEach(function (y) { avis.appendChild(y); });
    }
    function majService() {
      var ls = K.lits(cfg(), sv.value).filter(function (l) { return !l.csi; }), occ = K.occupation(fiches(), sv.value), avant = lits.value; U.vider(lits);
      lits.appendChild(h('option', { value: '', text: 'Plus tard : à installer' }));
      ls.forEach(function (l) { var pris = (occ[l.cle] || []).length; lits.appendChild(h('option', { value: l.cle, text: l.libelle + (pris ? ' — occupé' : ''), disabled: !!pris, selected: l.cle === avant && !pris })); });
      zoneLit.hidden = !ls.length; zoneTexte.hidden = !!ls.length; zoneMode.hidden = !P.optionsFiche(cfg(), sv.value).psychiatrie;
      medecin = U.medecins.champ({ valeur: '', id: '', service: sv.value, libelle: '1re ligne' }); U.vider(zoneMed); zoneMed.appendChild(h('label', {}, P.optionsFiche(cfg(), sv.value).medecin1, medecin)); maj();
    }
    identite.appendChild(h('div', { class: 'grille-2' }, h('label', {}, 'Nom de naissance', nomN), h('label', {}, 'Premier prénom de naissance', prenom), h('label', {}, 'Date de naissance', naissance), h('label', {}, 'Sexe', sexe), h('label', {}, 'Nom utilisé', nomU), h('label', {}, 'Prénom utilisé', idt.prenomUtilise), h('label', {}, 'Lieu de naissance', idt.lieuNaissance)));
    idt.lignes.forEach(function (x) { identite.appendChild(x); });
    [ipp, nomN, prenom, nomU, naissance, sexe].forEach(function (x) { x.addEventListener('change', maj); }); sv.addEventListener('change', majService); majService();
    return U.modale('Admission', h('div', { class: 'pile' }, h('label', {}, 'IPP (numéro permanent du patient, NPP)', ipp), avis, identite,
      h('h3', { text: 'Séjour' }), h('div', { class: 'grille-2' }, h('label', {}, 'Service', sv), quand.el, zoneLit, h('label', {}, 'Numéro de séjour (IEP, facultatif)', iep), zoneMode, zoneMed), zoneTexte),
    [{ texte: 'Annuler' }, { texte: 'Admettre', classe: 'primaire', action: async function () {
      var f = connue(), x = saisie(), l = [], entree = quand.lire(), id = f ? f.id : 'P' + C.hex(C.aleatoire(5));
      if (entree > V.local(Date.now() + 10 * 60000)) throw new Error('L’admission se saisit à l’arrivée du patient : l’heure choisie est à venir.');
      if (f) { if (V.sejourEnCours(f)) throw new Error('Un séjour est déjà en cours pour ce patient.'); if (f.service !== sv.value) l.push({ type: 'PATIENT', data: { patientId: id, service: sv.value } }); }
      else {
        if (!libre) throw new Error('Indiquez l’IPP d’une fiche existante.');
        if (!x.nom) throw new Error('Indiquez le nom de naissance.');
        if (U.identite.ippObligatoire() && !x.ipp) throw new Error('L’IPP est obligatoire pour créer une fiche (réglage de l’établissement : identité des patients).');
        var manque = [['prenom', 'premier prénom de naissance'], ['naissance', 'date de naissance'], ['sexe', 'sexe']].filter(function (y) { return !x[y[0]]; }).map(function (y) { return y[1]; });
        if (exige() && manque.length) throw new Error('À compléter : ' + manque.join(', ') + '.');
        if (x.naissance > entree.slice(0, 10)) throw new Error('La date de naissance est après l’entrée.');
        var d = { patientId: id, ipp: x.ipp, nom: x.nom, nomNaissance: x.nomNaissance, prenom: x.prenom, naissance: x.naissance, sexe: x.sexe, service: sv.value };
        idt.lire().forEach(function (y) { if (y[1]) d[y[0]] = y[1]; }); l.push({ type: 'PATIENT', data: d });
      }
      if (medecin.nom()) l.push({ type: 'PATIENT', data: { patientId: id, medecin1: medecin.nom(), medecin1Id: medecin.medecinId() || '' } });
      if (!zoneMode.hidden && mode.value) l.push({ type: 'MODE_HOSPI', data: { patientId: id, mode: mode.value, date: new Date(entree).getTime() } });
      var c = zoneLit.hidden ? [texteCh.value.trim(), texteLit.value.trim().toUpperCase()] : lits.value.split('|');
      if (c[0] && K.occupant(fiches(), sv.value, c[0], c[1] || '')) throw new Error('Ce lit est occupé : choisissez-en un autre, ou « Plus tard ».');
      l.push({ type: 'SEJOUR', data: { patientId: id, sejourId: 'S' + C.hex(C.aleatoire(4)), iep: iep.value.trim(), entree: entree.slice(0, 10), service: sv.value, chambre: c[0] || '', lit: c[1] || '', mvt: mvt(entree) } });
      await s().enregistrerLot(l, { libelle: 'Admission' }); U.toast('Admission enregistrée' + (c[0] ? '.' : ' : patient à installer.'));
    } }], { large: true, focus: ipp });
  }

  // ------------------------------------------------------------ Onglet « Mouvements »
  var vue = { jours: '7', type: '', du: '', au: '' };
  function vueMouvements() {
    var svs = U.App.service && U.App.service !== '*' ? [U.App.service] : U.services().map(function (x) { return x.code; }), auj = V.local(Date.now()).slice(0, 10);
    var de = vue.jours === 'dates' ? new Date((vue.du || auj) + 'T00:00').getTime() : Date.now() - +vue.jours * 864e5, a = vue.jours === 'dates' ? new Date((vue.au || auj) + 'T23:59:59').getTime() : Date.now() + 10 * 60000;
    var l = V.liste(fiches(), svs, de, a).filter(function (x) { return !vue.type || x.m.type === vue.type; }), max = 300;
    var maj = function (k) { return function (e) { vue[k] = e.target.value; U.rendreContenu(); }; };
    return h('div', { class: 'pile ch-vue' }, h('div', { class: 'barre' }, h('h1', { text: 'Mouvements' + (svs.length === 1 ? ' — ' + U.libService(svs[0]) : '') }), h('div', { class: 'espace' }), peut() ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleAdmission(svs[0]); } }, '+ Admission') : null),
      h('div', { class: 'barre' }, h('label', { class: 'en-ligne' }, 'Période', h('select', { onchange: maj('jours') }, [['1', '24 heures'], ['7', '7 jours'], ['30', '30 jours'], ['365', '12 mois'], ['dates', 'Dates…']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: vue.jours === x[0] }); }))),
        vue.jours === 'dates' ? h('span', { class: 'en-ligne' }, 'du', h('input', { type: 'date', value: vue.du || auj, max: auj, 'aria-label': 'Du', onchange: maj('du') }), 'au', h('input', { type: 'date', value: vue.au || auj, max: auj, 'aria-label': 'Au', onchange: maj('au') })) : null,
        h('label', { class: 'en-ligne' }, 'Mouvement', h('select', { onchange: maj('type') }, [h('option', { value: '', text: 'Tous' })].concat(Object.keys(V.TYPES).map(function (k) { return h('option', { value: k, text: V.TYPES[k], selected: vue.type === k }); }))))),
      h('section', { class: 'panneau' }, l.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'mv-table' }, h('thead', {}, h('tr', {}, ['Date', 'Patient', 'Mouvement', 'Détail'].concat(svs.length > 1 ? ['Service'] : [], ['Saisi par']).map(function (t) { return h('th', { scope: 'col', text: t }); }))), h('tbody', {}, l.slice(0, max).map(function (x) {
        return h('tr', { 'data-type': x.m.type }, h('td', { class: 'nowrap', 'data-tri': x.m.du, text: x.m.sansHeure ? jjh(iso(x.m.du)).slice(0, 10) : jjh(iso(x.m.du)) }), h('td', {}, h('button', { class: 'btn lien', type: 'button', onclick: function () { U.chambres.ouvrirFiche(x.patient); } }, nom(x.patient))), h('td', { text: V.TYPES[x.m.type] }), h('td', { text: V.detail(x.m, U.libService) }), svs.length > 1 ? h('td', { text: U.libService(x.m.service) }) : null, h('td', { text: s().nomAuteur(x.m.par) }));
      })))) : h('p', { class: 'muted', text: 'Aucun mouvement sur cette période.' }), l.length > max ? h('p', { class: 'muted', text: 'Les ' + max + ' plus récents sur ' + l.length + ' : réduisez la période.' }) : null));
  }
  /** Parcours d'un séjour, dans la fiche du patient. */
  function parcoursSejour(sj) {
    var l = V.parcours(sj).reverse(); if (!l.length) return null;
    return h('details', { class: 'mv-parcours', open: !sj.sortie }, h('summary', { text: 'Mouvements du séjour (' + l.length + ')' }), h('ul', { class: 'liste-simple' }, l.map(function (m) { return h('li', {}, h('b', { text: m.sansHeure ? jjh(iso(m.du)).slice(0, 10) : jjh(iso(m.du)) }), ' ' + V.TYPES[m.type] + (V.detail(m, U.libService) ? ' : ' + V.detail(m, U.libService) : '')); })));
  }

  // ------------------------------------------------------------ Réglages
  var portee = null;
  function panneauReglages() {
    var svs = ((s().roles() || []).indexOf('ADMIN') >= 0 ? ['*'] : []).concat(s().mesServices()); if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Mouvements et admission' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var brut = (cfg().mouvements || {})[portee], o = V.options(cfg(), portee), mc = h('textarea', { rows: 7 }), so = h('textarea', { rows: 8 }), id = h('input', { type: 'checkbox', checked: o.identiteComplete }); mc.value = o.motifsChambre.join('\n'); so.value = o.modesSortie.join('\n');
    async function garder(v) { var x = Object.assign({}, cfg().mouvements); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['mouvements', x]]); U.toast('Réglage enregistré.'); } catch (e) { U.alerte(e.message); } }
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Mouvements et admission' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      portee !== '*' ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('div', { class: 'grille-2' }, h('label', {}, 'Motifs de changement de chambre (un par ligne)', mc), h('label', {}, 'Modes de sortie (un par ligne)', so)), h('small', { class: 'muted', text: '« Autre », avec un texte, est toujours ajouté.' }),
      h('label', { class: 'case' }, id, h('span', { text: 'À l’admission, prénom, date de naissance et sexe obligatoires (le nom l’est toujours)' })),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { var a = V.listeTextes(mc.value.split('\n')), b = V.listeTextes(so.value.split('\n')); if (!a.length || !b.length) { U.alerte('Gardez au moins un motif et un mode de sortie.'); return; } garder({ motifsChambre: a, modesSortie: b, identiteComplete: id.checked }); } }, 'Enregistrer'),
        brut ? h('button', { class: 'btn', type: 'button', onclick: function () { garder(null); } }, portee === '*' ? 'Reprendre les réglages proposés' : 'Revenir aux réglages de l’établissement') : null));
  }

  U.mouvements = { deplacer: deplacer, barreChoisi: barreChoisi, listesSousPlan: listesSousPlan, modaleAdmission: modaleAdmission, parcoursSejour: parcoursSejour, panneauReglages: panneauReglages };
  SIC.modules.obtenir('patients').interface.vues.mouvements = vueMouvements;
})();
