'use strict';
/*
 * Module Documents légaux (0.164.0) : échéances, ordre des signatures, destinataires, modèles, droits. Données fictives.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
const SIC = globalThis.SIC = globalThis.SIC || {};
SIC.modules = require('../app/js/modules.js'); SIC.validations = require('../app/js/validations.js');
const M = require('../app/js/model.js'), IC = require('../app/js/module-isocont.js').contrat;
const L = require('../app/js/module-legaux.js');

const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const CFG = (legaux) => ({ validations: { etats: { 'documents-legaux': ETAT } }, services: [{ code: 'U1', libelle: 'U1' }], legaux: legaux || {} });
const ms = (x) => new Date(x).getTime();
const fiche = (mode, adm, o) => Object.assign({ id: 'P1', nom: 'ALPHA (fictif)', prenom: 'Alice', ipp: '0001', naissance: '1980-02-03', service: 'U1', modes: [{ mode, date: ms(adm) }], sejours: [{ id: 'S1', entree: adm.slice(0, 10), service: 'U1' }] }, o);
/** Journal fictif : `ecrire` contrôle puis ajoute, comme la session. */
function journal(cfg, f) {
  const evts = []; let n = 0;
  const j = { evts, etat: () => L.reduire(evts),
    ajouter(type, data, at, by) { evts.push({ v: 1, id: 'e' + (++n), at: new Date(at).toISOString(), by: by || 'a1', type, data: Object.assign({ patientId: 'P1', service: 'U1', adm: f ? f.modes[0].date : 0 }, data) }); return 'e' + n; },
    ecrire(type, data, at, roles) { const d = Object.assign({ patientId: 'P1', service: 'U1', adm: f ? f.modes[0].date : 0 }, data); L.controler(type, d, { config: cfg, compte: { id: 'a1', roles: roles || ['SECRETAIRE'] }, etat: j.etat(), maintenant: ms(at) }); return j.ajouter(type, d, ms(at)); },
    /** Document préparé puis signé sur papier. */
    signer(doc, ty, cle, examen, qui, o) {
      const t = Object.assign({ at: examen, qualite: L.DOCUMENTS[ty].sig === 'med' ? 'psychiatre' : 'directeur', mode: 'SDT' }, o);
      const version = j.ecrire('LEGAUX_DOC', { doc, ty, cle, mode: t.mode, prevue: t.prevue }, t.at);
      return j.ecrire('LEGAUX_PAPIER', { doc, version, examen, signataire: qui || 'Dr Martin (fictif)', qualite: t.qualite, aContresigner: t.aContresigner === true, fige: { modele: 'x', valeurs: { nom: 'ALPHA' } } }, t.at);
    } };
  return j;
}
const lire = (f, st, at, cfg, o) => L.documents(f, st, Object.assign({ config: cfg || CFG(), maintenant: ms(at) }, o));
const parCle = (r) => Object.fromEntries(r.documents.map((x) => [x.cle, x]));
const h = (t) => L.frH(t);

test('24 h et 72 h d’heure à heure ; juge à 8 et 12 jours', () => {
  const d = parCle(lire(fiche('SDTU', '2026-12-24T16:20'), null, '2026-12-25T14:00'));
  assert.equal(h(d.c24.due), '25/12/2026 à 16 h 20'); assert.equal(h(d.c72.due), '27/12/2026 à 16 h 20');
  assert.equal(d.c24.niveau, 'proche'); assert.equal(d.c72.niveau, 'ok');
  assert.equal(L.fr(d['req:adm'].due), '01/01/2027'); assert.equal(L.fr(d['juge:adm'].due), '05/01/2027'); assert.equal(d['juge:adm'].statut, 'attente');
  assert.equal(d['req:adm'].attend, true); assert.equal(d['maint:0'].attend, true); assert.equal(d['maint:0'].avant.cle, 'c72');
  assert.ok(!d['college:1'] || d['college:1'].due - ms('2026-12-25T14:00') > L.HORIZON);
});

