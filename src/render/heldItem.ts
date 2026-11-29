// Ce qu'on tient dans la main droite (1.48) : la graine ou le plant qu'on s'apprête à planter.
// Carotte → une petite carotte ; tournesol → des graines rayées ; noisetier → des noisettes ; chêne → des glands.
// Repère de chaque modèle : le dessus de la main est +Y, l'avant (vers les doigts) est +Z, la droite est +X ; l'origine est le creux de la paume.
// Les objets sont un peu plus gros que nature pour rester lisibles à l'écran (comme la boussole).

import * as THREE from 'three';
import type { PlantSpecies } from '../core/plants';

const mat = (color: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color, flatShading: true }); // matière mate partagée
const ORANGE = mat(0xe08a2e); // carotte
const LEAF = mat(0x5a8f3c); // fanes de la carotte
const SEED_DARK = mat(0x2f2620); // graine de tournesol
const SEED_PALE = mat(0xd9d2c0); // rayure de la graine
const NUT = mat(0xa8743a); // noisette
const NUT_CAP = mat(0xc9a066); // base claire de la noisette
const ACORN = mat(0xa77b3d); // gland
const ACORN_CUP = mat(0x6b5130); // cupule du gland

const SPHERE = new THREE.SphereGeometry(1, 10, 8); // boule de base (étirée selon les besoins)
const CONE = new THREE.ConeGeometry(1, 1, 7); // cône de base
const SCALE = 1.8; // grossissement général

function part(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], scale: [number, number, number], rot: [number, number, number] = [0, 0, 0]): void {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(...pos);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rot);
  g.add(mesh);
}

// Une carotte couchée dans la paume, la pointe vers les doigts, les fanes vers le poignet.
function carrot(): THREE.Group {
  const g = new THREE.Group();
  part(g, CONE, ORANGE, [0, 0.011, 0.012], [0.013, 0.07, 0.013], [Math.PI / 2, 0, 0]); // la racine : pointe vers +Z
  for (let i = -1; i <= 1; i++) part(g, CONE, LEAF, [i * 0.007, 0.014 + Math.abs(i) * 0.002, -0.036], [0.004, 0.034, 0.004], [-Math.PI / 2 + i * 0.35, 0, 0]); // trois fanes vers l'arrière
  return g;
}

// Trois graines de tournesol : un corps sombre, une rayure claire.
function sunflowerSeeds(): THREE.Group {
  const g = new THREE.Group();
  const spots: [number, number, number][] = [[-0.012, 0, 0.004], [0.01, 0, 0.018], [0.004, 0, -0.014]];
  spots.forEach(([x, , z], i) => {
    part(g, SPHERE, SEED_DARK, [x, 0.006, z], [0.006, 0.0045, 0.012], [0, i * 1.1, 0]); // la graine, allongée
    part(g, SPHERE, SEED_PALE, [x, 0.0085, z], [0.0022, 0.0022, 0.011], [0, i * 1.1, 0]); // la rayure sur le dessus
  });
  return g;
}

// Deux noisettes : une boule brune, une base claire.
function hazelnuts(): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.011, 0.006], [0.012, -0.008]] as const) {
    part(g, SPHERE, NUT, [x, 0.011, z], [0.011, 0.012, 0.011]);
    part(g, SPHERE, NUT_CAP, [x, 0.004, z], [0.0095, 0.006, 0.0095]);
    part(g, CONE, NUT, [x, 0.023, z], [0.003, 0.006, 0.003]); // la petite pointe
  }
  return g;
}

// Deux glands : un fruit ovale, une cupule rugueuse, une pointe.
function acorns(): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z, a] of [[-0.013, 0.004, 0.6], [0.013, -0.006, -0.4]] as const) {
    part(g, SPHERE, ACORN, [x, 0.011, z], [0.0085, 0.0135, 0.0085], [0, 0, a * 0.2]);
    part(g, SPHERE, ACORN_CUP, [x, 0.02, z], [0.0098, 0.0065, 0.0098]); // la cupule coiffe le haut
    part(g, CONE, ACORN, [x, 0.0035, z], [0.003, 0.005, 0.003], [Math.PI, 0, 0]); // la pointe en bas
  }
  return g;
}

