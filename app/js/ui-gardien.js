// SPDX-License-Identifier: EUPL-1.2
/*
 * Réglages communs du gardien des postes (0.151.0), demande du porteur du 24 décembre 2026.
 * Paramètres → Données et conservation → Sauvegardes et exports. Réservé à l'administrateur. Logique : gardien.js.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, G = SIC.gardien;

  function demo() { return U.App.dossier.mode === 'demo'; }

  /** Dossier « gardien » choisi, ou celui que contient le dossier « Tessera » choisi. */
  async function dossierGardien(d) {
    if (d.handle.name.toLowerCase() === G.DOSSIER) return d.handle;
    try { return await d.handle.getDirectoryHandle(G.DOSSIER); }
    catch (e) { throw new Error('Choisissez le dossier « gardien », à côté de « app » et « data » dans le dossier réseau de Tessera. S’il n’existe pas, relancez « installer-tessera.cmd » dans ce dossier.'); }
  }

  function panneau() {
    var o = G.options(U.config());
    function frequence(n) { return h('select', {}, G.FREQUENCES.map(function (f) { return h('option', { value: String(f[0]), text: 'Toutes les ' + f[1].replace(/^heure$/, 'heures'), selected: f[0] === n }); })); }
    var actif = h('input', { type: 'checkbox', checked: o.actif }), fl = frequence(o.frequences.locale), fs = frequence(o.frequences.secours), fi = frequence(o.frequences.integrite),
      chemin = h('input', { type: 'text', value: o.secours.chemin, maxlength: 240, placeholder: '\\\\serveur\\partage\\Tessera-secours' }), seuil = h('input', { type: 'number', min: 1, max: 1000, value: String(o.secours.seuil) }),
      relais = h('input', { type: 'text', value: o.echanges.relais, maxlength: 240, placeholder: '\\\\poste-1\\relais-tessera' }), navette = h('input', { type: 'checkbox', checked: o.echanges.navette }), delai = h('input', { type: 'number', min: 0, max: 60, value: String(o.echanges.delai) }),
      fe = h('select', {}, G.ECHANGE.map(function (f) { return h('option', { value: String(f[0]), text: f[0] === 1 ? 'Chaque minute' : 'Toutes les ' + f[1], selected: f[0] === o.echanges.frequence }); })), cles = h('textarea', { rows: 2, value: o.echanges.cles.join('\n') }),
      etat = h('p', { class: 'muted', role: 'status', 'data-gardien-depot': o.enregistreLe ? 'oui' : 'non', text: o.enregistreLe ? 'Derniers réglages enregistrés pour les postes le ' + U.date(Date.parse(o.enregistreLe)) + '.' : 'Aucun réglage enregistré pour les postes.' });

    function lire() {
      var g = { actif: actif.checked, frequences: { locale: +fl.value, secours: +fs.value, integrite: +fi.value }, secours: { chemin: chemin.value.trim().replace(/\\+$/, ''), seuil: Number(seuil.value) }, echanges: { relais: relais.value.trim().replace(/\\+$/, ''), navette: navette.checked, delai: delai.value === '' ? NaN : Number(delai.value), frequence: +fe.value, cles: cles.value.split(/[\n,;]+/).map(function (x) { return x.trim(); }).filter(Boolean) }, enregistreLe: new Date().toISOString() };
      var d = G.defaut(g); if (d) { U.alerte(d); return null; }
      g.echanges.cles = G.options({ gardien: g }).echanges.cles;
      return g;
    }
    async function retenir(g, texte) {
      await U.enregistrerConfig([['gardien', g]]);
      etat.textContent = 'Derniers réglages enregistrés pour les postes le ' + U.date(Date.parse(g.enregistreLe)) + '.'; etat.setAttribute('data-gardien-depot', 'oui'); U.toast(texte);
    }
    function contenu(g) { return new TextEncoder().encode(G.fichier(Object.assign({}, U.config(), { gardien: g }))); }
    async function enregistrer() {
      var g = lire(); if (!g) return;
      try {
        if (demo()) { await retenir(g, 'Démonstration : aucun fichier écrit.'); return; }
        // Le sélecteur de dossier est ouvert directement par le clic de l'administrateur
        var d = await SIC.Dossier.choisirAutre('sic-gardien'), dir = await dossierGardien(d), octets = contenu(g), relu;
        try { await d.ecrireFichier(dir, G.FICHIER, octets); relu = await d.lireFichier(dir, G.FICHIER); }
        catch (e) { throw new Error('Windows refuse l’écriture dans ce dossier : c’est normal pour une session qui n’a que la lecture. Utilisez « Télécharger le fichier » et remettez-le à la personne qui peut y écrire. (' + (e.message || e) + ')'); }
        if (!relu || new TextDecoder().decode(relu) !== new TextDecoder().decode(octets)) throw new Error('Le fichier relu est différent de celui écrit : recommencez.');
        await retenir(g, 'Réglages enregistrés pour les postes.');
      } catch (e) { if (e.name !== 'AbortError') U.alerte(e.message || String(e)); }
    }
    async function telecharger() {
      var g = lire(); if (!g) return;
      try { U.telechargerOctets(G.FICHIER, contenu(g), 'application/json'); await retenir(g, 'Fichier à déposer dans le dossier « gardien » du réseau.'); }
      catch (e) { U.alerte(e.message || String(e)); }
    }
    return h('section', { class: 'panneau pile', 'data-gardien': '' }, h('h2', { text: 'Gardien des postes' }),
      h('p', { class: 'muted', text: 'Programme facultatif des postes Windows : une icône près de l’horloge fait les copies, contrôle l’intégrité et prévient l’agent en cas d’anomalie. Tessera fonctionne sans lui. Il n’a aucune clé : il ne lit ni les patients ni les saisies.' }),
      h('label', { class: 'case' }, actif, h('span', { text: 'Ouvrir le gardien sur les postes où Tessera est installé, à l’ouverture de la session' })),
      h('div', { class: 'grille-2' }, h('label', {}, 'Copie locale du poste', fl), h('label', {}, 'Contrôle d’intégrité', fi),
        h('label', {}, 'Dossier de secours (vide : pas de copie de secours par le gardien)', chemin), h('label', {}, 'Copie de secours', fs),
        h('label', {}, 'Suspendre la copie de secours au-delà de (saisies changées)', seuil)),
      h('h3', { text: 'Échanges entre postes sans réseau' }),
      h('p', { class: 'muted', text: 'Pour les postes qui ont une copie des données, dans un service où le travail à plusieurs postes sans réseau est activé (Secours du DPI). Le gardien porte les saisies chiffrées d’un poste à l’autre, sans les ouvrir ; Tessera vérifie celles qui arrivent.' }),
      h('div', { class: 'grille-2' }, h('label', {}, 'Dossier relais, partagé sur un poste du service (vide : aucun)', relais), h('label', {}, 'Échanger', fe),
        h('label', {}, 'Commencer après (minutes sans réseau)', delai), h('label', {}, 'Clés navettes autorisées : un numéro par ligne (vide : toute clé préparée par le gardien)', cles)),
      h('label', { class: 'case' }, navette, h('span', { text: 'Échanger aussi par clé USB navette : une clé préparée est échangée dès qu’elle est branchée, sans réseau' })),
      h('p', { class: 'muted', text: 'Tessera écrit un seul fichier, sans mot de passe ni donnée de patient, dans le dossier « gardien » du réseau. Ce dossier doit être en lecture seule pour les agents : ce droit se règle dans Windows, une seule fois. Les postes relisent le fichier toutes les 15 minutes.' }), etat,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: enregistrer }, 'Enregistrer pour les postes…'), h('button', { class: 'btn', type: 'button', onclick: telecharger }, 'Télécharger le fichier')));
  }

  U.gardien = { panneau: panneau };
})();
