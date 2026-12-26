# Guide des documents légaux de psychiatrie

*Module Documents légaux, livré désactivé. Pour les secrétaires, les médecins, les cadres, la direction et le bureau des soins sans consentement. Version du 26 décembre 2026 (Tessera 0.165.0).*

**À retenir**

- Tessera **calcule les échéances et prépare les documents**. Il n'envoie rien : chaque envoi se fait par vos moyens habituels, puis se note.
- Le **dossier du patient reste la référence**. En cas de doute sur une date, le texte de loi et la direction juridique tranchent.
- La secrétaire prépare, le médecin complète et signe, puis le directeur ou son délégataire signe.

## 1. Qui fait quoi

| Agent | Par défaut |
| --- | --- |
| Secrétaire, cadre | Préparer les documents, renseigner la mesure, noter les signatures sur papier et les envois |
| Médecin | Écrire la partie médicale, signer, contresigner |
| Directeur ou délégataire | Signer les décisions et les saisines. **Ce droit n'est donné à personne à la livraison** : l'administrateur l'attribue (*Rôles et accès*) |
| Infirmier | Lire les échéances ; noter l'appel aux proches, comme dans Isolement et contention |

## 2. Les trois onglets

| Onglet | Contenu |
| --- | --- |
| **Échéances** | Ce qui est à préparer, à signer ou à envoyer dans les 60 jours, tous patients confondus |
| **Par patient** | La mesure de soins du patient et tous ses documents |
| **Envois** | Les documents signés à envoyer, puis le registre des envois |

## 3. À l'admission d'un patient

1. Vérifiez dans la **fiche du patient** le mode de soins, avec sa date **et son heure**. Sans l'heure, les délais de 24 et de 72 heures ne sont pas sûrs.
2. Onglet *Par patient*, **Renseigner la mesure** : médecin du certificat d'admission, personne ayant demandé les soins. Le médecin du certificat d'admission ne peut pas établir ensuite les certificats des 24 et 72 heures.
3. Les échéances apparaissent.

**Mesure commencée avant l'usage du module** : cliquez sur *Reprendre le suivi* et indiquez les dernières dates connues. Rien n'est réclamé pour le passé.

## 4. Préparer et signer un document

1. Ouvrez le document (*Préparer*). L'identité, les dates et le mode de soins sont déjà remplis.
2. **Secrétaire** : complétez la partie administrative. Si le médecin vous dicte la partie médicale, cochez que le texte est tapé sous sa dictée.
3. Cliquez sur **Prêt à signer**.
4. **Médecin** : écrivez ou relisez la partie médicale, puis *Signer dans Tessera*, ou imprimez, signez et faites noter la *signature sur papier*.
5. **Directeur ou délégataire** : sa signature n'est possible qu'après celle du psychiatre, quand un certificat ou un avis est attendu.

Un document signé ne se modifie pas. En cas d'erreur, *Remplacer ce document*, avec un motif : l'ancien reste au journal.

**Document fait ailleurs** (préfet, juge, papier) : *Fait hors de Tessera*, avec sa date. Les échéances suivantes sont recalculées.

## 5. Envoyer

1. Enregistrez le document en PDF, un exemplaire par destinataire.
2. Vérifiez les pièces à joindre : Tessera signale celles qui manquent. Les pièces signées sur papier, et les décisions médicales d'isolement ou de contention, sont à joindre à la main.
3. Envoyez par la voie prévue par l'établissement.
4. **Noter l'envoi** : date, heure, moyen et référence du dépôt.
5. Supprimez le PDF du poste : il n'est pas chiffré.

**Préfet** : pour des soins à la demande d'un tiers ou en péril imminent, il ne reçoit que l'identité et la situation administrative, jamais un certificat. Tessera bloque cet envoi.

## 6. Échéances calculées

| Document | Délai |
| --- | --- |
| Certificats des 24 et des 72 heures | D'heure à heure depuis l'admission |
| Décision de maintien, puis certificat et décision chaque mois (demande d'un tiers, péril imminent) | Certificat dans les trois derniers jours de chaque période d'un mois |
| Certificat mensuel (décision du préfet) | Dans le mois qui suit le précédent examen |
| Saisine du juge, puis décision | 8 jours et 12 jours après l'admission ou la réintégration ; ensuite tous les 6 mois, saisine 15 jours avant |
| Avis du collège | Un an après l'admission, puis chaque année |
| Information de la levée | 24 heures |
| Isolement et contention | Calcul du module Isolement et contention (documents 12 et 20) |

**Expertise ordonnée par le juge** : dans *Par patient*, sur la ligne « Décision du juge », cliquez sur *Expertise ordonnée* et indiquez la date de l'ordonnance, puis la date limite si le juge en a fixé une. L'échéance passe à 14 jours au plus après l'ordonnance. La décision du juge reste attendue. Une erreur se corrige par *Retirer l'expertise*, avec un motif.

**Limites** : une **sortie non accompagnée** se crée à la main : elle n'est pas reprise de l'Agenda.

## 7. Isolement et contention

- Le courrier au juge et le décompte des heures peuvent former un seul PDF.
- L'appel aux proches se note une seule fois : le formulaire est celui d'Isolement et contention. Écrivez le **nom** du proche et son **lien** avec le patient.

## 8. Réglages (administrateur ; cadre pour ses services)

*Administration → Documents légaux.*

- **Portée** : tout, ou isolement et contention seulement.
- **Modèles** : modifiez le texte fourni, ou reprenez un modèle Word **vierge** (jamais un document déjà rempli). Seul le texte est repris ; la mise en page vient du papier à en-tête. Vérifiez avec l'aperçu.
- **Qui reçoit quoi** : destinataires, adresses et moyens d'envoi.
- **Signataire** de chaque document, contreseing d'un psychiatre.
- **Information du préfet** des changements de forme et des sorties non accompagnées (loi du 27 juillet 2026) : désactivée à la livraison. À décider avec la direction juridique.
- **Départ du mois** : décision de maintien (par défaut) ou admission.

## 9. Avant la mise en service

- [ ] Fonction activée dans *Validations*, avec la référence de l'avis.
- [ ] Modèles relus par la direction juridique (document 18, § 4 bis).
- [ ] Délégations de signature vérifiées, dont une délégation spéciale pour saisir le juge.
- [ ] Droit de signature du directeur attribué.
- [ ] Destinataires et moyens d'envoi vérifiés avec le greffe et le bureau des soins sans consentement.
- [ ] Échéances comparées pendant quelques semaines avec le suivi habituel.
