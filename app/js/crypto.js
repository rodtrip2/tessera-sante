// SPDX-License-Identifier: EUPL-1.2
/*
 * Chiffrement — Web Crypto API uniquement (aucune bibliothèque externe).
 *  - Clé de données : AES-GCM 256 bits, tirée au hasard à l'initialisation.
 *  - Chaque fichier : en-tête "SIC1" + IV aléatoire 96 bits + texte chiffré authentifié.
 *  - La clé de données est « emballée » par plusieurs moyens de déblocage :
 *      mot de passe (PBKDF2-SHA256), clé de sécurité (WebAuthn PRF), code de secours.
 * Utilisable dans le navigateur (window.SIC.crypto) et dans Node ≥ 20 (globalThis.crypto).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).crypto = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var subtle = globalThis.crypto.subtle;
  var enc = new TextEncoder(), dec = new TextDecoder();
  var MAGIC = enc.encode('SIC1');
  // En-tête version 2 (étape 4) : « SIC2 » + numéro de génération de la clé (4 octets, gros-boutiste).
  // Un fichier « SIC1 » est lu comme génération 1 : aucun fichier existant n'est rechiffré.
  var MAGIC2 = enc.encode('SIC2');
  var ITERATIONS_MDP = 600000;     // recommandation OWASP pour PBKDF2-SHA256
  var ITERATIONS_SECOURS = 100000; // code de secours : 100 bits d'aléa, moins d'itérations suffisent

  // ------------------------------------------------ Algorithmes (crypto-agilité, lot PQ-2, 0.97.0)
  // Chaque objet chiffré ou signé dit avec quel algorithme il l'a été, pour pouvoir en ajouter un (post-quantique
  // hybride : lots PQ-3 à PQ-5, docs/cryptographie.md) sans rien rechiffrer ni casser la lecture de l'existant.
  //   enveloppe  champ `alg` de chaque enveloppe ; absent (avant 0.97.0) : algorithme par défaut
  //   kdf        champ `kdf` de chaque emballage (mot de passe, code de secours, clé de sécurité) ; absent : par défaut
  //   courbe     parties publiques (texte) ; signature : signatures (texte) — préfixe facultatif « <alg>: » devant le
  //              base64 (qui ne contient jamais « : ») ; sans préfixe : par défaut. Les algorithmes par défaut s'écrivent
  //              sans préfixe : l'état attesté et les signatures existantes restent identiques.
  //   fichiers   l'en-tête « SIC1 » / « SIC2 » désigne AES-GCM 256 ; un autre chiffrement aurait son propre en-tête.
  // Un algorithme inconnu est refusé (jamais remplacé par celui par défaut). Règle pour tout algorithme ajouté : son
  // identifiant entre dans les données authentifiées et dans la dérivation (HKDF), pour qu'un identifiant retiré ou
  // changé ne puisse pas faire lire l'objet avec un algorithme plus faible.
  var ALGOS = {
    enveloppe: { defaut: 'ecdh-p256', connus: ['ecdh-p256', 'ecdh-p256+ml-kem-1024', 'ecdh-p384', 'ecdh-p384+ml-kem-1024'] },
    kem: { defaut: 'ml-kem-1024', connus: ['ml-kem-1024'] },
    kdf: { defaut: 'pbkdf2-sha256', connus: ['pbkdf2-sha256', 'hkdf-sha256'] },
    courbe: { defaut: 'p256', connus: ['p256', 'p384'] },
    signature: { defaut: 'ecdsa-p256-sha256', connus: ['ecdsa-p256-sha256', 'ecdsa-p384-sha384'] }
  };
  /** Algorithme d'un objet (`valeur` lue, absente : celui par défaut) ; un algorithme inconnu lève une erreur. */
  function algorithme(famille, valeur, defaut) {
    var f = ALGOS[famille];
    if (!f) throw new Error('Famille d\'algorithmes inconnue : ' + famille + '.');
    var a = valeur === undefined || valeur === null || valeur === '' ? (defaut || f.defaut) : valeur;
    if (f.connus.indexOf(a) < 0) throw new Error('Algorithme inconnu (' + famille + ' : ' + a + ') : cet objet a été écrit par une version plus récente de Tessera.');
    return a;
  }
  /** Exige l'algorithme `attendu` pour cet usage (un algorithme connu mais d'un autre usage est refusé aussi). */
  function exiger(famille, valeur, attendu) {
    var a = algorithme(famille, valeur, attendu);
    if (a !== attendu) throw new Error('Algorithme inattendu (' + famille + ' : ' + a + ').');
    return a;
  }
  /** Sépare le préfixe d'algorithme d'un texte (partie publique, signature) : { alg, b64 }. */
  function decouper(famille, texte) {
    var s = String(texte), i = s.indexOf(':');
    return i < 0 ? { alg: algorithme(famille), b64: s } : { alg: algorithme(famille, s.slice(0, i)), b64: s.slice(i + 1) };
  }

  function aleatoire(n) { return globalThis.crypto.getRandomValues(new Uint8Array(n)); }

  function b64(u8) {
    var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }
  function deb64(s) {
    var b = atob(s), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  /**
   * Identifiant de connexion masqué dans le coffre (constat S9 de l'audit, 0.104.0) : SHA-256 du sel propre au coffre et
   * de l'identifiant. Le coffre ne montre plus la liste des identifiants ; la connexion retrouve l'emballage par ce calcul.
   * Limite : un identifiant se devine souvent d'après le nom ; ce masquage évite la lecture directe, la protection
   * reste le mot de passe (PBKDF2).
   */
  async function identifiantMasque(sel, login) {
    var d = await subtle.digest('SHA-256', new TextEncoder().encode('Tessera-identifiant\u0000' + String(sel || '') + '\u0000' + String(login || '').trim().toLowerCase()));
    return 'sha256:' + b64(new Uint8Array(d));
  }
  function hex(u8) { return Array.prototype.map.call(u8, function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }

  async function nouvelleCleDonnees() {
    return subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  }

  /**
   * Chiffre des octets. Sans `generation` : en-tête « SIC1 » (format d'origine). Avec `generation` (entier ≥ 1) :
   * en-tête « SIC2 » portant ce numéro, lié au contenu par les données authentifiées (un numéro altéré est refusé).
   */
  /** Jeu de clés (trousseau.js) : { courante, cle(g) } ; écrit avec la génération courante (null : format d'origine). */
  function estJeu(c) { return !!c && typeof c === 'object' && typeof c.cle === 'function'; }

  async function chiffrerOctets(cle, octets, aad, generation) {
    if (estJeu(cle)) { generation = cle.courante; cle = await cle.cle(cle.courante || 1); if (!cle) throw new Error('Clé de la génération courante absente du trousseau.'); }
    var iv = aleatoire(12), v2 = generation !== undefined && generation !== null;
    if (v2 && !(Number.isInteger(generation) && generation >= 1 && generation < 4294967296)) throw new Error('Numéro de génération invalide.');
    var ad = enc.encode((aad || '') + (v2 ? '|g' + generation : ''));
    var ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: ad }, cle, octets));
    var tete = v2 ? 8 : 4, out = new Uint8Array(tete + 12 + ct.length);
    if (v2) { out.set(MAGIC2, 0); new DataView(out.buffer).setUint32(4, generation, false); } else out.set(MAGIC, 0);
    out.set(iv, tete); out.set(ct, tete + 12);
    return out;
  }

  /** Génération de la clé qui a chiffré un fichier : 1 pour l'en-tête d'origine, le numéro porté pour « SIC2 ». */
  function generationFichier(donnees) {
    var u = new Uint8Array(donnees), i;
    for (i = 0; i < 4 && u[i] === MAGIC[i]; i++);
    if (i === 4) return 1;
    for (i = 0; i < 4 && u[i] === MAGIC2[i]; i++);
    if (i === 4 && u.length >= 8) return new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(4, false);
    throw new Error('Fichier non reconnu');
  }

  /**
   * Déchiffre des octets (les deux en-têtes). `cle` : une clé AES-GCM, ou une fonction qui rend la clé d'une
   * génération (trousseau) ; elle peut renvoyer une promesse.
   */
  async function dechiffrerOctets(cle, donnees, aad) {
    var u = new Uint8Array(donnees), g = generationFichier(u), v2 = u[3] === MAGIC2[3];
    var tete = v2 ? 8 : 4;
    var k = estJeu(cle) ? await cle.cle(g) : typeof cle === 'function' ? await cle(g) : cle;
    if (!k) throw new Error('Clé de la génération ' + g + ' absente du trousseau.');
    var ad = enc.encode((aad || '') + (v2 ? '|g' + g : ''));
    return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: u.slice(tete, tete + 12), additionalData: ad }, k, u.slice(tete + 12)));
  }

  /** Clé brute en base 64 (pour la ranger chiffrée dans le coffre) et inverse. */
  async function exporterCle(cle) { return b64(new Uint8Array(await subtle.exportKey('raw', cle))); }
  async function importerCle(texte) { return subtle.importKey('raw', deb64(texte), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']); }

  async function chiffrerJSON(cle, objet, aad, generation) { return chiffrerOctets(cle, enc.encode(JSON.stringify(objet)), aad, generation); }
  async function dechiffrerJSON(cle, donnees, aad) { return JSON.parse(dec.decode(await dechiffrerOctets(cle, donnees, aad))); }

  // ----------------------------------------------------------- Emballage
  async function cleDepuisSecret(secretOctets, sel, iterations) {
    var base = await subtle.importKey('raw', secretOctets, 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: iterations, hash: 'SHA-256' }, base,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function cleDepuisPRF(prfOctets, sel) {
    var base = await subtle.importKey('raw', prfOctets, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: sel, info: enc.encode('SIC cle de securite') }, base,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  /** Emballe une clé AES-GCM, ou des octets bruts (ex. la partie privée d'une clé personnelle, étape 4). */
  async function emballer(cleDonnees, cleEmballage) {
    var brut = cleDonnees instanceof Uint8Array ? cleDonnees : new Uint8Array(await subtle.exportKey('raw', cleDonnees));
    return b64(await chiffrerOctets(cleEmballage, brut, 'emballage'));
  }

  /** Inverse d'`emballer` : clé AES-GCM, ou octets bruts si `brut`. */
  async function deballer(emballee, cleEmballage, brut) {
    var octets = await dechiffrerOctets(cleEmballage, deb64(emballee), 'emballage');
    return brut ? octets : subtle.importKey('raw', octets, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
  }

  /** Emballage par mot de passe → objet stockable dans le coffre. */
  /** `iterations` réduit est réservé aux mots de passe provisoires tirés au hasard (80 bits d'aléa). */
  async function emballerMotDePasse(cleDonnees, motDePasse, iterations) {
    var sel = aleatoire(16), it = iterations || ITERATIONS_MDP;
    var k = await cleDepuisSecret(enc.encode(motDePasse.normalize('NFC')), sel, it);
    return { methode: 'mdp', kdf: 'pbkdf2-sha256', sel: b64(sel), iterations: it, cle: await emballer(cleDonnees, k) };
  }

  async function deballerMotDePasse(emb, motDePasse, brut) {
    exiger('kdf', emb.kdf, 'pbkdf2-sha256');
    var k = await cleDepuisSecret(enc.encode(motDePasse.normalize('NFC')), deb64(emb.sel), emb.iterations);
    return deballer(emb.cle, k, brut);
  }

  // Code de secours : 20 caractères (alphabet sans ambiguïté), 100 bits d'aléa.
  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function nouveauCodeSecours() {
    var a = aleatoire(20), s = '';
    for (var i = 0; i < 20; i++) s += ALPHABET[a[i] % 32];
    return s.match(/.{4}/g).join('-');
  }
  /** Mot de passe provisoire : 16 caractères sans ambiguïté (80 bits), ex. « k7mp-2qxa-9fht-w3cd ». */
  var ALPHABET_MDP = 'abcdefghjkmnpqrstuvwxyz23456789';
  function nouveauMotDePasseProvisoire() {
    var a = aleatoire(16), s = '';
    for (var i = 0; i < 16; i++) s += ALPHABET_MDP[a[i] % 31];
    return s.match(/.{4}/g).join('-');
  }
  function normaliserCode(code) { return code.toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  async function emballerCodeSecours(cleDonnees, code) {
    var sel = aleatoire(16);
    var k = await cleDepuisSecret(enc.encode(normaliserCode(code)), sel, ITERATIONS_SECOURS);
    return { methode: 'secours', kdf: 'pbkdf2-sha256', sel: b64(sel), iterations: ITERATIONS_SECOURS, cle: await emballer(cleDonnees, k) };
  }

  async function deballerCodeSecours(emb, code, brut) {
    exiger('kdf', emb.kdf, 'pbkdf2-sha256');
    var k = await cleDepuisSecret(enc.encode(normaliserCode(code)), deb64(emb.sel), emb.iterations);
    return deballer(emb.cle, k, brut);
  }

  // ------------------------------------------------ Clé de sécurité (PRF)
  function webauthnDisponible() {
    return typeof window !== 'undefined' && window.isSecureContext && !!window.PublicKeyCredential &&
      location.protocol !== 'file:';
  }

  /**
   * Enregistre une clé de sécurité et tire sa clé d'emballage du secret PRF. `uv` : code de la clé exigé (0.75.0) — le
   * secret PRF d'une clé n'est pas le même avec et sans vérification de l'utilisateur : le choix est gardé avec la clé.
   * Retourne { idCredential, selPRF, sel, libelle, rpId, uv, k (clé d'emballage) }.
   */
  async function creerCleSecurite(identifiant, libelle, uv) {
    if (!webauthnDisponible()) throw new Error('Les clés de sécurité nécessitent une page servie en HTTPS (GitHub Pages ou intranet).');
    var selPRF = aleatoire(32);
    var cred = await navigator.credentials.create({
      publicKey: {
        rp: { name: 'Tessera Santé', id: location.hostname },
        user: { id: aleatoire(16), name: identifiant, displayName: libelle || identifiant },
        challenge: aleatoire(32),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'cross-platform', userVerification: uv ? 'required' : 'discouraged', residentKey: 'discouraged' },
        extensions: { prf: {} }
      }
    });
    var ext = cred.getClientExtensionResults();
    if (!ext.prf || ext.prf.enabled === false) throw new Error("Cette clé ou ce navigateur ne prend pas en charge l'extension PRF (YubiKey 5, firmware 5.2 ou plus, Chrome ou Edge récents).");
    var idCred = new Uint8Array(cred.rawId);
    var prf = await evaluerPRF([idCred], selPRF, null, uv);
    var sel = aleatoire(16);
    return { idCredential: b64(idCred), selPRF: b64(selPRF), sel: b64(sel), libelle: libelle || 'Clé de sécurité', rpId: location.hostname, uv: !!uv, k: await cleDepuisPRF(prf.secret, sel) };
  }
  /** Enregistre une clé de sécurité et emballe la clé de données avec son secret PRF. */
  async function emballerCleSecurite(cleDonnees, identifiant, libelle, uv) {
    var f = await creerCleSecurite(identifiant, libelle, uv);
    var emb = { methode: 'cle', kdf: 'hkdf-sha256', idCredential: f.idCredential, selPRF: f.selPRF, sel: f.sel, libelle: f.libelle, rpId: f.rpId, cle: await emballer(cleDonnees, f.k) };
    if (f.uv) emb.uv = true;
    return emb;
  }

  async function evaluerPRF(idsCredentials, selPRF, parCredential, uv) {
    var opts = {
      challenge: aleatoire(32),
      rpId: location.hostname,
      allowCredentials: idsCredentials.map(function (id) { return { type: 'public-key', id: id }; }),
      userVerification: uv ? 'required' : 'discouraged',
      extensions: { prf: parCredential ? { evalByCredential: parCredential } : { eval: { first: selPRF } } }
    };
    var a = await navigator.credentials.get({ publicKey: opts });
    var r = a.getClientExtensionResults();
    if (!r.prf || !r.prf.results || !r.prf.results.first) throw new Error("La clé n'a pas renvoyé de secret PRF.");
    return { idCredential: new Uint8Array(a.rawId), secret: new Uint8Array(r.prf.results.first) };
  }
  /**
   * Fait évaluer l'une des clés décrites (`cles` : [{ idCredential, selPRF, sel, rpId, uv }]) : { cle (la description
   * retenue), k (clé d'emballage) }. Les clés enregistrées avec le code et sans le code ne s'évaluent pas ensemble :
   * `uvPrefere` choisit le groupe quand les deux existent.
   */
  async function evaluerCles(cles, uvPrefere) {
    if (!webauthnDisponible()) throw new Error('Les clés de sécurité nécessitent une page servie en HTTPS.');
    var utilisables = cles.filter(function (e) { return e.rpId === location.hostname; });
    if (!utilisables.length) throw new Error("Aucune clé de sécurité n'est enregistrée pour cette adresse (" + location.hostname + ').');
    var avec = utilisables.filter(function (e) { return e.uv; }), sans = utilisables.filter(function (e) { return !e.uv; });
    var uv = avec.length && (uvPrefere || !sans.length), groupe = uv ? avec : sans;
    var parCred = {};
    groupe.forEach(function (e) { parCred[e.idCredential.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')] = { first: deb64(e.selPRF) }; });
    var res = await evaluerPRF(groupe.map(function (e) { return deb64(e.idCredential); }), null, parCred, uv);
    var idB64 = b64(res.idCredential);
    var cle = groupe.filter(function (e) { return e.idCredential === idB64; })[0];
    if (!cle) throw new Error('Clé non reconnue.');
    exiger('kdf', cle.kdf, 'hkdf-sha256');
    return { cle: cle, k: await cleDepuisPRF(res.secret, deb64(cle.sel)) };
  }

  /** Déverrouille avec l'une des clés de sécurité enregistrées (liste d'emballages 'cle'). */
  async function deballerCleSecurite(emballages, brut, uvPrefere) {
    var r = await evaluerCles(emballages, uvPrefere);
    return { cle: await deballer(r.cle.cle, r.k, brut), emballage: r.cle };
  }

  // ------------------------------------------------ Second facteur : mot de passe et clé de sécurité (0.75.0)
  /**
   * Ajoute à un emballage par mot de passe une seconde enveloppe, fermée par la clé de sécurité (`facteur` : résultat de
   * `creerCleSecurite` ou d'`evaluerCles`) : il faut la clé pour atteindre l'enveloppe du mot de passe, puis le mot de
   * passe pour l'ouvrir. Sans la clé, aucun essai de mot de passe n'est possible, même avec une copie du coffre.
   */
  async function surEmballer(emb, facteur) {
    var d = facteur.cle || facteur;
    emb.cle = b64(await chiffrerOctets(facteur.k, deb64(emb.cle), 'emballage double'));
    emb.cle2 = { idCredential: d.idCredential, selPRF: d.selPRF, sel: d.sel, libelle: d.libelle || 'Clé de sécurité', rpId: d.rpId, uv: !!d.uv };
    return emb;
  }
  /** Ouvre un emballage à deux enveloppes : `k` clé d'emballage tirée de la clé de sécurité, puis le mot de passe. */
  async function deballerDouble(emb, k, motDePasse, brut) {
    var interne = await dechiffrerOctets(k, deb64(emb.cle), 'emballage double');
    return deballerMotDePasse({ sel: emb.sel, iterations: emb.iterations, cle: b64(interne) }, motDePasse, brut);
  }

  /**
   * Plusieurs clés de sécurité pour un même mot de passe (0.110.0) : copie d'un emballage à deux enveloppes, refermée par
   * une autre clé (`facteur`). `k` : clé d'emballage de la clé déjà associée, qui ouvre la première enveloppe. L'enveloppe
   * du mot de passe est reprise telle quelle : même mot de passe, aucun calcul PBKDF2, aucune donnée en clair.
   */
  async function copierDouble(emb, k, facteur) {
    var interne = await dechiffrerOctets(k, deb64(emb.cle), 'emballage double');
    var n = {};
    Object.keys(emb).forEach(function (c) { if (c !== 'id' && c !== 'cle2' && c !== 'cle') n[c] = emb[c]; });
    n.cle = b64(interne);
    return surEmballer(n, facteur);
  }

  // ------------------------------------------------ Trousseau (étape 4 du plan d'architecture)
  // Briques standard de Web Crypto uniquement : ECDH, HKDF-SHA-256, AES-GCM 256.
  // Courbes (lot PQ-3, 0.107.0) : P-256 par défaut, P-384 possible pour les nouvelles clés. Une partie publique P-384
  // s'écrit « p384:<base64> », une signature P-384 « ecdsa-p384-sha384:<base64> » ; tout ce qui est en P-256 reste écrit
  // et calculé exactement comme avant (aucun objet existant ne change). La courbe d'une clé se lit sur la clé elle-même
  // (préfixe de la partie publique, identifiant de courbe de la partie privée PKCS #8, CryptoKey) : deux clés de courbes
  // différentes ne peuvent pas calculer de secret commun, ce qui est refusé avec un message clair.
  var PKCS8_P256 = [0x30, 0x41, 0x02, 0x01, 0x00, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x04, 0x27, 0x30, 0x25, 0x02, 0x01, 0x01, 0x04, 0x20];
  var PKCS8_P384 = [0x30, 0x4e, 0x02, 0x01, 0x00, 0x30, 0x10, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x05, 0x2b, 0x81, 0x04, 0x00, 0x22, 0x04, 0x37, 0x30, 0x35, 0x02, 0x01, 0x01, 0x04, 0x30];
  var COURBES = {
    p256: { id: 'p256', nom: 'P-256', bits: 256, octets: 32, hachage: 'SHA-256', signature: 'ecdsa-p256-sha256', enveloppe: 'ecdh-p256', hybride: 'ecdh-p256+ml-kem-1024',
      brut: 65, pkcs8: PKCS8_P256, oid: [0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07], ordre: 'ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551' },
    p384: { id: 'p384', nom: 'P-384', bits: 384, octets: 48, hachage: 'SHA-384', signature: 'ecdsa-p384-sha384', enveloppe: 'ecdh-p384', hybride: 'ecdh-p384+ml-kem-1024',
      brut: 97, pkcs8: PKCS8_P384, oid: [0x06, 0x05, 0x2b, 0x81, 0x04, 0x00, 0x22], ordre: 'ffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973' }
  };
  /** Paramètres d'une courbe (`id` : 'p256', 'p384' ; absent : par défaut). */
  function courbe(id) { return COURBES[algorithme('courbe', id)]; }
  function courbeParNom(nom) { for (var k in COURBES) if (COURBES[k].nom === nom) return COURBES[k]; throw new Error('Courbe inconnue : ' + nom + '.'); }
  /** Courbe d'une CryptoKey ECDH ou ECDSA. */
  function courbeCle(cle) { return courbeParNom(cle.algorithm.namedCurve); }
  /** Courbe d'une partie privée PKCS #8 (identifiant de courbe dans l'en-tête). */
  function courbePrivee(prive8) {
    for (var k in COURBES) {
      var oid = COURBES[k].oid;
      for (var i = 0; i + oid.length <= Math.min(prive8.length, 40); i++) {
        var j = 0; while (j < oid.length && prive8[i + j] === oid[j]) j++;
        if (j === oid.length) return COURBES[k];
      }
    }
    throw new Error('Partie privée : courbe inconnue.');
  }
  /** Courbe d'une partie publique (texte) : 'p256' ou 'p384'. */
  function courbePublique(texte) { return decouper('courbe', texte).alg; }
  function ecdh(c) { return { name: 'ECDH', namedCurve: c.nom }; }
  function ecdsa(c) { return { name: 'ECDSA', namedCurve: c.nom }; }
  function exigerMemeCourbe(a, b) { if (a.id !== b.id) throw new Error('Clés de courbes différentes (' + a.nom + ' et ' + b.nom + ') : aucun secret commun possible.'); }
  /** Partie publique brute → texte (P-256 sans préfixe, comme avant). */
  function textePublique(c, brut) {
    if (brut.length !== c.brut) throw new Error('Partie publique ' + c.nom + ' invalide.');
    return c.id === ALGOS.courbe.defaut ? b64(brut) : c.id + ':' + b64(brut);
  }
  /** Texte → { c (courbe), brut (octets) }, longueur contrôlée. */
  function lirePublique(texte) {
    var t = decouper('courbe', texte), c = COURBES[t.alg], brut = deb64(t.b64);
    if (brut.length !== c.brut) throw new Error('Partie publique ' + c.nom + ' invalide.');
    return { c: c, brut: brut };
  }

  /** Clé personnelle d'un agent (ou clé de secours) : paire ECDH (`courbe` : 'p256' par défaut, ou 'p384'). */
  async function nouvellePaire(id) { return subtle.generateKey(ecdh(courbe(id)), true, ['deriveBits']); }
  async function exporterPublique(cle) { return textePublique(courbeCle(cle), new Uint8Array(await subtle.exportKey('raw', cle))); }
  async function importerPublique(texte) { var p = lirePublique(texte); return subtle.importKey('raw', p.brut, ecdh(p.c), true, []); }
  /** Partie publique ECDSA (texte, préfixe d'algorithme facultatif) → clé de vérification. */
  async function importerPubliqueSignature(texte) { var p = lirePublique(texte); return subtle.importKey('raw', p.brut, ecdsa(p.c), false, ['verify']); }
  /** Signature (texte, préfixe facultatif) → octets ; l'algorithme doit être celui de la courbe de la clé. */
  function octetsSignature(texte, c) { var t = decouper('signature', texte); exiger('signature', t.alg, (c || COURBES.p256).signature); return deb64(t.b64); }
  /** Partie privée en octets (PKCS #8), pour l'emballer par un moyen de connexion ; à effacer après usage. */
  async function exporterPrivee(cle) { return new Uint8Array(await subtle.exportKey('pkcs8', cle)); }
  /** Partie privée importée non exportable : une fois ouverte, elle ne peut plus être recopiée depuis le navigateur. */
  async function importerPrivee(octets) { return subtle.importKey('pkcs8', octets, ecdh(courbePrivee(octets)), false, ['deriveBits']); }

  async function cleHKDF(secret, sel, info) {
    var base = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: sel, info: enc.encode(info) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  /** Clé AES-GCM d'un usage personnel (Mes tâches…), dérivée de la partie privée de la clé personnelle de l'agent. */
  async function cleUsagePersonnel(prive8, info) { return cleHKDF(prive8, enc.encode('Tessera personnel'), info); }

  /**
   * Enveloppe : chiffre des octets (une clé de droit) pour le détenteur d'une partie publique, sans connaître son
   * secret. Échange ECDH avec une paire éphémère, HKDF-SHA-256, AES-GCM. `contexte` (ex. « isocont:3:u1a2b ») est
   * lié à l'enveloppe : une enveloppe déplacée vers un autre contexte est refusée.
   */
  // P-256 : dérivation et données authentifiées d'avant 0.107.0, inchangées ; autre courbe : son algorithme y entre.
  function infoEnveloppe(c, contexte) { return c.id === 'p256' ? 'Tessera enveloppe ' + contexte : 'Tessera enveloppe|' + c.enveloppe + '|' + contexte; }
  function aadEnveloppe(c, contexte) { return c.id === 'p256' ? 'enveloppe:' + contexte : 'enveloppe:' + c.enveloppe + ':' + contexte; }
  /** Courbe d'une enveloppe (son algorithme), contrôlée contre celle de la clé du destinataire et de la clé éphémère. */
  async function courbeEnveloppe(env, privee, hybride) {
    var a = algorithme('enveloppe', env.alg), c = null;
    for (var k in COURBES) if ((hybride ? COURBES[k].hybride : COURBES[k].enveloppe) === a) c = COURBES[k];
    if (!c) throw new Error('Algorithme inattendu (enveloppe : ' + a + ').');
    exigerMemeCourbe(c, courbeCle(privee));
    var eph = await importerPublique(env.eph);
    exigerMemeCourbe(c, courbeCle(eph));
    return { c: c, eph: eph };
  }
  /** Vrai pour une enveloppe hybride (ECDH + ML-KEM), quelle que soit la courbe. */
  function estHybride(alg) { for (var k in COURBES) if (COURBES[k].hybride === alg) return true; return false; }
  async function envelopper(octets, publique, contexte) {
    var c = courbeCle(publique), eph = await nouvellePaire(c.id);
    var partage = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: publique }, eph.privateKey, c.bits));
    var sel = aleatoire(16);
    var k = await cleHKDF(partage, sel, infoEnveloppe(c, contexte));
    partage.fill(0);
    return { alg: c.enveloppe, eph: await exporterPublique(eph.publicKey), sel: b64(sel), ct: b64(await chiffrerOctets(k, octets, aadEnveloppe(c, contexte))) };
  }
  async function ouvrirEnveloppe(env, privee, contexte, kem) {
    if (estHybride(algorithme('enveloppe', env.alg))) return ouvrirEnveloppeHybride(env, privee, contexte, kem);
    var e = await courbeEnveloppe(env, privee, false);
    var partage = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: e.eph }, privee, e.c.bits));
    var k = await cleHKDF(partage, deb64(env.sel), infoEnveloppe(e.c, contexte));
    partage.fill(0);
    return dechiffrerOctets(k, deb64(env.ct), aadEnveloppe(e.c, contexte));
  }

  /** Clé maîtresse d'une clé de droit (256 bits) : détenue par l'administrateur et la clé de secours seulement. */
  function nouvelleMaitresse() { return aleatoire(32); }
  /**
   * Octets de la génération `n` d'une clé de droit (`nom` : « plateforme », « isocont »…), tirés de sa clé maîtresse
   * (HKDF-SHA-256) : toutes les générations, passées et futures, s'en déduisent ; aucune ne permet de remonter aux autres.
   */
  async function octetsGeneration(maitresse, nom, n) {
    if (!(Number.isInteger(n) && n >= 1)) throw new Error('Numéro de génération invalide.');
    var base = await subtle.importKey('raw', maitresse, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('Tessera generation'), info: enc.encode(nom + ':' + n) }, base, 256));
  }
  /** Clé AES-GCM depuis ses octets ; non exportable sauf demande (l'administrateur doit pouvoir la remettre). */
  async function importerCleOctets(octets, exportable) {
    // Garde-fou : une clé entièrement nulle trahit des octets effacés par erreur ; jamais utilisée pour chiffrer
    if (!octets || octets.length !== 32 || octets.every(function (x) { return x === 0; })) throw new Error('Clé invalide (octets absents ou effacés).');
    return subtle.importKey('raw', octets, { name: 'AES-GCM' }, !!exportable, ['encrypt', 'decrypt']);
  }

  // ------------------------------------------------ Enveloppes hybrides ECDH + ML-KEM-1024 (lot PQ-4, 0.98.0)
  // ML-KEM-1024 (FIPS 203) vient du seul fichier tiers de Tessera, app/vendor/noble-ml-kem-1024.js (version figée,
  // empreinte vérifiée par tests/bibliotheque-pq.test.js), en attendant l'interface de chiffrement des navigateurs.
  // Toujours en hybride : la clé de l'enveloppe est tirée des deux secrets (ECDH et ML-KEM) et de tout ce qui a été
  // échangé ; tant que l'un des deux tient, l'enveloppe tient. Rien n'est stocké en plus côté agent hors la graine
  // ML-KEM (64 octets) gardée avec sa partie privée dans le paquet emballé (« ANC2 »).
  var HYBRIDE = 'ecdh-p256+ml-kem-1024';
  function mlkem() {
    var lib = (typeof self !== 'undefined' && self.noblePQ) || (typeof require === 'function' ? require('../vendor/noble-ml-kem-1024.js') : null);
    if (!lib || !lib.ml_kem1024) throw new Error('Bibliothèque post-quantique absente (app/vendor/noble-ml-kem-1024.js).');
    return lib.ml_kem1024;
  }
  /** Graine ML-KEM nouvelle (64 octets d'aléa) : clé personnelle d'un agent, clé de secours. */
  function nouvelleGraineKEM() { return aleatoire(64); }
  /** Graine ML-KEM tirée d'un secret (génération d'une clé de droit : paires de groupe de la messagerie). */
  async function graineKEMDepuisOctets(octets, contexte) {
    var base = await subtle.importKey('raw', octets, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('Tessera kem'), info: enc.encode(contexte) }, base, 512));
  }
  /** Paire ML-KEM-1024 d'une graine : { publique (base64), prive (octets, à effacer) }. Même graine, même paire. */
  function paireKEM(graine) {
    if (!(graine instanceof Uint8Array) || graine.length !== 64) throw new Error('Graine ML-KEM invalide.');
    var k = mlkem().keygen(graine);
    return { publique: b64(k.publicKey), prive: k.secretKey };
  }
  /**
   * Paire ML-KEM d'une génération de clé de droit (messages, documents, coordonnées réservés à leurs destinataires,
   * 0.100.0) : recalculée par les détenteurs de la génération, partie publique attestée par l'administrateur.
   */
  async function paireKEMDepuisOctets(octets, contexte) {
    var g = await graineKEMDepuisOctets(octets, 'groupe:' + contexte), p = paireKEM(g);
    g.fill(0);
    return p;
  }
  async function cleHybride(alg, s1, s2, sel, contexte, transcription) {
    var ikm = concat(s1, s2), base = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
    ikm.fill(0);
    var info = 'Tessera enveloppe|' + alg + '|' + contexte + '|' + hex(await sha256(transcription));
    return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: sel, info: enc.encode(info) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  /**
   * Enveloppe hybride : comme `envelopper`, pour le détenteur d'une partie publique ECDH (`publique`, CryptoKey) et
   * d'une partie publique ML-KEM-1024 (`publiqueKEM`, base64). La clé dépend des deux secrets, des parties publiques
   * échangées, de l'algorithme et du contexte.
   */
  async function envelopperHybride(octets, publique, publiqueKEM, contexte) {
    var pk = deb64(publiqueKEM);
    if (pk.length !== 1568) throw new Error('Partie publique ML-KEM-1024 invalide.');
    var c = courbeCle(publique), eph = await nouvellePaire(c.id), ephRaw = new Uint8Array(await subtle.exportKey('raw', eph.publicKey));
    var s1 = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: publique }, eph.privateKey, c.bits));
    var e = mlkem().encapsulate(pk), sel = aleatoire(16);
    var k = await cleHybride(c.hybride, s1, e.sharedSecret, sel, contexte, concat(ephRaw, e.cipherText, pk));
    s1.fill(0); e.sharedSecret.fill(0);
    return { alg: c.hybride, eph: textePublique(c, ephRaw), kem: b64(e.cipherText), sel: b64(sel), ct: b64(await chiffrerOctets(k, octets, 'enveloppe:' + c.hybride + ':' + contexte)) };
  }
  /** `kem` : { publique (base64), prive (octets) }, la paire ML-KEM du destinataire. */
  async function ouvrirEnveloppeHybride(env, privee, contexte, kem) {
    if (!kem || !kem.prive || !kem.publique) throw new Error('Enveloppe post-quantique : clé ML-KEM du destinataire absente.');
    var e = await courbeEnveloppe(env, privee, true), ephRaw = lirePublique(env.eph).brut, ctk = deb64(env.kem), pk = deb64(kem.publique);
    if (ctk.length !== 1568) throw new Error('Enveloppe post-quantique invalide.');
    var s1 = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: e.eph }, privee, e.c.bits));
    var s2 = mlkem().decapsulate(ctk, kem.prive);
    var k = await cleHybride(e.c.hybride, s1, s2, deb64(env.sel), contexte, concat(ephRaw, ctk, pk));
    s1.fill(0); s2.fill(0);
    return dechiffrerOctets(k, deb64(env.ct), 'enveloppe:' + e.c.hybride + ':' + contexte);
  }

  // ------------------------------------------------ Attestation du coffre (0.5.0)
  function sign(c) { return { name: 'ECDSA', hash: c.hachage }; }
  async function sha256(octets) { return new Uint8Array(await subtle.digest('SHA-256', octets)); }
  function concat() { var n = 0, i; for (i = 0; i < arguments.length; i++) n += arguments[i].length; var o = new Uint8Array(n), k = 0; for (i = 0; i < arguments.length; i++) { o.set(arguments[i], k); k += arguments[i].length; } return o; }
  /**
   * Paire de signature ECDSA de l'attestation : { publique (texte), prive8 (PKCS #8, à effacer) }. `courbe` : 'p256'
   * (par défaut, ECDSA SHA-256) ou 'p384' (ECDSA SHA-384, lot PQ-3).
   */
  async function nouvellePaireSignature(id) {
    var c = courbe(id), p = await subtle.generateKey(ecdsa(c), true, ['sign', 'verify']);
    return { publique: textePublique(c, new Uint8Array(await subtle.exportKey('raw', p.publicKey))), prive8: new Uint8Array(await subtle.exportKey('pkcs8', p.privateKey)) };
  }
  /** Signature d'un texte ; P-256 : base64 seul (comme avant) ; P-384 : « ecdsa-p384-sha384:<base64> ». */
  async function signer(prive8, texte) {
    var c = courbePrivee(prive8), k = await subtle.importKey('pkcs8', prive8, ecdsa(c), false, ['sign']);
    var s = b64(new Uint8Array(await subtle.sign(sign(c), k, enc.encode(texte))));
    return c.id === ALGOS.courbe.defaut ? s : c.signature + ':' + s;
  }
  async function verifierSignature(publique, texte, signature) {
    try { var k = await importerPubliqueSignature(publique), c = courbeCle(k); return await subtle.verify(sign(c), k, octetsSignature(signature, c), enc.encode(texte)); }
    catch (e) { return false; }
  }
  /** `n` octets (32 par défaut) dérivés d'un secret (HKDF-SHA-256), pour un usage nommé par `info`. */
  async function deriverOctets(secret, info, n) {
    var base = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('Tessera attestation'), info: enc.encode(info) }, base, 8 * (n || 32)));
  }
  async function hmac(cle8, texte) {
    var k = await subtle.importKey('raw', cle8, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return hex(new Uint8Array(await subtle.sign('HMAC', k, enc.encode(texte))));
  }
  /**
   * Secret ECDH entre une partie privée (PKCS #8) et une partie publique (texte) : 32 octets en P-256, 48 en P-384.
   * Les deux clés doivent être de la même courbe.
   */
  async function secretPartage(prive8, publique) {
    var c = courbePrivee(prive8), pub = await importerPublique(publique);
    exigerMemeCourbe(c, courbeCle(pub));
    var k = await subtle.importKey('pkcs8', prive8, ecdh(c), false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: pub }, k, c.bits));
  }
  /** Partie publique (texte) d'une partie privée PKCS #8, de sa courbe : 'ECDSA' ou 'ECDH'. */
  async function publiqueDePrivee(prive8, algo) {
    var c = courbePrivee(prive8);
    var k = await subtle.importKey('pkcs8', prive8, algo === 'ECDSA' ? ecdsa(c) : ecdh(c), true, algo === 'ECDSA' ? ['sign'] : ['deriveBits']);
    var j = await subtle.exportKey('jwk', k), x = deb64(j.x.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - j.x.length % 4) % 4)), y = deb64(j.y.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - j.y.length % 4) % 4));
    return textePublique(c, concat(new Uint8Array([4]), x, y));
  }
  /**
   * Paire ECDH (P-256 par défaut) tirée d'une génération d'une clé de droit (messagerie, 0.24.0) : la partie privée se recalcule à
   * partir des octets de la génération (seuls ses détenteurs l'ont), la partie publique est attestée par
   * l'administrateur. Permet d'écrire à un groupe dont on n'est pas membre. Retourne { privee, publique (b64) }.
   */
  /**
   * Partie privée PKCS #8 tirée d'un secret, sur la courbe `c` (scalaire dans [1, n - 1] ; nouvel essai sinon,
   * probabilité ~2^-32). P-256 : dérivation d'avant 0.107.0, inchangée ; P-384 : 48 octets, usage distinct.
   */
  async function priveeDepuisOctets(octets, prefixe, contexte, c) {
    for (var i = 0; i < 8; i++) {
      var info = prefixe + (c.id === 'p256' ? '' : c.id + ' ') + contexte + (i ? ':' + i : '');
      var d = await deriverOctets(octets, info, c.octets), h = hex(d);
      if (h === '0'.repeat(2 * c.octets) || h >= c.ordre) { d.fill(0); continue; }
      var der = new Uint8Array(c.pkcs8.length + c.octets); der.set(c.pkcs8); der.set(d, c.pkcs8.length); d.fill(0);
      return der;
    }
    return null;
  }
  async function paireDepuisOctets(octets, contexte, id) {
    var c = courbe(id), der = await priveeDepuisOctets(octets, 'Tessera paire ', contexte, c);
    if (!der) throw new Error('Paire de clés impossible à tirer.');
    var publique = await publiqueDePrivee(der);
    var privee = await subtle.importKey('pkcs8', der, ecdh(c), false, ['deriveBits']);
    der.fill(0);
    return { privee: privee, publique: publique };
  }
  /**
   * Paire de signature ECDSA (P-256 par défaut) tirée d'un secret (signature des saisies, 0.72.0) : la partie privée se recalcule à
   * partir du secret (clé personnelle de l'agent), rien n'est stocké. Retourne { prive8 (PKCS #8, à effacer), publique }.
   */
  async function paireSignatureDepuisOctets(octets, contexte, id) {
    var c = courbe(id), der = await priveeDepuisOctets(octets, 'Tessera signature ', contexte, c);
    if (!der) throw new Error('Paire de signature impossible à tirer.');
    return { prive8: der, publique: await publiqueDePrivee(der, 'ECDSA') };
  }
  /** Vérification de signature avec les clés publiques gardées en mémoire (lecture de nombreuses saisies). */
  var clesVerif = new Map();
  async function verifierSignatureRapide(publique, texte, signature) {
    try {
      var k = clesVerif.get(publique);
      if (!k) { k = await importerPubliqueSignature(publique); if (clesVerif.size > 500) clesVerif.clear(); clesVerif.set(publique, k); }
      var c = courbeCle(k);
      return await subtle.verify(sign(c), k, octetsSignature(signature, c), enc.encode(texte));
    } catch (e) { return false; }
  }
  /** Ancre : empreinte de la clé publique d'attestation, gardée dans chaque emballage (protégée par le mot de passe). */
  async function ancreDe(publique) {
    var t = decouper('courbe', publique), brut = deb64(t.b64);
    // Algorithme par défaut : empreinte inchangée (ancres existantes) ; autre algorithme : son nom entre dans l'empreinte
    return hex(await sha256(t.alg === ALGOS.courbe.defaut ? brut : concat(enc.encode(t.alg + ':'), brut)));
  }
  var MAGIC_ANCRE = enc.encode('ANC1');
  /** Partie privée et ancre réunies avant emballage ; `ancre` absente : partie privée seule (format 0.4). */
  var MAGIC_ANCRE2 = enc.encode('ANC2');
  function paquet(prive8, ancre, graineKEM) {
    if (graineKEM) {
      // « ANC2 » (0.98.0) : ancre (32 octets), graine ML-KEM (64 octets), partie privée ECDH
      if (!ancre || !(graineKEM instanceof Uint8Array) || graineKEM.length !== 64) throw new Error('Paquet post-quantique invalide.');
      var a2 = new Uint8Array(ancre.match(/../g).map(function (x) { return parseInt(x, 16); }));
      return concat(MAGIC_ANCRE2, a2, graineKEM, prive8);
    }
    if (!ancre) return prive8;
    var a = new Uint8Array(ancre.match(/../g).map(function (x) { return parseInt(x, 16); }));
    return concat(MAGIC_ANCRE, a, prive8);
  }
  function ouvrirPaquet(octets) {
    var marque2 = octets.length > 100 && MAGIC_ANCRE2.every(function (x, i) { return octets[i] === x; });
    if (marque2) {
      var r2 = { prive8: octets.slice(100), ancre: hex(octets.subarray(4, 36)), kem: octets.slice(36, 100) };
      octets.fill(0);
      return r2;
    }
    var marque = octets.length > 36 && MAGIC_ANCRE.every(function (x, i) { return octets[i] === x; });
    if (!marque) return { prive8: octets, ancre: null };
    var r = { prive8: octets.slice(36), ancre: hex(octets.subarray(4, 36)) };
    octets.fill(0);
    return r;
  }

  async function empreinte(texte) {
    return hex(new Uint8Array(await subtle.digest('SHA-256', enc.encode(texte))));
  }

  return {
    aleatoire: aleatoire, hex: hex, b64: b64, deb64: deb64,
    ALGOS: ALGOS, algorithme: algorithme, decouper: decouper, COURBES: COURBES, courbePrivee: courbePrivee, courbePublique: courbePublique, estHybride: estHybride,
    nouvelleCleDonnees: nouvelleCleDonnees, exporterCle: exporterCle, importerCle: importerCle,
    chiffrerJSON: chiffrerJSON, dechiffrerJSON: dechiffrerJSON, cleUsagePersonnel: cleUsagePersonnel,
    emballerMotDePasse: emballerMotDePasse, deballerMotDePasse: deballerMotDePasse, identifiantMasque: identifiantMasque,
    nouveauCodeSecours: nouveauCodeSecours, nouveauMotDePasseProvisoire: nouveauMotDePasseProvisoire, ITERATIONS_PROVISOIRE: ITERATIONS_SECOURS, emballerCodeSecours: emballerCodeSecours, deballerCodeSecours: deballerCodeSecours,
    webauthnDisponible: webauthnDisponible, emballerCleSecurite: emballerCleSecurite, deballerCleSecurite: deballerCleSecurite, creerCleSecurite: creerCleSecurite, evaluerCles: evaluerCles, surEmballer: surEmballer, deballerDouble: deballerDouble, copierDouble: copierDouble, cleDepuisPRF: cleDepuisPRF,
    empreinte: empreinte, ITERATIONS_MDP: ITERATIONS_MDP,
    chiffrerOctets: chiffrerOctets, dechiffrerOctets: dechiffrerOctets, generationFichier: generationFichier,
    nouvellePaire: nouvellePaire, exporterPublique: exporterPublique, importerPublique: importerPublique,
    exporterPrivee: exporterPrivee, importerPrivee: importerPrivee, envelopper: envelopper, ouvrirEnveloppe: ouvrirEnveloppe,
    HYBRIDE: HYBRIDE, envelopperHybride: envelopperHybride, nouvelleGraineKEM: nouvelleGraineKEM, graineKEMDepuisOctets: graineKEMDepuisOctets, paireKEM: paireKEM, paireKEMDepuisOctets: paireKEMDepuisOctets,
    nouvelleMaitresse: nouvelleMaitresse, octetsGeneration: octetsGeneration, importerCleOctets: importerCleOctets,
    sha256: sha256, concat: concat, nouvellePaireSignature: nouvellePaireSignature, signer: signer, verifierSignature: verifierSignature, paireSignatureDepuisOctets: paireSignatureDepuisOctets, verifierSignatureRapide: verifierSignatureRapide,
    deriverOctets: deriverOctets, hmac: hmac, secretPartage: secretPartage, ancreDe: ancreDe, publiqueDePrivee: publiqueDePrivee, paireDepuisOctets: paireDepuisOctets, paquet: paquet, ouvrirPaquet: ouvrirPaquet
  };
});
