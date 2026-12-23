// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Isolement et contention — mesures d'un patient dans le temps (0.138.0, lot « Unité » du report de la maquette,
 * demande du porteur du 22 décembre 2026) : entrées du registre réparties sur une période (séjour, tous les séjours,
 * 12 mois, dates choisies) à la résolution voulue, de l'heure à l'année, et bilan de la période.
 *
 * Les durées viennent des entrées du registre, qui ne se chevauchent pas : une contention en chambre de soins intensifs
 * et l'isolement qui l'accompagne forment une seule entrée (catégorie C). Aucune règle nouvelle, aucun calcul de délai.
 * Logique sans interface, testable sous Node ; écran : ui-mesures-patient.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'));
  else (root.SIC = root.SIC || {}).mesuresPatient = factory(root.SIC.model);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';

  var H = 36e5, MAX = 400;
  // Du plus fin au plus large ; `ms` : durée la plus courte d'une barre, pour estimer leur nombre
  var RESOLUTIONS = [{ code: 'heure', libelle: 'Heure', ms: H }, { code: 'jour', libelle: 'Jour', ms: 24 * H }, { code: 'semaine', libelle: 'Semaine', ms: 168 * H }, { code: 'mois', libelle: 'Mois', ms: 28 * 24 * H }, { code: 'annee', libelle: 'Année', ms: 365 * 24 * H }];
  function rang(code) { for (var i = 0; i < RESOLUTIONS.length; i++) if (RESOLUTIONS[i].code === code) return i; return -1; }

  /** Début de la barre qui contient l'instant `t` (heure locale ; la semaine commence le lundi). */
  function debutDe(t, code) {
    var d = new Date(t), a = d.getFullYear(), m = d.getMonth(), j = d.getDate();
    if (code === 'heure') return Math.floor(t / H) * H;
    if (code === 'jour') return new Date(a, m, j).getTime();
    if (code === 'semaine') return new Date(a, m, j - (d.getDay() + 6) % 7).getTime();
    return new Date(a, code === 'mois' ? m : 0, 1).getTime();
  }
  /** Début de la barre suivante : dates locales, juste aussi aux changements d'heure (un jour de 23 ou 25 heures). */
  function suivant(t, code) {
    if (code === 'heure') return t + H;
    var d = new Date(t), a = d.getFullYear(), m = d.getMonth(), j = d.getDate();
    if (code === 'jour') return new Date(a, m, j + 1).getTime();
    if (code === 'semaine') return new Date(a, m, j + 7).getTime();
    return code === 'mois' ? new Date(a, m + 1, 1).getTime() : new Date(a + 1, 0, 1).getTime();
  }
  /** Résolution proposée pour une période : la plus fine qui reste lisible (62 barres au plus). */
  function proposee(de, a) { for (var i = 0; i < RESOLUTIONS.length; i++) if ((a - de) / RESOLUTIONS[i].ms <= 62) return RESOLUTIONS[i].code; return 'annee'; }
  /** Résolution possible : élargie tant que la période demanderait plus de 400 barres. */
  function possible(de, a, code) { var i = Math.max(0, rang(code)); while (i < RESOLUTIONS.length - 1 && (a - de) / RESOLUTIONS[i].ms > MAX) i++; return RESOLUTIONS[i].code; }

  /** Entrées du registre d'un patient dans des services, toutes années : [{ debut, fin, categorie, contention, numero, service }]. */
  function entrees(st, patientId, services, maintenant) {
    var res = [], premiere = null;
    M.listeMesures(st).forEach(function (m) { if (m.patientId === patientId && typeof m.debut === 'number') premiere = premiere === null ? m.debut : Math.min(premiere, m.debut); });
    if (premiere === null) return res;
    services.forEach(function (sv) {
      for (var an = new Date(premiere).getFullYear(); an <= new Date(maintenant).getFullYear(); an++) M.registre(st, sv, an, maintenant).forEach(function (e) {
        if (e.patientId === patientId) res.push({ debut: e.debut, fin: e.fin, categorie: e.categorie, contention: /[CDE]/.test(e.categorie), numero: e.numero || '', service: sv });
      });
    });
    return res.sort(function (a, b) { return a.debut - b.debut; });
  }

  /** Répartition sur la période : { resolution, elargie, barres: [{ du, au, iso, cont }] } en heures. */
  function repartir(liste, de, a, code, maintenant) {
    var res = code === 'auto' || rang(code) < 0 ? proposee(de, a) : possible(de, a, code), barres = [], t = debutDe(de, res);
    while (t < a) { var s = suivant(t, res); barres.push({ du: t, au: s, iso: 0, cont: 0 }); t = s; }
    liste.forEach(function (e) {
      var x = Math.max(e.debut, de), y = Math.min(e.fin === null ? maintenant : e.fin, a);
      if (y > x) barres.forEach(function (b) { var ms = Math.min(y, b.au) - Math.max(x, b.du); if (ms > 0) b[e.contention ? 'cont' : 'iso'] += ms / H; });
    });
    return { resolution: res, elargie: rang(code) >= 0 && res !== code, barres: barres };
  }

  /** Bilan de la période : durées limitées à la période, entrées en cours pendant la période, jours concernés. */
  function bilan(liste, de, a, maintenant) {
    var r = { entrees: 0, iso: 0, cont: 0, total: 0, plusLongue: 0, jours: 0 }, jours = {};
    liste.forEach(function (e) {
      var x = Math.max(e.debut, de), y = Math.min(e.fin === null ? maintenant : e.fin, a);
      if (y <= x) return;
      r.entrees++; r[e.contention ? 'cont' : 'iso'] += (y - x) / H; r.plusLongue = Math.max(r.plusLongue, (y - x) / H);
      for (var t = debutDe(x, 'jour'); t < y; t = suivant(t, 'jour')) jours[t] = 1;
    });
    r.total = r.iso + r.cont; r.jours = Object.keys(jours).length;
    return r;
  }

  function minuit(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]).getTime() : null; }
  /**
   * Période affichée : { de, a } ; `choix` : 'sejour' (en cours, sinon le dernier), 'sejours' (du premier séjour à
   * aujourd'hui), 'mois12', 'dates' (`du`, `au` inclus). Une mesure commencée avant la période y compte pour sa part.
   */
  function periode(p, choix, maintenant, du, au) {
    var s = ((p && p.sejours) || []).filter(function (x) { return minuit(x.entree) !== null; }).sort(function (a, b) { return a.entree < b.entree ? -1 : 1; });
    function fin(x) { var f = minuit(x.sortie); return f === null ? maintenant : Math.min(maintenant, suivant(f, 'jour')); }
    if (choix === 'dates' && minuit(du) !== null && minuit(au) !== null && du <= au) return { de: minuit(du), a: Math.min(maintenant, suivant(minuit(au), 'jour')) };
    if (choix === 'sejour' && s.length) { var x = s.filter(function (y) { return !y.sortie; }).pop() || s[s.length - 1]; return { de: minuit(x.entree), a: fin(x) }; }
    if (choix === 'sejours' && s.length) return { de: minuit(s[0].entree), a: s.reduce(function (m, y) { return Math.max(m, fin(y)); }, 0) };
    var d = new Date(maintenant); return { de: new Date(d.getFullYear() - 1, d.getMonth(), d.getDate()).getTime(), a: maintenant };
  }

  return { RESOLUTIONS: RESOLUTIONS, MAX: MAX, proposee: proposee, possible: possible, entrees: entrees, repartir: repartir, bilan: bilan, periode: periode };
});
