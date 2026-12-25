// SPDX-License-Identifier: EUPL-1.2
// Travail à plusieurs postes sans réseau : règle « un patient, un poste », dossier relais, clé navette (0.144.0). Données fictives ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

class Fichier {
  constructor(name) { this.name = name; this.kind = 'file'; this.data = new Uint8Array(); this.modifie = 0; }
  async getFile() { const d = this.data; return { size: d.length, lastModified: this.modifie, arrayBuffer: async () => d.slice().buffer }; }
  async createWritable() { let tampon; return { write: async (o) => { tampon = new Uint8Array(o); }, close: async () => { this.data = tampon; this.modifie = Date.now() + (Fichier.horloge = (Fichier.horloge || 0) + 1); } }; }
}
class Repertoire {
  constructor(name) { this.name = name; this.kind = 'directory'; this.e = new Map(); }
  async getDirectoryHandle(n, o) { return this.obtenir(n, o, Repertoire); }
  async getFileHandle(n, o) { return this.obtenir(n, o, Fichier); }
  obtenir(n, o, Type) {
    if (!this.e.has(n)) { if (!(o && o.create)) throw Object.assign(new Error('introuvable'), { name: 'NotFoundError' }); this.e.set(n, new Type(n)); }
    return this.e.get(n);
  }
  async *values() { for (const v of [...this.e.values()]) yield v; }
  async *keys() { for (const k of [...this.e.keys()]) yield k; }
  async removeEntry(n) { if (!this.e.has(n)) throw Object.assign(new Error('introuvable'), { name: 'NotFoundError' }); this.e.delete(n); }
  async isSameEntry(o) { return o === this; }
}
function fichiers(rep, pref = '', res = []) {
  for (const [n, x] of rep.e) { if (x.kind === 'directory') fichiers(x, pref + n + '/', res); else res.push(pref + n); }
  return res;
}
async function poser(rep, chemin, texte) {
  const p = chemin.split('/'); let d = rep;
  for (const n of p.slice(0, -1)) d = await d.getDirectoryHandle(n, { create: true });
  const w = await (await d.getFileHandle(p[p.length - 1], { create: true })).createWritable(); await w.write(new TextEncoder().encode(texte)); await w.close();
}
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js'); require('../app/js/module-patients.js');
const S = require('../app/js/module-secours.js'), PO = require('../app/js/postes-service.js');
SIC.comptes = require('../app/js/comptes.js'); SIC.trousseau = require('../app/js/trousseau.js');
require('../app/js/store.js'); require('../app/js/session.js');
const { Dossier, Session } = SIC;

const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const CFG = { validations: { etats: { 'secours-dpi': ETAT } }, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }], secours: { postes: { U1: { actif: true } } } };
let n = 0;
const ev = (h, type, data, by) => ({ v: 1, id: 'e' + (++n), at: new Date('2026-12-24T' + h).toISOString(), by: by || 'ide', type, data: Object.assign({ service: 'U1' }, data) });
const poste = (id, o) => ev('01:00', 'SECOURS_POSTE', Object.assign({ poste: id, etat: 'ajoute', libelle: 'Poste ' + id }, o));
const attr = (h, p, avant, o) => ev(h, 'SECOURS_ATTRIBUTION', Object.assign({ poste: p, patients: [{ id: 'P1', avant }] }, o));
const INCIDENT = ev('02:00', 'SECOURS_ACTIVATION', { id: 'I1', motif: 'Panne du réseau', debut: '2026-12-24T02:00' });
const essai = (evts, type, d, roles, config) => S.controler(type, Object.assign({ service: 'U1' }, d), { compte: { id: 'x', roles: roles || ['IDE'], services: ['U1'] }, etat: S.reduire(evts), config: config || CFG });
const deux = () => [poste('PA01'), poste('PB02')];

test('Désactivé par défaut ; réglages de l’établissement puis du service, bornés', () => {
  assert.deepEqual(PO.options({}, 'U1'), { actif: false, regle: 'traitements', alerte: 30, motif: true, verification: true, nouveau: true, ecart: true, motifEcart: true });
  const c = { secours: { postes: { '*': { actif: true, alerte: 60 }, U2: { actif: false, regle: 'tout', alerte: 2, motif: false } } } };
  assert.deepEqual(PO.options(c, 'U1'), { actif: true, regle: 'traitements', alerte: 60, motif: true, verification: true, nouveau: true, ecart: true, motifEcart: true });
  assert.deepEqual(PO.options(c, 'U2'), { actif: false, regle: 'tout', alerte: 30, motif: false, verification: true, nouveau: true, ecart: true, motifEcart: true });
  assert.throws(() => essai([], 'SECOURS_POSTE', { poste: 'PA01', etat: 'ajoute', libelle: 'A' }, null, Object.assign({}, CFG, { secours: {} })), /désactivé/);
});

