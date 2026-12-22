// SPDX-License-Identifier: EUPL-1.2
// Traçabilité des consultations des dossiers patients (lot ANS-3 de l'audit, 0.101.0). Données fictives : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CS = require('../app/js/consultations.js');
const V = require('../app/js/validations.js');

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

const aujourdhui = new Date().toISOString().slice(0, 10);
const ACTIVE = { validations: { etats: { 'tracabilite-consultations': { etat: 'accord', date: aujourdhui, auteur: 'Directeur des soins (fictif)', dpoInforme: aujourdhui } } } };

// ------------------------------------------------------------------ Règles (consultations.js)
test('Fonction livrée désactivée, rangée chez le délégué, le RSSI et les représentants du personnel', () => {
  const f = V.fonction('tracabilite-consultations');
  assert.ok(f && !f.existante);
  assert.deepEqual(f.interlocuteurs.slice().sort(), ['dpo', 'representants', 'rssi']);
  assert.equal(V.etat({}, 'tracabilite-consultations').etat, 'desactive');
  assert.equal(CS.actif({}), false);
  assert.equal(CS.aTracer({}, 'fiche'), false);
  assert.deepEqual(CS.clesNecessaires({ services: [{ code: 'U1' }] }), []);
  // Données du personnel : accord hiérarchique seulement après information du délégué
  assert.throws(() => V.changer({}, 'tracabilite-consultations', { etat: 'accord', date: aujourdhui, auteur: 'DS (fictif)' }), /délégué/);
});

test('Réglages : 5 ans par défaut, tous les écrans, cadre et direction ; valeurs hors bornes écartées', () => {
  assert.deepEqual(CS.options({}), { conservationAns: 5, ecrans: ['fiche', 'isocont', 'clinique', 'prescriptions', 'export'], lecteurs: ['CADRE', 'CADRE_SUP', 'DIRECTEUR_SOINS'] });
  assert.equal(CS.options({ consultations: { conservationAns: 0 } }).conservationAns, 5);
  assert.equal(CS.options({ consultations: { conservationAns: 99 } }).conservationAns, 5);
  assert.equal(CS.options({ consultations: { conservationAns: '2' } }).conservationAns, 2);
  assert.deepEqual(CS.options({ consultations: { ecrans: ['clinique', 'inconnu', 'fiche'] } }).ecrans, ['fiche', 'clinique']);
  assert.deepEqual(CS.options({ consultations: { lecteurs: ['ADMIN', 'DPO_FICTIF'] } }).lecteurs, ['DPO_FICTIF']);
  const cfg = Object.assign({ consultations: { ecrans: ['fiche'] } }, ACTIVE);
  assert.equal(CS.aTracer(cfg, 'fiche'), true);
  assert.equal(CS.aTracer(cfg, 'isocont'), false);
  assert.equal(CS.aTracer(cfg, 'registre'), true, 'le registre est toujours tracé');
});

test('Clés de lecture : établissement et services ; remises aux rôles lecteurs de leurs services', () => {
  const cfg = Object.assign({ services: [{ code: 'U1' }, { code: 'U2' }] }, ACTIVE);
  assert.deepEqual(CS.clesNecessaires(cfg), ['r-e', 'r-c.U1', 'r-c.U2']);
  const cadre = { roles: ['CADRE'], services: ['U1'] }, ide = { roles: ['IDE'], services: ['U1'] };
  assert.equal(CS.aDroitCle('r-c.U1', cadre, cfg, false), true);
  assert.equal(CS.aDroitCle('r-c.U2', cadre, cfg, false), false);
  assert.equal(CS.aDroitCle('r-e', cadre, cfg, false), false);
  assert.equal(CS.aDroitCle('r-e', { roles: ['DIRECTEUR_SOINS'], services: [] }, cfg, true), true);
  assert.equal(CS.aDroitCle('r-c.U1', ide, cfg, false), false);
  assert.equal(CS.aDroitCle('r-c.U1', cadre, { services: cfg.services }, false), false, 'fonction désactivée : aucune clé');
  assert.deepEqual(CS.clesPour([{ service: 'U2' }, { service: 'U1' }, { service: 'U2' }, { service: '' }]), ['r-e', 'r-c.U2', 'r-c.U1']);
});

test('Trace normalisée : écran connu, patient obligatoire sauf registre et purge', () => {
  assert.equal(CS.trace({ ecran: 'fiche' }), null);
  assert.equal(CS.trace({ ecran: 'inconnu', patient: 'P1' }), null);
  const t = CS.trace({ ecran: 'fiche', patient: 'P1', service: 'U1', hors: 1, detail: '  séjour   en cours ' }, Date.parse('2026-12-13T09:00:00Z'));
  assert.deepEqual(t, { at: '2026-12-13T09:00:00.000Z', ecran: 'fiche', patient: 'P1', service: 'U1', hors: true, detail: 'séjour en cours' });
  assert.ok(CS.trace({ ecran: 'registre' }));
  assert.deepEqual(Object.keys(CS.parMois([{ at: '2026-11-30T23:00:00Z' }, { at: '2026-12-01T00:00:00Z' }])), ['2026-11', '2026-12']);
});

