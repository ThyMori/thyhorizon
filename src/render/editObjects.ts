// L'affichage des modifications du monde posées par le joueur : des cairns (petits tas de pierres) et des plantes qui grandissent avec le temps.
// On ne dessine que celles qui sont près du joueur. Positions en repère du rendu (monde − origine flottante) : jamais de coordonnée du monde pour la carte graphique.

import * as THREE from 'three';
import { stumpState } from '../core/forestry';
import { PLANTS, growth, plantHeight } from '../core/plants';
import type { EditStore, WorldEdit } from '../core/worldEdits';
import { buildPlant } from './plantModel';
import { wallEnds } from '../core/walls';
import { STUMP_HEIGHT, WALL_SINK, buildLog, buildStump, buildTrunk, buildWall, stumpMaterials } from './woodModel';

const SHOW_RADIUS = 250; // on dessine ce qui est à moins de 250 m
const STONE_GEO = new THREE.IcosahedronGeometry(1, 1); // une pierre arrondie, partagée par toutes
const MOUND_GEO = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2); // demi-sphère : le dessus d'une motte de terre
const MOUND_MATS = [0x5b4030, 0x523926, 0x654733].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true })); // trois terres brunes légèrement différentes
const STONE_MATS = [0x8a8a84, 0x7a7c7a, 0x9a978e].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true })); // trois gris légèrement différents

// Petit nombre pseudo-aléatoire stable à partir d'un texte (la même pierre est toujours pareille).
function hash01(text: string, k: number): number {
  let h = 2166136261 ^ k;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

// Fabrique la plante posée : une petite motte de terre (qui reste, pour repérer l'endroit avant que ça pousse) et la plante au-dessus, mise à l'échelle plus tard.
function buildPlanted(species: NonNullable<WorldEdit['species']>, id: string): THREE.Group {
  const g = new THREE.Group();
  const r = PLANTS[species].mound * (0.9 + hash01(id, 60) * 0.2); // rayon de la motte, un peu différent d'une plante à l'autre
  const mound = new THREE.Mesh(MOUND_GEO, MOUND_MATS[Math.floor(hash01(id, 61) * MOUND_MATS.length)]);
  mound.scale.set(r, r * 0.38, r * (0.9 + hash01(id, 62) * 0.2)); // aplatie : une butte basse
  mound.position.y = -0.01; // enfoncée à peine dans le sol : pas de fente claire autour
  g.add(mound);
  const plant = buildPlant(species, id);
  plant.name = 'plant'; // retrouvée plus tard pour la faire grandir
  g.add(plant);
  return g;
}

// Fabrique ce qu'il faut pour une modification, selon son type.
function buildEdit(e: WorldEdit): THREE.Group {
  if (e.type === 'plant' && e.species) return buildPlanted(e.species, e.id); // une plante (avec sa motte)
  if (e.type === 'stump') {
    const g = buildStump(e);
    const sprout = buildPlant('oak', e.id); // un éventuel rejet : un jeune chêne qui repousse de la souche
    sprout.name = 'sprout';
    sprout.visible = false;
    sprout.position.set(0.12, 0.3, 0.05);
    g.add(sprout);
    return g;
  }
  if (e.type === 'trunk') return buildTrunk(e);
  if (e.type === 'log') return buildLog(e);
  if (e.type === 'wall') return buildWall(e); // un mur de planches
  return buildCairn(e); // un cairn
}

// Met à jour une souche selon le temps : son état (fraîche, vieillie, pourrie, disparue) et son rejet éventuel. Tout se calcule depuis la date d'abattage.
function updateStump(g: THREE.Group, e: WorldEdit, nowMs: number): void {
  const st = stumpState(e.id, e.t, nowMs);
  const m = g.getObjectByName('stump') as THREE.Mesh | undefined; // le cylindre de la souche
  if (m) {
    m.visible = st.stage !== 'gone'; // pourrie jusqu'au bout : plus rien
    m.material = stumpMaterials(e.kind ?? 'broadleaf', st.stage === 'gone' ? 'rotten' : st.stage);
    const k = 1 - 0.55 * st.rot; // elle s'affaisse en pourrissant
    m.scale.y = STUMP_HEIGHT * k;
    m.position.y = (STUMP_HEIGHT * k) / 2 - 0.05;
  }
  const sprout = g.getObjectByName('sprout');
  if (sprout) {
    const grown = st.sproutAt !== null && nowMs >= st.sproutAt; // un rejet est-il sorti ?
    sprout.visible = grown;
    if (grown && st.sproutAt !== null) sprout.scale.setScalar(plantHeight('oak', growth('oak', st.sproutAt, nowMs)));
  }
}

// Fabrique un cairn : cinq pierres empilées, de plus en plus petites, un peu décalées.
function buildCairn(e: WorldEdit): THREE.Group {
  const g = new THREE.Group();
  let y = 0; // hauteur du dessous de la pierre en cours
  let size = 0.34; // rayon de la première pierre
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(STONE_GEO, STONE_MATS[i % STONE_MATS.length]);
    const sy = size * (0.55 + hash01(e.id, i) * 0.15); // pierres aplaties
    m.scale.set(size * (1 + hash01(e.id, 10 + i) * 0.25), sy, size * (1 + hash01(e.id, 20 + i) * 0.25));
    m.position.set((hash01(e.id, 30 + i) - 0.5) * size * 0.35, y + sy * 0.85, (hash01(e.id, 40 + i) - 0.5) * size * 0.35);
    m.rotation.y = hash01(e.id, 50 + i) * 6.28;
    g.add(m);
    y += sy * 1.6; // la suivante pose sur celle-ci
    size *= 0.78; // et elle est plus petite
  }
  return g;
}

