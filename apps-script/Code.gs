/**
 * AXIOM GROUP SARL : réception des demandes de devis et production des devis.
 *
 * À coller dans Extensions > Apps Script du Google Sheets « Demandes de devis AXIOM ».
 * Voir apps-script/README.md pour l'installation pas à pas.
 *
 * Fonctionnement :
 *  1. Le formulaire du site envoie la demande à doPost().
 *  2. Une référence unique est attribuée par pôle (ex. AXG-LOC-2026-0001),
 *     la demande est enregistrée dans l'onglet « Demandes », le client reçoit
 *     un accusé de réception et AXIOM une notification.
 *  3. Pour la location BTP et les offres Digital, les lignes sont calculées
 *     depuis l'onglet « Tarifs ». Si tous les prix sont remplis, le devis PDF
 *     est généré (statut « Devis prêt – à valider »), sinon « À chiffrer ».
 *  4. Vous cochez « Valider l'envoi » : le PDF part au client par e-mail.
 */

const CFG = {
  DEMANDES: 'Demandes',
  LIGNES: 'Lignes',
  TARIFS: 'Tarifs',
  PARAMS: 'Paramètres',
  DOSSIER: 'Devis AXIOM GROUP',
  LOGO_URL: 'https://badibanga16.github.io/axiom_group/assets/img/logo-embleme.png'
};

const POLES = {
  digital:  { code: 'DIG', nom: 'AXIOM Digital' },
  energie:  { code: 'ENE', nom: 'AXIOM Énergie & Technique' },
  services: { code: 'SRV', nom: 'AXIOM Services & Commerce' },
  location: { code: 'LOC', nom: 'Location de matériel BTP' },
  logistique: { code: 'LOG', nom: 'Logistique, transport et manutention' },
  autre:    { code: 'GEN', nom: 'À préciser' }
};

const STATUT = {
  A_CHIFFRER: 'À chiffrer',
  PRET: 'Devis prêt – à valider',
  ENVOYE: 'Devis envoyé',
  ACCEPTE: 'Accepté',
  REFUSE: 'Refusé'
};

const COLS_DEMANDES = ['Date', 'Référence', 'Pôle', 'Nom', 'Téléphone', 'E-mail', 'Entreprise',
  'Adresse du chantier', 'Début', 'Fin', 'Montage', 'Message', 'Statut', 'Total TTC (USD)',
  'Devis PDF', "Valider l'envoi", 'Envoyé le', 'ID PDF', 'Détails'];
const COLS_LIGNES = ['Référence', 'Code', 'Désignation', 'Quantité', 'Unité', 'Durée', 'Base', 'Prix unitaire (USD)', 'Total (USD)'];
const COLS_TARIFS = ['Code', 'Pôle', 'Désignation', 'Unité', 'Base de prix', 'Prix unitaire (USD)'];

