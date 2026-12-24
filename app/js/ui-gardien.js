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
    function frequence(n, min) { return h('select', {}, G.FREQUENCES.filter(function (f) { return f[0] >= (min || 0); }).map(function (f) { return h('option', { value: String(f[0]), text: 'Toutes les ' + f[1].replace(/^heure$/, 'heures'), selected: f[0] === n }); })); }
    var actif = h('input', { type: 'checkbox', checked: o.actif }), fl = frequence(o.frequences.locale), fs = frequence(o.frequences.secours), fi = frequence(o.frequences.integrite),
      chemin = h('input', { type: 'text', value: o.secours.chemin, maxlength: 240, placeholder: '\\\\serveur\\partage\\Tessera-secours' }), seuil = h('input', { type: 'number', min: 1, max: 1000, value: String(o.secours.seuil) }),
      relais = h('input', { type: 'text', value: o.echanges.relais, maxlength: 240, placeholder: '\\\\poste-1\\relais-tessera' }), navette = h('input', { type: 'checkbox', checked: o.echanges.navette }), delai = h('input', { type: 'number', min: 0, max: 60, value: String(o.echanges.delai) }),
      fe = h('select', {}, G.ECHANGE.map(function (f) { return h('option', { value: String(f[0]), text: f[0] === 1 ? 'Chaque minute' : 'Toutes les ' + f[1], selected: f[0] === o.echanges.frequence }); })), cles = h('textarea', { rows: 2, value: o.echanges.cles.join('\n') }),
      ud = h('input', { type: 'number', min: 1, max: 720, value: String(o.usb.delai) }), uf = frequence(o.usb.frequence, 30), uc = h('input', { type: 'checkbox', checked: o.usb.chiffree }), un = h('textarea', { rows: 2, value: o.usb.cles.join('\n') }), usb = G.usbActive(U.config()), dpi = U.sauvegardeDpi.reglagesPostes(o.dpi, frequence), dpiVoulue = G.dpiActive(U.config()),
      ecartDpi = h('p', { class: 'texte-bad', role: 'alert', 'data-dpi-ecart': '' }),
      ecart = h('p', { class: 'texte-bad', role: 'alert', 'data-usb-ecart': '' }),
      etat = h('p', { class: 'muted', role: 'status', 'data-gardien-depot': o.enregistreLe ? 'oui' : 'non', text: o.enregistreLe ? 'Derniers réglages enregistrés pour les postes le ' + U.date(Date.parse(o.enregistreLe)) + '.' : 'Aucun réglage enregistré pour les postes.' });

    function numerosSaisis(c) { return c.value.split(/[\n,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
    /** Fonction activée ou arrêtée dans Validations depuis le dernier enregistrement : les postes ne le savent pas encore. */
    function direEcart(depose) { ecart.textContent = depose === usb ? '' : usb ? 'Copie sur clé USB activée dans Validations : enregistrez les réglages pour que les postes l’appliquent.' : 'Copie sur clé USB désactivée dans Validations, mais les postes la font encore : enregistrez les réglages pour l’arrêter.'; ecart.hidden = depose === usb; }
    /** Même rappel pour la copie de la sauvegarde du DPI, et pour une clé renouvelée depuis. */
    async function direEcartDpi(depose) {
      var t = !dpiVoulue && depose ? 'Copie de la sauvegarde du DPI désactivée dans Validations, mais les postes la font encore : enregistrez les réglages pour l’arrêter.' : dpiVoulue && !depose ? 'Copie de la sauvegarde du DPI activée dans Validations : indiquez le poste, puis enregistrez les réglages.' : '';
      if (dpiVoulue && depose) { try { if ((await U.sauvegardeDpi.cleADeposer()).publique !== depose.publique) t = 'Clé renouvelée depuis le dernier enregistrement : enregistrez les réglages pour que les postes utilisent la nouvelle.'; } catch (e) { t = e.message; } }
      ecartDpi.textContent = t; ecartDpi.hidden = !t;
    }
    function lire() {
      var g = { actif: actif.checked, frequences: { locale: +fl.value, secours: +fs.value, integrite: +fi.value }, secours: { chemin: chemin.value.trim().replace(/\\+$/, ''), seuil: Number(seuil.value) }, echanges: { relais: relais.value.trim().replace(/\\+$/, ''), navette: navette.checked, delai: delai.value === '' ? NaN : Number(delai.value), frequence: +fe.value, cles: numerosSaisis(cles) }, usb: { delai: ud.value === '' ? NaN : Number(ud.value), frequence: +uf.value, chiffree: uc.checked, cles: numerosSaisis(un) }, usbDepose: usb, dpi: dpiVoulue ? dpi.lire() : o.dpi, dpiDepose: null, enregistreLe: new Date().toISOString() };
      var d = G.defaut(g); if (d) { U.alerte(d); return null; }
      g.echanges.cles = G.options({ gardien: g }).echanges.cles; g.usb.cles = G.options({ gardien: g }).usb.cles;
      return g;
    }
    /** Clé publique remise aux postes, avec la fonction activée. */
    async function completer(g) { g.dpiDepose = await U.sauvegardeDpi.cleADeposer(); return g; }
    async function retenir(g, texte) {
      await U.enregistrerConfig([['gardien', g]]);
      etat.textContent = 'Derniers réglages enregistrés pour les postes le ' + U.date(Date.parse(g.enregistreLe)) + '.'; etat.setAttribute('data-gardien-depot', 'oui'); direEcart(usb); direEcartDpi(g.dpiDepose); U.toast(texte);
    }
    function contenu(g) { return new TextEncoder().encode(G.fichier(Object.assign({}, U.config(), { gardien: g }))); }
    async function enregistrer() {
      var g = lire(); if (!g) return;
      try {
        if (demo()) { await retenir(await completer(g), 'Démonstration : aucun fichier écrit.'); return; }
        // Le sélecteur de dossier est ouvert directement par le clic de l'administrateur
        var d = await SIC.Dossier.choisirAutre('sic-gardien'), dir = await dossierGardien(d), octets = contenu(await completer(g)), relu;
        try { await d.ecrireFichier(dir, G.FICHIER, octets); relu = await d.lireFichier(dir, G.FICHIER); }
        catch (e) { throw new Error('Windows refuse l’écriture dans ce dossier : c’est normal pour une session qui n’a que la lecture. Utilisez « Télécharger le fichier » et remettez-le à la personne qui peut y écrire. (' + (e.message || e) + ')'); }
        if (!relu || new TextDecoder().decode(relu) !== new TextDecoder().decode(octets)) throw new Error('Le fichier relu est différent de celui écrit : recommencez.');
        await retenir(g, 'Réglages enregistrés pour les postes.');
      } catch (e) { if (e.name !== 'AbortError') U.alerte(e.message || String(e)); }
    }
    async function telecharger() {
      var g = lire(); if (!g) return;
      try { await completer(g); U.telechargerOctets(G.FICHIER, contenu(g), 'application/json'); await retenir(g, 'Fichier à déposer dans le dossier « gardien » du réseau.'); }
      catch (e) { U.alerte(e.message || String(e)); }
    }
    direEcart(o.usbDepose); direEcartDpi(o.dpiDepose);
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
      h('h3', { text: 'Copie complète sur deux clés USB' }),
      h('p', { class: 'muted', text: 'Pour reconstituer Tessera si le réseau, le dossier de secours et les postes sont perdus. La clé A et la clé B, préparées dans le gardien, sont copiées dès qu’elles sont branchées : application et données chiffrées, sans les exports. Alterner les deux clés et garder à l’abri celle qui n’est pas branchée.' }), ecart,
      usb ? h('div', { class: 'pile', 'data-usb': '' }, h('div', { class: 'grille-2' }, h('label', {}, 'Prévenir sans clé à jour depuis (heures)', ud), h('label', {}, 'Clé laissée branchée : recopier', uf),
        h('label', {}, 'Clés de reconstitution autorisées : un numéro par ligne (vide : toute clé préparée par le gardien)', un)),
      h('label', { class: 'case' }, uc, h('span', { text: 'Exiger la protection BitLocker de Windows sur ces clés' })))
        : h('p', { class: 'muted', 'data-usb-inactif': '', text: 'Fonction désactivée. Elle s’active dans Validations, après l’avis du responsable de la sécurité informatique.' }),
      dpi.el, ecartDpi,
      h('p', { class: 'muted', text: 'Tessera écrit un seul fichier, sans mot de passe ni donnée de patient, dans le dossier « gardien » du réseau. Ce dossier doit être en lecture seule pour les agents : ce droit se règle dans Windows, une seule fois. Les postes relisent le fichier toutes les 15 minutes.' }), etat,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: enregistrer }, 'Enregistrer pour les postes…'), h('button', { class: 'btn', type: 'button', onclick: telecharger }, 'Télécharger le fichier')));
  }

  U.gardien = { panneau: panneau };
})();
