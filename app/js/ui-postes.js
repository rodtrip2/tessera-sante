// SPDX-License-Identifier: EUPL-1.2
/*
 * Secours du DPI — travail à plusieurs postes sans réseau, interface (0.144.0). Logique : postes-service.js ; fichiers
 * échangés : store.js (`echangerAvec`), session.js (`echangerSaisies`).
 * Onglet « Postes du service » (ce poste, échanges, patients et postes, répartition par chambre), blocage du plan de soins,
 * échange automatique avec le dossier relais, réglages de l'administrateur.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, S = SIC.secours, PO = SIC.postesService, RX = U.prescriptions;
  var INTERVALLE = 60000, POSTE_DEMO = 'demo-poste-1';
  var ech = { minuteur: null, relais: null, autorise: false, enCours: false, vus: new Set(), gardien: null, erreurGardien: '', vusGardien: new Set(), dernier: null, erreur: '', refusees: [], differentes: [], nouvelles: null, publie: '', double: '', montre: '' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function st() { try { return s().detientCle('secours') ? s().etatModule('secours') || S.reduire([]) : null; } catch (e) { return null; } }
  function demo() { return !!U.App.dossier && U.App.dossier.mode === 'demo'; }
  function local() { return U.App.secours === 'local'; }
  function actif(sv) { return U.secours.actif() && PO.options(cfg(), sv).actif; }
  function services() { return U.secours.mesServices().filter(actif); }
  function peut(sv, type) { return !s().apercu && S.droits.peut(RX.rolesDans(sv), type, cfg()); }
  function idPoste() { return demo() ? POSTE_DEMO : U.miroir.idPoste(); }
  function pluriel(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
  function contexte(sv) { var e = st(); return { service: sv, poste: idPoste(), local: local(), incident: e && S.enCours(e, sv) }; }
  function patientsDe(sv) {
    var f = RX.fiches();
    return Object.keys(f).map(function (k) { return f[k]; }).filter(function (x) { return x && !x.fusionneDans && !x.supprime && x.service === sv && RX.sejourEnCours(x); }).sort(function (a, b) {
      return String(RX.sejourEnCours(a).chambre || '~').localeCompare(String(RX.sejourEnCours(b).chambre || '~'), 'fr', { numeric: true }) || RX.nomP(a).localeCompare(RX.nomP(b), 'fr');
    });
  }
  function nomPatient(f) { var c = RX.sejourEnCours(f).chambre; return (c ? 'Ch. ' + c + ' · ' : '') + RX.nomP(f); }
  /** Pas d'annulation d'un geste : l'autre poste a pu recevoir le changement entre-temps. On revient en arrière en attribuant de nouveau. */
  async function enregistrer(type, d) { await s().enregistrer(type, d); s().derniereSaisie = null; }
  function autreMotif(l, requis) {
    var sel = h('select', { onchange: maj }, [h('option', { value: '', text: requis ? 'À choisir' : 'Non précisé' })].concat(l.map(function (m) { return h('option', { value: m, text: m }); }), [h('option', { value: 'autre', text: 'Autre' })])), prec = h('input', { type: 'text', maxlength: 200 }), lp = h('label', { hidden: true }, 'Préciser', prec);
    function maj() { lp.hidden = sel.value !== 'autre'; }
    return { el: h('div', { class: 'pile serre' }, h('label', {}, 'Motif' + (requis ? ' (obligatoire)' : ''), sel), lp), lire: function () { return sel.value === 'autre' ? prec.value.trim() : sel.value; } };
  }

  // ------------------------------------------------------------ Règle « un patient, un poste » dans le plan de soins
  /** Ligne du plan qui ne peut pas être validée sur ce poste : { code, texte }, ou null. */
  function blocage(p) {
    var f = p && RX.fiches()[p.patientId];
    if (f && f.fusionneDans) f = RX.fiches()[f.fusionneDans] || f;
    var r = f && p.categorie === 'traitement' && PO.priseARelire(retirees(), RX.idsDe(f));
    if (r) return { code: 'relire', texte: 'Une administration faite à ce patient sur « ' + nomPosteRetire(r) + ' », après le retrait de ce poste, attend d’être relue : relisez-la avant de valider ses traitements, pour ne pas donner deux fois.' };
    return f && actif(f.service) ? PO.blocage(st(), cfg(), contexte(f.service), f.id, p.categorie) : null;
  }
  function verifier(p) { var b = blocage(p); if (b) throw new Error(b.texte); }
  /** Rappel en tête du plan d'un patient ; null si rien n'est à dire. */
  function rappel(f) { var a = rappelPoste(f), b = rappelRelecture(f); return a || b ? h('div', { class: 'pile serre' }, b, a) : null; }
  function rappelRelecture(f) {
    var ids = RX.idsDe(f), l = aRelire().filter(function (x) { return ids.indexOf((x.e.data || {}).patientId) >= 0; }), prise = PO.priseARelire(l, ids);
    if (!l.length) return null;
    return h('div', { class: 'se-etat ' + (prise ? 'se-rouge' : 'se-ambre'), 'data-poste': 'relire' }, h('p', { text: pluriel(l.length, 'saisie de ce patient vient', 'saisies de ce patient viennent') + ' d’un poste retiré et n’' + (l.length > 1 ? 'apparaissent' : 'apparaît') + ' pas ici.' + (prise ? ' Au moins une est une administration : ses traitements ne se valident pas avant la relecture.' : '') }),
      h('div', { class: 'en-ligne' }, h('button', { class: 'btn', type: 'button', onclick: function () { U.ouvrirFenetre('secours', 'postes'); } }, 'Relire…')));
  }
  function rappelPoste(f) {
    if (!actif(f.service)) return null;
    var sv = f.service, e = st(), c = contexte(sv), b = PO.blocage(e, cfg(), c, f.id, 'traitement'), a = PO.attribution(e, sv, f.id);
    if (!PO.applicable(e, cfg(), c)) return null;
    if (!b) return a && a.conflit ? h('p', { class: 'se-etat se-ambre', text: texteConflit(sv, a) }) : null;
    return h('div', { class: 'se-etat se-ambre', 'data-poste': b.code }, h('p', { text: b.texte }), h('div', { class: 'en-ligne' },
      b.code !== 'declarer' && peut(sv, 'SECOURS_ATTRIBUTION') ? h('button', { class: 'btn', type: 'button', onclick: function () { dialogueAttribuer(sv, f); } }, b.code === 'attribuer' ? 'Attribuer à un poste…' : 'Reprendre sur ce poste…') : null,
      h('button', { class: 'btn', type: 'button', onclick: function () { U.ouvrirFenetre('secours', 'postes'); } }, 'Postes du service')));
  }
  function texteConflit(sv, a) { return 'Ce patient a pu être suivi sur deux postes à la fois (' + PO.libelle(st(), sv, a.conflit.poste) + ' et ' + PO.libelle(st(), sv, a.poste) + ') : vérifiez les prises validées de chaque côté.'; }

  // ------------------------------------------------------------ Poste retiré : saisies à relire (0.158.0)
  function retirees() { return (s() && !s().formation && s().retirees) || []; }
  function aRelire() { return retirees().filter(function (x) { return !x.decision; }); }
  function nomPosteRetire(x) { return PO.libelle(st(), x.service, x.poste); }
  /** Ce poste, sur sa copie locale, a été retiré : date du retrait, ou ''. */
  function moiRetire() { return local() && !demo() ? PO.retireLe(st(), idPoste()) : ''; }
  /** Résumé du journal, sans le nom du patient, déjà dans le titre. */
  function texteSaisie(e) { try { var t = U.journalDe(e).resume(e) || '', n = patientDe(e) + ' — '; return n.length > 3 && t.indexOf(n) === 0 ? t.slice(n.length) : t; } catch (x) { return ''; } }
  function typeSaisie(e) { try { return U.journalDe(e).libelleType(e.type); } catch (x) { return e.type; } }
  function patientDe(e) { var f = RX.fiches()[(e.data || {}).patientId]; return f ? RX.nomP(f) : ''; }
  function relire(sv, l, decision) {
    var ecarter = decision === 'ecarter', o = PO.options(cfg(), sv), motif = ecarter ? autreMotif(PO.MOTIFS_ECART, o.motifEcart) : null, prises = l.filter(function (x) { return /^ADMINISTRATION/.test(x.e.type); }).length;
    return U.modale((ecarter ? 'Écarter ' : 'Accepter ') + pluriel(l.length, 'saisie', 'saisies'), h('div', { class: 'pile' },
      h('p', { text: ecarter ? 'Ces saisies n’apparaîtront pas dans les dossiers. Elles restent gardées, et peuvent être acceptées plus tard.' : 'Ces saisies rejoignent les dossiers, à leur date et avec leur auteur.' }),
      prises ? h('p', { class: 'se-etat se-rouge', text: pluriel(prises, 'administration', 'administrations') + ' : vérifiez avec l’équipe ce qui a vraiment été donné, et si ce n’a pas déjà été validé sur un autre poste.' }) : null, motif && motif.el),
      [{ texte: 'Annuler' }, { texte: ecarter ? 'Écarter' : 'Accepter', classe: ecarter ? 'danger' : 'primaire', action: async function () {
        await enregistrer('SECOURS_RELECTURE', { service: sv, saisies: l.map(function (x) { return x.e.id; }), decision: decision, motif: motif ? motif.lire() : '', nom: RX.moi() });
        U.toast(ecarter ? 'Saisies écartées.' : 'Saisies acceptées.');
      } }]);
  }
  function panneauRelecture(sv) {
    var l = retirees().filter(function (x) { return x.service === sv; }), attente = l.filter(function (x) { return !x.decision; }), ecartees = l.filter(function (x) { return x.decision && x.decision.decision === 'ecarter'; });
    if (!attente.length && !ecartees.length) return null;
    var peutRelire = peut(sv, 'SECOURS_RELECTURE') && !moiRetire();
    function ligne(x) {
      var e = x.e, quoi = typeSaisie(e), qui = patientDe(e);
      return h('li', { class: 'se-ligne', 'data-a-relire': x.decision ? 'ecartee' : 'attente' }, h('div', { class: 'se-corps' }, h('b', { text: quoi + (qui ? ' · ' + qui : '') }), h('span', { text: texteSaisie(e) }),
        h('span', { class: 'muted', text: 'Le ' + RX.quand(e.at) + ', par ' + s().nomAuteur(e.by) + ', sur ' + nomPosteRetire(x) + (x.decision ? '. Écartée par ' + (x.decision.nom || s().nomAuteur(x.decision.par)) + (x.decision.motif ? ' (' + x.decision.motif + ')' : '') : '') })),
        peutRelire ? h('div', { class: 'en-ligne se-actions' }, h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Accepter : ' + quoi + (qui ? ', ' + qui : ''), onclick: function () { relire(sv, [x], 'accepter'); } }, 'Accepter…'),
          x.decision ? null : h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Écarter : ' + quoi + (qui ? ', ' + qui : ''), onclick: function () { relire(sv, [x], 'ecarter'); } }, 'Écarter…')) : null);
    }
    return h('section', { class: 'panneau pile', 'data-panneau': 'relecture' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Saisies d’un poste retiré' + (attente.length ? ' : ' + attente.length + ' à relire' : '') }),
        attente.length > 1 && peutRelire ? h('div', { class: 'en-ligne' }, h('button', { class: 'btn', type: 'button', onclick: function () { relire(sv, attente, 'accepter'); } }, 'Tout accepter…'), h('button', { class: 'btn', type: 'button', onclick: function () { relire(sv, attente, 'ecarter'); } }, 'Tout écarter…')) : null),
      h('p', { class: 'muted', text: 'Faites sur un poste après son retrait, elles n’apparaissent dans aucun dossier tant qu’elles ne sont pas acceptées. Vous voyez celles des modules auxquels vous avez accès.' }),
      attente.length ? h('ul', { class: 'rx-lignes' }, attente.slice(0, 200).map(ligne)) : null, attente.length > 200 ? h('p', { class: 'muted', text: 'Les 200 premières sont affichées.' }) : null,
      ecartees.length ? h('details', {}, h('summary', { text: 'Écartées (' + ecartees.length + ')' }), h('ul', { class: 'rx-lignes' }, ecartees.slice(0, 200).map(ligne))) : null);
  }
  /** Un poste retiré se remet en service depuis un autre poste, ou depuis lui-même une fois relié au dossier habituel. */
  function postesRetires(sv) {
    var l = PO.postes(st(), sv, true).filter(function (p) { return p.retire; }), decl = peut(sv, 'SECOURS_POSTE');
    return l.length ? h('details', {}, h('summary', { text: 'Postes retirés (' + l.length + ')' }), h('ul', { class: 'rx-lignes' }, l.map(function (p) {
      return h('li', { class: 'se-ligne', 'data-poste-retire': p.id }, h('div', { class: 'se-corps' }, h('b', { text: p.libelle }), h('span', { text: 'Retiré le ' + RX.quand(p.le) + (p.nom ? ' par ' + p.nom : '') + (p.motif ? ' (' + p.motif + ')' : '') })),
        decl && !(p.id === idPoste() && moiRetire()) ? h('div', { class: 'en-ligne se-actions' }, h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Remettre en service ' + p.libelle, onclick: async function () {
          if (!(await U.confirmer('Remettre « ' + p.libelle + ' » en service ?\n\nCe qui y sera saisi ensuite rejoindra directement les dossiers. Les saisies faites pendant son retrait restent à relire.', { ok: 'Remettre en service' }))) return;
          try { await enregistrer('SECOURS_POSTE', { service: sv, poste: p.id, etat: 'ajoute', libelle: p.libelle, nom: RX.moi() }); U.toast('Poste remis en service.'); } catch (e) { U.alerte(e.message); }
          U.rendreContenu();
        } }, 'Remettre en service…')) : null);
    }))) : null;
  }

  // ------------------------------------------------------------ Déclarer, retirer, attribuer
  function dialogueDeclarer(sv) {
    var id = idPoste();
    if (!id) { U.alerte('Ce poste n’a pas de copie locale des données : sans elle, il ne peut pas travailler sans réseau. Elle se crée dans Administration → Sauvegardes et exports.'); return; }
    var nom = h('input', { type: 'text', maxlength: 40, value: (PO.poste(st(), sv, id) || {}).libelle || U.miroir.nomPoste(), placeholder: 'Ex. Poste de soins 1' });
    return U.modale('Déclarer ce poste — ' + U.libService(sv), h('div', { class: 'pile' }, h('p', { text: 'Sans réseau, des patients du service pourront être suivis sur ce poste. Les autres postes le verront après un échange.' }), h('label', {}, 'Nom du poste', nom)),
      [{ texte: 'Annuler' }, { texte: 'Déclarer', classe: 'primaire', action: async function () { await enregistrer('SECOURS_POSTE', { service: sv, poste: id, etat: 'ajoute', libelle: nom.value, nom: RX.moi() }); U.toast('Poste déclaré.'); } }]);
  }
  /** Nouveau poste pendant un incident : copie des données préparée ici, sur une clé ou un dossier vide, avec son propre identifiant. */
  function dialogueNouveau(sv) {
    var nom = h('input', { type: 'text', maxlength: 40, placeholder: 'Ex. Poste de secours 3' }), sain = h('input', { type: 'checkbox' }), av = h('p', { class: 'info', hidden: true, role: 'status' });
    return U.modale('Préparer un nouveau poste — ' + U.libService(sv), h('div', { class: 'pile' },
      h('ol', { class: 'se-detail' }, ['Branchez une clé USB vide et saine, différente de la clé navette.', 'Nommez le poste, puis choisissez la clé : Tessera y copie les données chiffrées, vérifiées fichier par fichier. Gardez Tessera ouvert jusqu’à la fin.', 'Sur le nouvel ordinateur, installez Tessera, copiez le contenu de la clé dans un dossier vide du disque, puis ouvrez ce dossier dans Tessera avec votre compte habituel.', 'Faites un échange sur chaque poste (dossier relais ou clé navette) avant d’attribuer des patients au nouveau.', 'Effacez ensuite la clé, ou gardez-la sous clé : elle porte toutes les données, chiffrées.'].map(function (x) { return h('li', { text: x }); })),
      h('label', {}, 'Nom du nouveau poste', nom), h('label', { class: 'case' }, sain, h('span', { text: 'Le service informatique a confirmé que l’ordinateur est sain et peut servir' })), av),
      [{ texte: 'Annuler' }, { texte: 'Choisir la clé et copier…', classe: 'primaire', action: async function () {
        if (!nom.value.trim()) throw new Error('Donnez un nom au poste.');
        if (!sain.checked) throw new Error('Faites d’abord confirmer par le service informatique que l’ordinateur est sain, puis cochez la case.');
        if (demo()) throw new Error('Démonstration : la copie demande un vrai dossier de données.');
        var d;
        try { d = await SIC.Dossier.choisirAutre('sic-nouveau-poste'); } catch (e) { throw e.name === 'AbortError' ? new Error('Aucun dossier choisi.') : e; }
        av.hidden = false; av.textContent = 'Copie en cours…';
        try { var n = await s().preparerPoste(d, { service: sv, libelle: nom.value.trim(), nom: RX.moi() }, function (i, t) { if (i % 20 === 0 || i === t) av.textContent = 'Copie en cours : ' + i + ' sur ' + t + ' fichiers. Ne retirez pas la clé.'; }); } catch (e) { av.hidden = true; throw e; }
        s().derniereSaisie = null;
        U.toast('Nouveau poste prêt : ' + pluriel(n, 'fichier copié', 'fichiers copiés') + '. Éjectez la clé.');
      } }]);
  }
  function dialogueRetirer(sv, p) {
    var suivis = patientsDe(sv).filter(function (f) { var a = PO.attribution(st(), sv, f.id); return a && a.poste === p.id; }).length, motif = autreMotif(['Poste en panne', 'Poste suspect', 'Poste déplacé dans un autre service'], false);
    return U.modale('Retirer ' + p.libelle, h('div', { class: 'pile' }, h('p', { text: (suivis ? pluriel(suivis, 'patient suivi sur ce poste sera', 'patients suivis sur ce poste seront') + ' à attribuer de nouveau. ' : '') + 'Le poste retiré ne le sait qu’au prochain échange : prévenez l’équipe qui s’en sert de ne plus y valider de traitement. Ses saisies déjà faites ne changent pas.' + (PO.options(cfg(), sv).ecart ? ' Celles qui y seraient faites sans réseau après ce retrait seront mises à l’écart, à relire ici.' : '') }), motif.el),
      [{ texte: 'Annuler' }, { texte: 'Retirer le poste', classe: 'danger', action: async function () { await enregistrer('SECOURS_POSTE', { service: sv, poste: p.id, etat: 'retire', libelle: p.libelle, motif: motif.lire(), nom: RX.moi() }); U.toast('Poste retiré.'); } }]);
  }
  /** Dernières prises validées connues de ce poste, pour vérifier avant de reprendre un patient. */
  function dernieresPrises(f) {
    var ids = RX.idsDe(f), e = RX.etat(), l = Object.keys((e.plan && e.plan.prises) || {}).map(function (k) { return e.plan.prises[k]; }).filter(function (x) { return ids.indexOf(x.patientId) >= 0 && e.prescriptions[x.rx] && e.prescriptions[x.rx].categorie === 'traitement'; });
    l.sort(function (a, b) { return a.heure < b.heure ? 1 : -1; });
    return h('div', {}, h('b', { text: 'Dernières prises connues ici' }), l.length ? h('ul', {}, l.slice(0, 6).map(function (x) { return h('li', { text: SIC.planSoins.lib(x.heure) + ' : ' + e.prescriptions[x.rx].libelle + ', ' + SIC.planSoins.ETATS[x.etat].toLowerCase() + ' par ' + RX.auteur(x.par, x.nom) }); })) : h('p', { class: 'muted', text: 'Aucune.' }));
  }
  function choixPoste(sv, v, vide) { return h('select', {}, [h('option', { value: '', text: vide })].concat(PO.postes(st(), sv).map(function (p) { return h('option', { value: p.id, text: p.libelle + (p.id === idPoste() ? ' (ce poste)' : ''), selected: p.id === v }); }))); }
  function dialogueAttribuer(sv, f) {
    var e = st(), o = PO.options(cfg(), sv), moi = idPoste(), a = PO.attribution(e, sv, f.id), ch = RX.sejourEnCours(f).chambre;
    var sel = choixPoste(sv, a && a.poste !== moi ? moi : a ? '' : PO.propose(e, sv, ch) || moi, 'À choisir'), motif = autreMotif(PO.MOTIFS, o.motif), vu = h('input', { type: 'checkbox' }), info = h('p', { class: 'info' });
    var zone = h('div', { class: 'pile serre' }, h('p', { class: 'se-etat se-rouge', text: a ? 'Ce patient était suivi sur ' + PO.libelle(e, sv, a.poste) + '. Ce poste ne saura qu’au prochain échange qu’il ne doit plus valider ses traitements, et des prises ont pu y être validées sans être arrivées ici : risque de donner deux fois.' : '' }), dernieresPrises(f), motif.el,
      h('label', { class: 'case' }, vu, h('span', { text: 'J’ai vérifié avec l’équipe, l’autre poste ou la feuille papier ce qui a été donné' + (o.verification ? '' : ' (facultatif)') })));
    function maj() {
      zone.hidden = !(sel.value && PO.forcee(a, moi, sel.value));
      info.hidden = !(a && a.poste === moi && sel.value && sel.value !== moi);
      info.textContent = 'Les traitements ne se valideront plus ici dès maintenant. Sur l’autre poste, ils se valideront quand il aura reçu ce changement (échange suivant).';
    }
    sel.addEventListener('change', maj); maj();
    return U.modale('Poste qui suit ' + nomPatient(f), h('div', { class: 'pile' }, a ? h('p', { text: 'Suivi actuellement sur ' + PO.libelle(e, sv, a.poste) + (a.valable ? '.' : ' (poste retiré ou d’un autre service).') }) : null, h('label', {}, 'Poste', sel), info, zone),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        if (!sel.value) throw new Error('Choisissez le poste.');
        var force = PO.forcee(a, moi, sel.value);
        await enregistrer('SECOURS_ATTRIBUTION', { service: sv, poste: sel.value, depuis: moi, patients: [{ id: f.id, avant: a ? a.poste : '' }], motif: force ? motif.lire() : '', verifie: force && vu.checked, nom: RX.moi() });
        U.toast('Attribution enregistrée.');
      } }]);
  }
  /** Le doute sur un patient suivi sur deux postes est levé : l'attribution est confirmée. */
  async function confirmer(sv, f, a) {
    if (!(await U.confirmer('Les prises validées sur ' + PO.libelle(st(), sv, a.conflit.poste) + ' et sur ' + PO.libelle(st(), sv, a.poste) + ' ont été vérifiées dans le plan de soins ?', { ok: 'C’est vérifié' }))) return;
    try { await enregistrer('SECOURS_ATTRIBUTION', { service: sv, poste: a.poste, depuis: a.poste, patients: [{ id: f.id, avant: a.poste }], verifie: true, nom: RX.moi() }); U.rendreContenu(); } catch (e) { U.alerte(e.message); }
  }
  /** Attribue les patients sans poste à celui que propose leur chambre. */
  async function attribuerSelonChambres(sv) {
    var e = st(), par = {}, n = 0;
    patientsDe(sv).forEach(function (f) { var id = !PO.attribution(e, sv, f.id) && PO.propose(e, sv, RX.sejourEnCours(f).chambre); if (id) { (par[id] = par[id] || []).push({ id: f.id, avant: '' }); n++; } });
    try { for (var k in par) await enregistrer('SECOURS_ATTRIBUTION', { service: sv, poste: k, depuis: idPoste(), patients: par[k], nom: RX.moi() }); U.toast(pluriel(n, 'patient attribué', 'patients attribués') + '.'); } catch (x) { U.alerte(x.message); }
    U.rendreContenu();
  }

  // ------------------------------------------------------------ Échanges avec les autres postes
  function nouvelles() {
    if (!ech.nouvelles) { try { ech.nouvelles = PO.reunirNouvelles(JSON.parse(localStorage.getItem('sic-nouvelles-postes') || '{}'), {}, Date.now()); } catch (e) { ech.nouvelles = {}; } }
    return ech.nouvelles;
  }
  /** Nom de ce poste : celui de sa déclaration, sinon celui de sa copie locale. */
  function nomDe(id) { var e = st(), l = e ? U.secours.mesServices().map(function (sv) { return PO.poste(e, sv, id); }).filter(Boolean) : []; return l.length ? l[0].libelle : U.miroir.nomPoste(); }
  /** Échange avec un dossier déjà autorisé. `cle` : clé navette (contrôlée en entier à chaque fois, inscrite au journal). */
  async function echanger(d, cle, gardien) {
    if (ech.enCours) throw new Error('Un échange est déjà en cours : recommencez dans un instant.');
    ech.enCours = true;
    try {
      var id = idPoste(), t = Date.now(), moi = {};
      if (id) moi[id] = { libelle: nomDe(id), le: new Date(t).toISOString() };
      // Un autre ordinateur publie sous l'identifiant de ce poste : dossier de données recopié à la main
      function reunir(a, b) { var x = id && b[id]; if (x && ech.publie && String(x.le) > ech.publie && x.libelle !== moi[id].libelle) ech.double = String(x.libelle).slice(0, 40); return PO.reunirNouvelles(a, b, Date.now()); }
      var r = await s().echangerSaisies(d, { nouvelles: PO.reunirNouvelles(nouvelles(), moi, t), reunir: reunir, vus: cle ? new Set() : gardien ? ech.vusGardien : ech.vus, libelle: cle ? 'Clé navette' : gardien ? 'Gardien du poste' : 'Dossier relais', tracer: !!cle });
      ech.nouvelles = r.nouvelles; if (id) ech.publie = moi[id].le;
      try { localStorage.setItem('sic-nouvelles-postes', JSON.stringify(r.nouvelles)); } catch (e) { /* sans effet */ }
      ['refusees', 'differentes'].forEach(function (k) { r[k].forEach(function (c) { if (ech[k].indexOf(c) < 0) ech[k].push(c); }); });
      return r;
    } finally { ech.enCours = false; }
  }
  async function echangerRelais(demander) {
    var d = ech.relais;
    if (!d || !s() || !s().cle || s().formation || demo()) return null;
    ech.autorise = await d.autorise(!!demander);
    if (!ech.autorise) return null;
    try { var r = await echanger(d, false); ech.erreur = ''; ech.dernier = new Date().toISOString(); return r; } catch (e) { ech.erreur = e.name === 'NotFoundError' ? 'dossier relais introuvable (poste qui le partage éteint, câble ou Wi-Fi coupé ?)' : e.message || String(e); if (demander) throw e; return null; }
  }
  /** Dossier tenu par le gardien de ce poste (0.152.0), dans la copie locale : aucun accès à demander. */
  async function echangerGardien() {
    if (!local() || !s() || !s().cle || s().formation || demo() || ech.enCours) return;
    try {
      var d = await U.App.dossier.echangeGardien();
      if (!d) { ech.gardien = null; ech.erreurGardien = ''; return; }
      await echanger(d, false, true); ech.gardien = new Date().toISOString(); ech.erreurGardien = '';
    } catch (e) { ech.erreurGardien = e.message || String(e); }
  }
  /** Échange automatique : seulement quand il sert, sans réseau ou pendant un incident. */
  function utile() { var e = st(); return services().some(function (sv) { return local() || (e && S.enCours(e, sv)); }); }
  function redessiner() {
    // Écran redessiné seulement si ce qu'il montre a changé, pour ne pas gêner une saisie
    var k = [ech.erreur, ech.erreurGardien, !!ech.gardien, ech.autorise, ech.refusees.length, ech.differentes.length, ech.double].join('|');
    if (k !== ech.montre) { ech.montre = k; U.redessinerSiLibre(); }
  }
  function demarrer() {
    arreter();
    ech.vusGardien = new Set(); ech.gardien = null; ech.erreurGardien = '';
    ech.vus = new Set(); ech.dernier = null; ech.erreur = ''; ech.refusees = []; ech.differentes = []; ech.publie = ''; ech.double = ''; ech.relais = null; ech.autorise = false;
    if (demo() || !U.App.dossier) return;
    SIC.Dossier.miroirPoste('relais').then(async function (d) { ech.relais = d; ech.autorise = d ? await d.autorise(false) : false; }).catch(function () {});
    ech.minuteur = setInterval(async function () {
      if (ech.enCours || !utile()) return;
      try { if (ech.relais) await echangerRelais(false); await echangerGardien(); redessiner(); } catch (e) { /* au prochain passage */ }
    }, INTERVALLE);
  }
  function arreter() { if (ech.minuteur) clearInterval(ech.minuteur); ech.minuteur = null; }
  function bilan(r) {
    return pluriel(r.recues, 'saisie reçue', 'saisies reçues') + ', ' + pluriel(r.envoyees, 'envoyée', 'envoyées') + (r.refusees.length ? ', ' + pluriel(r.refusees.length, 'refusée (illisible)', 'refusées (illisibles)') : '') + (r.differentes.length ? ', ' + pluriel(r.differentes.length, 'différente de celle de ce poste', 'différentes de celles de ce poste') + ', laissée(s) de côté' : '') + '.';
  }
  function refuserDemo() { if (demo()) U.alerte('Démonstration : les échanges entre postes demandent un vrai dossier de données.'); return demo(); }
  async function relierRelais() {
    if (refuserDemo()) return;
    try {
      var d = await SIC.Dossier.choisirAutre('sic-relais');
      ech.vus = new Set();
      var r = await echanger(d, false);
      ech.relais = d; ech.autorise = true; ech.erreur = ''; ech.dernier = new Date().toISOString();
      await SIC.Dossier.relierMiroir(d, 'relais');
      U.toast('Dossier relais relié : ' + bilan(r));
    } catch (e) { if (e.name !== 'AbortError') U.alerte(e.message || String(e)); }
    U.rendreContenu();
  }
  async function cleNavette() {
    if (refuserDemo()) return;
    try { var r = await echanger(await SIC.Dossier.choisirAutre('sic-navette'), true); await U.alerte('Clé navette : ' + bilan(r) + ' Éjectez la clé avant de la retirer.'); } catch (e) { if (e.name !== 'AbortError') U.alerte(e.message || String(e)); }
    U.rendreContenu();
  }
  function panneauEchanges() {
    var signale = ech.refusees.length + ech.differentes.length;
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Échanges entre les postes' }),
      h('p', { class: 'muted', text: 'Les saisies passent d’un poste à l’autre, chiffrées, par un dossier relais partagé sur un poste du service si le réseau local fonctionne encore, ou par une clé USB réservée à cet usage. Les mots de passe, la liste des comptes et les clés de chiffrement n’y vont jamais en clair ; un compte provisoire y passe dans un fichier chiffré et signé.' }),
      h('div', { class: 'se-ligne' }, h('div', { class: 'se-corps' }, h('b', { text: 'Dossier relais' }), h('span', { text: !ech.relais ? 'Aucun dossier relié à ce poste.' : !ech.autorise ? '« ' + ech.relais.nom + ' » : le navigateur demande de nouveau l’accès.' : ech.erreur ? 'Échange impossible : ' + ech.erreur : (ech.dernier ? 'Dernier échange le ' + RX.quand(ech.dernier) + '. ' : '') + 'Échange chaque minute sans réseau ou pendant un incident, Tessera ouvert.' })),
        h('div', { class: 'en-ligne se-actions' }, ech.relais ? h('button', { class: 'btn', type: 'button', onclick: async function () { try { var r = await echangerRelais(true); U.toast(r ? bilan(r) : 'Accès refusé.'); } catch (e) { U.alerte(e.message || String(e)); } U.rendreContenu(); } }, ech.autorise ? 'Échanger maintenant' : 'Autoriser et échanger') : null,
          h('button', { class: 'btn', type: 'button', onclick: relierRelais }, ech.relais ? 'Changer de dossier…' : 'Relier le dossier relais…'))),
      h('div', { class: 'se-ligne' }, h('div', { class: 'se-corps' }, h('b', { text: 'Clé navette' }), h('span', { text: 'Branchez la clé, échangez, puis faites de même sur l’autre poste et revenez : chacun a alors tout reçu. Une clé qui contient autre chose est refusée en entier.' })), h('div', { class: 'en-ligne se-actions' }, h('button', { class: 'btn', type: 'button', onclick: cleNavette }, 'Échanger avec la clé…'))),
      ech.gardien || ech.erreurGardien ? h('div', { class: 'se-ligne' }, h('div', { class: 'se-corps' }, h('b', { text: 'Gardien de ce poste' }), h('span', { text: ech.erreurGardien ? 'Échange impossible : ' + ech.erreurGardien : 'Dernier échange le ' + RX.quand(ech.gardien) + '. Le gardien porte les saisies vers le dossier relais et la clé navette ; Tessera vérifie celles qui arrivent.' }))) : null,
      signale ? h('p', { class: 'se-etat se-rouge', text: pluriel(signale, 'fichier laissé', 'fichiers laissés') + ' de côté (illisible, ou différent de celui de ce poste) : rien n’a été remplacé ici. Prévenez le service informatique : fichier abîmé ou modifié hors de Tessera.' }) : null);
  }

  // ------------------------------------------------------------ Onglet « Postes du service »
  function etatPoste(p, sv) {
    if (p.id === idPoste()) return h('span', { text: 'Ce poste' });
    var x = nouvelles()[p.id], f = PO.fraicheur(x && x.le, Date.now(), PO.options(cfg(), sv).alerte);
    return h('span', { class: f.retard ? 'badge warn' : '', text: f.minutes === null ? 'Aucune nouvelle reçue ici' : 'Nouvelles du ' + RX.quand(x.le) });
  }
  function blocService(sv) {
    var e = st(), ctx = contexte(sv), moi = PO.poste(e, sv, ctx.poste), l = PO.postes(e, sv), fs = patientsDe(sv), regle = PO.applicable(e, cfg(), ctx), o = PO.options(cfg(), sv);
    var attr = peut(sv, 'SECOURS_ATTRIBUTION'), decl = peut(sv, 'SECOURS_POSTE'), compte = {}, aFaire = 0, proposes = 0;
    fs.forEach(function (f) { var a = PO.attribution(e, sv, f.id); if (a && a.valable) compte[a.poste] = (compte[a.poste] || 0) + 1; else { aFaire++; if (!a && PO.propose(e, sv, RX.sejourEnCours(f).chambre)) proposes++; } });
    return h('div', { class: 'pile', 'data-service': sv }, U.App.service === '*' ? h('h2', { text: U.libService(sv) }) : null,
      h('p', { class: 'se-etat ' + (regle ? 'se-ambre' : 'info'), text: o.regle === 'aucune' ? 'La règle « un patient, un poste » est désactivée par l’établissement : vérifiez avant chaque traitement qu’il n’a pas été donné depuis un autre poste.' : regle ? 'Un patient, un poste : ' + PO.REGLES[o.regle].toLowerCase() + ' d’un patient se valident seulement sur le poste qui le suit, pour ne pas être donnés deux fois. Le reste se saisit partout.' : 'La règle « un patient, un poste » ne s’applique pas en ce moment : elle s’applique sans réseau, ou pendant un incident dès que des patients sont répartis entre les postes.' }),
      h('section', { class: 'panneau pile' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Postes déclarés' }), decl && (!moi || moi.retire) && !moiRetire() ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { dialogueDeclarer(sv); } }, 'Déclarer ce poste…') : null, decl && o.nouveau && (ctx.local || ctx.incident) ? h('button', { class: 'btn', type: 'button', onclick: function () { dialogueNouveau(sv); } }, 'Préparer un nouveau poste…') : null),
        l.length ? h('ul', { class: 'rx-lignes' }, l.map(function (p) { return h('li', { class: 'se-ligne', 'data-poste': p.id }, h('div', { class: 'se-corps' }, h('b', { text: p.libelle }), h('span', { text: pluriel(compte[p.id] || 0, 'patient suivi', 'patients suivis') }), etatPoste(p, sv)), h('div', { class: 'en-ligne se-actions' },
          decl && p.id === ctx.poste ? h('button', { class: 'btn petit', type: 'button', onclick: function () { dialogueDeclarer(sv); } }, 'Renommer…') : null, decl ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Retirer ' + p.libelle, onclick: function () { dialogueRetirer(sv, p); } }, 'Retirer…') : null)); })) : h('p', { class: 'muted', text: 'Aucun poste déclaré. Déclarez, sur chacun d’eux, les postes qui travailleront sans réseau.' }), postesRetires(sv)),
      panneauRelecture(sv),
      l.length ? h('section', { class: 'panneau pile' }, h('div', { class: 'rx-tete' }, h('h2', { text: 'Patients' + (aFaire ? ' : ' + aFaire + ' à attribuer' : '') }), attr && proposes ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { attribuerSelonChambres(sv); } }, 'Attribuer selon les chambres (' + proposes + ')') : null),
        h('p', { class: 'muted', text: 'Un patient qui change de chambre garde son poste. Un patient admis pendant l’incident est à attribuer.' }),
        h('ul', { class: 'rx-lignes' }, fs.map(function (f) {
          var a = PO.attribution(e, sv, f.id), prop = !a && PO.propose(e, sv, RX.sejourEnCours(f).chambre);
          return h('li', { class: 'se-ligne', 'data-patient': f.id }, h('div', { class: 'se-corps' }, h('b', { text: nomPatient(f) }), a && a.valable ? h('span', { text: PO.libelle(e, sv, a.poste) + (a.poste === ctx.poste ? ' (ce poste)' : '') }) : h('span', { class: 'badge warn', text: a ? 'À attribuer : poste retiré ou d’un autre service' : 'À attribuer' + (prop ? ', proposé : ' + PO.libelle(e, sv, prop) : '') }), a && a.conflit ? h('span', { class: 'erreur', text: texteConflit(sv, a) }) : null),
            attr ? h('div', { class: 'en-ligne se-actions' }, a && a.conflit ? h('button', { class: 'btn petit', type: 'button', onclick: function () { confirmer(sv, f, a); } }, 'C’est vérifié…') : null, h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Poste qui suit ' + nomPatient(f), onclick: function () { dialogueAttribuer(sv, f); } }, a ? 'Changer…' : 'Attribuer…')) : null);
        }))) : null,
      l.length ? panneauChambres(sv, fs) : null);
  }
  function panneauChambres(sv, fs) {
    var e = st(), ch = {}, rep = (e.repartition[sv] || {}).chambres || {}, modif = peut(sv, 'SECOURS_REPARTITION'), sels = [];
    SIC.chambres.lits(cfg(), sv).forEach(function (x) { ch[x.chambre] = 1; }); fs.forEach(function (f) { var c = RX.sejourEnCours(f).chambre; if (c) ch[c] = 1; }); Object.keys(rep).forEach(function (c) { ch[c] = 1; });
    var noms = Object.keys(ch).sort(function (a, b) { return a.localeCompare(b, 'fr', { numeric: true }); });
    if (!noms.length) return null;
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Répartition par chambre' }), h('p', { class: 'muted', text: 'Préparée à l’avance par le cadre : elle propose le poste des patients à attribuer. La changer ne déplace pas un patient déjà attribué. Pour répartir par patient, attribuez-les un à un ci-dessus.' }),
      h('div', { class: 'se-chambres' }, noms.map(function (c) { var x = choixPoste(sv, rep[c], 'Aucun'); x.disabled = !modif; sels.push({ c: c, x: x }); return h('label', {}, 'Chambre ' + c, x); })),
      modif ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function () { var r = {}; sels.forEach(function (y) { if (y.x.value) r[y.c] = y.x.value; }); try { await enregistrer('SECOURS_REPARTITION', { service: sv, chambres: r, nom: RX.moi() }); U.toast('Répartition enregistrée.'); U.rendreContenu(); } catch (x) { U.alerte(x.message); } } }, 'Enregistrer la répartition')) : null);
  }
  function vue() {
    if (!U.secours.actif()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    if (!st()) return h('p', { class: 'muted', text: 'La clé de ce module ne vous est pas encore remise.' });
    var l = services(); if (U.App.service !== '*') l = l.filter(function (x) { return x === U.App.service; });
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Postes du service' })), l.length ? l.map(blocService).concat([panneauEchanges()]) : h('p', { class: 'info', text: 'Le travail à plusieurs postes sans réseau n’est pas activé dans ce service (réglage de l’administrateur : Administration → Secours du DPI).' }));
  }

  /** Bandeau : échanges arrêtés, patients à attribuer, postes sans nouvelles ; null si rien n'est à faire. */
  function bandeau() {
    if (!s() || !s().etat || s().formation || !services().length) return null;
    var e = st(), l = [], relancer = false, lus = aRelire().filter(function (x) { return peut(x.service, 'SECOURS_RELECTURE') && services().indexOf(x.service) >= 0; }).length, retireMoi = moiRetire(); if (!e || (!lus && !retireMoi && !utile())) return null;
    if (retireMoi) l.push('ce poste a été retiré le ' + RX.quand(retireMoi) + ', ce que vous y saisissez est mis à l’écart jusqu’à une relecture : utilisez un autre poste');
    if (lus) l.push(pluriel(lus, 'saisie d’un poste retiré', 'saisies d’un poste retiré') + ' à relire');
    if (ech.relais && !ech.autorise) { l.push('échanges entre postes arrêtés, accès au dossier relais à autoriser'); relancer = true; } else if (ech.erreur) l.push('échanges entre postes arrêtés : ' + ech.erreur);
    if (ech.erreurGardien) l.push('échanges par le gardien arrêtés : ' + ech.erreurGardien);
    if (ech.refusees.length + ech.differentes.length) l.push('fichiers laissés de côté lors d’un échange');
    if (ech.double) l.push('un autre ordinateur (« ' + ech.double + ' ») se présente comme ce poste, son dossier de données a été recopié : n’y validez plus de traitement et préparez-le de nouveau par « Préparer un nouveau poste »');
    services().forEach(function (sv) {
      if (!utile() || !PO.applicable(e, cfg(), contexte(sv))) return;
      var n = patientsDe(sv).filter(function (f) { var a = PO.attribution(e, sv, f.id); return !a || !a.valable; }).length, muets = PO.postes(e, sv).filter(function (p) { return p.id !== idPoste() && PO.fraicheur((nouvelles()[p.id] || {}).le, Date.now(), PO.options(cfg(), sv).alerte).retard; });
      if (n) l.push(U.libService(sv) + ' : ' + pluriel(n, 'patient à attribuer', 'patients à attribuer') + ' à un poste');
      if (muets.length) l.push('sans nouvelles de ' + muets.map(function (p) { return p.libelle; }).join(', '));
    });
    if (!l.length) return null;
    return h('div', { class: 'se-bandeau se-ambre', role: 'status', 'data-bandeau': 'postes' }, h('span', {}, h('b', { text: 'Postes du service : ' }), l.join(' ; ')),
      relancer ? h('button', { class: 'btn petit', type: 'button', onclick: async function () { try { await echangerRelais(true); } catch (x) { U.alerte(x.message || String(x)); } U.rendreContenu(); } }, 'Reprendre les échanges') : null,
      U.App.fenetre === 'secours' ? null : h('button', { class: 'btn petit', type: 'button', onclick: function () { U.ouvrirFenetre('secours', 'postes'); } }, 'Voir les postes'));
  }

  // ------------------------------------------------------------ Réglages (administrateur)
  function panneauReglages() {
    var v = ((cfg().secours || {}).postes) || {}, lignes = [], ouiNon = function (o, k, sv, defaut) {
      var x = o[k]; return h('select', {}, [h('option', { value: '', text: sv === '*' ? defaut + ' (par défaut)' : 'Comme l’établissement' }), h('option', { value: 'oui', text: 'Oui', selected: x === true }), h('option', { value: 'non', text: 'Non', selected: x === false })]);
    };
    var corps = ['*'].concat((cfg().services || []).map(function (x) { return x.code; })).map(function (sv) {
      var o = v[sv] || {}, c = { sv: sv, actif: ouiNon(o, 'actif', sv, 'Non'), motif: ouiNon(o, 'motif', sv, 'Oui'), verification: ouiNon(o, 'verification', sv, 'Oui'), nouveau: ouiNon(o, 'nouveau', sv, 'Oui'), ecart: ouiNon(o, 'ecart', sv, 'Oui'), motifEcart: ouiNon(o, 'motifEcart', sv, 'Oui'), alerte: h('input', { type: 'number', min: 5, max: 240, value: o.alerte || '', placeholder: sv === '*' ? '30' : 'Comme l’établissement' }),
        regle: h('select', {}, [h('option', { value: '', text: sv === '*' ? PO.REGLES.traitements + ' (par défaut)' : 'Comme l’établissement' })].concat(Object.keys(PO.REGLES).map(function (k) { return h('option', { value: k, text: PO.REGLES[k], selected: o.regle === k }); }))) };
      lignes.push(c);
      return h('details', { open: sv === '*' || Object.keys(o).length > 0 }, h('summary', { text: sv === '*' ? 'Tout l’établissement' : U.libService(sv) }), h('div', { class: 'grille-2' }, h('label', {}, 'Travail à plusieurs postes sans réseau', c.actif), h('label', {}, 'Se valide seulement sur le poste qui suit le patient', c.regle),
        h('label', {}, 'Signaler un poste sans nouvelles après (minutes)', c.alerte), h('label', {}, 'Reprendre un patient à un autre poste : motif obligatoire', c.motif), h('label', {}, 'Reprendre un patient à un autre poste : vérification obligatoire', c.verification), h('label', {}, 'Préparer un nouveau poste pendant un incident', c.nouveau), h('label', {}, 'Mettre à l’écart ce qui est saisi sur un poste retiré, jusqu’à relecture', c.ecart), h('label', {}, 'Écarter une saisie d’un poste retiré : motif obligatoire', c.motifEcart)));
    });
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Travail à plusieurs postes sans réseau' }), h('p', { class: 'muted', text: 'Pour un service qui garde plusieurs postes pendant une panne du réseau. Chaque poste a sa copie locale des données (Sauvegardes et exports) ; les saisies passent de l’un à l’autre par un dossier relais ou une clé USB réservée à cet usage. Les postes et les patients se répartissent dans Secours du DPI → Postes du service. À accorder avec le service informatique : dossier relais, clés USB autorisées.' }), corps,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function () {
        var r = {};
        lignes.forEach(function (c) { var x = {}, n = Math.round(+c.alerte.value); ['actif', 'motif', 'verification', 'nouveau', 'ecart', 'motifEcart'].forEach(function (k) { if (c[k].value) x[k] = c[k].value === 'oui'; }); if (c.regle.value) x.regle = c.regle.value; if (c.alerte.value) { if (!(n >= 5 && n <= 240)) { r = null; return; } x.alerte = n; } if (r && Object.keys(x).length) r[c.sv] = x; });
        if (!r) { U.alerte('Délai sans nouvelles : de 5 à 240 minutes.'); return; }
        await U.secours.ecrire({ postes: r });
      } }, 'Enregistrer')));
  }
  function resume(e) {
    var d = e.data || {}, sv = U.libService(d.service);
    if (e.type === 'SECOURS_POSTE') return sv + ' — ' + (d.libelle || '') + (d.motif ? ' (' + d.motif + ')' : '');
    if (e.type === 'SECOURS_RELECTURE') return sv + ' — ' + pluriel((d.saisies || []).length, 'saisie', 'saisies') + ' d’un poste retiré : ' + (d.decision === 'accepter' ? 'acceptée(s)' : 'écartée(s)') + (d.motif ? ' (' + d.motif + ')' : '');
    if (e.type === 'SECOURS_REPARTITION') return sv + ' — ' + pluriel(Object.keys(d.chambres || {}).length, 'chambre répartie', 'chambres réparties');
    return sv + ' — ' + pluriel((d.patients || []).length, 'patient', 'patients') + ' : ' + PO.libelle(st(), d.service, d.poste) + (d.motif ? ' (' + d.motif + ')' : '') + (d.verifie ? ', prises vérifiées' : '');
  }

  U.postes = { vue: vue, blocage: blocage, verifier: verifier, rappel: rappel, bandeau: bandeau, demarrer: demarrer, arreter: arreter, panneauReglages: panneauReglages, resume: resume, etat: ech,
    /** Fenêtre « Secours du DPI » montrée hors incident quand le poste travaille sans réseau. */
    utile: utile };
})();
