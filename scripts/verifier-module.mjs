// SPDX-License-Identifier: EUPL-1.2
// Contrôle d'un module d'un autre développeur (0.114.0, docs/modules.md) : règles de la charte vérifiables sans relecture.
// Usage : node scripts/verifier-module.mjs <logique.js> [interface.js…] [module.json]
// Le premier fichier déclare le contrat (registre.declarer) ; les suivants sont contrôlés sans être exécutés.
// 0.120.0 : fiche de déclaration (module.json : identifiant unique, permissions, dépendances) obligatoire, cherchée à
// côté du fichier de logique si elle n'est pas donnée ; le contrat (format 3) doit annoncer la même chose qu'elle.
// Sortie : liste des erreurs (code 1) ou « Module conforme » (code 0). Un module conforme reste à relire.
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import vm from 'node:vm';

const racine = new URL('..', import.meta.url).pathname;
const require = createRequire(import.meta.url);

const Charte = require('../app/js/charte-modules.js');
/** Erreurs de forme d'un fichier : [{ fichier, ligne, texte }] (règles partagées avec l'écran « Modules installés »). */
export function verifierSource(texte, fichier) { return Charte.verifierSource(texte, fichier); }

/** Socle chargé sous Node, comme dans la page (SIC global), avec un registre neuf contenant les modules livrés. */
function preparerSocle() {
  const g = globalThis;
  g.self = g;
  const SIC = g.SIC = { VERSION: /VERSION = '([^']+)'/.exec(readFileSync(join(racine, 'app/js/version.js'), 'utf8'))[1] };
  SIC.rules = require('../app/js/rules.js');
  SIC.crypto = require('../app/js/crypto.js');
  SIC.model = require('../app/js/model.js');
  SIC.noyauJournal = require('../app/js/noyau-journal.js');
  SIC.droits = require('../app/js/droits.js');
  SIC.permissions = require('../app/js/permissions.js');
  SIC.modules = require('../app/js/modules.js');
  SIC.validations = require('../app/js/validations.js');
  SIC.conservation = require('../app/js/conservation.js');
  // Modules livrés : identifiants, types de saisie, fournitures et préfixes déjà pris
  ['isocont', 'patients', 'agenda', 'vehicules', 'travaux', 'retours', 'controles', 'audits', 'formations', 'heures', 'clinique', 'prescriptions', 'secours', 'transmissions', 'observations', 'social', 'recueil', 'legaux', 'conges', 'messagerie', 'documents', 'salles', 'infos', 'equipe', 'suivi', 'vue']
    .forEach((m) => { try { require('../app/js/module-' + m + '.js'); } catch (e) { /* module livré qui demande l'interface : ignoré */ } });
  return SIC;
}

/** Contrôle complet : forme des fichiers, puis déclaration du contrat et jeu de démonstration. */
export function verifierModule(fichiersDonnes) {
  const err = [];
  let json = fichiersDonnes.filter((f) => basename(f) === 'module.json')[0];
  const fichiers = fichiersDonnes.filter((f) => basename(f) !== 'module.json');
  if (!json && fichiers.length && existsSync(join(dirname(fichiers[0]), 'module.json'))) json = join(dirname(fichiers[0]), 'module.json');
  const textes = fichiers.map((f) => ({ f, t: readFileSync(f, 'utf8') }));
  textes.forEach(({ f, t }) => err.push(...verifierSource(t, basename(f))));
  if (!textes.length) return { erreurs: [{ fichier: '', ligne: 0, texte: 'aucun fichier' }], contrat: null };
  const SIC = preparerSocle(), avant = SIC.modules.liste().map((m) => m.id);
  let contrat = null;
  try {
    vm.runInThisContext(textes[0].t, { filename: textes[0].f });
    const nouveaux = SIC.modules.liste().filter((m) => avant.indexOf(m.id) < 0);
    if (nouveaux.length !== 1) throw new Error(nouveaux.length ? 'un fichier déclare un seul module' : 'aucun module déclaré (registre.declarer)');
    contrat = nouveaux[0];
  } catch (e) { err.push({ fichier: basename(textes[0].f), ligne: 0, texte: 'déclaration refusée : ' + e.message }); }
  let fiche = null;
  if (!json) err.push({ fichier: 'module.json', ligne: 0, texte: 'fiche de déclaration absente (identifiant unique, permissions, dépendances)' });
  else {
    try { fiche = JSON.parse(readFileSync(json, 'utf8')); } catch (e) { err.push({ fichier: 'module.json', ligne: 0, texte: 'fiche illisible (JSON) : ' + e.message }); }
    if (fiche) SIC.permissions.verifierFiche(fiche, contrat && contrat.id).forEach((t) => err.push({ fichier: 'module.json', ligne: 0, texte: t }));
  }
  if (contrat) {
    if (contrat.contrat !== 3) err.push({ fichier: basename(textes[0].f), ligne: 0, texte: 'format de contrat 3 attendu (contrat: 3)' });
    if (fiche && contrat.contrat === 3) {
      const ecarts = SIC.permissions.comparer(fiche, contrat);
      if (ecarts.length) err.push({ fichier: 'module.json', ligne: 0, texte: 'la fiche et le contrat n’annoncent pas la même chose : ' + ecarts.join(', ') });
      ['libelle', 'auteur', 'licence'].forEach((k) => { if (fiche[k] !== contrat[k]) err.push({ fichier: 'module.json', ligne: 0, texte: k + ' différent du contrat' }); });
    }
    if (SIC.modules.modulesManquants().some((b) => b.module === contrat.id && b.obligatoire)) err.push({ fichier: basename(textes[0].f), ligne: 0, texte: 'module requis absent des modules livrés' });
    if (SIC.modules.besoinsManquants().some((b) => b.module === contrat.id && b.obligatoire)) err.push({ fichier: basename(textes[0].f), ligne: 0, texte: 'besoin obligatoire non fourni par les modules livrés' });
    try {
      const jeu = contrat.formation.generer({ services: [{ code: 'U1', libelle: 'Unité 1 (fictive)' }] });
      if (!Array.isArray(jeu) || !jeu.length) throw new Error('liste de saisies vide');
      jeu.forEach((x) => { if (!x || contrat.saisies.types.indexOf(x.type) < 0) throw new Error('saisie d’un type étranger au module : ' + (x && x.type)); });
      if (!/\(fictif|\(fictive/.test(JSON.stringify(jeu))) throw new Error('données à marquer « (fictif) »');
      contrat.saisies.reduire(jeu.map((x, i) => Object.assign({ id: 'F' + i, by: 'demo', n: i }, x)));
    } catch (e) { err.push({ fichier: basename(textes[0].f), ligne: 0, texte: 'jeu de démonstration : ' + e.message }); }
  }
  return { erreurs: err, contrat };
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const fichiers = process.argv.slice(2);
  if (!fichiers.length) { console.log('Usage : node scripts/verifier-module.mjs <logique.js> [interface.js…]'); process.exit(2); }
  const { erreurs, contrat } = verifierModule(fichiers);
  erreurs.forEach((e) => console.log('✗ ' + e.fichier + (e.ligne ? ' ligne ' + e.ligne : '') + ' : ' + e.texte));
  if (erreurs.length) { console.log(erreurs.length + ' erreur(s).'); process.exit(1); }
  console.log('Module conforme : ' + contrat.libelle + ' ' + contrat.version + ' (' + contrat.id + '). Reste la relecture (docs/modules.md § Relecture).');
}
