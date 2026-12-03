import * as THREE from 'three';
import { applyPS1VertexSnap } from './ps1Shaders';
import type { MapId } from './types';

const COLORS: Record<MapId, { mist: number; particles: number; shaft: number }> = {
  1: { mist: 0x7d7aab, particles: 0xc6b7ef, shaft: 0xffb76b },
  2: { mist: 0x6a98a6, particles: 0x9fe5df, shaft: 0x6dd6d0 },
  3: { mist: 0x9b5555, particles: 0xff8a4c, shaft: 0xff6548 },
  4: { mist: 0x90b9cc, particles: 0xd7f2ff, shaft: 0x80ceff },
  5: { mist: 0x985465, particles: 0xff647d, shaft: 0xff5275 },
};

export class Atmosphere {
  readonly group = new THREE.Group();
  private readonly shaftGeometry = new THREE.CylinderGeometry(1.3, 0.12, 4.8, 6, 1, true);
  private readonly shaftMaterial = applyPS1VertexSnap(new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: true,
  }));
  private readonly shafts = new THREE.InstancedMesh(this.shaftGeometry, this.shaftMaterial, 4);
  private readonly mistTexture: THREE.DataTexture;
  private readonly mistMaterial: THREE.SpriteMaterial;
  private readonly mist: THREE.Sprite[] = [];
  private readonly particleGeometry = new THREE.BufferGeometry();
  private readonly particleMaterial = new THREE.PointsMaterial({
    size: 0.15, transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true, fog: true,
  });
  private readonly particles: THREE.Points;
  private mapId: MapId = 1;

  constructor() {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI * (0.25 + i * 0.5);
      dummy.position.set(Math.sin(angle) * 16.8, 5, Math.cos(angle) * 16.8);
      dummy.updateMatrix();
      this.shafts.setMatrixAt(i, dummy.matrix);
    }
    this.shafts.instanceMatrix.needsUpdate = true;
    this.group.add(this.shafts);

    const size = 32;
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot((x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2));
        const i = (y * size + x) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
        pixels[i + 3] = Math.round(Math.max(0, 1 - d) ** 2 * 255);
      }
    }
    this.mistTexture = new THREE.DataTexture(pixels, size, size);
    this.mistTexture.magFilter = THREE.NearestFilter;
    this.mistTexture.minFilter = THREE.NearestFilter;
    this.mistTexture.needsUpdate = true;
    this.mistMaterial = new THREE.SpriteMaterial({
      map: this.mistTexture, transparent: true, opacity: 0.18, depthWrite: false, fog: true,
    });
    for (let i = 0; i < 6; i++) {
      const sprite = new THREE.Sprite(this.mistMaterial);
      sprite.scale.set(8, 2.4, 1);
      this.mist.push(sprite);
      this.group.add(sprite);
    }

    const positions = new Float32Array(72 * 3);
    for (let i = 0; i < 72; i++) {
      const angle = i * 2.399963;
      const radius = 4 + (i * 13 % 180) / 10;
      positions[i * 3] = Math.sin(angle) * radius;
      positions[i * 3 + 1] = 0.5 + (i * 17 % 70) / 10;
      positions[i * 3 + 2] = Math.cos(angle) * radius;
    }
    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particles = new THREE.Points(this.particleGeometry, this.particleMaterial);
    this.group.add(this.particles);
    this.setMap(1);
  }

  setMap(mapId: MapId): void {
    this.mapId = mapId;
    const colors = COLORS[mapId];
    this.mistMaterial.color.setHex(colors.mist);
    this.particleMaterial.color.setHex(colors.particles);
    this.shaftMaterial.color.setHex(colors.shaft);
    this.particleMaterial.size = mapId === 4 ? 0.21 : 0.15;
  }

  update(time: number): void {
    for (let i = 0; i < this.mist.length; i++) {
      const angle = i * Math.PI / 3 + time * 0.015;
      this.mist[i].position.set(Math.sin(angle) * 20, 1.1 + Math.sin(time * 0.3 + i) * 0.25, Math.cos(angle) * 20);
    }
    this.particles.rotation.y = time * 0.012;
    const positions = this.particleGeometry.getAttribute('position');
    const speed = this.mapId === 4 ? -0.32 : 0.23;
    for (let i = 0; i < positions.count; i++) {
      const height = (i * 17 % 70) / 10 + time * speed;
      positions.setY(i, 0.5 + ((height % 7) + 7) % 7);
    }
    positions.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.shaftGeometry.dispose();
    this.shaftMaterial.dispose();
    this.mistMaterial.dispose();
    this.mistTexture.dispose();
    this.particleGeometry.dispose();
    this.particleMaterial.dispose();
    this.shafts.dispose();
  }
}
