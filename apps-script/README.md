# Demandes de devis AXIOM GROUP : installation

Ce dossier contient le script qui reçoit les demandes du site, leur donne une référence, les range dans un Google Sheets et produit les devis en PDF.

Comptez environ 15 minutes. Tout se fait avec le compte **axiomceo@axiomgroupsarl.com**.

## Ce que fait le système

| Étape | Automatique ? |
|---|---|
| Référence unique par pôle : `AXG-DIG-…`, `AXG-ENE-…`, `AXG-SRV-…`, `AXG-LOC-…`, `AXG-LOG-…`, `AXG-GEN-…` | Oui |
| Enregistrement dans l'onglet « Demandes » avec un statut | Oui |
| Accusé de réception au client, avec sa référence | Oui |
| Notification à axiomceo@axiomgroupsarl.com (sujet `[LOC] Nouvelle demande …`) | Oui |
| Devis PDF pour la location BTP, les offres Digital et la logistique dans Kinshasa, si les prix sont remplis | Oui |
| Devis pour un transport vers une province | Ligne créée sans prix (« À chiffrer ») : vous la complétez |
| Devis pour l'énergie, les services et les travaux | Vous remplissez les lignes, le PDF se génère depuis le menu |
| Envoi du devis au client | Quand vous cochez « Valider l'envoi » |

## 1. Créer le tableur

1. Connectez-vous à Google avec **axiomceo@axiomgroupsarl.com**.
2. Créez un Google Sheets nommé **Demandes de devis AXIOM**.
3. Menu **Extensions > Apps Script**.
4. Effacez le contenu du fichier `Code.gs`, puis collez tout le contenu de [`Code.gs`](Code.gs).
5. Cliquez sur l'icône **Enregistrer**.

## 2. Lancer l'installation

1. Dans l'éditeur, choisissez la fonction **`installer`** dans la liste en haut, puis cliquez sur **Exécuter**.
2. Google demande des autorisations (tableur, Drive, envoi d'e-mails, accès au logo du site). Acceptez avec le compte AXIOM.
   - Si Google affiche « Application non validée », cliquez sur **Paramètres avancés**, puis **Accéder au projet (non sécurisé)**. C'est votre propre script.
3. Revenez au tableur et rechargez la page : un menu **AXIOM** apparaît. Les onglets suivants ont été créés :
   - **Demandes** : une ligne par demande ;
   - **Lignes** : le détail de chaque devis ;
   - **Tarifs** : vos prix ;
   - **Paramètres** : taux de change, TVA, acompte, caution, RCCM, NIF…

Le script crée aussi le dossier Drive **Devis AXIOM GROUP**, où sont rangés les PDF.

## 3. Remplir les tarifs et les paramètres

- Onglet **Tarifs**, colonne **Prix unitaire (USD)** :
  - remplissez les prix de location (pieds droits, échafaudages…) ;
  - la colonne **Base de prix** dit comment le prix s'applique : `jour`, `semaine`, `mois` ou `forfait` ;
  - exemple : un pied droit à 0,50 USD par jour, loué 20 jours en 100 exemplaires, donne 100 × 20 × 0,50 = 1 000 USD ;
  - les prix Digital sont préremplis avec ceux du site : ajustez-les si besoin ;
  - une ligne sans prix donne un devis « À chiffrer », que vous complétez à la main.
- Onglet **Paramètres** :
  - TVA : `16` si vous êtes assujetti, sinon `0` ;
  - remplissez aussi la caution (en %), le RCCM, l'Id. Nat. et le NIF.

## 4. Mettre le script en ligne (application web)

1. Dans l'éditeur Apps Script : **Déployer > Nouveau déploiement**.
2. Type : **Application web**.
3. **Exécuter en tant que** : *Moi (axiomceo@axiomgroupsarl.com)*.
4. **Qui peut accéder** : *Tout le monde*.
   - Si ce choix n'existe pas, votre administrateur Google Workspace bloque le partage externe. Autorisez-le dans la console d'administration, ou demandez-le à la personne qui gère le domaine axiomgroupsarl.com.
5. Cliquez sur **Déployer**, puis copiez l'**URL de l'application web**. Elle se termine par `/exec`.
6. **Envoyez-moi cette URL** : je la mets dans le site, dans `assets/contact.js`, ligne `var ENDPOINT = ''`, puis je publie.

Pour vérifier le déploiement, ouvrez l'URL dans le navigateur. Elle doit afficher `{"ok":true,"service":"AXIOM GROUP, demandes de devis"}`.

## Au quotidien

1. Une demande arrive : vous recevez l'e-mail `[LOC] Nouvelle demande AXG-LOC-2026-0001 – Nom`.
2. Ouvrez le tableur, onglet **Demandes** :
   - **Devis prêt – à valider** : cliquez sur « Ouvrir le devis » pour vérifier le PDF, puis cochez **Valider l'envoi**. Le client le reçoit par e-mail, et le statut passe à **Devis envoyé** ;
   - **À chiffrer** : dans l'onglet **Lignes**, complétez les prix de cette référence, ou ajoutez des lignes pour une demande énergie ou services. Revenez sur la ligne de la demande, puis menu **AXIOM > Générer ou mettre à jour le devis**. Vérifiez et cochez **Valider l'envoi**.
3. Quand le client répond, passez le statut à **Accepté** ou **Refusé**.

## Mettre à jour le script (nouvelle version)

À faire à chaque nouvelle version de `Code.gs`, par exemple l'ajout de la logistique :

1. Dans l'éditeur Apps Script, remplacez tout le contenu de `Code.gs` par la nouvelle version, puis enregistrez.
2. Choisissez la fonction **`installer`** et cliquez sur **Exécuter**. Elle ajoute les nouveaux articles dans « Tarifs » et les nouvelles colonnes, **sans toucher à vos prix ni à vos demandes**.
3. Remplissez les prix des nouveaux articles. Pour la logistique : `LOG-CAMIONNETTE`, `LOG-FOURGON`, `LOG-PLATEAU` et `LOG-BENNE` (prix d'un trajet dans Kinshasa), `LOG-MANUT` (par personne et par heure), `LOG-CHARIOT` (par heure), `LOG-STOCK-PAL` (par palette et par mois).
4. **Déployer > Gérer les déploiements > crayon (Modifier) > Version : Nouvelle version > Déployer**. L'URL `/exec` reste la même : rien à changer sur le site.

Ne créez pas de « Nouveau déploiement » : cela change l'URL, et le site ne la connaîtrait pas.

## Limites à connaître

- Google limite le nombre d'e-mails envoyés par jour (environ 1 500 avec Google Workspace), ce qui est largement suffisant.
- L'envoi automatique sans validation existe (paramètre « Envoi automatique des devis » = `OUI`), mais il est déconseillé : un devis engage la société.
