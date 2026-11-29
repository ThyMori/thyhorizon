// Les murs de bois (1.50). Logique pure. Un mur est un segment de 2 m posé sur une GRILLE de 2 m : chaque mur occupe un côté d'une case.
// Pourquoi une grille ? Les murs se raccordent bout à bout sans trou ni chevauchement, et la maison (étape 4) se bâtira case par case, comme dans Wurm.
// Un mur = une modification du monde de type `wall` ; son `yaw` vaut 0 (le mur court le long de x) ou π/2 (le long de z).

import { distToSegment } from './forestry';

export const WALL_LENGTH = 2; // longueur d'un mur (m) = taille d'une case de la grille
export const WALL_THICK = 0.14; // épaisseur (m)
export const WALL_HEIGHT = 2.4; // hauteur (m)
export const WALL_PLANKS = 4; // planches pour un mur
export const WALL_AIM = 1.8; // on vise le point situé à cette distance devant le joueur
export const WALL_MIN_GAP = 0.55; // un mur ne se pose pas plus près du joueur que cela (sinon on se retrouve dedans)
const SAME = 0.05; // deux murs dont le centre est à moins de 5 cm au même endroit sont le même mur

// Un mur à poser ou posé : centre et direction (yaw 0 = le long de x, π/2 = le long de z).
export interface WallSpot {
  x: number;
  z: number;
  yaw: number;
}

// Les deux bouts d'un mur.
export function wallEnds(w: WallSpot): { ax: number; az: number; bx: number; bz: number } {
  const dx = Math.cos(w.yaw) * (WALL_LENGTH / 2); // demi-longueur dans le plan x/z
  const dz = Math.sin(w.yaw) * (WALL_LENGTH / 2);
  return { ax: w.x - dx, az: w.z - dz, bx: w.x + dx, bz: w.z + dz };
}

// Le point visé : devant le joueur (le yaw du jeu : l'avant est (−sin yaw, −cos yaw)).
export function aimPoint(px: number, pz: number, yaw: number): { x: number; z: number } {
  return { x: px - Math.sin(yaw) * WALL_AIM, z: pz - Math.cos(yaw) * WALL_AIM };
}

// Le côté de case le plus proche d'un point : les murs « le long de x » ont leur centre en (2i + 1, 2j), ceux « le long de z » en (2i, 2j + 1).
export function nearestEdge(ax: number, az: number): WallSpot {
  const L = WALL_LENGTH;
  const alongX: WallSpot = { x: L * Math.floor(ax / L) + L / 2, z: L * Math.round(az / L), yaw: 0 };
  const alongZ: WallSpot = { x: L * Math.round(ax / L), z: L * Math.floor(az / L) + L / 2, yaw: Math.PI / 2 };
  const dX = (alongX.x - ax) ** 2 + (alongX.z - az) ** 2;
  const dZ = (alongZ.x - ax) ** 2 + (alongZ.z - az) ** 2;
  return dX <= dZ ? alongX : alongZ;
}

// Où le joueur poserait-il un mur ? (le côté de case le plus proche du point visé)
export const wallSpotFor = (px: number, pz: number, yaw: number): WallSpot => {
  const a = aimPoint(px, pz, yaw);
  return nearestEdge(a.x, a.z);
};

// Deux murs sont-ils au même endroit ?
export const sameWall = (a: WallSpot, b: WallSpot): boolean => Math.abs(a.x - b.x) < SAME && Math.abs(a.z - b.z) < SAME && Math.abs(Math.sin(a.yaw - b.yaw)) < 0.01;

// Distance du joueur au mur (m), le long du segment.
export function distToWall(px: number, pz: number, w: WallSpot): number {
  const e = wallEnds(w);
  return distToSegment(px, pz, e.ax, e.az, e.bx, e.bz);
}

// Pose possible ? Renvoie une phrase d'explication si non, null si oui. `walls` = les murs déjà posés autour.
export function wallRefusal(spot: WallSpot, px: number, pz: number, walls: WallSpot[]): string | null {
  if (walls.some((w) => sameWall(w, spot))) return 'Il y a déjà un mur ici.';
  if (distToWall(px, pz, spot) < WALL_MIN_GAP) return 'Recule d\'un pas : tu es trop près de l\'endroit du mur.';
  return null;
}

// Le mur à retirer : celui dont le centre est le plus près du point visé, à moins de 1,3 m (ou null).
export function wallToRemove(px: number, pz: number, yaw: number, walls: WallSpot[]): WallSpot | null {
  const a = aimPoint(px, pz, yaw);
  let best: WallSpot | null = null;
  let bd = 1.3 * 1.3;
  for (const w of walls) {
    const d = (w.x - a.x) ** 2 + (w.z - a.z) ** 2;
    if (d <= bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}

// Collision : repousse un cercle (x, z, rayon) hors des murs. On ne traverse pas un mur, on glisse le long.
export function pushOutOfWalls(walls: WallSpot[], x: number, z: number, radius: number): { x: number; z: number } {
  let px = x;
  let pz = z;
  for (let pass = 0; pass < 2; pass++) {
    // deux passes : un coin entre deux murs
    for (const w of walls) {
      const e = wallEnds(w);
      const dx = e.bx - e.ax;
      const dz = e.bz - e.az;
      const t = Math.min(1, Math.max(0, ((px - e.ax) * dx + (pz - e.az) * dz) / (dx * dx + dz * dz))); // point du segment le plus proche
      const cx = e.ax + dx * t;
      const cz = e.az + dz * t;
      const min = radius + WALL_THICK / 2; // distance minimale au milieu du mur
      const d = Math.hypot(px - cx, pz - cz);
      if (d >= min) continue;
      if (d < 1e-6) {
        // exactement sur la ligne du mur : on sort par la normale du mur (arbitraire mais stable)
        px += -Math.sin(w.yaw) * min;
        pz += Math.cos(w.yaw) * min;
      } else {
        px = cx + ((px - cx) / d) * min;
        pz = cz + ((pz - cz) / d) * min;
      }
    }
  }
  return { x: px, z: pz };
}
