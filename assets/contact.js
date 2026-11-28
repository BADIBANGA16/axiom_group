// Formulaire de demande de devis.
// - Avec ENDPOINT renseigné : la demande part au script Google (référence, suivi, devis PDF).
// - Toujours possible : préparer le message dans WhatsApp ou dans la messagerie.
(function () {
  // Adresse « /exec » de l'application web Google Apps Script (voir apps-script/README.md).
  // Tant qu'elle est vide, seuls les boutons WhatsApp et e-mail s'affichent.
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxmWdUVILYMWCfAHd41Hw4poP-RCy7PwAVqvVJnfvevA2nMuFypyfE_atjVUP90UatAQg/exec';

  var WHATSAPP = '243823889051';
  var EMAIL = 'axiomceo@axiomgroupsarl.com';
  var POLES = {
    digital: 'AXIOM Digital',
    energie: 'AXIOM Énergie & Technique',
    services: 'AXIOM Services & Commerce',
    location: 'Location de matériel BTP',
    autre: 'À préciser'
  };

  var form = document.getElementById('devis');
  if (!form) return;
  var err = document.getElementById('err');
  var ok = document.getElementById('ok');
  var btnDirect = document.getElementById('btn-direct');
  var btnWa = document.getElementById('btn-wa');

  if (ENDPOINT) {
    btnDirect.hidden = false;
    btnWa.className = 'btn line';
  }

  // Affiche les questions propres au pôle choisi.
  function majPole() {
    var p = form.pole.value;
    Array.prototype.forEach.call(form.querySelectorAll('.pole-fields'), function (f) {
      f.hidden = f.getAttribute('data-pole') !== p;
    });
  }
  var pole = new URLSearchParams(location.search).get('pole');
  if (pole && POLES[pole]) form.pole.value = pole;
  form.pole.addEventListener('change', majPole);
  majPole();

  function quantites() {
    var items = {};
    Array.prototype.forEach.call(form.querySelectorAll('.qty input'), function (i) {
      var n = Math.floor(Number(i.value));
      if (n > 0) items[i.name] = n;
    });
    return items;
  }

  function libelle(input) {
    return input.parentNode.firstChild.textContent.trim();
  }

  function donnees() {
    var p = form.pole.value;
    var d = {
      pole: p,
      nom: form.nom.value.trim(),
      entreprise: form.entreprise.value.trim(),
      email: form.email.value.trim(),
      tel: form.tel.value.trim(),
      message: form.message.value.trim(),
      website: form.website.value
    };
    if (p === 'digital') d.offre = form.offre.value;
    if (p === 'location') {
      d.adresse = form.adresse.value.trim();
      d.debut = form.debut.value;
      d.fin = form.fin.value;
      d.montage = form.montage.checked;
      d.items = quantites();
    }
    return d;
  }

  // Texte lisible pour WhatsApp et l'e-mail.
  function resume(d) {
    var l = ['Bonjour AXIOM GROUP,', ''];
    if (d.message) l.push(d.message, '');
    l.push('Pôle : ' + POLES[d.pole]);
    if (d.offre) l.push('Offre : ' + form.offre.options[form.offre.selectedIndex].text);
    if (d.pole === 'location') {
      if (d.adresse) l.push('Chantier : ' + d.adresse);
      if (d.debut) l.push('Période : du ' + d.debut + ' au ' + (d.fin || d.debut));
      Object.keys(d.items).forEach(function (code) {
        var input = form.querySelector('[name="' + code + '"]');
        l.push('- ' + libelle(input) + ' : ' + d.items[code]);
      });
      if (d.montage) l.push('Montage et démontage souhaités');
    }
    l.push('Nom : ' + d.nom);
    if (d.entreprise) l.push('Entreprise : ' + d.entreprise);
    if (d.tel) l.push('Téléphone : ' + d.tel);
    if (d.email) l.push('E-mail : ' + d.email);
    return l.join('\n');
  }

  function erreur(msg, champ) {
    err.textContent = msg;
    if (champ) champ.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var via = e.submitter ? e.submitter.value : (ENDPOINT ? 'direct' : 'whatsapp');
    var d = donnees();
    var detail = d.message || (d.items && Object.keys(d.items).length) || d.offre;

    if (!d.nom) return erreur('Indiquez votre nom pour continuer.', form.nom);
    if (!detail) return erreur('Décrivez votre besoin ou indiquez les quantités souhaitées.', form.message);
    if (via === 'direct' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
      return erreur('Indiquez une adresse e-mail valide : c\'est là que vous recevrez le devis.', form.email);
    }
    if (d.debut && d.fin && d.fin < d.debut) return erreur('La date de fin doit être après la date de début.', form.fin);
    err.textContent = '';

    if (via === 'email') {
      location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Demande de devis : ' + POLES[d.pole]) +
        '&body=' + encodeURIComponent(resume(d));
      return;
    }
    if (via === 'whatsapp') {
      window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(resume(d)), '_blank', 'noopener');
      return;
    }

    // Envoi direct au script Google.
    btnDirect.disabled = true;
    btnDirect.textContent = 'Envoi en cours…';
    fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(d) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error || 'Envoi refusé.');
        ok.hidden = false;
        ok.innerHTML = '';
        var b = document.createElement('b');
        b.textContent = 'Demande envoyée' + (res.ref ? ' : référence ' + res.ref : '');
        ok.appendChild(b);
        ok.appendChild(document.createTextNode('Un e-mail de confirmation vient de partir à ' + d.email + '. Nous revenons vers vous avec votre devis.'));
        form.reset();
        majPole();
        ok.scrollIntoView({ block: 'center' });
      })
      .catch(function (x) {
        erreur('L\'envoi n\'a pas abouti (' + x.message + '). Réessayez, ou utilisez WhatsApp ou l\'e-mail.');
      })
      .then(function () {
        btnDirect.disabled = false;
        btnDirect.textContent = 'Envoyer la demande de devis';
      });
  });
})();