test('La règle s’applique sans réseau, ou pendant un incident dès qu’un patient est réparti ; jamais avec un seul poste', () => {
  const ap = (evts, o) => PO.applicable(S.reduire(evts), CFG, Object.assign({ service: 'U1', poste: 'PA01', local: false, incident: null }, o));
  assert.equal(ap(deux()), false);
  assert.equal(ap(deux(), { local: true }), true);
  assert.equal(ap([poste('PA01')], { local: true }), false);
  const inc = S.enCours(S.reduire([INCIDENT]), 'U1');
  assert.equal(ap([...deux(), INCIDENT], { incident: inc }), false);
  assert.equal(ap([...deux(), attr('01:30', 'PA01', ''), INCIDENT], { incident: inc }), false, 'répartition d’avant l’incident');
  assert.equal(ap([...deux(), INCIDENT, attr('02:30', 'PA01', '')], { incident: inc }), true);
  assert.equal(PO.applicable(null, CFG, { service: 'U1', local: true }), false);
});

test('Un patient, un poste : traitements bloqués ailleurs, soins libres sauf réglage', () => {
  const b = (evts, p, cat, config) => { const r = PO.blocage(S.reduire(evts), config || CFG, { service: 'U1', poste: p, local: true, maintenant: Date.parse('2026-12-24T04:00') }, 'P1', cat || 'traitement'); return r && r.code; };
  assert.equal(b(deux(), 'PA01'), 'attribuer');
  assert.equal(b(deux(), 'PC03'), 'declarer');
  const l = [...deux(), attr('02:30', 'PA01', '')];
  assert.equal(b(l, 'PA01'), null); assert.equal(b(l, 'PB02'), 'autre'); assert.equal(b(l, 'PB02', 'soin'), null);
  assert.equal(b(l, 'PB02', 'soin', { secours: { postes: { U1: { actif: true, regle: 'tout' } } } }), 'autre');
  // Passage : le poste d'origine s'arrête tout de suite ; l'autre, qui n'a pas reçu la nouvelle, attend
  assert.equal(b([...l, attr('03:00', 'PB02', 'PA01')], 'PA01'), 'autre');
  assert.equal(b([...l, attr('03:00', 'PB02', 'PA01')], 'PB02'), null);
  assert.equal(b([...l, poste('PA01', { etat: 'retire' })], 'PB02'), 'attribuer', 'poste retiré : patient à attribuer');
});

