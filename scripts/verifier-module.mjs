// SPDX-License-Identifier: EUPL-1.2
// Contrôle d'un module d'un autre développeur (0.114.0, docs/modules.md) : règles de la charte vérifiables sans relecture.
// Usage : node scripts/verifier-module.mjs <logique.js> [interface.js…]
// Le premier fichier déclare le contrat (registre.declarer) ; les suivants sont contrôlés sans être exécutés.
// Sortie : liste des erreurs (code 1) ou « Module conforme » (code 0). Un module conforme reste à relire.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import vm from 'node:vm';

const racine = new URL('..', import.meta.url).pathname;
const require = createRequire(import.meta.url);

/** Règles lues dans le texte du fichier (commentaires retirés, sauf l'en-tête de licence). */
const INTERDITS = [
  [/\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b|\bdocument\.write\b/, 'HTML interprété (innerHTML, outerHTML, insertAdjacentHTML, document.write) : construire le DOM avec h()'],
  [/setAttribute\(\s*['"]style['"]|\bstyle\s*:\s*['"]|\.cssText\b/, 'attribut style (refusé par la règle de sécurité de la page) : classes CSS ou propriétés une à une'],
  [/(^|[^.\w])(alert|confirm|prompt)\s*\(/, 'alert, confirm ou prompt : SIC.ui.alerte, SIC.ui.confirmer, SIC.ui.demander'],
  [/\beval\s*\(|\bnew\s+Function\b|\bset(Timeout|Interval)\s*\(\s*['"`]/, 'code construit à partir d’un texte (eval, new Function)'],
  [/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|\bsendBeacon\b|\bimportScripts\b|\bimport\s*\(|\bRTCPeerConnection\b/, 'connexion sortante (aucune n’est permise : les données ne quittent pas le réseau de l’hôpital)'],
  [/https?:\/\//, 'adresse web dans le code (aucun script ni service extérieur)'],
  [/<script|createElement\(\s*['"](script|iframe|object|embed)['"]/, 'chargement de script ou de cadre'],
  [/\b(trousseau|coffre|privee8|cleDonnees|cleV1|enveloppes?)\b|SIC\.(crypto|Dossier|trousseau|comptes|attestation|signatures)\b/, 'accès aux clés, au coffre ou aux comptes (réservés au socle)'],
  [/\brequire\s*\(/, 'require : un module ne lit le socle que par SIC'],
  [/\blocalStorage\b|\bindexedDB\b|\bsessionStorage\b/, 'stockage du navigateur (préférences : celles de la session ; données : le journal du module)']
];
function sansCommentaires(t) {
  // Retire les commentaires sans toucher aux chaînes (approximation suffisante pour des fichiers lisibles)
  let res = '', i = 0, chaine = null;
  while (i < t.length) {
    const c = t[i], n = t[i + 1];
    if (chaine) { res += c; if (c === '\\') { res += n || ''; i += 2; continue; } if (c === chaine) chaine = null; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { chaine = c; res += c; i++; continue; }
    if (c === '/' && n === '/') { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < t.length && !(t[i] === '*' && t[i + 1] === '/')) { if (t[i] === '\n') res += '\n'; i++; } i += 2; continue; }
    res += c; i++;
  }
  return res;
}
/** Erreurs de forme d'un fichier : [{ fichier, ligne, texte }]. */
export function verifierSource(texte, fichier) {
  const err = [];
  if (!/^\/\/ SPDX-License-Identifier: \S+/.test(texte)) err.push({ fichier, ligne: 1, texte: 'en-tête de licence absent (« // SPDX-License-Identifier: EUPL-1.2 » en première ligne)' });
  const lignes = sansCommentaires(texte).split('\n');
  // Seule exception : l'adresse du dépôt du module, déclarée dans le contrat (`depot:`), jamais utilisée par le code
  lignes.forEach((l, i) => INTERDITS.forEach(([motif, msg]) => { if (motif.test(/^\s*depot\s*:/.test(l) ? l.replace(/https?:\/\/[^'"]*/, '') : l)) err.push({ fichier, ligne: i + 1, texte: msg }); }));
  return err;
}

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
  SIC.modules = require('../app/js/modules.js');
  SIC.validations = require('../app/js/validations.js');
  SIC.conservation = require('../app/js/conservation.js');
  // Modules livrés : identifiants, types de saisie, fournitures et préfixes déjà pris
  ['isocont', 'patients', 'agenda', 'vehicules', 'travaux', 'retours', 'controles', 'audits', 'formations', 'heures', 'clinique', 'conges', 'messagerie', 'documents', 'salles', 'infos', 'equipe', 'suivi', 'vue']
    .forEach((m) => { try { require('../app/js/module-' + m + '.js'); } catch (e) { /* module livré qui demande l'interface : ignoré */ } });
  return SIC;
}

/** Contrôle complet : forme des fichiers, puis déclaration du contrat et jeu de démonstration. */
export function verifierModule(fichiers) {
  const err = [];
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
  if (contrat) {
    if (contrat.contrat !== 2) err.push({ fichier: basename(textes[0].f), ligne: 0, texte: 'format de contrat 2 attendu (contrat: 2)' });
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
