// L'aperçu du mur (1.50) : quand une planche est en main, un mur translucide montre où il serait posé (vert = possible, rouge = refusé).
// Position en repère du rendu (monde − origine flottante) : jamais de coordonnée du monde pour la carte graphique.

import * as THREE from 'three';
import { WALL_HEIGHT, WALL_LENGTH, WALL_THICK, WallSpot, wallEnds } from '../core/walls';

const GOOD = new THREE.MeshBasicMaterial({ color: 0x6fcf7a, transparent: true, opacity: 0.38, depthWrite: false }); // possible
const BAD = new THREE.MeshBasicMaterial({ color: 0xd9534f, transparent: true, opacity: 0.38, depthWrite: false }); // refusé

export class WallGhost {
  private readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(WALL_LENGTH, WALL_HEIGHT, WALL_THICK + 0.02), GOOD);
    this.mesh.visible = false;
    this.mesh.renderOrder = 5; // dessiné après le reste, pour rester visible à travers l'herbe
    scene.add(this.mesh);
  }

  // `spot` = où le mur irait (null = pas d'aperçu) ; `ok` = la pose est possible.
  update(spot: WallSpot | null, ok: boolean, ox: number, oz: number, heightAt: (x: number, z: number) => number): void {
    this.mesh.visible = spot !== null;
    if (!spot) return;
    const e = wallEnds(spot);
    const base = Math.min(heightAt(e.ax, e.az), heightAt(spot.x, spot.z), heightAt(e.bx, e.bz)); // le même pied que le vrai mur (sans l'enfoncement)
    this.mesh.material = ok ? GOOD : BAD;
    this.mesh.position.set(spot.x - ox, base + WALL_HEIGHT / 2, spot.z - oz);
    this.mesh.rotation.y = -spot.yaw;
  }
}
