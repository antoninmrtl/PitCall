// Décor complet du circuit (visuel « fin de journée ») : assemble les étapes dans le bon ordre de calques.
// Herbe → parkings → dégagements → rails → piste → panneaux et mâts → tribune → stands et tour → forêt.
import { drawTrackReal } from '../artReal.js';
import { drawPitReal } from './pits.js';
import { drawRunoffs, drawTrackside, drawBuildings, drawParkings, drawForest, drawLake } from './props.js';

export { geometry } from './geometry.js';
export { bake } from './bake.js';

export function drawWorld(g, G) {
  drawTrackReal(g, G.box, G.fit, G.track, G.u, {
    ground: () => { drawLake(g, G); drawParkings(g, G); },
    runoff: () => drawRunoffs(g, G),
    trackside: () => drawTrackside(g, G),
    buildings: (stand) => { drawPitReal(g, G); for (const s of stand) G.reserve(s.x, s.y, G.W * 0.6); drawBuildings(g, G); },
    forest: (stand) => drawForest(g, G, stand),
  });
}
