// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Prescriptions et surveillance — plan de soins et tour du service, interface (0.133.0). Logique : plan-soins.js ;
 * ordonnance et choix du patient : ui-prescriptions.js.
 * Plan du patient : une ligne par prescription, une case par tranche horaire ; validation d'une prise ou d'un horaire
 * entier (tout coché, décocher ce qui n'a pas été administré) ; changements de traitement à lire.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, P = SIC.prescriptions, PS = SIC.planSoins, PA = SIC.pancarte, C = SIC.crypto, RX = U.prescriptions;
  var COLONNES = 12, vue = { pas: 2, decalage: 0, replies: {}, toutLire: false };
  var SIGNES = { fait: '✓', partiel: '◐', nonfait: '✕', retard: '!', afaire: '○', avenir: '·' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { return RX.etat(); }
  function options(sv) { return PS.options(cfg(), sv); }
  function obligatoire(code) { return P.options(cfg()).obligatoires[code]; }
  function droitAdm(p, roles) { return P.peutAdministrer(p, roles, cfg()); }
  /** Droit de l'agent, et patient suivi sur ce poste (travail à plusieurs postes sans réseau, 0.144.0). */
  function peutAdm(p, roles) { return droitAdm(p, roles) && !(U.postes && U.postes.blocage(p)); }
  function verifierPoste(p) { if (U.postes) U.postes.verifier(p); }
  function deux(x) { return String(x).padStart(2, '0'); }
  function pluriel(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
  /** Dose prescrite, en quelques mots : « 1 cp », « poche de 500 ml ». */
  function dose(p) { return p.categorie !== 'traitement' ? '' : P.resume(Object.assign({}, p, { rythme: null, ecraser: p.ecraser })); }
  function nomLigne(p) { return [p.libelle, p.dosage, dose(p)].filter(Boolean).join(' · '); }
  function base(f, sj) { return { patientId: f.id, sejour: sj.id, service: f.service, nom: RX.moi() }; }
  function nouvelId() { return 'AD-' + C.hex(C.aleatoire(8)); }
  function lignePrise(x, o) { return Object.assign({ id: nouvelId(), rx: x.p.id, saisie: x.p.saisie, prevu: x.prevu || '', quantite: x.p.quantite || '' }, o); }
  /** Une fiche fusionnée garde ses prescriptions sous son ancien identifiant : la saisie porte celui de la prescription. */
  function baseDe(x, f, sj) { return Object.assign(base(f, sj), { patientId: x.p.patientId }); }

  // ------------------------------------------------------------ Champs communs
  /** Motif de non-administration : liste réglée par l'établissement ou le service, et « Autre » avec précision. */
  function champMotif(sv, v, libelle) {
    var motifs = options(sv).motifs, connu = !v || motifs.indexOf(v) >= 0;
    var sel = h('select', { 'aria-label': libelle || 'Motif de non-administration' }, [h('option', { value: '', text: 'Motif' + (obligatoire('motifNonAdm') ? ' (obligatoire)' : '') })].concat(motifs.map(function (m) { return h('option', { value: m, text: m, selected: m === v }); }), [h('option', { value: '*', text: 'Autre…', selected: !connu })]));
    var autre = h('input', { type: 'text', maxlength: 200, 'aria-label': 'Autre motif', placeholder: 'précisez', value: connu ? '' : v });
    function maj() { autre.hidden = sel.value !== '*'; }
    sel.addEventListener('change', function () { maj(); if (!autre.hidden) autre.focus(); }); maj();
    return { el: h('div', { class: 'en-ligne ps-motif' }, sel, autre), lire: function () { if (sel.value === '*' && !autre.value.trim()) throw new Error('Autre motif : précisez-le.'); return sel.value === '*' ? autre.value : sel.value; } };
  }
  function radios(nom, choix, valeur, change) {
    var l = choix.map(function (c) { return { c: c, r: h('input', { type: 'radio', name: nom, value: c[0], checked: c[0] === valeur }) }; });
    l.forEach(function (x) { x.r.addEventListener('change', change); });
    return { el: h('div', { class: 'ps-choix', role: 'radiogroup' }, l.map(function (x) { return h('label', { class: 'case' }, x.r, h('span', { text: x.c[1] })); })), lire: function () { var x = l.filter(function (y) { return y.r.checked; })[0]; return x ? x.c[0] : ''; } };
  }
  /** Champs d'une administration ; `v` : valeurs de départ. */
  function champsPrise(p, sv, v) {
    var quand = RX.champDate('Heure de l’administration', v.heure || P.local(Date.now()), true);
    var qte = h('input', { type: 'text', inputmode: 'decimal', maxlength: 12, value: v.quantite !== undefined ? v.quantite : p.quantite || '' }), justif = h('input', { type: 'text', maxlength: 300, value: v.justification || '' });
    var ligneJ = h('label', {}, 'Pourquoi cette quantité ?' + (obligatoire('justificationDose') ? ' (obligatoire)' : ''), justif), avecQte = p.categorie === 'traitement' && !p.perfusion;
    var note = h('textarea', { rows: 2, maxlength: 500 }); note.value = v.note || '';
    var motif = champMotif(sv, v.motif), zoneFait = h('div', { class: 'pile serre' }), zoneNon = h('div', { class: 'pile serre' }, h('b', { text: 'Motif' }), motif.el);
    function majQ() { ligneJ.hidden = !avecQte || String(qte.value).trim().replace(',', '.') === String(p.quantite).replace(',', '.'); }
    qte.addEventListener('input', majQ); majQ();
    if (avecQte) zoneFait.append(h('div', { class: 'en-ligne' }, h('label', { class: 'en-ligne' }, 'Quantité donnée', h('span', { class: 'ps-quantite' }, qte)), h('span', { text: p.unite })), ligneJ);
    return { el: h('div', { class: 'pile serre' }, zoneFait, zoneNon, quand.el, h('label', {}, 'Note (facultative)', note)),
      montrer: function (etat) { zoneFait.hidden = etat === 'nonfait'; zoneNon.hidden = etat !== 'nonfait'; },
      lire: function (etat) { return { etat: etat, heure: quand.lire(), motif: etat === 'nonfait' ? motif.lire() : '', quantite: etat === 'nonfait' ? '' : qte.value.trim(), justification: ligneJ.hidden || etat === 'nonfait' ? '' : justif.value, note: note.value }; } };
  }

  // ------------------------------------------------------------ Une prise
  function entetePrise(x) {
    var p = x.p;
    return h('div', { class: 'pile serre' }, h('div', { class: 'rx-tete' }, h('b', { text: p.libelle }), p.dosage ? h('span', { text: p.dosage }) : null, p.voie ? U.listesSoins.etiquetteVoie(p.voie) : null, p.stupefiant ? h('span', { class: 'badge bad', text: 'Stupéfiant' }) : null),
      h('div', { text: RX.resume(p) }), p.consigne ? h('div', {}, h('b', { text: 'Consigne : ' }), p.consigne) : null,
      x.prevu ? h('div', { class: 'muted', text: 'Prévu le ' + PS.lib(x.prevu) + (x.deplacement ? ', déplacé au ' + PS.lib(x.deplacement.vers) + (x.deplacement.motif ? ' (' + x.deplacement.motif + ')' : '') : '') }) : null);
  }
  function modalePrise(c, x) {
    if (x.prise) return modaleDetail(c, x);
    var p = x.p, traitement = p.categorie === 'traitement', sansPrevu = !x.prevu, o = options(c.f.service);
    if (!c.ecrit || !peutAdm(p, c.roles)) { var bp = c.ecrit && droitAdm(p, c.roles) && U.postes && U.postes.blocage(p); return U.modale(p.libelle, h('div', { class: 'pile' }, entetePrise(x), bp ? h('p', { class: 'info', text: bp.texte }) : null), [{ texte: 'Fermer' }]); }
    var F = champsPrise(p, c.f.service, { heure: x.heureProposee }), vers = RX.champDate('Nouvelle heure', x.attendu, false), motifD = h('input', { type: 'text', maxlength: 300 });
    var zoneD = h('div', { class: 'pile serre' }, vers.el, h('label', {}, 'Motif du déplacement' + (obligatoire('motifDeplacement') ? ' (obligatoire)' : ''), motifD));
    var codes = PA.mesuresDe(p), G = codes.length && U.pancarte.peut(c) ? U.pancarte.champsMesures(c, codes) : null;
    var choix = sansPrevu ? null : radios('ps-etat', [['fait', traitement ? 'Administré' : 'Fait'], ['partiel', traitement ? 'Pris en partie' : 'Fait en partie'], ['nonfait', traitement ? 'Non administré' : 'Non fait'], ['deplacer', 'Déplacer']], 'fait', maj);
    function etat() { return choix ? choix.lire() : 'fait'; }
    function maj() { var d = etat() === 'deplacer'; if (G) G.el.hidden = d || etat() === 'nonfait'; F.el.hidden = d; zoneD.hidden = !d; if (!d) F.montrer(etat()); }
    maj();
    var tot = x.prevu ? P.local(PS.ms(x.attendu) - o.avance * PS.MIN) : '', trop = tot && P.local(Date.now()) < tot;
    return U.modale((sansPrevu ? (p.perfusion ? 'Poser une poche' : 'Donner si besoin') : traitement ? 'Administration' : 'Valider') + ' — ' + RX.nomP(c.f), h('div', { class: 'pile' }, entetePrise(x),
      trop ? h('p', { class: 'info', text: 'Validation possible à partir du ' + PS.lib(tot) + '. Pour donner plus tôt, déplacez la prise.' }) : null, choix ? choix.el : null, G ? G.el : null, F.el, zoneD),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        verifierPoste(p);
        var b = baseDe(x, c.f, c.sj);
        if (etat() === 'deplacer') { await s().enregistrer('ADMINISTRATION_DEPLACEMENT', Object.assign(b, { rx: p.id, saisie: p.saisie, prevu: x.prevu, vers: vers.lire(), motif: motifD.value })); U.toast('Prise déplacée.'); return; }
        var l = F.lire(etat()), avecM = mesuresSaisies(x, G, etat());
        if (avecM) { var d = Object.assign(U.pancarte.donnees(c, G, l.heure, l.note, [lignePrise(x, l)]), { patientId: p.patientId }); await s().enregistrer('MESURE', d); U.toast('Enregistré, reporté dans la pancarte.'); U.pancarte.signalerHors([d.id]); return; }
        await s().enregistrer('ADMINISTRATION', Object.assign(b, { prises: [lignePrise(x, l)] }));
        U.toast('Enregistré.');
      } }]);
  }
  /** Des mesures sont-elles saisies pour ce soin ? Refuse leur absence quand le réglage la demande. */
  function mesuresSaisies(x, G, etat) {
    if (!G || etat === 'nonfait') return false;
    if (G.remplies().length) return true;
    if (obligatoire('mesureSoin')) throw new Error('« ' + x.p.libelle + ' » : saisissez au moins une mesure.');
    return false;
  }
  /**
   * « Fait maintenant » à la prescription d'un soin (0.141.0) : mesures et note saisies tout de suite. `c` : { f, sj, roles } ;
   * `e` : élément de la liste. null si l'agent ne valide pas ce soin.
   */
  function champFait(c, e) {
    var modele = { patientId: c.f.id, categorie: 'soin', element: e ? e.code : '', libelle: e ? e.libelle : '', qui: (e && e.qui) || '', mesures: e ? e.mesures : [] };
    if (!peutAdm(modele, c.roles)) return null;
    var codes = PA.mesuresDe(modele), G = codes.length && U.pancarte.peut(c) ? U.pancarte.champsMesures(c, codes) : null, cb = h('input', { type: 'checkbox' }), note = h('input', { type: 'text', maxlength: 500 });
    var zone = h('div', { class: 'pile serre ps-fait-detail', hidden: true }, G ? G.el : null, h('label', {}, G ? 'Note (facultative)' : 'Résultat ou note (facultatif)', note), G ? h('small', { class: 'muted', text: 'Les mesures sont reportées dans la pancarte.' }) : null);
    cb.addEventListener('change', function () { zone.hidden = !cb.checked; });
    return {
      el: h('div', { class: 'pile serre ps-fait-maintenant' }, h('label', { class: 'case' }, cb, h('span', { text: 'Fait maintenant (puis selon le rythme choisi)' })), zone),
      /** Contrôle ce qui est saisi avant toute écriture ; rend null, ou la fonction qui valide le soin une fois prescrit. */
      preparer: function () {
        if (!cb.checked) return null;
        var t = P.local(Date.now()), avecM = mesuresSaisies({ p: modele }, G, 'fait'), l = { etat: 'fait', heure: t, motif: '', quantite: '', justification: '', note: note.value }, d = avecM ? U.pancarte.donnees(c, G, t, note.value) : null;
        if (d) P.controler('MESURE', d, { compte: Object.assign({}, s().compteEffectif(), { id: s().utilisateur.id, roles: c.roles }), etat: st(), config: cfg() });
        return { heure: t, valider: async function (id) {
          var p = st().prescriptions[id], prise = lignePrise({ p: p, prevu: PS.prevuPour(p, [], t) }, l);
          if (d) { d.prises = [prise]; await s().enregistrer('MESURE', d); U.pancarte.signalerHors([d.id]); } else await s().enregistrer('ADMINISTRATION', Object.assign(base(c.f, c.sj), { prises: [prise] }));
        } };
      } };
  }
  function libPrise(x) { return PS.ETATS[x.etat] + ' le ' + PS.lib(x.heure) + (x.quantite ? ' · ' + x.quantite + (x.unite ? ' ' + x.unite : '') : '') + (x.justification ? ' (' + x.justification + ')' : '') + (x.motif ? ' · ' + x.motif : '') + (x.note ? ' · ' + x.note : ''); }
  function probleme(code) { return PS.PROBLEMES.filter(function (y) { return y.code === code; })[0] || { libelle: code }; }
  function modaleDetail(c, x) {
    var p = x.p, l = [x.prise].concat(x.doubles), peut = c.ecrit && droitAdm(p, c.roles), boutons = [{ texte: 'Fermer' }], suite = null;
    function bloc(a) {
      var actions = [];
      if (peut && a.par === s().utilisateur.id) actions.push(h('button', { class: 'btn petit', type: 'button', onclick: function (e) { suite = function () { modaleCorriger(c, x, a); }; fermer(e); } }, 'Corriger'));
      if (peut && PS.etatDe(a) !== 'nonfait' && p.categorie === 'traitement') actions.push(h('button', { class: 'btn petit', type: 'button', onclick: function (e) { suite = function () { modaleProbleme(c, x, a); }; fermer(e); } }, 'Signaler un problème'));
      return h('div', { class: 'ps-trace' }, h('b', { text: libPrise(a) }), h('small', { class: 'muted', text: 'Validé par ' + RX.auteur(a.par, a.nom) + ', saisi le ' + RX.quand(a.le) }),
        a.signalements.map(function (g) { return h('div', { class: 'rx-attention', text: probleme(g.probleme).libelle + (g.precision ? ' : ' + g.precision : '') + ' · signalé par ' + RX.auteur(g.par, g.nom) + ', ' + RX.quand(g.le) }); }),
        a.corrections.map(function (k) { return h('div', { class: 'muted', text: 'Avant la correction du ' + RX.quand(k.le) + ' (' + k.raison + ') : ' + libPrise(Object.assign({ unite: a.unite }, k)) }); }),
        actions.length ? h('div', { class: 'rx-actions' }, actions) : null);
    }
    function fermer(e) { e.target.closest('dialog').querySelector('.tete button').click(); }
    var TC = U.transmissionsCiblees, lies = {}; l.forEach(function (a) { lies[a.id] = 1; });
    return U.modale(p.libelle + ' — ' + RX.nomP(c.f), h('div', { class: 'pile' }, entetePrise(x), TC.reperes(c.f, function (y) { return y.lien.type === 'prise' && lies[y.lien.id]; }), x.doubles.length ? h('p', { class: 'erreur', text: 'Cette prise a été validée ' + l.length + ' fois, sur des postes différents : vérifiez si elle a été donnée deux fois et prévenez le médecin si besoin.' }) : null, l.map(bloc), c.ecrit ? TC.boutonLien(c.f, { type: 'prise', element: x.prise.id, rx: p.id, libelle: p.libelle + (p.dosage ? ' ' + p.dosage : '') + ' : ' + libPrise(x.prise) }) : null), boutons)
      .then(function () { if (suite) suite(); });
  }
  function modaleCorriger(c, x, a) {
    var p = x.p, F = champsPrise(p, c.f.service, a), raison = h('input', { type: 'text', maxlength: 300 }), choix = radios('ps-etat', Object.keys(PS.ETATS).map(function (k) { return [k, PS.ETATS[k]]; }), a.etat, function () { F.montrer(choix.lire()); });
    F.montrer(a.etat);
    return U.modale('Corriger — ' + p.libelle, h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'La première saisie reste visible. Vous seul pouvez corriger cette prise.' }), choix.el, F.el, h('label', {}, 'Raison de la correction (obligatoire)', raison)), [{ texte: 'Annuler' }, { texte: 'Corriger et signer', classe: 'primaire', action: async function () {
      await s().enregistrer('ADMINISTRATION_CORRECTION', Object.assign(baseDe(x, c.f, c.sj), { id: a.id, rx: p.id, saisie: p.saisie, raison: raison.value }, F.lire(choix.lire()))); U.toast('Prise corrigée.');
    } }]);
  }
  function modaleProbleme(c, x, a) {
    var sel = h('select', {}, [h('option', { value: '', text: 'À choisir' })].concat(PS.PROBLEMES.map(function (y) { return h('option', { value: y.code, text: y.libelle }); }))), prec = h('input', { type: 'text', maxlength: 300 }), quand = RX.champDate('Constaté le', P.local(Date.now()), true), effet = h('p', { class: 'info', 'aria-live': 'polite' });
    function maj() { effet.hidden = !sel.value; effet.textContent = sel.value ? (probleme(sel.value).effet === 'partiel' ? 'La prise sera notée « prise en partie » ; elle compte toujours pour l’intervalle et le maximum prescrits.' : 'La prise sera notée « non administrée ».') + ' Prévenez le médecin si nécessaire.' : ''; }
    sel.addEventListener('change', maj); maj();
    return U.modale('Signaler un problème — ' + x.p.libelle, h('div', { class: 'pile' }, h('p', { class: 'muted', text: libPrise(a) }), h('label', {}, 'Problème constaté', sel), effet, h('label', {}, 'Précisions', prec), quand.el), [{ texte: 'Annuler' }, { texte: 'Signaler et signer', classe: 'primaire', action: async function () {
      await s().enregistrer('ADMINISTRATION_SIGNALEMENT', Object.assign(baseDe(x, c.f, c.sj), { id: a.id, rx: x.p.id, saisie: x.p.saisie, probleme: sel.value, precision: prec.value, heure: quand.lire() })); U.toast('Problème signalé.');
    } }]);
  }

  // ------------------------------------------------------------ Validation groupée d'un même horaire
  /** `lignes` : [{ c (patient), x (prise) }], d'un ou de plusieurs patients. */
  function modaleGroupe(titre, lignes) {
    var quand = RX.champDate('Heure de l’administration', P.local(Date.now()), true), plusieurs = lignes.some(function (l) { return l.c.f.id !== lignes[0].c.f.id; });
    var L2 = lignes.map(function (l) {
      var cb = h('input', { type: 'checkbox', checked: true }), motif = champMotif(l.c.f.service, '', 'Motif, ' + l.x.p.libelle), codes = PA.mesuresDe(l.x.p), G = codes.length && U.pancarte.peut(l.c) ? U.pancarte.champsMesures(l.c, codes) : null;
      motif.el.hidden = true; cb.addEventListener('change', function () { motif.el.hidden = cb.checked; if (G) G.el.hidden = !cb.checked; ligne.classList.toggle('ps-non', !cb.checked); });
      var ligne = h('li', { class: 'ps-groupe-ligne' }, h('label', { class: 'case' }, cb, h('span', {}, h('b', { text: l.x.p.libelle }), ' ' + [l.x.p.dosage, dose(l.x.p)].filter(Boolean).join(' · ') + ' ', l.x.p.voie ? U.listesSoins.etiquetteVoie(l.x.p.voie) : null, h('small', { class: 'muted', text: ' prévu ' + PS.lib(l.x.attendu, P.local(Date.now()).slice(0, 10)) }), l.x.p.consigne ? h('small', { class: 'ps-consigne', text: l.x.p.consigne }) : null)), G ? G.el : null, motif.el);
      return { l: l, cb: cb, G: G, motif: motif, el: ligne };
    });
    var groupes = []; L2.forEach(function (y) { var g = groupes[groupes.length - 1]; if (!g || g.c.f.id !== y.l.c.f.id) groupes.push(g = { c: y.l.c, l: [] }); g.l.push(y); });
    return U.modale(titre, h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Tout est coché : décochez ce qui n’a pas été administré ou fait, et indiquez le motif. Pour une quantité différente, ouvrez la prise dans le plan.' }), quand.el,
      groupes.map(function (g) { return h('section', { class: 'ps-groupe' }, plusieurs ? h('h3', { text: (g.c.sj.chambre ? 'Ch. ' + g.c.sj.chambre + ' · ' : '') + RX.nomP(g.c.f) }) : null, h('ul', { class: 'rx-lignes' }, g.l.map(function (y) { return y.el; }))); })),
      [{ texte: 'Annuler' }, { texte: 'Valider et signer', classe: 'primaire', action: async function () {
        L2.forEach(function (y) { verifierPoste(y.l.x.p); });
        var envois = {}, avecMesures = [], t = quand.lire();
        L2.forEach(function (y) {
          var x = y.l.x, k = x.p.patientId, e;
          if (mesuresSaisies(x, y.G, y.cb.checked ? 'fait' : 'nonfait')) { avecMesures.push(Object.assign(U.pancarte.donnees(y.l.c, y.G, t, '', [lignePrise(x, { etat: 'fait', heure: t })]), { patientId: k })); return; }
          e = envois[k] = envois[k] || Object.assign(baseDe(x, y.l.c.f, y.l.c.sj), { prises: [] });
          e.prises.push(lignePrise(x, y.cb.checked ? { etat: 'fait', heure: t } : { etat: 'nonfait', heure: t, motif: y.motif.lire(), quantite: '' }));
        });
        // Tout est contrôlé avant le premier enregistrement : un refus chez un patient n'en laisse pas d'autres à moitié validés
        var u = s().compteEffectif() || s().utilisateur;
        function ctx(d) { return { compte: Object.assign({}, u, { id: s().utilisateur.id, roles: RX.rolesDans(d.service) }), etat: st(), config: cfg() }; }
        Object.keys(envois).forEach(function (k) { P.controler('ADMINISTRATION', envois[k], ctx(envois[k])); });
        avecMesures.forEach(function (d) { P.controler('MESURE', d, ctx(d)); });
        for (var k in envois) await s().enregistrer('ADMINISTRATION', envois[k]);
        for (var i = 0; i < avecMesures.length; i++) await s().enregistrer('MESURE', avecMesures[i]);
        U.pancarte.signalerHors(avecMesures.map(function (d) { return d.id; }));
        U.toast(pluriel(L2.length, 'ligne validée', 'lignes validées') + '.');
      } }], { large: true });
  }
  /** Boutons « Valider 08:00 (3) » : prises attendues, rangées par heure. */
  function boutonsHoraires(lignes, titre) {
    var par = {}, jour = P.local(Date.now()).slice(0, 10);
    lignes.forEach(function (l) { (par[l.x.place] = par[l.x.place] || []).push(l); });
    return Object.keys(par).sort().map(function (t) {
      var retard = par[t].some(function (l) { return l.x.statut === 'retard'; });
      return h('button', { class: 'btn' + (retard ? ' ps-btn-retard' : ' primaire'), type: 'button', 'data-heure': t, onclick: function () { modaleGroupe(titre + ' ' + PS.lib(t, jour), par[t]); } }, 'Valider ' + PS.lib(t, jour) + ' (' + par[t].length + ')' + (retard ? ' : en retard' : ''));
    });
  }

  // ------------------------------------------------------------ Changements de traitement à lire
  function panneauLecture(c, ps) {
    if (!c.ecrit || !P.doitLire(c.roles, cfg())) return null;
    var o = options(c.f.service), l = PS.aLire(st().plan, ps, s().utilisateur.id, Date.now(), o);
    if (!l.length) return null;
    async function lire(x) {
      var par = {}; x.forEach(function (y) { (par[y.p.patientId] = par[y.p.patientId] || []).push({ id: y.p.id, jusqua: y.changement.le }); });
      try { for (var k in par) await s().enregistrer('PRESCRIPTION_LECTURE', Object.assign(base(c.f, c.sj), { patientId: k, lectures: par[k] })); } catch (e) { U.alerte(e.message); }
    }
    return h('section', { class: 'ps-lecture', 'aria-label': 'Changements de traitement à lire' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Changements de traitement à lire (' + l.length + ')' }), l.length > 1 ? h('button', { class: 'btn petit', type: 'button', onclick: function () { lire(l); } }, 'J’ai tout lu') : null),
      o.lecture.bloquant ? h('p', { class: 'rx-attention', text: 'Réglage du service : une prise ne se valide qu’après cette lecture.' }) : null,
      h('ul', { class: 'rx-lignes' }, (vue.toutLire ? l : l.slice(0, 3)).map(function (y) {
        var p = y.p, ch = y.changement, av = ch.type === 'modifiee' && p.versions[p.versions.length - 1];
        return h('li', { class: 'ps-lecture-ligne' }, h('div', {}, h('div', { class: 'rx-tete' }, h('span', { class: 'badge ' + (ch.type === 'arretee' || ch.type === 'suspendue' ? 'warn' : 'iso'), text: PS.CHANGEMENTS[ch.type] }), h('b', { text: p.libelle }), p.dosage ? h('span', { text: p.dosage }) : null),
          h('div', { text: RX.resume(p) }), av ? h('div', { class: 'muted', text: 'Avant : ' + [av.dosage !== p.dosage ? av.dosage : '', RX.resumeV(av, p)].filter(Boolean).join(' · ') }) : null, ch.motif ? h('div', { text: 'Motif : ' + ch.motif }) : null, h('small', { class: 'muted', text: RX.auteur(ch.par, ch.nom) + ', ' + RX.quand(ch.le) })),
          h('button', { class: 'btn', type: 'button', 'aria-label': 'J’ai lu : ' + p.libelle, onclick: function () { lire([y]); } }, 'J’ai lu'));
      })), l.length > 3 ? h('button', { class: 'btn petit', type: 'button', 'aria-expanded': vue.toutLire ? 'true' : 'false', onclick: function () { vue.toutLire = !vue.toutLire; U.rendreContenu(); } }, vue.toutLire ? 'Réduire' : 'Voir la suite (' + (l.length - 3) + ')') : null);
  }

  // ------------------------------------------------------------ Plan du patient
  /** Début de la première colonne : tranche horaire de maintenant, quatre colonnes plus tôt. */
  function debuts() {
    var n = new Date(), h0 = Math.floor(n.getHours() / vue.pas) * vue.pas + (vue.decalage - 4) * vue.pas, l = [];
    for (var i = 0; i <= COLONNES; i++) l.push(new Date(n.getFullYear(), n.getMonth(), n.getDate(), h0 + i * vue.pas).getTime());
    return l;
  }
  function libelleItem(x) {
    return x.p.libelle + (dose(x.p) ? ', ' + dose(x.p) : '') + ', ' + (x.prevu ? 'prévu ' + PS.lib(x.prevu) : 'donné') + (x.deplacement ? ', déplacé au ' + PS.lib(x.deplacement.vers) : '') + ' : ' + PS.STATUTS[x.statut] + (x.prise ? ' le ' + PS.lib(x.prise.heure) + ' par ' + RX.auteur(x.prise.par, x.prise.nom) + (x.prise.motif ? ', ' + x.prise.motif : '') + (x.prise.note ? ', note : ' + x.prise.note : '') : '') + (x.doubles.length ? ', validé plusieurs fois' : '');
  }
  function boutonItem(c, x) {
    var t = libelleItem(x);
    return h('button', { type: 'button', class: 'ps-prise ps-' + x.statut + (x.p.categorie === 'traitement' ? '' : ' ps-rond') + (x.doubles.length ? ' ps-double' : ''), title: t, 'aria-label': t, 'data-prise': x.cle, onclick: function () { modalePrise(c, x); } }, x.doubles.length ? '×' + (x.doubles.length + 1) : SIGNES[x.statut], (x.prise && (x.prise.note || x.prise.signalements.length)) || x.deplacement ? h('span', { class: 'ps-repere', 'aria-hidden': 'true' }) : null);
  }
  function grille(c, ps) {
    var ds = debuts(), de = P.local(ds[0]), a = P.local(ds[COLONNES]), t = Date.now(), o = options(c.f.service), items = PS.plan(st().plan, ps, de, a, t, o), par = {}, jourAv = '';
    items.forEach(function (x) { (par[x.p.id] = par[x.p.id] || []).push(x); });
    var tete = h('tr', {}, h('th', { scope: 'col', text: 'Prescription' }), ds.slice(0, COLONNES).map(function (d, i) {
      var j = P.local(d), nv = j.slice(0, 10) !== jourAv; jourAv = j.slice(0, 10);
      return h('th', { scope: 'col', class: t >= d && t < ds[i + 1] ? 'ps-maintenant' : null }, nv ? h('span', { class: 'ps-jour', text: j.slice(8, 10) + '/' + j.slice(5, 7) }) : null, deux(new Date(d).getHours()) + ' h');
    }));
    var corps = [U.pancarte.corps(c, ps, ds, t)];
    P.CATEGORIES.forEach(function (k) {
      var l = ps.filter(function (p) { var x = P.statut(p, t); return p.categorie === k.code && (par[p.id] || (x !== 'arretee' && x !== 'terminee')); }), ouvert = !vue.replies[k.code];
      corps.push(h('tbody', { 'data-categorie': k.code }, h('tr', { class: 'ps-categorie' }, h('th', { scope: 'rowgroup', colspan: COLONNES + 1 }, h('button', { type: 'button', 'aria-expanded': ouvert ? 'true' : 'false', onclick: function () { vue.replies[k.code] = ouvert; U.rendreContenu(); } }, (ouvert ? '▾ ' : '▸ ') + k.libelle + ' (' + l.length + ')'))),
        ouvert ? l.sort(function (x, y) { return x.libelle.localeCompare(y.libelle, 'fr'); }).map(function (p) { return ligne(c, p, par[p.id] || [], ds, t); }) : null));
    });
    return h('div', { class: 'ps-defile', tabindex: 0, role: 'region', 'aria-label': 'Plan de soins, du ' + PS.lib(de) + ' au ' + PS.lib(a) }, h('table', { class: 'ps-grille sans-tri sans-largeurs' }, h('thead', {}, tete), corps));
  }
  function ligne(c, p, items, ds, t) {
    var stt = P.statut(p, t), type = p.rythme.type, libre = c.ecrit && peutAdm(p, c.roles) && (type === 'besoin' || (type === 'continu' && p.perfusion));
    return h('tr', { 'data-rx': p.id, class: stt === 'arretee' || stt === 'terminee' ? 'ps-finie' : null }, h('th', { scope: 'row' }, h('div', { class: 'rx-tete' }, h('b', { text: p.libelle }), p.voie ? U.listesSoins.etiquetteVoie(p.voie, true) : null, stt !== 'cours' ? h('span', { class: 'badge ' + (stt === 'suspendue' ? 'warn' : ''), text: P.STATUTS[stt] }) : null, U.transmissionsCiblees.repere(c.f, function (y) { return y.lien.rx === p.id || y.id === p.transmission; }, p.transmission)), h('small', { text: [p.dosage, RX.resume(p)].filter(Boolean).join(' · ') })),
      ds.slice(0, COLONNES).map(function (d, i) {
        var a = P.local(d), b = P.local(ds[i + 1]), l = items.filter(function (x) { return x.place >= a && x.place < b; }), ici = t >= d && t < ds[i + 1];
        // Si besoin : toute heure passée ou actuelle ; perfusion : poche posée hors de l'heure prévue, maintenant seulement
        var heure = ici ? P.local(t) : a, plus = libre && d <= t && (type === 'besoin' || ici) && !!PS.versionA(p, heure);
        return h('td', { class: ici ? 'ps-maintenant' : null }, l.map(function (x) { return boutonItem(c, x); }),
          plus ? h('button', { type: 'button', class: 'ps-plus', title: p.perfusion ? 'Poser une poche' : 'Donner si besoin', 'aria-label': (p.perfusion ? 'Poser une poche : ' : 'Donner si besoin : ') + p.libelle + ', ' + PS.lib(heure), onclick: function () { modalePrise(c, { p: p, prevu: '', attendu: heure, heureProposee: heure, prise: null, doubles: [] }); } }, '+') : null);
      }));
  }
  function legende() {
    return h('div', { class: 'ps-legende', 'aria-label': 'Légende' }, Object.keys(SIGNES).map(function (k) { return h('span', {}, h('span', { class: 'ps-prise ps-' + k, 'aria-hidden': 'true', text: SIGNES[k] }), PS.STATUTS[k]); }), h('span', { text: 'carré : traitement ; rond : soin, surveillance ou examen ; point : note, problème ou déplacement' }));
  }
  function corpsPlan(c) {
    var ps = P.dePatient(st(), RX.idsDe(c.f), c.sj.id), att = PS.attendues(st().plan, ps, Date.now(), options(c.f.service)).filter(function (x) { return c.ecrit && peutAdm(x.p, c.roles); }).map(function (x) { return { c: c, x: x }; });
    function aller(n) { return function () { vue.decalage = n === 0 ? 0 : vue.decalage + n; U.rendreContenu(); }; }
    return h('div', { class: 'pile' }, U.postes ? U.postes.rappel(c.f) : null, panneauLecture(c, ps),
      att.length ? h('div', { class: 'ps-attendues' }, h('b', { text: 'À valider : ' }), boutonsHoraires(att, 'Valider les prises de')) : c.ecrit && ps.length ? h('p', { class: 'muted', text: 'Rien à valider pour le moment.' }) : null,
      h('div', { class: 'ps-outils' }, h('div', { class: 'en-ligne' }, h('button', { class: 'btn', type: 'button', onclick: aller(-6) }, '‹ Avant'), h('button', { class: 'btn', type: 'button', disabled: !vue.decalage, onclick: aller(0) }, 'Maintenant'), h('button', { class: 'btn', type: 'button', onclick: aller(6) }, 'Après ›')),
        h('div', { class: 'segment', role: 'group', 'aria-label': 'Durée d’une colonne' }, [1, 2, 4].map(function (n) { return h('button', { type: 'button', class: 'segment-choix' + (vue.pas === n ? ' actif' : ''), 'aria-pressed': vue.pas === n ? 'true' : 'false', onclick: function () { vue.pas = n; vue.decalage = 0; U.rendreContenu(); } }, n + ' h'); }))),
      grille(c, ps), ps.length ? legende() : h('p', { class: 'muted', text: 'Aucune prescription pour ce séjour.' }));
  }
  function vuePlan() { return RX.ecranPatient('Plan de soins', function (f) { return RX.dossier(f, function (c) { return [RX.boutonNouvelle(c), U.impressionSoins.bouton([c.f], 'Imprimer sur 24 h')]; }, corpsPlan); }); }

  // ------------------------------------------------------------ Tour du service
  /** Prises attendues que l'agent peut valider, pour ses patients présents : [{ c, x }]. */
  function lignesService() {
    if (!P.fonctionActive(cfg()) || s().apercu) return [];
    var r = [], t = Date.now();
    RX.patients().forEach(function (f) {
      var a = RX.acces(f), sj = RX.sejourEnCours(f), roles = RX.rolesDans(f.service);
      if (!a.ok || a.raison === 'bris' || RX.ouverture(f.service) !== 'ouvert' || !(P.droits.peut(roles, 'ADMINISTRATION', cfg()))) return;
      var c = { f: f, sj: sj, roles: roles, ecrit: true };
      PS.attendues(st().plan, P.dePatient(st(), RX.idsDe(f), sj.id), t, options(f.service)).forEach(function (x) { if (peutAdm(x.p, roles)) r.push({ c: c, x: x }); });
    });
    return r;
  }
  function vueTour() {
    if (!P.fonctionActive(cfg())) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    var l = lignesService(), groupes = [];
    l.forEach(function (y) { var g = groupes[groupes.length - 1]; if (!g || g.c.f.id !== y.c.f.id) groupes.push(g = { c: y.c, l: [] }); g.l.push(y); });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Tour du service' }), U.impressionSoins.bouton(null, 'Imprimer les plans sur 24 h')),
      h('p', { class: 'muted', text: 'Prises, soins et examens à faire maintenant ou en retard depuis moins de 24 h, pour les patients du service affiché.' }),
      l.length ? h('div', { class: 'ps-attendues' }, h('b', { text: 'Valider un horaire : ' }), boutonsHoraires(l, 'Tour de')) : h('p', { class: 'info', text: s().apercu ? 'Aperçu : aucune validation possible.' : 'Rien à valider pour le moment.' }),
      groupes.map(function (g) {
        return h('section', { class: 'rx-categorie' }, h('div', { class: 'rx-tete' }, h('h2', { text: (g.c.sj.chambre ? 'Ch. ' + g.c.sj.chambre + ' · ' : '') + RX.nomP(g.c.f) }), h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Ouvrir le plan de ' + RX.nomP(g.c.f), onclick: function () { RX.choix.patient = g.c.f.id; U.ouvrirFenetre('prescriptions', 'plan'); } }, 'Ouvrir le plan')),
          h('ul', { class: 'rx-lignes ps-tour' }, g.l.map(function (y) { var x = y.x; return h('li', {}, h('span', { class: 'badge ' + (x.statut === 'retard' ? 'bad' : 'iso'), text: PS.lib(x.place, P.local(Date.now()).slice(0, 10)) + (x.statut === 'retard' ? ' en retard' : '') }), h('span', { class: 'ps-tour-nom' }, h('b', { text: x.p.libelle }), ' ' + [x.p.dosage, dose(x.p)].filter(Boolean).join(' · ') + ' ', x.p.voie ? U.listesSoins.etiquetteVoie(x.p.voie) : null), h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Ouvrir ' + nomLigne(x.p) + ', ' + RX.nomP(g.c.f), onclick: function () { modalePrise(y.c, x); } }, 'Ouvrir')); })));
      }));
  }
  // Compteur de la barre : recalculé quand les saisies changent, au plus une fois par minute sinon
  var memo = { cle: null, l: [] };
  function enRetard() {
    try {
      var cle = [s().utilisateur.id, s().evts.length, Math.floor(Date.now() / 60000), U.App.service].join('|');
      if (memo.cle !== cle || memo.etat !== st()) memo = { cle: cle, etat: st(), l: lignesService().filter(function (y) { return y.x.statut === 'retard'; }) };
      return memo.l;
    } catch (e) { return []; }
  }
  function informations() {
    var l = enRetard();
    return l.length ? [{ id: 'ps-r-' + l.map(function (y) { return y.x.cle; }).join(',').slice(0, 300), niveau: 'bad', titre: 'Plan de soins, en retard : ' + l.length, detail: l.slice(0, 6).map(function (y) { return RX.nomP(y.c.f) + ', ' + y.x.p.libelle + ' (' + PS.lib(y.x.place, P.local(Date.now()).slice(0, 10)) + ')'; }).join(' ; '), ouvrir: function () { U.ouvrirFenetre('prescriptions', 'tour'); } }] : [];
  }

  // ------------------------------------------------------------ Réglages (administrateur : établissement et services ; cadre : ses services)
  var portee = null;
  function panneauReglages() {
    var admin = (s().roles() || []).indexOf('ADMIN') >= 0, svs = (admin ? ['*'] : []).concat(s().mesServices());
    if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Plan de soins' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var brut = (cfg().planSoins || {})[portee], o = options(portee);
    var num = function (v) { return h('input', { type: 'number', min: 0, max: 720, value: v }); };
    var av = num(o.avance), re = num(o.retard), jours = h('input', { type: 'number', min: 1, max: 60, value: o.lecture.jours }), qui = h('select', {}, PS.LECTURES.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === o.lecture.qui }); })), bl = h('input', { type: 'checkbox', checked: o.lecture.bloquant });
    var motifs = h('textarea', { rows: 6 }); motifs.value = o.motifs.join('\n');
    async function ecrire(v) { var x = Object.assign({}, cfg().planSoins); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['planSoins', x]]); } catch (e) { U.alerte(e.message); } }
    return h('section', { class: 'panneau' }, h('h2', { text: 'Plan de soins' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      portee !== '*' ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('div', { class: 'grille-2' }, h('label', {}, 'Validation possible au plus tôt (minutes avant l’heure prévue)', av), h('label', {}, 'Signalé en retard après (minutes)', re)),
      h('label', {}, 'Motifs de non-administration proposés (un par ligne ; « Autre » est toujours ajouté)', motifs),
      h('fieldset', {}, h('legend', { text: 'Lecture des changements de traitement' }), h('label', {}, 'Qui confirme', qui), h('label', { class: 'case' }, bl, h('span', { text: 'Bloquer l’administration d’un traitement changé tant que la lecture n’est pas confirmée' })), h('label', {}, 'Changements affichés pendant (jours)', jours)),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var x = [av, re, jours].map(function (y) { return y.checkValidity() && y.value !== '' ? +y.value : NaN; });
        if (x.some(isNaN)) { U.alerte('Délais : de 0 à 720 minutes ; durée d’affichage : de 1 à 60 jours.'); return; }
        ecrire({ avance: x[0], retard: x[1], motifs: motifs.value.split('\n').map(function (m) { return m.trim(); }).filter(Boolean), lecture: { qui: qui.value, bloquant: bl.checked, jours: x[2] } });
      } }, 'Enregistrer'), portee !== '*' && brut ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(null); } }, 'Revenir aux réglages de l’établissement') : null));
  }

  // ------------------------------------------------------------ Journal et droit d'accès
  function resumeJournal(e) {
    var d = e.data || {}, f = RX.fiches()[d.patientId], ps = st().prescriptions, nom = function (id) { return (ps[id] && ps[id].libelle) || id || ''; }, r = '';
    if (e.type === 'ADMINISTRATION') r = (d.prises || []).map(function (x) { return nom(x.rx) + ' : ' + (PS.ETATS[x.etat] || x.etat).toLowerCase() + ' à ' + String(x.heure).slice(11) + (x.motif ? ' (' + x.motif + ')' : ''); }).join(' ; ');
    else if (e.type === 'ADMINISTRATION_CORRECTION') r = nom(d.rx) + ' : ' + (PS.ETATS[d.etat] || '').toLowerCase() + ' (' + (d.raison || '') + ')';
    else if (e.type === 'ADMINISTRATION_SIGNALEMENT') r = nom(d.rx) + ' : ' + probleme(d.probleme).libelle.toLowerCase() + (d.precision ? ' (' + d.precision + ')' : '');
    else if (e.type === 'ADMINISTRATION_DEPLACEMENT') r = nom(d.rx) + ' : ' + PS.lib(String(d.prevu)) + ' → ' + PS.lib(String(d.vers)) + (d.motif ? ' (' + d.motif + ')' : '');
    else r = (d.lectures || []).map(function (l) { return nom(l.id); }).join(', ');
    return (f ? RX.nomP(f) : d.patientId) + ' — ' + r;
  }
  function lignesDroitAcces(etat, p) { return ((etat.plan && etat.plan.parRx[p.id]) || []).map(function (x) { return libPrise(x) + x.signalements.map(function (g) { return ' ; ' + probleme(g.probleme).libelle + (g.precision ? ' : ' + g.precision : ''); }).join(''); }).join(' | '); }

  U.planSoins = { champFait: champFait, vuePlan: vuePlan, vueTour: vueTour, enRetard: enRetard, informations: informations, panneauReglages: panneauReglages, resumeJournal: resumeJournal, lignesDroitAcces: lignesDroitAcces };
})();
