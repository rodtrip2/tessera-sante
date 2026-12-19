// SPDX-License-Identifier: EUPL-1.2
// Cadre isolé des modules (0.121.0) : messages acceptés du cadre, permissions imposées, incidents classés, module
// d'exemple réduit à des données puis tenu par le socle (mandataire, aucune fonction du module dans la page). npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.self = globalThis;
const SIC = globalThis.SIC = { VERSION: /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'version.js'), 'utf8'))[1] };
SIC.rules = require('../app/js/rules.js');
SIC.noyauJournal = require('../app/js/noyau-journal.js');
SIC.droits = require('../app/js/droits.js');
SIC.model = require('../app/js/model.js');
SIC.permissions = require('../app/js/permissions.js');
SIC.modules = require('../app/js/modules.js');
SIC.validations = require('../app/js/validations.js');
const CI = require('../app/js/cadres-isoles.js');
const fiche = require('../exemples/module-pharmacie/module.json');
const pharmacie = require('../exemples/module-pharmacie/module-pharmacie.js').contrat;

test('Messages du cadre : seuls les messages connus, bien formés, sont lus', () => {
  assert.equal(CI.lireMessage(null), null);
  assert.equal(CI.lireMessage('texte'), null);
  assert.equal(CI.lireMessage({ type: 'inconnu' }), null);
  assert.equal(CI.lireMessage({ type: 'appel', n: 0, op: 'toast' }), null);
  assert.deepEqual(CI.lireMessage({ type: 'hauteur', px: 1e9 }), { type: 'hauteur', px: 20000 });
  assert.deepEqual(CI.lireMessage({ type: 'pastille', n: 'x' }), { type: 'pastille', n: 0 });
  const inf = CI.lireMessage({ type: 'informations', liste: [{ id: 1, titre: 'T', detail: 'D', ouvrir: 'code' }, 'x'] });
  assert.deepEqual(inf.liste, [{ id: '1', titre: 'T', detail: 'D' }]);
  assert.equal(CI.lireMessage({ type: 'appel', n: 3, op: 'enregistrer', args: [1, 2, 3, 4, 5, 6, 7, 8] }).args.length, 6);
});

test('Incidents : connexion ou chargement extérieur = grave (suspension) ; règle non respectée = signalée seulement', () => {
  for (const d of ['connect-src', 'img-src', 'frame-src', 'form-action', 'worker-src', 'font-src', 'media-src']) assert.equal(CI.classerViolation(d, 'https://exemple.invalid/x').grave, true, d);
  assert.deepEqual(CI.classerViolation('script-src-elem', 'https://exemple.invalid/x.js').nature, 'reseau');
  assert.equal(CI.classerViolation('require-trusted-types-for', 'trusted-types-sink').grave, false);
  assert.equal(CI.classerViolation('script-src', 'eval').grave, false);
  assert.equal(CI.lireMessage({ type: 'incident', incident: { directive: 'connect-src', uri: 'https://exemple.invalid' } }).incident.grave, true);
  assert.equal(CI.lireMessage({ type: 'incident', incident: { nature: 'fenetre', detail: 'window.open' } }).incident.grave, true);
  assert.equal(CI.lireMessage({ type: 'incident', incident: { nature: 'erreur', detail: 'SecurityError' } }).incident.grave, false);
  assert.equal(CI.incident('nimporte', 'x').nature, 'erreur');
});

