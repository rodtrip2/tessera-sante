// SPDX-License-Identifier: EUPL-1.2
/*
 * Qualité et obligations annexes :
 *  - motif du recours et entretien après la mesure (facultatifs, nommés par l'établissement) ;
 *  - traces de surveillance pour les mesures hors CSI (option) ;
 *  - trame du rapport annuel (art. L. 3222-5-1, III) ;
 *  - export des données d'un patient (droit d'accès, art. 15 du RGPD) ;
 *  - durée de conservation et archive d'une année close.
 * Règles : model.js (optionsQualite, statistiquesAnnee, donneesPatient, auDelaConservation).
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, M = SIC.model, h = U.h;
  var MOTIFS_NON_REALISE = ['Refus du patient', 'État clinique ne le permettant pas', 'Sortie ou transfert du patient', 'Autre'];

  function telecharger(nom, lignes, categorie, service) {
    var csv = '﻿' + lignes.map(function (l) { return l.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    return U.exporter(categorie, nom, csv, 'text/csv;charset=utf-8', { sansTrace: true, service: service });
  }
  function jour(t) { return new Date(t).toLocaleDateString('fr-FR'); }

  // ------------------------------------------------------------ Saisie
  /** Liste déroulante du motif du recours (ou null si l'option est désactivée). */
  function champMotif(valeur) {
    var o = M.optionsQualite(U.config());
    if (!o.motifRecours) return null;
    var sel = h('select', {}, h('option', { value: '', text: '— Non renseigné —' }), o.motifsRecours.map(function (x) { return h('option', { value: x, text: x, selected: x === valeur }); }));
    var bloc = h('label', {}, 'Motif du recours (facultatif)', sel);
    bloc.valeur = function () { return sel.value; };
    return bloc;
  }

  function modaleEntretien(m) {
    var o = M.optionsQualite(U.config());
    var nom = 'ent-' + Math.random().toString(36).slice(2, 7);
    var rOui = h('input', { type: 'radio', name: nom, checked: !m.entretien || m.entretien.realise }), rNon = h('input', { type: 'radio', name: nom, checked: !!m.entretien && !m.entretien.realise });
    var quand = h('input', { type: 'datetime-local', value: U.versSaisie(m.entretien ? m.entretien.date : Date.now()) });
    var motif = h('select', {}, MOTIFS_NON_REALISE.map(function (x) { return h('option', { value: x, text: x, selected: m.entretien && m.entretien.motif === x }); }));
    var commentaire = h('input', { type: 'text', placeholder: 'Facultatif — le contenu de l’entretien reste dans le dossier du patient', value: m.entretien ? m.entretien.commentaire : '' });
    var blocMotif = h('label', {}, 'Motif', motif);
    function maj() { blocMotif.hidden = !rNon.checked; }
    rOui.addEventListener('change', maj); rNon.addEventListener('change', maj); maj();
    U.modale(o.nomEntretien, h('div', { class: 'pile' }, U.recapMesure(m),
      h('p', { class: 'muted', text: 'Traçabilité seulement (réalisé ou non, date) : le contenu de l’entretien est consigné dans le dossier du patient.' }),
      h('div', { class: 'pile serre' }, h('label', { class: 'case' }, rOui, h('span', { text: 'Réalisé' })), h('label', { class: 'case' }, rNon, h('span', { text: 'Non réalisé' }))),
      h('div', { class: 'grille-2' }, h('label', {}, 'Date et heure', quand), blocMotif),
      h('label', {}, 'Commentaire', commentaire)), [
      { texte: 'Annuler' },
      { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var t = U.depuisSaisie(quand.value);
        if (!isFinite(t) || t > Date.now() + 10 * 60000) throw new Error('Date invalide ou dans le futur.');
        await U.App.session.enregistrer('ENTRETIEN', { mesureId: m.id, realise: rOui.checked, date: t, motif: rNon.checked ? motif.value : '', commentaire: commentaire.value.trim() }, m.version);
        U.toast('Enregistré.');
      } }]);
  }

  /** Lignes du détail d'une mesure : motif du recours, entretien. */
  function detailMesure(m) {
    var o = M.optionsQualite(U.config()), lignes = [];
    if (m.motifRecours) lignes.push(h('div', { text: 'Motif du recours : ' + m.motifRecours }));
    if (m.entretien) lignes.push(h('div', { text: o.nomEntretien + ' : ' + (m.entretien.realise ? 'réalisé le ' + U.date(m.entretien.date) : 'non réalisé (' + m.entretien.motif + ')') + (m.entretien.commentaire ? ' — ' + m.entretien.commentaire : '') }));
    else if (o.entretien && typeof m.fin === 'number') lignes.push(h('div', { class: 'muted', text: o.nomEntretien + ' : non renseigné.' }));
    return lignes.length ? h('div', { class: 'recap' }, lignes) : null;
  }

  /** Mesures terminées depuis moins de 7 jours sans entretien renseigné (option active). */
  function entretiensARenseigner(maintenant) {
    var o = M.optionsQualite(U.config());
    if (!o.entretien) return [];
    return M.listeMesures(U.st()).filter(function (m) {
      return U.dansService(m) && typeof m.fin === 'number' && !m.entretien && maintenant - m.fin < 7 * 86400000 && !m.origine;
    }).sort(function (a, b) { return b.fin - a.fin; });
  }

  // ------------------------------------------------------------ Administration
  function panneauAdmin() {
    var o = M.optionsQualite(U.config());
    var cbMotif = h('input', { type: 'checkbox', checked: o.motifRecours });
    var motifs = h('textarea', { rows: 5 }, o.motifsRecours.join('\n'));
    var cbEnt = h('input', { type: 'checkbox', checked: o.entretien });
    var nomEnt = h('input', { type: 'text', value: o.nomEntretien, placeholder: 'Ex. : Débriefing post-isolement' });
    var cbSurv = h('input', { type: 'checkbox', checked: o.surveillanceHorsCSI });
    var duree = h('input', { type: 'number', min: 0, max: 100, value: o.conservationAns, class: 'champ-court' });
    var depasses = M.auDelaConservation(U.st(), o.conservationAns, Date.now());
    return h('section', { class: 'panneau' }, h('h2', { text: 'Qualité et conservation' }),
      h('h3', { text: 'Motif du recours' }),
      h('label', { class: 'case' }, cbMotif, h('span', { text: 'Proposer le motif du recours dans la nouvelle mesure (facultatif pour l’agent ; repris dans les statistiques et le rapport annuel)' })),
      h('label', {}, 'Motifs proposés (un par ligne)', motifs),
      h('h3', { text: 'Entretien après la mesure' }),
      h('label', { class: 'case' }, cbEnt, h('span', { text: 'Tracer l’entretien après la mesure (réalisé ou non, date) — facultatif, recommandé par la HAS' })),
      h('label', {}, 'Nom utilisé dans l’établissement', nomEnt),
      h('h3', { text: U.lieu('Surveillance des mesures hors CSI') }),
      h('label', { class: 'case' }, cbSurv, h('span', { text: U.lieu('Tracer aussi les professionnels chargés de la surveillance des mesures hors CSI (onglet Surveillance CSI, registre pour les catégories B, D et E)') })),
      h('h3', { text: 'Durée de conservation' }),
      h('p', { class: 'muted', text: 'La durée de conservation est fixée par l’établissement avec son délégué à la protection des données (DPO, référent RGPD), en cohérence avec les règles du registre et du dossier médical. Le journal n’étant jamais modifié, l’outil ne supprime rien : il signale les patients dont la dernière mesure dépasse cette durée, à traiter selon la procédure validée par le délégué.' }),
      h('label', { class: 'en-ligne' }, 'Durée de conservation (années, 0 = non fixée)', duree),
      o.conservationAns ? h('div', { class: depasses.length ? 'alerte' : 'info', text: depasses.length ? depasses.length + ' patient(s) dont la dernière mesure s’est terminée il y a plus de ' + o.conservationAns + ' ans : ' + depasses.slice(0, 10).map(function (x) { return (x.patient.ipp ? 'IPP ' + x.patient.ipp : x.patient.nom) + ' (' + jour(x.derniereFin) + ')'; }).join(', ') + (depasses.length > 10 ? '…' : '') + '.' : 'Aucun patient au-delà de la durée de conservation.' }) : null,
      h('small', { class: 'muted', text: 'Archive annuelle (registres et statistiques) : Administration → Sauvegardes et exports.' }),
      U.boutonEnregistrer(async function () {
        var liste = motifs.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        if (cbMotif.checked && !liste.length) throw new Error('Indiquez au moins un motif du recours.');
        await U.enregistrerConfig([['qualite', { motifRecours: cbMotif.checked, motifsRecours: liste, entretien: cbEnt.checked, nomEntretien: nomEnt.value.trim(), surveillanceHorsCSI: cbSurv.checked, conservationAns: Math.max(0, Math.round(+duree.value || 0)) }]]);
      }));
  }

  /** Archive annuelle (Administration → Sauvegardes et exports). */
  function panneauArchive() {
    var anArchive = h('input', { type: 'number', min: 2000, max: 2100, value: new Date().getFullYear() - 1, class: 'champ-court' });
    return h('section', { class: 'panneau' }, h('h2', { text: 'Archive annuelle' }),
      h('p', { class: 'muted', text: 'L’archive réunit le registre de chaque service et les statistiques de l’année, en un fichier CSV. Nominative (IPP), elle s’enregistre dans le dossier des exports, sur le réseau de l’établissement. Conservez aussi une copie de sauvegarde complète à la clôture de l’année.' }),
      h('div', { class: 'actions gauche' }, h('label', { class: 'en-ligne' }, 'Archive de l’année', anArchive),
        h('button', { class: 'btn', type: 'button', onclick: function () { archiver(+anArchive.value); } }, 'Enregistrer l’archive (CSV)')));
  }

  function archiver(annee) {
    var etat = U.st(), maintenant = Date.now(), lignes = [];
    var svs = U.tousServices().map(function (x) { return x.code; });
    lignes.push(['Archive ' + annee + ' — ' + (U.etablissement() || '') + ' — éditée le ' + U.date(maintenant)]);
    svs.forEach(function (sv) {
      lignes.push([]); lignes.push(['Registre ' + U.libService(sv) + ' (' + sv + ') — ' + annee]);
      lignes.push(['N°', 'Catégorie', 'IPP', 'Âge', 'Mode', 'Début', 'Fin', 'Durée (h)', 'Lieu', 'Psychiatre', 'Professionnels']);
      M.registre(etat, sv, annee, maintenant).forEach(function (e) {
        lignes.push([e.numero || 'en cours', e.categorie, e.ipp, e.age, e.modeHospi, U.date(e.debut), e.fin ? U.date(e.fin) : 'en cours', e.dureeHeures.toFixed(2).replace('.', ','), e.lieu, e.psychiatre, e.professionnels.join(', ')]);
      });
    });
    var s = M.statistiquesAnnee(etat, svs, annee, maintenant);
    lignes.push([]); lignes.push(['Statistiques ' + annee + ' (ensemble des services)']);
    [['Mesures (entrées terminées)', s.mesures], ['Patients distincts', s.patients], ['Durée moyenne (h)', s.duree.moyenne], [U.lieu('Heures en CSI'), s.heuresCSI], ['Mainlevées JLD', s.jld.levee], ['Cycles avec une communication hors délai', s.jld.cyclesHorsDelai]]
      .forEach(function (l) { lignes.push([l[0], l[1] == null ? '' : String(Math.round(l[1] * 10) / 10).replace('.', ',')]); });
    Object.keys(s.categories).forEach(function (k) { lignes.push(['Catégorie ' + k, s.categories[k]]); });
    telecharger('archive_' + annee + '.csv', lignes, 'archives');
    U.App.session.tracer('ARCHIVE', { libelle: 'Archive ' + annee + ' (registres et statistiques)' });
  }

  // ------------------------------------------------------------ Statistiques
  function tableau(titre, a, b) {
    var cles = {};
    Object.keys(a).concat(Object.keys(b)).forEach(function (k) { cles[k] = 1; });
    var ks = Object.keys(cles).sort(function (x, y) { return (b[y] || 0) - (b[x] || 0); });
    return h('section', { class: 'panneau' }, h('h2', { text: titre }),
      ks.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'stats' },
        h('tbody', {}, ks.map(function (k) { return h('tr', {}, h('td', { text: k }), h('td', { class: 'num', text: String(a[k] || 0) }), h('td', { class: 'num', text: String(b[k] || 0) })); })))) : h('div', { class: 'vide', text: 'Aucune donnée.' }));
  }

  function sectionsStats(a, b) {
    var o = M.optionsQualite(U.config()), res = [];
    var entA = { 'Réalisé': a.entretiens.realises, 'Non réalisé': a.entretiens.nonRealises, 'Non renseigné': a.entretiens.nonRenseignes };
    var entB = { 'Réalisé': b.entretiens.realises, 'Non réalisé': b.entretiens.nonRealises, 'Non renseigné': b.entretiens.nonRenseignes };
    res.push(h('p', { class: 'muted', text: 'Tableaux suivants : mesures débutées dans l’année (isolement et contention comptés séparément), colonnes ' + a.annee + ' puis ' + b.annee + '.' }));
    res.push(h('div', { class: 'deux-colonnes' },
      o.motifRecours || Object.keys(b.motifsRecours).some(function (k) { return k !== 'Non renseigné'; }) ? tableau('Motifs du recours', a.motifsRecours, b.motifsRecours) : null,
      tableau('Motifs de fin de mesure', a.motifsFin, b.motifsFin),
      o.entretien ? tableau(o.nomEntretien, entA, entB) : null));
    return res;
  }

  // ------------------------------------------------------------ Rapport annuel
  var CHAMPS_RAPPORT = [
    ['politique', 'Politique définie pour limiter le recours à l’isolement et à la contention', 'Ex. : prévention et désescalade, formation des équipes, alternatives (espace d’apaisement, chambre de soins…), organisation des renforts, analyse des situations…'],
    ['evaluation', 'Évaluation de la mise en œuvre de cette politique', 'Ex. : évolution des indicateurs, audits, retours d’expérience, entretiens après la mesure…'],
    ['actions', 'Actions prévues pour l’année suivante', ''],
    ['avis', 'Avis de la commission des usagers et du conseil de surveillance', 'Dates de présentation et avis rendus']
  ];

  function modaleRapport(svs, annee) {
    var etat = U.st(), maintenant = Date.now();
    var a = M.statistiquesAnnee(etat, svs, annee - 1, maintenant), b = M.statistiquesAnnee(etat, svs, annee, maintenant);
    var textes = ((U.config().rapportsAnnuels || {})[annee]) || {};
    var zones = {};
    var corps = h('div', { class: 'pile' },
      h('p', { class: 'muted', text: 'Article L. 3222-5-1, III : chaque année, l’établissement rend compte dans un rapport de ses pratiques d’isolement et de contention, de sa politique pour en limiter le recours et de l’évaluation de cette politique ; le rapport est soumis pour avis à la commission des usagers et au conseil de surveillance. Les chiffres sont repris de l’outil ; les textes sont à rédiger par l’établissement.' }),
      CHAMPS_RAPPORT.map(function (c) { zones[c[0]] = h('textarea', { rows: 4, placeholder: c[2] }, textes[c[0]] || ''); return h('label', {}, c[1], zones[c[0]]); }));
    function documentRapport() {
      var nf = function (v, u) { return v == null ? 'n.d.' : String(Math.round(v * 10) / 10).replace('.', ',') + (u || ''); };
      var ligne = function (l, x, y, u) { return h('tr', {}, h('td', { text: l }), h('td', { class: 'num', text: nf(x, u) }), h('td', { class: 'num', text: nf(y, u) })); };
      var titreSv = svs.length === 1 ? U.libService(svs[0]) : 'Ensemble des services';
      return h('article', { class: 'document-jld rapport-annuel' },
        h('h1', { text: 'Rapport annuel ' + annee + ' — isolement et contention' }),
        h('p', { text: (U.etablissement() || '') + ' — ' + titreSv + ' — article L. 3222-5-1, III du code de la santé publique' }),
        h('h2', { text: '1. Pratiques d’isolement et de contention' }),
        h('table', { class: 'stats' }, h('thead', {}, h('tr', {}, h('th', { text: 'Indicateur' }), h('th', { class: 'num', text: String(annee - 1) }), h('th', { class: 'num', text: String(annee) }))),
          h('tbody', {},
            (function () {
              // Unités de compte : l'unité principale choisie par l'établissement en tête
              var unites = {
                entrees: [ligne('Entrées du registre terminées', a.mesures, b.mesures), ligne('Durée moyenne d’une entrée', a.duree.moyenne, b.duree.moyenne, ' h')],
                sequences: [ligne('Séquences terminées', a.sequences.n, b.sequences.n), ligne('Durée moyenne d’une séquence', a.sequences.duree.moyenne, b.sequences.duree.moyenne, ' h'), ligne('Entrées du registre par séquence', a.sequences.entreesParSequence, b.sequences.entreesParSequence)],
                mesures: [ligne('Mesures d’isolement débutées (décompte du juge)', a.mesuresIsolement, b.mesuresIsolement), ligne('Mesures de contention débutées (décompte du juge)', a.mesuresContention, b.mesuresContention)]
              };
              var pr = M.optionsStats(U.config()).unitePrincipale;
              unites[pr][0].firstChild.appendChild(h('b', { text: ' (unité principale)' }));
              return [pr].concat(Object.keys(unites).filter(function (k) { return k !== pr; })).map(function (k) { return unites[k]; });
            })(),
            ligne('Patients distincts', a.patients, b.patients),
            ligne('Patients en hospitalisation complète (saisis)', a.patientsHC, b.patientsHC),
            ligne('Part des patients en hospitalisation complète concernés', a.partPatientsHC == null ? null : a.partPatientsHC * 100, b.partPatientsHC == null ? null : b.partPatientsHC * 100, ' %'),
            ligne('Durée médiane d’une entrée', a.duree.mediane, b.duree.mediane, ' h'),
            ligne('Durée cumulée', a.duree.total, b.duree.total, ' h'),
            ligne(U.lieu('Heures en CSI'), a.heuresCSI, b.heuresCSI, ' h'),
            ligne('Patients mineurs', a.patientsMineurs, b.patientsMineurs),
            ligne('Entrées concernant un patient en soins libres', a.soinsLibres, b.soinsLibres),
            ligne('Mainlevées par le JLD', a.jld.levee, b.jld.levee),
            ligne('Cycles avec une communication au JLD hors délai', a.jld.cyclesHorsDelai, b.jld.cyclesHorsDelai),
            Object.keys(b.categories).map(function (k) { return ligne('Catégorie ' + k + ' — ' + U.lieu(M.LIB_CATEGORIES[k]), a.categories[k], b.categories[k]); }))),
        Object.keys(b.motifsRecours).some(function (k) { return k !== 'Non renseigné'; }) ? h('div', {}, h('h3', { text: 'Motifs du recours (' + annee + ')' }), h('ul', {}, Object.keys(b.motifsRecours).map(function (k) { return h('li', { text: k + ' : ' + b.motifsRecours[k] }); }))) : null,
        M.optionsQualite(U.config()).entretien ? h('p', { text: M.optionsQualite(U.config()).nomEntretien + ' (' + annee + ') : réalisé ' + b.entretiens.realises + ', non réalisé ' + b.entretiens.nonRealises + ', non renseigné ' + b.entretiens.nonRenseignes + '.' }) : null,
        U.methode.sectionMethode(svs, annee, b, true),
        CHAMPS_RAPPORT.map(function (c, i) { return h('div', {}, h('h2', { text: (i + 2) + '. ' + c[1] }), h('p', { class: 'texte-rapport', text: zones[c[0]].value.trim() || '(à compléter)' })); }));
    }
    var boutons = [{ texte: 'Fermer' },
      { texte: 'Imprimer / PDF', action: function () { U.imprimer(documentRapport()); return false; } }];
    if (U.App.session.peut('CONFIG')) boutons.push({ texte: 'Enregistrer les textes', classe: 'primaire', action: async function () {
      var tous = Object.assign({}, U.config().rapportsAnnuels || {}), v = {};
      CHAMPS_RAPPORT.forEach(function (c) { v[c[0]] = zones[c[0]].value.trim(); });
      tous[annee] = v;
      await U.enregistrerConfig([['rapportsAnnuels', tous]]);
      return false;
    } });
    U.modale('Rapport annuel ' + annee + ' (trame)', corps, boutons, { large: true });
  }

  // ------------------------------------------------------------ Droit d'accès
  /*
   * Vérification avant l'export (lot E, 0.32.0) : chaque élément des données du patient est listé, retenu ou écarté
   * (information d'un tiers, donnée clinique, échange interne) ; l'agent vérifie, coche ou décoche, puis exporte. Les
   * choix (nombre d'éléments retenus et écartés, libellés et motifs des éléments écartés, sans leur contenu) sont
   * inscrits au journal.
   */
  var MOTIFS_EXCLUSION = { tiers: 'information d’un tiers', clinique: 'donnée clinique (communiquée par le dossier patient informatisé)', interne: 'échange interne au service' };
  function elementsPatient(p) {
    var d = M.donneesPatient(U.st(), p.id, Date.now()), o = M.optionsQualite(U.config()), res = [];
    function jour(x) { return x ? x.split('-').reverse().join('/') : ''; }
    function el(section, libelle, cellules, motif, entete) { res.push({ section: section, libelle: libelle, cellules: cellules, motif: motif || '', retenu: !motif, entete: entete || null }); }
    var F = 'Fiche';
    [['Nom', p.nom], ['Prénom', p.prenom], ['Nom de naissance', p.nomNaissance], ['Sexe', p.sexe ? (SIC.patients.SEXES[p.sexe] || p.sexe) : ''], ['Date de naissance', jour(p.naissance)],
      ['Protection juridique', p.protection], ['Détenu', p.detenu ? 'oui' : 'non'], ['Médecin de 1re ligne', p.medecin1], ['Médecin de 2e ligne', p.medecin2],
      ['Référents soignants', (p.referents || []).map(function (r) { return r.nom; }).join(', ')], ['Psychologue référent', p.psychologue],
      ['Suivi par l’assistant(e) social(e)', p.suiviAS ? (p.suiviAS.suivi ? 'oui' + (p.suiviAS.nom ? ' (' + p.suiviAS.nom + ')' : '') : 'non') : '']]
      .forEach(function (x) { el(F, x[0], [x[0], x[1] || '']); });
    // Données ajoutées : la donnée entière marquée « tiers » ou « clinique », ou chaque note marquée « tiers »
    SIC.champs.definitions(U.config(), { tous: true, entite: 'patient' }).filter(function (c) { return c.type !== 'formule' && U.champs.lisible(c) && U.champs.valeurDe(c, 'patient', p.id, p) !== undefined; }).forEach(function (c) {
      var v = U.champs.valeurDe(c, 'patient', p.id, p, { sansAcces: true }), motif = c.tiers ? 'tiers' : c.clinique ? 'clinique' : '';
      if (c.type === 'notes') SIC.champs.notes(c, v, true).forEach(function (n) { el('Données ajoutées', c.libelle + ' — note du ' + U.date(Date.parse(n.le)), [c.libelle, U.date(Date.parse(n.le)) + ' : ' + n.texte + (n.retire ? ' (retirée le ' + U.date(Date.parse(n.retire.le)) + ')' : '')], motif || (n.tiers ? 'tiers' : '')); });
      else el('Données ajoutées', c.libelle, [c.libelle, SIC.champs.lib(c, v)], motif);
    });
    (p.sejours || []).forEach(function (x) { el('Séjours', 'Séjour ' + (x.iep || '') + ' du ' + jour(x.entree), [x.iep || '', jour(x.entree), x.sortie ? jour(x.sortie) : 'en cours', x.service ? U.libService(x.service) : '', x.chambre || '', x.lit || ''], '', ['Numéro de séjour', 'Entrée', 'Sortie', 'Unité', 'Chambre', 'Lit']);
      SIC.mouvements.parcours(x).forEach(function (m) { el('Mouvements', SIC.mouvements.TYPES[m.type] + ' du ' + U.date(Date.parse(m.du)), [m.sansHeure ? jour(SIC.mouvements.local(Date.parse(m.du)).slice(0, 10)) : U.date(Date.parse(m.du)), SIC.mouvements.TYPES[m.type], SIC.mouvements.detail(m, U.libService)], '', ['Date', 'Mouvement', 'Détail']); }); });
    // Professionnels ou structures de la prise en charge (0.21.0) : type et nom, sans coordonnées ni commentaires internes
    var ep = null; try { ep = U.App.session.etatModule('patients'); } catch (e) { ep = null; }
    (ep && SIC.intervenants ? SIC.intervenants.pourExport(ep, (ep.fiches || {})[p.id] || p, U.config()) : []).forEach(function (l) { el('Professionnels ou structures participant à la prise en charge', l[1], [l[0], l[1]], l[2] ? 'tiers' : '', ['Type', 'Nom']); });
    (p.modes || []).forEach(function (x) { el('Modes d’hospitalisation', x.mode + ' le ' + U.date(x.date), [U.date(x.date), x.mode], '', ['Date', 'Mode']); });
    // Changements de la fiche (une donnée ajoutée marquée « tiers » : écartée)
    var champs = SIC.patients.champsComplementaires(U.config(), { tous: true }), lib = { protection: 'Protection juridique', detenu: 'Détenu', service: 'Service' };
    Object.keys(p.historique || {}).forEach(function (k) {
      var cc = /^c:/.test(k) ? champs.filter(function (c) { return c.id === k.slice(2); })[0] : null;
      (p.historique[k] || []).forEach(function (x) {
        var val = cc ? (SIC.patients.libValeurChamp(cc, x.valeur) || '—') : (k === 'detenu' ? (x.valeur ? 'oui' : 'non') : k === 'service' ? U.libService(x.valeur) : (x.valeur && typeof x.valeur === 'object' ? (x.valeur.nom || JSON.stringify(x.valeur)) : (x.valeur || '—')));
        el('Changements de la fiche', (cc ? cc.libelle : (lib[k] || k)) + ' — ' + U.date(Date.parse(x.le)), [U.date(Date.parse(x.le)), cc ? cc.libelle : (lib[k] || k), val], cc && cc.tiers ? 'tiers' : cc && cc.clinique ? 'clinique' : '', ['Date', 'Donnée', 'Valeur']);
      });
    });
    var enteteM = ['Type', 'Début', 'Fin', 'Lieu', 'Psychiatre (début)', 'Psychiatre (fin)', 'Motif de fin', 'Motif du recours', 'Levées temporaires', 'Étapes JLD', 'Recours', 'Information du tiers', o.nomEntretien];
    d.mesures.forEach(function (m) {
      var jld = [];
      Object.keys(m.jld).forEach(function (c) { ['INFO', 'SAISINE', 'DECISION'].forEach(function (n) { var x = m.jld[c][n]; if (x) jld.push('cycle ' + c + ' ' + U.LIB_NATURE[n].toLowerCase() + ' ' + U.date(x.date) + (x.decision ? ' (' + (x.decision === 'LEVEE' ? 'mainlevée' : 'maintien') + ')' : '')); }); });
      el('Mesures', m.type + ' du ' + U.date(m.debutInitial || m.debut), [m.type, U.date(m.debutInitial || m.debut), m.fin ? U.date(m.fin) : 'en cours', (m.segments || [{ lieu: m.lieu }]).map(function (sg) { return sg.lieu; }).join(' → '), m.psychiatreDebut, m.psychiatreFin, m.motifFin || '', m.motifRecours || '',
        (m.pauses || []).map(function (q) { return U.date(q.debut) + ' → ' + (q.reprise ? U.date(q.reprise) : 'prévue ' + U.date(q.reprisePrevue)); }).join(' ; '),
        jld.join(' ; '), (m.recours || []).map(U.parcours.libRecours).join(' ; '),
        (m.tiers || []).map(function (t) { return (U.LIB_TIERS[t.statut] || t.statut) + ' ' + U.date(t.date); }).join(' ; '),
        m.entretien ? (m.entretien.realise ? 'réalisé ' + U.date(m.entretien.date) : 'non réalisé') : ''], '', enteteM);
    });
    d.registre.forEach(function (e) { el('Entrées du registre', 'Entrée ' + (e.numero || 'en cours') + ' du ' + U.date(e.debut), [e.numero || 'en cours', e.categorie, U.libService(e.service), U.date(e.debut), e.fin ? U.date(e.fin) : 'en cours', e.dureeHeures.toFixed(2).replace('.', ','), e.modeHospi], '', ['N°', 'Catégorie', 'Service', 'Début', 'Fin', 'Durée (h)', 'Mode']); });
    // Messages qui rattachent la fiche (messagerie, en clair) : échanges internes, écartés par défaut ; « tiers » : écartés
    try {
      var sm = U.App.session.etatModule('messagerie'), MS = SIC.messagerie, cpt = U.App.session.compteEffectif();
      var grp = (U.config().groupes || []).filter(function (g) { return (g.membres || []).some(function (x) { return x.id === cpt.id; }); }).map(function (g) { return g.code; });
      if (sm && MS && MS.messagesDe) MS.messagesDe(sm, cpt, grp, 'patients', p.id).forEach(function (m) {
        el('Messages qui citent le patient' + (SIC.modules.obtenir('messagerie') && SIC.modules.obtenir('messagerie').droits.arrete && SIC.modules.obtenir('messagerie').droits.arrete(U.config()) ? ' (module arrêté)' : ''), (m.objet || 'Message') + ' — ' + U.date(Date.parse(m.cree)), [U.date(Date.parse(m.cree)), m.nom || '', m.objet || '', m.texte || ''], m.tiers ? 'tiers' : 'interne', ['Date', 'Auteur', 'Objet', 'Message']);
      });
    } catch (e) { /* messagerie indisponible */ }
    // Autres modules (phase 4, 14 novembre 2026) : chaque module qui déclare `interface.droitAcces(etat, patient)` est lu,
    // y compris s'il est arrêté depuis l'accueil de l'administration (données conservées : « module arrêté » au fichier)
    SIC.modules.liste().forEach(function (m) {
      if (!m.interface || typeof m.interface.droitAcces !== 'function') return;
      try {
        if (!U.App.session.detientCle(m.id)) { el(m.libelle, 'Données non lues', ['Données du module non lues : clé du module non détenue par l’agent qui exporte'], 'interne'); return; }
        var arrete = !!(m.droits && m.droits.arrete && m.droits.arrete(U.config()));
        m.interface.droitAcces(U.App.session.etatModule(m.id), p).forEach(function (x) { el(m.libelle + (arrete ? ' (module arrêté)' : ''), x.libelle, x.cellules, x.motif || '', x.entete || null); });
      } catch (e) { /* module illisible */ }
    });
    return res;
  }
  function fichierPatient(p, els) {
    var lignes = [['Données concernant ' + (p.nom || '') + ' ' + (p.prenom || '') + ' — IPP ' + (p.ipp || '—') + ' — édité le ' + U.date(Date.now())]], derniere = null;
    els.filter(function (x) { return x.retenu; }).forEach(function (x) {
      if (x.section !== derniere) { lignes.push([]); lignes.push([x.section]); if (x.entete) lignes.push(x.entete); derniere = x.section; }
      lignes.push(x.cellules);
    });
    lignes.push([]); lignes.push(['Les noms des professionnels chargés de la surveillance ne sont pas communiqués (données concernant des tiers).']);
    if (els.some(function (x) { return !x.retenu; })) lignes.push(['Certaines informations ne sont pas communiquées dans ce document (informations concernant des tiers, ou communiquées par un autre canal).']);
    return lignes;
  }
  /**
   * Modules isolés (0.122.0) : leurs lignes du droit d'accès sont demandées à leur cadre, qui ne reçoit que l'identifiant
   * du patient ; sans réponse, la ligne « données non lues » le signale.
   */
  async function elementsIsoles(p, res) {
    var isoles = SIC.modules.liste().filter(function (m) { return m.isole && m.interface && typeof m.interface.droitAccesIsole === 'function'; });
    for (var i = 0; i < isoles.length; i++) {
      var m = isoles[i], arrete = !!(m.droits && m.droits.arrete && m.droits.arrete(U.config())), sec = m.libelle + (arrete ? ' (module arrêté)' : '');
      if (!U.App.session.detientCle(m.id)) { res.push({ section: m.libelle, libelle: 'Données non lues', cellules: ['Données du module non lues : clé du module non détenue par l’agent qui exporte'], motif: 'interne', retenu: false, entete: null }); continue; }
      try {
        (await m.interface.droitAccesIsole(p)).forEach(function (x) { res.push({ section: sec, libelle: x.libelle, cellules: x.cellules, motif: x.motif || '', retenu: !x.motif, entete: x.entete || null }); });
      } catch (e) { res.push({ section: sec, libelle: 'Données non lues', cellules: ['Données du module isolé non lues : ' + e.message], motif: 'interne', retenu: false, entete: null }); }
    }
    return res;
  }
  async function exporterPatient(p) {
    if (U.tracerConsultation) U.tracerConsultation(p, 'export', 'Export du droit d’accès');   // ANS-3, 0.101.0
    var els = await elementsIsoles(p, elementsPatient(p)), zone = h('div', { class: 'pile' });
    function dessiner() {
      U.vider(zone);
      var sections = [];
      els.forEach(function (x) { if (sections.indexOf(x.section) < 0) sections.push(x.section); });
      var nE = els.filter(function (x) { return !x.retenu; }).length;
      zone.appendChild(h('p', { class: nE ? 'alerte' : 'info', text: els.length + ' élément(s) : ' + (els.length - nE) + ' retenu(s), ' + nE + ' écarté(s). Vérifiez chaque élément écarté ou retenu avant d’exporter.' }));
      sections.forEach(function (sec) {
        var l = els.filter(function (x) { return x.section === sec; }), ecartes = l.filter(function (x) { return !x.retenu; }).length;
        zone.appendChild(h('details', { class: 'export-section', open: ecartes > 0 || l.length <= 6 },
          h('summary', {}, h('b', { text: sec }), ' — ' + l.length + ' élément(s)' + (ecartes ? ', ' + ecartes + ' écarté(s)' : '')),
          h('ul', { class: 'liste-export' }, l.map(function (x) {
            var cb = h('input', { type: 'checkbox', checked: x.retenu, 'aria-label': 'Retenir : ' + x.libelle });
            cb.addEventListener('change', function () { x.retenu = cb.checked; x.change = true; dessiner(); });
            return h('li', { class: x.retenu ? '' : 'ecarte' }, h('label', { class: 'case' }, cb, h('span', {}, h('b', { text: x.libelle }), x.section === 'Fiche' || x.section === 'Données ajoutées' ? h('span', { class: 'muted', text: ' : ' + (x.cellules[1] || '—') }) : null)),
              x.motif ? h('span', { class: 'badge', title: 'Écarté par défaut : ' + MOTIFS_EXCLUSION[x.motif], text: MOTIFS_EXCLUSION[x.motif] }) : null);
          }))));
      });
    }
    dessiner();
    U.modale('Droit d’accès — vérification avant l’export', h('div', { class: 'pile' },
      h('p', { class: 'muted', text: 'Les données de ' + ((p.nom || '') + ' ' + (p.prenom || '')).trim() + ' sont listées élément par élément. Sont écartés par défaut : les informations marquées « information d’un tiers » (qui concernent un tiers ou en proviennent), les données cliniques (communiquées par le dossier patient informatisé) et les échanges internes de la messagerie. Cochez ou décochez, puis exportez : vos choix sont inscrits au journal (sans le contenu des éléments).' }), zone),
      [{ texte: 'Annuler' }, { texte: 'Exporter', classe: 'primaire', action: function () {
        var ecartes = els.filter(function (x) { return !x.retenu; });
        telecharger('donnees_patient_' + (p.ipp || p.id) + '.csv', fichierPatient(p, els), 'patients', p.service || null);
        U.App.session.tracer('EXPORT_PATIENT', { libelle: 'Données de ' + ((p.nom || '') + ' ' + (p.prenom || '')).trim() + (p.ipp ? ' (IPP ' + p.ipp + ')' : '') + ' — droit d’accès, vérifié avant l’export : ' + (els.length - ecartes.length) + ' élément(s) retenu(s), ' + ecartes.length + ' écarté(s)',
          verification: { retenus: els.length - ecartes.length, ecartes: ecartes.map(function (x) { return { section: x.section, element: x.libelle, motif: x.motif || 'choix de l’agent' }; }), modifies: els.filter(function (x) { return x.change; }).length } });
        U.toast('Export enregistré au journal, avec la vérification.');
      } }], { large: true });
  }

  U.qualite = { panneauArchive: panneauArchive, champMotif: champMotif, modaleEntretien: modaleEntretien, detailMesure: detailMesure, entretiensARenseigner: entretiensARenseigner, panneauAdmin: panneauAdmin, sectionsStats: sectionsStats, modaleRapport: modaleRapport, exporterPatient: exporterPatient, elementsPatient: elementsPatient };
})();