test('Nom des lots et lots manquants dans la numérotation', () => {
  const nom = CS.nomFichier('k1a2', 7, 'abc123');
  assert.equal(nom, 'k1a2-000007-abc123.json');
  assert.deepEqual(CS.lireNom(nom), { agent: 'k1a2', n: 7 });
  assert.equal(CS.lireNom('../coffre.json'), null);
  const lots = [{ agent: 'a', n: 1 }, { agent: 'a', n: 2 }, { agent: 'a', n: 4 }, { agent: 'b', n: 3 }];
  assert.deepEqual(CS.ecarts(lots, { a: 5, b: 3 }, true), [{ agent: 'a', manquants: [3, 5] }]);
  assert.deepEqual(CS.ecarts(lots, { a: 5, b: 3, c: 2 }, true), [{ agent: 'a', manquants: [3, 5] }, { agent: 'c', manquants: [1, 2] }]);
  assert.deepEqual(CS.ecarts(lots, { a: 5 }, false), [{ agent: 'a', manquants: [3] }], 'période partielle : seuls les trous internes comptent');
});

test('Conservation : mois échus au-delà de la durée réglée', () => {
  const now = Date.parse('2026-12-13T10:00:00Z');
  assert.equal(CS.premierMoisConserve(now, 5), '2021-12');
  assert.deepEqual(CS.moisAPurger(['2021-10', '2021-11', '2021-12', '2026-12', 'reperes'], now, 5), ['2021-10', '2021-11']);
  assert.deepEqual(CS.moisAPurger(['2025-11', '2025-12'], now, 1), ['2025-11']);
  assert.deepEqual(CS.moisEntre('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(CS.moisEntre('2026-12', '2026-11'), []);
});

test('Filtres et export CSV', () => {
  const ts = [{ at: '2026-12-01T08:00:00Z', agent: 'a', patient: 'P1', service: 'U1', ecran: 'fiche', hors: false, verifie: 'ok' },
    { at: '2026-12-02T08:00:00Z', agent: 'b', patient: 'P2', service: 'U2', ecran: 'isocont', hors: true, verifie: 'signature' }];
  assert.deepEqual(CS.filtrer(ts, {}).map((t) => t.agent), ['b', 'a']);
  assert.deepEqual(CS.filtrer(ts, { hors: true }).map((t) => t.agent), ['b']);
  assert.deepEqual(CS.filtrer(ts, { services: ['U1'] }).map((t) => t.agent), ['a']);
  const l = CS.lignes(ts, { agent: (id) => 'Agent ' + id + ' (fictif)' });
  assert.equal(l.length, 3);
  assert.equal(l[1][2], 'Agent a (fictif)');
  assert.equal(l[2][6], 'oui');
  assert.equal(l[2][8], 'non vérifiée');
});

// ------------------------------------------------------------------ Écriture, lecture, purge (session)
globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
globalThis.SIC.trousseau = require('../app/js/trousseau.js');
globalThis.SIC.validations = V;
globalThis.SIC.consultations = CS;
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const co = async (racine, login, mdp) => { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; };

async function equipe(activee) {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }, { code: 'U2', libelle: 'U2 (fictif)' }] });
  await admin.creerComptes([
    { nom: 'IDE A (fictif)', login: 'ide.a', motDePasse: 'mot de passe ide a', roles: ['IDE'], services: ['U1'] },
    { nom: 'Cadre U1 (fictif)', login: 'cadre1', motDePasse: 'mot de passe cadre 1', roles: ['CADRE'], services: ['U1'] },
    { nom: 'Cadre U2 (fictif)', login: 'cadre2', motDePasse: 'mot de passe cadre 2', roles: ['CADRE'], services: ['U2'] }]);
  if (activee) {
    await admin.enregistrer('CONFIG', { cle: 'validations', valeur: ACTIVE.validations });
    await admin.creerClesManquantes();
    await admin.confirmerRemises();   // clés nouvelles remises après confirmation de l'administrateur (constat S1)
  }
  return { racine, admin };
}

test('Désactivée : rien n’est tracé ni écrit', async () => {
  const { racine } = await equipe(false);
  const ide = await co(racine, 'ide.a', 'mot de passe ide a');
  assert.equal(ide.tracerConsultation({ ecran: 'fiche', patient: 'P1', service: 'U1' }), false);
  assert.equal(await ide.ecrireConsultations(), 0);
  assert.deepEqual(await ide.dossier.moisConsultations(), []);
});

