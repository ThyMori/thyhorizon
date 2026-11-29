// Gestionnaire de tuiles : fait apparaître le monde autour du joueur et l'efface derrière lui.
// Les calculs lourds se font dans des workers ; ici on ne fait que créer/supprimer les objets 3D.

import * as THREE from 'three';
import { CHUNK_SIZE, ChunkData, chunkKey, lodForDistance } from '../core/chunk';
import { NO_ORIGIN, Origin } from '../core/origin';
import type { ReliefGrid } from '../core/relief';
import type { WorkerRequest, WorkerResponse } from './chunkWorker';

// Une tuile connue du gestionnaire.
interface Entry {
  cx: number; // indice de tuile en x
  cz: number; // indice de tuile en z
  mesh: THREE.Mesh | null; // objet 3D affiché (null tant que rien n'est arrivé)
  water: THREE.Mesh | null; // surface de l'eau douce de la tuile (null s'il n'y en a pas)
  lod: number; // niveau de détail du mesh affiché
  requested: number | null; // niveau de détail en cours de calcul (null = rien en cours)
  stale: boolean; // le contenu a changé (arbre abattu) pendant un calcul : la tuile reçue est déjà périmée
}

// Une tuile souhaitée autour du joueur.
interface Wanted {
  cx: number;
  cz: number;
  lod: number;
  dist: number; // distance au joueur en tuiles
  key: string;
}

export class ChunkManager {
  private readonly workers: Worker[] = []; // les ouvriers de calcul
  private readonly entries = new Map<string, Entry>(); // toutes les tuiles connues
  private readonly wantedLod = new Map<string, number>(); // niveau de détail souhaité pour chaque tuile voulue
  private readonly failed = new Set<string>(); // tuiles dont le calcul a échoué (on ne réessaie pas)
  private readonly ready: ChunkData[] = []; // tuiles calculées, en attente d'être affichées
  private wanted: Wanted[] = []; // tuiles voulues, triées de la plus proche à la plus lointaine
  private inflight = 0; // nombre de calculs en cours
  private readonly maxInflight: number; // nombre maximal de calculs simultanés
  private nextWorker = 0; // prochain ouvrier à solliciter (tourniquet)
  private lastCx = Number.NaN; // dernière tuile du joueur en x
  private lastCz = Number.NaN; // dernière tuile du joueur en z
  private lastRadius = -1; // dernier rayon demandé
  private errorReported = false; // l'erreur a-t-elle déjà été signalée ?
  private origin: Origin = NO_ORIGIN; // origine flottante : les objets 3D sont placés relativement à elle

