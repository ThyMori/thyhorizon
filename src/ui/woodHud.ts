// L'affichage du travail du bois (1.49) : la jauge de l'action en cours et le panneau « Ce que tu portes » (touche J).
// Tout le texte passe par textContent : rien n'est interprété comme du HTML.

import { Inventory, inventoryLines, loadText } from '../core/inventory';
import { byId } from './dom';

export class WoodHud {
  private readonly bar = byId<HTMLElement>('action-bar');
  private readonly label = byId<HTMLElement>('action-label');
  private readonly fill = byId<HTMLElement>('action-fill');
  private readonly panel = byId<HTMLElement>('inventory');
  private readonly list = byId<HTMLElement>('inventory-list');
  private readonly load = byId<HTMLElement>('inventory-load');

  // Montre la jauge (fraction de 0 à 1) ou la cache (null).
  setWork(status: { label: string; fraction: number } | null): void {
    this.bar.hidden = status === null;
    if (!status) return;
    this.label.textContent = `${status.label}… ${Math.round(status.fraction * 100)} %`;
    this.fill.style.width = `${Math.round(Math.min(1, Math.max(0, status.fraction)) * 100)}%`;
  }

  // Ouvre ou ferme le panneau ; renvoie s'il est ouvert.
  toggle(inv: Inventory): boolean {
    this.panel.hidden = !this.panel.hidden;
    this.refresh(inv);
    return !this.panel.hidden;
  }

  // Remet le contenu à jour (à appeler quand l'inventaire change).
  refresh(inv: Inventory): void {
    this.list.replaceChildren(
      ...inventoryLines(inv).map((line) => {
        const li = document.createElement('li');
        li.textContent = line;
        return li;
      }),
    );
    this.load.textContent = `Charge : ${loadText(inv)}`;
  }
}
