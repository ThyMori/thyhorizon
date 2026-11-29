// Tests des murs : grille de 2 m, visée, refus, retrait, collision.
import { describe, expect, it } from 'vitest';
import { WALL_LENGTH, WALL_THICK, aimPoint, distToWall, nearestEdge, pushOutOfWalls, sameWall, wallEnds, wallRefusal, wallSpotFor, wallToRemove } from './walls';

describe('grille de murs', () => {
  it('les côtés de case ont leur centre sur la grille de 2 m', () => {
    for (const [ax, az] of [[0.3, 0.1], [5.7, -3.2], [-4.4, 8.9], [1, 1], [100.2, -50.7]] as const) {
      const w = nearestEdge(ax, az);
      if (w.yaw === 0) {
        expect(((w.x % 2) + 2) % 2).toBeCloseTo(1, 9); // x impair
        expect(((w.z % 2) + 2) % 2).toBeCloseTo(0, 9); // z pair
      } else {
        expect(((w.x % 2) + 2) % 2).toBeCloseTo(0, 9);
        expect(((w.z % 2) + 2) % 2).toBeCloseTo(1, 9);
      }
    }
  });
  it('les bouts d\'un mur tombent sur des coins de case, donc deux murs se raccordent', () => {
    const a = wallEnds({ x: 1, z: 0, yaw: 0 }); // le long de x, de 0 à 2
    const b = wallEnds({ x: 2, z: 1, yaw: Math.PI / 2 }); // le long de z, de 0 à 2
    expect([a.bx, a.bz]).toEqual([2, 0]);
    expect(b.az).toBeCloseTo(0, 9);
    expect(b.ax).toBeCloseTo(2, 9);
    expect(Math.abs(a.bx - b.ax)).toBeLessThan(1e-9); // ils se touchent au coin (2, 0)
  });
  it('on vise devant soi', () => {
    // yaw 0 = nord = −z
    const p = aimPoint(0, 0, 0);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.z).toBeLessThan(0);
    const w = wallSpotFor(0.1, 0.1, 0); // vise (0.1, −1.7) : le côté le long de x au centre (1, −2) ou celui le long de z en (0, −1)
    expect(Number.isFinite(w.x)).toBe(true);
    expect(wallSpotFor(0.1, 0.1, 0)).toEqual(w); // stable
  });
  it('un même côté = un même mur', () => {
    expect(sameWall({ x: 1, z: 0, yaw: 0 }, { x: 1.01, z: 0, yaw: 0 })).toBe(true);
    expect(sameWall({ x: 1, z: 0, yaw: 0 }, { x: 1, z: 0, yaw: Math.PI / 2 })).toBe(false);
  });
});

describe('poser et retirer', () => {
  const wall = { x: 1, z: -2, yaw: 0 };
  it('refuse un mur déjà là ou trop près de soi', () => {
    expect(wallRefusal(wall, 1, 5, [wall])).toMatch(/déjà un mur/);
    expect(wallRefusal(wall, 1, -2.2, [])).toMatch(/trop près/);
    expect(wallRefusal(wall, 1, 2, [])).toBeNull();
  });
  it('retire le mur visé, pas un mur lointain', () => {
    const far = { x: 21, z: -2, yaw: 0 };
    const target = wallToRemove(1, 0, 0, [far, wall]); // on regarde vers (1, −1.8)
    expect(target).toEqual(wall);
    expect(wallToRemove(1, 0, 0, [far])).toBeNull();
  });
  it('distance au mur', () => {
    expect(distToWall(1, 3, wall)).toBeCloseTo(5, 9);
    expect(distToWall(5, -2, wall)).toBeCloseTo(3, 9); // au-delà du bout (x = 2)
  });
});

describe('collision', () => {
  const wall = { x: 1, z: 0, yaw: 0 }; // le long de x, de (0,0) à (2,0)
  it('repousse un joueur trop près, des deux côtés', () => {
    const r = 0.35;
    const a = pushOutOfWalls([wall], 1, 0.1, r);
    expect(a.z).toBeCloseTo(r + WALL_THICK / 2, 6);
    const b = pushOutOfWalls([wall], 1, -0.1, r);
    expect(b.z).toBeCloseTo(-(r + WALL_THICK / 2), 6);
  });
  it('ne bouge pas un joueur loin', () => {
    expect(pushOutOfWalls([wall], 1, 3, 0.35)).toEqual({ x: 1, z: 3 });
    expect(pushOutOfWalls([], 4, 4, 0.35)).toEqual({ x: 4, z: 4 });
  });
  it('contourne le bout du mur et gère le point pile sur la ligne', () => {
    const e = pushOutOfWalls([wall], 2.1, 0, 0.35); // au-delà du bout : poussé vers l'extérieur
    expect(e.x).toBeGreaterThan(2.1);
    const on = pushOutOfWalls([wall], 1, 0, 0.35);
    expect(Math.hypot(on.x - 1, on.z)).toBeGreaterThanOrEqual(0.35);
  });
  it('un coin de deux murs repousse aussi', () => {
    const w2 = { x: 2, z: 1, yaw: Math.PI / 2 }; // le long de z, de (2,0) à (2,2)
    const p = pushOutOfWalls([wall, w2], 1.9, 0.1, 0.35);
    expect(distToWall(p.x, p.z, wall)).toBeGreaterThanOrEqual(0.35 + WALL_THICK / 2 - 1e-6);
    expect(distToWall(p.x, p.z, w2)).toBeGreaterThanOrEqual(0.35 + WALL_THICK / 2 - 1e-6);
  });
  it('WALL_LENGTH est la taille de la case', () => expect(WALL_LENGTH).toBe(2));
});