test('Attribuer : passage libre depuis son poste, reprise à un autre motivée et vérifiée, réglable', () => {
  const l = [...deux(), attr('02:30', 'PA01', '')], d = (o) => Object.assign({ poste: 'PB02', patients: [{ id: 'P1', avant: 'PA01' }] }, o);
  essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PA01' }));
  assert.throws(() => essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PB02' })), /pourquoi/);
  assert.throws(() => essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PB02', motif: 'Poste en panne' })), /Vérifiez/);
  essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PB02', motif: 'Poste en panne', verifie: true }));
  essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PB02' }), null, Object.assign({}, CFG, { secours: { postes: { U1: { actif: true, motif: false, verification: false } } } }));
  assert.throws(() => essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PA01', patients: [{ id: 'P1', avant: '' }] })), /vient de changer/);
  assert.throws(() => essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PA01', poste: 'PZ99' })), /inconnu/);
  assert.throws(() => essai(l, 'SECOURS_ATTRIBUTION', d({ depuis: 'PA01' }), ['AS']), /rôle/);
  assert.throws(() => essai(l, 'SECOURS_REPARTITION', { chambres: { 1: 'PA01' } }), /rôle/);
  essai(l, 'SECOURS_REPARTITION', { chambres: { 1: 'PA01' } }, ['CADRE']);
  assert.throws(() => essai(l, 'SECOURS_POSTE', { poste: 'PC03', etat: 'ajoute', libelle: 'poste pa01' }), /déjà ce nom/);
});

test('Chambre : elle propose un poste, sans déplacer un patient déjà attribué', () => {
  const st = S.reduire([...deux(), ev('01:10', 'SECOURS_REPARTITION', { chambres: { 1: 'PA01', 2: 'PB02' } }, 'cadre'), attr('02:30', 'PA01', '')]);
  assert.equal(PO.propose(st, 'U1', '2'), 'PB02'); assert.equal(PO.propose(st, 'U1', '9'), ''); assert.equal(PO.propose(st, 'U1', 'constructor'), '');
  assert.equal(PO.attribution(st, 'U1', 'P1').poste, 'PA01');
});

test('Deux postes séparés attribuent le même patient : signalé, jusqu’à la vérification', () => {
  const l = [...deux(), attr('02:30', 'PA01', ''), attr('02:40', 'PB02', '')], a = (x) => PO.attribution(S.reduire(x), 'U1', 'P1');
  assert.equal(a(l).poste, 'PB02'); assert.equal(a(l).conflit.poste, 'PA01');
  assert.equal(a([l[0], l[1], l[3], l[2]].slice().sort((x, y) => (x.at < y.at ? -1 : 1))).poste, 'PB02');
  assert.equal(a([...l, attr('03:00', 'PB02', 'PB02')]).conflit, null);
  assert.equal(a([...l.slice(0, 3), attr('02:40', 'PB02', 'PA01')]).conflit, null, 'passage normal');
});

test('Nouvelles des postes : la plus récente de chacun, jamais une date à venir', () => {
  const t = Date.parse('2026-12-24T03:00:00Z'), x = (h) => ({ libelle: 'A', le: '2026-12-24T' + h + ':00.000Z' });
  const r = PO.reunirNouvelles({ PA01: x('02:00'), PB02: x('02:50') }, { PA01: x('02:30'), PB02: x('09:00'), '../x': x('02:00'), PC03: { le: 'x' } }, t);
  assert.deepEqual(Object.keys(r).sort(), ['PA01', 'PB02']); assert.equal(r.PA01.le, x('02:30').le); assert.equal(r.PB02.le, x('02:50').le);
  assert.equal(PO.fraicheur(r.PA01.le, t, 30).retard, true); assert.equal(PO.fraicheur(r.PB02.le, t, 30).retard, false); assert.equal(PO.fraicheur(undefined, t, 30).retard, true);
});

// ------------------------------------------------------------ Poste retiré (0.158.0)
const retrait = (h, id, o) => ev(h, 'SECOURS_POSTE', Object.assign({ poste: id, etat: 'retire', motif: 'Poste perdu (fictif)' }, o));
const sur = (id, h, type, data) => Object.assign(ev(h, type || 'MESURE', Object.assign({ patientId: 'P1' }, data)), { poste: id });

test('Poste retiré : ses saisies suivantes sont à relire, pas celles d’avant ni celles des autres postes', () => {
  const avant = sur('PA01', '02:30'), apres = sur('PA01', '03:30'), autre = sur('PB02', '03:30'), compte = sur('PA01', '03:40', 'COMPTE'), sans = ev('03:50', 'MESURE', {});
  const evts = [...deux(), avant, retrait('03:00', 'PA01'), apres, autre, compte, sans], lus = (l, c) => PO.saisiesRetirees(S.reduire(l), c || CFG, l);
  assert.deepEqual(lus(evts).map((x) => [x.e.id, x.poste, x.service, x.decision]), [[apres.id, 'PA01', 'U1', null]]);
  assert.deepEqual(lus(evts, { secours: { postes: { U1: { actif: true, ecart: false } } } }), [], 'mise à l’écart désactivée par le service');
  assert.deepEqual(lus(evts, { secours: {} }), [], 'plusieurs postes désactivés');
  const relu = [...evts, ev('04:00', 'SECOURS_RELECTURE', { saisies: [apres.id], decision: 'ecarter', motif: 'Erreur de saisie' })];
  assert.equal(lus(relu)[0].decision.decision, 'ecarter');
  assert.equal(lus([...relu, ev('04:10', 'SECOURS_RELECTURE', { saisies: [apres.id], decision: 'accepter' })])[0].decision.decision, 'accepter', 'on peut revenir sur une mise à l’écart');
});

test('Poste retiré : remis en service par un autre poste seulement ; retiré quand plus aucun service ne le déclare', () => {
  const st = (l) => S.reduire(l), base = [...deux(), poste('PA01', { service: 'U2' })];
  assert.equal(PO.retireLe(st([...base, retrait('03:00', 'PA01')]), 'PA01'), '', 'encore déclaré dans U2');
  const l = [...base, retrait('03:00', 'PA01'), retrait('03:10', 'PA01', { service: 'U2' })];
  assert.ok(PO.retireLe(st(l), 'PA01'));
  const seul = Object.assign(ev('03:20', 'SECOURS_POSTE', { poste: 'PA01', etat: 'ajoute', libelle: 'A' }), { poste: 'PA01' });
  assert.ok(PO.retireLe(st([...l, seul]), 'PA01'), 'il ne se remet pas lui-même en service');
  const remis = [...l, ev('03:30', 'SECOURS_POSTE', { poste: 'PA01', etat: 'ajoute', libelle: 'A' })];
  assert.equal(PO.retireLe(st(remis), 'PA01'), '');
  const c = { validations: CFG.validations, services: CFG.services, secours: { postes: { '*': { actif: true } } } }, pendant = sur('PA01', '03:15'), ensuite = sur('PA01', '03:45');
  assert.deepEqual(PO.saisiesRetirees(st(remis), c, [pendant, ensuite]).map((x) => x.e.id), [pendant.id]);
  const ici = (type, d) => S.controler(type, Object.assign({ service: 'U1' }, d), { compte: { id: 'x', roles: ['IDE'], services: ['U1'] }, etat: st(l), config: CFG, posteLocal: 'PA01' });
  assert.throws(() => ici('SECOURS_POSTE', { poste: 'PA01', etat: 'ajoute', libelle: 'A' }), /a été retiré/);
  assert.throws(() => ici('SECOURS_RELECTURE', { saisies: ['e1'], decision: 'accepter' }), /depuis un autre poste/);
});

test('Relecture : IDE et cadre, motif pour écarter (réglable) ; administration non relue repérée', () => {
  const r = (d, roles, config) => essai([], 'SECOURS_RELECTURE', Object.assign({ saisies: ['e1'], decision: 'accepter' }, d), roles, config);
  r(); r({}, ['CADRE']);
  assert.throws(() => r({ decision: 'ecarter' }), /pourquoi/);
  r({ decision: 'ecarter', motif: 'Erreur de saisie' });
  r({ decision: 'ecarter' }, null, Object.assign({}, CFG, { secours: { postes: { U1: { actif: true, motifEcart: false } } } }));
  assert.throws(() => r({ saisies: [] }), /Aucune saisie/); assert.throws(() => r({ decision: 'effacer' }), /inconnu/);
  const x = { e: sur('PA01', '03:30', 'ADMINISTRATION'), decision: null };
  assert.equal(PO.priseARelire([x], ['P1']), x); assert.equal(PO.priseARelire([x], ['P2']), null);
  assert.equal(PO.priseARelire([Object.assign({}, x, { decision: { decision: 'ecarter' } })], ['P1']), null);
});

// ------------------------------------------------------------ Échanges de fichiers
const MDP = 'mot de passe solide';
async function ouvrir(rep) { const s = new Session(new Dossier(rep, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse('admin', MDP); return s; }
/** Dossier des données, et deux postes qui en ont chacun une copie. */
async function postes() {
  const racine = new Repertoire('Donnees'), admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: MDP });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }] });
  await admin.enregistrer('PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)', service: 'U1' });
  const ra = new Repertoire('PosteA'), rb = new Repertoire('PosteB');
  await admin.synchroniserMiroir(new Dossier(ra, 'reseau')); await admin.synchroniserMiroir(new Dossier(rb, 'reseau'));
  return { racine, admin, ra, rb, a: await ouvrir(ra), b: await ouvrir(rb) };
}
const OPT = (o) => Object.assign({ nouvelles: {}, reunir: (x, y) => PO.reunirNouvelles(x, y, Date.now()), vus: new Set() }, o);
const nouveau = (s, id) => s.enregistrer('PATIENT', { patientId: id, nom: id + ' (fictif)', service: 'U1' });

