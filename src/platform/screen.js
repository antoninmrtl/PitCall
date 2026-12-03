// Netteté sur écrans Retina : le canvas est dessiné en pixels réels (plafonnés à 2 pour la fluidité).
export const DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
