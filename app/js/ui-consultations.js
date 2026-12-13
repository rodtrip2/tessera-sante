// SPDX-License-Identifier: EUPL-1.2
/*
 * Traçabilité des consultations des dossiers patients — interface (lot ANS-3, 0.101.0 ; décisions du porteur du
 * 13 décembre 2026). Règles : consultations.js ; écriture et lecture des traces : session.js.
 * - `U.tracerConsultation(fiche, ecran, detail)` : appelé par les écrans tracés (fiche Patients, mesures d'Isocont,
 *   données cliniques du séjour, décompte et export du droit d'accès) ;
 * - onglet « Consultations » de la fenêtre Patients : registre des consultations (administrateur et rôles lecteurs) ;
 *   son ouverture est elle-même tracée ;
 * - rubrique « Traçabilité des consultations » de l'onglet Patients de l'administration : conservation, écrans tracés,
 *   rôles lecteurs, purge des traces échues ;
 * - traces en attente écrites quand la page est masquée ou fermée (et à la déconnexion, ui.js).
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, CS = SIC.consultations;
  var jour = SIC.model.dateLocaleISO(Date.now());
  var filtres = { du: jour.slice(0, 7), au: jour.slice(0, 7), patient: '', agent: '', ecran: '', hors: false };
  var resultat = null, enCours = false;

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function fiches() { return (s() && s().etat && s().etat.patients) || {}; }
  function nomPatient(id) { var f = fiches()[id]; return f ? [f.nom, f.prenom].filter(Boolean).join(' ') + (f.ipp ? ' (IPP ' + f.ipp + ')' : '') : id; }
  function nomAgent(id) { try { return s().nomAuteur(id) || id; } catch (e) { return id; } }
  function fr(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function roles() { try { return s().roles() || []; } catch (e) { return []; } }
  function estAdmin() { return roles().indexOf('ADMIN') >= 0; }
  /** Lecteur du registre : administrateur, ou rôle lecteur réglé. */
  function lecteur() { var l = CS.options(cfg()).lecteurs, r = roles(); return estAdmin() || r.some(function (x) { return l.indexOf(x) >= 0; }); }

  // ------------------------------------------------------------ Trace d'une consultation
  /** Trace l'ouverture du dossier d'un patient (sans effet si la fonction est désactivée ou l'écran non tracé). */
  function tracer(f, ecran, detail) {
    try {
      if (!f || !f.id || !s() || !s().tracerConsultation) return;
      var c = s().compteEffectif() || {}, sv = f.service || '';
      var hors = !!sv && (c.services || []).indexOf(sv) < 0 && !SIC.model.voitTousServices(c.roles || [], cfg());
      s().tracerConsultation({ ecran: ecran, patient: f.id, service: sv, hors: hors, detail: detail || '' });
    } catch (e) { /* la consultation n'est jamais empêchée par sa trace */ }
  }
  function ecrireEnAttente() { try { if (s() && s().ecrireConsultations) s().ecrireConsultations().catch(function () { /* nouvel essai */ }); } catch (e) { /* session fermée */ } }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') ecrireEnAttente(); });
  self.addEventListener('pagehide', ecrireEnAttente);

  // ------------------------------------------------------------ Registre des consultations (fenêtre Patients)
  async function charger() {
    if (enCours) return;
    if (filtres.du > filtres.au) { U.toast('La période est inversée.'); return; }
    enCours = true; U.rendreContenu();
    try {
      var sv = U.App.service && U.App.service !== '*' ? U.App.service : '';
      s().tracerConsultation({ ecran: 'registre', patient: filtres.patient, service: filtres.patient ? ((fiches()[filtres.patient] || {}).service || sv) : sv,
        detail: 'période ' + filtres.du + ' à ' + filtres.au + (filtres.agent ? ', agent ' + nomAgent(filtres.agent) : '') });
      resultat = await s().lireConsultations(filtres.du, filtres.au);
      resultat.chargeLe = Date.now();
    } catch (e) { U.toast('Registre des consultations illisible : ' + e.message); resultat = null; }
    finally { enCours = false; U.rendreContenu(); }
  }
  function affichees() {
    if (!resultat) return [];
    var sv = U.App.service && U.App.service !== '*' ? U.App.service : '';
    return CS.filtrer(resultat.traces, { patient: filtres.patient, agent: filtres.agent, ecran: filtres.ecran, hors: filtres.hors, service: sv });
  }
  function exporter(l) {
    var csv = SIC.csv.ecrire(CS.lignes(l, { agent: nomAgent, patient: nomPatient, service: U.libService }));
    U.exporter('registres', 'consultations_' + filtres.du + (filtres.au !== filtres.du ? '_' + filtres.au : '') + '.csv', csv, 'text/csv;charset=utf-8', { service: U.App.service !== '*' ? U.App.service : null });
  }
  function vue() {
    if (!lecteur()) return h('div', {}, h('h1', { text: 'Consultations des dossiers' }), h('p', { class: 'muted', text: 'Registre réservé à l’administrateur et aux rôles lecteurs réglés par l’établissement.' }));
    var ids = Object.keys(fiches()).sort(function (a, b) { return nomPatient(a).localeCompare(nomPatient(b)); });
    var agents = resultat ? resultat.traces.map(function (t) { return t.agent; }).filter(function (x, i, l) { return l.indexOf(x) === i; }).sort(function (a, b) { return nomAgent(a).localeCompare(nomAgent(b)); }) : [];
    function sel(cle, options, libelle) {
      return h('label', { class: 'en-ligne' }, libelle, h('select', { 'aria-label': libelle, onchange: function (e) { filtres[cle] = e.target.value; U.rendreContenu(); } },
        [['', 'Tous']].concat(options).map(function (o) { return h('option', { value: o[0], text: o[1], selected: filtres[cle] === o[0] }); })));
    }
    function mois(cle, libelle) { return h('label', { class: 'en-ligne' }, libelle, h('input', { type: 'month', value: filtres[cle], 'aria-label': libelle, onchange: function (e) { filtres[cle] = e.target.value || filtres[cle]; resultat = null; U.rendreContenu(); } })); }
    var l = affichees(), o = CS.options(cfg());
    var avert = [];
    if (resultat && resultat.ecarts.length) avert.push(h('p', { class: 'alerte', role: 'alert', text: 'Lots de traces manquants (supprimés hors de l’outil ?) : ' + resultat.ecarts.map(function (x) { return nomAgent(x.agent) + ' (n° ' + x.manquants.slice(0, 5).join(', ') + (x.manquants.length > 5 ? '…' : '') + ')'; }).join(' ; ') + '. Prévenez le responsable de la sécurité informatique.' }));
    if (resultat && resultat.nonVerifiees) avert.push(h('p', { class: 'alerte', role: 'alert', text: resultat.nonVerifiees + ' lot(s) dont la signature n’est pas vérifiée : à examiner avec le responsable de la sécurité informatique.' }));
    if (resultat && resultat.illisibles) avert.push(h('p', { class: 'alerte', text: resultat.illisibles + ' fichier(s) de traces illisible(s).' }));
    return h('div', {}, h('div', { class: 'barre' }, h('h1', { text: 'Consultations des dossiers' })),
      !CS.actif(cfg()) ? h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations ») : aucune nouvelle trace n’est écrite. Les traces existantes restent consultables jusqu’à leur échéance.' }) : null,
      h('p', { class: 'muted', text: 'Chaque ouverture du dossier d’un patient (fiche, mesures d’isolement et de contention, données cliniques, exports à son nom) est tracée. Les traces sont conservées ' + o.conservationAns + ' an' + (o.conservationAns > 1 ? 's' : '') + ', puis purgées. La consultation de ce registre est elle-même tracée.' }),
      h('section', { class: 'panneau' },
        h('div', { class: 'actions gauche' }, mois('du', 'Du mois'), mois('au', 'Au mois'),
          h('button', { class: 'btn primaire', type: 'button', disabled: enCours, onclick: charger }, enCours ? 'Lecture…' : 'Afficher')),
        h('div', { class: 'actions gauche' }, sel('patient', ids.map(function (k) { return [k, nomPatient(k)]; }), 'Patient'), sel('agent', agents.map(function (a) { return [a, nomAgent(a)]; }), 'Agent'),
          sel('ecran', CS.ECRANS.map(function (e) { return [e.code, e.libelle]; }).concat([['registre', CS.AUTRES.registre], ['purge', CS.AUTRES.purge]]), 'Écran'),
          h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: filtres.hors, onchange: function (e) { filtres.hors = e.target.checked; U.rendreContenu(); } }), h('span', { text: 'Hors des services de l’agent seulement' })))),
      avert,
      resultat ? h('section', { class: 'panneau' }, h('div', { class: 'barre' }, h('h2', { text: l.length + ' consultation(s)' }), h('div', { class: 'espace' }),
          l.length ? h('button', { class: 'btn', type: 'button', onclick: function () { exporter(l); } }, 'Exporter (CSV)') : null),
        l.length ? h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Agent', 'Patient', 'Service', 'Écran', 'Précision', ''].map(function (t) { return h('th', { text: t }); }))),
          h('tbody', {}, l.slice(0, 1000).map(function (t) {
            return h('tr', {}, h('td', { class: 'nowrap', text: fr(t.at) }), h('td', { text: nomAgent(t.agent) }), h('td', { text: t.patient ? nomPatient(t.patient) : '—' }), h('td', { text: t.service ? U.libService(t.service) : '' }),
              h('td', { text: CS.libelleEcran(t.ecran) }), h('td', { text: t.detail || '' }),
              h('td', {}, t.hors ? h('span', { class: 'badge warn', text: 'hors de ses services' }) : null, t.verifie === 'ok' ? null : h('span', { class: 'badge', title: 'Signature à confirmer par l’administrateur', text: 'signature à confirmer' })));
          })))) : h('p', { class: 'muted', text: 'Aucune consultation pour ces critères.' }),
        l.length > 1000 ? h('small', { class: 'muted', text: 'Seules les 1 000 plus récentes sont affichées ; l’export les contient toutes.' }) : null)
        : h('p', { class: 'muted', text: 'Choisissez la période, puis « Afficher ».' }));
  }

  // ------------------------------------------------------------ Réglages (administrateur)
  function panneau() {
    var o = CS.options(cfg()), zonePurge = h('div', { class: 'pile' });
    var ans = h('input', { type: 'number', min: 1, max: CS.CONSERVATION_MAX, step: 1, value: o.conservationAns, 'aria-label': 'Durée de conservation (années)' });
    var ecrans = CS.ECRANS.map(function (e) { return { e: e, cb: h('input', { type: 'checkbox', checked: o.ecrans.indexOf(e.code) >= 0 }) }; });
    var rs = SIC.model.rolesConfig(cfg()).filter(function (r) { return !r.admin; }).map(function (r) { return { r: r, cb: h('input', { type: 'checkbox', checked: o.lecteurs.indexOf(r.code) >= 0 }) }; });
    async function chercher() {
      U.vider(zonePurge);
      try {
        var m = await s().consultationsAPurger();
        zonePurge.appendChild(m.length ? h('div', { class: 'actions gauche' }, h('span', { text: m.length + ' mois de traces échus (' + m[0] + (m.length > 1 ? ' à ' + m[m.length - 1] : '') + ').' }),
          h('button', { class: 'btn danger', type: 'button', onclick: async function () {
            if (!await U.confirmer('Supprimer définitivement les traces de ' + m.length + ' mois, échues selon la durée de conservation de ' + CS.options(cfg()).conservationAns + ' an(s) ?\n\nLa purge est elle-même tracée.')) return;
            try { var faits = await s().purgerConsultations(); U.toast(faits.length + ' mois de traces purgés.'); } catch (e) { U.toast(e.message); }
            chercher();
          } }, 'Purger')) : h('p', { class: 'muted', text: 'Aucune trace échue.' }));
      } catch (e) { zonePurge.appendChild(h('p', { class: 'erreur', text: e.message })); }
    }
    return h('section', { class: 'panneau' }, h('h2', { text: 'Traçabilité des consultations des dossiers patients' }),
      h('p', { class: 'muted', text: 'Chaque ouverture du dossier d’un patient laisse une trace (agent, date et heure, patient, écran, service). Activation dans l’onglet « Validations »' + (CS.actif(cfg()) ? ' (activée).' : ' : fonction actuellement désactivée.') + ' Les listes ne sont pas tracées.' }),
      h('label', { class: 'en-ligne' }, 'Durée de conservation des traces (années)', ans),
      h('small', { class: 'muted', text: 'Par défaut : ' + CS.CONSERVATION_DEFAUT + ' ans. Durée à fixer avec le délégué à la protection des données (DPO, référent RGPD) et à inscrire au registre des traitements.' }),
      h('p', { text: 'Écrans tracés :' }), h('div', { class: 'actions gauche' }, ecrans.map(function (x) { return h('label', { class: 'case' }, x.cb, h('span', { text: x.e.libelle })); })),
      h('p', { text: 'Rôles qui lisent le registre (pour les patients de leurs services ; tous les services pour les rôles qui les voient tous) :' }),
      h('div', { class: 'actions gauche' }, rs.map(function (x) { return h('label', { class: 'case' }, x.cb, h('span', { text: x.r.libelle })); })),
      h('small', { class: 'muted', text: 'L’administrateur lit toujours le registre. Pour le délégué à la protection des données : créer un rôle dans « Rôles et accès » et le cocher ici. Les clés de lecture sont remises à la prochaine connexion d’un administrateur.' }),
      U.boutonEnregistrer(async function () {
        var n = Math.round(+ans.value);
        if (!(n >= 1 && n <= CS.CONSERVATION_MAX)) throw new Error('Durée de conservation : de 1 à ' + CS.CONSERVATION_MAX + ' ans.');
        await U.enregistrerConfig([['consultations', { conservationAns: n, ecrans: ecrans.filter(function (x) { return x.cb.checked; }).map(function (x) { return x.e.code; }), lecteurs: rs.filter(function (x) { return x.cb.checked; }).map(function (x) { return x.r.code; }) }]]);
      }),
      h('h3', { text: 'Traces échues' }),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: chercher }, 'Rechercher les traces échues')), zonePurge);
  }

  // ------------------------------------------------------------ Branchement dans la fenêtre Patients
  var ct = SIC.modules.obtenir('patients'), itf = ct.interface || {};
  itf.vues = Object.assign({}, itf.vues, { consultations: vue });
  var adm0 = itf.admin || {}, ong0 = adm0.onglets;
  itf.admin = Object.assign({}, adm0, { onglets: function (f) { return (ong0 ? ong0(f) : []).concat([['consultations', 'Traçabilité des consultations', [panneau()]]]); } });
  ct.interface = itf;
  if (!ct.vues.onglets.some(function (o) { return o.code === 'consultations'; })) ct.vues.onglets.push({ code: 'consultations', libelle: 'Consultations', visible: function () { return lecteur(); } });
  U.tracerConsultation = tracer;
  U.consultations = { vue: vue, panneau: panneau, tracer: tracer };
})();