test('mensuel, demande d’un tiers : trois derniers jours, depuis le maintien ou l’admission', () => {
  const f = fiche('SDT', '2026-12-18T10:15'), j = journal(CFG(), f);
  j.signer('d72', 'c72', 'c72', '2026-12-21T08:00'); j.signer('dm', 'maint', 'maint:0', '2026-12-21T09:15', 'M. Bernard (fictif)');
  let d = parCle(lire(f, j.etat(), '2026-12-25T14:00'));
  assert.equal(L.fr(d['mens:1'].ouv), '19/01/2027'); assert.equal(L.fr(d['mens:1'].due), '21/01/2027'); assert.equal(d['maint:1'].dep, 'mens:1');
  assert.equal(d['mens:2'], undefined);
  d = parCle(lire(f, j.etat(), '2026-12-25T14:00', CFG({ '*': { mois: 'admission' } })));
  assert.equal(L.fr(d['mens:1'].due), '18/01/2027');
  // Un mois manqué reste affiché, avec le suivant
  d = parCle(lire(f, j.etat(), '2027-01-25T14:00')); assert.equal(d['mens:1'].niveau, 'retard'); assert.equal(L.fr(d['mens:2'].due), '21/02/2027');
});

test('mensuel, décision du préfet : même quantième, compté du dernier examen, sans report', () => {
  const f = fiche('SDRE', '2026-11-27T09:00'), j = journal(CFG(), f);
  let d = parCle(lire(f, j.ajouter('LEGAUX_FAIT', { ty: 'c24', cle: 'c24', etat: 'fait', date: '2026-11-28T08:00' }, ms('2026-11-28T09:00')) && j.etat(), '2026-12-25T14:00'));
  assert.equal(L.fr(d['mens:1'].due), '27/12/2026'); assert.equal(d['maint:0'], undefined); assert.equal(d.adm, undefined); assert.equal(d.arra.statut, 'attente');
  assert.equal(d['reqp:adm'].statut, 'attente'); assert.equal(L.fr(d['arrete:0'].due), '27/12/2026');
  j.signer('m1', 'mens', 'mens:1', '2026-12-26T10:00', null, { mode: 'SDRE' });
  d = parCle(lire(f, j.etat(), '2026-12-26T14:00')); assert.equal(L.fr(d['mens:2'].due), '26/01/2027');
  j.ajouter('LEGAUX_FAIT', { ty: 'arrete', cle: 'arrete:0', etat: 'fait', date: '2026-12-26T12:00' }, ms('2026-12-26T14:00'));
  d = parCle(lire(f, j.etat(), '2026-12-26T14:00')); assert.equal(L.fr(d['arrete:1'].due), '27/03/2027');
  assert.equal(L.fr(L.mois(ms('2027-01-31T00:00'), 1)), '28/02/2027');
});

test('juge : six mois après sa décision, saisine 15 jours avant ; une mainlevée arrête le contrôle', () => {
  const f = fiche('SDT', '2026-12-01T10:00'), j = journal(CFG(), f), j2 = journal(CFG(), f);
  j.ecrire('LEGAUX_FAIT', { ty: 'juge', cle: 'juge:adm', etat: 'fait', date: '2026-12-10T11:00' }, '2026-12-10T12:00');
  const d = parCle(lire(f, j.etat(), '2026-12-11T12:00'));
  assert.equal(d['juge:adm'].statut, 'recu'); assert.equal(L.fr(d['juge:adm:1'].due), '10/06/2027'); assert.equal(L.fr(d['req:adm:1'].due), '26/05/2027');
  j2.ecrire('LEGAUX_FAIT', { ty: 'juge', cle: 'juge:adm', etat: 'fait', sens: 'mainlevee', date: '2026-12-10T11:00' }, '2026-12-10T12:00');
  const r = lire(f, j2.etat(), '2026-12-11T12:00'); assert.equal(parCle(r)['juge:adm:1'], undefined); assert.equal(r.mesures[0].mainlevee, true);
});