// Tarifs de départ. Les prix de location sont à remplir dans l'onglet « Tarifs ».
const TARIFS_DEFAUT = [
  ['LOC-ECH-TUB', 'location', 'Échafaudage tubulaire', 'm²', 'jour', ''],
  ['LOC-ECH-CAD', 'location', 'Échafaudage à cadres', 'm²', 'jour', ''],
  ['LOC-ECH-ROU', 'location', 'Échafaudage roulant', 'tour', 'jour', ''],
  ['LOC-PD', 'location', 'Pied droit réglable (étai métallique)', 'unité', 'jour', ''],
  ['LOC-TREP', 'location', 'Trépied pour pied droit', 'unité', 'jour', ''],
  ['LOC-TETE', 'location', 'Tête en U (fourche)', 'unité', 'jour', ''],
  ['LOC-COF-PAN', 'location', 'Panneau de coffrage', 'm²', 'jour', ''],
  ['LOC-POUT', 'location', 'Poutrelle ou madrier', 'unité', 'jour', ''],
  ['LOC-SERRE', 'location', 'Serre-joint', 'unité', 'jour', ''],
  ['LOC-BET', 'location', 'Bétonnière', 'unité', 'jour', ''],
  ['LOC-VIB', 'location', 'Vibreur à béton', 'unité', 'jour', ''],
  ['LOC-BROU', 'location', 'Brouette', 'unité', 'jour', ''],
  ['LOC-LIV', 'location', 'Livraison et enlèvement sur chantier (Kinshasa)', 'forfait', 'forfait', ''],
  ['LOC-MONT', 'location', 'Montage et démontage par notre équipe', 'forfait', 'forfait', ''],
  ['DIG-VIT', 'digital', "Site vitrine (jusqu'à 5 pages, adapté au mobile)", 'forfait', 'forfait', 300],
  ['DIG-BOU', 'digital', 'Boutique en ligne (catalogue, commandes, mobile money)', 'forfait', 'forfait', 800],
  ['DIG-APP', 'digital', 'Application sur mesure', 'forfait', 'forfait', ''],
  ['DIG-MAI5', 'digital', 'Maintenance informatique, 1 à 5 postes', 'mois', 'mois', 100],
  ['DIG-MAI10', 'digital', 'Maintenance informatique, 6 à 10 postes', 'mois', 'mois', 200],
  ['DIG-HEB', 'digital', 'Hébergement géré', 'mois', 'mois', 25],
  // Logistique : prix des trajets dans Kinshasa. Vers une province, le devis reste « À chiffrer ».
  ['LOG-CAMIONNETTE', 'logistique', 'Transport en camionnette (Kinshasa)', 'trajet', 'trajet', ''],
  ['LOG-FOURGON', 'logistique', 'Transport en camion fourgon (Kinshasa)', 'trajet', 'trajet', ''],
  ['LOG-PLATEAU', 'logistique', 'Transport en camion plateau (Kinshasa)', 'trajet', 'trajet', ''],
  ['LOG-BENNE', 'logistique', 'Transport en camion benne (Kinshasa)', 'trajet', 'trajet', ''],
  ['LOG-MANUT', 'logistique', 'Manutentionnaire (chargement, déchargement)', 'personne', 'heure', ''],
  ['LOG-CHARIOT', 'logistique', 'Chariot élévateur avec cariste', 'chariot', 'heure', ''],
  ['LOG-STOCK-PAL', 'logistique', 'Stockage sur palette', 'palette', 'mois', '']
];
const BASES = ['jour', 'semaine', 'mois', 'heure', 'trajet', 'forfait'];

const PARAMS_DEFAUT = [
  ['Taux USD vers FC', 2250, 'Francs congolais pour 1 USD'],
  ['TVA (%)', 0, "Mettre 16 si AXIOM GROUP est assujettie à la TVA, sinon 0"],
  ['Validité du devis (jours)', 30, ''],
  ['Acompte (%)', 50, 'Pourcentage demandé à la commande'],
  ['Caution location (%)', '', 'Pourcentage du montant de location, laissé vide pour ne pas l\'afficher'],
  ['Durée minimale de location (jours)', 1, ''],
  ['E-mail AXIOM', 'axiomceo@axiomgroupsarl.com', 'Reçoit les notifications et les réponses des clients'],
  ['Téléphone', '+243 82 388 90 51', ''],
  ['Adresse', 'N°22, avenue Télévision, quartier La Voix du Peuple, commune de Lingwala, Kinshasa, RD Congo', ''],
  ['RCCM', '', ''],
  ['Id. Nat.', '', ''],
  ['NIF', '', ''],
  ['Signataire', 'Néhémie BADIBANGA KONGOLO, Gérant', ''],
  ['Envoi automatique des devis (OUI/NON)', 'NON', "NON : vous validez chaque devis avant l'envoi (recommandé)"]
];

/* ------------------------------------------------------------------ */
/* Installation                                                        */
/* ------------------------------------------------------------------ */