// Altitude du pied d'un mur : le point le plus bas sous lui (bouts et milieu). Le mur est enfoncé de WALL_SINK : sur une pente il ne flotte pas.
function wallBase(e: WorldEdit, heightAt: (x: number, z: number) => number): number {
  const w = wallEnds(e);
  return Math.min(heightAt(w.ax, w.az), heightAt(e.x, e.z), heightAt(w.bx, w.bz)) + WALL_SINK * 0.5;
}

export class EditObjects {
  private readonly shown = new Map<string, THREE.Group>(); // modifications actuellement dessinées
  private readonly baseY = new Map<string, number>(); // altitude du sol au pied de chacune (m)

  constructor(private readonly scene: THREE.Scene, private readonly store: EditStore) {}

  // Remet l'affichage à jour : ajoute ce qui entre dans le rayon, retire ce qui en sort, replace tout par rapport à l'origine.
  // nowMs = l'instant du monde : une plante a la taille qu'elle doit avoir à cet instant.
  update(px: number, pz: number, ox: number, oz: number, heightAt: (x: number, z: number) => number, nowMs: number): void {
    const near = this.store.near(px, pz, SHOW_RADIUS);
    const keep = new Set<string>();
    for (const e of near) {
      keep.add(e.id);
      let g = this.shown.get(e.id);
      if (!g) {
        g = buildEdit(e); // une plante, un cairn, une souche, un tronc ou un rondin
        g.rotation.y = e.type === 'trunk' || e.type === 'log' || e.type === 'wall' ? -e.yaw : e.yaw; // tronc, rondin et mur : leur axe +X pointe dans la direction notée (angle dans le plan x/z)
        this.scene.add(g);
        this.shown.set(e.id, g);
        this.baseY.set(e.id, e.type === 'wall' ? wallBase(e, heightAt) : heightAt(e.x, e.z)); // le sol sous le cairn (un mur : le point le plus bas sous lui)
      }
      g.position.set(e.x - ox, this.baseY.get(e.id) ?? 0, e.z - oz); // repère du rendu
      if (e.type === 'stump') updateStump(g, e, nowMs); // la souche vieillit
      if (e.type === 'plant' && e.species) g.getObjectByName('plant')?.scale.setScalar(plantHeight(e.species, growth(e.species, e.t, nowMs))); // la plante grandit avec le temps écoulé depuis sa plantation ; la motte garde sa taille
    }
    for (const [id, g] of this.shown) {
      if (keep.has(id)) continue;
      this.scene.remove(g); // trop loin ou retiré : on le retire de la scène (géométrie et matières sont partagées, rien à libérer)
      this.shown.delete(id);
      this.baseY.delete(id);
    }
  }

  get count(): number {
    return this.shown.size;
  }
}
