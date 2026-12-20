// AXIOM GROUP : le symbole en verre fumé, rendu en temps réel et piloté par le défilement.
// Remplace le film précalculé du skill (pas de crédits de génération) : une caméra qui passe d'un détail réel du logo
// à l'autre, un chapitre par service, rotation dans un seul sens, aucune pause, défilement jamais bloqué.
import * as THREE from './three.module.min.js';

const canvas = document.getElementById('scene');
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = await (await fetch('assets/img/axiom-contours.json')).json();
const W = C.w, H = C.h;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 860 ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 10, 20000);

// Environnement neutre : ciel couvert clair en haut, sol sombre en bas (reflets du verre et des arêtes)
function skyEnv() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#d9dde2'); grd.addColorStop(0.38, '#a9aeb4'); grd.addColorStop(0.5, '#6d7177');
  grd.addColorStop(0.53, '#1b1c1e'); grd.addColorStop(1, '#070708');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
  const r = g.createRadialGradient(300, 120, 10, 300, 120, 220);
  r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(skyEnv()).texture;

// Le symbole extrudé : verre fumé creux (faces avant et arrière) et fines arêtes d'aluminium poli
const logo = new THREE.Group(); scene.add(logo);
const D = 170, EDGE = 4.2;
const outerOf = (sh) => (Array.isArray(sh) ? sh : sh.outer);
const holesOf = (sh) => (Array.isArray(sh) ? [] : sh.holes || []);
const ring = (pts, p) => { pts.forEach((q, i) => { const x = q[0] - W / 2, y = -(q[1] - H / 2); i ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); return p; };
// Verre teinté bleu cobalt, comme le logo d'origine (bleu et argent)
const back = new THREE.MeshPhysicalMaterial({ color: 0x1d4f9c, roughness: 0.05, transparent: true, opacity: 0.62, side: THREE.BackSide,
  depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.2 });
const front = back.clone(); front.side = THREE.FrontSide; front.opacity = 0.42;
const edgeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08, envMapIntensity: 2.6 });
for (const sh of C.shapes) {
  const s = ring(outerOf(sh), new THREE.Shape());
  for (const h of holesOf(sh)) s.holes.push(ring(h, new THREE.Path()));
  const geo = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -D / 2);
  const mb = new THREE.Mesh(geo, back); mb.renderOrder = 1; logo.add(mb);
  const mf = new THREE.Mesh(geo, front); mf.renderOrder = 2; logo.add(mf);
  for (const pts of [outerOf(sh), ...holesOf(sh)]) {
    for (const z of [D / 2, -D / 2]) {
      const path = new THREE.CurvePath();
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue;
        path.add(new THREE.LineCurve3(new THREE.Vector3(a[0] - W / 2, -(a[1] - H / 2), z), new THREE.Vector3(b[0] - W / 2, -(b[1] - H / 2), z)));
      }
      const m = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 2, EDGE, 6, true), edgeMat); m.renderOrder = 3; logo.add(m);
    }
  }
}

// Les 6 images clés du storyboard validé : rotation (yaw), point visé sur le logo (unités du logo), distance caméra.
// A −30° large · B −15° large · C2 sommet du A · G2 courbe de l'orbite · D2 croisement traverse/jambe/orbite · E +30° large
const K = [
  { yaw: -30, look: [0, 0], dist: 3050 },
  { yaw: -15, look: [0, 0], dist: 2900 },
  { yaw: 0, look: [10, 290], dist: 1450 },
  { yaw: 7.5, look: [360, 225], dist: 1450 },
  { yaw: 15, look: [125, -20], dist: 1350 },
  { yaw: 30, look: [0, 0], dist: 3050 },
];
const ease = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const tmp = new THREE.Vector3();

let cible = 0, actuel = 0;
const debut = performance.now();
export function setProgress(t) { cible = Math.max(0, Math.min(K.length - 1, t)); }
// Pages intérieures : un angle fixe du storyboard (data-kf sur le canvas), le logo tourne lentement seul
const fixe = canvas.dataset.kf != null ? +canvas.dataset.kf : null;
if (fixe != null) { cible = actuel = fixe; }

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  // bureau : le logo se place dans la colonne gauche (grille 5/7), les légendes occupent la droite
  const decal = (canvas.dataset.decal != null ? +canvas.dataset.decal : 0.2) + (w < 1300 ? 0.07 : 0);   // part de la largeur dont on décale le logo vers la gauche
  if (w / h > 1.15 && decal) camera.setViewOffset(w, h, w * decal, 0, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

function frame(now) {
  actuel += (cible - actuel) * (reduit ? 1 : 0.12);            // lissage : rattrape 12 % de l'écart par image
  const i = Math.min(K.length - 2, Math.floor(actuel)), f = ease(actuel - i);
  const a = K[i], b = K[i + 1];
  // rotation lente jouée seule au chargement, qui s'efface dès qu'on défile
  const seul = reduit ? 0 : 6 * Math.sin((now - debut) / 6000) * (fixe != null ? 1 : Math.max(0, 1 - actuel));
  logo.rotation.set(0, THREE.MathUtils.degToRad(lerp(a.yaw, b.yaw, f) + seul), 0);
  tmp.set(lerp(a.look[0], b.look[0], f), lerp(a.look[1], b.look[1], f), D / 2).applyEuler(logo.rotation);
  // téléphone : plus de recul ; écran de bureau étroit : logo un peu plus petit pour ne pas passer sous le titre
  const dist = lerp(a.dist, b.dist, f) * (camera.aspect < 1 ? 1.9 : canvas.clientWidth < 1300 ? 1.3 : 1);
  const el = THREE.MathUtils.degToRad(-6);
  camera.position.set(tmp.x, tmp.y + Math.sin(el) * dist, tmp.z + Math.cos(el) * dist);
  camera.lookAt(tmp);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.documentElement.classList.add('scene-prete');