test('Demandes du cadre : permission exigée, types du module seulement, données JSON bornées', () => {
  const ctx = (perms) => ({ types: ['PHARMACIE_COMMANDE'], permis: (p) => perms.includes(p) });
  assert.equal(CI.controlerAppel({ op: 'fetch', args: [] }, ctx([])).incident.nature, 'permission');
  assert.match(CI.controlerAppel({ op: 'exporter', args: ['a.csv', 'x'] }, ctx([])).incident.detail, /exporter/);
  assert.deepEqual(CI.controlerAppel({ op: 'exporter', args: ['a/b.csv', 'x;y'] }, ctx(['exporter'])).args, ['a_b.csv', 'x;y']);
  assert.match(CI.controlerAppel({ op: 'exporter', args: ['a.exe', 'x'] }, ctx(['exporter'])).erreur, /\.csv/);
  assert.match(CI.controlerAppel({ op: 'enregistrer', args: ['CONFIG', {}] }, ctx([])).incident.detail, /étranger/);
  assert.match(CI.controlerAppel({ op: 'enregistrer', args: ['ANNULATION', {}] }, ctx([])).incident.detail, /étranger/);
  const ok = CI.controlerAppel({ op: 'enregistrer', args: ['PHARMACIE_COMMANDE', { id: 'PH1', service: 'U1' }] }, ctx([]));
  assert.deepEqual(ok, { ok: true, args: ['PHARMACIE_COMMANDE', { id: 'PH1', service: 'U1' }] });
  assert.match(CI.controlerAppel({ op: 'enregistrer', args: ['PHARMACIE_COMMANDE', 'x'] }, ctx([])).erreur, /objet/);
  assert.match(CI.controlerAppel({ op: 'enregistrer', args: ['PHARMACIE_COMMANDE', { t: 'x'.repeat(CI.MAX_DONNEE) }] }, ctx([])).erreur, /volumineuse/);
  assert.throws(() => CI.donneeSure({ f: () => 1, a: 1n }), /transmissible/);
  assert.deepEqual(CI.donneeSure({ f: () => 1, a: 1 }), { a: 1 }, 'fonctions écartées : JSON pur');
});

test('Module d’exemple réduit à des données, conforme à sa fiche, tenu par le socle sans aucune de ses fonctions', () => {
  const d = JSON.parse(JSON.stringify(CI.descripteur(pharmacie, Object.keys(SIC.model.ROLES))));
  assert.deepEqual(d.types, ['PHARMACIE_COMMANDE', 'PHARMACIE_LIVRAISON', 'PHARMACIE_ANNULATION']);
  assert.deepEqual(d.droitsParRole.SECRETAIRE, ['PHARMACIE_LIVRAISON']);
  assert.deepEqual(d.droitsParRole.AS, []);
  assert.deepEqual(CI.verifierDescripteur(d, fiche, SIC.permissions), []);
  assert.match(CI.verifierDescripteur(Object.assign({}, d, { version: '9.0.0' }), fiche, SIC.permissions).join(), /fiche approuvée/);
  assert.match(CI.verifierDescripteur(Object.assign({}, d, { cles: true }), fiche, SIC.permissions).join(), /clés propres/);
  assert.match(CI.verifierDescripteur(Object.assign({}, d, { id: 'autre' }), fiche, SIC.permissions).join(), /identifiant/);
  // Mandataire déclaré dans un registre neuf : droits par rôle, services visés lus dans les saisies, état = saisies
  const r = SIC.modules.nouveau();
  const copie = { 'pharmacie.enAttente': { U1: [{ id: 'PH1', service: 'U1' }], '*': [{ id: 'PH1', service: 'U1' }, { id: 'PH2', service: 'U2' }] } };
  const jeu = [{ at: '2026-12-01T10:00:00Z', type: 'PHARMACIE_COMMANDE', data: { id: 'F1' } }, { at: 'x', type: 'PHARMACIE_COMMANDE', data: {} }, { at: '2026-12-01T10:00:00Z', type: 'CONFIG', data: { cle: 'services' } }];
  const c = r.declarer(CI.contratMandataire(d, { Droits: SIC.droits, M: SIC.model, fourni: (nom, o) => CI.valeurFournie(copie, nom, o), formation: () => CI.saisiesFormation(jeu, d.types) }));
  assert.equal(c.isole, true);
  assert.equal(c.droits.peut(['IDE'], 'PHARMACIE_COMMANDE', {}), true);
  assert.equal(c.droits.peut(['AS'], 'PHARMACIE_COMMANDE', {}), false);
  assert.deepEqual(c.saisies.cibles({}, { type: 'PHARMACIE_COMMANDE', data: { service: 'U1' } }), ['U1']);
  assert.deepEqual(c.saisies.cibles({}, { type: 'PHARMACIE_COMMANDE', data: {} }), []);
  const evts = [{ id: 'a', type: 'PHARMACIE_COMMANDE', data: {} }, { id: 'b', type: 'AUTRE', data: {} }, { id: 'c', type: 'ANNULATION', data: { cible: 'a' } }];
  assert.deepEqual(c.saisies.reduire(evts).evts.map((e) => e.id), ['a', 'c']);
  // Données fournies (0.122.0) : copie calculée par le cadre, celle du service demandé, sinon de tous ses services
  assert.deepEqual(c.fournitures.map((f) => [f.nom, f.version, f.niveau]), [['pharmacie.enAttente', 1, 'ordinaire']]);
  assert.deepEqual(r.lire('pharmacie.enAttente', { evts: [] }, { service: 'U1' }).map((x) => x.id), ['PH1']);
  assert.deepEqual(r.lire('pharmacie.enAttente', { evts: [] }, { service: '*' }).map((x) => x.id), ['PH1', 'PH2']);
  assert.deepEqual(r.lire('pharmacie.enAttente', { evts: [] }, { service: 'U9' }).map((x) => x.id), ['PH1', 'PH2']);
  assert.equal(CI.valeurFournie(copie, 'autre.donnee', {}), null);
  // Jeu de formation : seulement les saisies du module, datées
  assert.deepEqual(c.formation.generer({}).map((e) => e.data.id), ['F1']);
  assert.equal(c.conservation.duree.libelle, 'Commandes de pharmacie');
  // Aucune fonction venant du module : toutes celles du mandataire sont celles du socle
  const src = CI.contratMandataire.toString();
  assert.ok(!JSON.stringify(d).includes('function'));
  assert.ok(src.includes('dep.Droits.creer'));
});

