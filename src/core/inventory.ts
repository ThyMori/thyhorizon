// Ce que le joueur porte (1.49). Logique pure. Inspiré de Wurm : les objets ont un POIDS et on ne porte qu'une charge limitée,
// donc un rondin lourd se déplace peu et on bâtit sur place. Pas d'XP : la charge est la même pour tout le monde.

export type ItemId = 'hatchet' | 'saw' | 'log' | 'plank'; // la hache et la scie (outils), le rondin (bois brut), la planche (1.50)

export interface ItemDef {
  name: string; // nom au singulier
  plural: string; // nom au pluriel
  fem: boolean; // féminin ? (« une hache », « un rondin »)
  weightKg: number; // poids d'un exemplaire
}

export const ITEMS: Record<ItemId, ItemDef> = {
  hatchet: { name: 'hache', plural: 'haches', fem: true, weightKg: 2 },
  saw: { name: 'scie', plural: 'scies', fem: true, weightKg: 3 },
  log: { name: 'rondin', plural: 'rondins', fem: false, weightKg: 24 }, // le rondin de Wurm pèse aussi 24 kg
  plank: { name: 'planche', plural: 'planches', fem: true, weightKg: 4 }, // six planches par rondin : 6 × 4 = 24 kg, scier ne change pas la charge
};
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

export const CARRY_LIMIT_KG = 60; // charge maximale : la hache, la scie et deux rondins (53 kg), pas trois
export const MAX_PER_ITEM = 99; // plafond de sûreté pour une sauvegarde abîmée

export type Inventory = Record<ItemId, number>; // combien de chaque objet

// L'inventaire de départ : une hache et une scie.
export const startInventory = (): Inventory => ({ hatchet: 1, saw: 1, log: 0, plank: 0 });

// Nettoie un inventaire lu dans une sauvegarde : nombres entiers positifs bornés, hache toujours présente. Trop lourd = on rend les rondins en trop.
export function sanitizeInventory(raw: unknown): Inventory {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const inv = startInventory();
  for (const id of ITEM_IDS) {
    const v = r[id];
    if (typeof v === 'number' && Number.isFinite(v)) inv[id] = Math.min(MAX_PER_ITEM, Math.max(0, Math.floor(v)));
  }
  inv.hatchet = Math.max(1, inv.hatchet); // les outils de départ ne se perdent pas
  inv.saw = Math.max(1, inv.saw);
  while (inv.log > 0 && totalWeight(inv) > CARRY_LIMIT_KG) inv.log--; // une sauvegarde trafiquée ne donne pas une charge impossible
  while (inv.plank > 0 && totalWeight(inv) > CARRY_LIMIT_KG) inv.plank--;
  return inv;
}

// Poids total porté (kg).
export function totalWeight(inv: Inventory): number {
  return ITEM_IDS.reduce((sum, id) => sum + inv[id] * ITEMS[id].weightKg, 0);
}

// Peut-on porter `n` exemplaires de plus ?
export function canCarry(inv: Inventory, id: ItemId, n = 1): boolean {
  return totalWeight(inv) + ITEMS[id].weightKg * n <= CARRY_LIMIT_KG;
}

// Ajoute (sans dépasser la charge) ; renvoie le nouvel inventaire, ou null si c'est trop lourd.
export function addItem(inv: Inventory, id: ItemId, n = 1): Inventory | null {
  if (!canCarry(inv, id, n)) return null;
  return { ...inv, [id]: inv[id] + n };
}

// Retire `n` exemplaires ; renvoie le nouvel inventaire, ou null s'il n'y en a pas assez. Les outils ne se posent pas.
export function removeItem(inv: Inventory, id: ItemId, n = 1): Inventory | null {
  if (id === 'hatchet' || id === 'saw' || inv[id] < n) return null;
  return { ...inv, [id]: inv[id] - n };
}

// Les lignes à afficher : « Hache — 2 kg », « Rondins × 2 — 48 kg ».
export function inventoryLines(inv: Inventory): string[] {
  const lines: string[] = [];
  for (const id of ITEM_IDS) {
    const n = inv[id];
    if (n <= 0) continue;
    const def = ITEMS[id];
    const name = `${def.name[0]!.toUpperCase()}${def.name.slice(1)}`; // majuscule initiale
    lines.push(n === 1 ? `${name} — ${def.weightKg} kg` : `${def.plural[0]!.toUpperCase()}${def.plural.slice(1)} × ${n} — ${n * def.weightKg} kg`);
  }
  return lines;
}

// Le résumé de charge : « 50 / 60 kg ».
export const loadText = (inv: Inventory): string => `${totalWeight(inv)} / ${CARRY_LIMIT_KG} kg`;