/** À exécuter une fois depuis l'éditeur : crée les onglets, le dossier et le déclencheur. */
function installer() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());

  const dem = feuille_(ss, CFG.DEMANDES, COLS_DEMANDES);
  dem.getRange(2, colonne_(dem, "Valider l'envoi"), 999, 1).insertCheckboxes();
  dem.getRange(2, colonne_(dem, 'Statut'), 999, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(Object.values(STATUT), true).build());
  dem.hideColumns(colonne_(dem, 'ID PDF'));

  feuille_(ss, CFG.LIGNES, COLS_LIGNES);

  const tar = feuille_(ss, CFG.TARIFS, COLS_TARIFS);
  // Ajoute les articles manquants sans toucher aux prix déjà saisis (mise à jour du script).
  const existants = tar.getLastRow() > 1 ? tar.getRange(2, 1, tar.getLastRow() - 1, 1).getValues().map(r => r[0]) : [];
  const manquants = TARIFS_DEFAUT.filter(t => existants.indexOf(t[0]) < 0);
  if (manquants.length) tar.getRange(tar.getLastRow() + 1, 1, manquants.length, COLS_TARIFS.length).setValues(manquants);
  tar.getRange(2, 5, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(BASES, true).build());

  const par = feuille_(ss, CFG.PARAMS, ['Paramètre', 'Valeur', 'Note']);
  if (par.getLastRow() < 2) par.getRange(2, 1, PARAMS_DEFAUT.length, 3).setValues(PARAMS_DEFAUT);

  dossier_();

  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'surModification')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('surModification').forSpreadsheet(ss).onEdit().create();

  SpreadsheetApp.getUi().alert('Installation terminée. Remplissez les prix dans l\'onglet « Tarifs », puis déployez le script en application web.');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('AXIOM')
    .addItem('Générer ou mettre à jour le devis (ligne sélectionnée)', 'menuGenerer')
    .addItem('Envoyer le devis au client (ligne sélectionnée)', 'menuEnvoyer')
    .addSeparator()
    .addItem('Installer ou réparer', 'installer')
    .addToUi();
}

/* ------------------------------------------------------------------ */
/* Réception d'une demande depuis le site                              */
/* ------------------------------------------------------------------ */

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.website) return json_({ ok: true, ref: null }); // champ piège anti-robots

    const pole = POLES[d.pole] ? d.pole : 'autre';
    const nom = texte_(d.nom, 120);
    const tel = texte_(d.tel, 40);
    const email = texte_(d.email, 160).toLowerCase();
    const message = texte_(d.message, 3000);
    if (!nom) throw new Error('Le nom est obligatoire.');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Une adresse e-mail valide est obligatoire pour recevoir le devis.');

    // Logistique : trajet et marchandise rangés dans « Adresse », « Début » et « Détails ».
    const g = pole === 'logistique' && d.log && typeof d.log === 'object' ? d.log : null;
    let details = '';
    if (g) {
      const zone = g.zone === 'province' ? 'vers une province' : 'dans Kinshasa';
      details = ['Trajet ' + zone,
        g.nature ? 'Marchandise : ' + texte_(g.nature, 120) : '',
        Number(g.poids) > 0 ? 'Poids : environ ' + Number(g.poids) + ' t' : ''].filter(Boolean).join(' · ');
      d.adresse = [texte_(g.enlevement, 90), texte_(g.livraison, 90)].filter(Boolean).join(' → ');
      d.debut = g.date;
    }

    const ss = classeur_();
    const dem = ss.getSheetByName(CFG.DEMANDES);
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let ref;
    try {
      ref = nouvelleReference_(pole);
      const ligne = {
        'Date': new Date(), 'Référence': ref, 'Pôle': POLES[pole].nom, 'Nom': nom, 'Téléphone': tel,
        'E-mail': email, 'Entreprise': texte_(d.entreprise, 120), 'Adresse du chantier': texte_(d.adresse, 200),
        'Début': date_(d.debut), 'Fin': date_(d.fin), 'Montage': d.montage ? 'Oui' : '',
        'Message': message, 'Statut': STATUT.A_CHIFFRER, "Valider l'envoi": false, 'Détails': details
      };
      // Un texte qui commence par = + - @ serait interprété comme une formule : on le neutralise.
      dem.appendRow(COLS_DEMANDES.map(c => {
        const v = c in ligne ? ligne[c] : '';
        return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
      }));
    } finally {
      lock.releaseLock();
    }

    ecrireLignes_(ref, pole, d);
    const pret = genererDevis_(ref);

    accuseReception_(email, nom, ref, pole);
    notifierAxiom_(ref, pole, nom, tel, email, [details, d.adresse, message].filter(Boolean).join('\n'), pret);
    if (pret && param_('Envoi automatique des devis (OUI/NON)').toString().toUpperCase() === 'OUI') envoyerDevis_(ref);

    return json_({ ok: true, ref: ref });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function doGet() {
  return json_({ ok: true, service: 'AXIOM GROUP, demandes de devis' });
}

/* ------------------------------------------------------------------ */
/* Lignes du devis                                                     */
/* ------------------------------------------------------------------ */