test('expertise ordonnée par le juge : 14 jours au plus après l’ordonnance, jamais raccourci (0.166.0)', () => {
  const f = fiche('SDT', '2026-12-01T10:00'), j = journal(CFG(), f), ex = (o) => Object.assign({ ty: 'juge', cle: 'juge:adm', etat: 'expertise', date: '2026-12-11T00:00' }, o);
  assert.throws(() => j.ecrire('LEGAUX_FAIT', ex({ date: '2026-12-20' }), '2026-12-11T12:00'), /déjà passée/);
  assert.throws(() => j.ecrire('LEGAUX_FAIT', ex({ limite: '2026-12-26' }), '2026-12-11T12:00'), /14 jours/);
  assert.throws(() => j.ecrire('LEGAUX_FAIT', ex({ ty: 'arrete', cle: 'arrete:0' }), '2026-12-11T12:00'), /inconnu/);
  assert.throws(() => j.ecrire('LEGAUX_FAIT', ex(), '2026-12-11T12:00', ['IDE']), /rôle/);
  const id = j.ecrire('LEGAUX_FAIT', ex(), '2026-12-11T12:00');
  assert.throws(() => j.ecrire('LEGAUX_FAIT', ex(), '2026-12-11T12:00'), /déjà notée/);
  let d = parCle(lire(f, j.etat(), '2026-12-15T12:00')), n = lire(f, j.etat(), '2026-12-15T12:00').documents.filter((x) => x.ty === 'juge').length;
  assert.equal(L.fr(d['juge:adm'].due), '25/12/2026'); assert.equal(L.fr(d['juge:adm'].initiale), '13/12/2026');
  assert.equal(d['juge:adm'].statut, 'attente', 'la décision reste attendue'); assert.equal(d['juge:adm'].niveau, 'ok'); assert.equal(n, 1);
  assert.match(d['juge:adm'].expl, /maintenue jusqu’à sa décision/); assert.equal(L.fr(d['req:adm'].due), '09/12/2026', 'la saisine ne change pas');
  // Retrait avec motif : retour à l'échéance de départ
  j.ecrire('LEGAUX_ANNULATION', { fait: id, motif: 'Erreur de patient (fictif)' }, '2026-12-11T13:00');
  assert.equal(L.fr(parCle(lire(f, j.etat(), '2026-12-15T12:00'))['juge:adm'].due), '13/12/2026');
  // Date fixée par le juge, puis décision reçue : les six mois partent de la décision
  j.ecrire('LEGAUX_FAIT', ex({ limite: '2026-12-20' }), '2026-12-11T14:00');
  assert.equal(L.fr(parCle(lire(f, j.etat(), '2026-12-15T12:00'))['juge:adm'].due), '20/12/2026');
  j.ecrire('LEGAUX_FAIT', { ty: 'juge', cle: 'juge:adm', etat: 'fait', date: '2026-12-18T11:00' }, '2026-12-18T12:00');
  d = parCle(lire(f, j.etat(), '2026-12-18T13:00')); assert.equal(d['juge:adm'].statut, 'recu'); assert.equal(L.fr(d['juge:adm:1'].due), '18/06/2027');
  // Contrôle des six mois : trop tôt, l'échéance ne change pas ; dans les 14 derniers jours, elle est prolongée
  const x = j.ecrire('LEGAUX_FAIT', ex({ cle: 'juge:adm:1', date: '2027-05-28' }), '2027-05-28T12:00');
  assert.equal(L.fr(parCle(lire(f, j.etat(), '2027-05-29T12:00'))['juge:adm:1'].due), '18/06/2027');
  j.ecrire('LEGAUX_ANNULATION', { fait: x, motif: 'Autre date (fictif)' }, '2027-05-29T12:00'); j.ecrire('LEGAUX_FAIT', ex({ cle: 'juge:adm:1', date: '2027-06-15' }), '2027-06-15T12:00');
  assert.equal(L.fr(parCle(lire(f, j.etat(), '2027-06-16T12:00'))['juge:adm:1'].due), '29/06/2027');
  // Ordonnance postérieure à la fin du délai : pas de prolongation
  const r = L.prolonger(ms('2026-12-13T23:59'), { date: '2026-12-14', limite: '' }); assert.equal(r.prolonge, false); assert.equal(L.fr(r.due), '13/12/2026');
});

