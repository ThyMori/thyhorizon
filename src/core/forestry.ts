// Le travail du bois (1.49). Logique pure. Inspiré de Wurm : abattre un arbre demande des coups répétés (plus l'arbre est gros, plus il en faut),
// l'arbre abattu laisse une souche et un tronc couché, le tronc se débite en rondins (plus l'arbre est gros, plus il en donne).
// Tout ce qui change avec le temps (la souche qui pourrit ou repousse) se CALCULE à partir de la date d'abattage : rien n'est mis à jour image par image.

import { DAY_MS } from './plants';

export type TreeKindName = 'conifer' | 'broadleaf' | 'acacia';
export const TREE_KINDS: readonly TreeKindName[] = ['conifer', 'broadleaf', 'acacia'];

export const REACH = 2.6; // portée de la hache depuis le joueur jusqu'à l'écorce (m)
export const REACH_CONE = 0.55; // il faut regarder à peu près vers la cible : cosinus minimal de l'angle (≈ 57°)

// Secondes de coups à donner pour abattre un arbre de taille `size` (1 = arbre moyen) : de 5 s pour un jeune plant à 13 s pour un géant.
export const chopSeconds = (size: number): number => 3 + 4 * Math.min(Math.max(size, 0.3), 3);
// Secondes pour débiter un tronc couché en rondins.
export const cutSeconds = (size: number): number => 2 + 2 * Math.min(Math.max(size, 0.3), 3);

// Combien de rondins donne un arbre : les vieux et les gros en donnent plus (1 à 5).
export const logsFromTree = (size: number): number => Math.min(5, Math.max(1, Math.round(size * 2)));

export const SAW_SECONDS = 4; // durée pour scier un rondin en planches (1.50)
export const PLANKS_PER_LOG = 6; // planches tirées d'un rondin (comme dans Wurm)
export const LOG_LENGTH = 1.7; // longueur d'un rondin (m)
export const logRadius = (size: number): number => 0.12 + 0.05 * Math.min(Math.max(size, 0.3), 3); // rayon d'un rondin selon l'arbre d'où il vient
// Longueur du tronc couché (m) : tient ses rondins bout à bout.
export const trunkLength = (size: number): number => Math.max(LOG_LENGTH, logsFromTree(size) * LOG_LENGTH);

// Avance le travail de `dt` secondes (progress et work en secondes). Renvoie la nouvelle progression et si c'est fini.
export function stepChop(progress: number, dt: number, work: number): { progress: number; done: boolean } {
  const p = Math.min(work, Math.max(0, progress) + Math.max(0, dt));
  return { progress: p, done: p >= work };
}

// Nombre pseudo-aléatoire stable (0 à 1) à partir d'un texte (l'identifiant de la souche : son sort ne change jamais d'une visite à l'autre).
export function hashId(text: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// Le sort d'une souche : 40 % repoussent (un rejet apparaît entre 60 et 150 jours), les autres pourrissent (entre 1 et 3 ans).
export const SPROUT_SHARE = 0.4;
export const SPROUT_MIN_DAYS = 60;
export const SPROUT_SPAN_DAYS = 90;
export const ROT_MIN_DAYS = 365;
export const ROT_SPAN_DAYS = 730;

export interface StumpState {
  stage: 'fresh' | 'old' | 'rotten' | 'gone'; // fraîche, vieillie, pourrie (basse et sombre), disparue
  rot: number; // 0 (fraîche) à 1 (disparue) ; reste 0 si la souche repousse
  sproutAt: number | null; // instant (ms) où un rejet apparaît ; null = cette souche ne repousse pas
}

// L'état d'une souche à l'instant `nowMs`, d'après son identifiant et la date d'abattage `felledAt`.
export function stumpState(id: string, felledAt: number, nowMs: number): StumpState {
  const age = Math.max(0, nowMs - felledAt);
  if (hashId(id, 1) < SPROUT_SHARE) {
    const sproutAt = felledAt + (SPROUT_MIN_DAYS + hashId(id, 2) * SPROUT_SPAN_DAYS) * DAY_MS;
    return { stage: age < 30 * DAY_MS ? 'fresh' : 'old', rot: 0, sproutAt }; // celle qui repousse ne pourrit pas
  }
  const rotMs = (ROT_MIN_DAYS + hashId(id, 3) * ROT_SPAN_DAYS) * DAY_MS;
  const rot = Math.min(1, age / rotMs);
  const stage: StumpState['stage'] = rot >= 1 ? 'gone' : rot >= 0.6 ? 'rotten' : age >= 30 * DAY_MS ? 'old' : 'fresh';
  return { stage, rot, sproutAt: null };
}

// Les rondins d'un tronc : positions bout à bout le long du tronc, en partant du pied. `a` = direction de chute (rad, dans le plan x/z).
export function logPositions(x: number, z: number, a: number, size: number): Array<{ x: number; z: number }> {
  const n = logsFromTree(size);
  const out: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < n; i++) {
    const d = 0.9 + (i + 0.5) * LOG_LENGTH; // distance au pied (on laisse un peu de place à la souche)
    out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d });
  }
  return out;
}

// Distance d'un point (px, pz) à un segment [(ax, az) → (bx, bz)].
export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

// Une cible est-elle « à portée et en face » ? (p = joueur, yaw = son cap ; la cible est un point, `radius` son épaisseur.)
// Le yaw du jeu : l'avant est (−sin yaw, −cos yaw) (voir CLAUDE.md, repères du monde).
export function inFront(px: number, pz: number, yaw: number, tx: number, tz: number, radius: number): { ok: boolean; dist: number } {
  const dx = tx - px;
  const dz = tz - pz;
  const d = Math.hypot(dx, dz);
  const dist = Math.max(0, d - radius); // distance jusqu'à l'écorce
  if (dist > REACH) return { ok: false, dist };
  if (d < radius + 0.3) return { ok: true, dist }; // tout contre : on regarde forcément la cible
  const dot = (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / d; // cosinus de l'angle entre le regard et la cible
  return { ok: dot >= REACH_CONE, dist };
}
