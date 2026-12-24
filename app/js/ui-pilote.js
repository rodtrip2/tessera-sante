// SPDX-License-Identifier: EUPL-1.2
/*
 * Page « Prêt pour le pilote » des Paramètres (0.157.0) : règles et textes dans pilote.js. Ici, les faits que Tessera sait
 * vérifier, la saisie des autres points et le document PDF pour la direction. Réservée à l'administrateur ; ne bloque rien.
 */
(function () {
  'use strict';
  var U = SIC.ui, h = U.h, P = SIC.pilote, J = 864e5;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function jour(t) { return U.date(t).slice(0, 10); }
  function plusieurs(n, un, des) { return n + ' ' + (n > 1 ? des : un); }

  /** Faits vérifiés par Tessera ; un fait qui ne peut pas être lu est laissé de côté (le point reste « à faire »). */
  function faits() {
    var x = s(), r = {}, comptes = (x.comptes || []).filter(function (c) { return c.actif; });
    function lire(code, f) { try { var v = f(); if (v) r[code] = v; } catch (e) { /* non vérifiable : à faire */ } }
    lire('fonctions', function () { var l = SIC.validations.aRappeler(cfg()); return { bon: !l.length, texte: l.length ? plusieurs(l.length, 'fonction activée', 'fonctions activées') + ' sur accord hiérarchique seulement (Validations)' : 'aucune fonction activée sans avis' }; });
    lire('integrite', function () {
      var a = x.etatAttestation(), bl = a ? a.anomalies.filter(function (y) { return y.bloquante; }).length : 0;
      if (!a || !x.integrite) return null;
      return { bon: !bl && !x.anomaliesIntegrite(), texte: !bl && !x.anomaliesIntegrite() ? 'contrôle fait à la connexion' : 'anomalie à traiter (Accueil des Paramètres)' };
    });
    lire('complete', function () { var d = x.derniereCopie(); return { bon: !!d && Date.now() - d < 30 * J, texte: d ? 'la dernière le ' + jour(d) : 'jamais faite' }; });
    lire('secours', function () { var d = x.derniereVerification(), e = U.restauration.etatVerification(); return { bon: !!d && d.bon && e.niveau === 'ok', texte: d ? 'vérifiée le ' + jour(d.le) + (d.bon ? e.niveau === 'ok' ? '' : ', à refaire' : ', des défauts ont été trouvés') : 'jamais vérifiée' }; });
    lire('scelle', function () { var e = x.etatScelle(); return { bon: !!e && e.aJour, texte: !e ? 'jamais faite' : e.aJour ? 'faite le ' + jour(Date.parse(e.creeLe)) : 'à refaire : une clé a changé depuis' }; });
    lire('administrateurs', function () { var n = comptes.filter(function (c) { return (c.roles || []).indexOf('ADMIN') >= 0 && !c.mdpProvisoire; }).length; return { bon: n >= 2, texte: plusieurs(n, 'administrateur a activé son compte', 'administrateurs ont activé leur compte') }; });
    lire('comptes', function () {
      var agents = comptes.filter(function (c) { return (c.roles || []).some(function (y) { return y !== 'ADMIN'; }); }), att = comptes.filter(function (c) { return c.mdpProvisoire; }).length;
      return { bon: agents.length > 0 && !att, texte: plusieurs(comptes.length, 'compte', 'comptes') + (att ? ', dont ' + att + ' jamais ' + (att > 1 ? 'activés' : 'activé') : agents.length ? ', tous activés' : ', aucun agent du service') };
    });
    lire('exercice', function () {
      if (!U.secours || !U.secours.actif()) return { bon: false, texte: 'fonction « Secours du DPI » désactivée : point à marquer sans objet si elle n’est pas utilisée' };
      var svs = U.tousServices().filter(function (v) { return SIC.secours.droits.serviceActif(cfg(), v.code); }), avec = svs.filter(function (v) { var d = U.secours.etatExercice(v.code).dernier; return d && d.bilan; });
      var sans = svs.filter(function (v) { return avec.indexOf(v) < 0; });
      return { bon: avec.length > 0, texte: avec.length ? avec.map(function (v) { return v.libelle; }).join(', ') + (sans.length ? ' ; pas encore : ' + sans.map(function (v) { return v.libelle; }).join(', ') : '') : 'aucun exercice clos avec un bilan' };
    });
    return r;
  }
  function etat() { return P.evaluer(cfg(), faits()); }

  function modifier(p) {
    var n = P.notes(cfg())[p.code] || {}, choix = Object.keys(P.ETATS).filter(function (k) { return !(p.auto && k === 'fait'); });
    var sel = h('select', { onchange: maj }, choix.map(function (k) { return h('option', { value: k, text: p.auto && k === 'afaire' ? 'Vérifié par Tessera' : P.ETATS[k], selected: k === (n.etat || 'afaire') }); }));
    var date = h('input', { type: 'date', max: aujourdhui(), value: n.date || aujourdhui() }), note = h('input', { type: 'text', maxlength: 300, value: n.note || '' }), lDate = h('label', {}, 'Date', date), lib = h('span'), lNote = h('label', {}, lib, note);
    function maj() { lDate.hidden = sel.value !== 'fait'; lNote.hidden = sel.value === 'afaire'; lib.textContent = sel.value === 'sansobjet' ? 'Pourquoi' : 'Référence ou remarque (facultatif)'; }
    maj();
    return U.modale(p.libelle, h('div', { class: 'pile' }, p.aide ? h('p', { class: 'muted', text: p.aide }) : null, h('label', {}, 'État', sel), lDate, lNote), [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
      await U.enregistrerConfig([['pilote', P.noter(cfg(), p.code, { etat: sel.value, date: date.value, note: note.value, nom: s().utilisateur.nom }, aujourdhui())]]);
      U.toast('Point enregistré.');
    } }]);
  }

  function exporter() {
    var e = etat(), D = U.pdfEtab.creer(null, 'Tessera Santé : prêt pour le pilote', { sousTitre: e.faits + ' points faits sur ' + e.total });
    e.groupes.forEach(function (g) { U.pdfEtab.section(D.doc, g.libelle, ['Point', 'État', 'Précision'], g.points.map(function (p) { return [p.libelle, P.ETATS[p.etat], p.detail]; }), [42, 12, 46]); });
    return U.exporter('reglages', 'pret-pour-le-pilote_' + aujourdhui() + '.pdf', D.finir({ mentions: ['Les points « vérifiés par Tessera » sont constatés à cette date ; les autres sont déclarés par l’administrateur.'] }), 'application/pdf', {});
  }

  function ligne(p) {
    return h('li', { class: 'pilote-point pilote-' + p.etat, 'data-point': p.code }, h('span', { class: 'badge ' + (p.etat === 'fait' ? 'ok' : p.etat === 'afaire' ? 'warn' : ''), text: P.ETATS[p.etat] }),
      h('div', {}, h('b', { text: p.libelle }), h('small', { class: 'muted', text: [p.auto && p.etat !== 'sansobjet' ? 'vérifié par Tessera' : '', p.detail || p.aide].filter(Boolean).join(' : ') })),
      s().apercu ? null : h('button', { class: 'btn petit', type: 'button', 'aria-label': (p.auto ? 'Sans objet' : 'Modifier') + ' : ' + p.libelle, onclick: function () { modifier(p); } }, p.auto ? 'Sans objet…' : 'Modifier…'));
  }
  function panneaux() {
    var e = etat();
    return [h('section', { class: 'panneau pile', 'data-pilote': e.pret ? 'pret' : 'reste' }, h('h2', { text: 'Prêt pour le pilote' }),
      h('p', { class: 'muted', text: 'Ce qui doit être fait avant d’utiliser Tessera avec de vrais patients. Certains points sont vérifiés par Tessera, les autres se notent ici. Rien n’est bloqué : la décision reste à l’établissement.' }),
      h('b', { text: e.pret ? 'Tous les points sont faits (' + e.total + ')' : e.faits + ' points faits sur ' + e.total }), h('progress', { max: e.total, value: e.faits, 'aria-label': 'Points faits' }),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: exporter }, 'Document pour la direction (PDF)')))].concat(e.groupes.map(function (g) {
      return h('section', { class: 'panneau' }, h('h2', { text: g.libelle }), h('ul', { class: 'liste-pilote' }, g.points.map(ligne)));
    }));
  }
  U.pilote = { panneaux: panneaux, etat: etat };
})();