  constructor(
    private readonly scene: THREE.Scene, // la scène où ajouter les tuiles
    private readonly material: THREE.Material, // matériau commun à toutes les tuiles
    private readonly waterMaterial: THREE.Material, // matériau animé de l'eau douce
    seed: number, // graine du monde
    reliefGrid: ReliefGrid, // le relief réel (copié dans chaque ouvrier)
    cities: Uint8Array, // les villes du monde (copiées dans chaque ouvrier : elles écartent les arbres des villages)
    private readonly onError: (message: string) => void, // appelé en cas de problème (une seule fois)
  ) {
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4; // cœurs du processeur
    const count = Math.max(1, Math.min(3, cores - 2)); // on laisse de la place à l'affichage
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL('./chunkWorker.ts', import.meta.url), { type: 'module' }); // un ouvrier
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.handleResponse(event.data); // réception d'une tuile
      worker.onerror = (event) => this.reportError(event.message || 'Erreur dans le worker de terrain'); // plantage de l'ouvrier
      worker.postMessage({ type: 'init', seed, relief: reliefGrid, cities } satisfies WorkerRequest); // on lui donne la graine, le relief réel et les villes
      this.workers.push(worker);
    }
    this.maxInflight = count * 2; // chaque ouvrier a une file de 2 tuiles
  }

  // Des arbres viennent d'être abattus (ou relus au chargement) : les ouvriers les écartent du placement et les tuiles concernées sont refaites.
  // `points` = x, z, x, z… (positions exactes des arbres) ; `chunks` = les tuiles touchées.
  setFelled(points: number[], chunks: Array<{ cx: number; cz: number }>): void {
    for (const w of this.workers) w.postMessage({ type: 'felled', points } satisfies WorkerRequest); // tous les ouvriers, avant toute nouvelle tuile
    for (const c of chunks) {
      const e = this.entries.get(chunkKey(c.cx, c.cz));
      if (!e) continue; // pas encore connue : elle sera calculée avec les bonnes données
      e.stale = true; // un calcul en cours serait périmé
      e.lod = -1; // l'ancien maillage reste affiché jusqu'à l'arrivée du nouveau
    }
  }

  // Change l'origine flottante et replace d'un coup toutes les tuiles déjà affichées (leurs positions sont relatives à l'origine).
  setOrigin(origin: Origin): void {
    this.origin = origin;
    for (const e of this.entries.values()) {
      if (!e.mesh) continue; // pas encore affichée
      this.placeMesh(e.mesh, e.cx, e.cz); // nouvelle position relative
      if (e.water) this.placeMesh(e.water, e.cx, e.cz);
    }
  }

  // Place une tuile dans la scène : position du monde moins l'origine (petit nombre, précis pour la carte graphique).
  private placeMesh(mesh: THREE.Mesh, cx: number, cz: number): void {
    mesh.position.set(cx * CHUNK_SIZE - this.origin.x, 0, cz * CHUNK_SIZE - this.origin.z);
    mesh.updateMatrix(); // la tuile ne bouge pas seule : on recalcule sa matrice à la main
  }

  // Appelé à chaque image : met à jour les tuiles voulues, lance les calculs, affiche celles qui sont prêtes.
  update(px: number, pz: number, radius: number): void {
    const cx = Math.floor(px / CHUNK_SIZE); // tuile du joueur
    const cz = Math.floor(pz / CHUNK_SIZE);
    if (cx !== this.lastCx || cz !== this.lastCz || radius !== this.lastRadius) {
      this.lastCx = cx; // mémorise pour ne recalculer que si nécessaire
      this.lastCz = cz;
      this.lastRadius = radius;
      this.rebuildWanted(cx, cz, radius); // nouvelle liste de tuiles voulues
    }
    this.pump(); // lance des calculs si de la place est libre
    this.installReady(3); // affiche au plus 3 tuiles par image (évite les à-coups)
  }

  // Y a-t-il de quoi afficher autour de ce point ? Sert à l'écran « le monde se forme ».
  isReadyAround(px: number, pz: number, radiusChunks: number): boolean {
    const cx = Math.floor(px / CHUNK_SIZE);
    const cz = Math.floor(pz / CHUNK_SIZE);
    for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        if (!this.entries.get(chunkKey(cx + dx, cz + dz))?.mesh) return false; // une tuile manque
      }
    }
    return true;
  }

  // Chiffres pour le compteur d'images.
  stats(): { tiles: number; pending: number } {
    let tiles = 0;
    for (const e of this.entries.values()) if (e.mesh) tiles++; // tuiles affichées
    return { tiles, pending: this.inflight + this.ready.length }; // tuiles en cours de calcul ou d'affichage
  }

  // Libère tout (workers et mémoire graphique).
  dispose(): void {
    for (const w of this.workers) w.terminate(); // arrête les ouvriers
    for (const e of this.entries.values()) this.removeMesh(e); // supprime les objets 3D
    this.entries.clear();
  }

  // Établit la liste des tuiles à afficher dans le rayon, et supprime celles qui sont devenues trop loin.
  private rebuildWanted(cx: number, cz: number, radius: number): void {
    const wanted: Wanted[] = [];
    this.wantedLod.clear();
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist = Math.hypot(dx, dz); // distance en tuiles
        if (dist > radius) continue; // hors du disque
        const w: Wanted = { cx: cx + dx, cz: cz + dz, lod: lodForDistance(dist), dist, key: chunkKey(cx + dx, cz + dz) };
        wanted.push(w);
        this.wantedLod.set(w.key, w.lod);
      }
    }
    wanted.sort((a, b) => a.dist - b.dist); // les plus proches d'abord
    this.wanted = wanted;
    for (const [key, e] of this.entries) {
      if (this.wantedLod.has(key)) continue; // encore voulue
      if (Math.hypot(e.cx - cx, e.cz - cz) <= radius + 2) continue; // petite marge pour éviter les va-et-vient
      this.removeMesh(e); // trop loin : on libère
      this.entries.delete(key);
    }
  }

  // Envoie des demandes de calcul aux ouvriers, tuiles les plus proches en premier.
  private pump(): void {
    for (const w of this.wanted) {
      if (this.inflight >= this.maxInflight) return; // les ouvriers sont occupés
      let e = this.entries.get(w.key);
      if (!e) {
        e = { cx: w.cx, cz: w.cz, mesh: null, water: null, lod: -1, requested: null, stale: false }; // première fois qu'on voit cette tuile
        this.entries.set(w.key, e);
      }
      if (e.mesh && e.lod === w.lod) continue; // déjà au bon détail
      if (e.requested === w.lod) continue; // déjà en cours de calcul
      if (this.failed.has(`${w.key}@${w.lod}`)) continue; // a échoué : on n'insiste pas
      e.requested = w.lod; // on note la demande
      e.stale = false; // ce calcul partira avec les données à jour
      this.inflight++;
      const worker = this.workers[this.nextWorker]!; // ouvrier suivant
      this.nextWorker = (this.nextWorker + 1) % this.workers.length;
      worker.postMessage({ type: 'build', cx: w.cx, cz: w.cz, lod: w.lod } satisfies WorkerRequest);
    }
  }

  // Réception d'une réponse d'un ouvrier.
  private handleResponse(res: WorkerResponse): void {
    this.inflight = Math.max(0, this.inflight - 1); // un calcul de moins en cours
    if (res.ok) {
      this.ready.push(res.data); // sera affichée à la prochaine image
      return;
    }
    const key = chunkKey(res.cx, res.cz);
    this.failed.add(`${key}@${res.lod}`); // on ne réessaie pas indéfiniment
    const e = this.entries.get(key);
    if (e) e.requested = null;
    this.reportError(res.message);
  }

  // Transforme des tuiles calculées en objets 3D affichés.
  private installReady(maxPerFrame: number): void {
    let installed = 0;
    while (this.ready.length > 0 && installed < maxPerFrame) {
      const d = this.ready.shift()!; // prochaine tuile prête
      const key = chunkKey(d.cx, d.cz);
      const e = this.entries.get(key);
      if (e && e.requested === d.lod) e.requested = null; // ce calcul-là est terminé (un autre niveau peut être en cours)
      if (!e || this.wantedLod.get(key) !== d.lod) continue; // plus voulue, ou plus à ce détail : on jette
      const mesh = this.createMesh(d); // fabrique l'objet 3D
      if (e.mesh) this.removeMesh(e); // remplace l'ancien niveau de détail d'un seul coup (pas de trou)
      e.mesh = mesh;
      e.lod = e.stale ? -1 : d.lod; // périmée avant même d'être posée : on la refera tout de suite
      this.scene.add(mesh);
      e.water = this.createWater(d); // l'eau douce, s'il y en a
      if (e.water) this.scene.add(e.water);
      installed++;
    }
  }

  // Fabrique l'objet 3D d'une tuile.
  private createMesh(d: ChunkData): THREE.Mesh {
    const g = new THREE.BufferGeometry(); // la géométrie
    g.setAttribute('position', new THREE.BufferAttribute(d.positions, 3)); // positions locales
    g.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3)); // normales
    g.setAttribute('color', new THREE.BufferAttribute(d.colors, 3)); // couleurs
    g.setAttribute('aSeason', new THREE.BufferAttribute(d.seasons, 1)); // saison de chaque sommet (feuilles, fleurs, herbe)
    g.setIndex(new THREE.BufferAttribute(d.indices, 1)); // triangles
    const half = CHUNK_SIZE / 2; // demi-côté
    const hy = (d.maxY - d.minY) / 2; // demi-hauteur
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(half, (d.minY + d.maxY) / 2, half), Math.sqrt(2 * half * half + hy * hy) + 1); // sphère englobante (évite un calcul coûteux)
    const mesh = new THREE.Mesh(g, this.material);
    this.placeMesh(mesh, d.cx, d.cz); // placée dans le monde (relativement à l'origine flottante)
    mesh.matrixAutoUpdate = false; // la tuile ne bouge jamais seule
    mesh.castShadow = d.lod <= 1; // seules les tuiles proches projettent des ombres
    const depthMat = this.material.userData.seasonDepth as THREE.Material | undefined; // matériau d'ombre qui suit les saisons (feuilles tombées = plus d'ombre)
    if (depthMat) mesh.customDepthMaterial = depthMat;
    mesh.receiveShadow = true; // toutes en reçoivent
    return mesh;
  }

  // Fabrique la surface de l'eau douce d'une tuile (null s'il n'y en a pas).
  private createWater(d: ChunkData): THREE.Mesh | null {
    const w = d.water;
    if (!w) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(w.positions, 3));
    g.setAttribute('aDepth', new THREE.BufferAttribute(w.depth, 1)); // profondeur
    g.setAttribute('aFlow', new THREE.BufferAttribute(w.flow, 2)); // courant
    g.setAttribute('aWorld', new THREE.BufferAttribute(w.world, 2)); // position dans le monde (modulo)
    g.setIndex(new THREE.BufferAttribute(w.indices, 1));
    const half = CHUNK_SIZE / 2;
    const hy = (w.maxY - w.minY) / 2 + 1;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(half, (w.minY + w.maxY) / 2, half), Math.sqrt(2 * half * half + hy * hy) + 1);
    const mesh = new THREE.Mesh(g, this.waterMaterial);
    this.placeMesh(mesh, d.cx, d.cz);
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 9; // après le terrain opaque, avant la mer
    return mesh;
  }

  // Retire l'objet 3D d'une tuile et libère sa mémoire.
  private removeMesh(e: Entry): void {
    if (!e.mesh) return;
    this.scene.remove(e.mesh);
    e.mesh.geometry.dispose(); // libère la mémoire de la carte graphique
    if (e.water) {
      this.scene.remove(e.water);
      e.water.geometry.dispose();
      e.water = null;
    }
    e.mesh = null;
    e.lod = -1;
  }

  // Signale un problème une seule fois.
  private reportError(message: string): void {
    if (this.errorReported) return;
    this.errorReported = true;
    this.onError(message);
  }
}
