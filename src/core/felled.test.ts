// Tests de l'index des arbres abattus : ajout, doublon, bord de tuile, filtre par tuile, fusion des filtres.
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE } from './chunk';
import { FelledIndex, combineBlockers } from './felled';

describe('arbres abattus', () => {
  it('note un arbre une seule fois', () => {
    const f = new FelledIndex();
    expect(f.add(10.5, 20.25)).toEqual({ cx: 0, cz: 0 });
    expect(f.add(10.5, 20.25)).toBeNull();
    expect(f.size).toBe(1);
    expect(f.has(10.5, 20.25)).toBe(true);
    expect(f.has(10.7, 20.25)).toBe(false); // 20 cm plus loin : un autre arbre
  });
  it('le filtre d\'une tuile ne retient que ses arbres', () => {
    const f = new FelledIndex();
    f.add(5, 5);
    f.add(CHUNK_SIZE + 5, 5);
    const b = f.blockerForChunk(0, 0)!;
    expect(b(5, 5)).toBe(true);
    expect(b(CHUNK_SIZE + 5, 5)).toBe(false);
    expect(f.blockerForChunk(3, 3)).toBeNull(); // aucune modification : arbres inchangés
  });
  it('flat() renvoie x, z à plat', () => {
    const f = new FelledIndex();
    f.add(1, 2);
    f.add(3, 4);
    expect(f.flat().sort()).toEqual([1, 2, 3, 4]);
  });
  it('combineBlockers fait le « ou » des deux filtres', () => {
    const a = (x: number) => x === 1;
    const b = (x: number) => x === 2;
    expect(combineBlockers(null, null)).toBeNull();
    expect(combineBlockers(a, null)).toBe(a);
    const c = combineBlockers(a, b)!;
    expect([c(1, 0), c(2, 0), c(3, 0)]).toEqual([true, true, false]);
  });
});