test('Réglages, données fournies et droit d’accès d’un module isolé : contrôles du socle', () => {
  const ctx = (admin) => ({ id: 'pharmacie', types: ['PHARMACIE_COMMANDE'], reglages: ['pharmacieDelaiJours', 'services'], admin, permis: () => true });
  assert.deepEqual(CI.controlerAppel({ op: 'reglage', args: ['pharmacieDelaiJours', 5] }, ctx(true)).args, ['pharmacieDelaiJours', 5]);
  assert.equal(CI.controlerAppel({ op: 'reglage', args: ['pharmacieDelaiJours', 5] }, ctx(false)).incident.nature, 'permission', 'administrateur seulement');
  assert.equal(CI.controlerAppel({ op: 'reglage', args: ['services', []] }, ctx(true)).incident.nature, 'permission', 'réglage du socle refusé même s’il est déclaré');
  assert.equal(CI.controlerAppel({ op: 'reglage', args: ['pharmacieAutre', 1] }, ctx(true)).incident.nature, 'permission', 'réglage non déclaré');
  assert.equal(CI.prefixeReglages('bloc-op'), 'blocOp');
  const d = { id: 'pharmacie', contrat: 3, types: ['PHARMACIE_X'], droitsParRole: {}, acces: [], onglets: [{ code: 'a', libelle: 'A' }], reglages: { services: [] }, fournitures: [{ nom: 'equipe.referents', version: 1 }] };
  const err = CI.verifierDescripteur(d, null, null).join(' ; ');
  assert.match(err, /réglage « services »/);
  assert.match(err, /donnée fournie « equipe\.referents »/);
  assert.deepEqual(CI.lireMessage({ type: 'resultat', n: 2, ok: true, valeur: [1] }), { type: 'resultat', n: 2, ok: true, valeur: [1], erreur: '' });
  assert.equal(CI.lireMessage({ type: 'fournitures', valeurs: { a: 'x'.repeat(5 * CI.MAX_DONNEE) } }).type, 'incident', 'copie trop volumineuse : incident');
  const l = CI.lignesDroitAcces([{ libelle: 'Commande', cellules: ['1', 2, null], entete: ['A', 'B', 'C'], motif: 'tiers' }, 'x', { libelle: 'B', cellules: 'non', motif: 'autre' }]);
  assert.deepEqual(l, [{ libelle: 'Commande', cellules: ['1', '2', ''], entete: ['A', 'B', 'C'], motif: 'tiers' }, { libelle: 'B', cellules: [], entete: null, motif: '' }]);
});

