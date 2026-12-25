// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Information médicale — interface (0.160.0). Logique : module-recueil.js.
 * Séquences du service pour un mois, dépendance des patients présents, séquences d'un patient, codage, fichier pour le
 * département d'information médicale, « Aujourd'hui », réglages, droit d'accès et journal.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, R = SIC.recueil, K = SIC.clinique, T = SIC.transmissionsCiblees, RX = U.prescriptions;
  var vue = { mois: '', filtre: 'completer' };
  var BADGES = { cours: '', completer: 'warn', relire: 'iso', modifiee: 'bad', relue: 'ok' };
  // Ce que recouvre chaque activité (grille de dépendance de l'ATIH), en une phrase
  var AIDES = { habillage: 'S’habiller et se déshabiller, haut et bas du corps.', deplacement: 'Se lever, passer du lit au fauteuil, aux toilettes ou à la douche ; marcher, prendre l’escalier.', alimentation: 'Prendre un repas déjà préparé : couverts, mastication, déglutition.',
    continence: 'Contrôle des urines et des selles, matériel compris.', comportement: 'Se conduire avec les autres de façon adaptée.', communication: 'Comprendre et se faire comprendre, par la parole ou autrement.' };
  var COURTS = { 1: 'Seul', 2: 'Stimulé ou surveillé', 3: 'Aidé en partie', 4: 'Aidé pour tout' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { try { return s().detientCle('recueil') && s().etatModule('recueil') || R.reduire([]); } catch (e) { return R.reduire([]); } }
  function fr(j) { return j ? j.split('-').reverse().join('/') : ''; }
  function moisClair(m) { return new Date(m + '-15T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); }
  function moisPlus(m, n) { var d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 15); return T.local(d.getTime()).slice(0, 7); }
  function auj() { return T.local(Date.now()).slice(0, 10); }
  var MOD = { id: 'recueil', libelle: 'Information médicale', ouverture: function () { return 'ouvert'; }, active: function () { return R.fonctionActive(cfg()); }, lecteur: function (roles) { return R.droits.peut(roles, R.LECTURE, cfg()); } };
  /** `sv` : service de la séquence. Un service garde la lecture de ses propres séquences après la mutation du patient. */
  function lit(f, sv) {
    if (!MOD.active()) return false;
    var a = sv && sv !== f.service ? SIC.accesClinique.acces({ config: cfg(), roles: RX.rolesDans(sv), lecteur: MOD.lecteur(RX.rolesDans(sv)), present: false, service: sv, bris: {}, agent: s().utilisateur.id, patientId: f.id }) : RX.acces(f, MOD);
    return a.ok && a.raison !== 'bris';
  }
  function peut(f, sv, type) { try { return lit(f, sv) && !s().apercu && s().detientCle('recueil') && R.peut(type, RX.rolesDans(sv), cfg()); } catch (e) { return false; } }
  function nom(l, code) { var x = R.trouver(l, code); return x ? x.libelle : ''; }

  // ------------------------------------------------------------ Lecture des séquences
  /** Périodes d'isolement et de contention, par patient ; null si l'agent ne lit pas Isocont. */
  var memoIso = { e: null, l: null };
  function periodes(ids) {
    var e = null;
    try { e = SIC.modules.enService('isocont', cfg()) ? (s().ouvert('isocont') ? s().etatModule('isocont') : null) : { mesures: {} }; } catch (x) { e = null; }
    if (!e) return null;
    if (memoIso.e !== e) { memoIso = { e: e, l: {} }; (SIC.modules.lire('isocont.periodes', e, {}) || []).forEach(function (p) { (memoIso.l[p.patientId] = memoIso.l[p.patientId] || []).push(p); }); }
    return ids.reduce(function (r, i) { return r.concat(memoIso.l[i] || []); }, []);
  }
  function lire(f, sj) {
    var ids = RX.idsDe(f), o = { config: cfg(), maintenant: Date.now(), ids: ids, periodes: periodes(ids) }, e = st();
    return R.sequences(f, sj, o).map(function (q) { return R.completer(e, f, sj, q, o); });
  }
  function relire(f, sj, du) { return lire(f, sj).filter(function (r) { return r.du === du; })[0] || null; }
  function mesServices() { return s().mesServices().filter(function (x) { return U.App.service === '*' || !U.App.service || x === U.App.service; }); }
  function fiches() { var o = RX.fiches(); return Object.keys(o).map(function (k) { return o[k]; }).filter(function (f) { return f && !f.fusionneDans && !f.supprime; }); }
  /** « Isolement et contention seulement » : une séquence sans mesure n'est pas montrée. */
  function utile(r) { return !r.mesuresSeules || r.mesures.length > 0 || r.points.length > 0; }
  /** Séquences qui se terminent (ou en cours) entre deux mois, dans les services affichés : [{ f, sj, r }]. */
  function duService(de, a) {
    if (!MOD.active() || !s().detientCle('recueil')) return [];
    var svs = mesServices(), l = [];
    fiches().forEach(function (f) {
      (f.sejours || []).forEach(function (sj) {
        if (!sj.entree || sj.entree.slice(0, 7) > a || (sj.sortie && sj.sortie.slice(0, 7) < de)) return;
        lire(f, sj).forEach(function (r) { if (r.mois >= de && r.mois <= a && svs.indexOf(r.service) >= 0 && utile(r) && lit(f, r.service)) l.push({ f: f, sj: sj, r: r }); });
      });
    });
    return l.sort(function (x, y) { return RX.nomP(x.f).localeCompare(RX.nomP(y.f), 'fr') || (x.r.du < y.r.du ? -1 : 1); });
  }

  // ------------------------------------------------------------ Dépendance
  function modaleDependance(f, sj, r, apres) {
    var prec = r.dependance.evaluation, choix = Object.assign({}, prec ? prec.avq : {}), avant = prec ? prec.avq : {}, source = '';
    if (!prec && U.clinique && U.clinique.staff) { var sf = U.clinique.staff(f, sj.id); if (sf && K.score(sf.avq) !== null) { choix = Object.assign({}, sf.avq); avant = sf.avq; source = 'Cotation proposée d’après la feuille de staff du ' + fr(T.local(new Date(sf.le).getTime()).slice(0, 10)) + '.'; } }
    var max = r.au && r.au < auj() ? r.au : auj(), quand = h('input', { type: 'date', value: max, min: r.debutPassage, max: max }), total = h('b', { 'aria-live': 'polite' });
    function maj() { var n = K.score(choix); total.textContent = n === null ? 'Il reste des activités à coter.' : 'Score : ' + n + ' sur 24'; }
    var lignes = R.AVQ.map(function (v) {
      var boutons = [1, 2, 3, 4].map(function (n) {
        return h('button', { type: 'button', class: 'im-tuile im-t' + n, 'aria-pressed': 'false', 'data-avq': v.code + n, title: K.COTES[n], onclick: function () { choix[v.code] = n; dessiner(); } }, h('b', { text: String(n) }), h('span', { text: COURTS[n] }));
      }), modifie = h('span', { class: 'badge warn', text: 'Modifié' });
      function dessiner() { boutons.forEach(function (b, i) { var actif = choix[v.code] === i + 1; b.classList.toggle('actif', actif); b.classList.toggle('avant', avant[v.code] === i + 1 && !actif); b.setAttribute('aria-pressed', actif ? 'true' : 'false'); }); modifie.hidden = !avant[v.code] || avant[v.code] === choix[v.code]; maj(); }
      dessiner();
      return h('div', { class: 'im-activite', role: 'group', 'aria-label': v.libelle }, h('div', { class: 'rx-tete' }, h('b', { text: v.libelle }), modifie), h('small', { class: 'muted', text: AIDES[v.code] || '' }), h('div', { class: 'im-tuiles' }, boutons));
    });
    return U.modale('Dépendance — ' + RX.nomP(f), h('div', { class: 'pile' },
      h('p', { class: 'info', text: 'Cotez ce que le patient fait réellement et habituellement. Dans une même activité, retenez le geste où il est le plus dépendant. En cas de doute entre deux niveaux, prenez le plus élevé.' }),
      prec ? h('p', { class: 'muted', text: 'Dernière évaluation le ' + fr(prec.date) + ', par ' + RX.auteur(prec.par, prec.nom) + '. Elle est reprise ci-dessous : enregistrez si rien n’a changé.' }) : source ? h('p', { class: 'muted', text: source }) : null,
      lignes, total, h('label', {}, 'Date de l’évaluation', quand)),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var identique = !!prec && R.AVQ.every(function (v) { return prec.avq[v.code] === choix[v.code]; });
        await s().enregistrer('RECUEIL_AVQ', { patientId: f.id, sejour: sj.id, service: r.service, date: quand.value, avq: Object.assign({}, choix), reprise: identique, nom: RX.moi() });
        U.toast('Dépendance enregistrée.'); if (apres) apres();
      } }], { large: true });
  }

  // ------------------------------------------------------------ Diagnostics et mode légal
  var numero = 0;
  function champCode(v, titre, idx) {
    var id = 'im-cim-' + (++numero), code = h('input', { type: 'text', maxlength: 12, class: 'champ-court', list: id, autocomplete: 'off', 'aria-label': titre + ' : code CIM-10', placeholder: 'F20.0', value: v ? v.code : '' });
    var lib = h('input', { type: 'text', maxlength: 300, 'aria-label': titre + ' : libellé', placeholder: 'Libellé', value: v ? v.libelle : '' }), l = h('datalist', { id: id }), note = h('small', { class: 'muted', 'aria-live': 'polite' });
    code.addEventListener('input', function () { l.replaceChildren(); if (idx()) SIC.cim.chercher(idx(), code.value, 12).forEach(function (x) { l.appendChild(h('option', { value: x.code, text: x.libelle })); }); });
    code.addEventListener('change', function () { var t = idx() && code.value.trim() ? SIC.cim.trouver(idx(), code.value.trim()) : null; note.textContent = idx() && code.value.trim() && !t ? 'Code absent de la liste de l’établissement : vérifiez-le.' : ''; if (t) { code.value = t.code; lib.value = t.libelle; } });
    return { el: h('div', { class: 'im-code' }, code, lib, l, note), code: code, poser: function (x) { code.value = x ? x.code : ''; lib.value = x ? x.libelle : ''; }, lire: function () { return code.value.trim() ? { code: code.value.trim(), libelle: lib.value.trim() } : null; } };
  }
  /** Diagnostic principal et associés, avec la liste CIM de l'établissement : { el, remplir(dp, da), lire() → { dp, da }, focus }. */
  function champsDiagnostics(vdp, vda) {
    var index = null, idx = function () { return index; }, dp = champCode(vdp, 'Diagnostic principal', idx), das = [], zone = h('div', { class: 'pile serre' });
    if (U.clinique && U.clinique.disponible()) U.clinique.listeCim().then(function (i) { index = i; });
    function ajouter(v) { var c = champCode(v, 'Diagnostic associé', idx); das.push(c); zone.appendChild(c.el); c.el.insertBefore(h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Retirer ce diagnostic associé', onclick: function () { das.splice(das.indexOf(c), 1); c.el.remove(); } }, '×'), c.el.lastChild); return c; }
    function remplir(p, l) { dp.poser(p); das = []; zone.replaceChildren(); l.forEach(ajouter); }
    remplir(vdp, vda);
    return { el: h('div', { class: 'pile' }, h('div', {}, h('b', { text: 'Diagnostic ou motif principal' }), h('small', { class: 'muted', text: 'Celui qui a mobilisé l’essentiel des soins.' }), dp.el),
      h('div', {}, h('b', { text: 'Diagnostics et facteurs associés' }), zone, h('button', { type: 'button', class: 'btn petit', onclick: function () { ajouter(null).code.focus(); } }, '+ Diagnostic associé'))),
      remplir: remplir, focus: dp.code, lire: function () { return { dp: dp.lire(), da: das.map(function (x) { return x.lire(); }).filter(Boolean) }; } };
  }
  function modaleDiagnostics(f, sj, r, apres) {
    var diag = champsDiagnostics(r.dp, r.da);
    var avant = lire(f, sj).filter(function (x) { return x.du < r.du && x.dp; }).pop(), sf = U.clinique && U.clinique.staff ? U.clinique.staff(f, sj.id) : null, cim = sf ? sf.cim : [];
    var legal = h('select', {}, [h('option', { value: '', text: 'D’après la fiche du patient' + (!r.legalCorrige && r.legal ? ' : ' + nom(R.LEGAUX, r.legal) : '') })].concat(R.LEGAUX.map(function (x) { return h('option', { value: x.code, text: x.code + ' — ' + x.libelle, selected: !!r.legalCorrige && r.legal === x.code }); })));
    return U.modale((r.mesuresSeules ? 'Mode légal de soins — ' : 'Diagnostics — ') + RX.nomP(f), h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Séquence du ' + fr(r.du) + (r.au ? ' au ' + fr(r.au) : ', en cours') + (r.mesuresSeules ? '.' : '. Ils se codent à la fin de chaque séquence.') }),
      !r.mesuresSeules && (avant || cim.length) ? h('div', { class: 'en-ligne' }, avant ? h('button', { type: 'button', class: 'btn petit', onclick: function () { diag.remplir(avant.dp, avant.da); } }, 'Reprendre la séquence précédente') : null,
        cim.length ? h('button', { type: 'button', class: 'btn petit', title: 'Le premier code de la feuille de staff devient le diagnostic principal : à vérifier', onclick: function () { diag.remplir(cim[0], cim.slice(1)); } }, 'Reprendre la feuille de staff') : null) : null,
      r.mesuresSeules ? null : diag.el,
      h('label', {}, 'Mode légal de soins', legal)),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        await s().enregistrer('RECUEIL_SEQUENCE', Object.assign({ patientId: f.id, sejour: sj.id, service: r.service, du: r.du, legal: legal.value, nom: RX.moi() }, r.mesuresSeules ? { dp: r.dp, da: r.da } : diag.lire()));
        U.toast(r.mesuresSeules ? 'Mode légal enregistré.' : 'Diagnostics enregistrés.'); if (apres) apres();
      } }], { large: true, focus: r.mesuresSeules ? legal : diag.focus });
  }

  // ------------------------------------------------------------ Entrée et sortie
  function champBord(titre, titreSuite, liste, v) {
    var m = h('select', {}, [h('option', { value: '', text: 'À choisir' })].concat(liste.map(function (x) { return h('option', { value: x.code, text: x.code + ' — ' + x.libelle, selected: !!v && v.mode === x.code }); }))), p = h('select'), lp = h('label', {}, titreSuite, p);
    function maj(val) { var x = R.trouver(liste, m.value); p.replaceChildren(); lp.hidden = !x || !x.suites.length; if (!x) return; (x.facultatif ? [] : [['', 'À choisir']]).concat(x.suites).forEach(function (y) { p.appendChild(h('option', { value: y[0], text: (y[0] ? y[0] + ' — ' : '') + y[1], selected: y[0] === val })); }); }
    m.addEventListener('change', function () { maj(''); }); maj(v ? v.precision : '');
    return { el: h('div', { class: 'grille-2' }, h('label', {}, titre, m), lp), sel: m, lire: function () { return m.value ? m.value + (p.value && !lp.hidden ? '/' + p.value : '') : ''; } };
  }
  function modaleSejour(f, sj, r, apres) {
    var e = champBord('Mode d’entrée', 'Provenance', R.ENTREES, r.entree), so = r.derniere ? champBord('Mode de sortie', 'Destination', R.SORTIES, r.sortie) : null, cp = h('input', { type: 'text', maxlength: 5, class: 'champ-court', autocomplete: 'off', value: r.codePostal || '' });
    return U.modale('Entrée et sortie — ' + RX.nomP(f), h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Entrée le ' + fr(r.debutPassage) + (r.derniere ? ', sortie le ' + fr(r.au) + (sj.modeSortie ? ' (' + sj.modeSortie + ')' : '') : '') + '.' }), e.el, so ? so.el : h('small', { class: 'muted', text: 'La sortie se code sur la dernière séquence du séjour.' }),
      h('label', {}, 'Code postal de résidence', cp), h('small', { class: 'muted', text: R.AIDE_POSTAL + (r.officiel.finess ? '' : ' Facultatif : demandé seulement par le format officiel.') })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var b = R.saisies(st(), RX.idsDe(f), sj.id).bords.filter(function (y) { return y.du === r.debutPassage; }).pop();
        await s().enregistrer('RECUEIL_SEJOUR', { patientId: f.id, sejour: sj.id, service: r.service, du: r.debutPassage, entree: e.lire(), sortie: so ? so.lire() : b ? b.sortie : '', codePostal: cp.value.trim().toUpperCase(), nom: RX.moi() });
        U.toast('Entrée et sortie enregistrées.'); if (apres) apres();
      } }], { focus: e.sel });
  }

  // ------------------------------------------------------------ Isolement et contention
  function heures(m) { return RX.quand(new Date(m.debut).toISOString()) + ' → ' + (m.fin === null ? 'en cours' : RX.quand(new Date(m.fin).toISOString())); }
  function modaleMesure(f, sj, r, m, apres) {
    var champs = {}, contention = m.nature === 'Contention', type = h('select', {}, [h('option', { value: '', text: 'À choisir' })].concat(R.TYPES_MESURE.filter(function (x) { return x.nature === 'Contention'; }).map(function (x) { return h('option', { value: x.code, text: x.code + ' — ' + x.libelle, selected: x.code === m.type }); })));
    // Motifs déjà renseignés pour une autre mesure du séjour : repris, à vérifier
    var autres = R.saisies(st(), RX.idsDe(f), sj.id).mesures, der = Object.keys(autres).filter(function (k) { return k !== m.mesure; }).map(function (k) { return autres[k]; }).sort(function (a, b) { return a.le < b.le ? 1 : -1; })[0];
    function select(c) { var x = champs[c.code] = h('select', {}, [h('option', { value: '', text: 'À choisir' })].concat(c.valeurs.map(function (v) { return h('option', { value: v[0], text: v[1], selected: m.detail[c.code] === v[0] }); }))); return h('label', {}, c.libelle, x); }
    var motifs = R.MOTIFS_MESURE.map(select), contexte = R.CONTEXTE_MESURE.map(select);
    return U.modale(m.nature + ' — ' + RX.nomP(f), h('div', { class: 'pile' }, h('p', { class: 'muted', text: heures(m) + (m.motif ? '. Motif noté dans Isolement et contention : ' + m.motif : '') + '.' }),
      contention ? h('label', {}, 'Type de contention', type) : h('p', { class: 'info', text: nom(R.TYPES_MESURE, m.type) + ' (type ' + m.type + '), d’après le lieu de la mesure.' }),
      h('div', { class: 'en-ligne' }, der ? h('button', { type: 'button', class: 'btn petit', onclick: function () { Object.keys(champs).forEach(function (k) { if (der.detail[k] !== undefined) champs[k].value = der.detail[k]; }); } }, 'Reprendre la mesure précédente') : null,
        h('button', { type: 'button', class: 'btn petit', onclick: function () { Object.keys(champs).forEach(function (k) { if (!champs[k].value) champs[k].value = '0'; }); } }, 'Répondre « Non » aux questions restantes')),
      h('fieldset', {}, h('legend', { text: 'Motifs de la mesure' }), h('div', { class: 'grille-2' }, motifs)), h('fieldset', {}, h('legend', { text: 'Contexte clinique' }), h('div', { class: 'grille-2' }, contexte))),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var d = {}; Object.keys(champs).forEach(function (k) { if (champs[k].value) d[k] = champs[k].value; });
        await s().enregistrer('RECUEIL_MESURE', { patientId: f.id, sejour: sj.id, service: r.service, mesure: m.mesure, typeMesure: contention ? type.value : '', detail: d, nom: RX.moi() });
        U.toast('Mesure complétée.'); if (apres) apres();
      } }], { large: true });
  }

  // ------------------------------------------------------------ Une séquence
  function badge(r) { var e = R.etat(r); return h('span', { class: 'badge ' + BADGES[e], text: R.LIB_ETATS[e] }); }
  function titreSequence(r) { return 'Du ' + fr(r.du) + (r.au ? ' au ' + fr(r.au) : ', en cours'); }
  function bord(liste, v) { if (!v) return 'À coder'; var x = R.trouver(liste, v.mode), p = x.suites.filter(function (y) { return y[0] === v.precision; })[0]; return x.libelle + (v.precision && p ? ', ' + p[1].toLowerCase() : ''); }
  function code(x) { return x.code + (x.libelle ? ' ' + x.libelle : ''); }
  function carte(f, sj, r, apres) {
    var coder = peut(f, r.service, 'RECUEIL_SEQUENCE'), coter = peut(f, r.service, 'RECUEIL_AVQ'), e = R.etat(r), dep = r.dependance.evaluation, clos = RX.nomP(f) + ', ' + titreSequence(r).toLowerCase();
    function ligne(t, v, b) { return h('div', { class: 'ob-repere' }, h('dt', { text: t }), h('dd', {}, h('span', { text: v }), b || null)); }
    function bouton(t, fn, quoi) { return h('button', { type: 'button', class: 'btn petit', 'aria-label': t + ' ' + quoi + ' : ' + clos, onclick: function () { fn(f, sj, r, apres); } }, t); }
    return h('li', { class: 'tc-carte im-sequence im-' + e, 'data-sequence': sj.id + '|' + r.du },
      h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: titreSequence(r) }), badge(r), h('span', { class: 'muted', text: U.libService(r.service) + ' · ' + nom(R.FORMES, r.forme) + (r.um ? ' · unité médicale ' + r.um : '') }), r.transmise ? h('span', { class: 'badge ' + (r.transmise.aJour ? 'ok' : 'bad'), text: r.transmise.aJour ? 'Dans le fichier du ' + RX.quand(r.transmise.le) : 'Modifiée depuis le fichier du ' + RX.quand(r.transmise.le) }) : null),
      r.points.length ? h('ul', { class: 'im-points' }, r.points.map(function (p) { return h('li', { text: p.libelle }); })) : null,
      h('dl', { class: 'ob-reperes' },
        ligne('Mode légal de soins', r.legal ? nom(R.LEGAUX, r.legal) + (r.legalCorrige ? ' (corrigé)' : '') : 'À préciser', r.mesuresSeules && coder ? bouton(r.legal ? 'Modifier' : 'Préciser', modaleDiagnostics, 'le mode légal') : null),
        r.mesuresSeules ? [] : [ligne('Jours de présence', String(r.jours)), ligne('Jours d’isolement (2 heures ou plus)', r.isolement === null ? 'Non lisible avec votre rôle' : String(r.isolement)),
        ligne('Dépendance', dep ? K.score(dep.avq) + ' sur 24, le ' + fr(dep.date) : 'À coter', coter ? bouton(dep ? 'Réévaluer' : 'Coter', modaleDependance, 'la dépendance') : null),
        ligne('Diagnostic principal', r.dp ? code(r.dp) : 'À coder', coder ? bouton(r.dp ? 'Modifier' : 'Coder', modaleDiagnostics, 'les diagnostics') : null),
        ligne('Diagnostics associés', r.da.length ? r.da.map(code).join(' ; ') : 'Aucun'),
        ligne('Entrée le ' + fr(r.debutPassage), bord(R.ENTREES, r.entree), coder ? bouton(r.entree ? 'Modifier' : 'Coder', modaleSejour, 'l’entrée et la sortie') : null),
        r.derniere ? ligne('Sortie le ' + fr(r.au), bord(R.SORTIES, r.sortie)) : null]),
      r.mesures.length ? h('details', { open: r.mesuresSeules || r.mesures.some(function (m) { return !m.type; }) }, h('summary', { text: 'Isolement et contention : ' + r.mesures.length + (r.mesures.length > 1 ? ' périodes' : ' période') }),
        h('ul', { class: 'rx-historique' }, r.mesures.map(function (m, i) {
          var premier = r.mesures.findIndex(function (y) { return y.mesure === m.mesure; }) === i;
          return h('li', {}, h('b', { text: m.nature + (m.type ? ' (type ' + m.type + ')' : '') }), h('span', { text: ' ' + heures(m) + ' ' }), m.complete ? h('span', { class: 'badge ok', text: 'Motifs renseignés' }) : h('span', { class: 'badge warn', text: 'Motifs à compléter' }),
            coder && premier ? h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Compléter la mesure du ' + heures(m), onclick: function () { modaleMesure(f, sj, r, m, apres); } }, 'Compléter') : null);
        }))) : null,
      r.relecture ? h('small', { class: 'muted', text: 'Relue le ' + RX.quand(r.relecture.le) + ' par ' + RX.auteur(r.relecture.par, r.relecture.nom) + (r.relecture.aJour ? '.' : ' ; une valeur a changé depuis.') }) : null,
      coder && (e === 'relire' || e === 'modifiee') ? h('div', { class: 'rx-actions' }, h('button', { type: 'button', class: 'btn primaire', 'aria-label': 'Marquer comme relue : ' + clos, onclick: async function () {
        try { await s().enregistrer('RECUEIL_RELECTURE', { patientId: f.id, sejour: sj.id, service: r.service, du: r.du, empreinte: r.empreinte, nom: RX.moi() }); U.toast('Séquence relue.'); if (apres) apres(); } catch (x) { U.alerte(x.message); }
      } }, 'Marquer comme relue')) : null);
  }
  function tracer(f) { if (U.tracerConsultation) U.tracerConsultation(f, 'clinique', 'information médicale'); }
  function modaleSequence(f, sj, du) {
    var zone = h('ul', { class: 'tc-fil' });
    function maj() { var r = relire(f, sj, du); zone.replaceChildren(r ? carte(f, sj, r, maj) : h('li', { text: 'Cette séquence n’existe plus : le séjour a été corrigé.' })); }
    maj(); tracer(f);
    return U.modale(RX.nomP(f), zone, [{ texte: 'Fermer' }], { large: true });
  }

  // ------------------------------------------------------------ Séquences du service
  function segment(titre, valeurs, valeur, change) { return h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': titre }, valeurs.map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (x[0] === valeur ? ' actif' : ''), 'aria-pressed': x[0] === valeur ? 'true' : 'false', onclick: function () { change(x[0]); U.rendreContenu(); } }, x[1]); })); }
  function ferme() { return MOD.active() ? null : h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' }); }
  /** Tous les services affichés ne fournissent-ils que l'isolement et la contention ? */
  function seulement() { var l = mesServices(); return l.length > 0 && l.every(function (sv) { return R.options(cfg(), sv).mesuresSeules; }); }
  function vueSequences() {
    if (ferme()) return ferme();
    if (!vue.mois) vue.mois = auj().slice(0, 7);
    var tout = duService(vue.mois, vue.mois), seules = seulement(), g = { completer: tout.filter(function (y) { return ['completer', 'cours'].indexOf(R.etat(y.r)) >= 0 && y.r.points.length; }), relire: tout.filter(function (y) { return ['relire', 'modifiee'].indexOf(R.etat(y.r)) >= 0; }), toutes: tout }, l = g[vue.filtre];
    var choix = h('input', { type: 'month', value: vue.mois, max: auj().slice(0, 7), 'aria-label': 'Mois', onchange: function () { if (/^\d{4}-\d{2}$/.test(choix.value)) { vue.mois = choix.value; U.rendreContenu(); } } });
    var prepare = !s().apercu && mesServices().some(function (sv) { return R.peut('RECUEIL_FICHIER', RX.rolesDans(sv), cfg()); });
    return h('div', { class: 'pile' },
      h('div', { class: 'barre' }, h('h1', { text: (seules ? 'Isolement et contention, ' : 'Séquences de ') + moisClair(vue.mois) }), h('div', { class: 'en-ligne' }, h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Mois précédent', onclick: function () { vue.mois = moisPlus(vue.mois, -1); U.rendreContenu(); } }, '‹'), choix, h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Mois suivant', disabled: vue.mois >= auj().slice(0, 7), onclick: function () { vue.mois = moisPlus(vue.mois, 1); U.rendreContenu(); } }, '›')),
        prepare ? h('button', { type: 'button', class: 'btn primaire', onclick: modaleFichier }, 'Préparer le fichier') : null),
      segment('Séquences affichées', [['completer', 'À compléter (' + g.completer.length + ')'], ['relire', 'À relire (' + g.relire.length + ')'], ['toutes', 'Toutes (' + tout.length + ')']], vue.filtre, function (v) { vue.filtre = v; }),
      l.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'im-table' }, h('thead', {}, h('tr', {}, (seules ? ['Patient', 'Séquence', 'Mode légal', 'Mesures', 'État', ''] : ['Patient', 'Séquence', 'Mode légal', 'Présence', 'Isolement', 'Dépendance', 'Diagnostic principal', 'État', '']).map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, l.map(function (y) {
          var r = y.r, dep = r.dependance.evaluation;
          return h('tr', { 'data-sequence': y.sj.id + '|' + r.du }, h('td', { text: RX.nomP(y.f) }), h('td', { text: titreSequence(r) }), h('td', { text: nom(R.LEGAUX, r.legal) }), seules ? h('td', { text: r.mesures.length + (r.mesures.length > 1 ? ' périodes' : ' période') }) : [h('td', { text: r.jours + ' j' }), h('td', { text: r.isolement === null ? '?' : r.isolement ? r.isolement + ' j' : '' }), h('td', { text: dep ? K.score(dep.avq) + ' / 24' : '' }), h('td', { text: r.dp ? r.dp.code : '' })],
            h('td', {}, badge(r), r.points.length ? h('small', { class: 'im-manques', text: r.points.map(function (p) { return p.libelle; }).join(' ; ') }) : null), h('td', { class: 'actions-ligne' }, h('button', { type: 'button', class: 'btn petit', 'aria-label': 'Ouvrir la séquence de ' + RX.nomP(y.f) + ', ' + titreSequence(r).toLowerCase(), onclick: function () { modaleSequence(y.f, y.sj, r.du); } }, 'Ouvrir')));
        })))) : h('p', { class: 'info', text: tout.length ? 'Rien dans cette liste pour ce mois.' : seules ? 'Aucune mesure d’isolement ou de contention pour ce mois dans les services affichés.' : 'Aucune séquence pour ce mois dans les services affichés.' }),
      h('small', { class: 'muted', text: seules ? 'Seules les séquences d’hospitalisation avec une mesure d’isolement ou de contention sont montrées. Les dates, les heures et les lieux viennent d’Isolement et contention ; il reste à préciser les motifs, le contexte et le type de chaque contention. Le département d’information médicale reste responsable du recueil.' : 'Une séquence se termine à la sortie, à la fin du mois, ou quand le patient change d’unité ou de mode légal. Tessera la calcule à partir du séjour, des permissions tracées dans Patients et des mesures d’isolement et de contention. Hospitalisation à temps complet ; les venues à temps partiel ont leur propre onglet. Le département d’information médicale reste responsable du recueil.' }));
  }

  // ------------------------------------------------------------ Fichier pour l'information médicale
  function modaleFichier() {
    var depuis = h('select', {}, h('option', { value: vue.mois, text: 'Le mois de ' + moisClair(vue.mois) }), h('option', { value: vue.mois.slice(0, 4) + '-01', text: 'Depuis janvier ' + vue.mois.slice(0, 4) })), bilan = h('div', { class: 'pile serre', 'aria-live': 'polite' }), l = [], off = null, seules = seulement();
    function maj() {
      l = duService(depuis.value, vue.mois).filter(function (y) { return y.r.close && peut(y.f, y.r.service, 'RECUEIL_FICHIER'); });
      var inc = l.filter(function (y) { return y.r.points.length; }).length, nr = l.filter(function (y) { return !y.r.points.length && R.etat(y.r) !== 'relue'; }).length;
      bilan.replaceChildren(h('p', {}, h('b', { text: l.length + (l.length > 1 ? ' séquences terminées' : ' séquence terminée') }), inc ? ', dont ' + inc + ' à compléter' : '', nr ? (inc ? ' et ' : ', dont ') + nr + ' à relire' : '', '.'));
      off = R.officiels(l);
      if (l.length && l[0].r.officiel.finess) bilan.appendChild(h('p', { text: 'Format officiel de l’ATIH : ' + (seules ? '' : off.rps.length + (off.rps.length > 1 ? ' séquences complètes' : ' séquence complète') + ', ') + off.fichcomp.length + (off.fichcomp.length > 1 ? ' périodes' : ' période') + ' d’isolement ou de contention.' + (off.ecartees ? ' Les séquences incomplètes en sont écartées.' : '') + (off.enCours ? ' Mesures encore en cours, à reprendre dans un prochain fichier : ' + off.enCours + '.' : '') }));
      if (inc || nr) bilan.appendChild(h('p', { class: 'alerte', text: 'Elles figurent dans les tableaux avec leurs points à compléter. L’information médicale ne pourra pas les utiliser telles quelles.' }));
    }
    depuis.addEventListener('change', maj); maj();
    return U.modale('Fichier pour l’information médicale', h('div', { class: 'pile' }, h('p', { class: 'muted', text: mesServices().map(U.libService).join(', ') }), h('label', {}, 'Période', depuis), bilan,
      h('p', { class: 'info', text: (seules ? 'Un tableau de l’isolement et de la contention est enregistré sur ce poste. Le numéro FINESS réglé dans l’administration y ajoute les mêmes données au format officiel. Ces fichiers ne contiennent aucun nom, mais les numéros des patients et leur contexte clinique, en clair.' : 'Deux tableaux sont enregistrés sur ce poste : les séquences, puis l’isolement et la contention. Le numéro FINESS réglé dans l’administration y ajoute les mêmes données au format officiel. Ces fichiers ne contiennent aucun nom, mais les numéros des patients et leurs diagnostics, en clair.') + ' Remettez-les par la voie prévue par l’établissement, puis supprimez-les du poste.' })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer les fichiers', classe: 'primaire', action: async function () {
        if (!l.length) throw new Error('Aucune séquence terminée sur cette période.');
        var par = {}, enc = new TextEncoder(), suffixe = (depuis.value === vue.mois ? '' : depuis.value + '_') + vue.mois + '.csv';
        l.forEach(function (y) { (par[y.r.service] = par[y.r.service] || []).push(y); });
        Object.keys(par).forEach(function (sv) { if (R.options(cfg(), sv).relectureExigee && par[sv].some(function (y) { return R.etat(y.r) !== 'relue'; })) throw new Error(U.libService(sv) + ' : toutes les séquences doivent être relues avant de préparer le fichier (réglage du service).'); });
        // La trace d'abord : un fichier n'existe jamais sans elle
        for (var sv in par) await s().enregistrer('RECUEIL_FICHIER', { service: sv, du: depuis.value, au: vue.mois, nombre: par[sv].length, incompletes: par[sv].filter(function (y) { return y.r.points.length; }).length, sequences: par[sv].map(function (y) { return [y.sj.id, y.r.du, y.r.empreinte]; }), nom: RX.moi() });
        var entieres = l.filter(function (y) { return !y.r.mesuresSeules; });
        if (entieres.length) U.telechargerOctets('information-medicale_sequences_' + suffixe, enc.encode(SIC.csv.ecrire(R.lignesSequences(entieres.map(function (y) { return y.r; })))), 'text/csv;charset=utf-8');
        U.telechargerOctets('information-medicale_isolement-contention_' + suffixe, enc.encode(SIC.csv.ecrire(R.lignesMesures(l))), 'text/csv;charset=utf-8');
        if (off.rps.length) U.telechargerOctets('information-medicale_RPS-P12_' + suffixe.replace('.csv', '.txt'), enc.encode(off.rps.join('\r\n') + '\r\n'), 'text/plain;charset=us-ascii');
        if (off.fichcomp.length) U.telechargerOctets('information-medicale_FICHCOMP-19_' + suffixe.replace('.csv', '.txt'), enc.encode(off.fichcomp.join('\r\n') + '\r\n'), 'text/plain;charset=us-ascii');
        U.toast('Fichiers enregistrés sur ce poste.');
      } }]);
  }

  // ------------------------------------------------------------ Dépendance des patients présents
  function presents() {
    if (!MOD.active() || !s().detientCle('recueil')) return [];
    return RX.patients(MOD).filter(function (f) { return lit(f); }).map(function (f) { var sj = RX.sejourEnCours(f), r = lire(f, sj).filter(function (x) { return !x.au; })[0]; return r && r.forme !== '04' && !r.mesuresSeules ? { f: f, sj: sj, r: r } : null; }).filter(Boolean);
  }
  function duAvq(y) { return !y.r.dependance.faite || y.r.dependance.ancienne; }
  function vueDependance() {
    if (ferme()) return ferme();
    var l = presents(), du = l.filter(duAvq).length;
    l.sort(function (a, b) { return duAvq(b) - duAvq(a); });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Dépendance des patients présents' }), du ? h('span', { class: 'badge warn', text: du + ' à coter' }) : null),
      l.length ? h('ul', { class: 'tc-fil' }, l.map(function (y) {
        var d = y.r.dependance, e = d.evaluation, p = y.r.points.filter(function (x) { return x.quoi === 'dependance'; })[0];
        return h('li', { class: 'tc-carte im-sequence' + (p ? ' im-completer' : ' im-relue'), 'data-dependance': y.f.id }, h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: (y.sj.chambre ? 'Ch. ' + y.sj.chambre + ' · ' : '') + RX.nomP(y.f) }), p ? h('span', { class: 'badge warn', text: p.libelle }) : h('span', { class: 'badge ok', text: 'À jour' })),
          e ? h('span', { text: K.score(e.avq) + ' sur 24, le ' + fr(e.date) + ' : ' + R.AVQ.map(function (v) { return v.libelle.toLowerCase() + ' ' + e.avq[v.code]; }).join(', ') }) : null,
          peut(y.f, y.r.service, 'RECUEIL_AVQ') ? h('div', { class: 'rx-actions' }, h('button', { type: 'button', class: 'btn' + (p ? ' primaire' : ''), 'aria-label': (e ? 'Réévaluer' : 'Coter') + ' la dépendance de ' + RX.nomP(y.f), onclick: function () { modaleDependance(y.f, y.sj, y.r); } }, e ? 'Réévaluer' : 'Coter')) : null);
      })) : h('p', { class: 'info', text: 'Aucun patient concerné dans les services affichés.' }),
      h('small', { class: 'muted', text: 'La dépendance se cote à l’entrée, puis à chaque nouvelle séquence (au moins une fois par mois) et quand l’état du patient change.' }));
  }

  // ------------------------------------------------------------ Séquences d'un patient
  function vuePatient() {
    return RX.ecranPatient('Information médicale', function (f) {
      return RX.dossier(f, function () { return []; }, function (c) {
        var tout = lire(c.f, c.sj), l = tout.filter(utile).reverse();
        return l.length ? h('ul', { class: 'tc-fil' }, l.map(function (r) { return carte(c.f, c.sj, r, U.rendreContenu); })) : h('p', { class: 'muted', text: tout.length ? 'Aucune mesure d’isolement ou de contention pendant ce séjour.' : 'Ce séjour n’entre pas dans le recueil de psychiatrie à temps complet.' });
      }, MOD);
    }, MOD);
  }

  // ------------------------------------------------------------ « Aujourd'hui »
  var memo = {};
  function rappels() {
    try {
      var e = st(), cle = [s().utilisateur.id, Math.floor(Date.now() / 60000), U.App.service, s().evts.length].join('|');
      if (memo.cle === cle && memo.e === e) return memo.r;
      var m = moisPlus(auj().slice(0, 7), -1), jour = +auj().slice(8);
      memo = { cle: cle, e: e, r: { avq: presents().filter(function (y) { return duAvq(y) && peut(y.f, y.r.service, 'RECUEIL_AVQ'); }),
        venues: U.recueilVenues.aRelever(), partiel: jour >= R.options(cfg()).rappel ? U.recueilVenues.sequencesDe(m, m).filter(function (y) { return y.r.close && y.r.points.length && R.peut('RECUEIL_SUIVI', RX.rolesDans(y.r.service), cfg()) && !s().apercu; }) : [],
        actes: U.recueilActes.aRelever(), incomplets: jour >= R.options(cfg()).rappel ? U.recueilActes.actesDe(m, m).filter(function (y) { return y.r.points.length && R.peut('RECUEIL_SUIVI', RX.rolesDans(y.r.service), cfg()) && !s().apercu; }) : [],
        mois: m, sequences: duService(m, m).filter(function (y) { return y.r.close && R.etat(y.r) !== 'relue' && jour >= R.options(cfg(), y.r.service).rappel && peut(y.f, y.r.service, 'RECUEIL_SEQUENCE'); }) } };
      return memo.r;
    } catch (x) { return { avq: [], sequences: [], actes: [], incomplets: [], venues: [], partiel: [] }; }
  }
  function informations() {
    var r = rappels(), l = [], j = auj();
    if (r.avq.length) l.push({ id: 'im-avq-' + j + '-' + r.avq.length, niveau: 'info', titre: 'Dépendance à coter : ' + r.avq.length + (r.avq.length > 1 ? ' patients' : ' patient'), detail: r.avq.slice(0, 6).map(function (y) { return RX.nomP(y.f); }).join(', '), ouvrir: function () { U.ouvrirFenetre('recueil', 'dependance'); } });
    if (r.sequences.length) l.push({ id: 'im-seq-' + j + '-' + r.sequences.length, niveau: 'warn', titre: 'Information médicale, ' + moisClair(r.mois) + ' : ' + r.sequences.length + (r.sequences.length > 1 ? ' séquences à compléter ou à relire' : ' séquence à compléter ou à relire'), detail: '', ouvrir: function () { vue.mois = r.mois; vue.filtre = 'toutes'; U.ouvrirFenetre('recueil', 'sequences'); } });
    if (r.actes.length) l.push({ id: 'im-act-' + j + '-' + r.actes.length, niveau: 'info', titre: 'Actes ambulatoires à relever d’après l’agenda : ' + r.actes.length, detail: '', ouvrir: function () { U.recueilActes.ouvrir('', ''); } });
    if (r.venues.length) l.push({ id: 'im-ven-' + j + '-' + r.venues.length, niveau: 'info', titre: 'Venues à temps partiel à relever d’après l’agenda : ' + r.venues.length, detail: '', ouvrir: function () { U.recueilVenues.ouvrir('', ''); } });
    if (r.partiel.length) l.push({ id: 'im-par-' + j + '-' + r.partiel.length, niveau: 'warn', titre: 'Temps partiel, ' + moisClair(r.mois) + ' : ' + r.partiel.length + (r.partiel.length > 1 ? ' séquences à compléter' : ' séquence à compléter'), detail: '', ouvrir: function () { U.recueilVenues.ouvrir(r.mois, 'completer'); } });
    if (r.incomplets.length) l.push({ id: 'im-inc-' + j + '-' + r.incomplets.length, niveau: 'warn', titre: 'Actes ambulatoires, ' + moisClair(r.mois) + ' : ' + r.incomplets.length + ' à compléter', detail: '', ouvrir: function () { U.recueilActes.ouvrir(r.mois, 'completer'); } });
    return l;
  }

  // ------------------------------------------------------------ Réglages (administrateur : établissement et services ; cadre : ses services)
  var portee = null;
  function panneauReglages() {
    var svs = ((s().roles() || []).indexOf('ADMIN') >= 0 ? ['*'] : []).concat(s().mesServices());
    if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Information médicale' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var etab = portee === '*', brut = (cfg().recueil || {})[portee], o = R.options(cfg(), etab ? undefined : portee);
    function coche(t, v) { var c = h('input', { type: 'checkbox', checked: !!v }); return { c: c, el: h('label', { class: 'case' }, c, h('span', { text: t })) }; }
    function sel(l, v) { return h('select', {}, l.map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === v }); })); }
    var champ = sel([['psy', 'Psychiatrie, temps complet'], ['aucun', 'Non concerné']], o.champ), forme = sel(R.FORMES.map(function (x) { return [x.code, x.code + ' — ' + x.libelle]; }), o.forme), um = h('input', { type: 'text', maxlength: 4, value: o.um }), secteur = h('input', { type: 'text', maxlength: 5, placeholder: 'Ex. 99G01', value: o.secteur });
    var finess = h('input', { type: 'text', maxlength: 9, inputmode: 'numeric', value: o.finess }), geo = h('input', { type: 'text', maxlength: 9, inputmode: 'numeric', value: ((cfg().recueil || {})[portee] || {}).finessGeo || '' });
    var ambu = coche('Ce service relève des actes ambulatoires', brut && brut.ambulatoire === true), umA = h('input', { type: 'text', maxlength: 4, value: o.umAmbu }), formeA = sel(SIC.recueilActes.FORMES.map(function (x) { return [x.code, x.code + ' — ' + x.libelle]; }), o.formeAmbu);
    var part = coche('Ce service accueille des patients à temps partiel', brut && brut.partiel === true), umP = h('input', { type: 'text', maxlength: 4, value: o.umPartiel }), formeP = sel(SIC.recueilVenues.FORMES.map(function (x) { return [x.code, x.code + ' — ' + x.libelle]; }), o.formePartiel);
    var delai = h('input', { type: 'number', min: 0, max: 365, value: o.delaiAvq }), rappel = h('input', { type: 'number', min: 0, max: 31, value: o.rappel }), det = coche('Demander les motifs de chaque mesure d’isolement et de contention', o.detailMesures), rel = coche('Exiger la relecture de toutes les séquences avant de préparer le fichier', o.relectureExigee), seul = coche('Fournir seulement l’isolement et la contention', o.mesuresSeules);
    var legaux = {}, sorties = {}, optS = [['', 'À coder par l’agent']];
    R.SORTIES.forEach(function (x) { optS.push([x.code, x.code + ' — ' + x.libelle]); x.suites.filter(function (y) { return y[0]; }).forEach(function (y) { optS.push([x.code + '/' + y[0], x.code + '/' + y[0] + ' — ' + x.libelle + ', ' + y[1].toLowerCase()]); }); });
    var modesS = {}; ['*'].concat(s().mesServices()).forEach(function (sv) { SIC.mouvements.options(cfg(), sv).modesSortie.forEach(function (x) { modesS[x] = 1; }); });
    var correspondances = etab ? h('div', { class: 'pile' }, h('h3', { text: 'Mode légal de soins' }), h('div', { class: 'grille-2' }, (cfg().modesHospitalisation || []).map(function (m) { legaux[m.code] = sel([['', 'À préciser par l’agent']].concat(R.LEGAUX.map(function (x) { return [x.code, x.code + ' — ' + x.libelle]; })), o.legaux[m.code] || ''); return h('label', {}, m.libelle, legaux[m.code]); })),
      h('h3', { text: 'Mode de sortie' }), h('div', { class: 'grille-2' }, Object.keys(modesS).map(function (m) { sorties[m] = sel(optS, o.sorties[m] || ''); return h('label', {}, m, sorties[m]); }))) : null;
    async function ecrire(v) { var x = Object.assign({}, cfg().recueil); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['recueil', x]]); U.toast('Réglage enregistré.'); } catch (e) { U.alerte(e.message); } }
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Information médicale' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      !etab ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('p', { class: 'info', text: 'Demandez au département d’information médicale le numéro et la forme d’activité de chaque unité, et faites-lui relire les correspondances. Un changement s’applique aussi aux séquences passées.' }),
      seul.el, h('small', { class: 'muted', text: 'Diagnostics, dépendance, entrée et sortie, temps partiel et actes ambulatoires ne sont alors plus demandés ni rappelés. Le fichier contient seulement ces mesures. Ce qui a déjà été saisi est gardé, et revient si vous décochez la case.' }),
      h('div', { class: 'grille-2' }, h('label', {}, 'Champ du recueil', champ), h('label', {}, 'Forme d’activité', forme), etab ? null : h('label', {}, 'Numéro de l’unité médicale', um), etab ? h('label', {}, 'Numéro FINESS d’inscription', finess) : h('label', {}, 'Secteur (facultatif)', secteur), h('label', {}, 'Numéro FINESS géographique, s’il est différent', geo)),
      etab ? h('small', { class: 'muted', text: 'FINESS : numéro national de l’établissement. Une fois renseigné, Tessera prépare aussi les fichiers au format officiel et demande le code postal de résidence.' }) : null,
      etab ? null : h('div', { class: 'pile' }, h('h3', { text: 'Hospitalisation à temps partiel' }), part.el, h('div', { class: 'grille-2' }, h('label', {}, 'Forme d’activité à temps partiel', formeP), h('label', {}, 'Numéro de l’unité médicale à temps partiel', umP)), h('small', { class: 'muted', text: 'Hôpital de jour ou de nuit. Si le service n’a pas de lits à temps complet, choisissez aussi « Non concerné » comme champ du recueil.' })),
      etab ? null : h('div', { class: 'pile' }, h('h3', { text: 'Actes ambulatoires' }), ambu.el, h('div', { class: 'grille-2' }, h('label', {}, 'Forme d’activité ambulatoire', formeA), h('label', {}, 'Numéro de l’unité médicale ambulatoire', umA)), h('small', { class: 'muted', text: 'Une unité médicale n’a qu’une forme d’activité : l’ambulatoire a son propre numéro. Pour un CMP sans hospitalisation, choisissez aussi « Non concerné » comme champ du recueil.' })),
      h('label', { class: 'en-ligne' }, 'Redemander la dépendance après', delai, 'jours (0 : seulement à chaque séquence)'), h('label', { class: 'en-ligne' }, 'Rappeler les séquences du mois précédent à partir du', rappel, 'du mois'), det.el, rel.el, correspondances,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var v = { champ: champ.value, forme: forme.value, delaiAvq: Number(delai.value), rappel: Number(rappel.value), detailMesures: det.c.checked, relectureExigee: rel.c.checked, mesuresSeules: seul.c.checked };
        if (delai.value === '' || !Number.isInteger(v.delaiAvq) || v.delaiAvq < 0 || v.delaiAvq > 365) { U.alerte('Le délai de réévaluation va de 0 à 365 jours.'); return; }
        if (rappel.value === '' || !Number.isInteger(v.rappel) || v.rappel < 0 || v.rappel > 31) { U.alerte('Le jour du rappel va de 0 à 31.'); return; }
        var g = geo.value.trim().toUpperCase(), fi = finess.value.trim().toUpperCase(), se = secteur.value.trim().toUpperCase(), nu = um.value.trim().toUpperCase();
        if ((g && !R.RE_FINESS.test(g)) || (etab && fi && !R.RE_FINESS.test(fi))) { U.alerte('Un numéro FINESS compte neuf caractères.'); return; }
        if (!etab && se && !R.RE_SECTEUR.test(se)) { U.alerte('Secteur : le département, une lettre (G, I, P, Z ou D), puis deux chiffres.'); return; }
        if (!etab && nu && !R.RE_UM.test(nu)) { U.alerte('Numéro de l’unité médicale : quatre lettres ou chiffres au plus.'); return; }
        v.finessGeo = g; if (etab) v.finess = fi;
        if (!etab) { v.um = nu; v.secteur = se; var ua = umA.value.trim().toUpperCase(); if (ua && !R.RE_UM.test(ua)) { U.alerte('Numéro de l’unité médicale ambulatoire : quatre lettres ou chiffres au plus.'); return; } v.ambulatoire = ambu.c.checked; v.formeAmbu = formeA.value; v.umAmbu = ua;
          var up = umP.value.trim().toUpperCase(); if (up && !R.RE_UM.test(up)) { U.alerte('Numéro de l’unité médicale à temps partiel : quatre lettres ou chiffres au plus.'); return; } v.partiel = part.c.checked; v.formePartiel = formeP.value; v.umPartiel = up; }
        else { v.legaux = {}; Object.keys(legaux).forEach(function (k) { v.legaux[k] = legaux[k].value; }); v.sorties = {}; Object.keys(sorties).forEach(function (k) { v.sorties[k] = sorties[k].value; }); }
        ecrire(v);
      } }, 'Enregistrer'), brut ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(null); } }, etab ? 'Reprendre les réglages proposés' : 'Revenir aux réglages de l’établissement') : null));
  }

  // ------------------------------------------------------------ Droit d'accès et journal
  function droitAcces(etat, pt) {
    var res = [], entete = ['Date', 'Élément', 'Contenu', 'Auteur'];
    Object.keys(etat.sejours || {}).map(function (k) { return etat.sejours[k]; }).filter(function (x) { return x.patientId === pt.id; }).forEach(function (x) {
      function noter(l, jour, element, contenu) { res.push({ libelle: element + ' du ' + fr(jour), entete: entete, cellules: [fr(jour), element, contenu, RX.auteur(l.par, l.nom)] }); }
      x.avq.forEach(function (a) { noter(a, a.date, 'Dépendance', R.AVQ.map(function (v) { return v.libelle + ' ' + a.avq[v.code]; }).join(', ') + ' (' + K.score(a.avq) + ' sur 24)'); });
      x.sequences.forEach(function (a) { noter(a, a.du, 'Diagnostics codés', [a.dp ? 'principal : ' + code(a.dp) : '', a.da.length ? 'associés : ' + a.da.map(code).join(' ; ') : '', a.legal ? 'mode légal : ' + nom(R.LEGAUX, a.legal) : ''].filter(Boolean).join(' | ')); });
      x.bords.forEach(function (a) { noter(a, a.du, 'Entrée et sortie codées', ['entrée : ' + bord(R.ENTREES, R.couple(a.entree, R.ENTREES)), a.sortie ? 'sortie : ' + bord(R.SORTIES, R.couple(a.sortie, R.SORTIES)) : '', a.codePostal ? 'code postal : ' + a.codePostal : ''].filter(Boolean).join(' | ')); });
      Object.keys(x.mesures).forEach(function (k) { var a = x.mesures[k]; noter(a, T.local(new Date(a.le).getTime()).slice(0, 10), 'Motifs d’une mesure', [a.type ? nom(R.TYPES_MESURE, a.type) : ''].concat(R.DETAIL_MESURE.filter(function (c) { return a.detail[c.code] && a.detail[c.code] !== '0'; }).map(function (c) { return c.libelle + ' : ' + c.valeurs.filter(function (v) { return v[0] === a.detail[c.code]; })[0][1].toLowerCase(); })).filter(Boolean).join(' | ')); });
    });
    var AC = SIC.recueilActes;
    function lib(l, c) { return (AC.trouver(l, c) || {}).libelle || ''; }
    function ajouter(l, jour, element, contenu) { res.push({ libelle: element + ' du ' + fr(jour), entete: entete, cellules: [fr(jour), element, contenu, RX.auteur(l.par, l.nom)] }); }
    Object.keys(etat.actes || {}).map(function (k) { return etat.actes[k]; }).filter(function (a) { return a.patientId === pt.id; }).forEach(function (a) { ajouter(a, a.date, 'Acte ambulatoire', [lib(AC.NATURES, a.nature), a.lieu === 'LNA' ? '' : lib(AC.LIEUX, a.lieu), lib(AC.MODALITES, a.modalite), lib(AC.CATEGORIES, a.categorie)].filter(Boolean).join(' | ')); });
    Object.keys(etat.suivis || {}).forEach(function (k) { etat.suivis[k].filter(function (a) { return a.patientId === pt.id; }).forEach(function (a) { ajouter(a, a.du, 'Suivi codé', [a.dp ? 'principal : ' + code(a.dp) : '', a.da.length ? 'associés : ' + a.da.map(code).join(' ; ') : '', a.legal ? 'mode légal : ' + nom(R.LEGAUX, a.legal) : '', a.codePostal ? 'code postal : ' + a.codePostal : ''].filter(Boolean).join(' | ')); }); });
    var VE = SIC.recueilVenues;
    Object.keys(etat.prises || {}).map(function (k) { return etat.prises[k]; }).filter(function (p) { return p.patientId === pt.id; }).forEach(function (p) {
      ajouter(p, p.entree, 'Prise en charge à temps partiel', [U.libService(p.service), p.iep ? 'séjour ' + p.iep : '', 'entrée : ' + bord(R.ENTREES, R.couple(p.modeEntree, R.ENTREES)), p.sortie ? 'dernière venue le ' + fr(p.sortie) + ', ' + bord(R.SORTIES, R.couple(p.modeSortie, R.SORTIES)) : '', p.scolaire ? 'accompagnement en milieu scolaire' : ''].filter(Boolean).join(' | '));
      R.venues.venuesDe(etat, p.id).forEach(function (v) { ajouter(v, v.date, 'Venue à temps partiel', lib(VE.TYPES_VENUE, v.type) + ' | ' + lib(VE.MODALITES, v.modalite)); });
    });
    return res;
  }
  var LIB = { RECUEIL_AVQ: 'Dépendance cotée', RECUEIL_SEQUENCE: 'Diagnostics codés', RECUEIL_SEJOUR: 'Entrée et sortie codées', RECUEIL_MESURE: 'Motifs d’une mesure renseignés', RECUEIL_RELECTURE: 'Séquence relue', RECUEIL_FICHIER: 'Fichier préparé pour l’information médicale', RECUEIL_ACTE: 'Acte ambulatoire relevé', RECUEIL_ACTE_RETRAIT: 'Acte ambulatoire retiré ou écarté', RECUEIL_SUIVI: 'Suivi codé', RECUEIL_PRISE: 'Prise en charge à temps partiel', RECUEIL_PRISE_RETRAIT: 'Prise en charge à temps partiel retirée', RECUEIL_VENUE: 'Venue à temps partiel relevée', RECUEIL_VENUE_RETRAIT: 'Venue retirée, ou patient non venu' };
  SIC.modules.completerInterface('recueil', {
    vues: { sequences: vueSequences, dependance: vueDependance, actes: function () { return U.recueilActes.ecran(); }, venues: function () { return U.recueilVenues.ecran(); }, patient: vuePatient },
    pastille: function () { var r = rappels(); return r.avq.length + r.sequences.length + r.actes.length + r.incomplets.length + r.venues.length + r.partiel.length; }, informations: informations,
    admin: { onglets: function () { return [['recueil-reglages', 'Information médicale', [panneauReglages()]]]; }, cadre: function () { return [panneauReglages()]; } },
    droitAcces: droitAcces,
    journal: {
      // Le journal ne montre ni diagnostic ni cotation
      resume: function (e) {
        var d = e.data || {}, f = RX.fiches()[d.patientId];
        if (e.type === 'RECUEIL_FICHIER') return U.libService(d.service) + ', ' + (d.du === d.au ? moisClair(d.au) : 'de ' + moisClair(d.du) + ' à ' + moisClair(d.au)) + ' : ' + d.nombre + (d.genre === 'actes' ? ' acte(s) ambulatoire(s)' : d.genre === 'venues' ? ' séquence(s) à temps partiel' : d.nombre > 1 ? ' séquences' : ' séquence') + (d.incompletes ? ', dont ' + d.incompletes + ' à compléter' : '');
        return (f ? RX.nomP(f) : d.patientId) + (d.du ? (e.type === 'RECUEIL_SUIVI' ? ' — à partir du ' : ' — séquence du ') + fr(d.du) : d.date ? ' — le ' + fr(d.date) : '');
      },
      action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; }
    }
  });
  U.recueil = { MOD: MOD, etat: st, mesServices: mesServices, fr: fr, moisClair: moisClair, champsDiagnostics: champsDiagnostics, champBord: champBord };
})();
