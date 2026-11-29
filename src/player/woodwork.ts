// Le travail du bois à pied (1.49) : abattre un arbre à la hache (F tenue), débiter le tronc, ramasser (E) et poser (Maj+E) des rondins.
// Cette classe relie la logique pure (core/forestry.ts, core/inventory.ts) au jeu : elle lit les arbres proches, écrit les modifications du monde,
// prévient les ouvriers de tuiles. Elle ne dessine rien : le dessin des souches, troncs et rondins est dans render/editObjects.ts.

import { FelledIndex } from '../core/felled';
import { REACH, chopSeconds, cutSeconds, distToSegment, inFront, logPositions, logsFromTree, stepChop, trunkLength } from '../core/forestry';
import { CARRY_LIMIT_KG, ITEMS, Inventory, addItem, canCarry, loadText, removeItem } from '../core/inventory';
import { TRUNK_BASE, trunkRadius } from '../core/trees';
import type { EditStore, WorldEdit } from '../core/worldEdits';
import type { PlayerControls } from './controls';
import type { ChunkManager } from '../world/chunkManager';
import { worldClock } from '../core/worldClock';

// Ce dont le travail du bois a besoin dans le jeu.
export interface WoodworkDeps {
  controls: PlayerControls;
  edits: EditStore;
  felled: FelledIndex;
  chunks: ChunkManager;
  getInventory(): Inventory;
  setInventory(inv: Inventory): void;
  refusal(): string | null; // pourquoi on ne peut pas travailler maintenant (à bord, monde en chargement…), ou null
  say(message: string): void; // un message à l'écran
}

// Une cible de la hache : un arbre debout ou un tronc couché.
type Target =
  | { kind: 'tree'; key: string; dist: number; x: number; z: number; size: number; treeKind: 'conifer' | 'broadleaf' | 'acacia'; label: string }
  | { kind: 'trunk'; key: string; dist: number; edit: WorldEdit; label: string };

export interface WorkStatus {
  label: string; // « Abattre… »
  fraction: number; // 0 à 1
}

export class Woodwork {
  private readonly progress = new Map<string, number>(); // travail déjà fait sur chaque cible (s), gardé tant que la page reste ouverte

  constructor(private readonly d: WoodworkDeps) {}

  // F vient d'être pressée : on le dit s'il n'y a rien à couper.
  begin(): void {
    const reason = this.d.refusal();
    if (reason) return this.d.say(reason);
    if (!this.findTarget()) {
      this.d.say('Rien à couper à portée : approche-toi d\'un arbre ou d\'un tronc et regarde-le, puis maintiens F.');
    }
  }

  // La cible de la hache : l'arbre ou le tronc le plus proche, à portée et en face.
  private findTarget(): Target | null {
    const c = this.d.controls;
    let best: Target | null = null;
    for (const t of c.trees.nearby(c.x, c.z)) {
      if (t.form !== undefined && t.form !== 'dead') continue; // ni souche ni tronc tombé du monde : seulement les arbres debout (vivants ou secs)
      const r = trunkRadius(t);
      const hit = inFront(c.x, c.z, c.yaw, t.x, t.z, r);
      if (!hit.ok || (best && hit.dist >= best.dist)) continue;
      best = { kind: 'tree', key: `t:${t.x.toFixed(3)},${t.z.toFixed(3)}`, dist: hit.dist, x: t.x, z: t.z, size: t.size, treeKind: t.kind, label: 'Abattre l\'arbre' };
    }
    for (const e of this.d.edits.near(c.x, c.z, 14)) {
      if (e.type !== 'trunk') continue;
      const a = e.yaw;
      const len = trunkLength(e.size ?? 1);
      const ax = e.x + Math.cos(a) * 0.9;
      const az = e.z + Math.sin(a) * 0.9;
      const bx = e.x + Math.cos(a) * (0.9 + len);
      const bz = e.z + Math.sin(a) * (0.9 + len);
      // point du tronc le plus proche du joueur : c'est lui qu'on regarde
      const t = Math.min(1, Math.max(0, ((c.x - ax) * (bx - ax) + (c.z - az) * (bz - az)) / (len * len)));
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      const r = TRUNK_BASE[e.kind ?? 'broadleaf'] * (e.size ?? 1) * 0.8;
      if (distToSegment(c.x, c.z, ax, az, bx, bz) - r > REACH) continue;
      const hit = inFront(c.x, c.z, c.yaw, px, pz, r);
      if (!hit.ok || (best && hit.dist >= best.dist)) continue;
      best = { kind: 'trunk', key: `k:${e.id}`, dist: hit.dist, edit: e, label: 'Débiter le tronc' };
    }
    return best;
  }