test('Clés propres d’un module isolé : une clé par service, déclarée sans code, développée par le socle (0.123.0)', () => {
  const ROLES = Object.keys(SIC.model.ROLES);
  const d0 = JSON.parse(JSON.stringify(CI.descripteur(pharmacie, ROLES)));
  const decl = Object.assign({}, d0, { cles: { par: 'service', prefixe: 'ph-' }, permissions: d0.permissions.concat([{ id: 'cles-propres', raison: 'Une clé par service.', obligatoire: true }]) });
  assert.deepEqual(CI.verifierDescripteur(decl, null, null).filter((e) => /clé/.test(e)), []);
  assert.match(CI.verifierDescripteur(Object.assign({}, decl, { permissions: d0.permissions }), null, null).join(), /cles-propres/);
  assert.match(CI.verifierDescripteur(Object.assign({}, decl, { cles: true }), null, null).join(), /une clé par service/);
  const r = SIC.modules.nouveau();
  const c = r.declarer(CI.contratMandataire(decl, { Droits: SIC.droits, M: SIC.model }));
  assert.deepEqual(c.cles.prefixes, ['ph-']);
  assert.deepEqual(c.cles.declaration, { par: 'service', prefixe: 'ph-' });
  const config = { services: [{ code: 'U1' }, { code: 'U2' }, { code: '../x' }] };
  assert.deepEqual(c.cles.noms(config, [], true), ['ph-s.U1', 'ph-s.U2'], 'une clé par service (code sûr), même là où le module est arrêté');
  assert.deepEqual(c.cles.noms(config, [], false), []);
  assert.equal(c.cles.remise('ph-s.U1', { services: ['U1'] }, config, true), true);
  assert.equal(c.cles.remise('ph-s.U1', { services: ['U2'] }, config, true), false, 'agent d’un autre service');
  assert.equal(c.cles.remise('ph-s.U1', { services: ['U1'] }, config, false), false, 'sans droit au module');
  assert.equal(c.cles.remise('ph-s.U1', { roles: ['DIRECTEUR_SOINS'], services: [] }, config, true), true, 'rôle qui voit tous les services (directeur des soins)');
  assert.equal(c.cles.journal('PHARMACIE_COMMANDE', { service: 'U2' }), 'ph-s.U2');
  assert.equal(c.cles.journal('PHARMACIE_COMMANDE', {}), null, 'sans service : journal du module');
  // Le descripteur calculé dans le cadre renvoie la déclaration d'origine, pas les fonctions développées
  assert.deepEqual(CI.descripteur(c, ROLES).cles, { par: 'service', prefixe: 'ph-' });
  assert.throws(() => SIC.modules.nouveau().declarer(Object.assign({}, CI.contratMandataire(decl, { Droits: SIC.droits, M: SIC.model }), { cles: { par: 'agent', prefixe: 'ph-' } })), /par: 'service'/);
});

test('Suspension : un incident grave depuis l’approbation ou la réactivation bloque le module', () => {
  const ev = (at, grave, module) => ({ type: 'INCIDENT_MODULE', at, data: { module: module || 'pharmacie', nature: grave ? 'reseau' : 'regle', grave } });
  const evts = [ev('2026-12-19T10:00:00Z', true), ev('2026-12-19T11:00:00Z', false), ev('2026-12-19T12:00:00Z', true, 'autre')];
  assert.equal(CI.incidentBloquant(evts, 'pharmacie', '2026-12-19T09:00:00Z').at, '2026-12-19T10:00:00Z');
  assert.equal(CI.incidentBloquant(evts, 'pharmacie', '2026-12-19T10:30:00Z'), null, 'réactivé après l’incident');
  assert.equal(CI.incidentsDe(evts, 'pharmacie').length, 2);
});

test('Page du cadre : règle de sécurité sans connexion, sentinelle avant tout, code du module seulement en « blob: »', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'cadre-module.html'), 'utf8');
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  for (const d of ["default-src 'none'", "connect-src 'none'", "frame-src 'none'", "worker-src 'none'", "form-action 'none'", "require-trusted-types-for 'script'", 'trusted-types tessera-cadre']) assert.ok(csp.includes(d), d);
  assert.ok(!/https?:/.test(csp));
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(scripts[0], 'js/cadre/sentinelle.js', 'surveillance chargée la première');
  assert.equal(scripts[scripts.length - 1], 'js/cadre/hote.js');
  const index = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(index.includes("frame-src 'self' file:"), 'Tessera n’accepte de cadre que de son propre site');
  // L'hôte n'autorise comme script que les adresses « blob: » qu'il a créées pour le code approuvé
  const hote = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'cadre', 'hote.js'), 'utf8');
  assert.match(hote, /createScriptURL: function \(u\) \{ if \(!permis\[u\]\)/);
  // Le cadre est lancé sans « allow-same-origin » (origine distincte de Tessera)
  const ui = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'ui-cadres-isoles.js'), 'utf8');
  assert.match(ui, /sandbox: 'allow-scripts'/);
  assert.ok(!/'[^'\n]*allow-same-origin[^'\n]*'/.test(ui), 'jamais « allow-same-origin » dans le code');
});