test('Dossier relais : saisies réunies dans les deux sens, sans coffre ni clé, puis reprises au retour du réseau', async () => {
  const { admin, ra, rb, a, b } = await postes(), relais = new Repertoire('Relais'), d = () => new Dossier(relais, 'reseau');
  await nouveau(a, 'PA'); await nouveau(b, 'PB');
  const r1 = await a.echangerSaisies(d(), OPT({ nouvelles: { PA01: { libelle: 'Poste A', le: new Date().toISOString() } } }));
  assert.ok(r1.envoyees >= 3); assert.equal(r1.recues, 0);
  const r2 = await b.echangerSaisies(d(), OPT({ nouvelles: { PB02: { libelle: 'Poste B', le: new Date().toISOString() } } }));
  assert.ok(b.etat.patients.PA && r2.recues >= 1); assert.deepEqual(Object.keys(r2.nouvelles).sort(), ['PA01', 'PB02']);
  await a.echangerSaisies(d(), OPT());
  assert.ok(a.etat.patients.PB);
  assert.ok(fichiers(relais).every((c) => c === 'echange-tessera.json' || /^postes\/P[AB]0\d\.json$/.test(c) || /^(socle|modules\/[^/]+)\/evenements\/\d{4}\/\d\d\/\d\d\/[^/]+\.enc$/.test(c)), 'seulement des saisies chiffrées et les nouvelles');
  const r3 = await a.echangerSaisies(d(), OPT());
  assert.deepEqual([r3.envoyees, r3.recues, r3.differentes.length], [0, 0, 0]);
  await admin.synchroniserMiroir(new Dossier(ra, 'reseau')); await admin.synchroniserMiroir(new Dossier(rb, 'reseau'));
  assert.ok(admin.etat.patients.PA && admin.etat.patients.PB);
});

