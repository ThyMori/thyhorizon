// Les arbres abattus par le joueur (1.49). Logique pure. Le monde est déterministe : un arbre « existe » parce que le générateur le place ;
// pour qu'un arbre abattu disparaisse, on garde la liste de leurs positions EXACTES et on les écarte du placement (comme un village écarte les arbres).
// Le même index sert au dessin (dans le worker de tuiles) et à la collision (dans le jeu) : ce qu'on voit est ce qu'on heurte.

import { CHUNK_SIZE } from './chunk';

export type Blocker = (x: number, z: number) => boolean; // « cet endroit est-il dégagé ? »

const SAME_TREE = 0.05; // deux positions à moins de 5 cm sont le même arbre (la position vient du générateur, donc exacte)

// Combine deux « endroits dégagés » (l'un des deux suffit), en gardant null si aucun n'existe.
export function combineBlockers(a: Blocker | null, b: Blocker | null): Blocker | null {
  if (!a) return b;
  if (!b) return a;
  return (x, z) => a(x, z) || b(x, z);
}

export class FelledIndex {
  private readonly byChunk = new Map<string, Array<[number, number]>>(); // positions rangées par tuile de 64 m
  private count = 0;

  private static key(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  // Note un arbre abattu. Renvoie la tuile concernée, ou null s'il était déjà noté.
  add(x: number, z: number): { cx: number; cz: number } | null {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    if (this.has(x, z)) return null;
    const k = FelledIndex.key(cx, cz);
    const list = this.byChunk.get(k) ?? [];
    list.push([x, z]);
    this.byChunk.set(k, list);
    this.count++;
    return { cx, cz };
  }

  // Cet arbre est-il déjà abattu ?
  has(x: number, z: number): boolean {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        // un arbre sur le bord d'une tuile : la liste peut être rangée dans sa voisine à cause de l'arrondi
        const list = this.byChunk.get(FelledIndex.key(cx + dx, cz + dz));
        if (list && list.some(([px, pz]) => Math.abs(px - x) < SAME_TREE && Math.abs(pz - z) < SAME_TREE)) return true;
      }
    }
    return false;
  }

  get size(): number {
    return this.count;
  }

  // Toutes les positions, à plat (x, z, x, z…) : pour les envoyer au worker.
  flat(): number[] {
    const out: number[] = [];
    for (const list of this.byChunk.values()) for (const [x, z] of list) out.push(x, z);
    return out;
  }

  // « Cet endroit est-il un arbre abattu ? » pour la tuile (cx, cz), ou null s'il n'y en a aucun dedans (les arbres sont alors inchangés).
  blockerForChunk(cx: number, cz: number): Blocker | null {
    const list = this.byChunk.get(FelledIndex.key(cx, cz));
    if (!list || list.length === 0) return null;
    return (x, z) => list.some(([px, pz]) => Math.abs(px - x) < SAME_TREE && Math.abs(pz - z) < SAME_TREE);
  }
}
