// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Patients — fenêtre « Liste des patients » (décisions du porteur du 7 novembre 2026) : affichage réglable par
 * l'agent (périmètre, par chambre, tri, recherche, colonnes, couleur selon le mode d'hospitalisation, filtres),
 * affichages enregistrés (les siens, et ceux réglés par l'administrateur pour un service et un métier), réglages dans
 * Administration → Patients. Logique : liste-patients.js. L'onglet « Patients » d'Isocont (statistiques d'isolement et de
 * contention par patient) reste dans la fenêtre d'Isocont.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, L = SIC.listePatients, P = SIC.patients, C = SIC.crypto, MV = SIC.mouvements;
  var CLE_POSTE = 'sic-patients-liste';
  var etat = { vue: null, reglage: null, recherche: '', date: '' };
  try { var memo = JSON.parse(localStorage.getItem(CLE_POSTE) || 'null'); if (memo) { etat.vue = memo.vue || null; etat.reglage = memo.reglage ? L.reglage(memo.reglage) : null; } } catch (e) { /* stockage indisponible */ }
  function retenir() { try { localStorage.setItem(CLE_POSTE, JSON.stringify({ vue: etat.vue, reglage: etat.reglage })); } catch (e) { /* */ } }

  function session() { return U.App.session; }
  function servicesAffiches() { return U.App.service === '*' ? U.services().map(function (x) { return x.code; }) : [U.App.service]; }
  function mesServices() { return session().mesServices(); }
  function opts() { return L.options(U.config()); }
  function vuesDefaut() { return L.vuesPour(U.config(), mesServices(), session().roles()); }
  function vuesPerso() { var p = session().preferences || {}; return Array.isArray(p.vuesPatients) ? p.vuesPatients.filter(function (v) { return v && v.id && v.nom; }) : []; }
  function toutesVues() { return vuesDefaut().map(function (v) { return Object.assign({ perso: false }, v, v.duService ? { nom: U.libService(v.duService) + ' : ' + v.nom } : {}); }).concat(vuesPerso().map(function (v) { return { id: v.id, nom: v.nom, reglage: L.reglage(v.reglage), perso: true }; })); }
  function reglageCourant() {
    if (etat.reglage) return etat.reglage;
    var v = toutesVues().filter(function (x) { return x.id === etat.vue; })[0] || toutesVues()[0];
    etat.vue = v ? v.id : null;
    etat.reglage = v ? L.reglage(v.reglage) : L.reglage(L.REGLAGE_DEFAUT);
    return etat.reglage;
  }
  function changer(f) { var r = JSON.parse(JSON.stringify(reglageCourant())); f(r); etat.reglage = L.reglage(r); retenir(); U.rendreContenu(); }
  /** Colonnes du module Suivi médical : lues à la volée (fourniture suivi.patient) si l'agent en détient la clé. */
  /** Nom actuel d'un médecin (un ancien nom saisi dans la fiche suit le médecin). */
  function nomMed(n, id) { return (n || id) && SIC.medecins ? SIC.medecins.resoudre(U.config(), n, id) : (n || ''); }
  function suiviLisible() { var s = session(); return !!(s.ouvert && s.ouvert('suivi')) && !!s.etatModule('suivi'); }
  function isocontLisible() { var s = session(); return !!(s.ouvert && s.ouvert('isocont')) && !!U.st() && !!U.st().mesures; }
  /** Données complémentaires de la fiche visibles par l'agent (tous ses services), en colonnes « c:<id> ». */
  function colonnesComplements() {
    var roles = session().roles();
    // Données ajoutées des patients (fiche et autres modules, 0.18.0) que l'agent peut lire ; les calculs sont dans la Vue d'ensemble
    return SIC.champs.definitions(U.config(), { entite: 'patient' }).filter(function (c) { return c.type !== 'formule' && U.champs.lisible(c); }).map(function (c) { return { code: 'c:' + c.id, libelle: c.libelle, champ: c }; });
  }
  function toutesColonnes() { return L.COLONNES.concat(colonnesComplements()); }
  /** Colonne lisible par l'agent : clé du module qui la fournit ; mode d'hospitalisation en psychiatrie seulement. */
  function proposable(c) { return (!c.isocont || isocontLisible()) && (!c.suivi || suiviLisible()) && (!c.clinique || !!(U.clinique && U.clinique.disponible && U.clinique.disponible())) && (c.code !== 'mode' || servicesAffiches().some(function (sv) { return U.fichePatient.psychiatrie(sv); })); }
  function colonnesVisibles(r) { return toutesColonnes().filter(function (c) { return r.colonnes.indexOf(c.code) >= 0 && proposable(c); }).sort(function (a, b) { return r.colonnes.indexOf(a.code) - r.colonnes.indexOf(b.code); }); }
  function libColonne(code, service) {
    if (code === 'medecin1' || code === 'medecin2') return P.optionsFiche(U.config(), service || (U.App.service !== '*' ? U.App.service : (mesServices()[0] || '')))[code];
    return (toutesColonnes().filter(function (c) { return c.code === code; })[0] || {}).libelle || code;
  }
  /** Titre d'une colonne dans un affichage : celui choisi par l'agent ou le service, sinon celui d'origine. */
  function titreColonne(code, r) { return ((r && r.libelles) || {})[code] || libColonne(code); }
  // ------------------------------------------------------------ Situation (0.138.0)
  function mesuresParPatient(services) {
    var m = {}; if (!isocontLisible()) return m;
    services.forEach(function (sv) { try { U.chambres.mesures(sv).forEach(function (x) { if (x.csi) m[x.patientId] = x; }); } catch (e) { /* sans la clé */ } });
    return m;
  }
  function jjh(v) { return v ? v.slice(8, 10) + '/' + v.slice(5, 7) + ' à ' + v.slice(11, 16) : ''; }
  /** Situation en clair ; `ctx` : { mesures, passe } (à une date passée, seulement ce que disent les mouvements). */
  function situationDe(l, ctx) {
    if (l.situation !== 'hospitalise') return 'Sorti(e)';
    var sj = l.sejour, m = ctx.mesures[l.p.id];
    if (!sj) return '';
    if (m) return U.lieu(m.lieu || 'CSI');
    if (sj.permission) return 'En permission' + (sj.permission.retourPrevu ? ', retour prévu le ' + jjh(sj.permission.retourPrevu) : '');
    if (sj.placement) return sj.placement.piece;
    if (!sj.chambre) return ctx.passe ? 'Sans chambre' : 'À installer';
    return 'Présent(e)';
  }
  function motifDe(l) { return !l.sejour ? '' : U.clinique && U.clinique.motif ? U.clinique.motif(l.p, l.sejour.id) : undefined; }
  function contexteTri(ctx) { return { nomMedecin: nomMed, motif: motifDe, situation: function (l) { return situationDe(l, ctx); } }; }
  function dateFr(iso) { return iso ? String(iso).split('-').reverse().join('/') : '—'; }
  function teinter(el, c) { if (c) el.style.setProperty('--c', c); return el; }

  // ------------------------------------------------------------ Cellules
  function cellule(code, l, maintenant, ctx) {
    ctx = ctx || { mesures: {}, cols: [] };
    var p = l.p, M = SIC.model;
    if (/^c:/.test(code)) { var cc = colonnesComplements().filter(function (c) { return c.code === code; })[0]; var v = cc ? U.champs.valeurDe(cc.champ, 'patient', p.id, p) : undefined; return h('td', { text: cc && v !== undefined ? SIC.champs.lib(cc.champ, v) || '—' : '—' }); }
    switch (code) {
      case 'patient': return h('td', { class: 'patient' }, h('b', { text: U.libPatient(p, { court: true }) }), U.badgesIdentite(p, l.homonymes),
        l.situation === 'recent' ? h('span', { class: 'badge', text: 'sorti(e) le ' + dateFr(l.sortie) }) : (l.situation === 'sorti' ? h('span', { class: 'badge', text: 'sorti(e)' }) : null));
      case 'nom': return h('td', { class: 'patient' }, h('b', { text: p.nom || '?' }), p.nomNaissance && p.nomNaissance !== p.nom ? h('small', { class: 'muted', text: ' né(e) ' + p.nomNaissance }) : null, ctx.sansPatient ? U.badgesIdentite(p, l.homonymes) : null,
        ctx.sansPatient && l.situation === 'recent' ? h('span', { class: 'badge', text: 'sorti(e) le ' + dateFr(l.sortie) }) : null);
      case 'prenom': return h('td', { text: p.prenomUtilise || p.prenom || '—' });
      case 'age': return h('td', { class: 'nowrap', text: l.age === null ? '—' : l.age + ' ans' });
      case 'jours': return h('td', { class: 'nowrap', text: l.jours === null ? '—' : 'J' + l.jours });
      case 'motif': var mo = motifDe(l); return h('td', { class: 'cl-court', text: mo === undefined ? 'accès restreint' : mo || '—' });
      case 'situation': return h('td', { text: situationDe(l, ctx) || '—' });
      case 'modeSortie': return h('td', { text: [l.modeSortie, l.destination].filter(Boolean).join(', ') || '—' });
      case 'ipp': return h('td', { class: 'nowrap', text: p.ipp || '—' });
      case 'naissance': return h('td', { class: 'nowrap', text: p.naissance ? dateFr(p.naissance) + (l.age !== null && !ctx.avecAge ? ' (' + l.age + ' ans)' : '') : '—' });
      case 'sexe': return h('td', { text: P.SEXES[p.sexe] || '—' });
      case 'service': return h('td', { text: l.service ? U.libService(l.service) : '—' });
      case 'chambre':
        var mc = l.situation === 'hospitalise' && l.chambre ? ctx.mesures[p.id] : null, lc = l.chambre ? l.chambre + (l.lit ? ' ' + l.lit : '') : '—';
        return h('td', { class: 'nowrap' }, mc ? h('span', { class: 'chambre-gardee', title: 'Chambre gardée pendant la mesure' }, lc + ' → ' + U.lieu(mc.lieu || 'CSI')) : lc, l.sejour && l.sejour.suppose ? h('small', { class: 'muted', text: ' supposée' }) : null);
      case 'entree': return h('td', { class: 'nowrap', text: dateFr(l.entree) });
      case 'sortie': return h('td', { class: 'nowrap', text: dateFr(l.sortie) });
      case 'mode': return h('td', {}, l.mode ? teinter(h('span', { class: 'badge mode-hospi', text: l.mode }), opts().couleursModes[l.mode]) : '—');
      case 'medecin1': return h('td', { text: nomMed(p.medecin1, p.medecin1Id) || '—' });
      case 'medecin2': return h('td', { text: nomMed(p.medecin2, p.medecin2Id) || '—' });
      case 'referents': return h('td', { text: (p.referents || []).map(function (r) { return r.nom; }).join(', ') || '—' });
      case 'psychologue': return h('td', { text: p.psychologue || p.psychologueId ? SIC.psychologues.resoudre(U.config(), p.psychologue, p.psychologueId) : '—' });
      case 'suiviAS': var a = p.suiviAS; return h('td', { text: !a ? '—' : (a.suivi ? 'Oui' + (a.nom ? ' (' + a.nom + ')' : '') : 'Non') });
      case 'protection': return h('td', { text: p.protection || '—' });
      case 'detenu': return h('td', { text: p.detenu ? 'Oui' : '—' });
      case 'mesuresEnCours':
        var ms = M.listeMesures(U.st()).filter(function (m) { return m.patientId === p.id && typeof m.fin !== 'number'; });
        return h('td', {}, ms.length ? ms.map(function (m) { return h('span', { class: 'badge bad', text: m.type + ' depuis ' + U.duree((maintenant - m.debut) / 36e5) }); }) : '—');
      case 'cumuls':
        var c = M.cumulsPatient(U.st(), p.id, maintenant);
        return h('td', { class: 'nowrap' }, h('small', { text: 'Isolement ' + U.duree(c.iso15) }), h('br'), h('small', { text: 'Contention ' + U.duree(c.cont15) }));
      case 'dernierEntretien':
      case 'contratReevalue':
        var sp = SIC.modules.lire('suivi.patient', session().etatModule('suivi'), { patient: p, config: U.config(), maintenant: maintenant });
        var x = sp && (code === 'dernierEntretien' ? sp.entretien : sp.contrat);
        if (!x || l.situation !== 'hospitalise') return h('td', { text: '—' });
        return h('td', { class: 'nowrap' }, x.date ? dateFr(x.date) + ' ' : '', h('span', { class: 'badge ' + (x.retard ? 'bad' : 'ok'), text: x.date ? (x.jours === 0 ? 'aujourd’hui' : x.jours + ' j') : (x.retard ? 'à faire' : 'pas encore') }));
      case 'vigilance':
        var v = M.cumulsPatient(U.st(), p.id, maintenant).niveau;
        return h('td', {}, h('span', { class: 'badge ' + ({ rouge: 'bad', jaune: 'warn', vert: 'ok' })[v], text: v }));
    }
    return h('td', { text: '' });
  }

  // ------------------------------------------------------------ Vue
  function vueListe(maintenant) {
    var r = reglageCourant(), o = opts(), s = session(), peutFiche = s.peut('PATIENT');
    // Liste à une date passée (0.138.0) : reconstituée à partir des mouvements, en lecture seule
    var passe = etat.date ? new Date(etat.date).getTime() : 0; if (!(passe > 0)) passe = 0;
    var cols = colonnesVisibles(r).filter(function (c) { return !passe || L.ACTUELLES.indexOf(c.code) < 0; });
    var ctx = { mesures: passe ? {} : mesuresParPatient(servicesAffiches()), passe: !!passe, sansPatient: !cols.some(function (c) { return c.code === 'patient'; }), avecAge: cols.some(function (c) { return c.code === 'age'; }) };
    var ls = L.lignes(U.st().patients, passe ? Object.assign({}, r, { perimetre: 'hospitalises' }) : r, Object.assign(contexteTri(ctx), { maintenant: passe || maintenant, services: servicesAffiches(), joursRecents: o.joursRecents, recherche: etat.recherche, fichesAu: passe ? MV.fichesAu(U.st().patients, passe) : null }));
    // Choix de l'affichage enregistré
    var vues = toutesVues();
    var selVue = h('select', { 'aria-label': 'Affichage enregistré', onchange: function () {
      var v = vues.filter(function (x) { return x.id === selVue.value; })[0];
      if (!v) return;
      etat.vue = v.id; etat.reglage = L.reglage(v.reglage); retenir(); U.rendreContenu();
    } }, vues.map(function (v) { return h('option', { value: v.id, text: (v.perso ? 'Mon affichage : ' : '') + v.nom, selected: v.id === etat.vue }); }));
    var modifie = (function () { var v = vues.filter(function (x) { return x.id === etat.vue; })[0]; return !v || JSON.stringify(L.reglage(v.reglage)) !== JSON.stringify(r); })();
    var champ = h('input', { type: 'search', placeholder: 'Rechercher (nom, IPP, chambre)', value: etat.recherche, class: 'champ-moyen', 'aria-label': 'Rechercher un patient' });
    champ.addEventListener('input', function () { etat.recherche = champ.value; var pos = champ.selectionStart; U.rendreContenu(); var c = document.querySelector('main input[type=search]'); if (c) { c.focus(); c.setSelectionRange(pos, pos); } });
    function sel(lib, valeurs, actuel, f) {
      var x = h('select', { 'aria-label': lib, onchange: function () { f(x.value); } }, Object.keys(valeurs).map(function (k) { return h('option', { value: k, text: valeurs[k], selected: String(actuel) === k }); }));
      return h('label', { class: 'en-ligne nowrap' }, lib, x);
    }
    var tris = {}; L.TRIS.filter(function (k) { return k === r.tri || proposable(toutesColonnes().filter(function (c) { return c.code === k; })[0]); }).forEach(function (k) { tris[k] = titreColonne(k, r); });
    // Filtres : modes, médecin, référent (soignant ou psychologue)
    var tousPat = Object.keys(U.st().patients).map(function (k) { return U.st().patients[k]; });
    var medecins = {}, referents = {};
    tousPat.forEach(function (p) { [p.medecin1, p.medecin2].forEach(function (m) { if (m) medecins[nomMed(m)] = nomMed(m); }); (p.referents || []).forEach(function (x) { referents[x.nom] = x.nom; }); if (p.psychologue) referents[p.psychologue] = p.psychologue + ' (psychologue)'; });
    var modes = (U.config().modesHospitalisation || []).map(function (m) { return m.code; });
    var casesModes = h('div', { class: 'actions gauche' }, modes.map(function (m) {
      var cb = h('input', { type: 'checkbox', checked: r.filtres.modes.indexOf(m) >= 0, onchange: function () { changer(function (x) { x.filtres.modes = cb.checked ? x.filtres.modes.concat([m]) : x.filtres.modes.filter(function (y) { return y !== m; }); }); } });
      return h('label', { class: 'case' }, cb, teinter(h('span', { class: 'badge mode-hospi', text: m }), o.couleursModes[m]));
    }));
    var filtresC = colonnesComplements().filter(function (c) { return (c.champ.type === 'ouiNon' || c.champ.type === 'liste') && SIC.champs.typeSaisie(c.champ) === 'COMPLEMENT'; }).map(function (c) {
      var vals = { '': 'Tous' };
      if (c.champ.type === 'ouiNon') { vals.oui = 'Oui'; vals.non = 'Non'; } else c.champ.choix.forEach(function (x) { vals[x] = x; });
      vals['(vide)'] = 'Non renseigné';
      return sel(c.libelle, vals, r.filtres.complements[c.champ.id] || '', function (v) { changer(function (x) { if (v) x.filtres.complements[c.champ.id] = v; else delete x.filtres.complements[c.champ.id]; }); });
    });
    var nbFiltres = r.filtres.modes.length + (r.filtres.medecin ? 1 : 0) + (r.filtres.referent ? 1 : 0) + Object.keys(r.filtres.complements).length;
    var filtres = h('details', { class: 'filtres-patients', open: nbFiltres ? true : null }, h('summary', { text: 'Filtres' + (nbFiltres ? ' (' + nbFiltres + ')' : '') }),
      h('div', { class: 'pile' }, h('div', {}, h('small', { class: 'muted', text: 'Mode d’hospitalisation (aucune case : tous)' }), casesModes),
        h('div', { class: 'actions gauche' },
          sel('Médecin', Object.assign({ '': 'Tous' }, medecins), r.filtres.medecin, function (v) { changer(function (x) { x.filtres.medecin = v; }); }),
          sel('Référent', Object.assign({ '': 'Tous' }, referents), r.filtres.referent, function (v) { changer(function (x) { x.filtres.referent = v; }); }),
          filtresC,
          nbFiltres ? h('button', { class: 'btn petit', type: 'button', onclick: function () { changer(function (x) { x.filtres = { modes: [], medecin: '', referent: '', complements: {} }; }); } }, 'Retirer les filtres') : null)));
    // Tableau
    // Identité des patients (ANS-4, 0.102.0) : homonymes parmi les patients hospitalisés affichés (attribut du RNIV)
    var homs = SIC.identite ? SIC.identite.homonymes(ls.filter(function (l) { return l.situation === 'hospitalise'; }).map(function (l) { return l.p; })) : {};
    ls.forEach(function (l) { l.homonymes = homs[l.p.id] || null; });
    var classeCouleur = r.coloration === 'ligne' ? 'colore-ligne' : (r.coloration === 'texte' ? 'colore-texte' : '');
    function ligne(l) {
      var tr = h('tr', { class: (classeCouleur && l.mode ? classeCouleur : '') + (l.situation !== 'hospitalise' ? ' sorti' : '') },
        cols.map(function (c) { return cellule(c.code, l, passe || maintenant, ctx); }),
        h('td', { class: 'actions-ligne' },
          h('button', { class: 'btn petit', title: peutFiche ? 'Voir et corriger la fiche, ses séjours' : 'Voir la fiche (lecture seule)', onclick: function () { U.fichePatient.modale(l.p); } }, 'Fiche'), ' ',
          !passe && s.peut('MODE_HOSPI') && U.fichePatient.psychiatrie(l.p.service) ? h('button', { class: 'btn petit', onclick: function () { U.fichePatient.mode(l.p); } }, 'Mode') : null));
      return classeCouleur && l.mode ? teinter(tr, o.couleursModes[l.mode]) : tr;
    }
    var corps;
    if (r.regroupement === 'chambre') {
      // Chambres indisponibles pendant des travaux (0.22.0) : signalées, même sans patient
      var tv = U.chambresTravaux && !passe ? U.chambresTravaux(servicesAffiches()) : [], groupes = L.parChambre(ls);
      tv.forEach(function (t) { if (!groupes.some(function (g) { return g.chambre === t.chambre; })) groupes.push({ chambre: t.chambre, lignes: [] }); });
      if (tv.length) groupes.sort(function (a, b) { return L.compNaturel ? L.compNaturel(a.chambre, b.chambre) : String(a.chambre).localeCompare(String(b.chambre)); });
      corps = groupes.map(function (g) {
        var t = tv.filter(function (x) { return x.chambre === g.chambre; })[0];
        return [h('tr', { class: 'groupe-chambre' + (t ? ' chambre-travaux' : '') }, h('th', { colspan: cols.length + 1 }, g.chambre ? 'Chambre ' + g.chambre + ' ' : 'Sans chambre indiquée',
          t ? h('span', { class: 'badge warn', text: 'Indisponible : travaux en cours' + (t.lits > 1 ? ' (' + t.lits + ' lits)' : '') }) : null))].concat(g.lignes.map(ligne));
      });
    }
    else corps = ls.map(ligne);
    function entete(c) {
      var triable = L.TRIS.indexOf(c.code) >= 0 && r.regroupement !== 'chambre', actif = r.tri === c.code;
      return h('th', { 'data-col': c.code, 'aria-sort': actif && triable ? (r.sens === 1 ? 'ascending' : 'descending') : null },
        triable ? h('button', { class: 'btn lien tri', type: 'button', title: 'Trier', onclick: function () { changer(function (x) { if (x.tri === c.code) x.sens = -x.sens; else { x.tri = c.code; x.sens = 1; } }); } }, titreColonne(c.code, r) + (actif ? (r.sens === 1 ? ' ▲' : ' ▼') : '')) : titreColonne(c.code, r));
    }
    var tableau = h('table', { class: 'liste-patients entetes-souples' }, h('thead', {}, h('tr', {}, cols.map(entete), h('th'))), h('tbody', {}, corps));
    // Largeur des colonnes (0.20.0) : gardée avec l'affichage en cours ; « Enregistrer cet affichage » la garde pour
    // l'agent, « Reprendre l'affichage en cours » (administration) pour un service et un métier
    tableau._largeurs = { titre: 'avec l’affichage en cours ; enregistrez l’affichage pour la garder', peutRegler: true,
      lire: function () { return r.largeurs || {}; },
      enregistrer: function (col, px) { changer(function (x) { x.largeurs = Object.assign({}, x.largeurs || {}); if (px) x.largeurs[col] = px; else delete x.largeurs[col]; }); return Promise.resolve(); } };
    var quand = h('input', { type: 'datetime-local', value: etat.date, max: U.versSaisie(Date.now()), 'aria-label': 'Liste à une date passée', onchange: function () { var t = new Date(quand.value).getTime(); etat.date = isFinite(t) && t < Date.now() - 60000 ? quand.value : ''; U.rendreContenu(); } });
    return h('div', { class: passe ? 'liste-passee' : null },
      h('div', { class: 'barre' }, h('h1', { text: 'Liste des patients' }),
        !passe && peutFiche && U.identite.creationLibre() ? h('button', { class: 'btn primaire', onclick: function () { U.fichePatient.modale(null); } }, '+ Nouvelle fiche') : null,
        !passe && peutFiche && U.importPatients ? h('button', { class: 'btn', onclick: function () { U.importPatients.ouvrir(); } }, 'Importer la liste du DPI…') : null,
        h('button', { class: 'btn', type: 'button', onclick: function () { modaleSortis(servicesAffiches()); } }, 'Patients sortis…'),
        h('div', { class: 'espace' }), h('label', { class: 'en-ligne nowrap' }, 'Affichage', selVue), champ),
      passe ? h('div', { class: 'info ch-avis-passe' }, h('b', { text: 'Patients présents le ' + dateFr(etat.date.slice(0, 10)) + ' à ' + etat.date.slice(11) }), h('span', { text: ' Chambres et mode d’hospitalisation à cette date ; médecins, référents et données ajoutées d’aujourd’hui. Une chambre « supposée » a été saisie après cette date. ' }), h('button', { class: 'btn petit', type: 'button', onclick: function () { etat.date = ''; U.rendreContenu(); } }, 'Revenir à maintenant')) : null,
      h('div', { class: 'barre reglages-liste' },
        passe ? null : sel('Patients', L.PERIMETRES, r.perimetre, function (v) { changer(function (x) { x.perimetre = v; }); }),
        sel('Présentation', L.REGROUPEMENTS, r.regroupement, function (v) { changer(function (x) { x.regroupement = v; }); }),
        r.regroupement === 'chambre' ? null : h('span', { class: 'en-ligne nowrap' }, sel('Tri', tris, r.tri, function (v) { changer(function (x) { x.tri = v; }); }),
          h('button', { class: 'btn petit', type: 'button', 'aria-label': r.sens === 1 ? 'Ordre croissant (inverser)' : 'Ordre décroissant (inverser)', onclick: function () { changer(function (x) { x.sens = -x.sens; }); } }, r.sens === 1 ? '▲' : '▼')),
        sel('Couleur selon le mode', L.COLORATIONS, r.coloration, function (v) { changer(function (x) { x.coloration = v; }); }),
        h('label', { class: 'en-ligne nowrap' }, 'À la date du', quand),
        h('button', { class: 'btn petit', type: 'button', onclick: modaleColonnes }, 'Colonnes…'),
        h('button', { class: 'btn petit', type: 'button', title: 'Garder ce réglage dans « Mes affichages »', onclick: modaleEnregistrer }, modifie ? 'Enregistrer cet affichage…' : 'Mes affichages…')),
      filtres,
      passe ? null : U.panneauDoublonsIdentite(tousPat.filter(function (p) { return !p.service || servicesAffiches().indexOf(p.service) >= 0; })),
      ls.length ? h('div', { class: 'table-wrap' }, tableau) : h('div', { class: 'panneau vide', text: etat.recherche || nbFiltres ? 'Aucun patient ne correspond à la recherche ou aux filtres.' : 'Aucun patient.' }),
      h('p', { class: 'muted' }, h('small', { text: ls.length + ' patient(s). ' + (r.perimetre === 'recents' && !passe ? 'Sorties récentes : ' + o.joursRecents + ' derniers jours (réglage de l’établissement). ' : '') + 'Une fiche sans séjour connu compte comme hospitalisée. Les statistiques d’isolement et de contention par patient restent dans l’onglet « Patients » du module Isolement et contention.' })));
  }

  // ------------------------------------------------------------ Colonnes et affichages enregistrés
  function modaleColonnes() {
    var r = reglageCourant(), titres = Object.assign({}, r.libelles);
    var ordre = r.colonnes.slice().concat(toutesColonnes().map(function (c) { return c.code; }).filter(function (c) { return r.colonnes.indexOf(c) < 0; }));
    var coches = {}; r.colonnes.forEach(function (c) { coches[c] = true; });
    var zone = h('div', { class: 'pile' });
    function dessiner() {
      U.vider(zone);
      ordre.forEach(function (code, i) {
        var c = toutesColonnes().filter(function (x) { return x.code === code; })[0];
        if (!c || !proposable(c)) return;
        var cb = h('input', { type: 'checkbox', checked: !!coches[code], onchange: function () { coches[code] = cb.checked; } });
        var titre = h('input', { type: 'text', maxlength: 40, value: titres[code] || '', placeholder: libColonne(code), class: 'champ-moyen', 'aria-label': 'Titre de la colonne ' + libColonne(code), oninput: function () { titres[code] = titre.value; } });
        zone.appendChild(h('div', { class: 'agenda-point' }, h('label', { class: 'case' }, cb, h('span', { text: libColonne(code) + (c.isocont ? ' (module Isolement et contention)' : '') + (c.suivi ? ' (module Suivi médical)' : '') + (c.clinique ? ' (module Données cliniques)' : '') })), titre,
          h('button', { class: 'btn petit', type: 'button', disabled: i === 0, title: 'Monter', 'aria-label': 'Monter ' + c.libelle, onclick: function () { ordre.splice(i - 1, 0, ordre.splice(i, 1)[0]); dessiner(); } }, '▲'),
          h('button', { class: 'btn petit', type: 'button', disabled: i === ordre.length - 1, title: 'Descendre', 'aria-label': 'Descendre ' + c.libelle, onclick: function () { ordre.splice(i + 1, 0, ordre.splice(i, 1)[0]); dessiner(); } }, '▼')));
      });
    }
    dessiner();
    U.modale('Colonnes affichées', h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Cochez les colonnes à afficher, réglez leur ordre et, si besoin, écrivez un autre titre. La colonne « Patient » ou la colonne « Nom » reste affichée. Le réglage s’applique à l’affichage en cours ; enregistrez-le pour le retrouver.' }), zone), [
      { texte: 'Annuler' },
      { texte: 'Appliquer', classe: 'primaire', action: function () {
        if (!coches.patient && !coches.nom) throw new Error('Gardez la colonne « Patient » ou la colonne « Nom ».');
        changer(function (x) { x.colonnes = ordre.filter(function (c) { return coches[c]; }); x.libelles = titres; });
      } }]);
  }
  function servicesReglables() {
    var s = session(), roles = s.roles(); if (s.apercu) return [];
    return roles.indexOf('ADMIN') >= 0 ? U.tousServices() : roles.indexOf('CADRE') >= 0 ? U.tousServices().filter(function (x) { return mesServices().indexOf(x.code) >= 0; }) : [];
  }
  // ------------------------------------------------------------ Patients sortis (0.138.0)
  var sortis = { periode: '30', du: '', au: '', tri: 'sortie', sens: -1 };
  /** Patients sortis d'une période : date et mode de sortie, puis les colonnes de l'affichage en cours. */
  function modaleSortis(services) {
    var zone = h('div', { class: 'pile' }), r = reglageCourant(), auj = MV.local(Date.now()).slice(0, 10);
    var cols = ['sortie', 'modeSortie'].concat(colonnesVisibles(r).filter(function (c) { return ['sortie', 'modeSortie', 'situation'].indexOf(c.code) < 0 && !c.isocont && !c.suivi; }).map(function (c) { return c.code; }));
    var ctx = { mesures: {}, sansPatient: cols.indexOf('patient') < 0, avecAge: cols.indexOf('age') >= 0 };
    function jourAu(n) { return MV.local(Date.now() - n * 864e5).slice(0, 10); }
    function dessiner() {
      var dates = sortis.periode === 'dates', de = dates ? sortis.du || jourAu(30) : jourAu(+sortis.periode), a = dates ? sortis.au || auj : auj;
      var maj = function (k) { return function (e) { sortis[k] = e.target.value; dessiner(); }; };
      var ls = de > a ? [] : L.sortis(U.st().patients, de, a, Object.assign(contexteTri(ctx), { services: services, tri: sortis.tri, sens: sortis.sens })), max = 300;
      U.vider(zone);
      zone.appendChild(h('div', { class: 'barre' }, h('label', { class: 'en-ligne nowrap' }, 'Sortis depuis', h('select', { 'aria-label': 'Période de sortie', onchange: maj('periode') }, [['7', '7 jours'], ['15', '15 jours'], ['30', '30 jours'], ['90', '3 mois'], ['365', '12 mois'], ['dates', 'Entre deux dates…']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: sortis.periode === x[0] }); }))),
        dates ? h('span', { class: 'en-ligne' }, 'du', h('input', { type: 'date', value: de, max: auj, 'aria-label': 'Sortis du', onchange: maj('du') }), 'au', h('input', { type: 'date', value: a, max: auj, 'aria-label': 'Sortis au', onchange: maj('au') })) : null));
      if (de > a) zone.appendChild(h('p', { class: 'erreur', text: 'La première date est après la seconde.' }));
      zone.appendChild(ls.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'liste-sortis entetes-souples sans-tri' }, h('thead', {}, h('tr', {}, cols.map(function (c) {
        var actif = sortis.tri === c, lib = titreColonne(c, r) + (actif ? (sortis.sens === -1 ? ' ▼' : ' ▲') : '');
        return h('th', { scope: 'col', 'data-col': c, 'aria-sort': actif ? (sortis.sens === -1 ? 'descending' : 'ascending') : null }, L.TRIS.indexOf(c) >= 0 ? h('button', { class: 'btn lien tri', type: 'button', title: 'Trier', onclick: function () { if (actif) sortis.sens = -sortis.sens; else { sortis.tri = c; sortis.sens = 1; } dessiner(); } }, lib) : lib);
      }), h('th'))), h('tbody', {}, ls.slice(0, max).map(function (l) {
        return h('tr', {}, cols.map(function (c) { return cellule(c, l, Date.now(), ctx); }), h('td', { class: 'actions-ligne' }, h('button', { class: 'btn petit', type: 'button', onclick: function () { var d = zone.closest('dialog'); if (d) d.dispatchEvent(new Event('cancel')); setTimeout(function () { U.fichePatient.modale(l.p); }, 0); } }, 'Fiche')));
      })))) : h('p', { class: 'muted', text: 'Aucun patient sorti sur cette période.' }));
      zone.appendChild(h('p', { class: 'muted' }, h('small', { text: ls.length + ' sortie(s)' + (ls.length > max ? ', les ' + max + ' premières affichées : réduisez la période' : '') + '. Colonnes de l’affichage en cours, avec la chambre, l’unité et la durée du séjour terminé. Un patient sorti deux fois y figure deux fois.' })));
    }
    dessiner();
    U.modale('Patients sortis — ' + services.map(U.libService).join(', '), zone, [{ texte: 'Fermer' }], { large: true });
  }
  U.listePatients = { sortis: modaleSortis };
  function modaleEnregistrer() {
    var s = session(), perso = vuesPerso().slice(), actuelle = perso.filter(function (v) { return v.id === etat.vue; })[0];
    var nom = h('input', { type: 'text', maxlength: 60, value: actuelle ? actuelle.nom : '', placeholder: 'ex. Mes patients, chambres du 2e étage' });
    // Affichages du service (0.138.0) : réglés par le cadre pour ses services, par l'administrateur pour tous
    var reglables = servicesReglables(), duService = JSON.parse(JSON.stringify((U.config().patientsListe || {}).vuesServices || {})), avant = JSON.stringify(duService);
    var pour = reglables.length ? h('select', { 'aria-label': 'Enregistrer l’affichage pour' }, h('option', { value: '', text: 'moi seulement' }), reglables.map(function (x) { return h('option', { value: x.code, text: 'les agents du service ' + x.libelle }); })) : null;
    var liste = h('ul', { class: 'liste-simple' }), listeS = h('ul', { class: 'liste-simple' });
    function dessiner() {
      U.vider(liste); U.vider(listeS);
      reglables.forEach(function (x) { (duService[x.code] || []).forEach(function (v, i) { listeS.appendChild(h('li', {}, h('span', { text: x.libelle + ' : ' + v.nom + ' ' }), h('button', { class: 'btn petit danger', type: 'button', 'aria-label': 'Retirer ' + v.nom + ' (' + x.libelle + ')', onclick: function () { duService[x.code].splice(i, 1); if (!duService[x.code].length) delete duService[x.code]; dessiner(); } }, 'Retirer'))); }); });
      if (!listeS.childNodes.length) listeS.appendChild(h('li', { class: 'muted', text: 'Aucun affichage propre au service.' }));
      if (!perso.length) liste.appendChild(h('li', { class: 'muted', text: 'Aucun affichage enregistré.' }));
      perso.forEach(function (v, i) { liste.appendChild(h('li', {}, h('span', { text: v.nom + ' ' }), h('button', { class: 'btn petit danger', type: 'button', onclick: function () { perso.splice(i, 1); dessiner(); } }, 'Retirer'))); });
    }
    dessiner();
    U.modale('Mes affichages', h('div', { class: 'pile' },
      h('label', {}, 'Enregistrer l’affichage en cours sous le nom', nom), pour ? h('label', {}, 'Pour', pour) : null,
      h('small', { class: 'muted', text: 'Un nom déjà utilisé remplace l’affichage existant. Vos affichages suivent votre compte sur tous les postes ; ceux du service sont réglés par le cadre et proposés en premier à ses agents ; les affichages par défaut le sont par l’administrateur.' }),
      h('b', { text: 'Mes affichages enregistrés' }), liste, reglables.length ? h('b', { text: 'Affichages du service' }) : null, reglables.length ? listeS : null), [
      { texte: 'Fermer' },
      { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var n = nom.value.trim(), sv = pour ? pour.value : '';
        if (sv && !n) throw new Error('Donnez un nom à l’affichage du service.');
        if (n && sv) {
          var l = duService[sv] = duService[sv] || [], deja = l.filter(function (v) { return v.nom.toLowerCase() === n.toLowerCase(); })[0], ids = deja ? deja.id : 's' + C.hex(C.aleatoire(4));
          if (deja) deja.reglage = reglageCourant(); else l.push({ id: ids, nom: n, reglage: reglageCourant() });
          etat.vue = ids;
        } else if (n) {
          var ex = perso.filter(function (v) { return v.nom.toLowerCase() === n.toLowerCase(); })[0];
          var id = ex ? ex.id : 'm' + C.hex(C.aleatoire(4));
          perso = perso.filter(function (v) { return v.id !== id; }).concat([{ id: id, nom: n, reglage: reglageCourant() }]);
          etat.vue = id;
        }
        if (JSON.stringify(duService) !== avant) {
          var v = Object.assign({}, U.config().patientsListe || {}); if (Object.keys(duService).length) v.vuesServices = duService; else delete v.vuesServices;
          await U.enregistrerConfig([['patientsListe', v]]);
        }
        if (JSON.stringify(perso) !== JSON.stringify(vuesPerso())) await s.enregistrerPreference('vuesPatients', perso);
        retenir();
        U.toast('Affichages enregistrés.');
      } }]);
  }

  // ------------------------------------------------------------ Administration → Patients
  function panneauReglages() {
    var o = opts(), cfg = U.config();
    var jours = h('input', { type: 'number', min: 1, max: 90, step: 1, value: o.joursRecents, class: 'champ-court' });
    var modes = (cfg.modesHospitalisation || []).map(function (m) { return m.code; });
    var champsCouleurs = modes.map(function (m) { return { m: m, c: h('input', { type: 'color', value: o.couleursModes[m] || '#545c57', 'aria-label': 'Couleur du mode ' + m }) }; });
    var vues = JSON.parse(JSON.stringify(o.vues));
    var roles = SIC.modules.obtenir('isocont').droits.rolesConfig(cfg).filter(function (r) { return !r.admin; });
    var zone = h('div', { class: 'pile' });
    function dessiner() {
      U.vider(zone);
      vues.forEach(function (v, i) {
        var nom = h('input', { type: 'text', maxlength: 60, value: v.nom, 'aria-label': 'Nom de l’affichage', oninput: function () { v.nom = nom.value; } });
        var cs = U.tousServices().map(function (sv) { var cb = h('input', { type: 'checkbox', checked: v.services.indexOf(sv.code) >= 0, onchange: function () { v.services = cb.checked ? v.services.concat([sv.code]) : v.services.filter(function (x) { return x !== sv.code; }); } }); return h('label', { class: 'case' }, cb, h('span', { text: sv.libelle })); });
        var cr = roles.map(function (r) { var cb = h('input', { type: 'checkbox', checked: v.roles.indexOf(r.code) >= 0, onchange: function () { v.roles = cb.checked ? v.roles.concat([r.code]) : v.roles.filter(function (x) { return x !== r.code; }); } }); return h('label', { class: 'case' }, cb, h('span', { text: r.libelle })); });
        // Réglage de l'affichage modifiable directement (décision du porteur du 8 novembre 2026) : périmètre, présentation,
        // tri, couleur, colonnes cochées et ordonnées ; ou repris de l'affichage en cours
        var rg = v.reglage = L.reglage(v.reglage);
        function choix(lib, valeurs, cle) {
          var x = h('select', { 'aria-label': lib, onchange: function () { rg[cle] = cle === 'sens' ? +x.value : x.value; } }, Object.keys(valeurs).map(function (k) { return h('option', { value: k, text: valeurs[k], selected: String(rg[cle]) === k }); }));
          return h('label', { class: 'en-ligne nowrap' }, lib, x);
        }
        var tris = {}; L.TRIS.forEach(function (k) { tris[k] = libColonne(k); });
        // Toutes les données complémentaires (l'affichage peut servir à d'autres rôles que l'administrateur)
        var colsAdmin = L.COLONNES.concat(SIC.champs.definitions(U.config(), { entite: 'patient' }).filter(function (c) { return c.type !== 'formule'; }).map(function (c) { return { code: 'c:' + c.id, libelle: c.libelle + ' (donnée ajoutée)' }; }));
        var ordre = rg.colonnes.filter(function (c) { return colsAdmin.some(function (y) { return y.code === c; }); }).concat(colsAdmin.map(function (c) { return c.code; }).filter(function (c) { return rg.colonnes.indexOf(c) < 0; }));
        var zoneCols = h('div', { class: 'colonnes-affichage' });
        function dessinerCols() {
          U.vider(zoneCols);
          ordre.forEach(function (code, k) {
            var c = colsAdmin.filter(function (y) { return y.code === code; })[0];
            var cb = h('input', { type: 'checkbox', checked: rg.colonnes.indexOf(code) >= 0, onchange: function () { rg.colonnes = ordre.filter(function (y) { return y === code ? cb.checked : rg.colonnes.indexOf(y) >= 0; }); } });
            zoneCols.appendChild(h('div', { class: 'agenda-point' }, h('label', { class: 'case' }, cb, h('span', { text: (/^c:/.test(code) ? c.libelle : libColonne(code)) + (c.isocont ? ' (Isolement et contention)' : '') + (c.suivi ? ' (Suivi médical)' : '') + (c.clinique ? ' (Données cliniques)' : '') })),
              h('button', { class: 'btn petit', type: 'button', disabled: k === 0, 'aria-label': 'Monter ' + c.libelle, onclick: function () { ordre.splice(k - 1, 0, ordre.splice(k, 1)[0]); rg.colonnes = ordre.filter(function (y) { return rg.colonnes.indexOf(y) >= 0; }); dessinerCols(); } }, '▲'),
              h('button', { class: 'btn petit', type: 'button', disabled: k === ordre.length - 1, 'aria-label': 'Descendre ' + c.libelle, onclick: function () { ordre.splice(k + 1, 0, ordre.splice(k, 1)[0]); rg.colonnes = ordre.filter(function (y) { return rg.colonnes.indexOf(y) >= 0; }); dessinerCols(); } }, '▼')));
          });
        }
        dessinerCols();
        zone.appendChild(h('fieldset', { class: 'role' }, h('legend', { text: (i + 1) + '. ' + (v.nom || 'Nouvel affichage') }),
          h('label', {}, 'Nom', nom),
          h('div', {}, h('small', { class: 'muted', text: 'Services (aucun : tous)' }), h('div', { class: 'actions gauche' }, cs)),
          h('div', {}, h('small', { class: 'muted', text: 'Métiers (aucun : tous)' }), h('div', { class: 'actions gauche' }, cr)),
          h('div', { class: 'actions gauche' }, choix('Patients', L.PERIMETRES, 'perimetre'), choix('Présentation', L.REGROUPEMENTS, 'regroupement'), choix('Tri', tris, 'tri'),
            choix('Ordre', { 1: 'croissant', '-1': 'décroissant' }, 'sens'), choix('Couleur selon le mode', L.COLORATIONS, 'coloration')),
          h('details', {}, h('summary', { text: 'Colonnes affichées (' + rg.colonnes.length + ')' }), zoneCols),
          h('div', { class: 'actions gauche' },
            h('button', { class: 'btn petit', type: 'button', title: 'Remplacer le réglage par l’affichage en cours dans la liste des patients', onclick: function () { v.reglage = reglageCourant(); dessiner(); } }, 'Reprendre l’affichage en cours'),
            h('button', { class: 'btn petit', type: 'button', disabled: i === 0, onclick: function () { vues.splice(i - 1, 0, vues.splice(i, 1)[0]); dessiner(); } }, '▲ Monter'),
            h('button', { class: 'btn petit danger', type: 'button', onclick: function () { vues.splice(i, 1); dessiner(); } }, 'Retirer'))));
      });
      zone.appendChild(h('div', { class: 'actions gauche' },
        h('button', { class: 'btn petit', type: 'button', onclick: function () { vues.push({ id: 'v' + Date.now().toString(36), nom: 'Nouvel affichage', services: [], roles: [], reglage: reglageCourant() }); dessiner(); } }, '+ Ajouter (à partir de l’affichage en cours)'),
        h('button', { class: 'btn petit', type: 'button', onclick: function () { vues = JSON.parse(JSON.stringify(L.VUES_FOURNIES)); dessiner(); } }, 'Revenir aux affichages proposés')));
    }
    dessiner();
    return h('section', { class: 'panneau' }, h('h2', { text: 'Liste des patients' }),
      h('label', { class: 'en-ligne' }, 'Sorties récentes : patients sortis depuis', jours, h('span', { text: 'jours' })),
      h('h3', { text: 'Couleur de chaque mode d’hospitalisation' }),
      h('p', { class: 'muted', text: 'Utilisée quand l’agent choisit de colorer la ligne ou le texte selon le mode (et pour le badge du mode).' }),
      h('div', { class: 'ag-couleurs' }, champsCouleurs.map(function (x) { return h('label', { class: 'en-ligne' }, x.c, h('span', { text: x.m })); })),
      h('h3', { text: 'Affichages par défaut, par service et par métier' }),
      h('p', { class: 'muted', text: 'Proposés dans la liste « Affichage » aux agents du service et du métier indiqués, dans cet ordre : le premier est ouvert par défaut. Réglez la liste des patients comme souhaité, puis « Reprendre l’affichage en cours ». Chaque agent peut aussi enregistrer ses propres affichages, et le cadre ceux de son service (bouton « Enregistrer cet affichage… » de la liste).' }),
      zone,
      U.boutonEnregistrer(async function () {
        var valeur = {}, vsv = (U.config().patientsListe || {}).vuesServices, n = Math.round(+jours.value || 7);
        if (n < 1 || n > 90) throw new Error('Sorties récentes : entre 1 et 90 jours.');
        if (n !== 7) valeur.joursRecents = n;
        var cs = {}; champsCouleurs.forEach(function (x) { if (x.c.value.toLowerCase() !== (L.COULEURS_MODES_DEFAUT[x.m] || '#545c57')) cs[x.m] = x.c.value.toLowerCase(); });
        if (Object.keys(cs).length) valeur.couleursModes = cs;
        var vs = vues.map(function (v) { return { id: v.id, nom: String(v.nom || '').trim(), services: v.services, roles: v.roles, reglage: L.reglage(v.reglage) }; }).filter(function (v) { return v.nom; });
        if (!vs.length) throw new Error('Gardez au moins un affichage par défaut.');
        if (JSON.stringify(vs) !== JSON.stringify(L.options({}).vues)) valeur.vues = vs;
        if (vsv) valeur.vuesServices = vsv;   // affichages des services, réglés depuis la liste
        await U.enregistrerConfig([['patientsListe', valeur]]);
      }));
  }

  SIC.modules.completerInterface('patients', {
    vues: { fiches: vueListe },
    // Données ajoutées (0.18.0) : patients et médecins, tous modules ; mécanisme commun (ui-champs.js)
    admin: { onglets: function () { return [['patients-champs', 'Données ajoutées', [U.champs.panneauDefinitions({ titre: 'Données ajoutées (patients et médecins)' })]], ['patients', 'Liste des patients', [panneauReglages()]], ['patients-capacite', 'Capacité d’accueil', [U.champs.panneauCapacites()]], ['patients-chambres', 'Chambres et lits', [U.chambres.panneau()]], ['patients-mouvements', 'Mouvements et admission', [U.mouvements.panneauReglages()]], ['patients-intervenants', 'Prise en charge', [U.intervenants.panneau()]], ['patients-formalites', 'Formalités', [U.formalites ? U.formalites.panneau() : null].filter(Boolean)]]; },
      // Ouvert au cadre dans sa fenêtre Administration (0.21.0) : types, champs et répertoire de la prise en charge
      cadre: function () { return [U.mouvements.panneauReglages(), U.intervenants.panneau(), U.formalites ? U.formalites.panneau() : null].filter(Boolean); } }
  });
})();
