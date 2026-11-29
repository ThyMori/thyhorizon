// Tests des modifications du monde : nettoyage, ajout, retrait, recherche du plus proche, plafond.
import { describe, expect, it } from 'vitest';
import { EditStore, MAX_EDITS, PLAYER_AUTHOR, newEditId, sanitizeEdit } from './worldEdits';
import { WORLD_VERSION } from './worldVersion';

const good = { id: 'a1', type: 'cairn', x: 10, z: -5, yaw: 1, t: 1000, author: 'moi', worldVersion: 1 };

describe('nettoyage', () => {
  it('garde une entrée valide', () => expect(sanitizeEdit(good)).toEqual(good));
  it('refuse les entrées abîmées', () => {
    for (const bad of [null, 5, 'x', {}, { ...good, id: '' }, { ...good, id: 'x'.repeat(80) }, { ...good, type: 'mine' }, { ...good, x: NaN }, { ...good, z: 'a' }, { ...good, x: 1e12 }]) {
      expect(sanitizeEdit(bad)).toBeNull();
    }
  });
  it('complète les champs facultatifs', () => {
    const e = sanitizeEdit({ id: 'a', type: 'cairn', x: 1, z: 2 })!;
    expect(e.yaw).toBe(0);
    expect(e.worldVersion).toBe(1);
    expect(e.author).toBe(PLAYER_AUTHOR); // ancienne modification sans auteur : « moi »
  });
  it('garde l\'auteur, et en remplace un illisible ou trop long par « moi »', () => {
    expect(sanitizeEdit({ ...good, author: 'Léa' })!.author).toBe('Léa');
    for (const bad of ['', 42, null, 'x'.repeat(41)]) expect(sanitizeEdit({ ...good, author: bad })!.author).toBe(PLAYER_AUTHOR);
  });
  it('add() note l\'auteur (par défaut « moi »)', () => {
    const s = new EditStore();
    expect(s.add('cairn', 0, 0, 0, 5)!.author).toBe(PLAYER_AUTHOR);
    expect(s.add('cairn', 3, 3, 0, 6, undefined, 'Léa')!.author).toBe('Léa');
  });
  it('les identifiants ne se répètent pas', () => {
    const ids = new Set(Array.from({ length: 500 }, (_, k) => newEditId(1700000000000 + (k % 3))));
    expect(ids.size).toBe(500);
  });
});

describe('liste', () => {
  it('ajoute, signale, retire', () => {
    const s = new EditStore();
    const seen: string[] = [];
    s.onChange((c) => seen.push(c.added ? `+${c.added.id}` : `-${c.removed!.id}`));
    const e = s.add('cairn', 5, 6, 0.5, 123456)!;
    expect(e.worldVersion).toBe(WORLD_VERSION);
    expect(s.size).toBe(1);
    expect(s.remove(e.id)).toEqual(e);
    expect(s.remove(e.id)).toBeNull();
    expect(seen).toEqual([`+${e.id}`, `-${e.id}`]);
  });
  it('charge en ignorant l\'invalide et les doublons', () => {
    const s = new EditStore();
    expect(s.load([good, good, { bad: true }, null, { ...good, id: 'b2', x: 3 }])).toBe(2);
    expect(s.all().map((e) => e.id).sort()).toEqual(['a1', 'b2']);
  });
  it('trouve ce qui est autour, et le plus proche', () => {
    const s = new EditStore();
    s.load([{ ...good, id: 'p', x: 0, z: 0 }, { ...good, id: 'q', x: 2, z: 0 }, { ...good, id: 'r', x: 100, z: 0 }]);
    expect(s.near(0, 0, 5).map((e) => e.id).sort()).toEqual(['p', 'q']);
    expect(s.nearest(1.5, 0, 5)!.id).toBe('q');
    expect(s.nearest(50, 50, 5)).toBeNull();
  });
  it('respecte le plafond', () => {
    const s = new EditStore();
    s.load(Array.from({ length: MAX_EDITS + 5 }, (_, k) => ({ ...good, id: `i${k}`, x: k })));
    expect(s.size).toBe(MAX_EDITS);
    expect(s.add('cairn', 0, 0, 0, 1)).toBeNull();
  });
});

describe('bois (1.49)', () => {
  it('souche, tronc et rondin gardent taille et essence, nettoyées', () => {
    const e = sanitizeEdit({ ...good, type: 'stump', size: 99, kind: 'conifer' })!;
    expect(e.size).toBe(4); // taille plafonnée
    expect(e.kind).toBe('conifer');
    expect(sanitizeEdit({ ...good, type: 'log', size: 0.01, kind: 'banane' })!.kind).toBe('broadleaf'); // essence inconnue : feuillu
    expect(sanitizeEdit({ ...good, type: 'trunk' })!.size).toBeGreaterThanOrEqual(0.2);
  });
  it('un cairn n\'a ni taille ni essence', () => {
    const e = sanitizeEdit({ ...good, size: 2, kind: 'conifer' })!;
    expect(e.size).toBeUndefined();
    expect(e.kind).toBeUndefined();
  });
  it('add() enregistre le bois', () => {
    const s = new EditStore();
    const e = s.add('stump', 1, 2, 0, 5, undefined, undefined, undefined, { size: 1.5, kind: 'acacia' })!;
    expect(e.size).toBe(1.5);
    expect(e.kind).toBe('acacia');
  });
});

describe('mur (1.50)', () => {
  it('un mur garde sa direction et n\'a ni taille ni essence', () => {
    const e = sanitizeEdit({ ...good, type: 'wall', yaw: Math.PI / 2, size: 2, kind: 'conifer' })!;
    expect(e.type).toBe('wall');
    expect(e.yaw).toBeCloseTo(Math.PI / 2, 9);
    expect(e.size).toBeUndefined();
    expect(e.kind).toBeUndefined();
  });
  it('add() enregistre un mur', () => {
    const s = new EditStore();
    expect(s.add('wall', 1, 0, 0, 5)!.type).toBe('wall');
    expect(s.nearest(1, 0, 0.5, 'wall')).not.toBeNull();
  });
});
