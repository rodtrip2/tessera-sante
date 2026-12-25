// SPDX-License-Identifier: EUPL-1.2
/*
 * Analyse de la sauvegarde du DPI (0.159.0) : l'écran. Trois temps : choisir le dossier, relire les intitulés masqués, relire
 * puis enregistrer le rapport. Rien n'est écrit sur le disque avant « Enregistrer », rien n'est gardé après la fermeture.
 */
(function () {
  'use strict';
  var A = self.SIC.analyseDpi, racine = document.getElementById('analyse'), MONTRES = 200;
  function h(nom, attrs) {
    var e = document.createElement(nom); Object.keys(attrs || {}).forEach(function (k) { var v = attrs[k]; if (k === 'text') e.textContent = v; else if (/^on/.test(k)) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); });
    [].slice.call(arguments, 2).forEach(function (c) { if (c != null) e.append(c); }); return e;
  }
  function pause() { return new Promise(function (r) { setTimeout(r, 0); }); }
  var suite = h('div', { class: 'pile' }), releve = null, arret = false, occupe = false;

  // ---- 1. Choisir
  var entree = h('input', { type: 'file', webkitdirectory: true, multiple: true, hidden: true, onchange: function () {
    var l = Array.from(entree.files).map(function (f) { return decrire(f, (f.webkitRelativePath || f.name).split('/').slice(f.webkitRelativePath ? 1 : 0).join('/')); }); entree.value = ''; if (l.length) lancer(l);
  } });
  function decrire(f, chemin) { return { chemin: chemin, taille: f.size, date: f.lastModified, lire: async function () { return new Uint8Array(await f.arrayBuffer()); } }; }
  async function parcourir(dossier, chemin, l, dire) {
    for await (var x of dossier.values()) {
      if (arret) return;
      if (x.kind === 'directory') await parcourir(x, chemin + x.name + '/', l, dire);
      else { try { l.push(decrire(await x.getFile(), chemin + x.name)); } catch (e) { l.push({ chemin: chemin + x.name, taille: 0, date: 0, lire: async function () { throw new Error('illisible'); } }); } if (l.length % 200 === 0) dire(l.length); }
    }
  }
  async function choisir() {
    if (occupe) return;
    if (!window.showDirectoryPicker) { entree.click(); return; }
    var d; try { d = await window.showDirectoryPicker({ id: 'sauvegarde-dpi', mode: 'read' }); } catch (e) { if (e.name !== 'AbortError') entree.click(); return; }
    var l = [], t = h('p', { role: 'status', text: 'Recherche des fichiers…' }); arret = false; occupe = true; suite.replaceChildren(h('section', { class: 'panneau' }, t));
    try { await parcourir(d, '', l, function (n) { t.textContent = 'Recherche des fichiers… ' + n; }); } catch (e) { occupe = false; probleme('Le dossier n’a pas pu être lu en entier. Vérifiez vos droits sur ce dossier.'); return; }
    occupe = false; if (l.length) lancer(l); else probleme('Ce dossier est vide.');
  }
  function probleme(t) { suite.replaceChildren(h('p', { class: 'alerte', role: 'alert', text: t })); }

  async function lancer(fichiers) {
    if (occupe) return; occupe = true; arret = false; releve = null;
    var barre = h('progress', { max: 1, value: 0, 'aria-label': 'Avancement de l’analyse' }), t = h('p', { role: 'status', text: 'Analyse en cours…' });
    suite.replaceChildren(h('section', { class: 'panneau pile' }, h('h2', { text: 'Analyse en cours' }), barre, t, h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: function () { arret = true; } }, 'Arrêter'))));
    try { releve = await A.analyse.analyser(fichiers, { arret: function () { return arret; }, avancer: async function (n, sur) { barre.value = n / sur; if (n % 5 === 0 || n === sur) { t.textContent = n + ' sur ' + sur + ' documents'; await pause(); } } }); }
    catch (e) { occupe = false; probleme('L’analyse s’est arrêtée sur une erreur. Réessayez avec un dossier plus petit.'); return; }
    occupe = false; relire();
  }

  // ---- 2. Intitulés, 3. Rapport
  function relire() {
    var liste = A.analyse.aRelire(releve), gardes = new Set(), texte = h('textarea', { rows: 24, spellcheck: 'false', wrap: 'off', 'aria-label': 'Rapport à relire', 'data-rapport': true }), dit = h('p', { role: 'status', class: 'muted' }), modifie = false, corps = h('div', { class: 'pile' });
    function ecrire() { texte.value = A.analyse.rapport(releve, gardes, self.SIC.VERSION); modifie = false; dit.textContent = ''; }
    texte.addEventListener('input', function () { modifie = true; });
    function choix(x) {
      return h('label', { class: 'case' }, h('input', { type: 'checkbox', onchange: function (ev) { if (ev.target.checked) gardes.add(x.cle); else gardes.delete(x.cle); var avant = modifie; ecrire(); if (avant) dit.textContent = 'Rapport refait : vos corrections à la main ont été remplacées.'; } }),
        h('span', {}, x.t, ' ', h('small', { text: '(' + x.ou + ', ' + x.docs + (x.docs > 1 ? ' documents)' : ' document)') })));
    }
    function montrer(tout) { corps.replaceChildren.apply(corps, liste.slice(0, tout ? liste.length : MONTRES).map(choix).concat(!tout && liste.length > MONTRES ? [h('button', { class: 'btn', type: 'button', onclick: function () { var g = new Set(gardes); montrer(true); Array.from(corps.querySelectorAll('input')).forEach(function (c, i) { c.checked = g.has(liste[i].cle); }); } }, 'Voir les ' + (liste.length - MONTRES) + ' autres')] : [])); }
    montrer(false); ecrire();
    suite.replaceChildren(
      h('section', { class: 'panneau pile', 'data-intitules': true }, h('h2', { text: '2. Relire les intitulés masqués' }),
        h('p', { text: liste.length ? 'Ces intitulés contiennent un mot inconnu de l’outil : ils sont masqués. Cochez seulement ceux qui sont des titres du logiciel (« Horaires de distribution »…), sans aucun nom de patient, d’agent ou de lieu. Dans le doute, ne cochez pas.' : 'Tous les intitulés sont déjà lisibles : rien à cocher.' }),
        liste.length ? h('p', { class: 'alerte', text: 'Cette liste montre des textes réels : ne la photographiez pas et ne la copiez pas.' }) : null, corps),
      h('section', { class: 'panneau pile' }, h('h2', { text: '3. Relire et enregistrer le rapport' }),
        h('p', { text: 'Lisez-le en entier. Vous pouvez effacer une ligne ou un mot dans le cadre avant d’enregistrer. S’il reste un nom, une date ou un numéro réel, ne le transmettez pas.' }), texte,
        h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { enregistrer(texte.value); dit.textContent = 'Rapport enregistré dans les téléchargements de ce poste.'; } }, 'Enregistrer le rapport'),
          h('button', { class: 'btn', type: 'button', onclick: async function () { try { await navigator.clipboard.writeText(texte.value); dit.textContent = 'Rapport copié.'; } catch (e) { texte.focus(); texte.select(); dit.textContent = 'Copie refusée par le navigateur : le texte est sélectionné, faites Ctrl + C.'; } } }, 'Copier'),
          h('button', { class: 'btn', type: 'button', onclick: function () { releve = null; suite.replaceChildren(); } }, 'Effacer et recommencer')), dit));
  }
  function enregistrer(t) {
    var u = URL.createObjectURL(new Blob(['\ufeff' + t.replace(/\r?\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })), a = h('a', { href: u, download: 'analyse-sauvegarde-dpi.txt' });
    document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
  }

  racine.append(h('h1', { text: 'Analyse de la sauvegarde du DPI' }),
    h('section', { class: 'panneau pile' }, h('p', { text: 'Cette page lit le dossier où le dossier patient informatisé (DPI) dépose sa sauvegarde et décrit comment il est fait : sortes de documents, titres, colonnes, emplacements. Dans le rapport, les lettres deviennent « A » et les chiffres « 9 », sauf une liste fixe de mots du soin. Les seules dates lisibles sont celles d’écriture des fichiers.' }),
      h('ul', {}, h('li', { text: 'Tout se passe sur ce poste : la page n’a aucun accès au réseau et ne modifie aucun fichier.' }), h('li', { text: 'Le navigateur peut parler d’« importer » ou d’« envoyer » les fichiers vers ce site : ils sont seulement lus sur le poste.' }), h('li', { text: 'Un document numérisé (image) ou protégé par mot de passe est signalé, mais pas lu.' })),
      h('p', { class: 'alerte', text: 'Avant de l’utiliser sur une vraie sauvegarde, prévenez le service informatique et le délégué à la protection des données (DPO, référent RGPD), et utilisez un poste de l’hôpital.' })),
    h('section', { class: 'panneau pile' }, h('h2', { text: '1. Choisir la sauvegarde' }),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: choisir }, 'Choisir le dossier'), h('button', { class: 'btn', type: 'button', onclick: function () { lancer(A.exemples.fichiers()); } }, 'Essayer avec une sauvegarde fictive')), entree),
    suite, h('p', { class: 'muted', text: 'Tessera Santé ' + self.SIC.VERSION + '. Au plus 200 documents lus par sorte, répartis sur tout le dossier.' }));
})();
