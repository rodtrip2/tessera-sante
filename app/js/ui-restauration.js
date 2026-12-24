// SPDX-License-Identifier: EUPL-1.2
/*
 * Restaurer les saisies abîmées depuis le dossier de secours (0.150.0), demande du porteur du 24 décembre 2026.
 * Paramètres → Données et conservation → Sauvegardes et exports. Réservé à l'administrateur.
 * Mécanique : store.js (comparerSecours, restaurerDepuisSecours), session.js (mêmes noms).
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h;
  var CAUSES = ['Rançongiciel ou logiciel malveillant', 'Panne du serveur ou du disque', 'Fichiers modifiés ou supprimés par erreur', 'Restauration incomplète du dossier des données', 'Programme de synchronisation ou antivirus'];

  function s() { return U.App.session; }
  function demo() { return U.App.dossier.mode === 'demo'; }
  function causeObligatoire() { return !(U.config().sauvegarde || {}).causeFacultative; }
  function pluriel(n, un, des) { return n + ' ' + (n > 1 ? des : un); }

  /** Le sélecteur de dossier est ouvert directement par le clic de l'agent. */
  async function ouvrir() {
    var autre = demo() ? await U.App.dossier.secoursDemo(3) : await SIC.Dossier.choisirAutre('sic-restauration');
    var suivi = h('p', { role: 'status', text: 'Lecture des deux dossiers…' }), r = null, erreur = null;
    // Fenêtre d'attente : fermée par le code à la fin de la comparaison
    var attente = h('dialog', { 'aria-label': 'Comparaison des dossiers' }, h('div', { class: 'corps' }, h('h2', { text: 'Comparaison des dossiers' }), suivi, h('p', { class: 'muted', text: 'Rien n’est modifié pendant cette étape. Elle peut durer plusieurs minutes sur un gros dossier.' })));
    attente.addEventListener('cancel', function (ev) { ev.preventDefault(); });
    document.body.appendChild(attente); attente.showModal();
    try { r = await s().comparerSecours(autre, function (n, total) { suivi.textContent = n + ' / ' + total + ' fichier(s) comparé(s)'; }); }
    catch (e) { erreur = e; }
    finally { attente.close(); attente.remove(); }
    if (erreur) throw erreur;
    var etat = null; try { etat = await autre.lireEtatMiroir(); } catch (e) { /* date facultative */ }
    await resultat(autre, r, etat);
    // Démonstration : les saisies fictives abîmées pour l'essai ne restent jamais ainsi
    if (demo()) await U.App.dossier.restaurerDepuisSecours(autre, r.aRemettre, { verifier: async function (j, n, nom, o) { return o.length > 60; } });
  }

  function listeChemins(titre, l) {
    if (!l.length) return null;
    return h('details', {}, h('summary', { text: titre + ' (' + l.length + ')' }), h('ul', { class: 'liste-simple mono' }, l.slice(0, 100).map(function (c) { return h('li', { text: c }); })), l.length > 100 ? h('p', { class: 'muted', text: 'Les 100 premiers seulement.' }) : null);
  }
  async function resultat(autre, r, etat) {
    var total = r.aRemettre.length + r.absents.length, le = etat && etat.derniere ? new Date(etat.derniere) : null;
    var cAbimes = h('input', { type: 'checkbox', checked: r.aRemettre.length > 0, disabled: !r.aRemettre.length }), cAbsents = h('input', { type: 'checkbox', checked: r.absents.length > 0, disabled: !r.absents.length });
    var cause = h('select', { onchange: function () { lp.hidden = cause.value !== 'autre'; } }, [h('option', { value: '', text: 'À choisir' })].concat(CAUSES.map(function (c) { return h('option', { value: c, text: c }); }), [h('option', { value: 'autre', text: 'Autre' })]));
    var prec = h('input', { type: 'text', maxlength: 200 }), lp = h('label', { hidden: true }, 'Préciser', prec);
    var suivi = h('p', { class: 'muted', role: 'status' });
    var corps = h('div', { class: 'pile', 'data-restauration': total },
      h('p', { text: 'Dossier de secours : « ' + autre.nom + ' »' + (le && !isNaN(le) ? ', dernière copie le ' + U.date(+le) : '') + '. ' + pluriel(r.compares, 'fichier comparé', 'fichiers comparés') + '.' }),
      total ? null : h('p', { text: 'Aucun fichier à restaurer.' }),
      total ? h('div', { class: 'alerte', text: 'Cherchez d’abord la cause avec le service informatique. Tant qu’un programme malveillant ou une panne agit encore, les fichiers remis seraient abîmés de nouveau.' }) : null,
      r.aRemettre.length ? h('label', { class: 'case' }, cAbimes, h('span', { text: pluriel(r.aRemettre.length, 'fichier abîmé ici', 'fichiers abîmés ici') + ' : mettre de côté, puis reprendre la bonne version du secours' })) : null,
      r.absents.length ? h('label', { class: 'case' }, cAbsents, h('span', { text: pluriel(r.absents.length, 'saisie absente d’ici', 'saisies absentes d’ici') + (r.absents.length > 1 ? ' : les' : ' : la') + ' reprendre du secours' })) : null,
      listeChemins('Fichiers abîmés ici', r.aRemettre), listeChemins('Saisies absentes d’ici', r.absents),
      r.secoursAbime.length ? h('p', { text: pluriel(r.secoursAbime.length, 'fichier abîmé', 'fichiers abîmés') + ' dans le dossier de secours : rien n’est repris pour eux. Prévenez le service informatique.' }) : null, listeChemins('Fichiers abîmés dans le secours', r.secoursAbime),
      r.incertains.length ? h('p', { text: pluriel(r.incertains.length, 'fichier différent', 'fichiers différents') + ' sans que Tessera puisse dire quelle version est la bonne : laissés en place. Une autre sauvegarde peut trancher.' }) : null, listeChemins('Fichiers laissés en place', r.incertains),
      r.sansCle.length ? h('p', { text: pluriel(r.sansCle.length, 'fichier d’un module', 'fichiers de modules') + ' dont vous n’avez pas la clé : non vérifiables, laissés en place.' }) : null, listeChemins('Fichiers non vérifiables', r.sansCle),
      r.piecesAbsentes ? h('p', { class: 'muted', text: pluriel(r.piecesAbsentes, 'fichier joint n’est plus', 'fichiers joints ne sont plus') + ' ici : non repris, car ils ont pu être supprimés à la fin de leur conservation.' }) : null,
      total ? h('label', {}, causeObligatoire() ? 'Cause (obligatoire, inscrite au journal)' : 'Cause (inscrite au journal)', cause) : null, total ? lp : null, suivi);
    if (!total) return U.modale('Restaurer depuis le dossier de secours', corps, [{ texte: 'Fermer' }], { large: true });
    var bilan = await U.modale('Restaurer depuis le dossier de secours', corps, [{ texte: 'Annuler' }, { texte: 'Restaurer', classe: 'primaire', action: async function () {
      var l = (cAbimes.checked ? r.aRemettre : []).concat(cAbsents.checked ? r.absents : []), c = cause.value === 'autre' ? prec.value.trim() : cause.value;
      if (!l.length) throw new Error('Cochez ce qu’il faut restaurer.');
      if (!c && (causeObligatoire() || cause.value === 'autre')) throw new Error('Indiquez la cause.');
      var x = await s().restaurerDepuisSecours(autre, l, c, function (n, t) { suivi.textContent = n + ' / ' + t + ' fichier(s) traité(s)'; });
      suivi.textContent = '';
      var reste = s().anomaliesIntegrite();
      return [pluriel(x.remis.length, 'fichier remis', 'fichiers remis') + ', ' + pluriel(x.misDeCote, 'fichier abîmé mis de côté', 'fichiers abîmés mis de côté') + ' (dossier « quarantaine »)' + (x.refuses.length ? ', ' + pluriel(x.refuses.length, 'refusé : ', 'refusés : ') + x.refuses[0].raison : '') + '.',
        (reste ? 'Le contrôle d’intégrité signale encore une anomalie : voir « Contrôle d’intégrité » sur cette page.' : 'Contrôle d’intégrité : aucune anomalie.') + ' Si la copie de secours était suspendue, elle reprend à son prochain passage.'];
    } }], { large: true });
    if (Array.isArray(bilan)) await U.modale('Restauration terminée', h('div', { class: 'pile' }, bilan.map(function (t) { return h('p', { text: t }); })), [{ texte: 'Fermer', classe: 'primaire' }]);
  }

  /** Réglage de l'administrateur : la cause n'est pas exigée par la loi, elle peut donc être rendue facultative. */
  function reglage() {
    var c = h('input', { type: 'checkbox', checked: causeObligatoire(), onchange: async function () {
      try { await U.enregistrerConfig([['sauvegarde', Object.assign({}, U.config().sauvegarde, { causeFacultative: !c.checked })]]); U.toast('Réglage enregistré.'); }
      catch (e) { c.checked = !c.checked; U.alerte(e.message || String(e)); }
    } });
    return h('label', { class: 'case' }, c, h('span', { text: 'Restauration depuis un dossier de secours : cause obligatoire' }));
  }

  U.restauration = { ouvrir: ouvrir, reglage: reglage };
})();
