// SPDX-License-Identifier: EUPL-1.2
/*
 * Prescriptions et surveillance — plan de soins (0.133.0) : horaires prévus, administrations, lecture des changements.
 * Logique seule, sans interface ; utilisée par module-prescriptions.js (contrat, droits) et ui-plan-soins.js.
 *
 * Règles (décisions du porteur, 19 au 22 décembre 2026) :
 *   - une prise ne se valide jamais en avance (au plus tôt `avance` minutes avant l'heure prévue, réglable) ; pour donner
 *     plus tôt, la prise est déplacée, avec son motif ;
 *   - un traitement « si besoin » se trace à l'heure où il est donné, jamais à l'avance ; l'intervalle minimum et le
 *     maximum sur 24 h écrits par le prescripteur sont bloquants (même traitement, toutes les lignes du patient). C'est
 *     la comparaison avec ce qui est prescrit, pas un contrôle de dose ;
 *   - une prise validée n'est jamais effacée : seul l'agent qui l'a validée la corrige ; tout agent qui administre peut
 *     signaler un problème (vomie, recrachée…), qui la rend partielle ou non prise ;
 *   - un changement de traitement est lu par chaque infirmier (« J'ai lu »), sans bloquer ; réglable par service.
 * Heures locales à la minute (« 2026-12-22T19:40 »), comparables comme du texte.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).planSoins = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MIN = 60000, H = 60 * MIN, JOUR = 24 * H;
  var MOTIF_DH = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
  var ETATS = { fait: 'Administré', partiel: 'Pris en partie', nonfait: 'Non administré' };
  var STATUTS = { fait: 'administré', partiel: 'pris en partie', nonfait: 'non administré', retard: 'en retard', afaire: 'à faire', avenir: 'à venir' };
  var MOTIFS = ['Refus du patient', 'Patient absent du service', 'Patient endormi', 'Vomissements', 'Médicament indisponible', 'Patient à jeun'];
  /** Problème signalé après une prise ; `effet` : ce que devient la prise. */
  var PROBLEMES = [{ code: 'vomie', libelle: 'Prise vomie', effet: 'partiel' }, { code: 'recrachee', libelle: 'Prise recrachée', effet: 'partiel' }, { code: 'partie', libelle: 'Prise en partie seulement', effet: 'partiel' },
    { code: 'retrouvee', libelle: 'Prise retrouvée non avalée', effet: 'nonfait' }, { code: 'jetee', libelle: 'Gardée en bouche puis jetée', effet: 'nonfait' }, { code: 'autre', libelle: 'Autre problème : prise partielle', effet: 'partiel' }, { code: 'annulee', libelle: 'Autre problème : traitement non pris', effet: 'nonfait' }];
  var LECTURES = [{ code: 'chaque', libelle: 'Chaque infirmier confirme sa lecture' }, { code: 'equipe', libelle: 'La lecture d’un infirmier vaut pour l’équipe' }, { code: 'non', libelle: 'Pas de confirmation demandée' }];
  var CHANGEMENTS = { nouvelle: 'Nouveau traitement', modifiee: 'Modifié', suspendue: 'Suspendu', reprise: 'Repris', arretee: 'Arrêté' };

  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function deux(x) { return String(x).padStart(2, '0'); }
  function local(ms) { var d = new Date(ms); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()) + 'T' + deux(d.getHours()) + ':' + deux(d.getMinutes()); }
  function ms(v) { return new Date(v).getTime(); }
  function dateHeure(v) { return MOTIF_DH.test(String(v || '')) && !isNaN(ms(v)) && local(ms(v)) === v ? v : ''; }
  /** « 08:00 » le jour même, sinon « 23/12 à 08:00 ». */
  function lib(v, jour) { return (jour && v.slice(0, 10) === jour ? '' : v.slice(8, 10) + '/' + v.slice(5, 7) + ' à ') + v.slice(11, 16); }

  // ------------------------------------------------------------ Réglages (`config.planSoins` = { '*': {…}, <service>: {…} })
  var DEFAUT = { avance: 60, retard: 60, motifs: MOTIFS, lecture: { qui: 'chaque', bloquant: false, jours: 7 } };
  function entier(v, min, max) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max ? Math.round(v) : null; }
  function lireReglage(v) {
    v = v && typeof v === 'object' ? v : {};
    var l = v.lecture && typeof v.lecture === 'object' ? v.lecture : {}, r = {}, x;
    if ((x = entier(v.avance, 0, 720)) !== null) r.avance = x;
    if ((x = entier(v.retard, 0, 720)) !== null) r.retard = x;
    if (Array.isArray(v.motifs)) { x = v.motifs.map(function (m) { return texte(m, 80); }).filter(function (m, i, t) { return m && t.indexOf(m) === i; }).slice(0, 30); if (x.length) r.motifs = x; }
    r.lecture = {};
    if (LECTURES.some(function (y) { return y.code === l.qui; })) r.lecture.qui = l.qui;
    if (typeof l.bloquant === 'boolean') r.lecture.bloquant = l.bloquant;
    if ((x = entier(l.jours, 1, 60)) !== null) r.lecture.jours = x;
    return r;
  }
  /** Réglages en vigueur dans un service : les siens, sinon ceux de l'établissement, sinon les valeurs par défaut. */
  function options(config, service) {
    var c = (config && config.planSoins) || {}, e = lireReglage(c['*']), s = service && service !== '*' ? lireReglage(c[service]) : { lecture: {} };
    return Object.assign({}, DEFAUT, e, s, { lecture: Object.assign({}, DEFAUT.lecture, e.lecture, s.lecture) });
  }
  /** Le cadre règle ses services ; l'établissement (« * ») et les autres services restent à l'administrateur. */
  function controlerReglage(avant, apres, auteur) {
    avant = avant || {};
    if (!apres || typeof apres !== 'object' || Array.isArray(apres)) return false;
    return Object.keys(Object.assign({}, avant, apres)).every(function (k) {
      return JSON.stringify(avant[k]) === JSON.stringify(apres[k]) || (k !== '*' && ((auteur && auteur.services) || []).indexOf(k) >= 0);
    });
  }

  // ------------------------------------------------------------ Horaires prévus
  /** Versions successives d'une prescription, chacune avec sa période d'application [de, a[. */
  function periodes(p) {
    var l = (p.versions || []).map(function (v) { return v; }).concat([Object.assign({}, p, { le: p.modifieLe || p.le })]).filter(function (v) { return v.rythme; });
    var r = l.map(function (v, i) { var le = local(ms(v.le)); return { de: i && le > v.debut ? le : v.debut, a: v.fin || '', debut: v.debut, rythme: v.rythme, perfusion: v.perfusion, derniere: i === l.length - 1 }; });
    var stop = p.arret ? local(ms(p.arret.le)) : '';
    r.forEach(function (x, i) {
      var s = r[i + 1] && r[i + 1].de; if (s && (!x.a || s < x.a)) x.a = s;
      if (stop && (!x.a || stop < x.a)) x.a = stop;
    });
    return r;
  }
  /** Périodes de suspension [de, a[ ; `a` vide : suspension en cours. */
  function suspensions(p) {
    var r = [];
    (p.etats || []).forEach(function (e) {
      if (e.etat === 'suspendue') r.push({ de: local(ms(e.le)), a: '' });
      else if (r.length && !r[r.length - 1].a) r[r.length - 1].a = local(ms(e.le));
    });
    return r;
  }
  function suspendueA(p, t) { return suspensions(p).filter(function (s) { return t >= s.de && (!s.a || t < s.a); })[0] || null; }
  /** La prescription s'applique-t-elle à cette heure ? Rend la version en vigueur, ou null. */
  function versionA(p, t) { return suspendueA(p, t) ? null : periodes(p).filter(function (x) { return t >= x.de && (!x.a || t < x.a); })[0] || null; }
  function dureePoche(f) { return !f || !(f.valeur > 0) || !(f.poche > 0) ? 0 : (f.mode === 'duree' ? f.valeur : f.mode === '24h' ? f.poche * 24 / f.valeur : f.poche / f.valeur) * H; }

  /** Heures prévues d'une prescription dans [de, a[ ; `prises` : ses administrations. */
  function horaires(p, prises, de, a) {
    var r = {}, ajouter = function (x, t) { if (t >= de && t < a && t >= x.de && (!x.a || t < x.a) && !suspendueA(p, t)) r[t] = 1; };
    prises = prises || [];
    periodes(p).forEach(function (x) {
      var ry = x.rythme, d0 = new Date(x.debut), d1, i, k;
      if (x.a && x.a <= x.de) return;
      if (ry.type === 'heures' || ry.type === 'jours') {
        var pas = ry.type === 'jours' ? ry.intervalle : 1, hs = ry.heures && ry.heures.length ? ry.heures : [x.debut.slice(11)];
        if (!(pas >= 1)) return;
        // Jours comptés depuis le début, sans dépendre du changement d'heure
        d1 = new Date((de > x.de ? de : x.de).slice(0, 10) + 'T12:00');
        i = Math.max(0, Math.round((d1 - new Date(x.debut.slice(0, 10) + 'T12:00')) / JOUR)); i -= i % pas;
        for (;; i += pas) {
          var j = local(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i, 12).getTime()).slice(0, 10);
          if (j > a.slice(0, 10) || (x.a && j > x.a.slice(0, 10))) break;
          hs.forEach(function (h) { ajouter(x, j + 'T' + h); });
        }
      } else if (ry.type === 'toutes' && ry.intervalle >= 1) {
        k = Math.max(0, Math.floor((ms(de > x.de ? de : x.de) - ms(x.debut)) / (ry.intervalle * H)));
        for (i = ms(x.debut) + k * ry.intervalle * H; i < ms(a); i += ry.intervalle * H) ajouter(x, local(i));
      } else if (ry.type === 'une' || (ry.type === 'continu' && !x.perfusion)) {
        // Une seule fois : une version remplacée n'attend plus rien, sauf si sa prise a été tracée
        if (x.derniere || prises.some(function (y) { return y.prevu === x.debut; })) ajouter(x, x.debut);
      } else if (ry.type === 'continu' && x.derniere) {
        // Perfusion : première poche au début, puis à la fin calculée de la dernière poche posée
        var poses = prises.filter(function (y) { return etatDe(y) !== 'nonfait'; }).map(function (y) { return y.heure; }).sort(), t = poses.length ? local(ms(poses[poses.length - 1]) + dureePoche(x.perfusion)) : periodes(p)[0].de;
        if (t < x.de) t = x.de;
        for (var s = suspendueA(p, t); s; s = suspendueA(p, t)) { if (!s.a) return; t = s.a; }
        if (!prises.some(function (y) { return y.prevu === t; })) ajouter(x, t);
      }
    });
    return Object.keys(r).sort();
  }

  /** Soin fait dès sa prescription (0.141.0) : heure prévue à laquelle le rattacher, '' s'il s'ajoute aux heures prévues. */
  function prevuPour(p, prises, t) {
    if (p.rythme && p.rythme.type === 'une') return p.debut;
    return horaires(p, prises, local(ms(t) - H), local(ms(t) + MIN)).pop() || '';
  }

  // ------------------------------------------------------------ Administrations : reconstitution
  function etatInitial() { return { prises: {}, parRx: {}, deplacements: {}, lectures: {} }; }
  /** État d'une prise, problèmes signalés compris. */
  function etatDe(x) {
    var e = x.etat;
    (x.signalements || []).forEach(function (s) { var pb = PROBLEMES.filter(function (y) { return y.code === s.probleme; })[0]; if (pb && e !== 'nonfait') e = pb.effet; });
    return e;
  }
  function lirePrise(d) {
    return { id: texte(d.id, 40), rx: texte(d.rx, 40), prevu: dateHeure(d.prevu), heure: dateHeure(d.heure), etat: ETATS[d.etat] ? d.etat : '', motif: texte(d.motif, 200), quantite: texte(d.quantite, 12), justification: texte(d.justification, 300), note: texte(d.note, 500) };
  }
  function cle(rx, prevu) { return rx + '|' + prevu; }
  /** Prescription « une seule fois » : terminée dès que sa prise est faite. */
  function majFaite(p, st) { if (p) p.faite = p.rythme && p.rythme.type === 'une' && (st.parRx[p.id] || []).some(function (x) { return etatDe(x) !== 'nonfait'; }); }
  function appliquer(st, prescriptions, e) {
    var d = e.data || {}, nom = texte(d.nom, 80), p, x;
    if (e.type === 'ADMINISTRATION') {
      (Array.isArray(d.prises) ? d.prises : []).forEach(function (y) {
        var a = lirePrise(y || {}); p = prescriptions[a.rx];
        if (!a.id || !a.heure || !a.etat || st.prises[a.id] || !p || p.patientId !== d.patientId || (y.saisie && y.saisie !== p.saisie)) return;
        // Même prise validée sur deux postes à la fois : les deux restent, la seconde est signalée
        a.double = !!a.prevu && (st.parRx[a.rx] || []).some(function (z) { return z.prevu === a.prevu; });
        st.prises[a.id] = Object.assign(a, { evt: e.id, patientId: d.patientId, unite: p.unite || '', le: e.at, par: e.by, nom: nom, corrections: [], signalements: [] });
        (st.parRx[a.rx] = st.parRx[a.rx] || []).push(a);
        majFaite(p, st);
      });
      return;
    }
    if (e.type === 'ADMINISTRATION_CORRECTION') {
      x = st.prises[d.id];
      if (!x || x.patientId !== d.patientId || x.rx !== d.rx || x.par !== e.by) return;   // seul l'auteur corrige
      var c = lirePrise(Object.assign({}, d, { rx: x.rx, prevu: x.prevu }));
      if (!c.heure || !c.etat) return;
      x.corrections.push({ etat: x.etat, heure: x.heure, motif: x.motif, quantite: x.quantite, justification: x.justification, note: x.note, raison: texte(d.raison, 300), le: e.at });
      ['etat', 'heure', 'motif', 'quantite', 'justification', 'note'].forEach(function (k) { x[k] = c[k]; });
      majFaite(prescriptions[x.rx], st);
      return;
    }
    if (e.type === 'ADMINISTRATION_SIGNALEMENT') {
      x = st.prises[d.id];
      if (!x || x.patientId !== d.patientId || x.rx !== d.rx || !PROBLEMES.some(function (y) { return y.code === d.probleme; })) return;
      x.signalements.push({ probleme: d.probleme, precision: texte(d.precision, 300), heure: dateHeure(d.heure), le: e.at, par: e.by, nom: nom });
      majFaite(prescriptions[x.rx], st);
      return;
    }
    if (e.type === 'ADMINISTRATION_DEPLACEMENT') {
      p = prescriptions[d.rx];
      if (!p || p.patientId !== d.patientId || (d.saisie && d.saisie !== p.saisie) || !dateHeure(d.prevu) || !dateHeure(d.vers)) return;
      st.deplacements[cle(d.rx, d.prevu)] = { vers: d.vers, motif: texte(d.motif, 300), le: e.at, par: e.by, nom: nom };
      return;
    }
    if (e.type === 'PRESCRIPTION_LECTURE') {
      (Array.isArray(d.lectures) ? d.lectures : []).forEach(function (l) {
        p = l && prescriptions[l.id];
        if (!p || p.patientId !== d.patientId || typeof l.jusqua !== 'string') return;
        var m = st.lectures[l.id] = st.lectures[l.id] || {};
        if (!m[e.by] || m[e.by].jusqua < l.jusqua) m[e.by] = { jusqua: l.jusqua, le: e.at, nom: nom };
      });
    }
  }

  // ------------------------------------------------------------ Plan
  /**
   * Prises prévues et tracées des prescriptions `ps` affichées dans [de, a[ : { p, cle, prevu, heure, prise, doubles,
   * deplacement, statut }. `heure` : heure de la prise tracée, sinon l'heure prévue ou déplacée.
   */
  function plan(st, ps, de, a, maintenant, o) {
    var r = [], now = local(maintenant), large = [local(ms(de) - JOUR), local(ms(a) + JOUR)];
    ps.forEach(function (p) {
      var prises = st.parRx[p.id] || [], vus = {};
      function ajouter(prevu, x) {
        var dep = prevu ? st.deplacements[cle(p.id, prevu)] || null : null, attendu = dep ? dep.vers : prevu, h = x ? x.heure : attendu;
        // Une prise tracée reste dans la case de l'heure prévue ; son heure réelle est au détail
        var place = attendu || h;
        if (place < de || place >= a) return;
        var stt = x ? etatDe(x) : now > local(ms(attendu) + o.retard * MIN) ? 'retard' : now >= local(ms(attendu) - o.avance * MIN) ? 'afaire' : 'avenir';
        r.push({ p: p, cle: cle(p.id, prevu || 'x' + x.id), prevu: prevu, attendu: attendu, place: place, heure: h, prise: x || null, doubles: x && prevu ? prises.filter(function (y) { return y.prevu === prevu && y !== x; }) : [], deplacement: dep, statut: stt });
      }
      prises.forEach(function (x) { if (x.prevu) { if (vus[x.prevu]) return; vus[x.prevu] = 1; } ajouter(x.prevu, x); });
      horaires(p, prises, large[0], large[1]).forEach(function (t) { if (!vus[t]) ajouter(t, null); });
    });
    return r.sort(function (x, y) { return x.place < y.place ? -1 : x.place > y.place ? 1 : x.p.libelle.localeCompare(y.p.libelle, 'fr'); });
  }
  /** Prises attendues : à faire maintenant et en retard depuis moins de 24 h. */
  function attendues(st, ps, maintenant, o) { return plan(st, ps, local(maintenant - JOUR), local(maintenant + (o.avance + 1) * MIN), maintenant, o).filter(function (x) { return x.statut === 'retard' || x.statut === 'afaire'; }); }

  function norme(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  /**
   * Intervalle minimum et maximum sur 24 h écrits dans la prescription : message si la prise à l'heure `t` ne les respecte
   * pas, '' sinon. Compte les prises du même traitement (même dénomination) sur toutes les lignes du patient.
   */
  function blocage(st, p, tous, t, sauf, enPlus) {
    var v = versionA(p, t) || { rythme: p.rythme }, r = v.rythme || {}, x = ms(t);
    if (!r.minimum && !r.maximum) return '';
    var l = (enPlus || []).slice();
    tous.forEach(function (q) { if (norme(q.libelle) === norme(p.libelle)) (st.parRx[q.id] || []).forEach(function (y) { if (y.id !== sauf && etatDe(y) !== 'nonfait') l.push(ms(y.heure)); }); });
    if (r.minimum) {
      var pres = l.filter(function (y) { return Math.abs(y - x) < r.minimum * H; });
      if (pres.length) { var d = Math.max.apply(null, pres); return 'Administration impossible : ' + p.libelle + ' déjà donné le ' + lib(local(d)) + ', et la prescription impose ' + String(r.minimum).replace('.', ',') + ' h entre deux prises. Prochaine prise possible le ' + lib(local(d + r.minimum * H)) + '.'; }
    }
    if (r.maximum) {
      // Toute période de 24 h qui contient la prise, même saisie après coup
      var avec = l.concat([x]), trop = avec.some(function (fin) { return fin >= x && fin < x + JOUR && avec.filter(function (y) { return y > fin - JOUR && y <= fin; }).length > r.maximum; });
      if (trop) return 'Administration impossible : maximum prescrit de ' + r.maximum + ' prises sur 24 h déjà atteint (' + p.libelle + ').';
    }
    return '';
  }

  // ------------------------------------------------------------ Lecture des changements de traitement
  /** Dernier changement d'un traitement : { type, le, par, nom }. */
  function dernierChangement(p) {
    var r = p.modifieLe ? { type: 'modifiee', le: p.modifieLe, par: p.modifiePar, nom: p.modifieNom } : { type: 'nouvelle', le: p.le, par: p.par, nom: p.nom };
    (p.etats || []).forEach(function (e) { if (e.le >= r.le) r = { type: e.etat, le: e.le, par: e.par, nom: e.nom, motif: e.motif }; });
    return r;
  }
  /** Changements de traitement que l'agent n'a pas encore lus : [{ p, changement }], les plus récents d'abord. */
  function aLire(st, ps, agent, maintenant, o) {
    if (o.lecture.qui === 'non') return [];
    var depuis = new Date(maintenant - o.lecture.jours * JOUR).toISOString();
    return ps.filter(function (p) { return p.categorie === 'traitement'; }).map(function (p) { return { p: p, changement: dernierChangement(p) }; }).filter(function (x) {
      if (x.changement.le < depuis || x.changement.par === agent) return false;
      var l = st.lectures[x.p.id] || {};
      return !(o.lecture.qui === 'equipe' ? Object.keys(l) : [agent]).some(function (a) { return l[a] && l[a].jusqua >= x.changement.le; });
    }).sort(function (x, y) { return x.changement.le < y.changement.le ? 1 : -1; });
  }

  // ------------------------------------------------------------ Contrôles à l'enregistrement
  /**
   * `c` : { st, prescriptions, agent, maintenant, o (réglages du service), obligatoires, peut(p) }. Lève une erreur
   * explicite ; rien n'est enregistré si une seule prise est refusée.
   */
  function controler(type, d, c) {
    var st = c.st, now = local(c.maintenant), tous = Object.keys(c.prescriptions).map(function (k) { return c.prescriptions[k]; }).filter(function (p) { return p.patientId === d.patientId; });
    function rx(id, saisie) {
      var p = c.prescriptions[id];
      if (!p || p.patientId !== d.patientId || p.saisie !== saisie) throw new Error('Prescription introuvable.');
      if (!c.peut(p)) throw new Error('« ' + p.libelle + ' » : votre rôle ne permet pas de valider cette ligne.');
      return p;
    }
    function contenu(p, x, sauf, enPlus) {
      if (!x.etat) throw new Error('« ' + p.libelle + ' » : indiquez si la prise a été administrée.');
      if (!x.heure) throw new Error('« ' + p.libelle + ' » : indiquez l’heure.');
      if (x.heure > now) throw new Error('« ' + p.libelle + ' » : une administration se trace à l’heure où elle est faite, jamais à l’avance.');
      if (x.etat === 'nonfait') { if (c.obligatoires.motifNonAdm && !x.motif) throw new Error('« ' + p.libelle + ' » : indiquez le motif de non-administration.'); return; }
      if (p.categorie === 'traitement' && !p.perfusion) {
        var q = String(x.quantite).replace(',', '.');
        if (!/^\d+(\.\d+)?$/.test(q) || !(+q > 0)) throw new Error('« ' + p.libelle + ' » : indiquez la quantité donnée (un nombre).');
        if (+q !== +String(p.quantite).replace(',', '.') && c.obligatoires.justificationDose && !x.justification) throw new Error('« ' + p.libelle + ' » : la quantité donnée diffère de la prescription, indiquez pourquoi.');
      }
      var b = blocage(st, p, tous, x.heure, sauf, enPlus);
      if (b) throw new Error(b);
    }
    if (type === 'ADMINISTRATION') {
      if (!Array.isArray(d.prises) || !d.prises.length || d.prises.length > 100) throw new Error('Aucune prise à enregistrer.');
      var vus = {}, donnees = {};
      d.prises.forEach(function (y) {
        var x = lirePrise(y || {}), p = rx(x.rx, y.saisie), l = st.parRx[p.id] || [];
        if (!x.id || st.prises[x.id] || vus[x.id]) throw new Error('Prise déjà enregistrée.');
        vus[x.id] = 1;
        if (y.prevu) {
          var k = cle(p.id, x.prevu), deja = l.filter(function (z) { return z.prevu === x.prevu; })[0], dep = st.deplacements[k], att = dep ? dep.vers : x.prevu;
          if (deja || vus[k]) throw new Error('« ' + p.libelle + ' » de ' + String(y.prevu).slice(11) + ' : déjà validé' + (deja && deja.nom ? ' par ' + deja.nom : '') + '.');
          vus[k] = 1;
          if (!x.prevu || horaires(p, l, x.prevu, local(ms(x.prevu) + MIN)).indexOf(x.prevu) < 0) throw new Error('« ' + p.libelle + ' » : aucune prise prévue à cette heure (prescription modifiée, suspendue ou arrêtée ?).');
          var tot = local(ms(att) - c.o.avance * MIN);
          if (now < tot) throw new Error('« ' + p.libelle + ' » : validation impossible avant le ' + lib(tot) + '. Pour donner plus tôt, déplacez la prise.');
          if (x.heure && x.heure < tot) throw new Error('« ' + p.libelle + ' » : l’heure indiquée est trop en avance sur l’heure prévue (' + lib(att) + ').');
        } else {
          var v = x.heure && versionA(p, x.heure);
          if (x.heure && !v) throw new Error('« ' + p.libelle + ' » : la prescription ne s’applique pas à cette heure (à venir, suspendue ou arrêtée).');
          if (v && ['besoin', 'continu'].indexOf(v.rythme.type) < 0 && (p.categorie !== 'soin' || v.rythme.type === 'une')) throw new Error('« ' + p.libelle + ' » : choisissez l’heure prévue.');
          if (x.etat === 'nonfait') throw new Error('« ' + p.libelle + ' » : rien n’était prévu, il n’y a rien à déclarer non administré.');
        }
        if (c.o.lecture.bloquant && x.etat !== 'nonfait' && aLire(st, [p], c.agent, c.maintenant, c.o).length) throw new Error('« ' + p.libelle + ' » : la prescription a changé, confirmez d’abord votre lecture (« J’ai lu »).');
        var n = norme(p.libelle);
        contenu(p, x, null, donnees[n]);
        if (x.etat !== 'nonfait') (donnees[n] = donnees[n] || []).push(ms(x.heure));
      });
      return;
    }
    if (type === 'ADMINISTRATION_DEPLACEMENT') {
      var pd = rx(d.rx, d.saisie), lp = st.parRx[pd.id] || [], prevu = dateHeure(d.prevu), vers = dateHeure(d.vers);
      if (!prevu || horaires(pd, lp, prevu, local(ms(prevu) + MIN)).indexOf(prevu) < 0) throw new Error('Aucune prise prévue à cette heure.');
      if (lp.some(function (z) { return z.prevu === prevu; })) throw new Error('Cette prise est déjà validée.');
      if (!vers) throw new Error('Indiquez la nouvelle heure.');
      if (Math.abs(ms(vers) - ms(prevu)) > JOUR) throw new Error('Une prise se déplace de 24 h au plus : au-delà, la prescription est à modifier.');
      if (vers < local(c.maintenant - H)) throw new Error('La nouvelle heure est déjà passée.');
      if (c.obligatoires.motifDeplacement && !texte(d.motif)) throw new Error('Indiquez le motif du déplacement.');
      return;
    }
    if (type === 'PRESCRIPTION_LECTURE') {
      if (!Array.isArray(d.lectures) || !d.lectures.length) throw new Error('Aucun changement à confirmer.');
      d.lectures.forEach(function (l) { var p = c.prescriptions[l && l.id]; if (!p || p.patientId !== d.patientId) throw new Error('Prescription introuvable.'); if (l.jusqua !== dernierChangement(p).le) throw new Error('« ' + p.libelle + ' » vient de changer à nouveau : relisez la prescription.'); });
      return;
    }
    var a = st.prises[d.id], q = a && c.prescriptions[a.rx];
    if (!a || !q || a.patientId !== d.patientId || d.rx !== a.rx || d.saisie !== q.saisie) throw new Error('Administration introuvable.');
    if (!c.peut(q)) throw new Error('Votre rôle ne permet pas cette action.');
    if (type === 'ADMINISTRATION_CORRECTION') {
      if (a.par !== c.agent) throw new Error('Seul l’agent qui a validé cette prise peut la corriger. Vous pouvez signaler un problème.');
      if (!texte(d.raison)) throw new Error('Indiquez la raison de la correction.');
      var y = lirePrise(Object.assign({}, d, { rx: a.rx, prevu: a.prevu }));
      if (!a.prevu && y.etat !== 'nonfait' && y.heure && !versionA(q, y.heure)) throw new Error('« ' + q.libelle + ' » : la prescription ne s’applique pas à cette heure.');
      contenu(q, y, a.id);
      return;
    }
    if (type === 'ADMINISTRATION_SIGNALEMENT') {
      if (!PROBLEMES.some(function (z) { return z.code === d.probleme; })) throw new Error('Choisissez le problème constaté.');
      if (['autre', 'annulee'].indexOf(d.probleme) >= 0 && !texte(d.precision)) throw new Error('Autre problème : précisez-le.');
      if (etatDe(a) === 'nonfait') throw new Error('Cette prise est déjà notée non administrée.');
      if (dateHeure(d.heure) > now) throw new Error('L’heure indiquée est à venir.');
    }
  }

  return { MIN: MIN, H: H, JOUR: JOUR, ETATS: ETATS, STATUTS: STATUTS, MOTIFS: MOTIFS, PROBLEMES: PROBLEMES, LECTURES: LECTURES, CHANGEMENTS: CHANGEMENTS, DEFAUT: DEFAUT, local: local, ms: ms, dateHeure: dateHeure, lib: lib, options: options, lireReglage: lireReglage, controlerReglage: controlerReglage,
    periodes: periodes, versionA: versionA, suspendueA: suspendueA, dureePoche: dureePoche, horaires: horaires, prevuPour: prevuPour, etatInitial: etatInitial, etatDe: etatDe, appliquer: appliquer, plan: plan, attendues: attendues, blocage: blocage, dernierChangement: dernierChangement, aLire: aLire, controler: controler };
});