function ecrireLignes_(ref, pole, d) {
  const tarifs = tarifs_();
  const lignes = [];
  // sansPrix : force une ligne « à chiffrer » (ex. transport vers une province).
  const ajouter = (code, qte, duree, sansPrix) => {
    const t = tarifs[code];
    if (!t || !(qte > 0)) return;
    const base = t.base;
    const dur = base === 'forfait' || base === 'trajet' ? 1 : duree;
    const pu = sansPrix || t.prix === '' ? '' : Number(t.prix);
    const designation = sansPrix ? String(t.designation).replace('(Kinshasa)', '(vers une province)') : t.designation;
    lignes.push([ref, code, designation, qte, t.unite, dur, base, pu, pu === '' ? '' : arrondi_(qte * dur * pu)]);
  };

  if (pole === 'location' && d.items && typeof d.items === 'object') {
    const jours = Math.max(nombreJours_(d.debut, d.fin), Number(param_('Durée minimale de location (jours)')) || 1);
    const duree = base => base === 'semaine' ? Math.ceil(jours / 7) : base === 'mois' ? Math.ceil(jours / 30) : jours;
    Object.keys(d.items).forEach(code => {
      if (code.indexOf('LOC-') !== 0 || code === 'LOC-LIV' || code === 'LOC-MONT') return;
      const t = tarifs[code];
      if (t) ajouter(code, Math.min(Math.floor(Number(d.items[code]) || 0), 100000), duree(t.base));
    });
    if (lignes.length) {
      ajouter('LOC-LIV', 1, 1);
      if (d.montage) ajouter('LOC-MONT', 1, 1);
    }
  }
  if (pole === 'digital' && d.offre && tarifs[d.offre] && d.offre.indexOf('DIG-') === 0) {
    ajouter(d.offre, 1, 1);
  }
  if (pole === 'logistique' && d.log && typeof d.log === 'object') {
    const g = d.log;
    const entier = (v, max) => Math.min(Math.max(Math.floor(Number(v) || 0), 0), max);
    const vehicules = ['LOG-CAMIONNETTE', 'LOG-FOURGON', 'LOG-PLATEAU', 'LOG-BENNE'];
    if (vehicules.indexOf(g.vehicule) >= 0) ajouter(g.vehicule, entier(g.trajets, 500), 1, g.zone === 'province');
    if (entier(g.manutPers, 200) > 0) ajouter('LOG-MANUT', entier(g.manutPers, 200), Math.max(entier(g.manutHeures, 2000), 1));
    if (entier(g.chariotHeures, 2000) > 0) ajouter('LOG-CHARIOT', 1, entier(g.chariotHeures, 2000));
    if (entier(g.palettes, 100000) > 0) ajouter('LOG-STOCK-PAL', entier(g.palettes, 100000), Math.max(entier(g.mois, 120), 1));
  }
  if (lignes.length) {
    const sh = classeur_().getSheetByName(CFG.LIGNES);
    sh.getRange(sh.getLastRow() + 1, 1, lignes.length, COLS_LIGNES.length).setValues(lignes);
  }
}

