// SPDX-License-Identifier: EUPL-1.2
/*
 * Plan de soins imprimé sur 24 h (0.135.0, décision du porteur du 20 décembre 2026) — contenu d'une page, sans interface.
 * Une colonne par heure ; ce qui est déjà tracé, ce qui reste à faire (case à cocher et à parapher), ce qu'il ne faut plus
 * donner, les mesures à noter et des lignes vierges pour les prescriptions ajoutées à la main.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan-soins.js'));
  else (root.SIC = root.SIC || {}).impressionSoins = factory(root.SIC.planSoins);
})(typeof self !== 'undefined' ? self : this, function (PS) {
  'use strict';
  var SIGNES = { fait: '✓', partiel: '◐', nonfait: '✗' };
  var LEGENDE = '☐ à faire : cocher et parapher · ✓ fait · ✗ non fait (écrire le motif) · ◐ en partie · « :30 » : minutes · ligne « si besoin » : noter l’heure et parapher';
  var DEPARTS = [{ code: 'maintenant', libelle: 'Maintenant' }, { code: '0', libelle: 'Aujourd’hui 00:00' }, { code: '7', libelle: 'Aujourd’hui 07:00' }, { code: '14', libelle: 'Aujourd’hui 14:00' }, { code: '21', libelle: 'Aujourd’hui 21:00' }, { code: '24', libelle: 'Demain 00:00' }];

  /** Première heure (ms), à l'heure pleine. */
  function depart(code, maintenant) { var d = new Date(maintenant); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), code === 'maintenant' ? d.getHours() : +code).getTime(); }
  function heure(v) { return v.slice(11, 16); }
  /**
   * `c` : { plan (état des administrations), ps (prescriptions du séjour), de (ms), maintenant, o (réglages du plan),
   * resume(p), statut(p), voie(p), categories: [{ code, libelle }], mesures: [libellés], vierges }.
   * Renvoie { heures: [libellés], du, au, nePlus: [textes], sections: [{ titre, lignes: [{ voie, nom, detail, cases }] }] }.
   */
  function page(c) {
    var bornes = [], i;
    for (i = 0; i <= 24; i++) bornes.push(PS.local(c.de + i * PS.H));
    var items = PS.plan(c.plan, c.ps, bornes[0], bornes[24], c.maintenant, c.o), vides = function () { return bornes.slice(0, 24).map(function () { return ''; }); };
    var actives = c.ps.filter(function (p) { return ['cours', 'avenir'].indexOf(c.statut(p)) >= 0; });
    function ligne(p) {
      var cases = vides(), hier = PS.local(c.maintenant - PS.JOUR);
      items.filter(function (x) { return x.p.id === p.id; }).forEach(function (x) {
        for (var k = 23; k > 0 && x.place < bornes[k]; k--);
        var min = x.place.slice(14, 16);
        cases[k] += (cases[k] ? ' ' : '') + (SIGNES[x.statut] || '☐') + (min !== '00' ? ':' + min : '');
      });
      var deja = p.rythme.type === 'besoin' ? ((c.plan.parRx || {})[p.id] || []).filter(function (x) { return PS.etatDe(x) !== 'nonfait' && x.heure >= hier; }).map(function (x) { return heure(x.heure); }).sort() : null;
      return { voie: c.voie(p), nom: [p.libelle, p.dosage].filter(Boolean).join(' '), detail: [c.resume(p), p.consigne ? 'consigne : ' + p.consigne : '', deja ? (deja.length ? 'déjà donné depuis 24 h : ' + deja.join(', ') : 'pas donné depuis 24 h') : '', c.statut(p) === 'avenir' ? 'à partir du ' + PS.lib(p.debut) : ''].filter(Boolean).join(' · '), cases: cases };
    }
    function vierge(nom) { return { voie: '', nom: nom, detail: '', cases: vides() }; }
    var limite = c.maintenant - 7 * PS.JOUR;
    var sections = c.categories.map(function (k) {
      return { titre: k.libelle, lignes: actives.filter(function (p) { return p.categorie === k.code; }).sort(function (a, b) { return a.libelle.localeCompare(b.libelle, 'fr'); }).map(ligne) };
    }).filter(function (x) { return x.lignes.length; });
    if (c.mesures && c.mesures.length) sections.push({ titre: 'Mesures (à noter dans la case de l’heure)', lignes: c.mesures.map(vierge) });
    if (c.vierges > 0) { var v = []; for (i = 0; i < c.vierges; i++) v.push(vierge('')); sections.push({ titre: 'Ajouts à la main (prescripteur : nom, heure et signature)', lignes: v }); }
    return { heures: bornes.slice(0, 24).map(function (b) { return b.slice(11, 13); }), du: PS.lib(bornes[0]), au: PS.lib(bornes[24]), sections: sections,
      nePlus: c.ps.filter(function (p) { return c.statut(p) === 'suspendue' || (p.arret && new Date(p.arret.le).getTime() >= limite); }).map(function (p) {
        return [p.libelle, p.dosage].filter(Boolean).join(' ') + (p.arret ? ' (arrêté le ' + PS.lib(PS.local(PS.ms(p.arret.le))) + ')' : ' (suspendu jusqu’à la reprise par le prescripteur)');
      }) };
  }
  return { LEGENDE: LEGENDE, DEPARTS: DEPARTS, depart: depart, page: page };
});
