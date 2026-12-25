// SPDX-License-Identifier: EUPL-1.2
// Historique des connexions et postes vus par Tessera (0.158.0). Données fictives : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CS = require('../app/js/consultations.js');
const V = require('../app/js/validations.js');
const CX = require('../app/js/connexions.js');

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

const aujourdhui = new Date().toISOString().slice(0, 10), mois = aujourdhui.slice(0, 7);
const ACTIVE = { validations: { etats: { 'historique-connexions': { etat: 'accord', date: aujourdhui, auteur: 'Directeur des soins (fictif)', dpoInforme: aujourdhui } } } };

test('Livrée désactivée, rangée chez le délégué, le responsable de la sécurité et les représentants du personnel', () => {
  const f = V.fonction('historique-connexions');
  assert.ok(f && !f.existante && f.categorie === 'personnel');
  assert.deepEqual(f.interlocuteurs.slice().sort(), ['dpo', 'representants', 'rssi']);
  assert.equal(CX.actif({}), false); assert.equal(CX.actif(ACTIVE), true);
  assert.deepEqual(CX.clesNecessaires({ services: [{ code: 'U1' }] }), []);
  assert.throws(() => V.changer({}, 'historique-connexions', { etat: 'accord', date: aujourdhui, auteur: 'DS (fictif)' }), /délégué/);
});

test('Réglages : 6 mois, sans heure de fin, 12 mois au plus', () => {
  assert.deepEqual(CX.options({}), { conservationMois: 6, fin: false, lecteurs: ['CADRE', 'CADRE_SUP', 'DIRECTEUR_SOINS'], noms: {} });
  assert.equal(CX.options({ connexions: { conservationMois: 24 } }).conservationMois, 6);
  assert.deepEqual(CX.options({ connexions: { lecteurs: ['ADMIN', 'CADRE'], noms: { 'poste-1': '  Salle   A ', 'x y': 'non' } } }), { conservationMois: 6, fin: false, lecteurs: ['CADRE'], noms: { 'poste-1': 'Salle A' } });
  assert.match(CX.resume({ fin: true }), /6 mois ; heure de fin : gardée/);
  assert.deepEqual(CX.moisAPurger(['2026-05', '2026-06', '2026-12', 'abc'], Date.parse('2026-12-25T12:00:00Z'), 6), ['2026-05']);
});

test('Clés de lecture : un cadre pour ses services, l’établissement pour qui voit tous les services', () => {
  const cfg = Object.assign({ services: [{ code: 'U1' }, { code: 'U2' }] }, ACTIVE), cadre = { roles: ['CADRE'], services: ['U1'] };
  assert.deepEqual(CX.clesNecessaires(cfg), ['h-e', 'h-c.U1', 'h-c.U2']);
  assert.deepEqual(['h-c.U1', 'h-c.U2', 'h-e', 'r-c.U1'].map((n) => CX.aDroitCle(n, cadre, cfg, false)), [true, false, false, false]);
  assert.equal(CX.aDroitCle('h-c.U1', { roles: ['IDE'], services: ['U1'] }, cfg, false), false);
  assert.equal(CX.aDroitCle('h-e', { roles: ['DIRECTEUR_SOINS'] }, cfg, true), true);
});