test('Gardien (0.152.0) : dossier d’échange de la copie locale, porté d’un poste à l’autre, jamais recopié dans le dossier principal', async () => {
  const { admin, racine, ra, rb, a, b } = await postes();
  assert.equal(await a.dossier.echangeGardien(), null, 'sans gardien : rien');
  const ga = await ra.getDirectoryHandle('echange-gardien', { create: true }), gb = await rb.getDirectoryHandle('echange-gardien', { create: true });
  await nouveau(a, 'PA'); await a.echangerSaisies(await a.dossier.echangeGardien(), OPT());
  // Transport par le gardien : mêmes fichiers, sans rien ouvrir
  for (const c of fichiers(ga)) {
    let de = ga, vers = gb; const p = c.split('/'), nom = p.pop();
    for (const x of p) { de = await de.getDirectoryHandle(x); vers = await vers.getDirectoryHandle(x, { create: true }); }
    const w = await (await vers.getFileHandle(nom, { create: true })).createWritable(); await w.write(new Uint8Array(await (await (await de.getFileHandle(nom)).getFile()).arrayBuffer())); await w.close();
  }
  assert.ok((await b.echangerSaisies(await b.dossier.echangeGardien(), OPT())).recues >= 1); assert.ok(b.etat.patients.PA);
  await admin.synchroniserMiroir(new Dossier(rb, 'reseau'));
  assert.ok(admin.etat.patients.PA); assert.ok(!fichiers(racine).some((c) => c.startsWith('echange-gardien')));
});

test('Clé navette : un seul élément inattendu et tout est refusé, sans rien lire ni écrire', async () => {
  const { a, b, rb } = await postes();
  await nouveau(a, 'PA');
  for (const intrus of ['lisezmoi.exe', 'autorun.inf', 'coffre.json', 'modules/patients/evenements/2026/12/24/x.lnk', 'socle/instantanes/2026-12.enc', 'postes/virus.js', 'photos/a.jpg', 'modules/patients/evenements/2026/12/24/sous/x.enc']) {
    const cle = new Repertoire('CLE'); await a.echangerSaisies(new Dossier(cle, 'reseau'), OPT());
    await poser(cle, intrus, 'contenu fictif');
    const avant = fichiers(rb).length, surCle = fichiers(cle).length;
    await assert.rejects(b.echangerSaisies(new Dossier(cle, 'reseau'), OPT()), /inattendu/, intrus);
    assert.equal(fichiers(rb).length, avant); assert.equal(fichiers(cle).length, surCle);
  }
  assert.ok(!b.etat.patients.PA);
  // Dossiers que Windows crée sur une clé, écriture en cours : ignorés
  const cle = new Repertoire('CLE'); await poser(cle, 'System Volume Information/WPSettings.dat', 'x');
  await a.echangerSaisies(new Dossier(cle, 'reseau'), OPT()); await poser(cle, 'socle/evenements/2026/12/24/abcdefghij.enc.crswap', 'x');
  assert.ok((await b.echangerSaisies(new Dossier(cle, 'reseau'), OPT())).recues >= 1); assert.ok(b.etat.patients.PA);
});