export type HeldKind = PlantSpecies | 'hatchet' | 'saw' | 'plank'; // tout ce qu'on peut tenir dans la main droite
const BUILDERS: Record<PlantSpecies, () => THREE.Group> = { carrot: carrot, sunflower: sunflowerSeeds, hazel: hazelnuts, oak: acorns };

// Fabrique l'objet tenu pour une espèce, déjà grossi. Le groupe renvoyé est à accrocher à `Hand.root`.
export function buildHeld(species: PlantSpecies): THREE.Group {
  const wrapper = new THREE.Group();
  const item = BUILDERS[species]();
  item.scale.setScalar(SCALE);
  wrapper.add(item);
  wrapper.rotation.x = -Math.PI / 2; // « dessus de l'objet » devient « côté paume » (−Z de la main) ; l'avant de l'objet (+Z) va vers les doigts
  wrapper.position.set(0, 0.058, -0.0155); // au creux de la paume, juste au-dessus de sa surface
  return wrapper;
}

const HANDLE = mat(0x8a6238); // manche de bois
const STEEL = mat(0x9aa2a8); // fer de la hache

// La hache : un manche dans le poing et un fer qui dépasse devant. Repère de la main : +Y vers les doigts, −Z côté paume.
// Le groupe est déjà placé : il sort du poing vers l'avant, le fer tourné vers le haut du geste.
export function buildHatchet(): THREE.Group {
  const wrapper = new THREE.Group();
  const item = new THREE.Group();
  part(item, new THREE.CylinderGeometry(1, 1, 1, 8), HANDLE, [0, 0.0, 0.05], [0.011, 0.36, 0.011], [Math.PI / 2, 0, 0]); // le manche, couché vers l'avant (+Z de l'objet)
  part(item, new THREE.BoxGeometry(1, 1, 1), STEEL, [0, 0.03, 0.23], [0.012, 0.075, 0.085]); // la tête (plaque de fer)
  part(item, new THREE.BoxGeometry(1, 1, 1), STEEL, [0, 0.0, 0.2], [0.02, 0.03, 0.05]); // la douille
  wrapper.add(item);
  wrapper.rotation.x = -Math.PI / 2; // même passage de repère que les graines
  wrapper.position.set(0, 0.045, -0.0155);
  return wrapper;
}

const BLADE = mat(0xb4bcc2); // lame de la scie
const WOOD_LIGHT = mat(0xc9a56a); // bois clair d'une planche neuve

// La scie : un manche court dans le poing et une lame plate qui part vers l'avant (on scie en poussant et tirant).
export function buildSaw(): THREE.Group {
  const wrapper = new THREE.Group();
  const item = new THREE.Group();
  part(item, new THREE.BoxGeometry(1, 1, 1), HANDLE, [0, 0, 0.0], [0.02, 0.03, 0.1]); // la poignée
  part(item, new THREE.BoxGeometry(1, 1, 1), BLADE, [0, 0.0, 0.2], [0.004, 0.06, 0.28]); // la lame, plate, dans le plan vertical
  for (let i = 0; i < 7; i++) part(item, new THREE.BoxGeometry(1, 1, 1), BLADE, [0, -0.034, 0.08 + i * 0.037], [0.006, 0.012, 0.02]); // les dents, en bas de la lame
  wrapper.add(item);
  wrapper.rotation.x = -Math.PI / 2;
  wrapper.position.set(0, 0.045, -0.0155);
  return wrapper;
}

// Une planche tenue à plat sur la paume : longue, fine, un peu plus grosse que nature pour rester lisible.
export function buildPlank(): THREE.Group {
  const wrapper = new THREE.Group();
  const item = new THREE.Group();
  part(item, new THREE.BoxGeometry(1, 1, 1), WOOD_LIGHT, [0, 0.01, 0.07], [0.09, 0.016, 0.3]); // la planche
  part(item, new THREE.BoxGeometry(1, 1, 1), HANDLE, [0, 0.012, 0.14], [0.091, 0.017, 0.012]); // un veinage plus sombre en travers
  wrapper.add(item);
  wrapper.rotation.x = -Math.PI / 2;
  wrapper.position.set(0, 0.058, -0.0155);
  return wrapper;
}
