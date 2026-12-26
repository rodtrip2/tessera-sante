// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Documents légaux — réglages, modèles de l'établissement et destinataires (0.164.0).
 * L'administrateur règle l'établissement et les services, le cadre ses services. Un service ne garde que ce qui diffère de
 * l'établissement : un changement de l'établissement s'applique donc partout où le service n'a pas choisi autre chose.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, L = SIC.legaux, G = U.legaux;
  var portee = null, R = { ty: 'c24', mode: 'n', texte: null, cleTexte: '', champs: {}, dest: 'cdsp', nouveau: null };
  var AUTO = L.CHAMPS;

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function services() { return ((s().roles() || []).indexOf('ADMIN') >= 0 ? ['*'] : []).concat(s().mesServices()); }
  function parent() { var x = {}; if (portee !== '*' && cfg().legaux) x['*'] = cfg().legaux['*']; return L.options({ legaux: x }, portee); }
  function brut() { return (cfg().legaux || {})[portee]; }
  function egal(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  /** Modifie les réglages de la portée affichée ; une rubrique vidée est retirée. */
  async function ecrire(fn, message) {
    var x = JSON.parse(JSON.stringify(cfg().legaux || {})), v = x[portee] || {};
    fn(v); Object.keys(v).forEach(function (k) { if (v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]) && !Object.keys(v[k]).length) delete v[k]; });
    if (Object.keys(v).length) x[portee] = v; else delete x[portee];
    try { await U.enregistrerConfig([['legaux', x]]); U.toast(message || 'Réglage enregistré.'); U.rendreContenu(); } catch (e) { U.alerte(e.message); }
  }
  function poser(v, k, valeur, defaut) { if (egal(valeur, defaut)) delete v[k]; else v[k] = valeur; }
  function sous(v, k) { return v[k] = v[k] && typeof v[k] === 'object' ? v[k] : {}; }
  function coche(texte, valeur, off) { var c = h('input', { type: 'checkbox', checked: !!valeur, disabled: !!off }); return { c: c, el: h('label', { class: 'case' }, c, h('span', { text: texte })) }; }
  function liste(l, valeur, change, aria) { return h('select', { onchange: change || null, 'aria-label': aria || null }, l.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === valeur }); })); }
  function documents(filtre) { return Object.keys(L.DOCUMENTS).filter(filtre).map(function (k) { return { code: k, libelle: (L.DOCUMENTS[k].iso ? 'Isolement et contention : ' : '') + L.DOCUMENTS[k].l }; }); }

  // ------------------------------------------------------------ Réglages
  function panneauReglages() {
    var o = L.options(cfg(), portee), P = parent();
    var perim = liste([{ code: 'tout', libelle: 'Soins sans consentement, isolement et contention' }, { code: 'iso', libelle: 'Isolement et contention seulement' }], o.portee), mois = liste([{ code: 'maintien', libelle: 'la décision de maintien (après les 72 heures)' }, { code: 'admission', libelle: 'l’admission' }], o.mois);
    var avance = h('input', { type: 'number', min: 0, max: 15, value: o.avance }), delai = h('input', { type: 'number', min: 1, max: 48, value: o.sansDelai }), del = h('textarea', { rows: 3 }); del.value = o.delegataires.join('\n');
    var pref = coche('Informer le préfet des changements de forme et des sorties non accompagnées (loi du 27 juillet 2026)', o.prefet), cert = coche('Demander un certificat du psychiatre avant la saisine', o.certSaisine), dec = coche('Produire le décompte des heures avec le courrier au juge', o.decompte), un = coche('Un seul fichier PDF, pièces à la suite du courrier (sinon un fichier par pièce)', o.unPdf);
    var lignes = documents(function (k) { return true; }).map(function (d) {
      var t = L.DOCUMENTS[d.code], suivi = coche(d.libelle, !o.off[d.code]), qui = t.sig === 'med' ? liste(L.QUI, L.reglageQui(o, d.code), null, 'Qui peut signer : ' + d.libelle) : null, ou = t.sig ? liste(L.OU, L.reglageOu(o, d.code), null, 'Où signer : ' + d.libelle) : null;
      return { k: d.code, suivi: suivi, qui: qui, ou: ou, el: h('tr', {}, h('td', {}, suivi.el, h('small', { class: 'muted', text: t.delai + ' (' + t.art + ')' })), h('td', {}, qui || (t.sig ? 'Directeur ou délégataire' : t.appel ? 'Noté dans Isocont' : 'Pièce reçue')), h('td', {}, ou || '')) };
    });
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Documents légaux : réglages' }), choixPortee(),
      h('label', {}, 'Documents gérés', perim), h('small', { class: 'muted', text: 'Avec « Isolement et contention seulement », les documents des soins sans consentement sont masqués, jamais supprimés.' }),
      h('h3', { text: 'Calcul des dates' }), h('label', {}, 'Mois des certificats mensuels (demande d’un tiers, péril imminent) compté depuis', mois), h('small', { class: 'muted', text: 'Les juridictions n’ont pas toutes compté de la même façon : à faire confirmer par la direction juridique.' }),
      h('div', { class: 'grille-2' }, h('label', {}, 'Signaler une échéance (jours avant)', avance), h('label', {}, '« Sans délai » : heures proposées', delai)),
      h('h3', { text: 'Préfet' }), pref.el, h('small', { class: 'muted', text: 'Désactivé tant que l’application sur le terrain n’est pas fixée. L’admission et la levée sont dans tous les cas portées à sa connaissance. Il ne reçoit jamais de certificat pour des soins à la demande d’un tiers ou en péril imminent.' }),
      h('h3', { text: 'Envois au juge, isolement et contention' }), cert.el, dec.el, un.el,
      h('label', {}, 'Directeur et délégataires de signature (un par ligne)', del),
      h('h3', { text: 'Documents suivis et signatures' }), h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { text: 'Document' }), h('th', { text: 'Qui signe' }), h('th', { text: 'Où' }))), h('tbody', {}, lignes.map(function (x) { return x.el; })))),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var a = Number(avance.value), d = Number(delai.value);
        if (avance.value === '' || !Number.isInteger(a) || a < 0 || a > 15) return U.alerte('Le signalement va de 0 à 15 jours.');
        if (!Number.isInteger(d) || d < 1 || d > 48) return U.alerte('Le délai « sans délai » va de 1 à 48 heures.');
        ecrire(function (v) {
          poser(v, 'portee', perim.value, P.portee); poser(v, 'mois', mois.value, P.mois); poser(v, 'avance', a, P.avance); poser(v, 'sansDelai', d, P.sansDelai); poser(v, 'prefet', pref.c.checked, P.prefet); poser(v, 'certSaisine', cert.c.checked, P.certSaisine); poser(v, 'decompte', dec.c.checked, P.decompte); poser(v, 'unPdf', un.c.checked, P.unPdf);
          poser(v, 'delegataires', del.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), P.delegataires);
          lignes.forEach(function (x) { poser(sous(v, 'off'), x.k, !x.suivi.c.checked, !!P.off[x.k]); if (x.qui) poser(sous(v, 'qui'), x.k, x.qui.value, L.reglageQui(P, x.k)); if (x.ou) poser(sous(v, 'ou'), x.k, x.ou.value, L.reglageOu(P, x.k)); });
        });
      } }, 'Enregistrer'), brut() ? h('button', { class: 'btn', type: 'button', onclick: async function () { if (await U.confirmer(portee === '*' ? 'Reprendre les réglages proposés, modèles et destinataires compris ?' : 'Revenir aux réglages de l’établissement, modèles et destinataires compris ?')) ecrire(function (v) { Object.keys(v).forEach(function (k) { delete v[k]; }); }); } }, portee === '*' ? 'Reprendre les réglages proposés' : 'Revenir aux réglages de l’établissement') : null));
  }
  function choixPortee() {
    return h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { portee = e.target.value; R.texte = null; R.nouveau = null; U.rendreContenu(); } }, services().map(function (x) { return h('option', { value: x, text: x === '*' ? 'Tout l’établissement' : U.libService(x), selected: x === portee }); })));
  }

  // ------------------------------------------------------------ Modèles : texte à champs, importé de Word ou écrit ici
  var EXEMPLE = { 'Nom': 'EXEMPLE (fictif)', 'Prénom': 'Camille', 'Date de naissance': '12/05/1990', 'IPP': '000000', 'Mode de soins': 'Demande d’un tiers', 'Date et heure d’admission': '18/12/2026 à 10 h 15', 'Référence': 'REF-0001 (fictif)', 'Date de l’examen': '19/12/2026 à 9 h 30', 'Signataire': 'Dr Exemple (fictif), psychiatre', 'Destinataire': 'Destinataire (fictif)', 'Adresse du destinataire': '1 rue de l’Exemple (fictif)', 'Type de mesure': 'isolement', 'Début de la mesure': '23/12/2026 à 20 h', 'Échéance': '25/12/2026 à 20 h' };
  function champsReglage(o) { return Object.assign({}, o, { champs: Object.assign({}, o.champs, R.champs) }); }
  function panneauModeles() {
    var o = L.options(cfg(), portee), cle = portee + '|' + R.ty, t = L.DOCUMENTS[R.ty], propre = !!o.modeles[R.ty];
    if (R.cleTexte !== cle || R.texte === null) { R.cleTexte = cle; R.texte = L.modele(o, R.ty); R.champs = {}; }
    var zone = h('textarea', { rows: 18, maxlength: 20000, class: 'lg-modele' }), apercu = h('div', { class: 'lg-apercu' }), trouves = h('div', { class: 'pile' }), fichier = h('input', { type: 'file', accept: '.docx', 'aria-label': 'Modèle Word à importer' });
    zone.value = R.texte;
    function nature(n) { return L.nature(champsReglage(o), R.ty, n); }
    function inserer(n) { var a = zone.selectionStart, b = zone.selectionEnd, x = '{{' + n + '}}'; zone.value = zone.value.slice(0, a) + x + zone.value.slice(b); zone.focus(); zone.selectionStart = zone.selectionEnd = a + x.length; maj(); }
    function maj() {
      R.texte = zone.value;
      var v = {}; Object.keys(EXEMPLE).forEach(function (k) { v[SIC.remplissage.cle(k)] = EXEMPLE[k]; }); v[SIC.remplissage.cle('Établissement')] = U.etablissement(); v[SIC.remplissage.cle('Date du jour')] = L.fr(Date.now());
      apercu.replaceChildren(h('div', { class: 'lg-papier' }, G.lignes(L.fusion(R.texte, v))));
      var l = L.champsDe(R.texte), inc = l.filter(function (n) { return !nature(n); });
      trouves.replaceChildren(...[inc.length ? h('p', { class: 'alerte', text: inc.length + (inc.length > 1 ? ' champs non reconnus' : ' champ non reconnu') + ' : indiquez à quoi ' + (inc.length > 1 ? 'ils correspondent' : 'il correspond') + '.' }) : null].concat(l.map(function (n) {
        var k = nature(n), lib = { auto: 'Rempli tout seul', med: 'Rempli par le médecin', medetab: 'Rempli par le médecin', sec: 'Rempli par le secrétariat' }[k];
        return h('div', { class: 'lg-ligne', 'data-champ': n }, h('b', { class: 'lg-quoi', text: n }), k ? h('span', { class: 'badge ' + (k === 'auto' ? 'ok' : 'iso'), text: lib }) : h('select', { 'aria-label': 'Correspondance du champ ' + n, onchange: function (e) {
          var c = e.target.value; if (!c) return;
          if (c === '+sec' || c === '+med') R.champs[n] = c.slice(1); else zone.value = zone.value.split(/(\{\{[^{}\n]*\}\})/).map(function (x) { return /^\{\{/.test(x) && x.slice(2, -2).trim() === n ? '{{' + c + '}}' : x; }).join('');
          maj();
        } }, [h('option', { value: '', text: 'À rattacher…' }), h('option', { value: '+sec', text: 'Champ rempli par le secrétariat' }), t.sig === 'med' ? h('option', { value: '+med', text: 'Rubrique remplie par le médecin' }) : null].concat((t.tx || []).concat(AUTO).map(function (y) { return h('option', { value: y, text: y }); }))));
      })).filter(Boolean));
    }
    zone.addEventListener('input', maj); maj();
    fichier.addEventListener('change', async function () {
      var f = fichier.files && fichier.files[0]; if (!f) return;
      try { var r = await SIC.documentsImport.importer(f.name, new Uint8Array(await f.arrayBuffer())), x = L.depuisWord(r.contenu); if (!x) throw new Error('Ce fichier ne contient pas de texte.'); zone.value = x; maj(); U.toast('Texte repris. Vérifiez les champs, puis enregistrez.'); } catch (e) { U.alerte(e.message); }
    });
    function boutons(l) { return h('div', { class: 'rx-actions' }, l.map(function (n) { return h('button', { class: 'btn petit', type: 'button', onclick: function () { inserer(n); } }, n); })); }
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Documents légaux : modèles' }), choixPortee(),
      h('label', {}, 'Document', liste(documents(function (k) { return !!L.DOCUMENTS[k].sig; }), R.ty, async function (e) { var ty = e.target.value; if (R.texte !== L.modele(o, R.ty) && !await U.confirmer('Changer de document sans enregistrer ce modèle ?')) { e.target.value = R.ty; return; } R.ty = ty; R.texte = null; U.rendreContenu(); })),
      h('p', {}, h('span', { class: 'badge ' + (propre ? 'ok' : ''), text: propre ? 'Modèle de l’établissement ou du service' : 'Modèle fourni par Tessera' })),
      h('label', {}, 'Reprendre un modèle Word (.docx)', fichier), h('small', { class: 'muted', text: 'Le texte et les champs de publipostage sont repris ; la mise en page vient du papier à en-tête réglé pour le décompte des heures. Le fichier est lu sur ce poste et n’est pas gardé. N’importez jamais un document déjà rempli pour un patient.' }),
      h('div', { class: 'lg-page' }, h('div', { class: 'pile' }, h('label', {}, 'Texte du modèle', zone), h('small', { class: 'muted', text: 'Une ligne qui commence par « # » est un titre, par « ## » un intertitre.' }),
        h('details', {}, h('summary', { text: 'Insérer un champ' }), h('p', { text: 'Rempli tout seul' }), boutons(AUTO), (t.tx || []).length ? [h('p', { text: 'Rempli par le médecin' }), boutons(t.tx)] : null, Object.keys(o.champs).length ? [h('p', { text: 'Champs de l’établissement' }), boutons(Object.keys(o.champs))] : null), h('h3', { text: 'Champs trouvés dans le modèle' }), trouves),
        h('div', { class: 'lg-colonne' }, h('b', { text: 'Aperçu avec un exemple fictif' }), apercu)),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var l = L.champsDe(R.texte), inc = l.filter(function (n) { return !nature(n); }), manque = (t.tx || []).filter(function (n) { return !l.some(function (x) { return SIC.remplissage.cle(x) === SIC.remplissage.cle(n); }); }), ty = R.ty, texte = R.texte, nv = Object.assign({}, R.champs);
        if (!texte.trim()) return U.alerte('Le modèle est vide.');
        if (inc.length) return U.alerte('Rattachez d’abord : ' + inc.join(', ') + '.');
        if (t.sig === 'dir' && l.some(function (n) { return nature(n) === 'medetab'; })) return U.alerte('Une décision du directeur ne contient pas de rubrique médicale : elle peut partir chez le préfet ou un tiers.');
        (manque.length ? U.confirmer('Rubriques attendues par les textes et absentes de ce modèle : ' + manque.join(', ') + '. Enregistrer quand même ?') : Promise.resolve(true)).then(function (ok) {
          if (!ok) return; R.texte = null;
          ecrire(function (v) { poser(sous(v, 'modeles'), ty, texte, L.modele(parent(), ty)); Object.keys(nv).forEach(function (n) { if (l.indexOf(n) >= 0) sous(v, 'champs')[n] = nv[n]; }); }, 'Modèle enregistré.');
        });
      } }, 'Enregistrer le modèle'), brut() && brut().modeles && brut().modeles[R.ty] ? h('button', { class: 'btn', type: 'button', onclick: async function () { if (!await U.confirmer('Abandonner ce modèle ?')) return; var ty = R.ty; R.texte = null; ecrire(function (v) { delete v.modeles[ty]; }); } }, portee === '*' ? 'Revenir au modèle fourni' : 'Revenir au modèle de l’établissement') : null));
  }

  // ------------------------------------------------------------ Destinataires : carnet, et qui reçoit quoi
  function panneauDestinataires() {
    var o = L.options(cfg(), portee), P = parent(), ids = Object.keys(o.destinataires); if (!R.nouveau && ids.indexOf(R.dest) < 0) R.dest = ids[0];
    var d = R.nouveau ? { l: '', svc: '', adr: '', mail: '', moyen: 'Courrier' } : o.destinataires[R.dest], id = R.nouveau || R.dest, fourni = !!L.FOURNIS[id];
    function champ(k, max) { return h('input', { type: 'text', maxlength: max, value: d[k] }); }
    var nom = champ('l', 120), svc = champ('svc', 160), adr = h('textarea', { rows: 3, maxlength: 400 }), mail = champ('mail', 160), moyen = liste(L.MOYENS.map(function (x) { return { code: x, libelle: x }; }), d.moyen); adr.value = d.adr;
    var s0 = R.mode === 's', cle = R.ty2 + '|' + R.mode, recus = L.destinataires(o, R.ty2, s0 ? 'SDRE' : 'SDT'), prop = L.proposes(o, R.ty2, s0);
    var cases = ids.map(function (k) { var non = L.interdit(o, R.ty2, s0, k), c = coche(o.destinataires[k].l, recus.indexOf(k) >= 0, !!non); return { k: k, c: c.c, el: h('li', { class: 'lg-ligne', 'data-recoit': k }, h('div', { class: 'lg-quoi' }, c.el), non ? h('span', { class: 'badge bad', text: non === 'secret' ? 'Interdit : secret médical' : 'Réglage du préfet désactivé' }) : prop.indexOf(k) >= 0 ? h('span', { class: 'badge', text: 'Proposé d’après les textes' }) : null) }; });
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Documents légaux : destinataires' }), choixPortee(),
      h('div', { class: 'grille-2' }, h('label', {}, 'Destinataire', h('select', { onchange: function (e) { if (e.target.value === '+') { R.nouveau = 'r' + SIC.crypto.hex(SIC.crypto.aleatoire(5)); } else { R.nouveau = null; R.dest = e.target.value; } U.rendreContenu(); } }, ids.map(function (k) { return h('option', { value: k, text: o.destinataires[k].l, selected: !R.nouveau && k === R.dest }); }), h('option', { value: '+', text: '+ Ajouter un destinataire', selected: !!R.nouveau }))), h('label', {}, 'Moyen d’envoi habituel', moyen)),
      h('div', { class: 'grille-2' }, h('label', {}, 'Nom', nom), h('label', {}, 'Service ou personne', svc)), h('label', {}, 'Adresse postale', adr), h('label', {}, 'Adresse de messagerie', mail),
      id === 'tiers' ? h('small', { class: 'muted', text: 'Le nom et les coordonnées de la personne se saisissent pour chaque patient, dans « Renseigner la mesure ».' }) : null,
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () {
        var x = { l: nom.value.trim(), svc: svc.value.trim(), adr: adr.value.trim(), mail: mail.value.trim(), moyen: moyen.value }; if (!x.l) return U.alerte('Indiquez le nom du destinataire.');
        R.nouveau = null; R.dest = id; ecrire(function (v) { poser(sous(v, 'destinataires'), id, x, P.destinataires[id]); }, 'Destinataire enregistré.');
      } }, 'Enregistrer le destinataire'), !R.nouveau && brut() && brut().destinataires && brut().destinataires[id] ? h('button', { class: 'btn' + (fourni || P.destinataires[id] ? '' : ' danger'), type: 'button', onclick: async function () { if (!await U.confirmer(P.destinataires[id] ? 'Reprendre les coordonnées d’origine ?' : 'Supprimer ce destinataire ? Les envois déjà notés gardent son nom.')) return; ecrire(function (v) { delete v.destinataires[id]; }); } }, P.destinataires[id] ? 'Reprendre l’original' : 'Supprimer') : null),
      h('h3', { text: 'Qui reçoit quoi' }), h('div', { class: 'grille-2' }, h('label', {}, 'Document', liste(documents(function (k) { return !!L.DOCUMENTS[k].sig; }), R.ty2, function (e) { R.ty2 = e.target.value; U.rendreContenu(); })), h('label', {}, 'Mode de soins', liste([{ code: 'n', libelle: 'Demande d’un tiers, péril imminent' }, { code: 's', libelle: 'Décision du préfet' }], R.mode, function (e) { R.mode = e.target.value; U.rendreContenu(); }))),
      h('ul', { class: 'lg-liste' }, cases.map(function (x) { return x.el; })),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: function () { var l = cases.filter(function (x) { return x.c.checked; }).map(function (x) { return x.k; }); ecrire(function (v) { sous(v, 'envois')[cle] = l; }, 'Destinataires enregistrés.'); } }, 'Enregistrer qui reçoit ce document'), brut() && brut().envois && brut().envois[cle] ? h('button', { class: 'btn', type: 'button', onclick: function () { ecrire(function (v) { delete v.envois[cle]; }); } }, 'Rétablir les destinataires proposés') : null));
  }
  R.ty2 = 'c24';
  G.panneaux = function () {
    var svs = services(); if (svs.indexOf(portee) < 0) { portee = svs[0]; R.texte = null; }
    if (!portee) return [h('section', { class: 'panneau' }, h('h2', { text: 'Documents légaux' }), h('p', { class: 'muted', text: 'Aucun service.' }))];
    return [panneauReglages(), panneauModeles(), panneauDestinataires()];
  };
})();