test('Dossier quelconque, dossier des données ou d’un autre établissement : refusés', async () => {
  const { a, ra, racine } = await postes(), x = new Repertoire('Documents'); await poser(x, 'socle/rien.txt', 'x');
  await assert.rejects(a.echangerSaisies(new Dossier(x, 'reseau'), OPT()), /ni vide, ni un dossier d’échange/);
  await assert.rejects(a.echangerSaisies(new Dossier(racine, 'reseau'), OPT()), /ni vide|inattendu/);
  await assert.rejects(a.echangerSaisies(new Dossier(ra, 'reseau'), OPT()), /lui-même/);
  const autre = new Repertoire('CLE'); await poser(autre, 'echange-tessera.json', JSON.stringify({ format: 'tessera-echange', v: 1, donnees: 'autre' }));
  await assert.rejects(a.echangerSaisies(new Dossier(autre, 'reseau'), OPT()), /autres données/);
});

test('Saisie abîmée, renommée ou modifiée sur le relais : jamais reçue, jamais remplacée, signalée', async () => {
  const { a, b, ra, rb } = await postes(), relais = new Repertoire('Relais'), d = () => new Dossier(relais, 'reseau');
  await nouveau(a, 'PA'); await a.echangerSaisies(d(), OPT());
  const c = fichiers(relais).filter((x) => x.startsWith('modules/patients/') && !fichiers(rb).includes(x))[0], trouver = (rep, ch) => ch.split('/').reduce((r, k) => r.e.get(k), rep), bon = trouver(relais, c).data;
  // Copie sous un autre nom : refusée par b
  const copie = c.replace(/[^/]+\.enc$/, 'copie-sous-un-autre-nom.enc'); await poser(relais, copie, 'x'); trouver(relais, copie).data = bon.slice();
  trouver(relais, c).data = bon.map((x, i) => (i === 60 ? x ^ 1 : x));
  const r = await b.echangerSaisies(d(), OPT());
  assert.deepEqual(r.refusees.sort(), [c, copie].sort()); assert.ok(!b.etat.patients.PA && !fichiers(rb).includes(c));
  assert.ok(b.evts.some((e) => e.type === 'COMPTE' && e.data.action === 'ECHANGE_POSTES'), 'inscrit au journal');
  const vus = new Set(), ra1 = await a.echangerSaisies(d(), OPT({ vus }));
  assert.deepEqual(ra1.differentes, [c]); assert.deepEqual([...trouver(ra, c).data], [...bon], 'version du poste gardée');
  assert.deepEqual((await a.echangerSaisies(d(), OPT({ vus }))).differentes, [], 'signalée une fois');
});

test('Écriture interrompue (fichier vide) : complétée au prochain échange', async () => {
  const { a } = await postes(), relais = new Repertoire('Relais'), d = () => new Dossier(relais, 'reseau');
  await a.echangerSaisies(d(), OPT());
  const c = fichiers(relais).filter((x) => /\.enc$/.test(x))[0], f = c.split('/').reduce((r, k) => r.e.get(k), relais); f.data = new Uint8Array();
  assert.ok((await a.echangerSaisies(d(), OPT())).envoyees >= 1); assert.ok(f.data.length > 40);
});

