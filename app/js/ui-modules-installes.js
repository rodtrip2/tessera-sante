// SPDX-License-Identifier: EUPL-1.2
/*
 * Administration → Modules installés (0.115.0) : modules livrés avec Tessera (auteur, version, ce qu'ils fournissent et
 * ce dont ils dépendent) et modules ajoutés par l'établissement (approbation par l'administrateur, empreintes,
 * état du chargement). Logique : modules-etablissement.js, charte-modules.js.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, ME = SIC.modulesEtablissement, V = SIC.validations;

  function s() { return U.App.session; }
  function admin() { return !!s() && s().roles().indexOf('ADMIN') >= 0; }
  function cfg() { return U.config(); }
  function jour(iso) { return iso ? new Date(Date.parse(iso)).toLocaleDateString('fr-FR') : ''; }

  function tableauLivres() {
    var mods = SIC.modules.liste().filter(function (m) { return !m.etablissement; });
    return h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Module', 'Version', 'Auteur', 'Fournit', 'Dépend de'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
      h('tbody', {}, mods.map(function (m) {
        return h('tr', {}, h('td', {}, U.icone ? U.icone(m.id) : null, ' ' + m.libelle), h('td', { text: m.version }), h('td', { text: m.auteur || 'Projet Tessera Santé' }),
          h('td', { text: m.fournitures.map(function (f) { return f.nom + ' v' + f.version; }).join(', ') || '—' }),
          h('td', { text: m.besoins.map(function (b) { return b.fourniture + ' v' + b.version + (b.obligatoire ? '' : ' (facultatif)'); }).join(', ') || '—' }));
      }))));
  }

  function etatModule(id) {
    if (!V.actif(cfg(), ME.FONCTION)) return { classe: '', texte: 'Non chargé : fonction désactivée (onglet Validations)' };
    var r = ME.resultat(id);
    if (r && r.etat === 'charge') return { classe: 'ok', texte: 'Chargé' };
    if (r && r.etat === 'refuse') return { classe: 'warn', texte: 'Refusé : ' + r.texte };
    return { classe: '', texte: 'Chargé à la prochaine connexion' };
  }

  function carteApprouve(id, m) {
    var e = etatModule(id);
    return h('section', { class: 'panneau' },
      h('div', { class: 'barre' }, h('h3', { text: m.libelle + (m.version ? ' ' + m.version : '') + ' (' + id + ')' }), h('div', { class: 'espace' }), h('span', { class: 'badge ' + e.classe, text: e.texte })),
      h('p', { text: 'Auteur : ' + (m.auteur || 'non indiqué') + ' ; licence : ' + (m.licence || 'non indiquée') + '. Approuvé le ' + jour(m.le) + ' par ' + (m.par || '?') + (m.reference ? ' (référence : ' + m.reference + ')' : '') + '.' }),
      h('p', { class: 'muted', text: 'Module non relu par le projet Tessera Santé : sa relecture relève de l’établissement.' }),
      h('ul', { class: 'liste-simple' }, m.fichiers.map(function (f) { return h('li', {}, h('code', { text: ME.adresse(id, f.nom) }), ' — ', h('code', { text: f.integrite })); })),
      admin() ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn petit', type: 'button', onclick: async function () {
        if (!(await U.confirmer('Retirer l’approbation du module « ' + m.libelle + ' » ? Il ne sera plus chargé à la prochaine connexion ; ses données sont conservées.'))) return;
        await s().enregistrer('CONFIG', { cle: 'modulesEtablissement', valeur: ME.retirer(cfg(), id) });
        U.toast('Approbation retirée.'); U.rendreContenu();
      } }, 'Retirer l’approbation')) : null);
  }

  async function lireFichiers(liste) {
    var res = [];
    for (var i = 0; i < liste.length; i++) {
      var f = liste[i], octets = await f.arrayBuffer();
      res.push({ nom: f.name, texte: new TextDecoder().decode(octets), integrite: await ME.empreinte(octets) });
    }
    return res;
  }

  function modaleApprouver() {
    var choix = h('input', { type: 'file', multiple: true, accept: '.js', 'aria-label': 'Fichiers du module' });
    var zone = h('div', { class: 'pile' });
    var reference = h('input', { type: 'text', maxlength: 300, placeholder: 'Ex. : avis du responsable de la sécurité informatique du 2 février 2027', 'aria-label': 'Référence de la relecture' });
    var analyse = null;
    choix.onchange = async function () {
      zone.textContent = ''; analyse = null;
      try {
        var lus = await lireFichiers(Array.prototype.slice.call(choix.files || []));
        var a = ME.analyser(lus, SIC.charteModules);
        if (a.id && SIC.modules.obtenir(a.id) && !SIC.modules.obtenir(a.id).etablissement) a.erreurs.push({ fichier: '', ligne: 0, texte: 'identifiant déjà pris par un module livré : ' + a.id });
        analyse = a;
        zone.appendChild(h('p', {}, h('b', { text: (a.declaration.libelle || a.id || '?') + (a.declaration.version ? ' ' + a.declaration.version : '') }), ' — auteur : ' + (a.declaration.auteur || 'non indiqué') + ', licence : ' + (a.declaration.licence || 'non indiquée')));
        zone.appendChild(a.erreurs.length
          ? h('div', { class: 'alerte' }, h('p', { text: a.erreurs.length + ' règle(s) non respectée(s) : le module ne peut pas être approuvé.' }), h('ul', {}, a.erreurs.map(function (x) { return h('li', { text: x.fichier + (x.ligne ? ' ligne ' + x.ligne : '') + ' : ' + x.texte }); })))
          : h('p', { class: 'info', text: 'Règles de forme respectées. Le module reste à relire avant d’être utilisé sur des données réelles.' }));
        zone.appendChild(h('ul', { class: 'liste-simple' }, a.fichiers.map(function (f) { return h('li', {}, h('code', { text: f.nom }), ' — ', h('code', { text: f.integrite })); })));
      } catch (e) { zone.appendChild(h('p', { class: 'alerte', text: 'Lecture impossible : ' + e.message })); }
    };
    var contenu = h('div', { class: 'pile' },
      h('p', { text: 'Choisissez les fichiers du module (« module-<identifiant>.js » et, s’il y en a une, « ui-<identifiant>.js »), tels qu’ils ont été posés par le service informatique dans le dossier « modules-etablissement ». Ils sont lus sur ce poste, sans être exécutés.' }),
      h('label', {}, 'Fichiers', choix), zone, h('label', {}, 'Référence de la relecture (facultative)', reference));
    return U.modale('Approuver un module de l’établissement', contenu, [
      { texte: 'Annuler' },
      { texte: 'Approuver', classe: 'primaire', action: async function () {
        if (!analyse || !analyse.id) throw new Error('Choisissez les fichiers du module.');
        if (analyse.erreurs.length) throw new Error('Le module ne respecte pas les règles : il ne peut pas être approuvé.');
        var moi = s().compteEffectif() || {};
        var entree = Object.assign({}, analyse.declaration, { fichiers: analyse.fichiers.map(function (f) { return { nom: f.nom, integrite: f.integrite }; }), le: new Date().toISOString(), par: moi.nom || '', reference: reference.value.trim() });
        await s().enregistrer('CONFIG', { cle: 'modulesEtablissement', valeur: ME.approuver(cfg(), analyse.id, entree) });
        U.toast('Module approuvé : il sera chargé à la prochaine connexion.');
      } }
    ], { focus: choix });
  }

  function vue() {
    var a = ME.approuves(cfg()), ids = Object.keys(a), actif = V.actif(cfg(), ME.FONCTION);
    return h('div', { class: 'pile' },
      h('h1', { text: 'Modules installés' }),
      h('section', { class: 'panneau' }, h('h2', { text: 'Modules livrés avec Tessera' }),
        h('p', { class: 'muted', text: 'Relus et publiés par le projet Tessera Santé ; activés service par service dans les réglages généraux.' }), tableauLivres()),
      h('section', { class: 'panneau' },
        h('div', { class: 'barre' }, h('h2', { text: 'Modules ajoutés par l’établissement' }), h('div', { class: 'espace' }),
          admin() ? h('button', { class: 'btn primaire', type: 'button', onclick: modaleApprouver }, '+ Approuver un module') : null),
        h('p', { class: actif ? 'muted' : 'alerte', text: actif
          ? 'Fonction activée : les modules approuvés sont chargés après la connexion, seulement si leurs fichiers n’ont pas changé depuis l’approbation.'
          : 'Fonction désactivée (onglet Validations : responsable de la sécurité informatique, service informatique) : aucun module de l’établissement n’est chargé.' }),
        h('p', { class: 'muted', text: 'Le service informatique pose les fichiers de chaque module dans le dossier « modules-etablissement\\<identifiant>\\ » à côté du dossier « app » ; le script de mise à jour les recopie à chaque mise à jour. Règles et démarche : guide du développeur de modules (docs/modules.md).' }),
        ids.length ? h('div', { class: 'pile' }, ids.map(function (id) { return carteApprouve(id, a[id]); })) : h('p', { class: 'muted', text: 'Aucun module approuvé.' })));
  }

  /** Après la connexion : charge les modules approuvés, puis relit les journaux s'il en est arrivé de nouveaux. */
  async function chargerApresConnexion() {
    var ss = s();
    if (!ss || ss.formation || !ss.etat) return;
    try { if (await ME.charger(cfg())) await ss.modulesAjoutes(); } catch (e) { /* refus gardés dans l'écran « Modules installés » */ }
  }

  U.modulesInstalles = { vue: vue, chargerApresConnexion: chargerApresConnexion };
})();