test('Connexions réunies, postes vus : le même nom réunit les sessions Windows d’un ordinateur', () => {
  const t = (at, quoi, session, poste, nom, o) => Object.assign(CX.trace(Object.assign({ at: '2026-12-24T' + at + ':00Z', quoi, session, poste, nom, version: '0.158.0', services: ['U1'] }, o)), { agent: 'a' });
  assert.equal(CX.trace({ quoi: 'debut', session: 'x' }), null); assert.equal(CX.trace({ quoi: 'echec', session: 'aaaaaaaa' }), null);
  const l = CX.nommer(CX.connexions([t('08:00', 'debut', 'aaaaaaaa', 'poste-1', 'Salle A'), t('09:00', 'fin', 'aaaaaaaa', 'poste-1', 'Salle A'), t('10:00', 'debut', 'bbbbbbbb', 'poste-2', '', { mode: 'local', services: ['U2'] }), t('11:00', 'debut', 'cccccccc', 'poste-3', '')]), { connexions: { noms: { 'poste-2': 'salle a' } } });
  assert.deepEqual(l.map((c) => [c.session[0], c.fin.slice(11, 16), c.nomPoste]), [['c', '', 'Poste sans nom (repère TE-3)'], ['b', '', 'salle a'], ['a', '09:00', 'Salle A']]);
  const p = CX.postes(l);
  assert.equal(p.length, 2);
  assert.deepEqual([p[1].ids.sort(), p[1].services.sort(), p[1].mode], [['poste-1', 'poste-2'], ['U1', 'U2'], 'local']);
  assert.equal(CX.filtrer(l, { poste: p[1].cle }).length, 2); assert.equal(CX.filtrer(l, { agent: 'b' }).length, 0);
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
globalThis.SIC.connexions = CX;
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

const POSTE = { poste: 'poste-1', nom: 'Poste fictif', mode: 'reseau', version: '0.158.0' };

test('Désactivée : rien n’est inscrit', async () => {
  const { racine } = await equipe(false), ide = await co(racine, 'ide.a', 'mot de passe ide a');
  assert.equal(await ide.tracerConnexion(POSTE), false);
  assert.deepEqual(await ide.dossier.moisConsultations('connexions'), []);
});

test('Activée : connexion chiffrée et signée, lue par le cadre du service et l’administrateur, jamais par l’agent', async () => {
  const { racine } = await equipe(true), ide = await co(racine, 'ide.a', 'mot de passe ide a');
  assert.equal(await ide.tracerConnexion(POSTE), true);
  assert.equal(await ide.tracerDeconnexion(), false, 'heure de fin non gardée par défaut');
  const f = await ide.dossier.lireConsultations(mois, 'connexions');
  assert.equal(f.length, 1); assert.ok(f[0].objet.sig); assert.ok(!JSON.stringify(f[0].objet).includes('Poste fictif'));
  assert.deepEqual(await ide.dossier.moisConsultations(), [], 'à part du registre des consultations');
  assert.equal((await ide.lireConnexions(mois, mois)).traces.length, 0);
  const lire = async (login, mdp) => (await (await co(racine, login, mdp)).lireConnexions(mois, mois));
  const c1 = await lire('cadre1', 'mot de passe cadre 1');
  assert.deepEqual(c1.traces.map((t) => [t.agent, t.poste, t.verifie]), [[ide.utilisateur.id, 'poste-1', 'ok']]); assert.deepEqual(c1.ecarts, []);
  assert.equal((await lire('cadre2', 'mot de passe cadre 2')).traces.length, 0);
  assert.equal((await lire('admin', 'mot de passe solide')).traces.length, 1);
});

test('Heure de fin si l’établissement la garde ; fichier supprimé hors de l’outil signalé ; purge par l’administrateur', async () => {
  const { racine, admin } = await equipe(true);
  await admin.enregistrer('CONFIG', { cle: 'connexions', valeur: { fin: true } });
  const ide = await co(racine, 'ide.a', 'mot de passe ide a');
  await ide.tracerConnexion(POSTE); assert.equal(await ide.tracerDeconnexion(), true); assert.equal(await ide.tracerDeconnexion(), false);
  await ide.tracerConnexion(POSTE);
  const l = CX.connexions((await admin.lireConnexions(mois, mois)).traces);
  assert.equal(l.length, 2); assert.equal(l.filter((c) => c.fin).length, 1);
  const [an, mm] = mois.split('-'), dir = racine.e.get('connexions').e.get(an).e.get(mm);
  dir.e.delete([...dir.e.keys()].sort()[1]);
  assert.deepEqual((await admin.lireConnexions(mois, mois)).ecarts.map((x) => x.manquants), [[2]]);
  await admin.dossier.ecrireConsultation('2019-03', 'x-000001-aa.json', { v: 1 }, 'connexions');
  const copie = new Dossier(new Repertoire('Copie'), 'reseau');   // une copie garde un mois échu : il n'en revient pas, et y est retiré
  await admin.synchroniserMiroir(copie); await copie.ecrireConsultation('2019-02', 'x-000002-bb.json', { v: 1 }, 'connexions');
  await admin.synchroniserMiroir(copie);
  assert.equal((await copie.lireConsultations('2019-02', 'connexions')).length, 0); assert.equal((await copie.lireConsultations(mois, 'connexions')).length, (await admin.dossier.lireConsultations(mois, 'connexions')).length);
  await assert.rejects(() => ide.purgerConnexions(), /administrateur/);
  assert.deepEqual(await admin.purgerConnexions(), ['2019-03']);
  assert.deepEqual(await admin.dossier.moisConsultations('connexions'), [mois]);
});