test('programme de soins, réintégration, levée', () => {
  const f = fiche('SDT', '2026-12-01T10:00'), j = journal(CFG(), f);
  j.signer('pg', 'prog', 'prog:pg', '2026-12-05T10:00');
  let d = parCle(lire(f, j.etat(), '2026-12-05T11:00'));
  assert.equal(d['req:adm'], undefined, 'pas de contrôle du juge hors hospitalisation complète');
  assert.equal(h(d['forme:pg'].due), '05/12/2026 à 14 h');
  // Le suivi continue après la sortie
  const sorti = Object.assign({}, f, { sejours: [{ id: 'S1', entree: '2026-12-01', sortie: '2026-12-06', service: 'U1' }] });
  assert.equal(lire(sorti, j.etat(), '2026-12-20T11:00').mesures[0].fin, null);
  assert.equal(lire(sorti, null, '2026-12-20T11:00').mesures[0].motifFin, 'sortie');
  j.signer('re', 'reint', 'reint:re', '2026-12-15T09:00');
  d = parCle(lire(f, j.etat(), '2026-12-15T11:00'));
  assert.equal(L.fr(d['req:re'].due), '23/12/2026'); assert.equal(L.fr(d['juge:re'].due), '27/12/2026'); assert.equal(d['req:re'].dep, 'avis:re');
  j.signer('lv', 'levee', 'levee:lv', '2026-12-18T09:00');
  const r = lire(f, j.etat(), '2026-12-18T11:00'); d = parCle(r);
  assert.equal(r.mesures[0].motifFin, 'levee'); assert.equal(h(d['linfo:lv'].due), '19/12/2026 à 9 h'); assert.equal(d['mens:1'], undefined);
  const v = L.valeurs(d['forme:re'], { patient: f, libMode: (x) => x }); assert.equal(v['nouvelle forme des soins'], 'hospitalisation complète');
});

test('mode de soins : péril imminent puis demande d’un tiers, même mesure ; préfet, autre mesure ; soins libres, information de la levée', () => {
  const f = fiche('SPI', '2026-12-01T10:00'); f.modes.push({ mode: 'SDT', date: ms('2026-12-02T10:00') }, { mode: 'SDRE', date: ms('2026-12-03T10:00') });
  const r = lire(f, null, '2026-12-03T12:00'); assert.equal(r.mesures.length, 2); assert.equal(r.mesures[0].motifFin, 'mode'); assert.equal(r.mesures[1].prefet, true);
  const g = fiche('SDT', '2026-12-01T10:00'); g.modes.push({ mode: 'SL', date: ms('2026-12-04T10:00') });
  assert.equal(h(parCle(lire(g, null, '2026-12-04T12:00'))['linfo:mode'].due), '05/12/2026 à 10 h');
  assert.equal(lire(fiche('SL', '2026-12-01T10:00'), null, '2026-12-04T12:00').documents.length, 0);
});

test('suivi à reprendre : rien n’est réclamé avant la date de reprise', () => {
  const f = fiche('SDT', '2026-01-10T15:00'), j = journal(CFG(), f);
  let r = lire(f, null, '2026-12-25T14:00'); assert.equal(r.mesures[0].aReprendre, true); assert.equal(r.documents.length, 0);
  j.ecrire('LEGAUX_SUIVI', { admission: '', certificateur: '', reprise: { au: '2026-12-25T14:00', maintien: '2026-01-13T14:00', juge: '2026-07-15T11:00', forme: 'HC' } }, '2026-12-25T14:00');
  r = lire(f, j.etat(), '2026-12-25T15:00'); const d = parCle(r);
  assert.equal(r.mesures[0].aReprendre, false); assert.deepEqual(Object.keys(d).sort(), ['avis:repris:1', 'college:1', 'juge:repris:1', 'maint:12', 'mens:12', 'req:repris:1']);
  assert.equal(L.fr(d['mens:12'].due), '13/01/2027'); assert.equal(L.fr(d['req:repris:1'].due), '31/12/2026'); assert.equal(L.fr(d['college:1'].due), '10/01/2027');
  // Préfet, sans la date du dernier examen : prochain quantième
  const g = fiche('SDRE', '2026-01-10T15:00'), k = journal(CFG(), g);
  k.ecrire('LEGAUX_SUIVI', { reprise: { au: '2026-12-25T14:00', forme: 'HC' } }, '2026-12-25T14:00');
  assert.equal(L.fr(parCle(lire(g, k.etat(), '2026-12-25T15:00'))['mens:1'].due), '10/01/2027');
});

