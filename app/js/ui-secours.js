// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Secours du DPI — interface (0.135.0). Logique : module-secours.js.
 * Mode secours (pourquoi, effets, activation, arrêt), bandeau de l'incident ou de la reprise, liste de ce qui est à ressaisir
 * dans le DPI, validation finale, réglages de l'administrateur.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, S = SIC.secours, C = SIC.crypto;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  /** État du module ; null si la session n'a pas sa clé. */
  function st() { try { return s().detientCle('secours') ? s().etatModule('secours') || S.reduire([]) : null; } catch (e) { return null; } }
  function actif() { return S.fonctionActive(cfg()) && SIC.modules.enService('secours', cfg()); }
  function compte() { return s().compteEffectif() || {}; }
  function moi() { return (compte().nom || '').slice(0, 80); }
  function rolesDans(sv) { return U.prescriptions.rolesDans(sv); }
  function mesServices() { return S.droits.servicesDe(compte(), cfg()).filter(function (sv) { return S.droits.serviceActif(cfg(), sv); }); }
  function affiches() { var l = mesServices(); return U.App.service !== '*' ? l.filter(function (x) { return x === U.App.service; }) : l; }
  function quand(iso) { return U.prescriptions.quand(iso); }
  function lib(v) { return SIC.planSoins.lib(v); }
  function auteur(x) { return x.nom || s().nomAuteur(x.par); }
  function pluriel(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
  function exercice(i) { return i.motif === S.EXERCICE; }

  // ------------------------------------------------------------ Éléments à ressaisir (lus à la volée dans les modules)
  var memo = {};
  function lecteurs(i) { var r = rolesDans(i.service); return S.MODULES.filter(function (m) { var c = SIC.modules.obtenir(m.id); return SIC.modules.enService(m.id, cfg()) && c.droits.peut(r, SIC[SOURCES[m.id]].LECTURE, cfg()); }); }
  var SOURCES = { prescriptions: 'prescriptions', transmissions: 'transmissionsCiblees', observations: 'observations', social: 'social' };
  function etatDe(id) { try { return s().detientCle(id) ? s().etatModule(id) : null; } catch (e) { return null; }}
  /** Éléments d'un incident, tous modules lus par l'agent ; null s'il n'en lit aucun ou s'il lui manque la clé de l'un d'eux. */
  function elements(i) {
    var l = lecteurs(i), r = [];
    if (!l.length) return null;
    for (var n = 0; n < l.length; n++) {
      var id = l[n].id, e = etatDe(id), k = [i.id, i.debut, i.arret && i.arret.le].join('|');
      if (!e) return null;
      if (!memo[id] || memo[id].etat !== e) memo[id] = { etat: e, par: {} };
      r = r.concat(memo[id].par[k] = memo[id].par[k] || SIC.modules.lire(id + '.aReprendre', e, { service: i.service, debut: i.debut, fin: i.arret ? i.arret.le : '' }) || []);
    }
    return r;
  }
  /** Lecture permise dans le service de l'incident : données cliniques, pour les seuls rôles lecteurs. */
  function lisible(i) { return lecteurs(i).length > 0; }
  /** L'agent voit-il tout ce qui est à ressaisir ? Demandé pour valider la fin de la reprise. */
  function voitTout(i) { return lecteurs(i).length === S.MODULES.filter(function (m) { return SIC.modules.enService(m.id, cfg()); }).length; }
  function enReprise(i) { return S.aReprendre(i, elements(i), Date.now()); }
  function ouverture(id, sv) { return actif() ? S.acces(st(), cfg(), id, sv, elements, Date.now()) : 'ouvert'; }
  /** Fenêtre montrée dans la barre : Secours seulement pendant un incident ou une reprise ; module réservé aux incidents, fermé partout : masqué. */
  function moduleAffiche(m) {
    try {
      if (m.id === 'secours') return actif() && (suivis(mesServices()).length > 0 || (S.options(cfg()).sauvegarde === 'toujours' && U.sauvegardeDpi && U.sauvegardeDpi.services().length > 0) || (U.postes && U.App.secours === 'local' && U.postes.utile()));
      if (!S.MODULES.some(function (x) { return x.id === m.id; }) || !actif()) return true;
      var l = m.droits.servicesDe(compte(), cfg());
      return !l.length || l.some(function (sv) { return ouverture(m.id, sv) !== 'ferme'; });
    } catch (e) { return true; }
  }
  /** Incidents en cours, puis reprises à finir, dans ces services. */
  function suivis(services) { var e = st(); return e ? S.incidents(e, services).filter(function (i) { return !i.arret || enReprise(i); }) : []; }
  function servicesActivables() {
    if (!s() || !s().etat || s().apercu || !actif() || !st()) return [];
    return mesServices().filter(function (sv) { return S.droits.peut(rolesDans(sv), 'SECOURS_ACTIVATION', cfg()); });
  }

  // ------------------------------------------------------------ Mode secours : activer, arrêter
  function liste(titre, l) { return h('section', { class: 'se-texte' }, h('h3', { text: titre }), h('ul', {}, l.map(function (x) { return h('li', { text: x }); }))); }
  function textes() { var o = S.options(cfg()).textes; return h('div', { class: 'grille-2' }, liste('Pourquoi l’activer', o.pourquoi), liste('Ce que fait l’activation', o.effets)); }
  function modulesOuverts(sv) {
    var l = S.MODULES.filter(function (m) { var c = SIC.modules.obtenir(m.id); return SIC.modules.enService(m.id, cfg()) && c.droits.serviceActif(cfg(), sv); });
    return l.length ? 'Dans ce service : ' + l.map(function (m) { return m.libelle + (S.reglageModule(cfg(), m.id, sv) === 'incident' ? ' s’ouvrira' : ' est déjà ouvert'); }).join(' ; ') + '.' : 'Aucun module de secours n’est prévu pour ce service : demandez à l’administrateur de les activer.';
  }
  function dialogueActiver(sv0) {
    var svs = servicesActivables().filter(function (x) { return !S.enCours(st(), x); });
    if (!svs.length) { U.alerte('Le mode secours est déjà activé dans vos services, ou votre rôle ne permet pas de l’activer.'); return; }
    var sv = h('select', { onchange: maj }, (svs.length > 1 ? [h('option', { value: '', text: 'À choisir' })] : []).concat(svs.map(function (x) { return h('option', { value: x, text: U.libService(x), selected: x === sv0 }); })));
    var motif = h('select', { onchange: maj }, [h('option', { value: '', text: 'À choisir' })].concat(S.MOTIFS.map(function (m) { return h('option', { value: m, text: m }); }), [h('option', { value: 'autre', text: 'Autre' })]));
    var prec = h('input', { type: 'text', maxlength: 200 }), lPrec = h('label', {}, 'Préciser le motif', prec), debut = U.prescriptions.champDate('Début de l’incident', S.local(Date.now()), true), lu = h('input', { type: 'checkbox' }), ouvre = h('p', { class: 'info', 'aria-live': 'polite' });
    function maj() { lPrec.hidden = motif.value !== 'autre'; ouvre.hidden = !sv.value; ouvre.textContent = sv.value ? modulesOuverts(sv.value) : ''; }
    maj();
    return U.modale('Activer le mode secours', h('div', { class: 'pile' }, textes(), h('div', { class: 'grille-2' }, h('label', {}, 'Service', sv), h('label', {}, 'Motif', motif)), lPrec, debut.el, ouvre, h('label', { class: 'case' }, lu, h('span', { text: 'J’ai lu ce que fait l’activation' }))),
      [{ texte: 'Annuler' }, { texte: 'Activer le mode secours', classe: 'danger', action: async function () {
        if (!sv.value) throw new Error('Choisissez le service.');
        if (!lu.checked) throw new Error('Cochez la case : vous avez lu ce que fait l’activation.');
        await s().enregistrer('SECOURS_ACTIVATION', { id: 'SEC-' + C.hex(C.aleatoire(8)), service: sv.value, motif: motif.value === 'autre' ? prec.value : motif.value, debut: debut.lire(), nom: moi() });
        U.toast('Mode secours activé : ' + U.libService(sv.value) + '.');
        setTimeout(function () { U.ouvrirFenetre('secours', 'incident'); }, 0);
      } }], { large: true });
  }
  function dialogueArreter(i) {
    var heure = U.prescriptions.champDate('Retour du DPI', S.local(Date.now()), true), ok = h('input', { type: 'checkbox' });
    return U.modale('Arrêter le mode secours — ' + U.libService(i.service), h('div', { class: 'pile' }, h('p', { text: 'La liste de ce qui doit être ressaisi dans le DPI reste affichée, avec un bandeau, jusqu’à sa validation par le cadre ou l’administrateur. Les modules réservés aux incidents passent en lecture seule.' }), heure.el,
      h('label', { class: 'case' }, ok, h('span', { text: 'Le DPI est de nouveau accessible dans le service' }))), [{ texte: 'Annuler' }, { texte: 'Arrêter le mode secours', classe: 'primaire', action: async function () {
      if (!ok.checked) throw new Error('Cochez la case : le DPI est de nouveau accessible.');
      await s().enregistrer('SECOURS_ARRET', { incident: i.id, saisie: i.saisie, service: i.service, heure: heure.lire(), nom: moi() });
      U.toast('Mode secours arrêté. Reprise dans le DPI à faire.');
      setTimeout(function () { U.ouvrirFenetre('secours', 'reprise'); }, 0);
    } }]);
  }
  function peutArreter(i) { return !s().apercu && S.droits.peut(rolesDans(i.service), 'SECOURS_ARRET', cfg()); }
  /** « Mode secours… » (menu « Plus », Paramètres) : arrêter ou suivre s'il est activé, sinon activer. */
  function modale() {
    var l = servicesActivables(), enC = l.map(function (sv) { return S.enCours(st(), sv); }).filter(Boolean);
    if (!enC.length) return dialogueActiver(U.App.service);
    return U.modale('Mode secours', h('div', { class: 'pile' }, enC.map(function (i) { return h('p', { class: 'se-etat se-rouge' }, h('b', { text: U.libService(i.service) + ' : ' }), phrase(i)); })), [{ texte: 'Fermer' }]
      .concat(l.length > enC.length ? [{ texte: 'Activer dans un autre service…', action: async function () { setTimeout(function () { dialogueActiver(''); }, 0); } }] : [], [{ texte: 'Ouvrir le suivi', classe: 'primaire', action: async function () { setTimeout(function () { U.ouvrirFenetre('secours', 'incident'); }, 0); } }]));
  }
  function boutonActiver(autre) { return servicesActivables().some(function (x) { return !S.enCours(st(), x); }) ? h('button', { class: 'btn danger', type: 'button', onclick: function () { dialogueActiver(U.App.service); } }, autre ? 'Activer dans un autre service…' : 'Activer le mode secours…') : null; }

  // ------------------------------------------------------------ Bandeau, compteur, « Aujourd'hui »
  function phrase(i) { return 'activé le ' + quand(i.le) + ' par ' + auteur(i) + ', motif : ' + i.motif + ', depuis le ' + lib(i.debut); }
  function resteDe(i) { var e = elements(i); return e ? S.reprise(i, e).reste : null; }
  function texteReprise(i) { var n = resteDe(i); return n === null ? 'en cours' : n ? pluriel(n, 'ligne à ressaisir', 'lignes à ressaisir') : 'tout est repris, à valider par le cadre ou l’administrateur'; }
  function bandeau() {
    if (!s() || !s().etat || !actif() || !st()) return null;
    var l = suivis(affiches());
    if (!l.length) return null;
    var nom = function (i) { return affiches().length > 1 ? U.libService(i.service) + ' : ' : ''; };
    return h('div', { class: 'se-bandeaux' }, l.map(function (i) {
      return h('div', { class: 'se-bandeau ' + (i.arret ? 'se-ambre' : 'se-rouge'), role: 'status' }, h('span', {}, h('b', { text: nom(i) + (i.arret ? 'Reprise dans le DPI' : exercice(i) ? 'Mode secours (EXERCICE)' : 'Mode secours') + ' ' }), i.arret ? texteReprise(i) : phrase(i)),
        U.App.fenetre === 'secours' ? null : h('button', { class: 'btn petit', type: 'button', onclick: function () { U.ouvrirFenetre('secours', i.arret ? 'reprise' : 'incident'); } }, i.arret ? 'Voir la reprise' : 'Voir l’incident'));
    }));
  }
  /** Lignes que l'agent peut marquer, ou validation qui l'attend. */
  function pastille() {
    if (!actif()) return 0;
    return suivis(mesServices()).filter(function (i) { return i.arret && lisible(i); }).reduce(function (n, i) {
      var r = S.reprise(i, elements(i) || []), roles = rolesDans(i.service);
      if (!r.reste) return n + (elements(i) && S.droits.peut(roles, 'SECOURS_FIN', cfg()) ? 1 : 0);
      return n + r.patients.reduce(function (m, p) { return m + p.lignes.filter(function (x) { return !x.marque && S.peutMarquer(i, x.qui, 'ressaisi', roles, cfg()); }).length; }, 0);
    }, 0);
  }
  function informations() {
    return suivis(mesServices()).map(function (i) {
      return i.arret ? { id: 'se-r-' + i.id + '-' + resteDe(i), niveau: 'warn', titre: 'Reprise dans le DPI, ' + U.libService(i.service), detail: texteReprise(i), ouvrir: function () { U.ouvrirFenetre('secours', 'reprise'); } }
        : { id: 'se-i-' + i.id, niveau: 'bad', titre: 'Mode secours, ' + U.libService(i.service), detail: phrase(i), ouvrir: function () { U.ouvrirFenetre('secours', 'incident'); } };
    });
  }

  // ------------------------------------------------------------ Écrans
  function entete(titre) { return h('div', { class: 'barre' }, h('h1', { text: titre })); }
  function vueIncident() {
    if (!actif()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    var svs = affiches(), tous = S.incidents(st(), svs), enC = tous.filter(function (i) { return !i.arret; }), passes = tous.filter(function (i) { return i.arret; });
    return h('div', { class: 'pile' }, entete('Mode secours'),
      enC.map(function (i) {
        return h('section', { class: 'se-etat se-rouge', 'data-incident': i.id }, h('h2', { text: U.libService(i.service) + (exercice(i) ? ' : exercice en cours' : ' : incident en cours') }), h('p', { text: 'Mode secours ' + phrase(i) + '.' }),
          i.doubles.length ? h('p', { text: 'Activé aussi sur un autre poste par ' + i.doubles.map(auteur).join(', ') + '.' }) : null,
          h('div', { class: 'en-ligne' }, U.impressionSoins.bouton(U.prescriptions.patients().filter(function (f) { return f.service === i.service; }), 'Imprimer les plans sur 24 h'), peutArreter(i) ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { dialogueArreter(i); } }, 'Arrêter le mode secours…') : null));
      }),
      enC.length ? null : h('p', { class: 'info', text: 'Le mode secours n’est pas activé.' }), svs.length > enC.length ? h('div', { class: 'en-ligne' }, boutonActiver(enC.length > 0)) : null,
      U.comptesProvisoires.panneauCadre(enC),
      h('section', { class: 'panneau' }, textes()),
      passes.length ? h('section', { class: 'panneau' }, h('h2', { text: 'Incidents passés' }), h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, ['Service', 'Début', 'Retour du DPI', 'Motif', 'Activé par', 'Reprise'].map(function (x) { return h('th', { scope: 'col', text: x }); }))),
        h('tbody', {}, passes.map(function (i) { return h('tr', {}, [U.libService(i.service), lib(i.debut), lib(i.arret.heure), i.motif, auteur(i), enReprise(i) ? texteReprise(i) : 'validée par ' + auteur(i.fin) + ', le ' + quand(i.fin.le)].map(function (x) { return h('td', { text: x }); })); }))))) : null);
  }

  async function marquer(i, x, etat, motif) {
    var ids = x.elements.map(function (e) { return e.id; });
    for (var n = 0; n < ids.length; n += 2000) await s().enregistrer('SECOURS_REPRISE', { incident: i.id, saisie: i.saisie, service: i.service, qui: x.qui, etat: etat, motif: motif || '', ids: ids.slice(n, n + 2000), nom: moi() });
  }
  function dialogueRien(i, x) {
    var sel = h('select', { onchange: function () { lp.hidden = sel.value !== 'autre'; } }, [h('option', { value: '', text: 'À choisir' })].concat((exercice(i) ? [S.EXERCICE] : []).concat(S.MOTIFS_RIEN).map(function (m) { return h('option', { value: m, text: m }); }), [h('option', { value: 'autre', text: 'Autre' })])), prec = h('input', { type: 'text', maxlength: 200 }), lp = h('label', { hidden: true }, 'Préciser', prec);
    return U.modale('Rien à ressaisir', h('div', { class: 'pile' }, h('p', { text: titreLigne(x) }), h('label', {}, 'Motif', sel), lp), [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () { await marquer(i, x, 'rien', sel.value === 'autre' ? prec.value : sel.value); } }]);
  }
  function titreLigne(x) { return x.type + ' : ' + (x.groupe ? pluriel(x.elements.length, 'saisie', 'saisies') + ', du ' + lib(x.elements[0].heure) + ' au ' + lib(x.elements[x.elements.length - 1].heure) : x.elements[0].libelle); }
  function detailLigne(x) {
    if (!x.groupe) return h('small', { class: 'muted', text: [x.elements[0].detail, auteurE(x.elements[0]) + ', ' + quand(x.elements[0].le)].filter(Boolean).join(' · ') });
    return h('details', {}, h('summary', { text: 'Voir le détail' }), h('ul', { class: 'se-detail' }, x.elements.map(function (e) { return h('li', {}, h('b', { text: lib(e.heure) + ' ' }), [e.libelle, e.detail].filter(Boolean).join(', '), h('small', { class: 'muted', text: ' ' + auteurE(e) })); })));
  }
  function auteurE(e) { return e.nom || s().nomAuteur(e.par); }
  function ligne(i, x, roles) {
    var m = x.marque, peut = function (etat) { return !s().apercu && S.peutMarquer(i, x.qui, etat, roles, cfg()); }, t = titreLigne(x);
    var essayer = function (etat) { return async function (ev) { ev.currentTarget.disabled = true; try { await marquer(i, x, etat); U.rendreContenu(); } catch (e) { U.alerte(e.message); U.rendreContenu(); } }; };
    return h('li', { class: 'se-ligne' + (m ? ' se-fait' : ''), 'data-qui': x.qui }, h('div', { class: 'se-corps' }, h('b', { text: t }), detailLigne(x),
      h('span', { class: 'se-marque', text: m ? (m.etat === 'rien' ? 'Rien à ressaisir : ' + m.motif : '✓ Ressaisi dans le DPI') + ', ' + auteur(m) + ', ' + quand(m.le) : x.qui === 'med' ? 'À ressaisir par le médecin' : 'À ressaisir par l’équipe soignante' })),
      h('div', { class: 'en-ligne se-actions' }, m ? (peut('remis') ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Remettre à ressaisir : ' + t, onclick: essayer('remis') }, 'Remettre à ressaisir') : null)
        : [peut('ressaisi') ? h('button', { class: 'btn petit primaire', type: 'button', 'aria-label': 'Ressaisi : ' + t, onclick: essayer('ressaisi') }, 'Ressaisi') : null, peut('rien') ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Rien à ressaisir : ' + t, onclick: function () { dialogueRien(i, x); } }, 'Rien à ressaisir…') : null]));
  }
  function nomPatient(id) { var f = U.prescriptions.fiches()[id], g = f && f.fusionneDans ? U.prescriptions.fiches()[f.fusionneDans] || f : f, sj = g && U.prescriptions.sejourEnCours(g); return g ? (sj && sj.chambre ? 'Ch. ' + sj.chambre + ' · ' : '') + U.prescriptions.nomP(g) + (sj ? '' : ' (sorti)') : 'Patient ' + id; }
  function blocReprise(i) {
    var titre = h('h2', { text: U.libService(i.service) + ' : incident du ' + lib(i.debut) + (exercice(i) ? ' (exercice)' : '') });
    if (!lisible(i)) return h('section', { class: 'panneau' }, titre, h('p', { class: 'muted', text: 'Votre rôle n’ouvre pas la lecture de ces saisies : la liste à ressaisir ne vous est pas montrée.' }));
    var e = elements(i);
    if (!e) return h('section', { class: 'panneau' }, titre, h('p', { class: 'muted', text: 'La clé de l’un des modules à reprendre ne vous est pas encore remise : la liste serait incomplète.' }));
    var r = S.reprise(i, e), roles = rolesDans(i.service), chef = !s().apercu && voitTout(i) && S.droits.peut(roles, 'SECOURS_FIN', cfg()), fait = r.total - r.reste;
    async function valider() { try { await s().enregistrer('SECOURS_FIN', { incident: i.id, saisie: i.saisie, service: i.service, total: r.total, nom: moi() }); U.toast('Reprise dans le DPI terminée.'); U.rendreContenu(); } catch (x) { U.alerte(x.message); } }
    return h('section', { class: 'panneau pile', 'data-reprise': i.id }, titre,
      !i.arret ? h('p', { class: 'se-etat se-rouge', text: 'Le mode secours est encore activé : la liste se remplit au fil des saisies. La ressaisie commence quand il est arrêté.' }) : h('p', { class: 'muted', text: 'DPI de retour le ' + lib(i.arret.heure) + ', mode secours arrêté par ' + auteur(i.arret) + '.' + (i.fin ? ' Reprise validée par ' + auteur(i.fin) + ', puis rouverte : des saisies d’un autre poste sont arrivées ensuite.' : '') }),
      i.arret && r.total ? h('div', { class: 'pile serre' }, h('b', { text: r.reste ? pluriel(r.reste, 'ligne', 'lignes') + ' à ressaisir sur ' + r.total : 'Tout est repris (' + pluriel(r.total, 'ligne', 'lignes') + ')' }), h('progress', { max: r.total, value: fait, 'aria-label': 'Avancement de la reprise' })) : null,
      r.total ? r.patients.slice().sort(function (a, b) { return nomPatient(a.patientId).localeCompare(nomPatient(b.patientId), 'fr', { numeric: true }); }).map(function (p) {
        return h('section', { class: 'se-patient' }, h('div', { class: 'rx-tete' }, h('h3', { text: nomPatient(p.patientId) }), i.arret ? h('span', { class: 'badge ' + (p.reste ? 'warn' : 'ok'), text: p.reste ? p.reste + ' à ressaisir' : 'tout est repris' }) : null), h('ul', { class: 'rx-lignes' }, p.lignes.map(function (x) { return i.arret ? ligne(i, x, roles) : h('li', { class: 'se-ligne' }, h('div', { class: 'se-corps' }, h('b', { text: titreLigne(x) }), detailLigne(x))); })));
      }) : h('p', { class: 'muted', text: 'Rien n’a été saisi pendant l’incident.' }),
      i.arret && chef && (!r.reste || exercice(i)) ? h('div', { class: 'se-valider' }, h('span', { text: r.reste ? 'C’était un exercice : vous pouvez le clore sans rien ressaisir.' : 'Tout est repris. Votre validation termine la reprise ; le détail reste au journal.' }), h('button', { class: 'btn primaire', type: 'button', onclick: valider }, r.reste ? 'Clore l’exercice' : 'Valider la fin de la reprise')) : null,
      i.arret && !(chef && !r.reste) ? h('p', { class: 'muted', text: r.reste ? 'La fin de la reprise se valide quand il ne reste rien à ressaisir.' : 'Tout est repris. Il reste la validation du cadre ou de l’administrateur.' }) : null);
  }
  function vueReprise() {
    if (!actif()) return h('p', { class: 'muted', text: 'Fonction désactivée par l’établissement (onglet « Validations »).' });
    var l = suivis(affiches());
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: 'Reprise dans le DPI' }), l.length ? h('button', { class: 'btn', type: 'button', onclick: U.imprimerPage }, 'Imprimer la liste') : null),
      l.length ? l.map(blocReprise) : h('p', { class: 'info', text: 'Aucune reprise en cours.' }));
  }

  // ------------------------------------------------------------ Réglages (administrateur)
  async function ecrire(v) { try { await U.enregistrerConfig([['secours', Object.assign({}, cfg().secours, v)]]); U.toast('Réglage enregistré.'); } catch (e) { U.alerte(e.message); } }
  function panneauModules() {
    var o = S.options(cfg()), svs = ['*'].concat((cfg().services || []).map(function (x) { return x.code; }));
    var champs = [];
    var corps = S.MODULES.map(function (m) {
      return h('fieldset', {}, h('legend', { text: m.libelle }), svs.map(function (sv) {
        var v = (o.modules[sv] || {})[m.id] || '', sel = h('select', {}, [h('option', { value: '', text: sv === '*' ? S.ETATS_MODULE[m.defaut] + ' (par défaut)' : 'Comme l’établissement' })].concat(Object.keys(S.ETATS_MODULE).map(function (k) { return h('option', { value: k, text: S.ETATS_MODULE[k], selected: k === v }); })));
        champs.push({ sv: sv, id: m.id, sel: sel });
        return h('label', {}, sv === '*' ? 'Tout l’établissement' : U.libService(sv), sel);
      }));
    });
    return h('section', { class: 'panneau' }, h('h2', { text: 'Modules ouverts pendant un incident' }), h('p', { class: 'muted', text: 'Pour ne jamais ouvrir un module dans un service, désactivez-le pour ce service (Accueil de l’administration). Les droits des rôles ne changent pas. Sans effet tant que la fonction « Secours du DPI » est désactivée (Validations).' }), corps,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { var r = {}; champs.forEach(function (c) { if (c.sel.value) (r[c.sv] = r[c.sv] || {})[c.id] = c.sel.value; }); ecrire({ modules: r }); } }, 'Enregistrer')));
  }
  function panneauTextes() {
    var o = S.options(cfg()), zone = function (l) { var t = h('textarea', { rows: 7 }); t.value = l.join('\n'); return t; }, p = zone(o.textes.pourquoi), f = zone(o.textes.effets), lire = function (t) { return t.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
    return h('section', { class: 'panneau' }, h('h2', { text: 'Textes de la page « Mode secours »' }), h('p', { class: 'muted', text: 'Une idée par ligne. Ajoutez par exemple le numéro à appeler ou la procédure dégradée de l’établissement.' }), h('label', {}, 'Pourquoi l’activer', p), h('label', {}, 'Ce que fait l’activation', f),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { ecrire({ textes: { pourquoi: lire(p), effets: lire(f) } }); } }, 'Enregistrer'), o.textesPropres ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire({ textes: null }); } }, 'Reprendre les textes proposés') : null));
  }

  var LIB = { SECOURS_ACTIVATION: 'Mode secours activé', SECOURS_ARRET: 'Mode secours arrêté', SECOURS_REPRISE: 'Reprise dans le DPI', SECOURS_FIN: 'Fin de la reprise validée', SECOURS_SAUVEGARDE: 'Sauvegarde du DPI consultée', SECOURS_POSTE: 'Poste du service', SECOURS_REPARTITION: 'Répartition des chambres entre postes', SECOURS_ATTRIBUTION: 'Patients attribués à un poste' };
  SIC.modules.completerInterface('secours', {
    vues: { incident: vueIncident, reprise: vueReprise, postes: function () { return U.postes.vue(); }, sauvegarde: function () { return U.sauvegardeDpi.vue(); } },
    pastille: pastille, informations: informations,
    admin: { onglets: function () { return [['secours-modules', 'Modules ouverts pendant un incident', [panneauModules()]], ['secours-sauvegarde', 'Lecture de la sauvegarde du DPI', [U.sauvegardeDpi.panneauLecture()]], ['secours-postes', 'Travail à plusieurs postes sans réseau', [U.postes.panneauReglages()]], ['secours-textes', 'Textes du mode secours', [panneauTextes()]]]; } },
    journal: {
      resume: function (e) {
        var d = e.data || {}, sv = U.libService(d.service);
        if (SIC.postesService.TYPES.indexOf(e.type) >= 0) return U.postes.resume(e);
        if (e.type === 'SECOURS_ACTIVATION') return sv + ' — ' + d.motif + ', depuis le ' + lib(String(d.debut));
        if (e.type === 'SECOURS_SAUVEGARDE') return sv + ' — document de la sauvegarde du ' + quand(new Date(SIC.sauvegardeDpi.dateNom(d.copie) || 0).toISOString()) + (d.forme === 'telecharge' ? ', téléchargé en clair' : ', affiché');
        if (e.type === 'SECOURS_ARRET') return sv + ' — DPI de retour le ' + lib(String(d.heure));
        if (e.type === 'SECOURS_REPRISE') return sv + ' — ' + pluriel((d.ids || []).length, 'saisie', 'saisies') + ' : ' + ({ ressaisi: 'ressaisi dans le DPI', rien: 'rien à ressaisir', remis: 'à ressaisir de nouveau' }[d.etat] || d.etat) + (d.motif ? ' (' + d.motif + ')' : '');
        return sv + ' — ' + pluriel(+d.total || 0, 'ligne', 'lignes');
      },
      action: function (e) { return LIB[e.type] || e.type; }, libelleType: function (t) { return LIB[t] || t; }
    }
  });
  U.secours = { actif: actif, mesServices: mesServices, ecrire: ecrire, ouverture: ouverture, moduleAffiche: moduleAffiche, servicesActivables: servicesActivables, modale: modale, boutonActiver: boutonActiver, bandeau: bandeau };
})();
