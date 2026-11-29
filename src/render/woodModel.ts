// Le dessin du bois travaillé (1.49) : souche, tronc couché avec sa cime, rondin. Géométries et matières partagées (peu coûteux).
// Repères : la souche a son pied en (0, 0, 0). Le tronc et le rondin se couchent le long de +X du groupe ; le groupe est tourné
// par `editObjects` pour que +X pointe dans la direction de chute (voir core/forestry.ts). Les rondins sont centrés sur leur position.

import * as THREE from 'three';
import { LOG_LENGTH, TreeKindName, logRadius, trunkLength } from '../core/forestry';
import { TRUNK_BASE } from '../core/trees';
import type { WorldEdit } from '../core/worldEdits';
import { WALL_HEIGHT, WALL_LENGTH, WALL_THICK } from '../core/walls';

const mat = (color: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color, flatShading: true });

// Écorce selon l'essence : [fraîche, vieillie, pourrie].
const BARK: Record<TreeKindName, THREE.MeshLambertMaterial[]> = {
  conifer: [mat(0x5a4030), mat(0x4a3a2c), mat(0x33291f)],
  broadleaf: [mat(0x6b4f35), mat(0x574231), mat(0x3a2e22)],
  acacia: [mat(0x6a5238), mat(0x564330), mat(0x3a2f23)],
};
// Bois de coupe (le dessus de la souche, les bouts du tronc) : [frais, vieilli, pourri].
const CUT = [mat(0xcfb284), mat(0xa88f66), mat(0x4a3d2e)];
const CROWN: Record<TreeKindName, THREE.MeshLambertMaterial> = { conifer: mat(0x1f4a2a), broadleaf: mat(0x3a6b2a), acacia: mat(0x6a7a30) };

const CYL = new THREE.CylinderGeometry(1, 1, 1, 9, 1); // cylindre unité (haut = +Y) : trois groupes de matières (côté, dessus, dessous)
const TAPER = new THREE.CylinderGeometry(0.62, 1, 1, 9, 1); // tronc : fin vers le haut (+Y), épais au pied
const BLOB = new THREE.IcosahedronGeometry(1, 0); // touffe de cime

export type StumpStage = 'fresh' | 'old' | 'rotten';
const STAGE_INDEX: Record<StumpStage, number> = { fresh: 0, old: 1, rotten: 2 };

// Les matières d'une souche selon son état : côté, dessus, dessous.
export const stumpMaterials = (kind: TreeKindName, stage: StumpStage): THREE.Material[] => [BARK[kind][STAGE_INDEX[stage]]!, CUT[STAGE_INDEX[stage]]!, CUT[STAGE_INDEX[stage]]!];

export const STUMP_HEIGHT = 0.5; // hauteur d'une souche fraîche (m)

// Rayon du pied d'une souche (m) : celui du tronc de l'arbre d'origine.
export const stumpRadius = (e: Pick<WorldEdit, 'kind' | 'size'>): number => TRUNK_BASE[e.kind ?? 'broadleaf'] * (e.size ?? 1) * 0.95;

// Une souche : un cylindre bas. Le maillage s'appelle « stump » (editObjects change sa matière et sa hauteur avec l'âge).
export function buildStump(e: WorldEdit): THREE.Group {
  const g = new THREE.Group();
  const r = stumpRadius(e);
  const m = new THREE.Mesh(CYL, stumpMaterials(e.kind ?? 'broadleaf', 'fresh'));
  m.name = 'stump';
  m.scale.set(r, STUMP_HEIGHT, r);
  m.position.y = STUMP_HEIGHT / 2 - 0.05; // un peu enfoncée dans le sol
  g.add(m);
  return g;
}

// Un tronc couché : un cône allongé le long de +X à partir de 0,9 m du pied, avec sa cime de feuillage au bout.
export function buildTrunk(e: WorldEdit): THREE.Group {
  const g = new THREE.Group();
  const size = e.size ?? 1;
  const kind = e.kind ?? 'broadleaf';
  const len = trunkLength(size);
  const r = TRUNK_BASE[kind] * size * 0.8;
  const trunk = new THREE.Mesh(TAPER, [BARK[kind][0]!, CUT[0]!, CUT[0]!]);
  trunk.scale.set(r, len, r);
  trunk.rotation.z = -Math.PI / 2; // +Y (bout fin) devient +X (loin du pied)
  trunk.position.set(0.9 + len / 2, r, 0);
  g.add(trunk);
  const crownR = 0.9 + 0.7 * size; // la cime se couche à l'extrémité du tronc
  for (const [dx, dz, k] of [[0.5, 0, 1], [1.3, 0.5, 0.75], [1.2, -0.6, 0.7]] as const) {
    const b = new THREE.Mesh(BLOB, CROWN[kind]);
    b.scale.set(crownR * k, crownR * k * 0.7, crownR * k);
    b.position.set(0.9 + len + dx * crownR * 0.6, crownR * k * 0.55, dz * crownR * 0.6);
    g.add(b);
  }
  return g;
}

// Un rondin : un cylindre couché le long de +X, centré sur sa position.
export function buildLog(e: WorldEdit): THREE.Group {
  const g = new THREE.Group();
  const r = logRadius(e.size ?? 1);
  const m = new THREE.Mesh(CYL, [BARK[e.kind ?? 'broadleaf'][0]!, CUT[0]!, CUT[0]!]);
  m.scale.set(r, LOG_LENGTH, r);
  m.rotation.z = Math.PI / 2; // couché
  m.position.y = r;
  g.add(m);
  return g;
}

// Le mur de bois (1.50) : des planches debout côte à côte, deux traverses au dos. Le mur court le long de +X du groupe (comme un tronc) ;
// editObjects tourne le groupe selon `yaw` et enfonce un peu le pied dans le sol (WALL_SINK) pour que le mur suive le relief sans trou.
export const WALL_SINK = 0.2; // enfoncement dans le sol (m) : le bas du mur disparaît sous l'herbe, même sur une pente
const BOARD_MATS = [0xc9a56a, 0xbb9760, 0xd2b078, 0xc2a064].map((c) => mat(c)); // quatre teintes de planches neuves
const BEAM_MAT = mat(0x8a6a40); // traverses
const BOX = new THREE.BoxGeometry(1, 1, 1);
const WALL_BOARDS = 8; // planches debout par mur

export function buildWall(e: Pick<WorldEdit, 'id'>): THREE.Group {
  const g = new THREE.Group();
  const h = WALL_HEIGHT + WALL_SINK; // de l'enfoncement jusqu'au sommet
  const w = WALL_LENGTH / WALL_BOARDS;
  for (let i = 0; i < WALL_BOARDS; i++) {
    const m = new THREE.Mesh(BOX, BOARD_MATS[(i + e.id.length) % BOARD_MATS.length]);
    m.scale.set(w * 0.96, h, WALL_THICK); // un mince jour entre deux planches : on voit qu'elles sont posées l'une à côté de l'autre
    m.position.set(-WALL_LENGTH / 2 + w * (i + 0.5), h / 2 - WALL_SINK, 0);
    g.add(m);
  }
  for (const y of [0.45, WALL_HEIGHT - 0.4]) {
    const b = new THREE.Mesh(BOX, BEAM_MAT);
    b.scale.set(WALL_LENGTH, 0.1, WALL_THICK + 0.04); // une traverse un peu plus épaisse que les planches
    b.position.set(0, y, 0);
    g.add(b);
  }
  return g;
}