test('ordre des signatures : le psychiatre avant le directeur', () => {
  const f = fiche('SDT', '2026-12-18T10:00'), c = CFG(), j = journal(c, f);
  const v = j.ecrire('LEGAUX_DOC', { doc: 'rq', ty: 'req', cle: 'req:adm', mode: 'SDT' }, '2026-12-20T09:00');
  const sig = (examen, at) => j.ecrire('LEGAUX_PAPIER', { doc: 'rq', version: v, examen, signataire: 'M. Bernard (fictif)', qualite: 'directeur', fige: {} }, at);
  assert.throws(() => sig('2026-12-20T09:00', '2026-12-20T09:00'), /psychiatre signe d’abord/);
  j.signer('av', 'avis', 'avis:adm', '2026-12-20T11:00');
  assert.throws(() => sig('2026-12-20T10:00', '2026-12-20T12:00'), /précède l’examen/);
  sig('2026-12-20T12:00', '2026-12-20T12:00'); assert.equal(parCle(lire(f, j.etat(), '2026-12-20T13:00'))['req:adm'].statut, 'signe');
  // L'avis part avec la saisine
  assert.throws(() => j.ecrire('LEGAUX_ENVOI', { doc: 'rq', date: '2026-12-20T11:00', destinataires: [{ l: 'Greffe', moyen: L.PLEX }] }, '2026-12-20T13:00'), /précéder la signature/);
  j.ecrire('LEGAUX_ENVOI', { doc: 'rq', date: '2026-12-20T13:00', destinataires: [{ l: 'Greffe', moyen: L.PLEX }], avec: ['av'] }, '2026-12-20T13:00');
  const d = parCle(lire(f, j.etat(), '2026-12-20T14:00')); assert.equal(d['req:adm'].statut, 'envoye'); assert.equal(d['avis:adm'].statut, 'envoye');
});

test('contreseing, psychiatres différents, retard noté', () => {
  const f = fiche('SPI', '2026-12-18T10:00'), c = CFG(), j = journal(c, f);
  j.ecrire('LEGAUX_SUIVI', { certificateur: 'Dr Caron (fictif)' }, '2026-12-18T11:00');
  assert.throws(() => j.signer('a', 'c24', 'c24', '2026-12-19T09:00', 'dr caron (fictif)', { mode: 'SPI' }), /certificat d’admission/);
  const v = j.etat().docs.a.version;
  const signer = (o, at) => j.ecrire('LEGAUX_PAPIER', Object.assign({ doc: 'a', version: v, examen: '2026-12-19T09:00', signataire: 'Mme Petit (fictif)', qualite: 'interne', fige: {} }, o), at || '2026-12-19T09:30');
  assert.throws(() => signer({}), /Contreseing/); signer({ aContresigner: true });
  assert.equal(parCle(lire(f, j.etat(), '2026-12-19T10:00')).c24.statut, 'contre');
  assert.throws(() => signer({ contre: true, qualite: 'interne', signataire: 'M. Autre' }), /revient à un psychiatre/);
  signer({ contre: true, qualite: 'psychiatre', signataire: 'Dr Martin (fictif)' });
  assert.equal(parCle(lire(f, j.etat(), '2026-12-19T10:00')).c24.statut, 'signe');
  assert.throws(() => j.ecrire('LEGAUX_DOC', { doc: 'a', ty: 'c24', cle: 'c24', version: v }, '2026-12-19T11:00'), /ne se modifie plus/);
  assert.throws(() => j.signer('b', 'c72', 'c72', '2026-12-21T09:00', 'Mme Petit (fictif)', { mode: 'SPI', qualite: 'psychiatre' }), /deux psychiatres différents/);
  const o = L.options(c, 'U1'), base = { ty: 'mens', op: o, maintenant: ms('2027-01-25T10:00'), mode: 'SPI', due: ms('2027-01-21T23:59') };
  const w = L.verifier(base, { examen: '2027-01-22T10:00', signataire: 'Dr Martin', qualite: 'psychiatre' }); assert.equal(w.bloque.length, 0); assert.match(w.avertit[0], /retard est noté/);
  assert.match(L.verifier(base, { examen: '2027-02-01T10:00', signataire: 'Dr Martin', qualite: 'psychiatre' }).bloque[0], /pas encore passée/);
  assert.match(L.verifier(Object.assign({}, base, { op: L.options(CFG({ U1: { qui: { mens: 'rpps' }, ou: { mens: 'tessera' } } }), 'U1') }), { examen: '2027-01-20T10:00', signataire: 'x', qualite: 'interne', papier: true }).bloque.join(), /Tessera.*psychiatre/);
});

