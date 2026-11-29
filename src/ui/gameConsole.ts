// La console à l'écran (1.47) : une ligne de saisie en haut, ouverte par « / » ou « ² », fermée par Échap.
// Ce fichier ne connaît pas les commandes : il passe la ligne tapée au jeu (`run`) et affiche les phrases qu'il rend.

import { completeCommand } from '../core/console'; // complétion par Tab
import { anyDialogOpen } from './dialogs'; // pas de console par-dessus une fenêtre
import { byId } from './dom';

const MAX_LOG_LINES = 8; // lignes gardées à l'écran
const MAX_HISTORY = 50; // commandes retenues pour la flèche haut

export interface ConsoleHooks {
  run(line: string): string[]; // exécute la ligne et rend les phrases à afficher
  onOpen(): void; // appelé à l'ouverture (le jeu libère la souris)
  onClose(): void; // appelé à la fermeture (le jeu reprend la main)
}

export class GameConsole {
  private readonly root = byId<HTMLElement>('console'); // le cadre
  private readonly log = byId<HTMLElement>('console-log'); // les lignes affichées
  private readonly form = byId<HTMLFormElement>('console-form'); // le formulaire (Entrée = envoyer)
  private readonly input = byId<HTMLInputElement>('console-input'); // la ligne de saisie
  private readonly history: string[] = []; // commandes passées, la plus récente en dernier
  private cursor = 0; // où l'on en est dans l'historique (flèches haut / bas)

  constructor(private readonly hooks: ConsoleHooks) {
    // Phase de capture : la console passe avant le reste du jeu (Échap ne doit pas aussi fermer le menu).
    window.addEventListener('keydown', (e) => this.onKeyDown(e), true);
    this.form.addEventListener('submit', (e) => {
      e.preventDefault(); // pas de rechargement de page
      this.submit();
    });
  }

  // La console est-elle ouverte ?
  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.root.hidden = false; // on l'affiche
    this.hooks.onOpen(); // le jeu libère la souris
    this.input.value = ''; // ligne vide
    this.input.focus(); // prêt à taper
    if (this.log.childElementCount === 0) this.print(['Console : tape aide pour la liste des commandes. Échap pour fermer.']);
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.hidden = true; // on la cache
    this.input.blur(); // le clavier retourne au jeu
    this.hooks.onClose(); // le jeu reprend la main
  }

  // Ajoute des phrases en bas du journal (textContent : jamais de HTML interprété), en gardant les dernières.
  private print(lines: string[]): void {
    for (const text of lines) {
      const p = document.createElement('p'); // une ligne
      p.textContent = text;
      this.log.appendChild(p);
    }
    while (this.log.childElementCount > MAX_LOG_LINES) this.log.firstElementChild?.remove(); // on oublie les plus anciennes
  }

  private submit(): void {
    const line = this.input.value.trim(); // ce qui a été tapé
    if (line === '') return;
    this.input.value = ''; // prête pour la suivante
    this.print([`› ${line}`]); // rappel de la commande
    if (this.history[this.history.length - 1] !== line) this.history.push(line); // pas de doublon consécutif
    if (this.history.length > MAX_HISTORY) this.history.shift();
    this.cursor = this.history.length; // retour à la fin de l'historique
    let out: string[];
    try {
      out = this.hooks.run(line); // le jeu exécute
    } catch {
      out = ['La commande a échoué (voir la console du navigateur).']; // jamais de plantage de la console
    }
    this.print(out);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.isOpen) {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
      const opens = e.key === '/' || e.code === 'Backquote'; // « / » ou la touche ² (AZERTY)
      if (opens && !typing && !anyDialogOpen() && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault(); // le caractère ne s'écrit pas dans la ligne
        this.open();
      }
      return;
    }
    e.stopPropagation(); // console ouverte : le jeu ne reçoit aucune touche
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); // pas de déplacement du curseur
      this.cursor = Math.max(0, Math.min(this.history.length, this.cursor + (e.key === 'ArrowUp' ? -1 : 1)));
      this.input.value = this.history[this.cursor] ?? ''; // après la dernière : ligne vide
    } else if (e.key === 'Tab') {
      e.preventDefault(); // Tab ne change pas de champ
      const full = completeCommand(this.input.value);
      if (full) this.input.value = `${full} `; // nom complet puis espace
    } else if ((e.code === 'Backquote' || e.key === '²') && this.input.value === '') {
      e.preventDefault(); // la même touche referme une console vide
      this.close();
    }
  }
}
