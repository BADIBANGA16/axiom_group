// Formulaire de devis : prépare un message WhatsApp ou un e-mail, sans serveur.
(function () {
  var WHATSAPP = '243823889051';
  var EMAIL = 'badikongolo@gmail.com';
  var POLES = {
    digital: 'AXIOM Digital',
    energie: 'AXIOM Énergie & Technique',
    services: 'AXIOM Services & Commerce',
    location: 'Location de matériel BTP',
    autre: 'À préciser'
  };

  var form = document.getElementById('devis');
  var err = document.getElementById('err');
  if (!form) return;

  // Présélectionne le pôle quand on arrive depuis une page pôle (contact.html?pole=digital).
  var pole = new URLSearchParams(location.search).get('pole');
  if (pole && POLES[pole]) form.pole.value = pole;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nom = form.nom.value.trim();
    var msg = form.message.value.trim();
    if (!nom || !msg) {
      err.textContent = 'Indiquez votre nom et décrivez votre besoin pour continuer.';
      (nom ? form.message : form.nom).focus();
      return;
    }
    err.textContent = '';

    var texte = 'Bonjour AXIOM GROUP,\n\n' + msg +
      '\n\nPôle : ' + POLES[form.pole.value] +
      '\nNom : ' + nom +
      (form.tel.value.trim() ? '\nTéléphone : ' + form.tel.value.trim() : '');

    var via = e.submitter ? e.submitter.value : 'whatsapp';
    if (via === 'email') {
      location.href = 'mailto:' + EMAIL +
        '?subject=' + encodeURIComponent('Demande de devis : ' + POLES[form.pole.value]) +
        '&body=' + encodeURIComponent(texte);
    } else {
      window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texte), '_blank', 'noopener');
    }
  });
})();