test('partie médicale : médecin, ou secrétaire sous la dictée ; versions concurrentes refusées', () => {
  const f = fiche('SDT', '2026-12-18T10:00'), j = journal(CFG(), f), d = { doc: 'a', ty: 'c24', cle: 'c24', mode: 'SDT', textes: { 'État mental constaté': 'Texte (fictif)' } };
  assert.throws(() => j.ecrire('LEGAUX_DOC', d, '2026-12-18T12:00'), /dictée/);
  const v = j.ecrire('LEGAUX_DOC', Object.assign({ dictee: true }, d), '2026-12-18T12:00');
  assert.throws(() => j.ecrire('LEGAUX_DOC', d, '2026-12-18T12:05', ['MEDECIN']), /modifié par un autre agent/);
  assert.throws(() => j.ecrire('LEGAUX_DOC', Object.assign({}, d, { doc: 'z' }), '2026-12-18T12:05', ['MEDECIN']), /déjà commencé/);
  const signer = (role, o) => j.ecrire('LEGAUX_SIGNATURE', Object.assign({ doc: 'a', version: v, examen: '2026-12-19T09:00', signataire: 'Dr Martin (fictif)', qualite: 'psychiatre', fige: {} }, o), '2026-12-19T09:30', [role]);
  assert.throws(() => signer('SECRETAIRE'), /signer un document médical/); assert.throws(() => signer('MEDECIN'), /partie médicale est vide/);
  assert.throws(() => j.ecrire('LEGAUX_DECISION', { doc: 'a', version: v }, '2026-12-19T09:30', ['MEDECIN']), /signer pour la direction/);
  const w = j.ecrire('LEGAUX_DOC', Object.assign({}, d, { version: v, textes: { 'État mental constaté': 'a', 'Nécessité de maintenir les soins sans consentement': 'b', 'Observations du patient': 'c' } }), '2026-12-19T09:20', ['MEDECIN']);
  signer('MEDECIN', { version: w }); assert.equal(parCle(lire(f, j.etat(), '2026-12-19T10:00')).c24.statut, 'signe');
});

test('remplacement : le document signé est écarté, l’attendu revient', () => {
  const f = fiche('SDT', '2026-12-18T10:00'), j = journal(CFG(), f); j.signer('a', 'c24', 'c24', '2026-12-19T09:00');
  assert.throws(() => j.ecrire('LEGAUX_ANNULATION', { doc: 'a' }, '2026-12-19T10:00'), /motif/);
  j.ecrire('LEGAUX_ANNULATION', { doc: 'a', motif: 'Erreur de date (fictif)' }, '2026-12-19T10:00');
  assert.equal(parCle(lire(f, j.etat(), '2026-12-19T10:00')).c24.statut, 'prep'); j.signer('b', 'c24', 'c24', '2026-12-19T09:10', null, { at: '2026-12-19T10:10' });
  assert.equal(parCle(lire(f, j.etat(), '2026-12-19T11:00')).c24.doc.id, 'b');
});

test('destinataires : secret médical, information du préfet désactivée par défaut, réglages', () => {
  const o = L.options(CFG(), 'U1');
  assert.deepEqual(L.destinataires(o, 'c24', 'SDT'), ['dir', 'cdsp']); assert.deepEqual(L.destinataires(o, 'c24', 'SDRE'), ['pref', 'cdsp']);
  assert.deepEqual(L.destinataires(o, 'forme', 'SDT'), ['tiers', 'pat']); assert.deepEqual(L.destinataires(o, 'adm', 'SDT'), ['pref', 'cdsp']); assert.deepEqual(L.destinataires(o, 'linfo', 'SPI'), ['pref', 'cdsp']);
  const p = L.options(CFG({ '*': { prefet: true, envois: { 'c24|n': ['dir', 'pref', 'r1'] }, destinataires: { r1: { l: 'Agence (fictif)', moyen: 'Courrier' }, cdsp: { l: 'CDSP du département (fictif)', moyen: 'Courriel' } } } }), 'U1');
  assert.deepEqual(L.destinataires(p, 'c24', 'SDT'), ['dir', 'r1'], 'jamais de certificat au préfet'); assert.deepEqual(L.destinataires(p, 'forme', 'SDT'), ['pref', 'tiers', 'pat']);
  assert.equal(p.destinataires.cdsp.moyen, 'Courriel'); assert.equal(o.destinataires.greffe.moyen, L.PLEX);
  assert.deepEqual(L.destinataires(o, 'mens', 'SDT', { plus: ['pat'], moins: ['dir'] }), ['cdsp', 'pat']);
  const f = fiche('SDT', '2026-12-18T10:00');
  for (const [cfg, attendu] of [[CFG(), '31/12/2026 à 10 h'], [CFG({ '*': { prefet: true } }), '29/12/2026 à 10 h']]) {
    const j = journal(cfg, f); j.ecrire('LEGAUX_DOC', { doc: 's', ty: 'sortie', cle: 'sortie:s', prevue: '2026-12-31T10:00', mode: 'SDT' }, '2026-12-20T10:00');
    assert.equal(h(parCle(lire(f, j.etat(), '2026-12-20T11:00', cfg))['sortie:s'].due), attendu);
  }
});