test('Nouveau poste : copie vérifiée avec son propre identifiant, déjà déclaré, qui échange ensuite avec les autres', async () => {
  const { admin, a, ra } = await postes();
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: CFG.validations }); await admin.enregistrer('CONFIG', { cle: 'secours', valeur: CFG.secours });
  await admin.synchroniserMiroir(new Dossier(ra, 'reseau')); await a.synchroniser(); await nouveau(a, 'PA');
  const cle = new Repertoire('CLE'), plein = new Repertoire('PLEIN'); await poser(cle, 'System Volume Information/x', 'x'); await poser(plein, 'photo.jpg', 'x');
  await assert.rejects(a.preparerPoste(new Dossier(plein, 'reseau'), { service: 'U1', libelle: 'Poste C' }), /pas vide/);
  assert.equal(PO.postes(a.etatModule('secours'), 'U1').length, 0, 'rien de déclaré après un refus');
  assert.ok((await a.preparerPoste(new Dossier(cle, 'reseau'), { service: 'U1', libelle: 'Poste C' })) > 5);
  const em = await new Dossier(cle, 'reseau').lireEtatMiroir(), ea = await new Dossier(ra, 'reseau').lireEtatMiroir();
  assert.equal(em.role, 'secours'); assert.equal(em.type, 'local'); assert.notEqual(em.id, ea.id); assert.equal(ea.role, 'secours', 'le poste d’origine reste une copie locale');
  const c = await ouvrir(cle); assert.ok(c.etat.patients.PA);
  assert.deepEqual(PO.postes(c.etatModule('secours'), 'U1').map((p) => [p.id, p.libelle]), [[em.id, 'Poste C']]);
  await nouveau(c, 'PC'); const relais = new Repertoire('Relais'); await c.echangerSaisies(new Dossier(relais, 'reseau'), OPT()); await a.echangerSaisies(new Dossier(relais, 'reseau'), OPT());
  assert.ok(a.etat.patients.PC);
});

test('Nouveau poste : support qui lâche pendant la copie, pas de coffre, poste retiré', async () => {
  const { admin } = await postes(), cle = new Repertoire('CLE');
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: CFG.validations }); await admin.enregistrer('CONFIG', { cle: 'secours', valeur: CFG.secours });
  let k = 0; const d = new Dossier(cle, 'reseau');
  await assert.rejects(admin.preparerPoste(d, { service: 'U1', libelle: 'Poste C' }, () => { if (++k === 3) throw new Error('Clé retirée (fictif)'); }), /Clé retirée/);
  assert.ok(!cle.e.has('coffre.json')); assert.equal(PO.postes(admin.etatModule('secours'), 'U1').length, 0);
});

test('Poste retiré, dossiers réels : saisie absente des dossiers, puis reprise une fois acceptée ou laissée de côté', async () => {
  const { admin, ra, a } = await postes(), pause = () => new Promise((ok) => setTimeout(ok, 5));
  const jour = new Date().toISOString().slice(0, 10);
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'secours-dpi': Object.assign({}, ETAT, { date: jour, dpoInforme: jour }) } } });
  await admin.enregistrer('CONFIG', { cle: 'secours', valeur: { postes: { U1: { actif: true } } } });
  const declarer = (etat) => admin.enregistrer('SECOURS_POSTE', { service: 'U1', poste: 'PA01', etat, libelle: 'Poste A (fictif)' });
  a.posteLocal = 'PA01';
  await declarer('ajoute'); await nouveau(a, 'AVANT'); await pause();
  await declarer('retire'); await pause();
  const e1 = await nouveau(a, 'APRES1'), e2 = await nouveau(a, 'APRES2');
  assert.equal(e1.poste, 'PA01', 'la saisie porte son poste');
  await admin.synchroniserMiroir(new Dossier(ra, 'reseau'));
  assert.ok(admin.etat.patients.AVANT); assert.ok(!admin.etat.patients.APRES1 && !admin.etat.patients.APRES2);
  assert.deepEqual(admin.retirees.map((x) => x.e.id).sort(), [e1.id, e2.id].sort());
  assert.deepEqual(admin.manquantsReels(), [], 'une saisie à relire n’est pas une saisie manquante');
  await admin.enregistrer('SECOURS_RELECTURE', { service: 'U1', saisies: [e1.id], decision: 'accepter' });
  await admin.enregistrer('SECOURS_RELECTURE', { service: 'U1', saisies: [e2.id], decision: 'ecarter', motif: 'Erreur de saisie' });
  assert.ok(admin.etat.patients.APRES1 && !admin.etat.patients.APRES2);
  const relu = await ouvrir(ra); await admin.synchroniserMiroir(new Dossier(ra, 'reseau')); await relu.synchroniser();
  assert.ok(relu.etat.patients.APRES1 && !relu.etat.patients.APRES2, 'même résultat sur le poste');
  assert.ok(relu.evts.some((e) => e.id === e2.id), 'la saisie écartée reste au journal');
});