test('Activée : lot chiffré et signé, lu par le cadre de chaque service pour ses seuls patients, jamais par l’agent', async () => {
  const { racine, admin } = await equipe(true);
  const ide = await co(racine, 'ide.a', 'mot de passe ide a');
  assert.equal(ide.tracerConsultation({ ecran: 'fiche', patient: 'PATIENT-FICTIF-1', service: 'U1' }), true);
  ide.tracerConsultation({ ecran: 'isocont', patient: 'PATIENT-FICTIF-9', service: 'U2', hors: true });
  assert.equal(await ide.ecrireConsultations(), 2);
  const mois = new Date().toISOString().slice(0, 7);
  const lots = await ide.dossier.lireConsultations(mois);
  assert.equal(lots.length, 1);
  const brut = JSON.stringify(lots[0].objet);
  assert.ok(!brut.includes('PATIENT-FICTIF'), 'contenu chiffré');
  assert.ok(lots[0].objet.sig, 'lot signé');
  assert.deepEqual(Object.keys(lots[0].objet.cles).sort(), ['r-c.U1', 'r-c.U2', 'r-e']);

  assert.equal((await ide.lireConsultations(mois, mois)).traces.length, 0, 'l’agent ne relit pas les traces');
  const c1 = await co(racine, 'cadre1', 'mot de passe cadre 1');
  const r1 = await c1.lireConsultations(mois, mois);
  assert.deepEqual(r1.traces.map((t) => t.patient), ['PATIENT-FICTIF-1']);
  assert.equal(r1.traces[0].agent, ide.utilisateur.id);
  assert.equal(r1.traces[0].verifie, 'ok');
  assert.deepEqual(r1.ecarts, []);
  const c2 = await co(racine, 'cadre2', 'mot de passe cadre 2');
  const r2 = await c2.lireConsultations(mois, mois);
  assert.deepEqual(r2.traces.map((t) => [t.patient, t.hors]), [['PATIENT-FICTIF-9', true]]);
  const ra = await (await co(racine, 'admin', 'mot de passe solide')).lireConsultations(mois, mois);
  assert.equal(ra.traces.length, 2, 'l’administrateur lit tout');
  assert.ok(admin);
});

test('Lot supprimé hors de l’outil ou contenu modifié : signalé', async () => {
  const { racine } = await equipe(true);
  const ide = await co(racine, 'ide.a', 'mot de passe ide a');
  for (const p of ['P1', 'P2', 'P3']) { ide.tracerConsultation({ ecran: 'fiche', patient: p, service: 'U1' }); await ide.ecrireConsultations(); }
  const mois = new Date().toISOString().slice(0, 7), [an, mm] = mois.split('-');
  const dir = racine.e.get('consultations').e.get(an).e.get(mm);
  const noms = [...dir.e.keys()].sort();
  assert.equal(noms.length, 3);
  dir.e.delete(noms[1]);
  const c1 = await co(racine, 'cadre1', 'mot de passe cadre 1');
  const r = await c1.lireConsultations(mois, mois);
  assert.equal(r.traces.length, 2);
  assert.deepEqual(r.ecarts.map((x) => x.manquants), [[2]]);
  // Signature : un lot dont le numéro est changé hors de l'outil n'est plus vérifié
  const f = dir.e.get(noms[2]), o = JSON.parse(new TextDecoder().decode(f.data));
  o.n = 9; f.data = new TextEncoder().encode(JSON.stringify(o));
  const r2 = await c1.lireConsultations(mois, mois);
  assert.equal(r2.nonVerifiees, 1);
});

test('Purge : mois échus supprimés par l’administrateur seul, purge tracée', async () => {
  const { racine } = await equipe(true);
  const admin = await co(racine, 'admin', 'mot de passe solide');
  const d = admin.dossier;
  await d.ecrireConsultation('2019-03', 'x-000001-aa.json', { v: 1 });
  await d.ecrireConsultation('2026-01', 'x-000002-bb.json', { v: 1 });
  assert.deepEqual(await admin.consultationsAPurger(), ['2019-03']);
  const ide = await co(racine, 'ide.a', 'mot de passe ide a');
  await assert.rejects(() => ide.purgerConsultations(), /administrateur/);
  assert.deepEqual(await admin.purgerConsultations(), ['2019-03']);
  const restants = await d.moisConsultations();
  assert.ok(!restants.includes('2019-03') && restants.includes('2026-01'));
  const mois = new Date().toISOString().slice(0, 7);
  const r = await admin.lireConsultations(mois, mois);
  assert.ok(r.traces.some((t) => t.ecran === 'purge' && /2019-03/.test(t.detail)));
});