test('isolement et contention : échéances d’Isocont, jamais recalculées ; portée limitée', () => {
  const evts = [], ev = (type, data, at) => evts.push({ v: 1, id: 'i' + evts.length, at: new Date(at).toISOString(), by: 'a1', type, data });
  ev('PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)' }, ms('2026-12-01T10:00'));
  ev('MESURE_DEBUT', { mesureId: 'M1', patientId: 'P1', service: 'U1', typeMesure: 'Isolement', debut: ms('2026-12-23T20:00'), lieu: 'CSI 1', csi: true }, ms('2026-12-23T20:05'));
  const maintenant = ms('2026-12-25T14:00'), iso = () => SIC.modules.lire('isocont.suiviJuge', IC.saisies.reduire(evts), { maintenant });
  const f = fiche('SPI', '2026-12-18T10:00'), cfg = CFG({ U1: { portee: 'iso' } });
  let d = parCle(lire(f, null, '2026-12-25T14:00', cfg, { isocont: iso() }));
  assert.deepEqual(Object.keys(d).sort(), ['iaud:M1:1', 'icert:M1:1', 'iinfo:M1:1', 'ijuge:M1:1', 'iproche:M1:1', 'isais:M1:1']);
  assert.equal(h(d['iinfo:M1:1'].due), '25/12/2026 à 20 h'); assert.equal(h(d['isais:M1:1'].due), '26/12/2026 à 20 h'); assert.equal(d['isais:M1:1'].attend, true); assert.equal(d['iproche:M1:1'].statut, 'appel');
  ev('TIERS', { mesureId: 'M1', cycle: 1, statut: 'TENTATIVE', informateur: 'IDE', date: maintenant }, maintenant);
  assert.equal(parCle(lire(f, null, '2026-12-25T14:00', cfg, { isocont: iso() }))['iproche:M1:1'].statut, 'rappel');
  ev('TIERS', { mesureId: 'M1', cycle: 1, statut: 'INFORME', personne: 'Mère', informateur: 'IDE', date: maintenant }, maintenant + 1);
  ev('JLD', { mesureId: 'M1', cycle: 1, nature: 'INFO', date: maintenant }, maintenant + 2);
  d = parCle(lire(f, null, '2026-12-25T14:00', cfg, { isocont: iso() })); assert.equal(d['iproche:M1:1'].statut, 'note'); assert.equal(d['iinfo:M1:1'].statut, 'fait');
  d = parCle(lire(f, null, '2026-12-25T14:00', CFG({ U1: { portee: 'iso', certSaisine: false, off: { iaud: true } } }), { isocont: iso() }));
  assert.equal(d['icert:M1:1'], undefined); assert.equal(d['iaud:M1:1'], undefined); assert.equal(d['isais:M1:1'].dep, undefined);
  const p = L.pieces(d['isais:M1:1'], Object.values(d), L.options(cfg, 'U1'), { decompte: true }); assert.equal(p.filter((x) => x.libelle === 'Décompte des heures')[0].etat, 'avec'); assert.ok(p.some((x) => x.etat === 'dpi'));
  // Mesure terminée avant l'échéance : la saisine n'est plus due
  ev('MESURE_FIN', { mesureId: 'M1', fin: ms('2026-12-25T18:00') }, ms('2026-12-25T18:05'));
  assert.equal(parCle(lire(f, null, '2026-12-25T19:00', cfg, { isocont: iso() }))['isais:M1:1'], undefined);
});

