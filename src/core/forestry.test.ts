// Tests de la sylviculture : durées, nombre de rondins, devenir d'une souche (dates), visée.
import { describe, expect, it } from 'vitest';
import { DAY_MS } from './plants';
import { PLANKS_PER_LOG, SAW_SECONDS, LOG_LENGTH, ROT_MIN_DAYS, SPROUT_MIN_DAYS, chopSeconds, cutSeconds, distToSegment, hashId, inFront, logPositions, logsFromTree, stepChop, stumpState } from './forestry';

describe('travail du bois', () => {
  it('un gros arbre demande plus de temps et donne plus de rondins', () => {
    expect(chopSeconds(2)).toBeGreaterThan(chopSeconds(0.5));
    expect(cutSeconds(2)).toBeGreaterThan(cutSeconds(0.5));
    expect(logsFromTree(0.3)).toBeGreaterThanOrEqual(1);
    expect(logsFromTree(10)).toBe(5);
    expect(logsFromTree(2)).toBeGreaterThan(logsFromTree(0.6));
  });
  it('stepChop avance puis finit', () => {
    let r = { progress: 0, done: false };
    for (let i = 0; i < 5; i++) r = stepChop(r.progress, 0.1, 1);
    expect(r.progress).toBeCloseTo(0.5, 5);
    expect(r.done).toBe(false);
    for (let i = 0; i < 6; i++) r = stepChop(r.progress, 0.1, 1);
    expect(r.done).toBe(true);
  });
  it('les rondins sont bout à bout le long du tronc', () => {
    const p = logPositions(0, 0, 0, 2);
    expect(p).toHaveLength(logsFromTree(2));
    expect(p[1]!.x - p[0]!.x).toBeCloseTo(LOG_LENGTH, 5);
    expect(p.every((q) => Math.abs(q.z) < 1e-9)).toBe(true);
  });
  it('distToSegment', () => {
    expect(distToSegment(0, 1, -1, 0, 1, 0)).toBeCloseTo(1, 9);
    expect(distToSegment(3, 0, -1, 0, 1, 0)).toBeCloseTo(2, 9);
    expect(distToSegment(5, 5, 0, 0, 0, 0)).toBeCloseTo(Math.hypot(5, 5), 9);
  });
  it('la visée : devant oui, derrière non, trop loin non', () => {
    // yaw 0 = nord = −z
    expect(inFront(0, 0, 0, 0, -2, 0.3).ok).toBe(true);
    expect(inFront(0, 0, 0, 0, 2, 0.3).ok).toBe(false);
    expect(inFront(0, 0, 0, 0, -9, 0.3).ok).toBe(false);
    expect(inFront(0, 0, Math.PI / 2, -2, 0, 0.3).ok).toBe(true); // yaw π/2 = ouest = −x
  });
});

describe('souches', () => {
  const ids = Array.from({ length: 200 }, (_, i) => `id${i}`);
  it('le hasard par identifiant est stable et entre 0 et 1', () => {
    for (const id of ids) {
      const h = hashId(id, 1);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
      expect(hashId(id, 1)).toBe(h);
    }
  });
  it('une souche fraîche est fraîche, puis vieillit', () => {
    const s0 = stumpState('abc', 0, 0);
    expect(s0.stage).toBe('fresh');
    expect(stumpState('abc', 0, 60 * DAY_MS).stage).not.toBe('fresh');
  });
  it('une part des souches repousse (jamais avant le délai), les autres pourrissent puis disparaissent', () => {
    const sprouting = ids.filter((id) => stumpState(id, 0, 0).sproutAt !== null);
    expect(sprouting.length).toBeGreaterThan(40);
    expect(sprouting.length).toBeLessThan(120);
    for (const id of sprouting) {
      const at = stumpState(id, 0, 0).sproutAt!;
      expect(at).toBeGreaterThanOrEqual(SPROUT_MIN_DAYS * DAY_MS);
      expect(stumpState(id, 0, 10 * 365 * DAY_MS).rot).toBe(0); // celle qui repousse ne pourrit pas
    }
    const rotting = ids.find((id) => stumpState(id, 0, 0).sproutAt === null)!;
    expect(stumpState(rotting, 0, (ROT_MIN_DAYS - 1) * DAY_MS).stage).not.toBe('gone');
    expect(stumpState(rotting, 0, 5 * 365 * DAY_MS).stage).toBe('gone');
    const mid = stumpState(rotting, 0, 200 * DAY_MS).rot; // avant le délai minimal : commencée, pas finie
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe('scie (1.50)', () => {
  it('un rondin donne six planches en quelques secondes', () => {
    expect(PLANKS_PER_LOG).toBe(6);
    expect(SAW_SECONDS).toBeGreaterThan(1);
    expect(SAW_SECONDS).toBeLessThan(10);
  });
});
