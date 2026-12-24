// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Prescriptions et surveillance — pancarte, interface (0.134.0). Logique : pancarte.js.
 * En tête du plan de soins, sur le même axe du temps : courbes (pression artérielle, pouls, température) et une ligne par
 * mesure. Saisie, correction par l'auteur, historique d'une ligne (période, par mesure ou par jour), réglages.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, P = SIC.prescriptions, PS = SIC.planSoins, PA = SIC.pancarte, C = SIC.crypto, RX = U.prescriptions;
  var NS = 'http://www.w3.org/2000/svg', vue = { ouverte: true, periode: '7', parJour: false };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function options(sv) { return PA.options(cfg(), sv, (s().preferences || {}).pancarte); }
  function obligatoire(c) { return P.options(cfg()).obligatoires[c]; }
  function mesures(c, retirees) { return PA.dePatient(RX.etat().mesures, RX.idsDe(c.f), c.sj.id, retirees); }
  function peut(c) { return c.ecrit && P.droits.peut(c.roles, 'MESURE', cfg()); }
  function svg(tag, attrs, texte) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (texte != null) e.textContent = texte; return e; }
  /** Unités affichées pour un patient ou une mesure : réglage du service. */
  function unites(sv) { return PA.options(cfg(), sv).unites; }
  function uniteL(code, u) { var x = PA.unite(code, u); return x && x !== '/15' ? x : ''; }
  function libHors(x, u) { var m = PA.mesure(x.code); return m.libelle + (x.sens === 'bas' ? ' en dessous de ' : ' au-dessus de ') + PA.fr(PA.affiche(x.code, x.seuil, u)) + (m.unite ? ' ' + PA.unite(x.code, u) : '') + ' (' + x.libelle + ')'; }
  function resume(m, u) { return PA.libValeurs(m, u); }
  /** Précisions d'une mesure ; `l` : seulement celles de cette ligne. */
  function details(m, l) {
    var pour = function (c) { return !l || l.code === c; };
    return [m.unites && m.unites.gly && pour('gly') ? 'Glycémie saisie : ' + PA.libValeur(m, 'gly', m.unites) + ' ' + m.unites.gly : '', m.lieux.pa && pour('pa') ? 'Pression artérielle prise : ' + m.lieux.pa.toLowerCase() : '', m.lieux.temp && pour('temp') ? 'Température prise : ' + m.lieux.temp.toLowerCase() : '', m.correction && pour('temp') ? 'Température mesurée ' + PA.fr(m.valeurs.temp) + ' °C, ' + (m.correction > 0 ? '+ ' : '− ') + PA.fr(Math.abs(m.correction)) + ' °C selon le réglage de l’établissement' : '',
      m.douleur && pour('dou') ? ['Douleur :', m.douleur.localisation, m.douleur.type].filter(Boolean).join(' ').replace(/^Douleur :$/, '') : '', m.note].filter(Boolean).join(' · ');
  }

  // ------------------------------------------------------------ Champs de saisie
  function champListe(libelle, choix, v) {
    var connu = !v || choix.indexOf(v) >= 0, sel = h('select', {}, [h('option', { value: '', text: 'Non précisé' })].concat(choix.map(function (x) { return h('option', { value: x, text: x, selected: x === v }); }), [h('option', { value: '*', text: 'Autre…', selected: !connu })]));
    var autre = h('input', { type: 'text', maxlength: 80, value: connu ? '' : v, 'aria-label': libelle + ', autre' });
    function maj() { autre.hidden = sel.value !== '*'; }
    sel.addEventListener('change', maj); maj();
    return { el: h('label', {}, libelle, sel, autre), sel: sel, autre: autre, lire: function () { if (sel.value === '*' && !autre.value.trim()) throw new Error(libelle + ' : précisez.'); return sel.value === '*' ? autre.value : sel.value; } };
  }
  /**
   * Champs des mesures `codes` ; `m` : mesure à corriger ; `change` : appelé à chaque frappe. La dernière mesure du patient
   * est rappelée sous chaque champ, et son lieu de prise proposé.
   */
  function champsMesures(c, codes, m, change) {
    var o = options(c.f.service), un = {}, ms = mesures(c), entrees = {}, grille = h('div', { class: 'pa-champs' }), extra = {};
    function dernierLieu(k) { var r = ''; ms.forEach(function (x) { if (x.lieux[k]) r = x.lieux[k]; }); return r; }
    function rappel(code) { var d = PA.derniere(ms.filter(function (x) { return x !== m; }), code); return h('small', { class: 'muted', text: d ? 'dernière : ' + PA.fr(PA.affiche(code, d.valeur, un)) + ' le ' + PS.lib(d.m.heure) : 'pas encore mesuré' }); }
    // Correction : dans l'unité de la première saisie
    codes.forEach(function (k) { if (PA.UNITES[k]) un[k] = m && m.valeurs[k] !== undefined ? PA.unite(k, m.unites) : PA.unite(k, o.unites); });
    var corr = h('p', { class: 'info', 'aria-live': 'polite' });
    function correction() { return entrees.temp && entrees.temp.value.trim() && extra.temp ? (m && extra.temp.lire() === (m.lieux.temp || '') ? m.correction : PA.correctionDe(o, extra.temp.lire())) : 0; }
    function maj() {
      var k = 0, v = entrees.temp ? PA.nombre(entrees.temp.value) : NaN; try { k = correction(); } catch (e) { k = 0; }
      corr.hidden = !k || isNaN(v); corr.textContent = corr.hidden ? '' : 'Température corrigée : ' + PA.fr(Math.round((v + k) * 10) / 10) + ' °C (mesurée ' + PA.fr(v) + ' °C, ' + (k > 0 ? '+ ' : '− ') + PA.fr(Math.abs(k)) + ' °C selon le réglage de l’établissement). Les deux valeurs sont gardées.';
      ['pa', 'temp', 'dou'].forEach(function (x) { if (extra[x]) (extra[x].zone || extra[x].el).hidden = !entrees[x === 'pa' ? 'pas' : x].value.trim(); });
      if (change) change();
    }
    codes.forEach(function (code) {
      var x = PA.mesure(code), e = entrees[code] = h('input', { type: 'text', inputmode: 'decimal', maxlength: 6, autocomplete: 'off', 'data-mesure': code, value: m && m.valeurs[code] !== undefined ? PA.fr(PA.affiche(code, m.valeurs[code], un)) : '' });
      e.addEventListener('input', maj);
      grille.appendChild(h('label', {}, x.libelle + (x.unite ? ' (' + PA.unite(code, un) + ')' : ''), e, rappel(code)));
      if (code === 'temp') { extra.temp = champListe('Lieu de prise de la température' + (obligatoire('lieuTemp') ? ' (obligatoire)' : ''), PA.LIEUX_TEMP, m ? m.lieux.temp || '' : dernierLieu('temp')); extra.temp.sel.addEventListener('change', maj); }
      if (code === 'pas') extra.pa = champListe('Lieu de prise de la pression artérielle' + (obligatoire('lieuPa') ? ' (obligatoire)' : ''), PA.LIEUX_PA, m ? m.lieux.pa || '' : dernierLieu('pa'));
      if (code === 'dou') {
        var w = (m && m.douleur) || {}, ech = h('select', {}, PA.ECHELLES.map(function (y) { return h('option', { value: y.code, text: y.libelle, selected: y.code === w.echelle }); })), loc = champListe('Localisation', PA.LOCALISATIONS, w.localisation || ''), typ = champListe('Type de douleur', PA.TYPES_DOULEUR, w.type || '');
        extra.dou = { zone: h('div', { class: 'pa-champs' }, h('label', {}, 'Échelle de la douleur', ech), loc.el, typ.el), lire: function () { return { echelle: ech.value, localisation: loc.lire(), type: typ.lire() }; } };
      }
    });
    maj();
    function remplies() { return codes.filter(function (k) { return entrees[k].value.trim(); }); }
    return { el: h('div', { class: 'pile serre' }, grille, extra.pa ? extra.pa.el : null, extra.temp ? extra.temp.el : null, corr, extra.dou ? extra.dou.zone : null), remplies: remplies,
      lire: function () {
        var r = { valeurs: {}, lieux: {} }; remplies().forEach(function (k) { r.valeurs[k] = entrees[k].value.trim(); });
        Object.keys(un).forEach(function (k) { if (r.valeurs[k]) (r.unites = r.unites || {})[k] = un[k]; });
        if (r.valeurs.pas && extra.pa) r.lieux.pa = extra.pa.lire();
        if (r.valeurs.temp) { r.lieux.temp = extra.temp.lire(); var k = correction(); if (k) r.correction = k; }
        if (r.valeurs.dou) r.douleur = extra.dou.lire();
        return r;
      } };
  }
  function base(c) { return { patientId: c.f.id, sejour: c.sj.id, service: c.f.service, nom: RX.moi() }; }
  /** Mesures enregistrées : signale celles qui sortent des seuils écrits par le prescripteur. */
  function signalerHors(ids) {
    var l = []; ids.forEach(function (id) { var m = RX.etat().mesures[id]; if (m) l = l.concat(m.hors.map(function (x) { return libHors(x, unites(m.service)); })); });
    // Après la fermeture de la fenêtre de saisie : sinon le message disparaîtrait avec elle
    if (l.length) setTimeout(function () { U.alerte('Hors des seuils prescrits : ' + l.join(' ; ') + '. Prévenez le médecin.'); }, 200);
  }
  function donnees(c, champs, heure, note, prises) { return Object.assign({ id: 'ME-' + C.hex(C.aleatoire(8)) }, base(c), champs.lire(), { heure: heure, note: note || '' }, prises && prises.length ? { prises: prises } : {}); }

  /** Nouvelle mesure ; `o` : { heure, codes (mesures mises en avant) }. Propose de valider les soins prévus reliés. */
  function modaleMesure(c, o) {
    o = o || {};
    var sv = c.f.service, ordre = [], op = PS.options(cfg(), sv), oa = options(sv), quand = RX.champDate('Heure de la mesure', o.heure || PS.local(Date.now()), true), note = h('input', { type: 'text', maxlength: 500 }), zone = h('div', { class: 'pile serre' }), lies = [];
    oa.lignes.concat(PA.LIGNES.map(function (l) { return l.code; })).forEach(function (l) { PA.ligne(l).mesures.forEach(function (k) { if (ordre.indexOf(k) < 0) ordre.push(k); }); });
    var devant = ordre.filter(function (k) { return o.codes ? o.codes.indexOf(k) >= 0 : oa.lignes.some(function (l) { return PA.ligne(l).mesures.indexOf(k) >= 0; }); }), reste = ordre.filter(function (k) { return devant.indexOf(k) < 0; });
    var F = champsMesures(c, devant, null, maj), G = reste.length ? champsMesures(c, reste, null, maj) : null, decoches = {};
    function maj() {
      if (!F) return;
      var r = F.remplies().concat(G ? G.remplies() : []);
      lies = PA.soinsLies(RX.etat().plan, P.dePatient(RX.etat(), RX.idsDe(c.f), c.sj.id).filter(function (p) { return P.peutAdministrer(p, c.roles, cfg()) && !(U.postes && U.postes.blocage(p)); }), r, quand.lire(), Date.now(), oa, op)
        .map(function (x) { var cb = h('input', { type: 'checkbox', checked: !decoches[x.cle] }); cb.addEventListener('change', function () { decoches[x.cle] = !cb.checked; }); return { x: x, cb: cb }; });
      zone.replaceChildren.apply(zone, lies.length ? [h('b', { text: 'Valide aussi, dans le plan de soins :' })].concat(lies.map(function (l) { return h('label', { class: 'case' }, l.cb, h('span', { text: l.x.p.libelle + ', prévu ' + PS.lib(l.x.attendu) })); })) : []);
    }
    quand.el.addEventListener('input', maj); quand.el.addEventListener('click', maj); maj();
    return U.modale('Mesure — ' + RX.nomP(c.f), h('div', { class: 'pile' }, quand.el, F.el, G ? h('details', { class: 'pa-autres' }, h('summary', { text: 'Autres mesures' }), G.el) : null, zone, h('label', {}, 'Note (facultative)', note)), [{ texte: 'Annuler' }, { texte: 'Enregistrer et signer', classe: 'primaire', action: async function () {
      maj();
      var d = donnees(c, F, quand.lire(), note.value, lies.filter(function (l) { return l.cb.checked; }).map(function (l) { return priseFaite(l.x, quand.lire()); })), g = G ? G.lire() : null;
      if (g) { Object.assign(d.valeurs, g.valeurs); Object.assign(d.lieux, g.lieux); if (g.unites) d.unites = Object.assign({}, d.unites, g.unites); if (g.correction) d.correction = g.correction; if (g.douleur) d.douleur = g.douleur; }
      // Une fiche fusionnée garde ses soins sous son ancien identifiant : la mesure s'enregistre avec eux
      if (d.prises && d.prises.length) { var ids = lies.filter(function (l) { return l.cb.checked; }).map(function (l) { return l.x.p.patientId; }); if (ids.every(function (i) { return i === ids[0]; })) d.patientId = ids[0]; }
      await s().enregistrer('MESURE', d); U.toast('Mesure enregistrée.'); signalerHors([d.id]);
    } }], { large: true });
  }
  function priseFaite(x, heure, o) { return Object.assign({ id: 'AD-' + C.hex(C.aleatoire(8)), rx: x.p.id, saisie: x.p.saisie, prevu: x.prevu || '', heure: heure, etat: 'fait', quantite: '' }, o); }

  function modaleMesures(c, l, titre, ajouter) {
    var suite = null, un = unites(c.f.service);
    function fermer(e, fn) { suite = fn; e.target.closest('dialog').querySelector('.tete button').click(); }
    return U.modale(titre + ' — ' + RX.nomP(c.f), h('div', { class: 'pile' }, l.map(function (m) {
      return h('div', { class: 'ps-trace' }, h('b', { text: PS.lib(m.heure) + ' : ' + resume(m, un) }), m.hors.length ? h('div', { class: 'rx-attention', text: 'Hors des seuils prescrits : ' + m.hors.map(function (x) { return libHors(x, un); }).join(' ; ') }) : null, details(m) ? h('div', { text: details(m) }) : null, h('small', { class: 'muted', text: 'Saisi par ' + RX.auteur(m.par, m.nom) + ', ' + RX.quand(m.le) }),
        m.corrections.map(function (k) { return h('div', { class: 'muted', text: 'Avant la correction du ' + RX.quand(k.le) + ' (' + k.raison + ') : ' + PS.lib(k.heure) + ', ' + resume(k, un) }); }),
        peut(c) && m.par === s().utilisateur.id ? h('div', { class: 'rx-actions' }, h('button', { class: 'btn petit', type: 'button', onclick: function (e) { fermer(e, function () { modaleCorriger(c, m); }); } }, 'Corriger')) : null,
        U.transmissionsCiblees.reperes(c.f, function (y) { return y.lien.type === 'mesure' && y.lien.id === m.id; }), c.ecrit ? U.transmissionsCiblees.boutonLien(c.f, { type: 'mesure', element: m.id, rx: '', libelle: 'Pancarte, ' + PS.lib(m.heure) + ' : ' + resume(m, un) }) : null);
    })), [{ texte: 'Fermer' }].concat(ajouter && peut(c) ? [{ texte: 'Ajouter une mesure', classe: 'primaire', action: function () { suite = ajouter; } }] : [])).then(function () { if (suite) suite(); });
  }
  function modaleCorriger(c, m) {
    var quand = RX.champDate('Heure de la mesure', m.heure, false), F = champsMesures(c, PA.MESURES.map(function (x) { return x.code; }).filter(function (k) { return m.valeurs[k] !== undefined; }), m), note = h('input', { type: 'text', maxlength: 500, value: m.note }), raison = h('input', { type: 'text', maxlength: 300 }), ret = h('input', { type: 'checkbox' }), zone = h('div', { class: 'pile' }, quand.el, F.el, h('label', {}, 'Note (facultative)', note));
    ret.addEventListener('change', function () { zone.hidden = ret.checked; });
    return U.modale('Corriger une mesure — ' + RX.nomP(c.f), h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'La première saisie reste au journal. Vous seul pouvez corriger cette mesure.' }), h('label', { class: 'case' }, ret, h('span', { text: 'Retirer cette mesure (saisie chez le mauvais patient, par exemple)' })), zone, h('label', {}, 'Raison (obligatoire)', raison)), [{ texte: 'Annuler' }, { texte: 'Corriger et signer', classe: 'primaire', action: async function () {
      var d = Object.assign({ id: m.id, saisie: m.evt }, base(c), { patientId: m.patientId, raison: raison.value });
      if (ret.checked) d.retiree = true; else Object.assign(d, F.lire(), { heure: quand.lire(), note: note.value });
      await s().enregistrer('MESURE_CORRECTION', d); U.toast(ret.checked ? 'Mesure retirée.' : 'Mesure corrigée.'); if (!ret.checked) signalerHors([m.id]);
    } }], { large: true });
  }

  // ------------------------------------------------------------ Pancarte sur l'axe du plan
  /** Ligne des courbes : pression artérielle (traits), pouls (ligne pleine), température (tirets). */
  function courbes(ms, ds) {
    var L = 1200, H = 110, t0 = ds[0], t1 = ds[ds.length - 1], g = svg('svg', { viewBox: '0 0 ' + L + ' ' + H, preserveAspectRatio: 'none', class: 'pa-courbes', 'aria-hidden': 'true' });
    function x(m) { return ((PS.ms(m.heure) - t0) / (t1 - t0) * L).toFixed(1); }
    function y(v, a, b) { return (H - 5 - Math.max(0, Math.min(1, (v - a) / (b - a))) * (H - 10)).toFixed(1); }
    var vus = ms.filter(function (m) { var t = PS.ms(m.heure); return t >= t0 && t < t1; });
    vus.forEach(function (m) { if (m.valeurs.pas !== undefined && m.valeurs.pad !== undefined) g.appendChild(svg('path', { class: 'pa-pa', d: 'M' + x(m) + ' ' + y(m.valeurs.pas, 40, 200) + 'V' + y(m.valeurs.pad, 40, 200) })); });
    [['fc', 40, 160, 'pa-fc'], ['temp', 35, 41, 'pa-temp']].forEach(function (k) {
      var p = vus.filter(function (m) { return m.valeurs[k[0]] !== undefined; }).map(function (m) { return x(m) + ' ' + y(PA.valeur(m, k[0]), k[1], k[2]); });
      if (!p.length) return;
      g.appendChild(svg('path', { class: k[3], d: 'M' + p.join('L') }));
      p.forEach(function (q) { g.appendChild(svg('path', { class: k[3] + ' pa-point', d: 'M' + q + 'h0.01' })); });   // point rond malgré l'étirement
    });
    return vus.length ? g : null;
  }
  /** Lignes affichées : réglées, et mesurées pendant le séjour ou attendues par une surveillance en cours. */
  function lignesAffichees(c, ps, ms) {
    var attendues = {}, t = Date.now();
    ps.forEach(function (p) { if (P.statut(p, t) === 'cours') PA.mesuresDe(p).forEach(function (k) { attendues[k] = 1; }); });
    return options(c.f.service).lignes.map(PA.ligne).filter(function (l) { return l.mesures.some(function (k) { return attendues[k] || ms.some(function (m) { return m.valeurs[k] !== undefined; }); }); });
  }
  /** Corps de tableau à placer en tête du plan ; `ds` : début de chaque colonne et fin de la dernière. */
  function corps(c, ps, ds, t) {
    var un = unites(c.f.service), ms = mesures(c), n = ds.length - 1, der = ms[ms.length - 1], lignes = vue.ouverte ? lignesAffichees(c, ps, ms) : [], g = vue.ouverte ? courbes(ms, ds) : null;
    var tete = h('tr', { class: 'ps-categorie' }, h('th', { scope: 'rowgroup', colspan: n + 1 }, h('div', { class: 'pa-tete' }, h('button', { type: 'button', 'aria-expanded': vue.ouverte ? 'true' : 'false', onclick: function () { vue.ouverte = !vue.ouverte; U.rendreContenu(); } }, (vue.ouverte ? '▾ ' : '▸ ') + 'Pancarte'),
      h('span', { class: 'pa-resume', text: der ? 'Dernière mesure ' + PS.lib(der.heure) + ' : ' + resume(der, un) : 'Aucune mesure pour ce séjour' }), !s().apercu ? h('button', { class: 'btn petit', type: 'button', onclick: modaleLignes.bind(null, c) }, 'Lignes affichées…') : null, peut(c) ? h('button', { class: 'btn petit primaire', type: 'button', onclick: function () { modaleMesure(c); } }, '+ Mesure') : null)));
    return h('tbody', { class: 'pa-corps' }, tete,
      g ? h('tr', { class: 'pa-ligne-courbes' }, h('th', { scope: 'row' }, h('small', { class: 'pa-legende' }, h('span', { class: 'pa-l-pa', text: 'Pression artérielle, 40 à 200' }), h('span', { class: 'pa-l-fc', text: 'Pouls, 40 à 160' }), h('span', { class: 'pa-l-temp', text: 'Température, 35 à 41 °C' }))), h('td', { colspan: n }, g)) : null,
      lignes.map(function (l) {
        return h('tr', { 'data-mesure-ligne': l.code }, h('th', { scope: 'row' }, h('button', { type: 'button', class: 'pa-titre', title: 'Historique', 'aria-label': l.libelle + ' : historique', onclick: function () { modaleHistorique(c, l.code); } }, l.libelle), uniteL(l.code, un) || l.unite && l.code === 'pa' ? h('small', { text: uniteL(l.code, un) || l.unite }) : null),
          ds.slice(0, n).map(function (d, i) {
            var a = PS.local(d), b = PS.local(ds[i + 1]), x = ms.filter(function (m) { return m.heure >= a && m.heure < b && PA.libValeur(m, l.code); }), ici = t >= d && t < ds[i + 1], heure = ici ? PS.local(t) : a, dm = x[x.length - 1], somme = PA.mesure(l.mesures[0]).somme;
            var hors = x.some(function (m) { return m.hors.some(function (k) { return l.mesures.indexOf(k.code) >= 0; }); }), nouvelle = function () { modaleMesure(c, { heure: heure, codes: l.mesures }); };
            var txt = !dm ? '' : somme ? PA.fr(x.reduce(function (q, m) { return q + PA.valeur(m, l.code); }, 0)) : PA.libValeur(dm, l.code, un);
            return h('td', { class: ici ? 'ps-maintenant' : null }, dm ? h('button', { type: 'button', class: 'pa-valeur' + (hors ? ' pa-hors' : ''), title: x.map(function (m) { return PS.lib(m.heure) + ' : ' + PA.libValeur(m, l.code, un); }).join('\n'), 'aria-label': l.libelle + ', ' + PS.lib(dm.heure) + ' : ' + txt + (x.length > 1 ? ', ' + x.length + ' mesures' : '') + (hors ? ', hors des seuils prescrits' : ''), onclick: function () { modaleMesures(c, x, l.libelle, d <= t ? nouvelle : null); } }, (hors ? '! ' : '') + txt, x.length > 1 ? h('small', { text: ' (' + x.length + ')' }) : null)
              // Case vide : raccourci à la souris ou au doigt ; au clavier, « + Mesure »
              : peut(c) && d <= t ? h('button', { type: 'button', class: 'pa-vide', tabindex: -1, 'aria-label': 'Saisir : ' + l.libelle + ', ' + PS.lib(heure), onclick: nouvelle }, '+') : null);
          }));
      }));
  }

  // ------------------------------------------------------------ Historique d'une ligne
  var PERIODES = [['1', '24 h'], ['7', '7 jours'], ['30', '30 jours'], ['sejour', 'Séjour'], ['dates', 'Dates…']];
  function graphique(l, pts, de, a) {
    var L = 720, H = 220, g = svg('svg', { viewBox: '0 0 ' + L + ' ' + H, class: 'pa-graphique', role: 'img', 'aria-label': 'Courbe : ' + l.libelle + ', valeurs dans le tableau' });
    var v = []; pts.forEach(function (p) { p.v.forEach(function (x) { if (x !== undefined) v.push(x); }); });
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), marge = (hi - lo) * 0.15 || Math.max(1, hi * 0.05), somme = PA.mesure(l.mesures[0]).somme; lo = somme ? 0 : lo - marge; hi += marge; if (hi === lo) hi = lo + 1;
    function X(t) { return 50 + (t - de) / Math.max(1, a - de) * (L - 65); } function Y(x) { return H - 28 - (x - lo) / (hi - lo) * (H - 42); }
    for (var i = 0; i <= 4; i++) { var y = lo + (hi - lo) * i / 4; g.appendChild(svg('path', { class: 'pa-axe', d: 'M50 ' + Y(y) + 'H' + (L - 15) })); g.appendChild(svg('text', { x: 44, y: Y(y) + 4, 'text-anchor': 'end' }, PA.fr(y, hi - lo < 5 ? 1 : 0))); }
    for (i = 0; i <= 4; i++) { var t = de + (a - de) * i / 4, lt = PS.local(t); g.appendChild(svg('text', { x: X(t), y: H - 8, 'text-anchor': i === 4 ? 'end' : i ? 'middle' : 'start' }, a - de <= 2 * PS.JOUR ? PS.lib(lt).replace(' à ', ' ') : lt.slice(8, 10) + '/' + lt.slice(5, 7))); }
    l.mesures.forEach(function (_, k) {
      var q = pts.filter(function (p) { return p.v[k] !== undefined; });
      if (somme) { q.forEach(function (p) { g.appendChild(svg('path', { class: 'pa-barre', d: 'M' + X(p.t) + ' ' + Y(0) + 'V' + Y(p.v[k]) })); }); return; }
      if (q.length > 1) g.appendChild(svg('path', { class: k ? 'pa-serie2' : 'pa-serie', d: 'M' + q.map(function (p) { return X(p.t).toFixed(1) + ' ' + Y(p.v[k]).toFixed(1); }).join('L') }));
      q.forEach(function (p) { g.appendChild(svg('circle', { class: (k ? 'pa-serie2' : 'pa-serie') + (p.hors ? ' pa-point-hors' : ''), cx: X(p.t), cy: Y(p.v[k]), r: 4 })); });
    });
    return g;
  }
  function modaleHistorique(c, code) {
    var l = PA.ligne(code), un = unites(c.f.service), ul = uniteL(code, un) || (code === 'pa' ? l.unite : ''), somme = PA.mesure(l.mesures[0]).somme, zone = h('div', { class: 'pile' }), auj = PS.local(Date.now()).slice(0, 10), du = h('input', { type: 'date', value: c.sj.entree.slice(0, 10), 'aria-label': 'Du', max: auj }), au = h('input', { type: 'date', value: auj, 'aria-label': 'Au', max: auj }), dates = h('span', { class: 'en-ligne' }, 'du', du, 'au', au);
    var boutons = h('div', { class: 'segment', role: 'group', 'aria-label': 'Période' }), jour = h('input', { type: 'checkbox', checked: vue.parJour || somme, disabled: somme });
    function maj() {
      U.vider(boutons); PERIODES.forEach(function (p) { boutons.appendChild(h('button', { type: 'button', class: 'segment-choix' + (vue.periode === p[0] ? ' actif' : ''), 'aria-pressed': vue.periode === p[0] ? 'true' : 'false', onclick: function () { vue.periode = p[0]; maj(); } }, p[1])); });
      dates.hidden = vue.periode !== 'dates';
      var a = Date.now(), de = vue.periode === 'sejour' ? PS.ms(c.sj.entree.slice(0, 10) + 'T00:00') : vue.periode === 'dates' ? PS.ms((du.value || auj) + 'T00:00') : a - +vue.periode * PS.JOUR;
      if (vue.periode === 'dates') a = Math.min(a, PS.ms((au.value || auj) + 'T23:59'));
      var ms = mesures(c).filter(function (m) { var t = PS.ms(m.heure); return t >= de && t <= a && PA.libValeur(m, code); }), pts, rangs;
      if (jour.checked) {
        var par = {}; ms.forEach(function (m) { var j = m.heure.slice(0, 10); (par[j] = par[j] || []).push(m); });
        rangs = Object.keys(par).sort().map(function (j) {
          var v = l.mesures.map(function (k) { return par[j].map(function (m) { return PA.affiche(k, PA.valeur(m, k), un); }).filter(function (x) { return x !== undefined; }); }), tot = somme ? PA.parJour(par[j], code)[j] : null;
          var bornes = function (x) { if (!x.length) return '—'; var mi = Math.min.apply(null, x), ma = Math.max.apply(null, x); return mi === ma ? PA.fr(mi) : PA.fr(mi) + ' à ' + PA.fr(ma); };
          return { t: PS.ms(j + 'T12:00'), v: somme ? [tot] : [v[0].length ? Math.max.apply(null, v[0]) : undefined, v[1] && v[1].length ? Math.min.apply(null, v[1]) : undefined].slice(0, l.mesures.length), hors: par[j].some(function (m) { return m.hors.some(function (x) { return l.mesures.indexOf(x.code) >= 0; }); }), q: j.split('-').reverse().join('/'), x: somme ? 'total ' + PA.fr(tot) + (l.unite ? ' ' + l.unite : '') : l.mesures.length > 1 ? 'systolique ' + bornes(v[0]) + ' ; diastolique ' + bornes(v[1]) : bornes(v[0]), d: par[j].length + ' mesure' + (par[j].length > 1 ? 's' : '') };
        });
      } else rangs = ms.map(function (m) { return { t: PS.ms(m.heure), v: l.mesures.map(function (k) { return PA.affiche(k, PA.valeur(m, k), un); }), hors: m.hors.some(function (x) { return l.mesures.indexOf(x.code) >= 0; }), q: PS.lib(m.heure), x: PA.libValeur(m, code, un), d: [RX.auteur(m.par, m.nom), details(m, l)].filter(Boolean).join(' · ') }; });
      pts = rangs;
      zone.replaceChildren.apply(zone, rangs.length ? [graphique(l, pts, jour.checked ? Math.min(de, rangs[0].t) : de, a), h('table', { class: 'rx-liste' }, h('thead', {}, h('tr', {}, [jour.checked ? 'Jour' : 'Heure', l.libelle + (ul ? ' (' + ul + ')' : ''), 'Détail'].map(function (x) { return h('th', { scope: 'col', text: x }); }))), h('tbody', {}, rangs.slice().reverse().slice(0, 200).map(function (r) { return h('tr', {}, h('td', { text: r.q }), h('td', { class: r.hors ? 'pa-hors-txt' : null, text: (r.hors ? '! ' : '') + r.x + (r.hors ? ' (hors des seuils prescrits)' : '') }), h('td', { text: r.d })); })))] : [h('p', { class: 'muted', text: 'Aucune mesure sur cette période.' })]);
    }
    [du, au, jour].forEach(function (x) { x.addEventListener('change', function () { if (x === jour) vue.parJour = jour.checked; maj(); }); }); maj();
    return U.modale(l.libelle + ' — ' + RX.nomP(c.f), h('div', { class: 'pile' }, h('div', { class: 'ps-outils' }, boutons, h('label', { class: 'case' }, jour, h('span', { text: 'Une ligne par jour' }))), dates, zone), [{ texte: 'Fermer' }], { large: true });
  }

  // ------------------------------------------------------------ Bandeau du patient
  function bandeau(c) {
    var ms = mesures(c), p = PA.derniere(ms, 'poids'), t = PA.derniere(ms, 'taille'), i = PA.imc(ms);
    return [p ? PA.fr(p.valeur) + ' kg (' + PS.lib(p.m.heure).slice(0, 5) + ')' : '', t ? PA.fr(t.valeur) + ' cm' : '', i ? 'IMC ' + PA.fr(i) : ''].filter(Boolean);
  }

  // ------------------------------------------------------------ Lignes affichées et réglages
  function champLignes(l) {
    var ordre = l.concat(PA.LIGNES.map(function (x) { return x.code; }).filter(function (k) { return l.indexOf(k) < 0; })), oui = {}, liste = h('ul', { class: 'rx-lignes pa-choix' }); l.forEach(function (k) { oui[k] = 1; });
    function maj(focus) {
      U.vider(liste);
      ordre.forEach(function (k, i) {
        var x = PA.ligne(k), cb = h('input', { type: 'checkbox', checked: !!oui[k] }); cb.addEventListener('change', function () { if (cb.checked) oui[k] = 1; else delete oui[k]; });
        function bouge(d) { return function () { ordre.splice(i, 1); ordre.splice(i + d, 0, k); maj(k + d); }; }
        liste.appendChild(h('li', {}, h('label', { class: 'case' }, cb, h('span', { text: x.libelle })), h('button', { class: 'btn petit', type: 'button', disabled: !i, 'data-bouge': k + -1, 'aria-label': 'Monter ' + x.libelle, onclick: bouge(-1) }, '↑'), h('button', { class: 'btn petit', type: 'button', disabled: i === ordre.length - 1, 'data-bouge': k + 1, 'aria-label': 'Descendre ' + x.libelle, onclick: bouge(1) }, '↓')));
      });
      var b = focus && liste.querySelector('[data-bouge="' + focus + '"]'); if (b && !b.disabled) b.focus();
    }
    maj();
    return { el: liste, lire: function () { var r = ordre.filter(function (k) { return oui[k]; }); if (!r.length) throw new Error('Gardez au moins une ligne.'); return r; } };
  }
  function modaleLignes(c) {
    var perso = PA.lireReglage((s().preferences || {}).pancarte).lignes, F = champLignes(options(c.f.service).lignes);
    async function garder(v) { await s().enregistrerPreference('pancarte', v); U.rendreContenu(); }
    return U.modale('Lignes de la pancarte', h('div', { class: 'pile' }, h('p', { class: 'muted', text: (perso ? 'Vous suivez votre propre choix.' : 'Vous suivez le réglage du service.') + ' Une ligne cochée apparaît dès qu’une mesure existe ou qu’une surveillance l’attend. Ce choix ne vaut que pour vous.' }), F.el),
      [{ texte: 'Annuler' }].concat(perso ? [{ texte: 'Reprendre le réglage du service', action: function () { return garder(null); } }] : [], [{ texte: 'Enregistrer', classe: 'primaire', action: function () { return garder({ lignes: F.lire() }); } }]));
  }
  var portee = null;
  function panneauReglages() {
    var admin = (s().roles() || []).indexOf('ADMIN') >= 0, svs = (admin ? ['*'] : []).concat(s().mesServices());
    if (svs.indexOf(portee) < 0) portee = svs[0];
    if (!portee) return h('section', { class: 'panneau' }, h('h2', { text: 'Pancarte' }), h('p', { class: 'muted', text: 'Aucun service.' }));
    var o = PA.options(cfg(), portee), brut = (cfg().pancarte || {})[portee], F = champLignes(o.lignes), lien = h('input', { type: 'number', min: 0, max: 720, value: o.lien }), gly = h('select', {}, Object.keys(PA.UNITES.gly).map(function (x) { return h('option', { value: x, text: x, selected: x === PA.unite('gly', o.unites) }); })), act = h('input', { type: 'checkbox', checked: o.correction.active }), cor = PA.LIEUX_TEMP.map(function (k) { return { k: k, i: h('input', { type: 'number', step: 0.1, min: -2, max: 2, value: o.correction.valeurs[k] || 0 }) }; });
    async function ecrire(v) { var x = Object.assign({}, cfg().pancarte); if (v) x[portee] = v; else delete x[portee]; try { await U.enregistrerConfig([['pancarte', x]]); } catch (e) { U.alerte(e.message); } }
    return h('section', { class: 'panneau' }, h('h2', { text: 'Pancarte' }), h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; U.rendreContenu(); } }, svs.map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); }))),
      portee !== '*' ? h('p', { class: 'muted', text: brut ? 'Ce service a ses propres réglages.' : 'Ce service suit les réglages de l’établissement ; enregistrer lui en donne de propres.' }) : null,
      h('h3', { text: 'Lignes affichées, dans l’ordre' }), h('p', { class: 'muted', text: 'Chaque agent peut choisir les siennes depuis la pancarte.' }), F.el,
      h('label', {}, 'Une mesure valide le soin prévu le plus proche, à (minutes) au plus', lien),
      h('label', {}, 'Unité de la glycémie', gly), h('p', { class: 'muted', text: 'Choisissez l’unité affichée par les lecteurs de glycémie. Les mesures et les seuils déjà saisis sont convertis à l’affichage ; l’unité de chaque saisie est gardée.' }),
      portee === '*' ? h('fieldset', {}, h('legend', { text: 'Température selon le lieu de prise' }), h('label', { class: 'case' }, act, h('span', { text: 'Ajouter une correction selon le lieu de prise' })), h('p', { class: 'muted', text: 'Désactivé par défaut. Valeurs proposées, à fixer par l’établissement ; la valeur mesurée et le lieu sont toujours gardés.' }), h('div', { class: 'pa-champs' }, cor.map(function (x) { return h('label', {}, x.k + ' (°C)', x.i); }))) : null,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        if (!lien.checkValidity() || lien.value === '' || cor.some(function (x) { return !x.i.checkValidity(); })) { U.alerte('Délai : de 0 à 720 minutes ; corrections : de -2 à 2 °C.'); return; }
        var v; try { v = { lignes: F.lire(), lien: +lien.value, unites: { gly: gly.value } }; } catch (e) { U.alerte(e.message); return; }
        if (portee === '*') { v.correction = { active: act.checked, valeurs: {} }; cor.forEach(function (x) { if (+x.i.value) v.correction.valeurs[x.k] = +x.i.value; }); }
        ecrire(v);
      } }, 'Enregistrer'), portee !== '*' && brut ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(null); } }, 'Revenir aux réglages de l’établissement') : null));
  }

  // ------------------------------------------------------------ Journal et droit d'accès
  function resumeJournal(e) {
    var d = e.data || {}, f = RX.fiches()[d.patientId], m = d.retiree ? null : PA.lire(d);
    return (f ? RX.nomP(f) : d.patientId) + ' — ' + (d.retiree ? 'mesure retirée' : PS.lib(m.heure || PS.local(0)) + ' : ' + resume(m)) + (d.raison ? ' (' + d.raison + ')' : '') + (d.prises && d.prises.length ? ' ; valide : ' + d.prises.map(function (x) { return (RX.etat().prescriptions[x.rx] || {}).libelle || x.rx; }).join(', ') : '');
  }
  function droitAcces(etat, id) {
    var ms = PA.dePatient(etat.mesures, id, null, true);
    return ms.map(function (m) { return { libelle: 'Mesure du ' + PS.lib(m.heure), entete: ['Date', 'Mesures', 'Détails', 'État'], cellules: [m.heure.slice(0, 10).split('-').reverse().join('/') + ' à ' + m.heure.slice(11), resume(m), details(m), m.retiree ? 'Retirée : ' + m.retiree.raison : m.corrections.map(function (k) { return 'corrigée (' + k.raison + '), avant : ' + resume(k); }).join(' | ')] }; });
  }

  U.pancarte = { corps: corps, champsMesures: champsMesures, donnees: donnees, priseFaite: priseFaite, signalerHors: signalerHors, bandeau: bandeau, mesures: mesures, peut: peut, panneauReglages: panneauReglages, resumeJournal: resumeJournal, droitAcces: droitAcces };
})();