test('modèles : champs reconnus, à rattacher, fusion ; chaque modèle fourni est entièrement reconnu', () => {
  const o = L.options(CFG({ '*': { champs: { 'Secteur': 'sec' } } }), 'U1');
  Object.keys(L.DOCUMENTS).filter((k) => L.DOCUMENTS[k].sig).forEach((k) => {
    assert.ok(L.MODELES[k], k); L.champsDe(L.MODELES[k]).forEach((n) => assert.ok(L.nature(o, k, n), k + ' : ' + n));
    (L.DOCUMENTS[k].tx || []).forEach((n) => assert.ok(L.champsDe(L.MODELES[k]).includes(n), k + ' : ' + n));
  });
  assert.equal(L.nature(o, 'c24', 'secteur'), 'sec'); assert.equal(L.nature(o, 'c24', 'Nom du patient'), ''); assert.equal(L.nature(o, 'c24', 'nom'), 'auto');
  const l = L.fusion('# Titre {{Nom}}\nTexte {{Inconnu}} fin', { nom: 'ALPHA' });
  assert.deepEqual(l, [{ style: 'titre', segs: [{ t: 'Titre ', etat: '' }, { t: 'ALPHA', etat: 'rempli' }] }, { style: '', segs: [{ t: 'Texte ', etat: '' }, { t: '[Inconnu]', etat: 'manque' }, { t: ' fin', etat: '' }] }]);
  const d = parCle(lire(fiche('SDT', '2026-12-18T10:15'), null, '2026-12-18T12:00')), v = L.valeurs(d.c24, { patient: fiche('SDT', '2026-12-18T10:15'), libMode: () => 'Demande d’un tiers' });
  assert.equal(v['date et heure d\'admission'], '18/12/2026 à 10 h 15'); assert.equal(v['mode de soins'], 'Demande d’un tiers');
  // Au préfet, en demande d'un tiers : aucun modèle fourni n'emporte de rubrique médicale
  Object.keys(L.DOCUMENTS).filter((k) => L.DOCUMENTS[k].sig && L.proposes(L.options(CFG({ '*': { prefet: true } }), 'U1'), k, false).includes('pref')).forEach((k) => assert.equal((L.DOCUMENTS[k].tx || []).length, 0, k));
});

test('fonction livrée désactivée, module masqué ; réglage du cadre limité à ses services', () => {
  assert.throws(() => L.controler('LEGAUX_DOC', { patientId: 'P1', service: 'U1' }, { config: { services: [] }, compte: { roles: ['SECRETAIRE'] } }), /désactivée/);
  assert.equal(L.contrat.avis[0].masquerModule, true); assert.equal(L.peut('LEGAUX_DECISION', ['CADRE'], CFG()), false); assert.equal(L.peut(L.LECTURE, ['AS'], CFG()), false);
  const r = L.contrat.reglages.cadre.legaux, cadre = { roles: ['CADRE'], services: ['U1'] };
  assert.equal(r({}, { U1: { avance: 3 } }, cadre), true); assert.equal(r({}, { '*': { avance: 3 } }, cadre), false);
});

test('modèle Word repris en texte ; repère d’un document propre à chaque mesure', () => {
  const t = L.depuisWord({ blocs: [{ t: 'p', al: 'c', runs: [{ x: 'Certificat médical', g: true }] }, { t: 'p', runs: [{ x: 'Je soussigné(e), «Signataire»' }] }] });
  assert.equal(t, '# Certificat médical\nJe soussigné(e), {{Signataire}}');
  assert.equal(L.identifiant('P1', 1000, 'c24', 0), L.identifiant('P1', 1000, 'c24', 0));
  assert.equal(new Set([L.identifiant('P1', 1000, 'c24', 0), L.identifiant('P1', 1000, 'c24', 1), L.identifiant('P1', 2000, 'c24', 0), L.identifiant('P2', 1000, 'c24', 0)]).size, 4);
});

test('courrier d’isolement : admission reprise de la mesure de soins en cours', () => {
  const f = fiche('SDT', '2026-12-18T10:15'), v = L.valeurs({ ty: 'iinfo', cle: 'iinfo:M1:1', mode: 'SDT', due: null, mesure: { type: 'Isolement', debut: ms('2026-12-20T10:00') } }, { patient: f, soins: { mode: 'SDT', debut: ms('2026-12-18T10:15'), heureConnue: true, formes: [] } });
  assert.equal(v['date et heure d\'admission'], '18/12/2026 à 10 h 15'); assert.equal(v['type de mesure'], 'isolement');
});

test('notification des droits : la liste de l’article L. 3211-3 est complète', () => {
  ['le préfet', 'le juge', 'le maire', 'commission départementale', 'commission des usagers', 'Contrôleur général', 'médecin ou d’un avocat', 'courriers', 'règlement intérieur', 'droit de vote', 'religieuses ou philosophiques'].forEach((x) => assert.ok(L.MODELES.notif.includes(x), x));
});
