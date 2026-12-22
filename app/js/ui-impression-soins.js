// SPDX-License-Identifier: EUPL-1.2
/*
 * Plan de soins imprimé sur 24 h — interface (0.135.0). Contenu des pages : impression-soins.js. Un patient ou tous ceux du
 * service ; aperçu, puis impression en A4 paysage. L'impression est inscrite au journal, sans son contenu.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, P = SIC.prescriptions, PS = SIC.planSoins, PA = SIC.pancarte, L = SIC.listesSoins, IS = SIC.impressionSoins, RX = U.prescriptions;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function fr(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : ''; }

  function feuille(f, sj, choix, homonymes) {
    var t = Date.now(), sv = f.service, pg = IS.page({ plan: RX.etat().plan, ps: P.dePatient(RX.etat(), RX.idsDe(f), sj.id), de: IS.depart(choix.de, t), maintenant: t, o: PS.options(cfg(), sv), resume: RX.resume, statut: function (p) { return P.statut(p, t); },
      voie: function (p) { return p.voie ? p.voie : ''; }, categories: P.CATEGORIES.filter(function (c) { return choix[c.code]; }), mesures: choix.mesures ? PA.options(cfg(), sv, s().preferences && s().preferences.pancarte).lignes.map(function (c) { var l = PA.ligne(c); return l.libelle + (l.unite ? ' (' + PA.unite(l.code, PA.options(cfg(), sv).unites) + ')' : ''); }) : [], vierges: choix.vierges });
    var signatures = []; for (var i = 1; i <= 6; i++) signatures.push(h('span', { text: i + '. Nom, fonction, paraphe :' }));
    var entete = h('div', { class: 'im-tete' }, h('div', {}, h('b', { class: 'im-nom', text: RX.nomP(f) }), h('div', { text: ['né(e) le ' + (fr(f.naissance) || '…'), sj.chambre ? 'chambre ' + sj.chambre : '', U.libService(sv), 'entrée le ' + fr(sj.entree)].filter(Boolean).join(' · ') })), h('div', { class: 'im-droite' }, h('b', { text: 'Plan de soins sur 24 h' }), h('div', { text: 'du ' + pg.du + ' au ' + pg.au })));
    return h('section', { class: 'im-page' }, entete,
      h('div', { class: 'im-cadre', text: 'Allergies (à recopier du dossier) :' }),
      homonymes.length ? h('div', { class: 'im-cadre im-fort', text: '⚠ HOMONYME dans le service : ' + homonymes.join(', ') + '. Vérifiez la date de naissance.' }) : null,
      pg.nePlus.length ? h('div', { class: 'im-cadre' }, h('b', { text: 'Ne plus donner : ' }), pg.nePlus.join(' ; ')) : null,
      h('table', { class: 'im-grille sans-tri sans-largeurs' }, h('colgroup', {}, h('col', { class: 'im-col-nom' }), h('col', { span: 24 })), h('thead', {},
        // Repris en haut de chaque feuille : une page ne circule jamais sans l'identité du patient
        h('tr', { class: 'im-identite' }, h('th', { scope: 'colgroup', colspan: 25, text: RX.nomP(f) + ', né(e) le ' + (fr(f.naissance) || '…') + (sj.chambre ? ', chambre ' + sj.chambre : '') + ' · du ' + pg.du + ' au ' + pg.au })),
        h('tr', {}, h('th', { scope: 'col', text: 'Voie, traitement ou soin' }), pg.heures.map(function (x) { return h('th', { scope: 'col', text: x }); }))),
        pg.sections.map(function (x) {
          return h('tbody', {}, h('tr', { class: 'im-section' }, h('th', { scope: 'rowgroup', colspan: 25, text: x.titre })), x.lignes.map(function (l) {
            return h('tr', {}, h('th', { scope: 'row' }, h('b', { text: [l.voie, l.nom].filter(Boolean).join(' · ') || '\u00a0' }), l.detail ? h('small', { text: l.detail }) : null), l.cases.map(function (c) { return h('td', { text: c }); }));
          }));
        })),
      pg.sections.length ? null : h('p', { text: 'Aucune ligne à imprimer.' }),
      h('p', { class: 'im-legende', text: IS.LEGENDE }), h('div', { class: 'im-signatures' }, signatures),
      h('p', { class: 'im-legende', text: 'Imprimé par ' + (RX.moi() || 'l’agent connecté') + ' le ' + PS.lib(PS.local(t)) + '. Document nominatif : à reporter dans Tessera ou dans le DPI, puis à classer ou à détruire selon la règle de l’établissement.' }));
  }

  /** Patients dont l'agent peut lire les prescriptions ; `fiches` null : ceux du service affiché. */
  function lisibles(fiches) { return (fiches || RX.patients()).filter(function (f) { return RX.sejourEnCours(f) && RX.acces(f).ok; }); }
  function modale(fiches) {
    var l = lisibles(fiches);
    if (!l.length) { U.alerte('Aucun plan de soins à imprimer.'); return; }
    var choix = { de: 'maintenant', vierges: 8, traitement: true, soin: true, examen: true, mesures: true }, apercu = h('div', { class: 'im-apercu', tabindex: 0, role: 'region', 'aria-label': 'Aperçu' });
    // Homonymes cherchés parmi tous les patients présents du service, pas seulement ceux qu'on imprime
    var hom = SIC.identite ? SIC.identite.homonymes(RX.patients()) : {}, noms = function (f) { return (hom[f.id] || []).map(function (id) { return RX.fiches()[id] ? RX.nomP(RX.fiches()[id]) + ' (' + (fr(RX.fiches()[id].naissance) || 'date de naissance inconnue') + ')' : ''; }).filter(Boolean); };
    function pages(x) { return x.map(function (f) { return feuille(f, RX.sejourEnCours(f), choix, noms(f)); }); }
    function maj() { apercu.replaceChildren.apply(apercu, pages(l.slice(0, 1))); }
    var de = h('select', { onchange: function () { choix.de = de.value; maj(); } }, IS.DEPARTS.map(function (d) { return h('option', { value: d.code, text: d.libelle }); }));
    var vi = h('select', { onchange: function () { choix.vierges = +vi.value; maj(); } }, [0, 4, 8, 12].map(function (n) { return h('option', { value: n, text: n ? String(n) : 'aucune', selected: n === 8 }); }));
    maj();
    return U.modale(l.length > 1 ? 'Imprimer ' + l.length + ' plans de soins sur 24 h' : 'Imprimer le plan de soins — ' + RX.nomP(l[0]), h('div', { class: 'pile' },
      h('div', { class: 'grille-2' }, h('label', {}, '24 heures à partir de', de), h('label', {}, 'Lignes vierges pour les ajouts à la main', vi)),
      h('fieldset', {}, h('legend', { text: 'Contenu' }), h('div', { class: 'en-ligne' }, P.CATEGORIES.map(function (c) { return [c.code, c.libelle]; }).concat([['mesures', 'Mesures à noter']]).map(function (c) {
        var cb = h('input', { type: 'checkbox', checked: true, onchange: function () { choix[c[0]] = cb.checked; maj(); } }); return h('label', { class: 'case' }, cb, h('span', { text: c[1] }));
      }))),
      h('b', { text: l.length > 1 ? 'Aperçu du premier patient (A4 paysage)' : 'Aperçu (A4 paysage)' }), apercu),
      [{ texte: 'Fermer' }, { texte: 'Imprimer', classe: 'primaire', action: async function () {
        // Une trace par service : l'impression sort des données de santé de l'outil
        var par = {}; l.forEach(function (f) { (par[f.service] = par[f.service] || []).push(f.id); });
        for (var sv in par) await s().enregistrer('PRESCRIPTIONS_IMPRESSION', { service: sv, patients: par[sv], de: PS.local(IS.depart(choix.de, Date.now())) });
        var doc = h('div', { class: 'im-doc' }, pages(l));
        setTimeout(function () { U.imprimer(doc); }, 50);
      } }], { large: true });
  }
  function bouton(fiches, libelle) { return s().apercu || !lisibles(fiches).length ? null : h('button', { class: 'btn', type: 'button', onclick: function () { modale(fiches); } }, libelle); }
  U.impressionSoins = { modale: modale, bouton: bouton };
})();
