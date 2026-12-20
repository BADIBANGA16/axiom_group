// AXIOM GROUP : défilement du film 3D, chapitres, progression en orbite, en-tête, FAQ et formulaire de devis.
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const film = document.getElementById('film');
const bands = [...document.querySelectorAll('[data-band]')];
const caps = [...document.querySelectorAll('[data-cap]')];
const compteur = document.getElementById('compteur');
const orbite = document.getElementById('orbite-progres');
const hdr = document.getElementById('hdr');
let setProgress = () => {};
let actif = -1;

// La scène 3D est chargée à part : si WebGL manque, la page reste lisible (image fixe du symbole).
if (document.getElementById('scene')) {
  import('./scene.js').then((m) => { setProgress = m.setProgress; maj(); })
    .catch(() => document.documentElement.classList.add('sans-3d'));
}

const L = orbite ? orbite.getTotalLength() : 0;
if (orbite) { orbite.style.strokeDasharray = L; orbite.style.strokeDashoffset = L; }

function montre(i) {
  if (i === actif) return;
  caps.forEach((c, k) => c.classList.toggle('on', k === i));
  if (compteur) compteur.textContent = String(i + 1).padStart(2, '0');
  actif = i;
}

function maj() {
  if (!film) return;
  const r = film.getBoundingClientRect();
  const course = film.offsetHeight - innerHeight;
  const p = Math.min(1, Math.max(0, -r.top / course));       // 0 → 1 sur toute la hauteur du film
  const t = p * (bands.length);                                // 0 → 5 : héros, puis 4 chapitres
  setProgress(Math.min(5, t));
  montre(Math.min(bands.length - 1, Math.floor(t + 0.35)));
  if (orbite) orbite.style.strokeDashoffset = L * (1 - p);
  document.documentElement.classList.toggle('apres-film', p >= 1);
}

let dernierY = scrollY;
addEventListener('scroll', () => {
  maj();
  // après le film : l'en-tête se cache en descendant et revient en remontant (aucun mouvement pendant le film)
  const y = scrollY, finFilm = film ? film.offsetTop + film.offsetHeight - innerHeight : 0;
  hdr.classList.toggle('cache', y > finFilm + 80 && y > dernierY);
  dernierY = y;
}, { passive: true });
addEventListener('resize', maj);
maj();

// Chapitres de l'en-tête : défilement lissé jusqu'au chapitre
document.querySelectorAll('[data-aller]').forEach((a) => a.addEventListener('click', (e) => {
  if (!film) return;
  e.preventDefault();
  const k = +a.dataset.aller;
  const course = film.offsetHeight - innerHeight;
  scrollTo({ top: film.offsetTop + course * (k / bands.length) + 2, behavior: reduit ? 'auto' : 'smooth' });
}));

// Apparitions des sections (une fois)
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('[data-vu]').forEach((el) => io.observe(el));

// Menu mobile
const btnMenu = document.getElementById('btn-menu');
btnMenu?.addEventListener('click', () => {
  const ouvert = document.documentElement.classList.toggle('menu-ouvert');
  btnMenu.setAttribute('aria-expanded', ouvert);
});
document.querySelectorAll('#mnav a').forEach((a) => a.addEventListener('click', () => document.documentElement.classList.remove('menu-ouvert')));

// Formulaire de devis : envoi au script Google d'AXIOM (référence AXG-…, accusé de réception, devis).
const form = document.getElementById('devis');
if (form && form.dataset.envoi) {
  const ENDPOINT = form.dataset.envoi;
  const err = form.querySelector('.err');
  const ok = form.querySelector('.ok');
  const btn = form.querySelector('button[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    err.textContent = '';
    if (!d.nom.trim()) { err.textContent = 'Indiquez votre nom.'; form.nom.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) { err.textContent = 'Indiquez une adresse e-mail valide : c\'est là que vous recevrez le devis.'; form.email.focus(); return; }
    if (!d.message.trim()) { err.textContent = 'Décrivez votre besoin en quelques mots.'; form.message.focus(); return; }
    btn.disabled = true; btn.textContent = 'Envoi en cours…';
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(d) });
      const res = await r.json();
      if (!res.ok) throw new Error(res.error || 'envoi refusé');
      form.reset();
      ok.hidden = false;
      ok.textContent = `Demande envoyée${res.ref ? ', référence ' + res.ref : ''}. Une confirmation part à votre adresse e-mail ; nous revenons vers vous avec un devis.`;
    } catch (x) {
      err.textContent = `L'envoi n'a pas abouti (${x.message}). Réessayez, ou écrivez-nous sur WhatsApp au +243 82 388 90 51.`;
    } finally {
      btn.disabled = false; btn.textContent = 'Envoyer la demande';
    }
  });
}