  // Appelée à chaque image. `holding` = F est tenue. Renvoie l'état du travail (pour la jauge), ou null s'il n'y a pas de travail en cours.
  update(dt: number, holding: boolean): WorkStatus | null {
    if (!holding) return null;
    if (this.d.refusal()) return null;
    const target = this.findTarget();
    if (!target) return null;
    const size = target.kind === 'tree' ? target.size : target.edit.size ?? 1;
    const work = target.kind === 'tree' ? chopSeconds(size) : cutSeconds(size);
    const step = stepChop(this.progress.get(target.key) ?? 0, dt, work);
    if (!step.done) {
      this.progress.set(target.key, step.progress);
      return { label: target.label, fraction: step.progress / work };
    }
    this.progress.delete(target.key);
    if (target.kind === 'tree') this.fell(target);
    else this.cutTrunk(target.edit);
    return null;
  }

  // L'arbre tombe : une souche reste, un tronc se couche (dans la direction opposée au joueur), l'arbre disparaît du terrain.
  private fell(t: Extract<Target, { kind: 'tree' }>): void {
    const c = this.d.controls;
    const now = worldClock.now();
    const wood = { size: t.size, kind: t.treeKind };
    const a = Math.atan2(t.z - c.z, t.x - c.x); // direction de chute : loin du joueur
    if (this.d.felled.has(t.x, t.z)) return; // déjà abattu (sécurité)
    const stump = this.d.edits.add('stump', t.x, t.z, 0, now, undefined, undefined, undefined, wood);
    if (!stump) return this.d.say('Trop de constructions : retires-en avant d\'abattre un arbre.');
    this.d.edits.add('trunk', t.x, t.z, a, now, undefined, undefined, undefined, wood);
    const tile = this.d.felled.add(t.x, t.z); // l'arbre n'est plus dans le monde
    if (tile) this.d.chunks.setFelled([t.x, t.z], [tile]);
    c.trees.clear(); // la collision oublie le tronc debout
    this.d.say(`Arbre abattu : un tronc couché de ${logsFromTree(t.size)} rondin${logsFromTree(t.size) > 1 ? 's' : ''}. Maintiens F devant le tronc pour le débiter.`);
  }

  // Le tronc est débité : des rondins restent par terre, bout à bout.
  private cutTrunk(e: WorldEdit): void {
    const now = worldClock.now();
    const size = e.size ?? 1;
    const kind = e.kind ?? 'broadleaf';
    this.d.edits.remove(e.id);
    let n = 0;
    for (const p of logPositions(e.x, e.z, e.yaw, size)) {
      if (this.d.edits.add('log', p.x, p.z, e.yaw, now, undefined, undefined, undefined, { size, kind })) n++;
    }
    this.d.say(`${n} rondin${n > 1 ? 's' : ''} par terre (${ITEMS.log.weightKg} kg pièce). E pour en ramasser un, tu ne portes pas plus de ${CARRY_LIMIT_KG} kg.`);
  }

  // E : ramasse le rondin le plus proche (à 2,4 m) si ce n'est pas trop lourd.
  pickUp(): void {
    const reason = this.d.refusal();
    if (reason) return this.d.say(reason);
    const c = this.d.controls;
    const log = this.d.edits.nearest(c.x, c.z, 2.4, 'log');
    if (!log) return this.d.say('Aucun rondin à moins de 2,4 m.');
    const inv = this.d.getInventory();
    if (!canCarry(inv, 'log')) return this.d.say(`Trop lourd : tu portes déjà ${loadText(inv)}. Pose un rondin (Maj+E) ou bâtis sur place.`);
    const next = addItem(inv, 'log');
    if (!next || !this.d.edits.remove(log.id)) return;
    this.d.setInventory(next);
    this.d.say(`Rondin ramassé : tu portes ${loadText(next)}.`);
  }

  // Maj+E : pose un rondin devant soi.
  drop(): void {
    const reason = this.d.refusal();
    if (reason) return this.d.say(reason);
    const inv = this.d.getInventory();
    const next = removeItem(inv, 'log');
    if (!next) return this.d.say('Tu ne portes aucun rondin.');
    const c = this.d.controls;
    const x = c.x - Math.sin(c.yaw) * 1.4; // devant soi
    const z = c.z - Math.cos(c.yaw) * 1.4;
    const a = Math.atan2(-Math.cos(c.yaw), -Math.sin(c.yaw)) + Math.PI / 2; // couché en travers du regard
    if (!this.d.edits.add('log', x, z, a, worldClock.now(), undefined, undefined, undefined, { size: 1, kind: 'broadleaf' })) return this.d.say('Trop de constructions : retires-en avant d\'en poser.');
    this.d.setInventory(next);
    this.d.say(`Rondin posé : tu portes ${loadText(next)}.`);
  }

  // Au chargement : les arbres déjà abattus (souches relues) disparaissent du terrain et de la collision.
  syncFelled(): void {
    const points: number[] = [];
    const chunks = new Map<string, { cx: number; cz: number }>();
    for (const e of this.d.edits.all()) {
      if (e.type !== 'stump') continue;
      const tile = this.d.felled.add(e.x, e.z);
      if (!tile) continue;
      points.push(e.x, e.z);
      chunks.set(`${tile.cx},${tile.cz}`, tile);
    }
    if (points.length > 0) {
      this.d.chunks.setFelled(points, [...chunks.values()]);
      this.d.controls.trees.clear();
    }
  }
}

