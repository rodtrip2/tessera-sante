// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Transmissions — interface (0.136.0). Logique : module-transmissions.js.
 * Transmissions d'un patient (cibles à gauche, fil par jour et par équipe), transmissions du service à lire, synthèse de
 * relève imprimable, formulaire d'une transmission ciblée, repères et bouton du plan de soins, réglages.
 * Le tableau de transmissions de la Vue d'ensemble (ui-transmissions.js) est un autre outil.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, T = SIC.transmissionsCiblees, M = SIC.model, C = SIC.crypto, RX = U.prescriptions;
  var vue = { cible: '', periode: '3', equipe: '', nonLues: false, ouvertes: false, q: '', service: 'lire' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { try { return s().detientCle('transmissions') && s().etatModule('transmissions') || T.reduire([]); } catch (e) { return T.reduire([]); } }
  function lib(v) { return SIC.planSoins.lib(v); }
  function pluriel(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
  function ouverture(sv) { return U.secours ? U.secours.ouverture('transmissions', sv) : 'ouvert'; }
  /** Ce module, pour les écrans communs du dossier du patient (ui-prescriptions.js). */
  var MOD = { id: 'transmissions', libelle: 'Transmissions', ouverture: ouverture, active: function () { return T.fonctionActive(cfg()); }, lecteur: function (roles) { return T.droits.peut(roles, T.LECTURE, cfg()); } };
  function mesServices() { return (s().compteEffectif() || {}).services || []; }
  function admin() { return (s().roles() || []).indexOf('ADMIN') >= 0; }
  function ecrit(f) {
    var a = RX.acces(f, MOD);
    return MOD.active() && a.ok && a.raison !== 'bris' && !s().apercu && s().detientCle('transmissions') && ouverture(f.service) === 'ouvert' && T.droits.peut(RX.rolesDans(f.service), 'TRANSMISSION', cfg());
  }
  function lit(f) { try { return MOD.active() && s().detientCle('transmissions') && SIC.modules.enService('transmissions', cfg()) && ouverture(f.service) !== 'ferme' && RX.acces(f, MOD).ok; } catch (e) { return false; } }
  function signature(f) { var p = M.poleDe(cfg(), f.service); return { patientId: f.id, sejour: RX.sejourEnCours(f).id, service: f.service, pole: p ? p.code : '', nom: RX.moi() }; }
  /** Saisie sur une transmission existante : la fiche d'origine du patient est gardée (fiches fusionnées). */
  function surTransmission(f, t) { return Object.assign(signature(f), { patientId: t.patientId, sejour: t.sejour, id: t.id, saisie: t.saisie }); }

  // ------------------------------------------------------------ Lu / non lu (préférences de l'agent, visibles de lui seul)
  function lues() { return (s().preferences && s().preferences.transmissionsLues) || []; }
  function nonLue(t) { return T.nonLue(t, lues(), s().utilisateur.id, Date.now(), T.options(cfg(), t.service)); }
  async function marquerLues(l) {
    var e = st(), limite = Date.now() - 62 * 864e5, garde = {};
    // Anciennes lectures oubliées : au-delà de 60 jours, une transmission n'est plus jamais signalée non lue
    lues().forEach(function (v) { var t = e.transmissions[String(v).replace(/:\d+$/, '')]; if (t && t.suites.concat(t.rectificatifs, [t]).some(function (x) { return new Date(x.le).getTime() > limite; })) garde[v] = 1; });
    l.forEach(function (t) { garde[T.version(t)] = 1; });
    try { await s().enregistrerPreference('transmissionsLues', Object.keys(garde)); } catch (x) { U.alerte('Lecture non enregistrée : ' + (x.message || x)); }
    U.rendreContenu();
  }

  // ------------------------------------------------------------ Contenu, avec ses restrictions
  function cache(conf, origine) { return !admin() && T.masque(conf, origine, cfg(), mesServices()); }
  function reserves(conf) { return conf ? [conf.tiers ? h('span', { class: 'badge warn', title: 'Exclue de la communication du dossier au patient', text: 'Donnée de tiers' }) : null, conf.pole ? h('span', { class: 'badge iso', title: 'Masquée hors du pôle de rédaction', text: 'Réservée au pôle' }) : null] : null; }
  function contenu(texte, conf, origine) { return cache(conf, origine) ? h('i', { class: 'muted', text: 'Information réservée au pôle de rédaction.' }) : h('span', { class: 'tc-texte', text: texte }); }
  function colonnes(t) {
    return h('div', { class: 'tc-dar' }, T.CHAMPS.map(function (c) {
      return h('div', { class: 'tc-champ' }, h('b', { text: c.code.toUpperCase() + ' · ' + c.libelle }), t[c.code] ? contenu(t[c.code], t.conf[c.code], t) : h('span', { class: 'muted', text: '—' }), t[c.code] ? reserves(t.conf[c.code]) : null,
        c.code === 'a' ? soinsDe(t).map(function (p) { return h('small', { text: '→ Au plan de soins : ' + p.libelle + ' (' + p.resume + '), ' + p.statut.toLowerCase() }); }).concat(bonsDe(t).map(function (b) { return h('small', { text: '→ Bon somatique : ' + b.motif + ' (' + b.delai.toLowerCase() + '), ' + b.statut.toLowerCase() }); })) : null,
        c.code === 'r' ? t.suites.map(function (x) { return h('div', { class: 'tc-suite' }, h('small', { class: 'muted', text: 'Complété le ' + lib(x.heure) + ' par ' + RX.auteur(x.par, x.nom) + (x.reevaluee ? ' (réévaluation)' : '') }), contenu(x.texte, x.conf, x), reserves(x.conf)); }) : null);
    }));
  }
  function soinsDe(t) {
    try { if (!SIC.modules.enService('prescriptions', cfg()) || !SIC.prescriptions.droits.peut(RX.rolesDans(t.service), SIC.prescriptions.LECTURE, cfg())) return []; return SIC.modules.lire('prescriptions.deTransmission', RX.etat(), { transmissions: [t.id] }) || []; } catch (e) { return []; }
  }
  function rechercher(t, q) {
    // Un texte masqué à l'agent ne se devine pas non plus par la recherche
    return SIC.listesSoins.plat([t.cible, RX.auteur(t.par, t.nom)].concat(T.CHAMPS.map(function (c) { return cache(t.conf[c.code], t) ? '' : t[c.code]; }), t.suites.map(function (x) { return cache(x.conf, x) ? '' : x.texte; })).join(' ')).indexOf(SIC.listesSoins.plat(q)) >= 0;
  }

  // ------------------------------------------------------------ Formulaire
  function champConf(libelle) {
    var t = h('input', { type: 'checkbox' }), p = h('input', { type: 'checkbox' });
    return { el: h('div', { class: 'en-ligne' }, h('b', { class: 'tc-conf', text: libelle }), h('label', { class: 'case' }, t, h('span', { text: 'Donnée de tiers' })), h('label', { class: 'case' }, p, h('span', { text: 'Réservée au pôle' }))), lire: function () { return { tiers: t.checked, pole: p.checked }; } };
  }
  function noteConf() { return h('small', { class: 'muted', text: 'Donnée de tiers : information venant d’un tiers ou le concernant, exclue de la communication du dossier au patient. Réservée au pôle : masquée aux agents des autres pôles.' }); }
  /** Choix dans une liste, ou « Autre » avec un texte. */
  function champListe(libelle, valeurs, valeur, oblig) {
    var connu = valeurs.indexOf(valeur) >= 0, sel = h('select', { onchange: maj }, [h('option', { value: '', text: 'À choisir' })].concat(valeurs.map(function (v) { return h('option', { value: v, text: v, selected: v === valeur }); }), [h('option', { value: '__autre', text: 'Autre', selected: !!valeur && !connu })])), autre = h('input', { type: 'text', maxlength: 120, value: connu ? '' : valeur || '' }), la = h('label', {}, 'Préciser', autre);
    function maj() { la.hidden = sel.value !== '__autre'; }
    maj();
    return { el: h('div', { class: 'grille-2' }, h('label', {}, libelle + (oblig ? ' (obligatoire)' : ''), sel), la), sel: sel, lire: function () { return sel.value === '__autre' ? autre.value : sel.value; } };
  }
  function zone(libelle, aide, n) { var t = h('textarea', { rows: n || 2, maxlength: 4000, placeholder: aide }); return { t: t, el: h('label', {}, libelle, t) }; }
  function modaleNouvelle(f, init) {
    init = init || {};
    var o = T.options(cfg(), f.service), id = 'TC-' + C.hex(C.aleatoire(8)), quand = RX.champDate('Date et heure', T.local(Date.now()), true);
    var cible = champListe('Cible', o.cibles.map(function (c) { return c.libelle; }), init.cible || '', true);
    var d = zone('Données (D)', 'Ce qui est observé ou dit'), a = zone('Actions (A)', 'Ce qui est fait ou à faire, une action par ligne'), r = zone('Résultats (R)', 'Effet observé'), conf = {};
    T.CHAMPS.forEach(function (c) { conf[c.code] = champConf(c.libelle); });
    var re = h('select', { onchange: maj }, [['', 'Aucune'], ['0.5', 'dans 30 minutes'], ['1', 'dans 1 heure'], ['2', 'dans 2 heures'], ['4', 'dans 4 heures'], ['8', 'dans 8 heures'], ['24', 'dans 24 heures'], ['date', 'à une date choisie']].map(function (x) { return h('option', { value: x[0], text: x[1] }); })), rd = RX.champDate('Réévaluer le', '', false);
    var ep = h('input', { type: 'checkbox' }), soin = h('input', { type: 'checkbox' }), peutSoin = peutProposerSoin(f), bon = h('input', { type: 'checkbox' }), peutBon = peutDemanderBon(f);
    function maj() { rd.el.hidden = re.value !== 'date'; }
    maj();
    return U.modale('Transmission ciblée — ' + RX.nomP(f), h('div', { class: 'pile' }, cible.el, init.lien ? h('p', { class: 'info' }, h('b', { text: 'Donnée liée : ' }), init.lien.libelle) : null, d.el, a.el,
      peutSoin ? h('label', { class: 'case' }, soin, h('span', { text: 'Ajouter ensuite un soin ou une surveillance au plan de soins' })) : null, peutBon ? h('label', { class: 'case' }, bon, h('span', { text: 'Demander ensuite un examen somatique (bon somatique)' })) : null, r.el,
      h('div', { class: 'grille-2' }, h('div', { class: 'pile serre' }, h('label', {}, 'Réévaluation programmée', re), rd.el), h('label', { class: 'case' }, ep, h('span', { text: 'Épingler pour la relève' }))), quand.el,
      h('details', {}, h('summary', { text: 'Confidentialité' }), h('div', { class: 'pile serre' }, T.CHAMPS.map(function (c) { return conf[c.code].el; }), noteConf()))),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
        var c = {}, lb = cible.lire(), x = o.cibles.filter(function (y) { return T.cleCible(y.libelle) === T.cleCible(lb); })[0];
        T.CHAMPS.forEach(function (k) { c[k.code] = conf[k.code].lire(); });
        if (re.value === 'date' && !rd.lire()) throw new Error('Indiquez la date de la réévaluation.');
        await s().enregistrer('TRANSMISSION', Object.assign(signature(f), { id: id, heure: quand.lire(), cible: x ? x.libelle : lb, codeCible: x ? x.code : '', lien: init.lien || null, d: d.t.value, a: a.t.value, r: r.t.value, epingle: ep.checked, conf: c,
          reeval: re.value === 'date' ? rd.lire() : re.value ? T.local(Date.now() + +re.value * 36e5) : '' }));
        U.toast('Transmission enregistrée.');
        // Les deux demandés : le bon s'ouvre une fois le soin enregistré ou abandonné
        var suite = { id: id, cible: x ? x.libelle : lb }, donnees = d.t.value, reserve = conf.d.lire(), versBon = function () { if (bon.checked) demanderBon(f, suite, reserve.pole || reserve.tiers ? '' : donnees); };
        setTimeout(function () { if (soin.checked) Promise.resolve(proposerSoin(f, suite)).then(versBon); else versBon(); }, 0);
      } }], { large: true, focus: init.cible ? d.t : cible.sel });
  }
  function ouvert(id) { return s().ouvert(id); }
  function peutProposerSoin(f) {
    try { return SIC.modules.peutProposer('transmissions', 'prescriptions.soin', cfg(), ouvert) && SIC.prescriptions.fonctionActive(cfg()) && RX.ouverture(f.service) === 'ouvert' && SIC.prescriptions.peutPrescrire(RX.rolesDans(f.service), cfg()) && RX.acces(f).ok; } catch (e) { return false; }
  }
  function proposerSoin(f, t) { try { return SIC.modules.proposer('transmissions', 'prescriptions.soin', { patient: f.id, transmission: t.id, cible: t.cible }, cfg(), ouvert); } catch (e) { U.alerte(e.message); } }
  function peutDemanderBon(f) { try { return SIC.modules.peutProposer('transmissions', 'observations.bon', cfg(), ouvert) && U.observations.peutEmettre(f); } catch (e) { return false; } }
  function demanderBon(f, t, texte) { try { SIC.modules.proposer('transmissions', 'observations.bon', { patient: f.id, transmission: t.id, cible: t.cible, texte: texte || '' }, cfg(), ouvert); } catch (e) { U.alerte(e.message); } }
  /** Bons somatiques émis depuis la transmission, si l'agent les lit. */
  function bonsDe(t) {
    try { if (!SIC.modules.enService('observations', cfg()) || !SIC.observations.fonctionActive(cfg()) || !s().detientCle('observations') || !SIC.observations.droits.peut(RX.rolesDans(t.service), SIC.observations.LECTURE, cfg())) return []; return SIC.modules.lire('observations.deTransmission', s().etatModule('observations'), { transmissions: [t.id] }) || []; } catch (e) { return []; }
  }
  function modaleSuite(f, t) {
    var r = zone('Résultat observé', '', 3), conf = champConf('Résultat'), quand = RX.champDate('Date et heure', T.local(Date.now()), true), re = T.reevaluation(st(), t, Date.now()), fait = h('input', { type: 'checkbox', checked: true });
    return U.modale('Compléter le résultat — ' + t.cible, h('div', { class: 'pile' }, r.el, quand.el, re ? h('label', { class: 'case' }, fait, h('span', { text: 'La réévaluation prévue le ' + lib(re.heure) + ' est faite' })) : null, h('details', {}, h('summary', { text: 'Confidentialité' }), conf.el, noteConf())),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () { await s().enregistrer('TRANSMISSION_SUITE', Object.assign(surTransmission(f, t), { texte: r.t.value, heure: quand.lire(), conf: conf.lire(), reevaluee: !!re && fait.checked })); U.toast('Résultat ajouté.'); } }], { focus: r.t });
  }
  function modaleRectifier(f, t) {
    var o = T.options(cfg(), f.service), motif = champListe('Motif', T.MOTIFS, '', o.motifRectificatif), txt = zone('Ce qu’il fallait lire', '', 3), info = h('p', { class: 'info', hidden: true, text: 'Erreur de patient : la transmission sera écartée du dossier de ce patient. Elle reste au journal ; refaites-la dans le bon dossier.' });
    motif.sel.addEventListener('change', function () { info.hidden = motif.sel.value !== T.PATIENT; });
    return U.modale('Rectifier — ' + t.cible, h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Le texte d’origine reste lisible ; votre rectificatif s’affiche en dessous, avec votre nom.' }), motif.el, info, txt.el), [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
      await s().enregistrer('TRANSMISSION_RECTIFICATIF', Object.assign(surTransmission(f, t), { motif: motif.lire(), texte: txt.t.value })); U.toast('Rectificatif enregistré.');
    } }]);
  }
  async function changer(type, d) { try { await s().enregistrer(type, d); U.rendreContenu(); } catch (e) { U.alerte(e.message); } }

  // ------------------------------------------------------------ Une transmission
  /** `o` : { ecrit, fenetre (lecture dans une fenêtre) }. */
  function carte(f, t, o) {
    var e = st(), clos = T.cloture(e, t), re = T.reevaluation(e, t, Date.now()), nl = nonLue(t), nom = ' : ' + t.cible + ', ' + lib(t.heure), b = function (texte, fn, cl) { return h('button', { class: 'btn petit' + (cl || ''), type: 'button', 'aria-label': texte + nom, onclick: fn }, texte); };
    if (t.ecartee) return h('li', { class: 'tc-carte tc-ecartee', 'data-transmission': t.id }, h('b', { text: lib(t.heure) + ' · Transmission écartée' }), h('span', { text: 'Erreur de patient, signalée par ' + t.rectificatifs.filter(function (x) { return x.motif === T.PATIENT; }).map(function (x) { return RX.auteur(x.par, x.nom) + ' le ' + RX.quand(x.le); })[0] + '. Le contenu reste au journal.' }));
    var lienPlan = !o.fenetre && t.lien && s().ouvert('prescriptions') && RX.ouverture(f.service) !== 'ferme', cr = T.confRectificatif(t);
    return h('li', { class: 'tc-carte' + (clos ? ' tc-close' : '') + (t.epingle ? ' tc-epinglee' : '') + (nl ? ' tc-nonlue' : ''), 'data-transmission': t.id },
      h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: t.cible }), h('span', { text: lib(t.heure) + ' · ' + RX.auteur(t.par, t.nom) }), nl ? h('span', { class: 'badge iso', text: 'Non lue' }) : null, clos ? h('span', { class: 'badge', text: 'Cible close le ' + RX.quand(clos.le) }) : null, t.epingle ? h('span', { class: 'badge warn', text: 'Épinglée' }) : null,
        re ? h('span', { class: 'badge ' + (re.retard ? 'bad' : 'warn'), text: (re.retard ? 'Réévaluation en retard, prévue le ' : 'À réévaluer le ') + lib(re.heure) }) : null),
      t.lien ? h('div', { class: 'tc-lien' }, h('b', { text: 'Donnée liée : ' }), t.lien.libelle + ' ', lienPlan ? b('Voir le plan de soins', function () { RX.choix.patient = f.id; U.ouvrirFenetre('prescriptions', 'plan'); }) : null) : null,
      colonnes(t),
      t.rectificatifs.map(function (x) { return h('div', { class: 'rx-attention' }, h('b', { text: 'Rectificatif' + (x.motif ? ' (' + x.motif + ')' : '') + ', ' + RX.auteur(x.par, x.nom) + ' le ' + RX.quand(x.le) + ' : ' }), contenu(x.texte, cr, x)); }),
      h('div', { class: 'rx-actions tc-actions' }, nl && !s().apercu && !o.fenetre ? b('Marquer comme lue', function () { marquerLues([t]); }) : null, o.ecrit ? [b('Compléter le résultat', function () { modaleSuite(f, t); }, re ? ' primaire' : ''),
        peutProposerSoin(f) ? b('Ajouter un soin au plan', function () { proposerSoin(f, t); }) : null,
        peutDemanderBon(f) ? b('Demander un examen somatique', function () { demanderBon(f, t, t.conf.d ? '' : t.d); }) : null,
        b(t.epingle ? 'Retirer l’épingle' : 'Épingler', function () { changer('TRANSMISSION_EPINGLE', Object.assign(surTransmission(f, t), { epingle: !t.epingle })); }),
        b('Rectifier', function () { modaleRectifier(f, t); }),
        clos ? b('Rouvrir la cible', function () { changer('TRANSMISSION_CIBLE', Object.assign(surTransmission(f, t), { cible: t.cible, etat: 'ouverte' })); }) : b('Clore la cible', async function () { if (await U.confirmer('Clore la cible « ' + t.cible + ' » pour ce patient ? Toutes ses transmissions sur cette cible sont concernées ; elle se rouvre à tout moment.')) changer('TRANSMISSION_CIBLE', Object.assign(surTransmission(f, t), { cible: t.cible, etat: 'close' })); })] : null));
  }
  /** Fil rangé par jour et par équipe. */
  function fil(l, o, rendre) {
    var res = [], ul = null, prec = '';
    l.forEach(function (t) {
      var e = T.equipe(t.heure, o), k = e.jour + e.code;
      if (k !== prec) { prec = k; ul = h('ul', { class: 'tc-fil' }); res.push(h('section', {}, h('h3', { class: 'tc-equipe', text: jour(e.jour) + ', ' + e.libelle.toLowerCase() }), ul)); }
      ul.appendChild(rendre(t));
    });
    return res;
  }
  function jour(j) { var n = T.local(Date.now()).slice(0, 10), x = new Date(j + 'T12:00'), h1 = T.local(Date.now() - 864e5).slice(0, 10); return (j === n ? 'Aujourd’hui' : j === h1 ? 'Hier' : x.toLocaleDateString('fr-FR', { weekday: 'long' }).replace(/^./, function (c) { return c.toUpperCase(); })) + ' ' + j.slice(8, 10) + '/' + j.slice(5, 7); }
  function filtrer(l, o) {
    var de = vue.periode === 'releve' ? T.depuisReleve(Date.now(), o) : vue.periode ? T.local(Date.now() - +vue.periode * 864e5) : '';
    // Une transmission complétée pendant la période y figure aussi ; une non lue n'est jamais cachée par la période
    return l.filter(function (t) { return !de || t.heure >= de || t.suites.some(function (x) { return x.heure >= de; }) || nonLue(t); }).filter(function (t) { return !vue.equipe || T.equipe(t.heure, o).code === vue.equipe; })
      .filter(function (t) { return !vue.nonLues || nonLue(t); }).filter(function (t) { return !vue.ouvertes || !T.cloture(st(), t); }).filter(function (t) { return !vue.q.trim() || rechercher(t, vue.q); });
  }
  function select(libelle, cle, valeurs) { return h('label', {}, libelle, h('select', { onchange: function (e) { vue[cle] = e.target.value; U.rendreContenu(); } }, valeurs.map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === vue[cle] }); }))); }
  function coche(libelle, cle) { return h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: vue[cle], onchange: function (e) { vue[cle] = e.target.checked; U.rendreContenu(); } }), h('span', { text: libelle })); }
  function outils() {
    var q = h('input', { type: 'search', value: vue.q, 'aria-label': 'Rechercher dans les transmissions', placeholder: 'Rechercher', onchange: function () { vue.q = q.value; U.rendreContenu(); } });
    return h('div', { class: 'tc-outils' }, select('Période', 'periode', [['releve', 'Depuis la dernière relève'], ['3', '3 derniers jours'], ['7', '7 derniers jours'], ['', 'Tout le séjour']]), select('Équipe', 'equipe', [['', 'Toutes']].concat(T.EQUIPES.map(function (e) { return [e.code, e.libelle]; }))), coche('Non lues', 'nonLues'), coche('Cibles ouvertes', 'ouvertes'), q);
  }

  // ------------------------------------------------------------ Transmissions d'un patient
  function corps(c) {
    var e = st(), f = c.f, o = T.options(cfg(), f.service), tout = T.dePatient(e, RX.idsDe(f), c.sj.id), cs = T.cibles(e, tout, Date.now()), nl = tout.filter(nonLue), ec = ecrit(f);
    if (vue.cible && !cs.some(function (x) { return x.cle === vue.cible; })) vue.cible = '';
    var l = filtrer(tout.filter(function (t) { return !vue.cible || T.cleCible(t.cible) === vue.cible; }), o), sel = cs.filter(function (x) { return x.cle === vue.cible; })[0];
    function choixCible(cle, titre, detail, x) { return h('li', {}, h('button', { type: 'button', class: 'tc-choix' + (vue.cible === cle ? ' actif' : ''), 'aria-pressed': vue.cible === cle ? 'true' : 'false', onclick: function () { vue.cible = cle; U.rendreContenu(); } }, h('b', { text: titre }), h('small', { text: detail }), x && x.reeval ? h('span', { class: 'badge ' + (x.reeval.retard ? 'bad' : 'warn'), text: x.reeval.retard ? 'réévaluation en retard' : 'à réévaluer' }) : null, x && x.epingle ? h('span', { class: 'badge warn', text: 'épinglée' }) : null)); }
    return h('div', { class: 'tc-dossier' },
      h('nav', { class: 'tc-cibles', 'aria-label': 'Cibles du patient' }, h('ul', {}, choixCible('', 'Toutes les cibles', pluriel(tout.length, 'transmission', 'transmissions') + (nl.length ? ', ' + pluriel(nl.length, 'non lue', 'non lues') : '')),
        cs.map(function (x) { var n = x.l.filter(nonLue).length; return choixCible(x.cle, x.cible, (x.close ? 'close' : 'ouverte') + ', ' + x.l.length + (n ? ', ' + pluriel(n, 'non lue', 'non lues') : ''), x); }))),
      h('div', { class: 'pile' }, outils(), h('div', { class: 'en-ligne' }, h('b', { text: sel ? sel.cible : 'Toutes les cibles' }), h('span', { class: 'muted', text: l.length + ' sur ' + (sel ? sel.l.length : tout.length) }), sel && ec ? h('button', { class: 'btn petit', type: 'button', onclick: function () { modaleNouvelle(f, { cible: sel.cible }); } }, 'Nouvelle transmission sur cette cible') : null,
        nl.length && !s().apercu ? h('button', { class: 'btn petit', type: 'button', onclick: function () { marquerLues(nl); } }, 'Tout marquer comme lu') : null),
        l.length ? fil(l, o, function (t) { return carte(f, t, { ecrit: ec }); }) : h('p', { class: 'muted', text: tout.length ? 'Aucune transmission pour ces filtres.' : 'Aucune transmission pour ce séjour.' })));
  }
  function vuePatient() {
    return RX.ecranPatient('Transmissions', function (f) { return RX.dossier(f, function () { return ecrit(f) ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleNouvelle(f); } }, 'Nouvelle transmission') : null; }, corps, MOD); }, MOD);
  }

  // ------------------------------------------------------------ Service : à lire, synthèse de relève
  /** Patients présents dont l'agent lit les transmissions, sans bris de glace : [{ f, sj, l }]. */
  function duService() {
    if (!MOD.active() || !s().detientCle('transmissions')) return [];
    var e = st();
    return RX.patients(MOD).filter(function (f) { var a = RX.acces(f, MOD); return a.ok && a.raison !== 'bris'; }).map(function (f) { var sj = RX.sejourEnCours(f); return { f: f, sj: sj, l: T.dePatient(e, RX.idsDe(f), sj.id) }; });
  }
  function titreP(x) { return (x.sj.chambre ? 'Ch. ' + x.sj.chambre + ' · ' : '') + RX.nomP(x.f); }
  function ouvrirPatient(x) { return h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Ouvrir les transmissions de ' + RX.nomP(x.f), onclick: function () { RX.choix.patient = x.f.id; vue.cible = ''; U.ouvrirFenetre('transmissions', 'patient'); } }, 'Ouvrir'); }
  function desactive() { return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' }); }
  /** Module réservé aux incidents dans tous les services affichés (module Secours). */
  function enAttente() { var svs = s().mesServices().filter(function (x) { return !U.App.service || x === U.App.service; }); return svs.length && svs.every(function (x) { return ouverture(x) === 'ferme'; }) ? h('p', { class: 'info', text: 'Dans ce service, « Transmissions » ne s’ouvre que pendant un incident du DPI.' }) : null; }
  function vueService() {
    if (!MOD.active()) return desactive();
    if (enAttente()) return enAttente();
    var ps = duService(), aLire = vue.service === 'lire', n = 0, toutes = [];
    var blocs = ps.map(function (x) {
      var o = T.options(cfg(), x.f.service), de = T.depuisReleve(Date.now(), o), l = x.l.filter(function (t) { return aLire ? nonLue(t) : t.heure >= de || t.suites.some(function (y) { return y.heure >= de; }); });
      n += l.length; toutes = toutes.concat(l.filter(nonLue));
      return l.length ? h('section', { class: 'rx-categorie' }, h('div', { class: 'rx-tete' }, h('h2', { text: titreP(x) + ' (' + l.length + ')' }), ouvrirPatient(x)), h('ul', { class: 'tc-fil' }, l.map(function (t) { return carte(x.f, t, { ecrit: ecrit(x.f) }); }))) : null;
    });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Transmissions du service' }), h('div', { class: 'segment', role: 'group', 'aria-label': 'Transmissions affichées' }, [['lire', 'Non lues'], ['releve', 'Depuis la dernière relève']].map(function (x) { return h('button', { type: 'button', class: 'segment-choix' + (vue.service === x[0] ? ' actif' : ''), 'aria-pressed': vue.service === x[0] ? 'true' : 'false', onclick: function () { vue.service = x[0]; U.rendreContenu(); } }, x[1]); })),
      toutes.length && !s().apercu ? h('button', { class: 'btn', type: 'button', onclick: function () { marquerLues(toutes); } }, 'Tout marquer comme lu') : null),
      n ? blocs : h('p', { class: 'info', text: aLire ? 'Aucune transmission non lue pour les patients du service.' : 'Aucune transmission depuis la dernière relève.' }));
  }
  function vueReleve() {
    if (!MOD.active()) return desactive();
    if (enAttente()) return enAttente();
    var e = st(), t = Date.now(), ps = duService().map(function (x) { return { x: x, cs: T.cibles(e, x.l, t).filter(function (c) { return !c.close; }) }; }), sans = ps.filter(function (p) { return !p.cs.length; });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Synthèse de relève' }), h('button', { class: 'btn', type: 'button', onclick: U.imprimerPage }, 'Imprimer')),
      h('p', { class: 'muted', text: 'Cibles ouvertes de chaque patient, les épinglées d’abord : dernière transmission et réévaluation à faire. Établie le ' + lib(T.local(t)) + '.' }),
      ps.filter(function (p) { return p.cs.length; }).map(function (p) {
        return h('section', { class: 'rx-categorie tc-synthese' }, h('div', { class: 'rx-tete' }, h('h2', { text: titreP(p.x) }), ouvrirPatient(p.x)), h('ul', { class: 'tc-fil' }, p.cs.map(function (c) {
          // Épinglée : c'est elle qu'il faut transmettre, même si une autre a suivi
          var y = c.l[0], ep = c.l.filter(function (z) { return z.epingle && z !== y; });
          return h('li', { class: 'tc-carte' + (c.epingle ? ' tc-epinglee' : '') }, h('div', { class: 'rx-tete' }, h('b', { class: 'tc-cible', text: c.cible }), h('span', { text: lib(y.heure) + ' · ' + RX.auteur(y.par, y.nom) }), c.epingle ? h('span', { class: 'badge warn', text: 'Épinglée' }) : null, c.reeval ? h('span', { class: 'badge ' + (c.reeval.retard ? 'bad' : 'warn'), text: (c.reeval.retard ? 'Réévaluation en retard, prévue le ' : 'À réévaluer le ') + lib(c.reeval.heure) }) : null),
            [y].concat(ep).map(function (z, i) { return h('div', {}, i ? h('small', { class: 'muted', text: 'Épinglée du ' + lib(z.heure) + ', ' + RX.auteur(z.par, z.nom) }) : null, colonnes(z), z.rectificatifs.map(function (r) { return h('div', { class: 'rx-attention' }, h('b', { text: 'Rectificatif : ' }), contenu(r.texte, T.confRectificatif(z), r)); })); }));
        })));
      }), sans.length ? h('p', { text: 'Sans cible ouverte : ' + sans.map(function (p) { return titreP(p.x); }).join(' ; ') + '.' }) : null,
      ps.length ? null : h('p', { class: 'muted', text: 'Aucun patient hospitalisé dans ces services.' }));
  }

  // ------------------------------------------------------------ Repères et bouton du plan de soins
  /** Transmissions du patient reliées au plan ; `origine` : celle d'où vient le soin. */
  function liens(f, test, origine) {
    if (!lit(f)) return [];
    var ids = RX.idsDe(f), l = T.liens(st(), { patients: ids }), r = l.filter(test), t = origine && st().transmissions[origine];
    if (t && !t.ecartee && ids.indexOf(t.patientId) >= 0 && !r.some(function (x) { return x.id === origine; })) r.push({ id: t.id, cible: t.cible, heure: t.heure });
    return r;
  }
  function modaleLire(f, l) { return U.modale('Transmissions ciblées — ' + RX.nomP(f), h('ul', { class: 'tc-fil' }, l.map(function (x) { return carte(f, st().transmissions[x.id], { ecrit: false, fenetre: true }); })), [{ texte: 'Fermer' }], { large: true }); }
  /** Transmission d'où vient un bon somatique (0.139.0), avec ses restrictions ; null si l'agent ne la lit pas. */
  function origine(f, id) {
    var t = lit(f) && st().transmissions[id];
    if (!t || t.ecartee || RX.idsDe(f).indexOf(t.patientId) < 0) return null;
    return h('details', { class: 'tc-origine' }, h('summary', { text: 'Transmission d’origine : ' + t.cible + ', ' + lib(t.heure) + ', ' + RX.auteur(t.par, t.nom) }), colonnes(t), t.rectificatifs.map(function (x) { return h('div', { class: 'rx-attention' }, h('b', { text: 'Rectificatif : ' }), contenu(x.texte, T.confRectificatif(t), x)); }));
  }
  /** Boutons « Transmission : Douleur, 22/12 à 14:00 ». */
  function reperes(f, test, origine) {
    var l = liens(f, test, origine);
    return l.length ? h('div', { class: 'en-ligne tc-reperes' }, l.map(function (x) { return h('button', { class: 'btn petit', type: 'button', onclick: function () { modaleLire(f, [x]); } }, 'Transmission : ' + x.cible + ', ' + lib(x.heure)); })) : null;
  }
  /** Repère court « T » sur la ligne du plan. */
  function repere(f, test, origine) {
    var l = liens(f, test, origine);
    return l.length ? h('button', { class: 'tc-repere', type: 'button', title: pluriel(l.length, 'transmission ciblée', 'transmissions ciblées') + ' : ' + l.map(function (x) { return x.cible; }).join(', '), 'aria-label': pluriel(l.length, 'transmission ciblée', 'transmissions ciblées') + ' : ' + l.map(function (x) { return x.cible; }).join(', '), onclick: function () { modaleLire(f, l); } }, 'T' + (l.length > 1 ? l.length : '')) : null;
  }
  /** Bouton « Transmission ciblée… » d'un élément du plan : `lien` { type, element, rx, libelle }. */
  function boutonLien(f, lien, petit) {
    if (!ecrit(f)) return null;
    return h('button', { class: 'btn petit tc-bouton', type: 'button', 'aria-label': 'Transmission ciblée sur : ' + lien.libelle, onclick: function (e) {
      var d = e.target.closest('dialog'); if (d) d.querySelector('.tete button').click();
      setTimeout(function () { try { SIC.modules.proposer('prescriptions', 'transmissions.nouvelle', Object.assign({ patient: f.id }, lien), cfg(), ouvert); } catch (x) { U.alerte(x.message); } }, 0);
    } }, petit ? 'Transmission…' : 'Transmission ciblée…');
  }

  // ------------------------------------------------------------ Barre et « Aujourd'hui »
  var memo = { cle: '', r: [] };
  /** Réévaluations en retard des patients du service, pour les agents qui écrivent. */
  function retards() {
    try {
      var e = st(), cle = [s().utilisateur.id, Math.floor(Date.now() / 60000), U.App.service, s().evts.length].join('|');
      if (memo.cle !== cle || memo.e !== e) { var r = []; duService().forEach(function (x) { if (ecrit(x.f)) x.l.forEach(function (t) { var y = T.reevaluation(e, t, Date.now()); if (y && y.retard) r.push({ x: x, t: t, re: y }); }); }); memo = { cle: cle, e: e, r: r }; }
      return memo.r;
    } catch (x) { return []; }
  }
  function informations() {
    var l = retards(), r = [], n = 0;
    if (l.length) r.push({ id: 'tc-r-' + l.map(function (y) { return y.t.id; }).join(',').slice(0, 300), niveau: 'warn', titre: 'Réévaluations en retard : ' + l.length, detail: l.slice(0, 6).map(function (y) { return RX.nomP(y.x.f) + ', ' + y.t.cible + ' (' + lib(y.re.heure) + ')'; }).join(' ; '), ouvrir: function () { U.ouvrirFenetre('transmissions', 'releve'); } });
    try { duService().forEach(function (x) { n += x.l.filter(nonLue).length; }); } catch (e) { n = 0; }
    if (n) r.push({ id: 'tc-n-' + n, niveau: 'info', titre: 'Transmissions non lues : ' + n, detail: 'Patients de vos services.', ouvrir: function () { vue.service = 'lire'; U.ouvrirFenetre('transmissions', 'service'); } });
    return r;
  }

  // ------------------------------------------------------------ Réglages (administrateur : établissement et services ; cadre : ses services)
  var portee = null;
  function panneauReglages() {
    var svs = (admin() ? ['*'] : []).concat(s().mesServices());
    if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Transmissions' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var brut = (cfg().transmissions || {})[portee], o = T.options(cfg(), portee), cibles = h('textarea', { rows: 12 }), debuts = {}, jours = h('input', { type: 'number', min: 1, max: 60, value: o.jours }), motif = h('input', { type: 'checkbox', checked: o.motifRectificatif });
    cibles.value = o.cibles.map(function (c) { return (c.code ? c.code + ' ; ' : '') + c.libelle; }).join('\n');
    T.EQUIPES.forEach(function (e) { debuts[e.code] = h('input', { type: 'time', value: o.debuts[e.code] }); });
    async function ecrire(v) { var x = Object.assign({}, cfg().transmissions); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['transmissions', x]]); U.toast('Réglage enregistré.'); } catch (e) { U.alerte(e.message); } }
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Transmissions' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      portee !== '*' ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('label', {}, 'Cibles proposées (une par ligne : « code ; libellé », code facultatif ; « Autre » est toujours ajouté)', cibles),
      h('div', { class: 'grille-2' }, T.EQUIPES.map(function (e) { return h('label', {}, e.libelle + ' : début', debuts[e.code]); }), h('label', {}, 'Une transmission reste signalée « non lue » pendant (jours)', jours)),
      h('label', { class: 'case' }, motif, h('span', { text: 'Motif obligatoire pour un rectificatif' })),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var l = T.lireCibles(cibles.value.split('\n').map(function (x) { var i = x.indexOf(';'); return i < 0 ? { libelle: x } : { code: x.slice(0, i), libelle: x.slice(i + 1) }; })), d = {};
        T.EQUIPES.forEach(function (e) { d[e.code] = debuts[e.code].value; });
        if (!l.length) { U.alerte('Indiquez au moins une cible.'); return; }
        if (!(d.matin && d.matin < d.apresmidi && d.apresmidi < d.nuit)) { U.alerte('Les débuts d’équipe se suivent : matin, après-midi, nuit.'); return; }
        if (!jours.checkValidity() || !jours.value) { U.alerte('Durée : de 1 à 60 jours.'); return; }
        ecrire({ cibles: l, debuts: d, jours: +jours.value, motifRectificatif: motif.checked });
      } }, 'Enregistrer'), brut ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(null); } }, portee === '*' ? 'Reprendre les réglages proposés' : 'Revenir aux réglages de l’établissement') : null));
  }

  // ------------------------------------------------------------ Droit d'accès et journal
  function droitAcces(etat, pt) {
    var TIERS = '[information concernant un tiers, non communiquée]', fr = function (v) { return lib(v); };
    // Écartée pour erreur de patient : elle concerne quelqu'un d'autre, elle n'est pas communiquée
    return T.dePatient(etat, pt.id).filter(function (t) { return !t.ecartee; }).map(function (t) {
      function v(k) { return t[k] ? (t.conf[k] && t.conf[k].tiers ? TIERS : t[k]) : ''; }
      return { libelle: 'Transmission du ' + fr(t.heure) + ' : ' + t.cible, entete: ['Date', 'Cible', 'Donnée liée', 'Données', 'Actions', 'Résultats', 'Rectificatifs'],
        cellules: [t.heure.replace('T', ' '), t.cible, t.lien ? t.lien.libelle : '', v('d'), v('a'), [v('r')].concat(t.suites.map(function (x) { return fr(x.heure) + ' : ' + (x.conf && x.conf.tiers ? TIERS : x.texte); })).filter(Boolean).join(' | '), t.rectificatifs.map(function (x) { return T.confRectificatif(t).tiers ? TIERS : (x.motif ? x.motif + ' : ' : '') + x.texte; }).join(' | ')] };
    });
  }
  var LIB = { TRANSMISSION: 'Transmission ciblée', TRANSMISSION_SUITE: 'Transmission complétée', TRANSMISSION_RECTIFICATIF: 'Transmission rectifiée', TRANSMISSION_CIBLE: 'Cible close ou rouverte', TRANSMISSION_EPINGLE: 'Transmission épinglée' };
  SIC.modules.completerInterface('transmissions', {
    vues: { patient: vuePatient, service: vueService, releve: vueReleve },
    pastille: function () { return retards().length; }, informations: informations,
    // Actions croisées (0.136.0) : transmission sur un élément du plan de soins, complétée et signée par l'agent
    formulaires: { 'transmissions.nouvelle': function (v) {
      var f = RX.fiches()[v.patient];
      if (!f || !RX.sejourEnCours(f) || !ecrit(f)) throw new Error('Vous ne pouvez pas écrire de transmission pour ce patient.');
      modaleNouvelle(f, { cible: v.cible || '', lien: v.element ? { type: v.type, id: v.element, rx: v.rx || '', libelle: v.libelle || '' } : null });
      return true;
    } },
    admin: { onglets: function () { return [['transmissions-reglages', 'Cibles et relève', [panneauReglages()]]]; }, cadre: function () { return [panneauReglages()]; } },
    droitAcces: droitAcces,
    journal: {
      // Le journal ne montre que la cible : le contenu se lit dans le dossier, avec ses restrictions
      resume: function (e) {
        var d = e.data || {}, f = RX.fiches()[d.patientId], t = st().transmissions[d.id];
        return (f ? RX.nomP(f) : d.patientId) + ' — ' + (d.cible || (t && t.cible) || '') + (e.type === 'TRANSMISSION_CIBLE' ? (d.etat === 'close' ? ' : close' : ' : rouverte') : '') + (e.type === 'TRANSMISSION_RECTIFICATIF' && d.motif ? ' : ' + d.motif : '') + (e.type === 'TRANSMISSION_EPINGLE' && !d.epingle ? ' : épingle retirée' : '');
      },
      action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; }
    }
  });
  U.transmissionsCiblees = { reperes: reperes, repere: repere, boutonLien: boutonLien, origine: origine, champConf: champConf, noteConf: noteConf, champListe: champListe, zone: zone, contenu: contenu, reserves: reserves };
})();
