// SPDX-License-Identifier: EUPL-1.2
/*
 * Sauvegarde du DPI dans Tessera (0.154.0) : lecture pendant un incident (Secours du DPI → Sauvegarde du DPI), choix de
 * l'administrateur (postes et dossiers, quand la lire, essai des copies). Format et chiffrement : sauvegarde-dpi.js ; copie
 * faite par le gardien du poste qui reçoit la sauvegarde. Un document est déchiffré en mémoire, au moment de l'ouvrir.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, D = SIC.sauvegardeDpi, S = SIC.secours, TITRE = 16384;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function lib(iso) { var t = Date.parse(iso); return isNaN(t) ? 'date inconnue' : U.date(t); }
  function active() { return SIC.validations.actif(cfg(), D.FONCTION); }
  /** Services dont l'agent peut lire la sauvegarde maintenant. */
  function services() {
    if (!s() || s().formation || !active() || !U.secours.actif() || !s().detientCle(D.CLE)) return [];
    var st = s().etatModule(D.CLE) || S.reduire([]);
    return U.secours.mesServices().filter(function (sv) { return S.peutLireSauvegarde(st, cfg(), sv, U.prescriptions.rolesDans(sv)); });
  }

  // ------------------------------------------------------------ Documents d'un service
  var titres = {};
  async function documents(sv) {
    var rang = D.rangement(sv), noms = await s().dossier.nomsSauvegardeDpi(rang), l = [];
    for (var i = 0; i < noms.length; i++) {
      var k = rang + '/' + noms[i], x = titres[k];
      if (!x) {
        try { x = await s().ouvrirSauvegardeDpi(await s().dossier.lireSauvegardeDpi(rang, noms[i], TITRE), sv, true); x.fichier = noms[i]; x.t = D.dateNom(noms[i]); titres[k] = x; }
        catch (e) { x = { illisible: true, fichier: noms[i], t: D.dateNom(noms[i]), nom: '' }; }
      }
      l.push(x);
    }
    return D.grouper(l);
  }
  function montrerTexte(nom, o) { return U.modale(nom, h('pre', { class: 'dpi-document', tabindex: '0', text: D.texte(o) }), [{ texte: 'Fermer' }], { large: true }); }
  async function ouvrir(sv, x) {
    var type = D.affichable(x.nom), w = null;
    if (!type && !await U.confirmer('« ' + x.nom + ' » ne peut pas être affiché dans Tessera : il va être téléchargé en clair sur ce poste. Supprimez-le après lecture. Continuer ?')) return;
    if (type === 'application/pdf') w = window.open('', '_blank');
    try {
      var st = s().etatModule(D.CLE) || S.reduire([]), i = S.enCours(st, sv);
      var o = await s().dossier.lireSauvegardeDpi(D.rangement(sv), x.fichier);
      if (!o) throw new Error('Copie introuvable : elle a peut-être été remplacée par une plus récente. Rouvrez la liste.');
      var r = await s().ouvrirSauvegardeDpi(o, sv);
      // Ouverture inscrite au journal avant l'affichage : sans trace, pas de lecture
      await s().enregistrer('SECOURS_SAUVEGARDE', { service: sv, copie: x.fichier, incident: i ? i.id : '', forme: type ? 'lu' : 'telecharge', nom: ((s().compteEffectif() || {}).nom || '').slice(0, 80) });
      if (!type) { U.telechargerOctets(r.nom.split(/[\\/]/).pop(), r.octets, 'application/octet-stream'); return; }
      if (type === 'text/plain') { montrerTexte(r.nom, r.octets); return; }
      if (type === 'application/pdf') { if (w) { w.location = URL.createObjectURL(new Blob([r.octets], { type: type })); return; } throw new Error('Le navigateur a bloqué la nouvelle fenêtre : autorisez les fenêtres de Tessera, puis recommencez.'); }
      var b = ''; for (var n = 0; n < r.octets.length; n += 32768) b += String.fromCharCode.apply(null, r.octets.subarray(n, n + 32768));
      U.modale(r.nom, h('img', { class: 'doc-fichier-image', src: 'data:' + type + ';base64,' + btoa(b), alt: r.nom }), [{ texte: 'Fermer' }], { large: true });
    } catch (e) { if (w) w.close(); U.alerte(e.message || String(e)); }
  }
  function bouton(sv, x, petit) { return h('button', { class: 'btn petit' + (petit ? '' : ' primaire'), type: 'button', disabled: !!s().apercu, 'aria-label': 'Ouvrir ' + x.nom + ', sauvegarde du ' + lib(x.modifie), onclick: function () { ouvrir(sv, x); } }, 'Ouvrir'); }
  function ligne(sv, x) {
    if (x.illisible) return h('li', { class: 'se-ligne', 'data-dpi': 'illisible' }, h('div', { class: 'se-corps' }, h('b', { text: 'Copie illisible' }), h('small', { class: 'muted', text: 'Sauvegarde du ' + lib(new Date(x.t).toISOString()) + ' : fichier abîmé ou modifié, ou clé pas encore remise.' })));
    return h('li', { class: 'se-ligne', 'data-dpi': 'document' }, h('div', { class: 'se-corps' }, h('b', { text: x.nom }), h('small', { class: 'muted', text: 'Sauvegarde du ' + lib(x.modifie) + ', copiée par le poste ' + (x.poste || 'inconnu') }),
      x.versions.length ? h('details', {}, h('summary', { text: x.versions.length + (x.versions.length > 1 ? ' versions précédentes' : ' version précédente') }), h('ul', { class: 'se-detail' }, x.versions.map(function (v) { return h('li', { class: 'en-ligne' }, h('span', { text: lib(v.modifie) }), bouton(sv, v, true)); }))) : null), bouton(sv, x));
  }
  function bloc(sv) {
    var zone = h('div', { class: 'pile', 'aria-live': 'polite' }, h('p', { class: 'muted', text: 'Lecture de la liste…' })), chercher = h('input', { type: 'search', placeholder: 'Chercher un document', 'aria-label': 'Chercher un document' });
    documents(sv).then(function (l) {
      var recent = l.reduce(function (t, x) { return x.illisible ? t : Math.max(t, x.t); }, 0);
      U.vider(zone);
      if (!l.length) { zone.appendChild(h('p', { class: 'info', text: 'Aucune copie de la sauvegarde du DPI pour ce service.' })); return; }
      function dessiner() { var q = chercher.value.trim().toLowerCase(), v = l.filter(function (x) { return !q || x.nom.toLowerCase().indexOf(q) >= 0; }); U.vider(ul); v.slice(0, 200).forEach(function (x) { ul.appendChild(ligne(sv, x)); }); n.textContent = v.length > 200 ? '200 documents affichés sur ' + v.length + ' : précisez la recherche.' : v.length ? '' : 'Aucun document ne correspond.'; }
      var ul = h('ul', { class: 'rx-lignes' }), n = h('p', { class: 'muted', role: 'status' });
      if (recent) zone.appendChild(h('p', { class: 'se-etat se-ambre', text: 'Sauvegarde du ' + lib(new Date(recent).toISOString()) + '. Ce qui a été prescrit, donné ou noté dans le DPI après cette heure n’y figure pas.' }));
      if (l.length > 8) { chercher.addEventListener('input', dessiner); zone.appendChild(chercher); }
      zone.append(ul, n); dessiner();
    }).catch(function (e) { U.vider(zone).appendChild(h('p', { class: 'texte-bad', role: 'alert', text: 'Liste non lue : ' + (e.message || e) })); });
    return h('section', { class: 'panneau pile', 'data-sauvegarde-dpi': sv }, h('h2', { text: U.libService(sv) }), zone);
  }
  function vue() {
    var l = services().filter(function (sv) { return U.App.service === '*' || sv === U.App.service; });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Sauvegarde du DPI' })),
      h('p', { class: 'muted', text: 'Documents de la dernière sauvegarde du DPI reçue par le service, en lecture seule. Chaque ouverture est inscrite au journal, avec votre nom.' }),
      l.length ? l.map(bloc) : h('p', { class: 'info', text: S.options(cfg()).sauvegarde === 'incident' ? 'La sauvegarde du DPI se lit quand le mode secours est activé dans votre service, avec un rôle autorisé.' : 'Votre rôle n’ouvre pas la lecture de la sauvegarde du DPI.' }));
  }

  // ------------------------------------------------------------ Administration
  /** Réglage du module : quand la sauvegarde se lit. */
  function panneauLecture() {
    var o = S.options(cfg()).sauvegarde, sel = h('select', {}, [['incident', 'Seulement quand le mode secours est activé dans le service'], ['toujours', 'À tout moment']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === o }); }));
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Lecture de la sauvegarde du DPI' }), h('p', { class: 'muted', text: 'Fonction « ' + (SIC.validations.fonction(D.FONCTION) || {}).libelle + ' » de l’onglet Validations' + (active() ? '.' : ', désactivée.') + ' Les rôles autorisés se règlent dans Rôles et accès ; les postes et les dossiers, dans Sauvegardes et exports → Gardien des postes.' }), h('label', {}, 'La sauvegarde se lit', sel),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { U.secours.ecrire({ sauvegarde: sel.value }); } }, 'Enregistrer')));
  }
  /** Partie « sauvegarde du DPI » des réglages du gardien : { el, lire() }. `o` : réglages lus (gardien.js). */
  function reglagesPostes(o, frequence) {
    var actifIci = active(), lignes = [], corps = h('div', { class: 'pile' }), freq = frequence(o.frequence, 15), garde = h('input', { type: 'number', min: 1, max: 30, value: String(o.garde) }), delai = h('input', { type: 'number', min: 0, max: 720, value: String(o.delai) }), essai = h('div', { class: 'pile', 'aria-live': 'polite' }), rep = h('p', { class: 'muted' });
    function ajouter(x) {
      var l = { poste: h('input', { type: 'text', maxlength: 60, value: x.poste, placeholder: 'POSTE-IDE-1' }), service: h('select', {}, (cfg().services || []).map(function (y) { return h('option', { value: y.code, text: U.libService(y.code), selected: y.code === x.service }); })), dossier: h('input', { type: 'text', maxlength: 240, value: x.dossier, placeholder: 'C:\\SauvegardeDPI' }) };
      l.el = h('fieldset', { class: 'grille-2', 'data-dpi-source': '' }, h('legend', { text: 'Poste qui reçoit la sauvegarde' }), h('label', {}, 'Nom Windows du poste', l.poste), h('label', {}, 'Service', l.service), h('label', {}, 'Dossier où le DPI dépose sa sauvegarde', l.dossier), h('button', { class: 'btn', type: 'button', onclick: function () { lignes.splice(lignes.indexOf(l), 1); l.el.remove(); } }, 'Retirer ce poste'));
      lignes.push(l); corps.appendChild(l.el);
    }
    o.sources.forEach(ajouter);
    async function verifier() {
      U.vider(essai).appendChild(h('p', { class: 'muted', text: 'Vérification…' }));
      var svs = o.sources.map(function (x) { return x.service; }).filter(function (x, i, l) { return l.indexOf(x) === i; }), res = [];
      for (var i = 0; i < svs.length; i++) {
        var rang = D.rangement(svs[i]), dit = U.libService(svs[i]) + ' : ';
        try {
          var noms = (await s().dossier.nomsSauvegardeDpi(rang)).sort(), n = noms.pop();
          if (!n) res.push(['bad', dit + 'aucune copie.']);
          else { var r = await s().ouvrirSauvegardeDpi(await s().dossier.lireSauvegardeDpi(rang, n), svs[i]); r.octets.fill(0); res.push(['ok', dit + (noms.length + 1) + ' copie(s), la plus récente du ' + lib(r.modifie) + ' s’ouvre et son contenu est intact.']); }
        } catch (e) { res.push(['bad', dit + (e.message || e)]); }
      }
      U.vider(essai); (res.length ? res : [['bad', 'Aucun poste enregistré.']]).forEach(function (x) { essai.appendChild(h('p', { class: x[0] === 'ok' ? 'texte-ok' : 'texte-bad', 'data-dpi-essai': x[0], text: x[1] })); });
    }
    if (actifIci && s().detientCle(D.CLE)) s().cleSauvegardeDpi().then(function (c) { return D.repere(c.publique); }).then(function (r) { rep.textContent = 'Repère de la clé, à comparer avec celui affiché par le gardien : ' + r + '.'; }).catch(function (e) { rep.textContent = e.message; });
    var el = h('div', { class: 'pile', 'data-dpi-postes': '' }, h('h3', { text: 'Sauvegarde du dossier patient informatisé (DPI)' }),
      h('p', { class: 'muted', text: 'Pour ne pas dépendre du seul poste qui reçoit la sauvegarde du DPI. Le gardien de ce poste en fait une copie chiffrée dans les données de Tessera, reprise par les copies locales, le dossier de secours et les clés USB. L’original est seulement lu : il n’est ni modifié, ni déplacé, ni supprimé. La copie se lit dans Secours du DPI.' }),
      actifIci ? [corps, h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: function () { ajouter({ poste: '', service: '', dossier: '' }); } }, 'Ajouter un poste'), h('button', { class: 'btn', type: 'button', onclick: verifier }, 'Vérifier les copies')), essai,
        h('div', { class: 'grille-2' }, h('label', {}, 'Chercher une nouvelle sauvegarde', freq), h('label', {}, 'Garder les anciennes copies (jours)', garde), h('label', {}, 'Prévenir sans nouvelle sauvegarde depuis (heures ; 0 : jamais)', delai)), rep]
        : h('p', { class: 'muted', 'data-dpi-inactif': '', text: 'Fonction désactivée. Elle s’active dans Validations, après les avis demandés par l’établissement.' }));
    return { el: el, lire: function () { return { frequence: +freq.value, garde: garde.value === '' ? NaN : Number(garde.value), delai: delai.value === '' ? NaN : Number(delai.value), sources: lignes.map(function (l) { return { poste: l.poste.value.trim().toUpperCase(), service: l.service.value, dossier: l.dossier.value.trim().replace(/\\+$/, '') }; }) }; } };
  }
  /** Clé remise aux postes au prochain enregistrement, ou null si la fonction est désactivée. */
  async function cleADeposer() { return active() ? s().cleSauvegardeDpi() : null; }

  U.sauvegardeDpi = { active: active, services: services, vue: vue, panneauLecture: panneauLecture, reglagesPostes: reglagesPostes, cleADeposer: cleADeposer };
})();