/** Relit les lignes d'une référence et recalcule les totaux (après une saisie manuelle des prix). */
function lignesDe_(ref) {
  const sh = classeur_().getSheetByName(CFG.LIGNES);
  const v = sh.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < v.length; i++) {
    if (v[i][0] !== ref) continue;
    const [ , code, designation, qte, unite, duree, base, pu] = v[i];
    const total = pu === '' || pu === null ? '' : arrondi_(Number(qte) * Number(duree || 1) * Number(pu));
    if (total !== v[i][8]) sh.getRange(i + 1, 9).setValue(total);
    out.push({ code, designation, qte: Number(qte), unite, duree: Number(duree || 1), base, pu: pu === '' ? '' : Number(pu), total });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Génération du devis PDF                                             */
/* ------------------------------------------------------------------ */

/** Génère le PDF si toutes les lignes ont un prix. Renvoie true si le devis est prêt. */
function genererDevis_(ref) {
  const dem = classeur_().getSheetByName(CFG.DEMANDES);
  const r = ligneDemande_(ref);
  if (!r) throw new Error('Référence introuvable : ' + ref);
  const lignes = lignesDe_(ref);
  if (!lignes.length || lignes.some(l => l.pu === '')) {
    dem.getRange(r.row, colonne_(dem, 'Statut')).setValue(STATUT.A_CHIFFRER);
    return false;
  }

  const tvaPct = Number(param_('TVA (%)')) || 0;
  const ht = arrondi_(lignes.reduce((s, l) => s + l.total, 0));
  const tva = arrondi_(ht * tvaPct / 100);
  const ttc = arrondi_(ht + tva);
  const taux = Number(param_('Taux USD vers FC')) || 0;
  const acomptePct = Number(param_('Acompte (%)')) || 0;
  const cautionPct = param_('Caution location (%)');
  const locationHt = lignes.filter(l => l.code.indexOf('LOC-') === 0 && l.code !== 'LOC-LIV' && l.code !== 'LOC-MONT')
    .reduce((s, l) => s + l.total, 0);
  const caution = cautionPct !== '' && locationHt > 0 ? arrondi_(locationHt * Number(cautionPct) / 100) : null;

  const html = htmlDevis_({ ref, demande: r.data, lignes, ht, tvaPct, tva, ttc, taux, acomptePct, caution });
  const blob = Utilities.newBlob(html, 'text/html', ref + '.html').getAs('application/pdf').setName('Devis ' + ref + '.pdf');

  const ancien = r.data['ID PDF'];
  if (ancien) { try { DriveApp.getFileById(ancien).setTrashed(true); } catch (e) { /* déjà supprimé */ } }
  const fichier = dossier_().createFile(blob);

  dem.getRange(r.row, colonne_(dem, 'Total TTC (USD)')).setValue(ttc);
  dem.getRange(r.row, colonne_(dem, 'Devis PDF')).setFormula('=HYPERLINK("' + fichier.getUrl() + '";"Ouvrir le devis")');
  dem.getRange(r.row, colonne_(dem, 'ID PDF')).setValue(fichier.getId());
  if (r.data['Statut'] !== STATUT.ENVOYE) dem.getRange(r.row, colonne_(dem, 'Statut')).setValue(STATUT.PRET);
  return true;
}

function htmlDevis_(o) {
  const d = o.demande;
  const p = k => echapper_(param_(k));
  const usd = n => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' USD';
  const fc = n => Math.round(n).toLocaleString('fr-FR') + ' FC';
  const dateDevis = Utilities.formatDate(new Date(), 'Africa/Kinshasa', 'dd/MM/yyyy');
  const unites = { jour: 'j', semaine: 'sem.', mois: 'mois', heure: 'h' };
  const libelleDuree = l => (l.base === 'forfait' || l.base === 'trajet') ? '' : l.duree + ' ' + (unites[l.base] || '');
  let logo = '';
  try {
    const b = UrlFetchApp.fetch(CFG.LOGO_URL, { muteHttpExceptions: true });
    if (b.getResponseCode() === 200) logo = '<img src="data:image/png;base64,' + Utilities.base64Encode(b.getBlob().getBytes()) + '" style="width:64px;height:64px">';
  } catch (e) { /* devis sans logo */ }

  const ids = ['RCCM', 'Id. Nat.', 'NIF'].filter(k => param_(k)).map(k => k + ' : ' + p(k)).join(' · ');
  const estLog = String(o.ref).indexOf('AXG-LOG-') === 0;
  const chantier = d['Adresse du chantier'] ? '<div>' + (estLog ? 'Trajet' : 'Chantier') + ' : ' + echapper_(d['Adresse du chantier']) + '</div>' : '';
  const periode = !d['Début'] ? '' : estLog
    ? '<div>Date : ' + jour_(d['Début']) + '</div>'
    : '<div>Période : du ' + jour_(d['Début']) + ' au ' + jour_(d['Fin'] || d['Début']) + '</div>';
  const plus = d['Détails'] ? '<div>' + echapper_(d['Détails']) + '</div>' : '';

  const pluriel = (q, u) => (q > 1 && /^[a-zéèàù]+$/i.test(String(u)) && !/[sx]$/.test(String(u)) && u !== 'forfait') ? u + 's' : u;
  const rows = o.lignes.map((l, i) =>
    '<tr><td>' + (i + 1) + '</td><td>' + echapper_(l.designation) + '</td><td class="n">' + l.qte + ' ' + echapper_(pluriel(l.qte, l.unite)) +
    '</td><td class="n">' + libelleDuree(l) + '</td><td class="n">' + usd(l.pu) + '</td><td class="n">' + usd(l.total) + '</td></tr>').join('');

  // Mise en page en tableaux : le convertisseur PDF de Google ne gère pas flexbox.
  return '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#0A1A30;font-size:11px;margin:24px}' +
    'h1{font-size:20px;margin:0;color:#0B2A55}.muted{color:#55657B}' +
    'table{width:100%;border-collapse:collapse}' +
    '.top td{vertical-align:top;border-bottom:3px solid #1D5BB8;padding-bottom:10px}' +
    '.box{margin:14px 0}.box td{width:50%;vertical-align:top;border:1px solid #D3DCE7;padding:10px}' +
    '.items{margin-top:8px}.items th{background:#0B2A55;color:#fff;text-align:left;padding:7px}' +
    '.items td{padding:7px;border-bottom:1px solid #D3DCE7}.n{text-align:right;white-space:nowrap}' +
    '.tot{width:48%;margin-left:52%;margin-top:6px}.tot td{padding:4px 7px}.big td{font-size:14px;font-weight:bold;border-top:2px solid #0B2A55}' +
    '.sign{margin-top:26px}.sign td{width:50%;vertical-align:top;border:1px solid #D3DCE7;padding:10px;height:90px}' +
    '</style></head><body>' +
    '<table class="top"><tr><td style="width:70px">' + logo + '</td>' +
    '<td><h1>AXIOM GROUP SARL</h1><div class="muted">' + p('Adresse') + '</div><div class="muted">' + p('Téléphone') + ' · ' + p('E-mail AXIOM') + '</div>' +
    (ids ? '<div class="muted">' + ids + '</div>' : '') + '</td>' +
    '<td style="text-align:right;width:210px"><h1>DEVIS</h1><div style="white-space:nowrap"><b>N° ' + echapper_(o.ref) + '</b></div><div>Date : ' + dateDevis + '</div>' +
    '<div>Validité : ' + p('Validité du devis (jours)') + ' jours</div><div>' + echapper_(d['Pôle']) + '</div></td></tr></table>' +
    '<table class="box"><tr><td><b>Client</b><div>' + echapper_(d['Nom']) + '</div>' +
    (d['Entreprise'] ? '<div>' + echapper_(d['Entreprise']) + '</div>' : '') +
    '<div>' + echapper_(d['Téléphone']) + '</div><div>' + echapper_(d['E-mail']) + '</div></td>' +
    '<td><b>Objet</b>' + chantier + periode + plus +(d['Montage'] ? '<div>Montage et démontage inclus</div>' : '') + '</td></tr></table>' +
    '<table class="items"><tr><th>N°</th><th>Désignation</th><th class="n">Quantité</th><th class="n">Durée</th><th class="n">Prix unitaire</th><th class="n">Total</th></tr>' + rows + '</table>' +
    '<table class="tot"><tr><td>Sous-total HT</td><td class="n">' + usd(o.ht) + '</td></tr>' +
    (o.tvaPct ? '<tr><td>TVA ' + o.tvaPct + ' %</td><td class="n">' + usd(o.tva) + '</td></tr>' : '<tr><td colspan="2" class="muted">TVA non applicable</td></tr>') +
    '<tr class="big"><td>Total ' + (o.tvaPct ? 'TTC' : '') + '</td><td class="n">' + usd(o.ttc) + '</td></tr>' +
    (o.taux ? '<tr><td class="muted">Équivalent (1 USD = ' + o.taux.toLocaleString('fr-FR') + ' FC)</td><td class="n muted">' + fc(o.ttc * o.taux) + '</td></tr>' : '') +
    (o.acomptePct ? '<tr><td>Acompte à la commande (' + o.acomptePct + ' %)</td><td class="n">' + usd(o.ttc * o.acomptePct / 100) + '</td></tr>' : '') +
    (o.caution !== null ? '<tr><td>Caution (restituée au retour du matériel)</td><td class="n">' + usd(o.caution) + '</td></tr>' : '') +
    '</table>' +
    '<p class="muted" style="margin-top:18px">Conditions : prix en dollars américains, payables en USD ou en francs congolais au taux du jour. ' +
    'Le travail ou la livraison démarre après signature du devis et versement de l\'acompte. ' +
    (o.caution !== null ? 'Le matériel perdu ou endommagé est facturé. ' : '') +
    'Litiges : tribunal de commerce de Kinshasa.</p>' +
    '<table class="sign"><tr><td><b>Pour AXIOM GROUP SARL</b><div>' + p('Signataire') + '</div></td>' +
    '<td><b>Bon pour accord du client</b><div class="muted">Date, signature et mention « Bon pour accord »</div></td></tr></table>' +
    '</body></html>';
}

/* ------------------------------------------------------------------ */
/* Envoi                                                               */
/* ------------------------------------------------------------------ */

function envoyerDevis_(ref) {
  const dem = classeur_().getSheetByName(CFG.DEMANDES);
  const r = ligneDemande_(ref);
  if (!r) throw new Error('Référence introuvable : ' + ref);
  if (!r.data['ID PDF']) throw new Error('Aucun devis PDF pour ' + ref + '. Remplissez les prix puis générez le devis.');
  const pdf = DriveApp.getFileById(r.data['ID PDF']).getBlob();
  const corps =
    '<p>Bonjour ' + echapper_(r.data['Nom']) + ',</p>' +
    '<p>Veuillez trouver ci-joint notre devis <b>' + echapper_(ref) + '</b> pour votre demande auprès de ' + echapper_(r.data['Pôle']) + '.</p>' +
    '<p>Pour l\'accepter, renvoyez-le signé avec la mention « Bon pour accord », ou répondez simplement à cet e-mail. ' +
    'Le devis est valable ' + echapper_(param_('Validité du devis (jours)')) + ' jours.</p>' +
    '<p>Nous restons à votre disposition au ' + echapper_(param_('Téléphone')) + '.</p>' +
    '<p>Cordialement,<br>AXIOM GROUP SARL</p>';
  MailApp.sendEmail({
    to: r.data['E-mail'],
    subject: 'Votre devis ' + ref + ' – AXIOM GROUP',
    htmlBody: corps,
    attachments: [pdf],
    name: 'AXIOM GROUP SARL',
    replyTo: param_('E-mail AXIOM')
  });
  dem.getRange(r.row, colonne_(dem, 'Statut')).setValue(STATUT.ENVOYE);
  dem.getRange(r.row, colonne_(dem, 'Envoyé le')).setValue(new Date());
}

function accuseReception_(email, nom, ref, pole) {
  MailApp.sendEmail({
    to: email,
    subject: 'Demande reçue ' + ref + ' – AXIOM GROUP',
    htmlBody: '<p>Bonjour ' + echapper_(nom) + ',</p><p>Nous avons bien reçu votre demande de devis pour <b>' +
      echapper_(POLES[pole].nom) + '</b>. Sa référence est <b>' + echapper_(ref) + '</b>.</p>' +
      '<p>Nous revenons vers vous avec une proposition chiffrée. Pour toute question, répondez à cet e-mail ou appelez le ' +
      echapper_(param_('Téléphone')) + ' en indiquant votre référence.</p><p>Cordialement,<br>AXIOM GROUP SARL</p>',
    name: 'AXIOM GROUP SARL',
    replyTo: param_('E-mail AXIOM')
  });
}

function notifierAxiom_(ref, pole, nom, tel, email, message, pret) {
  const dest = param_('E-mail AXIOM');
  if (!dest) return;
  MailApp.sendEmail({
    to: dest,
    subject: '[' + POLES[pole].code + '] Nouvelle demande ' + ref + ' – ' + nom,
    htmlBody: '<p><b>' + echapper_(ref) + '</b> · ' + echapper_(POLES[pole].nom) + '</p>' +
      '<p>' + echapper_(nom) + ' · ' + echapper_(tel) + ' · ' + echapper_(email) + '</p>' +
      '<p>' + echapper_(message).replace(/\n/g, '<br>') + '</p>' +
      '<p>Statut : <b>' + (pret ? STATUT.PRET + '</b>. Vérifiez le devis puis cochez « Valider l\'envoi ».' : STATUT.A_CHIFFRER + '</b>. Complétez les prix dans l\'onglet « Lignes », puis menu AXIOM > Générer le devis.') + '</p>' +
      '<p><a href="' + classeur_().getUrl() + '">Ouvrir le tableau des demandes</a></p>',
    name: 'Site AXIOM GROUP'
  });
}

/** Déclencheur installé : cocher « Valider l'envoi » envoie le devis. */
function surModification(e) {
  const sh = e.range.getSheet();
  if (sh.getName() !== CFG.DEMANDES || e.range.getColumn() !== colonne_(sh, "Valider l'envoi") || e.range.getRow() < 2) return;
  if (e.value !== 'TRUE') return;
  const ref = sh.getRange(e.range.getRow(), colonne_(sh, 'Référence')).getValue();
  try {
    const statut = sh.getRange(e.range.getRow(), colonne_(sh, 'Statut')).getValue();
    if (statut !== STATUT.PRET) throw new Error('Le devis ' + ref + ' n\'est pas prêt (statut : ' + statut + ').');
    envoyerDevis_(ref);
    SpreadsheetApp.getActiveSpreadsheet().toast('Devis ' + ref + ' envoyé au client.', 'AXIOM', 6);
  } catch (err) {
    e.range.setValue(false);
    SpreadsheetApp.getActiveSpreadsheet().toast(String(err.message || err), 'AXIOM : envoi impossible', 10);
  }
}

function menuGenerer() {
  const ref = refSelectionnee_();
  const ok = genererDevis_(ref);
  SpreadsheetApp.getUi().alert(ok ? 'Devis ' + ref + ' généré.' : 'Des prix manquent pour ' + ref + ' : complétez-les dans l\'onglet « Lignes » (ou « Tarifs ») puis recommencez.');
}

function menuEnvoyer() {
  const ref = refSelectionnee_();
  envoyerDevis_(ref);
  SpreadsheetApp.getUi().alert('Devis ' + ref + ' envoyé au client.');
}

/* ------------------------------------------------------------------ */
/* Outils                                                              */
/* ------------------------------------------------------------------ */

function classeur_() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function feuille_(ss, nom, entetes) {
  const sh = ss.getSheetByName(nom) || ss.insertSheet(nom);
  sh.getRange(1, 1, 1, entetes.length).setValues([entetes]).setFontWeight('bold').setBackground('#0B2A55').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  return sh;
}

function colonne_(sh, nom) {
  const i = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf(nom);
  if (i < 0) throw new Error('Colonne « ' + nom + ' » introuvable dans ' + sh.getName() + '. Lancez AXIOM > Installer ou réparer.');
  return i + 1;
}

function ligneDemande_(ref) {
  const sh = classeur_().getSheetByName(CFG.DEMANDES);
  const v = sh.getDataRange().getValues();
  const h = v[0];
  for (let i = 1; i < v.length; i++) {
    if (v[i][h.indexOf('Référence')] === ref) {
      const data = {};
      h.forEach((k, j) => { data[k] = v[i][j]; });
      return { row: i + 1, data };
    }
  }
  return null;
}

function refSelectionnee_() {
  const sh = SpreadsheetApp.getActiveSheet();
  const row = sh.getActiveRange().getRow();
  if (row < 2) throw new Error('Sélectionnez une ligne de demande.');
  const col = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf('Référence');
  if (col < 0) throw new Error('Placez-vous dans l\'onglet « Demandes » ou « Lignes ».');
  return sh.getRange(row, col + 1).getValue();
}

function tarifs_() {
  const v = classeur_().getSheetByName(CFG.TARIFS).getDataRange().getValues();
  const out = {};
  for (let i = 1; i < v.length; i++) {
    if (!v[i][0]) continue;
    out[v[i][0]] = { designation: v[i][2], unite: v[i][3], base: v[i][4] || 'forfait', prix: v[i][5] === '' || v[i][5] === null ? '' : v[i][5] };
  }
  return out;
}

function param_(cle) {
  const v = classeur_().getSheetByName(CFG.PARAMS).getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === cle) return v[i][1];
  return '';
}

function nouvelleReference_(pole) {
  const annee = Utilities.formatDate(new Date(), 'Africa/Kinshasa', 'yyyy');
  const cle = 'seq_' + POLES[pole].code + '_' + annee;
  const props = PropertiesService.getScriptProperties();
  const n = Number(props.getProperty(cle) || 0) + 1;
  props.setProperty(cle, String(n));
  return 'AXG-' + POLES[pole].code + '-' + annee + '-' + String(n).padStart(4, '0');
}

function dossier_() {
  const it = DriveApp.getFoldersByName(CFG.DOSSIER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CFG.DOSSIER);
}

function nombreJours_(debut, fin) {
  const a = date_(debut), b = date_(fin);
  if (!a) return 1;
  if (!b || b < a) return 1;
  return Math.round((b - a) / 86400000) + 1;
}

function date_(s) {
  if (!s) return '';
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : '';
}

function jour_(d) {
  return d instanceof Date ? Utilities.formatDate(d, 'Africa/Kinshasa', 'dd/MM/yyyy') : echapper_(d);
}

function texte_(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

function echapper_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function arrondi_(n) {
  return Math.round(Number(n) * 100) / 100;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
