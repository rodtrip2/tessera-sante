// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Isolement et contention — onglet de la fiche du patient (0.138.0) : mesure en cours, cumuls, bilan et graphique
 * d'une période à la résolution choisie, liste des mesures et des entrées du registre. Affiché aux agents qui détiennent
 * la clé du module, pour les mesures de leurs services. Logique : mesures-patient.js.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, M = SIC.model, G = SIC.mesuresPatient, NS = 'http://www.w3.org/2000/svg';
  var choix = { periode: 'sejour', resolution: 'auto', du: '', au: '' };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function s(tag, attrs, texte) { var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (texte != null) e.textContent = texte; return e; }
  function deux(n) { return String(n).padStart(2, '0'); }
  function duree(x) { return U.fichePatient.duree(x); }
  function jma(t) { var d = new Date(t); return deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + '/' + d.getFullYear(); }
  /** Libellé court (axe) et complet (détail) d'une barre. */
  function court(t, r) { var d = new Date(t); return r === 'heure' ? (d.getHours() ? d.getHours() + ' h' : deux(d.getDate()) + '/' + deux(d.getMonth() + 1)) : r === 'annee' ? String(d.getFullYear()) : r === 'mois' ? MOIS[d.getMonth()] + ' ' + deux(d.getFullYear() % 100) : deux(d.getDate()) + '/' + deux(d.getMonth() + 1); }
  function complet(b, r) { var d = new Date(b.du); return r === 'heure' ? jma(b.du) + ' de ' + d.getHours() + ' h à ' + new Date(b.au).getHours() + ' h' : r === 'jour' ? jma(b.du) : r === 'semaine' ? 'semaine du ' + jma(b.du) : r === 'mois' ? MOIS[d.getMonth()] + ' ' + d.getFullYear() : 'année ' + d.getFullYear(); }

  function graphique(rep) {
    var brut = Math.max.apply(null, rep.barres.map(function (b) { return b.iso + b.cont; }).concat([0.25]));
    var pas = [0.25, 0.5, 1, 2, 3, 6, 12, 24, 42, 72, 96, 120, 168, 240, 336, 480, 720, 1440, 2196].filter(function (x) { return x * 4 >= brut - 1e-6; })[0] || Math.ceil(brut / 4);
    var n = rep.barres.length, max = pas * 4, W = 720, Hh = 210, g = 56, bas = 176, larg = (W - g - 10) / n, saut = Math.max(1, Math.ceil(n / 12));
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + Hh, role: 'img', class: 'graphique', 'aria-label': 'Heures de mesure, par ' + G.RESOLUTIONS.filter(function (x) { return x.code === rep.resolution; })[0].libelle.toLowerCase() });
    for (var k = 0; k <= 4; k++) { var y = bas - (bas - 20) * k / 4; svg.appendChild(s('line', { x1: g, x2: W - 10, y1: y, y2: y, class: 'grille' })); svg.appendChild(s('text', { x: g - 6, y: y + 4, 'text-anchor': 'end', class: 'axe' }, pas < 1 ? Math.round(pas * k * 60) + ' min' : pas * k + ' h')); }
    rep.barres.forEach(function (b, i) {
      var x = g + i * larg + larg * 0.1, w = Math.max(larg * 0.8, 0.6), a = (bas - 20) * b.iso / max, c = (bas - 20) * b.cont / max, t = complet(b, rep.resolution) + ' : isolement seul ' + duree(b.iso) + ', contention ' + duree(b.cont);
      [[b.iso, bas - a, a, 'barre-iso'], [b.cont, bas - a - c, c, 'barre-cont']].forEach(function (z) { if (!z[0]) return; var r = s('rect', { x: x, y: z[1], width: w, height: z[2], class: z[3] }); r.appendChild(s('title', {}, t)); svg.appendChild(r); });
      if (i % saut === 0) svg.appendChild(s('text', { x: g + i * larg + larg / 2, y: bas + 16, 'text-anchor': 'middle', class: 'axe' }, court(b.du, rep.resolution)));
    });
    return h('figure', { class: 'figure' }, svg, h('figcaption', {}, h('span', { class: 'puce iso' }), ' Isolement seul (A, B)  ', h('span', { class: 'puce cont' }), ' Contention (C, D, E)'));
  }
  function indicateur(v, l) { return h('div', { class: 'indicateur' }, h('div', { class: 'valeur', text: v }), h('div', { class: 'libelle', text: l })); }

  /** Contenu de l'onglet pour une fiche. */
  function section(p) {
    if (U.tracerConsultation) U.tracerConsultation(p, 'isocont');   // traçabilité des consultations (ANS-3, 0.101.0)
    var st = U.st(), maintenant = Date.now(), svs = U.App.session.mesServices(), liste = G.entrees(st, p.id, svs, maintenant), zone = h('div', { class: 'pile' });
    if (!M.listeMesures(st).some(function (m) { return m.patientId === p.id && svs.indexOf(m.service) >= 0; })) return h('p', { class: 'muted', text: 'Aucune mesure d’isolement ou de contention dans vos services.' });
    var c = M.cumulsPatient(st, p.id, maintenant), blocs = U.fichePatient.tablesMesures(p, svs, function (fn) { var d = zone.closest('dialog'); if (d) d.dispatchEvent(new Event('cancel')); setTimeout(fn, 0); });
    function dessiner() {
      var sej = (p.sejours || []).length, pc = !sej && /^sejour/.test(choix.periode) ? 'mois12' : choix.periode, auj = SIC.mouvements.local(maintenant).slice(0, 10), mois = SIC.mouvements.local(maintenant - 90 * 864e5).slice(0, 10);
      var du = choix.du || mois, au = choix.au || auj, pe = G.periode(p, pc, maintenant, du, au), rep = G.repartir(liste, pe.de, pe.a, choix.resolution, maintenant), b = G.bilan(liste, pe.de, pe.a, maintenant);
      var maj = function (k) { return function (e) { choix[k] = e.target.value; dessiner(); }; };
      function sel(lib, k, v, l) { return h('label', { class: 'en-ligne nowrap' }, lib, h('select', { onchange: maj(k) }, l.map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === v }); }))); }
      U.vider(zone);
      zone.appendChild(h('div', { class: 'barre' }, sel('Période', 'periode', pc, (sej ? [['sejour', 'Séjour en cours ou dernier séjour'], ['sejours', 'Tous les séjours']] : []).concat([['mois12', '12 derniers mois'], ['dates', 'Entre deux dates…']])),
        pc === 'dates' ? h('span', { class: 'en-ligne' }, 'du', h('input', { type: 'date', value: du, max: auj, 'aria-label': 'Mesures du', onchange: maj('du') }), 'au', h('input', { type: 'date', value: au, max: auj, 'aria-label': 'Mesures au', onchange: maj('au') })) : null,
        sel('Une barre par', 'resolution', choix.resolution, [['auto', 'Automatique']].concat(G.RESOLUTIONS.map(function (x) { return [x.code, x.libelle]; })))));
      if (pc === 'dates' && du > au) { zone.appendChild(h('p', { class: 'erreur', text: 'La première date est après la seconde.' })); return; }
      zone.appendChild(h('div', { class: 'indicateurs' }, indicateur(duree(b.total), 'Durée totale, du ' + jma(pe.de) + ' au ' + jma(pe.a - 1)), indicateur(duree(b.iso), 'Isolement seul (A, B)'), indicateur(duree(b.cont), 'Contention (C, D, E)'),
        indicateur(String(b.entrees), 'Entrées du registre'), indicateur(String(b.jours), 'Jours concernés'), indicateur(duree(b.plusLongue), 'Entrée la plus longue')));
      if (rep.elargie) zone.appendChild(h('p', { class: 'info', text: 'Période trop longue pour cette précision : une barre par ' + G.RESOLUTIONS.filter(function (x) { return x.code === rep.resolution; })[0].libelle.toLowerCase() + '.' }));
      if (b.entrees) {
        var gr = graphique(rep); zone.appendChild(gr);
        if (U.graphiquePdf) zone.appendChild(h('div', { class: 'figure-actions' }, U.graphiquePdf.bouton(gr, { titre: 'Isolement et contention — ' + ((p.nom || '?') + ' ' + (p.prenom || '')).trim(), sousTitre: 'Du ' + jma(pe.de) + ' au ' + jma(pe.a - 1) + ' — entrées du registre des services de l’agent', service: svs.length === 1 ? svs[0] : null, confidentiel: true, nom: 'mesures_' + (p.ipp || p.id), categorie: 'graphiques' })));
      } else zone.appendChild(h('p', { class: 'muted', text: 'Aucune mesure sur cette période.' }));
      zone.appendChild(h('small', { class: 'muted', text: 'Entrées du registre de vos services, comptées pour leur part dans la période. Une pause arrête l’entrée. Indicateurs de charge, sans valeur clinique.' }));
    }
    dessiner();
    return h('div', { class: 'pile' }, h('div', { class: 'recap' }, h('div', { text: 'Cumuls à cet instant : isolement ' + duree(c.iso48) + ' sur 48 h, ' + duree(c.iso15) + ' sur 15 jours ; contention ' + duree(c.cont48) + ' sur 48 h, ' + duree(c.cont15) + ' sur 15 jours.' })), zone, blocs);
  }

  var rendu = function (x) { var p = ((U.st() && U.st().patients) || {})[x.id]; return p ? section(p) : h('p', { class: 'muted', text: 'Fiche introuvable.' }); };
  SIC.modules.completerInterface('isocont', { encarts: { patient: rendu }, ongletPatient: rendu });
})();
