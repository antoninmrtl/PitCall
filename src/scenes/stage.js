// Scène commune « circuit filmé » : la caméra principale filme le circuit dans son cadre,
// une 2e caméra filme l'interface par-dessus. Utilisée par l'accueil (course de démo) et la course.
import { computeLayout } from './layout.js';
import { RaceView } from './raceView.js';
import { Juice } from './effects.js';
import { CamDirector } from './camera.js';
import { UI } from './art.js';

/** À appeler une fois par scène (dans create) : range chaque objet ajouté dans la bonne caméra. */
export function routeCameras(scene) {
  scene.hudCam = null; scene.inTrack = false;
  if (scene._routed) return;
  scene._routed = true;
  scene.events.on('addedtoscene', (o) => {
    if (!scene.hudCam) return;
    if (scene.inTrack) scene.hudCam.ignore(o); else scene.cameras.main.ignore(o);
  });
}

/** Détruit tout et reconstruit le circuit filmé pour la taille d'écran actuelle. */
export function buildStage(scene, race, camMode, adjust) {
  scene.tweens.killAll();
  for (const o of scene.children.getChildren().slice()) o.destroy();
  scene.L = computeLayout(scene.scale.width, scene.scale.height);
  adjust?.(scene.L);
  if (scene.hudCam) scene.cameras.remove(scene.hudCam);
  scene.hudCam = null;
  scene.cameras.main.setRotation(0).setZoom(1);
  scene.hudCam = scene.cameras.add(0, 0, scene.L.w, scene.L.h);
  scene.director = new CamDirector(scene, camMode);
  scene.juice = new Juice(scene);
  scene.view = new RaceView(scene, scene.track);
  scene.view.setRace(race);
  drawCorners(scene);
}

/** Coins arrondis du cadre du circuit (la caméra filme un rectangle). */
function drawCorners(scene) {
  const g = scene.add.graphics().setDepth(9), b = scene.L.track, r = 16 * scene.L.u;
  g.fillStyle(UI.bg, 1);
  for (const [cx, cy, a] of [[b.x + r, b.y + r, Math.PI], [b.x + b.w - r, b.y + r, -Math.PI / 2], [b.x + b.w - r, b.y + b.h - r, 0], [b.x + r, b.y + b.h - r, Math.PI / 2]]) {
    const pts = [{ x: cx + Math.cos(a + Math.PI / 4) * r * Math.SQRT2, y: cy + Math.sin(a + Math.PI / 4) * r * Math.SQRT2 }];
    for (let k = 0; k <= 8; k++) { const t = a + (k / 8) * (Math.PI / 2); pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r }); }
    g.fillPoints(pts, true);
  }
}

/** Écoute le redimensionnement tant que la scène vit. */
export function onResize(scene, fn) {
  const h = () => fn();
  scene.scale.on('resize', h);
  scene.events.once('shutdown', () => scene.scale.off('resize', h));
}
