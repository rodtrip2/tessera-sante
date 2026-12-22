// SPDX-License-Identifier: EUPL-1.2
/*
 * Chambres et lits — interface (0.29.0, décisions du porteur du 11 novembre 2026). Logique : chambres.js.
 * Liste des pièces d'un service (Administration → Patients → Chambres et lits, cadre et administrateur) ; choix du lit
 * dans une liste (séjour du patient) ; un lit déjà occupé : Tessera propose de déplacer l'autre patient, en cascade, puis
 * enregistre les déplacements du dernier au premier.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, K = SIC.chambres;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  /** Fiches avec leurs séjours (module Patients si la clé est détenue, sinon celles de l'état affiché). */
  function fiches() {
    try { var e = s().ouvert('patients') ? s().etatModule('patients') : null; if (e && e.fiches) return e.fiches; } catch (err) { /* état affiché */ }
    return (U.st() && U.st().patients) || {};
  }
  /** Nom affiché d'un patient : celui de l'état affiché d'abord (identité réduite selon le rôle : initiales…). */
  function nom(id) { var f = (U.st() && U.st().patients || {})[id] || fiches()[id] || {}; return ((f.nom || '?') + ' ' + (f.prenom || '')).trim(); }

  // ------------------------------------------------------------ Administration : liste des pièces d'un service
  var vueAdmin = { service: null };
  function panneau() {
    var svs = (s().roles().indexOf('ADMIN') >= 0 ? U.tousServices() : U.services());
    if (!svs.length) return h('section', { class: 'panneau' }, h('h2', { text: 'Chambres et lits' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var sv = vueAdmin.service && svs.some(function (x) { return x.code === vueAdmin.service; }) ? vueAdmin.service : svs[0].code;
    var l = K.liste(cfg(), sv), depart = !l, travail = JSON.parse(JSON.stringify(l || K.listeDepart(cfg(), sv)));
    travail.pieces = travail.pieces.map(function (p, i) { return K.piece(p, i); }).filter(Boolean);
    var sel = h('select', { 'aria-label': 'Service', class: 'champ-moyen', onchange: function () { vueAdmin.service = sel.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === sv }); }));
    var corps = h('tbody');
    function dessiner() {
      U.vider(corps);
      travail.pieces.forEach(function (p, i) {
        var nomI = h('input', { type: 'text', maxlength: 40, value: p.nom, 'aria-label': 'Nom (ligne ' + (i + 1) + ')', oninput: function () { p.nom = nomI.value; } });
        var typ = h('select', { 'aria-label': 'Type (ligne ' + (i + 1) + ')', onchange: function () { p.type = typ.value; dessiner(); } }, Object.keys(K.TYPES).map(function (k) { return h('option', { value: k, text: K.TYPES[k], selected: p.type === k }); }));
        var lits = h('input', { type: 'text', maxlength: 60, value: p.type === 'piece' ? '' : p.lits.filter(Boolean).join(', '), placeholder: 'vide : un lit', disabled: p.type === 'piece', 'aria-label': 'Lits (ligne ' + (i + 1) + ')', oninput: function () { p.lits = lits.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); } });
        var nat = p.type === 'piece' ? h('select', { 'aria-label': 'Nature (ligne ' + (i + 1) + ')', onchange: function () { p.nature = nat.value; } }, Object.keys(K.NATURES).map(function (k) { return h('option', { value: k, text: K.NATURES[k], selected: p.nature === k }); })) : h('span', { class: 'muted', text: '—' });
        var usage = p.type === 'piece' ? h('input', { type: 'checkbox', checked: !!p.usage, 'aria-label': 'Utilisée par les patients (ligne ' + (i + 1) + ')', onchange: function () { p.usage = usage.checked; } }) : null;
        corps.appendChild(h('tr', {}, h('td', {}, nomI), h('td', {}, typ), h('td', {}, lits), h('td', {}, nat), h('td', {}, usage),
          h('td', { class: 'actions-ligne' },
            h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Monter', disabled: i === 0, onclick: function () { travail.pieces.splice(i - 1, 0, travail.pieces.splice(i, 1)[0]); dessiner(); } }, '↑'),
            h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Retirer la ligne ' + (i + 1), onclick: function () { travail.pieces.splice(i, 1); dessiner(); } }, '✕'))));
      });
    }
    dessiner();
    function ajouter(type) { travail.pieces.push({ id: 'p' + SIC.crypto.hex(SIC.crypto.aleatoire(3)), nom: '', type: type, lits: type === 'piece' ? [] : [''], nature: type === 'piece' ? 'bureau' : '', usage: false, w: 1, h: 1 }); dessiner(); }
    return h('section', { class: 'panneau' }, h('h2', { text: 'Chambres et lits' }),
      h('p', { class: 'muted', text: 'Une ligne par pièce. Chambre : ses lits séparés par des virgules (ex. « P, F » pour 417 P et 417 F ; vide pour une chambre à un lit). Les chambres de soins intensifs (CSI) de cette liste deviennent les lieux d’isolement du service. Les autres pièces n’ont pas de lit ; cochez « Utilisée par les patients » pour y montrer un patient sur le plan.' }),
      h('label', { class: 'en-ligne' }, 'Service', sel),
      depart ? h('p', { class: 'info', text: 'Liste pas encore réglée pour ce service : les lieux d’isolement déjà réglés sont repris comme CSI. Complétez puis enregistrez.' }) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'sans-tri ch-liste' }, h('thead', {}, h('tr', {}, ['Nom', 'Type', 'Lits', 'Nature (autre pièce)', 'Utilisée par les patients', ''].map(function (t) { return h('th', { text: t }); }))), corps)),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn petit', type: 'button', onclick: function () { ajouter('chambre'); } }, '+ Chambre'), h('button', { class: 'btn petit', type: 'button', onclick: function () { ajouter('csi'); } }, '+ CSI'),
        h('button', { class: 'btn petit', type: 'button', onclick: function () { ajouter('piece'); } }, '+ Autre pièce')),
      h('div', { class: 'actions' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function () {
        try {
          var vus = {};
          travail.pieces.forEach(function (p) { var n = (p.nom || '').trim(); if (!n) throw new Error('Chaque ligne a un nom.'); if (vus[n.toLowerCase()]) throw new Error('Deux pièces s’appellent « ' + n + ' ».'); vus[n.toLowerCase()] = 1; });
          // Lit retiré alors qu'un patient l'occupe : avertir
          var gardes = K.occupation(fiches(), sv), nouv = { chambres: {} }; nouv.chambres[sv] = { colonnes: travail.colonnes || 8, pieces: travail.pieces };
          var perdus = Object.keys(gardes).filter(function (k) { return !K.lits(nouv, sv).some(function (x) { return x.cle === k; }); });
          if (perdus.length && !await SIC.ui.confirmer('Des patients occupent des lits retirés ou renommés (' + perdus.map(function (k) { return k.replace('|', ' '); }).join(', ') + ') : leur lit restera affiché tel quel jusqu’à un changement. Enregistrer ?')) return;
          var v = JSON.parse(JSON.stringify(cfg().chambres || {}));
          v[sv] = { colonnes: travail.colonnes || 8, pieces: travail.pieces.map(function (p) { var x = { id: p.id, nom: p.nom.trim(), type: p.type }; if (p.type !== 'piece') x.lits = (p.lits || []).filter(Boolean); else { x.nature = p.nature; if (p.usage) x.usage = true; } ['x', 'y', 'w', 'h', 'couleur'].forEach(function (k) { if (p[k] != null && p[k] !== '') x[k] = p[k]; }); return x; }) };
          await U.enregistrerConfig([['chambres', v]]);
          U.toast('Chambres et lits enregistrés.');
        } catch (e) { SIC.ui.alerte(e.message); }
      } }, 'Enregistrer')));
  }

  // ------------------------------------------------------------ Choix du lit (séjour)
  /**
   * Champ « Lit » d'un séjour : liste des lits du service (occupation affichée) si la liste est réglée, sinon chambre et
   * lit en texte libre. Renvoie { noeud, valeur(): { chambre, lit }, service(sv) }.
   */
  function selecteurLit(service, chambre, lit, patient) {
    var zone = h('div', { class: 'grille-2' }), courant = { chambre: chambre || '', lit: lit || '' }, lire = function () { return courant; };
    function dessiner(sv) {
      U.vider(zone);
      var ls = K.lits(cfg(), sv);
      if (!ls.length) {
        var c = h('input', { type: 'text', value: courant.chambre, placeholder: 'ex. 412', 'aria-label': 'Chambre' }), l = h('input', { type: 'text', value: courant.lit, placeholder: 'ex. U, P, F', 'aria-label': 'Lit' });
        zone.appendChild(h('label', {}, 'Chambre', c)); zone.appendChild(h('label', {}, 'Lit', l));
        lire = function () { return { chambre: c.value.trim(), lit: l.value.trim().toUpperCase() }; };
        return;
      }
      var occ = K.occupation(fiches(), sv), k0 = K.cle(courant.chambre, courant.lit), connu = ls.some(function (x) { return x.cle === k0; });
      var sel = h('select', { 'aria-label': 'Chambre et lit' }, [h('option', { value: '', text: '— Aucun lit —' })]
        .concat(!connu && courant.chambre ? [h('option', { value: k0, text: K.libelle(courant.chambre, courant.lit) + ' (hors de la liste)', selected: true })] : [])
        .concat(ls.map(function (x) {
          var o = (occ[x.cle] || []).filter(function (y) { return y.patient !== patient; });
          return h('option', { value: x.cle, text: x.libelle + (x.csi ? ' (CSI)' : '') + (o.length ? ' — occupé : ' + o.map(function (y) { return nom(y.patient); }).join(', ') : ' — libre'), selected: x.cle === k0 });
        })));
      zone.appendChild(h('label', {}, 'Chambre et lit', sel));
      zone.appendChild(h('small', { class: 'muted', text: 'Un lit occupé : Tessera proposera de déplacer l’autre patient.' }));
      lire = function () { var v = sel.value.split('|'); return { chambre: v[0] || '', lit: v[1] || '' }; };
    }
    dessiner(service);
    return { noeud: zone, valeur: function () { return lire(); }, service: function (sv) { courant = lire(); dessiner(sv); } };
  }

  /** Choix d'un lit pour un patient délogé : Promise du lit choisi { chambre, lit }, 'laisser', ou null (abandon). */
  function demanderLit(sv, deloge, litPris, liberes, deplaces) {
    return new Promise(function (resoudre) {
      var fini = false, occ = K.occupation(fiches(), sv);
      var libres = K.libres(cfg(), fiches(), sv, liberes).filter(function (l) { return !deplaces.some(function (m) { return K.cle(m.chambre, m.lit) === l.cle; }); });
      var occupes = K.lits(cfg(), sv).filter(function (l) { return !libres.some(function (x) { return x.cle === l.cle; }) && l.cle !== litPris && !deplaces.some(function (m) { return K.cle(m.chambre, m.lit) === l.cle; }); });
      var sel = h('select', { 'aria-label': 'Nouveau lit' },
        [h('optgroup', { label: 'Lits libres' }, libres.map(function (l) { return h('option', { value: l.cle, text: l.libelle + (l.csi ? ' (CSI, chambre ouverte)' : '') + ((occ[l.cle] || []).length ? ' — libéré par ' + occ[l.cle].map(function (y) { return nom(y.patient); }).join(', ') : '') }); }))]
          .concat(occupes.length ? [h('optgroup', { label: 'Lits occupés (déplacement en cascade)' }, occupes.map(function (l) { return h('option', { value: l.cle, text: l.libelle + ' — ' + (occ[l.cle] || []).map(function (y) { return nom(y.patient); }).join(', ') }); }))] : [])
          .concat([h('option', { value: '__laisser', text: 'Le laisser sur ce lit (deux patients : à régler)' })]));
      U.modale('Lit occupé', h('div', { class: 'pile' }, h('p', { text: 'Le lit ' + litPris.replace('|', ' ').trim() + ' est occupé par ' + nom(deloge) + '. Où le placer ?' }), h('label', {}, 'Nouveau lit de ' + nom(deloge), sel)),
        [{ texte: 'Annuler tout' }, { texte: 'Continuer', classe: 'primaire', action: function () { fini = true; if (sel.value === '__laisser') resoudre('laisser'); else { var v = sel.value.split('|'); resoudre({ chambre: v[0], lit: v[1] || '' }); } } }])
        .then(function () { if (!fini) resoudre(null); });
    });
  }
  /**
   * Déplacements nécessaires pour mettre `patient` sur le lit (chambre, lit) du service : [{ patient, sejour, chambre, lit }],
   * en demandant où placer chaque patient délogé (en cascade), ou null si l'agent abandonne.
   */
  async function cascade(sv, patient, chambre, lit) {
    var moves = [{ patient: patient, chambre: chambre, lit: lit }], liberes = [patient], cible = { chambre: chambre, lit: lit };
    for (var n = 0; n < 20 && cible.chambre; n++) {
      var occ = (K.occupation(fiches(), sv)[K.cle(cible.chambre, cible.lit)] || []).filter(function (y) { return !moves.some(function (m) { return m.patient === y.patient; }); })[0];
      if (!occ) break;
      var choix = await demanderLit(sv, occ.patient, K.cle(cible.chambre, cible.lit), liberes, moves);
      if (choix === null) return null;
      if (choix === 'laisser') break;
      moves.push({ patient: occ.patient, sejour: occ.sejour, chambre: choix.chambre, lit: choix.lit });
      liberes.push(occ.patient); cible = choix;
    }
    return moves;
  }
  /** Enregistre un séjour et les déplacements qu'il entraîne (du dernier au premier). */
  async function enregistrerSejour(d, sv) {
    var moves = d.chambre !== undefined || d.lit !== undefined ? await cascade(sv, d.patientId, d.chambre !== undefined ? d.chambre : '', d.lit !== undefined ? d.lit : '') : [{ patient: d.patientId }];
    if (!moves) return false;
    var autres = moves.slice(1);
    if (autres.length && !await SIC.ui.confirmer('Déplacements à enregistrer :\n' + moves.map(function (m) { return '• ' + nom(m.patient) + ' → ' + (K.libelle(m.chambre, m.lit) || 'aucun lit'); }).join('\n') + '\n\nConfirmer ?')) return false;
    var ordre = K.ordreEcriture(autres);
    for (var i = 0; i < ordre.length; i++) await s().enregistrer('SEJOUR', { patientId: ordre[i].patient, sejourId: ordre[i].sejour, chambre: ordre[i].chambre, lit: ordre[i].lit });
    await s().enregistrer('SEJOUR', d);
    return moves.length;
  }

  // ------------------------------------------------------------ Chambres : plan du service (0.29.1), déplacements (0.137.0)
  var LIB_COULEURS = { '': 'Sans couleur', bleu: 'Bleu', vert: 'Vert', jaune: 'Jaune', orange: 'Orange', rouge: 'Rouge', violet: 'Violet', gris: 'Gris' };
  var vuePlanEtat = { service: null, edition: null, choisi: null, date: '' };
  function peutRegler(sv) { var r = s().roles(); return !s().apercu && (r.indexOf('ADMIN') >= 0 || (r.indexOf('CADRE') >= 0 && U.services().some(function (x) { return x.code === sv; }))); }
  /** Mesures en cours du service (ou à l'instant `au`), lues dans Isocont si l'agent en détient la clé (sinon la vue s'en passe). */
  function mesures(sv, au) {
    try { var e = s().ouvert('isocont') ? s().etatModule('isocont') : null; return e ? SIC.modules.lire('isocont.enCours', e, au ? { services: [sv], au: au } : { services: [sv] }) || [] : []; } catch (err) { return []; }
  }
  function ouvrirFiche(id) {
    var full = ((U.st() && U.st().patients) || {})[id] || fiches()[id];
    if (full && U.fichePatient) U.fichePatient.modale(full);
  }
  function choisir(id) { vuePlanEtat.choisi = id; U.rendreContenu(); }
  /** Retour en chambre, tout de suite : la chambre avait été gardée. */
  function revenir(sv, id) {
    var sj = K.sejourEnCours(fiches()[id], sv);
    if (!sj) return U.toast('Aucun séjour en cours pour ce patient dans ce service.');
    return s().enregistrer('SEJOUR', { patientId: id, sejourId: sj.id, placement: null }).then(function () { vuePlanEtat.choisi = null; U.toast(nom(id) + ' : retour en chambre.'); U.rendreContenu(); }, function (e) { U.toast(e.message); });
  }
  var LIB_ETAT = { present: '', ailleurs: 'chambre gardée', mesure: '', chambreOuverte: 'chambre ouverte', usage: '' };
  /** Patient sur le plan : le choisir pour le déplacer (qui saisit les séjours), sinon ouvrir sa fiche. `c` : contexte de la vue. */
  function bPatient(c, y) {
    var garde = y.etat === 'ailleurs' && c.enMesure[y.patient], sj = K.sejourEnCours(c.fiches[y.patient], c.sv) || {}, perm = sj.permission && y.etat !== 'mesure';
    var suffixe = y.etat === 'ailleurs' ? ' → ' + y.ou : (y.etat === 'mesure' ? ' — ' + (y.type || 'mesure') : (y.etat === 'chambreOuverte' ? ' — chambre ouverte' : '')) + (perm ? ' — en permission' : '') + (sj.suppose ? ' (chambre supposée)' : '');
    var choisi = c.agir && c.choisi === y.patient;
    var b = h('button', { class: 'btn lien ch-patient etat-' + y.etat + (garde ? ' garde-mesure' : '') + (perm ? ' en-permission' : '') + (choisi ? ' choisi' : ''), type: 'button', draggable: c.agir ? 'true' : null, 'aria-pressed': c.agir ? String(choisi) : null, 'data-patient': y.patient,
      title: (c.agir ? 'Choisir ce patient pour le déplacer' : 'Ouvrir la fiche du patient') + (LIB_ETAT[y.etat] ? ' (' + LIB_ETAT[y.etat] + ')' : ''), text: nom(y.patient) + suffixe, onclick: function () { if (c.agir) choisir(choisi ? null : y.patient); else ouvrirFiche(y.patient); } });
    if (c.agir) b.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', y.patient); ev.dataTransfer.effectAllowed = 'move'; });
    var retour = c.agir && (y.etat === 'usage' || (y.etat === 'chambreOuverte' && y.du)) ? h('button', { class: 'btn petit', type: 'button', title: 'Retour en chambre', 'aria-label': 'Retour en chambre : ' + nom(y.patient), onclick: function () { revenir(c.sv, y.patient); } }, '↩') : null;
    return h('div', { class: 'ch-occupant' }, b, retour);
  }
  /** Zone où déposer un patient (souris), et bouton « Placer ici » quand un patient est choisi (doigt, clavier). */
  function cibleDepot(c, el, libelle, fn, sauf) {
    if (!c.agir) return null;
    el.addEventListener('dragover', function (ev) { ev.preventDefault(); ev.stopPropagation(); el.classList.add('survol'); });
    el.addEventListener('dragleave', function () { el.classList.remove('survol'); });
    el.addEventListener('drop', function (ev) { ev.preventDefault(); ev.stopPropagation(); el.classList.remove('survol'); var id = ev.dataTransfer.getData('text/plain'); if (id && K.sejourEnCours(c.fiches[id], c.sv) && !(sauf && sauf(id))) fn(id); });
    return c.choisi && !(sauf && sauf(c.choisi)) ? h('button', { class: 'btn petit primaire ch-ici', type: 'button', 'aria-label': 'Placer ici : ' + libelle, onclick: function () { fn(c.choisi); } }, 'Placer ici') : null;
  }
  function poser(el, enfant) { if (enfant) el.appendChild(enfant); }
  function caseGrille(el, x, y, w, hh) { el.style.gridColumn = (x + 1) + ' / span ' + w; el.style.gridRow = (y + 1) + ' / span ' + hh; return el; }
  /** Chambres d'un service (fenêtres Patients, Vue d'ensemble, Isolement et contention). */
  function vuePlan() { return h('div', { class: 'pile ch-vue' + (vuePlanEtat.date && !vuePlanEtat.edition ? ' ch-passe' : '') }, contenuPlan()); }
  function contenuPlan() {
    var svs = U.services(), MO = U.mouvements;
    if (!svs.length) return [h('section', { class: 'panneau' }, h('p', { class: 'muted', text: 'Aucun service.' }))];
    var sv = U.App.service && U.App.service !== '*' && svs.some(function (x) { return x.code === U.App.service; }) ? U.App.service : (vuePlanEtat.service && svs.some(function (x) { return x.code === vuePlanEtat.service; }) ? vuePlanEtat.service : svs[0].code);
    var selSv = svs.length > 1 && (!U.App.service || U.App.service === '*') ? h('select', { 'aria-label': 'Service du plan', class: 'champ-moyen', onchange: function () { vuePlanEtat.service = selSv.value; vuePlanEtat.edition = null; vuePlanEtat.choisi = null; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === sv }); })) : null;
    var l = K.liste(cfg(), sv), regle = peutRegler(sv), edition = vuePlanEtat.edition && vuePlanEtat.edition.service === sv, au = edition ? '' : vuePlanEtat.date;
    var quand = h('input', { type: 'datetime-local', value: au, max: U.versSaisie(Date.now()), 'aria-label': 'Occupation à une date passée', onchange: function () { var t = new Date(quand.value).getTime(); vuePlanEtat.date = isFinite(t) && t < Date.now() - 60000 ? quand.value : ''; vuePlanEtat.choisi = null; U.rendreContenu(); } });
    var peut = !s().apercu && s().peut('SEJOUR');
    var barre = h('div', { class: 'barre' }, h('h1', { text: 'Chambres' + (selSv ? '' : ' — ' + U.libService(sv)) }), selSv, h('div', { class: 'espace' }),
      l && !edition ? h('label', { class: 'en-ligne ch-date' }, 'À la date du', quand) : null,
      peut && !edition && !au ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { MO.modaleAdmission(sv); } }, '+ Admission') : null,
      !edition && U.listePatients ? h('button', { class: 'btn', type: 'button', onclick: function () { U.listePatients.sortis([sv]); } }, 'Patients sortis…') : null,
      l && regle && !edition ? h('button', { class: 'btn', type: 'button', onclick: function () { vuePlanEtat.edition = { service: sv, pieces: K.disposer(l).map(function (p) { return Object.assign({}, p); }), colonnes: l.colonnes }; U.rendreContenu(); } }, 'Modifier le plan') : null);
    if (!l) return [barre, h('section', { class: 'panneau' }, h('p', { class: 'muted', text: 'La liste des chambres de ce service n’est pas encore réglée' + (regle ? ' : Administration → Patients → Chambres et lits.' : ' (réglage du cadre).') }))].concat(MO.listesSousPlan({ sv: sv, fiches: fiches(), agir: peut, choisi: null, enMesure: {} }));
    if (edition) return [barre, editeurPlan(sv)];
    var t = au ? new Date(au).getTime() : Date.now(), fs = au ? SIC.mouvements.fichesAu(fiches(), t) : fiches(), ms = mesures(sv, au ? t : 0);
    var c = { sv: sv, fiches: fs, agir: peut && !au, choisi: vuePlanEtat.choisi, enMesure: {}, au: au };
    ms.forEach(function (m) { c.enMesure[m.patientId] = m.lieu || true; });
    if (c.choisi && !K.sejourEnCours(fs[c.choisi], sv)) c.choisi = vuePlanEtat.choisi = null;
    var pl = K.plan(cfg(), fs, sv, { mesures: ms });
    var grille = h('div', { class: 'ch-plan', role: 'list', 'aria-label': 'Chambres du service' });
    grille.style.gridTemplateColumns = 'repeat(' + pl.colonnes + ', minmax(8.5rem, 1fr))';
    pl.pieces.forEach(function (p) {
      var corps = [], boite;
      p.lits.forEach(function (x) {
        var el = h('div', { class: 'ch-lit' + (x.occupants.length > 1 ? ' conflit' : '') }, x.nom ? h('span', { class: 'ch-nom-lit', text: x.nom }) : null,
          x.occupants.length ? x.occupants.map(function (y) { return bPatient(c, y); }) : (p.presents.length && !x.nom ? null : h('span', { class: 'muted', text: 'libre' })));
        if (p.type !== 'csi') poser(el, cibleDepot(c, el, K.libelle(p.nom, x.nom), function (id) { MO.deplacer(sv, id, { piece: p, lit: x }); }, function (id) { return x.occupants.some(function (y) { return y.patient === id && (y.etat === 'present' || !!c.enMesure[id]); }); }));
        corps.push(el);
      });
      p.presents.forEach(function (y) { corps.push(bPatient(c, y)); });
      var simple = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9à-ÿ]/g, ''); };
      var titre = p.type === 'csi' ? U.lieu('CSI') : (p.type === 'piece' ? K.NATURES[p.nature] || '' : (p.lits.length > 1 ? p.lits.length + ' lits' : ''));
      boite = h('div', { class: 'ch-piece type-' + p.type + (p.couleur ? ' couleur-' + p.couleur : '') + (p.presents.some(function (y) { return y.etat === 'mesure'; }) ? ' en-mesure' : ''), role: 'listitem' },
        h('div', { class: 'ch-tete' }, h('b', { text: p.nom }), titre && simple(p.nom).indexOf(simple(titre)) < 0 ? h('small', { class: 'muted', text: titre }) : null), corps);
      if (p.type === 'csi' || (p.type === 'piece' && p.usage)) poser(boite, cibleDepot(c, boite, p.nom, function (id) { MO.deplacer(sv, id, { piece: p }); }, function (id) { return p.presents.some(function (y) { return y.patient === id; }); }));
      grille.appendChild(caseGrille(boite, p.x, p.y, p.w, p.h));
    });
    var alertes = pl.alertes.map(function (a) { return h('p', { class: 'alerte', text: a.texte + (a.patients ? ' (' + a.patients.map(nom).join(', ') + ')' : '') }); });
    var hors = pl.horsPlan.length ? h('p', { class: 'muted' }, 'Hors du plan : ', pl.horsPlan.map(function (y) { return h('span', { class: 'ch-hors' }, bPatient(c, { patient: y.patient, etat: y.etat === 'mesure' ? 'mesure' : 'present', type: y.type }), h('span', { text: ' (' + (y.lieu || 'lieu non précisé') + ') ' })); })) : null;
    var legende = h('p', { class: 'ch-legende muted' }, [['etat-present', 'Dans sa chambre'], ['etat-ailleurs', 'Chambre gardée, patient ailleurs dans le service'], ['etat-ailleurs garde-mesure', 'Chambre gardée pendant une mesure'], ['etat-mesure', 'Mesure en cours'], ['etat-chambreOuverte', 'CSI en chambre ouverte'], ['en-permission', 'En permission']].map(function (x) { return [h('span', { class: 'ch-patient ' + x[0], text: x[1] }), ' ']; }));
    var aide = c.agir && !c.choisi ? h('p', { class: 'muted', text: 'Cliquez un patient puis « Placer ici », ou faites-le glisser vers un lit ou une pièce.' }) : null;
    var passe = au ? h('div', { class: 'info ch-avis-passe' }, h('b', { text: 'Occupation du ' + au.slice(8, 10) + '/' + au.slice(5, 7) + '/' + au.slice(0, 4) + ' à ' + au.slice(11) }), h('span', { text: ' Consultation seule, d’après les mouvements enregistrés et le plan actuel. « Chambre supposée » : la chambre a été saisie après cette date. ' }), h('button', { class: 'btn petit', type: 'button', onclick: function () { vuePlanEtat.date = ''; U.rendreContenu(); } }, 'Revenir à maintenant')) : null;
    return [barre, passe, c.choisi ? MO.barreChoisi(c, ms.filter(function (m) { return m.patientId === c.choisi; })) : aide, alertes.length ? h('div', { class: 'pile' }, alertes) : null, h('section', { class: 'panneau ch-plan-cadre' }, grille), hors, legende]
      .concat(MO.listesSousPlan(c), [s().ouvert('isocont') ? null : h('p', { class: 'muted', text: 'Mesures d’isolement et de contention non affichées : réservées aux agents qui ont accès au module.' })]).filter(Boolean);
  }
  /** Éditeur du plan (cadre et administrateur) : glisser-déposer ou boutons, taille, couleur. */
  function editeurPlan(sv) {
    var ed = vuePlanEtat.edition;
    var grille = h('div', { class: 'ch-plan edition' });
    function bas() { return ed.pieces.reduce(function (m, p) { return Math.max(m, p.y + p.h); }, 0) + 2; }
    function chevauche(p, x, y, w, hh) { return x < 0 || y < 0 || x + w > ed.colonnes || ed.pieces.some(function (q) { return q !== p && x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + hh; }); }
    function bouger(p, x, y, w, hh) { if (chevauche(p, x, y, w, hh)) return U.toast('Place déjà prise ou hors du plan.'); p.x = x; p.y = y; p.w = w; p.h = hh; ed.choisie = p.id; dessiner(); }
    var outils = h('div', { class: 'ch-barre-outils' });
    function dessinerOutils() {
      U.vider(outils);
      var p = ed.pieces.filter(function (q) { return q.id === ed.choisie; })[0];
      if (!p) { outils.appendChild(h('span', { class: 'muted', text: 'Cliquez une pièce pour la déplacer pas à pas, changer sa taille ou sa couleur.' })); return; }
          var mini = function (lib, aria, f) { return h('button', { class: 'btn petit', type: 'button', 'aria-label': aria + ' : ' + p.nom, onclick: function (ev) { ev.stopPropagation(); f(); } }, lib); };
          var coul = h('select', { 'aria-label': 'Couleur : ' + p.nom, onclick: function (ev) { ev.stopPropagation(); }, onchange: function () { p.couleur = coul.value; dessiner(); } }, Object.keys(LIB_COULEURS).map(function (k) { return h('option', { value: k, text: LIB_COULEURS[k], selected: (p.couleur || '') === k }); }));
          outils.appendChild(h('div', { class: 'ch-outils' }, h('b', { text: p.nom }),
            mini('←', 'Vers la gauche', function () { bouger(p, p.x - 1, p.y, p.w, p.h); }), mini('→', 'Vers la droite', function () { bouger(p, p.x + 1, p.y, p.w, p.h); }),
            mini('↑', 'Vers le haut', function () { bouger(p, p.x, p.y - 1, p.w, p.h); }), mini('↓', 'Vers le bas', function () { bouger(p, p.x, p.y + 1, p.w, p.h); }),
            mini('Largeur +', 'Plus large', function () { if (p.w < 4) bouger(p, p.x, p.y, p.w + 1, p.h); }), mini('Largeur −', 'Moins large', function () { if (p.w > 1) bouger(p, p.x, p.y, p.w - 1, p.h); }),
            mini('Hauteur +', 'Plus haute', function () { if (p.h < 4) bouger(p, p.x, p.y, p.w, p.h + 1); }), mini('Hauteur −', 'Moins haute', function () { if (p.h > 1) bouger(p, p.x, p.y, p.w, p.h - 1); }), coul));
    }
    function dessiner() {
      U.vider(grille); dessinerOutils();
      grille.style.gridTemplateColumns = 'repeat(' + ed.colonnes + ', minmax(7rem, 1fr))';
      var n = bas();
      for (var y = 0; y < n; y++) for (var x = 0; x < ed.colonnes; x++) (function (x, y) {
        var c = caseGrille(h('div', { class: 'ch-case' }), x, y, 1, 1);
        c.addEventListener('dragover', function (ev) { ev.preventDefault(); });
        c.addEventListener('drop', function (ev) { ev.preventDefault(); var p = ed.pieces.filter(function (q) { return q.id === ev.dataTransfer.getData('text/plain'); })[0]; if (p) bouger(p, x, y, p.w, p.h); });
        grille.appendChild(c);
      })(x, y);
      ed.pieces.forEach(function (p) {
        var el = caseGrille(h('div', { class: 'ch-piece type-' + p.type + (p.couleur ? ' couleur-' + p.couleur : '') + (ed.choisie === p.id ? ' choisie' : ''), draggable: 'true', tabindex: '0', 'aria-label': 'Pièce ' + p.nom }), p.x, p.y, p.w, p.h);
        el.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', p.id); });
        el.addEventListener('click', function () { ed.choisie = p.id; dessiner(); });
        el.appendChild(h('div', { class: 'ch-tete' }, h('b', { text: p.nom })));
        grille.appendChild(el);
      });
    }
    dessiner();
    var cols = h('input', { type: 'number', min: 4, max: 24, value: ed.colonnes, class: 'champ-court', 'aria-label': 'Colonnes du plan', onchange: function () { var v = Math.max(4, Math.min(24, Math.round(+cols.value) || 8)); if (ed.pieces.some(function (p) { return p.x + p.w > v; })) { cols.value = ed.colonnes; return U.toast('Des pièces dépassent : déplacez-les d’abord.'); } ed.colonnes = v; dessiner(); } });
    return h('section', { class: 'panneau' },
      h('p', { class: 'muted', text: 'Glissez une pièce sur une case libre, ou cliquez-la pour la déplacer avec les flèches, changer sa taille et sa couleur. Les pièces se règlent dans Administration → Patients → Chambres et lits.' }),
      h('label', { class: 'en-ligne' }, 'Colonnes', cols),
      outils, h('div', { class: 'ch-plan-cadre' }, grille),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function () { vuePlanEtat.edition = null; U.rendreContenu(); } }, 'Annuler'),
        h('button', { class: 'btn primaire', type: 'button', onclick: async function () {
          try {
            var v = JSON.parse(JSON.stringify(cfg().chambres || {})), r = v[sv] || { pieces: [] }, pos = {};
            ed.pieces.forEach(function (p) { pos[p.id] = p; });
            r.colonnes = ed.colonnes;
            r.pieces = (r.pieces || []).map(function (q, i) { var k = K.piece(q, i), p = k && pos[k.id]; if (p) { q.x = p.x; q.y = p.y; q.w = p.w; q.h = p.h; if (p.couleur) q.couleur = p.couleur; else delete q.couleur; } return q; });
            v[sv] = r;
            await U.enregistrerConfig([['chambres', v]]);
            vuePlanEtat.edition = null; U.toast('Plan enregistré.'); U.rendreContenu();
          } catch (e) { U.toast(e.message); }
        } }, 'Enregistrer le plan')));
  }

  U.chambres = { vuePlan: vuePlan, mesures: mesures, panneau: panneau, selecteurLit: selecteurLit, cascade: cascade, enregistrerSejour: enregistrerSejour, fiches: fiches, nom: nom, bPatient: bPatient, choisir: choisir, revenir: revenir, ouvrirFiche: ouvrirFiche };
  // Onglet « Chambres » des fenêtres Patients et Isolement et contention (la Vue d'ensemble l'ajoute dans ui-vue.js)
  ['patients', 'isocont'].forEach(function (id) {
    var m = SIC.modules.obtenir(id);
    // Ajout à l'objet des vues existant (d'autres fichiers y ajoutent les leurs après celui-ci)
    if (m && m.interface && m.interface.vues) m.interface.vues.plan = vuePlan;
    else if (m) SIC.modules.completerInterface(id, { vues: { plan: vuePlan } });
  });
})();
