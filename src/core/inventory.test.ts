// Tests de l'inventaire : poids, limite de charge, hache non perdue, nettoyage d'une sauvegarde abîmée.
import { describe, expect, it } from 'vitest';
import { CARRY_LIMIT_KG, addItem, canCarry, inventoryLines, loadText, removeItem, sanitizeInventory, startInventory, totalWeight } from './inventory';

describe('inventaire', () => {
  it('on démarre avec une hache de 2 kg', () => {
    expect(startInventory()).toEqual({ hatchet: 1, log: 0 });
    expect(totalWeight(startInventory())).toBe(2);
  });
  it('on porte deux rondins mais pas trois', () => {
    let inv = startInventory();
    inv = addItem(inv, 'log')!;
    inv = addItem(inv, 'log')!;
    expect(totalWeight(inv)).toBe(50);
    expect(canCarry(inv, 'log')).toBe(false);
    expect(addItem(inv, 'log')).toBeNull();
    expect(totalWeight(inv)).toBeLessThanOrEqual(CARRY_LIMIT_KG);
  });
  it('retirer un rondin marche, la hache ne se pose pas', () => {
    const inv = addItem(startInventory(), 'log')!;
    expect(removeItem(inv, 'log')!.log).toBe(0);
    expect(removeItem(startInventory(), 'log')).toBeNull(); // pas de rondin à poser
    expect(removeItem(inv, 'hatchet')).toBeNull();
  });
  it('nettoie une sauvegarde abîmée', () => {
    expect(sanitizeInventory(null)).toEqual(startInventory());
    expect(sanitizeInventory({ hatchet: 0, log: -3 })).toEqual({ hatchet: 1, log: 0 });
    expect(sanitizeInventory({ hatchet: 'x', log: NaN })).toEqual(startInventory());
    expect(sanitizeInventory({ hatchet: 1, log: 50 }).log).toBe(2); // trop lourd : on rend les rondins en trop
    expect(Number.isInteger(sanitizeInventory({ log: 1.7 }).log)).toBe(true);
  });
  it('les textes', () => {
    const inv = addItem(addItem(startInventory(), 'log')!, 'log')!;
    expect(loadText(inv)).toBe('50 / 60 kg');
    expect(inventoryLines(inv)).toEqual(['Hache — 2 kg', 'Rondins × 2 — 48 kg']);
  });
});
